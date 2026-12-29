'use strict';
// Run on its own with node --test tests/instrument.test.cjs.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const file = path.resolve(__dirname, '../src/instrument.js');
require(file);
const I = globalThis.FP.game.Instrument;
const M = I.math;
const O = {x: 0, y: 0}, E = {x: 0.5, y: 0}, N = {x: 0, y: 0.5};
const modes = ['poincare', 'klein', 'hyperboloid'];
const {PI, abs, sqrt, hypot, asinh, sinh, cosh, tanh, sin, cos, atan2} = Math;
const TAU = 2 * PI;
const near = (a, b, eps = 1e-10) => assert.ok(abs(a - b) < eps, a + ' vs ' + b + ' at ' + eps);
const diff = (a, b) => ({x: a.x - b.x, y: a.y - b.y});
const len = p => hypot(p.x, p.y);
const cross = (u, v) => u.x * v.y - u.y * v.x;
const mink = (u, v) => u.x * v.x + u.y * v.y - u.t * v.t;
const wrap = a => atan2(sin(a), cos(a));
const angleNear = (a, b, eps = 1e-10) => near(wrap(a - b), 0, eps);
function random(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}
function sample(rng, max = 0.995) {
  const angle = rng() * TAU, r = max * sqrt(rng());
  return {x: r * cos(angle), y: r * sin(angle)};
}
// Independent elementary displacement, through complex Möbius translation.
function step(p, theta, d) {
  const x = cos(theta) * tanh(d / 2), y = sin(theta) * tanh(d / 2);
  const r = 1 + x * p.x + y * p.y, i = p.x * y - p.y * x, z = r * r + i * i;
  return {x: ((p.x + x) * r + (p.y + y) * i) / z, y: ((p.y + y) * r - (p.x + x) * i) / z};
}
function fermi(s, t) {
  const q = cosh(s) * cosh(t) + 1;
  return {x: sinh(s) * cosh(t) / q, y: sinh(t) / q};
}
function pointToSegment(p, a, b) {
  const u = diff(b, a);
  const k = Math.min(1, Math.max(0, ((p.x - a.x) * u.x + (p.y - a.y) * u.y) / (len(u) ** 2 || 1)));
  return hypot(p.x - a.x - k * u.x, p.y - a.y - k * u.y);
}

test('classic script is DOM-free and preserves all neighbouring registrations', () => {
  const before = {geometry: {}, renderer: {}, world: {}, game: {Motion: {}, sentinel: 'yes'}};
  const context = vm.createContext({FP: before});
  const source = fs.readFileSync(file, 'utf8');
  vm.runInContext(source, context);
  const installed = before.game.Instrument;
  assert.equal(installed.version, '1.0.0');
  vm.runInContext(source, context);
  assert.equal(before.game.Instrument, installed);
  assert.equal(context.FP, before);
  assert.equal(before.game.sentinel, 'yes');
  assert.deepEqual(Object.keys(before), ['geometry', 'renderer', 'world', 'game']);
  assert.throws(() => I.mount(null), TypeError);
});

test('known triangle has the exact signed holonomy, area and angle at B', () => {
  near(M.distance(O, E), Math.log(3));
  near(M.distance(E, N), Math.acosh(25 / 9));
  near(M.angle(E, O, N), PI / 2);
  const abc = M.survey([O, E, N]);
  const acb = M.survey([O, N, E]);
  near(abc.distance, Math.log(3));
  near(abc.angle, PI / 4 - Math.atan(0.25));
  near(abc.area, 2 * Math.atan(0.25));
  near(abc.area, acb.area);
  near(abc.transport, -abc.area);
  near(abc.transport, -acb.transport);
  const straight = M.survey([{x: -0.5, y: 0}, O, E]);
  near(straight.angle, PI);
  near(straight.area, 0);
  near(straight.transport, 0);
  const tiny = {x: 1e-14, y: 0};
  near(M.distance(O, tiny), 2e-14, 1e-29);
  near(M.distance(O, M.lerp(O, tiny, 0.5)), 1e-14, 1e-28);
  const x = 5.01e-8;
  const triangle = [O, {x, y: 0}, {x: 0, y: x}];
  for (let i = 0; i < 3; i++) {
    near(M.survey(triangle).area, 2 * Math.atan(x * x), 1e-29);
    triangle.push(triangle.shift());
  }
});

test('transport agrees with an independent Lorentz tangent lift and Gauss–Bonnet', () => {
  const rand = random(713472);
  for (let i = 0; i < 320; i++) {
    const a = sample(rand), b = sample(rand), c = sample(rand);
    const theta = TAU * rand() - PI;
    const p = M.hyperboloid(a), q = M.hyperboloid(b);
    const t = p.x * cos(theta) + p.y * sin(theta);
    const u = {x: cos(theta) + a.x * t, y: sin(theta) + a.y * t, t};
    near(mink(u, p), 0, 2e-10);
    near(mink(u, u), 1, 2e-10);
    const k = mink(u, q) / (1 - mink(p, q));
    const v = {x: u.x + k * (p.x + q.x), y: u.y + k * (p.y + q.y), t: u.t + k * (p.t + q.t)};
    const yaw = atan2(v.y - b.y * v.t, v.x - b.x * v.t);
    angleNear(M.transport(a, b, theta), yaw);
    angleNear(M.transport(b, a, yaw), theta);
    const result = M.survey([a, b, c]);
    const [ka, kb, kc] = [a, b, c].map(M.klein);
    const ccw = Math.sign(cross(diff(kb, ka), diff(kc, ka)));
    near(result.transport, -ccw * result.area);
    near(result.sum + result.area, PI);
    const u0 = rand(), m = M.lerp(a, b, u0);
    near(M.distance(m, a), u0 * result.distance);
    near(M.distance(m, b), (1 - u0) * result.distance);
    angleNear(M.transport(a, b, M.bearing(a, b)), M.bearing(b, a) + PI);
    near(len(diff(M.fromHyperboloid(p), a)), 0);
    near(len(diff(M.fromKlein(ka), a)), 0);
  }
});

test('moving the reference needle respects physical path length and exact endpoints', () => {
  const points = [O, E, N], result = M.survey(points);
  const start = M.trace(points, 0, 0.75), end = M.trace(points, 1, 0.75);
  assert.deepEqual(start.p, O);
  assert.deepEqual(end.p, O);
  near(start.yaw, 0.75);
  near(end.yaw, 0.75 - result.area);
  near(end.length, result.length);
  const b = M.trace(points, result.distance / result.length);
  near(M.distance(b.p, E), 0);
  const c = M.trace(points, (result.distance + result.sides[1]) / result.length);
  near(M.distance(c.p, N), 0);
  near(c.delta, result.transport);
  const half = M.trace([E, N], 0.5);
  near(M.distance(E, half.p), M.distance(half.p, N));
  near(half.delta, M.transport(E, half.p));
});

test('three projections invert accurately; arrows follow the projected tangent, even in tilted 3D', () => {
  const rand = random(81871711);
  for (const mode of modes) for (let i = 0; i < 128; i++) {
    const p = sample(rand), yaw = rand() * TAU;
    const v = M.camera({
      mode, width: 1024, height: 650, range: 6.2, margin: 29,
      panX: rand() * 60, panY: rand() * 35, zoom: 0.75 + 7 * rand(),
      elevation: 0.83 + (PI / 2 - 0.83) * rand(), rotation: yaw - 2.147
    });
    const pixel = v.project(p);
    near(len(diff(p, v.unproject(pixel))), 0, 1e-11);
    const d = diff(v.project(step(p, yaw, 1e-4)), v.project(step(p, yaw, -1e-4)));
    const t = v.direction(p, yaw);
    near(len(t), 1);
    angleNear(atan2(d.y, d.x), atan2(t.y, t.x), 1e-6);
    assert.equal(v.unproject({x: v.cx + 1.01 * v.radius, y: v.cy}), null);
  }
  for (const elevation of [0.83, PI / 2]) {
    const v = M.camera({mode: 'hyperboloid', elevation, range: 12});
    near(len(v.unproject(v.project(O))), 0, 2e-10);
  }
  const k = M.camera({mode: 'klein'}), r = 1 - Number.EPSILON / 2;
  for (let i = 0; i < 360; i++) {
    const t = PI * i / 180, p = {x: r * cos(t), y: r * sin(t)};
    if (p.x * p.x + p.y * p.y >= 1) continue;
    near(len(k.direction(p, t)), 1, 1e-14);
  }
});

