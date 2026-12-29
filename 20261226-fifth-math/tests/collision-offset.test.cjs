'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const g = require('../geometry.js');
const pi = Math.PI, O = g.origin;
const p = (x, y) => ({x, y});
function near(actual, expected, tol = 3e-12) {
  assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) <= tol,
    'got ' + actual + ', expected ' + expected + ', tolerance ' + tol);
}
function angle(x, y, tol) { near(g.wrapAngle(x - y), 0, tol); }

// Independent hyperboloid formula. Foot = (sinh(kt),0,cosh(kt)).
// The radial unit vector has direction phi in the parallel axial frame.
function offset(k, t, r = 0, phi = 0) {
  const c = Math.cosh(k * t), s = Math.sinh(k * t);
  const a = Math.cosh(k * r), b = Math.sinh(k * r), h = Math.cos(phi);
  const w = 1 + a * c + b * s * h;
  return p((a * s + b * c * h) / w, b * Math.sin(phi) / w);
}
function knots(c) {
  const e = c.edgeLength, h = e + c.capLength;
  return [0, e, h, h + e, c.perimeter];
}

test('arclength coordinates traverse both hypercycles and both circular caps', () => {
  for (const k of [0.35, 1, 2.1]) {
    const z = g.create({curvature: -k * k}), r = 0.36, x = -0.7, y = 1.05;
    const a = offset(k, x), b = offset(k, y), c = z.offsetBoundary(a, b, r);
    const e = (y - x) * Math.cosh(k * r), h = pi * Math.sinh(k * r) / k;
    near(c.length, y - x); near(c.radius, r); near(c.edgeLength, e); near(c.capLength, h);
    near(c.perimeter, 2 * (e + h));
    near(c.area, 2 * (y - x) * Math.sinh(k * r) / k + 2 * pi * (Math.cosh(k * r) - 1) / (k * k));
    for (const t of [0.025, 0.25, 0.5, 0.8, 0.98]) {
      for (const [s, feature, u, phi] of [
        [e * t, 'right', t, -pi / 2], [e + h * t, 'end', 1, (t - 0.5) * pi],
        [e + h + e * t, 'left', 1 - t, pi / 2], [2 * e + h + h * t, 'start', 0, (t + 0.5) * pi]
      ]) {
        const q = c.sample(s), axis = x + (y - x) * u;
        assert.equal(q.feature, feature); near(q.u, u); near(q.s, s);
        near(z.distance(q.point, offset(k, axis, r, phi)), 0);
        near(z.distance(q.wallPoint, offset(k, axis)), 0);
        near(z.distanceToSegment(q.point, a, b), r);
        near(q.normal.x, Math.sin(q.heading)); near(q.normal.y, -Math.cos(q.heading));
        angle(q.heading, z.bearing(q.point, q.wallPoint) - pi / 2);
      }
    }
  }
});

test('positive speed and the tangent are continuous at each join, with a curvature jump', () => {
  const c = g.offsetBoundary(p(-0.3, -0.21), p(0.5, 0.01), 0.42), cuts = knots(c);
  const features = ['right', 'end', 'left', 'start', 'right'];
  const h = 1e-6;
  for (let i = 0; i < cuts.length; ++i) {
    const s = cuts[i], q = c.sample(s), before = c.sample(s - h), after = c.sample(s + h);
    assert.equal(q.feature, features[i]);
    near(g.distance(q.point, before.point) / h, 1, 3e-8);
    near(g.distance(q.point, after.point) / h, 1, 3e-8);
    angle(g.bearing(q.point, before.point), q.heading + pi, 2e-6);
    angle(g.bearing(q.point, after.point), q.heading, 2e-6);
    const curvature = (x, y) => g.wrapAngle(c.sample(y).heading - c.sample(x).heading
      - c.transportDelta(x, y)) / (y - x);
    const edge = Math.tanh(c.radius), cap = 1 / edge;
    near(curvature(s - h, s), i % 2 ? edge : cap, 3e-8);
    near(curvature(s, s + h), i % 2 ? cap : edge, 3e-8);
  }
  assert.deepEqual(c.sample(), c.sample(c.perimeter));
  assert.deepEqual(c.sample(-3 * c.perimeter), c.sample());
});

