'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const g = require('../geometry.js');
const pi = Math.PI, halfPi = pi / 2;
function near(value, expected, tolerance = 2e-11) {
  assert.ok(Number.isFinite(value) && Math.abs(value - expected) <= tolerance,
    'got ' + value + ', expected ' + expected + ', tolerance ' + tolerance);
}
// Test-only oracle. It uses neither disk coordinates nor any distance,
// holonomy, projection or trigonometry routine from FP.geometry.
// A 3-vector in the observer's tangent space has components (x,y,z).
const combine = (x, u, y, v) => u.map((a, i) => x * a + y * v[i]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0]];
}
function unsigned(a, b) {
  return Math.atan2(Math.hypot(...cross(a, b)), dot(a, b));
}
function frame(azimuth, pitch, roll) {
  const x = Math.cos(azimuth), y = Math.sin(azimuth);
  const u = [x * Math.cos(pitch), y * Math.cos(pitch), Math.sin(pitch)];
  const lateral = [-y, x, 0];
  return [u, combine(Math.cos(roll), lateral, Math.sin(roll), cross(u, lateral))];
}

// A product point is (X,Y,T,z) with -T^2+X^2+Y^2=-1 in curvature units
// and physical height z. A tangent's first three components are expressed
// in a unit orthonormal frame at O. The fixed horizontal metric rescaling
// leaves the Levi-Civita connection unchanged.
function endpoint(k, distance, [x, y, z]) {
  const speed = Math.hypot(x, y), s = k * distance * speed;
  const scale = speed ? Math.sinh(s) / speed : 0;
  return [x * scale, y * scale, Math.cosh(s), distance * z];
}
function transport4(P, Q, V) {
  // The unique Lorentz boost in span(P,Q) sends P to Q. The vector
  // correction is parallel to P+Q, perpendicular to its fixed complement.
  const lorentz = (a, b) => a[0] * b[0] + a[1] * b[1] - a[2] * b[2];
  const h = lorentz(V, Q) / (1 - lorentz(P, Q));
  return [V[0] + h * (P[0] + Q[0]), V[1] + h * (P[1] + Q[1]),
    V[2] + h * (P[2] + Q[2]), V[3]];
}
function readings(k, a, b, C, [u, e]) {
  const v = combine(Math.cos(C), u, Math.sin(C), e);
  const w = combine(Math.SQRT1_2, u, Math.SQRT1_2, e);
  const O = [0, 0, 1, 0], A = endpoint(k, a, u), B = endpoint(k, b, v);
  function loop(x) {
    let value = [x[0], x[1], 0, x[2]];
    for (const [p, q] of [[O, A], [A, B], [B, O]]) value = transport4(p, q, value);
    near(value[2], 0, 2e-12); near(value[3], x[2], 0);
    const y = [value[0], value[1], value[3]];
    near(Math.hypot(...y), 1, 2e-12);
    return y;
  }
  const axis = cross(u, e), marker = loop([1, 0, 0]);
  const horizontal = h => [h[0], h[1], 0];
  return {
    angles: [u, e, w].map(x => unsigned(x, loop(x))),
    signedRotation: Math.atan2(marker[1], marker[0]),
    inclination: Math.atan2(Math.hypot(axis[0], axis[1]), Math.abs(axis[2])),
    horizontal: {a: a * Math.hypot(u[0], u[1]), b: b * Math.hypot(v[0], v[1]),
      C: unsigned(horizontal(u), horizontal(v))}
  };
}
const forM = m => 2 * Math.asin(Math.sqrt(m) / 2);

