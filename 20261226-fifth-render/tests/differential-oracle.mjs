// node tests/differential-oracle.mjs [--json]
//
// Independent double-precision checks of the mathematics behind surface.glsl
// and present.frag.glsl. No renderer import, browser, GLSL execution or GPU
// precision claim. Analytic expressions are compared with displaced rays,
// newly intersected surfaces and physically displaced pupils. Coordinates
// use the bottom-left pixel convention. K = -k², lengths are physical.
import assert from 'node:assert/strict';

const { abs, acosh, asinh, atan2, atanh, cos, cosh, exp, hypot, log,
  max, min, PI, sign, sin, sinh, sqrt, tan, tanh } = Math;
const seed = 0x44494646;
let state = seed;
function range(lo, hi) {
  state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
  return lo + (hi - lo) * (state / 4294967296);
}
const stats = { seed, planes: 0, tiles: 0, tileHops: 0, sectorsSkipped: 0, polarSkipped: 0,
  walls: 0, cylinderFront: 0, cylinderBack: 0, pupils: 0, returning: 0,
  axesClamped: 0, largestUnfilteredWidth: 0, errors: {} };
function check(name, error, limit) {
  assert.ok(Number.isFinite(error) && error <= limit, name + ' error ' + error + ' exceeds ' + limit);
  stats.errors[name] = max(stats.errors[name] ?? 0, error);
}
const sq = x => x * x;
const clamp = (x, lo, hi) => max(lo, min(hi, x));
const xy = a => a.slice(0, 2);
const length = a => hypot(...a);
const scale = (a, f) => a.map(x => x * f);
const add = (a, b) => a.map((x, i) => x + b[i]);
const sub = (a, b) => a.map((x, i) => x - b[i]);
const dot = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0);
const unit = a => scale(a, 1 / (length(a) || 1));
const perp = ([x, y]) => [-y, x];
const det = (a, b) => a[0] * b[1] - a[1] * b[0];
const dir = t => [cos(t), sin(t)];
const wrap = t => atan2(sin(t), cos(t));
const mul = (z, q) => [z[0] * q[0] - z[1] * q[1], z[0] * q[1] + z[1] * q[0]];
const divide = (z, q) => scale([dot(z, q), det(q, z)], 1 / dot(q, q));
const disc = (r, t) => scale(dir(t), tanh(.5 * r));
const error = (a, b) => length(sub(a, b));
const mink = (x, y) => x[0] * y[0] + x[1] * y[1] - x[2] * y[2];

function frame(width, height, yaw, pitch, fov, aspect = width / height) {
  const a = cos(pitch), b = sin(pitch), c = cos(yaw), d = sin(yaw);
  const ty = tan(.5 * fov);
  return { size: [width, height], lens: [ty * aspect, ty], F: [a * c, a * d, b],
    axes: [[d, -c, 0], [-c * b, -d * b, a]] };
}
function ray(f, ndc) {
  const [x, y] = ndc.map((t, i) => t * f.lens[i]);
  return unit(add(f.F, add(scale(f.axes[0], x), scale(f.axes[1], y))));
}
function basis(D) {
  const q = hypot(D[0], D[1]), u = q > 1e-12 ? scale(xy(D), 1 / q) : [1, 0];
  const v = perp(u);
  return { q, u, v, principal: [[...v, 0], [...scale(u, -D[2]), q]] };
}
// A five-point derivative. h is in pixels for texture tests and in physical
// pupil displacement for defocus. Unwrap any angle around its central value.
function derivative(fn, h, angular = -1) {
  const values = [-2, -1, 1, 2].map(j => fn(j * h));
  const center = fn(0);
  return center.map((c, i) => {
    const [a, b, d, e] = values.map(v => i === angular ? wrap(v[i] - c) : v[i] - c);
    return (a - 8 * b + 8 * d - e) / (12 * h);
  });
}
function screenDerivative(f, ndc, axis, fn, h, angular = -1) {
  return derivative(offset => {
    const uv = ndc.slice();
    uv[axis] += 2 * offset / f.size[axis];
    return fn(ray(f, uv));
  }, h, angular);
}

