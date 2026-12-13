import './styles.css';
import { initialDemand, initialSupply, calculateMarket, curveParameters, welfareRegions } from './economics.js';
import { applyPriceControl } from './price-control.js';
import { TOPICS, topicPreset, getGuidance } from './guidance.js';
import { initTooltips } from './tooltips.js';

const state = {
  demands: [{ ...initialDemand }],
  supplies: [{ ...initialSupply }],
  activeDemand: 1,
  activeSupply: 1,
  policy: 'none',
  policyAmount: 0,
  priceControl: 'none',
  priceControlLevel: 72,
  quota: 0,
  topic: 'overview',
  guidanceStage: 'ask',
  guideAnswer: '',
  showSurplus: true,
  showGrid: true,
  examMode: true,
  areaView: 'components',
  changeView: 'none',
  showSidePanel: false,
  nextDemandId: 2,
  nextSupplyId: 2,
  baseline: calculateMarket(initialDemand, initialSupply),
  highlightedPoint: null,
  comparisonMode: false,
  snapshotState: null,
  history: [],
  historyIndex: 0,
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
  const market = calculateMarket(demand, supply, state.policy, state.policyAmount);
  return applyPriceControl(market, state.priceControl, state.priceControlLevel);
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}


const HISTORY_LIMIT = 50;
let suppressHistory = false;
let historyTimer = null;

function snapshotState() {
  return JSON.parse(JSON.stringify({
    demands: state.demands,
    supplies: state.supplies,
    activeDemand: state.activeDemand,
    activeSupply: state.activeSupply,
    policy: state.policy,
    policyAmount: state.policyAmount,
    priceControl: state.priceControl,
    priceControlLevel: state.priceControlLevel,
    areaView: state.areaView,
    changeView: state.changeView,
    examMode: state.examMode,
    topic: state.topic,
    showSurplus: state.showSurplus,
    showGrid: state.showGrid,
    showSidePanel: state.showSidePanel,
    baseline: state.baseline,
    nextDemandId: state.nextDemandId,
    nextSupplyId: state.nextSupplyId,
    comparisonMode: state.comparisonMode,
    snapshotState: state.snapshotState,
    highlightedPoint: state.highlightedPoint,
  }));
}

function restoreState(snapshot) {
  const copy = JSON.parse(JSON.stringify(snapshot));
  Object.assign(state, {
    demands: copy.demands,
    supplies: copy.supplies,
    activeDemand: copy.activeDemand,
    activeSupply: copy.activeSupply,
    policy: copy.policy,
    policyAmount: copy.policyAmount,
    priceControl: copy.priceControl,
    priceControlLevel: copy.priceControlLevel,
    areaView: copy.areaView,
    changeView: copy.changeView,
    examMode: copy.examMode,
    topic: copy.topic,
    showSurplus: copy.showSurplus,
    showGrid: copy.showGrid,
    showSidePanel: copy.showSidePanel,
    baseline: copy.baseline,
    nextDemandId: copy.nextDemandId,
    nextSupplyId: copy.nextSupplyId,
    comparisonMode: copy.comparisonMode,
    snapshotState: copy.snapshotState,
    highlightedPoint: copy.highlightedPoint || null,
    guidanceStage: 'ask',
    guideAnswer: '',
  });
  suppressHistory = true;
  render();
  suppressHistory = false;
  clearTimeout(historyTimer);
  updateHistoryButtons();
}

function recordHistory() {
  if (!Array.isArray(state.history)) state.history = [];
  const snapshot = snapshotState();
  const serialized = JSON.stringify(snapshot);
  const last = state.history[state.historyIndex];
  if (last && JSON.stringify(last) === serialized) return;
  state.history = state.history.slice(0, state.historyIndex + 1);
  state.history.push(snapshot);
  if (state.history.length > HISTORY_LIMIT) state.history.shift();
  state.historyIndex = state.history.length - 1;
  updateHistoryButtons();
}

function recordHistoryDebounced() {
  if (suppressHistory) return;
  clearTimeout(historyTimer);
  historyTimer = setTimeout(recordHistory, 500);
}

function resetHistory() {
  state.history = [snapshotState()];
  state.historyIndex = 0;
}

function canUndo() { return state.historyIndex > 0; }
function canRedo() { return state.historyIndex < state.history.length - 1; }

function undo() {
  if (!canUndo()) return;
  state.historyIndex -= 1;
  restoreState(state.history[state.historyIndex]);
}

function redo() {
  if (!canRedo()) return;
  state.historyIndex += 1;
  restoreState(state.history[state.historyIndex]);
}

function updateHistoryButtons() {
  const undoBtn = document.querySelector('#undoBtn');
  if (undoBtn) undoBtn.disabled = !canUndo();
  const redoBtn = document.querySelector('#redoBtn');
  if (redoBtn) redoBtn.disabled = !canRedo();
}

function modelFromSnapshot(snapshot) {
  const demand = snapshot.demands.find(item => item.id === snapshot.activeDemand) || snapshot.demands[0];
  const supply = snapshot.supplies.find(item => item.id === snapshot.activeSupply) || snapshot.supplies[0];
  const market = calculateMarket(demand, supply, snapshot.policy, snapshot.policyAmount);
  return applyPriceControl(market, snapshot.priceControl, snapshot.priceControlLevel);
}

function renderChartWithState(model, viewState) {
  const keys = ['demands', 'supplies', 'activeDemand', 'activeSupply', 'policy', 'policyAmount', 'priceControl', 'priceControlLevel', 'areaView', 'changeView', 'examMode', 'showSurplus', 'showGrid', 'showSidePanel', 'baseline', 'highlightedPoint', 'comparisonMode', 'snapshotState'];
  const saved = {};
  keys.forEach(key => { saved[key] = state[key]; state[key] = viewState[key]; });
  const markup = renderChart(model);
  keys.forEach(key => { state[key] = saved[key]; });
  return markup;
}

function toggleComparisonMode() {
  if (!state.comparisonMode) {
    state.snapshotState = snapshotState();
    state.comparisonMode = true;
  } else {
    state.comparisonMode = false;
    state.snapshotState = null;
  }
  render();
}

function renderComparisonView(model) {
  const snapshot = state.snapshotState;
  const beforeModel = modelFromSnapshot(snapshot);
  return `<div class="comparison-container">
    <div class="comparison-panel before"><div class="comparison-label">Before · 之前</div><div class="chart-frame">${renderChartWithState(beforeModel, snapshot)}</div></div>
    <div class="comparison-panel after"><div class="comparison-label">After · 之後</div><div class="chart-frame">${renderChart(model)}</div></div>
  </div>`;
}

function initMobileCollapsibles() {
  if (window.innerWidth > 768) return;
  document.querySelectorAll('.control-section').forEach(section => {
    const title = section.querySelector('.section-title');
    if (!title || title.dataset.collapsible) return;
    title.dataset.collapsible = 'true';
    title.style.cursor = 'pointer';
    const key = section.className.split(' ').find(cls => cls.endsWith('-section')) || 'section';
    try {
      if (localStorage.getItem(`mm-collapse-${key}`) === 'true') section.classList.add('collapsed');
    } catch (_) {}
    title.addEventListener('click', event => {
      if (event.target.closest('button, input, select')) return;
      section.classList.toggle('collapsed');
      try { localStorage.setItem(`mm-collapse-${key}`, String(section.classList.contains('collapsed'))); } catch (_) {}
    });
  });
}

function linePath(a, b, xScale, yScale, maxQ = 100) {
  const pA = a;
  const pB = a + b * maxQ;
  return `M ${xScale(0)} ${yScale(pA)} L ${xScale(maxQ)} ${yScale(pB)}`;
}

function renderPriceControlMarkup(model, x, y, bottom, maxQ) {
  const control = model.control;
  if (!control?.binding) return '';
  const isCeiling = control.type === 'ceiling';
  const lineY = y(control.level);
  const gapStart = Math.min(control.qd, control.qs);
  const gapEnd = Math.max(control.qd, control.qs);
  const gapWidth = Math.max(0, x(gapEnd) - x(gapStart));
  const gapLabel = isCeiling ? 'Shortage · 短缺' : 'Surplus · 盈餘';
  return `<g class="price-control">
    <rect x="${x(gapStart)}" y="${lineY - 14}" width="${gapWidth}" height="28" class="control-gap-area"/>
    <line x1="${x(0)}" x2="${x(maxQ)}" y1="${lineY}" y2="${lineY}" class="price-control-line"/>
    <line x1="${x(control.qd)}" x2="${x(control.qd)}" y1="${lineY}" y2="${bottom}" class="control-guide"/>
    <line x1="${x(control.qs)}" x2="${x(control.qs)}" y1="${lineY}" y2="${bottom}" class="control-guide"/>
    <text x="${x(maxQ)}" y="${lineY - 10}" text-anchor="end" class="control-label">${isCeiling ? 'Price ceiling · 價格上限' : 'Price floor · 價格下限'}</text>
    <text x="${x(control.qd)}" y="${bottom + 18}" text-anchor="middle" class="control-axis-label">Qd</text>
    <text x="${x(control.qs)}" y="${bottom + 34}" text-anchor="middle" class="control-axis-label">Qs</text>
    <text x="${(x(gapStart) + x(gapEnd)) / 2}" y="${lineY - 20}" text-anchor="middle" class="control-gap-label">${gapLabel}</text>
  </g>`;
}

