/**
 * Independent double-precision reference for a finite geodesic wall in H² × R.
 * No FP imports, no GL context, no clipping or culling. See docs/verification-design.zh-CN.md.
 *
 * xy components use the axes of the Poincaré chart at the eye, in orthonormal
 * units. z is the Euclidean height. Normals are parallel-transported back to
 * the eye along the horizontal geodesic, then expressed in those same xy axes.
 * All distances, including u, are intrinsic. The lower endpoint of u is wall.a.
 *
 * Ordinary tests should stay well away from the unit-circle boundary, grazing
 * angles and pixel/surface ties. The fallback broadens the numerical envelope.
 * Neither binary64 construction can recover information lost in the inputs.
 */

const EPS = Number.EPSILON;
const RETRY = Symbol('conditioned poorly in the world chart');
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] - a[2] * b[2];
const mix = (a, x, b, y) => [
  a * x[0] + b * y[0],
  a * x[1] + b * y[1],
  a * x[2] + b * y[2],
];
const diskFactor = p => 1 - (p[0] * p[0] + p[1] * p[1]);
const disk = x => [x[0] / (1 + x[2]), x[1] / (1 + x[2])];
const advance = (x, v, r) => mix(Math.cosh(r), x, Math.sinh(r), v);
const finite = values => values.every(Number.isFinite);

function checkedFactor(point) {
  const c = diskFactor(point);
  if (!(c > 0) || !finite([point[0], point[1]])) {
    throw new RangeError('A finite point strictly inside the Poincaré disk is required.');
  }
  return c;
}

/** Pinhole direction at integer pixel (i,j), origin at top left, vertical fov in radians. */
export function ray(camera, i, j, W, H) {
  const { yaw, pitch, fov } = camera;
  if (![i, j, W, H].every(Number.isSafeInteger) || i < 0 || j < 0 || i >= W || j >= H) {
    throw new RangeError('Expected an integer pixel inside a positive-size viewport.');
  }
  if (!finite([yaw, pitch, fov]) || fov <= 0 || fov >= Math.PI) {
    throw new RangeError('Expected finite yaw, pitch and vertical 0 < fov < π.');
  }
  // Pixel-space focal length. First rotate the (forward, left, up) camera
  // coordinates about its left axis, then around the vertical yaw axis.
  const f = 0.5 * H / Math.tan(0.5 * fov);
  const left = 0.5 * (W - 1) - i;
  const up = 0.5 * (H - 1) - j;
  const length = Math.hypot(f, left, up);
  const horizontal = f * Math.cos(pitch) - up * Math.sin(pitch);
  return [
    (horizontal * Math.cos(yaw) - left * Math.sin(yaw)) / length,
    (horizontal * Math.sin(yaw) + left * Math.cos(yaw)) / length,
    (f * Math.sin(pitch) + up * Math.cos(pitch)) / length,
  ];
}

function frame(p, u) {
  const [x, y] = p;
  const c = diskFactor(p);
  const tangent = (a, b) => {
    const h = 2 * (a * x + b * y) / c;
    return [a + h * x, b + h * y, h];
  };
  return {
    origin: [2 * x / c, 2 * y / c, (2 - c) / c],
    along: tangent(u[0], u[1]),
    across: tangent(-u[1], u[0]),
  };
}

function query(camera, dir, wall, curvature) {
  const { position: p, eyeHeight: z0 } = camera;
  const { a, b, bottom, top } = wall;
  const cp = checkedFactor(p);
  const ca = checkedFactor(a);
  const cb = checkedFactor(b);
  const [dx, dy, dz] = dir;
  const h = Math.hypot(dx, dy);
  const norm = Math.hypot(h, dz);
  if (!finite([dx, dy, dz, norm, z0, bottom, top, curvature]) || norm === 0 || curvature >= 0) {
    throw new RangeError('Expected a nonzero finite direction, finite heights and negative curvature.');
  }
  if (h === 0 || top <= bottom || (a[0] === b[0] && a[1] === b[1])) return null;
  if ((a[0] === p[0] && a[1] === p[1]) || (b[0] === p[0] && b[1] === p[1])) return null;
  return {
    p, cp, a, ca, b, cb, bottom, top, z0, k: Math.sqrt(-curvature),
    q: h / norm, w: dz / norm, u: [dx / h, dy / h],
  };
}

function localNormal(u, radial, transverse) {
  const n = Math.hypot(radial, transverse);
  return [
    (radial * u[0] - transverse * u[1]) / n,
    (radial * u[1] + transverse * u[0]) / n,
    0,
  ];
}

