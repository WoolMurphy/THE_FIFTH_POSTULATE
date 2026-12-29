'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const g = require('../geometry.js');
function close(a, b, tol = 1e-10) {
  assert.ok(Math.abs(a - b) < tol, a + ' differs from ' + b);
}

function ring(t, start, sign) {
  const {p, q} = t.metrics, ids = [], sides = [], centers = [];
  let id = start, side = 1, atlas = g.isometry();
  for (let i = 0; i < q; ++i) {
    ids.push(id);
    sides.push(side);
    centers.push(atlas.point);
    const e = t.transition(id, side);
    atlas = g.compose(atlas, g.inverse(e.transform));
    id = e.id;
    side = (e.back + p + sign) % p;
  }
  assert.equal(id, start);
  return {ids, sides, centers};
}

// Independent continuous transport, with no modular edge formula.
// Place both centers in the old chart, carry a pointer along their geodesic,
// then express it in the new chart at the new center.
function carry(G, t, from, side, pointer) {
  const {transform} = t.transition(from, side);
  const end = G.apply(G.inverse(transform), G.origin);
  const transported = G.transportAngle(G.origin, end, pointer);
  return G.applyAngle(transform, end, transported);
}

test('pointer routes | actual directed parallel transport, curvature and full dual lattice', () => {
  for (const [p, q] of [[3, 7], [7, 3], [8, 3], [9, 3], [5, 4], [4, 5], [6, 6], [7, 7]]) {
    for (const k of [1, 2.5]) {
      const G = g.create({curvature: -k * k}), t = G.createTiling({p, q});
      const from = t.walk(t.root, [1, 2, 1]), full = G.holonomyLattice(p, q);
      const excess = p * q - 2 * (p + q);
      for (const sign of [-1, 1]) {
        const {ids, sides, centers} = ring(t, from, sign);
        const routes = t.pointerRoutes(from, ids, {passages: 'all'});
        assert.equal(routes.from, from);
        assert.equal(routes.modulus, 2 * p);
        assert.equal(routes.tick, Math.PI / p);
        assert.equal(routes.order, full.order);
        assert.equal(routes.step * routes.order, routes.modulus);
        assert.equal(routes.stateCount, q * routes.order);
        close(routes.step * routes.tick, full.quantum);
        assert.equal(routes.canReach(from, sign * excess), true);
        let angle = 0.421;
        for (let i = 0; i < q; ++i) angle = carry(G, t, ids[i], sides[i], angle);
        close(G.wrapAngle(angle - 0.421 - sign * excess * routes.tick), 0);
        close(G.holonomy(centers).rotation, sign * excess * routes.tick);
        const path = routes.shortestPath(from, sign * excess);
        assert.equal(path.length, full.order === 1 ? 0 : q);
        assert.equal(t.walk(from, path), from);
        if (full.order > 2) assert.deepEqual(path, sides);
      }
    }
  }
});

test('pointer routes | three-side discovery agrees with exhaustive undirected edge lists', () => {
  for (const [p, q, depth] of [[3, 7, 4], [7, 3, 3], [8, 3, 2], [9, 3, 2], [5, 4, 3],
    [4, 5, 3], [5, 5, 2], [13, 4, 2], [16, 3, 2], [31, 7, 1], [127, 3, 1]]) {
    const t = g.createTiling({p, q, parentMode: p <= 9 ? 'seeded' : 'canonical',
      loopProbability: 0.28, seed: 'pointer'});
    const start = t.walk(t.root, [1, 2, 1, 2, 1]);
    const raw = t.neighborhood(start, depth).map(v => v.id);
    const ids = raw.filter((_, i) => p < 100 ? i % 7 !== 2 : i < 5 || i === 17 || i === 18);
    const allowed = new Set(ids), expected = new Map();
    for (const from of ids) {
      for (let side = 0; side < p; ++side) {
        const e = t.edge(from, side);
        if (allowed.has(e.id) && from < e.id) expected.set(e.key, {from, side, ...e});
      }
    }
    function record(list) {
      const observed = new Map();
      t.pointerRoutes(start, list, {passages(e) {
        assert.ok(Object.isFrozen(e));
        assert.ok(e.from < e.id);
        assert.equal(observed.has(e.key), false);
        observed.set(e.key, e);
        return true;
      }});
      assert.deepEqual(observed, expected);
      return [...observed.keys()];
    }
    assert.deepEqual(record(ids), record(ids.slice().reverse().concat(start)));
  }
  // On {7,3} probing just {0,1}, or just {0,6}, would lose these edges.
  const t = g.createTiling({p: 7, q: 3});
  for (const [first, side, back] of [[1, 2, 6], [4, 5, 1]]) {
    const left = t.neighbor(t.root, first).id, right = t.neighbor(left, side);
    assert.equal(right.back, back);
    const r = t.pointerRoutes(left, [left, right.id], {passages: 'all'});
    assert.deepEqual(r.shortestPath(right.id, 7 + 2 * (back - side)), [side]);
  }
  // The source-side label is far from the three probes, even at maximal p.
  const wide = g.createTiling({p: 1024, q: 3}), u = wide.root;
  const ids = [u, wide.neighbor(u, 511).id, wide.neighbor(u, 512).id];
  const fan = wide.pointerRoutes(u, ids, {passages: 'all'});
  assert.equal(fan.order, g.holonomyLattice(1024, 3).order);
  assert.equal(fan.shortestPath(u, 1018).length, 3);
});

