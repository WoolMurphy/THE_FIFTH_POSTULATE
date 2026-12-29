// One user path in a constrained browser, then a clean reload. Failures
// are injected only at Web API boundaries, before game code runs.
'use strict';
const {withPage}=require('./browser.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const game=require('../game.cjs');
const root=path.resolve(__dirname,'..'),entry='play.html';
function unavailable(){
  Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Storage denied','SecurityError');}});
  for(const name of ['AudioContext','webkitAudioContext'])
    Object.defineProperty(window,name,{value:undefined});
  Element.prototype.requestPointerLock=()=>Promise.reject(new DOMException('Unavailable in test','NotAllowedError'));
  const fetchContext=HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext=function(type,...args){
    if(type==='webgl2')return null;
    return fetchContext.call(this,type,...args);
  };
}
async function run({send,js,status,wait,delay,action,key,downloadPath,log,version,image}){
  const report={version,entry,sha256:createHash('sha256').update(fs.readFileSync(path.join(root,entry))).digest('hex'),errors:log};
  const mode=m=>wait('FP.game.running.diagnostics().mode==='+JSON.stringify(m));
  const state=()=>js('FP.game.running.snapshot()');
  async function reload(){
    const origin=await js('performance.timeOrigin');
    await send('Page.reload');
    await wait('performance.timeOrigin!=='+origin+'&&!!globalThis.FP?.game?.running',12000);
    await mode('title');
  }
  const {identifier}=await send('Page.addScriptToEvaluateOnNewDocument',{source:'('+unavailable.toString()+')()'});
  await reload();
  await action('new');await action('enter');await mode('play');
  await wait('FP.game.running.snapshot().elapsed>.2');
  const disabled=await status();
  assert.equal(disabled.storage,false);
  assert.equal(disabled.locked,false);
  assert.equal(disabled.source.view,'canvas');
  assert.equal(disabled.audio.state,'idle');
  assert.match(await js('document.getElementById("saved").textContent'),/临时记录/);
  const drag=async(dx,dy)=>{
    const pos={x:370,y:220};
    const event=(type,props={})=>send('Input.dispatchMouseEvent',{...pos,type,...props});
    await event('mouseMoved');
    await event('mousePressed',{button:'left',buttons:1,clickCount:1});
    pos.x+=dx;pos.y+=dy;
    await event('mouseMoved',{button:'left',buttons:1});
    await event('mouseReleased',{button:'left',buttons:0,clickCount:1});
  };
  const yaw=(await state()).player.yaw;
  await drag(75,18);
  const moved=(await state()).player;
  assert.ok(Math.abs(moved.yaw-yaw)>.1);
  await drag(-75,-18);
  await key('KeyH');await mode('dialog');await action('close');await mode('play');await key('KeyF');await key('KeyG');await action('guide-front');
  await wait('FP.game.running.diagnostics().movingTo===null',25000);
  assert.equal((await status()).focused,'front');
  await key('KeyE');await action('choose-inc');await key('Escape');await mode('play');
  await key('KeyM');await key('KeyC');await key('KeyK');
  const actual=await state();
  assert.deepEqual(actual.world.actions,[['h'],['u','front','inc']]);
  assert.equal(actual.pins.length,1);
  assert.equal(actual.flashlight,true);
  assert.match(await js('document.querySelector("#saved").textContent'),/临时记录/);
  if(process.argv.includes('--pictures'))await image('constrained');
  await key('Escape');await action('saves');await action('export-now');
  let filename;
  for(let i=0;i<140&&!filename;i++){
    filename=fs.readdirSync(downloadPath).find(n=>/^FP-field-\d+\.json$/.test(n));
    if(!filename)await delay(50);
  }
  assert.ok(filename,'A manual export must work in temporary mode');
  const file=path.join(downloadPath,filename);
  const raw=fs.readFileSync(file,'utf8');
  const saved=game.Storage.decode(raw).payload;
  assert.deepEqual(saved.world,actual.world);assert.deepEqual(saved.pins,actual.pins);
  report.limited={storage:disabled.storage,view:disabled.source.view,audio:disabled.audio.state,
    locked:disabled.locked,dragDelta:moved.yaw-yaw,manualBytes:Buffer.byteLength(raw)};
  await send('Page.removeScriptToEvaluateOnNewDocument',{identifier});
  await reload();
  assert.equal(await js('!!document.querySelector("[data-action=continue]")'),false);
  await action('saves');
  const doc=await send('DOM.getDocument');
  const {nodeId}=await send('DOM.querySelector',{nodeId:doc.root.nodeId,selector:'input[type=file]'});
  assert.ok(nodeId);await send('DOM.setFileInputFiles',{files:[file],nodeId});
  await wait('!!document.querySelector("[data-action=confirm]")');
  await action('confirm');await mode('play');await delay(180);
  const resumed=await status(),matched=await state();
  assert.equal(resumed.storage,true);
  assert.equal(resumed.source.view,'FP.renderer');
  for(const field of ['world','pins','player','flashlight'])assert.deepEqual(matched[field],saved[field],field);
  report.normal={storage:resumed.storage,view:resumed.source.view,audio:resumed.audio.state,
    locked:resumed.locked,fields:['world','pins','player','flashlight']};
  // Only report a genuine lock if the browser actually grants one. A
  // synthetic exit event alone is not a real Pointer Lock test.
  if(resumed.locked){
    const yaw=matched.player.yaw;
    const pointer=await js('document.pointerLockElement===document.getElementById("viewport")');
    assert.equal(pointer,true);
    await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:440,y:244});
    await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:460,y:260});
    report.normal.capturedDelta=(await state()).player.yaw-yaw;
    await js('document.exitPointerLock()');
    await wait('document.querySelector(".surface")?.dataset.screen==="pause"');
    assert.equal((await status()).locked,false);
    report.normal.pauseOnExit=true;
  }
  await reload();
  await action('continue');await mode('play');
  const cold=await state();
  assert.deepEqual(cold.pins,saved.pins);assert.deepEqual(cold.world,saved.world);
  assert.equal(cold.flashlight,saved.flashlight);
  assert.deepEqual(log,[]);
  report.reloaded=true;
  fs.mkdirSync(path.join(root,'review'),{recursive:true});
  fs.writeFileSync(path.join(root,'review','recovery.json'),JSON.stringify(report,null,2)+'\n');
  console.log('Temporary save, export, recovery and subsequent cold continue',report);
}
if(require.main===module)withPage(run,{entry,file:true,width:960,height:540,downloads:true})
  .catch(e=>{console.error(e);process.exitCode=1;});
