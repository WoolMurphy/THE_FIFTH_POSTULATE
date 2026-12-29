// Independent check of the *actual packed rule*, with new lamps concentrated
// in the transition region. No browser, shader or quadrature reference imports.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import '../renderer.js';
const M=globalThis.FP.renderer.math;
const nodes=Function('"use strict";\n'+readFileSync(new URL('../src/gl.js',import.meta.url),'utf8')+'\nreturn airNodes;')();
const {PI,cos,sin,exp,atan,tan,sinh,cosh,asinh,hypot,sqrt,max,min,abs}=Math;
let momentError=0;
for (let n=1;n<=16;n++) {
  const data=nodes(n);
  assert.equal(data.length,4*n);
  let w=0,z=0;
  for (let i=0;i<n;i++) {
    if (data[4*i+2]<0) w+=data[4*i+3];else z+=data[4*i+3];
    if (i>0) assert.ok(data[4*i]>data[4*i-4]);
  }
  assert.ok((n===1 || abs(w-1)<1e-6) && abs(z-1)<1e-6);
  for (let power=0;power<2*n;power++) {
    let value=0;
    for (let i=0;i<n;i++) value+=data[4*i+1]*data[4*i]**power;
    momentError=max(momentError,abs(value-1/(power+1)));
  }
}
assert.ok(momentError<1.5e-7);
// Adaptive Simpson in the original ray parameter. Split at the lamp's
// projection and on both sides of its core so that a thin peak is sampled.
function integrate(f,a,b,tol) {
  function refine(a,b,x,y,z,old,eps,depth) {
    const m=(a+b)/2,u=f((a+m)/2),v=f((m+b)/2),h=(b-a)/12;
    const left=h*(x+4*u+y),right=h*(y+4*v+z);
    const d=left+right-old;
    if (abs(d)<15*eps || !depth) return left+right+d/15;
    return refine(a,m,x,u,y,left,eps/2,depth-1)+refine(m,b,y,v,z,right,eps/2,depth-1);
  }
  const x=f(a),y=f((a+b)/2),z=f(b);
  return refine(a,b,x,y,z,(b-a)*(x+4*y+z)/6,tol,16);
}
const seed=0x3102ab47;
let state=seed;
function rand() { state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296; }
const runs=[4,8,12,16],errors=runs.map(()=>[]),totals=runs.map(()=>0);
let flux=0,largestDisagreement=0;
const count=192;
for (let i=0;i<count;i++) {
  const k=.5+rand(),K=-k*k,w=rand()*1.9-.95,q=sqrt(1-w*w);
  const core=.078+rand()*.247,B=core*(.125+.25*rand()),a=rand()*2*PI;
  const width=2.3+rand()*2.4,range=2.5+rand()*2,scale=B*cos(a),across=B*sin(a);
  const tau=i%3===0?core*rand()*.83:i%3===1?width-core*rand()*.83:width*(.14+rand()*.72);
  const foot=q*tau+w*scale,Z=w*tau-q*scale,g=rand()*.95-.4,density=.05+rand()*.17;
  const p=M.along([0,0],0,foot,K),lamp=M.along(p,PI/2,across,K);
  const value=t=>{
    const obs=[Math.tanh(.5*k*q*t),0],r=M.distance(obs,lamp,K);
    const dz=Z-w*t,d=hypot(r,dz);
    if (d>=range) return 0;
    const mu=(q*r*cos(M.bearing(obs,lamp))+w*dz)/d;
    const phase=(1-g*g)/(4*PI*(1+g*g-2*g*mu)**1.5);
    return M.lightFalloff(r,dz,K,core)*phase*density*exp(-density*(t+d))*(1-(d/range)**4)**2;
  };
  const panels=[0,...[tau-core,tau,tau+core].filter(x=>x>0&&x<width),width];
  const integral=eps=>panels.slice(1).reduce((a,x,i)=>a+integrate(value,panels[i],x,eps),0);
  const exact=integral(1e-12);
  largestDisagreement=max(largestDisagreement,abs(integral(1e-10)-exact)/exact);
  flux+=exact;
  const b=hypot(B,core),reach=sqrt(range*range-B*B);
  const lo=atan(max(-tau,-reach)/b),hi=atan(min(width-tau,reach)/b);
  const x=(B/core-.125)/.25,whole=x*x*(3-2*x);
  const factor=k*foot,A=cosh(k*across),h=sinh(k*across);
  runs.forEach((n,j)=>{
    const rule=nodes(n);
    let approx=0;
    for (let m=0;m<n;m++) {
      const z=4*m,s=rule[z+2]<0?-lo:hi;
      const angle=s*rule[z+2]*(1-whole)+(lo+rule[z]*(hi-lo))*whole;
      const delta=s*rule[z+3]*(1-whole)+(hi-lo)*rule[z+1]*whole;
      const x=b*tan(angle),t=tau+x;
      const H=A*sinh(factor-k*q*t),sh=hypot(h,H),r=asinh(sh),rho=r/k;
      const dz=Z-w*t,d=hypot(rho,dz);
      if (d>=range) continue;
      const ratio=sh<.014?1-r*r/6:r/sh;
      const mu=(q*H*(ratio/k)+w*dz)/d;
      const phase=(1-g*g)/(4*PI*(1+g*g-2*g*mu)**1.5);
      approx+=delta*(b*b+x*x)/b*ratio/(d*d+core*core)*exp(-density*(t+d))*
        (1-(d/range)**4)**2*phase*density;
    }
    errors[j].push(abs(approx-exact)/exact);totals[j]+=abs(approx-exact);
  });
}
const results=runs.map((n,j)=>{
  const sorted=errors[j].sort((a,b)=>a-b);
  return {n,median:sorted[count/2],p95:sorted[Math.ceil(.95*count)-1],max:sorted.at(-1),L1:totals[j]/flux};
});
assert.ok(largestDisagreement<1.e-6,'reference '+largestDisagreement);
assert.ok(results.every(r=>Number.isFinite(r.L1)) && results[3].L1<results[0].L1);
console.log('Air quadrature holdout PASS',JSON.stringify({seed,count,momentError,largestDisagreement,results}));
