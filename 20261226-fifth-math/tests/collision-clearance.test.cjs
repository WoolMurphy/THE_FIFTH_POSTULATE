'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const g = require('../geometry.js');
const O = {x: 0, y: 0}, P = (x, y) => ({x, y});
function F(s, h) {
  const den = 1 + Math.cosh(h) * Math.cosh(s);
  return P(Math.cosh(h) * Math.sinh(s) / den, Math.sinh(h) / den);
}
function near(x, y, tolerance = 2e-12) {
  assert.ok(Number.isFinite(x) && Math.abs(x - y) <= tolerance, String(x) + ' vs ' + y);
}
function checkBounds(z, args, q) {
  const search = z.segmentClearance(...args);
  assert.ok(search.lower <= q.distance && q.distance <= search.upper,
    JSON.stringify({args, q, search}));
}

test('two finite ultraparallel walls can attain their closest distance at two interior points', () => {
  const a = F(-0.35, -2), b = F(-0.35, 2), c = F(0.35, -2), d = F(0.35, 2);
  const q = g.closestSegments(a, b, c, d);
  assert.equal(q.kind, 'perpendicular');
  near(q.distance, 0.7); near(q.t, 0.5); near(q.u, 0.5);
  near(g.distance(q.point, F(-0.35, 0)), 0); near(g.distance(q.wallPoint, F(0.35, 0)), 0);
  near(g.angleAt(a, q.point, q.wallPoint), Math.PI / 2);
  near(g.angleAt(c, q.wallPoint, q.point), Math.PI / 2);
  const endpoints = [g.distanceToSegment(a, c, d), g.distanceToSegment(b, c, d),
    g.distanceToSegment(c, a, b), g.distanceToSegment(d, a, b)];
  assert.ok(Math.min(...endpoints) > q.distance + 0.5);
  checkBounds(g, [a, b, c, d], q);

  const cut = F(0.35, 0.5), h = g.closestSegments(a, b, cut, d);
  assert.equal(h.kind, 'endpoint'); near(h.u, 0);
  near(h.distance, Math.asinh(Math.cosh(0.5) * Math.sinh(0.7)));
  near(h.t, (2 + Math.atanh(Math.tanh(0.5) / Math.cosh(0.7))) / 4);
  checkBounds(g, [a, b, cut, d], h);
});

test('static closest pairs include contacts, coincident portions, points and asymptotic supports', () => {
  const a = F(-1, 0), b = F(1, 0), c = F(0, -1), d = F(0, 1);
  const hit = g.closestSegments(a, b, c, d);
  assert.equal(hit.kind, 'point'); near(hit.distance, 0); near(hit.t, 0.5); near(hit.u, 0.5);
  const overlap = g.closestSegments(b, a, O, F(2, 0));
  assert.equal(overlap.kind, 'overlap'); near(overlap.t, 0); near(overlap.u, 0.5);
  const endpoint = g.closestSegments(a, O, F(0.25, 0), F(2, 0));
  assert.equal(endpoint.kind, 'endpoint'); near(endpoint.distance, 0.25);
  near(endpoint.t, 1); near(endpoint.u, 0);
  const both = g.closestSegments(a, a, d, d);
  assert.equal(both.kind, 'endpoint'); near(both.distance, Math.acosh(Math.cosh(1) ** 2));
  const single = g.closestSegments(a, b, d, d);
  near(single.distance, 1); near(single.t, 0.5); near(single.u, 0);
  const args = [P(-0.25, 0), P(0.25, 0), P(0.5, 0.25), P(0.625, 0.125)];
  assert.equal(g.lineRelation(...args), 'asymptotic');
  const q = g.closestSegments(...args);
  assert.equal(q.kind, 'endpoint'); assert.ok(q.distance > 0); checkBounds(g, args, q);
});

test('dyadic candidate comparisons survive long supports and almost coincident feet', () => {
  for (const height of [1, 10, 20, 28, 34]) {
    for (const gap of [1e-300, 1e-12, 0.1, 0.7, 4]) {
      const args = [F(-gap / 2, -height), F(-gap / 2, height),
        F(gap / 2, -height), F(gap / 2, height)];
      const q = g.closestSegments(...args);
      assert.equal(q.kind, 'perpendicular');
      near(q.distance / gap, 1, 5e-13);
      near(q.t, 0.5); near(q.u, 0.5);
      checkBounds(g, args, q);
    }
  }
  const q = g.closestSegments(P(0.5, 0), P(0.5, 0),
    P(0.5, Number.MIN_VALUE), P(0.5, Number.MIN_VALUE));
  assert.equal(q.distance, 3 * Number.MIN_VALUE);
});

test('nearly Euclidean parallel walls retain a unique common perpendicular in exact topology', () => {
  for (const k of [1e-8, 1e-16, 1e-150, Math.sqrt(Number.MIN_VALUE)]) {
    const z = g.create({curvature: -(k * k)}), point = (x, y) => z.exp(O, P(x, y));
    const args = [point(-1, 0), point(1, 0), point(-1, 2), point(1, 2)];
    const q = z.closestSegments(...args);
    assert.equal(q.kind, 'perpendicular');
    near(q.distance, 2); near(q.t, 0.5); near(q.u, 0.5);
    checkBounds(z, args, q);
  }
});

test('analytic integer comparison cross-checks independent convex clearance bounds', () => {
  let seed = 73472613;
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32;
  for (const R of [1, 4, 8, 16, 25]) {
    const sample = () => g.move(O, 2 * Math.PI * rand(), R * rand());
    for (let i = 0; i < 32; ++i) {
      const a = sample(), b = rand() < 0.05 ? a : sample();
      const c = sample(), d = rand() < 0.05 ? c : sample();
      const q = g.closestSegments(a, b, c, d), reverse = g.closestSegments(d, c, b, a);
      near(q.distance, reverse.distance);
      assert.ok(q.t >= 0 && q.t <= 1 && q.u >= 0 && q.u <= 1);
      const positional = Math.max(2e-11, g.precision(q.point).doubleUnit * 8,
        g.precision(q.wallPoint).doubleUnit * 8);
      near(g.distance(q.point, q.wallPoint), q.distance, positional);
      checkBounds(g, [a, b, c, d], q);
    }
  }
});

test('minimum clearance predicts the transition between a miss, a graze and a blocking sweep', () => {
  const a = F(-0.15, -1), b = F(-0.15, 1), c = F(0.15, -1), d = F(0.15, 1);
  const radius = g.closestSegments(a, b, c, d).distance;
  const angle = g.bearing(a, b), length = g.distance(a, b);
  assert.equal(g.sweepCircle(a, angle, length, radius - 1e-6, [[c, d]]), null);
  const touch = g.sweepCircle(a, angle, length, radius, [[c, d]]);
  assert.equal(touch.kind, 'touch'); near(touch.distance, 1);
  const hit = g.sweepCircle(a, angle, length, radius + 1e-6, [[c, d]]);
  assert.equal(hit.kind, 'hit'); assert.ok(hit.distance < 1);
});
