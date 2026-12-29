// 独立静态审查。直接运行 node tests/independent.mjs，无第三方依赖。
// 比较基准为双曲面 -T²+X²+Y²=-1；下文的空间计算不调用 survey。
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
for (const name of ['survey', 'story', 'layout', 'instruments']) require('../src/' + name + '.js');
const {survey:S, instruments:I, config:C, rooms:R} = globalThis.FP.world;
const {PI, abs, cos, sin, atan2, atan, atanh, sqrt, sinh, cosh, asinh, log} = Math;
const eq = (a,b,tol=2e-10) => assert.ok(abs(a-b)<tol, `${a} ≠ ${b}`);
const vecEq = (a,b) => a.forEach((x,i)=>eq(x,b[i]));
const wrap = a => atan2(sin(a),cos(a));
const add = (a,b,k=1) => a.map((v,i)=>v+k*b[i]);
const scale = (a,k) => a.map(v=>v*k);
const ip = ([t,x,y],[u,v,w]) => -t*u+x*v+y*w;
const unit = a => scale(a,1/sqrt(ip(a,a)));
const O = [1,0,0];
function lift({x,y}) {
  const k=2/(1-x*x-y*y);
  assert.ok(k>=2 && Number.isFinite(k),'点须在开圆盘内');
  return [k-1,k*x,k*y];
}
const dist = (a,b) => {
  const d=add(a,b,-1);
  return 2*asinh(sqrt(Math.max(0,ip(d,d)))/2);
};
const tan = (a,b) => unit(add(b,a,ip(a,b)));
const normal = ([t,x,y],[u,v,w]) => unit([y*v-x*w, y*u-t*w, t*v-x*u]);
const axis = ([t,x,y],a) => {
  const z=x*cos(a)+y*sin(a);
  return [z,cos(a)+x*z/(1+t),sin(a)+y*z/(1+t)];
};
const angle = (a,u) => atan2(ip(u,axis(a,PI/2)),ip(u,axis(a,0)));
const bearing = (a,b) => angle(a,tan(a,b));
const corner = (a,b,c) => wrap(bearing(b,c)-bearing(b,a));
const flow = (a,v,s) => add(scale(a,cosh(s)),v,sinh(s));
const at = (a,b,t) => flow(a,tan(a,b),dist(a,b)*t);
const move = (v,a,b) => add(v,add(a,b),ip(v,b)/(1-ip(a,b)));
const boost = ([t,x,y],s) => [t*cosh(s)+x*sinh(s),x*cosh(s)+t*sinh(s),y];
const fermi = (s,t) => boost([cosh(t),0,sinh(t)],s);
const sides = a => a.map((v,i)=>[v,a[(i+1)%a.length]]);
const inside = (poly,x) => sides(poly).every(([a,b])=>ip(normal(a,b),x)>=-1e-10);
const defect = poly => (poly.length-2)*PI-poly.reduce((sum,b,i)=>
  sum+abs(corner(poly[(i+poly.length-1)%poly.length],b,poly[(i+1)%poly.length])),0);
function circuit(points) {
  const a=points[0];
  let v=axis(a,0), length=0;
  for(let k=1;k<points.length;k++) {
    const [b,c]=points.slice(k-1,k+1);
    v=move(v,b,c);
    length+=dist(b,c);
  }
  eq(ip(v,v),1);
  return {rotation:angle(points.at(-1),v),length};
}
function seg(a,b,p) {
  if(ip(p,tan(a,b))<=0) return dist(a,p);
  if(ip(p,tan(b,a))<=0) return dist(b,p);
  return abs(asinh(ip(p,normal(a,b))));
}
const range = n => Array.from({length:n},(_,i)=>i);
const same = assert.deepEqual;

