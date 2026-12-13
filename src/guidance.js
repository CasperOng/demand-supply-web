// Bilingual, state-reactive Socratic guidance for the market studio.
// Everything here is pure content: the UI supplies the current model and
// decides whether to reveal the hint or the explanation.

export const TOPICS = [
  { key: 'overview', glyph: 'E', zh: '市場均衡', en: 'Market equilibrium' },
  { key: 'demand', glyph: 'D', zh: '需求變動', en: 'Demand shifts' },
  { key: 'supply', glyph: 'S', zh: '供應變動', en: 'Supply shifts' },
  { key: 'elasticity', glyph: 'ε', zh: '彈性與稅負', en: 'Elasticity & incidence' },
  { key: 'price-control', glyph: 'P', zh: '價格管制', en: 'Price controls' },
  { key: 'tax', glyph: 't', zh: '從量稅', en: 'Per-unit tax' },
  { key: 'subsidy', glyph: 's', zh: '從量補貼', en: 'Per-unit subsidy' },
  { key: 'welfare', glyph: 'W', zh: '效率與福利', en: 'Efficiency & welfare' },
];

const BASELINE = Object.freeze({
  demandElasticity: 1.1,
  demandShift: 0,
  supplyElasticity: 0.8,
  supplyShift: 0,
  policy: 'none',
  policyAmount: 0,
  priceControl: 'none',
  priceControlLevel: 72,
  areaView: 'components',
  changeView: 'none',
});

// A topic card loads a clear, exam-sized scenario. The student can then move
// any slider; the guidance reacts to the resulting model.
export function topicPreset(key) {
  const base = { ...BASELINE };
  switch (key) {
    case 'demand':
      return { ...base, demandShift: 15 };
    case 'supply':
      return { ...base, supplyShift: -15 };
    case 'elasticity':
      return {
        ...base,
        demandElasticity: 2,
        supplyElasticity: 0.5,
        policy: 'tax',
        policyAmount: 12,
        areaView: 'government',
      };
    case 'price-control':
      return {
        ...base,
        priceControl: 'ceiling',
        priceControlLevel: 60,
        areaView: 'dwl',
      };
    case 'tax':
      return { ...base, policy: 'tax', policyAmount: 12 };
    case 'subsidy':
      return { ...base, policy: 'subsidy', policyAmount: 10 };
    case 'welfare':
      return { ...base, policy: 'tax', policyAmount: 12, areaView: 'dwl' };
    case 'overview':
    default:
      return base;
  }
}

function direction(value, positive, negative, zero) {
  if (Math.abs(value) < 1e-7) return zero;
  return value > 0 ? positive : negative;
}

