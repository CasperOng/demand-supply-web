import './styles.css';
import { initialDemand, initialSupply, calculateMarket, curveParameters, welfareRegions } from './economics.js';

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
  const width = 900, height = 650;
  const pad = { left: 120, right: 80, top: 80, bottom: 110 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const maxP = Math.ceil(Math.max(160, model.da * 1.15, model.sellerPrice * 1.35) / 40) * 40;
  const maxQ = Math.ceil(Math.max(100, model.q * 1.3, model.qBase * 1.25) / 20) * 20;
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
  if (policyActive) addMarker(model.qBase,model.pBase,'E* (MB=MC)');
  if (model.q>0) addMarker(model.q,model.buyerPrice,'E₁',true);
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
    ${grid}${vgrid}<g clip-path="url(#plot-clip)">${areas}${curves.join('')}${areaLabels}</g>${guides}${markerMarkup}${policyMark}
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
  if (state.areaView==='cs') return item('cs-square','Consumer surplus');
  if (state.areaView==='ps') return item('ps-square','Producer surplus');
  if (state.areaView==='tss') return item('tss-square','Positive social surplus')+item('dwl-square',model.wedge<0?'Negative surplus / DWL':'DWL (excluded)');
  if (state.areaView==='government') return item('cs-square','Consumer share')+item('ps-square','Producer share');
  if (state.areaView==='dwl') return item('dwl-square','Deadweight loss');
  if (state.areaView==='revenue') return `<span><i class="legend-square" style="background:none;border:2px dashed var(--focus)"></i>Total revenue (TR)</span>`;
  return item('cs-square','Consumer surplus')+item('ps-square','Producer surplus')+(model.wedge>0?item('transfer-square','Tax revenue'):'')+item('dwl-square','Deadweight loss');
}