// Exhaustive lift oracle: inspect all p sides, measure transport geometrically,
// use all 2p possible directions per room and store complete side words. No
// spanning-tree phases, cycle gcd, three-side lemma or compressed coordinates.
function exhaustive(G, t, from, ids, permit) {
  const p = t.metrics.p, m = 2 * p;
  const records = new Map(ids.map(id => [id, new Array(m)])), graph = new Map();
  for (const id of ids) {
    const row = [];
    for (let side = 0; side < p; ++side) {
      const e = t.edge(id, side);
      if (!records.has(e.id) || !permit(e)) continue;
      const initial = 0.871, angle = G.wrapAngle(carry(G, t, id, side, initial) - initial);
      const label = Math.round(angle * p / Math.PI);
      close(angle, label * Math.PI / p);
      row.push({to: e.id, side, label});
    }
    graph.set(id, row);
  }
  records.get(from)[0] = [];
  const queue = [{id: from, tick: 0}];
  for (let i = 0; i < queue.length; ++i) {
    const {id, tick} = queue[i];
    for (const {to, side, label} of graph.get(id)) {
      const next = (tick + label + m) % m;
      if (records.get(to)[next] !== undefined) continue;
      records.get(to)[next] = [...records.get(id)[tick], side];
      queue.push({id: to, tick: next});
    }
  }
  return {records, count: queue.length};
}

test('pointer routes | exhaustive lifted BFS oracle agrees for every room and every tick', () => {
  for (const [p, q, depth] of [[3, 7, 3], [7, 3, 2], [5, 4, 2], [5, 5, 2], [6, 6, 3], [9, 3, 1]]) {
    const t = g.createTiling({p, q, parentMode: 'seeded', loopProbability: 0.31, seed: 'atlas'});
    const from = t.walk(t.root, [2, 1, 2, 1]);
    const ids = t.neighborhood(from, depth).map(x => x.id);
    for (const all of [false, true]) {
      const input = all ? ids : ids.filter((_, i) => i % 5 !== 2);
      const oracle = exhaustive(g, t, from, input, e => all || e.open);
      const opts = all ? {passages: 'all'} : {};
      const a = t.pointerRoutes(from, input, opts);
      const b = t.pointerRoutes(from, [...input].reverse(), opts);
      assert.equal(a.stateCount, oracle.count);
      assert.equal(a.stateCount, a.order * a.componentSize);
      assert.equal(a.step % (2 * p / g.holonomyLattice(p, q).order), 0);
      for (const id of input) {
        const row = oracle.records.get(id);
        const first = row.findIndex(Boolean);
        assert.equal(a.offset(id), first < 0 ? null : first);
        if (first >= 0) assert.equal(row.filter(Boolean).length, a.order);
        for (let i = 2 * p - 1; i >= 0; --i) {
          const expected = row[i] ?? null;
          assert.equal(a.canReach(id, i), !!expected);
          assert.deepEqual(a.shortestPath(id, i), expected);
          assert.deepEqual(b.shortestPath(id, i - 2 * p), expected);
        }
      }
      // BigInt normalization catches overflow if v.phase is subtracted first.
      for (const value of [Number.MAX_SAFE_INTEGER, Number.MIN_SAFE_INTEGER,
        Number.MAX_SAFE_INTEGER - 1, Number.MIN_SAFE_INTEGER + 1, -0]) {
        const m = BigInt(2 * p), index = Number(((BigInt(value) % m) + m) % m);
        for (const id of input) {
          assert.deepEqual(a.shortestPath(id, value), oracle.records.get(id)[index] ?? null);
        }
      }
    }
  }

  // Every static gate assignment on a three-triangle fan. The 128 masks
  // include isolated vertices, trees, holes and adjacent open face loops.
  const t = g.createTiling({p: 7, q: 3}), u = t.root;
  const neighbors = [0, 1, 2, 3].map(i => t.neighbor(u, i).id);
  const rooms = [u, ...neighbors];
  const gates = [...neighbors.map(v => key(u, v)),
    ...neighbors.slice(1).map((v, i) => key(neighbors[i], v))];
  for (let mask = 0; mask < 128; ++mask) {
    const doors = new Set(gates.filter((_, i) => mask & (1 << i)));
    const permit = e => doors.has(e.key);
    const ref = exhaustive(g, t, u, rooms, permit);
    const actual = t.pointerRoutes(u, rooms, {passages: permit});
    assert.equal(actual.stateCount, ref.count);
    for (const to of rooms) {
      for (let tick = 0; tick < 14; ++tick) {
        const expected = ref.records.get(to)[tick] ?? null;
        assert.equal(actual.canReach(to, tick), expected !== null);
        assert.deepEqual(actual.shortestPath(to, tick), expected);
      }
    }
  }
});

