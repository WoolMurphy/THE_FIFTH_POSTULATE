// node tests/lattice-oracle.mjs
// --reference-only checks the oracle against explicitly cut panels without
// invoking the lattice path. No browser, GPU, FP.geometry or world required.
import assert from 'node:assert/strict';
import '../renderer.js';
import { hitWall, hitWallByHalfPlane } from './oracle.mjs';

const R = globalThis.FP.renderer;
const referenceOnly = process.argv.includes('--reference-only');
const { PI, hypot, sin, cos, asin, sinh, tanh, atanh, atan, atan2, abs, min, max, sqrt } = Math;
const cell = { p: 6, q: 6, yaw: PI / 2, bottom: 0, top: 3.4,
  doorWidth: 1.12, doorHeight: 2.14, id: 'shelves' };
const seed = 0x6c617474;
let state = seed;
const random = (a, b) => {
  state ^= state << 13;
  state ^= state >>> 17;
  state ^= state << 5;
  return a + (b - a) * (state >>> 0) / 4294967296;
};
const results = { seed, cases: 0, outsideRoot: 0, misses: 0, afterDoor: 0,
  afterTwoDoors: 0, maxErrors: { reference: 0, panels: 0, lattice: 0 } };
const factor = p => 1 - p[0] * p[0] - p[1] * p[1];
const diskDistance = (a, b) => 2 * Math.asinh(hypot(a[0] - b[0], a[1] - b[1]) /
  sqrt(factor(a) * factor(b)));
function translated([a, b], theta, r) {
  const x = tanh(r / 2) * cos(theta), y = tanh(r / 2) * sin(theta);
  const m = 1 + a * x + b * y, n = a * y - b * x, d = m * m + n * n;
  return [((a + x) * m + (b + y) * n) / d, ((b + y) * m - (a + x) * n) / d];
}
function arcPoint(a, b, length, u) {
  // sinh interpolation of unit hyperboloid points, followed by projection.
  const ca = factor(a), cb = factor(b);
  const wa = sinh(length - u) / ca, wb = sinh(u) / cb;
  const den = wa * (2 - ca) + wb * (2 - cb) + sinh(length);
  return [0, 1].map(j => 2 * (wa * a[j] + wb * b[j]) / den);
}
function cutPanels(edge, side, k) {
  const { a, b } = edge;
  const { doorWidth, doorHeight, bottom, top, id } = cell;
  const width = (side - doorWidth) * 0.5;
  const left = arcPoint(a, b, k * side, k * width);
  const right = arcPoint(a, b, k * side, k * (side - width));
  return [
    { a, b: left, bottom, top, id },
    { a: left, b: right, bottom: bottom + doorHeight, top, id, uOffset: width },
    { a: right, b, bottom, top, id, uOffset: side - width },
  ];
}

// Recenter the outer boundary in double precision, put the ray along +x and
// project to Klein. No calls to the lattice traversal or renderer projection.
function rayFrame(eye, point, ux, uy) {
  const dx = point[0] - eye[0], dy = point[1] - eye[1];
  const a = 1 - eye[0] * point[0] - eye[1] * point[1];
  const b = eye[1] * point[0] - eye[0] * point[1];
  const scale = 2 / (a * a + b * b + dx * dx + dy * dy);
  const x = (a * dx + b * dy) * scale, y = (a * dy - b * dx) * scale;
  return [ux * x + uy * y, ux * y - uy * x];
}
function certifiedFar(boundary, camera, d, k, requested) {
  // The eye is strictly inside a known cell. An exit from the finite union
  // must meet an edge with one incident cell. A Klein segment entirely behind
  // the eye, or strictly to one side, cannot meet the forward horizontal ray.
  // Each remaining edge has minimum radius at its clamped perpendicular foot.
  // Hence min_e atanh(radius_e)/(k*q) bounds the first possible exit from below.
  // Keep an extra 1e-9 in local Klein space and 0.005 in curvature-radius units.
  const q = hypot(d[0], d[1]);
  if (q === 0) return requested;
  let least = Infinity;
  for (const e of boundary) {
    const a = rayFrame(camera.position, e.a, d[0] / q, d[1] / q);
    const b = rayFrame(camera.position, e.b, d[0] / q, d[1] / q);
    if (max(a[0], b[0]) < -1e-9 || min(a[1], b[1]) > 1e-9 || max(a[1], b[1]) < -1e-9) continue;
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const s = max(0, min(1, -(a[0] * dx + a[1] * dy) / (dx * dx + dy * dy)));
    least = min(least, hypot(a[0] + s * dx, a[1] + s * dy));
  }
  assert.ok(least > 0 && least < 1 + 1e-10, 'No trustworthy finite boundary distance');
  return min(requested, (atanh(least - 1e-9) - 0.005) / (k * q));
}

