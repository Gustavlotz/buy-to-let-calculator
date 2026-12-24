# Rental property calculator

Models, stress tests and compares South African buy-to-let properties bought by a trust or an individual. With a trust, one individual lends it money to cover the shortfall. Nuxt 4 and TypeScript, running only in the browser with no backend: data stays in the browser's localStorage, so use Export to back it up. The optional place searches send what you type there to Google, and the travel times and nearby places send it the chosen locations. The links to Property24 and Private Property are Google searches with the property's area in them; the FindHomes link opens its page for the suburb or town. The official school list is a file in the built site.

**This is decision support, not tax or financial advice.** A trust tax specialist must check the trust deed, the funding method and the tax formulas before you rely on the results.

```sh
npm install
npm run dev           # local development, opens http://localhost:5173
npm test              # unit and component tests
npm run build         # type-check, then a static site in .output/public
```

## Checks

There is no CI. Git hooks run the checks on your computer; `npm install` turns them on. Use Node 24 (`nvm use`).

**Every commit**

- Every change is staged, because the checks read the files on disk. Set aside anything unfinished with `git stash push --keep-index --include-untracked`.
- The branch is named `<type>/<short-desc>`, such as `feature/school-distances`.
- The message reads `type: description` or `type(scope): description`, with at least 15 characters of description.
- ESLint and Stylelint pass on the whole project. Staged files also get a stricter, type-aware lint, so touching a file means fixing all its lint errors.
- Prettier finds nothing to change. Fix the formatting with `npm run format`.
- Tests pass, and at least 80% of the branch's new and changed code is covered, taken together. This leaves out `scripts/update-*.ts`, which download as soon as they are loaded.
- Staged files have at most 2.5% duplicated code.
- The type check and build pass.

**Before a pull request**

```sh
npx playwright install chromium  # once, for the browser test
npm run pre-pr                   # PR size, mutation tests and browser test
```

Mutation tests change the code in small ways and list the changes that no test noticed. The result is a report, not a pass mark. The details are in `reports/mutation/index.html`.

## Where things are

- `app/calc/`: the calculations, with no Vue code. `analyse.ts` runs all of them for one property.
- `app/config/`: tariffs and tax tables, each with its source and the date it was checked.
- `app/model/`: settings and their defaults, the saved document, the store and result labels.
- `app/location/`: a folder each for `schools`, `transport`, `jobs`, `safety`, `water`, `municipal`, `supply` and `travel` times. `shared` has what they all use, such as Google Places. Each folder has an `index.ts`; import from the folder, not from the files in it.
- `modules/areaLists.ts`, `scripts/update-schools.ts`, `scripts/update-transport.ts`, `scripts/update-jobs.ts`, `scripts/update-crime.ts`, `scripts/update-water.ts`, `scripts/update-municipal.ts`, `scripts/update-building-sites.ts` and `server/`: keep the school, transport, jobs, crime, water alert, municipal and building site lists current, serve them in development and add them to the build.
- `app/pages/` and `app/components/`: the interface. Each page is a URL; `app/app.vue` holds the header and tabs.
- `app/components/area/`: a module each for schools, transport, jobs, safety, water, municipal services and supply. `docs/later-features.md` lists what may follow.

Development stays on port 5173 because localStorage belongs to one address: on another port, saved properties would not appear. Use Export and Import to move them.

## Location lookup

1. In Google Cloud, enable **Places API (New)** and **Routes API** on a project with billing and create an API key.
2. Restrict the key to those two APIs and to the website `http://localhost:5173`. The browser can see the key, so also set a daily quota.
3. Put it in `.env`, which git ignores, and restart `npm run dev`:

   ```sh
   NUXT_PUBLIC_GOOGLE_PLACES_KEY=your-key
   ```

The Schools, Safety and Supply tabs of a property look up nearby universities, police stations and estate agents. Each makes one billed Nearby Search call the first time it is opened for a location, and again after the page is reloaded. A tab that is already open or was opened before searches again when the location changes.

Travel times go to at most five places that the owner names. Google bills each place twice for every location: a drive in traffic (Compute Routes Pro) and public transport (which appears to be Compute Routes Essentials). The answers are kept until the page is reloaded. Searching for a place to add is billed too, for each suggestion request.

