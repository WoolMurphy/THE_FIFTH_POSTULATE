'use strict';

// Test-only reference implementation. It never imports the engine.
// Integer homogeneous Lorentz coordinates retain every bit of a binary64
// input, including the sign of 1 - x*x - y*y. See docs/audit.md.
const storage = new DataView(new ArrayBuffer(8));
const Q = 1n << 1074n;
const Q2 = Q * Q;
const bitLength = n => n.toString(2).length;
const ceilDiv = (n, d) => (n + d - 1n) / d;  // n >= 0, d > 0

function binary64(x) {
  if (!Number.isFinite(x)) throw new RangeError('finite binary64 required');
  storage.setFloat64(0, x);
  const bits = storage.getBigUint64(0);
  const exp = (bits >> 52n) & 2047n;
  const mantissa = bits & ((1n << 52n) - 1n);
  const a = exp ? ((1n << 52n) + mantissa) << (exp - 1n) : mantissa;
  return bits >> 63n ? -a : a;  // x = a / 2^1074
}

function floorLog2(n, d) {
  if (n <= 0n || d <= 0n) throw new RangeError('positive fraction required');
  let e = bitLength(n) - bitLength(d);
  if ((e >= 0 ? n < (d << BigInt(e)) : (n << BigInt(-e)) < d)) --e;
  return e;
}

// Convert an exact rational to the nearest binary64, ties to even. Scaling
// produces a significand of at most 53 bits, or an exact carry of 2^53.
function roundRatio(n, d) {
  if (d <= 0n) throw new RangeError('positive denominator required');
  if (n === 0n) return 0;
  if (n < 0n) return -roundRatio(-n, d);
  const shift = Math.max(-1074, floorLog2(n, d) - 52);
  if (shift > 971) return Infinity;
  if (shift < 0) n <<= BigInt(-shift);
  else d <<= BigInt(shift);
  let m = n / d;
  const twiceRemainder = 2n * (n % d);
  if ((twiceRemainder > d) || (twiceRemainder === d && (m & 1n))) ++m;
  return Number(m) * 2 ** shift;
}

function sqrtFloor(n) {
  if (n < 0n) throw new RangeError('negative radicand');
  if (n === 0n) return 0n;
  let x = 1n << BigInt(Math.ceil(bitLength(n) / 2));
  for (;;) {
    const y = (x + n / x) >> 1n;
    if (y >= x) return x;
    x = y;
  }
}

// 2 atanh(u), 0 <= u = n/d <= 1/3. Each endpoint is an integer in units
// of 2^(-bits). Every rounding is outward and the remaining positive tail
// is bounded by its first term times 1/(1-1/9) = 9/8.
function twiceAtanh(n, d, bits) {
  if (n < 0n || 3n * n > d) throw new RangeError('argument outside [0,1/3]');
  if (n === 0n) return [0n, 0n];
  const scale = 1n << BigInt(bits);
  let p0 = n * scale / d;
  let p1 = ceilDiv(n * scale, d);
  const r0 = p0 * p0 / scale;
  const r1 = ceilDiv(p1 * p1, scale);
  let s0 = 0n, s1 = 0n, j = 1n;
  const count = Math.ceil(bits / 3) + 2;
  for (let i = 0; i < count; ++i, j += 2n) {
    s0 += p0 / j;
    s1 += ceilDiv(p1, j);
    p0 = p0 * r0 / scale;
    p1 = ceilDiv(p1 * r1, scale);
  }
  s1 += ceilDiv(9n * p1, 8n * j);
  return [2n * s0, 2n * s1];
}

const log2Bounds = new Map();
function logRatioBounds(n, d, bits) {
  if (n < d || d <= 0n) throw new RangeError('log argument must be >= 1');
  const e = BigInt(floorLog2(n, d));
  const denominator = d << e;
  const [lo, hi] = twiceAtanh(n - denominator, n + denominator, bits);
  if (!e) return [lo, hi];
  if (!log2Bounds.has(bits)) log2Bounds.set(bits, twiceAtanh(1n, 3n, bits));
  const [b0, b1] = log2Bounds.get(bits);
  return [lo + e * b0, hi + e * b1];
}