test('three transported probes recover unknown tilt from independent product boosts', () => {
  const cases = [
    [1, 0.9, 1.35, 1.1, frame(0.4, 0.5, 0.3)],
    [2.2, 0.35, 0.71, 0.55, frame(0.2, -0.25, 2.1)],
    [0.3, 3, 4, 2.25, frame(1.4, 1.08, 0.5)],
    [0.8, 1.4, 0.9, 1.4, frame(-0.5, 0.91, -0.61)],
    [1.1, 0.8, 1.1, 0.98, frame(0, 0.1, 1.56)],
    [0.6, 1.1, 0.35, 2.42, frame(-0.21, -0.62, 0)],
    [1.7, 0.4, 0.6, pi / 2, frame(0.51, 0, -0.55)]
  ];
  for (const [k, a, b, C, basis] of cases) {
    const reading = readings(k, a, b, C, basis);
    const answer = g.inferTiltedHolonomy(a, b, C, reading.angles);
    assert.equal(answer.status, 'negative');
    near(answer.k, k, 2e-9); near(answer.curvature, -k * k, 5e-9);
    near(answer.defect, Math.abs(reading.signedRotation));
    near(answer.inclination, reading.inclination);
    for (const field of ['a', 'b', 'C']) near(answer.horizontal[field], reading.horizontal[field]);
  }
});

test('an orientation reversal hides the sign of rotation, preserving all three readouts', () => {
  const basis = frame(1.2, -0.41, 0.76);
  const mirror = basis.map(([x, y, z]) => [x, -y, z]);
  const x = readings(1.3, 0.85, 1.29, 0.67, basis);
  const y = readings(1.3, 0.85, 1.29, 0.67, mirror);
  near(x.signedRotation + y.signedRotation, 0);
  assert.ok(Math.abs(x.signedRotation) > 0.1);
  for (let i = 0; i < 3; ++i) near(x.angles[i], y.angles[i]);
  const a = g.inferTiltedHolonomy(0.85, 1.29, 0.67, x.angles);
  const b = g.inferTiltedHolonomy(0.85, 1.29, 0.67, y.angles);
  near(a.k, 1.3); near(b.k, 1.3); near(a.inclination, b.inclination);
});

test('two equal probe readings admit a continuum of distinct negative curvatures', () => {
  // For m1=m2=1, M12=lambda-1, the observed vertical axis in the hinge
  // basis is (X,-X,Z). The horizontal projected arms have length 1/sqrt(lambda).
  // At lambda=3/2 their tanh product is exactly (sqrt(5)-1)/2.
  for (const lambda of [1, 1.1, 1.5, 1.9, 1.99, 1.999]) {
    const X = Math.sqrt((lambda - 1) / lambda), Z = Math.sqrt((2 - lambda) / lambda);
    const h = Math.SQRT1_2, basis = [[h, -Z * h, X], [h, Z * h, -X]];
    const C = Math.acos(lambda - 1), D = forM(lambda);
    const q = Math.sin(D / 2) / Math.sin(C + D / 2);
    const k = 2 * Math.sqrt(lambda) * Math.atanh(Math.sqrt(q));
    if (lambda === 1) near(k, 2 * Math.atanh(3 ** -0.25));
    if (lambda === 1.5) near(k, Math.sqrt(6) * Math.atanh(Math.sqrt((Math.sqrt(5) - 1) / 2)));
    if (lambda === 1.999) assert.ok(k > 6);
    const {angles} = readings(k, 1, 1, halfPi, basis);
    near(angles[0], pi / 3); near(angles[1], pi / 3); near(angles[2], D);
    const answer = g.inferTiltedHolonomy(1, 1, halfPi, [pi / 3, pi / 3, D]);
    assert.equal(answer.status, 'negative');
    near(answer.k, k, 3e-10); near(answer.horizontal.C, C);
  }
});

test('the sign of the off-diagonal term matters even at fixed defect and inclination', () => {
  const lambda = 1.2, D = forM(lambda);
  const estimates = [];
  for (const sign of [-1, 1]) {
    const C = Math.acos(sign * 0.2), m45 = 1 + sign * 0.2;
    const x = g.inferTiltedHolonomy(1, 1, halfPi, [pi / 3, pi / 3, forM(m45)]);
    assert.equal(x.status, 'negative');
    near(x.horizontal.C, C); near(x.defect, D);
    near(x.inclination, Math.acos(Math.sqrt(2 / 3)));
    estimates.push(x.k);
  }
  assert.ok(estimates[0] > estimates[1] + 0.5);
});

