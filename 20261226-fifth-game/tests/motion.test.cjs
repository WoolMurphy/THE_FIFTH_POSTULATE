'use strict';
// node --test tests/motion.test.cjs
// No packages, network, browser, rendering, writes or ambient game state.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.resolve(__dirname, file), 'utf8');
const siblings = {world: {}, renderer: {}, game: {other: {}}};
const context = {FP: siblings};
vm.runInNewContext(read('../src/motion.js'), context, {filename: 'motion.js'});
const Motion = context.FP.game.Motion;
const g = Motion.create(null);
const geometryFile = ['../vendor/geometry.js', '../../20261226-fifth-math/geometry.js']
  .find(file => fs.existsSync(path.resolve(__dirname, file)));
let A;
if (geometryFile) {
  const sandbox = {};
  vm.runInNewContext(read(geometryFile), sandbox, {filename: 'geometry.js'});
  A = sandbox.FP.geometry;
}

const PI = Math.PI, O = {x: 0, y: 0}, R = 0.095;
const rayWall = {id: 'w', a: {x: 15/37, y: -16/37}, b: {x: 15/37, y: 16/37}};
const level = (walls = [], entities = []) => ({floor: 0, ceiling: 1.55, walls, entities});
const pose = (data = {}) => ({p: O, yaw: 0, pitch: 0, radius: R, eye: 0.62,
  vx: 0, vy: 0, heading: 0, ...data});
const cylinder = (data = {}) => ({id: 'c', p: g.step(O, 0, 1), radius: 0.15,
  interactive: true, bottom: 0, top: 0.82, ...data});
const polar = (r, a) => ({x: r * Math.cos(a), y: r * Math.sin(a)});
const yz = (x, h) => g.step(g.step(O, 0, x), PI / 2, h);
const fence = (x, y0 = -1, y1 = 1) => ({id: 'f', a: yz(x, y0), b: yz(x, y1)});
const next = (p, input, scene = level(), count = 1) => {
  for (let i = 0; i < count; i++) p = g.move(p, input, scene, 1 / 90);
  return p;
};
function burst(scene, p = O, yaw = 0, length = 1, extra = {}) {
  const speed = length * 90;
  return next(pose({p, yaw, vx: speed * Math.cos(yaw), vy: speed * Math.sin(yaw), ...extra}),
    {forward: 1, walkSpeed: speed}, scene);
}
function near(a, b, tolerance = 1e-11) {
  assert.ok(Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tolerance,
    'expected ' + a + ' ≈ ' + b + ' (±' + tolerance + ')');
}
const samePoint = (a, b, tolerance) => near(g.distance(a, b), 0, tolerance);
const sameAngle = (a, b, tolerance) => near(g.wrap(a - b), 0, tolerance);
function sequence(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2**32);
}

test('a near-tangent minimum below the world replay tolerance still registers contact', () => {
  for (const core of [g, Motion.create(A)]) for (const epsilon of [2.5e-12, 5e-12, 1.5e-11]) {
    const r = .032, speed = .46, h = 1 / 90, step = speed * (h + Math.expm1(-13 * h) / 13);
    for (const wall of [fence(0), fence(0, -.85, 0)]) {
      const q = g.step(O, 0, r - epsilon);
      const p = g.step(q, PI / 2, step);
      const player = pose({p, yaw: g.bearing(p, q), radius: r});
      const out = core.move(player, {forward: 1, walkSpeed: speed}, level([wall]), h);
      assert.ok(g.wallDistance(out.p, wall.a, wall.b) >= r - 2e-12);
    }
  }
});

test('installs only Motion, rejects incompatible providers and guards a coincident HUD bearing', () => {
  assert.equal(context.FP, siblings);
  assert.ok(context.FP.game.other && context.FP.world && context.FP.renderer);
  assert.equal(g.source, 'builtin');
  assert.equal(Motion.version, '1.0.0');
  assert.equal(Motion.create({version: '1.0.0', curvature: -1}).source, 'builtin');
  if (A) {
    assert.equal(Motion.create({...A, version: '2.0.0'}).source, 'builtin');
    assert.equal(Motion.create({...A, curvature: -4}).source, 'builtin');
    assert.equal(Motion.create({...A, move: () => O}).source, 'builtin');
  }
  assert.equal(g.bearing(O, O), 0);
  assert.equal(g.wrap(PI), -PI);
  near(g.wrap(1e12), Math.atan2(Math.sin(1e12), Math.cos(1e12)));
});

