'use strict';
// Repeatable save boundaries, using only the bundled snapshot, an in-memory
// Web Storage substitute and ordinary C workshop verbs. No browser profile.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {memory,root}=require('./harness.cjs');
const {field,execute,main,view}=require('./journey.cjs');
const game=require('../game.cjs');
const {Storage}=game,world=globalThis.FP.world;
const prior=readFileSync(join(root,'tests','fixtures','previous-field.json'),'utf8');
function host(storage=memory()){
  return game.createRuntime({vault:Storage.create({storage})});
}
function imported(){
  const {library}=host();
  return library.resume(library.importFile(prior));
}
function entry(id){
  const s=imported();
  s.startAt(s.campaign.entrances(s.world).get(id));
  s.drain();
  return s;
}
function quota(disk){
  const old=disk.setItem;
  disk.setItem=()=>{throw Object.assign(new Error('out of space'),{name:'QuotaExceededError'});};
  return ()=>{disk.setItem=old;};
}
function bridge(storage){return host(storage).bench.open('L09');}
function compare(device,reference){
  const a=device.view(),b=reference.view();
  assert.equal(a.done,b.done);
  assert.deepEqual(a.lines,b.lines);
  assert.deepEqual(a.plot,b.plot);
}
const repeated=(action,n)=>Array.from({length:n},()=>action.slice()).flat();
const gearPairs=n=>Array.from({length:n},()=>[['u','front','inc'],['u','front','dec']]).flat();

for(const cancel of ['undo','a+1']){
  test('an existing 2048-action L09 file can still accept a fully aligned bridge ('+cancel+')',()=>{
    const storage=memory();
    const reference=world.workshop.create('L09');
    const state=[...repeated(['a-1',cancel],1021),...Array(5).fill('b+1'),'free-a'];
    assert.equal(state.length,2048);
    for(const key of state)assert.ok(reference.use(key).ok);
    assert.ok(reference.view().plot.inTolerance);
    // The old file is initialized in a single write. This checks migration
    // of a real boundary state without 2048 repeated storage transactions.
    const vault=Storage.create({storage});
    vault.write('lab.L09',{schema:1,id:'L09',hints:0,seal:null,state});
    const d=bridge(storage);
    compare(d,reference);
    assert.equal(d.view().passed,false);
    assert.equal(d.use('check').code,'clear');
    assert.equal(reference.use('check').code,'clear');
    const saved=vault.read('lab.L09').current.payload;
    assert.deepEqual(saved.state,saved.seal);
    assert.equal(saved.state.at(-1),'check');
    if(cancel==='undo')assert.equal(saved.state.length,7);
    else assert.equal(saved.state.length,2049);
    const loaded=bridge(storage);
    assert.ok(loaded.view().passed);
    compare(loaded,reference);
    assert.ok(loaded.use('check').ok);
    assert.deepEqual(vault.read('lab.L09').current.payload.state,saved.state);
    assert.ok(loaded.use('reset').ok);
    assert.equal(loaded.view().done,false);
    assert.equal(loaded.view().passed,true);
    const blank=bridge(storage);
    assert.ok(blank.use('recall').ok);
    compare(blank,reference);
    compare(bridge(storage),reference);
  });
}

test('a full, unaligned L09 record offers only an executable undo or a clear route back to reset',()=>{
  const storage=memory(),vault=Storage.create({storage});
  const state=repeated(['a-1','a+1'],1024);
  const ref=world.workshop.create('L09');
  for(const key of state)assert.ok(ref.use(key).ok);
  vault.write('lab.L09',{schema:1,id:'L09',hints:0,seal:null,state});
  const d=bridge(storage);
  compare(d,ref);
  const hasUndo=d.view().undo;
  const outcome=d.use('undo');
  assert.equal(outcome.ok,hasUndo);
  if(hasUndo)assert.ok(ref.use('undo').ok);
  else assert.match(d.view().warning+outcome.text,/满|初态|复位/);
  compare(d,ref);
  assert.ok(d.use('hint').ok);
  assert.ok(d.use('reset').ok);
  const fresh=bridge(storage);
  assert.equal(fresh.view().hints.length,1);
  assert.equal(fresh.view().passed,false);
  compare(fresh,world.workshop.create('L09'));
  assert.equal(vault.read('auto.field').current,null);
});