test('negative and shifted seam expressions select the outgoing feature after reduction', () => {
  for (let i = 0; i < 24; ++i) {
    const c = g.offsetBoundary(p(-0.35, 0.23), p(0.15 + 0.001 * i, -0.25), 0.01 + i * 0.01);
    const e = c.edgeLength, h = c.capLength, L = c.perimeter;
    for (const s of [-h, L - h, 2 * e + h, 3 * L - h]) {
      assert.deepEqual(c.sample(s), c.sample(L / 2 + e));
    }
    const before = -h * (1 + Number.EPSILON), after = -h * (1 - Number.EPSILON);
    assert.ok(c.sample(before).s <= c.sample(-h).s && c.sample(-h).s <= c.sample(after).s);
    near(c.transportDelta(before, -h), 0);
    near(c.transportDelta(-h, after), 0);
    for (const n of [-3, -1, 1, 2, 17]) {
      assert.deepEqual(c.sample(n * L + e), c.sample(e));
      assert.deepEqual(c.sample((n + 0.5) * L), c.sample(L / 2));
    }
  }
});

test('chord lengths and passive transport agree with independent constant-curvature identities', () => {
  const k = 1.4, z = g.create({curvature: -(k * k)}), r = 0.38;
  const c = z.offsetBoundary(p(-0.2, 0.35), p(0.64, -0.1), r), cuts = knots(c);
  for (let i = 0; i < 4; ++i) {
    const cap = i % 2 === 1, t = cuts[i], d = cuts[i + 1] - t;
    const s0 = t + 0.09 * d, s1 = t + 0.97 * d;
    const q0 = c.sample(s0), q1 = c.sample(s1), ds = s1 - s0;
    const scale = cap ? Math.sinh(k * r) : Math.cosh(k * r);
    const halfChord = scale * (cap ? Math.sin : Math.sinh)(k * ds / (2 * scale));
    near(Math.sinh(k * z.distance(q0.point, q1.point) / 2), halfChord);
    const curvature = k * (cap ? 1 / Math.tanh(k * r) : Math.tanh(k * r));
    angle(c.transportDelta(s0, s1), q1.heading - q0.heading - curvature * ds);
    angle(c.transportDelta(s1, s0), -c.transportDelta(s0, s1));
  }
});

test('whole laps, arbitrary starting phases, reversal and wall endpoint exchange commute', () => {
  const k = 1.6, z = g.create({curvature: -k * k});
  const a = p(-0.35, -0.15), b = p(0.67, -0.33), r = 0.58;
  const c = z.offsetBoundary(a, b, r), rev = z.offsetBoundary(b, a, r), L = c.perimeter;
  for (const n of [-1325, -3, -1, 0, 1, 8, 67, 123456]) {
    const start = 0.257 * L;
    const expected = z.curvature * c.area * n;
    const tolerance = 3e-14 * (1 + Math.abs(expected));
    angle(c.transportDelta(0, n * L), expected, tolerance);
    angle(c.transportDelta(start, start + n * L), expected, tolerance);
  }
  for (const s0 of [-4.13, -0.6, 0, 0.22, 1.76]) {
    const s = s0 * L, t = s + 0.39 * L, end = s + 3.09 * L;
    angle(c.transportDelta(s, end), c.transportDelta(s, t) + c.transportDelta(t, end));
    angle(c.transportDelta(end, s), -c.transportDelta(s, end));
    const x = c.sample(s), y = rev.sample(s + L / 2);
    near(z.distance(x.point, y.point), 0); near(x.u + y.u, 1); angle(x.heading, y.heading);
    angle(c.transportDelta(s, end), rev.transportDelta(s + L / 2, end + L / 2));
  }
});

