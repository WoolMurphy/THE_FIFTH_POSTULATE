'use strict';
// Independent audit of the horizontal pulse. Node only. No audio playback.
// Production uses a Lorentz reflection. This oracle instead finds the unique
// stationary point of a strictly convex sum of distances along each segment.
const assert = require('node:assert/strict');
const test = require('node:test');
const {game} = require('./harness.cjs');
const {main, sides, record} = require('./journey.cjs');
const {Charts, Acoustics} = game, {world} = globalThis.FP;
const {survey: m, navigation: nav, config: cfg} = world;
const g = game.Motion.create(), builtin = game.Motion.create(null);
const {PI, abs, cos, sin, cosh, sinh} = Math;
const F = m.fermi, O = F(0, 0), period = cfg.period, eye = cfg.eye;
const close = (a, b, eps = 1e-10) => assert.ok(Number.isFinite(a) && abs(a - b) <= eps,
  'expected ' + a + ' ≈ ' + b + ' ± ' + eps);
const key = echo => [echo.kind, echo.winding, echo.wallId].join('/');
const sample = (scene, p, yaw = 0, max = 3.8, geometry = g) =>
  Acoustics.trace(geometry, scene, {p, yaw, eye}, max);
const room = (walls = []) => ({id: 'room', walls, lights: [], entities: [], floor: 0, ceiling: .52, far: 3.8});
function cylinder(walls = [], copies = 2) {
  return Charts.cover({...room(walls), quotient: {type: 'cyclic-translation', axis: 'x', period}}, copies);
}
function actualScene() {
  const run = world.create();
  for (let i = 0; i < 7; i++) for (const [id, ...cmds] of [...main[i], ['next', 'enter']]) {
    assert.ok(run.guide(id).ok);
    for (const cmd of cmds) assert.ok(run.use(id, cmd).ok);
  }
  assert.equal(run.scene().id, 'r7');
  return game.WorldAdapter.create(g).scene(run.save());
}

// Build real, replayable C arrivals without importing D's walking tests.
// The cylinder has a separate denser grid below and its own original fixture.
function ordinaryScenes() {
  const run = world.create(), adapter = game.WorldAdapter.create(g), scenes = new Map();
  function capture() {
    const r = run.scene();
    if (!r.quotient && !scenes.has(r.id)) scenes.set(r.id, adapter.scene(run.save()));
  }
  capture();
  for (let i = 0; i < 8; i++) {
    const visit = i === 4 ? [['hatch'], ['record'], ['drive'], ['return'], ['return']] : record;
    for (const [id, ...steps] of [...main[i], ...sides[i], ...visit, ...(i < 7 ? [['next']] : [])]) {
      const object = nav.getObject(run.scene(), id);
      assert.ok(run.guide(id).ok);
      if (steps[0] === 'walk') continue;
      const verb = object.kind === 'seam' ? 'cross' : object.kind === 'door' ? 'enter' : 'read';
      for (const cmd of steps.length ? steps : [verb]) assert.ok(run.use(id, cmd).ok);
      capture();
    }
  }
  assert.deepEqual([...scenes.keys()].sort(), Object.values(world.rooms).filter(r => !r.quotient).map(r => r.id).sort());
  return scenes;
}

