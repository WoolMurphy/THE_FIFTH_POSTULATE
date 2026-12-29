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
