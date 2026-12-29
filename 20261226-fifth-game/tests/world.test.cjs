'use strict';
const assert = require('node:assert/strict');
const {test}=require('node:test');
const {game,memory}=require('./harness.cjs');
const {walk,field,view,go,execute,main,sides,record}=require('./journey.cjs');
const fp=globalThis.FP;
let journey;
const full=()=>journey||(journey=walk({notes:true,collect:[0,1,2,3,4,5,6,7]}));
function restore(payload){const s=field();s.restore(payload);s.drain();return s;}
function library(s,storage=memory()){
  const vault=game.Storage.create({storage});
  return game.Library.create({geometry:s.g,campaigns:[s.campaign,game.Calibration.create(s.g)],vault});
}
test('all eight chapters and secret jobs are reachable via physical input and genuine C acceptance',()=>{
  const {s,logs,saves}=full();
  assert.equal(s.g.source,'FP.geometry');
  assert.equal(s.campaign.source,'FP.world');
  assert.equal(saves.length,8);
  assert.equal(logs.length,128);
  assert.ok(view(s).printSlip);
  const v=view(s);
  for(const key of ['clear','opened','taken','notes','visited']) assert.ok(v.flags[key].every(Boolean),key);
  assert.equal(v.missing.length,0);
  assert.deepEqual([...new Set(logs.map(e=>e.room))].sort(),Object.keys(fp.world.rooms).sort());
  assert.equal(v.pose.wind,0);
  const cc=fp.world.load(s.snapshot().world);
  assert.deepEqual(cc.view().flags,v.flags);
  assert.ok(s.world.actions.some(row=>row[0]==='w'&&row[1]===1));
  assert.ok(s.world.actions.some(row=>row[0]==='w'&&row[1]===-1));
  assert.ok(s.world.actions.some(row=>row[0]==='t'&&row[1]==='b1'));
});
test('the field journal follows only this playthrough and cannot reveal later text',()=>{
  const {saves}=full(),book=fp.world.story;
  const finished=full().s;
  assert.ok(finished.campaign.journal(finished.world).at(-1).text.includes(book.chapters[7].transition));
  for(const [i,save] of saves.entries()) {
    const s=restore(save),all=s.campaign.journal(s.world),pages=all.filter(page=>page.id!=='relay');
    assert.equal(all.length-pages.length,Number(i>4));
    if(i>4)assert.ok(all.find(p=>p.id==='relay').text.includes(view(s).printSlip.text));
    assert.equal(pages.length,i+2);
    assert.equal(pages[0].text,book.opening);
    for(let j=0;j<=i;j++) {
      const page=pages[j+1],ch=book.chapters[j];
      assert.equal(page.id,'r'+j);
      assert.ok(page.text.includes(ch.arrival));
      assert.equal(page.text.includes(ch.cleared),j<i);
      assert.equal(page.text.includes(ch.transition),j<i);
    }
  }
  const s=field(),story=book.chapters[0];
  execute(s,main[0]);
  const page=s.campaign.journal(s.world).at(-1);
  assert.ok(page.text.includes(story.cleared));
  assert.ok(!page.text.includes(story.transition));
  assert.equal(s.undo(),true);
  assert.ok(!s.campaign.journal(s.world).at(-1).text.includes(story.cleared));
});
test('each outcome restores from a manual file and can reopen on the last unsealed copy',()=>{
  for(const id of ['publish','seal','witness']){
    const s=restore(full().s.snapshot()),lib=library(s);
    execute(s,[['desk','plan-'+id,'confirm']]);
    assert.equal(s.ending.id,id);
    assert.equal(fp.world.load(s.snapshot().world).view().ending.id,id);
    const saved=lib.save(s,'manual4');
    const reopened=lib.resume(lib.importFile(saved.raw));
    assert.equal(reopened.ending.id,id);
    const branch=reopened.snapshot();
    branch.world=reopened.campaign.beforeEnding(branch.world);
    reopened.restore(branch);
    assert.ok(!reopened.ending&&!view(reopened).pending);
    assert.equal(view(reopened).flags.taken.every(Boolean),true);
    execute(reopened,[['desk','plan-'+(id==='seal'?'publish':'seal'),'confirm']]);
    assert.notEqual(reopened.ending.id,id);
  }
});
test('clean route without optional papers, missing evidence, canceled proposal and real ending',()=>{
  const {s,logs}=walk({engine:null});
  assert.equal(s.g.source,'builtin');
  assert.equal(logs.length,60);
  assert.deepEqual(view(s).missing,[2,4,6]);
  execute(s,[['desk','plan-witness']]);
  assert.ok(!view(s).pending&&!s.ending);
  execute(s,[['desk','plan-publish','cancel']]);
  assert.ok(!view(s).pending&&!s.ending);
  execute(s,[['desk','plan-seal','confirm']]);
  assert.equal(s.ending.id,'seal');
  assert.equal(s.undo(),true);
  assert.ok(!s.ending&&view(s).pending.id==='seal');
});
test('archives never conflate two racks called 七 and a real threshold crossing is reversible',()=>{
  const s=restore(full().saves[4]);
  const bins=s.scene.entities.filter(e=>e.code==='七');
  assert.equal(bins.length,5);
  assert.equal(new Set(bins.map(e=>e.id)).size,5);
  execute(s,main[4]);
  execute(s,[['hub','paper'],['n1','walk'],['b1','walk']]);
  assert.deepEqual(view(s).mechanism.trip,['hub','n1','b1']);
  assert.equal(s.undo(),true);
  assert.equal(s.world.pose.cell,'n1');
  assert.deepEqual(view(s).mechanism.trip,['hub','n1']);
  execute(s,[['b1','walk'],['n2','walk'],['hub','rub']]);
  assert.equal(view(s).opened,true);
});
test('chapter checkpoints preserve true incoming state and survive an application reload',()=>{
  const {saves}=full();
  const storage=memory();
  const first=library(field(),storage);
  for(const [i,payload] of saves.entries()){
    const s=restore(payload);
    first.record(s,{type:'chapter',id:'r'+i});
    first.watch(s.campaign.id);
    assert.equal(first.save(s).persistent,true);
  }
  const second=library(field(),storage);
  assert.equal(second.latest().payload.sceneId,'r7');
  for(let i=0;i<8;i++){
    const s=second.begin('field','r'+i);
    assert.equal(s.chapterId,'r'+i);
    assert.equal(s.scene.id,'r'+i);
    assert.equal(view(s).flags.clear.filter(Boolean).length,i);
    assert.equal(view(s).flags.taken.filter(Boolean).length,i);
    assert.ok(s.canRestore(s.snapshot()));
  }
  assert.throws(()=>second.begin('field','a4'));
});
test('a locked door rejects early travel, bare panel commands cannot create evidence',()=>{
  const s=field();
  go(s,'next');
  s.interact();
  assert.equal(s.scene.id,'r0');
  assert.ok(!view(s).done);
  assert.equal(s.choose('test'),false);
  assert.equal(s.choose('confirm'),false);
  const original=s.snapshot();
  for(const row of [['u','next','enter'],['u','record','read'],['u','target','test'],
    ['w',1],['t','b0'],['u','desk','confirm'],['u','front','not-a-verb']]){
    const payload=s.snapshot();
    payload.world.actions.push(row);
    assert.equal(s.canRestore(payload),false);
    assert.throws(()=>s.restore(payload));
    assert.deepEqual(s.snapshot(),original);
  }
});
test('drop and return through all seven back doors, including the archive, with no lost clearance',()=>{
  const s=restore(full().saves[7]);
  for(let i=7;i>0;i--){
    execute(s,[['back']]);
    assert.equal(s.scene.id,'r'+(i-1));
    assert.ok(s.canRestore(s.snapshot()));
  }
  for(let i=1;i<8;i++) {
    execute(s,[['next']]);
    assert.equal(s.scene.id,'r'+i);
    assert.ok(s.canRestore(s.snapshot()));
  }
});
test('incident recovery after a failed attempt at meeting an optional goal',()=>{
  const s=restore(full().saves[3]);
  execute(s,[['brake','test']]);
  assert.ok(!view(s).done);
  execute(s,[['lever1','inc']]);
  s.reset();
  assert.deepEqual(view(s).mechanism,fp.world.puzzles[3].init());
  assert.ok(s.undo());
  assert.equal(view(s).mechanism.hand[1],3);
  s.reset();
  execute(s,main[3]);
  execute(s,[['cup','dec']]);
  s.reset();
  assert.equal(view(s).done,true);
  assert.equal(view(s).mechanism.cup,0);
  execute(s,sides[3]);
  execute(s,record);
  assert.equal(view(s).flags.taken[3],true);
});
test('a session can serialize and resume after a complete chapter, a carried coil and a seam step',()=>{
  let s=restore(full().saves[5]);
  execute(s,[['rack','take3']]);
  s=restore(s.snapshot());
  assert.ok(s.description.inventory.some(o=>o.held));
  execute(s,[['ring0','hang']]);
  assert.equal(view(s).instrument.readings.rings[0].ok,true);
  s=restore(full().saves[7]);
  execute(s,[['stamp','ink0'],['plus']]);
  const pose=s.snapshot();
  assert.equal(pose.trail.some(p=>p.breakBefore),true);
  s=restore(pose);
  assert.equal(view(s).pose.wind,1);
  execute(s,[['stamp','copy']]);
  assert.equal(view(s).mechanism.copy.wind,1);
});
test('guidance to an opaque locked transfer does not walk through it, and cancel stops all motion',()=>{
  const s=field(),origin={...s.player.p};
  const f=game.Guide.follow(s,'next');
  assert.ok(f);
  for(let i=0;i<90;i++)f.update(1/90);
  f.cancel();
  const p={...s.player.p};
  assert.ok(s.g.distance(origin,p)>.01);
  for(let n=0;n<20;n++){f.update(.03);s.advance(.03,{});}
  assert.deepEqual(s.player.p,p);
  assert.equal(s.world.actions.length,0);
  assert.equal(game.Guide.plan(s.g,s.scene,s.player,'not-a-target'),null);
});
test('the new receipt addendum is optional, replayable and distinct from a door inscription',()=>{
  const s=restore(full().s.snapshot());
  const lib=library(s);
  let copy;
  execute(s,[['desk','attach']],(state,events)=>{
    copy=events.find(e=>e.type==='document');
    lib.record(state,copy);
  });
  assert.equal(copy.id,'addendum');
  assert.equal(copy.text,view(s).addendum.text);
  assert.ok(copy.text.includes(fp.world.story.addendum.blank));
  assert.ok(copy.text.includes(fp.world.story.addendum.stub));
  assert.ok(copy.text.includes(fp.world.story.addendum.map));
  assert.ok(s.description.inventory.some(o=>o.id==='addendum'));
  const reopened=restore(s.snapshot());
  const count=reopened.world.actions.length;
  execute(reopened,[['desk','attach']],(_,events)=>{
    const second=events.find(e=>e.type==='document');
    assert.deepEqual(second,copy);
    assert.equal(lib.record(reopened,second).changed,false);
  });
  assert.equal(reopened.world.actions.length,count);
  execute(reopened,[['desk','plan-publish','confirm']]);
  assert.equal(reopened.ending.id,'publish');
  const branch=reopened.campaign.beforeEnding(reopened.world);
  assert.equal(reopened.campaign.read(branch).addendum.text,copy.text);
});
test('ray marks and C ground report agree on shortest distances, ties and noncontractible loops',()=>{
  const s=restore(full().saves[7]);
  const legs=(...xs)=>s.campaign.inspect(s.world,xs.map(x=>({p:fp.world.survey.fermi(x,0)})));
  const wrapped=legs(-.98,.98);
  assert.ok(Math.abs(wrapped.total-.04)<1e-12);
  assert.equal(wrapped.legs[0].segments.length,2);
  const tie=legs(-.5,.5);
  assert.ok(tie.ambiguous);
  assert.equal(tie.legs[0].k,0);
  const loop=legs(-.7,0,.7);
  assert.equal(Math.abs(loop.winding),1);
  assert.equal(loop.defect,null);
  assert.ok(Math.abs(loop.total-2)<1e-12);
});
test('the optical inlay stops at the rear aperture when blocked',()=>{
  const s=field();
  for(const changes of [[],[['front','inc','inc'],['rear','dec','dec','dec']]]) {
    execute(s,changes);
    const r=view(s).instrument.readings;
    assert.equal(r.blocked,!changes.length);
    const mark=s.scene.marks.find(m=>m.style==='wire');
    const stop=r.blocked?r.rearHit:r.hit;
    assert.ok(s.g.distance(mark.b,stop)<1e-11);
  }
});