test('undo after a full bridge history cannot restore a position ejected by C',()=>{
  const storage=memory(),d=bridge(storage),ref=world.workshop.create('L09');
  for(const key of ['free-a','free-b',...repeated(['sync-1','sync+1'],16),'free-a','undo']){
    assert.ok(ref.use(key).ok);
    assert.ok(d.use(key).ok);
  }
  // C keeps the last 33 positions. Undoing the 35th change leaves 31
  // more moves, even if the viewer only plots the most recent 12 lengths.
  let reloaded=bridge(storage),count=0;
  while(reloaded.view().undo){
    assert.ok(count<32);
    compare(reloaded,ref);
    assert.ok(ref.use('undo').ok);
    assert.ok(reloaded.use('undo').ok);
    reloaded=bridge(storage);
    ++count;
  }
  assert.equal(count,31);
  compare(reloaded,ref);
  assert.equal(reloaded.use('undo').ok,false);
  assert.equal(ref.use('undo').ok,false);
});

test('a bridge snapped within tolerance reopens its exact earlier, non-integral offsets on undo',()=>{
  const storage=memory(),d=bridge(storage),ref=world.workshop.create('L09');
  for(const key of [...repeated(['free-a','free-b'],4),'free-a']){
    assert.ok(ref.use(key).ok);
    assert.ok(d.use(key).ok);
  }
  const before=ref.view().plot.offsets;
  assert.ok(before.every(x=>x!==0&&Math.abs(x)<.015));
  assert.ok(ref.use('check').ok&&d.use('check').ok);
  assert.deepEqual(bridge(storage).view().plot.offsets,[0,0]);
  const other=bridge(storage);
  assert.ok(other.use('undo').ok&&ref.use('undo').ok);
  const restored=bridge(storage);
  assert.ok(restored.view().passed&&!restored.view().done);
  assert.deepEqual(restored.view().plot.offsets,before);
  compare(restored,ref);
  assert.ok(restored.use('recall').ok);
  assert.ok(bridge(storage).view().done);
  assert.deepEqual(bridge(storage).view().plot.offsets,[0,0]);
});

test('L06 preserves independent rim directions when moving clips clears the last-run marker',()=>{
  for(const dir of [1,-1])for(const change of ['a+1','b-1']){
    const storage=memory(),ref=world.workshop.create('L06');
    const d=host(storage).bench.open('L06');
    const route=[...(dir<0?['reverse']:[]),'run-rim','reverse','run-a',change,change];
    for(const key of route){
      assert.ok(ref.use(key).ok);
      assert.ok(d.use(key).ok);
    }
    const p=ref.view().plot;
    assert.ok(p.outer.tested&&p.last===null);
    assert.equal(p.outer.dir,dir);
    assert.equal(p.dir,-dir);
    assert.ok(p.tracks.every(t=>!t.tested));
    const newer=host(storage).bench.open('L06');
    compare(newer,ref);
    assert.ok(newer.use('run-b').ok&&ref.use('run-b').ok);
    compare(host(storage).bench.open('L06'),ref);
  }
});

test('a failed chapter and project write retry when the next normal save regains space',()=>{
  const disk=memory(),{library}=host(disk),s=field();
  library.record(s,{type:'achievement',id:'contact'});
  execute(s,[...main[0],['next']]);
  assert.equal(s.scene.id,'r1');
  const restore=quota(disk);
  library.record(s,{type:'chapter',id:'r1',arrival:true});
  library.record(s,{type:'achievement',id:'survey'});
  assert.equal(library.save(s).persistent,false);
  assert.equal(library.read('entry.field.r1').current.persistent,false);
  assert.equal(library.vault.read('profile').current.persistent,false);
  const offline=host(disk).library;
  assert.equal(offline.chapterAvailable('field','r1'),false);
  assert.ok(offline.profile.awards.includes('contact'));
  assert.equal(offline.profile.awards.includes('survey'),false);
  restore();
  // The player is stationary. Retrying must work without another achievement,
  // transition or explicit import of the portable checkpoint.
  assert.ok(library.save(s).persistent);
  const cold=host(disk).library;
  assert.equal(cold.latest().payload.sceneId,'r1');
  assert.ok(cold.chapterAvailable('field','r1'));
  assert.deepEqual(cold.begin('field','r1').world.actions,s.world.actions);
  assert.ok(cold.profile.awards.includes('contact')&&cold.profile.awards.includes('survey'));
  assert.equal(library.vault.warnings.length,0);
  assert.deepEqual(cold.vault.read('profile').previous.payload.awards,['contact']);
});

