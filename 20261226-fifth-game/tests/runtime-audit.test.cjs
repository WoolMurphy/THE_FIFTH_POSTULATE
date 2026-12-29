'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const {game,root,make,memory,face,use,approach}=require('./harness.cjs');
const {field,walk,execute,main,go,view}=require('./journey.cjs');
const world=globalThis.FP.world;
const portable=s=>game.Storage.encode(s.snapshot(),'save',1,10);
function library(storage=memory(),now=Date.now){
  const s=field();
  return game.Library.create({geometry:s.g,campaigns:[s.campaign,game.Calibration.create(s.g)],
    vault:game.Storage.create({storage,now})});
}
let route;
const rooms=new Map();
const journey=()=>route??=walk({notes:true,collect:[0,1,2,3,4,5,6,7],hook:s=>{
  if(!rooms.has(s.scene.id))rooms.set(s.scene.id,s.snapshot());
}});
function sealed(id='publish'){
  const s=field();
  s.restore(journey().s.snapshot());
  execute(s,[['desk','plan-'+id,'confirm']]);
  assert.equal(s.ending.id,id);
  return s;
}
function power(s){
  use(s,'fuse');
  use(s,'box');
  assert.ok(s.choose('fit'));
  s.drain();
  return s.scene.entities.find(e=>e.id==='lift');
}

test('independent windows retain each other’s receipts, unlocks and project-specific papers',()=>{
  const disk=memory(),a=library(disk),b=library(disk);
  const first=sealed(),second=sealed('seal');
  const exercise=b.begin('calibration');
  const doc=use(exercise,'note').find(e=>e.type==='document');
  assert.ok(a.record(first,first.ending).fresh.includes('complete'));
  b.record(exercise,doc);
  assert.deepEqual(library(disk).profile.projects.field.endings,['publish']);
  assert.deepEqual(b.record(second,second.ending).fresh,['second']);
  assert.deepEqual(a.record(first,first.ending).fresh,[]);
  a.record(first,{type:'achievement',id:'survey'});
  const restored=library(disk).profile;
  assert.deepEqual(new Set(restored.awards),new Set(['complete','second','survey']));
  assert.deepEqual(restored.projects.field.endings,['publish','seal']);
  assert.deepEqual(restored.projects.calibration.documents.map(d=>d.id),['receipt']);
});

test('a quota failure cannot hide a foreign write from revision checks or deletion',()=>{
  const storage=memory(),local=game.Storage.create({storage}),other=game.Storage.create({storage});
  const slot='manual3',setItem=storage.setItem;
  local.write(slot,{n:0});
  storage.setItem=()=>{throw Object.assign(new Error(),{name:'QuotaExceededError'});};
  const temporary=local.write(slot,{n:1});
  assert.equal(temporary.persistent,false);
  const revision=local.revision(slot);
  storage.setItem=setItem;
  const remote=other.write(slot,{n:2});
  assert.equal(local.write(slot,{n:3},{expectedRaw:temporary.raw}).conflict,true);
  assert.equal(local.remove(slot,revision),false);
  assert.equal(other.read(slot).current.raw,remote.raw);
  assert.equal(other.read(slot).previous.payload.n,0);
  assert.equal(game.Storage.decode(temporary.raw).payload.n,1);
});

test('continue, stop, idle and unload keep the previous different automatic save',()=>{
  const disk=memory(),a=library(disk),slot='auto.field',s=a.begin('field');
  const original=a.save(s);
  s.advance(.1,{forward:1});
  assert.ok(Math.hypot(s.player.vx,s.player.vy)>0);
  const walking=a.save(s);
  for(let i=0;i<3;i++){
    const b=library(disk);
    b.watch('field');
    const resumed=b.resume(b.read(slot).current);
    resumed.advance(.1);
    assert.equal(b.save(resumed).raw,walking.raw);
    assert.equal(b.read(slot).previous.raw,original.raw);
  }
  s.toggleLight();
  assert.ok(a.save(s).persistent);
  assert.equal(a.read(slot).previous.raw,walking.raw);
});

test('Continue remembers a reselected campaign without duplicating its slot or trusting a broken bookmark',()=>{
  let clock=100;
  const disk=memory(),lib=library(disk,()=>clock++),s=field();
  const first=lib.save(s);
  s.toggleLight();
  const second=lib.save(s);
  const exercise=lib.save(make());
  assert.equal(library(disk).latest().raw,exercise.raw);
  const selected=lib.resume(lib.read('auto.field').current);
  assert.equal(lib.save(selected).raw,second.raw);
  const reopened=library(disk);
  assert.equal(reopened.latest().raw,second.raw);
  assert.equal(reopened.read('auto.field').previous.raw,first.raw);
  assert.ok(lib.vault.remove('resume'));
  assert.equal(library(disk).latest().raw,exercise.raw);
  const invalid=selected.snapshot();
  invalid.player.p={x:2,y:0};
  const damaged=lib.vault.write('auto.field',invalid);
  lib.vault.write('resume',{slot:'auto.field',sum:game.Storage.checksum(damaged.raw)});
  assert.equal(library(disk).latest().raw,exercise.raw);
});