// h, ex and ey share the positive denominator m. They are a future unit
// position and the orthonormal tangent basis pointing right and up.
function frame({ x, y }) {
  const a = binary64(x), b = binary64(y);
  const r2 = a * a + b * b;
  const m = Q2 - r2;
  if (m <= 0n) throw new RangeError('input outside the open disk');
  return {
    m,
    h: [2n * a * Q, 2n * b * Q, Q2 + r2],
    ex: [m + 2n * a * a, 2n * a * b, 2n * a * Q],
    ey: [2n * a * b, m + 2n * b * b, 2n * b * Q]
  };
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] - a[2] * b[2];

// cosh(k d) = A/B. Rather than acosh or asinh, enclose
// log((A + sqrt(A^2 - B^2))/B) / k by directed integer arithmetic.
// Return only when both bounds round to exactly the same IEEE-754 number.
function distance(a, b, k = 1) {
  if (!(k > 0 && Number.isFinite(k))) throw new RangeError('invalid k');
  const u = frame(a), v = frame(b);
  const A = -dot(u.h, v.h), B = u.m * v.m;
  return acoshRatio(A, B, k);
}

function acoshRatio(A, B, k) {
  if (!(A >= B && B > 0n)) throw new RangeError('acosh argument below one');
  if (A === B) return 0;
  const root = sqrtFloor((A - B) * (A + B));
  const bits = Math.max(192, 128 - floorLog2(A - B + root, B));
  const [lo] = logRatioBounds(A + root, B, bits);
  const [, hi] = logRatioBounds(A + root + 1n, B, bits);
  const den = binary64(k) << BigInt(bits);
  const l = roundRatio(lo * Q, den);
  const h = roundRatio(hi * Q, den);
  if (l !== h) throw new Error('reference bounds do not certify one rounding');
  return l;
}

// Independent active-set oracle for separated nondegenerate segments.
// It works with derivatives of ratios along projective chords. No
// normalized line, normal projection or nearest-distance comparison.
function closestSeparated(a, b, c, d, k = 1) {
  if (!(k > 0 && Number.isFinite(k))) throw new RangeError('invalid k');
  const [A, B, C, D] = [a, b, c, d].map(p => {
    const { h } = frame(p);
    const common = h[0] | h[1] | h[2];
    const shift = BigInt(bitLength(common & -common) - 1);
    return h.map(x => x >> shift);
  });
  const norm = p => -dot(p, p);
  // Derivative of L(X(t)) / sqrt(-<X(t),X(t)>) at t=0,
  // up to a positive factor. X(t)=(1-t)U+tV.
  const slope = (U, V, L) => norm(U) * L(V) + dot(U, V) * L(U);
  const cost = q => p => -dot(p, q);
  function stationary(U, V, L, clamp) {
    const m = slope(U, V, L), n = slope(V, U, L);
    if (clamp && m >= 0n) return U;
    if (clamp && n >= 0n) return V;
    if (m * n <= 0n) throw new Error('no interior stationary point');
    const sign = m < 0n ? -1n : 1n;
    return U.map((x, i) => sign * (n * x + m * V[i]));
  }
  function answer(kind, p, q) {
    // cosh(2kd)=2<P,Q>²/(<P,P><Q,Q>)-1. Enlarge the two integers
    // together to bound the square root tightly even on a small grid.
    const den = norm(p) * norm(q), num = 2n * dot(p, q) ** 2n - den;
    if (num <= den) throw new Error('expected positive separation');
    const scale = BigInt(192 + Math.max(0, -floorLog2(num - den, den)));
    return {kind, distance: acoshRatio(num << scale, den << scale, 2 * k)};
  }
  // Exact partial derivatives at a constrained endpoint. If both
  // partials point outwards, joint convexity implies optimality.
  for (const [p, r, u, v] of [[A,B,C,D], [B,A,C,D], [C,D,A,B], [D,C,A,B]]) {
    const q = stationary(u, v, cost(p), true);
    if (slope(p, r, cost(q)) >= 0n) return answer('endpoint', p, q);
  }
  // Both feet are interior. The signed sinh of the distance to the
  // opposite support is proportional to det(X,U,V)/sqrt(-<X,X>).
  const signed = (u, v) => x =>
    x[0] * (u[1] * v[2] - u[2] * v[1]) -
    x[1] * (u[0] * v[2] - u[2] * v[0]) +
    x[2] * (u[0] * v[1] - u[1] * v[0]);
  const p = stationary(A, B, signed(C, D), false);
  const q = stationary(C, D, signed(A, B), false);
  return answer('perpendicular', p, q);
}

