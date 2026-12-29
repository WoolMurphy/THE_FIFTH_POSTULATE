/* THE FIFTH POSTULATE · FP.game.Motion 1.0
 * Finite geodesic walls, swept disks and product-space picking.
 * See docs/motion.md for the conventions, derivations and tolerances.
 */
(function installMotion(root) {
  'use strict';

  const FP = root.FP ?? (root.FP = {});
  const game = FP.game ?? (FP.game = {});
  const PI = Math.PI, TAU = 2 * PI;
  const EPS = 1e-10;      // metric / contact classification tolerance
  // A glancing step still has to yield a pose C can replay (2e-12).
  // Keep the physical tolerance smaller than the ray/tie tolerance.
  const GRAZE = 5e-13;
  const SKIN = 2e-8;     // stop just before impact, in true distance
  const DIR_EPS = 1e-13; // dimensionless, for parallel or vertical rays
  const RADIUS = 0.095, EYE = 0.62;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const copy = p => ({x: p.x, y: p.y});
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const cross = (a, b) => a.x * b.y - a.y * b.x;
  const same = (a, b) => a.x === b.x && a.y === b.y;

  // Preserve exactly specified axes. Even sin(π) ≈ 1.22e-16 would send a
  // rider off the cylinder's closed geodesic after enough reverse laps.
  function unit(angle) {
    if (angle === 0) return {x: 1, y: 0};
    if (Math.abs(angle) === PI) return {x: -1, y: 0};
    if (Math.abs(angle) === PI / 2) return {x: 0, y: Math.sign(angle)};
    return {x: Math.cos(angle), y: Math.sin(angle)};
  }

  function finite(v, what) {
    if (!Number.isFinite(v)) throw new TypeError(what + ' must be finite');
    return v;
  }

  function positive(v, what) {
    if (finite(v, what) <= 0) throw new RangeError(what + ' must be positive');
    return v;
  }

  function limit(v) {
    if (!(v === Infinity || (Number.isFinite(v) && v >= 0))) {
      throw new RangeError('ray range must be nonnegative');
    }
    return v;
  }

  function gap(p) {
    const x = finite(p?.x, 'point.x'), y = finite(p?.y, 'point.y');
    const m = Math.abs(x) >= Math.abs(y)
      ? (1 - x) * (1 + x) - y * y
      : (1 - y) * (1 + y) - x * x;
    if (!(m > 0)) throw new RangeError('point outside the open unit disk');
    return m;
  }

  function wrap(a) {
    finite(a, 'angle');
    if (a >= -PI && a < PI) return a === 0 ? 0 : a;
    const b = Math.abs(a) > 8192 ? Math.atan2(Math.sin(a), Math.cos(a)) : a % TAU;
    return b < -PI ? b + TAU : b >= PI ? b - TAU : b === 0 ? 0 : b;
  }

  // In the chart centred at p, the horizontal components of the lift of q
  // are sinh(d) times its true unit bearing. No subtraction of large boosts.
  function relative(p, q) {
    const mp = gap(p), mq = gap(q);
    const x = q.x - p.x, y = q.y - p.y, c = p.x * y - p.y * x;
    const r = (mp + mq + x * x + y * y) * 0.5;
    const scale = 2 / (mp * mq);
    return {x: (x * r - y * c) * scale, y: (y * r + x * c) * scale};
  }

  function distance(a, b) {
    const m = gap(a) * gap(b);
    return 2 * Math.asinh(Math.hypot(b.x - a.x, b.y - a.y) / Math.sqrt(m));
  }

  function bearing(a, b) {
    const v = relative(a, b);
    return v.x === 0 && v.y === 0 ? 0 : wrap(Math.atan2(v.y, v.x));
  }

  function step(a, yaw, d) {
    const m = gap(a), u = unit(finite(yaw, 'yaw'));
    const t = Math.tanh(finite(d, 'distance') / 2);
    if (Math.abs(t) >= 1) throw new RangeError('step exceeds disk resolution');
    const x = t * u.x, y = t * u.y;
    const r = 1 + a.x * x + a.y * y, c = a.x * y - a.y * x;
    const f = 1 / (r * r + c * c);
    // Use a small increment for nearby points, direct division near -a.
    const q = r > 0.25 ? {
      x: a.x + m * (x * r + y * c) * f,
      y: a.y + m * (y * r - x * c) * f
    } : {
      x: ((a.x + x) * r + (a.y + y) * c) * f,
      y: ((a.y + y) * r - (a.x + x) * c) * f
    };
    gap(q);
    return q;
  }

  function transport(a, b, angle) {
    const x = b.x - a.x, y = b.y - a.y;
    const r = (gap(a) + gap(b) + x * x + y * y) * 0.5;
    return wrap(wrap(angle) - 2 * Math.atan2(a.x * y - a.y * x, r));
  }

  function lerp(a, b, t) {
    const d = distance(a, b);
    if (finite(t, 'fraction') < 0 || t > 1) throw new RangeError('fraction outside [0,1]');
    if (!d || !t) return copy(a);
    if (t === 1) return copy(b);
    return t <= 0.5 ? step(a, bearing(a, b), t * d) : step(b, bearing(b, a), (1 - t) * d);
  }

  function klein(p) {
    const m = gap(p);
    if (m / (2 - m) < Math.sqrt(2 * Number.EPSILON)) {
      throw new RangeError('Klein radius exceeds numerical resolution');
    }
    const f = 2 / (2 - m);
    return {x: p.x * f, y: p.y * f};
  }

  function fromKlein(k) {
    const f = 1 / (1 + Math.sqrt(gap(k)));
    return {x: k.x * f, y: k.y * f};
  }

  function hyperboloid(p) {
    const f = 2 / gap(p);
    return {x: p.x * f, y: p.y * f, t: f - 1};
  }

  // Only use a complete, compatible geometry module. A nominal API can
  // still disagree on curvature, the units of a step, or the heading sign.
  function selectCore(engine) {
    const local = {source: 'builtin', distance, bearing, step, transport, lerp,
                   klein, fromKlein, hyperboloid};
    if (!engine || engine.curvature !== -1 || !/^1(?:\.|$)/.test(engine.version)) return local;
    try {
      const api = {
        source: 'FP.geometry',
        distance: engine.distance.bind(engine),
        bearing(a, b) {
          if (same(a, b)) { gap(a); return 0; }
          return wrap(engine.bearing(a, b));
        },
        step: engine.move.bind(engine),
        transport: engine.transportAngle.bind(engine),
        lerp: engine.interpolate.bind(engine),
        klein: engine.toKlein.bind(engine),
        fromKlein: engine.fromKlein.bind(engine),
        hyperboloid: engine.toHyperboloid.bind(engine)
      };
      const p = {x: 0.19, y: -0.33}, q = {x: -0.41, y: 0.17};
      const sameXY = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < EPS;
      const h = api.hyperboloid(p);
      if (Math.abs(api.distance(p, q) - distance(p, q)) < EPS &&
          Math.abs(wrap(api.bearing(p, q) - bearing(p, q))) < EPS &&
          Math.abs(api.transport(p, q, 0.32) - transport(p, q, 0.32)) < EPS &&
          sameXY(api.step(p, 2.1, 0.8), step(p, 2.1, 0.8)) &&
          sameXY(api.lerp(p, q, 0.3), lerp(p, q, 0.3)) &&
          sameXY(api.klein(p), klein(p)) && sameXY(api.fromKlein(q), fromKlein(q)) &&
          sameXY(h, hyperboloid(p)) && Math.abs(h.t - hyperboloid(p).t) < EPS) return api;
    } catch (_) {
      // The independent implementation remains available for partial builds.
    }
    return local;
  }

  // At a, t and n denote the tangent along the segment and its left normal.
  // Their time components on the hyperboloid are tt and nt respectively.
  function segment(a, b) {
    const x = b.x - a.x, y = b.y - a.y, chord = Math.hypot(x, y);
    const ma = gap(a), m = Math.sqrt(ma * gap(b));
    const d = 2 * Math.asinh(chord / m);
    if (d < 1e-12) return {a, b, length: 0};
    const f = 1 / (chord * Math.hypot(chord, m));
    const t = {x: (ma * x - chord * chord * a.x) * f, y: (ma * y - chord * chord * a.y) * f};
    const n = {x: -t.y, y: t.x};
    // Cancel the factor 1-|a|² analytically in 2(a·n)/(1-|a|²).
    // Large opposite endpoints would otherwise lose the thin normal offset.
    const nt = -2 * (a.x * y - a.y * x) * f;
    return {a, b, length: d, t, n, tt: 2 * dot(a, t) / ma, nt,
            sinh: Math.sinh(d)};
  }

  // Lorentz inner products with the tangent and normal. For a foot at
  // arc length l and signed offset delta these equal cosh(delta)*sinh(l)
  // and sinh(delta), even when the foot is outside the finite segment.
  function frame(p, edge) {
    const x = p.x - edge.a.x, y = p.y - edge.a.y;
    const d2 = x * x + y * y, m = gap(p);
    const X = (2 * (x * edge.t.x + y * edge.t.y) - d2 * edge.tt) / m;
    const Y = (2 * (x * edge.n.x + y * edge.n.y) - d2 * edge.nt) / m;
    return {X, Y, nx: edge.n.x - x * edge.nt + p.x * Y,
                  ny: edge.n.y - y * edge.nt + p.y * Y,
                  tx: edge.t.x - x * edge.tt + p.x * X,
                  ty: edge.t.y - y * edge.tt + p.y * X};
  }

  function closest(core, p, a, b) {
    const edge = segment(a, b);
    gap(p);
    if (!edge.length) return copy(a);
    const {X, Y} = frame(p, edge);
    const t = Math.asinh(X / Math.hypot(1, Y)) / edge.length;
    return core.lerp(a, b, clamp(t, 0, 1));
  }

  function wallDistance(p, a, b) {
    const edge = segment(a, b);
    if (!edge.length) return distance(p, a);
    const {X, Y} = frame(p, edge);
    if (X <= 0) return distance(p, a);
    if (X >= edge.sinh * Math.hypot(1, Y)) return distance(p, b);
    return Math.abs(Math.asinh(Y));
  }

  function heights(scene) {
    const floor = finite(scene.floor ?? 0, 'floor');
    const ceiling = finite(scene.ceiling ?? floor + 1.55, 'ceiling');
    if (!(floor < ceiling)) throw new RangeError('empty scene height');
    return {floor, ceiling};
  }

  function vertical(o, level) {
    const bottom = finite(o.bottom ?? level.floor, 'bottom');
    const top = finite(o.top ?? level.ceiling, 'top');
    if (!(bottom < top)) throw new RangeError('empty obstacle height');
    return {bottom, top};
  }

  // Horizontal ray vs. finite segment, in arc length. The Lorentz
  // normalization avoids losing the far end to a Klein radius rounded to 1.
  function wallSpan(p, v, wall) {
    const a = relative(p, wall.a), b = relative(p, wall.b);
    const ca = cross(v, a), cb = cross(v, b);
    const pa = dot(v, a), pb = dot(v, b);
    const za = Math.abs(ca) <= DIR_EPS * (1 + Math.abs(pa));
    const zb = Math.abs(cb) <= DIR_EPS * (1 + Math.abs(pb));
    if (za && zb) {
      const sa = Math.asinh(pa), sb = Math.asinh(pb), lo = Math.min(sa, sb);
      const near = Math.max(0, lo), far = Math.max(sa, sb);
      return far < -EPS ? null : {lo, hi: far, u: sa === sb ? 0 : clamp((near - sa) / (sb - sa), 0, 1)};
    }
    if (!za && !zb && Math.sign(ca) === Math.sign(cb)) return null;
    const t = za ? 0 : zb ? 1 : ca / (ca - cb);
    const w = za ? 1 : zb ? 0 : cb / (cb - ca);
    const d = distance(wall.a, wall.b);
    const f = Math.hypot(1, 2 * Math.sqrt(t * w) * Math.sinh(d / 2));
    const s = Math.asinh((w * pa + t * pb) / f);
    if (s < -EPS) return null;
    return {lo: s, hi: s, u: d === 0 ? 0 : clamp(Math.asinh(t * Math.sinh(d) / f) / d, 0, 1)};
  }

  // A hyperbolic disk cuts a geodesic in a symmetric interval about its
  // perpendicular foot. Return signed arc lengths on the full support.
  function diskSpan(p, v, center, radius, blocking = false) {
    const a = relative(p, center), w = cross(v, a);
    const r = Math.sinh(radius), u = dot(v, a);
    // A repeated root touches a disk but never enters it. In particular,
    // a doorway exactly two player radii wide remains passable on its axis.
    if (blocking && (u <= 0 || Math.abs(w) >= r - Math.max(GRAZE * Math.cosh(radius),
      64 * Number.EPSILON * (r + Math.abs(v.x * a.y) + Math.abs(v.y * a.x))))) return null;
    if (Math.abs(w) > r + EPS) return null;
    const h = Math.hypot(1, w);
    const middle = Math.asinh(u / h);
    const half = Math.asinh(Math.sqrt(Math.max(0, (r - w) * (r + w))) / h);
    return {lo: middle - half, hi: middle + half};
  }

  function wallRay(core, p, yaw, walls, max = Infinity) {
    gap(p); limit(max);
    const v = unit(finite(yaw, 'yaw'));
    let best = null;
    for (const wall of walls) {
      if (wall.open || wall.solid === false) continue;
      const span = wallSpan(p, v, wall);
      if (!span) continue;
      const s = Math.max(0, span.lo);
      if (s <= max + EPS && (!best || s < best.distance - EPS)) {
        best = {wall, distance: s, u: span.u};
      }
    }
    if (best) best.point = core.step(p, yaw, best.distance);
    return best;
  }

  // Intersect horizontal arc and world-height slabs in a common parameter:
  // the true 3-D length along the geodesic of H² × R.
  function clip(span, horizontal, z, rise, bounds, surface) {
    let lo = -Infinity, hi = Infinity;
    if (horizontal > DIR_EPS) {
      lo = span.lo / horizontal;
      hi = span.hi / horizontal;
    } else if (span.lo > EPS || span.hi < -EPS) return Infinity;
    if (Math.abs(rise) > DIR_EPS) {
      const a = (bounds.bottom - z) / rise, b = (bounds.top - z) / rise;
      lo = Math.max(lo, Math.min(a, b));
      hi = Math.min(hi, Math.max(a, b));
    } else if (z < bounds.bottom - EPS || z > bounds.top + EPS) return Infinity;
    if (hi < Math.max(0, lo) - EPS) return Infinity;
    return Math.max(0, surface && lo < -EPS ? hi : lo);
  }

  function trace(core, player, scene, max, pick) {
    const level = heights(scene), p = player.p;
    gap(p); limit(max);
    const yaw = finite(player.yaw, 'yaw'), pitch = finite(player.pitch ?? 0, 'pitch');
    if (Math.abs(pitch) > PI / 2) throw new RangeError('pitch exceeds a vertical ray');
    const z = level.floor + positive(player.eye ?? EYE, 'eye'), v = unit(yaw);
    const h = Math.cos(pitch), rise = Math.sin(pitch);
    let best = null;
    function consider(kind, o, s, rank) {
      if (!Number.isFinite(s) || s < -EPS || s > max + EPS) return;
      if (!best || s < best.distance - EPS ||
          (Math.abs(s - best.distance) <= EPS && rank < best.rank)) {
        best = {kind, o, distance: Math.max(0, s), rank};
      }
    }
    if (rise > DIR_EPS) consider('ceiling', null, (level.ceiling - z) / rise, 0);
    if (rise < -DIR_EPS) consider('floor', null, (level.floor - z) / rise, 0);
    for (const wall of scene.walls ?? []) {
      if (wall.open || wall.solid === false) continue;
      const span = wallSpan(p, v, wall);
      if (span) consider('wall', wall, clip(span, h, z, rise, vertical(wall, level), false), 0);
    }
    for (const entity of scene.entities ?? []) {
      if (entity.hidden || (pick && !entity.interactive && !entity.solid)) continue;
      const span = diskSpan(p, v, entity.p, positive(entity.radius, 'entity radius'));
      if (!span) continue;
      const s = clip(span, h, z, rise, vertical(entity, level), !pick);
      consider('entity', entity, s, entity.interactive ? 2 : 1);
    }
    if (!best || (pick && (best.kind !== 'entity' || !best.o.interactive))) return null;
    const s = best.distance, point = core.step(p, yaw, h < DIR_EPS ? 0 : h * s);
    const hit = {point, z: z + rise * s, distance: s};
    return pick ? {entity: best.o, ...hit} : {kind: best.kind, id: best.o?.id ?? best.kind, ...hit};
  }

  // Moving a player disk against a segment is equivalent to moving its
  // centre against a capsule. Keep the finite ends even for door jambs.
  function obstacles(scene, radius, height) {
    const level = heights(scene), top = level.floor + height;
    if (top > level.ceiling + EPS) return null;
    const out = [];
    function overlaps(o) {
      const z = vertical(o, level);
      return z.bottom < top - EPS && z.top > level.floor + EPS;
    }
    for (const wall of scene.walls ?? []) {
      if (wall.open || wall.solid === false || !overlaps(wall)) continue;
      out.push({edge: segment(wall.a, wall.b), r: radius});
    }
    for (const entity of scene.entities ?? []) {
      if (entity.hidden || !entity.solid || !overlaps(entity)) continue;
      gap(entity.p);
      out.push({center: entity.p, r: radius + positive(entity.radius, 'entity radius')});
    }
    return out;
  }

  // Signed clearance and outward unit normal, both in the player's frame.
  function clearance(p, body) {
    const e = body.edge;
    let center = body.center;
    if (e?.length) {
      const a = frame(p, e), c = Math.hypot(1, a.Y);
      if (a.X > 0 && a.X < c * e.sinh) {
        const f = (a.Y < 0 ? -1 : 1) / Math.hypot(a.nx, a.ny);
        return {gap: Math.abs(Math.asinh(a.Y)) - body.r, x: a.nx * f, y: a.ny * f};
      }
      center = a.X <= 0 ? e.a : e.b;
    } else if (e) center = e.a;
    const v = relative(p, center), l = Math.hypot(v.x, v.y);
    return {gap: Math.asinh(l) - body.r, x: l ? -v.x / l : 1, y: l ? -v.y / l : 0};
  }

  function canStand(p, scene, radius = RADIUS, height = EYE + 0.10) {
    try {
      gap(p);
      const list = obstacles(scene, positive(radius, 'radius'), positive(height, 'height'));
      return !!list && list.every(o => clearance(p, o).gap >= -EPS);
    } catch (error) {
      if (error instanceof TypeError || error instanceof RangeError) return false;
      throw error;
    }
  }

  function diskEntry(p, v, center, r) {
    const span = diskSpan(p, v, center, r, true);
    return span ? Math.max(0, span.lo) : Infinity;
  }

  function firstContact(p, v, d, list) {
    let best = Infinity;
    for (const body of list) {
      const e = body.edge, r = body.r;
      if (!e?.length) {
        best = Math.min(best, diskEntry(p, v, e ? e.a : body.center, r));
        continue;
      }
      const a = frame(p, e), y = Math.abs(a.Y);
      if (y > Math.sinh(r + d + EPS)) continue; // support farther than the whole step
      best = Math.min(best, diskEntry(p, v, e.a, r), diskEntry(p, v, e.b, r));
      const slope = (a.Y < 0 ? -1 : 1) * (v.x * a.nx + v.y * a.ny);
      const R = Math.sinh(r);
      if (slope >= -DIR_EPS || y < R - EPS * Math.cosh(r)) continue;
      // y cosh(s) + slope sinh(s) = sinh(r). Solve for h=tanh(s/2)
      // using the cancellation-free smaller root. A grazing hit needs no push.
      const diff = Math.max(0, y - R), C = Math.cosh(r);
      let disc, error;
      if (y < 1) {
        disc = slope * slope - diff * (y + R);
        error = 64 * Number.EPSILON * (slope * slope + diff * (y + R));
      } else {
        // Long navigation chords would lose precision subtracting two
        // squared sinh terms. |grad Y|² = 1 + y² gives a smaller scale.
        const x = v.x * a.ny, z = v.y * a.nx, side = Math.abs(x - z);
        disc = (C - side) * (C + side);
        error = 64 * Number.EPSILON * C * (C + Math.abs(x) + Math.abs(z));
      }
      if (disc <= Math.max(2 * GRAZE * R * C, error)) continue;
      const root = Math.sqrt(disc), half = diff / (-slope + root);
      const s = half < 0.5 ? 2 * Math.atanh(half) : Math.log((y - slope) / (R + root));
      if (s > d + EPS || s >= best) continue;
      const x = s < 3 ? a.X * Math.cosh(s) + (v.x * a.tx + v.y * a.ty) * Math.sinh(s)
        : frame(step(p, Math.atan2(v.y, v.x), s), e).X;
      if (x >= -EPS && x <= e.sinh * C + EPS) best = s;
    }
    return best <= d + EPS ? Math.min(best, d) : Infinity;
  }

  // A prepared, immutable geometry snapshot for navigation. The requested
  // path is a single geodesic, so a projected slide is not an acceptable
  // substitute. A first touch exactly at b is allowed, as is a tangent.
  function preparePassage(scene, radius = RADIUS, height = EYE + 0.10) {
    const list = obstacles(scene, positive(radius, 'radius'), positive(height, 'height'));
    if (!list) return () => false;
    for (const body of list) {
      if (body.edge) {
        body.edge.a = copy(body.edge.a);
        body.edge.b = copy(body.edge.b);
      } else body.center = copy(body.center);
    }
    const checked = new WeakMap();
    function inspect(p) {
      gap(p);
      const last = checked.get(p);
      if (last && same(last, p)) return last;
      const record = {x: p.x, y: p.y, valid: true, contacts: []};
      for (const body of list) {
        const c = clearance(p, body);
        if (c.gap < -EPS) { record.valid = false; break; }
        if (c.gap <= EPS) record.contacts.push({body, x: c.x, y: c.y});
      }
      checked.set(p, record);
      return record;
    }
    return function passage(a, b) {
      try {
        const start = inspect(a), end = inspect(b);
        if (!start.valid || !end.valid) return false;
        const d = distance(a, b);
        if (d <= EPS) return true;
        const v = relative(a, b), norm = Math.hypot(v.x, v.y);
        v.x /= norm; v.y /= norm;
        if (!start.contacts.length && !end.contacts.length) {
          return firstContact(a, v, d, list) >= d - EPS;
        }
        // Distance to a point or segment is convex along a geodesic.
        // A nonnegative derivative *away from* either endpoint rules out
        // an interior crossing of that obstacle. This handles a shallow
        // touch whose computed root could otherwise be slightly too early.
        const ignored = new Set();
        for (const c of start.contacts) if (dot(v, c) >= -DIR_EPS) ignored.add(c.body);
        if (end.contacts.length) {
          const back = relative(b, a), magnitude = Math.hypot(back.x, back.y);
          for (const c of end.contacts) {
            if (dot(back, c) >= -DIR_EPS * magnitude) ignored.add(c.body);
          }
        }
        return firstContact(a, v, d, list.filter(o => !ignored.has(o))) >= d - EPS;
      } catch (error) {
        if (error instanceof RangeError || error instanceof TypeError) return false;
        throw error;
      }
    };
  }

  // In two dimensions the closest vector in the intersection of contact
  // half-planes is either the original, a single-boundary projection, or 0.
  function slide(v, normals) {
    const feasible = w => normals.every(n => dot(w, n) >= -DIR_EPS);
    if (feasible(v)) return v;
    let best = {x: 0, y: 0}, error = dot(v, v);
    for (const n of normals) {
      const inward = dot(v, n);
      if (inward >= 0 || inward * inward >= error) continue;
      const w = {x: v.x - inward * n.x, y: v.y - inward * n.y};
      if (feasible(w)) { best = w; error = inward * inward; }
    }
    return best;
  }

  function rotate(v, angle) {
    const c = Math.cos(angle), s = Math.sin(angle);
    return {x: v.x * c - v.y * s, y: v.x * s + v.y * c};
  }

  // All directional state travels along each actual piece of the path.
  // Transporting once from start to end loses the holonomy around a corner.
  function travel(core, state, v, d) {
    if (d <= DIR_EPS) return 0;
    const q = core.step(state.p, Math.atan2(v.y, v.x), d);
    const angle = core.transport(state.p, q, 0);
    state.p = q;
    state.yaw = wrap(state.yaw + angle);
    state.heading = wrap(state.heading + angle);
    const velocity = rotate({x: state.vx, y: state.vy}, angle);
    state.vx = velocity.x; state.vy = velocity.y;
    return angle;
  }

  // A newly closed door or a slightly inaccurate imported spawn can overlap
  // the body. Correct locally, with bounded travel and no crossing of a new
  // obstacle. Failure leaves the original pose untouched.
  function recover(core, state, list) {
    const trial = {...state};
    let budget = 0.25;
    for (let i = 0; i < 10; i++) {
      let bad = null;
      for (const o of list) {
        const c = clearance(trial.p, o);
        if (c.gap < -EPS && (!bad || c.gap < bad.gap)) bad = c;
      }
      if (!bad) { Object.assign(state, trial); return true; }
      const d = SKIN - bad.gap;
      if (d > budget) return false;
      const outside = list.filter(o => clearance(trial.p, o).gap >= -EPS);
      if (firstContact(trial.p, bad, d, outside) < d - EPS) return false;
      travel(core, trial, bad, d);
      budget -= d;
    }
    return false;
  }

  function sweep(core, state, delta, list) {
    for (let i = 0; i < 8; i++) {
      const d = Math.hypot(delta.x, delta.y);
      if (d <= DIR_EPS) return;
      const v = {x: delta.x / d, y: delta.y / d};
      const hit = firstContact(state.p, v, d, list);
      if (!Number.isFinite(hit)) {
        travel(core, state, v, d);
        return;
      }
      const angle = travel(core, state, v, Math.max(0, hit - SKIN));
      const normals = [];
      for (const obstacle of list) {
        const c = clearance(state.p, obstacle);
        if (c.gap <= 2 * SKIN) normals.push(c);
      }
      if (!normals.length) break;
      const dir = rotate(v, angle);
      delta = slide({x: dir.x * (d - hit), y: dir.y * (d - hit)}, normals);
      const velocity = slide({x: state.vx, y: state.vy}, normals);
      state.vx = velocity.x; state.vy = velocity.y;
    }
    // Degenerate clusters fail closed instead of integrating an untested tail.
    state.vx = 0; state.vy = 0;
  }

  function move(core, player, input, scene, dt) {
    if (finite(dt, 'dt') < 0) throw new RangeError('dt must be nonnegative');
    gap(player.p);
    const state = {...player, p: copy(player.p), yaw: wrap(player.yaw),
      heading: wrap(player.heading ?? 0), vx: finite(player.vx ?? 0, 'vx'),
      vy: finite(player.vy ?? 0, 'vy'), pitch: finite(player.pitch ?? 0, 'pitch'),
      eye: positive(player.eye ?? EYE, 'eye'), radius: positive(player.radius ?? RADIUS, 'radius')};
    if (Math.abs(state.pitch) > PI / 2) throw new RangeError('pitch exceeds a vertical ray');
    const forward = clamp(finite(input.forward ?? 0, 'forward'), -1, 1);
    const right = clamp(finite(input.right ?? 0, 'right'), -1, 1);
    const speed = finite(input.run ? input.runSpeed ?? 1.95 : input.walkSpeed ?? 1.1, 'speed');
    if (speed < 0) throw new RangeError('speed must be nonnegative');
    if (!dt) return state;
    const list = obstacles(scene, state.radius, state.eye + 0.10);
    if (!list || !recover(core, state, list)) {
      state.vx = 0; state.vy = 0;
      return state;
    }
    const norm = Math.hypot(forward, right), scale = speed / Math.max(1, norm);
    const k = norm > 0 ? 13 : 19;
    const duration = Math.min(dt, 0.25), n = Math.ceil(duration * 90), h = duration / n;
    const response = -Math.expm1(-k * h);
    for (let i = 0; i < n; i++) {
      const {x: c, y: s} = unit(state.yaw);
      const tx = scale * (forward * c + right * s), ty = scale * (forward * s - right * c);
      // Exact time integral of dv/dt = k(target-v) in this orthonormal frame.
      const delta = {x: tx * h + (state.vx - tx) * (response / k),
                     y: ty * h + (state.vy - ty) * (response / k)};
      state.vx += (tx - state.vx) * response; state.vy += (ty - state.vy) * response;
      sweep(core, state, delta, list);
    }
    if (Math.hypot(state.vx, state.vy) < 1e-9) { state.vx = 0; state.vy = 0; }
    return state;
  }

  function create(geometry = FP.geometry) {
    const core = selectCore(geometry);
    return Object.freeze({
      ...core, wrap, wallDistance, canStand, preparePassage,
      direction(p, yaw) { gap(p); return unit(finite(yaw, 'yaw')); },
      closest(p, a, b) { return closest(core, p, a, b); },
      wallRay(p, yaw, walls, max) { return wallRay(core, p, yaw, walls, max); },
      ray(player, scene, max = 2.1) { return trace(core, player, scene, max, true); },
      sight(player, scene, max = 8) { return trace(core, player, scene, max, false); },
      move(player, input, scene, dt) { return move(core, player, input, scene, dt); }
    });
  }

  game.Motion = Object.freeze({version: '1.0.0', create});
})(globalThis);
