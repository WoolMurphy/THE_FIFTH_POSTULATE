'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const g = require('../geometry.js');
const ref = require('../tools/audit-oracle.cjs');
const { PI, cos, sin } = Math;
const O = { x: 0, y: 0 };
const near = (x, y, tol = 2e-13) =>
  assert.ok(Math.abs(x - y) <= tol, x + ' vs ' + y + ' +/- ' + tol);
const radial = (r, angle) => ({ x: Math.tanh(r / 2) * cos(angle), y: Math.tanh(r / 2) * sin(angle) });
function angle(a, b, c) {
  const d = ref.bearing(b, a) - ref.bearing(b, c);
  return Math.abs(Math.atan2(sin(d), cos(d)));
}

test('audit / six triangle solvers agree with disk points, integer Lorentz and Klein integration', () => {
  for (const k of [0.5, 1, 2]) for (const [x, y, theta] of [
    [0.25, 0.42, 0.7], [1.2, 1.45, 1.8], [0.55, 1.6, 0.3], [0.8, 0.8, 2.3]
  ]) {
    const model = g.create({ curvature: -k * k });
    const P = radial(y, theta), Q = radial(x, 0), R = O;
    const a = ref.distance(Q, R, k), b = ref.distance(P, R, k), c = ref.distance(P, Q, k);
    const A = angle(Q, P, R), B = angle(P, Q, R), C = angle(P, R, Q);
    const area = ref.kleinArea([P, R, Q], k, 32);
    const expected = { a, b, c, A, B, C, area };
    const ssa = model.triangleSSA(a, b, A);
    const match = ssa.find(t => Math.abs(t.C - C) < 1e-12);
    assert.ok(match, JSON.stringify({ expected, ssa }));
    for (const t of [
      model.triangleSSS(a, b, c), model.triangleSAS(a, b, C), model.triangleAAA(A, B, C),
      model.triangleASA(A, c, B), model.triangleAAS(A, B, a), match
    ]) {
      for (const key of Object.keys(expected)) near(t[key], expected[key], 2e-12);
    }
  }
});

test('audit / near-degenerate AAA and double SSA retain a positive branch', () => {
  const t = g.triangleAAA(PI - 1e-5, 2e-6, 2e-6);
  // The old direct sin(A + defect/2) produced a negative triangle margin.
  near(t.b + t.c - t.a, 2.29128785e-11, 3e-15);
  for (const A of [0.5, 0.01, 1]) {
    const solutions = g.triangleSSA(1, 1 + Number.EPSILON, A);
    assert.equal(solutions.length, 2);
    // Implicit differentiation of cosh(a) = cosh(b)cosh(c) -
    // sinh(b)sinh(c)cos(A) at b=a, c=0 gives dc/db=1/cos(A).
    near(solutions[1].c / Number.EPSILON, 1 / cos(A), 5e-14);
    assert.ok(solutions[1].C > 0 && solutions[1].defect > 0);
  }
  const big = g.triangleSAS(700, 700, 1e-30);
  // Exact tan(A) = cot(C/2) / cosh(700) in this isosceles case.
  near(big.A / (1 / Math.tan(5e-31) / Math.cosh(700)), 1, 5e-13);
  assert.equal(big.A, big.B);
  near(big.c, 1400 + 2 * Math.log(5e-31), 5e-13);
});

