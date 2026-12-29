// 公开会话驱动，不写私有状态。几何复核用独立洛伦兹标架，装置本身走庞加莱圆盘。
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import '../src/survey.js';
import '../src/workshop.js';
import '../src/workshop-extra.js';

const work=globalThis.FP.world.workshop;
const {PI,abs,min,max,sin,cos,acos,atan2,sinh,cosh,tanh,asinh,acosh,atanh,hypot,sqrt,log}=Math;
const close=(a,b,eps=1e-10)=>{
  if (!Number.isFinite(a+b) || abs(a-b)>eps) assert.fail(a+' ≠ '+b+' within '+eps);
};
const wrap=v=>atan2(sin(v),cos(v));
function act(s,verb) {
  const r=s.use(verb);
  if (!r.ok) assert.fail(verb+' → '+r.code+' '+r.text);
  return r;
}
function jog(s,key,amount,fast=false) {
  const prefix=key+(amount>=0?'+':'-');
  let n=abs(amount);
  if (fast) for (;n>=10;n-=10) act(s,prefix+'10');
  for (;n>0;n--) act(s,prefix+'1');
}
const O=[1,0,0];
const combine=(p,a,q,b)=>p.map((v,i)=>a*v+b*q[i]);
const dot=(p,q)=>-p[0]*q[0]+p[1]*q[1]+p[2]*q[2];
function lift({x,y}) {
  const r=x*x+y*y;
  assert.ok(r<1);
  return [(1+r)/(1-r),2*x/(1-r),2*y/(1-r)];
}
function checkPoint(disk,[t,x,y]) {
  close(disk.x,x/(1+t));
  close(disk.y,y/(1+t));
}
function distance(a,b) {
  const delta=combine(a,1,b,-1);
  return 2*asinh(sqrt(max(0,dot(delta,delta)))/2);
}
function segment(a,b,t) {
  const d=distance(a,b);
  return combine(a,sinh((1-t)*d)/sinh(d),b,sinh(t*d)/sinh(d));
}
function tangent(a,b) {
  const d=distance(a,b);
  return combine(a,-cosh(d)/sinh(d),b,1/sinh(d));
}
const angle=(p,q,r)=>acos(max(-1,min(1,dot(tangent(q,p),tangent(q,r)))));
const ship=(a,b,v)=>combine(v,1,combine(a,1,b,1),dot(v,b)/(1-dot(a,b)));
const diskYaw=([t,x,y],[a,b,c])=>atan2(c*(t+1)-a*y,b*(t+1)-a*x);
const polar=(r,a)=>[cosh(r),sinh(r)*cos(a),sinh(r)*sin(a)];

const assignments=[
  ['L01',s=>jog(s,'lift',45,true),'mark','lift+1'],
  ['L06',s=>{
    jog(s,'b',2);
    act(s,'run-a'); act(s,'reverse'); act(s,'run-b');
  },'run-rim','a+1'],
  ['L09',s=>{jog(s,'a',-7);jog(s,'b',5);},'free-a','a+1'],
  ['L11',s=>{jog(s,'a',13,true);jog(s,'b',30,true);},'zoom','a+1']
];

test('经典脚本组合不替换原三个试片，不中断旧会话，重复载入无副作用',()=>{
  const source=name=>readFileSync(new URL('../src/'+name+'.js',import.meta.url),'utf8');
  const extra=source('workshop-extra');
  assert.throws(()=>runInNewContext(extra,{}),/workshop\.js/);
  const sandbox={FP:{world:{marker:3},renderer:{a:1},geometry:{b:2},game:{c:3}}};
  runInNewContext(source('survey'),sandbox);
  runInNewContext(source('workshop'),sandbox);
  const w=sandbox.FP.world, base=w.workshop;
  const old=base.create('L08');
  act(old,'reverse');
  const before=JSON.stringify(old.view());
  runInNewContext(extra,sandbox);
  const combined=w.workshop;
  assert.equal(combined.list.length,7);
  assert.equal(base.list.length,3);
  assert.equal(w.marker,3);
  assert.deepEqual(Object.keys(w).sort(),['marker','survey','workshop']);
  assert.deepEqual([sandbox.FP.renderer.a,sandbox.FP.geometry.b,sandbox.FP.game.c],[1,2,3]);
  for (const [i,entry] of base.list.entries()) {
    assert.equal(entry,combined.list[i]);
    const x=combined.create(entry.id),y=base.create(entry.id);
    act(x,'swap'); act(y,'swap');
    assert.equal(JSON.stringify(x.view()),JSON.stringify(y.view()));
  }
  assert.equal(JSON.stringify(old.view()),before);
  runInNewContext(extra,sandbox);
  assert.equal(w.workshop,combined);
  for (const id of ['constructor','__proto__','L1',{},['L06'],undefined,null]) {
    assert.throws(()=>work.create(id),RangeError);
  }
});