// Independent geometry. Boost by the point c of the Poincare disc.
// This Lorentz map takes (0,0,1) to c and parallel-transports both axes.
function boost(c, X) {
  const w = 2 / (1 - dot(c, c)), P = scale(c, w);
  return [...add(xy(X), scale(P, X[2] + dot(c, X))), dot(P, X) + (w - 1) * X[2]];
}
function endpoint(D, s, k) {
  const { q, u } = basis(D), r = k * s * q;
  return [...scale(u, sinh(r)), cosh(r)];
}
function readFermi(P, axis, k) {
  const x = dot(axis, P), y = det(axis, P);
  // t +/- y = cosh(kU) exp(+/-kV). Avoid subtracting nearly equal numbers.
  const v = sign(y) * (log(P[2] + abs(y)) - log(hypot(1, x)));
  return [asinh(x) / k, v / k, acosh(max(1, P[2])) / k, atan2(y, x)];
}
function exactPlane(chart, D, s, k) {
  const world = boost(chart.eye, endpoint(D, s, k));
  const anchored = boost(scale(chart.anchor, -1), world);
  return readFermi(anchored, dir(chart.yaw), k);
}

// Analytic eye-relative Fermi construction. The datum normal is uploaded
// at the eye. Its direction depends on the phase of the chart derivative.
function eyeFrame({ eye, anchor, yaw }) {
  const d = [1 - dot(anchor, eye), -det(anchor, eye)];
  const [x, y] = mul(divide(sub(eye, anchor), d), dir(-yaw));
  const omega = (1 - dot(eye, eye)) * (1 - dot(anchor, anchor)) / dot(d, d);
  const phase = yaw + 2 * atan2(d[1], d[0]);
  const G = unit(mul(dir(phase), [omega + 2 * x * x, 2 * x * y]));
  const S = 2 * x / omega, V = asinh(2 * y / (omega * hypot(1, S)));
  return { G, S, V };
}
// Evaluate the small/large-argument scalar shortcuts separately so a
// finite-difference test of the formula is not confused with its truncation.
function shortAsinh(x) {
  const a = abs(x);
  if (a < .05) return x * (1 + x * x * (-1 / 6 + .075 * x * x));
  if (a > 4096) return sign(x) * (log(a) + Math.LN2);
  return sign(x) * log(a + sqrt(1 + a * a));
}
function analyticPlane(chart, D, s, k, shortcuts = false) {
  const { q, u, v } = basis(D), r = min(shortcuts ? 26 : Infinity, k * s * q);
  const { G, S: rawS, V } = eyeFrame(chart);
  const S = shortcuts ? clamp(rawS, -1e16, 1e16) : rawS;
  const inverse = shortcuts ? shortAsinh : asinh;
  const sr = shortcuts && r < .01 ? r * (1 + r * r / 6) : sinh(r);
  const cr = hypot(1, sr);
  const a = dot(u, G), b = det(G, u), C = hypot(1, S);
  let X = S * cr + C * sr * a;
  let Xr = S * sr + C * cr * a;
  if (a * sign(S) < -.9 && abs(S) > .5) {
    const diff = add(u, scale(G, sign(S))), chord = .5 * dot(diff, diff);
    const small = sr / (C + abs(S));
    X = sign(S) * (abs(S) * exp(-r) - small + C * sr * chord);
    Xr = sign(S) * (-C * exp(-r) - small + C * cr * chord);
    if (!shortcuts) stats.returning++;
  }
  const T = unit(sub(scale(u, Xr / C), scale(v, b)));
  const metric = shortcuts && abs(X) > 4096 ? 1 / abs(X) : 1 / hypot(1, X);
  const t = V + inverse(b * sr * metric);
  const sv = !shortcuts ? sinh(t) : abs(t) < .014 ? t * (1 + t * t / 6) : sinh(clamp(t, -37, 37));
  const sh = hypot(X * metric, sv) / metric;
  const radial = unit(add(scale(T, X), scale(perp(T), sv / hypot(1, sv))));
  return { T, metric, radial, angular: k / sh,
    coords: [inverse(X) / k, t / k, inverse(sh) / k, atan2(sv, X * metric)] };
}

