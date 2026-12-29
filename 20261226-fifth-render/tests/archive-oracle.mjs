// node tests/archive-oracle.mjs
// Only public APIs. A midpoint half-turn, integer Lorentz address, physical
// parallel transport and a door-guided return are checked independently.
import assert from 'node:assert/strict';
import '../renderer.js';

const R = globalThis.FP.renderer;
const { PI, cos, sin, atan2, asinh, asin, acosh, atanh, tanh, sinh, cosh,
  sqrt, hypot, abs, max, round } = Math;
const h = acosh(sqrt(3));          // Dimensionless {6,6} inradius
const circum = acosh(3);
const axis = i => PI / 2 + i * PI / 3;
const polar = (a, r) => [cos(a) * tanh(r / 2), sin(a) * tanh(r / 2)];
const wrap = a => atan2(sin(a), cos(a));
const subtract = (a, b) => hypot(a[0] - b[0], a[1] - b[1]);
const camera = (position, yaw) => ({ position, yaw, pitch: -0.19, eyeHeight: 1.54, fov: 1.21 });
const identity = [1n, 0n, 0n, 0n, 1n, 0n, 0n, 0n, 1n];
const seed = 0x61726368;
let state = seed;
const stats = { seed, exactChecks: 0, changes: 0, shortSteps: 0, returns: 0,
  returnSteps: 0, maxTimeBits: 0, maxErrors: {} };
function check(field, error, limit = 2e-11) {
  assert.ok(error <= limit, field + ' error ' + error + ' exceeds ' + limit);
  stats.maxErrors[field] = max(stats.maxErrors[field] ?? 0, error);
}
function randomEdge() {
  state ^= state << 13;
  state ^= state >>> 17;
  state ^= state << 5;
  return (state >>> 0) % 6;
}

// In ordinary Minkowski coordinates a half-turn fixes the midpoint M
// and negates every tangent vector, so X ↦ −X−2<M,X>M. Change basis with
// D=diag(√2,√6,1); integer rounding is certified for these six small matrices.
function deriveGate(index) {
  const a = axis(index), m = [sinh(h) * cos(a), sinh(h) * sin(a), cosh(h)];
  const scale = [sqrt(2), sqrt(6), 1];
  return Array.from({ length: 9 }, (_, n) => {
    const i = Math.floor(n / 3), j = n % 3;
    const x = ((i === j ? -1 : 0) - 2 * m[i] * m[j] * (j === 2 ? -1 : 1)) * scale[j] / scale[i];
    assert.ok(abs(round(x) - x) < 1e-12);
    return BigInt(round(x));
  });
}
const gates = Array.from({ length: 6 }, (_, i) => deriveGate(i));
function product(a, b) {
  const r = Array(9).fill(0n);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    for (let n = 0; n < 3; n++) r[i * 3 + j] += a[i * 3 + n] * b[n * 3 + j];
  }
  return r;
}
function address(matrix) {
  assert.equal(matrix.length, 9);
  assert.ok(matrix.every(x => typeof x === 'bigint'));
  assert.ok(matrix[8] >= 1n);
  const J = [2n, 6n, -1n];
  for (let i = 0; i < 3; i++) for (let j = i; j < 3; j++) {
    let x = 0n;
    for (let n = 0; n < 3; n++) x += J[n] * matrix[3 * n + i] * matrix[3 * n + j];
    assert.equal(x, i === j ? J[i] : 0n, 'Aᵀ diag(2,6,−1) A');
  }
  const [a, b, c, d, e, f, g, q, t] = matrix;
  assert.equal(a * (e * t - f * q) + b * (f * g - d * t) + c * (d * q - e * g), 1n);
  stats.maxTimeBits = max(stats.maxTimeBits, t.toString(2).length);
  stats.exactChecks++;
}
function entry(chart) {
  assert.equal(chart.atEntry, true);
  assert.equal(chart.centerDistance, 0);
  assert.equal(chart.returnGate, null);
  assert.deepEqual(chart.matrix, identity);
  check('entryPoint', subtract(chart.map([0.06, -0.17]), [0.06, -0.17]));
  check('entryHeading', abs(wrap(chart.heading([0.06, -0.17], 0.67) - 0.67)));
}