A property saves only its Google place ID. A place for travel times saves its ID and the owner's own name for it. Google's terms do not allow saving addresses or travel times, so they are fetched again.

## School list

Primary, high, combined and special needs schools come from the Department of Basic Education's [national list](https://www.education.gov.za/Programmes/EMIS/EMISDownloads.aspx). There is nothing to run: `npm run dev` checks for a new list at startup and then daily, but waits 30 days after a successful check before contacting the department again. The first start downloads about 8 MB in the background.

- The list is saved in `.data/schools.json`. If a check fails or the new list looks wrong, the saved one stays and the next check tries again. Delete the file to download it afresh.
- `npm run build` makes the same check, then saves the list in the site as `school-list.json`. If there is no saved list and the download fails, the build warns and the site shows no schools.
- A published site keeps the list it was built with, so build and publish again to update it.
- The department's site says "All rights reserved". The owner chose to publish the list without asking for permission. Git still leaves it out.

## Transport list

Train stations, bus stops, taxi ranks, routes and motorway junctions come from the public map servers of Cape Town, Johannesburg, Ekurhuleni and Durban, and from OpenStreetMap for the whole country. `PARTS` in `scripts/transportList.ts` has every address. The list updates itself in the same way as the school list, and is saved as `.data/transport.json` and `transport-list.json`.

