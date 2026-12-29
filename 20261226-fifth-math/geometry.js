/* THE FIFTH POSTULATE | FP.geometry | 20261226-fifth-math
 * Generated from src/ by node tools/build.cjs. No runtime dependencies. */
(function installGeometry(root) {
'use strict';

// ---- src/core.js ----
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

// ---- src/isometries.js ----
// Store an isometry as the image of a based orthonormal frame. Product order
// is the same as function composition. Reflection is conjugation at the input.
function createIsometries(g) {
  const {finite, vector, pointGap, resultPoint, mappedPoint, wrap, unit, rotate, denominator, add} = diskMath;
  function parity(sign) {
    if (sign !== 1 && sign !== -1) throw new RangeError('orientation must be +1 or -1');
    return sign;
  }
  function isometry(point = g.origin, heading = 0, orientation = 1) {
    return {...g.pose(point, heading), orientation: parity(orientation)};
  }
  function check(f) {
    const m = pointGap(f.point, 'frame origin');
    finite(f.heading, 'frame heading'); parity(f.orientation);
    return m;
  }
  function image(f, p, needAngle) {
    const m = check(f), n = pointGap(p);
    const v = rotate({x: p.x, y: f.orientation * p.y}, f.heading);
    const z = add(f.point, v, m, n);
    const point = mappedPoint(z, m, n, f.point.x + v.x, f.point.y + v.y);
    if (!needAngle) return point;
    const {re, cross} = denominator({x: -f.point.x, y: -f.point.y}, v, m, n);
    return {point, shift: wrap(f.heading + 2 * Math.atan2(cross, re))};
  }
  function apply(f, p) { return image(f, p, false); }
  function applyAngle(f, p, angle) {
    return wrap(image(f, p, true).shift + f.orientation * g.wrapAngle(angle));
  }
  function applyVector(f, p, v) {
    const {shift} = image(f, p, true);
    vector(v);
    return rotate({x: v.x, y: v.y * f.orientation}, shift);
  }
  function applyPose(f, state) {
    const {point, shift} = image(f, state.point, true);
    return {point, heading: wrap(shift + f.orientation * g.wrapAngle(state.heading))};
  }
  function compose(outer, inner) {
    const state = applyPose(outer, inner);
    return {...state, orientation: outer.orientation * parity(inner.orientation)};
  }
  function inverse(f) {
    const ma = check(f);
    const p = rotate({x: -f.point.x, y: -f.point.y}, -f.heading);
    resultPoint(p.x, p.y, ma);
    return isometry({x: p.x, y: p.y * f.orientation}, -f.orientation * f.heading, f.orientation);
  }
  function mapFrame(from, to, orientation = 1) {
    return compose(isometry(to.point, to.heading, orientation),
                   inverse(isometry(from.point, from.heading)));
  }
  function translation(a, b) {
    return mapFrame({point: a, heading: 0}, {point: b, heading: g.transportDelta(a, b)});
  }
  function rotation(center, angle) {
    return mapFrame({point: center, heading: 0}, {point: center, heading: angle});
  }
  function reflectLine(a, b) {
    const p = {point: a, heading: g.bearing(a, b)};
    return mapFrame(p, p, -1);
  }
  // B(p) = [[I + vv^T/(t+1), v], [v^T,t]] for H(p) = (v,t).
  // Multiply on the right by diag(R(heading) diag(1,orientation),1).
  function toLorentzMatrix(f) {
    check(f);
    const {x, y, t} = g.toHyperboloid(f.point);
    const r = unit(f.heading), c = r.x, s = r.y, e = f.orientation;
    const a = 1 + x * f.point.x, b = x * f.point.y, d = 1 + y * f.point.y;
    return new Float64Array([a * c + b * s, e * (b * c - a * s), x,
                             b * c + d * s, e * (d * c - b * s), y,
                             x * c + y * s, e * (y * c - x * s), t]);
  }
  function fromLorentzMatrix(m) {
    if (!m || m.length !== 9) throw new TypeError('expected a row-major 3x3 matrix');
    for (let i = 0; i < 9; i++) finite(m[i], 'matrix entry');
    const p = g.fromHyperboloid({x: m[2], y: m[5], t: m[8]});
    const cx = m[0] - p.x * m[6], cy = m[3] - p.y * m[6];
    const dx = m[1] - p.x * m[7], dy = m[4] - p.y * m[7];
    const det = cx * dy - cy * dx;
    const tol = 256 * Number.EPSILON * m[8];
    if (tol > 1e-4 || Math.abs(Math.abs(det) - 1) > tol ||
        Math.abs(Math.hypot(cx, cy) - 1) > tol ||
        Math.abs(Math.hypot(dx, dy) - 1) > tol || Math.abs(cx * dx + cy * dy) > tol ||
        Math.abs(m[6] - (p.x * m[0] + p.y * m[3]) * (m[8] + 1) / m[8]) > tol ||
        Math.abs(m[7] - (p.x * m[1] + p.y * m[4]) * (m[8] + 1) / m[8]) > tol) {
      throw new RangeError('matrix is not a resolvable future-preserving Lorentz isometry');
    }
    return isometry(p, Math.atan2(cy, cx), Math.sign(det));
  }
  // Matrix [[a,b],[conj(b),conj(a)]]. Conjugate the input first if requested.
  function toSU11(f) {
    const scale = 1 / Math.sqrt(check(f));
    const u = unit(f.heading / 2), a = {x: u.x * scale, y: u.y * scale};
    const p = f.point;
    const b = {x: p.x * a.x + p.y * a.y, y: p.y * a.x - p.x * a.y};
    return {a, b, conjugate: f.orientation < 0};
  }
  function fromSU11({a, b, conjugate = false}) {
    vector(a, 'a'); vector(b, 'b');
    if (typeof conjugate !== 'boolean') throw new TypeError('conjugate must be boolean');
    const mag = Math.hypot(a.x, a.y), expected = Math.hypot(1, b.x, b.y);
    if (!Number.isFinite(expected) || Math.abs(mag - expected) > 64 * Number.EPSILON * expected) {
      throw new RangeError('expected |a|^2 - |b|^2 = 1');
    }
    const ar = a.x / mag, ai = a.y / mag, br = b.x / mag, bi = b.y / mag;
    return isometry({x: br * ar - bi * ai, y: bi * ar + br * ai},
                    2 * Math.atan2(ai, ar), conjugate ? -1 : 1);
  }
  return {isometry, apply, applyAngle, applyVector, applyPose, compose, inverse,
    mapFrame, translation, rotation, reflectLine, toLorentzMatrix, fromLorentzMatrix, toSU11, fromSU11};
}

// ---- src/trigonometry.js ----
// Stable even when a triangle is much smaller than one curvature radius.
// Lower-case side a is opposite upper-case angle A throughout.
const triangleMath = (() => {
  const {PI, positive, compensated} = diskMath;
  function angle(a, name) {
    positive(a, name);
    if (a >= PI) throw new RangeError(name + ' must be below pi');
  }
  function validate(a, b, C) {
    positive(a, 'a'); positive(b, 'b'); angle(C, 'C');
  }
  function logSinh(x) {
    return x > 20 ? x - Math.LN2 + Math.log1p(-Math.exp(-2 * x)) : Math.log(Math.sinh(x));
  }
  function logCosh(x) { return x - Math.LN2 + Math.log1p(Math.exp(-2 * x)); }
  function logAdd(a, b) {
    return a === -Infinity ? b : b === -Infinity ? a :
      Math.max(a, b) + Math.log1p(Math.exp(-Math.abs(a - b)));
  }
  function logSinHalf(x) { return x < 1e-8 ? Math.log(x) - Math.LN2 : Math.log(Math.sin(x / 2)); }
  function asinhExp(t) { return t > 20 ? t + Math.LN2 : Math.asinh(Math.exp(t)); }
  function twiceAtanExp(t) {
    if (t < -350) return Math.exp(t + Math.LN2);
    return t > 350 ? PI - 2 * Math.atan(Math.exp(-t)) : 2 * Math.atan(Math.exp(t));
  }
  function logSinOfTwiceAtanExp(t) {
    return Math.LN2 - Math.abs(t) - Math.log1p(Math.exp(-2 * Math.abs(t)));
  }
  function flatChord(a, b, C) {
    return Math.hypot(a - b, (Math.sqrt(a) * Math.sqrt(b)) * (2 * Math.sin(0.5 * C)));
  }
  function side(k, a, b, C) {
    if (k === 0) return flatChord(a, b, C);
    const x = k * a, y = k * b, h = Math.sin(C / 2);
    if (Math.max(x, y) < 1e-8) return flatChord(a, b, C);
    if (Math.max(x, y) < 350 && h >= 1e-300) {
      const u = Math.sinh(k * Math.abs(a - b) / 2);
      const v = Math.sqrt(Math.sinh(x)) * Math.sqrt(Math.sinh(y)) * h;
      return (2 / k) * Math.asinh(Math.hypot(u, v));
    }
    const u = logSinh(k * Math.abs(a - b) / 2);
    const v = 0.5 * logSinh(x) + 0.5 * logSinh(y) + logSinHalf(C);
    const m = Math.max(u, v);
    const l = m + 0.5 * Math.log1p(Math.exp(-2 * Math.abs(u - v)));
    const c = (2 / k) * asinhExp(l);
    return positive(c, 'side outside binary64 range');
  }
  function defect(x, y, C, sinC = Math.sin(C)) {
    const a = Math.tanh(x / 2), b = Math.tanh(y / 2), u = a * b;
    if (Math.max(x, y) > 350 || C < 1e-145 || u < 1e-145) {
      const la = x < 1e-8 ? Math.log(x) - Math.LN2 : Math.log(a);
      const lu = la + (y < 1e-8 ? Math.log(y) - Math.LN2 : Math.log(b));
      const logGap = z => Math.LN2 - z - Math.log1p(Math.exp(-z));
      const l1 = logAdd(logGap(x), la + logGap(y));
      return twiceAtanExp(lu + Math.log(sinC) - logAdd(l1, Math.LN2 + lu + 2 * logSinHalf(C)));
    }
    // 1-tanh(x/2)tanh(y/2), even if a and b round to one.
    const oneMinus = u < 0.875 ? 1 - u : 2 / (Math.exp(x) + 1) + 2 * a / (Math.exp(y) + 1);
    return 2 * Math.atan2(u * sinC, oneMinus + 2 * u * Math.sin(C / 2) ** 2);
  }
  function delta(A, B, C = 0) { return compensated([PI, -A, -B, -C]); }
  return {angle, validate, logSinh, flatChord, side, defect, delta, logCosh, logAdd, logSinHalf,
    asinhExp, twiceAtanExp, logSinOfTwiceAtanExp};
})();

function createTrigonometry(g) {
  const {k} = g;
  const {PI, positive, compensated} = diskMath;
  const {validate, angle, delta, logSinh, side, defect, logCosh, logAdd, logSinHalf,
    asinhExp, twiceAtanExp, logSinOfTwiceAtanExp} = triangleMath;
  function triangle(a, b, c, A, B, C, D) {
    positive(a, 'a'); positive(b, 'b'); positive(c, 'c');
    angle(A, 'A'); angle(B, 'B'); angle(C, 'C');
    let area = (D / k) / k;
    if (D < 1e-280 && k * Math.max(a, b, c) < 1e-8) {
      // A finite Euclidean-limit area may have an unrepresentably small
      // angular defect. Use the best resolved included angle for its area.
      const u = Math.sin(A), v = Math.sin(B), w = Math.sin(C);
      area = 0.5 * (u >= v && u >= w ? u * b * c : v >= w ? v * a * c : w * a * b);
      D = (area * k) * k;
    } else {
      positive(D, 'angular defect');
    }
    return {a, b, c, A, B, C, defect: D, area: positive(area, 'area')};
  }
  function sideSAS(a, b, C) {
    validate(a, b, C);
    return side(k, a, b, C);
  }
  function triangleSSS(a, b, c) {
    positive(a, 'a'); positive(b, 'b'); positive(c, 'c');
    // Compensate the three triangle inequalities before multiplying by k.
    const m = (x, y, z) => k * (0.5 * compensated([x, y, z]));
    const s = m(a, b, c), u = m(-a, b, c), v = m(a, -b, c), w = m(a, b, -c);
    if (!(u > 0 && v > 0 && w > 0 && Number.isFinite(s))) {
      throw new RangeError('SSS requires strict triangle inequalities and finite scaled perimeter');
    }
    const [ls, lu, lv, lw] = [s, u, v, w].map(logSinh);
    function half(x, y, z) {
      return twiceAtanExp(0.5 * ((y - ls) + (z - x)));
    }
    const A = half(lu, lv, lw), B = half(lv, lw, lu), C = half(lw, lu, lv);
    const r = x => Math.sqrt(Math.tanh(x / 2));
    const D = 4 * Math.atan(r(s) * r(u) * r(v) * r(w));
    return triangle(a, b, c, A, B, C, D);
  }
  function triangleSAS(a, b, C) {
    const c = sideSAS(a, b, C), x = k * a, y = k * b;
    const h = 2 * Math.sin(C / 2) ** 2, s = Math.sin(C);
    // Recover angles directly, without subtracting nearly equal side lengths.
    function opposite(u, v, diff) {
      if (Math.max(u, v) < 700 && h > 1e-300) {
        return Math.atan2(s, Math.sinh(diff) / Math.sinh(u) + h * Math.cosh(v));
      }
      const f = logSinh(Math.abs(diff)) - logSinh(u);
      const j = 2 * logSinHalf(C) + v + Math.log1p(Math.exp(-2 * v));
      const l = Math.log(s), m = Math.max(l, f, j);
      return Math.atan2(Math.exp(l - m), Math.sign(diff) * Math.exp(f - m) + Math.exp(j - m));
    }
    return triangle(a, b, c, opposite(x, y, k * (b - a)), opposite(y, x, k * (a - b)),
                    C, defect(x, y, C));
  }
  function triangleAAA(A, B, C) {
    angle(A, 'A'); angle(B, 'B'); angle(C, 'C');
    const D = positive(delta(A, B, C), 'angular defect');
    function length(a, b, c) {
      const sb = Math.sin(b > PI / 2 ? a + c + D : b);
      const sc = Math.sin(c > PI / 2 ? a + b + D : c);
      const sa = Math.sin((a > PI / 2 ? b + c : a) + D / 2);
      const root = (Math.sqrt(Math.sin(D / 2)) / Math.sqrt(sb)) * (Math.sqrt(sa) / Math.sqrt(sc));
      if (!Number.isFinite(root)) {
        return (2 / k) * asinhExp(0.5 * (logSinHalf(D) + Math.log(sa) - Math.log(sb) - Math.log(sc)));
      }
      return (2 / k) * Math.asinh(root);
    }
    return triangle(length(A, B, C), length(B, C, A), length(C, A, B), A, B, C, D);
  }
  function triangleASA(A, c, B) {
    angle(A, 'A'); angle(B, 'B'); positive(c, 'c');
    const gap = positive(delta(A, B), 'pi - A - B') / 2;
    const sm = Math.sin((A + B) / 2), cm = Math.sin(gap);
    const sinA = Math.sin(A > PI / 2 ? PI - A : A);
    const sinB = Math.sin(B > PI / 2 ? PI - B : B);
    const x = k * c;
    const f = x > 700 ? Math.exp(0.5 * (Math.log(sinA) + Math.log(sinB)) + logSinh(x / 2))
      : Math.sqrt(sinA) * Math.sqrt(sinB) * Math.sinh(x / 2);
    if (!(f < cm)) throw new RangeError('ASA rays do not meet at a finite vertex');
    const sn = Math.hypot(sm, f), cn = Math.sqrt((cm - f) * (cm + f));
    const C = 2 * Math.atan2(cn, sn);
    const D = 2 * Math.atan2(f * (f / (sn * cm + cn * sm)), cn * cm + sn * sm);
    function length(sine) {
      const l = Math.sinh(x) * sine / (2 * sn * cn);
      return (Number.isFinite(l) && l > 1e-300 ? Math.asinh(l) :
        asinhExp(logSinh(x) + Math.log(sine) - Math.LN2 - Math.log(sn) - Math.log(cn))) / k;
    }
    return triangle(length(sinA), length(sinB), c, A, B, C, D);
  }
  function triangleAAS(A, B, a) {
    angle(A, 'A'); angle(B, 'B'); positive(a, 'a');
    const gap = positive(delta(A, B), 'pi - A - B');
    const sinA = Math.sin(A > PI / 2 ? PI - A : A);
    const sinB = Math.sin(B > PI / 2 ? PI - B : B), x = k * a, sh = Math.sinh(x);
    if (x > 350 || Math.min(sinA, sinB) < 1e-145) {
      const ls = logSinh(x), sa = Math.log(sinA), sb = Math.log(sinB);
      const num = Math.LN2 + logSinHalf(gap) + Math.log(Math.sin(gap / 2 + Math.min(A, B)));
      const den = logAdd(sb + logCosh(x), 0.5 * logAdd(2 * sa, 2 * (ls + sb)));
      const t = num - den, C = twiceAtanExp(t);
      const sc = logSinOfTwiceAtanExp(t);
      const y = asinhExp(ls + sb - sa), z = asinhExp(ls + sc - sa);
      return triangle(a, y / k, z / k, A, B, C, defect(x, y, C, Math.exp(sc)));
    }
    // Rationalized smaller root in t=tan(C/2). The other root is inadmissible.
    const numerator = 2 * Math.sin(gap / 2) * Math.sin(gap / 2 + Math.min(A, B));
    const denominator = sinB * Math.cosh(x) + Math.hypot(sinA, sh * sinB);
    const C = 2 * Math.atan2(numerator, denominator);
    // C may be within a few ulps of pi. Keep sin(C) before rounding C.
    const t = Math.min(numerator, denominator) / Math.max(numerator, denominator);
    const sinC = 2 * t / (1 + t * t);
    const y = Math.asinh((sh * sinB) / sinA), z = Math.asinh((sh * sinC) / sinA);
    return triangle(a, y / k, z / k, A, B, C, defect(x, y, C, sinC));
  }
  function triangleSSA(a, b, A) {
    validate(a, b, A);
    if (A >= PI / 2 && b >= a) return [];
    if (a === b) return [triangleAAS(A, A, a)];
    const x = k * a, y = k * b;
    const sinA = Math.sin(A > PI / 2 ? PI - A : A), cosA = Math.sin(PI / 2 - A);
    function sinhRatio(u, v) {
      return Math.max(u, v) < 700 ? Math.sinh(u) / Math.sinh(v) : Math.exp(logSinh(u) - logSinh(v));
    }
    const ratio = sinhRatio(y, x);
    const s = Number.isFinite(ratio) ? ratio * sinA
      : Math.exp(logSinh(y) - logSinh(x) + Math.log(sinA));
    if (!(s > 0)) throw new RangeError('SSA outside binary64 range');
    if (s > 1.001) return [];
    let cb;
    if (s < 0.95) {
      cb = Math.sqrt((1 - s) * (1 + s));
    } else {
      // Near a right angle sin(B) can round to 1 on either side of
      // feasibility. Use sinh^2(y)-sinh^2(x) factored at the known b-a.
      const z = k * Math.abs(a - b), c = Math.abs(cosA);
      const w = x + y < 700 ?
        sinA * Math.sqrt(sinhRatio(x + y, x)) * Math.sqrt(sinhRatio(z, x)) :
        Math.exp(Math.log(sinA) + 0.5 * ((logSinh(x + y) - logSinh(x)) + (logSinh(z) - logSinh(x))));
      if (b < a) cb = Math.hypot(c, w);
      else {
        const tol = 16 * Number.EPSILON * Math.max(c, w) * Math.max(1, x + y);
        if (w - c > tol) return [];
        cb = c - w <= tol ? 0 : Math.sqrt((c - w) * (c + w));
      }
    }
    const B = Math.atan2(s, cb);
    function branch(angleB, cosB) {
      // tan(C/2) has a sum and a difference form. The latter retains the
      // short solution even when the rounded angles add up to exactly pi.
      if (Math.max(x, y) > 350 || sinA < 1e-145) {
        const lt = cosA * cosB < 0
          ? Math.log(sinA) + logSinh(k * Math.abs(b - a)) - logSinh(x) - Math.log(Math.abs(cosA - cosB))
          : Math.log(cosA + cosB) + logSinh(x) - logSinh(x + y) - Math.log(sinA);
        const C = twiceAtanExp(lt);
        const sc = logSinOfTwiceAtanExp(lt);
        const z = asinhExp(sc + logSinh(x) - Math.log(sinA));
        return triangle(a, b, z / k, A, angleB, C, defect(x, y, C, Math.exp(sc)));
      }
      const t = cosA * cosB < 0
        ? sinA * sinhRatio(k * Math.abs(b - a), x) / Math.abs(cosA - cosB)
        : (cosA + cosB) * sinhRatio(x, x + y) / sinA;
      const C = 2 * Math.atan(t);
      const sinC = 2 * t / (1 + t * t);
      const shC = sinC * (Math.sinh(x) / sinA);
      return triangle(a, b, Math.asinh(shC) / k, A, angleB, C, defect(x, y, C, sinC));
    }
    const answers = [branch(B, cb)];
    if (b > a && B < PI / 2) answers.push(branch(PI - B, -cb));
    return answers;
  }
  function angleOfParallelism(distance) {
    positive(distance, 'distance', true);
    return 2 * Math.atan(Math.exp(-k * distance));
  }
  return {sideSAS, triangleSSS, triangleSAS, triangleAAA, triangleASA, triangleAAS,
          triangleSSA, angleOfParallelism};
}

// ---- src/shapes.js ----
function createShapes(g) {
  const {PI, TAU, finite, positive, pointGap, relative, resultPoint, compensated} = diskMath;
  const {k} = g;
  function polygonSize(n) {
    if (!Number.isSafeInteger(n) || n < 3) throw new RangeError('polygon needs n >= 3 vertices');
  }
  function vertices(points, min = 3) {
    if (!Array.isArray(points)) throw new TypeError('expected an array of disk points');
    if (points.length < min) throw new RangeError('too few vertices');
    for (const p of points) pointGap(p);
  }
  function circleMetrics(radius) {
    positive(radius, 'radius', true);
    const r = k * radius;
    return {radius, circumference: finite(TAU * (Math.sinh(r) / k), 'circumference'),
      area: finite(4 * PI * (Math.sinh(r / 2) / k) ** 2, 'area')};
  }
  function diskCircle(center, radius) {
    const m = pointGap(center);
    const r = k * positive(radius, 'radius', true);
    const t = Math.tanh(r / 2);
    if (t === 1) throw new RangeError('circle radius exceeds chart resolution');
    const e = Math.exp(-r), n = 4 * e / ((1 + e) * (1 + e)), den = n + t * t * m, scale = n / den;
    return {center: resultPoint(center.x * scale, center.y * scale), radius: t * m / den};
  }
  function circleIntersections(a, ra, b, rb, tolerance = 0) {
    positive(ra, 'radius A', true); positive(rb, 'radius B', true);
    positive(tolerance, 'tolerance', true);
    const d = g.distance(a, b);
    if (d === 0) {
      if (ra !== rb) return [];
      if (ra === 0) return [{x: a.x, y: a.y}];
      return null; // the entire circumference
    }
    // Preserve the smaller radius even when an ordinary subtraction would
    // absorb it. Reversing the centers also reverses the side convention.
    if (ra > rb) return circleIntersections(b, rb, a, ra, tolerance).reverse();
    const outer = compensated([d, -ra, -rb]), inner = compensated([rb, -ra, -d]);
    if (outer > tolerance || inner > tolerance) return [];
    if (ra === 0) return [{x: a.x, y: a.y}];
    const h = g.bearing(a, b);
    if (outer >= -tolerance || inner >= -tolerance) {
      return [inner > outer ? g.move(a, h, -ra) : g.interpolate(a, b, ra / (ra + rb))];
    }
    const {logSinh, logCosh, asinhExp, twiceAtanExp} = triangleMath;
    const D = k * d, r = k * ra;
    const s = k * (compensated([ra, rb, d]) / 2);
    const u = k * (compensated([rb, d, -ra]) / 2);
    const v = k * (-inner / 2), w = k * (-outer / 2);
    const [S, U, V, W] = [s, u, v, w].map(logSinh);
    let points;
    if (r <= 2) {
      const A = twiceAtanExp(0.5 * ((U - S) + (W - V)));
      points = [g.move(a, h + A, ra), g.move(a, h - A, ra)];
    } else {
      // For large circles a tiny error in A gets amplified by sinh(r).
      // First locate the common chord's foot on the line of centers.
      const H = asinhExp(Math.LN2 + 0.5 * (S + U + V + W) - logSinh(D));
      const offset = ra === rb ? 0 :
        asinhExp(logSinh(k * ((ra + rb) / 2)) + logSinh(k * ((rb - ra) / 2))
          - logSinh(D / 2) - logCosh(H));
      const t = 0.5 - offset / D;
      const foot = t >= 0 ? g.interpolate(a, b, t) : g.move(a, h, t * d);
      const direction = g.bearing(foot, b);
      points = [g.move(foot, direction + PI / 2, H / k),
                g.move(foot, direction - PI / 2, H / k)];
    }
    if (points[0].x === points[1].x && points[0].y === points[1].y) {
      throw new RangeError('the two circle intersections coincide after rounding. Recenter first');
    }
    for (const p of points) {
      const slack = 128 * (Number.EPSILON * (d + rb) + diskMath.positionRoundoff(p, k));
      if (Math.max(Math.abs(g.distance(a, p) - ra), Math.abs(g.distance(b, p) - rb)) > slack) {
        throw new RangeError('circle intersections lost precision. Recenter first');
      }
    }
    return points;
  }
  // Three distinct points need not have a circumcircle. The plane through
  // their hyperboloid lifts has a timelike, null or spacelike normal.
  // Only the metric parameters are rounded, the type is an integer sign.
  function circumcycle(a, b, c) {
    const [A, B, C] = [a, b, c].map(p => { pointGap(p); return diskMath.homogeneous(p, true); });
    const diff = v => [0, 1, 2].map(i => v[i] * A[3] - A[i] * v[3]);
    const u = diff(B), v = diff(C);
    let x = u[1] * v[2] - u[2] * v[1], y = u[2] * v[0] - u[0] * v[2];
    let z = u[0] * v[1] - u[1] * v[0];
    if (x === 0n && y === 0n && z === 0n) throw new RangeError('need three distinct points');
    let h = (x * A[0] + y * A[1] + z * A[2]) / A[3];
    if (h < 0n || (h === 0n && (x < 0n || (x === 0n && y < 0n)))) {
      x = -x; y = -y; z = -z; h = -h;
    }
    const q = x * x + y * y - z * z;
    const abs = i => i < 0n ? -i : i;
    function leading(i) {
      const shift = Math.max(0, i.toString(2).length - 60);
      return [Number(i >> BigInt(shift)), shift];
    }
    function ratio(m, n) {
      const [p, e] = leading(abs(m)), [r, f] = leading(abs(n));
      return (m * n < 0n ? -1 : 1) * (p / r) * 2 ** (e - f);
    }
    function logRatio(m, n) {
      const [p, e] = leading(m), [r, f] = leading(n);
      return Math.log(p / r) + (e - f) * Math.LN2;
    }
    function asinhRoot(m, n) {
      if (m === 0n) return 0;
      const [p, e] = leading(m), [r, f] = leading(n), scale = (e - f) / 2;
      return scale > 500 ? 0.5 * logRatio(m, n) + Math.LN2 : Math.asinh(Math.sqrt(p / r) * 2 ** scale);
    }
    if (q < 0n) {
      const s = 1 + Math.sqrt(ratio(-q, z * z));
      const center = {x: -ratio(x, z) / s, y: -ratio(y, z) / s};
      const radius = asinhRoot(h * h + q, -q) / k;
      return {kind: 'circle', center: g.isPoint(center) && s > 1 ? center : null, radius};
    }
    if (q === 0n) {
      const ideal = {x: -ratio(x, z), y: -ratio(y, z)};
      return {kind: 'horocycle', ideal, level: logRatio(h, abs(z)) / k};
    }
    const scale = abs(x) > abs(y) ? abs(x) : abs(y);
    const normalAngle = Math.atan2(ratio(y, scale), ratio(x, scale));
    const offset = (z > 0n ? -1 : 1) * asinhRoot(z * z, q) / k;
    return {kind: h === 0n ? 'geodesic' : 'hypercycle', axis: {normalAngle, offset},
      distance: asinhRoot(h * h, q) / k};
  }
  function regularPolygon(center, n, radius, phase = 0) {
    pointGap(center); polygonSize(n); positive(radius, 'radius');
    const start = g.wrapAngle(phase);
    const out = new Array(n);
    const minEdge = 2 * Math.asinh(Math.sinh(k * radius) * Math.sin(PI / n)) / k;
    for (let i = 0; i < n; i++) {
      const p = out[i] = g.move(center, start + TAU * (i / n), radius);
      if (!(minEdge > 8 * diskMath.positionRoundoff(p, k))) {
        throw new RangeError('regular polygon edges are unresolved in this chart. Recenter first');
      }
    }
    return out;
  }
  function regularPolygonMetrics(n, radius) {
    polygonSize(n); positive(radius, 'radius');
    const x = k * radius, u = PI / n, s = Math.sin(u), c = Math.cos(u);
    const halfSide = Math.asinh(Math.sinh(x) * s);
    const inradius = Math.asinh(Math.sinh(x) * c / Math.cosh(halfSide)) / k;
    const angle = 2 * Math.atan2(c, s * Math.cosh(x));
    const area = x < 1e-8 ? (n * Math.sin(2 * u) / 2) * radius * radius :
      (n * triangleMath.defect(x, x, 2 * u) / k) / k;
    return {n, circumradius: radius, inradius: finite(inradius), angle,
            sideLength: finite((2 / k) * halfSide), perimeter: finite((2 * n / k) * halfSide),
            area: finite(area)};
  }
  function regularForHolonomy(center, n, rotation, phase = 0, stride = 1) {
    polygonSize(n); finite(rotation, 'unwrapped rotation');
    if (!Number.isSafeInteger(stride) || stride < 1 || stride >= n / 2) {
      throw new RangeError('stride must be an integer in [1,n/2)');
    }
    let i = n, j = stride;
    while (j) [i, j] = [j, i % j];
    if (i !== 1) throw new RangeError('stride and n must be coprime');
    if (rotation===0) throw new RangeError('need a nonzero unwrapped rotation');
    const radius=regularHolonomyRadius(k,n,Math.abs(rotation),stride);
    const points = regularPolygon(center, n, radius, phase), vertices = [];
    const increment = rotation < 0 ? stride : n - stride;
    for (let t = 0, m = 0; t < n; t++, m = (m + increment) % n) vertices.push(points[m]);
    return {vertices, radius, rotation, signedArea: finite(-(rotation / k) / k, 'area')};
  }
  function pathLength(points, closed = false) {
    vertices(points, 1);
    if (typeof closed !== 'boolean') throw new TypeError('closed must be boolean');
    const terms = [], n = points.length;
    for (let i = 0; i < n - (closed ? 0 : 1); i++) {
      terms.push(g.distance(points[i], points[(i + 1) % n]));
    }
    return compensated(terms);
  }
  function pathTransport(points, heading = 0, closed = false) {
    vertices(points, 1);
    if (typeof closed !== 'boolean') throw new TypeError('closed must be boolean');
    if (closed && points.length >= 3) {
      const {rotation, angle} = holonomy(points);
      return {rotation, heading: g.wrapAngle(g.wrapAngle(heading) + angle)};
    }
    const terms = [], n = points.length;
    for (let i = 0; i < n - (closed ? 0 : 1); i++) {
      terms.push(g.transportDelta(points[i], points[(i + 1) % n]));
    }
    const rotation = compensated(terms);
    return {rotation, heading: g.wrapAngle(g.wrapAngle(heading) + g.wrapAngle(rotation))};
  }
  // A geodesic edge a->b contributes -transportDelta(a,b) to k^2 * area.
  // Avoid cancellation around tiny polygons far from the chart origin, but
  // never force remote endpoints into a single poorly resolved local chart.
  function areaData(points) {
    vertices(points);
    const p = points[0], m = pointGap(p);
    let useLocal = true;
    for (const q of points) {
      if ((q.x - p.x) ** 2 + (q.y - p.y) ** 2 > m * pointGap(q)) {
        useLocal = false; break;
      }
    }
    const q = useLocal ? points.map(v => relative(p, v, m, pointGap(v))) : points;
    const terms = new Array(q.length);
    // An area can be ordinary even if its angular defect is subnormal.
    // Below this threshold 1-dot rounds to 1 and atan(z) rounds to z.
    const tiny = k < 1 && useLocal && q.every(v => Math.max(Math.abs(v.x), Math.abs(v.y)) < 2 ** -470);
    for (let i = 0; i < q.length; i++) {
      const a = q[i], b = q[(i + 1) % q.length];
      terms[i] = tiny ? 2 * ((a.x / k) * (b.y / k) - (a.y / k) * (b.x / k))
        : -g.transportDelta(a, b);
    }
    const sum = finite(compensated(terms), 'area sum') + 0;
    return tiny ? {area: sum, defect: (sum * k) * k} :
      {area: finite((sum / k) / k, 'area'), defect: sum};
  }
  function signedArea(points) { return areaData(points).area; }
  function area(points) { return Math.abs(signedArea(points)); }
  function holonomy(points) {
    const {area: signedArea, defect: d} = areaData(points);
    return {signedArea, rotation: d === 0 ? 0 : -d, angle: g.wrapAngle(-d)};
  }
  function exactLocation(points, p, rule) {
    const lift = diskMath.homogeneous;
    const [x, y, t] = lift(p);
    function offset(v) {
      const [X, Y, T] = lift(v);
      return [X * t - x * T, Y * t - y * T];
    }
    let [ax, ay] = offset(points[points.length - 1]), winding = 0;
    for (let i = 0; i < points.length; i++) {
      const [bx, by] = offset(points[i]), cross = ax * by - bx * ay;
      if (cross === 0n && ax * bx + ay * by <= 0n) {
        return {location: 'boundary', winding: null, edgeIndex: (i + points.length - 1) % points.length};
      }
      if (ay <= 0n && by > 0n && cross > 0n) winding++;
      if (ay > 0n && by <= 0n && cross < 0n) winding--;
      ax = bx; ay = by;
    }
    const inside = rule === 'nonzero' ? winding !== 0 : winding % 2 !== 0;
    return {location: inside ? 'inside' : 'outside', winding, edgeIndex: null};
  }
  function locatePoint(points, p, options = {}) {
    vertices(points);
    const m = pointGap(p);
    const {rule = 'nonzero', exact = false, tolerance} = options;
    if (rule !== 'nonzero' && rule !== 'evenodd') throw new RangeError('unknown winding rule');
    if (typeof exact !== 'boolean') throw new TypeError('exact must be boolean');
    if (exact) {
      if (tolerance !== undefined && tolerance !== 0) throw new RangeError('exact mode has zero tolerance');
      return exactLocation(points, p, rule);
    }
    const fixed = tolerance === undefined ? null : Math.tanh(k * positive(tolerance, 'tolerance', true));
    if (fixed > 0.9999) {
      // tanh saturates: compare true lengths, then classify by exact winding.
      for (let i = 0; i < points.length; i++) {
        const j = (i + points.length - 1) % points.length;
        if (g.distanceToSegment(p, points[j], points[i]) <= tolerance) {
          return {location: 'boundary', winding: null, edgeIndex: j};
        }
      }
      return exactLocation(points, p, rule);
    }
    const originError = 32 * diskMath.positionRoundoff(p, 1);
    // Put the query at the origin in a Klein chart. Along every radial
    // line its Euclidean radius is tanh(k d), a monotone function of d.
    // No conversion back is needed, even for very remote polygon vertices.
    function klein(v) {
      const u = relative(p, v, m, pointGap(v)), s = 2 / (1 + u.x * u.x + u.y * u.y);
      return {x: u.x * s, y: u.y * s};
    }
    let winding = 0, a = klein(points[points.length - 1]);
    for (let i = 0; i < points.length; i++) {
      const b = klein(points[i]);
      const mag = Math.max(Math.abs(a.x), Math.abs(a.y), Math.abs(b.x), Math.abs(b.y));
      const f = mag < 2 ** -480 ? 2 ** Math.min(1023, -Math.floor(Math.log2(mag))) : 1;
      const ax = a.x * f, ay = a.y * f, bx = b.x * f, by = b.y * f;
      const x = bx - ax, y = by - ay;
      const limit = f * (fixed ?? (originError + 64 * Number.EPSILON * mag));
      const cross = ax * by - ay * bx;
      const before = ax * x + ay * y >= 0, after = bx * x + by * y <= 0;
      const on = before ? Math.hypot(ax, ay) <= limit
        : after ? Math.hypot(bx, by) <= limit : Math.abs(cross) <= limit * Math.hypot(x, y);
      if (on) return {location: 'boundary', winding: null, edgeIndex: (i + points.length - 1) % points.length};
      if (a.y <= 0 && b.y > 0 && cross > 0) winding++;
      if (a.y > 0 && b.y <= 0 && cross < 0) winding--;
      a = b;
    }
    const inside = rule === 'nonzero' ? winding !== 0 : winding % 2 !== 0;
    return {location: inside ? 'inside' : 'outside', winding, edgeIndex: null};
  }
  function containsPoint(points, p, options = {}) {
    const {boundary = true} = options;
    if (typeof boundary !== 'boolean') throw new TypeError('boundary must be boolean');
    const {location} = locatePoint(points, p, options);
    return location === 'inside' || (boundary && location === 'boundary');
  }
  // Quantized holonomy of loops in the primal and/or center graph of {p,q}.
  // The cost is for full oriented face loops, excluding access corridors.
  function holonomyLattice(p, q, network = 'dual') {
    g.tilingMetrics(p, q);
    if (!['primal', 'dual', 'both'].includes(network)) throw new RangeError('unknown loop network');
    function gcd(a, b) {
      while (b) [a, b] = [b, a % b];
      return Math.abs(a);
    }
    function mod(a, n) { return ((a % n) + n) % n; }
    function shortest(a, n) {
      const t = mod(a, n);
      return t * 2 > n ? t - n : t;
    }
    function inverse(a, m) {
      let r = m, s = mod(a, m), u = 0, v = 1;
      while (s) {
        const n = Math.floor(r / s);
        [r, s] = [s, r - n * s]; [u, v] = [v, u - n * v];
      }
      return mod(u, m);
    }
    const common = gcd(p, q), m = 2 * p * q / common, excess = p * q - 2 * (p + q);
    const a = network === 'dual' ? 0 : -excess * (p / common);
    const b = network === 'primal' ? 0 : -excess * (q / common);
    const d = gcd(m, gcd(a, b)), order = m / d, quantum = TAU / order;
    const primal = a / d, dual = b / d;
    const period = order / gcd(primal, order), div = gcd(dual, order);
    const n = order / div, inv = inverse(dual / div, n);
    function solve(index) {
      if (!Number.isSafeInteger(index)) throw new RangeError('expected a safe integer target index');
      const target = mod(index, order);
      let best;
      for (let t = 0; t < period; t++) {
        const i = shortest(t, period), need = mod(target - i * primal, order);
        if (need % div !== 0) continue;
        const j = shortest(inv * (need / div), n);
        const cost = p * Math.abs(i) + q * Math.abs(j);
        if (!best || cost < best.edges) {
          best = {index: target, angle: g.wrapAngle(quantum * target), primalLoops: i, dualLoops: j, edges: cost};
        }
      }
      return best;
    }
    function nearest(angle) {
      const target = g.wrapAngle(angle);
      const result = solve(Math.round(target / quantum));
      return {...result, error: g.wrapAngle(result.angle - target)};
    }
    return Object.freeze({p, q, network, order, quantum, primal, dual, solve, nearest});
  }
  return {circleMetrics, diskCircle, circleIntersections, circumcycle, regularPolygon, regularPolygonMetrics,
    regularForHolonomy, pathLength, pathTransport, signedArea, area, holonomy, holonomyLattice,
    locatePoint, containsPoint};
}

// ---- src/product.js ----
// H^2 x R is not H^3. The vertical coordinate z is physical and the
// horizontal logarithm is a tangent displacement, not a disk coordinate.
function createProduct(g) {
  const {PI, finite, positive, vector, pointGap, unit} = diskMath;
  function vec(v) { vector(v); finite(v.z, 'z'); return v; }
  function point(p) { pointGap(p); finite(p.z, 'z'); return p; }
  function dot(a, b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
  function normalized(v) {
    vec(v);
    const m = positive(Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)), 'direction norm');
    const x = v.x / m, y = v.y / m, z = v.z / m, d = Math.hypot(x, y, z);
    return {x: x / d, y: y / d, z: z / d};
  }
  function combine(a, u, b, v) {
    return {x: a * u.x + b * v.x, y: a * u.y + b * v.y, z: a * u.z + b * v.z};
  }
  function distance(a, b) {
    point(a); point(b);
    return finite(Math.hypot(g.distance(a, b), b.z - a.z), 'product distance');
  }
  function log(a, b) {
    point(a); point(b);
    return {...g.log(a, b), z: finite(b.z - a.z, 'vertical difference')};
  }
  function exp(p, v) {
    point(p); vec(v);
    return {...g.exp(p, v), z: finite(p.z + v.z, 'resulting z')};
  }
  function interpolate(a, b, t) {
    point(a); point(b);
    return {...g.interpolate(a, b, t), z: (1 - t) * a.z + t * b.z};
  }
  function parallelTransport(a, b, v) {
    point(a); point(b); vec(v);
    return {...g.parallelTransport(a, b, v), z: v.z};
  }
  function sectionalCurvature(a, b) {
    const u = normalized(a), v = normalized(b);
    const x = u.y * v.z - u.z * v.y, y = u.z * v.x - u.x * v.z, z = u.x * v.y - u.y * v.x;
    const area = Math.hypot(x, y, z);
    if (area <= 16 * Number.EPSILON) throw new RangeError('sectional plane is unresolved');
    return z === 0 ? 0 : g.curvature * (z / area) ** 2;
  }
  // dA/dOmega for a wavefront. For vertical rays the fanning is Euclidean.
  function areaDensity(direction, distance) {
    const u = normalized(direction);
    positive(distance, 'distance', true);
    const x = (Math.hypot(u.x, u.y) * g.k) * distance;
    // sinh(x) may already overflow even when a tiny physical length
    // leaves the product well inside the binary64 dynamic range.
    if (x > 600 || (distance < 1e-150 && x >= 1)) {
      const logRatio = x > 600 ? x - Math.LN2 - Math.log(x)
        : Math.log(Math.sinh(x) / x);
      return finite(Math.exp(2 * Math.log(distance) + logRatio), 'wavefront density');
    }
    const ratio = x < 1e-4 ? 1 + x * x / 6 + x ** 4 / 120 : Math.sinh(x) / x;
    return finite(distance * distance * ratio, 'wavefront density');
  }
  function at(p, v, d) {
    return exp(p, {x: d * v.x, y: d * v.y, z: d * v.z});
  }
  function rayAt(origin, direction, distance) {
    return at(origin, normalized(direction), finite(distance, 'distance'));
  }
  function limit(d) {
    return d === Infinity ? d : positive(d, 'maxDistance', true);
  }
  // A closed finite ray includes its own rounded endpoint. Compare forward
  // heights before a subtract-and-divide can push that hit past the limit.
  function heightTime(z, originZ, speed, cap) {
    const t = (z - originZ) / speed;
    if (t > cap && cap !== Infinity && originZ + cap * speed === z) return cap;
    return t;
  }
  function rayPlane(origin, direction, z, maxDistance = Infinity) {
    point(origin); finite(z, 'plane z'); limit(maxDistance);
    const v = normalized(direction);
    if (v.z === 0 && z !== origin.z) return null;
    const t = v.z === 0 ? 0 : heightTime(z, origin.z, v.z, maxDistance);
    if (!Number.isFinite(t) || t < 0 || t > maxDistance) return null;
    return {point: {...at(origin, v, t), z}, distance: t === 0 ? 0 : t,
      endDistance: v.z === 0 ? maxDistance : t, normal: {x: 0, y: 0, z: 1}};
  }
  // Intersect two closed intervals in physical ray arclength. This includes
  // the case where the horizontal projection travels along a wall.
  function rayWall(origin, direction, wall, maxDistance = Infinity) {
    point(origin); limit(maxDistance);
    const v = normalized(direction);
    const {a, b, minZ, maxZ} = wall;
    pointGap(a); pointGap(b); finite(minZ, 'minZ'); finite(maxZ, 'maxZ');
    if (minZ > maxZ) throw new RangeError('minZ > maxZ');
    let lo = 0, hi = maxDistance;
    if (v.z !== 0) {
      const t0 = heightTime(minZ, origin.z, v.z, maxDistance);
      const t1 = heightTime(maxZ, origin.z, v.z, maxDistance);
      lo = Math.max(0, Math.min(t0, t1)); hi = Math.min(hi, Math.max(t0, t1));
    } else if (origin.z < minZ || origin.z > maxZ) return null;
    if (lo > hi || !Number.isFinite(lo)) return null;
    const h = Math.hypot(v.x, v.y);
    let u, floor, horizontalNormal;
    if (h === 0) {
      const hit = g.segmentIntersection(origin, origin, a, b);
      if (!hit) return null;
      u = hit.u;
      horizontalNormal = hit.normal;
      floor = {x: origin.x, y: origin.y};
    } else {
      const hit = g.raySegment(origin, Math.atan2(v.y, v.x), a, b, hi * h);
      if (!hit) return null;
      lo = Math.max(lo, hit.distance / h);
      hi = Math.min(hi, hit.endDistance / h);
      if (!Number.isFinite(lo) || lo > hi + 32 * Number.EPSILON * lo) return null;
      lo = Math.min(lo, hi);
      const f = hit.endDistance === hit.distance ? 0 :
        Math.max(0, Math.min(1, (lo * h - hit.distance) / (hit.endDistance - hit.distance)));
      u = (1 - f) * hit.u + f * hit.endU;
      floor = g.interpolate(hit.point, hit.endPoint, f);
      horizontalNormal = hit.normal && g.parallelTransport(hit.point, floor, hit.normal);
    }
    const z = Math.min(maxZ, Math.max(minZ, origin.z + v.z * lo));
    const normal = horizontalNormal && {...horizontalNormal, z: 0};
    return {point: {...floor, z}, distance: lo, endDistance: hi, u, normal};
  }
  function camera({position, heading = 0, pitch = 0, roll = 0, verticalFov = PI / 3, aspect = 16 / 9}) {
    point(position); finite(pitch, 'pitch');
    if (Math.abs(pitch) > PI / 2) throw new RangeError('pitch outside [-pi/2,pi/2]');
    positive(aspect, 'aspect'); triangleMath.angle(verticalFov, 'verticalFov');
    const eye = Object.freeze({x: position.x, y: position.y, z: position.z});
    const h = unit(g.wrapAngle(heading)), p = unit(pitch), r = unit(g.wrapAngle(roll));
    const forward = Object.freeze({x: h.x * p.x, y: h.y * p.x, z: p.y});
    const R = {x: h.y, y: -h.x, z: 0}, U = {x: -h.x * p.y, y: -h.y * p.y, z: p.x};
    const right = Object.freeze(combine(r.x, R, r.y, U));
    const up = Object.freeze(combine(-r.y, R, r.x, U));
    const sy = positive(Math.tan(verticalFov / 2), 'film height');
    const sx = positive(sy * aspect, 'film width');
    function ray(x, y) {
      const shift = combine(finite(x, 'ndc x') * sx, right, finite(y, 'ndc y') * sy, up);
      return normalized(combine(1, forward, 1, shift));
    }
    function project(target) {
      const q = log(eye, target), depth = dot(q, forward);
      if (!(depth > 0)) return null;
      const x = dot(q, right) / depth / sx, y = dot(q, up) / depth / sy;
      // Culling is conservative within a small band around the film. It gets
      // wider near the eye, where quantization dominates the perspective divide.
      const rounding = diskMath.positionRoundoff(target, g.k) +
        Number.EPSILON * Math.abs(target.z);
      const edge = 1 + 32 * Number.EPSILON +
        Math.min(1e-7, 4 * (rounding / depth) * (1 + 1 / Math.min(sx, sy)));
      return {x, y, depth, distance: Math.hypot(q.x, q.y, q.z),
        visible: Math.abs(x) <= edge && Math.abs(y) <= edge};
    }
    return Object.freeze({position: eye, forward, right, up, ray, project,
      at(x, y, distance) { return at(eye, ray(x, y), finite(distance, 'distance')); }});
  }
  const product = Object.freeze({distance, exp, log, interpolate, parallelTransport,
    sectionalCurvature, areaDensity, camera, rayAt, rayPlane, rayWall});
  return {product};
}

// ---- src/view.js ----
// A gather step before uploading a wall/mesh buffer. Keep the observer and
// the source points in binary64, rotate only once per point, and avoid an
// intermediate *rounded* local disk point on the way to the other models.
function createViewPacking(g) {
  const {unit, pointGap, gap, finite} = diskMath;
  function createView(origin, heading = 0) {
    const ma = pointGap(origin);
    const a = Object.freeze({x: origin.x, y: origin.y});
    const h = g.wrapAngle(heading), {x: c, y: s} = unit(h);
    function toLocal(p) { return g.toLocal(a, p, h); }
    function fromLocal(q) { return g.fromLocal(a, q, h); }
    function localHeading(p, angle) { return g.wrapAngle(g.transportAngle(p, a, angle) - h); }
    function worldHeading(q, angle) { return g.transportAngle(a, fromLocal(q), h + g.wrapAngle(angle)); }
    function pack(points, options = {}) {
      if (!Array.isArray(points)) throw new TypeError('pack expects an array of disk points');
      const {format = 'poincare', offset = 0} = options;
      const mode = ['poincare', 'klein', 'hyperboloid', 'log', 'logSplit'].indexOf(format);
      if (mode < 0) throw new RangeError('unknown view format');
      const width = mode === 4 ? 4 : mode === 2 ? 3 : 2;
      const {stride = width} = options;
      if (!Number.isSafeInteger(stride) || stride < width || !Number.isSafeInteger(offset) || offset < 0) {
        throw new RangeError('offset and stride refer to elements, not bytes');
      }
      const size = offset + (points.length === 0 ? 0 : (points.length - 1) * stride + width);
      const {output = new Float64Array(size)} = options;
      if (!(output instanceof Float32Array || output instanceof Float64Array)) {
        throw new TypeError('pack output must be a Float32Array or Float64Array');
      }
      if (output.length < size) throw new RangeError('pack output is too small');
      const minGap = 8 * (output instanceof Float32Array ? 2 ** -23 : Number.EPSILON);
      for (let i = 0, j = offset; i < points.length; i++, j += stride) {
        const b = points[i], mb = pointGap(b);
        const x = b.x - a.x, y = b.y - a.y, d2 = x * x + y * y, m = ma * mb;
        const re = 0.5 * (ma + mb + d2);
        const cross = Math.abs(x) + Math.abs(y) < 0.5
          ? a.x * y - a.y * x : a.x * b.y - a.y * b.x;
        const nx = x * re - y * cross, ny = y * re + x * cross;
        const u = c * nx + s * ny, v = c * ny - s * nx;
        let f;
        if (mode >= 3) {
          const chord = Math.hypot(x, y);
          const distance = (2 / g.k) * Math.asinh(chord / Math.sqrt(m));
          const mag = Math.hypot(u, v);
          const vx = mag === 0 ? 0 : (u / mag) * distance;
          const vy = mag === 0 ? 0 : (v / mag) * distance;
          if (mode === 4) {
            // Two binary32 pairs only help consumers retaining the low part
            // through subtraction. A binary32 sum alone discards it again.
            const hx = Math.fround(vx), hy = Math.fround(vy);
            output[j] = hx; output[j + 1] = hy;
            output[j + 2] = vx - hx; output[j + 3] = vy - hy;
          } else {
            output[j] = vx; output[j + 1] = vy;
          }
        } else {
          const slack = mode === 0 ? m / (m + d2) : (m / (m + 2 * d2)) ** 2;
          if (slack < minGap) {
            throw new RangeError('view point ' + i + ' loses radius in ' + format + '. Recenter or use log');
          }
          if (mode === 0) f = 1 / (m + d2);
          else if (mode === 1) f = 2 / (m + 2 * d2);
          else {
            f = 2 / m;
            output[j + 2] = 1 + 2 * d2 / m;
          }
          output[j] = u * f;
          output[j + 1] = v * f;
          if (mode !== 2 && !(gap(output[j], output[j + 1]) > 0)) {
            throw new RangeError('view point rounded outside unit disk at index ' + i);
          }
        }
        finite(output[j], 'view x'); finite(output[j + 1], 'view y');
        if ((x !== 0 || y !== 0) && output[j] === 0 && output[j + 1] === 0) {
          throw new RangeError('view point ' + i + ' underflowed. Use log or a wider output');
        }
      }
      return output;
    }
    return Object.freeze({origin: a, heading: h, toLocal, fromLocal, localHeading, worldHeading, pack});
  }
  return {createView};
}

// ---- src/collision.js ----
// Finite geodesics and geodesic-disk CCD. Internal lengths are k * physical
// length. All normals are in the orthonormal frame at the query / center.
function createCollision(g, internals) {
  const {k} = g;
  const {finite, positive, pointGap, resultPoint, unit, wrap, homogeneous} = diskMath;
  const EPS = Number.EPSILON, ROUND = 64 * EPS, MIN_NORMAL = 2 ** -1022;
  const compiled = new WeakMap();
  const copy = p => ({x: p.x, y: p.y});
  const clamp = (v, a, b) => Math.max(a, Math.min(v, b));

  function lengthInChart(value, name, allowZero = true) {
    positive(value, name, allowZero);
    const scaled = k * value;
    if (!Number.isFinite(scaled) || (value !== 0 && scaled === 0)) {
      throw new RangeError(name + ' is outside the numerical range at this curvature');
    }
    return scaled;
  }

  // A directed line through a with unit tangent u. For v=p-a,
  // <P,N>=2(det(u,v)+lambda |v|^2)/gap(p) and
  // <P,T>=2(dot(u,v)+nu |v|^2)/gap(p) are Lorentz components in
  // its Fermi frame (A,T,N). No subtraction of large Lorentz times.
  function frame(a, m, x, y, lambda = (a.x * y - a.y * x) / m) {
    return {a, m, x, y, lambda, nu: -(a.x * x + a.y * y) / m, angleError: 0};
  }
  // Dekker residual on bounded coordinates. Near a diameter the small
  // determinant is the physical offset; preserve it before normalizing.
  function productError(a, b, product) {
    const ca = 134217729 * a, cb = 134217729 * b;
    const ah = ca - (ca - a), al = a - ah, bh = cb - (cb - b), bl = b - bh;
    return ((ah * bh - product) + ah * bl + al * bh) + al * bl;
  }
  function diskDeterminant(a, b) {
    const x = a.x * b.y, y = a.y * b.x, d = x - y;
    if (Math.abs(d) > 0.25 * (Math.abs(x) + Math.abs(y))) return d;
    return d + (productError(a.x, b.y, x) - productError(a.y, b.x, y));
  }
  function wall(a, b, id, wallIndex) {
    const ma = pointGap(a, 'wall.a'), mb = pointGap(b, 'wall.b');
    const dx = b.x - a.x, dy = b.y - a.y, chord = Math.hypot(dx, dy);
    if (chord === 0) return {a, b, ma, mb, length: 0, id, wallIndex};
    const root = Math.sqrt(ma * mb), den = Math.hypot(chord, root);
    // A subnormal hypot rounds before division. Rescale only this rare
    // case so that even the direction of (MIN_VALUE,MIN_VALUE) has norm 1.
    const factor = chord < MIN_NORMAL ? 2 ** 512 : 1;
    const norm = factor === 1 ? chord : Math.hypot(dx * factor, dy * factor);
    const ux = dx * factor / norm, uy = dy * factor / norm;
    // det(a,u_ab)/gap(a) simplified BEFORE division by a tiny gap.
    const lambda = (chord < 1e-140 ? a.x * uy - a.y * ux
      : diskDeterminant(a, b) / chord) / den;
    const fa = frame(a, ma, (ma * ux - a.x * chord) / den,
      (ma * uy - a.y * chord) / den, lambda);
    const fb = frame(b, mb, (-mb * ux - b.x * chord) / den,
      (-mb * uy - b.y * chord) / den, -lambda);
    const halfSinh = norm / root / factor;
    const length = factor === 1 ? 2 * Math.asinh(halfSinh) : (2 * norm / root) / factor;
    const nx = -fa.y - 2 * lambda * a.x, ny = fa.x - 2 * lambda * a.y;
    return {a, b, ma, mb, fa, fb, nx, ny, halfSinh, length, id, wallIndex};
  }
  function line(a, b) {
    const w = wall(a, b);
    if (!w.length) throw new RangeError('a line requires distinct endpoints');
    return w;
  }
  function readWalls(walls, snapshot = false) {
    const records = compiled.get(walls);
    if (records) return records.data;
    if (!Array.isArray(walls)) {
      throw new TypeError('expected an array of walls or a snapshot from this geometry instance');
    }
    const out = [];
    for (let i = 0; i < walls.length; ++i) {
      const w = walls[i];
      if (!w || typeof w !== 'object') throw new TypeError('expected a wall at index ' + i);
      const a = Array.isArray(w) ? w[0] : w.a, b = Array.isArray(w) ? w[1] : w.b;
      out.push(wall(snapshot && a ? copy(a) : a, snapshot && b ? copy(b) : b, w.id, i));
    }
    return out;
  }
  // A static hierarchy in the Klein disk. Endpoints bound the entire
  // geodesic chord; no metric quantities are approximated by chord lengths.
  function wallBox(w) {
    const ax = 2 * w.a.x / (2 - w.ma), ay = 2 * w.a.y / (2 - w.ma);
    const bx = 2 * w.b.x / (2 - w.mb), by = 2 * w.b.y / (2 - w.mb);
    return {w, left: Math.min(ax, bx), right: Math.max(ax, bx),
      bottom: Math.min(ay, by), top: Math.max(ay, by)};
  }
  function buildTree(items) {
    const box = {left: Infinity, right: -Infinity, bottom: Infinity, top: -Infinity};
    for (const r of items) {
      box.left = Math.min(box.left, r.left); box.right = Math.max(box.right, r.right);
      box.bottom = Math.min(box.bottom, r.bottom); box.top = Math.max(box.top, r.top);
    }
    if (items.length <= 6) return {...box, items};
    const horizontal = box.right - box.left >= box.top - box.bottom;
    const key = horizontal ? r => r.left + r.right : r => r.bottom + r.top;
    items.sort((a, b) => key(a) - key(b));
    const middle = Math.floor(items.length / 2);
    return {...box, a: buildTree(items.slice(0, middle)), b: buildTree(items.slice(middle))};
  }
  function nearby(walls, p, radius) {
    const snapshot = compiled.get(walls);
    if (!snapshot || !snapshot.tree || radius >= 36) return readWalls(walls);
    const m = pointGap(p), d = m / (2 - m);
    const x = 2 * p.x / (2 - m), y = 2 * p.y / (2 - m);
    const h = d * Math.sinh(radius), scale = 1 / (1 + h * h);
    // Solve (u-x)^2 <= h^2 (1-u^2); use 1-x^2 = d^2+y^2 even
    // when rounding has put the Klein center on the unit circle.
    const cx = x * scale, cy = y * scale;
    let rx = h * scale * Math.hypot(d, y, h), ry = h * scale * Math.hypot(d, x, h);
    rx += ROUND * (Math.abs(cx) + rx) + Number.MIN_VALUE;
    ry += ROUND * (Math.abs(cy) + ry) + Number.MIN_VALUE;
    const left = cx - rx, right = cx + rx, bottom = cy - ry, top = cy + ry;
    const root = snapshot.tree;
    if (left <= root.left && right >= root.right && bottom <= root.bottom && top >= root.top) {
      return snapshot.data;
    }
    const result = [];
    function visit(b) {
      if (b.left > right || b.right < left || b.bottom > top || b.top < bottom) return;
      if (b.w) result.push(b.w);
      else if (b.items) { for (const item of b.items) visit(item); }
      else { visit(b.a); visit(b.b); }
    }
    visit(root);
    result.sort((a, b) => a.wallIndex - b.wallIndex);
    return result;
  }
  function prepareWalls(walls) {
    if (compiled.has(walls)) return walls;
    const data = readWalls(walls, true);
    const handle = Object.freeze({count: data.length});
    compiled.set(handle, {data, tree: data.length >= 24 ? buildTree(data.map(wallBox)) : null});
    return handle;
  }

  // Choose the closer end as the polynomial origin. The backward frame
  // reverses both tangent and left normal.
  function support(p, m, w) {
    const ax = p.x - w.a.x, ay = p.y - w.a.y, bx = p.x - w.b.x, by = p.y - w.b.y;
    const aa = ax * ax + ay * ay, bb = bx * bx + by * by;
    const first = Math.max(aa, bb) < 1e-280
      ? Math.hypot(ax, ay) * Math.sqrt(w.mb) <= Math.hypot(bx, by) * Math.sqrt(w.ma)
      : aa * w.mb <= bb * w.ma;
    const f = first ? w.fa : w.fb, dx = first ? ax : bx, dy = first ? ay : by;
    const sign = first ? 1 : -1, v2 = first ? aa : bb;
    // Evaluate about the disk origin for a tiny player near the middle
    // of a long wall. Evaluating about an endpoint would subtract O(1)
    // terms to measure a distance potentially many orders smaller.
    const central = p.x * p.x + p.y * p.y < v2;
    const s = central
      ? (2 / m) * (w.nx * p.x + w.ny * p.y + w.fa.lambda * (2 - m))
      : sign * (2 / m) * ((f.x * dy - f.y * dx) + f.lambda * v2);
    const gx = central ? w.nx + p.x * (s + 2 * w.fa.lambda)
      : sign * (-f.y + 2 * f.lambda * dx) + p.x * s;
    const gy = central ? w.ny + p.y * (s + 2 * w.fa.lambda)
      : sign * ( f.x + 2 * f.lambda * dy) + p.y * s;
    const along = Math.asinh(((2 / m) * ((f.x * dx + f.y * dy) + f.nu * v2)) / Math.hypot(1, s));
    return {s, gx, gy, along: first ? along : w.length - along, first, near: along};
  }
  function supportPoint(p, w, f) {
    if (f.s === 0) return copy(p);
    // Favor a short normal projection over interpolating a long chord.
    const delta = Math.asinh(f.s);
    if (Math.abs(delta) <= Math.abs(f.near) && Math.abs(delta) < 16) {
      const scale = -delta / Math.hypot(f.gx, f.gy) / k;
      return g.exp(p, {x: scale * f.gx, y: scale * f.gy});
    }
    if (f.along >= 0 && f.along <= w.length) {
      return g.interpolate(w.a, w.b, f.along / w.length);
    }
    const anchor = f.first ? w.fa : w.fb;
    return g.exp(anchor.a, {x: anchor.x * f.near / k, y: anchor.y * f.near / k});
  }
  function projectLine(p, a, b) {
    const w = line(a, b), f = support(p, pointGap(p), w);
    const d = f.s === 0 ? 0 : Math.asinh(f.s) / k, norm = Math.hypot(f.gx, f.gy);
    return {point: supportPoint(p, w, f), distance: Math.abs(d), signedDistance: d,
      along: f.along / k, normal: {x: f.gx / norm, y: f.gy / norm}};
  }
  function leftNormal(p, w) {
    if (!w.length) return null;
    const f = support(p, pointGap(p), w), norm = Math.hypot(f.gx, f.gy);
    return {x: f.gx / norm, y: f.gy / norm};
  }
  function signedDistanceToLine(p, a, b) {
    const s = support(p, pointGap(p), line(a, b)).s;
    return s === 0 ? 0 : Math.asinh(s) / k;
  }
  function distanceToLine(p, a, b) { return Math.abs(signedDistanceToLine(p, a, b)); }

  function nearest(p, m, w, f = w.length ? support(p, m, w) : null) {
    if (f && f.near > 0) {
      // In Fermi coordinates cosh d(p,end)=cosh(delta) cosh(along).
      // The nearer endpoint is the nearer coordinate on the support, so
      // near>0 from that endpoint already implies an interior projection.
      const scale = (f.s < 0 ? -1 : 1) / Math.hypot(f.gx, f.gy);
      return {d: Math.asinh(Math.abs(f.s)), nx: f.gx * scale, ny: f.gy * scale,
        feature: 'edge', along: clamp(f.along, 0, w.length)};
    }
    const first = !f || f.first, q = first ? w.a : w.b, h = first ? w.ma : w.mb;
    const dx = p.x - q.x, dy = p.y - q.y, chord = Math.hypot(dx, dy);
    const feature = !f ? 'point' : first ? 'a' : 'b';
    if (chord === 0) {
      const norm = f ? Math.hypot(f.gx, f.gy) : 1;
      return {d: 0, nx: f ? f.gx / norm : 1, ny: f ? f.gy / norm : 0,
        feature, along: first ? 0 : w.length};
    }
    const root = Math.sqrt(m * h), den = Math.hypot(chord, root);
    const factor = chord < MIN_NORMAL ? 2 ** 512 : 1;
    const norm = factor === 1 ? chord : Math.hypot(dx * factor, dy * factor);
    return {d: factor === 1 ? 2 * Math.asinh(chord / root) : (2 * norm / root) / factor,
      nx: (m * (dx * factor / norm) + p.x * chord) / den,
      ny: (m * (dy * factor / norm) + p.y * chord) / den,
      feature, along: first ? 0 : w.length};
  }
  function closestResult(w, q, p) {
    const t = w.length ? q.along / w.length : 0;
    const point = t === 0 ? copy(w.a) : t === 1 ? copy(w.b)
      : q.d < Math.min(q.along, w.length - q.along, 16)
        ? g.exp(p, {x: -q.d * q.nx / k, y: -q.d * q.ny / k})
        : g.interpolate(w.a, w.b, t);
    const distance = q.d > 0 && q.d < MIN_NORMAL && q.feature !== 'edge'
      ? g.distance(p, point) : q.d / k;
    return {point, distance, along: q.along / k, t, feature: q.feature,
      normal: {x: q.nx, y: q.ny}};
  }
  function closestOnSegment(p, a, b) {
    const w = wall(a, b);
    return closestResult(w, nearest(p, pointGap(p), w), p);
  }
  function distanceToSegment(p, a, b) {
    const q = nearest(p, pointGap(p), wall(a, b));
    return q.d > 0 && q.d < MIN_NORMAL && q.feature !== 'edge'
      ? g.distance(p, q.feature === 'b' ? b : a) : q.d / k;
  }

  // Exact projective topology for authoring and validation. The inputs are
  // the actual binary64 rationals, not their intended pre-rounding values.
  // No BigInts are used in ray casting, nearest-point queries or collision.
  function cross(a, b) {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0]];
  }
  function meet(w, v) {
    const lifts = [w.a, w.b, v.a, v.b].map(p => homogeneous(p));
    const [a, b, c, d] = lifts;
    const [x, y, t] = cross(cross(a, b), cross(c, d));
    const gap = t * t - x * x - y * y;
    const relation = gap > 0n ? 'intersecting' : gap < 0n ? 'ultraparallel'
      : t === 0n ? 'coincident' : 'asymptotic';
    return {relation, x, y, t, gap, lifts};
  }
  function scaledInteger(v, exponent) {
    if (v === 0n) return 0;
    const a = v < 0n ? -v : v, shift = Math.max(0, a.toString(2).length - 64);
    return (v < 0n ? -1 : 1) * Number(a >> BigInt(shift)) * 2 ** (shift - exponent);
  }
  function lineRelation(a, b, c, d) {
    return meet(line(a, b), line(c, d)).relation;
  }
  function meetPoint(h) {
    // Round |X| / (|T| + sqrt(gap)) directly to nearest-even binary64.
    // A separately rounded numerator and denominator can lose the entire
    // radial gap of a point within a few ulps of the ideal boundary.
    const t = h.t < 0n ? -h.t : h.t, bits = t.toString(2).length;
    const e = Math.max(0, bits - 420);
    const den = scaledInteger(t, e) + Math.sqrt(scaledInteger(h.gap, 2 * e));
    function coordinate(x) {
      if (x === 0n) return 0;
      const a = x < 0n ? -x : x;
      // Find the exact exponent bin, clamping at the subnormal spacing.
      let power = Math.max(-1022, a.toString(2).length - bits);
      while (power > -1022) {
        const r = (a << BigInt(-power)) - t;
        if (r >= 0n && r * r >= h.gap) break;
        --power;
      }
      const shift = 52 - power, b = a << BigInt(shift);
      let j = BigInt(Math.round(scaledInteger(b, e) / den));
      // Compare b / (t + sqrt(gap)) with i/2 using only integers.
      function compare(i) {
        const r = 2n * b - i * t;
        if (r < 0n) return -1n;
        return r * r - i * i * h.gap;
      }
      for (;;) {
        const hi = compare(2n * j + 1n);
        if (hi > 0n || (hi === 0n && (j & 1n))) { ++j; continue; }
        if (j > 0n) {
          const lo = compare(2n * j - 1n);
          if (lo < 0n || (lo === 0n && (j & 1n))) { --j; continue; }
        }
        break;
      }
      const value = Number(j) * 2 ** -shift;
      return (x < 0n) === (h.t < 0n) || value === 0 ? value : -value;
    }
    return resultPoint(coordinate(h.x), coordinate(h.y));
  }
  function lineIntersection(a, b, c, d) {
    const w = line(a, b), v = line(c, d), h = meet(w, v);
    if (h.relation === 'coincident') return {kind: 'coincident', point: null};
    if (h.relation !== 'intersecting') return null;
    const point = meetPoint(h);
    const [A, B, C, D] = h.lifts, q = [h.x, h.y, h.t];
    const s = arcParameter(A, B, q, w, true), r = arcParameter(C, D, q, v, true);
    return {kind: 'point', point, distance: Math.abs(s.distance), along: s.distance,
      alongB: r.distance, t: s.t, u: r.t};
  }
  function projectiveOrder(a, b, axis) {
    const s = a[axis] * b[2] - a[2] * b[axis];
    return s === 0n ? 0 : s < 0n ? -1 : 1;
  }
  function betweenOnLine(q, a, b) {
    return projectiveOrder(q, a, 0) * projectiveOrder(q, b, 0) <= 0
      && projectiveOrder(q, a, 1) * projectiveOrder(q, b, 1) <= 0;
  }
  function exactLeftNormal(q, [u, v, w]) {
    if (u === 0n && v === 0n && w === 0n) return null;
    // At the exact meet p the disk gradient is parallel to (u,v) + w p.
    // Form uT+wX and vT+wY before rounding; the separate terms can be
    // enormous compared with the norm of the gradient near the horizon.
    const sign = q[2] < 0n ? -1n : 1n;
    const a = sign * (u * q[2] + w * q[0]), b = sign * (v * q[2] + w * q[1]);
    const gap = -lorentzInt(q, q), bits = x => (x < 0n ? -x : x).toString(2).length;
    const j = Math.floor(bits(gap) / 2), root = Math.sqrt(scaledInteger(gap, 2 * j));
    const e = Math.max(bits(a), bits(b), bits(u) + j, bits(v) + j);
    const x = scaledInteger(a, e) + scaledInteger(u, e - j) * root;
    const y = scaledInteger(b, e) + scaledInteger(v, e - j) * root;
    const norm = Math.hypot(x, y);
    return {x: x / norm, y: y / norm};
  }
  function meetSegmentsInt(h) {
    const l = cross(h[0], h[1]), m = cross(h[2], h[3]);
    function side(line, i) {
      const a = h[i], s = line[0] * a[0] + line[1] * a[1] + line[2] * a[2];
      return s === 0n ? 0 : s < 0n ? -1 : 1;
    }
    const compare = (i, j, axis) => projectiveOrder(h[i], h[j], axis);
    const between = (i, j) => betweenOnLine(h[i], h[j], h[j + 1]);
    const s = [side(m, 0), side(m, 1), side(l, 2), side(l, 3)];
    if (s[0] * s[1] > 0 || s[2] * s[3] > 0) return null;
    let start, end, first, last, overlap = false;
    if (s.every(z => z !== 0)) {
      // Proper crossing. The signs guarantee a finite meet.
      const [x, y, t] = cross(l, m);
      start = end = [x, y, t];
    } else {
      // Also covers shared endpoints and one or two degenerate segments.
      const indices = [0, 1, 2, 3].filter(i => s[i] === 0 && between(i, i < 2 ? 2 : 0));
      if (!indices.length) return null;
      const axis = compare(0, 1, 0) ? 0 : 1;
      const dir = compare(1, 0, axis);
      indices.sort((i, j) => dir * compare(i, j, axis));
      first = indices[0]; last = indices[indices.length - 1];
      start = h[first]; end = h[last];
      overlap = compare(first, last, axis) !== 0;
    }
    return {start, end, first, last, overlap, m};
  }
  function exactSegments(w, v, lifts) {
    const p = [w.a, w.b, v.a, v.b], h = lifts || p.map(q => homogeneous(q));
    const hit = meetSegmentsInt(h);
    if (!hit) return null;
    const {start, end, first, last, overlap, m} = hit;
    const [x, y, t] = start;
    const point = first === undefined ? meetPoint({x, y, t, gap: t * t - x * x - y * y}) : copy(p[first]);
    const endPoint = last === undefined ? copy(point) : copy(p[last]);
    const initial = arcParameter(h[0], h[1], start, w), r = arcParameter(h[2], h[3], start, v);
    const e = overlap ? arcParameter(h[0], h[1], end, w) : initial;
    const z = overlap ? arcParameter(h[2], h[3], end, v) : r;
    const normal = exactLeftNormal(start, m);
    return {kind: overlap ? 'overlap' : 'point', point, endPoint, distance: initial.distance,
      endDistance: e.distance, t: initial.t, endT: e.t, u: r.t, endU: z.t, normal};
  }

  // Static clearance oracle. Work entirely with unnormalized homogeneous
  // integer vectors until the winning pair and its incidence are known.
  function lorentzInt(a, b) { return a[0] * b[0] + a[1] * b[1] - a[2] * b[2]; }
  function normalInt(a, b) {
    const [x, y, t] = cross(a, b);
    return [x, y, -t];
  }
  function perpendicularFoot(p, n, nn) {
    const s = lorentzInt(p, n);
    return [nn * p[0] - s * n[0], nn * p[1] - s * n[1], nn * p[2] - s * n[2]];
  }
  function separation(a, b) {
    // sinh^2(kd) = (<A,B>^2 - <A,A><B,B>)/(<A,A><B,B>).
    const d = lorentzInt(a, a) * lorentzInt(b, b), s = lorentzInt(a, b);
    return {num: s * s - d, den: d};
  }
  function arcParts({num, den}) {
    if (num === 0n) return {v: 0, e: 0};
    const n = num.toString(2).length, d = den.toString(2).length;
    const e = Math.floor((n - d) / 2);
    // Scale before division or sqrt. A near-flat physical length can
    // survive even when its dimensionless square underflows binary64.
    const a = Math.sqrt(scaledInteger(num, n) / scaledInteger(den, d)
      * (n - d === 2 * e ? 1 : 2));
    // At e < -40 the relative asinh correction is below 2^-78.
    return e < -40 ? {v: a, e} : {v: Math.asinh(a * 2 ** e), e: 0};
  }
  function scaleBinary(v, e) {
    if (e < -1022) return (v * 2 ** -1022) * 2 ** (e + 1022);
    if (e > 1023) return (v * 2 ** 1023) * 2 ** (e - 1023);
    return v * 2 ** e;
  }
  function arcParameter(a, b, q, segment, signed = false) {
    // A finite meet can round to an endpoint even when the true arc
    // fraction is far from 0 or 1. Measure on the integer lift itself.
    if (!segment.length || q === a) return {distance: 0, t: 0};
    const part = arcParts(separation(a, q));
    if (part.v === 0) return {distance: 0, t: 0};
    const axis = projectiveOrder(b, a, 0) ? 0 : 1;
    const dir = signed ? projectiveOrder(q, a, axis) * projectiveOrder(b, a, axis)
      * (q[2] < 0n ? -1 : 1) : 1;
    const total = segment.length < MIN_NORMAL ? arcParts(separation(a, b)) : {v: segment.length, e: 0};
    const t = projectiveOrder(q, b, axis) === 0 ? 1
      : scaleBinary(part.v / total.v, part.e - total.e);
    if (!Number.isFinite(t)) throw new RangeError('arc fraction is outside the representable range');
    return {distance: dir * scaleBinary(part.v / k, part.e), t: signed ? dir * t : clamp(t, 0, 1)};
  }
  function closestDisjointInt(h) {
    const [A, B, C, D] = h;
    const n = normalInt(A, B), m = normalInt(C, D);
    const nn = lorentzInt(n, n), mm = lorentzInt(m, m), nm = lorentzInt(n, m);
    let best;
    function offer(x, y, kind = 'endpoint') {
      const q = separation(x, y);
      if (!best || q.num * best.den < best.num * q.den) best = {...q, x, y, kind};
    }
    for (const start of [A, B]) {
      for (const end of [C, D]) offer(start, end);
      if (mm > 0n) {
        const foot = perpendicularFoot(start, m, mm);
        if (betweenOnLine(foot, C, D)) offer(start, foot);
      }
    }
    if (nn > 0n) {
      for (const end of [C, D]) {
        const foot = perpendicularFoot(end, n, nn);
        if (betweenOnLine(foot, A, B)) offer(foot, end);
      }
    }
    if (nm * nm > nn * mm) {
      // Ultraparallel supports. Project each spacelike normal onto the
      // opposite plane to obtain the two timelike common-perpendicular feet.
      const x = perpendicularFoot(m, n, nn), y = perpendicularFoot(n, m, mm);
      if (betweenOnLine(x, A, B) && betweenOnLine(y, C, D)) offer(x, y, 'perpendicular');
    }
    return best;
  }
  // Private, also used by the outward-rounded deformation proof. Accept
  // arbitrary future timelike integer representatives, not rounded disks.
  internals.separationInt = h => meetSegmentsInt(h)
    ? {num: 0n, den: 1n} : closestDisjointInt(h);
  function closestSegments(a, b, c, d) {
    const w = wall(a, b), v = wall(c, d);
    const points = [a, b, c, d], h = points.map(p => homogeneous(p));
    const hit = exactSegments(w, v, h);
    if (hit) return {kind: hit.kind, distance: 0, point: hit.point,
      wallPoint: copy(hit.point), t: hit.t, u: hit.u};
    const [A, B, C, D] = h, best = closestDisjointInt(h);
    function disk(x) {
      const i = h.indexOf(x);
      if (i >= 0) return copy(points[i]);
      return meetPoint({x: x[0], y: x[1], t: x[2], gap: -lorentzInt(x, x)});
    }
    const arc = arcParts(best), distance = scaleBinary(arc.v / k, arc.e);
    if (!(distance > 0) || !Number.isFinite(distance)) {
      throw new RangeError('positive clearance is outside the representable distance range');
    }
    return {kind: best.kind, distance, point: disk(best.x), wallPoint: disk(best.y),
      t: arcParameter(A, B, best.x, w).t, u: arcParameter(C, D, best.y, v).t};
  }

  function beam(origin, angle) {
    const m = pointGap(origin), u = unit(finite(angle, 'angle'));
    const f = frame(origin, m, u.x, u.y);
    if (u.x !== 0 && u.y !== 0) f.angleError = 4 * EPS * Math.min(Math.PI, Math.abs(angle));
    return f;
  }
  function components(f, q, m) {
    const dx = q.x - f.a.x, dy = q.y - f.a.y, v2 = dx * dx + dy * dy;
    const s = (2 / m) * ((f.x * dy - f.y * dx) + f.lambda * v2);
    const w = (2 / m) * ((f.x * dx + f.y * dy) + f.nu * v2);
    const error = ROUND * (2 / m) *
      (Math.abs(f.x * dy) + Math.abs(f.y * dx) + Math.abs(f.lambda) * v2);
    // Rays defined by a rounded angle may have a small transverse residual
    // even when one term of the determinant vanishes.
    // Coordinate rounding of an endpoint generated by a preceding motion
    // can dominate a very short ray, especially in a distant chart.
    const gx = -f.y + 2 * f.lambda * dx, gy = f.x + 2 * f.lambda * dy;
    const positionError = 8 * EPS * (Math.abs(q.x * gx) + Math.abs(q.y * gy)) / m;
    // In particular do not scale a cardinal ray's transverse error by its
    // much larger longitudinal coordinate near the ideal boundary.
    const alignment = error + positionError + Math.abs(w) * f.angleError;
    return {s, w, error, alignment};
  }
  function rayHit(f, w, start, end, u, endU) {
    function at(s, fraction) {
      if (s === 0) return copy(f.a);
      if (s < Math.min(16, w.length * fraction, w.length * (1 - fraction))) {
        return g.exp(f.a, {x: f.x * s / k, y: f.y * s / k});
      }
      return g.interpolate(w.a, w.b, fraction);
    }
    const point = at(start, u);
    const endPoint = end === start ? copy(point) : at(end, endU);
    const normal = leftNormal(point, w);
    return {kind: start === end ? 'point' : 'overlap', point, endPoint,
      distance: start / k, endDistance: end / k, u, endU, normal};
  }
  function transverseScale(f) {
    return (Math.abs(f.a.x * f.y) + Math.abs(f.a.y * f.x)) / f.m;
  }
  function cast(f, w, limit) {
    const a = components(f, w.a, w.ma), b = w.length ? components(f, w.b, w.mb) : a;
    const sa = Math.abs(a.s) <= a.alignment ? 0 : a.s;
    const sb = Math.abs(b.s) <= b.alignment ? 0 : b.s;
    if ((sa > 0 && sb > 0) || (sa < 0 && sb < 0)) return null;
    const startTol = 8 * EPS * (Math.abs(f.a.x) + Math.abs(f.a.y)) / f.m;
    if (sa === 0 && sb === 0) {
      // Collinear. Work with true signed arc length, including a point wall.
      const x = Math.asinh(a.w), y = Math.asinh(b.w);
      const lo = Math.min(x, y), hi = Math.max(x, y);
      if (hi < -startTol || lo > limit + ROUND * Math.abs(lo) + startTol) return null;
      const s = Math.min(limit, Math.max(0, lo));
      const e = Math.max(s, Math.min(limit, hi));
      const at = z => x === y ? 0 : clamp((z - x) / (y - x), 0, 1);
      return rayHit(f, w, s, e, at(s), at(e));
    }
    // Opposite sides: the future-pointing Lorentz combination
    // alpha A + beta B has exactly zero transverse component.
    const scale = Math.max(Math.abs(sa), Math.abs(sb));
    const alpha = Math.abs(sb) / scale, beta = Math.abs(sa) / scale;
    const norm = Math.hypot(alpha + beta, 2 * Math.sqrt(alpha * beta) * w.halfSinh);
    const t1 = alpha * a.w, t2 = beta * b.w;
    let s = Math.asinh((t1 + t2) / norm);
    if (sa !== 0 && sb !== 0 && 128 * Math.abs(t1 + t2) <= Math.abs(t1) + Math.abs(t2)) {
      // A short ray crossing a much longer wall can lose its entire
      // longitudinal component. Independently solve S0 cosh s + B sinh s=0.
      const h = support(f.a, f.m, w), b0 = f.x * h.gx + f.y * h.gy;
      const angularNoise = (ROUND + f.angleError) * Math.hypot(h.gx, h.gy);
      if (Math.abs(b0) > angularNoise && Math.abs(h.s) < 0.5 * Math.abs(b0)) {
        // Interpolate transverse endpoint uncertainty by the normal
        // Jacobi field. The discarded longitudinal sum is not an error
        // bound for this independent root (e.g. a tiny off-axis wall).
        const z = clamp(h.along, 0, w.length), den = Math.sinh(w.length);
        const local = startTol + 4 * EPS * (transverseScale(w.fa) * (Math.sinh(w.length - z) / den)
          + transverseScale(w.fb) * (Math.sinh(z) / den));
        s = Math.abs(h.s) <= local ? 0 : Math.atanh(-h.s / b0);
      } else if (Math.abs(t1 + t2) <= ROUND * (Math.abs(t1) + Math.abs(t2))) s = 0;
    }
    if (Math.abs(s) <= startTol) s = 0;
    if (s < 0 || s > limit + ROUND * Math.abs(s) + startTol) return null;
    s = Math.min(s, limit);
    const u = sa === 0 ? 0 : sb === 0 ? 1
      : clamp(Math.asinh(beta * Math.sinh(w.length) / norm) / w.length, 0, 1);
    return rayHit(f, w, s, s, u, u);
  }
  function rayLimit(maxDistance) {
    return maxDistance === Infinity ? Infinity : lengthInChart(maxDistance, 'maxDistance');
  }
  function raySegment(origin, angle, a, b, maxDistance = Infinity) {
    return cast(beam(origin, angle), wall(a, b), rayLimit(maxDistance));
  }
  function raycast(origin, angle, walls, maxDistance = Infinity) {
    const f = beam(origin, angle), limit = rayLimit(maxDistance);
    let best = null;
    const tol = ROUND * (limit + (Math.abs(origin.x) + Math.abs(origin.y)) / f.m);
    for (const w of nearby(walls, origin, limit + tol)) {
      const h = cast(f, w, limit);
      if (h && (!best || h.distance < best.distance)) {
        best = {...h, wallIndex: w.wallIndex, id: w.id};
      }
    }
    return best;
  }
  function segmentIntersection(a, b, c, d, options = {}) {
    if (!options || typeof options !== 'object' || Array.isArray(options)
      || (options.exact !== undefined && typeof options.exact !== 'boolean')) {
      throw new TypeError('segmentIntersection expects {exact?: boolean}');
    }
    const w = wall(a, b), v = wall(c, d);
    if (options.exact) return exactSegments(w, v);
    if (!w.length) {
      const q = nearest(a, w.ma, v);
      const eps = v.length ? ROUND * Math.min(v.length, 1)
        + 8 * EPS * (Math.abs(a.x) + Math.abs(a.y)) / w.ma : 0;
      if (q.d > eps) return null;
      const u = v.length ? q.along / v.length : 0;
      const f = frame(a, w.ma, 1, 0);
      return {...rayHit(f, v, 0, 0, u, u), t: 0, endT: 0};
    }
    // A short segment determines its tangent less accurately than an
    // explicit ray angle. The two endpoint contributions scale as coth L
    // and csch L (normal Jacobi field with fixed boundary data).
    const ea = transverseScale(w.fa), eb = transverseScale(w.fb);
    w.fa.angleError = 4 * EPS * (ea / Math.tanh(w.length) + eb / Math.sinh(w.length));
    if (!Number.isFinite(w.fa.angleError)) return exactSegments(w, v);
    const hit = cast(w.fa, v, w.length);
    if (!hit) return null;
    return {...hit, t: clamp(hit.distance * k / w.length, 0, 1),
      endT: clamp(hit.endDistance * k / w.length, 0, 1)};
  }

  function settings(radius, options) {
    if (!options || typeof options !== 'object' || Array.isArray(options)) {
      throw new TypeError('expected collision options');
    }
    const r = lengthInChart(radius, 'radius', false);
    const sh = Math.sinh(r), ch = Math.cosh(r);
    if (!Number.isFinite(sh) || !Number.isFinite(ch)) {
      throw new RangeError('radius is too large for the current curvature');
    }
    const tolerance = options.tolerance === undefined ? 1e-10 * r
      : lengthInChart(options.tolerance, 'tolerance');
    if (tolerance >= r) throw new RangeError('tolerance must be less than radius');
    const correction = options.maxCorrection === undefined ? 2 * r
      : lengthInChart(options.maxCorrection, 'maxCorrection');
    const iterations = options.maxIterations === undefined ? 8 : options.maxIterations;
    if (!Number.isSafeInteger(iterations) || iterations < 1 || iterations > 64) {
      throw new RangeError('maxIterations must be an integer in [1,64]');
    }
    for (const key of ['slide', 'resolve', 'blockingOnly']) {
      if (options[key] !== undefined && typeof options[key] !== 'boolean') {
        throw new TypeError(key + ' must be boolean');
      }
    }
    return {r, sh, ch, tolerance, correction, iterations,
      slide: options.slide !== false, resolve: options.resolve !== false,
      blockingOnly: options.blockingOnly === true};
  }
  function noise(p, m, cfg, traveled = 0) {
    return ROUND * (cfg.r + traveled + (Math.abs(p.x) + Math.abs(p.y)) / m);
  }
  function slack(p, m, cfg, traveled = 0) {
    // The representation error of a disk coordinate is amplified by the
    // metric. Fail explicitly when it could consume a substantial radius.
    const error = noise(p, m, cfg, traveled);
    if (error >= 0.25 * cfg.r) {
      throw new RangeError('player radius is unresolved at this precision. Recenter the collision chart');
    }
    return Math.max(cfg.tolerance, error);
  }
  function contact(w, q, p, cfg, at) {
    const c = closestResult(w, q, p);
    return {id: w.id, wallIndex: w.wallIndex, point: copy(p), wallPoint: c.point,
      normal: c.normal, feature: c.feature, u: c.t, distance: at / k,
      clearance: (q.d - cfg.r) / k};
  }

  // INTERNAL sentinel NaN requests an independent convex search near a
  // repeated root. Never discard a small positive discriminant as a tangent.
  function differenceRoot(a, b, error) {
    if (a < b - error) return Infinity;
    if (a <= b + error) return NaN;
    return Math.sqrt(a - b) * Math.sqrt(a + b);
  }
  function capTime(ray, q, m, cfg, uncertainty) {
    const u = components(ray, q, m);
    if (u.w <= 0) return Infinity;
    const h = Math.abs(u.s), c = Math.hypot(1, h);
    const root = differenceRoot(cfg.sh, h, u.error + cfg.ch * uncertainty);
    if (!Number.isFinite(root)) return root;
    // cosh d(Q,X(s)) = c*cosh(s - asinh(w/c)).
    return Math.max(0, Math.asinh(u.w / c) - Math.asinh(root / c));
  }
  function sideTime(ray, f, cfg, uncertainty) {
    // First entry into the infinite strip. If already inside the strip,
    // entry into the finite capsule can only occur through an end cap.
    const a = Math.abs(f.s);
    if (a <= cfg.sh) return Infinity;
    const b = -Math.sign(f.s) * (ray.x * f.gx + ray.y * f.gy);
    if (b <= 0) return Infinity;
    // a cosh(s) - b sinh(s) = sinh(r). The discriminant also equals
    // cosh(r)^2 - det(ray,grad(sinh(delta)))^2. Pick the lower scale.
    let root;
    if (a < 1) {
      const d = Math.sqrt(a - cfg.sh) * Math.sqrt(a + cfg.sh);
      const band = ROUND * (Math.abs(ray.x * f.gx) + Math.abs(ray.y * f.gy) + d)
        + (a / (b + d)) * (ROUND * a + 2 * cfg.ch * uncertainty);
      root = differenceRoot(b, d, band);
    } else {
      const t1 = ray.x * f.gy, t2 = ray.y * f.gx;
      root = differenceRoot(cfg.ch, Math.abs(t1 - t2),
        ROUND * (Math.abs(t1) + Math.abs(t2) + cfg.ch + a) + cfg.sh * uncertainty);
    }
    if (!Number.isFinite(root)) return root;
    // Rationalized tanh(s/2) near zero; logarithmic root away from zero
    // avoids the saturated tanh of a long flight.
    const half = (a - cfg.sh) / (b + root);
    return half < 0.5 ? 2 * Math.atanh(half)
      : Math.log(a + b) - Math.log(cfg.sh + root);
  }
  // Rare fallback for an ill-conditioned discriminant. Work on the whole
  // finite segment, not on the supporting strip. A subgradient brackets
  // the unique minimum until we find an interior sample. Then bisect the
  // first boundary crossing, without stepping over a narrow contact.
  function refineTime(ray, angle, w, max, cfg, tol, blocking) {
    const bound = Math.max(g.distance(ray.a, w.a), g.distance(ray.a, w.b)) * k + cfg.r;
    let lo = 0, hi = Math.min(max, bound + tol);
    function sample(s) {
      const p = g.move(ray.a, angle, s / k), m = pointGap(p);
      const q = nearest(p, m, w), v = unit(g.transportAngle(ray.a, p, angle));
      return {s, gap: q.d - cfg.r, speed: v.x * q.nx + v.y * q.ny,
        error: Math.max(noise(ray.a, ray.m, cfg), noise(p, m, cfg, s))};
    }
    let best = sample(hi), interior = best.gap < -best.error;
    if (!interior && best.speed > 0) {
      for (let i = 0; i < 64; ++i) {
        const mid = lo + (hi - lo) * 0.5;
        if (mid === lo || mid === hi) break;
        const q = sample(mid);
        if (q.gap < -q.error) { hi = mid; interior = true; break; }
        if (Math.abs(q.speed) < Math.abs(best.speed) || q.gap < best.gap - best.error) best = q;
        if (q.speed <= 0) lo = mid;
        else hi = mid;
      }
    }
    if (!interior) {
      if (best.gap > Math.max(best.error, tol)) return Infinity;
      const angleError = ROUND + best.error / Math.tanh(cfg.r);
      if (best.s === max && best.speed < -angleError) return best.s;
      // Preserve this classification. At a tiny cap the normal recomputed
      // from the rounded contact point can have a much larger angle error.
      return blocking ? Infinity : {grazing: best.s};
    }
    // Earlier derivative samples within the round-off band may already
    // be just inside the obstacle. Zero is known to be outside.
    lo = 0;
    for (let i = 0; i < 64; ++i) {
      const mid = lo + (hi - lo) * 0.5;
      if (mid === lo || mid === hi) break;
      if (sample(mid).gap > 0) lo = mid;
      else hi = mid;
    }
    return hi;
  }
  function wallTime(ray, angle, w, max, cfg, tol, blocking, refine) {
    const f = w.length ? support(ray.a, ray.m, w) : null;
    const q = nearest(ray.a, ray.m, w, f);
    const speed = ray.x * q.nx + ray.y * q.ny;
    if (q.d <= cfg.r + tol) {
      return q.d < cfg.r - tol || !blocking || (max > 0 && speed < -ROUND) ? 0 : Infinity;
    }
    // Distance to a convex set is convex along a geodesic. Its tangent
    // supplies a stronger rejection test than just d0 > r + max.
    const rangeTol = tol + ROUND * max;
    if (speed >= 0 || q.d + speed * max > cfg.r + rangeTol) return Infinity;
    if (refine) return refineTime(ray, angle, w, max, cfg, tol, blocking);
    const uncertainty = noise(ray.a, ray.m, cfg);
    let hit = capTime(ray, w.a, w.ma, cfg, uncertainty);
    if (w.length) {
      hit = Math.min(hit, capTime(ray, w.b, w.mb, cfg, uncertainty));
      const edge = sideTime(ray, f, cfg, uncertainty);
      if (Number.isNaN(edge)) return refineTime(ray, angle, w, max, cfg, tol, blocking);
      if (edge < hit && edge <= max + rangeTol) {
        const p = g.move(ray.a, angle, edge / k), m = pointGap(p);
        const test = support(p, m, w);
        // A strip root beyond either endpoint is not a hit on the wall.
        if (test.near >= -Math.max(tol, slack(p, m, cfg, edge))) hit = edge;
      }
    }
    if (Number.isNaN(hit)) return refineTime(ray, angle, w, max, cfg, tol, blocking);
    return hit <= max + rangeTol ? Math.min(max, hit) : Infinity;
  }
  function sweep(start, angle, length, cfg, list, blocking, refine = false) {
    const ray = beam(start, angle);
    if (!list.length) return null;
    const tol = slack(start, ray.m, cfg);
    let s = Infinity, activeAt = Infinity;
    for (const w of list) {
      const t = wallTime(ray, angle, w, Math.min(length, s), cfg, tol, blocking, refine);
      if (typeof t === 'number') {
        s = Math.min(s, t);
        activeAt = Math.min(activeAt, t);
      } else s = Math.min(s, t.grazing);
      if (s === 0) break;
    }
    if (s === Infinity) return null;
    const point = g.move(start, angle, s / k), m = pointGap(point);
    const hitTol = Math.max(tol, slack(point, m, cfg, s));
    const v = unit(g.transportAngle(start, point, angle));
    const contacts = [];
    let primary = null, minSpeed = Infinity, deepest = 0;
    for (const w of list) {
      const q = nearest(point, m, w);
      if (q.d > cfg.r + hitTol) continue;
      const c = contact(w, q, point, cfg, s);
      contacts.push(c);
      const approach = q.nx * v.x + q.ny * v.y;
      const depth = q.d < cfg.r - hitTol ? cfg.r - q.d : 0;
      if (depth > deepest || (depth === deepest && approach < minSpeed)) {
        primary = c;
        minSpeed = approach;
        deepest = depth;
      }
    }
    if (!primary || (s > 0 && deepest > 0)) {
      if (!refine) return sweep(start, angle, length, cfg, list, blocking, true);
      throw new RangeError('contact residual exceeds numerical tolerance. Recenter the collision chart');
    }
    const incoming = activeAt <= s + hitTol && minSpeed < -ROUND && length > 0;
    return {kind: deepest ? 'overlap' : incoming ? 'hit' : 'touch',
      point, distance: s / k, fraction: length ? s / length : 0, normal: primary.normal,
      wallIndex: primary.wallIndex, id: primary.id, contacts, tolerance: hitTol / k};
  }
  function sweepCircle(start, angle, distance, radius, walls, options = {}) {
    const length = lengthInChart(distance, 'distance'), cfg = settings(radius, options);
    const reach = length + cfg.r + Math.max(cfg.tolerance, 0.25 * cfg.r);
    return sweep(start, angle, length, cfg, nearby(walls, start, reach), cfg.blockingOnly);
  }

  // Euclidean projection of (x,y) in ONE tangent plane onto n_i.v >= b_i.
  // An added violated half-plane puts the new optimum on its boundary;
  // there all preceding inequalities reduce to one interval.
  function projectHalfPlanes(x, y, planes, tol) {
    let px = x, py = y;
    for (let i = 0; i < planes.length; ++i) {
      const {nx, ny, b} = planes[i];
      if (nx * px + ny * py >= b - tol) continue;
      let lo = -Infinity, hi = Infinity;
      for (let j = 0; j < i; ++j) {
        const h = planes[j];
        const a = nx * h.ny - ny * h.nx;
        const rhs = h.b - b * (nx * h.nx + ny * h.ny);
        if (Math.abs(a) <= ROUND) {
          if (rhs > tol) return null;
        } else if (a > 0) lo = Math.max(lo, rhs / a);
        else hi = Math.min(hi, rhs / a);
      }
      if (lo > hi + tol) return null;
      const t = clamp(nx * y - ny * x, lo, hi);
      px = nx * b - ny * t;
      py = ny * b + nx * t;
    }
    return {x: px, y: py};
  }
  function resolve(start, cfg, list) {
    const m = pointGap(start), tol = list.length ? slack(start, m, cfg) : 0;
    const planes = [], contacts = [];
    for (const w of list) {
      const q = nearest(start, m, w);
      if (q.d > cfg.r + cfg.correction + tol) continue;
      // At zero distance either supporting normal is a subgradient. Orient
      // ties consistently, even for duplicate walls with reversed endpoints.
      if (q.d === 0 && (q.nx < 0 || (q.nx === 0 && q.ny < 0))) {
        q.nx = -q.nx; q.ny = -q.ny;
      }
      planes.push({nx: q.nx, ny: q.ny, b: cfg.r - q.d});
      if (q.d < cfg.r - tol) contacts.push(contact(w, q, start, cfg, 0));
    }
    const unchanged = status => ({ok: status === 'clear', status,
      point: copy(start), distance: 0, contacts});
    if (!contacts.length) return unchanged('clear');
    if (!cfg.resolve) return unchanged('disabled');
    const v = projectHalfPlanes(0, 0, planes, tol);
    if (!v) return unchanged('infeasible');
    const length = Math.hypot(v.x, v.y);
    if (length > cfg.correction + tol) return unchanged('limit');
    if (planes.some(h => h.nx * v.x + h.ny * v.y < h.b - tol - ROUND * length)) {
      return unchanged('precision');
    }
    const point = g.exp(start, {x: v.x / k, y: v.y / k}), mp = pointGap(point);
    const endTol = Math.max(tol, slack(point, mp, cfg, length));
    for (const w of list) {
      if (nearest(point, mp, w).d < cfg.r - endTol) return unchanged('precision');
    }
    return {ok: true, status: 'resolved', point, distance: length / k, contacts};
  }
  function motionWalls(walls, start, cfg, length) {
    // Correction and projected velocities have bounded total length.
    const reach = length + cfg.r + (cfg.resolve ? cfg.correction : 0)
      + 2 * Math.max(cfg.tolerance, 0.25 * cfg.r);
    return nearby(walls, start, reach);
  }
  function resolveCircle(start, radius, walls, options = {}) {
    const cfg = settings(radius, options);
    return resolve(start, cfg, motionWalls(walls, start, cfg, 0));
  }
  function moveCircle(start, angle, distance, radius, walls, options = {}) {
    const length = lengthInChart(distance, 'distance'), cfg = settings(radius, options);
    const initial = g.wrapAngle(angle), list = motionWalls(walls, start, cfg, length);
    const resolution = resolve(start, cfg, list);
    const path = [copy(start)], contacts = [];
    let point = path[0], rotation = 0, heading = initial, traveled = 0;
    let pending = length, iterations = 0, status = 'clear';
    function advance(p) {
      if (point.x === p.x && point.y === p.y) return;
      const delta = g.transportDelta(point, p);
      rotation = wrap(rotation + delta);
      heading = wrap(heading + delta);
      point = copy(p);
      path.push(point);
    }
    if (resolution.ok) advance(resolution.point);
    else status = 'unresolved';
    while (resolution.ok && pending > 0 && iterations < cfg.iterations) {
      ++iterations;
      let hit = sweep(point, heading, pending, cfg, list, true);
      if (!hit) {
        const target = g.move(point, heading, pending / k), m = pointGap(target);
        if (target.x === point.x && target.y === point.y) {
          if (contacts.length) { status = 'blocked'; break; }
          throw new RangeError('motion is below disk resolution. Recenter the collision chart');
        }
        const endTol = list.length ? slack(target, m, cfg, pending) : 0;
        if (list.some(w => nearest(target, m, w).d < cfg.r - endTol)) {
          hit = sweep(point, heading, pending, cfg, list, true, true);
          if (!hit) throw new RangeError('unresolved end penetration. Recenter the collision chart');
        } else {
          advance(target);
          traveled += pending;
          pending = 0;
          break;
        }
      }
      if (hit.kind === 'overlap') { status = 'unresolved'; break; }
      const step = pending * hit.fraction;
      advance(hit.point);
      traveled += step;
      pending = Math.max(0, pending - step);
      const planes = [];
      for (const c of hit.contacts) {
        contacts.push({...c, distance: traveled / k});
        planes.push({nx: c.normal.x, ny: c.normal.y, b: 0});
      }
      if (pending <= ROUND * length) { status = 'contact'; pending = 0; break; }
      if (!cfg.slide) { status = 'blocked'; break; }
      const v = unit(heading), projected = projectHalfPlanes(v.x, v.y, planes, ROUND);
      const speed = projected ? Math.hypot(projected.x, projected.y) : 0;
      if (speed <= ROUND) { status = 'blocked'; break; }
      pending *= Math.min(1, speed);
      heading = Math.atan2(projected.y, projected.x);
      status = 'slid';
    }
    if (status === 'slid' && pending > 0) status = 'limit';
    const actual = Math.min(distance, traveled / k);
    return {status, point: copy(point), distance: actual, remaining: distance - actual,
      heading: wrap(initial + rotation), rotation,
      travelHeading: status === 'blocked' || status === 'unresolved' ? null : heading,
      pending: status === 'limit' ? pending / k : 0, path, contacts, iterations, resolution};
  }

  // Prescribed travel along one obstacle at fixed clearance. This is a
  // curved path, independent of moveCircle's geodesic slide response.
  function offsetBoundary(a, b, radius) {
    const rho = lengthInChart(radius, 'radius', false), length = g.distance(a, b);
    const pointWall = a.x === b.x && a.y === b.y;
    a = copy(a); b = copy(b);
    const pi = Math.PI, R = Math.sinh(rho) / k, h = Math.sinh(rho / 2) / k;
    const C = Math.cosh(rho), edgeLength = length * C, capLength = pi * R;
    const half = edgeLength + capLength, last = half + edgeLength, perimeter = 2 * half;
    const area = 2 * length * R + 4 * pi * h * h;
    // A feature whose midpoint already rounds to a seam cannot support
    // useful physical arclength coordinates on this single period.
    const endMid = edgeLength + capLength / 2, startMid = last + capLength / 2;
    const leftMid = half + edgeLength / 2;
    if (!Number.isFinite(perimeter) || !Number.isFinite(area) || !(area > 0)
        || !(edgeLength < endMid && endMid < half && last < startMid && startMid < perimeter)
        || (!pointWall && !(half < leftMid && leftMid < last))) {
      throw new RangeError('offset boundary dimensions are unresolved at this curvature');
    }
    const direction = pointWall ? 0 : g.bearing(a, b);
    const edgeWeight = Math.tanh(rho), capWeight = Math.tanh(rho / 2);
    // k^2 times the area swept by the normal rays. We never subtract
    // cosh(rho)-1 or a full revolution from an almost equal tangent turn.
    const turn = 2 * (k * edgeLength * edgeWeight + k * capLength * capWeight);
    const lap = turn < MIN_NORMAL ? -g.curvature * area : turn;
    function seam(s, r, phase, lo, hi) {
      // Preserve order, including at a negative seam such as -H. Several
      // adjacent small signed inputs can produce the same rounded P-H.
      return s < lo ? Math.min(r, phase) : s > hi ? Math.max(r, phase) : phase;
    }
    function split(s) {
      finite(s, 'arc length');
      const quotient = s / perimeter;
      // Leave two guard bits when inferring the integer turn count
      // from the floating-point remainder and the reduced coordinate.
      if (Math.abs(quotient) >= 2 ** 50) throw new RangeError('offset arc phase is unresolved');
      const n = Math.round(quotient);
      if (s === n * perimeter) return {s: 0, cycles: n};
      let r = s % perimeter, cycles = Math.round((s - r) / perimeter);
      if (r < 0) { r += perimeter; --cycles; }
      if (r === perimeter) { r = 0; ++cycles; }
      // A rounded sum n*P + E may have a remainder one ulp below E.
      // Recognize the exact binary64 seam expressions, without a spatial
      // tolerance that would swallow arbitrary nearby short motions.
      if (!pointWall) {
        const origin = cycles * perimeter, end = origin + edgeLength;
        const mid1 = origin + half, mid2 = (cycles + 0.5) * perimeter;
        const leftLo = Math.min(mid1, mid2), leftHi = Math.max(mid1, mid2);
        const a = origin + last, b = origin + (2 * edgeLength + capLength);
        const c = (cycles + 1) * perimeter - capLength;
        const startLo = Math.min(a, b, c), startHi = Math.max(a, b, c);
        if (!(end < leftLo && leftHi < startLo)) {
          throw new RangeError('offset seams are unresolved at this arc length');
        }
        r = seam(s, r, edgeLength, end, end);
        r = seam(s, r, half, leftLo, leftHi);
        r = seam(s, r, last, startLo, startHi);
      }
      return {s: r === 0 ? 0 : r, cycles};
    }
    function at(s) {
      // The starting point is on A's right normal. Move positively with
      // the capsule on the left. At a seam choose the outgoing piece.
      let u, angle, feature;
      if (pointWall) {
        u = 0; angle = -pi / 2 + s / R; feature = 'point';
      } else if (s < edgeLength) {
        u = s / edgeLength; angle = -pi / 2; feature = 'right';
      } else if (s < half) {
        u = 1; angle = -pi / 2 + (s - edgeLength) / R; feature = 'end';
      } else if (s < last) {
        u = clamp(1 - (s - half) / edgeLength, 0, 1); angle = pi / 2; feature = 'left';
      } else {
        u = 0; angle = pi / 2 + (s - last) / R; feature = 'start';
      }
      const wallPoint = g.interpolate(a, b, u);
      const outgoing = wrap(direction + g.transportDelta(a, wallPoint) + angle);
      const point = g.move(wallPoint, outgoing, radius);
      if (Math.abs(g.distance(wallPoint, point) - radius) > radius / 16) {
        throw new RangeError('offset radius is unresolved in this chart. Recenter first');
      }
      const normalAngle = g.transportAngle(wallPoint, point, outgoing);
      return {s, point, wallPoint, heading: wrap(normalAngle + pi / 2),
        normal: unit(normalAngle), feature, u};
    }
    function sample(s = 0) { return at(split(s).s); }
    function swept(lo, hi) {
      // Integral on one ordered interval of a period. Clip the two edge
      // intervals first, so the cost is independent of the number of laps.
      const edge = Math.max(0, Math.min(hi, edgeLength) - lo)
        + Math.max(0, Math.min(hi, last) - Math.max(lo, half));
      const cap = Math.max(0, (hi - lo) - edge);
      return k * edge * edgeWeight + k * cap * capWeight;
    }
    // The change in radial frame angles on a short smooth piece can be
    // orders smaller than either angle. Compose Mobius denominators and
    // evaluate arg(D + dD) - arg(D) without subtracting two atan2 results.
    function shortFrameDelta(x, ds, radial) {
      const w = capWeight, frame = unit(wrap(x.heading - radial)), q = x.wallPoint;
      const re = q.x * frame.x + q.y * frame.y, im = q.x * frame.y - q.y * frame.x;
      const a = 1 + w * im, b = -w * re;
      let dx, dy;
      if (x.feature === 'right' || x.feature === 'left') {
        const u = Math.tanh(k * ds / (2 * C));
        dx = u * re; dy = u * (im - w);
      } else {
        const halfAngle = ds / (2 * R), s = Math.sin(halfAngle), c = Math.cos(halfAngle);
        const scale = 2 * w * s;
        dx = scale * (re * c - im * s); dy = scale * (re * s + im * c);
      }
      return -2 * Math.atan2(a * dy - b * dx, a * a + b * b + a * dx + b * dy);
    }
    function forward(p, q) {
      const crosses = q.s < p.s, cycles = q.cycles - p.cycles - (crosses ? 1 : 0);
      const partial = crosses ? swept(p.s, perimeter) + swept(0, q.s) : swept(p.s, q.s);
      const full = cycles === 0 ? 0 : cycles * lap;
      if (!(full >= 0 && EPS * (full + partial) < 1)) {
        throw new RangeError('offset transport angle is unresolved');
      }
      // Retain the low product for long runs of identical laps.
      const low = cycles > 1 ? productError(cycles, lap, full) : 0;
      const terms = [-wrap(full), -low, -wrap(partial)];
      if (p.s !== q.s) {
        const x = at(p.s), y = at(q.s);
        // Close the arc by the two normals and the path of the feet.
        // The feet stay on a single geodesic, so backtracking cancels.
        const radial = g.transportDelta(x.wallPoint, x.point), ds = q.s - p.s;
        if (!crosses && x.feature === y.feature && k * ds < 0.25
            && capWeight * Math.hypot(x.wallPoint.x, x.wallPoint.y) <= 0.5) {
          terms.push(shortFrameDelta(x, ds, radial));
        } else {
          terms.push(-radial, g.transportDelta(x.wallPoint, y.wallPoint),
            g.transportDelta(y.wallPoint, y.point));
        }
      }
      return wrap(diskMath.compensated(terms));
    }
    function transportDelta(s0, s1) {
      const p = split(s0), q = split(s1);
      return s0 <= s1 ? forward(p, q) : wrap(-forward(q, p));
    }
    return Object.freeze({length, radius, edgeLength, capLength, perimeter, area, sample, transportDelta});
  }

  return {prepareWalls, projectLine, signedDistanceToLine, distanceToLine,
    closestOnSegment, distanceToSegment, lineRelation, lineIntersection,
    raySegment, raycast, segmentIntersection, closestSegments, sweepCircle, resolveCircle, moveCircle,
    offsetBoundary};
}