test('every projected metric circle is the exact conic, including nonconcentric equipment footprints', () => {
  const rand = random(762636);
  for (const mode of modes) for (let i = 0; i < 32; i++) {
    const p = i ? sample(rand, 0.92) : O;
    const radius = 0.15 + 2 * rand();
    const view = M.camera({mode, range: 5.5, rotation: TAU * rand(), elevation: 0.83 + 0.62 * rand()});
    const e = view.circle(p, radius);
    for (let j = 0; j < 24; j++) {
      const v = diff(view.project(step(p, j * TAU / 24, radius)), e);
      const x = (v.x * cos(e.angle) + v.y * sin(e.angle)) / e.rx;
      const y = (-v.x * sin(e.angle) + v.y * cos(e.angle)) / e.ry;
      near(x * x + y * y, 1, 3e-10);
    }
  }
});

test('adaptive geodesic plots keep sampled chord error below 0.22 CSS pixels', () => {
  const rand = random(920064);
  for (const mode of modes) for (let i = 0; i < 24; i++) {
    const a = sample(rand, 0.93), b = sample(rand, 0.93);
    const view = M.camera({mode, width: 1280, height: 740, range: 3.5, zoom: 2.6, rotation: TAU * rand()});
    const segments = M.polyline(view, a, b);
    assert.ok(segments.length >= 2);
    if (mode === 'klein') assert.equal(segments.length, 2);
    for (let j = 0; j <= 40; j++) {
      const p = view.project(M.lerp(a, b, j / 40));
      let d = Infinity;
      for (let k = 1; k < segments.length; k++) d = Math.min(d, pointToSegment(p, segments[k - 1], segments[k]));
      assert.ok(d <= 0.220001, mode + ' deviation ' + d);
    }
  }
  const h = M.camera({mode: 'hyperboloid', range: 2, elevation: 0.84});
  const ideal = M.polyline(h, {x: -1, y: 0}, {x: 1, y: 0}, true);
  for (const e of [ideal[0], ideal.at(-1)]) near(hypot(e.x - h.cx, (e.y - h.cy) / h.squash), h.radius);
  assert.deepEqual(M.polyline(h, {x: 0.999, y: 0}, {x: 0.998, y: 0}), []);
});

test('the limiting angle classifies complete geodesics; ideal endpoints stay outside the point set', () => {
  const a = M.fromKlein({x: 0.5, y: -0.5}), b = M.fromKlein({x: 0.5, y: 0.5});
  const test0 = M.parallels(a, b, O);
  near(test0.distance, Math.atanh(0.5));
  near(test0.limit, PI / 3);
  assert.equal(test0.kind, 'intersecting');
  near(M.distance(test0.intersection, test0.foot), 0);
  assert.equal(M.parallels(a, b, O, 1.1).kind, 'ultra');
  assert.equal(M.parallels(a, b, O, -1.1).kind, 'ultra');
  assert.equal(M.parallels(O, E, {x: -0.8, y: 0}), null);
  assert.equal(M.parallels(E, E, N), null);
  const rand = random(3919);
  for (let i = 0; i < 96; i++) {
    const p = sample(rand, 0.89), q = sample(rand, 0.89), c = sample(rand, 0.89);
    const trial = M.parallels(p, q, c, i % 2 ? 'left' : 'right');
    assert.equal(trial.kind, 'limiting');
    near(trial.limit, 2 * Math.atan(Math.exp(-trial.distance)));
    near(M.distance(trial.foot, c), trial.distance);
    near(M.angle(p, trial.foot, c), PI / 2, 2e-9);
    near(len(diff(trial.candidate[0], trial.line[i % 2 ? 0 : 1])), 0);
    for (const l of [trial.line, ...trial.limits]) for (const x of l) near(len(x), 1);
    for (const x of [p, q]) near(cross(diff(M.klein(x), trial.line[0]), diff(trial.line[1], trial.line[0])), 0);
    const crossing = M.parallels(p, q, c, trial.limit * 0.87);
    assert.equal(crossing.kind, 'intersecting');
    near(cross(diff(M.klein(crossing.intersection), trial.line[0]), diff(trial.line[1], trial.line[0])), 0);
    angleNear(M.bearing(c, crossing.intersection), crossing.normal + crossing.alpha, 1e-9);
    angleNear(M.bearing(c, trial.foot), trial.normal, 1e-9);
  }
});

test('near-rim Fermi construction avoids subtracting nearly coincident Klein directions', () => {
  // AB is a short chord on the side opposite C. Computing d from a rounded
  // tanh(d) in a C-centred Klein diagram magnifies the rounding by cosh²(d).
  const rand = random(32);
  for (const r of [0.95, 0.995, 0.99999, tanh(6)]) for (let i = 0; i < 500; i++) {
    const [a, b, c] = Array.from({length: 3}, () => {
      const theta = 6.28 * rand();
      return {x: r * cos(theta), y: r * sin(theta)};
    });
    const trial = M.parallels(a, b, c, 'left');
    assert.ok(trial);
    near(M.distance(c, trial.foot), trial.distance, 2e-8);
    near(M.angle(c, trial.foot, a), PI / 2, 2e-8);
    const check = M.parallels(a, b, c, trial.limit * 0.94);
    near(M.angle(check.intersection, c, check.foot), check.alpha, 2e-8);
  }
});

test('a near-rim perpendicular remains short and independent of AB endpoint order', () => {
  // These are hand-enterable points: all radii < 12 and gaps > 10^-7.
  // The old forward march from A produced a 1.547 rad right-angle error
  // in the first case. In the second case BOTH A and B are far from F,
  // so just taking the closer starting point still misses by 0.179 rad.
  const cases = [
    [{x: 0.7377848172764165, y: 0.6750177313577211},
      {x: -0.7377848172764165, y: -0.6750177313577211},
      {x: -0.737784817284728, y: -0.6750177313486367}],
    [{x: 0.9999876870496556, y: 0}, {x: 0.99998, y: 0},
      {x: -0.9999876870496556, y: 1.231287454005139e-11}]
  ];
  for (const [a, b, c] of cases) {
    for (const p of [a, b, c]) assert.ok(M.distance(p, O) < 12);
    for (const [p, q] of [[a, b], [a, c], [b, c]]) assert.ok(M.distance(p, q) > 1e-7);
    // Independent diameter reference: reflect C across AB. F is the
    // midpoint of C and its image and CF is half that separation.
    const e = {x: a.x / len(a), y: a.y / len(a)}, t = 2 * cross(e, c);
    const reflected = {x: c.x + t * e.y, y: c.y - t * e.x};
    const foot = M.lerp(c, reflected, 0.5), d = M.distance(c, reflected) / 2;
    const trial = M.parallels(a, b, c);
    near(trial.distance, d, 5e-11);
    near(M.distance(trial.foot, foot), 0, 5e-11);
    near(M.distance(trial.foot, c), trial.distance, 5e-11);
    near(M.angle(a, trial.foot, c), PI / 2, 5e-5);
    angleNear(M.bearing(c, trial.foot), trial.normal, 5e-5);
    for (const endpoint of trial.line) near(cross(e, endpoint), 0, 5e-15);
    near(len(diff(...trial.line)), 2, 5e-15);
    for (const alpha of ['left', 'right', 0, 0.37, -0.52, PI / 2]) {
      const first = M.parallels(a, b, c, alpha);
      const reversed = M.parallels(b, a, c, alpha);
      assert.deepEqual(reversed, first);
      const expected = typeof alpha === 'string' ? 'limiting' :
        alpha === PI / 2 ? 'ultra' : 'intersecting';
      assert.equal(first.kind, expected);
      if (expected === 'intersecting') {
        angleNear(M.bearing(c, first.intersection), first.normal + alpha, 5e-5);
      }
    }
  }
  const west = {x: -0.5, y: 0};
  assert.deepEqual(M.parallels(E, west, N, 'left'), M.parallels(west, E, N, 'left'));
});

