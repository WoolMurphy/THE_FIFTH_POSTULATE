'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const g = require('../geometry.js');
const ref = require('../tools/audit-oracle.cjs');
const Q = 1n << 1074n, MAX = Number.MAX_SAFE_INTEGER;
const neg = ([a, b]) => [-b, -a];
const min = (a, b) => a < b ? a : b;
const max = (a, b) => a > b ? a : b;
function strictSign([a, b]) {
  if (a > 0n) return 1;
  if (b < 0n) return -1;
  throw new Error('reference precision insufficient');
}
function contains(box, [a, b], denominator, label) {
  assert.ok(ref.binary64(box[0]) * denominator <= a * Q &&
            ref.binary64(box[1]) * denominator >= b * Q, label + ' failed to enclose reference');
}

// Independent nearest integer residual: bracket r by consecutive Farey
// fractions a/b, c/d of order N. The final mediant decides which side
// has the smaller *unscaled* residual. No continued-fraction prefixes.
function neighbors(L, D, N) {
  // r lies strictly between L/D and (L+1)/D. Use the middle dyadic only
  // to construct the pair. Then verify on the full interval.
  const x = 2n * L + 1n, y = 2n * D;
  let a = 0n, b = 1n, c = 1n, d = 1n;
  while (b + d <= N) {
    const u = x * b - y * a, v = y * c - x * d;
    if (u > v) {
      const j = min(u / v, (N - b) / d);
      a += j * c; b += j * d;
    } else {
      const j = min(v / u, (N - d) / b);
      c += j * a; d += j * b;
    }
  }
  assert.equal(b * c - a * d, 1n);
  assert.ok(b <= N && d <= N && b + d > N);
  assert.ok(a * D <= b * L && (L + 1n) * d <= c * D);
  if ((b + d) * (L + 1n) <= (a + c) * D) return [a, b];
  assert.ok((b + d) * L >= (a + c) * D);
  return [c, d];
}

// This reference never computes pi, reduces by pi, takes arccos, or
// converts sqrt(-K) to a floating point number. At most 53 iterations
// of Chebyshev powering suffice even for the maximum supported horizon.
function arithmetic(model, turn, digits, extra = 0) {
  const A = ref.binary64(turn), k2 = ref.binary64(-model.curvature);
  const guard = Math.max(0, (A < 0n ? -A : A).toString(2).length - 1074);
  const bits = 512 + extra + 2 * (digits + guard), U = 1n << BigInt(bits);
  const product = ([x, y], [v, w]) => {
    const lo = min(min(x * v, x * w), min(y * v, y * w));
    const hi = max(max(x * v, x * w), max(y * v, y * w));
    return [lo >> BigInt(bits), -((-hi) >> BigInt(bits))];
  };
  const difference = ([a, b], [c, d]) => [a - d, b - c];
  const one = [U, U];
  const double = (a, b = a, subtrahend = one) => {
    const [x, y] = product(a, b);
    return [2n * x - subtrahend[1], 2n * y - subtrahend[0]];
  };

  // Evaluate cos or cosh from the exact dyadic square n/2^e. First
  // divide the argument by powers of two until |argument| <= 1/4.
  // For cosine, the signs along the doubling chain also give sin(turn).
  function even(n, e, circular) {
    if (!n) return { value: one, side: 0 };
    const halves = Math.max(0, Math.ceil((n.toString(2).length + 4 - e) / 2));
    const den = 1n << BigInt(e + 2 * halves);
    const z0 = n * U / den, z1 = (n * U + den - 1n) / den;
    let a = U, b = U, c = U, d = U;
    for (let j = 2n; ; j += 2n) {
      const div = j * (j - 1n) * U;
      c = c * z0 / div;
      d = (d * z1 + div - 1n) / div;
      // Remaining absolute tail < twice the first omitted term.
      if (d <= 1n) { a -= 2n; b += 2n; break; }
      if (circular && (j & 2n)) { a -= d; b -= c; }
      else { a += c; b += d; }
    }
    let value = [a, b], side = Math.sign(turn);
    for (let j = 0; j < halves; ++j) {
      if (circular) side *= strictSign(value);
      value = double(value);
    }
    if (circular) side *= strictSign(value);
    return { value, side };
  }
  const boost = (d, half = false) =>
    even(k2 * ref.binary64(d) ** 2n, 3 * 1074 + (half ? 2 : 0), false).value;
  function binaryAngle(H) {
    let t = H, L = 0n, digit = 0n;
    for (let j = 0; j < digits; ++j) {
      if (strictSign(t) < 0) digit ^= 1n;
      L = 2n * L + digit;
      t = double(t);
    }
    return L;
  }
  return { U, one, product, difference, double, even, boost, binaryAngle };
}

