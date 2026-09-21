import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateMarket, curveParameters, initialDemand, initialSupply, welfareRegions } from '../src/economics.js';

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-7, `${actual} ≠ ${expected}`);
const curve = { elasticity: 1, shift: 0 };

test('symmetric market has known prices and triangular surpluses', () => {
  const m = calculateMarket(curve, curve);
  near(m.q, 50);
  near(m.buyerPrice, 72);
  near(m.cs, 1800);
  near(m.ps, 1800);
  near(m.totalSurplus, 3600);
  near(m.dwl, 0);
});

test('tax lowers quantity, splits incidence, and loses the welfare triangle', () => {
  const m = calculateMarket(curve, curve, 'tax', 28.8);
  near(m.q, 40);
  near(m.buyerPrice, 86.4);
  near(m.sellerPrice, 57.6);
  near(m.buyerBurden, 576);
  near(m.sellerBurden, 576);
  near(m.transfer, 1152);
  near(m.totalSurplus, 3456);
  near(m.dwl, 144);
});

test('subsidy expands trade and nets government cost out of welfare', () => {
  const m = calculateMarket(curve, curve, 'subsidy', 28.8);
  near(m.q, 60);
  near(m.buyerPrice, 57.6);
  near(m.sellerPrice, 86.4);
  near(m.buyerBenefit, 792);
  near(m.sellerBenefit, 792);
  near(m.transfer, -1728);
  near(m.totalSurplus, 3456);
  near(m.dwl, 144);
  near(m.buyerSubsidyShare, 864);
  near(m.sellerSubsidyShare, 864);
  near(m.buyerSubsidyShare + m.sellerSubsidyShare, -m.transfer);
  assert.notEqual(m.buyerSubsidyShare, m.buyerBenefit);
});

function polygonArea(points) {
  return Math.abs(points.reduce((sum, [x,y], i) => {
    const [nx,ny] = points[(i+1)%points.length];
    return sum + x*ny - nx*y;
  }, 0)/2);
}

test('every shaded economic region matches its reported amount across slider extremes', () => {
  for (const ed of [.2,.8,1,2.4]) for (const es of [.2,.8,1,2.4]) {
    for (const ds of [-20,0,20]) for (const ss of [-20,0,20]) {
      for (const policy of ['none','tax','subsidy']) for (const amount of [0,15,30]) {
        const m=calculateMarket({elasticity:ed,shift:ds},{elasticity:es,shift:ss},policy,amount);
        const r=welfareRegions(m);
        near(polygonArea(r.cs),m.cs);
        near(polygonArea(r.ps),m.ps);
        near(polygonArea(r.transfer),Math.abs(m.transfer));
        near(polygonArea(r.tssPositive)-polygonArea(r.tssNegative),m.totalSurplus);
        near(polygonArea(r.dwl),m.dwl);
        if(policy==='tax') {
          near(polygonArea(r.buyerIncidence),m.buyerBurden);
          near(polygonArea(r.sellerIncidence),m.sellerBurden);
        }
        if(policy==='subsidy') {
          near(polygonArea(r.buyerIncidence),m.buyerSubsidyShare);
          near(polygonArea(r.sellerIncidence),m.sellerSubsidyShare);
        }
      }
    }
  }
});

test('polygon surplus agrees with independent numerical integration', () => {
  for (const policy of ['none','tax','subsidy']) {
    const m=calculateMarket(initialDemand,initialSupply,policy,24);
    const regions=welfareRegions(m);
    let cs=0,ps=0,net=0;
    const steps=100000, width=m.q/steps;
    for(let i=0;i<steps;i++) {
      const q=(i+.5)*width;
      const willingness=m.da-m.db*q;
      const cost=Math.max(0,m.sa+m.sb*q);
      cs+=(willingness-m.buyerPrice)*width;
      ps+=(m.sellerPrice-cost)*width;
      net+=(willingness-cost)*width;
    }
    near(polygonArea(regions.cs),cs);
    near(polygonArea(regions.ps),ps);
    near(polygonArea(regions.tssPositive)-polygonArea(regions.tssNegative),net);
  }
});

test('prohibitive tax with a zero-cost supply segment loses a kinked area, not an intercept triangle', () => {
  const m=calculateMarket(initialDemand,initialSupply,'tax',200);
  near(m.q,0);
  const r=welfareRegions(m);
  near(polygonArea(r.dwl),m.baseTotal);
  near(polygonArea(r.cs),0);
  near(polygonArea(r.ps),0);
  assert.ok(r.dwl.some(([q,p])=>q===m.supplyZero && p===0));
});

test('a tax equilibrium on the zero-cost supply segment satisfies the wedge', () => {
  const m=calculateMarket(initialDemand,initialSupply,'tax',130);
  assert.ok(m.q>0 && m.q<m.supplyZero);
  near(m.sellerPrice,0);
  near(m.buyerPrice,130);
  near(m.cs+m.ps+m.transfer,m.totalSurplus);
  near(polygonArea(welfareRegions(m).dwl),m.dwl);
});

test('higher elasticity flattens the curve and shifts tax incidence away', () => {
  assert.ok(curveParameters({ ...curve, elasticity: 2 }, 'demand').slope < curveParameters(curve, 'demand').slope);
  const m = calculateMarket({ ...curve, elasticity: 2 }, curve, 'tax', 20);
  assert.ok(m.buyerBurden < m.sellerBurden);
  near(m.buyerBurden + m.sellerBurden, m.transfer);
});

test('higher demand raises price and quantity; higher supply lowers price', () => {
  const demandShift = calculateMarket({ ...curve, shift: 10 }, curve);
  assert.ok(demandShift.buyerPrice > 72 && demandShift.q > 50);
  const supplyShift = calculateMarket(curve, { ...curve, shift: -10 });
  assert.ok(supplyShift.buyerPrice < 72 && supplyShift.q > 50);
});

test('producer surplus integrates the zero cost floor', () => {
  const m = calculateMarket(initialDemand, initialSupply);
  near(m.q, 50);
  near(m.ps, 2160);
  near(m.cs, 1800 / 1.1);
});

test('prohibitive tax produces no trade or transfers', () => {
  const m = calculateMarket({ elasticity: 2.4, shift: -20 }, { elasticity: 2.4, shift: 20 }, 'tax', 30);
  near(m.q, 0);
  near(m.cs, 0);
  near(m.ps, 0);
  near(m.transfer, 0);
  near(m.dwl, m.baseTotal);
});

test('slider extremes obey welfare accounting and do not cap quantity at chart bounds', () => {
  for (const ed of [.2, .8, 2.4]) for (const es of [.2, .8, 2.4]) {
    for (const ds of [-20, 20]) for (const ss of [-20, 20]) {
      for (const policy of ['none', 'tax', 'subsidy']) for (const amount of [0, 30]) {
        const m = calculateMarket({ elasticity: ed, shift: ds }, { elasticity: es, shift: ss }, policy, amount);
        near(m.totalSurplus, m.cs + m.ps + m.transfer);
        assert.ok(m.cs >= 0 && m.ps >= 0 && m.dwl >= 0);
        if (m.q > 0) {
          near(m.buyerPrice - m.sellerPrice, policy === 'tax' ? amount : policy === 'subsidy' ? -amount : 0);
          near(m.dwl, .5 * (m.db + m.sb) * (m.q - m.qBase) ** 2);
        }
      }
    }
  }
  const expanded = calculateMarket({ elasticity: 2.4, shift: 20 }, { elasticity: 2.4, shift: -20 }, 'subsidy', 30);
  assert.ok(expanded.q > 100);
});