function finish(test, r, arc, nr, nt) {
  const { q, w, k, z0, u, bottom, top } = test;
  const distance = r / (q * k);
  const z = z0 + w * distance;
  const tolerance = 128 * EPS * Math.max(1, Math.abs(z0), Math.abs(z));
  if (z < bottom - tolerance || z > top + tolerance) return null;
  const normal = localNormal(u, nr, nt);
  const result = { distance, u: arc / k, z, normal };
  if (!finite([distance, result.u, z, ...normal])) {
    throw new RangeError('The sample is outside the finite binary64 reference envelope.');
  }
  return result;
}

/** World Lorentz plane against the exponential ray. No observer-centered disk coordinates. */
function byHyperboloid(test) {
  const { p, cp, u, a, ca, b, cb } = test;
  if (Math.min(cp, ca, cb) < 0.04) return RETRY;
  const { origin, along, across } = frame(p, u);
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const d = Math.hypot(dx, dy);
  const ell = 2 * Math.asinh(d / Math.sqrt(ca * cb));

  // H(a) = ca A, ΔH = H(b) − H(a). Applying J after the Euclidean cross
  // product gives N = J(A × B) / sinh(ell). Form differences *before*
  // the cross product so short segments do not subtract two large vectors.
  const ha = [2 * a[0], 2 * a[1], 2 - ca];
  const dc = dx * (a[0] + b[0]) + dy * (a[1] + b[1]);
  const dh = [2 * dx, 2 * dy, dc];
  const denom = 2 * d * Math.hypot(Math.sqrt(ca * cb), d); // ca cb sinh(ell)
  const n = [
    (ha[1] * dh[2] - ha[2] * dh[1]) / denom,
    (ha[2] * dh[0] - ha[0] * dh[2]) / denom,
    (ha[1] * dh[0] - ha[0] * dh[1]) / denom,
  ];
  const alpha = dot(origin, n);
  const beta = dot(along, n);
  if (!finite([alpha, beta]) || Math.abs(alpha) < 1e-8 || Math.abs(beta) < 1e-8) return RETRY;
  if (Math.sign(alpha) === Math.sign(beta)) return null;
  const gap = Math.abs(beta) - Math.abs(alpha);
  if (Math.abs(gap) < 0.002 * Math.abs(beta)) return RETRY;
  if (gap <= 0) return null;
  const r = 0.5 * Math.log1p(2 * Math.abs(alpha) / gap);
  const x = advance(origin, along, r);
  // T = (B − cosh(ell) A) / sinh(ell), evaluated using the same ΔH.
  const tangent = mix(ca / denom, dh, (dc - 2 * d * d / ca) / denom, ha);
  const arc = Math.asinh(dot(x, tangent));
  if (!Number.isFinite(arc) || Math.min(Math.abs(arc), Math.abs(ell - arc)) < 1e-8) {
    return RETRY;
  }
  if (arc < 0 || arc > ell) return null;
  // At the root, <N,E_r> = beta / cosh(r). Turn it toward the viewer.
  const nr = -Math.abs(beta) / Math.cosh(r);
  const nt = -Math.sign(beta) * dot(across, n);
  return finish(test, r, arc, nr, nt);
}

// Project directly from disk to the upper half-plane. The view ray becomes
// i exp(r). This path never constructs a hyperboloid, Klein line or Lorentz normal.
function halfPlanePoint(test, z, cz) {
  const { p, cp, u } = test;
  const dx = z[0] - p[0];
  const dy = z[1] - p[1];
  const m = cp - p[0] * dx - p[1] * dy;  // Re(1 − conj(p) z)
  const n = p[1] * dx - p[0] * dy;        // Im(1 − conj(p) z)
  const f = u[0] * dx + u[1] * dy;
  const g = u[0] * dy - u[1] * dx;
  const divisor = (m - f) ** 2 + (n - g) ** 2;
  const x = 2 * (n * f - m * g) / divisor;
  const y = cp * cz / divisor;
  if (!finite([x, y]) || !(y > 0)) throw new RangeError('Ill-conditioned half-plane chart.');
  // Snap only within a scale-aware roundoff allowance for an endpoint on the ray.
  const tol = 32 * EPS * (Math.abs(n * f) + Math.abs(m * g) + Math.hypot(dx, dy)) / divisor;
  return [Math.abs(x) <= tol ? 0 : x, y];
}

