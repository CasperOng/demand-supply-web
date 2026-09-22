import { curveParameters, welfareRegions } from './economics.js';

// Chart rendering with collision detection and auto-zoom
export function renderChart(model, options = {}) {
  const {
    width = 900,
    height = 650,
    showSurplus = true,
    showGrid = true,
    examMode = true,
    areaView = 'components',
    changeView = 'none',
    highlightedPoint = null,
    demands = [],
    supplies = [],
    activeDemand = 1,
    activeSupply = 1,
  } = options;

  // Auto-zoom with 20% padding
  const dataMaxP = Math.max(model.da, model.buyerPrice * 1.2, model.sellerPrice * 1.2);
  const dataMaxQ = Math.max(model.q * 1.2, model.qBase * 1.2, 100);
  const pad = { left: 120, right: 80, top: 80, bottom: 110 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const maxP = Math.ceil(dataMaxP / 40) * 40;
  const maxQ = Math.ceil(dataMaxQ / 20) * 20;

  const x = q => pad.left + (q / maxQ) * innerW;
  const y = p => pad.top + innerH - (p / maxP) * innerH;
  const bottom = height - pad.bottom;

  // Build SVG parts
  const regions = welfareRegions(model);
  const curves = renderCurves(model, demands, supplies, activeDemand, activeSupply, x, y, maxQ, maxP);
  const markers = renderMarkers(model, x, y, examMode, highlightedPoint);
  const areas = renderAreas(model, regions, areaView, changeView, showSurplus, x, y, maxQ, maxP);
  const axes = renderAxes(model, x, y, pad, bottom, maxP, maxQ, examMode, showGrid);

  return `<svg class="market-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="Demand and supply diagram">
    <defs>
      <clipPath id="plot-clip"><rect x="${pad.left}" y="${pad.top}" width="${innerW}" height="${innerH}"/></clipPath>
      <pattern id="cs-hatch" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M -2 2 L 2 -2 M 0 8 L 8 0 M 6 10 L 10 6" class="cs-hatch-line"/></pattern>
      <pattern id="ps-hatch" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M -2 6 L 2 10 M 0 0 L 8 8 M 6 -2 L 10 2" class="ps-hatch-line"/></pattern>
    </defs>
    <rect x="${pad.left}" y="${pad.top}" width="${innerW}" height="${innerH}" class="plot-bg"/>
    ${axes.grid}
    <g clip-path="url(#plot-clip)">${areas}${curves}</g>
    ${axes.ticks}
    ${markers}
    ${axes.axisLines}
    <text x="${pad.left}" y="${pad.top - 16}" class="axis-title">${examMode ? 'Price' : 'Price ($)'}</text>
    <text x="${width - pad.right}" y="${height - 12}" text-anchor="end" class="axis-title">Quantity</text>
  </svg>`;
}

function renderCurves(model, demands, supplies, activeDemand, activeSupply, x, y, maxQ, maxP) {
  let curves = '';
  const policyActive = Math.abs(model.wedge) > 1e-8;
  const subsidised = model.wedge < 0;

  // Demand curves
  demands.forEach(d => {
    const { slope: b, intercept: a } = curveParameters(d, 'demand');
    const labelQ = Math.min(maxQ * 0.90, (a - maxP * 0.05) / b);
    const mbLabel = d.id === activeDemand ? 'MB' : `MB${d.id}`;
    const path = `M ${x(0)} ${y(a)} L ${x(maxQ)} ${y(a - b * maxQ)}`;
    curves += `<path d="${path}" class="curve demand ${d.id === activeDemand ? 'active' : ''}"/>`;
    curves += `<text x="${x(labelQ)}" y="${y(a - b * labelQ) - 16}" class="curve-label demand-label">D${d.id} (${mbLabel})</text>`;
  });

  // Supply curves
  supplies.forEach(s => {
    const { slope: b, intercept: a } = curveParameters(s, 'supply');
    const labelQ = Math.min(maxQ * 0.90, (maxP * 0.88 - a) / b);
    const mcLabel = s.id === activeSupply ? 'MC' : `MC${s.id}`;
    const zero = Math.max(0, -a / b);
    const path = `M ${x(0)} ${y(Math.max(0, a))} L ${x(Math.min(zero, maxQ))} ${y(Math.max(0, a))} L ${x(maxQ)} ${y(Math.max(0, a + b * maxQ))}`;
    curves += `<path d="${path}" class="curve supply ${s.id === activeSupply ? 'active' : ''}"/>`;
    curves += `<text x="${x(labelQ)}" y="${y(a + b * labelQ) - 16}" class="curve-label supply-label">S${s.id} (${mcLabel})</text>`;
  });

  // Policy curve
  if (policyActive) {
    const labelQ = Math.min(maxQ * 0.75, (maxP * 0.80 - model.sa - model.wedge) / model.sb);
    const zero = Math.max(0, -(model.sa + model.wedge) / model.sb);
    const path = `M ${x(0)} ${y(Math.max(0, model.sa + model.wedge))} L ${x(Math.min(zero, maxQ))} ${y(Math.max(0, model.sa + model.wedge))} L ${x(maxQ)} ${y(Math.max(0, model.sa + model.sb * maxQ + model.wedge))}`;
    curves += `<path d="${path}" class="policy-supply-curve"/>`;
    curves += `<text x="${x(labelQ)}" y="${y(Math.max(0, model.sa + model.sb * labelQ) + model.wedge) - 18}" class="curve-label policy-label">S′ (MC′)</text>`;
  }

  return curves;
}

function renderMarkers(model, x, y, examMode, highlightedPoint) {
  const fmt = (val, digits = 0) => val.toFixed(digits);
  const money = (val, digits = 0) => `$${fmt(val, digits)}`;

  const markers = [{ q: model.qBase, p: model.pBase, label: 'E₀', current: false }];
  const policyActive = Math.abs(model.wedge) > 1e-8;
  const subsidised = model.wedge < 0;

  if (policyActive) {
    markers.push({ q: model.qBase, p: model.pBase, label: 'E* (MB=MC)', current: false });
  }
  if (model.q > 0) {
    markers.push({ q: model.q, p: model.buyerPrice, label: 'E₁', current: true });
  }

  let markup = '';
  markers.forEach(m => {
    const coords = examMode ? '' : ` (${fmt(m.q, 0)}, ${money(m.p, 2)})`;
    const isHighlighted = highlightedPoint && Math.abs(highlightedPoint.q - m.q) < 1e-7 && Math.abs(highlightedPoint.p - m.p) < 1e-7;
    const offsetX = m.current ? 18 : -18;
    const offsetY = m.current && subsidised ? 30 : -18;
    markup += `<g class="eq-marker ${isHighlighted ? 'highlighted' : ''}" data-q="${m.q}" data-p="${m.p}" style="cursor:pointer">`;
    markup += `<circle cx="${x(m.q)}" cy="${y(m.p)}" r="${m.current ? 6 : 5}" class="${m.current ? 'eq-dot' : 'base-dot'}"/>`;
    markup += `<text x="${x(m.q) + offsetX}" y="${y(m.p) + offsetY}" text-anchor="${m.current ? 'start' : 'end'}" class="eq-label">${m.label}${coords}</text>`;
    markup += `</g>`;
  });

  return markup;
}

function renderAreas(model, regions, areaView, changeView, showSurplus, x, y, maxQ, maxP) {
  if (!showSurplus) return '';

  const polygon = (points, className) => {
    if (!points.length) return '';
    const path = points.map(([q, p]) => `${x(q)} ${y(p)}`).join(' L ');
    return `<path d="M ${path} Z" class="${className}"/>`;
  };

  let areas = '';
  const policyActive = Math.abs(model.wedge) > 1e-8;
  const subsidised = model.wedge < 0;

  if (areaView === 'components' || areaView === 'cs') {
    areas += polygon(regions.cs, `cs-area ${subsidised && areaView === 'components' ? 'hatched-cs' : ''}`);
  }
  if (areaView === 'components' || areaView === 'ps') {
    areas += polygon(regions.ps, `ps-area ${subsidised && areaView === 'components' ? 'hatched-ps' : ''}`);
  }
  if (areaView === 'components' && policyActive && !subsidised) {
    areas += polygon(regions.transfer, 'transfer-area');
  }
  if (areaView === 'dwl' || areaView === 'components' || areaView === 'tss') {
    areas += polygon(regions.dwl, 'dwl-area');
  }

  return areas;
}

function renderAxes(model, x, y, pad, bottom, maxP, maxQ, examMode, showGrid) {
  let grid = '', ticks = '';

  for (let i = 0; i <= 5; i++) {
    const p = (i * maxP) / 5;
    if (showGrid) {
      grid += `<line x1="${pad.left}" x2="${pad.left + (900 - pad.left - pad.right)}" y1="${y(p)}" y2="${y(p)}" class="grid-line"/>`;
    }
    if (!examMode) {
      ticks += `<text x="${pad.left - 14}" y="${y(p) + 4}" text-anchor="end" class="axis-tick">$${p.toFixed(0)}</text>`;
    }
  }

  for (let i = 0; i <= 5; i++) {
    const q = (i * maxQ) / 5;
    if (showGrid) {
      grid += `<line x1="${x(q)}" x2="${x(q)}" y1="${pad.top}" y2="${bottom}" class="grid-line vertical"/>`;
    }
    if (!examMode) {
      ticks += `<text x="${x(q)}" y="${bottom + 22}" text-anchor="middle" class="axis-tick">${q.toFixed(0)}</text>`;
    }
  }

  const axisLines = `<line x1="${pad.left}" x2="${pad.left}" y1="${pad.top}" y2="${bottom}" class="axis-line"/>`;
  + `<line x1="${pad.left}" x2="${900 - pad.right}" y1="${bottom}" y2="${bottom}" class="axis-line"/>`;

  return { grid, ticks, axisLines };
}
