'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const g = require('../geometry.js');
const O = g.origin, symbols = [[3, 7], [7, 3], [5, 4], [4, 6], [6, 5], [7, 7]];
function close(actual, expected, tol = 2e-11) {
  assert.ok(Math.abs(actual - expected) < tol, actual + ' differs from ' + expected);
}

test('atlas trace | short arcs agree with one global disk, segment casts and pointer transport', () => {
  const point = {x: 0.05, y: -0.04}, angle = 0.457, pointer = 2.51;
  for (const [p, q] of symbols) {
    for (const k of [0.125, 1, 3]) {
      const G = g.create({curvature: -k * k}), t = G.createTiling({p, q});
      const distance = 3.47 / k, start = t.walk(t.root, [1, 2, 2, 1, 2, 1, 1, 2]);
      const ray = t.traceGeodesic(start, point, angle, distance);
      assert.equal(ray.status, 'complete');
      assert.equal(ray.roomId, ray.id);
      assert.equal(ray.distance, distance);
      assert.equal(ray.remaining, 0);
      assert.deepEqual(ray.sides, []);
      assert.ok(ray.crossings.length > 1);
      const first = ray.crossings[0], vs = t.vertices;
      const cast = G.raySegment(point, angle, vs[first.side], vs[(first.side + 1) % p]);
      close((cast.distance - first.distance) * k, 0);
      let atlas = G.isometry(), id = start, previous = 0;
      for (const step of ray.crossings) {
        assert.ok(step.distance > previous && step.distance < distance);
        assert.equal(step.from, id);
        assert.deepEqual(t.transition(id, step.side), {id: step.id, back: step.back,
          transform: step.transform});
        const hit = G.move(point, angle, step.distance);
        close(G.distance(G.apply(atlas, hit), step.point) * k, 0);
        close(G.distance(G.apply(step.transform, step.point), step.nextPoint) * k, 0);
        close(G.distanceToSegment(step.point, vs[step.side], vs[(step.side + 1) % p]) * k, 0);
        previous = step.distance;
        atlas = G.compose(step.transform, atlas);
        id = step.id;
      }
      assert.equal(id, ray.id);
      const dest = G.move(point, angle, distance);
      close(G.distance(G.apply(atlas, dest), ray.point) * k, 0);
      const carry = a => G.applyAngle(atlas, dest, G.transportAngle(point, dest, a));
      close(G.wrapAngle(ray.heading - carry(angle)), 0);
      close(G.wrapAngle(pointer + ray.rotation - carry(pointer)), 0);
      const back = t.traceGeodesic(id, ray.point, G.wrapAngle(ray.heading + Math.PI), distance);
      assert.equal(back.roomId, start);
      close(G.distance(point, back.point) * k, 0);
      close(G.wrapAngle(ray.rotation + back.rotation), 0);
    }
  }
});

test('atlas trace | seam starts, collinearity and endpoint ownership are explicit', () => {
  const t = g.createTiling(), r = t.metrics.inradius;
  const hit = t.traceGeodesic(t.root, O, 0, r);
  assert.equal(hit.status, 'boundary');
  assert.equal(hit.reason, 'endpoint-side');
  assert.equal(hit.roomId, null);
  assert.deepEqual(hit.sides, [0]);
  assert.equal(hit.crossings.length, 0);
  const ray = (angle, d = r, opts) => t.traceGeodesic(hit.id, hit.point, angle, d, opts);
  const outward = ray(0);
  assert.equal(outward.roomId, t.neighbor(t.root, 0).id);
  assert.equal(outward.crossings[0].distance, 0);
  close(g.distance(O, outward.point), 0);
  const inward = ray(Math.PI);
  assert.equal(inward.roomId, t.root);
  assert.equal(inward.crossings.length, 0);
  close(g.distance(O, inward.point), 0);
  assert.equal(ray(0, 0).status, 'boundary');
  assert.equal(ray(0, 0.1, {maxCrossings: 0}).status, 'limit');
  assert.equal(ray(0, 0.1, {respectDoors: true, doorWidth: 0}).status, 'blocked');
  for (const a of [Math.PI / 2, -Math.PI / 2]) {
    const tangent = ray(a);
    assert.equal(tangent.status, 'ambiguous');
    assert.equal(tangent.reason, 'start-grazing');
    assert.equal(tangent.distance, 0);
  }
  // Starting close in perpendicular distance alone cannot establish a
  // zero-distance crossing if the seam intersection is far along the ray.
  const near = g.move(O, 0, r - 5e-7);
  const shallow = t.traceGeodesic(t.root, near, Math.PI / 2 - 0.01, 0.1, {tolerance: 1e-6});
  assert.equal(shallow.reason, 'start-grazing');
  for (const shift of [-5e-7, 5e-7]) {
    const within = t.traceGeodesic(t.root, O, 0, r + shift, {tolerance: 1e-6});
    assert.equal(within.status, 'boundary');
    assert.equal(within.roomId, null);
    close(g.distance(hit.point, within.point), 0);
  }
});