test('audit / tiny angles and very long sides avoid intermediate underflow and overflow', () => {
  // The square of sin(C/2) is subnormal here although the final
  // angle is about 9.29e-4. The first form of atan is independent.
  const corner = g.triangleSAS(380, 380, 4e-162);
  const A = Math.atan(1 / (Math.tan(2e-162) * Math.cosh(380)));
  near(corner.A / A, 1, 2e-13);
  near(corner.B / A, 1, 2e-13);
  for (const triangle of [
    g.triangleAAS(0.7, 0.9, 710), g.triangleSAS(710, 710, 1e-310)
  ]) {
    near(triangle.A + triangle.B + triangle.C + triangle.defect, PI, 3e-13);
  }
  const aas = g.triangleAAS(1e-10, 0.9, 700);
  // The omitted corrections in log sinh x = x - ln 2 + O(e^-2x)
  // are smaller than the least positive binary64 for x >= 680.
  near(aas.b, 700 + Math.log(sin(0.9) / sin(1e-10)), 5e-13);
  near(aas.c, 2 * Math.asinh(sin((PI - 0.9 - 1e-10) / 2) /
    Math.sqrt(sin(0.9) * sin(1e-10))), 5e-13);
  const asa = g.triangleASA(1e-160, 690, 1e-160);
  const h = 1e-160 * Math.cosh(345);
  near(asa.a, 345, 2e-13);
  near(asa.b, 345, 2e-13);
  near(asa.C, 2 * Math.acos(h), 1e-15);
  near(asa.defect / (2 * Math.asin(h) - 2e-160), 1, 1e-13);
  const [ssa] = g.triangleSSA(690, 680, 1e-20);
  const sinB = 1e-20 * Math.exp(-10);
  near(ssa.B / sinB, 1, 2e-13);
  near(ssa.c, 2 * Math.asinh(1 / Math.sqrt(1e-20 * sinB)), 5e-13);
});

test('audit / area and clockwise transport follow winding multiplicity, without reducing modulo 2pi', () => {
  const star = Array.from({ length: 7 }, (_, j) => radial(1.63, 0.28 + 4 * PI * j / 7));
  const loop = [{ x: -0.4, y: 0.15 }, { x: 0.5, y: -0.3 },
    { x: -0.33, y: -0.48 }, { x: 0.25, y: 0.56 }];
  for (const path of [star, star.concat(star, star), star.slice().reverse(),
    loop, loop.concat(loop.slice().reverse())]) {
    const a = ref.kleinArea(path, 1, 32), refined = ref.kleinArea(path, 1, 64);
    near(a, refined, 3e-13);
    near(g.signedArea(path), refined, 3e-13);
    const rotation = path.reduce((sum, p, i) =>
      sum + ref.transport(p, path[(i + 1) % path.length]), 0);
    near(rotation, -refined, 3e-13);
    near(g.holonomy(path).rotation, rotation);
    near(g.pathTransport(path, 1, true).rotation, rotation);
  }
  const winding = g.locatePoint(star, O);
  assert.equal(winding.location, 'inside');
  assert.equal(winding.winding, 2);
  assert.equal(g.containsPoint(star, O, { rule: 'evenodd' }), false);
  assert.equal(g.locatePoint(star.slice().reverse(), O).winding, -2);
});

test('audit / inverse holonomy hits angle targets beyond one revolution', () => {
  for (const k of [0.25, 1, 2.5]) for (const rotation of [1e-7, -0.8, 2 * PI, -3 * PI]) {
    const model = g.create({ curvature: -k * k });
    const n = 7, center = { x: 0.16, y: -0.09 };
    const polygon = model.regularForHolonomy(center, n, rotation, 0.3);
    const beta = 2 * Math.atan((1 / Math.tan(PI / n)) / Math.cosh(k * polygon.radius));
    near((n - 2) * PI - n * beta, Math.abs(rotation), 8e-15);
    const path = polygon.vertices;
    const transport = path.reduce((sum, p, i) => sum + ref.transport(p, path[(i + 1) % n]), 0);
    near(transport, rotation, 4e-14);
    near(model.signedArea(path) * k * k, -rotation, 4e-14);
    for (const p of path) near(ref.distance(center, p, k), polygon.radius, 2e-14 / k);
  }
});

test('audit / the conformal image of a true disk has an offset Euclidean center', () => {
  const c = { x: -0.41, y: 0.57 }, radius = 0.74;
  const image = g.diskCircle(c, radius);
  assert.ok(Math.hypot(c.x - image.center.x, c.y - image.center.y) > 0.02);
  for (let i = 0; i < 9; ++i) {
    const t = 2 * PI * i / 9;
    const q = { x: image.center.x + image.radius * cos(t),
      y: image.center.y + image.radius * sin(t) };
    near(ref.distance(c, q), radius, 2e-15);
  }
  // A very remote center can still have a nearby, clearly visible arc.
  const p = { x: 1 - 2 ** -53, y: 0 };
  const d = ref.distance(O, p);
  for (const k of [0.5, 1, 4]) {
    const model = g.create({ curvature: -(k * k) });
    for (const rho of [32, 34, 36, 37]) {
      const z = model.diskCircle(p, rho / k);
      near(z.center.x - z.radius, Math.tanh((d - rho) / 2), 6e-15);
    }
  }
});

