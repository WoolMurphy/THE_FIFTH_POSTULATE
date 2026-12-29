'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const g = require('..');

function near(x, y, tolerance = 2e-13) {
  assert.ok(Number.isFinite(x) && Math.abs(x - y) <= tolerance,
    String(x) + ' differs from ' + y + ' by ' + Math.abs(x - y));
}
function same(h, p, q, tolerance = 2e-13) { near(h.distance(p, q), 0, tolerance / h.k); }
const O = g.origin;

test('weakest representable curvature keeps physical area and point predicates', () => {
  for (const curvature of [-Number.MIN_VALUE, -1e-320, -1e-290, -1e-120]) {
    const m = g.create({curvature});
    const shape = m.regularPolygon(O, 5, 0.1);
    const expected = 0.025 * Math.sin(2 * Math.PI / 5);
    near(m.signedArea(shape), expected, 5e-16);
    near(m.regularPolygonMetrics(5, 0.1).area, expected, 5e-16);
    near(m.holonomy([...shape].reverse()).signedArea, -expected, 5e-16);
    near(m.triangleSSS(3, 4, 5).area, 6);
    near(m.triangleSAS(3, 4, Math.PI / 2).area, 6);
    near(m.closedWalk(1, 1, 4).signedArea, 1);
    near(m.closedWalk(1, -1, 4).signedArea, -1);
    assert.equal(m.locatePoint(shape, O).location, 'inside');
    assert.equal(m.locatePoint(shape, shape[2]).location, 'boundary');
    assert.equal(m.containsPoint(shape, m.move(O, 0, 0.101)), false);
    if (curvature === -Number.MIN_VALUE) assert.equal(m.holonomy(shape).rotation, 0);
  }
});

test('classic script and CJS preserve sibling modules, no DOM or hidden dependency', () => {
  const filename = require.resolve('../geometry.js');
  const script = new vm.Script(fs.readFileSync(filename, 'utf8'), {filename});
  const renderer = Object.freeze({ready: true});
  const world = Object.freeze({name: 'mock'}), game = Object.freeze({tick: 0});
  const context = vm.createContext({FP: {renderer, world, game}});
  const previous = context.FP;
  script.runInContext(context);
  assert.equal(context.FP, previous);
  assert.equal(context.FP.renderer, renderer);
  assert.equal(context.FP.world, world);
  assert.equal(context.FP.game, game);
  assert.deepEqual(Object.keys(context).sort(), ['FP']);
  assert.deepEqual(Object.keys(context.FP.geometry), Object.keys(g));
  assert.equal(globalThis.FP.geometry, g);
  assert.ok(Object.isFrozen(g));
  const empty = vm.createContext({});
  script.runInContext(empty);
  near(empty.FP.geometry.move(O, 0, 1).x, Math.tanh(0.5));
});

test('explicit chart domain and error contracts for degenerate requests', () => {
  for (const curvature of [0, -0, 1, Infinity, NaN, '-1', null]) {
    assert.throws(() => g.create({curvature}), RangeError);
  }
  for (const args of [null, [], -1]) assert.throws(() => g.create(args), TypeError);
  for (const v of [null, {}, {x: 1, y: 0}, {x: .6, y: .8}, {x: 0, y: Infinity}, [0,0]]) {
    assert.equal(g.isPoint(v), false);
    assert.throws(() => g.distance(v, O));
  }
  assert.throws(() => g.bearing(O, O), RangeError);
  assert.throws(() => g.geodesic(O, O), RangeError);
  assert.throws(() => g.interpolate(O, O, 1.001), RangeError);
  assert.throws(() => g.wrapAngle(Infinity), TypeError);
  assert.throws(() => g.toKlein({x: 1 - 2 ** -30, y: 0}), RangeError);
  assert.throws(() => g.fromHyperboloid({x: 0, y: 0, t: -1}), RangeError);
  assert.throws(() => g.fromHyperboloid({x: 2, y: 4, t: 1}), RangeError);
  assert.throws(() => g.move(O, 0, 100), RangeError);
  assert.throws(() => g.isometry(O, 0, 0), RangeError);
  assert.deepEqual(g.log(O, O), O);
  assert.deepEqual(g.exp(O, O), O);
  assert.equal(g.wrapAngle(Math.PI), -Math.PI);
  assert.equal(g.wrapAngle(1e-240), 1e-240);
  assert.equal(g.transportDelta(O, O), 0);
});

test('radial exact solution survives inward motion beyond the tanh saturation length', () => {
  for (const e of [20, 32, 40, 48, 51, 53]) {
    for (const v of [{x: 1, y: 0}, {x: 0, y: -1}]) {
      const p = {x: v.x * (1 - 2 ** -e), y: v.y * (1 - 2 ** -e)};
      const s = Math.log(2 ** (e + 1) - 1);
      near(g.distance(p, O), s, 1.5e-14);
      for (const extra of [-.25, 0, .1, 1, 5]) {
        const x = g.move(p, g.bearing(p, O), s + extra);
        near(x.x, -v.x * Math.tanh(extra / 2), 7e-15);
        near(x.y, -v.y * Math.tanh(extra / 2), 7e-15);
        near(g.distance(p, x), s + extra, 8e-14);
      }
    }
  }
});