test('retrying a temporary autosave keeps the last good disk copy and recovers when quota returns',()=>{
  for(const failures of [1,2]){
    const disk=memory(),lib=library(disk),s=field(),slot='auto.field';
    const saved=lib.save(s);
    const setItem=disk.setItem;
    disk.setItem=()=>{throw Object.assign(new Error(),{name:'QuotaExceededError'});};
    s.toggleLight();
    for(let i=0;i<failures;i++){
      assert.equal(lib.save(s).persistent,false);
      assert.equal(lib.read(slot).previous.raw,saved.raw);
    }
    disk.setItem=setItem;
    assert.ok(lib.save(s).persistent);
    const reloaded=library(disk).read(slot);
    assert.equal(reloaded.current.payload.flashlight,true);
    assert.equal(reloaded.previous?.raw,saved.raw);
  }
});

test('progress after one or more failed writes keeps the most recent durable generation on reload',()=>{
  for(const durableCount of [1,2])for(const temporaryCount of [1,2,3]){
    const disk=memory(),lib=library(disk),s=field(),slot='auto.field';
    let durable;
    for(let i=0;i<durableCount;i++){
      s.look(.05,0);
      durable=lib.save(s);
    }
    const setItem=disk.setItem;
    disk.setItem=()=>{throw Object.assign(new Error(),{name:'QuotaExceededError'});};
    for(let i=0;i<temporaryCount;i++){
      s.look(.1,0);
      assert.equal(lib.save(s).persistent,false);
    }
    assert.equal(library(disk).read(slot).current.raw,durable.raw);
    disk.setItem=setItem;
    s.advance(.05,{forward:1});
    const recovered=lib.save(s);
    assert.ok(recovered.persistent);
    const reloaded=library(disk).read(slot);
    assert.equal(reloaded.current.raw,recovered.raw);
    assert.deepEqual(reloaded.current.payload.player.p,s.player.p);
    assert.equal(reloaded.previous?.raw,durable.raw,'durable '+durableCount+', temporary '+temporaryCount);
  }
});

test('first chapter arrival remembers elapsed time and light after C spawn clearance adjustment',()=>{
  const disk=memory(),a=library(disk),s=a.begin('field');
  s.toggleLight();
  execute(s,[...main[0],['next']],(run,events)=>{
    for(const ev of events)if(ev.type==='chapter')a.record(run,ev);
  });
  const entry=library(disk).begin('field','r1');
  assert.ok(s.elapsed>1);
  assert.equal(entry.elapsed,s.elapsed);
  assert.equal(entry.flashlight,true);
  assert.deepEqual(entry.world.actions,s.world.actions);
  assert.deepEqual(entry.player.p,s.player.p);
});

test('a missing body or a body behind the unpowered gate cannot be imported',()=>{
  const lib=library(),s=make(),original=s.snapshot();
  const beyond=s.g.fromKlein({x:.5,y:0});
  assert.ok(s.g.canStand(beyond,s.scene,s.player.radius));
  for(const edit of [p=>delete p.player,p=>p.player=null,p=>p.player.p=beyond,p=>p.world.docs=['proof']]){
    const payload=s.snapshot();
    edit(payload);
    assert.throws(()=>lib.importFile(game.Storage.encode(payload,'save',1,10)));
    assert.throws(()=>s.restore(payload));
    assert.deepEqual(s.snapshot(),original);
  }
  power(s);
  const allowed=s.snapshot();
  allowed.player.p=beyond;
  assert.ok(s.canRestore(allowed));
});

test('assisted aim cannot extend the short reach of the lift across the threshold',()=>{
  const s=make(),lift=power(s);
  for(let i=0;i<300&&s.g.klein(s.player.p).x<=.30;i++){
    face(s,'lift');
    s.advance(game.Session.fixed,{forward:1});
  }
  s.stop();
  assert.ok(s.g.klein(s.player.p).x>.26);
  assert.ok(s.g.distance(s.player.p,lift.p)>lift.reach);
  assert.equal(face(s,'lift'),null);
  assert.equal(s.target(s.scene.reach).entity.id,'lift');
  s.interact(true);
  assert.equal(s.chapterId,'relay');
  assert.ok(approach(s,lift.p,.5));
  assert.equal(face(s,'lift').entity.id,'lift');
  s.interact(true);
  assert.equal(s.chapterId,'rule');
});

