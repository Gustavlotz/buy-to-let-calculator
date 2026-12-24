# Handoff: rental property calculator

Written 2026-12-22.

## Where things stand

Updated 2026-12-22. **The app runs and the build is complete.** Interface, charts, reference comparison, browser check and README are done.

- Year 1 cash flow and upfront cash match the reference calculator to within R1 on ten deals (`app/calc/reference.test.ts`). The difference is rounding: the site adds up rounded rows.
- Checks run in git hooks, with no CI (see "Checks" in the README). They follow Travelstart's white-label, without Jira, Sonar, reviewer and deploy steps.
- `app/model/store.ts` has tests for saving, scores, overrides, the overall verdict, and exporting and importing a checklist. Unreadable saved data was checked in Chrome only.

### How it got here

1. A Vue copy of the calculator at https://riskestate.com/buy-to-let-calculator was finished. Its amounts matched the live site on ten deals.
2. The owner then sent a larger build spec (condensed below). That first version's `src/lib/`, components and `App.vue` were deleted to restructure for it.
3. The owner asked to use Property24's `BondCalcMatrices` endpoint for up-to-date figures. It was removed on 2026-12-23 (see "Decisions from the owner").

## What exists

| Path | What it does |
|---|---|
| `app/calc/` | Pure TypeScript, no Vue. `yearOne.ts` (upfront, monthly, yields), `projection.ts` (month by month and tax, for the bond term), `cashBook.ts` (trust and funder cash), `tax.ts`, `loanLedger.ts`, `irr.ts`, `maxOffer.ts`, `rules.ts`, `analyse.ts` (runs it all for one property) |
| `app/config/` | Tariffs and tax tables. Each source has a URL and `checkedOn` date |
| `app/model/fields.ts` | Every setting: label, limits, default, and whether the default is a placeholder |
| `app/model/document.ts` | The saved document, plus checks for loaded and imported files |
| `app/model/oldFiles.ts` | Brings files from before 2026-12-23 up to date |
| `app/model/checklist.ts` | The due diligence checks, their statuses and the overall verdict |
| `app/model/missing.ts` | The figures and rule limits a property still needs before it can pass |
| `app/model/store.ts` | State, autosave, import/export, add/duplicate/delete, `results` |
| `app/model/metrics.ts` | Result labels and text, rule descriptions, verdict labels |
| `app/format.ts` | Rand, percentage and number input formatting |
| `app/style.css` | Colour and font tokens, shared classes |
| `app/location/shared/googlePlaces.ts` | Address search and place details from Google Places. Part 1 of the location module |
| `scripts/schoolList.ts` | Reads the department's spreadsheet as zipped XML and repairs swapped columns and missing decimal points in coordinates. `scripts/update-schools.ts` downloads and saves it, `modules/areaLists.ts` runs that by itself in development and before each build, and `server/routes/school-list.json.get.ts` serves it and becomes a file in the static site |
| `app/components/area/` | Part 2. Each module gets the chosen `Place`. Schools lists nearby schools from the Department of Basic Education's list, and universities from Google Places, with straight-line distances; quality and admission areas must be checked with the schools. Transport lists stations, stops, minibus taxi ranks and routes, and motorway junctions from the saved list, and asks Google Places for bus stops only where the list has none. Travel times go to the places the owner names, with Google Routes. Jobs counts the formal jobs within 10 km, for seven metros (see "Jobs list" in the README). Safety lists police stations from Google Places and shows 5 and 10 year crime trends for the station the owner picks, suggests the station from a saved map of police areas, and looks up neighbourhood watch areas in the Western Cape (see "Crime figures" in the README). Water shows Cape Town's current water alerts and a 12-month count for the suburb (see "Water alerts" in the README), and the municipality's 2023 Blue Drop score (see "Blue Drop scores"). Municipal services shows audit opinions, electricity billed against bought, and irregular spending from the Treasury's Municipal Money (see "Municipal figures" in the README). Supply shows new developments in Cape Town, Johannesburg and Ekurhuleni, building sites, vacant land and satellite photos, and keeps three counts made by hand (see "Supply" in the README and "Supply plan"). Filling the slot of `AreaModule.vue` removes its "Not built yet" label |
| `app/app.vue`, `app/pages/`, `app/components/` | The interface: a page for each tab, and one for each property |

## Still open

1. The owner's own figures for the settings marked as placeholders, including both funding split percentages.
2. The tax specialist's review (see "Modelling choices" below).
3. Deeds Office fees checked against the gazette.
4. Section 20A: the warning starts at a 39% marginal rate. That is income above R695 800. A 2025 proposal lowers the threshold to R673 000 from 1 March 2026, but its enactment was not confirmed. If it applies, incomes between the two get no warning, so the warning must start lower.