test('metric, exponential, inverse bearing, model conversion and physical interpolation', () => {
  near(g.distance(O, {x: 0.6, y: 0}), Math.log(4));
  near(g.step(O, 0, 1).x, Math.tanh(0.5));
  const rng = sequence(991);
  for (let i = 0; i < 90; i++) {
    const a = polar(rng() * 0.93, rng() * 2 * PI);
    const b = polar(rng() * 0.93, rng() * 2 * PI);
    const h = g.hyperboloid(a), k = g.hyperboloid(b);
    const d = g.distance(a, b), angle = g.bearing(a, b);
    near(h.t * h.t - h.x * h.x - h.y * h.y, 1);
    near(h.t * k.t - h.x * k.x - h.y * k.y, Math.cosh(d), 2e-10);
    samePoint(g.step(a, angle, d), b);
    samePoint(g.step(b, g.transport(a, b, angle), -d), a);
    samePoint(g.fromKlein(g.klein(a)), a);
    const t = rng(), c = g.lerp(a, b, t);
    near(g.distance(a, c), t * d);
    near(g.distance(c, b), (1 - t) * d);
    const A = g.klein(a), B = g.klein(b), C = g.klein(c);
    near((B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x), 0);
  }
});

test('parallel transport around a positive geodesic triangle equals minus its angle defect', () => {
  const a = O, b = {x: 0.45, y: 0}, c = {x: 0, y: 0.55};
  const opposite = (x, y, z) => Math.acos((Math.cosh(y) * Math.cosh(z) - Math.cosh(x)) /
    (Math.sinh(y) * Math.sinh(z)));
  const x = g.distance(b, c), y = g.distance(c, a), z = g.distance(a, b);
  const defect = PI - opposite(x, y, z) - opposite(y, z, x) - opposite(z, x, y);
  const h = g.transport(c, a, g.transport(b, c, g.transport(a, b, 0.17)));
  assert.ok(defect > 0.1);
  sameAngle(h, 0.17 - defect);
  sameAngle(g.transport(b, a, g.transport(a, b, 1.1)), 1.1);
  sameAngle(g.transport(b, c, g.bearing(b, c)), g.bearing(c, b) + PI);
});

test('finite closest point agrees with an independent minimization in a Klein chord', () => {
  const rng = sequence(26012);
  for (let i = 0; i < 48; i++) {
    const point = () => polar(0.87 * rng(), 2 * PI * rng());
    const a = point(), b = point(), p = point(), ka = g.klein(a), kb = g.klein(b);
    function value(t) {
      const q = g.fromKlein({x: (1 - t) * ka.x + t * kb.x, y: (1 - t) * ka.y + t * kb.y});
      return g.distance(p, q);
    }
    let lo = 0, hi = 1;
    for (let j = 0; j < 63; j++) {
      const x = (2 * lo + hi) / 3, y = (lo + 2 * hi) / 3;
      if (value(x) <= value(y)) hi = y; else lo = x;
    }
    const closest = g.closest(p, a, b);
    near(g.wallDistance(p, a, b), Math.min(value(0), value(1), value((lo + hi) / 2)), 2e-10);
    near(g.wallDistance(p, a, b), g.distance(p, closest));
    near(g.distance(a, closest) + g.distance(closest, b), g.distance(a, b));
    samePoint(g.closest(p, b, a), closest);
  }
  samePoint(g.closest(O, rayWall.a, rayWall.a), rayWall.a);
  near(g.wallDistance(O, rayWall.a, rayWall.a), g.distance(O, rayWall.a));
});

test('closed-form wall samples, endpoint, collinear overlap and finite bounds', () => {
  const onAxis = g.wallRay(O, 0, [rayWall]);
  near(onAxis.distance, Math.log(2));
  near(onAxis.u, 0.5);
  samePoint(onAxis.point, {x: 1/3, y: 0});
  const oblique = g.wallRay(O, Math.atan2(4, 5), [rayWall]);
  near(oblique.distance, Math.acosh(25/16));
  near(oblique.u, Math.log(6) / (2 * Math.log(3)));
  near(g.wallRay(O, g.bearing(O, rayWall.b), [rayWall]).u, 1);
  assert.equal(g.wallRay(O, g.bearing(O, rayWall.b) + 0.001, [rayWall]), null);
  assert.equal(g.wallRay(O, PI, [rayWall]), null);
  assert.equal(g.wallRay(O, 0, [rayWall], 0.6), null);
  const overlap = {a: g.step(O, 0, 0.7), b: g.step(O, 0, -0.3)};
  near(g.wallRay(O, 0, [overlap]).u, 0.7);
  near(g.wallRay(O, 0, [overlap]).distance, 0);
  const point = {a: g.step(O, 0, 0.2), b: g.step(O, 0, 0.2)};
  near(g.wallRay(O, 0, [rayWall, point]).distance, 0.2);
  assert.equal(g.wallRay(O, 0, [{...rayWall, open: true}, {...point, solid: false}]), null);
});