assert.equal(C.curvature,-1);
const sample = [...C.vertices,C.track.cup,C.drawing.q,C.lampP[0],R.r5.cells[0].outline[7]];
for(const p of sample) for(const q of sample) if(p!==q) {
  const a=lift(p), b=lift(q), u=lift(C.pins[1]);
  eq(S.distance(p,q),dist(a,b));
  eq(wrap(S.bearing(p,q)-bearing(a,b)),0);
  eq(wrap(S.transport(p,q)-angle(b,move(axis(a,0),a,b))),0);
  vecEq(lift(S.along(p,q,.37)),at(a,b,.37));
  vecEq(lift(S.advance(p,S.bearing(p,q),dist(a,b))),b);
  vecEq(lift(S.place(p,S.local(p,q))),b);
  const n=normal(a,b), proj=S.projectOnLine(p,q,C.pins[1]);
  eq(proj.s,atanh(ip(tan(a,b),u)/-ip(a,u)));
  eq(proj.t,asinh(ip(n,u)));
  eq(S.segmentDistance(p,q,C.pins[1]),seg(a,b,u));
  vecEq(lift(S.reflect(p,q,C.pins[1])),add(u,n,-2*ip(n,u)));
}
for (const p of sample) {
  const [t,x,y]=lift(p);
  vecEq(Object.values(S.klein(p)),[x/t,y/t]);
  vecEq(lift(S.poincare({x:x/t,y:y/t})),[t,x,y]);
}
console.log('双曲面交叉校验通过，定向点对',sample.length*(sample.length-1));

// 孔架横截面与灯线在双曲面上分别是两个线性平面的截面。
// 先把平移后的灯线变回长度标架，再按法向量解截面交点。
{
  const {pitch,s,shift}=C.bench;
  const dy=dist(O,lift(shift));
  const toWorld=([t,x,y])=>[cosh(dy)*t+sinh(dy)*y,x,sinh(dy)*t+cosh(dy)*y];
  let n=0;
  for(let front=-4;front<=4;front++) for(let rear=-4;rear<=4;rear++) {
    const z=I.bench({front,rear,knot:0});
    const pts=s.map((x,i)=>fermi(x,[0,front,rear,0][i]*pitch));
    pts.forEach((p,i)=>vecEq(toWorld(p),lift(z.pins[i])));
    const v=normal(pts[0],pts[1]);
    const intercept=x=>atanh(-ip(v,fermi(x,0))/v[2]);
    eq(z.rear,intercept(s[2])-rear*pitch);
    eq(z.target,intercept(s[3]));
    vecEq(lift(z.hit),toWorld(fermi(s[3],intercept(s[3]))));
    assert.ok(inside(R.r0.cells[0].outline.map(lift),lift(z.hit)));
    same(z.ok,front===0&&rear===0);
    if(z.ok) n++;
  }
  for(let knot=-4;knot<=4;knot++) {
    const z=I.bench({front:0,rear:0,knot});
    eq(z.left+z.right,s[3]-s[0]);
    eq(z.left-z.right,.16*knot);
    same(z.centered,knot===0);
  }
  for(const x of [-5,5,10,.1]) for(const key of ['front','rear'])
    assert.throws(()=>I.bench({front:0,rear:0,knot:0,[key]:x}),RangeError);
  console.log('孔架 81 组，合格',n);
}

function* perm(a) {
  if(!a.length) yield [];
  for(const v of a) for(const rest of perm(a.filter(x=>x!==v))) yield [v,...rest];
}
const V=C.vertices.map(lift);
const side=dist(V[0],V[1]), diag=dist(V[0],V[2]), inner=dist(O,at(V[0],V[1],.5));
eq(cosh(side),(1+sqrt(5))/2);
eq(C.pentagon.side,side);
eq(C.pentagon.inradius,inner);
eq(C.pentagon.radius,dist(O,V[0]));
eq(C.pentagon.area,defect(V));
eq(S.angleDefect(C.vertices),defect(V));
for(const [p,q] of [[3,7],[4,5],[7,3],[8,4]]) {
  const tile=S.regularTiling(p,q);
  const poly=range(p).map(i=>flow(O,axis(O,2*PI*i/p),tile.radius));
  eq(dist(poly[0],poly[1]),tile.side);
  eq(dist(O,at(poly[0],poly[1],.5)),tile.inradius);
  eq(abs(corner(poly.at(-1),poly[0],poly[1])),2*PI/q);
  eq(defect(poly),tile.area);
}
for(const [p,q] of [[3,6],[4,4],[6,3],[3,4],[2,9],[3.5,9]])
  assert.throws(()=>S.regularTiling(p,q),RangeError);
