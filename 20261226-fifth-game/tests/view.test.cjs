'use strict';
// node --test tests/view.test.cjs
// Pure geometry, a small in-memory Canvas double, and the copied native
// renderer's CPU oracle when available. This test never requests a GPU.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const file=name=>path.join(__dirname,'..',name);
require(file('src/view.js'));
require(file('src/motion.js'));
const hasNative=fs.existsSync(file('vendor/renderer.js'));
if (hasNative) require(file('vendor/renderer.js'));
const View=globalThis.FP.game.View, R=globalThis.FP.renderer;
const g=globalThis.FP.game.Motion.create(null);
const O={x:0,y:0}, PI=Math.PI;
const line={id:'sheet',a:{x:15/37,y:-16/37},b:{x:15/37,y:16/37}};
const basePlayer={p:O,yaw:0,pitch:0,eye:.62,radius:.095};
const device={id:'desk',p:g.step(O,0,.42),radius:.1,bottom:0,top:.82,
  interactive:true,solid:true,kind:'console',label:'仪器',code:'A3'};
function fixture(scene={},player={},settings={}) {
  return {player:{...basePlayer,...player},
    scene:{id:'test',revision:1,floor:0,ceiling:1.55,walls:[line],entities:[],lights:[],...scene},
    settings:{fov:74,brightness:1,quality:'medium',...settings},
    time:0,dt:1/60,flashlight:false,focusId:null};
}
function near(x,y,tolerance=1e-10) {
  assert.ok(Number.isFinite(x) && Number.isFinite(y) && Math.abs(x-y)<=tolerance,
    'expected '+x+' ≈ '+y+' ± '+tolerance);
}
function asPoint(p) {return Array.isArray(p)?{x:p[0],y:p[1]}:p;}
function random(seed) {
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
function sightAt(frame,x,y) {
  const {player,scene}=frame;
  const cp=Math.cos(player.pitch), sp=Math.sin(player.pitch);
  const f=cp-sp*y, up=sp+cp*y;
  return g.sight({...player,yaw:player.yaw-Math.atan2(x,f),
    pitch:Math.atan2(up,Math.hypot(f,x))},scene,scene.far??12);
}

test('classic script adds only FP.game.View and has no eager DOM dependency',()=>{
  const other={renderer:{a:1},world:{b:2},geometry:{c:3},game:{marker:77}};
  const box={FP:other};
  vm.runInNewContext(fs.readFileSync(file('src/view.js'),'utf8'),box);
  assert.equal(box.FP,other);
  assert.deepEqual([other.geometry.c,other.renderer.a,other.world.b,other.game.marker],[3,1,2,77]);
  assert.deepEqual(Object.keys(other.game).sort(),['View','marker']);
  assert.equal(other.game.View.version,'1.0.0');
});

test('wall depth, true arc texture coordinate and reverse orientation',()=>{
  const f=fixture();
  let a=View.trace(f);
  assert.equal(a.id,line.id);
  near(a.distance,Math.log(2)); near(a.u,.5); near(a.point.x,1/3);
  a=View.trace(f,-.8,0);
  near(a.distance,Math.acosh(25/16));
  near(a.u,Math.log(6)/(2*Math.log(3)));
  f.scene.walls=[{...line,a:line.b,b:line.a}];
  const reversed=View.trace(f,-.8,0);
  near(reversed.distance,a.distance); near(reversed.u,1-a.u);
  const endpoint=View.trace(f,16/15,0);
  near(endpoint.u,1);
  assert.equal(View.trace(f,16/15+1e-7,0),null);
});

test('height follows horizontal arc length, never the Klein chord fraction',()=>{
  const f=fixture({ceiling:5,walls:[{...line,bottom:2.119,top:2.121}]});
  const y=3/Math.log(4);
  const hit=View.trace(f,0,y);
  assert.equal(hit.id,line.id);
  near(hit.z,2.12);
  near(hit.distance,Math.hypot(Math.log(2),1.5));
  f.scene.walls[0].bottom=2.1201;
  assert.equal(View.trace(f,0,y).kind,'ceiling');
  f.scene.walls=[{...line,top:.35}];
  assert.equal(View.trace(f),null);
});

test('cylinder rim, cap, inside exit, hidden state and open wall',()=>{
  const f=fixture({entities:[device]});
  const d=View.trace(f);
  assert.equal(d.id,device.id); near(d.distance,.32);
  const tangent=Math.asin(Math.sinh(.1)/Math.sinh(.42));
  assert.equal(View.trace(f,Math.tan(tangent)).id,device.id);
  assert.equal(View.trace(f,Math.tan(tangent+1e-5)).id,line.id);
  f.scene.entities=[{...device,p:O}];
  near(View.trace(f).distance,.1);
  f.player.pitch=PI/2;
  const cap=View.trace(f);
  near(cap.z,.82); near(cap.distance,.2);
  f.player.pitch=-PI/2;
  assert.equal(View.trace(f).kind,'floor'); // tie at the bottom
  f.player.pitch=PI/2;
  f.scene.entities[0].hidden=true;
  assert.equal(View.trace(f).kind,'ceiling');
  f.player.pitch=0;
  f.scene.walls=[{...line,open:true},{...line,solid:false}];
  assert.equal(View.trace(f),null);
  f.scene.entities=[{...device,p:O,bottom:.11,top:.42}]; f.player.pitch=-PI/2;
  near(View.trace(f).distance,.2);
});

test('finite near/far, shifted floor and invalid input boundaries',()=>{
  const f=fixture({floor:3,ceiling:4,far:.5},{eye:.37});
  assert.equal(View.trace(f),null);
  f.player.pitch=-PI/2;
  near(View.trace(f).z,3); near(View.trace(f).distance,.37);
  f.player.pitch=0; f.scene.far=1;
  near(View.trace(f).z,3.37);
  assert.equal(View.trace(f,NaN),null);
  assert.equal(View.project(f,{x:1,y:0},2,640,360),null);
  assert.equal(View.project(f,{x:-.1,y:0},3.37,640,360),null);
  assert.throws(()=>View.trace(fixture({},{p:{x:1,y:0}})),RangeError);
  assert.throws(()=>View.trace(fixture({},{pitch:PI})),RangeError);
  assert.throws(()=>View.trace(fixture({ceiling:.6})),RangeError);
  assert.throws(()=>View.scan(f,9000,1,0),RangeError);
  assert.throws(()=>View.scan(f,31,12,12),RangeError);
});

test('nearly antipodal chart positions retain accurate long rays and texture phase',()=>{
  const origin={x:-.995,y:0}, center={x:.9948,y:0};
  const distance=2*(Math.atanh(.995)+Math.atanh(.9948));
  for (const length of [.002,.01,.1,.16]) {
    const a=g.step(center,PI/2,length), b=g.step(center,-PI/2,length);
    const f=fixture({walls:[{id:'rim',a,b}]},{p:origin});
    const hit=View.trace(f);
    near(hit.distance,distance,1e-11);near(hit.u,.5,1e-10);
    f.scene.entities=[{...device,p:center,radius:length}];
    near(View.trace(f).distance,distance-length,1e-11);
  }
});

test('asymmetric pitched rows, seam coverage and pixel-centre reprojection',()=>{
  const walls=[];
  const q=i=>g.step(O,2*PI*i/13,1.53);
  for (let i=0;i<13;i++) walls.push({id:'w'+i,a:q(i),b:q(i+1),
      bottom:i%3===0?.19:0,top:i%4===0?1.27:1.55});
  const entities=[device,{...device,id:'low',p:g.step(O,-.45,.51),top:.39}];
  const f=fixture({walls,entities},{p:{x:-.18,y:.025},yaw:-.16,pitch:.61},{fov:98});
  let maxDistance=0,maxPixels=0;
  for (const [w,h] of [[103,59],[31,87],[92,40]]) {
    const step=2*Math.tan(f.settings.fov*PI/360)/h;
    for (let j=0;j<h;j+=4) {
      const row=View.scan(f,w,h,j);
      for (let i=0;i<w;i++) {
        const a=row[i], b=sightAt(f,(i+.5-w/2)*step,(h/2-j-.5)*step);
        assert.equal(a?.id,b?.id,'row '+j+' pixel '+i);
        if (!a) continue;
        maxDistance=Math.max(maxDistance,Math.abs(a.distance-b.distance));
        const p=View.project(f,a.point,a.z,w,h);
        maxPixels=Math.max(maxPixels,Math.hypot(p.x-i-.5,p.y-j-.5));
      }
    }
  }
  assert.ok(maxDistance<1e-10);
  assert.ok(maxPixels<1e-8);
});

test('5,000 seeded product rays agree with independent Motion.sight',t=>{
  const rnd=random(0x5ad);
  const position=(limit=.82)=>{
    const a=rnd()*6.283,r=Math.sqrt(rnd())*limit;
    return {x:r*Math.cos(a),y:r*Math.sin(a)};
  };
  let maxDistance=0,maxPoint=0;
  const counts={};
  for (let i=0;i<100;i++) {
    const player={p:position(.97),yaw:rnd()*6.28,pitch:(rnd()-.5)*PI,eye:.33+rnd()*.45};
    const walls=Array.from({length:8},(_,j)=>({id:'w'+j,a:position(),b:position(),
      bottom:rnd()<.5?0:rnd()*.58,top:rnd()<.5?1.55:.62+rnd()*.9}));
    const entities=Array.from({length:6},(_,j)=>({id:'e'+j,
      p:j<1?g.step(player.p,rnd()*6.28,rnd()*.25):position(),radius:.05+rnd()*.2,
      bottom:rnd()*.45,top:.51+rnd()*.85,interactive:true}));
    const f=fixture({walls,entities},player);
    for (let j=0;j<50;j++) {
      const x=(rnd()-.5)*3.4,y=(rnd()-.5)*2.1;
      const a=View.trace(f,x,y),b=sightAt(f,x,y);
      assert.equal(a?.id,b?.id,'sample '+(i*50+j));
      const kind=a?.kind??'none';
      counts[kind]=(counts[kind]||0)+1;
      if (!a) continue;
      maxDistance=Math.max(maxDistance,Math.abs(a.distance-b.distance));
      maxPoint=Math.max(maxPoint,g.distance(a.point,b.point));
    }
  }
  assert.deepEqual(Object.keys(counts).sort(),['ceiling','entity','floor','none','wall']);
  assert.ok(maxDistance<1e-8); assert.ok(maxPoint<1e-8);
  t.diagnostic(JSON.stringify({maxDistance,maxPoint,counts}));
});

function mockDOM() {
  const box={clientWidth:120,clientHeight:72,children:[],image:null,ownerDocument:{
    createElement(name) {
      assert.equal(name,'canvas');
      const events=new Map();
      const context={
        createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),
        putImageData:b=>{box.image=b;}
      };
      return {style:{},width:300,height:150,getContext:t=>t==='2d'?context:null,
        addEventListener:(tag,f)=>events.set(tag,f),
        removeEventListener:tag=>events.delete(tag),
        dispatch:tag=>events.get(tag)?.({preventDefault(){}})};
    }},
    appendChild(el) {this.children.push(el);el.parentNode=this;},
    removeChild(el) {this.children.splice(this.children.indexOf(el),1);el.parentNode=null;}
  };
  return box;
}
function brightness(box) {
  const data=box.image.data;
  let sum=0;
  for (let i=0;i<data.length;i+=4) {
    assert.equal(data[i+3],255);
    sum+=data[i]+data[i+1]+data[i+2];
  }
  return sum;
}