test('cylinder hit uses true product distance, caps, height offset and range', () => {
  const c = cylinder({bottom: 2.1, top: 3.1});
  const scene = {...level([], [c]), floor: 2, ceiling: 3.55};
  const player = pose({pitch: 0.19});
  const hit = g.ray(player, scene);
  near(hit.distance, 0.85 / Math.cos(player.pitch));
  near(hit.z, 2.62 + Math.sin(player.pitch) * hit.distance);
  near(g.distance(hit.point, c.p), c.radius);
  assert.equal(g.ray(player, scene, hit.distance - 1e-4), null);
  assert.equal(g.ray(player, scene, hit.distance).entity, c);
  const top = cylinder({radius: 0.30, top: 0.35});
  const down = pose({pitch: -Math.atan(0.3)});
  const cap = g.ray(down, level([], [top]));
  near(cap.z, 0.35);
  near(g.distance(O, cap.point), 0.9);
  near(cap.distance, Math.hypot(0.9, 0.27));
  const upright = g.sight(pose({pitch: PI / 2}), scene);
  assert.equal(upright.kind, 'ceiling');
  near(upright.distance, 0.93);
  samePoint(upright.point, O);
  const floor = g.sight(pose({pitch: -PI / 2}), scene);
  assert.equal(floor.kind, 'floor');
  near(floor.distance, 0.62);
  const foot = cylinder({p: O, top: 0.12});
  near(g.sight(pose({pitch: -PI / 2}), level([], [foot])).distance, 0.50);
  assert.equal(g.sight(pose(), level()), null);
});

test('wall height uses geodesic arclength, including collinear vertical clipping', () => {
  const c = cylinder({p: {x: 0.6, y: 0}, bottom: 2.35, top: 2.9});
  const strip = {...rayWall, bottom: 1.60, top: 1.64};
  const scene = {...level([strip], [c]), ceiling: 3};
  const p = pose({pitch: Math.atan2(2, Math.log(4))});
  const hit = g.sight(p, scene);
  assert.equal(hit.kind, 'wall');
  near(hit.z, 1.62);
  near(hit.distance, Math.hypot(Math.log(2), 1));
  assert.equal(g.ray(p, scene), null);
  strip.bottom += 0.1; strip.top += 0.1;
  assert.equal(g.ray(p, scene, 3).entity.id, 'c');
  const overlap = {id: 'track', a: g.step(O, 0, 0.1), b: g.step(O, 0, 0.8),
    bottom: 0.94, top: 1.48};
  const entry = g.sight(pose({pitch: PI / 4}), level([overlap]));
  assert.equal(entry.id, 'track');
  near(entry.z, 0.94);
  near(entry.distance, 0.32 * Math.SQRT2);
});

test('ray occlusion, nonsolid devices, hidden props and eye-inside exit convention', () => {
  const target = cylinder({solid: false});
  const prop = cylinder({id: 'case', p: g.step(O, 0, 0.4), solid: true, interactive: false});
  const scene = level([], [target, prop]);
  assert.equal(g.ray(pose(), scene), null);
  assert.equal(g.sight(pose(), scene).id, 'case');
  prop.solid = false;
  assert.equal(g.ray(pose(), scene).entity, target);
  assert.equal(g.sight(pose(), scene).id, 'case');
  prop.hidden = true;
  assert.equal(g.sight(pose(), scene).id, 'c');
  target.hidden = true;
  assert.equal(g.ray(pose(), scene), null);
  target.hidden = false;
  target.p = O;
  near(g.ray(pose(), scene).distance, 0);
  near(g.sight(pose(), scene).distance, target.radius);
  assert.ok(g.canStand(O, scene));
  target.solid = true;
  assert.ok(!g.canStand(O, scene));
  target.p = g.step(O, 0, Math.log(2) + target.radius);
  scene.walls.push(rayWall);
  assert.equal(g.ray(pose(), scene), null);
  assert.equal(g.sight(pose(), scene).kind, 'wall');
});

test('input axes are normalized, transport carries yaw, reference arrow and absolute velocity', () => {
  const p = pose({p: {x: -0.4, y: 0.1}, yaw: 0.88, heading: -0.37, pitch: 0.45, bag: 'lab'});
  const controls = {forward: 1, right: 1, run: true};
  const t = 0.8, scalar = 1.95 * (1 - Math.exp(-13 * t));
  const s = 1.95 * t - scalar / 13;
  const heading = p.yaw - PI / 4;
  const expected = g.step(p.p, heading, s);
  const q = next(p, controls, level(), t * 90);
  samePoint(q.p, expected);
  near(Math.hypot(q.vx, q.vy), scalar);
  sameAngle(Math.atan2(q.vy, q.vx), g.transport(p.p, q.p, heading));
  sameAngle(q.yaw, g.transport(p.p, q.p, p.yaw));
  sameAngle(q.heading, g.transport(p.p, q.p, p.heading));
  near(q.pitch, p.pitch);
  assert.equal(q.bag, p.bag);
  const stop = next(q, {}, level(), 18);
  const vs = scalar * Math.exp(-19 * 0.2);
  near(Math.hypot(stop.vx, stop.vy), vs);
  near(g.distance(q.p, stop.p), (scalar - vs) / 19);
  const right = next(pose(), {right: 1}, level(), 90);
  near(right.p.x, 0);
  assert.ok(right.p.y < 0);
  near(g.distance(O, right.p), 1.1 * (1 - (1 - Math.exp(-13)) / 13));
});