test('a point obstacle is one circle with the canonical downward starting radius', () => {
  const r = 0.41, c = g.offsetBoundary(O, O, r), R = Math.sinh(r);
  const circle = g.circleMetrics(r);
  near(c.length, 0); near(c.perimeter, circle.circumference); near(c.area, circle.area);
  for (const t of [-4.8, -0.2, 0, 0.25, 0.5, 0.75, 1.7]) {
    const s = t * c.perimeter, q = c.sample(s);
    assert.equal(q.feature, 'point'); assert.equal(q.u, 0);
    near(g.distance(q.point, O), r); angle(q.heading, s / R);
    angle(g.bearing(O, q.point) + pi / 2, q.heading);
    angle(c.transportDelta(0.12, s), -(s - 0.12) * Math.tanh(r / 2));
  }
});

test('isometries preserve the curve and conjugate parallel transport by the endpoint frames', () => {
  const a = p(-0.37, -0.21), b = p(0.4, -0.03), r = 0.39;
  const m = p(0.44, -0.21), theta = 0.83;
  const map = q => g.fromLocal(m, q, theta), turn = q => theta + g.transportDelta(m, q);
  const c = g.offsetBoundary(a, b, r), f = g.offsetBoundary(map(a), map(b), r);
  for (const s of [-1.3, 0.23, 2.41, 4.15, 6.1, 15.2]) {
    const t = s + 3.7, q = c.sample(s), x = f.sample(s), y = f.sample(t);
    near(g.distance(map(q.point), x.point), 0);
    angle(x.heading, q.heading + turn(x.point));
    angle(f.transportDelta(s, t), c.transportDelta(s, t) - turn(x.point) + turn(y.point));
  }
});

// Independent geodesic polygons. No connection integrals for the first
// reference: each polygon's area is its interior angle defect divided by k^2.
function polygonLimit(z, c, n) {
  const cuts = knots(c), poly = [];
  for (let i = 0; i < 4; ++i) {
    for (let j = 0; j < n; ++j) {
      poly.push(c.sample(cuts[i] + (cuts[i + 1] - cuts[i]) * j / n).point);
    }
  }
  const N = poly.length;
  let turns = -2 * pi, transported = 0;
  for (let i = 0; i < N; ++i) {
    const a = poly[(i + N - 1) % N], b = poly[i], d = poly[(i + 1) % N];
    turns += pi - z.angleAt(a, b, d);
    transported += z.transportDelta(b, d);
  }
  near(-transported, turns, 2e-11);
  return {area: turns / (z.k * z.k), perimeter: z.pathLength(poly, true), transported};
}

test('inscribed polygons converge quadratically in angle defect, perimeter and unwrapped holonomy', () => {
  const z = g.create({curvature: -2.25});
  const c = z.offsetBoundary(p(-0.43, 0.31), p(0.37, 0.04), 0.45);
  const m = [16, 32, 64, 128].map(n => polygonLimit(z, c, n));
  assert.ok(-z.curvature * c.area > pi);
  const k = z.k, slope = Math.tanh(k * c.radius);
  for (let i = 0; i < m.length; ++i) {
    const n = 16 * 2 ** i;
    const bound = k ** 3 * (slope * c.edgeLength ** 3 + c.capLength ** 3 / slope) / (6 * n * n);
    const gap = m[i].transported - z.curvature * c.area;
    assert.ok(gap > 0 && gap < bound);
  }
  for (const field of ['area', 'perimeter']) {
    const gaps = m.map(q => c[field] - q[field]);
    for (let i = 1; i < gaps.length; ++i) {
      assert.ok(gaps[i] > 0); near(gaps[i - 1] / gaps[i], 4, 0.06);
    }
  }
  const limit = (4 * m[3].transported - m[2].transported) / 3;
  angle(limit, c.transportDelta(0, c.perimeter), 2e-7);
});

