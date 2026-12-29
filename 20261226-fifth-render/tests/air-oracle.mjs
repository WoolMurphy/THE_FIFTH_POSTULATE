// node tests/air-oracle.mjs [--json]
//
// Independent CPU experiment in H² × R. No renderer, shaders or browser.
// One unit point light with a finite attenuation core, homogeneous extinction
// and unit scattering albedo. T is the first opaque hit (or view limit).
// No light-to-sample occlusion, multiple scattering, exposure or RGB fitting.
//
// Inputs k>0 (curvature -k²), w=D.z, dimensionless lamp radius R, lamp
// bearing delta relative to the ray azimuth, height Z, range L, core>0,
// extinction sigma and signed HG asymmetry g. All lengths except R are
// physical. Rotation invariance allows u=(1,0), l=(cos delta,sin delta).
//
// The reference uses the distance cosine law, solves for the illuminated
// interval independently, then integrates directly in t with open Gaussian
// rules. The five tested schemes share the same conservative clip,
// physical integrand, maximum ray budget and first hit.
// uniform = equal t, angular = equal theta, split = equal theta on each
// side of zero, allocating at least one tap per nonempty side when n >= 2.
// continuous = n-1 equal angular intervals, splitting only the one that
// strictly spans zero (at zero itself). Uses n-1 or n evaluations for n>=2.
// blendGL = interpolate sorted nodes AND weights between split and whole
// Gauss-Legendre rules before performing n evaluations in angle space.
// With a one-sided interval and mix=0, half the evaluations carry no weight.
import assert from 'node:assert/strict';

const { PI, abs, asinh, atan, atan2, cos, cosh, exp, hypot, max, min,
  sin, sinh, sqrt, tan } = Math;
const budgets = [4, 8, 12, 16];
const schemes = ['blendGL', 'continuous', 'split', 'angular', 'uniform'];
const sq = x => x * x;
const clamp = x => max(-1, min(1, x));
const inverseJacobian = x => x === 0 ? 1 : x / sinh(x);
const seed = 0x41495231;
let state = seed;
function random() {
  state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
  return state / 4294967296;
}
function scenario(name, parameters, group = 'study') {
  const p = { name, group, k: 1, w: 0, R: 3, delta: 0, Z: 0, T: 7,
    L: 3, core: .08, sigma: .13, g: .35, ...parameters };
  assert.ok(p.k > 0 && abs(p.w) <= 1 && p.R >= 0 && p.L > 0 &&
    p.T >= 0 && p.core > 0 && p.sigma >= 0 && abs(p.g) < 1);
  p.q = sqrt((1 - p.w) * (1 + p.w));
  return p;
}

// Reference. For x=kqt the cosine law gives
// sinh²(r/2) = sinh²((R-x)/2) + sinh R sinh x sin²(delta/2).
// This version avoids acosh(1+epsilon) and cancellation on the optical axis.
// Differentiating it gives ds/dt = -mu. At s=0 the point-light direction
// has two one-sided limits. A single sample there is assigned mu=0.
function direct(p) {
  const { k, w, q, Z, R, delta, sigma, core, L, g } = p;
  const a = sinh(R) * sq(sin(delta / 2));
  function sample(t) {
    const x = k * q * t, z = Z - w * t;
    const d = sqrt(sq(sinh((R - x) * .5)) + a * sinh(x));
    const r = 2 * asinh(d), rho = r / k, s = hypot(rho, z);
    const jac = d === 0 ? 1 : r / (2 * d * sqrt(1 + d * d));
    const slope = q * jac * (2 * a * cosh(x) - sinh(R - x)) / k - w * z;
    const mu = s === 0 ? 0 : -slope / s;
    return { r, s, mu, jac, slope }; // slope = (s²)'/2
  }
  function value(t) {
    const { s, mu, jac } = sample(t);
    if (s >= L) return 0;
    const v = s / L;
    const cutoff = (1 - v) * (1 + v) * (1 + v * v);
    const b = 1 + g * g - 2 * g * clamp(mu);
    const phase = (1 - g * g) / (4 * PI * b * sqrt(b));
    return sigma * exp(-sigma * t) * exp(-sigma * s) * phase *
      sq(cutoff) * jac / (s * s + core * core);
  }
  return { sample, value };
}

