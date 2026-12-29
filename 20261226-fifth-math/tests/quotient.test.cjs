'use strict';
// Fixed regular octagon quotients. Runtime geometry uses only public APIs.
// The exact integer checks below are independent, test-local oracles.
const test = require('node:test');
const assert = require('node:assert/strict');
const g = require('../geometry.js');
const O = g.origin, turn = Math.PI / 4;
const opposite = [4, 5, 6, 7, 0, 1, 2, 3];
const handles = [2, 3, 0, 1, 6, 7, 4, 5];
const mixed = [2, 4, 0, 6, 1, 7, 3, 5];
const mixedWithOpposite = [2, 5, 0, 6, 7, 1, 3, 4];
const representatives = [handles, mixed, mixedWithOpposite, opposite];
const cones = [1, 0, 3, 2, 5, 4, 7, 6];
const mod = n => ((n % 8) + 8) % 8;
function close(a, b, tol = 2e-10) {
  assert.ok(Math.abs(a - b) < tol, a + ' differs from ' + b);
}
function model(G, pair) {
  const t = G.createTiling({p: 8, q: 8}), r = t.metrics.inradius;
  const deck = pair.map((j, i) => {
    assert.notEqual(i, j);
    assert.equal(pair[j], i);
    const along = G.isometry(G.move(O, i * turn, 2 * r));
    return G.compose(along, G.rotation(O, mod(i + 4 - j) * turn));
  });
  const fold = deck.map(f => G.inverse(f));
  return {G, t, r, pair, deck, fold};
}
function cycles(pair) {
  const used = new Set(), result = [];
  for (let i = 0; i < 8; ++i) {
    if (used.has(i)) continue;
    const cycle = [];
    let v = i;
    do {
      assert.ok(!used.has(v));
      used.add(v);
      cycle.push(v);
      v = mod(pair[v] + 1);
    } while (v !== i);
    result.push(cycle);
  }
  return result;
}
function composite({G, deck}, word) {
  return word.reduce((D, i) => G.compose(D, deck[i]), G.isometry());
}
function sameFrame(G, F, H) {
  assert.equal(F.orientation, H.orientation);
  close(G.distance(F.point, H.point) * G.k, 0);
  close(G.wrapAngle(F.heading - H.heading), 0);
}

// All perfect matchings of eight labeled sides. Dihedral orbits here are
// orbits of marked polygons, not a claim of classification up to isometry.
function orbitKey(pair) {
  const keys = [];
  for (const sign of [1, -1]) {
    for (let d = 0; d < 8; ++d) {
      const relabeled = [];
      for (let i = 0; i < 8; ++i) relabeled[mod(d + sign * i)] = mod(d + sign * pair[i]);
      keys.push(relabeled.join(''));
    }
  }
  return keys.sort()[0];
}
function enumerateMatchings() {
  const orbits = new Map();
  let count = 0, smooth = 0;
  function visit(pair) {
    const i = pair.indexOf(-1);
    if (i < 0) {
      ++count;
      if (cycles(pair).length === 1) {
        ++smooth;
        const key = orbitKey(pair);
        orbits.set(key, (orbits.get(key) || 0) + 1);
        if (key !== opposite.join('')) assert.ok(pair.some((j, s) => mod(j - s) === 2));
      }
      return;
    }
    for (let j = i + 1; j < 8; ++j) {
      if (pair[j] !== -1) continue;
      pair[i] = j; pair[j] = i;
      visit(pair);
      pair[i] = pair[j] = -1;
    }
  }
  visit(Array(8).fill(-1));
  assert.equal(count, 105);
  assert.equal(smooth, 21);
  assert.deepEqual([...orbits.keys()].sort(), representatives.map(pair => pair.join('')));
  assert.deepEqual(representatives.map(p => orbits.get(p.join(''))), [4, 8, 8, 1]);
}