test('swept player cannot tunnel through a thin wall, and dynamic changes are immediate', () => {
  const door = fence(0.5), scene = level([door], [cylinder()]);
  const hit = burst(scene);
  near(g.distance(O, hit.p), 0.5 - R, 3e-8);
  near(Math.hypot(hit.vx, hit.vy), 0);
  assert.ok(g.canStand(hit.p, scene));
  assert.equal(g.ray(pose(), scene), null);
  assert.equal(g.sight(pose(), scene).kind, 'wall');
  door.open = true;
  near(g.distance(O, burst(scene).p), 1);
  assert.equal(g.ray(pose(), scene).entity.id, 'c');
  const inDoor = yz(0.5, 0);
  assert.ok(g.canStand(inDoor, scene));
  door.open = false;
  assert.ok(!g.canStand(inDoor, scene));
  door.solid = false;
  near(g.distance(O, burst(scene).p), 1);
  door.solid = true;
  door.bottom = 0.72;
  near(g.distance(O, burst(scene).p), 1);
  assert.ok(!g.canStand(inDoor, scene, R, 0.73));
  door.bottom = 0.719;
  near(g.distance(O, burst(scene).p), 0.5 - R, 3e-8);
  const casework = cylinder({p: yz(0.45, 0), radius: 0.08, solid: true});
  near(g.distance(O, burst(level([], [casework])).p), 0.45 - R - 0.08, 3e-8);
  casework.hidden = true;
  near(g.distance(O, burst(level([], [casework])).p), 1);
});

test('oblique slide: independent root bisection, tangent speed and broken-path holonomy', () => {
  const d = Math.log(2), yaw = 0.35;
  const A = Math.sinh(d), B = Math.cosh(d) * Math.cos(yaw);
  let lo = 0, hi = 1;
  for (let j = 0; j < 54; j++) {
    const s = (lo + hi) / 2;
    if (A * Math.cosh(s) - B * Math.sinh(s) > Math.sinh(R)) lo = s; else hi = s;
  }
  const inward = (B * Math.cosh(hi) - A * Math.sinh(hi)) / Math.cosh(R);
  const tangent = Math.sqrt(1 - inward * inward);
  const impact = g.step(O, yaw, hi);
  const expected = g.step(impact, yaw + Math.asin(inward), (1 - hi) * tangent);
  const q = burst(level([rayWall]), O, yaw, 1, {heading: -0.37});
  samePoint(q.p, expected, 4e-8);
  near(Math.hypot(q.vx, q.vy), 90 * tangent, 4e-6);
  sameAngle(q.yaw, g.transport(impact, expected, yaw), 4e-8);
  sameAngle(q.heading, g.transport(impact, expected, -0.37), 4e-8);
  assert.ok(Math.abs(q.yaw - yaw) > 0.01);
  assert.ok(g.canStand(q.p, level([rayWall])));
});

test('two endpoint caps distinguish a narrow gap from an exactly tangent doorway', () => {
  for (const p of [O, polar(0.6, -0.1), polar(0.99, 0.17)]) {
    for (const yaw of [-2.7, -0.2, 0.1, 1.84]) {
      const middle = g.step(p, yaw, 0.5), up = g.transport(p, middle, yaw) + PI / 2;
      const jamb = x => g.step(middle, up, x);
      const door = r => level([{a: jamb(-0.8), b: jamb(-r)}, {a: jamb(0.8), b: jamb(r)}]);
      const tooSmall = door(R - 1e-8);
      assert.ok(!g.canStand(middle, tooSmall));
      const blocked = burst(tooSmall, p, yaw);
      assert.ok(g.distance(p, blocked.p) < 0.5);
      assert.ok(g.canStand(blocked.p, tooSmall));
      near(g.distance(p, burst(door(R), p, yaw).p), 1, 1e-10);
      near(g.distance(p, burst(door(R + 1e-8), p, yaw).p), 1, 1e-10);
    }
  }
});

test('two simultaneous contacts constrain a corner without drift or order bias', () => {
  const x = {a: O, b: {x: 0.7, y: 0}}, y = {a: O, b: {x: 0, y: 0.7}};
  const scene = level([x, y]), p = {x: 0.15, y: 0.15};
  const q = burst(scene, p, -3 * PI / 4);
  const reversed = burst(level([y, x]), p, -3 * PI / 4);
  samePoint(q.p, reversed.p);
  near(q.p.x, q.p.y);
  near(g.wallDistance(q.p, x.a, x.b), R, 3e-8);
  near(g.wallDistance(q.p, y.a, y.b), R, 3e-8);
  const idle = next(q, {forward: 1}, scene, 92);
  samePoint(idle.p, q.p, 3e-8);
  assert.ok(g.canStand(idle.p, scene));
  assert.ok(g.distance(O, next(idle, {forward: -1}, scene, 15).p) > g.distance(O, idle.p));
});

