'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const g = require('..');
const O={x:0,y:0,z:0}, C=Math.PI/2;
const near=(x,y,e=2e-12)=>assert.ok(Math.abs(x-y)<=e,x+' vs '+y);
const inside=(box,k)=>assert.ok(box && box.k[0]<=k && box.k[1]>=k &&
  box.curvature[0]<=-k*k && box.curvature[1]>=-k*k);

test('adaptive | after an indefinite first measurement, redo the weak direction',()=>{
  const u=Math.SQRT1_2;
  for(const r of [.01,.001,.0001,1e-5,1e-6]){
    const z=Math.sqrt((1-r*r)/2);
    const A=g.product.exp(O,{x:u,y:-r*u,z}), B=g.product.exp(O,{x:u,y:r*u,z:-z});
    const e=r**2.5/64;
    const d=g.measureTiltedHolonomy(O,A,B).deflections.map((v,i)=>v+(i===2?.9:-.9)*e);
    const p=g.planFourthProbe(d);
    assert.ok(p.indefinite);
    near(p.angle,-Math.PI/4);
    const fourth=g.measureTiltedProbe(O,A,B,p.angle)+.9*e;
    const est=g.inferAdaptiveHolonomy(1,1,C,d,fourth);
    assert.equal(est.status,'negative');
    near(est.k,1,1.1*e/(r*r));
    const args=[1,1,C,d,[e,e,e]];
    const box3=g.tiltedBounds(...args);
    const box4=g.tiltedBounds(...args,{probe:{angle:p.angle,deflection:fourth,error:e}});
    inside(box3,1); inside(box4,1);
    assert.equal(box3.k[1],Infinity);
    assert.ok(box4.k[1]-box4.k[0] < 3*e/(r*r));
  }
});

// Product tangent data without disk positions. The horizontal triangle
// defect comes from right triangles, and a probe is compared by its
// dot and cross norm with a directly rotated vector.
function analytic(k,a,b,C,phi,rho) {
  const project = t=>[Math.cos(t-phi),rho*Math.sin(t-phi)];
  const [x,y]=project(0),[z,w]=project(C);
  const U=Math.hypot(x,y),V=Math.hypot(z,w);
  const angle=Math.atan2(x*w-y*z,x*z+y*w);
  const R=Math.tanh(k*a*U/2)*Math.tanh(k*b*V/2);
  const d=2*Math.atan2(R*Math.sin(angle),1-R*Math.cos(angle));
  const read=t=>{
    const [u,v]=project(t),h=Math.hypot(u,v),q=Math.sqrt(1-rho*rho)*Math.sin(t-phi);
    return Math.atan2(Math.hypot(h*q*Math.sin(d),h*q*(1-Math.cos(d)),h*h*Math.sin(d)),
      h*h*Math.cos(d)+q*q);
  };
  return {read,angles:[0,C0,Math.PI/4].map(read)};
}
const C0=Math.PI/2;
test('adaptive | nonorthogonal arms, signed weak direction, and a freely rotated redundant probe',()=>{
  for(const [k,a,b,angle,phi,rho] of [
    [.5,.55,1.7,1.8,.21,.2],[1.5,.7,1,.51,2.24,.75],[1,.8,2,2.1,2.7,.04],
    [2,1,.65,.8,.43,1],[1,.8,1.1,2.8,1.57,.001],[1,1,1,1.8,.2,.0001]
  ]){
    const {read,angles}=analytic(k,a,b,angle,phi,rho);
    const plan=g.planFourthProbe(angles);
    const fit=g.inferAdaptiveHolonomy(a,b,angle,angles,read(plan.angle));
    assert.equal(fit.status,'negative');near(fit.k,k,2e-9);
    near(Math.cos(fit.inclination),rho,1e-10);
    for(const t of [plan.angle,.705,-3.111,3.234]){
      const e=1e-11,probe={angle:t,deflection:read(t),error:e};
      inside(g.tiltedBounds(a,b,angle,angles,[e,e,e],{probe}),k);
    }
  }
});
test('adaptive | arbitrary fourth probe is an added constraint, never a free fit',()=>{
  const d=[.2,.2,.2];
  const solve=(probe,errors)=>g.tiltedBounds(1,1,1,d,errors,{probe});
  assert.equal(solve({angle:0,deflection:.25}),null);
  assert.equal(solve({angle:Math.PI/4,deflection:.4,error:1e-3},[.01,.01,.01]),null);
  assert.equal(solve({angle:.7,deflection:0}),null);
  assert.ok(solve({angle:1.4,deflection:.2}));
  assert.equal(g.tiltedBounds(1,1,1,[0,0,0],undefined,{probe:{angle:.2,deflection:.1}}),null);
  assert.equal(g.planFourthProbe([0,0,0]),null);
  assert.equal(g.inferAdaptiveHolonomy(1,1,C,d,0).status,'unidentifiable');
  assert.equal(g.inferAdaptiveHolonomy(1,1,C,[0,0,0],0).status,'unidentifiable');
  for(const probe of [3,null,{}, {angle:0,deflection:Math.PI}, {angle:0,deflection:1,error:-.01}])
    assert.throws(()=>solve(probe));
});