test('quotient | paired edges swap endpoints and sides, vertex links decide smoothness', () => {
  enumerateMatchings();
  for (const k of [0.5, 1, 2]) {
    const G = g.create({curvature: -k * k});
    for (const pair of [...representatives, cones]) {
      const m = model(G, pair), {t, r, fold, deck} = m, vs = t.vertices;
      close(Math.cosh(k * r), 1 + Math.SQRT2);
      close(k * t.metrics.sideLength, 2 * k * r);
      close(G.signedArea(vs) * k * k, 4 * Math.PI);
      for (let i = 0; i < 8; ++i) {
        const j = pair[i], F = fold[i], a = vs[i], b = vs[mod(i + 1)];
        assert.equal(F.orientation, 1);
        sameFrame(G, F, deck[j]);
        for (const f of [0, 0.19, 0.5, 0.86, 1]) {
          const x = G.interpolate(a, b, f);
          const y = G.interpolate(vs[mod(j + 1)], vs[j], f);
          close(G.distance(G.apply(F, x), y) * k, 0);
        }
        const enter = G.apply(F, G.move(O, i * turn, r + 0.01 / k));
        const leave = G.apply(F, G.move(O, i * turn, r - 0.01 / k));
        assert.equal(G.locatePoint(vs, enter).location, 'inside');
        assert.equal(G.locatePoint(vs, leave).location, 'outside');
        close(G.wrapAngle(G.applyAngle(F, a, 0) - (j - i - 6) * turn), 0);
      }
      const links = cycles(pair);
      if (pair === cones) assert.deepEqual(links.map(c => c.length), [4, 1, 1, 1, 1]);
      else {
        assert.equal(links.length, 1);
        assert.equal(links.length - 4 + 1, -2);
      }
      for (const word of links) {
        const f = G.inverse(composite(m, word)), start = vs[word[0]];
        close(G.distance(G.apply(f, start), start) * k, 0);
        close(G.wrapAngle(G.applyAngle(f, start, 0) - word.length * turn), 0);
        if (pair !== cones) sameFrame(G, f, G.isometry());
      }
    }
  }
});

// Encode G_word = F(id) R^shift. A quotient label s need not equal the
// corresponding side in the public, canonical covering chart F(id).
function address({t, pair}, word) {
  let id = t.root, shift = 0;
  for (const s of word) {
    const e = t.neighbor(id, mod(s + shift));
    id = e.id;
    shift = mod(e.back - pair[s]);
  }
  return {id, shift};
}
function fromAddress({t, pair}, target) {
  const word = [];
  let id = t.root, shift = 0;
  for (const i of t.shortestPath(id, target)) {
    const s = mod(i - shift), e = t.neighbor(id, i);
    word.push(s);
    id = e.id;
    shift = mod(e.back - pair[s]);
  }
  assert.equal(id, target);
  return {word, shift};
}
function deckChart(m, room) {
  const {shift} = fromAddress(m, room.id);
  return m.G.compose(room.transform, m.G.rotation(O, shift * turn));
}

test('quotient | a single quotient tile retains distinct lifts and chart rotations', () => {
  for (const pair of representatives) {
    const m = model(g, pair), {t, r, fold} = m;
    assert.deepEqual(address(m, cycles(pair)[0]), {id: t.root, shift: 0});
    assert.notEqual(address(m, [0, 1]).id, address(m, [1, 0]).id);
    for (const item of t.patch(t.root, 2)) {
      const {word, shift} = fromAddress(m, item.id);
      assert.deepEqual(address(m, word), {id: item.id, shift});
      sameFrame(g, deckChart(m, item), composite(m, word));
    }
    for (let s = 0; s < 8; ++s) {
      const ray = t.traceGeodesic(t.root, O, s * turn, 2 * r);
      assert.equal(ray.status, 'complete');
      assert.notEqual(ray.id, t.root);
      const {id, shift} = address(m, [s]);
      assert.equal(id, ray.id);
      close(g.distance(ray.point, O), 0);
      const angle = g.wrapAngle(ray.rotation - shift * turn);
      const physical = g.applyAngle(fold[s], m.deck[s].point, 0);
      close(g.wrapAngle(physical - angle), 0);
      close(g.wrapAngle(angle - (pair[s] - s - 4) * turn), 0);
      close(Math.abs(angle), (4 - Math.min(mod(pair[s] - s), mod(s - pair[s]))) * turn);
    }
  }
});

