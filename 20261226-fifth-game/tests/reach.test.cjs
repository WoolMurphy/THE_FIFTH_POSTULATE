'use strict';
// Adversarial locomotion, guide and puzzle recovery. Contains spoilers.
// Node only. No test hooks or placement commands are installed in the game.
const assert = require('node:assert/strict');
const test = require('node:test');
const {game, face} = require('./harness.cjs');
const {main, sides, record, field, view, execute} = require('./journey.cjs');
const w = globalThis.FP.world, {navigation: nav, survey: m, config: c} = w;
const g = game.Motion.create(globalThis.FP.geometry);
const rooms = Object.values(w.rooms), R = c.bodyRadius, H = c.eye + .1;
const {PI, abs, acosh, cosh, sinh} = Math;
const close = (x, y, tolerance = 1e-10) => assert.ok(Number.isFinite(x) && abs(x - y) <= tolerance,
  'expected ' + x + ' ≈ ' + y + ' ± ' + tolerance);
const exhaustive = process.env.FP_REACH_EXHAUSTIVE === '1';

// C's reference walker is used only to build legally replayable fixture states.
// Every tested motion starts in D, with D's body, obstacles, ray and recording.
function fixture() {
  const run = w.create(), entry = {r0: run.save()}, arrivals = [], cells = new Map();
  function commands(sequence) {
    for (const [id, ...steps] of sequence) {
      const room = run.scene(), o = nav.getObject(room, id);
      assert.ok(run.guide(id).ok, room.id + '/' + id);
      if (steps[0] === 'walk') continue;
      const verb = o.kind === 'seam' ? 'cross' : o.kind === 'door' ? 'enter' : 'read';
      for (const cmd of steps.length ? steps : [verb]) {
        const action = run.use(id, cmd);
        assert.ok(action.ok, [room.id, id, cmd, action.text].join(' '));
        if (action.code === 'enter') {
          const save = run.save();
          arrivals.push({from: room.id, id, to: action.to, save});
          entry[action.to] ??= save;
        }
      }
    }
  }
  for (let ch = 0; ch < 8; ch++) {
    commands(main[ch]); commands(sides[ch]);
    // C's walker starts in the actual vault before crossing its back door.
    // Keep the old outward and return transfers, and add the two new ones.
    if (ch === 4) commands([['hatch'], ['record'], ['drive'], ['return'], ['return']]);
    else commands(record);
    if (ch < 7) commands([['next']]);
  }
  for (let i = 7; i > 0; i--) commands([['back']]);
  function inCell(id, cell) {
    const initial = entry[id];
    if (!cell || cell === initial.pose.cell) return initial;
    const key = id + '/' + cell;
    if (!cells.has(key)) {
      const walk = w.load(initial);
      assert.ok(walk.guide(cell).ok);
      assert.equal(walk.pose().cell, cell);
      cells.set(key, walk.save());
    }
    return cells.get(key);
  }
  return {entry, arrivals, inCell};
}
const {entry, arrivals, inCell} = fixture();
function payload(s, state, p, yaw = 0) {
  const base = s.snapshot(), spawn = s.campaign.spawn(state);
  const player = {...base.player, ...spawn, heading: spawn.yaw, vx: 0, vy: 0};
  if (p) Object.assign(player, {p, yaw: g.wrap(yaw), heading: g.wrap(yaw)});
  return {...base, sceneId: state.pose.room, world: s.campaign.atPose(state, player), player, trail: [player.p]};
}
function open(state, p, yaw) {
  const s = field();
  s.restore(payload(s, state, p, yaw));
  s.drain();
  return s;
}
function cellAt(room, p) {
  return room.cells.find(z => nav.legalPose(room, p, z.id))?.id;
}
function clearance(p, scene) {
  // C supplies its own finite-wall distance. D adds cylinder solids,
  // including lifted instances, and splits some walls into several pieces.
  const room = w.rooms[scene.id];
  const wall = nav.clearance(room, p);
  const blocks = scene.entities.filter(e => e.solid && !e.hidden);
  return Math.min(wall, ...blocks.map(e => m.distance(p, e.p) - e.radius)) - R;
}
function farthest(room, p) {
  return room.objects.slice().sort((a, b) => g.distance(p, b.p) - g.distance(p, a.p))[0].id;
}
function follow(s, id, sign = 0, route) {
  const start = s.player.p, room = w.rooms[s.scene.id], reason = room.id + '/' + id + ' from ' + JSON.stringify(start);
  const actor = sign ? game.Guide.traverse(s, sign) : game.Guide.follow(s, id, route);
  assert.ok(actor, 'missing route ' + reason);
  if (!sign) {
    const pass = g.preparePassage(s.scene, R, H);
    let a = start;
    for (const b of actor.route.path) {
      assert.ok(pass(a, b), 'blocked planned segment ' + reason);
      a = b;
    }
  }
  let frames = 0;
  while (!actor.done && frames < 1800) {
    // Use both 30 Hz delivery and the exact 90 Hz step at endpoints.
    actor.update(frames % 7 ? 1 / 30 : 1 / 90);
    if (frames++ % 23 === 0 || actor.done) {
      assert.equal(s.scene.id, room.id);
      assert.ok(nav.legalPose(room, s.player.p, s.world.pose.cell), 'C rejects pose ' + reason);
      assert.ok(g.canStand(s.player.p, s.scene, R, H), 'D rejects pose ' + reason);
      assert.ok(clearance(s.player.p, s.scene) >= -1e-10, 'negative clearance ' + reason);
    }
    if (s.events.length > 96) s.drain();
  }
  assert.ok(actor.done && actor.ok, 'stalled ' + reason + ' near ' + JSON.stringify(s.player.p));
  const saved = s.snapshot();
  assert.ok(s.canRestore(saved), 'cannot resume ' + reason);
  if (!sign) {
    assert.equal(s.target()?.entity.id, id, 'wrong focus ' + reason);
    const reading = w.load(saved.world).view().objects.find(o => o.id === id);
    assert.equal(reading.near, true, 'device outside C reach or in a different cell ' + reason);
  }
}

