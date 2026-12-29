'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const g = require('../geometry.js');
const ref = require('../tools/audit-oracle.cjs');
const { sin, cos, tanh, sinh, cosh, atanh, acosh, PI } = Math;
const pt = (x, y = 0) => ({ x, y });
const O = pt(0), P = pt(0.5);
const radial = (d, a) => pt(tanh(d / 2) * cos(a), tanh(d / 2) * sin(a));
const proof = (name, fn) => test('audit proof / ' + name, fn);

// Independent threshold oracle for d(0,2^-j)=2 atanh(2^-j)/sqrt(Kabs).
// Direct power series with 320 fractional bits. Each integer division loses
// less than one unit and the whole positive omitted tail is < 1 unit for j>=1.
// No engine transcendental or production interval function enters the oracle.
const D = 1n << 320n, B = 1n << 1074n;
const units = x => ref.binary64(x) * D / B;
function distanceBox(j, Kabs, rounded = false) {
  const n = 192n, a = BigInt(j);
  let sum = 0n;
  for (let i = 0n; i < n; ++i) {
    const odd = 2n * i + 1n;
    sum += (2n * D) / (odd << (a * odd));
  }
  const root = rounded ? units(Math.sqrt(Kabs)) : ref.sqrtFloor(ref.binary64(Kabs) * D * D / B);
  return [sum * D / (root + 1n), ((sum + n + 1n) * D + root - 1n) / root];
}
const exactCases = [
  // j, -K, R, expected sign of d-R when K is interpreted exactly.
  [1, 5, 0.49131435167570303, 1],
  [1, 18, 0.2589453997373644, -1],
  [3, 1 + Number.EPSILON, 0.25131442828090605, -1]
];

test('audit proof / rounding sqrt(-K) really can reverse a clearance comparison', () => {
  for (const [j, magnitude, r, sign] of exactCases) {
    const [l, h] = distanceBox(j, magnitude);
    const [l2, h2] = distanceBox(j, magnitude, true);
    assert.ok(sign > 0 ? h2 < units(r) && units(r) < l : h < units(r) && units(r) < l2);
  }
  const base = 1.0986122886681096, margin = 0.55 * Number.EPSILON;
  const [lo, hi] = distanceBox(1, 1);
  assert.ok(units(base) + units(margin) < lo && hi < units(base + margin));
});

function run(plan, path, walls, radius, options = {}) {
  const p = plan.provePath(path, walls, radius, options);
  assert.equal(p.bits, options.bits ?? 160);
  assert.ok(Number.isSafeInteger(p.evaluations) && p.evaluations >= 0);
  assert.ok(Number.isSafeInteger(p.comparisons) && p.comparisons >= 0);
  switch (p.status) {
    case 'clear':
      assert.ok(p.minimumMargin > 0);
      break;
    case 'blocked': {
      const w = p.witness;
      assert.ok(w.t >= 0 && w.t <= 1);
      assert.ok(w.pathIndex >= 0 && w.pathIndex < Math.max(path.length - 1, 1));
      assert.ok(w.wallIndex >= 0 && w.wallIndex < walls.length);
      assert.ok(w.distanceUpper >= 0 && w.distanceUpper < w.requiredLower);
      break;
    }
    case 'inconclusive':
      assert.ok(p.interval[0] >= 0 && p.interval[1] <= 1 && p.interval[0] <= p.interval[1]);
      assert.ok(p.reason);
      break;
    default:
      assert.fail('unknown proof status ' + p.status);
  }
  return p;
}
function pointWall(plan, r, options) {
  return run(plan, [0], [[1, 1]], r, options);
}
function fixed(vertices, target = -1) {
  return g.curvaturePlan({ vertices, mode: 'scaled', toCurvature: target });
}

