'use strict';
// node --test tests/relay-drawing.test.cjs
// Spoilers for L15. Compare the drawing to independent path products, not
// another invocation of the game's collision, puzzle or scoring code.
const test = require('node:test');
const assert = require('node:assert/strict');
require('../vendor/world.js');
require('../src/blueprints.js');
const {world: w, game: {Blueprints: B}} = FP;
const room = w.rooms.relay, {links, labels} = room.annex;
const center = Object.fromEntries(room.cells.map(c => [c.id, c.center]));
const gates = room.portals.filter(e => e.kind === 'aisle');
const cornerNames = ['东南', '东北', '西北', '西南'];
const {cos, sin, hypot, abs, PI} = Math;
const near = (x, y, tol = 1e-9) => assert.ok(abs(x - y) < tol, x + ' ≉ ' + y);
const xy = (p, q) => { near(p.x, q.x); near(p.y, q.y); };
const length = (p, q) => hypot(p.x - q.x, p.y - q.y);
const plot = p => ({x: 146 + p.x * 142, y: 105 - p.y * 142});
const disk = q => ({x: (q.x - 146) / 142, y: (105 - q.y) / 142});
const arcPt = (a, t) => ({x: a.x + a.r * cos(a.start + t * a.angle), y: a.y + a.r * sin(a.start + t * a.angle)});
const at = (c, x, y) => c.texts.find(t => t.x === x && t.y === y)?.text;
const atWheel = (c, id) => {
  const p = plot(center[id]);
  return c.lines.find(s => s.arc?.r === 12 && length(s.arc, p) < 1e-9);
};
const sign = v => v === 1 ? '顺' : '逆';
const index = (a, b) => links.findIndex(pair => pair.includes(a) && pair.includes(b));

// A Canvas 2D recorder keeping the actual drawn arc, path and text of each
// stroke. Each draw resizes the canvas, which clears its previous content.
function plate(high = false) {
  const lines = [], texts = [], attrs = {};
  const ctx = {
    save() {}, restore() {}, setTransform() {}, fillRect() {}, fill() {}, closePath() {},
    beginPath() { this.points = []; this.arcData = null; },
    moveTo(x, y) { this.points.push({x, y}); },
    lineTo(x, y) { this.points.push({x, y}); },
    setLineDash(d) { this.dash = d.slice(); },
    arc(x, y, r, start, end, ccw = false) {
      let angle = end - start;
      if (angle < 0 && !ccw) angle += 2 * PI;
      if (angle > 0 && ccw) angle -= 2 * PI;
      this.arcData = {x, y, r, start, angle};
    },
    stroke() {
      lines.push({points: this.points, arc: this.arcData, dash: this.dash || [],
        ink: this.strokeStyle, width: this.lineWidth});
    },
    fillText(text, x, y) { texts.push({text, x, y, ink: this.fillStyle}); }
  };
  return {lines, texts, attrs, set width(_) { lines.length = texts.length = 0; },
    getContext: () => ctx, getAttribute: k => attrs[k], setAttribute(k, v) { attrs[k] = v; },
    ownerDocument: {getElementById: () => ({classList: {contains: k => high && k === 'high'}})}};
}

function view(cell = 'C', sleeves = [], mask = 0) {
  const p = {...w.relay.init(), sleeves, samples: cornerNames.map((_, i) => !!(mask & (1 << i)))};
  return {chapter: 4, room: 'relay', job: w.relay.job.name, pose: {cell}, done: true,
    mechanism: p, instrument: w.relay.read(p)};
}
function paint(v, canvas = plate(), world = w) {
  assert.equal(B.draw(canvas, v, world), true);
  assert.equal(canvas.attrs.role, 'img');
  assert.doesNotMatch(canvas.attrs['aria-label'], /undefined|NaN/);
  return canvas;
}

// Direct expansion via the two radial spokes on either side of each
// corner. The five-belt cycle fails exactly when its sign product is −1.
function products(sleeves, direction = 1) {
  const factor = (a, b) => {
    const k = index(a, b);
    assert.notEqual(k, -1);
    return sleeves.includes(k) ? 1 : -1;
  };
  const drive = {C: direction};
  for (let j = 0; j < 4; j++) drive['S' + j] = direction * factor('C', 'S' + j);
  const corners = cornerNames.map((name, i) => {
    const s = 'S' + i, t = 'S' + ((i + 1) % 4), a = 'A' + i, b = 'B' + i;
    drive[a] = drive[s] * factor(s, a);
    drive[b] = drive[t] * factor(t, b);
    const product = factor('C', s) * factor(s, a) * factor(a, b) * factor(b, t) * factor(t, 'C');
    return {name, stuck: product < 0, link: index(a, b), a: [drive[a], drive[a] * product],
      b: [drive[b], drive[b] * product]};
  });
  return {drive, corners};
}

