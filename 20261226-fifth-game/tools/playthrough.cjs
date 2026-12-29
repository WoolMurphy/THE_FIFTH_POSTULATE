// Spoilers. Continuous, unaccelerated keyboard + mouse run. It uses the
// player's own G/E interactions, never edits a pose or creates a save.
// A read-only frame sampler records only the intervals during guided motion.
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const assert=require('node:assert/strict');
const {withPage}=require('./browser.cjs');
const {main,sides,collectAt}=require('../tests/journey.cjs');
const args=new Set(process.argv.slice(2));
const root=path.resolve(__dirname,'..');
const all=args.has('--all'), short=args.has('--short'), file=!args.has('--http');
const software=args.has('--software'), single=!args.has('--source');
const pics=args.has('--pictures');
const entry=single?'play.html':'index.html';
const size=process.argv.find(v=>v.startsWith('--size='))?.slice(7)||'1280x720';
const [width,height]=size.split('x').map(Number);
if(!Number.isInteger(width)||!Number.isInteger(height)||width<480||height<320||width>3840||height>2160)throw Error('Unsupported test size');
const output=path.join(root,'review');
const suffix=(short?'short':all?'all':'main')+(software?'-software':'-native');
const report={entry,route:all?'all':'main',file,short,software,width,height,steps:[],chapters:[],captured:[],
  bundle:single?crypto.createHash('sha256').update(fs.readFileSync(path.join(root,entry))).digest('hex'):undefined};