test('四台菜单、快照、会话隔离、明确压片、保留观察与复位',()=>{
  for (const [id,solve,observe,change] of assignments) {
    const item=work.list.find(v=>v.id===id);
    assert.ok(Object.isFrozen(item.hints) && Object.isFrozen(item));
    assert.equal(item.hints.length,3);
    assert.ok(item.title && item.goal && item.observe);
    const a=work.create(id),b=work.create(id),first=a.view();
    assert.equal(first.id,id);
    assert.equal(a.use('check').ok,false);
    assert.deepEqual(JSON.parse(JSON.stringify(first)),first);
    const menu=first.verbs.map(v=>v.verb);
    assert.equal(new Set(menu).size,menu.length);
    assert.ok(menu.includes('reset') && menu.includes('check'));
    for (const {verb,label} of first.verbs) {
      const q=work.create(id).use(verb);
      assert.ok(label && q.text && q.code!=='invalid');
    }
    const bad=a.view();
    bad.hints.length=0; bad.verbs[0].verb='check'; bad.lines=[];
    if (id==='L01') bad.plot.brace[2].z=-8;
    if (id==='L06') {bad.plot.vertices[0].y=0;bad.plot.outer.path[0].x=8;}
    if (id==='L09') bad.plot.offsets[0]=10;
    if (id==='L11') bad.plot.bins[1]=8;
    assert.deepEqual(a.view(),first);
    solve(a);
    assert.equal(a.view().done,false);
    assert.equal(act(a,'check').code,'clear');
    assert.deepEqual(b.view(),first);
    act(a,observe);
    assert.equal(a.view().done,true);
    const accepted=a.view();
    for (const invalid of [false,{},[],['reset'],'__proto__','constructor','b+2','a+1.0','lift+999']) {
      assert.equal(a.use(invalid).code,'invalid');
    }
    assert.deepEqual(a.view(),accepted);
    act(a,change);
    assert.equal(a.view().done,false);
    act(a,'reset');
    assert.deepEqual(a.view(),first);
  }
  assert.match(work.create('L01').view().observe,/各自的长度不变/);
  assert.match(work.create('L06').view().observe,/上方.*逆时针.*甲到乙.*乙到甲.*原起点/);
});

test('L01 181 个铰臂位置，三条乘积测地线、镜像对称与两个极限平面',()=>{
  const s=work.create('L01'),passed=[],spans=[];
  assert.equal(s.use('lift-10').code,'stop');
  for (let i=0;i<=180;i++) {
    const p=s.view().plot, beta=PI*i/180;
    const a=polar(2,0), b=polar(1.4*cos(beta),PI/2), h=1.4*sin(beta);
    const d=acosh(cosh(2)*cosh(1.4*cos(beta))), span=hypot(d,h);
    close(p.a,2);close(p.b,1.4);close(p.beta,beta);close(p.height,h);
    close(p.horizontal,1.4*cos(beta)); close(p.span,span);
    close(p.target,2.630096037715972);
    close(p.gap,span-p.target);
    for (const line of [p.armA,p.armB,p.brace]) assert.equal(line.length,33);
    for (let j=0;j<=32;j++) {
      const t=j/32;
      checkPoint(p.armA[j],polar(2*t,0));
      checkPoint(p.armB[j],polar(1.4*t*cos(beta),PI/2));
      checkPoint(p.brace[j],segment(a,b,t));
      close(p.armA[j].z,0); close(p.armB[j].z,t*h); close(p.brace[j].z,t*h);
      close(hypot(distance(a,lift(p.brace[j])),p.brace[j].z),t*span);
    }
    const r=s.use('check');
    assert.equal(r.ok,abs(span-p.target)<=0.01);
    assert.equal(r.ok,p.inTolerance);
    if (r.ok) passed.push(i);
    spans.push(p.span);
    if (i<180) act(s,'lift+1');
  }
  assert.deepEqual(passed,[44,45,46,134,135,136]);
  for (let i=0;i<90;i++) {
    close(spans[i],spans[180-i]);
    assert.ok(spans[i]>spans[i+1]);
  }
  close(spans[0],acosh(cosh(2)*cosh(1.4)));
  close(spans[90],hypot(2,1.4));
  assert.equal(s.use('lift+1').code,'stop');
});

