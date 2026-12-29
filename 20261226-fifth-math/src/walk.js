// Fixed physical step, then a turn in the parallel transported frame.
// An input float alone never serves as a rationality certificate.
function createWalk(g) {
  const {k} = g;
  const {PI, TAU, positive, finite, unit} = diskMath;
  const {logSinh} = triangleMath;
  function count(n, min = 0) {
    if (!Number.isSafeInteger(n) || n < min) throw new RangeError('invalid integer step count');
    return n;
  }
  function scale(step) {
    const x = k * positive(step, 'step', true) / 2;
    if (x > 350) throw new RangeError('walk needs k * step <= 700');
    if (step > 0 && x < 2 ** -1022) {
      throw new RangeError('walk scale underflows binary64. Use proveWalk or rescale');
    }
    return x;
  }
  function criticalTurn(step) { return 2 * Math.atan(Math.sinh(scale(step))); }
  function stepTurn(state, step, turn) {
    positive(step, 'step', true);
    return g.turn(g.advance(state, step), turn);
  }
  function classifyWalk(step, turn) {
    const x = scale(step), angle = g.wrapAngle(turn), beta = Math.abs(angle) / 2;
    const s = Math.sinh(x), c = Math.cosh(x), sign = Math.sign(angle);
    const cb = beta === PI / 2 ? 0 : Math.cos(beta), sb = Math.sin(beta);
    const h = c * cb, threshold = 2 * Math.atan(s);
    // h^2 - 1 = (s cos(beta) - sin(beta))(s cos(beta) + sin(beta)).
    // Comparing h directly to 1 loses both sides of the small-step transition.
    const d = s * cb - sb, sum = s * cb + sb;
    const nearCritical = Math.abs(d) <= 16 * Number.EPSILON * (sum + s * beta);
    const criticalResolved = threshold < PI && Math.abs(s * Math.cos(threshold / 2)
      - Math.sin(threshold / 2)) <= 32 * Number.EPSILON * Math.min(s, 1);
    const common = {step, turn: angle, h, criticalTurn: threshold, nearCritical, criticalResolved};
    if (step === 0) return {...common, kind: 'stationary', bounded: true, positionPeriod: 1};
    if (beta !== PI / 2 && ((criticalResolved && Math.abs(angle) === threshold) || d === 0)) {
      return {...common, nearCritical: true, kind: 'parabolic', bounded: false,
        ideal: unit(sign * (PI / 2 - beta))};
    }
    const root = Math.sqrt(Math.abs(d)) * Math.sqrt(sum);
    if (d < 0) {
      const u = Math.atan2(root, h);
      const radius = Math.asinh(s / root) / k;
      const apothem = Math.asinh(s * cb / root) / k;
      return {...common, kind: 'elliptic', bounded: true, centralAngle: sign * 2 * u,
        rotationNumber: sign * (u / PI), radius, apothem,
        centerBearing: sign * (PI / 2 - beta), backtrack: beta === PI / 2};
    }
    const v = Math.asinh(root);
    const t = Math.atan2(sign * c * sb, root);
    return {...common, kind: 'hyperbolic', bounded: false, translationLength: (2 / k) * v,
      axisDistance: Math.asinh(c * sb / root) / k,
      attracting: unit(t - angle / 2), repelling: unit(PI - t - angle / 2)};
  }
  function binaryRatio(r) {
    // One guard bit: log2(r) can round up to an integer just below a power of two.
    if (r === 0) return {a: 0n, b: 1n, shift: 0};
    const shift = Math.min(1074, 53 - Math.floor(Math.log2(r)));
    const a = BigInt((r * 2 ** Math.min(shift, 1023)) * 2 ** Math.max(0, shift - 1023));
    return {a, b: 1n << BigInt(shift), shift};
  }
  function walkDistance(step, turn, n) {
    count(n);
    const m = classifyWalk(step, turn), s = Math.sinh(scale(step));
    if (n === 0 || m.kind === 'stationary') return 0;
    if (n === 1) return step;
    if (n >= 3 && m.turn !== 0 && Math.abs(m.turn) <= TAU / n) {
      return g.closureDistance(step, n, m.turn);
    }
    if (m.kind === 'elliptic') {
      if (m.backtrack) return n % 2 ? step : 0;
      const u = Math.abs(m.centralAngle) / 2;
      const {a, b, shift} = binaryRatio(Math.abs(m.rotationNumber));
      const rem = BigInt(n) * a % b;
      const delta = Number(rem > b - rem ? b - rem : rem) * 2 ** -shift;
      return (2 / k) * Math.asinh(s * (Math.sin(PI * delta) / Math.sin(u)));
    }
    if (m.kind === 'parabolic') return (2 / k) * Math.asinh(n * s);
    if (m.turn === 0) return finite(n * step, 'walk distance');
    const v = m.translationLength * (k / 2);
    const logB = (logSinh(n * v) - logSinh(v)) + Math.log(s);
    const d = (2 / k) * (logB > 20 ? logB + Math.LN2 : Math.asinh(Math.exp(logB)));
    return finite(d, 'walk distance');
  }
  function gcd(a, b) {
    while (b !== 0) [a, b] = [b, a % b];
    return a;
  }
  function residue(n, p, q) {
    if (!Number.isSafeInteger(n)) throw new RangeError('vertex index must be a safe integer');
    if (Number.isSafeInteger(n * p)) return (n * p) % q;
    return Number((BigInt(n) * BigInt(p)) % BigInt(q));
  }
  // The designed turn is represented symbolically by signed p/q. Sample the
  // exact cycle directly. Feeding the rounded turn back into integration is
  // a different, approximate operation and can be used to measure drift.
  function closedWalk(step, numerator, denominator) {
    const x = scale(positive(step, 'step')), s = Math.sinh(x), c = Math.cosh(x);
    if (!Number.isSafeInteger(numerator)) throw new RangeError('p must be a signed safe integer');
    const sign = Math.sign(numerator);
    const a = count(Math.abs(numerator), 1), b = count(denominator, 2);
    if (a > b / 2) throw new RangeError('need 0 < |p|/q <= 1/2');
    const div = gcd(a, b), p = a / div, q = b / div;
    const u = PI * (p / q), su = Math.sin(u), cu = q === 2 ? 0 : Math.cos(u);
    const w = Math.hypot(s, su), beta = Math.atan2(w, cu);
    const turn = sign * 2 * beta;
    const excess = 2 * Math.atan2(cu * (s * (s / (w + su))), cu * cu + su * w);
    // At the weakest representable curvatures excess itself underflows.
    // Since q is a safe integer, x/sin(pi*p/q) is still below 1e-124 here.
    const signedArea = q === 2 ? 0 : finite(x < 1e-140 ?
      (sign * q * cu / (4 * su)) * step * step : ((sign * q * excess) / k) / k, 'walk area');
    const crossings = q * (p - 1);
    if (!Number.isSafeInteger(crossings)) throw new RangeError('crossing count exceeds safe integer range');
    function crosses(i, j) {
      const r = residue(j, p, q), t = residue(i, p, q);
      const difference = Math.abs((r < 0 ? q + r : r) - (t < 0 ? q + t : t));
      return difference > 0 && Math.min(difference, q - difference) < p;
    }
    function at(index, initial = g.pose()) {
      const j = residue(index, p, q);
      if (j === 0) return g.pose(initial.point, initial.heading);
      if (q === 2) return stepTurn(initial, step, turn);
      // F^n has a_n=cos(nu)+i sign w U and b_n=s exp(-i beta) U.
      const r = Math.abs(j) > q / 2 ? j - Math.sign(j) * q : j;
      const v = PI * (r / q), ratio = Math.sin(v) / su;
      const ar = Math.cos(v), ai = sign * (w * ratio), den = Math.hypot(ar, ai);
      const br = ((s / c) * cu) * ratio, bi = -sign * ((s / c) * w) * ratio;
      const point = {
        x: (ar / den) * (br / den) - (ai / den) * (bi / den),
        y: (ar / den) * (bi / den) + (ai / den) * (br / den)
      };
      return g.applyPose(g.isometry(initial.point, initial.heading),
                         {point, heading: 2 * Math.atan2(ai, ar)});
    }
    const realized = classifyWalk(step, turn);
    const turnResolved = q === 2 || (realized.kind === 'elliptic' && !realized.backtrack &&
      Math.abs(realized.centralAngle - sign * 2 * u) <= 1e-10 * u);
    function returnWindow(maxSteps=q) {
      count(maxSteps,q);
      return orbitWindow(g.curvature,step,x,p,q,sign,maxSteps);
    }
    return Object.freeze({step, turn, turnResolved, numerator: sign * p, period: q, crossings,
      winding: q === 2 ? 0 : sign * p, signedArea, centralAngle: sign * 2 * u,
      radius: Math.asinh(s / su) / k, apothem: Math.asinh((s / c) * (cu / su)) / k,
      crosses, at, returnWindow});
  }
  // Continued fractions minimize |n*rho - m| for 1<=n<=limit. Work on the
  // exact binary64 value of rho, not on an inferred transcendental equality.
  function nearestWalkReturn(step, turn, maxSteps = 1024) {
    count(maxSteps, 1);
    const m = classifyWalk(step, turn);
    let n = 1, revolutions = 0, phaseResolution = null;
    if (m.kind === 'elliptic' && m.rotationNumber !== 0) {
      let {a, b} = binaryRatio(Math.abs(m.rotationNumber));
      let h0 = 0n, h1 = 1n, k0 = 1n, k1 = 0n;
      while (b !== 0n) {
        const q = a / b, h = q * h1 + h0, d = q * k1 + k0;
        if (d > BigInt(maxSteps)) break;
        [a, b] = [b, a % b];
        [h0, h1] = [h1, h]; [k0, k1] = [k1, d];
      }
      n = Number(k1); revolutions = Number(h1) * Math.sign(m.rotationNumber);
      const x = scale(step), beta = Math.abs(m.turn / 2);
      phaseResolution = m.backtrack ? 0 : n * Number.EPSILON *
        (Math.cosh(x) * Math.sin(beta) * beta + Math.sinh(x) * Math.cos(beta) * x) /
        Math.sin(Math.abs(m.centralAngle) / 2) + n * Number.EPSILON * Math.abs(m.centralAngle);
    }
    return {steps: n, revolutions, distance: walkDistance(step, turn, n),
      nearCritical: m.nearCritical, phaseResolution, numericOnly: true};
  }
  // Literal inputs are finite dyadics, including an input written Math.PI.
  // This is an offline arithmetic question, with no exact-axis convention.
  // A nonzero algebraic step gives a transcendental half trace (A.7).
  function proveWalk(step,turn,options={}) {
    positive(step,'step',true);
    finite(turn,'turn');
    const {maxSteps=1024,maxBits=512}=options;
    count(maxSteps,1);
    if (!Number.isInteger(maxBits) || maxBits<64 || maxBits>2048) {
      throw new RangeError('maxBits must be an integer in [64,2048]');
    }
    const {n,den}=walkScaleSquared(g.curvature,step);
    if (n>122500n*den) throw new RangeError('walk needs k * step <= 700');
    let bits=Math.min(128,maxBits);
    for (;;) {
      try {
        return literalOrbit(g.curvature,step,turn,n,den,maxSteps,bits,maxBits);
      } catch(e) {
        if (e!==proofRetry) throw e;
        if (bits===maxBits) return {status:'inconclusive',bits,reason:'precision'};
        bits=Math.min(2*bits,maxBits);
      }
    }
  }
  return {criticalTurn, stepTurn, classifyWalk, walkDistance, closedWalk, nearestWalkReturn, proveWalk};
}

