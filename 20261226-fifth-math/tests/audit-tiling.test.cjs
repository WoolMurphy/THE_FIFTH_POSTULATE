'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const g = require('../geometry.js');

// Independent combinatorial oracle. Exhaustively partition all words of
// length <= depth by deletion of ss, involutive braid moves, and removal
// of a trailing a or b (stabilizer of the center). Tits' word property and
// parabolic reduction imply that no longer word is needed. This oracle uses
// neither floating coordinates nor the production small-root automaton.
function enumerate(p, q, depth) {
  const words = [''];
  for (let i = 0; words[i].length < depth; ++i) {
    for (const letter of 'abc') words.push(words[i] + letter);
  }
  const ranks = new Map(words.map((w, i) => [w, i]));
  const parent = Int32Array.from(words, (_, i) => i);
  function find(i) {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  }
  function unite(i, w) {
    let j = ranks.get(w);
    if (j === undefined) throw new Error('oracle escaped the enumerated ball');
    i = find(i);
    j = find(j);
    if (i < j) parent[j] = i;
    else if (i > j) parent[i] = j;
  }
  const rules = [['aa', ''], ['bb', ''], ['cc', ''], ['ac', 'ca']];
  for (const [length, pair] of [[p, 'ab'], [q, 'bc']]) {
    const repeated = pair.repeat(Math.ceil((length + 1) / 2));
    rules.push([repeated.slice(0, length), repeated.slice(1, length + 1)]);
  }
  for (const [i, w] of words.entries()) {
    if (w.endsWith('a') || w.endsWith('b')) unite(i, w.slice(0, -1));
    for (const [lhs, rhs] of rules) {
      for (let j = w.indexOf(lhs); j >= 0; j = w.indexOf(lhs, j + 1)) {
        unite(i, w.slice(0, j) + rhs + w.slice(j + lhs.length));
      }
    }
  }
  const normal = w => words[find(ranks.get(w))];
  return { words, normal };
}

const families = [[3, 7], [7, 3], [3, 8], [8, 3], [5, 4], [4, 5], [5, 5], [6, 6]];
test('audit / exhaustive Tits and stabilizer moves on all 78,728 short words', () => {
  let count = 0;
  for (const [p, q] of families) {
    const t = g.createTiling({ p, q });
    const { words, normal } = enumerate(p, q, 8);
    for (const w of words) {
      const expected = normal(w);
      assert.equal(t.isRoom(t.root + w), expected === w,
        'expected normal(' + t.root + w + ') = ' + expected);
      ++count;
      if (expected !== w || w.length === 0) continue;
      // Crossing the canonical side 0 removes the final c modulo the
      // stabilizer. The residual prefix may itself require reduction.
      assert.equal(t.parent(t.root + w), t.root + normal(w.slice(0, -1)));
    }
  }
  assert.equal(count, 78728);
});

function breadthFirst(t, source, depth) {
  const q = [source], d = new Map([[source, 0]]);
  for (let i = 0; i < q.length; ++i) {
    const u = q[i], radius = d.get(u);
    if (radius === depth) continue;
    for (let j = 0; j < t.metrics.p; ++j) {
      const v = t.neighbor(u, j).id;
      if (d.has(v)) continue;
      q.push(v);
      d.set(v, radius + 1);
    }
  }
  return d;
}

test('audit / shortestPath and graphDistance agree with BFS, including odd-valence ties', () => {
  for (const [p, q] of families) {
    const t = g.createTiling({ p, q, seed: 171, parentMode: 'seeded' });
    const away = t.walk(t.root, [1, p - 1, 1, 1, p - 1, 2, 1, 2, 2]);
    for (const source of [t.root, away]) {
      const expected = breadthFirst(t, source, p <= 5 ? 4 : 3);
      for (const [dest, distance] of expected) {
        if (source === t.root) {
          const cCount = [...dest.slice(t.root.length)].filter(s => s === 'c').length;
          assert.equal(cCount, distance);
        }
        const path = t.shortestPath(source, dest);
        assert.equal(path.length, distance);
        assert.equal(t.walk(source, path), dest);
        assert.equal(t.graphDistance(source, dest), distance);
        assert.equal(t.graphDistance(dest, source), distance);
      }
    }
  }
});