// In the hyperboloid chart X,Y,T the connection rotates a parallel
// vector by -(X dY - Y dX)/(1+T). Integrate its exact parametrization,
// splitting each Simpson integral at every edge/cap junction.
function connectionIntegral(k, x, y, r, c, lo, hi) {
  const C = Math.cosh(k * r), S = Math.sinh(k * r);
  const E = c.edgeLength, B = E + c.capLength, P = c.perimeter;
  function f(s) {
    const h = s < B ? s : s - B, curved = h >= E;
    const t = curved ? (s < B ? y : x) : s < B ? x + h / C : y - h / C;
    const phi = (s < B ? -0.5 : 0.5) * Math.PI + (h - E) * k / S;
    const a = Math.cosh(k * t), b = curved ? Math.sinh(k * t) * Math.cos(phi) : 0;
    return -k * (S * a + C * b) / (1 + C * a + S * b);
  }
  const splits = [0, E, B, B + E, P];
  let sum = 0;
  for (let i = 0; i < 4; ++i) {
    const a = Math.max(splits[i], lo), b = Math.min(splits[i + 1], hi);
    if (a >= b) continue;
    const n = 512, h = (b - a) / n;
    let value = f(a) + f(b);
    for (let j = 1; j < n; ++j) value += (j % 2 ? 4 : 2) * f(a + h * j);
    sum += value * h / 3;
  }
  return sum;
}
test('direct quadrature of the connection agrees across seams and around an entire capsule', () => {
  const x = -0.7, y = 1.05, r = 0.36;
  for (const k of [0.45, 1, 2.1]) {
    const z = g.create({curvature: -k * k});
    const c = z.offsetBoundary(offset(k, x), offset(k, y), r), L = c.perimeter;
    for (const [l, h] of [[0, 1], [0.21, 0.86], [0, 0.1], [0.42, 0.56], [0.83, 0.95]]) {
      const integral = connectionIntegral(k, x, y, r, c, l * L, h * L);
      angle(c.transportDelta(l * L, h * L), integral, 3e-11);
      if (l === 0 && h === 1) near(integral, z.curvature * c.area, 3e-11);
    }
  }
});

test('a microscopic arc retains the instantaneous connection rate on every smooth piece', () => {
  const c = g.offsetBoundary(p(-0.4, -0.2), p(0.5, 0.2), 0.3);
  const edges = knots(c);
  for (let i = 0; i < 4; ++i) {
    const s = edges[i] + 0.23, t = s + 1e-14, q = c.sample(s);
    const derivative = -(q.point.x * q.normal.x + q.point.y * q.normal.y);
    near(c.transportDelta(s, t) / (t - s), derivative, 3e-14);
    near(c.transportDelta(t, s) / (t - s), -derivative, 3e-14);
  }
});

test('near-flat area and nonzero passive holonomy survive cosh rounding to one', () => {
  for (const k of [1e-8, 1e-16, 1e-120, Math.sqrt(Number.MIN_VALUE)]) {
    const z = g.create({curvature: -(k * k)}), r = 0.39;
    const a = offset(k, -1), b = offset(k, 0.7), c = z.offsetBoundary(a, b, r);
    near(c.perimeter, 2 * (1.7 + pi * r)); near(c.area, 2 * 1.7 * r + pi * r * r);
    near(z.distanceToSegment(c.sample(0.6).point, a, b), r);
    const angle = c.transportDelta(0, c.perimeter);
    assert.ok(angle < 0); near(angle / (z.curvature * c.area), 1);
  }
});