test('34 transfer plates, including both doors on r7 wall-0, keep the supporting wall continuous', () => {
  let count = 0, narrowest = Infinity, originals = 0, pieces = 0;
  for (const room of rooms) {
    const {scene} = open(entry[room.id]);
    const actual = scene.walls.filter(w => !w.ghost);
    const sum = walls => walls.reduce((t, w) => t + g.distance(w.a, w.b), 0);
    close(sum(actual), sum(room.walls));
    // A global sum alone would miss a gap compensated by an overlap.
    // Match each actual segment to one source interval in C's Fermi frame.
    const groups = room.walls.map(() => []);
    for (const segment of actual) {
      let matches = 0;
      assert.ok(!segment.open && segment.solid !== false);
      for (const [i, {a, b}] of room.walls.entries()) {
        const A = m.projectOnLine(a, b, segment.a), B = m.projectOnLine(a, b, segment.b);
        const lo = Math.min(A.s, B.s), hi = Math.max(A.s, B.s);
        if (abs(A.t) > 1e-10 || abs(B.t) > 1e-10 || lo < -1e-10 || hi > m.distance(a, b) + 1e-10) continue;
        close(hi - lo, g.distance(segment.a, segment.b));
        groups[i].push({lo, hi});
        matches++;
      }
      assert.equal(matches, 1, room.id + '/' + segment.id);
    }
    for (const [i, group] of groups.entries()) {
      let end = 0;
      for (const {lo, hi} of group.sort((a, b) => a.lo - b.lo)) {
        assert.ok(hi > lo);
        close(lo, end);
        end = hi;
      }
      close(end, m.distance(room.walls[i].a, room.walls[i].b));
    }
    originals += groups.length;
    pieces += actual.length;
    for (const port of room.portals.filter(p => p.kind === 'transfer')) {
      const panels = actual.filter(w => w.portal === port.id);
      assert.equal(panels.length, 1, room.id + '/' + port.id);
      const panel = panels[0], length = g.distance(panel.a, panel.b);
      assert.equal(panel.material, 'door');
      assert.equal(panel.label, nav.getObject(room, port.id).name);
      close(length, m.distance(port.a, port.b));
      close(g.wallDistance(port.foot, panel.a, panel.b), 0);
      assert.ok(!panel.open && panel.solid !== false);
      // The device initiates travel. No hole is cut in a transfer plate.
      const tangent = g.bearing(port.foot, panel.b);
      const eye = g.step(port.foot, tangent + PI / 2, .08);
      const ray = g.wallRay(eye, g.bearing(eye, port.foot), scene.walls, .1);
      assert.equal(ray.wall.id, panel.id);
      close(ray.u, .5); close(ray.distance, .08);
      narrowest = Math.min(narrowest, length);
      count++;
    }
  }
  assert.equal(originals, 253);
  assert.equal(pieces, 321);
  assert.equal(count, 34); close(narrowest, .22);
});

test('all 34 directed transfers give a reloadable pose and positive return clearance', () => {
  let originalMinimum = Infinity, minimum = Infinity;
  const visited = new Set();
  for (const {from, id, to, save} of arrivals) {
    const s = open(save), dest = w.rooms[to];
    assert.equal(s.scene.id, to);
    assert.ok(nav.legalPose(dest, s.player.p, s.world.pose.cell));
    assert.ok(s.canRestore(s.snapshot()));
    assert.ok(w.load(s.snapshot().world).view().room === to);
    const gap = clearance(s.player.p, s.scene);
    assert.ok(gap > 1e-5, from + '/' + id);
    if (from === 'a4' && id === 'drive') {
      assert.equal(to, 'relay');
      assert.equal(s.world.pose.cell, 'S0');
      close(gap, .028);
    } else originalMinimum = Math.min(originalMinimum, gap);
    minimum = Math.min(minimum, gap);
    visited.add(from + '/' + id);
  }
  assert.equal(visited.size, 34);
  assert.deepEqual([...visited].sort(), rooms.flatMap(r => r.portals
    .filter(p => p.kind === 'transfer').map(p => r.id + '/' + p.id)).sort());
  assert.ok(originalMinimum > .03199);
  close(originalMinimum, .032);
  close(minimum, .028);
});

test('one frame of grazing contact still leaves a replayable C pose', () => {
  const {scene} = open(entry.r0), {a, b} = w.rooms.r0.walls[2];
  const f = g.lerp(a, b, .5), tangent = g.bearing(f, b), h = game.Session.fixed;
  const length = scene.walkSpeed * (h + Math.expm1(-13 * h) / 13);
  for (const epsilon of [0, 2.5e-12, 5e-12, 1.5e-11]) {
    const q = g.step(f, tangent + PI / 2, R - epsilon);
    const start = g.step(q, g.transport(f, q, tangent) + PI, length);
    const s = open(entry.r0, start, g.bearing(start, q));
    s.advance(h, {forward: 1});
    assert.ok(nav.legalPose(w.rooms.r0, s.player.p, s.world.pose.cell));
    assert.ok(s.canRestore(s.snapshot()));
  }
});

test('all 111 real devices in 18 spaces can be reached physically and accepted by C from entry', () => {
  let devices = 0;
  assert.deepEqual(Object.keys(entry).sort(), Object.keys(w.rooms).sort());
  for (const room of rooms) {
    for (const o of room.objects) {
      const s = open(entry[room.id]);
      follow(s, o.id);
      devices++;
    }
  }
  assert.equal(rooms.length, 18);
  assert.equal(devices, 111);
});

