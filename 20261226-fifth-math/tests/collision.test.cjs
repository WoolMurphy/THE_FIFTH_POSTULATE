'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const g = require('../geometry.js');
const O = {x: 0, y: 0}, PI = Math.PI;
const P = (x, y) => ({x, y});
const X = d => P(Math.tanh(d / 2), 0);
const Y = d => P(0, Math.tanh(d / 2));
const horizontal = [X(-3), X(3)], vertical = [Y(-3), Y(3)];
function near(actual, expected, eps = 2e-12) {
  assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) <= eps,
    'got ' + actual + ', expected ' + expected + ', tolerance ' + eps);
}
function same(a, b, eps) { near(g.distance(a, b), 0, eps); }
// Independent closed-form Fermi chart along y=0, curvature -1.
function F(s, h) {
  const den = 1 + Math.cosh(h) * Math.cosh(s);
  return P(Math.cosh(h) * Math.sinh(s) / den, Math.sinh(h) / den);
}

test('signed projection, finite foot and the right triangle law agree', () => {
  const a = X(-0.8), b = X(0.6);
  for (const [s, h] of [[-1.2, 0.5], [0.1, 0.4], [0.3, -0.8], [2, -0.15], [0, 0]]) {
    const p = F(s, h), q = g.projectLine(p, a, b), z = g.closestOnSegment(p, a, b);
    near(q.signedDistance, h); near(q.along, s + 0.8);
    near(g.signedDistanceToLine(p, b, a), -h);
    near(g.distanceToLine(p, a, b), Math.abs(h));
    near(Math.hypot(q.normal.x, q.normal.y), 1);
    same(q.point, X(s));
    same(g.exp(p, P(-h * q.normal.x, -h * q.normal.y)), q.point);
    const foot = Math.max(-0.8, Math.min(0.6, s));
    same(z.point, X(foot));
    near(z.t, (foot + 0.8) / 1.4);
    near(z.along, foot + 0.8);
    near(Math.cosh(z.distance), Math.cosh(h) * Math.cosh(s - foot));
    near(z.distance, g.distanceToSegment(p, a, b));
    same(g.exp(p, P(-z.distance * z.normal.x, -z.distance * z.normal.y)), z.point);
    assert.equal(z.feature, s < -0.8 ? 'a' : s > 0.6 ? 'b' : 'edge');
  }
  const point = g.closestOnSegment(Y(0.8), O, O);
  near(point.distance, 0.8); near(point.normal.y, 1);
  assert.equal(point.feature, 'point');
  assert.equal(g.closestOnSegment(a, a, b).feature, 'a');
  assert.equal(g.closestOnSegment(b, a, b).feature, 'b');
});

test('exact line topology separates two one-ulp perturbations of an asymptote', () => {
  const a = P(-0.25, 0), b = P(0.25, 0), c = P(0.5, 0.25), d = P(0.625, 0.125);
  // Both c and d lie on the circle centered at (1,5/8) of radius 5/8.
  // Its ideal endpoint (1,0) lies on the ideal boundary of ab.
  assert.equal(g.lineRelation(a, b, c, d), 'asymptotic');
  assert.equal(g.lineIntersection(a, b, c, d), null);
  assert.equal(g.lineRelation(a, b, c, P(d.x, d.y - 2 ** -56)), 'intersecting');
  assert.equal(g.lineRelation(a, b, c, P(d.x, d.y + 2 ** -55)), 'ultraparallel');
  assert.equal(g.lineRelation(a, b, b, a), 'coincident');
  assert.deepEqual(g.lineIntersection(a, b, b, a), {kind: 'coincident', point: null});
  const hit = g.lineIntersection(X(1), X(2), Y(-1), Y(1));
  same(hit.point, O); near(hit.along, -1); near(hit.alongB, 1); near(hit.t, -1); near(hit.u, 0.5);
  assert.equal(g.segmentIntersection(X(1), X(2), Y(-1), Y(1)), null);
});

