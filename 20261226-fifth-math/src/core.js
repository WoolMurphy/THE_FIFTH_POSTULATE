// Public points are dimensionless Poincare disk coordinates. A physical tangent
// is expressed in the positively oriented orthonormal conformal frame, never
// in coordinate differentials. Keep the gap 1-|p|^2 accurate near the horizon.
const diskMath = (() => {
  const PI = Math.PI, TAU = 2 * PI;
  function finite(v, name = 'number') {
    if (!Number.isFinite(v)) throw new TypeError(name + ' must be a finite number');
    return v;
  }
  function vector(v, name = 'vector') {
    if (!v || !Number.isFinite(v.x) || !Number.isFinite(v.y)) {
      throw new TypeError(name + ' must have finite x and y');
    }
    return v;
  }
  function positive(value, name, allowZero = false) {
    finite(value, name);
    if (allowZero ? value < 0 : value <= 0) {
      throw new RangeError(name + (allowZero ? ' must be nonnegative' : ' must be positive'));
    }
    return value;
  }
  // Dekker splitting, used only for coordinates bounded by 1.
  function squareError(x, xx) {
    const z = 134217729 * x;
    const hi = z - (z - x), lo = x - hi;
    return ((hi * hi - xx) + 2 * hi * lo) + lo * lo;
  }
  function gap(x, y) {
    const xx = x * x, yy = y * y, s = xx + yy;
    if (s < 0.875 || s > 1.125) return 1 - s;
    const z = s - xx, err = (xx - (s - z)) + (yy - z);
    const head = (1 - s) - err, ex = squareError(x, xx), ey = squareError(y, yy);
    // Remove the larger product's low part first. At shallow incidence the
    // smaller term can be the entire residual after exact cancellation.
    return xx >= yy ? (head - ex) - ey : (head - ey) - ex;
  }
  function pointGap(p, label = 'disk point') {
    vector(p, label);
    const m = gap(p.x, p.y);
    if (!(m > 0)) throw new RangeError(label + ' must lie strictly inside the unit disk');
    return m;
  }
  function resultPoint(x, y, expectedGap) {
    const m = gap(x, y);
    if (!(m > 0)) {
      throw new RangeError('point is not representable in this disk chart. Recenter first');
    }
    if (expectedGap !== undefined &&
        (!(expectedGap > 0) || Math.abs(m - expectedGap) > expectedGap / 16)) {
      throw new RangeError('radial precision exhausted in this disk chart. Recenter first');
    }
    return {x, y};
  }
  function mappedPoint(v, ma, mb, dx, dy) {
    const m = ma * mb;
    return resultPoint(v.x, v.y, m / (m + dx * dx + dy * dy));
  }
  function wrap(a) {
    // Preserve tiny angles. Reducing huge arguments by % (2*Math.PI) loses
    // the significant bits in the remainder, use libm range reduction there.
    if (a >= -PI && a < PI) return a === 0 ? 0 : a;
    const b = Math.abs(a) < 8192 ? a % TAU : Math.atan2(Math.sin(a), Math.cos(a));
    return b >= PI ? b - TAU : b < -PI ? b + TAU : b === 0 ? 0 : b;
  }
  function unit(a) {
    if (a === 0) return {x: 1, y: 0};
    if (Math.abs(a) === PI) return {x: -1, y: 0};
    if (Math.abs(a) === PI / 2) return {x: 0, y: Math.sign(a)};
    return {x: Math.cos(a), y: Math.sin(a)};
  }
  function rotate(v, a) {
    if (a === 0) return {x: v.x, y: v.y};
    const r = unit(a);
    return {x: r.x * v.x - r.y * v.y, y: r.y * v.x + r.x * v.y};
  }
  // D = 1-conj(a)b. The squared chord identity avoids subtracting two
  // almost equal numbers. Cross products of differences help at short range.
  function denominator(a, b, ma, mb) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const re = 0.5 * (ma + mb + dx * dx + dy * dy);
    const cross = Math.abs(dx) + Math.abs(dy) < 0.5
      ? a.x * dy - a.y * dx : a.x * b.y - a.y * b.x;
    return {re, cross};
  }
  function divide(x, y, re, cross) {
    // (x+iy)/(re-i*cross)
    const m = re * re + cross * cross;
    return {x: (x * re - y * cross) / m, y: (y * re + x * cross) / m};
  }
  function relative(a, b, ma, mb) {
    if ((a.x === 0 && a.y === 0) || (b.x === 0 && b.y === 0)) {
      return {x: b.x - a.x, y: b.y - a.y};
    }
    const {re, cross} = denominator(a, b, ma, mb);
    return divide(b.x - a.x, b.y - a.y, re, cross);
  }
  function add(a, b, ma, mb) {
    if (a.x === 0 && a.y === 0) return {x: b.x, y: b.y};
    if (b.x === 0 && b.y === 0) return {x: a.x, y: a.y};
    // T_a(b). Preserve tiny motion in a remote chart by applying a small
    // increment. Use the direct numerator near T_a(-a), where terms cancel.
    const dx = a.x + b.x, dy = a.y + b.y;
    if (Math.abs(dx) + Math.abs(dy) < 0.5) {
      return relative({x: -a.x, y: -a.y}, b, ma, mb);
    }
    const t = divide(b.x, b.y, 1 + a.x * b.x + a.y * b.y, a.y * b.x - a.x * b.y);
    return {x: a.x + ma * t.x, y: a.y + ma * t.y};
  }
  function compensated(values) {
    let sum = 0, c = 0;
    for (const x of values) {
      const t = sum + x;
      c += Math.abs(sum) >= Math.abs(x) ? (sum - t) + x : (x - t) + sum;
      sum = t;
    }
    return sum + c;
  }
  function positionRoundoff(p, k) {
    const unit = (2 * Number.EPSILON / k) * (Math.abs(p.x) + Math.abs(p.y)) / pointGap(p);
    return Math.max(Number.MIN_VALUE, 2 * Number.MIN_VALUE / k, unit);
  }
  // Exact dyadic lift [X,Y,T] of a finite disk point, with optional W
  // such that [X,Y,T]/W lies on the future unit hyperboloid.
  const word = new DataView(new ArrayBuffer(8));
  function dyadic(x) {
    if (x === 0) return {n: 0n, d: 0};
    word.setFloat64(0, x);
    const v = word.getBigUint64(0), e = Number((v >> 52n) & 2047n);
    const mantissa = (v & ((1n << 52n) - 1n)) | (e ? 1n << 52n : 0n);
    return {n: x < 0 ? -mantissa : mantissa, d: e ? 1075 - e : 1074};
  }
  function homogeneous(p, includeScale = false) {
    const a = dyadic(p.x), b = dyadic(p.y), d = Math.max(a.d, b.d);
    const x = a.n << BigInt(d - a.d), y = b.n << BigInt(d - b.d), h = 1n << BigInt(d);
    const H = [2n * x * h, 2n * y * h, h * h + x * x + y * y];
    if (includeScale === true) H.push(h * h - x * x - y * y);
    return H;
  }
  function orientationOfLifts(a, b, c) {
    const det = a[0] * (b[1] * c[2] - b[2] * c[1]) +
      a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
    return det < 0n ? -1 : det > 0n ? 1 : 0;
  }
  return {PI, TAU, finite, positive, vector, gap, pointGap, resultPoint, mappedPoint, wrap,
          unit, rotate, denominator, divide, relative, add, compensated, positionRoundoff,
          homogeneous, orientationOfLifts, dyadic};
})();