function audit(model, step, turn, maxSteps, maxBits = 512) {
  const result = model.proveWalk(step, turn, { maxSteps, maxBits });
  assert.equal(result.status, 'certified');
  assert.ok(result.bits >= 64 && result.bits <= maxBits);
  const N = BigInt(maxSteps), A = ref.binary64(turn);
  const digits = step > 0 && step < 2 ** -125 ? 768 : 352;
  const { U, one, product, difference, double, even, boost, binaryAngle } = arithmetic(model, turn, digits);
  const C = boost(step, true), turnHalf = even(A * A, 2 * 1074 + 2, true);
  const H = product(C, strictSign(turnHalf.value) > 0 ? turnHalf.value : neg(turnHalf.value));
  const gap = difference(H, one);
  contains(result.halfTraceGap, gap, U, 'half trace');
  const kind = step === 0 ? 'stationary' : strictSign(gap) > 0 ? 'hyperbolic' : 'elliptic';
  assert.equal(result.kind, kind);
  assert.equal(result.bounded, kind !== 'hyperbolic');
  assert.equal(result.positionPeriod, step === 0 ? 1 : null);
  assert.equal(result.framePeriod, step === 0 && turn === 0 ? 1 : null);
  const nearest = result.nearest;
  if (kind !== 'elliptic') {
    assert.equal(result.firstCrossing, null);
    assert.equal(result.rotationNumber, null);
    assert.deepEqual(nearest, { steps: 1, revolutions: null, distance: [step, step] });
    return result;
  }

  // If r=acos(|h|)/pi and b_j denotes its j-th binary digit, b_0=0,
  // the sign of cos(2^j pi r) is negative exactly for b_j XOR b_(j+1).
  const L = binaryAngle(H);
  const D = 1n << BigInt(digits);
  assert.ok(L > 0n && 2n * L < D);
  const sign = turnHalf.side;
  contains(result.rotationNumber, sign > 0 ? [L, L + 1n] : [-L - 1n, -L], D, 'signed rotation');
  const first = D / (L + 1n);
  if (first < N) assert.equal(first, (D - 1n) / L);
  assert.equal(result.firstCrossing, first < N ? Number(first) : null);
  const [p, q] = neighbors(L, D, N);
  assert.equal(nearest.steps, Number(q));
  assert.equal(nearest.revolutions, Number(BigInt(sign) * p));
  if (q === 1n) {
    assert.deepEqual(nearest.distance, [step, step]);
    return result;
  }

  // T_(2n+1) = 2 T_n T_(n+1) - T_1. Test each distance endpoint
  // against cosh(k d_q)-1 via a multiplication, avoiding small divisors.
  let a = one, b = H;
  for (const bit of q.toString(2)) {
    const middle = double(a, b, H);
    if (bit === '0') [a, b] = [double(a), middle];
    else [a, b] = [middle, double(b)];
  }
  const rhs = product(difference(double(C), one), difference(one, product(a, a)));
  const lhs = d => product(difference(boost(d), one), difference(one, product(H, H)));
  const [lo, hi] = nearest.distance;
  assert.ok(lo >= 0 && lo <= hi && hi <= step);
  assert.ok(lhs(lo)[1] < rhs[0] && lhs(hi)[0] > rhs[1], 'distance range misses the exact return');
  return result;
}

