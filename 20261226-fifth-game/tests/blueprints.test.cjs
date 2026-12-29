'use strict';
// node --test tests/blueprints.test.cjs
// Contains play-through spoilers. Only the local game snapshot is loaded.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const file = name => path.join(__dirname, '..', name);
if (fs.existsSync(file('vendor/world.js'))) require(file('vendor/world.js'));
require(file('src/blueprints.js'));
require(file('src/motion.js'));
const B = FP.game.Blueprints, w = FP.world, g = FP.game.Motion.create(null);
const worldTest = (name, fn) => test(name, {skip: !w}, fn);
const {PI, abs, hypot, cos, sin, tanh, round} = Math;
const TAU = 2 * PI, light = '#a5e0c9', brass = '#dab77e', edge = '#5a7e70';
const mod = (x, n) => (x % n + n) % n;
const near = (a, b, eps = 1e-9) => assert.ok(Number.isFinite(a) && Math.abs(a - b) < eps,
  'expected ' + a + ' ≈ ' + b + ' within ' + eps);
const xy = (p, q) => { near(p.x, q.x); near(p.y, q.y); };
const project = (p, cx, cy, z) => ({x: cx + z * p.x, y: cy - z * p.y});
const lengths = (a, b) => hypot(a.x - b.x, a.y - b.y);
const arcPt = (arc, a) => ({x: arc.x + arc.r * cos(a), y: arc.y + arc.r * sin(a)});

// Record the *actual* Canvas geometry. Validate the three-dimensional puzzle
// model by inspecting the lines delivered to Canvas, not by reading source text.
function canvas(high = false) {
  const strokes = [], texts = [], fills = [], attributes = {};
  const ink = {
    depth: 0, dash: [],
    save() { this.depth++; }, restore() { this.depth--; },
    setTransform(...matrix) { this.transform = matrix; },
    setLineDash(value) { this.dash = value.slice(); },
    fillRect() {},
    beginPath() { this.points = []; this.curve = null; },
    moveTo(x, y) { this.points.push({x, y}); },
    lineTo(x, y) { this.points.push({x, y}); },
    closePath() {},
    arc(x, y, r, start, end, negative = false) {
      let turn = negative ? -mod(start - end, TAU) : mod(end - start, TAU);
      if (abs(end - start) >= TAU - 1e-13) turn = negative ? -TAU : TAU;
      this.curve = {x, y, r, start, turn};
    },
    stroke() {
      strokes.push({points: this.points, arc: this.curve, color: this.strokeStyle,
        width: this.lineWidth, dash: this.dash});
    },
    fill() { fills.push({points: this.points, arc: this.curve, color: this.fillStyle}); },
    fillText(text, x, y, maxWidth) {
      texts.push({x, y, text, maxWidth, color: this.fillStyle, font: this.font, align: this.textAlign});
    }
  };
  return {strokes, fills, texts, attributes, ink,
    setAttribute(k, v) { attributes[k] = v; }, getAttribute(k) { return attributes[k]; },
    getContext(k) { return k === '2d' ? ink : null; },
    ownerDocument: {getElementById: () => ({classList: {contains: k => high && k === 'high'}})}
  };
}
function checkPlate(c) {
  assert.equal(c.ink.depth, 0);
  assert.deepEqual(c.ink.transform, [2, 0, 0, 2, 0, 0]);
  assert.equal(c.width, 1560); assert.equal(c.height, 420);
  assert.equal(c.attributes.role, 'img');
  assert.ok(c.attributes['aria-label'].length > 0);
  assert.ok(c.strokes.length > 65);
  assert.ok(c.texts.length >= 3);
  function inside({x, y}) {
    assert.ok(x >= 0 && x <= 780 && y >= 0 && y <= 210, 'outside drawing ' + x + ',' + y);
  }
  for (const {points, arc} of c.strokes.concat(c.fills)) {
    for (const p of points) inside(p);
    if (!arc) continue;
    assert.ok(arc.r > 0 && Number.isFinite(arc.r));
    for (let t = 0; t <= 1; t += 0.125) inside(arcPt(arc, arc.start + t * arc.turn));
  }
  for (const t of c.texts) {
    inside(t);
    assert.ok(t.text && !/undefined|NaN|\bnull\b/.test(t.text));
  }
}
function paint(view, high = false, world = w) {
  const c = canvas(high);
  assert.equal(B.draw(c, view, world), true, 'undrawn chapter ' + view.chapter);
  checkPlate(c);
  return c;
}
function specimen(chapter, overrides = {}, done = false, wind = 0) {
  const p = {...w.puzzles[chapter].init(), ...overrides};
  return {chapter, done, pose: {wind, cell: 'hub'}, mechanism: p, job: w.jobs[chapter].name,
    instrument: w.puzzles[chapter].read(p, {done, wind})};
}
function capture(view) {
  const copy = structuredClone(view);
  function frozen(item) {
    if (!item || typeof item !== 'object') return;
    for (const v of Object.values(item)) frozen(v);
    Object.freeze(item);
  }
  frozen(copy);
  const c = paint(copy);
  assert.deepEqual(copy, view);
  return c;
}
const hasText = (c, part) => c.texts.some(t => t.text.includes(part));
const paths = (c, color, width) => c.strokes.filter(s => s.color === color && s.width === width);
function onGeodesic(s, a, b, projection) {
  for (const t of [0, 0.23, 0.5, 0.81, 1]) {
    const q = projection(g.lerp(a, b, t));
    if (s.arc) {
      near(lengths(s.arc, q), s.arc.r);
      if (t === 0 || t === 1) xy(q, arcPt(s.arc, s.arc.start + t * s.arc.turn));
      assert.ok(abs(s.arc.turn) <= PI);
    } else {
      const [u, v] = s.points;
      near(lengths(q, u) + lengths(q, v), lengths(u, v));
    }
  }
}
function forbid(obj, keys) {
  for (const key of keys) Object.defineProperty(obj, key, {get() { throw Error('private answer read: ' + key); }});
}

