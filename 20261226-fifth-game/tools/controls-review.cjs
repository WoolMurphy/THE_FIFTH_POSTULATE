// Keyboard, mouse, visibility and user-selected file round trip in a fresh
// browser profile. All downloads and fixtures stay inside that profile.
'use strict';
const {withPage}=require('./browser.cjs');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const {game}=require('../tests/harness.cjs');
const args=new Set(process.argv.slice(2));
const native=!args.has('--software'),entry=args.has('--source')?'index.html':'play.html';
const report={entry,file:!args.has('--http'),native,checks:[]};
const record=label=>{report.checks.push(label);console.log(label);};
const similar=(a,b,tol)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b);
async function run(p){
  const {wait,action,click,key,js,image,status,resize,log,send,delay,downloadPath}=p;
  const mode=m=>wait('FP.game.running.diagnostics().mode==='+JSON.stringify(m));
  const surface=id=>wait('document.querySelector(".surface")?.dataset.screen==='+JSON.stringify(id));
  const state=()=>js('FP.game.running.snapshot()');
  const pose=()=>js('FP.game.running.snapshot().player');
  const text=()=>js('document.querySelector(".surface-body")?.innerText');
  const setting=id=>'[data-setting="'+id+'"]';
  const keyboard=async(id,k)=>{
    const sel=JSON.stringify(setting(id));
    await js('document.querySelector('+sel+').focus()');
    await key(k);
    return js('document.querySelector('+sel+').value');
  };
  const down=async(code,on=true)=>{
    const shift=code==='ShiftLeft',name=code.slice(-1);
    await send('Input.dispatchKeyEvent',{type:on?'keyDown':'keyUp',code,key:shift?'Shift':name.toLowerCase(),
      windowsVirtualKeyCode:shift?16:name.charCodeAt(0)});
  };
  const mouse=async(dx,dy,button='left')=>{
    const p={x:566,y:340};
    const emit=(type,more)=>send('Input.dispatchMouseEvent',{...p,type,...more});
    await emit('mouseMoved',{});
    await emit('mousePressed',{button,buttons:button==='left'?1:2,clickCount:1});
    p.x+=dx;p.y+=dy;
    if(dx||dy)await emit('mouseMoved',{button,buttons:button==='left'?1:2});
    await emit('mouseReleased',{button,buttons:0,clickCount:1});
  };
  const until=async(t)=>wait('FP.game.running.snapshot().elapsed>='+t);
  const advance=async(seconds)=>{
    const t=(await state()).elapsed;
    await down('KeyW');await until(t+seconds);
    const player=await pose();
    await down('KeyW',false);
    return Math.hypot(player.vx,player.vy);
  };
  const loadFile=async f=>{
    assert.equal(path.dirname(f),downloadPath);
    const {root}=await send('DOM.getDocument');
    const {nodeId}=await send('DOM.querySelector',{nodeId:root.nodeId,selector:'input[type=file]'});
    assert.ok(nodeId);
    await send('DOM.setFileInputFiles',{files:[f],nodeId});
  };
  report.version=p.version;
  if(entry==='play.html')report.sha256=crypto.createHash('sha256').update(fs.readFileSync(path.resolve(__dirname,'..',entry))).digest('hex');
  await action('settings');
  assert.equal(await keyboard('fov','End'),'94');
  assert.equal(await keyboard('fov','ArrowLeft'),'93');
  assert.equal(await keyboard('quality','End'),'high');
  await click(setting('showFPS'));
  await action('settings-controls');
  await click(setting('dragLook'));
  await action('settings-access');
  await click(setting('reducedMotion'));
  await action('done');
  await action('new');await action('enter');await mode('play');
  await wait('FP.game.running.snapshot().elapsed>.18',10000);
  const boot=await status();
  assert.equal(boot.source.view,native?'FP.renderer':'canvas',boot.viewReason);
  if(native){
    report.volumeLights=boot.stats.native.volumeLights;
    assert.ok(report.volumeLights>0,'No spot scattering on High');
  }
  if(args.has('--pictures'))await image('controls-worklight');
  record('FOV, high quality, rendering backend and settings keys');
  const before=await pose();
  await mouse(85,42);
  const moved=await pose();
  similar(moved.yaw-before.yaw,-85*.00224,1e-8);
  similar(moved.pitch-before.pitch,-42*.00224,1e-8);
  await mouse(-85,-42);
  await mouse(0,0,'right');
  assert.equal((await status()).inspect,true);
  await mouse(0,0,'right');
  assert.equal((await status()).inspect,false);
  await key('Escape');await action('settings');await action('settings-controls');
  await click(setting('invertY'));
  await action('done');await action('resume');
  await mouse(-19,51);
  similar((await pose()).pitch-before.pitch,51*.00224,1e-8);
  await mouse(19,-51);
  record('Mouse drag, yaw and pitch, inverted vertical input and right-button inspection');
  await key('KeyB');
  await key('KeyB');
  await wait('document.querySelector("#toast").textContent.includes("太近")');
  report.walk=await advance(.34);
  await down('ShiftLeft');report.run=await advance(.32);
  await down('ShiftLeft',false);
  assert.ok(report.walk>.40&&report.walk<.47);
  assert.ok(report.run>.70&&report.run<.80);
  await until((await state()).elapsed+.22);
  await key('KeyB');await mode('dialog');
  assert.match(await text(),/纸上最短/);
  assert.match(await text(),/步程/);
  if(args.has('--pictures'))await image('controls-homing');
  await action('close');await key('KeyJ');await surface('archives');
  assert.match(await text(),/纸上最短/);
  await action('clear-homing');assert.doesNotMatch(await text(),/纸上最短/);
  await action('records');await action('record-letter');
  assert.match(await text(),/秦苹/);
  await key('Escape');await surface('records');
  await key('Escape');await surface('archives');
  await action('back');await mode('play');
  record('Walk and sprint speeds, blind homing, field journal and nested back navigation');
  const {targetInfo}=await send('Target.getTargetInfo');
  await down('KeyD');
  await until((await state()).elapsed+.1);
  const other=await send('Target.createTarget',{url:'about:blank'});
  try {
    await send('Target.activateTarget',{targetId:other.targetId});
    await wait('document.hidden&&FP.game.running.diagnostics().mode==="dialog"');
    assert.equal((await pose()).vx,0);
    assert.equal((await pose()).vy,0);
  } finally {
    await send('Target.activateTarget',{targetId:targetInfo.targetId});
    await send('Target.closeTarget',{targetId:other.targetId});
  }
  await wait('!document.hidden');await surface('pause');
  await down('KeyD',false);await action('resume');
  const stopped=await state();
  await until(stopped.elapsed+.16);
  assert.deepEqual((await pose()).p,stopped.player.p);
  record('Switching to a second local tab pauses play and clears held keys');
  await key('KeyG');await action('guide-front');
  await wait('FP.game.running.diagnostics().movingTo===null',14000);
  assert.equal((await status()).focused,'front');
  await mouse(0,0);await surface('panel');
  await action('choose-inc');
  const saved=await state();
  await key('Escape');await key('Escape');await action('saves');
  await action('write-manual3');await action('export-manual3');
  let filename;
  for(let i=0;i<90&&!filename;i++){
    filename=fs.readdirSync(downloadPath).find(f=>/^FP-manual3-\d+\.json$/.test(f));
    if(!filename)await delay(55);
  }
  assert.ok(filename,'No file was downloaded into the isolated profile');
  const valid=path.join(downloadPath,filename);
  const source=fs.readFileSync(valid,'utf8');
  report.exportBytes=Buffer.byteLength(source);
  const file=game.Storage.decode(source).payload;
  assert.deepEqual(file.world,saved.world);
  assert.deepEqual(file.player,saved.player);
  await action('delete-manual3');await action('cancel');
  assert.ok(await js('!!document.querySelector("[data-action=load-manual3]")'));
  await action('delete-manual3');await action('confirm');
  assert.ok(!await js('document.querySelector("[data-action=load-manual3]")'));
  const malformed=path.join(downloadPath,'truncated.json');
  fs.writeFileSync(malformed,source.slice(0,-5));
  await loadFile(malformed);
  await wait('document.querySelector(".surface-body")?.innerText.includes("文件未载入")');
  assert.deepEqual((await state()).world,saved.world);
  await loadFile(valid);await surface('confirm');await action('cancel');
  await action('back');await action('resume');
  await key('KeyF');assert.equal((await state()).flashlight,!file.flashlight);
  await key('Escape');await action('saves');
  await loadFile(valid);await surface('confirm');await action('confirm');await mode('play');
  const recovered=await state();
  assert.equal(recovered.flashlight,file.flashlight);
  assert.deepEqual(recovered.world,file.world);
  assert.deepEqual(recovered.player.p,file.player.p);
  record('Manual slot, browser download, cancel and delete, malformed import rejected, confirmed import restored');
  await resize(640,360,1.25);await key('Escape');await action('help');
  await key('End');assert.ok(await js('document.querySelector(".surface-body").scrollTop>12'));
  await key('Home');assert.equal(await js('document.querySelector(".surface-body").scrollTop'),0);
  await key('PageDown');assert.ok(await js('document.querySelector(".surface-body").scrollTop>12'));
  await key('Escape');await action('resume');
  await wait('FP.game.running.diagnostics().stats.width<=800');
  report.resized=(await status()).stats.width;
  assert.ok(report.resized>0);
  record('DPR 1.25, resize, help page keyboard reading and resume');
  assert.deepEqual(log,[]);
  report.errors=log.slice();
  return report;
}
if(require.main===module)withPage(run,{file:report.file,entry,software:!native,downloads:true})
  .then(v=>{
    const root=path.resolve(__dirname,'..','review');
    fs.mkdirSync(root,{recursive:true});
    fs.writeFileSync(path.join(root,'controls-'+(native?'native':'software')+'.json'),JSON.stringify(v,null,2)+'\n');
    console.log('OK',v.version,v.walk,v.run,v.exportBytes);
  }).catch(e=>{console.error(e);process.exitCode=1;});
module.exports={run};
