'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const g = require('../geometry.js');
const ref = require('../tools/audit-oracle.cjs');
const { PI } = Math;
const O = { x: 0, y: 0 };
const near = (x, y, t) =>
  assert.ok(Math.abs(x - y) <= t, x + ' vs ' + y + ' +/- ' + t);
const angleError = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

// Independent 3x3 recurrence. The production walk classifier uses a 2x2
// complex trace. Here we propagate a point and a basis in the ambient space.
function iterate(length, turn) {
  const c = Math.cosh(length), s = Math.sinh(length);
  const co = Math.cos(turn), si = Math.sin(turn);
  const apply = ([x, y, t]) => {
    const u = x * co - y * si;
    return [c * u + s * t, si * x + co * y, s * u + c * t];
  };
  let p = [0, 0, 1], e = [1, 0, 0];
  return function next() {
    p = apply(p);
    e = apply(e);
    const x = p[0] / (p[2] + 1), y = p[1] / (p[2] + 1);
    return { point: { x, y }, heading: Math.atan2(e[1] - y * e[2], e[0] - x * e[2]) };
  };
}

test('audit / Lorentz recurrences agree with all three trace regimes and both turn signs', () => {
  for (const k of [0.5, 2]) for (const sign of [-1, 1]) {
    const model = g.create({ curvature: -k * k });
    for (const [length, unsigned, kind] of [
      [0.32, 0.18, 'hyperbolic'], [0.9, 2 * Math.atan(Math.sinh(0.45)), 'parabolic'],
      [0.51, 1.9, 'elliptic']
    ]) {
      const turn = unsigned * sign, step = length / k;
      const next = iterate(length, turn);
      const classification = model.classifyWalk(step, turn);
      assert.equal(classification.kind, kind);
      let state = model.pose();
      for (let n = 1; n <= 23; ++n) {
        const expected = next();
        state = model.stepTurn(state, step, turn);
        near(state.point.x, expected.point.x, 1e-12);
        near(state.point.y, expected.point.y, 1e-12);
        near(angleError(state.heading, expected.heading), 0, 3e-11);
        near(model.walkDistance(step, turn, n), ref.distance(O, expected.point, k), 5e-11 / k);
      }
    }
  }
});

test('audit / elliptic star crossing counts match exact homogeneous orientation predicates', () => {
  for (const [p, q] of [[1, 3], [-1, 5], [2, 5], [-3, 8], [4, 11], [5, 12]]) {
    const walk = g.closedWalk(0.87, 3 * p, 3 * q);
    assert.equal(walk.period, q);
    assert.equal(walk.numerator, p);
    const n = iterate(walk.step, walk.turn);
    const vertices = [];
    for (let i = 0; i < q; ++i) {
      const a = walk.at(i), b = walk.at(i - q), source = i === 0 ? g.pose() : n();
      near(a.point.x, b.point.x, 1e-14);
      near(a.point.y, b.point.y, 1e-14);
      near(a.point.x, source.point.x, 3e-14);
      near(a.point.y, source.point.y, 3e-14);
      near(angleError(a.heading, source.heading), 0, 5e-14);
      vertices.push(a.point);
    }
    let proper = 0, first = Infinity;
    for (let i = 0; i < q; ++i) for (let j = i + 1; j < q; ++j) {
      const a = vertices[i], b = vertices[(i + 1) % q];
      const c = vertices[j], d = vertices[(j + 1) % q];
      const cross = ref.side(a, b, c) * ref.side(a, b, d) < 0 &&
        ref.side(c, d, a) * ref.side(c, d, b) < 0;
      assert.equal(walk.crosses(i, j), cross);
      if (cross) { ++proper; first = Math.min(first, j); }
    }
    assert.equal(proper, q * (Math.abs(p) - 1));
    assert.equal(proper, walk.crossings);
    assert.equal(first, Math.abs(p) === 1 ? Infinity : Math.floor(q / Math.abs(p)));
    near(walk.signedArea, ref.kleinArea(vertices, 1, 64), 1e-12);
    const hugeIndex = Number.MAX_SAFE_INTEGER;
    assert.deepEqual(walk.at(hugeIndex), walk.at(hugeIndex % q));
  }
});