// Scan the entire exposed geometry, including shared edges, exactly once per
// edge. The independent world-space oracle knows nothing about cell changes.
function reference(edges, side, camera, d, limits, curvature) {
  const { bottom, top, doorHeight, doorWidth } = cell;
  const candidates = [];
  for (const { a, b } of edges) {
    const wall = { a, b, bottom, top };
    const h = hitWall(camera, d, wall, curvature);
    if (!h || h.distance < limits.near || h.distance >= limits.far) continue;
    const second = hitWallByHalfPlane(camera, d, wall, curvature);
    assert.ok(second);
    compare('reference', h, second, side, 2e-8);
    // Do not assign ambiguous horizontal jamb ownership. The lintel at
    // bottom + doorHeight is intentionally tested as part of the opaque wall.
    assert.ok(abs(abs(h.u - side / 2) - doorWidth / 2) > 1e-8, 'Test ray coincides with a door jamb');
    const open = h.z >= bottom && h.z < bottom + doorHeight && abs(h.u - side / 2) < doorWidth / 2;
    candidates.push({ h, open });
  }
  candidates.sort((a, b) => a.h.distance - b.h.distance);
  let through = 0;
  for (const { h, open } of candidates) {
    if (!open) return { hit: h, through };
    through++;
  }
  return { hit: null, through };
}
function compare(name, expected, actual, side, tolerance) {
  assert.equal(!!actual, !!expected, name + ' hit classification');
  if (!expected) return;
  if (name !== 'reference') assert.equal(actual.id, cell.id);
  assert.ok(Number.isFinite(actual.u) && actual.u >= -tolerance && actual.u <= side + tolerance,
    name + ' U must be the physical coordinate on one complete edge');
  const errors = [
    abs(expected.distance - actual.distance), abs(expected.z - actual.z),
    abs(abs(expected.u - side / 2) - abs(actual.u - side / 2)),
  ];
  assert.equal(actual.normal?.length, 3, name + ' eye-frame normal');
  for (let j = 0; j < 3; j++) errors.push(abs(expected.normal[j] - actual.normal[j]));
  const worst = max(...errors);
  assert.ok(worst <= tolerance, name + ' exceeds tolerance, [distance,z,centered U,Nx,Ny,Nz]=' + errors.join(','));
  results.maxErrors[name] = max(results.maxErrors[name], worst);
}