// Compute the common continued fraction of an interval up to a bound N.
// Merely comparing two optimal denominators misses an intervening change
// of numerator. A common continued-fraction prefix certifies the whole pair.
function commonConvergent([lo,hi],unit,N) {
  let a=lo, b=unit, c=hi, d=unit;
  let p0=0n, p1=1n, q0=1n, q1=0n;
  for (;;) {
    if (!b || !d) throw proofRetry;
    const j=a/b, l=c/d, m=j<l ? j : l;
    if (q0+m*q1>N) return {p:p1,q:q1};
    if (j!==l) throw proofRetry;
    [p0,p1]=[p1,p0+j*p1];
    [q0,q1]=[q1,q0+j*q1];
    [a,b,c,d]=[b,a%b,d,c%d];
  }
}
function walkScaleSquared(curvature,step) {
  const a=diskMath.dyadic(-curvature), b=diskMath.dyadic(step);
  const exponent=a.d+2*b.d+2;
  return {n:(a.n*b.n*b.n)<<BigInt(Math.max(0,-exponent)),den:1n<<BigInt(Math.max(0,exponent))};
}
function literalOrbit(curvature,step,turn,n,den,maxSteps,bits,maxBits) {
  const I=proofArithmetic(bits);
  const {one,unit:U,sub,add,neg,mul,div,root,maxAbs,scaled,
    exact,timesInt,outward}=I;
  const {pi,radians,sinCos,smallAtan}=intervalTrig(I,bits,proofRetry);
  const out=box=>[outward(box[0],false),outward(box[1],true)];
  const absolute=z=>z[0]>=0n ? z : z[1]<=0n ? neg(z) : [0n,maxAbs(z)];
  const X=I.rootRatio(n,den);
  const [ch,sh]=I.cs(X);
  const [cb,sb]=radians(turn,1);
  const H=mul(ch,absolute(cb));
  const gap=sub(H,one);
  const common={status:'certified',bits,positionPeriod:null,framePeriod:null,
    halfTraceGap:out(gap),rotationNumber:null,firstCrossing:null,
    nearest:{steps:1,revolutions:null,distance:[step,step]}};
  if (step===0) {
    return {...common,kind:'stationary',bounded:true,positionPeriod:1,framePeriod:turn===0?1:null};
  }
  if (turn===0 || gap[0]>0n) return {...common,kind:'hyperbolic',bounded:false};
  if (gap[1]>=0n) throw proofRetry;
  // The sign of sin(alpha) is the sign of the principal turn, regardless
  // of how many whole turns were present before range reduction.
  const side=mul(cb,sb);
  if (side[0]<=0n && side[1]>=0n) throw proofRetry;
  const sign=side[0]>0n?1:-1;
  const sine=root(mul(neg(gap),add(one,H)));
  // Twice halve u=acos(H): tan(u/4) <= sqrt(2)-1. Alternating terms
  // decrease and the whole omitted tail fits inside the next term.
  const z=div(sine,add(one,H));
  const y=div(z,add(one,root(add(one,mul(z,z)))));
  const rho=div(scaled(smallAtan(y),2),pi);
  if (rho[0]<=0n || 2n*rho[1]>=U) throw proofRetry;
  const N=BigInt(maxSteps);
  const first=U/rho[1], last=U/rho[0];
  if (first<N && first!==last) throw proofRetry;
  const {p,q}=commonConvergent(rho,U,N);
  const delta=absolute(sub(timesInt(rho,q),exact(p*U)));
  if (delta[0]===0n || 2n*delta[1]>U) throw proofRetry;
  let distance;
  if (q===1n) distance=[step,step];
  else {
    const s=4n*delta[1]<=U ? sinCos(mul(pi,delta))[1]
      : sinCos(mul(pi,sub(scaled(one,-1),delta)))[0];
    const v=div(mul(sh,s),sine);
    if (v[0]<=0n) throw proofRetry;
    const half=[I.distance({num:v[0]**2n,den:U*U})[0], I.distance({num:v[1]**2n,den:U*U})[1]];
    const box=div(scaled(half,1),I.curvatureRatio(curvature));
    if (box[0]<=0n || (bits<maxBits && (box[1]-box[0])*(1n<<48n)>box[0])) throw proofRetry;
    // n=1 is always available, so the true optimum is at most step.
    distance=[outward(box[0],false),Math.min(step,outward(box[1],true))];
  }
  return {...common,kind:'elliptic',bounded:true,
    firstCrossing:first<N?Number(first):null,
    rotationNumber:out(sign>0?rho:neg(rho)),
    nearest:{steps:Number(q), revolutions:p?sign*Number(p):0, distance}};
}

