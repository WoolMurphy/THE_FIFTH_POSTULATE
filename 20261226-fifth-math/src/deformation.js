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
