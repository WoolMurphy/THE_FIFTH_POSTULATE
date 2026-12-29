// Run with node tests/curved-oracle.mjs. Exercises only the public CPU API.
// The cylinder reference uses an upper half-plane distance function and
// monotone interval bisection. It does not use the renderer's two-root formula.
import assert from 'node:assert/strict';
import '../renderer.js';

const R = globalThis.FP.renderer;
const { abs, asin, asinh, atan2, cos, cosh, exp, hypot, log, max, min, PI, sin, sinh, sqrt, tanh } = Math;
const TAU = 2 * PI;
const empty = { floor: false, ceiling: false };
const seed = 0x746f7275;
let state = seed;
function random(a, b) {
  state ^= state << 13;
  state ^= state >>> 17;
  state ^= state << 5;
  return a + (b - a) * (state >>> 0) / 4294967296;
}
const stats = {
  seed, counts: { cylinders: 0, misses: 0, entry: 0, exit: 0, caps: 0, rim: 0,
    tangent: 0, grazing: 0, rings: 0, ringGaps: 0, slabs: 0, notches: 0 },
  errors: { ordinary: {}, tangent: {}, grazing: {}, rings: {}, slabs: {} },
};
function record(group, key, error, tolerance) {
  assert.ok(error <= tolerance, group + ' ' + key + ' error ' + error + ' > ' + tolerance);
  const fields = stats.errors[group];
  fields[key] = max(error, fields[key] ?? 0);
}
const mul = ([x, y], [u, v]) => [x * u - y * v, x * v + y * u];
const div = ([x, y], [u, v]) => [(x * u + y * v) / (u * u + v * v), (u * y - v * x) / (u * u + v * v)];
const shift = ([a, b], [x, y]) => div([a + x, b + y], [1 + a * x + b * y, a * y - b * x]);
const polar = (center, angle, s, k) => shift(center,
  [cos(angle) * tanh(k * s / 2), sin(angle) * tanh(k * s / 2)]);
const factor = p => 1 - p[0] ** 2 - p[1] ** 2;
const distance = (a, b, k) => 2 * asinh(hypot(a[0] - b[0], a[1] - b[1]) /
  sqrt(factor(a) * factor(b))) / k;
const bearing = (a, b) => atan2(b[1] - a[1], b[0] - a[0]) -
  atan2(a[1] * b[0] - a[0] * b[1], 1 - a[0] * b[0] - a[1] * b[1]);
function ray(position, eyeHeight, dir, k) {
  const n = hypot(...dir), h = hypot(dir[0], dir[1]);
  const q = h / n, w = dir[2] / n, az = atan2(dir[1], dir[0]);
  const camera = { position, eyeHeight, yaw: az, pitch: asin(w), fov: 1.1 };
  const point = t => polar(position, az, t * q, k);
  const z = t => eyeHeight + w * t;
  return { camera, dir, k, q, w, az, point, z };
}
function aimed(eye, height, target, z, k) {
  const a = bearing(eye, target), s = distance(eye, target, k);
  const d = [s * cos(a), s * sin(a), z - height];
  return { ...ray(eye, height, d, k), t: hypot(s, z - height) };
}
function cast(scene, line, near = 0.003, far = 12) {
  return R.prepare({ curvature: -line.k * line.k, ...empty, ...scene })
    .castRay(line.camera, line.dir, { near, far });
}
function comparePoint(group, line, hit, t, tolerance) {
  record(group, 'depth', abs(t - hit.distance), tolerance);
  record(group, 'z', abs(line.z(t) - hit.z), tolerance);
  record(group, 'position', distance(line.point(t), hit.position, line.k), 2 * tolerance);
}

// Adversarial near-tangent inputs are poorly conditioned even in binary64.
// Compute the signed X/Y ratio with exact integer products on the given inputs,
// then return to binary64. The scale cancels before division. This check
// distinguishes a true secant from a miss due to a rounded test fixture.
function exactRatio(p, c, dir) {
  const scale = 1n << 128n;
  const fixed = x => BigInt(x * 2 ** 128);
  const [a, b] = p.map(fixed), [x, y] = c.map(fixed), [u, v] = dir.map(fixed);
  const re = scale * scale - a * x - b * y, im = b * x - a * y;
  const forward = u * (x - a) + v * (y - b), left = u * (y - b) - v * (x - a);
  const numerator = 2n * (im * forward - re * left);
  const denominator = (scale * scale - a * a - b * b) * (scale * scale - x * x - y * y);
  return Number(numerator) / Number(denominator) / hypot(dir[0], dir[1]);
}

