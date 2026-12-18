# 📊 Aktieåterköpsanalys

> ✨ *Ett personligt hobbyprojekt som växte till något större.*

Jag började bygga detta som ett litet sidoprojekt för att skapa en enkel live-funktion för att följa Evolution, ett bolag jag själv är intresserad av. Tanken var bara att visualisera deras återköp i realtid – men det ena ledde till det andra. Idag har det utvecklats till ett fullt verktyg med grafer, analyser och interaktiv funktionalitet.  
Det här projektet är både ett sätt för mig att lära mig mer om finansdata, och att utvecklas som utvecklare – och jag fortsätter bygga vidare på det löpande eftersom det är både roligt och utmanande.

---

## 🚀 Funktioner

- 🔁 **Återköpsstatus**  
  Visar aktuell status för pågående aktieåterköpsprogram, inklusive:  
  • Återstående kassa  
  • Antal aktier som kan köpas

- 📈 **Evolutions ägande**  
  Visualiserar hur många aktier Evolution själva äger över tid, samt ägarandel i procent.

- 📊 **Totala aktier**  
  Graf över hur antalet totala aktier förändras över tid, inklusive:  
  • Återköp  
  • Indragningar

- 📆 **Återköpshistorik**  
  Ger detaljerad historik för återköp, både:  
  • Dagligen  
  • Årligen  
  Inkluderar genomsnittligt pris och handelsvolym.

- 💸 **Återinvestering till investerare**  
  Kombinerar utdelningar och återköp för att visa:  
  • Total återinvestering till aktieägare  
  • Direktavkastning i %

