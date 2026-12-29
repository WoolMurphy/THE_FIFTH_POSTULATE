'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {make,game,turn,face,use,approach,memory} = require('./harness.cjs');
function relay(s) {
  assert.equal(face(s,'fuse').entity.id,'fuse');
  s.interact();
  assert.equal(s.selected,'fuse');
  assert.equal(s.description.inventory.filter(o=>!o.document).length,1);
  assert.equal(s.description.inventory.filter(o=>o.document).length,s.world.docs.length);
  assert.equal(face(s,'lift'),null);
  use(s,'box');
  assert.equal(s.pending.id,'box');
  const time = s.elapsed;
  assert.equal(s.advance(.09,{forward:1}),0);
  assert.equal(time,s.elapsed);
  assert.equal(s.choose('discard'),false);
  assert.equal(s.pending.id,'box');
  assert.equal(s.choose('fit'),true);
  assert.equal(s.selected,null);
  assert.equal(s.scene.walls.find(w=>w.id==='gate').open,true);
  const lift = s.scene.entities.find(e=>e.id==='lift');
  assert.ok(approach(s,lift.p,.5));
  assert.ok(s.trail.length>20);
  const before = s.snapshot();
  const events = use(s,'lift');
  assert.ok(events.some(e=>e.type==='travel'));
  assert.equal(s.chapterId,'rule');
  assert.equal(s.trail.length,1);
  return before;
}
function rule(s) {
  use(s,'B');
  use(s,'A');
  assert.equal(s.pins.length,2);
  assert.ok(approach(s,{x:.27,y:-.18},.12));
  use(s,'C');
  assert.deepEqual(s.pins.map(p=>p.label),['A','B','C']);
  assert.deepEqual(s.points,s.pins.map(p=>p.p));
  const [a,b,c] = s.points;
  assert.equal(b.x-a.x,c.x-b.x);
  assert.ok(Math.abs(s.g.distance(a,b)-Math.log(13/7))<1e-12);
  assert.ok(Math.abs(s.g.distance(b,c)-Math.log(28/13))<1e-12);
  assert.equal(face(s,'dispatch')?.entity.id,'A'); // occluded until we move around the pedestal
  assert.ok(approach(s,{x:-.14,y:-.20},.1));
  use(s,'dispatch');
  s.choose('equal');
  assert.ok(!s.ending);
  use(s,'dispatch');
  s.choose('BC');
  assert.equal(s.ending.id,'verified');
}
test('calibration, from initial ray through inventory, gate, travel, measurement and ending',()=>{
  const s=make();
  relay(s);
  rule(s);
  const finished = s.snapshot();
  assert.equal(s.undo(),true);
  assert.ok(!s.ending);
  assert.equal(s.pins.length,3);
  s.restore(finished);
  assert.equal(s.ending.id,'verified');
  assert.equal(s.history.length,0);
  assert.equal(s.advance(1,{forward:1}),0);
});
test('same play route on vendored geometry where available',{skip:!globalThis.FP.geometry},()=>{
  const s = make(undefined,globalThis.FP.geometry);
  assert.equal(s.g.source,'FP.geometry');
  relay(s);
  rule(s);
});
test('undo across charts, inspect papers, restore a manual save and reset without losing recovery',()=>{
  const s=make();
  assert.ok(use(s,'note').some(e=>e.type==='document'));
  const previous = relay(s);
  s.undo();
  assert.equal(s.chapterId,'relay');
  assert.deepEqual(s.world,previous.world);
  assert.deepEqual(s.player.p,previous.player.p);
  assert.ok(s.scene.walls.find(w=>w.id==='gate').open);
  const store=game.Storage.create({storage:memory()});
  const valid = data=>s.canRestore(data);
  assert.ok(store.write('manual1',s.snapshot(),{validate:valid}).persistent);
  s.reset();
  assert.equal(s.world.fuse,'box');
  assert.ok(s.undo());
  assert.equal(s.world.fuse,'fixed');
  const again=make();
  again.restore(store.read('manual1',valid).current.payload);
  assert.deepEqual(s.snapshot(),again.snapshot());
  use(again,'lift');
  rule(again);
});
test('soft lock prevention, head-on collision cannot bypass the closed gate',()=>{
  const s=make();
  s.interact();
  const lift=s.scene.entities.find(e=>e.id==='lift');
  assert.equal(approach(s,lift.p,.3,2.5),false);
  assert.ok(s.g.klein(s.player.p).x < .26);
  assert.equal(face(s,'lift'),null);
  use(s,'box');
  s.choose('fit');
  assert.ok(approach(s,lift.p,.4,2));
  use(s,'lift');
  assert.equal(s.chapterId,'rule');
});
test('rejected imports leave a live run unmodified',()=>{
  const s=make();
  const before=s.snapshot();
  for (const edit of [
    d=>d.schema=99,d=>d.campaign='OTHER',d=>d.version='old',d=>d.world.chapter='unknown',
    d=>d.world.fuse=null,d=>d.player.p={x:.9999,y:0},d=>d.player.p={x:-.095,y:0},
    d=>d.player.pitch=NaN,d=>d.player.eye=1.45,d=>d.player.radius=0,d=>d.player.vx=100,
    d=>d.trail=[],d=>d.pins=[5],d=>d.discoveries=[{}],d=>d.points=[{x:1,y:0}],
    d=>d.points=Array(7).fill({x:0,y:0}),d=>d.elapsed=-100,d=>d.flashlight=1,
    d=>d.player={...d.player,p:{x:Infinity,y:0}},d=>d.sceneId='bogus'
  ]) {
    const invalid=s.snapshot();
    edit(invalid);
    assert.equal(s.canRestore(invalid),false);
    assert.throws(()=>s.restore(invalid));
    assert.deepEqual(s.snapshot(),before);
  }
});
test('physical input is invariant to ordinary render frame subdivision',()=>{
  const a=make(), b=make();
  for(const s of [a,b]) { s.interact(); s.look(.16,.2); }
  for(let i=0;i<12;i++) a.advance(1/30,{forward:1,right:.4,yaw:-.2});
  for(let i=0;i<48;i++) b.advance(1/120,{forward:1,right:.4,yaw:-.2});
  assert.deepEqual(a.snapshot(),b.snapshot());
  for(const dt of [0,-1,NaN,Infinity]) assert.equal(b.advance(dt,{forward:1}),0);
  assert.ok(b.advance(3600,{forward:1})<=14);
  b.look(1200,1200);
  assert.equal(b.player.pitch,1.46);
  assert.ok(b.canRestore(b.snapshot()));
});
test('measurement pins are on actual surfaces, can be cleared, triangle achievement requires area',()=>{
  const s=make();
  const pin=s.pin();
  assert.ok(Math.abs(s.g.distance(pin.p,{x:-.095,y:0})-.116)<1e-10);
  s.look(Math.PI/2,-.8);
  s.pin();
  assert.ok(s.drain().some(e=>e.id==='survey'));
  s.pin(true);
  assert.equal(s.pins.length,0);
  s.measure({points:[{x:0,y:0},{x:.2,y:0},{x:.3,y:0}]});
  assert.ok(!s.drain().some(e=>e.id==='triangle'));
  s.measure({points:[{x:0,y:0},{x:.2,y:0},{x:.3,y:.1}]});
  assert.ok(s.drain().some(e=>e.id==='triangle'));
});
test('keyboard target cycling uses line of sight, range and center rays',()=>{
  const s=make();
  const ids=new Set();
  for(let i=0;i<7;i++){
    const hit=s.orient(true);
    assert.equal(s.target(8).entity.id,hit.entity.id);
    ids.add(hit.entity.id);
  }
  assert.deepEqual(ids,new Set(['note','box','fuse']));
  turn(s,{x:-.7,y:0});
  assert.equal(s.orient(false,.12),null);
});
test('memory limits for history and trail maintain current location and early endpoint',()=>{
  const s=make();
  const p={...s.player.p};
  for(let n=0;n<60;n++) s.reset();
  assert.equal(s.history.length,game.Session.MAX_HISTORY);
  for(let i=0;i<2*game.Session.MAX_TRAIL;i++) {
    // Synthetic trace sampler stress, never used by route tests.
    s.player.p={x:p.x,y:i%2?.03:-.03};
    s.trace();
  }
  assert.ok(s.trail.length<=game.Session.MAX_TRAIL);
  assert.deepEqual(s.trail[0],p);
  assert.deepEqual(s.trail.at(-1),s.player.p);
});
