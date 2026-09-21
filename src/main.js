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
  if (!Number.isFinite(value)) return '—';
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
  const height = 470;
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
    <text x="${pad.left - 44}" y="${pad.top - 10}" class="axis-title">PRICE</text><text x="${width - pad.right}" y="${height - 14}" text-anchor="end" class="axis-title">QUANTITY</text>
  </svg>`;
}

function metricCard(label, value, detail, tone = '') {
  return `<article class="metric-card ${tone}"><span class="metric-label">${label}</span><strong>${value}</strong><span class="metric-detail">${detail}</span></article>`;
}

function renderLiveMetrics(model) {
  const dChange = model.demand.shift > 0 ? 'right shift' : model.demand.shift < 0 ? 'left shift' : 'baseline';
  const sChange = model.supply.shift > 0 ? 'upward shift' : model.supply.shift < 0 ? 'downward shift' : 'baseline';
  const baseline = state.baseline;
  const policyStat = (label, value, note) => `<div><span class="breakdown-label">${label}</span><strong>${money(value)}</strong><span class="policy-note">${note}</span></div>`;
  const policyStats = state.policy === 'tax'
    ? policyStat('Consumer tax burden', model.buyerBurden, 'price increase × traded quantity') + policyStat('Producer tax burden', model.sellerBurden, 'price decrease × traded quantity') + policyStat('Government revenue', model.transfer, 'tax per unit × traded quantity')
    : state.policy === 'subsidy'
      ? policyStat('Consumer subsidy benefit', model.buyerBenefit, 'increase in consumer surplus') + policyStat('Producer subsidy benefit', model.sellerBenefit, 'increase in producer surplus') + policyStat('Government cost', -model.transfer, 'subsidy per unit × traded quantity')
      : '<p class="policy-empty">Apply a tax to see how buyers and sellers share the burden, or a subsidy to compare their benefits.</p>';
  const surplusStat = (label, value, previous) => `<div><span class="breakdown-label">${label}</span><strong>${money(value)}</strong><span class="delta ${value >= previous ? 'up' : 'down'}">${moneyChange(value - previous)} vs E₀</span></div>`;
  return {
    sentence: model.q === 0 ? 'This tax prevents trade. Consumer surplus, producer surplus, and government revenue are zero. Prices shown are reservation limits, not transaction prices.' : `With ${dChange} demand and ${sChange} supply, buyers pay ${money(model.buyerPrice, 2)} for ${fmt(model.q, 1)} units.`,
    grid: `${metricCard('Buyer price', money(model.buyerPrice, 2), `${moneyChange(model.buyerPrice - baseline.buyerPrice, 2)} vs E₀`, 'mint')}${metricCard('Seller price', money(model.sellerPrice, 2), `${moneyChange(model.sellerPrice - baseline.sellerPrice, 2)} vs E₀`, 'coral')}${metricCard('Traded quantity', fmt(model.q, 1), `${model.q >= baseline.q ? '+' : ''}${fmt(model.q - baseline.q, 1)} vs E₀`, '')}${metricCard('Total social surplus', money(model.totalSurplus), `${moneyChange(model.totalSurplus - baseline.totalSurplus)} vs E₀`, 'gold')}${metricCard('Deadweight loss', money(model.dwl, 2), 'vs current curves without policy', 'loss')}`,
    breakdown: `<article class="breakdown-card"><div class="breakdown-top"><span class="eyebrow">DISTRIBUTION</span><span class="mono">VS STARTING MARKET</span></div><div class="breakdown-values">${surplusStat('Consumer surplus', model.cs, baseline.cs)}${surplusStat('Producer surplus', model.ps, baseline.ps)}</div></article><article class="breakdown-card policy-breakdown"><div class="breakdown-top"><span class="eyebrow">POLICY EFFECT</span><span class="mono">VS NO POLICY</span></div><div class="policy-stats">${policyStats}</div></article>`
  };
}

function refreshDynamic() {
  const model = getModel();
  const live = renderLiveMetrics(model);
  const chart = document.querySelector('.chart-frame .market-chart');
  if (chart) chart.outerHTML = renderChart(model);
  const sentence = document.querySelector('.change-sentence');
  if (sentence) sentence.innerHTML = live.sentence.replace(/(right shift|left shift|baseline|upward shift|downward shift|\$[\d,.]+|[\d,.]+ units)/g, '<strong>$1</strong>');
  const grid = document.querySelector('.metrics-grid');
  if (grid) grid.innerHTML = live.grid;
  const breakdown = document.querySelector('.breakdown-row');
  if (breakdown) breakdown.innerHTML = live.breakdown;
  const d = state.demands.find((item) => item.id === state.activeDemand);
  const s = state.supplies.find((item) => item.id === state.activeSupply);
  const dElasticityValue = document.querySelector('#dElasticityValue');
  const dShiftValue = document.querySelector('#dShiftValue');
  const sElasticityValue = document.querySelector('#sElasticityValue');
  const sShiftValue = document.querySelector('#sShiftValue');
  const policyAmountValue = document.querySelector('#policyAmountValue');
  if (dElasticityValue) dElasticityValue.textContent = d.elasticity.toFixed(1);
  if (dShiftValue) dShiftValue.textContent = `${d.shift > 0 ? '+' : ''}${d.shift}`;
  if (sElasticityValue) sElasticityValue.textContent = s.elasticity.toFixed(1);
  if (sShiftValue) sShiftValue.textContent = `${s.shift > 0 ? '+' : ''}${s.shift}`;
  if (policyAmountValue) policyAmountValue.textContent = money(state.policyAmount);
  document.querySelector(`[data-demand="${d.id}"] small`).textContent = `${d.elasticity.toFixed(1)}ε`;
  document.querySelector(`[data-supply="${s.id}"] small`).textContent = `${s.elasticity.toFixed(1)}ε`;
  document.querySelectorAll('.range').forEach((input) => {
    input.style.setProperty('--range-progress', `${100 * (Number(input.value) - Number(input.min)) / (Number(input.max) - Number(input.min))}%`);
  });
}

function render() {
  const focus = document.activeElement;
  const focusSelector = focus?.id ? `#${focus.id}` : focus?.dataset.policy ? `[data-policy="${focus.dataset.policy}"]` : focus?.dataset.demand ? `[data-demand="${focus.dataset.demand}"]` : focus?.dataset.supply ? `[data-supply="${focus.dataset.supply}"]` : null;
  const methodOpen = document.querySelector('.method-note')?.open;
  const model = getModel();
  const activeDemand = model.demand;
  const activeSupply = model.supply;
  const activeTab = state.policy;
  document.querySelector('#app').innerHTML = `
    <div class="app-shell">
      <header class="topbar">
        <a class="brand" href="#top" aria-label="Market Motion home"><span class="brand-mark"><i></i><i></i><i></i></span><span>market motion</span></a>
        <div class="topbar-meta"><span class="live-dot"></span><span>interactive simulation</span><span class="meta-divider"></span><span class="mono">LINEAR MODEL</span></div>
        <button class="icon-button" id="resetTop" aria-label="Reset simulation" title="Reset simulation">↻</button>
      </header>
      <main id="top" class="workspace">
        <section class="intro-row">
          <div><p class="eyebrow">DEMAND / SUPPLY LAB</p><h1>Tune the market.<br /><em>Watch equilibrium move.</em></h1><p class="intro-copy">A live sandbox for seeing how elasticity, shifts, and policy change the price of an ordinary good.</p></div>
          <div class="intro-note"><span class="note-number">01</span><p>Start with a curve.<br />Then apply pressure.</p></div>
        </section>
        <section class="lab-grid">
          <aside class="control-rail" aria-label="Simulation controls">
            <div class="rail-heading"><div><p class="eyebrow">CONTROL ROOM</p><h2>Market setup</h2></div><span class="status-chip">AUTO</span></div>
            <section class="control-section">
              <div class="section-title"><span class="curve-key demand-key">D</span><div><h3>Demand</h3><p>Buyer willingness to pay</p></div><span class="active-tag">D${state.demands.findIndex((d) => d.id === state.activeDemand) + 1}</span></div>
              <label class="field-label" for="dElasticity">Elasticity <output id="dElasticityValue">${activeDemand.elasticity.toFixed(1)}</output></label>
              <input id="dElasticity" class="range demand-range" type="range" min="0.2" max="2.4" step="0.1" value="${activeDemand.elasticity}" />
              <div class="range-ends"><span>inelastic</span><span>elastic</span></div>
              <label class="field-label" for="dShift">Curve shift <output id="dShiftValue">${activeDemand.shift > 0 ? '+' : ''}${activeDemand.shift}</output></label>
              <input id="dShift" class="range demand-range" type="range" min="-20" max="20" step="1" value="${activeDemand.shift}" />
              <div class="range-ends"><span>left</span><span>right</span></div>
              <button class="add-curve demand-add" id="addDemand"><span>＋</span> Add demand curve</button>
              <div class="curve-list">${state.demands.map((d, i) => `<button class="curve-pill ${d.id === state.activeDemand ? 'selected' : ''}" data-demand="${d.id}"><span class="pill-line demand-line"></span>D${i + 1}<small>${d.elasticity.toFixed(1)}ε</small></button>`).join('')}</div>
            </section>
            <section class="control-section supply-section">
              <div class="section-title"><span class="curve-key supply-key">S</span><div><h3>Supply</h3><p>Seller cost to produce</p></div><span class="active-tag">S${state.supplies.findIndex((s) => s.id === state.activeSupply) + 1}</span></div>
              <label class="field-label" for="sElasticity">Elasticity <output id="sElasticityValue">${activeSupply.elasticity.toFixed(1)}</output></label>
              <input id="sElasticity" class="range supply-range" type="range" min="0.2" max="2.4" step="0.1" value="${activeSupply.elasticity}" />
              <div class="range-ends"><span>inelastic</span><span>elastic</span></div>
              <label class="field-label" for="sShift">Curve shift <output id="sShiftValue">${activeSupply.shift > 0 ? '+' : ''}${activeSupply.shift}</output></label>
              <input id="sShift" class="range supply-range" type="range" min="-20" max="20" step="1" value="${activeSupply.shift}" />
              <div class="range-ends"><span>down</span><span>up</span></div>
              <button class="add-curve supply-add" id="addSupply"><span>＋</span> Add supply curve</button>
              <div class="curve-list">${state.supplies.map((s, i) => `<button class="curve-pill ${s.id === state.activeSupply ? 'selected' : ''}" data-supply="${s.id}"><span class="pill-line supply-line"></span>S${i + 1}<small>${s.elasticity.toFixed(1)}ε</small></button>`).join('')}</div>
            </section>
            <section class="control-section policy-section">
              <div class="section-title"><span class="curve-key policy-key">↗</span><div><h3>Policy lever</h3><p>Wedge into the market</p></div></div>
              <div class="segmented" role="group" aria-label="Policy type">${['none', 'tax', 'subsidy'].map((key) => `<button class="segment ${activeTab === key ? 'selected' : ''}" data-policy="${key}" aria-pressed="${activeTab === key}">${key[0].toUpperCase() + key.slice(1)}</button>`).join('')}</div>
              <label class="field-label" for="policyAmount"><span>${state.policy === 'tax' ? 'Tax per unit' : state.policy === 'subsidy' ? 'Subsidy per unit' : 'Policy amount'}</span><output id="policyAmountValue">${money(state.policyAmount)}</output></label>
              <input id="policyAmount" class="range policy-range" type="range" min="0" max="30" step="1" value="${state.policyAmount}" ${state.policy === 'none' ? 'disabled' : ''} />
              <div class="range-ends"><span>$0</span><span>$30</span></div>
            </section>
            <div class="rail-footer"><button class="reset-button" id="resetButton">Reset market</button><span class="mono">Q / P / SURPLUS</span></div>
          </aside>
          <div class="main-stage">
            <div class="stage-toolbar"><div><p class="eyebrow">LIVE DIAGRAM</p><h2>Market equilibrium</h2></div><div class="toolbar-actions"><button class="tool-toggle ${state.showSurplus ? 'on' : ''}" id="toggleSurplus" aria-pressed="${state.showSurplus}"><span class="toggle-dot"></span>Surplus areas</button><button class="tool-icon ${state.showGrid ? 'on' : ''}" id="toggleGrid" aria-pressed="${state.showGrid}" aria-label="Toggle chart grid">▦</button></div></div>
            <div class="chart-frame"><div class="chart-legend"><span><i class="legend-line demand-line"></i>Demand</span><span><i class="legend-line supply-line"></i>Supply</span><span><i class="legend-square cs-square"></i>Consumer surplus</span><span><i class="legend-square ps-square"></i>Producer surplus</span><span><i class="legend-square dwl-square"></i>Deadweight loss</span></div>${renderChart(model)}<div class="chart-footer"><span class="mono">E₀ STARTING MARKET / E₁ CURRENT</span><span class="mono">P = PRICE / Q = QUANTITY</span></div></div>
            <div class="metrics-header"><div><p class="eyebrow">OUTCOMES</p><h2>What changed</h2></div><p class="change-sentence" role="status" aria-live="polite">${renderLiveMetrics(model).sentence}</p></div>
            <div class="metrics-grid">${renderLiveMetrics(model).grid}</div>
            <div class="breakdown-row">${renderLiveMetrics(model).breakdown}</div>
            <details class="method-note"><summary><span>How this model works</span><span class="summary-plus">＋</span></summary><p>Add curves to compare alternative scenarios. Select a D or S button to edit that curve and use it for calculations; faint curves are retained for comparison, not aggregated.</p><p>Demand is P = a − bQ; supply is P = max(0, c + dQ). Marginal costs are floored at zero. The elasticity sliders set the absolute price elasticity at the unshifted anchor (Q = 50, P = $72), with slope = 72 / (50 × elasticity). Elasticity varies along each linear curve. Shifts move its price intercept in dollars.</p><p>E₀ is the starting market; E₁ is the selected curves with your policy. Price, quantity, and surplus changes compare with E₀. Tax burden and subsidy benefits compare with the selected curves without policy. Tax burden measures price incidence on traded units; subsidy benefits measure gains in surplus.</p><p>Total social surplus = consumer surplus + producer surplus + tax revenue − subsidy cost. Deadweight loss compares that total with the selected curves’ efficient, no-policy outcome. This partial-equilibrium model assumes competition and no externalities. Reset market restores all starting settings.</p></details>
          </div>
        </section>
      </main>
      <footer class="page-footer"><span>MARKET MOTION / MICROECONOMICS SANDBOX</span><span class="mono">BUILT FOR CURIOSITY</span></footer>
    </div>`;
  bindEvents();
  refreshDynamic();
  document.querySelectorAll('output').forEach(output => output.setAttribute('aria-live', 'off'));
  const controlLabels = { dElasticity: 'Demand elasticity at anchor', sElasticity: 'Supply elasticity at anchor', dShift: 'Demand shift in dollars', sShift: 'Supply shift in dollars' };
  Object.entries(controlLabels).forEach(([id, label]) => document.getElementById(id).setAttribute('aria-label', label));
  document.querySelectorAll('[data-demand], [data-supply]').forEach(button => {
    const kind = button.dataset.demand ? 'demand' : 'supply';
    button.setAttribute('aria-pressed', button.classList.contains('selected'));
    button.setAttribute('aria-label', `Select ${kind} curve ${button.childNodes[1].textContent}`);
  });
  if (methodOpen) document.querySelector('.method-note').open = true;
  if (focusSelector) document.querySelector(focusSelector)?.focus({ preventScroll: true });
}

