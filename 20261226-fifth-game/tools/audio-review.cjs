// Chromium OfflineAudioContext, no speaker, microphone, recordings or audio files.
// Directly checks the rendered samples, including the directional delayed return.
'use strict';
const {withPage}=require('./browser.cjs');
const assert=require('node:assert/strict');
async function record(){
  const game=globalThis.FP.game;
  const rate=32000;
  const g=game.Motion.create(globalThis.FP.geometry);
  const wall={id:'wall',material:'metal',a:g.fromKlein({x:.65,y:-.3}),b:g.fromKlein({x:.65,y:.3})};
  const scene={id:'acoustic-rig',floor:0,ceiling:1.5,walls:[wall]};
  function energy(arr,lo,hi){
    let total=0;
    const start=Math.floor(lo*rate),stop=Math.min(arr.length,Math.ceil(hi*rate));
    for(let i=start;i<stop;i++)total+=arr[i]*arr[i];
    return Math.sqrt(total/(stop-start));
  }
  async function render(yaw,mute=false,ambient=false){
    const ctx=new OfflineAudioContext(2,rate*2,rate);
    const engine=game.Audio.create({context:ctx});
    engine.configure(game.Profile.settings({volume:.8,mute:false,environment:ambient}),true);
    engine.unlock();
    if(mute)engine.configure({mute:true,volume:.8,environment:false},true);
    const paths=game.Acoustics.trace(g,scene,{yaw,p:{x:0,y:0},eye:.6});
    if(ambient){
      engine.space({cutoff:191,gain:.057});
      engine.play('roll',{pan:-.5,level:.82});
      engine.play('pair',{pan:.24,level:.82});
    }else engine.play('probe',paths);
    const delay=paths.returns[0].delay;
    const audio=await ctx.startRendering();
    const channels=[audio.getChannelData(0),audio.getChannelData(1)];
    const rms=(a,b)=>channels.map(c=>energy(c,a,b));
    const peak=channels.map(c=>c.reduce((p,v)=>Math.max(p,Math.abs(v)),0));
    const result={peak,initial:rms(0,.118),gap:rms(.126,delay),echo:rms(delay,delay+.125),tail:rms(.5,1.96),delay};
    engine.destroy();
    return result;
  }
  return {right:await render(Math.PI/2),left:await render(-Math.PI/2),
    muted:await render(0,true),room:await render(0,false,true)};
}
withPage(async({js,log,version,entry,sha256})=>{
  const result=await js('('+record.toString()+')()');
  const {right,left,muted,room}=result;
  assert.ok(right.echo[1]>right.echo[0]*4&&right.echo[1]>.001);
  assert.ok(left.echo[0]>left.echo[1]*4&&left.echo[0]>.001);
  for(const r of [right,left]){
    assert.ok(Math.abs(r.initial[0]-r.initial[1])<1e-6&&r.initial[0]>.0001);
    assert.ok(Math.abs(r.delay-2*Math.atanh(.65)/8)<1e-10);
    assert.ok(r.gap.every(x=>x<1e-5)&&r.tail.every(x=>x<1e-5));
  }
  assert.ok(room.tail.every(x=>x>1e-6));
  assert.ok(muted.peak.every(x=>x===0));
  assert.ok([right,left,room].every(r=>r.peak.every(x=>Number.isFinite(x)&&x>0&&x<1)));
  assert.deepEqual(log,[]);
  const fs=require('node:fs'),path=require('node:path'),folder=path.resolve(__dirname,'..','review');
  fs.mkdirSync(folder,{recursive:true});
  fs.writeFileSync(path.join(folder,'audio.json'),JSON.stringify({version,entry,sha256,result,errors:log},null,2)+'\n');
  console.log(version,JSON.stringify(result,null,2));
},{file:true,entry:process.argv.includes('--single')?'play.html':'index.html'}).catch(e=>{console.error(e);process.exitCode=1;});
