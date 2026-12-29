'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const g = require('..');
const angled=[.5,.625,.375], box = (L,options) =>
  g.tiltedBounds(L,L,1.5,angled,[0,0,0],options);
const inside = (interval,x) => assert.ok(interval[0] <= x && x <= interval[1],
  x+' outside ['+interval+']');

test('tilt | changing the ambient instance cannot inform an inverse problem',()=>{
  const flatish=g.create({curvature:-1e-20}), steep=g.create({curvature:-6125});
  const q=[1.2,2,.8,angled];
  assert.deepEqual(steep.inferTiltedHolonomy(...q),flatish.inferTiltedHolonomy(...q));
  assert.deepEqual(flatish.tiltedBounds(...q),steep.tiltedBounds(...q));
  assert.deepEqual(steep.tiltedBounds(1,1,.5,[0,.001,.002],[0,.001,.002]),
    {k:[0,Infinity],curvature:[-Infinity,0],bits:192});
  assert.equal(steep.tiltedBounds(1,1,.5,[.25,.25,1.25]),null);
});

test('tilt | certified physical units, normal, subnormal and saturated endpoints',()=>{
  const baseline=box(1), hi=Number.MAX_VALUE, tiny=Number.MIN_VALUE;
  for(const exp of [-480,-132,-1,0,92,492]){
    const unit=2**exp, b=box(unit);
    assert.deepEqual(b.k.map(x=>x*unit),baseline.k);
    assert.deepEqual(b.curvature.map(x=>x*unit*unit),baseline.curvature);
  }
  assert.deepEqual(box(tiny).k,[hi,Infinity]);
  assert.deepEqual(box(tiny).curvature,[-Infinity,-hi]);
  assert.deepEqual(box(hi).curvature,[-tiny,0]);
  const shifted=box(2**532);
  inside(shifted.curvature,baseline.curvature[0]*2**-1064);
  assert.equal(shifted.curvature[1]-shifted.curvature[0],tiny);
});

test('tilt | real 3D route, measured interval covers all compatible corner readings',()=>{
  const o={x:.1,y:-.2,z:1.5}, A=g.product.exp(o,{x:.6,y:0,z:.8}), B=g.product.exp(o,{x:0,y:1,z:0});
  const {a,b,C,deflections:d}=g.measureTiltedHolonomy(o,A,B);
  const e=[.0001,.0002,.00015], interval=g.tiltedBounds(a,b,C,d,e);
  inside(interval.k,1); inside(interval.curvature,-1);
  assert.ok(interval.k[1]-interval.k[0] < .01);
  for(let m=0;m<8;m++){
    const angles=d.map((v,i)=>v+((m>>i)&1?1:-1)*e[i]*.999);
    const value=g.inferTiltedHolonomy(a,b,C,angles);
    inside(interval.k,value.k); inside(interval.curvature,value.curvature);
  }
  const loose=g.tiltedBounds(a,b,C,d,[.1,.1,.1]);
  assert.ok(loose.k[0]>0); assert.equal(loose.k[1],Infinity);
  assert.equal(g.tiltedBounds(a,b,C,d,[0,0,0],{bits:2048}).bits,2048);
});

test('tilt | malformed protocols fail explicitly and exact zeros survive',()=>{
  const o={x:0,y:0,z:0};
  assert.throws(()=>g.measureTiltedHolonomy(o,o,o),RangeError);
  for(const solve of [g.inferTiltedHolonomy,g.tiltedBounds]){
    for(const invalid of [null,[],[1,2],[1,2,3,4]])assert.throws(()=>solve(1,1,1,invalid),TypeError);
    for(const x of [NaN,Infinity,-1,Math.PI])assert.throws(()=>solve(1,1,1,[0,x,1]));
    for(const x of [0,Math.PI])assert.throws(()=>solve(1,1,x,angled),RangeError);
  }
  assert.throws(()=>g.tiltedBounds(1,1,1,angled,[0,-1,0]),RangeError);
  for(const bits of [63,80.5,2049])assert.throws(()=>box(1,{bits}),RangeError);
  assert.throws(()=>box(1,null),TypeError);
  assert.deepEqual(g.inferTiltedHolonomy(1,1,.5,[0,0,0]),{status:'unidentifiable',reason:'zero'});
});

test('product | finite physical density survives an overflowing sinh',()=>{
  const x={x:1,y:0,z:0}, p=g.create({curvature:-1e308}).product;
  // independent factorization of (720/1e154)^2 sinh(720)/720
  const expected=360*(Math.exp(360)/1e154)**2;
  const actual=p.areaDensity(x,7.2e-152);
  assert.ok(Math.abs(actual/expected-1)<3e-13);
  assert.equal(p.areaDensity(x,0),0);
  assert.throws(()=>p.areaDensity(x,1),TypeError);
});
