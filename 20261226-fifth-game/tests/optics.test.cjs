'use strict';
// D integration. All poses come from a replay, followed by the player's own G.
// B is used through its public CPU ray oracle, without WebGL or a browser.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {field,go,walk,view,execute}=require('./journey.cjs');
const game=require('../game.cjs');
const V=game.View,B=FP.renderer;
const {PI,cos,sin,abs,hypot,atan2}=Math;
const W=1280,H=720,fov=72,T=Math.tan(fov*PI/360);
const near=(a,b,tol=2e-10,label='')=>assert.ok(abs(a-b)<=tol,label+' '+a+' vs '+b);
const entries=new Map();
function start(room){
  if(!entries.size){
    const hook=s=>{if(!entries.has(s.scene.id))entries.set(s.scene.id,s.snapshot());};
    hook(field());
    walk({collect:[0,1,2,3,4,5,6,7],notes:true,hook});
    assert.deepEqual([...entries.keys()].sort(),Object.keys(FP.world.rooms).sort());
  }
  const s=field();
  s.restore(entries.get(room));s.drain();
  return s;
}

// Independent hyperboloid log followed by perspective. Boost the standard
// x,y tangent axes at (0,0,1) by the unique radial boost taking it to P.
function projected(player,zEye,point,z){
  function lift(p){
    const k=2/(1-p.x*p.x-p.y*p.y);
    return [k*p.x,k*p.y,k-1];
  }
  const P=lift(player.p),Q=lift(point);
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]-a[2]*b[2];
  const U=[1+P[0]*player.p.x,P[1]*player.p.x,P[0]];
  const V=[P[0]*player.p.y,1+P[1]*player.p.y,P[1]];
  const u=dot(U,Q),v=dot(V,Q),sh=hypot(u,v);
  const d=Math.asinh(sh),scale=sh===0?1:d/sh;
  const {yaw:a,pitch:b}=player;
  const f=(u*cos(a)+v*sin(a))*scale,r=(u*sin(a)-v*cos(a))*scale,h=z-zEye;
  const D=f*cos(b)+h*sin(b);
  assert.ok(D>0,'sample is behind camera');
  return {x:r/D,y:(h*cos(b)-f*sin(b))/D,distance:hypot(d,h)};
}
function buffers(scene){
  const src=V.nativeScene(scene);
  // Metadata on this detached copy identifies each surface even when
  // several parts are facing us with the same material and machine id.
  let tag=0;
  for(const q of [...src.walls,...src.planes,...src.cylinders])q.data={...q.data,sample:++tag};
  return {src,native:B.prepare(src)};
}
function station(s,id,{src,native}=buffers(s.scene)){
  const e=s.target()?.entity;
  const {player:p,scene,g}=s,label=scene.id+'/'+id;
  assert.equal(e?.id,id,label);
  const frame={player:p,scene,settings:{fov}},eye=scene.floor+p.eye;
  const {yaw:a,pitch:b}=p;
  const cam={position:p.p,eyeHeight:eye,yaw:a,pitch:b,fov:fov*PI/180};
  const opts={near:.0002,far:scene.far??12,filter:q=>!String(q.id).startsWith('@ground/')};
  const fire=(x=0,y=0)=>{
    const f=cos(b)-sin(b)*y;
    return native.castRay(cam,[cos(a)*f+sin(a)*x,sin(a)*f-cos(a)*x,sin(b)+cos(b)*y],opts);
  };
  const sheet=(q,u=.5,v=.5)=>{
    const point=g.lerp(q.a,q.b,u),z=q.bottom+(q.top-q.bottom)*v;
    const a=projected(p,eye,point,z);
    const b=V.project(frame,point,z,W,H);
    const x=W/2+a.x*H/(2*T),y=H/2-a.y*H/(2*T);
    near(x,b.x,1e-7,label);near(y,b.y,1e-7,label);
    const hit=fire(a.x,a.y);
    const visible=x>=0&&x<W&&y>=0&&y<H&&hit?.data?.sample===q.data.sample;
    if(visible)near(hit.distance,a.distance,1e-8,label);
    return {x,y,visible};
  };
  const walls=src.walls.filter(q=>q.id===id);
  return {s,g,p,scene,e,label,fire,eye,frame,sheet,walls};
}
function pointOnSight(o,visual){
  const {s,eye,p,g,frame,label}=o;
  const proj=projected(p,eye,visual.point,visual.z);
  near(proj.x,0,1e-8,label);near(proj.y,0,1e-8,label);
  near(proj.distance,visual.distance,1e-8,label);
  const projectedByGame=V.project(frame,visual.point,visual.z,W,H);
  near(projectedByGame.x,W/2,1e-7,label);near(projectedByGame.y,H/2,1e-7,label);
  const pin=s.pin(false,visual);
  assert.ok(pin,label);
  const ground=o.scene.quotient?game.Charts.canonical(visual.point,o.scene.quotient.period):visual.point;
  near(g.distance(pin.p,ground),0,1e-8,label);near(pin.z,visual.z,1e-8,label);
}