test('static arc parameters and the left normal survive an unresolvable radial displacement', () => {
  const h = 2 ** -53, a = P(1 - 2 * h, 0), b = P(1 - h, 0);
  const c = P(a.x, -h), d = P(b.x, h), args = [a, b, c, d];
  // The orthogonal circle through c,d has center
  // (1 + 7 h^2/4 + O(h^3), -3 h/4 + O(h^2)).
  // Its real intersection has 1-x = sqrt(7/2) h + O(h^2),
  // which rounds to a.x. Measuring from that rounded point gives t=0.
  const distance = Math.log(2 / Math.sqrt(3.5)), t = distance / Math.LN2;
  const line = g.lineIntersection(...args);
  const segment = g.segmentIntersection(...args, {exact: true});
  const pair = g.closestSegments(...args);
  for (const q of [line, segment, pair]) {
    assert.deepEqual(q.point, a); near(q.t, t, 1e-14);
  }
  near(line.distance, distance, 1e-15); near(segment.distance, distance, 1e-15);
  near(segment.normal.x, -Math.sqrt(56 / 65)); near(segment.normal.y, 3 / Math.sqrt(65));
  const reverse = g.lineIntersection(b, a, d, c);
  near(reverse.t + line.t, 1); near(reverse.u + line.u, 1);
});

test('subnormal exact meets resolve the side of a rounding midpoint before conversion', () => {
  const h = Number.MIN_VALUE, a = P(-4 * h, 0), b = P(7 * h, 0);
  for (const n of [0, 1, 2, 3]) {
    const c = P(n * h, -h), d = P((n + 1) * h, h);
    // The Klein x of the meet has denominator 1+(n^2+n+3/2)h^2.
    // The midpoint (n+1/2)h has the same numerator and a smaller
    // denominator. The true meet is just to its left, even for odd n.
    const q = g.segmentIntersection(a, b, c, d, {exact: true});
    assert.equal(q.point.x, n * h); assert.equal(q.point.y, 0);
    near(q.t, (4.5 + n) / 11); near(q.u, 0.5);
    near(q.normal.x, -2 / Math.sqrt(5)); near(q.normal.y, 1 / Math.sqrt(5));
  }
  const p = P(h, h), z = g.create({curvature: -1e-32});
  const q = z.closestOnSegment(p, O, O);
  near(q.normal.x, Math.SQRT1_2); near(q.normal.y, Math.SQRT1_2);
  near(q.distance / (h / z.k), 2 * Math.SQRT2);
  assert.equal(z.distanceToSegment(p, O, O), q.distance);
});

test('curved disk arc meets a ray at the analytic orthogonal-circle root', () => {
  const x = 0.4, y = 0.3;
  const c = (1 + x * x + y * y) / (2 * x);
  const root = 1 / (c + Math.sqrt(c * c - 1)), d = 2 * Math.atanh(root);
  const a = P(x, -y), b = P(x, y), hit = g.raySegment(O, 0, a, b);
  assert.equal(hit.kind, 'point');
  near(hit.point.x, root); near(hit.point.y, 0); near(hit.u, 0.5);
  near(hit.distance, d); near(hit.endDistance, d);
  near(hit.normal.x, -1); near(hit.normal.y, 0);
  assert.ok(g.raySegment(O, 0, a, b, d));
  assert.equal(g.raySegment(O, 0, a, b, d - 1e-7), null);
  assert.equal(g.raySegment(O, PI, a, b), null);
  same(g.raySegment(O, 0, b, a).point, hit.point);
  near(g.raySegment(O, 0, b, a).normal.x, 1);
});