test('L01 留影与转到另一侧，保持测线真实高度，快捷端点可逆',()=>{
  const s=work.create('L01');
  jog(s,'lift',45,true);act(s,'mark');
  const first=s.view().plot;
  act(s,'upright');
  const top=s.view().plot;
  close(top.horizontal,0); close(top.height,1.4);
  assert.deepEqual(top.mark.brace,first.brace);
  top.mark.brace[1].x=999;
  jog(s,'lift',45,true);
  const other=s.view().plot;
  close(first.span,other.span);
  assert.deepEqual(other.mark.brace,first.brace);
  close(other.armB.at(-1).y,-first.armB.at(-1).y);
  assert.equal(act(s,'check').code,'clear');
  act(s,'flat'); assert.equal(s.view().plot.tick,180);
  act(s,'lift-1');act(s,'lift+10');assert.equal(s.view().plot.tick,180);
  act(s,'upright');act(s,'flat');assert.equal(s.view().plot.tick,0);
});

// 从单个圆心角与直角三角形恢复外接圆半径，独立于圆盘中引用的正镶嵌计算。
const octSide=2*acosh(cos(PI/8)/sin(PI/4));
const R=asinh(sinh(octSide/2)/sin(PI/8));
const oct=Array.from({length:8},(_,i)=>polar(R,PI/2+i*PI/4));
function polygonArea(points) {
  const n=points.length;
  if (n<=2) return 0;
  return (n-2)*PI-points.reduce((sum,p,i)=>sum+angle(points[(i+n-1)%n],p,points[(i+1)%n]),0);
}
function verifyTrack(track,start,count,dir,outer=false) {
  assert.equal(track.tested,true);
  assert.equal(track.dir,dir);
  const vertices=Array.from({length:count+(outer?0:1)},(_,j)=>oct[(start+j)%8]);
  const area=polygonArea(vertices), path=vertices.concat([vertices[0]]);
  if (dir<0) path.reverse();
  const expected=-dir*area;
  close(wrap(track.angle-expected),0);
  assert.equal(track.ok,outer || count===4);
  assert.equal(track.path.length,12*(path.length-1)+1);
  assert.equal(track.needles.length,track.path.length);
  let v=tangent(path[0],O),accumulated=0,index=0;
  checkPoint(track.path[0],path[0]);
  close(wrap(track.needles[0].yaw-diskYaw(path[0],v)),0);
  for (let i=1;i<path.length;i++) {
    const a=path[i-1], b=path[i];
    for (let j=1;j<=12;j++) {
      const p=segment(a,b,j/12),w=ship(a,p,v);
      const prev=track.needles[index++];
      const next=track.needles[index];
      checkPoint(track.path[index],p);
      checkPoint(next,p);
      close(wrap(next.yaw-diskYaw(p,w)),0,2e-9);
      accumulated+=wrap(next.yaw-prev.yaw);
    }
    v=ship(a,b,v);
  }
  close(accumulated,expected);
}
function reachablePairs() {
  const moves=['a+1','a-1','b+1','b-1'];
  const queue=[[]],paths=new Map();
  for (const path of queue) {
    const s=work.create('L06');
    for (const v of path) act(s,v);
    const {a,b}=s.view().plot;
    assert.notEqual(a,b);
    const key=8*a+b;
    if (paths.has(key)) continue;
    paths.set(key,path);
    for (const v of moves) queue.push(path.concat(v));
  }
  return paths;
}
test('L06 56 对有序端点均可达。两路各自选方向共 224 态，逐点复核平移',()=>{
  const paths=reachablePairs();
  assert.equal(paths.size,56);
  let accepted=0;
  for (const [key,commands] of paths) for (const dirA of [-1,1]) for (const dirB of [-1,1]) {
    const s=work.create('L06');
    for (const v of commands) act(s,v);
    if (dirA<0) act(s,'reverse');
    act(s,'run-a');
    assert.equal(s.use('check').code,'unrun');
    if (dirA!==dirB) act(s,'reverse');
    act(s,'run-b');
    const p=s.view().plot,n=(8+p.b-p.a)%8;
    assert.equal(8*p.a+p.b,key);
    assert.equal(p.last,'b');
    assert.equal(p.outer.tested,false);
    p.vertices.forEach((z,j)=>checkPoint(z,oct[j]));
    p.chord.forEach((z,j)=>checkPoint(z,segment(oct[p.a],oct[p.b],j/32)));
    verifyTrack(p.tracks[0],p.a,n,dirA);
    verifyTrack(p.tracks[1],p.b,8-n,dirB);
    const result=s.use('check');
    assert.equal(result.ok,n===4);
    if (result.ok) accepted++;
    else if (n===1 || n===7) assert.equal(result.code,'returned');
    else assert.equal(result.code,'partial');
  }
  assert.equal(accepted,32);
});
test('L06 外圈两向皆整转。移扣使两路失效，换向或跑另一条不能篡改先前记录',()=>{
  const s=work.create('L06');
  for (const dir of [1,-1]) {
    if (dir===-1) act(s,'reverse');
    act(s,'run-rim');
    const {outer}=s.view().plot;
    verifyTrack(outer,0,8,dir,true);
    close(outer.angle,0);
    assert.equal(s.use('check').code,'unrun');
  }
  act(s,'run-a');
  const first=s.view().plot;
  act(s,'reverse'); act(s,'run-b');
  assert.deepEqual(s.view().plot.tracks[0],first.tracks[0]);
  act(s,'b-1'); act(s,'b-1');
  const moved=s.view().plot;
  assert.equal(moved.b,7);
  assert.deepEqual(moved.outer,first.outer);
  for (const track of moved.tracks) {
    assert.equal(track.tested,false);
    assert.equal(track.angle,null);
    assert.deepEqual(track.needles,[]);
  }
  act(s,'b+1');
  assert.equal(s.view().plot.b,1);
  act(s,'run-b'); act(s,'run-a');
  assert.equal(s.use('check').code,'returned');
});

