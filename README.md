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

- Adjust demand and supply elasticity and shifts with the sliders (arrow keys work too).
- Add alternative curves and select their D/S buttons to edit them. The selected pair determines the outcome; curves are not aggregated.
- Apply a per-unit tax or subsidy. Prices, quantity, consumer and producer surplus, total social surplus, government transfer, tax incidence, subsidy gains, and deadweight loss update immediately.
- Toggle surplus shading or the grid. Reset restores the starting market.

## Economic assumptions

Linear inverse demand and supply. Elasticity is specified at the unshifted anchor of Q = 50 and P = $72, not at every point on the curve. Supply marginal costs have a zero floor. Surplus is calculated by integration over traded units.

E₀ and metric deltas refer to the starting market. Policy incidence, subsidy benefits, and deadweight loss instead compare the selected curves against their no-policy equilibrium. Consumer and producer tax burdens are price changes times traded quantity. Subsidy benefits are changes in surplus. Total social surplus includes tax revenue and subtracts subsidy expenditure. No externalities, market power, or administrative policy costs are modeled. Calculations stay in the browser; there is no account or backend.

## Checks

```sh
npm test
npm run build
```

The economic tests cover known tax/subsidy examples, elasticity, curve shifts, zero-floor supply, prohibitive taxes, and slider extremes. `tests/browser.py` exercises real browser interactions and responsive layouts using Python Playwright against a server at port 5173.
