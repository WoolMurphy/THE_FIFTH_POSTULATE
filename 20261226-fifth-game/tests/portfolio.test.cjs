'use strict';
// Local-only migration. Nothing here requests Web Storage or creates a DOM.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const game=require('../game.cjs');
const {memory}=require('./harness.cjs');
const {go,execute,walk,view}=require('./journey.cjs');
const recipes=require('./lab-routes.cjs');
const {Portfolio,Storage}=game;
const key=(slot,i=0)=>Storage.prefix+slot+'.'+i;
function site(disk=memory(),options={}){
  const vault=Storage.create({storage:disk});
  const runtime=game.createRuntime({vault,...options});
  return {disk,vault,runtime,p:Portfolio.create(runtime),lib:runtime.library,bench:runtime.bench};
}
const unpack=raw=>JSON.parse(JSON.parse(raw).data);
function pack(records,selected=null){
  const data=JSON.stringify({selected,records});
  return JSON.stringify({format:'FPP1',sum:Storage.checksum(data),data});
}
const doc=(slot,payload,kind='save')=>({slot,payload,kind});
const report=(saved,skipped=0,temporary=0,failed=0)=>({saved,skipped,temporary,failed});
const slots=(s,n)=>Array.from({length:n},(_,i)=>doc('manual'+(i+1),s.snapshot()));
const sync=(lib,s)=>{for(const e of s.drain())if(['chapter','document','achievement','ending'].includes(e.type))lib.record(s,e);};
let example;
function full(){
  if(example)return example;
  const {lib,p,bench,vault,disk}=site();
  lib.settings.volume=.217;
  lib.settings.bindings=game.Profile.remap(lib.settings.bindings,'light','KeyY');
  lib.saveSettings();
  const exercise=lib.begin('calibration');
  sync(lib,exercise);
  lib.save(exercise,'manual1'); // this generation must stay behind
  for(const [id,verb] of [['note'],['fuse'],['box','fit'],['lift'],['memo'],['proof'],['C'],['B'],['A'],['dispatch','BC']]){
    go(exercise,id);exercise.interact();
    if(verb)exercise.choose(verb);
    exercise.closePanel();sync(lib,exercise);
    if(id==='fuse')lib.save(exercise,'manual2');
  }
  assert.equal(exercise.ending.id,'verified');
  lib.save(exercise);lib.save(exercise,'manual4');
  const {s}=walk({collect:[0,1,2,3,4,5,6,7],notes:true});
  assert.ok(view(s).printSlip);
  lib.save(s,'manual3');
  execute(s,[['desk','plan-witness','confirm']]);
  assert.equal(s.ending.id,'witness');
  lib.record(s,{type:'chapter',id:'r7'});
  lib.record(s,s.ending);
  lib.save(s);
  for(const [id,route] of Object.entries(recipes)){
    const machine=bench.open(id);
    for(const step of ['hint',...route,'check'])assert.ok(machine.use(step).ok,id+' '+step);
    assert.ok(machine.view().passed);
    if(id==='L09')assert.ok(machine.use('undo').ok);
    if(id==='L06')for(const step of ['run-rim','reverse','run-a','a+1'])machine.use(step);
    if(id==='L11')machine.use('zoom');
  }
  lib.save(s,'manual1');
  const previous=lib.read('manual1').previous;
  assert.equal(previous.payload.campaign,'calibration');
  assert.equal(lib.latest().slot,'manual1');
  const before=[...disk.data];
  const file=p.exportFile();
  assert.deepEqual([...disk.data],before,'export changed the source');
  example={file,vault};
  return example;
}