// z=|cos(inclination)|. Set z=j*t and enforce the same projected defect
// D=t for j=1,2. The true curvatures stay separated but all three observed
// unsigned angles differ only to cubic order as the hinge becomes vertical.
function nearVertical(t, j) {
  const z = j * t, x = Math.sqrt((1 - z * z) / 2), h = Math.SQRT1_2;
  const U = Math.sqrt((1 + z * z) / 2), C = 2 * Math.atan(z);
  const q = Math.sin(t / 2) / Math.sin(C + t / 2);
  const k = 2 / U * Math.atanh(Math.sqrt(q));
  const measured = readings(k, 1, 1, halfPi, [[h, -z * h, x], [h, z * h, -x]]);
  return {k, measured};
}
test('near-vertical hinges have a sharp cubic absolute-noise ambiguity', () => {
  for (const t of [0.08, 0.04, 0.02, 0.01, 0.005]) {
    const a = nearVertical(t, 1), b = nearVertical(t, 2);
    assert.ok(a.k - b.k > 0.38);
    for (const {k, measured} of [a, b]) {
      near(measured.angles[2], t);
      const answer = g.inferTiltedHolonomy(1, 1, halfPi, measured.angles);
      assert.equal(answer.status, 'negative'); near(answer.k, k, 2e-9);
    }
    for (const i of [0, 1]) {
      const gap = b.measured.angles[i] - a.measured.angles[i];
      near(gap / t ** 3, 1.5 * Math.SQRT1_2, 2 * t * t);
    }
  }
});

test('changing physical units leaves measured tilts unchanged and rescales curvature quadratically', () => {
  const a = 0.84, b = 1.2, C = 1.05, k = 1.25;
  const q = readings(k, a, b, C, frame(0.34, -0.43, 0.25));
  for (const scale of [1e-75, 1e-6, 1, 1e6, 1e75]) {
    const answer = g.inferTiltedHolonomy(a * scale, b * scale, C, q.angles);
    assert.equal(answer.status, 'negative');
    near(answer.k * scale, k); near(answer.curvature * scale * scale, -k * k);
    near(answer.horizontal.a / scale, q.horizontal.a);
    near(answer.horizontal.b / scale, q.horizontal.b);
    near(answer.inclination, q.inclination);
  }
});

test('a vertical hinge has a degenerate horizontal loop and cannot reveal curvature', () => {
  const basis = [[1, 0, 0], [0, 0, 1]];
  for (const k of [0.11, 1, 2.5]) {
    const q = readings(k, 0.75, 0.9, 1.19, basis);
    for (const angle of q.angles) near(angle, 0);
    near(q.signedRotation, 0);
  }
  const answer = g.inferTiltedHolonomy(0.75, 0.9, 1.19, [0, 0, 0]);
  assert.equal(answer.status, 'unidentifiable'); assert.equal(answer.reason, 'zero');
});

test('indefinite, oversized and geometrically impossible positive-definite readings fail', () => {
  const estimate = m => g.inferTiltedHolonomy(1, 1, halfPi, m.map(forM));
  // Individually, all nine readouts lie in (0,pi).
  assert.throws(() => estimate([0.25, 0.25, 1.2]), RangeError); // determinant < 0
  assert.throws(() => estimate([3, 3, 1.5]), RangeError); // lambda_max = 4.5
  assert.throws(() => estimate([3, 3, 3]), RangeError); // D=2pi/3, C_h=pi/2
});