eq(defect(V),PI/2);
for(let i=0;i<5;i++) {
  eq(abs(corner(V[(i+4)%5],V[i],V[(i+1)%5])),PI/2);
  eq(dist(V[i],V[(i+1)%5]),side);
  eq(dist(V[i],V[(i+2)%5]),diag);
}
{
  // 依序穷举五针排列。星形按中心分成五个有向三角形，重叠区计两次。
  const wins=[0,0], areas=[5*defect([O,V[0],V[1]]),5*defect([O,V[0],V[2]])];
  for(const ids of perm(range(5))) {
    const path=[...ids,ids[0]], steps=sides(ids).map(([a,b])=>(b-a+5)%5);
    for(const [star,gauge] of [[false,0],[false,1],[false,2],[true,1]]) {
      const x=I.wire(path,gauge,star);
      const step=star?2:1;
      const sign=steps.every(k=>k===step)?1:steps.every(k=>k===5-step)?-1:0;
      same(x.ok,sign!==0 && gauge===1);
      if(!x.ok) continue;
      wins[+star]++;
      const pts=path.map(i=>V[i]);
      const {rotation,length}=circuit(pts);
      eq(x.travel,length);
      eq(x.rotation,rotation);
      eq(rotation,-sign*areas[+star]);
      x.turns.forEach((t,i)=>eq(t,wrap(corner(pts[(i+4)%5],pts[i],pts[i+1])-PI)));
      eq(x.turns.reduce((a,b)=>a+b,0)+rotation,2*PI*step*sign);
    }
  }
  for(const path of [[0,1,2,3,4],[0,1,0],[0,2,4,2,0],[0,1,2,3,4,0,1,2,3,4,0]])
    for(const star of [false,true]) assert.ok(!I.wire(path,1,star).ok);
  same(wins,[10,10]);
  console.log('五边形及星形，边、对角线、面积、合格有向路径',side,diag,areas,wins);
}

{
  const paths=[[0,1,2,0],[0,2,1,0],[0,3,4,0],[0,4,3,0]];
  const ticks=[-1,1,-2,2];
  eq(I.TICK,PI/12);
  let n=0, reversals=0;
  paths.forEach((path,k)=>{
    const pts=path.map(i=>lift(C.pins[i]));
    const {rotation,length}=circuit(pts), z=I.loop(path);
    eq(defect(pts.slice(0,3)),abs(rotation));
    eq(S.angleDefect(path.slice(0,3).map(i=>C.pins[i])),abs(rotation));
    eq(abs(corner(pts[1],pts[0],pts[2])),PI/2);
    eq(abs(corner(pts[0],pts[1],pts[2])),(k<2?37.5:30)*PI/180);
    eq(rotation,ticks[k]*PI/12);
    eq(z.rotation,rotation);
    eq(z.length,length);
    eq(z.ticks,ticks[k]);
    for(const [j,other] of paths.entries()) {
      const r=I.gyro({loops:[],checks:[path,other]});
      same(r.reversed,ticks[k]+ticks[j]===0);
      if(r.reversed) reversals++;
    }
  });
  function combinations(a) {
    const z=I.gyro({loops:a.map(i=>paths[i]),checks:[]});
    const sum=a.reduce((v,k)=>v+ticks[k],0);
    eq(z.ticks,sum);
    same(z.ok,a.some(i=>i<2)&&a.some(i=>i>=2)&&sum===1);
    if(z.ok) n++;
    if(a.length<3) for(const i of range(4)) combinations([...a,i]);
  }
  combinations([]);
  for(const bad of [[0,1,0],[0,1,1,0],[0,1,3,0],[0,1,2],[1,0,2,1]]) {
    const g=I.gyro({loops:[bad,paths[3]],checks:[bad,bad]});
    assert.ok(!g.ok&&!g.reversed);
  }
  console.log('三角回针刻数、至多三圈合格序列、正反复核',ticks,n,reversals);
}