test('audit / H² × R has flat vertical planes and direction-dependent wavefront area', () => {
  const p = g.create({ curvature: -4 }).product;
  const X = { x: 1, y: 0, z: 0 }, Y = { x: 0, y: 1, z: 0 };
  const Z = { x: 0, y: 0, z: 1 };
  near(p.sectionalCurvature(X, Y), -4);
  near(p.sectionalCurvature(Y, Z), 0);
  near(p.sectionalCurvature(X, { x: 3, y: 4, z: 3 }), -4 * 16 / 25);
  near(p.areaDensity(Z, 2.5), 6.25);
  near(p.areaDensity(X, 2.5), 2.5 * Math.sinh(5) / 2);
  // Check the area using two measured infinitesimal ray separations.
  const eye = { x: 0.12, y: -0.23, z: 2.5 }, s = 1.3, pitch = 0.72, eps = 2e-5;
  const v = (yaw, a) => ({ x: cos(yaw) * cos(a), y: sin(yaw) * cos(a), z: sin(a) });
  const ray = (yaw, a) => p.rayAt(eye, v(yaw, a), s);
  const metric = (a, b) => Math.hypot(ref.distance(a, b, 2), a.z - b.z);
  const dPitch = metric(ray(0, pitch - eps), ray(0, pitch + eps)) / (2 * eps);
  const dYaw = metric(ray(-eps, pitch), ray(eps, pitch)) / (2 * eps);
  near(dPitch * dYaw / cos(pitch), p.areaDensity(v(0, pitch), s), 1e-8);
});

test('audit / H² × R camera uses a tangent log and true arclength, not a disk chord', () => {
  const eye = { x: 0.22, y: -0.47, z: 1.65 }, yaw = 0.73;
  const p = g.product;
  const camera = p.camera({ position: eye, heading: yaw, pitch: 0, aspect: 1, verticalFov: PI / 2 });
  for (const [x, y] of [[0, 0], [0.4, 0.8], [-0.8, -0.4], [1.2, 0.25]]) {
    const q = camera.at(x, y, 2.2);
    const d = ref.distance(eye, q);
    near(Math.hypot(d, q.z - eye.z), 2.2);
    near(ref.bearing(eye, q), yaw - Math.atan(x));
    near((q.z - eye.z) / d, y / Math.hypot(1, x));
    const projection = camera.project(q);
    near(projection.x, x);
    near(projection.y, y);
    near(projection.depth, 2.2 / Math.hypot(1, x, y));
    assert.equal(projection.visible, Math.abs(x) <= 1);
  }
  const vertical = p.camera({ position: eye, heading: yaw, pitch: PI / 2 });
  const directlyAbove = vertical.at(0, 0, 3);
  near(directlyAbove.x, eye.x);
  near(directlyAbove.y, eye.y);
  near(directlyAbove.z, eye.z + 3);
  assert.equal(camera.project(directlyAbove), null);
});

test('audit / almost straight opposing angle cannot produce a side longer than the sum', () => {
  // An isosceles triangle has tan((pi-C)/2)=tan(A)*cosh(k*a).
  // Keep this small complement separately. Rounding C and taking sin(C)
  // used to give c=2.0443... with a=b=1.
  for (const k of [0.5, 1, 4]) {
    const model = g.create({ curvature: -(k * k) });
    for (const A of [1e-6, 1e-10, 1e-13, 1e-15]) {
      const halfGap = Math.atan(Math.tan(A) * Math.cosh(1));
      const c = 2 * Math.asinh(Math.sinh(1) * cos(halfGap)) / k;
      const D = 2 * (halfGap - A);
      for (const t of [
        model.triangleAAS(A, A, 1 / k), model.triangleSSA(1 / k, 1 / k, A)[0]
      ]) {
        near(t.c / c, 1, 2e-14);
        near(t.defect / D, 1, 2e-13);
        assert.ok(t.c <= t.a + t.b + 8 * Number.EPSILON / k);
      }
    }
  }
});