// Two routes through a tiled horizontal plane. The reference uses ordinary
// Lorentz half-turns and the candidate folds the Poincare chart while
// accumulating conformal phases. Differentials stop at material seams.
function tileSpec(p, q, angle) {
  const ch = cos(PI / q) / sin(PI / p), sh = sqrt(ch * ch - 1);
  return { ch, sh, radius: sh / ch,
    normals: Array.from({ length: p }, (_, i) => dir(angle + 2 * PI * i / p)) };
}
function nearest(spec, p) {
  return spec.normals.reduce((a, b) => dot(b, p) > dot(a, p) ? b : a);
}
function exactTile(chart, D, s, k) {
  const { tile, eye, rotation } = chart;
  const e = endpoint(D, s, k);
  let X = boost(eye, [...mul(xy(e), dir(rotation)), e[2]]);
  const route = [];
  for (let hop = 0; hop < 64; hop++) {
    const n = nearest(tile, X);
    route.push(tile.normals.indexOf(n));
    const gap = X[2] * tile.sh - dot(n, X) * tile.ch;
    if (gap >= -1e-12) {
      return { sector: route.join('/'), coords: readFermi(X, n, k), edge: asinh(gap) / k };
    }
    const M = [...scale(n, tile.sh), tile.ch];
    X = sub(scale(M, -2 * mink(X, M)), X);
  }
  throw new Error('Lorentz tile reference did not converge');
}
function analyticTile(chart, D, s, k) {
  const { eye, rotation, tile } = chart, { u, q } = basis(D);
  const w = mul(scale(u, tanh(.5 * k * q * s)), dir(rotation));
  const den = [1 + dot(eye, w), det(eye, w)];
  let p = divide(add(eye, w), den);
  let phase = unit(divide(dir(rotation), mul(den, den)));
  let axis, hop = 0;
  for (; hop < 16; hop++) {
    axis = nearest(tile, p);
    if (2 * dot(axis, p) <= tile.radius * (1 + dot(p, p)) + 1e-6) break;
    const c = scale(axis, tile.radius), d = [1 - dot(c, p), -det(c, p)];
    p = divide(sub(c, p), d);
    phase = scale(unit(divide(phase, mul(d, d))), -1);
  }
  assert.ok(hop < 16);
  stats.tileHops = max(stats.tileHops, hop);
  const [x, y] = divide(p, axis), omega = 1 - dot(p, p);
  const H = [2 * x / omega, 2 * y / omega], metric = 1 / hypot(1, H[0]);
  const g = unit([omega + 2 * x * x, 2 * x * y]);
  const T = divide(mul(g, axis), phase);
  const gap = (tile.radius * (1 + dot(p, p)) - 2 * x) / omega;
  return { T, metric, radial: divide(unit(p), phase), angular: k / length(H),
    coords: [asinh(H[0]) / k, asinh(H[1] * metric) / k,
      asinh(length(H)) / k, atan2(H[1], H[0])],
    edge: asinh(gap / sqrt(1 - sq(tile.radius))) / k };
}

