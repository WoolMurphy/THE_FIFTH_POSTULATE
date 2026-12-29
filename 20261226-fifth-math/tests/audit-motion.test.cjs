'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const g = require('../geometry.js');
const ref = require('../tools/audit-oracle.cjs');
const { sinh: sh, cosh: ch, cos, sin, PI } = Math;
const O = { x: 0, y: 0 };
const near = (x, y, t) =>
  assert.ok(Math.abs(x - y) <= t, x + ' vs ' + y + ' +/- ' + t);
const add = (a, b, m = 1) => a.map((v, i) => v + m * b[i]);
const scale = (a, m) => a.map(v => v * m);
const project = ([x, y, t]) => ({ x: x / (1 + t), y: y / (1 + t) });

// The supporting geodesic is parametrized by u; v is signed displacement
// along its left normal. d is a horizontal boost applied to the whole scene.
function fixture(d, u, v) {
  const wall = [sh(d) * ch(u), sh(u), ch(d) * ch(u)];
  const tangent = [sh(d) * sh(u), ch(u), ch(d) * sh(u)];
  const left = [-ch(d), 0, -sh(d)];
  const center = add(scale(wall, ch(v)), left, sh(v));
  const normal = add(scale(wall, sh(v)), left, ch(v));
  return { center, normal, tangent, point: project(center), foot: project(wall) };
}

test('audit / Fermi-coordinate line, segment, clipped projection and ray data', () => {
  for (const k of [0.5, 2]) for (const d of [-2.7, 0, 1.8]) {
    const model = g.create({ curvature: -k * k });
    const a = fixture(d, -1.1, 0).point, b = fixture(d, 0.9, 0).point;
    for (const u of [-1.7, -0.5, 0.68, 1.4]) for (const v of [-0.55, 0.29]) {
      const { point, foot } = fixture(d, u, v);
      const line = model.projectLine(point, a, b);
      near(line.signedDistance * k, v, 1e-12);
      near(line.along * k, u + 1.1, 1e-12);
      near(ref.distance(line.point, foot), 0, 2e-12);
      const nearest = model.closestOnSegment(point, a, b);
      const u0 = Math.max(-1.1, Math.min(0.9, u));
      const distance = Math.acosh(ch(v) * ch(u - u0));
      near(nearest.t, (u0 + 1.1) / 2, 2e-12);
      near(k * nearest.distance, distance, 2e-12);
      near(ref.distance(point, nearest.point), distance, 2e-12);
      const hit = model.raySegment(point, ref.bearing(point, foot), a, b);
      if (u0 !== u) { assert.equal(hit, null); continue; }
      assert.equal(hit.kind, 'point');
      near(k * hit.distance, Math.abs(v), 2e-12);
      near(hit.u, nearest.t, 2e-12);
    }
  }
});

test('audit / inverse-designed oblique disk impacts, including nearly tangent entry', () => {
  for (const k of [0.5, 2]) for (const d of [-4, 0, 2.1, 5]) {
    const model = g.create({ curvature: -k * k });
    const a = fixture(d, -1.1, 0).point, b = fixture(d, 1.1, 0).point;
    const walls = model.prepareWalls([[a, b]]);
    for (const u of [-0.8, 0.05, 0.6]) for (const angle of [0.2, 1.3, 1.5707]) {
      const radius = 0.2, flight = 1.45;
      const hit = fixture(d, u, radius);
      const v = add(scale(hit.normal, -cos(angle)), hit.tangent, sin(angle));
      const start = project(add(scale(hit.center, ch(flight)), v, -sh(flight)));
      const bearing = ref.bearing(start, hit.point);
      const collision = model.sweepCircle(start, bearing, 1.8 / k, radius / k, walls);
      assert.ok(collision && collision.kind === 'hit');
      // Contact time at grazing is ill-conditioned, with error amplified
      // by 1/|cos(angle)|. The wall distance remains well-conditioned.
      near(k * collision.distance, flight, 3e-12 / cos(angle));
      near(ref.distance(collision.point, collision.contacts[0].wallPoint), radius, 4e-12);
      assert.equal(collision.contacts[0].feature, 'edge');
      const stopped = model.moveCircle(start, bearing, 1.8 / k, radius / k, walls, { slide: false });
      assert.equal(stopped.status, 'blocked');
      near(k * stopped.distance, flight, 3e-12 / cos(angle));
    }
  }
});