test('atlas trace | a vertex never acquires a guessed successor, even for odd q', () => {
  for (const [p, q] of symbols.concat([[1024, 1024]])) {
    const t = g.createTiling({p, q}), corner = t.vertices[1], a = g.bearing(O, corner);
    const d = t.metrics.circumradius;
    const at = t.traceGeodesic(t.root, O, a, d);
    const beyond = t.traceGeodesic(t.root, O, a, d + 0.1);
    const start = t.traceGeodesic(t.root, corner, a, 0.1);
    for (const hit of [at, beyond, start]) {
      assert.equal(hit.roomId, null);
      assert.deepEqual(hit.sides, [0, 1]);
      assert.equal(hit.crossings.length, 0);
    }
    assert.equal(at.status, 'boundary');
    assert.equal(at.reason, 'endpoint-vertex');
    assert.equal(beyond.status, 'ambiguous');
    assert.equal(beyond.reason, 'vertex');
    assert.equal(start.reason, 'start-vertex');
  }
  const t = g.createTiling();
  const later = t.traceGeodesic(t.root, O, 0, 3);
  assert.equal(later.reason, 'vertex');
  assert.equal(later.crossings.length, 1);
  close(later.distance, t.metrics.centerDistance + t.metrics.circumradius);
  for (const sign of [-1, 1]) {
    const a = Math.PI / 5 + sign * 1e-7;
    const near = t.traceGeodesic(t.root, O, a, 1.25);
    assert.equal(near.status, 'complete');
    assert.equal(near.crossings[0].side, sign > 0 ? 1 : 0);
  }
});

test('atlas trace | closed shared edge, true door width and both jambs', () => {
  const maze = g.createTiling({p: 7, q: 3, parentMode: 'seeded', seed: 0});
  const room = maze.root, side = 1, door = maze.edge(room, side);
  assert.equal(door.open, false);
  for (const [id, i] of [[room, side], [door.id, door.back]]) {
    const a = 2 * Math.PI * i / 7, d = maze.metrics.centerDistance;
    const blocked = maze.traceGeodesic(id, O, a, d, {respectDoors: true});
    assert.equal(blocked.status, 'blocked');
    assert.equal(blocked.reason, 'closed');
    assert.equal(blocked.id, id);
    assert.equal(blocked.roomId, null);
    assert.deepEqual(blocked.sides, [i]);
    close(blocked.distance, maze.metrics.inradius);
    assert.equal(maze.traceGeodesic(id, O, a, d).roomId, maze.neighbor(id, i).id);
  }
  const t = g.createTiling(), width = 0.4 * t.metrics.sideLength;
  for (const sign of [-1, 1]) {
    for (const [offset, status, reason] of [[0.1, 'complete', 'distance'],
        [0.2, 'ambiguous', 'door-post'], [0.25, 'blocked', 'outside-opening']]) {
      const edge = g.interpolate(t.vertices[0], t.vertices[1], 0.5 + sign * offset);
      const hit = t.traceGeodesic(t.root, O, g.bearing(O, edge), g.distance(O, edge) + 0.01,
        {respectDoors: true, doorWidth: width});
      assert.equal(hit.status, status);
      assert.equal(hit.reason, reason);
      if (status !== 'complete') close(g.distance(hit.point, edge), 0);
    }
  }
});

// Independent test in the Klein square {4,6}. Its corners are (±1,±1,√3)
// projectively. A line is represented by an exact covector over Z[√3].
// Every wall test is just the sign of the covector at two vertices.
function squareExitOracle(t, count) {
  const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
  const neg = a => [-a[0], -a[1]];
  const root3 = a => [3n * a[1], a[0]];
  const twice = a => add(a, a);
  function sign([a, b]) {
    if (a === 0n || b === 0n || (a > 0n) === (b > 0n)) {
      assert.notEqual(a + b, 0n, 'oracle encountered a vertex');
      return a + b > 0n;
    }
    return a * a > 3n * b * b ? a > 0n : b > 0n;
  }
  function rotate([x, y, t], n) {
    while (n-- > 0) [x, y] = [neg(y), x];
    return [x, y, t];
  }
  // The disk point (0,1/8) has Klein coordinates (0,16/65).
  // At angle 0 its geodesic line in the Klein model is horizontal.
  let line = [[0n, 0n], [65n, 0n], [-16n, 0n]], back = 2, id = t.root;
  const exits = [];
  for (let n = 0; n < count; ++n) {
    const [a, b, c] = line;
    const bits = [[a, neg(b)], [a, b], [neg(a), b], [neg(a), neg(b)]]
      .map(([x, y]) => sign(add(add(x, y), root3(c))));
    const edges = [0, 1, 2, 3].filter(i => bits[i] !== bits[(i + 1) % 4]);
    assert.equal(edges.length, 2);
    assert.ok(edges.includes(back));
    const side = edges.find(i => i !== back);
    exits.push(side);
    ({id, back} = t.neighbor(id, side));
    // Inverse transpose acts on line coefficients. Here cosh(2r)=2.
    const [x, y, z] = rotate(line, 4 - side);
    line = rotate([neg(add(twice(x), root3(z))), neg(y), add(root3(x), twice(z))], back);
  }
  return exits;
}