function planeCenter(line, center, compensated) {
  // F(z) = i(1 + ζ)/(1 − ζ), ζ = exp(−i az) (z−eye)/(1−conj(eye)z).
  // Eye maps to i. Increasing horizontal arclength maps to the positive y-axis.
  const eye = line.camera.position;
  const dx = center[0] - eye[0], dy = center[1] - eye[1];
  const a = 1 - eye[0] * center[0] - eye[1] * center[1];
  const b = eye[1] * center[0] - eye[0] * center[1];
  const forward = dx * cos(line.az) + dy * sin(line.az);
  const left = dy * cos(line.az) - dx * sin(line.az);
  const den = (a - forward) ** 2 + (b - left) ** 2;
  const y = factor(eye) * factor(center) / den;
  const x = compensated ? y * exactRatio(eye, center, line.dir) : 2 * (b * forward - a * left) / den;
  return [x, y];
}
function bisect(f, lo, hi) {
  const start = f(lo), end = f(hi);
  if (abs(start) < 3e-14) return lo;
  if (abs(end) < 3e-14) return hi;
  if (start * end >= 0) return null;
  for (let i = 0; i < 64; i++) {
    const mid = 0.5 * (lo + hi);
    if (mid === lo || mid === hi) break;
    if (f(mid) * start > 0) lo = mid;
    else hi = mid;
  }
  return 0.5 * (lo + hi);
}
function cylinderReference(line, cylinder, near, far, compensated) {
  const { k, w, q, z } = line;
  const [x, y] = planeCenter(line, cylinder.position, compensated);
  const H = t => exp(k * q * t);
  const clearance = t => {
    const h = H(t);
    return 2 * asinh(hypot(x, y - h) / (2 * sqrt(h * y))) / k - cylinder.radius;
  };
  const all = [];
  const side = (t, type) => {
    if (t == null || t < near || t >= far || z(t) < cylinder.bottom - 1e-11 ||
      z(t) > cylinder.top + 1e-11) return;
    all.push({ t, type });
  };
  if (q > 0) {
    // cosh(k*d)=(x²+y²+h²)/(2*h*y). Its derivative with respect to h has
    // the sign of h²−x²−y², giving at most two monotone root brackets.
    const middle = min(far, max(0, log(hypot(x, y)) / (k * q)));
    const closest = clearance(middle);
    if (compensated) assert.ok(abs(closest) > 1e-12, 'Insufficient separation from an exact tangent');
    if (abs(closest) <= 4e-14) side(middle, 'tangent');
    else if (closest < 0) {
      side(bisect(clearance, 0, middle), 'entry');
      side(bisect(clearance, middle, far), 'exit');
    }
  }
  if (cylinder.caps !== false && w !== 0) {
    for (const h of [cylinder.bottom, cylinder.top]) {
      const t = (h - line.camera.eyeHeight) / w;
      if (t >= near && t < far && clearance(t) <= 1e-11) all.push({ t, type: 'cap' });
    }
  }
  all.sort((a, b) => a.t - b.t);
  return { all, x, y, H };
}
function checkCylinder(label, line, cylinder, opts = {}) {
  const { near = 0.003, far = 12, grazing = false, known, type } = opts;
  const ref = cylinderReference(line, cylinder, near, far, grazing);
  const hit = cast({ cylinders: [cylinder] }, line, near, far);
  const { x, y, H, all } = ref;
  const first = all[0];
  try {
    stats.counts.cylinders++;
    if (grazing) stats.counts.grazing++;
    if (known === null) assert.equal(first, undefined);
    else if (known !== undefined) assert.ok(first && abs(first.t - known) < 1e-8);
    if (type !== undefined) assert.equal(first?.type, type);
    assert.equal(!!hit, !!first, 'Cylinder visibility');
    if (!first) { stats.counts.misses++; return; }
    assert.equal(hit.kind, 'cylinder');
    assert.equal(hit.id, cylinder.id);
    // A side and cap can share the exact same first point. Both face normals
    // are valid there, but a later exit cannot substitute for the shared rim.
    const tied = all.filter(candidate => abs(candidate.t - first.t) < 2e-9);
    if (tied.length > 1) stats.counts.rim++;
    const actual = tied.find(c => (c.type === 'cap') === (hit.u === null));
    assert.ok(actual, 'Wrong first surface or missing cap');
    const tangent = actual.type === 'tangent';
    const group = grazing ? 'grazing' : tangent ? 'tangent' : 'ordinary';
    const tolerance = tangent ? 2e-6 : 2e-8;
    comparePoint(group, line, hit, first.t, tolerance);
    if (actual.type === 'cap') {
      stats.counts.caps++;
      assert.deepEqual(hit.normal, [0, 0, -Math.sign(line.w)]);
      assert.equal(hit.v, null);
      return;
    }
    stats.counts[actual.type]++;
    const t = actual.t, h = H(t);
    // (Z−ih)/(Z+ih) maps the hit to the origin and sends (+y,−x) to
    // (+x,+y). A vector pointing at the center is a radial surface normal.
    const nr = x * x + (y - h) * (y + h), nt = -2 * h * x;
    const scale = (nr > 0 ? -1 : 1) / hypot(nr, nt);
    const nx = (nr * cos(line.az) - nt * sin(line.az)) * scale;
    const ny = (nr * sin(line.az) + nt * cos(line.az)) * scale;
    const diff = sign => hypot(nx - sign * hit.normal[0], ny - sign * hit.normal[1], hit.normal[2]);
    record(group, 'normal', tangent ? min(diff(1), diff(-1)) : diff(1), tolerance);
    const radius = sinh(line.k * cylinder.radius) / line.k;
    const angle = bearing(cylinder.position, line.point(t)) - (cylinder.yaw ?? 0);
    const u = hit.u - (cylinder.uOffset ?? 0);
    assert.ok(u >= -tolerance && u <= TAU * radius + tolerance);
    const da = u / radius - angle;
    record(group, 'arc', radius * abs(atan2(sin(da), cos(da))), tolerance);
    record(group, 'heightUV', abs(hit.v - line.z(t) + cylinder.bottom), tolerance);
  } catch (error) {
    console.error(JSON.stringify({ label, k: line.k, camera: line.camera, dir: line.dir,
      cylinder, near, far, candidates: all, hit }));
    throw error;
  }
}

