'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const g=require('..');
const near=(x,y,e=2e-10)=>assert.ok(Math.abs(x-y)<=e, x+' vs '+y);
const inside=(range,x)=>assert.ok(range[0]<=x && x<=range[1]);
function check(t,id,res) {
  let current=id;
  for(const step of res.steps) {
    assert.equal(step.from,current);
    const next=t.neighbor(current,step.side);
    assert.equal(step.id,next.id);assert.equal(step.back,next.back);
    current=next.id;
  }
  assert.equal(current,res.id);
  assert.equal(t.walk(current,res.steps.map(x=>x.back).reverse()),id);
  if(res.status==='interior'||res.status==='seam') {
    inside(res.bounds.x,res.point.x);inside(res.bounds.y,res.point.y);
    inside(res.bounds.rotation,res.rotation);
    assert.ok(res.rotation>=-Math.PI && res.rotation<Math.PI);
  }
}

test('chart descent | independently developed two-ring rooms recover local position and frame',()=>{
  for(const [p,q] of [[5,4],[4,6],[3,7],[7,3],[8,8],[6,4]]) {
    const t=g.createTiling({p,q,seed:'orient',parentMode:'seeded'});
    const origin=t.walk(t.root,[0,1,0,2,1,1,0]);
    let count=0;
    for(const room of t.patch(origin,2)) {
      const local=g.move(g.origin,1.23+count++*.51,t.metrics.inradius*.4);
      const point=g.apply(room.transform,local);
      const res=t.recenter(origin,point);
      assert.equal(res.status,'interior');
      assert.equal(res.roomId,room.id);
      near(g.distance(res.point,local),0);
      near(g.wrapAngle(res.rotation+g.applyAngle(room.transform,local,0)),0);
      check(t,origin,res);
    }
  }
});

// Exact comparison on a 2^-1074 integer grid. For {4,6} the first
// horizontal chart change is (1-sqrt(3)x)/(sqrt(3)-x). No calls to
// trigonometric functions, production fixed-point code, or tolerances.
const U=1n<<1074n;
function lift(v) {
  const data=new DataView(new ArrayBuffer(8));
  data.setFloat64(0,Math.abs(v));
  const b=data.getBigUint64(0), e=Number(b>>52n);
  return BigInt(Math.sign(v)) * (e?((1n<<52n)|(b&((1n<<52n)-1n)))<<BigInt(e-1):b);
}
function compare(x,z) {
  const a=U*U+lift(x)*lift(z), b=U*(lift(x)+lift(z));
  return b<0n?1n:a*a-3n*b*b;
}
test('chart descent | oriented enclosures independently checked by the exact square-root comparison',()=>{
  const t=g.createTiling({p:4,q:6});
  for(const x of [.318,.32,.42,.5,.5773502691896257,.5773502691896258,.6,.7,.75]) {
    const res=t.recenter(t.root,{x,y:0},{tolerance:0});
    assert.equal(res.steps.length,1); assert.equal(res.status,'interior');
    assert.ok(compare(x,res.bounds.x[0])>=0n);
    assert.ok(compare(x,res.bounds.x[1])<=0n);
    assert.equal(res.rotation,-Math.PI);
    assert.equal(res.point.y,0);
    inside(res.bounds.rotation,-Math.PI);
  }
  for(const x of [.3178372451957822,.31783724519578227,.3178372451957823]) {
    const r=t.recenter(t.root,{x,y:0},{tolerance:0});
    assert.equal(r.status,'interior');
    assert.equal(r.steps.length,compare(x,x)<0n?1:0);
  }
});

test('chart descent | supporting-line bands retain seams and both vertex sides without tie-breaking',()=>{
  for(const k of [.2,1,2.3,1e60]) {
    const m=g.create({curvature:-k*k}),t=m.createTiling({p:5,q:4});
    for(let i=0;i<5;i++) {
      const r=t.recenter(t.root,t.vertices[i]);
      assert.equal(r.status,'seam');assert.equal(r.roomId,null);
      assert.deepEqual(r.sides,[(i+4)%5,i].sort((a,b)=>a-b));
      assert.equal(r.steps.length,0);
      const s=t.metrics.inradius,angle=2*Math.PI*i/5;
      for(const x of [-2,-.5,0,.5,2]){
        const point=m.move(m.origin,angle,s+x*1e-7/k);
        const f=t.recenter(t.root,point,{tolerance:1e-7/k});
        assert.equal(f.status,Math.abs(x)<1?'seam':'interior');
        if(f.status==='seam')assert.deepEqual(f.sides,[i]);
        else assert.equal(f.id,x>0?t.neighbor(t.root,i).id:t.root);
        check(t,t.root,f);
      }
    }
  }
});
test('chart descent | long endpoint, restart from original inputs and explicit resource limits',()=>{
  const t=g.createTiling();
  for(const point of [g.move(g.origin,.23,24),{x:1-Number.EPSILON,y:0}]){
    const low=t.recenter(t.root,point,{maxBits:128});
    assert.equal(low.status,'inconclusive');assert.equal(low.roomId,null);
    assert.ok(!Object.hasOwn(low,'point'));check(t,t.root,low);
    const partial=t.recenter(t.root,point,{maxCrossings:1});
    assert.equal(partial.status,'limit');assert.equal(partial.roomId,null);
    assert.equal(partial.steps.length,1);check(t,t.root,partial);
    const full=t.recenter(t.root,point);
    assert.equal(full.status,'interior');assert.ok(full.precisionBits>128);
    assert.ok(full.steps.length>15);check(t,t.root,full);
    const again=t.recenter(full.id,full.point);
    assert.equal(again.id,full.id); assert.equal(again.rotation,0);
    assert.deepEqual(again.point,full.point);
    assert.ok(g.containsPoint(t.vertices,full.point));
  }
  assert.throws(()=>t.recenter('bad',g.origin));
  assert.throws(()=>t.recenter(t.root,{x:1,y:0}));
  for(const opts of [{maxBits:127},{maxBits:16385},{maxCrossings:-1},{tolerance:-1},
    {tolerance:t.metrics.inradius}]) assert.throws(()=>t.recenter(t.root,g.origin,opts));
});
test('chart descent | ray hit room agrees off seams, whereas an endpoint may cross a shut door',()=>{
  const t=g.createTiling();
  for(const angle of [.19,-.74,1.53,2.88]){
    const distance=7.5, dest=g.move(g.origin,angle,distance);
    const f=t.recenter(t.root,dest), ray=t.traceGeodesic(t.root,g.origin,angle,distance);
    assert.equal(ray.status,'complete'); assert.equal(ray.roomId,f.roomId);
    near(g.distance(f.point,ray.point),0,2e-11);
    near(g.wrapAngle(angle+f.rotation-ray.heading),0,2e-11);
  }
  const travel=t.traceGeodesic(t.root,g.origin,0,t.metrics.centerDistance,{respectDoors:true,doorWidth:0});
  assert.notEqual(travel.status,'complete');
  const f=t.recenter(t.root,g.move(g.origin,0,t.metrics.centerDistance));
  assert.equal(f.roomId,t.neighbor(t.root,0).id);
});