test('invalid starts: bounded recovery, trapped state fails closed, corrupt geometry is rejected', () => {
  const wall = fence(R - 0.006);
  const recovered = next(pose(), {}, level([wall]));
  assert.ok(recovered.p.x < 0);
  assert.ok(g.canStand(recovered.p, level([wall])));
  near(g.distance(O, recovered.p), 0.006, 3e-8);
  const narrow = level([fence(0.05), fence(-0.05)]);
  const trapped = next(pose({vx: 0.5}), {forward: 1}, narrow);
  samePoint(trapped.p, O); near(trapped.vx, 0);
  assert.equal(g.canStand(O, narrow), false);
  assert.equal(g.canStand(O, {ceiling: 0.71}), false);
  assert.equal(g.canStand({x: 1, y: 0}, level()), false);
  assert.equal(g.canStand(O, level([{a: O, b: {x: NaN, y: 1}}])), false);
  assert.throws(() => g.distance(O, {x: 1, y: 0}), {name: 'RangeError'});
  assert.throws(() => g.step(O, 0, Infinity), {name: 'TypeError'});
  assert.throws(() => g.lerp(O, O, -0.01), {name: 'RangeError'});
  assert.throws(() => g.wallRay(O, NaN, []), {name: 'TypeError'});
  assert.throws(() => g.ray(pose(), level(), -1), {name: 'RangeError'});
  assert.throws(() => g.sight(pose({pitch: 2}), level()), {name: 'RangeError'});
  assert.throws(() => next(pose(), {forward: NaN}), {name: 'TypeError'});
  assert.throws(() => g.move(pose(), {}, level(), -0.1), {name: 'RangeError'});
});

test('movement is pure, finite and clamps excess elapsed time', () => {
  const p = Object.freeze(pose({p: Object.freeze({x: 0.1, y: 0.05})}));
  const scene = Object.freeze(level(Object.freeze([Object.freeze(rayWall)]), Object.freeze([])));
  const input = Object.freeze({forward: 1});
  const q = g.move(p, input, scene, 0);
  assert.notEqual(q, p); assert.notEqual(q.p, p.p);
  samePoint(q.p, p.p);
  samePoint(g.move(p, input, scene, 20).p, g.move(p, input, scene, 0.25).p);
  samePoint(g.move(p, input, scene, 0.1).p, next(p, input, scene, 9).p);
  samePoint(g.move(p, {forward: 10}, scene, 0.1).p, next(p, input, scene, 9).p);
});

test('long walls at the recommended chart limit retain physical clearance', () => {
  const rng = sequence(3157124);
  for (let i = 0; i < 100; i++) {
    const a0 = rng() * 2 * PI, b0 = a0 + rng() * 2 * PI;
    const a = polar(0.995, a0), b = polar(0.995, b0);
    const foot = g.lerp(a, b, 0.5 + 0.49 * rng());
    const side = g.bearing(foot, b) + (rng() < 0.5 ? -1 : 1) * PI / 2;
    const p = g.step(foot, side, R);
    near(g.wallDistance(p, a, b), R, 2e-11);
    samePoint(g.closest(p, a, b), foot, 2e-11);
  }
});

test('real A geometry and builtin fallback agree, including a player transporting on that engine',
  {skip: !A}, () => {
    const real = Motion.create(A), rng = sequence(13);
    assert.equal(real.source, 'FP.geometry');
    assert.equal(real.bearing(O, O), 0);
    for (let i = 0; i < 72; i++) {
      const a = polar(0.99 * rng(), rng() * 2 * PI), b = polar(0.99 * rng(), rng() * 2 * PI);
      const h = rng() * 2 * PI - PI, s = rng() * 1.8 - 0.9;
      near(g.distance(a, b), real.distance(a, b));
      sameAngle(g.bearing(a, b), real.bearing(a, b));
      samePoint(g.step(a, h, s), real.step(a, h, s));
      sameAngle(g.transport(a, b, h), real.transport(a, b, h));
      samePoint(g.lerp(a, b, 0.6), real.lerp(a, b, 0.6));
      const p = pose({p: a, yaw: h});
      const input = {forward: s, right: 0.4};
      samePoint(g.move(p, input, level(), 0.12).p, real.move(p, input, level(), 0.12).p);
    }
  });

