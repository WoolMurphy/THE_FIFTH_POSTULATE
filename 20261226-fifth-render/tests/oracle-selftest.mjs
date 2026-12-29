// Run with node tests/oracle-selftest.mjs. No browser, WebGL or FP modules needed.
import assert from 'node:assert/strict';
import { generateCases, hitWall, hitWallByHalfPlane, knownCases, ray } from './oracle.mjs';

const near = (actual, expected, tolerance = 1e-11, label = 'scalar') => {
  const error = Math.abs(actual - expected);
  assert.ok(error <= tolerance, label + ' got ' + actual + ', expected ' + expected +
    ', absolute error ' + error + ', tolerance ' + tolerance);
  return error;
};
function vec(actual, expected, tolerance, label = 'vector') {
  assert.equal(actual.length, expected.length);
  return Math.max(...actual.map((value, i) =>
    near(value, expected[i], tolerance, label + '[' + i + ']')));
}
function match(actual, expected, tolerance = 1e-11, label = '') {
  if (expected === null) {
    assert.equal(actual, null, label + ' expected no intersection');
    return 0;
  }
  assert.ok(actual !== null, label + ' missed a known intersection');
  return Math.max(
    near(actual.distance, expected.distance, tolerance, label + ' depth'),
    near(actual.u, expected.u, tolerance, label + ' arc'),
    near(actual.z, expected.z, tolerance, label + ' height'),
    vec(actual.normal, expected.normal, tolerance, label + ' normal'),
  );
}
const unit = v => v.map(x => x / Math.hypot(...v));
const eye = { position: [0, 0], eyeHeight: 1.5, yaw: 0, pitch: 0, fov: Math.PI / 2 };
const wall = { a: [15 / 37, -16 / 37], b: [15 / 37, 16 / 37], bottom: 0, top: 3 };
const straight = [1, 0, 0];
const oblique = unit([5, 4, 0]);
const ln2 = Math.LN2;
const ln3 = Math.log(3);
const center = { distance: ln2, u: ln3, z: 1.5, normal: [-1, 0, 0] };
const flank = { distance: Math.acosh(25 / 16), u: Math.log(6), z: 1.5, normal: [-40 / 41, 9 / 41, 0] };

// The Cayley and Lorentz routes should agree with closed-form fixtures, not just each other.
for (const trace of [hitWall, hitWallByHalfPlane]) {
  match(trace(eye, straight, wall), center);
  match(trace(eye, oblique, wall), flank);
  match(trace(eye, oblique, { ...wall, a: wall.b, b: wall.a }), { ...flank, u: Math.log(1.5) });
  near(trace(eye, unit([15, 16, 0]), wall).u, Math.log(9));
  near(trace(eye, unit([15, -16, 0]), wall).u, 0);
  match(trace(eye, straight, { ...wall, top: 1.5 }), center);
  match(trace(eye, straight, { ...wall, bottom: 1.5 }), center);
  match(trace(eye, straight, { ...wall, bottom: 1.500001 }), null);
  match(trace(eye, [-1, 0, 0], wall), null);
  match(trace(eye, [0, 0, -1], wall), null);
  match(trace(eye, [0, 0, 1], wall), null);
  match(trace(eye, unit([15, 16.01, 0]), wall), null);
  match(trace(eye, [0.6, 0.8, 0], wall), null); // Ideal intersection with supporting line.
  match(trace(eye, straight, { ...wall, a: wall.b }), null);
  match(trace(eye, straight, { ...wall, top: 0 }), null);
  match(trace(eye, straight, { ...wall, a: [0.2, 0], b: [0.4, 0] }), null);
  match(trace(eye, straight, { ...wall, a: [-0.2, -0.1], b: [0.2, 0.1] }), null);

  // The same disk coordinates give different occlusion at different K.
  const downward = [0.8, 0, -0.6];
  const ledge = { ...wall, bottom: 1, top: 2 };
  match(trace(eye, downward, ledge), null);
  match(trace(eye, downward, ledge, -4), {
    distance: 5 * ln2 / 8, u: ln3 / 2, z: 1.5 - 3 * ln2 / 8, normal: [-1, 0, 0],
  });
  match(trace(eye, downward, wall, -1 / 16), null);
  const lighting = unit([Math.log(4), 0, 3]);
  const low = { ...eye, eyeHeight: 0 };
  const beam = trace(low, lighting, { ...wall, bottom: 1.45, top: 1.55 });
  near(beam.z, 1.5);
  near(beam.distance, Math.hypot(Math.log(4), 3) / 2);
  match(trace(low, lighting, { ...wall, bottom: 2, top: 2.1 }), null);
}