{
  // 两条线的单位类空法向量绝对内积与 1 的大小关系给出分类。
  const {a,b,cup,probe}=C.track, v=normal(lift(a),lift(b));
  const types={limit:[],ultra:[],cross:[]}, fills=[];
  for(const k of range(24)) {
    const theta=k*PI/12, n=[0,-sin(theta),cos(theta)];
    const h=abs(ip(v,n)), z=I.rail(k);
    const type=abs(h-1)<1e-12?'limit':h<1?'cross':'ultra';
    const ends=[k,(k+12)%24];
    const shared=ends.find(i=>abs(ip(v,[1,cos(i*PI/12),sin(i*PI/12)]))<1e-12);
    same(z.type,type);
    same(z.shared,shared??null);
    same(z.ends,ends);
    for(const offset of [-24,24]) same(I.rail(k+offset),z);
    eq(z.d1,abs(asinh(ip(v,flow(O,axis(O,theta),probe)))));
    eq(z.d2,abs(asinh(ip(v,flow(O,axis(O,theta),-probe)))));
    eq(z.miss,asinh(ip(lift(cup),n)));
    types[type].push(k);
    if(I.tracks({hand:[4,8,6],cup:k}).fills) fills.push(k);
  }
  assert.throws(()=>I.rail(.5),RangeError);
  const wins=[];
  for(const i of range(12)) for(const j of range(12)) for(const k of range(12)) {
    const hand=[i,j,k];
    const z=I.tracks({hand,cup:0});
    same(z.ok,(i===4&&j===8||i===8&&j===4)&&k===6);
    if(z.ok) wins.push(hand);
  }
  same(fills,[2,14]);
  console.log('轨道各类定向刻度、无向手柄解、接水刻度',types,wins,fills);
}

{
  // M3 角纸。先由旧轨的双曲中点取垂足，再按端点所在半平面选同侧内角。
  const a=lift(C.track.a), b=lift(C.track.b), foot=at(a,b,.5);
  eq(ip(tan(foot,O),tan(foot,b)),0);
  for(const hand of [[0,2,9],[4,4,6],[4,8,5]]) same(I.crosscut({hand,cup:0}),null);
  for(const hand of [[4,8,6],[8,4,6]]) {
    const pair=I.crosscut({hand,cup:0});
    same(pair.length,2);
    pair.forEach((paper,j)=>{
      const sign=hand[j]===4?1:-1;
      const end=lift(paper.end), branch=normal(O,end);
      const ideal=[1,.5,sign*sqrt(3)/2];
      vecEq(lift(paper.foot),foot);
      same(paper.glyph,sign>0?'塔':'月');
      assert.ok(end[1]>0&&end[2]*sign>0);
      eq(ip(ideal,ideal),0);
      eq(ip(ideal,branch),0);
      eq(ip(ideal,normal(a,b)),0);
      eq(abs(ip(branch,normal(a,b))),1);
      eq(paper.alpha,abs(corner(foot,O,end)));
      eq(paper.beta,abs(corner(O,foot,sign>0?b:a)));
      vecEq([paper.alpha,paper.beta,paper.gap],[PI/3,PI/2,PI/6]);
    });
  }
  console.log('两支分流换位后角纸仍为 60°、90°，各缺 30°');
}