// Candidate. Fermi coordinates (along, transverse) about the projected ray
// have metric d(transverse)² + cosh²(k transverse) d(along)². Hence distance
// is bounded below by the Euclidean distance in these coordinates. Adding the
// vertical square and completing the square gives s² >= (t-tau)² + B².
// In particular tau need not minimize the actual distance.
function fermi(p) {
  const { k, w, q, Z, R, delta, sigma, core, T, L, g } = p;
  const h = sin(delta) * sinh(R), A = hypot(1, h);
  const foot = asinh(cos(delta) * sinh(R) / A);
  const tau = q * (foot / k) + w * Z;
  const B = hypot(w * (foot / k) - q * Z, asinh(h) / k);
  const b = hypot(B, core);
  const half = sqrt(max(0, (L - B) * (L + B)));
  const lo = max(0, tau - half), hi = min(T, tau + half);
  function sample(t) {
    const H = A * sinh(foot - k * q * t), r = asinh(hypot(h, H));
    const z = Z - w * t, s = hypot(r / k, z), jac = inverseJacobian(r);
    const mu = s === 0 ? 0 : (q * H * jac / k + w * z) / s;
    return { r, s, mu, jac };
  }
  function value(t) {
    const { s, mu, jac } = sample(t);
    if (s >= L) return 0;
    const a = abs(g);
    const base = sq(1 - a) + 2 * a * (1 - Math.sign(g) * clamp(mu));
    return jac / (s * s + core * core) * sq(max(0, 1 - sq(sq(s / L)))) *
      exp(-sigma * (t + s)) * sigma * (1 - g * g) / (4 * PI * base ** 1.5);
  }
  function estimate(n, scheme, meter = null) {
    const angular = scheme !== 'uniform';
    if (B >= L || hi <= lo || sigma === 0) return 0;
    const start = angular ? atan((lo - tau) / b) : lo;
    const stop = angular ? atan((hi - tau) / b) : hi;
    function angleValue(x) {
      const y = tan(x);
      return value(tau + b * y) * b * (1 + y * y); // dt/dtheta
    }
    if (scheme === 'blendGL') {
      if (meter) meter[scheme] += n;
      return blendGL(n, start, stop, B / core, angleValue);
    }
    function panel(a, c, count) {
      if (meter) meter[scheme] += count;
      const step = (c - a) / count;
      let sum = 0;
      for (let i = 0; i < count; i++) {
        const x = a + (i + .5) * step;
        sum += angular ? angleValue(x) : value(x);
      }
      return sum * step;
    }
    // A vanishing subinterval contributes zero because the core is finite
    // and |g|<1. Moving theta=0 through a bin edge therefore has no step.
    if (scheme === 'continuous' && n >= 2) {
      let a = start, sum = 0;
      for (let j = 1; j <= n - 1; j++) {
        const c = j === n - 1 ? stop : start + (stop - start) * j / (n - 1);
        sum += a < 0 && c > 0 ? panel(a, 0, 1) + panel(0, c, 1) : panel(a, c, 1);
        a = c;
      }
      return sum;
    }
    // Split for an almost collinear phase jump. The same n taps
    // now straddle tau even if one side is very short. The integer split
    // can jump as the eye moves and cannot resolve all narrow forward lobes.
    if (scheme === 'split' && n >= 2 && start < 0 && stop > 0) {
      const count = max(1, min(n - 1, Math.round(-n * start / (stop - start))));
      return panel(start, 0, count) + panel(0, stop, n - count);
    }
    return panel(start, stop, n);
  }
  return { tau, B, lo, hi, sample, value, estimate };
}