// Local Klein incidence with the source moved to the center. The distance
// along a radial ray is atanh(|K|). This is independent of Motion.wallRay.
function visible(o, p, walls, skip) {
  const length = m.distance(o, p);
  const end = m.klein(m.local(o, p)), f = Math.hypot(end.x, end.y);
  const cross = (u, v) => u.x * v.y - u.y * v.x;
  for (const wall of walls) {
    if (wall === skip) continue;
    const u = m.klein(m.local(o, wall.a)), v = m.klein(m.local(o, wall.b));
    const du = cross(end, u), dv = cross(end, v), den = dv - du;
    if (abs(den) < 1e-13 * f) {
      if (Math.max(abs(du), abs(dv)) > 1e-13 * f) continue;
      const s = x => Math.atanh(Math.max(-1, Math.min(1, (end.x * x.x + end.y * x.y) / f)));
      if (Math.min(s(u), s(v)) < length - 1e-8 && Math.max(s(u), s(v)) >= 0) return false;
      continue;
    }
    const alpha = -du / den;
    if (alpha < -1e-10 || alpha > 1 + 1e-10) continue;
    const at = cross(u, v) / den;
    if (at >= 0 && at <= 1 && Math.atanh(at * f) < length - 1e-8) return false;
  }
  return true;
}
function minimum(o, p, wall) {
  const {a, b} = wall, theta = m.bearing(a, b), length = m.distance(a, b);
  if (sin(m.bearing(a, o) - theta) * sin(m.bearing(a, p) - theta) <= 0) return null;
  const at = t => m.advance(a, theta, t);
  // First variation of length along the oriented support at x(t).
  const derivative = t => {
    const x = at(t), forward = theta + m.transport(a, x);
    return -cos(m.bearing(x, o) - forward) - cos(m.bearing(x, p) - forward);
  };
  if (derivative(0) >= -1e-11 || derivative(length) <= 1e-11) return null;
  let lo = 0, hi = length;
  for (let i = 0; i < 51; i++) {
    const mid = (lo + hi) / 2;
    if (derivative(mid) < 0) lo = mid;
    else hi = mid;
  }
  // The reference set avoids endpoints. Corner tests below use exact
  // constructions instead of trusting a near-zero numerical derivative.
  if (lo < 1e-8 || length - hi < 1e-8) return null;
  return at((lo + hi) / 2);
}
function reference(scene, p, range) {
  const walls = scene.walls.filter(w => !w.open && w.solid !== false &&
    eye > (w.bottom ?? scene.floor) + 1e-8 && eye < (w.top ?? scene.ceiling) - 1e-8);
  const out = [];
  for (const k of scene.quotient ? [-1, 0, 1] : [0]) {
    const image = k ? m.shift(p, k * period) : p, dist = m.distance(p, image);
    if (dist > range + 1e-8) continue;
    if (k && visible(p, image, walls)) {
      out.push({kind: 'loop', winding: k, wallId: null, image, length: dist, bounce: null});
    }
    for (const w of walls) {
      const x = minimum(p, image, w);
      if (!x) continue;
      const length = m.distance(p, x) + m.distance(x, image);
      if (length > range + 1e-8 || !visible(p, x, walls, w) || !visible(image, x, walls, w)) continue;
      out.push({kind: 'wall', winding: k, wallId: w.id, image, length, bounce: x});
    }
  }
  return out;
}
function reciprocity(probe, tolerance = 2e-9) {
  const paths = probe.returns;
  for (const e of paths.filter(e => e.winding !== 0)) {
    const da = -e.winding * period;
    const image = m.shift(probe.origin, da);
    const hit = e.bounce && m.shift(e.bounce, da);
    const reverse = paths.filter(f => {
      if (f.kind !== e.kind || f.winding !== -e.winding) return false;
      return (!hit || m.distance(hit, f.bounce) < tolerance) && m.distance(image, f.image) < tolerance;
    });
    assert.equal(reverse.length, 1, 'reverse path missing or duplicated for ' + key(e));
    const f = reverse[0];
    close(e.length, f.length, tolerance);
    close(e.amplitude, f.amplitude, tolerance);
    const heading = m.bearing(e.image, e.bounce || probe.origin);
    const direction = m.shiftPose(e.image, heading, da).yaw;
    close(m.wrap(direction - f.angle), 0, tolerance);
  }
}