// Predicted pixel derivatives in the parallel frame. The horizontal
// transverse Jacobi field grows as sinh(r)/r. At a fixed surface the
// endpoint must also slide along the ray until it lies in the tangent plane.
function footprint(f, D, s, k, N) {
  const { q, v } = basis(D), r = k * s * q, transverse = [...v, 0];
  const scaleH = r ? sinh(r) / r : 1;
  const pixels = f.size.map((n, i) => 2 * f.lens[i] / n);
  const cosine = dot(D, f.F), incidence = dot(D, N);
  assert.ok(incidence < -1e-5);
  const steps = f.axes.map((e, i) => {
    const delta = sub(e, scale(D, dot(e, D)));
    const horizontal = scale(transverse, (scaleH - 1) * dot(delta, transverse));
    const J = scale(add(delta, horizontal), s * pixels[i] * cosine);
    return sub(J, scale(D, dot(J, N) / incidence));
  });
  const area = s * s * scaleH * pixels[0] * pixels[1] * cosine ** 3 / (-incidence);
  return { steps, area };
}
function gradientCheck(label, predicted, measured, area, metric = 1) {
  for (let i = 0; i < 2; i++) {
    const a = predicted[i], b = measured[i];
    check(label + 'Derivative', error(a, b) / max(1, length(b)), 3e-7);
    const width = hypot(predicted[0][i], predicted[1][i]);
    const observed = hypot(measured[0][i], measured[1][i]);
    check('width', abs(width - observed) / max(1, observed), 3e-7);
    stats.largestUnfilteredWidth = max(stats.largestUnfilteredWidth, width);
    if (width !== clamp(width, .00002, .35)) stats.axesClamped++;
  }
  // det(dU,dV) is a texture area. Undo the Fermi compression before
  // comparing the numerical area with the wavefront's solid-angle density.
  const measuredArea = abs(det(measured[0], measured[1])) / metric;
  check(label + 'AreaRelative', abs(measuredArea / area - 1), 3e-5);
}
function checkPlane(f, ndc, s, k, chart) {
  const D = ray(f, ndc), z = D[2] * s, N = [0, 0, -sign(z)];
  const { steps, area } = footprint(f, D, s, k, N);
  const h = min(.025, .001 / max(.001, ...steps.map(a => length(a) * k)));
  const ref = d => {
    const path = z / d[2];
    return chart.tile ? exactTile(chart, d, path, k) : { coords: exactPlane(chart, d, path, k) };
  };
  const center = ref(D), label = chart.tile ? 'tile' : 'plane';
  if (center.coords[2] * k < .04) { stats.polarSkipped++; return; }
  let seam = false;
  const measured = f.axes.map((_, i) => screenDerivative(f, ndc, i, d => {
    const hit = ref(d);
    if (hit.sector !== center.sector) seam = true;
    return hit.coords;
  }, h, 3));
  if (seam) { stats.sectorsSkipped++; return; }
  const model = chart.tile ? analyticTile(chart, D, s, k) : analyticPlane(chart, D, s, k);
  const diff = sub(model.coords, center.coords);
  diff[3] = wrap(diff[3]);
  check(label + 'Coordinates', length(diff), 2e-8);
  if (chart.tile) {
    stats.tiles++;
    check('tileEdge', abs(center.edge - model.edge), 2e-8);
  } else {
    const approx = analyticPlane(chart, D, s, k, true);
    const delta = sub(approx.coords, model.coords);
    delta[3] = wrap(delta[3]);
    check('scalarShortcut', length(delta), 2e-7);
    stats.planes++;
  }
  const { T, metric, radial, angular } = model;
  const predicted = steps.map(j => [dot(T, j), dot(perp(T), j) * metric,
    dot(radial, j), dot(perp(radial), j) * angular]);
  gradientCheck(label, predicted, measured, area, metric);
}

