// One-way migration across two independently disposable browser profiles.
// The first starts with real public FP1 records. The second sees only the
// file the first browser downloaded. No access to a default user profile.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const {withPage}=require('./browser.cjs');
const {walk,execute}=require('../tests/journey.cjs');
const routes=require('../tests/lab-routes.cjs');
const root=path.resolve(__dirname,'..');
const entry=process.argv.includes('--source')?'index.html':'play.html';
const pictures=process.argv.includes('--pictures');
const record={entry,sha256:createHash('sha256').update(fs.readFileSync(path.join(root,entry))).digest('hex')};
const {s,saves}=walk({notes:true,collect:[0,1,2,3,4,5,6,7]});
execute(s,[['desk','attach'],['desk','plan-witness','confirm']]);
assert.equal(s.ending.id,'witness');
// Deliberately use a non-default binding and brightness at the source.
// Preferences should not be overwritten at the destination.
function seed(data,prior,routes) {
  const G=FP.game,r=G.createRuntime(),l=r.library;
  const s=l.begin('field');
  s.restore(data);
  for(const ev of s.drain())l.record(s,ev);
  const early=l.begin('field');early.restore(prior);
  l.save(early,'manual2');
  const outside=l.begin('calibration');
  for(const ev of outside.drain())l.record(outside,ev);
  l.save(outside,'manual1');
  for(const [id,op] of [['note'],['fuse'],['box','fit'],['lift'],['A'],['B'],['C'],['dispatch','BC']]){
    const task=G.Guide.follow(outside,id);
    for(let k=0;task&&!task.done&&k<1800;k++)task.update(1/30);
    if(!task?.ok)throw Error('Calibration approach '+id);
    outside.interact();
    if(op)outside.choose(op);
    outside.closePanel();
    for(const ev of outside.drain())l.record(outside,ev);
    if(id==='lift')l.save(outside,'manual3');
  }
  if(outside.ending?.id!=='verified')throw Error('Calibration not certified');
  l.save(outside,'manual4');
  l.save(outside);
  l.save(s);
  l.settings.brightness=1.55;
  l.settings.bindings=G.Profile.remap(l.settings.bindings,'light','KeyY');
  l.saveSettings();
  for(const [id,ops] of Object.entries(routes)){
    const machine=r.bench.open(id);
    for(const op of [...ops,'check'])if(!machine.use(op).ok)throw Error('Invalid bench step '+id+'/'+op);
  }
  return {docs:l.profile.projects.field.documents.length,certified:r.bench.list().filter(v=>v.passed).length};
}
async function exportPage(p){
  const {action,js,send,wait,delay,downloadPath,version,log}=p;
  record.version=version;
  record.seed=await js('('+seed.toString()+')('+[s.snapshot(),saves[4],routes].map(v=>JSON.stringify(v)).join(',')+')');
  assert.equal(record.seed.certified,7);
  await send('Page.reload');await wait('!!document.querySelector("[data-action=continue]")');
  await action('saves');await action('portfolio');await action('export-portfolio');
  let file;
  for(let n=0;n<100&&!file;n++){
    file=fs.readdirSync(downloadPath).find(f=>/^FP-portfolio-\d+\.json$/.test(f));
    if(!file)await delay(50);
  }
  assert.ok(file,'Download missing: '+await js('document.querySelector(".surface").innerText'));
  const raw=fs.readFileSync(path.join(downloadPath,file),'utf8');
  record.bytes=Buffer.byteLength(raw);
  assert.deepEqual(log,[]);
  return raw;
}
async function importPage(p,raw) {
  const {action,js,send,wait,delay,downloadPath,log,image}=p;
  const surface=()=>js('document.querySelector(".surface")?.innerText||""');
  const awaitScreen=id=>wait('document.querySelector(".surface")?.dataset.screen==='+JSON.stringify(id));
  async function select(name,text){
    const file=path.join(downloadPath,name+'.json');
    fs.writeFileSync(file,text);
    const {root}=await send('DOM.getDocument');
    const {nodeId}=await send('DOM.querySelector',{nodeId:root.nodeId,selector:'input[type=file]'});
    assert.ok(nodeId);
    await send('DOM.setFileInputFiles',{files:[file],nodeId});
  }
  assert.equal(await js('!!document.querySelector("[data-action=continue]")'),false);
  await action('saves');await action('portfolio');
  await select('cut',raw.slice(0,-100));
  await wait('document.querySelector(".surface-body")?.innerText.includes("未迁入")');
  await select('first',raw);await awaitScreen('confirm');
  record.preview=await surface();
  assert.match(record.preview,/可迁入 22 份/);
  assert.equal(await js('document.activeElement.dataset.action'),'cancel');
  await action('cancel');await awaitScreen('portfolio');
  assert.equal(await js('!!FP.game.createRuntime().library.latest()'),false);
  await select('second',raw);await awaitScreen('confirm');
  if(pictures){await delay(80);await image('portfolio-preview');}
  await action('confirm');await awaitScreen('portfolio');
  record.committed=await surface();
  assert.match(record.committed,/已保存 \d+ 份/);
  assert.match(record.committed,/失败 0 份/);
  assert.match(record.committed,/仅本页 0 份/);
  const old=await js('FP.game.Storage.create().read("auto.field").current.raw');
  await select('duplicate',raw);
  await wait('document.querySelector(".surface-body")?.innerText.includes("没有可填")');
  assert.equal(await js('FP.game.Storage.create().read("auto.field").current.raw'),old);
  await action('close');await awaitScreen('saves');
  assert.equal(await js('!!document.querySelector("[data-action=load-manual2]")'),true);
  await action('back');
  await wait('!!document.querySelector("[data-action=lab]:enabled")');
  await send('Page.reload');await wait('!!document.querySelector("[data-action=continue]")');
  record.cold=await js('(()=>{const r=FP.game.createRuntime(),l=r.library;return {docs:l.profile.projects.field.documents.length,certified:r.bench.list().filter(v=>v.passed).length,chapters:l.profile.projects.field.chapters.length,ending:l.resume(l.latest()).ending?.id,trial:l.read("auto.calibration").current?.payload.sceneId,prior:l.read("manual2").current?.payload.sceneId,brightness:l.settings.brightness,light:l.settings.bindings.light};})()');
  assert.deepEqual(record.cold,{...record.seed,chapters:8,ending:'witness',trial:'rule',prior:'r4',brightness:1,light:'KeyF'});
  const trial=await js('FP.game.createRuntime().library.begin("calibration","rule").snapshot()');
  assert.deepEqual(trial.world.docs,['receipt']);
  assert.equal(trial.world.ended,false);
  await action('continue');await awaitScreen('ending');
  await action('workshop');await awaitScreen('lab-menu');
  assert.equal(await js('Array.from(document.querySelectorAll(".line-action")).filter(n=>n.innerText.includes("已验收")).length'),7);
  assert.deepEqual(log,[]);
}
async function main(){
  const raw=await withPage(exportPage,{file:true,entry,downloads:true});
  await withPage(p=>importPage(p,raw),{file:false,entry,downloads:true});
  record.passed=true;
  const folder=path.join(root,'review');fs.mkdirSync(folder,{recursive:true});
  fs.writeFileSync(path.join(folder,'portfolio.json'),JSON.stringify(record,null,2)+'\n');
  console.log('FPP1',record.version,record.bytes,record.cold);
}
main().catch(error=>{console.error(error);process.exitCode=1;});