{
  const counts=[4,10,21];
  const reels=[1,2,3,4,5,6,7,7];
  C.rings.forEach((r,i)=>{
    eq(r.radius,(i+1)*log(2));
    // 圆参数 (cosh r, sinh r cos θ, sinh r sin θ) 的单位角速度长度为 sinh r。
    eq(r.length,PI*(2**(i+1)-2**(-i-1)));
    eq(r.length/C.link,counts[i]);
  });
  same(C.chainLengths.length,reels.length);
  C.chainLengths.forEach((x,i)=>eq(x/C.link,reels[i]));
  let wins=0;
  for(let code=0;code<3**reels.length;code++) {
    const loc=reels.map((_,i)=>Math.floor(code/3**i)%3);
    const sums=[0,0,0];
    reels.forEach((x,i)=>sums[loc[i]]+=x);
    const z=I.chains({loc,beacon:2});
    same(z.ok,sums.every((x,i)=>x===counts[i]));
    z.rings.forEach((r,i)=>eq(r.slack,(counts[i]-sums[i])*C.link));
    if(z.ok) wins++;
  }
  // S5 两次试放。由圆盘点的双曲面距离独立核对每一档。
  same(C.beaconStops.map(stops=>stops.length),[5,5]);
  const choices=[0,1].map(stage=>range(5).filter(beacon=>{
    const z=I.chains({loc:[3,0,0,0,0,0,0,0],stage,beacon});
    same(z.held,0);
    assert.ok(!z.ok);
    const rho=C.beaconStops[stage][beacon], n=4+stage;
    const radius=dist(O,lift({x:rho,y:0}));
    eq(z.radius,radius);
    eq(z.extension,radius-(n-1)*log(2));
    same(z.extended,abs(radius-n*log(2))<.016);
    if(z.extended) eq(rho,(2**n-1)/(2**n+1));
    return z.extended;
  }));
  same(wins,7);
  same(choices,[[2],[3]]);
  console.log('环链节数、编号卷分配数、第四与第五杆档位',counts,wins,choices);
}

{
  const {a,b,q,hinges,studs}=C.drawing;
  const [A,B,Q]=[a,b,q].map(lift);
  const solutions=[], collar=[];
  for(const [hinge,h] of hinges.entries()) for(const [stud,s] of studs.entries()) {
    const [H,P]=[h,s].map(lift);
    const d=I.print({hinge,stud,quarter:0,flip:false});
    eq(dist(A,H)+dist(H,B),dist(A,B));
    eq(d.angle,abs(corner(A,H,P)));
    eq(d.bend,PI-abs(corner(H,P,Q)));
    const plumb=abs(ip(tan(H,A),tan(H,P)))<1e-10;
    const between=abs(dist(H,P)+dist(P,Q)-dist(H,Q))<1e-10;
    same(d.ok,plumb&&between);
    if(d.ok) solutions.push([hinge,stud]);
  }
  for(const quarter of range(4)) for(const flip of [false,true]) {
    const d=I.print({hinge:3,stud:3,quarter,flip});
    const p=d.overlay.map(lift), u=C.collar.map(lift);
    same(d.mirrored,!flip);
    for(const i of range(3)) eq(dist(p[i],p[(i+1)%3]),dist(u[i],u[(i+1)%3]));
    eq(d.residual,Math.max(...u.map((v,i)=>dist(p[i],v))));
    if(d.aligned) collar.push([quarter,flip]);
  }
  same(solutions,[[3,3]]);
  same(collar,[[1,true]]);
  console.log('图台直角和共线解、覆片配准解',solutions,collar);
}

