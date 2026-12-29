'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {game,source,make,root,approach}=require('./harness.cjs');
const {field,go,main,execute,walk,view}=require('./journey.cjs');
source('src/homing.js');
const world=globalThis.FP.world;
const {PI,abs,cosh,sinh,sin,cos,atan2}=Math;
const wrap=a=>atan2(sin(a),cos(a));
const close=(a,b,eps=2e-11)=>assert.ok(abs(a-b)<=eps,a+' versus '+b);
const sameAngle=(a,b,eps)=>close(wrap(a-b),0,eps);
const record=()=>game.Homing.create();
let route;
function tour() {
  if(route)return route;
  const h=record(),shots=[],refused=[];
  const hook=s=>{
    if(h.state(s)?.pending) {
      const r=h.shoot(s);
      if(r.ok)shots.push({room:s.scene.id,r});
      else refused.push({room:s.scene.id,r});
    }
    assert.ok(h.mark(s).ok);
  };
  route={...walk({notes:true,collect:[0,1,2,3,4,5,6,7],hook}),shots,refused};
  return route;
}
function beginning(chapter) {
  const s=field();
  s.restore(tour().saves[chapter]);
  s.drain();
  return s;
}
// Independent Lorentz coordinates. Dot product signature (+,+,-), projection
// (X,Y)/(T+1). Direction uses the projected unit tangent up to a positive scale.
function lift(s,t) {return {x:cosh(t)*sinh(s),y:sinh(t),z:cosh(t)*cosh(s)};}
function disk(F) {return {x:F.x/(F.z+1),y:F.y/(F.z+1)};}
function cosine(P,Q) {return P.z*Q.z-P.x*Q.x-P.y*Q.y;}
function azimuth(P,Q) {
  const a=cosine(P,Q),p=disk(P);
  const dx=Q.x-a*P.x,dy=Q.y-a*P.y,dt=Q.z-a*P.z;
  return atan2(dy-p.y*dt,dx-p.x*dt);
}
function expected(p,q,yaw) {
  const [s,t]=p,[u,v]=q,A=lift(s,t),B=lift(u,v),L=world.config.period;
  const ways=[];
  for(let k=-4;k<=4;k++) {
    const origin=lift(s-k*L,t),target=lift(u+k*L,v);
    const angle=azimuth(A,target),delta=wrap(angle-yaw);
    const rotation=wrap(azimuth(B,origin)+PI-angle);
    ways.push({k,angle,delta,rotation,length:Math.acosh(cosine(A,target))});
  }
  const shortest=Math.min(...ways.map(e=>e.length));
  return ways.filter(e=>abs(e.length-shortest)<1e-11).sort((a,b)=>abs(a.delta)-abs(b.delta));
}
// Synthetic unobstructed D chart for known points. C still runs its real
// field.homing. The body collision suite below uses actual furnished scenes.
function bench(room='r7') {
  const s=field(),g=s.g,quotient=world.rooms[room].quotient;
  const probe={
    world:{id:world.id,pose:{room},wind:0},
    campaign:{source:'FP.world',read:w=>({pose:{wind:w.wind}})},
    scene:{id:room,quotient,walls:[],entities:[],lights:[],floor:0,ceiling:1},
    g,player:{...s.player},discoveries:[]
  };
  probe.at=(p,yaw=0,heading=0,wind=0)=>{
    probe.world.wind=wind;
    probe.player={...probe.player,p,yaw,heading};
  };
  return probe;
}
test('classic registration preserves other modules and disables the experiment safely without C',()=>{
  const context={FP:{game:{marker:'keep'},renderer:{},geometry:{}}};
  vm.runInNewContext(fs.readFileSync(path.join(root,'src','homing.js'),'utf8'),context);
  assert.equal(context.FP.game.marker,'keep');
  assert.ok(context.FP.renderer&&context.FP.geometry);
  const s=field();
  for(const h of [context.FP.game.Homing.create(),game.Homing.create(null),
    game.Homing.create({...world,field:{inspect:world.field.inspect}})]) {
    for(const candidate of [null,{},s]){
      assert.equal(h.available(candidate),false);
      assert.equal(h.mark(candidate).ok,false);
      assert.equal(h.shoot(candidate).ok,false);
      assert.equal(h.state(candidate),null);
    }
  }
  const h=record();
  assert.equal(h.available(s),true);
  assert.equal(h.available(make()),false);
  assert.equal(h.available({...s,ending:{id:'publish'}}),false);
});
test('a blind trial never mutates measurements, puzzle state or save data and never reveals the start',()=>{
  const s=field(),h=record();
  s.pin();
  s.measure({points:[{x:.1,y:.2}]});
  s.drain();
  const before=s.snapshot();
  assert.equal(h.state(s),null);
  assert.equal(h.shoot(s).ok,false);
  const outcome=h.mark(s),paper=h.state(s);
  assert.equal(outcome.ok,true);
  assert.equal(paper.pending,true);
  assert.deepEqual(Object.keys(paper).sort(),['label','pending','text']);
  assert.doesNotMatch(paper.text+outcome.text,/[左右]|°|前口|后口|[xy] *=/);
  assert.equal(h.shoot(s).ok,false);
  assert.equal(h.state(s),paper);
  assert.deepEqual(s.snapshot(),before);
  assert.deepEqual(s.drain(),[]);
  Object.freeze(paper);
  s.advance(.15,{forward:1});
  s.advance(.15,{forward:1});
  s.stop();
  const near=s.snapshot(),shot=h.shoot(s);
  assert.ok(shot.ok);
  assert.equal(shot.candidates.length,1);
  assert.equal(shot.candidates[0].passable,true);
  assert.equal(shot.candidates[0].cut,false);
  close(shot.length,s.walked);close(shot.walked,s.walked);
  sameAngle(shot.holonomy,0);sameAngle(shot.delta,PI);
  assert.deepEqual(s.snapshot(),near);
  assert.equal(h.state(s).pending,false);
  assert.equal(h.state(s).result,shot);
  assert.ok(Object.isFrozen(shot.candidates[0])&&Object.isFrozen(shot.candidates));
  s.look(.6,-.2);
  assert.equal(h.shoot(s),shot); // immutable last receipt
  assert.ok(h.mark(s).ok);
  assert.equal(h.state(s).pending,true);
  h.clear();h.clear();
  assert.equal(h.state(s),null);
});
test('the minimum range is intrinsic and is enforced even across the identification',()=>{
  const h=record(),s=bench(),L=world.config.period,d=world.field.minHoming;
  for(const sign of [1,-1]) {
    const at=x=>disk(lift(sign*x,0));
    s.at(at(L/2-d/3));
    h.mark(s);
    s.at(at(-L/2+d*2/3-1e-7),0,0,sign);
    assert.equal(h.shoot(s).ok,false);
    assert.ok(h.state(s).pending);
    s.at(at(-L/2+d*2/3),0,0,sign);
    const result=h.shoot(s);
    assert.equal(result.ok,true);
    close(result.length,d);close(result.holonomy,0);
    assert.equal(result.candidates[0].k,-sign);
    assert.equal(result.winding,0);
  }
});
test('turning the camera changes pointing error only, with left positive and independent pitch',()=>{
  const h=record(),s=bench('r0');
  for(const turn of [0,PI/2,-PI/2,PI,PI-.0001,-PI+.0001]) {
    s.at({x:.2,y:0},.9,1.4);
    h.mark(s);
    s.at({x:0,y:0},turn,1.4);
    s.player.pitch=1.39;
    const r=h.shoot(s);
    assert.equal(r.ok,true);
    close(r.holonomy,0);sameAngle(r.delta,-turn);
    assert.equal(r.walked,null);
    if(turn===PI/2)assert.match(r.text,/向右转 90\.0°/);
    if(turn===-PI/2)assert.match(r.text,/向左转 90\.0°/);
    if(abs(turn)>3)assert.match(r.text,/正后方/);
  }
});
test('two radial legs and a non-radial return recover signed angle defect in either orientation',()=>{
  const s=bench('r0'),h=record();
  // Known triangle A=(.2,0), O=(0,0), B=(0,.3). Parallel transport
  // contributes zero along both radii. Recover defect independently from
  // the two leg lengths and the hyperbolic law of cosines for angles.
  const a=2*Math.atanh(.2),b=2*Math.atanh(.3);
  const c=Math.acosh(cosh(a)*cosh(b));
  const A=Math.acos((cosh(a)*cosh(c)-cosh(b))/(sinh(a)*sinh(c)));
  const B=Math.acos((cosh(b)*cosh(c)-cosh(a))/(sinh(b)*sinh(c)));
  const defect=PI/2-A-B;
  const q={x:.2,y:0},p={x:0,y:.3};
  for(const sign of [1,-1]){
    s.at(sign===1?q:p,.8,2.95);
    s.walked=3;
    h.mark(s);
    s.at(sign===1?p:q,-2.7,2.95);
    s.walked+=a+b;
    const r=h.shoot(s);
    close(r.holonomy,sign*defect);
    close(r.walked,a+b);
    close(r.length,c);
    assert.equal(r.winding,0);
    assert.ok(r.walked>r.length);
  }
});
test('real right-angle walks can aim perfectly and still give opposite nonzero needle angles',()=>{
  for(const engine of [null,globalThis.FP.geometry])for(const side of [-1,1]) {
    const s=field(engine),h=record(),start=s.player.p;
    h.mark(s);
    for(let i=0;i<4;i++)s.advance(.15,{forward:1});
    s.stop();
    const first=s.walked;
    s.look(side*PI/2,0);
    for(let i=0;i<3;i++)s.advance(.15,{forward:1});
    s.stop();
    const second=s.walked-first;
    s.look(wrap(s.g.bearing(s.player.p,start)-s.player.yaw),0);
    const r=h.shoot(s);
    close(r.delta,0);
    close(r.walked,first+second);
    close(cosh(r.length),cosh(first)*cosh(second));
    // Mapping the right-angle vertex to zero leaves orthogonal radii.
    const defect=2*Math.atan(Math.tanh(first/2)*Math.tanh(second/2));
    close(r.holonomy,-side*defect);
    assert.ok(abs(r.holonomy)>.01);
  }
});
test('Lorentz lifts independently check azimuth, seam transport, winding and both shortest directions',()=>{
  const s=bench(),h=record();
  const pairs=[
    [[.95,.18],[-.9,-.23]],[[-.91,.41],[.82,-.27]],
    [[.1,.11],[-.17,-.19]],[[.14,.27],[.14,-.21]],
    [[.5,.08],[-.5,-.24]],[[-.55,.19],[.45,.27]],
    [[.5+1e-6,.12],[-.5,-.03]],[[.5-1e-6,.12],[-.5,-.03]],
    [[1,.38],[-1,-.34]],[[-1,.31],[0,.19]],[[1,.33],[0,-.21]]
  ];
  for(const [p,q] of pairs)for(const yaw of [-2.96,-.44,.122,2.04]){
    s.at(disk(lift(...q)),.4,2.91,-3);
    h.mark(s);
    s.at(disk(lift(...p)),yaw,-2.79,-1);
    const direct=expected(p,q,yaw),r=h.shoot(s);
    assert.ok(r.ok);
    assert.equal(r.candidates.length,direct.length);
    for(const [i,leg] of r.candidates.entries()){
      const fixture=direct[i];
      assert.equal(leg.k,fixture.k);
      assert.equal(leg.winding,2+leg.k);
      close(leg.length,fixture.length);
      sameAngle(leg.heading,fixture.angle);
      sameAngle(leg.delta,fixture.delta);
      sameAngle(leg.rotation,fixture.rotation);
      sameAngle(leg.holonomy,-2.79-2.91+fixture.rotation);
    }
    if(direct.length===2)assert.match(r.text,/另一路等长/);
    assert.match(r.text,/不能据针偏直接读面积/);
    assert.ok(r.text.split('\n').length<=5);
  }
});
test('moving the coordinate cut can change the chosen sheet but not observed error, winding or needle',()=>{
  const s=bench(),h=record(),L=world.config.period;
  const poses=[
    {s:.81,t:.18,yaw:1.73,heading:.85,wind:2},
    {s:-.83,t:-.22,yaw:2.68,heading:.23,wind:3}
  ];
  function run(shift) {
    for(const [i,pose] of poses.entries()){
      const q=Math.floor((pose.s+shift)/L+.5),delta=shift-q*L;
      // Compare the on-axis tangent of the hyperboloid boost before and
      // after changing the cut, instead of calling Charts.shiftPlayer.
      const F=lift(pose.s+delta,pose.t);
      const basis=x=>azimuth(lift(x,pose.t),lift(x+.32,pose.t));
      const rotation=wrap(basis(pose.s+delta)-basis(pose.s));
      s.at(disk(F),wrap(pose.yaw+rotation),wrap(pose.heading+rotation),pose.wind+q);
      if(!i)h.mark(s);
    }
    return h.shoot(s);
  }
  const ref=run(0),seen=new Set();
  for(const u of [-3.2,-1,-.6,-.1,.2,.5,1.5,3.1]) {
    const alt=run(u);
    assert.ok(alt.ok);
    sameAngle(alt.delta,ref.delta);sameAngle(alt.holonomy,ref.holonomy);
    close(alt.length,ref.length);
    assert.equal(alt.winding,ref.winding);
    seen.add(alt.candidates[0].k);
  }
  assert.deepEqual([...seen].sort(),[-1,0]);
});
test('at the cut locus either direction can be correct, with distinct closed-loop winding',()=>{
  const s=bench(),h=record();
  for(const yaw of [0,PI]) {
    s.at(disk(lift(-.5,0)));h.mark(s);
    s.at(disk(lift(.5,0)),yaw);
    const r=h.shoot(s),[first,other]=r.candidates;
    close(r.length,1);
    sameAngle(r.delta,0);sameAngle(other.delta,PI);
    assert.equal(first.winding,yaw===0?1:0);
    assert.equal(other.winding,yaw===0?0:1);
    close(first.holonomy,0);close(other.holonomy,0);
    assert.match(r.text,/另一路等长/);
  }
});
test('a straight lifted path can bypass a central blocker while its canonical chord cannot',()=>{
  const s=bench(),h=record(),C=game.Charts;
  const a=disk(lift(.85,0)),b=disk(lift(-.85,0));
  s.scene.entities=[{id:'post',solid:true,p:{x:0,y:0},radius:.09,bottom:0,top:.6}];
  assert.equal(s.g.preparePassage(s.scene,s.player.radius,s.player.eye+.10)(a,b),false);
  s.at(a);h.mark(s);s.at(b,0,0,1);
  const r=h.shoot(s);
  assert.equal(r.candidates[0].passable,true);close(r.length,.30);
  // Obstruction in the adjacent sheet must also be tested.
  s.scene.entities=[{id:'post',solid:true,p:disk(lift(-.96,0)),radius:.03,bottom:0,top:.6}];
  s.scene=C.cover(s.scene);
  s.at(b);h.mark(s);s.at(a,0,0,-1);
  const blocked=h.shoot(s);
  assert.equal(blocked.candidates[0].passable,false);
  assert.match(blocked.text,/净空不足/);
  assert.equal(blocked.candidates[0].cut,false);
});
test('the wide front stop leaves a straight body corridor toward the source lamp',()=>{
  const s=field(),h=record();
  go(s,'rear');go(s,'front');
  h.mark(s);
  go(s,'lamp');
  const r=h.shoot(s);
  assert.ok(r.ok);
  assert.equal(r.candidates[0].cut,false);
  assert.equal(r.candidates[0].passable,true);
  assert.ok(Math.abs(r.walked-r.length)<1e-7);
});
test('a real bypass reports blocked body clearance even when the centre line misses walls',()=>{
  const s=field(),h=record();
  go(s,'rear');go(s,'front');
  // A framing stop now leaves enough clearance to pass directly. Approach
  // the pedestal on foot so the line to the lamp grazes its body envelope.
  const post=s.target().entity;
  assert.ok(approach(s,post.p,.133));
  s.stop();
  assert.ok(s.g.distance(s.player.p,post.p)<.132);
  h.mark(s);
  go(s,'lamp');
  const r=h.shoot(s);
  assert.equal(r.candidates[0].cut,false);
  assert.equal(r.candidates[0].passable,false);
  assert.ok(r.walked>r.length+.001);
  assert.match(r.text,/净空不足/);
});
test('physical play accepts blind measurements in all main, vault and side rooms without altering progress',()=>{
  const {s,shots,refused}=tour();
  assert.deepEqual([...new Set(shots.map(v=>v.room))].sort(),Object.keys(world.rooms).sort());
  for(const {r} of shots) {
    assert.ok(finiteReading(r)&&r.walked>=r.length-1e-9);
    assert.equal(typeof r.candidates[0].passable,'boolean');
    assert.ok(r.text.split('\n').length<=5);
  }
  for(const {r} of refused)assert.match(r.text,/太近/);
  assert.ok(view(s).flags.taken.every(Boolean));
  function finiteReading(r){return [r.length,r.walked,r.delta,r.holonomy].every(Number.isFinite);}
});
test('the archive stays one experiment across cells, but its shortest line may hit a wall',()=>{
  const s=beginning(4),h=record();
  go(s,'n0');h.mark(s);
  go(s,'n1');
  assert.ok(h.state(s)?.pending);
  assert.equal(s.world.pose.cell,'n1');
  const r=h.shoot(s);
  assert.equal(r.candidates[0].cut,true);
  assert.equal(r.candidates[0].passable,false);
  assert.ok(r.walked>r.length+.10);
  assert.match(r.text,/测线碰墙/);
});
test('paired seams preserve the paper, cancel the opposite lift and never inflate the odometer',()=>{
  const h=record();
  for(const [mouth,sign] of [['plus',1],['minus',-1]]) {
    const s=beginning(7);
    go(s,mouth);
    const before=view(s).pose.wind;
    h.mark(s);
    execute(s,[[mouth]]);
    assert.equal(view(s).pose.wind-before,sign);
    assert.ok(h.state(s)?.pending);
    const r=h.shoot(s);
    assert.equal(r.ok,true);
    assert.equal(r.candidates[0].k,-sign);
    assert.equal(r.winding,0);
    assert.ok(r.length>.05&&r.length<.4&&r.walked<.4);
    assert.equal(s.undo(),true);
    assert.equal(h.state(s),null);
  }
});
test('a genuinely noncontractible return does not invite users to read an area from the angular change',()=>{
  const s=beginning(7),h=record();
  go(s,'plus');h.mark(s);
  execute(s,[['plus']]);go(s,'stamp');
  const r=h.shoot(s);
  assert.equal(r.winding,1);
  assert.match(r.text,/净绕 1 圈/);
  assert.match(r.text,/不能据针偏直接读面积/);
  assert.doesNotMatch(r.text,/三角/);
});
test('a visit survives device changes and trail thinning, never restore, restart, undo or round trip',()=>{
  const h=record(),s=field();
  h.mark(s);
  const visit=s.discoveries,trail=s.trail;
  execute(s,[main[0][0]]);
  assert.equal(s.discoveries,visit);assert.ok(h.state(s).pending);
  for(let j=0;j<game.Session.MAX_TRAIL;j++)s.appendTrace(s.player.p);
  assert.notEqual(s.trail,trail);assert.ok(h.state(s).pending);
  const save=s.snapshot();
  s.restore(save);
  assert.equal(h.state(s),null);
  h.mark(s);
  assert.ok(s.reset());
  assert.equal(h.state(s),null);
  h.mark(s);
  assert.ok(s.undo());assert.equal(h.state(s),null);
  execute(s,main[0].slice(1));
  h.mark(s);
  execute(s,[['next'],['back']]);
  assert.equal(s.scene.id,'r0');
  assert.equal(h.state(s),null);
  h.mark(s);assert.equal(h.state(field()),null);
});
test('invalid and incomplete readouts fail locally, with no free repair or campaign mutation',()=>{
  const s=field(),before=s.snapshot();
  for(const read of [()=>{throw Error('fault');},()=>({}),()=>({candidates:[]}),
    ()=>({candidates:[{k:0,heading:0,length:1,delta:0,rotation:NaN,cut:false}]})]) {
    const h=game.Homing.create({...world,field:{...world.field,homing:read}});
    assert.ok(h.mark(s).ok);
    assert.equal(h.shoot(s).ok,false);
    assert.ok(h.state(s).pending);
    assert.deepEqual(s.snapshot(),before);
  }
  const fake=bench('r0');
  fake.player.p={x:1,y:0};
  assert.equal(record().available(fake),false);
});
test('finite but mismatched distances, reversed sign and a missing seam-frame rotation are rejected',()=>{
  const s=bench(),q=disk(lift(-.94,.4)),p=disk(lift(.87,.3));
  const original=world.field.homing(world.rooms.r7,p,1,q).candidates[0];
  assert.equal(original.k,1);
  const wrong=[
    [{...original,length:original.length+.01}],
    [{...original,delta:-original.delta}],
    [{...original,k:0}],
    [{...original,rotation:s.g.transport(p,game.Charts.shift(q,2),0)}],
    [original,original]
  ];
  for(const candidates of wrong) {
    const h=game.Homing.create({...world,field:{...world.field,homing:()=>({candidates})}});
    s.at(q);h.mark(s);
    s.at(p,1);
    assert.equal(h.shoot(s).ok,false);
    assert.ok(h.state(s).pending);
  }
});
test('a paper cannot promote unverified clearance or a missing odometer to a measured value',()=>{
  const s=bench('r0'),h=record();
  s.g={distance:s.g.distance,bearing:s.g.bearing};
  s.at({x:.1,y:0});h.mark(s);
  s.at({x:0,y:.1});
  const r=h.shoot(s);
  assert.equal(r.walked,null);
  assert.equal(r.candidates[0].passable,null);
  assert.match(r.text,/未检净空/);
  assert.doesNotMatch(r.text,/步程|须绕行|另找通路/);
});