test('22 slots round trip with seven lab seals, field documents and calibration first arrival while keymaps stay local',()=>{
  const {file,vault:source}=full();
  assert.equal(file.count,22);
  assert.equal(file.skipped,0);
  const {records,selected}=unpack(file.raw);
  assert.equal(selected,'manual1');
  assert.equal(new Set(records.map(r=>r.slot)).size,22);
  assert.ok(records.every(r=>!['resume','settings'].includes(r.slot)));
  assert.equal(records.filter(r=>r.kind==='lab').length,7);
  assert.equal(records.filter(r=>r.slot.startsWith('entry.')).length,8);
  assert.throws(()=>Storage.decode(file.raw),'a portfolio is not a single FP1 save');
  const {lib,p,disk,vault}=site();
  lib.settings.volume=.87;lib.saveSettings();
  const before=[...disk.data];
  const plan=p.preview(file.raw);
  assert.deepEqual([plan.count,plan.available,plan.occupied],[22,22,0]);
  assert.deepEqual([...disk.data],before,'preview wrote to storage');
  assert.equal(lib.latest(),null);
  assert.deepEqual(plan.apply(),report(22));
  assert.deepEqual(plan.apply(),report(0,22));
  assert.deepEqual(vault.read('settings').current.raw,before[0][1]);
  assert.deepEqual(lib.profile.projects,{},'the archived profile does not replace a live host object');
  lib.refreshProfile();
  const cold=site(disk);
  assert.equal(cold.lib.latest().slot,'manual1');
  assert.equal(cold.lib.latest().payload.campaign,'field');
  assert.equal(cold.lib.read('manual1').previous,null);
  assert.equal(cold.lib.settings.volume,.87);
  assert.equal(cold.lib.settings.bindings.light,game.Profile.defaults.light);
  assert.equal(cold.lib.begin('field','r7').ending,null);
  assert.equal(view(cold.lib.begin('field','r7')).done,false);
  assert.equal(cold.lib.resume(cold.lib.read('auto.field').current).ending.id,'witness');
  assert.equal(cold.lib.resume(cold.lib.read('auto.calibration').current).ending.id,'verified');
  const second=cold.lib.begin('calibration','rule');
  assert.deepEqual(second.world.docs,['receipt']);
  assert.deepEqual(second.world.seen,[]);
  assert.equal(cold.lib.resume(cold.lib.read('manual2').current).world.fuse,'held');
  assert.deepEqual(cold.lib.profile,lib.profile);
  assert.ok(lib.profile.projects.field.documents.some(d=>d.id==='relay-slip'));
  assert.ok(lib.profile.projects.field.documents.some(d=>d.id==='needle-stub'));
  assert.deepEqual(lib.profile.projects.calibration.documents.map(d=>d.id).sort(),['memo','proof','receipt']);
  assert.deepEqual(lib.profile.projects.field.endings,['witness']);
  assert.deepEqual(lib.profile.projects.calibration.endings,['verified']);
  assert.ok(cold.bench.list().every(x=>x.passed));
  for(const id of Object.keys(recipes)){
    const name='lab.'+id;
    const old=source.read(name).current.payload;
    assert.deepEqual(cold.vault.read(name).current.payload,old);
    assert.equal(cold.bench.open(id).view().hints.length,1);
  }
  assert.equal(cold.bench.open('L09').view().done,false);
  assert.equal(cold.bench.open('L06').view().plot.last,null);
  assert.equal(cold.p.exportFile().raw,file.raw,'normalized payloads change after round trip');
  assert.deepEqual(cold.p.preview(file.raw).apply(),report(0,22));
});

test('only missing equipment and progress migrate alongside an existing profile and a damaged entry',()=>{
  const {lib,p,disk,vault,bench}=site();
  const local=lib.begin('field');
  sync(lib,local);
  assert.ok(bench.open('L06').use('hint').ok);
  disk.setItem(key('entry.field.r2',1),'partial');
  const profile=vault.read('profile').current.raw,lab=vault.read('lab.L06').current.raw;
  const plan=p.preview(full().file.raw);
  assert.deepEqual([plan.occupied,plan.available],[3,19]);
  // A damaged second generation is still a record, even if only the other
  // page can see how it was produced. Do not fill the first generation.
  disk.setItem(key('lab.L08',1),'external');
  assert.deepEqual(plan.apply(),report(18,4));
  const cold=site(disk);
  assert.equal(cold.vault.read('profile').current.raw,profile);
  assert.deepEqual(cold.lib.profile.projects.field.endings,[]);
  assert.equal(cold.vault.read('lab.L06').current.raw,lab);
  assert.equal(cold.bench.open('L06').view().passed,false);
  assert.equal(cold.bench.open('L09').view().passed,true);
  assert.equal(disk.getItem(key('lab.L08',0)),null);
  assert.equal(disk.getItem(key('lab.L08',1)),'external');
  assert.equal(disk.getItem(key('entry.field.r2',0)),null);
  assert.equal(disk.getItem(key('entry.field.r2',1)),'partial');
  assert.equal(cold.lib.chapterAvailable('field','r1'),true);
  assert.equal(cold.lib.chapterAvailable('field','r2'),false);
});