function byHalfPlane(test) {
  const [xa, ya] = halfPlanePoint(test, test.a, test.ca);
  const [xb, yb] = halfPlanePoint(test, test.b, test.cb);
  if (Math.sign(xa) === Math.sign(xb)) return null; // Same side, or collinear.
  const delta = xb - xa;
  const wa = Math.sqrt(Math.abs(xb / delta));
  const wb = Math.sqrt(Math.abs(xa / delta));
  const g = Math.hypot(wa * xa, wa * ya, wb * xb, wb * yb);
  if (g <= 1 + 32 * EPS) return null; // At or behind the eye.
  const arc = 2 * Math.asinh(Math.hypot(xa, ya - g) / (2 * Math.sqrt(ya * g)));
  // Circle center c on the real axis. A normal toward i is (c,−g).
  // In the radial/transverse frame (+y,−x) that is (−g,−c). Avoid division by delta.
  const twiceDeltaCenter = delta * (xb + xa) + (yb - ya) * (yb + ya);
  return finish(test, Math.log(g), arc, -2 * g * Math.abs(delta),
    -Math.sign(delta) * twiceDeltaCenter);
}

/**
 * Return null or {distance,u,z,normal}. Closed segment and height bounds,
 * strictly forward transverse hits only. Apply near/far clipping in the caller.
 */
export function hitWall(camera, dir, wall, curvature = -1) {
  const test = query(camera, dir, wall, curvature);
  if (!test) return null;
  const result = byHyperboloid(test);
  return result === RETRY ? byHalfPlane(test) : result;
}

/** Explicit second path for conditioning and sign checks. */
export function hitWallByHalfPlane(camera, dir, wall, curvature = -1) {
  const test = query(camera, dir, wall, curvature);
  return test && byHalfPlane(test);
}

function stream(seed) {
  if (!Number.isSafeInteger(seed)) throw new RangeError('Expected an integer seed.');
  let s = seed >>> 0 || 0x6d2b79f5;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

/**
 * Each ten fixtures include seven constructed hits and three controlled misses
 * (height, behind eye, finite extent). The target exists before any ray test.
 */
export function* knownCases(count = 100, seed = 0x5f1f7026) {
  if (!Number.isSafeInteger(count) || count < 0) throw new RangeError('Expected a nonnegative count.');
  const random = stream(seed);
  const angle = () => (2 * random() - 1) * Math.PI;
  const scales = [0.5, 0.8, 1, 1.2, 1.5, 2];
  for (let i = 0; i < count; i++) {
    const mode = i % 10;
    const k = scales[Math.floor(scales.length * random())];
    const curvature = -k * k;
    const phase = angle();
    const radius = 0.43 * Math.sqrt(random());
    const position = [radius * Math.cos(phase), radius * Math.sin(phase)];
    const eyeHeight = 0.92 + 0.87 * random();
    const theta = angle();
    const u = [Math.cos(theta), Math.sin(theta)];
    const w = 1.9 * random() - 0.95;
    const q = Math.sqrt(1 - w * w);
    const bound = w < 0 ? (eyeHeight - 0.24) / -w : (3.35 - eyeHeight) / w;
    const limit = Math.min(2.5, 2.3 / (k * q), bound);
    const distance = 0.14 + (limit - 0.14) * random();
    const z = eyeHeight + distance * w;
    const r = k * q * distance;
    const { origin, along, across } = frame(position, u);
    const x = advance(origin, along, r);
    const er = advance(along, origin, r);
    const gamma = (random() < 0.5 ? 1 : -1) * (0.2 + (Math.PI - 0.4) * random());
    const cosine = Math.cos(gamma);
    const sine = Math.sin(gamma);
    const tangent = mix(cosine, er, sine, across);
    const left = 0.11 + 0.74 * random();
    const right = 0.11 + 0.74 * random();
    const first = mode === 9 ? 0.5 * left : -left;
    const last = mode === 9 ? first + right : right;
    const a = disk(advance(x, tangent, first));
    const b = disk(advance(x, tangent, last));
    const reverse = random() < 0.5;
    const bottom = mode === 7 ? z + 0.08 : Math.max(0.01, z - 0.08 - 0.4 * random());
    const top = mode === 7 ? z + 0.36 : z + 0.08 + 0.4 * random();
    const wall = { a: reverse ? b : a, b: reverse ? a : b, bottom, top };
    const sign = mode === 8 ? -1 : 1;
    const dir = [sign * q * u[0], sign * q * u[1], sign * w];
    const camera = {
      position, eyeHeight,
      yaw: Math.atan2(dir[1], dir[0]), pitch: Math.asin(dir[2]), fov: 0.83 + 0.65 * random(),
    };
    const input = { camera, dir, wall, curvature };
    const expected = mode < 7 ? {
      distance, z, u: (reverse ? right : left) / k,
      normal: localNormal(u, -Math.abs(sine), Math.sign(sine) * cosine),
    } : null;
    yield { input, expected };
  }
}

/** Array form for differential tests against renderers, pickers or other implementations. */
export function generateCases(count = 100, seed = 0x5f1f7026) {
  return Array.from(knownCases(count, seed), item => item.input);
}
