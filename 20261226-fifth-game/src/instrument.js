/* 第五条公设 · H² survey instrument. Classic script, no DOM work until mount(). */
(function installInstrument(global) {
  'use strict';
  const FP = global.FP ??= {};
  const game = FP.game ??= {};
  if (Object.prototype.hasOwnProperty.call(game, 'Instrument')) return;

  const PI = Math.PI, TAU = 2 * PI;
  const MODES = ['poincare', 'klein', 'hyperboloid'];
  const LABELS = ['A', 'B', 'C'];
  const ORIGIN = {x: 0, y: 0};
  const SPECIMEN = [{x: -0.46, y: -0.27}, {x: 0.46, y: -0.27}, {x: 0, y: 0.56}];
  const CHAIN = [ORIGIN, {x: 1 / 3, y: 0}, {x: 0, y: 1 / 3}];
  const EPS = 1e-7; // minimum physical separation of distinct survey marks
  const finite = Number.isFinite;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const cross = (a, b) => a.x * b.y - a.y * b.x;
  const gap = p => 1 - (p.x * p.x + p.y * p.y);
  const sub = (a, b) => ({x: a.x - b.x, y: a.y - b.y});
  const scale = (p, k) => ({x: p.x * k, y: p.y * k});
  const offset = (p, v, k) => ({x: p.x + k * v.x, y: p.y + k * v.y});
  const copy = p => ({x: p.x, y: p.y});
  const norm = p => Math.hypot(p.x, p.y);
  const unit = p => scale(p, 1 / norm(p));
  const polar = theta => ({x: Math.cos(theta), y: Math.sin(theta)});
  const wrap = a => {
    const u = Math.atan2(Math.sin(a), Math.cos(a));
    return u === PI ? -PI : u;
  };
  const valid = p => !!p && finite(p.x) && finite(p.y) && gap(p) > 0;
  function disk(p) {
    if (!valid(p)) throw new RangeError('Expected a finite point inside the open unit disk');
    return p;
  }
  function inRange(n, min, max) {
    if (!finite(n) || n < min || n > max) throw new RangeError('Parameter out of range');
    return n;
  }

  // These same formulas drive the readouts, plots and lab. No distance is taken
  // between screen pixels, Klein chords or Euclidean points on the hyperboloid.
  function distance(a, b) {
    return 2 * Math.asinh(norm(sub(disk(a), disk(b))) / Math.sqrt(gap(a) * gap(b)));
  }
  function bearing(a, b) {
    const d = sub(disk(b), disk(a));
    if (!d.x && !d.y) throw new RangeError('Coincident points have no bearing');
    return wrap(Math.atan2(d.y, d.x) + Math.atan2(cross(a, d), (gap(a) + gap(b) + dot(d, d)) / 2));
  }
  function angle(a, b, c) {
    return Math.abs(wrap(bearing(b, c) - bearing(b, a)));
  }
  // Angular change under Levi-Civita transport in the disk's conformal frame.
  function turn(a, b) {
    const d = sub(disk(b), disk(a));
    return -2 * Math.atan2(cross(a, d), (gap(a) + gap(b) + dot(d, d)) / 2);
  }
  function transport(a, b, theta = 0) {
    if (!finite(theta)) throw new RangeError('Expected an angle in radians');
    return wrap(theta + turn(a, b));
  }
  function klein(p) {
    return scale(disk(p), 2 / (1 + dot(p, p)));
  }
  function fromKlein(k) {
    return scale(disk(k), 1 / (1 + Math.sqrt(gap(k))));
  }
  function hyperboloid(p) {
    const k = 2 / gap(disk(p));
    return {x: k * p.x, y: k * p.y, t: k - 1};
  }
  function fromHyperboloid(q) {
    if (!q || !finite(q.x) || !finite(q.y) || !finite(q.t) || q.t < 1 ||
        Math.abs(Math.hypot(1, q.x, q.y) - q.t) > 64 * Number.EPSILON * q.t) {
      throw new RangeError('Expected a point on the upper unit hyperboloid');
    }
    return disk(scale(q, 1 / (1 + q.t)));
  }
  // Arc-length interpolation by sinh-weighted Lorentz lifts. The ratio form
  // keeps the inverse stereographic projection well conditioned for short arcs.
  function lerp(a, b, u) {
    const d = distance(a, b);
    inRange(u, 0, 1);
    if (!u || !d) return copy(a);
    if (u === 1) return copy(b);
    const p = hyperboloid(a), q = hyperboloid(b);
    const m = Math.sinh((1 - u) * d), n = Math.sinh(u * d);
    const denom = m * p.t + n * q.t + Math.sinh(d);
    return {x: (m * p.x + n * q.x) / denom, y: (m * p.y + n * q.y) / denom};
  }
  // The determinant of three Lorentz lifts after clearing the disk gaps.
  // Factoring differences here keeps triangles near the physical resolution
  // limit measurable, where π - (A+B+C) loses most of its useful digits.
  function oriented(a, u, v) {
    return gap(a) * cross(u, v) + dot(v, v) * cross(a, u) - dot(u, u) * cross(a, v);
  }
  function triangleArea(a, b, c) {
    const u = sub(b, a), v = sub(c, a), w = sub(c, b);
    const ab = dot(u, u), ac = dot(v, v), bc = dot(w, w);
    // Choose the vertex opposite the longest disk chord so the shortest
    // chord is taken as one of the two coordinate differences.
    const d = bc >= ab && bc >= ac ? oriented(a, u, v) :
      ab >= ac ? oriented(c, scale(v, -1), scale(w, -1)) : oriented(b, w, scale(u, -1));
    const x = gap(a), y = gap(b), z = gap(c);
    return 2 * Math.atan2(2 * Math.abs(d), 2 * x * y * z + ab * z + ac * y + bc * x);
  }
  function survey(points) {
    if (!Array.isArray(points) || points.length < 2 || points.length > 3) {
      throw new RangeError('A survey needs two or three points');
    }
    const [a, b, c] = points;
    const ab = distance(a, b), delta = turn(a, b);
    if (ab < EPS) throw new RangeError('Separate the marks');
    const result = {points: points.map(copy), distance: ab, transport: delta, length: ab};
    if (points.length === 2) return result;
    const bc = distance(b, c), ca = distance(c, a);
    if (Math.min(bc, ca) < EPS) throw new RangeError('Separate the marks');
    const angles = [angle(b, a, c), angle(a, b, c), angle(a, c, b)];
    const sum = angles[0] + angles[1] + angles[2];
    return Object.assign(result, {
      sides: [ab, bc, ca], angle: angles[1], angles, sum,
      area: triangleArea(a, b, c), length: ab + bc + ca,
      transport: wrap(delta + turn(b, c) + turn(c, a))
    });
  }
  function trace(points, fraction, theta = 0) {
    inRange(fraction, 0, 1);
    if (!finite(theta)) throw new RangeError('Expected an angle in radians');
    const report = survey(points);
    const sides = report.sides || [report.distance];
    let left = fraction * report.length, delta = 0;
    for (let i = 0; i < sides.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length];
      if (left <= sides[i] || i === sides.length - 1) {
        const p = lerp(a, b, fraction === 1 ? 1 : clamp(left / sides[i], 0, 1));
        delta += turn(a, p);
        return {p, yaw: wrap(theta + delta), delta: wrap(delta), length: fraction * report.length};
      }
      delta += turn(a, b);
      left -= sides[i];
    }
  }

  // Full hyperbolic cylinder, with no solid obstacles. Selecting the nearest
  // translated s coordinate minimizes cosh(d) among ALL integral translates.
  function fermi(p) {
    const z = hyperboloid(p);
    return {s: Math.asinh(z.x / Math.hypot(1, z.y)), t: Math.asinh(z.y)};
  }
  function diskAt(s, t) {
    const k = 1 / (Math.cosh(s) + 1 / Math.cosh(t));
    return {x: Math.sinh(s) * k, y: Math.tanh(t) * k};
  }
  function cyclicDistance(a, b, period) {
    if (!finite(period) || period <= 0) throw new RangeError('Expected a positive period');
    const p = fermi(a), q = fermi(b), ds = p.s - q.s;
    let lift = Math.abs(ds) <= period / 2 ? 0 : Math.round(ds / period);
    if (!Number.isSafeInteger(lift)) throw new RangeError('Period too small at this scale');
    const transverse = Math.sinh((p.t - q.t) / 2);
    const scale = Math.sqrt(Math.cosh(p.t) * Math.cosh(q.t));
    const d = k => 2 * Math.asinh(Math.hypot(transverse, scale * Math.sinh((ds - k * period) / 2)));
    // At half a period, rounding s by one ulp can select a different
    // geodesic from the field notebook. Use its absolute length tolerance
    // and prefer the branch with fewer crossings if indistinguishable.
    const neighbour = ds / period > lift ? lift + 1 : lift - 1;
    const tie = Number.isSafeInteger(neighbour) && Math.abs(d(neighbour) - d(lift)) <= Math.min(1e-11, period * 1e-5);
    if (tie && Math.abs(neighbour) < Math.abs(lift)) lift = neighbour;
    return {distance: d(lift), lift, tie};
  }
  // In seam-centred coordinates X=0, so the geodesic's Lorentz plane
  // determines T ± Y by a weighted sum. Evaluate cosh(u) ± tanh(t) with
  // positive terms even far along the seam.
  function seamHeight(p, q, u, v) {
    function cone(t, r) { return Math.exp(t) / Math.cosh(t) + 2 * Math.sinh(r / 2) ** 2; }
    function side(sign) {
      return Math.sinh(v) * cone(sign * p.t, u) + Math.sinh(u) * cone(sign * q.t, v);
    }
    return (Math.log(side(1)) - Math.log(side(-1))) / 2;
  }
  // Only draw the shortest folded geodesic when the supplied points
  // actually lie in the drawn fundamental domain.
  function cyclicTrace(a, b, period) {
    const ref = cyclicDistance(a, b, period);
    if (Math.abs(ref.lift) !== 1) return ref;
    const p = fermi(a), q = fermi(b), h = period / 2;
    const tol = 64 * Number.EPSILON * Math.max(1, h);
    if (Math.max(Math.abs(p.s), Math.abs(q.s)) > h + tol) return ref;
    const u = Math.max(0, h - ref.lift * p.s), v = Math.max(0, h + ref.lift * q.s);
    const t = u + v <= tol ? (p.t + q.t) / 2 : seamHeight(p, q, u, v);
    const {x, y} = diskAt(ref.lift * h, t);
    if (!valid({x, y})) return ref;
    return {...ref, exit: {x, y}, entry: {x: -x, y}};
  }
  // Preserve the actual lift selected by the probe. Replacing this leg
  // with the nearest image would shorten a loop into a zero-length point.
  function foldSegment(a, b, period) {
    if (!finite(period) || !(period > 0)) throw new RangeError('Expected a positive period');
    const p = fermi(a), q = fermi(b);
    const lo = Math.min(p.s, q.s), hi = Math.max(p.s, q.s);
    const tol = 64 * Number.EPSILON * Math.max(1, Math.abs(lo), Math.abs(hi));
    const start = Math.ceil((lo + tol) / period - 0.5);
    const end = Math.floor((hi - tol) / period - 0.5);
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || end - start >= 64) {
      throw new RangeError('Segment crosses too many sheets');
    }
    const cuts = [];
    for (let k = start; k <= end; k++) {
      const s = (k + 0.5) * period;
      if (s > lo && s < hi) cuts.push({s, t: seamHeight(p, q, Math.abs(s - p.s), Math.abs(s - q.s))});
    }
    if (p.s > q.s) cuts.reverse();
    cuts.unshift(p);
    cuts.push(q);
    const parts = [];
    for (let i = 1; i < cuts.length; i++) {
      const left = cuts[i - 1], right = cuts[i];
      const mid = (left.s + right.s) / 2;
      const layer = Math.abs(mid) <= period / 2 + tol ? 0 : Math.floor(mid / period + 0.5);
      if (!Number.isSafeInteger(layer)) throw new RangeError('Unrepresentable sheet index');
      const here = point => {
        if (layer === 0 && (point === p || point === q)) return copy(point === p ? a : b);
        return disk(diskAt(point.s - layer * period, point.t));
      };
      parts.push({a: here(left), b: here(right), layer});
    }
    return parts;
  }

  // z ↦ (z + p)/(1 + conjugate(p) z). Also extends to ideal endpoints.
  function translate(p, z) {
    const re = 1 + dot(p, z), im = cross(p, z), d = re * re + im * im;
    const x = p.x + z.x, y = p.y + z.y;
    return {x: (x * re + y * im) / d, y: (y * re - x * im) / d};
  }
  function ends(p, yaw) {
    return [unit(translate(p, polar(yaw))), unit(translate(p, polar(yaw + PI)))];
  }
  // A circle has nonzero geodesic curvature. Transport is integrated along
  // the circle itself, not along the geodesic joining the two end positions.
  // In the chart centred at A the connection on r=const is (cosh r−1) dθ.
  // The two endpoint terms carry that result back to the world's disk frame.
  function sweepCircle(a, b, fraction) {
    inRange(fraction, 0, 1);
    const radius = distance(a, b);
    if (radius < EPS || distance(ORIGIN, a) + radius > 12) {
      throw new RangeError('Circle outside the laboratory range');
    }
    const area = 4 * PI * Math.sinh(radius / 2) ** 2;
    const perimeter = TAU * Math.sinh(radius);
    const p = fraction === 0 || fraction === 1 ? copy(b) :
      translate(a, scale(polar(bearing(a, b) + TAU * fraction), Math.tanh(radius / 2)));
    const accumulated = turn(a, p) - turn(a, b) - area * fraction;
    return {radius, area, perimeter, p, length: perimeter * fraction,
      yaw: wrap(accumulated), accumulated, fraction};
  }
  // Fermi coordinates centred at A, along AB. Computing acos(tanh(distance))
  // from a difference of two distant Klein points loses most significant
  // digits near the rim. Factor the common gap(A) out of the determinant
  // before evaluating sinh(t), then use the half-angle formula instead.
  function parallels(a, b, c, offsetAngle = 0) {
    if (distance(a, b) < EPS) return null;
    disk(c);
    // Use the shorter *coordinate difference* for the determinant. AB is
    // unoriented here: left and right are always defined as seen from C.
    const ac = norm(sub(c, a)), bc = norm(sub(c, b));
    if (ac > bc || (ac === bc && (a.x > b.x || (a.x === b.x && a.y > b.y)))) [a, b] = [b, a];
    const u = sub(b, a), v = sub(c, a);
    const da = gap(a), dc = gap(c);
    const x = offset(scale(u, da), a, -dot(u, u));
    const length = norm(x);
    const height = 2 * oriented(a, u, v) / (dc * length);
    if (!finite(height) || Math.abs(height) < EPS) return null;
    const sign = Math.sign(height), d = Math.asinh(Math.abs(height));
    // N is the unit Lorentz normal to the plane of AB. Project C directly:
    // H(F) = (H(C) - height*N) / cosh(t). Marching from A via tanh(s/2)
    // can lose the displacement CF entirely when A is ~24 units away.
    // In the denominator |height*N.t| <= cosh(t)*H(F).t, so subtracting
    // this term cannot lose more than a factor two of H(C).t.
    const nt = -2 * cross(a, u) / length;
    const n = {x: a.x * nt - x.y / length, y: a.y * nt + x.x / length};
    const h = dc * height;
    const den = 2 - dc - h * nt + dc * Math.hypot(1, height);
    const foot = {x: (2 * c.x - h * n.x) / den, y: (2 * c.y - h * n.y) / den};
    if (!valid(foot)) return null;
    const heading = Math.atan2(x.y, x.x);
    const atFoot = transport(a, foot, heading);
    const normal = transport(foot, c, atFoot - sign * PI / 2);
    const limit = 2 * Math.atan(Math.exp(-d));
    const alpha = offsetAngle === 'left' ? limit : offsetAngle === 'right' ? -limit :
      inRange(offsetAngle, -PI / 2, PI / 2);
    const residual = Math.abs(alpha) - limit;
    const kind = Math.abs(residual) <= 8 * Number.EPSILON ? 'limiting' : residual < 0 ? 'intersecting' : 'ultra';
    // Each ideal endpoint e satisfies n·e = nt and |e| = 1. Reusing N
    // avoids sending a nearly radial direction through a tiny Möbius
    // denominator. First take the endpoint in the direction of AB.
    const line = [1, -1].map(i => unit({x: nt * n.x + i * n.y, y: nt * n.y - i * n.x}));
    if (sign < 0) line.reverse();
    const limits = line.map(p => {
      const dir = unit(translate(scale(c, -1), p));
      return [p, unit(translate(c, scale(dir, -1)))];
    });
    const candidate = kind === 'limiting' ? limits[alpha > 0 ? 0 : 1] : ends(c, normal + alpha);
    const result = {
      distance: d, foot, normal, limit, alpha, line, limits, candidate, kind
    };
    if (kind === 'intersecting') {
      const t = height * Math.tan(alpha);
      // tanh(FX) = sinh(t_C) tan(alpha), signed along AB. A point rounded
      // to an ideal endpoint is never measured as a finite intersection.
      if (Math.abs(t) < 1) {
        const q = translate(foot, scale(polar(atFoot), t / (1 + Math.sqrt(1 - t * t))));
        if (valid(q)) result.intersection = q;
      }
    }
    return result;
  }

  // In 3D we project the true (X,Y,T) *orthographically*. Elevation > π/4
  // guarantees one-to-one picking on the upper sheet, even at its far rim.
  function camera(options = {}) {
    const {
      mode = 'poincare', width = 600, height = 600, margin = 24, zoom = 1,
      panX = 0, panY = 0, rotation = -0.31, elevation = 0.94, range = 2.5
    } = options;
    if (!MODES.includes(mode) || !(width > 0 && height > 0 && zoom > 0) ||
        ![width, height, margin, zoom, panX, panY, rotation, elevation, range].every(finite)) {
      throw new RangeError('Invalid survey camera');
    }
    inRange(elevation, 0.83, PI / 2);
    inRange(range, 0.5, 12);
    const hyper = mode === 'hyperboloid', k = mode === 'klein';
    const cs = Math.cos(rotation), sn = Math.sin(rotation);
    const s = hyper ? Math.sin(elevation) : 1, c = hyper ? Math.cos(elevation) : 0;
    const cx = width / 2 + panX, cy = height / 2 + panY;
    const radius = zoom * Math.max(1, Math.min(width / 2 - margin, (height / 2 - margin) / s));
    const rimT = Math.cosh(range), scale3 = radius / Math.sinh(range);
    const rim = hyper ? Math.tanh(range / 2) : 1;
    function project(p) {
      if (hyper) {
        const q = hyperboloid(p);
        return {
          x: cx + scale3 * (cs * q.x - sn * q.y),
          y: cy - scale3 * (s * (sn * q.x + cs * q.y) + c * (q.t - rimT))
        };
      }
      const f = k ? 2 * radius / (1 + dot(p, p)) : radius;
      return {x: cx + f * p.x, y: cy - f * p.y};
    }
    function unproject(pixel) {
      const x = (pixel.x - cx) / radius, y = (cy - pixel.y) / radius;
      if (!(x * x + (y / s) ** 2 < 1)) return null;
      if (!hyper) return k ? fromKlein({x, y}) : {x, y};
      const u = x * Math.sinh(range), h = y * Math.sinh(range) + c * rimT;
      const det = s * s - c * c, q = 1 + u * u;
      const r = c * Math.sqrt(h * h + det * q);
      // Solve h = s v + c sqrt(1 + u² + v²) on the upper sheet.
      const v = h >= 0 ? (h * h - c * c * q) / (s * h + r) : (s * h - r) / det;
      const divisor = 1 + Math.hypot(1, u, v);
      return {x: (cs * u + sn * v) / divisor, y: (cs * v - sn * u) / divisor};
    }
    function direction(p, yaw) {
      disk(p);
      if (!finite(yaw)) throw new RangeError('Expected an angle in radians');
      const d = polar(yaw), factor = 2 * dot(d, p);
      if (hyper) {
        const x = d.x * gap(p) + factor * p.x, y = d.y * gap(p) + factor * p.y;
        return unit({x: cs * x - sn * y, y: -s * (sn * x + cs * y) - c * factor});
      }
      // In a near-radial direction the naive Klein differential subtracts
      // two nearly equal vectors. Apply the radial eigenvalue explicitly so
      // even a representable point one ulp inside the rim has a finite arrow.
      if (k && dot(p, p) > 0.5) {
        const radial = dot(d, p) * gap(p) / (1 + dot(p, p)), tangent = cross(p, d);
        return unit({x: radial * p.x - tangent * p.y, y: -radial * p.y - tangent * p.x});
      }
      const f = k ? factor / (1 + dot(p, p)) : 0;
      return unit({x: d.x - f * p.x, y: f * p.y - d.y});
    }
    // Hyperbolic circles map to Euclidean circles or ellipses. Keeping the
    // exact conics matters for the chain experiment and for close-up zoom.
    function circle(p, radiusH) {
      disk(p);
      inRange(radiusH, 0, 16);
      if (!hyper && !k) {
        const a = Math.tanh(radiusH / 2);
        const f = 1 / (1 - a * a * dot(p, p));
        const centre = project(scale(p, (1 - a * a) * f));
        const r = radius * a * gap(p) * f;
        return {...centre, rx: r, ry: r, angle: 0};
      }
      const q = hyperboloid(p), m = norm(q);
      const sh = Math.sinh(radiusH), ch = Math.cosh(radiusH), phi = Math.atan2(q.y, q.x);
      if (k) {
        const z = ch * ch + m * m;
        return {
          x: cx + radius * q.t * q.x / z, y: cy - radius * q.t * q.y / z,
          rx: radius * ch * sh / z, ry: radius * sh / Math.sqrt(z), angle: -phi
        };
      }
      const u = Math.cos(phi + rotation), v = Math.sin(phi + rotation);
      // Project the Lorentz-boosted tangent axes and take the singular values
      // of the resulting 2×2 matrix for CanvasRenderingContext2D.ellipse().
      const x1 = q.t * u, y1 = -s * q.t * v - c * m, x2 = -v, y2 = -s * u;
      const xx = x1 * x1 + x2 * x2, yy = y1 * y1 + y2 * y2, xy = x1 * y1 + x2 * y2;
      const major = Math.sqrt((xx + yy + Math.hypot(xx - yy, 2 * xy)) / 2);
      return {
        x: cx + scale3 * ch * m * u,
        y: cy - scale3 * (s * ch * m * v + c * (ch * q.t - rimT)),
        rx: scale3 * sh * major, ry: scale3 * sh * Math.abs(x1 * y2 - x2 * y1) / major,
        angle: 0.5 * Math.atan2(2 * xy, xx - yy)
      };
    }
    return {mode, width, height, cx, cy, radius, rim, range, rotation, elevation, zoom,
      hyper, squash: s, project, unproject, direction, circle};
  }

  // Clip a chord in global Klein coordinates before lifting it. A finite
  // hyperboloid viewport is a mesh boundary, never an ideal point.
  function clippedEnds(view, a, b, ideal) {
    if (!view.hyper || (!ideal && norm(a) <= view.rim && norm(b) <= view.rim)) return [a, b];
    const u = ideal ? a : klein(a), v = ideal ? b : klein(b);
    const axis = sub(v, u), len = norm(axis);
    if (len < 1e-14) return null;
    const d = scale(axis, 1 / len), t = dot(u, d), m = offset(u, d, -t);
    const span2 = Math.tanh(view.range) ** 2 - dot(m, m);
    if (span2 <= 0) return null;
    const span = Math.sqrt(span2), lo = Math.max(-span, t), hi = Math.min(span, t + len);
    if (lo >= hi) return null;
    const at = z => scale(offset(m, d, z), 1 / (1 + 1 / Math.cosh(view.range)));
    return [!ideal && lo === t ? a : at(lo), !ideal && hi === t + len ? b : at(hi)];
  }

  // Exact Euclidean midpoint of the SHORT circular arc, including diameter
  // and ideal-endpoint cases. This avoids a huge circle centre near a diameter.
  function arcMid(a, b) {
    const d = 1 - dot(a, b), v = cross(a, b);
    const f = v ? v / (d + Math.hypot(d, v)) : 0;
    return {x: (a.x + b.x + f * (a.y - b.y)) / 2, y: (a.y + b.y + f * (b.x - a.x)) / 2};
  }
  function polyline(view, a, b, ideal = false, tolerance = 0.22) {
    if (!finite(tolerance) || tolerance <= 0) throw new RangeError('Expected a positive pixel tolerance');
    if (ideal && !(Math.abs(norm(a) - 1) < 1e-12 && Math.abs(norm(b) - 1) < 1e-12)) {
      throw new RangeError('Expected two ideal endpoints');
    }
    const pair = clippedEnds(view, a, b, ideal);
    if (!pair) return [];
    const start = view.project(pair[0]), end = view.project(pair[1]);
    if (view.mode === 'klein') return [start, end];
    const pixels = [start];
    function split(p, q, first, last, depth) {
      const mid = view.hyper ? lerp(p, q, 0.5) : arcMid(p, q);
      const m = view.project(mid);
      const deviation = Math.hypot(2 * m.x - first.x - last.x, 2 * m.y - first.y - last.y);
      if (deviation > 2 * tolerance && depth < 12) {
        split(p, mid, first, m, depth + 1);
        split(mid, q, m, last, depth + 1);
      } else pixels.push(last);
    }
    split(pair[0], pair[1], start, end, 0);
    return pixels;
  }

  const math = Object.freeze({
    distance, bearing, angle, transport, lerp, klein, fromKlein, hyperboloid, fromHyperboloid,
    survey, trace, parallels, sweepCircle, cyclicDistance, cyclicTrace, foldSegment, camera, polyline
  });

  const markup = `
    <header class="fi-head">
      <div class="fi-plate">
        <svg viewBox="0 0 38 38" fill="none" stroke="currentColor" aria-hidden="true">
          <circle cx="19" cy="19" r="16" stroke-width="1.4"/>
          <path d="M19 3a16 16 0 0 0 16 16M3 19a16 16 0 0 0 16 16M19 3a16 16 0 0 1-16 16M35 19a16 16 0 0 0-16 16"/>
          <path d="M19 0v38M0 19h38" stroke-dasharray="1 2"/>
          <circle cx="19" cy="19" r="2.8" fill="currentColor"/>
        </svg>
        <span><b data-fi="title">世界观察仪</b><small>H² &nbsp; / &nbsp; SURVEY &nbsp; 05</small></span>
      </div>
      <nav class="fi-switch" aria-label="投影模型">
        <button type="button" data-do="poincare"><small>1</small>庞加莱盘</button>
        <button type="button" data-do="klein"><small>2</small>Klein 盘</button>
        <button type="button" data-do="hyperboloid"><small>3</small>双曲面</button>
      </nav>
      <div class="fi-head-tools">
        <button type="button" data-do="live" class="fi-live" title="实走模式，方向键行走与转向 [V]" aria-pressed="false">
          <span data-fi="live-label">实走</span> <kbd>V</kbd>
        </button>
        <button type="button" data-do="close" class="fi-return"><span data-fi="return">收起</span> <kbd>Esc</kbd></button>
      </div>
    </header>
    <div class="fi-body">
      <div class="fi-tube">
        <canvas tabindex="0" aria-label="地面测绘。按方向键移动准星，回车落点。按 T 转到仪表，按问号查看操作。"></canvas>
        <div class="fi-etch">
          <b data-fi="scene"></b>
          <span data-fi="projection"></span>
        </div>
        <div class="fi-legend" data-fi="legend"></div>
        <div class="fi-zoom">
          <button type="button" data-do="minus" aria-label="缩小">−</button>
          <button type="button" data-do="fit" title="复位视图 [R]" aria-label="复位视图">1×</button>
          <button type="button" data-do="plus" aria-label="放大">+</button>
        </div>
      </div>
      <aside class="fi-panel" aria-label="仪表与记录">
        <nav class="fi-tabs" aria-label="读取方式">
          <button type="button" data-do="readout" title="测量 [M]">测量</button>
          <button type="button" data-do="log" title="勘查记录 [L]">记录</button>
          <button type="button" data-do="parallel" title="平行实验 [L]">平行</button>
          <button type="button" data-do="circle" title="圆周实验 [O]">圆周</button>
          <button type="button" data-do="help" title="操作手册 [?]">操作</button>
        </nav>
        <div class="fi-scroll" tabindex="0" role="region" aria-label="读数卷轴">
          <section data-pane="readout">
            <div class="fi-meter">
              <div><span>AB 地面距离</span><output data-fi="distance" aria-live="off">—</output></div>
              <div><span>∠ABC</span><output data-fi="angle" aria-live="off">—</output></div>
            </div>
            <div class="fi-lines" data-fi="triangle" hidden>
              <div><span>BC　/　CA</span><b data-fi="remaining"></b></div>
              <div><span>内角和</span><b data-fi="sum"></b></div>
              <div><span>面积</span><b data-fi="area"></b></div>
            </div>
            <div class="fi-lines" data-fi="route" hidden>
              <div><span>轨迹估长</span><b data-fi="travel"></b></div>
              <div><span>随身平移针</span><b data-fi="heading"></b></div>
            </div>
            <div class="fi-slider" data-fi="carry" hidden>
              <div class="fi-gauge"><span data-fi="path">平移针</span> <output data-fi="delta" aria-live="off"></output></div>
              <input type="range" data-fi="fraction" min="0" max="1000" step="1" value="1000" aria-label="沿测地线移动平移针">
              <div class="fi-limits"><span>A · +x</span><span data-fi="progress"></span><span data-fi="end"></span></div>
            </div>
            <p data-fi="instructions" class="fi-note"></p>
          </section>
          <section data-pane="log" hidden>
            <section data-fi="echo" class="fi-echo" aria-label="上次敲测" hidden>
              <div class="fi-gauge">
                <h3>敲测回线</h3>
                <button type="button" data-do="echo-show" aria-pressed="true">绘线</button>
              </div>
              <button type="button" data-do="echo-origin" title="取敲击位置作为测点">
                <span>敲击时位置</span><span data-fi="echo-pos"></span>
              </button>
              <div data-fi="echo-controls">
                <div class="fi-echo-switch">
                  <button type="button" data-do="echo-prev" title="前一条 [" aria-label="前一条回线">‹</button>
                  <input type="range" data-fi="echo-index" aria-label="选择敲测回线" min="1" max="1" value="1" step="1">
                  <button type="button" data-do="echo-next" title="后一条 ]" aria-label="后一条回线">›</button>
                </div>
                <div class="fi-gauge"><b data-fi="echo-name"></b><b data-fi="echo-count"></b></div>
                <div class="fi-lines">
                  <div><span>水平总程</span><b data-fi="echo-length"></b></div>
                  <div><span>盘图方位</span><b data-fi="echo-angle"></b></div>
                  <div><span>演示延时</span><b data-fi="echo-delay"></b></div>
                </div>
                <div class="fi-samples">
                  <button type="button" data-do="echo-bounce" title="取反射点作为测点">标反射点</button>
                  <button type="button" data-do="echo-loop" title="切换到下一条直接绕返回线">绕返</button>
                </div>
              </div>
              <p data-fi="echo-note"></p>
            </section>
            <p class="fi-note" data-fi="cylinder" hidden></p>
            <div class="fi-lines" data-fi="telemetry" hidden>
              <div><span>轨迹估长</span><b data-fi="travel-log"></b></div>
              <div><span>视向</span><b data-fi="yaw-log"></b></div>
              <div><span>平移针</span><b data-fi="heading-log"></b></div>
            </div>
            <h3>测量钉 <span data-fi="pin-count"></span></h3>
            <div class="fi-list" data-fi="pins"></div>
            <p class="fi-note" data-fi="product"></p>
            <h3>已发现 <span data-fi="found-count"></span></h3>
            <div class="fi-list" data-fi="found"></div>
            <p class="fi-note">选取一项即可标点。三个测点已满时，将替换下方选中的字母。清空图上测点不会取下现场钉。</p>
          </section>
          <section data-pane="parallel" hidden>
            <div data-fi="parallel-values">
              <div class="fi-meter">
                <div><span>垂距 CF</span><output data-fi="foot" aria-live="off"></output></div>
                <div><span>平行角 Π</span><output data-fi="limit" aria-live="off"></output></div>
              </div>
              <div class="fi-slider">
                <div class="fi-gauge">试验线偏角 θ <output data-fi="alpha" aria-live="off"></output></div>
                <input type="range" data-fi="inclination" min="-1000" max="1000" step="1" value="500" aria-label="试验线与垂线方向的夹角">
                <div class="fi-limits"><span>−π/2</span><span>0</span><span>+π/2</span></div>
              </div>
              <div class="fi-samples">
                <button type="button" data-do="right" aria-label="−Π 锁定负向极限平行">−Π</button>
                <button type="button" data-do="zero">垂线</button>
                <button type="button" data-do="left" aria-label="+Π 锁定正向极限平行">+Π</button>
              </div>
              <b class="fi-verdict" data-fi="classification"></b>
            </div>
            <p data-fi="explain" class="fi-note"></p>
            <p class="fi-note">青线经过 A、B。过 C 的两条虚线各趋向青线的一个理想端点。转动金线，试着让它同时避开这两个端点和整条青线。</p>
          </section>
          <section data-pane="circle" hidden>
            <div data-fi="circle-values">
              <div class="fi-meter">
                <div><span>半径 AB</span><output data-fi="radius" aria-live="off"></output></div>
                <div><span>圆周长</span><output data-fi="perimeter" aria-live="off"></output></div>
              </div>
              <div class="fi-lines">
                <div><span>周长 / 2πr</span><b data-fi="growth"></b></div>
                <div><span>圆面积</span><b data-fi="disk-area"></b></div>
                <div><span>累计转角</span><b data-fi="accumulated"></b></div>
              </div>
              <div class="fi-slider">
                <div class="fi-gauge">针向　模 2π <output data-fi="circle-yaw" aria-live="off"></output></div>
                <input type="range" data-fi="sweep" min="0" max="1000" step="1" value="1000" aria-label="沿圆周逆时针平移金针">
                <div class="fi-limits"><span>B · +x</span><span data-fi="arc-length"></span><span>一周</span></div>
              </div>
              <div class="fi-samples">
                <button type="button" data-do="to-c" title="沿圆周走到 AC 的方向">至 C 方向</button>
                <button type="button" data-do="full">一周</button>
                <button type="button" data-do="chain" title="载入半径为 ln 2 的基准圆">ln 2</button>
              </div>
            </div>
            <p data-fi="circle-note" class="fi-note"></p>
            <p class="fi-note">以 A 为圆心，从 B 逆时针出发。拖动 B，比较周长 2π sinh r 与欧氏读数 2πr。金针回到 B 时，累计转角等于圆面积的相反数。</p>
          </section>
          <section data-pane="help" hidden>
            <h3>测绘须知</h3>
            <p>依次点 A、B、C。第三点闭合三角形，拖动字母可重测。选中字母再点空白，也能调整已满的三点。</p>
            <p data-fi="help-mode"></p>
            <p data-fi="echo-help">在现场敲响测杆，再按 L 查看回线。[ 和 ] 前后选取。点「敲击时位置」可取敲击点，点「绕返」可跳到直接绕回的路径。延时按水平总程除以 8 演示。</p>
            <p data-fi="live-help" hidden>默认停步测绘。按 V 实走，↑↓ 前进和后退，←→ 原地转向。观察白色视向与蓝色平移针，再按 V 停步。实走时请用鼠标标点，点击画布可从滑尺返回行走控制。</p>
            <p>距离沿地面测地线计算。角度使用弧度，逆时针为正。白色短针沿 A 点的 +x 起步，金针沿选定路径做平行移动。</p>
            <p>庞加莱盘保角。Klein 盘把测地线画为弦，角度由原始测点计算。两盘外圈代表无穷远。</p>
            <p>双曲面取上叶，T 是闵可夫斯基坐标，与设施的楼层高度无关。外圈是有限裁切线，中心轴是 T 轴。</p>
            <h3>键鼠</h3>
            <p>按 T 在图面和当前仪表之间切换。进入仪表后用 Tab 或 Shift + Tab 顺次选取控件，空格或回车操作。精确录入时请先回车落点。</p>
            <p>1 / 2 / 3 切换模型。按住空白处拖动可平移，双曲面下会旋转。右键拖动始终平移。滚轮或 + / − 缩放，R 复位视图。</p>
            <p>方向键移动准星，回车落点。Shift 暂停吸附。A / B / C 选点，I 录入当前模型的精确坐标，Z 撤销，X 清空，M 读数，L 切换实验或记录，? 打开本页。</p>
            <p>Q / E 旋转双曲面，[ / ] 拨动滑尺。页面上、下键滚动本栏。Esc 返回。</p>
          </section>
          <section class="fi-link" aria-label="同一点的三个模型坐标">
            <div class="fi-targets">
              <button type="button" data-do="A">A</button>
              <button type="button" data-do="B">B</button>
              <button type="button" data-do="C">C</button>
              <b data-fi="target"></b>
              <button type="button" data-do="manual" title="精确坐标录入 [I]" aria-expanded="false">录入</button>
            </div>
            <div class="fi-manual" data-fi="editor" hidden>
              <label>
                <span data-fi="entry-title"></span>
                <input type="text" data-fi="entry" maxlength="90" autocomplete="off" spellcheck="false" placeholder="0.5, −0.1">
              </label>
              <button type="button" data-do="submit">落点</button>
            </div>
            <div class="fi-coords">
              <div><abbr title="庞加莱盘 (x, y)">P</abbr> <span data-fi="p"></span></div>
              <div><abbr title="Klein 盘 (x, y)">K</abbr> <span data-fi="k"></span></div>
              <div><abbr title="双曲面 (X, Y, T)">H</abbr> <span data-fi="h"></span></div>
            </div>
          </section>
        </div>
      </aside>
    </div>
    <footer class="fi-foot">
      <div class="fi-bank">
        <button type="button" data-do="import" title="按 A、B、C 导入现场测量钉 [P]">取测量钉</button>
        <button type="button" data-do="player" title="标记当前位置 [G]">标当前位置</button>
        <button type="button" data-do="sample" title="恢复起始三角形 [P]">载入样本</button>
        <button type="button" data-do="reverse" title="交换 B、C，使环路反向 [G]">反向巡迹</button>
        <button type="button" data-do="undo" title="撤销上次标点 [Z]">撤销</button>
        <button type="button" data-do="clear" title="清空测点 [X]">清空</button>
      </div>
      <span role="status" class="fi-status"><span data-fi="status"></span><span class="fi-spoken" data-fi="spoken"></span></span>
    </footer>`;

  const list = v => Array.isArray(v) ? v : [];
  const label = (s, fallback) => typeof s === 'string' && s.trim() ? s.trim().slice(0, 160) : fallback;
  const number = (x, places = 3) => Math.abs(x) < 0.5 * 10 ** -places ? (0).toFixed(places) : x.toFixed(places);
  const metric = x => Math.abs(x) >= 1e-15 && Math.abs(x) < 0.0005 ? x.toExponential(2) : number(x);
  const rad = x => metric(x) + ' rad';
  const samePoints = (a, b) => a.length === b.length && a.every((p, i) => p.x === b[i].x && p.y === b[i].y);
  function distinct(points) {
    const result = [];
    for (const p of list(points)) {
      if (valid(p) && result.every(q => distance(p, q) >= EPS)) result.push(copy(p));
      if (result.length === 3) break;
    }
    return result;
  }
  function modelPoint(mode, p) {
    return mode === 'hyperboloid' ? hyperboloid(p) : mode === 'klein' ? klein(p) : p;
  }
  function parsePosition(mode, text, previous) {
    const parts = text.trim().replace(/−/g, '-').replace(/^[（(]|[）)]$/g, '')
      .trim().split(/(?:\s*[,，、]\s*|\s+)/);
    if (parts.length !== 2 || !parts.every(x => /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(x))) return null;
    const [x, y] = parts.map(Number);
    if (!finite(x) || !finite(y)) return null;
    // Sending the untouched K coordinates back through the inverse can move
    // a near-rim point farther than the separation threshold. An unchanged
    // form must preserve the source bits and consume no undo/measure event.
    if (previous) {
      const model = modelPoint(mode, previous);
      if (model.x === x && model.y === y) return copy(previous);
    }
    let p = {x, y};
    if (mode === 'hyperboloid') {
      const t = Math.hypot(1, x, y);
      if (t > Math.cosh(12)) return null;
      p = fromHyperboloid({x, y, t});
    } else if (mode === 'klein' && valid(p)) p = fromKlein(p);
    return valid(p) && norm(p) <= Math.tanh(6) ? p : null;
  }
  function echoRecord(raw, id) {
    if (!raw || id == null || raw.sceneId !== id || !valid(raw.origin) || !finite(raw.yaw) ||
        !finite(raw.range) || raw.range <= 0 || !Array.isArray(raw.returns)) return null;
    const returns = [];
    for (const r of raw.returns) {
      if (!['wall', 'loop'].includes(r?.kind) || !Number.isSafeInteger(r.winding) ||
          !finite(r.length) || !(r.length > 0) || r.length > raw.range + 1e-6 ||
          !finite(r.angle) || !finite(r.delay) || r.delay < 0) continue;
      returns.push({
        kind: r.kind, winding: r.winding, length: r.length, angle: r.angle, delay: r.delay,
        bounce: valid(r.bounce) ? copy(r.bounce) : null, image: valid(r.image) ? copy(r.image) : null
      });
    }
    return {sceneId: id, origin: copy(raw.origin), yaw: raw.yaw, range: raw.range, returns};
  }
  function echoPath(record, r, period) {
    if (!r?.image || (r.kind === 'wall') !== !!r.bounce || r.winding && !period) return null;
    const p = record.origin, q = r.image, tolerance = 2e-6 * (1 + r.length);
    if (period) {
      const a = fermi(p), b = fermi(q);
      if (Math.abs(a.t - b.t) > tolerance || Math.abs(b.s - a.s - r.winding * period) > tolerance) return null;
    } else if (distance(p, q) > tolerance) return null;
    const legs = r.bounce ? [[p, r.bounce], [r.bounce, q]] : [[p, q]];
    const parts = [];
    let total = 0, bounce = null;
    for (let i = 0; i < legs.length; i++) {
      const [a, b] = legs[i];
      let steps;
      try { steps = period ? foldSegment(a, b, period) : [{a, b, layer: 0}]; }
      catch (_) { return null; } // Keep the textual reading if a lift cannot be resolved.
      for (const step of steps) {
        total += distance(step.a, step.b);
        parts.push({...step, leg: i});
      }
      if (i === 0 && r.bounce) bounce = steps[steps.length - 1].b;
    }
    if (Math.abs(total - r.length) > tolerance) return null;
    return {parts, origin: p, bounce, winding: r.winding, yaw: record.yaw, angle: r.angle};
  }
  function snapshot(raw, lab) {
    const scene = lab ? {} : raw?.scene || {};
    const marks = data => lab ? [] : list(data).filter(m => valid(m?.p) && !m.hidden && !m.ghost &&
      (!m.sceneId || m.sceneId === scene.id));
    const walls = list(scene.walls).filter(w => valid(w?.a) && valid(w?.b) && !w.open && !w.hidden && !w.ghost);
    const inlays = list(scene.marks).filter(m => m && !m.hidden && !m.ghost &&
      (m.type === 'geodesic' && valid(m.a) && valid(m.b) ||
       m.type === 'circle' && valid(m.center) && finite(m.radius) && m.radius > 0 && m.radius <= 16));
    const q = scene.quotient;
    const period = q?.type === 'cyclic-translation' && q.axis === 'x' && finite(q.period) &&
      q.period >= 1e-6 ? q.period : 0;
    const entities = marks(scene.entities);
    const player = !lab && valid(raw?.player?.p) ? raw.player : null;
    const trail = [];
    let broken = false;
    for (const p of lab ? [] : list(raw?.trail)) {
      if (!valid(p)) { broken = true; continue; }
      trail.push(broken ? {...copy(p), breakBefore: true} : p);
      broken = false;
    }
    if (player && !broken && trail.length && distance(trail[trail.length - 1], player.p) > EPS) trail.push(player.p);
    const travel = trail.reduce((s, p, i) => i && !p.breakBefore ? s + distance(trail[i - 1], p) : s, 0);
    return {
      id: scene.id ?? null, title: lab ? '几何实验室' : label(scene.title, '地面测绘'),
      walls, inlays, period, entities, player, trail, travel, pins: marks(raw?.pins).slice(-3),
      found: marks(raw?.discoveries), probe: lab ? null : echoRecord(raw?.probe, scene.id), settings: raw?.settings || {}
    };
  }

  function plot(ctx, v, state) {
    const {world, points, selection, fraction, parallel, circle, seam, echo, page, hover, highContrast, scale: fontScale} = state;
    const incomplete = page === 'circle' && !circle || page === 'parallel' && !parallel;
    const {width: w, height: h, cx, cy, radius: r, squash, project} = v;
    const ratio = highContrast ? 1.3 : 1;
    const ink = highContrast ? '#ffffff' : '#e5fff0';
    const green = highContrast ? '#a2ffdf' : '#83dbb7';
    const cyan = highContrast ? '#71edff' : '#6ac9e4';
    const brass = highContrast ? '#fff279' : '#ffc96e';
    const red = highContrast ? '#ffa899' : '#ff9274';
    const dark = '#061714';
    const font = Math.max(11, Math.min(15, h / 42)) * fontScale;
    const occupied = [], flags = [];
    // Deferred captions survive the circular clipping mask. Protect the
    // optical panel, scale, moving needles and station marks before choosing
    // positions. Only the label is elided when discovery names get crowded.
    function reserve(x, y, width, height, cost = 100) {
      if (x > w || y > h || x + width < 0 || y + height < 0) return;
      occupied.push({left: x, top: y, right: x + width, bottom: y + height, cost});
    }
    function keep(p, radius, cost) {
      reserve(p.x - radius, p.y - radius, radius * 2, radius * 2, cost);
    }
    for (const mask of state.masks) reserve(mask.x, mask.y, mask.width, mask.height, 10000);
    function stroke(color, thickness = 1, dash = []) {
      ctx.strokeStyle = color;
      ctx.lineWidth = thickness;
      ctx.setLineDash(dash);
      ctx.stroke();
      if (dash.length) ctx.setLineDash([]);
    }
    function join(vertices, start = true) {
      if (!vertices.length) return;
      if (start) ctx.moveTo(vertices[0].x, vertices[0].y);
      for (let i = 1; i < vertices.length; i++) ctx.lineTo(vertices[i].x, vertices[i].y);
    }
    function line(a, b, color, thickness, dash) {
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      stroke(color, thickness, dash);
    }
    function segment(a, b, color, thickness, dash, ideal = false) {
      ctx.beginPath();
      const path = polyline(v, a, b, ideal);
      join(path);
      stroke(color, thickness, dash);
      return path;
    }
    function keepPath(path, cost = 20) {
      let last = null;
      for (const p of path) {
        if (last) {
          const d = sub(p, last), n = Math.min(24, Math.ceil(norm(d) / 12));
          for (let k = 1; k < n; k++) keep(offset(last, d, k / n), 2, cost);
        }
        keep(p, 2, cost);
        last = p;
      }
    }
    function marker(p, radius, color, fill = dark) {
      keep(p, radius + 2);
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, TAU);
      ctx.fillStyle = fill;
      ctx.fill();
      stroke(color, 1.5 * ratio);
    }
    function letter(s, x, y, color, align = 'center', size = font) {
      ctx.font = '600 ' + size + 'px Consolas,"Microsoft YaHei UI",monospace';
      ctx.textAlign = align;
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = dark;
      ctx.lineWidth = 3;
      ctx.strokeText(s, x, y);
      ctx.fillStyle = color;
      ctx.fillText(s, x, y);
      const len = ctx.measureText(s).width;
      reserve(x - (align === 'center' ? len / 2 : 0) - 3, y - size * .62 - 2, len + 6, size * 1.24 + 4, 1000);
    }
    function flag(p, s, color, priority = 50, short = '') {
      if (p.x < -5 || p.x > w + 5 || p.y < -5 || p.y > h + 5) return;
      const chars = Array.from(s);
      flags.push({p, s: chars.length > 21 ? chars.slice(0, 20).join('') + '…' : s, color, priority, short});
    }
    function captions() {
      const margin = font * .62 + 2, d = Math.ceil(font * .55 + 6);
      for (const {p, s, color, priority, short} of flags.sort((a, b) => b.priority - a.priority)) {
        let best = null;
        for (const str of short ? [s, short] : [s]) {
          ctx.font = '600 ' + font + 'px Consolas,"Microsoft YaHei UI",monospace';
          const width = ctx.measureText(str).width;
          const positions = [
            [d, -d], [d, d], [-d - width, -d], [-d - width, d],
            [-width / 2, -1.7 * d], [-width / 2, 1.7 * d], [d + 4, 0], [-d - 4 - width, 0],
            [d, -2.5 * d], [-d - width, -2.5 * d], [d, 2.5 * d], [-d - width, 2.5 * d],
            [2.7 * d, -d], [-2.7 * d - width, -d], [2.7 * d, d], [-2.7 * d - width, d]
          ];
          for (let i = 0; i < positions.length; i++) {
            const x = p.x + positions[i][0], y = p.y + positions[i][1];
            if (x < 8 || x + width > w - 8 || y < margin + 5 || y > h - margin - 5) continue;
            let score = i + (str === s ? 0 : 30);
            for (const block of occupied) {
              if (x + width + 3 > block.left && x - 3 < block.right &&
                  y + margin > block.top && y - margin < block.bottom) score += block.cost;
            }
            if (!best || score < best.score) best = {score, x, y, str, width};
            if (score === 0) break;
          }
          if (best && best.score < 20) break;
        }
        if (!best || best.score >= (priority >= 90 ? 1000 : priority >= 60 ? 170 : 90)) continue;
        const {x, y, str, width} = best;
        const end = {x: clamp(p.x, x, x + width), y: clamp(p.y, y - margin, y + margin)};
        const delta = sub(end, p);
        if (norm(delta) > 1.6 * d) line(offset(p, unit(delta), 7), end, color, 0.8);
        letter(str, x, y, color, 'left');
      }
    }
    function arrow(p, dir, len, color, dashed = false) {
      const q = offset(p, dir, len), end = offset(q, dir, -6);
      keep(end, 5);
      keep(offset(p, dir, len / 2), 3, 45);
      const normal = {x: -dir.y, y: dir.x};
      line(p, q, dark, 4);
      line(p, q, color, 1.9 * ratio, dashed ? [3, 3] : []);
      ctx.beginPath();
      join([offset(end, normal, 3), q, offset(end, normal, -3)]);
      stroke(color, 2 * ratio);
    }
    function ellipse(x, y, radius) {
      ctx.beginPath();
      ctx.ellipse(x, y, radius, radius * squash, 0, 0, TAU);
    }
    function grid() {
      const field = ctx.createRadialGradient(w / 2, h * 0.45, 0, w / 2, h / 2, Math.hypot(w, h) * 0.58);
      field.addColorStop(0, highContrast ? '#0c211d' : '#173d34');
      field.addColorStop(0.65, '#0a211c');
      field.addColorStop(1, '#030b09');
      ctx.fillStyle = field;
      ctx.fillRect(0, 0, w, h);
      ctx.beginPath();
      const step = clamp(Math.round(Math.min(w, h) / 17), 18, 48);
      for (let x = (w / 2) % step; x < w; x += step) {
        ctx.moveTo(x, 0); ctx.lineTo(x, h);
      }
      for (let y = (h / 2) % step; y < h; y += step) {
        ctx.moveTo(0, y); ctx.lineTo(w, y);
      }
      stroke('#70bda212');
      ellipse(cx, cy, r + 4);
      stroke('#75caa532', 0.9);
      ellipse(cx, cy, r);
      ctx.fillStyle = '#05171296';
      ctx.fill();
      stroke(green, 1.4 * ratio);
      if (!v.hyper) {
        ctx.beginPath();
        for (let i = 0; i < 120; i++) {
          const u = polar(TAU * i / 120);
          ctx.moveTo(cx + u.x * r, cy + u.y * r);
          const radius = r + (i % 10 === 0 ? 9 : i % 5 === 0 ? 6 : 3);
          ctx.lineTo(cx + u.x * radius, cy + u.y * radius);
        }
        stroke('#83dbb789', 1);
        const labels = ['0', '+π/2', '−π', '−π/2'];
        for (let i = 0; i < 4; i++) {
          const u = polar(-PI / 2 * i);
          letter(labels[i], cx + (r + 19) * u.x, cy + (r + 18) * u.y, green, 'center', font * 0.86);
        }
      }
      const origin = project(ORIGIN);
      ctx.save();
      ellipse(cx, cy, r);
      ctx.clip();
      const n = v.hyper ? 32 : 24;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const u = polar(TAU * i / n);
        join(polyline(v, ORIGIN, scale(u, v.rim)));
      }
      stroke(v.hyper ? '#5bcb994e' : '#81d6b633', 0.9);
      let previous = -100;
      const end = v.hyper ? v.range : 4;
      for (let d = 0.5; d < end; d += 0.5) {
        const radius = r * (v.hyper ? Math.sinh(d) / Math.sinh(end) :
          v.mode === 'klein' ? Math.tanh(d) : Math.tanh(d / 2));
        const y = v.hyper ? cy + r * Math.cos(v.elevation) *
          (Math.cosh(end) - Math.cosh(d)) / Math.sinh(end) : cy;
        if (radius < 3 || (radius - previous < 4 && !Number.isInteger(d))) continue;
        ellipse(cx, y, radius);
        stroke(Number.isInteger(d) ? '#8ee7c370' : '#8ee7c340', 0.9, v.hyper ? [] : [2, 3]);
        if (Number.isInteger(d) && radius - previous > font && r - radius > 6) {
          letter(String(d), cx + radius * 0.26, y - radius * 0.966 * squash, '#8dc5ac', 'center', font * 0.83);
        }
        previous = radius;
      }
      if (v.hyper) {
        line(origin, {x: cx, y: cy}, '#9edec49c', 1.2, [3, 4]);
        letter('T', cx + 9, cy, green);
        for (let i = 0; i < 2; i++) {
          const p = scale(polar(i * PI / 2), v.rim);
          segment(ORIGIN, p, '#97eac88c', 1.2);
          const q = project(scale(p, 0.97));
          letter(i ? 'Y' : 'X', q.x, q.y - 8, green);
        }
      }
      marker(origin, 2, '#88bba2');
      ctx.restore();
    }
    function plotEcho() {
      const warm = highContrast ? '#fff9b2' : '#ffb992';
      for (let i = 0; i < echo.parts.length; i++) {
        const {a, b, leg, layer} = echo.parts[i];
        if (leg && !echo.winding) continue; // Ordinary reflection retraces its outward ray.
        const color = leg ? cyan : warm;
        segment(a, b, dark, 4.5 * ratio);
        keepPath(segment(a, b, color, 2.2 * ratio, leg ? [5, 3] : []));
        const mid = lerp(a, b, 0.5);
        if (norm(mid) <= v.rim && distance(mid, b) > EPS && norm(sub(project(a), project(b))) > 28) {
          const p = project(mid), dir = v.direction(mid, bearing(mid, b));
          const normal = {x: -dir.y, y: dir.x};
          const tip = offset(p, dir, 3), back = offset(p, dir, -4);
          ctx.beginPath();
          join([offset(back, normal, 4), tip, offset(back, normal, -4)]);
          stroke(color, 2 * ratio);
        }
        if (i && layer !== echo.parts[i - 1].layer) {
          for (const edge of [echo.parts[i - 1].b, a]) {
            if (norm(edge) > v.rim) continue;
            const center = project(edge);
            ctx.beginPath();
            ctx.arc(center.x, center.y, 5, 0, TAU);
            stroke(color, 1.7 * ratio);
          }
        }
      }
      if (norm(echo.origin) <= v.rim) {
        const o = project(echo.origin);
        ctx.beginPath();
        ctx.arc(o.x, o.y, 13, 0, TAU);
        stroke(warm, 1.6 * ratio, [3, 3]);
        keep(o, 14);
        flag(o, '敲击', warm, 86);
      }
      if (echo.bounce && norm(echo.bounce) <= v.rim) {
        const b = project(echo.bounce);
        marker(b, 4, warm, dark);
        flag(b, '反射', warm, 85);
      }
    }
    function floorPlan() {
      function locus(p, distanceH) {
        const e = v.circle(p, distanceH);
        ctx.beginPath();
        ctx.ellipse(e.x, e.y, e.rx, e.ry, e.angle, 0, TAU);
      }
      for (const mark of world.inlays) {
        if (mark.type === 'circle') {
          locus(mark.center, mark.radius);
          stroke(mark.style === 'chain' ? '#e8ba7f' : '#b4cc9e', 1.4 * ratio,
            mark.style === 'chain' ? [7, 2, 2, 2] : [3, 3]);
        } else if (mark.style === 'seam') {
          keepPath(segment(mark.a, mark.b, cyan, 2.6 * ratio, [9, 4]), 16);
          const mid = lerp(mark.a, mark.b, 0.5);
          if (norm(mid) <= v.rim) flag(project(mid), '同缝', cyan, 75);
        } else if (mark.style === 'wire') {
          segment(mark.a, mark.b, '#f5b986', 1.4 * ratio, [3, 3]);
        } else if (mark.style === 'scale') {
          segment(mark.a, mark.b, '#b4cc9e', 1.4 * ratio, [8, 2]);
        } else segment(mark.a, mark.b, '#75bda4a1', ratio);
      }
      for (const wall of world.walls) {
        const door = wall.material === 'door', thin = wall.solid === false;
        const path = polyline(v, wall.a, wall.b);
        keepPath(path, 18);
        ctx.beginPath();
        join(path);
        stroke(door ? '#c3624759' : '#6cffcb26', (door ? 8 : 6) * ratio);
        stroke(door ? red : thin ? '#7db697' : green, (door ? 3.5 : thin ? 1 : 2.2) * ratio, thin ? [4, 4] : []);
      }
      for (const e of world.entities) {
        if (v.hyper && norm(e.p) > v.rim) continue;
        const p = project(e.p);
        if (finite(e.radius) && e.radius > 0 && e.radius <= 5) {
          locus(e.p, e.radius);
          ctx.fillStyle = e.solid ? '#98d6ac33' : '#98d6ac12';
          ctx.fill();
          stroke('#98d6ac9d', 1);
        }
        if (e.interactive) {
          const s = 3 * ratio;
          keep(p, s + 1, 65);
          ctx.fillStyle = e.active ? brass : green;
          ctx.fillRect(p.x - s, p.y - s, 2 * s, 2 * s);
          ctx.strokeStyle = dark;
          ctx.lineWidth = 1;
          ctx.strokeRect(p.x - s, p.y - s, 2 * s, 2 * s);
        }
      }
      if (world.trail.length >= 2) {
        ctx.beginPath();
        for (let i = 1; i < world.trail.length; i++) {
          if (world.trail[i].breakBefore) continue;
          join(polyline(v, world.trail[i - 1], world.trail[i]));
        }
        stroke('#030f0ac0', 4.8);
        stroke(red, 1.9 * ratio);
      }
      if (echo) plotEcho();
      if (world.player && norm(world.player.p) <= v.rim) {
        const body = world.player;
        const p = project(body.p);
        keep(p, 10);
        const dir = v.direction(body.p, finite(body.yaw) ? body.yaw : 0);
        const perp = {x: -dir.y, y: dir.x}, back = offset(p, dir, -7);
        arrow(p, v.direction(body.p, finite(body.heading) ? body.heading : 0), 31, cyan);
        ctx.beginPath();
        join([offset(p, dir, 11), offset(back, perp, 7), offset(p, dir, -4), offset(back, perp, -7)]);
        ctx.closePath();
        ctx.fillStyle = ink;
        ctx.fill();
        stroke(dark, 1.5);
      }
    }
    function records() {
      if (seam?.exit) {
        // One colour and two rings mark the same point in the quotient.
        // The main amber AB reading always uses the caller's original lifts.
        for (const [p, edge] of [[points[0], seam.exit], [points[1], seam.entry]]) {
          segment(p, edge, dark, 5 * ratio);
          segment(p, edge, ink, 2.2 * ratio, [4, 4]);
          if (norm(edge) <= v.rim) marker(project(edge), 5.5, ink);
        }
      }
      for (const [index, mark] of world.found.entries()) {
        if (norm(mark.p) > v.rim) continue;
        const p = project(mark.p);
        ctx.beginPath();
        join([{x: p.x, y: p.y - 5}, {x: p.x + 5, y: p.y}, {x: p.x, y: p.y + 5}, {x: p.x - 5, y: p.y}]);
        ctx.closePath();
        stroke(ink, 1.4 * ratio);
        keep(p, 6);
        flag(p, label(mark.label, '记录'), ink, 40, String(index + 1).padStart(2, '0'));
      }
      for (const pin of world.pins) {
        if (norm(pin.p) > v.rim) continue;
        const p = project(pin.p);
        marker(p, 6, brass, '#231a0e');
        line({x: p.x - 8, y: p.y}, {x: p.x + 8, y: p.y}, brass, 1);
        line({x: p.x, y: p.y - 8}, {x: p.x, y: p.y + 8}, brass, 1);
        const sameLetter = LABELS.indexOf(pin.label);
        if (!points[sameLetter] || distance(points[sameLetter], pin.p) >= EPS) {
          flag(p, '钉 ' + label(pin.label, ''), brass, 64);
        }
      }
    }
    function experiment() {
      const {line: baseline, limits, candidate, foot, intersection} = parallel;
      keepPath(segment(...baseline, green, 2.6 * ratio, [], true));
      for (const ray of limits) keepPath(segment(...ray, cyan, 1.7 * ratio, [6, 5], true), 12);
      keepPath(segment(points[2], foot, ink, 1.4, [2, 3]), 10);
      keepPath(segment(...candidate, brass, 2.4 * ratio, [], true));
      if (!v.hyper) {
        for (const p of baseline) marker(project(p), 5, ink);
      }
      if (norm(foot) <= v.rim) {
        const f = project(foot);
        marker(f, 3, ink);
        flag(f, 'F', ink, 78);
      }
      if (intersection && norm(intersection) <= v.rim && distance(intersection, foot) > 0.001) {
        const x = project(intersection);
        marker(x, 4, dark, red);
        flag(x, '交点', red, 77);
      }
    }
    function circumference() {
      const [a, b, c] = points;
      const e = v.circle(a, circle.radius);
      // The projection is injective and reverses orientation because screen
      // y faces down. The ellipse parameter is not the intrinsic polar angle.
      function phase(p) {
        const d = sub(project(p), e);
        return Math.atan2((-d.x * Math.sin(e.angle) + d.y * Math.cos(e.angle)) / e.ry,
          (d.x * Math.cos(e.angle) + d.y * Math.sin(e.angle)) / e.rx);
      }
      ctx.save();
      ellipse(cx, cy, r);
      ctx.clip();
      ctx.beginPath();
      ctx.ellipse(e.x, e.y, e.rx, e.ry, e.angle, 0, TAU);
      ctx.fillStyle = '#7ee8bb0c';
      ctx.fill();
      stroke(green, 1.8 * ratio, [5, 4]);
      if (circle.fraction > 0) {
        const start = phase(b);
        ctx.beginPath();
        ctx.ellipse(e.x, e.y, e.rx, e.ry, e.angle, start,
          circle.fraction === 1 ? start - TAU : phase(circle.p), true);
        stroke(brass, 2.8 * ratio);
      }
      keepPath(segment(a, b, ink, 1.6));
      if (c) keepPath(segment(a, c, cyan, 1.5, [4, 3]), 12);
      keepPath(segment(a, circle.p, brass, 1.4, [5, 2]));
      ctx.restore();
      if (norm(b) <= v.rim) arrow(project(b), v.direction(b, 0), 30, ink, true);
      if (norm(circle.p) <= v.rim) {
        const p = project(circle.p);
        arrow(p, v.direction(circle.p, circle.yaw), 42, brass);
        marker(p, 4, dark, brass);
      }
    }
    function triangle() {
      if (points.length < 2) return;
      if (points.length === 3 && points.every(p => norm(p) <= v.rim)) {
        ctx.beginPath();
        points.forEach((p, i) => join(polyline(v, p, points[(i + 1) % 3]), i === 0));
        ctx.closePath();
        ctx.fillStyle = '#fdbe5522';
        ctx.fill();
        const [a, b, c] = points;
        const start = bearing(b, a), delta = wrap(bearing(b, c) - start);
        const radius = Math.tanh(Math.min(0.12, distance(b, a) * 0.16, distance(b, c) * 0.16));
        ctx.beginPath();
        const vertex = project(b);
        ctx.moveTo(vertex.x, vertex.y);
        for (let i = 0; i <= 30; i++) {
          const p = translate(b, scale(polar(start + i / 30 * delta), radius));
          if (valid(p)) {
            const q = project(p);
            ctx.lineTo(q.x, q.y);
          }
        }
        ctx.closePath();
        ctx.fillStyle = '#ffbe5b56';
        ctx.fill();
        stroke(brass, 1.1);
      }
      const n = points.length === 3 ? 3 : 1;
      for (let i = 0; i < n; i++) {
        const a = points[i], b = points[(i + 1) % points.length];
        keepPath(segment(a, b, brass, 1.95 * ratio));
        const m = lerp(a, b, 0.5);
        if (norm(m) <= v.rim && norm(sub(project(a), project(b))) > 50) {
          const p = project(m), dir = v.direction(m, bearing(m, b));
          const normal = {x: -dir.y, y: dir.x}, back = offset(p, dir, -5);
          ctx.beginPath();
          join([offset(back, normal, 3.5), offset(p, dir, 2), offset(back, normal, -3.5)]);
          stroke(brass, 1.7);
        }
      }
      const a = points[0];
      if (norm(a) <= v.rim) arrow(project(a), v.direction(a, 0), 30, ink, true);
      const t = trace(points, fraction);
      if (norm(t.p) <= v.rim) {
        const p = project(t.p);
        arrow(p, v.direction(t.p, t.yaw), 41, brass);
        marker(p, 4, dark, brass);
      }
    }
    function terminals() {
      for (let i = 0; i < points.length; i++) {
        if (norm(points[i]) > v.rim) continue;
        const p = project(points[i]);
        marker(p, i === selection ? 6 : 5, brass, i === selection ? brass : dark);
        if (i === selection) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 9.5, 0, TAU);
          stroke(brass, 1.1, [3, 3]);
        }
        flag(p, LABELS[i], brass, 100);
      }
    }
    function cursor() {
      if (!hover) return;
      const {point, pixel, name} = hover;
      let caption = name;
      if (point && points.length > 0 && points.length < 3 && points.every(a => distance(a, point) >= EPS)) {
        if (points.length === 1) {
          segment(points[0], point, brass, 1.2, [4, 4]);
          caption = 'AB ≈ ' + number(distance(points[0], point));
        } else if (!circle) {
          segment(points[0], point, brass, 1.2, [4, 4]);
          segment(points[1], point, brass, 1.2, [4, 4]);
          caption = '∠B ≈ ' + rad(angle(points[0], points[1], point));
        } else segment(points[0], point, cyan, 1.2, [4, 4]);
        if (name) caption = name + ' · ' + caption;
      }
      if (point || hover.keyboard) {
        const p = point ? project(point) : pixel;
        const color = point ? ink : red;
        for (let k = 0; k < 4; k++) {
          const u = polar(k * PI / 2);
          line(offset(p, u, 5), offset(p, u, 13), color, 1.2);
        }
        if (name) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 7.5, 0, TAU);
          stroke(color, 1.1);
        }
        if (caption) flag({x: p.x + 5, y: p.y - 10}, caption, color, 90);
      }
    }
    // Klein chords and a tilted upper sheet do not preserve visual angles.
    // A small, unprojected tangent dial fits in the empty instrument margin.
    function tangentDial() {
      const spare = w - (cx + r);
      const radius = Math.min(77, spare * 0.34, h * 0.114);
      if (incomplete || radius < 44 * fontScale || (!world.player && points.length < 2)) return;
      let start = 0, delta, title, label, color = ink, color2 = brass;
      if (echo) {
        start = echo.yaw;
        delta = wrap(echo.angle - start);
        title = '敲击时方位';
        label = '回线偏角';
        color2 = highContrast ? '#fff9b2' : '#ffb992';
      } else if (circle) {
        delta = circle.yaw;
        title = '圆周针';
        label = '针向';
      } else if (parallel) {
        start = parallel.normal;
        delta = parallel.alpha;
        title = 'C 点试线';
        label = '偏角';
      } else if (points.length >= 2) {
        delta = trace(points, fraction).yaw;
        title = '测量针';
        label = '针向';
      } else {
        start = finite(world.player.heading) ? world.player.heading : 0;
        delta = wrap((finite(world.player.yaw) ? world.player.yaw : 0) - start);
        title = '随身平移针';
        label = '视向差';
        color = cyan;
        color2 = ink;
      }
      const p = {x: w - Math.min(spare / 2, 1.48 * radius + 17), y: 2 * font + radius + 23};
      keep(p, radius + 5, 10000);
      const ray = (theta, k) => offset(p, polar(-theta), k * radius);
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, TAU);
      ctx.fillStyle = '#05130fba';
      ctx.fill();
      stroke('#7cccac78');
      ctx.beginPath();
      for (let i = 0; i < 48; i++) {
        const angle = TAU * i / 48;
        join([ray(angle, i % 4 ? 0.93 : 0.86), ray(angle, 0.99)]);
      }
      stroke('#9edfc274');
      line(ray(0, -0.84), ray(0, 0.84), '#b4efd944', 1, [1, 4]);
      line(ray(PI / 2, -0.84), ray(PI / 2, 0.84), '#b4efd944', 1, [1, 4]);
      letter('局部标架　' + title, p.x, p.y - radius - font - 8, green, 'center', font * 0.9);
      const upperRight = [start, start + delta].some(a => Math.cos(a) > .87 && Math.sin(a) > .015);
      letter('+x', p.x + radius * 0.69, p.y + (upperRight ? 1 : -1) * Math.max(10, font), green, 'center', font * 0.8);
      if (parallel) {
        for (const sign of [-1, 1]) line(p, ray(start + sign * parallel.limit, 0.91), cyan, 1.1, [4, 3]);
      }
      if (Math.abs(delta) > 0.003) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius * 0.44, -start, -start - delta, delta > 0);
        stroke(color2, 1.3);
      }
      arrow(p, polar(-start), radius * 0.74, color, true);
      arrow(p, polar(-start - delta), radius * 0.94, color2);
      marker(p, 3, green, dark);
      letter(label + ' ' + rad(delta), p.x, p.y + radius + font + 6, color2, 'center', font * 0.9);
    }
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    grid();
    ctx.save();
    ellipse(cx, cy, r);
    ctx.clip();
    floorPlan();
    ctx.restore();
    records();
    if (incomplete) {
      if (points.length >= 2) segment(points[0], points[1], green, 2);
    } else if (circle) circumference();
    else if (parallel) experiment();
    else triangle();
    terminals();
    cursor();
    tangentDial();
    captions();
  }

  // The view controller below owns only its subtree. A host can load this
  // file in Node to test the equations without a renderer or a DOM.
  const mounts = new WeakMap();
  function mount(root, options = {}) {
    const doc = root?.ownerDocument;
    if (!doc || typeof root.appendChild !== 'function') throw new TypeError('Expected a DOM container');
    const win = doc.defaultView || global;
    const lab = !!options.laboratory;
    const liveAvailable = !lab && typeof options.onLiveChange === 'function';
    const read = () => snapshot(options.getSnapshot?.(), lab);
    let world = read();
    mounts.get(root)?.destroy();
    const previousFocus = doc.activeElement;
    const shell = doc.createElement('section');
    shell.className = 'fp-instrument';
    shell.setAttribute('role', 'dialog');
    shell.setAttribute('aria-modal', 'true');
    shell.setAttribute('aria-label', lab ? '几何实验室' : '世界观察仪');
    shell.innerHTML = markup; // static template only. All scene strings use textContent.
    const indexed = attribute => Object.fromEntries(Array.from(shell.querySelectorAll('[' + attribute + ']'),
      el => [el.getAttribute(attribute), el]));
    const ui = indexed('data-fi'), buttons = indexed('data-do'), panes = indexed('data-pane');
    const canvas = shell.querySelector('canvas'), scroll = shell.querySelector('.fi-scroll');
    const covers = ['.fi-etch', '.fi-legend', '.fi-zoom'].map(name => shell.querySelector(name));
    const ctx = canvas.getContext('2d', {alpha: false});
    const history = [], listeners = [];
    let points = distinct(options.initialPoints);
    if (lab && !points.length) points = SPECIMEN.map(copy);
    let selected = points.length - 1, page = 'readout', fraction = 1, incline = PI / 4, sweep = 1;
    let editing = -1, live = false, recordKey = '';
    let echoKey = '', echoIndex = 0, echoVisible = true, echo = null;
    let masks = [], maskKey = '';
    let draft = null, drag = null, hover = null, frame = null, observer = null, disposed = false;
    let view = null, width = 0, height = 0, factor = 1, highContrast = false;
    const lens = {mode: 'poincare', zoom: 1, panX: 0, panY: 0, rotation: -0.31, elevation: 0.94, range: 2};
    const write = (name, value) => {
      if (ui[name].textContent !== value) ui[name].textContent = value;
    };
    // Only committed point changes announce a measurement. A dragged point can
    // redraw the numerical displays at the display refresh rate.
    const say = (message, measured = false) => {
      const data = measured && points.length >= 2 ? survey(points) : null;
      write('status', message);
      write('spoken', data ? ' AB 地面距离 ' + metric(data.distance) +
        (data.angles ? '，角 ABC ' + rad(data.angle) + '，面积 ' + metric(data.area) : '') : '');
    };
    const pressed = (name, down) => {
      if (buttons[name].getAttribute('aria-pressed') !== String(down)) {
        buttons[name].setAttribute('aria-pressed', String(down));
      }
    };
    const on = (el, type, handler, opts) => {
      el.addEventListener(type, handler, opts);
      listeners.push(() => el.removeEventListener(type, handler, opts));
    };
    const getPoints = () => points.map(copy);
    const fitRange = () => {
      let max = lab ? 1.8 : 2;
      const include = (p, extra = 0) => { max = Math.max(max, distance(ORIGIN, p) + extra); };
      for (const p of [...points, ...world.trail]) include(p);
      if (page === 'circle' && points.length >= 2) {
        const extent = distance(ORIGIN, points[0]) + distance(points[0], points[1]);
        if (extent <= 12) max = Math.max(max, extent);
      }
      if (world.player) include(world.player.p);
      for (const item of [...world.found, ...world.pins, ...world.entities]) {
        include(item.p, finite(item.radius) ? Math.max(0, item.radius) : 0);
      }
      for (const m of [...world.walls, ...world.inlays]) {
        if (m.type === 'circle') include(m.center, m.radius);
        else { include(m.a); include(m.b); }
      }
      lens.range = Math.min(12, Math.ceil((max + 0.12) * 4) / 4);
    };
    function applyFrame() {
      if (!width || !height) return;
      // At unity zoom keep the ±π/2 labels clear of the inside focus ring,
      // including the 140% font on a compact 640×360 display.
      const scaleMargin = lens.mode === 'hyperboloid' ? 23 : 25 + 6 * factor + (width <= height ? 4 : 0);
      const margin = Math.min(48, Math.max(scaleMargin, Math.min(width, height) * 0.068));
      const parameters = {width, height, margin, ...lens};
      const fresh = camera(parameters);
      const x = clamp(lens.panX, -fresh.radius, fresh.radius);
      const y = clamp(lens.panY, -fresh.radius * fresh.squash, fresh.radius * fresh.squash);
      if (x !== lens.panX || y !== lens.panY) {
        lens.panX = x; lens.panY = y;
        view = camera({...parameters, panX: x, panY: y});
      } else view = fresh;
    }
    function resize() {
      if (disposed) return;
      maskKey = '';
      const bounds = canvas.getBoundingClientRect();
      const w = Math.round(bounds.width), h = Math.round(bounds.height);
      if (w < 1 || h < 1) return;
      if (width && height) {
        lens.panX *= w / width; lens.panY *= h / height;
      }
      width = w; height = h;
      const density = Math.min(2, win.devicePixelRatio || 1, 8192 / Math.max(w, h), Math.sqrt(8000000 / (w * h)));
      const bx = Math.max(1, Math.round(w * density)), by = Math.max(1, Math.round(h * density));
      if (canvas.width !== bx) canvas.width = bx;
      if (canvas.height !== by) canvas.height = by;
      hover = null;
      applyFrame();
      invalidate();
    }
    function resetView() {
      cancelDrag();
      fitRange();
      Object.assign(lens, {zoom: 1, panX: 0, panY: 0, rotation: -0.31, elevation: 0.94});
      applyFrame();
      invalidate();
    }
    function zoomBy(factor, pixel = {x: width / 2, y: height / 2}) {
      if (!view) return;
      const zoom = clamp(lens.zoom * factor, 0.65, 12), ratio = zoom / lens.zoom;
      lens.panX += (pixel.x - view.cx) * (1 - ratio);
      lens.panY += (pixel.y - view.cy) * (1 - ratio);
      lens.zoom = zoom;
      hover = null;
      applyFrame();
      invalidate();
    }
    function records() {
      function fill(container, name, values, empty) {
        const current = container.contains(doc.activeElement) ? doc.activeElement.textContent : null;
        let replacement = null;
        container.replaceChildren();
        if (!values.length) container.textContent = empty;
        values.forEach((m, i) => {
          const button = doc.createElement('button');
          button.type = 'button';
          button.setAttribute('data-do', name + '-' + i);
          const title = label(m.label, '测点 ' + (i + 1));
          button.textContent = name === 'pin' ? '钉 ' + title + (finite(m.z) ? '　z ' + number(m.z) : '') :
            String(i + 1).padStart(2, '0') + '　' + title;
          container.appendChild(button);
          if (current && button.textContent === current) replacement = button;
        });
        if (current) (replacement || buttons.log).focus({preventScroll: true});
      }
      fill(ui.pins, 'pin', world.pins, '尚未布钉');
      fill(ui.found, 'found', world.found, '本区暂无记录');
      write('pin-count', String(world.pins.length));
      write('found-count', String(world.found.length));
      const pinText = [];
      for (let i = 1; i < world.pins.length; i++) {
        const a = world.pins[i - 1], b = world.pins[i];
        const pair = '钉 ' + LABELS[i - 1] + LABELS[i];
        const reading = d => number(d) + (finite(a.z) && finite(b.z) ? '　空间 ' + number(Math.hypot(d, b.z - a.z)) : '');
        if (world.period) {
          pinText.push(pair + ' 柱面最短 ' + reading(cyclicDistance(a.p, b.p, world.period).distance));
        }
        pinText.push(pair + (world.period ? ' 图内直连 ' : ' 地面 ') + reading(distance(a.p, b.p)));
      }
      write('product', pinText.join('\n'));
      ui.product.hidden = !pinText.length;
    }
    function selectEcho(index, announce = true) {
      const probe = world.probe, count = probe?.returns.length || 0;
      echo = null;
      ui.echo.hidden = !probe;
      if (!probe) return;
      const p = probe.origin;
      write('echo-pos', 'P ' + number(p.x, 4) + '  ' + number(p.y, 4));
      ui['echo-controls'].hidden = !count;
      buttons['echo-show'].hidden = !count;
      if (!count) {
        write('echo-note', '水平量程 ' + metric(probe.range) + ' 内未记录到回线。');
        return;
      }
      echoIndex = (index + count) % count;
      const r = probe.returns[echoIndex];
      echo = echoPath(probe, r, world.period);
      const kind = r.kind === 'loop' ? '直接绕返' : '墙面反射';
      const winding = r.winding ? '　' + (r.winding > 0 ? '+' : '−') + Math.abs(r.winding) + ' 圈' : '';
      const tag = kind + winding;
      const label = (echoIndex + 1) + ' / ' + count;
      const description = '第 ' + (echoIndex + 1) + ' 条，' + tag + '，水平总程 ' + metric(r.length);
      write('echo-name', tag);
      write('echo-count', label);
      write('echo-length', metric(r.length));
      write('echo-angle', rad(wrap(r.angle)));
      write('echo-delay', metric(r.delay) + ' s');
      const note = !echo ? '回线未通过图幅校验，仅列读数。' :
        !echoVisible ? '回线已隐藏。' :
        r.kind === 'loop' ? '橙线绕回敲击点，没有墙面反射。' :
        !r.winding ? '往返重合。橙线表示单程。' : '橙线从敲击点到墙面，蓝虚线折回。';
      write('echo-note', note + '延时按总程 ÷ 8 演示。');
      ui['echo-index'].max = String(count);
      ui['echo-index'].value = String(echoIndex + 1);
      ui['echo-index'].disabled = buttons['echo-prev'].disabled = buttons['echo-next'].disabled = count < 2;
      ui['echo-index'].setAttribute('aria-valuetext', description);
      buttons['echo-loop'].hidden = !probe.returns.some(row => row.kind === 'loop');
      buttons['echo-bounce'].disabled = !echo?.bounce;
      buttons['echo-show'].disabled = !echo;
      pressed('echo-show', !!echo && echoVisible);
      if (announce) say(description);
    }
    function syncWorld(refit = true) {
      const {settings} = world;
      factor = finite(settings.fontScale) ? clamp(settings.fontScale, 0.9, 1.4) : 1;
      highContrast = !!settings.highContrast;
      if (shell.style.getPropertyValue?.('--fi-scale') !== String(factor)) {
        shell.style.setProperty('--fi-scale', String(factor));
      }
      shell.classList.toggle('fi-contrast', highContrast);
      shell.classList.toggle('fi-quiet', !!settings.reducedMotion);
      write('scene', lab ? '实验底片　/　K = −1' : world.title + (world.period ? '　/　单个基本域' : ''));
      buttons.live.hidden = ui['live-help'].hidden = !liveAvailable || !world.player;
      buttons.import.disabled = !world.pins.length;
      const caption = world.pins.length ? '取 ' + world.pins.length + ' 枚钉' : '取测量钉';
      if (buttons.import.textContent !== caption) buttons.import.textContent = caption;
      buttons.player.disabled = !world.player;
      // A live walk can update the route without rebuilding the focused
      // controls or changing the current magnification every 50 ms.
      const key = JSON.stringify([world.pins, world.found].map(marks =>
        marks.map(m => [label(m.label, ''), m.p.x, m.p.y, finite(m.z) ? m.z : null])));
      if (recordKey !== key + '/' + world.period) {
        records();
        recordKey = key + '/' + world.period;
      }
      const nextEchoKey = world.probe ? JSON.stringify(world.probe) + '/' + world.period : '';
      if (nextEchoKey !== echoKey) {
        echoKey = nextEchoKey;
        echoVisible = true;
        selectEcho(0, false);
      }
      if (refit) fitRange();
    }
    function linkReadout(pts) {
      const active = pts[selected];
      const p = active || hover?.point || world.player?.p || ORIGIN;
      write('target', active ? LABELS[selected] + ' 坐标' :
        hover?.point ? '准星坐标' : world.player ? '当前位置' : '原点坐标');
      const f = x => Math.abs(x) >= 10000 ? x.toExponential(2) : number(x, Math.abs(x) >= 100 ? 1 : 3);
      const xy = q => {
        const x = number(q.x, 4), y = number(q.y, 4);
        return valid({x: Number(x), y: Number(y)}) ? x + '  ' + y : q.x + '  ' + q.y;
      };
      const h = hyperboloid(p);
      write('p', xy(p)); write('k', xy(klein(p)));
      write('h', [h.x, h.y, h.t].map(f).join('  '));
      for (let i = 0; i < LABELS.length; i++) {
        buttons[LABELS[i]].disabled = i >= pts.length;
        pressed(LABELS[i], i === selected);
      }
    }
    function circleReadout(pts) {
      if (page !== 'circle') return null;
      const [a, b] = pts;
      const extent = b ? distance(ORIGIN, a) + distance(a, b) : 0;
      ui['circle-values'].hidden = !b || extent > 12;
      if (!b || extent > 12) {
        write('circle-note', b ? '圆超出仪器量程。请缩小半径或将圆心移近原点。' : '请标出圆心 A 和圆周上的 B。');
        return null;
      }
      const trial = sweepCircle(a, b, sweep);
      write('radius', metric(trial.radius));
      write('perimeter', metric(trial.perimeter));
      write('disk-area', metric(trial.area));
      write('growth', number(trial.perimeter / (TAU * trial.radius)) + ' ×');
      write('accumulated', rad(trial.accumulated));
      write('circle-yaw', rad(trial.yaw));
      write('arc-length', '弧长 ' + number(trial.length));
      ui.sweep.value = String(Math.round(1000 * sweep));
      ui.sweep.setAttribute('aria-valuetext', '弧长 ' + number(trial.length) + '，针向 ' + rad(trial.yaw));
      buttons['to-c'].disabled = pts.length < 3;
      write('circle-note', view?.hyper && extent > lens.range ? '圆超出图幅。按 R 重设上叶范围。' :
        '针向以庞加莱图的 +x 为零。部分圆弧的累计转角包含始末标架的方向差。');
      return trial;
    }
    function readout(pts, seam) {
      const data = pts.length >= 2 ? survey(pts) : null;
      write('distance', data ? metric(data.distance) : '—');
      write('angle', data?.angles ? rad(data.angle) : '—');
      ui.triangle.hidden = !data?.angles;
      ui.route.hidden = lab || !world.player || !!data?.angles;
      ui.carry.hidden = !data;
      if (data?.angles) {
        write('remaining', metric(data.sides[1]) + ' / ' + metric(data.sides[2]));
        write('sum', rad(data.sum));
        write('area', metric(data.area));
      }
      if (!ui.route.hidden) {
        write('travel', number(world.travel));
        write('heading', finite(world.player.heading) ? rad(wrap(world.player.heading)) : '—');
      }
      ui.telemetry.hidden = lab || !world.player;
      if (page === 'log' && world.player) {
        write('travel-log', number(world.travel));
        write('yaw-log', finite(world.player.yaw) ? rad(wrap(world.player.yaw)) : '—');
        write('heading-log', finite(world.player.heading) ? rad(wrap(world.player.heading)) : '—');
      }
      if (data) {
        const tick = trace(pts, fraction);
        write('path', data.angles ? '平移针　ABCA' : '平移针　AB');
        write('delta', rad(tick.delta));
        write('progress', number(tick.length) + ' / ' + number(data.length));
        write('end', data.angles ? '回到 A' : 'B');
        ui.fraction.value = String(Math.round(1000 * fraction));
        ui.fraction.setAttribute('aria-valuetext', number(tick.length) + '，方向变化 ' + rad(tick.delta));
      }
      let tip = [
        '点取起点 A。靠近墙角与标记时自动吸附。',
        '再点 B，测出两点之间的地面距离。',
        '加入 C 测量 ∠ABC。拖动滑尺，看金针沿 AB 平移。',
        '拖动滑尺，比较回到 A 时的金针与白色初始针。'
      ][pts.length];
      if (lab && data?.angles) {
        tip = Math.max(...data.angles) > PI - 1e-5 ? '三点近乎共线。拖开顶点，观察针向变化。' :
          data.area < 1e-7 ? '面积很小。拉开测点，再观察平移针。' :
          '完整回路偏转 ' + rad(data.transport) + '。反向再走一圈，面积与偏转各有什么变化？';
      }
      if (world.period) tip = '按当前基本域直连，不取跨缝捷径。柱面参考值见记录。';
      write('instructions', tip);
      ui.cylinder.hidden = !world.period;
      if (world.period && page === 'log') {
        write('cylinder', '两段青色虚线是同一条缝，周期 ' + number(world.period) + '。' +
          (seam ? '测点 AB 在无墙柱面上的最短距离为 ' + number(seam.distance) + '。' : '') +
          (seam?.tie ? '两支读数等长，取过缝较少的一支。' : '') +
          (seam?.exit ? '白色虚线示跨缝最短线，两个白圈是同一点。' : '') +
          '轨迹在缝处分段，断点间不计长度。');
      }
      linkReadout(pts);
      if (page !== 'parallel') return null;
      const trial = pts.length < 3 ? null : parallels(...pts, incline);
      ui['parallel-values'].hidden = !trial;
      if (!trial) {
        write('explain', '请标出 A、B，再把 C 放在线 AB 外。');
        return null;
      }
      write('foot', metric(trial.distance));
      write('limit', rad(trial.limit));
      write('alpha', rad(trial.alpha));
      ui.inclination.value = String(Math.round(trial.alpha * 2000 / PI));
      ui.inclination.setAttribute('aria-valuetext', rad(trial.alpha));
      for (const t of ['left', 'right', 'zero']) pressed(t, incline === (t === 'zero' ? 0 : t));
      const result = {
        limiting: ['极限平行　|θ| = Π', '恰好共用一个理想端点。该端点不属于地面。'],
        intersecting: ['相交　|θ| < Π', '两线在有限处相交。靠近临界角时，交点可能超出视窗。'],
        ultra: ['超平行　|θ| > Π', '两线既无交点，也没有共同的理想端点。']
      }[trial.kind];
      write('classification', result[0]);
      write('explain', result[1] + '　Π = 2 atan(exp(−CF))');
      return trial;
    }
    function redraw() {
      frame = null;
      if (disposed) return;
      const prior = doc.activeElement;
      const wasInside = shell.contains(prior);
      const pts = draft || points;
      const seam = page === 'log' && world.period && pts.length >= 2 ? cyclicTrace(pts[0], pts[1], world.period) : null;
      const parallel = readout(pts, seam), circle = circleReadout(pts);
      for (const mode of MODES) pressed(mode, mode === lens.mode);
      for (const name of Object.keys(panes)) {
        panes[name].hidden = name !== page;
        pressed(name, name === page);
      }
      const zoom = number(lens.zoom, 1) + '×';
      if (buttons.fit.textContent !== zoom) buttons.fit.textContent = zoom;
      buttons.minus.disabled = lens.zoom <= 0.65;
      buttons.plus.disabled = lens.zoom >= 12;
      buttons.undo.disabled = !history.length;
      buttons.clear.disabled = !points.length;
      buttons.reverse.disabled = points.length < 3;
      const reverse = page === 'readout' ? '反向巡迹' : '交换 B、C';
      if (buttons.reverse.textContent !== reverse) buttons.reverse.textContent = reverse;
      if (wasInside && (prior.disabled || prior.closest?.('[hidden]'))) buttons[page].focus();
      const small = width < 490 * factor;
      const projection = lens.mode === 'hyperboloid' ? '上叶　r ≤ ' + number(lens.range, 2) :
        lens.mode === 'klein' ? '弦为测地线' : '保角投影';
      write('projection', live ? '实走　/　' + projection : projection);
      write('legend', page === 'circle' ? (small ? '青线 AC　金弧已行' : '青线 AC　金弧 已行　金针 平移') :
        page === 'parallel' ? (small ? '青线 AB　金线试验' : '青线 AB　虚线 极限　金线 试验') : lab ?
        '白针 初向　金针 平移' : page === 'log' && echo && echoVisible ? (small ? '虚圈 敲击　橙线 回线' :
          '虚圈 敲击时位置　橙线 由此出发') : small ? '△视向　蓝针　橙迹' : '△ 视向　蓝针 平移　橙迹　◇ 发现');
      if (ctx && view) {
        const nextMaskKey = [factor, ui.scene.textContent, ui.projection.textContent, ui.legend.textContent, zoom].join('/');
        if (maskKey !== nextMaskKey) {
          maskKey = nextMaskKey;
          const box = canvas.getBoundingClientRect();
          masks = covers.filter(Boolean).map(el => el.getBoundingClientRect())
            .filter(rect => rect.height < height * .75)
            .map(rect => ({x: rect.left - box.left, y: rect.top - box.top, width: rect.width, height: rect.height}));
        }
        ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
        plot(ctx, view, {world, points: pts, selection: selected, fraction, parallel, circle, seam, page, hover,
          masks, echo: page === 'log' && echoVisible ? echo : null, highContrast, scale: factor});
      }
    }
    function invalidate() {
      if (disposed || frame !== null) return;
      if (win.requestAnimationFrame) frame = win.requestAnimationFrame(redraw);
      else redraw();
    }
    function change(next, message, notify = true, focus = next.length - 1) {
      if (next.length > 3 || distinct(next).length !== next.length) {
        say('测点过于接近，请另选一点。');
        return;
      }
      if (samePoints(points, next)) {
        say('测点未变。');
        return;
      }
      if (history.length === 40) history.shift();
      history.push({points: getPoints(), selected});
      points = next.map(copy);
      selected = focus;
      fraction = 1;
      hover = null;
      say(message, true);
      invalidate();
      if (notify && points.length >= 2) {
        options.onMeasure?.({...survey(points), mode: lens.mode, sceneId: world.id, laboratory: lab});
      }
    }
    function place(p, index) {
      if (!valid(p) || norm(p) > Math.tanh(6)) {
        say('请在量程内标点，理想边界没有有限读数。');
        return;
      }
      const i = index ?? (points.length < 3 ? points.length : selected);
      const next = getPoints();
      next[i] = p;
      const msg = i < points.length ? '已移动 ' + LABELS[i] + '。' :
        ['已标 A。请标 B。', '已连接 AB。再标 C 测角。', '已闭合三角形。拖动任一顶点可重测。'][i];
      change(next, msg, true, i);
    }
    function select(i) {
      if (!points[i]) return;
      selected = i;
      say('已选 ' + LABELS[i] + (points.length < 3 ? '。拖动测点可调整位置。' : '。点空白处可移动该点。'));
      if (editing >= 0) beginEntry(i);
      invalidate();
    }
    function endEntry() {
      editing = -1;
      ui.editor.hidden = true;
      ui.entry.value = '';
      ui.entry.setAttribute('aria-invalid', 'false');
      buttons.manual.setAttribute('aria-expanded', 'false');
    }
    function beginEntry(i = points.length < 3 ? points.length : selected) {
      editing = i;
      const mode = lens.mode;
      const prompt = mode === 'hyperboloid' ? 'H　X, Y　自动算 T' : (mode === 'klein' ? 'K' : 'P') + '　x, y';
      write('entry-title', LABELS[i] + '　/　' + prompt);
      ui.editor.hidden = false;
      buttons.manual.setAttribute('aria-expanded', 'true');
      const p = points[i];
      if (p) {
        const q = modelPoint(mode, p);
        ui.entry.value = q.x + ', ' + q.y;
      } else ui.entry.value = '';
      ui.entry.setAttribute('aria-invalid', 'false');
      ui.entry.focus();
      ui.entry.select?.();
      shell.querySelector('.fi-link')?.scrollIntoView?.({block: 'start', inline: 'nearest'});
      say('输入两个坐标，按回车确认。点字母可改已有测点。');
    }
    function submitEntry() {
      if (editing < 0) return;
      const p = parsePosition(lens.mode, ui.entry.value, points[editing]);
      if (!p || points.some((q, i) => i !== editing && distance(p, q) < EPS)) {
        say(p ? '不能与其他测点重合。' : '需要两个有效数值。P、K 须在单位盘内，距原点最多 12。');
        ui.entry.setAttribute('aria-invalid', 'true');
        ui.entry.focus({preventScroll: true});
        return;
      }
      const i = editing;
      endEntry();
      place(p, i);
      if (disposed) return;
      if (view) {
        const pix = view.project(p);
        if (norm(p) > view.rim || pix.x < 0 || pix.x > width || pix.y < 0 || pix.y > height) resetView();
      }
      scroll.scrollTop = 0;
      canvas.focus({preventScroll: true});
    }
    function action(name) {
      if (disposed) return;
      if (name === 'close') {
        if (options.onClose) options.onClose();
        else destroy();
        return;
      }
      cancelDrag();
      if (editing >= 0 && !LABELS.includes(name) && !['manual', 'submit'].includes(name)) endEntry();
      if (name === 'live' && liveAvailable && world.player) {
        live = !live;
        pressed('live', live);
        write('live-label', live ? '停步' : '实走');
        buttons.live.title = live ? '停步测绘 [V]' : '实走模式，方向键行走与转向 [V]';
        shell.classList.toggle('fi-running', live);
        canvas.setAttribute('aria-label', live ?
          '实走测绘。方向键控制行走与转向，V 停步，G 标记当前位置，T 转到仪表。' :
          '地面测绘。按方向键移动准星，回车落点。按 T 转到仪表，按问号查看操作。');
        say(live ? '实走中　↑↓ 前后走　←→ 转向　V 停步' : '已停步。方向键移动准星，回车落点。');
        canvas.focus({preventScroll: true});
        options.onLiveChange(live);
        if (!live) refresh();
      } else if (name === 'manual') {
        if (editing >= 0) {
          endEntry();
          canvas.focus({preventScroll: true});
          say('已退出录入。');
        } else beginEntry();
      } else if (name === 'submit') submitEntry();
      else if (MODES.includes(name)) {
        lens.mode = name;
        resetView();
        say(name === 'hyperboloid' ? '空白处拖动旋转。右键拖动平移。' : '测点保持不变。拖动空白平移，滚轮缩放。');
      } else if (Object.prototype.hasOwnProperty.call(panes, name)) {
        if (buttons[name].hidden) return;
        const refit = view?.hyper && (name === 'circle' || page === 'circle');
        page = name;
        if (refit) resetView();
        scroll.scrollTop = 0;
        say(name === 'circle' ? '拖动 B 改变半径，滑动金针测弧长与转角。' :
          name === 'parallel' ? '拖动 C 或拨动滑尺，观察金线与青线。' :
          name === 'log' ? (world.probe?.returns.length ? '[ ] 切换回线。点敲击时位置可标点。' : '选取记录可将位置填入测点。') :
          '点取测点，或拖动已有字母。');
      } else if (LABELS.includes(name)) select(LABELS.indexOf(name));
      else if (name === 'plus') zoomBy(1.25);
      else if (name === 'minus') zoomBy(0.8);
      else if (name === 'fit') resetView();
      else if (name === 'player' && world.player) place(world.player.p);
      else if (name === 'clear') change([], '测点已清空。撤销可恢复。', false);
      else if (name === 'undo' && history.length) {
        const prior = history.pop();
        points = prior.points;
        selected = prior.selected;
        fraction = 1;
        say('已撤销上次标点。', true);
      } else if (name === 'import' && world.pins.length) {
        const next = distinct(world.pins.map(pin => pin.p));
        change(next, next.length < world.pins.length ? '已合并地面重合的钉。空间距离见记录。' :
          '已取 ' + next.length + ' 枚钉的地面投影。');
        page = 'readout';
        scroll.scrollTop = 0;
      } else if (name.startsWith('echo-') && world.probe) {
        if (name === 'echo-origin') place(world.probe.origin);
        else if (name === 'echo-bounce' && echo?.bounce) place(echo.bounce);
        else if (name === 'echo-show') {
          echoVisible = !echoVisible;
          selectEcho(echoIndex, false);
          say(echoVisible ? '已显示敲测回线。' : '已隐藏敲测回线。');
        } else if (name === 'echo-loop') {
          const paths = world.probe.returns;
          for (let i = 1; i <= paths.length; i++) {
            if (paths[(echoIndex + i) % paths.length].kind === 'loop') {
              selectEcho(echoIndex + i);
              break;
            }
          }
        } else if (name === 'echo-prev' || name === 'echo-next') {
          selectEcho(echoIndex + (name === 'echo-prev' ? -1 : 1));
        }
      } else if (name === 'chain' && lab) {
        change(CHAIN, '已载入半径为 ln 2 的基准圆。');
        sweep = 1;
        resetView();
      } else if (name === 'full') sweep = 1;
      else if (name === 'to-c' && points.length === 3) {
        const [a, b, c] = points;
        sweep = ((bearing(a, c) - bearing(a, b) + TAU) % TAU) / TAU;
        say('金针到达射线 AC 与圆周的交点。');
      } else if (name === 'sample' && lab) {
        change(SPECIMEN, '已载入基准三角形。');
        incline = PI / 4;
        fraction = sweep = 1;
        resetView();
      } else if (name === 'reverse' && lab && points.length === 3) {
        change([points[0], points[2], points[1]], '已交换 B、C。');
      } else if (name === 'left' || name === 'right' || name === 'zero') {
        incline = name === 'zero' ? 0 : name;
      } else if (name.startsWith('pin-') || name.startsWith('found-')) {
        const [type, index] = name.split('-');
        const item = (type === 'pin' ? world.pins : world.found)[Number(index)];
        if (item) place(item.p);
      }
      invalidate();
    }
    function pixel(event) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (event.clientX - rect.left) * width / Math.max(1, rect.width),
        y: (event.clientY - rect.top) * height / Math.max(1, rect.height)
      };
    }
    function nearest(pixel, threshold) {
      let best = -1;
      points.forEach((p, i) => {
        if (norm(p) > view.rim) return;
        const d = norm(sub(view.project(p), pixel));
        if (d < threshold) {
          best = i;
          threshold = d;
        }
      });
      return best;
    }
    function locate(pixel, free, keyboard = false) {
      let point = view.unproject(pixel);
      if (point && norm(point) > Math.tanh(6)) point = null;
      let name = '';
      if (!free) {
        let best = 9;
        function consider(p, text) {
          if (norm(p) > view.rim) return;
          const d = norm(sub(view.project(p), pixel));
          if (d < best) {
            name = text;
            point = copy(p);
            best = d;
          }
        }
        for (const pin of world.pins) consider(pin.p, '钉 ' + label(pin.label, ''));
        for (const mark of world.found) consider(mark.p, label(mark.label, '记录'));
        if (world.player) consider(world.player.p, '当前位置');
        for (const item of world.entities) consider(item.p, label(item.label, '设备'));
        for (const mark of world.inlays) {
          if (mark.type === 'circle') consider(mark.center, '圆心');
          else { consider(mark.a, '刻线端点'); consider(mark.b, '刻线端点'); }
        }
        for (const wall of world.walls) { consider(wall.a, '墙角'); consider(wall.b, '墙角'); }
        consider(ORIGIN, '原点');
      }
      return {pixel, point, name, keyboard, free};
    }
    function cancelDrag() {
      const id = drag?.id;
      drag = null; draft = null; hover = null;
      if (id != null && canvas.hasPointerCapture?.(id)) canvas.releasePointerCapture(id);
      canvas.style.cursor = 'crosshair';
    }
    function down(event) {
      if (!view || drag || event.isPrimary === false || event.button > 2) return;
      event.preventDefault();
      if (editing >= 0) endEntry();
      canvas.focus({preventScroll: true});
      const at = pixel(event);
      const hit = event.button === 0 && !event.shiftKey ? nearest(at, event.pointerType === 'touch' ? 18 : 11) : -1;
      drag = {
        id: event.pointerId, from: at, index: hit, moved: false, primary: event.button === 0,
        orbit: view.hyper && event.button === 0, lens: {...lens}
      };
      hover = null;
      if (hit >= 0) select(hit);
      try { canvas.setPointerCapture?.(event.pointerId); } catch (_) { /* cancelled before capture */ }
      canvas.style.cursor = 'grabbing';
      invalidate();
    }
    function move(event) {
      if (!view || event.isPrimary === false) return;
      const at = pixel(event);
      if (!drag) {
        hover = locate(at, event.shiftKey);
        canvas.style.cursor = !event.shiftKey && nearest(at, 11) >= 0 ? 'grab' : 'crosshair';
      } else {
        if (event.pointerId !== drag.id) return;
        const d = sub(at, drag.from);
        if (!drag.moved && norm(d) < 3) return;
        drag.moved = true;
        if (drag.index >= 0) {
          const item = locate(at, event.shiftKey);
          if (item.point && points.every((p, i) => i === drag.index || distance(p, item.point) >= EPS)) {
            draft = getPoints();
            draft[drag.index] = item.point;
          } else draft = null;
        } else if (drag.orbit) {
          lens.rotation = wrap(drag.lens.rotation + d.x * 0.008);
          lens.elevation = clamp(drag.lens.elevation - d.y * 0.005, 0.83, 1.48);
          applyFrame();
        } else {
          lens.panX = drag.lens.panX + d.x;
          lens.panY = drag.lens.panY + d.y;
          applyFrame();
        }
      }
      invalidate();
    }
    function up(event) {
      if (!drag || event.pointerId !== drag.id || !view) return;
      move(event);
      const {moved, primary, index} = drag;
      const result = draft;
      cancelDrag();
      if (moved && index >= 0) {
        if (result) place(result[index], index);
        else say('落点越界或与已有点重合，已恢复。');
      } else if (!moved && primary && index < 0) place(locate(pixel(event), event.shiftKey).point);
      invalidate();
    }
    function interrupt(event) {
      if (drag && (event.pointerId == null || event.pointerId === drag.id)) {
        cancelDrag();
        invalidate();
      }
    }
    function keyboard(event) {
      if (event.isComposing || event.metaKey || event.altKey || event.key === 'Escape') return;
      if (event.key === 'Tab') {
        // Forward Tab on the canvas belongs to the host (close survey).
        // T enters the dial instead, so a keyboard user can reach controls
        // that follow the canvas without going through the browser toolbar.
        if (event.ctrlKey || event.target === canvas) return;
        const first = buttons.poincare;
        const last = ['clear', 'undo', 'reverse', 'sample', 'player', 'import']
          .map(name => buttons[name]).find(el => !el.hidden && !el.disabled) ||
          (editing >= 0 ? buttons.submit : buttons.manual);
        if (event.target === (event.shiftKey ? first : last)) {
          event.preventDefault();
          event.stopPropagation();
          (event.shiftKey ? last : first).focus();
        }
        return;
      }
      if (event.target === ui.entry) {
        if (event.key === 'Enter') {
          event.preventDefault();
          event.stopPropagation();
          if (!event.repeat) submitEntry();
        }
        return;
      }
      const key = event.code?.startsWith('Key') ? event.code.slice(3).toLowerCase() :
        event.code === 'BracketLeft' ? '[' : event.code === 'BracketRight' ? ']' : event.key.toLowerCase();
      if (event.ctrlKey && (key !== 'z' || event.shiftKey)) return;
      if (live && key.startsWith('arrow')) return;
      if (event.target?.tagName === 'INPUT' && (/^arrow/.test(key) ||
          ['pageup', 'pagedown', 'home', 'end'].includes(key))) return;
      if (event.target?.tagName === 'BUTTON' && (key === 'enter' || key === ' ')) {
        if (event.repeat) event.preventDefault();
        return;
      }
      const shortcuts = {
        '1': 'poincare', '2': 'klein', '3': 'hyperboloid',
        a: 'A', b: 'B', c: 'C', i: 'manual', v: 'live',
        p: lab ? 'sample' : 'import', g: lab ? 'reverse' : 'player',
        z: 'undo', backspace: 'undo', x: 'clear', delete: 'clear', r: 'fit', '?': 'help', '/': 'help',
        m: 'readout', l: lab ? 'parallel' : 'log', o: 'circle', '-': 'minus', '=': 'plus', '+': 'plus'
      };
      const arrows = {arrowleft: [-1, 0], arrowright: [1, 0], arrowdown: [0, 1], arrowup: [0, -1]};
      if (key === 't') {
        if (!event.repeat) (event.target === canvas ? buttons[page] : canvas).focus();
      } else if (Object.prototype.hasOwnProperty.call(shortcuts, key)) {
        if (!event.repeat || ['+', '-', '='].includes(key)) action(shortcuts[key]);
      } else if (view && Object.prototype.hasOwnProperty.call(arrows, key)) {
        const [dx, dy] = arrows[key], speed = event.shiftKey ? 1 : Math.max(4, Math.round(Math.min(width, height) / 65));
        const start = hover?.pixel || {x: width / 2, y: height / 2};
        hover = locate({x: clamp(start.x + dx * speed, 0, width), y: clamp(start.y + dy * speed, 0, height)},
          event.shiftKey, true);
        canvas.focus({preventScroll: true});
        invalidate();
      } else if (view && event.target === canvas && (key === 'enter' || key === ' ')) {
        if (!event.repeat) {
          const target = hover || locate({x: width / 2, y: height / 2}, event.shiftKey, true);
          place(target.point);
          if (target.keyboard) hover = target;
        }
      } else if (key === '[' || key === ']') {
        const delta = (key === '[' ? -1 : 1) * (event.shiftKey ? 0.005 : 0.025);
        if (page === 'parallel') {
          const current = Number(ui.inclination.value) * PI / 2000;
          incline = clamp(current + delta * PI, -PI / 2, PI / 2);
        } else if (page === 'log' && world.probe?.returns.length) {
          selectEcho(echoIndex + Math.sign(delta));
          scroll.scrollTop = 0;
        } else if (page === 'circle') sweep = clamp(sweep + delta, 0, 1);
        else fraction = clamp(fraction + delta, 0, 1);
        invalidate();
      } else if (view?.hyper && (key === 'q' || key === 'e')) {
        lens.rotation = wrap(lens.rotation + (key === 'q' ? 1 : -1) * 0.1);
        applyFrame();
        hover = null;
        invalidate();
      } else if (key === 'pageup' || key === 'pagedown') {
        scroll.scrollTop += (key === 'pageup' ? -1 : 1) * scroll.clientHeight * 0.8;
      } else return;
      event.preventDefault();
      event.stopPropagation();
    }
    function refresh() {
      if (disposed) return;
      const next = read();
      const switched = world.id !== next.id;
      if (switched) {
        cancelDrag();
        endEntry();
        points = [];
        selected = -1;
        history.length = 0;
        fraction = 1;
        say('已切换场景，旧图测点已清空。');
        lens.zoom = 1; lens.panX = lens.panY = 0;
      }
      world = next;
      const refit = !live || switched || !view || view.hyper && world.player && norm(world.player.p) > view.rim;
      syncWorld(refit);
      if (!view || !live) resize();
      else if (refit) applyFrame();
      if (hover && !drag && view) hover = locate(hover.pixel, hover.free, hover.keyboard);
      invalidate();
    }
    function destroy() {
      if (disposed) return;
      disposed = true;
      observer?.disconnect();
      if (frame !== null) win.cancelAnimationFrame?.(frame);
      for (const remove of listeners) remove();
      listeners.length = history.length = 0;
      cancelDrag();
      const restore = shell.contains(doc.activeElement);
      shell.remove();
      // getPoints remains callable. Do not retain a viewport-sized backing
      // buffer for hosts which keep their previous instance around.
      canvas.width = canvas.height = 1;
      world = snapshot(null, lab);
      observer = null;
      if (restore && previousFocus?.isConnected) previousFocus.focus?.({preventScroll: true});
      mounts.delete(root);
    }
    const instance = Object.freeze({destroy, refresh, getPoints});
    if (lab) {
      write('title', '几何实验室');
      write('return', '退出');
      write('help-mode', 'P 重新载入样本。G 交换 B、C。按 L 研究过 C 的平行线，用 ±Π 锁定极限平行。按 O 研究 A 为圆心的圆，金针从 B 逆时针出发。');
    } else {
      write('help-mode', 'P 复制现场钉到图面，G 标记自己。图上改点与清空不会挪动现场钉。L 查看探索记录。橙线连接轨迹样本。浅蓝针随行平移，与白色视向相互独立。角盘显示视向相对平移针的偏角，敲测时改读回线相对当时视向的偏角。');
    }
    ui['echo-help'].hidden = buttons.log.hidden = buttons.import.hidden = buttons.player.hidden = lab;
    buttons.parallel.hidden = buttons.circle.hidden = buttons.sample.hidden = buttons.reverse.hidden = !lab;
    on(shell, 'click', event => {
      const button = event.target.closest?.('button[data-do]');
      if (button && !button.disabled && !button.hidden) action(button.getAttribute('data-do'));
    });
    on(shell, 'keydown', keyboard);
    on(ui['echo-index'], 'input', () => {
      const index = Number(ui['echo-index'].value) - 1;
      if (Number.isSafeInteger(index) && index >= 0 && index < (world.probe?.returns.length || 0)) {
        selectEcho(index, false);
        invalidate();
      }
    });
    on(ui.fraction, 'input', () => { fraction = clamp(Number(ui.fraction.value) / 1000, 0, 1); invalidate(); });
    on(ui.sweep, 'input', () => { sweep = clamp(Number(ui.sweep.value) / 1000, 0, 1); invalidate(); });
    on(ui.inclination, 'input', () => {
      incline = clamp(Number(ui.inclination.value) * PI / 2000, -PI / 2, PI / 2);
      invalidate();
    });
    on(canvas, 'pointerdown', down);
    on(canvas, 'pointermove', move);
    on(canvas, 'pointerup', up);
    on(canvas, 'pointercancel', interrupt);
    on(canvas, 'lostpointercapture', interrupt);
    on(canvas, 'pointerleave', () => { if (!drag) { hover = null; invalidate(); } });
    on(canvas, 'contextmenu', event => event.preventDefault());
    on(canvas, 'wheel', event => {
      if (event.ctrlKey || event.metaKey || drag) return;
      event.preventDefault();
      const units = event.deltaMode === 1 ? 14 : event.deltaMode === 2 ? height : 1;
      zoomBy(Math.exp(clamp(-event.deltaY * units * 0.0016, -0.45, 0.45)), pixel(event));
    }, {passive: false});
    on(win, 'blur', interrupt);
    on(win, 'resize', resize);
    syncWorld();
    root.appendChild(shell);
    if (win.ResizeObserver) {
      observer = new win.ResizeObserver(resize);
      observer.observe(canvas);
    }
    say(ctx ? lab ? '拖动顶点。按 L 研究两条极限平行。' :
      liveAvailable ? '点 A、B 测距，C 测角。V 实走。' : '点 A、B 测距，C 测角。? 操作。' :
      '当前浏览器无法建立画布。仍可读取测量钉。');
    resize();
    canvas.focus({preventScroll: true});
    mounts.set(root, instance);
    return instance;
  }
  game.Instrument = Object.freeze({version: '1.0.0', math, mount});
})(globalThis);