function monitor(){
  let previous=null,last=0,count=0,dt=0,max=0,frames=[];
  const root=document.querySelector('#game'),route=document.querySelector('#route');
  const watch=time=>{
    if(root.dataset.mode==='play'&&!document.hidden&&route.textContent){
      if(previous!==null&&time>previous){
        const d=time-previous;
        frames.push(d);count++;dt+=d;max=Math.max(max,d);
      }
      previous=time;
    }else previous=null;
    requestAnimationFrame(watch);
  };
  window.takeFrameReport=()=>{
    const sorted=frames.slice(last).sort((a,b)=>a-b);
    const n=sorted.length;
    const ms=sorted.reduce((a,b)=>a+b,0);
    const q=p=>sorted[Math.min(n-1,Math.floor(n*p))]||0;
    last=frames.length;
    return {frames:n,hz:n*1000/Math.max(ms,1),medianMs:q(.5),p95Ms:q(.95),p99Ms:q(.99),
      worstMs:q(1),overall:{count,hz:count*1000/Math.max(dt,1),maxMs:max}};
  };
  requestAnimationFrame(watch);
}
async function start(p) {
  const {wait,key,action,click,js,status,delay,send,image,version,log}=p;
  const now=Date.now();
  const mode=async value=>wait('FP.game.running.diagnostics().mode==='+JSON.stringify(value),12000);
  const screen=()=>js('document.querySelector(".surface")?.dataset.screen??null');
  const distill=()=>js('(()=>{const a=FP.game.running.snapshot(),v=FP.world.load(a.world).view();return {scene:a.sceneId,chapter:v.chapter,time:a.elapsed,ledger:a.world.actions.length,last:a.world.actions.at(-1),wind:v.pose.wind,done:v.done,ending:v.ending?.id,opened:v.opened,taken:v.flags.taken,notes:v.flags.notes,added:!!v.addendum};})()');
  const capture=async name=>{
    if(!pics)return;
    await delay(220);await image('run-'+name);
    report.captured.push(name);
  };
  const saveReport=()=>{
    fs.mkdirSync(output,{recursive:true});
    fs.writeFileSync(path.join(output,'journey-'+suffix+'.json'),JSON.stringify(report,null,2)+'\n');
  };
  async function check(){
    const state=await status();
    assert.equal(state.source.geometry,'FP.geometry');
    assert.equal(state.source.world,'FP.world');
    if(state.source.view)assert.equal(state.source.view,software?'canvas':'FP.renderer',state.viewReason);
    assert.ok(state.mode!=='error');
    assert.deepEqual(log,[]);
    return state;
  }
  async function settle(id){
    await wait('FP.game.running.diagnostics().movingTo===null',65000);
    const v=await check();
    assert.equal(v.mode,'play');
    if(id)assert.equal(v.focused,id,'No reticle contact after approaching '+v.scene+'/'+id);
    return v;
  }
  async function stop(row){
    const [id,...steps]=row;
    const before=await distill();
    const then=Date.now();
    report.busy={at:report.steps.length+1,room:before.scene,id};
    await key('KeyG');
    await mode('dialog');
    assert.equal(await screen(),'guide');
    await action('guide-'+id);
    await mode('play');
    await settle(id);
    if(pics&&before.scene==='relay'&&id==='C'&&steps[0]==='belt-S0')await capture('relay-wheel');
    if(pics&&before.scene==='r0'&&id==='front')await capture('collimator');
    if(steps[0]!=='walk'){
      await key('KeyE');
      if(id==='plus'||id==='minus') {
        await settle();
        assert.equal((await distill()).wind,before.wind+(id==='plus'?1:-1));
      }
      for(const op of steps){
        assert.equal(await screen(),'panel',before.scene+'/'+id+'/'+op);
        await action('choose-'+op);
      }
      const panel=await screen();
      if(panel!==null&&panel!=='ending'){
        if(pics&&id==='desk'&&steps[0]==='attach')await capture('addendum');
        if(pics&&before.scene==='r4'&&id==='hub'&&steps[0]==='paper')await capture('archive-panel');
        if(pics&&before.scene==='relay'&&id==='C')await capture(steps[0]==='print'?'relay-slip':'relay-drive');
        const close=await js('!!document.querySelector("#overlays [data-action=close]")');
        if(close)await action('close');
        else throw Error('Unexpected screen '+panel);
      }
    }
    const current=await distill();
    report.steps.push({room:before.scene,id,steps,wallSeconds:(Date.now()-then)/1000,simulatedSeconds:current.time-before.time,
      nextRoom:current.scene,ledger:current.ledger});
    delete report.busy;
    await check();
    saveReport();
    if(args.has('--verbose'))console.log(report.steps.length,before.scene,id,steps.join(' '),current.last);
    return current;
  }
  async function batch(rows){
    let current;
    for(const row of rows)current=await stop(row);
    return current;
  }
  async function checkpoint(i) {
    const observations=await distill();
    const state=await check();
    const rate=await js('takeFrameReport()');
    const heap=await send('Runtime.getHeapUsage');
    const nodes=await send('Memory.getDOMCounters').catch(()=>null);
    report.chapters.push({chapter:i+1,stops:report.steps.length,observations,rate,heap,nodes,
      buffer:[state.stats?.width,state.stats?.height],wallSeconds:(Date.now()-now)/1000});
    console.log('Station',i+1,'stops',report.steps.length,'seconds',observations.time.toFixed(1),
      'winding',observations.wind,'rAF',rate.hz.toFixed(1),'heap MiB',(heap.usedSize/1048576).toFixed(1));
    saveReport();
  }
  report.version=version;
  report.slowCalls=p.delays;
  console.log('Running',version,suffix,'on',file?'file':'http',entry,size);
  try {
    // Use the shipped drag control option. No headless pointer-lock permission
    // or virtual-time emulation is required.
    await action('settings');
    await action('settings-controls');
    await click('[data-setting=dragLook]');
    await action('done');
    await action('new');await action('enter');
    await mode('play');
    const first=await check();
    assert.equal(first.scene,'r0');
    report.source=first.source;
    await js('('+monitor.toString()+')()');
    const visited=new Set();
    for(let i=0;i<8;i++){
      const scene=await distill();
      assert.equal(scene.scene,'r'+i);
      visited.add(scene.scene);
      if([0,4,5,7].includes(i))await capture('station'+i);
      if(all)await stop(['note']);
      const done=await batch(main[i]);
      assert.equal(done.done,true,'Unfinished main job at '+i);
      if(all){
        const extra=await batch(sides[i]);
        assert.equal(extra.opened,true,'Hidden door still closed at '+i);
        const result=await batch(collectAt(i));
        if(i===4) {
          report.printed=await js('!!FP.world.load(FP.game.running.snapshot().world).view().printSlip');
          assert.ok(report.printed);
          visited.add('relay');
        }
        assert.ok(result.taken[i]&&result.notes[i]);
        visited.add('a'+i);
      }
      if(i<7)await stop(['next']);
      await checkpoint(i);
      if(short){assert.equal((await distill()).scene,'r1');break;}
    }
    if(!short){
      assert.ok((await stop(['desk','attach'])).added);
      const outcome=all?'witness':'publish';
      await stop(['desk','plan-'+outcome,'confirm']);
      assert.equal((await status()).ending,outcome);
      report.handoff=await distill();
      assert.equal(await screen(),'ending');
      await capture('receipt-'+outcome);
      await action('credits');
      assert.equal(await screen(),'credits');await action('back');
      await action('laboratory');await mode('instrument');
      await key('Digit3');await key('KeyO');
      await key('Escape');assert.equal(await screen(),'ending');
      await action('home');await mode('title');
      const origin=await js('performance.timeOrigin');
      await send('Page.reload');
      await wait('performance.timeOrigin!=='+origin+'&&!!document.querySelector("[data-action=continue]")',12000);
      await action('continue');
      await wait('FP.game.running.diagnostics().ending==='+JSON.stringify(outcome));
      report.reloaded=(await distill()).ending;
      await action('reopen');await mode('play');
      assert.equal((await status()).ending,null);
      await stop(['desk','plan-seal','confirm']);
      assert.equal((await status()).ending,'seal');
      await action('home');await mode('title');
      assert.ok(await js('!document.querySelector("[data-action=lab]").disabled'));
      await action('archives');await action('tab-awards');await capture('awards');await action('back');
      await action('chapters');
      const seen=await js('document.querySelectorAll("[data-action^=chapter-field-]:enabled").length');
      assert.equal(seen,8);
      report.replayed='seal';report.chapterCount=seen;
      await action('chapter-field-r4');await action('confirm');await action('enter');await mode('play');
      const restart=await distill();
      assert.equal(restart.scene,'r4');
      assert.ok(!restart.done);
      report.restarted=restart;
      await check();
      if(all){
        visited.add('spur');
        const actual=new Set(report.steps.flatMap(step=>[step.room,step.nextRoom]));
        assert.deepEqual(actual,visited);
        assert.deepEqual(actual,new Set(await js('Object.keys(FP.world.rooms)')));
      }
    }
    report.rooms=[...new Set(report.steps.flatMap(s=>[s.room,s.nextRoom]))];
    report.errors=log;
    report.seconds=(Date.now()-now)/1000;
    report.success=true;saveReport();
    console.log('Passed',report.steps.length,'stops in',report.rooms.length,'rooms,',report.seconds,'wall seconds');
  }catch(error){
    report.error=String(error.stack||error);
    report.errors=log;
    saveReport();
    report.lastScreen=await js('document.body.innerText.slice(0,1200)').catch(()=>null);
    report.lastState=await status().catch(()=>null);
    saveReport();
    await image('run-failure').catch(()=>{});
    console.error(report.lastScreen);
    throw error;
  }
}
if(require.main===module)withPage(start,{software,file,entry,width,height}).catch(e=>{console.error(e);process.exitCode=1;});
module.exports={start};