// Exact oracle in Z[xi] for xi^8=-1. Each pair [A,B] represents the top
// row [A, sqrt(2c)*B] of the SU(1,1) lift. There are no numerical thresholds.
const ID = [[1n, ...Array(7).fill(0n)], Array(8).fill(0n)];
const add = (a, b) => a.map((x, i) => x + b[i]);
function shiftZ(a, j) {
  const out = Array(8).fill(0n);
  for (let i = 0; i < 8; ++i) {
    const k = ((i + j) % 16 + 16) % 16;
    out[k % 8] = k < 8 ? a[i] : -a[i];
  }
  return out;
}
const timesC = a => add(a, add(shiftZ(a, 2), shiftZ(a, -2)));
function exact(pair, word) {
  return word.reduce(([A, B], i) => {
    const e = i + 4 - pair[i];
    const t = shiftZ(B, -2 * i);
    const C = timesC(add(A, add(t, t)));
    const D = add(shiftZ(A, 2 * i), timesC(B));
    return [shiftZ(C, e), shiftZ(D, -e)];
  }, ID);
}
function projectiveKey(matrix) {
  const a = matrix.flat(), sign = a.find(x => x !== 0n) < 0n ? -1n : 1n;
  return a.map(x => sign * x).join('/');
}
function nonpositive(x, y) {
  // x + y*sqrt(2) <= 0, with exact integer comparisons.
  return y >= 0n ? x <= 0n && x * x >= 2n * y * y :
    x <= 0n || x * x <= 2n * y * y;
}
test('quotient | independent cyclotomic matrices, vertex relation and half-trace gap', () => {
  for (const pair of representatives) {
    const m = model(g, pair), cycle = cycles(pair)[0], identity = projectiveKey(ID);
    assert.equal(projectiveKey(exact(pair, cycle)), identity);
    const toRoom = new Map(), fromRoom = new Map();
    function visit(word) {
      const mat = exact(pair, word), key = projectiveKey(mat), {id, shift} = address(m, word);
      if (toRoom.has(key)) assert.deepEqual(toRoom.get(key), {id, shift});
      if (fromRoom.has(id)) assert.equal(fromRoom.get(id), key);
      toRoom.set(key, {id, shift});
      fromRoom.set(id, key);
      const [A] = mat;
      const parity = mod(word.reduce((n, i) => n + i + 4 - pair[i], 0)) % 2;
      for (const row of mat) {
        for (let i = 1 - parity; i < 8; i += 2) assert.equal(row[i], 0n);
      }
      let T;
      if (parity === 0) {
        // T = a + b*sqrt(2)/2. Normalize the common matrix sign.
        const sign = A[0] < 0n ? -1n : 1n;
        const a = sign * A[0], b = sign * (A[2] - A[6]);
        if (key !== identity) {
          assert.ok(a >= 1n && b >= 1n);
          if (pair === opposite) assert.equal(b % 2n, 0n);
          // |a - b*sqrt(2)/2| <= 1, after clearing denominators.
          assert.ok((2n * a - 2n) ** 2n <= 2n * b * b);
          assert.ok((2n * a + 2n) ** 2n >= 2n * b * b);
        }
        T = Number(a) + Number(b) / Math.SQRT2;
      } else {
        const sign = A[1] < A[7] ? -1n : 1n;
        const a = sign * (A[1] - A[7]), b = sign * (A[3] - A[5]);
        assert.ok(a >= 2n && b >= 0n);
        assert.equal((a + b) % 2n, 1n);
        // |a*sin(pi/8) - b*cos(pi/8)| <= 1, squared and cleared.
        assert.ok(nonpositive(2n * (a * a + b * b) - 4n, b * b - a * a - 2n * a * b));
        T = Number(a) * Math.cos(turn / 2) + Number(b) * Math.sin(turn / 2);
      }
      close(Math.abs(g.toSU11(composite(m, word)).a.x), T, 2e-8);
      if (word.length < 3) for (let i = 0; i < 8; ++i) visit([...word, i]);
    }
    visit([]);
    assert.equal(toRoom.size, fromRoom.size);
    assert.equal(toRoom.size, 1 + 8 + 8 * 7 + 8 * 7 * 7);
    assert.deepEqual(address(m, [0, 2, ...cycle, 7]), address(m, [0, 2, 7]));
    assert.equal(projectiveKey(exact(pair, [0, 2, ...cycle, 7])),
                 projectiveKey(exact(pair, [0, 2, 7])));
  }
});