// ---- src/interval.js ----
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

// ---- src/tiling.js ----
// Regular hyperbolic tilings. Room identity is a Coxeter coset, never a coordinate.
// docs/tiling.md proves the small transition table, chart gluing and maze invariants.
function createTiling(g) {
  const O = Object.freeze({ x: 0, y: 0 });
  const A = 0, B = 1, C = 2, NEG = -1, STOP = -2;
  const letters = 'abc';
  const MAX_INDEX = 1024, CHART_RADIUS = 26;

  function integer(n, lo, hi, name) {
    if (!Number.isSafeInteger(n) || n < lo || n > hi) {
      throw new RangeError(name + ' must be an integer in [' + lo + ', ' + hi + ']');
    }
  }

  function optionsObject(o) {
    if (!o || typeof o !== 'object' || Array.isArray(o)) {
      throw new TypeError('Expected an options object');
    }
  }

  function tilingMetrics(p, q) {
    integer(p, 3, MAX_INDEX, 'p');
    integer(q, 3, MAX_INDEX, 'q');
    const excess = p * q - 2 * (p + q);
    if (excess <= 0) throw new RangeError('Hyperbolic tilings require 1/p + 1/q < 1/2');
    const a = Math.PI / p, b = Math.PI / q;
    const i = Math.cos(b) / Math.sin(a);
    const s = Math.cos(a) / Math.sin(b);
    const inradius = Math.acosh(i) / g.k;
    const halfSide = Math.acosh(s) / g.k;
    // Clearance along the line of centers with the common edge removed.
    // For q=3 a perpendicular to a supporting line can miss the segment.
    const connectorClearance = p === 3 ? inradius : q === 3 ? halfSide :
      Math.acosh(2 * Math.cos(a) * Math.cos(b)) / g.k;
    const metrics = {
      p, q, angle: 2 * b, inradius, centerDistance: 2 * inradius,
      circumradius: Math.acosh(i * s) / g.k,
      sideLength: 2 * halfSide, connectorClearance,
      area: (Math.PI * excess / q) / g.k / g.k
    };
    for (const value of Object.values(metrics)) {
      if (!(value > 0) || !Number.isFinite(value)) {
        throw new RangeError('Tiling metrics are outside the numeric range at this curvature');
      }
    }
    return Object.freeze(metrics);
  }

  // Simple roots a, b, c are states 0, 1, 2. Positive dihedral roots fan out
  // from the outer nodes a and c into the shared middle node b.
  function rootTable(p, q) {
    const table = new Int16Array(3 * (p + q + 2)).fill(STOP);
    let next = 3;
    function link(x, t, y) {
      table[3 * x + t] = y;
      table[3 * y + t] = x;
    }
    function fan(m, end) {
      const f = new Uint16Array(m);
      f[0] = end;
      f[m - 1] = B;
      for (let j = 1; j < m - 1; ++j) f[j] = next++;
      for (let j = 0; j < m; ++j) {
        table[3 * f[j] + end] = j === 0 ? NEG : f[m - j];
        table[3 * f[j] + B] = j === m - 1 ? NEG : f[m - 2 - j];
      }
      link(end, 2 - end, end); // a and c commute
      return f;
    }
    const left = fan(p, A), right = fan(q, C);
    const u = next++;
    link(left[1], C, u);
    link(right[1], A, u);
    if (p === 3 || q === 3) {
      const long = p === 3 ? right : left;
      const end = long[0], v = next++, w = next++;
      link(long[long.length - 2], 2 - end, v);
      link(long[2], 2 - end, w);
      link(v, end, w);
      link(v, B, v);
    }
    return table;
  }

  // Right multiplication of a shortlex normal form. Move the new wall through
  // suffixes until it can no longer change any earlier left descent.
  function coxeter(p, q, prefix) {
    const table = rootTable(p, q);
    function multiply(word, s) {
      let r = s, insert = word.length, token = s;
      for (let i = word.length - 1; i >= 0; --i) {
        const t = word.charCodeAt(i) - 97;
        r = table[3 * r + t];
        if (r === NEG) return word.slice(0, i) + word.slice(i + 1);
        if (r === STOP) break;
        if (r < t) { insert = i; token = r; }
      }
      return word.slice(0, insert) + letters[token] + word.slice(insert);
    }

    function descends(word, r) {
      for (let i = word.length - 1; i >= 0; --i) {
        r = table[3 * r + word.charCodeAt(i) - 97];
        if (r < 0) return r === NEG;
      }
      return false;
    }

    // Streaming validator for untrusted saved IDs. bad contains roots that
    // would cause an exchange somewhere in the prefix processed so far.
    function valid(id) {
      if (typeof id !== 'string' || !id.startsWith(prefix)) return false;
      const word = id.slice(prefix.length);
      if (!word) return true;
      if (!word.endsWith('c')) return false;
      let bad = new Set(), scratch = new Set();
      for (let i = 0; i < word.length; ++i) {
        const t = word.charCodeAt(i) - 97;
        if (t < 0 || t > C || bad.has(t)) return false;
        scratch.clear();
        scratch.add(t);
        for (let u = A; u < t; ++u) scratch.add(table[3 * u + t]);
        for (const u of bad) {
          const r = table[3 * u + t];
          if (r >= 0) scratch.add(r);
        }
        const tmp = bad; bad = scratch; scratch = tmp;
      }
      return !descends(word, A) && !descends(word, B);
    }

    // For an even word y, return (w, back) so y = F(w) (ba)^back.
    function project(word) {
      // Strip right descents in the center stabilizer <a,b>. On side indices
      // a sends j to -j, b sends j to 1-j. The final chart adds a parity flip.
      let back = 0;
      while (word.length) {
        const last = word.charCodeAt(word.length - 1) - 97;
        let t = last;
        if (last === C) {
          if (descends(word, A)) t = A;
          else if (descends(word, B)) t = B;
          else break;
        }
        word = t === last ? word.slice(0, -1) : multiply(word, t);
        back = t - back;
      }
      if (word.length % 2) back = -back;
      return { id: prefix + word, back: ((back % p) + p) % p };
    }

    function neighbor(id, side) {
      let word = id.slice(prefix.length);
      // The chart F(w) = w a^(|w| mod 2) is always orientation preserving.
      // Compose F(w) (ba)^side (ca), using the shorter rotation direction.
      if (word.length % 2) word = multiply(word, A);
      const positive = side * 2 <= p;
      const first = positive ? B : A, second = positive ? A : B;
      for (let n = positive ? side : p - side; n > 0; --n) {
        word = multiply(multiply(word, first), second);
      }
      return project(multiply(multiply(word, C), A));
    }

    function relativeWord(from, to) {
      // Shortlex of F(from)^-1 F(to). Cancel a common prefix first.
      const a = from.slice(prefix.length), b = to.slice(prefix.length);
      let i = 0;
      while (i < a.length && a[i] === b[i]) ++i;
      let word = a.length % 2 ? 'a' : '';
      for (let j = a.length - 1; j >= i; --j) word = multiply(word, a.charCodeAt(j) - 97);
      for (let j = i; j < b.length; ++j) word = multiply(word, b.charCodeAt(j) - 97);
      return b.length % 2 ? multiply(word, A) : word;
    }
    return { valid, neighbor, relativeWord };
  }

  // Procedural choices only. Neither room equality nor edge identity uses a hash.
  function sample(text, state) {
    for (let i = 0; i < text.length; ++i) {
      state = Math.imul(state ^ text.charCodeAt(i), 0x01000193);
    }
    state = Math.imul(state ^ (state >>> 16), 0x7feb352d);
    state = Math.imul(state ^ (state >>> 15), 0x846ca68b);
    return (state ^ (state >>> 16)) >>> 0;
  }

  // Tracing needs more than repeated binary64 chart changes. At range S a
  // heading perturbation grows as sinh(k*S). Carry two rescaled light rays
  // and certify all branch decisions with dyadic endpoint intervals instead.
  const TRACE_RETRY = Symbol('trace needs more precision');
  const TRACE_MAX_BITS = 16384;
  // Bits before the leading one of a small nonzero product. Preserve tiny
  // coordinates and both the longitudinal and the lateral part of a step.
  function fractionalDepth(x, y = 1) {
    if (!x || !y) return 0;
    const a = diskMath.dyadic(Math.abs(x)), b = diskMath.dyadic(y);
    return Math.max(0, a.d + b.d + 1 - (a.n * b.n).toString(2).length);
  }
  function traceKernel(p, q, bits) {
    const I = fixedIntervals(bits, TRACE_RETRY);
    const {B, unit, one, zero, exact, neg, add, sub, min, max, maxAbs, floor,
      scaled, timesInt, overInt, mul, div, sqrt, input} = I;
    // Double approximations never feed back into the interval branch tests.
    function numeric(a) {
      if (a[1] - a[0] > (unit >> 66n)) throw TRACE_RETRY;
      if (a[0] <= 0n && a[1] >= 0n) return 0;
      const sum = a[0] + a[1], n = sum < 0n ? -sum : sum;
      const shift = Math.max(0, n.toString(2).length - 55);
      // Normalize the significand before applying a subnormal exponent.
      const v = (Number(n >> BigInt(shift)) * 2 ** -55) * 2 ** (shift - bits + 54);
      return sum < 0n ? -v : v;
    }

    const {pi, sinCos, radians, smallAtan} = intervalTrig(I,bits,TRACE_RETRY);
    function direction(angle) {
      // Match diskMath.unit's exact axes, including the conventional Math.PI.
      if (angle === 0) return [one, zero];
      if (Math.abs(angle) === Math.PI) return [neg(one), zero];
      if (Math.abs(angle) === Math.PI / 2) return [zero, angle > 0 ? one : neg(one)];
      return radians(angle);
    }
    function expMinus(x) {
      if (x[0] < 0n) throw TRACE_RETRY;
      if (x[0] >= unit * B) return [0n, 1n];
      let halves = 0;
      while (x[1] > unit) { x = scaled(x, -1); ++halves; }
      let term = one, sum = one;
      for (let n = 1; ; ++n) {
        term = overInt(neg(mul(term, x)), n);
        if (maxAbs(term) <= 2n) { sum = add(sum, [-2n, 2n]); break; }
        sum = add(sum, term);
      }
      while (halves-- > 0) sum = mul(sum, sum);
      return sum;
    }
    function sinh(x) {
      const e = expMinus(x);
      return scaled(sub(div(one, e), e), -1);
    }

    // Rebuild the exact-geometry chamber constants from p and q. The
    // rounded public vertices and isometries never enter branch tests.
    const [ca, sa] = sinCos(overInt(pi, p)), [cb] = sinCos(overInt(pi, q));
    const ch = div(cb, sa), sh = sqrt(sub(mul(ch, ch), one));
    const ch2 = sub(scaled(mul(ch, ch), 1), one), sh2 = scaled(mul(ch, sh), 1);
    const cosStep = sub(one, scaled(mul(sa, sa), 1)), sinStep = scaled(mul(ca, sa), 1);
    const axes = [[one, zero]];
    for (let i = 1; i < p; ++i) {
      const [x, y] = axes[i - 1];
      if (4 * i === p) axes.push([zero, one]);
      else if (2 * i === p) axes.push([neg(one), zero]);
      else if (4 * i === 3 * p) axes.push([zero, neg(one)]);
      else axes.push([sub(mul(x, cosStep), mul(y, sinStep)), add(mul(x, sinStep), mul(y, cosStep))]);
    }
    const dot = (v, i) => add(mul(v[0], axes[i][0]), mul(v[1], axes[i][1]));
    const along = (v, i) => sub(mul(v[1], axes[i][0]), mul(v[0], axes[i][1]));
    const sideValue = (v, i) => sub(mul(sh, v[2]), mul(ch, dot(v, i)));
    function glueVector(v, from, to) {
      const s = dot(v, from), f = neg(along(v, from));
      const d = sub(mul(sh2, v[2]), mul(ch2, s)), [x, y] = axes[to];
      return [sub(mul(x, d), mul(y, f)), add(mul(y, d), mul(x, f)),
        sub(mul(ch2, v[2]), mul(sh2, s))];
    }

    const abs = a => a[0] >= 0n ? a : a[1] <= 0n ? neg(a) : [0n, maxAbs(a)];
    function tightRatio(a) {
      if (a[0] <= 0n || ((a[1] - a[0]) << 66n) > a[0]) throw TRACE_RETRY;
    }
    function normalize(v) {
      if (v[2][0] <= 0n) throw TRACE_RETRY;
      const shift = bits + 1 - v[2][0].toString(2).length;
      return {v: v.map(x => scaled(x, shift)), shift};
    }

    function begin(point, angle, distance, tolerance, width) {
      const tau = input(g.k, tolerance), band = expMinus(scaled(tau, 1));
      const margin = sinh(tau), endFactor = expMinus(scaled(input(g.k, distance), 1));
      let inner, outer;
      if (width !== null) {
        const half = scaled(input(g.k, width), -1), diff = sub(half, tau);
        inner = sinh([max(0n, diff[0]), max(0n, diff[1])]);
        outer = sinh(add(half, tau));
      }

      // U,V represent the endpoints at infinity of the *original* ray.
      // After any number of chart changes, P(s) ~ U + z V, z=2^d exp(-2ks).
      const x = input(point.x), y = input(point.y), [c, s] = direction(angle);
      const r2 = add(mul(x, x), mul(y, y)), gap = sub(one, r2);
      const f = scaled(add(mul(x, c), mul(y, s)), 1);
      const P = [scaled(x, 1), scaled(y, 1), add(one, r2)];
      const T = [add(mul(gap, c), mul(x, f)), add(mul(gap, s), mul(y, f)), f];
      let U = P.map((a, i) => add(a, T[i])), V = P.map((a, i) => sub(a, T[i]));
      let d = 0, entry = null;

      function state(z) {
        tightRatio(z);
        const zz = V.map(v => mul(z, v));
        const X = U.map((u, i) => add(u, zz[i])), Y = U.map((u, i) => sub(u, zz[i]));
        const norm = sqrt(sub(mul(X[2], X[2]), add(mul(X[0], X[0]), mul(X[1], X[1]))));
        const den = add(X[2], norm), a = div(X[0], den), b = div(X[1], den);
        const cos = numeric(div(sub(Y[0], mul(a, Y[2])), norm));
        const sin = numeric(div(sub(Y[1], mul(b, Y[2])), norm));
        return {X, norm, point: {x: numeric(a), y: numeric(b)},
          heading: g.wrapAngle(Math.atan2(sin, cos))};
      }
      function boundaries(X, norm, initial = false) {
        const guard = mul(norm, margin), sides = [];
        if (norm[0] <= 0n) throw TRACE_RETRY;
        for (let i = 0; i < p; ++i) {
          const a = sideValue(X, i);
          if (a[1] < -guard[1]) {
            if (initial) throw new RangeError('Trace start must be in the given room');
            throw TRACE_RETRY;
          }
          if (a[0] <= guard[1]) {
            if ((a[1] - a[0]) * 256n > guard[0]) throw TRACE_RETRY;
            sides.push(i);
          }
        }
        return sides;
      }
      // First time earlier, later, or indistinguishable within the time band.
      function compare(a, b) {
        if (mul(a, band)[0] > b[1]) return -1;
        if (a[1] < mul(b, band)[0]) return 1;
        tightRatio(a); tightRatio(b);
        return 0;
      }
      function walked(z) {
        // Only output lengths use a binary64 logarithm.
        const e = z[0].toString(2).length - bits;
        const len = Math.abs(d - e) <= 1 ? -Math.log1p(numeric(sub(scaled(z, -d), one))) :
          (d - e) * Math.LN2 - Math.log(numeric(scaled(z, -e)));
        return (len / 2) / g.k;
      }
      function aperture(X, norm, i) {
        if (width === null) return 'clear';
        const offset = abs(along(X, i));
        if (offset[1] < mul(inner, norm)[0]) return 'clear';
        if (offset[0] > mul(outer, norm)[1]) return 'wall';
        return 'post';
      }

      const startSides = boundaries(P, gap, true);
      const heading = g.wrapAngle(Math.atan2(numeric(s), numeric(c)));
      let grazing = false, outgoing = false;
      if (startSides.length === 1) {
        const i = startSides[0], a = sideValue(U, i), b = sideValue(V, i);
        outgoing = a[1] < 0n && b[0] > 0n;
        const inward = a[0] > 0n && b[1] < 0n;
        grazing = abs(sideValue(T, i))[0] <= (gap[1] >> 40n) || !(outgoing || inward) ||
          compare(one, outgoing ? div(neg(a), b) : div(a, neg(b))) !== 0;
      }

      function next() {
        // Every exit has A<0<B and imposes z >= -A/B. The largest lower
        // bound wins. Require the contact to satisfy *all* other sides.
        let side = -1, z;
        for (let i = 0; i < p; ++i) {
          const a = sideValue(U, i), b = sideValue(V, i);
          if (a[1] >= 0n || b[0] <= 0n) continue;
          const candidate = div(neg(a), b);
          if (side < 0 || candidate[0] > z[0]) { side = i; z = candidate; }
        }
        if (side < 0 || (entry && z[1] >= entry[0]) ||
            (!entry && outgoing && side !== startSides[0])) throw TRACE_RETRY;
        const target = scaled(endFactor, d), cmp = compare(target, z);
        if (cmp < 0) {
          const end = state(target);
          return {end: true, sides: boundaries(end.X, end.norm), point: end.point,
            heading: end.heading, distance};
        }
        const hit = state(z), sides = boundaries(hit.X, hit.norm);
        if (!sides.includes(side)) throw TRACE_RETRY;
        return {end: false, near: cmp === 0, side, sides, z,
          point: hit.point, heading: hit.heading,
          distance: !entry && outgoing ? 0 : walked(z),
          aperture: aperture(hit.X, hit.norm, side)};
      }
      function through(hit, back) {
        const a = normalize(glueVector(U, hit.side, back));
        const b = normalize(glueVector(V, hit.side, back));
        U = a.v; V = b.v;
        const shift = a.shift - b.shift;
        d += shift;
        entry = scaled(hit.z, shift);
        return state(entry);
      }
      return {heading, startSides, grazing, next, through};
    }

    // Intrinsic side bands use the exact binary64 K and tolerance. Enclose
    // sqrt(-K * tolerance^2) in one integer square root, even for tiny K.
    function sideMargin(tolerance) {
      if (!tolerance) return zero;
      const c = diskMath.dyadic(-g.curvature), d = diskMath.dyadic(tolerance);
      const square = scaled(exact(c.n * d.n * d.n), 2 * bits - c.d - 2 * d.d);
      const a = I.isqrt(square[0]), b = I.isqrt(square[1]);
      const margin = sinh([a, b * b === square[1] ? b : b + 1n]);
      return [max(0n, margin[0]), margin[1]];
    }

    // Enclose one continuous lift of the argument of a unit vector.
    // Use an axis within pi/4, then the half-angle formula. No rounded
    // atan2, branch cut or coordinate feeds back into a side decision.
    function frameAngle(c, s) {
      let base, dot, cross;
      if (maxAbs(c) >= maxAbs(s)) {
        if (c[0] > 0n) { base = zero; dot = c; cross = s; }
        else if (c[1] < 0n) { base = pi; dot = neg(c); cross = neg(s); }
        else throw TRACE_RETRY;
      } else if (s[0] > 0n) { base = scaled(pi, -1); dot = s; cross = neg(c); }
      else if (s[1] < 0n) { base = neg(scaled(pi, -1)); dot = neg(s); cross = c; }
      else throw TRACE_RETRY;
      return add(base, scaled(smallAtan(div(cross, add(one, dot))), 1));
    }
    function reportInterval(a) {
      if (a[1] - a[0] > (unit >> 80n)) throw TRACE_RETRY;
      const bounds = [I.outward(a[0], false) || 0, I.outward(a[1], true) || 0];
      if (a[0] <= 0n && a[1] >= 0n) return {value: 0, bounds};
      // Round the fixed-point midpoint to the closer of its two neighbors.
      const mid = a[0] + a[1], lo = I.outward(mid, false, 1), hi = I.outward(mid, true, 1);
      function numerator(value) {
        const x = diskMath.dyadic(value);
        return x.n << BigInt(bits + 1 - x.d);
      }
      const value = lo === hi || mid - numerator(lo) <= numerator(hi) - mid ? lo : hi;
      return {value: value || 0, bounds};
    }

    // Pull one fixed point and the old chart's +x frame into a new chart.
    // H and V share the invariant denominator gap, so no re-normalization
    // or subtraction of two large Lorentz squares is required at the end.
    function locate(point, tolerance) {
      const x = input(point.x), y = input(point.y);
      const xx = input(point.x, point.x), yy = input(point.y, point.y);
      const r2 = add(xx, yy), gap = sub(one, r2);
      if (gap[0] <= 0n) throw TRACE_RETRY;
      const guard = mul(gap, sideMargin(tolerance));
      let H = [scaled(x, 1), scaled(y, 1), add(one, r2)];
      let V = [sub(add(one, xx), yy), scaled(input(point.x, point.y), 1), H[0]];
      function inspect() {
        const sides = [];
        let side = -1, upper = -guard[1], unresolved = false;
        for (let i = 0; i < p; ++i) {
          const a = sideValue(H, i);
          if (a[1] < upper) { side = i; upper = a[1]; }
          if (a[0] > guard[1]) continue;
          if (a[0] >= -guard[0] && a[1] <= guard[0]) sides.push(i);
          else unresolved = true;
        }
        // Any certified violation suffices, even if a different side
        // straddles a threshold. Ties choose the first strongest bound.
        if (side < 0 && unresolved) throw TRACE_RETRY;
        return {side, sides};
      }
      function change(side, back) {
        H = glueVector(H, side, back);
        V = glueVector(V, side, back);
      }
      function read(changed) {
        if (!changed) {
          const x = point.x || 0, y = point.y || 0;
          return {point: {x, y}, rotation: 0, bounds: {x: [x, x], y: [y, y], rotation: [0, 0]}};
        }
        const den = add(H[2], gap), a = div(H[0], den), b = div(H[1], den);
        const u = div(sub(V[0], mul(a, V[2])), gap);
        const v = div(sub(V[1], mul(b, V[2])), gap);
        const X = reportInterval(a), Y = reportInterval(b);
        const theta = frameAngle(u, v);
        let angle = reportInterval(theta);
        if (angle.value >= Math.PI) angle = reportInterval(sub(theta, scaled(pi, 1)));
        // The nearest binary64 representative at the cut can be below
        // -Math.PI by one ulp. Include the displayed principal value too.
        const rotation = Math.max(-Math.PI, angle.value);
        angle.bounds[1] = Math.max(angle.bounds[1], rotation);
        const result = {x: X.value, y: Y.value};
        if (!g.isPoint(result)) throw TRACE_RETRY;
        return {point: result, rotation, bounds: {x: X.bounds, y: Y.bounds, rotation: angle.bounds}};
      }
      return {inspect, change, read};
    }
    return {begin, locate};
  }
  function buildTiling(options = {}) {
    optionsObject(options);
    const { p = 5, q = 4, seed = 0, loopProbability = 0, parentMode = 'canonical' } = options;
    const metrics = tilingMetrics(p, q);
    if (typeof seed !== 'string' && !Number.isSafeInteger(seed)) {
      throw new TypeError('Tiling seed must be a string or a safe integer');
    }
    if (!Number.isFinite(loopProbability) || loopProbability < 0 || loopProbability > 1) {
      throw new RangeError('loopProbability must be in [0, 1]');
    }
    if (parentMode !== 'canonical' && parentMode !== 'seeded') {
      throw new RangeError('parentMode must be canonical or seeded');
    }
    const seedState = sample(typeof seed + '/' + seed, 0x811c9dc5);
    const root = 'F1/' + p + '/' + q + '/';
    const core = coxeter(p, q, root);
    const vertices = Object.freeze(g.regularPolygon(O, p, metrics.circumradius, -Math.PI / p)
      .map(v => Object.freeze({ x: v.x, y: v.y })));
    const step = 2 * Math.PI / p;
    const h = Math.tanh(g.k * metrics.inradius);
    const offsets = Array.from({ length: p }, (_, i) => Object.freeze({
      x: h * Math.cos(step * i), y: h * Math.sin(step * i)
    }));
    const rho = metrics.circumradius * g.k;
    const parents = new Map();
    let lastInput = root, lastOutput = root;

    function checkId(id) {
      if (id !== lastInput && id !== lastOutput && !core.valid(id)) {
        throw new RangeError('Invalid or noncanonical room ID for this tiling');
      }
      lastInput = id;
    }

    function neighbor(id, side) {
      checkId(id);
      integer(side, 0, p - 1, 'side');
      const result = core.neighbor(id, side);
      lastOutput = result.id;
      return result;
    }

    function walk(id, sides) {
      checkId(id);
      if (sides == null || typeof sides[Symbol.iterator] !== 'function' || typeof sides === 'string') {
        throw new TypeError('sides must be an iterable of integer side indices');
      }
      for (const side of sides) {
        integer(side, 0, p - 1, 'side');
        id = core.neighbor(id, side).id;
      }
      lastOutput = id;
      return id;
    }

    // Read a shortlex word while stripping the inverse's smallest right
    // descents. a and b stay in the same room. Each c occurs at a minimal
    // representative, hence its side 0 is a shortest step toward the root.
    function countCrossings(word) {
      let count = 0;
      for (let i = 0; i < word.length; ++i) if (word[i] === 'c') ++count;
      return count;
    }

    function graphDistance(from, to) {
      checkId(from); checkId(to);
      if (from === root) return countCrossings(to.slice(root.length));
      if (to === root) return countCrossings(from.slice(root.length));
      return countCrossings(core.relativeWord(from, to));
    }

    function shortestPath(from, to) {
      checkId(from); checkId(to);
      if (to === root) return Array(countCrossings(from.slice(root.length))).fill(0);
      const word = from === root ? to.slice(root.length) : core.relativeWord(from, to);
      const path = [];
      let side = 0, sign = 1;
      // The current flag acts on side indices by j -> side + sign*j.
      for (const t of word) {
        if (t === 'b') side = (side + sign + p) % p;
        if (t === 'c') {
          path.push(side);
          const next = core.neighbor(from, side);
          from = next.id;
          side = next.back;
        }
        sign = -sign;
      }
      return path;
    }

    function parentOf(id) {
      if (id === root) return null;
      if (parentMode === 'canonical') return core.neighbor(id, 0).id;
      if (parents.has(id)) return parents.get(id);
      const lower = [];
      for (let side = 0; side < p; ++side) {
        const other = core.neighbor(id, side).id;
        if (other.length < id.length) lower.push(other);
      }
      // Every non-root minimal coset representative ends in c, so side 0
      // always goes downhill. Strict descent rules out every directed cycle.
      const chosen = lower[Math.floor(sample('P/' + id, seedState) / 0x100000000 * lower.length)];
      if (parents.size >= 256) parents.clear();
      parents.set(id, chosen);
      return chosen;
    }

    function parent(id) {
      checkId(id);
      const result = parentOf(id);
      if (result !== null) lastOutput = result;
      return result;
    }

    function passage(id, side, other) {
      const to = other.id;
      const key = id < to ? id + '|' + to : to + '|' + id;
      let tree = false;
      if (parentMode === 'canonical') {
        tree = (side === 0 && id !== root) || (other.back === 0 && to !== root);
      } else if (id.length !== to.length) {
        tree = id.length > to.length ? parentOf(id) === to : parentOf(to) === id;
      }
      const open = tree || (loopProbability > 0 &&
        sample('L/' + key, seedState) / 0x100000000 < loopProbability);
      return { id: to, back: other.back, key, tree, open };
    }

    function edge(id, side) {
      return passage(id, side, neighbor(id, side));
    }

    function glue(from, to) {
      // R^to H R^(-from), H(z)=(h-z)/(1-h z). A half-turn is a
      // change of chart, not the reflection of a player's physical frame.
      return g.isometry(offsets[to], Math.PI + (to - from) * step);
    }

    function transition(id, side) {
      const { id: to, back } = neighbor(id, side);
      return { id: to, back, transform: glue(side, back) };
    }

    let quickTrace;
    function kernel(bits) {
      return bits === 128 ? (quickTrace ||= traceKernel(p, q, bits)) : traceKernel(p, q, bits);
    }

    // This is a point-location descent, not a ray or a player trajectory.
    // Each accepted step decreases cosh(distance to the current center)
    // strictly. The finite radius ball contains only finitely many centers.
    function recenter(id, point, opts = {}) {
      checkId(id);
      g.assertPoint(point);
      optionsObject(opts);
      const {maxCrossings = 256, maxBits = 1024, tolerance: requested = 1e-12 / g.k} = opts;
      integer(maxCrossings, 0, Number.MAX_SAFE_INTEGER, 'maxCrossings');
      integer(maxBits, 128, TRACE_MAX_BITS, 'maxBits');
      const tolerance = diskMath.positive(requested, 'Recenter tolerance', true) || 0;
      if (tolerance >= Math.min(metrics.inradius, metrics.sideLength / 2)) {
        throw new RangeError('Recenter tolerance must be less than inradius and half-side');
      }
      for (let bits = 128; ; bits = Math.min(2 * bits, maxBits)) {
        const steps = [];
        let chart = id;
        function result(status) {
          return {status, id: chart, roomId: status === 'interior' ? chart : null,
            steps, precisionBits: bits, tolerance};
        }
        try {
          const state = kernel(bits).locate(point, tolerance);
          for (;;) {
            const {side, sides} = state.inspect();
            if (side < 0) {
              return {...result(sides.length ? 'seam' : 'interior'), sides,
                ...state.read(steps.length !== 0)};
            }
            if (steps.length >= maxCrossings) return result('limit');
            const other = core.neighbor(chart, side);
            state.change(side, other.back);
            steps.push({from: chart, id: other.id, side, back: other.back});
            chart = other.id;
          }
        } catch (error) {
          if (error !== TRACE_RETRY) throw error;
          if (bits === maxBits) return result('inconclusive');
          // Retry from the original binary64 point, never a rounded chart.
        }
      }
    }

    function traceGeodesic(id, point, angle, distance, opts = {}) {
      checkId(id);
      g.assertPoint(point);
      diskMath.finite(angle, 'Trace angle');
      diskMath.positive(distance, 'Trace distance', true);
      optionsObject(opts);
      const minimum = 256 * Number.EPSILON * Math.cosh(rho) / g.k;
      const {maxCrossings = 1024, respectDoors = false, doorWidth = metrics.sideLength,
             tolerance: requested = 1e-12 / g.k} = opts;
      integer(maxCrossings, 0, Number.MAX_SAFE_INTEGER, 'maxCrossings');
      if (typeof respectDoors !== 'boolean') throw new TypeError('respectDoors must be boolean');
      diskMath.positive(doorWidth, 'Door width', true);
      if (doorWidth > metrics.sideLength) throw new RangeError('Door width exceeds the side length');
      const tolerance = Math.max(minimum, diskMath.positive(requested, 'Trace tolerance', true));
      if (tolerance >= Math.min(metrics.inradius, metrics.sideLength / 2)) {
        throw new RangeError('Trace tolerance must be less than inradius and half-side');
      }
      const width = respectDoors && doorWidth > 0 && doorWidth < metrics.sideLength ? doorWidth : null;

      const depth = Math.max(fractionalDepth(point.x), fractionalDepth(point.y),
        fractionalDepth(angle) + fractionalDepth(g.k, distance));
      let initialBits = 128;
      while (initialBits < 80 + Math.min(depth, 1074)) initialBits *= 2;
      for (let bits = initialBits; ; bits *= 2) {
        const crossings = [];
        let chart = id, startAngle = g.wrapAngle(angle), heading = startAngle;
        let pos = {x: point.x, y: point.y}, sides = [], walked = 0;
        function stop(status, reason) {
          return {status, reason, id: chart, roomId: status === 'complete' ? chart : null,
            point: pos, heading, rotation: g.wrapAngle(heading - startAngle),
            distance: walked, remaining: distance - walked, sides, crossings,
            tolerance, precisionBits: bits};
        }
        function endpoint() {
          walked = distance;
          if (!sides.length) return stop('complete', 'distance');
          return stop('boundary', sides.length > 1 ? 'endpoint-vertex' : 'endpoint-side');
        }
        try {
          const ray = kernel(bits).begin(point, angle, distance, tolerance, width);
          startAngle = heading = ray.heading;
          sides = ray.startSides;
          if (distance === 0) return endpoint();
          if (sides.length > 1) return stop('ambiguous', 'start-vertex');
          if (ray.grazing) return stop('ambiguous', 'start-grazing');

          for (;;) {
            const hit = ray.next();
            pos = hit.point;
            heading = hit.heading;
            sides = hit.sides;
            if (hit.end || hit.near) return endpoint();
            walked = Math.min(distance, Math.max(walked, hit.distance));
            if (sides.length > 1) return stop('ambiguous', 'vertex');
            const side = hit.side, other = core.neighbor(chart, side), {back} = other;
            if (respectDoors) {
              if (!doorWidth || !passage(chart, side, other).open) return stop('blocked', 'closed');
              if (hit.aperture === 'wall') return stop('blocked', 'outside-opening');
              if (hit.aperture === 'post') return stop('ambiguous', 'door-post');
            }
            if (crossings.length >= maxCrossings) return stop('limit', 'max-crossings');
            const next = ray.through(hit, back);
            crossings.push({from: chart, id: other.id, side, back, distance: walked,
              point: pos, nextPoint: next.point, transform: glue(side, back)});
            chart = other.id;
            pos = next.point;
            sides = [back];
            heading = next.heading;
          }
        } catch (error) {
          if (error !== TRACE_RETRY) throw error;
          // Replay the original data. A rounded contact is never a restart.
          if (bits >= TRACE_MAX_BITS) return stop('ambiguous', 'precision');
        }
      }
    }

    // Center-to-center pointer transport on a finite, undirected subgraph.
    // The orientation increment for side i, reverse side j is pi+2pi(j-i)/p.
    // Use Z/(2p) throughout. Only the public tick size is floating point.
    function pointerRoutes(from, ids, opts = {}) {
      optionsObject(opts);
      const {passages = 'doors', maxRooms = 4096, maxStates = 262144} = opts;
      integer(maxRooms, 1, Number.MAX_SAFE_INTEGER, 'maxRooms');
      integer(maxStates, 1, Number.MAX_SAFE_INTEGER, 'maxStates');
      if (!Array.isArray(ids)) throw new TypeError('Expected an array of room IDs');
      if (ids.length > maxRooms) throw new RangeError('Pointer graph exceeds maxRooms');
      if (passages !== 'doors' && passages !== 'all' && typeof passages !== 'function') {
        throw new TypeError('passages must be doors, all or a function');
      }
      const unique = new Set();
      for (const id of ids) { checkId(id); unique.add(id); }
      if (!unique.has(from)) throw new RangeError('Pointer source must belong to the graph');
      const nodes = new Map(), modulus = 2 * p;
      const mod = n => ((n % modulus) + modulus) % modulus;
      for (const id of [...unique].sort()) {
        nodes.set(id, {id, edges: [], phase: -1, index: -1});
      }

      // For every edge, its farther endpoint from the root sees it via
      // 0, 1 or p-1 (docs/tiling.md, three-side lemma). If both ends see
      // it this way only the smaller ID processes it. Always orient policy
      // callbacks from the smaller ID, even when only the larger sees it.
      const probes = [0, 1, p - 1];
      for (const u of nodes.values()) {
        for (const i of probes) {
          const {id, back: j} = core.neighbor(u.id, i);
          const v = nodes.get(id), reverse = u.id > id;
          if (!v || (reverse && probes.includes(j))) continue;
          if (passages !== 'all') {
            const source = reverse ? v : u, side = reverse ? j : i;
            const info = passage(source.id, side, reverse ? {id: u.id, back: i} : {id, back: j});
            const open = passages === 'doors' ? info.open :
              passages(Object.freeze({from: source.id, side, ...info}));
            if (typeof open !== 'boolean') throw new TypeError('Passage policy must return a boolean');
            if (!open) continue;
          }
          const ticks = mod(p + 2 * (j - i));
          u.edges.push({side: i, to: v, delta: ticks});
          v.edges.push({side: j, to: u, delta: mod(-ticks)});
        }
      }

      // The tree potential phase[v] is a reference arrival direction.
      // Rebase each arc to the closed walk tree(u), (u,v), reverse(tree(v)).
      const source = nodes.get(from), component = [source];
      source.index = source.phase = 0;
      let stride = modulus;
      for (let i = 0; i < component.length; ++i) {
        const u = component[i];
        u.edges.sort((a, b) => a.side - b.side);
        for (const edge of u.edges) {
          const v = edge.to, arrival = mod(u.phase + edge.delta);
          if (v.index < 0) {
            v.index = component.length;
            v.phase = arrival;
            component.push(v);
          }
          edge.delta = mod(arrival - v.phase);
          let b = edge.delta;
          while (b) [stride, b] = [b, stride % b];
        }
      }

      const order = modulus / stride, componentSize = component.length;
      function destination(id) {
        const v = nodes.get(id);
        if (!v) throw new RangeError('Pointer destination must belong to the graph');
        return v;
      }
      function offset(to) {
        const v = destination(to);
        return v.index < 0 ? null : v.phase % stride;
      }
      function stateKey(to, ticks) {
        const v = destination(to);
        integer(ticks, Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER, 'ticks');
        if (v.index < 0) return -1;
        // Reduce before subtraction, including at both safe integer limits.
        const difference = mod(mod(ticks) - v.phase);
        return difference % stride ? -1 : v.index * order + difference / stride;
      }
      function canReach(to, ticks) { return stateKey(to, ticks) >= 0; }

      // Lazy BFS in the reachable lift. Retain the exact cursor between
      // queries, including at a budget error. Each state is enqueued once.
      let head = {node: source, layer: 0, prev: null, side: -1, next: null};
      let tail = head, cursor = 0;
      const seen = new Map([[0, head]]);
      function path(to, ticks) {
        const goal = stateKey(to, ticks);
        if (goal < 0) return null;
        while (!seen.has(goal)) {
          if (!head) throw new Error('Inconsistent pointer lift');
          if (cursor === head.node.edges.length) {
            head = head.next;
            cursor = 0;
            continue;
          }
          const edge = head.node.edges[cursor], node = edge.to;
          const layer = (head.layer + edge.delta / stride) % order;
          const key = node.index * order + layer;
          if (!seen.has(key)) {
            if (seen.size >= maxStates) throw new RangeError('Pointer route exceeds maxStates');
            const next = {node, layer, prev: head, side: edge.side, next: null};
            tail.next = next;
            tail = next;
            seen.set(key, next);
          }
          ++cursor;
        }
        const result = [];
        for (let v = seen.get(goal); v.prev; v = v.prev) result.push(v.side);
        return result.reverse();
      }
      return Object.freeze({from, modulus, tick: Math.PI / p, step: stride, order,
        componentSize, stateCount: componentSize * order, offset, canReach, shortestPath: path});
    }

    function explore(id, depth, opts, geometric, ball) {
      checkId(id);
      optionsObject(opts);
      if (!ball) integer(depth, 0, Number.MAX_SAFE_INTEGER, 'depth');
      const { maxRooms = 4096, passagesOnly = false } = opts;
      integer(maxRooms, 1, Number.MAX_SAFE_INTEGER, 'maxRooms');
      if (typeof passagesOnly !== 'boolean' || (ball && passagesOnly)) {
        throw new TypeError('passagesOnly must be boolean and cannot restrict a metric cover');
      }
      const first = { id, depth: 0 };
      if (geometric) first.transform = g.isometry(O);
      const rooms = [first], seen = new Set([id]);
      for (let at = 0; at < rooms.length; ++at) {
        const current = rooms[at];
        if (current.depth >= depth) continue;
        for (let side = 0; side < p; ++side) {
          const next = core.neighbor(current.id, side);
          if (seen.has(next.id)) continue;
          if (passagesOnly && !passage(current.id, side, next).open) continue;
          const entry = { id: next.id, depth: current.depth + 1 };
          if (geometric) {
            // The inverse chart transition embeds the child in the parent.
            entry.transform = g.compose(current.transform, glue(next.back, side));
            const center = entry.transform.point;
            if (ball && g.distance(ball.point, center) * g.k > ball.limit) continue;
            if (g.distance(O, center) * g.k + rho > CHART_RADIUS) {
              throw new RangeError('Tiling chart too large; reduce the patch or use neighborhood()');
            }
          }
          if (rooms.length >= maxRooms) throw new RangeError('Tiling expansion would exceed maxRooms');
          rooms.push(entry);
          seen.add(next.id);
        }
      }
      return rooms;
    }

    function neighborhood(id, depth, opts = {}) {
      return explore(id, depth, opts, false, null);
    }
    function patch(id, depth, opts = {}) {
      return explore(id, depth, opts, true, null);
    }
    function cover(id, point, radius, opts = {}) {
      g.assertPoint(point);
      if (!Number.isFinite(radius) || radius < 0) {
        throw new RangeError('Cover radius must be finite and nonnegative');
      }
      const v = g.toKlein(point);
      for (const d of offsets) {
        if (v.x * d.x + v.y * d.y > h * h + 64 * Number.EPSILON) {
          throw new RangeError('Cover center must lie in the anchor room');
        }
      }
      const limit = radius * g.k + rho;
      const reach = g.k * (g.distance(O, point) + metrics.centerDistance) + limit;
      if (reach > CHART_RADIUS) throw new RangeError('Cover too large for a local disk chart');
      // Candidate centers within radius + circumradius conservatively cover
      // the ball. This binary64 guard is a margin, not an interval certificate.
      const margin = 256 * Number.EPSILON * Math.exp(reach);
      return explore(id, Infinity, opts, true, { point, limit: limit + margin });
    }

    return Object.freeze({
      root, metrics, vertices, seed, parentMode, loopProbability,
      isRoom: core.valid, neighbor, walk, graphDistance, shortestPath, parent,
      edge, transition, neighborhood, patch, cover, recenter, traceGeodesic, pointerRoutes
    });
  }

  return { tilingMetrics, createTiling: buildTiling };
}