// Re-intersect a fixed vertical geodesic or the actual geodesic circle of
// a cylinder. The reference never differentiates the plane or cylinder
// intersection formula. The cylinder root is continued locally by Newton.
function checkVertical(f, ndc, s, k, incidence, branch) {
  const D = ray(f, ndc), { q, u, v } = basis(D);
  const r = s * k * q, X = endpoint(D, s, k);
  const N = add(scale(u, -cos(incidence)), scale(v, sin(incidence)));
  const orientation = sign(incidence) || 1;
  const T = scale(perp(N), branch || -orientation);
  const lift = e => add(scale([...scale(u, cosh(r)), sinh(r)], dot(e, u)),
    scale([...v, 0], dot(e, v)));
  const normal = lift(N), tangent = lift(T);
  const R = min(.67, .32 * r), sh = sinh(R), ch = cosh(R);
  const C = sub(scale(X, ch), scale(normal, branch * sh));
  const { steps, area } = footprint(f, D, s, k, [...N, 0]);
  const predicted = steps.map(J => [dot(T, J), J[2]]);
  function intersect(d) {
    const a = basis(d);
    let rho;
    if (!branch) {
      rho = atanh(normal[2] / dot(a.u, normal));
    } else {
      const U = dot(a.u, C);
      rho = r;
      for (let i = 0; i < 5; i++) {
        const c = cosh(rho), h = sinh(rho);
        rho -= (C[2] * c - U * h - ch) / (C[2] * h - U * c);
      }
    }
    const path = rho / (k * a.q), P = endpoint(d, path, k);
    const y = mink(P, tangent);
    const along = branch ? sh * Math.asin(y / sh) : asinh(y);
    return [along / k, path * d[2]];
  }
  const h = min(.02, (branch ? .001 * R : .001) / max(.001, ...steps.map(a => length(a) * k)));
  const measured = f.axes.map((_, i) => screenDerivative(f, ndc, i, intersect, h));
  gradientCheck(branch ? 'cylinder' : 'wall', predicted, measured, area);
  if (branch) {
    // Independent orientation test. T must follow increasing polar angle
    // about C for either side root, even when the inward side is seen.
    const y = clamp(det(u, C) / sh, -1, 1);
    const reconstructed = add(scale(u, -sqrt(1 - y * y)), scale(v, -branch * y));
    check('cylinderTangent', error(scale(perp(reconstructed), branch), T), 2e-11);
    if (branch > 0) stats.cylinderFront++;
    else stats.cylinderBack++;
  } else {
    const line = unit(scale(xy(normal), -1));
    const faceN = scale(unit(add(scale(u, dot(line, u) / cosh(r)), scale(v, dot(line, v)))), -1);
    check('wallTangent', error(scale(perp(faceN), -orientation), T), 2e-12);
    stats.walls++;
  }
}

// Ray-local paraxial aperture, perpendicular to the individual chief ray.
// Focus is a distance along that ray. This is a first-order lens model,
// without diffraction, foreground recovery or integration over a physical
// fixed aperture plane. Coordinates below are FINAL output pixels.
function betaCoth(beta, path) {
  const x = beta * path;
  if (x < .015) return (1 + x * x / 3) / path;
  const e = exp(-2 * x);
  return beta * (1 + e) / (1 - e);
}
function defocus(f, ndc, s, focus, k, aperture) {
  const D = ray(f, ndc), { q, principal } = basis(D);
  const beta = k * q;
  const slopes = [betaCoth(beta, s) - betaCoth(beta, focus), 1 / s - 1 / focus];
  // The sign is useful for finite differences. Both columns acquire the
  // same sign, so taking absolute values preserves the blur ellipse.
  return principal.map((P, j) => f.axes.map((axis, i) => {
    const dp = dot(P, axis) - ndc[i] * f.lens[i] * dot(P, f.F);
    return aperture * slopes[j] * dp * f.size[i] / (2 * f.lens[i] * dot(D, f.F));
  }));
}
function displacedPupil(f, D, s, focus, k, axis, offset) {
  // Move the pupil along a transverse geodesic. Express both stationary
  // targets in its parallel-transported chart, take the inverse exponential
  // and project each actual direction to screen. No coth or Jacobi formula.
  const h = length(xy(axis));
  const pupil = h ? scale(xy(axis), tanh(.5 * k * offset * h) / h) : [0, 0];
  function image(path) {
    const P = boost(scale(pupil, -1), endpoint(D, path, k));
    const radial = asinh(hypot(P[0], P[1])) / k;
    const Y = [...scale(unit(xy(P)), radial), path * D[2] - offset * axis[2]];
    return f.axes.map((e, i) => dot(e, Y) * f.size[i] / (2 * f.lens[i] * dot(f.F, Y)));
  }
  return sub(image(focus), image(s));
}
function major([x, y]) {
  const a = dot(x, x), b = dot(y, y), c = dot(x, y);
  return sqrt(.5 * (a + b + hypot(a - b, 2 * c)));
}
function capped(cols, limit) {
  const factor = min(1, limit / max(1e-16, major(cols)));
  return cols.map(col => scale(col, factor));
}
function spiralReach([x, y]) {
  let p = [.42, .91], farthest = 0;
  for (let i = 0; i < 10; i++) {
    const step = add(scale(x, p[0]), scale(y, p[1]));
    farthest = max(farthest, length(step) * sqrt((i + .55) * .1));
    p = mul(p, [-.73736888, .67549029]);
  }
  return farthest;
}
function checkPupil(f, ndc, s, focus, k) {
  const D = ray(f, ndc), aperture = .003;
  const predicted = defocus(f, ndc, s, focus, k, aperture);
  const h = min(.0003, .0008 * s, .0008 * focus);
  for (const [i, P] of basis(D).principal.entries()) {
    const measured = derivative(a => displacedPupil(f, D, s, focus, k, P, a), h);
    const expected = scale(measured, aperture);
    check('defocusPixelsScaled', error(predicted[i], expected) / max(1, length(expected)), 2e-8);
  }
  if (s === focus) check('inFocus', major(predicted), 1e-14);
  const limit = 5.5, bounded = capped(predicted, limit);
  check('majorAfterLimit', abs(major(bounded) - min(limit, major(predicted))), 2e-12);
  check('spiralExcess', max(0, spiralReach(bounded) - limit), 2e-12);
  stats.pupils++;
}

