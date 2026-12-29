'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const g = require('..');
const {distance} = require('../tools/audit-oracle.cjs');

test('view | split tangent buffers preserve layout, world errors and low parts', () => {
  const view=g.createView({x:.19,y:-.16},.7);
  const points=[view.origin,{x:.3,y:.11},{x:-.68,y:.59}];
  const log=view.pack(points,{format:'log'});
  const output=new Float32Array(20).fill(-141);
  assert.equal(output,view.pack(points,{format:'logSplit',output,stride:6,offset:1}));
  for(let i=0;i<3;i++) {
    assert.equal(output[6*i],-141);assert.equal(output[6*i+5],-141);
    const [x,y,u,v]=output.subarray(6*i+1,6*i+5);
    assert.equal(x,Math.fround(log[2*i]));
    assert.equal(y,Math.fround(log[2*i+1]));
    assert.equal(u,Math.fround(log[2*i]-x));
    assert.equal(v,Math.fround(log[2*i+1]-y));
    const world=view.fromLocal(g.exp(g.origin,{x:x+u,y:y+v}));
    assert.ok(distance(world,points[i])<5e-14);
  }
  assert.throws(()=>view.pack(points,{format:'logSplit',stride:3}),RangeError);
  assert.throws(()=>view.pack(points,{format:'logSplit',output:new Float32Array(11)}),RangeError);
});

test('view | one double reconstruction controls loss of direction at kr=20',()=>{
  const p=g.move(g.origin,.731,20);
  const [x,y,u,v]=g.createView(g.origin).pack([p],{format:'logSplit',output:new Float32Array(4)});
  const a=g.exp(g.origin,{x,y}), b=g.exp(g.origin,{x:x+u,y:y+v});
  assert.ok(distance(p,a)>.01);
  assert.ok(distance(p,b)<1e-6);
  assert.ok(distance(p,a)>10000*distance(p,b));
});
