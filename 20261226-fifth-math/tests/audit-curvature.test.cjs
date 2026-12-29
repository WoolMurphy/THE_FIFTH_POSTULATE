'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const g = require('../geometry.js');
const ref = require('../tools/audit-oracle.cjs');
const O = { x: 0, y: 0 };
const { PI, sin, cos, sinh, cosh } = Math;
const near = (x, y, tolerance) =>
  assert.ok(Math.abs(x - y) <= tolerance, x + ' vs ' + y + ' +/- ' + tolerance);
const horizontal = x => ({ x, y: 0 });
const vertical = y => ({ x: 0, y });

test('audit / recover k from integer-Lorentz chords or independently integrated triangle defect', () => {
  for (const [p, q] of [[0.5, 0.75], [0.125, 0.5], [0.2, 0.65], [0.65, 0.65]]) {
    const P = horizontal(p), Q = vertical(q);
    const defect = ref.kleinArea([O, P, Q], 1, 32);
    const a = ref.distance(O, P), b = ref.distance(O, Q), c = ref.distance(P, Q);
    for (const scale of [0.125, 1, 2.5, 1024]) {
      const byDistance = g.inferCurvature(scale * a, scale * b, PI / 2, scale * c);
      const byArea = g.inferFromHolonomy(scale * a, scale * b, PI / 2, defect);
      for (const fit of [byDistance, byArea]) {
        near(fit.k * scale, 1, 2e-13);
        near(fit.curvature * scale * scale, -1, 4e-13);
        assert.ok(fit.bracket[0] <= fit.k && fit.k <= fit.bracket[1]);
      }
      near(byDistance.residual, 0, 3e-15 * scale);
    }
  }
  assert.equal(g.inferCurvature(3, 4, PI / 2, 5).k, 0);
  assert.equal(g.inferFromHolonomy(3, 4, PI / 2, 0).k, 0);
  assert.throws(() => g.inferCurvature(3, 4, PI / 2, 4.9), RangeError);
  assert.throws(() => g.inferCurvature(3, 4, PI / 2, 7), RangeError);
  assert.throws(() => g.inferFromHolonomy(3, 4, PI / 2, PI / 2), RangeError);
});

test('audit / two known radii, no known angle: both angle and curvature are identifiable', () => {
  for (const k of [0.5, 1, 2]) for (const [u, v] of [
    [0.5, 0.8], [0.8, 13 / 14], [0.2, 0.5], [0.5, 0.85], [0.25, 0.3]
  ]) {
    const r = ref.distance(O, horizontal(u), k), R = ref.distance(O, horizontal(v), k);
    const chord = t => ref.distance(horizontal(t), vertical(t), k);
    const c1 = chord(u), c2 = chord(v);
    assert.ok(c1 / r < c2 / R && R - c2 / 2 > r - c1 / 2);
    const fit = g.inferTwoScale(r, c1, c2, R);
    near(fit.k, k, 1e-12);
    near(fit.angle, PI / 2, 2e-13);
    if (u === 0.5 && v === 0.8) near(g.inferTwoScale(r, c1, c2).k, k, 1e-12);
  }
  const flat = g.inferTwoScale(1, 1, 2);
  assert.equal(flat.k, 0);
  near(flat.angle, PI / 3, 1e-15);
  assert.throws(() => g.inferTwoScale(1, 1, 1.99), RangeError); // chord ratio too small
  assert.throws(() => g.inferTwoScale(1, 1, 3), RangeError);    // limiting infinite k
});

test('audit / a flat glide-reflection quotient fools two-scale inversion on nonminimizing arms', () => {
  // Quotient of R^2 by (x,y) -> (x + 7/5, -y), a free isometry.
  // Odd powers flip y. The nearest lift is among the two closest integers
  // of each parity. The outer arm is a geodesic but is not minimizing.
  const u = [3 / 5, 4 / 5], v = [-4 / 5, -3 / 5];
  function quotientDistance(r) {
    const d = [];
    for (let n = -3; n <= 4; ++n) {
      const x = r * (u[0] - v[0]) - n * 7 / 5;
      const y = r * (u[1] - (n % 2 ? -v[1] : v[1]));
      d.push(Math.hypot(x, y));
    }
    return Math.min(...d);
  }
  const c1 = quotientDistance(1), c2 = quotientDistance(2);
  near(c1, 1 / 5, 1e-15);
  near(c2, Math.sqrt(53) / 5, 1e-15);
  const fit = g.inferTwoScale(1, c1, c2);
  near(fit.curvature, -6.00975409143928, 5e-13);
  near(fit.angle, 0.0860073934488074, 1e-14);
  // A measured physical angle would expose this counterfeit immediately.
  const actualAngle = Math.acos(u[0] * v[0] + u[1] * v[1]);
  assert.throws(() => g.inferCurvature(1, 1, actualAngle, c1), RangeError);
});