function bindEvents() {
  document.querySelector('#dElasticity')?.addEventListener('input', (event) => { const d = state.demands.find((item) => item.id === state.activeDemand); d.elasticity = Number(event.target.value); refreshDynamic(); });
  document.querySelector('#dShift')?.addEventListener('input', (event) => { const d = state.demands.find((item) => item.id === state.activeDemand); d.shift = Number(event.target.value); refreshDynamic(); });
  document.querySelector('#sElasticity')?.addEventListener('input', (event) => { const s = state.supplies.find((item) => item.id === state.activeSupply); s.elasticity = Number(event.target.value); refreshDynamic(); });
  document.querySelector('#sShift')?.addEventListener('input', (event) => { const s = state.supplies.find((item) => item.id === state.activeSupply); s.shift = Number(event.target.value); refreshDynamic(); });
  document.querySelector('#policyAmount')?.addEventListener('input', (event) => { state.policyAmount = Number(event.target.value); refreshDynamic(); });
  document.querySelectorAll('[data-policy]').forEach((button) => button.addEventListener('click', () => { state.policy = button.dataset.policy; if (state.policy === 'none') state.policyAmount = 0; render(); }));
  document.querySelectorAll('[data-demand]').forEach((button) => button.addEventListener('click', () => { state.activeDemand = Number(button.dataset.demand); render(); }));
  document.querySelectorAll('[data-supply]').forEach((button) => button.addEventListener('click', () => { state.activeSupply = Number(button.dataset.supply); render(); }));
  document.querySelector('#addDemand')?.addEventListener('click', () => { const previous = getModel().demand; const next = { ...previous, id: Math.max(...state.demands.map(d => d.id)) + 1, shift: clamp(previous.shift + 8, -20, 20) }; state.demands.push(next); state.activeDemand = next.id; render(); });
  document.querySelector('#addSupply')?.addEventListener('click', () => { const previous = getModel().supply; const next = { ...previous, id: Math.max(...state.supplies.map(s => s.id)) + 1, shift: clamp(previous.shift - 8, -20, 20) }; state.supplies.push(next); state.activeSupply = next.id; render(); });
  document.querySelector('#toggleSurplus')?.addEventListener('click', () => { state.showSurplus = !state.showSurplus; render(); });
  document.querySelector('#toggleGrid')?.addEventListener('click', () => { state.showGrid = !state.showGrid; render(); });
  document.querySelector('#resetButton')?.addEventListener('click', resetState);
  document.querySelector('#resetTop')?.addEventListener('click', resetState);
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