function renderChart(model) {
  const width = 900, height = 650;
  const pad = { left: 120, right: 80, top: 80, bottom: 110 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const maxP = Math.ceil(Math.max(160, model.da * 1.15, model.sellerPrice * 1.35) / 40) * 40;
  const controlQ = model.control?.binding ? Math.max(model.control.qd || 0, model.control.qs || 0) : 0;
  const maxQ = Math.ceil(Math.max(100, model.q * 1.3, model.qBase * 1.25, controlQ * 1.2) / 20) * 20;
  const x = q => pad.left + q / maxQ * innerW;
  const y = p => pad.top + innerH - p / maxP * innerH;
  const bottom = height - pad.bottom;
  const regions = welfareRegions(model);
  const policyActive = Math.abs(model.wedge) > 1e-8;
  const subsidised = model.wedge < 0;
  const polygon = (points, className) => points.length ? `<path d="M ${points.map(([q,p]) => `${x(q)} ${y(p)}`).join(' L ')} Z" class="${className}"/>` : '';
  const label = (points, text) => {
    if (!points.length) return '';
    const q = points.reduce((sum,p) => sum + p[0],0) / points.length;
    const p = points.reduce((sum,p) => sum + p[1],0) / points.length;
    return `<text x="${x(q)}" y="${y(p)}" text-anchor="middle" class="area-label">${text}</text>`;
  };
  let areas = '', areaLabels = '';
  const view = state.areaView;
  if (state.showSurplus) {
    if (view === 'components' || view === 'cs') {
      areas += polygon(regions.cs, `cs-area ${subsidised && view === 'components' ? 'hatched-cs' : ''}`);
      if (model.cs > 50) areaLabels += label(regions.cs, 'CS');
    }
    if (view === 'components' || view === 'ps') {
      areas += polygon(regions.ps, `ps-area ${subsidised && view === 'components' ? 'hatched-ps' : ''}`);
      if (model.ps > 50) areaLabels += label(regions.ps, 'PS');
    }
    if (view === 'components' && model.wedge > 0) {
      areas += polygon(regions.transfer, 'transfer-area');
    }
    if (view === 'government') {
      areas += polygon(regions.buyerIncidence, 'buyer-incidence-area');
      areas += polygon(regions.sellerIncidence, 'seller-incidence-area');
      if (Math.abs(model.transfer) > 100) {
        areaLabels += label(regions.buyerIncidence, 'Consumers');
        areaLabels += label(regions.sellerIncidence, 'Producers');
      }
    }
    if (view === 'tss') {
      areas += polygon(regions.tssPositive, 'tss-area');
      areas += polygon(regions.tssNegative, 'negative-tss-area');
      if (model.totalSurplus > 50) areaLabels += label(regions.tssPositive, subsidised ? 'Positive surplus' : 'TSS');
    }
    if (view === 'components' || view === 'dwl' || view === 'tss') {
      areas += polygon(regions.dwl, 'dwl-area');
    }
    if (view === 'revenue') {
      areas += renderTotalRevenueOnChart(model, x, y, maxQ, maxP);
    }
  }

  // Change visualization overlays
  if (state.changeView !== 'none') {
    const baseline = state.baseline;
    const changeRegions = calculateChangeRegions(model, baseline);
    if (state.changeView === 'cs') {
      if (changeRegions.csGain.length) areas += polygon(changeRegions.csGain, 'gain-area');
      if (changeRegions.csLoss.length) areas += polygon(changeRegions.csLoss, 'loss-area');
    } else if (state.changeView === 'ps') {
      if (changeRegions.psGain.length) areas += polygon(changeRegions.psGain, 'gain-area');
      if (changeRegions.psLoss.length) areas += polygon(changeRegions.psLoss, 'loss-area');
    } else if (state.changeView === 'tss') {
      if (changeRegions.tssGain.length) areas += polygon(changeRegions.tssGain, 'gain-area');
      if (changeRegions.tssLoss.length) areas += polygon(changeRegions.tssLoss, 'loss-area');
    } else if (state.changeView === 'revenue') {
      if (changeRegions.trGain.length) areas += polygon(changeRegions.trGain, 'gain-area');
      if (changeRegions.trLoss.length) areas += polygon(changeRegions.trLoss, 'loss-area');
    } else if (state.changeView === 'dwl') {
      areas += polygon(regions.dwl, 'loss-area');
    }
  }

  const grid = Array.from({ length: 6 }, (_, i) => {
    const p = i * maxP / 5;
    return `${state.showGrid ? `<line x1="${pad.left}" x2="${width-pad.right}" y1="${y(p)}" y2="${y(p)}" class="grid-line"/>` : ''}${state.examMode ? '' : `<text x="${pad.left-14}" y="${y(p)+4}" text-anchor="end" class="axis-tick">${fmt(p)}</text>`}`;
  }).join('');
  const vgrid = Array.from({ length: 6 }, (_, i) => {
    const q = i * maxQ / 5;
    return `${state.showGrid ? `<line x1="${x(q)}" x2="${x(q)}" y1="${pad.top}" y2="${bottom}" class="grid-line vertical"/>` : ''}${state.examMode ? '' : `<text x="${x(q)}" y="${bottom+22}" text-anchor="middle" class="axis-tick">${fmt(q)}</text>`}`;
  }).join('');
  const curves = [];
  state.demands.forEach(d => {
    const { slope: b, intercept: a } = curveParameters(d, 'demand');
    const labelQ = Math.min(maxQ * .90, (a - maxP * .05) / b);
    const mbLabel = d.id === state.activeDemand ? 'MB' : `MB${d.id}`;
    curves.push(`<path d="${linePath(a, -b, x, y, maxQ)}" class="curve demand ${d.id === state.activeDemand ? 'active' : ''}"/><text x="${x(labelQ)}" y="${y(a-b*labelQ)-16}" class="curve-label demand-label">D${d.id} (${mbLabel})</text>`);
  });
  const supplyPath = (a,b,offset=0) => {
    const zero = Math.max(0,-a/b);
    return `M ${x(0)} ${y(Math.max(0,a)+offset)} L ${x(Math.min(zero,maxQ))} ${y(Math.max(0,a)+offset)} L ${x(maxQ)} ${y(Math.max(0,a+b*maxQ)+offset)}`;
  };
  state.supplies.forEach(s => {
    const { slope: b, intercept: a } = curveParameters(s, 'supply');
    const labelQ = Math.min(maxQ*.90,(maxP*.88-a)/b);
    const mcLabel = s.id === state.activeSupply ? 'MC' : `MC${s.id}`;
    curves.push(`<path d="${supplyPath(a,b)}" class="curve supply ${s.id === state.activeSupply ? 'active' : ''}"/><text x="${x(labelQ)}" y="${y(a+b*labelQ)-16}" class="curve-label supply-label">S${s.id} (${mcLabel})</text>`);
  });
  if (policyActive) {
    const labelQ = Math.min(maxQ*.75,(maxP*.80-model.sa-model.wedge)/model.sb);
    curves.push(`<path d="${supplyPath(model.sa,model.sb,model.wedge)}" class="policy-supply-curve"/><text x="${x(labelQ)}" y="${y(Math.max(0,model.sa+model.sb*labelQ)+model.wedge)-18}" class="curve-label policy-label">S′ (MC′)</text>`);
  }
  // Combine only genuinely coincident markers. Policy efficiency uses the
  // current curves, whereas E₀ remains the original starting market.
  const markers = [{q: state.baseline.q, p: state.baseline.buyerPrice, names:['E₀'], current:false}];
  const addMarker = (q,p,name,current=false) => {
    const existing = markers.find(m => Math.abs(m.q-q)<1e-7 && Math.abs(m.p-p)<1e-7);
    if (existing) { existing.names.push(name); existing.current ||= current; }
    else markers.push({q,p,names:[name],current});
  };
  const controlActive = Boolean(model.control?.binding);
  if (policyActive || controlActive) addMarker(model.qBase,model.pBase,'E* (MB=MC)');
  if (controlActive) {
    addMarker(model.control.qt,model.control.level,'Qc',true);
  } else if (model.q>0) {
    addMarker(model.q,model.buyerPrice,'E₁',true);
  }
  const markerMarkup = markers.map(m => {
    const label = m.names.join(' = ');
    const coords = state.examMode ? '' : ` (${fmt(m.q, 0)}, ${money(m.p, 2)})`;
    const isHighlighted = state.highlightedPoint && Math.abs(state.highlightedPoint.q - m.q) < 1e-7 && Math.abs(state.highlightedPoint.p - m.p) < 1e-7;
    const offsetX = m.current ? 18 : -18;
    const offsetY = m.current && subsidised ? 30 : -18;
    return `<g class="eq-marker ${isHighlighted?'highlighted':''}" data-q="${m.q}" data-p="${m.p}" style="cursor:pointer"><circle cx="${x(m.q)}" cy="${y(m.p)}" r="${m.current?6:5}" class="${m.current?'eq-dot':'base-dot'}"/><text x="${x(m.q)+offsetX}" y="${y(m.p)+offsetY}" text-anchor="${m.current?'start':'end'}" class="eq-label">${label}${coords}</text></g>`;
  }).join('');
  let guides = '';
  if(state.examMode) {
    for(const marker of markers.filter(m=>!m.current)) guides+=`<path d="M ${pad.left} ${y(marker.p)} H ${x(marker.q)} V ${bottom}" class="reference-guide" fill="none"/>`;
  }
  if (state.highlightedPoint) {
    guides += `<line x1="${pad.left}" x2="${x(state.highlightedPoint.q)}" y1="${y(state.highlightedPoint.p)}" y2="${y(state.highlightedPoint.p)}" class="highlight-guide"/><line x1="${x(state.highlightedPoint.q)}" x2="${x(state.highlightedPoint.q)}" y1="${y(state.highlightedPoint.p)}" y2="${bottom}" class="highlight-guide"/>`;
  }
  const prices = [];
  const quantities = [];
  const group = (list, value, name) => {
    const existing = list.find(item => Math.abs(item.value-value)<1e-7);
    if (existing) existing.names.push(name);
    else list.push({value,names:[name]});
  };
  group(prices,state.baseline.buyerPrice,'P₀');
  group(quantities,state.baseline.q,'Q₀');
  if (policyActive || controlActive) { group(prices,model.pBase,'P*'); group(quantities,model.qBase,'Q*'); }
  if (model.q>0) {
    group(prices,model.buyerPrice,controlActive ? (model.control.type === 'ceiling' ? 'Pc' : 'Pf') : policyActive?'Pᵦ':'P₁');
    if (policyActive) group(prices,model.sellerPrice,'Pₛ');
    group(quantities,model.q,controlActive?'Qc':'Q₁');
    guides += `<line x1="${x(model.q)}" x2="${x(model.q)}" y1="${bottom}" y2="${y(Math.max(model.buyerPrice,model.sellerPrice))}" class="eq-guide"/>`;
    for (const p of [model.buyerPrice,model.sellerPrice]) guides += `<line x1="${pad.left}" x2="${x(model.q)}" y1="${y(p)}" y2="${y(p)}" class="eq-guide"/>`;
  }
  if (state.examMode) {
    let lastY=-100;
    prices.sort((a,b)=>b.value-a.value).forEach(p => {
      const labelY=Math.max(y(p.value)+4,lastY+19); lastY=labelY;
      guides += `<text x="${pad.left-12}" y="${labelY}" text-anchor="end" class="symbol-tick">${p.names.join('=')}</text>`;
    });
    let previousX=-100, stagger=0;
    quantities.sort((a,b)=>a.value-b.value).forEach(q => {
      const px=x(q.value);
      stagger=px-previousX<60?stagger+1:0; previousX=px;
      guides += `<line x1="${px}" x2="${px}" y1="${bottom}" y2="${bottom+5}" class="axis-line"/><text x="${px}" y="${bottom+22+stagger*19}" text-anchor="middle" class="symbol-tick">${q.names.join('=')}</text>`;
    });
    guides += `<text x="${pad.left-10}" y="${bottom+20}" text-anchor="end" class="symbol-tick">O</text>`;
  }
  let policyMark='';
  if (policyActive && model.q>0) {
    const wedgeLabel = state.examMode ? (subsidised?'s':'t') : `${subsidised?'s':'t'} = ${money(Math.abs(model.wedge))}`;
    const buyerLabel = state.examMode ? '' : `<text x="${x(model.q)-8}" y="${y(model.buyerPrice)-8}" text-anchor="end" class="price-label buyer-label">Pᵦ (buyers pay)</text>`;
    const sellerLabel = state.examMode ? '' : `<text x="${x(model.q)-8}" y="${y(model.sellerPrice)+18}" text-anchor="end" class="price-label seller-label">Pₛ (sellers receive)</text>`;
    policyMark=`<line x1="${x(model.q)+16}" x2="${x(model.q)+16}" y1="${y(model.buyerPrice)}" y2="${y(model.sellerPrice)}" class="policy-line"/><circle cx="${x(model.q)}" cy="${y(model.sellerPrice)}" r="4" class="seller-dot"/><text x="${x(model.q)+26}" y="${(y(model.buyerPrice)+y(model.sellerPrice))/2+5}" class="policy-label">${wedgeLabel}</text>${buyerLabel}${sellerLabel}`;
  }
  const accessible = state.examMode
    ? 'Demand and supply diagram with symbolic prices and quantities. E₀ is the starting market, E₁ the current outcome, and E* the efficient equilibrium of the selected curves.'
    : `Demand and supply: quantity ${fmt(model.q,1)}${model.q>0?`, buyer price ${money(model.buyerPrice,2)}, seller price ${money(model.sellerPrice,2)}`:', no trade'}.`;
  return `<svg class="market-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="${accessible}">
    <defs><clipPath id="plot-clip"><rect x="${pad.left}" y="${pad.top}" width="${innerW}" height="${innerH}"/></clipPath>
    <pattern id="cs-hatch" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M -2 2 L 2 -2 M 0 8 L 8 0 M 6 10 L 10 6" class="cs-hatch-line"/></pattern>
    <pattern id="ps-hatch" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M -2 6 L 2 10 M 0 0 L 8 8 M 6 -2 L 10 2" class="ps-hatch-line"/></pattern>
    </defs>
    <rect x="${pad.left}" y="${pad.top}" width="${innerW}" height="${innerH}" class="plot-bg"/>
    ${grid}${vgrid}<g clip-path="url(#plot-clip)">${areas}${curves.join('')}${areaLabels}</g>${guides}${renderPriceControlMarkup(model, x, y, bottom, maxQ)}${markerMarkup}${policyMark}
    <line x1="${pad.left}" x2="${pad.left}" y1="${pad.top}" y2="${bottom}" class="axis-line"/><line x1="${pad.left}" x2="${width-pad.right}" y1="${bottom}" y2="${bottom}" class="axis-line"/>
    <text x="${pad.left}" y="${pad.top-16}" class="axis-title">${state.examMode?'Price':'Price ($)'}</text><text x="${width-pad.right}" y="${height-12}" text-anchor="end" class="axis-title">Quantity</text>
  </svg>`;
}

function calculateChangeRegions(model, baseline) {
  const demandAt = q => model.da - model.db * q;
  const baselineDemandAt = q => baseline.da - baseline.db * q;
  const supplyAt = q => Math.max(0, model.sa + model.sb * q);
  const baselineSupplyAt = q => Math.max(0, baseline.sa + baseline.sb * q);

  // CS change regions
  const csGain = [];
  const csLoss = [];
  if (model.cs > baseline.cs) {
    // Gain in CS - area between old and new buyer prices
    csGain.push(
      [0, baseline.buyerPrice],
      [Math.min(model.q, baseline.q), baseline.buyerPrice],
      [Math.min(model.q, baseline.q), model.buyerPrice],
      [0, model.buyerPrice]
    );
    if (model.q > baseline.q) {
      csGain.push(
        [baseline.q, demandAt(baseline.q)],
        [model.q, model.buyerPrice],
        [baseline.q, model.buyerPrice]
      );
    }
  } else if (model.cs < baseline.cs) {
    csLoss.push(
      [0, model.buyerPrice],
      [Math.min(model.q, baseline.q), model.buyerPrice],
      [Math.min(model.q, baseline.q), baseline.buyerPrice],
      [0, baseline.buyerPrice]
    );
    if (baseline.q > model.q) {
      csLoss.push(
        [model.q, baselineDemandAt(model.q)],
        [baseline.q, baseline.buyerPrice],
        [model.q, baseline.buyerPrice]
      );
    }
  }

  // PS change regions
  const psGain = [];
  const psLoss = [];
  if (model.ps > baseline.ps) {
    psGain.push(
      [0, model.sellerPrice],
      [Math.min(model.q, baseline.q), model.sellerPrice],
      [Math.min(model.q, baseline.q), baseline.sellerPrice],
      [0, baseline.sellerPrice]
    );
  } else if (model.ps < baseline.ps) {
    psLoss.push(
      [0, baseline.sellerPrice],
      [Math.min(model.q, baseline.q), baseline.sellerPrice],
      [Math.min(model.q, baseline.q), model.sellerPrice],
      [0, model.sellerPrice]
    );
  }

  // TSS change - simplified as DWL
  const tssGain = model.totalSurplus > baseline.baseTotal ?
    [[baseline.q, demandAt(baseline.q)], [model.q, model.buyerPrice], [model.q, supplyAt(model.q)], [baseline.q, baselineSupplyAt(baseline.q)]] : [];
  const tssLoss = model.totalSurplus < baseline.baseTotal ?
    [[model.q, demandAt(model.q)], [baseline.q, baseline.buyerPrice], [baseline.q, baselineSupplyAt(baseline.q)], [model.q, supplyAt(model.q)]] : [];

  // TR change
  const trGain = [];
  const trLoss = [];
  if (model.totalRevenue > baseline.baseTotalRevenue) {
    if (model.buyerPrice > baseline.buyerPrice) {
      trGain.push([0, baseline.buyerPrice], [Math.min(model.q, baseline.q), baseline.buyerPrice],
                  [Math.min(model.q, baseline.q), model.buyerPrice], [0, model.buyerPrice]);
    }
    if (model.q > baseline.q) {
      trGain.push([baseline.q, 0], [model.q, 0], [model.q, Math.min(model.buyerPrice, baseline.buyerPrice)],
                  [baseline.q, Math.min(model.buyerPrice, baseline.buyerPrice)]);
    }
  } else if (model.totalRevenue < baseline.baseTotalRevenue) {
    if (baseline.buyerPrice > model.buyerPrice) {
      trLoss.push([0, model.buyerPrice], [Math.min(model.q, baseline.q), model.buyerPrice],
                  [Math.min(model.q, baseline.q), baseline.buyerPrice], [0, baseline.buyerPrice]);
    }
    if (baseline.q > model.q) {
      trLoss.push([model.q, 0], [baseline.q, 0], [baseline.q, Math.min(model.buyerPrice, baseline.buyerPrice)],
                  [model.q, Math.min(model.buyerPrice, baseline.buyerPrice)]);
    }
  }

  return { csGain, csLoss, psGain, psLoss, tssGain, tssLoss, trGain, trLoss };
}

function explainShifts(model) {
  const baseline = state.baseline;
  const dShift = model.demand.shift;
  const sShift = model.supply.shift;
  if (Math.abs(dShift) < 1e-7 && Math.abs(sShift) < 1e-7) return '';
  const parts = [];
  if (Math.abs(dShift) > 1e-7) {
    const dir = dShift > 0 ? 'rightward' : 'leftward';
    const cause = dShift > 0
      ? 'Higher income, more substitutes become expensive, cheaper complements, favorable expectations, or population increase'
      : 'Lower income, substitutes become cheaper, complements become expensive, unfavorable expectations, or population decrease';
    parts.push(`<p><b>Demand shift ${dir}:</b> ${cause}. Quantity demanded changes at every price level.</p>`);
  }
  if (Math.abs(sShift) > 1e-7) {
    const dir = sShift > 0 ? 'leftward' : 'rightward';
    const cause = sShift > 0
      ? 'Higher input costs, worse technology, unfavorable expectations, fewer producers, or natural disasters'
      : 'Lower input costs, better technology, favorable expectations, more producers, or government subsidies to production';
    parts.push(`<p><b>Supply shift ${dir}:</b> ${cause}. Quantity supplied changes at every price level.</p>`);
  }
  return parts.length ? `<div style="display:flex;flex-direction:column;gap:8px">${parts.join('')}</div>` : '';
}

function areaExplanation(model) {
  if (state.priceControl !== 'none') {
    const c = model.control;
    if (!c?.binding) return 'The price control is not binding: the market stays at its free equilibrium. A ceiling must be below P*, or a floor above P*, to change quantity.';
    return c.type === 'ceiling'
      ? `Price ceiling: Qd = ${fmt(c.qd, 1)}, Qs = ${fmt(c.qs, 1)}, shortage = ${fmt(c.shortage, 1)}. Only Qs is traded; the lost trades between Qs and Q* are DWL.`
      : `Price floor: Qd = ${fmt(c.qd, 1)}, Qs = ${fmt(c.qs, 1)}, surplus = ${fmt(c.surplus, 1)}. Only Qd is traded; the lost trades between Qd and Q* are DWL.`;
  }
  if (!state.showSurplus) return 'Shading is hidden. Turn on Surplus areas to inspect the regions.';
  const views = {
    cs: 'CS: below demand (marginal benefit) and above the price buyers pay, up to the quantity traded.',
    ps: 'PS: above the original supply curve (marginal cost) and below the price sellers receive, up to the quantity traded. PS is not profit after fixed costs.',
    tss: model.wedge < 0
      ? 'Net TSS = CS + PS − subsidy expenditure. The positive area between D and S up to Q* counts as a gain; subtract the DWL area beyond Q*, where marginal cost exceeds marginal benefit.'
      : model.wedge > 0
        ? 'TSS = CS + PS + tax revenue: the area between D and the original S up to the quantity traded. The lost area between Q₁ and Q* is DWL.'
        : 'TSS = CS + PS: the area between demand and supply up to the quantity traded. It is maximised where marginal benefit equals marginal cost.',
    government: model.wedge === 0
      ? 'Apply a unit tax or subsidy to see its government transfer and consumer/producer shares.'
      : `The full rectangle is ${model.wedge>0?'tax revenue':'subsidy expenditure'}. P* (the no-policy price for these curves) divides the consumer share from the producer share. These shares differ from the changes in CS and PS.`,
    dwl: model.wedge === 0
      ? 'No policy distortion: DWL is zero for this competitive market without externalities.'
      : model.q === 0
        ? 'This tax prevents all trade. DWL is the entire area of potential gains between demand and supply, from zero to Q*.'
        : model.wedge > 0
          ? 'Tax DWL: gains from trade lost between Q₁ and Q*, where marginal benefit exceeds marginal cost.'
          : 'Subsidy DWL: the excess of marginal cost over marginal benefit on the extra units between Q* and Q₁.',
    revenue: model.q === 0
      ? 'No trade occurs, so total revenue is zero.'
      : 'Total revenue (TR) = Price × Quantity. The rectangle shows what buyers spend and sellers receive before any costs. When demand is elastic (Eᴅ > 1), lowering price increases TR. When inelastic (Eᴅ < 1), raising price increases TR. At unit elastic (Eᴅ = 1), TR stays constant with small price changes.',
    components: model.wedge < 0
      ? 'CS and PS overlap under a subsidy. Blue and brown hatching show both regions; the overlap is not an extra social gain. View TSS to subtract government expenditure.'
      : model.wedge > 0
        ? 'Blue is CS; brown is PS; the middle rectangle is tax revenue. Together they form TSS. The yellow region is DWL.'
        : 'Blue is CS and brown is PS. Together they form TSS. There is no deadweight loss without a policy distortion.',
  };
  return views[state.areaView];
}

function renderTotalRevenueOnChart(model, x, y, maxQ, maxP) {
  if (!model.q || model.q < 1e-7) return '';
  const rectWidth = x(model.q) - x(0);
  const rectHeight = y(0) - y(model.buyerPrice);
  const rectX = x(0);
  const rectY = y(model.buyerPrice);
  return `<rect x="${rectX}" y="${rectY}" width="${rectWidth}" height="${rectHeight}" fill="none" stroke="var(--focus)" stroke-width="2" stroke-dasharray="5 3" opacity="0.7"/><text x="${rectX + rectWidth/2}" y="${rectY + rectHeight/2}" text-anchor="middle" dominant-baseline="middle" class="area-label" style="fill: var(--focus); font-weight: 600;">TR = P × Q</text>`;
}

function chartLegend(model) {
  const item=(style,label)=>`<span><i class="legend-square ${style}"></i>${label}</span>`;
  const control = model.control?.binding
    ? item('control-square', model.control.type === 'ceiling' ? 'Price ceiling / shortage' : 'Price floor / surplus')
    : '';
  let html;
  if (state.areaView==='cs') html = item('cs-square','Consumer surplus');
  else if (state.areaView==='ps') html = item('ps-square','Producer surplus');
  else if (state.areaView==='tss') html = item('tss-square','Positive social surplus')+item('dwl-square',model.wedge<0?'Negative surplus / DWL':'DWL (excluded)');
  else if (state.areaView==='government') html = item('cs-square','Consumer share')+item('ps-square','Producer share');
  else if (state.areaView==='dwl') html = item('dwl-square','Deadweight loss');
  else if (state.areaView==='revenue') html = `<span><i class="legend-square" style="background:none;border:2px dashed var(--focus)"></i>Total revenue (TR)</span>`;
  else html = item('cs-square','Consumer surplus')+item('ps-square','Producer surplus')+(model.wedge>0?item('transfer-square','Tax revenue'):'')+item('dwl-square','Deadweight loss');
  return control + html;
}


function metricCard(label, value, detail, tone = '', zh = '') {
  return `<div class="metric-card ${tone}"><span class="metric-label">${label}${zh ? `<span class="label-zh">${zh}</span>` : ''}</span><strong>${value}</strong><span class="metric-detail">${detail}</span></div>`;
}

function calculateArcElasticity(model) {
  const baseline = state.baseline;
  if (Math.abs(model.q - baseline.q) < 1e-7 || Math.abs(model.buyerPrice - baseline.buyerPrice) < 1e-7) {
    return { demand: null, supply: null };
  }
  const avgQ = (model.q + baseline.q) / 2;
  const avgPd = (model.buyerPrice + baseline.buyerPrice) / 2;
  const avgPs = (model.sellerPrice + baseline.sellerPrice) / 2;
  const percentQ = ((model.q - baseline.q) / avgQ) * 100;
  const percentPd = ((model.buyerPrice - baseline.buyerPrice) / avgPd) * 100;
  const percentPs = ((model.sellerPrice - baseline.sellerPrice) / avgPs) * 100;
  const ed = Math.abs(percentQ / percentPd);
  const es = Math.abs(percentQ / percentPs);
  return {
    demand: { value: ed, percentQ, percentPd },
    supply: { value: es, percentQ, percentPs },
  };
}


function renderLiveMetrics(model) {
  const baseline = state.baseline;
  const control = model.control;
  const isCeiling = control?.type === 'ceiling';
  const controlGap = control?.binding ? (isCeiling ? control.shortage : control.surplus) : 0;
  const direction = (value, previous) => Math.abs(value - previous) < 1e-7 ? 'Unchanged' : value > previous ? 'Increases' : 'Decreases';
  const amount = value => state.examMode ? (Math.abs(value) < 1e-7 ? 'None' : 'Positive') : money(value);
  const delta = (value, previous) => state.examMode ? 'Compared with the starting market' : `${moneyChange(value - previous)} from start`;
  const outcome = (label, zh, value, previous, digits = 2) => metricCard(
    label,
    model.q === 0 && label.includes('price') ? 'No trade' : state.examMode ? direction(value, previous) : label === 'Traded quantity' ? fmt(value, 1) : money(value, digits),
    model.q === 0 && label.includes('price') ? 'No transaction price' : label === 'Traded quantity' && !state.examMode ? `${value >= previous ? '+' : ''}${fmt(value - previous, 1)} from start` : delta(value, previous),
    '',
    zh
  );
  const policyStat = (label, value, note, formula, zh = '') => `<div class="policy-stat"><span class="breakdown-label"${zh ? ` title="${zh}"` : ''}>${label}</span><strong>${state.examMode ? (Math.abs(value) < 1e-7 ? 'None' : formula) : money(value)}</strong><span class="policy-note">${note}</span></div>`;
  const controlStat = (label, zh, value, note) => `<div class="policy-stat"><span class="breakdown-label">${label}<span class="label-zh">${zh}</span></span><strong>${value}</strong><span class="policy-note">${note}</span></div>`;
  const policyStats = control?.binding
    ? controlStat('Qd', '需求量', state.examMode ? 'Qd' : fmt(control.qd, 1), 'Quantity demanded at the control price · 管制價下的需求量') +
      controlStat('Qs', '供應量', state.examMode ? 'Qs' : fmt(control.qs, 1), 'Quantity supplied at the control price · 管制價下的供應量') +
      controlStat(isCeiling ? 'Shortage' : 'Surplus', isCeiling ? '短缺' : '盈餘', state.examMode ? (isCeiling ? 'Qd − Qs' : 'Qs − Qd') : fmt(controlGap, 1), 'At the controlled price · 管制價下的差額') +
      controlStat('Quantity traded', '成交量', state.examMode ? 'Qt' : fmt(control.qt, 1), 'The short side of the market · 較短的一邊')
    : state.policy === 'tax'
      ? policyStat('Consumer tax burden', model.buyerBurden, 'Price incidence on traded units', '(Pᵦ − P*)Q₁', '消費者稅負') + policyStat('Producer tax burden', model.sellerBurden, 'Price incidence on traded units', '(P* − Pₛ)Q₁', '生產者稅負') + policyStat('Government revenue', model.transfer, 'Consumer + producer tax burden', 't × Q₁', '政府稅收')
      : state.policy === 'subsidy'
        ? policyStat('Consumer subsidy share', model.buyerSubsidyShare, 'Share of government expenditure', '(P* − Pᵦ)Q₁', '消費者補貼份額') + policyStat('Producer subsidy share', model.sellerSubsidyShare, 'Share of government expenditure', '(Pₛ − P*)Q₁', '生產者補貼份額') + policyStat('Government cost', -model.transfer, 'Consumer + producer subsidy shares', 's × Q₁', '政府成本') + policyStat('Consumer surplus gain', model.buyerBenefit, 'Includes gains on additional units', model.buyerBenefit > 1e-7 ? 'Increases' : 'Unchanged', '消費者剩餘增加') + policyStat('Producer surplus gain', model.sellerBenefit, 'Includes gains on additional units', model.sellerBenefit > 1e-7 ? 'Increases' : 'Unchanged', '生產者剩餘增加')
        : '<p class="policy-empty">No tax or subsidy applied. 未加入稅或補貼。</p>';
  const surplusStat = (label, zh, value, previous, tone) => `<div class="surplus-stat ${tone}"><span class="breakdown-label">${label}<span class="label-zh">${zh}</span></span><strong>${state.examMode ? direction(value, previous) : money(value)}</strong><span class="delta">${delta(value, previous)}</span></div>`;
  const priceChange = model.buyerPrice - baseline.buyerPrice;
  const formula = state.policy === 'tax' ? 'TSS = CS + PS + tax revenue' : state.policy === 'subsidy' ? 'TSS = CS + PS − subsidy expenditure' : 'TSS = CS + PS';
  const elasticity = calculateArcElasticity(model);
  const elasticitySection = (elasticity.demand || elasticity.supply) && !state.examMode
    ? `<section class="elasticity-section"><h3>Arc elasticity <span class="label-zh">弧彈性</span></h3><div class="elasticity-values">${elasticity.demand ? `<div class="elasticity-stat"><span class="breakdown-label">Price elasticity of demand (Eᴅ)</span><strong>${elasticity.demand.value.toFixed(2)}</strong><span class="elasticity-note">${Math.abs(elasticity.demand.percentQ).toFixed(1)}% ÷ ${Math.abs(elasticity.demand.percentPd).toFixed(1)}%</span></div>` : ''}${elasticity.supply ? `<div class="elasticity-stat"><span class="breakdown-label">Price elasticity of supply (Eₛ)</span><strong>${elasticity.supply.value.toFixed(2)}</strong><span class="elasticity-note">${Math.abs(elasticity.supply.percentQ).toFixed(1)}% ÷ ${Math.abs(elasticity.supply.percentPs).toFixed(1)}%</span></div>` : ''}</div><p class="elasticity-formula">Arc elasticity = % change in Q ÷ % change in P, using average P and Q</p></section>`
    : '';
  const revenueSection = `<section class="elasticity-section"><h3>Total revenue <span class="label-zh">總收入</span></h3><div class="elasticity-values"><div class="elasticity-stat"><span class="breakdown-label">Total revenue (P × Q)</span><strong>${state.examMode ? direction(model.totalRevenue, baseline.baseTotalRevenue) : money(model.totalRevenue)}</strong><span class="elasticity-note">${state.examMode ? 'Compared with starting market' : `${moneyChange(model.totalRevenue - baseline.baseTotalRevenue)} from start`}</span></div></div><p class="elasticity-formula">Total revenue = price buyers pay × quantity traded. When demand is elastic, price cuts increase revenue. When inelastic, price rises increase revenue.</p></section>`;
  const incidenceSection = state.policy === 'tax' && model.q > 0
    ? `<section class="elasticity-section"><h3>Tax incidence insights <span class="label-zh">稅負洞察</span></h3><p style="font-size:13px;color:var(--text);line-height:1.5">The party with <b>less elastic</b> curve bears more tax burden. ${elasticity.demand && elasticity.supply ? `Here: demand Eᴅ=${elasticity.demand.value.toFixed(2)}, supply Eₛ=${elasticity.supply.value.toFixed(2)}. ${elasticity.demand.value < elasticity.supply.value ? 'Demand more inelastic → consumers bear larger share' : elasticity.supply.value < elasticity.demand.value ? 'Supply more inelastic → producers bear larger share' : 'Equal elasticity → equal burden split'}.` : 'Adjust curves to see how elasticity affects burden.'}</p></section>`
    : '';
  let sentence;
  if (control?.binding) {
    sentence = state.examMode
      ? `A binding ${isCeiling ? 'price ceiling' : 'price floor'} at ${isCeiling ? 'Pc' : 'Pf'}: ${isCeiling ? 'Qd > Qs, so a shortage appears' : 'Qs > Qd, so a surplus appears'}; only ${isCeiling ? 'Qs' : 'Qd'} is traded, so Qt = ${isCeiling ? 'Qs' : 'Qd'} and DWL appears.`
      : `A binding ${isCeiling ? 'price ceiling' : 'price floor'} at ${money(control.level, 2)}: Qd = ${fmt(control.qd, 1)}, Qs = ${fmt(control.qs, 1)}; ${isCeiling ? 'shortage' : 'surplus'} = ${fmt(controlGap, 1)}, so Qt = ${fmt(control.qt, 1)}.`;
  } else if (state.priceControl !== 'none') {
    sentence = 'The price control is not binding: the market stays at its free equilibrium.';
  } else if (model.q === 0) {
    sentence = 'This tax prevents trade. CS, PS and tax revenue are zero; all potential gains from trade are lost.';
  } else if (state.examMode) {
    sentence = `Compared with the starting market, the buyer price ${Math.abs(priceChange) < 1e-7 ? 'is unchanged' : priceChange > 0 ? 'rises' : 'falls'} and traded quantity ${Math.abs(model.q - baseline.q) < 1e-7 ? 'is unchanged' : model.q > baseline.q ? 'increases' : 'decreases'}.`;
  } else {
    sentence = `Buyers pay ${money(model.buyerPrice, 2)}; sellers receive ${money(model.sellerPrice, 2)}. ${fmt(model.q, 1)} units are traded.`;
  }
  return {
    sentence,
    grid: outcome('Buyer price', '買家價', model.buyerPrice, baseline.buyerPrice) + outcome('Seller price', '賣家價', model.sellerPrice, baseline.sellerPrice) + outcome('Traded quantity', '成交量', model.q, baseline.q),
    breakdown: `<section class="welfare-section"><h3>Surplus <span class="label-zh">剩餘</span></h3><div class="breakdown-values">${surplusStat('Consumer surplus', '消費者剩餘', model.cs, baseline.cs, 'consumer')}${surplusStat('Producer surplus', '生產者剩餘', model.ps, baseline.ps, 'producer')}</div>${metricCard('Total social surplus', state.examMode ? direction(model.totalSurplus, baseline.totalSurplus) : money(model.totalSurplus), delta(model.totalSurplus, baseline.totalSurplus), 'total', '總社會剩餘')}<p class="welfare-formula">${formula}</p>${metricCard('Deadweight loss', state.examMode ? amount(model.dwl) : money(model.dwl, 2), 'Compared with these curves without policy', 'loss', '無謂損失')}${control?.binding ? metricCard(isCeiling ? 'Shortage' : 'Surplus', state.examMode ? (isCeiling ? 'Qd − Qs' : 'Qs − Qd') : fmt(controlGap, 1), 'At the controlled price', 'loss', isCeiling ? '短缺' : '盈餘') : ''}</section>${revenueSection}${incidenceSection}${elasticitySection}<section class="policy-results"><h3>${control?.binding ? 'Price control <span class="label-zh">價格管制</span>' : state.policy === 'tax' ? 'Who pays the tax? <span class="label-zh">誰付稅？</span>' : state.policy === 'subsidy' ? 'Who benefits? <span class="label-zh">誰受惠？</span>' : 'Policy effect <span class="label-zh">政策效果</span>'}</h3><div class="policy-stats">${policyStats}</div>${control?.binding ? '<p class="result-note">Price-control quantities are read from the short side of the market.</p>' : state.policy === 'none' ? '' : '<p class="result-note">P* is the no-policy price for the selected curves. Incidence shares are not the full changes in surplus.</p>'}</section>`
  };
}


function refreshDynamic() {
  const model = getModel();
  const live = renderLiveMetrics(model);
  const afterChart = document.querySelector('.comparison-panel.after .market-chart');
  if (afterChart) afterChart.outerHTML = renderChart(model);
  else {
    const chart = document.querySelector('.chart-frame .market-chart');
    if (chart) chart.outerHTML = renderChart(model);
  }
  const setText = (selector, value) => { const node = document.querySelector(selector); if (node) node.textContent = value; };
  const setHtml = (selector, value) => { const node = document.querySelector(selector); if (node) node.innerHTML = value; };
  setText('.change-sentence', live.sentence);
  setHtml('.metrics-grid', live.grid);
  setHtml('.breakdown-row', live.breakdown);
  setHtml('.chart-legend', chartLegend(model));
  setText('.area-explanation', areaExplanation(model));
  setHtml('.shift-explanation', explainShifts(model));
  const d = model.demand;
  const s = model.supply;
  const shiftText = value => value === 0 ? 'Original' : `${Math.abs(value) < 10 ? 'Small' : 'Large'} shift`;
  const setValue = (id, value) => { const node = document.getElementById(id); if (node) node.textContent = value; };
  setValue('dElasticityValue', state.examMode ? '' : d.elasticity.toFixed(1));
  setValue('dShiftValue', state.examMode ? shiftText(d.shift) : `${d.shift > 0 ? '+' : ''}${d.shift}`);
  setValue('sElasticityValue', state.examMode ? '' : s.elasticity.toFixed(1));
  setValue('sShiftValue', state.examMode ? shiftText(s.shift) : `${s.shift > 0 ? '+' : ''}${s.shift}`);
  setValue('policyAmountValue', state.examMode ? (state.policyAmount === 0 ? 'None' : state.policyAmount < 15 ? 'Small' : 'Large') : money(state.policyAmount));
  setValue('priceControlLevelValue', state.priceControl === 'none' ? 'None' : state.examMode ? (state.priceControlLevel < model.pBase ? 'Below P*' : 'Above P*') : money(state.priceControlLevel));
  const demandSmall = document.querySelector(`[data-demand="${d.id}"] small`);
  if (demandSmall) demandSmall.textContent = `${d.elasticity.toFixed(1)}ε`;
  const supplySmall = document.querySelector(`[data-supply="${s.id}"] small`);
  if (supplySmall) supplySmall.textContent = `${s.elasticity.toFixed(1)}ε`;
  document.querySelectorAll('[data-demand], [data-supply]').forEach(button => {
    const kind = button.dataset.demand ? 'demand' : 'supply';
    button.setAttribute('aria-label', `${state.examMode ? button.firstChild.textContent : button.textContent}: select ${kind} curve`);
  });
  document.querySelectorAll('.range').forEach(input => {
    input.style.setProperty('--range-progress', `${100 * (Number(input.value) - Number(input.min)) / (Number(input.max) - Number(input.min))}%`);
    if (state.examMode) input.setAttribute('aria-valuetext', input.id.includes('Elasticity') ? `${Number(input.value) < 1 ? 'Less' : 'More'} responsive at the reference point` : input.id === 'policyAmount' ? document.querySelector('#policyAmountValue')?.textContent || '' : input.id === 'priceControlLevel' ? (state.priceControlLevel < model.pBase ? 'Below equilibrium' : 'Above equilibrium') : shiftText(Number(input.value)));
    else input.removeAttribute('aria-valuetext');
  });
  recordHistoryDebounced();
  refreshGuide();
}

function curveEditor(kind, curve, curves, activeId) {
  const isDemand = kind === 'demand';
  const key = isDemand ? 'd' : 's';
  const title = isDemand ? 'Demand' : 'Supply';
  const zh = isDemand ? '需求' : '供應';
  const symbol = isDemand ? 'D' : 'S';
  return `<section class="control-section ${kind}-section">
    <div class="section-title"><h3><span class="curve-symbol">${symbol}</span>${title} <span class="label-zh">${zh}</span></h3><span id="${key}ElasticityDescription" class="elasticity-description"></span></div>
    <div class="curve-list" role="group" aria-label="${title} curves">
      ${curves.map(item => `<span class="curve-choice"><button class="curve-pill ${item.id === activeId ? 'selected' : ''}" data-${kind}="${item.id}" aria-pressed="${item.id === activeId}" aria-label="Select ${kind} curve ${symbol}${item.id}">${symbol}${item.id}<small ${state.examMode ? 'hidden' : ''}>${item.elasticity.toFixed(1)}ε</small></button><button class="remove-curve" data-remove-kind="${kind}" data-remove-id="${item.id}" aria-label="Remove ${kind} curve ${symbol}${item.id}" title="${curves.length === 1 ? 'Keep at least one ' + kind + ' curve' : 'Remove ' + symbol + item.id}" ${curves.length === 1 ? 'disabled' : ''}>×</button></span>`).join('')}
      <button class="add-curve" id="add${title}" aria-label="Add ${kind} curve" title="Add ${kind} curve">+ Add <span class="label-zh">加</span></button>
    </div>
    <label class="field-label" for="${key}Elasticity" data-tooltip="elasticity">${state.examMode ? 'Responsiveness' : 'Elasticity at anchor'} <span class="label-zh">彈性</span> <output id="${key}ElasticityValue" aria-live="off">${state.examMode ? '' : curve.elasticity.toFixed(1)}</output></label>
    <input id="${key}Elasticity" aria-label="${title} ${state.examMode ? 'responsiveness' : 'elasticity at anchor'}" class="range ${kind}-range" type="range" min="0.2" max="2.4" step="0.1" value="${curve.elasticity}" />
    <div class="range-ends"><span>Less responsive</span><span>More responsive</span></div>
    <label class="field-label" for="${key}Shift" data-tooltip="${isDemand ? 'marginalBenefit' : 'marginalCost'}">Shift <span class="label-zh">移動</span> <output id="${key}ShiftValue" aria-live="off">${curve.shift}</output></label>
    <input id="${key}Shift" aria-label="${title} shift${state.examMode ? '' : ' in dollars'}" class="range ${kind}-range" type="range" min="-60" max="60" step="1" value="${curve.shift}" />
    <div class="range-ends"><span>${isDemand ? 'Less demand' : 'More supply'}</span><span>${isDemand ? 'More demand' : 'Less supply'}</span></div>
    <p class="equation" id="${key}Equation"></p>
  </section>`;
}

function renderPolicyControls(model) {
  const controlLabel = state.priceControl === 'none'
    ? 'None'
    : state.examMode
      ? (state.priceControlLevel < model.pBase ? 'Below P*' : 'Above P*')
      : money(state.priceControlLevel);
  return `<section class="control-section policy-section">
    <div class="section-title"><h3>Tax &amp; subsidy <span class="label-zh">稅與補貼</span></h3></div>
    <div class="segmented" role="group" aria-label="Policy type">
      ${['none', 'tax', 'subsidy'].map(key => `<button class="segment ${state.policy === key ? 'selected' : ''}" data-policy="${key}" aria-pressed="${state.policy === key}">${key === 'none' ? 'None' : key === 'tax' ? 'Tax' : 'Subsidy'}</button>`).join('')}
    </div>
    <label class="field-label" for="policyAmount" data-tooltip="taxIncidence">${state.policy === 'tax' ? 'Tax per unit' : state.policy === 'subsidy' ? 'Subsidy per unit' : 'Amount per unit'} <span class="label-zh">每單位</span> <output id="policyAmountValue" aria-live="off">${state.examMode ? (state.policyAmount === 0 ? 'None' : state.policyAmount < 15 ? 'Small' : 'Large') : money(state.policyAmount)}</output></label>
    <input id="policyAmount" class="range policy-range" type="range" min="0" max="30" step="1" value="${state.policyAmount}" ${state.policy === 'none' ? 'disabled' : ''} />
    <div class="range-ends"><span>${state.examMode ? 'None' : '$0'}</span><span>${state.examMode ? 'Larger' : '$30'}</span></div>
    <div class="price-control-block">
      <p class="field-label">Price control <span class="label-zh">價格管制</span></p>
      <div class="control-buttons" role="group" aria-label="Price control type">
        <button class="mini-btn ${state.priceControl === 'none' ? 'active' : ''}" data-price-control="none">None</button>
        <button class="mini-btn ${state.priceControl === 'ceiling' ? 'active' : ''}" data-price-control="ceiling">Ceiling</button>
        <button class="mini-btn ${state.priceControl === 'floor' ? 'active' : ''}" data-price-control="floor">Floor</button>
      </div>
      <label class="field-label" for="priceControlLevel">Level <span class="label-zh">水平</span> <output id="priceControlLevelValue" aria-live="off">${controlLabel}</output></label>
      <input id="priceControlLevel" class="range" type="range" min="0" max="160" step="1" value="${state.priceControlLevel}" ${state.priceControl === 'none' ? 'disabled' : ''} />
    </div>
  </section>`;
}

function renderAreaControls(model) {
  return `<section class="control-section area-section">
    <div class="section-title"><h3>View <span class="label-zh">顯示</span></h3></div>
    <div class="area-picker"><label for="areaView">Show area <span class="label-zh">區域</span></label><select id="areaView">${[['components', 'CS + PS'], ['cs', 'Consumer surplus (CS)'], ['ps', 'Producer surplus (PS)'], ['tss', 'Total social surplus (TSS)'], ['government', 'Tax / subsidy shares'], ['dwl', 'Deadweight loss (DWL)'], ['revenue', 'Total revenue (TR)']].map(([value, label]) => `<option value="${value}" ${state.areaView === value ? 'selected' : ''}>${label}</option>`).join('')}</select></div>
    <div class="area-picker"><label for="changeView">Show change <span class="label-zh">變動</span></label><select id="changeView">${[['none', 'No change shading'], ['cs', 'ΔCS (change in CS)'], ['ps', 'ΔPS (change in PS)'], ['tss', 'ΔTSS (change in TSS)'], ['revenue', 'ΔTR (change in TR)'], ['dwl', 'DWL (loss)']].map(([value, label]) => `<option value="${value}" ${state.changeView === value ? 'selected' : ''}>${label}</option>`).join('')}</select></div>
    <p class="area-explanation"></p>
  </section>`;
}


function guidanceContext(model) {
  return {
    topic: state.topic,
    examMode: state.examMode,
    areaView: state.areaView,
    policy: state.policy,
    policyAmount: state.policyAmount,
    demand: model.demand,
    supply: model.supply,
    model,
    baseline: state.baseline,
  };
}

function renderTopicRail() {
  return `<div class="rail-head"><p class="rail-kicker">Guided topics · 引導課題</p><h2 class="rail-title">Choose a lens <span class="label-zh">選一個角度</span></h2></div>
    <div class="topic-list" role="group" aria-label="Guided topics">
      ${TOPICS.map(topic => `<button class="topic-card ${state.topic === topic.key ? 'active' : ''}" data-topic="${topic.key}" aria-pressed="${state.topic === topic.key}"><span class="topic-glyph" aria-hidden="true">${topic.glyph}</span><span class="topic-copy"><span class="topic-zh">${topic.zh}</span><span class="topic-en">${topic.en}</span></span></button>`).join('')}
    </div>
    <div class="rail-foot"><p class="rail-note">Each topic loads a starting scenario. Move any slider and the question follows.<br><span>每個課題會載入一個起點；拉動任何滑桿，引導問題會跟住變。</span></p><button class="rail-reset" id="railReset" type="button">Reset to baseline · 重設</button></div>`;
}

function renderGuidePanel(guide) {
  return `<div class="guide-head"><div class="guide-avatar" aria-hidden="true">CY</div><div class="guide-head-copy"><p class="guide-kicker">Socratic guide · 引導</p><h2>Mr. C.Yiu</h2></div><button class="guide-close" id="guideCloseBtn" type="button" aria-label="Close guide">×</button></div>
    <div class="guide-topic"><span class="guide-topic-glyph" aria-hidden="true">${guide.glyph}</span><span>${guide.topicLabel.zh}</span><span class="guide-topic-en">${guide.topicLabel.en}</span></div>
    <p class="guide-status" id="guideStatus">${escapeHtml(guide.status.zh)}<br><span>${escapeHtml(guide.status.en)}</span></p>
    <section class="guide-question" aria-live="polite"><p class="guide-zh" id="guideQuestionZh">${escapeHtml(guide.prompt.zh)}</p><p class="guide-en" id="guideQuestionEn">${escapeHtml(guide.prompt.en)}</p></section>
    <div class="guide-hint" id="guideHint" ${state.guidanceStage === 'ask' ? 'hidden' : ''}><p class="guide-label">Hint · 提示</p><p class="guide-zh" id="guideHintZh">${escapeHtml(guide.hint.zh)}</p><p class="guide-en" id="guideHintEn">${escapeHtml(guide.hint.en)}</p></div>
    <div class="guide-explanation" id="guideExplanation" ${state.guidanceStage === 'explain' ? '' : 'hidden'}><p class="guide-label">Explanation · 解釋</p><p class="guide-zh" id="guideExplanationZh">${escapeHtml(guide.explanation.zh)}</p><p class="guide-en" id="guideExplanationEn">${escapeHtml(guide.explanation.en)}</p></div>
    <div class="guide-actions"><button class="helper-chip" id="guideHintBtn" aria-pressed="${state.guidanceStage === 'hint'}">Hint · 提示</button><button class="helper-chip" id="guideExplainBtn" aria-pressed="${state.guidanceStage === 'explain'}">Explain · 解釋</button><button class="helper-chip ghost" id="guideResetBtn">New question · 新問題</button></div>
    <label class="guide-answer-label" for="guideAnswer">Your reasoning · 你嘅想法</label>
    <textarea id="guideAnswer" class="guide-answer" rows="2" placeholder="寫低你嘅下一步… / Write your next step…">${escapeHtml(state.guideAnswer)}</textarea>
    <button class="guide-check" id="guideCheckBtn">Check my reasoning · 檢查思路</button>
    <p class="guide-footnote">One question at a time. Move the diagram, then answer.<br><span>每次只問一條；拉動圖表，再作答。</span></p>`;
}

function refreshGuide() {
  const model = getModel();
  const guide = getGuidance(guidanceContext(model));
  const set = (id, value) => { const node = document.getElementById(id); if (node) node.textContent = value; };
  set('guideQuestionZh', guide.prompt.zh);
  set('guideQuestionEn', guide.prompt.en);
  set('guideHintZh', guide.hint.zh);
  set('guideHintEn', guide.hint.en);
  set('guideExplanationZh', guide.explanation.zh);
  set('guideExplanationEn', guide.explanation.en);
  const status = document.getElementById('guideStatus');
  if (status) status.innerHTML = `${escapeHtml(guide.status.zh)}<br><span>${escapeHtml(guide.status.en)}</span>`;
  const hint = document.getElementById('guideHint');
  if (hint) hint.hidden = state.guidanceStage === 'ask';
  const explanation = document.getElementById('guideExplanation');
  if (explanation) explanation.hidden = state.guidanceStage !== 'explain';
  const hintBtn = document.getElementById('guideHintBtn');
  if (hintBtn) hintBtn.setAttribute('aria-pressed', String(state.guidanceStage === 'hint'));
  const explainBtn = document.getElementById('guideExplainBtn');
  if (explainBtn) explainBtn.setAttribute('aria-pressed', String(state.guidanceStage === 'explain'));
}

function syncGuideMode() {
  const panel = document.querySelector('#guidePanel');
  const toggle = document.querySelector('#guideToggle');
  const backdrop = document.querySelector('#guideBackdrop');
  if (!panel || !toggle || !backdrop) return;
  const mobile = window.matchMedia('(max-width: 899px)').matches;
  if (mobile) {
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    toggle.hidden = false;
    toggle.setAttribute('aria-expanded', String(panel.classList.contains('open')));
    if (!panel.classList.contains('open')) {
      panel.inert = true;
      panel.setAttribute('aria-hidden', 'true');
    }
  } else {
    panel.classList.remove('open');
    panel.inert = false;
    panel.removeAttribute('aria-hidden');
    panel.setAttribute('role', 'complementary');
    panel.removeAttribute('aria-modal');
    toggle.hidden = true;
    backdrop.hidden = true;
  }
}

function setGuideOpen(open) {
  const panel = document.querySelector('#guidePanel');
  const toggle = document.querySelector('#guideToggle');
  const backdrop = document.querySelector('#guideBackdrop');
  if (!panel || !toggle || !backdrop) return;
  if (!window.matchMedia('(max-width: 899px)').matches) return;
  panel.classList.toggle('open', open);
  backdrop.hidden = !open;
  backdrop.classList.toggle('open', open);
  toggle.setAttribute('aria-expanded', String(open));
  if (open) {
    panel.inert = false;
    panel.removeAttribute('aria-hidden');
    document.querySelector('#guideCloseBtn')?.focus();
  } else {
    panel.inert = true;
    panel.setAttribute('aria-hidden', 'true');
  }
}

function loadTopic(key) {
  const preset = topicPreset(key);
  state.topic = key;
  state.demands = [{ id: 1, elasticity: preset.demandElasticity, shift: preset.demandShift }];
  state.supplies = [{ id: 1, elasticity: preset.supplyElasticity, shift: preset.supplyShift }];
  state.activeDemand = 1;
  state.activeSupply = 1;
  state.nextDemandId = 2;
  state.nextSupplyId = 2;
  state.policy = preset.policy;
  state.policyAmount = preset.policyAmount;
  state.priceControl = preset.priceControl;
  state.priceControlLevel = preset.priceControlLevel;
  state.areaView = preset.areaView;
  state.changeView = preset.changeView;
  state.showSurplus = true;
  state.showGrid = true;
  state.highlightedPoint = null;
  state.guidanceStage = 'ask';
  state.guideAnswer = '';
  state.baseline = calculateMarket(
    { id: 1, elasticity: preset.demandElasticity, shift: 0 },
    { id: 1, elasticity: preset.supplyElasticity, shift: 0 }
  );
  render();
}

function currentShareURL() {
  const demand = state.demands.find(item => item.id === state.activeDemand) || state.demands[0];
  const supply = state.supplies.find(item => item.id === state.activeSupply) || state.supplies[0];
  const params = new URLSearchParams({
    de: demand.elasticity, ds: demand.shift, se: supply.elasticity, ss: supply.shift,
    p: state.policy, pa: state.policyAmount, pc: state.priceControl, pcl: state.priceControlLevel,
    area: state.areaView, topic: state.topic, mode: state.examMode ? 'exam' : 'numeric',
  });
  return `${window.location.origin}${window.location.pathname}?${params.toString()}`;
}

async function copyShareLink() {
  const url = currentShareURL();
  try {
    await navigator.clipboard.writeText(url);
    return true;
  } catch (_) {
    const textarea = document.createElement('textarea');
    textarea.value = url;
    textarea.style.position = 'absolute';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const success = document.execCommand('copy');
    document.body.removeChild(textarea);
    return success;
  }
}

function applySharedState() {
  const params = new URLSearchParams(window.location.search);
  if (!params.has('de') && !params.has('topic') && !params.has('pc')) return;
  const de = Number(params.get('de'));
  const ds = Number(params.get('ds'));
  const se = Number(params.get('se'));
  const ss = Number(params.get('ss'));
  if (params.has('de')) state.demands = [{ id: 1, elasticity: Number.isFinite(de) ? de : initialDemand.elasticity, shift: Number.isFinite(ds) ? ds : 0 }];
  if (params.has('se')) state.supplies = [{ id: 1, elasticity: Number.isFinite(se) ? se : initialSupply.elasticity, shift: Number.isFinite(ss) ? ss : 0 }];
  state.activeDemand = state.demands[0].id;
  state.activeSupply = state.supplies[0].id;
  const policy = params.get('p');
  if (policy === 'tax' || policy === 'subsidy') {
    state.policy = policy;
    state.policyAmount = Number(params.get('pa')) || 12;
  }
  const control = params.get('pc');
  if (control === 'ceiling' || control === 'floor') {
    state.priceControl = control;
    state.priceControlLevel = Number(params.get('pcl')) || (control === 'ceiling' ? 60 : 90);
    state.policy = 'none';
    state.policyAmount = 0;
  }
  const area = params.get('area');
  if (area) state.areaView = area;
  const topic = params.get('topic');
  if (TOPICS.some(item => item.key === topic)) state.topic = topic;
  const mode = params.get('mode');
  if (mode === 'exam') state.examMode = true;
  else if (mode === 'numeric') state.examMode = false;
  const baseDemand = { ...state.demands[0], shift: 0 };
  const baseSupply = { ...state.supplies[0], shift: 0 };
  state.baseline = calculateMarket(baseDemand, baseSupply);
  state.guidanceStage = 'ask';
  state.guideAnswer = '';
}


function render() {
  const focus = document.activeElement;
  const focusSelector = focus?.id ? `#${focus.id}` : focus?.dataset.topic ? `[data-topic="${focus.dataset.topic}"]` : focus?.dataset.policy ? `[data-policy="${focus.dataset.policy}"]` : focus?.dataset.priceControl ? `[data-price-control="${focus.dataset.priceControl}"]` : focus?.dataset.demand ? `[data-demand="${focus.dataset.demand}"]` : focus?.dataset.supply ? `[data-supply="${focus.dataset.supply}"]` : null;
  const methodOpen = document.querySelector('.method-note')?.open;
  const model = getModel();
  const live = renderLiveMetrics(model);
  const guide = getGuidance(guidanceContext(model));
  document.querySelector('#app').innerHTML = `
    <div class="app-shell ${state.examMode ? 'exam-mode' : ''}">
      <header class="topbar">
        <a class="brand" href="#top" aria-label="Market Motion home"><span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span><span class="brand-copy"><span class="brand-name">Market Motion</span><span class="brand-sub">HKDSE Econ Studio · 經濟互動工作室</span></span></a>
        <div class="topbar-center"><div class="mode-picker" role="group" aria-label="Diagram mode"><button id="examMode" aria-pressed="${state.examMode}" title="考試圖">Exam diagram</button><button id="numericMode" aria-pressed="${!state.examMode}" title="數值模型">Numerical model</button></div><p class="mode-help">${state.examMode ? 'Symbolic prices and quantities · 符號練習' : 'Illustrative values · 數值練習'}</p></div>
        <div class="topbar-actions"><button class="ghost-button history-button" id="undoBtn" title="Undo · 復原" ${canUndo() ? '' : 'disabled'}>↶ Undo</button><button class="ghost-button history-button" id="redoBtn" title="Redo · 重做" ${canRedo() ? '' : 'disabled'}>↷ Redo</button><button class="ghost-button" id="shareButton" title="複製分享連結">Share · 分享</button><button class="ghost-button" id="exportDiagram" aria-label="Export diagram as PNG">Export PNG</button><button class="reset-button" id="resetButton">Reset market</button></div>
      </header>
      <main id="top" class="workspace">
        <div class="studio-grid">
          <aside class="topic-rail" aria-label="Guided topics">${renderTopicRail()}</aside>
          <section class="main-stage" aria-labelledby="diagram-heading">
            <div class="stage-intro"><p class="eyebrow">HKDSE Economics · 經濟科</p><h1>Demand &amp; supply <span class="h1-zh">需求與供應</span></h1><p class="lede">Move the curves, apply a policy, and let Mr. C.Yiu guide the reasoning. 拉動曲線、加入政策，再同 Mr. C.Yiu 一步步拆解。</p></div>
            <div class="stage-toolbar"><h2 id="diagram-heading">Market equilibrium <span class="heading-zh">市場均衡</span></h2><div class="toolbar-actions"><button class="tool-toggle ${state.comparisonMode ? 'on' : ''}" id="comparisonToggle" aria-pressed="${state.comparisonMode}"><span class="check-mark" aria-hidden="true"></span>Compare · 比較</button><button class="tool-toggle ${state.showSurplus ? 'on' : ''}" id="toggleSurplus" aria-pressed="${state.showSurplus}"><span class="check-mark" aria-hidden="true"></span>Surplus areas</button><button class="tool-toggle ${state.showGrid ? 'on' : ''}" id="toggleGrid" aria-label="Toggle chart grid" aria-pressed="${state.showGrid}"><span class="check-mark" aria-hidden="true"></span>Grid</button><button class="tool-toggle ${state.showSidePanel ? 'on' : ''}" id="toggleSidePanel" aria-pressed="${state.showSidePanel}"><span class="check-mark" aria-hidden="true"></span>Side reference</button></div></div>
            ${state.comparisonMode && state.snapshotState ? renderComparisonView(model) : `<div class="chart-frame">${renderChart(model)}</div>`}
            ${state.showSidePanel ? `<div class="side-reference-panel">${renderSidePanel(model)}</div>` : ''}
            <div class="diagram-meta"><div class="chart-legend" aria-label="Diagram legend">${chartLegend(model)}</div><p class="diagram-tip">Click any equilibrium point to highlight its P and Q coordinates. 點擊均衡點可標示 P 同 Q。</p></div>
            <p class="change-sentence" role="status" aria-live="polite">${live.sentence}</p>
            <div class="shift-explanation"></div>
            <div class="diagram-notes"><p><b>E₀</b> Starting market</p><p><b>E*</b> Efficient equilibrium</p><p><b>MB</b> Marginal benefit (D)</p><p><b>MC</b> Marginal cost (S)</p></div>
            <section class="control-deck" aria-label="Simulation controls"><div class="control-grid">${curveEditor('demand', model.demand, state.demands, state.activeDemand)}${curveEditor('supply', model.supply, state.supplies, state.activeSupply)}${renderPolicyControls(model)}${renderAreaControls(model)}</div></section>
            <section class="results-panel" aria-labelledby="results-heading"><div class="results-heading"><h3 id="results-heading">Market outcome <span class="label-zh">市場結果</span></h3><p>Changes from the starting market · 同起點比較</p></div><div class="metrics-grid">${live.grid}</div><div class="breakdown-row">${live.breakdown}</div></section>
            <div class="quick-actions" aria-label="Quick actions"><button class="quick-action-btn" id="imposeTax">+ Impose tax · 加稅</button><button class="quick-action-btn" id="removeTax">− Remove tax · 移除稅</button><button class="quick-action-btn" id="imposeSubsidy">+ Impose subsidy · 加補貼</button><button class="quick-action-btn" id="removeSubsidy">− Remove subsidy · 移除補貼</button><button class="quick-action-btn" id="priceFloor">Set price floor · 價格下限</button><button class="quick-action-btn" id="priceCeiling">Set price ceiling · 價格上限</button><button class="quick-action-btn" id="removePrice">Remove price control · 移除管制</button><button class="quick-action-btn" id="reduceCost">↓ Reduce production cost · 降低成本</button><button class="quick-action-btn" id="increaseDemand">↑ Increase demand · 需求增加</button><button class="quick-action-btn" id="resetToBaseline">↺ Reset to baseline · 重設</button></div>
            <div class="scenario-builder"><h4>Common exam scenarios <span class="label-zh">常見考試情境</span></h4><div class="scenario-options"><button class="quick-action-btn" id="scenarioTaxAndCost">Tax + reduced cost</button><button class="quick-action-btn" id="scenarioSubsidyDemand">Subsidy + demand increase</button><button class="quick-action-btn" id="scenarioFloorSurplus">Price floor (surplus)</button><button class="quick-action-btn" id="scenarioCeilingShortage">Price ceiling (shortage)</button></div></div>
            <details class="method-note" ${methodOpen ? 'open' : ''}><summary>Model &amp; assumptions · 模型與假設</summary><div class="method-content"><section><h3>Reading the diagram</h3><p>The selected demand and supply curves determine the outcome. Other curves stay visible for comparison; they are not added together. Use × beside a curve to remove it. At least one demand and one supply curve are retained.</p><p>D represents willingness to pay (marginal benefit). Original S represents marginal cost, with a zero floor. CS is below D and above the buyer price. PS is above original S and below the seller price; it is not profit after fixed cost.</p><p>P* and Q* refer to the no-policy outcome of the selected curves; P₀ and Q₀ refer to the starting market. A binding price ceiling is below P*; a binding floor is above P*.</p></section><section><h3>HKDSE scope and assumptions</h3><p>HKDSE requires arc elasticity (the average price and quantity method), not point elasticity. The responsiveness control rotates a curve around a common reference point; it is not an arc-elasticity calculation. Slope alone does not measure elasticity, and elasticity varies along a straight-line demand curve.</p><p>TSS = CS + PS + tax revenue − subsidy expenditure. Policy shares use price changes times traded quantity; gains or losses in CS/PS also include changes on units entering or leaving the market. Under a subsidy CS and PS overlap, so their combined coloured footprint is not TSS.</p><p>Assumptions: price-taking competition, a homogeneous good, efficient allocation of traded units, and no externalities. This covers selected demand/supply and efficiency topics, not the whole syllabus.</p><p>Sources: EDB <a href="https://www.edb.gov.hk/attachment/en/curriculum-development/kla/pshe/1.Econ_supplementary_doc_Eng_20151130_clean.pdf" target="_blank" rel="noreferrer">2015 supplementary document (2026/2027 exams)</a>, pp. 15–21; <a href="https://www.edb.gov.hk/attachment/en/curriculum-development/kla/pshe/Econ_supplementary_doc_Eng_with_updates_in_2025.pdf" target="_blank" rel="noreferrer">2025 update (2028 onwards)</a>, pp. 15–21. Independent study tool; not an official EDB/HKEAA product.</p></section></div></details>
            <footer class="studio-credit"><picture><source srcset="/signature-light.svg" media="(prefers-color-scheme: dark)"><img src="/signature.svg" alt="Casper Ong signature" width="112" height="34"></picture><span>Independent HKDSE Economics study tool · 獨立溫習工具</span></footer>
          </section>
          <aside class="guide-panel" id="guidePanel" aria-label="Mr. C.Yiu Socratic guide">${renderGuidePanel(guide)}</aside>
        </div>
        <button class="guide-toggle" id="guideToggle" type="button" aria-controls="guidePanel" aria-expanded="false"><span class="guide-toggle-avatar" aria-hidden="true">CY</span> Mr. C.Yiu · Guide <span class="guide-toggle-zh">引導</span></button>
        <div class="guide-backdrop" id="guideBackdrop" hidden></div>
      </main>
    </div>`;
  bindEvents();
  refreshDynamic();
  syncGuideMode();
  initMobileCollapsibles();
  if (!suppressHistory) recordHistory();
  updateHistoryButtons();
  if (focusSelector) document.querySelector(focusSelector)?.focus({ preventScroll: true });
}

function renderSidePanel(model) {
  const panelValue = value => state.examMode ? 'Relative' : money(value);
  const baseline = state.baseline;
  const regions = welfareRegions(model);
  const baseRegions = welfareRegions(baseline);

  const miniSvg = (polygons, fill, label) => {
    if (!polygons.length && !polygons[0]) return '';
    const allPolys = Array.isArray(polygons[0][0]) ? polygons : [polygons];
    const paths = allPolys.map(poly => {
      const points = poly.map(([q, p]) => `${q*2},${200-p*2}`).join(' ');
      return `<polygon points="${points}" fill="${fill}" opacity="0.7" stroke="#000" stroke-width="0.5"/>`;
    }).join('');
    return `<div class="side-item"><svg width="120" height="80" viewBox="0 0 200 200">${paths}</svg><span>${label}</span></div>`;
  };

  let content = '<h4>Visual reference</h4><div class="side-items">';
  if (state.changeView === 'cs') {
    const changeRegions = calculateChangeRegions(model, baseline);
    content += miniSvg(changeRegions.csGain, '#4ade80', `CS gain: ${panelValue(Math.max(0, model.cs - baseline.cs))}`);
    content += miniSvg(changeRegions.csLoss, '#ef4444', `CS loss: ${panelValue(Math.max(0, baseline.cs - model.cs))}`);
  } else if (state.changeView === 'ps') {
    const changeRegions = calculateChangeRegions(model, baseline);
    content += miniSvg(changeRegions.psGain, '#4ade80', `PS gain: ${panelValue(Math.max(0, model.ps - baseline.ps))}`);
    content += miniSvg(changeRegions.psLoss, '#ef4444', `PS loss: ${panelValue(Math.max(0, baseline.ps - model.ps))}`);
  } else if (state.changeView === 'revenue') {
    const changeRegions = calculateChangeRegions(model, baseline);
    content += miniSvg(changeRegions.trGain, '#4ade80', `TR gain: ${panelValue(Math.max(0, model.totalRevenue - baseline.baseTotalRevenue))}`);
    content += miniSvg(changeRegions.trLoss, '#ef4444', `TR loss: ${panelValue(Math.max(0, baseline.baseTotalRevenue - model.totalRevenue))}`);
  } else if (state.areaView === 'cs') {
    content += miniSvg(regions.cs, 'var(--demand-wash)', `CS: ${panelValue(model.cs)}`);
  } else if (state.areaView === 'ps') {
    content += miniSvg(regions.ps, 'var(--supply-wash)', `PS: ${panelValue(model.ps)}`);
  }
  content += '</div>';
  return content;
}


function bindEvents() {
  document.querySelector('#examMode')?.addEventListener('click', () => { state.examMode = true; state.guidanceStage = 'ask'; render(); });
  document.querySelector('#numericMode')?.addEventListener('click', () => { state.examMode = false; state.guidanceStage = 'ask'; render(); });
  document.querySelector('#areaView')?.addEventListener('change', event => { state.areaView = event.target.value; refreshDynamic(); });
  document.querySelector('#changeView')?.addEventListener('change', event => { state.changeView = event.target.value; refreshDynamic(); });
  document.querySelectorAll('[data-remove-kind]').forEach(button => button.addEventListener('click', () => {
    const kind = button.dataset.removeKind;
    const key = kind === 'demand' ? 'demands' : 'supplies';
    const active = kind === 'demand' ? 'activeDemand' : 'activeSupply';
    if (state[key].length <= 1) return;
    const id = Number(button.dataset.removeId);
    const index = state[key].findIndex(curve => curve.id === id);
    state[key] = state[key].filter(curve => curve.id !== id);
    if (state[active] === id) state[active] = state[key][Math.min(index, state[key].length - 1)].id;
    render();
    document.querySelector(`[data-${kind}="${state[active]}"]`)?.focus({ preventScroll: true });
  }));
  document.querySelector('#dElasticity')?.addEventListener('input', event => { getModel().demand.elasticity = Number(event.target.value); refreshDynamic(); });
  document.querySelector('#dShift')?.addEventListener('input', event => { getModel().demand.shift = Number(event.target.value); refreshDynamic(); });
  document.querySelector('#sElasticity')?.addEventListener('input', event => { getModel().supply.elasticity = Number(event.target.value); refreshDynamic(); });
  document.querySelector('#sShift')?.addEventListener('input', event => { getModel().supply.shift = Number(event.target.value); refreshDynamic(); });
  document.querySelector('#policyAmount')?.addEventListener('input', event => { state.policyAmount = Number(event.target.value); refreshDynamic(); });
  document.querySelector('#priceControlLevel')?.addEventListener('input', event => { state.priceControlLevel = Number(event.target.value); refreshDynamic(); });
  document.querySelectorAll('[data-policy]').forEach(button => button.addEventListener('click', () => {
    const policy = button.dataset.policy;
    state.policy = policy;
    if (policy === 'none') state.policyAmount = 0;
    else if (state.policyAmount <= 0) state.policyAmount = policy === 'tax' ? 10 : 8;
    if (policy !== 'none') state.priceControl = 'none';
    state.topic = policy === 'tax' ? 'tax' : policy === 'subsidy' ? 'subsidy' : 'overview';
    state.guidanceStage = 'ask';
    state.guideAnswer = '';
    render();
  }));
  document.querySelectorAll('[data-price-control]').forEach(button => button.addEventListener('click', () => {
    const type = button.dataset.priceControl;
    state.priceControl = type;
    state.policy = 'none';
    state.policyAmount = 0;
    if (type === 'ceiling') state.priceControlLevel = Math.min(state.priceControlLevel, Math.max(0, state.baseline.buyerPrice - 12));
    if (type === 'floor') state.priceControlLevel = Math.max(state.priceControlLevel, state.baseline.buyerPrice + 12);
    state.topic = type === 'none' ? 'overview' : 'price-control';
    state.guidanceStage = 'ask';
    state.guideAnswer = '';
    render();
  }));
  document.querySelectorAll('[data-demand]').forEach(button => button.addEventListener('click', () => { state.activeDemand = Number(button.dataset.demand); render(); }));
  document.querySelectorAll('[data-supply]').forEach(button => button.addEventListener('click', () => { state.activeSupply = Number(button.dataset.supply); render(); }));
  document.querySelector('#addDemand')?.addEventListener('click', () => { const previous = getModel().demand; const next = { ...previous, id: state.nextDemandId++, shift: clamp(previous.shift + 8, -60, 60) }; state.demands.push(next); state.activeDemand = next.id; render(); });
  document.querySelector('#addSupply')?.addEventListener('click', () => { const previous = getModel().supply; const next = { ...previous, id: state.nextSupplyId++, shift: clamp(previous.shift - 8, -60, 60) }; state.supplies.push(next); state.activeSupply = next.id; render(); });
  document.querySelector('#toggleSurplus')?.addEventListener('click', () => { state.showSurplus = !state.showSurplus; render(); });
  document.querySelector('#toggleGrid')?.addEventListener('click', () => { state.showGrid = !state.showGrid; render(); });
  document.querySelector('#toggleSidePanel')?.addEventListener('click', () => { state.showSidePanel = !state.showSidePanel; render(); });
  document.querySelector('#comparisonToggle')?.addEventListener('click', toggleComparisonMode);
  document.querySelector('#undoBtn')?.addEventListener('click', undo);
  document.querySelector('#redoBtn')?.addEventListener('click', redo);
  document.querySelector('#resetButton')?.addEventListener('click', resetState);
  document.querySelector('#exportDiagram')?.addEventListener('click', exportDiagram);
  document.querySelector('#shareButton')?.addEventListener('click', async () => {
    const success = await copyShareLink();
    const button = document.querySelector('#shareButton');
    if (button) { const old = button.textContent; button.textContent = success ? 'Copied! · 已複製' : 'Copy failed · 複製失敗'; setTimeout(() => { button.textContent = old; }, 2000); }
  });
  document.querySelectorAll('.eq-marker').forEach(marker => marker.addEventListener('click', () => {
    const q = Number(marker.dataset.q);
    const p = Number(marker.dataset.p);
    if (state.highlightedPoint && Math.abs(state.highlightedPoint.q - q) < 1e-7 && Math.abs(state.highlightedPoint.p - p) < 1e-7) state.highlightedPoint = null;
    else state.highlightedPoint = { q, p };
    refreshDynamic();
  }));
  document.querySelector('#imposeTax')?.addEventListener('click', () => { state.policy = 'tax'; state.policyAmount = 10; state.priceControl = 'none'; state.topic = 'tax'; state.guidanceStage = 'ask'; render(); });
  document.querySelector('#removeTax')?.addEventListener('click', () => { if (state.policy === 'tax') { state.policy = 'none'; state.policyAmount = 0; } if (state.topic === 'tax') state.topic = 'overview'; state.guidanceStage = 'ask'; render(); });
  document.querySelector('#imposeSubsidy')?.addEventListener('click', () => { state.policy = 'subsidy'; state.policyAmount = 8; state.priceControl = 'none'; state.topic = 'subsidy'; state.guidanceStage = 'ask'; render(); });
  document.querySelector('#removeSubsidy')?.addEventListener('click', () => { if (state.policy === 'subsidy') { state.policy = 'none'; state.policyAmount = 0; } if (state.topic === 'subsidy') state.topic = 'overview'; state.guidanceStage = 'ask'; render(); });
  document.querySelector('#priceFloor')?.addEventListener('click', () => { state.priceControl = 'floor'; state.policy = 'none'; state.policyAmount = 0; state.priceControlLevel = Math.max(state.priceControlLevel, state.baseline.buyerPrice + 12); state.topic = 'price-control'; state.guidanceStage = 'ask'; render(); });
  document.querySelector('#priceCeiling')?.addEventListener('click', () => { state.priceControl = 'ceiling'; state.policy = 'none'; state.policyAmount = 0; state.priceControlLevel = Math.min(state.priceControlLevel || state.baseline.buyerPrice - 12, state.baseline.buyerPrice - 12); state.topic = 'price-control'; state.guidanceStage = 'ask'; render(); });
  document.querySelector('#removePrice')?.addEventListener('click', () => { state.priceControl = 'none'; if (state.topic === 'price-control') state.topic = 'overview'; state.guidanceStage = 'ask'; render(); });
  document.querySelector('#reduceCost')?.addEventListener('click', () => { const supply = getModel().supply; supply.shift = Math.max(-60, supply.shift - 10); if (state.topic === 'overview') state.topic = 'supply'; state.guidanceStage = 'ask'; render(); });
  document.querySelector('#increaseDemand')?.addEventListener('click', () => { const demand = getModel().demand; demand.shift = Math.min(60, demand.shift + 10); if (state.topic === 'overview') state.topic = 'demand'; state.guidanceStage = 'ask'; render(); });
  document.querySelector('#resetToBaseline')?.addEventListener('click', resetState);
  document.querySelector('#scenarioTaxAndCost')?.addEventListener('click', () => {
    const originalSupply = state.supplies[0];
    if (state.supplies.length === 1) {
      const reducedCostSupply = { ...originalSupply, id: state.nextSupplyId++, shift: -15 };
      state.supplies.push(reducedCostSupply);
      state.activeSupply = reducedCostSupply.id;
    } else if (state.supplies.length >= 2) {
      state.supplies[1].shift = -15;
      state.activeSupply = state.supplies[1].id;
    }
    state.policy = 'tax';
    state.policyAmount = 12;
    state.changeView = 'dwl';
    state.priceControl = 'none';
    state.topic = 'tax';
    state.guidanceStage = 'ask';
    render();
  });
  document.querySelector('#scenarioSubsidyDemand')?.addEventListener('click', () => { state.policy = 'subsidy'; state.policyAmount = 10; const demand = getModel().demand; demand.shift = 12; state.changeView = 'tss'; state.priceControl = 'none'; state.topic = 'subsidy'; state.guidanceStage = 'ask'; render(); });
  document.querySelector('#scenarioFloorSurplus')?.addEventListener('click', () => { state.priceControl = 'floor'; state.priceControlLevel = 85; state.policy = 'none'; state.policyAmount = 0; state.changeView = 'dwl'; state.topic = 'price-control'; state.guidanceStage = 'ask'; render(); });
  document.querySelector('#scenarioCeilingShortage')?.addEventListener('click', () => { state.priceControl = 'ceiling'; state.priceControlLevel = 55; state.policy = 'none'; state.policyAmount = 0; state.changeView = 'dwl'; state.topic = 'price-control'; state.guidanceStage = 'ask'; render(); });
  document.querySelectorAll('[data-topic]').forEach(button => button.addEventListener('click', () => loadTopic(button.dataset.topic)));
  document.querySelector('#railReset')?.addEventListener('click', resetState);
  document.querySelector('#guideHintBtn')?.addEventListener('click', () => { state.guidanceStage = 'hint'; refreshGuide(); });
  document.querySelector('#guideExplainBtn')?.addEventListener('click', () => { state.guidanceStage = 'explain'; refreshGuide(); });
  document.querySelector('#guideResetBtn')?.addEventListener('click', () => { state.guidanceStage = 'ask'; state.guideAnswer = ''; const answer = document.querySelector('#guideAnswer'); if (answer) answer.value = ''; refreshGuide(); });
  document.querySelector('#guideAnswer')?.addEventListener('input', event => { state.guideAnswer = event.target.value; });
  document.querySelector('#guideCheckBtn')?.addEventListener('click', () => {
    if (!state.guideAnswer.trim()) { state.guidanceStage = 'hint'; document.querySelector('#guideAnswer')?.focus(); refreshGuide(); return; }
    state.guidanceStage = 'explain';
    refreshGuide();
  });
  document.querySelector('#guideToggle')?.addEventListener('click', () => setGuideOpen(true));
  document.querySelector('#guideCloseBtn')?.addEventListener('click', () => { setGuideOpen(false); document.querySelector('#guideToggle')?.focus(); });
  document.querySelector('#guideBackdrop')?.addEventListener('click', () => setGuideOpen(false));
  const guidePanel = document.querySelector('#guidePanel');
  guidePanel?.addEventListener('keydown', event => {
    if (event.key === 'Escape') { setGuideOpen(false); document.querySelector('#guideToggle')?.focus(); return; }
    if (event.key !== 'Tab' || !guidePanel.classList.contains('open')) return;
    const focusables = [...guidePanel.querySelectorAll('button, textarea, select, input, [href]')].filter(el => !el.disabled && el.offsetParent !== null);
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });
}

async function exportDiagram() {
  const svg = document.querySelector('.comparison-panel.after .market-chart') || document.querySelector('.market-chart');
  if (!svg) return;
  const rootStyle = getComputedStyle(document.documentElement);
  const token = name => rootStyle.getPropertyValue(name).trim();
  const viewBox = svg.viewBox?.baseVal;
  const width = viewBox && viewBox.width ? viewBox.width : 900;
  const height = viewBox && viewBox.height ? viewBox.height : 650;
  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  const footer = 28;
  canvas.height = Math.round((height + footer) * scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  ctx.fillStyle = token('--surface') || '#fffdf9';
  ctx.fillRect(0, 0, width, height + footer);

  const clone = svg.cloneNode(true);
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));
  const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');
  style.textContent = `
    .plot-bg{fill:${token('--surface')}}
    .grid-line{stroke:${token('--line')};stroke-width:.8}
    .axis-line{stroke:${token('--muted')};stroke-width:1}
    .axis-tick{fill:${token('--muted')};font-family:${token('--mono')};font-size:12px}
    .axis-title{fill:${token('--ink')};font-size:13px;font-weight:600}
    .curve{fill:none;stroke-width:3.5;stroke-linecap:round}
    .curve.demand{stroke:${token('--demand')}}
    .curve.supply{stroke:${token('--supply')}}
    .curve:not(.active){opacity:.22;stroke-width:2.5;stroke-dasharray:9 7}
    .curve-label{font-size:14px;font-weight:600}
    .demand-label{fill:${token('--demand')}}
    .supply-label{fill:${token('--supply')}}
    .cs-area{fill:${token('--demand-wash')}}
    .ps-area{fill:${token('--supply-wash')}}
    .dwl-area{fill:${token('--loss-wash')};stroke:${token('--loss')};stroke-width:.8}
    .transfer-area{fill:${token('--amber-soft')}}
    .buyer-incidence-area{fill:${token('--demand-wash')}}
    .seller-incidence-area{fill:${token('--supply-wash')}}
    .tss-area{fill:${token('--demand-wash')};stroke:${token('--demand')};stroke-width:.7}
    .negative-tss-area{fill:${token('--loss-wash')}}
    .eq-guide{stroke:${token('--muted')};stroke-width:1;stroke-dasharray:4 5}
    .highlight-guide{stroke:${token('--focus')};stroke-width:2}
    .reference-guide{stroke:${token('--muted')};stroke-opacity:.55;stroke-width:.8;stroke-dasharray:2 6}
    .eq-dot{fill:${token('--ink')};stroke:${token('--surface')};stroke-width:2}
    .base-dot{fill:${token('--surface')};stroke:${token('--muted')};stroke-width:1.5}
    .eq-label,.base-label{fill:${token('--ink')};font-size:13px;font-weight:600}
    .base-label{fill:${token('--muted')}}
    .price-label{font-size:10.5px;fill:${token('--muted')}}
    .buyer-label{fill:${token('--demand')}}
    .seller-label{fill:${token('--supply')}}
    .seller-dot{fill:${token('--supply')};stroke:${token('--surface')};stroke-width:2}
    .policy-line,.policy-cap{stroke:${token('--loss')};stroke-width:1.5}
    .policy-label{fill:${token('--ink')};font-size:12px;stroke:${token('--surface')};stroke-width:4px;paint-order:stroke}
    .policy-supply-curve{fill:none;stroke:${token('--supply')};stroke-width:2;stroke-dasharray:8 4}
    .area-label{fill:${token('--ink')};font-size:13px;font-weight:600;stroke:${token('--surface')};stroke-width:3px;paint-order:stroke}
    .symbol-tick{fill:${token('--ink')};font-family:${token('--mono')};font-size:13px}
    .cs-hatch-line{stroke:${token('--demand')};stroke-width:1;opacity:.5}
    .ps-hatch-line{stroke:${token('--supply')};stroke-width:1;opacity:.5}
    .price-control-line{stroke:${token('--amber')};stroke-width:2;stroke-dasharray:7 4}
    .control-gap-area{fill:${token('--amber')};opacity:.16}
    .control-guide{stroke:${token('--amber')};stroke-width:1.2;stroke-dasharray:3 5;opacity:.8}
    .control-label,.control-axis-label,.control-gap-label{fill:${token('--amber-ink')};font-family:${token('--mono')};font-size:11px;font-weight:600}
    .control-gap-label{font-weight:700}
  `;
  clone.insertBefore(style, clone.firstChild);
  const svgData = new XMLSerializer().serializeToString(clone);
  const img = new Image();
  const url = URL.createObjectURL(new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' }));
  img.onload = () => {
    ctx.drawImage(img, 0, 0, width, height);
    ctx.strokeStyle = token('--line') || '#e2dbcf';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(0, height + 0.5);
    ctx.lineTo(width, height + 0.5);
    ctx.stroke();
    ctx.font = '11px "IBM Plex Sans", sans-serif';
    ctx.fillStyle = token('--muted') || '#556274';
    ctx.textAlign = 'right';
    ctx.globalAlpha = 0.55;
    ctx.fillText('Market Motion · HKDSE Econ Studio', width - 14, height + 18);
    ctx.globalAlpha = 1;
    URL.revokeObjectURL(url);
    canvas.toBlob(blob => {
      if (!blob) return;
      const link = document.createElement('a');
      link.download = `market-diagram-${Date.now()}.png`;
      const downloadUrl = URL.createObjectURL(blob);
      link.href = downloadUrl;
      link.click();
      setTimeout(() => URL.revokeObjectURL(downloadUrl), 2000);
    }, 'image/png');
  };
  img.onerror = () => URL.revokeObjectURL(url);
  img.src = url;
}

function resetState() {
  state.demands = [{ ...initialDemand }];
  state.supplies = [{ ...initialSupply }];
  state.activeDemand = 1;
  state.activeSupply = 1;
  state.policy = 'none';
  state.policyAmount = 0;
  state.priceControl = 'none';
  state.priceControlLevel = 72;
  state.showSurplus = true;
  state.showGrid = true;
  state.nextDemandId = 2;
  state.nextSupplyId = 2;
  state.areaView = 'components';
  state.changeView = 'none';
  state.topic = 'overview';
  state.guidanceStage = 'ask';
  state.guideAnswer = '';
  state.highlightedPoint = null;
  state.baseline = calculateMarket(initialDemand, initialSupply);
  render();
}

initTooltips();
applySharedState();
resetHistory();
render();
window.addEventListener('resize', () => { syncGuideMode(); initMobileCollapsibles(); });
document.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key === 'z' && !event.shiftKey) { event.preventDefault(); undo(); }
  if ((event.ctrlKey || event.metaKey) && (event.key === 'y' || (event.key === 'z' && event.shiftKey))) { event.preventDefault(); redo(); }
});