test('angular bisection includes near/far caps and the viewing stop for extreme heights',()=>{
  const d=.35,r=.06;
  for(const [lo,hi] of [[0,.1],[0,.55],[.57,.77],[.21,.51],[.03,.21],[5,25],[-20,-4]]){
    const z=.21;
    const corners=[lo,hi].flatMap(h=>[d-r,d+r].map(x=>atan2(h-z,x)));
    const c=(Math.min(...corners)+Math.max(...corners))*.5;
    near(game.Session.framingPitch(d,{bottom:lo,top:hi,radius:r},z),Math.max(-1.45,Math.min(c,1.45)));
  }
});

function framing(o,stats) {
  const {s,g,p,e,eye,label}=o;
  const d=g.distance(e.p,p.p),r=e.radius,cp=cos(p.pitch),sp=sin(p.pitch);
  const lo=e.bottom-eye,hi=e.top-eye;
  assert.ok(d>r&&d<=e.reach+1e-9,label);
  near(g.wrap(g.bearing(p.p,e.p)-p.yaw),0,1e-8,label);
  const extremes=[lo,hi].flatMap(z=>[d-r,d+r].map(f=>atan2(z,f)));
  const a=Math.min(...extremes),b=Math.max(...extremes);
  const error=abs(p.pitch-(a+b)*.5);
  stats.pitchError=Math.max(stats.pitchError,error);
  assert.ok(error<1e-8,label);
  if(b-a>fov*PI/180)stats.verticalCrop++;
  if(atan2(lo,d)<p.pitch-PI*fov/360||atan2(hi,d)>p.pitch+PI*fov/360)stats.axisCrop++;
  // log at the eye contracts distances, so this flat disk envelope is
  // conservative and the horizontal bound applies even between samples.
  const D=cp*d+Math.min(sp*lo,sp*hi);
  assert.ok(D>cp*r);
  const bound=r/Math.sqrt(D*D-(cp*r)**2);
  stats.maxSlope=Math.max(stats.maxSlope,bound);
  assert.ok(bound<T*W/H,label);
  const reference=projected(p,eye,e.p,e.bottom+.82*(e.top-e.bottom));
  assert.ok(abs(reference.y)<T&&abs(reference.x)<1e-8,label);
  const coarse=V.trace(o.frame),hit=s.target(),bFine=o.fire(),aFine=V.traceVisual(o.frame);
  for(const x of [coarse,aFine,bFine])assert.equal(x?.id,e.id,label);
  near(coarse.distance,hit.distance,1e-8,label);
  near(bFine.distance,aFine.distance,1e-8,label);
  assert.ok(hit.distance<=aFine.distance+1e-9,label);
  stats.proxyGap=Math.max(stats.proxyGap,aFine.distance-hit.distance);
  stats.coarseError=Math.max(stats.coarseError,abs(coarse.distance-hit.distance));
  stats.visualError=Math.max(stats.visualError,abs(aFine.distance-bFine.distance));
  pointOnSight(o,aFine);
}
function sampleRows(o,stats){
  // Odd dimensions have one central sample. At even dimensions the cross
  // falls between four samples, none exactly on the user's optical axis.
  const {frame,fire,label,p,eye,e}=o;
  const w=65,h=37;
  for(const j of [6,18,30]){
    const row=V.scan(frame,w,h,j,true);
    for(const i of [8,24,32,40,56]){
      const x=(i+.5-w*.5)*2*T/h,y=(h*.5-j-.5)*2*T/h;
      const a=row[i],b=fire(x,y);
      const at=label+' '+i+','+j;
      stats.sampled++;
      assert.equal(a?.id,b?.id,at);
      if(!a)continue;
      near(a.distance,b.distance,1e-8,at);
      const q=projected(p,eye,a.point,a.z);
      near(q.x,x,1e-8,at);near(q.y,y,1e-8,at);near(q.distance,a.distance,1e-8,at);
      stats.depthErr=Math.max(stats.depthErr,abs(a.distance-b.distance));
      stats.projectionErr=Math.max(stats.projectionErr,abs(q.x-x)*h/(2*T),abs(q.y-y)*h/(2*T));
    }
  }
  for(const i of [-1,1])for(const j of [-1,1]){
    assert.equal(fire(i*T/H,j*T/H)?.id,e.id,label);
    stats.even++;
  }
}
function wheel(o){
  const {e,walls,sheet,label,s}=o;
  assert.equal(e.drive,view(s).instrument.readings.drive[e.id]);
  assert.ok(e.info.includes('以图纸为准')&&e.info.includes(e.drive>0?'顺转':'逆转'),label);
  const red=walls.filter(q=>q.material==='fpRed');
  assert.equal(red.length,8,label);
  return [0,4].map(i=>{
    const taps=red.slice(i,i+4).map(q=>sheet(q));
    const tail=sheet(red[i],e.drive>0?0:1);
    return {centers:taps.slice(1).filter(t=>t.visible).length,
      dx:taps[3].x-tail.x};
  });
}
function dialProbes(o){
  const selected=o.walls.find(q=>q.material==='fpRed'&&q.annulus);
  const R=selected.annulus.outer*.5;
  const L=o.g.distance(selected.a,selected.b);
  let seen=0;
  for(let i=0;i<8;i++){
    const a=i*PI/4;
    if(o.sheet(selected,.5+R*cos(a)/L,.5+R*sin(a)/(selected.top-selected.bottom)).visible)seen++;
  }
  return seen;
}
function keys(o,stats){
  const {e,walls,sheet,label}=o;
  if(e.kind==='door'||e.kind==='exit'){
    const plate=walls.find(q=>q.material==='warning'||q.material==='lightbox');
    assert.ok(plate&&sheet(plate).visible,label);
    stats.doors++;
  }else if(['note','record'].includes(e.id)){
    const seal=walls.find(q=>q.material==='fpRed');
    // The seal has a paper centre, so explicitly test its four corners.
    for(const u of [.1,.9])for(const v of [.1,.9])assert.ok(sheet(seal,u,v).visible,label);
    stats.papers++;
  }else if(e.drive!==undefined){
    const signs=wheel(o);
    const back=e.id==='S0',result=signs[Number(back)];
    assert.equal(result.centers,3,label);
    assert.equal(Math.sign(result.dx),back?-e.drive:e.drive,label);
    stats.minArrow=Math.min(stats.minArrow,abs(result.dx));
    stats.arrows++;
  }else if(/^lever[0-2]$/.test(e.id)){
    stats.dialSamples.push({id:e.id,seen:dialProbes(o)});
    const grip=walls.filter(q=>q.bottom/e.top>.97);
    assert.ok(grip.some(q=>sheet(q).visible),label);
  }
}

