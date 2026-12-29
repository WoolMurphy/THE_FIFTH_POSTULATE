'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {game,make,memory}=require('./harness.cjs');
const {field,walk,execute,view}=require('./journey.cjs');
const w=globalThis.FP.world;
function clone(v){return structuredClone(v);}
function freshLibrary(s,disk=memory()) {
  const campaigns=[s.campaign,game.Calibration.create(s.g)];
  return game.Library.create({campaigns,geometry:s.g,vault:game.Storage.create({storage:disk})});
}
let run;
const all=()=>run??=walk({collect:[0,1,2,3,4,5,6,7],notes:true});

test('an imported ending alone rebuilds genuine first visits, not completed mechanisms',()=>{
  const s=field();
  s.restore(all().s.snapshot());
  execute(s,[['desk','plan-witness','confirm']]);
  const raw=game.Storage.encode(s.snapshot(),'save',1,7);
  const disk=memory(),lib=freshLibrary(s,disk);
  const reopened=lib.resume(lib.importFile(raw));
  assert.equal(reopened.ending.id,'witness');
  assert.equal(lib.chapterAvailable('field','r7'),false);
  for(const ev of reopened.drain())lib.record(reopened,ev);
  const after=freshLibrary(field(),disk);
  assert.deepEqual(after.profile.projects.field.endings,['witness']);
  for(let i=0;i<8;i++){
    const entry=after.begin('field','r'+i);
    const expected=all().saves[i];
    assert.equal(entry.scene.id,expected.sceneId);
    assert.deepEqual(entry.snapshot().world.actions,expected.world.actions);
    assert.equal(entry.ending,null);
    assert.equal(view(entry).done,false);
    assert.equal(view(entry).flags.taken.filter(Boolean).length,i);
    assert.equal(entry.trail.length,1);
    assert.ok(entry.g.distance(entry.player.p,expected.player.p)<2e-10);
    assert.ok(entry.canRestore(entry.snapshot()));
  }
});
test('return trips do not replace old arrivals with visited chapter states',()=>{
  const s=field();
  s.restore(all().saves[3]);
  execute(s,[['back'],['back'],['next']]);
  const lib=freshLibrary(s);
  lib.record(s,{type:'chapter',id:s.chapterId});
  assert.equal(lib.chapterAvailable('field','r4'),false);
  assert.deepEqual(lib.begin('field','r2').world.actions,all().saves[2].world.actions);
  assert.deepEqual(lib.begin('field','r3').world.actions,all().saves[3].world.actions);
});
test('archived evidence contains safe measured angles, valid receipts per campaign',()=>{
  const s=field();
  s.restore(all().saves[4]);
  const angles=globalThis.FP.world.instruments.crosscut(globalThis.FP.world.load(s.world).snapshot().puzzles[3]);
  assert.equal(angles.length,2);
  const profile=game.Profile.profile();
  game.Profile.recordEvent(profile,s.campaign,{type:'document',id:'angle-paper',title:'拓本',text:'两枚',angles});
  const revived=game.Profile.profile(profile);
  const doc=revived.projects.field.documents[0];
  assert.equal(doc.angles.length,2);
  assert.equal(doc.angles[0].alpha,angles[0].alpha);
  assert.notEqual(doc.angles[0].foot,angles[0].foot);
  doc.angles[1].end.x=Infinity;
  assert.equal(game.Profile.profile(revived).projects.field.documents[0].angles,undefined);
  for(const e of w.story.endings)assert.equal(s.campaign.receipt(e.id).text,e.text);
  assert.equal(s.campaign.receipt('verified'),null);
  assert.equal(make().campaign.receipt('verified').title,'误差单已退回');
});
test('a C pose and an independent camera cannot disagree in portable saves',()=>{
  const s=field(),before=s.snapshot();
  for(const patch of [
    d=>d.player.yaw+=.1, d=>d.world.pose.p.x+=.002,
    d=>d.world.pose.yaw+=2*Math.PI,d=>d.player.p.y+=.012
  ]){
    const data=clone(before);patch(data);
    assert.equal(s.canRestore(data),false);
    assert.throws(()=>s.restore(data));
    assert.deepEqual(s.snapshot(),before);
  }
});
test('visual misses cannot place a pin on the enclosing apparatus or pollute the inventory',()=>{
  const s=field(),pos=s.player.p;
  assert.ok(s.g.sight(s.player,s.scene,8));
  for(const hit of [null,{}, {point:pos,z:0,distance:NaN},{point:{x:1.1,y:0},z:0,distance:1},
    {point:pos,z:s.scene.ceiling+1,distance:.3},{point:pos,z:s.player.eye,distance:1}]) {
    assert.equal(s.pin(false,hit),null);
  }
  assert.equal(s.pins.length,0);
  const p=s.g.step(pos,s.player.yaw,.27),z=s.player.eye+.04;
  const hit={kind:'ceiling',point:p,z,distance:Math.hypot(.27,.04)};
  const mark=s.pin(false,hit);
  assert.deepEqual(mark.p,p);
  assert.notEqual(mark.p,p);
  assert.equal(mark.z,z);
});
test('long repetitive ledgers fold idempotent rows only on full C state equality',()=>{
  const s=field(),before=s.snapshot();
  const payload=clone(before);
  payload.world.actions=[...Array.from({length:8100},()=>['r']),...Array.from({length:92},()=>['h'])];
  const expected=w.load(payload.world).snapshot();
  s.restore(payload);
  assert.deepEqual(w.load(s.snapshot().world).snapshot(),expected);
  assert.equal(s.world.actions.length,4);
  assert.equal(s.reset(),true);
  assert.ok(s.undo());
  const invalid=clone(payload);
  invalid.world.actions[55]=['r','invalid'];
  assert.equal(s.canRestore(invalid),false);
});
test('a full noncompressible ledger refuses a change gracefully and stays readable',()=>{
  const s=field(),payload=s.snapshot();
  payload.world.actions=Array.from({length:8192},(_,i)=>i%2?['h']:['r']);
  s.restore(payload);
  s.drain();
  assert.equal(s.reset(),false);
  const refused=s.drain().find(e=>e.type==='message');
  assert.match(refused.text,/已满/);
  assert.equal(s.history.length,0);
  assert.equal(s.world.actions.length,8192);
  assert.ok(s.canRestore(s.snapshot()));
  s.interact();s.drain();
});
test('a stale delete confirmation cannot erase either generation written in another tab',()=>{
  const disk=memory(),one=game.Storage.create({storage:disk}),two=game.Storage.create({storage:disk});
  const slot='manual4';
  one.write(slot,{id:'old'});
  const before=one.revision(slot);
  two.write(slot,{id:'new'});
  assert.equal(one.remove(slot,before),false);
  assert.equal(one.read(slot).current.payload.id,'new');
  assert.equal(one.read(slot).previous.payload.id,'old');
  assert.equal(one.remove(slot,one.revision(slot)),true);
  assert.equal(two.read(slot).current,null);
});