// In this simply connected nonpositively curved product s² is strictly
// convex on a unit geodesic. The slope is monotone, with at most one zero.
// Find the closest point and the true light range crossings using only the
// direct construction. A tiny illuminated sliver can evade an unsplit rule.
function firstTrue(a, b, predicate) {
  for (let i = 0; i < 72; i++) {
    const t = a + (b - a) * .5;
    if (t === a || t === b) break;
    if (predicate(t)) b = t;
    else a = t;
  }
  return a + (b - a) * .5;
}
function support(p, sample) {
  const { T, L } = p;
  const mid = sample(0).slope >= 0 ? 0 : sample(T).slope <= 0 ? T :
    firstTrue(0, T, t => sample(t).slope >= 0);
  const nearest = sample(mid).s;
  if (nearest >= L) return { lo: mid, mid, hi: mid, nearest };
  const lo = sample(0).s <= L ? 0 : firstTrue(0, mid, t => sample(t).s <= L);
  const hi = sample(T).s <= L ? T : firstTrue(mid, T, t => sample(t).s >= L);
  return { lo, mid, hi, nearest };
}

// Even-order Gauss-Legendre, with no endpoints at a possible phase jump.
// Generate nodes from the Legendre recurrence instead of tabulated constants.
function legendre(n) {
  assert.ok(n > 0 && n % 2 === 0);
  const pairs = [];
  for (let i = 0; i < n / 2; i++) {
    let z = cos(PI * (i + .75) / (n + .5)), derivative;
    for (let j = 0; j < 20; j++) {
      let a = 1, b = z;
      for (let l = 2; l <= n; l++) {
        const next = ((2 * l - 1) * z * b - (l - 1) * a) / l;
        a = b;
        b = next;
      }
      derivative = n * (a - z * b) / (1 - z * z);
      const step = b / derivative;
      z -= step;
      if (abs(step) < 2e-16) break;
    }
    pairs.push([z, 2 / ((1 - z * z) * derivative * derivative)]);
  }
  const integrate = (fn, left, right) => {
    const radius = .5 * (right - left), mid = left + radius;
    let sum = 0;
    for (const [node, weight] of pairs) {
      const dx = node * radius;
      sum += weight * (fn(mid - dx) + fn(mid + dx));
    }
    return radius * sum;
  };
  const nodes = pairs.flatMap(([x, w]) => [[-x, w], [x, w]]).sort((a, b) => a[0] - b[0]);
  // Check the raw rules, including both sets used by the blend.
  for (let j = 0; j < 2 * n; j++) {
    const moment = nodes.reduce((s, [x, w]) => s + w * x ** j, 0);
    assert.ok(abs(moment - (j % 2 ? 0 : 2 / (j + 1))) < 1e-13);
  }
  return { integrate, nodes };
}
const rules = new Map([2, 4, 6, 8, 12, 16, 24].map(n => [n, legendre(n)]));
const coarseRule = rules.get(12).integrate, fineRule = rules.get(24).integrate;

function blendGL(n, lo, hi, ratio, fn) {
  const whole = rules.get(n).nodes, side = rules.get(n / 2).nodes;
  const cut = min(hi, max(lo, 0)), radius = .5 * (hi - lo);
  const x = min(1, max(0, (ratio - .125) / .25));
  const mix = x * x * (3 - 2 * x);
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const [xi, wi] = whole[i], [xs, ws] = side[i % (n / 2)];
    const start = i < n / 2 ? lo : cut, stop = i < n / 2 ? cut : hi;
    const r = .5 * (stop - start);
    const theta = (1 - mix) * (start + r * (1 + xs)) + mix * (lo + radius * (1 + xi));
    const weight = (1 - mix) * r * ws + mix * radius * wi;
    sum += weight * fn(theta);
  }
  return sum;
}

