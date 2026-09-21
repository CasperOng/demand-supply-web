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
  const qBase = Math.max(0, (da - sa) / (db + sb));
  const pBase = da - db * qBase;
  const q = Math.max(0, (da - sa - wedge) / (db + sb));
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
  return { demand, supply, da, db, sa, sb, supplyZero, qBase, pBase, q, buyerPrice, sellerPrice, cs, ps, transfer, totalSurplus, baseCs, basePs, baseTotal, dwl, buyerBurden, sellerBurden, buyerBenefit, sellerBenefit };
}
