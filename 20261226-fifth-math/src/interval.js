// Directed floor/ceiling arithmetic. Each endpoint represents n / 2^bits.
// Shared by chart, motion, orbit and measurement proofs. No global
// rounding mode or approximate conversion influences an interval comparison.
function fixedIntervals(bits, retry) {
  const B = BigInt(bits), unit = 1n << B, one = [unit, unit], zero = [0n, 0n];
  const exact = n => [n, n];
  const neg = a => [-a[1], -a[0]];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
  const sub = (a, b) => [a[0] - b[1], a[1] - b[0]];
  const min = (a, b) => a < b ? a : b;
  const max = (a, b) => a > b ? a : b;
  const maxAbs = a => max(-a[0], a[1]);
  const floor = (x, y) => x >= 0n ? x / y : -((-x + y - 1n) / y);
  function scaled(a, n) {
    if (n >= 0) return [a[0] << BigInt(n), a[1] << BigInt(n)];
    const e = BigInt(-n);
    return [a[0] >> e, -((-a[1]) >> e)];
  }
  function timesInt(a, j) {
    return j >= 0n ? [a[0] * j, a[1] * j] : [a[1] * j, a[0] * j];
  }
  function overInt(a, j) {
    const d = BigInt(j);
    return [floor(a[0], d), -floor(-a[1], d)];
  }
  function mul(a, b) {
    const x = a[0] * b[0], y = a[1] * b[1], z = a[0] * b[1], w = a[1] * b[0];
    return [min(min(x, y), min(z, w)) >> B, -((-max(max(x, y), max(z, w))) >> B)];
  }
  function div(a, b) {
    if (b[0] <= 0n) throw retry;
    return [floor(a[0] << B, a[0] < 0n ? b[0] : b[1]),
           -floor((-a[1]) << B, a[1] < 0n ? b[1] : b[0])];
  }
  function isqrt(n) {
    if (!n) return 0n;
    let x = 1n << BigInt(Math.ceil(n.toString(2).length / 2));
    for (;;) {
      const y = (x + n / x) >> 1n;
      if (y >= x) return x;
      x = y;
    }
  }
  function sqrt(a) {
    if (a[0] <= 0n) throw retry;
    return [isqrt(a[0] << B), isqrt(a[1] << B) + 1n];
  }
  function input(x, y = 1) {
    const a = diskMath.dyadic(x), b = diskMath.dyadic(y);
    return scaled(exact(a.n * b.n), bits - a.d - b.d);
  }
  const grid = new DataView(new ArrayBuffer(8));
  function outward(n, up, extraBits = 0) {
    if (n === 0n) return 0;
    if (n < 0n) return -outward(-n, !up, extraBits);
    const precision = bits + extraBits;
    // Choose an exact binary64 grid, including the subnormal floor.
    const shift = Math.max(0, precision - 1074, n.toString(2).length - 53);
    const z = up ? -((-n) >> BigInt(shift)) : n >> BigInt(shift);
    if (z === 0n) return 0;
    const width = z.toString(2).length, e = shift-precision+width-1;
    if (e > 1023) return up ? Infinity : Number.MAX_VALUE;
    // Encode directly. No assumption about the library power function.
    // width=54 can only arise from carrying to exactly 2^53.
    const code = e < -1022 ? z << BigInt(shift-precision+1074)
      : (BigInt(e+1022) << 52n) + (z << BigInt(53-width));
    grid.setBigUint64(0,code);
    return grid.getFloat64(0);
  }
  return {B, unit, one, zero, exact, neg, add, sub, min, max, maxAbs, floor, outward,
    scaled, timesInt, overInt, mul, div, isqrt, sqrt, input};
}

function intervalTrig(I, bits, retry) {
  const {unit, one, zero, exact, neg, add, sub, maxAbs, floor, scaled, timesInt, overInt, mul} = I;
  // Machin's identity; every truncated alternating tail is no larger
  // than the first omitted term. extra covers very large radian inputs.
  function piAt(extra) {
    const s = unit << BigInt(extra);
    function atanInv(d) {
      let lo = 0n, hi = 0n, power = d;
      for (let i = 1n; ; i += 2n, power *= d * d) {
        const term = s / (i * power);
        if (i % 4n === 1n) { lo += term; hi += term + 1n; }
        else { lo -= term + 1n; hi -= term; }
        if (!term) return [lo, hi];
      }
    }
    return sub(scaled(atanInv(5n), 4), scaled(atanInv(239n), 2));
  }
  const pi = piAt(0);
  function sinCos(x) {
    // Here |x| <= pi/3 up to outward rounding.
    if (maxAbs(x) * 10n > 11n * unit) throw retry;
    const square = neg(mul(x, x));
    function series(term, odd) {
      let sum = term;
      for (let n = 2 + odd; ; n += 2) {
        term = overInt(mul(term, square), n * (n - 1));
        if (maxAbs(term) <= 2n) return add(sum, [-2n, 2n]);
        sum = add(sum, term);
      }
    }
    return [series(one, 0), series(x, 1)];
  }
  // Literal binary64 radians. halving is exact even for subnormals.
  function radians(angle, halves = 0) {
    if (angle === 0) return [one,zero];
    const a = diskMath.dyadic(angle);
    a.d += halves;
    const extra = Math.max(0, 56 - a.d);
    const halfPi = scaled(extra ? piAt(extra) : pi, -1);
    const x = scaled(exact(a.n), bits + extra - a.d);
    const turns = floor(x[0] + (halfPi[0] >> 1n), halfPi[0]);
    const residual = scaled(sub(x, timesInt(halfPi, turns)), -extra);
    const [c, s] = sinCos(residual);
    switch (Number(turns & 3n)) {
      case 0: return [c, s];
      case 1: return [neg(s), c];
      case 2: return [neg(c), neg(s)];
      default: return [s, neg(c)];
    }
  }
  function smallAtan(y) {
    if (maxAbs(y)*2n > unit) throw retry;
    const yy=neg(mul(y,y));
    let power=y, sum=y;
    for (let j=3; ; j+=2) {
      power=mul(power,yy);
      const term=overInt(power,j);
      if (maxAbs(term)<=2n) return add(sum,[-2n,2n]);
      sum=add(sum,term);
    }
  }
  return {pi, sinCos, radians, smallAtan};
}
