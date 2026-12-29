// 样片作为经典脚本只需 survey.js。这里另从公开入口检查与剧情会话的隔离。
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import test from 'node:test';
import world from '../index.mjs';
import '../src/workshop.js';

const work = world.workshop;
const {abs, log, sinh, cosh, asinh, acosh, atanh, hypot, sqrt, atan2} = Math;
const close = (a,b,eps=2e-11) => {
  assert.ok(Number.isFinite(a) && Number.isFinite(b) && abs(a-b) < eps, a + ' ≠ ' + b);
};
function use(s, verb) {
  const result = s.use(verb);
  assert.equal(result.ok,true,verb + ' → ' + result.text);
  return result;
}
function jog(s, name, delta) {
  const step = name + (delta < 0 ? '-' : '+');
  for (let i = 0; i < Math.floor(abs(delta)/10); i++) use(s,step+'10');
  for (let i = 0; i < abs(delta)%10; i++) use(s,step+'1');
}
function rewind(s, name) {
  for (let i=0; i<30; i++) {
    const result = s.use(name+'-10');
    if (!result.ok) { assert.equal(result.code,'stop'); return; }
  }
  assert.fail('机械行程没有下限');
}
function matchJSON(snapshot) {
  assert.deepEqual(JSON.parse(JSON.stringify(snapshot)),snapshot);
}
const trials = [
  ['L08',s=>{use(s,'swap'); jog(s,'x',31); jog(s,'y',-18);},'x+1'],
  ['L14',s=>{use(s,'swap'); jog(s,'w',-64);},'w+1'],
  ['L16',s=>{use(s,'swap'); jog(s,'u',64);},'u+1']
];

test('独立沙盒只加 survey 与 workshop；模块入口不影响其他 FP 模块', () => {
  const source = name => readFileSync(new URL('../src/'+name+'.js',import.meta.url),'utf8');
  const script = source('workshop');
  assert.throws(()=>runInNewContext(script,{}),/survey\.js/);
  const fp = {world:{marker:42},geometry:{kept:1},renderer:{kept:2},game:{kept:3}};
  const sandbox = {FP:fp};
  runInNewContext(source('survey'),sandbox);
  runInNewContext(script,sandbox);
  assert.deepEqual(Object.keys(fp.world).sort(),['marker','survey','workshop']);
  assert.equal(fp.world.marker,42);
  assert.deepEqual([fp.geometry.kept,fp.renderer.kept,fp.game.kept],[1,2,3]);
  assert.equal(sandbox.FP,fp);
  for (const [id,solve] of trials) {
    const trial = fp.world.workshop.create(id);
    solve(trial);
    assert.equal(use(trial,'check').code,'clear');
  }
  assert.deepEqual(Array.from(fp.world.workshop.list,v=>v.id),['L08','L14','L16']);
  assert.deepEqual(work.list.map(v=>v.id),['L08','L14','L16','L01','L06','L09','L11','L17','L18']);
  assert.ok(Object.isFrozen(work.list) && Object.isFrozen(work.list[0].hints));
  for (const id of ['L8','__proto__','toString',null,{},undefined,NaN]) {
    assert.throws(()=>work.create(id),RangeError);
  }
});

test('只有压片才能验收；调整、复位、无效命令与跨会话隔离', () => {
  const campaign = world.create(), before = campaign.serialize();
  for (const [id,solve,adjust] of trials) {
    const a=work.create(id), b=work.create(id), first=a.view();
    matchJSON(first);
    assert.equal(first.id,id);
    assert.equal(first.done,false);
    assert.equal(first.hints.length,3);
    assert.ok(first.hints.every(v=>typeof v==='string' && v.length>0));
    const menu = first.verbs.map(v=>v.verb);
    assert.equal(new Set(menu).size,menu.length);
    assert.ok(['swap','reset','check'].every(v=>menu.includes(v)));
    for (const v of first.verbs) {
      assert.ok(v.label && v.verb);
      const response = work.create(id).use(v.verb);
      assert.ok(response.text && response.code && response.code !== 'invalid');
    }
    const tamper = a.view();
    tamper.plot.extra=1;
    tamper.hints.pop();
    tamper.verbs[0].verb='check';
    if (id==='L08') tamper.plot.actual.hole.x=5;
    if (id==='L14') tamper.plot.actual.profile[0].x=5;
    if (id==='L16') tamper.plot.streams[0].odd=5;
    assert.deepEqual(a.view(),first);
    assert.equal(a.use('check').ok,false);
    solve(a);
    assert.equal(a.view().done,false);
    assert.equal(use(a,'check').code,'clear');
    const finished = a.view();
    assert.equal(finished.done,true);
    assert.equal(use(a,'check').code,'clear');
    for (const bad of ['toString','__proto__','',null,0,{},['check'],'x+1.5']) {
      assert.equal(a.use(bad).code,'invalid');
    }
    assert.deepEqual(a.view(),finished);
    assert.deepEqual(b.view(),first);
    use(a,adjust);
    assert.equal(a.view().done,false);
    use(a,'reset');
    assert.deepEqual(a.view(),first);
  }
  assert.equal(campaign.serialize(),before);
});