test('unobstructed cylinder reference equals brute-force lifts, including ties and seam crossings', () => {
  for (const period of [0.7, 2, 3.1]) for (const s of [-1, -0.92, 0, 1]) for (const t of [-1, 0.45, 1]) {
    const a = fermi(s, 0.52), b = fermi(t, -0.15);
    const r = M.cyclicDistance(a, b, period);
    const values = Array.from({length: 9}, (_, i) => M.distance(a, fermi(t + (i - 4) * period, -0.15)));
    near(r.distance, Math.min(...values));
    near(r.distance, values[r.lift + 4]);
    near(r.distance, M.cyclicDistance(b, a, period).distance);
  }
  near(M.cyclicDistance(fermi(-1, 0.85), fermi(1, 0.85), 2).distance, 0);
  near(M.cyclicDistance(fermi(-0.9, 0), fermi(0.9, 0), 2).distance, 0.2);
  near(M.cyclicDistance(O, fermi(1, 0), 2).distance, 1);
  const tie = M.cyclicDistance(fermi(0.93, 1), fermi(-0.07, 0.3), 2);
  assert.equal(tie.tie, true);
  assert.equal(tie.lift, 0);
});

test('folded geodesic exits and enters at exactly paired seam points in either direction', () => {
  const cases = [[0.9, -0.8], [1, -1], [1, -0.1], [0.1, -1], [0.999999999, -0.999999999]];
  for (const L of [0.7, 2, 3.1]) for (const [i, j] of cases) {
    const h = L / 2;
    for (const t of [0, 0.4, -3, 9, 10.9]) for (const r of [-4, 0, 2, 10.9]) {
      const a = fermi(i * h, t), b = fermi(j * h, r);
      const fwd = M.cyclicTrace(a, b, L), rev = M.cyclicTrace(b, a, L);
      assert.equal(fwd.lift, 1);
      assert.equal(rev.lift, -1);
      near(M.klein(fwd.exit).x, tanh(h));
      near(M.klein(fwd.entry).x, -tanh(h));
      near(M.distance(fwd.exit, rev.entry), 0, 2e-10);
      near(M.distance(fwd.entry, rev.exit), 0, 2e-10);
      // In the unfolded Klein model the crossing must lie on the straight
      // chord from a to the nearest translated copy of b.
      near(pointToSegment(M.klein(fwd.exit), M.klein(a), M.klein(fermi(j * h + L, r))), 0);
      near(M.distance(a, fwd.exit) + M.distance(fwd.entry, b), fwd.distance, 2e-10);
    }
  }
  assert.equal(M.cyclicTrace(fermi(1.01, 0), fermi(-0.3, 0), 2).exit, undefined);
  assert.equal(M.cyclicTrace(O, fermi(0.45, 0), 2).exit, undefined);
  assert.throws(() => M.cyclicTrace(O, E, -1), RangeError);
});

test('probe paths keep prescribed winding and preserve length through multiple cuts and endpoint coincidences', () => {
  for (const [s, t, r, u] of [
    [0, 0, 2, 0], [0.82, 1.2, -3.1, 0.5], [-5, -1, 5, 0.4],
    [1, -0.52, 1, 0.75], [-1, 1.6, 2.3, 0.4], [0.9999999, 8, 1.0000002, 9]
  ]) {
    const first = fermi(s, t), last = fermi(r, u);
    const path = M.foldSegment(first, last, 2), reverse = M.foldSegment(last, first, 2).reverse();
    assert.equal(path.length, reverse.length);
    let total = 0;
    for (let i = 0; i < path.length; i++) {
      const {a, b, layer} = path[i];
      near(M.distance(a, reverse[i].b), 0);
      near(M.distance(b, reverse[i].a), 0);
      assert.equal(layer, reverse[i].layer);
      for (const point of [a, b]) assert.ok(abs(M.klein(point).x) <= tanh(1) + 1e-13);
      if (i) {
        assert.equal(layer - path[i - 1].layer, Math.sign(r - s));
        near(a.x, -path[i - 1].b.x);
        near(a.y, path[i - 1].b.y);
      }
      total += M.distance(a, b);
    }
    near(total, M.distance(first, last), 1e-9);
  }
  const loop = M.foldSegment(O, fermi(2, 0), 2);
  assert.deepEqual(loop.map(piece => piece.layer), [0, 1]);
  near(M.distance(loop[0].a, loop[1].b), 0);
  assert.throws(() => M.foldSegment(E, N, 1e-8), RangeError);
  assert.throws(() => M.foldSegment(O, N, 0), RangeError);
});

test('circle sweep separates wrapped direction from accumulated rotation and accounts for an off-centre gauge', () => {
  const first = M.sweepCircle(O, {x: 1 / 3, y: 0}, 1);
  near(first.radius, Math.LN2);
  near(first.perimeter, 3 * PI / 2);
  near(first.area, PI / 2);
  near(first.accumulated, -PI / 2);
  near(first.yaw, first.accumulated);
  const larger = M.sweepCircle(O, {x: tanh(Math.LN2), y: 0}, 1);
  near(larger.accumulated, -9 * PI / 4);
  near(larger.yaw, -PI / 4);
  const a = {x: -0.46, y: 0.39}, b = step(a, 0.42, 1.31);
  const swept = M.sweepCircle(a, b, 0.71);
  near(M.distance(a, swept.p), 1.31);
  near(swept.length, 0.71 * swept.perimeter);
  assert.ok(abs(swept.accumulated + 0.71 * swept.area) > 0.1);
  // Parallel-transport along inscribed geodesic polygons. A factor-of-two
  // refinement should reduce the leading angular quadrature error fourfold.
  function discrepancy(n) {
    let previous = b, delta = 0;
    for (let j = 1; j <= n; j++) {
      const next = step(a, 0.42 + j * TAU * 0.71 / n, 1.31);
      delta += M.transport(previous, next);
      previous = next;
    }
    return abs(delta - swept.accumulated);
  }
  const coarse = discrepancy(96), fine = discrepancy(192);
  near(coarse / fine, 4, 0.025);
  assert.ok(discrepancy(768) < 0.0001);
  assert.throws(() => M.sweepCircle(a, a, 1), RangeError);
});

test('invalid and degenerate mathematical inputs fail locally before any plot is built', () => {
  for (const p of [null, {}, {x: NaN, y: 0}, {x: 0, y: Infinity}, {x: 1, y: 0}, {x: 3, y: -9}]) {
    assert.throws(() => M.distance(p, O), RangeError);
    assert.throws(() => M.fromKlein(p), RangeError);
  }
  for (const fn of [
    () => M.survey([]), () => M.survey([O, E, O]), () => M.survey([O, E, N, O]),
    () => M.angle(O, O, E), () => M.fromHyperboloid({x: 0, y: 1, t: 1}),
    () => M.lerp(O, E, -0.1), () => M.trace([O, E], 1.1), () => M.cyclicDistance(O, N, 0),
    () => M.camera({mode: 'bad'}), () => M.camera({elevation: PI / 5}), () => M.camera({range: Infinity})
  ]) assert.throws(fn, RangeError);
});

