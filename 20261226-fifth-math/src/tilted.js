// An unknown vertical direction in H^2 x R. Three transported probes in
// the hinge plane measure the quadratic form (Hol-I)^T (Hol-I).
function createTilted(g,internals) {
  const {positive} = diskMath;
  const {validate} = triangleMath;
  const epsilon = Number.EPSILON;
  const length = p => Math.hypot(p.x,p.y,p.z);
  const divide = (p,d) => ({x:p.x/d,y:p.y/d,z:p.z/d});
  const dot = (p,q) => p.x*q.x+p.y*q.y+p.z*q.z;
  const cross = (p,q) => ({x:p.y*q.z-p.z*q.y,y:p.z*q.x-p.x*q.z,z:p.x*q.y-p.y*q.x});
  const plus = (p,q,s=1) => ({x:p.x+s*q.x,y:p.y+s*q.y,z:p.z+s*q.z});

  function tiltedFrame(o,A,B) {
    const product = g.product;
    const x = product.log(o,A), y = product.log(o,B);
    const a = positive(length(x),'length a'), b = positive(length(y),'length b');
    const u = divide(x,a), v = divide(y,b), n = cross(u,v), sine = length(n);
    if (sine <= 32*epsilon) throw new RangeError('unresolved spatial hinge');
    const C = Math.atan2(sine,dot(u,v));
    // A vertical plane is flat, even if its intrinsic angle is nonzero.
    const e = cross(divide(n,sine),u);
    // Accumulate the signed connection angle in a local chart. Computing
    // w - H(w) would throw away small rotations of non-axis-aligned probes.
    const d=g.orientation(o,A,B) ? Math.abs(g.holonomy([o,A,B]).rotation) : 0;
    return {a,b,C,u,e,d};
  }
  function probeAngle(w,d) {
    const h=Math.hypot(w.x,w.y);
    if (d<1e-8) return h*d/length(w);
    return 2*Math.atan2(h*Math.sin(d/2),Math.hypot(w.z,h*Math.cos(d/2)));
  }
  function measureTiltedHolonomy(o,A,B) {
    const {a,b,C,u,e,d}=tiltedFrame(o,A,B);
    const deflections=[u,e,divide(plus(u,e),Math.SQRT2)].map(w=>probeAngle(w,d));
    return {a,b,C,deflections};
  }
  function measureTiltedProbe(o,A,B,angle) {
    diskMath.finite(angle,'probe angle');
    const {u,e,d}=tiltedFrame(o,A,B), c=Math.cos(angle), s=Math.sin(angle);
    return probeAngle({x:c*u.x+s*e.x,y:c*u.y+s*e.y,z:c*u.z+s*e.z},d);
  }

  function triple(values,label) {
    if (!Array.isArray(values) || values.length!==3) throw new TypeError(label+' must contain three angles');
    return Array.from(values,x=>positive(x,label,true));
  }

  function angularChord(angle) {
    positive(angle,'deflection',true);
    if (angle>=Math.PI) throw new RangeError('deflection must be below pi');
    return angle<1e-8 ? angle : 2*Math.sin(angle/2);
  }
  function spectrum(deflections) {
    const chord = triple(deflections,'deflections').map(angularChord);
    const scale = Math.max(...chord);
    if (!scale) return null;
    const [A,D,W] = chord.map(t=>(t/scale)**2);
    const B = W-(A+D)/2, spread = Math.hypot(A-D,2*B);
    const l = (A+D+spread)/2, det = A*D-B*B;
    const angle=spread===0 ? 0 : Math.atan2(-2*B,D-A)/2;
    return {A,D,B,spread,l,det,scale,angle,signal:scale*Math.sqrt(l)};
  }
  function inferTiltedHolonomy(a,b,C,deflections) {
    validate(a,b,C);
    const measured=spectrum(deflections);
    if (!measured) return {status:'unidentifiable',reason:'zero'};
    const {A,D,B,spread,l,det,scale,signal}=measured;
    const unresolved = {status:'unidentifiable',reason:'resolution'};
    const tol = 128*epsilon*l*l;
    if (det < -tol) throw new RangeError('inconsistent probe Gram matrix');
    if (signal>2+128*epsilon) throw new RangeError('rotation chord exceeds two');
    if (det <= tol) return unresolved;
    let defect = signal<1e-8 ? signal : 2*Math.asin(Math.min(1,signal/2));
    const p = A*Math.cos(C)+B*Math.sin(C);
    const q = Math.sqrt(det)*Math.sin(C);
    const hC = Math.atan2(q,p), limit = Math.atan2(q,-p);
    const ha = a*Math.sqrt(A/l), hb = b*(Math.hypot(p,q)/Math.sqrt(A*l));
    const guard = 256*epsilon*(1+1/Math.sqrt(det));
    if (signal<1.999 && defect > limit+guard)
      throw new RangeError('defect exceeds the horizontal hinge limit');
    if (!ha || !hb || hC>=Math.PI || !q) return unresolved;
    // Near pi, recovering asin from the rounded largest chord can erase
    // the entire complement. In a second ill-conditioned regime it is
    // the tiny gap pi-C_h-D that gets erased. Resolve these on literal
    // inputs, before classifying them as either saturated or impossible.
    let fit;
    if (signal>1.999 || (limit-defect < 1e-5 && scale>1e-12)) {
      const info={};
      const box=solveTilted(a,b,C,deflections,[0,0,0],{bits:256},info);
      if (!box) throw new RangeError('incompatible tilted hinge');
      const [lo,hi]=box.k;
      if (!(lo>0) || !Number.isFinite(hi) || hi-lo>1e-10*lo || !info.defect) return unresolved;
      defect=info.defect;
      const k=lo+(hi-lo)/2;
      fit={status:'negative',k,curvature:diskMath.finite(-k*k,'curvature'),
        bracket:box.k,iterations:info.iterations};
    } else {
      if (limit-defect <= guard) return unresolved;
      fit = g.inferFromHolonomy(ha,hb,hC,defect);
    }
    if (!fit.curvature) return unresolved;
    const inclination = Math.atan2(Math.sqrt(spread/l),Math.sqrt(det)/l);
    return {...fit,defect,inclination,horizontal:{a:ha,b:hb,C:hC},
      gram:[A/l,B/l,D/l], condition:l*l/det, nearSaturation:limit-defect<1e-6};
  }
  // The weak direction is well defined even when bounded noise makes
  // the smaller eigenvalue negative. Never take its square root here.
  function planFourthProbe(deflections) {
    const measured=spectrum(deflections);
    if (!measured) return null;
    return {angle:measured.angle,indefinite:measured.det<0};
  }
  function inferAdaptiveHolonomy(a,b,C,deflections,fourth) {
    validate(a,b,C);
    const m=spectrum(deflections), weak=angularChord(fourth);
    if (!m) return {status:'unidentifiable',reason:'zero'};
    const unresolved={status:'unidentifiable',reason:'resolution'};
    const {signal,angle}=m;
    if (!weak || signal>=2 || weak>signal*(1+64*epsilon)) return unresolved;
    const rho=Math.min(1,weak/signal), low=rho*rho;
    if (!Number.isFinite(1/low)) return unresolved;
    const c=Math.cos(angle), s=Math.sin(angle);
    const cos=Math.cos(C), sin=Math.sin(C);
    const H=s*cos-c*sin, Q=c*cos+s*sin;
    const U=Math.hypot(s,rho*c), V=Math.hypot(H,rho*Q);
    const P=s*H+low*c*Q, Z=rho*sin;
    const ha=a*U, hb=b*V, hC=Math.atan2(Z,P);
    // Avoid a subtraction from pi when a projected hinge becomes a
    // nearly straight line. Keep the tanh product and its complement.
    const cs=Math.sqrt((2-signal)*(2+signal));
    const den=cs*Z+signal*P;
    const gap=P>0 ? Z*(Z/(U*V+P)) : U*V-P;
    const complement=(cs*Z-signal*gap)/den;
    const t=signal*(U*V)/den;
    if (!(ha>0 && hb>0 && Z>0 && den>0 && t>0 && complement>0) ||
        hC>=Math.PI || !Number.isFinite(t+complement)) return unresolved;
    const fit=internals.solveTanhProduct(ha,hb,t,complement);
    if (!fit.curvature) return unresolved;
    const defect=signal<1e-8 ? signal : 2*Math.atan2(signal,cs);
    return {...fit,defect,inclination:Math.acos(rho),horizontal:{a:ha,b:hb,C:hC},
      gram:[s*s+low*c*c,(low-1)*c*s,c*c+low*s*s],condition:1/low,
      nearSaturation:Math.atan2(Z,-P)-defect<1e-6};
  }

  // Certify *all* compatible k, allowing independent absolute angular
  // errors in the three readings. No linearisation and no libm decisions.
  function tiltedBounds(a,b,C,deflections,errors=[0,0,0],options={}) {
    return solveTilted(a,b,C,deflections,errors,options);
  }
  function solveTilted(a,b,C,deflections,errors,options,info) {
    validate(a,b,C);
    const delta = triple(deflections,'deflections'), eta = triple(errors,'errors');
    if (delta.some(x=>x>=Math.PI)) throw new RangeError('deflection must be below pi');
    if (!options || typeof options!=='object' || Array.isArray(options))
      throw new TypeError('expected options object');
    const {bits=192,probe} = options;
    if (!Number.isInteger(bits) || bits<64 || bits>2048)
      throw new RangeError('bits must be an integer in [64,2048]');
    if (probe!==undefined) {
      if (!probe || typeof probe!=='object' || Array.isArray(probe))
        throw new TypeError('expected an extra probe');
      diskMath.finite(probe.angle,'probe angle');
      const d=positive(probe.deflection,'fourth angle',true);
      if (d>=Math.PI) throw new RangeError('deflection must be below pi');
      delta.push(d);
      eta.push(positive(probe.error===undefined ? 0 : probe.error,'fourth error',true));
    }
    const unknown = {k:[0,Infinity],curvature:[-Infinity,0],bits};
    if (delta.every((x,i)=>x<=eta[i])) return unknown; // vertical plane
    const I = proofArithmetic(bits);
    const {one, unit:U, add, sub, scaled, min, max, exact, root, mul, div, outward} = I;
    const {radians,pi} = intervalTrig(I,bits,proofRetry);
    const square = x => {
      const y = mul(x,x);
      return [max(0n,y[0]),y[1]];
    };
    // At a possible pi crossing the true upper endpoint is 4. Clip only
    // after using directed interval operations on literal binary64 inputs.
    function reading(x,i) {
      const e = eta[i];
      if (e>=Math.PI) return [0n,4n*U];
      const [cx,sx]=radians(x,1), [ce,se]=radians(e,1);
      const t=mul(sx,ce), w=mul(cx,se);
      const lo = x<=e ? 0n : 4n*square(sub(t,w))[0];
      const hi = add(I.input(x),I.input(e))[1]>=pi[0] ? 4n*U :
        min(4n*U,4n*square(add(t,w))[1]);
      return [lo,hi];
    }
    // Normalize lengths by a power of two, to preserve the enclosure
    // even when k or k^2 is subnormal or overflows on final conversion.
    const wide = diskMath.dyadic(Math.max(a,b));
    const exponent = wide.n.toString(2).length-1-wide.d;
    const normalized = x => {
      const y=diskMath.dyadic(x);
      return scaled(exact(y.n),bits-y.d-exponent);
    };
    const aa=normalized(a), bb=normalized(b);
    function tanhHalf(x) {
      // e^-x <= 2^-bits for x >= bits, also for x far outside cs().
      if (x[0]>=BigInt(bits)*U) return [U-2n,U];
      const [c,s]=I.cs(x), e=div(one,add(c,s));
      return div(sub(one,e),add(one,e));
    }
    function endpoint(h,j,target,upper) {
      if (!target) return 0n;
      if (target>=U || !h || !j) return upper ? null : 0n;
      // Each update preserves one of two sufficient inequalities.
      // No monotonicity assumption on the rounding *errors* is needed.
      const reached = z => {
        if (info) ++info.iterations;
        const x = tanhHalf(mul(exact(z),exact(h)));
        const y = tanhHalf(mul(exact(z),exact(j)));
        return mul(x,y)[upper ? 0 : 1]>=target;
      };
      const cap = BigInt(bits+1)*U*U/min(h,j)+1n;
      let lo = 0n, hi = min(cap, max(2n,4n*I.isqrt(target*U*U*U/(h*j))));
      while (!reached(hi)) {
        if (hi===cap) return upper ? null : hi;
        lo=hi; hi=min(cap,2n*hi);
      }
      for (let n=0;n<84 && hi-lo>1n;++n) {
        const mid=(lo+hi)>>1n;
        if (reached(mid)) hi=mid;
        else lo=mid;
      }
      return upper ? hi : lo;
    }
    function range(length1,length2,t) {
      if (t[0]>=U || t[1]<=0n) return null;
      const lo = endpoint(length1[1],length2[1],max(0n,t[0]),false);
      const hi = endpoint(length1[0],length2[0],t[1],true);
      if (hi!==null && lo>hi) return null;
      const k = [outward(lo,false,exponent),hi===null ? Infinity : outward(hi,true,exponent)];
      const Klo = hi===null ? -Infinity : outward(-hi*hi,false,bits+2*exponent);
      return {k,curvature:[Klo,outward(-lo*lo,true,bits+2*exponent)||0],bits};
    }
    try {
      const [A,T,W,F]=delta.map(reading);
      const B=sub(W,scaled(add(A,T),-1));
      let det=sub(mul(A,T),square(B));
      const spread=root(add(square(sub(A,T)),scaled(square(B),2)));
      const l=scaled(add(add(A,T),spread),-1);
      if (F) {
        // Rotate M to (h,q), with q the specified fourth direction.
        // Intersection before taking the determinant is essential when
        // its tiny weak eigenvalue was lost in the first three boxes.
        const [c,s]=radians(probe.angle);
        const cc=square(c),ss=square(s),cs=mul(c,s),twice=scaled(mul(B,cs),1);
        const qq=add(add(mul(A,cc),mul(T,ss)),twice);
        const hh=sub(add(mul(A,ss),mul(T,cc)),twice);
        const hq=add(mul(sub(A,T),cs),mul(B,sub(ss,cc)));
        const weak=[max(F[0],qq[0]),min(F[1],qq[1])];
        if (weak[0]>weak[1] || !weak[1]) return null;
        const rotated=sub(mul(hh,weak),square(hq));
        det=[max(det[0],rotated[0]),min(det[1],rotated[1])];
        if (det[0]>det[1]) return null;
        l[0]=max(l[0],max(weak[0],hh[0]));
        if (l[0]>l[1]) return null;
      }
      if (det[1]<=0n || l[0]>=4n*U) return null;
      // Every compatible Gram matrix has lambda >= every reading.
      l[0]=max(l[0],max(W[0],max(A[0],T[0])));
      const s=scaled(root(l),-1);
      const coarse = () => range(aa,bb,[s[0],U]); // t >= s and h_i <= 1
      if (det[0]<=0n || l[0]<=0n || A[0]<=0n) return coarse();
      const c=root(sub(one,scaled(l,-2)));
      if (info) {
        info.defect=2*Math.atan2(outward(s[0],false),outward(c[0],false));
        info.iterations=0;
      }
      const [cos,sin]=radians(C);
      const P=add(mul(A,cos),mul(B,sin)), Q=mul(root(det),sin);
      const L=root(add(square(P),square(Q)));
      const den=add(mul(Q,c),mul(P,s));
      if (den[1]<=0n) return null;
      const num=mul(s,L);
      if (num[0]>=den[1]) return null;
      if (den[0]<=0n) return coarse();
      const t=div(num,den);
      t[0]=max(s[0],t[0]);
      const h=root(div(A,l)), j=div(L,root(mul(A,l)));
      h[1]=min(h[1],U); j[1]=min(j[1],U);
      if (h[1]<h[0] || j[1]<j[0]) return null;
      return range(mul(aa,h),mul(bb,j),t);
    } catch (err) {
      if (err!==proofRetry) throw err;
      return unknown;
    }
  }

  return {measureTiltedHolonomy,measureTiltedProbe,inferTiltedHolonomy,planFourthProbe,
    inferAdaptiveHolonomy,tiltedBounds};
}