test('audit / near-flat AAS and ASA, and SSA one ulp from coincident legs', () => {
  for (const d of [1e-7, 1e-10, 1e-12, 1e-14, 4e-15, 1e-15]) {
    // The API treats Math.PI as the straight-angle endpoint.
    const A = PI - d, B = 0.3 * d;
    const t = g.triangleAAS(A, B, 1);
    const q = g.triangleASA(A, t.c, B);
    const b = Math.asinh(Math.sinh(1) * sin(B) / sin(PI - A));
    near(t.b, b, 3e-15);
    near(q.a, 1, 1e-13);
    near(q.defect / t.defect, 1, 1e-13);
    for (const triangle of [t, q]) {
      assert.ok(triangle.b + triangle.c >= triangle.a - 3e-15);
      assert.ok(triangle.defect > 0);
    }
  }
  for (const k of [0.5, 1, 2]) {
    const model = g.create({ curvature: -(k * k) });
    const a = 1 / k, b = (1 - 2 ** -53) / k;
    // cosh(ka)-cosh(kb) = 2 cosh(kb) sinh²(kc/2) for this right triangle.
    const c = 2 * Math.asinh(Math.sqrt(Math.sinh((a + b) * k / 2) *
      Math.sinh((a - b) * k / 2) / Math.cosh(b * k))) / k;
    const solutions = model.triangleSSA(a, b, PI / 2);
    assert.equal(solutions.length, 1);
    near(solutions[0].c / c, 1, 2e-13);
    assert.ok(solutions[0].C > 0 && solutions[0].B < PI / 2);
  }
});

test('audit / circle intersections preserve both branches with tiny or remote radii', () => {
  // AB is horizontal or vertical. Compare the two orderings as sets
  // and check that the first point is always left of the directed AB.
  for (const k of [0.5, 1, 4]) {
    const model = g.create({ curvature: -(k * k) });
    function verify(a, ra, b, rb, target, tolerance) {
      const q = model.circleIntersections(a, ra, b, rb);
      const swapped = model.circleIntersections(b, rb, a, ra);
      assert.equal(q.length, 2);
      assert.equal(swapped.length, 2);
      for (let i = 0; i < 2; ++i) {
        assert.equal(ref.side(a, b, q[i]), i === 0 ? 1 : -1);
        assert.equal(ref.side(a, b, swapped[1 - i]), i === 0 ? 1 : -1);
        near(ref.distance(q[i], swapped[1 - i], k), 0, tolerance);
        near(ref.distance(q[i], target[i], k), 0, tolerance);
        near(ref.distance(q[i], a, k), ra, tolerance);
        near(ref.distance(q[i], b, k), rb, tolerance);
      }
    }
    const a = { x: Math.tanh(18), y: 0 };
    const d = model.distance(a, O);
    const alpha = Math.acos(Math.tanh(0.25) / Math.tanh(d * k));
    verify(O, 0.5 / k, a, d, [radial(0.5, alpha), radial(0.5, -alpha)], 4e-12 / k);
    const v = { x: 0, y: a.x }, w = { x: 0, y: -a.x };
    const r = Math.acosh(Math.cosh(ref.distance(v, w) / 2) * Math.cosh(0.5)) / k;
    verify(v, r, w, r, [{ x: Math.tanh(0.25), y: 0 }, { x: -Math.tanh(0.25), y: 0 }], 4e-12 / k);
    // Subtracting radii first would lose rb; both outputs are distinct
    // in the input chart. Compare the tiny component directly.
    const p = { x: 0.5, y: 0 }, R = model.distance(O, p), tiny = 1e-17 / k;
    for (const [u, z] of [model.circleIntersections(O, R, p, tiny),
      model.circleIntersections(p, tiny, O, R).reverse()]) {
      assert.equal(u.x, p.x);
      assert.equal(z.x, p.x);
      near(u.y / 3.75e-18, 1, 2e-13);
      near(z.y / 3.75e-18, -1, 2e-13);
      near(ref.distance(u, p, k) / tiny, 1, 2e-13);
      near(ref.distance(z, p, k) / tiny, 1, 2e-13);
    }
    const q = { x: 0.5, y: 0.25 }, d2 = model.distance(O, q);
    assert.throws(() => model.circleIntersections(O, d2, q, tiny), RangeError);
    assert.throws(() => model.circleIntersections(q, tiny, O, d2), RangeError);
  }
});