// ---- src/walk.js ----
// Fixed physical step, then a turn in the parallel transported frame.
// An input float alone never serves as a rationality certificate.
function createWalk(g) {
  const {k} = g;
  const {PI, TAU, positive, finite, unit} = diskMath;
  const {logSinh} = triangleMath;
  function count(n, min = 0) {
    if (!Number.isSafeInteger(n) || n < min) throw new RangeError('invalid integer step count');
    return n;
  }
  function scale(step) {
    const x = k * positive(step, 'step', true) / 2;
    if (x > 350) throw new RangeError('walk needs k * step <= 700');
    if (step > 0 && x < 2 ** -1022) {
      throw new RangeError('walk scale underflows binary64. Use proveWalk or rescale');
    }
    return x;
  }
  function criticalTurn(step) { return 2 * Math.atan(Math.sinh(scale(step))); }
  function stepTurn(state, step, turn) {
    positive(step, 'step', true);
    return g.turn(g.advance(state, step), turn);
  }
  function classifyWalk(step, turn) {
    const x = scale(step), angle = g.wrapAngle(turn), beta = Math.abs(angle) / 2;
    const s = Math.sinh(x), c = Math.cosh(x), sign = Math.sign(angle);
    const cb = beta === PI / 2 ? 0 : Math.cos(beta), sb = Math.sin(beta);
    const h = c * cb, threshold = 2 * Math.atan(s);
    // h^2 - 1 = (s cos(beta) - sin(beta))(s cos(beta) + sin(beta)).
    // Comparing h directly to 1 loses both sides of the small-step transition.
    const d = s * cb - sb, sum = s * cb + sb;
    const nearCritical = Math.abs(d) <= 16 * Number.EPSILON * (sum + s * beta);
    const criticalResolved = threshold < PI && Math.abs(s * Math.cos(threshold / 2)
      - Math.sin(threshold / 2)) <= 32 * Number.EPSILON * Math.min(s, 1);
    const common = {step, turn: angle, h, criticalTurn: threshold, nearCritical, criticalResolved};
    if (step === 0) return {...common, kind: 'stationary', bounded: true, positionPeriod: 1};
    if (beta !== PI / 2 && ((criticalResolved && Math.abs(angle) === threshold) || d === 0)) {
      return {...common, nearCritical: true, kind: 'parabolic', bounded: false,
        ideal: unit(sign * (PI / 2 - beta))};
    }
    const root = Math.sqrt(Math.abs(d)) * Math.sqrt(sum);
    if (d < 0) {
      const u = Math.atan2(root, h);
      const radius = Math.asinh(s / root) / k;
      const apothem = Math.asinh(s * cb / root) / k;
      return {...common, kind: 'elliptic', bounded: true, centralAngle: sign * 2 * u,
        rotationNumber: sign * (u / PI), radius, apothem,
        centerBearing: sign * (PI / 2 - beta), backtrack: beta === PI / 2};
    }
    const v = Math.asinh(root);
    const t = Math.atan2(sign * c * sb, root);
    return {...common, kind: 'hyperbolic', bounded: false, translationLength: (2 / k) * v,
      axisDistance: Math.asinh(c * sb / root) / k,
      attracting: unit(t - angle / 2), repelling: unit(PI - t - angle / 2)};
  }
  function binaryRatio(r) {
    // One guard bit: log2(r) can round up to an integer just below a power of two.
    if (r === 0) return {a: 0n, b: 1n, shift: 0};
    const shift = Math.min(1074, 53 - Math.floor(Math.log2(r)));
    const a = BigInt((r * 2 ** Math.min(shift, 1023)) * 2 ** Math.max(0, shift - 1023));
    return {a, b: 1n << BigInt(shift), shift};
  }
  function walkDistance(step, turn, n) {
    count(n);
    const m = classifyWalk(step, turn), s = Math.sinh(scale(step));
    if (n === 0 || m.kind === 'stationary') return 0;
    if (n === 1) return step;
    if (n >= 3 && m.turn !== 0 && Math.abs(m.turn) <= TAU / n) {
      return g.closureDistance(step, n, m.turn);
    }
    if (m.kind === 'elliptic') {
      if (m.backtrack) return n % 2 ? step : 0;
      const u = Math.abs(m.centralAngle) / 2;
      const {a, b, shift} = binaryRatio(Math.abs(m.rotationNumber));
      const rem = BigInt(n) * a % b;
      const delta = Number(rem > b - rem ? b - rem : rem) * 2 ** -shift;
      return (2 / k) * Math.asinh(s * (Math.sin(PI * delta) / Math.sin(u)));
    }
    if (m.kind === 'parabolic') return (2 / k) * Math.asinh(n * s);
    if (m.turn === 0) return finite(n * step, 'walk distance');
    const v = m.translationLength * (k / 2);
    const logB = (logSinh(n * v) - logSinh(v)) + Math.log(s);
    const d = (2 / k) * (logB > 20 ? logB + Math.LN2 : Math.asinh(Math.exp(logB)));
    return finite(d, 'walk distance');
  }
  function gcd(a, b) {
    while (b !== 0) [a, b] = [b, a % b];
    return a;
  }
  function residue(n, p, q) {
    if (!Number.isSafeInteger(n)) throw new RangeError('vertex index must be a safe integer');
    if (Number.isSafeInteger(n * p)) return (n * p) % q;
    return Number((BigInt(n) * BigInt(p)) % BigInt(q));
  }
  // The designed turn is represented symbolically by signed p/q. Sample the
  // exact cycle directly. Feeding the rounded turn back into integration is
  // a different, approximate operation and can be used to measure drift.
  function closedWalk(step, numerator, denominator) {
    const x = scale(positive(step, 'step')), s = Math.sinh(x), c = Math.cosh(x);
    if (!Number.isSafeInteger(numerator)) throw new RangeError('p must be a signed safe integer');
    const sign = Math.sign(numerator);
    const a = count(Math.abs(numerator), 1), b = count(denominator, 2);
    if (a > b / 2) throw new RangeError('need 0 < |p|/q <= 1/2');
    const div = gcd(a, b), p = a / div, q = b / div;
    const u = PI * (p / q), su = Math.sin(u), cu = q === 2 ? 0 : Math.cos(u);
    const w = Math.hypot(s, su), beta = Math.atan2(w, cu);
    const turn = sign * 2 * beta;
    const excess = 2 * Math.atan2(cu * (s * (s / (w + su))), cu * cu + su * w);
    // At the weakest representable curvatures excess itself underflows.
    // Since q is a safe integer, x/sin(pi*p/q) is still below 1e-124 here.
    const signedArea = q === 2 ? 0 : finite(x < 1e-140 ?
      (sign * q * cu / (4 * su)) * step * step : ((sign * q * excess) / k) / k, 'walk area');
    const crossings = q * (p - 1);
    if (!Number.isSafeInteger(crossings)) throw new RangeError('crossing count exceeds safe integer range');
    function crosses(i, j) {
      const r = residue(j, p, q), t = residue(i, p, q);
      const difference = Math.abs((r < 0 ? q + r : r) - (t < 0 ? q + t : t));
      return difference > 0 && Math.min(difference, q - difference) < p;
    }
    function at(index, initial = g.pose()) {
      const j = residue(index, p, q);
      if (j === 0) return g.pose(initial.point, initial.heading);
      if (q === 2) return stepTurn(initial, step, turn);
      // F^n has a_n=cos(nu)+i sign w U and b_n=s exp(-i beta) U.
      const r = Math.abs(j) > q / 2 ? j - Math.sign(j) * q : j;
      const v = PI * (r / q), ratio = Math.sin(v) / su;
      const ar = Math.cos(v), ai = sign * (w * ratio), den = Math.hypot(ar, ai);
      const br = ((s / c) * cu) * ratio, bi = -sign * ((s / c) * w) * ratio;
      const point = {
        x: (ar / den) * (br / den) - (ai / den) * (bi / den),
        y: (ar / den) * (bi / den) + (ai / den) * (br / den)
      };
      return g.applyPose(g.isometry(initial.point, initial.heading),
                         {point, heading: 2 * Math.atan2(ai, ar)});
    }
    const realized = classifyWalk(step, turn);
    const turnResolved = q === 2 || (realized.kind === 'elliptic' && !realized.backtrack &&
      Math.abs(realized.centralAngle - sign * 2 * u) <= 1e-10 * u);
    function returnWindow(maxSteps=q) {
      count(maxSteps,q);
      return orbitWindow(g.curvature,step,x,p,q,sign,maxSteps);
    }
    return Object.freeze({step, turn, turnResolved, numerator: sign * p, period: q, crossings,
      winding: q === 2 ? 0 : sign * p, signedArea, centralAngle: sign * 2 * u,
      radius: Math.asinh(s / su) / k, apothem: Math.asinh((s / c) * (cu / su)) / k,
      crosses, at, returnWindow});
  }
  // Continued fractions minimize |n*rho - m| for 1<=n<=limit. Work on the
  // exact binary64 value of rho, not on an inferred transcendental equality.
  function nearestWalkReturn(step, turn, maxSteps = 1024) {
    count(maxSteps, 1);
    const m = classifyWalk(step, turn);
    let n = 1, revolutions = 0, phaseResolution = null;
    if (m.kind === 'elliptic' && m.rotationNumber !== 0) {
      let {a, b} = binaryRatio(Math.abs(m.rotationNumber));
      let h0 = 0n, h1 = 1n, k0 = 1n, k1 = 0n;
      while (b !== 0n) {
        const q = a / b, h = q * h1 + h0, d = q * k1 + k0;
        if (d > BigInt(maxSteps)) break;
        [a, b] = [b, a % b];
        [h0, h1] = [h1, h]; [k0, k1] = [k1, d];
      }
      n = Number(k1); revolutions = Number(h1) * Math.sign(m.rotationNumber);
      const x = scale(step), beta = Math.abs(m.turn / 2);
      phaseResolution = m.backtrack ? 0 : n * Number.EPSILON *
        (Math.cosh(x) * Math.sin(beta) * beta + Math.sinh(x) * Math.cos(beta) * x) /
        Math.sin(Math.abs(m.centralAngle) / 2) + n * Number.EPSILON * Math.abs(m.centralAngle);
    }
    return {steps: n, revolutions, distance: walkDistance(step, turn, n),
      nearCritical: m.nearCritical, phaseResolution, numericOnly: true};
  }
  // Literal inputs are finite dyadics, including an input written Math.PI.
  // This is an offline arithmetic question, with no exact-axis convention.
  // A nonzero algebraic step gives a transcendental half trace (A.7).
  function proveWalk(step,turn,options={}) {
    positive(step,'step',true);
    finite(turn,'turn');
    const {maxSteps=1024,maxBits=512}=options;
    count(maxSteps,1);
    if (!Number.isInteger(maxBits) || maxBits<64 || maxBits>2048) {
      throw new RangeError('maxBits must be an integer in [64,2048]');
    }
    const {n,den}=walkScaleSquared(g.curvature,step);
    if (n>122500n*den) throw new RangeError('walk needs k * step <= 700');
    let bits=Math.min(128,maxBits);
    for (;;) {
      try {
        return literalOrbit(g.curvature,step,turn,n,den,maxSteps,bits,maxBits);
      } catch(e) {
        if (e!==proofRetry) throw e;
        if (bits===maxBits) return {status:'inconclusive',bits,reason:'precision'};
        bits=Math.min(2*bits,maxBits);
      }
    }
  }
  return {criticalTurn, stepTurn, classifyWalk, walkDistance, closedWalk, nearestWalkReturn, proveWalk};
}

