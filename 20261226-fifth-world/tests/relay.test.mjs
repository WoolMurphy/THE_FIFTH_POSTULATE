// 独立验证 L15。只读坐标，未调用生产环境的正多边形、度量或反射函数。
import test from 'node:test';
import assert from 'node:assert/strict';
import w from '../index.mjs';
import {operate,to,travel,main,secret} from './routes.mjs';
const room=w.rooms.relay,{cells,annex:{links}}=room;
const check=(v,target,e=2e-10)=>assert.ok(Math.abs(v-target)<e,v+' ≠ '+target);
const norm=q=>1-q.x*q.x-q.y*q.y;
const span=(a,b)=>2*Math.asinh(Math.hypot(a.x-b.x,a.y-b.y)/Math.sqrt(norm(a)*norm(b)));
function angle(a,b,c) {
  const x=span(a,b),y=span(b,c),z=span(a,c);
  return Math.acos((Math.cosh(x)*Math.cosh(y)-Math.cosh(z))/(Math.sinh(x)*Math.sinh(y)));
}
const center=id=>cells.find(t=>t.id===id).center;
const linked=(a,b)=>links.some(pair=>pair.includes(a)&&pair.includes(b));

test('13 个正四边形的内角为 72°。五室共一个角，实门数量、距离、墙程和地面带全相符',()=>{
  const r=Math.acosh(Math.cos(Math.PI/5)/Math.sin(Math.PI/4));
  const side=2*Math.acosh(Math.cos(Math.PI/4)/Math.sin(Math.PI/5));
  const circum=Math.acosh(1/Math.tan(Math.PI/5));
  assert.equal(cells.length,13);
  assert.equal(links.length,16);
  const vertices=[],edges=new Map();
  function vertex(p) {
    const i=vertices.findIndex(v=>span(v.p,p)<1e-8);
    if(i!==-1){vertices[i].count++;return i;}
    return vertices.push({p,count:1})-1;
  }
  for(const t of cells) {
    const a=t.outline,ids=a.map(vertex);
    assert.equal(a.length,4);
    for(let i=0;i<4;i++) {
      const j=(i+1)%4;
      check(span(a[i],a[j]),side);
      check(span(t.center,a[i]),circum);
      check(angle(a[(i+3)%4],a[i],a[j]),2*Math.PI/5);
      const k=[ids[i],ids[j]].sort().join('/');
      if(!edges.has(k)) edges.set(k,[]);
      edges.get(k).push(t.id);
    }
  }
  assert.equal(vertices.filter(v=>v.count===5).length,4);
  assert.equal(vertices.length-edges.size+cells.length,1);
  assert.equal([...edges.values()].filter(edge=>edge.length===2).length,16);
  const aisles=room.portals.filter(p=>p.kind==='aisle');
  assert.equal(aisles.length,16);
  for(const [i,[a,b]] of links.entries()) {
    const gate=aisles.find(t=>[t.cell,t.other].includes(a)&&[t.cell,t.other].includes(b));
    check(span(center(a),gate.foot),r);check(span(center(b),gate.foot),r);check(span(gate.a,gate.b),.31);
    const marks=room.marks.filter(t=>t.style==='belt'&&t.link===i);
    assert.equal(marks.length,2);
    check(marks.reduce((total,t)=>total+span(t.a,t.b),0),2*r);
  }
  for(const a of cells) for(const b of cells) if(a!==b) {
    const d=span(a.center,b.center);
    assert.equal(Math.abs(d-2*r)<1e-8,linked(a.id,b.id));
    assert.equal(b.neighbors.includes(a.id),linked(a.id,b.id));
    assert.ok(d>=2*r-1e-9);
  }
});
test('不依赖回路命名。枚举 2¹² 种轮向还原所有可行同向边，逐一核对 137 种装配和反转',()=>{
  const legal=new Set();
  const idx=id=>cells.findIndex(c=>c.id===id);
  for(let mask=0;mask<1<<12;mask++) {
    const matches=links.flatMap(([a,b],i)=>((mask>>idx(a))&1)===((mask>>idx(b))&1)?[i]:[]);
    if(matches.length<=2) legal.add(matches.join(','));
  }
  assert.equal(legal.size,2);
  let cases=0;
  const settings=[[],...links.flatMap((_,i)=>[[i],...links.slice(i+1).map((_,j)=>[i,i+j+1])])];
  for(const pair of settings) {
    const a=w.relay.measure(pair),b=w.relay.measure(pair,-1);
    assert.equal(a.ok,legal.has(pair.join(',')));
    assert.equal(a.ok,b.ok);assert.deepEqual(a.clash,b.clash);
    for(const c of cells) assert.equal(a.drive[c.id],-b.drive[c.id]);
    assert.equal(a.ok,a.corners.every(t=>!t.clash&&t.a===t.intoA&&t.b===t.intoB));
    cases++;
  }
  assert.equal(cases,137);
  for(const pair of [[2,2],[3,5,1],[-1],[16],[.5],['1'],new Array(1)])assert.throws(()=>w.relay.measure(pair),RangeError);
});
function visit() {
  const s=to(4);
  main[4](s);secret[4](s);
  operate(s,'hatch','enter');operate(s,'drive','enter');
  assert.equal(s.scene().id,'relay');
  assert.equal(s.view().flags.taken[4],false);
  return s;
}
test('传印间允许两端装套、任一端压样和两种轴向选择，不为玩家误领原件',()=>{
  const seed=visit().serialize();
  for(const axis of [0,1]) for(let mask=0;mask<16;mask++) {
    const g=w.load(seed);
    operate(g,'S'+axis,'belt-C');operate(g,'C','belt-S'+(axis+2));
    travel(g,'C');assert.equal(g.use('C','print').ok,false);
    for(let k=0;k<4;k++) {
      const id=(mask&(1<<k)?'A':'B')+k;
      assert.equal(operate(g,id,'compare').code,'observation');
      operate(g,id,'press');
      assert.equal(g.use(id,'press').code,'observation');
    }
    assert.equal(operate(g,'C','print').code,'printed');
    assert.equal(g.view().annex.complete,true);
    assert.equal(g.view().flags.taken[4],false);
    assert.deepEqual(g.view().inventory.map(v=>v.ch),[0,1,2,3]);
    const h=w.load(g.serialize());
    assert.equal(h.view().printSlip.title,w.story.relay.title);
    assert.equal(h.view().annex.complete,true);
    h.reset();
    assert.ok(h.view().printSlip&&!h.view().annex.complete);
    operate(h,'return','enter');operate(h,'record','read');
    assert.deepEqual(h.view().inventory.map(v=>v.ch),[0,1,2,3,4]);
    assert.ok(h.view().flags.taken[4]);
  }
});
test('装拆只撤经过该带的角样，缺套时能远端收回，提示、存档、往返和复位相互独立',()=>{
  const g=visit();
  assert.equal(g.use('C','print').code,'far');
  travel(g,'B2');assert.equal(g.use('B2','press').ok,false);
  operate(g,'C','belt-S0');operate(g,'C','belt-S2');
  for(let k=0;k<4;k++) operate(g,'B'+k,'press');
  operate(g,'S2','belt-C');
  assert.deepEqual(g.view().mechanism.samples,[true,false,false,true]);
  operate(g,'A1','belt-B1');
  assert.deepEqual(g.view().mechanism.samples,[true,false,false,true]);
  travel(g,'C');assert.equal(g.use('C','print').ok,false);
  assert.equal(g.use('C','belt-S2').code,'unavailable');
  for(let i=0;i<4;i++) g.hint();
  assert.equal(g.view().hints.length,3);
  const preserved=g.view().mechanism;
  operate(g,'return','enter');operate(g,'return','enter');
  assert.equal(g.view().hints.length,0);
  const h=w.load(g.serialize());
  operate(h,'hatch','enter');operate(h,'drive','enter');
  assert.deepEqual(h.view().mechanism,preserved);
  operate(h,'B2','return-all');
  assert.deepEqual(h.view().mechanism.sleeves,[]);
  assert.ok(h.view().mechanism.samples.every(x=>!x));
  assert.ok(h.view().done&&h.view().opened);
  assert.equal(h.reset().ok,true);
  assert.equal(h.view().hints.length,3);
});
test('原行程和新附间互不挤占。无邻接的伪造步、跨角按键、跳过角印的强送均拒收',()=>{
  const g=visit();travel(g,'C');
  for(const row of [['t','A0'],['u','S1','belt-C'],['u','C','belt-A2'],['u','C','print']]) {
    const data=g.save();data.actions.push(row);assert.throws(()=>w.load(data));
  }
  assert.equal(g.view().printSlip,null);
  operate(g,'return','enter');operate(g,'return','enter');operate(g,'next','enter');
  assert.equal(g.scene().id,'r5');
  assert.equal(g.view().flags.taken[4],false);
});