proof('certificates use the input curvatures and the exact sum of radius and margin', () => {
  for (const [j, magnitude, radius, sign] of exactCases) {
    const plan = fixed([O, pt(2 ** -j)], -magnitude);
    const result = pointWall(plan, radius, { bits: 256 });
    if (sign > 0) {
      assert.equal(result.status, 'clear');
      assert.ok(units(result.minimumMargin) <= distanceBox(j, magnitude)[0] - units(radius));
    } else {
      // A strict witness in binary64 is impossible: the rounded-up distance
      // already equals the physical threshold at the most dangerous endpoint.
      assert.equal(result.status, 'inconclusive');
    }
  }
  const nearIdentity = fixed([O, pt(0.125)], -(1 + Number.EPSILON));
  assert.equal(pointWall(nearIdentity, exactCases[2][2], { scaleRadius: true }).status, 'clear');
  const radius = 1.0986122886681096, margin = 0.55 * Number.EPSILON;
  const c = pointWall(fixed([O, P]), radius, { margin });
  assert.equal(c.status, 'clear');
  assert.ok(units(c.minimumMargin) <= distanceBox(1, 1)[0] - units(radius) - units(margin));
  // At k=17/8 the rounded-up distance and rounded-down required radius
  // collide. With scaleRadius the same violation is reportable at k=1.
  const larger = 1.0986122886681098 + Number.EPSILON;
  const recovered = pointWall(fixed([O, P], -4.515625), larger, { scaleRadius: true });
  assert.equal(recovered.status, 'blocked');
  assert.equal(recovered.witness.t, 0);
  assert.ok(units(recovered.witness.distanceUpper) >= distanceBox(1, 1)[1]);
  assert.ok(recovered.witness.requiredLower <= larger);
});

proof('static minimum can be internal to both chords, invariant under reversal', () => {
  // In Klein coordinates the supports are the vertical chords x=0 and x=16/21.
  // The x-axis joins their perpendicular feet, both interior to the segments.
  const q = [pt(0, -0.25), pt(0, 0.25), pt(0.5, -0.25), pt(0.5, 0.25)];
  const plan = fixed(q), d = atanh(16 / 21);
  assert.ok(q.slice(0, 2).every(a => q.slice(2).every(b => ref.distance(a, b) > d + 0.01)));
  for (const [path, wall] of [[[0, 1], [2, 3]], [[3, 2], [0, 1]]]) {
    const good = run(plan, path, [wall], d - 1e-8);
    assert.equal(good.status, 'clear');
    assert.ok(good.minimumMargin <= 1.000001e-8);
    const bad = run(plan, path, [wall], d + 1e-8);
    assert.equal(bad.status, 'blocked');
    assert.ok(bad.witness.distanceUpper >= d - 2e-15);
    assert.ok(bad.witness.requiredLower <= d + 1e-8);
  }
});

proof('crossings, endpoint overlap, repeated vertices and unresolved equality', () => {
  const q = [pt(-0.5), P, pt(0, -0.5), pt(0, 0.5), O, pt(0.25)];
  const plan = fixed(q);
  for (const [path, wall] of [[[0, 1], [2, 3]], [[5, 0], [4, 1]], [[4], [0, 1]],
    [[4, 4], [4, 4]], [[0, 4], [4, 3]]]) {
    assert.equal(run(plan, path, [wall], 1e-8).status, 'blocked');
    assert.equal(run(plan, path, [wall], 0, { maxDepth: 0 }).status, 'inconclusive');
  }
  const indexed = run(plan, [0, 4, 1], [[3, 3], [5, 5]], 0.01);
  assert.equal(indexed.status, 'blocked');
  assert.equal(indexed.witness.wallIndex, 1);
  assert.equal(indexed.witness.pathIndex, 1);
});

proof('inflating the threshold for motion can never manufacture a collision witness', () => {
  const plan = g.curvaturePlan({ vertices: [O, P], mode: 'radial', toCurvature: -4 });
  const coarse = pointWall(plan, 1, { maxDepth: 0 });
  assert.notEqual(coarse.status, 'blocked');
  const fine = pointWall(plan, 1, { maxDepth: 10 });
  assert.equal(fine.status, 'clear');
  assert.ok(units(fine.minimumMargin) <= distanceBox(1, 1)[0] - units(1));
  const scaled = fixed([O, P], -4);
  const hit = pointWall(scaled, 0.75);
  assert.equal(hit.status, 'blocked');
  assert.ok(hit.witness.distanceUpper >= Math.log(3) / (1 + hit.witness.t) - 2e-15);
  const clear = pointWall(scaled, 0.75, { scaleRadius: true });
  assert.equal(clear.status, 'clear');
  assert.ok(2n * units(clear.minimumMargin) <= distanceBox(1, 1)[0] - units(0.75));
});

