'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {threeProbes}=require('../examples/three-probes.cjs');
const g=require('..');
const pi=Math.PI, O={x:0,y:0,z:0};

// Forward experiment in H² x R, performed as three independent movements
// of the same triangle. Neither the estimator nor its callback sees rho,phi.
function experiment(k,phi,r,a,b,C,sigma,mask,fixedAxis=false,firstAngle=0){
  const geo=g.create({curvature:-k*k});
  const arm=(t,L)=>geo.product.exp(O,{
    x:L*Math.cos(t-phi),y:L*r*Math.sin(t-phi),
    z:L*Math.sqrt(1-r*r)*Math.sin(t-phi)});
  const A=arm(0,a), B=arm(C,b);
  let i=0;
  return threeProbes(a,b,C,sigma,dir=>
    geo.measureTiltedProbe(O,A,B,dir)+((mask>>i++)&1?1:-1)*sigma,{fixedAxis,firstAngle});
}

test('D.11 | quadratic interpolation covers both signs, general arms and tiny first projections',()=>{
  for(const [k,a,b,C] of [[1,1,1,pi/2],[1.5,.7,1.27,2.3],[.8,1.42,.62,.72]]){
    for (const r of [.3,.03,.003,.0003]){
      for(const phi of [0,.71,-.3,1.643,pi/2,pi/2+r*.5,pi/2+Math.sqrt(r),-2.238]){
        const fit=experiment(k,phi,r,a,b,C,1e-15,0);
        assert.equal(fit.status,'estimate',JSON.stringify({fit,k,phi,r}));
        assert.equal(fit.samples.length,3);
        assert.ok(Math.abs(fit.k-k)<3e-6,JSON.stringify({fit,k,phi,r}));
        assert.ok(Math.abs(fit.rho-r)/r<3e-6);
        const [A,B,D]=fit.samples.map(({direction})=>direction);
        const proj=t=>Math.cos(t-phi);
        const [u,v,w]=fit.gram;
        for(const dir of [A,B,D,0,pi/4,pi/2]){
          const c=Math.cos(dir),s=Math.sin(dir);
          assert.ok(Math.abs(u*c*c+2*v*s*c+w*s*s-(r*r+(1-r*r)*proj(dir)**2))<1e-8);
        }
      }
    }
  }
});

test('D.11 | all noise corners, including sign reversal and the two spacing regimes',()=>{
  let reversed=0,firstWeak=0;
  for(const r of [2**-5,2**-8,2**-11,2**-14]){
    const sigma=r**2.5/64;
    for(const phi of [0,.55,-.63,pi/2,pi/2+.2*r,pi/2+r,pi/2+.05,pi/2-.4,pi/2+.3*r**.25]){
      for(let mask=0;mask<8;mask++){
        const fit=experiment(1,phi,r,1,1,pi/2,sigma,mask);
        assert.equal(fit.status,'estimate',JSON.stringify({fit,phi,r,mask}));
        const t=fit.samples[1].direction;
        if(Math.cos(phi)*Math.cos(t-phi)<0) reversed++;
        if(Math.abs(Math.cos(phi))<2*r) firstWeak++;
        assert.ok(Math.abs(fit.k-1)<.08,JSON.stringify({fit,phi,r,mask}));
      }
    }
  }
  assert.ok(reversed>0 && firstWeak>0);
  assert.equal(threeProbes(1,1,1,.01,()=>0).status,'inconclusive');
  assert.throws(()=>threeProbes(1,1,1,0,()=>1));
  assert.throws(()=>threeProbes(1,1,1,.01,()=>NaN));
  assert.throws(()=>threeProbes(1,1,1,.01,()=>0,{firstAngle:Infinity}));
});

test('D.11 | fixed strong azimuth or first projection of the order of rho',()=>{
  for(const r of [2**-7,2**-10,2**-13,2**-16]){
    const sigma=r**2.1/4096;
    for(const phi of [0,.55,-.63,Math.PI/2,Math.PI/2+r,Math.PI/2-2*r]){
      for(let mask=0;mask<8;mask++){
        const fit=experiment(1,phi,r,1,1,pi/2,sigma,mask,true);
        assert.equal(fit.status,'estimate',JSON.stringify({fit,phi,r,mask}));
        const first=2*Math.sin(fit.samples[0].reading/2);
        const gap=Math.min(.5,Math.max(Math.sqrt(first),Math.sqrt(sigma)/first));
        assert.ok(Math.abs(Math.sin(fit.samples[1].direction)-gap)<1e-14);
        assert.ok(Math.abs(fit.k-1)<.02,JSON.stringify({fit,phi,r,mask}));
      }
    }
  }
});