test('classic script preserves modules and degrades without a view or rendering context', () => {
  const original = {world: {}, geometry: {}, renderer: {}, game: {sentinel: true}};
  const ctx = {FP: original};
  vm.runInNewContext(fs.readFileSync(file('src/blueprints.js'), 'utf8'), ctx);
  assert.equal(ctx.FP, original);
  assert.deepEqual(Object.keys(ctx.FP.game).sort(), ['Blueprints', 'sentinel']);
  assert.equal(B.version, '1.0.0');
  assert.equal(B.draw(null, null), false);
  assert.equal(B.draw(canvas(), {chapter: 10}), false);
  if (w) {
    assert.equal(B.draw({getContext: () => null}, w.create().view()), false);
    const c = canvas();
    c.attributes['aria-label'] = '宿主提供的图示说明';
    assert.ok(B.draw(c, w.create().view()));
    assert.equal(c.attributes['aria-label'], '宿主提供的图示说明');
    const reusable = canvas();
    assert.ok(B.draw(reusable, specimen(0)));
    const before = reusable.attributes['aria-label'];
    assert.ok(B.draw(reusable, specimen(1)));
    assert.notEqual(reusable.attributes['aria-label'], before);
  }
});

worldTest('C runtime: every chapter and side mechanism draws through ordinary navigation and actions', () => {
  const game = w.create();
  const visited = new Set();
  let frames = 0;
  function read() {
    const v = game.view();
    capture(v);
    frames++;
    visited.add(v.chapter + '/' + (v.opened ? 2 : v.done ? 1 : 0));
    return v;
  }
  function go(id) {
    const result = game.guide(id);
    assert.ok(result.ok, id + ': ' + result.text);
  }
  function use(id, verb, n = 1) {
    go(id);
    for (let j = 0; j < n; j++) {
      const result = game.use(id, verb);
      assert.ok(result.ok, id + '/' + verb + ': ' + result.text);
      read();
    }
  }
  function leave() {
    const before = read();
    assert.ok(before.done && before.opened);
    use('next', 'enter');
  }
  function loop(a, b) {
    use('pin0', 'lift'); use('pin' + a, 'seat'); use('pin' + b, 'seat'); use('pin0', 'dock');
  }
  read();
  use('front', 'inc', 2); use('rear', 'dec', 3); use('target', 'test');
  use('knot', 'inc', 2); use('knot', 'lock');
  leave();
  use('gauge', 'inc');
  for (const i of [1, 0, 4, 3, 2, 1]) use('v' + i, 'attach');
  use('gauge', 'star');
  for (const i of [4, 2, 0, 3, 1, 4]) use('v' + i, 'attach');
  leave();
  loop(4, 3); loop(1, 2); use('pin0', 'test');
  loop(1, 2); loop(2, 1); use('pin0', 'test');
  leave();
  use('lever0', 'dec', 4); use('lever1', 'inc', 2); use('lever2', 'dec', 3); use('brake', 'test');
  if (w.instruments.crosscut) {
    assert.equal(B.paper(canvas(), game.view()), false);
    use('brake', 'fold');
    const c = canvas();
    assert.ok(B.paper(c, game.view()));
    checkPlate(c);
    assert.equal(c.attributes['aria-label'], game.view().anglePaper.text);
  }
  use('cup', 'inc', 2); use('cup', 'pour');
  leave();
  for (const i of [1, 2, 4]) use('n' + i, 'flip');
  use('b1', 'bind'); use('hub', 'paper');
  for (const destination of ['n2', 'b1', 'n1']) { go(destination); read(); }
  use('hub', 'rub');
  leave();
  for (const [i, ids] of [[2, [0, 1, 4, 5, 6]], [0, [3]], [1, [2, 7]]]) {
    use('ring' + i, 'measure');
    for (const id of ids) { use('rack', 'take' + id); use('ring' + i, 'hang'); }
  }
  use('rack', 'test');
  if (w.config.beaconStops) {
    use('beacon', 'dec', 2); use('beacon', 'lock');
    use('beacon', 'inc', 3); use('beacon', 'lock');
  } else {
    use('beacon', 'inc', 2); use('beacon', 'lock');
  }
  leave();
  use('ruler', 'read'); use('comb', 'read');
  use('ruler', 'inc', 2); use('comb', 'dec', 2); use('ruler', 'read'); use('joint', 'test');
  use('film', 'flip'); use('film', 'ccw'); use('film', 'lift');
  leave();
  use('stamp', 'ink2'); use('minus', 'cross'); use('stamp', 'copy'); use('spur', 'enter');
  use('foil', 'ink0'); use('foil', 'verify'); use('return', 'enter');
  use('desk', 'inc'); use('desk', 'file');
  use('counter', 'paper'); use('plus', 'cross'); use('counter', 'check');
  assert.equal(visited.size, 24);
  assert.ok(frames >= 100);
  const restored = w.load(game.serialize()).view();
  capture(restored);
  assert.ok(restored.opened && restored.done);
});

