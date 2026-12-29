'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const g = require('../geometry.js');
const ref = require('../tools/audit-oracle.cjs');

const O = { x: 0, y: 0 };
const Q = 1n << 1074n;
const near = (x, y, t, context = '') =>
  assert.ok(Math.abs(x - y) <= t, context + ' | ' + x + ' vs ' + y + ' +/- ' + t);
const angleError = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
function nearPoint(a, b, tol) {
  near(a.x, b.x, tol, 'x');
  near(a.y, b.y, tol, 'y');
}
function positiveULPs(a, b) {
  assert.ok(a >= 0 && b >= 0 && Number.isFinite(a) && Number.isFinite(b));
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, a);
  const x = view.getBigUint64(0);
  view.setFloat64(0, b);
  const y = view.getBigUint64(0);
  return Number(x > y ? x - y : y - x);
}

const e = 2 ** -53;
const ordinary = [O, { x: 0.25, y: -0.125 }, { x: -0.44, y: 0.625 },
  { x: 0.7, y: 0.12 }, { x: 0.14, y: 0.531 }];
const far = [
  { x: 1 - e, y: 0 }, { x: -1 + 2 * e, y: 0 },
  { x: 0.6, y: 0.8 - e }, { x: 0.6 - e, y: 0.8 },
  { x: Math.SQRT1_2, y: Math.SQRT1_2 - e },
  { x: Math.SQRT1_2 - e, y: Math.SQRT1_2 }
];

test('audit / reference self-checks: exact frames, rounding ties and elementary logs', () => {
  for (const x of [0, 1, -1, Math.PI, 0.6, 1 - e, Number.MIN_VALUE,
    2 ** -1022, -Number.MAX_VALUE]) {
    assert.equal(ref.roundRatio(ref.binary64(x), Q), x);
  }
  assert.equal(ref.roundRatio(Q + Q / (1n << 53n), Q), 1);
  assert.equal(ref.roundRatio(Q + 3n * Q / (1n << 53n), Q), 1 + 4 * e);
  assert.equal(ref.roundRatio(1n, 2n * Q), 0);
  assert.equal(ref.roundRatio(3n, 2n * Q), 2 * Number.MIN_VALUE);
  for (const n of [0n, 1n, 3n, 5n, 4225n, (1n << 8301n) - 3n]) {
    const s = ref.sqrtFloor(n);
    assert.ok(s * s <= n && n < (s + 1n) ** 2n);
  }
  for (const p of [...ordinary, ...far]) {
    const { h, ex, ey, m } = ref.frame(p);
    assert.equal(ref.dot(h, h), -m * m);
    assert.equal(ref.dot(ex, ex), m * m);
    assert.equal(ref.dot(ey, ey), m * m);
    assert.equal(ref.dot(h, ex), 0n);
    assert.equal(ref.dot(h, ey), 0n);
    assert.equal(ref.dot(ex, ey), 0n);
  }
  assert.equal(ref.distance(O, O), 0);
  assert.equal(ref.distance(O, { x: 0.5, y: 0 }), 1.0986122886681098); // log(3)
  assert.equal(ref.distance(O, { x: 0, y: 0.75 }), 1.9459101490553132); // log(7)
  assert.equal(ref.distance(O, { x: Number.MIN_VALUE, y: 0 }), 2 * Number.MIN_VALUE);
});

test('audit / binary64 disk gap distinguishes inward and outward diagonal points', () => {
  // 1 - x*x - y*y rounds to zero for this strictly interior vector.
  assert.equal(1 - far[3].x ** 2 - far[3].y ** 2, 0);
  assert.equal(g.isPoint({ x: 0.6, y: 0.8 }), false);
  for (const p of far) {
    assert.equal(g.isPoint(p), true);
    const exactGap = ref.roundRatio(ref.frame(p).m, Q * Q);
    assert.ok(positiveULPs(g.precision(p).gap, exactGap) <= 3);
    const actual = g.toHyperboloid(p), expected = ref.lorentz(p);
    for (const key of ['x', 'y', 't']) {
      near(actual[key], expected[key], 6e-16 * Math.abs(expected[key]));
    }
    assert.throws(() => g.toKlein(p), RangeError);
  }
  // The residual of x*x+y*y and the residual of the larger square
  // almost cancel. Adding the smaller residual first once gave a
  // relative error of 1.57e-6 and broke x/y symmetry.
  for (const [x, y] of [
    [0.0001194189133804037, 0.9999999928695615],
    [0.00012207031227262631, 0.9999999925494194]
  ]) {
    const m = ref.roundRatio(ref.frame({x, y}).m, Q * Q);
    for (const p of [{x, y}, {x: y, y: x}]) {
      assert.equal(g.precision(p).gap, m);
      assert.ok(positiveULPs(g.distance(O, p), ref.distance(O, p)) <= 2);
    }
  }
});

test('audit / integer Lorentz distance bounds certify doubles from short chords to d > 70', () => {
  const samples = [...ordinary, ...far, { x: 0.25 + 2 ** -54, y: -0.125 },
    { x: 1e-100, y: -1e-100 }];
  let count = 0, maxDistance = 0;
  for (const [i, a] of samples.entries()) for (const b of samples.slice(i + 1)) {
    const expected = ref.distance(a, b);
    const actual = g.distance(a, b);
    assert.ok(positiveULPs(actual, expected) <= 8, JSON.stringify({ a, b, actual, expected }));
    assert.equal(g.distance(b, a), actual);
    maxDistance = Math.max(maxDistance, expected);
    ++count;
  }
  assert.equal(count, 78);
  assert.ok(maxDistance > 70);
  const x = { x: 1 - e, y: 0 };
  for (const k of [0.125, 0.7, 3, 16, 1e-6]) {
    const model = g.create({ curvature: -k * k });
    const expected = ref.distance(x, far[2], model.k);
    assert.ok(positiveULPs(model.distance(x, far[2]), expected) <= 8);
  }
});