function statusLine(ctx) {
  const { model = {}, examMode, policy, policyAmount, demand, supply } = ctx;
  const num = !examMode;
  const control = model.control;

  if (control?.binding) {
    const isCeiling = control.type === 'ceiling';
    if (num) {
      const gap = isCeiling ? control.shortage : control.surplus;
      return {
        zh: `${isCeiling ? '價格上限' : '價格下限'} = $${control.level.toFixed(2)}｜Qd = ${control.qd.toFixed(1)}，Qs = ${control.qs.toFixed(1)}｜${isCeiling ? '短缺' : '盈餘'} = ${gap.toFixed(1)}｜Qt = ${control.qt.toFixed(1)}`,
        en: `${isCeiling ? 'Price ceiling' : 'Price floor'} = $${control.level.toFixed(2)} | Qd = ${control.qd.toFixed(1)}, Qs = ${control.qs.toFixed(1)} | ${isCeiling ? 'shortage' : 'surplus'} = ${gap.toFixed(1)} | Qt = ${control.qt.toFixed(1)}`,
      };
    }
    return isCeiling
      ? { zh: '價格上限 Pc｜Qd > Qs（短缺）｜Qt = Qs', en: 'Price ceiling Pc | Qd > Qs (shortage) | Qt = Qs' }
      : { zh: '價格下限 Pf｜Qs > Qd（盈餘）｜Qt = Qd', en: 'Price floor Pf | Qs > Qd (surplus) | Qt = Qd' };
  }

  if (control && !control.binding) {
    return { zh: '價格管制未綁定｜市場仍喺均衡', en: 'Price control not binding | market stays at equilibrium' };
  }

  if (policy === 'tax' && policyAmount > 0) {
    if (num) {
      return {
        zh: `從量稅 = $${policyAmount.toFixed(2)}｜Pb = $${model.buyerPrice.toFixed(2)}，Ps = $${model.sellerPrice.toFixed(2)}｜Q = ${model.q.toFixed(1)}｜DWL = $${model.dwl.toFixed(2)}`,
        en: `Per-unit tax = $${policyAmount.toFixed(2)} | Pb = $${model.buyerPrice.toFixed(2)}, Ps = $${model.sellerPrice.toFixed(2)} | Q = ${model.q.toFixed(1)} | DWL = $${model.dwl.toFixed(2)}`,
      };
    }
    return { zh: '從量稅 t｜Pb↑、Ps↓、Q↓｜DWL > 0', en: 'Per-unit tax t | Pb↑, Ps↓, Q↓ | DWL > 0' };
  }

  if (policy === 'subsidy' && policyAmount > 0) {
    if (num) {
      return {
        zh: `從量補貼 = $${policyAmount.toFixed(2)}｜Pb = $${model.buyerPrice.toFixed(2)}，Ps = $${model.sellerPrice.toFixed(2)}｜Q = ${model.q.toFixed(1)}｜DWL = $${model.dwl.toFixed(2)}`,
        en: `Per-unit subsidy = $${policyAmount.toFixed(2)} | Pb = $${model.buyerPrice.toFixed(2)}, Ps = $${model.sellerPrice.toFixed(2)} | Q = ${model.q.toFixed(1)} | DWL = $${model.dwl.toFixed(2)}`,
      };
    }
    return { zh: '從量補貼 s｜Pb↓、Ps↑、Q↑｜DWL > 0', en: 'Per-unit subsidy s | Pb↓, Ps↑, Q↑ | DWL > 0' };
  }

  const dShift = demand?.shift || 0;
  const sShift = supply?.shift || 0;
  if (Math.abs(dShift) > 1e-7 || Math.abs(sShift) > 1e-7) {
    if (num) {
      return {
        zh: `D ${Math.abs(dShift) > 1e-7 ? (dShift > 0 ? '右移' : '左移') : '不變'}｜S ${Math.abs(sShift) > 1e-7 ? (sShift > 0 ? '左移' : '右移') : '不變'}｜P = $${model.buyerPrice.toFixed(2)}｜Q = ${model.q.toFixed(1)}`,
        en: `D ${Math.abs(dShift) > 1e-7 ? (dShift > 0 ? 'right' : 'left') : 'unchanged'} | S ${Math.abs(sShift) > 1e-7 ? (sShift > 0 ? 'left' : 'right') : 'unchanged'} | P = $${model.buyerPrice.toFixed(2)} | Q = ${model.q.toFixed(1)}`,
      };
    }
    if (Math.abs(dShift) > 1e-7 && Math.abs(sShift) > 1e-7) {
      return {
        zh: `D ${dShift > 0 ? '右移' : '左移'}、S ${sShift > 0 ? '左移' : '右移'}｜P/Q 方向取決於幅度`,
        en: `D shifted ${dShift > 0 ? 'right' : 'left'}, S shifted ${sShift > 0 ? 'left' : 'right'} | P/Q direction depends on magnitude`,
      };
    }
    if (Math.abs(dShift) > 1e-7) {
      return dShift > 0
        ? { zh: 'D 右移｜P↑、Q↑', en: 'D shifted right | P↑, Q↑' }
        : { zh: 'D 左移｜P↓、Q↓', en: 'D shifted left | P↓, Q↓' };
    }
    return sShift > 0
      ? { zh: 'S 左移｜P↑、Q↓', en: 'S shifted left | P↑, Q↓' }
      : { zh: 'S 右移｜P↓、Q↑', en: 'S shifted right | P↓, Q↑' };
  }

  if (num) {
    return {
      zh: `均衡 E₀｜P = $${Number(model.buyerPrice).toFixed(2)}｜Q = ${Number(model.q).toFixed(1)}｜DWL = $${Number(model.dwl).toFixed(2)}`,
      en: `Equilibrium E₀ | P = $${Number(model.buyerPrice).toFixed(2)} | Q = ${Number(model.q).toFixed(1)} | DWL = $${Number(model.dwl).toFixed(2)}`,
    };
  }
  return {
    zh: '均衡 E₀｜P、Q 喺 D–S 交點｜DWL = 0',
    en: 'Equilibrium E₀ | P and Q at the D–S intersection | DWL = 0',
  };
}