worldTest('drawings use the visible readings and cannot query solutions or run the campaign', () => {
  const restricted = {config: w.config, survey: w.survey, rooms: w.rooms};
  for (let chapter = 0; chapter < 8; chapter++) {
    const v = specimen(chapter);
    forbid(v.instrument.readings, ['ok', 'reversed', 'both', 'fits', 'shared', 'guard', 'split',
      'fills', 'valid', 'simplePins', 'aligned', 'mirrored', 'corner', 'bend', 'residual', 'extended']);
    forbid(v, ['hints', 'extraHints', 'mainHints', 'pending', 'ending']);
    if (chapter === 5) for (const ring of v.instrument.readings.rings) forbid(ring, ['ok', 'slack', 'total']);
    if (chapter === 7) forbid(v.instrument.readings, ['marks']);
    const standard = paint(v, false, restricted), high = paint(v, true, restricted);
    assert.deepEqual(standard.texts.map(s => s.text), high.texts.map(s => s.text));
    assert.notEqual(standard.strokes[2].color + standard.strokes.at(-1).color + standard.texts[0].color,
      high.strokes[2].color + high.strokes.at(-1).color + high.texts[0].color);
  }
});

worldTest('optical bench uses the Klein beam, shutter and real offset on every pair of teeth', () => {
  for (let front = -4; front <= 4; front++) for (let rear = -4; rear <= 4; rear++) {
    const v = specimen(0, {front, rear}), c = paint(v), r = v.instrument.readings;
    const source = paths(c, light, 2.6)[0].points;
    const open = abs(r.rear) < w.config.bench.aperture;
    assert.equal(paths(c, light, 2.6).length, open ? 2 : 1);
    assert.ok(hasText(c, open ? '实光' : '留影'));
    assert.ok(hasText(c, open ? '出孔实光' : '延长线 · 留影'));
    const [s0, s1, s2, s3] = w.config.bench.s;
    const at = (s, t) => ({x: 61 + 490 * (tanh(s) - tanh(s0)) / (tanh(s3) - tanh(s0)),
      y: 103 - 190 * tanh(t) / Math.cosh(s)});
    xy(source[0], at(s0, 0)); xy(source[1], at(s2, rear * w.config.bench.pitch + r.rear));
    if (r.rearHit) {
      assert.equal(r.blocked, !open);
      const local = w.survey.readFermi(w.survey.local(w.config.bench.shift, r.rearHit));
      near(local.s, s2);
      xy(source[1], at(local.s, local.t));
    }
    const intended = at(s1, front * w.config.bench.pitch);
    near(lengths(source[0], intended) + lengths(intended, source[1]), lengths(source[0], source[1]));
    const jaws = paths(c, brass, 1.2).filter(s => s.points.length === 4 &&
      s.points[1].x - s.points[0].x === 12);
    for (const [i, [s, n]] of [[s1, front], [s2, rear]].entries()) {
      const {pitch, aperture} = w.config.bench;
      near(jaws[i * 2].points[2].y, at(s, n * pitch + aperture).y);
      near(jaws[i * 2 + 1].points[0].y, at(s, n * pitch - aperture).y);
    }
    const extension = open ? paths(c, light, 2.6)[1] :
      c.strokes.find(s => s.width === 1.6 && s.dash.length);
    xy(extension.points[0], source[1]);
    xy(extension.points[1], at(s3, r.target));
  }
});