test('collinear rays use a closed arc-length interval and support clipped reversed walls', () => {
  const a = X(0.9), b = X(-0.3);
  const hit = g.raySegment(O, 0, a, b, 0.6);
  assert.equal(hit.kind, 'overlap');
  same(hit.point, O); same(hit.endPoint, X(0.6));
  near(hit.distance, 0); near(hit.endDistance, 0.6);
  near(hit.u, 0.75); near(hit.endU, 0.25);
  assert.equal(g.raySegment(O, 0, a, b, 0).kind, 'point');
  assert.equal(g.raySegment(O, 0, X(-2), X(-1)), null);
  const single = g.raySegment(O, 0, a, a);
  near(single.distance, 0.9); near(single.u, 0); assert.equal(single.normal, null);
  assert.equal(g.raySegment(O, PI / 2, a, a), null);
  const start = g.raySegment(O, PI / 2, a, b, 0);
  assert.equal(start.kind, 'point'); same(start.point, O);
  const p = P(0.6105067625010382, 0.357586921155485), angle = 0.6417765291398978;
  const q = g.move(p, angle, -0.003736702026799321), r = g.move(p, angle, 0.6076996255666017);
  assert.equal(g.raySegment(p, angle, q, r).kind, 'overlap');
  const a0 = g.move(O, 4.558850274207002, -0.75), b0 = g.move(O, 4.558850274207002, 1.25);
  assert.equal(g.raySegment(O, 5.558850274207002, a0, b0, 0).distance, 0);
});

test('finite crossings, reversed overlap, shared endpoints and point segments', () => {
  for (const exact of [false, true]) {
    const query = (...args) => g.segmentIntersection(...args, {exact});
    const cross = query(X(-1), X(2), Y(-2), Y(2));
    assert.equal(cross.kind, 'point'); same(cross.point, O); near(cross.t, 1 / 3); near(cross.u, 0.5);
    const overlap = query(X(2), X(-2), X(-1), X(3));
    assert.equal(overlap.kind, 'overlap'); same(overlap.point, X(2)); same(overlap.endPoint, X(-1));
    near(overlap.t, 0); near(overlap.endT, 0.75); near(overlap.u, 0.75); near(overlap.endU, 0);
    const shared = query(O, X(1), X(1), Y(1));
    assert.equal(shared.kind, 'point'); same(shared.point, X(1)); near(shared.t, 1); near(shared.u, 0);
    assert.equal(query(O, O, Y(1), Y(1)), null);
    assert.equal(query(O, O, X(1), X(2)), null);
    assert.equal(query(Y(-1), Y(1), O, O).kind, 'point');
    assert.equal(query(O, O, Y(-1), Y(1)).kind, 'point');
    assert.equal(query(O, O, O, O).kind, 'point');
    assert.equal(query(X(-2), X(-1), X(0.1), X(0.2)), null);
  }
  const args = [P(-0.3, -0.3), P(0.3, 0.3), P(-0.1, -0.1 + 1e-16), P(0.1, 0.1 + 1e-16)];
  assert.equal(g.segmentIntersection(...args).kind, 'overlap');
  assert.equal(g.segmentIntersection(...args, {exact: true}), null);
});

test('near the horizon, a cardinal ray resolves a small nonzero transverse offset', () => {
  for (const [distance, gap] of [[10, 1e-10], [16, 1e-8], [28, 1e-3]]) {
    const a = F(distance, gap), b = F(distance, 2 * gap);
    assert.equal(g.raySegment(O, 0, a, b), null);
    assert.equal(g.segmentIntersection(O, X(distance + 0.1), a, b), null);
    assert.ok(g.raySegment(O, g.bearing(O, a), a, b));
  }
  const end = g.move(O, PI + 1e-6, 1);
  near(g.raySegment(O, g.bearing(O, end), end, end).distance, 1);
});