test('audit / straight walks, retracing, critical escape and tiny-step split are distinct', () => {
  assert.equal(g.classifyWalk(0, 0.4).kind, 'stationary');
  assert.equal(g.walkDistance(0.3, 0, 100), 30);
  assert.equal(g.walkDistance(1, PI, 99), 1);
  assert.equal(g.walkDistance(1, -PI, 100), 0);
  const step = 1e-10;
  assert.equal(g.classifyWalk(step, 1.1 * step).kind, 'elliptic');
  assert.equal(g.classifyWalk(step, 0.9 * step).kind, 'hyperbolic');
  const s = 0.6, critical = g.criticalTurn(s);
  const d1 = g.walkDistance(s, critical, 100000);
  const d2 = g.walkDistance(s, critical, 200000);
  near(d2 - d1, 2 * Math.LN2, 1e-9);
  const hyper = g.classifyWalk(s, critical - 0.1);
  near(g.walkDistance(s, hyper.turn, 101) - g.walkDistance(s, hyper.turn, 100),
    hyper.translationLength, 1e-12);
});

test('audit / period perturbation has the predicted first-order closure slope', () => {
  const step = 1.2, k = 0.7, model = g.create({ curvature: -k * k });
  const { turn, period } = model.closedWalk(step, 2, 7);
  const u = 2 * PI / 7, x = k * step / 2;
  const slope = Math.sinh(x) * Math.cosh(x) * Math.sin(turn / 2) * period /
    (k * Math.sin(u) ** 2);
  const eps = 1e-6;
  const average = (model.walkDistance(step, turn - eps, period) +
    model.walkDistance(step, turn + eps, period)) / (2 * eps);
  near(average, slope, 5e-8);
});

test('audit / continued fractions minimize the exact binary64 rotation residual', () => {
  const divisor = 1n << 1074n;
  for (const [step, turn] of [
    [0.5, g.closedWalk(0.5, 1, 4).turn], [0.05, g.closedWalk(0.05, 1, 8).turn],
    [1, 1.7], [0.5, -1.95], [0.001, 0.003], [0.33, PI]
  ]) {
    const rho = g.classifyWalk(step, turn).rotationNumber;
    const binary = ref.binary64(Math.abs(rho));
    const residual = n => {
      const m = (binary * BigInt(n)) % divisor;
      return m > divisor / 2n ? divisor - m : m;
    };
    for (const max of [1, 2, 7, 37, 512]) {
      const answer = g.nearestWalkReturn(step, turn, max);
      const selected = residual(answer.steps);
      assert.ok(answer.steps >= 1 && answer.steps <= max);
      for (let n = 1; n <= max; ++n) assert.ok(selected <= residual(n));
    }
    const huge = g.nearestWalkReturn(step, turn, 1e12);
    const phase = ref.roundRatio(residual(huge.steps), divisor);
    const target = 2 * Math.asinh(Math.sinh(step / 2) *
      Math.sin(PI * phase) / Math.sin(PI * Math.abs(rho)));
    near(huge.distance, target, 1e-14 * target + Number.MIN_VALUE);
    assert.equal(huge.numericOnly, true);
    assert.ok(huge.phaseResolution >= 0);
  }
});

test('audit / unresolvable critical turns and symbolic designs stay distinguishable', () => {
  const critical = g.classifyWalk(70, g.criticalTurn(70));
  assert.equal(critical.criticalResolved, false);
  assert.equal(critical.nearCritical, true);
  assert.notEqual(critical.kind, 'parabolic');
  const back = g.classifyWalk(80, g.criticalTurn(80));
  assert.equal(back.criticalResolved, false);
  assert.equal(back.backtrack, true);
  const designed = g.closedWalk(80, 1, 3);
  assert.equal(designed.period, 3);
  assert.equal(designed.turnResolved, false);
  assert.deepEqual(designed.at(3), g.pose());
  assert.throws(() => g.closedWalk(1, '2', 7));
});