export function getGuidance(input = {}) {
  const ctx = {
    topic: 'overview',
    examMode: true,
    areaView: 'components',
    policy: 'none',
    policyAmount: 0,
    demand: { elasticity: 1.1, shift: 0 },
    supply: { elasticity: 0.8, shift: 0 },
    model: {},
    baseline: {},
    ...input,
  };
  const topic = TOPICS.find((item) => item.key === ctx.topic) || TOPICS[0];
  const model = ctx.model || {};
  const num = !ctx.examMode;
  const demandShift = ctx.demand?.shift || 0;
  const supplyShift = ctx.supply?.shift || 0;
  const taxActive = ctx.policy === 'tax' && ctx.policyAmount > 0;
  const subsidyActive = ctx.policy === 'subsidy' && ctx.policyAmount > 0;
  const control = model.control;
  const controlBinding = Boolean(control?.binding);

  const valuesNote = num
    ? `（而家 P = $${Number(model.buyerPrice).toFixed(2)}，Q = ${Number(model.q).toFixed(1)}；起點 P = $${Number(ctx.baseline?.buyerPrice ?? model.pBase).toFixed(2)}，Q = ${Number(ctx.baseline?.q ?? model.qBase).toFixed(1)}）`
    : '';
  const valuesNoteEn = num
    ? ` (Now P = $${Number(model.buyerPrice).toFixed(2)}, Q = ${Number(model.q).toFixed(1)}; start P = $${Number(ctx.baseline?.buyerPrice ?? model.pBase).toFixed(2)}, Q = ${Number(ctx.baseline?.q ?? model.qBase).toFixed(1)}.)`
    : '';

  let prompt;
  let hint;
  let explanation;
  let focus = 'both';

  if (topic.key === 'demand') {
    focus = 'demand';
    if (demandShift > 0) {
      prompt = {
        zh: '需求曲線向右移（需求增加）。均衡價 P 同均衡量 Q 會點變？先講方向，再講原因。',
        en: 'Demand has shifted right (an increase). What happens to equilibrium price P and quantity Q? Give the direction first, then the reason.',
      };
      hint = {
        zh: '沿住供應曲線諗：需求↑ → 每個價格買家想買多啲 → 新交點喺原本均衡嘅右上方。',
        en: 'Trace along the supply curve: higher demand means buyers want more at every price, so the new intersection is up and to the right.',
      };
      explanation = {
        zh: `需求↑（D 右移）→ P↑、Q↑。呢個係需求變動（shift of D），唔係沿 D 嘅需求量變動（movement along D）。${valuesNote}`,
        en: `An increase in demand (D shifts right) raises both P and Q. This is a shift of the demand curve, not a movement along it.${valuesNoteEn}`,
      };
    } else if (demandShift < 0) {
      prompt = {
        zh: '需求曲線向左移（需求減少）。均衡價 P 同均衡量 Q 會點變？',
        en: 'Demand has shifted left (a decrease). What happens to equilibrium price P and quantity Q?',
      };
      hint = {
        zh: '沿住供應曲線諗：需求↓ → 每個價格買家想買少啲 → 新交點喺原本均衡嘅左下方。',
        en: 'Trace along the supply curve: lower demand means buyers want less at every price, so the new intersection is down and to the left.',
      };
      explanation = {
        zh: `需求↓（D 左移）→ P↓、Q↓。呢個係需求變動（shift of D），唔係沿 D 嘅需求量變動。${valuesNote}`,
        en: `A decrease in demand (D shifts left) lowers both P and Q. This is a shift of the demand curve, not a movement along it.${valuesNoteEn}`,
      };
    } else {
      prompt = {
        zh: '需求曲線而家未移。試下將「需求移動」滑桿向右拉，然後講出 P 同 Q 嘅方向。',
        en: 'The demand curve has not moved yet. Drag the demand shift slider right, then state the direction of P and Q.',
      };
      hint = {
        zh: '拉滑桿係成條 D 曲線移動（shift）；沿 D 移動（movement）係價格改變引起嘅需求量改變。',
        en: 'Dragging the slider shifts the whole D curve; a movement along D is a change in quantity demanded caused by a price change.',
      };
      explanation = {
        zh: '需求↑ → D 右移 → P↑、Q↑；需求↓ → D 左移 → P↓、Q↓。先分清楚「曲線移動」同「沿線移動」。',
        en: 'Demand up → D shifts right → P↑, Q↑. Demand down → D shifts left → P↓, Q↓. Distinguish a shift of the curve from a movement along it.',
      };
    }
  } else if (topic.key === 'supply') {
    focus = 'supply';
    if (supplyShift < 0) {
      prompt = {
        zh: '供應曲線向右移（供應增加）。均衡價 P 同均衡量 Q 會點變？',
        en: 'Supply has shifted right (an increase). What happens to equilibrium price P and quantity Q?',
      };
      hint = {
        zh: '供應↑ → 每個價格生產者想供應多啲 → 新交點喺原本均衡嘅右下方。',
        en: 'Higher supply means producers offer more at every price, so the new intersection is down and to the right.',
      };
      explanation = {
        zh: `供應↑（S 右移）→ P↓、Q↑。呢個係供應變動（shift of S），唔係沿 S 嘅供應量變動。${valuesNote}`,
        en: `An increase in supply (S shifts right) lowers P and raises Q. This is a shift of the supply curve, not a movement along it.${valuesNoteEn}`,
      };
    } else if (supplyShift > 0) {
      prompt = {
        zh: '供應曲線向左移（供應減少）。均衡價 P 同均衡量 Q 會點變？',
        en: 'Supply has shifted left (a decrease). What happens to equilibrium price P and quantity Q?',
      };
      hint = {
        zh: '供應↓ → 每個價格生產者想供應少啲 → 新交點喺原本均衡嘅左上方。',
        en: 'Lower supply means producers offer less at every price, so the new intersection is up and to the left.',
      };
      explanation = {
        zh: `供應↓（S 左移）→ P↑、Q↓。呢個係供應變動（shift of S），唔係沿 S 嘅供應量變動。${valuesNote}`,
        en: `A decrease in supply (S shifts left) raises P and lowers Q. This is a shift of the supply curve, not a movement along it.${valuesNoteEn}`,
      };
    } else {
      prompt = {
        zh: '供應曲線而家未移。試下將「供應移動」滑桿向左拉，然後講出 P 同 Q 嘅方向。',
        en: 'The supply curve has not moved yet. Drag the supply shift slider left, then state the direction of P and Q.',
      };
      hint = {
        zh: '拉滑桿係成條 S 曲線移動（shift）；沿 S 移動（movement）係價格改變引起嘅供應量改變。',
        en: 'Dragging the slider shifts the whole S curve; a movement along S is a change in quantity supplied caused by a price change.',
      };
      explanation = {
        zh: '供應↑ → S 右移 → P↓、Q↑；供應↓ → S 左移 → P↑、Q↓。',
        en: 'Supply up → S shifts right → P↓, Q↑. Supply down → S shifts left → P↑, Q↓.',
      };
    }
  } else if (topic.key === 'elasticity') {
    focus = taxActive ? 'policy' : 'both';
    const ed = ctx.demand?.elasticity ?? 1.1;
    const es = ctx.supply?.elasticity ?? 0.8;
    const lessElastic = Math.abs(ed - es) < 1e-7 ? 'equal' : ed < es ? 'demand' : 'supply';
    const incidenceZh = lessElastic === 'demand'
      ? '需求較缺乏彈性，所以買家承擔較多稅負。'
      : lessElastic === 'supply'
        ? '供應較缺乏彈性，所以賣家承擔較多稅負。'
        : '兩邊彈性相同，稅負大致平分。';
    const incidenceEn = lessElastic === 'demand'
      ? 'Demand is less elastic, so buyers bear more of the tax.'
      : lessElastic === 'supply'
        ? 'Supply is less elastic, so sellers bear more of the tax.'
        : 'Elasticities are equal, so the burden is split roughly evenly.';

    if (taxActive) {
      prompt = {
        zh: '而家有從量稅。買家定賣家承擔多啲稅負？點解？',
        en: 'A per-unit tax is active. Do buyers or sellers bear more of the tax? Why?',
      };
      hint = {
        zh: '比較 |Ed| 同 Es：數字較細（較缺乏彈性、曲線較陡）嗰方，承擔較多稅負。',
        en: 'Compare |Ed| with Es: the less elastic (steeper) side bears more of the tax burden.',
      };
      explanation = {
        zh: `${incidenceZh}${num ? ` 你設定 |Ed| = ${ed.toFixed(1)}、Es = ${es.toFixed(1)}。` : ''}稅收 = t × Q；DWL 係 Q 與 Q* 之間失去嘅交易。`,
        en: `${incidenceEn}${num ? ` Your setting: |Ed| = ${ed.toFixed(1)}, Es = ${es.toFixed(1)}.` : ''} Tax revenue = t × Q; DWL is the lost trade between Q and Q*.`,
      };
    } else {
      prompt = {
        zh: '試下加一個從量稅，然後比較 |Ed| 同 Es。你估邊方承擔多啲稅負？',
        en: 'Add a per-unit tax, then compare |Ed| with Es. Which side do you expect to bear more of the burden?',
      };
      hint = {
        zh: '稅負唔係取決於「邊個交稅」，而係取決於相對彈性。',
        en: 'Incidence is not about who formally pays the tax; it is about relative elasticity.',
      };
      explanation = {
        zh: '較缺乏彈性嘅一方承擔較多稅負。將需求或供應嘅彈性滑桿拉低，觀察稅負份額點變。',
        en: 'The less elastic side bears more of the burden. Lower the demand or supply elasticity slider and watch the incidence shares change.',
      };
    }
  } else if (topic.key === 'price-control') {
    focus = 'policy';
    if (controlBinding && control.type === 'ceiling') {
      prompt = {
        zh: '價格上限 Pc 低於均衡價。市場會出現短缺定盈餘？實際成交量係由 Qd 定 Qs 決定？',
        en: 'The price ceiling Pc is below equilibrium. Will a shortage or a surplus appear? Is the quantity traded set by Qd or Qs?',
      };
      hint = {
        zh: '價格低 → 沿 D 需求量↑、沿 S 供應量↓；成交只可以係較短嗰邊（Qs）。',
        en: 'A lower price raises quantity demanded along D and lowers quantity supplied along S; only the short side (Qs) can trade.',
      };
      explanation = {
        zh: `Pc < P* → Qd > Qs → 短缺 = Qd − Qs；成交量 = Qs；Q* − Qs 嘅互利交易失去 → DWL。可能出現排隊、抽籤或黑市。${num ? ` 你而家：Qd = ${control.qd.toFixed(1)}、Qs = ${control.qs.toFixed(1)}、短缺 = ${control.shortage.toFixed(1)}、Qt = ${control.qt.toFixed(1)}。` : ''}`,
        en: `Pc < P* → Qd > Qs → shortage = Qd − Qs; quantity traded = Qs; the mutually beneficial trades between Qs and Q* are lost → DWL. Non-price allocation (queues, lotteries, black markets) may appear.${num ? ` Now: Qd = ${control.qd.toFixed(1)}, Qs = ${control.qs.toFixed(1)}, shortage = ${control.shortage.toFixed(1)}, Qt = ${control.qt.toFixed(1)}.` : ''}`,
      };
    } else if (controlBinding && control.type === 'floor') {
      prompt = {
        zh: '價格下限 Pf 高於均衡價。市場會出現短缺定盈餘？實際成交量係由 Qd 定 Qs 決定？',
        en: 'The price floor Pf is above equilibrium. Will a shortage or a surplus appear? Is the quantity traded set by Qd or Qs?',
      };
      hint = {
        zh: '價格高 → Qs > Qd → 盈餘；成交只可以係較短嗰邊（Qd）。',
        en: 'A higher price makes Qs exceed Qd, creating a surplus; only the short side (Qd) can trade.',
      };
      explanation = {
        zh: `Pf > P* → Qs > Qd → 盈餘 = Qs − Qd；成交量 = Qd；Qd 與 Q* 之間嘅交易失去 → DWL。${num ? ` 你而家：Qd = ${control.qd.toFixed(1)}、Qs = ${control.qs.toFixed(1)}、盈餘 = ${control.surplus.toFixed(1)}、Qt = ${control.qt.toFixed(1)}。` : ''}`,
        en: `Pf > P* → Qs > Qd → surplus = Qs − Qd; quantity traded = Qd; the trades between Qd and Q* are lost → DWL.${num ? ` Now: Qd = ${control.qd.toFixed(1)}, Qs = ${control.qs.toFixed(1)}, surplus = ${control.surplus.toFixed(1)}, Qt = ${control.qt.toFixed(1)}.` : ''}`,
      };
    } else {
      prompt = {
        zh: '呢個價格管制未綁定。市場會唔會偏離均衡？試下將水平拉過均衡價。',
        en: 'This price control is not binding. Does the market move away from equilibrium? Drag the level past the equilibrium price.',
      };
      hint = {
        zh: '只有綁定嘅管制（上限低於均衡 / 下限高於均衡）才會改變成交量。',
        en: 'Only a binding control (a ceiling below equilibrium or a floor above it) changes the quantity traded.',
      };
      explanation = {
        zh: '非綁定管制只係一紙空文：市場仍然喺均衡，P 同 Q 不變。將上限拉低過均衡，或將下限拉高過均衡，先會出現短缺或盈餘。',
        en: 'A non-binding control has no effect: the market stays at equilibrium, with P and Q unchanged. A ceiling must be below equilibrium, or a floor above it, to create a shortage or surplus.',
      };
    }
  } else if (topic.key === 'tax') {
    focus = 'policy';
    if (taxActive) {
      prompt = {
        zh: '從量稅 t 令買家付嘅價 Pb 同賣家收嘅價 Ps 之間出現楔子。邊方承擔多啲稅負？',
        en: 'A per-unit tax drives a wedge between the price buyers pay (Pb) and the price sellers receive (Ps). Which side bears more of the burden?',
      };
      hint = {
        zh: '比較 |Ed| 同 Es；較缺乏彈性嘅一方承擔較多。',
        en: 'Compare |Ed| with Es: the less elastic side bears more.',
      };
      explanation = {
        zh: `稅後 Q↓；Pb↑、Ps↓；稅收 = t × Q；DWL = Q 與 Q* 之間失去嘅交易。消費者稅負 = (Pb − P*)Q；生產者稅負 = (P* − Ps)Q。${num ? ` 你而家：Pb = $${model.buyerPrice.toFixed(2)}、Ps = $${model.sellerPrice.toFixed(2)}、Q = ${model.q.toFixed(1)}、DWL = $${model.dwl.toFixed(2)}。` : ''}`,
        en: `The tax lowers Q; Pb rises and Ps falls; tax revenue = t × Q; DWL is the lost trade between Q and Q*. Consumer burden = (Pb − P*)Q; producer burden = (P* − Ps)Q.${num ? ` Now: Pb = $${model.buyerPrice.toFixed(2)}, Ps = $${model.sellerPrice.toFixed(2)}, Q = ${model.q.toFixed(1)}, DWL = $${model.dwl.toFixed(2)}.` : ''}`,
      };
    } else {
      prompt = {
        zh: '試下加一個從量稅。你估買家定賣家會承擔多啲？',
        en: 'Add a per-unit tax. Which side do you expect to bear more of the burden?',
      };
      hint = {
        zh: '稅負取決於相對彈性，唔係邊個「交稅」。',
        en: 'Incidence depends on relative elasticity, not on who formally pays the tax.',
      };
      explanation = {
        zh: '稅會令 Pb↑、Ps↓、Q↓；稅收 = t × Q；Q 與 Q* 之間失去嘅交易就係 DWL。較缺乏彈性嘅一方承擔較多稅負。',
        en: 'A tax raises Pb, lowers Ps, and lowers Q; tax revenue = t × Q; the lost trade between Q and Q* is DWL. The less elastic side bears more of the burden.',
      };
    }
  } else if (topic.key === 'subsidy') {
    focus = 'policy';
    if (subsidyActive) {
      prompt = {
        zh: '從量補貼 s 令買家付少啲、賣家收多啲。成交量會增加定減少？補貼利益又會偏向邊方？',
        en: 'A per-unit subsidy lowers what buyers pay and raises what sellers receive. Does quantity rise or fall? Which side gains more?',
      };
      hint = {
        zh: '補貼降低有效成本 → S 右移 → Pb↓、Ps↑、Q↑；利益偏向較缺乏彈性嘅一方。',
        en: 'A subsidy lowers effective cost, shifting S right: Pb↓, Ps↑, Q↑. The gain leans toward the less elastic side.',
      };
      explanation = {
        zh: `補貼後 Q↑；Pb↓、Ps↑；政府成本 = s × Q；Q* 至 Q 之間 MC > MB → DWL。${num ? ` 你而家：Pb = $${model.buyerPrice.toFixed(2)}、Ps = $${model.sellerPrice.toFixed(2)}、Q = ${model.q.toFixed(1)}、DWL = $${model.dwl.toFixed(2)}。` : ''}`,
        en: `The subsidy raises Q; Pb falls and Ps rises; government cost = s × Q; the extra units between Q* and Q have MC > MB, creating DWL.${num ? ` Now: Pb = $${model.buyerPrice.toFixed(2)}, Ps = $${model.sellerPrice.toFixed(2)}, Q = ${model.q.toFixed(1)}, DWL = $${model.dwl.toFixed(2)}.` : ''}`,
      };
    } else {
      prompt = {
        zh: '試下加一個從量補貼。補貼會令成交量增加定減少？',
        en: 'Add a per-unit subsidy. Does quantity rise or fall?',
      };
      hint = {
        zh: '補貼降低有效成本 → S 右移 → 買家價↓、賣家價↑、Q↑。',
        en: 'A subsidy lowers effective cost, shifting S right: buyer price↓, seller price↑, Q↑.',
      };
      explanation = {
        zh: '補貼後 Q↑；買家付少啲、賣家收多啲；政府成本 = s × Q；超額交易 Q* 至 Q 之間 MC > MB，造成 DWL。',
        en: 'Quantity rises; buyers pay less and sellers receive more; government cost = s × Q; on the extra units between Q* and Q, MC > MB, creating DWL.',
      };
    }
  } else if (topic.key === 'welfare') {
    focus = 'welfare';
    const view = ctx.areaView || 'components';
    if (view === 'cs') {
      prompt = {
        zh: 'CS 係邊個區域？如果價格上升，CS 會點變？',
        en: 'Which area is consumer surplus (CS)? What happens to CS when the price rises?',
      };
      hint = {
        zh: 'CS = 需求曲線 D 以下、買家付嘅價以上，去到成交量。',
        en: 'CS is below the demand curve D and above the price buyers pay, up to the quantity traded.',
      };
      explanation = {
        zh: `價格↑ → CS↓；價格↓ → CS↑。稅會令買家價↑，所以 CS 通常會縮細。${num ? ` 而家 CS = $${Number(model.cs).toFixed(2)}。` : ''}`,
        en: `A higher price lowers CS; a lower price raises it. A tax raises the buyer price, so CS usually falls.${num ? ` Now CS = $${Number(model.cs).toFixed(2)}.` : ''}`,
      };
    } else if (view === 'ps') {
      prompt = {
        zh: 'PS 係邊個區域？如果生產成本上升，PS 會點變？',
        en: 'Which area is producer surplus (PS)? What happens to PS when production costs rise?',
      };
      hint = {
        zh: 'PS = 賣家收嘅價以下、供應曲線 S 以上，去到成交量。',
        en: 'PS is below the price sellers receive and above the supply curve S, up to the quantity traded.',
      };
      explanation = {
        zh: `成本↑ → S 左移 → PS↓；價格↑ → PS↑。PS 唔等於扣除固定成本後嘅利潤。${num ? ` 而家 PS = $${Number(model.ps).toFixed(2)}。` : ''}`,
        en: `Higher costs shift S left and reduce PS; a higher price raises PS. PS is not profit after fixed costs.${num ? ` Now PS = $${Number(model.ps).toFixed(2)}.` : ''}`,
      };
    } else if (view === 'tss') {
      prompt = {
        zh: 'TSS 係邊個區域？而家有冇 DWL？',
        en: 'Which area is total social surplus (TSS)? Is there any DWL right now?',
      };
      hint = {
        zh: 'TSS = CS + PS + 稅收 − 補貼支出；有效率時 TSS 最大。',
        en: 'TSS = CS + PS + tax revenue − subsidy spending; it is maximised at the efficient quantity.',
      };
      explanation = {
        zh: `冇政策扭曲時 TSS = CS + PS，DWL = 0；稅、補貼或價格管制會令成交量偏離 Q*，產生 DWL。${num ? ` 而家 TSS = $${Number(model.totalSurplus).toFixed(2)}，DWL = $${Number(model.dwl).toFixed(2)}。` : ''}`,
        en: `Without a distortion TSS = CS + PS and DWL = 0; a tax, subsidy, or price control pushes quantity away from Q*, creating DWL.${num ? ` Now TSS = $${Number(model.totalSurplus).toFixed(2)}, DWL = $${Number(model.dwl).toFixed(2)}.` : ''}`,
      };
    } else if (view === 'government') {
      prompt = {
        zh: '政府稅收／補貼支出嘅矩形係邊個？消費者同生產者份額點分？',
        en: 'Which rectangle is tax revenue or subsidy spending? How are the consumer and producer shares split?',
      };
      hint = {
        zh: '矩形 = t × Q 或 s × Q；P* 將消費者份額同生產者份額分開。',
        en: 'The rectangle is t × Q or s × Q; P* divides the consumer share from the producer share.',
      };
      explanation = {
        zh: '消費者份額 = (Pb − P*)Q；生產者份額 = (P* − Ps)Q。呢啲份額同 CS/PS 嘅改變唔係同一回事。',
        en: 'Consumer share = (Pb − P*)Q; producer share = (P* − Ps)Q. These shares are not the same as the changes in CS and PS.',
      };
    } else if (view === 'dwl') {
      prompt = {
        zh: 'DWL 係邊個三角形？點解會有無謂損失？',
        en: 'Which triangle is deadweight loss (DWL)? Why does the loss arise?',
      };
      hint = {
        zh: 'DWL = Q 與 Q* 之間，邊際利益 MB 同邊際成本 MC 嘅差距。',
        en: 'DWL is the gap between marginal benefit (MB) and marginal cost (MC) between Q and Q*.',
      };
      explanation = {
        zh: `當成交量偏離 Q*，原本互利嘅交易消失，TSS 減少，差額就係 DWL。${num ? ` 而家 DWL = $${Number(model.dwl).toFixed(2)}。` : ''}`,
        en: `When quantity moves away from Q*, mutually beneficial trades disappear and TSS falls; the difference is DWL.${num ? ` Now DWL = $${Number(model.dwl).toFixed(2)}.` : ''}`,
      };
    } else if (view === 'revenue') {
      prompt = {
        zh: 'TR = P × Q。價格上升一定令 TR 上升嗎？',
        en: 'TR = P × Q. Does a price rise always raise total revenue?',
      };
      hint = {
        zh: '取決於需求彈性：|Ed| > 1 時，價格↓令 TR↑；|Ed| < 1 時，價格↑令 TR↑。',
        en: 'It depends on elasticity: with |Ed| > 1, a price cut raises TR; with |Ed| < 1, a price rise raises TR.',
      };
      explanation = {
        zh: '彈性需求（|Ed| > 1）同價格反向；缺乏彈性（|Ed| < 1）同價格同向；單位彈性（|Ed| = 1）時 TR 最大。',
        en: 'Elastic demand (|Ed| > 1) moves opposite to price; inelastic demand (|Ed| < 1) moves with price; unit elastic demand (|Ed| = 1) maximises TR.',
      };
    } else {
      prompt = {
        zh: 'CS、PS、稅收同 DWL 分別喺邊？',
        en: 'Where are CS, PS, tax revenue, and DWL?',
      };
      hint = {
        zh: '藍色係 CS，綠色係 PS，中間矩形係稅收，黃色係 DWL。',
        en: 'Blue is CS, green is PS, the middle rectangle is tax revenue, and amber is DWL.',
      };
      if (controlBinding) {
        explanation = {
          zh: '價格管制下，成交量跌到較短嗰邊；CS 同 PS 只計實際成交嘅單位，失去嘅交易就係 DWL。',
          en: 'Under a price control, quantity falls to the short side; CS and PS cover only the units actually traded, and the lost trades are DWL.',
        };
      } else if (ctx.policy === 'tax') {
        explanation = {
          zh: '藍色 CS、綠色 PS、中間矩形稅收；三者加埋係 TSS，黃色三角形係 DWL。',
          en: 'Blue CS, green PS, the middle rectangle is tax revenue; together they form TSS, and the amber triangle is DWL.',
        };
      } else if (ctx.policy === 'subsidy') {
        explanation = {
          zh: '補貼下 CS 同 PS 會重疊；要睇 TSS 就要減政府支出。Q* 之後嘅超額交易造成 DWL。',
          en: 'Under a subsidy CS and PS overlap; subtract government spending to get TSS. Extra units beyond Q* create DWL.',
        };
      } else {
        explanation = {
          zh: 'CS 係 D 以下、價格以上；PS 係價格以下、S 以上；兩者加埋係 TSS。冇政策扭曲時 DWL = 0。',
          en: 'CS is below D and above price; PS is below price and above S; together they form TSS. Without a distortion, DWL = 0.',
        };
      }
    }
  } else {
    // overview
    focus = 'both';
    if (controlBinding) {
      prompt = {
        zh: '而家有一個綁定嘅價格管制。你見到成交量係由 Qd 定 Qs 決定？點解？',
        en: 'A binding price control is active. Is the quantity traded set by Qd or Qs? Why?',
      };
      hint = {
        zh: '成交只可以係較短嗰邊：上限 → Qs；下限 → Qd。',
        en: 'Only the short side can trade: a ceiling gives Qs; a floor gives Qd.',
      };
      explanation = {
        zh: '價格管制令市場價格唔可以調整到均衡，成交量由較短嗰邊決定，所以會出現短缺或盈餘，並產生 DWL。',
        en: 'A price control stops the price from clearing the market, so the short side sets quantity; a shortage or surplus appears, and DWL results.',
      };
    } else if (taxActive || subsidyActive) {
      prompt = {
        zh: '而家有一個政策楔子。買家價同賣家價邊個高？成交量同均衡比較會點？',
        en: 'A policy wedge is active. Which is higher, the buyer price or the seller price? How does quantity compare with equilibrium?',
      };
      hint = {
        zh: '稅：Pb > Ps，Q↓；補貼：Ps > Pb，Q↑。',
        en: 'Tax: Pb > Ps and Q falls. Subsidy: Ps > Pb and Q rises.',
      };
      explanation = {
        zh: '政策楔子令買家價同賣家價分開，成交量偏離 Q*，造成 DWL。用右邊嘅稅／補貼主題可以逐步拆解。',
        en: 'A policy wedge separates the buyer and seller prices, pushing quantity away from Q*, which creates DWL. Use the tax or subsidy topic to break it down.',
      };
    } else if (demandShift || supplyShift) {
      prompt = {
        zh: '邊條曲線移動咗？均衡價同均衡量嘅方向係咩？',
        en: 'Which curve moved? What are the directions of equilibrium price and quantity?',
      };
      hint = {
        zh: '先分清楚係曲線移動（shift）定沿線移動（movement），再追蹤新交點。',
        en: 'First decide whether it is a shift or a movement along the curve, then trace the new intersection.',
      };
      explanation = {
        zh: '需求↑ → P↑、Q↑；需求↓ → P↓、Q↓。供應↑ → P↓、Q↑；供應↓ → P↑、Q↓。',
        en: 'Demand up → P↑, Q↑; demand down → P↓, Q↓. Supply up → P↓, Q↑; supply down → P↑, Q↓.',
      };
    } else {
      prompt = {
        zh: '而家市場喺均衡點 E₀。買家願意付嘅最高價同賣家要求嘅最低價喺邊裏相等？',
        en: 'The market is at equilibrium E₀. Where do the buyer’s willingness to pay and the seller’s minimum acceptable price meet?',
      };
      hint = {
        zh: '睇 D 同 S 嘅交點：嗰點嘅 P 同 Q 就係均衡價同均衡量。',
        en: 'Look at the intersection of D and S: its P and Q are the equilibrium price and quantity.',
      };
      explanation = {
        zh: '均衡喺 D 同 S 相交：MB = MC，Qd = Qs，市場冇短缺或盈餘。CS 係 D 以下、價格以上；PS 係價格以下、S 以上。',
        en: 'Equilibrium is where D and S intersect: MB = MC and Qd = Qs, so there is no shortage or surplus. CS is below D and above price; PS is below price and above S.',
      };
    }
  }

  return {
    topic: topic.key,
    topicLabel: { zh: topic.zh, en: topic.en },
    glyph: topic.glyph,
    prompt,
    hint,
    explanation,
    status: statusLine(ctx),
    focus,
  };
}