test('portable replay restores the inaccessible first-room letter and collected vault evidence once',()=>{
  const exercise=make();
  const note=use(exercise,'note').find(e=>e.type==='document');
  const lift=power(exercise);
  assert.ok(approach(exercise,lift.p,.5));
  use(exercise,'lift');
  const disk=memory();
  for(const source of [exercise,journey().s,exercise,journey().s]){
    const lib=library(disk);
    const s=lib.resume(lib.importFile(portable(source)));
    for(const ev of s.drain())lib.record(s,ev);
  }
  const {projects,awards}=library(disk).profile;
  assert.deepEqual(projects.calibration.documents,[{id:note.id,title:note.title,text:note.text}]);
  assert.equal(projects.field.documents.filter(d=>d.id==='secret-0').length,1);
  assert.equal(awards.filter(id=>id==='secret').length,1);
});

test('the optional calibration paper alone can recover the secret achievement',()=>{
  const s=make(),lib=library();
  const lift=power(s);
  assert.ok(approach(s,lift.p,.5));
  use(s,'lift');
  execute(s,[['proof']]);
  const restored=lib.resume(lib.importFile(portable(s)));
  for(const ev of restored.drain())lib.record(restored,ev);
  assert.deepEqual(lib.profile.projects.calibration.documents.map(d=>d.id),['proof']);
  assert.ok(lib.profile.awards.includes('secret'));
});

test('import rejects off-chart or impossible-height pins before they can break the next cylinder reading',()=>{
  const lib=library(),s=field();
  s.restore(journey().saves[7]);
  const actual=s.pin(false,{point:s.player.p,z:0,distance:s.player.eye});
  assert.ok(actual);
  const old=s.snapshot();
  for(const patch of [{p:{x:1-1e-11,y:0}},{z:42},{z:-1}]){
    const invalid=s.snapshot();
    Object.assign(invalid.pins[0],patch);
    assert.throws(()=>lib.importFile(game.Storage.encode(invalid,'save',1,10)));
    assert.throws(()=>s.restore(invalid));
    assert.deepEqual(s.snapshot(),old);
  }
  const restored=lib.resume(lib.importFile(portable(s)));
  const z=restored.scene.ceiling;
  assert.equal(restored.pin(false,{point:s.player.p,z,distance:z-s.player.eye}).label,'B');
});

test('survey bounds admit actual surface hits in every C room and unrestricted mathematical probes',()=>{
  journey();
  assert.deepEqual([...rooms.keys()].sort(),Object.keys(world.rooms).sort());
  const s=field(),points=[{x:.99998,y:0}];
  for(const [room,snapshot] of rooms){
    s.restore(snapshot);
    for(let i=0;i<12;i++){
      s.look(Math.PI/6,[0,.29,-.58,.29][i%4]);
      assert.ok(s.pin(),room+' ray '+i);
      s.measure({points});
      const before=s.snapshot();
      s.restore(before);
      assert.deepEqual(s.pins,before.pins);
      assert.deepEqual(s.points,points);
    }
  }
});

test('the precise seam step can be undone, imported and compacted without moving the stamp base',()=>{
  const s=field(),lib=library();
  s.restore(journey().saves[7]);
  execute(s,[['stamp','ink0']]);
  go(s,'plus');
  s.drain();s.interact();
  const crossing=s.drain().find(e=>e.type==='traverse');
  const route=game.Guide.traverse(s,crossing.sign);
  let before;
  for(let i=0;!route.done&&i<700;i++){
    before=s.snapshot();
    route.update(game.Session.fixed);
  }
  assert.ok(route.ok);
  const saved=portable(s);
  assert.equal(view(s).pose.wind,1);
  assert.equal(s.trail.at(-1).breakBefore,true);
  assert.ok(s.undo());
  assert.equal(view(s).pose.wind,0);
  assert.deepEqual(s.player.p,before.player.p);
  assert.deepEqual(s.trail,before.trail);
  assert.deepEqual(s.world.actions,before.world.actions);
  const reopened=lib.resume(lib.importFile(saved));
  const long=reopened.snapshot();
  long.world.actions.push(...Array.from({length:2048},(_,i)=>['w',i%2?-1:1]));
  const expected=world.load(long.world).snapshot();
  reopened.restore(long);
  assert.deepEqual(world.load(reopened.snapshot().world).snapshot(),expected);
  assert.ok(reopened.world.actions.length<2048);
  execute(reopened,[['stamp','copy']]);
  assert.equal(view(reopened).mechanism.copy.wind,1);
  assert.equal(view(reopened).mechanism.base,0);
});

