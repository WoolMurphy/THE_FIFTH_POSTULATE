// Run with node tests/adversarial.mjs. No browser, generated bundle or GPU.
// Geometry-only scene compilation uses a one-slot material table. This tests
// CPU geometry and conservative inclusion, not the fragment shader precision.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { hitWall, knownCases } from './oracle.mjs';

const source = ['space', 'scene', 'batch'].map(name =>
  readFileSync(new URL('../src/' + name + '.js', import.meta.url), 'utf8')).join('\n');
const load = Function('palette', 'lamp', '"use strict";\n' + source +
  '\nreturn {math,compileScene,trace,viewData,makeFrame,projectionBounds,angularBounds,Batch};');
const { math, compileScene, trace, viewData, makeFrame, projectionBounds, angularBounds, Batch } =
  load(() => ({ entries: [{}], add: () => 0 }), x => x);

const { abs, asinh, atan2, cos, cosh, hypot, PI, sin, sinh, sqrt, tan, tanh } = Math;
const eye = { position: [0, 0], yaw: 0, pitch: 0, fov: 1.2, eyeHeight: 1.5 };
const empty = { floor: false, ceiling: false };
const maxima = { ordinary: 0, split: 0, cylinder: 0, projection: 0, shadow: 0, hull: 0 };
const seed = 0x20261226;
let state = seed;
function random(a, b) {
  state ^= state << 13;
  state ^= state >>> 17;
  state ^= state << 5;
  return a + (b - a) * (state >>> 0) / 4294967296;
}
function check(name, error, limit) {
  assert.ok(error <= limit, name + ' error ' + error + ' > ' + limit + ' at state ' + (state >>> 0));
  maxima[name] = Math.max(maxima[name], error);
}
const wrap = a => atan2(sin(a), cos(a));
const arc = (a, b) => 2 * asinh(hypot(a[0] - b[0], a[1] - b[1]) /
  sqrt((1 - a[0] ** 2 - a[1] ** 2) * (1 - b[0] ** 2 - b[1] ** 2)));
const bearing = (a, b) => wrap(atan2(b[1] - a[1], b[0] - a[0]) -
  atan2(a[1] * b[0] - a[0] * b[1], 1 - a[0] * b[0] - a[1] * b[1]));
function translated([a, b], [x, y]) {
  const re = 1 + a * x + b * y, im = a * y - b * x, d = re * re + im * im;
  return [((a + x) * re + (b + y) * im) / d, ((b + y) * re - (a + x) * im) / d];
}
function at(center, angle, r) {
  const rho = tanh(r / 2);
  return translated(center, [rho * cos(angle), rho * sin(angle)]);
}
function between(a, b, t) {
  // Hyperboloid chord normalized analytically using sinh-weights.
  if (t === 0) return a;
  if (t === 1) return b;
  const L = arc(a, b);
  const ca = 1 - a[0] ** 2 - a[1] ** 2, cb = 1 - b[0] ** 2 - b[1] ** 2;
  const wa = sinh((1 - t) * L) / ca, wb = sinh(t * L) / cb;
  const den = wa * (2 - ca) + wb * (2 - cb) + sinh(L);
  return [0, 1].map(j => 2 * (wa * a[j] + wb * b[j]) / den);
}

// Ordinary walls include finite-extent, height and reversed-ray misses.
for (const { input, expected } of knownCases(200, seed)) {
  const { camera, dir, wall, curvature } = input;
  const h = math.hitWall(camera, dir, wall, curvature);
  assert.equal(!!h, !!expected);
  if (!h) continue;
  check('ordinary', Math.max(abs(h.distance - expected.distance), abs(h.u - expected.u),
    abs(h.z - expected.z), ...h.normal.map((x, j) => abs(x - expected.normal[j]))), 1e-9);
}

// A camera on a wall's extension has no isolated crossing. Recentring away
// from the world origin can turn a mathematical zero into a tiny determinant.
for (const position of [[0.3, -0.4], [0.1, 0.2], [0.6, 0.3]]) {
  for (const yaw of [0, 0.5, 1, 2]) {
    const camera = { ...eye, position, yaw };
    const wall = { a: at(position, yaw, 0.8), b: at(position, yaw, 1.8), bottom: 0, top: 3 };
    const scene = compileScene({ ...empty, walls: [wall] });
    const d = [cos(yaw), sin(yaw), 0];
    assert.equal(math.hitWall(camera, d, wall), null);
    assert.equal(trace(scene, camera, d), null);
    assert.equal(viewData(scene, camera).items.length, 0);
  }
}