// Sorted interpolation stays positive and preserves constant integrals.
// The interpolant is generally NOT a Gauss rule. Even the linear moment
// changes on an asymmetric interval when both nodes and weights move.
function moments(n) {
  for (const ratio of [0, .125, .25, .375, 1]) {
    for (const [a, b] of [[-1, 0], [-.7, 1.2], [.1, .7]]) {
      let previous = a, count = 0;
      const value = blendGL(n, a, b, ratio, t => {
        assert.ok(t >= previous - 1e-14 && t <= b + 1e-14);
        previous = t;
        count++;
        return 1;
      });
      assert.equal(count, n);
      assert.ok(abs(value - (b - a)) < 1e-13);
    }
  }
  const mixedLinear = blendGL(n, 0, 1, .25, x => x);
  assert.ok(abs(mixedLinear - .5) > 1e-6);
  return { n, mixedLinear };
}

function integrate(p, fn, interval, rule, growth) {
  const { lo, mid, hi, nearest } = interval;
  // Refine on the smaller scale of the scattering angle and the finite core.
  // Different panel ratios are used to check convergence of the reference.
  const tiny = 64 * Number.EPSILON * max(1, p.T);
  const step = min(p.core, nearest > tiny ? nearest : p.core);
  let sum = 0;
  for (const end of [lo, hi]) {
    const side = Math.sign(end - mid), width = abs(end - mid);
    let distance = 0, next = max(tiny, step * .5);
    while (distance < width) {
      const a = mid + side * distance;
      distance = min(width, next);
      const b = distance === width ? end : mid + side * distance;
      sum += rule(fn, min(a, b), max(a, b));
      next *= growth;
    }
  }
  return sum;
}

