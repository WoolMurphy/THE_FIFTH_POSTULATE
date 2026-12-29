// Browser-only. The first phase exercises a real WebGL context loss inside
// the active application. The second phase collects comparable post-GC
// samples at the title. No devtools handles to DOM objects are kept alive.
'use strict';
const {withPage}=require('./browser.cjs');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const assert=require('node:assert/strict');
const args=new Set(process.argv.slice(2));
const root=path.resolve(__dirname,'..');
const entry='play.html';
const sha256=crypto.createHash('sha256').update(fs.readFileSync(path.join(root,entry))).digest('hex');
const rounds=Number([...args].find(a=>a.startsWith('--rounds='))?.slice(9)||10);
assert.ok(Number.isSafeInteger(rounds)&&rounds>=4&&rounds<=32);
async function run({send,js,status,wait,delay,action,click,key,resize,log,version,image}){
  const report={version,entry,sha256,rounds,errors:log,samples:[]};
  const play=()=>wait('FP.game.running.diagnostics().mode==="play"');
  const screen=id=>wait('document.querySelector(".surface")?.dataset.screen==='+JSON.stringify(id));
  const state=()=>js('FP.game.running.snapshot()');
  const grab=async name=>{if(args.has('--pictures')){await delay(120);await image(name);}};
  const title=async()=>{
    await key('Escape');await screen('pause');await action('home');
    await wait('FP.game.running.diagnostics().mode==="title"');
    assert.equal((await status()).source.view,null);
    assert.equal(await state(),null);
    assert.ok(await js('!document.querySelector("#viewport canvas")'));
  };
  const begin=async()=>{
    await action('continue');await play();
    await wait('FP.game.running.diagnostics().stats.frames>=3');
    const view=await status();
    assert.equal(view.source.view,'FP.renderer',view.viewReason);
    assert.equal(view.scene,'r0');assert.equal(view.focused,'front');
    assert.equal(await js('document.querySelectorAll("#viewport canvas").length'),1);
    return view;
  };
  await action('settings');await action('settings-controls');await click('[data-setting=dragLook]');
  await action('done');await action('new');await action('enter');await play();
  await key('KeyG');await action('guide-front');
  await wait('FP.game.running.diagnostics().movingTo===null',14000);
  assert.equal((await status()).focused,'front');
  await key('KeyE');await action('choose-inc');await key('Escape');await play();
  await key('KeyF');await key('KeyM');await key('KeyC');
  await wait('FP.game.running.snapshot().pins.length===1');
  const before=await state();
  assert.equal(before.world.actions.length,1);
  assert.equal((await status()).source.view,'FP.renderer');
  await grab('before-loss');
  const result=await js('(()=>{const canvas=document.querySelector("#viewport canvas");'+
    'const gl=canvas.getContext("webgl2");const ext=gl.getExtension("WEBGL_lose_context");'+
    'if(!ext)return false;ext.loseContext();return true;})()');
  assert.equal(result,true,'The test browser needs WEBGL_lose_context');
  await wait('FP.game.running.diagnostics().source.view==="canvas"',9000);
  const after=await state();
  assert.deepEqual(after.world,before.world);
  assert.deepEqual(after.player,before.player);
  assert.deepEqual(after.pins,before.pins);
  assert.equal(after.flashlight,before.flashlight);
  const during=await status();
  assert.equal(during.mode,'play');assert.match(during.viewReason,/上下文/);
  assert.equal(during.focused,'front');
  await grab('after-loss');
  await key('KeyE');await action('choose-inc');await key('Escape');await key('KeyM');
  const completed=await state();
  assert.equal(completed.world.actions.length,2);
  assert.equal(completed.pins.length,2);
  report.loss={reason:during.viewReason,scene:during.scene,focus:during.focused,after:during.source.view,
    beforeActions:before.world.actions.length,afterActions:completed.world.actions.length,
    preserved:['world','player','pins','flashlight']};
  await title();
  await begin();
  assert.deepEqual((await state()).world,completed.world);
  assert.deepEqual((await state()).pins,completed.pins);
  report.loss.afterTitle=(await status()).source.view;
  await title();
  async function sample(round) {
    await delay(100);
    await send('HeapProfiler.collectGarbage');
    await delay(65);
    const heap=await send('Runtime.getHeapUsage');
    const dom=await send('Memory.getDOMCounters');
    const visible=await js('({all:document.querySelectorAll("*").length,hud:document.querySelectorAll("#hud *").length,title:document.querySelectorAll("#title *").length,canvas:document.querySelectorAll("canvas").length,slots:localStorage.length})');
    const snap={round,heap,dom,visible};
    report.samples.push(snap);
    console.log('Returned',round,'heap MiB',(heap.usedSize/1048576).toFixed(2),'nodes',dom.nodes,
      'listeners',dom.jsEventListeners,'visible',visible.all);
    return snap;
  }
  await sample(0);
  for(let i=1;i<=rounds;i++){
    await begin();
    await key('Tab');await wait('FP.game.running.diagnostics().mode==="instrument"');
    await key('Digit'+(i%3+1));
    if(i%2===0)await resize(640,360,1.25);
    await key('Escape');await play();await key('KeyJ');await screen('archives');
    await key('Escape');await play();
    if(i%2===0)await resize(960,540);
    await title();
    if(i<=2||i%2===0||i===rounds)await sample(i);
    assert.deepEqual(log,[]);
  }
  const warm=report.samples[2],end=report.samples.at(-1);
  report.changes={sinceRound:warm.round,usedBytes:end.heap.usedSize-warm.heap.usedSize,
    backingStorage:end.heap.backingStorageSize-warm.heap.backingStorageSize,
    listeners:end.dom.jsEventListeners-warm.dom.jsEventListeners,nodes:end.dom.nodes-warm.dom.nodes};
  // The scene's keyboard tips are progressively removed, even while the
  // viewport host remains in the document. Compare the persistent UI and
  // account for the variable tips separately from title content.
  for(const field of ['canvas','slots','title'])assert.equal(end.visible[field],warm.visible[field],field);
  assert.equal(end.visible.all-end.visible.hud,warm.visible.all-warm.visible.hud);
  assert.ok(end.visible.hud<=warm.visible.hud,'Unexpected retained HUD controls');
  assert.equal(end.dom.documents,warm.dom.documents);
  // Detect gross retention while reporting exact differences. The thresholds
  // allow normal engine code-cache and DevTools accounting noise.
  assert.ok(report.changes.usedBytes<4*1024*1024,'Over 4 MiB of additional JS retained');
  assert.ok(report.changes.nodes<100,'DOM trees accumulating');
  assert.ok(report.changes.listeners<30,'Unexpected listener growth');
  assert.deepEqual(log,[]);
  report.passed=true;
  const dir=path.resolve(root,'review');fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(dir,'lifecycle.json'),JSON.stringify(report,null,2)+'\n');
  console.log('Passed active context loss, continuing interaction and repeated return',report.changes);
}
if(require.main===module)withPage(run,{file:true,entry,width:960,height:540})
  .catch(e=>{console.error(e);process.exitCode=1;});