test('software frame, settings, resizing, rewinds and teardown without browser globals',()=>{
  const box=mockDOM(),v=View.create(box,{backend:'canvas',adaptive:false});
  const f=fixture({entities:[device],lights:[{p:O,radius:1.4,z:1.25,intensity:.71,color:'#a7eed1'}]});
  const before=JSON.stringify(f);
  v.render(f);
  assert.equal(v.source,'canvas');
  assert.equal(v.stats.width,120); assert.equal(v.stats.height,72);
  assert.equal(JSON.stringify(f),before);
  const normal=brightness(box);
  f.flashlight=true; v.render(f);
  assert.ok(brightness(box)>normal);
  f.flashlight=false; f.settings.highContrast=true; v.render(f);
  assert.ok(brightness(box)>normal);
  f.settings.highContrast=false; f.settings.reducedMotion=true; v.render(f);
  const freeze=Buffer.from(box.image.data);
  f.time=3.8; v.render(f);
  assert.ok(freeze.equals(Buffer.from(box.image.data)));
  f.scene={...f.scene,entities:[{...device,hidden:true}]};
  v.render(f); assert.equal(View.trace(f).id,line.id);
  assert.ok(!freeze.equals(Buffer.from(box.image.data)));
  v.resize(96,54,2); v.render(f);
  assert.equal(v.stats.width,192); assert.equal(v.stats.height,108);
  v.resize(0,0,1); v.render(f); assert.equal(v.stats.width,192);
  v.resize(2048,1536,4); f.settings.quality='low'; v.render(f);
  assert.ok(v.stats.width*v.stats.height<84000);
  assert.equal(box.children.length,1);
  v.destroy(); v.destroy(); v.render(f);
  assert.equal(box.children.length,0);
  assert.equal(v.stats.width,0);
});