test('relay wheels sit on a {4,5} patch, with matching jambs and four right-angled dual pentagons', () => {
  const room = w.rooms.relay, {scene} = open(entry.relay);
  const cell = id => room.cells.find(z => z.id === id);
  const side = 2 * acosh(Math.cos(PI / 4) / Math.sin(PI / 5));
  const inradius = acosh(Math.cos(PI / 5) / Math.sin(PI / 4));
  const radius = acosh(cosh(side / 2) * cosh(inradius));
  const pair = (a, b) => [a, b].sort().join('/');
  assert.equal(room.cells.length, 13);
  for (const {id, center, outline} of room.cells) {
    const wheel = scene.entities.find(e => e.id === id);
    assert.ok(wheel.solid && wheel.interactive && !wheel.hidden);
    close(g.distance(center, wheel.p), 0);
    close(wheel.radius, .058);
    close(wheel.top, .271);
    assert.equal(g.canStand(center, scene, R, H), false);
    assert.equal(outline.length, 4);
    for (const [i, a] of outline.entries()) {
      const b = outline[(i + 1) % 4], prev = outline[(i + 3) % 4];
      close(g.distance(a, b), side);
      close(g.distance(a, center), radius);
      close(g.wallDistance(center, a, b), inradius);
      close(g.wrap(g.bearing(a, prev) - g.bearing(a, b)), 2 * PI / 5);
    }
  }
  const aisles = room.portals.filter(p => p.kind === 'aisle');
  const links = aisles.map(d => pair(d.cell, d.other)).sort();
  assert.equal(new Set(links).size, 16);
  assert.deepEqual(links, room.annex.links.map(([a, b]) => pair(a, b)).sort());
  for (const d of aisles) {
    const left = cell(d.cell), right = cell(d.other);
    const a = left.outline[d.side], b = left.outline[(d.side + 1) % 4];
    close(g.distance(a, right.outline[(d.otherSide + 1) % 4]), 0);
    close(g.distance(b, right.outline[d.otherSide]), 0);
    close(g.distance(a, d.a), (side - .31) / 2);
    close(g.distance(b, d.b), (side - .31) / 2);
    close(g.distance(d.foot, m.along(a, b, .5)), 0);
    close(g.distance(d.foot, g.lerp(left.center, right.center, .5)), 0);
    close(g.distance(left.center, right.center), 2 * inradius);
  }
  // Ideal centerlines measure the patch. Actual wheels obstruct their
  // endpoints, so the separate walking test below never uses them as poses.
  for (let k = 0; k < 4; k++) {
    const loop = ['C', 'S' + k, 'A' + k, 'B' + k, 'S' + ((k + 1) % 4)];
    assert.deepEqual(loop, room.annex.loops[k]);
    let heading = 0, angle = 0;
    for (const [i, id] of loop.entries()) {
      const next = loop[(i + 1) % 5];
      assert.ok(links.includes(pair(id, next)));
      const a = cell(loop[(i + 4) % 5]).center, p = cell(id).center, b = cell(next).center;
      close(g.wrap(g.bearing(p, a) - g.bearing(p, b)), PI / 2);
      heading = g.transport(p, b, heading);
      angle = m.wrap(angle + m.transport(p, b));
    }
    close(heading, -PI / 2);
    close(angle, -PI / 2);
  }
});

test('one continuous relay tour installs and takes back a sleeve across each directed belt', () => {
  const s = open(entry.relay), {links} = w.rooms.relay.annex;
  const ring = ['S0', 'A0', 'B0', 'S1', 'A1', 'B1', 'S2', 'A2', 'B2', 'S3', 'A3', 'B3', 'S0'];
  const tour = [...ring, ...ring.slice(0, -1).reverse(), 'C', 'S1', 'C', 'S2', 'C', 'S3', 'C', 'S0'];
  function toggle(at, other, expected) {
    const command = 'belt-' + other;
    assert.equal(s.target()?.entity.id, at);
    s.interact();
    assert.ok(s.pending.choices.some(c => c.id === command));
    s.choose(command);
    s.closePanel();
    assert.deepEqual(s.world.actions.at(-1), ['u', at, command]);
    assert.deepEqual(view(s).mechanism.sleeves, expected);
  }
  follow(s, tour[0]);
  const covered = [];
  for (let i = 1; i < tour.length; i++) {
    const a = tour[i - 1], b = tour[i];
    const link = links.findIndex(pair => pair.includes(a) && pair.includes(b));
    assert.ok(link >= 0);
    toggle(a, b, [link]);
    const n = s.world.actions.length;
    follow(s, b);
    assert.deepEqual(s.world.actions.slice(n), [['t', b]]);
    toggle(b, a, []);
    covered.push(a + '/' + b);
  }
  assert.deepEqual(covered.sort(), links.flatMap(([a, b]) => [a + '/' + b, b + '/' + a]).sort());
  assert.equal(covered.length, 32);
  assert.equal(s.world.pose.cell, 'S0');
  assert.ok(s.canRestore(s.snapshot()));
});

