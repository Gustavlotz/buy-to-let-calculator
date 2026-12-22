# Rental property calculator

Models, stress tests and compares South African buy-to-let properties bought by a trust or an individual. With a trust, one individual lends it money to cover the shortfall. Vue 3 and TypeScript, with no backend: data stays in the browser's localStorage, so use Export to back it up.

**This is decision support, not tax or financial advice.** A trust tax specialist must check the trust deed, the funding method and the tax formulas before you rely on the results.

```sh
npm install
npm run dev           # local development
npm test              # calculation and saved-file tests
npm run build         # type-check and production build
npm run update-rates  # refresh the saved Property24 fee tables
```

## Where things are

- `src/calc/`: the calculations, with no Vue code. `analyse.ts` runs all of them for one property.
- `src/config/`: tariffs and tax tables, each with its source and the date it was checked.
- `src/model/`: settings and their defaults, the saved document, the store and result labels.
- `src/views/` and `src/components/`: the interface.

## Updating the rates

- **Every year:** transfer duty, attorney and Deeds Office fees in `officialTariffs.ts`; tax tables in `tax.ts`.
- **When the repo rate changes:** `PRIME_RATE` and `OFFICIAL_RATE` in `tax.ts`. Saved data keeps the old rate until it is changed under Assumptions.
- `reference.test.ts` compares year 1 with another calculator's 2026 figures, so it needs new figures when tariffs change.

Defaults marked `placeholder: true` in `src/model/fields.ts` are stand-ins. The app labels them until the owner changes or accepts them.