test('floor ink follows geodesics, not device overlays, and responds to marks',()=>{
  const box=mockDOM(),v=View.create(box,{backend:'canvas'});
  const f=fixture({walls:[]},{pitch:-PI/2});
  v.render(f); const blank=Buffer.from(box.image.data);
  f.scene.marks=[
    {type:'circle',center:O,radius:.24,style:'chain',link:PI/16},
    {type:'geodesic',a:{x:0,y:-.12},b:{x:0,y:.12},style:'scale'},
    {type:'geodesic',a:{x:-.21,y:.13},b:{x:.21,y:-.15},style:'wire'},
    {type:'geodesic',a:{x:-.11,y:-.12},b:{x:.1,y:-.12},style:'seam'}
  ];
  v.render(f);
  let changed=0;
  for (let i=0;i<blank.length;i+=4) if (blank[i]!==box.image.data[i]) changed++;
  assert.ok(changed>120 && changed<blank.length/8);
  const ink=Buffer.from(box.image.data);
  f.scene.entities=[{...device,p:O,top:.33}];f.scene.revision++;v.render(f);
  assert.ok(!ink.equals(Buffer.from(box.image.data)));
  v.destroy();
});

test('a narrow spotlight follows the product logarithm including the lamp elevation',()=>{
  const box=mockDOM(),v=View.create(box,{backend:'canvas',adaptive:false});
  v.resize(1,1);
  const lamp={p:g.step(O,.8*PI,.88),z:.97,intensity:1.6,radius:2.25,
    shadow:false,fixture:false,color:'#ffefac'};
  const target={x:1/3,y:0};
  const yaw=g.bearing(lamp.p,target);
  const pitch=Math.atan2(basePlayer.eye-lamp.z,g.distance(lamp.p,target));
  const bearingOnChart=Math.atan2(-lamp.p.y,target.x-lamp.p.x);
  const spot={yaw,pitch,angle:.035,inner:.01};
  function power(cone) {
    const lights=cone===false?[]:[{...lamp,spot:cone}];
    v.render(fixture({lights}));
    return brightness(box);
  }
  const ambient=power(false),full=power(null);
  assert.ok(full>ambient+80);
  assert.equal(power(spot),full);
  assert.equal(power({...spot,yaw:bearingOnChart}),ambient);
  assert.equal(power({...spot,pitch:0}),ambient);
  const penumbra=power({...spot,pitch:pitch+.022});
  assert.ok(penumbra>ambient && penumbra<full);
  assert.ok(power({...spot,angle:Infinity,inner:-1})>ambient);
  v.destroy();
});