// Exact Farey cell for a prescribed best return. Fractions remain strings
// since a mediant denominator can exceed the largest safe integer. Only the
// precision budget uses a rounded x; angle bounds use the original inputs.
function orbitWindow(curvature,step,x,numerator,period,sign,maxSteps) {
  const p=BigInt(numerator), q=BigInt(period), N=BigInt(maxSteps);
  let a=p,b=q,l=1n,r=0n;
  while (b) {
    const j=a/b;
    [a,b]=[b,a%b];
    [l,r]=[r,l-j*r];
  }
  const left=(l%q+q)%q; // p*left = 1 (mod q)
  const bits=224+32*Math.ceil(x*1.5/32);
  const I=proofArithmetic(bits);
  const {one,add,sub,scaled,timesInt,overInt,root,mul,div,outward}=I;
  const {pi,sinCos,smallAtan}=intervalTrig(I,bits,proofRetry);
  const square=v=>mul(v,v);
  // sin(pi*a/b) in the closed half-turn, with exact quadrant choice.
  function sine(a,b) {
    if (2n*a>b) a=b-a;
    if (4n*a<=b) return sinCos(overInt(timesInt(pi,a),b))[1];
    return sinCos(overInt(timesInt(pi,b-2n*a),2n*b))[0];
  }
  try {
    const {n,den}=walkScaleSquared(curvature,step);
    const half=I.rootRatio(n,den);
    const sh2=square(I.cs(half)[1]);
    const w=root(add(sh2,square(sine(p,q))));
    function limit(side) {
      const start=side<0n?left:q-left;
      const d=start+(N-start)/q*q;
      const D=q+d, m=(p*D+side)/q;
      // A(u)=acos(cos(u)/cosh(x)). Evaluate sin(|A(v)-A(u)|/2)
      // from sum-to-product identities; never subtract near-identical turns.
      const w2=root(add(sh2,square(sine(m,D))));
      const mid=sine(p*D+m*q,2n*q*D), delta=sine(1n,2n*q*D);
      const norm=root(scaled(add(add(sh2,square(mid)),add(square(delta),mul(w,w2))),-1));
      const y=div(mul(mid,delta),norm);
      const alpha=scaled(smallAtan(div(y,root(sub(one,square(y))))),2);
      const margin=[outward(alpha[0],false),outward(alpha[1],true)];
      if (!(margin[0]>0)) throw proofRetry;
      return {rotation:(BigInt(sign)*m).toString()+'/'+D,competingStep:Number(d),margin};
    }
    const lower=limit(BigInt(-sign)), upper=limit(BigInt(sign));
    return {maxSteps,bits,lower,upper,safeTurnError:Math.min(lower.margin[0],upper.margin[0])};
  } catch(e) {
    if (e===proofRetry) throw new RangeError('unable to enclose the return window');
    throw e;
  }
}