// Compute the common continued fraction of an interval up to a bound N.
// Merely comparing two optimal denominators misses an intervening change
// of numerator. A common continued-fraction prefix certifies the whole pair.
function commonConvergent([lo,hi],unit,N) {
  let a=lo, b=unit, c=hi, d=unit;
  let p0=0n, p1=1n, q0=1n, q1=0n;
  for (;;) {
    if (!b || !d) throw proofRetry;
    const j=a/b, l=c/d, m=j<l ? j : l;
    if (q0+m*q1>N) return {p:p1,q:q1};
    if (j!==l) throw proofRetry;
    [p0,p1]=[p1,p0+j*p1];
    [q0,q1]=[q1,q0+j*q1];
    [a,b,c,d]=[b,a%b,d,c%d];
  }
}
function walkScaleSquared(curvature,step) {
  const a=diskMath.dyadic(-curvature), b=diskMath.dyadic(step);
  const exponent=a.d+2*b.d+2;
  return {n:(a.n*b.n*b.n)<<BigInt(Math.max(0,-exponent)),den:1n<<BigInt(Math.max(0,exponent))};
}
function literalOrbit(curvature,step,turn,n,den,maxSteps,bits,maxBits) {
  const I=proofArithmetic(bits);
  const {one,unit:U,sub,add,neg,mul,div,root,maxAbs,scaled,
    exact,timesInt,outward}=I;
  const {pi,radians,sinCos,smallAtan}=intervalTrig(I,bits,proofRetry);
  const out=box=>[outward(box[0],false),outward(box[1],true)];
  const absolute=z=>z[0]>=0n ? z : z[1]<=0n ? neg(z) : [0n,maxAbs(z)];
  const X=I.rootRatio(n,den);
  const [ch,sh]=I.cs(X);
  const [cb,sb]=radians(turn,1);
  const H=mul(ch,absolute(cb));
  const gap=sub(H,one);
  const common={status:'certified',bits,positionPeriod:null,framePeriod:null,
    halfTraceGap:out(gap),rotationNumber:null,firstCrossing:null,
    nearest:{steps:1,revolutions:null,distance:[step,step]}};
  if (step===0) {
    return {...common,kind:'stationary',bounded:true,positionPeriod:1,framePeriod:turn===0?1:null};
  }
  if (turn===0 || gap[0]>0n) return {...common,kind:'hyperbolic',bounded:false};
  if (gap[1]>=0n) throw proofRetry;
  // The sign of sin(alpha) is the sign of the principal turn, regardless
  // of how many whole turns were present before range reduction.
  const side=mul(cb,sb);
  if (side[0]<=0n && side[1]>=0n) throw proofRetry;
  const sign=side[0]>0n?1:-1;
  const sine=root(mul(neg(gap),add(one,H)));
  // Twice halve u=acos(H): tan(u/4) <= sqrt(2)-1. Alternating terms
  // decrease and the whole omitted tail fits inside the next term.
  const z=div(sine,add(one,H));
  const y=div(z,add(one,root(add(one,mul(z,z)))));
  const rho=div(scaled(smallAtan(y),2),pi);
  if (rho[0]<=0n || 2n*rho[1]>=U) throw proofRetry;
  const N=BigInt(maxSteps);
  const first=U/rho[1], last=U/rho[0];
  if (first<N && first!==last) throw proofRetry;
  const {p,q}=commonConvergent(rho,U,N);
  const delta=absolute(sub(timesInt(rho,q),exact(p*U)));
  if (delta[0]===0n || 2n*delta[1]>U) throw proofRetry;
  let distance;
  if (q===1n) distance=[step,step];
  else {
    const s=4n*delta[1]<=U ? sinCos(mul(pi,delta))[1]
      : sinCos(mul(pi,sub(scaled(one,-1),delta)))[0];
    const v=div(mul(sh,s),sine);
    if (v[0]<=0n) throw proofRetry;
    const half=[I.distance({num:v[0]**2n,den:U*U})[0], I.distance({num:v[1]**2n,den:U*U})[1]];
    const box=div(scaled(half,1),I.curvatureRatio(curvature));
    if (box[0]<=0n || (bits<maxBits && (box[1]-box[0])*(1n<<48n)>box[0])) throw proofRetry;
    // n=1 is always available, so the true optimum is at most step.
    distance=[outward(box[0],false),Math.min(step,outward(box[1],true))];
  }
  return {...common,kind:'elliptic',bounded:true,
    firstCrossing:first<N?Number(first):null,
    rotationNumber:out(sign>0?rho:neg(rho)),
    nearest:{steps:Number(q), revolutions:p?sign*Number(p):0, distance}};
}

