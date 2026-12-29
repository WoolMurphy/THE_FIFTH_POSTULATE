'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const g = require('..'), P = g.product;
const X = {x: 1, y: 0, z: 0}, Y = {x: 0, y: 1, z: 0}, Z = {x: 0, y: 0, z: 1};
const eye = {x: .27, y: .13, z: 1};
function near(a, b, e = 5e-13) {
  assert.ok(Math.abs(a - b) <= e, a + ' vs ' + b + ', within ' + e);
}
const norm = u => Math.hypot(u.x, u.y, u.z);
const dot = (v, w) => v.x * w.x + v.y * w.y + v.z * w.z;
const lin = (a, v, b, w) => ({x: a * v.x + b * w.x, y: a * v.y + b * w.y, z: a * v.z + b * w.z});
const cross = (v, w) => ({x: v.y * w.z - v.z * w.y, y: v.z * w.x - v.x * w.z, z: v.x * w.y - v.y * w.x});

test('local pinhole ray and log projection are inverses, including poles, roll and image edges', () => {
  for (let i = 0; i <= 10; ++i) {
    const camera = P.camera({position: eye, heading: 7.43 * i, pitch: (i - 5) * Math.PI / 10,
      roll: .41 * i, aspect: 1 + i * .1});
    const {forward, right, up} = camera;
    near(norm(forward), 1); near(norm(right), 1); near(norm(up), 1);
    near(dot(cross(right, up), forward), -1);
    for (const x of [-1, 0, .41, 1, 1.001]) for (const y of [-1, 0, .37, 1]) {
      const ray = camera.ray(x, y), p = camera.at(x, y, 1.234), projected = camera.project(p);
      near(P.distance(eye, p), 1.234);
      near(norm(ray), 1);
      near(projected.x, x); near(projected.y, y);
      near(projected.depth, 1.234 * dot(ray, forward));
      near(projected.distance, 1.234);
      assert.equal(projected.visible, Math.abs(x) <= 1);
    }
    assert.equal(camera.project(eye), null);
    assert.equal(camera.project(camera.at(0, 0, -1)), null);
  }
  const front = P.camera({position: eye});
  assert.deepEqual(front.forward, X);
  assert.ok(front.ray(.5, 0).y < 0 && front.ray(0, .5).z > 0);
});

test('a mixed geodesic obeys the product metric, exponential and reverse transport', () => {
  for (const k of [1e-8, .5, 1, 3]) {
    const h = g.create({curvature: -k * k}), q = h.product;
    const p = {x: 0, y: 0, z: 2}, v = {x: -.71, y: .32, z: -.64};
    const r = q.exp(p, v), s = q.interpolate(p, r, .45), t = q.log(p, r);
    near(norm(lin(1, v, -1, t)), 0);
    near(q.distance(p, s), norm(v) * .45);
    near(s.z, 2 - .64 * .45);
    near(h.distance(p, s), .45 * Math.hypot(v.x, v.y));
    const end = q.parallelTransport(p, r, v);
    near(end.z, v.z); near(norm(end), norm(v));
    near(q.distance(q.rayAt(r, end, -norm(v)), p), 0);
    near(q.sectionalCurvature(X, Y), -k * k);
    near(q.sectionalCurvature(X, Z), 0);
    near(q.sectionalCurvature(lin(1, X, 1, Z), Y), -.5 * k * k);
  }
});

test('Jacobi area density agrees with a differential of the exponential map', () => {
  const e = 1e-5;
  for (const z of [-1, -.7, 0, .72, 1]) for (const r of [.2, 1.2, 3]) {
    const h = Math.sqrt(1 - z * z), u = {x: h, y: 0, z}, w = {x: -z, y: 0, z: h};
    const p = P.rayAt(eye, u, r);
    function derivative(v) {
      const plus = P.rayAt(eye, lin(1, u, e, v), r);
      const minus = P.rayAt(eye, lin(1, u, -e, v), r);
      return lin(.5 / e, P.log(p, plus), -.5 / e, P.log(p, minus));
    }
    const area = norm(cross(derivative(Y), derivative(w)));
    near(area / P.areaDensity(u, r), 1, 2e-8);
  }
});