test('audit literal / stationary frames, literal full turn, straight axes and resonance', () => {
  for (const angle of [0, -1, 2 * Math.PI, -2 * Math.PI]) audit(g, 0, angle, MAX);
  for (const step of [1, 80, 700]) audit(g, step, 0, MAX);
  const tiny = audit(g, 2 ** -60, 2 * Math.PI, MAX);
  assert.equal(tiny.kind, 'elliptic');
  assert.ok(tiny.rotationNumber[1] < 0);
  assert.equal(audit(g, 1, 2 * Math.PI, MAX).kind, 'hyperbolic');
  assert.equal(audit(g, 76, Math.PI, MAX).kind, 'elliptic');
  assert.equal(audit(g, 77, Math.PI, MAX).kind, 'hyperbolic');
  const twice = audit(g, 1, Math.PI, 2);
  assert.equal(twice.firstCrossing, null);
  assert.ok(twice.nearest.distance[0] > 0);
  assert.equal(audit(g, 1, Math.PI, 3).firstCrossing, 2);
  const below = audit(g, 1, -Math.PI, MAX), above = audit(g, 1, Math.PI + 2 ** -51, MAX);
  assert.ok(below.rotationNumber[1] < 0 && above.rotationNumber[1] < 0);
  assert.equal(below.nearest.steps, 2);
  assert.ok(above.nearest.steps > 8e15);
});

test('audit literal / one binary64 ulp in turn or curvature changes the exact regime', () => {
  const critical = 0.9607621582674589, ulp = 2 ** -53;
  const other = g.create({ curvature: -(1 + Number.EPSILON) });
  assert.equal(other.k, g.k);
  assert.equal(audit(g, 1, critical - ulp, MAX).kind, 'hyperbolic');
  assert.equal(audit(g, 1, critical, MAX).kind, 'elliptic');
  assert.equal(audit(g, 1, critical + ulp, MAX).kind, 'elliptic');
  assert.equal(audit(other, 1, critical, MAX).kind, 'hyperbolic');
  // The product sqrt(-K)*step is really >700 in the second model.
  audit(g, 700, 1, MAX);
  assert.throws(() => other.proveWalk(700, 1), RangeError);
  const j = 889950384;
  assert.equal(audit(g, 1, critical, j).firstCrossing, null);
  assert.equal(audit(g, 1, critical, j + 1).firstCrossing, j);
});

test('audit literal / stored pentagram angles, tie changes, and crossing one edge sooner', () => {
  const star = g.closedWalk(1, 2, 5);
  assert.equal(star.period, 5);
  assert.equal(star.crossings, 5);
  for (const angle of [star.turn, -star.turn]) {
    const f = audit(g, 1, angle, 5);
    assert.equal(f.nearest.steps, 5);
    assert.equal(f.nearest.revolutions, Math.sign(angle) * 2);
    assert.ok(f.nearest.distance[0] > 0 && f.nearest.distance[1] < 3e-15);
    assert.equal(f.firstCrossing, 2);
  }
  // At symbolic 2/5 the 2- and 3-step returns are tied. These particular
  // consecutive binary64 literals straddle that tie, regardless of libm.
  const a = 2.586405579938002;
  assert.equal(audit(g, 1, a - 2 ** -51, 4).nearest.steps, 3);
  assert.equal(audit(g, 1, a, 4).nearest.steps, 2);
  const b = 1.4091901357462477;
  assert.equal(audit(g, 0.7, b, 5).firstCrossing, null);
  assert.equal(audit(g, 0.7, b, 6).firstCrossing, 5);
  assert.equal(audit(g, 0.7, b + 2 ** -52, 5).firstCrossing, 4);
});

test('audit literal / the last admissible Farey denominator can change abruptly', () => {
  const q = 1940611130183186;
  for (const angle of [1.7, -1.7]) {
    const a = audit(g, 1, angle, q - 1), b = audit(g, 1, angle, q);
    assert.equal(a.nearest.steps, 82911038298071);
    assert.equal(b.nearest.steps, q);
    assert.ok(b.nearest.distance[1] < a.nearest.distance[0]);
    const last = audit(g, 1, angle, MAX);
    assert.equal(last.nearest.steps, q);
    assert.equal(last.nearest.revolutions, Math.sign(angle) * 451821243060623);
  }
  for (const n of [1, 4, 19, 1024]) audit(g, 0.75, -1.83, n);
  for (const scale of [2 ** -40, 2 ** 34]) {
    const other = g.create({ curvature: -(scale ** 2) });
    assert.equal(audit(other, 1 / scale, 1.7, MAX).nearest.steps, q);
  }
});

