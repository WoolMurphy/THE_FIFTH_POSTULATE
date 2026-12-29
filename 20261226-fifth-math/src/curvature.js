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