// Compile B once per unchanged arrangement. Transit events can change a
// room's labels and pose while leaving every surface in the same place.
function shape(scene) {
  return JSON.stringify([scene.floor,scene.ceiling,scene.walls,scene.lights,scene.marks,
    scene.entities.map(({info,...rest})=>rest)]);
}
test('all 111 guided stops frame the E solid, expose a measurable surface and agree with the independent ray oracle',t=>{
  const stats={n:0,alreadyNear:0,verticalCrop:0,axisCrop:0,maxSlope:0,pitchError:0,proxyGap:0,
    coarseError:0,visualError:0,sampled:0,even:0,depthErr:0,projectionErr:0,doors:0,papers:0,
    arrows:0,minArrow:Infinity,dialSamples:[]};
  for(const room of Object.keys(FP.world.rooms)){
    const s=start(room),snapshot=entries.get(room);
    let previous,compiled;
    for(const target of s.scene.entities.filter(e=>!e.ghost&&!e.hidden)){
      s.restore(snapshot);s.drain();
      const follow=go(s,target.id);
      if(!follow.route.path.length)stats.alreadyNear++;
      const key=shape(s.scene);
      if(previous!==key){compiled=buffers(s.scene);previous=key;}
      const o=station(s,target.id,compiled);
      framing(o,stats);
      sampleRows(o,stats);
      keys(o,stats);
      stats.n++;
    }
  }
  assert.deepEqual([stats.n,stats.doors,stats.papers,stats.arrows],[111,34,16,13]);
  assert.equal(stats.dialSamples.length,3);
  assert.equal(stats.sampled,1665);
  assert.equal(stats.even,444);
  t.diagnostic(JSON.stringify(stats));
});

