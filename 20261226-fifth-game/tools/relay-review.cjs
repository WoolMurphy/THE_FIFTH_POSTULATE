// Mid-campaign fixture. A real FP1 manual file is made by walking through
// the first four chapters and the archive. No private game object is edited.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {withPage}=require('./browser.cjs');
const {field,view,execute,main,sides,record,go,annex}=require('../tests/journey.cjs');
const args=new Set(process.argv.slice(2)),entry=args.has('--source')?'index.html':'play.html';
const name=args.has('--software')?'software':'native';
const s=field();
for(let i=0;i<4;i++)execute(s,[...main[i],['next']]);
execute(s,[...main[4],...sides[4],...record.slice(0,2),annex[0]]);
assert.equal(s.scene.id,'relay');
const entrance=s.snapshot();
go(s,'C');
const core=s.snapshot();
execute(s,[annex[1]]);
go(s,'B1');
const handle=s.snapshot();
assert.ok(view(s).instrument.readings.ok);
async function run({js,action,key,send,wait,resize,log,image,status,version,delay,sha256}){
  const report={entry,sha256,name,version,checks:[],errors:log};
  const shot=async n=>{if(args.has('--pictures')){await delay(130);await image('relay-'+name+'-'+n);}};
  async function useFile(data,focus){
    const preferences={dragLook:true,reducedMotion:true,quality:'medium'};
    await js('(()=>{const g=FP.game,v=g.Storage.create();v.write("auto.field",'+JSON.stringify(data)+');v.write("settings",g.Profile.settings('+JSON.stringify(preferences)+'));return true;})()');
    await send('Page.reload');
    await wait('!!document.querySelector("[data-action=continue]")');
    await action('continue');
    await wait('FP.game.running.diagnostics().mode==="play" && FP.game.running.diagnostics().stats?.frames>0');
    // Resume to dismiss the transient arrival prompts.
    await key('Escape');await action('resume');await delay(170);
    const st=await status();
    assert.equal(st.scene,'relay');
    assert.equal(st.source.view,name==='native'?'FP.renderer':'canvas',st.viewReason);
    if(focus)assert.equal(st.focused,focus);
    report.checks.push({scene:st.scene,id:st.focused,faces:st.stats.native?.faces,geometry:st.source.geometry,source:st.source.view});
  }
  const cstate=()=>js('FP.world.load(FP.game.running.snapshot().world).view().mechanism');
  const measure=async (label,w,h)=>{
    await resize(w,h);await delay(115);
    const b=await js('(()=>{const c=document.querySelector(".surface-body canvas"),r=c.getBoundingClientRect(),s=document.querySelector(".surface-body");return [r.width,r.height,s.scrollWidth-s.clientWidth,c.getAttribute("aria-label")]})()');
    assert.ok(b[0]>210&&b[1]>65&&b[2]<=1,JSON.stringify(b));
    assert.ok(b[3]?.length>10);
    report.checks.push({label,w,h,width:b[0],height:b[1],overflow:b[2]});
  };
  await useFile(entrance);
  await shot('entry');
  await useFile(core,'C');
  await shot('wheel');
  await key('KeyQ');await shot('inspect');await key('KeyQ');
  await key('KeyE');await shot('jam');
  await action('choose-print');
  assert.deepEqual((await cstate()).sleeves,[]);
  await action('choose-belt-S0');
  assert.equal((await cstate()).sleeves.length,1);
  await action('choose-belt-S2');
  assert.equal((await cstate()).sleeves.length,2);
  await shot('clear');
  for(const [w,h] of [[1280,720],[640,360],[390,844]])await measure('core',w,h);
  await resize(1280,720);
  await key('Escape');await key('KeyZ');
  assert.equal((await cstate()).sleeves.length,1);
  await useFile(handle,'B1');
  await shot('hand');
  await key('KeyE');await action('choose-compare');
  assert.equal((await cstate()).samples.filter(Boolean).length,0);
  await action('choose-press');
  assert.equal((await cstate()).samples.filter(Boolean).length,1);
  await measure('handle',1280,720);
  await shot('press');
  assert.deepEqual(log,[]);
  const out=path.join(__dirname,'..','review');
  fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'relay-'+name+'.json'),JSON.stringify(report,null,2)+'\n');
  console.log(version,name,report.checks);
}
withPage(run,{entry,software:name==='software',file:!args.has('--http')})
 .catch(error=>{console.error(error);process.exitCode=1;});