// Construct fixtures from physical coordinates along and across the ray's
// horizontal geodesic. All subsequent reference evaluations use only R,delta.
function lamp(k, along, across) {
  const x = cosh(k * across) * sinh(k * along), y = sinh(k * across);
  return { R: asinh(hypot(x, y)), delta: atan2(y, x) };
}
// A closed-form independent normalization check. A vertical ray stops at
// the lamp directly overhead. Then mu=1, r=0, t+s=Z. With x=s, define
// J_m = integral from 0 to Z of x^m/(x²+core²) dx. Polynomial division
// gives J_m=Z^(m-1)/(m-1)-core² J_(m-2) for positive even m.
function overhead({ Z, core, L, sigma, g }) {
  const J0 = atan(Z / core) / core;
  const J2 = Z - sq(core) * J0, J4 = Z ** 3 / 3 - sq(core) * J2;
  const J6 = Z ** 5 / 5 - sq(core) * J4, J8 = Z ** 7 / 7 - sq(core) * J6;
  const phase = (1 + g) / (4 * PI * sq(1 - g));
  return phase * sigma * exp(-sigma * Z) * (J0 - 2 * J4 / L ** 4 + J8 / L ** 8);
}
// In this coplanar fixture the unclipped upper angle is fixed. Choose the
// lower angle so 8*(-thetaLo)/(thetaHi-thetaLo) = 1.5. Moving the lamp by
// 2e-8 through this threshold switches the left panel from one tap to two.
const switchB = hypot(.01, .12);
const switchHi = atan(sqrt(9 - .01 ** 2) / switchB);
const switchR = switchB * tan(switchHi * 1.5 / 6.5);
const cases = [
  scenario('axis-small-core', { core: .003, T: 8 }),
  scenario('axis-wide-core', { core: .45, g: 0 }),
  scenario('grazing-core', { delta: 1e-7, Z: -.00002, core: .006 }),
  scenario('source-at-eye', { R: 0, Z: 0, core: .024 }),
  scenario('vertical', { w: 1, R: .7, Z: 2.7, core: .2 }),
  scenario('near-vertical', { w: -.9999999999, R: .001, Z: -2.2 }),
  scenario('lamp-behind', { R: 1.35, delta: PI, g: -.4 }),
  scenario('first-hit', { T: 2.997, core: .01 }),
  scenario('near-flat', { k: 1e-5, R: .00003, delta: .01, Z: .06 }),
  scenario('curved-skew', { k: 2, w: .53, R: 9, delta: -.00028, Z: 2.3 }),
  scenario('off-axis', { k: 1.35, w: -.52, R: 2.7, delta: .37, Z: -1.6 }),
  scenario('forward-lobe', { g: .97, Z: .03, core: .01, T: 8 }, 'stress'),
  scenario('phase-jump', { g: -.75, core: .35, T: 3.021, Z: 1e-6 }, 'stress'),
  scenario('near-eye-jump', { g: .35, core: .35, R: .021, Z: 1e-6 }, 'stress'),
  scenario('strong-extinction', { sigma: 3, R: 3, L: 4, core: .12 }, 'stress'),
  scenario('blend-one-sided', { Z: .021, core: .12, T: 3 }, 'stress'),
  scenario('half-weightless', { R: 2, Z: .0072, L: 2, T: 2, core: .12 }, 'stress'),
  // Support is about 0.0454 m of a 0.8903 m conservative interval. Some
  // rules miss all signal, but its absolute contribution is minute.
  scenario('thin-sliver', { k: 2, w: .5, ...lamp(2, 1.5, .7),
    Z: -.8, L: 1.6643, core: .12, g: 0 }, 'stress'),
  scenario('vertical-exact', { w: 1, R: 0, Z: 3, T: 3, L: 3,
    core: .067, sigma: .19, g: .4 }, 'analytic'),
  scenario('before-switch', { R: switchR - 1e-8, Z: .01, core: .12 }, 'switch'),
  scenario('after-switch', { R: switchR + 1e-8, Z: .01, core: .12 }, 'switch'),
  scenario('no-overlap', { R: 4, L: .55, T: 2 }, 'zero'),
  scenario('lateral-miss', { delta: PI / 2, L: 2 }, 'zero'),
  scenario('zero-extinction', { sigma: 0 }, 'zero'),
  scenario('empty-ray', { T: 0 }, 'zero')
];
for (let i = 0; i < 64; i++) {
  const k = [.5, 1, 1.5, 2][i % 4], w = 1.8 * random() - .9;
  const t = .15 + 5.3 * random(), q = sqrt(1 - w * w);
  const offset = (2 * random() - 1) * random() ** 2;
  cases.push(scenario('seed-' + i, {
    k, w, ...lamp(k, t * q, offset), Z: w * t + (2 * random() - 1) * .45,
    L: 1.5 + 3.5 * random(), T: t + 3 * random(), sigma: .06 + .25 * random(),
    core: .015 + .25 * random(), g: -.3 + .85 * random()
  }));
}

