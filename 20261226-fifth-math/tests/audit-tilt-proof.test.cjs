'use strict';

// Independent interval oracle. Test only through the public tiltedBounds
// interface. No production interval arithmetic or libm transcendentals.
const test = require('node:test');
const assert = require('node:assert/strict');
const g = require('../geometry.js');
const ref = require('../tools/audit-oracle.cjs');
const W = 1n << 272n, Q = 1n << 1074n;
const fixed = n => [n, n];
const one = fixed(W);
function dyadic(x) {
  const h = ref.binary64(x) * W;
  assert.equal(h % Q, 0n);
  return fixed(h / Q);
}
const add = ([a,b], [c,d]) => [a+c,b+d];
const sub = ([a,b], [c,d]) => [a-d,b-c];
const scale = ([a,b], n) => [a*n,b*n];
const half = ([a,b]) => [a >> 1n,-((-b) >> 1n)];
const min = (a,b) => a < b ? a : b;
const max = (a,b) => a > b ? a : b;
function times([a,b],[c,d]) {
  const lo = min(min(a*c,a*d),min(b*c,b*d));
  const hi = max(max(a*c,a*d),max(b*c,b*d));
  return [lo >> 272n,-((-hi) >> 272n)];
}
const square = t => times(t,t);
function positiveRatio([a,b],[c,d]) {
  assert.ok(a >= 0n && c > 0n);
  return [a*W/d,(b*W+c-1n)/c];
}
function root([a,b]) {
  assert.ok(a > 0n);
  return [ref.sqrtFloor(a*W),ref.sqrtFloor(b*W) + 1n];
}

// Simultaneous cos/sin or cosh/sinh. Direct series including the full
// argument, no phase reduction. Upon stopping the total omitted absolute
// tail is bounded by twice the first omitted term.
function pair(x, circular = false) {
  assert.ok(x[0] >= 0n && x[1] <= 21n*W);
  let c = one, s = fixed(0n), term = one;
  for (let n = 1n; ; ++n) {
    const [a,b] = times(term,x);
    term = [a/n,(b+n-1n)/n];
    if (n*W > 2n*x[1] && term[1] <= 2n) {
      return [add(c,[-4n,4n]), add(s,[-4n,4n])];
    }
    const accumulate = circular && (n & 2n) ? sub : add;
    if (n & 1n) s = accumulate(s,term);
    else c = accumulate(c,term);
  }
}

// Compare the predicted squared chord of the *rotation* with the larger
// eigenvalue, without solving for the target product of two tanhs.
// In the projected hinge Gram matrix A,J are diagonal, P off-diagonal.
// x/y=tanh(ka'/2)tanh(kb'/2). Clear the denominators before comparing.
function exactRoot(a, b, C, readings, longFirst = false, high = 4) {
  const [A,D,Z] = readings.map(d => scale(sub(one,pair(dyadic(d),true)[0]),2n));
  const B = sub(Z,half(add(A,D)));
  const lambda = readings.every(v => v === readings[0]) ? A :
    half(add(add(A,D),root(add(square(sub(A,D)),scale(square(B),4n)))));
  const [u,v] = pair(dyadic(C),true);
  const P = add(times(A,u),times(B,v));
  const J = add(times(P,u),times(v,add(times(B,u),times(D,v))));
  const AJ = times(A,J), det = sub(AJ,square(P)), mixed = scale(times(P,root(AJ)),2n);
  assert.ok(det[0] > 0n);
  const da = half(times(dyadic(a),root(positiveRatio(A,lambda))));
  const db = half(times(dyadic(b),root(positiveRatio(J,lambda))));
  function compare(z) {
    let ca,sa;
    if (longFirst) {
      // tanh(ka'/2) >= 1 - 2 exp(-ka') > 1 - 2^-272.
      assert.ok(times(fixed(z),da)[0] > 300n*W);
      ca = one; sa = [W-1n,W];
    } else [ca,sa] = pair(times(fixed(z),da));
    const [cb,sb] = pair(times(fixed(z),db));
    const x = times(sa,sb), y = times(ca,cb);
    const negative = times(lambda,sub(times(AJ,add(square(x),square(y))),times(mixed,times(x,y))));
    const test = sub(scale(times(square(x),det),4n), negative);
    assert.ok(test[0] > 0n || test[1] < 0n, 'independent forward comparison was undecided');
    return test[0] > 0n;
  }
  let lo = W/4n, hi = BigInt(high)*W;
  assert.ok(!compare(lo) && compare(hi));
  for (let i = 0; i < 96; ++i) {
    const m = (lo+hi) >> 1n;
    if (compare(m)) hi = m;
    else lo = m;
  }
  return [lo,hi];
}

