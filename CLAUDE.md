# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Market Motion is an interactive demand and supply simulator for HKDSE Economics students and teachers. It's a client-side web application that visualizes market equilibrium, consumer/producer surplus, tax/subsidy effects, and deadweight loss using linear demand and supply curves.

Live deployment: https://demand-supply-web.vercel.app

## Commands

### Development
```sh
npm install          # Install dependencies
npm run dev          # Start dev server at http://localhost:5173
npm run preview      # Preview production build locally
```

### Testing and Building
```sh
npm test             # Run economic model tests (Node.js test runner)
npm run build        # Build for production (output to dist/)
python tests/browser.py  # Run browser interaction tests (requires Python + Playwright)
```

The Python browser tests require a dev server running on port 5173. Start `npm run dev` first, then run `python tests/browser.py` in a separate terminal.

## Architecture

### Core modules

- **src/main.js**: UI orchestration, rendering, state management, and event binding. Manages multiple demand/supply curves, policy controls, and view modes. The `render()` function rebuilds the entire UI; `refreshDynamic()` updates only computed values and the chart.

- **src/economics.js**: Pure economic calculations. `calculateMarket()` solves equilibrium with linear demand/supply (including a zero-floor supply constraint), computes welfare metrics, and handles tax/subsidy wedges. `welfareRegions()` returns polygon coordinates for CS, PS, TSS, DWL, and incidence areas in (Q, P) space. `curveParameters()` translates elasticity and shift sliders into slope/intercept.

- **src/styles.css**: Single stylesheet with system font stack, semantic color tokens, and responsive layout using CSS Grid.

### State and UI patterns

State lives in a single `state` object in main.js with arrays of demand/supply curves, active curve IDs, policy settings, and view toggles. Users can add multiple curves and select which pair determines the market outcome; inactive curves remain visible for comparison.

The SVG chart is generated as a template string and replaced on each render. Welfare regions are clipped to the plot area and use `<pattern>` hatching for subsidy overlap. Guides, markers, and labels adapt to exam mode (symbolic P/Q) vs numerical mode (dollar amounts and quantities).

### Economic model assumptions

Linear inverse demand P = a - bQ and supply P = max(0, a + bQ). Elasticity is calibrated at the anchor point (Q=50, P=$72), not computed as arc elasticity. Supply has a zero marginal cost floor; equilibrium and surplus calculations account for the piecewise segment. Tax/subsidy incidence uses price changes times traded quantity; CS/PS changes also include gains/losses on units entering or leaving the market.

The model does not aggregate curves. The selected demand and supply curves determine the outcome; other curves are visual references only.

## Testing

**tests/economics.test.js** covers:
- Known symmetric market outcomes
- Tax/subsidy incidence and welfare accounting
- Polygon area validation against analytical formulas and numerical integration
- Zero-cost supply floor at equilibrium and in prohibitive tax scenarios
- Slider extremes and elasticity incidence shifts
- Subsidy overlap and TSS netting of government expenditure

Every test uses a tolerance of 1e-7. The polygon area function integrates the shoelace formula to verify that drawn regions match reported metrics.

**tests/browser.py** uses Python Playwright to:
- Exercise real browser rendering and responsive layouts
- Test curve addition/removal and active selection
- Verify exam vs numerical mode switching
- Check area view options and surplus toggle

## Deployment

The repository is private (GitHub: CasperOng/demand-supply-web). Vercel builds from the `main` branch using `npm ci` and `npm run build`. The production site is public; the source remains private.

Vercel configuration is in vercel.json. The build command, install command, and output directory are explicitly specified for the Vite framework.

## HKDSE alignment

The tool covers selected compulsory demand/supply and efficiency topics from the EDB curriculum. It is not a complete syllabus resource.

- Arc elasticity is required for HKDSE; this tool's rotation control is calibrated at a reference point and is not an arc elasticity calculator.
- Exam mode provides symbolic diagram practice for qualitative reasoning. Numerical mode supports illustrative calculations; numerical questions remain in the syllabus.
- Sources are documented in docs/economics-review.md with links to official EDB curriculum documents.

When adding features or modifying economic logic, verify against the test suite and check that polygon regions still match reported metrics. The independent integration test in the economics test file catches regressions in welfare accounting.

## Local CI/CD runner

GitHub Actions jobs for this repository may run on the manually started local self-hosted runner on Casper's Mac. The runner is an Apple Silicon macOS runner, and its runner files, job workspace, temporary files, and tool cache are stored only on the external volume at `/Volumes/Casper's Crucial X10 Pro for Mac mini/github-actions-runner/`.

Before expecting CI/CD jobs to run locally, start this repository's runner in a Terminal and keep that Terminal open:

    "/Volumes/Casper's Crucial X10 Pro for Mac mini/github-actions-runner/REPO/start-runner.sh"

Replace `REPO` with this repository's runner directory name. Press Control-C in that Terminal to take the runner offline. Pushing to GitHub while it is offline queues eligible jobs until the runner is started; do not assume a workflow has run until GitHub reports it completed.