test('audit / independent Lorentz projections verify bearings, logs and Levi-Civita transport', () => {
  const points = [...ordinary, ...far, { x: 0.25 + 2 ** -54, y: -0.125 }];
  for (const a of points) for (const b of points) {
    const delta = ref.transport(a, b);
    assert.ok(angleError(g.transportAngle(a, b, 0.733), 0.733 + delta) < 3e-15);
    nearPoint(g.parallelTransport(a, b, { x: -2, y: 5 }), {
      x: -2 * Math.cos(delta) - 5 * Math.sin(delta),
      y: -2 * Math.sin(delta) + 5 * Math.cos(delta)
    }, 1e-14);
    if (a === b) continue;
    const heading = ref.bearing(a, b), d = ref.distance(a, b);
    assert.ok(angleError(g.bearing(a, b), heading) < 3e-15);
    nearPoint(g.log(a, b), { x: d * Math.cos(heading), y: d * Math.sin(heading) }, 3e-15 * d);
  }
});

// Unlike the engine's complex-disk update, integrate in the ambient
// Lorentz space from a high-precision frame, then project to the disk.
function lorentzStep(p, yaw, length, k) {
  const { h, ex, ey, m } = ref.frame(p);
  const c = Math.cosh(k * length), s = Math.sinh(k * length);
  const z = h.map((v, i) => c * ref.roundRatio(v, m) + s * (
    Math.cos(yaw) * ref.roundRatio(ex[i], m) + Math.sin(yaw) * ref.roundRatio(ey[i], m)
  ));
  return { x: z[0] / (1 + z[2]), y: z[1] / (1 + z[2]) };
}
test('audit / independent geodesic motion checks negative steps and off-axis strafing', () => {
  for (const k of [0.25, 1, 3]) {
    const model = g.create({ curvature: -k * k });
    for (const p of ordinary) for (const yaw of [-1.2, 0, 2.98]) {
      const q = ref.klein(p), h = ref.lorentz(p);
      nearPoint(model.toKlein(p), q, 6e-16);
      nearPoint(model.fromKlein(q), p, 6e-16);
      nearPoint(model.fromHyperboloid(h), p, 6e-16);
      for (const d of [-1.25 / k, 1e-8 / k, 1.63 / k]) {
        const expected = lorentzStep(p, yaw, d, k);
        nearPoint(model.move(p, yaw, d), expected, 3e-15);
        nearPoint(model.exp(p, { x: d * Math.cos(yaw), y: d * Math.sin(yaw) }), expected, 3e-15);
        const state = model.advance({ point: p, heading: yaw - 0.6 }, d, 0.6);
        nearPoint(state.point, expected, 3e-15);
        const expectedHeading = yaw - 0.6 + ref.transport(p, expected);
        assert.ok(angleError(state.heading, expectedHeading) < 2e-14);
      }
    }
  }
});

test('audit / opposing horizons still admit a well-resolved central midpoint', () => {
  const a = { x: 1 - e, y: 0 }, b = { x: -1 + e, y: 0 };
  assert.throws(() => g.toLocal(a, b), RangeError);
  // A rounded output may still lie inside the disk, with a completely
  // wrong distance. Homogeneous points avoid an accidental loss of 39 units.
  const charts = [[far[1], far[4]], [far[2], far[0]], [far[3], far[4]]];
  for (const [p, q] of charts) {
    const a = { x: -p.x, y: -p.y };
    assert.ok(ref.distance(p, q) > 70);
    assert.throws(() => g.toLocal(p, q), RangeError);
    assert.throws(() => g.fromLocal(a, q), RangeError);
    assert.throws(() => g.apply(g.isometry(a), q), RangeError);
    assert.deepEqual(g.toLocal(O, q), q);
    assert.deepEqual(g.fromLocal(O, q), q);
    assert.deepEqual(g.apply(g.isometry(), q), q);
  }
  for (const q of [{ x: 0.2, y: 0.03 }, { x: 0.9932466322317892, y: 0.11602209944751381 }]) {
    assert.deepEqual(g.toLocal(O, q), q);
    assert.deepEqual(g.toLocal(q, O), { x: -q.x, y: -q.y });
    assert.deepEqual(g.fromLocal(O, q), q);
    assert.deepEqual(g.apply(g.isometry(), q), q);
    assert.deepEqual(g.apply(g.isometry(q), O), q);
  }
  nearPoint(g.midpoint(a, b), O, 1e-14);
  for (const t of [0.4, 0.499, 0.5, 0.501, 0.6]) {
    const x = Math.tanh((0.5 - t) * ref.distance(a, b) / 2);
    nearPoint(g.interpolate(a, b, t), { x, y: 0 }, 1e-14);
  }
});

test('audit / limiting visual direction must stay finite or request recentring', () => {
  for (const angle of [0.1, 0.2, 0.3, 1.4]) {
    const p = { x: -Math.cos(angle), y: -Math.sin(angle) };
    if (!g.isPoint(p)) continue; // last-bit trig rounding is platform dependent
    let endpoint;
    try {
      endpoint = g.idealEndpoint(p, angle);
    } catch (error) {
      assert.ok(error instanceof RangeError);
      continue;
    }
    near(Math.hypot(endpoint.x, endpoint.y), 1, 3e-15);
  }
});