test('the static wall snapshot copies geometry, preserves order and is instance-local', () => {
  const raw = [{a: F(1, -1), b: F(1, 1), id: 'a'}, {a: F(1, -1), b: F(1, 1), id: 'b'}];
  const prepared = g.prepareWalls(raw);
  assert.equal(prepared.count, 2); assert.ok(Object.isFrozen(prepared));
  assert.equal(g.prepareWalls(prepared), prepared);
  raw[0].a.x = 0; raw[0].b.x = 0;
  const hit = g.raycast(O, 0, prepared);
  near(hit.distance, 1); assert.equal(hit.id, 'a'); assert.equal(hit.wallIndex, 0);
  near(g.raycast(O, 0, raw).distance, 0);
  assert.equal(g.raycast(O, 0, prepared, 0.9), null);
  assert.throws(() => g.create().raycast(O, 0, prepared), TypeError);
});

test('analytic wall entry prevents tunneling and does not depend on wall direction', () => {
  const a = F(1, -1), b = F(1, 1), radius = 0.17;
  for (const walls of [[[a, b]], [{a: b, b: a}]]) {
    const hit = g.sweepCircle(O, 0, 1000, radius, walls);
    near(hit.distance, 1 - radius); near(hit.fraction, (1 - radius) / 1000);
    near(hit.normal.x, -1); same(hit.point, X(1 - radius));
    assert.equal(hit.contacts[0].feature, 'edge');
    near(hit.contacts[0].clearance, 0); same(hit.contacts[0].wallPoint, X(1));
    assert.equal(g.sweepCircle(O, 0, 1 - radius - 1e-6, radius, walls), null);
    assert.equal(g.moveCircle(O, 0, 2, radius, walls).status, 'blocked');
    assert.equal(g.moveCircle(O, 0, 1 - radius, radius, walls).status, 'contact');
    assert.equal(g.sweepCircle(O, PI, 2, radius, walls), null);
    assert.equal(g.sweepCircle(O, 0, 0, radius, walls), null);
  }
});

test('cap entry, point obstacles and a rejected infinite-strip root', () => {
  const h = 0.1, radius = 0.25, a = F(1.2, h), b = F(1.2, 0.9);
  const expected = 1.2 - Math.acosh(Math.cosh(radius) / Math.cosh(h));
  for (const [wall, feature] of [[[a, b], 'a'], [[b, a], 'b'], [[a, a], 'point']]) {
    const hit = g.sweepCircle(O, 0, 3, radius, [wall]);
    near(hit.distance, expected); same(hit.contacts[0].wallPoint, a);
    assert.equal(hit.contacts[0].feature, feature);
    near(g.distance(hit.point, a), radius);
  }
  assert.equal(g.sweepCircle(O, 0, 3, radius, [[F(1.2, 0.4), b]]), null);
  const parallel = g.sweepCircle(O, 0, 3, radius, [[X(1), X(2)]]);
  near(parallel.distance, 1 - radius); assert.equal(parallel.contacts[0].feature, 'a');
});

test('tangent contact is visible to closed queries but does not arrest motion', () => {
  const radius = 0.12, q = Y(radius), start = X(-1);
  const edge = [g.move(q, PI, 1.2), g.move(q, 0, 1.2)];
  for (const wall of [edge, [q, q]]) {
    const hit = g.sweepCircle(start, 0, 2, radius, [wall]);
    assert.equal(hit.kind, 'touch'); near(hit.distance, 1); same(hit.point, O);
    assert.equal(g.sweepCircle(start, 0, 2, radius, [wall], {blockingOnly: true}), null);
    const move = g.moveCircle(start, 0, 2, radius, [wall]);
    assert.equal(move.status, 'clear'); same(move.point, X(1));
  }
  for (const angle of [0, PI / 2]) {
    const hit = g.sweepCircle(q, angle, 0.6, radius, [horizontal]);
    near(hit.distance, 0); assert.equal(hit.kind, 'touch');
    assert.equal(g.moveCircle(q, angle, 0.6, radius, [horizontal]).status, 'clear');
  }
  assert.equal(g.moveCircle(q, -PI / 2, 0.6, radius, [horizontal]).status, 'blocked');
  assert.equal(g.sweepCircle(O, 0, 0, radius, [horizontal]).kind, 'overlap');
});

