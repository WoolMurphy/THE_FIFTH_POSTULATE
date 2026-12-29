'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {game,make}=require('./harness.cjs');
const {field,execute,main,walk}=require('./journey.cjs');
const {Acoustics:audio,Charts}=game;
const g=game.Motion.create();
const close=(a,b,eps=1e-10)=>assert.ok(Math.abs(a-b)<=eps,a+' != '+b);
const scene=(...walls)=>({id:'test',floor:0,ceiling:2,walls,lights:[],entities:[]});
const wall=(x,id='wall',low=-.55,high=.55)=>({a:g.fromKlein({x,y:low}),b:g.fromKlein({x,y:high}),id});
const listener=(p={x:0,y:0},yaw=0)=>({p,yaw,eye:1});
const echo=(walls,p=listener())=>audio.trace(g,scene(...walls),p).returns;
const axis=(s,t)=>Charts.shift({x:0,y:Math.tanh(t/2)},s);
test('a normal-incidence pulse measures the closed form distance, not the chord',()=>{
  const point=g.fromKlein({x:.2,y:0});
  const readings=echo([wall(.5)],listener(point,Math.PI/2));
  assert.equal(readings.length,1);
  const a=readings[0];
  close(a.length,2*(Math.atanh(.5)-Math.atanh(.2)));
  close(a.delay,a.length/8);
  close(a.angle,0);close(a.pan,1);
  close(a.bounce.x,Math.tanh(Math.atanh(.5)/2));
  close(a.bounce.y,0);
});
test('corners, off-axis endpoints, lower walls, open doors and a hidden far wall',()=>{
  assert.deepEqual(echo([wall(.5,'end',.11,.43)]),[]);
  assert.deepEqual(echo([wall(.5,'end',0,.41)]),[]);
  assert.deepEqual(echo([{...wall(.5),top:.9}]),[]);
  assert.deepEqual(echo([{...wall(.5),bottom:1.1}]),[]);
  assert.deepEqual(echo([{...wall(.5),open:true}]),[]);
  const rails=echo([wall(.6,'far'),wall(.3,'near')]);
  assert.deepEqual(rails.map(e=>e.wallId),['near']);
  assert.equal(echo([wall(.6,'far'),{...wall(.3,'near'),open:true}])[0].wallId,'far');
});
test('reflection in a geodesic is a distance preserving involution with a fixed wall',()=>{
  const a={x:-.12,y:.31},b={x:.38,y:.12};
  const R=p=>audio.reflect(g,p,a,b);
  close(g.distance(R(a),a),0);
  for(let i=0;i<40;i++){
    const p={x:.6*Math.sin(i),y:.36*Math.cos(3*i)},q={x:.12,y:.13};
    const u=g.lerp(a,b,i/40);
    close(g.distance(u,R(u)),0,2e-12);
    close(g.distance(p,R(R(p))),0,2e-12);
    close(g.distance(p,q),g.distance(R(p),R(q)),3e-12);
  }
});
test('translating a room and its ear preserves all lengths, delays and stereo',()=>{
  const s=field(),base=s.ping(),d=.85;
  const room={...s.scene,walls:s.scene.walls.map(w=>({...w,a:Charts.shift(w.a,d),b:Charts.shift(w.b,d)}))};
  const g2=game.Motion.create(null);
  const next=audio.trace(g2,room,Charts.shiftPlayer(s.player,d));
  assert.equal(next.returns.length,base.returns.length);
  for(const e of next.returns) {
    const first=base.returns.find(f=>f.wallId===e.wallId);
    assert.ok(first);
    close(e.length,first.length);
    close(e.delay,first.delay);
    close(e.pan,first.pan);
    close(g.distance(e.bounce,Charts.shift(first.bounce,d)),0,5e-11);
  }
});
test('both free loops recover cosh(d)=cosh(t)^2 cosh(L)−sinh(t)^2, any longitude',()=>{
  const room=Charts.cover({...scene(),far:3.8,quotient:{type:'cyclic-translation',period:2,axis:'x'}});
  for(const s of [-.99,-.35,0,.33,.99])for(const t of [-.44,0,.69]){
    const paths=audio.trace(g,room,listener(axis(s,t))).returns;
    assert.equal(paths.length,2);
    const expected=Math.acosh(Math.cosh(t)**2*Math.cosh(2)-Math.sinh(t)**2);
    for(const path of paths) {
      assert.equal(path.kind,'loop');
      assert.equal(path.bounce,null);
      close(path.length,expected);close(path.delay,expected/8);
    }
    assert.equal(paths[0].winding,-paths[1].winding);
    assert.equal(audio.trace(g,room,listener(axis(s,t)),1.86).returns.length,0);
  }
});
test('a transverse wall blocks both windings, including the copy behind a seam',()=>{
  const room=Charts.cover({...scene(wall(.25)),far:3.8,quotient:{type:'cyclic-translation',period:2,axis:'x'}});
  const paths=audio.trace(g,room,listener()).returns;
  assert.equal(paths.some(e=>e.kind==='loop'),false);
  assert.ok(paths.filter(e=>!e.winding).length===2);
});
test('a real r7 reading satisfies specular equal-angle law, reciprocity and finite cover bound',()=>{
  const s=field();
  s.restore(walk().saves[7]);
  const check=audio.trace(s.g,s.scene,s.player);
  assert.equal(check.returns.filter(p=>p.kind==='loop').length,2);
  assert.ok(check.returns.some(p=>p.winding&&p.bounce));
  assert.deepEqual(audio.audible(check,2).map(e=>e.kind),['loop','loop']);
  let maxOpposite=0,maxDifference=0;
  for(const p of check.returns) {
    assert.ok(Number.isFinite(p.amplitude)&&p.amplitude>0&&p.amplitude<=1);
    assert.ok(p.length>0&&p.length<=3.8+1e-8);
    if(p.winding) {
      const reversed=check.returns.find(v=>v.winding===-p.winding&&v.kind===p.kind&&Math.abs(v.length-p.length)<1e-9);
      assert.ok(reversed,'reciprocal ray absent');
      maxOpposite=Math.max(maxOpposite,Math.abs(reversed.length-p.length));
    }
    if(!p.bounce)continue;
    const w=s.scene.walls.find(w=>w.id===p.wallId),b=p.bounce;
    // Tangential components of the unit incident and reflected velocities
    // must agree. Compute at the bounce in the conformal Poincaré chart.
    const theta=g.bearing(b,w.b);
    const left=-Math.cos(g.bearing(b,check.origin)-theta);
    const right=Math.cos(g.bearing(b,p.image)-theta);
    maxDifference=Math.max(maxDifference,Math.abs(left-right));
    close(g.distance(w.a,b)+g.distance(b,w.b),g.distance(w.a,w.b),1e-9);
    close(g.distance(check.origin,b)+g.distance(b,p.image),p.length,1e-9);
  }
  assert.ok(maxDifference<1e-9);
  assert.ok(maxOpposite<1e-9);
});
test('echo is observational, scoped to the current room and not a save source',()=>{
  const s=field();s.drain();
  const before=s.snapshot();
  const recording=s.ping();
  assert.equal(s.drain()[0].type,'probe');
  assert.deepEqual(s.snapshot(),before);
  s.look(.12,.2);s.advance(.1,{forward:1});
  assert.equal(s.instrumentSnapshot({}).probe,recording);
  assert.deepEqual(recording.origin,before.player.p);
  s.restore(before);
  assert.equal(s.lastProbe,null);
  s.ping();execute(s,main[0]);execute(s,[['next']]);
  assert.equal(s.lastProbe,null);
  assert.ok(make().ping().returns.length>0);
  assert.throws(()=>audio.trace(s.g,s.scene,s.player,NaN));
});
test('the additional key preserves custom field bindings saved before introduction',()=>{
  const old={...game.Profile.defaults};
  delete old.probe;old.light='KeyC';
  const restored=game.Profile.settings({bindings:old}).bindings;
  assert.equal(restored.light,'KeyC');
  assert.notEqual(restored.probe,'KeyC');
  assert.equal(new Set(Object.values(restored)).size,Object.keys(game.Profile.defaults).length);
});
