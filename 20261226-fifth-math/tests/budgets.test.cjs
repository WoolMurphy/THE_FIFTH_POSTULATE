'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const g = require('..');
function close(x,y,rel=5e-13) {
  assert.ok(Math.abs(x-y)<=rel*Math.max(1e-300,Math.abs(y)), x+' vs '+y);
}

test('disk | certified adjacent binary64 radii and exhausted precision',()=>{
  const a=1.528570919480998, b=1.5285709194809982;
  assert.equal(b-a,Number.EPSILON);
  assert.equal(g.proveDiskStride(8,a).stride,2);
  assert.equal(g.proveDiskStride(8,b).stride,1);
  assert.equal(g.maxHolonomyInDisk(8,a).stride,2);
  assert.equal(g.maxHolonomyInDisk(8,b).stride,1);
  const N=Number.MAX_SAFE_INTEGER;
  assert.equal(g.proveDiskStride(N,60,{maxBits:64}).status,'inconclusive');
  const split=g.proveDiskStride(N,60);
  assert.equal(split.status,'certified');assert.equal(split.stride,379);
  assert.equal(g.maxHolonomyInDisk(N,60).stride,split.stride);
  assert.equal(g.proveDiskStride(N,128).stride,1);
  assert.equal(g.proveDiskStride(N,Number.MAX_VALUE).stride,1);
  assert.equal(g.proveDiskStride(N,Number.MIN_VALUE).stride,Math.floor((N+1)/4));
  assert.equal(g.proveDiskStride(8,0).stride,1);
  assert.throws(()=>g.proveDiskStride(8,1,{maxBits:60}),RangeError);
});

test('budgets | different perfect optimizers need not fit both constraints',()=>{
  const D=g.maxHolonomyInDisk(8,.5).defect;
  const b=g.holonomyEnvelope(8,4,.5);
  assert.ok(g.minPerimeterForHolonomy(8,D)<4);
  close(g.minDiskForHolonomy(8,D).radius,.5);
  assert.ok(D>b.upper);
  close(b.achievable,.7082523580951335);
  close(b.upper,.8398328292399785);
  assert.equal(b.upper,b.chordLimit);
  const P=24*Math.asinh(Math.sinh(.8)/2);
  const sharp=g.holonomyEnvelope(12,P,.8);
  assert.equal(sharp.witness.stride,2);
  assert.equal(sharp.witness.repeats,2);
  assert.ok(sharp.upper<Math.min(sharp.perimeterLimit,sharp.diskLimit));
  close(sharp.upper,sharp.achievable);
  close(sharp.achievable,2*g.regularPolygonMetrics(6,.8).area);
});

test('budgets | rebuild spatial witness, confirm total climb, path length, and parallel transport',()=>{
  for(const K of [-.25,-1,-9])for(const n of [3,4,7,8,11,16,23]){
    const m=g.create({curvature:K}), k=m.k;
    for(const [length,radius,V] of [[4,.5,3],[7,1,0],[13,.75,2],[2,1,1.999],[15,.3,12]]){
      const b=m.holonomyEnvelope(n,length/k,radius/k,V/k);
      const w=b.witness,u=w.upEdges, P=[];
      assert.equal(w.period*w.repeats,n);
      assert.ok(w.radius<=radius/k);
      for(let i=0;i<n;i++)P.push({...m.move(g.origin,2*Math.PI*((i*w.stride)%n)/n,w.radius),
        z:V/(2*k)*(i<=u?i/u:(n-i)/(n-u))});
      let distance=0, vertical=0,transport=0;
      for(let i=0;i<n;i++){
        const p=P[i],q=P[(i+1)%n];
        distance+=m.product.distance(p,q);
        vertical+=Math.abs(q.z-p.z);
        transport+=m.transportDelta(p,q);
      }
      close(vertical,V/k);
      assert.ok(distance<=length/k*(1+3e-14));
      close(-transport,b.achievable,3e-12);
      assert.ok(b.upper>=b.achievable);
      // Independent scan of regular candidates. Solve for the largest
      // radial coordinate meeting the product length, not the closed form.
      let best=0;
      for(let p=1;p<n/2;p++){
        const a=2*Math.PI*p/n;
        let lo=0,hi=radius/k;
        for(let i=0;i<60;i++){
          const r=(lo+hi)/2,s=m.sideSAS(r,r,a);
          const cost=Math.hypot(u*s,V/(2*k))+Math.hypot((n-u)*s,V/(2*k));
          if(cost<=length/k)lo=r; else hi=r;
        }
        const q=m.move(g.origin,0,lo),v=m.move(g.origin,a,lo);
        best=Math.max(best,-n*m.transportDelta(q,v));
      }
      close(b.achievable,best,2e-11);
    }
  }
});

test('budgets | nonregular, tilted and self-intersecting loops respect each analytic upper bound',()=>{
  for(let j=0;j<48;j++){
    const n=3+j%13, P=Array.from({length:n},(_,i)=>({
      ...g.move(g.origin,Math.sin(i+j)*6,.9+.7*Math.cos(i*3-j)),
      z:.8*Math.cos(i*j+1)
    }));
    let V=0,L=0;
    for(let i=0;i<n;i++){
      const a=P[i],b=P[(i+1)%n];
      V+=Math.abs(a.z-b.z); L+=g.product.distance(a,b);
    }
    const b=g.holonomyEnvelope(n,L,1.6,V), D=Math.abs(g.holonomy(P).rotation);
    for(const cap of [b.perimeterLimit,b.diskLimit,b.chordLimit,b.upper])assert.ok(D<=cap+3e-13);
  }
  assert.equal(g.holonomyEnvelope(7,4,.5,4).upper,0);
  assert.equal(g.holonomyEnvelope(3,0,0).upper,0);
  assert.throws(()=>g.holonomyEnvelope(7,4,.5,4.1),RangeError);
});

test('budgets | extremely small defects and the many-edge circular limit',()=>{
  const d=Math.PI-2*Number.EPSILON;
  close(g.minDiskForHolonomy(3,d).radius,37.0425599758,2e-11);
  close(g.minPerimeterForHolonomy(3,d),221.392313638,1e-11);
  assert.throws(()=>g.minDiskForHolonomy(3,Math.PI),RangeError);
  assert.throws(()=>g.minPerimeterForHolonomy(3,Math.PI),RangeError);
  for(const n of [3,8,1234,1e10]){
    const tiny=1e-250, P=g.minPerimeterForHolonomy(n,tiny);
    close(g.maxHolonomyForPerimeter(n,P),tiny);
    const disk=g.minDiskForHolonomy(n,tiny);
    close(g.maxHolonomyInDisk(n,disk.radius).defect,tiny);
  }
  const D=2.3;
  close(g.minPerimeterForHolonomy(1e10,D),Math.sqrt(D*(4*Math.PI+D)));
});
