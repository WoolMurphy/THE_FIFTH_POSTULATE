import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import w from '../index.mjs';
const {abs,cosh,sinh,acosh,cos,acos,PI,hypot}=Math;
const setup=id=>w.workshop.create(id);
const use=(s,v)=>{const result=s.use(v);assert.ok(result.ok,v+' '+result.text);return result;};
function repeat(s,v,count){for(let i=0;i<count;i++)use(s,v);}
const same=(a,b,tol=2e-10)=>assert.ok(abs(a-b)<tol,a+' / '+b);
const sq=p=>p.x*p.x+p.y*p.y;
const K=p=>({x:2*p.x/(1+sq(p)),y:2*p.y/(1+sq(p))});
function cosDist(p,q) {
  return 1+2*((p.x-q.x)**2+(p.y-q.y)**2)/((1-sq(p))*(1-sq(q)));
}
function angleAt(p,q,r) {
  const x=cosDist(p,q),y=cosDist(q,r);
  return acos((x*y-cosDist(p,r))/Math.sqrt((x*x-1)*(y*y-1)));
}
function lineDistance(p,a,b) {
  const u=b.x-a.x,v=b.y-a.y;
  return abs((p.x-a.x)*v-(p.y-a.y)*u)/hypot(u,v);
}
const length=(x,t)=>acosh(Math.max(1,cosh(.5)*cosh(t)*cosh(x)+sinh(.5)*sinh(t)));
const target=length(1,.65);

test('收卷样片 · 重载不重复注册，旧会话、战役与其他模块互不影响',()=>{
  const box={FP:{geometry:{source:'A'},renderer:{source:'B'},game:{source:'D'}}};
  const run=name=>runInNewContext(readFileSync(new URL('../src/'+name+'.js',import.meta.url),'utf8'),box);
  run('survey');run('workshop');run('workshop-extra');
  const old=box.FP.world.workshop,first=old.create('L01');first.use('lift+1');
  const ref=JSON.stringify(first.view());run('workshop-closing');
  const now=box.FP.world.workshop;run('workshop-closing');
  assert.equal(box.FP.world.workshop,now);
  assert.equal(JSON.stringify(first.view()),ref);
  assert.equal(now.list.length,9);assert.equal(old.list.length,7);
  assert.equal(box.FP.renderer.source,'B');assert.equal(box.FP.geometry.source,'A');assert.equal(box.FP.game.source,'D');
  const run1=w.create(),before=run1.serialize();
  for(const id of ['L17','L18']){
    const s=setup(id),fresh=setup(id).view();
    for(const x of fresh.verbs){
      s.use(x.verb);assert.deepEqual(setup(id).view(),fresh);
      const v=s.view();v.plot.ready=true;v.lines.length=0;v.verbs.splice(0);
      assert.ok(s.view().lines.length>0&&s.view().verbs.length>0);
      use(s,'reset');assert.deepEqual(s.view(),fresh);
    }
    for(const cmd of [undefined,null,'constructor','__proto__','roll+40','rail+123',{}]){
      assert.equal(s.use(cmd).code,'invalid');assert.deepEqual(s.view(),fresh);
    }
  }
  assert.equal(run1.serialize(),before);
});