// Exact Farey cell for a prescribed best return. Fractions remain strings
// since a mediant denominator can exceed the largest safe integer. Only the
// precision budget uses a rounded x; angle bounds use the original inputs.
function orbitWindow(curvature,step,x,numerator,period,sign,maxSteps) {
  const p=BigInt(numerator), q=BigInt(period), N=BigInt(maxSteps);
  let a=p,b=q,l=1n,r=0n;
  while (b) {
    const j=a/b;
    [a,b]=[b,a%b];
    [l,r]=[r,l-j*r];
  }
  const left=(l%q+q)%q; // p*left = 1 (mod q)
  const bits=224+32*Math.ceil(x*1.5/32);
  const I=proofArithmetic(bits);
  const {one,add,sub,scaled,timesInt,overInt,root,mul,div,outward}=I;
  const {pi,sinCos,smallAtan}=intervalTrig(I,bits,proofRetry);
  const square=v=>mul(v,v);
  // sin(pi*a/b) in the closed half-turn, with exact quadrant choice.
  function sine(a,b) {
    if (2n*a>b) a=b-a;
    if (4n*a<=b) return sinCos(overInt(timesInt(pi,a),b))[1];
    return sinCos(overInt(timesInt(pi,b-2n*a),2n*b))[0];
  }
  try {
    const {n,den}=walkScaleSquared(curvature,step);
    const half=I.rootRatio(n,den);
    const sh2=square(I.cs(half)[1]);
    const w=root(add(sh2,square(sine(p,q))));
    function limit(side) {
      const start=side<0n?left:q-left;
      const d=start+(N-start)/q*q;
      const D=q+d, m=(p*D+side)/q;
      // A(u)=acos(cos(u)/cosh(x)). Evaluate sin(|A(v)-A(u)|/2)
      // from sum-to-product identities; never subtract near-identical turns.
      const w2=root(add(sh2,square(sine(m,D))));
      const mid=sine(p*D+m*q,2n*q*D), delta=sine(1n,2n*q*D);
      const norm=root(scaled(add(add(sh2,square(mid)),add(square(delta),mul(w,w2))),-1));
      const y=div(mul(mid,delta),norm);
      const alpha=scaled(smallAtan(div(y,root(sub(one,square(y))))),2);
      const margin=[outward(alpha[0],false),outward(alpha[1],true)];
      if (!(margin[0]>0)) throw proofRetry;
      return {rotation:(BigInt(sign)*m).toString()+'/'+D,competingStep:Number(d),margin};
    }
    const lower=limit(BigInt(-sign)), upper=limit(BigInt(sign));
    return {maxSteps,bits,lower,upper,safeTurnError:Math.min(lower.margin[0],upper.margin[0])};
  } catch(e) {
    if (e===proofRetry) throw new RangeError('unable to enclose the return window');
    throw e;
  }
}