test('audit / a vertical product plane is exactly flat even when the floor has K = -1', () => {
  const origin = { ...O, z: 0 };
  const chord = r => {
    const a = g.product.rayAt(origin, { x: 1, y: 0, z: 0 }, r);
    const b = g.product.rayAt(origin, { x: 0, y: 0, z: 1 }, r);
    return g.product.distance(a, b);
  };
  assert.equal(g.inferTwoScale(1, chord(1), chord(2)).k, 0);
  assert.equal(g.inferCurvature(1, 1, PI / 2, chord(1)).k, 0);
  assert.equal(g.curvature, -1);
});

test('audit / differential sensitivity agrees with independent central differences and the flat limit', () => {
  const a = 1.4, b = 1.1, C = 0.5, K = -1.69;
  const noise = { a: 0.01, b: 0.02, C: 0.003, c: 0.004 };
  const analytic = g.create({ curvature: K }).hingeSensitivity(a, b, C, noise);
  // Direct law of cosines is well-conditioned on this particular fixture.
  function chord(x, y, theta, curvature) {
    const k = Math.sqrt(-curvature);
    return Math.acosh(cosh(k * x) * cosh(k * y) -
      sinh(k * x) * sinh(k * y) * cos(theta)) / k;
  }
  const numerical = [];
  const h = 1e-5;
  for (let i = 0; i < 4; ++i) {
    const left = [a, b, C, K], right = [a, b, C, K];
    left[i] -= h; right[i] += h;
    numerical.push((chord(...right) - chord(...left)) / (2 * h));
  }
  for (const [i, field] of ['dcda', 'dcdb', 'dcdC', 'dcdK'].entries()) {
    near(numerical[i], analytic[field], 2e-9);
  }
  near(analytic.sigmaK, Math.hypot(noise.a * numerical[0], noise.b * numerical[1],
    noise.C * numerical[2], noise.c) / Math.abs(numerical[3]), 2e-9);
  const tiny = g.create({ curvature: -1e-24 }).hingeSensitivity(a, b, C);
  const euclidean = Math.sqrt(a * a + b * b - 2 * a * b * cos(C));
  near(tiny.dcdK, -((a * b * sin(C)) ** 2) / (6 * euclidean), 8e-16);
});

test('audit / interval envelope finds an interior perpendicular and tolerates flat rounding', () => {
  // a ranges over [.2,1.7]. The minimizing foot is inside this interval
  // rather than at any corner. The maximum feasible k is exactly 1.5.
  const k = 1.5, C = 0.7, b = 1;
  const foot = Math.atanh(Math.tanh(k * b) * cos(C)) / k;
  assert.ok(foot > 0.2 && foot < 1.7);
  const c = Math.asinh(sinh(k * b) * sin(C)) / k;
  const fit = g.curvatureBounds(0.95, b, C, c, { a: 0.75 });
  assert.equal(fit.k[0], 0);
  near(fit.k[1], k, 5e-12);
  assert.ok(fit.curvature[0] <= -k * k && fit.curvature[1] === 0);
  assert.equal(g.curvatureBounds(3, 4, PI / 2, 3.5), null);
  assert.equal(g.curvatureBounds(3, 4, PI / 2, 6.9, { c: 0.2 }).k[1], Infinity);
  const measured = g.create({ curvature: -1e-16 }).sideSAS(1, 0.6, 0.1);
  const weak = g.curvatureBounds(1, 0.6, 0.1, measured);
  assert.ok(weak && weak.k[0] === 0 && weak.k[1] >= 1e-8);
});