test('far grazing regressions preserve a narrow positive discriminant', () => {
  // Independent review found that treating an uncertain discriminant as a
  // double root could erase both collisions. The final free point is inside.
  for (const [D, depth] of [[10, 1.2e-10], [16, 5e-8]]) {
    const radius = 0.2, q = F(D, radius - depth), walls = [[q, q]];
    const h = g.sweepCircle(O, 0, D, radius, walls, {blockingOnly: true});
    assert.ok(h && h.distance < D && h.distance > D - 0.001);
    assert.ok(g.distance(X(D), q) < radius - h.tolerance);
    const m = g.moveCircle(O, 0, D, radius, walls);
    assert.ok(m.contacts.length >= 1);
    assert.ok(g.distance(m.point, q) >= radius - h.tolerance);
  }
});

test('a grazing cap retains its classification unless a simultaneous wall blocks motion', () => {
  const r = 1e-7, hitPoint = P(0.3, -0.2), n = 1.18;
  const obstacle = g.move(hitPoint, n + PI, r), tangent = n + PI / 2;
  const start = g.move(hitPoint, tangent, -0.9), angle = g.transportAngle(hitPoint, start, tangent);
  const pointWalls = [[obstacle, obstacle]];
  const q = g.sweepCircle(start, angle, 1.2, r, pointWalls);
  assert.equal(q.kind, 'touch'); near(q.distance, 0.9);
  assert.equal(g.sweepCircle(start, angle, 1.2, r, pointWalls, {blockingOnly: true}), null);
  const cap = [Y(0.2), Y(0.2)], edge = [F(0.2, -0.5), F(0.2, 0.5)];
  for (const walls of [[cap, edge], [edge, cap]]) {
    const h = g.sweepCircle(X(-1), 0, 2, 0.2, walls);
    assert.equal(h.kind, 'hit'); assert.equal(h.contacts.length, 2); near(h.distance, 1);
    near(h.normal.x, -1);
  }
});

test('a microscopic traveler can hit the central part of a macroscopic wall', () => {
  for (const radius of [1e-7, 1e-10, 1e-12]) {
    const angle = 0.4186750179178755, foot = g.move(O, angle, 2 * radius);
    const a = g.move(foot, angle + PI / 2, 0.95), b = g.move(foot, angle - PI / 2, 1.1);
    const hit = g.sweepCircle(O, angle, 3 * radius, radius, [[a, b]]);
    near(hit.distance, radius, 5e-16);
    near(g.distance(hit.point, hit.contacts[0].wallPoint), radius, radius * 1e-10);
    near(g.raySegment(O, angle, a, b).distance, 2 * radius, 5e-16);
  }
});

test('an oblique ray retains the short transverse root across a long wall', () => {
  for (const k of [1e-8, 1e-16, 1e-50, Math.sqrt(Number.MIN_VALUE)]) {
    const z = g.create({curvature: -(k * k)}), a = P(k, -0.7), b = P(k, 0.7), angle = PI / 4;
    // In Klein coordinates this wall has constant x = 2k/(1+0.49+k^2).
    const d = Math.atanh(2 * k / (1.49 + k * k) / Math.cos(angle)) / k;
    near(z.raySegment(O, angle, a, b).distance, d);
    assert.equal(z.raySegment(O, angle, b, a, 1), null);
    assert.equal(z.raySegment(O, angle + PI, a, b), null);
    near(z.segmentIntersection(O, z.move(O, angle, 3), a, b).t, d / 3);
  }
});