test('retrying a page-only first arrival does not replace a different first arrival saved elsewhere',()=>{
  const disk=memory(),one=host(disk).library,two=host(disk).library;
  const a=field(),b=field();
  execute(a,[...main[0],['next']]);
  execute(b,[['note'],...main[0],['next']]);
  const restore=quota(disk);
  one.record(a,{type:'chapter',id:'r1',arrival:true});
  restore();
  two.record(b,{type:'chapter',id:'r1',arrival:true});
  const first=two.read('entry.field.r1').current;
  assert.ok(first.persistent&&!a.world.actions.some(x=>x[1]==='note'));
  assert.ok(first.payload.world.actions.some(x=>x[1]==='note'));
  assert.ok(one.save(a).persistent);
  const cold=host(disk).library;
  assert.equal(cold.read('entry.field.r1').current.raw,first.raw);
  assert.ok(cold.begin('field','r1').world.actions.some(x=>x[1]==='note'));
  assert.equal(cold.latest().payload.world.actions.some(x=>x[1]==='note'),false);
});

test('an old handoff with 4013 reversible gear pairs still accepts its final confirmation',()=>{
  const old=imported(),s=field(),payload=old.snapshot();
  assert.equal(payload.world.actions.length,166);
  payload.world.actions.unshift(...gearPairs(4013));
  assert.equal(payload.world.actions.length,8192);
  const uncompressed=world.load(payload.world).snapshot();
  assert.deepEqual(uncompressed,world.load(old.world).snapshot());
  const raw=Storage.encode(payload,'save',1,1),{library}=host();
  s.restore(library.importFile(raw).payload);
  assert.deepEqual(world.load(s.world).snapshot(),uncompressed);
  assert.ok(s.world.actions.length<8192);
  assert.deepEqual(s.world.actions,old.world.actions);
  assert.equal(s.target().entity.id,'desk');
  s.interact();
  assert.equal(s.ending,null);
  assert.ok(s.pending.choices.some(v=>v.id==='confirm'));
  assert.equal(s.choose('confirm'),true);
  assert.equal(s.ending.id,'witness');
  assert.equal(library.resume(library.importFile(library.save(s).raw)).ending.id,'witness');
});

test('compressing gear pairs must keep real readings made on opposite ruler and comb moves',()=>{
  const s=entry('r6');
  execute(s,[['ruler','inc','dec'],['comb','dec','inc']]);
  const baseline=view(s).mechanism;
  assert.equal(Object.keys(baseline.probes.line).length,2);
  assert.equal(Object.keys(baseline.probes.angle).length,2);
  const saved=s.snapshot();
  saved.world.actions.unshift(...gearPairs(1024));
  const rawLength=saved.world.actions.length;
  const expected=world.load(saved.world).snapshot();
  s.restore(saved);
  assert.deepEqual(world.load(s.world).snapshot(),expected);
  assert.deepEqual(view(s).mechanism.probes,baseline.probes);
  assert.ok(s.world.actions.length<rawLength);
});

test('an old archive return log can compact when the independent C replay has no paper in hand',()=>{
  const s=entry('r4'),saved=s.snapshot(),expected=world.load(saved.world).snapshot();
  assert.equal(saved.world.pose.cell,'hub');
  saved.world.actions.push(...Array.from({length:1051},()=>[['t','n0'],['t','hub']]).flat());
  assert.deepEqual(world.load(saved.world).snapshot(),expected);
  const n=saved.world.actions.length;
  s.restore(saved);
  assert.ok(s.world.actions.length<n);
  assert.deepEqual(world.load(s.world).snapshot(),expected);
});

test('returning to the same archive cell can spoil the paper even though the pose cell agrees',()=>{
  const s=entry('r4');
  execute(s,[...main[4],['hub','paper'],['n1','walk'],['b1','walk'],['n2','walk'],['hub','walk']]);
  assert.ok(!view(s).mechanism.spoiled);
  execute(s,[['n0','walk'],['hub','walk']]);
  assert.ok(view(s).mechanism.spoiled);
  const saved=s.snapshot();
  saved.world.actions.unshift(...gearPairs(1024));
  const expected=world.load(saved.world).snapshot(),n=saved.world.actions.length;
  s.restore(saved);
  assert.ok(view(s).mechanism.spoiled,'the return after a fifth imprint has to survive');
  assert.deepEqual(world.load(s.world).snapshot(),expected);
  assert.ok(s.world.actions.length<n);
});
