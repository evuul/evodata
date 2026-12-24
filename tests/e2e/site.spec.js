// Covers public content, language, account forms and dashboard shortcuts with mocked APIs.

import { test, expect } from "@playwright/test";

const testUser = {
  email: "browser-test@example.com",
  firstName: "Test",
  lastName: "User",
  isSubscriber: false,
  isAdmin: false,
  profile: { shares: 0, avgCost: 0 },
};

async function mockApis(page, { signedIn = false } = {}) {
  let authenticated = signedIn;
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.startsWith("/api/calendar/")) return route.continue();
    if (path === "/api/auth/session")
      return route.fulfill({ json: { authenticated, user: authenticated ? testUser : null } });
    if (path === "/api/auth/login" || path === "/api/auth/register") {
      authenticated = true;
      return route.fulfill({ json: { user: testUser } });
    }
    if (path === "/api/extended-lobby")
      return route.fulfill({ status: 503, json: { error: "Test service unavailable" } });
    return route.fulfill({ json: { items: [], data: [], games: [], current: [], latest: [], totalPercent: 0 } });
  });
}

test.beforeEach(async ({ page }) => {
  await mockApis(page);
});

test("public introduction and account comparison arrive in server HTML", async ({ request }) => {
  const response = await request.get("/");
  expect(response.ok()).toBeTruthy();
  const html = await response.text();
  expect(html).toContain("Från live-lobby till");
  expect(html).toContain("Jämförelse av kontonivåer");
  expect(html).toContain('href="/privacy"');
});

test("public introduction remains useful when JavaScript is disabled", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false, locale: "sv-SE" });
  try {
    const page = await context.newPage();
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Från live-lobby till");
    await expect(page.getByRole("table", { name: "Jämförelse av kontonivåer" })).toBeVisible();
  } finally {
    await context.close();
  }
});

test("language selection tolerates blocked local storage and works from the keyboard", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    Storage.prototype.getItem = () => {
      throw new DOMException("Storage blocked", "SecurityError");
    };
    Storage.prototype.setItem = () => {
      throw new DOMException("Storage blocked", "SecurityError");
    };
  });
  // Wait for hydration before sending a keyboard event to a server-rendered control.
  await Promise.all([
    page.waitForResponse((response) => new URL(response.url()).pathname === "/api/auth/session"),
    page.goto("/"),
  ]);
  const english = page.getByRole("button", { name: "EN", exact: true });
  await english.focus();
  await english.press("Space");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(english).toBeFocused();
  expect(errors).toEqual([]);
});