function metricCard(label, value, detail, tone = '') {
  return `<div class="metric-card ${tone}"><span class="metric-label">${label}</span><strong>${value}</strong><span class="metric-detail">${detail}</span></div>`;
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
  const elasticity = calculateArcElasticity(model);
  const elasticitySection = (elasticity.demand || elasticity.supply) && !state.examMode
    ? `<section class="elasticity-section"><h3>Arc elasticity (HKDSE 2028+)</h3><div class="elasticity-values">${elasticity.demand ? `<div class="elasticity-stat"><span class="breakdown-label">Price elasticity of demand (Eᴅ)</span><strong>${elasticity.demand.value.toFixed(2)}</strong><span class="elasticity-note">${Math.abs(elasticity.demand.percentQ).toFixed(1)}% ÷ ${Math.abs(elasticity.demand.percentPd).toFixed(1)}%</span></div>` : ''}${elasticity.supply ? `<div class="elasticity-stat"><span class="breakdown-label">Price elasticity of supply (Eₛ)</span><strong>${elasticity.supply.value.toFixed(2)}</strong><span class="elasticity-note">${Math.abs(elasticity.supply.percentQ).toFixed(1)}% ÷ ${Math.abs(elasticity.supply.percentPs).toFixed(1)}%</span></div>` : ''}</div><p class="elasticity-formula">Arc elasticity = % change in Q ÷ % change in P, using average P and Q</p></section>`
    : '';
  const revenueSection = `<section class="elasticity-section"><h3>Total revenue</h3><div class="elasticity-values"><div class="elasticity-stat"><span class="breakdown-label">Total revenue (P × Q)</span><strong>${state.examMode?direction(model.totalRevenue,baseline.baseTotalRevenue):money(model.totalRevenue)}</strong><span class="elasticity-note">${state.examMode?'Compared with starting market':`${moneyChange(model.totalRevenue-baseline.baseTotalRevenue)} from start`}</span></div></div><p class="elasticity-formula">Total revenue = price buyers pay × quantity traded. When demand is elastic, price cuts increase revenue. When inelastic, price rises increase revenue.</p></section>`;
  const incidenceSection = state.policy === 'tax' && model.q > 0
    ? `<section class="elasticity-section"><h3>Tax incidence insights</h3><p style="font-size:13px;color:var(--text);line-height:1.5">The party with <b>less elastic</b> curve bears more tax burden. ${elasticity.demand && elasticity.supply ? `Here: demand Eᴅ=${elasticity.demand.value.toFixed(2)}, supply Eₛ=${elasticity.supply.value.toFixed(2)}. ${elasticity.demand.value < elasticity.supply.value ? 'Demand more inelastic → consumers bear larger share' : elasticity.supply.value < elasticity.demand.value ? 'Supply more inelastic → producers bear larger share' : 'Equal elasticity → equal burden split'}.` : 'Adjust curves to see how elasticity affects burden.'}</p></section>`
    : '';
  return {
    sentence: model.q===0
      ? 'This tax prevents trade. CS, PS and tax revenue are zero; all potential gains from trade are lost.'
      : state.examMode
        ? `Compared with the starting market, the buyer price ${Math.abs(priceChange)<1e-7?'is unchanged':priceChange>0?'rises':'falls'} and traded quantity ${Math.abs(model.q-baseline.q)<1e-7?'is unchanged':model.q>baseline.q?'increases':'decreases'}.`
        : `Buyers pay ${money(model.buyerPrice,2)}; sellers receive ${money(model.sellerPrice,2)}. ${fmt(model.q,1)} units are traded.`,
    grid: outcome('Buyer price',model.buyerPrice,baseline.buyerPrice)+outcome('Seller price',model.sellerPrice,baseline.sellerPrice)+outcome('Traded quantity',model.q,baseline.q),
    breakdown: `<section class="welfare-section"><h3>Surplus</h3><div class="breakdown-values">${surplusStat('Consumer surplus',model.cs,baseline.cs,'consumer')}${surplusStat('Producer surplus',model.ps,baseline.ps,'producer')}</div>${metricCard('Total social surplus',state.examMode?direction(model.totalSurplus,baseline.totalSurplus):money(model.totalSurplus),delta(model.totalSurplus,baseline.totalSurplus),'total')}<p class="welfare-formula">${formula}</p>${metricCard('Deadweight loss',state.examMode?amount(model.dwl):money(model.dwl,2),'Compared with these curves without policy','loss')}</section>${revenueSection}${incidenceSection}${elasticitySection}<section class="policy-results"><h3>${state.policy==='tax'?'Who pays the tax?':state.policy==='subsidy'?'Who benefits?':'Policy effect'}</h3><div class="policy-stats">${policyStats}</div>${state.policy==='none'?'':'<p class="result-note">P* is the no-policy price for the selected curves. Incidence shares are not the full changes in surplus.</p>'}</section>`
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
  document.querySelector('.shift-explanation').innerHTML = explainShifts(model);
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
    <input id="${key}Shift" aria-label="${title} shift${state.examMode?'':' in dollars'}" class="range ${kind}-range" type="range" min="-60" max="60" step="1" value="${curve.shift}" />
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
            <div class="stage-toolbar"><h2 id="diagram-heading">Market equilibrium</h2><div class="toolbar-actions"><button class="tool-toggle ${state.showSurplus ? 'on' : ''}" id="toggleSurplus" aria-pressed="${state.showSurplus}"><span class="check-mark" aria-hidden="true"></span>Surplus areas</button><button class="tool-toggle ${state.showGrid ? 'on' : ''}" id="toggleGrid" aria-label="Toggle chart grid" aria-pressed="${state.showGrid}"><span class="check-mark" aria-hidden="true"></span>Grid</button><button class="tool-toggle ${state.showSidePanel ? 'on' : ''}" id="toggleSidePanel" aria-pressed="${state.showSidePanel}"><span class="check-mark" aria-hidden="true"></span>Side reference</button><button class="export-button" id="exportDiagram" aria-label="Export diagram as PNG">Export PNG</button></div></div>
            <div class="chart-frame">${renderChart(model)}</div>
            ${state.showSidePanel ? `<div class="side-reference-panel">${renderSidePanel(model)}</div>` : ''}
            <p class="diagram-tip">💡 Click any equilibrium point to highlight its P and Q coordinates</p>
            <div class="quick-actions">
              <button class="quick-action-btn" id="imposeTax">+ Impose tax ($10)</button>
              <button class="quick-action-btn" id="removeTax">− Remove tax</button>
              <button class="quick-action-btn" id="imposeSubsidy">+ Impose subsidy ($8)</button>
              <button class="quick-action-btn" id="removeSubsidy">− Remove subsidy</button>
              <button class="quick-action-btn" id="priceFloor">Set price floor</button>
              <button class="quick-action-btn" id="priceCeiling">Set price ceiling</button>
              <button class="quick-action-btn" id="removePrice">Remove price control</button>
              <button class="quick-action-btn" id="setQuota">Set quota (Q=40)</button>
              <button class="quick-action-btn" id="removeQuota">Remove quota</button>
              <button class="quick-action-btn" id="reduceCost">↓ Reduce production cost</button>
              <button class="quick-action-btn" id="increaseDemand">↑ Increase demand</button>
              <button class="quick-action-btn" id="resetToBaseline">↺ Reset to baseline</button>
            </div>
            <div class="scenario-builder">
              <h4>Common exam scenarios</h4>
              <div class="scenario-options">
                <button class="quick-action-btn" id="scenarioTaxAndCost">Tax + reduced cost</button>
                <button class="quick-action-btn" id="scenarioSubsidyDemand">Subsidy + demand increase</button>
                <button class="quick-action-btn" id="scenarioFloorSurplus">Price floor (surplus)</button>
                <button class="quick-action-btn" id="scenarioCeilingShortage">Price ceiling (shortage)</button>
              </div>
            </div>
            <div class="area-picker"><label for="areaView">Show area</label><select id="areaView">${[['components','CS + PS'],['cs','Consumer surplus (CS)'],['ps','Producer surplus (PS)'],['tss','Total social surplus (TSS)'],['government','Tax / subsidy shares'],['dwl','Deadweight loss (DWL)'],['revenue','Total revenue (TR)']].map(([value,label])=>`<option value="${value}" ${state.areaView===value?'selected':''}>${label}</option>`).join('')}</select></div>
            <div class="area-picker"><label for="changeView">Show change</label><select id="changeView">${[['none','No change shading'],['cs','ΔCS (change in CS)'],['ps','ΔPS (change in PS)'],['tss','ΔTSS (change in TSS)'],['revenue','ΔTR (change in TR)'],['dwl','DWL (loss)']].map(([value,label])=>`<option value="${value}" ${state.changeView===value?'selected':''}>${label}</option>`).join('')}</select></div>
            <div class="chart-legend" aria-label="Diagram legend"><span><i class="legend-square cs-square"></i>Consumer surplus</span><span><i class="legend-square ps-square"></i>Producer surplus</span><span><i class="legend-square dwl-square"></i>Deadweight loss</span></div>
            <p class="change-sentence" role="status" aria-live="polite">${live.sentence}</p>
            <p class="area-explanation"></p>
            <div class="shift-explanation" style="margin: 16px 0; padding: 14px; background: var(--surface); border: 1px solid var(--line); border-radius: 5px; font-size: 13px;"></div>
            <div class="diagram-notes"><p><b>E₀</b> Starting market ${state.examMode?'':'<span>$72 / 50 units</span>'}</p><p><b>E₁</b> Current outcome</p><p><b>E* (MB=MC)</b> Efficient equilibrium</p><p><b>MB</b> Marginal benefit (demand)</p><p><b>MC</b> Marginal cost (supply)</p></div>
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

function renderSidePanel(model) {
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
    content += miniSvg(changeRegions.csGain, '#4ade80', `CS gain: ${money(Math.max(0, model.cs - baseline.cs))}`);
    content += miniSvg(changeRegions.csLoss, '#ef4444', `CS loss: ${money(Math.max(0, baseline.cs - model.cs))}`);
  } else if (state.changeView === 'ps') {
    const changeRegions = calculateChangeRegions(model, baseline);
    content += miniSvg(changeRegions.psGain, '#4ade80', `PS gain: ${money(Math.max(0, model.ps - baseline.ps))}`);
    content += miniSvg(changeRegions.psLoss, '#ef4444', `PS loss: ${money(Math.max(0, baseline.ps - model.ps))}`);
  } else if (state.changeView === 'revenue') {
    const changeRegions = calculateChangeRegions(model, baseline);
    content += miniSvg(changeRegions.trGain, '#4ade80', `TR gain: ${money(Math.max(0, model.totalRevenue - baseline.baseTotalRevenue))}`);
    content += miniSvg(changeRegions.trLoss, '#ef4444', `TR loss: ${money(Math.max(0, baseline.baseTotalRevenue - model.totalRevenue))}`);
  } else if (state.areaView === 'cs') {
    content += miniSvg(regions.cs, 'var(--demand-wash)', `CS: ${money(model.cs)}`);
  } else if (state.areaView === 'ps') {
    content += miniSvg(regions.ps, 'var(--supply-wash)', `PS: ${money(model.ps)}`);
  }
  content += '</div>';
  return content;
}

function bindEvents() {
  document.querySelector('#examMode').addEventListener('click',()=>{state.examMode=true;render();});
  document.querySelector('#numericMode').addEventListener('click',()=>{state.examMode=false;render();});
  document.querySelector('#areaView').addEventListener('change',event=>{state.areaView=event.target.value;refreshDynamic();});
  document.querySelector('#changeView').addEventListener('change',event=>{state.changeView=event.target.value;refreshDynamic();});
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
  document.querySelector('#addDemand').addEventListener('click', () => { const previous = getModel().demand; const next = { ...previous, id: state.nextDemandId++, shift: clamp(previous.shift + 8, -60, 60) }; state.demands.push(next); state.activeDemand = next.id; render(); });
  document.querySelector('#addSupply').addEventListener('click', () => { const previous = getModel().supply; const next = { ...previous, id: state.nextSupplyId++, shift: clamp(previous.shift - 8, -60, 60) }; state.supplies.push(next); state.activeSupply = next.id; render(); });
  document.querySelector('#toggleSurplus').addEventListener('click', () => { state.showSurplus = !state.showSurplus; render(); });
  document.querySelector('#toggleGrid').addEventListener('click', () => { state.showGrid = !state.showGrid; render(); });
  document.querySelector('#toggleSidePanel').addEventListener('click', () => { state.showSidePanel = !state.showSidePanel; render(); });
  document.querySelector('#resetButton').addEventListener('click', resetState);
  document.querySelector('#exportDiagram').addEventListener('click', exportDiagram);
  document.querySelectorAll('.eq-marker').forEach(marker => {
    marker.addEventListener('click', () => {
      const q = Number(marker.dataset.q);
      const p = Number(marker.dataset.p);
      if (state.highlightedPoint && Math.abs(state.highlightedPoint.q - q) < 1e-7 && Math.abs(state.highlightedPoint.p - p) < 1e-7) {
        state.highlightedPoint = null;
      } else {
        state.highlightedPoint = { q, p };
      }
      refreshDynamic();
    });
  });

  // Quick action buttons
  document.querySelector('#imposeTax')?.addEventListener('click', () => { state.policy = 'tax'; state.policyAmount = 10; render(); });
  document.querySelector('#removeTax')?.addEventListener('click', () => { if (state.policy === 'tax') { state.policy = 'none'; state.policyAmount = 0; } render(); });
  document.querySelector('#imposeSubsidy')?.addEventListener('click', () => { state.policy = 'subsidy'; state.policyAmount = 8; render(); });
  document.querySelector('#removeSubsidy')?.addEventListener('click', () => { if (state.policy === 'subsidy') { state.policy = 'none'; state.policyAmount = 0; } render(); });
  document.querySelector('#priceFloor')?.addEventListener('click', () => { state.priceControl = 'floor'; state.priceControlLevel = 80; render(); });
  document.querySelector('#priceCeiling')?.addEventListener('click', () => { state.priceControl = 'ceiling'; state.priceControlLevel = 60; render(); });
  document.querySelector('#removePrice')?.addEventListener('click', () => { state.priceControl = 'none'; render(); });
  document.querySelector('#setQuota')?.addEventListener('click', () => { state.quota = 40; render(); });
  document.querySelector('#removeQuota')?.addEventListener('click', () => { state.quota = 0; render(); });
  document.querySelector('#reduceCost')?.addEventListener('click', () => { const supply = getModel().supply; supply.shift = Math.max(-60, supply.shift - 10); render(); });
  document.querySelector('#increaseDemand')?.addEventListener('click', () => { const demand = getModel().demand; demand.shift = Math.min(60, demand.shift + 10); render(); });
  document.querySelector('#resetToBaseline')?.addEventListener('click', () => {
    state.demands = [{ ...initialDemand }];
    state.supplies = [{ ...initialSupply }];
    state.activeDemand = 1;
    state.activeSupply = 1;
    state.policy = 'none';
    state.policyAmount = 0;
    state.priceControl = 'none';
    state.quota = 0;
    render();
  });

  // Scenario buttons
  document.querySelector('#scenarioTaxAndCost')?.addEventListener('click', () => {
    // Add two supply curves: original S1, reduced cost S2, then tax applied to S2
    const originalSupply = state.supplies[0];

    // Keep original supply S1
    if (state.supplies.length === 1) {
      // Add S2 with reduced cost
      const reducedCostSupply = { ...originalSupply, id: state.nextSupplyId++, shift: -15 };
      state.supplies.push(reducedCostSupply);
      state.activeSupply = reducedCostSupply.id;
    } else if (state.supplies.length >= 2) {
      // Use existing S2 or update it
      state.supplies[1].shift = -15;
      state.activeSupply = state.supplies[1].id;
    }

    state.policy = 'tax';
    state.policyAmount = 12;
    state.changeView = 'dwl';
    render();
  });
  document.querySelector('#scenarioSubsidyDemand')?.addEventListener('click', () => {
    state.policy = 'subsidy';
    state.policyAmount = 10;
    const demand = getModel().demand;
    demand.shift = 12;
    state.changeView = 'tss';
    render();
  });
  document.querySelector('#scenarioFloorSurplus')?.addEventListener('click', () => {
    state.priceControl = 'floor';
    state.priceControlLevel = 85;
    state.changeView = 'dwl';
    render();
  });
  document.querySelector('#scenarioCeilingShortage')?.addEventListener('click', () => {
    state.priceControl = 'ceiling';
    state.priceControlLevel = 55;
    state.changeView = 'dwl';
    render();
  });
}

async function exportDiagram() {
  const svg = document.querySelector('.market-chart');
  const canvas = document.createElement('canvas');
  const scale = 2;
  canvas.width = 800 * scale;
  canvas.height = 550 * scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, 800, 550);
  const svgData = new XMLSerializer().serializeToString(svg);
  const img = new Image();
  const blob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  img.onload = () => {
    ctx.drawImage(img, 0, 0);
    URL.revokeObjectURL(url);
    canvas.toBlob(blob => {
      const link = document.createElement('a');
      link.download = `market-diagram-${Date.now()}.png`;
      link.href = URL.createObjectURL(blob);
      link.click();
    });
  };
  img.src = url;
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