const view = new DataView(new ArrayBuffer(8));
function code(x) {
  view.setFloat64(0, Math.abs(x));
  return view.getBigUint64(0);
}
function encloses(bounds, [lo,hi], exponent, tight = true) {
  assert.ok(bounds);
  const {k,curvature} = bounds;
  assert.ok(k[0] >= 0 && k[0] <= k[1] && curvature[0] <= curvature[1] && curvature[1] <= 0);
  for (const [p,l,r] of [[1n, k[0], k[1]], [2n, -curvature[1], -curvature[0]]]) {
    const e = p*BigInt(exponent), num = Q << max(0n,-e), den = W**p << max(0n,e);
    assert.ok(ref.binary64(l)*den <= lo**p*num, 'lower endpoint rounded inward');
    assert.ok(r === Infinity || ref.binary64(r)*den >= hi**p*num, 'upper endpoint rounded inward');
    if (tight) assert.equal(code(r)-code(l),1n, 'expected consecutive binary64 values');
  }
}
const same = d => [d,d,d];

test('audit tilt / k and negative k squared round independently on every binary64 scale', () => {
  const data = same(0.5), f = exactRoot(1,1,1,data);
  for (const e of [-1074, -1024, -1023, -1022, -512, -511, 0, 511, 512, 537, 538, 1022, 1023]) {
    const h = 2**e;
    encloses(g.tiltedBounds(h,h,1,data), f, e);
  }
});

test('audit tilt / one-ulp sides of the significand carry at a power of two', () => {
  for (const d of [0.40081917670258543, 0.4008191767025855]) {
    const data = same(d), f = exactRoot(1,1,1,data);
    if (d < 0.4008191767025855) assert.ok(f[1] < W);
    else assert.ok(f[0] > W);
    for (const e of [-1024, -512, 0, 511, 1022, 1023]) {
      const h = 2**e;
      encloses(g.tiltedBounds(h,h,1,data), f, e);
    }
  }
});

test('audit tilt / mixed projections and independent angle boxes satisfy a forward Gram test', () => {
  for (const [b,C,data] of [
    [1.5,0.75,[0.5,0.625,0.4375]], [1.5,1.5,[0.5,0.625,0.375]],
    [1,1,[0.375,0.6875,0.6875]]
  ]) {
    const root = exactRoot(1,b,C,data);
    for (const e of [-1073, -511, 0, 512, 1023]) {
      const h = 2**e;
      encloses(g.tiltedBounds(h,b*h,C,data),root,e);
    }
    const err = 2**-14;
    const bounds = g.tiltedBounds(1,b,C,data,same(err));
    for (const direction of [[-1,1,-1],[1,-1,1],[0.5,0,0.25]]) {
      const interior = data.map((v,i) => v + err*direction[i]);
      encloses(bounds,exactRoot(1,b,C,interior),0,false);
    }
  }
});