// ---- src/curvature.js ----
// Inverse measurements on a constant-curvature, simply connected horizontal
// plane. k is the nonnegative square root of -K. Flat is a limit, not a
// Poincare chart instance. None of these solvers assumes the instance's k.
function createCurvature(g,internals) {
  const {PI, positive, finite, compensated} = diskMath;
  const {validate, flatChord, side, delta} = triangleMath;
  const eps = Number.EPSILON;
  function negativeSquare(x) { return x === 0 ? 0 : -(x * x); }
  function root(f, length) {
    // Dimensionless search avoids a hidden unit-dependent k tolerance.
    let lo = 0, hi = 1, iterations = 0;
    while (f(hi) < 0) {
      lo = hi; hi *= 2; iterations++;
      if (!Number.isFinite(hi)) throw new RangeError('curvature above numerical range');
    }
    while (lo === 0 && hi > Number.MIN_VALUE && f(hi / 2) >= 0) {
      hi /= 2; iterations++;
    }
    for (let i = 0; i < 64; i++) {
      const mid = lo + (hi - lo) / 2;
      if (mid === lo || mid === hi) break;
      const value = finite(f(mid), 'root residual');
      if (value < 0) lo = mid; else hi = mid;
      iterations++;
    }
    const k = positive((lo + (hi - lo) / 2) / length, 'inferred k');
    return {k, curvature: finite(negativeSquare(k), 'curvature'), status: 'negative',
      bracket: [lo / length, hi / length], iterations};
  }
  function flat() {
    return {k: 0, curvature: 0, bracket: [0, 0], iterations: 0, status: 'flat-limit'};
  }
  // Difference P(x^2)-P(y^2) by divided differences. Here P is the
  // Maclaurin polynomial of log(sinh(x)/x), or x*coth(x) for derivatives.
  function series(x, y, d, derivative) {
    const X = x * x, Y = y * y;
    let q = 1, p = 1, result = 0;
    const c = [1 / 6, -1 / 180, 1 / 2835, -1 / 37800, 1 / 467775, -691 / 3831077250];
    for (let i = 0; i < c.length; i++) {
      result += q * c[i] * (derivative ? 2 * i + 2 : 1);
      p *= Y;
      q = q * X + p;
    }
    return d * (x + y) * result;
  }
  function drop(x, y, d) {
    // x > y > 0, d=x-y known accurately even when the inputs nearly coincide.
    if (x < 0.125) return series(x, y, d, false);
    if (y < 0.0625) {
      const phi = x > 20 ? x - Math.log(x) - Math.LN2 : Math.log(Math.sinh(x) / x);
      return phi - series(y, 0, y, false);
    }
    return d + Math.log1p(Math.exp(-2 * y) * (-Math.expm1(-2 * d)) / (-Math.expm1(-2 * y)))
      - Math.log1p(d / y);
  }
  function cothDifference(x, y, d) {
    if (x < 0.125) return series(x, y, d, true);
    // x coth x - y coth y = d coth x - y sinh d / (sinh x sinh y).
    return d / Math.tanh(x) - (2 * y * Math.exp(-2 * y) * (-Math.expm1(-2 * d))) /
      ((-Math.expm1(-2 * x)) * (-Math.expm1(-2 * y)));
  }
  function parts(a, b, c) {
    const u = compensated([-a, b, c]) / 2;
    const v = compensated([a, -b, c]) / 2;
    const w = compensated([a, b, -c]) / 2;
    if (!(u > 0 && v > 0 && w > 0)) throw new RangeError('unresolved or degenerate hinge');
    return {u, v, w};
  }
  function inferCurvature(a, b, C, c) {
    validate(a, b, C); positive(c, 'c');
    const L = Math.max(a, b), c0 = flatChord(a, b, C), tol = 8 * eps * L;
    const {u, v, w} = parts(a, b, c);
    if (c < c0 - tol) throw new RangeError('chord is shorter than the Euclidean comparison chord');
    let result;
    if (c <= c0 + tol) {
      result = flat();
    } else {
      // sin^2(C/2) = sinh(ku)sinh(kv)/(sinh(ka)sinh(kb)).
      // Subtract the k=0 residual analytically. This avoids the spurious
      // zero root of the unscaled cosine law.
      const h = 2 * (Math.sqrt(a) * Math.sqrt(b)) * Math.sin(C / 2);
      const diff = ((c - c0) / h) * ((c + c0) / h);
      const target = Number.isFinite(diff) ? Math.log1p(diff) :
        Math.log(u) + Math.log(v) - Math.log(a) - Math.log(b) - 2 * Math.log(Math.sin(C / 2));
      result = root(x => drop(x * (a / L), x * (v / L), x * (w / L))
                        + drop(x * (b / L), x * (u / L), x * (w / L)) - target, L);
    }
    const prediction = side(result.k, a, b, C);
    return {...result, flatChord: c0, prediction, residual: prediction - c,
      nearSaturation: w <= 64 * eps * L};
  }
  function inferTwoScale(r, c1, c2, outerRadius = 2 * r) {
    positive(r, 'inner radius'); positive(outerRadius, 'outer radius');
    const R = outerRadius, A = positive(c1, 'inner chord') / 2, B = positive(c2, 'outer chord') / 2;
    if (!(r < R && A < r && B < R)) throw new RangeError('need ordered radii and nondegenerate chords');
    const da = r - A, db = R - B, gap = compensated([R, -B, -r, A]);
    const expected = (R / r) * A, tol = 8 * eps * Math.max(expected, B);
    if (B < expected - tol || gap <= 0) throw new RangeError('inconsistent chord measurements');
    const target = Math.log1p((B - expected) / expected);
    const result = B <= expected + tol ? flat() : root(x => {
      const t = x * (r / R), u = x * (A / R), v = x * (B / R);
      if (x > 20) {
        const z = s => s > 1 ? Math.log1p(-Math.exp(-2 * s)) : Math.log(-Math.expm1(-2 * s));
        return x * (gap / R) + z(x) - z(v) - z(t) + z(u);
      }
      return drop(x, v, x * (db / R)) - drop(t, u, x * (da / R)) - target;
    }, R);
    const x = result.k;
    const logSin = (da < A ? Math.log1p(-da / r) : Math.log(A / r)) - drop(x * r, x * A, x * da);
    const angle = 2 * Math.atan2(Math.exp(logSin), Math.sqrt(-Math.expm1(2 * logSin)));
    triangleMath.angle(angle, 'recovered angle');
    return {...result, angle, nearSaturation: gap <= 64 * eps * R};
  }
  function inferFromHolonomy(a, b, C, defect) {
    validate(a, b, C); positive(defect, 'unsigned triangle defect', true);
    if (defect === 0) return flat();
    const gap = positive(delta(C, defect), 'pi - C - defect');
    // Keep the input guard on the conventional binary64 pi. Use the
    // low part of pi when the nonlinear inverse amplifies cancellation.
    const margin = gap<1e-5 ? gap+1.2246467991473532e-16 : gap;
    const denominator = Math.sin(C > PI / 2 ? margin + defect / 2 : C + defect / 2);
    const value = Math.sin(defect / 2) / denominator;
    const complement = 2 * Math.sin(C / 2) * Math.sin(margin / 2) / denominator;
    return solveTanhProduct(a,b,value,complement);
  }
  function solveTanhProduct(a,b,value,complement) {
    const L = Math.max(a, b), ratio = Math.min(a, b) / L;
    return root(x => {
      const t = Math.tanh(x / 2);
      return value < 0.5 ? t * Math.tanh(ratio * x / 2) - value :
        complement - (2 / (Math.exp(x) + 1) + 2 * t / (Math.exp(ratio * x) + 1));
    }, L);
  }
  internals.solveTanhProduct=solveTanhProduct;
  // Two chord-error intervals, exactly known radii. The predicted outer
  // chord is increasing in both the inner chord and the curvature magnitude.
  function twoScaleBounds(r, c1, c2, errors = {}, outerRadius = 2 * r) {
    const R = positive(outerRadius, 'outer radius');
    positive(r, 'inner radius'); positive(c1, 'inner chord'); positive(c2, 'outer chord');
    const {c1: e1 = 0, c2: e2 = 0} = errors;
    positive(e1, 'inner chord error', true); positive(e2, 'outer chord error', true);
    const A0 = (c1 - e1) / 2, A1 = (c1 + e1) / 2, B0 = (c2 - e2) / 2, B1 = (c2 + e2) / 2;
    if (!(r < R && A0 > 0 && A1 < r && B0 > 0 && B1 < R)) {
      throw new RangeError('uncertainty intervals must stay inside nondegenerate chord ranges');
    }
    const l = B0 - 32 * eps * R, h = B1 + 32 * eps * R;
    if (compensated([R, -r, A1, -l]) <= 0 || h < R / r * A0) return null;
    const lo = l <= R / r * A1 ? 0 : inferTwoScale(r, 2 * A1, 2 * l, R).bracket[0];
    const hi = compensated([R, -r, A0, -h]) <= 0 ? Infinity :
      inferTwoScale(r, 2 * A0, 2 * h, R).bracket[1];
    if (hi < lo) return null;
    return {k: [lo, hi], curvature: [negativeSquare(hi), negativeSquare(lo)]};
  }
  // Closure experiment: n equal steps and a known turn in (0, 2*pi/n].
  // For this entire interval the n-step endpoint distance is strictly
  // increasing in k. The critical-turn transition is safe on both sides.
  function closureModel(step, n, turn) {
    positive(step, 'step');
    if (!Number.isSafeInteger(n) || n < 3) throw new RangeError('closure needs integer n >= 3');
    const total = positive(step * n, 'total length'), b = PI / n;
    const beta = turn === undefined ? b : Math.abs(g.wrapAngle(turn)) / 2;
    if (!(beta > 0 && beta <= b)) throw new RangeError('need 0 < absolute turn <= 2 pi / n');
    const s = Math.sin(beta), a = Math.cos(beta), sinc = x => x === 0 ? 1 : Math.sin(x) / x;
    const sinhc = x => x === 0 ? 1 : Math.sinh(x) / x;
    const flatFraction = Math.min(1, beta <= b / 2 ? sinc(n * beta) / sinc(beta) :
      Math.sin(n * (b - beta)) / (n * s));
    function fraction(x, wantGap = false) {
      if (x === 0) return wantGap ? 1 - flatFraction : flatFraction;
      const T = Math.tanh(x);
      let ratio;
      if (T <= s) {
        const y = a * Math.sinh(x);
        const sinU = Math.sqrt(Math.max(0, s - y)) * Math.sqrt(s + y);
        const u = Math.atan2(sinU, a * Math.cosh(x));
        if (u <= b / 2) {
          ratio = sinc(n * u) / sinc(u);
        } else {
          // Delta=beta-u from a difference of cosines, accurate even when
          // cosh(x) rounds to 1. sin(nu)=sin(n*(pi/n-beta+Delta)).
          const z = Math.sinh(x / 2);
          const delta = 2 * Math.asin(a * (z / Math.sin((beta + u) / 2)) * z);
          ratio = Math.sin(n * (b - beta + delta)) / (n * sinU);
        }
      } else {
        const Q = Math.sqrt(T - s) * Math.sqrt(T + s);
        const delta = Math.log1p((2 * Math.sin(beta / 2) ** 2 + s * s / (T + Q)) / (a + Q));
        const v = x > 20 ? x - delta : Math.asinh(Q * Math.cosh(x));
        if (n * v > 20) {
          // The omitted log correction in n*x - asinh(sinh(x) U) is
          // bounded by -log(1-exp(-2*n*v)), below 4.3e-18 here.
          const correction = Math.log1p(Math.exp(-2 * v) * (-Math.expm1(-2 * delta)) / (-Math.expm1(-2 * v)));
          const gap = ((n - 1) * delta - correction) / (n * x);
          return wantGap ? Math.max(0, gap) : Math.max(flatFraction, Math.min(1, 1 - gap));
        }
        ratio = sinhc(n * v) / sinhc(v);
      }
      const w = n * Math.sinh(x) * ratio;
      const f = Math.max(flatFraction, Math.min(1, sinhc(x) * ratio * (w === 0 ? 1 : Math.asinh(w) / w)));
      return wantGap ? 1 - f : f;
    }
    return {total, flatDistance: total * flatFraction, fraction};
  }
  function closureDistance(step, n, turn) {
    const {total, fraction} = closureModel(step, n, turn);
    return total * fraction(g.k * step / 2);
  }
  function inferClosure(step, n, distance, turn) {
    const {total, flatDistance, fraction} = closureModel(step, n, turn);
    positive(distance, 'closure distance', true);
    if (distance < flatDistance - 8 * eps * total || distance >= total) {
      throw new RangeError('closure distance is inconsistent or saturated');
    }
    const result = distance <= flatDistance + 8 * eps * Math.max(flatDistance, distance) ? flat() :
      root(x => distance <= total / 2 ?
      fraction(x) - distance / total : (total - distance) / total - fraction(x, true), step / 2);
    const prediction = total * fraction(result.k * step / 2);
    return {...result, flatDistance, prediction, residual: prediction - distance,
      nearSaturation: total - distance <= 64 * eps * total};
  }
  // The paired Chebyshev factors also decrease with the absolute turn.
  // At fixed k the readout increases in step, so two diagonal corners of
  // the calibration box suffice. Uncertainties are common to all n steps.
  function closureBounds(step, n, distance, errors = {}, turn = 2 * PI / n) {
    positive(step, 'step'); positive(distance, 'distance', true);
    if (!Number.isSafeInteger(n) || n < 3) throw new RangeError('closure needs integer n >= 3');
    const {step: es = 0, turn: et = 0, distance: ed = 0} = errors;
    for (const v of [es, et, ed]) positive(v, 'error', true);
    const sl = positive(step - es, 'minimum step'), sh = finite(step + es, 'maximum step');
    const angle = Math.abs(g.wrapAngle(turn)), tl = Math.max(0, angle - et), th = angle + et;
    if (th > 2 * PI / n) throw new RangeError('turn interval extends past the monotone closure range');
    function limits(s, a) {
      if (a === 0) return {flatDistance: finite(n * s), total: n * s};
      return closureModel(s, n, a);
    }
    const low = limits(sl, th), high = limits(sh, tl);
    const pad = 32 * eps * high.total;
    const l = Math.max(0, distance - ed - pad), r = distance + ed + pad;
    if (r < low.flatDistance || l > high.total || (l === high.total && tl > 0)) return null;
    const lo = l <= high.flatDistance ? 0 : inferClosure(sh, n, l, tl).bracket[0];
    const hi = r >= low.total ? Infinity : inferClosure(sl, n, r, th).bracket[1];
    if (hi < lo) return null;
    return {k: [lo, hi], curvature: [negativeSquare(hi), negativeSquare(lo)]};
  }
  // Unknown repeated turn. Eliminate it using the endpoint distances after
  // two and three steps. For r=d2/step and x=k*step/2 the equation is
  // sinh(x)*sinh(y*x) = sinh((1+r)*x)*sinh(|1-r|*x), y=d3/step.
  function threeStepDomain(step, d2) {
    positive(step, 'step'); positive(d2, 'd2', true);
    finite(3 * step, 'three-step length');
    if (d2 > 2 * step) throw new RangeError('second distance cannot exceed two steps');
    const flatDistance = Math.abs(d2 - step) * (1 + d2 / step);
    const saturationDistance = d2 === step ? 0 : d2 < step ? step : compensated([d2, d2, -step]);
    const reason = d2 === 0 ? 'backtrack' : d2 === step ? 'triangle' :
      d2 === 2 * step ? 'straight' :
      saturationDistance - flatDistance <= 16 * eps * saturationDistance ? 'resolution' : null;
    return {flatDistance, saturationDistance, reason};
  }
  function inferThreeStep(step, d2, d3) {
    const {flatDistance, saturationDistance, reason} = threeStepDomain(step, d2);
    positive(d3, 'd3', true);
    const tol = 16 * eps * Math.max(reason ? step : flatDistance, d3);
    if (d3 < flatDistance - tol || d3 > saturationDistance + tol) {
      throw new RangeError('inconsistent three-step distances');
    }
    if (reason) return {status: 'unidentifiable', reason, flatDistance, saturationDistance};
    const gap = d2 < step ? step - d3 : compensated([d2, d2, -step, -d3]);
    if (!(gap > 0)) throw new RangeError('saturated three-step distance');
    const r = d2 / step, y = d3 / step, A = 1 + r, B = Math.abs(d2 - step) / step;
    const high = Math.max(1, y), low = Math.min(1, y);
    const dA = d3 <= step ? r : compensated([step, d2, -d3]) / step;
    const dB = d3 <= step ? compensated([d3, -Math.abs(d2 - step)]) / step :
      d2 > step ? (2 * step - d2) / step : r;
    let solution;
    if (d3 <= flatDistance + tol) {
      solution = flat();
    } else {
      const target = Math.log1p((d3 - flatDistance) / flatDistance);
      // Above the flat branch separate the linear term, which can be tiny
      // compared with either log sinh. The remaining terms decay at infinity.
      const tail = (z, d) => Math.log1p(Math.exp(-2*z) * (-Math.expm1(-2*d)) / (-Math.expm1(-2*z)));
      solution = root(x => x <= 1 ?
        drop(A*x, high*x, dA*x) - drop(low*x, B*x, dB*x) - target :
        (gap / step) * x + tail(high*x, dA*x) - tail(B*x, dB*x), step / 2);
    }
    const x = solution.k * (step / 2), w = (2 * step - d2) / step;
    const logCos = (r > 1 ? Math.log1p(-w/2) : Math.log(r/2)) - drop(2*x,r*x,w*x);
    const absTurn = 2 * Math.atan2(Math.sqrt(-Math.expm1(2 * logCos)), Math.exp(logCos));
    return {...solution, absTurn, turnResolved: absTurn > 0 && absTurn < PI,
      flatDistance, saturationDistance, nearSaturation: gap <= 64 * eps * saturationDistance};
  }
  function threeStepBounds(step, d2, d3, errors = {}) {
    positive(step, 'step'); positive(d2, 'd2', true); positive(d3, 'd3', true);
    const {d2: e2 = 0, d3: e3 = 0} = errors;
    positive(e2, 'd2 error', true); positive(e3, 'd3 error', true);
    const l = Math.max(0, d2 - e2), r = Math.min(2 * step, d2 + e2);
    if (l > r) return null;
    const pad = 64 * eps * step, a = Math.max(0, d3 - e3 - pad), b = d3 + e3 + pad;
    // At fixed k the prediction decreases towards d2=step on the left and
    // increases on the right. Its image of a closed interval is connected.
    const mid = Math.max(l, Math.min(step, r));
    const smallest = threeStepDomain(step, mid);
    if (b < smallest.flatDistance) return null;
    const lower = d => {
      const {flatDistance: f, saturationDistance: m, reason} = threeStepDomain(step, d);
      if (a <= f) return 0;
      if (a > m || (a === m && !reason)) return Infinity;
      if (reason || a <= f + pad) return 0;
      return inferThreeStep(step, d, Math.min(a, m - pad)).bracket[0];
    };
    const lo = Math.min(lower(l), lower(r));
    if (lo === Infinity) return null;
    const hi = smallest.reason || b >= smallest.saturationDistance - pad ? Infinity :
      inferThreeStep(step, mid, b).bracket[1];
    if (lo > hi) return null;
    return {k: [lo, hi], curvature: [negativeSquare(hi), negativeSquare(lo)]};
  }
  function errorBudget(error) {
    if (!error || typeof error !== 'object') throw new TypeError('expected error object');
    const {a = 0, b = 0, C = 0, c = 0} = error;
    for (const v of [a, b, C, c]) positive(v, 'error', true);
    return {a, b, C, c};
  }
  function hingeSensitivity(a, b, C, noise = {}) {
    const s = errorBudget(noise), {k} = g;
    const {A, B, c} = g.triangleSAS(a, b, C);
    const {u, v, w} = parts(a, b, c);
    const da = Math.cos(B), db = Math.cos(A);
    const rc = 0.5 * (k / Math.tanh(k * u) + k / Math.tanh(k * v));
    const dC = 1 / (Math.tan(C / 2) * rc);
    const dK = -0.5 * ((cothDifference(k * a, k * v, k * w)
                       + cothDifference(k * b, k * u, k * w)) / k) / k / rc;
    const sigma = Math.hypot(s.c, s.a * da, s.b * db, s.C * dC);
    if (!(dK < 0)) throw new RangeError('curvature sensitivity is unresolved');
    return {c, dcda: da, dcdb: db, dcdC: dC, dcdK: dK, sigmaK: sigma / -dK};
  }
  function curvatureBounds(a, b, C, c, errors = {}) {
    validate(a, b, C); positive(c, 'c', true);
    const e = errorBudget(errors);
    const a0 = a - e.a, a1 = a + e.a, b0 = b - e.b, b1 = b + e.b;
    const c0 = Math.max(0, c - e.c), c1 = c + e.c, L = Math.max(a1, b1);
    const minAngle = C - e.C, maxAngle = C + e.C;
    validate(a0, b0, minAngle); validate(a1, b1, maxAngle);
    const cos = Math.cos(minAngle), sin = Math.sin(minAngle);
    // Upper envelope occurs at corners. Lower envelope can occur strictly
    // inside an edge of the rectangle, at a perpendicular projection.
    function maximum(x) {
      const k = x / L, f = (a, b) => side(k, a, b, maxAngle);
      return Math.max(f(a0, b0), f(a0, b1), f(a1, b0), f(a1, b1));
    }
    function minimum(x) {
      const k = x / L;
      function project(s, lo, hi) {
        if (cos <= 0) return lo;
        const y = k * s, h = Math.sinh(y);
        const r = k === 0 ? s * cos : Math.asinh(
          y > 700 ? cos / sin : h * cos / Math.hypot(1, h * sin)) / k;
        return Math.max(lo, Math.min(hi, r));
      }
      return Math.min(side(k, a0, project(a0, b0, b1), minAngle),
                      side(k, project(b0, a0, a1), b0, minAngle));
    }
    const scale = 32 * eps * L;
    const left = c0 - scale, right = c1 + scale;
    if (right < minimum(0) || left >= a1 + b1) return null;
    const lo = left <= maximum(0) ? 0 : root(x => maximum(x) - left, L).bracket[0];
    const hi = right >= a0 + b0 ? Infinity : root(x => minimum(x) - right, L).bracket[1];
    if (lo > hi) return null;
    return {k: [lo, hi], curvature: [negativeSquare(hi), negativeSquare(lo)]};
  }
  return {inferCurvature, inferTwoScale, inferFromHolonomy, hingeSensitivity, curvatureBounds, twoScaleBounds,
    closureDistance, inferClosure, closureBounds, inferThreeStep, threeStepBounds};
}