test('optional D and A engines agree with the independent survey implementation', t => {
  const motion = path.resolve(__dirname, '../src/motion.js');
  if (!fs.existsSync(motion)) return t.skip('Motion not bundled');
  const geometry = path.resolve(__dirname, '../vendor/geometry.js');
  require(motion);
  if (fs.existsSync(geometry)) require(geometry);
  const rand = random(4377);
  const engines = [null];
  if (FP.geometry) engines.push(FP.geometry);
  for (const engine of engines) {
    const g = FP.game.Motion.create(engine);
    if (engine) assert.equal(g.source, 'FP.geometry');
    for (let i = 0; i < 96; i++) {
      const a = sample(rand), b = sample(rand), f = rand(), heading = rand() * TAU;
      near(M.distance(a, b), g.distance(a, b));
      angleNear(M.bearing(a, b), g.bearing(a, b));
      angleNear(M.transport(a, b, heading), g.transport(a, b, heading));
      near(M.distance(M.lerp(a, b, f), g.lerp(a, b, f)), 0, 1e-9);
      near(len(diff(M.klein(a), g.klein(a))), 0);
      near(M.hyperboloid(a).t, g.hyperboloid(a).t);
      if (engine) {
        const c = sample(rand), report = M.survey([a, b, c]);
        near(report.angle, engine.angleAt(a, b, c));
        near(report.area, engine.area([a, b, c]));
        angleNear(report.transport, engine.holonomy([a, b, c]).angle);
        const trial = M.parallels(a, b, c, 'right');
        const reference = engine.projectLine(c, a, b);
        near(trial.distance, reference.distance, 1e-9);
        near(trial.limit, engine.angleOfParallelism(reference.distance));
        near(M.distance(trial.foot, reference.point), 0, 1e-9);
        const endpoint = engine.idealEndpoint(c, trial.normal + trial.alpha);
        near(len(diff(endpoint, trial.candidate[0])), 0, 1e-9);
        const circ = M.sweepCircle(a, step(a, heading, 0.8), 1);
        const metrics = engine.circleMetrics(0.8);
        near(circ.perimeter, metrics.circumference);
        near(circ.area, metrics.area);
      }
    }
  }
});

// A deliberately small DOM boundary. It checks event dispatch, data binding,
// teardown and finite draw calls; it cannot check browser layout or pixels.
function rig() {
  let activeId = 0;
  const queued = new Map(), observers = new Set(), events = new Set();
  const box = {left: 11, top: 17, width: 740, height: 500};
  const drawn = {lines: 0, ellipses: 0, text: [], stack: 0};
  const context = {
    measureText: text => ({width: text.length * 8}),
    createRadialGradient: () => ({addColorStop() {}}),
    save() { drawn.stack++; },
    restore() { drawn.stack--; },
    setLineDash() {}, stroke() {}, fill() {}, beginPath() {}, closePath() {}, clip() {},
    strokeText() {}, fillText(s) { drawn.text.push(s); }
  };
  for (const name of ['moveTo', 'lineTo', 'ellipse', 'arc', 'fillRect', 'strokeRect', 'setTransform']) {
    context[name] = (...args) => {
      if (name === 'ellipse' && args.length === 8 || name === 'arc' && args.length === 6) {
        assert.equal(typeof args.pop(), 'boolean');
      }
      assert.ok(args.every(Number.isFinite), 'invalid ' + name + ' coordinates');
      if (name === 'lineTo') drawn.lines++;
      if (name === 'ellipse') drawn.ellipses++;
    };
  }
  class Element {
    constructor(tag, doc) {
      this.ownerDocument = doc;
      this.tagName = tag.toUpperCase();
      this.attributes = new Map();
      const classes = new Set();
      this.classList = {
        toggle(name, value) { if (value) classes.add(name); else classes.delete(name); },
        contains: name => classes.has(name)
      };
      this.style = {setProperty() {}};
      this.children = [];
      this.hidden = false;
      this.disabled = false;
      this.isConnected = true;
      this.textContent = '';
      this.scrollTop = 0;
      this.clientHeight = 280;
      this.listeners = new Map();
    }
    setAttribute(a, b) { this.attributes.set(a, String(b)); }
    getAttribute(a) { return this.attributes.get(a); }
    set innerHTML(html) {
      // All test queries refer to nodes in the static, predeclared template.
      for (const [, tag, attrs] of html.matchAll(/<(\w+)([^>]*)>/g)) {
        const child = this.ownerDocument.createElement(tag);
        for (const [, k, val] of attrs.matchAll(/([a-z-]+)="([^"]*)"/g)) child.setAttribute(k, val);
        child.hidden = /\shidden(?:\s|$)/.test(attrs);
        this.appendChild(child);
      }
    }
    querySelectorAll(sel) { return this.children.filter(x => x.attributes.has(sel.slice(1, -1))); }
    querySelector(sel) {
      return this.children.find(x => x.tagName === sel.toUpperCase() || x.getAttribute('class') === sel.slice(1));
    }
    appendChild(child) { this.children.push(child); child.parentNode = this; }
    replaceChildren() { this.children.length = 0; }
    remove() {
      this.parentNode.children = this.parentNode.children.filter(x => x !== this);
      this.isConnected = false;
    }
    contains(el) { return !!el && (el === this || this.children.includes(el)); }
    closest(sel) {
      if (sel === '[hidden]') return this.hidden ? this : null;
      return this.tagName === 'BUTTON' ? this : null;
    }
    getContext() { return context; }
    getBoundingClientRect() { return {...box}; }
    setPointerCapture(id) { this.capture = id; }
    releasePointerCapture() { this.capture = null; }
    hasPointerCapture(id) { return id === this.capture; }
    addEventListener(name, fn) { this.listeners.set(name, fn); events.add(fn); }
    removeEventListener(name, fn) { this.listeners.delete(name); events.delete(fn); }
    focus() { this.ownerDocument.activeElement = this; }
    emit(type, event = {}) {
      const detail = {target: this, preventDefault() { this.prevented = true; }, stopPropagation() {}, ...event};
      this.listeners.get(type)?.(detail);
      return detail;
    }
  }
  const win = new Element('window');
  win.devicePixelRatio = 2;
  win.requestAnimationFrame = fn => { queued.set(++activeId, fn); return activeId; };
  win.cancelAnimationFrame = id => queued.delete(id);
  win.ResizeObserver = class {
    constructor(fn) { this.callback = fn; }
    observe() { observers.add(this); }
    disconnect() { observers.delete(this); }
  };
  const doc = {defaultView: win, createElement: t => new Element(t, doc)};
  const previous = doc.activeElement = doc.createElement('button');
  const root = doc.createElement('main'), unrelated = doc.createElement('p');
  root.appendChild(unrelated);
  const flush = () => {
    assert.ok(queued.size <= 1, 'duplicate pending animations');
    for (const [id, fn] of [...queued]) { queued.delete(id); fn(); }
    assert.equal(queued.size, 0, 'perpetual frame loop');
    assert.equal(drawn.stack, 0, 'canvas save and restore are unbalanced');
  };
  function mount(options) {
    const instance = I.mount(root, options);
    const shell = root.children.at(-1), canvas = shell.querySelector('canvas');
    function by(key, name) {
      const result = shell.children.find(x => x.getAttribute(key) === name);
      assert.ok(result, name);
      return result;
    }
    const field = name => by('data-fi', name), button = name => by('data-do', name);
    const activate = key => {
      const response = shell.emit('click', {target: typeof key === 'string' ? button(key) : key});
      flush();
      return response;
    };
    const pointer = (type, p, ext) => {
      canvas.emit('pointer' + type, {clientX: box.left + p.x, clientY: box.top + p.y,
        button: 0, pointerType: 'mouse', pointerId: 3, isPrimary: true, ...ext});
      flush();
    };
    const click = (p, ext) => { pointer('down', p, ext); pointer('up', p, ext); };
    const key = (value, extras) => {
      const response = shell.emit('keydown', {target: canvas, key: value, ...extras});
      flush();
      return response;
    };
    const set = (fieldName, value) => {
      field(fieldName).value = String(value);
      field(fieldName).emit('input');
      flush();
    };
    flush();
    return {instance, shell, canvas, field, button, activate, click, pointer, key, set};
  }
  function checkClean() {
    assert.equal(queued.size, 0);
    assert.equal(observers.size, 0);
    assert.equal(events.size, 0);
    assert.equal(root.children.length, 1);
    assert.equal(root.children[0], unrelated);
    assert.equal(doc.activeElement, previous);
  }
  return {mount, root, win, events, flush, drawn, observers, checkClean, box};
}
function example() {
  const a = fermi(0.90, 0), b = fermi(1, 0), c = fermi(-1, 0), d = fermi(-0.85, 0);
  return {
    scene: {
      title: '<img> 字面文本', id: 's1',
      quotient: {type: 'cyclic-translation', period: 2, axis: 'x', halfLength: 1},
      walls: [{a: N, b: O, material: 'door'}, {a: N, b: E, ghost: true}, {a: O, b: E, open: true}],
      marks: [
        {type: 'circle', center: O, radius: 0.6, style: 'chain'},
        {type: 'circle', center: O, radius: 5, style: 'chain', ghost: true},
        {type: 'geodesic', a, b, style: 'seam'}, {type: 'geodesic', a, b: N, style: 'scale'}
      ],
      entities: [
        {p: N, interactive: true, radius: 0.11, label: '控制室'},
        {p: {x: 0.991, y: 0}, ghost: true, radius: 0.15, label: '副本'},
        {p: {x: 0, y: -0.99}, hidden: true, radius: 0.15, label: '隐藏设备'}
      ]
    },
    player: {p: d, yaw: 0.5, heading: 0.15},
    trail: [a, b, {...c, breakBefore: true}, d],
    pins: [{p: a, label: 'A', z: 0.1}, {p: d, label: 'B', z: 0.7}],
    discoveries: [{id: 'r', p: N, label: '记录'}, {p: E, label: '另一区', sceneId: 's0'}],
    settings: {highContrast: true, reducedMotion: true, fontScale: 1.4}
  };
}