worldTest('double rope lengths agree with the metric on every knot notch', () => {
  const {lampP} = w.config;
  for (let knot = -4; knot <= 4; knot++) {
    const v = specimen(0, {knot}, true), c = paint(v), r = v.instrument.readings;
    const left = g.distance(lampP[0], r.knot), right = g.distance(lampP[3], r.knot);
    near(lengths(...paths(c, brass, 3.2)[0].points), 140 * left);
    near(lengths(...paths(c, light, 3.2)[0].points), 140 * right);
    near(left + right, g.distance(lampP[0], lampP[3]));
  }
});

worldTest('pentagon and crossed thread follow true disk geodesics with recorded order', () => {
  const chain = [0, 2, 4, 1, 3, 0];
  const c = paint(specimen(1, {star: true, diagonal: chain}, true));
  const projection = v => project(v, 144, 105, 175);
  const chart = paths(c, edge, 1.8), track = paths(c, light, 3.2);
  assert.equal(track.length, 5); assert.equal(chart.length, 5);
  const vertices = w.config.vertices;
  for (let i = 0; i < 5; i++) {
    onGeodesic(chart[i], vertices[i], vertices[(i + 1) % 5], projection);
    onGeodesic(track[i], vertices[chain[i]], vertices[chain[i + 1]], projection);
  }
  assert.equal(paths(paint(specimen(1)), light, 3.2).length, 0);
});

worldTest('gyro pointer follows completed transport, with the in-flight leg excluded', () => {
  for (const ids of [[0, 1, 2, 0], [0, 2, 1, 0], [0, 3, 4, 0], [0, 4, 3, 0]]) {
    const c = paint(specimen(2, {loops: [ids], leg: [0, 4, 3]}));
    const needle = paths(c, light, 2.6)[0].points[1];
    let angle = PI / 2;
    for (let i = 1; i < ids.length; i++) {
      angle = g.transport(w.config.pins[ids[i - 1]], w.config.pins[ids[i]], angle);
    }
    xy(needle, {x: 649 + 58 * cos(angle), y: 98 - 58 * sin(angle)});
  }
});