// The gate sends 0 to the neighboring center c and reverses the radial
// direction. The unique orientation-preserving disk isometry doing that is
// f(z)=(c−z)/(1−conj(c)z). Its derivative supplies the chart angle directly.
function halfTurn(index, p, yaw) {
  const [cx, cy] = polar(axis(index), 2 * h);
  const [x, y] = p;
  const a = 1 - cx * x - cy * y, b = cy * x - cx * y, d = a * a + b * b;
  return {
    position: [((cx - x) * a + (cy - y) * b) / d, ((cy - y) * a - (cx - x) * b) / d],
    yaw: wrap(yaw + PI - 2 * atan2(b, a)),
  };
}
function transform(path, p, yaw) {
  let pose = { position: p, yaw };
  for (const index of path) pose = halfTurn(index, pose.position, pose.yaw);
  return pose;
}
function projections(chart, path) {
  for (const p of [[0, 0], [0.16, -0.22], [-0.26, 0.17], polar(PI / 3, circum)]) {
    const a = 0.73 + p[1], expected = transform(path, p, a);
    const actual = chart.map(p);
    assert.ok(hypot(...actual) < 1);
    check('mapDisk', subtract(expected.position, actual), 2e-10);
    check('heading', abs(wrap(chart.heading(p, a) - expected.yaw)), 2e-10);
  }
}
function checkPose(out, expected) {
  check('rebaseDisk', subtract(out.position, expected.position), 2e-10);
  check('rebaseYaw', abs(wrap(out.yaw - expected.yaw)), 2e-10);
  assert.equal(out.eyeHeight, 1.54);
  assert.equal(out.pitch, -0.19);
  assert.equal(out.fov, 1.21);
}
function cross(chart, i, yaw = 0.37, position = polar(axis(i), 2 * h)) {
  const steps = chart.steps;
  const cam = camera(position, yaw);
  const expected = halfTurn(i, position, yaw);
  const out = chart.rebase(cam);
  assert.equal(out.transitions, 1);
  assert.equal(chart.steps, steps + 1);
  checkPose(out, expected);
  stats.changes++;
  return out;
}

// Drive a return entirely by the current local gate. The original path
// is never replayed. The matrix serves only as an independent certificate.
function followGates(chart, k) {
  const budget = Math.ceil(12 * k * chart.centerDistance) + 2;
  let n = 0;
  while (!chart.atEntry) {
    assert.ok(++n < budget, 'Return path did not converge');
    const before = chart.matrix, distance = chart.centerDistance;
    const gate = chart.returnGate;
    assert.ok(gate && Number.isInteger(gate.index) && gate.index >= 0 && gate.index < 6);
    check('gateMidpoint', subtract(gate.position, polar(axis(gate.index), h)));
    const [x, y] = gate.position;
    const f = 2 / (1 + x * x + y * y); // Double the midpoint's intrinsic distance.
    cross(chart, gate.index, atan2(y, x), [f * x, f * y]);
    const after = chart.matrix;
    assert.deepEqual(after, product(gates[gate.index], before));
    assert.ok(after[8] < before[8], 'Integer time coordinate must descend strictly');
    assert.ok(chart.centerDistance < distance, 'Physical center distance must descend');
    if (n % 64 === 0 || chart.atEntry) address(after);
  }
  entry(chart); // A pure rotation about the entrance would fail here.
  stats.returns++;
  stats.returnSteps += n;
  return n;
}

// Independent parallel transport along one geodesic. The hyperboloid
// tangent formula is U ↦ U+(A+B)<U,B>/(1−<A,B>).
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] - a[2] * b[2];
const lift = ([x, y]) => [2 * x, 2 * y, 1 + x * x + y * y].map(v => v / (1 - x * x - y * y));
const disk = A => [A[0] / (1 + A[2]), A[1] / (1 + A[2])];
function tangent([x, y], a) {
  const t = 2 * (x * cos(a) + y * sin(a)) / (1 - x * x - y * y);
  return [cos(a) + t * x, sin(a) + t * y, t];
}
const heading = (p, T) => atan2(dot(tangent(p, PI / 2), T), dot(tangent(p, 0), T));
function transport(p, q, az) {
  const A = lift(p), B = lift(q), U = tangent(p, az);
  const f = dot(U, B) / (1 - dot(A, B));
  return heading(q, U.map((v, i) => v + f * (A[i] + B[i])));
}
function shift([a, b], [x, y]) {
  const u = 1 + a * x + b * y, v = a * y - b * x, d = u * u + v * v;
  return [((a + x) * u + (b + y) * v) / d, ((b + y) * u - (a + x) * v) / d];
}