test('four unobstructed listening positions in each of 39 ordinary cells match the path oracle', t => {
  const scenes = ordinaryScenes();
  const stats = {cells: 0, positions: 0, paths: 0, relayPaths: 0, lengthError: 0, bounceError: 0};
  assert.equal(scenes.size, 17);
  for (const [id, scene] of scenes) {
    const floor = world.rooms[id];
    assert.ok(!scene.quotient);
    for (const cell of floor.cells) {
      stats.cells++;
      for (let k = 0; k < 4; k++) {
        const yaw = .617 + k * PI / 2, p = m.advance(cell.center, yaw, .19);
        const where = [id, cell.id, k].join('/');
        assert.ok(nav.legalPose(floor, p, cell.id), where);
        assert.ok(g.canStand(p, scene, cfg.bodyRadius, eye + .1), where);
        const probe = sample(scene, p, yaw, 6);
        const truth = reference(scene, p, probe.range);
        assert.ok(truth.length > 0, where);
        assert.deepEqual(probe.returns.map(key).sort(), truth.map(key).sort(), where);
        const alt = sample(scene, p, yaw, 6, builtin);
        assert.deepEqual(alt.returns.map(key).sort(), truth.map(key).sort(), where);
        for (const path of truth) {
          assert.equal(path.winding, 0);
          assert.equal(path.kind, 'wall');
          for (const traces of [probe, alt]) {
            const e = traces.returns.find(f => key(f) === key(path));
            const error = m.distance(path.bounce, e.bounce);
            stats.lengthError = Math.max(stats.lengthError, abs(path.length - e.length));
            stats.bounceError = Math.max(stats.bounceError, error);
            assert.ok(error < 1e-9, where);
            close(e.length, path.length, 1e-9);
            close(e.delay, path.length / Acoustics.pace, 1e-10);
            close(e.pan, sin(yaw - m.bearing(p, path.bounce)), 1e-9);
          }
        }
        stats.positions++;
        stats.paths += truth.length;
        if (id === 'relay') stats.relayPaths += truth.length;
      }
    }
  }
  assert.equal(stats.cells, 39);
  assert.equal(stats.positions, 156);
  assert.equal(stats.paths, 1048);
  assert.equal(stats.relayPaths, 224);
  t.diagnostic(JSON.stringify(stats));
});

test('transfer plates return the same normal ray as solid walls while every aisle passes it', () => {
  const scenes = ordinaryScenes();
  scenes.set('r7', actualScene());
  let solid = 0, open = 0;
  assert.equal(scenes.size, 18);
  for (const [id, scene] of scenes) {
    const floor = world.rooms[id], pass = g.preparePassage(scene, cfg.bodyRadius, eye + .1);
    for (const port of floor.portals.filter(d => d.kind !== 'identification')) {
      const plate = port.kind === 'transfer';
      assert.ok(plate || port.kind === 'aisle');
      // Offset in true arclength from the door center to avoid symmetry.
      const x = m.along(port.a, port.b, .371), tangent = m.bearing(x, port.b);
      const depth = plate ? .31 : .11;
      for (const side of plate ? [1] : [1, -1]) {
        const p = m.advance(x, tangent + side * PI / 2, depth), yaw = m.bearing(p, x);
        const cell = side > 0 ? port.cell : port.other;
        const reason = [id, port.id, cell].join('/');
        assert.ok(nav.legalPose(floor, p, cell), reason);
        assert.ok(g.canStand(p, scene, cfg.bodyRadius, eye + .1), reason);
        const probe = sample(scene, p, yaw, 6);
        const echoes = probe.returns.filter(e => e.bounce && m.distance(e.bounce, x) < 1e-8);
        const ray = g.wallRay(p, yaw, scene.walls, 2 * depth);
        if (plate) {
          assert.equal(ray?.wall.portal, port.id, reason);
          close(ray.distance, depth);
          assert.equal(echoes.length, 1, reason);
          const e = echoes[0];
          assert.equal(e.wallId, ray.wall.id);
          assert.equal(e.winding, 0);
          close(e.length, 2 * depth);
          close(e.delay, 2 * depth / Acoustics.pace);
          close(e.pan, 0);
          assert.equal(pass(p, x), false);
          solid++;
        } else {
          const q = m.advance(x, tangent - side * PI / 2, depth);
          assert.ok(nav.legalPose(floor, q, side > 0 ? port.other : port.cell));
          assert.equal(echoes.length, 0, reason);
          assert.ok(!ray, reason);
          assert.ok(pass(p, q), reason);
          open++;
        }
      }
    }
  }
  assert.equal(solid, 34);
  assert.equal(open, 62);
});

