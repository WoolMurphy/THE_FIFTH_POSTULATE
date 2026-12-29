// Supplemental hands-off-the-guide check. No instrumentation of the game
// clock. Synchronise physical key releases with the actual animation callback.
const {withPage}=require('./browser.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const software=process.argv.includes('--software');
const name='manual-first-'+(software?'canvas':'webgl');
async function run({key,send,js,action,status,image,log,click,wait,sha256,version,entry}){
  const report={entry,version,sha256,software,events:[],aimAssist:false,usedGuide:false};
  const event=async(code,on)=>{
    const key=code==='ShiftLeft'?'Shift':code.startsWith('Key')?code[3].toLowerCase():code;
    const windowsVirtualKeyCode=({ShiftLeft:16,ArrowLeft:37,ArrowUp:38,ArrowRight:39,ArrowDown:40})[code]||code.charCodeAt(3);
    await send('Input.dispatchKeyEvent',{type:on?'keyDown':'keyUp',code,key,windowsVirtualKeyCode});
  };
  const clock=()=>js('FP.game.running.snapshot().elapsed');
  const waitFrames=async n=>{
    const start=await clock();
    return await js('new Promise(resolve=>{const tick=()=>{const t=FP.game.running.snapshot().elapsed;if(t>='+ (start+n/30-.005) +')resolve(t);else requestAnimationFrame(tick)};requestAnimationFrame(tick)})');
  };
  const hold=async(code,n,shift=false)=>{
    const start=await clock();
    if(shift)await event('ShiftLeft',true);
    if(code)await event(code,true);
    const t=await waitFrames(n);
    if(code)await event(code,false);
    if(shift)await event('ShiftLeft',false);
    report.events.push({code:code||'idle',n,shift,seconds:t-start});
  };
  const use=async(id,queue)=>{
    const s=await status();
    console.log(id,s.focused,s.mode);
    assert.equal(s.movingTo,null);
    assert.equal(s.focused,id,JSON.stringify(report.events));
    report.events.push({interact:s.focused,queue});
    await key('KeyE');
    for(const k of queue)await key('Digit'+k);
    if((await status()).mode==='dialog')await key('Escape');
    await wait('FP.game.running.diagnostics().mode==="play"');
  };
  await action('settings');await action('settings-controls');await click('[data-setting=dragLook]');
  await action('settings-access');
  if(await js('document.querySelector("[data-setting=aimAssist]").checked'))
    await click('[data-setting=aimAssist]');
  assert.equal(await js('document.querySelector("[data-setting=aimAssist]").checked'),false);
  await action('done');await action('new');await action('enter');
  await wait('FP.game.running.snapshot()?.elapsed>.2');
  const s=await status();
  assert.equal(s.source.view,software?'canvas':'FP.renderer');
  await key('KeyE');
  await hold('KeyW',30,true);await hold('ArrowDown',9);await hold(null,27);
  await use('front','22');
  await hold('ArrowRight',5);await hold('KeyD',27);await hold(null,36);
  await use('rear','111');
  await hold('ArrowLeft',2);await hold('KeyD',32);await hold(null,36);
  await use('target','1');
  await hold('ArrowLeft',15);await hold('KeyW',40,true);await hold('ArrowRight',12);await hold(null,24);
  await use('next','');
  report.scene=(await status()).scene;
  assert.equal(report.scene,'r1');
  report.ledger=await js('FP.game.running.snapshot().world.actions');
  assert.deepEqual(log,[]);report.success=true;
  const out=path.resolve(__dirname,'../review');fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify(report,null,2)+'\n');
  console.log('Keyboard without assistance passed',report.scene,report.ledger);
}
withPage(run,{file:true,entry:'play.html',width:1280,height:720,software})
  .catch(e=>{console.error(e);process.exitCode=1;});
