// Price controls are a diagram overlay on top of the linear market model.
// The base market keeps its free-market equilibrium (qBase/pBase) so welfare
// regions and DWL can still be measured against the efficient outcome.
export function applyPriceControl(model, type = 'none', level = 0) {
  if (!model || type === 'none') {
    return { ...model, control: null };
  }

  const isCeiling = type === 'ceiling';
  const eqPrice = model.pBase;
  const binding = isCeiling ? level < eqPrice - 1e-7 : level > eqPrice + 1e-7;

  if (!binding) {
    return {
      ...model,
      control: {
        type,
        level,
        binding: false,
        qd: null,
        qs: null,
        qt: model.q,
        shortage: 0,
        surplus: 0,
      },
    };
  }

  const qd = Math.max(0, (model.da - level) / model.db);
  const qs = Math.max(0, (level - model.sa) / model.sb);
  const qt = Math.min(qd, qs);

  const productionCost = model.sa < 0
    ? 0.5 * model.sb * Math.max(0, qt - model.supplyZero) ** 2
    : model.sa * qt + 0.5 * model.sb * qt ** 2;

  const cs = Math.max(0, (model.da - level) * qt - 0.5 * model.db * qt ** 2);
  const ps = Math.max(0, level * qt - productionCost);
  const totalSurplus = cs + ps;

  return {
    ...model,
    q: qt,
    buyerPrice: level,
    sellerPrice: level,
    transfer: 0,
    wedge: 0,
    cs,
    ps,
    totalSurplus,
    dwl: Math.max(0, model.baseTotal - totalSurplus),
    control: {
      type,
      level,
      binding: true,
      qd,
      qs,
      qt,
      shortage: Math.max(0, qd - qs),
      surplus: Math.max(0, qs - qd),
    },
  };
}