for (const [roomId, aisles] of [['r4', 15], ['relay', 16]]) test(
  roomId + ' aisles have a sharp pass/fail threshold at each jamb and reversible cell crossings', () => {
  const room = w.rooms[roomId], {scene} = open(entry[roomId]);
  const pass = g.preparePassage(scene, R, H);
  let count = 0, narrowest = Infinity;
  const edges = [];
  for (const door of room.portals.filter(p => p.kind === 'aisle')) {
    const left = nav.getCell(room, door.cell).outline, right = nav.getCell(room, door.other).outline;
    const u = left[door.side], v = left[(door.side + 1) % left.length];
    close(m.distance(u, right[(door.otherSide + 1) % right.length]), 0);
    close(m.distance(v, right[door.otherSide]), 0);
    for (const [p, q] of [[u, door.a], [door.b, v]]) {
      const jamb = room.walls.filter(w => m.distance(p, w.a) < 1e-10 && m.distance(q, w.b) < 1e-10);
      assert.equal(jamb.length, 1, door.id);
    }
    edges.push(door.cell + '/' + door.other, door.other + '/' + door.cell);
    close(m.distance(door.a, door.b), .31);
    narrowest = Math.min(narrowest, m.distance(door.a, door.b));
    for (const edge of [door.a, door.b]) for (const delta of [0, -1e-6, 1e-6]) {
      const q = g.step(edge, g.bearing(edge, door.foot), R + delta);
      const a = g.bearing(q, door.foot);
      const A = g.step(q, a + PI / 2, .08), B = g.step(q, a - PI / 2, .08);
      const x = cellAt(room, A), y = cellAt(room, B);
      assert.ok(nav.adj(room, x, y));
      close(clearance(q, scene), delta);
      assert.equal(pass(A, B), delta >= 0, door.id + ' / ' + delta);
      if (delta !== 1e-6) continue;
      const s = open(inCell(roomId, x), A, g.bearing(A, B));
      const initial = s.world.actions.length;
      for (const [goal, cell] of [[B, y], [A, x]]) {
        s.stop();
        s.look(g.wrap(g.bearing(s.player.p, goal) - s.player.yaw), 0);
        for (let k = 0; k < 60 && g.distance(s.player.p, goal) > .007; k++) s.advance(1 / 90, {forward: 1});
        assert.equal(s.world.pose.cell, cell);
        assert.ok(s.canRestore(s.snapshot()));
        count++;
      }
      assert.deepEqual(s.world.actions.slice(initial), [['t', y], ['t', x]]);
    }
  }
  assert.deepEqual(edges.sort(), room.cells.flatMap(z => z.neighbors.map(id => z.id + '/' + id)).sort());
  close(narrowest, .31);
  close(narrowest - 2 * R, .246);
  assert.equal(count, 4 * aisles);
});

test('an exact threshold save resumes either adjacent cell without a missed or duplicate crossing', () => {
  let trials = 0, transitions = 0;
  for (const roomId of ['r4', 'relay']) {
    const room = w.rooms[roomId];
    for (const d of room.portals.filter(p => p.kind === 'aisle')) {
      const positions = [d.foot, ...[d.a, d.b].map(a => g.step(a, g.bearing(a, d.foot), R))];
      for (const q of positions) for (const initial of [d.cell, d.other]) for (const sign of [-1, 1]) {
        const after = sign > 0 ? d.cell : d.other;
        assert.ok(nav.legalPose(room, q, initial));
        const s = open(inCell(roomId, initial), q, g.bearing(q, d.b) + sign * PI / 2);
        const n = s.world.actions.length;
        assert.equal(s.world.pose.cell, initial);
        s.advance(game.Session.fixed, {forward: 1});
        assert.equal(s.world.pose.cell, after);
        assert.deepEqual(s.world.actions.slice(n), after === initial ? [] : [['t', after]]);
        const save = s.snapshot();
        assert.ok(s.canRestore(save));
        assert.equal(w.load(save.world).pose().cell, after);
        transitions += s.world.actions.length - n;
        trials++;
      }
    }
  }
  assert.equal(trials, 372);
  assert.equal(transitions, 186);
});

test('vault posts preserve the narrow passage, sliding and transfer focus at body contact', () => {
  const {scene} = open(entry.a4), pass = g.preparePassage(scene, R, H);
  const drive = scene.entities.find(e => e.id === 'drive');
  const paper = scene.entities.find(e => e.id === 'record');
  const gap = g.distance(drive.p, paper.p) - drive.radius - paper.radius - 2 * R;
  close(gap, .1030867401442297);
  // A perpendicular through q attains its minimum post distance at q.
  // The straight segment is invalid just inside contact. Real input must
  // still slide past the cylinder rather than tunnel through or stall.
  for (const [e, f] of [[drive, paper], [paper, drive]]) {
    for (const delta of [-1e-6, 0, 1e-6, gap / 2]) {
      const q = g.step(e.p, g.bearing(e.p, f.p), e.radius + R + delta);
      const angle = g.bearing(q, f.p);
      const a = g.step(q, angle + PI / 2, .09), b = g.step(q, angle - PI / 2, .09);
      close(clearance(q, scene), delta);
      assert.equal(pass(a, b), delta >= 0);
      const s = open(entry.a4, a, g.bearing(a, b)), before = s.world.actions.length;
      for (const goal of [b, a]) {
        s.stop();
        const start = s.player.p;
        s.look(g.wrap(g.bearing(start, goal) - s.player.yaw), 0);
        let drift = 0;
        for (let i = 0; i < 90 && g.distance(s.player.p, goal) > .007; i++) {
          s.advance(1 / 90, {forward: 1});
          assert.ok(g.canStand(s.player.p, scene, R, H));
          assert.ok(clearance(s.player.p, scene) >= -1e-10);
          drift = Math.max(drift, m.segmentDistance(start, goal, s.player.p));
        }
        assert.ok(g.distance(s.player.p, goal) <= .007);
        if (goal === b && delta < 0) assert.ok(drift > 1e-6);
        else close(drift, 0);
        assert.ok(s.canRestore(s.snapshot()));
        assert.equal(s.world.actions.length, before);
      }
    }
  }
  let journeys = 0;
  for (const e of scene.entities) for (let k = 0; k < 24; k++) {
    const p = g.step(e.p, k * PI / 12, e.radius + R + 2e-8);
    close(clearance(p, scene), 2e-8);
    for (const other of scene.entities.filter(o => o !== e)) {
      const s = open(entry.a4, p, g.bearing(p, e.p));
      assert.equal(s.target()?.entity.id, e.id);
      follow(s, other.id);
      journeys++;
    }
  }
  assert.equal(journeys, 144);
});