const atBridge=(i,j)=>{
  const s=work.create('L09');
  jog(s,'a',i-18);jog(s,'b',j-2);
  return s;
};
const gap=log(3);
const bridgeSpan=(a,b)=>acosh(cosh(gap)*cosh(a)*cosh(b)-sinh(a)*sinh(b));
function verifyBridge(p) {
  const [a,b]=p.offsets,feet=p.feet.map(lift), L=bridgeSpan(a,b);
  close(p.target,gap);
  close(p.length,L);
  close(distance(...feet),L);
  close(p.history.at(-1),L);
  close(p.tolerance,0.015);
  assert.equal(p.inTolerance,abs(a)<=0.015 && abs(b)<=0.015);
  for (const [side,points] of p.rails.entries()) {
    const rail=points.map(lift),foot=feet[side];
    assert.equal(rail.length,33);
    close(distance(rail[0],rail[32]),19/8);
    close(distance(rail[0],foot),p.offsets[side]+(side===0?11:7)/8);
    close(distance(foot,rail[32]),((side===0?8:12)/8)-p.offsets[side]);
    for (let i=0;i<=32;i++) checkPoint(points[i],segment(rail[0],rail[32],i/32));
    const measured=distance(foot,rail[32])<0.001
      ? PI-angle(rail[0],foot,feet[1-side])
      : angle(rail[32],foot,feet[1-side]);
    close(p.angles[side],measured,1e-8);
    assert.equal(p.ready[side],abs(p.offsets[side])<=0.015);
  }
  assert.equal(p.bridge.length,33);
  p.bridge.forEach((q,i)=>checkPoint(q,segment(feet[0],feet[1],i/32)));
}
test('L09 400 种手推起位均在真实轨道内。仅共同垂线能在手推格上落锁',()=>{
  const locks=[];
  for (let i=0;i<20;i++) for (let j=0;j<20;j++) {
    const s=atBridge(i,j);
    const p=s.view().plot;
    assert.deepEqual(p.offsets,[(i-11)/8,(j-7)/8]);
    verifyBridge(p);
    assert.ok(p.length>=gap-1e-10);
    if (s.use('check').ok) locks.push([i,j]);
  }
  assert.deepEqual(locks,[[11,7]]);
});