function checkCorners(c, corners, mask) {
  for (const [i, q] of corners.entries()) {
    const y = 56.5 + 33 * i, printed = !!(mask & (1 << i));
    assert.equal(at(c, 542, y), q.name);
    assert.equal(at(c, 608, y), q.a.map(sign).join('/'));
    assert.equal(at(c, 672, y), q.b.map(sign).join('/'));
    const marks = c.lines.filter(line => line.arc?.x === 737 && line.arc.y === y);
    const strokes = c.lines.filter(({points: p}) => p.length === 2 && p[0].x === 730 &&
      p[1].x === 744 && (p[0].y + p[1].y) / 2 === y);
    assert.equal(strokes.length, q.stuck ? 2 : 0);
    if (q.stuck) assert.deepEqual(strokes.map(l => l.points[1].y - l.points[0].y).sort(), [-14, 14]);
    assert.deepEqual(marks.map(l => l.arc.r), q.stuck ? [] : [printed ? 11 : 9.5]);
    assert.equal(at(c, 737, y), printed ? '印' : undefined);
    const explain = ([a, b]) => '近路' + sign(a) + '转，绕行' + sign(b) + '转';
    assert.ok(c.attrs['aria-label'].includes(q.name + '甲轮' + explain(q.a) + '，乙轮' +
      explain(q.b) + '，' + (q.stuck ? '顶住' : printed ? '已压' : '待压')));
  }
}
function checkDrives(c, drive) {
  const tips = c.lines.filter(l => l.points.length === 3 && l.points[0].x < 292);
  assert.equal(tips.length, 13);
  for (const [id, dir] of Object.entries(drive)) {
    const wheel = atWheel(c, id);
    const {x, y} = plot(center[id]);
    assert.equal(at(c, x, y + .7), id === 'C' ? '心' : id[0] === 'S' ? labels[id][0] : labels[id].at(-1));
    near(wheel.arc.angle, dir * 1.6 * PI);
    xy(arcPt(wheel.arc, 1), {x, y: y - 12});
    const tip = tips.find(l => length(l.points[0], {x, y: y - 12}) < 5);
    assert.ok(tip);
    assert.equal(Math.sign(tip.points[0].x - tip.points[1].x), dir);
    assert.equal(tip.ink, wheel.ink);
  }
}

test('L15 · all 137 sleeve placements and all 557 valid partial impressions match path products', () => {
  const sets = [[], ...links.map((_, i) => [i])];
  for (let j = 1; j < links.length; j++) for (let i = 0; i < j; i++) sets.push([i, j]);
  const counts = [0, 0, 0, 0, 0], possible = [];
  let states = 0, completed = 0;
  for (const sleeves of sets) {
    const {corners, drive} = products(sleeves);
    const stuck = corners.reduce((bits, q, i) => bits | (Number(q.stuck) << i), 0);
    counts[corners.filter(q => !q.stuck).length]++;
    if (stuck === 0) possible.push(sleeves);
    for (let mask = 0; mask < 16; mask++) {
      if (mask & stuck) continue;
      const c = paint(view('C', sleeves, mask));
      checkCorners(c, corners, mask);
      if (mask === 0) {
        checkDrives(c, drive);
        const belts = c.lines.filter(l => l.width === 2.3 || l.width === 3)
          .filter(l => l.arc || l.points[0].x < 292);
        assert.equal(belts.length, links.length);
        for (const [j, belt] of belts.entries()) {
          const clash = corners.some(q => q.link === j && q.stuck);
          const sleeve = sleeves.includes(j);
          assert.equal(belt.ink === '#e6a379', clash);
          const gate = plot(gates.find(e => index(e.cell, e.other) === j).foot);
          const crosses = c.lines.filter(({points: p}) => {
            if (p.length !== 2) return false;
            const [a, b] = p, side = sleeve ? 3.1 : 5.2;
            return length(gate, {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2}) < 1e-9 &&
              abs(abs(a.x - b.x) - side) < 1e-9 && abs(abs(a.y - b.y) - side) < 1e-9;
          });
          assert.equal(crosses.length, clash ? 2 : 0);
          if (clash) assert.ok(crosses.every(l => l.ink === (sleeve ? '#0a1816' : '#e6a379')));
        }
        const stock = c.lines.filter(l => l.points.length === 4 && l.points[0].y === 181);
        assert.equal(stock.filter(l => l.dash.length === 0).length, 2 - sleeves.length);
      }
      states++;
      if (mask === 15) {
        const v = view('C', sleeves, mask);
        assert.ok(w.relay.act(v.mechanism, 'C', 'print').ok);
        v.instrument = w.relay.read(v.mechanism);
        const printed = paint(v);
        assert.equal(at(printed, 309, 187), '空表已印');
        checkCorners(printed, corners, mask);
        completed++;
      }
    }
  }
  assert.equal(sets.length, 137);
  assert.deepEqual(counts, [13, 36, 62, 24, 2]);
  assert.equal(states, 557);
  assert.equal(completed, 2);
  assert.deepEqual(possible, [[index('C', 'S0'), index('C', 'S2')], [index('C', 'S1'), index('C', 'S3')]]);
});