function withClosestPoint(eye, az, k, foot, separation) {
  // In the half-plane a geodesic perpendicular to x=0 at i*h is a circle
  // of radius h. Its point at arclength separation has these coordinates.
  const h = exp(k * foot), x = h * tanh(k * separation), y = h / cosh(k * separation);
  const w = div([x, y - 1], [x, y + 1]);
  return shift(eye, mul([cos(az), sin(az)], w));
}

function cylinders(k) {
  const eye = [0.28, -0.17], a = 0.54;
  const forward = (z = 1.5, slope = 0) => ray(eye, z, [cos(a), sin(a), slope], k);
  const center = polar(eye, a, 2.3, k);
  const body = { id: 'barrel', position: center, radius: 0.55, bottom: 0, top: 2.2, yaw: -0.28, uOffset: 0.125 };
  checkCylinder('axial entry', forward(), body, { known: 1.75, type: 'entry' });
  checkCylinder('second root after clipping', forward(), body, { near: 1.8, known: 2.85, type: 'exit' });
  checkCylinder('clipped before entry', forward(), body, { far: 1.72, known: null });
  checkCylinder('behind eye', ray(eye, 1.5, [-cos(a), -sin(a), 0], k), body, { known: null });
  checkCylinder('reversed', aimed(polar(eye, a, 3.5, k), 1.5, eye, 1.5, k), body, { known: 0.65 });
  checkCylinder('inside', ray(center, 1.1, [0.3, -0.9, 0], k), body, { known: 0.55, type: 'exit' });
  checkCylinder('cap before far side', forward(3, -0.4), body, { known: 2 * hypot(1, 0.4), type: 'cap' });
  checkCylinder('first side too high', forward(3, -0.4), { ...body, caps: false },
    { known: 2.85 * hypot(1, 0.4), type: 'exit' });
  checkCylinder('cap clipped', forward(3, -0.4), body, { near: 2.3, type: 'exit' });
  checkCylinder('bottom before far side', forward(-0.8, 0.4), body, { known: 2 * hypot(1, 0.4), type: 'cap' });
  for (const delta of [-1e-6, 0, 1e-6]) {
    checkCylinder('cap-side rim', forward(3 + delta, -0.8 / 1.75), body);
  }
  checkCylinder('vertical top', ray(center, 3.2, [0, 0, -1], k), body, { known: 1, type: 'cap' });
  checkCylinder('vertical bottom', ray(center, -0.6, [0, 0, 1], k), body, { known: 0.6, type: 'cap' });
  checkCylinder('vertical beyond rim', ray(polar(center, a, 0.551, k), 3.2, [0, 0, -1], k), body, { known: null });
  checkCylinder('open axial shaft', ray(center, 3.2, [0, 0, -1], k), { ...body, caps: false }, { known: null });
  checkCylinder('vertical from inside', ray(center, 0.4, [1e-11, 0, 1], k), body, { known: 1.8, type: 'cap' });
  for (const sign of [-1, 1]) {
    const from = polar(center, body.yaw + sign * 1e-6, 1.3, k);
    checkCylinder('around U seam', aimed(from, 1.5, center, 1.5, k), body, { known: 0.75 });
    for (const delta of [-2e-6, 0, 2e-6]) {
      const position = withClosestPoint(eye, a, k, 1.25, sign * (body.radius + delta));
      const opts = delta < 0 ? { type: 'entry' } : delta > 0 ? { known: null } : { known: 1.25, type: 'tangent' };
      checkCylinder('signed tangency ' + delta, forward(), { ...body, position }, opts);
    }
  }
  for (let i = 0; i < 90; i++) {
    const p = polar([0, 0], random(-PI, PI), random(0.05, 1.3), 1);
    const az = random(-PI, PI), r = random(0.05, 0.78), foot = random(0.1, 2.5);
    const lateral = (i % 7 === 0 ? 1.2 : random(-0.95, 0.95)) * r;
    const c = withClosestPoint(p, az, k, foot, lateral);
    const l = ray(p, random(-0.4, 3.2), [cos(az), sin(az), random(-0.8, 0.8)], k);
    const sample = { ...body, position: c, radius: r, yaw: random(-PI, PI), caps: i % 4 !== 0 };
    checkCylinder('seeded ' + i, l, sample, { near: i % 3 === 0 ? 0.002 : random(0.02, 1.5), far: 6 });
  }
}

