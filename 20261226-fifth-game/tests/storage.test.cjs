'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {game,make,memory}=require('./harness.cjs');
const {Storage,Profile}=game;
test('two generations recover a good save after a truncated or damaged current record',()=>{
  const disk=memory();
  const store=Storage.create({storage:disk,now:()=>100});
  const s=make();
  store.write('auto',s.snapshot());
  s.interact();
  store.write('auto',s.snapshot());
  assert.equal(store.read('auto').current.payload.world.fuse,'held');
  assert.equal(store.read('auto').previous.payload.world.fuse,'box');
  const last=Storage.prefix+'auto.1';
  disk.setItem(last,disk.getItem(last).slice(0,-2));
  const recovery=Storage.create({storage:disk}).read('auto',v=>s.canRestore(v));
  assert.equal(recovery.current.payload.world.fuse,'box');
  assert.equal(recovery.damaged,1);
  assert.equal(recovery.previous,null);
  store.write('auto',s.snapshot());
  assert.equal(store.read('auto').current.payload.world.fuse,'held');
  assert.equal(store.read('auto').damaged,0);
});
test('a valid envelope carrying an invalid game state cannot poison the good slot',()=>{
  const disk=memory(), store=Storage.create({storage:disk});
  const s=make(), validate=v=>s.canRestore(v);
  store.write('manual1',s.snapshot(),{validate});
  const invalid=s.snapshot();
  invalid.player.p={x:0,y:-.99};
  assert.throws(()=>store.write('manual1',invalid,{validate}));
  disk.setItem(Storage.prefix+'manual1.1',Storage.encode(invalid,'save',10,100));
  assert.equal(store.read('manual1',validate).damaged,1);
  store.write('manual1',s.snapshot(),{validate});
  assert.equal(store.read('manual1',validate).damaged,0);
  assert.equal(store.read('manual1',validate).current.generation,2);
});
test('quota failure keeps old disk data, session-only play and portable export',()=>{
  const disk=memory(), store=Storage.create({storage:disk});
  const oldSet=disk.setItem;
  store.write('manual2',{test:1});
  disk.setItem=()=>{throw Object.assign(new Error(),{name:'QuotaExceededError'});};
  const res=store.write('manual2',{test:2});
  assert.equal(res.persistent,false);
  assert.equal(store.persistent,false);
  assert.equal(Storage.decode(res.raw).payload.test,2);
  assert.equal(store.read('manual2').current.payload.test,2);
  assert.equal(Storage.create({storage:disk}).read('manual2').current.payload.test,1);
  disk.setItem=oldSet;
  assert.ok(store.write('manual2',{test:3}).persistent);
  assert.equal(Storage.create({storage:disk}).read('manual2').current.payload.test,3);
});
test('denied Web Storage does not prevent saving in memory or exporting',()=>{
  const disk=memory();
  disk.getItem=disk.setItem=disk.removeItem=()=>{throw new Error('access denied');};
  for(const storage of [null,disk]){
    const store=Storage.create({storage});
    assert.equal(store.read('profile').current,null);
    assert.equal(store.write('profile',{projects:{}}).persistent,false);
    assert.ok(store.read('profile').current);
    assert.equal(store.remove('profile'),!storage);
    assert.equal(store.read('profile').current,null);
  }
});
test('invalid input cannot overwrite other application keys or load executable values',()=>{
  const disk=memory(), store=Storage.create({storage:disk});
  disk.setItem('untouched','keep');
  for(const slot of ['','toString','../','auto.a.b','manual7',[],null,'constructor']){
    assert.throws(()=>store.write(slot,{a:1}));
    assert.throws(()=>store.remove(slot));
  }
  for(const v of [NaN,Infinity,()=>{},undefined,1n]) assert.throws(()=>store.write('manual1',{a:v}));
  const tree=JSON.parse('{"__proto__":{"unsafe":true}}');
  assert.throws(()=>Storage.checkTree(tree));
  assert.equal({}.unsafe,undefined);
  let nest={a:1};
  for(let i=0;i<40;i++) nest={nest};
  assert.throws(()=>Storage.checkTree(nest));
  assert.throws(()=>Storage.decode('x'.repeat(Storage.maxSize+1)));
  const s=make(), raw=store.write('manual1',s.snapshot()).raw;
  assert.throws(()=>Storage.decode(raw.replace('calibration','calibratiob')));
  assert.throws(()=>Storage.decode(raw,'profile'));
  assert.equal(store.remove('manual1'),true);
  assert.deepEqual([...disk.data.keys()],['untouched']);
});
test('optimistic stale tab guard detects a new generation before writing over it',()=>{
  const disk=memory(), first=Storage.create({storage:disk}), second=Storage.create({storage:disk});
  const a=first.write('auto.main',{x:1},{expectedRaw:null});
  const b=second.write('auto.main',{x:2},{expectedRaw:a.raw});
  assert.ok(b.ok);
  assert.equal(first.write('auto.main',{x:3},{expectedRaw:a.raw}).conflict,true);
  assert.equal(second.read('auto.main').current.payload.x,2);
});
test('old field keymaps keep custom B and C keys when experiments are added',()=>{
  const bindings={...Profile.defaults};
  delete bindings.probe;
  delete bindings.homing;
  bindings.light='KeyB';
  bindings.items='KeyC';
  const next=Profile.settings({bindings}).bindings;
  assert.equal(next.light,'KeyB');
  assert.equal(next.items,'KeyC');
  assert.equal(Object.keys(next).length,new Set(Object.values(next)).size);
  assert.deepEqual(Profile.settings({bindings:next}).bindings,next);
});
test('settings sanitize bounds, swap duplicate key bindings and preserve OS motion choice',()=>{
  const settings=Profile.settings({fov:500,brightness:NaN,backend:'unsupported',bindings:{forward:'Escape'}},true);
  assert.equal(settings.fov,94);
  assert.equal(settings.brightness,1);
  assert.equal(settings.backend,'auto');
  assert.equal(settings.reducedMotion,true);
  const bindings=Profile.remap(settings.bindings,'forward','KeyS');
  assert.equal(bindings.forward,'KeyS');
  assert.equal(bindings.back,'KeyW');
  assert.equal(Profile.settings({bindings}).bindings.forward,'KeyS');
  assert.throws(()=>Profile.remap(bindings,'light','Tab'));
  assert.throws(()=>Profile.remap(bindings,'__proto__','KeyP'));
});
test('archive and profiles are independent from rewindable gameplay',()=>{
  const s=make(), progress=Profile.profile();
  const record=ev=>Profile.recordEvent(progress,s.campaign,ev);
  for(let i=0;i<3;i++)record({type:'document',id:String(i),title:'笔记',text:'纸页'});
  assert.ok(progress.awards.includes('archive'));
  assert.equal(record({type:'document',id:'1',title:'笔记',text:'纸页'}).changed,false);
  assert.deepEqual(record({type:'ending',id:'one'}).fresh,['complete']);
  assert.deepEqual(record({type:'ending',id:'two'}).fresh,['second']);
  assert.deepEqual(Profile.profile(progress),progress);
  assert.deepEqual(Profile.profile({projects:{constructor:{},'bad key':{}},awards:['junk']}),{projects:{},awards:[]});
});
