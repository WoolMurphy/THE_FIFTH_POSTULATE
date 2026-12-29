// Absolute *unwrapped* holonomy of n geodesic edges. Repetitions and
// intersections count exactly as travelled. See the two extremal proofs
// and the limitations on simultaneous constraints in mechanisms, C.5.
function polygonAngleGap(q,D) {
  const gap=q*Math.PI-D;
  // Keep the documented Math.PI multiples as open domain boundaries.
  // Just inside the boundary use the true angular residual. Here D>1,
  // so all of its significant bits fit on this 128-bit fractional grid.
  if (!(gap>0 && gap<1e-5*q)) return gap;
  const y=diskMath.dyadic(D);
  const piFloor=0x3243f6a8885a308d313198a2e03707344n;
  return Number(BigInt(q)*piFloor-(y.n<<BigInt(128-y.d)))*2**-128;
}
function regularHolonomyRadius(k,n,D,p) {
  const a=Math.PI*(p/n), h=D/(2*n);
  const gap=polygonAngleGap(n-2*p,D)/(2*n);
  if (!(gap>0)) throw new RangeError('holonomy reaches the ideal limit');
  const top=h<1e-8 ? Math.sqrt(D)/Math.sqrt(2*n) : Math.sqrt(Math.sin(h));
  const bottom=Math.sqrt(2*Math.sin(a)*Math.sin(gap));
  return (2/k)*Math.asinh(top/bottom);
}
function createBudgets(g) {
  const {finite, positive, PI} = diskMath;
  const {k} = g;
  function order(n) {
    if (!Number.isSafeInteger(n) || n<3) throw new RangeError('need n >= 3 edges');
  }
  function target(n,D) {
    order(n);
    D=Math.abs(finite(D,'unwrapped rotation'));
    if (D>=(n-2)*PI) throw new RangeError('need |rotation| < (n-2) pi');
    return D;
  }
  function cycle(n,stride) {
    let repeats=n,r=stride;
    while(r) [repeats,r]=[r,repeats%r];
    return {stride,period:n/repeats,repeats};
  }
  function minPerimeterForHolonomy(n,rotation) {
    const D=target(n,rotation);
    if (!D) return 0;
    const x=PI/n, h=D/(2*n);
    const a=h<1e-8 ? Math.sqrt(D)/Math.sqrt(2*n) : Math.sqrt(Math.sin(h));
    const c=Math.sin(polygonAngleGap(n-2,D)/(2*n));
    const y=a*Math.sqrt(Math.sin(2*x+h))/c;
    return finite((2*n*Math.asinh(y))/k,'minimum perimeter');
  }
  function withLength(n,p,h) {
    const x=PI*(p/n);
    if (h>42) return (n-2*p)*PI;
    const z=Math.sinh(h), s=Math.sin(x), c=Math.cos(x);
    if (z<1e-140) return ((n*z)*c/s)*z;
    // Rationalize hypot(s,z)-s and take an atan2 of the angle difference.
    const d=z*(z/(Math.hypot(s,z)+s));
    return Math.min((n-2*p)*PI,2*n*Math.atan2(c*d,1+s*d));
  }
  function maxHolonomyForPerimeter(n,perimeter) {
    order(n); positive(perimeter,'perimeter',true);
    return withLength(n,1,k*perimeter/(2*n));
  }
  function minDiskForHolonomy(n,rotation) {
    const D=target(n,rotation);
    if (!D) return {radius:0,...cycle(n,1)};
    // Instead of rounding n/4-D/(4pi) at a half-integer, compare the
    // switch value directly. At a represented multiple of pi choose less.
    let p=Math.max(1, Math.round((n-D/PI)/4));
    while(p>1 && D>=(n-4*(p-1)-2)*PI) --p;
    while(D<(n-4*p-2)*PI) ++p;
    return {radius:finite(regularHolonomyRadius(k,n,D,p),'minimum radius'),...cycle(n,p)};
  }

  // For literal binary64 input, compare tanh^2(kR/2) cos(pi/n) to
  // cos((2p+1)pi/n). The left side and n are fixed; the right side
  // decreases. Every decision below uses an outward enclosure.
  function proveDiskStride(n,radius,options={}) {
    order(n); positive(radius,'radius',true);
    const {maxBits=512}=options;
    if (!Number.isInteger(maxBits) || maxBits<64 || maxBits>2048)
      throw new RangeError('maxBits must be an integer in [64,2048]');
    const top=Math.floor((n+1)/4);
    const certified=(p,bits)=>({status:'certified',bits,...cycle(n,p)});
    if (radius===0 || top===1) return certified(1,0);
    const r=diskMath.dyadic(radius), v=diskMath.dyadic(-g.curvature);
    const a=r.n*r.n*v.n, d=2*r.d+v.d;
    if ((a << BigInt(Math.max(-d,0))) >= (16384n << BigInt(Math.max(d,0)))) {
      // kR >= 128. The first switch needs 1-t <= 2 sin(x)sin(2x)/cos(x).
      // The RHS is >= 16/n^2. 4 exp(-128) < 2^-126 < 16/(2^53)^2.
      return certified(1,0);
    }
    for (let bits=Math.min(maxBits,96); ; bits=Math.min(2*bits,maxBits)) {
      try {
        const I=proofArithmetic(bits);
        const {pi,sinCos}=intervalTrig(I,bits,proofRetry);
        const {add,sub,mul,div,one,timesInt,overInt,scaled}=I;
        const x=I.root(scaled(I.exact(a),bits-d));
        const cosh=I.cs(x)[0], t=div(sub(cosh,one),add(cosh,one));
        const cosFrac=m=>{
          // All arguments of sinCos are at most pi/4 after folding.
          const N=BigInt(n);
          return 4n*m<=N ? sinCos(overInt(timesInt(pi,m),N))[0]
            : sinCos(overInt(timesInt(pi,N-2n*m),2n*N))[1];
        };
        const value=mul(t,cosFrac(1n));
        let lo=1,hi=top;
        while(lo<hi) {
          const p=lo+Math.floor((hi-lo)/2);
          const rhs=cosFrac(2n*BigInt(p)+1n);
          if (value[0]>rhs[1]) hi=p;
          else if (value[1]<rhs[0]) lo=p+1;
          else throw proofRetry;
        }
        return certified(lo,bits);
      } catch(err) {
        if (err!==proofRetry) throw err;
        if (bits===maxBits) return {status:'inconclusive',bits};
      }
    }
  }

  function maxHolonomyInDisk(n,radius) {
    order(n); positive(radius,'radius',true);
    if (!radius) return {defect:0,...cycle(n,1)};
    const x=k*radius, a=PI/n;
    // acos(t cos(a))/2, without subtracting two numbers close to one.
    const halfSine=Math.hypot(Math.sin(a/2),Math.sqrt(Math.cos(a)/2)/Math.cosh(x/2));
    const nearest=n*Math.asin(halfSine)/PI;
    let p=Math.min(Math.floor((n+1)/4),Math.max(1,Math.round(nearest)));
    if (Math.abs(Math.abs(nearest-Math.round(nearest))-.5)<32*Number.EPSILON*n) {
      const proof=proveDiskStride(n,radius);
      if (proof.status==='certified') p=proof.stride;
    }
    return {defect:withRadius(n,p,x),...cycle(n,p)};
  }
  function withRadius(n,p,x) {
    const angle=2*PI*(p/n);
    const limit=(n-2*p)*PI;
    return x>96 ? limit : x<1e-8 ? (n*x*Math.sin(angle)/2)*x :
      Math.min(limit,n*triangleMath.defect(x,x,angle));
  }
  // Largest sum of individual fan areas using only the horizontal
  // length and the radius. Strict concavity gives this Jensen bound.
  function fanCap(n,h,r) {
    if (!h || !r) return 0;
    if (h>46 && r>96) return n*PI;
    const peak=r>96 ? (r+Math.LN2)/2 : Math.asinh(Math.SQRT2*Math.sinh(r/2));
    const y=Math.min(h,peak);
    const t=Math.sqrt(Math.tanh((r-y)/2))*Math.sqrt(Math.tanh((r+y)/2));
    return y<1e-8 ? ((2*n)*y)*t : 4*n*Math.atan(Math.tanh(y/2)*t);
  }
  // A projected n-edge itinerary can use at most H horizontal length.
  // For regular itineraries, equal horizontal edges allow a sharper
  // length Hreg for nonzero vertical travel and an odd edge count.
  function holonomyEnvelope(n,perimeter,radius,verticalTravel=0) {
    order(n); positive(perimeter,'perimeter',true);
    positive(radius,'radius',true); positive(verticalTravel,'vertical travel',true);
    if (verticalTravel>perimeter) throw new RangeError('vertical travel exceeds length');
    const v=perimeter ? verticalTravel/perimeter : 0;
    const horizontal=v===0 ? perimeter : perimeter*Math.sqrt(Math.min(1,
      (perimeter-verticalTravel)/perimeter*(1+v)));
    const j=(n%2)/n;
    const H=(!j || !v) ? horizontal : horizontal*
      Math.sqrt(2/(1+j*j+Math.hypot(1-j*j,2*j*v)));
    const h=k*H/(2*n), r=k*radius, full=k*horizontal/(2*n);
    const disk=maxHolonomyInDisk(n,radius);
    const perimeterLimit=withLength(n,1,full), diskLimit=disk.defect;
    const chordLimit=fanCap(n,full,r);
    let ratio;
    if (h>=r) ratio=1;
    else if (r<32) ratio=Math.sinh(h)/Math.sinh(r);
    else ratio=Math.exp(triangleMath.logSinh(h)-triangleMath.logSinh(r));
    // On the increasing branch of the radius cap, choose neighbours
    // of the crossover. Larger strides lose on both constraints.
    const change=n*Math.asin(Math.min(1,ratio))/PI;
    let achievable=0, stride=1;
    for (const i of [1,disk.stride,Math.floor(change),Math.ceil(change)]) {
      if (i<1 || i>disk.stride) continue;
      const d=Math.min(withRadius(n,i,r),withLength(n,i,h));
      if (d>achievable || (d===achievable && i<stride)) {
        achievable=d; stride=i;
      }
    }
    const sine=Math.sin(PI*(stride/n));
    const cap=h>36 ? H/(2*n)-Math.log(sine)/k : h<1e-150 ?
      H/(2*n*sine) : Math.asinh(Math.sinh(h)/sine)/k;
    const witness={...cycle(n,stride),radius:Math.min(radius,cap),upEdges:Math.floor(n/2)};
    // Reconcile roundoff only. These are analytic bounds evaluated in
    // double precision; a near equality is not an interval certificate.
    const upper=Math.max(achievable,Math.min(perimeterLimit,diskLimit,chordLimit));
    return {achievable,upper,witness,perimeterLimit,diskLimit,chordLimit,horizontal};
  }
  return {minPerimeterForHolonomy,maxHolonomyForPerimeter,
    minDiskForHolonomy,maxHolonomyInDisk,proveDiskStride,holonomyEnvelope};
}