- Each part is checked and kept by itself. If one fails, its saved copy stays and a later start tries that part again. OpenStreetMap's server is often too busy, so after a failure it is left alone for an hour.
- The file keeps every stop. The app leaves out a stop from OpenStreetMap when a city lists the same one.
- Where the list has no bus stop within 2 km, or cannot be loaded, the app asks Google Places. Google bills that search, once for each place while the page is open.
- The file is under the [Open Database Licence](https://opendatacommons.org/licenses/odbl/1-0/), because it includes OpenStreetMap data. Keep the credit in the app and in the file.
- No reuse licence was found for Johannesburg, Ekurhuleni or Durban. The owner chose to publish them without asking.
- Durban's list has people's names and phone numbers, which are never saved.

## Jobs list

Jobs shows how many formal jobs there are within 10 km of a property.

- The counts come from the [Spatial Tax Panel](https://spatialtaxdata.org.za) of the National Treasury and the HSRC, which is based on SARS payroll records. The list updates itself in the same way as the school list, and is saved as `.data/jobs.json` and `jobs-list.json`.
- The app uses the year before the latest one, because the latest still misses employers who file late.
- Only Cape Town, Johannesburg, Tshwane, Ekurhuleni, eThekwini, Nelson Mandela Bay and Buffalo City have figures for small areas. Anywhere else, the app says that there are no figures.
- The count is likely too low. It leaves out informal work, jobs across a metro's border and jobs that the source could not place in an area (7% to 17% of a metro's jobs in 2024, a share that the app shows). Jobs are spread over postal code areas, so the figures are estimates.
- The address behind it is the one the source's public map uses. It is not documented, so it may change.
- The source asks to be acknowledged, so keep the credit in the app.

## Crime figures

Safety shows how the crime reported to a police station changed over 5 and 10 years, and the cases for every 1 000 residents. The app suggests the station whose area has the address in it, and the owner picks one.

- The figures are from the police (SAPS). [za-stats](https://github.com/gab-wyk/za-stats) reads them from the police's workbooks and checks for new ones weekly. The list updates itself in the same way as the school list, and is saved as `.data/crime.json` and `crime-list.json`.
- The police areas and their 2022 residents are from Statistics South Africa, cleaned by [Adrian Frith](https://github.com/afrith/crime-stats). They are saved as `.data/police-areas.json`. Outlines are simplified, so the suggestion can be wrong near a border.
- A new station takes over part of its neighbours' areas, so their figures can fall for that reason alone. The app names new stations within 10 km.
- Until the police publish a yearly figure, the script adds up twelve months. For 2021/22 to 2024/25 the two differed by at most 3% for the whole country.
- On 2026-12-22 the monthly figures were compared with Adrian Frith's own copy: 236 513 of 236 520 were the same. The rest are from Port St Johns, where he adds in a new station.
- za-stats' code is under the MIT licence, and Adrian Frith's cleaning is in the public domain. The police [say](https://www.saps.gov.za/copyright.php) that "All material on this site is subject to copyright", and no permission to reuse the figures was found (checked on 2026-12-23). The terms of Statistics South Africa could not be read. Keep the credits in the app.
- Neighbourhood watch areas come live from the [Western Cape Government's map](https://gis.westerncape.gov.za/server3/rest/services/DOCS/DOCS_NHW_BoundaryCapture_ProdSystem/MapServer), so the browser sends it the property's coordinates. No other province has such a map. No terms of use were found, and nothing from it is saved.
- Google Places only finds the police stations. It has no crime figures.

## Water alerts

Water shows the City of Cape Town's current water alerts near a property, and how many unplanned ones its suburb had in 12 months. Anywhere else, the app says that there is no outage data.

- Current alerts come live from the City's [service alerts](https://github.com/cityofcapetown/service-alerts-connector), which need no key. The app shows an alert when its map area has the address in it, or when it is for the same suburb. It leaves out closed, resolved and draft alerts; the feed keeps some closed ones for years.
- The suburb outlines come from the [City's map](https://citymaps.capetown.gov.za/agsext/rest/services/Theme_Based/Political_Administrative_Boundaries/MapServer/4). They are saved with the counts, because that server is slow and sometimes does not answer.
- The counts update themselves in the same way as the school list, and are saved as `.data/water.json` and `water-list.json`. The script reads the feed's oldest version, because the newest is 242 MB instead of 19 MB. The City has marked that version as deprecated, so it may stop. If its newest water alert is over 14 days old, the script keeps the last saved list.
- Alerts that share a request number count once, and sewer alerts are left out. An alert does not mean that the whole suburb had no water, and large suburbs have more of them.
- No official outage feed was found for Johannesburg, Tshwane or Ekurhuleni (checked 2026-12-22).

## Blue Drop scores

Water also shows how the municipality scored in the national [Blue Drop report](https://ws.dws.gov.za/IRIS/releases/BDN_2023_Report.pdf) of 2023, which audits how drinking water is managed.

- `app/location/water/blueDropScores.ts` has the scores and risk ratings of all 144 authorities. In many areas the district runs the water, so the app falls back to the district's score.
- The municipality comes live from a [map of the 2026 boundaries](https://services7.arcgis.com/oeoyTUJC8HEeYsRB/arcgis/rest/services/MDB_L_ocal_Municipalities_2026/FeatureServer/0), so the browser sends it the property's coordinates.
- For Stellenbosch, Tshwane and Cape Agulhas, the report's provincial tables and its chapter give different scores. The app uses the tables, as for the others, and mentions the other score.
- The next full report is due in March 2027. Replace the figures then, and the year in `BlueDropScore.vue`.

## Municipal figures

Municipal services shows five years of audit opinions, and two figures about the municipality's money.

- The figures come from the National Treasury's [Municipal Money API](https://municipaldata.treasury.gov.za/docs), which needs no key and includes the Auditor-General's opinions. The list updates itself in the same way as the school list, and is saved as `.data/municipal.json` and `municipal-list.json`.
- The [terms of use](https://municipalmoney.gov.za/terms) allow free reuse, also commercially (read on 2026-12-22). The app must name National Treasury and the date of publication, must not mislead or suggest that the Treasury endorses it, and may not use its logos. The date shown is the newest "last updated" date of the three datasets.
- The municipality comes from the same live map as the Blue Drop score.
- The year is the newest one with at least 200 finished audits. 2025 means the year to June 2025.
- Electricity compares what customers were billed with what the municipality spent on buying power. Only purchases booked under electricity count: Johannesburg also has R8.6 billion under "Property Services" in 2025, which would turn its 111% into 77%. Municipalities that buy less than R20 million, or report no bills, have no figure.
- Unauthorised, irregular, fruitless and wasteful spending is as the municipality reported it. For a few it is more than all their spending of that year.
- Spending on repairs is left out. Cape Town's audited figure for 2025 is R0.8 billion against a budget of R5.7 billion, so the figures do not look comparable.
- No source was found for refuse collection, potholes or power cuts by address. The owner's notes cover those.

## Supply

Supply shows what is being built near a property, how fast homes let there, a link to what is for sale, and three figures that the owner checks by hand.

- **New developments in Cape Town** come live from the City's [building plan approvals](https://services6.arcgis.com/nyYfO9SxHU2ChQd9/arcgis/rest/services/Building_Plan_Approvals_2014_to_2025/FeatureServer/0), which need no key. The table has no coordinates, so the app asks for the property's suburb and those within 1 km, and sends only their names.
- Planned means approved in the last 2 years with no recorded start. Being built means started in the last 3 years with no recorded completion, and approved in the last 5. The City does not record every start or completion.
- About 4% of the plans can never be matched, because the City files them under a name that is not in its own suburb list, such as plain `BELLVILLE`, or under none.
- Finished means completed in the last 2 years. These homes are listed under "Construction on the ground", because they already compete for tenants.
- Plans on the same erf are added up. A count that leaves less than 10 m² for each home is ignored: one block in Macassar has 1 008 homes in 800 m².
- The table's name ends in 2025, although it has approvals up to June 2026. A later one may get a new address, which goes in `app/location/supply/capeTownPlans.ts`.
- **Expected completion** is an estimate, for Cape Town only, because no public source gives a date. Half of the City's finished plans for two or more homes, approved since 2016, took 8 to 24 months from approval (1 273 plans) or 6 to 18 months from the start (1 104 plans), measured on 2026-12-23. Plans that never finished are not in those figures, so the estimate is on the early side.
- **In Johannesburg** the app lists [building plan applications](https://ags.joburg.org.za/server/rest/services/TAS_BAS/MapServer/1) and [proposed townships](https://ags.joburg.org.za/server/rest/services/Property/MapServer/28) within 2 km. The browser sends the City the property's coordinates.
  - The plans have a stage, a date and the building's size, but no number of homes. Only plans of at least 1 000 m² are shown, to leave out most single houses.
  - The newest plan was from 2025-09-16 when checked on 2026-12-23, so the City may have stopped updating the table. The app shows the newest date. The server cannot page through grouped rows, so the search stops with a message if there are over 1 000 near one place.
  - Plans that reached "Final Inspection" are left out. That is often only days after the approval, so it does not prove that the building is finished.
  - The townships have no dates or number of homes. One that also has a building plan is listed once.
- **In Ekurhuleni** the app lists the City's [proposed townships](https://gis.ekurhuleni.gov.za/arcgis/rest/services/Ekurhuleni/Ekurhuleni_Propety_Data_Map/MapServer/6) within 2 km that were mapped or changed in the last 5 years, with the number of stands from layer 3 of the same map. A stand can hold one house or a whole complex. The browser sends the City the property's coordinates.
- No terms of use were found on the Johannesburg and Ekurhuleni map servers (checked on 2026-12-23). Ask both cities before publishing the site.
- Anywhere else, the app says that there is no data. To add a city, write a `DevelopmentSource` and list it in `developments.ts`.
- **Building sites** in the whole country come from OpenStreetMap: ways tagged as under construction, and brownfield, greenfield or cleared land, within 1 km. `scripts/update-building-sites.ts` saves them in `.data/building-sites.json`, which is checked again after 30 days and is not in git.
  - Only sites edited in the last 3 years are kept: 1 413 of 4 888 on 2026-12-23. Many of the rest were last edited years ago and are probably finished. Mappers miss many sites, so "none found" does not mean that nothing is being built.
  - The data needs the visible OpenStreetMap credit, and the extract must be shared under the ODbL. Names of mappers are not saved.
  - Overpass [allows](https://dev.overpass-api.de/overpass-doc/en/preface/commons.html) about 10 000 requests and 1 GB a day; this makes about one request a month. Its `robots.txt` could not be read (error 406). One reply also said that the server "is intended for browser-based and human-operated tools" and that automated or high-volume use should run its own copy. The same query worked afterwards (2026-12-23).
- **Vacant land** within 1 km comes live from two cities. The browser sends them the property's coordinates.
  - Cape Town: its [new development areas](https://citymaps.capetown.gov.za/agsext/rest/services/Theme_Based/ODP_SPLIT_11/MapServer/13), 836 areas approved in January 2023. They are plans, so some may be built on by now, and other empty land is missing. The server is slow: from Node, requests timed out, but Chromium loaded it.
  - Ekurhuleni: stands with the land use `VACANT` in its [property map](https://gis.ekurhuleni.gov.za/arcgis/rest/services/Ekurhuleni/Ekurhuleni_Propety_Data_Map/MapServer/1). Only about 10% of the stands have any land use, so many vacant ones are missing.
  - Nothing usable was found for Johannesburg, Durban or Tshwane. The app says so, and points to the satellite view.
- **Satellite photos** are from Sentinel-2, through Microsoft's [Planetary Computer](https://planetarycomputer.microsoft.com/dataset/sentinel-2-l2a), with no key. The app shows the newest clear photo of the last 4 months beside one from about a year earlier, each with its date.
  - A photo is used only if at most 5% of the 2 km around the property is cloud or cloud shadow. Up to six days are checked for each of the two.
  - Each pixel is 10 m, so the photos show cleared land and large sites, not single houses.
  - The browser sends Microsoft the property's coordinates. Keep the Copernicus credit in the app.
  - Its terms say that the previews "are not meant for production use (though such use is not prohibited)". `robots.txt` blocks nothing, and no request limit was found (read on 2026-12-23). Read the terms again before publishing.
  - Esri's sharper photos are not used, because the free licence is for personal, internal or noncommercial use. The app links to Google Maps instead, whose photos may be some years old.
- **How fast they let** comes live from [FindHomes](https://findhomes.co.za/rental-insights/methodology), which needs no key and updates daily. It covers only the Western Cape. The app matches the suburb in the property's address with a FindHomes page, or else the town, and sends only that page's address.
  - Days to let is from a sentence on the page, so it disappears if FindHomes rewords it. The days advertised and the number of listings are from the [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) dataset in the page. Keep the credit and the link in the app.
  - FindHomes' [general terms](https://findhomes.co.za/terms) of 2024 forbid data harvesting, republishing and linking without consent. Its dataset licence, its methodology page ("Quote any figure with a link") and its `llms.txt` allow reuse. The app follows those (read on 2026-12-23). Ask FindHomes before publishing the site.
- **Units for sale** links to FindHomes' [sale page](https://findhomes.co.za/for-sale) for the suburb, or else the town. Western Cape only, and only areas on FindHomes' rental overview page. The app does not read the sale pages: unlike the rental ones, they do not let a browser read them from another site (checked on 2026-12-24), and they have no open licence. So the app cannot tell if a sale page is missing, or if a suburb has a sale page but no rental one.
- **Letting agents** are up to ten estate agents within 5 km, from Google Places. Google does not say which of them let.
- **Similar units to let, days to find a tenant and similar units for sale** are counted by hand on Property24 and Private Property, because no public API was found and their terms forbid scraping. The app links to a Google search, saves the date of each check and asks for a new one after 30 days.
  - [Property24's terms](https://www.property24.com/terms-and-conditions) forbid "any robot, spider, other automatic device or manual process to monitor or copy any part of the website" (Terms of Use, item 2). [Private Property's terms](https://www.privateproperty.co.za/terms-and-conditions) forbid "data mining, data harvesting, data extracting" (8.1.6) and copying by an "automatic device or manual process" (13.2).
  - Neither `robots.txt` blocks the normal listing pages, but the terms still apply. The terms and `robots.txt` files were read on 2026-12-23. The words "manual process" could also cover counting by hand, even for private use, so ask both sites about it.

## Updating the rates

- **Every year:** transfer duty, attorney and Deeds Office fees in `officialTariffs.ts`; tax tables in `tax.ts`.
- **When the repo rate changes:** `PRIME_RATE` and `OFFICIAL_RATE` in `tax.ts`. Saved data keeps the old rate, and Assumptions and each property that uses it show a warning until it is replaced or, except for the SARS rate, kept as the owner's own. A bond rate or donations tax exemption that the owner entered is left alone.
- **After each check, even if nothing changed:** set `checkedOn` and the next `recheckOn` for the rate. From its `recheckOn` day, the Assumptions page warns that a rate may be out of date.
- `reference.test.ts` compares year 1 with another calculator's 2026 figures, so it needs new figures when tariffs change.

Defaults marked `placeholder: true` in `app/model/fields.ts` are stand-ins. The app labels them until the owner changes them. Accepted ones are labelled "accepted, no source" until the owner adds a source.
