'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const g = require('..');
const near = (a,b,e) => assert.ok(Math.abs(a-b) <= e, a + ' vs ' + b);

// Direct frame transport in one small chart: no Chebyshev / inverse solver.
function walk(m, s, a, n) {
  let p = m.pose({x:.11,y:-.2}, .7);
  const origin = p.point, d = [];
  for (let i=0;i<n;i++) {
    p = m.turn(m.advance(p,s),a);
    d.push(m.distance(origin,p.point));
  }
  return d;
}

test('measurement | closure bounds use both common calibration extremes', () => {
  for (const k of [.25,1,1.75]) for (const n of [3,4,6]) {
    const model = g.create({curvature: -(k**2)}), angle = 5.9/n, s = .71;
    const d = walk(model,s,angle,n).at(-1);
    const e = {step: .002, turn: .003, distance: .0003};
    const box = g.closureBounds(s,n,d,e,-angle);
    assert.ok(box.k[0] <= k && k <= box.k[1]);
    for (const a of [angle-e.turn,angle,angle+e.turn]) for (const b of [s-e.step,s,s+e.step]) {
      for (const f of [-1,1]) {
        try {
          const p = g.inferClosure(b,n,d + f*e.distance,a);
          assert.ok(box.k[0] <= p.k && p.k <= box.k[1]);
        } catch(err) {
          if (d + f*e.distance >= b*Math.sin(n*a/2)/Math.sin(a/2)) throw err;
        }
      }
    }
  }
  assert.equal(g.closureBounds(1,4,5),null);
  assert.equal(g.closureBounds(1,4,.1,{},0),null);
  assert.deepEqual(g.closureBounds(1,4,4,{},0).k,[0,Infinity]);
  assert.throws(() => g.closureBounds(1,4,1,{turn:.01}),RangeError);
  assert.throws(() => g.closureBounds(1,4,1,{step:1}),RangeError);
});

test('measurement | two distances recover an unknown turn, signs are indistinguishable', () => {
  for (const k of [.1,.4,1,2]) for (const s of [.3,1]) {
    const m = g.create({curvature: -(k**2)});
    for (const a of [.37,1.2,2.4,2.89]) {
      const [,v,w] = walk(m,s,a,3), [,v2,w2] = walk(m,s,-a,3);
      near(v,v2,5e-14); near(w,w2,5e-14);
      const z = g.inferThreeStep(s,v,w);
      assert.equal(z.status,'negative');
      near(z.k,k,5e-11);
      near(z.absTurn,a,5e-11);
      const box = g.threeStepBounds(s,v,w,{d2:1e-6,d3:2e-6});
      assert.ok(box.k[0] <= k && k <= box.k[1]);
      // Unlocked turning angles can mimic the same measurements in R^2.
      const t1 = 2*Math.acos(v/(2*s)), t2 = Math.acos((w*w-v*v-s*s)/(2*v*s))-t1/2;
      near(s*Math.hypot(1+Math.cos(t1)+Math.cos(t1+t2), Math.sin(t1)+Math.sin(t1+t2)),w,1e-12);
    }
  }
});

test('measurement | three-step branch, saturation and impossibility are distinct', () => {
  for (const [d2,d3,reason] of [[0,1,'backtrack'],[1,0,'triangle'],[2,3,'straight']]) {
    const x = g.inferThreeStep(1,d2,d3);
    assert.equal(x.status,'unidentifiable');
    assert.equal(x.reason,reason);
    assert.deepEqual(g.threeStepBounds(1,d2,d3).k,[0,Infinity]);
    assert.throws(() => g.inferThreeStep(1,d2,d3+.5),RangeError);
    assert.equal(g.threeStepBounds(1,d2,d3+.5),null);
  }
  for (const r of [.45,.9,1.5,1.95]) {
    const m = Math.abs(r*r-1), M = r+Math.abs(r-1);
    assert.equal(g.inferThreeStep(1,r,m).status,'flat-limit');
    assert.throws(() => g.inferThreeStep(1,r,m/2),RangeError);
    assert.throws(() => g.inferThreeStep(1,r,M),RangeError);
    const h = g.inferThreeStep(1,r,m+(M-m)*.5);
    assert.ok(h.k > 0);
  }
  const box = g.threeStepBounds(1,1,.5,{d2:.05});
  assert.ok(box.k[0] > 4 && box.k[1] === Infinity);
});
