// Measure real CSS boxes under short, portrait and high-contrast viewports.
// Only certified C ledgers are supplied for the late-game views.
'use strict';
const {withPage}=require('./browser.cjs');
const {walk,main,execute,field}=require('../tests/journey.cjs');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const args=new Set(process.argv.slice(2));
const entry=args.has('--source')?'index.html':'play.html';
const {s,saves}=walk({collect:[2,4,6]});
execute(s,[['desk','plan-publish']]);
const proposal=s.snapshot();
assert.ok(FP.world.load(proposal.world).view().pending);
const first=field();
execute(first,main[0]);
const firstDone=first.snapshot();
function boxes(){
  const ids=['location','objective','stats','power','held','earned','focus-info','look-info','route','captions',
    'probe','commands','saved','toast','reticle'];
  const hits=[],rects={};
  for(const id of ids){
    const n=document.getElementById(id);
    if(n.hidden||!n.getClientRects().length||getComputedStyle(n).visibility==='hidden'||
      (!n.textContent&&id!=='reticle'))continue;
    const {left,top,right,bottom,width,height}=n.getBoundingClientRect();
    if(!width||!height)continue;
    const r=[left,top,right,bottom].map(Math.round);
    if(left<-.51||top<-.51||right>innerWidth+.51||bottom>innerHeight+.51)hits.push(id+'-clipped');
    for(const [other,b] of Object.entries(rects)){
      const w=Math.min(b[2],r[2])-Math.max(b[0],r[0]);
      const h=Math.min(b[3],r[3])-Math.max(b[1],r[1]);
      if(w>2&&h>2)hits.push(other+' & '+id);
    }
    rects[id]=r;
  }
  return {hits,rects};
}
async function run({key,action,send,resize,wait,js,delay,status,log,image,version,sha256}){
  const report={entry,sha256,version,measurements:[],errors:log};
  const surface=id=>wait('document.querySelector(".surface")?.dataset.screen==='+JSON.stringify(id));
  async function setup(payload,style={}){
    const settings={highContrast:true,fontScale:1.4,reducedMotion:true,dragLook:true,showFPS:true,...style};
    const file=JSON.stringify(payload);
    await js('(()=>{const g=FP.game,v=g.Storage.create();v.write("auto.field",'+file+');v.write("settings",g.Profile.settings('+JSON.stringify(settings)+'));return true;})()');
    await send('Page.reload');await wait('!!document.querySelector("[data-action=continue]")');
    await action('continue');
    await wait('FP.game.running.diagnostics().mode==="play"');
  }
  const measure=async label=>{
    await delay(115);const data=await js('('+boxes.toString()+')()');
    report.measurements.push({label,...data});
    if(data.hits.length)console.log(label,data.hits.join(' / '));
    if(args.has('--pictures')&&['inspect-640','echo-640','field-640','r7-640','echo-390','guide-640','inspect-1280'].includes(label))
      await image('layout-'+label);
  };
  const start=field().snapshot();
  await resize(640,360);
  await setup(start);
  await measure('toast-640');
  await key('Escape');await action('resume');
  await measure('field-640');
  await key('KeyQ');await measure('inspect-640');
  await key('KeyC');await measure('echo-640');
  for(const [w,h] of [[480,320],[390,844],[768,480],[960,540],[1280,720],[1920,1080]]){
    await resize(w,h);await delay(90);
    await measure('echo-'+w);
  }
  await resize(640,360);await key('KeyG');await action('guide-front');
  await measure('guide-640');
  await key('KeyS');
  await setup(saves[7]);await key('Escape');await action('resume');await measure('r7-640');
  await key('KeyQ');await key('KeyC');await measure('r7-echo-640');
  await setup(firstDone);
  await key('KeyG');await action('guide-next');
  await wait('FP.game.running.diagnostics().movingTo===null',14000);
  await key('KeyE');await surface('arrive');
  assert.equal(await js('document.querySelector(".surface-body").scrollTop'),0);
  if(args.has('--pictures'))await image('layout-arrival');
  const bindings=await js('FP.game.Profile.remap(FP.game.Profile.defaults,"interact","Digit1")');
  await setup(proposal,{bindings});
  await key('Digit1');await surface('panel');await key('Digit1');
  assert.equal((await status()).ending,null);
  assert.equal(await js('document.querySelector(".surface-body").scrollTop'),0);
  assert.ok(await js('["back","close"].includes(document.activeElement.dataset.action)'));
  assert.equal(await js('document.querySelectorAll(".job-drawing,kbd:not(#hud kbd)").length'),0);
  if(args.has('--pictures'))await image('layout-cost');
  const cost=await js('document.querySelector(".surface .lead").innerText');
  await action('evidence');await surface('document');
  const text=await js('document.querySelector(".paper-text").innerText');
  for(const row of FP.world.story.evidence){
    assert.ok(text.includes(row.observed)&&text.includes(row.limit)&&text.includes(row.reason));
  }
  await key('End');await delay(60);await key('Escape');await surface('panel');
  assert.equal((await status()).ending,null);
  assert.equal(await js('document.querySelector(".surface .lead").innerText'),cost);
  await key('Digit1');assert.equal((await status()).ending,null);
  report.evidence={documents:FP.world.story.evidence.length,restoredProposal:true};
  await action('choose-confirm');
  assert.equal((await status()).ending,'publish');
  assert.deepEqual(log,[]);
  const dir=path.resolve(__dirname,'..','review');
  fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(dir,'layout.json'),JSON.stringify(report,null,2)+'\n');
  const failures=report.measurements.filter(q=>q.hits.length);
  console.log('HUD checks',report.measurements.length,'issues',failures.length);
  assert.equal(failures.length,0);
}
if(require.main===module)withPage(run,{entry}).catch(e=>{console.error(e);process.exitCode=1;});