test('real controller reads pins and records, keeps seam breaks, discards hidden copies, and restores focus', () => {
  const f = rig();
  let raw = example(), close = 0;
  const before = JSON.stringify(raw), reports = [];
  const {instance, field, activate, set, key, button} = f.mount({
    getSnapshot: () => raw, initialPoints: [{x: 8, y: 9}],
    onClose: () => { close++; instance.destroy(); },
    onMeasure: data => { reports.push(JSON.parse(JSON.stringify(data))); data.points[0].x = 9; }
  });
  assert.deepEqual(instance.getPoints(), []);
  assert.match(field('scene').textContent, /^<img> 字面文本/);
  near(Number(field('travel').textContent), 0.25);
  assert.equal(field('found').children.length, 1);
  assert.equal(button('parallel').hidden, true);
  assert.ok(f.drawn.lines > 20 && f.drawn.ellipses > 6);
  assert.equal(key('Tab').prevented, undefined);
  assert.equal(key('Escape').prevented, undefined);
  assert.equal(key('1', {ctrlKey: true}).prevented, undefined);
  activate('import');
  assert.equal(reports.length, 1);
  near(reports[0].distance, 1.75);
  assert.equal(reports[0].sceneId, 's1');
  assert.equal(reports[0].mode, 'poincare');
  assert.equal(reports[0].angle, undefined);
  assert.deepEqual(instance.getPoints(), raw.pins.map(mark => mark.p));
  activate('log');
  assert.match(field('cylinder').textContent, /0\.250/);
  assert.match(field('cylinder').textContent, /白色虚线/);
  assert.match(field('product').textContent, /柱面最短 0\.250.*0\.650/);
  assert.match(field('product').textContent, /1\.750.*1\.850/);
  activate(field('found').children[0]);
  assert.equal(reports.length, 2);
  assert.ok(reports[1].angle > 0);
  key('3');
  assert.match(field('projection').textContent, /2\.25/);
  key('2');
  key('q');
  key('m');
  set('fraction', 0);
  assert.equal(field('delta').textContent, '0.000 rad');
  activate('undo');
  assert.equal(instance.getPoints().length, 2);
  key('x');
  key('z', {ctrlKey: true});
  assert.equal(instance.getPoints().length, 2);
  assert.equal(reports.length, 2);
  assert.equal(JSON.stringify(raw), before);
  const mutable = instance.getPoints();
  mutable[0].x = 11;
  assert.notEqual(instance.getPoints()[0].x, 11);
  raw = example();
  raw.scene.id = 's2';
  instance.refresh();
  f.flush();
  assert.deepEqual(instance.getPoints(), []);
  assert.equal(button('undo').disabled, true);
  activate('close');
  assert.equal(close, 1);
  instance.destroy();
  instance.refresh();
  f.checkClean();
});

