// Verifies Q3 report publication, documented forecast errors and Q4 calibration.

import { test, expect } from "@playwright/test";

const testUser = { email: "browser-test@example.com", firstName: "Test", lastName: "User", isSubscriber: false, isAdmin: false, profile: { shares: 0, avgCost: 0 } };

async function mockApis(page, { signedIn = false } = {}) {
  let authenticated = signedIn;
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.startsWith("/api/calendar/")) return route.continue();
    if (path === "/api/auth/session") return route.fulfill({ json: { authenticated, user: authenticated ? testUser : null } });
    if (path === "/api/auth/login" || path === "/api/auth/register") {
      authenticated = true;
      return route.fulfill({ json: { user: testUser } });
    }
    if (path === "/api/extended-lobby") return route.fulfill({ status: 503, json: { error: "Test service unavailable" } });
    return route.fulfill({ json: { items: [], data: [], games: [], current: [], latest: [], totalPercent: 0 } });
  });
}

test("Q3 report exposes the published data and downloadable source", async ({ page, request }) => {
  await mockApis(page, { signedIn: true });
  await page.goto("/?panel=report");
  await expect(page.getByRole("heading", { name: "Senaste rapportdata för Q3 2026", exact: true })).toBeVisible();
  const pdfLink = page.getByRole("link", { name: "Läs rapporten (PDF)", exact: true });
  await expect(pdfLink).toHaveAttribute("href", "/reports/evo-q3-2026-swe-2026-10-23-final.pdf");
  const pdf = await request.get(await pdfLink.getAttribute("href"));
  expect(pdf.ok()).toBeTruthy();
  expect(pdf.headers()["content-type"]).toContain("application/pdf");
});

test("forecast preserves the Q3 estimate and moves the calibrated model to Q4", async ({ page }, testInfo) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.clock.install({ time: new Date("2026-10-23T08:00:00Z") });
  await mockApis(page, { signedIn: true });
  await page.route("**/api/auth/session", (route) => route.fulfill({ json: { authenticated: true, user: { ...testUser, isSubscriber: true } } }));
  const forecastDailyTotals = Array.from({ length: 22 }, (_, index) => ({
    date: `2026-10-${String(index + 1).padStart(2, "0")}`, avgPlayers: 76440,
  }));
  await page.route("**/api/casinoscores/lobby/overview**", (route) => route.fulfill({ json: { forecastDailyTotals, generatedAt: "2026-10-22T22:00:27.768Z" } }));
  await page.goto("/?panel=gameshow");
  const panel = page.locator('[data-panel="gameshow"]');
  const chart = panel.getByRole("region", { name: "Live-spelare över tid" }).locator(".recharts-surface").first();
  await expect(chart).toBeVisible();
  expect((await chart.boundingBox()).y).toBeLessThan(800);
  expect(await panel.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  const outcome = page.getByRole("region", { name: "Prognos mot utfall", exact: true });
  await expect(outcome).toBeVisible();
  await expect(outcome).toContainText("564,8 MEUR");
  await expect(outcome).toContainText("526,125 MEUR");
  await expect(outcome).toContainText("+7.35%");
  await expect(outcome).toContainText("+8.75%");
  await expect(outcome).toContainText("-0.10%");
  await expect(page.getByText("Q4 2026", { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/500,2/).first()).toBeVisible();
  await expect(page.getByText("Q1 2026", { exact: true })).toBeVisible();
  await expect(outcome).toContainText("88/92 dagar");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  await page.screenshot({ path: testInfo.outputPath("q3-forecast-outcome.png"), fullPage: true });
  await page.getByRole("button", { name: "EN", exact: true }).click();
  await expect(page.getByRole("region", { name: "Forecast versus actual", exact: true })).toContainText("+7.35%");
  expect(errors).toEqual([]);
});

test("forecast counts recovered dates once and uses them in the revenue estimate", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-10-04T08:00:00Z") });
  await mockApis(page, { signedIn: true });
  await page.route("**/api/auth/session", route =>
    route.fulfill({ json: { authenticated: true, user: { ...testUser, isSubscriber: true } } }));
  await page.route("**/api/casinoscores/lobby/overview**", route => route.fulfill({ json: {
    forecastDailyTotals: [
      { date: "2026-10-01", avgPlayers: 70000 },
      { date: "2026-10-02", avgPlayers: 80000, partial: true },
    ],
    forecastEstimates: [{ date: "2026-10-03", avgPlayers: 79320, estimated: true }],
    dailyQuality: {
      "2026-10-02": { partial: true },
      "2026-10-03": { estimateMethod: "per-game-weekday-slots", estimated: true },
    },
  } }));
  await page.goto("/?panel=gameshow");
  const panel = page.locator('[data-panel="gameshow"]');
  await expect(panel).toContainText("3/3 dagar · 1 kompletta · 1 partiella · 1 uppskattade");
  await expect(panel).toContainText(/76\s440/);
  await expect(panel).toContainText("500,2");
  await expect(panel.getByRole("region", { name: "Live-spelare över tid" }).locator("circle")).toHaveCount(2);
  expect(await panel.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
});

test("quarterly player dates stay separated from October through December", async ({ page }, testInfo) => {
  await page.clock.install({ time: new Date("2026-12-18T08:00:00Z") });
  await mockApis(page, { signedIn: true });
  await page.route("**/api/auth/session", (route) =>
    route.fulfill({ json: { authenticated: true, user: { ...testUser, isSubscriber: true } } }));
  const forecastDailyTotals = Array.from({ length: 78 }, (_, index) => ({
    date: new Date(Date.UTC(2026, 9, index + 1)).toISOString().slice(0, 10),
    avgPlayers: Math.round(76000 + 3200 * Math.cos(index * 0.53) + 1800 * Math.sin(index * 1.7)),
  }));
  await page.route("**/api/casinoscores/lobby/overview**", (route) =>
    route.fulfill({ json: { forecastDailyTotals } }));
  await page.goto("/?panel=gameshow");
  const chart = page.getByRole("region", { name: "Live-spelare över tid" });
  await expect(chart).toContainText("78 uppdateringar");
  const dates = chart.locator(".recharts-xAxis .recharts-cartesian-axis-tick-value");
  await expect(dates.first()).toHaveText("1 okt");
  await expect(dates.last()).toHaveText("17 dec");
  await page.evaluate(() => document.fonts.ready);
  const labels = await dates.evaluateAll((elements) =>
    elements.map((el) => {
      const { left, right } = el.getBoundingClientRect();
      return { left, right };
    }));
  expect(labels.length).toBeGreaterThanOrEqual(3);
  for (let i = 1; i < labels.length; i++) {
    expect(labels[i].left - labels[i - 1].right).toBeGreaterThanOrEqual(14);
  }
  await chart.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await chart.screenshot({ path: testInfo.outputPath("quarter-dates.png"), scale: "css" });
  await chart.locator(".recharts-area-curve").hover({ force: true });
  await expect(chart.locator(".recharts-tooltip-label")).toHaveText(/\d+ november 2026/);
});