test('relay guide escapes from behind each wheel with the minimum number of aisle crossings', t => {
  const room = w.rooms.relay, {scene} = open(entry.relay);
  let journeys = 0, crossings = 0;
  for (const cell of room.cells) {
    // Breadth-first search counts aisles only. It does not optimize length.
    const queue = [cell.id], hops = new Map([[cell.id, 0]]);
    for (const id of queue) for (const v of room.cells.find(z => z.id === id).neighbors) {
      if (hops.has(v)) continue;
      hops.set(v, hops.get(id) + 1);
      queue.push(v);
    }
    assert.equal(hops.size, 13);
    const e = scene.entities.find(o => o.id === cell.id);
    const targets = room.objects.filter(o => o.id !== cell.id && (exhaustive || o.id === 'return'));
    for (const goal of targets) {
      // Start on the far side of the cylinder from the requested target.
      const p = g.step(e.p, g.bearing(e.p, goal.p) + PI, e.radius + R + 2e-8);
      close(clearance(p, scene), 2e-8);
      const s = open(inCell('relay', cell.id), p, g.bearing(p, e.p));
      const n = s.world.actions.length;
      assert.equal(s.target()?.entity.id, cell.id);
      follow(s, goal.id);
      const movements = s.world.actions.slice(n);
      assert.equal(movements.length, hops.get(goal.cell));
      let from = cell.id;
      for (const [kind, to] of movements) {
        assert.equal(kind, 't');
        assert.ok(nav.adj(room, from, to));
        from = to;
      }
      assert.equal(from, goal.cell);
      crossings += movements.length;
      journeys++;
    }
  }
  assert.equal(journeys, exhaustive ? 169 : 13);
  assert.equal(crossings, exhaustive ? 401 : 25);
  t.diagnostic('relay wheel starts ' + journeys + ', crossings ' + crossings);
});

test('wall-contact starts can leave every cell without a teleport or a shortcut through the wall', t => {
  let sampled = 0, planned = 0, walked = 0;
  for (const room of rooms) {
    const s = open(entry[room.id]), seen = new Set();
    for (const wall of s.scene.walls.filter(w => !w.ghost)) {
      const middle = g.lerp(wall.a, wall.b, .5), tangent = g.bearing(middle, wall.b);
      for (const sign of [-1, 1]) {
        const p = g.step(middle, tangent + sign * PI / 2, R + 2e-8);
        const cell = cellAt(room, p);
        if (!cell || !g.canStand(p, s.scene, R, H)) continue;
        close(clearance(p, s.scene), 2e-8);
        sampled++;
        if (!exhaustive && seen.has(cell)) continue;
        const id = farthest(room, p);
        const player = {...s.player, p, yaw: g.bearing(p, middle)};
        const route = game.Guide.plan(g, s.scene, player, id);
        assert.ok(route, 'stuck at ' + room.id + '/' + wall.id);
        planned++;
        if (seen.has(cell)) continue;
        follow(open(inCell(room.id, cell), p, player.yaw), id, 0, route);
        seen.add(cell);
        walked++;
      }
    }
    assert.equal(seen.size, room.cells.length, room.id);
  }
  assert.equal(sampled, 383);
  assert.equal(planned, exhaustive ? sampled : 40);
  assert.equal(walked, 40);
  t.diagnostic('wall starts ' + sampled + ', planned ' + planned + ', walked ' + walked);
});

// Intersect the wall-offset hypercycle at t=r with the circle of a device.
// This uses C's Fermi axes and D's exponential map independently of Guide.plan.
function contacts(room, scene) {
  const result = [], r = R + 2e-8;
  for (const e of scene.entities.filter(e => !e.ghost && e.solid)) {
    const radius = e.radius + r;
    for (const {a, b} of room.walls) {
      const {s, t} = m.projectOnLine(a, b, e.p), D = abs(t);
      if (D > r + radius) continue;
      const ch = (cosh(radius) + sinh(r) * sinh(D)) / (cosh(r) * cosh(D));
      if (ch < 1) continue;
      for (const sign of [1, -1]) {
        const along = s + sign * acosh(ch);
        if (!(along > 0 && along < g.distance(a, b))) continue;
        const foot = g.step(a, g.bearing(a, b), along);
        const p = g.step(foot, g.bearing(foot, b) + Math.sign(t) * PI / 2, r);
        const cell = cellAt(room, p);
        if (!cell || !g.canStand(p, scene, R, H)) continue;
        close(g.wallDistance(p, a, b), r);
        close(g.distance(p, e.p), radius);
        result.push({p, e, cell});
      }
    }
  }
  return result;
}
function pocket(i, e) {
  const V = c.vertices[i], A = c.vertices[(i + 1) % 5], B = c.vertices[(i + 4) % 5];
  const front = g.closest(e.p, V, A), back = g.closest(e.p, V, B);
  for (const f of [front, back]) assert.ok(g.distance(e.p, f) < 2 * R + e.radius);
  return [V, front, e.p, back];
}

test('guide escapes all 18 reachable wall/post contacts and two former single-contact stalls', () => {
  let escaped = 0, isolated = 0;
  for (const room of rooms) {
    const {scene} = open(entry[room.id]);
    for (const {p, e, cell} of contacts(room, scene)) {
      if (room.id === 'r1' && m.contains(pocket(+e.id[1], e), p)) {
        isolated++;
        continue;
      }
      const s = open(inCell(room.id, cell), p, g.bearing(p, e.p));
      follow(s, farthest(room, p));
      escaped++;
    }
  }
  assert.equal(escaped, 18);
  assert.equal(isolated, 10);
  for (const [id, tick, target] of [['back', 14, 'plus'], ['note', 2, 'back']]) {
    const {scene} = open(entry.r7), e = scene.entities.find(e => e.id === id);
    const p = g.step(e.p, tick * PI / 12, R + e.radius + 2e-8);
    follow(open(entry.r7, p, g.bearing(p, e.p)), target);
  }
});

test('the quotient posts trigger one signed traversal at 12 bearings and two contact radii per side', () => {
  for (const sign of [-1, 1]) {
    const id = sign > 0 ? 'plus' : 'minus';
    const e = open(entry.r7).scene.entities.find(e => e.id === id);
    for (const distance of [e.radius + R + 2e-8, e.reach - 1e-8]) for (let k = 0; k < 12; k++) {
      const p = g.step(e.p, k * PI / 6, distance);
      const s = open(entry.r7, p);
      assert.equal(face(s, id)?.entity.id, id);
      const before = view(s).pose.wind, n = s.world.actions.length;
      s.interact();
      assert.equal(s.drain().find(e => e.type === 'traverse')?.sign, sign);
      assert.equal(view(s).pose.wind, before);
      follow(s, id, sign);
      assert.equal(view(s).pose.wind, before + sign);
      assert.deepEqual(s.world.actions.slice(n), [['w', sign]]);
      assert.equal(s.trail.filter(p => p.breakBefore).length, 1);
    }
  }
});