{
  // 从重合顶点重建边图。然后以中心间距和半平面分离再作交叉检验。
  const cells=R.r4.cells, corners=[], edges=new Map(), links=new Map();
  function vertex(x) {
    let i=corners.findIndex(v=>dist(v.x,x)<1e-8);
    if(i<0) i=corners.push({x,n:0})-1;
    corners[i].n++;
    return i;
  }
  for(const c of cells) {
    links.set(c.id,[]);
    const poly=c.outline.map(lift);
    eq(defect(poly),PI/2);
    const ids=poly.map(vertex);
    sides(ids).forEach(([a,b],i)=>{
      const key=[a,b].sort((x,y)=>x-y).join('/');
      if(!edges.has(key)) edges.set(key,[]);
      edges.get(key).push({a,b,c,i});
      eq(dist(poly[i],poly[(i+1)%5]),side);
      eq(abs(corner(poly[(i+4)%5],poly[i],poly[(i+1)%5])),PI/2);
      eq(dist(lift(c.center),poly[i]),C.pentagon.radius);
    });
  }
  const aisles=R.r4.portals.filter(p=>p.kind==='aisle');
  let shared=0;
  for(const list of edges.values()) {
    if(list.length===1) continue;
    same(list.length,2);
    const [e,f]=list;
    same([e.a,e.b],[f.b,f.a]);
    links.get(e.c.id).push(f.c.id);
    links.get(f.c.id).push(e.c.id);
    const located=aisles.filter(p=>[e,f].some(a=>p.cell===a.c.id&&p.side===a.i)
      &&[e,f].some(a=>p.other===a.c.id&&p.otherSide===a.i)&&p.other!==p.cell);
    same(located.length,1);
    vecEq(lift(located[0].foot),at(lift(e.c.center),lift(f.c.center),.5));
    shared++;
  }
  for(const [k,c] of cells.entries()) {
    same([...c.neighbors].sort(),links.get(c.id).sort());
    for(const d of cells.slice(k+1)) {
      same(abs(dist(lift(c.center),lift(d.center))-2*inner)<1e-8,links.get(c.id).includes(d.id));
      const P=c.outline.map(lift), Q=d.outline.map(lift);
      const separates=(p,q)=>sides(p).some(([a,b])=>q.every(x=>ip(x,normal(a,b))<=1e-9));
      assert.ok(separates(P,Q)||separates(Q,P),'两间库房内部相交');
    }
  }
  same([cells.length,corners.length,edges.size,shared,aisles.length],[11,30,40,15,15]);
  same([1,2,4].map(i=>corners.filter(x=>x.n===i).length),[15,10,5]);
  const wins=[];
  const pairs=range(5).map(i=>links.get('b'+i).map(id=>Number(id.slice(1))));
  const key=pairs.findIndex(a=>a.includes(C.names.indexOf('渠'))&&a.includes(C.names.indexOf('闸')));
  for(const mask of range(32)) {
    const levers=range(5).map(i=>Boolean((mask>>i)&1));
    const flags=pairs.map(([i,j])=>levers[i]!==levers[j]);
    const z=I.stains({levers});
    same(z.flags,flags);
    same(z.shared,key);
    same(z.ok,flags.every((x,i)=>x===(i!==key)));
    if(z.ok) wins.push(levers.map(Number).join(''));
  }
  same(wins.length,2);
  console.log('档案顶点、边、面、共享边，外库邻格、解',corners.length,edges.size,cells.length,shared,pairs,wins);
}