worldTest('all 12 handle stops agree with ideal endpoint identities and H² measuring feet', () => {
  for (let first = 0; first < 12; first++) {
    const hand = [first, (first + 2) % 12, (first + 9) % 12];
    const v = specimen(3, {hand}), c = paint(v);
    const old = paths(c, brass, 2.4), arms = paths(c, light, 2.4);
    assert.equal(old.length, 3); assert.equal(arms.length, 3);
    for (const [j, h] of hand.entries()) {
      const cx = 130 + 260 * j;
      for (const [i, p] of arms[j].points.entries()) {
        const a = (h + 12 * i) * PI / 12;
        near(p.x, cx + 59 * cos(a)); near(p.y, 92 - 59 * sin(a));
        near(old[j].points[i].x, cx + 59 * 0.5);
      }
      const x = abs(cos(h * PI / 12));
      const type = abs(x - 0.5) < 1e-10 ? 'limit' : x > 0.5 ? 'cross' : 'ultra';
      assert.equal(v.instrument.readings.arms[j].type, type);
    }
    const probes = c.strokes.filter(s => s.width === 1.25 && s.dash.length);
    assert.equal(probes.length, 2);
    const disk = p => g.fromKlein({x: (p.x - 650) / 59, y: (92 - p.y) / 59});
    for (const [i, line] of probes.entries()) {
      const [sample, foot] = line.points.map(disk);
      near(g.distance(sample, foot), v.instrument.readings.arms[2][i ? 'd2' : 'd1']);
      near(g.klein(foot).x, 0.5);
      const diff = g.bearing(foot, sample) - g.bearing(foot, w.config.track.a);
      near(cos(diff), 0);
    }
  }
});

worldTest('archive stamps and walked edges agree with cell adjacency, without marking the solution', () => {
  const cells = w.rooms.r4.cells, get = id => cells.find(c => c.id === id);
  for (let n = 0; n < 32; n++) {
    const levers = Array.from({length: 5}, (_, i) => !!(n & (1 << i)));
    const c = paint(specimen(4, {levers}));
    const tags = c.texts.filter(t => t.y === 145).map(t => t.text);
    const flags = Array.from({length: 5}, (_, i) => {
      const [a, b] = get('b' + i).neighbors;
      return levers[Number(a[1])] !== levers[Number(b[1])] ? '有印' : '空白';
    });
    assert.deepEqual(tags, flags);
  }
  const trip = ['hub', 'n1', 'b1', 'n2', 'hub'];
  const c = paint(specimen(4, {trip}, true));
  const track = paths(c, light, 2.8);
  for (let i = 0; i < 4; i++) {
    onGeodesic(track[i], get(trip[i]).center, get(trip[i + 1]).center,
      p => project(p, 130, 106, 105));
  }
});

worldTest('folded paper gives both ideal points and two physical angles in either recorded order', () => {
  if (!w.instruments.crosscut) return;
  for (const hand of [[4, 8, 6], [8, 4, 6]]) {
    const angles = w.instruments.crosscut({hand, cup: 0});
    const c = canvas(), sheet = {anglePaper: {angles}};
    assert.equal(B.paper(c, sheet, {config: w.config}), true);
    checkPlate(c);
    const sectors = c.strokes.filter(s => s.arc?.r === 96);
    assert.equal(sectors.length, 3);
    for (const [i, {foot, end}] of angles.entries()) {
      const origin = {x: 0, y: 0};
      const alpha = abs(g.bearing(origin, end));
      const chosen = end.y > 0 ? w.config.track.b : w.config.track.a;
      const beta = abs(g.wrap(g.bearing(foot, chosen) - g.bearing(foot, origin)));
      near(abs(sectors[0].arc.turn), alpha);
      near(abs(sectors[1].arc.turn), beta);
      near(abs(sectors[2].arc.turn), PI - alpha - beta);
      const center = {x: 113 + 223 * i, y: 94};
      const old = paths(c, brass, 2.4)[i].arc;
      near(lengths(old, center) ** 2, 74 ** 2 + old.r ** 2);
      near(lengths(old, project(foot, center.x, center.y, 74)), old.r);
      const endpoint = paths(c, light, 2.2)[i].points[1];
      near(lengths(endpoint, center), 74);
      near(lengths(endpoint, old), old.r);
      near(Math.atan2(center.y - endpoint.y, endpoint.x - center.x), g.bearing(origin, end));
    }
  }
});

worldTest('chain capacities stay hidden until measured, then show real projected circles and physical holes', () => {
  const initial = paint(specimen(5));
  assert.equal(initial.texts.filter(s => s.text === '未放尺').length, 3);
  assert.ok(!hasText(initial, '孔'));
  const v = specimen(5, {loc: [0, 0, 1, 1, 2, 2, 2, 2], measured: [true, true, true]});
  const c = paint(v);
  for (const [i, ring] of w.config.rings.entries()) {
    const holes = round(TAU * Math.sinh(ring.radius) / w.config.link);
    const y = 42 + 46 * i;
    const pins = c.strokes.filter(s => s.arc?.y === y && s.arc.r === 4.2);
    assert.equal(pins.length, holes);
    const projected = 89 * tanh(ring.radius / 2);
    assert.ok(c.strokes.some(s => s.arc?.x === 124 && abs(s.arc.r - projected) < 1e-9));
  }
});

