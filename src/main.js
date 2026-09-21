import './styles.css';
import { initialDemand, initialSupply, calculateMarket, curveParameters, welfareRegions } from './economics.js';

const state = {
  demands: [{ ...initialDemand }],
  supplies: [{ ...initialSupply }],
  activeDemand: 1,
  activeSupply: 1,
  policy: 'none',
  policyAmount: 0,
  showSurplus: true,
  showGrid: true,
  examMode: true,
  areaView: 'components',
  nextDemandId: 2,
  nextSupplyId: 2,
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
  const width = 800, height = 540;
  const pad = { left: 98, right: 40, top: 40, bottom: 85 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const maxP = Math.ceil(Math.max(160, model.da * 1.1, model.sellerPrice * 1.3) / 40) * 40;
  const maxQ = Math.ceil(Math.max(100, model.q * 1.25, model.qBase * 1.2) / 20) * 20;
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
    const labelQ = Math.min(maxQ * .86, (a - maxP * .09) / b);
    curves.push(`<path d="${linePath(a, -b, x, y, maxQ)}" class="curve demand ${d.id === state.activeDemand ? 'active' : ''}"/><text x="${x(labelQ)}" y="${y(a-b*labelQ)-10}" class="curve-label demand-label">D${d.id}</text>`);
  });
  const supplyPath = (a,b,offset=0) => {
    const zero = Math.max(0,-a/b);
    return `M ${x(0)} ${y(Math.max(0,a)+offset)} L ${x(Math.min(zero,maxQ))} ${y(Math.max(0,a)+offset)} L ${x(maxQ)} ${y(Math.max(0,a+b*maxQ)+offset)}`;
  };
  state.supplies.forEach(s => {
    const { slope: b, intercept: a } = curveParameters(s, 'supply');
    const labelQ = Math.min(maxQ*.86,(maxP*.88-a)/b);
    curves.push(`<path d="${supplyPath(a,b)}" class="curve supply ${s.id === state.activeSupply ? 'active' : ''}"/><text x="${x(labelQ)}" y="${y(a+b*labelQ)-10}" class="curve-label supply-label">S${s.id}</text>`);
  });
  if (policyActive) {
    const labelQ = Math.min(maxQ*.72,(maxP*.84-model.sa-model.wedge)/model.sb);
    curves.push(`<path d="${supplyPath(model.sa,model.sb,model.wedge)}" class="policy-supply-curve"/><text x="${x(labelQ)}" y="${y(Math.max(0,model.sa+model.sb*labelQ)+model.wedge)-12}" class="curve-label policy-label">S${model.supply.id} ${subsidised ? '− s' : '+ t'}</text>`);
  }
  // Combine only genuinely coincident markers. Policy efficiency uses the
  // current curves, whereas E₀ remains the original starting market.
  const markers = [{q: state.baseline.q, p: state.baseline.buyerPrice, names:['E₀'], current:false}];
  const addMarker = (q,p,name,current=false) => {
    const existing = markers.find(m => Math.abs(m.q-q)<1e-7 && Math.abs(m.p-p)<1e-7);
    if (existing) { existing.names.push(name); existing.current ||= current; }
    else markers.push({q,p,names:[name],current});
  };
  if (policyActive) addMarker(model.qBase,model.pBase,'E*');
  if (model.q>0) addMarker(model.q,model.buyerPrice,'E₁',true);
  const markerMarkup = markers.map(m => `<circle cx="${x(m.q)}" cy="${y(m.p)}" r="${m.current?6:4}" class="${m.current?'eq-dot':'base-dot'}"/><text x="${x(m.q)+(m.current?10:-12)}" y="${y(m.p)+(m.current && subsidised?23:-14)}" text-anchor="${m.current?'start':'end'}" class="eq-label">${m.names.join(' = ')}</text>`).join('');
  let guides = '';
  if(state.examMode) {
    for(const marker of markers.filter(m=>!m.current)) guides+=`<path d="M ${pad.left} ${y(marker.p)} H ${x(marker.q)} V ${bottom}" class="reference-guide" fill="none"/>`;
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
  if (policyActive) { group(prices,model.pBase,'P*'); group(quantities,model.qBase,'Q*'); }
  if (model.q>0) {
    group(prices,model.buyerPrice,policyActive?'Pᵦ':'P₁');
    if (policyActive) group(prices,model.sellerPrice,'Pₛ');
    group(quantities,model.q,'Q₁');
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
    policyMark=`<line x1="${x(model.q)+16}" x2="${x(model.q)+16}" y1="${y(model.buyerPrice)}" y2="${y(model.sellerPrice)}" class="policy-line"/><circle cx="${x(model.q)}" cy="${y(model.sellerPrice)}" r="4" class="seller-dot"/><text x="${x(model.q)+26}" y="${(y(model.buyerPrice)+y(model.sellerPrice))/2+5}" class="policy-label">${state.examMode ? (subsidised?'s':'t') : money(Math.abs(model.wedge))}</text>`;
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
    ${grid}${vgrid}<g clip-path="url(#plot-clip)">${areas}${curves.join('')}${areaLabels}</g>${guides}${markerMarkup}${policyMark}
    <line x1="${pad.left}" x2="${pad.left}" y1="${pad.top}" y2="${bottom}" class="axis-line"/><line x1="${pad.left}" x2="${width-pad.right}" y1="${bottom}" y2="${bottom}" class="axis-line"/>
    <text x="${pad.left}" y="${pad.top-16}" class="axis-title">${state.examMode?'Price':'Price ($)'}</text><text x="${width-pad.right}" y="${height-12}" text-anchor="end" class="axis-title">Quantity</text>
  </svg>`;
}

function areaExplanation(model) {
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
    components: model.wedge < 0
      ? 'CS and PS overlap under a subsidy. Blue and brown hatching show both regions; the overlap is not an extra social gain. View TSS to subtract government expenditure.'
      : model.wedge > 0
        ? 'Blue is CS; brown is PS; the middle rectangle is tax revenue. Together they form TSS. The yellow region is DWL.'
        : 'Blue is CS and brown is PS. Together they form TSS. There is no deadweight loss without a policy distortion.',
  };
  return views[state.areaView];
}

function chartLegend(model) {
  const item=(style,label)=>`<span><i class="legend-square ${style}"></i>${label}</span>`;
  if (state.areaView==='cs') return item('cs-square','Consumer surplus');
  if (state.areaView==='ps') return item('ps-square','Producer surplus');
  if (state.areaView==='tss') return item('tss-square','Positive social surplus')+item('dwl-square',model.wedge<0?'Negative surplus / DWL':'DWL (excluded)');
  if (state.areaView==='government') return item('cs-square','Consumer share')+item('ps-square','Producer share');
  if (state.areaView==='dwl') return item('dwl-square','Deadweight loss');
  return item('cs-square','Consumer surplus')+item('ps-square','Producer surplus')+(model.wedge>0?item('transfer-square','Tax revenue'):'')+item('dwl-square','Deadweight loss');
}


function metricCard(label, value, detail, tone = '') {
  return `<div class="metric-card ${tone}"><span class="metric-label">${label}</span><strong>${value}</strong><span class="metric-detail">${detail}</span></div>`;
}

function renderLiveMetrics(model) {
  const baseline = state.baseline;
  const direction = (value, previous) => Math.abs(value-previous)<1e-7 ? 'Unchanged' : value>previous ? 'Increases' : 'Decreases';
  const amount = value => state.examMode ? (Math.abs(value)<1e-7?'None':'Positive') : money(value);
  const delta = (value,previous) => state.examMode ? 'Compared with the starting market' : `${moneyChange(value-previous)} from start`;
  const outcome = (label,value,previous,digits=2) => metricCard(label,
    model.q===0 && label.includes('price') ? 'No trade' : state.examMode ? direction(value,previous) : label==='Traded quantity'?fmt(value,1):money(value,digits),
    model.q===0 && label.includes('price') ? 'No transaction price' : label==='Traded quantity' && !state.examMode ? `${value>=previous?'+':''}${fmt(value-previous,1)} from start`:delta(value,previous));
  const policyStat = (label,value,note,formula) => `<div class="policy-stat"><span class="breakdown-label">${label}</span><strong>${state.examMode?(Math.abs(value)<1e-7?'None':formula):money(value)}</strong><span class="policy-note">${note}</span></div>`;
  const policyStats = state.policy === 'tax'
    ? policyStat('Consumer tax burden',model.buyerBurden,'Price incidence on traded units','(Pᵦ − P*)Q₁') + policyStat('Producer tax burden',model.sellerBurden,'Price incidence on traded units','(P* − Pₛ)Q₁') + policyStat('Government revenue',model.transfer,'Consumer + producer tax burden','t × Q₁')
    : state.policy === 'subsidy'
      ? policyStat('Consumer subsidy share',model.buyerSubsidyShare,'Share of government expenditure','(P* − Pᵦ)Q₁') + policyStat('Producer subsidy share',model.sellerSubsidyShare,'Share of government expenditure','(Pₛ − P*)Q₁') + policyStat('Government cost',-model.transfer,'Consumer + producer subsidy shares','s × Q₁') + policyStat('Consumer surplus gain',model.buyerBenefit,'Includes gains on additional units',model.buyerBenefit>1e-7?'Increases':'Unchanged') + policyStat('Producer surplus gain',model.sellerBenefit,'Includes gains on additional units',model.sellerBenefit>1e-7?'Increases':'Unchanged')
      : '<p class="policy-empty">No tax or subsidy applied.</p>';
  const surplusStat = (label,value,previous,tone) => `<div class="surplus-stat ${tone}"><span class="breakdown-label">${label}</span><strong>${state.examMode?direction(value,previous):money(value)}</strong><span class="delta">${delta(value,previous)}</span></div>`;
  const priceChange=model.buyerPrice-baseline.buyerPrice;
  const formula = state.policy==='tax'?'TSS = CS + PS + tax revenue':state.policy==='subsidy'?'TSS = CS + PS − subsidy expenditure':'TSS = CS + PS';
  return {
    sentence: model.q===0
      ? 'This tax prevents trade. CS, PS and tax revenue are zero; all potential gains from trade are lost.'
      : state.examMode
        ? `Compared with the starting market, the buyer price ${Math.abs(priceChange)<1e-7?'is unchanged':priceChange>0?'rises':'falls'} and traded quantity ${Math.abs(model.q-baseline.q)<1e-7?'is unchanged':model.q>baseline.q?'increases':'decreases'}.`
        : `Buyers pay ${money(model.buyerPrice,2)}; sellers receive ${money(model.sellerPrice,2)}. ${fmt(model.q,1)} units are traded.`,
    grid: outcome('Buyer price',model.buyerPrice,baseline.buyerPrice)+outcome('Seller price',model.sellerPrice,baseline.sellerPrice)+outcome('Traded quantity',model.q,baseline.q),
    breakdown: `<section class="welfare-section"><h3>Surplus</h3><div class="breakdown-values">${surplusStat('Consumer surplus',model.cs,baseline.cs,'consumer')}${surplusStat('Producer surplus',model.ps,baseline.ps,'producer')}</div>${metricCard('Total social surplus',state.examMode?direction(model.totalSurplus,baseline.totalSurplus):money(model.totalSurplus),delta(model.totalSurplus,baseline.totalSurplus),'total')}<p class="welfare-formula">${formula}</p>${metricCard('Deadweight loss',state.examMode?amount(model.dwl):money(model.dwl,2),'Compared with these curves without policy','loss')}</section><section class="policy-results"><h3>${state.policy==='tax'?'Who pays the tax?':state.policy==='subsidy'?'Who benefits?':'Policy effect'}</h3><div class="policy-stats">${policyStats}</div>${state.policy==='none'?'':'<p class="result-note">P* is the no-policy price for the selected curves. Incidence shares are not the full changes in surplus.</p>'}</section>`
  };
}

function refreshDynamic() {
  const model = getModel();
  const live = renderLiveMetrics(model);
  document.querySelector('.chart-frame .market-chart').outerHTML = renderChart(model);
  document.querySelector('.change-sentence').textContent = live.sentence;
  document.querySelector('.metrics-grid').innerHTML = live.grid;
  document.querySelector('.breakdown-row').innerHTML = live.breakdown;
  document.querySelector('.chart-legend').innerHTML = chartLegend(model);
  document.querySelector('.area-explanation').textContent = areaExplanation(model);
  const { demand: d, supply: s } = model;
  const shiftText = value => value===0?'Original':`${Math.abs(value)<10?'Small':'Large'} shift`;
  document.querySelector('#dElasticityValue').textContent = state.examMode ? '' : d.elasticity.toFixed(1);
  document.querySelector('#dShiftValue').textContent = state.examMode ? shiftText(d.shift) : `${d.shift > 0 ? '+' : ''}${d.shift}`;
  document.querySelector('#sElasticityValue').textContent = state.examMode ? '' : s.elasticity.toFixed(1);
  document.querySelector('#sShiftValue').textContent = state.examMode ? shiftText(s.shift) : `${s.shift > 0 ? '+' : ''}${s.shift}`;
  document.querySelector('#policyAmountValue').textContent = state.examMode ? (state.policyAmount===0?'None':state.policyAmount<15?'Small':'Large') : money(state.policyAmount);
  document.querySelector(`[data-demand="${d.id}"] small`).textContent = `${d.elasticity.toFixed(1)}ε`;
  document.querySelector(`[data-supply="${s.id}"] small`).textContent = `${s.elasticity.toFixed(1)}ε`;
  document.querySelectorAll('[data-demand], [data-supply]').forEach(button => {
    const kind = button.dataset.demand ? 'demand' : 'supply';
    button.setAttribute('aria-label', `${state.examMode?button.firstChild.textContent:button.textContent}: select ${kind} curve`);
  });
  document.querySelectorAll('.range').forEach(input => {
    input.style.setProperty('--range-progress', `${100 * (Number(input.value) - Number(input.min)) / (Number(input.max) - Number(input.min))}%`);
    if (state.examMode) input.setAttribute('aria-valuetext', input.id.includes('Elasticity') ? `${Number(input.value)<1?'Less':'More'} responsive at the reference point` : input.id==='policyAmount' ? document.querySelector('#policyAmountValue').textContent : shiftText(Number(input.value)));
    else input.removeAttribute('aria-valuetext');
  });
  const describeElasticity = value => value === 1 ? 'Unit elastic' : value < 1 ? 'Inelastic' : 'Elastic';
  document.querySelector('#dElasticityDescription').textContent = state.examMode ? '' : `${describeElasticity(d.elasticity)} at anchor`;
  document.querySelector('#sElasticityDescription').textContent = state.examMode ? '' : `${describeElasticity(s.elasticity)} at anchor`;
  document.querySelector('#dEquation').textContent = state.examMode ? 'D = marginal benefit (MB)' : `P = ${fmt(model.da, 2)} − ${fmt(model.db, 2)}Q`;
  document.querySelector('#sEquation').textContent = state.examMode ? 'S = marginal cost (MC)' : `P = max(0, ${fmt(model.sa, 2)} + ${fmt(model.sb, 2)}Q)`;
}

function curveEditor(kind, curve, curves, activeId) {
  const isDemand = kind === 'demand';
  const key = isDemand ? 'd' : 's';
  const title = isDemand ? 'Demand' : 'Supply';
  const symbol = isDemand ? 'D' : 'S';
  return `<section class="control-section ${kind}-section">
    <div class="section-title"><h3><span class="curve-symbol">${symbol}</span>${title}</h3><span id="${key}ElasticityDescription" class="elasticity-description"></span></div>
    <div class="curve-list" role="group" aria-label="${title} curves">
      ${curves.map(item => `<span class="curve-choice"><button class="curve-pill ${item.id === activeId ? 'selected' : ''}" data-${kind}="${item.id}" aria-pressed="${item.id === activeId}" aria-label="Select ${kind} curve ${symbol}${item.id}">${symbol}${item.id}<small ${state.examMode?'hidden':''}>${item.elasticity.toFixed(1)}ε</small></button><button class="remove-curve" data-remove-kind="${kind}" data-remove-id="${item.id}" aria-label="Remove ${kind} curve ${symbol}${item.id}" title="${curves.length===1?'Keep at least one '+kind+' curve':'Remove '+symbol+item.id}" ${curves.length===1?'disabled':''}>×</button></span>`).join('')}
      <button class="add-curve" id="add${title}" aria-label="Add ${kind} curve" title="Add ${kind} curve">+ Add</button>
    </div>
    <label class="field-label" for="${key}Elasticity">${state.examMode?'Responsiveness':'Elasticity at anchor'} <output id="${key}ElasticityValue" aria-live="off">${state.examMode?'':curve.elasticity.toFixed(1)}</output></label>
    <input id="${key}Elasticity" aria-label="${title} ${state.examMode?'responsiveness':'elasticity at anchor'}" class="range ${kind}-range" type="range" min="0.2" max="2.4" step="0.1" value="${curve.elasticity}" />
    <div class="range-ends"><span>Less responsive</span><span>More responsive</span></div>
    <label class="field-label" for="${key}Shift">Shift <output id="${key}ShiftValue" aria-live="off">${curve.shift}</output></label>
    <input id="${key}Shift" aria-label="${title} shift${state.examMode?'':' in dollars'}" class="range ${kind}-range" type="range" min="-20" max="20" step="1" value="${curve.shift}" />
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
    <div class="app-shell ${state.examMode?'exam-mode':''}">
      <header class="topbar">
        <a class="brand" href="#top" aria-label="Market Motion home"><span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span><span>market motion</span></a>
        <button class="reset-button" id="resetButton">Reset market</button>
      </header>
      <main id="top" class="workspace">
        <div class="page-heading"><h1>Demand &amp; supply</h1><p>Explore market changes and welfare for HKDSE Economics.</p><div class="mode-picker" role="group" aria-label="Diagram mode"><button id="examMode" aria-pressed="${state.examMode}">Exam diagram</button><button id="numericMode" aria-pressed="${!state.examMode}">Numerical model</button></div><p class="mode-help">${state.examMode?'Symbolic prices and quantities. Focus on shifts, areas, and economic reasoning.':'Illustrative values, not market data. Numerical work is also part of HKDSE.'}</p></div>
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
              <div class="range-ends"><span>${state.examMode?'None':'$0'}</span><span>${state.examMode?'Larger':'$30'}</span></div>
            </section>
          </aside>
          <section class="main-stage" aria-labelledby="diagram-heading">
            <div class="stage-toolbar"><h2 id="diagram-heading">Market equilibrium</h2><div class="toolbar-actions"><button class="tool-toggle ${state.showSurplus ? 'on' : ''}" id="toggleSurplus" aria-pressed="${state.showSurplus}"><span class="check-mark" aria-hidden="true"></span>Surplus areas</button><button class="tool-toggle ${state.showGrid ? 'on' : ''}" id="toggleGrid" aria-label="Toggle chart grid" aria-pressed="${state.showGrid}"><span class="check-mark" aria-hidden="true"></span>Grid</button></div></div>
            <div class="chart-frame">${renderChart(model)}</div>
            <div class="area-picker"><label for="areaView">Show area</label><select id="areaView">${[['components','CS + PS'],['cs','Consumer surplus (CS)'],['ps','Producer surplus (PS)'],['tss','Total social surplus (TSS)'],['government','Tax / subsidy shares'],['dwl','Deadweight loss (DWL)']].map(([value,label])=>`<option value="${value}" ${state.areaView===value?'selected':''}>${label}</option>`).join('')}</select></div>
            <div class="chart-legend" aria-label="Diagram legend"><span><i class="legend-square cs-square"></i>Consumer surplus</span><span><i class="legend-square ps-square"></i>Producer surplus</span><span><i class="legend-square dwl-square"></i>Deadweight loss</span></div>
            <p class="change-sentence" role="status" aria-live="polite">${live.sentence}</p>
            <p class="area-explanation"></p>
            <div class="diagram-notes"><p><b>E₀</b> Starting market ${state.examMode?'':'<span>$72 / 50 units</span>'}</p><p><b>E₁</b> Current outcome</p><p><b>E*</b> Current curves without policy</p></div>
            <p class="curve-help">Add a curve to compare scenarios. Select its label to use it in the calculation.</p>
          </section>
          <aside class="results" aria-labelledby="results-heading">
            <div class="results-heading"><h2 id="results-heading">Market outcome</h2><p>Changes from the starting market</p></div>
            <div class="metrics-grid">${live.grid}</div>
            <div class="breakdown-row">${live.breakdown}</div>
          </aside>
        </div>
        <details class="method-note" ${methodOpen ? 'open' : ''}><summary>Model &amp; assumptions</summary>
          <div class="method-content"><section><h3>Reading the diagram</h3><p>The selected demand and supply curves determine the outcome. Other curves stay visible for comparison; they are not added together. Use × beside a curve to remove it. At least one demand and one supply curve are retained.</p><p>D represents willingness to pay (marginal benefit). Original S represents marginal cost, with a zero floor. CS is below D and above the buyer price. PS is above original S and below the seller price; it is not profit after fixed cost.</p><p>S + t and S − s illustrate a tax or subsidy applied to producers. The original S still measures resource cost. P* and Q* refer to the no-policy outcome of the selected curves; P₀ and Q₀ refer to the starting market.</p></section>
          <section><h3>HKDSE scope and assumptions</h3><p>HKDSE requires arc elasticity (the average price and quantity method), not point elasticity. The responsiveness control rotates a curve around a common reference point; it is not an arc-elasticity calculation. Slope alone does not measure elasticity, and elasticity varies along a straight-line demand curve.</p><p>TSS = CS + PS + tax revenue − subsidy expenditure. Policy shares use price changes times traded quantity; gains or losses in CS/PS also include changes on units entering or leaving the market. Under a subsidy CS and PS overlap, so their combined coloured footprint is not TSS.</p><p>Assumptions: price-taking competition, a homogeneous good, efficient allocation of traded units, and no externalities. Taxes or subsidies can correct externalities in other models; this tool does not model those cases. This covers selected demand/supply and efficiency topics, not the whole syllabus.</p><p>Sources: EDB <a href="https://www.edb.gov.hk/attachment/en/curriculum-development/kla/pshe/1.Econ_supplementary_doc_Eng_20151130_clean.pdf" target="_blank" rel="noreferrer">2015 supplementary document (2026/2027 exams)</a>, pp. 15–21; <a href="https://www.edb.gov.hk/attachment/en/curriculum-development/kla/pshe/Econ_supplementary_doc_Eng_with_updates_in_2025.pdf" target="_blank" rel="noreferrer">2025 update (2028 onwards)</a>, pp. 15–21. Independent study tool; not an official EDB/HKEAA product.</p></section></div>
        </details>
      </main>
    </div>`;
  bindEvents();
  refreshDynamic();
  if (focusSelector) document.querySelector(focusSelector)?.focus({ preventScroll: true });
}

function bindEvents() {
  document.querySelector('#examMode').addEventListener('click',()=>{state.examMode=true;render();});
  document.querySelector('#numericMode').addEventListener('click',()=>{state.examMode=false;render();});
  document.querySelector('#areaView').addEventListener('change',event=>{state.areaView=event.target.value;refreshDynamic();});
  document.querySelectorAll('[data-remove-kind]').forEach(button=>button.addEventListener('click',()=>{
    const kind=button.dataset.removeKind;
    const key=kind==='demand'?'demands':'supplies';
    const active=kind==='demand'?'activeDemand':'activeSupply';
    if(state[key].length<=1)return;
    const id=Number(button.dataset.removeId);
    const index=state[key].findIndex(curve=>curve.id===id);
    state[key]=state[key].filter(curve=>curve.id!==id);
    if(state[active]===id)state[active]=state[key][Math.min(index,state[key].length-1)].id;
    render();
    document.querySelector(`[data-${kind}="${state[active]}"]`).focus({preventScroll:true});
  }));
  document.querySelector('#dElasticity').addEventListener('input', event => { getModel().demand.elasticity = Number(event.target.value); refreshDynamic(); });
  document.querySelector('#dShift').addEventListener('input', event => { getModel().demand.shift = Number(event.target.value); refreshDynamic(); });
  document.querySelector('#sElasticity').addEventListener('input', event => { getModel().supply.elasticity = Number(event.target.value); refreshDynamic(); });
  document.querySelector('#sShift').addEventListener('input', event => { getModel().supply.shift = Number(event.target.value); refreshDynamic(); });
  document.querySelector('#policyAmount').addEventListener('input', event => { state.policyAmount = Number(event.target.value); refreshDynamic(); });
  document.querySelectorAll('[data-policy]').forEach(button => button.addEventListener('click', () => { state.policy = button.dataset.policy; if (state.policy === 'none') state.policyAmount = 0; render(); }));
  document.querySelectorAll('[data-demand]').forEach(button => button.addEventListener('click', () => { state.activeDemand = Number(button.dataset.demand); render(); }));
  document.querySelectorAll('[data-supply]').forEach(button => button.addEventListener('click', () => { state.activeSupply = Number(button.dataset.supply); render(); }));
  document.querySelector('#addDemand').addEventListener('click', () => { const previous = getModel().demand; const next = { ...previous, id: state.nextDemandId++, shift: clamp(previous.shift + 8, -20, 20) }; state.demands.push(next); state.activeDemand = next.id; render(); });
  document.querySelector('#addSupply').addEventListener('click', () => { const previous = getModel().supply; const next = { ...previous, id: state.nextSupplyId++, shift: clamp(previous.shift - 8, -20, 20) }; state.supplies.push(next); state.activeSupply = next.id; render(); });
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
  state.nextDemandId = 2;
  state.nextSupplyId = 2;
  state.areaView = 'components';
  render();
}

render();