test('the two actual entrance apertures admit M through the E envelope at eye height',t=>{
  const distances=[];
  for(const id of ['front','rear']){
    const s=start('r0');
    go(s,id);
    s.look(0,-s.player.pitch);
    const o=station(s,id);
    const shell=V.trace(o.frame),a=V.traceVisual(o.frame),b=o.fire();
    assert.equal(shell.id,id);
    assert.equal(a.id,b.id);assert.equal(a.kind,'wall');
    near(shell.distance,s.target().distance);
    near(a.distance,b.distance);
    assert.ok(a.distance>shell.distance+.5);
    pointOnSight(o,a);
    s.interact();
    assert.equal(s.pending.id,id);
    distances.push([id,shell.distance,a.id,a.distance]);
  }
  t.diagnostic(JSON.stringify(distances));
});

test('all indicated stops on both collimators and all three levers have a matching readout even at grazing incidence',()=>{
  for(const [room,ids] of [['r0',['front','rear']],['r3',['lever0','lever1','lever2']]]){
    const s=start(room);
    for(const id of ids){
      go(s,id);
      const range=room==='r0'?9:12;
      if(room==='r0'){
        const k=s.target().entity.adjustment;
        if(k>-4)execute(s,[[id,...Array(k+4).fill('dec')]]);
        assert.equal(s.target().entity.adjustment,-4);
      }
      const seen=new Set();
      for(let i=0;i<range;i++){
        const current=view(s),{entity:e}=s.target();
        assert.equal(e.id,id);
        seen.add(e.adjustment);
        const instrument=current.instrument;
        if(room==='r0'){
          assert.equal(e.adjustment,current.mechanism[id]);
          assert.ok(e.info.includes((e.adjustment+5)+' 齿 / 9'));
          assert.ok(e.info.includes(instrument.lines[id==='front'?0:1]));
          assert.ok(e.info.includes(instrument.lines[2]));
        }else{
          const arm=instrument.readings.arms[+id.at(-1)];
          assert.equal(e.adjustment,arm.index);
          assert.ok(e.info.includes((arm.index+1)+' / 12'));
          assert.ok(e.info.includes(arm.ends.map(x=>FP.world.config.glyphs[x]).join(' · ')));
        }
        if(i<range-1)execute(s,[[id,'inc']]);
      }
      assert.equal(seen.size,range);
    }
  }
});

test('relay branch accurately reports the drive from the drawing side throughout a physical print run',t=>{
  const s=start('relay'),spans=[];
  for(const [id,...steps] of [['C','belt-S0','belt-S2'],['A0','press'],['A1','press'],['A2','press'],['A3','press'],['C','print']]){
    go(s,id);
    const arrows=wheel(station(s,id));
    const face=arrows.find(a=>a.centers===3);
    assert.ok(face,id);
    spans.push([id,Math.round(abs(face.dx)*10)/10]);
    execute(s,[[id,...steps]]);
  }
  assert.ok(view(s).printSlip);
  t.diagnostic(JSON.stringify(spans));
});

test('fixed lever housings expose all twelve moving red indices from direct and sequential guided approaches',t=>{
  let poses=0,visible=0;
  const routes=[['lever0','lever1','lever2'],['note','lever0','lever1','lever2'],['lever1'],['lever2']];
  for(const route of routes){
    const s=start('r3');
    for(const id of route){
      if(id==='note'){execute(s,[[id]]);continue;}
      go(s,id);
      const seen=new Set(),stop=s.player.p;
      for(let k=0;k<12;k++){
        const o=station(s,id);
        const n=dialProbes(o);
        assert.equal(n,8,route.join(' > ')+' '+id+' tick '+o.e.adjustment);
        visible+=n;seen.add(o.e.adjustment);
        near(o.g.distance(s.player.p,stop),0);
        // Turn the actual control, leaving its reading unchanged after a
        // full cycle. No test-time geometry or orientation substitutions.
        execute(s,[[id,'inc']]);
      }
      assert.equal(seen.size,12);
      poses++;
    }
  }
  assert.deepEqual([poses,visible],[8,768]);
  t.diagnostic(JSON.stringify({poses,visible}));
});
