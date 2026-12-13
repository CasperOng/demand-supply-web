import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateMarket, welfareRegions } from '../src/economics.js';
import { applyPriceControl } from '../src/price-control.js';
import { TOPICS, topicPreset, getGuidance } from '../src/guidance.js';

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-7, `${actual} ≠ ${expected}`);
const polygonArea = (points) => Math.abs(points.reduce((sum, [x, y], i) => {
  const [nx, ny] = points[(i + 1) % points.length];
  return sum + x * ny - nx * y;
}, 0) / 2);

const symmetric = { elasticity: 1, shift: 0 };
const baseline = calculateMarket(symmetric, symmetric);

function context(overrides = {}) {
  const base = {
    topic: 'overview',
    examMode: true,
    areaView: 'components',
    policy: 'none',
    policyAmount: 0,
    demand: { elasticity: 1.1, shift: 0 },
    supply: { elasticity: 0.8, shift: 0 },
    model: baseline,
    baseline,
  };
  return { ...base, ...overrides };
}

test('every topic returns a complete bilingual guidance object', () => {
  for (const topic of TOPICS) {
    const g = getGuidance(context({ topic: topic.key }));
    assert.equal(g.topic, topic.key);
    for (const key of ['prompt', 'hint', 'explanation']) {
      assert.ok(g[key].zh.trim().length > 0, `${topic.key}.${key}.zh is empty`);
      assert.ok(g[key].en.trim().length > 0, `${topic.key}.${key}.en is empty`);
    }
    assert.ok(g.status.zh.length > 0 && g.status.en.length > 0);
  }
});

test('tax guidance is about incidence and DWL, not curve shifts', () => {
  const g = getGuidance(context({ topic: 'tax', policy: 'tax', policyAmount: 12 }));
  assert.match(g.prompt.zh, /稅負/);
  assert.match(g.hint.zh, /彈性/);
  assert.match(g.explanation.zh, /DWL/);
  assert.doesNotMatch(g.hint.zh, /沿線移動/);
  assert.doesNotMatch(g.hint.en, /movement along/i);
});

test('a binding ceiling asks about the shortage and names Qd, Qs, and DWL', () => {
  const model = applyPriceControl(baseline, 'ceiling', 50);
  const g = getGuidance(context({ topic: 'price-control', model }));
  assert.match(g.prompt.zh, /短缺/);
  assert.match(g.explanation.zh, /Qd/);
  assert.match(g.explanation.zh, /Qs/);
  assert.match(g.explanation.zh, /DWL/);
  assert.doesNotMatch(g.hint.zh, /沿線移動/);
  assert.doesNotMatch(g.hint.en, /movement along/i);
});

test('a binding floor asks about the surplus', () => {
  const model = applyPriceControl(baseline, 'floor', 90);
  const g = getGuidance(context({ topic: 'price-control', model }));
  assert.match(g.prompt.zh, /盈餘/);
  assert.match(g.explanation.zh, /Qs − Qd|盈餘/);
});

test('demand and supply guidance name the correct direction', () => {
  const demand = getGuidance(context({
    topic: 'demand',
    demand: { elasticity: 1.1, shift: 15 },
    model: calculateMarket({ elasticity: 1.1, shift: 15 }, { elasticity: 0.8, shift: 0 }),
  }));
  assert.match(demand.prompt.zh, /右移/);
  assert.match(demand.explanation.zh, /P↑/);
  assert.match(demand.explanation.zh, /Q↑/);

  const supply = getGuidance(context({
    topic: 'supply',
    supply: { elasticity: 0.8, shift: -15 },
    model: calculateMarket({ elasticity: 1.1, shift: 0 }, { elasticity: 0.8, shift: -15 }),
  }));
  assert.match(supply.prompt.zh, /右移/);
  assert.match(supply.explanation.zh, /P↓/);
  assert.match(supply.explanation.zh, /Q↑/);
});

test('welfare guidance follows the active area view', () => {
  const g = getGuidance(context({ topic: 'welfare', areaView: 'dwl' }));
  assert.match(g.prompt.zh, /DWL/);
  assert.doesNotMatch(g.hint.zh, /沿線移動/);
});

test('exam mode status uses symbols and never a dollar sign; numerical mode shows values', () => {
  const exam = getGuidance(context({ examMode: true }));
  assert.doesNotMatch(exam.status.zh, /\$/);
  assert.doesNotMatch(exam.status.en, /\$/);
  const numeric = getGuidance(context({
    examMode: false,
    model: calculateMarket({ elasticity: 1.1, shift: 0 }, { elasticity: 0.8, shift: 0 }),
  }));
  assert.match(numeric.status.zh, /\$/);
});

test('topic presets are complete and the price-control preset is a binding ceiling', () => {
  for (const topic of TOPICS) {
    const preset = topicPreset(topic.key);
    for (const key of ['demandElasticity', 'demandShift', 'supplyElasticity', 'supplyShift', 'policy', 'policyAmount', 'priceControl', 'priceControlLevel', 'areaView']) {
      assert.ok(key in preset, `${topic.key} preset is missing ${key}`);
    }
  }
  const pc = topicPreset('price-control');
  assert.equal(pc.priceControl, 'ceiling');
  assert.ok(pc.priceControlLevel < 72);
});

test('a binding ceiling sets quantity to the short side and prices it at the ceiling', () => {
  const model = applyPriceControl(baseline, 'ceiling', 50);
  assert.equal(model.control.binding, true);
  assert.equal(model.control.type, 'ceiling');
  near(model.q, Math.min(model.control.qd, model.control.qs));
  near(model.buyerPrice, 50);
  near(model.sellerPrice, 50);
  assert.ok(model.control.shortage > 0);
  near(model.control.shortage, model.control.qd - model.control.qs);
});

test('a binding floor sets quantity to the demand side and creates a surplus', () => {
  const model = applyPriceControl(baseline, 'floor', 90);
  assert.equal(model.control.binding, true);
  near(model.q, Math.min(model.control.qd, model.control.qs));
  near(model.buyerPrice, 90);
  near(model.sellerPrice, 90);
  assert.ok(model.control.surplus > 0);
});

test('non-binding controls leave the market at its free equilibrium', () => {
  const ceiling = applyPriceControl(baseline, 'ceiling', 90);
  assert.equal(ceiling.control.binding, false);
  near(ceiling.q, baseline.q);
  near(ceiling.buyerPrice, baseline.buyerPrice);

  const floor = applyPriceControl(baseline, 'floor', 50);
  assert.equal(floor.control.binding, false);
  near(floor.q, baseline.q);
});

test('price-control welfare regions match the reported CS, PS, and DWL', () => {
  for (const [type, level] of [['ceiling', 40], ['ceiling', 60], ['floor', 84], ['floor', 100]]) {
    const model = applyPriceControl(baseline, type, level);
    if (!model.control.binding) continue;
    const regions = welfareRegions(model);
    near(polygonArea(regions.cs), model.cs);
    near(polygonArea(regions.ps), model.ps);
    near(polygonArea(regions.dwl), model.dwl);
  }
});

test('price controls respect the zero-cost supply segment', () => {
  const zeroFloorMarket = calculateMarket(
    { elasticity: 1.1, shift: 0 },
    { elasticity: 0.8, shift: 0 },
  );
  assert.ok(zeroFloorMarket.supplyZero > 0);
  const model = applyPriceControl(zeroFloorMarket, 'ceiling', 10);
  assert.equal(model.control.binding, true);
  assert.ok(model.control.qs > 0);
  assert.ok(model.q > 0);
  assert.ok(model.dwl > 0);
});