test('nonvertical rays reach a vertical geodesic wall at horizontalLength / horizontalSpeed', () => {
  const p = {x: 0, y: 0, z: 1}, r = 1.7, s = 2.3, delta = .38;
  const foot = g.move(p, 0, r);
  const wall = {a: g.move(foot, -Math.PI / 2, s), b: g.move(foot, Math.PI / 2, s),
    minZ: 0, maxZ: 2};
  const v = {x: 1, y: 0, z: delta};
  const hit = P.rayWall(p, v, wall);
  near(hit.distance, r * Math.hypot(1, delta));
  near(hit.point.z, p.z + delta * r);
  near(g.distance(hit.point, foot), 0);
  near(hit.u, .5);
  near(dot(hit.normal, X), -1);
  near(P.distance(p, hit.point), hit.distance);
  assert.equal(P.rayWall(p, v, wall, hit.distance - .001), null);
  assert.equal(P.rayWall(p, {...v, z: 1}, wall), null);
  assert.equal(P.rayWall(p, Z, wall), null);
  assert.equal(P.rayWall(p, Y, wall), null);
  const plane = P.rayPlane(p, v, hit.point.z);
  near(P.distance(hit.point, plane.point), 0);
  near(plane.distance, hit.distance);
});

test('vertical and coincident projections clip closed intervals including reversed edges', () => {
  const p = {x: 0, y: 0, z: 0}, wall = {a: g.move(p, 0, 3), b: g.move(p, 0, 1), minZ: 1.5, maxZ: 2.5};
  const hit = P.rayWall(p, {x: 1, y: 0, z: 1}, wall);
  near(hit.distance, 1.5 * Math.SQRT2);
  near(hit.endDistance, 2.5 * Math.SQRT2);
  near(hit.point.z, 1.5);
  near(hit.u, .75);
  const vertical = P.rayWall({...g.move(p, 0, 2), z: 3}, {x: 0, y: 0, z: -9}, wall);
  near(vertical.distance, .5); near(vertical.endDistance, 1.5); near(vertical.u, .5);
  const pin = P.rayWall({...wall.a, z: 1.5}, Z, {...wall, b: wall.a});
  assert.equal(pin.normal, null); near(pin.distance, 0);
  assert.equal(P.rayPlane(p, X, 1), null);
  near(P.rayPlane(p, X, 0, 3).endDistance, 3);
  assert.equal(P.rayPlane(p, Z, -1), null);
  assert.equal(P.rayPlane(p, Z, 2, .5), null);
});

test('vertical contact tests and horizontal occlusion retain physical scale as K approaches zero', () => {
  const h = g.create({curvature: -1e-32}), p = {x: 0, y: 0, z: 0};
  const wall = {a: h.exp(p, {x: 1, y: -1}), b: h.exp(p, {x: 1, y: 1}), minZ: -2, maxZ: 2};
  assert.equal(h.product.rayWall(p, Z, wall), null);
  const hit = h.product.rayWall(p, {x: 1, y: 0, z: .5}, wall);
  near(hit.distance, Math.hypot(1, .5));
  near(hit.u, .5);
});

test('the far endpoints of a long wall must not inflate the vertical intersection tolerance', () => {
  const p = {x: 0, y: 0, z: 0};
  const wall = {a: g.move(p, .01, 28), b: g.move(p, Math.PI - .01, 28), minZ: 1, maxZ: 2};
  near(g.distanceToSegment(p, wall.a, wall.b), Math.asinh(Math.tan(.01)), 1e-12);
  assert.equal(P.rayWall(p, Z, wall), null);
  wall.a = g.move(p, 0, 28); wall.b = g.move(p, Math.PI, 28);
  near(P.rayWall(p, Z, wall).distance, 1);
});

test('invalid projection geometry and collinear sectional planes fail explicitly', () => {
  assert.throws(() => P.camera({position: eye, aspect: -1}), RangeError);
  assert.throws(() => P.camera({position: eye, pitch: Math.PI}), RangeError);
  assert.throws(() => P.camera({position: eye, verticalFov: Math.PI}), RangeError);
  assert.throws(() => P.camera({position: g.origin}), TypeError);
  assert.throws(() => P.sectionalCurvature(X, X), RangeError);
  assert.throws(() => P.rayAt(eye, {...g.origin, z: 0}, 1), RangeError);
  assert.throws(() => P.rayPlane(eye, Z, 0, -1), RangeError);
  assert.throws(() => P.rayWall(eye, Z, {a: eye, b: eye, minZ: 1, maxZ: -1}), RangeError);
});