test('audit tilt / resolved, impossible and unbounded boxes on adjacent saturation readings', () => {
  const below = 1.6415926535897931, above = 1.6415926535897933;
  // For equal readings the hinge is horizontal. The limiting defect is
  // pi-C. The signs can be certified without a numerical value for pi.
  assert.ok(pair(add(dyadic(below),dyadic(1.5)),true)[1][0] > 0n);
  const exactSum = add(dyadic(above),dyadic(1.5));
  assert.ok(pair(exactSum,true)[1][1] < 0n);
  const root = exactRoot(1,1,1.5,same(below),false,40);
  encloses(g.tiltedBounds(1,1,1.5,same(below)),root,0,false);
  assert.equal(g.tiltedBounds(1,1,1.5,same(above)),null);
  const box = g.tiltedBounds(1,1,1.5,same(below),same(2**-51));
  assert.equal(box.k[1],Infinity);
  encloses(box,root,0,false);
});

test('audit tilt / one arm is saturated while the other still determines curvature', () => {
  const a = 2**80, data = same(0.5), root = exactRoot(a,1,1,data,true);
  const low = g.tiltedBounds(a,1,1,data,same(0),{bits:64});
  encloses(low,root,0,false);
  assert.equal(low.k[1],Infinity);
  encloses(g.tiltedBounds(a,1,1,data),root,0);
});

// Adaptive design in audit §15.4. This is an independent mathematical
// experiment. No adaptive API is assumed. The exact hinge in the first
// experiment has a=b=1, C=pi/2, strongest projection at pi/4 and D=t.
test('audit tilt / the same rotation hides a curvature gap at orders three and two', () => {
  for (const n of [5,7,9,11,13]) {
    const t = 2**-n, s = Math.sin(t/2);
    const model = rho => {
      const U = Math.hypot(1,rho) / Math.SQRT2;
      const ch = 2*Math.atan(rho);
      const k = 2*Math.atanh(Math.sqrt(s/Math.sin(ch+t/2)))/U;
      const read = horizontal => 2*Math.asin(s*horizontal);
      // Two basis probes see the same reading. Their bisector sees D.
      return {k, basis: read(U), bisector: read(1), weak: read(rho)};
    };
    const a = model(t), b = model(2*t);
    assert.ok(a.k-b.k > 0.37 && a.k-b.k < 0.4);
    assert.equal(a.bisector,b.bisector);
    assert.ok(Math.abs((b.basis-a.basis)/t**3-3/(2*Math.SQRT2)) < 0.003);
    assert.ok(Math.abs((b.weak-a.weak)/t**2-1) < 0.001);
  }
});

test('audit tilt / a fourth weak-axis reading tolerates an indefinite first fit', () => {
  const truth = 1.375;
  const chord = x => (2*Math.sin(x/2))**2;
  function frame(phi,rho) {
    const x = Math.cos(phi), y = Math.sin(phi);
    const speed = angle => Math.hypot(Math.cos(angle-phi),rho*Math.sin(angle-phi));
    const u = Math.hypot(x,rho*y), v = Math.hypot(y,rho*x);
    const Y = k => (Math.tanh(k*u/2)/u)*(Math.tanh(k*v/2)/v);
    const W = x*y*(1-rho*rho);
    return {speed, tanHalf:k => rho*Y(k)/(1-W*Y(k))};
  }
  let indefinite = 0;
  for (const n of [5,7,9,11,13]) {
    const rho = 2**-n, sigma = rho**2.5/64;
    for (const phi of [0,Math.PI/2,Math.PI/4,-Math.PI/8,0.733,Math.PI/2-rho]) {
      const scene = frame(phi,rho);
      const defect = 2*Math.atan(scene.tanHalf(truth));
      const s = Math.sin(defect/2);
      for (let signs=0; signs<16; ++signs) {
        function measured(i,angle) {
          const exact = 2*Math.asin(s*scene.speed(angle));
          return chord(Math.max(0, exact + (signs & (1<<i) ? sigma : -sigma)));
        }
        const A = measured(0,0), T = measured(1,Math.PI/2);
        const B = measured(2,Math.PI/4)-(A+T)/2;
        if (A*T < B*B) ++indefinite;
        const axis = Math.atan2(2*B,A-T)/2;
        const lambda = (A+T+Math.hypot(A-T,2*B))/2;
        const fourth = measured(3,axis+Math.PI/2);
        const rhoHat = Math.sqrt(fourth/lambda);
        const fitted = frame(axis,rhoHat), target = Math.sqrt(lambda/(4-lambda));
        let lo=0, hi=4;
        assert.ok(fitted.tanHalf(hi)>target);
        for (let j=0;j<54;++j) {
          const mid=(lo+hi)/2;
          if (fitted.tanHalf(mid)>target) hi=mid;
          else lo=mid;
        }
        assert.ok(Math.abs(Math.sin(phi-axis)) <= 32*sigma/rho);
        assert.ok(Math.abs(rhoHat-rho) <= 32*sigma/rho);
        assert.ok(Math.abs(lo-truth) <= 32*sigma/(rho*rho));
      }
    }
  }
  assert.ok(indefinite>0);
});