// ---- src/proof.js ----
// Optional fixed-point proof backend for continuous geometric clearance.
// Only inputs and dyadic subdivision points enter as Numbers. Decisions
// use BigInt enclosures, even for the original curvature square roots.
// Time here is the parameter of a family of static geometries.
const proofRetry = Symbol('insufficient interval precision');
function proofArithmetic(bits) {
  const I = fixedIntervals(bits, proofRetry);
  const {B, unit: U, one, zero, exact, add, sub, max, mul, div, isqrt,
    scaled, overInt, timesInt} = I;
  const ratio = (n,d) => overInt(exact(n << B), d);
  function rootRatio(n,d) {
    if (n < 0n || d <= 0n) throw proofRetry;
    const num = n << (2n * B), a = isqrt(num / d);
    return [a, a * a * d === num ? a : a + 1n];
  }
  function curvatureRatio(a, b = -1) {
    const x = diskMath.dyadic(-a), y = diskMath.dyadic(-b);
    const z = rootRatio(x.n << BigInt(Math.max(0, y.d - x.d)),
      y.n << BigInt(Math.max(0, x.d - y.d)));
    if (!z[0]) throw proofRetry;
    return z;
  }
  function root(a) {
    // Used only when the argument is nonnegative by construction.
    if (a[1] < 0n) throw proofRetry;
    const lo = isqrt(max(0n,a[0]) << B), hi = isqrt(a[1] << B);
    return [lo, hi * hi === (a[1] << B) ? hi : hi + 1n];
  }
  // 2 atanh(p/q), 0 <= p/q <= 1/3. All terms are nonnegative.
  function smallLog(p, q) {
    if (p === 0n) return zero;
    const y = ratio(p, q), y2 = mul(y,y);
    let power = y, sum = y;
    for (let n = 3; ; n += 2) {
      power = mul(power, y2);
      if (power[1] <= 2n) {
        // Entire doubled tail <= 2 y^n / (1-y^2) <= 9 y^n / 4.
        return [2n * sum[0], 2n * sum[1] + 3n * power[1]];
      }
      sum = add(sum, overInt(power, n));
    }
  }
  const logTwo = smallLog(1n,3n);
  function logPoint(n) {
    if (n < U) throw proofRetry;
    const e = BigInt(n.toString(2).length - 1 - bits), a = U << e;
    return add(timesInt(logTwo, e), smallLog(n-a, n+a));
  }
  // log(z) for z known mathematically to be at least one.
  const log = a => [logPoint(max(U,a[0]))[0], logPoint(a[1])[1]];
  function distance({num,den}) {
    if (!num) return zero;
    // sqrt exact ratios before rounding, retaining very small true arcs.
    return log(add(rootRatio(num,den), rootRatio(num+den,den)));
  }
  function cs(x) {
    if (!x[1]) return [one, zero];
    if (x[0] < 0n || x[1] > 4096n * U) throw proofRetry;
    let shift = 0;
    while (2n * x[1] > U) { x = scaled(x,-1); ++shift; }
    let term = one, e = one;
    for (let n = 1; ; ++n) {
      term = overInt(mul(term,x),n);
      if (term[1] <= 2n) { e = [e[0], e[1] + 2n * term[1]]; break; }
      e = add(e,term);
    }
    while (shift-- > 0) e = mul(e,e);
    const inverse = div(one,e), c = scaled(add(e,inverse),-1), s = scaled(sub(e,inverse),-1);
    return [[max(U,c[0]),c[1]], [max(0n,s[0]),s[1]]];
  }
  function sinhc(x) {
    if (x[1] > U) return div(cs(x)[1], x);
    const square = mul(x,x);
    let term = one, sum = one;
    for (let n = 2; ; n += 2) {
      term = overInt(mul(term, square), n * (n+1));
      if (term[1] <= 2n) return [sum[0], sum[1] + 2n * term[1]];
      sum = add(sum, term);
    }
  }
  function dot(a,b) {
    return sub(add(mul(a[0],b[0]),mul(a[1],b[1])),mul(a[2],b[2]));
  }
  const linear = (a,p,b,q) => p.map((v,i) => add(mul(a,v),mul(b,q[i])));
  function interpolate(a,b,f) {
    if (!f[1]) return a;
    if (f[0] === U) return b;
    const c = I.neg(dot(a,b));
    c[0] = max(c[0],U);
    const length = log(add(c,root(mul(sub(c,one), add(c,one)))));
    const common = sinhc(length);
    const weight = t => div(mul(t,sinhc(mul(t,length))),common);
    return linear(weight(sub(one,f)),a,weight(f),b);
  }
  return {...I, ratio, rootRatio, root, curvatureRatio, distance, cs,
    dot, linear, interpolate};
}
// Dimensionless parameter lambda = sqrt(K(t)/K0). At lambda=1 the
// material points are exactly the input disk points, not a resampling.
function proofMotion(plan, I) {
  const {mode, original, parent, center, extra, curvature, toCurvature} = plan;
  const {one, zero, unit:U, ratio, rootRatio, root, mul, div, neg, add, sub,
    min, max, maxAbs, input, exact, dot, linear, cs, scaled} = I;
  const k0 = I.curvatureRatio(curvature);
  const target = I.curvatureRatio(toCurvature, curvature);
  const change = sub(target,one);
  const parameter = t => t === 0 ? one : t === 1 ? target : add(one,mul(input(t),change));
  const toLift = p => diskMath.homogeneous(p,true);
  const old = original.map(toLift), n = old.length;
  function normalize(a) {
    if (a[3] <= 0n) throw proofRetry;
    return a.slice(0,3).map(x=>ratio(x,a[3]));
  }
  const initial = old.map(normalize), pole = toLift(center), anchor = normalize(pole);
  function data(a,b) {
    const c = a[2]*b[2] - a[0]*b[0] - a[1]*b[1], h = a[3]*b[3];
    const w = c*c - h*h;
    return {c,w,d:I.distance({num:w,den:h*h})};
  }
  // Orthonormal tangent at the start, its parallel translate to the
  // end, and the shared left normal of the oriented supporting plane.
  function edge(a,b) {
    const {c,w,d} = data(a,b);
    if (!w) return null;
    const quotient = (x,den=w) => x < 0n ? neg(rootRatio(x*x,den)) : rootRatio(x*x,den);
    const ia = a[3]**2n, ib = b[3]**2n;
    const v = [0,1,2].map(i=>quotient(ia*b[i]-c*a[i],ia*w));
    const e = [0,1,2].map(i=>quotient(c*b[i]-ib*a[i],ib*w));
    const normal = [quotient(a[1]*b[2]-a[2]*b[1]), quotient(a[2]*b[0]-a[0]*b[2]),
      quotient(a[1]*b[0]-a[0]*b[1])];
    return {v,e,normal,d};
  }
  const arms = [], end = [];
  if (mode === 'radial' || mode === 'tree') {
    for (let i = 0; i < n; ++i) {
      const j = parent[i];
      if (mode === 'tree' && j < 0) continue;
      const axis = arms[i] = edge(j < 0 ? pole : old[j],old[i]);
      const prior = j >= 0 ? end[j] : null;
      end[i] = axis || prior;
      if (axis && prior) axis.relative = [dot(prior.e,axis.v), dot(prior.normal,axis.v)];
    }
  }
  function rotate([c,s],[x,y]) {
    return [sub(mul(c,x),mul(s,y)), add(mul(s,x),mul(c,y))];
  }
  function angle([ca,sa],[cb,sb],[cc]) {
    // SSS, opposite the third argument. True angle belongs to (0,pi).
    const z = div(sub(mul(ca,cb),cc),mul(sa,sb));
    const c = [max(z[0],-U),min(z[1],U)];
    if (c[0] > c[1]) throw proofRetry;
    return [c,root(mul(sub(one,c),add(one,c)))];
  }
  let first, sign;
  const radii = [], sides = [];
  function fanFrame(u, check = false) {
    const basis = [one,zero], dirs = [basis,basis];
    const r = radii.map(d=>cs(mul(u,d)));
    const sums = check ? Array(n).fill(basis) : null;
    function append(i, a) {
      sums[i] = rotate(sums[i],a);
      // An increment is < pi. A positive sine at every partial sum
      // proves induction in (0,pi), without computing pi or atan.
      if (sums[i][1][0] <= 0n) throw proofRetry;
    }
    for (let i = 2; i < n; ++i) {
      const a = r[i-1], b = r[i], c = cs(mul(u,sides[i]));
      const turn = angle(a,b,c);
      dirs.push(rotate(dirs[i-1],turn));
      if (check) {
        append(0,turn);
        append(i-1,angle(a,c,b));
        append(i,angle(b,c,a));
      }
    }
    return {dirs,r};
  }
  if (mode === 'fan') {
    first = edge(old[0],old[1]);
    sign = diskMath.orientationOfLifts(old[0],old[1],old[2]);
    if (!first || !sign) throw proofRetry;
    for (let i = 1; i < n; i++) {
      radii[i] = data(old[0],old[i]).d;
      if (i >= 2) sides[i] = data(old[i-1],old[i]).d;
    }
    fanFrame(toCurvature > curvature ? target : one,true);
  }
  function proxy(p) {
    // Rational point in the disk close to the enclosed true lift.
    const [a,b,t] = p.map(v=>v[0]+v[1]), j = t + 2n*U;
    const w = j*j - a*a - b*b;
    if (j <= 0n || w <= 0n) throw proofRetry;
    const h = [2n*a*j, 2n*b*j, j*j+a*a+b*b];
    // d <= 2 sinh(d/2) <= |dx| + |dy| on the unit hyperboloid.
    const error = maxAbs(sub(p[0],ratio(h[0],w))) + maxAbs(sub(p[1],ratio(h[1],w)));
    return {h,error};
  }
  const attachments = extra.map(({a,b,t})=>({a,b,f:input(t)}));
function sample(l,t,r) {
    const u = parameter(t);
    if (u[0] <= 0n) throw proofRetry;
    const h = maxAbs(mul(change,input((r-l)*0.5)));
    const atOriginal = t === 0 || toCurvature === curvature || mode === 'scaled';
    const points = initial.slice(), displacement = Array(n).fill(0n);
    const fixed = Array(n).fill(true);
    if (!atOriginal && mode === 'fan') {
      const middle = fanFrame(u);
      const extremes = h ? [fanFrame(parameter(l)), fanFrame(parameter(r))] : [];
      for (let i = 1; i < n; ++i) {
        const [c,s] = middle.dirs[i], [ch,sh] = middle.r[i];
        const axis = linear(c,first.v,sign < 0 ? neg(s) : s,first.normal);
        points[i] = linear(ch,anchor,sh,axis);
        fixed[i] = false;
        // At a common radius, hyperbolic chord <= sinh(rho) times
        // the Euclidean chord of unit directions. The cumulative fan
        // angle is monotone and in [0,pi), so an endpoint is extremal.
        let chord = 0n;
        for (const extreme of extremes) {
          const [x,y] = extreme.dirs[i];
          const cosine = add(mul(c,x),mul(s,y));
          chord = max(chord,root(scaled(sub(one,cosine),1))[1]);
        }
        displacement[i] = mul(exact(h),radii[i])[1] + mul(sh,exact(chord))[1];
      }
    } else if (!atOriginal && (mode === 'radial' || mode === 'tree')) {
      const frames = [];
      for (let i = 0; i < n; ++i) {
        const j = parent[i], axis = arms[i], previous = frames[j];
        if (!axis) {
          if (j >= 0) {
            points[i] = points[j]; frames[i] = previous;
            fixed[i] = fixed[j]; displacement[i] = displacement[j];
          }
          continue;
        }
        fixed[i] = false;
        const start = j < 0 ? anchor : points[j];
        let {v,normal} = axis;
        if (axis.relative) {
          const [c,s] = axis.relative;
          v = linear(c,previous.e,s,previous.normal);
          normal = linear(neg(s),previous.e,c,previous.normal);
        }
        const [ch,sh] = cs(mul(u,axis.d));
        const p = points[i] = linear(ch,start,sh,v);
        const e = linear(sh,start,ch,v);
        frames[i] = {e,normal,d:axis.d,previous};
        if (!h) continue;
        // Telescope the boosts from root to leaf, moving a common
        // prefix while all suffixes are still at the midpoint scale.
        // Each axial translation of length a moves p by <= a cosh(rho).
        let speed = axis.d[1];
        for (let item = previous; item; item = item.previous) {
          const y = maxAbs(dot(p,item.normal));
          const coshRho = root(add(one,mul(exact(y),exact(y))));
          speed += mul(item.d,coshRho)[1];
        }
        displacement[i] = mul(exact(h),exact(speed))[1];
      }
    }
    for (const {a,b,f} of attachments) {
      points.push(I.interpolate(points[a],points[b],f));
      const err = add(mul(sub(one,f),exact(displacement[a])),mul(f,exact(displacement[b])));
      displacement.push(err[1]);
    }
    const vertices = points.map((p,i) => fixed[i] ? {h:old[i], error:0n} : proxy(p));
    const kMid = mul(k0,u), kUpper = mul(k0,add(u,exact(h)));
    return {vertices, displacement, kMid, kUpper};
  }
  return {k0,sample};
}
// Finite budgets or a failure to prove a strict inequality may only give
// 'inconclusive'. An enlarged threshold is NEVER a collision witness.
function proveClearance(plan, separation, path, walls, radius, options) {
  const {bits = 160, margin = 0, maxIntervals = 1024, maxDepth = 32, scaleRadius = false} = options;
  if (!Number.isSafeInteger(bits) || bits < 64 || bits > 2048) {
    throw new RangeError('bits must be an integer in [64,2048]');
  }
  let evaluations = 0, comparisons = 0, current = [0,1];
  const result = (status, fields) => ({status,bits,evaluations,comparisons,...fields});
  const unknown = (reason,interval=current) => result('inconclusive',{reason,interval});
  if (!walls.length) return result('clear',{minimumMargin:Infinity});
  try {
    const I = proofArithmetic(bits);
    const {input,exact,add,mul,div,distance,outward,max} = I;
    const {k0,sample} = proofMotion(plan,I);
    const R = add(input(radius),input(margin));
    const maxPair = (q,a,b,c,d) => max(q[a],q[b]) + max(q[c],q[d]);
    let minimum = Infinity;
    function evaluate(l,t,r) {
      current = [l,r];
      ++evaluations;
      const {vertices,displacement,kMid,kUpper} = sample(l,t,r);
      const threshold = mul(scaleRadius ? k0 : kMid,R);
      const worst = mul(scaleRadius ? k0 : kUpper,R);
      const errors = vertices.map(p=>p.error);
      let bound = Infinity, uncertain = false;
      for (let j = 0; j < Math.max(1,path.length-1); ++j) {
        const a = path[j], b = path[Math.min(j+1,path.length-1)];
        for (let i = 0; i < walls.length; ++i) {
          const [c,d] = walls[i];
          ++comparisons;
          const D = distance(separation([vertices[a].h,vertices[b].h,vertices[c].h,vertices[d].h]));
          const error = maxPair(errors,a,b,c,d);
          if (D[1] + error < threshold[0]) {
            const distanceUpper = outward(div(exact(D[1]+error),kMid)[1],true);
            const requiredLower = outward((scaleRadius ? div(threshold,kMid) : R)[0],false);
            if (distanceUpper < requiredLower) return {witness:{
              t, pathIndex:j, wallIndex:i, distanceUpper, requiredLower
            }};
          }
          if (D[0] - error <= threshold[1]) uncertain = true;
          const lower = D[0] - error - maxPair(displacement,a,b,c,d) - worst[1];
          if (lower <= 0n) { bound = 0; continue; }
          const physical = outward(div(exact(lower),kUpper)[0],false);
          if (!physical) uncertain = true;
          bound = Math.min(bound, physical);
        }
      }
      return {bound,uncertain};
    }
    const constant = plan.mode === 'scaled' || plan.curvature === plan.toCurvature;
    if (constant) {
      // With a fixed chart, the worst physical slack is at the larger
      // k whenever the entire route has positive slack.
      const t = plan.toCurvature < plan.curvature ? 1 : 0;
      const check = evaluate(t,t,t);
      if (check.witness) return result('blocked',{witness:check.witness});
      if (check.bound > 0) return result('clear',{minimumMargin:check.bound});
      if (scaleRadius && plan.curvature !== plan.toCurvature) {
        // The sign is invariant but the two outward binary64 endpoints
        // may coincide at one end of the morph and separate at the other.
        const other = evaluate(1-t,1-t,1-t);
        if (other.witness) return result('blocked',{witness:other.witness});
      }
      return unknown('precision',[0,1]);
    }
    for (const t of [0,1]) {
      const check = evaluate(t,t,t);
      if (check.witness) return result('blocked',{witness:check.witness});
    }
    let unresolved;
    const queue = [[0,1,0]];
    for (let i = 0; i < queue.length; ++i) {
      const [l,r,depth] = queue[i];
      if (i >= maxIntervals) { unresolved ??= ['budget',[l,r]]; break; }
      const t = (l+r)*0.5, check = evaluate(l,t,r);
      if (check.witness) return result('blocked',{witness:check.witness});
      if (check.bound > 0) minimum = Math.min(minimum,check.bound);
      else if (depth >= maxDepth) unresolved ??= [check.uncertain ? 'precision' : 'depth',[l,r]];
      else queue.push([l,t,depth+1],[t,r,depth+1]);
    }
    return unresolved ? unknown(...unresolved) : result('clear',{minimumMargin:minimum});
  } catch (e) {
    if (e === proofRetry) return unknown('precision');
    throw e;
  }
}

// ---- src/deformation.js ----
// Static distance bounds for two *segments*, then continuous bounds over k.
// In H^2 even two disjoint supporting lines can have an interior minimizing
// pair. Checking just the four endpoints misses these common perpendiculars.
function createDeformation(g, internals) {
  const {positive, finite, positionRoundoff, unit} = diskMath;
  const {k} = g;
  const eps = Number.EPSILON;
  function segmentClearance(a, b, c, d, options = {}) {
    const length = g.distance(a, b);
    const reference = Math.max(length, g.distance(c, d), g.distance(a, c), g.distance(b, d));
    const slack = 128 * (eps * reference + Math.max(...[a,b,c,d].map(p => positionRoundoff(p, k))));
    const {tolerance = slack} = options;
    positive(tolerance, 'tolerance', true);
    const theta = length === 0 ? 0 : g.bearing(a, b);
    let best, evaluations = 0;
    function sample(t) {
      const point = g.interpolate(a, b, t), nearest = g.closestOnSegment(point, c, d);
      const v = unit(g.transportAngle(a, point, theta));
      const slope = nearest.normal.x * v.x + nearest.normal.y * v.y;
      const current = {point, t, s: t * length, nearest, slope, f: nearest.distance};
      if (!best || current.f < best.f) best = current;
      evaluations++;
      return current;
    }
    // Convex f(s)=distance(path(s),wall). Any two supporting lines with
    // opposite slopes give a global lower bound at their intersection.
    let left = sample(0), right = length === 0 ? left : sample(1), lower = 0;
    if (length === 0 || left.slope >= 0 || right.slope <= 0) {
      lower = best.f;
    } else {
      for (let i = 0; i < 60; i++) {
        const d = right.slope - left.slope;
        const gap = right.s - left.s;
        const x = (left.f - right.f + gap * right.slope) / d;
        const bound = left.f + x * left.slope;
        lower = Math.max(lower, Math.min(best.f, bound));
        if (i > 0 && best.f - lower <= Math.max(slack, tolerance)) break;
        const mid = left.t + (right.t - left.t) / 2;
        if (mid === left.t || mid === right.t) break;
        const q = sample(mid);
        if (q.slope === 0 || q.f === 0) { lower = q.f; break; }
        if (q.slope < 0) left = q; else right = q;
      }
    }
    return {distance: best.f, lower: Math.max(0, Math.min(lower, best.f) - slack),
      upper: best.f + slack, roundoffAllowance: slack, evaluations,
      point: best.point, wallPoint: best.nearest.point, t: best.t, u: best.nearest.t};
  }
  // A triangulated convex disk with no interior vertices can preserve every
  // edge and fan diagonal. Each SSS corner decreases as k increases. At the
  // weakest curvature the sums of the incident angles must still fit in pi.
  function makeFan(points, target, speed) {
    const n = points.length, pole = points[0];
    if (n < 3) throw new RangeError('fan needs a convex polygon with at least three vertices');
    const weakest = target.k < k ? target : g, max = Math.max(k, target.k);
    const rays = points.map(p => g.distance(pole, p)), sides = [0, rays[1]];
    const h0 = g.bearing(pole, points[1]), corners = Array(n).fill(0);
    const error = [0, 128 * eps], sign = g.orientation(pole, points[1], points[2]);
    let rate = 0, safety = 128 * eps;
    if (!sign) throw new RangeError('fan has a degenerate triangle');
    function checkOrientation(q) {
      // Actual binary64 vertices may coalesce or turn inside out even if the
      // ideal angle sums are valid. Check the rounded output independently.
      const lifts = q.map(p => diskMath.homogeneous(p));
      const correct = (i, j, l) => diskMath.orientationOfLifts(lifts[i], lifts[j], lifts[l]) === sign;
      for (let i = 0; i < n; i++) {
        if (!correct(i, (i + 1) % n, (i + 2) % n) ||
            (i >= 2 && (!correct(0, 1, i) || !correct(0, i - 1, i)))) {
          throw new RangeError('fan is not strictly convex in this chart. Check orientation or recenter');
        }
      }
    }
    checkOrientation(points);
    for (let i = 2; i < n; i++) {
      const a = rays[i - 1], b = rays[i], c = sides[i] = g.distance(points[i - 1], points[i]);
      const turn = g.signedAngle(points[i - 1], pole, points[i]);
      if (turn * sign <= 0 || Math.abs(turn) === Math.PI) {
        throw new RangeError('fan requires consistent orientation about the first vertex');
      }
      const {A, B, C} = weakest.triangleSSS(a, b, c);
      corners[0] += C;
      corners[i - 1] += B;
      corners[i] += A;
      // |C'(k)| <= (a+b-c)tan(C/2), by differentiating the half-angle law.
      const slack = diskMath.compensated([a, b, -c]), L = Math.max(a, b, c);
      const shortest = diskMath.compensated([a, b, c, -L, -L]);
      const loss = 256 * eps * (1 + max * L + L / shortest);
      safety += loss * (1 + Math.tan(Math.max(A, B, C) / 2));
      error[i] = error[i - 1] + loss * (1 + Math.tan(C / 2));
      rate += slack * Math.tan(C / 2) * Math.min(1, 2 * max * Math.max(a, b) / 3);
      speed[i] = Math.hypot(b, Math.sinh(max * b) * rate);
      if (!Number.isFinite(speed[i])) throw new RangeError('fan speed overflows. Split into local charts');
    }
    const minTurn = Math.PI - corners.reduce((a, b) => Math.max(a, b), 0);
    if (!(minTurn > safety)) {
      throw new RangeError('fan loses convexity or has unresolved corners at weakest curvature');
    }
    const convexity = Object.freeze({k: weakest.k, angles: Object.freeze(corners), minTurn, allowance: safety});
    function sample(model) {
      const q = [{...pole}], deltas = [0], errors = [0];
      let h = h0;
      for (let i = 1; i < n; i++) {
        if (i > 1) h += sign * model.triangleSSS(rays[i - 1], rays[i], sides[i]).C;
        const next = q[i] = model.move(pole, h, rays[i]);
        const old = points[i], length = model.k * rays[i];
        deltas[i] = g.wrapAngle(h - g.bearing(pole, old) +
          g.transportDelta(pole, next) - g.transportDelta(pole, old));
        const residual = Math.max(Math.abs(model.distance(pole, next) - rays[i]),
          Math.abs(model.distance(q[i - 1], next) - sides[i]));
        errors[i] = 64 * positionRoundoff(next, 1) + 128 * eps * length +
          Math.sinh(length) * error[i] + model.k * residual;
      }
      checkOrientation(q);
      return {q, deltas, errors};
    }
    return {convexity, sample};
  }
  function curvaturePlan({vertices, toCurvature, mode = 'radial', anchor = g.origin,
                          parents, attachments = []}) {
    if (!Array.isArray(vertices) || !vertices.length) throw new TypeError('expected nonempty vertices');
    if (!['radial', 'scaled', 'tree', 'fan'].includes(mode)) throw new RangeError('unknown curvature mode');
    if (!Array.isArray(attachments)) throw new TypeError('attachments must be an array');
    const targetK = Math.sqrt(positive(-finite(toCurvature, 'toCurvature'), '-toCurvature'));
    const maxK = Math.max(k, targetK);
    const original = vertices.map(p => {
      g.assertPoint(p); return Object.freeze({x: p.x, y: p.y});
    });
    g.assertPoint(anchor);
    const center = mode === 'fan' ? original[0] : {x: anchor.x, y: anchor.y}, n = original.length;
    if (mode === 'tree' && (!Array.isArray(parents) || parents.length !== n)) {
      throw new TypeError('tree mode needs a parent index for every vertex');
    }
    const parent = [], length = [], heading = [], shift = [], speed = [], aux = [];
    for (let i = 0; i < n; i++) {
      const j = mode === 'tree' ? parents[i] : -1;
      if (!Number.isInteger(j) || j < -1 || j >= i) throw new RangeError('a parent is -1 or an earlier index');
      parent[i] = j;
      const fixed = mode === 'scaled' || (mode === 'tree' && j === -1);
      const p = fixed ? original[i] : j === -1 ? center : original[j];
      const d = length[i] = g.distance(p, original[i]);
      heading[i] = d === 0 ? 0 : g.bearing(p, original[i]);
      shift[i] = g.transportDelta(p, original[i]);
      // Upper bound on speed in the common unit-curvature disk per unit k.
      // Each edge contributes its length times cosh(maxK * suffix length).
      if (j === -1) {
        speed[i] = d;
        aux[i] = 0;
      } else {
        const c = Math.cosh(maxK * d), s = Math.sinh(maxK * d);
        speed[i] = d + c * speed[j] + s * aux[j];
        aux[i] = s * speed[j] + c * aux[j];
      }
      if (!Number.isFinite(speed[i])) throw new RangeError('tree speed bound overflows. Split into local charts');
    }
    const fan = mode === 'fan' ? makeFan(original, g.create({curvature: toCurvature}), speed) : null;
    // Geodesic fractions can mark door jambs or route points. Busemann
    // convexity bounds their speed by the same combination of endpoint speeds.
    const extra = attachments.map(({a, b, t}) => {
      index(a); index(b); finite(t, 'attachment fraction');
      if (t < 0 || t > 1) throw new RangeError('attachment fraction outside [0,1]');
      const p = g.interpolate(original[a], original[b], t);
      original.push(p);
      speed.push((1 - t) * speed[a] + t * speed[b]);
      return {a, b, t, shift: g.transportDelta(original[a], p)};
    });
    function at(t) {
      finite(t, 'fraction');
      if (t < 0 || t > 1) throw new RangeError('fraction outside [0,1]');
      const u = t === 0 ? k : t === 1 ? targetK : (1 - t) * k + t * targetK;
      const curvature = t === 0 ? g.curvature : t === 1 ? toCurvature : -(u * u);
      const data = u === k || !fan ? null : fan.sample(g.create({curvature}));
      const points = data?.q ?? [], headingDeltas = data?.deltas ?? [], error = data?.errors ?? [];
      for (let i = points.length; i < n; i++) {
        const j = parent[i];
        if (u === k || mode === 'scaled' || (mode === 'tree' && j === -1)) {
          points.push({...original[i]});
          headingDeltas.push(0);
          error.push(0);
          continue;
        }
        const p = j === -1 ? center : points[j], h = j === -1 ? 0 : headingDeltas[j];
        let q, angle, allowance;
        if (j === -1 || speed[j] === 0) {
          // Re-shooting from a remote anchor amplifies angular errors by
          // O(exp(k*d)). Move only the *difference* from the old
          // endpoint, or interpolate two known lifts for long contractions.
          const start = original[i], delta = length[i] * (k - u);
          if (delta > 0.25) {
            q = g.interpolate(p, start, u / k);
            allowance = 128 * eps * (k * length[i] + u * length[i]);
          } else {
            const v = g.log(start, p), r = (k - u) / k;
            q = g.exp(start, {x: v.x * r, y: v.y * r});
            allowance = 128 * eps * (Math.abs(delta) + Math.sinh(Math.abs(delta)));
          }
          angle = g.transportDelta(start, q);
        } else {
          const scaled = length[i] * u;
          q = g.move(p, heading[i] + h, scaled / k);
          angle = g.wrapAngle(h + g.transportDelta(p, q) - shift[i]);
          // First-order frame error grows like a transverse Jacobi field.
          // Include heading rounding even if the parent is near the origin.
          allowance = Math.exp(scaled) * error[j] +
            256 * eps * (scaled + Math.sinh(scaled) + k * length[i]);
        }
        points.push(q);
        headingDeltas.push(angle);
        error.push(allowance + 64 * positionRoundoff(q, 1));
      }
      for (const {a, b, t: f, shift: prior} of extra) {
        const p = g.interpolate(points[a], points[b], f);
        points.push(p);
        headingDeltas.push(g.wrapAngle(headingDeltas[a] + g.transportDelta(points[a], p) - prior));
        error.push((1 - f) * error[a] + f * error[b] + 64 * positionRoundoff(p, 1) +
          128 * eps * k * g.distance(points[a], points[b]));
      }
      return {k: u, curvature, points, headingDeltas, positionAllowances: error};
    }
    function index(i) {
      if (!Number.isInteger(i) || i < 0 || i >= original.length) throw new RangeError('invalid vertex index');
      return i;
    }
    function clearanceInputs(path, walls, radius, options) {
      if (!Array.isArray(path) || path.length < 1 || !Array.isArray(walls)) {
        throw new TypeError('path is a nonempty index array, walls are index pairs');
      }
      const route = Array.from(path,index);
      const edges = Array.from(walls,pair => {
        if (!Array.isArray(pair) || pair.length !== 2) throw new TypeError('walls are [a,b] index pairs');
        return [index(pair[0]), index(pair[1])];
      });
      positive(radius, 'radius', true);
      const {margin = 0, maxIntervals = 1024, maxDepth = 32, scaleRadius = false} = options;
      positive(margin, 'margin', true);
      if (!Number.isSafeInteger(maxIntervals) || maxIntervals < 1 ||
          !Number.isSafeInteger(maxDepth) || maxDepth < 0 || maxDepth > 52 ||
          typeof scaleRadius !== 'boolean') throw new RangeError('invalid clearance options');
      const required = finite(radius + margin, 'required clearance');
      return {route, edges, required, margin, maxIntervals, maxDepth, scaleRadius};
    }
    function provePath(path, walls, radius, options = {}) {
      const {route,edges,margin,maxIntervals,maxDepth,scaleRadius} =
        clearanceInputs(path,walls,radius,options);
      const definition = {mode, curvature:g.curvature, toCurvature, center, parent,
        original:original.slice(0,n), extra};
      return proveClearance(definition,internals.separationInt,route,edges,radius,
        {bits:options.bits,margin,maxIntervals,maxDepth,scaleRadius});
    }
    function certifyPath(inputPath, walls, radius, options = {}) {
      const {route:path,edges,required,maxIntervals,maxDepth,scaleRadius} =
        clearanceInputs(inputPath,walls,radius,options);
      let evaluations = 0, comparisons = 0, minimumBound = Infinity, unresolved = null;
      function sample(t, halfWidth) {
        const {points, k: u, curvature, positionAllowances: errors} = at(t);
        evaluations++;
        let bound = Infinity;
        const threshold = (scaleRadius ? k : u) * required;
        for (let j = 0; j < Math.max(1, path.length - 1); j++) {
          const a = path[j], b = path[Math.min(j + 1, path.length - 1)];
          for (let i = 0; i < edges.length; i++) {
            const [c, d] = edges[i];
            const q = segmentClearance(points[a], points[b], points[c], points[d]);
            comparisons++;
            const allowance = Math.max(errors[a], errors[b]) + Math.max(errors[c], errors[d]);
            if (q.upper * k + allowance < threshold) {
              return {witness: {t, curvature, pathIndex: j, wallIndex: i,
                point: q.point, wallPoint: q.wallPoint, pathFraction: q.t, wallFraction: q.u,
                distance: q.distance * k / u, required: threshold / u}};
            }
            const v = Math.max(speed[a], speed[b]) + Math.max(speed[c], speed[d])
              + (scaleRadius ? 0 : required);
            bound = Math.min(bound, q.lower * k - threshold - v * halfWidth - allowance);
          }
        }
        return {bound};
      }
      function blocked(witness) { return {status: 'blocked', evaluations, comparisons, witness}; }
      if (mode === 'scaled' || k === targetK) {
        const check = sample(targetK > k ? 1 : 0, 0);
        if (check.witness) return blocked(check.witness);
        return check.bound > 0 ?
          {status: 'clear', evaluations, comparisons, minimumMargin: check.bound / maxK} :
          {status: 'inconclusive', evaluations, comparisons, interval: [0, 1]};
      }
      // Check endpoint violations first. maxIntervals counts midpoints only.
      for (const t of [0, 1]) {
        const check = sample(t, 0);
        if (check.witness) return blocked(check.witness);
        minimumBound = Math.min(minimumBound, check.bound);
        if (!(check.bound > 0)) unresolved ??= [t, t];
      }
      const queue = [[0, 1, 0]];
      for (let i = 0; i < queue.length; i++) {
        const [l, r, depth] = queue[i];
        if (i >= maxIntervals) { unresolved ??= [l, r]; break; }
        const m = (l + r) / 2, check = sample(m, Math.abs(k - targetK) * (r - l) / 2);
        if (check.witness) return blocked(check.witness);
        if (check.bound > 0) {
          minimumBound = Math.min(minimumBound, check.bound);
        } else if (depth === maxDepth) {
          unresolved ??= [l, r];
        } else {
          queue.push([l, m, depth + 1], [m, r, depth + 1]);
        }
      }
      if (unresolved) return {status: 'inconclusive', evaluations, comparisons, interval: unresolved};
      return {status: 'clear', evaluations, comparisons, minimumMargin: minimumBound / maxK};
    }
    return Object.freeze({mode, toCurvature, speedBounds: Object.freeze(speed),
      convexity: fan?.convexity ?? null, at, certifyPath, provePath});
  }
  return {segmentClearance, curvaturePlan};
}