// Disk automorphism (p - o) / (1 - conjugate(o) p), independent of C's
// survey and D's geodesic drawing. Every point of the chosen arc must
// land on the increasing radial segment to the other endpoint.
function local(o, p) {
  const u = p.x - o.x, v = p.y - o.y;
  const d = 1 - o.x * p.x - o.y * p.y, e = o.y * p.x - o.x * p.y;
  return {x: (u * d + v * e) / (d * d + e * e), y: (v * d - u * e) / (d * d + e * e)};
}
const dot = (p, q) => p.x * q.x + p.y * q.y;
function distance(o, p) {
  const v = local(o, p);
  return 2 * Math.atanh(hypot(v.x, v.y));
}
function onSegment(path, u, v) {
  const end = local(u, v);
  let previous = -1;
  for (let i = 0; i <= 10; i++) {
    const t = i / 10, [a, b] = path.points;
    const at = path.arc ? arcPt(path.arc, t) : {x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y)};
    const p = local(u, disk(at));
    near(p.x * end.y - p.y * end.x, 0, 1e-12);
    const k = dot(p, end) / dot(end, end);
    assert.ok(k > previous && k <= 1 + 1e-12);
    if (i === 0 || i === 10) near(k, t);
    previous = k;
  }
}

test('L15 · each of the 16 arcs goes through its physical gate, with the sleeve normal to the tangent', () => {
  const reversed = gates.slice().reverse().map(e => ({...e, cell: e.other, other: e.cell}));
  const stub = {rooms: {relay: {...room, portals: reversed}}, survey: {bearing: w.survey.bearing}};
  assert.equal(gates.length, 16);
  // Recover all four five-wheel loops from the shared vertices of the
  // room's tile outlines, independent of the supplied loop declarations.
  const chart = paint(view());
  for (const vertex of room.cells.find(cell => cell.id === 'C').outline) {
    const i = vertex.x > 0 ? (vertex.y < 0 ? 0 : 1) : (vertex.y > 0 ? 2 : 3);
    const loop = ['C', 'S' + i, 'A' + i, 'B' + i, 'S' + ((i + 1) % 4)];
    const cells = room.cells.filter(c => c.outline.some(p => length(p, vertex) < 1e-12));
    assert.deepEqual(cells.map(c => c.id).sort(), loop.slice().sort());
    assert.equal(at(chart, 146 + 111 * Math.sign(vertex.x), 105 - 76 * Math.sign(vertex.y)), cornerNames[i]);
    const rays = loop.map(id => local(vertex, disk(atWheel(chart, id).arc)));
    for (const [k, a] of rays.entries()) {
      const b = rays[(k + 1) % 5];
      near(Math.atan2(a.x * b.y - a.y * b.x, dot(a, b)), 2 * PI / 5, 1e-12);
    }
  }
  for (const [j, [a, b]] of links.entries()) {
    const gate = gates.find(e => index(e.cell, e.other) === j);
    const {foot} = gate, u = center[a], v = center[b];
    const left = local(foot, u), right = local(foot, v);
    near(left.x + right.x, 0, 1e-12);
    near(left.y + right.y, 0, 1e-12);
    near(distance(u, foot), distance(foot, v), 1e-12);
    near(distance(u, foot) + distance(foot, v), distance(u, v), 1e-12);
    const c = paint(view(a, [j]), plate(), stub);
    const paths = c.lines.filter(l => l.width === 2.3 || l.width === 3)
      .filter(l => l.arc || l.points[0].x < 292);
    assert.equal(paths[j].width, 3);
    onSegment(paths[j], u, v);
    const collars = c.lines.filter(l => l.points.length === 4 && l.points[0].x < 292 && l.ink === '#dab77e');
    assert.equal(collars.length, 1);
    const [{points, width}] = collars;
    const [p, q, r] = points;
    xy({x: (p.x + r.x) / 2, y: (p.y + r.y) / 2}, plot(foot));
    near(length(p, q), 5);
    near(length(q, r), 10);
    near(dot(right, {x: r.x - q.x, y: q.y - r.y}), 0);
    // No collar overlaps the widest highlighted rim, including line caps.
    const tangent = {x: (q.x - p.x) / 5, y: (q.y - p.y) / 5};
    for (const end of [plot(u), plot(v)]) {
      const pos = {x: end.x - plot(foot).x, y: end.y - plot(foot).y};
      assert.ok(abs(dot(pos, tangent)) - 2.5 - width / 2 - (16.7 + 1.8 / 2) > 1);
    }
  }
});