function key(a, b) { return [a, b].sort().join('|'); }
function loopKeys(ids) { return ids.map((id, i) => key(id, ids[(i + 1) % ids.length])); }

test('pointer routes | combining two restricted loops changes the gcd and the true optimum', () => {
  const t = g.createTiling({p: 9, q: 3}), u = t.root;
  const n = Array.from({length: 9}, (_, i) => t.neighbor(u, i).id);
  const ids = [u, ...n];
  const two = loopKeys([u, n[0], n[1], n[2]]);
  const three = loopKeys([u, n[4], n[5], n[6], n[7]]);
  const limited = keys => t.pointerRoutes(u, ids, {passages: e => keys.includes(e.key)});
  const a = limited(two), b = limited(three);
  assert.equal(a.step, 6);
  assert.equal(b.step, 9);
  assert.equal(a.shortestPath(u, 3), null);
  assert.equal(b.shortestPath(u, 3), null);
  const joined = [...two, ...three], both = limited(joined);
  joined.length = 0; // policies are evaluated at snapshot time
  assert.equal(both.modulus, 18);
  assert.equal(both.step, 3);
  assert.equal(both.order, 6);
  assert.equal(both.componentSize, 8);
  assert.equal(both.stateCount, 48);
  assert.equal(both.offset(n[3]), null);
  assert.equal(both.canReach(n[3], 0), false);
  assert.equal(both.shortestPath(n[3], 0), null);
  const path = both.shortestPath(u, 3);
  assert.deepEqual(path, [0, 8, 8, 0, 4, 8, 8, 8, 0]);
  assert.equal(t.walk(u, path), u);
  let id = u, pointer = 0;
  for (const side of path) {
    pointer = carry(g, t, id, side, pointer);
    id = t.neighbor(id, side).id;
  }
  close(pointer, Math.PI / 3);
  // Whole-face cost can be too low when doors are shut, or too high when
  // a shared edge disappears from the outer perimeter of adjacent faces.
  const lattice = g.holonomyLattice(9, 3);
  assert.equal(lattice.solve(1).edges, 3);
  assert.equal(lattice.solve(2).edges, 6);
  const all = t.pointerRoutes(u, ids, {passages: 'all'});
  assert.equal(all.shortestPath(u, 3).length, 3);
  assert.equal(all.shortestPath(u, 6).length, 4);
});