proof('a player slips through a moving wall between safe start, middle and end frames', () => {
  const base = u => atanh(tanh(2 * u) * cos(PI / 6)) / u;
  const a = radial(base(1.25), 0), b = radial(2, -PI / 6), c = radial(2, PI / 6);
  const plan = g.curvaturePlan({ vertices: [a, b, c], mode: 'radial', toCurvature: -4 });
  const path = [0], walls = [[1, 2]], radius = 0.03;
  for (const u of [1, 1.5, 2]) assert.ok(Math.abs(base(u) - base(1.25)) > radius);
  for (const scaleRadius of [false, true]) {
    const coarse = run(plan, path, walls, radius, { maxDepth: 0, scaleRadius });
    assert.equal(coarse.status, 'inconclusive');
    const checked = run(plan, path, walls, radius, { maxDepth: 6, scaleRadius });
    assert.equal(checked.status, 'blocked');
    const w = checked.witness, u = 1 + w.t;
    const trueDistance = Math.abs(base(u) - base(1.25));
    assert.ok(trueDistance <= w.distanceUpper + 2e-13);
    assert.ok(w.requiredLower <= (scaleRadius ? radius / u : radius) + 2e-15);
  }
});

proof('tree transport uses ordered boosts and keeps a straight corridor tractable', () => {
  // T_(-1/2)(1/4+i/4)=-.32+.24i. Rescale this local ray, and then
  // translate along the rescaled first ray. The order matters.
  function child(u) {
    const w = tanh(u * atanh(0.5)), l = tanh(u * atanh(0.4));
    const x = -0.8 * l, y = 0.6 * l, a = 1 + w * x, b = w * y, den = a * a + b * b;
    return pt(((x + w) * a + y * b) / den, (y * a - (x + w) * b) / den);
  }
  const mark = child(1.5);
  const bent = g.curvaturePlan({ mode: 'tree', toCurvature: -4,
    vertices: [O, P, pt(0.25, 0.25), mark], parents: [-1, 0, 1, -1] });
  const hit = run(bent, [2], [[3, 3]], 0.01);
  assert.equal(hit.status, 'blocked');
  const u = 1 + hit.witness.t;
  assert.ok(ref.distance(mark, child(u), u) <= hit.witness.distanceUpper + 2e-14);
  const far = pt(1 - 2 ** -17);
  const straight = g.curvaturePlan({ mode: 'tree', toCurvature: -4,
    vertices: [O, P, far], parents: [-1, 0, 1] });
  const c = run(straight, [0], [[2, 2]], 1, { bits: 256, maxDepth: 0 });
  assert.equal(c.status, 'clear');
  assert.ok(c.minimumMargin <= ref.distance(O, far) - 1);
});

proof('fan and nested arc fractions use intrinsic length, not the projective chord fraction', () => {
  const a = Math.log(3), c = acosh(25 / 9);
  const altitude = u => acosh(cosh(u * a) / cosh(u * c / 2));
  const d = u => altitude(u) / (4 * u);
  const chordFraction = u => atanh(sinh(altitude(u)) / (3 + cosh(altitude(u)))) / u;
  assert.ok(d(1) > 0.14 && d(2) < 0.14 && chordFraction(2) > 0.14);
  for (const sign of [1, -1]) {
    const fan = g.curvaturePlan({ mode: 'fan', toCurvature: -4,
      vertices: [O, P, pt(0, sign * 0.5)],
      attachments: [{ a: 1, b: 2, t: 0.5 }, { a: 0, b: 3, t: 0.25 }] });
    const hit = run(fan, [4], [[0, 0]], 0.14);
    assert.equal(hit.status, 'blocked');
    assert.ok(hit.witness.distanceUpper >= d(1 + hit.witness.t) - 2e-14);
    const clear = run(fan, [4], [[0, 0]], 0.08);
    assert.equal(clear.status, 'clear');
    assert.ok(clear.minimumMargin <= d(2) - 0.08 + 2e-14);
  }
});