test('L09 左右任一先松，800 条恢复路线至多五轮换手，两轨端点不形成死局',()=>{
  let maxMoves=0;
  for (let i=0;i<20;i++) for (let j=0;j<20;j++) for (const first of [0,1]) {
    const s=atBridge(i,j);
    let before=s.view().plot;
    for (let round=0;round<10 && !before.inTolerance;round++) {
      const side=(first+round)%2;
      act(s,side===0?'free-a':'free-b');
      const p=s.view().plot;
      close(p.offsets[1-side],before.offsets[1-side]);
      close(tanh(p.offsets[side]),0.6*tanh(p.offsets[1-side]));
      close(p.angles[side],PI/2);
      close(p.length,bridgeSpan(...p.offsets));
      assert.ok(p.length<=before.length+1e-10);
      assert.ok(abs(p.offsets[side])<0.61);
      before=p;
      maxMoves=max(maxMoves,round+1);
    }
    assert.ok(before.inTolerance);
    assert.equal(act(s,'check').code,'clear');
    const fit=s.view().plot;
    close(fit.length,gap);
    for (const side of [0,1]) {
      close(fit.angles[side],PI/2);
      assert.ok(distance(lift(before.feet[side]),lift(fit.feet[side]))<=0.015+1e-10);
    }
  }
  assert.equal(maxMoves,10);
});

test('L09 长度近似吻合不能冒充锁住。撤销可恢复释放前与吸附前位置',()=>{
  const s=work.create('L09');
  act(s,'free-a');
  const first=s.view();
  assert.equal(act(s,'free-a').code,'held');
  assert.equal(s.use('check').code,'one-level');
  assert.deepEqual(s.view(),first);
  for (let i=1;i<8;i++) act(s,i%2?'free-b':'free-a');
  const almost=s.view().plot;
  assert.ok(almost.length-gap<0.0001);
  assert.equal(almost.inTolerance,false);
  assert.equal(s.use('check').ok,false);
  act(s,'free-a');
  const beforeLock=s.view().plot;
  assert.equal(beforeLock.inTolerance,true);
  act(s,'check');
  assert.deepEqual(s.view().plot.offsets,[0,0]);
  act(s,'undo');
  assert.deepEqual(s.view().plot,beforeLock);
  act(s,'undo');
  assert.deepEqual(s.view().plot,almost);
});
test('L09 同推走相同距离，遇止挡整对停，可撤销最近 32 步并无条件复位',()=>{
  const s=atBridge(18,9);
  act(s,'free-b');
  act(s,'free-a');
  let p=s.view().plot, partial=false;
  const gapHere=p.offsets[1]-p.offsets[0];
  for (let i=0;i<20;i++) {
    if (!s.use('sync+1').ok) break;
    const q=s.view().plot;
    close(q.offsets[1]-q.offsets[0],gapHere);
    if (q.offsets[0]-p.offsets[0]<0.12499) partial=true;
    p=q;
  }
  assert.ok(partial);
  assert.equal(s.use('sync+1').code,'stop');
  for (let i=0;i<20;i++) {act(s,'a-1');act(s,'a+1');}
  assert.equal(s.view().plot.history.length,12);
  for (let i=0;i<32;i++) act(s,'undo');
  assert.equal(s.use('undo').code,'stop');
  act(s,'reset');
  assert.deepEqual(s.view(),work.create('L09').view());
  for (const [i,j] of [[0,0],[0,19],[19,0],[19,19]]) {
    const at=atBridge(i,j);
    assert.equal(at.use(i===0?'a-1':'a+1').code,'stop');
    assert.equal(at.use(j===0?'b-1':'b+1').code,'stop');
    act(at,'free-a');act(at,'free-b');
    verifyBridge(at.view().plot);
  }
});

