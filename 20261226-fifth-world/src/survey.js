// FP.world 的关卡测量尺。K = -1，交换点 {x,y} 在开圆盘中。
// 只服务于离线关卡与验收，不占用 FP.geometry。
(function (root) {
  'use strict';
  const world = (root.FP ??= {}).world ??= {};
  const { PI, sin, cos, tanh, atanh, sinh, cosh, asinh, acosh, atan2, sqrt, hypot, abs } = Math;
  const tau = 2 * PI;
  const point = (x, y) => ({x, y});
  const zero = Object.freeze(point(0, 0));
  const norm2 = a => a.x * a.x + a.y * a.y;
  const dot = (a,b) => a.x*b.x + a.y*b.y;
  const cross = (a,b) => a.x*b.y - a.y*b.x;
  const sub = (a,b) => point(a.x - b.x, a.y - b.y);
  const times = (a,n) => point(a.x*n, a.y*n);
  const mix = (a,b,t) => point(a.x + t*(b.x - a.x), a.y + t*(b.y - a.y));
  const polar = (angle,r=1) => point(cos(angle)*r,sin(angle)*r);
  const radial = (angle,length) => polar(angle,tanh(length/2));
  const arg = p => atan2(p.y, p.x);
  const wrap = angle => atan2(sin(angle),cos(angle));
  const mod = (i,n) => (i % n + n) % n;
  const inDisk = p => !!p && Number.isFinite(p.x) && Number.isFinite(p.y) && norm2(p) < 1;
  const disk = p => {
    if (!inDisk(p)) throw new RangeError('测点不在开单位圆盘内');
    return p;
  };
  function divide(x,y,u,v) {
    const r = u*u + v*v;
    return point((x*u+y*v)/r, (y*u-x*v)/r);
  }
  // z ↦ (z-a)/(1-conj(a)z)，在 a 处的微分没有旋转。
  function local(a,z) {
    return divide(z.x-a.x,z.y-a.y,1-dot(a,z),-cross(a,z));
  }
  function place(a,z) {
    return divide(z.x+a.x,z.y+a.y,1+dot(a,z),cross(a,z));
  }
  function distance(a,b) {
    disk(a); disk(b);
    return 2 * asinh(hypot(a.x-b.x,a.y-b.y)/sqrt((1-norm2(a))*(1-norm2(b))));
  }
  const bearing = (a,b) => arg(local(a,b));
  const turn = (a,b,c) => wrap(bearing(b,c)-bearing(b,a));
  // 解开原点处的局部框架。沿 a→b 的平移对世界图上的切向角加上此量。
  const transport = (a,b) => 2*atan2(-cross(a,b),1-dot(a,b));
  const advance = (p,yaw,d) => disk(place(p,radial(yaw,d)));
  function along(a,b,t) {
    if (t === 0) return a;
    if (t === 1) return b;
    return advance(a,bearing(a,b),distance(a,b)*t);
  }
  function trace(path) {
    let da=0, length=0;
    for(let i=1;i<path.length;i++) {
      da += transport(path[i-1],path[i]);
      length += distance(path[i-1],path[i]);
    }
    return {rotation:da, length};
  }
  function klein(p) { return times(disk(p),2/(1+norm2(p))); }
  function poincare(k) { return times(disk(k),1/(1+sqrt(1-norm2(k)))); }
  function projectOnLine(a,b,p) {
    const q=local(a,p), v=polar(bearing(a,b));
    // Fermi 坐标。s 是从 a 到垂足的有向长度，t 左正右负。
    return {s:atanh(2*dot(q,v)/(1+norm2(q))),t:asinh(2*cross(v,q)/(1-norm2(q)))};
  }
  function segmentDistance(a,b,p) {
    const {s,t}=projectOnLine(a,b,p);
    if(s<=0) return distance(a,p);
    if(s>=distance(a,b)) return distance(b,p);
    return abs(t);
  }
  function fermi(s,t) {
    const z=cosh(s)*cosh(t);
    return point(sinh(s)*cosh(t)/(z+1),sinh(t)/(z+1));
  }
  function readFermi(p) {
    return {s:atanh(klein(p).x),t:asinh(2*p.y/(1-norm2(p)))};
  }
  function shift(p,ds) {
    return place(point(tanh(ds/2),0),p);
  }
  function shiftPose(p,yaw,ds) {
    const c=tanh(ds/2);
    return {p:shift(p,ds),yaw:wrap(yaw-2*atan2(c*p.y,1+c*p.x))};
  }
  function reflect(a,b,p) {
    const q=local(a,p), e=polar(bearing(a,b));
    return place(a,sub(times(e,2*dot(q,e)),q));
  }
  function regular(n,radius,start=0) {
    return Array.from({length:n},(_,i)=>radial(start+tau*i/n,radius));
  }
  function regularTiling(p,q) {
    if(!Number.isInteger(p)||!Number.isInteger(q)||p<3||q<3||(p-2)*(q-2)<=4)
      throw new RangeError('需要有限顶点的双曲正镶嵌');
    const a=PI/p,b=PI/q;
    return {
      p,q,angle:tau/q, side:2*acosh(cos(a)/sin(b)),
      inradius:acosh(cos(b)/sin(a)),
      radius:acosh(1/Math.tan(a)/Math.tan(b)),
      area:(p-2)*PI-p*tau/q
    };
  }
  // 全部建筑轮廓按逆时针给出，Klein 弦的左侧即室内。
  function contains(poly,p,eps=2e-12) {
    if(!inDisk(p)) return false;
    const k=klein(p);
    for(let i=0;i<poly.length;i++) {
      const a=klein(poly[i]),b=klein(poly[(i+1)%poly.length]);
      if(cross(sub(b,a),sub(k,a)) < -eps) return false;
    }
    return true;
  }
  // 仅限凸简单多边形。自交线用 trace 的有向转角，不能取每个角的小角。
  function angleDefect(poly) {
    return (poly.length-2)*PI - poly.reduce((sum,p,i)=>
      sum+abs(turn(poly[mod(i-1,poly.length)],p,poly[(i+1)%poly.length])),0);
  }
  function deepFreeze(o) {
    if(o && typeof o==='object' && !Object.isFrozen(o)) {
      for(const v of Object.values(o)) deepFreeze(v);
      Object.freeze(o);
    }
    return o;
  }
  world.survey = Object.freeze({
    tau,point,zero,norm2,dot,cross,sub,times,mix,polar,radial,arg,wrap,mod,inDisk,
    local,place,distance,bearing,turn,transport,advance,along,trace,klein,poincare,
    projectOnLine,segmentDistance,fermi,readFermi,shift,shiftPose,reflect,
    regular,regularTiling,contains,angleDefect,deepFreeze
  });
})(globalThis);
