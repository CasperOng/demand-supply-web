import './styles.css';
import { initialDemand, initialSupply, calculateMarket, curveParameters } from './economics.js';

const state = {
  demands: [{ ...initialDemand }],
  supplies: [{ ...initialSupply }],
  activeDemand: 1,
  activeSupply: 1,
  policy: 'none',
  policyAmount: 0,
  showSurplus: true,
  showGrid: true,
  baseline: calculateMarket(initialDemand, initialSupply),
};

const fmt = (value, digits = 0) => {
  if (!Number.isFinite(value)) return 'Not available';
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(value);
};
const money = (value, digits = 0) => `${value < -0.000001 ? '−' : ''}$${fmt(Math.abs(value), digits)}`;
const moneyChange = (value, digits = 0) => `${value >= -0.000001 ? '+' : '−'}${money(Math.abs(value), digits)}`;
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

function getModel() {
  const demand = state.demands.find((item) => item.id === state.activeDemand) || state.demands[0];
  const supply = state.supplies.find((item) => item.id === state.activeSupply) || state.supplies[0];
  return calculateMarket(demand, supply, state.policy, state.policyAmount);
}

function linePath(a, b, xScale, yScale, maxQ = 100) {
  const pA = a;
  const pB = a + b * maxQ;
  return `M ${xScale(0)} ${yScale(pA)} L ${xScale(maxQ)} ${yScale(pB)}`;
}

