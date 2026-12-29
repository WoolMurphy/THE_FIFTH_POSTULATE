'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const g = require('../geometry.js');
const ref = require('../tools/audit-oracle.cjs');
const O = { x: 0, y: 0 };
const p = (x, y) => ({ x, y });
const near = (x, y, t) =>
  assert.ok(Math.abs(x - y) <= t, x + ' vs ' + y + ' +/- ' + t);

// Independent Euclidean oracle for the conformal disk. A generalized circle
// has equation L(x²+y²)+Mx+Ny+F=0. Its intersection count with the horizon
// and the orthogonality condition do not require a Lorentz lift. On a grid
// of denominator 4 all cofactors and products below are exact integers.
function euclideanKind(a, b, c) {
  const det = (i, j, k) => a[i] * (b[j] * c[k] - b[k] * c[j]) -
    a[j] * (b[i] * c[k] - b[k] * c[i]) + a[k] * (b[i] * c[j] - b[j] * c[i]);
  const L = det(1, 2, 3), M = -det(0, 2, 3), N = det(0, 1, 3), F = -det(0, 1, 2);
  const discriminant = (L + F) ** 2 - M * M - N * N;
  if (discriminant === 0) return 'horocycle';
  if (discriminant > 0) return 'circle';
  return L === F ? 'geodesic' : 'hypercycle';
}
test('audit / exact Euclidean discriminant for every triple on a 45-point disk grid', () => {
  const grid = [];
  for (let x = -3; x <= 3; ++x) for (let y = -3; y <= 3; ++y) {
    if (x * x + y * y >= 16) continue;
    grid.push({ point: p(x / 4, y / 4), row: [x * x + y * y, 4 * x, 4 * y, 16] });
  }
  const counts = { circle: 0, horocycle: 0, hypercycle: 0, geodesic: 0 };
  for (let i = 0; i < grid.length; ++i) for (let j = i + 1; j < grid.length; ++j) {
    for (let l = j + 1; l < grid.length; ++l) {
      const a = grid[i], b = grid[j], c = grid[l];
      const expected = euclideanKind(a.row, b.row, c.row);
      const answer = g.circumcycle(a.point, b.point, c.point);
      assert.equal(answer.kind, expected);
      ++counts[answer.kind];
    }
  }
  assert.deepEqual(counts, { circle: 6860, horocycle: 52, hypercycle: 7152, geodesic: 126 });
});

test('audit / tangency changes type under a one-bit perturbation; metric parameters scale', () => {
  const q = p(0.5, 0.5);
  for (const [d, kind] of [[2 ** -53, 'circle'], [0, 'horocycle'], [-(2 ** -53), 'hypercycle']]) {
    const type = g.circumcycle(O, q, p(0.5, -0.5 + d)).kind;
    assert.equal(type, kind);
  }
  for (const k of [0.25, 1, 3]) {
    const model = g.create({ curvature: -k * k });
    const horo = model.circumcycle(p(0.5, 0), p(0.75, 0.25), p(0.75, -0.25));
    near(horo.ideal.x, 1, 1e-15);
    near(horo.ideal.y, 0, 1e-15);
    near(horo.level * k, -Math.log(3), 1e-15);
    const hyper = model.circumcycle(p(-0.5, 0.5), p(0, 0.5), p(0.5, 0.5));
    near(hyper.axis.normalAngle, Math.PI / 2, 1e-15);
    near(hyper.axis.offset * k, Math.atanh(0.5), 1e-15);
    near(hyper.distance * k, Math.atanh(0.5), 1e-15);
    const triangle = [p(0.1, 0.2), p(-0.45, 0.125), p(0.3, -0.3)];
    const circle = model.circumcycle(...triangle);
    assert.equal(circle.kind, 'circle');
    for (const x of triangle) near(ref.distance(circle.center, x, k), circle.radius, 2e-14);
  }
});

test('audit / exact winding finds a curved dyadic edge and distinguishes subnormal offsets', () => {
  const a = p(-0.75, -0.5), middle = p(-0.5, -0.5), b = p(-0.25, -0.75);
  const options = { exact: true };
  assert.equal(ref.side(a, b, middle), 0);
  assert.equal(g.locatePoint([a, b, O], middle, options).location, 'boundary');
  const triangle = [p(-0.5, 0), p(0.5, 0), p(0, 0.5)];
  assert.equal(g.locatePoint(triangle, O, options).location, 'boundary');
  assert.equal(g.locatePoint(triangle, p(0, Number.MIN_VALUE), options).location, 'inside');
  assert.equal(g.locatePoint(triangle, p(0, -Number.MIN_VALUE), options).location, 'outside');
  assert.throws(() => g.locatePoint(triangle, O, { exact: true, tolerance: 1e-12 }), RangeError);
});

test('audit / global Klein crossings agree with a local visual-angle winding sum', () => {
  const vertices = Array.from({ length: 11 }, (_, i) =>
    p(0.68 * Math.cos(6 * i * Math.PI / 11), 0.68 * Math.sin(6 * i * Math.PI / 11)));
  for (const q of [O, p(0.12, -0.18), p(-0.17, 0.19), p(0.41, -0.3),
    p(0.55, 0), p(0.92, 0.03), p(0.6, 0.8 - 2 ** -53)]) {
    const angles = vertices.map(v => ref.bearing(q, v));
    let sum = 0;
    for (let i = 0; i < angles.length; ++i) {
      const delta = angles[(i + 1) % angles.length] - angles[i];
      sum += Math.atan2(Math.sin(delta), Math.cos(delta));
    }
    const expected = Math.round(sum / (2 * Math.PI)) || 0;
    near(sum, expected * 2 * Math.PI, 2e-14);
    const actual = g.locatePoint(vertices, q, { exact: true });
    assert.equal(actual.winding, expected);
    assert.equal(g.containsPoint(vertices, q, { exact: true, rule: 'evenodd' }),
      expected % 2 !== 0);
  }
});
