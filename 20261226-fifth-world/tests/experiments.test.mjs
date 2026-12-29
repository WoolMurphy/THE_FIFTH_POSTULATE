import test from 'node:test';
import assert from 'node:assert/strict';
import world from '../index.mjs';
import {to,main,operate} from './routes.mjs';
const {survey:m,instruments:d,config:c}=world;
const near=(x,y,tol=2e-10)=>assert.ok(Math.abs(x-y)<=tol,String(x)+' != '+String(y));
const {PI,exp,asinh,atanh,cosh,sinh}=Math;

test('延长镜全端字与双曲垂足独立相符，背向的半条射线不会误报撞轨',()=>{
  const {a,b}=c.track;
  for(let j=0;j<24;j++) {
    const prediction=d.extendRail(j,0);
    const meeting=j<=3||j>=21;
    assert.equal(prediction.meet,meeting?'finite':j===4||j===20?'ideal':'apart');
    if(meeting) {
      const q=d.extendRail(j,prediction.cutAt);
      near(q.gap,0);near(m.distance(q.p,q.foot),0);
      near(m.klein(q.p).x,.5);
      assert.ok(d.extendRail(j,prediction.cutAt+.02).gap<0);
    } else assert.equal(prediction.cutAt,null);
    for(const s of [0,.25,.5,1,2,4,6,8]) {
      const r=d.extendRail(j,s);
      near(m.distance(m.zero,r.p),s,1e-10);
      near(m.klein(r.foot).x,.5);
      near(m.distance(r.p,r.foot),Math.abs(r.gap),3e-9);
      near(m.projectOnLine(a,b,r.p).t,r.gap,2e-9);
      if(s<=4&&Math.abs(r.gap)>.001)
        near(Math.abs(m.turn(m.along(a,b,-2),r.foot,r.p)),PI/2,1e-8);
    }
  }
  assert.throws(()=>d.extendRail(2,8.01));
  assert.throws(()=>d.extendRail(2,-1));
  assert.throws(()=>d.extendRail(3.5,1));
});

test('同侧拼角纸与两条极限平行、护轨和交叉的短水管分别相符',()=>{
  const g=to(3);main[3](g);operate(g,'brake','fold');
  const v=g.view();
  assert.equal(v.anglePaper.angles.length,2);
  for(const [i,r] of v.anglePaper.angles.entries()) {
    const j=v.instrument.readings.arms[i].shared;
    near(r.alpha,PI/3);near(r.beta,PI/2);near(r.gap,PI/6);
    for(const s of [0,.01,.5,2,4,6,8]) {
      const t=d.extendRail(j,s);
      assert.equal(t.glyph,r.glyph);
      assert.equal(t.meet,'ideal');
      near(t.gap,asinh(exp(-s)/Math.sqrt(3)),1e-14);
      assert.ok(t.gap>0);
    }
  }
  near(d.extendRail(2,0).cutAt,atanh(1/Math.sqrt(3)));
  for(const s of [0,.5,4,7]) near(d.extendRail(6,s).gap,asinh(cosh(s)/Math.sqrt(3)));
});

test('双杆试片区分端距、弧长和扫地面积，底片比较不改地面',()=>{
  const g=world.create(),saved=g.serialize();
  for(const alpha of [0,.002,PI/12,PI/3,PI/2,PI])
    for(const r of [0,.001,c.chainR,2*c.chainR,3*c.chainR,4,6,8]) {
      const a=d.spread(r,alpha),flat=d.spread(r,alpha,0);
      const p=m.radial(.4,r),q=m.radial(.4+alpha,r);
      near(m.distance(p,q),a.chord,5e-10);
      near(a.area,2*PI*(cosh(r)-1));
      near(flat.area,PI*r*r);
      near(flat.chord,2*r*Math.sin(alpha/2));
      assert.ok(a.chord<=a.arc+1e-11&&a.chord<=2*r+1e-11);
      assert.ok(a.chord>=flat.chord-1e-11);
      for(const k of [-4,-1,-.25,-.000000001,0]) {
        const page=d.spread(r,alpha,k),root=Math.sqrt(-k);
        if(k!==0) near(page.width,sinh(root*r)/root,1e-10);
        if(r>0&&r<7) {
          const plus=d.spread(r+1e-5,alpha,k),minus=d.spread(r-1e-5,alpha,k);
          near((plus.area-minus.area)/2e-5/page.circumference,1,2e-8);
        }
      }
    }
  for(const ring of c.rings) near(d.spread(ring.radius,.04).circumference,ring.length);
  assert.throws(()=>d.spread(3,PI+.01));assert.throws(()=>d.spread(3,1,.001));
  assert.equal(saved,g.serialize());
  assert.equal(c.curvature,-1);
});