// 以 y 高度之比反推行程。上半平面条带的有限截面积为 2/y0-2/y1。
function verifyAsh(p,i,j,cap) {
  const u=4**(i/128),v=4**(j/128);
  const expected=[2-2/u,2/u-2/v,2/v];
  close(p.levels[0],u); close(p.levels[1],v);
  close(p.filters[0],log(u)); close(p.filters[1],log(v));
  close(p.cap,cap);close(p.tail,2/cap);
  close(p.target,2/3);close(p.tolerance,0.015);
  for (let k=0;k<3;k++) {
    close(p.bins[k],expected[k]);
    close(p.errors[k],expected[k]-2/3);
    close(p.visible[k],expected[k]-(k===2?2/cap:0));
  }
  close(p.bins.reduce((a,b)=>a+b),2);
  close(p.visible.reduce((a,b)=>a+b)+p.tail,2);
  assert.deepEqual(p.filterTicks,[i,j]);
  assert.equal(p.inTolerance,expected.every(v=>abs(v-2/3)<=0.015));
  return p.inTolerance;
}
function verifyProfile(p) {
  let area=0;
  close(p.profile[0].x,0);
  close(p.profile.at(-1).x,log(p.cap));
  close(p.profile.at(-1).y,2/p.cap);
  for (const x of p.filters) assert.ok(p.profile.some(v=>abs(v.x-x)<1e-12));
  for (let i=1;i<p.profile.length;i++) {
    const a=p.profile[i-1],b=p.profile[i];
    assert.ok(b.x>a.x && b.y<a.y);
    close(log(2/b.y),b.x);
    area+=(b.x-a.x)*(a.y+b.y)/2;
  }
  // 凸指数函数的割线稍高。图形积分仅核对显示误差，实际重量取解析值。
  assert.ok(area>=2-p.tail && area-(2-p.tail)<0.0002);
}
test('L11 全部 8,385 组滤片和三个视窗。总量与处处可恢复的操作提示',()=>{
  const s=work.create('L11'), winners=[], next=new Map(), base=129;
  while (s.use('a-10').ok) { /* 移到前端 */ }
  for (let i=0;i<=128;i++) {
    if (i>0) act(s,'a+1');
    while (s.use('b-10').ok) { /* 后片贴前片 */ }
    for (let j=i;j<=128;j++) {
      if (j>i) act(s,'b+1');
      const k=base*i+j;
      let result;
      for (const cap of [6,12,24]) {
        const p=s.view().plot;
        const pass=verifyAsh(p,i,j,cap);
        if (i===j || j===128 || pass) verifyProfile(p);
        result=s.use('check');
        assert.equal(result.ok,pass);
        act(s,'zoom');
      }
      if (result.ok) {
        winners.push([i,j]);
        next.set(k,null);
        continue;
      }
      // 按现有中文反馈指定的单步走向建图。每条建议必须可执行且通向一次成功。
      const part=result.text.match(/前片|后片/g), aim=result.text.match(/近处|远处/g);
      assert.ok(part?.length===1 && aim?.length===1,result.text);
      const key=part[0]==='前片'?'a':'b', sign=aim[0]==='远处'?1:-1;
      act(s,key+(sign===1?'+1':'-1'));
      next.set(k,k+(key==='a'?base:1)*sign);
      act(s,key+(sign===1?'-1':'+1'));
    }
  }
  assert.equal(next.size,8385);
  assert.deepEqual(winners,[[37,100],[37,101],[37,102],[38,101],[38,102],[38,103]]);
  const costs=new Map();
  function count(id) {
    if (costs.has(id)) return costs.get(id);
    assert.ok(next.has(id));
    costs.set(id,Infinity);
    const destination=next.get(id);
    const length=destination===null?0:1+count(destination);
    costs.set(id,length);
    return length;
  }
  const longest=max(...Array.from(next.keys(),count));
  assert.equal(longest,137);
});

test('L11 两道滤片同位、两端贴死、快移越界与切窗后的继续校验',()=>{
  const s=work.create('L11');
  jog(s,'a',-24,true);jog(s,'b',-72,true);
  assert.equal(s.use('a+10').code,'stop');
  assert.match(s.use('check').text,/后片.*远处/);
  jog(s,'b',128,true);jog(s,'a',128,true);
  assert.equal(s.use('b-10').code,'stop');
  assert.match(s.use('check').text,/前片.*近处/);
  jog(s,'a',-91,true);jog(s,'b',-27,true);
  assert.equal(act(s,'check').code,'clear');
  const fixed=s.view().plot;
  const tails=[];
  for (let i=0;i<3;i++) {
    act(s,'zoom');
    const {done,plot}=s.view();
    assert.ok(done);
    assert.deepEqual(plot.bins,fixed.bins);
    assert.deepEqual(plot.filters,fixed.filters);
    tails.push(plot.tail);
    verifyProfile(plot);
  }
  assert.deepEqual(tails,[1/6,1/12,1/3]);
  assert.deepEqual(s.view().plot,fixed);
});