test('no data or settings alone do not produce a portfolio, and an unreadable generation never becomes a transfer',()=>{
  const {lib,p,disk,vault}=site();
  assert.deepEqual(p.exportFile(),{raw:'',count:0,skipped:0});
  lib.saveSettings();
  assert.equal(p.exportFile().count,0);
  disk.setItem(key('manual1',1),'');
  disk.setItem(key('manual2'),'not a valid save');
  vault.write('auto.field',lib.begin('calibration').snapshot());
  vault.write('lab.L09',{id:'L09',schema:1,state:['undo'],seal:null,hints:0});
  assert.deepEqual(p.exportFile(),{raw:'',count:0,skipped:4});
  const good=lib.begin('calibration');
  lib.save(good,'manual3');
  good.toggleLight();lib.save(good,'manual3');
  disk.setItem(key('manual3',1),'truncated');
  const f=p.exportFile(),{records}=unpack(f.raw);
  assert.deepEqual([f.count,f.skipped],[1,4]);
  assert.equal(records[0].slot,'manual3');
  assert.equal(records[0].payload.flashlight,false);
});

test('all entries are preflighted including bad data targeting an occupied slot',()=>{
  const {lib,p,disk}=site(),s=lib.begin('field');
  const a=doc('manual1',s.snapshot()),b=doc('manual2',s.snapshot());
  lib.save(s,'manual2');
  const before=[...disk.data];
  const cases=[
    null,{},'', 'not JSON',' '.repeat(Portfolio.maxSize+1),lib.read('manual2').current.raw,
    pack([]),pack([a,a]),pack([a], 'manual2'),pack([a], 'profile'),
    pack(Array(25).fill(a)),
    pack([a,{...b,extra:true}]),pack([a,{...b,kind:'entry'}]),
    pack([a,{...b,slot:'manual5'}]),pack([a,{...b,slot:'settings'}]),pack([a,{...b,slot:'resume'}]),
    pack([a,{...b,slot:'entry.field.r0'}]),pack([a,{...b,slot:'auto.calibration'}]),
    pack([a,{...b,payload:{...b.payload,campaign:'unknown'}}]),
    pack([a,{...b,payload:{...b.payload,sceneId:'r2'}}]),
    pack([a,{...b,payload:{...b.payload,player:null}}]),
    pack([a,{...b,payload:{...b.payload,player:{...b.payload.player,p:{x:0,y:1}}}}]),
    pack([a,{...b,payload:{...b.payload,title:'Y'.repeat(65537)}}]),
    pack([a,doc('profile',{awards:[],projects:[]},'profile')]),
    pack([a,doc('profile',{awards:[],projects:{missing:{}}},'profile')]),
    pack([a,doc('lab.L09',{id:'L09',schema:1,hints:0,seal:null,state:['undo']},'lab')]),
    pack([a,doc('lab.L08',{id:'L08',schema:1,hints:0,seal:['check'],state:[]},'lab')]),
    pack([a,doc('lab.L01',{id:'L08',schema:1,hints:0,seal:null,state:[]},'lab')]),
    pack([a,doc('lab.L06',{id:'L06',schema:1,hints:0,seal:null,state:['hint']},'lab')]),
    pack([a,doc('lab.L11',{id:'L11',schema:1,hints:4,seal:null,state:[]},'lab')]),
    pack([a,doc('lab.L12',{id:'L12',schema:1,hints:0,seal:null,state:[]},'lab')]),
    pack([a]).replace('FPP1','FPP2'),pack([a]).replace('manual1','manual2'),
    JSON.stringify({...JSON.parse(pack([a])),extra:true})
  ];
  for(const [i,raw] of cases.entries()){
    assert.throws(()=>p.preview(raw),'invalid input '+i);
    assert.deepEqual([...disk.data],before);
    assert.equal(lib.read('manual1').current,null);
  }
});