Features for later are in `docs/later-features.md`.

## To do: an API for the area lists

The published site is only files, so its school, transport, jobs, crime, water alert, municipal and building site lists stay as they were at the last build. The owner wants an API so that they stay current without a rebuild (2026-12-22). It is not built yet.

- **What it does:** a small server refreshes the lists in the background and serves the saved copy. A visitor never waits for a download: the transport lists can take minutes, and Overpass is often overloaded.
- **What to reuse:** `scripts/update-schools.ts`, `scripts/update-transport.ts`, `scripts/update-jobs.ts`, `scripts/update-crime.ts`, `scripts/update-water.ts`, `scripts/update-municipal.ts` and `scripts/update-building-sites.ts` download the lists and keep the last good copy when a source fails. The routes in `server/routes/` already serve them at `/school-list.json`, `/transport-list.json`, `/jobs-list.json`, `/crime-list.json`, `/police-areas.json`, `/water-list.json`, `/municipal-list.json` and `/building-site-list.json`, so the app can keep its addresses.
- **What to change:** `modules/areaLists.ts` only refreshes in development and before a build. The server needs its own schedule, and storage that survives a restart.
- **Decide first:** where to host it. It replaces "no backend" in the spec for these lists only; properties stay in the browser.
- **Until then:** rebuild and publish about once a month. Lists are downloaded again 30 days after the last check.

## Transport plan

Agreed 2026-12-22. All three parts are built, but not yet tried with a real Google key. The aim is to show what runs near a property, including MyCiTi and minibus taxis.

1. **Ranks, stops and stations.** A script like `scripts/update-schools.ts` combines the city lists with OpenStreetMap into one saved file. The app removes duplicates when it looks up a place (`app/location/transport/transportSearch.ts`): city stops win, then the newest survey, but a Gautrain station is never merged with a Metrorail one. Results from the saved list show their source, and the survey year where it is known. Places surveyed more than five years ago are marked "Old survey". Where there is no city list, say "may be incomplete". Google Places fills gaps for bus stations and stops only.
2. **Local knowledge.** A note for each property on what runs there and when, and one on what was checked with the schools (`transportNotes` and `schoolNotes`).
3. **Travel times.** Google's Routes API (`app/location/travel/travelTimes.ts`), by car and by public transport, to at most five destinations the owner names. They are saved once for all properties (`destinations`). The times are for the next Tuesday at 07:30. The API accepts calls from a browser (checked 2026-12-22), but must be enabled on the key. Results may not be saved, so they are fetched again. Google does not know minibus taxis.