// An L-shaped plane with a missing quadrant, in both windings. Test the
// actual ray selector, including vertical rays and shared closed boundaries.
{
  const inverseKlein = ([x, y]) => [x, y].map(c => c / (1 + sqrt(1 - x * x - y * y)));
  const polygon = [[-0.55, -0.5], [0.5, -0.5], [0.5, -0.05], [0.05, -0.05],
    [0.05, 0.45], [-0.55, 0.45]].map(inverseKlein);
  for (const vertices of [polygon, [...polygon].reverse()]) {
    const scene = compileScene({ ...empty, planes: [{ vertices, z: 0.4 }] });
    for (const [x, y, expected] of [[-0.3, 0.25, true], [0.42, 0.3, false],
      [0.05, 0.25, true], [0.5, -0.3, true], [0.3, -0.4, true], [-0.6, -0.3, false]]) {
      const camera = { ...eye, position: inverseKlein([x, y]) };
      const hit = trace(scene, camera, [0, 0, -1]);
      assert.equal(!!hit, expected);
      if (hit) {
        assert.equal(hit.normal[2], 1);
        check('ordinary', abs(hit.distance - 1.1), 1e-12);
      }
    }
  }
}

// A long wall is split by the scene compiler. Across every split check U,
// physical depth and the normal against the unsplit independent reference.
for (const k of [0.5, 1, 2]) {
  const p = v => [sinh(0.87) * cosh(v) / (1 + cosh(0.87) * cosh(v)),
    sinh(v) / (1 + cosh(0.87) * cosh(v))];
  const wall = { a: p(-4.8), b: p(4.8), bottom: 0, top: 3, uOffset: 0.27 };
  const scene = compileScene({ ...empty, walls: [wall] }, -k * k);
  assert.ok(scene.faces.length > 1);
  for (let j = 1; j < scene.faces.length; j++) {
    for (const offset of [-1e-6, 0, 1e-6]) {
      const target = p(9.6 * j / scene.faces.length - 4.8 + offset);
      const d = [...target, 0];
      const h = trace(scene, eye, d, 0.002, 24);
      const ref = hitWall(eye, d, wall, -k * k);
      assert.ok(h && ref, 'Missing wall at a split');
      check('split', Math.max(abs(h.distance - ref.distance), abs(h.u - ref.u - wall.uOffset),
        ...h.normal.map((x, i) => abs(x - ref.normal[i]))), 2e-9);
    }
  }
}

// Place cylinder centers a known perpendicular distance h from the ray.
// cosh(R)=cosh(h)cosh(extent) predicts the two roots and incidence normal.
for (let i = 0; i < 240; i++) {
  const k = [0.5, 1, 1.5, 2][i % 4];
  const camera = { ...eye, position: at([0, 0], random(-PI, PI), random(0.02, 2.3)) };
  const a = random(-PI, PI), yaw = random(-PI, PI), R = random(0.05, 0.85);
  const h = random(-0.94, 0.94) * R, foot = random(R + 0.17, 10);
  const w = random(-0.08, 0.08), q = sqrt(1 - w * w);
  const x = cosh(h) * sinh(foot), y = sinh(h), z = 1 + cosh(h) * cosh(foot);
  const center = translated(camera.position, [(x * cos(a) - y * sin(a)) / z, (x * sin(a) + y * cos(a)) / z]);
  const extent = Math.acosh(cosh(R) / cosh(h)), r = foot - extent;
  const cylinder = { position: center, radius: R / k, bottom: -1, top: 4, yaw };
  const scene = compileScene({ ...empty, cylinders: [cylinder] }, -k * k);
  const hit = trace(scene, camera, [q * cos(a), q * sin(a), w], 0.002, 26);
  assert.ok(hit, 'A finite cylinder side was missed');
  const pos = at(camera.position, a, r);
  const du = wrap(hit.u * k / sinh(R) - (bearing(center, pos) - yaw)) * sinh(R) / k;
  const nr = -sinh(extent) * cosh(h) / sinh(R), nt = -sinh(h) / sinh(R);
  check('cylinder', Math.max(abs(hit.distance - r / (k * q)), abs(du),
    abs(hit.normal[0] - nr * cos(a) + nt * sin(a)),
    abs(hit.normal[1] - nr * sin(a) - nt * cos(a))), 2e-8);
}
{
  const cylinder = { position: [0, 0], radius: 0.5, bottom: 0, top: 2 };
  const scene = compileScene({ ...empty, cylinders: [cylinder] });
  const inside = trace(scene, eye, [1, 0, 0]);
  check('cylinder', abs(inside.distance - 0.5), 1e-12);
  assert.ok(inside.normal[0] < -0.99999);
  const cap = trace(scene, { ...eye, eyeHeight: 3.5 }, [0, 0, -1]);
  assert.equal(cap.distance, 1.5);
  assert.equal(cap.normal[2], 1);
  const open = compileScene({ ...empty, cylinders: [{ ...cylinder, caps: false }] });
  assert.equal(trace(open, { ...eye, eyeHeight: 3.5 }, [0, 0, -1]), null);
}

