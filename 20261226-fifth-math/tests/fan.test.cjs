'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const g = require('..');
const ref = require('../tools/audit-oracle.cjs');
const near = (a, b, e = 2e-12) => assert.ok(Math.abs(a-b) < e, a + ' vs ' + b);

test('fan | reject rounded collapse despite a valid intrinsic angle budget', () => {
  const p = {x:0.25, y:0.5}, v = [p,{...p,x:p.x+1e-12},{...p,y:p.y+1e-12}];
  assert.equal(g.orientation(...v), 1);
  assert.equal(g.orientation(...v.slice().reverse()), -1);
  assert.equal(g.orientation(g.origin,{x:0,y:0.2},{x:0,y:0.8}), 0);
  const plan = g.curvaturePlan({mode:'fan',vertices:v,toCurvature:-1e-10});
  assert.ok(plan.convexity.minTurn > 1);
  assert.throws(() => plan.at(1), /chart/);
  const sub = {x: Number.MIN_VALUE, y: 0};
  assert.equal(g.orientation(g.origin, sub, {x:0,y:sub.x}), 1);
  const d = 2 * Math.asin(Math.sinh(.1) / Math.sinh(18));
  const remote = [g.origin,g.move(g.origin,2.75,18),g.move(g.origin,2.75+d,18)];
  assert.throws(() => g.curvaturePlan({mode:'fan',vertices:remote,toCurvature:-4}).at(1),
    RangeError);
});

test('fan | fixed edges and diagonals, both orientations, variable scale and offset', () => {
  for (const scale of [0.3, 1, 4]) for (const reverse of [false, true]) {
    const m = g.create({curvature: -(scale**2)});
    const V = m.regularPolygon({x: -0.23, y: 0.11}, 7, 0.75 / scale, 0.27);
    if (reverse) V.reverse();
    const plan = m.curvaturePlan({mode: 'fan', vertices: V, toCurvature: -3 * scale**2});
    const lengths = V.map((p,i) => ref.distance(p,V[(i+1)%V.length],scale));
    const angles = plan.convexity.angles.slice();
    assert.deepEqual(plan.at(0).points, V);
    let previous;
    for (const t of [0, 0.01, 0.3, 0.71, 1]) {
      const frame = plan.at(t), q = frame.points;
      const h = g.create({curvature: frame.curvature});
      assert.equal(Math.sign(h.signedArea(q)), reverse ? -1 : 1);
      assert.deepEqual(q[0], V[0]);
      near(h.bearing(q[0], q[1]), m.bearing(V[0], V[1]));
      for (let i = 0; i < q.length; i++) {
        const j = (i+1)%q.length;
        near(ref.distance(q[i], q[j], frame.k), lengths[i]);
        near(ref.distance(q[0], q[i], frame.k), ref.distance(V[0], V[i], scale));
        const alpha = h.angleAt(q[(i+q.length-1)%q.length],q[i],q[j]);
        assert.ok(alpha <= angles[i] + 5e-14);
        angles[i] = alpha;
        if (i > 0) {
          const old = m.bearing(V[i], V[0]), current = h.bearing(q[i], q[0]);
          near(m.wrapAngle(old + frame.headingDeltas[i] - current), 0);
        }
        if (previous) {
          const traveled = ref.distance(q[i],previous.points[i]);
          assert.ok(traveled <= plan.speedBounds[i] * (frame.k - previous.k) + 1e-12);
        }
      }
      previous = frame;
    }
    // With those 2n-3 distances fixed, other diagonals are free to change.
    const end = previous;
    assert.ok(Math.abs(ref.distance(end.points[1], end.points[3], end.k) -
                       ref.distance(V[1],V[3],scale)) > 0.001 / scale);
    const back = g.create({curvature: end.curvature}).curvaturePlan({
      mode: 'fan', vertices: end.points, toCurvature: m.curvature
    });
    const start = back.at(1);
    V.forEach((p,i) => near(m.distance(start.points[i],p), 0));
  }
});

test('fan | independent angle obstruction and invalid incidence', () => {
  const v = g.regularPolygon(g.origin, 6, 3);
  let sum = 0;
  for (let i = 2; i < v.length; i++) {
    const x = 0.1 * ref.distance(v[0], v[i-1]), y = 0.1 * ref.distance(v[0], v[i]);
    const z = 0.1 * ref.distance(v[i-1], v[i]);
    sum += Math.acos((Math.cosh(x) * Math.cosh(y) - Math.cosh(z)) / (Math.sinh(x) * Math.sinh(y)));
  }
  assert.ok(sum > Math.PI);
  const plan = vertices => g.curvaturePlan({mode:'fan',vertices,toCurvature:-0.01});
  assert.throws(() => plan(v), /convexity/);
  assert.throws(() => plan(v.slice(0,2)), RangeError);
  assert.throws(() => plan([v[0],v[1],v[1]]), RangeError);
  assert.throws(() => plan([v[0],v[2],v[1],v[3]]), RangeError);
});

test('fan | geodesic door frames, nested attachments and whole-family clearance', () => {
  const v = g.regularPolygon(g.origin, 4, 1);
  const attachments = [{a:0,b:1,t:.5},{a:2,b:3,t:.5},{a:4,b:5,t:.4},
    {a:0,b:1,t:.25},{a:0,b:1,t:.75}];
  const f = g.curvaturePlan({mode:'fan',vertices:v,toCurvature:-4,attachments});
  attachments[0].t = 0;
  const width = g.distance(v[0],v[1]) / 2;
  assert.equal(f.speedBounds.length, 9);
  assert.equal(f.speedBounds[6], 0.6 * f.speedBounds[4] + 0.4 * f.speedBounds[5]);
  for (const t of [0,.37,1]) {
    const current = f.at(t), q = current.points;
    near(ref.distance(q[0], q[4], current.k), width);
    near(ref.distance(q[7], q[8], current.k), width);
    near(ref.distance(q[4], q[6], current.k), .4 * ref.distance(q[4], q[5], current.k));
    if (!t) assert.ok(current.headingDeltas.every(x => x === 0));
  }
  const clear = f.certifyPath([4,5], [[1,2],[3,0]], .2);
  assert.equal(clear.status,'clear');
  assert.ok(clear.minimumMargin > 0);
  assert.equal(f.certifyPath([4,5], [[0,7],[8,1]], width/2 + .01).status,'blocked');
  for (const bad of [[{a:0,b:4,t:.1}],[{a:2,b:1,t:2}], [{a:3,b:2,t:NaN}]]) {
    assert.throws(() => g.curvaturePlan({vertices:v,toCurvature:-4,attachments:bad}));
  }
});