const checks = { samples: 0, phaseDifferences: 0, maxima: {} };
function check(name, error, tolerance, p) {
  assert.ok(error <= tolerance, p.name + ' ' + name + ' error ' + error + ' > ' + tolerance);
  checks.maxima[name] = max(checks.maxima[name] ?? 0, error);
}
function verify(p) {
  const d = direct(p), f = fermi(p), span = support(p, d.sample);
  if (span.hi > span.lo) {
    check('clipLoss', max(0, f.lo - span.lo, span.hi - f.hi), 2e-11, p);
  }
  const points = [span.lo, span.mid, span.hi, min(p.T, max(0, f.tau))];
  for (let j = 0; j <= 32; j++) points.push(p.T * j / 32);
  for (const t of points) {
    const a = d.sample(t), b = f.sample(t);
    checks.samples++;
    check('r', abs(a.r - b.r), 2e-11, p);
    check('s', abs(a.s - b.s), 2e-11, p);
    const lower = sq(t - f.tau) + sq(f.B);
    check('lowerExcess', max(0, lower - sq(a.s)), 2e-11, p);
    if (p.q === 0 || p.delta === 0) check('boundEquality', abs(lower - sq(a.s)), 2e-11, p);
    check('cosineOvershoot', max(0, abs(a.mu) - 1, abs(b.mu) - 1), 2e-11, p);
    if (a.s > 1e-8) {
      check('mu', abs(a.mu - b.mu), 1e-9, p);
      check('integrandScaled', abs(d.value(t) - f.value(t)) / max(1, d.value(t)), 2e-9, p);
    }
    const h = 1e-5 * max(1, abs(t));
    if (a.s > .05 && t > 2 * h && t < p.T - 2 * h) {
      const ds = (d.sample(t - 2 * h).s - 8 * d.sample(t - h).s +
        8 * d.sample(t + h).s - d.sample(t + 2 * h).s) / (12 * h);
      check('muPlusDerivative', abs(ds + b.mu), 2e-9, p);
      checks.phaseDifferences++;
    }
  }
  const coarse = integrate(p, d.value, span, coarseRule, 2);
  const reference = integrate(p, d.value, span, fineRule, 1.65);
  check('referenceScaled', abs(coarse - reference) / max(1, reference), 2e-10, p);
  if (reference > 0) check('referenceRelative', abs(coarse - reference) / reference, 1e-9, p);
  if (p.group === 'analytic') check('verticalExact', abs(overhead(p) - reference), 2e-13, p);
  assert.ok(Number.isFinite(reference) && reference >= 0);
  const byN = {}, taps = {};
  for (const key of ['continuous', 'split']) {
    assert.equal(f.estimate(1, key), f.estimate(1, 'angular'), p.name);
  }
  for (const n of budgets) {
    byN[n] = {};
    taps[n] = {};
    for (const key of schemes) {
      taps[n][key] = 0;
      const value = f.estimate(n, key, taps[n]);
      assert.ok(Number.isFinite(value) && value >= 0);
      assert.ok(taps[n][key] <= n);
      if (p.group === 'zero') assert.equal(reference + value, 0, p.name);
      if (reference > 0) assert.ok(taps[n][key] >= (key === 'continuous' ? n - 1 : n));
      byN[n][key] = value;
    }
  }
  return { input: p, actual: span, conservative: [f.lo, f.hi],
    tau: f.tau, B: f.B, reference, byN, taps };
}
const results = cases.map(verify);
const relative = (r, n, key) => abs(r.byN[n][key] - r.reference) / r.reference;
const study = results.filter(r => r.input.group === 'study' && r.reference > 1e-12);
const stress = results.filter(r => r.input.group === 'stress');
function metrics(n, key) {
  const errors = study.map(r => relative(r, n, key)).sort((a, b) => a - b);
  const worst = study.find(r => relative(r, n, key) === errors.at(-1));
  const total = study.reduce((v, r) => v + r.reference, 0);
  const l1 = study.reduce((v, r) => v + abs(r.byN[n][key] - r.reference), 0);
  const meanTaps = study.reduce((v, r) => v + r.taps[n][key], 0) / study.length;
  return { n, key, meanTaps, median: errors[Math.floor(errors.length / 2)],
    p95: errors[Math.ceil(.95 * errors.length) - 1], max: errors.at(-1),
    worst: worst.input.name, relativeL1: l1 / total };
}
const summary = budgets.flatMap(n => schemes.map(key => metrics(n, key)));
const mixedMoments = budgets.map(moments);