test('L17 · 独立生成所有卷筒状态，逐一按两道纸缝和横轨齿位核对，含不经复位的反向路径',t=>{
  // 从实装初态广搜。卷钩同步移动，改穿只改一根，所有边均可逆。
  const moves=[['roll+1',1,1],['roll-1',-1,-1],['left-a',-40,0],['right-a',40,0],['left-b',0,-40],['right-b',0,40]];
  const reached=new Map([['7,7',[]]]);
  for(const [key,path] of reached) {
    const [x,y]=key.split(',').map(Number);
    for(const [v,a,b] of moves) {
      const u=x+a,z=y+b;
      if(abs(u)>64||abs(z)>64||reached.has([u,z].join()))continue;
      reached.set([u,z].join(),path.concat(v));
    }
  }
  let legal=0,samePath=0,accepted=0,checks=0;
  const sol=[];
  for(let x=-64;x<=64;x++)for(let y=-64;y<=64;y++){
    if((x-y)%40)continue;
    legal++;
    const path=reached.get([x,y].join());assert.ok(path);
    const s=setup('L17');
    for(const v of path)use(s,v);
    use(s,'push-5');
    for(let h=0;h<=24;h++) {
      if(h)use(s,'push+1');
      const a=length(x/20,h/20),b=length(y/20,h/20);
      const taut=abs(a-target)<=.015&&abs(b-target)<=.015;
      if(taut&&x===y)samePath++;
      const expected=taut&&x!==y;
      if(expected)sol.push([x,y,h]);
      for(const cut of [-1,0]) {
        const trial=s.use('check');
        assert.equal(trial.ok,expected);
        if(x===y)assert.equal(trial.code,'same');
        if(expected)accepted++;
        const v=s.view(),p=v.plot;
        assert.equal(v.done,expected);
        assert.equal(p.cut,cut);assert.equal(p.ready,expected);checks++;
        same(p.lengths[0],a);same(p.lengths[1],b);same(p.target,target);
        same(p.delta+2*p.copies[0],x/20);same(p.delta+2*p.copies[1],y/20);
        assert.ok(p.delta>=cut&&p.delta<cut+2);
        use(s,'cut');
      }
    }
    repeat(s,'push-1',19);
    for(const v of path.slice().reverse())use(s,({'roll+1':'roll-1','roll-1':'roll+1','left-a':'right-a','right-a':'left-a','left-b':'right-b','right-b':'left-b'})[v]);
    assert.deepEqual(s.view(),setup('L17').view());
  }
  assert.equal(reached.size,legal);
  assert.deepEqual(sol,[[-20,20,13],[20,-20,13]]);assert.equal(samePath,49);assert.equal(accepted,4);
  t.diagnostic(legal+' 种卷筒配对 × 25 横齿 × 2 纸缝 = '+checks+' 个验收状态');
});
test('L17 · 甲乙画线的两个提升像确是同一吊钩，沿线归一弧长均分，隔一幅与隔三幅不同',()=>{
  const s=setup('L17');use(s,'left-b');repeat(s,'roll+5',3);use(s,'push+5');
  for(let turn=0;turn<2;turn++) {
    const p=s.view().plot;
    assert.equal(p.different,true);assert.equal(abs(p.copies[0]-p.copies[1]),1+2*turn);
    for(const [i,path] of p.paths.entries()){
      assert.equal(path.length,65);
      for(const [j,q] of path.entries()) same(length(q.s,q.t),p.lengths[i]*j/64);
      const end=path.at(-1);same(end.s,p.tick[i]/20);same(end.t,p.u);
    }
    if(!turn){use(s,'right-a');use(s,'left-b');}
  }
  assert.equal(s.use('check').code,'turns');
  assert.equal(s.use('right-a').code,'stop');
  assert.equal(s.use('roll+5').code,'stop');
});
test('L18 · 112 档双向装配，从点位和余弦定律独立验三角及理想端点次序',t=>{
  const solutions=[],s=setup('L18');
  const counts={finite:0,limit:0,apart:0};
  for(const sign of [1,-1]){
    use(s,'reset');if(sign<0)use(s,'flip');
    repeat(s,'rail-10',3);
    assert.equal(s.use('rail-1').code,'stop');
    let prev=PI;
    for(let i=0;i<112;i++){
      if(i)use(s,'rail+1');
      const p=s.view().plot,{left,right,apex,mode,ideal}=p;
      counts[mode]++;assert.equal(p.sign,sign);
      same(acosh(cosDist(left,right)),p.c);
      for(const [k,ray] of p.rays.entries()) {
        same(sq(ideal[k]),1);
        const from=k?right:left;
        for(const q of ray)same(lineDistance(K(q),K(from),ideal[k]),0);
        same(ray.at(-1).x,ideal[k].x);same(ray.at(-1).y,ideal[k].y);
      }
      const diff=ideal[0].x-ideal[1].x;
      const classification=abs(diff)<1e-11?'limit':diff>0?'finite':'apart';
      assert.equal(mode,classification);
      if(classification!=='finite'){
        assert.equal(apex,null);assert.equal(p.angle,null);assert.equal(s.use('check').code,classification);
        continue;
      }
      assert.ok(sq(apex)<1&&apex.y*sign>0);
      same(lineDistance(K(apex),K(left),ideal[0]),0);
      same(lineDistance(K(apex),K(right),ideal[1]),0);
      same(angleAt(apex,left,right),PI/4);same(angleAt(left,right,apex),PI/3);
      const top=angleAt(left,apex,right);
      same(top,p.angle);assert.ok(top<prev);prev=top;
      const fits=abs(cos(top)-Math.sqrt(3)/2)<=.01;
      assert.equal(s.use('check').ok,fits);
      if(fits)solutions.push([sign,p.c]);
    }
    assert.equal(s.use('rail+1').code,'stop');
  }
  assert.deepEqual(counts,{finite:178,limit:2,apart:44});
  assert.deepEqual(solutions,[[1,1.31],[1,1.32],[-1,1.31],[-1,1.32]]);
  t.diagnostic(JSON.stringify(counts));
});
test('L18 · 旧影保留原角，穿过精确共端槽，适配镜像且不能将无穷远当作铆点',()=>{
  const s=setup('L18');use(s,'mark');use(s,'limit');
  const p=s.view().plot;
  same(p.c,Math.log((1+Math.sqrt(2))*Math.sqrt(3)));
  same(p.mark.c,.8);
  assert.equal(s.use('check').code,'limit');
  use(s,'rail+1');same(s.view().plot.c,1.44);
  use(s,'rail-1');assert.equal(s.view().plot.mode,'limit');
  use(s,'rail-1');same(s.view().plot.c,1.43);
  use(s,'rail-10');use(s,'rail-1');
  use(s,'check');use(s,'mark');assert.equal(s.view().done,true);
  use(s,'flip');assert.equal(s.view().done,false);
  use(s,'check');assert.equal(s.view().plot.mark.sign,1);
});