// A fixed 32-position dial, no simulator randomness. Count the exceptional
// directions by geometry, then compare every sign of the bounded errors.
test('D.11 | selectable first needle and high-probability strategy in original physical frame',()=>{
  const m=32,eta=.25,c=Math.sin(pi*eta/4);
  for(const [r,phi] of [[2**-10,.45],[2**-12,-.9],[2**-13,pi/2]]){
    let omitted=0;
    const sigma=r**2.1/4096;
    for(let j=0;j<m;j++){
      const first=j*pi/m;
      if(Math.abs(Math.cos(phi-first))<c){omitted++; continue;}
      for(let mask=0;mask<8;mask++){
        const out=experiment(1.25,phi,r,.9,1.2,1.1,sigma,mask,true,first);
        assert.equal(out.status,'estimate',JSON.stringify({out,phi,r,mask}));
        assert.equal(out.samples[0].direction,first);
        assert.ok(Math.abs(out.k-1.25)<12*sigma/(r*r),JSON.stringify({out,phi,r,mask}));
        const value=t=>Math.cos(t-phi)**2+r*r*Math.sin(t-phi)**2;
        const [a,b,d]=out.gram;
        assert.ok(Math.abs(a-value(0))<1e-4 && Math.abs(d-value(pi/2))<1e-4);
        assert.ok(Math.abs((a+d)/2+b-value(pi/4))<1e-4);
      }
    }
    assert.ok(omitted<=m*eta && omitted>0);
  }
});

// Separate verification of the two endpoint adversaries. Use a=b=1,
// C=pi/2 and directly evaluate the spatial angles from the half-angle
// holonomy of the projected hinge. All root finding is on the forward map.
const angle=c=>2*Math.asin(c/2);
function root(lo,hi,diff) {
  assert.ok(diff(lo)<=0 && diff(hi)>=0);
  for(let i=0;i<60;i++){
    const mid=(lo+hi)/2;
    if(diff(mid)<0)lo=mid;else hi=mid;
  }
  return (lo+hi)/2;
}
function scene(k,w,wanted,fixFirst=false) {
  const L=Math.hypot(1,w), c=1/L, s=w/L;
  function signal(r) {
    const U=Math.hypot(c,r*s),V=Math.hypot(s,r*c);
    const t=Math.tanh(k*U/2)*Math.tanh(k*V/2);
    const sinH=r/(U*V), cosH=c*s*(1-r*r)/(U*V);
    const D=2*Math.atan2(t*sinH,1-t*cosH);
    return 2*Math.sin(D/2);
  }
  const r=root(0,1e-2,r=>signal(r)*(fixFirst?Math.hypot(c,r*s):1)-wanted);
  const chord=signal(r);
  const read=(p,q)=>angle(chord*Math.hypot(p*c+q*s,r*(q*c-p*s)));
  return {read,r,chord,w};
}

function checkReports(t,scenes,d,e,p,q,reports){
  for(const {r,read} of scenes){
    assert.ok(r>t**5,JSON.stringify({r,t}));
    const actual=[read(1,0),read(d,e),read(p,q)];
    for(let i=0;i<3;i++){
      const ratio=Math.abs(actual[i]-reports[i])/t**11;
      assert.ok(ratio<=1,JSON.stringify({ratio,i,r,t,e,p,q}));
    }
  }
}

test('D.11 | indistinguishable first branch, including a third probe orthogonal to the nominal axis',()=>{
  for(const t of [1/32,1/48,1/64]){
    const tau=t**5, W=t**(-.25), signal=w=>tau*Math.hypot(1,w);
    for(const e of [0,t*t/128]){
      const d=Math.sqrt(1-e*e);
      for(const dir of [0,.4,pi/2,Math.atan2(1,-W),Math.atan2(1,-W)+.025]){
        const p=Math.cos(dir),q=Math.sin(dir);
        const one=scene(1.5,W,signal(W));
        const get=w=>scene(1.9,w,signal(w));
        let other=get(W),last=angle(tau*Math.abs(p+q*W));
        if (Math.abs(p+q*W)<.5){
          last=one.read(p,q);
          const sign=(p+q*W)*q>=0?1:-1;
          const offset=root(0,8*tau*W**3,x=>get(W+sign*x).read(p,q)-last);
          other=get(W+sign*offset);
        }
        checkReports(t,[one,other],d,e,p,q,[angle(tau),angle(tau*Math.abs(d+e*W)),last]);
      }
    }
  }
});

test('D.11 | exact first two reports on separated slope branches, same third report after changing k',()=>{
  for(const t of [1/32,1/48,1/64]){
    const tau=t**5;
    for(const e of [8*t,.55,1]){
      const d=Math.sqrt(1-e*e), B=2*e/t;
      const branches=[-1,1].map(sign=>{
        const w0=(sign*B-d)/e;
        const model=w=>scene(1.5,w,tau,true);
        const w=root(w0-512*t**5,w0+512*t**5,
          w=>sign*(model(w).read(d,e)-angle(B*tau)));
        return model(w);
      });
      for(const dir of [0,.4,pi/2,...branches.map(x=>Math.atan2(1,-x.w))]){
        const p=Math.cos(dir),q=Math.sin(dir);
        const one=branches.reduce((a,b)=>Math.abs(p+q*a.w)>Math.abs(p+q*b.w)?a:b);
        assert.ok(Math.abs(p+q*one.w)>.7);
        const other=scene(1.501,one.w,one.chord);
        checkReports(t,[one,other],d,e,p,q,[angle(tau),angle(B*tau),one.read(p,q)]);
      }
    }
  }
});