// ---- src/tilted.js ----
// An unknown vertical direction in H^2 x R. Three transported probes in
// the hinge plane measure the quadratic form (Hol-I)^T (Hol-I).
function createTilted(g,internals) {
  const {positive} = diskMath;
  const {validate} = triangleMath;
  const epsilon = Number.EPSILON;
  const length = p => Math.hypot(p.x,p.y,p.z);
  const divide = (p,d) => ({x:p.x/d,y:p.y/d,z:p.z/d});
  const dot = (p,q) => p.x*q.x+p.y*q.y+p.z*q.z;
  const cross = (p,q) => ({x:p.y*q.z-p.z*q.y,y:p.z*q.x-p.x*q.z,z:p.x*q.y-p.y*q.x});
  const plus = (p,q,s=1) => ({x:p.x+s*q.x,y:p.y+s*q.y,z:p.z+s*q.z});

  function tiltedFrame(o,A,B) {
    const product = g.product;
    const x = product.log(o,A), y = product.log(o,B);
    const a = positive(length(x),'length a'), b = positive(length(y),'length b');
    const u = divide(x,a), v = divide(y,b), n = cross(u,v), sine = length(n);
    if (sine <= 32*epsilon) throw new RangeError('unresolved spatial hinge');
    const C = Math.atan2(sine,dot(u,v));
    // A vertical plane is flat, even if its intrinsic angle is nonzero.
    const e = cross(divide(n,sine),u);
    // Accumulate the signed connection angle in a local chart. Computing
    // w - H(w) would throw away small rotations of non-axis-aligned probes.
    const d=g.orientation(o,A,B) ? Math.abs(g.holonomy([o,A,B]).rotation) : 0;
    return {a,b,C,u,e,d};
  }
  function probeAngle(w,d) {
    const h=Math.hypot(w.x,w.y);
    if (d<1e-8) return h*d/length(w);
    return 2*Math.atan2(h*Math.sin(d/2),Math.hypot(w.z,h*Math.cos(d/2)));
  }
  function measureTiltedHolonomy(o,A,B) {
    const {a,b,C,u,e,d}=tiltedFrame(o,A,B);
    const deflections=[u,e,divide(plus(u,e),Math.SQRT2)].map(w=>probeAngle(w,d));
    return {a,b,C,deflections};
  }
  function measureTiltedProbe(o,A,B,angle) {
    diskMath.finite(angle,'probe angle');
    const {u,e,d}=tiltedFrame(o,A,B), c=Math.cos(angle), s=Math.sin(angle);
    return probeAngle({x:c*u.x+s*e.x,y:c*u.y+s*e.y,z:c*u.z+s*e.z},d);
  }

  function triple(values,label) {
    if (!Array.isArray(values) || values.length!==3) throw new TypeError(label+' must contain three angles');
    return Array.from(values,x=>positive(x,label,true));
  }

  function angularChord(angle) {
    positive(angle,'deflection',true);
    if (angle>=Math.PI) throw new RangeError('deflection must be below pi');
    return angle<1e-8 ? angle : 2*Math.sin(angle/2);
  }
  function spectrum(deflections) {
    const chord = triple(deflections,'deflections').map(angularChord);
    const scale = Math.max(...chord);
    if (!scale) return null;
    const [A,D,W] = chord.map(t=>(t/scale)**2);
    const B = W-(A+D)/2, spread = Math.hypot(A-D,2*B);
    const l = (A+D+spread)/2, det = A*D-B*B;
    const angle=spread===0 ? 0 : Math.atan2(-2*B,D-A)/2;
    return {A,D,B,spread,l,det,scale,angle,signal:scale*Math.sqrt(l)};
  }
  function inferTiltedHolonomy(a,b,C,deflections) {
    validate(a,b,C);
    const measured=spectrum(deflections);
    if (!measured) return {status:'unidentifiable',reason:'zero'};
    const {A,D,B,spread,l,det,scale,signal}=measured;
    const unresolved = {status:'unidentifiable',reason:'resolution'};
    const tol = 128*epsilon*l*l;
    if (det < -tol) throw new RangeError('inconsistent probe Gram matrix');
    if (signal>2+128*epsilon) throw new RangeError('rotation chord exceeds two');
    if (det <= tol) return unresolved;
    let defect = signal<1e-8 ? signal : 2*Math.asin(Math.min(1,signal/2));
    const p = A*Math.cos(C)+B*Math.sin(C);
    const q = Math.sqrt(det)*Math.sin(C);
    const hC = Math.atan2(q,p), limit = Math.atan2(q,-p);
    const ha = a*Math.sqrt(A/l), hb = b*(Math.hypot(p,q)/Math.sqrt(A*l));
    const guard = 256*epsilon*(1+1/Math.sqrt(det));
    if (signal<1.999 && defect > limit+guard)
      throw new RangeError('defect exceeds the horizontal hinge limit');
    if (!ha || !hb || hC>=Math.PI || !q) return unresolved;
    // Near pi, recovering asin from the rounded largest chord can erase
    // the entire complement. In a second ill-conditioned regime it is
    // the tiny gap pi-C_h-D that gets erased. Resolve these on literal
    // inputs, before classifying them as either saturated or impossible.
    let fit;
    if (signal>1.999 || (limit-defect < 1e-5 && scale>1e-12)) {
      const info={};
      const box=solveTilted(a,b,C,deflections,[0,0,0],{bits:256},info);
      if (!box) throw new RangeError('incompatible tilted hinge');
      const [lo,hi]=box.k;
      if (!(lo>0) || !Number.isFinite(hi) || hi-lo>1e-10*lo || !info.defect) return unresolved;
      defect=info.defect;
      const k=lo+(hi-lo)/2;
      fit={status:'negative',k,curvature:diskMath.finite(-k*k,'curvature'),
        bracket:box.k,iterations:info.iterations};
    } else {
      if (limit-defect <= guard) return unresolved;
      fit = g.inferFromHolonomy(ha,hb,hC,defect);
    }
    if (!fit.curvature) return unresolved;
    const inclination = Math.atan2(Math.sqrt(spread/l),Math.sqrt(det)/l);
    return {...fit,defect,inclination,horizontal:{a:ha,b:hb,C:hC},
      gram:[A/l,B/l,D/l], condition:l*l/det, nearSaturation:limit-defect<1e-6};
  }
  // The weak direction is well defined even when bounded noise makes
  // the smaller eigenvalue negative. Never take its square root here.
  function planFourthProbe(deflections) {
    const measured=spectrum(deflections);
    if (!measured) return null;
    return {angle:measured.angle,indefinite:measured.det<0};
  }
  function inferAdaptiveHolonomy(a,b,C,deflections,fourth) {
    validate(a,b,C);
    const m=spectrum(deflections), weak=angularChord(fourth);
    if (!m) return {status:'unidentifiable',reason:'zero'};
    const unresolved={status:'unidentifiable',reason:'resolution'};
    const {signal,angle}=m;
    if (!weak || signal>=2 || weak>signal*(1+64*epsilon)) return unresolved;
    const rho=Math.min(1,weak/signal), low=rho*rho;
    if (!Number.isFinite(1/low)) return unresolved;
    const c=Math.cos(angle), s=Math.sin(angle);
    const cos=Math.cos(C), sin=Math.sin(C);
    const H=s*cos-c*sin, Q=c*cos+s*sin;
    const U=Math.hypot(s,rho*c), V=Math.hypot(H,rho*Q);
    const P=s*H+low*c*Q, Z=rho*sin;
    const ha=a*U, hb=b*V, hC=Math.atan2(Z,P);
    // Avoid a subtraction from pi when a projected hinge becomes a
    // nearly straight line. Keep the tanh product and its complement.
    const cs=Math.sqrt((2-signal)*(2+signal));
    const den=cs*Z+signal*P;
    const gap=P>0 ? Z*(Z/(U*V+P)) : U*V-P;
    const complement=(cs*Z-signal*gap)/den;
    const t=signal*(U*V)/den;
    if (!(ha>0 && hb>0 && Z>0 && den>0 && t>0 && complement>0) ||
        hC>=Math.PI || !Number.isFinite(t+complement)) return unresolved;
    const fit=internals.solveTanhProduct(ha,hb,t,complement);
    if (!fit.curvature) return unresolved;
    const defect=signal<1e-8 ? signal : 2*Math.atan2(signal,cs);
    return {...fit,defect,inclination:Math.acos(rho),horizontal:{a:ha,b:hb,C:hC},
      gram:[s*s+low*c*c,(low-1)*c*s,c*c+low*s*s],condition:1/low,
      nearSaturation:Math.atan2(Z,-P)-defect<1e-6};
  }

  // Certify *all* compatible k, allowing independent absolute angular
  // errors in the three readings. No linearisation and no libm decisions.
  function tiltedBounds(a,b,C,deflections,errors=[0,0,0],options={}) {
    return solveTilted(a,b,C,deflections,errors,options);
  }
  function solveTilted(a,b,C,deflections,errors,options,info) {
    validate(a,b,C);
    const delta = triple(deflections,'deflections'), eta = triple(errors,'errors');
    if (delta.some(x=>x>=Math.PI)) throw new RangeError('deflection must be below pi');
    if (!options || typeof options!=='object' || Array.isArray(options))
      throw new TypeError('expected options object');
    const {bits=192,probe} = options;
    if (!Number.isInteger(bits) || bits<64 || bits>2048)
      throw new RangeError('bits must be an integer in [64,2048]');
    if (probe!==undefined) {
      if (!probe || typeof probe!=='object' || Array.isArray(probe))
        throw new TypeError('expected an extra probe');
      diskMath.finite(probe.angle,'probe angle');
      const d=positive(probe.deflection,'fourth angle',true);
      if (d>=Math.PI) throw new RangeError('deflection must be below pi');
      delta.push(d);
      eta.push(positive(probe.error===undefined ? 0 : probe.error,'fourth error',true));
    }
    const unknown = {k:[0,Infinity],curvature:[-Infinity,0],bits};
    if (delta.every((x,i)=>x<=eta[i])) return unknown; // vertical plane
    const I = proofArithmetic(bits);
    const {one, unit:U, add, sub, scaled, min, max, exact, root, mul, div, outward} = I;
    const {radians,pi} = intervalTrig(I,bits,proofRetry);
    const square = x => {
      const y = mul(x,x);
      return [max(0n,y[0]),y[1]];
    };
    // At a possible pi crossing the true upper endpoint is 4. Clip only
    // after using directed interval operations on literal binary64 inputs.
    function reading(x,i) {
      const e = eta[i];
      if (e>=Math.PI) return [0n,4n*U];
      const [cx,sx]=radians(x,1), [ce,se]=radians(e,1);
      const t=mul(sx,ce), w=mul(cx,se);
      const lo = x<=e ? 0n : 4n*square(sub(t,w))[0];
      const hi = add(I.input(x),I.input(e))[1]>=pi[0] ? 4n*U :
        min(4n*U,4n*square(add(t,w))[1]);
      return [lo,hi];
    }
    // Normalize lengths by a power of two, to preserve the enclosure
    // even when k or k^2 is subnormal or overflows on final conversion.
    const wide = diskMath.dyadic(Math.max(a,b));
    const exponent = wide.n.toString(2).length-1-wide.d;
    const normalized = x => {
      const y=diskMath.dyadic(x);
      return scaled(exact(y.n),bits-y.d-exponent);
    };
    const aa=normalized(a), bb=normalized(b);
    function tanhHalf(x) {
      // e^-x <= 2^-bits for x >= bits, also for x far outside cs().
      if (x[0]>=BigInt(bits)*U) return [U-2n,U];
      const [c,s]=I.cs(x), e=div(one,add(c,s));
      return div(sub(one,e),add(one,e));
    }
    function endpoint(h,j,target,upper) {
      if (!target) return 0n;
      if (target>=U || !h || !j) return upper ? null : 0n;
      // Each update preserves one of two sufficient inequalities.
      // No monotonicity assumption on the rounding *errors* is needed.
      const reached = z => {
        if (info) ++info.iterations;
        const x = tanhHalf(mul(exact(z),exact(h)));
        const y = tanhHalf(mul(exact(z),exact(j)));
        return mul(x,y)[upper ? 0 : 1]>=target;
      };
      const cap = BigInt(bits+1)*U*U/min(h,j)+1n;
      let lo = 0n, hi = min(cap, max(2n,4n*I.isqrt(target*U*U*U/(h*j))));
      while (!reached(hi)) {
        if (hi===cap) return upper ? null : hi;
        lo=hi; hi=min(cap,2n*hi);
      }
      for (let n=0;n<84 && hi-lo>1n;++n) {
        const mid=(lo+hi)>>1n;
        if (reached(mid)) hi=mid;
        else lo=mid;
      }
      return upper ? hi : lo;
    }
    function range(length1,length2,t) {
      if (t[0]>=U || t[1]<=0n) return null;
      const lo = endpoint(length1[1],length2[1],max(0n,t[0]),false);
      const hi = endpoint(length1[0],length2[0],t[1],true);
      if (hi!==null && lo>hi) return null;
      const k = [outward(lo,false,exponent),hi===null ? Infinity : outward(hi,true,exponent)];
      const Klo = hi===null ? -Infinity : outward(-hi*hi,false,bits+2*exponent);
      return {k,curvature:[Klo,outward(-lo*lo,true,bits+2*exponent)||0],bits};
    }
    try {
      const [A,T,W,F]=delta.map(reading);
      const B=sub(W,scaled(add(A,T),-1));
      let det=sub(mul(A,T),square(B));
      const spread=root(add(square(sub(A,T)),scaled(square(B),2)));
      const l=scaled(add(add(A,T),spread),-1);
      if (F) {
        // Rotate M to (h,q), with q the specified fourth direction.
        // Intersection before taking the determinant is essential when
        // its tiny weak eigenvalue was lost in the first three boxes.
        const [c,s]=radians(probe.angle);
        const cc=square(c),ss=square(s),cs=mul(c,s),twice=scaled(mul(B,cs),1);
        const qq=add(add(mul(A,cc),mul(T,ss)),twice);
        const hh=sub(add(mul(A,ss),mul(T,cc)),twice);
        const hq=add(mul(sub(A,T),cs),mul(B,sub(ss,cc)));
        const weak=[max(F[0],qq[0]),min(F[1],qq[1])];
        if (weak[0]>weak[1] || !weak[1]) return null;
        const rotated=sub(mul(hh,weak),square(hq));
        det=[max(det[0],rotated[0]),min(det[1],rotated[1])];
        if (det[0]>det[1]) return null;
        l[0]=max(l[0],max(weak[0],hh[0]));
        if (l[0]>l[1]) return null;
      }
      if (det[1]<=0n || l[0]>=4n*U) return null;
      // Every compatible Gram matrix has lambda >= every reading.
      l[0]=max(l[0],max(W[0],max(A[0],T[0])));
      const s=scaled(root(l),-1);
      const coarse = () => range(aa,bb,[s[0],U]); // t >= s and h_i <= 1
      if (det[0]<=0n || l[0]<=0n || A[0]<=0n) return coarse();
      const c=root(sub(one,scaled(l,-2)));
      if (info) {
        info.defect=2*Math.atan2(outward(s[0],false),outward(c[0],false));
        info.iterations=0;
      }
      const [cos,sin]=radians(C);
      const P=add(mul(A,cos),mul(B,sin)), Q=mul(root(det),sin);
      const L=root(add(square(P),square(Q)));
      const den=add(mul(Q,c),mul(P,s));
      if (den[1]<=0n) return null;
      const num=mul(s,L);
      if (num[0]>=den[1]) return null;
      if (den[0]<=0n) return coarse();
      const t=div(num,den);
      t[0]=max(s[0],t[0]);
      const h=root(div(A,l)), j=div(L,root(mul(A,l)));
      h[1]=min(h[1],U); j[1]=min(j[1],U);
      if (h[1]<h[0] || j[1]<j[0]) return null;
      return range(mul(aa,h),mul(bb,j),t);
    } catch (err) {
      if (err!==proofRetry) throw err;
      return unknown;
    }
  }

  return {measureTiltedHolonomy,measureTiltedProbe,inferTiltedHolonomy,planFourthProbe,
    inferAdaptiveHolonomy,tiltedBounds};
}

// ---- src/budgets.js ----
// Absolute *unwrapped* holonomy of n geodesic edges. Repetitions and
// intersections count exactly as travelled. See the two extremal proofs
// and the limitations on simultaneous constraints in mechanisms, C.5.
function polygonAngleGap(q,D) {
  const gap=q*Math.PI-D;
  // Keep the documented Math.PI multiples as open domain boundaries.
  // Just inside the boundary use the true angular residual. Here D>1,
  // so all of its significant bits fit on this 128-bit fractional grid.
  if (!(gap>0 && gap<1e-5*q)) return gap;
  const y=diskMath.dyadic(D);
  const piFloor=0x3243f6a8885a308d313198a2e03707344n;
  return Number(BigInt(q)*piFloor-(y.n<<BigInt(128-y.d)))*2**-128;
}
function regularHolonomyRadius(k,n,D,p) {
  const a=Math.PI*(p/n), h=D/(2*n);
  const gap=polygonAngleGap(n-2*p,D)/(2*n);
  if (!(gap>0)) throw new RangeError('holonomy reaches the ideal limit');
  const top=h<1e-8 ? Math.sqrt(D)/Math.sqrt(2*n) : Math.sqrt(Math.sin(h));
  const bottom=Math.sqrt(2*Math.sin(a)*Math.sin(gap));
  return (2/k)*Math.asinh(top/bottom);
}
function createBudgets(g) {
  const {finite, positive, PI} = diskMath;
  const {k} = g;
  function order(n) {
    if (!Number.isSafeInteger(n) || n<3) throw new RangeError('need n >= 3 edges');
  }
  function target(n,D) {
    order(n);
    D=Math.abs(finite(D,'unwrapped rotation'));
    if (D>=(n-2)*PI) throw new RangeError('need |rotation| < (n-2) pi');
    return D;
  }
  function cycle(n,stride) {
    let repeats=n,r=stride;
    while(r) [repeats,r]=[r,repeats%r];
    return {stride,period:n/repeats,repeats};
  }
  function minPerimeterForHolonomy(n,rotation) {
    const D=target(n,rotation);
    if (!D) return 0;
    const x=PI/n, h=D/(2*n);
    const a=h<1e-8 ? Math.sqrt(D)/Math.sqrt(2*n) : Math.sqrt(Math.sin(h));
    const c=Math.sin(polygonAngleGap(n-2,D)/(2*n));
    const y=a*Math.sqrt(Math.sin(2*x+h))/c;
    return finite((2*n*Math.asinh(y))/k,'minimum perimeter');
  }
  function withLength(n,p,h) {
    const x=PI*(p/n);
    if (h>42) return (n-2*p)*PI;
    const z=Math.sinh(h), s=Math.sin(x), c=Math.cos(x);
    if (z<1e-140) return ((n*z)*c/s)*z;
    // Rationalize hypot(s,z)-s and take an atan2 of the angle difference.
    const d=z*(z/(Math.hypot(s,z)+s));
    return Math.min((n-2*p)*PI,2*n*Math.atan2(c*d,1+s*d));
  }
  function maxHolonomyForPerimeter(n,perimeter) {
    order(n); positive(perimeter,'perimeter',true);
    return withLength(n,1,k*perimeter/(2*n));
  }
  function minDiskForHolonomy(n,rotation) {
    const D=target(n,rotation);
    if (!D) return {radius:0,...cycle(n,1)};
    // Instead of rounding n/4-D/(4pi) at a half-integer, compare the
    // switch value directly. At a represented multiple of pi choose less.
    let p=Math.max(1, Math.round((n-D/PI)/4));
    while(p>1 && D>=(n-4*(p-1)-2)*PI) --p;
    while(D<(n-4*p-2)*PI) ++p;
    return {radius:finite(regularHolonomyRadius(k,n,D,p),'minimum radius'),...cycle(n,p)};
  }

  // For literal binary64 input, compare tanh^2(kR/2) cos(pi/n) to
  // cos((2p+1)pi/n). The left side and n are fixed; the right side
  // decreases. Every decision below uses an outward enclosure.
  function proveDiskStride(n,radius,options={}) {
    order(n); positive(radius,'radius',true);
    const {maxBits=512}=options;
    if (!Number.isInteger(maxBits) || maxBits<64 || maxBits>2048)
      throw new RangeError('maxBits must be an integer in [64,2048]');
    const top=Math.floor((n+1)/4);
    const certified=(p,bits)=>({status:'certified',bits,...cycle(n,p)});
    if (radius===0 || top===1) return certified(1,0);
    const r=diskMath.dyadic(radius), v=diskMath.dyadic(-g.curvature);
    const a=r.n*r.n*v.n, d=2*r.d+v.d;
    if ((a << BigInt(Math.max(-d,0))) >= (16384n << BigInt(Math.max(d,0)))) {
      // kR >= 128. The first switch needs 1-t <= 2 sin(x)sin(2x)/cos(x).
      // The RHS is >= 16/n^2. 4 exp(-128) < 2^-126 < 16/(2^53)^2.
      return certified(1,0);
    }
    for (let bits=Math.min(maxBits,96); ; bits=Math.min(2*bits,maxBits)) {
      try {
        const I=proofArithmetic(bits);
        const {pi,sinCos}=intervalTrig(I,bits,proofRetry);
        const {add,sub,mul,div,one,timesInt,overInt,scaled}=I;
        const x=I.root(scaled(I.exact(a),bits-d));
        const cosh=I.cs(x)[0], t=div(sub(cosh,one),add(cosh,one));
        const cosFrac=m=>{
          // All arguments of sinCos are at most pi/4 after folding.
          const N=BigInt(n);
          return 4n*m<=N ? sinCos(overInt(timesInt(pi,m),N))[0]
            : sinCos(overInt(timesInt(pi,N-2n*m),2n*N))[1];
        };
        const value=mul(t,cosFrac(1n));
        let lo=1,hi=top;
        while(lo<hi) {
          const p=lo+Math.floor((hi-lo)/2);
          const rhs=cosFrac(2n*BigInt(p)+1n);
          if (value[0]>rhs[1]) hi=p;
          else if (value[1]<rhs[0]) lo=p+1;
          else throw proofRetry;
        }
        return certified(lo,bits);
      } catch(err) {
        if (err!==proofRetry) throw err;
        if (bits===maxBits) return {status:'inconclusive',bits};
      }
    }
  }

  function maxHolonomyInDisk(n,radius) {
    order(n); positive(radius,'radius',true);
    if (!radius) return {defect:0,...cycle(n,1)};
    const x=k*radius, a=PI/n;
    // acos(t cos(a))/2, without subtracting two numbers close to one.
    const halfSine=Math.hypot(Math.sin(a/2),Math.sqrt(Math.cos(a)/2)/Math.cosh(x/2));
    const nearest=n*Math.asin(halfSine)/PI;
    let p=Math.min(Math.floor((n+1)/4),Math.max(1,Math.round(nearest)));
    if (Math.abs(Math.abs(nearest-Math.round(nearest))-.5)<32*Number.EPSILON*n) {
      const proof=proveDiskStride(n,radius);
      if (proof.status==='certified') p=proof.stride;
    }
    return {defect:withRadius(n,p,x),...cycle(n,p)};
  }
  function withRadius(n,p,x) {
    const angle=2*PI*(p/n);
    const limit=(n-2*p)*PI;
    return x>96 ? limit : x<1e-8 ? (n*x*Math.sin(angle)/2)*x :
      Math.min(limit,n*triangleMath.defect(x,x,angle));
  }
  // Largest sum of individual fan areas using only the horizontal
  // length and the radius. Strict concavity gives this Jensen bound.
  function fanCap(n,h,r) {
    if (!h || !r) return 0;
    if (h>46 && r>96) return n*PI;
    const peak=r>96 ? (r+Math.LN2)/2 : Math.asinh(Math.SQRT2*Math.sinh(r/2));
    const y=Math.min(h,peak);
    const t=Math.sqrt(Math.tanh((r-y)/2))*Math.sqrt(Math.tanh((r+y)/2));
    return y<1e-8 ? ((2*n)*y)*t : 4*n*Math.atan(Math.tanh(y/2)*t);
  }
  // A projected n-edge itinerary can use at most H horizontal length.
  // For regular itineraries, equal horizontal edges allow a sharper
  // length Hreg for nonzero vertical travel and an odd edge count.
  function holonomyEnvelope(n,perimeter,radius,verticalTravel=0) {
    order(n); positive(perimeter,'perimeter',true);
    positive(radius,'radius',true); positive(verticalTravel,'vertical travel',true);
    if (verticalTravel>perimeter) throw new RangeError('vertical travel exceeds length');
    const v=perimeter ? verticalTravel/perimeter : 0;
    const horizontal=v===0 ? perimeter : perimeter*Math.sqrt(Math.min(1,
      (perimeter-verticalTravel)/perimeter*(1+v)));
    const j=(n%2)/n;
    const H=(!j || !v) ? horizontal : horizontal*
      Math.sqrt(2/(1+j*j+Math.hypot(1-j*j,2*j*v)));
    const h=k*H/(2*n), r=k*radius, full=k*horizontal/(2*n);
    const disk=maxHolonomyInDisk(n,radius);
    const perimeterLimit=withLength(n,1,full), diskLimit=disk.defect;
    const chordLimit=fanCap(n,full,r);
    let ratio;
    if (h>=r) ratio=1;
    else if (r<32) ratio=Math.sinh(h)/Math.sinh(r);
    else ratio=Math.exp(triangleMath.logSinh(h)-triangleMath.logSinh(r));
    // On the increasing branch of the radius cap, choose neighbours
    // of the crossover. Larger strides lose on both constraints.
    const change=n*Math.asin(Math.min(1,ratio))/PI;
    let achievable=0, stride=1;
    for (const i of [1,disk.stride,Math.floor(change),Math.ceil(change)]) {
      if (i<1 || i>disk.stride) continue;
      const d=Math.min(withRadius(n,i,r),withLength(n,i,h));
      if (d>achievable || (d===achievable && i<stride)) {
        achievable=d; stride=i;
      }
    }
    const sine=Math.sin(PI*(stride/n));
    const cap=h>36 ? H/(2*n)-Math.log(sine)/k : h<1e-150 ?
      H/(2*n*sine) : Math.asinh(Math.sinh(h)/sine)/k;
    const witness={...cycle(n,stride),radius:Math.min(radius,cap),upEdges:Math.floor(n/2)};
    // Reconcile roundoff only. These are analytic bounds evaluated in
    // double precision; a near equality is not an interval certificate.
    const upper=Math.max(achievable,Math.min(perimeterLimit,diskLimit,chordLimit));
    return {achievable,upper,witness,perimeterLimit,diskLimit,chordLimit,horizontal};
  }
  return {minPerimeterForHolonomy,maxHolonomyForPerimeter,
    minDiskForHolonomy,maxHolonomyInDisk,proveDiskStride,holonomyEnvelope};
}

function create(options = {}) {
  if (options === null || typeof options !== 'object' || Array.isArray(options)) {
    throw new TypeError('create expects {curvature: negativeNumber}');
  }
  const {curvature = -1} = options;
  if (!Number.isFinite(curvature) || curvature >= 0) {
    throw new RangeError('curvature must be finite and strictly negative');
  }
  const g = {version: '1.0.0', create, curvature, k: Math.sqrt(-curvature)};
  const internals = {};
  for (const factory of [createCore, createIsometries, createTrigonometry, createShapes, createProduct, createViewPacking, createCollision, createTiling, createWalk, createCurvature, createDeformation, createTilted, createBudgets]) {
    const methods = factory(g, internals);
    for (const key of Object.keys(methods)) {
      if (Object.prototype.hasOwnProperty.call(g, key)) {
        throw new Error('FP.geometry duplicate member ' + key);
      }
      g[key] = methods[key];
    }
  }
  return Object.freeze(g);
}

const namespace = root.FP ?? (root.FP = {});
if (typeof namespace !== 'object' && typeof namespace !== 'function') {
  throw new TypeError('globalThis.FP must be a namespace object');
}
const geometry = create();
namespace.geometry = geometry;
if (typeof module !== 'undefined' && module.exports) module.exports = geometry;
})(globalThis);