// Exact components up to a common scale. Only atan2 and its input
// rounding use floating point. The displacement and transport formulas
// are unrelated to division of complex numbers in the disk.
function angleXY(x, y) {
  const scale = (x < 0n ? -x : x) + (y < 0n ? -y : y);
  if (!scale) throw new RangeError('undefined direction');
  return Math.atan2(roundRatio(y, scale), roundRatio(x, scale));
}

function bearing(a, b) {
  const p = frame(a), q = frame(b);
  return angleXY(dot(q.h, p.ex), dot(q.h, p.ey));
}

function transport(a, b) {
  const p = frame(a), q = frame(b);
  const factor = p.m * q.m - dot(p.h, q.h);
  const c = dot(p.ex, q.h);
  const component = basis => factor * dot(p.ex, basis) + c * dot(p.h, basis);
  return angleXY(component(q.ex), component(q.ey));
}

function klein(p) {
  const { h: [x, y, t] } = frame(p);
  return { x: roundRatio(x, t), y: roundRatio(y, t) };
}

function lorentz(p) {
  const { h: [x, y, t], m } = frame(p);
  return { x: roundRatio(x, m), y: roundRatio(y, m), t: roundRatio(t, m) };
}

// Exact oriented-side test, valid even when the projected Klein chord
// has endpoints that would round to identical binary64 coordinates.
function side(a, b, c) {
  const [x, y, z] = [a, b, c].map(p => frame(p).h);
  const determinant =
    x[0] * (y[1] * z[2] - z[1] * y[2]) -
    x[1] * (y[0] * z[2] - z[0] * y[2]) +
    x[2] * (y[0] * z[1] - z[0] * y[1]);
  return determinant < 0n ? -1 : determinant > 0n ? 1 : 0;
}

// Independent area estimate by Green's theorem in the Klein disk.
// Integrate the primitive (x dy - y dx)/(w (1+w)), w=sqrt(1-|x|^2).
// Composite 8-point Gauss-Legendre nodes in symmetric pairs. Intended
// only for polygons of moderate radius; see the tests' refinement check.
function kleinArea(points, k = 1, pieces = 8) {
  const nodes = [
    [0.18343464249564980494, 0.36268378337836198297],
    [0.52553240991632898582, 0.31370664587788728734],
    [0.79666647741362673959, 0.22238103445337447054],
    [0.96028985649753623168, 0.10122853629037625915]
  ];
  const path = points.map(klein);
  let total = 0;
  for (let i = 0; i < path.length; ++i) {
    const a = path[i], b = path[(i + 1) % path.length];
    const cross = a.x * b.y - a.y * b.x;
    const f = t => {
      const x = a.x + t * (b.x - a.x), y = a.y + t * (b.y - a.y);
      const w = Math.sqrt(1 - x * x - y * y);
      return 1 / (w * (1 + w));
    };
    let sum = 0;
    for (let j = 0; j < pieces; ++j) {
      const center = (j + 0.5) / pieces;
      for (const [x, weight] of nodes) {
        const dx = x / (2 * pieces);
        sum += weight * (f(center + dx) + f(center - dx));
      }
    }
    total += cross * sum / (2 * pieces);
  }
  return total / (k * k);
}

module.exports = {
  binary64, roundRatio, sqrtFloor, frame, dot, distance,
  bearing, transport, klein, lorentz, side, kleinArea, closestSeparated
};