function diskEndpoint(k, distance, v) {
  const [x, y, t, z] = endpoint(k, distance, v);
  return {x: x / (1 + t), y: y / (1 + t), z};
}
test('forward observations agree with the product boosts in shifted charts', () => {
  const k = 1.65, z = g.create({curvature: -k * k});
  const a = 0.88, b = 1.1, C = 0.93, basis = frame(0.76, -0.27, 0.45);
  const [u, e] = basis, v = combine(Math.cos(C), u, Math.sin(C), e);
  const expected = readings(k, a, b, C, basis);
  function translated({x, y, z}) {
    const h = 0.35, j = -0.4, r = 1 + h * x + j * y, t = h * y - j * x;
    const n = r * r + t * t;
    return {x: ((x + h) * r + (y + j) * t) / n, y: ((y + j) * r - (x + h) * t) / n, z: z + 2};
  }
  const o = translated({x: 0, y: 0, z: 0});
  const answer = z.measureTiltedHolonomy(o, translated(diskEndpoint(k, a, u)), translated(diskEndpoint(k, b, v)));
  near(answer.a, a); near(answer.b, b); near(answer.C, C);
  for (let i = 0; i < 3; ++i) near(answer.deflections[i], expected.angles[i]);
});

test('near-flat non-axial probes avoid cancellation and squared-chord underflow', () => {
  const o = {x: 0, y: 0, z: 0}, [u, e] = frame(0.69, 0.5, 0.26);
  const a = 0.8, b = 1.1, C = 1.05, v = combine(Math.cos(C), u, Math.sin(C), e);
  const w = combine(Math.SQRT1_2, u, Math.SQRT1_2, e);
  const area = a * b * Math.sin(C) * Math.abs(cross(u, e)[2]) / 2;
  for (const k of [1e-8, 1e-9, 1e-24, 1e-90, 1e-150]) {
    const z = g.create({curvature: -k * k});
    const q = z.measureTiltedHolonomy(o, diskEndpoint(k, a, u), diskEndpoint(k, b, v));
    // The Euclidean leading area and the probe's horizontal norm give
    // delta_i/k^2 to within O(k^2), without subtracting unit vectors.
    [u, e, w].forEach(([x, y], i) => near(q.deflections[i] / (k * k), area * Math.hypot(x, y)));
    const r = g.inferTiltedHolonomy(q.a, q.b, q.C, q.deflections);
    assert.equal(r.status, 'negative'); near(r.k / k, 1);
  }
});

test('rank or chord saturation cannot hide an impossible rotation', () => {
  const incompatible = [[forM(3), forM(3), 0], Array(3).fill(pi - 1e-12)];
  for (const q of incompatible) {
    assert.throws(() => g.inferTiltedHolonomy(1, 1, halfPi, q), RangeError);
    assert.equal(g.tiltedBounds(1, 1, halfPi, q), null);
  }
});

test('an independent error box enclosing a cubic ambiguity retains both curvatures', () => {
  for (const t of [0.04, 0.01, 0.003, 1e-4]) {
    const x = nearVertical(t, 1), y = nearVertical(t, 2);
    const u = x.measured.angles, v = y.measured.angles;
    const angles = u.map((a, i) => (a + v[i]) / 2);
    const errors = u.map((a, i) => Math.abs(a - v[i]) / 2 + 2e-14);
    for (const bits of [64, 192]) {
      const cert = g.tiltedBounds(1, 1, halfPi, angles, errors, {bits});
      assert.ok(cert);
      assert.ok(cert.k[0] <= y.k && x.k <= cert.k[1]);
      assert.ok(cert.curvature[0] <= -x.k * x.k && -y.k * y.k <= cert.curvature[1]);
      if (bits === 192) {
        assert.ok(cert.k[0] > 0.9 && cert.k[1] < 1.45);
      }
    }
  }
});