test('audit / chord boxes recover two distinct limiting curvatures without a known hinge angle', () => {
  // Forward, dimensionless half-chord formula. Different box corners
  // saturate the lower and upper k bounds. Both radii are assumed exact.
  const outer = (x, a, t) => Math.asinh(sinh(x * t) * sinh(x * a) / sinh(x)) / x;
  for (const ratio of [1.37, 2, 3.1]) for (const r of [0.02, 1, 12.5]) {
    const A0 = 0.35, A1 = 0.45;
    const B0 = outer(0.6, A1, ratio), B1 = outer(2.4, A0, ratio);
    assert.ok(B0 < B1);
    const fit = g.twoScaleBounds(r, r * (A0 + A1), r * (B0 + B1),
      { c1: r * (A1 - A0), c2: r * (B1 - B0) }, r * ratio);
    assert.ok(fit.k[0] <= 0.6 / r && fit.k[1] >= 2.4 / r);
    near(r * fit.k[0], 0.6, 5e-13);
    near(r * fit.k[1], 2.4, 5e-13);
    near(-fit.curvature[0] * r * r, 2.4 ** 2, 3e-12);
    near(-fit.curvature[1] * r * r, 0.6 ** 2, 3e-12);
  }
  assert.equal(g.twoScaleBounds(1, 1, 1.9), null);
  assert.equal(g.twoScaleBounds(1, 1, 3.1), null);
  assert.equal(g.twoScaleBounds(1, 1, 2).k[0], 0);
  assert.deepEqual(g.twoScaleBounds(1, 1, 2.5, { c2: 0.51 }).k, [0, Infinity]);
  assert.throws(() => g.twoScaleBounds(1, 1, 2, { c1: 1 }), RangeError);
  assert.throws(() => g.twoScaleBounds(1, 1, 2, { c2: -1 }), RangeError);
});

test('audit / a saturated two-scale observation cannot identify the true curvature reliably', () => {
  // Nominal k=20 and angle=3. One bit of cancellation in the difference
  // of chord deficits changes the fitted k dramatically.
  const c1 = 1.9797491843808406, c2 = 1.9997491843808404;
  const fit = g.inferTwoScale(0.99, c1, c2, 1);
  assert.ok(fit.nearSaturation);
  const bounds = g.twoScaleBounds(0.99, c1, c2, { c1: 1e-15, c2: 1e-15 }, 1);
  assert.ok(bounds.k[0] < 20);
  assert.equal(bounds.k[1], Infinity);
});

test('audit / three-step inverse recovers rational Lorentz walks on both sides of r=1', () => {
  // Boost with cosh(k*step)=5/3 and sinh(k*step)=4/3, then use
  // cos(turn)=c/m, sin(turn)=s/m. Integer coordinates stay exact.
  for (const [c, s, m] of [[3, 4, 5], [-3, -4, 5], [-4, 3, 5], [-12, -5, 13]]) {
    let x = 0, y = 0, t = 1, den = 1;
    const points = [];
    for (let i = 0; i < 3; ++i) {
      const u = c * x - s * y, v = s * x + c * y;
      [x, y, t] = [5 * u + 4 * m * t, 3 * v, 4 * u + 5 * m * t];
      den *= 3 * m;
      assert.equal(t * t - x * x - y * y, den * den);
      points.push({ x: x / (t + den), y: y / (t + den) });
    }
    for (const k of [0.125, 1, 8]) {
      const [step, d2, d3] = points.map(p => ref.distance(O, p, k));
      const fit = g.inferThreeStep(step, d2, d3);
      assert.equal(fit.status, 'negative');
      assert.ok(fit.turnResolved && !fit.nearSaturation);
      near(fit.k / k, 1, 3e-13);
      near(fit.absTurn, Math.acos(c / m), 1e-13);
      const { k: [lo, hi] } = g.threeStepBounds(step, d2, d3);
      assert.ok(lo <= k && k <= hi);
    }
  }
});

