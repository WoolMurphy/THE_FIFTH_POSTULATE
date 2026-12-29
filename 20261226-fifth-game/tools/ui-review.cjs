// Light smoke test, using only the public entry and input from an isolated
// Chromium target. No injected poses or game actions.
'use strict';
const {withPage}=require('./browser.cjs');
const assert=require('node:assert/strict');
async function run(p) {
  const {wait,action,click,key,js,image,status,resize,log,send,delay}=p;
  const mode=async m=>wait('FP.game.running.diagnostics().mode==='+JSON.stringify(m));
  const pose=()=>js('FP.game.running.snapshot().player');
  const screen=()=>js('document.querySelector("#screen-title")?.textContent');
  const shoot=async name=>{await delay(200);await image(name);};
  console.log('Review',p.version,p.url);
  await key('ArrowDown');await key('ArrowUp');
  await key('Enter');await mode('dialog');
  assert.equal(await screen(),'入口校线厅');
  await action('enter');await mode('play');
  assert.equal((await status()).scene,'r0');
  const before=await pose();
  await key('KeyW',255);
  const mid=await pose();
  assert.ok(Math.hypot(mid.p.x-before.p.x,mid.p.y-before.p.y)>.008,'W did not advance');
  await key('KeyF');
  assert.equal(await js('FP.game.running.snapshot().flashlight'),true);
  await key('KeyM');
  assert.equal(await js('FP.game.running.snapshot().pins.length'),1);
  await key('KeyQ');
  await shoot('inspect');
  await key('KeyQ');
  await key('Tab');await mode('instrument');
  await key('KeyT');assert.equal(await js('document.activeElement.tagName'),'BUTTON');
  await key('KeyT');assert.equal(await js('document.activeElement.tagName'),'CANVAS');
  await key('KeyV');
  await wait('FP.game.running.diagnostics().liveSurvey');
  const t=await js('FP.game.running.snapshot().elapsed');
  await wait('FP.game.running.snapshot().elapsed>'+(t+.10));
  const hold=await pose();await key('ArrowUp',290);await key('ArrowLeft',270);
  const after=await pose();
  assert.ok(Math.hypot(after.p.x-hold.p.x,after.p.y-hold.p.y)>.007);
  assert.ok(Math.abs(after.yaw-hold.yaw)>.02);
  await key('KeyV');await wait('!FP.game.running.diagnostics().liveSurvey');
  await key('Digit2');await delay(80);await image('instrument-klein');
  await key('Escape');await mode('play');
  await key('KeyG');await mode('dialog');await shoot('guide');
  await action('guide-front');
  await wait('FP.game.running.diagnostics().movingTo===null',10000);
  assert.equal((await status()).focused,'front');
  await key('KeyE');await mode('dialog');
  await action('choose-inc');await shoot('machine');
  assert.equal(await js('document.activeElement.dataset.action'),'choose-inc');
  await key('Enter');
  assert.deepEqual(await js('FP.game.running.snapshot().world.actions.slice(-2)'),[['u','front','inc'],['u','front','inc']]);
  await key('Escape');await mode('play');await key('KeyK');
  await key('KeyZ');
  assert.equal(await js('FP.game.running.snapshot().world.actions.length'),1);
  await key('KeyL');await action('confirm');await mode('play');
  assert.equal(await js('FP.game.running.snapshot().world.actions.length'),2);
  await key('Escape');await mode('dialog');await shoot('pause');
  await action('saves');await shoot('saves');await action('write-manual2');
  await action('back');await action('settings');await action('settings-access');
  assert.equal(await js('document.activeElement.dataset.action'),'settings-access');
  await shoot('options');
  await action('settings-controls');await action('bind-light');await key('KeyY');
  await action('done');await action('resume');await key('KeyY');
  assert.equal(await js('FP.game.running.snapshot().flashlight'),false);
  console.log('Interaction',await status());
  await key('KeyJ');await mode('dialog');await shoot('papers');await action('back');
  await key('Escape');await mode('dialog');
  await resize(640,360);await shoot('pause-small');
  await action('resume');await key('KeyE');await shoot('machine-small');
  await key('Escape');await key('Escape');await action('home');await shoot('title-small');
  await resize(1280,720);
  await send('Page.reload');
  await wait('!!document.querySelector("[data-action=continue]")');
  await action('continue');
  assert.equal((await status()).scene,'r0');
  assert.equal(await js('FP.game.running.snapshot().world.actions.length'),2);
  assert.deepEqual(log,[]);
  const path=require('node:path'),fs=require('node:fs'),dir=path.resolve(__dirname,'..','review');
  fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(dir,'ui.json'),JSON.stringify({version:p.version,entry:p.entry,sha256:p.sha256,errors:log,
    mode:(await status()).mode,view:(await status()).source.view,
    checks:['keyboard menu','walk','flashlight','pin','inspect','canvas focus','live survey',
      'guide','device panel','manual save','undo','restore','rebind','archive','resize','reload'],
    liveDelta:{x:after.p.x-hold.p.x,y:after.p.y-hold.p.y,yaw:after.yaw-hold.yaw},
    restored:await js('FP.game.running.snapshot().world.actions')},null,2)+'\n');
  console.log('Keyboard, device, survey, undo, quick save, settings, manual slot, reload passed');
}
if(require.main===module)withPage(run,{software:!process.argv.includes('--native'),file:!process.argv.includes('--http'),
  entry:process.argv.includes('--single')?'play.html':'index.html'}).catch(e=>{console.error(e);process.exitCode=1;});
module.exports={run};