function rings(k) {
  // A geodesic sheet is intrinsically flat. We choose target points by
  // signed arclength and height, so no wall intersection routine is reused.
  const center = [-0.19, 0.26], axis = 0.72, half = 2.7, bottom = -0.2;
  const inner = 0.22, outer = 1.04;
  for (const sign of [-1, 1]) {
    const uOffset = sign < 0 ? 0.29 : 0, vOffset = sign < 0 ? -0.17 : 0;
    const u = sign < 0 ? half + uOffset + 0.23 : half;
    const v = sign < 0 ? 1.38 + vOffset : 1.75;
    const ring = {
      id: 'ring', a: polar(center, axis, -sign * half, k), b: polar(center, axis, sign * half, k),
      bottom, top: 3.3, uOffset, vOffset,
      annulus: sign < 0 ? { inner, outer, u, v } : { inner, outer },
    };
    for (let i = 0; i < 30; i++) {
      const r = [0, inner - 1e-6, inner, inner + 1e-6, 0.68, outer - 1e-6, outer, outer + 1e-6,
        1.24][i] ?? random(0.02, 1.23);
      const theta = i < 9 ? (i % 2 ? PI / 2 : 0) : random(-PI, PI);
      const U = u + r * cos(theta), V = v + r * sin(theta);
      const point = polar(center, axis, sign * (U - uOffset - half), k);
      const eye = polar(center, axis + (i % 2 ? PI / 2 : -PI / 2), 0.92, k);
      const line = aimed(eye, 1.6, point, bottom + V - vOffset, k);
      const behind = line.t + 0.45, b = line.point(behind), angle = bearing(b, eye) + PI / 2;
      const rear = { id: 'rear', a: polar(b, angle, -0.38, k), b: polar(b, angle, 0.38, k),
        bottom: line.z(behind) - 1, top: line.z(behind) + 1 };
      const hit = cast({ walls: i % 3 ? [ring, rear] : [rear, ring] }, line);
      const solid = r >= inner && r <= outer;
      assert.equal(hit?.id, solid ? 'ring' : 'rear', 'Ring aperture or outer trim');
      comparePoint('rings', line, hit, solid ? line.t : behind, 2e-9);
      record('rings', 'u', abs(hit.u - (solid ? U : 0.38)), 2e-9);
      record('rings', 'v', abs(hit.v - (solid ? V : 1)), 2e-9);
      stats.counts.rings++;
      if (!solid) stats.counts.ringGaps++;
    }
  }
}