proof('coincident attachment endpoints, low precision and true point separation', () => {
  const flat = fixed([O, pt(2 ** -120)]);
  const tiny = pointWall(flat, 2 ** -120, { bits: 64, maxDepth: 0 });
  assert.notEqual(tiny.status, 'blocked');
  const resolved = pointWall(flat, 2 ** -120, { bits: 384 });
  assert.equal(resolved.status, 'clear');
  assert.ok(units(resolved.minimumMargin) <= distanceBox(120, 1)[1] - units(2 ** -120));
  const duplicate = g.curvaturePlan({ mode: 'tree', toCurvature: -4,
    vertices: [O, P, P], parents: [-1, 0, 1],
    attachments: [{ a: 1, b: 2, t: 0.37 }, { a: 2, b: 3, t: 0.5 }] });
  const hit = run(duplicate, [4], [[1, 1]], 0.01);
  assert.equal(hit.status, 'blocked');
  assert.ok(hit.witness.distanceUpper < 0.01);
});

proof('integer constrained derivatives cross-check projective active sets', () => {
  const d = 2 ** -46, x = 1 - 2 ** -42;
  // Distinct supports almost coincident, horizon scale, asymptotic at (1,0),
  // and a slanted pair whose endpoints are not symmetric.
  for (const vertices of [
    [pt(0.25, -0.125), pt(0.25, 0.125), pt(0.25 + d, -0.125), pt(0.25 + d, 0.125)],
    [pt(x, -(2 ** -23)), pt(x, 2 ** -23), pt(0.5, -0.125), pt(0.5, 0.125)],
    [pt(-0.25), P, pt(0, 0.5), pt(0.25, 0.25)],
    [pt(-0.3, 0.2), pt(-0.5, -0.1), pt(0.25, -0.6), pt(0.5, -0.2)]
  ]) {
    const { distance } = ref.closestSeparated(...vertices), plan = fixed(vertices);
    const delta = distance * 1e-10;
    const a = run(plan, [0, 1], [[2, 3]], distance - delta, { bits: 256 });
    assert.equal(a.status, 'clear');
    assert.ok(a.minimumMargin <= delta * 1.00001);
    const b = run(plan, [0, 1], [[2, 3]], distance + delta, { bits: 256 });
    assert.equal(b.status, 'blocked');
    assert.ok(b.witness.distanceUpper >= distance);
  }
});

proof('a chain of noncommuting boosts agrees with independent disk translations', () => {
  const negate = p => pt(-p.x, -p.y);
  function translate(a, b) {
    const u = a.x + b.x, v = a.y + b.y;
    const w = 1 + a.x * b.x + a.y * b.y, z = a.x * b.y - a.y * b.x;
    const den = w * w + z * z;
    return pt((u * w + v * z) / den, (v * w - u * z) / den);
  }
  const chain = [pt(0.15, -0.2), P, pt(0.25, 0.25), pt(0.25, 0.25), pt(-0.2, 0.3)];
  function moved(lambda) {
    let q = chain.at(-1);
    for (let i = chain.length - 1; i > 0; --i) {
      const a = chain[i - 1], v = translate(negate(a), chain[i]);
      const norm = Math.hypot(v.x, v.y);
      if (norm === 0) continue;
      const f = tanh((lambda - 1) * atanh(norm)) / norm;
      const translation = pt(f * v.x, f * v.y);
      q = translate(a, translate(translation, translate(negate(a), q)));
    }
    return q;
  }
  for (const target of [-0.75, -3]) {
    const ratio = Math.sqrt(-target / 2), mark = moved((1 + ratio) / 2);
    const plan = g.create({ curvature: -2 }).curvaturePlan({
      mode: 'tree', toCurvature: target, vertices: [...chain, mark],
      parents: [-1, 0, 1, 2, 3, -1]
    });
    const bad = run(plan, [4], [[5, 5]], 0.001);
    assert.equal(bad.status, 'blocked');
    const w = bad.witness, lambda = 1 + w.t * (ratio - 1);
    assert.ok(ref.distance(mark, moved(lambda), Math.SQRT2 * lambda) <= w.distanceUpper + 2e-13);
    const good = run(plan, [3], [[4, 4]], 0.15);
    assert.equal(good.status, 'clear');
    assert.ok(good.minimumMargin <= ref.distance(chain[3], chain[4], Math.SQRT2) - 0.15 + 2e-14);
  }
});