// Perspective orientation, pitch-induced within-column azimuth change, and top-left pixel origin.
vec(ray(eye, 50, 25, 101, 51), straight);
vec(ray(eye, 0, 0, 2, 2), unit([1, 0.5, 0.5]));
vec(ray(eye, 3, 1, 4, 2), unit([1, -1.5, -0.5]));
vec(ray({ ...eye, yaw: Math.PI / 2 }, 0, 0, 1, 1), [0, 1, 0]);
vec(ray({ ...eye, pitch: Math.PI / 2 }, 0, 0, 1, 1), [0, 0, 1]);
{
  const tilted = { ...eye, pitch: Math.PI / 4 };
  const azimuth = v => Math.atan2(v[1], v[0]);
  near(azimuth(ray(tilted, 1, 0, 2, 2)), -Math.atan(Math.SQRT2));
  near(azimuth(ray(tilted, 1, 1, 2, 2)), -Math.atan(Math.SQRT2 / 3));
}

// Complex disk isometries. Rotate the direction by arg F'(camera.position).
function rotate(p, phi) {
  return [Math.cos(phi) * p[0] - Math.sin(phi) * p[1],
    Math.sin(phi) * p[0] + Math.cos(phi) * p[1]];
}
function transport(input, expected, c, phi) {
  const { camera, wall: w, dir, curvature } = input;
  const denominator = ([x, y]) => [1 + c[0] * x + c[1] * y, c[0] * y - c[1] * x];
  const transform = p => {
    const v = rotate(p, phi);
    const [a, b] = denominator(v);
    const x = v[0] + c[0];
    const y = v[1] + c[1];
    return [(a * x + b * y) / (a * a + b * b), (a * y - b * x) / (a * a + b * b)];
  };
  const [a, b] = denominator(rotate(camera.position, phi));
  const angle = phi - 2 * Math.atan2(b, a);
  return {
    input: {
      camera: { ...camera, position: transform(camera.position), yaw: camera.yaw + angle },
      dir: [...rotate(dir, angle), dir[2]], curvature,
      wall: { ...w, a: transform(w.a), b: transform(w.b) },
    },
    expected: expected && { ...expected, normal: [...rotate(expected.normal, angle), 0] },
  };
}
const evaluate = (trace, { camera, dir, wall, curvature }) => trace(camera, dir, wall, curvature);
for (const shift of [[0, 0.5], [0.28, -0.63], [0, 0.9999]]) {
  const moved = transport({ camera: eye, dir: straight, wall }, center, shift, 0);
  match(evaluate(hitWall, moved.input), moved.expected, 2e-9);
  match(evaluate(hitWallByHalfPlane, moved.input), moved.expected, 2e-9);
}

// Check the Jacobi area factor with finite differences of the Poincaré
// exponential map. Both perturbations are unit vectors on the direction sphere.
const difference = (f, h) => {
  const a = f(-h), b = f(h);
  return b.map((v, i) => (v - a[i]) / (2 * h));
};
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
let areaError = 0;
for (const k of [1e-6, 0.5, 1, 2]) {
  for (const w of [0, -0.6, 0.999, 1]) {
    const t = 1.6;
    const q = Math.sqrt(1 - w * w);
    const x = k * t * q;
    const baseRadius = Math.tanh(x / 2);
    const scale = 2 / (k * (1 - baseRadius * baseRadius));
    const change = v => difference(angle => {
      const d = [q, 0, w].map((e, i) => Math.cos(angle) * e + Math.sin(angle) * v[i]);
      const speed = Math.hypot(d[0], d[1]);
      const radius = Math.tanh(k * t * speed / 2);
      return [scale * d[0] * radius / speed, scale * d[1] * radius / speed, t * d[2]];
    }, 1e-5);
    const area = Math.hypot(...cross(change([0, 1, 0]), change([-w, 0, q])));
    const exact = t * t * (x === 0 ? 1 : Math.sinh(x) / x);
    areaError = Math.max(areaError, near(area, exact, 3e-7, 'wavefront area'));
  }
}

