# Dygnshistorik för vanliga lobbyn

Beskriver hur spelartrenden väljer källa, kontrollerar täckning och publicerar avslutade dygn.

`GAMES` i `src/config/games.js` styr hela spelurvalet. Spel med `dailyTrackingFrom` ingår först från sitt första hela mätdygn. Till och med den 9 september 2026 omfattar urvalet 37 spel; från den 10 september ingår även Disco Balls (38 spel). Samma datumstyrda urval används vid beräkning och validering av sparade dygn. Unibets större Extended Lobby får inte bidra med andra spel. Alias som `crazy-time:a` och `fan-tan-live` mappas före jämförelsen.

Unibet-insamlingen sparar `regularLobbyReadings` tillsammans med sin befintliga historik. För varje vanligt lobbyspel väljs det högsta giltiga värdet från Unibet och huvudkällan, högst 20 minuter gammalt. Ursprunglig källa och mättid bevaras. Vid återberäkning kan luckor i `regularLobbyReadings` fyllas från samma observations verifierade Unibet-rader (`provider` och Evolution-id). Redan giltiga mätningar bevaras. Rader tillagda från huvudkällan utan ursprunglig mättid får inte behandlas som färsk Unibet-data. Frysta, framtida, saknade och ogiltiga värden används inte. En förändrad huvudmätning hålls inte kvar som fryst enbart på grund av en äldre snapshot.

Dygnsberäkningen använder högst en komplett observation per tiominutersintervall. Vid flera insamlingar i samma intervall används den senaste kompletta observationen. Samtliga konfigurerade spel måste finnas i varje observation. Dygnssnittet är summan av spelsnitten från samma intervall; två källor ger inte två röster. Detta är ett snitt av observationer, inte ett kontinuerligt mätt antal unika personer.

Ett dygn kräver minst 90 procent av sina förväntade intervall samt minst hälften av intervallen i varje lokal timme. Normala dygn har 144 intervall; Stockholms sommartidsbyten ger 138 eller 150. Vid minst 50 procent av intervallen får dagen visas som partiell. Glesare dygn saknar uppmätt dygnssnitt. Täckningen finns i `dailyQuality`.

Äldre dagar rekonstrueras från bevarad Unibet-historik och tillgängliga huvudmätningar. Kända återhämtningsskrivningar tas bort från huvudserien före källjämförelsen. Frysta huvudserier med minst fyra identiska observationer över minst 30 minuter används inte. Osparade huvudvärden går inte att återställa; historiken beskriver de faktiskt bevarade källvärdena.

Färdiga dygn sparas separat i `cs:lobby:regular-daily:v1`, med metod, spelurval, täckning och spelsnitt. Högst 730 dygn behålls. Ett atomärt Redis-script hindrar en äldre eller glesare beräkning från att ersätta ett bättre underlag. Originalserierna och deras dygnsaggregat skrivs inte över. Korrigeringarna läses med en minuts processcache och appliceras på trend, spelgrafer, prognosunderlag och dagsrapporter.

Varje lyckad Unibet-insamling försöker färdigställa föregående Stockholmsdygn. Redan färdiga dygn behöver ingen ny råhistorikläsning. Om översikten inte publicerats ännu försöker nästa insamling igen. Den ordinarie materialiseringsrouten finns kvar, och dagsutskicket kontrollerar täckningen innan det använder dygnssnittet. Månadsöversikten uppdateras tillsammans med dygnsöversikterna.

Läsningarna för en ny dag är begränsade till 288 Unibet-poster och tre dagars spelserier. Ingen sådan återberäkning sker för varje besökare. Att lagra källmetadata ökar Unibet-posternas storlek, men behåller befintlig historikgräns och använder redan gjorda källanrop.

Offlinegranskning av exporter:

```sh
node scripts/backfillRegularLobbyDaily.mjs --input /path/to/unibet-export.json --primary /path/to/primary-export.json --from 2026-08-26 --to 2026-09-07 --output /path/to/review.json
```

