'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const g = require('../geometry.js');
const O = {x: 0, y: 0}, PI = Math.PI;

function seeded(start) {
  let seed = start;
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32;
}
function near(actual, expected, epsilon, label = '') {
  assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) <= epsilon,
    label + ' ' + actual + ' vs ' + expected + ' at tolerance ' + epsilon);
}

// Reference implementation. It works directly in R^(2,1); no production
// disk-frame component, collision or geodesic interpolation code is used.
// Unit curvature, modest chart radius only: direct Lorentz subtraction is
// deliberately unlike the production code and unsuitable at the horizon.
function lift(p) {
  const m = 1 - p.x * p.x - p.y * p.y;
  return [2 * p.x / m, 2 * p.y / m, 2 / m - 1];
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] - a[2] * b[2];
function oracleDistance(p, angle, a, b) {
  const P = lift(p), A = lift(a), B = lift(b);
  const x = Math.cos(angle), y = Math.sin(angle), c = x * P[0] + y * P[1];
  const U = [x + c * p.x, y + c * p.y, c];
  const N = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2],
    A[1] * B[0] - A[0] * B[1]];
  const norm = Math.sqrt(dot(N, N)), ab = -dot(A, B);
  return s => {
    const ch = Math.cosh(s), sh = Math.sinh(s);
    const Q = [P[0] * ch + U[0] * sh, P[1] * ch + U[1] * sh, P[2] * ch + U[2] * sh];
    const ca = -dot(Q, A), cb = -dot(Q, B);
    if (!norm || ca * ab <= cb || cb * ab <= ca) {
      return Math.acosh(Math.max(1, Math.min(ca, cb)));
    }
    return Math.asinh(Math.abs(dot(Q, N) / norm));
  };
}
function minimize(f, length) {
  let l = 0, r = length;
  for (let i = 0; i < 72; ++i) {
    const s = (2 * l + r) / 3, t = (l + 2 * r) / 3;
    if (f(s) > f(t)) l = s;
    else r = t;
  }
  return (l + r) / 2;
}
function firstEntry(f, length, r) {
  if (f(0) <= r) return 0;
  let low = 0, high = minimize(f, length);
  if (f(high) > r) return Infinity;
  for (let i = 0; i < 58; ++i) {
    const mid = (low + high) / 2;
    if (f(mid) > r) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}

test('independent Lorentz projection and convex minimization reproduce first entry', () => {
  const rand = seeded(73472613);
  const sample = () => g.move(O, rand() * 2 * PI, rand() * 2.5);
  let overlaps = 0, entries = 0, misses = 0;
  for (let i = 0; i < 320; ++i) {
    const p = sample(), a = sample(), b = rand() < 0.1 ? a : sample();
    const angle = (rand() - 0.5) * 2 * PI, length = rand() * 4, radius = 0.05 + 0.5 * rand();
    const f = oracleDistance(p, angle, a, b);
    near(g.distanceToSegment(p, a, b), f(0), 1e-10, 'distance #' + i);
    const expected = firstEntry(f, length, radius);
    const hit = g.sweepCircle(p, angle, length, radius, [[a, b]]);
    if (expected === Infinity) { ++misses; assert.equal(hit, null); continue; }
    assert.ok(hit, 'missing contact #' + i);
    near(hit.distance, expected, 2e-10, 'entry #' + i);
    if (expected === 0) { ++overlaps; assert.equal(hit.kind, 'overlap'); }
    else {
      ++entries;
      near(f(hit.distance), radius, 2e-10);
      near(g.distance(hit.point, hit.contacts[0].wallPoint), radius, 2e-11);
    }
  }
  assert.ok(overlaps > 15 && entries > 15 && misses > 100);
});

test('floating ray chords agree with exact projective segment topology away from ties', () => {
  const rand = seeded(1315);
  const sample = () => g.move(O, 2 * PI * rand(), 4 * rand());
  let crosses = 0;
  for (let i = 0; i < 240; ++i) {
    const a = sample(), b = sample(), c = sample(), d = sample();
    const exact = g.segmentIntersection(a, b, c, d, {exact: true});
    const fast = g.segmentIntersection(a, b, c, d);
    const reverse = g.segmentIntersection(d, c, b, a);
    assert.equal(fast?.kind, exact?.kind);
    assert.equal(reverse?.kind, exact?.kind);
    if (!exact) continue;
    ++crosses;
    near(g.distance(exact.point, fast.point), 0, 1e-11);
    near(g.distance(reverse.point, fast.point), 0, 1e-11);
    near(fast.t, 1 - reverse.u, 1e-11);
    near(fast.u, 1 - reverse.t, 1e-11);
  }
  assert.ok(crosses > 20);
});

test('known contacts constructed backward retain arc length, feature and normal after rescaling', () => {
  const rand = seeded(48321);
  for (const curvature of [-0.04, -1, -25]) {
    const z = g.create({curvature});
    for (let i = 0; i < 36; ++i) {
      const n = 2 * PI * rand(), radius = 0.2 / z.k;
      const t = (0.05 + 4 * rand()) / z.k;
      const q = z.move(O, 2 * PI * rand(), 7 * rand() / z.k);
      const foot = z.move(q, n + PI, radius), normalAtFoot = z.transportAngle(q, foot, n);
      const direction = n + PI + (rand() - 0.5) * 2.6;
      const p = z.move(q, direction + PI, t), angle = z.transportAngle(q, p, direction);
      for (const feature of ['edge', 'a', 'point']) {
        const a = feature === 'edge' ? z.move(foot, normalAtFoot + PI / 2, 1.2 / z.k) : foot;
        const b = feature === 'edge' ? z.move(foot, normalAtFoot - PI / 2, 0.85 / z.k)
          : feature === 'a' ? z.move(foot, normalAtFoot + PI + 0.55, 0.85 / z.k) : foot;
        const h = z.sweepCircle(p, angle, 1.25 * t, radius, [[a, b]]);
        assert.equal(h?.kind, 'hit');
        assert.equal(h.contacts[0].feature, feature);
        near(h.distance * z.k, t * z.k, 2e-10);
        near(z.distance(q, h.point) * z.k, 0, 2e-10);
        near(h.normal.x, Math.cos(n), 2e-9); near(h.normal.y, Math.sin(n), 2e-9);
      }
    }
  }
});

test('isometric chart changes preserve path, collision time and transported orientation', () => {
  const rand = seeded(873224);
  const sample = () => g.move(O, 2 * PI * rand(), 1.4 * rand());
  for (let i = 0; i < 48; ++i) {
    const origin = sample(), phi = 2 * PI * rand(), p = sample(), a = sample(), b = sample();
    const transform = z => g.fromLocal(origin, z, phi);
    const mappedAngle = (z, h) => g.transportAngle(origin, transform(z), h + phi);
    const angle = g.bearing(p, g.interpolate(a, b, 0.5));
    const q = transform(p), u = mappedAngle(p, angle), x = transform(a), y = transform(b);
    const h = g.raySegment(p, angle, a, b), t = g.raySegment(q, u, x, y);
    near(t.distance, h.distance, 1e-10); near(t.u, h.u, 1e-10);
    const m1 = g.moveCircle(p, angle, 1.25, 0.07, [[a, b]]);
    const m2 = g.moveCircle(q, u, 1.25, 0.07, [[x, y]]);
    assert.equal(m2.status, m1.status);
    near(m2.distance, m1.distance, 1e-10);
    near(g.distance(m2.point, transform(m1.point)), 0, 1e-10);
    near(g.wrapAngle(m2.heading - mappedAngle(m1.point, m1.heading)), 0, 1e-10);
  }
});

test('static Klein hierarchy and direct scans return the same complete records', () => {
  const rand = seeded(7351);
  for (const [k, radius] of [[1e-16, 3], [1, 2], [1, 12], [2, 4]]) {
    const z = g.create({curvature: -k * k});
    const sample = () => z.move(O, 2 * PI * rand(), rand() * radius);
    const raw = Array.from({length: 48}, (_, id) => {
      const a = sample(), b = id % 7 ? z.move(a, rand() * 6, 0.2 + 0.6 * rand()) : a;
      return {a, b, id};
    });
    const tree = z.prepareWalls(raw);
    for (let i = 0; i < 28; ++i) {
      const p = sample(), angle = 2 * PI * rand(), L = 0.01 + rand() * 0.8, r = 0.02 + 0.1 * rand();
      assert.deepEqual(z.raycast(p, angle, tree, L), z.raycast(p, angle, raw, L));
      assert.deepEqual(z.sweepCircle(p, angle, L, r, tree), z.sweepCircle(p, angle, L, r, raw));
      assert.deepEqual(z.resolveCircle(p, r, tree), z.resolveCircle(p, r, raw));
      assert.deepEqual(z.moveCircle(p, angle, L, r, tree), z.moveCircle(p, angle, L, r, raw));
    }
  }
});

test('distant charts expose rising error in proportion to the disk metric factor', () => {
  const rand = seeded(73472613);
  for (const R of [10, 16, 20, 24, 28]) {
    for (let i = 0; i < 40; ++i) {
      const p = g.move(O, 2 * PI * rand(), R), angle = 2 * PI * rand();
      const foot = g.move(p, angle, 0.5), v = g.transportAngle(p, foot, angle);
      const a = g.move(foot, v + PI / 2, 0.6), b = g.move(foot, v - PI / 2, 0.6);
      const q = g.projectLine(p, a, b), ray = g.raySegment(p, angle, a, b);
      const hit = g.sweepCircle(p, angle, 1, 0.15, [[a, b]]);
      const epsilon = 8 * g.precision(p).doubleUnit;
      near(q.distance, 0.5, epsilon);
      near(g.distance(foot, q.point), 0, epsilon);
      near(ray.distance, 0.5, epsilon);
      near(hit.distance, 0.35, epsilon);
    }
  }
});

test('the entire piecewise geodesic stays clear between reported contacts', () => {
  const rand = seeded(97933);
  const sample = () => g.move(O, 2 * PI * rand(), 2 * rand());
  let links = 0;
  for (let i = 0; i < 40; ++i) {
    const p = sample(), angle = 2 * PI * rand(), radius = 0.08 + 0.08 * rand();
    const walls = Array.from({length: 5}, () => [sample(), sample()]);
    const m = g.moveCircle(p, angle, 2, radius, walls);
    if (!m.resolution.ok) { assert.equal(m.status, 'unresolved'); continue; }
    for (let j = 1; j < m.path.length; ++j) {
      const start = m.path[j - 1], end = m.path[j], length = g.distance(start, end);
      if (!length) continue;
      ++links;
      for (const [a, b] of walls) {
        const f = oracleDistance(start, g.bearing(start, end), a, b);
        const floor = j === 1 && m.resolution.distance ? Math.min(radius, f(0)) : radius;
        assert.ok(f(minimize(f, length)) >= floor - 2e-10);
        assert.ok(f(length) >= radius - 2e-10);
      }
    }
  }
  assert.ok(links > 25);
});