// Drive the real screen callbacks without a browser, a frame loop or a GPU.
// These tests cover event order and storage. Layout and focus are out of scope.
function controller(t,storage){
  const noop=()=>{};
  const surface=()=>({resize:noop,render:noop,destroy:noop,stats:{frameMs:0}});
  const modules={...game,Title:{create:surface},View:{create:surface},
    Audio:{labels:{},create:()=>({unlock:noop,configure:noop,play:noop,destroy:noop})}};
  const env={FP:{...globalThis.FP,game:modules},console,location:{protocol:'file:'},queueMicrotask:noop};
  for(const name of ['atmosphere','probe','screens','app']){
    const file=join(root,'src',name+'.js');
    runInNewContext(readFileSync(file,'utf8'),env,{filename:file});
  }
  let app;
  const screens=modules.Screens;
  modules.Screens={create(value){app=value;return screens.create(value);}};
  function element(){
    const listeners=new Map();
    return {dataset:{},style:{setProperty:noop},classList:{toggle:noop},children:[],
      getContext:()=>null,setAttribute:noop,focus:noop,scrollIntoView:noop,
      appendChild(child){this.children.push(child);},append(...values){this.children.push(...values);},
      replaceChildren(){this.children=[];},querySelector(){return this.children.find(c=>!c.disabled);},
      addEventListener(name,fn){listeners.set(name,fn);},removeEventListener(name){listeners.delete(name);},
      click(){assert.ok(!this.disabled);return listeners.get('click')();}};
  }
  const ids=new Map();
  function byId(id){
    if(!ids.has(id))ids.set(id,element());
    return ids.get(id);
  }
  const doc={...element(),documentElement:element(),getElementById:byId,createElement:element,
    defaultView:{...element(),performance,requestAnimationFrame:()=>1,cancelAnimationFrame:noop}};
  const instance=modules.createApp(doc,{vault:game.Storage.create({storage})});
  t.after(()=>instance.destroy());
  app.settings.dragLook=true;
  app.settings.guidance=false;
  function click(id){
    const queue=[byId(app.mode==='title'?'main-menu':'overlays')];
    for(const node of queue){
      if(node.dataset?.action===id){node.click();assert.notEqual(app.mode,'error');return;}
      if(node.children)queue.push(...node.children);
    }
    assert.fail('Missing action '+id+' in '+app.mode);
  }
  return {app,click};
}

test('imported endings and chapter selection persist before any render frame or pagehide',t=>{
  const disk=memory(),{app,click}=controller(t,disk);
  app.load(app.lib.importFile(portable(sealed())));
  const first=library(disk).read('auto.field').current;
  assert.ok(first);
  assert.equal(world.load(first.payload.world).view().ending.id,'publish');
  app.home();
  click('chapters');click('chapter-field-r1');click('confirm');
  const current=library(disk).read('auto.field').current;
  assert.equal(current.payload.sceneId,'r1');
  assert.equal(world.load(current.payload.world).view().done,false);
});

test('a stale Continue click cannot reclaim a newer automatic generation',t=>{
  const disk=memory(),other=library(disk),s=field();
  other.save(s);
  const {click}=controller(t,disk);
  s.toggleLight();
  const advanced=other.save(s);
  click('continue');
  assert.equal(other.read('auto.field').current.raw,advanced.raw);
});

test('a new-game confirmation is tied to the automatic save the player saw',t=>{
  const disk=memory(),other=library(disk),s=field();
  other.save(s);
  const {click}=controller(t,disk);
  click('new');
  s.toggleLight();
  const advanced=other.save(s);
  click('confirm');
  assert.equal(other.read('auto.field').current.raw,advanced.raw);
});

test('a portable import pending confirmation cannot overwrite a new save or unlock its ending',t=>{
  const disk=memory(),other=library(disk);
  const {app}=controller(t,disk);
  const selected=app.lib.importFile(portable(sealed()));
  const now=other.save(field());
  app.load(selected);
  assert.equal(other.read('auto.field').current.raw,now.raw);
  assert.equal(app.session,null);
  assert.equal(app.labUnlocked,false);
});

test('an explicit rollback through the save screen still works when the slot has not changed',t=>{
  const disk=memory(),other=library(disk),s=field();
  other.save(s);
  s.toggleLight();
  const advanced=other.save(s);
  const {app,click}=controller(t,disk);
  click('saves');click('previous-auto.field');
  assert.equal(app.session.flashlight,false);
  const slot=other.read('auto.field');
  assert.equal(slot.current.payload.flashlight,false);
  assert.equal(slot.previous.raw,advanced.raw);
});
