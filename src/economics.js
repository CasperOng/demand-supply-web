export const initialDemand = Object.freeze({ id: 1, elasticity: 1.1, shift: 0 });
export const initialSupply = Object.freeze({ id: 1, elasticity: 0.8, shift: 0 });

export function curveParameters(curve, kind) {
  const slope = 72 / (curve.elasticity * 50);
  return { slope, intercept: 72 + (kind === 'demand' ? slope : -slope) * 50 + curve.shift };
}

// Linear demand and supply, with marginal production costs floored at zero.
export function calculateMarket(demand, supply, policy = 'none', amount = 0) {
  const { slope: db, intercept: da } = curveParameters(demand, 'demand');
  const { slope: sb, intercept: sa } = curveParameters(supply, 'supply');
  const wedge = policy === 'tax' ? amount : policy === 'subsidy' ? -amount : 0;
  // Solve against the actual supply curve, including its zero-cost segment.
  const quantityFor = (gap) => {
    const linearQ = (da - sa - gap) / (db + sb);
    return Math.max(0, sa + sb * linearQ < 0 ? (da - gap) / db : linearQ);
  };
  const qBase = quantityFor(0);
  const pBase = da - db * qBase;
  const q = quantityFor(wedge);
  const buyerPrice = da - db * q;
  const sellerPrice = Math.max(0, sa + sb * q);
  const supplyZero = Math.max(0, -sa / sb);
  const productionCost = (quantity) => sa < 0
    ? 0.5 * sb * Math.max(0, quantity - supplyZero) ** 2
    : sa * quantity + 0.5 * sb * quantity ** 2;
  const cs = 0.5 * db * q ** 2;
  const ps = sellerPrice * q - productionCost(q);
  const transfer = wedge * q;
  const totalSurplus = cs + ps + transfer;
  const baseCs = 0.5 * db * qBase ** 2;
  const basePs = pBase * qBase - productionCost(qBase);
  const baseTotal = baseCs + basePs;
  const dwl = Math.max(0, baseTotal - totalSurplus);
  const buyerBurden = policy === 'tax' ? (buyerPrice - pBase) * q : 0;
  const sellerBurden = policy === 'tax' ? (pBase - sellerPrice) * q : 0;
  const buyerBenefit = policy === 'subsidy' ? cs - baseCs : 0;
  const sellerBenefit = policy === 'subsidy' ? ps - basePs : 0;
  const buyerSubsidyShare = policy === 'subsidy' ? (pBase - buyerPrice) * q : 0;
  const sellerSubsidyShare = policy === 'subsidy' ? (sellerPrice - pBase) * q : 0;
  const totalRevenue = buyerPrice * q;
  const baseTotalRevenue = pBase * qBase;
  return { demand, supply, policy, wedge, da, db, sa, sb, supplyZero, qBase, pBase, q, buyerPrice, sellerPrice, cs, ps, transfer, totalSurplus, baseCs, basePs, baseTotal, dwl, buyerBurden, sellerBurden, buyerBenefit, sellerBenefit, buyerSubsidyShare, sellerSubsidyShare, totalRevenue, baseTotalRevenue };
}

// Polygons are in economic (Q, P) coordinates. Both the SVG and area checks
// consume these points so a display regression cannot silently change welfare.
export function welfareRegions(m) {
  const demandAt = q => m.da - m.db * q;
  const supplyAt = q => Math.max(0, m.sa + m.sb * q);
  const supplyPoints = (from, to) => [
    [from, supplyAt(from)],
    ...(m.supplyZero > from && m.supplyZero < to ? [[m.supplyZero, 0]] : []),
    [to, supplyAt(to)],
  ];
  const betweenCurves = (from, to) => to > from
    ? [[from, demandAt(from)], [to, demandAt(to)], ...supplyPoints(from, to).reverse()]
    : [];
  const rectangle = (bottom, top) => m.q > 0 && Math.abs(top - bottom) > 1e-8
    ? [[0, bottom], [m.q, bottom], [m.q, top], [0, top]] : [];
  return {
    // Include the demand value at the traded quantity. It coincides with the
    // buyer price for an equilibrium/tax/subsidy model, but differs under a
    // binding price ceiling, where the short side (Qs) is traded.
    cs: m.q > 0 ? [[0, m.da], [m.q, demandAt(m.q)], [m.q, m.buyerPrice], [0, m.buyerPrice]] : [],
    ps: m.q > 0 ? [[0, m.sellerPrice], [m.q, m.sellerPrice], ...supplyPoints(0, m.q).reverse()] : [],
    transfer: rectangle(Math.min(m.buyerPrice, m.sellerPrice), Math.max(m.buyerPrice, m.sellerPrice)),
    buyerIncidence: rectangle(Math.min(m.buyerPrice, m.pBase), Math.max(m.buyerPrice, m.pBase)),
    sellerIncidence: rectangle(Math.min(m.sellerPrice, m.pBase), Math.max(m.sellerPrice, m.pBase)),
    tssPositive: betweenCurves(0, Math.min(m.q, m.qBase)),
    tssNegative: m.q > m.qBase ? betweenCurves(m.qBase, m.q) : [],
    dwl: betweenCurves(Math.min(m.q, m.qBase), Math.max(m.q, m.qBase)),
  };
}