test('齿号单调无死挡。快移跨过边界时停在最后一格，反向可恢复', () => {
  for (const [id,key,lo,hi] of [
    ['L08','x',0,140],['L08','y',0,140],['L14','w',15,165],['L16','u',-96,96]
  ]) {
    const s = work.create(id);
    rewind(s,key);
    const atMin = s.view();
    assert.equal(s.use(key+'-1').code,'stop');
    assert.deepEqual(s.view(),atMin);
    let last = -Infinity;
    for (let i=lo; i<=hi; i++) {
      const plot = s.view().plot;
      assert.equal(plot[key+'Tick'],i);
      assert.ok(plot[key]>last);
      if (id==='L16') close(plot[key],i/80);
      else close(plot[key],i/100,0.005);
      last=plot[key];
      if (i<hi) use(s,key+'+1');
    }
    assert.equal(s.use(key+'+10').code,'stop');
    use(s,key+'-1');
    use(s,key+'+10');
    assert.equal(s.view().plot[key+'Tick'],hi);
    rewind(s,key);
    assert.deepEqual(s.view(),atMin);
  }
});

// 独立的未来双曲面标架。产品逻辑使用复圆盘平移，本文件不用其实现。
const O=[1,0,0], P=[cosh(0.6),0,sinh(0.6)];
const mix = (p,a,q,b) => p.map((x,i)=>a*x+b*q[i]);
const dot = (a,b) => -a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const left = ([t,x,y],[a,b,c]) => [y*b-x*c,y*a-t*c,t*b-x*a];
const tangent = (p,q) => mix(p,-cosh(0.6)/sinh(0.6),q,1/sinh(0.6));
function dist(p,q) {
  const v=mix(p,1,q,-1);
  const n=dot(v,v);
  if (n < -1e-10) throw new Error('双曲面差向量类时');
  return 2*asinh(sqrt(Math.max(0,n))/2);
}
function boost([t,x,y],axis,d) {
  const c=cosh(d), s=sinh(d);
  return axis==='X' ? [c*t+s*x,s*t+c*x,y] : [c*t+s*y,x,s*t+c*y];
}
function runPoint(p,order,x,y,reverse=false,progress=2) {
  const sequence = reverse ? (order==='XY'?'YX':'XY') : order;
  const length = axis => (axis==='X'?x:y) * (reverse?-1:1);
  const middle = boost(p,sequence[0],length(sequence[0])*Math.min(progress,1));
  return progress<=1 ? middle : boost(middle,sequence[1],length(sequence[1])*(progress-1));
}
const toOld = p => runPoint(p,'XY',log(2),log(3));
const oldO=toOld(O), oldP=toOld(P);
function sameDisk(actual,[t,x,y]) {
  assert.ok(actual.x**2+actual.y**2<1);
  close(actual.x,x/(1+t));
  close(actual.y,y/(1+t));
}
function verifyPlate(plate, project) {
  sameDisk(plate.hole,project(O));
  sameDisk(plate.tip,project(P));
  assert.equal(plate.shaft.length,17);
  for (let j=0;j<=16;j++) {
    const d=0.6*j/16;
    sameDisk(plate.shaft[j],project([cosh(d),0,sinh(d)]));
  }
}
function verifyPull(plot) {
  const {x,y,mode,order}=plot, reverse=mode==='reverse';
  const from = reverse ? toOld : p=>p, ref = reverse ? p=>p : toOld;
  const project = (p,t=2) => runPoint(from(p),order,x,y,reverse,t);
  verifyPlate(plot.origin,p=>p);
  verifyPlate(plot.target,toOld);
  verifyPlate(plot.ref,ref);
  verifyPlate(plot.actual,project);
  verifyPlate(plot.via,p=>project(p,1));
  assert.equal(plot.trace.length,41);
  plot.trace.forEach((pt,i)=>sameDisk(pt,project(O,i/20)));
  const a=project(O), b=ref(O), u=tangent(a,project(P)), v=tangent(b,ref(P));
  close(plot.holeError,dist(a,b));
  close(plot.tipError,dist(project(P),ref(P)));
  close(hypot(plot.dx,plot.dy),plot.holeError);
  const carried=mix(u,1,mix(a,1,b,1),dot(u,b)/(1-dot(a,b)));
  close(plot.angleError,atan2(dot(carried,left(b,v)),dot(carried,v)));
  const first = reverse ? order[1] : order[0];
  close(plot.crossTrack,asinh(project(O,1)[first==='X'?1:2]));
}
test('L08 实际牵引轨迹、折点、箭羽、倒车及同孔错向反例', () => {
  const s=work.create('L08');
  const trap=s.view().plot;
  close(trap.holeError,0);
  close(trap.tipError,0.338273291,1e-9);
  close(trap.angleError,-0.540419500,1e-9);
  assert.equal(s.use('check').code,'hole-only');
  for (const [x,y] of [[38,128],[69,110],[0,0],[140,0],[0,140],[140,140],[17,104]]) {
    use(s,'reset');
    jog(s,'x',x-38); jog(s,'y',y-128);
    for (const order of ['YX','XY']) {
      const forward=s.view().plot;
      assert.equal(forward.order,order);
      verifyPull(forward);
      const outcome=s.use('check');
      use(s,'reverse');
      const back=s.view().plot;
      assert.equal(back.mode,'reverse');
      verifyPull(back);
      close(forward.holeError,back.holeError);
      close(forward.tipError,back.tipError);
      assert.equal(s.view().done,outcome.ok);
      assert.equal(s.use('check').code,outcome.code);
      if (x===69 && y===110 && order==='XY') {
        close(back.crossTrack,0); close(back.tipError,0);
        assert.equal(outcome.ok,true);
      }
      use(s,'reverse');
      use(s,'swap');
    }
  }
});