test('L15 · each endpoint selects its own row and incident belts, open and crossed belts have true tangencies', () => {
  let endpoints = 0;
  for (const id of Object.keys(labels)) {
    const edges = links.flatMap(([a, b], j) => a === id || b === id ? [{other: a === id ? b : a, j}] : []);
    for (const {j} of edges) {
      const v = view(id, [j]);
      const high = endpoints % 2 === 0;
      const c = paint(v, plate(high));
      const brass = high ? '#ffe3a3' : '#dab77e';
      assert.equal(at(c, 309, 25), '当前 · ' + labels[id]);
      assert.equal(at(c, 489, 25), sign(products([j]).drive[id]) + '转');
      assert.equal(atWheel(c, id).ink, brass);
      const ring = c.lines.filter(l => l.arc?.r === 16.7);
      assert.equal(ring.length, 1);
      xy(ring[0].arc, plot(center[id]));
      const highlight = c.lines.filter(l => l.points.length === 4 && l.points[0].x === 518);
      if (/^[AB]/.test(id)) {
        assert.equal(highlight.length, 1);
        assert.equal(highlight[0].points[0].y, 56.5 + 33 * Number(id[1]) - 14);
      } else assert.equal(highlight.length, 0);
      for (const [i, {other, j: k}] of edges.entries()) {
        const y = 106 + 33 * (i - (edges.length - 1) / 2);
        assert.equal(at(c, 309, y), labels[other]);
        assert.equal(at(c, 489, y), j === k ? '同向' : '反向');
        const bands = c.lines.filter(l => l.width === 1.65 && abs(l.points[0].y - y) < 8);
        assert.equal(bands.length, 2);
        for (const {points: [a, b]} of bands) {
          const span = {x: b.x - a.x, y: b.y - a.y};
          assert.equal(a.y === b.y, j === k);
          for (const [p, x] of [[a, 381], [b, 420]]) {
            near(length(p, {x, y}), 7);
            near(dot({x: p.x - x, y: p.y - y}, span), 0);
          }
        }
      }
      endpoints++;
    }
  }
  assert.equal(endpoints, 32);
});