test('audit literal / huge turns verified by repeated squaring without pi reduction', () => {
  const f = audit(g, 1, Number.MAX_VALUE, MAX);
  const reverse = audit(g, 1, -Number.MAX_VALUE, MAX);
  assert.equal(f.nearest.steps, 8837607983290271);
  assert.equal(f.nearest.revolutions, -reverse.nearest.revolutions);
  assert.equal(f.firstCrossing, 2);
  audit(g, 0.01, 2 ** 1023, MAX);
  audit(g, 1, -1e100, MAX);
  audit(g, 1, 1e20, MAX);
});

test('audit literal / fourth-order critical gap, precision exhaustion, and rejected ranges', () => {
  const s = 2 ** -120, z = 2 ** -280;
  assert.equal(audit(g, s, s * (1 - 2 ** -53), MAX).kind, 'hyperbolic');
  assert.equal(audit(g, s, s, MAX).kind, 'elliptic');
  const belowNormal = audit(g, z, z, MAX, 2048);
  assert.equal(belowNormal.kind, 'elliptic');
  assert.ok(belowNormal.halfTraceGap[0] < 0 && belowNormal.halfTraceGap[1] === 0);
  for (const [step, turn] of [[s, s], [1, 1.7]]) {
    const q = g.proveWalk(step, turn, { maxSteps: MAX, maxBits: 64 });
    assert.equal(q.status, 'inconclusive');
    assert.equal(q.reason, 'precision');
    assert.equal(q.bits, 64);
  }
  for (const opts of [{ maxSteps: 0 }, { maxSteps: 1.5 }, { maxSteps: MAX + 1 },
    { maxBits: 63 }, { maxBits: 2049 }, { maxBits: 200.1 }]) {
    assert.throws(() => g.proveWalk(1, 1.7, opts), RangeError);
  }
  assert.throws(() => g.proveWalk(-1, 0), RangeError);
  assert.throws(() => g.proveWalk(701, 0), RangeError);
  assert.throws(() => g.proveWalk(1, NaN));
});

test('audit literal / Farey angle margins via forward rotations, including below one turn ulp', () => {
  // Only the central cosine is supplied algebraically. At each proposed
  // perturbation d, use the angle addition law to recover the new trace,
  // then compare its binary angle digits with the exact boundary fraction.
  // This does not use pi, atan, or the production difference formula.
  const digits = 224, D = 1n << BigInt(digits);
  const { U, one, product, difference, even, boost, binaryAngle } = arithmetic(g, 0, digits, 1200);
  function sqrt([a, b]) {
    assert.ok(a >= 0n);
    const lo = ref.sqrtFloor(a * U), hi = ref.sqrtFloor(b * U);
    return [lo, hi * hi === b * U ? hi : hi + 1n];
  }
  const root5 = sqrt([5n * U, 5n * U]);
  const star = [(root5[0] - U) >> 2n, -((U - root5[1]) >> 2n)];
  for (const [step, p, q, limit, center] of [
    [1, 2, 5, 5, star], [1, -2, 5, 17, star],
    [700, 2, 5, MAX, star], [1, 1, 2, 2, [0n, 0n]]
  ]) {
    const f = g.closedWalk(step, p, q).returnWindow(limit);
    const C = boost(step, true), w2 = difference(product(C, C), product(center, center));
    for (const [label, sign] of [['lower', -1], ['upper', 1]]) {
      const side = f[label], dir = sign * Math.sign(p);
      const [raw, b] = side.rotation.split('/').map(BigInt);
      const a = raw * BigInt(Math.sign(p));
      assert.equal(a * BigInt(q) - b * BigInt(Math.abs(p)), BigInt(dir));
      assert.equal(b, BigInt(q) + BigInt(side.competingStep));
      assert.ok(side.margin[0] > 0 && side.margin[1] < 1.1);
      for (const [i, d] of side.margin.entries()) {
        const c = even(ref.binary64(d) ** 2n, 2 * 1074 + 2, true).value;
        const drift = sqrt(product(w2, difference(one, product(c, c))));
        const trace = difference(product(center, c), dir > 0 ? drift : neg(drift));
        const m = binaryAngle(trace);
        if ((i === 0) === (dir > 0)) assert.ok((m + 1n) * b <= a * D);
        else assert.ok(m * b >= a * D);
      }
    }
    assert.equal(f.safeTurnError, Math.min(f.lower.margin[0], f.upper.margin[0]));
  }
});
