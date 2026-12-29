// Check the actual coefficient literals in the shader in a float32 recurrence.
// The reference integrates monomials over a unit disc by factorials.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const source=readFileSync(new URL('../src/glsl/present.frag.glsl',import.meta.url),'utf8');
const f=Math.fround;
const pairs=[...source.matchAll(/outer\?(\.[0-9]+):(\.[0-9]+)/g)].map(m=>[f(+m[2]),f(+m[1])]);
const phase=source.match(/rotateBy\(axis,vec2\((\.[0-9]+),(\.[0-9]+)\)\)/);
assert.equal(pairs.length,2);
assert(phase && source.includes('float weight=1./9.') && source.includes('vec3 sum=rgb/9.'));
const [r,w]=pairs,[c,s]=phase.slice(1).map(x=>f(+x));
const points=[[0,0,f(1/9)]];
let x=1,y=0;
for (let j=0;j<10;j++) {
  points.push([f(x*r[j%2]),f(y*r[j%2]),w[j%2]]);
  [x,y]=[f(f(x*c)-f(y*s)),f(f(y*c)+f(x*s))];
}
const factorial=n=>n===0?1:n*factorial(n-1);
const choose=(n,k)=>factorial(n)/(factorial(k)*factorial(n-k));
function disc(i,j) {
  if ((i|j)&1) return 0;
  const a=i/2,b=j/2;
  return factorial(i)*factorial(j)/(4**(a+b)*factorial(a)*factorial(b)*factorial(a+b+1));
}
function moment([a,b,c,d],m,n) {
  // (ax + by)^m (cx + dy)^n
  let q=0;
  for (let i=0;i<=m;i++) for (let j=0;j<=n;j++) q+=
    choose(m,i)*choose(n,j)*a**i*b**(m-i)*c**j*d**(n-j)*disc(i+j,m+n-i-j);
  return q;
}
const estimate=fn=>points.reduce((a,[x,y,w])=>a+w*fn(x,y),0);
const report={nodes:points.length,transforms:0,moments:0,radialError:0,maxError:0,
  centroid:[estimate(x=>x),estimate((x,y)=>y)]};
for (let p=0;p<=4;p++) {
  const integral=estimate((x,y)=>(x*x+y*y)**p);
  report.radialError=Math.max(report.radialError,Math.abs(integral-1/(p+1)));
}
for (let j=0;j<64;j++) {
  const A=j===0?[1,0,0,1]:[Math.cos(.76*j),Math.sin(.74*j),Math.cos(1.2*j),Math.sin(.42*j)];
  const [a,b,c,d]=A;
  report.transforms++;
  for (let i=0;i<=4;i++) for (let k=0;k+i<=4;k++) {
    const value=estimate((x,y)=>(a*x+b*y)**i*(c*x+d*y)**k);
    report.maxError=Math.max(report.maxError,Math.abs(value-moment(A,i,k)));
    report.moments++;
  }
}
assert(report.radialError<1e-6 && report.maxError<1e-6 && Math.hypot(...report.centroid)<1e-7);
console.log('Aperture PASS '+JSON.stringify(report));