För publicering används samma kommando med `node --env-file=<vald miljöfil>` och `--write`. Det kräver uttrycklig KV REST-konfiguration och avvisar `LOCAL_REDIS_URL`. Scriptet sparar en återställningskopia före ändring, publicerar separata korrigeringar och uppdaterar sex översiktsintervall samt månadsöversikten. Använd bara datum som verkligen täcks av exporten; första dygnet i en begränsad historik kan vara avklippt av retention.

Verifiering: `npm test` och `npm run build`. Sätt `LOBBY_DAILY_TEST_REDIS_URL` till en separat Redis-instans på localhost för tester av atomär publicering och samtidiga skrivningar. Dessa tester får inte köras mot produktionsdatabasen.

Den 9 september 2026 fylls i lobbytrenden med ett uttryckligen godkänt estimat: snittet av de uppmätta dygnsvärdena den 8 och 10 september. `estimatedDates`, punktens `estimated` och `dailyQuality` anger ursprung och grann-datum. Grafen märker värdet som uppskattat. Rådata, spelsnitt och täckningsstatus ändras inte av estimatet. Det räknas om från grann-dagarna och ersätts av uppmätt data om dagen senare blir komplett.

## Rekonstruktion av korta luckor i spelargraferna

Efter att vanliga korrigeringar och cache har lästs lägger `recoverLobbyTrends` till markerade punkter i lobby- och spelgraferna. Värden med komplett eller partiell mätning har företräde. Råserier, CSV, `forecastDailyTotals` och dygnsrapporter förblir separata från estimat. Omsättningsprognosen kompletterar endast sitt målkvartal med `forecastEstimates` från arkivet per spel. Varje avslutat dygn väger lika. Historiska kalibreringsvärden och tidigare dokumenterade prognoser ligger kvar. ETag räknas om för det kompletterade svaret.

- För 20 november samt 4, 15, 16 och 17 december 2026 används verifierade tiominutersvärden per spel ur timarkivet. Högsta giltiga värde från de två källorna räknas en gång per intervall. Vid minst 130 av 144 intervall används spelets observerade snitt.
- Vid lägre täckning jämförs samma lokala klockslag på de tre närmaste kompletta likadana veckodagarna inom fyra veckor. Ett saknat intervall får medianen om minst två jämförelser finns. Minst 130 intervall måste täckas efter komplettering. Om alla bevarade mätningar är noll används det observerade nollsnittet och dagen märks som uppskattad vid låg täckning. Inga värden skapas för spel helt utan observationer.
- För 21–24 februari, 25–26 april och 5 september 2026 används samma veckodag en vecka före och efter. Båda dagarna måste ha värden för de ursprungliga spelen. Septemberdagar med godkända grannestimat kan även visa respektive spels grannsnitt.
- För 8 juli–24 september 2025 saknas tillräckligt jämförelseunderlag. Den luckan lämnas öppen.

För att återskapa arkivunderlaget används en lokal katalog med `live.json` (översiktens `dailyQuality`) och en fil per datum, `YYYY-MM-DD.json`, med `points` från `cs:hourly:candidates:v1:day:YYYY-MM-DD`. Varje punkt är en avkodad rad med spel-id, tid i millisekunder, antal spelare, källa och verifieringsflagga. Ta med jämförelsedagarna. Skriptet läser bara lokala filer och skriver aggregerade snitt och täckning till standardutmatningen för granskning.

```sh
node scripts/recoverLobbyGaps.mjs /path/to/archive 2026-11-20 2026-12-04 2026-12-15 2026-12-16 2026-12-17 > /tmp/review-lobby-days.js
diff -u src/app/data/recoveredLobbyDays.js /tmp/review-lobby-days.js
```


Vid dygnskörningen får en dag under 50 procents täckning ett separat fält `estimate` om timarkivet räcker. För automatiska estimat används bara tidigare kompletta veckodagar inom fyra veckor. Sommartidsbyten och dagar utan tillräckligt jämförelseunderlag lämnas öppna. Kompletta eller partiella observationer har alltid företräde. Dagar i prognosen visar därför både antal inkluderade dagar och hur många som är kompletta, partiella eller uppskattade.
