'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const g = require('..');
const {demo,wallPatch,travel,observe} = require('../examples/contract.cjs');
const near = (a,b,d = 1e-12) => assert.ok(Math.abs(a-b) < d,a+' vs '+b);

test('contract | wall extraction, movement, orientation and projection agree across a door', () => {
  const frame = demo();
  assert.equal(frame.status,'clear');
  assert.equal(frame.id, 'F1/5/4/c');
  assert.equal(frame.rayRoom, frame.id);
  assert.equal(frame.edgeCount,1);
  near(frame.centerError,0); near(frame.pointerRelative,.25);
  near(frame.panelDistance,.5); near(frame.wallFraction,.5);
  near(frame.ndc[0],0); near(frame.ndc[1],0);
  near(frame.floorDistance,3.24);
  near(frame.gpu[2],Math.cosh(.5)*Math.cosh(.3),1e-7);
  near(frame.gpu[1],-Math.sinh(.3),5e-8);
  near(frame.gpu[4],Math.sinh(.3),5e-8);
});

test('contract | traversing a room cycle transports a pointer independently of player turns', () => {
  const t = g.createTiling({loopProbability:1});
  const {centerDistance,sideLength} = t.metrics;
  let state = {id:t.root,point:g.origin,heading:0,pointer:0};
  for (const i of [0,1,1,0]) {
    state.heading = i * 2*Math.PI/5;
    const result = travel(g,t,state,centerDistance,0,.1,.64*sideLength);
    assert.equal(result.movement.status, 'clear');
    assert.equal(result.next.id,t.neighbor(state.id,i).id);
    near(g.distance(result.next.point,g.origin),0);
    state = result.next;
  }
  assert.equal(state.id,t.root);
  near(state.pointer,2*Math.PI/5);
});

test('contract | identical door key and stable jamb endpoints from either chart', () => {
  const t = g.createTiling(), {id,transform} = t.transition(t.root,0);
  const key = t.edge(t.root,0).key;
  const from = wallPatch(g,t,t.root,g.origin,1,.7), to = wallPatch(g,t,id,g.origin,1,.7);
  for (const side of ['/0','/1']) {
    const inA = from.walls.filter(w=>w.id===key+side);
    const inB = to.walls.filter(w=>w.id===key+side);
    assert.equal(inA.length,1); assert.equal(inB.length,1);
    for (const end of ['a','b']) near(g.distance(g.apply(transform,inA[0][end]),inB[0][end]),0);
  }
  const initial = {id:t.root,point:g.origin,heading:Math.PI/2,pointer:-.3};
  const blocked = travel(g,t,initial,t.metrics.centerDistance,-Math.PI/2,.16,.24);
  assert.equal(blocked.movement.status,'blocked');
  assert.equal(blocked.next.id,t.root);
  const free = travel(g,t,initial,t.metrics.centerDistance,-Math.PI/2,.16,.6);
  assert.equal(free.next.id,id);
  near(g.wrapAngle(free.next.heading-free.next.pointer),Math.PI/2+.3);
  near(observe(g,free.next).hit.distance,.5);
  assert.throws(()=>travel(g,t,initial,t.metrics.inradius,-Math.PI/2,.16,.6),/unique/);
});