test('five sealed corners with local clearance are rejected on import, preserving the old session', () => {
  const s = open(entry.r1), before = s.snapshot();
  for (const [i, V] of c.vertices.entries()) {
    const e = s.scene.entities.find(o => o.id === 'v' + i);
    const p = g.step(V, g.bearing(V, {x: 0, y: 0}), .05);
    assert.ok(m.contains(pocket(i, e), p));
    assert.ok(nav.legalPose(w.rooms.r1, p, s.world.pose.cell));
    assert.ok(g.canStand(p, s.scene, R, H));
    assert.ok(clearance(p, s.scene) > .003);
    const raw = payload(s, entry.r1, p);
    assert.equal(s.canRestore(raw), false);
    assert.throws(() => s.restore(raw));
    assert.deepEqual(s.snapshot(), before);
  }
});

// A second wall-to-wall separation calculation independent of motion.js's
// time-of-impact solver. Minimize the signed sinh of distance on [a,b].
// Endpoint distances include cases where the closest point is a segment cap.
function separation({a, b}, {a: u, b: v}) {
  let d = Math.min(m.segmentDistance(a, b, u), m.segmentDistance(a, b, v),
    m.segmentDistance(u, v, a), m.segmentDistance(u, v, b));
  const L = m.distance(a, b);
  const A = sinh(m.projectOnLine(u, v, a).t);
  const B = (sinh(m.projectOnLine(u, v, b).t) - cosh(L) * A) / sinh(L);
  for (const tanhT of [-A / B, -B / A]) {
    if (!(tanhT > 0 && tanhT < Math.tanh(L))) continue;
    const p = m.along(a, b, Math.atanh(tanhT) / L);
    d = Math.min(d, m.segmentDistance(u, v, p));
  }
  return d;
}
function outerBoundary(room, walls) {
  const equal = (a, b) => m.distance(a, b) < 1e-10;
  const edges = [];
  for (const {outline} of room.cells) for (const [i, a] of outline.entries()) {
    const b = outline[(i + 1) % outline.length];
    // Every oriented cell edge is the support of a convex half-plane.
    for (const p of outline) {
      const ka = m.klein(a), kb = m.klein(b), kp = m.klein(p);
      assert.ok((kb.x - ka.x) * (kp.y - ka.y) - (kb.y - ka.y) * (kp.x - ka.x) >= -1e-12);
    }
    const j = edges.findIndex(e => equal(a, e.b) && equal(b, e.a));
    if (j >= 0) edges.splice(j, 1);
    else edges.push({a, b});
  }
  // Shared cell edges cancel in pairs. What remains must be a single
  // directed outline, each edge covered by a wall or a temporary seam.
  const first = edges[0].a, ring = [];
  let p = first;
  while (edges.length) {
    const matches = edges.filter(e => equal(e.a, p));
    assert.equal(matches.length, 1);
    const e = matches[0];
    assert.ok(walls.some(w => equal(e.a, w.a) && equal(e.b, w.b) || equal(e.a, w.b) && equal(e.b, w.a)));
    ring.push(p);
    p = e.b;
    edges.splice(edges.indexOf(e), 1);
  }
  assert.ok(equal(first, p));
  for (const cell of room.cells) assert.ok(game.Session.inside(g, cell.center, ring));
}
function wallRank(walls, report) {
  const vertices = [], components = [];
  function index(p) {
    const i = vertices.findIndex(q => m.distance(q, p) < 1e-10);
    if (i >= 0) return i;
    vertices.push(p); components.push(vertices.length - 1);
    return vertices.length - 1;
  }
  const edges = walls.map(w => [index(w.a), index(w.b)]);
  const incident = (i, j) => edges[i].some(k => edges[j].includes(k));
  for (const [i, [a, b]] of edges.entries()) {
    assert.notEqual(a, b);
    const old = components[b];
    for (let k = 0; k < components.length; k++) if (components[k] === old) components[k] = components[a];
    for (let j = 0; j < i; j++) {
      if (!incident(i, j)) {
        const gap = separation(walls[i], walls[j]) - 2 * R;
        assert.ok(gap > .005, 'nonincident wall overlap');
        report.wallGap = Math.min(report.wallGap, gap);
        report.pairs++;
        continue;
      }
      // Repeated edges and pairwise cliques with three distinct meeting
      // points would invalidate the common-vertex nerve count.
      assert.equal(edges[i].filter(q => edges[j].includes(q)).length, 1);
      for (let k = 0; k < j; k++) {
        if (incident(i, k) && incident(j, k)) {
          assert.ok(edges[i].some(v => edges[j].includes(v) && edges[k].includes(v)));
        }
      }
    }
  }
  const n = new Set(components).size;
  return [edges.length, vertices.length, n, edges.length - vertices.length + n];
}