// Independent high-precision forward check for the selected literal
// binary64 inputs. These are numerical reference signs, not a second
// interval library. 2^512 scaling is exact for every number tested here.
function forwardSigns(a, b, C, delta) {
  const S = 1n << 512n;
  const fixed = x => BigInt(x * 2 ** 512);
  const mul = (x, y) => x * y / S;
  const sq = x => mul(x, x);
  function root(x) {
    // Restoring binary square root, two input bits per step.
    let remainder = x * S, y = 0n;
    const first = 2 * Math.floor((remainder.toString(2).length - 1) / 2);
    for (let bit = 1n << BigInt(first); bit; bit >>= 2n) {
      if (remainder >= y + bit) {
        remainder -= y + bit;
        y = (y >> 1n) + bit;
      } else y >>= 1n;
    }
    return y;
  }
  function trig(x, odd) {
    let term = odd ? x : S, sum = term;
    for (let n = odd ? 3n : 2n; term; n += 2n) {
      term = -term * x * x / (S * S * n * (n - 1n));
      sum += term;
    }
    return sum;
  }
  function tanhHalf(x) {
    let term = S, sum = S;
    for (let n = 1n; term; ++n) {
      term = term * x / (S * n);
      sum += term;
    }
    return (sum - S) * S / (sum + S);
  }
  const [A, T, W] = delta.map(d => 4n * sq(trig(fixed(d) / 2n, true)));
  const B = W - (A + T) / 2n;
  const lambda = (A + T + root(sq(A - T) + 4n * sq(B))) / 2n;
  const c = trig(fixed(C), false), s = trig(fixed(C), true);
  const p = mul(A, c) + mul(B, s), q = mul(root(mul(A, T) - sq(B)), s);
  const r = root(sq(p) + sq(q));
  const h1 = mul(fixed(a), root(A * S / lambda));
  const h2 = fixed(b) * r / root(A * lambda / S);
  // Forward squared rotation chord: 4 (u q)^2 / ((r-u p)^2+(u q)^2).
  // This avoids using either inverse angle or a root solver as an oracle.
  function residual(k) {
    const u = mul(tanhHalf(mul(k, h1)), tanhHalf(mul(k, h2)));
    const x = mul(u, q), y = r - mul(u, p);
    return (4n * S - lambda) * x * x - lambda * y * y;
  }
  return {atK: k => residual(fixed(k)), atCurvature: K => residual(root(fixed(-K)))};
}

test('interval roots bracket independent 512-bit forward signs at low and high precision', () => {
  const cases = [
    [0.8, 1.1, 1.05, readings(1.21, 0.8, 1.1, 1.05, frame(0.69, 0.5, 0.26)).angles],
    [1, 1, halfPi, nearVertical(1e-4, 1).measured.angles],
    [1, 1, halfPi, [1e-16, 1e-16, 1e-16]],
    [1, 1, 1e-9, Array(3).fill(pi - 2e-9)],
    [1, 1, 2e-8, Array(3).fill(pi - 2.2e-8)],
    [1, 1, pi - 1e-5, Array(3).fill(1e-6)]
  ];
  for (const args of cases) {
    const f = forwardSigns(...args);
    for (const bits of [64, 192, 384]) {
      const cert = g.tiltedBounds(...args, undefined, {bits});
      assert.ok(cert);
      const [lo, hi] = cert.k, [a, b] = cert.curvature;
      assert.ok(f.atK(lo) <= 0n && (hi === Infinity || f.atK(hi) >= 0n));
      assert.ok(f.atCurvature(b) <= 0n && (a === -Infinity || f.atCurvature(a) >= 0n));
      if (bits === 384) assert.ok(lo > 0 && hi - lo <= 8 * Number.EPSILON * hi);
    }
  }
});

test('valid near-pi defects retain their tiny angular complement and saturation margin', () => {
  // The first largest chord rounds to 2, while using asin on the second
  // once displaced k by more than 1.5. Both triangles are finite.
  for (const [C, D, expected] of [
    [1e-9, pi - 2e-9, 43.52597292762728],
    [2e-8, pi - 2.2e-8, 39.83709367826073]
  ]) {
    const delta = [D, D, D], fit = g.inferTiltedHolonomy(1, 1, C, delta);
    assert.equal(fit.status, 'negative'); assert.equal(fit.nearSaturation, true);
    near(fit.k, expected, 2e-12); near(fit.defect, D, 1e-15);
    near(fit.horizontal.C, C, 1e-20);
    const f = forwardSigns(1, 1, C, delta);
    assert.ok(f.atK(fit.bracket[0]) <= 0n && f.atK(fit.bracket[1]) >= 0n);
  }
});
