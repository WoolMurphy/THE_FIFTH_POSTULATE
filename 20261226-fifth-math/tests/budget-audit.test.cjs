'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const g = require('../geometry.js');
const {PI, sinh, cosh, sin, cos, asinh, atan2, abs} = Math;

function close(x, y, tol = 3e-12) {
  assert.ok(abs(x-y) <= tol * Math.max(abs(x), abs(y)), x+' != '+y);
}

// Lorentz coordinates and the signed triangle determinant, based at (0,0,1).
// Neither the disk transfer, polygon area routines nor any budget API is used.
function point(r, a) {
  return {x:sinh(r)*cos(a), y:sinh(r)*sin(a), t:cosh(r)};
}
function transfer(a,b) {
  return 2*atan2(a.x*b.y-a.y*b.x, (1+a.t)*(1+b.t)-a.x*b.x-a.y*b.y);
}
function defect(v) {
  return v.reduce((s,a,i)=>s+transfer(a,v[(i+1)%v.length]),0);
}
function star(n,p,r) {
  return Array.from({length:n},(_,j)=>point(r,2*PI*((j*p)%n)/n));
}
function period(n,p) {
  let j=1;
  while ((j*p)%n) j++;
  return j;
}
function checkOrder(result,n,p) {
  assert.equal(result.stride,p);
  assert.equal(result.period,period(n,p));
  assert.equal(result.repeats,n/period(n,p));
}

test('Perimeter extremum agrees with all regular winding competitors at identical side length', () => {
  for (const n of [3,5,7,8,12,17]) for (const h of [.045,.49,1.5]) {
    const k=2, f=g.create({curvature:-k*k}), P=2*n*h/k;
    const D=f.maxHolonomyForPerimeter(n,P);
    for (let p=1; 2*p<n; p++) {
      const r=asinh(sinh(h)/sin(PI*p/n)), v=star(n,p,r);
      if (p===1) close(D,defect(v));
      else assert.ok(D>defect(v));
    }
    close(f.minPerimeterForHolonomy(n,-D),P);
  }
});

test('Disk extremum matches exhaustive winding numbers including repeated paths', () => {
  for (const n of [3,5,6,7,8,10,12,17,32]) for (const r of [.17,.8,2.4]) {
    let max=0, stride=0;
    for (let p=1; 2*p<n; p++) {
      const D=defect(star(n,p,r));
      if (D>max) {max=D; stride=p;}
    }
    const winner=g.maxHolonomyInDisk(n,r);
    checkOrder(winner,n,stride);
    close(winner.defect,max);
    const inv=g.minDiskForHolonomy(n,-max);
    checkOrder(inv,n,stride);
    close(inv.radius,r);
  }
  assert.ok(g.maxHolonomyInDisk(32,2.4).defect>2*PI);
});

// Invert by bisecting the two hyperbolic right triangles of each sector.
// Cot(theta) cot(beta) = cosh(r), with theta at the center and beta at a vertex.
function byAngles(n,D) {
  let r=Infinity, stride=0;
  for (let p=1; 2*p<n && D<(n-2*p)*PI; p++) {
    let lo=0, hi=40;
    const theta=PI*p/n;
    for (let i=0;i<60;i++) {
      const x=(lo+hi)/2, beta=atan2(cos(theta),sin(theta)*cosh(x));
      if (n*(PI-2*theta-2*beta)<D) lo=x;
      else hi=x;
    }
    if (hi<r) {r=hi; stride=p;}
  }
  return {r,stride};
}
test('Disk inverse agrees with independent angle bisection, with one-sided tie resolution', () => {
  const f=g.create({curvature:-.25});
  for (const n of [3,7,8,15]) for (const D of [.41,.4*(n-2)*PI,.8*(n-2)*PI]) {
    const ref=byAngles(n,D), got=f.minDiskForHolonomy(n,D);
    close(got.radius*f.k,ref.r);
    checkOrder(got,n,ref.stride);
  }
  checkOrder(g.minDiskForHolonomy(8,2*PI-1e-12),8,2);
  checkOrder(g.minDiskForHolonomy(8,-2*PI),8,1);
  checkOrder(g.minDiskForHolonomy(8,2*PI+1e-12),8,1);
});

test('Disk maximum over arbitrary walks on two rings plus center permits repeats and retracing', () => {
  const n=8, r=2*Math.atanh(Math.sqrt(.4));
  const vertices=[point(0,0),...star(n,1,r)];
  for (let j=0;j<n;j++) vertices.push(point(r*.6,(2*j+1)*PI/n));
  const edge=vertices.map(a=>vertices.map(b=>transfer(a,b)));
  let paths=edge;
  // Max-plus dynamic programming. No restriction on radius changes or sign of a turn.
  for (let step=1; step<n; step++) {
    paths=paths.map(row=>vertices.map((_,j)=>
      row.reduce((s,x,i)=>Math.max(s,x+edge[i][j]),-Infinity)));
  }
  const best=Math.max(...paths.map((row,i)=>row[i]));
  const result=g.maxHolonomyInDisk(n,r);
  close(result.defect,best);
  checkOrder(result,n,2);
  assert.equal(Math.round(n*Math.acos(.4)/(2*PI)),1); // Rounding the continuous argmax fails.
  const local=star(n,1,r), d=defect(local);
  assert.ok(d<best);
  for (const dx of [-.001,.001]) {
    local[0]=point(r,dx);
    assert.ok(defect(local)<d);
  }
});