test('audit / scalar closure distance and inverse agree with elementary n=3,4 formulas', () => {
  for (const n of [3, 4]) for (const k of [0.25, 1, 2]) {
    const model = g.create({ curvature: -k * k });
    for (const x of [1e-12, 1e-7, 0.01, 0.6, 1.7, 7, 15, 30, 80, 150]) {
      const step = 2 * x / k;
      const y = Math.sinh(x) ** 3 * (n === 3 ? 1 : 2 * Math.SQRT2 * Math.cosh(x));
      const expected = 2 * Math.asinh(y) / k;
      near(model.closureDistance(step, n) / expected, 1, 2e-14);
      near(model.closureDistance(step, n, -2 * PI / n) / expected, 1, 2e-14);
      const fit = g.inferClosure(step, n, expected);
      near(fit.k / k, 1, 5e-13);
      assert.equal(fit.flatDistance, 0);
      assert.equal(fit.status, 'negative');
    }
  }
  // Near a nonzero flat chord a one-ulp residue cannot identify
  // curvature. For an exact Euclidean closing design the true flat
  // chord is zero and arbitrarily small positive signals still matter.
  const weak = g.closureDistance(1e-12, 3, PI / 3);
  assert.equal(g.inferClosure(1e-12, 3, weak, PI / 3).k, 0);
  assert.ok(g.closureDistance(5 / 3, 3, 2 * PI * 1e-16 / 3) <= 5);
  assert.equal(g.inferClosure(1, 5, 0).k, 0);
  assert.throws(() => g.inferClosure(1, 5, 5), RangeError);
  assert.throws(() => g.inferClosure(1, 5, 1, 0), RangeError);
  assert.throws(() => g.inferClosure(1, 5, 1, PI / 2), RangeError);
  assert.throws(() => g.inferClosure(1, 2, 1), RangeError);
});

test('audit / closure law across the trace transition agrees with independent matrix propagation', () => {
  for (const n of [3, 5, 8, 13]) for (const scale of [0.31, 0.74, 1]) {
    const turn = 2 * PI * scale / n;
    const criticalStep = 2 * Math.asinh(Math.tan(turn / 2));
    let last = 0;
    for (const x of [0.3, 0.85, 1, 1.1, 1.4]) {
      const step = x * criticalStep;
      const next = iterate(step, turn);
      let result;
      for (let j = 0; j < n; ++j) result = next();
      const expected = ref.distance(O, result.point);
      const measured = g.closureDistance(step, n, turn);
      near(measured, expected, 3e-11);
      near(g.inferClosure(step, n, expected, turn).k, 1, 1e-10);
      assert.ok(measured / step > last);
      last = measured / step;
    }
  }
  // The continuum limit of n steps is exp([[i*B, r],[r,-i*B]]).
  // The squared generator is scalar. This reaches huge n with no loop.
  for (const n of [1e12, Number.MAX_SAFE_INTEGER]) for (const B of [PI, PI / 2]) {
    for (const L of [1, 3.5, 2 * B, 13, 50]) {
      const r = L / 2, t = r * r - B * B, u = Math.sqrt(Math.abs(t));
      const coeff = u === 0 ? 1 : t < 0 ? Math.sin(u) / u : Math.sinh(u) / u;
      const target = 2 * Math.asinh(r * coeff), turn = 2 * B / n;
      near(g.closureDistance(L / n, n, turn), target, 5e-14);
      near(g.inferClosure(L / n, n, target, turn).k, 1, 2e-12);
    }
  }
});

test('audit / a turn beyond the safe interval aliases two distinct curvatures exactly', () => {
  // For n=3, step=1 and r in (0,7/9), 2r^3+2r^2-77r+49=0.
  // Let a=cos(turn/2), 4a²=(1-r)/2, x=asinh(1). Then
  // |sinh(x) U_2(a cosh x)|=r, and the same quantity at 2x equals
  // 2r*sqrt(1+r²). Their unscaled endpoint distances coincide.
  const r = 0.6547921200882854, x = Math.asinh(1);
  const angle = 2 * Math.acos(Math.sqrt((1 - r) / 2) / 2);
  assert.ok(angle > 2 * PI / 3 && angle < PI);
  const d = Math.asinh(r) / x;
  for (const k of [2 * x, 4 * x]) {
    const model = g.create({ curvature: -(k * k) });
    near(model.walkDistance(1, angle, 3), d, 2e-14);
    const next = iterate(k, angle);
    next(); next();
    near(ref.distance(O, next().point, k), d, 2e-11);
  }
  assert.throws(() => g.inferClosure(1, 3, d, angle), RangeError);
});