// The finite cover is an engineering cross-check. The proofs in the report
// bound all unexamined lifts analytically and do not rely on this clipping.
function candidates(m, X, Y) {
  const {G, t} = m;
  const rooms = t.cover(t.root, X, Math.min(G.distance(X,Y),t.metrics.centerDistance));
  return rooms.map(room => ({
    id: room.id,
    length: G.distance(X, G.apply(deckChart(m, room), Y)),
    uncorrected: G.distance(X, G.apply(room.transform, Y))
  })).sort((a, b) => a.length - b.length);
}
function quotientTurn(m, path, deck) {
  const G = m.G, end = path.at(-1);
  close(G.distance(G.apply(deck, path[0]), end) * G.k, 0);
  return G.applyAngle(G.inverse(deck), end, G.pathTransport(path, 0, false).heading);
}

test('quotient | sharp safe radius and first competing geodesic on each axis', () => {
  for (const k of [0.5, 1, 2]) {
    const G = g.create({curvature: -k * k});
    for (const pair of representatives) {
      const m = model(G, pair), F = m.deck[0], {a, b} = G.toSU11(F);
      const minimum = 1 + Math.SQRT2 * (pair === opposite ? 1 : 0.5);
      const ell = 2 * Math.acosh(minimum) / k;
      close(a.x, minimum);
      // In Klein coordinates this is the Euclidean midpoint of the two
      // ideal fixed points, hence an interior point on the invariant axis.
      const factor = a.y / (b.x * b.x + b.y * b.y);
      const P = G.fromKlein({x: -b.y * factor, y: b.x * factor});
      const Q = G.apply(F, P), angle = G.bearing(P, Q);
      close(G.distance(P, Q) * k, ell * k);
      close(quotientTurn(m, [P, Q], F), 0);
      for (const fraction of [0.25, 0.5, 0.75]) {
        const d = fraction * ell / 2;
        const X = G.move(P, angle, d), Y = G.move(P, angle + Math.PI, d);
        const direct = G.distance(X, Y), wrapped = G.distance(X, G.apply(F, Y));
        close(direct * k, 2 * d * k);
        close(wrapped * k, (ell - 2 * d) * k);
        assert.equal(direct + 1e-10 / k < wrapped, fraction < 0.5);
        assert.equal(wrapped + 1e-10 / k < direct, fraction > 0.5);
        if (pair === opposite) {
          const best = candidates(m, X, Y);
          close(best[0].length * k, Math.min(direct, wrapped) * k);
          if (fraction === 0.5) close(best[1].length * k, best[0].length * k);
        }
      }
    }
  }
});