test('real r7 paths against independent first-variation bisection and local chord occlusion', t => {
  const scene = actualScene();
  const stats = {positions: 0, paths: 0, lengthError: 0, bounceError: 0};
  for (const s of [-1, -.999, -.9, -.76, -.42, .001, .51, .73, .88, .999, 1]) {
    for (const t of [-.54, -.36, -.1, 0, .073, .26, .412, .54]) {
      const p = F(s, t);
      if (!nav.legalPose(world.rooms.r7, p, 'band') || !g.canStand(p, scene, cfg.bodyRadius, eye + .1)) continue;
      const probe = sample(scene, p, .7);
      const truth = reference(scene, p, probe.range);
      assert.deepEqual(probe.returns.map(key).sort(), truth.map(key).sort());
      const alt = sample(scene, p, .7, 3.8, builtin);
      assert.deepEqual(alt.returns.map(key).sort(), truth.map(key).sort());
      for (const path of truth) {
        const e = probe.returns.find(f => key(f) === key(path));
        stats.lengthError = Math.max(stats.lengthError, abs(path.length - e.length));
        close(e.length, path.length, 1e-9);
        close(e.delay, path.length / Acoustics.pace, 1e-10);
        close(e.pan, sin(.7 - m.bearing(p, path.bounce || path.image)), 1e-9);
        if (path.bounce) {
          const error = m.distance(path.bounce, e.bounce);
          stats.bounceError = Math.max(stats.bounceError, error);
          assert.ok(error < 1e-9);
        }
      }
      reciprocity(probe);
      stats.positions++;
      stats.paths += truth.length;
    }
  }
  assert.ok(stats.positions >= 70 && stats.paths >= 600);
  assert.equal(stats.positions, 79);
  assert.equal(stats.paths, 1268);
  t.diagnostic(JSON.stringify(stats));
});

// Geodesic through F(s,t), tangent to increasing longitude. Hyperboloid
// construction avoids evaluating sin(pi) in the exactly collinear case.
function horizontal(s, t, l) {
  const a = cosh(l) * cosh(t), b = sinh(l), d = 1 + a * cosh(s) + b * sinh(s);
  return {x: (a * sinh(s) + b * cosh(s)) / d, y: cosh(l) * sinh(t) / d};
}
function plate(s, t, u = .2, v = .2) {
  return {id: 'plate', a: horizontal(s, t, -u), b: horizontal(s, t, v)};
}
test('physical endpoint threshold keeps both or neither of a pair after a large coordinate change', () => {
  for (const du of [2e-9, 4e-9, 9.9e-9, 1.01e-8, 2e-8, .12]) {
    const p = F(-.5, 0), wall = plate(.5, .4, du, .4);
    for (const oriented of [wall, {...wall, a: wall.b, b: wall.a}]) {
      const probe = sample(cylinder([oriented]), p);
      const paths = probe.returns.filter(e => e.winding && e.bounce);
      assert.equal(paths.length, du > 1e-8 ? 2 : 0, 'physical distance to tip ' + du);
      reciprocity(probe);
      for (const e of paths) close(m.distance(e.bounce, F(e.winding > 0 ? .5 : -1.5, .4)), 0);
    }
  }
});
test('collinear plate occludes loops, shallow returns respect the normal component cutoff', () => {
  const p = F(-.5, 0);
  assert.deepEqual(sample(cylinder([plate(.5, 0)]), p).returns, []);
  for (const t of [2e-11, 1e-10, 1e-9, 1e-8, 1e-7, 1e-6, .04]) {
    const probe = sample(cylinder([plate(.5, t)]), p);
    const paths = probe.returns.filter(e => e.winding && e.bounce);
    // The exact Lorentz normal magnitude of each endpoint is sinh(t)cosh(1).
    assert.equal(paths.length, abs(sinh(t) * cosh(1)) > 1e-8 ? 2 : 0);
    assert.equal(probe.returns.filter(e => !e.bounce).length, 2);
    reciprocity(probe, 3e-8);
    for (const e of paths) {
      close(e.length, 2 * Math.acosh(cosh(t) * cosh(1)));
      close(m.distance(e.bounce, F(e.winding > 0 ? .5 : -1.5, t)), 0, 3e-8);
    }
  }
});