function vertexWalk(k, radius, sign) {
  // Six dual centers surround the root vertex at azimuth π/3. Shrink
  // their circumradius about that vertex to obtain nontrivial holonomy.
  const chart = R.builders.archiveChart(-k * k);
  const vertex = polar(PI / 3, circum);
  const point = i => shift(vertex, polar(-2 * PI / 3 - sign * i * PI / 3, radius));
  const side = 2 * asinh(0.5 * sinh(radius));
  const beta = 2 * asin(cos(PI / 6) / cosh(side / 2));
  const holonomy = sign * (4 * PI - 6 * beta); // Gauss–Bonnet, clockwise for sign=+1.
  const gateOffset = h - atanh(tanh(radius) * cos(PI / 6));
  assert.ok(abs(gateOffset / k) < 1.12 / 2, 'Path must fit the central openings');
  const expectedEdges = sign === 1 ? [0, 1, 2, 3, 4, 5] : [5, 4, 3, 2, 1, 0];
  const path = [];
  const initialYaw = 0.41;
  let world = point(0), yaw = initialYaw, local = camera(world, initialYaw), M = identity;
  // An odd count prevents exactly sampling the bisector on a normal step.
  const parts = 41;
  for (let i = 0; i < 6; i++) {
    const A = lift(point(i)), B = lift(point(i + 1));
    for (let j = 1; j <= parts; j++) {
      const a = sinh(side * (1 - j / parts)), b = sinh(side * j / parts);
      const next = disk(A.map((x, n) => (a * x + b * B[n]) / sinh(side)));
      const relative = heading(world, lift(next)) - yaw;
      const ds = side / (k * parts);
      // Actual UI movement, followed by its local chart update.
      const moved = R.math.moveCamera(local, ds * cos(relative), -ds * sin(relative), -k * k);
      local = chart.rebase(moved);
      yaw = transport(world, next, yaw);
      world = next;
      const crossed = j === (parts + 1) / 2;
      assert.equal(local.transitions, crossed ? 1 : 0);
      if (crossed) {
        const edge = expectedEdges[i];
        path.push(edge);
        M = product(gates[edge], M);
        assert.deepEqual(chart.matrix, M);
        // The very same global vertex becomes the next endpoint after the half-turn.
        check('fixedVertex', subtract(chart.map(vertex), polar(PI / 3 + sign * path.length * PI / 3, circum)));
        projections(chart, path);
        stats.changes++;
      }
      checkPose(local, transform(path, world, yaw));
      stats.shortSteps++;
    }
  }
  assert.equal(chart.steps, 6);
  entry(chart);
  check('loopClosure', subtract(local.position, point(0)), 2e-10);
  check('parallelTransport', abs(wrap(local.yaw - yaw)), 2e-10);
  check('holonomy', abs(wrap(local.yaw - initialYaw - holonomy)), 2e-10);
}