test('renderer protocol, same-revision branch restore and context-loss replacement',()=>{
  const box=mockDOM(),calls={resize:[],scene:[],highlight:[],dispose:0,render:[]};
  const renderer={version:'1.0.0',create(canvas,options) {
    assert.equal(options.curvature,-1);
    return {
      resize:(w,h,dpr)=>calls.resize.push([w,h,dpr]),
      setScene:s=>calls.scene.push(s),
      highlight:id=>calls.highlight.push(id),
      render(camera,params) {calls.render.push([camera,params]);return {faces:47};},
      dispose:()=>calls.dispose++
    };
  }};
  const v=View.create(box,{renderer});
  assert.equal(v.source,'FP.renderer');
  const f=fixture({floor:.2,ceiling:1.75,entities:[device],far:3.8});
  f.flashlight=true;
  f.focusId='desk'; f.settings.reducedMotion=true; f.time=83;
  v.resize(320,181,1.5); v.render(f); v.render(f);
  assert.deepEqual(calls.resize.at(-1),[320,181,1.5]);
  assert.deepEqual(calls.highlight,['desk']);
  assert.equal(calls.scene.length,1);
  assert.equal(calls.scene[0].curvature,-1);
  assert.equal(v.stats.native.faces,47);
  const [c,p]=calls.render.at(-1);
  near(c.eyeHeight,.82); near(c.fov,74*PI/180);
  assert.equal(p.time,0); assert.equal(p.options.flashlight,true); assert.equal(p.options.far,3.8);
  assert.equal(p.options.volumeSamples,0);
  v.render({...f,settings:{quality:'high'}});
  assert.equal(calls.render.at(-1)[1].options.volumeSamples,8);
  v.render({...f,settings:{quality:'high',volumeSamples:13,anisotropy:.37}});
  assert.equal(calls.render.at(-1)[1].options.volumeSamples,13);
  near(calls.render.at(-1)[1].options.anisotropy,.37);
  v.render({...f,settings:{quality:'high',volumeSamples:32,anisotropy:-2}});
  assert.equal(calls.render.at(-1)[1].options.volumeSamples,16);
  near(calls.render.at(-1)[1].options.anisotropy,-.85);
  v.render({...f,settings:{quality:'low',volumeSamples:9}});
  assert.equal(calls.render.at(-1)[1].options.volumeSamples,0);
  const clone=JSON.parse(JSON.stringify(f));
  v.render(clone);
  assert.equal(calls.scene.length,1);
  clone.scene={...clone.scene,walls:[{...line,open:true}]};
  v.render(clone);
  assert.equal(calls.scene.length,2);
  assert.ok(calls.scene.at(-1).walls.length>0);
  assert.ok(calls.scene.at(-1).walls.every(w=>w.id==='desk'));
  const glCanvas=box.children[0];
  const invalid={...f,player:{...f.player,yaw:NaN}};
  assert.throws(()=>v.render(invalid),RangeError);
  assert.throws(()=>v.sight(invalid),RangeError);
  assert.equal(v.source,'FP.renderer');
  assert.equal(v.reason,'');
  assert.equal(box.children[0],glCanvas);
  assert.equal(calls.dispose,0);
  glCanvas.dispatch('webglcontextlost'); v.render(f);
  assert.equal(v.source,'canvas');
  assert.match(v.reason,/WebGL2/);
  assert.equal(calls.dispose,1);
  assert.equal(box.children.length,1);
  assert.notEqual(box.children[0],glCanvas);
  assert.ok(brightness(box)>0);
  v.destroy();
});

test('unsupported version, failed setup and rejected scene all preserve a playable image',()=>{
  for (const renderer of [
    {version:'3.0.0',create() {throw new Error('must not run');}},
    {version:'1.0.0',create() {throw new Error('no GL');}},
    {version:'1.0.0',create() {return {resize(){},render(){},setScene(){throw new Error('scene');}};}}
  ]) {
    const box=mockDOM(),v=View.create(box,{renderer,backend:'webgl'});
    v.render(fixture());
    assert.equal(v.source,'canvas'); assert.ok(v.reason);
    assert.equal(box.children.length,1);
    assert.ok(brightness(box)>0);
    v.destroy();
  }
});

test('same-version annular masks are checked before native GPU allocation',()=>{
  let created=0;
  const renderer={version:'1.0.0',
    prepare:()=>({castRay:()=>({id:'probe'})}),
    create() {created++;return {resize(){},setScene(){},render(){}};}
  };
  const box=mockDOM(),broken=View.create(box,{renderer});
  assert.equal(created,0);
  assert.equal(broken.source,'canvas');
  assert.match(broken.reason,/圆孔/);
  broken.render(fixture());assert.ok(brightness(box)>0);
  broken.destroy();
  if (hasNative) {
    const intact=View.create(box,{renderer:{...renderer,prepare:R.prepare}});
    assert.equal(intact.source,'FP.renderer');
    assert.equal(created,1);intact.destroy();
  }
});

test('sparse scene records, invalid radii and implicit room extents agree between adapters',()=>{
  const box=mockDOM(),v=View.create(box,{backend:'canvas'});
  const f=fixture({floor:2,ceiling:undefined,
    entities:[null,{...device,id:'bad',radius:Infinity},
      {...device,id:'zero',bottom:2.2,top:2.1},{...device,bottom:undefined,top:undefined}],
    walls:[null,{...line,portal:'desk'},{...line,id:'zero',b:line.a},
      {...line,id:'backwards',bottom:3,top:2},{...line,id:'outside',b:{x:1,y:0}}],
    lights:[null,{shadow:true,p:O,radius:Infinity,intensity:.8},
      {p:O,radius:1.44,intensity:.7,z:3.32}],marks:[null]},
    {eye:1.1});
  assert.equal(View.trace(f)?.id,'desk');
  assert.equal(View.traceVisual(f)?.id,'desk');
  const native=View.nativeScene(f.scene);
  assert.equal(native.lights.length,1);assert.equal(native.lights[0].shadow,true);
  assert.ok(native.walls.every(w=>['sheet','desk','ceiling'].includes(w.id)));
  assert.ok(native.cylinders.some(c=>c.id==='desk'));
  if (hasNative) {
    const hit=R.prepare(native).castRay({position:O,eyeHeight:3.1},[1,0,0]);
    assert.equal(hit.id,'desk');near(hit.distance,View.traceVisual(f).distance);
  }
  v.render(f);assert.ok(brightness(box)>0);
  assert.equal(v.sight(f,'5'),null);
  assert.equal(View.project(f,line.a,3.1,Infinity,1080),null);
  v.destroy();
});