// The tilted off-axis ray on example B exercises both the depth and the UV
// terms of the first-hit differential. Angular variations stay inside the wall.
let differentialError = 0;
{
  const q = 0.8, w = -0.6;
  const theta = Math.atan2(4, 5), elevation = Math.asin(w);
  const s = Math.acosh(25 / 16), t = s / q;
  const nr = -4 / Math.sqrt(41), nt = 5 / Math.sqrt(41);
  const delta = (azimuth, tilt) => {
    const v = [Math.cos(tilt) * Math.cos(azimuth), Math.cos(tilt) * Math.sin(azimuth), Math.sin(tilt)];
    const h = hitWallByHalfPlane(eye, v, wall);
    return [h.distance, h.u, h.z];
  };
  const tangentShift = Math.sinh(s);
  const dt = -nt * tangentShift / (nr * q);
  const dAzimuth = difference(h => delta(theta + h, elevation), 1e-5);
  const dElevation = difference(h => delta(theta, elevation + h), 1e-5);
  differentialError = Math.max(
    vec(dAzimuth, [dt, -tangentShift / nr, w * dt], 3e-8, 'azimuth gradient'),
    vec(dElevation, [t * w / q, 0, t / q], 3e-8, 'elevation gradient'),
  );
}

// Far wall tests exercise the region where even a correctly rounded float32
// Klein scalar has already become indistinguishable from the ideal boundary.
function perpendicularWall(radius, halfLength) {
  const x = Math.sinh(radius) * Math.cosh(halfLength);
  const y = Math.sinh(halfLength);
  const w = 1 + Math.cosh(radius) * Math.cosh(halfLength);
  return { ...wall, a: [x / w, -y / w], b: [x / w, y / w] };
}
assert.ok(Math.fround(Math.tanh(9.0)) < 1);
assert.equal(Math.fround(Math.tanh(9.1)), 1);
let farError = 0;
for (const r of [0.0001, 0.02, 3, 6, 8, 9.1, 12, 14]) {
  const far = perpendicularWall(r, 0.57);
  const truth = { ...center, distance: r, u: 0.57 };
  farError = Math.max(farError, match(hitWall(eye, straight, far), truth, 2e-8, 'r=' + r));
}
{
  const q = 1e-8;
  const w = Math.sqrt(1 - q * q);
  const almostVertical = hitWall(eye, [q, 0, w], perpendicularWall(q, 0.2));
  match(almostVertical, { ...center, distance: 1, z: 1.5 + w, u: 0.2 }, 1e-7);
}

// The generator knows each target before constructing its endpoints.
const count = 1000;
const seed = 0x5f1f7026;
assert.deepEqual(generateCases(4, seed), generateCases(4, seed));
assert.notDeepEqual(generateCases(4, seed), generateCases(4, seed + 1));
assert.deepEqual(generateCases(0, seed), []);
let hits = 0;
let index = 0;
let mainError = 0;
let cayleyError = 0;
let movedError = 0;
for (const { input, expected } of knownCases(count, seed)) {
  const label = 'seed ' + seed + ' #' + index;
  try {
    if (expected) hits++;
    vec(ray(input.camera, 3, 2, 7, 5), input.dir, 2e-14, label + ' center ray');
    const hit = evaluate(hitWall, input);
    mainError = Math.max(mainError, match(hit, expected, 2e-10, label + ' main'));
    cayleyError = Math.max(cayleyError,
      match(evaluate(hitWallByHalfPlane, input), expected, 2e-10, label + ' half-plane'));
    if (hit) {
      near(Math.hypot(...hit.normal), 1, 2e-14, label + ' normal length');
      assert.ok(hit.normal[0] * input.dir[0] + hit.normal[1] * input.dir[1] < 0);
    }
    const moved = transport(input, expected, [0.42, -0.38], 1.12);
    movedError = Math.max(movedError,
      match(evaluate(hitWall, moved.input), moved.expected, 2e-9, label + ' moved'));
  } catch (error) {
    console.error(label, JSON.stringify(input));
    throw error;
  }
  index++;
}
assert.equal(index, count);
assert.equal(hits, 700);
assert.throws(() => hitWall(eye, straight, wall, 0), RangeError);
assert.throws(() => hitWall(eye, straight, { ...wall, b: [0, 1] }), RangeError);
assert.throws(() => hitWall(eye, [0, 0, 0], wall), RangeError);
assert.throws(() => ray(eye, 0, 0, 0, 2), RangeError);
assert.throws(() => ray({ ...eye, fov: Math.PI }, 0, 0, 1, 1), RangeError);
assert.throws(() => generateCases(-1), RangeError);
console.log('Oracle PASS | closed forms, angular edge cases, curvature and precision');
console.log(JSON.stringify({
  seed, count, hits, misses: count - hits,
  maxAbsComponentError: { main: mainError, halfPlane: cayleyError, isometry: movedError, farSeries: farError },
  finiteDifferenceError: { wavefrontArea: areaError, firstHitGradient: differentialError },
}));