test('optional A segment, product ray and high-speed slide comparison',
  {skip: !A?.moveCircle || !A?.product?.rayWall}, () => {
    const rng = sequence(0x2D31);
    let contacts = 0;
    for (let i = 0; i < 120; i++) {
      const theta = rng() * 2 * PI, p = polar(rng() * 0.93, theta), yaw = rng() * 2 * PI - PI;
      const q = g.step(p, yaw, 0.2 + rng() * 0.6);
      const h = g.transport(p, q, yaw) + 0.04 + rng() * (PI - 0.08);
      const w = {id: 'test', a: g.step(q, h, -0.001 - rng() * 1.5),
        b: g.step(q, h, 0.001 + rng() * 1.5)};
      near(g.wallDistance(p, w.a, w.b), A.distanceToSegment(p, w.a, w.b));
      samePoint(g.closest(p, w.a, w.b), A.closestOnSegment(p, w.a, w.b).point);
      near(g.wallRay(p, yaw, [w]).distance, A.raySegment(p, yaw, w.a, w.b).distance);
      const pitch = 0.27 * Math.sin(i);
      const v = {...polar(Math.cos(pitch), yaw), z: Math.sin(pitch)};
      const aHit = A.product.rayWall({...p, z: 0.62}, v, {...w, minZ: 0, maxZ: 1.55});
      const hit = g.sight(pose({p, yaw, pitch}), level([w]));
      near(hit.distance, aHit.distance); near(hit.z, aHit.point.z);
      if (!g.canStand(p, level([w]))) continue;
      const s = rng() * 0.6 + 0.4;
      const slide = A.moveCircle(p, yaw, s, R, [w], {tolerance: 1e-9});
      const player = burst(level([w]), p, yaw, s);
      if (slide.contacts.length) contacts++;
      samePoint(player.p, slide.point, 4e-7);
      sameAngle(player.yaw, slide.heading, 2e-7);
      assert.ok(g.canStand(player.p, level([w])));
    }
    assert.ok(contacts > 64);
  });

// Geometry of room r7. The boundary joins Fermi endpoints by geodesic
// segments. It is NOT the pair of hypercycles t=±1.
const charts = {};
if (fs.existsSync(path.resolve(__dirname, '../src/charts.js'))) {
  vm.runInNewContext(read('../src/charts.js'), charts, {filename: 'charts.js'});
}
const C = charts.FP?.game?.Charts;
function fermi(s, t) {
  const f = 1 / (1 + Math.cosh(s) * Math.cosh(t));
  return {x: f * Math.sinh(s) * Math.cosh(t), y: f * Math.sinh(t)};
}
function ring(entities = []) {
  const walls = [-1, 1].map(t => ({id: 'side' + t, a: fermi(-1, t), b: fermi(1, t)}));
  return C.cover({walls, entities, lights: [], floor: 0, ceiling: 0.56,
    quotient: {axis: 'x', period: 2, type: 'cyclic-translation'}});
}
function walker(p, target) {
  const yaw = g.bearing(p, target);
  return pose({p, yaw, radius: 0.032, eye: 0.21, heading: 0.37,
    vx: 1.1 * Math.cos(yaw), vy: 1.1 * Math.sin(yaw)});
}
test('r7: analytic seam clearance, remote copies and a moving blocker across the cut',
  {skip: !C}, () => {
    const scene = ring();
    const a = Math.tanh(1) / Math.cosh(1);
    const tMax = 1 - Math.asinh(Math.sinh(0.032) * Math.cosh(1) * Math.sqrt(1 - a * a));
    const points = scene.walls.flatMap(w => [w.a, w.b]);
    near(Math.max(...points.map(p => Math.hypot(p.x, p.y))), 0.9913050850988492);
    for (const sign of [-1, 1]) {
      for (const seam of [-1, 1]) {
        assert.ok(g.canStand(fermi(seam, sign * (tMax - 1e-7)), scene, 0.032, 0.31));
        assert.ok(!g.canStand(fermi(seam, sign * (tMax + 1e-7)), scene, 0.032, 0.31));
      }
      for (const sheet of [-2, -1, 0, 1, 2]) {
        const w = scene.walls.find(o => (o.sheet ?? 0) === sheet && (o.baseId || o.id) === 'side' + sign);
        const eye = fermi(2 * sheet + 0.3, 0.12 * sign);
        const foot = g.closest(eye, w.a, w.b);
        const d = g.wallDistance(eye, w.a, w.b);
        near(g.distance(eye, foot), d);
        near(g.wallRay(eye, g.bearing(eye, foot), [w]).distance, d);
        const central = scene.walls.find(o => o.id === 'side' + sign);
        near(g.wallDistance(fermi(0.3, 0.12 * sign), central.a, central.b), d);
      }
    }
    const nearby = cylinder({p: fermi(-0.985, 0.1), radius: 0.035, solid: true, top: 0.25});
    const start = fermi(0.986, 0.1);
    assert.ok(g.canStand(start, scene, 0.032, 0.31));
    assert.ok(!g.canStand(start, ring([nearby]), 0.032, 0.31));
    assert.ok(g.canStand(start, ring([{...nearby, hidden: true}]), 0.032, 0.31));
  });