test('atlas trace | independent exact Klein-line oracle checks 97 distant exits', () => {
  const t = g.createTiling({p: 4, q: 6}), maxCrossings = 96;
  const ray = t.traceGeodesic(t.root, {x: 0, y: 1 / 8}, 0, 200, {maxCrossings});
  assert.equal(ray.status, 'limit');
  assert.equal(ray.reason, 'max-crossings');
  assert.equal(ray.roomId, null);
  assert.equal(ray.crossings.length, maxCrossings);
  assert.ok(ray.distance > 90);
  assert.ok(ray.precisionBits > 128);
  const observed = ray.crossings.map(x => x.side).concat(ray.sides);
  assert.deepEqual(observed, squareExitOracle(t, maxCrossings + 1));
});

test('atlas trace | replay a long ray using original inputs and reverse its discrete path', () => {
  const t = g.createTiling(), angle = 0.25, distance = 100;
  const full = t.traceGeodesic(t.root, O, angle, distance);
  assert.equal(full.status, 'complete');
  assert.equal(full.crossings.length, 107);
  const prefix = t.traceGeodesic(t.root, O, angle, 50);
  assert.equal(prefix.status, 'complete');
  assert.deepEqual(full.crossings.slice(0, prefix.crossings.length).map(e => e.id),
    prefix.crossings.map(e => e.id));
  const reverse = full.crossings.slice().reverse().map(e => e.back);
  assert.equal(t.walk(full.id, reverse), t.root);
  // Deliberate counterexample. Re-entering the rounded output changes the
  // initial data. Exponential divergence destroys geometric reversibility.
  const rounded = t.traceGeodesic(full.id, full.point, full.heading + Math.PI, distance);
  assert.notEqual(rounded.roomId, t.root);
});

test('atlas trace | exact axes, curvature scale, angular reduction and validation', () => {
  const t = g.createTiling({p: 4, q: 5}), d = t.metrics.centerDistance;
  const n = 90, run = t.traceGeodesic(t.root, O, 0, n * d);
  assert.equal(run.crossings.length, n);
  assert.equal(run.status, 'complete');
  close(g.distance(run.point, O), 0);
  for (let i = 0; i < n; ++i) {
    const item = run.crossings[i];
    assert.equal(item.side, i ? (run.crossings[i - 1].back + 2) % 4 : 0);
    close(item.distance, (i + 0.5) * d);
  }
  const G = g.create({curvature: -4}), s = G.createTiling({p: 4, q: 5});
  const scaled = s.traceGeodesic(t.root, O, 0, n * d / 2);
  assert.equal(run.roomId, scaled.roomId);
  assert.equal(run.tolerance, 2 * scaled.tolerance);
  for (const a of [Number.MAX_VALUE, -Number.MAX_VALUE, Math.PI * 5, Math.PI / 2]) {
    const small = t.traceGeodesic(t.root, O, a, 0.1, {tolerance: 0});
    close(g.distance(small.point, g.move(O, a, 0.1)), 0);
    close(g.wrapAngle(small.heading - g.wrapAngle(a)), 0);
    assert.equal(small.tolerance, 256 * Number.EPSILON * Math.cosh(t.metrics.circumradius));
  }
  // Avoid an absolute-only comparison here. A collapsed displacement
  // or a spurious direction on tiny inputs must not slip through.
  for (const h of [1e-50, 1e-100, 1e-300, 4 * Number.MIN_VALUE]) {
    const tiny = t.traceGeodesic(t.root, O, h, h);
    assert.equal(tiny.roomId, t.root);
    close(tiny.heading / h, 1, 1e-15);
    close(tiny.point.x / (h / 2), 1, 1e-15);
    if (h * h > 0) close(tiny.point.y / (h * h / 2), 1, 1e-15);
  }
  assert.equal(t.traceGeodesic(t.root, O, 0, Number.MAX_VALUE, {maxCrossings: 0}).status, 'limit');
  for (const opts of [{tolerance: -0.1}, {tolerance: d}, {doorWidth: -0.1},
    {doorWidth: 2 * t.metrics.sideLength}, {maxCrossings: 0.5}, {maxCrossings: -1}]) {
    assert.throws(() => t.traceGeodesic(t.root, O, 0, 1, opts), RangeError);
  }
  assert.throws(() => t.traceGeodesic(t.root, O, 0, 1, {respectDoors: 1}), TypeError);
  assert.throws(() => t.traceGeodesic(t.root, O, 0, 1, null), TypeError);
  assert.throws(() => t.traceGeodesic(t.root, O, 0, Infinity), TypeError);
  assert.throws(() => t.traceGeodesic(t.root, O, 0, -1), RangeError);
  assert.throws(() => t.traceGeodesic(t.root, O, NaN, 0), TypeError);
  assert.throws(() => t.traceGeodesic('unknown', O, 0, 0), RangeError);
  assert.throws(() => t.traceGeodesic(t.root, g.move(O, 0, d), 0, 0), RangeError);
  assert.throws(() => t.traceGeodesic(t.root, {x: 1, y: 0}, 0, 0), RangeError);
});