test('L08 盲测回归。近解不能误导换序，折点对中后只调另一杆', () => {
  const press=(x,y)=>{
    const s=work.create('L08');
    use(s,'swap'); use(s,'reverse');
    jog(s,'x',x-38); jog(s,'y',y-128);
    return s;
  };
  const closeFit=press(68,111);
  close(closeFit.view().plot.holeError,0.019336117,1e-9);
  close(closeFit.view().plot.tipError,0.025308003,1e-9);
  const advice=closeFit.use('check');
  assert.equal(advice.code,'hole-only');
  assert.doesNotMatch(advice.text,/先后|次序|交换/);
  assert.match(advice.text,/北杆 −1/);
  use(closeFit,'y-1');
  assert.equal(use(closeFit,'check').code,'clear');
  const aligned=press(72,110);
  close(aligned.view().plot.crossTrack,0);
  assert.match(aligned.use('check').text,/折点已对中.*东杆 −1/);
  use(aligned,'x-1');
  assert.equal(use(aligned,'check').code,'clear');
  assert.match(press(90,110).use('check').text,/折点已对中.*东杆缩短/);
  assert.match(press(42,110).use('check').text,/折点已对中.*东杆加长/);
  assert.match(press(42,118).use('check').text,/北杆缩短/);
  assert.match(press(42,106).use('check').text,/北杆加长/);
  assert.match(work.create('L08').use('check').text,/交换.*次序/);
});

