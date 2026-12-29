'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const g = require('../geometry.js');

const symbols = [[5, 4], [4, 5], [7, 3], [3, 7], [8, 3], [3, 8], [6, 5], [5, 6], [7, 7]];
function close(a, b, tolerance = 2e-11) {
  assert.ok(Math.abs(a - b) <= tolerance, a + ' differs from ' + b + ' by more than ' + tolerance);
}

test('tiling metrics | triangle identities, polygon area, duality and curvature scaling', () => {
  for (const [p, q] of symbols) {
    const unit = g.tilingMetrics(p, q);
    for (const k of [0.125, 1, 3]) {
      const G = g.create({ curvature: -k * k });
      const { metrics: m, vertices: vs } = G.createTiling({ p, q });
      const dual = G.tilingMetrics(q, p);
      assert.equal(vs.length, p);
      close(m.angle * q, 2 * Math.PI);
      close(m.sideLength, dual.centerDistance);
      close(m.circumradius, dual.circumradius);
      close(m.connectorClearance, dual.connectorClearance);
      close(m.connectorClearance * k, unit.connectorClearance);
      close(m.area * k * k, unit.area);
      close(m.inradius * k, unit.inradius);
      close(G.signedArea(vs) * k * k, unit.area);
      for (let i = 0; i < p; ++i) {
        const a = vs[i], b = vs[(i + 1) % p], c = vs[(i + 2) % p];
        close(G.distance(a, b), m.sideLength);
        close(G.angleAt(a, b, c), m.angle);
        close(G.distance(G.origin, a), m.circumradius);
        const midpoint = G.midpoint(a, b);
        close(G.distance(G.origin, midpoint), m.inradius);
        close(G.wrapAngle(G.bearing(G.origin, midpoint) - 2 * Math.PI * i / p), 0);
      }
    }
  }
});

test('tiling topology | opposite labels, q-cycles, exact return, endpoint and frame gluing', () => {
  for (const [p, q] of symbols) {
    const t = g.createTiling({ p, q });
    const anchor = t.walk(t.root, [1, 2, 1, 0, 2, 2, 1, 1]);
    for (const dir of [1, -1]) {
      for (let first = 0; first < p; ++first) {
        let id = anchor, side = first, chart = g.isometry();
        const visited = new Set();
        for (let k = 0; k < q; ++k) {
          assert.ok(!visited.has(id), 'vertex cycle returned too early');
          visited.add(id);
          const step = t.transition(id, side);
          assert.equal(step.transform.orientation, 1);
          const ret = t.neighbor(step.id, step.back);
          assert.deepEqual(ret, { id, back: side });
          const vs = t.vertices;
          for (let end = 0; end < 2; ++end) {
            const a = vs[(side + end) % p], b = vs[(step.back + 1 - end) % p];
            close(g.distance(g.apply(step.transform, a), b), 0);
          }
          chart = g.compose(step.transform, chart);
          id = step.id;
          side = (step.back + dir + p) % p;
        }
        assert.equal(id, anchor);
        assert.equal(side, first);
        close(g.distance(chart.point, g.origin), 0);
        close(chart.heading, 0);
      }
    }
  }
});

test('tiling holonomy | changing charts returns the same frame, transporting around q rooms does not', () => {
  for (const [p, q] of symbols) {
    const G = g.create({ curvature: -4 });
    const t = G.createTiling({ p, q });
    const dualArea = G.tilingMetrics(q, p).area;
    for (const turn of [1, -1]) {
      let id = t.root, side = 0, pose = G.pose(), chart = G.isometry();
      for (let k = 0; k < q; ++k) {
        const e = t.transition(id, side);
        const next = G.apply(G.inverse(e.transform), G.origin);
        const heading = G.transportAngle(pose.point, next, pose.heading);
        pose = G.applyPose(e.transform, { point: next, heading });
        chart = G.compose(e.transform, chart);
        id = e.id;
        side = (e.back + turn + p) % p;
      }
      assert.equal(id, t.root);
      close(chart.heading, 0);
      close(G.distance(G.origin, pose.point), 0);
      // Following the starting vertex (+1) is clockwise, hence positive holonomy.
      close(G.wrapAngle(pose.heading - turn * G.k ** 2 * dualArea), 0);
    }
  }
});

