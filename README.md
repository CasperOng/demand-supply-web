# Market Motion

Interactive demand and supply simulator built with Vite, JavaScript, and SVG.

Live app: https://demand-supply-web.vercel.app

## Run locally

Requires Node.js 22.12+ (or 20.19+).

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. Use `npm run build` for a static production build in `dist/`, and `npm run preview` to preview it.

## Deployment

Source is stored in the private GitHub repository `CasperOng/demand-supply-web`. Vercel builds the app with `npm ci` and `npm run build`, then serves `dist/`. The production branch is `main`; connected GitHub pushes trigger deployments. The deployed website is public while the source repository remains private.

## Use the simulator

- Start in **Exam diagram** mode for symbolic prices, quantities, and qualitative changes. Switch to **Numerical model** to inspect illustrative values without losing the scenario.
- Adjust demand and supply responsiveness and shifts with the sliders (arrow keys work too).
- Add alternative curves and select their D/S buttons to edit them. The selected pair determines the outcome; curves are not aggregated.
- Remove a curve with its adjacent × button. At least one demand and one supply curve are retained. Removing the selected curve selects a remaining curve without resetting the market.
- Apply a per-unit tax or subsidy. Prices, quantity, consumer and producer surplus, total social surplus, government transfer, tax incidence, subsidy gains, and deadweight loss update immediately.
- Use **Show area** to isolate CS, PS, TSS, government incidence shares, or DWL. Subsidy CS/PS overlap is shown with separate hatching; net TSS subtracts government expenditure.
- Toggle surplus shading or the grid. Reset restores the starting market.

## Economic assumptions

Linear inverse demand and supply. Elasticity is specified at the unshifted anchor of Q = 50 and P = $72, not at every point on the curve. Supply marginal costs have a zero floor. Surplus is calculated by integration over traded units.

E₀ and metric deltas refer to the starting market. Policy incidence, subsidy benefits, and deadweight loss instead compare the selected curves against their no-policy equilibrium. Consumer and producer tax burdens are price changes times traded quantity. Subsidy benefits are changes in surplus. Total social surplus includes tax revenue and subtracts subsidy expenditure. No externalities, market power, or administrative policy costs are modeled. Calculations stay in the browser; there is no account or backend.

E* / P* / Q* identify the efficient no-policy equilibrium of the selected curves. Subsidy **shares** (price changes × quantity) sum to government expenditure; surplus **gains** are reported separately. These are not interchangeable measures.

The [HKDSE review and sources](docs/economics-review.md) record the EDB documents checked for 2026/2027 and 2028 onwards. HKDSE requires arc elasticity, not point elasticity. This app's rotation control is calibrated at a common reference point and is not an arc-elasticity calculator. Numerical questions remain in the syllabus; exam mode is intended for symbolic diagram practice.

## Checks

```sh
npm test
npm run build
```

The economic tests cover known tax/subsidy examples, elasticity, curve shifts, zero-floor supply, prohibitive taxes, and slider extremes. `tests/browser.py` exercises real browser interactions and responsive layouts using Python Playwright against a server at port 5173.