test('a simultaneous two-wall corner constrains a common tangent plane', () => {
  const radius = 0.15, p = g.move(O, PI / 4, 1), angle = -3 * PI / 4;
  const expected = 1 - Math.asinh(Math.SQRT2 * Math.sinh(radius));
  for (const walls of [[vertical, horizontal], [horizontal, vertical]]) {
    const m = g.moveCircle(p, angle, 2, radius, walls);
    assert.equal(m.status, 'blocked'); assert.equal(m.contacts.length, 2);
    assert.equal(m.travelHeading, null); near(m.distance, expected);
    for (const wall of walls) near(g.distanceToSegment(m.point, ...wall), radius);
  }
});

test('a doorway has the exact width threshold 2r and a curvature-dependent passability switch', () => {
  const radius = 0.2, start = Y(-1), angle = PI / 2;
  const door = gap => [[X(-2), X(-gap / 2)], [X(gap / 2), X(2)]];
  for (const ratio of [0.999, 1, 1.001]) {
    const width = 2 * radius * ratio, walls = door(width);
    const h = g.sweepCircle(start, angle, 2, radius, walls);
    const m = g.moveCircle(start, angle, 2, radius, walls);
    if (ratio < 1) {
      assert.equal(m.status, 'blocked'); assert.equal(h.contacts.length, 2);
      near(h.distance, 1 - Math.acosh(Math.cosh(radius) / Math.cosh(width / 2)));
    } else {
      assert.equal(m.status, 'clear'); same(m.point, Y(1));
      if (ratio === 1) {
        assert.equal(h.kind, 'touch'); assert.equal(h.contacts.length, 2); near(h.distance, 1);
      } else assert.equal(h, null);
    }
  }
  const walls = door(2 * radius);
  for (const k of [0.9, 1, 1.1]) {
    const z = g.create({curvature: -k * k});
    assert.equal(z.moveCircle(start, angle, 2 / k, radius, walls).status, k > 1 ? 'blocked' : 'clear');
    assert.equal(z.moveCircle(start, angle, 2 / k, radius / k, walls).status, 'clear');
  }
});

test('conservative overlap resolution either certifies clearance or leaves the start intact', () => {
  const r = 0.15;
  const walls = [horizontal, vertical, horizontal.slice().reverse(), vertical.slice().reverse()];
  const q = g.resolveCircle(O, r, walls);
  assert.ok(q.ok); assert.equal(q.status, 'resolved'); near(q.distance, Math.SQRT2 * r);
  for (const wall of walls) assert.ok(g.distanceToSegment(q.point, ...wall) >= r - 1e-12);
  const z = g.resolveCircle(O, r, [[O, O]]); same(z.point, X(r));
  const corridor = [[F(-0.1, -1), F(-0.1, 1)], [F(0.1, -1), F(0.1, 1)]];
  const fail = g.resolveCircle(O, r, corridor);
  assert.equal(fail.ok, false); assert.equal(fail.status, 'infeasible'); same(fail.point, O);
  assert.equal(g.resolveCircle(O, r, [vertical], {maxCorrection: 0.01}).status, 'limit');
  const off = g.moveCircle(O, 0, 2, r, [vertical], {resolve: false});
  assert.equal(off.status, 'unresolved'); assert.equal(off.resolution.status, 'disabled');
  same(off.point, O);
});

test('sliding projects speed, follows a geodesic and transports yaw along the actual path', () => {
  const p = Y(0.55), a = -PI / 3, distance = 1.3, r = 0.12, walls = [horizontal];
  const h = g.sweepCircle(p, a, distance, r, walls);
  const m = g.moveCircle(p, a, distance, r, walls);
  assert.equal(m.status, 'slid'); assert.equal(m.path.length, 3);
  const heading = g.transportAngle(p, h.point, a);
  const inward = Math.cos(heading) * h.normal.x + Math.sin(heading) * h.normal.y;
  const slide = (distance - h.distance) * Math.sqrt(1 - inward * inward);
  near(m.distance, h.distance + slide);
  near(m.remaining, distance - m.distance);
  near(Math.sinh(g.distanceToSegment(m.point, ...horizontal)), Math.sinh(r) * Math.cosh(slide));
  near(m.heading, g.transportAngle(h.point, m.point, heading));
  near(g.wrapAngle(m.heading - a), m.rotation);
  assert.ok(Math.abs(m.rotation - g.transportDelta(p, m.point)) > 1e-3);
  const stopped = g.moveCircle(p, a, distance, r, walls, {slide: false});
  assert.equal(stopped.status, 'blocked'); same(stopped.point, h.point);
  const limited = g.moveCircle(p, a, distance, r, walls, {maxIterations: 1});
  assert.equal(limited.status, 'limit'); same(limited.point, h.point); near(limited.pending, slide);
});