test('audit / slide is tangent geodesic travel, with the expected growth of clearance', () => {
  const a = fixture(0, -2.5, 0).point, b = fixture(0, 2.5, 0).point;
  const radius = 0.4, angle = 0.8, travel = 1.3;
  const p = fixture(0, 0, radius);
  // The disk tangent plane at the negative x-axis is aligned with the
  // Fermi basis, left normal points toward -x, tangent toward +y.
  const result = g.moveCircle(p.point, angle, travel, radius, [[a, b]]);
  assert.equal(result.status, 'slid');
  near(result.distance, travel * sin(angle), 1e-13);
  near(g.distanceToSegment(result.point, a, b),
    Math.asinh(sh(radius) * ch(result.distance)), 1e-13);
  assert.ok(g.distanceToSegment(result.point, a, b) > radius);
});

test('audit / exact endpoint derivatives independently find the two closest feet', () => {
  const p = (x, y) => ({ x, y });
  const uv = new DataView(new ArrayBuffer(8));
  function ulpDistance(m, n) {
    uv.setFloat64(0, m);
    const a = uv.getBigUint64(0);
    uv.setFloat64(0, n);
    return Math.abs(Number(uv.getBigUint64(0) - a));
  }
  const counts = { endpoint: 0, perpendicular: 0 };
  function check(a, b, c, d, k) {
    const expected = ref.closestSeparated(a, b, c, d, k);
    const result = g.create({ curvature: -k * k }).closestSegments(a, b, c, d);
    assert.equal(result.kind, expected.kind);
    assert.ok(ulpDistance(result.distance, expected.distance) <= 4,
      JSON.stringify({ a, b, c, d, k, result, expected }));
    counts[expected.kind]++;
    return result;
  }
  // Opposite open x half-planes keep the segments disjoint. Varying
  // their slope and extent exercises the full constrained minimum.
  for (const i of [1, 2, 3, 4, 5]) for (const j of [1, 2, 3, 4, 5]) {
    for (const h of [-4, -2, 0, 2, 4]) {
      const a = p(-i / 8, -0.5), b = p(-j / 8, 0.625);
      const c = p(j / 8, h / 8), d = p(i / 8, (h + 3) / 16);
      if (c.x === d.x && c.y === d.y) continue;
      check(a, b, c, d, 1);
      check(c, d, b, a, 0.5);
    }
  }
  // The feet of the two full lines lie on the horizontal diameter.
  // A one-subnormal offset moves the first foot in or out of the wall.
  for (const y of [-1e-300, -Number.MIN_VALUE, 0, Number.MIN_VALUE, 1e-300]) {
    const hit = check(p(0, y), p(0, 0.5), p(0.375, -0.5), p(0.375, 0.5), 1);
    assert.equal(hit.kind, y < 0 ? 'perpendicular' : 'endpoint');
    near(hit.distance, Math.atanh(0.75 / (1 + 0.375 ** 2 + 0.5 ** 2)), 4e-16);
  }
  assert.deepEqual(counts, { endpoint: 195, perpendicular: 60 });
});

test('audit / preserving endpoint radii can still push the reconstructed wall through a player', () => {
  const clearance = [];
  for (const k of [1, 2]) {
    const model = g.create({ curvature: -k * k });
    const t = Math.tanh(k);
    const a = { x: t * cos(PI / 6), y: -t / 2 }, b = { x: a.x, y: -a.y };
    near(ref.distance(O, a, k), 2, 3e-15);
    near(ref.distance(O, b, k), 2, 3e-15);
    const expected = Math.atanh(Math.tanh(2 * k) * cos(PI / 6)) / k;
    const distance = model.distanceToSegment(O, a, b);
    near(distance, expected, 2e-15);
    clearance.push(distance - 0.8);
    const result = model.resolveCircle(O, 0.8, [[a, b]]);
    assert.equal(result.status, k === 1 ? 'clear' : 'resolved');
  }
  assert.ok(clearance[0] > 0.4 && clearance[1] < -0.14);
});
