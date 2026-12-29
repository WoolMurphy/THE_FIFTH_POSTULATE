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