test('a smooth artificial split yields one return, a tip, actual corner or T junction yields none', () => {
  const x = F(.5, 0), wall = {id: 'main', a: F(.5, -.4), b: F(.5, .4)};
  const bottom = {...wall, b: x}, top = {...wall, id: 'split', a: x};
  const tee = {id: 'joint', a: x, b: g.step(x, PI / 4, .3)};
  for (const walls of [[wall], [bottom, top], [top, bottom], [wall, {...tee, open: true}]]) {
    const probe = sample(room(walls), O);
    assert.equal(probe.returns.length, 1);
    close(probe.returns[0].length, 1);
    close(g.distance(probe.returns[0].bounce, x), 0);
  }
  for (const walls of [[bottom], [top], [bottom, tee], [wall, tee], [tee, wall]]) {
    assert.deepEqual(sample(room(walls), O).returns, []);
  }
});

test('a reflection in sheet +2 proves why the extra two charts matter', () => {
  const p = F(.96, .1), image = F(2.96, .1), hit = F(3.2, .55);
  const a = g.bearing(hit, p), b = g.bearing(hit, image);
  const tangent = a + .5 * g.wrap(b - a) + PI / 2;
  const panel = {id: 'test', a: m.shift(g.step(hit, tangent, .08), -4),
    b: m.shift(g.step(hit, tangent + PI, .08), -4)};
  const length = m.distance(p, hit) + m.distance(hit, image);
  close(length, 2.8982310677464227);
  const three = cylinder([panel], 1), five = cylinder([panel], 2), seven = cylinder([panel], 3);
  // Truncating to three charts drops the physical point at s = 3.2.
  assert.equal(three.walls.some(w => m.segmentDistance(w.a, w.b, hit) < 1e-9), false);
  for (const scene of [five, seven]) {
    const probe = sample(scene, p);
    const echoes = probe.returns.filter(e => e.winding && e.bounce);
    assert.equal(echoes.length, 2);
    for (const e of echoes) {
      close(length, e.length);
      close(g.distance(e.bounce, e.winding === 1 ? hit : m.shift(hit, -2)), 0);
      assert.equal(e.wallId, e.winding === 1 ? '@2/test' : '@1/test');
    }
    reciprocity(probe);
  }
});

test('the canonical half-open cylinder is idempotent at both edges including a formerly unstable point', () => {
  for (const t of [-1, -.72, -.6, -.2, 0, .2, .6, .72, 1]) for (const sign of [-1, 1]) {
    const p = F(sign, t), reduced = Charts.canonical(p, period);
    close(Charts.longitude(reduced), -1);
    close(m.distance(reduced, Charts.canonical(reduced, period)), 0);
    close(Charts.distance(g, p, reduced, period), 0);
    for (const off of [-1e-9, 1e-9]) {
      const shifted = Charts.canonical(F(sign + off, t), period);
      close(Charts.longitude(shifted), off < 0 ? 1 + off : -1 + off);
    }
  }
});

test('equal-length direct windings coexist with mirrored equal-length wall returns', () => {
  const p = F(-.5, 0), top = plate(.5, .3), bottom = {...plate(.5, -.3), id: 'bottom'};
  const test = cylinder([top, bottom]);
  const probe = sample(test, p, PI / 2);
  assert.equal(probe.returns.filter(e => e.bounce).length, 4);
  const loops = probe.returns.filter(e => !e.bounce);
  assert.equal(loops.length, 2);
  for (const e of loops) {
    close(e.length, period);
    close(e.pan, e.winding);
  }
  const length = 2 * Math.acosh(cosh(1) * cosh(.3));
  for (const e of probe.returns.filter(e => e.bounce)) close(e.length, length);
  assert.equal(Acoustics.audible(probe, 2).filter(e => !e.bounce).length, 2);
  assert.equal(sample(test, p, 0, period - 1e-7).returns.length, 0);
  assert.equal(sample(test, p, 0, period).returns.length, 2);
  reciprocity(probe);
});