test('high contrast and quiet mode follow settings without remounting; flat UI colour pairs have contrast headroom', t => {
  const f = rig(), raw = example();
  const {shell, instance} = f.mount({getSnapshot: () => raw});
  assert.equal(shell.classList.contains('fi-contrast'), true);
  assert.equal(shell.classList.contains('fi-quiet'), true);
  raw.settings = {};
  instance.refresh(); f.flush();
  assert.equal(shell.classList.contains('fi-contrast'), false);
  assert.equal(shell.classList.contains('fi-quiet'), false);
  instance.destroy();
  f.checkClean();
  const style = path.resolve(__dirname, '../styles/instrument.css');
  if (!fs.existsSync(style)) return t.diagnostic('Independent JS-only installation');
  const css = fs.readFileSync(style, 'utf8');
  const contrast = (fg, bg) => {
    function light(hex) {
      const [r, g, b] = hex.match(/[a-f0-9]{2}/gi).map(byte => parseInt(byte, 16) / 255)
        .map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }
    const x = light(fg), y = light(bg);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
  // Check actual colour tokens, not browser layout or text antialiasing.
  const [, paper, label] = css.match(/\.fi-contrast \.fi-coords \{ background: (#[a-f0-9]+); color: (#[a-f0-9]+)/i);
  const [, letter] = css.match(/\.fi-coords abbr \{[^}]*color: (#[a-f0-9]+)/i);
  const [, bright] = css.match(/linear-gradient\(to bottom, (#[a-f0-9]+)/i);
  const [, rim] = css.match(/\.fi-contrast button:enabled \{ border-color: (#[a-f0-9]+)/i);
  const [, scroll, track] = css.match(/scrollbar-color: (#[a-f0-9]+) (#[a-f0-9]+)/i);
  assert.ok(contrast(paper, label) > 7);
  assert.ok(contrast(paper, letter) > 7);
  assert.ok(contrast(rim, bright) > 3);
  assert.ok(contrast(scroll, track) > 3);
});

test('pointer clicks, drag cancellation, invalid placement, keyboard entry and mode changes never spam measurements', () => {
  const f = rig(), data = [];
  const {instance, click, pointer, key, activate, field, canvas} = f.mount({onMeasure: event => data.push(event)});
  const v = M.camera({...f.box, margin: f.box.height * 0.068});
  click(v.project(O));
  click(v.project(O), {shiftKey: true});
  assert.equal(instance.getPoints().length, 1);
  click({x: 0, y: 0});
  assert.equal(data.length, 0);
  click(v.project(E));
  pointer('move', v.project(N));
  pointer('move', v.project({x: 0.1, y: 0.2}));
  assert.equal(data.length, 1);
  click(v.project(N));
  assert.equal(data.length, 2);
  near(data[1].area, 2 * Math.atan(0.25));
  const old = instance.getPoints();
  pointer('down', v.project(E));
  pointer('move', v.project({x: 0.24, y: 0.12}));
  assert.deepEqual(instance.getPoints(), old);
  pointer('cancel', v.project(O));
  assert.deepEqual(instance.getPoints(), old);
  pointer('down', v.project(E));
  pointer('move', v.project(N));
  pointer('up', v.project(N));
  assert.deepEqual(instance.getPoints(), old);
  const shifted = {x: 0.32, y: 0.14};
  pointer('down', v.project(E));
  pointer('move', v.project(shifted));
  pointer('up', v.project(shifted));
  assert.equal(data.length, 3);
  near(M.distance(instance.getPoints()[1], shifted), 0);
  activate('klein');
  const vk = M.camera({...f.box, margin: 34, mode: 'klein'});
  click(vk.project({x: 0.6, y: 0.1}));
  assert.equal(data.length, 4);
  assert.equal(data[3].mode, 'klein');
  near(M.distance(data[3].points[1], {x: 0.6, y: 0.1}), 0);
  key('3');
  pointer('down', {x: 40, y: 40});
  pointer('move', {x: 160, y: 92});
  pointer('up', {x: 160, y: 92});
  assert.equal(data.length, 4);
  assert.equal(canvas.emit('wheel', {ctrlKey: true}).prevented, undefined);
  assert.equal(canvas.emit('wheel', {clientX: 50, clientY: 50, deltaY: -90, deltaMode: 0}).prevented, true);
  f.flush();
  key('r');
  key('1');
  key('x');
  key('Enter');
  for (let j = 0; j < 8; j++) key('ArrowLeft');
  key('Enter');
  assert.equal(data.length, 5);
  assert.equal(instance.getPoints().length, 2);
  near(M.distance(instance.getPoints()[0], O), 0);
  assert.ok(Number(field('distance').textContent) > 0);
  f.box.width = 4800; f.box.height = 2700;
  for (const o of f.observers) o.callback();
  f.flush();
  assert.ok(canvas.width * canvas.height < 8004000);
  f.box.width = 370; f.box.height = 250;
  f.win.emit('resize');
  f.flush();
  const saved = instance.getPoints();
  key('z');
  key('x');
  const fresh = f.mount({initialPoints: saved});
  assert.equal(f.observers.size, 1);
  assert.equal(instance.getPoints().length, 0);
  assert.deepEqual(fresh.instance.getPoints(), saved);
  fresh.canvas.emit('pointermove', {clientX: 81, clientY: 72});
  fresh.instance.destroy();
  assert.deepEqual(fresh.instance.getPoints(), saved);
  assert.equal(fresh.canvas.width * fresh.canvas.height, 1);
  f.checkClean();
});

test('available C room outlines, floor engravings and actual D campaign start project in all three models', t => {
  const available = file => fs.existsSync(path.resolve(__dirname, file));
  if (!available('../vendor/world.js')) return t.skip('World not bundled');
  require('../vendor/world.js');
  const world = FP.world;
  assert.ok(Object.keys(world.rooms).length);
  if (world.field?.inspect && world.rooms.r0 && world.rooms.r7) {
    const points = [fermi(0.1, -0.05), fermi(-0.4, 0.3), fermi(0.15, 0.2)];
    const direct = M.survey(points), field = world.field.inspect(world.rooms.r0, points);
    near(field.total, direct.length);
    near(field.defect, direct.area);
    near(field.angleSum, direct.sum);
    near(field.rotation, direct.transport);
    for (const [a, b] of [
      [fermi(0.9, 0.21), fermi(-0.95, -0.15)],
      [fermi(-0.86, -0.28), fermi(0.76, 0.44)],
      [fermi(0.93, 1), fermi(-0.07, 0.3)]
    ]) {
      const leg = world.field.inspect(world.rooms.r7, [a, b]).legs[0];
      const ref = M.cyclicTrace(a, b, world.rooms.r7.quotient.period);
      near(leg.length, ref.distance);
      assert.equal(leg.k, ref.lift);
      assert.equal(leg.tie, ref.tie);
      if (ref.exit) {
        near(M.distance(leg.segments[0][1], ref.exit), 0);
        near(M.distance(leg.segments[1][0], ref.entry), 0);
      }
    }
  }
  const f = rig();
  let raw;
  const {instance, field, key} = f.mount({getSnapshot: () => raw});
  for (const room of Object.values(world.rooms)) {
    raw = {
      scene: {
        id: room.id, title: room.title, walls: room.walls, marks: room.marks, quotient: room.quotient,
        entities: room.objects.map(o => ({p: o.p, radius: 0.052, interactive: true, label: o.name}))
      },
      player: {...room.spawn, heading: room.spawn.yaw},
      trail: [room.spawn.p], discoveries: []
    };
    instance.refresh();
    f.flush();
    assert.ok(field('scene').textContent.includes(room.title));
    for (const code of ['1', '2', '3', 'q', 'e']) key(code);
    assert.deepEqual(instance.getPoints(), []);
  }
  if (available('./harness.cjs') && available('../src/world-adapter.js')) {
    const {make, game} = require('./harness.cjs');
    require('../src/world-adapter.js');
    const session = make(game.WorldAdapter.create, FP.geometry);
    const save = session.snapshot();
    raw = session.instrumentSnapshot({fontScale: 1.4});
    instance.refresh();
    f.flush();
    assert.ok(field('scene').textContent.includes(session.scene.title));
    key('g');
    near(M.distance(session.player.p, instance.getPoints()[0]), 0);
    assert.deepEqual(session.snapshot(), save);
    if (available('../src/acoustics.js') && session.ping) {
      require('../src/acoustics.js');
      const actual = session.ping();
      raw = session.instrumentSnapshot({});
      instance.refresh();
      f.flush();
      key('l');
      assert.ok(actual.returns.length > 0);
      for (const r of actual.returns) {
        near(Number(field('echo-length').textContent), r.length, 0.00051);
        assert.doesNotMatch(field('echo-note').textContent, /仅列/);
        key(']');
      }
      assert.deepEqual(session.snapshot(), save);
    }
  }
  instance.destroy();
  f.checkClean();
});

test('exact numeric entry round-trips all models without capturing typing as shortcuts', () => {
  const f = rig(), data = [];
  const {instance, field, activate, key} = f.mount({onMeasure: event => data.push(event)});
  function enter(value) {
    field('entry').value = value;
    key('Enter', {target: field('entry')});
  }
  key('i');
  for (const invalid of ['0.1', '1234, 4', '0x01, 0', '0,1', 'NaN,9', '0,1,2', '1e400 0']) {
    enter(invalid);
    assert.equal(field('editor').hidden, false);
    assert.equal(field('entry').getAttribute('aria-invalid'), 'true');
  }
  assert.equal(key('3', {target: field('entry')}).prevented, undefined);
  assert.equal(key('Backspace', {target: field('entry')}).prevented, undefined);
  enter('（0，0）');
  assert.deepEqual(instance.getPoints(), [O]);
  key('2');
  activate('manual');
  enter('8e-1 0');
  near(M.distance(instance.getPoints()[1], E), 0);
  assert.equal(data[0].mode, 'klein');
  key('3');
  key('i');
  enter('0, 1.3333333333333333');
  near(M.distance(instance.getPoints()[2], N), 0);
  assert.equal(data.length, 2);
  key('1');
  key('i');
  activate('A');
  enter('0, 0.5');
  assert.equal(data.length, 2);
  enter('−.6，.1');
  near(M.distance(instance.getPoints()[0], {x: -0.6, y: 0.1}), 0);
  assert.equal(data.length, 3);
  const before = instance.getPoints();
  for (const model of ['2', '3', '1']) {
    key(model);
    key('i');
    enter(field('entry').value);
    assert.deepEqual(instance.getPoints(), before);
    assert.equal(data.length, 3);
  }
  key('i');
  enter('0.999987,0');
  assert.ok(Number(field('p').textContent.split(' ')[0]) < 1);
  assert.ok(Number(field('k').textContent.split(' ')[0]) < 1);
  key('2');
  key('i');
  enter(field('entry').value);
  assert.equal(data.length, 4);
  assert.deepEqual(instance.getPoints()[0], {x: 0.999987, y: 0});
  activate('undo');
  assert.deepEqual(instance.getPoints(), before);
  instance.destroy();
  f.checkClean();
});

test('actual field pins, free survey points, walking page changes and save restore remain independent', t => {
  const dependencies = ['./harness.cjs', '../vendor/world.js', '../src/world-adapter.js', '../src/acoustics.js'];
  if (!dependencies.every(file => fs.existsSync(path.resolve(__dirname, file)))) return t.skip('Field modules not bundled');
  const {game, make} = require('./harness.cjs');
  require('../vendor/world.js');
  require('../src/world-adapter.js');
  require('../src/acoustics.js');
  const s = make(game.WorldAdapter.create, FP.geometry);
  s.drain();
  const a = s.pin();
  s.look(0.45, 0.09);
  const b = s.pin();
  assert.ok(a && b);
  const pins = JSON.stringify(s.pins);
  const ground = s.g.distance(a.p, b.p), spatial = hypot(ground, b.z - a.z);
  assert.ok(spatial > ground);
  s.ping();
  const f = rig();
  let live = false, commits = 0;
  const {instance, key, field, shell} = f.mount({
    getSnapshot: () => s.instrumentSnapshot({highContrast: true}),
    onLiveChange: state => { live = state; },
    onMeasure: data => { commits++; s.measure(data); }
  });
  key('p');
  assert.deepEqual(s.points, [a.p, b.p]);
  near(parseFloat(field('distance').textContent), ground, .00051);
  assert.ok(field('product').textContent.includes(spatial.toFixed(3)));
  for (const target of [field('fraction'), shell.querySelector('.fi-scroll')]) {
    for (const value of ['Enter', ' ']) assert.equal(key(value, {target}).prevented, undefined);
  }
  for (const hotkey of ['a', 'c', 'x', 'v', 'p', '1', 'Tab', '+']) {
    assert.equal(key(hotkey, {ctrlKey: true}).prevented, undefined);
  }
  assert.equal(key('z', {ctrlKey: true, shiftKey: true}).prevented, undefined);
  assert.equal(live, false);
  assert.equal(commits, 1);
  key('g');
  const marks = instance.getPoints();
  assert.equal(marks.length, 3);
  key('v');
  assert.equal(live, true);
  for (const command of ['l', '2', '】', '3', '?', 'm']) {
    key(command, command === '】' ? {code: 'BracketRight'} : {});
    s.advance(0.05, {forward: 1, yaw: 0.25});
    instance.refresh();
    f.flush();
    if (command === '】') assert.match(field('echo-count').textContent, /^2 \/ /);
    assert.equal(live, true);
    assert.deepEqual(instance.getPoints(), marks);
    assert.equal(JSON.stringify(s.pins), pins);
  }
  assert.ok(M.distance(s.player.p, marks[2]) > 0.01);
  key('v');
  assert.equal(live, false);
  key('x');
  assert.deepEqual(instance.getPoints(), []);
  assert.equal(JSON.stringify(s.pins), pins);
  key('z', {ctrlKey: true});
  assert.deepEqual(instance.getPoints(), marks);
  assert.equal(commits, 2);
  s.points = instance.getPoints();
  const saved = s.snapshot();
  instance.destroy();
  f.checkClean();
  const restored = make(game.WorldAdapter.create, FP.geometry);
  restored.restore(saved);
  const next = f.mount({initialPoints: restored.points, getSnapshot: () => restored.instrumentSnapshot({})});
  assert.deepEqual(next.instance.getPoints(), marks);
  assert.equal(JSON.stringify(restored.pins), pins);
  next.key('l');
  assert.equal(next.field('echo').hidden, true);
  next.instance.destroy();
  f.checkClean();
});

test('live walk hands arrows to its host and preserves text, focus, marks and route continuity across refreshes', () => {
  const f = rig(), raw = example(), live = [];
  const {instance, field, button, key, activate, click} = f.mount({
    getSnapshot: () => raw, onLiveChange: enabled => live.push(enabled)
  });
  const firstRecord = field('found').children[0];
  assert.equal(button('live').hidden, false);
  assert.equal(button('live').getAttribute('aria-pressed'), 'false');
  assert.equal(key('ArrowRight').prevented, true);
  key('v');
  key('v', {repeat: true});
  assert.deepEqual(live, [true]);
  assert.equal(key('ArrowLeft').prevented, undefined);
  assert.equal(key('ArrowDown', {target: field('fraction')}).prevented, undefined);
  assert.equal(button('live').getAttribute('aria-pressed'), 'true');
  key('i');
  assert.equal(key('v', {target: field('entry')}).prevented, undefined);
  field('entry').value = '0.275, 0.401';
  for (let i = 1; i <= 20; i++) {
    raw.player = {...raw.player, p: fermi(-0.85 + i * 0.01, 0), yaw: i * 0.03};
    raw.trail.push(raw.player.p);
    instance.refresh();
    f.flush();
  }
  near(parseFloat(field('travel').textContent), 0.45);
  assert.match(field('projection').textContent, /实走/);
  assert.equal(field('found').children[0], firstRecord);
  assert.equal(field('entry').ownerDocument.activeElement, field('entry'));
  assert.equal(field('entry').value, '0.275, 0.401');
  key('Enter', {target: field('entry')});
  assert.deepEqual(instance.getPoints(), [{x: 0.275, y: 0.401}]);
  key('g');
  near(M.distance(instance.getPoints()[1], raw.player.p), 0);
  raw.discoveries.push({id: 'x', label: '新发现', p: O});
  raw.player.p = fermi(-0.6, 0);
  activate('live');
  assert.deepEqual(live, [true, false]);
  assert.equal(field('found').children.length, 2);
  near(parseFloat(field('travel').textContent), 0.5);
  assert.equal(key('ArrowRight').prevented, true);
  instance.destroy();
  f.checkClean();
  for (const options of [{}, {laboratory: true, getSnapshot: example, onLiveChange: () => assert.fail()}]) {
    const panel = f.mount(options);
    assert.equal(panel.button('live').hidden, true);
    panel.key('v');
    panel.instance.destroy();
    f.checkClean();
  }
});

test('T reaches all dials, focus wraps around changing controls, and only committed measurements are announced', () => {
  const f = rig(), raw = example();
  const {instance, canvas, activate, field, button, key, shell} = f.mount({getSnapshot: () => raw});
  const doc = canvas.ownerDocument;
  assert.equal(shell.getAttribute('role'), 'dialog');
  assert.equal(shell.getAttribute('aria-modal'), 'true');
  assert.equal(doc.activeElement, canvas);
  assert.equal(key('t').prevented, true);
  assert.equal(doc.activeElement, button('readout'));
  key('t', {target: doc.activeElement});
  assert.equal(doc.activeElement, canvas);
  key('l');
  key('t');
  assert.equal(doc.activeElement, button('log'));
  near(Number(field('travel-log').textContent), 0.25);
  near(parseFloat(field('yaw-log').textContent), raw.player.yaw);
  near(parseFloat(field('heading-log').textContent), raw.player.heading);
  assert.equal(key('Tab', {target: button('poincare'), shiftKey: true}).prevented, true);
  assert.equal(doc.activeElement, button('player'));
  assert.equal(key('Tab', {target: button('player')}).prevented, true);
  assert.equal(doc.activeElement, button('poincare'));
  assert.equal(key('Tab', {target: button('close')}).prevented, undefined);
  assert.equal(key('Tab', {target: canvas}).prevented, undefined);
  assert.equal(key('Enter', {target: button('close'), repeat: true}).prevented, true);
  activate('import');
  assert.equal(field('distance').getAttribute('aria-live'), 'off');
  assert.match(field('spoken').textContent, /AB 地面距离/);
  activate('player'); // Coordinates coincide with the second pin.
  assert.equal(field('spoken').textContent, '');
  key('i');
  assert.equal(key('t', {target: field('entry')}).prevented, undefined);
  assert.equal(doc.activeElement, field('entry'));
  field('entry').value = '0.3, 0.4';
  key('Enter', {target: field('entry')});
  assert.match(field('spoken').textContent, /角 ABC .+ rad，面积/);
  key('Tab', {target: button('poincare'), shiftKey: true});
  assert.equal(doc.activeElement, button('clear'));
  activate('clear');
  assert.equal(doc.activeElement, button('readout'));
  instance.destroy();
  f.checkClean();
  const lab = f.mount({laboratory: true});
  for (const [shortcut, page] of [['l', 'parallel'], ['o', 'circle'], ['?', 'help']]) {
    lab.key(shortcut);
    lab.key('t');
    assert.equal(doc.activeElement, lab.button(page));
    lab.key('t', {target: doc.activeElement});
    assert.equal(doc.activeElement, lab.canvas);
  }
  lab.instance.destroy();
  f.checkClean();
});

test('malformed trajectory samples split runs including the path to the current player', () => {
  const f = rig(), raw = example();
  raw.trail = [O, {x: NaN, y: 0}, E, null];
  const {instance, field} = f.mount({getSnapshot: () => raw});
  near(Number(field('travel').textContent), 0);
  raw.trail.push(fermi(-0.8, 0));
  instance.refresh();
  f.flush();
  near(Number(field('travel').textContent), 0.05);
  instance.destroy();
  f.checkClean();
});

test('last horizontal probe is anchored to the strike and handles adjacent reflections, loops and inconsistent readings', () => {
  const f = rig(), raw = example();
  const origin = fermi(0.75, 0.14), wall = fermi(1.28, 0.42);
  const result = (winding, bounce = null) => {
    const image = fermi(0.75 + 2 * winding, 0.14);
    const length = bounce ? M.distance(origin, bounce) + M.distance(bounce, image) : M.distance(origin, image);
    return {kind: bounce ? 'wall' : 'loop', wallId: bounce ? 'w' : null, winding,
      length, angle: M.bearing(origin, bounce || image), delay: length / 8, bounce, image};
  };
  const returns = [result(0, wall), result(1), result(-1), result(1, wall)];
  raw.probe = {sceneId: 's1', origin, yaw: 0.23, range: 4, returns};
  const {field, button, instance, activate, key, set} = f.mount({getSnapshot: () => raw});
  key('l');
  assert.equal(field('echo').hidden, false);
  assert.equal(field('echo-count').textContent, '1 / 4');
  assert.match(field('echo-note').textContent, /往返重合/);
  assert.equal(button('echo-show').getAttribute('aria-pressed'), 'true');
  assert.ok(f.drawn.text.includes('反射'));
  activate('echo-origin');
  activate('echo-bounce');
  const [a, b] = instance.getPoints();
  near(M.distance(a, origin), 0);
  near(M.distance(b, fermi(-0.72, 0.42)), 0);
  key(']');
  assert.match(field('echo-name').textContent, /直接绕返.*\+1/);
  assert.equal(button('echo-bounce').disabled, true);
  activate('echo-loop');
  assert.match(field('echo-name').textContent, /直接绕返.*−1/);
  const label = field('echo-pos').textContent;
  raw.player.p = O;
  instance.refresh();
  f.flush();
  assert.equal(field('echo-pos').textContent, label);
  assert.equal(field('echo-count').textContent, '3 / 4');
  set('echo-index', 4);
  assert.match(field('echo-note').textContent, /折回/);
  for (const v of ['2', '3', '1']) key(v);
  near(parseFloat(field('echo-length').textContent), returns[3].length, 0.00051);
  near(parseFloat(field('echo-delay').textContent), returns[3].delay, 0.00051);
  near(parseFloat(field('echo-angle').textContent), returns[3].angle, 0.00051);
  activate('echo-next');
  assert.equal(field('echo-count').textContent, '1 / 4');
  key('[');
  assert.equal(field('echo-count').textContent, '4 / 4');
  activate('echo-show');
  assert.match(field('echo-note').textContent, /已隐藏/);
  activate('echo-show');
  activate('echo-prev');
  assert.equal(field('echo-count').textContent, '3 / 4');
  raw.probe.returns = [null, {kind: 'loop', length: NaN}, {...returns[1], length: 0.1}];
  instance.refresh(); f.flush();
  assert.match(field('echo-note').textContent, /仅列/);
  assert.equal(button('echo-show').disabled, true);
  raw.probe.returns = [];
  instance.refresh(); f.flush();
  assert.match(field('echo-note').textContent, /未记录/);
  raw.probe.sceneId = 's0';
  instance.refresh(); f.flush();
  assert.equal(field('echo').hidden, true);
  instance.destroy();
  f.checkClean();
});

test('laboratory is isolated from the campaign; both limiting choices and the reversed path are functional', () => {
  const f = rig(), data = [];
  const {instance, activate, field, button, key, set} = f.mount({
    laboratory: true, getSnapshot: example, onMeasure: event => data.push(event)
  });
  const initial = instance.getPoints();
  assert.equal(initial.length, 3);
  assert.equal(data.length, 0);
  assert.equal(button('import').hidden, true);
  assert.equal(field('pins').children.length, 0);
  assert.equal(field('found').children.length, 0);
  key('l');
  assert.match(field('classification').textContent, /^超平行/);
  activate('left');
  assert.match(field('classification').textContent, /^极限平行/);
  const positive = parseFloat(field('alpha').textContent);
  activate('right');
  near(parseFloat(field('alpha').textContent), -positive);
  activate('zero');
  assert.match(field('classification').textContent, /^相交/);
  set('inclination', 955);
  assert.match(field('classification').textContent, /^超平行/);
  key('3'); key('q'); key('e'); key('2');
  assert.equal(data.length, 0);
  key('m'); activate('reverse');
  assert.equal(data.length, 1);
  assert.equal(data[0].laboratory, true);
  near(data[0].transport, -M.survey(initial).transport);
  activate('clear');
  key('l');
  assert.equal(field('parallel-values').hidden, true);
  key('p');
  assert.deepEqual(instance.getPoints(), initial);
  assert.equal(field('parallel-values').hidden, false);
  assert.equal(data.length, 2);
  key('o');
  activate('chain');
  near(parseFloat(field('perimeter').textContent), 3 * PI / 2, 0.00051);
  near(parseFloat(field('accumulated').textContent), -PI / 2, 0.00051);
  activate('to-c');
  near(parseFloat(field('circle-yaw').textContent), -PI / 8, 0.00051);
  key('3');
  set('sweep', 500);
  near(parseFloat(field('circle-yaw').textContent), -PI / 4, 0.00051);
  activate('full');
  near(parseFloat(field('circle-yaw').textContent), -PI / 2, 0.00051);
  assert.equal(data.length, 3);
  activate('close');
  f.checkClean();
});