test('the wall and cylinder intersections certify one main region per room and only the five known islands', t => {
  const report = {pairs: 0, wallGap: Infinity, bodyGap: Infinity, postGap: Infinity, leaves: 0, cycles: 0,
    otherBodyGap: Infinity, vaultException: 0};
  for (const room of rooms) {
    const {scene} = open(entry[room.id]);
    const seams = room.portals.filter(p => p.kind === 'identification');
    const walls = [...room.walls, ...seams];
    outerBoundary(room, walls);
    const rank = wallRank(walls, report);
    assert.equal(rank[3], 1);
    if (room.id === 'r4') assert.deepEqual(rank, [55, 60, 6, 1]);
    if (room.id === 'relay') assert.deepEqual(rank, [52, 56, 5, 1]);
    if (room.quotient) {
      assert.equal(seams.length, 2);
      for (const {a, b} of room.walls) {
        const A = m.readFermi(a), B = m.readFermi(b);
        close(A.t, B.t); close(A.s, -B.s); close(abs(A.s), c.period / 2);
      }
    }
    for (const e of scene.entities.filter(e => !e.ghost)) {
      assert.ok(e.solid && !e.hidden && e.bottom < H && e.top > 0);
      if (room.quotient) assert.ok(c.period / 2 - abs(m.readFermi(e.p).s) > e.radius + R + .01);
      for (const f of scene.entities.filter(f => f !== e)) {
        const gap = m.distance(e.p, f.p) - e.radius - f.radius - 2 * R;
        // The newly added rear door is on the same geodesic as the paper.
        // Lock its measured clearance separately. Keep the stronger old bound
        // for every other pair, including all the new drive wheels.
        if (room.id === 'a4' && [e.id, f.id].sort().join('/') === 'drive/record') {
          close(gap, .1030867401442297);
          report.vaultException++;
        } else {
          assert.ok(gap > .15, room.id + ' ' + e.id + ' / ' + f.id + ': ' + gap);
          report.otherBodyGap = Math.min(report.otherBodyGap, gap);
        }
        report.bodyGap = Math.min(report.bodyGap, gap);
      }
      const attached = [];
      for (const wall of walls) {
        const delta = m.segmentDistance(wall.a, wall.b, e.p) - e.radius - R - (seams.includes(wall) ? 0 : R);
        if (delta > 0) {
          assert.ok(delta > .014);
          report.postGap = Math.min(report.postGap, delta);
        } else {
          assert.ok(delta < -.002);
          assert.ok(!seams.includes(wall));
          attached.push(wall);
        }
      }
      if (attached.length === 1) {
        assert.equal(room.id, 'r7');
        report.leaves++;
      } else if (attached.length) {
        assert.equal(room.id, 'r1');
        assert.equal(attached.length, 2);
        const i = +e.id[1], V = c.vertices[i];
        assert.ok(attached.every(wall => Math.min(m.distance(V, wall.a), m.distance(V, wall.b)) < 1e-10));
        const [, a, , b] = pocket(i, e);
        close(Math.cos(m.bearing(V, a) - m.bearing(V, b)), 0);
        // The two perpendicular wall tubes intersect only near V. The
        // post ball misses that intersection, so there is no filled triangle.
        assert.ok(m.distance(e.p, V) - (R + e.radius) > Math.asinh(Math.SQRT2 * sinh(R)) + .02);
        report.cycles++;
      }
    }
  }
  assert.equal(report.leaves, 4); assert.equal(report.cycles, 5);
  assert.equal(report.pairs, 3479);
  assert.equal(report.vaultException, 2); // both orders of the same pair
  close(report.bodyGap, .1030867401442297);
  close(report.otherBodyGap, .1525358987794155);
  close(report.wallGap, .246); close(report.postGap, .015);
  t.diagnostic(JSON.stringify(report));
});

test('incorrect notch, thread, triangle, track and hinge choices can be reversed before acceptance', () => {
  const cases = [
    [0, [['front', 'dec', 'dec', 'dec'], ['target', 'test']], p => assert.equal(p.front, -4)],
    [1, [['gauge', 'inc'], ['v0', 'attach'], ['v2', 'attach'], ['v0', 'undo']], p => assert.deepEqual(p.path, [])],
    [2, [['pin0', 'lift'], ['pin1', 'seat'], ['pin3', 'seat'], ['pin0', 'cancel']], p => assert.deepEqual(p.leg, [])],
    [3, [['lever0', 'inc'], ['lever2', 'inc'], ['brake', 'test']], p => assert.deepEqual(p.hand, [1, 2, 10])],
    [6, [['ruler', 'read'], ['comb', 'read'], ['ruler', 'inc'], ['joint', 'test']], p => {
      assert.ok(p.probes.line[10] && p.probes.angle[5]);
      assert.equal(p.probes.angle[10], undefined);
    }]
  ];
  for (const [i, attempts, check] of cases) {
    const s = open(entry['r' + i]), initial = view(s);
    execute(s, attempts);
    const wrong = view(s);
    check(wrong.mechanism);
    assert.equal(wrong.done, false);
    s.reset();
    assert.deepEqual(view(s).mechanism, initial.mechanism);
    assert.deepEqual(view(s).flags, initial.flags);
    assert.ok(s.undo());
    assert.deepEqual(view(s).mechanism, wrong.mechanism);
    s.reset();
    execute(s, main[i]);
    assert.equal(view(s).done, true);
    assert.ok(s.canRestore(s.snapshot()));
  }
});

test('archive overprint, undo and leaving with incomplete paper never remove the accepted chapter', () => {
  const s = open(entry.r4);
  execute(s, main[4]);
  execute(s, [['hub', 'paper'], ['n0', 'walk'], ['b0', 'walk'], ['n1', 'walk'], ['hub', 'walk'], ['n2', 'walk']]);
  assert.ok(view(s).mechanism.spoiled);
  assert.ok(s.undo());
  assert.equal(view(s).mechanism.spoiled, false);
  assert.equal(view(s).pose.cell, 'hub');
  execute(s, [['hub', 'paper'], ['n0', 'walk'], ['back'], ['next']]);
  assert.ok(view(s).done && !view(s).opened);
  assert.deepEqual(view(s).mechanism.trip, []);
  execute(s, sides[4]);
  assert.ok(view(s).opened);
});

