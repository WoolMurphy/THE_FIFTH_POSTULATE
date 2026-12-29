'use strict';
const {test}=require('node:test');
const path=require('node:path');
const fs=require('node:fs');
const vm=require('node:vm');
const http=require('node:http');
const {once}=require('node:events');
const assert=require('node:assert/strict');
const game=require('../game.cjs');
const {example}=require('../tools/example.cjs');
const {gameBundle}=require('../tools/build.cjs');
const {server}=require('../tools/serve.cjs');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const {html,scripts,styles}=gameBundle();
function sandbox(skip=[]){
  const sentinel={example:true};
  const scope=vm.createContext({FP:{sentinel},structuredClone,console});
  for(const file of scripts) {
    if(skip.includes(file))continue;
    vm.runInContext(read(file),scope,{filename:file,timeout:2500});
    assert.equal(scope.FP.sentinel,sentinel);
  }
  return scope;
}
test('current single-page build is offline, declares every source and preserves FP across module boundaries',()=>{
  assert.ok(html.includes("connect-src 'none'"));
  assert.doesNotMatch(html,/<script\s+src=|<link rel="stylesheet"|\b(?:fetch|XMLHttpRequest|WebSocket)\s*\(/);
  for(const file of [...scripts,...styles])assert.ok(html.includes('data-source="'+file+'"'));
  // Each D script belongs to exactly one standalone page. The two C
  // addendum scripts may share the frozen world but never load the game UI.
  const supplement=read('supplement.html');
  assert.ok(supplement.includes("connect-src 'none'"));
  assert.doesNotMatch(supplement,/<script\s+src=|<link rel="stylesheet"|\b(?:fetch|XMLHttpRequest|WebSocket)\s*\(/);
  const extra=Array.from(supplement.matchAll(/<script data-source="([^"]+)">/g),m=>m[1]);
  assert.deepEqual(extra,['vendor/world.js','vendor/closing.js','src/supplement.js','src/supplement-ui.js']);
  assert.ok(!scripts.includes('vendor/closing.js'));
  assert.deepEqual([...scripts,...extra].filter(p=>p.startsWith('src/')).sort(),
    fs.readdirSync(path.join(root,'src')).filter(f=>f.endsWith('.js')).map(f=>'src/'+f).sort());
  const scope=sandbox(),fp=scope.FP;
  for(const key of ['game','world','renderer','geometry'])assert.equal(fp[key].version,'1.0.0');
  // Execute in the owning realm, just like a classic browser script.
  const info=vm.runInContext('(()=>{const r=FP.game.createRuntime();return [r.geometry.source,r.library.begin("field").campaign.source,r.issue,r.bench.list().length];})()',scope);
  assert.deepEqual(Array.from(info),['FP.geometry','FP.world','',7]);
});
test('no A, B or C still gives a fully playable two-room practice through ordinary input',()=>{
  const scope=sandbox(['vendor/geometry.js','vendor/renderer.js','vendor/world.js']);
  const code='('+function(){
    const G=FP.game;
    const r=G.createRuntime(),s=r.library.begin('calibration');
    const journey=[['fuse'],['box','fit'],['lift'],['A'],['B'],['C'],['dispatch','BC']];
    for(const [id,cmd] of journey) {
      const guide=G.Guide.follow(s,id);
      for(let i=0;guide&&!guide.done&&i<1400;i++)guide.update(1/30);
      if(!guide?.ok||s.target()?.entity.id!==id)throw Error('Unreachable in D-only build: '+id);
      s.interact();
      if(cmd&&!s.choose(cmd))throw Error('Unusable device: '+id);
      s.closePanel();
    }
    const saved=r.library.save(s);
    return [r.geometry.source,!!r.renderer,r.campaigns.length,r.library.resume(r.library.importFile(saved.raw)).ending.id];
  }.toString()+')()';
  assert.deepEqual(Array.from(vm.runInContext(code,scope,{timeout:5000})),['builtin',false,1,'verified']);
});
test('bad geometry, bad world spawn and optional lab failure are isolated',()=>{
  const world=FP.world;
  const old={...FP.geometry,curvature:0};
  const own=game.createRuntime({geometry:old});
  assert.equal(own.geometry.source,'builtin');
  assert.equal(own.library.begin('field').scene.id,'r0');
  for(const bad of [{...world,version:'2.0.0'},{...world,create:()=>({save:()=>({})})},null]) {
    const only=game.createRuntime({world:bad});
    assert.ok(only.issue);
    assert.equal(only.campaigns.length,1);
    assert.equal(only.library.begin('calibration').scene.id,'relay');
  }
  const broken={...world,workshop:{...world.workshop,create(){throw Error('incomplete');}}};
  const partial=game.createRuntime({world:broken});
  assert.equal(partial.bench,null);
  assert.equal(partial.library.begin('field').scene.id,'r0');
  assert.match(partial.issue,/试片/);
});
test('public example uses the delivered snapshots, real reticle, C actions and portable storage',()=>{
  const output=example();
  assert.equal(output.geometry,'FP.geometry');
  assert.equal(output.world,'FP.world');
  assert.equal(output.steps,3);
  assert.deepEqual(output.opened,['chapter','checkpoint']);
  assert.ok(Math.abs(output.endpoint.x-Math.tanh(.5))<1e-14);
  assert.equal(output.target,'front');
  assert.deepEqual(output.last,['u','front','inc']);
  assert.ok(output.valid&&!output.persistent);
});
test('the frozen proposal example still runs with A and with the independent metric',()=>{
  const sample=read('FP-CONTRACT.md').replaceAll('\r','').split('\x60\x60\x60js\n').at(-1).split('\x60\x60\x60')[0];
  for(const geometry of [FP.geometry,null]) {
    const v=vm.runInNewContext(sample+'\n;[g.step(p,0,1),g.ray(player,scene,2.1).entity.id]',{FP:{game,geometry}});
    assert.ok(Math.abs(v[0].x-Math.tanh(.5))<1e-12);
    assert.equal(v[1],'s1');
  }
});
test('optional loopback server exposes the game only, with working GET, HEAD and correct media types',async t=>{
  const srv=server();srv.listen(0,'127.0.0.1');await once(srv,'listening');
  t.after(()=>new Promise(resolve=>{srv.close(resolve);srv.closeIdleConnections();}));
  const request=(file,method='GET')=>new Promise((resolve,reject)=>{
    const r=http.request({hostname:'127.0.0.1',port:srv.address().port,method,path:file},res=>{
      let value='';res.setEncoding('utf8');
      res.on('data',chunk=>{value+=chunk;});
      res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,value}));
    });
    r.on('error',reject);r.end();
  });
  const index=await request('/');
  assert.equal(index.status,200);
  assert.equal(index.value,read('index.html'));
  for(const file of ['index.html','play.html','supplement.html',...scripts,...styles]){
    const result=await request('/'+file+'?v=test','HEAD');
    assert.equal(result.status,200,file);
    assert.equal(result.headers['x-content-type-options'],'nosniff');
    assert.equal(result.value,'');
    const mime=file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html';
    assert.equal(result.headers['content-type'],mime+'; charset=utf-8');
  }
  for(const file of ['/tools/','/game.cjs','/vendor/snapshots.json','/docs/','/src/no-such-file.js','/tests/','/README.md'])
    assert.equal((await request(file)).status,404);
  assert.equal((await request('/play.html','POST')).status,404);
});