// Compare both proxy types against true samples on all three primitives.
// Include camera-plane crossings, angular seams and steep camera pitches.
const W = 1601, H = 901;
let total = 0, visible = 0;
const outside = (b, x, y) => b ? Math.max(b[0] - x, b[1] - y, x - b[2], y - b[3]) : Infinity;
function sample(scene, camera, p, z) {
  const frame = makeFrame(camera, W, H), view = viewData(scene, camera);
  assert.equal(view.items.length, 1);
  const item = view.items[0], k = scene.k;
  const az = bearing(camera.position, p);
  const el = atan2(k * (z - camera.eyeHeight), arc(camera.position, p));
  const a = az - camera.yaw, horizontal = cos(a) * cos(el);
  const front = horizontal * cos(camera.pitch) + sin(el) * sin(camera.pitch);
  const shadow = angularBounds(item, k);
  check('shadow', outside(shadow, az / PI, 2 * el / PI), 2e-9);
  total++;
  if (front <= 0) return;
  const ty = tan(camera.fov / 2);
  const x = -sin(a) * cos(el) * H / (front * ty * W);
  const y = (sin(el) * cos(camera.pitch) - horizontal * sin(camera.pitch)) / (front * ty);
  if (abs(x) > 1 || abs(y) > 1) return;
  visible++;
  const bound = projectionBounds(item, frame, k);
  check('projection', outside(bound, x, y), 2e-8);
  const batch = new Batch().build(scene, view, frame, 0.002, 32);
  assert.equal(batch.count, 1);
  check('projection', outside(batch.data.subarray(32, 36), x, y), 2e-8);
  const hull = batch.proxies.subarray(12, 24);
  for (let j = 0; j < 12; j += 2) {
    const dx = hull[(j+2)%12]-hull[j], dy = hull[(j+3)%12]-hull[j+1];
    const side = dx*(y-hull[j+1])-dy*(x-hull[j]);
    check('hull', Math.max(0,-side)/(Math.hypot(dx,dy)||1), 1e-6);
  }
}
for (let i = 0; i < 500; i++) {
  const k = [0.5, 1, 2][i % 3];
  const camera = {
    position: at([0, 0], random(-PI, PI), random(0, 2)), yaw: random(-PI, PI),
    pitch: random(-PI / 2, PI / 2), eyeHeight: random(0.2, 2.4), fov: random(0.56, 2.68),
  };
  const center = at(camera.position, random(-PI, PI), random(0.01, 10.5));
  const R = random(0.03, 0.85);
  const bottom = random(-0.2, 0.8), top = random(0.9, 4.3), z = random(0, 4.3);
  const vertices = [0.6, 1.7, 5.3].map(a => at(center, a, R));
  const cylinder = { position: center, radius: R / k, bottom, top };
  const wall = { a: vertices[0], b: vertices[1], bottom, top };
  const cylinderScene = compileScene({ ...empty, cylinders: [cylinder] }, -k * k);
  const wallScene = compileScene({ ...empty, walls: [wall] }, -k * k);
  const triangleScene = compileScene({ ...empty, planes: [{ z, vertices }] }, -k * k);
  for (let j = 0; j < 6; j++) {
    const t = j < 2 ? j : random(0, 1);
    const height = j < 3 ? bottom : top;
    sample(cylinderScene, camera, at(center, j * PI / 3, j % 2 ? R : random(0, R)), height);
    sample(wallScene, camera, between(wall.a, wall.b, t), height);
    sample(triangleScene, camera, between(vertices[j % 3], vertices[(j + 1) % 3], t), z);
  }
}
assert.ok(visible > 100);
console.log('Adversarial CPU geometry PASS', JSON.stringify({ seed, total, visible, maxima }));