test('native transfer keeps apparatus inside activation cylinders and preserves ghost identities',()=>{
  const f=fixture({
    walls:[line,{...line,id:'removed',open:true},{...line,id:'ornament',solid:false}],
    entities:[device,{...device,hidden:true,id:'gone'},
      {...device,id:'ghost',p:{x:-.34,y:.55},ghost:true}]
  });
  const source=View.nativeScene(f.scene);
  assert.ok(source.walls.length>1);
  assert.ok(source.walls.filter(w=>!w.data?.part).every(w=>w.id===line.id));
  for (const id of ['desk','ghost']) {
    const e=f.scene.entities.find(e=>e.id===id);
    checkEnvelope(source,e);
  }
  for (const p of [...source.walls,...source.cylinders,...source.planes])
    assert.ok(!['gone','removed','ornament'].includes(p.id));
});

function checkEnvelope(source,e) {
  const all=[...source.cylinders,...source.walls,...source.planes].filter(p=>p.id===e.id);
  assert.ok(all.length>4,e.id+' model pieces');
  assert.ok(all.some(p=>p.bottom===e.bottom && p.radius===e.radius),e.id+' base plate');
  const top=Math.max(...all.map(p=>p.top??p.z));
  near(top,e.top);
  for (const part of all) {
    assert.equal(part.data.ghost,!!e.ghost);
    assert.equal(part.interactive,!!e.interactive);
    assert.ok((part.bottom??part.z)>=e.bottom-1e-10);
    assert.ok((part.top??part.z)<=e.top+1e-10);
    if (part.position) assert.ok(g.distance(e.p,part.position)+part.radius<=e.radius+1e-9,e.id);
    else for (const p of part.vertices||[part.a,part.b])
      assert.ok(g.distance(e.p,asPoint(p))<=e.radius+1e-9,e.id);
  }
}

test('native drawing sheet approximates circular inlays with a bounded radial error',()=>{
  for (const radius of [.13,Math.log(2),2*Math.log(2),3*Math.log(2)]) {
    const f=fixture({walls:[],marks:[{type:'circle',center:O,radius,style:'chain',link:3*PI/8}]});
    const src=View.nativeScene(f.scene);
    const rings=src.planes.filter(p=>p.material==='fpChain');
    assert.ok(rings.length>=20);
    for (const q of rings) {
      const [a,b,c,d]=q.vertices.map(asPoint);
      const outer=g.distance(O,g.lerp(c,d,.5));
      const inner=g.distance(O,g.lerp(a,b,.5));
      near(g.distance(O,a),radius-.008);
      near(g.distance(O,d),radius+.008);
      assert.ok(radius+.008-outer<=.0012+1e-10);
      assert.ok(radius-.008-inner<=.0012+1e-10);
    }
    if (hasNative) assert.ok(R.prepare(src).faceCount>=rings.length*2);
  }
});

test('native 1.x CPU oracle matches software rays through split surfaces and floor', {skip:!hasNative},t=>{
  require(file('src/calibration.js'));
  const camp=globalThis.FP.game.Calibration.create(g);
  const rnd=random(0xc0ffee);
  let max=0,count=0;
  for (const chapter of ['relay','rule']) {
    const state=camp.start(chapter), scene=camp.scene(state), spawn=camp.spawn(state);
    const prepared=R.prepare(View.nativeScene(scene));
    const player={...basePlayer,...spawn}, f=fixture(scene,player);
    const camera={position:player.p,eyeHeight:player.eye+scene.floor,yaw:player.yaw,pitch:player.pitch};
    for (let i=0;i<280;i++) {
      const yaw=rnd()*2*PI,pitch=(rnd()-.5)*PI;
      const dir=[Math.cos(pitch)*Math.cos(yaw),Math.cos(pitch)*Math.sin(yaw),Math.sin(pitch)];
      const hit=prepared.castRay(camera,dir,{near:.0002,far:12,
        filter:face=>!String(face.id).startsWith('@ground/')});
      const gold=View.traceVisual({...f,player:{...player,yaw,pitch}});
      assert.equal(hit?.id,gold?.id,chapter+' ray '+i);
      if (!hit) continue;
      max=Math.max(max,Math.abs(hit.distance-gold.distance));
      count++;
    }
  }
  assert.equal(count,560); assert.ok(max<1e-9);
  t.diagnostic(JSON.stringify({matchedRays:count,maxDistance:max}));
});