proof('subnormal output and a large curvature ratio preserve directed inequalities', () => {
  const m = Number.MIN_VALUE;
  const scaled = fixed([O, pt(m)]);
  const ok = pointWall(scaled, 0, { bits: 2048 });
  assert.equal(ok.status, 'clear');
  assert.ok(ok.minimumMargin <= 2 * m);
  const bad = pointWall(scaled, 4 * m, { bits: 2048 });
  assert.equal(bad.status, 'blocked');
  assert.equal(bad.witness.distanceUpper, 3 * m);
  const extreme = g.create({ curvature: -m }).curvaturePlan({
    mode: 'scaled', vertices: [O, P], toCurvature: -1e300
  });
  const low = pointWall(extreme, 3e161, { scaleRadius: true, bits: 64 });
  assert.notEqual(low.status, 'blocked');
  const clear = pointWall(extreme, 3e161, { scaleRadius: true, bits: 2048 });
  assert.equal(clear.status, 'clear');
  assert.ok(clear.minimumMargin <= (Math.log(3) - 3e161 * Math.sqrt(m)) / 1e150 * (1 + 1e-14));
});

proof('invalid budgets are rejected and exhausted precision cannot silently pass', () => {
  const plan = fixed([O, P]);
  for (const opts of [{ bits: 63 }, { bits: 2049 }, { bits: 88.5 }, { maxDepth: 53 },
    { maxIntervals: 0 }, { margin: -0.25 }]) {
    assert.throws(() => pointWall(plan, 0.1, opts), RangeError);
  }
  assert.equal(run(plan, [0], [], 1).minimumMargin, Infinity);
  const long = g.curvaturePlan({ mode: 'radial', vertices: [O, pt(0.999)], toCurvature: -1e6 });
  const remote = pointWall(long, 0.1, { maxDepth: 0 });
  assert.equal(remote.status, 'inconclusive');
});

proof('fan angles accumulate over more than one triangle in either direction', () => {
  for (const sign of [-1, 1]) {
    // Three equal-radius points make two isosceles triangles at the pole.
    const vertices = [O, pt(5 / 8), pt(3 / 8, sign / 2), pt(-3 / 8, sign / 2)];
    const a = ref.distance(O, vertices[1]);
    const sides = [ref.distance(vertices[1], vertices[2]), ref.distance(vertices[2], vertices[3])];
    const diagonal = u => {
      const s = sinh(u * a);
      const half = sides.map(c => Math.asin(sinh(u * c / 2) / s));
      return 2 * Math.asinh(s * sin(half[0] + half[1])) / u;
    };
    assert.ok(diagonal(1) > 2.7 && diagonal(2) < 2.5);
    const fan = g.curvaturePlan({ mode: 'fan', vertices, toCurvature: -4 });
    const yes = run(fan, [1], [[3, 3]], 1.8);
    assert.equal(yes.status, 'clear');
    assert.ok(yes.minimumMargin <= diagonal(2) - 1.8 + 2e-14);
    const no = run(fan, [1], [[3, 3]], 2.5);
    assert.equal(no.status, 'blocked');
    assert.ok(no.witness.distanceUpper >= diagonal(1 + no.witness.t) - 2e-14);
  }
});

proof('a real-valued clearance certificate is independent of public chart collapse', () => {
  const vertices = [pt(0.25, 0.5), pt(0.25 + 1e-12, 0.5), pt(0.25, 0.5 + 1e-12)];
  const plan = g.curvaturePlan({ mode: 'fan', vertices, toCurvature: -1e-10 });
  const check = pointWall(plan, 1e-13);
  assert.equal(check.status, 'clear');
  assert.ok(check.minimumMargin <= ref.distance(vertices[0], vertices[1]) - 1e-13);
  assert.throws(() => plan.at(1), RangeError);
});