{
  const room=R.r7, seams=room.portals.filter(p=>p.kind==='identification');
  same(seams.length,2);
  eq(C.period,2*C.halfPeriod);
  eq(room.quotient.period,C.period);
  for(const p of seams) {
    const other=seams.find(q=>q!==p);
    eq(abs(p.ds),C.period);
    for(const key of ['a','b','foot']) vecEq(boost(lift(p[key]),p.ds),lift(other[key]));
    for(const t of [-1,-.47,0,.65,1]) {
      const s=-p.ds/2, x=fermi(s,t);
      const a=S.fermi(s,t), y=boost(x,p.ds);
      vecEq(lift(a),x);
      for(const v of [-2.3,.1,1.7]) {
        const shifted=S.shiftPose(a,v,p.ds);
        vecEq(lift(shifted.p),y);
        vecEq(axis(y,shifted.yaw),boost(axis(x,v),p.ds));
        eq(S.readFermi(shifted.p).t,t);
        eq(S.readFermi(shifted.p).s,-s);
      }
    }
  }
  // 在通用覆盖空间取带的数个副本，原印到副本的距离应满足双曲平移公式。
  for(const w of room.walls) {
    const middle=at(lift(w.a),lift(w.b),.5);
    eq(abs(asinh(middle[2])),atanh(Math.tanh(C.stripHalfSide)/cosh(C.halfPeriod)));
  }
  const stamp=lift(room.objects.find(o=>o.id==='stamp').p);
  for(const wind of [-2,-1,0,1,2]) {
    const y=boost(stamp,wind*C.period);
    eq(cosh(dist(stamp,y)),1+(1+stamp[2]**2)*(cosh(wind*C.period)-1));
    vecEq(boost(y,-wind*C.period),stamp);
    // 由覆盖平面连续行走，取标准半开区间 [-L,L)，再读回整数副本编号。
    const phase=.03+wind*C.period;
    const sheet=Math.floor((phase+C.halfPeriod)/C.period);
    same(sheet,wind);
    vecEq(boost(fermi(phase,.19),-sheet*C.period),fermi(.03,.19));
  }
  const wins=[0,0,0];
  for(const stamp of range(3)) for(const mark of range(3)) for(const foil of range(3))
    for(const delta of [-2,-1,0,1,2]) for(const checked of [false,true]) {
      const p={stamp,copy:{mark,wind:delta-1},foil,base:-1,checked};
      const valid=checked&&stamp===mark&&stamp!==foil&&delta!==0;
      let n=0;
      for(const single of range(3)) {
        const z=I.slips({...p,single});
        same(z.ready,valid);
        same([...z.marks].sort(),[stamp,mark,foil].sort());
        same(z.ok,valid&&z.marks[single]===foil);
        if(z.ok) { wins[single]++; n++; }
      }
      same(n,+valid);
    }
  assert.ok(wins.every(n=>n>0));
  for(const copy of [null,{mark:1,wind:1},{mark:0,wind:0},{mark:0,wind:.3},{mark:0,wind:NaN}])
    for(const single of range(3)) assert.ok(!I.slips({stamp:0,copy,foil:1,single,base:0,checked:true}).ok);
  console.log('交接缝位置及切向平移通过，三个单夹位合格次数',wins);
}