test('periodic cover preserves nearest horizontal planes around both seam sides', {skip:!hasNative},()=>{
  const f=fixture({walls:[],floor:0,ceiling:.56,quotient:{period:2},far:3.8},{eye:.21});
  const prepared=R.prepare(View.nativeScene(f.scene));
  for (const u of [-.99995,.99995,1.00004,-1.00004]) {
    const p={x:Math.tanh(u*.5),y:0};
    for (const sign of [-1,1]) {
      const ground=prepared.castRay({position:p,eyeHeight:.21},[0,0,sign]);
      assert.equal(ground.id,sign===1?'ceiling':'floor');
      near(ground.distance,sign===1 ? .35 : .21);
    }
  }
});

test('conservative row bounds and convex slice clipping retain every thin-beam hit',()=>{
  const axis=.371;
  const beam=(name,d,angle,r,a,b)=>{
    const center=g.step(O,axis,d),heading=g.transport(O,center,axis)+angle;
    return {id:name,a:g.step(center,heading,r),b:g.step(center,heading+PI,r),bottom:a,top:b};
  };
  const scene={walls:[beam('thin',.17,.685,1.81,.851,.877),beam('low',.28,1.27,1.2,.054,.13)]};
  let count=0,hits=0;
  for (const pitch of [-PI/2,-1.16,-.45,-.01,.58,1.24,PI/2]) {
    const f=fixture(scene,{pitch,yaw:axis+.34},{fov:119});
    for (let j=0;j<67;j+=3) {
      const direct=View.scan(f,137,67,j), clipped=View.scan(f,137,67,j,true);
      for (let i=0;i<direct.length;i++) {
        assert.equal(clipped[i]?.id,direct[i]?.id);
        if (direct[i]) near(clipped[i].distance,direct[i].distance);
        if (direct[i]?.kind==='wall') hits++;
        count++;
      }
    }
  }
  assert.ok(count>20000 && hits>100);
});

test('a non-blocking box enclosing the eye still has a visible exit lid',()=>{
  const e={...device,p:O,solid:false,kind:'document'};
  const f=fixture({entities:[e]},{pitch:PI/2,eye:.42});
  const hit=View.traceVisual(f);
  assert.equal(hit.id,e.id);
  near(hit.z,.918*e.top);
  if (hasNative) {
    const b=R.prepare(View.nativeScene(f.scene)).castRay({position:O,eyeHeight:.42},[0,0,1]);
    near(hit.distance,b.distance);
  }
});

test('indexed brass dial is a true circle in wall arc and vertical height',()=>{
  const e={...device,id:'lever0',kind:'switch',radius:.043,top:.233,adjustment:7,detents:12};
  const f=fixture({id:'r3',walls:[],entities:[e],ceiling:.56},{eye:.21});
  const source=View.nativeScene(f.scene), prepared=hasNative?R.prepare(source):null;
  const dial=source.walls.find(w=>w.id===e.id && w.material==='brass' && w.annulus);
  assert.ok(dial?.annulus.inner>0);
  assert.equal(source.walls.filter(w=>w.annulus && w.material==='fpRed').length,1);
  const middle=g.lerp(dial.a,dial.b,.5), az=g.bearing(middle,dial.b);
  const origin=g.step(middle,az-PI/2,.28), eye=.5*(dial.bottom+dial.top);
  const expected=.94*dial.annulus.outer;
  for (let j=0;j<16;j++) {
    const a=2*PI*j/16, u=expected*Math.cos(a), z=expected*Math.sin(a);
    const p=g.step(middle,u>=0?az:az+PI,Math.abs(u)), target=g.distance(origin,p);
    const yaw=g.bearing(origin,p), pitch=Math.atan2(z,target);
    f.player={...f.player,p:origin,eye,yaw,pitch};
    const ray=View.traceVisual(f);
    assert.equal(ray.id,e.id);
    near(ray.distance,Math.hypot(target,z));
    near(ray.z,eye+z);
    if (prepared) {
      const b=prepared.castRay({position:origin,eyeHeight:eye},cameraDirection(f.player,0,0));
      near(ray.distance,b.distance);
    }
  }
});

// The activation body is deliberately forgiving. A physical sightline can
// pass through the inspection window where an interaction would select it.
test('rangefinder reports real support surfaces and the floor beneath paint',()=>{
  const rig={...device,id:'front',kind:'switch',axis:PI/2,radius:.064,top:.255,adjustment:3};
  const f=fixture({id:'r0',ceiling:.56,entities:[rig],
    marks:[{type:'geodesic',a:{x:-.13,y:0},b:{x:.12,y:0},style:'scale'}]},{eye:.21});
  assert.equal(View.trace(f).id,'front');
  assert.equal(View.traceVisual(f).id,line.id);
  near(View.traceVisual(f).distance,Math.log(2));
  for (const backend of hasNative?['canvas','webgl']:['canvas']) {
    let prepared;
    const renderer={version:'1.0.0',create:()=>({
      resize(){},render(){},setScene(scene){prepared=R.prepare(scene);},
      castRay:(camera,dir,options)=>prepared.castRay(camera,dir,options)
    })};
    const box=mockDOM(), v=View.create(box,{backend,renderer,adaptive:false});
    f.player.pitch=0; v.render(f);
    assert.equal(v.sight(f,.5),null);
    const hit=v.sight(f);
    assert.equal(hit.kind,'wall');assert.equal(hit.id,'sheet');
    near(hit.distance,Math.log(2));
    f.player.pitch=Math.atan2(-.082,.42);
    const h=v.sight(f);
    assert.equal(h.kind,'entity');assert.equal(h.id,'front');
    assert.ok(h.distance>View.trace(f).distance+.01);
    near(h.distance,View.traceVisual(f).distance);
    f.player.pitch=-PI*.5;
    const floor=v.sight(f);
    assert.equal(floor.kind,'floor');near(floor.z,0);near(floor.distance,.21);
    assert.equal(v.source,backend==='canvas'?'canvas':'FP.renderer');
    v.destroy(); assert.equal(v.sight(f),null);
  }
});