test('L15 · ordinary navigation switches plate, partial resampling, save, print, reset and departure', () => {
  // Reuse only the play-through's route labels. Apply commands to C itself.
  const {main, sides} = require('./journey.cjs');
  let run = w.create();
  const c = plate(), refresh = () => paint(run.view(), c);
  const adapter = FP.game.WorldAdapter.create(FP.game.Motion.create(null));
  function panel(id, choice) {
    const result = adapter.act(run.save(), {type: choice ? 'choose' : 'interact', id, choice}, run.pose());
    const event = result.effects.find(effect => effect.type === 'panel');
    assert.ok(event, 'missing in-game panel for ' + id);
    assert.equal(event.id, event.view.pose.cell);
    paint(event.view, c);
    return event;
  }
  function act(sequence) {
    for (const [id, ...verbs] of sequence) {
      const move = run.guide(id);
      assert.ok(move.ok, id + ' · ' + move.text);
      if (verbs[0] === 'walk') continue;
      for (const verb of verbs.length ? verbs : ['enter']) {
        const result = run.use(id, verb);
        assert.ok(result.ok, id + '/' + verb + ' · ' + result.text);
      }
    }
    return run.view();
  }
  for (let i = 0; i <= 4; i++) {
    act(main[i]);
    if (i < 4) act([['next']]);
  }
  act(sides[4]);
  assert.equal(at(refresh(), 279, 26), '背架骑缝纸');
  act([['hatch']]);
  assert.equal(run.view().room, 'a4');
  assert.equal(at(refresh(), 279, 26), '背架骑缝纸');
  const v = act([['drive']]);
  assert.equal(v.chapter, 4);
  assert.equal(v.done, true);
  assert.equal(v.annex.complete, false);
  assert.equal(at(refresh(), 309, 25), '当前 · 南轮');
  assert.match(c.attrs['aria-label'], /当前南轮，逆转/);
  // The adapter opens a panel from the same physical pose. Exercise its
  // updated event on a fork of the ledger before continuing C's route.
  assert.ok(run.guide('S0').ok);
  assert.ok(panel('S0').choices.some(a => a.id === 'belt-C'));
  assert.equal(at(c, 489, 25), '逆转');
  assert.ok(panel('S0', 'belt-C').choices.some(a => a.id === 'return-all'));
  assert.equal(at(c, 489, 25), '顺转');
  checkCorners(c, products([0]).corners, 0);
  assert.deepEqual(run.view().mechanism.sleeves, []);
  act([['C', 'belt-S0', 'belt-S2'], ['A0', 'press'], ['B1', 'press'], ['A2', 'press'], ['B3', 'press']]);
  checkCorners(refresh(), products([0, 2]).corners, 15);
  act([['S0', 'belt-C']]);
  checkCorners(refresh(), products([2]).corners, 6);
  const label = c.attrs['aria-label'];
  run = w.create({save: run.save()});
  assert.equal(refresh().attrs['aria-label'], label);
  act([['C', 'belt-S0']]);
  checkCorners(refresh(), products([0, 2]).corners, 6);
  act([['B0', 'press'], ['A3', 'press'], ['C', 'print']]);
  assert.equal(at(refresh(), 309, 187), '空表已印');
  run = w.create({save: run.save()});
  assert.equal(at(refresh(), 309, 187), '空表已印');
  assert.deepEqual(panel('C').choices.map(a => a.id), ['sheet']);
  assert.equal(at(c, 309, 187), '空表已印');
  assert.ok(run.reset().ok);
  assert.ok(run.view().printSlip);
  assert.equal(at(refresh(), 309, 187), '油盘余套');
  checkCorners(c, products([]).corners, 0);
  act([['return'], ['return']]);
  assert.equal(run.view().room, 'r4');
  assert.equal(at(refresh(), 279, 26), '背架骑缝纸');
  assert.doesNotMatch(c.attrs['aria-label'], /传印间|油盘|绕行/);
});

test('L15 · reverse motion uses live readings, never reads answer or mutates the public snapshot', () => {
  const sleeves = [6, 12], v = view('B0', sleeves);
  v.instrument.readings = w.relay.measure(sleeves, -1);
  const expected = products(sleeves, -1);
  for (const [obj, key] of [[v, 'done'], [v.mechanism, 'hints'], [v.instrument.readings, 'ok']]) {
    Object.defineProperty(obj, key, {get() { throw Error('private input ' + key); }});
  }
  (function freeze(object) {
    for (const {value} of Object.values(Object.getOwnPropertyDescriptors(object))) {
      if (value && typeof value === 'object') freeze(value);
    }
    Object.freeze(object);
  })(v);
  const c = paint(v);
  checkCorners(c, expected.corners, 0);
  checkDrives(c, expected.drive);
  c.attrs['aria-label'] = '宿主另有说明';
  assert.equal(paint(view(), c).attrs['aria-label'], '宿主另有说明');
});

test('L15 · inconsistent views degrade to the host text, without substituting the archive plate', () => {
  const fallback = view();
  delete fallback.room;
  fallback.annex = {id: 'L15'};
  assert.equal(at(paint(fallback), 309, 25), '当前 · 机心');
  for (const damage of [
    v => { v.pose.cell = 'missing'; }, v => { v.chapter = 3; },
    v => { v.instrument.readings.drive.S1 = 0; },
    v => { v.instrument.readings.corners.length = 3; }, v => { v.mechanism.complete = true; },
    v => { v.instrument.readings.corners[0].clash = false; },
    v => { v.mechanism.sleeves.push(8); }, v => { v.mechanism.samples[0] = true; }
  ]) {
    const v = view(), c = plate();
    damage(v);
    assert.equal(B.draw(c, v), false);
    assert.equal(at(c, 279, 26), undefined);
  }
  assert.equal(B.draw(plate(), view('A0', [6]), {config: {}, survey: w.survey, rooms: {r4: w.rooms.r4}}), false);
});