| Area | Source | What it has |
|---|---|---|
| Cape Town | [Transport layers](https://citymaps.capetown.gov.za/agsext/rest/services/Theme_Based/Transport/MapServer) 3, 4 and 5, and the [fare survey](https://services6.arcgis.com/nyYfO9SxHU2ChQd9/arcgis/rest/services/Minibus_taxi_fares_surveyed_between_2023_2025_Rev2_06112026/FeatureServer/0) | MyCiTi routes and stops, 1,466 taxi routes, 246 taxi ranks with fares (surveyed 2022 to 2025) |
| Johannesburg | [Transportation layers](https://ags.joburg.org.za/server/rest/services/Transportation/MapServer) 6, 23, 56 and 58 | 58 Rea Vaya stations, 798 taxi ranks (surveyed mostly 2011 to 2012). The names are in layers 56 and 58. The taxi route layer is empty |
| Ekurhuleni | [GMS layers](https://gis.ekurhuleni.gov.za/arcgis/rest/services/GMS/GMS/MapServer) 111, 128 and 129 | 347 Gauteng train stations, 67 taxi ranks, 163 taxi routes. Undated. Does not support paging |
| Durban | [Ranks](https://services3.arcgis.com/HO0zfySJshlD6Twu/arcgis/rest/services/Bus_Taxi_Ranks/FeatureServer/0) and [stations](https://services3.arcgis.com/HO0zfySJshlD6Twu/arcgis/rest/services/Railway_Stations/FeatureServer/0) | 34 taxi and 8 bus ranks (2012), 93 train stations (about 2004) |
| Whole country | OpenStreetMap, through its Overpass API | Stations, bus stops, motorway junctions, a few taxi ranks |

- **Accuracy:** 97% of the Western Cape's 73 Metrorail stations are within 100 m on OpenStreetMap. Its taxi ranks are sparse: one within 300 m of only 95 of Johannesburg's 798 and 17 of Cape Town's 246.
- **Trains:** a station on the map may have no service. No reliable list of working stations was found.
- **Overpass is often overloaded**, so never call it from the app. Keep the saved file when an update fails.
- **Personal details:** Durban's rank list has people's names and phone numbers. Leave them out.
- **Licences:** OpenStreetMap needs a visible credit and the extract must be shared under the same licence (ODbL). No reuse licence was found for Johannesburg, Ekurhuleni or Durban. The owner chose to publish them anyway (see "Decisions from the owner").
- **Gaps:** nothing usable was found for Tshwane or most smaller towns. Tshwane and the Gauteng transport department could be asked for their rank data.

## Supply plan

All five parts are built (2026-12-23). How they work is under "Supply" in the README. Three get data live, one of which also keeps the owner's own figure; units for sale is a link with a hand count, and rental competition is counted by hand until there is a source.

| Part | Now | What could replace or extend it |
|---|---|---|
| Planned developments | Live for Cape Town, Johannesburg and Ekurhuleni, with the stage, and an estimated completion for Cape Town | See "Sources looked at" below. No source gives a completion date |
| Construction on the ground | Homes being built and finished, live for Cape Town. Mapped building sites for the whole country, from a saved OpenStreetMap list. Vacant land, live for Cape Town and Ekurhuleni. Two dated satellite photos, a year apart, for anywhere | Vacant land for Johannesburg, Durban and Tshwane: no source found. Johannesburg has only a 2018 valuation layer, and Durban only building footprints from 2016 |
| Units for sale | A link to FindHomes' sale page for the suburb or town, Western Cape only. Similar units are counted by hand | FindHomes' sale pages cannot be read from another site in a browser. Ask FindHomes for permission before reading them through a server |
| Rental competition | Counted by hand | Property24 and Private Property have no public API, and their terms forbid scraping (read on 2026-12-23, see "Supply" in the README). Ask them for a data licence or written permission |
| How fast they let | Live for the Western Cape from FindHomes, with estate agents from Google. The owner's own figure is entered by hand | FindHomes plans to cover other provinces; then extend the check in `findHomes.ts`. Its MCP server needs a paid account. TPN, PayProp and Lightstone: no public API found |

- **To make a hand count live:** add a source to `app/location/supply/` that returns the number, and show it in place of `HandCount.vue`. The saved counts are in `supplyChecks`, each with its date.
- **Sources looked at for planned developments (2026-12-23):**
  - Durban has a layer of [proposed parcels](https://services3.arcgis.com/HO0zfySJshlD6Twu/arcgis/rest/services/Proposed_Parcels/FeatureServer/6), but most in the samples are marked `ARCHIVE` and none have dates. Its Housing Plan layer is from 2022 and mainly subsidised housing.
  - Tshwane's map server has a broken security certificate, so a browser cannot read it. Nothing was found for other towns.
  - Balwin, a developer, lists its developments in [llms-full.txt](https://balwin.co.za/llms-full.txt), with status and prices but no unit totals or completion dates. Its `llms.txt` invites AI assistants, but item 4.2 of its terms forbids copying any content. The owner decided on 2026-12-23 not to use it. The file also has the names and phone numbers of sales staff, which must not be copied.
  - The terms of other developers' sites and newdevelopments.co.za have not been read.
- **Read first:** the City's [open data terms](https://www.capetown.gov.za/General/Terms-of-use-open-data) apply to the building plans and the development areas. The web page was read on 2026-12-23: the data comes "as is", and no limit on reuse was found there. The Open Data Policy and the Esri agreement that it links to have not been read; do so before publishing.
- **Overpass:** one reply asked automated users to run their own copy (see "Supply" in the README). The transport list uses the same server. If it starts refusing, download OpenStreetMap's South Africa extract instead.
- **Johannesburg:** none of the 514 proposed townships were also in the approved or proclaimed layers, so finished ones seem to be removed. How often it is updated is unknown.
- **Possible double counting:** two plans on one erf with the same number of homes and the same size may be one building. They are both counted, because twin blocks look the same.
- **Seen once:** a request to Cape Town's table failed from Node on 2026-12-23. Six later runs worked. The cause is unknown; the app offers to try again.

## Decisions from the owner

- Never sell (2026-12-23). The sale, selling costs, capital gains tax and funder return were removed. The projection runs for the bond term, and the property return counts the equity still held.
- Growth has a bad, normal and good figure: rent 3/6/10%, costs 9/7/5%, property value 2/5/10% (2026-12-23). They have no source, so they are marked as placeholders (2026-12-24).
- Vacancy, maintenance and the special levy allowance are percentages. Only one placement fee applies: a share of rent or a fixed amount. Special levies are never deducted from taxable profit (2026-12-23).
- All trust profit is distributed, and the trust already exists, so its setup cost is R0 (2026-12-23).
- Rent comes off first; only the shortfall is split between the trust and the individual.
- The funding split percentages are undecided: "We can configure it later". Both default to 30% as placeholders.

- Scraping is fine, unless the site does not allow it (2026-12-23). Before adding a source, read its terms and `robots.txt`, and note in the README what they say and the date.
- FindHomes' sale pages: only link to them (2026-12-24). Browsers block reading them from another site, and its terms and its `llms.txt` contradict each other, so ask before using a proxy.
- Use only the official tariffs (2026-12-23). The Property24 fee tables and `npm run update-rates` were removed, because Property24's terms forbid automatic copying. Files saved with that option still open and use the official tariffs.
- Move from plain Vue and Vite to Nuxt (2026-12-22). It stays browser-only (`ssr: false`).
- The school list must stay current by itself, with no command to run (2026-12-22). It is checked again 30 days after a successful check and is not in git. The static build includes it: the department reserves all rights, but the owner chose to publish without asking (2026-12-22).
- Publish all the area data, including transport, in the built site without asking the sources for permission (2026-12-22).
- The area modules should help show whether a property is high or low risk, not give details. The risk rating itself comes at a later stage (2026-12-22), so for now they only show what is nearby.
- Location module: start small and extend later. The Google key may sit in the browser while the app is local.

## Spec, condensed

The full text is in the original Claude Code chat. This is a summary of it.

- **Goal:** model, stress test and compare South African buy-to-let properties bought by a trust, with one individual funding the shortfall. Decision support, not tax or financial advice.
- **Stack:** Vue 3, TypeScript, Vite, Vitest. "No backend, login or scraping." The owner has since relaxed the scraping part (see "Decisions from the owner"). Core in `app/calc/` with no Vue imports; rates in `app/config/` with `source` and `checkedOn`.
- **Storage:** one JSON document `{ schemaVersion, assumptions, rules, properties[] }`, autosaved to localStorage in try/catch, with import and export. Store inputs and overrides only; recalculate results. (`confirmed` was added to track accepted placeholders, and which bond rate or donations tax exemption is the owner's own.)
- **Outputs:** gross and net yield, monthly cash flow in year 1 before and after tax, break-even rent, total cash invested, equity by year, after-tax IRR, profit on exit, maximum offer price at the hurdle return. A property view (all cash) and a funder view (the individual's cash only). Loan money counts as received only when repaid.
- **Stress tests:** base, best and bad side by side, editable. Bad defaults: bond rate +3 points, 3 empty months in year 1, a special levy, no price growth.
- **Rules, editable:** maximum upfront cash, maximum monthly shortfall, minimum IRR, must survive the bad case, minimum cash reserve. Show which rule failed and by how much.
- **Interface:** detail view with a 10-year table and a chart of cash flow and equity. Compare up to 5 properties in columns, sortable by IRR or cash flow, pass/fail highlighted. Location scores 1 to 5 with an evidence note, shown beside the returns and not mixed into them.
- **Rates:** take them from SARS and official tariffs. "Do not guess them."
- **Later, not now:** Monte Carlo, company ownership, area data.
- **Before relying on results:** a trust tax specialist must check the trust deed, funding method and tax formulas.

## Figures: what is solid and what is not

All checked 2026-12-22, except prime; URLs are in `app/config/`.

- **From official sources:** transfer duty, attorney fee guideline (LSSA, from 1 July 2026), tax tables, donations tax, official interest rate 8.25%.
- **Prime, 10.75%:** from the Reserve Bank, checked 2026-12-24.
- **Deeds Office fees:** from a secondary website, not the gazette.
- **Attorney sundries, R2 200 each:** inferred from the reference calculator's totals. Not published anywhere I found.

## Modelling choices to show the tax specialist

- Every 12 months from purchase counts as one tax year, with one marginal rate throughout.
- A trust uses its own cash first, then the shortfall is split. At year end it pays its tax, credits distributed profit to the loan, then repays the loan with cash left.
- Loan interest is added to the loan, deducted by the trust and taxed in the individual's hands.
- The section 7C donation is worked out monthly on the loan balance, then taxed yearly after the exemption.
- Special levies are not deducted. Bond registration costs are neither deducted nor added to base cost.
- Stress tests move the SARS official rate along with the bond rate.
- Maximum offer assumes the property is still worth the asking price, so a lower offer does not lower its later value.
- "Survives the bad case": the individual covers each month up to the monthly limit; anything above it comes from cash left after buying, which must not run out.

Defaults for deposit, vacancy, maintenance, the levy allowance, insurance, other costs, marginal rate, trust admin, funding shares, loan interest and hurdle return are my stand-ins, not the owner's figures. They carry `placeholder: true` in `app/model/fields.ts`. The nine growth figures are the owner's, but carry it too because they have no source.