const hasField=['tests/journey.cjs','vendor/world.js','src/world-adapter.js']
  .every(name=>fs.existsSync(file(name)));
let chapters;
function loadChapters() {
  if (!chapters) {
    const {walk,field}=require(file('tests/journey.cjs'));
    const {saves}=walk();
    const s=field();
    chapters=saves.map(payload=>{
      s.restore(payload);
      return fixture(s.scene,{...s.player});
    });
  }
  return chapters;
}
function cameraDirection(player,x,y) {
  const cp=Math.cos(player.pitch),sp=Math.sin(player.pitch);
  const cy=Math.cos(player.yaw),sy=Math.sin(player.yaw);
  const f=cp-sp*y;
  return [cy*f+sy*x,sy*f-cy*x,sp+cp*y];
}

test('real chapters preserve device envelopes, support surfaces and clipped ray rows',
  {skip:!(hasField && hasNative)},t=>{
  const w=33,h=19,step=2*Math.tan(37*PI/180)/h;
  let compared=0,maxDistance=0,maxPoint=0,devices=0;
  const classes=new Set();
  for (const f of loadChapters()) {
    const {scene,player}=f, source=View.nativeScene(scene);
    for (const e of scene.entities) if (!e.hidden) {checkEnvelope(source,e);devices++;}
    const oracle=R.prepare(source);
    const cam={position:player.p,eyeHeight:player.eye+scene.floor,yaw:player.yaw,pitch:player.pitch};
    for (const j of [0,6,8,9,10,12,18]) {
      const row=View.scan(f,w,h,j,true), y=(h*.5-j-.5)*step;
      for (let i=0;i<w;i++) {
        const dir=cameraDirection(player,(i+.5-w*.5)*step,y);
        const a=row[i], b=oracle.castRay(cam,dir,{near:.0002,far:scene.far||12,
          filter:face=>!String(face.id).startsWith('@ground/')});
        compared++;
        assert.equal(a?.id,b?.id,scene.id+' '+i+','+j);
        if (!a) continue;
        classes.add(a.kind);
        maxDistance=Math.max(maxDistance,Math.abs(a.distance-b.distance));
        maxPoint=Math.max(maxPoint,g.distance(a.point,asPoint(b.position)));
      }
    }
  }
  assert.equal(compared,1848);
  assert.deepEqual([...classes].sort(),['ceiling','entity','floor','wall']);
  assert.ok(maxDistance<1e-8 && maxPoint<1e-8);
  t.diagnostic(JSON.stringify({compared,devices,maxDistance,maxPoint}));
});