for (const curvature of [-1, -0.49, -2.25]) {
  const { p, q, yaw } = cell;
  const k = sqrt(-curvature);
  const patch = R.builders.tessellate({ p, q, yaw, curvature, layers: 3 });
  const side = 2 * Math.acosh(cos(PI / p) / sin(PI / q)) / k;
  const ri = Math.acosh(cos(PI / q) / sin(PI / p)) / k;
  assert.ok(!patch.truncated && side > cell.doorWidth);
  assert.equal(patch.cells.length, 181);
  assert.equal(patch.edges.length, 900);
  const boundary = patch.edges.filter(e => e.cells.length === 1);
  assert.equal(boundary.length, 714);
  for (const e of patch.edges) {
    assert.ok(e.cells.length === 1 || e.cells.length === 2);
    assert.ok(abs(diskDistance(e.a, e.b) / k - side) < 1e-8);
  }
  const base = { curvature, floor: false, ceiling: false };
  const panels = R.prepare({ ...base, walls: patch.edges.flatMap(e => cutPanels(e, side, k)) });
  const lattice = !referenceOnly && R.prepare({ ...base, lattice: { ...cell } });
  const root = patch.cells[0], next = patch.cells[root.neighbors[0]];
  const layerTwo = patch.cells.filter(c => c.layer === 2);

  function check(label, { origin = root, offset = 0, phase = 0, az = yaw, slope = 0, z = 1.46,
    near = 0.003, far = 6.3 * ri, expectedDistance, minDoors = 0 } = {}) {
    const position = translated(origin.center, phase, k * offset);
    assert.ok(diskDistance(origin.center, position) < k * ri - 1e-8, 'Eye must be inside the chosen inball');
    const horizontal = 1 / hypot(1, slope);
    const d = horizontal === 0 ? [0, 0, 1] :
      [cos(az) * horizontal, sin(az) * horizontal, slope * horizontal];
    const camera = { position, eyeHeight: z, yaw: az, pitch: asin(d[2]), fov: 1.12 };
    const limits = { near, far: certifiedFar(boundary, camera, d, k, far) };
    assert.ok(limits.far > near);
    const { hit, through } = reference(patch.edges, side, camera, d, limits, curvature);
    let explicit, periodic;
    try {
      if (expectedDistance === null) assert.equal(hit, null);
      else if (expectedDistance !== undefined) {
        assert.ok(hit && abs(hit.distance - expectedDistance) < 1e-8, 'Closed-form baseline distance');
      }
      assert.ok(through >= minDoors, 'Insufficient certified door crossings');
      explicit = panels.castRay(camera, d, limits);
      compare('panels', hit, explicit, side, 2e-7);
      if (!referenceOnly) {
        periodic = lattice.castRay(camera, d, limits);
        compare('lattice', hit, periodic, side, 2e-7);
        if (periodic) assert.ok(periodic.transitions >= through, 'Reported fewer transitions than traversed doors');
      }
    } catch (error) {
      console.error(JSON.stringify({ label, curvature, camera, d, limits, through, hit, explicit, periodic }));
      throw error;
    }
    results.cases++;
    if (origin !== root) results.outsideRoot++;
    if (!hit) results.misses++;
    if (hit && through > 0) results.afterDoor++;
    if (hit && through > 1) results.afterTwoDoors++;
  }

  check('three openings', { expectedDistance: null, minDoors: 3 });
  check('lintel lower boundary', { z: cell.doorHeight, expectedDistance: ri });
  check('just under lintel', { z: cell.doorHeight - 1e-5, expectedDistance: null, minDoors: 3 });
  const z = 1.13, slope = (cell.doorHeight - z) / (4 * ri);
  check('third lintel', { z, slope, expectedDistance: 5 * ri * hypot(1, slope), minDoors: 2 });
  check('clip first opaque edge', { z: 2.5, near: 1.1 * ri, expectedDistance: 3 * ri });
  check('far before first edge', { z: 2.5, far: 0.95 * ri, expectedDistance: null });
  check('eye outside root', { origin: next, az: yaw + PI, slope, z,
    expectedDistance: 5 * ri * hypot(1, slope), minDoors: 2 });
  // Start either side of the same seam. Both eye positions lie strictly in
  // their chosen cells. The clipped shared wall is less than near from the eye.
  for (const adjacent of [false, true]) {
    check('near seam ' + adjacent, {
      origin: adjacent ? next : root, offset: ri - 1e-5 / k,
      phase: yaw + (adjacent ? PI : 0), az: yaw, z: 2.5,
      expectedDistance: 2 * ri + (adjacent ? -1 : 1) * 1e-5 / k,
    });
  }
  // A missed finite-height segment can be followed by an actual collision.
  // Continue across the first edge, including the case where it is not a door.
  check('enter from above', { z: 4.4, slope: -0.45 / ri,
    expectedDistance: 3 * ri * hypot(1, 0.45 / ri) });
  check('enter from below', { z: -0.72, slope: 0.6 / ri, far: 7.6 * ri,
    expectedDistance: 5 * ri * hypot(1, 0.6 / ri), minDoors: 1 });
  check('up', { slope: Infinity, expectedDistance: null });
  check('below all walls', { slope: -2.1 / ri, expectedDistance: null });
  check('above all walls', { slope: 2.4 / ri, expectedDistance: null });
  for (const sign of [-1, 1]) {
    for (const delta of [-0.012, 0.012]) {
      const angle = atan(tanh(k * (cell.doorWidth / 2 + delta)) / sinh(k * ri));
      check('jamb ' + sign + '/' + delta, { az: yaw + sign * angle, minDoors: delta < 0 ? 1 : 0 });
    }
  }
  for (let i = 0; i < 30; i++) {
    const origin = i % 3 === 0 ? root : i % 3 === 1 ? next : layerTwo[i % layerTwo.length];
    check('random ' + i, {
      origin, offset: random(0.02, 0.65) * ri, phase: random(-PI, PI),
      z: random(0.48, 2.68), az: random(-PI, PI), slope: random(-0.6, 0.6),
    });
  }
}
assert.ok(results.outsideRoot > 30 && results.misses > 10 && results.afterTwoDoors >= 6);
if (referenceOnly) delete results.maxErrors.lattice;
console.log(referenceOnly ? 'Expanded panels vs oracle PASS' : 'Periodic lattice vs expanded panels and oracle PASS',
  JSON.stringify(results));