test('audit / three-step branch point, finite boxes and asymptotic boundary', () => {
  for (const [r, y, reason] of [[0, 1, 'backtrack'], [1, 0, 'triangle'], [2, 3, 'straight']]) {
    const fit = g.inferThreeStep(1, r, y);
    assert.equal(fit.status, 'unidentifiable');
    assert.equal(fit.reason, reason);
    assert.equal(fit.saturationDistance, y);
    assert.deepEqual(g.threeStepBounds(1, r, y).k, [0, Infinity]);
    assert.throws(() => g.inferThreeStep(1, r, y + 0.5), RangeError);
    assert.equal(g.threeStepBounds(1, r, y + 0.5), null);
  }
  assert.equal(g.inferThreeStep(1, 1.5, 1.25).status, 'flat-limit');
  assert.throws(() => g.inferThreeStep(1, 1.5, 2), RangeError);
  assert.equal(g.threeStepBounds(1, 1.5, 2).k[1], Infinity);
  const triangle = g.threeStepBounds(1, 1, 0.5, { d2: 0.125 });
  assert.ok(triangle.k[0] > 2 && triangle.k[1] === Infinity);
  // The two branches are monotone in opposite directions, so the corners
  // which attain the lower and upper k endpoints also switch places.
  const third = (r, x) => Math.asinh(Math.abs(sinh(r * x) ** 2 / sinh(x) - sinh(x))) / x;
  for (const [far, close] of [[0.5, 0.52], [1.6, 1.58]]) {
    const a = third(far, 0.5), b = third(close, 1.5);
    assert.ok(b > a);
    const box = g.threeStepBounds(1, (close + far) / 2, (a + b) / 2,
      { d2: Math.abs(far - close) / 2, d3: (b - a) / 2 });
    assert.ok(box.k[0] <= 1 && box.k[1] >= 3);
    near(box.k[0], 1, 5e-12);
    near(box.k[1], 3, 5e-12);
  }
});

test('audit / flat cylinder fakes three-step curvature even with minimizing unit steps', () => {
  // Translation by (7/4, 2) has length >2, so every unit step is
  // uniquely minimizing. Only the second return chord changes lift.
  const p = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const d = ([x, y], [u, v]) => Math.min(...[-1, 0, 1].map(n =>
    Math.hypot(u - x + n * 7 / 4, v - y + n * 2)));
  for (let i = 1; i <= 3; ++i) assert.equal(d(p[i - 1], p[i]), 1);
  const r = d(p[0], p[2]), y = d(p[0], p[3]);
  assert.equal(r, 1.25);
  assert.equal(y, 1);
  const fit = g.inferThreeStep(1, r, y);
  near(fit.curvature, -5.894828265142178, 2e-13);
  near(fit.absTurn, 2.3490218494878716, 1e-14);
  // A different way to fake both readings in the ordinary plane:
  // use two unequal turns.
  const a = 2 * Math.acos(r / 2), b = Math.acos((y * y - r * r - 1) / (2 * r)) - a / 2;
  assert.ok(Math.abs(a - b) > 0.1);
  near(Math.hypot(1 + cos(a), sin(a)), r, 1e-15);
  near(Math.hypot(1 + cos(a) + cos(a + b), sin(a) + sin(a + b)), y, 1e-15);
});

test('audit / independent range perturbations approach the three-step noise infimum', () => {
  // Fixed k=1 and exact step. Central differences in physical distances
  // include the change in the fitted (unknown) turn.
  const beta = 0.508555610268736;
  const p = 1 / Math.tanh(beta) - 1;
  near(beta + p * Math.log1p(-Math.exp(-2 * beta)), 0, 5e-15);
  const limit = Math.hypot(1, p) / (beta / Math.tanh(beta) - Math.log(2 * sinh(beta)));
  for (const x of [2, 6, 10, 40]) {
    const step = 2 * x, d2 = 2 * (x - beta);
    const d3 = 2 * Math.asinh(sinh(2 * x - beta) * sinh(beta) / sinh(x));
    const fit = g.inferThreeStep(step, d2, d3);
    near(fit.k, 1, 5e-14);
    assert.equal(fit.turnResolved, x < 40);
    const h = 1e-5;
    const K = (u, v) => g.inferThreeStep(step, d2 + u, d3 + v).curvature;
    const sigma = Math.hypot(K(h, 0) - K(-h, 0), K(0, h) - K(0, -h)) / (2 * h);
    if (x <= 10) assert.ok(sigma > limit);
    if (x >= 10) near(sigma, limit, 3e-7);
  }
});