test('Simultaneous budgets have a sharp case strictly below both separate maxima', () => {
  const n=12, r=.8, h=asinh(sinh(r)/2);
  const C=cosh(r), c=cosh(h), D=defect(star(n,2,r));
  assert.ok(c*c<C);
  close(D,4*n*Math.atan(Math.tanh(h/2)*Math.sqrt((C-c)/(C+c))));
  assert.ok(D<g.maxHolonomyInDisk(n,r).defect);
  assert.ok(D<g.maxHolonomyForPerimeter(n,2*n*h));
});

test('Budget Euclidean limits preserve tiny positive target defects, with a separate zero convention', () => {
  const n=8;
  for (const k of [1e-8,1e-16,1e-120]) {
    const f=g.create({curvature:-k*k});
    const D=k*k/(4*n*Math.tan(PI/n)), disk=n*(k*k/2);
    close(f.maxHolonomyForPerimeter(n,1),D);
    close(f.minPerimeterForHolonomy(n,D),1);
    close(f.maxHolonomyInDisk(n,1).defect,disk);
    close(f.minDiskForHolonomy(n,disk).radius,1);
    checkOrder(f.minDiskForHolonomy(n,disk),n,2);
  }
  checkOrder(g.minDiskForHolonomy(n,0),n,1);
  checkOrder(g.maxHolonomyInDisk(n,0),n,1);
  assert.equal(g.minPerimeterForHolonomy(n,0),0);
  assert.equal(g.maxHolonomyForPerimeter(n,0),0);
});

test('Odd spatial budgets admit a globally optimal unequal-edge loop beyond all equal-edge competitors', () => {
  const alpha=3*PI/10, beta=11*PI/40, r=Math.LN2, C=cosh(r);
  const v=Array.from({length:7},(_,i)=>point(r,i<3?i*alpha:3*alpha+(i-3)*beta));
  const side=(a,b)=>Math.acosh(a.t*b.t-a.x*b.x-a.y*b.y);
  const X=3*side(v[0],v[1])/2, Y=4*side(v[3],v[4])/2;
  const deriv=h=>2*(C-cosh(h)**2)/(cosh(h)*Math.sqrt(C*C-cosh(h)**2));
  const U=deriv(X/3), W=deriv(Y/4);
  assert.ok(W>U && U/X>W/Y);
  const A=Math.sqrt((W*W-U*U)/((U/X)**2-(W/Y)**2));
  const B=Math.hypot(X,A)+Math.hypot(Y,A), D=defect(v);
  let z=0, P=0, V=0;
  for (let i=0;i<7;i++) {
    const dz=i<3?2*A/3:-2*A/4;
    P+=Math.hypot(side(v[i],v[(i+1)%7]),dz);
    V+=abs(dz);
    z+=dz;
  }
  close(P,2*B); close(V,4*A);
  assert.ok(abs(z)<1e-13);
  close(D,1.30174195381033);
  close(P,6.50515840369179);

  // Optimize each group count independently in the up-group's share of
  // the half-length budget, using the right-triangle angle identity.
  const G=h=>{
    const theta=Math.asin(Math.min(Math.sqrt(C-1),sinh(h))/sinh(r));
    return PI-2*theta-2*atan2(cos(theta),C*sin(theta));
  };
  for (let m=1; m<7; m++) {
    const group=(j,u)=>j*G(Math.sqrt(Math.max(0,u*u-A*A))/j);
    const benefit=u=>group(m,u)+group(7-m,B-u);
    let lo=A, hi=B-A;
    for (let i=0;i<80;i++) {
      const a=(2*lo+hi)/3, b=(lo+2*hi)/3;
      if (benefit(a)<benefit(b)) lo=a;
      else hi=b;
    }
    if (m===3 || m===4) close(benefit((lo+hi)/2),D);
    else assert.ok(benefit((lo+hi)/2)<D);
  }
  let lo=0, hi=r;
  for (let i=0;i<60;i++) {
    const h=(lo+hi)/2;
    if (Math.hypot(3*h,A)+Math.hypot(4*h,A)<B) lo=h;
    else hi=h;
  }
  assert.ok(7*G(hi)<D); // Even the group bound excludes every equal-edge route.
  const cap=asinh(sinh(lo)/sin(PI/7));
  assert.ok(cap<r);
  close(defect(star(7,1,cap)),1.29656824550529);
  close(7*G(Math.sqrt(P*P-V*V)/14),1.30528732314159);
});

test('One binary64 step before the ideal defect uses the real angular residual', () => {
  const number=new Float64Array(1), bits=new BigUint64Array(number.buffer);
  for (const n of [3,12,23]) {
    number[0]=(n-2)*PI;
    bits[0]--;
    const D=number[0], sign=n%2===0?1:-1;
    // Recover the small angle using trig range reduction at the target.
    // The right triangle has angle theta at the center, beta at the vertex.
    const theta=PI/n, beta=atan2(-sign*sin(D),sign*cos(D))/(2*n);
    const r=Math.acosh(cos(theta)*cos(beta)/(sin(theta)*sin(beta)));
    const P=2*n*Math.acosh(cos(theta)/sin(beta));
    const inv=g.minDiskForHolonomy(n,-D);
    checkOrder(inv,n,1);
    close(inv.radius,r,2e-14);
    close(g.minPerimeterForHolonomy(n,D),P,2e-14);
  }
});