// Adversarial transcripts for §15.5. Sigma is known before the first
// choice, but the projected inclination scale is not. Verify against
// the actual forward angle map, rather than differences of squared chords.
test('audit tilt / three adaptive readings can hide a constant curvature gap', () => {
  const angle = c => 2*Math.asin(c/2);
  for (const n of [20,25,30,35]) {
    const t = 2**-n, eta = 2**(-n/5), sigma = 32*t*t*eta;
    for (const omega of [0,0.61,-1.17]) {
      function model(k,w) {
        const phi=omega+Math.atan(w), x=Math.cos(phi), y=Math.sin(phi);
        const target=angle(t*Math.hypot(1,w));
        function defect(r) {
          const u=Math.hypot(x,r*y), v=Math.hypot(y,r*x);
          const Y=(Math.tanh(k*u/2)/u)*(Math.tanh(k*v/2)/v);
          return 2*Math.atan2(r*Y,1-x*y*(1-r*r)*Y);
        }
        let lo=0, hi=16*target;
        assert.ok(defect(hi)>target);
        for (let j=0;j<58;++j) {
          const r=(lo+hi)/2;
          if (defect(r)>target) hi=r;
          else lo=r;
        }
        const rho=hi, actual=2*Math.sin(defect(rho)/2);
        assert.ok(rho>=t/16 && rho<=48*t/eta);
        return (p,q) => angle(actual*Math.hypot(p+q*w,rho*(q-p*w))/Math.hypot(1,w));
      }
      for (const b of [0,eta/2,eta,-2*eta,0.83,1]) {
        const a=Math.sqrt(1-b*b);
        const second=Math.abs(b)>=eta ? t : t*a;
        for (const phase of [0,0.31,1.24,Math.PI/2,Math.atan2(-b,a-1)]) {
          const p=Math.cos(phase), q=Math.sin(phase);
          let first, other, third;
          if (Math.abs(b)>=eta) {
            const x=(1-a)/b, y=(-1-a)/b;
            const signal=w=>Math.abs(p+q*w)/Math.hypot(1,w);
            const w=signal(x)>=signal(y) ? x : y;
            assert.ok(signal(w)>=0.707);
            first=model(1.5,w); other=model(2.5,w);
            third=angle(t*Math.abs(p+q*w));
          } else {
            first=model(1.5,0); third=first(p,q);
            let lo=0, hi=(p*q>=0 ? 8 : -8)*t;
            for (let j=0;j<54;++j) {
              const w=(lo+hi)/2;
              if (model(2.5,w)(p,q)>=third) hi=w;
              else lo=w;
            }
            other=model(2.5,hi);
          }
          for (const read of [first,other]) {
            assert.ok(Math.abs(read(1,0)-angle(t))<=sigma);
            assert.ok(Math.abs(read(a,b)-angle(second))<=sigma);
            assert.ok(Math.abs(read(p,q)-third)<=sigma);
          }
        }
      }
    }
  }
});