test('quotient | two individually shortest arms, both curvature inversions biased', () => {
  const m = model(g, opposite), {r} = m;
  const a = 0.799, e = 0.35, C = Math.PI - e;
  const X = g.move(O, 0, a), Y = g.move(O, C, a);
  assert.ok(r / 2 < a && a < r);
  const plane = g.distance(X, Y), shortcut = g.distance(X, g.apply(m.deck[0], Y));
  const inner = g.distance(g.midpoint(O, X), g.midpoint(O, Y));
  const lower = Math.acosh(Math.cosh(2 * r) * Math.cosh(r - a) / Math.cosh(r)) - a;
  close(shortcut, g.sideSAS(2 * r - a, a, e));
  close(plane, 1.5776645670839207);
  close(shortcut, 1.5762071533882296);
  close(inner, 0.7873940846498488);
  close(lower, 1.6164452841789445);
  assert.ok(2 * a * Math.cos(e / 2) < 2 * inner && 2 * inner < shortcut &&
            shortcut < plane && plane < lower);
  const list = candidates(m, X, Y);
  assert.equal(list[0].id, m.t.neighbor(m.t.root, 0).id);
  close(list[0].length, shortcut);
  close(list[1].length, plane);
  for (const item of list.slice(2)) assert.ok(item.length >= lower);
  // Forgetting the chart rotation masks the real shortcut.
  close(Math.min(...list.map(v => v.uncorrected)), plane);
  close(g.inferCurvature(a, a, C, plane).curvature, -1);
  close(g.inferTwoScale(a / 2, inner, plane).curvature, -1);
  close(g.inferCurvature(a, a, C, shortcut).curvature, -0.5900048885203552);
  const two = g.inferTwoScale(a / 2, inner, shortcut);
  close(two.curvature, -0.4356800357923341);
  close(two.angle, 2.796451586262716);
  // Stronger shortcut. Even an upper bound below the flat chord suffices.
  const short = g.sideSAS(2 * r - 0.82, 0.82, 0.25);
  assert.ok(short < r && short < 2 * 0.82 * Math.cos(0.125));
  assert.throws(() => g.inferCurvature(0.82, 0.82, Math.PI - 0.25, short), RangeError);
});

test('quotient | closing the lift is wrong for a noncontractible loop, strips restore relative area', () => {
  for (const k of [1, 2]) {
    const G = g.create({curvature: -k * k}), m = model(G, opposite);
    const T = m.deck[0], u = k * m.r;
    close(quotientTurn(m, [O, T.point], T), 0);
    // In another pairing a diameter of the dual octagon separates two
    // one-holed tori. It is noncontractible, but has a filling on each side.
    const handleModel = model(G, handles), cycle = cycles(handles)[0];
    assert.deepEqual(cycle, [0, 3, 2, 1, 4, 7, 6, 5]);
    const half = cycle.slice(0, 4), D = composite(handleModel, half);
    assert.notEqual(address(handleModel, half).id, handleModel.t.root);
    assert.notEqual(projectiveKey(exact(handles, half)), projectiveKey(ID));
    const dual = cycle.map((_, i) => composite(handleModel, cycle.slice(0, i)).point);
    const R = handleModel.t.metrics.circumradius, center = handleModel.t.vertices[0];
    for (const point of dual) close(k * G.distance(center, point), k * R);
    close(k * G.distance(O, D.point), 2 * k * R);
    close(k * G.distance(G.midpoint(O, D.point), center), 0);
    close(quotientTurn(handleModel, [O, D.point], D), 0);
    const sideA = dual.slice(0, 5), sideB = [O, ...dual.slice(4).reverse()];
    close(k * k * G.signedArea(sideA), -2 * Math.PI);
    close(k * k * G.signedArea(sideB), 2 * Math.PI);
    for (const h of [-0.55, 0.55, Math.asinh(Math.PI / (4 * u))]) {
      const P = G.move(O, Math.sign(h) * Math.PI / 2, Math.abs(h) / k);
      const sh = Math.sinh(h), smooth = 2 * u * sh;
      for (const N of [1, 2, 8, 64]) {
        const line = Array.from({length: N + 1}, (_, i) =>
          G.apply(G.isometry(G.move(O, 0, 2 * m.r * i / N)), P));
        const measured = quotientTurn(m, line, T);
        const expected = 2 * N * Math.atan(Math.tanh(u / N) * sh);
        close(measured, expected);
        close(quotientTurn(m, [O, ...line, T.point], T), expected);
        close(G.holonomy([O, ...line, T.point]).rotation, expected);
        const error = 2 * u ** 3 * Math.abs(sh) * (1 + sh * sh) / (3 * N * N);
        assert.ok(Math.abs(measured - smooth) <= error + 1e-12);
        if (N === 1) {
          close(G.pathTransport(line, 0, true).heading, 0);
          assert.ok(Math.abs(measured) > 0.8);
          close(Math.sinh(G.distance(...line) * k / 2), Math.sinh(u) * Math.cosh(h));
        }
      }
    }
  }
});