function elementary(k) {
  const chart = R.builders.archiveChart(-k * k);
  entry(chart);
  const copy = chart.matrix;
  copy[8] = 2n;
  entry(chart);
  for (let i = 0; i < 6; i++) {
    const m = polar(axis(i), h);
    const atSeam = chart.rebase(camera(m, 0.28));
    assert.equal(atSeam.transitions, 0);
    entry(chart);
    const outside = shift(m, polar(axis(i) + 0.43, 0.011));
    cross(chart, i, -2.31, outside);
    assert.deepEqual(chart.matrix, gates[i]);
    address(chart.matrix);
    check('gateFixed', subtract(chart.map(m), m));
    check('gateHalfTurn', abs(wrap(chart.heading(m, 0.2) - 0.2 - PI)));
    check('centerDistance', abs(chart.centerDistance - 2 * h / k));
    projections(chart, [i]);
    assert.equal(chart.returnGate.index, i);
    cross(chart, i);
    entry(chart);
  }
  assert.equal(chart.steps, 12);
  chart.reset();
  assert.equal(chart.steps, 0);
  // A single call can cross several charts. Its matrix must include all
  // intermediate transformations, not just the last reported neighbor.
  const path = [2, 5, 2, 5];
  const pos = polar(axis(2), 2 * h * path.length);
  const cam = chart.rebase(camera(pos, -0.74));
  assert.equal(cam.transitions, path.length);
  assert.equal(chart.steps, path.length);
  checkPose(cam, transform(path, pos, -0.74));
  assert.deepEqual(chart.matrix, path.reduce((M, i) => product(gates[i], M), identity));
  projections(chart, path);
  stats.changes += path.length;
  chart.reset();
  entry(chart);
}

function finiteBall(k) {
  // Exhaust every path of length ≤3, including immediate reversals and
  // the first vertex cycles. Distinct routes to the same center must not
  // leave distinct frames at the entrance or elsewhere in this patch.
  const centers = new Map();
  for (let n = 0; n <= 3; n++) for (let word = 0; word < 6 ** n; word++) {
    const chart = R.builders.archiveChart(-k * k);
    let M = identity;
    for (let j = 0; j < n; j++) {
      const i = Math.floor(word / 6 ** j) % 6;
      cross(chart, i);
      M = product(gates[i], M);
    }
    const actual = chart.matrix;
    assert.deepEqual(actual, M);
    const key = [actual[2], actual[5], actual[8]].join('/');
    if (centers.has(key)) assert.deepEqual(actual, centers.get(key));
    centers.set(key, actual);
    address(actual);
    followGates(chart, k);
  }
  assert.equal(centers.size, 181);
  stats.uniqueInThreeLayers = centers.size;
}
function longAxis(k, length) {
  const chart = R.builders.archiveChart(-k * k);
  const path = [];
  let older = 1n, previous = 5n, yaw = 0.37;
  for (let n = 1; n <= length; n++) {
    const edge = n % 2 ? 0 : 3;
    path.push(edge);
    yaw = cross(chart, edge, yaw).yaw;
    // cosh((n+1)2h) = 2 cosh(2h) cosh(n2h) − cosh((n−1)2h).
    if (n > 1) [older, previous] = [previous, 10n * previous - older];
    assert.equal(chart.matrix[8], previous);
    check('centerDistance', abs(chart.centerDistance - 2 * h * n / k));
    if (n <= 10) projections(chart, path);
    if (n === 11) {
      assert.throws(() => chart.map([0, 0]), RangeError);
      assert.throws(() => chart.heading([0, 0], 0.1), RangeError);
    }
    if (n % 64 === 0 || n === length) address(chart.matrix);
  }
  if (length > 400) assert.equal(Number(chart.matrix[8]), Infinity);
  assert.equal(followGates(chart, k), length);
  assert.equal(chart.steps, 2 * length);
}
function randomReturns(k, length) {
  const chart = R.builders.archiveChart(-k * k);
  let previous = -1;
  for (let n = 0; n < length; n++) {
    let i = randomEdge();
    if (i === previous) i = (i + 2) % 6;
    cross(chart, i);
    previous = i;
    if (n % 64 === 0 || n + 1 === length) address(chart.matrix);
  }
  followGates(chart, k);
  chart.reset();
  entry(chart);
  assert.equal(chart.steps, 0);
}

for (const k of [0.5, 1, 2]) {
  elementary(k);
  vertexWalk(k, circum, 1);
  vertexWalk(k, circum - 0.18, 1);
  vertexWalk(k, circum - 0.18, -1);
  longAxis(k, k === 1 ? 768 : 72);
  for (const length of [5, 8, 13, 27, 41, 63]) randomReturns(k, length);
}
finiteBall(1);
randomReturns(1, 640);
assert.ok(stats.maxTimeBits > 1024);
console.log('Archive chart oracle PASS', JSON.stringify(stats));