{
  const totals={rooms:0,cells:0,walls:0,objects:0,doors:0,paths:0};
  let minObject=Infinity, minPair=Infinity, bound=Infinity, minGap=Infinity;
  const on=(p,a,b)=>seg(a,b,p)<1e-8;
  const near=(a,b)=>dist(a,b)<1e-8;
  for(const r of Object.values(R)) {
    totals.rooms++;
    totals.cells+=r.cells.length;
    totals.walls+=r.walls.length;
    totals.objects+=r.objects.length;
    const walls=r.walls.map(w=>[lift(w.a),lift(w.b)]);
    // 环缝两侧同时检查相邻副本，其余场景按各自的局部图测量。
    const offsets=r.quotient?[-C.period,0,C.period]:[0];
    const copies=offsets.flatMap(s=>walls.map(([a,b])=>[boost(a,s),boost(b,s)]));
    const clearance=x=>Math.min(...copies.map(([a,b])=>seg(a,b,x)));
    function route(a,b) {
      // 到闭集的距离是 1-Lipschitz。步长至多 .04，扣去半步给出整段净距下界。
      const length=dist(a,b), n=Math.max(1,Math.ceil(length/.04));
      for(let i=0;i<=n;i++) {
        const x=i===0?a:i===n?b:at(a,b,i/n);
        const lower=clearance(x)-length/(2*n);
        assert.ok(lower>C.bodyRadius,`${r.id} 路径净距 ${lower} 不足`);
        bound=Math.min(bound,lower);
      }
      totals.paths++;
    }
    function cell(id) {
      const c=r.cells.find(x=>x.id===id);
      assert.ok(c,'缺少单元 '+id);
      return c;
    }
    const ids=new Set(r.objects.map(o=>o.id));
    same(ids.size,r.objects.length);
    for(const w of r.walls) {
      const [a,b]=sides(cell(w.cell).outline.map(lift))[w.side];
      assert.ok(on(lift(w.a),a,b)&&on(lift(w.b),a,b));
      assert.ok(dist(lift(w.a),lift(w.b))>2*C.bodyRadius);
      assert.ok(w.height>C.eye && w.height<=r.ceiling);
    }
    for(const c of r.cells) {
      const poly=c.outline.map(lift);
      assert.ok(inside(poly,lift(c.center)));
      same(S.contains(c.outline,c.center),true);
      eq(S.angleDefect(c.outline),defect(poly));
      assert.ok(poly.every(p=>inside(poly,p)));
      for(const [i,[a,b]] of sides(poly).entries()) {
        // 各边须恰好由实墙、通道和识别缝铺满。渡门附在实墙上，不算洞口。
        const parts=walls.filter(([x,y])=>on(x,a,b)&&on(y,a,b));
        for(const p of r.portals) if(p.kind!=='transfer' &&
          (c.id===p.cell&&i===p.side||c.id===p.other&&i===p.otherSide))
          parts.push([lift(p.a),lift(p.b)]);
        let last=0;
        const spans=parts.map(pair=>pair.map(x=>dist(a,x)).sort((x,y)=>x-y));
        for(const [l,h] of spans.sort(([x],[y])=>x-y)) {
          eq(l,last);
          last=h;
        }
        eq(last,dist(a,b));
      }
    }
    for(const p of r.portals) {
      const c=cell(p.cell), x=lift(p.a), y=lift(p.b), foot=lift(p.foot);
      const [a,b]=sides(c.outline.map(lift))[p.side];
      assert.ok(on(x,a,b)&&on(y,a,b));
      vecEq(foot,at(x,y,.5));
      if(p.kind==='transfer') {
        totals.doors++;
        eq(dist(x,y),.22);
        const w=r.walls.find(w=>w.id===p.wall);
        same(w.cell,p.cell);
        same(w.side,p.side);
        assert.ok(on(x,lift(w.a),lift(w.b))&&on(y,lift(w.a),lift(w.b)));
        const o=r.objects.find(o=>o.id===p.id);
        same([o.kind,o.to,o.gate,o.cell],['door',p.to,p.gate,p.cell]);
        assert.ok(dist(foot,lift(o.p))<o.reach);
        const back=R[p.to].portals.filter(q=>q.kind==='transfer'&&q.to===r.id);
        same(back.length,1);
        if(p.returnId) same(back[0].id,p.returnId);
      } else {
        assert.ok(p.kind==='aisle'||p.kind==='identification');
        if(p.kind==='aisle') {
          eq(dist(x,y),.31);
          minGap=Math.min(minGap,dist(x,y)-2*C.bodyRadius);
          route(foot,lift(cell(p.other).center));
        }
        route(lift(c.center),foot);
      }
    }
    const start=lift(r.spawn.p);
    assert.ok(inside(r.cells[0].outline.map(lift),start));
    assert.ok(Number.isFinite(r.spawn.yaw));
    route(start,lift(r.cells[0].center));
    for(const [i,o] of r.objects.entries()) {
      const x=lift(o.p), c=cell(o.cell);
      assert.ok(inside(c.outline.map(lift),x));
      minObject=Math.min(minObject,clearance(x));
      route(lift(c.center),x);
      for(const other of r.objects.slice(i+1)) {
        const d=Math.min(...offsets.map(s=>dist(x,boost(lift(other.p),s))));
        assert.ok(d>Math.max(o.reach,other.reach),`${r.id} ${o.id} 与 ${other.id} 的中心相距 ${d}`);
        minPair=Math.min(minPair,d);
      }
    }
    for(const p of r.marks) {
      if(p.type==='circle') {
        const x=lift(p.center);
        assert.ok(r.cells.some(c=>inside(c.outline.map(lift),x)));
        assert.ok(clearance(x)>p.radius);
      } else {
        same(p.type,'geodesic');
        assert.ok(r.cells.some(c=>[p.a,p.b].every(x=>inside(c.outline.map(lift),lift(x)))));
      }
    }
  }
  const reached=new Set(['r0']);
  for(const id of reached) for(const p of R[id].portals) if(p.kind==='transfer') reached.add(p.to);
  same(reached.size,totals.rooms);
  console.log('静态布置',totals);
  console.log('最小物件离墙距、最小物件间距、路径离墙下界、档案通道剩余宽度',minObject,minPair,bound,minGap);
}
console.log('独立几何与静态空间审查通过。');
