'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const g = require('../geometry.js');

// Independent exact oracle. No production roots, descent tests or floating
// trigonometry. Compute the three-dimensional contragredient matrices over
// Z[X,Y] / (U_{p-1}(X/2), U_{q-1}(Y/2)). In the basis U_i U_j,
// multiplication by either variable is a nearest-neighbor sum.
function oracle(p, q) {
  const m = p - 1, n = q - 1;
  const stride = 3 * n, size = 3 * m * n;
  function addX(out, src) {
    for (let k = 0; k < size; ++k) {
      const val = src[k];
      if (val === 0n) continue;
      if (k >= stride) out[k - stride] += val;
      if (k + stride < size) out[k + stride] += val;
    }
  }
  function addY(out, src) {
    for (let k = 0; k < size; ++k) {
      const val = src[k];
      if (val === 0n) continue;
      const j = k % stride;
      if (j >= 3) out[k - 3] += val;
      if (j + 3 < stride) out[k + 3] += val;
    }
  }
  return function matrix(word) {
    const rows = [0, 1, 2].map(i => {
      const row = Array(size).fill(0n);
      row[i] = 1n;
      return row;
    });
    for (let k = word.length - 1; k >= 0; --k) {
      const i = word.charCodeAt(k) - 97, pivot = rows[i];
      if (i === 0) addX(rows[1], pivot);
      if (i === 1) { addX(rows[0], pivot); addY(rows[2], pivot); }
      if (i === 2) addY(rows[1], pivot);
      for (let j = 0; j < size; ++j) pivot[j] = -pivot[j];
    }
    return rows;
  };
}

test('tiling exact matrices | every sampled frame, side index and return index commute', () => {
  const symbols = [
    [3, 7], [7, 3], [3, 8], [8, 3], [3, 10], [10, 3],
    [4, 5], [5, 4], [5, 5], [4, 6], [6, 4], [6, 6], [5, 7], [7, 5], [8, 8]
  ];
  let checked = 0;
  for (const [p, q] of symbols) {
    const matrix = oracle(p, q), I = matrix('');
    for (const relator of ['aa', 'bb', 'cc', 'ab'.repeat(p), 'bc'.repeat(q), 'acac']) {
      assert.deepEqual(matrix(relator), I, 'oracle relator ' + relator);
    }
    assert.notDeepEqual(matrix('ca'), I);
    const t = g.createTiling({ p, q });
    function frame(id) {
      const w = id.slice(t.root.length);
      return w + (w.length % 2 ? 'a' : '');
    }
    // Exercise short cycles around both vertices, an outward ray, then a
    // path with changing side numbers. Every visited edge checks all 9 entries.
    for (let trial = 0; trial < 4; ++trial) {
      let id = t.root, back = 0;
      for (let k = 0; k < q + 3; ++k) {
        const side = trial === 0 ? (back + 1) % p :
          trial === 1 ? (back + p - 1) % p :
          trial === 2 ? (back + Math.floor(p / 2)) % p : (k * k + 3 * k + 1) % p;
        const next = t.neighbor(id, side);
        const left = frame(id) + 'ba'.repeat(side) + 'ca';
        const right = frame(next.id) + 'ba'.repeat(next.back);
        assert.deepEqual(matrix(left), matrix(right), id + ' through side ' + side);
        assert.ok(t.isRoom(next.id), next.id);
        ++checked;
        id = next.id;
        back = next.back;
      }
    }
  }
  assert.equal(checked, symbols.reduce((n, [, q]) => n + 4 * (q + 3), 0));
});
