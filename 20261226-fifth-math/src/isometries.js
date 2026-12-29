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