test('r7: integrated seam fold commutes with swept contact, wall sliding and cylinder stop',
  {skip: !C}, () => {
    for (const sign of [-1, 1]) for (const mode of ['north', 'south', 'stop']) {
      const t = mode === 'north' ? 1 : -1;
      const start = mode === 'stop' ? fermi(sign * 0.95, 0.15) : fermi(sign * 0.96, t * 0.85);
      const target = mode === 'stop' ? fermi(sign * 1.1, 0.15) : fermi(sign * 1.18, t * 0.90);
      const scene = ring(mode === 'stop' ? [cylinder({
        p: fermi(-sign * 0.90, 0.15), radius: 0.035, solid: true, top: 0.26
      })] : []);
      let unfolded = walker(start, target), folded = unfolded, winding = 0;
      for (let i = 0; i < 22; i++) {
        unfolded = next(unfolded, {forward: 1}, scene);
        const raw = next(folded, {forward: 1}, scene);
        const crossing = C.fold(g, folded, raw, 2);
        if (crossing) winding += crossing.winding;
        folded = crossing?.player ?? raw;
        assert.ok(g.canStand(folded.p, scene, 0.032, 0.31));
        const check = C.shiftPlayer(folded, 2 * winding);
        samePoint(check.p, unfolded.p);
        sameAngle(check.yaw, unfolded.yaw); sameAngle(check.heading, unfolded.heading);
        near(check.vx, unfolded.vx); near(check.vy, unfolded.vy);
      }
      assert.equal(winding, sign);
      if (mode === 'stop') {
        near(g.distance(unfolded.p, target), 0.067, 3e-8);
        near(Math.hypot(folded.vx, folded.vy), 0);
      } else {
        near(Math.min(...scene.walls.map(w => g.wallDistance(folded.p, w.a, w.b))), 0.032, 3e-6);
        assert.ok(Math.hypot(folded.vx, folded.vy) > 0.1);
      }
    }
  });

test('r7: finite-range first surface is invariant across the lift, with pitched and axial rays',
  {skip: !C}, () => {
    const scene = ring([cylinder({id: 'stamp', p: fermi(-0.84, 0.04), radius: 0.031, top: 0.26})]);
    let walls = 0, devices = 0;
    for (const yaw of [-3.11, -2.43, -0.4, -0.03, 0, 0.05, 0.14, 0.4, 1.8, 2.88]) {
      for (const pitch of [-0.32, 0, 0.15]) {
        const one = pose({p: fermi(0.999, 0.04), yaw, pitch, eye: 0.21, radius: 0.032});
        const two = C.shiftPlayer(one, -2);
        const a = g.sight(one, scene, 3.8), b = g.sight(two, scene, 3.8);
        assert.equal(a?.kind, b?.kind);
        if (!a) continue;
        if (a.kind === 'wall') walls++;
        if (a.kind === 'entity') devices++;
        near(a.z, b.z); near(a.distance, b.distance);
        samePoint(C.shift(a.point, -2), b.point);
      }
    }
    assert.ok(walls > 1 && devices > 1);
  });

test('r7: exact closed axis survives reverse laps, nearby geodesics still diverge', {skip: !C}, () => {
  const scene = ring();
  for (const api of A ? [g, Motion.create(A)] : [g]) for (const sign of [-1, 1]) {
    let p = pose({yaw: sign > 0 ? 0 : -PI, pitch: 0, vx: sign * 180,
      vy: 0, eye: 0.21, radius: 0.032, heading: 0.73});
    for (let i = 0; i < 24; i++) {
      // One analytical 2-unit step per lap to isolate numerical transport.
      const moved = api.move(p, {forward: 1, walkSpeed: 180}, scene, 1/90);
      const crossing = C.fold(api, p, moved, 2);
      assert.equal(crossing.winding, sign);
      p = crossing.player;
      samePoint(p.p, O);
      sameAngle(p.heading, 0.73);
    }
  }
  const offset = 1e-8;
  const q = g.step(O, PI - offset, 4);
  near(g.hyperboloid(q).y, Math.sinh(4) * Math.sin(PI - offset));
  assert.ok(q.y > 0);
});