test('L08 39,762 种装配，正反两向验收均与独立标架算法一致', () => {
  const s=work.create('L08');
  const otherY=asinh(oldO[2]), otherX=asinh(oldO[1]/cosh(otherY));
  const solutions=[], onlyHole=[];
  for (const order of ['YX','XY']) {
    rewind(s,'x'); rewind(s,'y');
    for (let ix=0;ix<=140;ix++) {
      const x=ix===38?otherX:ix===69?log(2):ix/100;
      const stepY=ix%2===0?'y+1':'y-1';
      for (let i=0;i<=140;i++) {
        const iy=ix%2===0?i:140-i;
        const y=iy===128?otherY:iy===110?log(3):iy/100;
        const hole=dist(runPoint(O,order,x,y),oldO);
        const tip=dist(runPoint(P,order,x,y),oldP);
        const expected=hole>0.02?'miss':tip>0.02?'hole-only':'clear';
        for (let direction=0;direction<2;direction++) {
          const result=s.use('check');
          assert.equal(result.code,expected);
          if (result.text.includes('只差一齿')) {
            const hint=result.text.match(/试 (东|北)杆 ([+−])1/);
            assert.ok(hint);
            const key=hint[1]==='东'?'x':'y';
            use(s,key+(hint[2]==='+'?'+1':'-1'));
            assert.equal(use(s,'check').code,'clear');
            use(s,key+(hint[2]==='+'?'-1':'+1'));
          }
          if (order==='XY') assert.doesNotMatch(result.text,/先后|交换|次序/);
          use(s,'reverse');
        }
        if (expected==='clear') solutions.push([order,ix,iy]);
        if (expected==='hole-only') onlyHole.push([order,ix,iy]);
        if (i<140) use(s,stepY);
      }
      if (ix<140) use(s,'x+1');
    }
    use(s,'swap');
  }
  assert.equal(solutions.length,9);
  assert.ok(solutions.every(([order])=>order==='XY'));
  assert.equal(onlyHole.length,8);
  assert.equal(onlyHole.filter(([order])=>order==='YX').length,7);
});

// 分段度量的传递矩阵。按走过的行程先后作用，取初态 (1,0)。
function transfer(first,w,x) {
  const pieces=first ? [[true,w],[false,1.8-w]] : [[false,1.8-w],[true,w]];
  let h=1, rate=0;
  for (const [curved,length] of pieces) {
    const d=Math.min(x,length);
    if (curved) [h,rate]=[h*cosh(d)+rate*sinh(d),h*sinh(d)+rate*cosh(d)];
    else h+=rate*d;
    x-=d;
    if (x<=0) break;
  }
  return [h,rate];
}
test('L14 旧样只露末端，宽度或展宽率只中其一都不能压印', () => {
  const s=work.create('L14'), start=s.view().plot;
  assert.equal(start.curvedFirst,false);
  assert.deepEqual(start.target.profile,[]);
  close(start.widthError,0);
  assert.ok(start.slopeError>1);
  assert.equal(s.use('check').code,'width-only');
  jog(s,'w',-64);
  const slopeOnly=s.view().plot;
  close(slopeOnly.slopeError,0);
  assert.ok(slopeOnly.widthError< -0.8);
  assert.equal(s.use('check').code,'slope-only');
  use(s,'swap');
  close(s.view().plot.widthError,0);
  close(s.view().plot.slopeError,0);
  assert.equal(use(s,'check').code,'clear');
});

test('L14 302 种装配。全部截面及界面、出口两针与矩阵传播一致', () => {
  const s=work.create('L14'), answers=[];
  for (const first of [false,true]) {
    rewind(s,'w');
    for (let i=15;i<=165;i++) {
      const p=s.view().plot;
      assert.equal(p.curvedFirst,first);
      close(p.total,1.8);
      const w=i===144?acosh(Math.exp(0.8)):i/100;
      close(p.w,w);
      close(p.boundary,first?w:1.8-w);
      assert.equal(p.actual.profile.length,49);
      close(p.actual.profile[0].x,0);
      close(p.actual.profile[24].x,p.boundary);
      close(p.actual.profile[48].x,1.8);
      let lastX=-1;
      for (const {x,y} of p.actual.profile) {
        assert.ok(x>lastX && y>=1 && y<p.maxH);
        lastX=x;
        close(y,transfer(first,w,x)[0]);
      }
      const [h,rate]=transfer(first,w,1.8);
      close(p.actual.h,h);
      close(p.actual.slope,rate);
      close(p.target.h,Math.exp(0.8));
      close(p.target.slope,sinh(0.8));
      const width=abs(h-Math.exp(0.8))<=0.02, slope=abs(rate-sinh(0.8))<=0.02;
      const res=s.use('check');
      assert.equal(res.code,width ? (slope?'clear':'width-only') : (slope?'slope-only':'miss'));
      if (res.ok) answers.push([first,i]);
      if (i<165) use(s,'w+1');
    }
    use(s,'swap');
  }
  assert.deepEqual(answers,[[true,79],[true,80],[true,81]]);
});

