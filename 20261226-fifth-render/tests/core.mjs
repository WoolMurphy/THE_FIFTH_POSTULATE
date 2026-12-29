// Integration contract of the independent, dependency-free classic script.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {knownCases,ray as pinhole,hitWallByHalfPlane} from './oracle.mjs';
import '../renderer.js';

const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const code=read('renderer.js');
const unchanged={geometry:{v:6},world:{v:5},game:{v:4}};
const target={FP:{...unchanged}};
runInNewContext(code,target);
const first=target.FP.renderer;
assert.equal(typeof first.create,'function');
runInNewContext(code,target);
assert.equal(target.FP.renderer,first);
for (const [key,value] of Object.entries(unchanged)) assert.equal(target.FP[key],value);
const duplicate={FP:{renderer:{version:'test'}}};
assert.throws(()=>runInNewContext(code,duplicate),/already registered/);
assert.equal(duplicate.FP.renderer.version,'test');

const R=globalThis.FP.renderer,M=R.math,B=R.builders;
const O=[0,0], PI=Math.PI, empty={floor:false,ceiling:false};
const camera={position:O,yaw:0,pitch:0,eyeHeight:1.45,fov:PI/3};
const ref={a:[15/37,-16/37],b:[15/37,16/37],bottom:0,top:3.4,id:'front'};
const worst=Object.create(null);
function close(tag,a,b,tol=3e-12) {
  const delta=Math.abs(a-b);
  assert.ok(delta<=tol, tag+' |'+a+' − '+b+'|='+delta+' > '+tol);
  worst[tag]=Math.max(worst[tag] ?? 0,delta);
}
const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0);
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
// Independent ray, log/exp inversion and reference wall paths, with non-unit directions.
let count=0,hits=0;
for (const {input,expected} of knownCases(1500,0xb5c2026)) {
  const {camera:c,dir:d,wall,curvature:K}=input;
  const x=(count*37)%831,y=(count*61)%492,w=831,h=492;
  const refRay=pinhole(c,x,y,w,h),D=M.ray(c,x,y,w,h);
  for (let i=0;i<3;i++) close('pinhole',refRay[i],D[i],3e-15);
  const t=.13+(count%17)*.15;
  const p=M.rayPoint(c,D,t,K);
  const sample=M.project(c,p.position,p.z,w,h,K);
  assert.ok(sample?.inside);
  close('pixel',sample.x,x,2e-9); close('pixel',sample.y,y,2e-9);
  close('distance',sample.distance,t,1e-11);
  const U=d.map(v=>v*13.27);
  const got=M.hitWall(c,U,wall,K);
  const other=hitWallByHalfPlane(c,U,wall,K);
  const prepared=R.prepare({...empty,walls:[wall],curvature:K});
  const world=prepared.castRay(c,U);
  assert.equal(!!got,!!expected);assert.equal(!!world,!!expected);assert.equal(!!other,!!expected);
  if (got) {
    for (const value of [got,other,world]) {
      for (const key of ['distance','z','u']) close('wall',value[key],expected[key],1e-10);
      for (let i=0;i<3;i++) close('normal',value.normal[i],expected.normal[i],1e-10);
      assert.ok(dot(value.normal,d)<=0);
    }
    const reverse=M.hitWall(c,U,{...wall,a:wall.b,b:wall.a},K);
    close('reversal',reverse.u+got.u,M.distance(wall.a,wall.b,K));
    const p=M.lerp(wall.a,wall.b,got.u/M.distance(wall.a,wall.b,K));
    close('position',M.distance(p,world.position,K),0);
    hits++;
  }
  count++;
}
assert.equal(hits,1050);
for (const K of [-.0625,-.25,-1,-2.25,-4]) {
  const k=Math.sqrt(-K);
  const c={...camera,position:[.35,-.21],yaw:2.637};
  const a=M.moveCamera(c,.47,.28,K);
  close('motion',M.distance(a.position,c.position,K),Math.hypot(.47,.28));
  const back=M.moveCamera(a,-.47,-.28,K);
  close('motion',M.distance(c.position,back.position,K),0);
  close('motion',wrap(back.yaw-c.yaw),0);
  const v=M.relative(c.position,a.position);
  close('motion',M.distance(M.fromLocal(c.position,v),a.position,K),0);
  const pentagon=B.regularCell({curvature:K,center:c.position,yaw:c.yaw});
  const V=pentagon.vertices;
  close('pentagon',pentagon.angle,PI/2);
  let transport={...c,position:V[0],yaw:0};
  for (let i=0;i<5;i++) {
    const p=V[i],q=V[(i+1)%5],r=V[(i+4)%5];
    const delta=M.bearing(p,q)-M.bearing(p,r);
    close('pentagon',Math.cos(delta),0);
    close('pentagon',M.distance(c.position,p,K),pentagon.circumradius);
    close('pentagon',M.distance(p,q,K),pentagon.side);
    close('pentagon',M.distance(c.position,M.lerp(p,q,.5),K),pentagon.inradius);
    const localAngle=M.bearing(p,q)-transport.yaw;
    transport=M.moveCamera(transport,pentagon.side*Math.cos(localAngle),-pentagon.side*Math.sin(localAngle),K);
    const twin=B.reflect(p,q,c.position);
    close('reflection',M.distance(twin,c.position,K),2*pentagon.inradius);
    close('reflection',M.distance(c.position,B.reflect(p,q,twin),K),0);
  }
  // Gauss-Bonnet: CCW transport around a right pentagon rotates by −π/2.
  close('holonomy',wrap(transport.yaw+PI/2),0);
  close('holonomy',M.distance(V[0],transport.position,K),0);
  close('light',M.lightFalloff(0,.75,K),1/.75**2);
  close('light',M.lightFalloff(.75,0,K),k/(.75*Math.sinh(k*.75)));
  const p=R.createTestScene({curvature:K});
  const f=R.prepare(p).castRay(p.camera,M.ray(p.camera,0,0,1,1));
  assert.equal(f.id,'gate');
  close('pentagon',f.distance,(.26/k+p.metadata.inradius)/Math.cos(.125));
  if (K===-1) close('example',f.distance,.893844,1e-6);
}
const atlas=B.tessellate({p:5,q:4,layers:3});
assert.ok(atlas.cells.length>30 && !atlas.truncated);
for (const cell of atlas.cells) {
  for (const i of cell.neighbors) if (i!=null) assert.ok(atlas.cells[i].neighbors.includes(cell.id));
}
assert.ok(atlas.edges.every(edge=>edge.cells.length<3));
assert.ok(B.tessellate({layers:6,maxCells:8}).truncated);
const longWall={...ref,a:[0,-Math.tanh(10)],b:[0,Math.tanh(10)]};
const longScene=R.prepare({...empty,walls:[longWall]});
const longHit=longScene.castRay({...camera,position:[-.2,0]},[1,0,0],{far:32});
close('long',longHit.u,M.distance(longWall.a,longWall.b)/2,1e-9);
close('long',longHit.distance,Math.log(1.5),1e-9);
close('long',M.distance(M.lerp(longWall.a,longWall.b,.5),O),0,1e-9);
assert.equal(M.hitWall(camera,[1,0,0],longWall),null);
assert.equal(M.hitWall(camera,[0,0,1],ref),null);
assert.equal(M.hitWall(camera,[1,0,0],{...ref,bottom:1.45,top:1.45}),null);
assert.equal(M.project(camera,[-.3,0],1.3,20,20),null);
const base={...empty,walls:[{id:'far',a:[.64,-.32],b:[.64,.32]},{...ref,solid:false,data:{target:true}}]};
const two=R.prepare(base);
assert.ok(two.castRay(camera,[1,0,0]).data.target);
assert.equal(two.castRay(camera,[1,0,0],{filter:f=>f.solid}).id,'far');
assert.equal(two.castRay(camera,[1,0,0],{near:.7}).id,'far');
assert.equal(two.castRay(camera,[1,0,0],{far:.69}),null);
const D=[1,0,0];
for (const mode of ['lift','slide','split']) {
  const gate={...ref,mode};
  for (const open of [0,.25,.75,1]) {
    const next=R.prepare({...empty,doors:[{...gate,open}]});
    const f=next.castRay(camera,D);
    assert.equal(!!f,open===0 || (open===.25 && mode!=='split'));
  }
}
const entry=B.opening({...ref,width:1.05,height:2.20,id:'airlock'});
const snap=R.prepare({walls:entry.walls,doors:[entry.door]});
close('airlock',snap.castRay(camera,D).distance,Math.log(2));
assert.equal(snap.castRay(camera,D).id,'airlock');
assert.equal(snap.castRay({...camera,eyeHeight:2.7},D).id,'airlock/lintel');
const detached={...empty,rooms:[{vertices:B.regularCell().vertices,edges:[false]}]};
assert.equal(R.prepare(detached).castRay(camera,[0,1,0]),null);
assert.equal(R.prepare(detached).castRay(camera,[0,0,-1]).id,'room-0/floor');
assert.equal(R.prepare({}).castRay(camera,[0,0,1]).id,'ceiling');
assert.throws(()=>M.distance(O,[1,0]),/inside/);
assert.throws(()=>M.distance(O,O,0),/curvature/);
assert.throws(()=>M.ray({...camera,fov:3.2},0,0,1,1),/fov/);
assert.throws(()=>M.ray({...camera,pitch:-2},0,0,1,1),/pitch/);
assert.throws(()=>M.rayPoint(camera,[0,0,0],1),/positive/);
assert.throws(()=>R.prepare({walls:[{...ref,top:-1}]}),/below/);
assert.throws(()=>R.prepare({walls:[{...ref,material:'no such finish'}]}),/material/);
assert.throws(()=>R.prepare({walls:[{...ref,annulus:{inner:.2,outer:.1}}]}),/inner/);
assert.throws(()=>R.prepare({slabs:[{z:0,vertices:[O,[.5,0],[0,.5],[.4,.51]]}]}),/simple|egenerate/);
assert.throws(()=>R.prepare({doors:[ref,ref]}),/Duplicate/);
assert.throws(()=>R.prepare({lights:[{id:1,position:O},{id:1,position:O}]}),/Duplicate/);
assert.throws(()=>R.prepare({lights:[{position:O,spot:{angle:.2,inner:.3}}]}),/spotlight/);
assert.throws(()=>two.castRay(camera,D,{near:-1}),/near/);
assert.throws(()=>two.castRay(camera,D,{far:0}),/far/);
assert.throws(()=>B.regularCell({p:4,q:4}),/integers/);
assert.throws(()=>B.opening({...ref,width:20}),/Opening/);
assert.throws(()=>R.create(null),/canvas/);
const scenes=runInNewContext(read('demo/laboratory.js')+'\n'+read('demo/scene.js')+'\n;FPScenes',{FP:globalThis.FP});
const demos=[];
for (const [name,maker] of Object.entries(scenes)) {
  const faces=[];
  for (const K of [-.25,-1,-2.25]) {
    const {scene,camera:eye,readings,spacing,options,chart,chartScene}=maker(K);
    assert.equal(scene.curvature,K);
    const c=R.prepare(scene);
    if (name==='optics') {
      const k=Math.sqrt(-K);
      for (const [s,d] of readings) {
        const formula=2*Math.asinh(Math.sinh(k*spacing/2)*Math.cosh(k*s))/k;
        close('beam',d,formula,1e-11);
      }
    }
    if (name==='library') {
      const v=M.ray(eye,0,0,1,1),first=c.castRay(eye,v,options);
      assert.equal(first.transitions,3);
      const center=B.regularCell({p:6,q:6,curvature:K}).inradius*2;
      for (let i=0;i<14;i++)
        chart.rebase({position:M.along(O,i%2?-PI/2:PI/2,center,K)});
      const remote=chartScene();
      assert.equal(remote.lights.length+remote.cylinders.length+remote.walls.length,0);
      assert.ok(remote.lattice);
      for (let i=0;i<20 && !chart.atEntry;i++) {
        const yaw=M.bearing(O,chart.returnGate.position);
        chart.rebase({position:M.along(O,yaw,center,K)});
      }
      assert.ok(chart.atEntry);
      assert.equal(chartScene(),scene);
    }
    faces.push(c.faceCount);
    for (const x of [0,1,2]) {
      const sample=c.castRay(eye,M.ray(eye,x,1,3,3),{far:14});
      if (sample) assert.ok(sample.distance>0 && Number.isFinite(sample.distance));
    }
  }
  demos.push([name,faces]);
}
assert.equal(demos.length,7);
console.log('Public API, transport, independent comparisons and demo scenes passed.',JSON.stringify({count,hits,worst,demos}));