// This specific off-axis case falsifies clipping each projected column
// separately. The two projected directions are no longer orthogonal.
function limitWitness() {
  const f = frame(1280, 720, 0, .6, PI / 2);
  const pixel = [1248, 701], ndc = pixel.map((x, i) => 2 * (x + .5) / f.size[i] - 1);
  checkPupil(f, ndc, .3, 2.4, 1);
  const matrix = defocus(f, ndc, .3, 2.4, 1, .003), limit = 5.5;
  const legacy = matrix.map(v => scale(v, min(1, limit / length(v))));
  const corrected = capped(matrix, limit);
  assert.ok(major(legacy) > 6.8 && spiralReach(legacy) > 6.6);
  assert.ok(spiralReach(corrected) <= limit);
  return { pixel, matrix, limit, separateMajor: major(legacy), separateSpiral: spiralReach(legacy),
    correctedMajor: major(corrected), correctedSpiral: spiralReach(corrected) };
}

// Precision and range witnesses. These are scalar experiments and do not
// predict actual GLSL rounding, instruction fusion or D24 quantization.
function rangeWitnesses() {
  const f = Math.fround, S = sinh(16), C = cosh(16), r = 9;
  const naive = f(f(f(S) * f(cosh(r))) - f(f(C) * f(sinh(r))));
  const stable = f(f(f(S) * f(exp(-r))) - f(f(sinh(r)) / f(C + S)));
  const expected = sinh(16 - r);
  assert.ok(abs(naive - expected) > 100);
  check('floatReturnRelative', abs(stable / expected - 1), 2e-7);
  // Opposite near-rim chart points can exceed the shader's 1e16 storage
  // cap for sinh(kU0), even for a nearby visible floor sample.
  const t = .99999999, exactU = 4 * atanh(t);
  const rim = { eye: [t, 0], anchor: [-t, 0], yaw: 0 };
  const cappedU = analyticPlane(rim, [0, 0, -1], 1, 1, true).coords[0];
  assert.ok(exactU - cappedU > .6);
  for (const x of [.04999999, .05, 4096, 4096.001, 1e10]) {
    check('asinhShortcut', abs(shortAsinh(x) - asinh(x)), 1.5e-8);
  }
  const radial = [];
  for (const rho of [8, 11]) {
    const camera = frame(401, 401, 0, -atan2(1, rho), PI / 2), D = ray(camera, [0, 0]);
    const { steps } = footprint(camera, D, hypot(1, rho), 1, [0, 0, 1]);
    const dr = hypot(steps[0][0], steps[1][0]);
    const dv = hypot(steps[0][1], steps[1][1]) / cosh(rho);
    check('ringDerivative', abs(dr - 2 * (1 + rho * rho) / 401), 2e-14);
    radial.push({ rho, radial: dr, fermiV: dv, clampedU: min(.35, dr) });
  }
  return { returnAlongDatum: { naive, stable, expected }, nearRim: { exactU, cappedU }, radial };
}

