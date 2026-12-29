'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ref = require('../tools/audit-oracle.cjs');
const g = require('..');
// Test private arithmetic without adding any debug hooks to FP.geometry.
const {proofArithmetic,proofMotion} = vm.runInNewContext(
  ['core','interval','proof'].map(name =>
    fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8')).join('\n')
    + '\n;({proofArithmetic,proofMotion})');
function holds(interval,n,d,U) {
  assert.ok(interval[0]*d <= n*U && n*U <= interval[1]*d);
}
test('proof kernel | signed floor, division, tiny square roots and outward binary64 conversion',()=>{
  for (const bits of [64,79,160,537,1090,2048]) {
    const A = proofArithmetic(bits), U = A.unit;
    for (const n of [-(13n*U+1n),-U-1n,-2n,-1n,0n,1n,2n,U+1n,13n*U+1n]) {
      const box = A.ratio(n,7n);
      holds(box,n,7n,U);
      assert.ok(box[1]-box[0]<=1n);
      holds(A.mul(box,A.ratio(-2n,3n)),-2n*n,21n,U);
      holds(A.div(box,A.ratio(5n,3n)),3n*n,35n,U);
      const root = A.rootRatio(n*n,121n);
      holds(root,n<0n?-n:n,11n,U);
      assert.ok(root[1]-root[0]<=1n);
      const lower = ref.binary64(A.outward(n,false)), upper = ref.binary64(A.outward(n,true));
      assert.ok(lower*U<=n<<1074n && upper*U>=n<<1074n);
    }
    const magnitude = 1n << BigInt(bits+1024);
    assert.equal(A.outward(magnitude,false), Number.MAX_VALUE);
    assert.equal(A.outward(magnitude,true), Infinity);
    if (bits >= 1075) {
      assert.equal(A.outward(1n,false),0);
      assert.equal(A.outward(1n,true),Number.MIN_VALUE);
    }
  }
});
test('proof kernel | logarithms against an independent positive series, exact cosh and sinh values',()=>{
  for (const bits of [64,93,160,377]) {
    const A = proofArithmetic(bits), U = A.unit;
    // log(2)=sum 1/(j 2^j); the omitted tail after m terms is < 2^-m.
    const m = BigInt(bits+45), scale = 1n<<m;
    let lo = 0n;
    for(let j=1n;j<=m;j++) lo += (scale>>j)/j;
    const hi = lo+m+1n;
    for (const exponent of [1n,3n,17n,50n,99n]) {
      const z = 1n<<exponent;
      const d = A.distance({num:(z*z-1n)**2n,den:4n*z*z});
      assert.ok(d[0]*scale<=exponent*lo*U && d[1]*scale>=exponent*hi*U);
      assert.ok(d[1]-d[0] < 100000n);
      const [c,s] = A.cs(d);
      holds(c,z*z+1n,2n*z,U);
      holds(s,z*z-1n,2n*z,U);
    }
  }
});
test('proof kernel | translated tree and both fan orientations obey the slab bounds at interior parameters',()=>{
  const origin = {x:.12,y:-.15};
  const poly = g.regularPolygon(origin,6,1.05,.32);
  const extra = [{a:0,b:1,t:.3},{a:3,b:6,t:.625},{a:7,b:7,t:.81}];
  for (const mode of ['tree','fan','radial','scaled']) for (const sign of [-1,1]) {
    const p = sign>0?poly.slice():poly.slice().reverse();
    if(mode==='tree') p[2] = {...p[1]}; // exact zero edge deep in a chain
    const parent = mode==='tree'?[-1,0,1,2,1,4]:Array(6).fill(-1);
    const toCurvature = sign===1 ? -.64 : -2.25;
    const spec = {mode,vertices:p,anchor:origin,parents:parent,attachments:extra,toCurvature};
    const plan = g.curvaturePlan(spec);
    const A = proofArithmetic(160);
    const motion = proofMotion({mode,original:p,parent,curvature:-1,center:mode==='fan'?p[0]:origin,
      extra,toCurvature},A);
    const sample = motion.sample(.25,.375,.5);
    const disk = sample.vertices.map(({h})=>{
      const [x,y,t]=h, z=Number(t)+Number(ref.sqrtFloor(t*t-x*x-y*y));
      return {x:Number(x)/z,y:Number(y)/z};
    });
    for(const t of [.25,.296875,.375,.4375,.46875,.5]) {
      const frame = plan.at(t);
      for (let i=0;i<disk.length;i++) {
        const error = A.outward(sample.vertices[i].error + (t===.375 ? 0n : sample.displacement[i]),true);
        assert.ok(g.distance(disk[i],frame.points[i]) < error+3e-12,`${mode} index ${i} at ${t}`);
      }
    }
  }
});