test('tiling clearance | continuous disk sweeps across two rooms with full and partial openings', () => {
  for (const [p, q] of symbols.concat([[5, 5], [6, 8], [8, 6]])) {
    const t = g.createTiling({ p, q });
    const m = t.metrics, vs = t.vertices;
    const shared = t.transition(t.root, 0);
    assert.equal(shared.back, 0);
    const other = g.inverse(shared.transform), boundary = [];
    for (let i = 1; i < p; ++i) {
      const a = vs[i], b = vs[(i + 1) % p];
      boundary.push([a, b], [g.apply(other, a), g.apply(other, b)]);
    }
    for (const fraction of [1, 0.6, 0.25]) {
      const walls = boundary.slice();
      const width = m.sideLength * fraction;
      if (fraction < 1) {
        const a = vs[0], b = vs[1];
        walls.push([a, g.interpolate(a, b, (1 - fraction) / 2)],
          [g.interpolate(a, b, (1 + fraction) / 2), b]);
      }
      const clearance = Math.min(width / 2, m.connectorClearance);
      const path = radius => g.sweepCircle(g.origin, 0, m.centerDistance, radius, walls);
      assert.equal(path(clearance * (1 - 1e-5)), null);
      assert.ok(path(clearance * (1 + 1e-5)));
    }
  }
});

test('tiling graph | exact non-root shortest paths, canonical parents and known shell counts', () => {
  const t = g.createTiling();
  assert.deepEqual(t.neighbor(t.root, 0), { id: 'F1/5/4/c', back: 0 });
  assert.equal(t.walk(t.root, [0, 1, 1, 0]), t.root);
  const counts = [];
  for (const { depth } of t.neighborhood(t.root, 5)) counts[depth] = (counts[depth] ?? 0) + 1;
  assert.deepEqual(counts, [1, 5, 15, 40, 105, 275]);
  for (const [p, q] of symbols) {
    const T = g.createTiling({ p, q });
    const start = T.walk(T.root, [2, 2, 1, 0, 1, 2, 1, 2, 2, 1, 1]);
    assert.equal(T.parent(T.root), null);
    for (const { id, depth } of T.neighborhood(start, 3)) {
      const path = T.shortestPath(start, id);
      assert.equal(path.length, depth);
      assert.equal(T.graphDistance(id, start), depth);
      assert.equal(T.walk(start, path), id);
      if (id === T.root) continue;
      const parent = T.parent(id);
      assert.equal(parent, T.neighbor(id, 0).id);
      assert.ok(parent.length < id.length);
      assert.equal(T.graphDistance(parent, T.root) + 1, T.graphDistance(id, T.root));
    }
  }
});

test('tiling maze | order-independent shared edges, spanning tree and optional loops', () => {
  for (const parentMode of ['canonical', 'seeded']) {
    const params = { p: 7, q: 3, seed: 'stairs', parentMode };
    const t = g.createTiling(params);
    const other = g.create({ curvature: -4 }).createTiling(params);
    const extra = g.createTiling({ ...params, loopProbability: 0.35 });
    const all = g.createTiling({ ...params, loopProbability: 1 });
    const rooms = t.neighborhood(t.root, 3);
    // Populate the other parent cache in a different order.
    for (const { id } of rooms.slice().reverse()) other.parent(id);
    let extraOpen = 0, extraClosed = 0;
    for (const { id } of rooms) {
      const parent = t.parent(id);
      if (id !== t.root) assert.ok(parent.length < id.length);
      assert.equal(parent, other.parent(id));
      let parentEdges = 0;
      for (let side = 0; side < 7; ++side) {
        const e = t.edge(id, side), reverse = t.edge(e.id, e.back);
        assert.equal(reverse.key, e.key);
        assert.equal(reverse.tree, e.tree);
        assert.equal(e.tree, parent === e.id || t.parent(e.id) === id);
        assert.equal(e.open, e.tree);
        assert.deepEqual(other.edge(id, side), e);
        const e2 = extra.edge(id, side);
        assert.equal(e2.open, extra.edge(e2.id, e2.back).open);
        assert.equal(e2.tree, e.tree);
        if (!e.tree && e2.open) ++extraOpen;
        if (!e.tree && !e2.open) ++extraClosed;
        if (e.id === parent && e.open) ++parentEdges;
        assert.equal(all.edge(id, side).open, true);
      }
      assert.equal(parentEdges, id === t.root ? 0 : 1);
    }
    assert.ok(extraOpen > 0 && extraClosed > 0);
  }
  // Odd q admits same-shell edges. A seeded tree need not be a BFS tree.
  const t = g.createTiling({ p: 7, q: 3, seed: 0, parentMode: 'seeded' });
  const room = t.neighbor(t.root, 1).id;
  assert.equal(t.graphDistance(t.root, room), 1);
  assert.equal(t.parent(room), t.neighbor(t.root, 0).id);
  assert.equal(t.edge(t.root, 1).open, false);
  assert.equal(t.neighborhood(t.root, 2, { passagesOnly: true }).find(e => e.id === room).depth, 2);
});

