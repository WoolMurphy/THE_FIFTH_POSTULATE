'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const g = require('../geometry.js');
const ref = require('../tools/audit-oracle.cjs');
const { sinh: sh, cosh: ch, tanh: th, sin, cos, PI } = Math;
const O = { x: 0, y: 0 };
const near = (x, y, t) =>
  assert.ok(Math.abs(x - y) <= t, x + ' vs ' + y + ' +/- ' + t);
const point = (x, y) => ({ x, y });
const radial = (r, a) => point(th(r / 2) * cos(a), th(r / 2) * sin(a));
const elbow = (d, s) => {
  const t = ch(d) * ch(s);
  return point(sh(d) * ch(s) / (1 + t), sh(s) / (1 + t));
};

test('audit / segment clearance can be attained strictly inside both segments', () => {
  // Hyperbolic lines B_x(d) B_y(s) O have a common perpendicular on y=0.
  // Their distance is |d1-d2|, independent of both segment asymmetries.
  for (const [d1, d2] of [[-0.4, 0.7], [0, 0.001], [1.8, 2.4]]) {
    const a = elbow(d1, -1.13), b = elbow(d1, 0.53);
    const c = elbow(d2, -0.77), d = elbow(d2, 0.91);
    const target = Math.abs(d1 - d2);
    for (const [p, q, u, v] of [[a, b, c, d], [d, c, a, b], [b, a, d, c]]) {
      const fit = g.segmentClearance(p, q, u, v);
      assert.ok(fit.lower <= target && fit.upper >= target);
      assert.ok(fit.t > 0 && fit.t < 1 && fit.u > 0 && fit.u < 1);
      near(ref.distance(fit.point, fit.wallPoint), target, 5e-12);
    }
  }
  const cross = g.segmentClearance(radial(0.8, 0), radial(1.1, PI),
    radial(1, PI / 2), radial(0.7, -PI / 2));
  assert.equal(cross.lower, 0);
  assert.ok(cross.upper < 1e-12);
});

test('audit / tree motion matches a product of two boosts and the Jacobi speed estimate', () => {
  const a = 0.6, b = 0.8;
  const plan = g.curvaturePlan({
    vertices: [O, elbow(a, 0), elbow(a, b)], mode: 'tree', parents: [-1, 0, 1],
    toCurvature: -4
  });
  near(plan.speedBounds[2], b + a * ch(2 * b), 3e-15);
  for (const t of [0, 0.125, 0.3, 0.76, 1]) {
    const current = plan.at(t), u = 1 + t;
    near(ref.distance(elbow(u * a, u * b), current.points[2]), 0, 6e-15);
    near(ref.distance(current.points[0], current.points[1], u), a, 1e-14);
    near(ref.distance(current.points[1], current.points[2], u), b, 1e-14);
    if (!t || t === 1) continue;
    const h = 1e-5, before = plan.at(t - h), after = plan.at(t + h);
    const speed = ref.distance(before.points[2], after.points[2]) / (2 * h);
    const analytic = Math.hypot(b, a * ch(u * b));
    near(speed, analytic, 5e-10);
    assert.ok(speed <= plan.speedBounds[2]);
  }
});

test('audit / fan and nested attachments agree with a bisected isosceles triangle', () => {
  const c = 0.8;
  const half = u => Math.asin(sh(u * c / 2) / sh(u));
  for (const sign of [1, -1]) for (const k of [0.3, 2]) {
    const vertices = [O, radial(1, 0), radial(1, 2 * sign * half(1))];
    const plan = g.curvaturePlan({ vertices, mode: 'fan', toCurvature: -k * k,
      attachments: [{ a: 1, b: 2, t: 0.5 }, { a: 0, b: 3, t: 0.5 }] });
    const s = plan.speedBounds;
    near(s[3], (s[1] + s[2]) / 2, 1e-14);
    near(s[4], s[3] / 2, 1e-14);
    near(plan.convexity.angles[0], 2 * half(Math.min(1, k)), 2e-14);
    for (const t of [0, 0.15, 0.55, 1]) {
      const u = 1 + t * (k - 1), h = half(u), { points: q } = plan.at(t);
      const d = Math.acosh(ch(u) / ch(u * c / 2));
      near(ref.distance(q[1], q[2]), u * c, 3e-14);
      near(ref.distance(q[3], radial(d, sign * h)), 0, 3e-14);
      near(ref.distance(q[4], radial(d / 2, sign * h)), 0, 3e-14);
      const angular = 2 * Math.tan(h) * ((c / 2) / th(c * u / 2) - 1 / th(u));
      assert.ok(Math.hypot(1, sh(u) * angular) <= s[2]);
    }
  }
});

test('audit / endpoint checks miss a wall clipping a player at an intermediate curvature', () => {
  const wallRadius = u => Math.atanh(th(2 * u) * cos(PI / 6)) / u;
  const player = wallRadius(1.25), radius = 0.03;
  const plan = g.curvaturePlan({
    vertices: [radial(player, 0), radial(2, -PI / 6), radial(2, PI / 6)],
    mode: 'radial', toCurvature: -4
  });
  for (const k of [1, 1.5, 2]) assert.ok(Math.abs(wallRadius(k) - player) > radius);
  const shallow = plan.certifyPath([0], [[1, 2]], radius, { maxDepth: 0 });
  assert.equal(shallow.status, 'inconclusive');
  const checked = plan.certifyPath([0], [[1, 2]], radius);
  assert.equal(checked.status, 'blocked');
  assert.ok(Math.abs(wallRadius(1 + checked.witness.t) - player) < radius);
  near(checked.witness.distance, 0, 1e-12);
});

test('audit / clearance of a remote chart may not be certified from rounded final points alone', () => {
  // Previously the full length was re-shot from an anchor near the horizon.
  // Its tiny heading error grew enough to certify a blocked path as clear.
  const a = point(1 - 2 ** -34, 0), p = O, q = point(0, 0.1), k = 1 - 1e-8;
  const x = ref.distance(a, p), y = ref.distance(a, q), z = ref.distance(p, q);
  const f = Math.sqrt(sh((z + (x - y)) / 2) * sh((z - (x - y)) / 2) / (sh(x) * sh(y)));
  const end = 2 * Math.asinh(Math.hypot(sh(k * (x - y) / 2),
    f * Math.sqrt(sh(k * x) * sh(k * y)))) / k;
  const r = z - 1e-8;
  assert.ok(z > r && end < r - 3.5e-8);
  for (const mode of ['radial', 'tree']) {
    let certificate;
    try {
      const plan = g.curvaturePlan({ mode, anchor: a, parents: [-1, 0, 0],
        vertices: [a, p, q], toCurvature: -k * k });
      certificate = plan.certifyPath([1], [[2, 2]], r);
    } catch (error) {
      assert.ok(error instanceof RangeError);
      continue;
    }
    assert.ok(['blocked', 'inconclusive'].includes(certificate.status),
      mode + ' gave a false clear certificate ' + JSON.stringify(certificate));
  }
});
