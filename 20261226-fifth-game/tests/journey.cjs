// Acceptance route through the same reticle, panel choices and physically walked
// geodesics as the user. This file is never loaded by the game. Contains spoilers.
'use strict';
const assert=require('node:assert/strict');
const {game,source,make}=require('./harness.cjs');
for(const file of ['vendor/world.js','src/library.js','src/world-adapter.js','src/guide.js'])source(file);
const world=globalThis.FP.world;
const loop=(x,y)=>[['pin0','lift'],['pin'+x,'seat'],['pin'+y,'seat'],['pin0','dock']];
const main=[
  [['front','inc','inc'],['rear','dec','dec','dec'],['target','test']],
  [['gauge','inc'],...[0,1,2,3,4,0].map(i=>['v'+i,'attach'])],
  [...loop(1,2),...loop(4,3),['pin0','test']],
  [['lever0',...Array(4).fill('inc')],['lever1',...Array(6).fill('inc')],['lever2','dec','dec','dec'],['brake','test']],
  [['n0','flip'],['n3','flip'],['b1','bind']],
  [...[2,2,1,0,2,2,1,2].flatMap((k,i)=>[['rack','take'+i],['ring'+k,'hang']]),['rack','test']],
  [['ruler','inc','inc','read'],['comb','dec','dec','read'],['joint','test']],
  [['stamp','ink0'],['plus'],['stamp','copy'],['spur'],['foil','ink1','verify'],['return'],['desk','dec','file']]
];
const sides=[
  [['knot','inc','inc','lock']],
  [['gauge','star'],...[0,2,4,1,3,0].map(i=>['v'+i,'attach'])],
  [...loop(1,2),...loop(2,1),['pin0','test']],
  [['cup','inc','inc','pour']],
  [['hub','paper'],['n1','walk'],['b1','walk'],['n2','walk'],['hub','rub']],
  [['beacon','dec','dec','lock','inc','inc','inc','lock']],
  [['film','flip','ccw','lift']],
  [['counter','paper'],['minus'],['counter','check']]
];
const record=[['hatch'],['record'],['return']];
const annex=[['drive'],['C','belt-S0','belt-S2'],...[0,1,2,3].map(i=>['A'+i,'press']),['C','print'],['return']];
const collectAt=i=>i===4?[...record.slice(0,2),...annex,['return']]:record;
function field(engine=globalThis.FP.geometry){return make(game.WorldAdapter.create,engine);}
function view(s){return s.campaign.read(s.world);}
function runGuide(s,f,id,callback) {
  assert.ok(f,'No route to '+s.scene.id+'/'+id+' from '+JSON.stringify(s.player.p));
  for(let i=0;!f.done&&i<2400;i++){
    f.update(1/30);
    if(callback)callback(s);
    if(s.events.length>96)s.drain();
  }
  assert.equal(f.ok,true,'Blocked on '+s.scene.id+'/'+id+' '+JSON.stringify({
    position:s.player.p,turn:s.player.yaw,cell:s.world.pose?.cell,focus:s.target()?.entity.id,
    events:s.events.filter(e=>e.type==='message').slice(-3),path:f.route.path
  }));
}
function go(s,id,callback) {
  s.closePanel();
  const f=game.Guide.follow(s,id);
  runGuide(s,f,id,callback);
  const hit=s.target();
  assert.equal(hit?.entity.id,id,'Reticle failed for '+s.scene.id+'/'+id);
  return f;
}
function execute(s,seq,hook) {
  const log=[];
  for(const [id,...steps] of seq){
    const room=s.scene.id;
    const route=go(s,id);
    log.push({room,id,steps,route:route.route.length});
    if(steps[0]==='walk')continue;
    s.drain();
    s.interact();
    let events=s.drain();
    const cross=events.find(e=>e.type==='traverse');
    if(cross) {
      const winding=view(s).pose.wind;
      runGuide(s,game.Guide.traverse(s,cross.sign),id);
      assert.equal(view(s).pose.wind,winding+cross.sign);
      events.push(...s.drain());
    }
    for(const cmd of steps) {
      const panel=s.pending;
      assert.ok(panel?.choices.some(c=>c.id===cmd),
        'Absent command '+id+' '+cmd+' in '+room+' '+JSON.stringify(panel?.choices || events.filter(ev=>ev.type==='message')));
      s.choose(cmd);
      events.push(...s.drain());
    }
    s.closePanel();
    if(hook)hook(s,events,{id,room,steps});
  }
  return log;
}
function walk({collect=[],notes=false,engine=globalThis.FP.geometry,hook,verbose=false}={}) {
  const s=field(engine),logs=[],saves=[];
  for(let i=0;i<8;i++){
    assert.equal(s.chapterId,'r'+i);
    assert.equal(s.scene.id,'r'+i);
    const t0=s.elapsed;
    saves.push(s.snapshot());
    if(notes)logs.push(...execute(s,[['note']],hook));
    logs.push(...execute(s,main[i],hook));
    assert.equal(view(s).done,true,'Incomplete main '+i+' '+JSON.stringify(view(s).instrument.lines));
    if(collect.includes(i)){
      logs.push(...execute(s,sides[i],hook));
      assert.equal(view(s).opened,true,'Incomplete side '+i+' '+JSON.stringify(view(s).mechanism));
      logs.push(...execute(s,collectAt(i),hook));
      if(i===4)assert.ok(view(s).printSlip,'No print from side annex');
      assert.equal(view(s).flags.taken[i],true,'Missed original '+i);
    }
    if(verbose)console.log(s.scene.id,s.scene.title,'ledger',s.world.actions.length,
      'elapsed',(s.elapsed-t0).toFixed(1),'s','trail',s.trail.length);
    if(i<7)logs.push(...execute(s,[['next']],hook));
  }
  return {s,logs,saves};
}
module.exports={loop,main,sides,record,annex,collectAt,field,view,go,runGuide,execute,walk};
if(require.main===module) {
  const all=process.argv.includes('--all');
  const {s,logs}=walk({collect:all?[0,1,2,3,4,5,6,7]:[],notes:all,verbose:true});
  execute(s,[['desk',all?'plan-witness':'plan-publish','confirm']]);
  console.log(logs.length,'physical stops',s.ending?.id,s.elapsed.toFixed(2),'seconds');
}