test('periodic apparatus, cap frames, wall UVs and luminaires agree after either deck shift',
  {skip:!hasField},t=>{
  const f=loadChapters()[7],n=View.nativeScene(f.scene),period=f.scene.quotient.period;
  const charts=globalThis.FP.game.Charts;
  const positions=p=>(p.vertices??(p.position?[p.position]:[p.a,p.b])).map(asPoint);
  const key=(p,d=0)=>JSON.stringify([
    String(p.id).replace(/^@-?\d+\//,'').replace(/^@ground\/\d+$/,'ground'),
    p.bottom,p.top,p.z,p.material,p.gain,p.castShadow,
    positions(p).map(v=>{
      const q=d?charts.shift(v,d):v;
      return [Math.round(q.x*1e8),Math.round(q.y*1e8)];
    })
  ]);
  const phase=(p,d)=>-2*Math.atan2(Math.tanh(d*.5)*p.y,1+Math.tanh(d*.5)*p.x);
  let pairs=0,maxPoint=0,maxAngle=0;
  for (const parts of [n.walls,n.cylinders,n.planes]) {
    const catalog=new Map(parts.map(p=>[key(p),p]));
    for (const a of parts) {
      const points=positions(a);
      if (Math.abs(charts.longitude(points[0]))>=1.5*period-.01) continue;
      for (const d of [-period,period]) {
        const b=catalog.get(key(a,d));
        assert.ok(b,'missing lifted part '+a.id);
        const moved=positions(b);
        for (let i=0;i<points.length;i++)
          maxPoint=Math.max(maxPoint,g.distance(charts.shift(points[i],d),moved[i]));
        const anchor=asPoint(a.anchor||a.position||a.a);
        const ref=asPoint(b.anchor||b.position||b.a);
        maxPoint=Math.max(maxPoint,g.distance(charts.shift(anchor,d),ref));
        const yawA=a.a?g.bearing(asPoint(a.a),asPoint(a.b)):a.yaw;
        const yawB=b.a?g.bearing(asPoint(b.a),asPoint(b.b)):b.yaw;
        maxAngle=Math.max(maxAngle,Math.abs(g.wrap(yawB-yawA-phase(anchor,d))));
        pairs++;
      }
    }
  }
  assert.ok(pairs>300 && maxPoint<1e-8 && maxAngle<1e-7);
  const shadows=n.lights.filter(l=>l.shadow);
  assert.equal(shadows.length,5);
  for (const l of shadows) near(l.position.y,0);
  for (let j=1;j<shadows.length;j++) near(g.distance(shadows[j-1].position,shadows[j].position),period);
  t.diagnostic(JSON.stringify({pairs,maxPoint,maxAngle}));
});

test('deck translations rotate off-axis spotlight and shadow frames independently',
  {skip:!hasField},()=>{
  const f=loadChapters()[7],charts=globalThis.FP.game.Charts,period=f.scene.quotient.period;
  const p=globalThis.FP.world.survey.fermi(.26,-.45);
  const spec={yaw:.38,pitch:-.47,angle:.36,inner:.19},shadowYaw=-.41;
  const axis=g.step(p,spec.yaw,.1), grid=g.step(p,shadowYaw,.1);
  const lights=[-1,0,1].map(sheet=>({
    id:'lamp'+sheet,p:charts.shift(p,period*sheet),sheet,spot:spec,shadowYaw,
    z:.42,shadow:true,fixture:false,radius:.89,intensity:.91,scatter:1.6,haze:.43
  }));
  const native=View.nativeScene({...f.scene,walls:[],entities:[],marks:[],lights});
  assert.equal(native.lights.length,3);
  if (hasNative) assert.ok(R.prepare(native).faceCount>0);
  for (let j=0;j<3;j++) {
    const m=native.lights[j],d=(j-1)*period;
    near(g.wrap(m.spot.yaw-g.bearing(m.position,charts.shift(axis,d))),0);
    near(g.wrap(m.shadowYaw-g.bearing(m.position,charts.shift(grid,d))),0);
    near(m.spot.angle,spec.angle);near(m.spot.inner,spec.inner);
    near(m.spot.pitch,spec.pitch);near(m.scatter,1.6);near(m.haze,.43);
  }
});

test('shared r7 light scores dominate unmatched copies across the entire gluing line',
  {skip:!hasField},t=>{
  const f=loadChapters()[7],charts=globalThis.FP.game.Charts;
  const s=f.scene,L=s.quotient.period,eye=s.floor+f.player.eye;
  const margins=[];
  for (const gpu of [true,false]) {
    const list=gpu?View.nativeScene(s).lights:s.lights;
    const budget=gpu?12:8;
    let margin=Infinity;
    for (const seam of [-L*.5,L*.5]) {
      const common=[],unmatched=[];
      for (const l of list) {
        const p=gpu?l.position:l.p,range=gpu?l.range:l.radius;
        const u=charts.longitude(p)-seam;
        const v=Math.asinh(2*p.y/(1-p.x*p.x-p.y*p.y));
        // cosh h = A cosh t - B sinh t has a unique minimum.
        // Cosine-hyperbolic and inverse-cosh are both monotone for h>=0.
        const A=Math.cosh(v)*Math.cosh(u),B=Math.sinh(v);
        const h=t=>Math.acosh(Math.max(1,A*Math.cosh(t)-B*Math.sinh(t)));
        const lo=h(Math.max(-1,Math.min(1,Math.atanh(B/A))));
        const hi=Math.max(h(-1),h(1)),dz=l.z-eye;
        // The B snapshot's chooseLights score and the software light score
        // are monotone nonincreasing in h. Ignore the common CPU factor /255.
        function score(d) {
          if (gpu) {
            const r2=d*d+dz*dz;
            if (r2>=(s.far+range)**2) return 0;
            return l.intensity/(.15+r2)*(d>1e-5?d/Math.sinh(d):1);
          }
          return Math.min(8,l.intensity)/(1+(2*(Math.cosh(d)-1)+dz*dz)/(range*range));
        }
        if (Math.abs(u)<2*L) common.push(score(hi));
        else unmatched.push(score(lo));
      }
      assert.equal(common.length,12);
      assert.equal(unmatched.length,3);
      const floor=common.sort((a,b)=>b-a)[budget-1];
      const ceiling=Math.max(...unmatched);
      assert.ok(floor>ceiling,'an unmatched light can displace a shared lamp');
      margin=Math.min(margin,floor/ceiling);
    }
    margins.push({budget,margin});
  }
  t.diagnostic(JSON.stringify(margins));
});

test('seam colour continuity under tilted views, flashlight, nearby labels and service pipes',
  {skip:!hasField},t=>{
  const f=loadChapters()[7], charts=globalThis.FP.game.Charts;
  const period=f.scene.quotient.period;
  const fermi=globalThis.FP.world.survey.fermi;
  const box=mockDOM(), v=View.create(box,{backend:'canvas',adaptive:false});
  v.resize(320,180);
  let count=0,max=0,sum=0;
  for (const [offset,yaw,pitch,quality='medium'] of [
    [.21,0,-.075],[-.32,-3.1,.13],[.17,1.56,.4],[.17,-1.5,-.6],
    [0,-2.5,1.4],[.23,2.3,-1.35],[-.3,.1,.03,'low']
  ]) {
    const player={...f.player,p:fermi(period*.5,offset),yaw,pitch};
    const a={...f,player,flashlight:true,settings:{...f.settings,quality}};
    const b={...a,player:charts.shiftPlayer(player,-period)};
    v.render(a); const first=Buffer.from(box.image.data);
    v.render(b); const other=box.image.data;
    for (let i=0;i<first.length;i++) if ((i&3)!==3) {
      const e=Math.abs(first[i]-other[i]);sum+=e;max=Math.max(max,e);count++;
    }
  }
  v.destroy();
  assert.ok(max<=4 && sum/count<.005,'max '+max+' mean '+sum/count);
  t.diagnostic(JSON.stringify({count,max,mean:sum/count}));
});