function renderChart(model) {
  const width = 760;
  const height = 500;
  const pad = { left: 64, right: 30, top: 30, bottom: 58 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const maxP = Math.ceil(Math.max(150, model.da * 1.1) / 50) * 50;
  const maxQ = Math.ceil(Math.max(100, model.q * 1.2) / 20) * 20;
  const x = (q) => pad.left + (q / maxQ) * innerW;
  // Clip geometry in SVG rather than clamping endpoints, which changes slopes.
  const y = (p) => pad.top + innerH - (p / maxP) * innerH;
  const grid = Array.from({ length: 6 }, (_, i) => {
    const value = i * maxP / 5;
    return `${state.showGrid ? `<line x1="${pad.left}" x2="${width - pad.right}" y1="${y(value)}" y2="${y(value)}" class="grid-line"/>` : ''}<text x="${pad.left - 14}" y="${y(value) + 4}" text-anchor="end" class="axis-tick">${fmt(value)}</text>`;
  }).join('');
  const vgrid = Array.from({ length: 6 }, (_, i) => {
    const value = i * maxQ / 5;
    return `${state.showGrid ? `<line x1="${x(value)}" x2="${x(value)}" y1="${pad.top}" y2="${height - pad.bottom}" class="grid-line vertical"/>` : ''}<text x="${x(value)}" y="${height - pad.bottom + 22}" text-anchor="middle" class="axis-tick">${fmt(value)}</text>`;
  }).join('');
  const curves = [];
  state.demands.forEach((d, index) => {
    const { slope: b, intercept: a } = curveParameters(d, 'demand');
    const labelQ = Math.min(maxQ * .86, (a - maxP * .09) / b);
    curves.push(`<path d="${linePath(a, -b, x, y, maxQ)}" class="curve demand ${d.id === state.activeDemand ? 'active' : ''}"/><text x="${x(labelQ)}" y="${y(a - b * labelQ) - 10}" class="curve-label demand-label">D${index + 1}</text>`);
  });
  state.supplies.forEach((s, index) => {
    const { slope: b, intercept: a } = curveParameters(s, 'supply');
    const zero = Math.max(0, -a / b);
    const labelQ = Math.min(maxQ * .86, (maxP * .88 - a) / b);
    const path = `M ${x(0)} ${y(Math.max(0, a))} L ${x(zero)} ${y(Math.max(0, a))} L ${x(maxQ)} ${y(a + b * maxQ)}`;
    curves.push(`<path d="${path}" class="curve supply ${s.id === state.activeSupply ? 'active' : ''}"/><text x="${x(labelQ)}" y="${y(a + b * labelQ) - 10}" class="curve-label supply-label">S${index + 1}</text>`);
  });
  const ex = x(model.q);
  const currentEy = y(model.buyerPrice);
  const equilibrium = `<line x1="${ex}" x2="${ex}" y1="${height - pad.bottom}" y2="${currentEy}" class="eq-guide"/><line x1="${pad.left}" x2="${ex}" y1="${currentEy}" y2="${currentEy}" class="eq-guide"/><circle cx="${ex}" cy="${currentEy}" r="7" class="eq-dot"/><text x="${ex + 12}" y="${currentEy - 13}" class="eq-label">E₁</text>`;
  const baseline = `<circle cx="${x(state.baseline.q)}" cy="${y(state.baseline.buyerPrice)}" r="5" class="base-dot"/><text x="${x(state.baseline.q) + 12}" y="${y(state.baseline.buyerPrice) + 21}" class="base-label">E₀</text>`;
  let areas = '';
  if (state.showSurplus) {
    const dTop = y(model.da);
    const sBottom = y(Math.max(0, model.sa));
    areas += `<path d="M ${x(0)} ${currentEy} L ${ex} ${currentEy} L ${x(0)} ${dTop} Z" class="cs-area"/><path d="M ${x(0)} ${y(model.sellerPrice)} L ${ex} ${y(model.sellerPrice)} L ${x(model.supplyZero)} ${sBottom} L ${x(0)} ${sBottom} Z" class="ps-area"/>`;
    if (model.dwl > .000001) {
      areas += `<path d="M ${x(model.qBase)} ${y(model.pBase)} L ${ex} ${y(model.da - model.db * model.q)} L ${ex} ${y(model.sa + model.sb * model.q)} Z" class="dwl-area"/>`;
    }
  }
  let policyMark = '';
  if (state.policy !== 'none' && state.policyAmount > 0 && model.q > 0) {
    const yBuyer = y(model.buyerPrice);
    const ySeller = y(model.sellerPrice);
    policyMark = `<line x1="${ex + 16}" x2="${ex + 16}" y1="${yBuyer}" y2="${ySeller}" class="policy-line"/><line x1="${ex + 10}" x2="${ex + 22}" y1="${yBuyer}" y2="${yBuyer}" class="policy-cap"/><line x1="${ex + 10}" x2="${ex + 22}" y1="${ySeller}" y2="${ySeller}" class="policy-cap"/><circle cx="${ex}" cy="${ySeller}" r="5" class="seller-dot"/><text x="${ex + 28}" y="${ySeller + (state.policy === 'tax' ? 16 : -10)}" class="policy-label">Pₛ ${money(model.sellerPrice, 2)}</text><text x="${ex + 28}" y="${yBuyer + (state.policy === 'tax' ? -10 : 16)}" class="policy-label">Pᵦ ${money(model.buyerPrice, 2)}</text>`;
  }
  return `<svg class="market-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="Demand and supply: quantity ${fmt(model.q, 1)}, buyer price ${money(model.buyerPrice, 2)}, seller price ${money(model.sellerPrice, 2)}. E₀ is the starting market. E₁ is the current outcome.">
    <defs><clipPath id="plot-clip"><rect x="${pad.left}" y="${pad.top}" width="${innerW}" height="${innerH}"/></clipPath></defs>
    <rect x="${pad.left}" y="${pad.top}" width="${innerW}" height="${innerH}" class="plot-bg"/>
    ${grid}${vgrid}<g clip-path="url(#plot-clip)">${areas}${curves.join('')}</g>${baseline}${model.q > 0 ? equilibrium : ''}${policyMark}
    <line x1="${pad.left}" x2="${pad.left}" y1="${pad.top}" y2="${height - pad.bottom}" class="axis-line"/><line x1="${pad.left}" x2="${width - pad.right}" y1="${height - pad.bottom}" y2="${height - pad.bottom}" class="axis-line"/>
    <text x="${pad.left}" y="${pad.top - 14}" class="axis-title">Price ($)</text><text x="${width - pad.right}" y="${height - 14}" text-anchor="end" class="axis-title">Quantity</text>
  </svg>`;
}


function metricCard(label, value, detail, tone = '') {
  return `<div class="metric-card ${tone}"><span class="metric-label">${label}</span><strong>${value}</strong><span class="metric-detail">${detail}</span></div>`;
}

function renderLiveMetrics(model) {
  const baseline = state.baseline;
  const policyStat = (label, value, note) => `<div class="policy-stat"><span class="breakdown-label">${label}</span><strong>${money(value)}</strong><span class="policy-note">${note}</span></div>`;
  const policyStats = state.policy === 'tax'
    ? policyStat('Consumer tax burden', model.buyerBurden, 'On the units still traded') + policyStat('Producer tax burden', model.sellerBurden, 'On the units still traded') + policyStat('Government revenue', model.transfer, 'Tax × quantity')
    : state.policy === 'subsidy'
      ? policyStat('Consumer subsidy benefit', model.buyerBenefit, 'Gain in consumer surplus') + policyStat('Producer subsidy benefit', model.sellerBenefit, 'Gain in producer surplus') + policyStat('Government cost', -model.transfer, 'Subsidy × quantity')
      : '<p class="policy-empty">No tax or subsidy applied.</p>';
  const surplusStat = (label, value, previous, tone) => `<div class="surplus-stat ${tone}"><span class="breakdown-label">${label}</span><strong>${money(value)}</strong><span class="delta">${moneyChange(value - previous)} from start</span></div>`;
  const unchanged = Math.abs(model.q - baseline.q) < .001 && Math.abs(model.buyerPrice - baseline.buyerPrice) < .001 && state.policyAmount === 0;
  const priceChange = model.buyerPrice - baseline.buyerPrice;
  return {
    sentence: model.q === 0
      ? 'This tax prevents trade. Surplus and revenue are zero. The prices shown are reservation limits.'
      : unchanged
        ? 'Supply meets demand at $72 and 50 units. Adjust a curve to compare a different market.'
        : `Buyers pay ${money(model.buyerPrice, 2)}${Math.abs(priceChange) < .005 ? ', unchanged from the starting price' : `, ${money(Math.abs(priceChange), 2)} ${priceChange > 0 ? 'more' : 'less'} than at the start`}. ${fmt(model.q, 1)} units are traded.`,
    grid: `${metricCard('Buyer price', money(model.buyerPrice, 2), `${moneyChange(model.buyerPrice - baseline.buyerPrice, 2)} from start`)}${metricCard('Seller price', money(model.sellerPrice, 2), `${moneyChange(model.sellerPrice - baseline.sellerPrice, 2)} from start`)}${metricCard('Traded quantity', fmt(model.q, 1), `${model.q >= baseline.q ? '+' : ''}${fmt(model.q - baseline.q, 1)} from start`)}`,
    breakdown: `<section class="welfare-section"><h3>Surplus</h3><div class="breakdown-values">${surplusStat('Consumer surplus', model.cs, baseline.cs, 'consumer')}${surplusStat('Producer surplus', model.ps, baseline.ps, 'producer')}</div>${metricCard('Total social surplus', money(model.totalSurplus), `${moneyChange(model.totalSurplus - baseline.totalSurplus)} from start`, 'total')}${metricCard('Deadweight loss', money(model.dwl, 2), 'Compared with no policy', 'loss')}</section><section class="policy-results"><h3>${state.policy === 'tax' ? 'Who pays the tax?' : state.policy === 'subsidy' ? 'Who benefits?' : 'Policy effect'}</h3><div class="policy-stats">${policyStats}</div>${state.policy === 'none' ? '' : '<p class="result-note">Compared with these curves without policy.</p>'}</section>`
  };
}

function refreshDynamic() {
  const model = getModel();
  const live = renderLiveMetrics(model);
  document.querySelector('.chart-frame .market-chart').outerHTML = renderChart(model);
  document.querySelector('.change-sentence').textContent = live.sentence;
  document.querySelector('.metrics-grid').innerHTML = live.grid;
  document.querySelector('.breakdown-row').innerHTML = live.breakdown;
  const { demand: d, supply: s } = model;
  document.querySelector('#dElasticityValue').textContent = d.elasticity.toFixed(1);
  document.querySelector('#dShiftValue').textContent = `${d.shift > 0 ? '+' : ''}${d.shift}`;
  document.querySelector('#sElasticityValue').textContent = s.elasticity.toFixed(1);
  document.querySelector('#sShiftValue').textContent = `${s.shift > 0 ? '+' : ''}${s.shift}`;
  document.querySelector('#policyAmountValue').textContent = money(state.policyAmount);
  document.querySelector(`[data-demand="${d.id}"] small`).textContent = `${d.elasticity.toFixed(1)}ε`;
  document.querySelector(`[data-supply="${s.id}"] small`).textContent = `${s.elasticity.toFixed(1)}ε`;
  document.querySelectorAll('[data-demand], [data-supply]').forEach(button => {
    const kind = button.dataset.demand ? 'demand' : 'supply';
    button.setAttribute('aria-label', `${button.textContent}: select ${kind} curve`);
  });
  document.querySelectorAll('.range').forEach(input => {
    input.style.setProperty('--range-progress', `${100 * (Number(input.value) - Number(input.min)) / (Number(input.max) - Number(input.min))}%`);
  });
  const describeElasticity = value => value === 1 ? 'Unit elastic' : value < 1 ? 'Inelastic' : 'Elastic';
  document.querySelector('#dElasticityDescription').textContent = describeElasticity(d.elasticity);
  document.querySelector('#sElasticityDescription').textContent = describeElasticity(s.elasticity);
  document.querySelector('#dEquation').textContent = `P = ${fmt(model.da, 2)} − ${fmt(model.db, 2)}Q`;
  document.querySelector('#sEquation').textContent = `P = max(0, ${fmt(model.sa, 2)} + ${fmt(model.sb, 2)}Q)`;
}

function curveEditor(kind, curve, curves, activeId) {
  const isDemand = kind === 'demand';
  const key = isDemand ? 'd' : 's';
  const title = isDemand ? 'Demand' : 'Supply';
  const symbol = isDemand ? 'D' : 'S';
  return `<section class="control-section ${kind}-section">
    <div class="section-title"><h3><span class="curve-symbol">${symbol}</span>${title}</h3><span id="${key}ElasticityDescription" class="elasticity-description"></span></div>
    <div class="curve-list" role="group" aria-label="${title} curves">
      ${curves.map((item, index) => `<button class="curve-pill ${item.id === activeId ? 'selected' : ''}" data-${kind}="${item.id}" aria-pressed="${item.id === activeId}" aria-label="Select ${kind} curve ${symbol}${index + 1}">${symbol}${index + 1}<small>${item.elasticity.toFixed(1)}ε</small></button>`).join('')}
      <button class="add-curve" id="add${title}" aria-label="Add ${kind} curve" title="Add ${kind} curve">+ Add</button>
    </div>
    <label class="field-label" for="${key}Elasticity">Elasticity <output id="${key}ElasticityValue" aria-live="off">${curve.elasticity.toFixed(1)}</output></label>
    <input id="${key}Elasticity" aria-label="${title} elasticity at anchor" class="range ${kind}-range" type="range" min="0.2" max="2.4" step="0.1" value="${curve.elasticity}" />
    <div class="range-ends"><span>Steeper</span><span>Flatter</span></div>
    <label class="field-label" for="${key}Shift">Shift <output id="${key}ShiftValue" aria-live="off">${curve.shift}</output></label>
    <input id="${key}Shift" aria-label="${title} shift in dollars" class="range ${kind}-range" type="range" min="-20" max="20" step="1" value="${curve.shift}" />
    <div class="range-ends"><span>${isDemand ? 'Less demand' : 'More supply'}</span><span>${isDemand ? 'More demand' : 'Less supply'}</span></div>
    <p class="equation" id="${key}Equation"></p>
  </section>`;
}

function render() {
  const focus = document.activeElement;
  const focusSelector = focus?.id ? `#${focus.id}` : focus?.dataset.policy ? `[data-policy="${focus.dataset.policy}"]` : focus?.dataset.demand ? `[data-demand="${focus.dataset.demand}"]` : focus?.dataset.supply ? `[data-supply="${focus.dataset.supply}"]` : null;
  const methodOpen = document.querySelector('.method-note')?.open;
  const model = getModel();
  const live = renderLiveMetrics(model);
  document.querySelector('#app').innerHTML = `
    <div class="app-shell">
      <header class="topbar">
        <a class="brand" href="#top" aria-label="Market Motion home"><span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span><span>market motion</span></a>
        <button class="reset-button" id="resetButton">Reset market</button>
      </header>
      <main id="top" class="workspace">
        <div class="page-heading"><h1>Demand &amp; supply</h1><p>Change a curve. See what happens to price, quantity, and surplus.</p></div>
        <div class="lab-grid">
          <aside class="control-rail" aria-label="Simulation controls">
            <h2 class="rail-heading">Adjust the market</h2>
            ${curveEditor('demand', model.demand, state.demands, state.activeDemand)}
            ${curveEditor('supply', model.supply, state.supplies, state.activeSupply)}
            <section class="control-section policy-section">
              <h3>Tax &amp; subsidy</h3>
              <div class="segmented" role="group" aria-label="Policy type">${['none', 'tax', 'subsidy'].map(key => `<button class="segment ${state.policy === key ? 'selected' : ''}" data-policy="${key}" aria-pressed="${state.policy === key}">${key[0].toUpperCase() + key.slice(1)}</button>`).join('')}</div>
              <label class="field-label" for="policyAmount">${state.policy === 'tax' ? 'Tax per unit' : state.policy === 'subsidy' ? 'Subsidy per unit' : 'Amount per unit'}<output id="policyAmountValue" aria-live="off">${money(state.policyAmount)}</output></label>
              <input id="policyAmount" class="range policy-range" type="range" min="0" max="30" step="1" value="${state.policyAmount}" ${state.policy === 'none' ? 'disabled' : ''} />
              <div class="range-ends"><span>$0</span><span>$30</span></div>
            </section>
          </aside>
          <section class="main-stage" aria-labelledby="diagram-heading">
            <div class="stage-toolbar"><h2 id="diagram-heading">Market equilibrium</h2><div class="toolbar-actions"><button class="tool-toggle ${state.showSurplus ? 'on' : ''}" id="toggleSurplus" aria-pressed="${state.showSurplus}"><span class="check-mark" aria-hidden="true"></span>Surplus areas</button><button class="tool-toggle ${state.showGrid ? 'on' : ''}" id="toggleGrid" aria-label="Toggle chart grid" aria-pressed="${state.showGrid}"><span class="check-mark" aria-hidden="true"></span>Grid</button></div></div>
            <div class="chart-frame">${renderChart(model)}</div>
            <div class="chart-legend" aria-label="Diagram legend"><span><i class="legend-square cs-square"></i>Consumer surplus</span><span><i class="legend-square ps-square"></i>Producer surplus</span><span><i class="legend-square dwl-square"></i>Deadweight loss</span></div>
            <p class="change-sentence" role="status" aria-live="polite">${live.sentence}</p>
            <div class="diagram-notes"><p><b>E₀</b> Starting market <span>$72 / 50 units</span></p><p><b>E₁</b> Current outcome</p></div>
            <p class="curve-help">Add a curve to compare scenarios. Select its label to use it in the calculation.</p>
          </section>
          <aside class="results" aria-labelledby="results-heading">
            <div class="results-heading"><h2 id="results-heading">Market outcome</h2><p>Changes from the starting market</p></div>
            <div class="metrics-grid">${live.grid}</div>
            <div class="breakdown-row">${live.breakdown}</div>
          </aside>
        </div>
        <details class="method-note" ${methodOpen ? 'open' : ''}><summary>Model &amp; assumptions</summary>
          <div class="method-content"><section><h3>Reading the diagram</h3><p>The selected demand and supply curves determine the outcome. Other curves stay visible for comparison; they are not added together. E₀ marks the starting market and E₁ marks the current outcome.</p><p>Demand is P = a − bQ. Supply is P = max(0, c + dQ), with a zero floor for marginal costs. Shifts change each curve’s price intercept in dollars.</p></section>
          <section><h3>Elasticity and welfare</h3><p>Elasticity is measured at the unshifted anchor: 50 units at $72. Slope = 72 / (50 × elasticity). Elasticity varies along a linear curve.</p><p>Social surplus adds consumer surplus, producer surplus, and tax revenue, then subtracts subsidy cost. Deadweight loss and policy effects compare the current curves with their no-policy outcome. The model assumes competition and no externalities.</p></section></div>
        </details>
      </main>
    </div>`;
  bindEvents();
  refreshDynamic();
  if (focusSelector) document.querySelector(focusSelector)?.focus({ preventScroll: true });
}

function bindEvents() {
  document.querySelector('#dElasticity').addEventListener('input', event => { getModel().demand.elasticity = Number(event.target.value); refreshDynamic(); });
  document.querySelector('#dShift').addEventListener('input', event => { getModel().demand.shift = Number(event.target.value); refreshDynamic(); });
  document.querySelector('#sElasticity').addEventListener('input', event => { getModel().supply.elasticity = Number(event.target.value); refreshDynamic(); });
  document.querySelector('#sShift').addEventListener('input', event => { getModel().supply.shift = Number(event.target.value); refreshDynamic(); });
  document.querySelector('#policyAmount').addEventListener('input', event => { state.policyAmount = Number(event.target.value); refreshDynamic(); });
  document.querySelectorAll('[data-policy]').forEach(button => button.addEventListener('click', () => { state.policy = button.dataset.policy; if (state.policy === 'none') state.policyAmount = 0; render(); }));
  document.querySelectorAll('[data-demand]').forEach(button => button.addEventListener('click', () => { state.activeDemand = Number(button.dataset.demand); render(); }));
  document.querySelectorAll('[data-supply]').forEach(button => button.addEventListener('click', () => { state.activeSupply = Number(button.dataset.supply); render(); }));
  document.querySelector('#addDemand').addEventListener('click', () => { const previous = getModel().demand; const next = { ...previous, id: Math.max(...state.demands.map(d => d.id)) + 1, shift: clamp(previous.shift + 8, -20, 20) }; state.demands.push(next); state.activeDemand = next.id; render(); });
  document.querySelector('#addSupply').addEventListener('click', () => { const previous = getModel().supply; const next = { ...previous, id: Math.max(...state.supplies.map(s => s.id)) + 1, shift: clamp(previous.shift - 8, -20, 20) }; state.supplies.push(next); state.activeSupply = next.id; render(); });
  document.querySelector('#toggleSurplus').addEventListener('click', () => { state.showSurplus = !state.showSurplus; render(); });
  document.querySelector('#toggleGrid').addEventListener('click', () => { state.showGrid = !state.showGrid; render(); });
  document.querySelector('#resetButton').addEventListener('click', resetState);
}

function resetState() {
  state.demands = [{ ...initialDemand }];
  state.supplies = [{ ...initialSupply }];
  state.activeDemand = 1;
  state.activeSupply = 1;
  state.policy = 'none';
  state.policyAmount = 0;
  state.showSurplus = true;
  state.showGrid = true;
  render();
}

render();