test('wrong first-visit indices, completed chapters and a moved starting pose cannot masquerade as a chapter launch',()=>{
  const {records}=unpack(full().file.raw);
  const get=name=>records.find(r=>r.slot===name);
  const {lib,p,disk}=site(),start=get('entry.field.r2');
  const moved=lib.resume(start);
  moved.advance(.14,{forward:1});
  assert.ok(moved.canRestore(moved.snapshot()));
  const sampled=lib.resume(get('entry.calibration.rule'));
  go(sampled,'A');sampled.interact();
  assert.ok(sampled.world.seen.length>0);
  const cases=[
    {...start,slot:'entry.field.r1'},
    {...start,slot:'entry.calibration.rule'},
    {...start,payload:moved.snapshot()},
    {...get('manual3'),slot:'entry.field.r7'},
    {...get('auto.field'),slot:'entry.field.r7'},
    {...get('auto.calibration'),slot:'entry.calibration.rule'},
    doc('entry.calibration.rule',sampled.snapshot())
  ];
  for(const r of cases)assert.throws(()=>p.preview(pack([r])));
  assert.equal(disk.data.size,0);
});

test('profile filtering keeps real records and drops unrecognized achievements and device preferences',()=>{
  const {lib,p,vault}=site();
  const profile={projects:{field:{chapters:['r0','r0','r8'],endings:['witness','unknown'],documents:[
    null,{title:'missing id',text:'a'},
    {id:'needle-stub',title:'A'.repeat(151),text:'b'.repeat(12001),verified:true,extra:'not copied'}
  ]}},awards:['survey','survey','missing'],bindings:{light:'KeyY'}};
  const plan=p.preview(pack([doc('profile',profile,'profile')]));
  assert.deepEqual(plan.apply(),report(1));
  lib.refreshProfile();
  const value=vault.read('profile').current.payload;
  assert.deepEqual(Object.keys(value).sort(),['awards','projects']);
  assert.deepEqual(value.awards,['survey']);
  assert.deepEqual(value.projects.field.chapters,['r0']);
  assert.deepEqual(value.projects.field.endings,['witness']);
  assert.deepEqual(value.projects.field.documents,[{id:'needle-stub',title:'A'.repeat(150),text:'b'.repeat(12000),verified:true}]);
  assert.equal(vault.read('settings').current,null);
});

test('both damaged and valid pre-existing slots are protected even if removed before confirmation',()=>{
  const {p,lib,disk,vault}=site();
  const incoming=slots(lib.begin('field'),4),exercise=lib.begin('calibration');
  lib.save(exercise,'manual1');
  disk.setItem(key('manual2',1),'');
  disk.setItem(key('manual3',0),'truncated');
  const oldMark=vault.read('resume').current.raw;
  const plan=p.preview(pack(incoming,'manual1'));
  assert.deepEqual([plan.available,plan.occupied],[1,3]);
  assert.ok(vault.remove('manual3'));
  assert.deepEqual(plan.apply(),report(1,3));
  assert.ok(vault.empty('manual3'));
  assert.equal(disk.getItem(key('manual2',1)),'');
  assert.equal(lib.latest().payload.campaign,'calibration');
  assert.equal(vault.read('resume').current.raw,oldMark);
  assert.equal(lib.read('manual4').current.payload.campaign,'field');
  assert.ok(vault.remove('manual4'));
  assert.deepEqual(plan.apply(),report(0,4));
  assert.ok(vault.empty('manual4'));
});