test("examples are readable and public layout fits the viewport", async ({ page }) => {
  await page.goto("/");
  const example = page.getByRole("figure", { name: "Så kan din översikt se ut" });
  await expect(example.getByText("68 420", { exact: true })).toBeVisible();
  await expect(example.getByText(/påhittade värden/)).toBeVisible();
  await expect(example.getByText("Uppdateras automatiskt")).toHaveCount(0);
  await expect(page.getByRole("table", { name: "Jämförelse av kontonivåer" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
});

test("language updates document semantics and survives reload", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "EN", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("From live lobby");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("public information stays available without a session request", async ({ page }) => {
  const sessionRequests = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/auth/session")) sessionRequests.push(request.url());
  });
  await page.goto("/privacy");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Integritet och dina uppgifter");
  await page.getByRole("link", { name: "Metodik & FAQ", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Metodik och datakällor");
  expect(sessionRequests).toHaveLength(0);
});

test("calendar downloads preserve confirmed dates and reject unknown entries", async ({ page, request }) => {
  await page.goto("/calendar");
  await expect(page.getByText("Bokslutskommuniké 2026", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Lägg till i kalender: Bokslutskommuniké 2026", exact: true }),
  ).toHaveAttribute("href", "/api/calendar/year-end-report-2026?locale=sv");
  const response = await request.get("/api/calendar/year-end-report-2026?locale=en");
  expect(response.headers()["content-type"]).toContain("text/calendar");
  expect(await response.text()).toContain("DTSTART;VALUE=DATE:20270204");
  expect((await request.get("/api/calendar/unknown")).status()).toBe(404);
});

test("registration validates passwords before creating an account", async ({ page }) => {
  let submissions = 0;
  page.on("request", (request) => {
    if (request.url().endsWith("/api/auth/register")) submissions += 1;
  });
  await page.goto("/register");
  await page.getByRole("textbox", { name: "Förnamn" }).fill("Test");
  await page.getByRole("textbox", { name: "Efternamn" }).fill("User");
  await page.getByRole("textbox", { name: "E-post" }).fill(testUser.email);
  await page.getByLabel(/^Lösenord/).fill("test-only-passphrase-123");
  await page.getByLabel(/^Bekräfta lösenord/).fill("different-passphrase-123");
  await page.getByRole("button", { name: "Registrera mig", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Lösenorden matchar inte" })).toBeVisible();
  expect(submissions).toBe(0);
  await page.getByLabel(/^Bekräfta lösenord/).fill("test-only-passphrase-123");
  await page.getByRole("button", { name: "Registrera mig", exact: true }).click();
  await expect(page).toHaveURL(/\/$|\/?\?onboarding=1$/);
  expect(submissions).toBe(1);
});

test("login explains server errors and allows retry", async ({ page }) => {
  let attempts = 0;
  await page.route("**/api/auth/login", (route) => {
    attempts += 1;
    return route.fulfill(
      attempts === 1 ? { status: 503, json: { error: "Unavailable" } } : { json: { user: testUser } },
    );
  });
  await page.goto("/login?next=%2F%3Fpanel%3Dcalendar");
  await page.getByRole("textbox", { name: "E-post" }).fill(testUser.email);
  await page.getByLabel(/^Lösenord/).fill("test-only-passphrase-123");
  await page.getByRole("button", { name: "Logga in", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: /Inloggningsservern/ })).toBeVisible();
  await page.getByRole("button", { name: "Logga in", exact: true }).click();
  await expect(page).toHaveURL(/panel=calendar/);
  await expect(page.getByRole("heading", { name: "Finansiell kalender", exact: true })).toBeVisible();
});

test("authenticated favourites persist and panel switching works on mobile and desktop", async ({ page }, testInfo) => {
  await mockApis(page, { signedIn: true });
  await page.goto("/?panel=calendar");
  const favorite = page.getByRole("button", { name: "Spara Kalender som favorit", exact: true });
  await favorite.click();
  await expect(page.getByRole("button", { name: "Ta bort Kalender från favorit", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.reload();
  await expect(page.getByRole("button", { name: "Ta bort Kalender från favorit", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  if (testInfo.project.name === "mobile") {
    await page.getByRole("button", { name: "Mer", exact: true }).click();
  }
  await page.getByRole("button", { name: "Metodik & FAQ", exact: true }).click();
  await expect(page).toHaveURL(/panel=faq/);
  await page
    .getByRole("navigation", { name: "Favoritvyer" })
    .getByRole("button", { name: "Kalender", exact: true })
    .click();
  await expect(page).toHaveURL(/panel=calendar/);
});

test("data failures show a useful message without crashing the dashboard", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await mockApis(page, { signedIn: true });
  await page.route("**/api/auth/session", (route) =>
    route.fulfill({ json: { authenticated: true, user: { ...testUser, isSubscriber: true } } }),
  );
  await page.goto("/?panel=extended");
  await expect(page.getByText("Test service unavailable", { exact: true })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Favoritvyer" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("financial charts disclose the report source and period", async ({ page }) => {
  await mockApis(page, { signedIn: true });
  await page.goto("/?panel=financial");
  await expect(page.getByRole("link", { name: "Källa: Evolutions rapporter", exact: true })).toBeVisible();
  await expect(
    page.getByRole("note", { name: "Datakälla och status" }).filter({ hasText: "Rapporterat" }).last(),
  ).toContainText(/Q[1-4] 20\d{2}/);
});

test("buyback navigation switches between mandate and share history", async ({ page }) => {
  await mockApis(page, { signedIn: true });
  await page.goto("/?panel=buybacks");
  await expect(page.getByText("Veckotakt", { exact: true })).toBeVisible();
  await expect(page.getByText("Denna vecka", { exact: true })).toHaveCount(0);
  await page.getByText("Veckodetaljer", { exact: true }).click();
  await expect(page.getByText("Snittpris i programmet", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Totala aktier", exact: true }).click();
  await expect(page.getByText("Totala aktier över tid", { exact: true })).toBeVisible();
});

test("lobby history switches to the regional tracker", async ({ page }, testInfo) => {
  await mockApis(page, { signedIn: true });
  await page.goto("/?panel=live");
  if (testInfo.project.name === "mobile") {
    await page.getByRole("combobox", { name: "Välj gameshow-vy" }).click();
    await page.getByRole("option", { name: "Asia Tracker", exact: true }).click();
  } else {
    await page.getByText("Asia Tracker", { exact: true }).filter({ visible: true }).first().click();
  }
  await expect(
    page
      .getByText(/^Live just nu:/)
      .filter({ visible: true })
      .first(),
  ).toBeVisible();
});

test("admin tabs retain the account filter and render read-only diagnostics", async ({ page }) => {
  await mockApis(page, { signedIn: true });
  const user = { ...testUser, isAdmin: true };
  await page.route("**/api/auth/session", (route) => route.fulfill({ json: { authenticated: true, user } }));
  await page.route("**/api/user/profile", (route) => route.fulfill({ json: { ...user, ok: true } }));
  await page.goto("/mina-sidor?vy=admin");
  const tab = (name) => page.getByRole("button", { name, exact: true }).filter({ visible: true }).last();
  await tab("Användare").click();
  const search = page.getByPlaceholder("Sök e-post...");
  await search.fill("example.com");
  for (const [section, label] of [
    ["Verktyg", "Alert-inställningar"],
    ["Aktivitet", "Ladda om aktivitet"],
    ["Kostnad", "Ladda om kostnadsdata"],
    ["Support", "Ladda om support"],
  ]) {
    await tab(section).click();
    await expect(page.getByText(label, { exact: true })).toBeVisible();
  }
  await tab("Användare").click();
  await expect(search).toHaveValue("example.com");
});

test("quarterly votes roll back on failure even when local storage is blocked", async ({ page }) => {
  await mockApis(page, { signedIn: true });
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new Error("Storage disabled");
      },
    });
  });
  let attempts = 0;
  await page.route("**/api/report-votes**", (route) => {
    if (route.request().method() === "GET") return route.fulfill({ json: { up: 3, down: 0 } });
    attempts += 1;
    return route.fulfill({ status: attempts === 1 ? 503 : 200, json: {} });
  });
  await page.goto("/?panel=report");
  const vote = page.getByText("👍 3", { exact: true }).first();
  await vote.click();
  await expect.poll(() => attempts).toBe(1);
  await expect(vote).toBeVisible();
  await vote.click();
  await expect.poll(() => attempts).toBe(2);
  await expect(page.getByText("👍 4", { exact: true })).toBeVisible();
});

test("dashboard themes persist, controls fit and history restores the selected panel", async ({ page }) => {
  await mockApis(page, { signedIn: true });
  await page.goto("/");
  const overview = page.getByRole("heading", { name: "Översikt", exact: true });
  await expect(overview).toBeVisible();
  await expect(page.getByText("Börsvärde", { exact: true })).toBeVisible();
  await expect(page.getByText("Mest spelade just nu")).toBeVisible();
  const gamesCard = page.getByRole("article").filter({ hasText: "Mest spelade just nu" });
  await expect(gamesCard).toHaveCSS("background-color", "rgb(32, 32, 34)");
  await expect(page.getByText("Ingen historik för perioden")).toBeVisible();
  await expect(page.getByRole("button", { name: "30 d", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "7 d", exact: true }).click();
  await expect(page.getByRole("button", { name: "7 d", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Byt till skifferblå" }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "Byt till grafit" })).toBeVisible();
  await expect(gamesCard).toHaveCSS("background-color", "rgb(48, 59, 74)");
  await expect(gamesCard).toHaveCSS("box-shadow", "none");
  await page.getByRole("button", { name: "Se detaljer" }).click();
  await expect(page).toHaveURL(/panel=buybacks/);
  await page.goBack();
  await expect(overview).toBeVisible();
  await page.getByRole("button", { name: "EN", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Overview", exact: true })).toBeVisible();
  for (const width of [320, 390, 768, 960, 1280]) {
    await page.setViewportSize({ width, height: 850 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});

test("overview ranks valid games, shows weighted buyback price and supports blocked storage", async ({ page }) => {
  await mockApis(page, { signedIn: true });
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("Blocked", "SecurityError");
    };
  });
  const items = [
    { id: "monopoly-live", players: 31 },
    { id: "crazy-time", players: 98 },
    { id: "funky-time", players: 1000, stale: true },
    { id: "lightning-roulette", players: 51 },
  ];
  await page.route("**/api/casinoscores/players/**", (route) => route.fulfill({ json: { ok: true, items } }));
  await page.route("**/api/buybacks/data", (route) =>
    route.fulfill({
      json: {
        current: [
          { Datum: "2026-06-01", Antal_aktier: 10, Transaktionsvärde: 6000 },
          { Datum: "2026-06-02", Antal_aktier: 30, Transaktionsvärde: 21000 },
        ],
      },
    }),
  );
  await page.goto("/?panel=invalid");
  const ranking = page.getByRole("article").filter({ hasText: "Mest spelade just nu" });
  await expect(ranking).toHaveText(/Crazy Time.*Lightning Roulette.*Monopoly Live/);
  await expect(ranking).not.toContainText("Funky Time");
  await expect(ranking.getByRole("progressbar")).toHaveCount(0);
  await expect(page.getByText("675 SEK", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Byt till skifferblå" }).click();
  await expect(page.getByRole("button", { name: "Byt till grafit" })).toBeVisible();
  await page.getByRole("button", { name: /^Blankning / }).click();
  await expect(page).toHaveURL(/panel=short/);
});

test("failed trend requests recover and the footer stays above mobile navigation", async ({ page }, testInfo) => {
  await mockApis(page, { signedIn: true });
  let offline = true;
  const date = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm" }).format(new Date());
  await page.route("**/api/casinoscores/lobby/overview?**", (route) =>
    offline
      ? route.fulfill({ status: 503, json: {} })
      : route.fulfill({ json: { dailyTotals: [{ date, avgPlayers: 7500, estimated: true }] } }),
  );
  await page.goto("/");
  const retry = page.getByRole("button", { name: "Historik saknas. Försök igen" });
  await expect(retry).toBeVisible();
  offline = false;
  await retry.click();
  await expect(page.getByText("Dagsgenomsnitt · 1/30 dagar")).toBeVisible();
  await expect(page.getByText("Innehåller uppskattade eller ofullständiga dagar.")).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const footer = page.getByText(/Oberoende analystjänst/).last();
  await expect(footer).toBeInViewport();
  if (testInfo.project.name === "mobile") {
    const box = await footer.boundingBox();
    const menu = await page.getByRole("navigation", { name: "Huvudnavigation" }).boundingBox();
    expect(box.y + box.height).toBeLessThan(menu.y);
  }
});

async function expectGameColumns(games, mobile) {
  const positions = await games.getByRole("listitem").evaluateAll((items) =>
    items.map((item) => {
      const { x, y } = item.getBoundingClientRect();
      return { x, y };
    }),
  );
  const split = mobile ? positions.length : Math.ceil(positions.length / 2);
  if (!mobile) expect(positions[split].x).toBeGreaterThan(positions[0].x);
  for (const [index, position] of positions.entries()) {
    expect(position.x).toBe(positions[index < split ? 0 : split].x);
    if (index >= split) expect(position.y).toBe(positions[index - split].y);
    else if (index > 0) expect(position.y).toBeGreaterThan(positions[index - 1].y);
  }
}

test("overview expands regular games without requesting premium data", async ({ page, isMobile }) => {
  await mockApis(page, { signedIn: true });
  await page.clock.setFixedTime(new Date("2026-12-17T10:00:00Z"));
  let extendedRequests = 0;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/extended-lobby") extendedRequests++;
  });
  await page.route("**/api/casinoscores/players/**", (route) =>
    route.fulfill({
      json: {
        ok: true,
        items: [
          { id: "crazy-time", players: 20 },
          { id: "monopoly-live", players: 100 },
          { id: "extended-only", players: 500 },
        ],
      },
    }),
  );
  await page.goto("/");
  const games = page.getByRole("region", { name: "Livespel", exact: true });
  await expect(games.getByRole("listitem")).toHaveCount(10);
  await expectGameColumns(games, isMobile);
  await expect(games.getByRole("listitem").first()).toContainText("Monopoly Live");
  await expect(page.getByRole("heading", { name: "Mina favoriter" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Kalender" })).toHaveCount(0);
  await games.getByRole("button", { name: "Visa alla livespel" }).click();
  const collapse = games.getByRole("button", { name: "Visa färre" });
  await expect(collapse).toHaveAttribute("aria-expanded", "true");
  expect(await games.getByRole("listitem").count()).toBeGreaterThan(10);
  await expectGameColumns(games, isMobile);
  await expect(games).not.toContainText("extended-only");
  await expect(games.getByText("New", { exact: true })).toHaveCount(1);
  await collapse.click();
  await expect(games.getByRole("listitem")).toHaveCount(10);
  await expectGameColumns(games, isMobile);
  await page.goto("/?panel=extended");
  await expect(page.getByRole("link", { name: "Läs om Premium" })).toBeVisible();
  expect(extendedRequests).toBe(0);
});

test("financial controls keep charts and summary cards inside the dashboard", async ({ page }) => {
  await mockApis(page, { signedIn: true });
  await page.goto("/?panel=financial");
  const detail = page.locator('[data-panel="financial"]');
  const chart = detail.getByRole("region", { name: "Finansiell utveckling" }).locator(".recharts-surface").first();
  await expect(chart).toBeVisible();
  const annual = detail.getByRole("button", { name: "Helår" });
  await annual.click();
  await expect(annual).toHaveAttribute("aria-pressed", "true");
  const bounds = await detail.boundingBox();
  const graph = await chart.boundingBox();
  expect(graph.x).toBeGreaterThanOrEqual(bounds.x);
  expect(graph.x + graph.width).toBeLessThanOrEqual(bounds.x + bounds.width);
  expect(graph.y).toBeLessThan(500);
  await expect(detail.getByText("Högsta", { exact: true })).toBeVisible();
  const picker = detail.getByRole("combobox", { name: "Välj mätvärde" });
  if (await picker.isVisible()) await picker.selectOption("margin");
  else await detail.getByRole("button", { name: "Marginal", exact: true }).click();
  await expect(chart).toBeVisible();
  expect(await detail.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
});

test("short interest keeps the graph near the top and distinct percentage ticks in dark mode", async ({ page }) => {
  await mockApis(page, { signedIn: true });
  const items = Array.from({ length: 30 }, (_, i) => ({
    date: new Date(Date.now() - (30 - i) * 86400000).toISOString().slice(0, 10),
    percent: 4.3 - i / 100,
  }));
  await page.route("**/api/short/history*", (route) => route.fulfill({ json: { items } }));
  await page.route("**/api/short/activity?days=30", (route) =>
    route.fulfill({ json: { ok: true, items: items.map(({ date }, i) => ({ date, volumeShares: 500000 + i * 50000, shortShareOfVolumePercent: i })), aggregateShare: 9.7 } }),
  );
  await page.goto("/?panel=short");
  const panel = page.locator('[data-panel="short"]');
  const history = panel.getByRole("region", { name: "Blankningshistorik" });
  await expect(history).toHaveCSS("background-color", "rgb(41, 41, 44)");
  await expect(history.getByText("Beräknad exponering")).toHaveCount(0);
  const chart = history.locator(".recharts-surface").first();
  await expect(chart).toBeVisible();
  expect((await chart.boundingBox()).y).toBeLessThan(590);
  const ticks = chart.locator(".recharts-yAxis .recharts-cartesian-axis-tick-value");
  await expect(ticks.first()).toBeVisible();
  const labels = await ticks.allTextContents();
  expect(new Set(labels).size).toBeGreaterThan(2);
  await expect(panel.getByText(/Blankares andel 30D/)).toBeVisible();
  await expect(panel.getByText("Senaste FI-blankning", { exact: true })).toHaveCount(1);
  await expect(panel.getByText("Beräknad exponering").locator("..")).toHaveCSS("background-color", "rgb(41, 41, 44)");
  const week = history.getByRole("button", { name: "7D" });
  await week.click();
  await expect(week).toHaveAttribute("aria-pressed", "true");
  await panel.getByRole("button", { name: "Handel & andelar" }).click();
  const trading = panel.getByRole("region", { name: "Handel och andelar" });
  await expect(trading).toHaveCSS("background-color", "rgb(41, 41, 44)");
  await expect(trading.locator(".recharts-surface").first()).toBeVisible();
  const positions = await trading.getByRole("button").evaluateAll((buttons) =>
    buttons.map((button) => button.getBoundingClientRect().top));
  expect(new Set(positions).size).toBe(1);
  const dates = trading.locator(".recharts-xAxis .recharts-cartesian-axis-tick-value");
  await expect(dates.first()).toBeVisible();
  expect(await dates.evaluateAll((ticks) => ticks.every((tick, i) =>
    i === 0 || tick.getBoundingClientRect().left >= ticks[i - 1].getBoundingClientRect().right))).toBe(true);
  expect(await panel.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
});

test("every account section retains the dashboard palette and fits the viewport", async ({ page }) => {
  await mockApis(page, { signedIn: true });
  const user = { ...testUser, isAdmin: true };
  await page.route("**/api/auth/session", (route) => route.fulfill({ json: { authenticated: true, user } }));
  await page.route("**/api/user/profile", (route) => route.fulfill({ json: { ...user, ok: true } }));
  await page.goto("/mina-sidor");
  const nav = page.getByRole("navigation", { name: "Sektioner på Mina sidor" });
  await expect(nav).toBeVisible();
  await expect(page.locator('[data-theme="graphite"]')).toHaveCSS("background-color", "rgb(16, 16, 17)");
  for (const [view, label] of Object.entries({
    oversikt: "Översikt",
    transaktioner: "Transaktioner",
    utdelning: "Utdelning",
    agande: "Ägande",
    verktyg: "Verktyg",
    extended: "Extended lobby",
    admin: "Admin",
  })) {
    const picker = nav.getByRole("combobox");
    if (await picker.isVisible()) await picker.selectOption(view);
    else await nav.getByRole("button", { name: label, exact: true }).click();
    const content = page.locator('[data-view="' + view + '"]');
    await expect(content).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  }
  await page.getByRole("button", { name: "Öppna inställningar" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveCSS("background-color", "rgb(32, 32, 34)");
  for (const name of ["Profil", "Lösenord", "Radera konto"]) {
    const tab = dialog.getByRole("tab", { name, exact: true });
    await tab.click();
    await expect(tab).toHaveAttribute("aria-selected", "true");
  }
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Byt till skifferblå" }).click();
  await expect(page.locator('[data-theme="slate"]')).toHaveCSS("background-color", "rgb(23, 43, 66)");
});

for (const role of ["isAdmin", "isFounder", "isSubscriber"]) {
  test("Extended lobby and Game Night are available for " + role, async ({ page }) => {
    await mockApis(page, { signedIn: true });
    await page.clock.setFixedTime(new Date("2026-12-24T10:00:00Z"));
    const user = { ...testUser, [role]: true };
    await page.route("**/api/auth/session", (route) => route.fulfill({ json: { authenticated: true, user } }));
    await page.route("**/api/user/profile", (route) => route.fulfill({ json: { ...user, ok: true } }));
    await page.route("**/api/extended-lobby", (route) =>
      route.fulfill({
        json: {
          ok: true,
          games: [{ id: "game-night", name: "Game Night", category: "gameshows", players: 123 }],
          summary: { players: 123, games: 1 },
          ath: { value: 159917, date: "2026-12-22", at: "2026-12-22T16:50:29.446Z" },
        },
      }),
    );
    for (const url of ["/?panel=extended", "/mina-sidor?vy=extended"]) {
      await page.goto(url);
      await expect(page.getByText("New", { exact: true }).first()).toBeVisible();
      await expect(page.getByText(/Game Night/).first()).toBeVisible();
      await expect(page.getByText("Lobbyns ATH", { exact: true })).toBeVisible();
      await expect(page.getByText("159 917", { exact: true })).toBeVisible();
      await expect(page.getByText("Uppnåddes 2026-12-22", { exact: true })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    }
  });
}

test("Extended lobby API rejects anonymous requests before fetching game data", async ({ request }) => {
  const response = await request.get("/api/extended-lobby");
  expect(response.status()).toBe(401);
  expect(response.headers()["cache-control"]).toContain("no-store");
});

test("holding tabs fit on small screens without writing portfolio changes", async ({ page }) => {
  await mockApis(page, { signedIn: true });
  await page.route("**/api/user/profile", (route) => route.fulfill({ json: { ...testUser, ok: true } }));
  await page.goto("/mina-sidor");
  await page.getByRole("button", { name: "Hantera innehav", exact: true }).first().click();
  const dialog = page.getByRole("dialog");
  for (const name of ["Köp/Öka", "Sälj/Minska", "Justera GAV", "Utdelning", "Import"]) {
    const tab = dialog.getByRole("tab", { name, exact: true });
    await tab.click();
    await expect(tab).toHaveAttribute("aria-selected", "true");
    expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  }
});

test("expired subscribers cannot open the extended feed", async ({ page }) => {
  const user = { ...testUser, isSubscriber: true, subscriberUntil: "2020-01-01T00:00:00Z" };
  await page.route("**/api/auth/session", (route) => route.fulfill({ json: { authenticated: true, user } }));
  const requests = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/extended-lobby") requests.push(request.url());
  });
  await page.goto("/?panel=extended");
  await expect(page.getByRole("link", { name: "Läs om Premium" })).toBeVisible();
  expect(requests).toEqual([]);
});

test("holding drafts survive a rejected save and clear after retry", async ({ page }) => {
  await mockApis(page, { signedIn: true });
  const trades = [];
  await page.route("**/api/user/profile", (route) => {
    if (route.request().method() === "PUT") {
      trades.push(route.request().postDataJSON());
      if (trades.length === 1) return route.fulfill({ status: 503, json: { error: "Test failure" } });
    }
    return route.fulfill({ json: { ...testUser, ok: true, profile: { shares: 12, avgCost: 800 } } });
  });
  await page.goto("/mina-sidor");
  await page.getByRole("button", { name: "Hantera innehav", exact: true }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("tab", { name: "Köp/Öka" }).click();
  const shares = dialog.getByLabel("Antal aktier", { exact: true });
  await shares.fill("2");
  await dialog.getByLabel("Pris per aktie (SEK)").fill("800");
  const save = dialog.getByRole("button", { name: "Uppdatera GAV" });
  await save.click();
  await expect.poll(() => trades.length).toBe(1);
  await expect(save).toBeEnabled();
  await expect(shares).toHaveValue("2");
  await save.click();
  await expect(shares).toHaveValue("");
  expect(trades[1]).toEqual(trades[0]);
  expect(trades[1]).toMatchObject({ action: "buy", shares: 2, price: 800, buyDate: expect.any(String) });
  await dialog.getByRole("tab", { name: "Sälj/Minska" }).click();
  const sell = dialog.getByLabel("Antal aktier att sälja");
  await sell.fill("1");
  await dialog.getByLabel("Säljkurs per aktie (SEK)").fill("900");
  await dialog.getByRole("button", { name: "Minska antal" }).click();
  await expect(sell).toHaveValue("");
  expect(trades[2]).toMatchObject({ action: "sell", shares: 1, price: 900, sellDate: expect.any(String) });
});

test("failed alert preference changes restore the previous switch value", async ({ page }) => {
  await mockApis(page, { signedIn: true });
  const updates = [];
  await page.route("**/api/user/notifications", (route) => {
    if (route.request().method() === "PUT") {
      updates.push(route.request().postDataJSON());
      return route.fulfill({ status: 503, json: { error: "Test failure" } });
    }
    return route.fulfill({ json: { notifications: {} } });
  });
  await page.goto("/mina-sidor");
  await page.getByRole("button", { name: "Öppna notiser" }).click();
  const toggle = page.getByLabel("Nytt lobby-ATH", { exact: true });
  const before = await toggle.isChecked();
  await toggle.click();
  await expect.poll(() => updates).toEqual([{ lobbyAthEmail: !before }]);
  await expect(toggle).toBeEnabled();
  await expect(toggle).toBeChecked({ checked: before });
});

test("stock API rejects an empty symbol before contacting a data source", async ({ request }) => {
  const response = await request.get("/api/stock?symbol=%20");
  expect(response.status()).toBe(400);
  expect(await response.json()).toEqual({ error: "Stock symbol required" });
});

test("overview cards restore their appearance after changing theme in another tab", async ({ page, context }) => {
  await mockApis(page, { signedIn: true });
  await page.goto("/");
  const games = page.getByRole("region", { name: "Livespel", exact: true });
  const trend = page.getByRole("article", { name: "Spelare i lobbyn" });
  await expect(games.getByRole("listitem")).toHaveCount(10);
  await expect(trend).toHaveCSS("background-color", "rgb(32, 32, 34)");
  await page.evaluate(() => document.fonts.ready);
  const capture = () => games.screenshot({ animations: "disabled" });
  const original = await capture();
  const otherTab = await context.newPage();
  await mockApis(otherTab, { signedIn: true });
  await otherTab.goto("/");
  await expect(otherTab.getByRole("heading", { name: "Översikt", exact: true })).toBeVisible();
  await otherTab.getByRole("button", { name: "Byt till skifferblå" }).click();
  await expect(games).toHaveCSS("background-color", "rgb(48, 59, 74)");
  await expect(trend).toHaveCSS("background-color", "rgb(48, 59, 74)");
  expect((await capture()).equals(original)).toBe(false);
  await otherTab.getByRole("button", { name: "Byt till grafit" }).click();
  await expect(games).toHaveCSS("background-color", "rgb(32, 32, 34)");
  await otherTab.close();
  expect((await capture()).equals(original)).toBe(true);
});

test("hourly comparison fetches once on demand and is hidden after membership expires", async ({ page, isMobile }) => {
  await mockApis(page, { signedIn: true });
  let calls = 0;
  let user = { ...testUser, isSubscriber: true };
  await page.route("**/api/auth/session", (route) => route.fulfill({ json: { authenticated: true, user } }));
  await page.route("**/api/casinoscores/lobby/hourly", (route) => {
    calls++;
    return route.fulfill({ json: { ok: true, baseline: null } });
  });
  await page.goto("/?panel=live");
  const picker = page.getByRole("combobox", { name: "Välj gameshow-vy" });
  const hourly = page.getByRole(isMobile ? "option" : "button", { name: "Timsnitt", exact: true });
  if (isMobile) await picker.click();
  await expect(hourly).toBeVisible();
  expect(calls).toBe(0);
  await hourly.click();
  await expect.poll(() => calls).toBe(1);
  user = { ...user, subscriberUntil: "2020-01-01" };
  await page.reload();
  if (isMobile) await picker.click();
  await expect(page.getByText("Asia Tracker", { exact: true }).filter({ visible: true }).first()).toBeVisible();
  await expect(hourly).toHaveCount(0);
  expect(calls).toBe(1);
});

test("the onboarding link opens once and keeps the selected panel", async ({ page }) => {
  await mockApis(page, { signedIn: true });
  await page.goto("/?onboarding=1&panel=short");
  const guide = page.getByRole("dialog", { name: "Välkommen till EvoTracker" });
  await expect(guide).toBeVisible();
  await expect(page).not.toHaveURL(/onboarding/);
  await guide.getByRole("button", { name: "Börja utforska" }).click();
  await expect(page.locator('[data-panel="short"]')).toBeVisible();
  await page.goto("/?onboarding=1&panel=short");
  await expect(page.locator('[data-panel="short"]')).toBeVisible();
  await expect(guide).toHaveCount(0);
});

test("support link opens once, retains tickets on a failed refresh and stays closed", async ({ page }) => {
  await mockApis(page, { signedIn: true });
  let calls = 0;
  await page.route("**/api/support/tickets", (route) => {
    calls += 1;
    if (calls === 2) return route.fulfill({ status: 503, json: { error: "Internal error" } });
    return route.fulfill({ json: {
      ok: true, viewerEmail: testUser.email,
      tickets: [{ id: "ticket", status: "open", subject: "Testfråga " + calls }],
    } });
  });
  await page.goto("/mina-sidor?support=1");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Testfråga 1")).toBeVisible();
  const refresh = dialog.getByRole("button", { name: "Ladda om" });
  await refresh.click();
  await expect(dialog.getByText("Kunde inte ladda tickets.")).toBeVisible();
  await expect(dialog.getByText("Testfråga 1")).toBeVisible();
  await refresh.click();
  await expect(dialog.getByText("Testfråga 3")).toBeVisible();
  await expect(dialog.getByText("Kunde inte ladda tickets.")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  expect(calls).toBe(3);
  await page.reload();
  await expect(dialog.getByText("Testfråga 4")).toBeVisible();
  await dialog.getByRole("button", { name: "Stäng", exact: true }).click();
  await expect(dialog).toHaveCount(0);
});

test("a delayed short activity response cannot replace a newer interval", async ({ page }) => {
  await mockApis(page, { signedIn: true });
  let release;
  const delayed = new Promise((resolve) => { release = resolve; });
  await page.route("**/api/short/activity?days=*", async (route) => {
    const days = Number(new URL(route.request().url()).searchParams.get("days"));
    if (days === 30) await delayed;
    await route.fulfill({ json: { ok: true, items: [], aggregateShare: days } });
  });
  const slowRequest = page.waitForRequest("**/api/short/activity?days=30");
  await page.goto("/?panel=short");
  await slowRequest;
  const panel = page.locator('[data-panel="short"]');
  await panel.getByRole("button", { name: "Handel & andelar" }).click();
  await panel.getByRole("region", { name: "Handel och andelar" }).getByRole("button", { name: "14D" }).click();
  const share = panel.getByText(/Blankares andel 14D · 14/);
  await expect(share).toBeVisible();
  const finished = page.waitForResponse("**/api/short/activity?days=30");
  release();
  await (await finished).finished();
  await panel.getByRole("button", { name: "Blankningstrend" }).click();
  await expect(share).toBeVisible();
});

test("reopening settings restores the profile and clears unsaved password fields", async ({ page }) => {
  await mockApis(page, { signedIn: true });
  await page.goto("/mina-sidor");
  const open = page.getByRole("button", { name: "Öppna inställningar" });
  const dialog = page.getByRole("dialog");
  await open.click();
  const firstName = dialog.getByLabel("Förnamn");
  await expect(firstName).toHaveValue(testUser.firstName);
  await firstName.fill("Utkast");
  const tab = dialog.getByRole("tab", { name: "Lösenord" });
  await tab.click();
  const current = dialog.getByLabel("Nuvarande lösenord");
  await current.fill("unsaved");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await open.click();
  await expect(firstName).toHaveValue(testUser.firstName);
  await tab.click();
  await expect(current).toHaveValue("");
});

test("overview orders players, price and market cap and keeps each shortcut", async ({ page, isMobile }) => {
  await mockApis(page, { signedIn: true });
  await page.goto("/");
  const metrics = page.getByText("Börsvärde", { exact: true }).locator("../..").getByRole("button");
  await expect(metrics).toHaveText([/^Spelare/, /^Aktiekurs/, /^Börsvärde/]);
  const boxes = await metrics.evaluateAll(buttons => buttons.map(button => button.getBoundingClientRect()));
  expect(boxes[0].x).toBeLessThan(boxes[1].x);
  if (isMobile) expect(boxes[2].top).toBeGreaterThan(boxes[0].top);
  else expect(boxes[1].x).toBeLessThan(boxes[2].x);
  for (const [index, panel] of ["live", "fairvalue", "financial"].entries()) {
    await metrics.nth(index).click();
    await expect(page).toHaveURL(new RegExp("panel=" + panel));
    await page.goBack();
    await expect(metrics.first()).toBeVisible();
  }
});

async function addSessionHint(context, baseURL) {
  await context.addCookies([{ name: "evodata_session", value: "placeholder-session", url: baseURL, httpOnly: true }]);
}

test("session cookie selects a private loading response without leaking the cookie or caching it", async ({ request }) => {
  const response = await request.get("/", { headers: { Cookie: "evodata_session=placeholder-session" } });
  expect(response.ok()).toBeTruthy();
  expect(response.headers()["cache-control"]).toContain("no-store");
  const html = await response.text();
  expect(html).toContain("Laddar EvoTracker");
  expect(html).not.toContain("placeholder-session");
  expect(html).not.toContain("Från live-lobby till");
  const guest = await request.get("/", { headers: { Cookie: "other=unrelated" } });
  expect(await guest.text()).toContain("Från live-lobby till");
});

test("session reload never renders the landing page while verification is delayed", async ({ page, context, baseURL }) => {
  await addSessionHint(context, baseURL);
  await mockApis(page, { signedIn: true });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(() => {
    window.landingSeen = false;
    const observer = new MutationObserver(() => {
      if (/Från live-lobby till|From live lobby to/.test(document.querySelector("h1")?.textContent ?? "")) {
        window.landingSeen = true;
        observer.disconnect();
      }
    });
    observer.observe(document, { subtree: true, childList: true, characterData: true });
  });
  const overview = page.getByRole("heading", { name: "Översikt", exact: true });
  await page.goto("/");
  await expect(overview).toBeVisible();
  expect(await page.evaluate(() => window.landingSeen)).toBe(false);

  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const privateRequests = [];
  page.on("request", req => {
    if (new URL(req.url()).pathname.startsWith("/api/casinoscores/")) privateRequests.push(req.url());
  });
  await page.route("**/api/auth/session", async route => {
    await gate;
    await route.fulfill({ json: { authenticated: true, user: testUser } });
  });
  const checking = page.waitForRequest("**/api/auth/session");
  await page.reload({ waitUntil: "domcontentloaded" });
  await checking;
  try {
    const loading = page.getByRole("status").filter({ hasText: "Laddar EvoTracker" });
    await expect(loading).toBeVisible();
    await expect(loading).toHaveCSS("background-color", "rgb(16, 16, 17)");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(0);
    expect(privateRequests).toEqual([]);
  } finally {
    release();
  }
  await expect(overview).toBeVisible();
  expect(await page.evaluate(() => window.landingSeen)).toBe(false);
  expect(errors).toEqual([]);
});

test("session rejection shows the public page without loading private data", async ({ page, context, baseURL }) => {
  await addSessionHint(context, baseURL);
  const privateRequests = [];
  await page.route("**/api/casinoscores/**", route => {
    privateRequests.push(route.request().url());
    return route.abort();
  });
  await page.route("**/api/auth/session", route =>
    route.fulfill({ status: 401, json: { authenticated: false } }));
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Från live-lobby till");
  expect(privateRequests).toEqual([]);
});

test("session service failure offers retry without flashing public content", async ({ page, context, baseURL }) => {
  await addSessionHint(context, baseURL);
  await mockApis(page, { signedIn: true });
  await page.route("**/api/auth/session", route => route.fulfill({ status: 503, json: {} }), { times: 1 });
  await page.goto("/");
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Kunde inte kontrollera din inloggning");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(0);
  await page.getByRole("button", { name: "Försök igen" }).click();
  await expect(page.getByRole("heading", { name: "Översikt", exact: true })).toBeVisible();
});

test("presence totals reject anonymous and cross-origin requests", async ({ request, baseURL }) => {
  const denied = await request.post("/api/presence?count=1", { headers: { Origin: baseURL } });
  expect(denied.status()).toBe(403);
  expect(denied.headers()["cache-control"]).toContain("no-store");
  expect(await denied.text()).toBe("");
  const foreign = await request.post("/api/presence", { headers: { Origin: "https://example.org" } });
  expect(foreign.status()).toBe(403);
});

test("guests and other admins send heartbeats without requesting or displaying counts", async ({ page }) => {
  for (const user of [null, { ...testUser, isAdmin: true }]) {
    await page.route("**/api/auth/session", (route) => route.fulfill({ json: { authenticated: !!user, user } }));
    await page.route("**/api/presence**", (route) => route.fulfill({ json: { count: 72 } }));
    const heartbeat = page.waitForRequest("**/api/presence**");
    await page.goto("/");
    expect(new URL((await heartbeat).url()).search).toBe("");
    if (user) await expect(page.getByRole("button", { name: "EvoTracker", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: /online/i })).toHaveCount(0);
  }
});

test("owner sees the count next to the logo and it refreshes every 30 seconds", async ({ page }) => {
  await page.clock.install();
  const user = { ...testUser, isAdmin: true, canViewPresence: true };
  await page.route("**/api/auth/session", (route) => route.fulfill({ json: { authenticated: true, user } }));
  let calls = 0;
  await page.route("**/api/presence?count=1", (route) => {
    calls++;
    return calls === 3 ? route.fulfill({ status: 503 }) : route.fulfill({ json: { count: 100 + calls, authenticated: 100, guests: calls } });
  });
  await page.goto("/");
  const logo = page.getByRole("button", { name: "EvoTracker", exact: true });
  const indicator = page.getByRole("button", { name: /online/i });
  await expect(indicator).toHaveAccessibleName("101 online");
  for (const width of [page.viewportSize().width, 320, 375, 1152]) {
    await page.setViewportSize({ width, height: 800 });
    const brand = await logo.boundingBox();
    const online = await indicator.boundingBox();
    const menu = await page.getByRole("button", { name: "Kontomeny" }).boundingBox();
    expect(online.x).toBeGreaterThanOrEqual(brand.x + brand.width);
    expect(Math.abs(menu.y + menu.height / 2 - online.y - online.height / 2)).toBeLessThan(3);
    expect(menu.x + menu.width).toBeLessThanOrEqual(width);
  }
  await page.setViewportSize({ width: test.info().project.name === "mobile" ? 320 : 1280, height: 800 });
  await indicator.click();
  const panel = page.getByRole("region", { name: "Besökare online" });
  await expect(panel).toBeVisible();
  const bounds = await panel.boundingBox();
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(page.viewportSize().width);
  await expect(panel.locator("dt")).toHaveText(["Inloggade", "Gäster"]);
  await expect(panel.locator("dd")).toHaveText(["100", "1"]);
  await page.clock.fastForward(30000);
  await expect(indicator).toHaveAccessibleName("102 online");
  await expect(panel.locator("dd")).toHaveText(["100", "2"]);
  await page.clock.fastForward(30000);
  await expect(panel).toContainText("Kunde inte hämta antalet");
  await expect(panel.locator("dd")).toHaveCount(0);
  await page.clock.fastForward(30000);
  await expect(indicator).toHaveAccessibleName("104 online");
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await indicator.click();
  await logo.click();
  await expect(panel).toBeHidden();
});

test("the original owner sees totals without an email prompt or general admin rights", async ({ page }) => {
  const user = { ...testUser, isAdmin: false, canViewPresence: true };
  await page.route("**/api/auth/session", (route) => route.fulfill({ json: { authenticated: true, user } }));
  await page.route("**/api/presence?count=1", (route) =>
    route.fulfill({ json: { count: 7, authenticated: 2, guests: 5 } }));
  await page.goto("/");
  await page.getByRole("button", { name: "7 online" }).click();
  const panel = page.getByRole("region", { name: "Besökare online" });
  await expect(panel.locator("dd")).toHaveText(["2", "5"]);
  await expect(panel).not.toContainText("Glömt ditt lösenord?");
});
