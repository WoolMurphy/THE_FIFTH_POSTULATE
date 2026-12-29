// Optional fixed-point proof backend for continuous geometric clearance.
// Only inputs and dyadic subdivision points enter as Numbers. Decisions
// use BigInt enclosures, even for the original curvature square roots.
// Time here is the parameter of a family of static geometries.
const proofRetry = Symbol('insufficient interval precision');
function proofArithmetic(bits) {
  const I = fixedIntervals(bits, proofRetry);
  const {B, unit: U, one, zero, exact, add, sub, max, mul, div, isqrt,
    scaled, overInt, timesInt} = I;
  const ratio = (n,d) => overInt(exact(n << B), d);
  function rootRatio(n,d) {
    if (n < 0n || d <= 0n) throw proofRetry;
    const num = n << (2n * B), a = isqrt(num / d);
    return [a, a * a * d === num ? a : a + 1n];
  }
  function curvatureRatio(a, b = -1) {
    const x = diskMath.dyadic(-a), y = diskMath.dyadic(-b);
    const z = rootRatio(x.n << BigInt(Math.max(0, y.d - x.d)),
      y.n << BigInt(Math.max(0, x.d - y.d)));
    if (!z[0]) throw proofRetry;
    return z;
  }
  function root(a) {
    // Used only when the argument is nonnegative by construction.
    if (a[1] < 0n) throw proofRetry;
    const lo = isqrt(max(0n,a[0]) << B), hi = isqrt(a[1] << B);
    return [lo, hi * hi === (a[1] << B) ? hi : hi + 1n];
  }
  // 2 atanh(p/q), 0 <= p/q <= 1/3. All terms are nonnegative.
  function smallLog(p, q) {
    if (p === 0n) return zero;
    const y = ratio(p, q), y2 = mul(y,y);
    let power = y, sum = y;
    for (let n = 3; ; n += 2) {
      power = mul(power, y2);
      if (power[1] <= 2n) {
        // Entire doubled tail <= 2 y^n / (1-y^2) <= 9 y^n / 4.
        return [2n * sum[0], 2n * sum[1] + 3n * power[1]];
      }
      sum = add(sum, overInt(power, n));
    }
  }
  const logTwo = smallLog(1n,3n);
  function logPoint(n) {
    if (n < U) throw proofRetry;
    const e = BigInt(n.toString(2).length - 1 - bits), a = U << e;
    return add(timesInt(logTwo, e), smallLog(n-a, n+a));
  }
  // log(z) for z known mathematically to be at least one.
  const log = a => [logPoint(max(U,a[0]))[0], logPoint(a[1])[1]];
  function distance({num,den}) {
    if (!num) return zero;
    // sqrt exact ratios before rounding, retaining very small true arcs.
    return log(add(rootRatio(num,den), rootRatio(num+den,den)));
  }
  function cs(x) {
    if (!x[1]) return [one, zero];
    if (x[0] < 0n || x[1] > 4096n * U) throw proofRetry;
    let shift = 0;
    while (2n * x[1] > U) { x = scaled(x,-1); ++shift; }
    let term = one, e = one;
    for (let n = 1; ; ++n) {
      term = overInt(mul(term,x),n);
      if (term[1] <= 2n) { e = [e[0], e[1] + 2n * term[1]]; break; }
      e = add(e,term);
    }
    while (shift-- > 0) e = mul(e,e);
    const inverse = div(one,e), c = scaled(add(e,inverse),-1), s = scaled(sub(e,inverse),-1);
    return [[max(U,c[0]),c[1]], [max(0n,s[0]),s[1]]];
  }
  function sinhc(x) {
    if (x[1] > U) return div(cs(x)[1], x);
    const square = mul(x,x);
    let term = one, sum = one;
    for (let n = 2; ; n += 2) {
      term = overInt(mul(term, square), n * (n+1));
      if (term[1] <= 2n) return [sum[0], sum[1] + 2n * term[1]];
      sum = add(sum, term);
    }
  }
  function dot(a,b) {
    return sub(add(mul(a[0],b[0]),mul(a[1],b[1])),mul(a[2],b[2]));
  }
  const linear = (a,p,b,q) => p.map((v,i) => add(mul(a,v),mul(b,q[i])));
  function interpolate(a,b,f) {
    if (!f[1]) return a;
    if (f[0] === U) return b;
    const c = I.neg(dot(a,b));
    c[0] = max(c[0],U);
    const length = log(add(c,root(mul(sub(c,one), add(c,one)))));
    const common = sinhc(length);
    const weight = t => div(mul(t,sinhc(mul(t,length))),common);
    return linear(weight(sub(one,f)),a,weight(f),b);
  }
  return {...I, ratio, rootRatio, root, curvatureRatio, distance, cs,
    dot, linear, interpolate};
}
// Dimensionless parameter lambda = sqrt(K(t)/K0). At lambda=1 the
// material points are exactly the input disk points, not a resampling.
function proofMotion(plan, I) {
  const {mode, original, parent, center, extra, curvature, toCurvature} = plan;
  const {one, zero, unit:U, ratio, rootRatio, root, mul, div, neg, add, sub,
    min, max, maxAbs, input, exact, dot, linear, cs, scaled} = I;
  const k0 = I.curvatureRatio(curvature);
  const target = I.curvatureRatio(toCurvature, curvature);
  const change = sub(target,one);
  const parameter = t => t === 0 ? one : t === 1 ? target : add(one,mul(input(t),change));
  const toLift = p => diskMath.homogeneous(p,true);
  const old = original.map(toLift), n = old.length;
  function normalize(a) {
    if (a[3] <= 0n) throw proofRetry;
    return a.slice(0,3).map(x=>ratio(x,a[3]));
  }
  const initial = old.map(normalize), pole = toLift(center), anchor = normalize(pole);
  function data(a,b) {
    const c = a[2]*b[2] - a[0]*b[0] - a[1]*b[1], h = a[3]*b[3];
    const w = c*c - h*h;
    return {c,w,d:I.distance({num:w,den:h*h})};
  }
  // Orthonormal tangent at the start, its parallel translate to the
  // end, and the shared left normal of the oriented supporting plane.
  function edge(a,b) {
    const {c,w,d} = data(a,b);
    if (!w) return null;
    const quotient = (x,den=w) => x < 0n ? neg(rootRatio(x*x,den)) : rootRatio(x*x,den);
    const ia = a[3]**2n, ib = b[3]**2n;
    const v = [0,1,2].map(i=>quotient(ia*b[i]-c*a[i],ia*w));
    const e = [0,1,2].map(i=>quotient(c*b[i]-ib*a[i],ib*w));
    const normal = [quotient(a[1]*b[2]-a[2]*b[1]), quotient(a[2]*b[0]-a[0]*b[2]),
      quotient(a[1]*b[0]-a[0]*b[1])];
    return {v,e,normal,d};
  }
  const arms = [], end = [];
  if (mode === 'radial' || mode === 'tree') {
    for (let i = 0; i < n; ++i) {
      const j = parent[i];
      if (mode === 'tree' && j < 0) continue;
      const axis = arms[i] = edge(j < 0 ? pole : old[j],old[i]);
      const prior = j >= 0 ? end[j] : null;
      end[i] = axis || prior;
      if (axis && prior) axis.relative = [dot(prior.e,axis.v), dot(prior.normal,axis.v)];
    }
  }
  function rotate([c,s],[x,y]) {
    return [sub(mul(c,x),mul(s,y)), add(mul(s,x),mul(c,y))];
  }
  function angle([ca,sa],[cb,sb],[cc]) {
    // SSS, opposite the third argument. True angle belongs to (0,pi).
    const z = div(sub(mul(ca,cb),cc),mul(sa,sb));
    const c = [max(z[0],-U),min(z[1],U)];
    if (c[0] > c[1]) throw proofRetry;
    return [c,root(mul(sub(one,c),add(one,c)))];
  }
  let first, sign;
  const radii = [], sides = [];
  function fanFrame(u, check = false) {
    const basis = [one,zero], dirs = [basis,basis];
    const r = radii.map(d=>cs(mul(u,d)));
    const sums = check ? Array(n).fill(basis) : null;
    function append(i, a) {
      sums[i] = rotate(sums[i],a);
      // An increment is < pi. A positive sine at every partial sum
      // proves induction in (0,pi), without computing pi or atan.
      if (sums[i][1][0] <= 0n) throw proofRetry;
    }
    for (let i = 2; i < n; ++i) {
      const a = r[i-1], b = r[i], c = cs(mul(u,sides[i]));
      const turn = angle(a,b,c);
      dirs.push(rotate(dirs[i-1],turn));
      if (check) {
        append(0,turn);
        append(i-1,angle(a,c,b));
        append(i,angle(b,c,a));
      }
    }
    return {dirs,r};
  }
  if (mode === 'fan') {
    first = edge(old[0],old[1]);
    sign = diskMath.orientationOfLifts(old[0],old[1],old[2]);
    if (!first || !sign) throw proofRetry;
    for (let i = 1; i < n; i++) {
      radii[i] = data(old[0],old[i]).d;
      if (i >= 2) sides[i] = data(old[i-1],old[i]).d;
    }
    fanFrame(toCurvature > curvature ? target : one,true);
  }
  function proxy(p) {
    // Rational point in the disk close to the enclosed true lift.
    const [a,b,t] = p.map(v=>v[0]+v[1]), j = t + 2n*U;
    const w = j*j - a*a - b*b;
    if (j <= 0n || w <= 0n) throw proofRetry;
    const h = [2n*a*j, 2n*b*j, j*j+a*a+b*b];
    // d <= 2 sinh(d/2) <= |dx| + |dy| on the unit hyperboloid.
    const error = maxAbs(sub(p[0],ratio(h[0],w))) + maxAbs(sub(p[1],ratio(h[1],w)));
    return {h,error};
  }
  const attachments = extra.map(({a,b,t})=>({a,b,f:input(t)}));
function sample(l,t,r) {
    const u = parameter(t);
    if (u[0] <= 0n) throw proofRetry;
    const h = maxAbs(mul(change,input((r-l)*0.5)));
    const atOriginal = t === 0 || toCurvature === curvature || mode === 'scaled';
    const points = initial.slice(), displacement = Array(n).fill(0n);
    const fixed = Array(n).fill(true);
    if (!atOriginal && mode === 'fan') {
      const middle = fanFrame(u);
      const extremes = h ? [fanFrame(parameter(l)), fanFrame(parameter(r))] : [];
      for (let i = 1; i < n; ++i) {
        const [c,s] = middle.dirs[i], [ch,sh] = middle.r[i];
        const axis = linear(c,first.v,sign < 0 ? neg(s) : s,first.normal);
        points[i] = linear(ch,anchor,sh,axis);
        fixed[i] = false;
        // At a common radius, hyperbolic chord <= sinh(rho) times
        // the Euclidean chord of unit directions. The cumulative fan
        // angle is monotone and in [0,pi), so an endpoint is extremal.
        let chord = 0n;
        for (const extreme of extremes) {
          const [x,y] = extreme.dirs[i];
          const cosine = add(mul(c,x),mul(s,y));
          chord = max(chord,root(scaled(sub(one,cosine),1))[1]);
        }
        displacement[i] = mul(exact(h),radii[i])[1] + mul(sh,exact(chord))[1];
      }
    } else if (!atOriginal && (mode === 'radial' || mode === 'tree')) {
      const frames = [];
      for (let i = 0; i < n; ++i) {
        const j = parent[i], axis = arms[i], previous = frames[j];
        if (!axis) {
          if (j >= 0) {
            points[i] = points[j]; frames[i] = previous;
            fixed[i] = fixed[j]; displacement[i] = displacement[j];
          }
          continue;
        }
        fixed[i] = false;
        const start = j < 0 ? anchor : points[j];
        let {v,normal} = axis;
        if (axis.relative) {
          const [c,s] = axis.relative;
          v = linear(c,previous.e,s,previous.normal);
          normal = linear(neg(s),previous.e,c,previous.normal);
        }
        const [ch,sh] = cs(mul(u,axis.d));
        const p = points[i] = linear(ch,start,sh,v);
        const e = linear(sh,start,ch,v);
        frames[i] = {e,normal,d:axis.d,previous};
        if (!h) continue;
        // Telescope the boosts from root to leaf, moving a common
        // prefix while all suffixes are still at the midpoint scale.
        // Each axial translation of length a moves p by <= a cosh(rho).
        let speed = axis.d[1];
        for (let item = previous; item; item = item.previous) {
          const y = maxAbs(dot(p,item.normal));
          const coshRho = root(add(one,mul(exact(y),exact(y))));
          speed += mul(item.d,coshRho)[1];
        }
        displacement[i] = mul(exact(h),exact(speed))[1];
      }
    }
    for (const {a,b,f} of attachments) {
      points.push(I.interpolate(points[a],points[b],f));
      const err = add(mul(sub(one,f),exact(displacement[a])),mul(f,exact(displacement[b])));
      displacement.push(err[1]);
    }
    const vertices = points.map((p,i) => fixed[i] ? {h:old[i], error:0n} : proxy(p));
    const kMid = mul(k0,u), kUpper = mul(k0,add(u,exact(h)));
    return {vertices, displacement, kMid, kUpper};
  }
  return {k0,sample};
}
// Finite budgets or a failure to prove a strict inequality may only give
// 'inconclusive'. An enlarged threshold is NEVER a collision witness.
function proveClearance(plan, separation, path, walls, radius, options) {
  const {bits = 160, margin = 0, maxIntervals = 1024, maxDepth = 32, scaleRadius = false} = options;
  if (!Number.isSafeInteger(bits) || bits < 64 || bits > 2048) {
    throw new RangeError('bits must be an integer in [64,2048]');
  }
  let evaluations = 0, comparisons = 0, current = [0,1];
  const result = (status, fields) => ({status,bits,evaluations,comparisons,...fields});
  const unknown = (reason,interval=current) => result('inconclusive',{reason,interval});
  if (!walls.length) return result('clear',{minimumMargin:Infinity});
  try {
    const I = proofArithmetic(bits);
    const {input,exact,add,mul,div,distance,outward,max} = I;
    const {k0,sample} = proofMotion(plan,I);
    const R = add(input(radius),input(margin));
    const maxPair = (q,a,b,c,d) => max(q[a],q[b]) + max(q[c],q[d]);
    let minimum = Infinity;
    function evaluate(l,t,r) {
      current = [l,r];
      ++evaluations;
      const {vertices,displacement,kMid,kUpper} = sample(l,t,r);
      const threshold = mul(scaleRadius ? k0 : kMid,R);
      const worst = mul(scaleRadius ? k0 : kUpper,R);
      const errors = vertices.map(p=>p.error);
      let bound = Infinity, uncertain = false;
      for (let j = 0; j < Math.max(1,path.length-1); ++j) {
        const a = path[j], b = path[Math.min(j+1,path.length-1)];
        for (let i = 0; i < walls.length; ++i) {
          const [c,d] = walls[i];
          ++comparisons;
          const D = distance(separation([vertices[a].h,vertices[b].h,vertices[c].h,vertices[d].h]));
          const error = maxPair(errors,a,b,c,d);
          if (D[1] + error < threshold[0]) {
            const distanceUpper = outward(div(exact(D[1]+error),kMid)[1],true);
            const requiredLower = outward((scaleRadius ? div(threshold,kMid) : R)[0],false);
            if (distanceUpper < requiredLower) return {witness:{
              t, pathIndex:j, wallIndex:i, distanceUpper, requiredLower
            }};
          }
          if (D[0] - error <= threshold[1]) uncertain = true;
          const lower = D[0] - error - maxPair(displacement,a,b,c,d) - worst[1];
          if (lower <= 0n) { bound = 0; continue; }
          const physical = outward(div(exact(lower),kUpper)[0],false);
          if (!physical) uncertain = true;
          bound = Math.min(bound, physical);
        }
      }
      return {bound,uncertain};
    }
    const constant = plan.mode === 'scaled' || plan.curvature === plan.toCurvature;
    if (constant) {
      // With a fixed chart, the worst physical slack is at the larger
      // k whenever the entire route has positive slack.
      const t = plan.toCurvature < plan.curvature ? 1 : 0;
      const check = evaluate(t,t,t);
      if (check.witness) return result('blocked',{witness:check.witness});
      if (check.bound > 0) return result('clear',{minimumMargin:check.bound});
      if (scaleRadius && plan.curvature !== plan.toCurvature) {
        // The sign is invariant but the two outward binary64 endpoints
        // may coincide at one end of the morph and separate at the other.
        const other = evaluate(1-t,1-t,1-t);
        if (other.witness) return result('blocked',{witness:other.witness});
      }
      return unknown('precision',[0,1]);
    }
    for (const t of [0,1]) {
      const check = evaluate(t,t,t);
      if (check.witness) return result('blocked',{witness:check.witness});
    }
    let unresolved;
    const queue = [[0,1,0]];
    for (let i = 0; i < queue.length; ++i) {
      const [l,r,depth] = queue[i];
      if (i >= maxIntervals) { unresolved ??= ['budget',[l,r]]; break; }
      const t = (l+r)*0.5, check = evaluate(l,t,r);
      if (check.witness) return result('blocked',{witness:check.witness});
      if (check.bound > 0) minimum = Math.min(minimum,check.bound);
      else if (depth >= maxDepth) unresolved ??= [check.uncertain ? 'precision' : 'depth',[l,r]];
      else queue.push([l,t,depth+1],[t,r,depth+1]);
    }
    return unresolved ? unknown(...unresolved) : result('clear',{minimumMargin:minimum});
  } catch (e) {
    if (e === proofRetry) return unknown('precision');
    throw e;
  }
}
