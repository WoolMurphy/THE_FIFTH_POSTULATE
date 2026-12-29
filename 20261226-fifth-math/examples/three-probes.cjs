'use strict';
// Research companion for D.11. All inputs are physical angles, except the
// printed scale k. No access to the unknown vertical or to a geometry instance.
// This is a point estimator. It is not a certified confidence interval.
const chord = angle => 2*Math.sin(angle/2);
const angle = value => 2*Math.asin(value/2);

function threeProbes(a,b,C,sigma,read,{fixedAxis=false,firstAngle=0}={}) {
  if(!Number.isFinite(firstAngle) || Math.abs(firstAngle)>2*Math.PI)
    throw new RangeError('Select a first angle within one turn');
  if (![a,b,C,sigma].every(Number.isFinite) || !(a>0 && b>0 && C>0 && C<Math.PI &&
       sigma>0 && sigma<=.1) || typeof read!=='function')
    throw new RangeError('Expected positive lengths, 0<C<pi, 0<sigma<=0.1 and read(direction)');
  const samples=[];
  const observe = relative => {
    const direction=firstAngle+relative;
    const sample=read(direction);
    if(!Number.isFinite(sample)) throw new RangeError('Expected a finite angle');
    const reading=Math.max(0,Math.min(Math.PI,sample));
    samples.push({direction,reading});
    return chord(reading);
  };
  const unresolved=reason=>({status:'inconclusive',reason,samples});
  const A=observe(0);
  if (!A) return unresolved('zero first chord');
  const f=(sigma*Math.log(1/sigma))**(5/11);
  // The pointwise protocol assumes the same strong axis in the sequence
  // of instruments. It is not a uniform guarantee over unknown azimuths.
  const adaptiveGap=fixedAxis?Math.sqrt(sigma)/A:Math.min(A**.2,A/f**.8);
  const e=Math.min(.5, Math.max(Math.sqrt(A),adaptiveGap));
  const d=Math.sqrt((1-e)*(1+e));
  const B=observe(Math.atan2(e,d));
  if (!B) return unresolved('zero second chord');
  // Work in units of the largest of the first two chords.
  const units=Math.max(A,B);
  const x=A/units, y=B/units, u=(y-d*x)/e, H=Math.hypot(x,u);
  const z=observe(Math.atan2(x,-u))/units;
  const T=(z*H)**2/(x*y);
  const xx=x*x, xy=x*u-e*T/2, yy=u*u+d*T;
  const det=(z*H-e*T/2)*(z*H+e*T/2);
  const lambda=(xx+yy+Math.hypot(xx-yy,2*xy))/2;
  if (!(det>0 && lambda>0 && Number.isFinite(lambda))) return unresolved('nonpositive or unresolved matrix');
  const r=Math.sqrt(det)/lambda, s=units*Math.sqrt(lambda);
  // The opposite-sign branch may lose the low eigenvalue when the two
  // terms in the determinant become numerically indistinguishable.
  if (!(r>0 && r<=1+1e-12 && s>0 && s<2) ||
      z*H-e*T/2<=64*Number.EPSILON*(z*H+e*T/2))
    return unresolved('floating point resolution');
  // Rotate the inferred quadratic form back to the physical hinge frame.
  // Apply a square root factor before taking norms. This avoids subtracting
  // two nearly equal numbers when the first physical arm is almost vertical.
  const scale=Math.sqrt(lambda);
  const project=t=>{
    const c=Math.cos(t-firstAngle), w=Math.sin(t-firstAngle);
    return [(x*c+xy*w/x)/scale,Math.sqrt(det)*w/(x*scale)];
  };
  const dot=(p,q)=>p[0]*q[0]+p[1]*q[1];
  const axis=project(0), other=project(Math.PI/2), arm=project(C);
  const U=Math.hypot(...axis), V=Math.hypot(...arm), W=dot(axis,arm), si=Math.sin(C);
  // F(k,G) = Y sin C / (1-Y W).  Solve an equivalent equation for Y
  // to avoid forming a nearly supplementary horizontal hinge angle.
  const rhs=s/(r*Math.sqrt((2-s)*(2+s)));
  const wanted=rhs/(si+rhs*W);
  if (!(wanted>0 && wanted*U*V<1)) return unresolved('no finite compatible scale');
  const Y=k=>(Math.tanh(k*a*U/2)/U)*(Math.tanh(k*b*V/2)/V);
  let lo=0, hi=1/Math.max(a,b);
  while (Number.isFinite(hi) && Y(hi)<wanted) hi*=2;
  if (!Number.isFinite(hi) || !hi) return unresolved('scale outside range');
  for(let i=0;i<96;i++){
    const mid=lo+(hi-lo)/2;
    if (mid===lo || mid===hi) break;
    if (Y(mid)<wanted) lo=mid;
    else hi=mid;
  }
  const k=lo+(hi-lo)/2;
  if (!(lo>0 && k*k>0 && Number.isFinite(k*k))) return unresolved('scale outside range');
  return {status:'estimate',k,curvature:-k*k,rho:r,samples,
    relativeSignal:s,gram:[dot(axis,axis),dot(axis,other),dot(other,other)]};
}

if (require.main===module) {
  const g=require('../geometry.js'), O={x:0,y:0,z:0};
  const rho=.001, phi=.55, sigma=rho**2.5/64;
  const arm=t=>g.product.exp(O,{x:Math.cos(t-phi),y:rho*Math.sin(t-phi),
    z:Math.sqrt(1-rho**2)*Math.sin(t-phi)});
  const A=arm(0), C=Math.PI/2, B=arm(C);
  let i=0;
  const result=threeProbes(1,1,C,sigma,direction=>
    g.measureTiltedProbe(O,A,B,direction)+[-.9,-.9,.9][i++]*sigma);
  console.log(JSON.stringify({trueK:g.curvature,rho,sigma,result},null,2));
}
module.exports={threeProbes,chord,angle};
