'use strict';
const g = require('..');
const {test} = require('node:test');
const assert = require('node:assert/strict');

function gcd(a,b) { return b ? gcd(b,a%b):a; }
function enumerate(p,q,N,sign) {
  let l = [0,1], r = [1,1];
  for(let d=1;d<=N;d++) for(let n=0;n<=d;n++) {
    if(gcd(n,d)!==1)continue;
    if(n*q<p*d && n*l[1]>d*l[0]) l=[n,d];
    if(n*q>p*d && n*r[1]<d*r[0]) r=[n,d];
  }
  return (sign<0?[r,l]:[l,r]).map(([n,d])=>({
    ratio:sign*(p+n)/(q+d),rotation:sign*(p+n)+'/'+(q+d),competitor:d
  }));
}
test('return window | brute Farey neighbors, signed angle thresholds and actual minimizers',()=>{
  let count=0;
  for(let q=2;q<=12;q++) for(let p=1;2*p<=q;p++) {
    if(gcd(p,q)!==1)continue;
    for(const [N,sign,K] of [[q,1,-1],[2*q+1,-1,-.09],[4*q-1,1,-4]]) {
      const m=g.create({curvature:K}), step=1.12;
      const walk=m.closedWalk(step,2*p*sign,2*q), box=walk.returnWindow(N);
      const expected=enumerate(p,q,N,sign);
      for(const [i,side] of ['lower','upper'].entries()) {
        const {rotation,competingStep,margin}=box[side];
        assert.equal(rotation,expected[i].rotation);
        assert.equal(competingStep,expected[i].competitor);
        const angle=sign*2*Math.acos(Math.cos(Math.PI*expected[i].ratio)/Math.cosh(m.k*step/2));
        assert.ok(Math.abs(Math.abs(angle-walk.turn)-margin[0])<2e-14);
        assert.ok(margin[0]>0 && margin[1]>=margin[0] && margin[1]-margin[0]<1e-13*margin[0]);
        for (const ratio of [.99,1.01]) {
          const turn=walk.turn+(i?1:-1)*ratio*margin[0];
          const oracle=m.proveWalk(step,turn,{maxSteps:N});
          assert.equal(oracle.status,'certified');
          assert.equal(oracle.nearest.steps,ratio<1?q:competingStep);
          let best=Infinity, index, pose=m.pose();
          for(let j=1;j<=N;j++) {
            pose=m.stepTurn(pose,step,turn);
            const d=m.distance(m.origin,pose.point);
            if(d<best) {best=d;index=j;}
          }
          assert.equal(oracle.nearest.steps,index);
          assert.ok(Math.abs(best-oracle.nearest.distance[0])<1e-8);
        }
        ++count;
      }
    }
  }
  assert.ok(count>110);
});
test('return window | exact endpoint fractions beyond Number.MAX_SAFE_INTEGER and unresolved rounded turns',()=>{
  const q=Number.MAX_SAFE_INTEGER;
  const walk=g.closedWalk(700,-1,q), box=walk.returnWindow();
  assert.equal(walk.turnResolved,false);
  assert.equal(box.lower.rotation,'-2/18014398509481981');
  assert.equal(box.upper.rotation,'-1/9007199254740992');
  assert.ok(box.safeTurnError>2.68e-199 && box.safeTurnError<2.69e-199);
  assert.equal(walk.turn+box.safeTurnError,walk.turn);
  for(const d of [1e-25,.9,100,700]) {
    const w=g.closedWalk(d,1,2).returnWindow(q);
    assert.deepEqual(w.lower.margin,w.upper.margin);
    assert.equal(w.lower.competingStep,q);
    assert.equal(w.upper.competingStep,q);
  }
  const star=g.closedWalk(1,2,5);
  assert.throws(()=>star.returnWindow(4),RangeError);
  assert.throws(()=>star.returnWindow(q+1),RangeError);
  assert.throws(()=>g.classifyWalk(Number.MIN_VALUE,0),RangeError);
  assert.equal(g.proveWalk(Number.MIN_VALUE,0).kind,'hyperbolic');
});
test('literal walks | the same binary64 K square root can hide opposite sides of the transition',()=>{
  const angle=.9607621582674589, other=g.create({curvature:-(1+Number.EPSILON)});
  const A=g.proveWalk(1,angle,{maxSteps:1e9}), B=other.proveWalk(1,angle);
  assert.equal(A.kind,'elliptic');
  assert.equal(A.firstCrossing,889950384);
  assert.equal(B.kind,'hyperbolic');
  assert.ok(A.halfTraceGap[1]<0 && B.halfTraceGap[0]>0);
  assert.equal(g.k,other.k);
  assert.deepEqual(g.proveWalk(0,0).halfTraceGap,[0,0]);
  assert.equal(g.proveWalk(1,1.2,{maxSteps:8}).firstCrossing,null);
  assert.equal(g.proveWalk(1,1.2,{maxSteps:9}).firstCrossing,8);
});