// 绕行距离直接从 Fermi 坐标的两个副本求取，避免复用产品的半角表达式。
const track = (s,u) => [cosh(s)*cosh(u),sinh(s)*cosh(u),sinh(u)];
const loopLength = (L,u,n) => dist(track(0,u),track(n*L,n%2===0?u:-u));
test('L16 两种卷筒与全部 386 个孔位，等齿距、奇偶首程及两侧交点', () => {
  const s=work.create('L16'), accepted=[];
  for (const short of [false,true]) {
    rewind(s,'u');
    const L=log(short?2:3);
    const streams=s.view().plot.streams;
    assert.equal(streams.length,193);
    for (let i=-96;i<=96;i++) {
      const snapshot=s.view(), p=snapshot.plot;
      const u=i/80;
      assert.equal(p.short,short);
      close(p.L,L); close(p.u,u);
      assert.equal(p.range,1.2);
      assert.equal(p.tickLength,0.0125);
      assert.equal(p.tickLimit,96);
      assert.deepEqual(p.ticks,[0,0.5,1,1.5,2,2.5,3,3.5,4]);
      assert.ok(p.odd>0 && p.even>0 && p.odd<p.maxDistance && p.even<p.maxDistance);
      const a=loopLength(L,u,1), b=loopLength(L,u,-2);
      close(p.odd,a); close(p.even,b); close(p.difference,a-b);
      assert.ok(loopLength(L,u,-3)>a && loopLength(L,u,4)>b);
      if (short && abs(i)===63) assert.ok(a<b);
      if (short && abs(i)===64) assert.ok(a>b);
      assert.ok(abs(a-b)>0.004);
      if (!short) assert.ok(a<b-0.4);
      const row=streams[i+96], mirror=streams[96-i];
      close(row.u,u); close(mirror.u,-u);
      close(row.odd,a); close(row.even,b);
      close(mirror.odd,row.odd); close(mirror.even,row.even);
      if (i>-96) close(row.u-streams[i+95].u,1/80);
      assert.equal(snapshot.done,false);
      assert.equal(p.inTolerance,abs(a-b)<=0.015);
      const timing=snapshot.lines.at(-1);
      assert.equal(timing.includes('已在容差内'),p.inTolerance);
      assert.ok(timing.includes(a<b?'反面先到':'正面先到'));
      assert.ok(timing.includes(abs(a-b).toFixed(4)));
      const response=s.use('check');
      const expected=abs(a-b)<=0.015?'clear':a<b?'odd-first':'even-first';
      assert.equal(response.code,expected);
      if (response.ok) accepted.push([short,i]);
      if (i%10===0) assert.equal(response.ok,false);
      if (i<96) use(s,'u+1');
    }
    use(s,'swap');
    close(s.view().plot.u,1.2);
  }
  const ideal=atanh(sqrt(7)/4);
  assert.ok(63/80<ideal && ideal<64/80);
  assert.deepEqual(accepted,[-64,-63,63,64].map(i=>[true,i]));
});

test('只用仪表读数调准三份样片，不向会话注入答案', () => {
  // 理想调节器只观察偏差符号与零槽。假定玩家已理解倒车、换层和换筒。
  function align(s,axis,read,band) {
    for (let n=0;n<250;n++) {
      const err=read(s.view().plot);
      if (abs(err)<band) return;
      use(s,axis+(err<0?'+1':'-1'));
    }
    assert.fail('逐齿调节不能触到目标');
  }
  const press=work.create('L08');
  use(press,'swap'); use(press,'reverse');
  align(press,'y',p=>-p.crossTrack,0.001);
  align(press,'x',p=>-p.dx,0.001);
  assert.equal(use(press,'check').code,'clear');
  const layer=work.create('L14');
  align(layer,'w',p=>p.slopeError,0.005);
  assert.equal(layer.use('check').code,'slope-only');
  use(layer,'swap');
  assert.equal(use(layer,'check').code,'clear');
  for (const sign of [-1,1]) {
    const roll=work.create('L16');
    jog(roll,'u',96*sign);
    assert.equal(roll.use('check').code,'odd-first');
    use(roll,'swap');
    assert.equal(roll.use('check').code,'even-first');
    align(roll,'u',p=>sign*p.difference,0.01);
    assert.equal(use(roll,'check').code,'clear');
  }
});
