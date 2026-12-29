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