test('near-flat charts preserve physical units in every collision operation', () => {
  for (const k of [1e-8, 1e-12, 1e-16, Math.sqrt(Number.MIN_VALUE)]) {
    const z = g.create({curvature: -(k * k)}), pt = (x, y) => z.exp(O, P(x, y));
    const a = pt(1, -2), b = pt(1, 2), c = pt(-0.2, 0), d = pt(4, 0);
    const walls = z.prepareWalls([[a, b]]);
    near(z.signedDistanceToLine(O, a, b), 1); near(z.distanceToLine(O, a, b), 1);
    near(z.projectLine(O, a, b).along, 2); near(z.distanceToSegment(O, a, b), 1);
    near(z.closestOnSegment(O, a, b).t, 0.5);
    assert.equal(z.lineRelation(a, b, c, d), 'intersecting');
    near(z.lineIntersection(a, b, c, d).u, 2 / 7);
    for (const exact of [false, true]) near(z.segmentIntersection(a, b, c, d, {exact}).u, 2 / 7);
    near(z.raySegment(O, 0, a, b).distance, 1); near(z.raycast(O, 0, walls).distance, 1);
    near(z.sweepCircle(O, 0, 3, 0.2, walls).distance, 0.8);
    near(z.moveCircle(O, 0, 3, 0.2, walls).distance, 0.8);
    near(z.resolveCircle(pt(0.95, 0), 0.2, walls).distance, 0.15);
    assert.equal(z.raySegment(O, 0, a, b, 0.5), null);
  }
});

test('invalid or unresolved geometric requests do not silently turn into misses', () => {
  assert.throws(() => g.projectLine(O, O, O), RangeError);
  assert.throws(() => g.lineRelation(O, O, ...vertical), RangeError);
  assert.throws(() => g.lineIntersection(...vertical, O, O), RangeError);
  assert.throws(() => g.raySegment(O, 0, O, P(1, 0)), RangeError);
  assert.throws(() => g.raySegment(O, 0, ...vertical, -1), RangeError);
  assert.throws(() => g.raySegment(O, NaN, ...vertical), TypeError);
  assert.throws(() => g.prepareWalls([{}]), TypeError);
  assert.throws(() => g.segmentIntersection(...vertical, ...horizontal, {exact: 1}), TypeError);
  assert.throws(() => g.sweepCircle(O, 0, 0.1, 0, []), RangeError);
  assert.throws(() => g.sweepCircle(O, 0, Infinity, 0.2, []), TypeError);
  assert.throws(() => g.moveCircle(O, 0, 1, 0.2, [], {maxIterations: 0}), RangeError);
  assert.throws(() => g.moveCircle(O, 0, 1, 0.2, [], {slide: 1}), TypeError);
  assert.throws(() => g.moveCircle(O, 0, 1, 0.2, [], {tolerance: 0.2}), RangeError);
  assert.throws(() => g.resolveCircle(O, 0.2, [], {maxCorrection: -1}), RangeError);
  assert.throws(() => g.sweepCircle(P(1 - 1e-14, 0), PI, 1, 0.2, [horizontal]), /Recenter/);
  assert.throws(() => g.moveCircle(P(0.4, 0.2), 0, 1e-17, 0.1, []), /Recenter/);
});
