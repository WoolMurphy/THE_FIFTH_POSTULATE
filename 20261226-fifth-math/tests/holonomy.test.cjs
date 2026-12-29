'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const g = require('..');
const tau = 2 * Math.PI;
function near(a, b, tol = 3e-12) {
  assert.ok(Math.abs(a - b) < tol, a + ' vs ' + b);
}

test('lattice solutions have globally least whole-loop edge cost by independent enumeration', () => {
  for (const [p, q] of [[3,7], [5,4], [4,5], [7,3], [5,5], [8,8], [12,6], [13,7]]) {
    const original = -g.tilingMetrics(p, q).area;
    const dual = -g.tilingMetrics(q, p).area;
    for (const network of ['primal', 'dual', 'both']) {
      const lattice = g.holonomyLattice(p, q, network);
      const limitP = network === 'dual' ? 0 : q, limitD = network === 'primal' ? 0 : p;
      const minimum = new Map();
      for (let i = -limitP; i <= limitP; i++) for (let j = -limitD; j <= limitD; j++) {
        const phase = g.wrapAngle(i * original + j * dual);
        const residue = Math.round(phase / lattice.quantum);
        near(phase, residue * lattice.quantum);
        const index = (residue + lattice.order) % lattice.order;
        const cost = p * Math.abs(i) + q * Math.abs(j);
        minimum.set(index, Math.min(cost, minimum.get(index) ?? Infinity));
      }
      assert.equal(minimum.size, lattice.order);
      for (let t = 0; t < lattice.order; ++t) {
        const solution = lattice.solve(t - 2 * lattice.order);
        assert.equal(solution.index, t);
        assert.equal(solution.edges, minimum.get(t));
        near(g.wrapAngle(solution.angle - (solution.primalLoops * original + solution.dualLoops * dual)), 0);
        if (network === 'primal') assert.equal(solution.dualLoops, 0);
        if (network === 'dual') assert.equal(solution.primalLoops, 0);
      }
    }
  }
});

test('the 5,4 lattice angle pi/10 is realized by two geometric loops and retraced connectors', () => {
  const {primalLoops, dualLoops} = g.holonomyLattice(5, 4, 'both').nearest(Math.PI / 10);
  assert.equal(primalLoops, -1); assert.equal(dualLoops, 1);
  const t = g.createTiling(), o = g.origin, a = t.vertices[0];
  const dual = g.regularPolygon(a, 4, t.metrics.circumradius, g.bearing(a, o));
  const path = [o, ...t.vertices.slice().reverse(), t.vertices[4], o, ...dual, o];
  let angle = 0;
  for (let i = 1; i < path.length; i++) angle = g.transportAngle(path[i - 1], path[i], angle);
  near(angle, Math.PI / 10);
  near(g.holonomy(path).angle, Math.PI / 10);
  near(g.holonomyLattice(5, 4, 'dual').nearest(Math.PI / 10).error, -Math.PI / 10);
});

test('large tiling orders stay integral for positive and negative target indices', () => {
  for (const [p, q] of [[1024,1023], [1009,997], [3,1024]]) {
    const h = g.holonomyLattice(p, q, 'both');
    for (const target of [Number.MAX_SAFE_INTEGER, -1, 0, 19, 557, 25531]) {
      const {primalLoops, dualLoops, index} = h.solve(target);
      const r = BigInt(primalLoops) * BigInt(h.primal) + BigInt(dualLoops) * BigInt(h.dual);
      assert.equal((r - BigInt(index)) % BigInt(h.order), 0n);
      assert.equal((r - BigInt(target)) % BigInt(h.order), 0n);
    }
  }
});

test('self-intersections count oriented area without reducing the sum to one revolution', () => {
  for (const k of [.5, 1, 3]) {
    const h = g.create({curvature: -k * k});
    const center = {x: -.2, y: .3};
    const a = h.regularForHolonomy(center, 6, -2 * tau + .2, .1).vertices;
    near(h.holonomy(a).rotation, -2 * tau + .2, 5e-12);
    near(h.pathTransport([...a, ...a], .3, true).heading, .7, 1e-11);
    assert.equal(h.containsPoint([...a, ...a], center, {rule: 'evenodd', exact: true}), false);
    assert.equal(h.locatePoint([...a, ...a], center, {exact: true}).winding, 2);
    near(h.signedArea([...a, ...a.slice().reverse()]), 0);
    assert.equal(h.locatePoint(a, a[3], {exact: true}).location, 'boundary');
    assert.equal(h.containsPoint(a, a[3], {boundary: false}), false);
    assert.throws(() => h.regularForHolonomy(center, 4, tau), RangeError);
    assert.throws(() => h.regularForHolonomy(center, 6, 0), RangeError);
    assert.throws(() => h.locatePoint(a, center, {exact: true, tolerance: .001}), RangeError);
  }
});

test('inverse star | tune winding and angle independently of center and curvature', () => {
  for (const k of [.03,1,3]) for (const [p,q] of [[2,5],[3,7],[3,10]]) {
    const m = g.create({curvature: -(k*k)}), center = {x:-.11,y:.21};
    for (const sign of [-1,1]) {
      const rotation = sign * .73 * Math.PI * (q-2*p);
      const {vertices:v,radius} = m.regularForHolonomy(center,q,rotation,.53,p);
      const length = m.distance(v[0],v[1]), w = m.closedWalk(length,-sign*p,q);
      near(m.holonomy(v).rotation, rotation, 1e-12);
      near(w.radius, radius, 5e-11);
      assert.equal(m.locatePoint(v,center,{exact:true}).winding,-sign*p);
      const state = m.pose(v[0],m.bearing(v[0],v[1]));
      for (let i=0;i<q;i++) near(m.distance(v[i],w.at(i,state).point)*k,0,1e-11);
    }
  }
  assert.throws(()=>g.regularForHolonomy(g.origin,5,Math.PI,0,2),RangeError);
  assert.throws(()=>g.regularForHolonomy(g.origin,6,-1,0,2),RangeError);
  assert.throws(()=>g.regularForHolonomy(g.origin,4,-1,0,2),RangeError);
});

test('the signed area of a designed star matches its Gauss-Bonnet turn excess', () => {
  for (const [p,q] of [[1,3], [2,5], [-4,9], [5,13], [-10,26]]) {
    const h = g.create({curvature: -4}), design = h.closedWalk(.8, p, q);
    const pose = h.pose({x: .1, y: -.2}, 1.3);
    const vertices = Array.from({length: design.period}, (_, i) => design.at(i, pose).point);
    near(h.signedArea(vertices), design.signedArea);
    near(4 * design.signedArea, design.period * design.turn - design.winding * tau);
    near(h.distance(vertices.at(-1), vertices[0]), .8);
    assert.deepEqual(design.at(-design.period, pose), pose);
    assert.deepEqual(design.at(design.period * 123456, pose), pose);
  }
});