test('the annex survives jammed belts, failed samples, return, save, undo and the other solution', () => {
  const s = open(entry.relay);
  const initial = view(s);
  assert.ok(initial.flags.clear[4] && initial.flags.opened[4] && initial.flags.taken[4]);
  assert.ok(!initial.annex.complete && !initial.printSlip);
  execute(s, [['A3', 'compare', 'press'], ['C', 'print']]);
  assert.deepEqual(view(s).mechanism, initial.mechanism);
  execute(s, [['S0', 'belt-C'], ['A3', 'press'], ['C', 'belt-S1'],
    ['A0', 'press'], ['B1', 'press'], ['C', 'print']]);
  s.hint();
  const jammed = view(s).mechanism;
  assert.deepEqual(jammed.sleeves, [0, 1]);
  assert.deepEqual(jammed.samples, [false, true, false, true]);
  assert.equal(jammed.hints, 1);
  assert.ok(!jammed.complete && !jammed.earned);
  execute(s, [['return'], ['return']]);
  assert.equal(s.scene.id, 'r4');
  assert.deepEqual(view(s).flags, initial.flags);
  s.restore(s.snapshot());
  execute(s, [['hatch'], ['drive']]);
  assert.deepEqual(view(s).mechanism, jammed);
  execute(s, [['C', 'belt-S0']]);
  assert.deepEqual(view(s).mechanism.samples, [false, true, false, false]);
  assert.ok(s.undo());
  assert.deepEqual(view(s).mechanism, jammed);
  execute(s, [['C', 'belt-S0', 'belt-S3', 'print']]);
  const aligned = view(s).mechanism;
  assert.deepEqual(aligned.sleeves, [1, 3]);
  assert.deepEqual(aligned.samples, [false, true, false, false]);
  assert.ok(!aligned.complete && !view(s).printSlip);
  s.restore(s.snapshot());
  execute(s, [['B0', 'press'], ['B2', 'press'], ['B3', 'press'], ['C', 'print']]);
  const printed = view(s);
  assert.ok(printed.annex.complete && printed.mechanism.earned && printed.printSlip);
  assert.deepEqual(printed.mechanism.samples, [true, true, true, true]);
  s.reset();
  assert.deepEqual(view(s).mechanism, {...initial.mechanism, hints: 1, earned: true});
  assert.deepEqual(view(s).printSlip, printed.printSlip);
  assert.ok(s.undo());
  assert.deepEqual(view(s).mechanism, printed.mechanism);
  execute(s, [['C', 'sheet'], ['return'], ['return'], ['next']]);
  assert.equal(s.scene.id, 'r5');
  assert.deepEqual(view(s).printSlip, printed.printSlip);
  assert.ok(view(s).flags.taken[4] && s.canRestore(s.snapshot()));
});

test('leaving before collection and printing allows chapter travel, belt recovery and later collection', () => {
  const s = open(entry.a4);
  assert.equal(view(s).flags.taken[4], false);
  execute(s, [['drive'], ['C', 'belt-S0', 'belt-S2'], ['B2', 'press']]);
  const partial = view(s).mechanism;
  assert.deepEqual(partial.samples, [false, false, true, false]);
  execute(s, [['return'], ['return'], ['next']]);
  assert.equal(s.scene.id, 'r5');
  assert.ok(!view(s).flags.taken[4] && !view(s).printSlip);
  s.restore(s.snapshot());
  execute(s, [['back'], ['hatch'], ['drive']]);
  assert.deepEqual(view(s).mechanism, partial);
  execute(s, [['B2', 'return-all']]);
  assert.deepEqual(view(s).mechanism, w.relay.init());
  execute(s, [['return'], ['record'], ['return'], ['next']]);
  assert.equal(s.scene.id, 'r5');
  assert.ok(view(s).flags.taken[4] && !view(s).printSlip);
  assert.ok(s.canRestore(s.snapshot()));
});

test('a wrong spool, full hands and two successive rod shadows remain recoverable after reload', () => {
  const s = open(entry.r5);
  execute(s, [['rack', 'take7'], ['ring0', 'hang'], ['rack', 'take3']]);
  const invalid = view(s);
  assert.ok(invalid.instrument.readings.rings[0].slack < 0);
  assert.equal(invalid.instrument.readings.held, 3);
  s.select('chain-3');
  const save = s.snapshot();
  s.restore(save);
  assert.equal(s.selected, 'chain-3');
  execute(s, [['ring0', 'remove7', 'hang']]);
  assert.ok(view(s).instrument.readings.rings[0].ok);
  assert.equal(view(s).mechanism.loc[7], -1);
  assert.equal(s.selected, null);
  assert.ok(s.undo());
  assert.equal(view(s).instrument.readings.held, 3);
  execute(s, [['rack', 'put', 'take4']]);
  assert.equal(view(s).instrument.readings.held, 4);
  s.reset();
  assert.equal(view(s).instrument.readings.held, -1);
  assert.ok(view(s).mechanism.loc.every(n => n === -1));
  assert.ok(!s.description.inventory.some(o => o.held));
  execute(s, main[5]);
  execute(s, [['beacon', 'lock', 'dec', 'dec', 'lock', 'lock']]);
  assert.ok(view(s).done && !view(s).opened);
  assert.equal(view(s).mechanism.stage, 1);
  s.restore(s.snapshot());
  execute(s, [['beacon', 'inc', 'inc', 'inc', 'lock']]);
  assert.equal(view(s).opened, true);
});

test('a canceled winding, equal foil and a wrong return direction all permit retry without losing the copy', () => {
  const s = open(entry.r7);
  execute(s, [['stamp', 'ink0', 'copy'], ['plus'], ['minus'], ['stamp', 'copy']]);
  assert.equal(view(s).pose.wind, 0);
  assert.equal(view(s).mechanism.copy, null);
  execute(s, [['plus'], ['stamp', 'copy'], ['spur'], ['foil', 'ink0', 'verify']]);
  assert.equal(view(s).mechanism.checked, false);
  assert.equal(view(s).mechanism.copy.wind, 1);
  execute(s, [['foil', 'ink1', 'verify'], ['return'], ['desk', 'dec', 'file']]);
  assert.equal(view(s).done, true);
  execute(s, [['counter', 'paper'], ['plus'], ['counter', 'check']]);
  assert.equal(view(s).opened, false);
  execute(s, [['counter', 'paper'], ['minus'], ['counter', 'check']]);
  assert.equal(view(s).pose.wind, 1);
  assert.equal(view(s).opened, true);
});
