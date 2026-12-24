# Rental property calculator: documentation and current state

State of `main` at commit `19597e5`, 2026-12-23, with the changes to rates, placeholders and units for sale of 2026-12-24. This document is self-contained: you should not need the repository to review it. File paths are given for anyone who has it.

**Contents**

1. [Summary](#1-summary)
2. [What needs attention first](#2-what-needs-attention-first)
3. [What the app does](#3-what-the-app-does)
4. [Placeholder data and defaults](#4-placeholder-data-and-defaults)
5. [Rates and tariffs](#5-rates-and-tariffs)
6. [How the calculations work](#6-how-the-calculations-work)
7. [Area data: sources and limits](#7-area-data-sources-and-limits)
8. [Terms and licences](#8-terms-and-licences)
9. [Architecture](#9-architecture)
10. [Testing: what is and is not verified](#10-testing-what-is-and-is-not-verified)
11. [Decisions already made](#11-decisions-already-made)
12. [Follow-up list](#12-follow-up-list)
13. [Questions for the reviewer](#13-questions-for-the-reviewer)

## 1. Summary

The app models, stress tests and compares South African buy-to-let properties bought by a trust or an individual. With a trust, one individual (the "funder") lends it money to cover the shortfall. It runs only in the browser. There is no backend and no login, and saved data stays in the browser.

| Area | State |
|---|---|
| Calculator, stress tests, rules, comparison | Built. Upfront cash and pre-tax year 1 cash flow match another calculator for an individual owner. Tax and multi-year results have not been checked by a specialist |
| Assumptions | Working, but 21 of the 33 defaults are placeholders |
| Area information (schools, transport, travel times, jobs, safety, water, municipal, supply) | Built. Coverage is uneven outside the big metros |
| Overall area risk rating | Not built |
| Automatic refresh of area data on a published site | Not built |
| Publishing | No sign of a deployment. Several data terms should be settled first |

**No invented data was found in the app.** Fake data appears only in tests. The stand-ins are the default assumptions (section 4) and one estimated cost (section 5).

**The results are not ready to base a purchase on.** The owner's own figures and a trust tax specialist's review are both outstanding.

## 2. What needs attention first

In order of how much each could mislead someone:

1. **Placeholder assumptions drive every result.** Vacancy, maintenance, other running costs, tax rate and funding split are stand-ins until the owner changes them. The growth figures are the owner's own, but have no source, so they are marked as placeholders too.
2. **The tax treatment is unreviewed.** This covers the trust deed, the funding method, section 7C and trust distributions.
3. **Many defaults have no source.** The property page, the property list and the Compare page say how many next to each verdict. An accepted placeholder is labelled "accepted, no source" until its value changes or the owner adds a source.
4. **Blank levies and rates count as R0 in the figures.** The verdict then shows "Incomplete", unless a rule already fails, but the returns still look better than they are.
5. **Stress test defaults are not marked on the Rules page,** although they are defaults rather than the owner's figures. The label next to each verdict names the bad case while any of its figures is still the default.
6. **Saved data keeps old rates.** When prime, the SARS rate or the donations tax exemption is updated in the code, existing saved data keeps the old one until it is replaced. An old bond rate or exemption can also be kept as the owner's own. The Assumptions page and each affected property warn about it, but the property list, Compare and quick screen do not.
7. **Area data can be missing without meaning "nothing there".** Many sources are partial, old or limited to certain cities.
8. **Terms of use are unsettled** for several sources, which matters before publishing.

## 3. What the app does

### Pages

| Page | What it does |
|---|---|
| Properties | Lists saved properties with upfront cash, cash flow after tax, property return and verdict. Add, edit, duplicate, delete |
| Property | Inputs, location, area information, overrides, location scores, what-if sliders and all results |
| Compare | Up to 5 properties side by side, sorted by return, cash flow or list order |
| Assumptions | Shared defaults, with placeholders flagged and tariff sources listed |
| Quick screen | Price, rent, levies, rates and deposit in; monthly cash flow, bad year and verdict out. Can save the property or open an email draft to the agent |
| Rules and stress | The owner's limits, and the good and bad cases |

### Results for each property

- Monthly cash flow before and after tax, upfront cash, total cash invested and equity after the bond term.
- Gross and net yield, break-even rent and maximum offer.
- Property return (IRR on all cash). It counts the equity still held after the bond term.
- Bad, normal and good case side by side, a year-by-year table and chart, and the funder's loan account.
- A verdict: passes the rules, fails a rule, incomplete, or no rules set.

### Due diligence checklist

- 22 checks for each property, 15 of them essential. Each has a status, note, source, date and optional cost. They are entered by hand and **do not affect the returns**.
- "Not applicable" without a note counts as not checked.
- **Overall verdict:** "Fails" with any deal-breaker or failed rule, "Incomplete" while anything it needs is missing, otherwise "Passes" with the number of concerns. It needs the price, rent, levies and rates (0 is accepted), at least one rule, the limits those rules need, and every essential check. What is missing is listed next to the verdict.
- **"No body corporate or HOA"** rules out the eight body corporate checks and makes levies optional for the verdict. The saved answers are kept and come back when it is turned off. Levies already entered still count in the returns.

### Comparable sales

- Entered by hand for each property: price, floor size, date, same complex (yes or no) and source. A sale counts once it has a price, a size and a date that is not in the future. A sale without a source counts, but is labelled.
- With three or more sales, the app shows the median price per m², the range, and where the asking price falls. With fewer it says "Not enough evidence".
- The median times the property's floor size can be used as the market value in the maximum offer. This is off by default and **does not affect the returns or the verdict**. Sale prices are not adjusted for time.

### Other features

- **What-if sliders** for bond rate, rent and vacancy. Nothing is saved until "Keep these" is chosen.
- **Overrides:** any assumption can be changed for one property.
- **Location scores:** 1 to 5 with a note, for rental demand, sale price history, rent compared with price, competing supply, building finances and area. They are entered by hand and **do not affect the returns or the verdict**.
- **Export and import** as a JSON file.

### Not built

- Overall high or low risk rating. The area modules only show information for now.
- An API that keeps the area lists current without a rebuild.
- Ideas not started: security estate rules, internet and mobile signal, backup power and water, parking and facilities.
- Outside the current scope: Monte Carlo simulation and company ownership.

## 4. Placeholder data and defaults

A placeholder is a stand-in chosen during development, not a researched figure. The growth figures are the owner's own, but count as placeholders because they have no source. The app counts and flags these until they are changed or accepted. An accepted one is labelled "accepted, no source" until its value changes or the owner adds a source under Assumptions. With a trust as owner, 21 apply. With an individual, 17 apply.

### Placeholders

| Setting | Default | Applies to |
|---|---|---|
| Deposit | 10% | Both |
| Vacancy | 8% of the year | Both |
| Insurance per month | R300 | Both |
| Maintenance and irregular repairs | 8% of rent | Both |
| Other costs per month | R0 | Both |
| Special levy allowance | 10% of the levy | Both |
| Comparison return (hurdle) | 10% | Both |
| Individual's marginal tax rate | 36% | Both |
| Trust admin cost per year | R8 000 | Trust |
| Trust's share of upfront costs | 30% | Trust |
| Trust's share of monthly shortfalls | 30% | Trust |
| Interest charged on the funder's loan | 0% | Trust |
| Growth, nine figures (see below) | 2% to 10% | Both |

The two 30% funding shares are explicitly undecided by the owner.

### Defaults that are not flagged

| Setting | Default | Note |
|---|---|---|
| Bond rate | 10.75% (prime) | A real offer may differ |
| Bond term | 20 years | |
| Management commission, before VAT | 10% of rent collected | PayProp average (14 May 2026), not a quote |
| Placement fee, before VAT | 7.3% of a year's rent, every year | PayProp average (14 May 2026), not a quote. PayProp calls it an upfront fee on fully managed leases that almost half of agencies charge, and does not say if it is charged again at renewal |
| Fixed placement fee per year | R0 | Used instead of the share. Entering one sets the other to 0 |
| Trust profit distributed | 100% | The owner's figure (2026-12-23) |
| Trust setup cost | R0 | The owner's trust already exists (2026-12-23) |
| Owner | Trust | |
| Set personal losses against other income | No | The cautious option |
| Rent counts towards the trust's share | No | Decided by the owner |
| SARS official interest rate | 8.25% | |
| Donations tax exemption left | R150 000 | Lower if other donations are made |

### Growth per year

The owner's figures (2026-12-23), without a source.

| | Bad | Normal | Good |
|---|---|---|---|
| Rent | 3% | 6% | 10% |
| Costs | 9% | 7% | 5% |
| Property value | 2% | 5% | 10% |

The bad case never uses a better figure than the normal one, and the good case never a worse one. This matters when only the normal figure is changed.

### Stress and rule defaults

| | Good case | Bad case |
|---|---|---|
| Bond rate change | −1 point | +3 points |
| Empty months at the start of year 1 | 0 | 3 |
| Special levy in month 1 | R0 | R20 000 |

All rule limits start blank. "Must survive the bad case" starts switched on, so a new property shows "Incomplete" until its levies, its rates, the available cash and the monthly limit are entered.

## 5. Rates and tariffs

All were last checked on 2026-12-22, except prime. They are in `app/config/tax.ts` and `app/config/officialTariffs.ts`.

| Item | Value used | Source | Confidence |
|---|---|---|---|
| Transfer duty | 2026/27 table, nothing up to R1 210 000 | SARS | Official |
| Personal tax brackets | 18% to 45%, 2027 tax year | SARS | Official |
| Trust income tax | 45% | Budget 2026 tax guide | Official |
| Donations tax | 20%, or 25% above R30 million; R150 000 a year exempt | Budget 2026 tax guide | Official |
| SARS official interest rate | 8.25% from 1 October 2026 | SARS | Official |
| Attorney fees | Guideline from 1 July 2026 | Law Society of South Africa | Official guideline; actual quotes vary |
| Bank initiation fee | R6 037.50 at most, with VAT | Nedbank 2026 fees | One bank's published fee |
| Prime rate | 10.75% | South African Reserve Bank, checked 2026-12-24 | Official |
| **Deeds Office fees** | From 1 April 2026 | MortgageCalculator.co.za | **Secondary copy.** Not checked against the gazette |
| **Attorney sundries** | R2 200 each for transfer and bond | Worked back from the Risk Estate calculator | **Estimate.** No published source found |

**Section 20A (ring-fencing of rental losses):** the warning appears only for an individual owner, from a 39% marginal rate, which is income above R695 800 in the app's table. A 2025 proposal would lower the income threshold to R673 000 from 1 March 2026, but its enactment was not confirmed. If it applies, the app gives no warning for incomes between R673 000 and R695 800.

**Upkeep:** tariffs and tax tables change yearly, and prime and the SARS rate change with the repo rate. All are updated by hand in the code. The Assumptions page warns from the day each may have changed.

## 6. How the calculations work

### Upfront cash

Deposit + transfer duty + transfer attorney fee with VAT + Deeds Office fee + sundries + bond registration costs + bank initiation fee + trust setup cost. A cash purchase has no bond costs.

Ticking "new build" removes transfer duty and nothing else. The price is therefore assumed to include VAT.

### Monthly cash flow

Rent less vacancy − commission with VAT − placement fee with VAT − maintenance − levies, rates and running costs − special levy allowance − bond repayment.

Maintenance is a share of the full rent, so it does not fall with empty months. The special levy allowance is a share of the normal levy.

PayProp does not say whether its averages include VAT, so the app adds VAT to both, which is the cautious reading. The placement fee is a share of a full year's rent, so it does not fall with empty months.

This headline figure and the net yield leave out income tax and trust administration. A separate figure shows cash flow after both.

### Projection

- Runs month by month. Rent, costs and value grow once a year. The bond rate stays constant.
- Tax is settled every 12 months from the purchase, at one marginal rate throughout. Real tax years run from March to February.
- It runs for the bond term. The property is never sold, so there are no selling costs and no capital gains tax.
- The property return counts the equity at the end of the term as value, although it is not cash. A real sale would bring in less, after costs and tax.
- Special levies are never deducted from taxable profit.

### Trust and funder

- The trust uses its own cash first. The trust and the funder then split what is missing.
- The funder's part is a loan. It counts as money received only when the trust repays it.
- Each year the trust pays its tax, credits distributed profit to the loan, then repays the loan from any cash left.
- Interest charged on the loan is added to it, deducted by the trust and taxed in the funder's hands.
- **Section 7C:** if the loan's interest is below the SARS official rate, the difference is a deemed donation. It is worked out monthly and taxed yearly after the exemption.
- Trust profit is taxed at 45%, or at the individual's marginal rate for the part distributed.
- Trust losses stay in the trust and reduce only its later profits.

### Stress tests and rules

- Rate changes last for the whole bond term and also move the SARS official rate.
- Empty months come on top of the normal vacancy.
- **Survives the bad case:** the individual covers each month up to the monthly limit. Anything above it comes from the cash left after buying, which must not run out.
- **Maximum offer:** the highest price that still earns the comparison return, rounded down to R1 000. It assumes the property is worth the asking price, or the comparable sales value if the owner chooses that, so a lower offer counts as an immediate gain.

### Simplifications and known limits

**Tax**

- The individual who funds the trust is assumed to be the beneficiary who receives distributions.
- Loan interest is taxed in full, with no interest exemption.
- The marginal rate does not rise when the property itself adds income.
- **Attribution rules are not modelled.** This was noticed while writing this document and is not in the project's earlier notes: a low-interest or interest-free loan to a trust may cause income or gains to be taxed in the lender's hands. The specialist should confirm whether it applies.

**Costs**

- There is no separate line for the bank's monthly service fee, bond insurance or compliance certificates. They must go under "Other costs" (default R0).
- Improvements and furnishing are not modelled.

**Returns**

- An IRR is shown only between −99% and 1 000%; otherwise there is none.
- If cash flow changes direction more than once, there can be several valid IRRs. The app shows one and does not say so.
- There is no separate return for the funder. The app shows the loan still unpaid and the cash left in the trust.

## 7. Area data: sources and limits

The area modules inform the owner; nothing in them changes the financial results. Distances to places are in a straight line, not by road.

| Module | Source | Coverage | Main limits |
|---|---|---|---|
| Schools | Department of Basic Education list, dated 2026-01-16 | National | No quality or admission areas. Some coordinates are repaired by script |
| Universities | Google Places | National | Needs a Google key; billed |
| Transport | City map servers and OpenStreetMap; Google for missing bus stops | Best in Cape Town, Johannesburg, Ekurhuleni and Durban | Old surveys, listed below. A mapped station may have no service |
| Travel times | Google Routes | National | At most 5 destinations, for the next Tuesday at 07:30. Google does not know minibus taxis |
| Jobs | Spatial Tax Panel (National Treasury and HSRC), 2024 | 7 metros | Formal jobs only, spread over postal code areas. Likely too low |
| Crime | SAPS figures through za-stats; police areas from Statistics South Africa | National | Per police station, not per address. Rates use 2022 residents. The suggested station can be wrong near a border |
| Neighbourhood watch | Western Cape Government | Western Cape | Most of the map dates from 2019 to 2023, so a watch may no longer be active |
| Water alerts | City of Cape Town | Cape Town | Uses a deprecated version of the feed for the 12-month count. An alert does not mean the whole suburb had no water |
| Blue Drop score | National report | National | **2023 data, typed into the code.** Next full report due March 2027 |
| Municipal finances | National Treasury, Municipal Money | National | Year to June 2025. As reported by municipalities. Johannesburg's electricity figure leaves out R8.6 billion booked elsewhere |
| Supply | Several, see below | Mostly Cape Town, Johannesburg, Ekurhuleni and the Western Cape | The most partial module |

**Age of transport surveys:** Johannesburg's taxi ranks are mostly from 2011 to 2012, Durban's ranks from 2012 and its train stations from about 2004. Ekurhuleni's data has no date. Cape Town's ranks were surveyed from 2022 to 2025. The app marks places surveyed over five years ago as "Old survey". Nothing usable was found for Tshwane or most smaller towns.

### Supply in detail

| Part | Source and coverage | Main limits |
|---|---|---|
| New developments, Cape Town | City building plan approvals, live | About 4% of plans can never be matched to a suburb. The City does not record every start or completion. Two plans on one site may be double counted |
| New developments, Johannesburg | City plan applications and proposed townships, live | No number of homes. Newest plan was 2025-09-16, so the table may no longer be updated |
| New developments, Ekurhuleni | City proposed townships, live | Counts stands, not homes |
| Expected completion | **The app's own estimate**, Cape Town only | Based on how long past plans took. Unfinished plans are left out, so it leans early |
| Building sites | OpenStreetMap, national | Mappers miss many. "None found" does not mean nothing is being built |
| Vacant land | Cape Town and Ekurhuleni, live | Cape Town's are 2023 plans. Only about 10% of Ekurhuleni's stands have a land use |
| Satellite photos | Sentinel-2 through Microsoft, national | 10 m per pixel: shows cleared land and large sites, not houses |
| How fast homes let | FindHomes, Western Cape | Not matched on size or rent. A withdrawn advert counts as let. Days to let is read from page text and disappears if FindHomes rewords it |
| Units for sale | A link to FindHomes, Western Cape | No figures in the app: browsers block reading the sale pages from another site |
| Letting agents | Google Places, national | Cannot tell letting agents from sales agents |
| Similar units to let, days to let, similar units for sale | **Counted by hand** on listing sites | No public API. The app asks for a new count after 30 days |

### How fresh the data is

- Saved lists (schools, transport, jobs, crime, water counts, municipal, building sites) are checked again 30 days after the last successful check, but only in development or during a build.
- **A published site keeps the lists it was built with.** Until the API exists, it should be rebuilt about once a month.
- If a source fails, the last good copy is kept. If there is no copy, the build only warns and the module has no data.
- The lists are not in git, so a fresh checkout has to download them.
- Several live sources are undocumented or could change without notice, including the jobs data address and the city map servers.

### Information not found

Refuse collection, potholes, power cuts by address, water outages outside Cape Town, working train stations, developer completion dates, and planned developments in Durban, Tshwane and other towns.

## 8. Terms and licences

The owner chose to publish the area lists without asking the sources for permission. These points are still worth settling before the site goes public:

| Source | Position |
|---|---|
| FindHomes | Its general terms forbid harvesting, republishing and linking without consent, and the app links to its pages. Its rental dataset licence and `llms.txt` allow reuse. The sale pages have no open licence. Ask first |
| Property24 and Private Property | Not scraped. Property24 also forbids a "manual process" to monitor or copy, which **could cover counting by hand**; Private Property has similar wording on copying. Ask both |
| Johannesburg and Ekurhuleni | No terms of use found. Ask both |
| Durban | No reuse licence found. Names and phone numbers in its list are never saved |
| City of Cape Town | The terms page showed no limit on reuse. The Open Data Policy and the Esri agreement it links to have not been read |
| Department of Basic Education | "All rights reserved". The owner chose to publish without asking |
| Microsoft Planetary Computer | Previews are "not meant for production use (though such use is not prohibited)" |
| OpenStreetMap | Credit required, and the extracts must be shared under the ODbL |
| OpenStreetMap's Overpass server | One reply asked automated users to run their own copy. The app makes about one building site request a month and also uses it for transport |
| Google | Addresses and travel times may not be saved, so the app saves only place IDs and the owner's own names |
| Municipal Money | Free reuse, with credit and the publication date |
| Police | The site says "All material on this site is subject to copyright". No permission to reuse the figures was found |
| Statistics South Africa | The terms could not be read |
| Western Cape neighbourhood watch map | No terms of use found |

**Privacy:** the address search sends what is typed, and then the chosen location, to Google. FindHomes receives the address of the suburb's or town's page, and Cape Town's building plan search receives suburb names. The area modules send the property's coordinates to several municipal, provincial, mapping and Microsoft servers. Financial figures are not sent anywhere.

## 9. Architecture

- **Stack:** Nuxt 4, Vue 3 and TypeScript, browser-only (`ssr: false`), built as a static site. Node 24. The repository is private.
- **Storage:** one JSON document in localStorage, saved on every change. Only inputs are stored; results are recalculated.

| Path | Contents |
|---|---|
| `app/calc/` | Calculations, with no interface code. `analyse.ts` runs everything for one property |
| `app/config/` | Tariffs and tax tables, with source and date checked |
| `app/model/` | Settings, defaults, saved document, store and result labels |
| `app/location/` | One folder for each area topic |
| `app/pages/`, `app/components/` | The interface |
| `scripts/`, `modules/areaLists.ts`, `server/routes/` | Download the area lists and serve them in development and in the build |

### Storage caveats

- Data exists in one browser at one address. Clearing browser data deletes it, so Export is the only backup.
- There is no sync between devices, no accounts and no encryption.
- Import replaces everything after a confirmation; it does not merge.
- Unreadable saved data is copied to a backup key and the app starts fresh, with a message.
- The document has a version number (1), but no general migration code. A future format change needs it. Two changes are handled. Files from before the placement fee became a share of rent keep a rand fee that the owner entered, with the share set to 0%. If the fee was R0, even when accepted, the 7.3% default now applies, so those results change. Files from before 2026-12-23 (`app/model/oldFiles.ts`) get vacancy from occupancy, and the new defaults for growth, distribution and trust setup where the old ones were unchanged. Maintenance and levy allowances that the owner entered in rand become a percentage for each property that has a rent or levy; without one, the default applies.

### Google key

- The key is visible to anyone who can open the site. It should be restricted to the site address and the two APIs, with a daily quota.
- Opening a property with a location looks up the place's details and makes three billed nearby searches, or four when the saved list has no bus stops nearby. Each travel destination costs two more searches. Reloading the page repeats them.
- Searching for an address or a travel destination is billed too.
- **Without a key, no location can be chosen.** The area modules all start from that location, so they then offer little beyond the owner's own notes, even where the data itself is free.

## 10. Testing: what is and is not verified

### Run for this document, on 2026-12-23

| Check | Result |
|---|---|
| Unit and component tests | 506 passed, in 48 files |
| Coverage | 93.8% of lines, 90.0% of branches |
| ESLint, style lint, type check and production build | Passed |
| Browser test | Passed (one test), run against a preview of this build that was already running |
| `npm audit`, all packages | 24 issues: 20 moderate, 4 high |
| `npm audit`, without development packages | 10 issues: 9 moderate, 1 high. Not triaged. Those seen come through Nuxt's build and server packages, but whether any affect the static site was not checked |

There is no CI: Git hooks run the checks on the developer's computer.

### What the tests support

- **Upfront cash and pre-tax year 1 cash flow match the Risk Estate calculator to within R1 on ten deals with an individual owner.** Levies, repair and levy allowances, placement fees, trust costs and after-tax figures were not compared. The match on upfront cash is also weaker than it sounds, because the R2 200 sundries were worked back from that same calculator.
- Tax, projection, loan and IRR code has unit tests. These show that the code does what was intended, **not that the tax treatment is right**.
- Nothing independent has checked the multi-year projection, IRR, section 7C or maximum offer.

### Gaps

- The five browser tests cover adding a property, turning "No body corporate or HOA" on and off, comparable sales, the quick screen and the property tabs, most with a reload. Compare, rules, import, export and the area modules have no browser test.
- Tests of the area modules use made-up responses. A source that changes its format will not fail any test.
- The live sources and Google services were not called for this document. The project notes say the transport and travel features had not been tried with a real Google key; whether that has since changed is not recorded.
- Exporting and importing a checklist has a unit test. Unreadable saved data was checked by hand in Chrome, according to the project notes.
- The mutation report of 2026-12-23 on five supply files is the only one summarised here. Tests caught 356 of 518 deliberate code changes (69%). It says nothing about the calculations.

## 11. Decisions already made

Please treat these as settled unless you see a serious problem:

- Rent comes off first, and only the shortfall is split between trust and individual.
- Only official tariffs are used. Property24's fee tables were removed because its terms forbid automatic copying.
- Properties stay in the browser. A small server may be added for the area lists only.
- Scraping is acceptable unless a site does not allow it. Terms and `robots.txt` are read first and noted.
- FindHomes' sale pages are only linked to, not read.
- Area modules should help show high or low risk rather than give details. The rating itself comes later.
- Checks run in Git hooks, with no CI.

## 12. Follow-up list

### Before relying on any result

- [ ] Replace or accept all placeholder assumptions, including both funding shares.
- [ ] Have a trust tax specialist review the deed, funding method and tax formulas (section 13).
- [ ] Confirm the section 20A threshold, and change when the warning starts if it is R673 000.
- [ ] Check Deeds Office fees against the gazette.
- [ ] Replace the R2 200 sundries with a real attorney's quote.
- [ ] Check the multi-year results against an independent spreadsheet.

### Suggested fixes in the app

- [x] Show the placeholder warning on the property list and Compare pages.
- [x] Warn when levies or rates are blank.
- [ ] Flag the stress test defaults on the Rules page.
- [x] Tell the user when saved prime or SARS rates differ from the current ones.
- [ ] Add lines or hints for the bank service fee and compliance certificates.
- [ ] Say when more than one IRR is possible.

### Before publishing

- [ ] Settle the terms in section 8.
- [ ] Restrict the Google key and set a quota, then test every Google feature with a real key.
- [ ] Decide where to host the area list API, or commit to monthly rebuilds.
- [ ] Triage the `npm audit` issues.
- [ ] Add browser tests for the main journeys, and a check that live sources still answer in the expected format.

### Later

- [ ] Design the overall risk rating.
- [ ] Extend supply, transport and water data to more cities.
- [ ] Replace the Blue Drop scores after March 2027.

## 13. Questions for the reviewer

**Product and priorities**

1. Is the order in section 12 right? What would you move up or drop?
2. Should the app withhold a "passes" verdict while placeholders remain or costs are blank?
3. How should an area risk rating treat missing data, given how uneven the coverage is?
4. Is the area information worth its upkeep and licence risk, or should some of it be cut?

**Modelling**

5. Are the default growth, cost and stress figures reasonable for South Africa?
6. Is it reasonable that the maximum offer treats a discount as an immediate gain?
7. Is a constant bond rate with a good and bad case enough?

**For the tax specialist**

8. Is section 7C applied correctly, including monthly calculation and the use of the exemption?
9. Do the attribution rules apply to the funder's loan, for income?
10. Can distributed profit be credited to the loan account as modelled, and does the trust deed allow it?
11. Is the treatment of special levies, bond registration costs and trust administration right?

**Technical**

13. Is localStorage with manual export safe enough, or is a real backup needed?
14. What is the simplest hosting for a scheduled refresh of the area lists?