test('tiling local atlas | shared walls coincide, cover includes vertex fans and metric balls', () => {
  for (const [p, q] of [[5, 4], [7, 3], [3, 7], [4, 5]]) {
    const t = g.createTiling({ p, q });
    const center = t.walk(t.root, [0, 2, 1, 1, 2, 2]);
    const patch = t.patch(center, 3);
    const map = new Map(patch.map(r => [r.id, r.transform]));
    assert.equal(patch.length, map.size);
    assert.equal(t.cover(center, t.vertices[0], 0).length, q);
    for (const { id, transform } of patch) {
      for (let side = 0; side < p; ++side) {
        const e = t.transition(id, side);
        if (!map.has(e.id)) continue;
        const via = g.compose(map.get(e.id), e.transform);
        close(g.distance(via.point, transform.point), 0);
        close(g.wrapAngle(via.heading - transform.heading), 0);
      }
    }
    const view = g.move(g.origin, 0.24, t.metrics.inradius * 0.83);
    const radius = 1.53;
    const cover = t.cover(center, view, radius);
    const frames = cover.map(e => g.inverse(e.transform));
    for (let j = 0; j < 40; ++j) {
      const point = g.move(view, 2 * Math.PI * j / 40, j % 2 ? radius : radius / 2);
      assert.ok(frames.some(f => g.containsPoint(t.vertices, g.apply(f, point))));
    }
  }
});

test('tiling scale | fresh chart after 2048 steps, no distant disk coordinate needed', () => {
  const t = g.createTiling();
  const far = t.walk(t.root, new Uint8Array(2048).fill(2));
  assert.ok(far.length > 2048);
  assert.ok(g.createTiling().isRoom(far));
  assert.equal(t.graphDistance(t.root, far), 2048);
  assert.equal(t.shortestPath(far, t.root).length, 2048);
  const patch = t.patch(far, 2);
  assert.equal(patch.length, 21);
  assert.deepEqual(patch[0].transform, g.isometry());
  assert.equal(t.walk(far, new Uint8Array(2048)), t.root);
  const high = g.createTiling({ p: 1024, q: 1024 });
  const step = high.neighbor(high.root, 512);
  assert.ok(high.isRoom(step.id));
  assert.deepEqual(high.neighbor(step.id, step.back), { id: high.root, back: 512 });
});

test('tiling validation | unsupported symbols, noncanonical IDs, bad steps and budgets fail closed', () => {
  for (const [p, q] of [[3, 3], [4, 4], [3, 6], [6, 3], [5, 2], [3.1, 9], [1025, 4], [4, Infinity]]) {
    assert.throws(() => g.tilingMetrics(p, q), RangeError);
  }
  for (const options of [null, [], { parentMode: true }, { loopProbability: -0.1 }, { seed: {} }]) {
    assert.throws(() => g.createTiling(options));
  }
  const t = g.createTiling();
  for (const id of [null, 7, '', 'F1/7/3/', t.root + 'a', t.root + 'ac', t.root + 'cc',
    t.root + 'abacabcx', t.root + 'abc\n']) {
    assert.equal(t.isRoom(id), false);
    assert.throws(() => t.neighbor(id, 0), RangeError);
  }
  for (const step of [-1, 5, 1.5, NaN, '0']) assert.throws(() => t.neighbor(t.root, step), RangeError);
  assert.throws(() => t.walk(t.root, '123'), TypeError);
  assert.throws(() => t.patch(t.root, 2, { maxRooms: 20 }), RangeError);
  assert.throws(() => t.cover(t.root, g.origin, 100), RangeError);
  assert.throws(() => t.cover(t.root, g.origin, -1), RangeError);
  assert.throws(() => t.cover(t.root, g.origin, 1, { passagesOnly: true }), TypeError);
  assert.throws(() => t.cover(t.root, { x: 0.9, y: 0 }, 0.1), RangeError);
  assert.throws(() => t.neighborhood(t.root, 1.5), RangeError);
  assert.throws(() => { t.vertices[0].x = 0; }, TypeError);
});
