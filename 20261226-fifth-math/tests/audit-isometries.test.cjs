'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const g = require('../geometry.js');
const ref = require('../tools/audit-oracle.cjs');

const O = { x: 0, y: 0 };
const points = [O, { x: 0.3, y: -0.2 }, { x: -0.63, y: 0.12 },
  { x: 0.4, y: 0.55 }, { x: -0.16, y: -0.76 }];
const near = (a, b, tol = 8e-15) =>
  assert.ok(Math.abs(a - b) < tol, a + ' vs ' + b + ' +/- ' + tol);
const nearPoint = (a, b, tol) => { near(a.x, b.x, tol); near(a.y, b.y, tol); };
const nearAngle = (a, b, tol = 2e-13) =>
  near(Math.atan2(Math.sin(a - b), Math.cos(a - b)), 0, tol);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] - a[2] * b[2];
const plus = (u, v, scale = 1) => u.map((x, i) => x + scale * v[i]);
const times = (u, scale) => u.map(x => x * scale);
const project = ([x, y, t]) => ({ x: x / (1 + t), y: y / (1 + t) });
function basis(p) {
  const { h, ex, ey, m } = ref.frame(p);
  return [ex, ey, h].map(column => column.map(x => ref.roundRatio(x, m)));
}
function ambient(f) {
  const [x, y, t] = basis(f.point);
  const c = Math.cos(f.heading), s = Math.sin(f.heading);
  const col1 = plus(times(x, c), y, s);
  const col2 = times(plus(times(y, c), x, -s), f.orientation);
  const apply = ([a, b, d]) => plus(plus(times(col1, a), col2, b), t, d);
  return { columns: [col1, col2, t], apply };
}

test('audit / action on all three frame columns detects row/column or parity swaps', () => {
  for (const point of points) for (const orientation of [-1, 1]) {
    for (const yaw of [0, 0.42, -2.23, Math.PI]) {
      const f = g.isometry(point, yaw, orientation);
      const oracle = ambient(f);
      const matrix = g.toLorentzMatrix(f);
      const reconstructed = g.fromLorentzMatrix(matrix);
      assert.equal(reconstructed.orientation, orientation);
      nearPoint(reconstructed.point, point);
      nearAngle(reconstructed.heading, yaw);
      for (let i = 0; i < 3; ++i) for (let j = 0; j < 3; ++j) {
        near(matrix[3 * i + j], oracle.columns[j][i]);
      }
      for (const p of points) {
        const [x, y, h] = basis(p);
        const q = project(oracle.apply(h));
        nearPoint(g.apply(f, p), q);
        const [u, v] = basis(q);
        const w = oracle.apply(plus(times(x, 0.8), y, -0.6));
        const expected = Math.atan2(dot(v, w), dot(u, w));
        nearAngle(g.applyAngle(f, p, Math.atan2(-0.6, 0.8)), expected);
        nearPoint(g.applyVector(f, p, { x: 4, y: -3 }),
          { x: 5 * Math.cos(expected), y: 5 * Math.sin(expected) }, 2e-12);
        if (orientation > 0) {
          nearPoint(g.fromLocal(point, p, yaw), q);
          nearPoint(g.toLocal(point, q, yaw), p);
        }
      }
    }
  }
});

test('audit / function composition order, anti-isometry parity, inverse and frame derivatives', () => {
  for (const e of [-1, 1]) for (const d of [-1, 1]) {
    const outer = g.isometry(points[1], -1.1, d);
    const inner = g.isometry(points[3], 1.8, e);
    const f = g.compose(outer, inner);
    const F = ambient(outer), G = ambient(inner);
    const inv = g.inverse(f);
    assert.equal(f.orientation, e * d);
    assert.equal(inv.orientation, e * d);
    for (const p of points) {
      const q = project(F.apply(G.apply(basis(p)[2])));
      nearPoint(g.apply(f, p), q);
      nearPoint(g.apply(inv, q), p, 3e-14);
      const state = g.applyPose(f, { point: p, heading: -1.9 });
      nearPoint(state.point, q);
      nearAngle(g.applyAngle(inv, q, state.heading), -1.9);
      const a = g.apply(f, points[1]), b = g.apply(f, points[4]);
      nearAngle(g.applyAngle(f, points[1], ref.bearing(points[1], points[4])),
        ref.bearing(a, b));
    }
  }
});

test('audit / line reflection matches a Lorentz Householder map off the origin', () => {
  for (const d of [0, 0.8, 1.6]) for (const yaw of [0, 1.95]) {
    const C = Math.cosh(d), S = Math.sinh(d);
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const normal = [C * c, C * s, S], foot = [S * c, S * s, C], tangent = [-s, c, 0];
    const onLine = t => project(plus(times(foot, Math.cosh(t)), tangent, Math.sinh(t)));
    const f = g.reflectLine(onLine(-0.7), onLine(0.5));
    assert.equal(f.orientation, -1);
    for (const p of points) {
      const h = basis(p)[2];
      const expected = project(plus(h, normal, -2 * dot(h, normal)));
      nearPoint(g.apply(f, p), expected, 5e-14);
      nearPoint(g.apply(f, expected), p, 2e-13);
    }
  }
});

test('audit / translation is the transvection in span(H(a), H(b)), fixing its normal', () => {
  const a = points[1], b = points[2], h = basis(a)[2], q = basis(b)[2];
  const c = -dot(h, q), s = Math.sqrt(c * c - 1);
  const u = times(plus(q, h, -c), 1 / s);
  const v = times(plus(times(q, c), h, -1), 1 / s);
  const boost = g.translation(a, b);
  assert.equal(boost.orientation, 1);
  nearAngle(g.applyAngle(boost, a, 0), ref.transport(a, b));
  for (const p of points) {
    const x = basis(p)[2];
    const y = plus(plus(x, plus(q, h, -1), -dot(x, h)), plus(v, u, -1), dot(x, u));
    nearPoint(g.apply(boost, p), project(y), 3e-14);
  }
});

test('audit / SU(1,1) signs are the same map; malformed matrices must not be projected silently', () => {
  const neg = z => ({ x: -z.x, y: -z.y });
  for (const orientation of [-1, 1]) {
    const f = g.isometry(points[4], -0.943, orientation);
    const { a, b, conjugate } = g.toSU11(f);
    near(a.x ** 2 + a.y ** 2 - b.x ** 2 - b.y ** 2, 1);
    assert.equal(conjugate, orientation < 0);
    const reconstructed = g.fromSU11({ a: neg(a), b: neg(b), conjugate });
    for (const p of points) {
      const expected = project(ambient(f).apply(basis(p)[2]));
      nearPoint(g.apply(reconstructed, p), expected);
    }
  }
  assert.throws(() => g.fromSU11({ a: O, b: O }), RangeError);
  assert.throws(() => g.fromLorentzMatrix([1, 0, 0, 0, 1, 0, 0, 0, -1]), RangeError);
  assert.throws(() => g.fromLorentzMatrix([1, 0.05, 0, 0, 1, 0, 0, 0, 1]), RangeError);
  assert.throws(() => g.fromLorentzMatrix([1, 0, 0, 0, 1, 0, 0.05, 0, 1]), RangeError);
});