const tiles = [[5, 4], [6, 6], [7, 3]].map(([p, q]) => tileSpec(p, q, PI / 2));
function seamWitness() {
  // The two nearest-side Fermi charts meet on the sector bisector. U
  // agrees by reflection symmetry while V reverses. A cross-seam pixel
  // cannot be certified by a smooth one-chart derivative.
  const chart = { eye: [0, 0], tile: tiles[1], rotation: 0 };
  const theta = PI / 2 + PI / 6, pitch = -PI / 4, s = Math.SQRT1_2;
  const [left, right] = [-1e-7, 1e-7].map(e => {
    const f = frame(801, 601, theta + e, pitch, 1.4);
    return exactTile(chart, ray(f, [0, 0]), s, 1);
  });
  assert.notEqual(left.sector, right.sector);
  check('sectorSymmetry', abs(left.coords[0] - right.coords[0]) + abs(left.coords[1] + right.coords[1]), 1e-12);
  const jump = abs(left.coords[1] - right.coords[1]);
  assert.ok(jump > .4);
  const count = stats.sectorsSkipped;
  checkPlane(frame(801, 601, theta, pitch, 1.4), [0, 0], s, 1, chart);
  assert.equal(stats.sectorsSkipped, count + 1);
  return { sectorVJump: jump };
}

for (let i = 0; i < 144; i++) {
  const k = [.35, 1, 1.3, 2][i % 4];
  const width = [401, 961, 1280][i % 3], height = [251, 539, 720][i % 3];
  // Nonidentical lens and target aspects also test rounded internal sizes.
  const f = frame(width, height, range(-PI, PI), range(-1.3, 1.3), range(.6, 1.95),
    i % 5 ? width / height : 16 / 9);
  const ndc = [range(-.94, .94), range(-.94, .94)], D = ray(f, ndc);
  const { q } = basis(D);
  const focus = range(.4, 5);
  checkPupil(f, ndc, i % 12 === 0 ? focus : range(.1, 7), focus, k);
  if (abs(D[2]) > .12 && q > .15) {
    const path = range(.18, 4.6) / (k * q);
    const eye = disc(range(.02, .8), range(-PI, PI));
    const anchor = disc(range(.02, 1.3), range(-PI, PI));
    checkPlane(f, ndc, path, k, { eye, anchor, yaw: range(-PI, PI) });
    checkPlane(f, ndc, path, k,
      { eye, tile: tiles[i % tiles.length], rotation: range(-PI, PI) });
  }
  if (q > .22) {
    const path = range(.4, 3.15) / (k * q), angle = range(-1, 1);
    for (const branch of [0, 1, -1]) checkVertical(f, ndc, path, k, angle, branch);
  }
}
for (const pitch of [PI / 2, PI / 2 - 1e-6, -PI / 2]) {
  const f = frame(801, 601, .77, pitch, 1.28);
  checkPlane(f, [0, 0], 1.35, 1, { eye: [.12, .13], anchor: [.07, -.18], yaw: -.71 });
  checkPupil(f, [0, 0], .34, 2.7, 2);
}
for (const distance of [.009, .011, 1.1]) {
  const f = frame(801, 601, .12, -.5, 1.2);
  checkPlane(f, [0, 0], distance, 1, { eye: [0, 0], anchor: [-.3, -.1], yaw: -.12 });
}
for (const k of [1e-5, .004, .015, 1.3, 2]) {
  checkPupil(frame(1600, 900, .46, Math.asin(.6), 1.2), [0, 0], 4, 2, k);
}
const limit = limitWitness();
const witnesses = { ...rangeWitnesses(), ...seamWitness() };
assert.ok(stats.planes > 90 && stats.tiles > 90 && stats.tileHops >= 2);
assert.ok(stats.walls > 110 && stats.cylinderFront === stats.cylinderBack);
assert.ok(stats.returning > 0 && stats.axesClamped > 0);
if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ stats, limit, witnesses }, null, 2));
} else {
  console.log('PASS · Independent CPU differentials on smooth surface interiors. GPU untested.');
  console.log('Finite differences and area checks', JSON.stringify(stats));
  console.log('Off-axis blur limits in final pixels', JSON.stringify(limit));
  console.log('Numerical range and filtering examples', JSON.stringify(witnesses));
}