// Move the zero of theta across every boundary of every continuous rule,
// including both endpoints. For the left half vary the source radius at
// fixed far clip. For the right half vary T at fixed source radius.
function probeEdges() {
  const maxChange = { reference: 0, continuous: 0, blendGL: 0 };
  let probes = 0;
  for (const n of budgets) for (let i = 0; i < n; i++) {
    const [a, b] = [-1e-8, 1e-8].map(e => {
      const x = i < n / 2 ? switchB * tan(switchHi * i / (n - 1 - i)) + e : 3;
      const T = i < n / 2 ? 7 : 3 + switchB * tan(switchHi * (n - 1 - i) / i) + e;
      const p = scenario('bin-edge', { R: abs(x), delta: x < 0 ? PI : 0, T, Z: .01, core: .12 });
      const d = direct(p), f = fermi(p);
      return { reference: integrate(p, d.value, support(p, d.sample), fineRule, 1.65),
        continuous: f.estimate(n, 'continuous'), blendGL: f.estimate(n, 'blendGL') };
    });
    for (const key of Object.keys(maxChange)) {
      maxChange[key] = max(maxChange[key], abs(a[key] - b[key]) / a.reference);
      assert.ok(maxChange[key] < 1e-6);
    }
    probes++;
  }
  return { probes, maxChange };
}
const edgeTest = probeEdges();
const [before, after] = results.filter(r => r.input.group === 'switch');
const slotSwitch = {
  R: switchR, n: 8, relativeReferenceChange: abs(after.reference / before.reference - 1),
  relativeSplitChange: abs(after.byN[8].split - before.byN[8].split) / before.reference,
  relativeContinuousChange: abs(after.byN[8].continuous - before.byN[8].continuous) / before.reference,
  relativeBlendGLChange: abs(after.byN[8].blendGL - before.byN[8].blendGL) / before.reference
};
assert.ok(study.length >= 70 && checks.phaseDifferences > 1000);
assert.ok(stress.every(r => r.reference > 0));
assert.ok(slotSwitch.relativeReferenceChange < 1e-6 && slotSwitch.relativeSplitChange > .05);
assert.ok(slotSwitch.relativeContinuousChange < 1e-6 && slotSwitch.relativeBlendGLChange < 1e-6);
assert.ok(relative(results[0], 8, 'angular') < .01);
assert.ok(relative(results[0], 8, 'uniform') > .9);
const lobe = stress.find(r => r.input.name === 'forward-lobe');
assert.ok(relative(lobe, 16, 'angular') > .6 && relative(lobe, 16, 'uniform') < .02);
assert.ok(relative(lobe, 8, 'blendGL') > .25);
const sliver = stress.find(r => r.input.name === 'thin-sliver');
assert.ok(budgets.every(n => ['split', 'angular', 'uniform'].every(key => sliver.byN[n][key] === 0)));
const jumps = stress.filter(r => r.input.name.endsWith('-jump'));
assert.ok(jumps.every(r => relative(r, 8, 'angular') > .25 &&
  ['split', 'continuous', 'blendGL'].every(scheme => relative(r, 8, scheme) < .01)));
if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ seed, budgets, checks, summary, slotSwitch, edgeTest,
    mixedMoments, results }, null, 2));
} else {
  const pct = x => (100 * x).toFixed(3) + '%';
  console.log('PASS · H² × R single-scattering CPU experiment. No GPU or renderer tested.');
  console.log('Geometry and quadrature agreement', JSON.stringify(checks));
  console.log('Study cases', study.length, 'seed', seed, 'relative errors on reference > 1e-12');
  console.log(' n  scheme     mean taps    median      p95       max        L1       worst');
  for (const m of summary) {
    console.log(String(m.n).padStart(2), m.key.padEnd(11), m.meanTaps.toFixed(3).padStart(7),
      ...[m.median, m.p95, m.max, m.relativeL1].map(x => pct(x).padStart(9)), m.worst);
  }
  console.log('Selected cases · reference · ' + schemes.join('/') + ' relative errors at 4, 8, 12, 16');
  for (const r of [results[0], ...stress]) {
    console.log(r.input.name, r.reference.toExponential(6),
      ...budgets.map(n => schemes.map(key => pct(relative(r, n, key))).join('/')));
  }
  console.log('Allocation discontinuity at 8 taps, normalized by reference', JSON.stringify(slotSwitch));
  console.log('Bin-edge continuity probes', JSON.stringify(edgeTest));
  console.log('blendGL linear moment at B/core=.25 on [0,1], exact .5', JSON.stringify(mixedMoments));
  console.log('L1 = sum of absolute errors / sum of reference values. Bright near-axis cases dominate.');
  console.log('Agreement of the two direct rules checks convergence. These are empirical errors.');
}
