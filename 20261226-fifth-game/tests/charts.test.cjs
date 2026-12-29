'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {game,make}=require('./harness.cjs');
const g=game.Motion.create(null), C=game.Charts;
const close=(a,b,eps=1e-10)=>assert.ok(Math.abs(a-b)<eps, a+' vs '+b);
function fermi(s,t) {
  const d = Math.cosh(t)*Math.cosh(s)+1;
  return {x:Math.cosh(t)*Math.sinh(s)/d,y:Math.sinh(t)/d};
}
const domain={type:'cyclic-translation',period:2,halfLength:1,axis:'x'};
function world() {
  const base={id:'test',title:'周期试件',floor:0,ceiling:1,quotient:domain,
    walls:[-1,1].map(t=>({id:'wall'+t,a:fermi(-1,t),b:fermi(1,t)})),entities:[],lights:[],
    marks:[{type:'geodesic',a:fermi(-1,0),b:fermi(1,0)}]};
  return {id:'test',version:'1',chapters:[{id:'test'}],start:()=>({turns:0}),valid:s=>Number.isInteger(s.turns),
    scene:()=>C.cover(base),spawn:()=>({p:fermi(.9,0),yaw:0}),describe:()=>({marks:[],objective:'绕行',inventory:[]}),
    act:(s,cmd)=>({state:{turns:s.turns+cmd.winding},effects:[]})};
}
test('cover transformations agree with independent hyperboloid boosts and preserve distance',()=>{
  for(const t of [-1,-.45,0,.81,1]) for(const s of [-1,-.71,0,.4,1]) for(const ds of [-4,-2,2,4]) {
    const p=fermi(s,t), q=fermi(.39,-.22);
    const shifted=C.shift(p,ds);
    close(C.longitude(shifted),s+ds);
    close(g.distance(shifted,fermi(s+ds,t)),0);
    close(g.distance(p,q),g.distance(shifted,C.shift(q,ds)));
    close(g.distance(C.shift(shifted,-ds),p),0);
    const pose={p,yaw:1,heading:.3,vx:.21,vy:.74};
    const next=C.shiftPlayer(pose,ds);
    const step=g.step(p,pose.yaw,.13);
    close(g.wrap(g.bearing(shifted,C.shift(step,ds))-next.yaw),0);
    const inv=C.shiftPlayer(next,-ds);
    for(const k of ['yaw','heading','vx','vy']) close(inv[k],pose[k]);
  }
});
test('nearest image in unobstructed quotient equals brute force, including the cut locus',()=>{
  for(const x of [-1,-.95,-.12,.5,.99,1]) for(const y of [-1,-.75,0,.5,1]) {
    const p=fermi(x,.68), q=fermi(y,-.13);
    const d=C.distance(g,p,q,2);
    const ds=[-2,-1,0,1,2].map(n=>g.distance(p,C.shift(q,2*n)));
    close(d,Math.min(...ds));
  }
  close(C.distance(g,fermi(-.9,0),fermi(.9,0),2),.2);
});
test('positive and negative crossings preserve speed, facing, trail breaks, rewind and saved state',()=>{
  const s=make(world);
  for(let i=0;i<95;i++) s.advance(1/90,{forward:1});
  assert.equal(s.world.turns,1);
  assert.ok(s.player.vx>1.09);
  close(s.player.yaw,0);
  assert.ok(s.trail.some(p=>p.breakBefore));
  const after=s.snapshot();
  assert.ok(s.undo());
  assert.equal(s.world.turns,0);
  assert.ok(C.longitude(s.player.p)>.95);
  s.restore(after);
  assert.equal(s.world.turns,1);
  for(let i=0;i<110;i++) s.advance(1/90,{forward:-1});
  assert.equal(s.world.turns,0);
  assert.ok(s.player.vx< -1.09);
  assert.equal(s.trail.filter(p=>p.breakBefore).length,2);
  for(let n=0;n<game.Session.MAX_TRAIL;n++) s.appendTrace({...s.player.p});
  for(let i=1;i<s.trail.length;i++){
    if(!s.trail[i].breakBefore) assert.ok(g.distance(s.trail[i-1],s.trail[i])<1.5);
  }
});
test('same contact and visible hit before and after a coordinate change near the seam',()=>{
  const r=world().scene();
  const marker={id:'pin',p:fermi(-.85,.08),radius:.067,bottom:0,top:.76,interactive:true,solid:true};
  const scene=C.cover({quotient:domain,entities:[marker],walls:[],lights:[],floor:0,ceiling:1});
  const p={p:fermi(.998,.08),yaw:0,heading:0,pitch:0,eye:.62,radius:.05,vx:0,vy:0};
  p.yaw=g.bearing(p.p,C.shift(marker.p,2));
  const a=g.ray(p,scene,.4);
  const b=g.ray(C.shiftPlayer(p,-2),scene,.4);
  assert.equal(a.entity.baseId,'pin');
  assert.equal(b.entity.id,'pin');
  close(a.distance,b.distance);
  assert.equal(r.walls.length,10);
  assert.equal(r.marks.length,5);
  const onEdge={...p,p:fermi(1,0)};
  assert.equal(C.fold(g,onEdge,onEdge,2),null);
});