- 📊 **Interaktiva grafer**  
  Byggda med [Recharts](https://recharts.org) för responsiv och interaktiv datavisualisering.

- 📱 **Mobilanpassning**  
  Fullt responsiv design med [Material UI (MUI)](https://mui.com) – fungerar smidigt på både desktop och mobil.

---

## 🛠️ Teknikstack

| Teknik        | Användning                             |
|---------------|-----------------------------------------|
| **React**     | UI-komponenter och routing              |
| **MUI**       | Responsiv design och komponentbibliotek |
| **Recharts**  | Grafer och datavisualisering            |
| **JavaScript**| Logik och databehandling (ES6+)         |
| **JSON**      | Hantering av statisk data               |

---

## Local Backup (Upstash -> Local)

Projektet använder Upstash/Redis för dynamisk data. För lokal backup och restore:

1. Starta lokal Redis:
```bash
npm run redis:local:up
```

2. Ta backup från Upstash till lokal fil:
```bash
npm run backup:upstash
```
Filen sparas i `backups/upstash/`.

3. Återställ backup till lokal Redis-container:
```bash
npm run restore:local-redis -- backups/upstash/<din-backupfil>.json
```

4. Stäng lokal Redis när du är klar:
```bash
npm run redis:local:down
```

Tips för lokal analys:
- Sätt `LOCAL_REDIS_URL=redis://127.0.0.1:6379` i `.env.local` för att köra lobbydata helt lokalt (utan Upstash-läsning för csStore).
- Timjämförelsen (00–23) laddas från den privata hourly-endpointen för inloggade Premium-, Founder- och adminkonton.
- Sätt `CS_MAX_SAMPLES` i `.env`/`.env.local` (t.ex. `50000`) för att behålla fler mätpunkter per spel lokalt.

## Säker underhållskonfiguration

Skrivande synk- och diagnostik-endpoints kräver en bearer-token. Sätt `CRON_SECRET` som gemensam hemlighet, eller använd de mer avgränsade variablerna `BUYBACKS_SYNC_SECRET`, `SHORT_SYNC_SECRET` och `DEBUG_KV_SECRET`. Demokontot är avstängt om `DEMO_ACCOUNT_PASSWORD` saknas. Lägg aldrig dessa värden i repot.

Feedback-API:t behöver `FEEDBACK_SLACK_WEBHOOK` eller både `RESEND_API_KEY` och `FEEDBACK_EMAIL_TO`. I produktion används Redis för IP-begränsning; utan Redis eller en fungerande leveranskanal returnerar API:t ett fel i stället för att bekräfta ett oskickat meddelande.

## Fair value-modell v3

Fair value-modell v3 använder åtta sammanhängande kvartal för tillväxtjämförelsen och de senaste fyra för bolagets vinst- och kassaflödesbas. `valuationFundamentals.js` validerar rapportunderlaget, `valuationProjection.js` prognostiserar och diskonterar, och `fairValueUtils.js` sammanställer scenarierna. Marginalen påverkar både DCF och P/E. Bolagsvärdena delas med dagens utestående aktieantal; historisk EPS multipliceras inte med en återköpsfaktor.

Underlaget i `financialReports.json` har separata `valuationInputs` i MEUR med länkar till [bokslutet 2025](https://mb.cision.com/Main/12069/4304629/3923659.pdf) och [halvårsrapporten 2026](https://storage.mfn.se/bbf67910-dce3-4b0c-8228-de12e62c78f6/evo-q2-2026-07-17-eng.pdf). Q1 2026 härleds från H1 minus Q2, Q3 2025 från rullande tolv månader juni 2026 minus Q4 2025 och H1 2026. Fritt kassaflöde för dessa kvartal är operativt kassaflöde minus materiell och immateriell capex; obligationsinlösen ingår inte.

Modellens FCFE-bas är operativt kassaflöde + betald skatt − skattekostnad − ränteintäkt efter skatt − capex − leasingamortering. Identifierad skattefri engångsvinst tas bort från vinst och rörelseresultat. Rapporterad skattekostnad används som normaliserad kontant skatt. Prognosen håller kassakonvertering, capex/omsättning och leasing/omsättning konstanta; tillväxten tonas mot terminaltillväxten under fem år. Inga framtida återköp eller ny upplåning antas. Räntebärande skuld utöver leasing kräver separat skuldmodellering och stoppar beräkningen.

FCFE diskonteras med avkastningskrav på eget kapital i EUR och omräknas med oförändrad EUR/SEK. Överskottskassa är senaste rapportkassa minus kända återköp efter rapportdagen, spärrad kassa, aktuella skatteåtaganden netto och en rörelsereserv på 15% av TTM-omsättningen, lägst noll. Kassaflöden efter rapportdagen uppskattas inte. Båda metoderna inkluderar samma kassatillägg, vilket gör att sammanvägningen tar med det en gång. Viktningen 55% DCF / 45% P/E är inte historiskt kalibrerad. Terminalvärdets andel av rörelsevärdet visas separat; scenariointervallet är inget konfidensintervall.

Nya rapporter behöver komplett verifierat kassaflödes- och balansunderlag. Lokala beräkningsfält får bara komplettera API-data med samma period, omsättning, vinst och kassa; en ändrad rapportversion måste granskas. Saknas underlag visas datakontroll i stället för ett schablonvärde. Egna scenarier sparas under en versionsspecifik webbläsarnyckel så att äldre modellantaganden inte förs över automatiskt.

Q3 2026 är hämtat från den bifogade svenska rapporten, som finns i `public/reports/evo-q3-2026-swe-2026-10-23-final.pdf`. Belopp i rapportens kEUR-tabeller är omräknade till MEUR. EBITDA justerad för 12,097 MEUR engångskostnader hålls skild från rapporterad EBITDA; EBIT och periodens vinst inkluderar kostnaderna. Skatteåtaganden netto är 1 035,900 minus 624,597 MEUR. Utestående aktier den 30 september är 183 058 121 registrerade aktier minus 757 092 egna aktier.

Omsättningsprognosens Q3-estimat 564,8 MEUR (Live 481,8 och RNG 83,0) finns i `revenueForecastHistory.js` med dokumentationsdatum, datatäckning och då visat intervall. Det är dokumenterat genom användarens skärmbilder den 23 oktober, inte en automatiskt tidsstämplad prognos före rapportpubliceringen. Jämförelsen hämtar utfall från rapportdata och räknar procentfel som `(estimat − utfall) / utfall`. Från Q4 2026 använder Live senaste tillgängliga rapportkvartalets intäkt per observerad spelare; äldre modellkontroller behåller tvåkvartalssnittet. RNG använder fortsatt medianen av de senaste fyra kvartalens tillväxt. Ändringen av Live är en aktuell kalibrering och har ännu inte validerats mot framtida utfall. Lägg till nya dokumenterade estimat i historiken utan att ändra tidigare värden.

## Kontroller och publika informationssidor

[Quality checks](.github/workflows/quality.yml) körs vid pull requests och push till `main` och kan startas manuellt i GitHub Actions. Jobbet installerar från låsfilen med Node.js 22 och kör lint, formateringskontroll, tester med tillfällig Redis, produktionsbygge och webbläsartester. Det kräver inga produktionsnycklar. Webbläsartesterna i CI återanvänder bygget med `PLAYWRIGHT_PREBUILT=1`.

- `npm test` kör logik- och regressionstester. `npm run test:coverage` kör samma tester och skriver `coverage.info` för källfiler som laddats av Node-testerna. GitHub Actions sparar rapporten i 14 dagar.
- `npm run lint` kontrollerar bland annat React-regler. Befintliga avvikelser för `set-state-in-effect` räknas per fil i `eslint-suppressions.json`. Kör `npx eslint . --prune-suppressions` när du har åtgärdat en avvikelse.
- `npm run format:check` kontrollerar gemensamma UI-komponenter, blankningsvyn och utvalda vyer med Prettier. `npm run format` formaterar samma filer.
- `npm run build` verifierar produktionsbygget.
- Installera testwebbläsaren med `npx playwright install chromium` och kör `npm run test:e2e` för dator- och mobilflöden. Testerna bygger appen och startar en lokal produktionsserver på port 3100 med simulerade API-svar för konto- och marknadsdata. Inga riktiga konton skapas och inga notifieringar skickas.

Projektet använder Node 22, Next 16 och en gemensam instans av yahoo-finance2 v4. Starta inte en annan Next-process i samma arbetskatalog samtidigt som webbläsartesterna; testerna bygger i samma `.next`-katalog. Testutdata ligger i ignorerade `test-results/` och `playwright-report/`.

De publika sidorna `/calendar`, `/methodology` och `/privacy` kräver ingen session. Kalendern underhålls i `src/app/data/financialCalendar.js` med länkar till officiella källor. Händelser utan bekräftat klockslag exporteras som heldagar; kända klockslag tolkas i `Europe/Stockholm`. Nedladdade kalenderfiler uppdateras inte automatiskt om ett datum ändras.

Startsidan visar fasta exempelvärden som aldrig hämtas från den privata datainsamlingen. Kontojämförelsen använder samma historikgränser som åtkomstkontrollen. Favoritvyer sparas endast i aktuell webbläsare och ändrar inte vilka paneler kontot får öppna.

Publik kontaktadress och standarddomän finns i `src/config/site.js`. Sätt `NEXT_PUBLIC_SITE_URL` till webbplatsens publika ursprung vid driftsättning så att metadata, robots och sitemap använder samma adress. Integritetstexten beskriver nuvarande lagring och måste uppdateras om leverantörer eller raderingsflöden ändras.

### Administratörer och lösenordsåterställning

Administratörsbehörighet kräver både en godkänd adress i `adminAccess.js` eller `ADMIN_EMAIL` och en verifierad brevlåda. Vid första driftsättningen behöver även befintliga administratörer använda **Glömt lösenord** och sedan logga in igen. Återställningslänkar som skapats före uppgraderingen behöver beställas på nytt.

Kontrollera före driftsättning att e-postleveransen fungerar och att `APP_ORIGIN`, `NEXT_PUBLIC_SITE_URL` eller `VERCEL_PROJECT_PRODUCTION_URL` pekar på rätt HTTPS-domän. I produktion används aldrig inkommande anropsadress som reserv för länkarna. Ett lösenordsbyte gör gamla sessioner och återställningslänkar ogiltiga. Samtidiga kontoändringar kan ge HTTP 409. Hämta då aktuella uppgifter före ett nytt försök.

### Redis-tester

Kör `npm test` med `AUTH_TEST_REDIS_URL`, `HOURLY_TEST_REDIS_URL` och `LOBBY_DAILY_TEST_REDIS_URL` satta till en separat lokal Redis-instans. Utan dessa variabler hoppas respektive integrationstest över. Kontotesterna använder en egen nyckelrymd och simulerar REST-gränssnittet mot lokal Redis. De skickar inga mejl.


### Lobbyöversiktens kodstruktur

- `src/lib/csStore.js` samlar lagringens publika funktioner. Anslutning, mätvärden, tidsserier, dagsaggregat, toppar, baslinjer, insamlingsstatus och sparade översikter har separata moduler.
- `src/app/api/casinoscores/lobby/overview/route.js` ansvarar för behörighet, historikgränser, HTTP-cache och felmeddelanden. `lobbyOverviewService.js` använder först minnescachen, sedan en aktuell sparad översikt och bygger vid behov om resultatet från mätdata.
- `lobbyOverviewSources.js` väljer dagsaggregat eller rådata. `lobbyOverviewMetrics.js` beräknar nyckeltal, `lobbyOverviewPeaks.js` hanterar toppar och `lobbyOverviewPersistence.js` läser och sparar översikterna.