test('prepared routes check the full body at both endpoints, handle zero length and snapshot obstacles', () => {
  const w = fence(0.5), c = cylinder({p: yz(-0.42, 0), radius: 0.085, solid: true});
  const scene = level([w], [c]);
  const pass = g.preparePassage(scene);
  const movingPoint = yz(0.1, 0);
  assert.ok(pass(O, O) && pass(O, movingPoint));
  Object.assign(movingPoint, yz(0.5, 0));
  assert.ok(!pass(O, movingPoint) && !pass(movingPoint, O) && !pass(movingPoint, movingPoint));
  assert.ok(!pass(null, O) && !pass(O, {x: 1, y: 0}) && !pass({x: NaN, y: 0}, O));
  assert.ok(pass(O, yz(0.5 - R, 0)) && pass(yz(0.5 - R, 0), O));
  assert.ok(!pass(O, yz(0.51 - R, 0)));
  assert.ok(pass(O, yz(-0.42 + R + 0.085, 0)));
  assert.ok(!pass(O, yz(1, 0)) && !pass(O, yz(-1, 0)));
  const door = g.preparePassage({...scene, ceiling: 1.0}, R, 1.2);
  assert.ok(!door(O, O));
  Object.assign(w.a, {x: 0.3, y: 0.5}); Object.assign(w.b, {x: 0.32, y: 0.51});
  Object.assign(c.p, {x: -0.3, y: -0.5});
  assert.ok(!pass(O, yz(1, 0)) && !pass(O, yz(-1, 0)));
  const after = g.preparePassage(scene);
  assert.ok(after(O, yz(1, 0)) && after(O, yz(-1, 0)));
});

test('prepared routes: narrow doors, overhead beams, padding and adjacent quotient copies', () => {
  const door = level([fence(0.58, -1, -0.098), fence(0.58, 0.098, 1)]);
  const b = yz(1, 0);
  assert.ok(g.preparePassage(door)(O, b));
  assert.ok(g.preparePassage(door, 0.098)(O, b));
  assert.ok(!g.preparePassage(door, 0.099)(O, b));
  const beam = level([{...fence(0.3), bottom: 0.35}]);
  assert.ok(g.preparePassage(beam, 0.032, 0.31)(O, b));
  assert.ok(!g.preparePassage(beam, 0.032, 0.36)(O, b));
  if (C) {
    const a = fermi(0.88, 0.1), z = fermi(1.18, 0.1);
    const e = cylinder({p: fermi(-0.97, 0.1), radius: 0.037, solid: true});
    assert.ok(!g.preparePassage(ring([e]), 0.036, 0.31)(a, z));
    assert.ok(g.preparePassage(ring(), 0.036, 0.31)(a, z));
    const portal = g.preparePassage(ring(), 0.036, 0.31);
    assert.ok(portal(a, z) && portal(C.shift(a, -2), C.shift(z, -2)));
  }
});

test('prepared routes: tangent on a wall, jamb or column and 1e-8 clearance changes over a long chord', () => {
  for (const s of [-5, 0, 5]) for (const r of [0.032, R]) for (const gap of [-1e-8, 0, 1e-8]) {
    const p = fermi(s, r + gap);
    const h = -2 * Math.atan2(Math.tanh(s / 2) * Math.tanh((r + gap) / 2), 1);
    const along = {a: g.step(p, h, -0.5), b: g.step(p, h, 0.5)};
    const outside = {a: p, b: g.step(p, h + PI / 2, 0.32)};
    const c = cylinder({p: fermi(s, r + gap + 0.07), solid: true, radius: 0.07});
    const left = {x: -0.995, y: 0}, right = {x: 0.995, y: 0};
    for (const scene of [level([along]), level([outside]), level([], [c])]) {
      const pass = g.preparePassage(scene, r);
      assert.equal(pass(left, right), gap >= 0);
      assert.equal(pass(right, left), gap >= 0);
    }
  }
  const axis = {a: fermi(-1, 0), b: fermi(1, 0)}, pass = g.preparePassage(level([axis]));
  const b = fermi(0, R), a = g.step(b, 1e-5, 3);
  assert.ok(pass(a, b) && pass(b, a)); // shallow touch exactly at an endpoint
  assert.ok(!pass(fermi(-0.4, R), fermi(0.4, R))); // the joining arc bows into the wall tube
});

test('prepared routes: symmetric sweep agrees with minimizing segment clearance along random chords', () => {
  const rng = sequence(87222);
  const point = () => polar(0.995 * Math.sqrt(rng()), 2 * PI * rng());
  let free = 0, blocked = 0;
  for (let i = 0; i < 54; i++) {
    const a = point(), b = point(), w = {a: point(), b: point()}, r = 0.01 + 0.23 * rng();
    const pass = g.preparePassage(level([w]), r);
    const clearance = t => g.wallDistance(g.lerp(a, b, t), w.a, w.b);
    let lo = 0, hi = 1;
    for (let j = 0; j < 54; j++) {
      const x = (2 * lo + hi) / 3, y = (lo + 2 * hi) / 3;
      if (clearance(x) <= clearance(y)) hi = y; else lo = x;
    }
    const expected = Math.min(clearance(lo), clearance(hi), clearance(0), clearance(1)) >= r;
    if (expected) free++; else blocked++;
    assert.equal(pass(a, b), expected);
    assert.equal(pass(b, a), expected);
  }
  assert.ok(free > 10 && blocked > 10);
});