test('disk, Klein cross-ratio, Lorentz cosine and orthogonal arc agree', () => {
  for (const k of [.1, 1, 4]) {
    const h = g.create({curvature: -k * k});
    for (let i = 1; i <= 60; ++i) {
      const p = {x: .6 * Math.cos(i), y: .5 * Math.sin(i)};
      const q = {x: .8 * Math.cos(i + 1), y: .7 * Math.sin(i + 1)};
      const a = h.toKlein(p), b = h.toKlein(q);
      same(h, p, h.fromKlein(a)); same(h, q, h.fromHyperboloid(h.toHyperboloid(q)));
      const x = b.x - a.x, y = b.y - a.y;
      const A = x * x + y * y, B = a.x * x + a.y * y, C = a.x * a.x + a.y * a.y - 1;
      const delta = Math.sqrt(B * B - A * C);
      const lo = (-B - delta) / A, hi = (-B + delta) / A;
      const d = h.distance(p, q);
      near(0.5 * Math.log((1 - lo) * hi / (-lo * (hi - 1))), k * d, 4e-13);
      near(Math.acosh(-h.lorentzDot(h.toHyperboloid(p), h.toHyperboloid(q))), k * d);
      const ray = h.geodesic(p, q), z = ray.at(d * .31);
      const t = h.toKlein(z);
      near((t.x - a.x) * y - (t.y - a.y) * x, 0);
      near(h.distance(p, z), .31 * d, 2e-13 / k);
      same(h, z, h.move(p, ray.heading, d * .31));
      same(h, p, h.move(q, ray.arrivalHeading, -d));
      const ideal = h.idealEndpoint(p, ray.heading);
      near(ideal.x, a.x + x * hi);
      near(ideal.y, a.y + y * hi);
      near(Math.hypot(ideal.x, ideal.y), 1);
    }
  }
});

test('pose transport and geodesic subdivision recover a path with lateral motion', () => {
  const start = g.pose({x: -.13, y: .37}, -1.4);
  const half = g.advance(start, .72, Math.PI / 2);
  const end = g.advance(half, .72, Math.PI / 2);
  const back = g.advance(end, -1.44, Math.PI / 2);
  same(g, start.point, back.point);
  near(start.heading, back.heading);
  same(g, g.midpoint(start.point, end.point), half.point);
  const a = g.advance(start, 1.44, Math.PI / 2);
  same(g, end.point, a.point);
  near(end.heading, a.heading);
  assert.deepEqual(g.turn(start, 0), start);
});

test('view buffer packing supports all model layouts, camera heading and interleaving', () => {
  const h = g.create({curvature: -.25});
  const center = {x: .27, y: .15}, heading = 2.17, view = h.createView(center, heading);
  const points = [center, O, ...h.regularPolygon(center, 13, 3, .811)];
  const inv = h.inverse(h.isometry(center, heading));
  for (const p of points) {
    same(h, view.toLocal(p), h.apply(inv, p));
    same(h, view.fromLocal(view.toLocal(p)), p);
    near(view.localHeading(p, -.17), h.applyAngle(inv, p, -.17));
    near(view.worldHeading(view.toLocal(p), view.localHeading(p, -.17)), -.17);
  }
  for (const format of ['poincare', 'klein', 'hyperboloid', 'log']) {
    const output = new Float32Array(5 * points.length).fill(99);
    const tight = view.pack(points, {format});
    assert.equal(view.pack(points, {format, output, stride: 5, offset: 1}), output);
    const n = format === 'hyperboloid' ? 3 : 2;
    points.forEach((p, i) => {
      const q = h.toLocal(center, p, heading);
      const ref = format === 'log' ? h.log(O, q) : format === 'hyperboloid' ?
        h.toHyperboloid(q) : format === 'klein' ? h.toKlein(q) : q;
      const expected = [ref.x, ref.y, ref.t];
      for (let j = 0; j < n; ++j) {
        near(tight[n * i + j], expected[j], 1e-12);
        near(output[i * 5 + 1 + j], expected[j], 4e-7);
      }
      assert.equal(output[i * 5], 99); assert.equal(output[i * 5 + 4], 99);
    });
  }
});

test('view guard rejects unresolved Float32 radii while the tangent logarithm survives', () => {
  const view = g.createView(O), p = g.move(O, 1.12, 12);
  const output = new Float32Array(3);
  for (const format of ['klein', 'hyperboloid']) {
    assert.throws(() => view.pack([p], {format, output}), RangeError);
  }
  assert.ok(g.isPoint({x: view.pack([p], {output})[0], y: output[1]}));
  const near = {x: 1 - 2 ** -50, y: 0};
  const remote = g.createView(near, -Math.PI);
  const other = {x: -near.x, y: 0};
  assert.throws(() => remote.pack([other], {format: 'poincare'}), RangeError);
  remote.pack([other], {format: 'log', output});
  assert.equal(output[0], Math.fround(g.distance(near, other)));
  assert.equal(output[1], 0);
  for (const bad of [{format: 'unknown'}, {stride: 1}, {offset: -1}, {output: []},
                     {output: new Float32Array(1)}]) assert.throws(() => view.pack([p], bad));
});

test('a rounded result inside the disk may still have lost almost half of its true radius', () => {
  const e = 2 ** -53;
  const a = {x: -1 + 2 * e, y: 0}, b = {x: Math.SQRT1_2, y: Math.SQRT1_2 - e};
  near(g.distance(a, b), 76.40099983861887, 2e-13);
  assert.throws(() => g.toLocal(a, b), RangeError);
  assert.throws(() => g.fromLocal({x: -a.x, y: 0}, b), RangeError);
  assert.throws(() => g.apply(g.isometry({x: -a.x, y: 0}), b), RangeError);
  near(norm(g.log(a, b)), g.distance(a, b));
  function norm(v) { return Math.hypot(v.x, v.y); }
});