test('foreign data written during preview or immediately before the vault write always stays in place',()=>{
  const {p,lib,disk,runtime,vault}=site(),incoming=slots(lib.begin('field'),4);
  const wrapper={...vault,write(slot,payload,options){
    if(slot==='manual3')disk.setItem(key('manual3',1),'foreign damaged generation');
    return vault.write(slot,payload,options);
  }};
  const target=Portfolio.create({...runtime,library:{...lib,vault:wrapper}});
  const plan=target.preview(pack(incoming,'manual1'));
  assert.equal(plan.available,4);
  const foreign=site(disk).lib;
  const other=foreign.save(foreign.begin('calibration'),'manual1');
  disk.setItem(key('manual2'),'partial');
  assert.deepEqual(plan.apply(),report(1,3));
  assert.equal(lib.latest().raw,other.raw);
  assert.equal(disk.getItem(key('manual2')),'partial');
  assert.equal(disk.getItem(key('manual3',1)),'foreign damaged generation');
  assert.equal(vault.read('manual4').current.payload.campaign,'field');
  assert.equal(p.preview(pack(incoming)).available,0);
});

test('unreadable storage is not empty, a missing backend is page-only, and mixed failures have separate totals',()=>{
  const a=site(),raw=pack(slots(a.lib.begin('field'),3),'manual1');
  const plan=a.p.preview(raw);
  a.disk.getItem=()=>{throw Error('unavailable');};
  assert.deepEqual(plan.apply(),report(0,3));
  assert.equal(a.p.preview(raw).occupied,3);
  assert.equal(a.vault.write('manual1',a.lib.begin('field').snapshot(),{onlyEmpty:true}).conflict,true);
  assert.equal(a.disk.data.size,0);
  const b=site(null);
  assert.deepEqual(b.p.preview(raw).apply(),report(0,0,3));
  assert.equal(b.lib.latest().slot,'manual1');
  assert.equal(b.p.preview(raw).occupied,3);
  assert.equal(b.p.exportFile().count,3);
  const c=site(),write=c.disk.setItem;
  c.disk.setItem=(key,value)=>{
    if(key.includes('.manual1.'))throw Object.assign(Error(),{name:'QuotaExceededError'});
    write(key,value);
  };
  const wrapped={...c.vault,write(slot,payload,opt){
    if(slot==='manual2')throw Error('a rejected custom host write');
    return c.vault.write(slot,payload,opt);
  }};
  const p=Portfolio.create({...c.runtime,library:{...c.lib,vault:wrapped}});
  assert.deepEqual(p.preview(raw).apply(),report(1,0,1,1));
  assert.equal(c.vault.read('manual1').current.persistent,false);
  assert.equal(c.lib.latest().slot,'manual1');
  assert.equal(site(c.disk).lib.latest().slot,'manual3');
});

test('a local save with no bookmark keeps its position in Continue, and a damaged bookmark stays untouched',()=>{
  for(const broken of [false,true]){
    const {lib,p,disk,vault}=site(),s=lib.begin('calibration');
    const original=vault.write('manual2',s.snapshot());
    if(broken)disk.setItem(key('resume',1),'incomplete');
    const data=pack([doc('manual1',lib.begin('field').snapshot())],'manual1');
    assert.deepEqual(p.preview(data).apply(),report(1));
    if(broken)assert.equal(disk.getItem(key('resume',1)),'incomplete');
    else assert.equal(lib.latest().raw,original.raw);
  }
});

test('the independent outside practice can migrate without a world or lab module',()=>{
  const solo=site(memory(),{world:null,geometry:null,renderer:null});
  const s=solo.lib.begin('calibration');
  solo.lib.save(s);
  const file=solo.p.exportFile();
  assert.equal(file.count,1);
  const dest=site(memory(),{world:null,geometry:null,renderer:null});
  assert.deepEqual(dest.p.preview(file.raw).apply(),report(1));
  assert.equal(dest.lib.resume(dest.lib.latest()).scene.id,'relay');
  assert.throws(()=>dest.p.preview(full().file.raw));
});