test('pointer routes | entrance corridors count twice and tree loops are trivial', () => {
  const t = g.createTiling(), {ids} = ring(t, t.root, 1);
  const start = t.neighbor(t.root, 3).id;
  assert.ok(!ids.includes(start));
  const doors = new Set([...loopKeys(ids), key(start, t.root)]);
  const routes = t.pointerRoutes(start, [start, ...ids], {passages: e => doors.has(e.key)});
  const path = routes.shortestPath(start, 2);
  assert.equal(path.length, 6);
  assert.equal(path.at(0), 0);
  assert.equal(path.at(-1), 3);
  assert.equal(t.walk(start, path), start);
  const forest = t.pointerRoutes(start, t.neighborhood(t.root, 3).map(r => r.id));
  assert.equal(forest.step, 10);
  assert.equal(forest.order, 1);
  assert.equal(forest.canReach(start, 2), false);
  assert.deepEqual(forest.shortestPath(start, -0), []);
  assert.equal(Object.is(forest.offset(start), -0), false);
  assert.equal(forest.offset(t.root), 1);
  assert.deepEqual(forest.shortestPath(t.root, -9), [0]);
});

test('pointer routes | deterministic cached budget prefix is not confused with impossibility', () => {
  const t = g.createTiling(), u = t.root;
  const a = t.neighbor(u, 0).id, b = t.neighbor(u, 1).id;
  const ids = Object.freeze([b, a, u, u]);
  const r = t.pointerRoutes(u, ids, {maxRooms: 4, maxStates: 2});
  assert.ok(Object.isFrozen(r));
  assert.equal(r.componentSize, 3);
  assert.equal(r.stateCount, 3);
  assert.equal(r.offset(a), 5);
  assert.equal(r.offset(b), 3);
  assert.equal(r.canReach(b, 3), true);
  assert.throws(() => r.shortestPath(b, 3), /maxStates/);
  assert.equal(r.shortestPath(b, 0), null);
  const path = r.shortestPath(a, 5);
  assert.deepEqual(path, [0]);
  path[0] = 3;
  assert.deepEqual(r.shortestPath(a, -5), [0]);
  assert.throws(() => r.shortestPath(b, 13), /maxStates/);
  const small = t.pointerRoutes(u, [u, a], {maxStates: 1});
  assert.deepEqual(small.shortestPath(u, 0), []);
  assert.throws(() => small.shortestPath(a, 5), RangeError);
  const complete = t.pointerRoutes(u, ids, {maxStates: 3});
  assert.deepEqual(complete.shortestPath(b, 3), [1]);
  assert.deepEqual(complete.shortestPath(a, 5), [0]);
});

test('pointer routes | rejected policies, noncanonical IDs, budgets and integer targets', () => {
  const t = g.createTiling(), u = t.root, v = t.neighbor(u, 2).id;
  const make = opts => t.pointerRoutes(u, [u, v], opts);
  for (const opts of [{maxStates: 0}, {maxStates: -1}, {maxStates: NaN}, {maxStates: 2.3},
      {maxRooms: 0}, {maxRooms: 1}, {maxRooms: Infinity}]) {
    assert.throws(() => make(opts), RangeError);
  }
  for (const opts of [null, [], {passages: null}, {passages: 'one-way'}, {passages: () => 1}]) {
    assert.throws(() => make(opts), TypeError);
  }
  assert.throws(() => make({passages() { throw new Error('policy failure'); }}), /policy failure/);
  assert.throws(() => t.pointerRoutes(u, [u, u], {maxRooms: 1}), RangeError);
  assert.throws(() => t.pointerRoutes(u, 'rooms'), TypeError);
  assert.throws(() => t.pointerRoutes(u, []), RangeError);
  assert.throws(() => t.pointerRoutes(v, [u]), RangeError);
  let calls = 0;
  assert.throws(() => t.pointerRoutes(u, [u, v, u + 'aa'], {
    passages() { ++calls; return true; }
  }), RangeError);
  assert.equal(calls, 0);
  const single = t.pointerRoutes(u, [u]);
  assert.equal(single.order, 1);
  assert.equal(single.stateCount, 1);
  assert.throws(() => single.offset(v), RangeError);
  assert.throws(() => single.canReach(v, 0), RangeError);
  assert.throws(() => single.shortestPath(v, 0), RangeError);
  for (const bad of [undefined, '0', 0.5, NaN, Infinity, 2 ** 53, -(2 ** 53)]) {
    assert.throws(() => single.canReach(u, bad), RangeError);
    assert.throws(() => single.shortestPath(u, bad), RangeError);
  }
});
