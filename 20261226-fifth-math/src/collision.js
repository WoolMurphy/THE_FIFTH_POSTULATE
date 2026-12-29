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