function createCore(g) {
  const {k} = g;
  const {finite, vector, gap, pointGap, resultPoint, mappedPoint, wrap, unit, rotate,
         denominator, divide, relative, add} = diskMath;
  const origin = Object.freeze({x: 0, y: 0});
  function isPoint(p) {
    return !!p && Number.isFinite(p.x) && Number.isFinite(p.y) && gap(p.x, p.y) > 0;
  }
  function assertPoint(p) { pointGap(p); return p; }
  function orientation(a, b, c) {
    const lift = p => diskMath.homogeneous(assertPoint(p));
    return diskMath.orientationOfLifts(lift(a), lift(b), lift(c));
  }
  function wrapAngle(angle) { return wrap(finite(angle, 'angle')); }
  function metricScale(p) { return (2 / k) / pointGap(p); }
  function precision(p) {
    const m = pointGap(p);
    const radius = Math.hypot(p.x, p.y);
    return {
      gap: m, radialDistance: (2 / k) * Math.asinh(radius / Math.sqrt(m)),
      doubleUnit: (2 / k) * Number.EPSILON / m,
      floatUnit: (2 / k) * 2 ** -23 / m,
      kleinGap: (m / (2 - m)) ** 2
    };
  }
  function toKlein(p) {
    const m = pointGap(p);
    if (m / (2 - m) < Math.sqrt(2 * Number.EPSILON)) {
      throw new RangeError('Klein radius is unresolved. Recenter before conversion');
    }
    const f = 2 / (2 - m);
    return resultPoint(p.x * f, p.y * f, (m / (2 - m)) ** 2);
  }
  function fromKlein(q) {
    const s = Math.sqrt(pointGap(q, 'Klein point')), f = 1 / (1 + s);
    return resultPoint(q.x * f, q.y * f, 2 * s * f);
  }
  function toHyperboloid(p) {
    const m = pointGap(p), f = 2 / m;
    return {x: p.x * f, y: p.y * f, t: (2 - m) / m};
  }
  function fromHyperboloid(h) {
    vector(h, 'hyperboloid point');
    const t = finite(h.t, 't'), expected = Math.hypot(1, h.x, h.y);
    if (t < 1 || !Number.isFinite(expected) ||
        Math.abs(t - expected) > 64 * Number.EPSILON * expected) {
      throw new RangeError('expected the future unit hyperboloid (x,y,t)');
    }
    return resultPoint(h.x / (1 + t), h.y / (1 + t), 2 / (1 + t));
  }
  function lorentzDot(a, b) {
    vector(a); vector(b); finite(a.t, 'a.t'); finite(b.t, 'b.t');
    return a.x * b.x + a.y * b.y - a.t * b.t;
  }
  function toLocal(origin, p, heading = 0) {
    const m0 = pointGap(origin), m1 = pointGap(p);
    finite(heading, 'heading');
    const v = rotate(relative(origin, p, m0, m1), -heading);
    return mappedPoint(v, m0, m1, p.x - origin.x, p.y - origin.y);
  }
  function fromLocal(origin, q, heading = 0) {
    const m0 = pointGap(origin), m1 = pointGap(q);
    finite(heading, 'heading');
    const u = rotate(q, heading), v = add(origin, u, m0, m1);
    return mappedPoint(v, m0, m1, origin.x + u.x, origin.y + u.y);
  }
  function distance(a, b) {
    const ma = pointGap(a), mb = pointGap(b);
    const x = b.x - a.x, y = b.y - a.y;
    if (Math.abs(x) + Math.abs(y) < 2 ** -500) {
      return (2 ** -511 / k) * (Math.hypot(x * 2 ** 512, y * 2 ** 512) / Math.sqrt(ma * mb));
    }
    return (2 / k) * Math.asinh(Math.hypot(x, y) / Math.sqrt(ma * mb));
  }
  function bearing(a, b) {
    const ma = pointGap(a), mb = pointGap(b);
    if (a.x === b.x && a.y === b.y) throw new RangeError('bearing of coincident points');
    const {re, cross} = denominator(a, b, ma, mb);
    return wrap(Math.atan2(b.y - a.y, b.x - a.x) + Math.atan2(cross, re));
  }
  function signedAngle(a, vertex, b) {
    return wrap(bearing(vertex, b) - bearing(vertex, a));
  }
  function angleAt(a, vertex, b) { return Math.abs(signedAngle(a, vertex, b)); }
  function transportDelta(a, b) {
    const {re, cross} = denominator(a, b, pointGap(a), pointGap(b));
    return cross === 0 ? 0 : -2 * Math.atan2(cross, re);
  }
  function transportAngle(a, b, angle) {
    return wrap(wrapAngle(angle) + transportDelta(a, b));
  }
  function parallelTransport(a, b, v) {
    return rotate(vector(v), transportDelta(a, b));
  }
  function log(a, b) {
    const ma = pointGap(a), mb = pointGap(b);
    const x = b.x - a.x, y = b.y - a.y;
    const scale = Math.abs(x) + Math.abs(y) < 2 ** -500 ? 2 ** 512 : 1;
    const dx = x * scale, dy = y * scale, chord = Math.hypot(dx, dy);
    if (chord === 0) return {x: 0, y: 0};
    const {re, cross} = denominator(a, b, ma, mb);
    const d = (2 / k / scale) * Math.asinh(chord / Math.sqrt(ma * mb));
    const u = dx / chord, v = dy / chord, r = Math.hypot(re, cross);
    return {x: ((u * re - v * cross) / r) * d, y: ((v * re + u * cross) / r) * d};
  }
  function step(a, ma, ux, uy, s) {
    if (s === 0) return {x: a.x, y: a.y};
    const length = k * Math.abs(s);
    if (s < 0) { ux = -ux; uy = -uy; }
    const rho = Math.tanh(length * 0.5);
    const ax = a.x + ux, ay = a.y + uy;
    if (length > 1 && ax * ax + ay * ay < 0.25) {
      // When the ray points back into the chart, rho may round to 1 while
      // the true result is close to zero. Work in the ray-aligned frame.
      // c=Re(conj(u)*a), e=1+c, f=Im(conj(u)*a), tau=1-rho.
      const e = 0.5 * (ma + ax * ax + ay * ay), f = ux * ay - uy * ax;
      const tau = 2 / (Math.exp(length) + 1);
      const re = tau + e * rho, cross = f * rho;
      if (ma * tau * (2 - tau) < Number.EPSILON * 0.25 * (re * re + cross * cross)) {
        throw new RangeError('step result is beyond the disk chart. Recenter first');
      }
      const w = divide(e - tau, f, re, cross);
      return resultPoint(ux * w.x - uy * w.y, ux * w.y + uy * w.x,
        ma * tau * (2 - tau) / (re * re + cross * cross));
    }
    if (!(rho < 1)) {
      throw new RangeError('single step exceeds disk chart resolution. Subdivide and rebase');
    }
    const t = length > 16 ? 2 / (Math.exp(length) + 1) : 1 - rho;
    const mb = t * (1 + rho), b = {x: rho * ux, y: rho * uy};
    return mappedPoint(add(a, b, ma, mb), ma, mb, a.x + b.x, a.y + b.y);
  }
  function move(p, angle, s) {
    const m = pointGap(p), u = unit(finite(angle, 'angle'));
    return step(p, m, u.x, u.y, finite(s, 'distance'));
  }
  function exp(p, v) {
    const m = pointGap(p);
    vector(v);
    const s = Math.hypot(v.x, v.y);
    if (s === 0) return {x: p.x, y: p.y};
    return step(p, m, v.x / s, v.y / s, s);
  }
  // Lorentz interpolation works even if the endpoint is too far away to
  // represent in a chart centered at the other endpoint.
  function interpolate(a, b, fraction) {
    const ma = pointGap(a), mb = pointGap(b);
    const u = finite(fraction, 'fraction');
    if (u < 0 || u > 1) throw new RangeError('fraction must be in [0,1]');
    if (u === 0 || (a.x === b.x && a.y === b.y)) return {x: a.x, y: a.y};
    if (u === 1) return {x: b.x, y: b.y};
    const d = 2 * Math.asinh(Math.hypot(b.x - a.x, b.y - a.y) / Math.sqrt(ma * mb));
    const den = Math.sinh(d);
    const wa = (d < 1e-8 ? 1 - u : Math.sinh((1 - u) * d) / den) / ma;
    const wb = (d < 1e-8 ? u : Math.sinh(u * d) / den) / mb;
    const scale = 2 / (1 + wa * (2 - ma) + wb * (2 - mb));
    return resultPoint((wa * a.x + wb * b.x) * scale, (wa * a.y + wb * b.y) * scale, scale);
  }
  function midpoint(a, b) { return interpolate(a, b, 0.5); }
  function geodesic(a, b) {
    const d = distance(a, b), heading = bearing(a, b);
    const start = {x: a.x, y: a.y}, end = {x: b.x, y: b.y};
    return {distance: d, heading, arrivalHeading: transportAngle(a, b, heading),
      at(s) {
        finite(s, 'distance');
        return s >= 0 && s <= d ? interpolate(start, end, s / d) : move(start, heading, s);
      }};
  }
  function idealEndpoint(p, angle) {
    const m = pointGap(p), u = unit(finite(angle, 'angle'));
    // For |u|=1, T_p(u) = u * conj(1+conj(p)u)/(1+conj(p)u).
    // The phase formulation survives cancellation in the direct numerator.
    const {re, cross} = denominator({x: -p.x, y: -p.y}, u, m, 0);
    const v = rotate(u, 2 * Math.atan2(cross, re));
    const r = Math.hypot(v.x, v.y);
    return {x: v.x / r, y: v.y / r};
  }
  function pose(point = origin, heading = 0) {
    assertPoint(point);
    return {point: {x: point.x, y: point.y}, heading: wrapAngle(heading)};
  }
  function advance(state, distance, offset = 0) {
    const a = state.point, h = wrapAngle(state.heading);
    const point = move(a, h + wrapAngle(offset), distance);
    return {point, heading: transportAngle(a, point, h)};
  }
  function turn(state, angle) { return pose(state.point, wrapAngle(state.heading) + wrapAngle(angle)); }
  return {origin, isPoint, assertPoint, wrapAngle, metricScale, precision,
    toKlein, fromKlein, toHyperboloid, fromHyperboloid, lorentzDot, toLocal, fromLocal,
    distance, bearing, signedAngle, angleAt, orientation, transportDelta, transportAngle,
    parallelTransport, log, exp, move, interpolate, midpoint, geodesic, idealEndpoint,
    pose, advance, turn};
}
