import test from 'node:test';
import assert from 'node:assert/strict';
import world from '../index.mjs';
import {travel,operate,main,to} from './routes.mjs';
const {field:f,survey:m,config:c,rooms}=world;
const near=(a,b,eps=3e-10)=>assert.ok(Math.abs(a-b)<eps,a+' ≠ '+b);
test('脚下放三钉、原地点拒绝重复、换走向、过门收钉、进度与存档隔离',()=>{
  const g=to(2);
  travel(g,'pin0');assert.ok(g.ruler('pin').ok);
  assert.equal(g.ruler('pin').code,'near-pin');
  travel(g,'pin1');g.ruler('pin');travel(g,'pin2');g.ruler('pin');
  assert.equal(g.ruler('pin').code,'full');
  const a=g.view().survey;
  near(a.rotation,-Math.PI/12);near(a.defect,Math.PI/12);
  near(a.angles[0],Math.PI/2);near(a.angleSum,11*Math.PI/12);
  assert.equal(a.cut,false);
  const h=world.load(g.serialize());assert.deepEqual(h.view().survey,a);
  h.ruler('reverse');near(h.view().survey.rotation,Math.PI/12);
  assert.equal(h.view().done,false);
  main[2](h);assert.equal(h.view().survey.points.length,3);
  operate(h,'next','enter');assert.equal(h.view().survey.points.length,0);
  const v=g.view();v.survey.legs[0].segments[0][0].x=.9;
  near(g.view().survey.points[0].x,0);
  const bad=g.save();bad.pose.marks[0].x=.999;assert.throws(()=>world.load(bad));
  const repeated=g.save();repeated.pose.marks[2]=repeated.pose.marks[0];assert.throws(()=>world.load(repeated));
});
test('商面量尺。三段最短弧可围一整圈，此时不套三角角亏',()=>{
  const pts=[-.67,0,.67].map(x=>m.fermi(x,0));
  const a=f.inspect(rooms.r7,pts);
  assert.equal(a.winding,1);assert.equal(a.defect,null);near(a.total,2);near(a.rotation,0);
  assert.equal(a.legs[2].segments.length,2);
  const b=f.inspect(rooms.r7,[...pts].reverse());
  assert.equal(b.winding,-1);near(b.total,2);
  const c=f.inspect(rooms.r7,[m.fermi(-.5,.2),m.fermi(.5,0),m.fermi(.1,-.22)]);
  assert.ok(c.ambiguous);
  const g=to(7);
  travel(g,'plus');
  const back=g.view().objects.find(o=>o.id==='minus');
  near(back.distance,.30);near(back.chartDistance,1.70);assert.equal(back.near,false);
  g.ruler('pin');operate(g,'plus','cross');
  assert.equal(g.view().survey.points.length,1);
  g.ruler('pin');near(g.view().survey.total,.32);
});
test('两次接缝、净数归零。量尺角亏与连续展开图逐项一致，包含等距粘接微分',()=>{
  const pts=[m.fermi(.94,.22),m.fermi(-.85,.22),m.fermi(-.93,-.26)];
  const r=f.inspect(rooms.r7,pts);
  const unfolded=[pts[0],m.shift(pts[1],2),m.shift(pts[2],2)];
  assert.equal(r.winding,0);assert.ok(!r.ambiguous);
  assert.equal(r.legs.filter(l=>l.k).length,2);
  near(r.defect,m.angleDefect(unfolded));
  near(r.rotation,m.trace([...unfolded,unfolded[0]]).rotation);
  near(Math.abs(r.rotation),r.defect);
  for(const leg of r.legs) {
    near(leg.segments.reduce((t,[a,b])=>t+m.distance(a,b),0),leg.length);
    for(const [a,b] of leg.segments) {
      assert.ok(m.contains(rooms.r7.cells[0].outline,a));
      assert.ok(m.contains(rooms.r7.cells[0].outline,b));
    }
  }
});
test('柱面最短弧在覆盖空间中用洛伦兹距离独立核验，正逆角相消',()=>{
  const sample=[[-.94,.2],[-.59,-.27],[-.15,.23],[.43,-.33],[.95,.64]];
  const {cosh,sinh,acosh}=Math;
  for(const [s,t] of sample) for(const [u,v] of sample) if(s!==u) {
    const candidates=[-3,-2,-1,0,1,2,3].map(k=>acosh(cosh(t)*cosh(v)*cosh(s-u-2*k)-sinh(t)*sinh(v)));
    const a=m.fermi(s,t),b=m.fermi(u,v);
    const forward=f.leg(rooms.r7,a,b),back=f.leg(rooms.r7,b,a);
    near(forward.length,Math.min(...candidates));
    near(forward.length,back.length);
    near(m.wrap(forward.rotation+back.rotation),0);
    near(m.wrap(forward.heading-back.back),0);
  }
});
test('档案室穿墙测线与实际穿道清楚区分，近共线点不声称存在角亏',()=>{
  const g=to(4);
  for(const id of ['n0','n1']) {travel(g,id);g.ruler('pin');}
  assert.ok(g.view().survey.cut);
  g.ruler('undo');travel(g,'hub');g.ruler('pin');
  assert.ok(!g.view().survey.cut);
  g.ruler('clear');assert.deepEqual(g.view().survey.points,[]);
  const a=f.inspect(rooms.r0,[c.lampP[0],c.lampP[1],c.lampP[3]]);
  assert.ok(a.degenerate);near(a.defect,0);near(a.rotation,0);
});