function slabs(k) {
  // Construct a U-shaped region in a separate Klein chart. Its inclusion
  // predicate is a union of rectangles, independent of ear clipping.
  const anchor = [0.25, -0.23], phase = [cos(0.32), sin(0.32)];
  const world = ([x, y]) => {
    const den = 1 + sqrt(1 - x * x - y * y);
    return shift(anchor, mul(phase, [x / den, y / den]));
  };
  const vertices = [[-0.61, -0.5], [0.58, -0.5], [0.58, 0.5], [0.24, 0.5],
    [0.24, -0.07], [-0.17, -0.07], [-0.17, 0.5], [-0.61, 0.5]];
  const probes = [...vertices, [0, 0], [-0.17, 0.21], [0.24, 0.32], [0, -0.07],
    [0, -0.070001], [0, -0.069999], [-0.170001, 0.2], [-0.169999, 0.2]];
  for (let i = 0; i < 42; i++) probes.push([random(-0.68, 0.68), random(-0.58, 0.58)]);
  for (const sign of [-1, 1]) {
    const polygon = (sign > 0 ? vertices : [...vertices].reverse()).map(world);
    for (const [i, [x, y]] of probes.entries()) {
      const inside = x >= -0.61 && x <= 0.58 && y >= -0.5 && y <= 0.5 &&
        (x <= -0.17 || x >= 0.24 || y <= -0.07);
      const point = world([x, y]), z = 0.22;
      const origin = i % 3 === 0 ? point : polar(anchor, random(-PI, PI), 0.75, k);
      const line = aimed(origin, z + sign * 1.46, point, z, k);
      const front = { id: 'slab', z, vertices: polygon };
      const rear = { id: 'backing', z: z - sign * 1.46 * 0.25 };
      const hit = cast({ planes: i % 2 ? [front, rear] : [rear, front] }, line);
      assert.equal(hit?.id, inside ? front.id : rear.id, 'Concave slab at ' + [x, y]);
      assert.deepEqual(hit.normal, [0, 0, sign]);
      comparePoint('slabs', line, hit, line.t * (inside ? 1 : 1.25), 2e-9);
      stats.counts.slabs++;
      if (!inside) stats.counts.notches++;
    }
  }
}

for (const k of [0.5, 1, 2]) {
  cylinders(k);
  rings(k);
  slabs(k);
}
// In the last two examples normalizing the integer input and then rounding
// that direction to binary64 would reverse the sign of the true clearance.
for (const [dir, position, opts] of [
  [[0.7869167851284287, 0.6170591327280865, 0], [0.9917384703856476, 0.12822849805389233], { type: 'entry' }],
  [[0.7869167851284287, 0.6170591327280865, 0], [0.9917384703856476, 0.12822849805389233], { type: 'exit', near: 6 }],
  [[7, 11, 0], [0.9304471470166235, 0.3664061605429838], { type: 'entry' }],
  [[8, 9, 0], [0.9680595588161784, 0.2506936414803264], { known: null }],
]) {
  checkCylinder('far grazing ray', ray([0.28, -0.17], 1.5, dir, 2),
    { id: 'grazing', position, radius: 0.4, bottom: 0, top: 2.8 },
    { near: 0.003, far: 9, grazing: true, ...opts });
}
assert.ok(stats.counts.rim >= 3 && stats.counts.tangent >= 6);
console.log('Curved CPU oracle PASS', JSON.stringify(stats));