test('curved travel differs from free geodesic sliding and can hit an obstacle between clear endpoints', () => {
  const a = offset(1, -1), b = offset(1, 1), r = 0.27, c = g.offsetBoundary(a, b, r);
  const u = c.edgeLength / 2, h = 0.52, x = c.sample(u - h), y = c.sample(u + h);
  const slide = g.move(x.point, x.heading, 2 * h);
  assert.ok(g.distanceToSegment(slide, a, b) > r + 0.01);
  near(g.distanceToSegment(y.point, a, b), r);
  const shortcut = g.midpoint(x.point, y.point);
  assert.ok(g.distanceToSegment(shortcut, a, b) < r - 0.01);
  for (const D of [0.1, r, 1.8 * r, 2 * r, 2.4 * r]) {
    const other = offset(1, 0, D, -pi / 2), middle = c.sample(u).point;
    assert.ok(g.distance(x.point, other) > r && g.distance(y.point, other) > r);
    near(g.closestSegments(a, b, other, other).distance, D);
    near(g.distance(middle, other), Math.abs(r - D));
    assert.equal(g.distance(middle, other) < r - 1e-12, D < 2 * r);
  }
  // A duplicate or a subsegment is the exceptional safe case at D = 0.
  for (let i = 0; i < 12; ++i) {
    const m = c.sample(c.perimeter * i / 12).point;
    assert.ok(g.distanceToSegment(m, O, b) >= r - 2e-12);
  }
});

test('inverting each chord length gives a sharp clearance-only safe interval up to the next seam', () => {
  const k = 1.2, z = g.create({curvature: -k * k}), r = 0.45;
  const c = z.offsetBoundary(offset(k, -1), offset(k, 1), r), margin = 0.35;
  const m = Math.sinh(k * margin / 2), S = Math.sinh(k * r), C = Math.cosh(k * r);
  for (const [start, limit] of [
    [0.1, 2 * C / k * Math.asinh(m / C)],
    [c.edgeLength + 0.1, 2 * S / k * Math.asin(m / S)]
  ]) {
    assert.ok(limit > margin);
    const a = c.sample(start).point, b = c.sample(start + limit).point;
    near(z.distance(a, b), margin);
    const beyond = c.sample(start + limit + 1e-5).point;
    const obstacle = z.move(a, z.bearing(a, beyond), r + margin);
    near(z.distance(a, obstacle), r + margin);
    for (let i = 0; i <= 8; ++i) {
      const q = c.sample(start + i / 8 * limit).point;
      assert.ok(z.distance(q, obstacle) >= r - 2e-12);
    }
    assert.ok(z.distance(beyond, obstacle) < r - 1e-6);
  }
});

test('snapshots isolate inputs and report unsupported radii, phases and chart precision', () => {
  const a = p(-0.25, -0.1), b = p(0.34, 0.2), c = g.offsetBoundary(a, b, 0.19);
  const saved = c.sample();
  assert.ok(Object.isFrozen(c)); a.x = 0; b.y = 0;
  const q = c.sample(); q.point.y = 0; q.wallPoint.x = 0; q.normal.y = 0;
  assert.deepEqual(c.sample(), saved);
  assert.throws(() => g.offsetBoundary(O, O, 0), RangeError);
  assert.throws(() => g.offsetBoundary(O, O, -0.3), RangeError);
  assert.throws(() => g.offsetBoundary(O, O, 800), RangeError);
  assert.throws(() => g.offsetBoundary(O, p(1, 0), 0.3), RangeError);
  assert.throws(() => g.offsetBoundary(O, p(0.5, 0), 1e-25), RangeError);
  assert.throws(() => g.offsetBoundary(O, g.move(O, 0, 1), 1e-16), RangeError);
  assert.throws(() => c.sample(Infinity), TypeError);
  assert.throws(() => c.transportDelta(NaN, 0), TypeError);
  assert.throws(() => c.sample(2 ** 50 * c.perimeter), RangeError);
  const remote = g.offsetBoundary(p(0.9, 0.1), p(0.9, 0.1), 1e-21);
  assert.throws(() => remote.sample(), /Recenter/);
});