test('audit / finite vertical casts include an endpoint reconstructed by rayAt', () => {
  const p = g.product;
  const eye = { x: 0, y: 0, z: 1.65 }, direction = { x: 0, y: 0, z: 1 };
  const d = 0.1, end = p.rayAt(eye, direction, d);
  assert.ok(end.z - eye.z > d);
  const wall = { a: { x: 0, y: -0.2 }, b: { x: 0, y: 0.2 }, minZ: end.z, maxZ: 2 };
  for (const hit of [
    p.rayPlane(eye, direction, end.z, d), p.rayWall(eye, direction, wall, d)
  ]) {
    assert.ok(hit);
    assert.equal(hit.distance, d);
    assert.equal(hit.point.z, end.z);
  }
  assert.equal(p.rayPlane(eye, direction, end.z + 1e-12, d), null);
  assert.equal(p.rayWall(eye, direction, { ...wall, minZ: end.z + 1e-12 }, d), null);
  const slant = { x: 1, y: 0, z: 0.25 };
  const q = p.rayAt(eye, slant, 1);
  near(p.rayPlane(eye, slant, q.z, 1).distance, 1, 3e-15);
});

test('audit / camera culling accounts for input quantization on the screen edge', () => {
  const options = [
    { position: { x: 0, y: 0, z: 1.65 } },
    { position: { x: 0.3, y: 0.2, z: 1.65 }, heading: 0.31 },
    { position: { x: 0.5, y: 0.4, z: 1.65 }, heading: 0.41,
      pitch: -0.2, roll: 0.12, verticalFov: 1.1, aspect: 1.4 }
  ];
  for (const config of options) {
    const camera = g.product.camera(config);
    for (const d of [0.01, 0.2, 8]) for (const x of [-1, 1]) for (const y of [-1, 1]) {
      const point = camera.at(x, y, d);
      const q = camera.project(point);
      near(q.x, x, 1e-11);
      near(q.y, y, 1e-11);
      assert.ok(q.visible);
      assert.equal(camera.project(camera.at(x * 1.000001, y, d)).visible, false);
    }
  }
});

test('audit / view packing and analytic regular polygons reject silent coordinate collapse', () => {
  const flat = g.create({ curvature: -1e-100 }), q = flat.move(O, 0.7, 1);
  const view = flat.createView(O);
  const output = new Float32Array(3);
  for (const format of ['poincare', 'klein', 'hyperboloid']) {
    assert.throws(() => view.pack([q], { format, output }), RangeError);
    const center = view.pack([O], { format, output });
    assert.ok(center[0] === 0 && center[1] === 0);
    const wide = view.pack([q], { format });
    assert.ok(Math.hypot(wide[0], wide[1]) > 0);
  }
  const log = view.pack([q], { format: 'log', output });
  near(log[0], cos(0.7), 3e-8); near(log[1], sin(0.7), 3e-8);
  const center = { x: 0.25, y: 0.5 };
  assert.throws(() => g.regularForHolonomy(center, 7, 1e-32), RangeError);
  assert.throws(() => flat.regularPolygon(center, 7, 1), RangeError);
  const local = g.regularForHolonomy(O, 7, 1e-32);
  near(g.holonomy(local.vertices).rotation / 1e-32, 1, 1e-13);
});

test('audit / a saturated Klein radius cannot turn a distant triangle into a boundary', () => {
  const x = Math.tanh(12);
  const triangle = [0, 1e-10, -1e-10].map(y => ({ x, y }));
  assert.equal(Math.tanh(20), 1);
  for (const k of [0.5, 1, 100]) {
    const model = g.create({ curvature: -(k * k) });
    const distances = triangle.map((a, i) =>
      model.closestSegments(O, O, a, triangle[(i + 1) % 3]).distance);
    assert.ok(Math.min(...distances) > 23 / k && Math.max(...distances) < 24 / k);
    assert.equal(model.locatePoint(triangle, O, { tolerance: 20 / k }).location, 'outside');
    assert.equal(model.locatePoint(triangle, O, { tolerance: 24 / k }).location, 'boundary');
  }
});