worldTest('dual prints reveal only sampled pairs and project the same hinge, stud and outlet in both charts', () => {
  const untouched = paint(specimen(6));
  assert.ok(!paths(untouched, light, 2.6).length);
  for (let hinge = 0; hinge < 5; hinge++) for (let stud = 0; stud < 5; stud++) {
    const key = 5 * hinge + stud;
    const p = {hinge, stud, probes: {line: {[key]: '直线读数'}, angle: {[key]: '角度读数'}}};
    const v = specimen(6, p), c = paint(v);
    const {h, s} = v.instrument.readings, q = w.config.drawing.q;
    const lines = paths(c, light, 2.6);
    assert.equal(lines.length, 4);
    for (const [j, segment] of [[0, [h, s]], [1, [s, q]]]) {
      const [a, b] = segment;
      onGeodesic(lines[j], a, b, p => project(g.klein(p), 149, 103, 130));
      onGeodesic(lines[j + 2], a, b, p => project(p, 622, 105, 183));
    }
    const stale = paint(specimen(6, {...p, hinge: (hinge + 1) % 5}));
    assert.equal(paths(stale, light, 2.6).length, 0);
  }
});

worldTest('two-stage scope plots all detents and past shadows, withholding the next extension', () => {
  const {beaconStops, chainR} = w.config;
  if (!beaconStops) return;
  for (const [stage, stops] of beaconStops.entries()) for (const [beacon, rho] of stops.entries()) {
    const v = specimen(5, {stage, beacon}, true);
    forbid(v.instrument.readings, ['extension', 'extended']);
    const c = paint(v);
    const shadows = paths(c, brass, 3);
    assert.equal(shadows.length, 3 + stage);
    const radial = j => 283 + 450 * tanh(j * chainR / 2) / stops.at(-1);
    for (const [j, s] of shadows.entries()) {
      near(s.points[0].x, radial(j));
      near(s.points[1].x, radial(j + 1));
    }
    const ray = paths(c, light, 2).find(s => s.dash.length);
    near(ray.points[1].x, 283 + 450 * rho / stops.at(-1));
    const pointer = paths(c, light, 1.3).find(s => s.points[0]?.y > 100);
    near(pointer.points[0].x, 362 + 371 * (rho - stops[0]) / (stops.at(-1) - stops[0]));
  }
});

worldTest('stencil respects reflection then quarter-turn on all three labeled holes', () => {
  for (const flip of [true, false]) for (let quarter = 0; quarter < 4; quarter++) {
    const v = specimen(6, {flip, quarter}, true);
    forbid(v.instrument.readings, ['aligned', 'mirrored', 'residual']);
    const c = paint(v);
    const segments = paths(c, light, 1).filter(s => s.points.length === 2);
    assert.equal(segments.length, 6);
    for (const [j, q] of w.config.collar.entries()) {
      let expected = {x: q.y, y: flip ? -q.x : q.x};
      for (let k = 0; k < quarter; k++) expected = {x: -expected.y, y: expected.x};
      xy(segments[j].points[0], project(expected, 390, 94, 106));
      xy(segments[j + 3].points[0], project(expected, 650, 94, 106));
    }
  }
});

worldTest('stamp sequence uses the observed tray permutation only after verification', () => {
  for (const wind of [-1, 1]) for (const stamp of [0, 1, 2]) {
    const foil = (stamp + 1) % 3;
    const changes = {stamp, foil, copy: {wind, mark: stamp}, single: 2};
    for (const checked of [false, true]) {
      const c = paint(specimen(7, {...changes, checked}, false, wind));
      const stamps = paths(c, light, 2.5).map(s => s.arc ? 0 : s.points.length === 4 ? 1 : 2);
      const original = [stamp, stamp, foil];
      const offset = mod(stamp + 2 * foil + wind, 3);
      assert.deepEqual(stamps, checked ? original.map((_, i) => original[(i + offset) % 3]) : original);
      assert.equal(hasText(c, '单夹'), checked);
      assert.ok(hasText(c, wind === 1 ? '前口' : '后口'));
    }
  }
});