test('quotient | scaling the metric is smooth, locking the physical octagon side makes a cone', () => {
  const {r} = model(g, opposite), fixed = 2 * r;
  for (const k of [0.5, 1, 2]) {
    const G = g.create({curvature: -k * k}), m = G.tilingMetrics(8, 8);
    close(m.sideLength * k, fixed);
    close(m.area * k * k, 4 * Math.PI);
    const R = Math.asinh(Math.sinh(k * fixed / 2) / Math.sin(Math.PI / 8)) / k;
    const locked = G.regularPolygonMetrics(8, R);
    close(locked.sideLength, fixed);
    close(locked.angle, 2 * Math.asin(Math.cos(Math.PI / 8) / Math.cosh(k * fixed / 2)));
    const defect = 2 * Math.PI - 8 * locked.angle;
    if (k === 1) close(defect, 0);
    else assert.equal(Math.sign(defect), Math.sign(k - 1));
    close(-k * k * locked.area + defect, -4 * Math.PI);
  }
});

// Independent certificate for the exact decimal experiment (not its rounded
// JS inputs). Integer endpoints scaled by 10^24. Products below are nonnegative.
test('quotient | outward rational bounds certify both misleading negative readings', () => {
  const scale = 10n ** 24n;
  function interval(lo, hi = lo) {
    const read = s => {
      const [a, b = ''] = s.split('.');
      assert.ok(b.length <= 24);
      return BigInt(a + b.padEnd(24, '0'));
    };
    return [read(lo), read(hi)];
  }
  const one = interval('1'), two = interval('2');
  const plus = (a, b) => [a[0] + b[0], a[1] + b[1]];
  const minus = (a, b) => [a[0] - b[1], a[1] - b[0]];
  const over = (a, d) => [a[0] / d, (a[1] + d - 1n) / d];
  function mul(a, b) {
    assert.ok(a[0] >= 0n && b[0] >= 0n);
    return over([a[0] * b[0], a[1] * b[1]], scale);
  }
  const sq = a => mul(a, a);
  const less = (a, b) => assert.ok(a[1] < b[0], a + ' overlaps ' + b);
  function root(a) {
    function floor(n) {
      let l = 0n, h = 3n * scale;
      assert.ok(0n <= n && n < h * h);
      while (h - l > 1n) {
        const m = (l + h) >> 1n;
        if (m * m > n) h = m;
        else l = m;
      }
      return l;
    }
    return [floor(a[0] * scale), floor(a[1] * scale) + 1n];
  }
  function series(x, odd, alternate = false) {
    assert.ok(x[0] >= 0n && x[1] <= 3n * scale);
    const square = sq(x);
    let term = odd ? x : one, sum = term;
    for (let j = 1; j <= 21; ++j) {
      const n = 2 * j + odd;
      term = over(mul(term, square), BigInt(n * (n - 1)));
      if (j < 21) sum = alternate && j % 2 ? minus(sum, term) : plus(sum, term);
    }
    // After the first omitted term the absolute ratio is < 1/2.
    return [sum[0] - 2n * term[1], sum[1] + 2n * term[1]];
  }
  const ch = x => series(x, 0), sh = x => series(x, 1), cos = x => series(x, 0, true);
  const a = interval('0.799'), e = interval('0.35'), ce = cos(e);
  const C = plus(one, root(two)), S = root(mul(two, C));
  const C2 = minus(mul(two, sq(C)), one), S2 = mul(two, mul(C, S));
  // cosh(kR) = C². Enclose the uniform center-packing bound without
  // evaluating acosh or relying on the floating cover's clipping.
  const four = interval('4'), three = interval('3'), U = sq(C);
  const triple = mul(U, minus(mul(four, sq(U)), three));
  const cross = mul(mul(two, C), root(plus(U, one)));
  const large = plus(mul(C, triple), mul(cross, minus(mul(four, sq(U)), one)));
  less(mul(interval('2524'), minus(C, one)), minus(large, one));
  less(minus(large, one), mul(interval('2525'), minus(C, one)));
  // A route through the unique quotient vertex gives d_M <= 2r.
  // cosh(kR + 3u) with cosh(kR)=U and cosh(u)=C.
  const smaller=plus(mul(mul(U,C),minus(mul(four,U),three)),
    mul(cross,minus(mul(four,U),one)));
  less(mul(interval('400'),minus(C,one)),minus(smaller,one));
  less(minus(smaller,one),mul(interval('401'),minus(C,one)));
  // Separate the two radial layers by their angular packing. Each
  // comparison is made on outward integer enclosures using pi < 22/7.
  const split=interval('2.51'), rootU=root(plus(U,one));
  const coshW=plus(mul(U,C2),mul(mul(S,rootU),S2));
  less(ch(three),C2);
  less(coshW,plus(mul(ch(three),ch(split)),mul(sh(three),sh(split))));
  less(plus(ch(three),sh(three)),minus(mul(two,C2),one));
  less(mul(interval('22'),sh(split)),mul(interval('63'),S));
  const farRatio=plus(mul(C2,rootU),mul(mul(two,C),U));
  less(mul(interval('22'),farRatio),interval('1232')); // 7*176
  less(ch(a), C);
  less(C, ch(mul(two, a)));
  const ca = ch(a), sa = sh(a);
  const c2a = minus(mul(C2, ca), mul(S2, sa)); // cosh(2u-a)
  const s2a = minus(mul(S2, ca), mul(C2, sa));
  const shortcut = minus(mul(c2a, ca), mul(mul(s2a, sa), ce)); // cosh(c_wrap)
  const armChord = x => plus(sq(ch(x)), mul(sq(sh(x)), ce));
  const inner = interval('0.78739408464', '0.78739408466');
  const outer = interval('1.57620715338', '1.57620715340');
  const plane = interval('1.57766456707', '1.57766456710');
  for (const [measured, range] of [[shortcut, outer], [armChord(a), plane],
    [armChord(over(a, 2n)), inner]]) {
    less(ch([range[0], range[0]]), measured);
    less(measured, ch([range[1], range[1]]));
  }
  less(mul(two, mul(a, cos(over(e, 2n)))), mul(two, inner));
  less(mul(two, inner), outer);
  less(outer, plane);
  less(plane, interval('1.6164'));
  const cuA = minus(mul(C, ca), mul(S, sa));
  less(mul(C, ch(plus(interval('1.6164'), a))), mul(C2, cuA));

  // Known angle and 1:2 scale equations, respectively. Existence of a
  // sign change is checked with integer endpoints, uniqueness in topic D.
  function known(k) {
    return minus(ch(mul(k, outer)), armChord(mul(k, a)));
  }
  function unknown(k) {
    const t = over(k, 2n);
    return minus(sh(mul(t, outer)), mul(two, mul(ch(mul(t, a)), sh(mul(t, inner)))));
  }
  assert.ok(known(interval('0.76811'))[0] > 0n);
  assert.ok(known(interval('0.76813'))[1] < 0n);
  assert.ok(unknown(interval('0.66005'))[0] > 0n);
  assert.ok(unknown(interval('0.66007'))[1] < 0n);
});
