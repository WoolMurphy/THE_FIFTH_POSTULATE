import test from 'node:test';
import assert from 'node:assert/strict';
import world from '../index.mjs';
import {to, main, loop, travel, operate, ending} from './routes.mjs';

const {survey:m, rooms, config:{bodyRadius:R, halfPeriod:L}}=world;
const {along,advance,bearing,distance}=m;

function resume(game) {
  const loaded=world.load(game.serialize());
  assert.deepEqual(loaded.snapshot(),game.snapshot());
  return loaded;
}
function face(game,p) {
  const pose=game.pose();
  assert.ok(game.turn(bearing(pose.p,p)-pose.yaw).ok);
}
function walkTo(game,p) {
  face(game,p);
  const result=game.move(distance(game.pose().p,p));
  assert.equal(result.blocked,false);
  assert.ok(distance(game.pose().p,p)<1e-10);
  return result;
}
function normalToWall(wall) {
  const foot=along(wall.a,wall.b,.21);
  const angle=bearing(foot,wall.b)+Math.PI/2;
  return gap=>advance(foot,angle,gap);
}

test('延长线过靶心但后孔遮光时不能验收，观察和失败均不改变存档',()=>{
  const g=world.create();
  operate(g,'front','inc',2);
  const reading=g.view().instrument.readings;
  assert.ok(Math.abs(reading.target)<1e-10);
  assert.ok(Math.abs(reading.rear)>world.config.bench.aperture);
  travel(g,'lamp');
  const observed=g.serialize();
  assert.equal(g.use('lamp','sight').code,'observation');
  assert.equal(g.serialize(),observed);
  travel(g,'target');
  const blocked=g.serialize();
  assert.equal(g.use('target','test').ok,false);
  assert.equal(g.serialize(),blocked);
  const h=resume(g);
  assert.equal(h.view().done,false);
  operate(h,'rear','dec',3);
  operate(h,'target','test');
  assert.equal(resume(h).view().done,true);
});

test('入口厅正面贴墙到半径外 1e-11，读回后可斜退，也能引路至各标记',()=>{
  const g=world.create(),normal=normalToWall(rooms.r0.walls[1]);
  walkTo(g,normal(.12));
  walkTo(g,normal(R+1e-11));
  const h=resume(g);
  assert.equal(h.move(.001).blocked,true);
  h.turn(.2);
  assert.equal(h.move(-.01).blocked,false);
  for(const item of g.scene().objects) travel(resume(g),item.id);
});

// 令一段长 .036 的测地线在中点离障碍最近。两端都合法，单查端点就会漏碰。
function probe(g,mid,normal,blocked,expectedCells=[]) {
  let start=advance(mid,normal+Math.PI/2,.018);
  let end=advance(mid,normal-Math.PI/2,.018);
  const cell=g.scene().cells.find(c=>c.id===g.pose().cell);
  if(!m.contains(cell.outline,start)) [start,end]=[end,start];
  for(const p of [start,end]) {
    assert.ok(g.scene().walls.every(wall=>m.segmentDistance(wall.a,wall.b,p)>R));
  }
  walkTo(g,start);
  face(g,end);
  const h=resume(g),step=h.move(.036);
  assert.equal(step.blocked,blocked);
  assert.deepEqual(step.events.filter(e=>e.type==='cell').map(e=>e.cell),expectedCells);
  if(!blocked) assert.ok(distance(h.pose().p,end)<1e-10);
  else assert.ok(step.moved<.018);
  resume(h);
  return h;
}

test('墙面公垂线在步长内部，区分半径内外 1e-6 的贴边步行',()=>{
  const normal=normalToWall(rooms.r0.walls[1]);
  for(const delta of [-1e-6,1e-6]) {
    const mid=normal(R+delta);
    probe(world.create(),mid,bearing(mid,normal(0)),delta<0);
  }
});

test('档案库门柱扫掠，擦柱不留拓印，差 1e-8 放行并只记一次越格',()=>{
  const g=to(4);
  main[4](g);operate(g,'hub','paper');
  const {a,foot}=rooms.r4.portals.find(p=>p.kind==='aisle'&&p.cell==='n0'&&p.other==='hub');
  for(const delta of [-.003,1e-8]) {
    const mid=advance(a,bearing(a,foot),R+delta);
    const cells=delta<0?[]:['n0'];
    const h=probe(resume(g),mid,bearing(mid,foot),delta<0,cells);
    assert.deepEqual(h.view().mechanism.trip,['hub',...cells]);
    travel(h,'hub');
    assert.deepEqual(resume(h).view().mechanism.trip,['hub']);
  }
});

test('不用引路，踩错角后第五步叠印，读回换纸再反向绕角并核拓',()=>{
  let g=to(4);
  main[4](g);operate(g,'hub','paper');
  function visit(ids) {
    for(const id of ids) {
      const center=g.scene().cells.find(cell=>cell.id===id).center;
      const step=walkTo(g,center);
      assert.deepEqual(step.events,[{type:'cell',cell:id}]);
      g=resume(g);
    }
  }
  visit(['n0','b0','n1','hub','n4','hub']);
  assert.equal(g.view().mechanism.spoiled,true);
  const stale=g.serialize();
  assert.equal(g.use('hub','rub').ok,false);
  assert.equal(g.serialize(),stale);
  assert.ok(g.use('hub','paper').ok);
  visit(['n2','b1','n1','hub']);
  assert.ok(g.use('hub','rub').ok);
  assert.equal(resume(g).view().opened,true);
});

test('两向沿缝横移不记圈，读回后跨出一次并原路退回，复印仍无效',()=>{
  const g=to(7);
  operate(g,'stamp','ink1');
  for(const [id,sign] of [['minus',-1],['plus',1]]) {
    const h=resume(g);
    travel(h,id);
    const foot=h.scene().portals.find(portal=>portal.id===id).foot;
    assert.deepEqual(walkTo(h,foot).events,[]);
    for(const lateral of [-.5,.3]) {
      const k=resume(h),slide=k.move(0,lateral);
      assert.equal(slide.blocked,false);
      assert.deepEqual(slide.events,[]);
      const {s,t}=m.readFermi(k.pose().p);
      assert.ok(Math.abs(s-sign*L)<1e-10&&Math.abs(t+sign*lateral)<1e-10);
      // 双曲面上，从缝侧向正交出发时，X(d)=X(0)cosh d+V(0)sinh d。
      // 直接算 Fermi 坐标，不用导航的折返或镜头运输函数作参照。
      const ds=Math.atanh(Math.tanh(.08)/Math.cosh(t));
      const height=Math.asinh(Math.sinh(t)*Math.cosh(.08));
      const u=resume(k);
      assert.deepEqual(u.move(.08).events,[{type:'seam',direction:sign,net:sign}]);
      assert.ok(distance(u.pose().p,m.fermi(sign*(ds-L),height))<1e-10);
      const v=resume(u);
      assert.deepEqual(v.move(-.16).events,[{type:'seam',direction:-sign,net:0}]);
      assert.ok(distance(v.pose().p,m.fermi(sign*(L-ds),height))<1e-10);
      travel(v,'stamp');
      assert.equal(v.use('stamp','copy').ok,false);
      assert.equal(resume(v).view().mechanism.copy,null);
    }
  }
});

test('游针验收和复验的仪表数组与运行状态隔离，读回后可继续核对',()=>{
  const g=to(2);
  main[2](g);loop(g,3,4);
  const snapshot=g.snapshot(),readings=g.view().instrument.readings;
  for(const lists of [readings.loops,readings.checks]) {
    const ids=lists[0].ids;
    if(!Object.isFrozen(ids)) ids.splice(1,1,0);
  }
  assert.deepEqual(g.snapshot(),snapshot);
  const h=resume(g);
  loop(h,4,3);operate(h,'pin0','test');
  assert.equal(resume(h).view().opened,true);
});

test('提出方案后离桌取件及绕行，随时分支只撤方案，原档仍可回桌确认',()=>{
  const g=to(7);main[7](g);
  operate(g,'desk','plan-publish');operate(g,'desk','cancel');
  operate(g,'desk','plan-seal');
  assert.ok(g.ruler('pin').ok);
  operate(g,'note','read');assert.ok(g.ruler('pin').ok);
  operate(g,'minus','cross');assert.ok(g.ruler('pin').ok);g.hint();
  assert.equal(g.use('desk','cancel').code,'far');
  const h=resume(g),expected=h.snapshot();
  assert.equal(expected.pending,'seal');
  const branch=resume(h.beforeEnding());
  assert.deepEqual(branch.snapshot(),{...expected,pending:null});
  ending(branch,'publish');
  assert.equal(resume(branch).view().ending.id,'publish');
  assert.deepEqual(h.snapshot(),expected);
  operate(h,'desk','confirm');
  assert.equal(h.ruler('clear').code,'ended');
  assert.equal(resume(h).view().ending.id,'seal');
  const fork=resume(h.beforeEnding());
  assert.deepEqual(fork.snapshot(),{...h.snapshot(),ending:null});
  assert.equal(fork.use('desk','confirm').code,'unavailable');
  assert.ok(fork.ruler('clear').ok);
  assert.equal(resume(fork).view().survey.points.length,0);
  assert.deepEqual(resume(h).view().survey.points,expected.marks);
});

test('已落闸不能远离交接桌或追加动作，缺档不能静默新开',()=>{
  assert.throws(()=>world.load(undefined),TypeError);
  const g=to(7);main[7](g);ending(g,'publish');
  const far=g.save(),after=g.save();
  far.pose.p={...rooms.r7.objects.find(o=>o.id==='stamp').p};
  after.actions.push(['h']);
  assert.throws(()=>world.load(far),RangeError);
  assert.throws(()=>world.load(JSON.stringify(after)),RangeError);
  assert.equal(resume(g).view().ending.id,'publish');
});

function checkReversal(a,b) {
  assert.equal(a.ambiguous,b.ambiguous);
  assert.equal(a.degenerate,b.degenerate);
  assert.equal(a.cut,b.cut);
  assert.ok(a.winding===-b.winding);
  assert.ok(Math.abs(a.total-b.total)<1e-11);
  assert.ok(Math.abs(m.wrap(a.rotation+b.rotation))<1e-11);
  for(const [i,leg] of a.legs.entries()) {
    const back=b.legs[2-i];
    assert.equal(leg.tie,back.tie);
    assert.ok(leg.k===-back.k);
    assert.ok(Math.abs(leg.length-back.length)<1e-11);
    assert.ok(Math.abs(m.wrap(leg.back-back.heading))<1e-11);
    assert.ok(Math.abs(a.angles[i]-b.angles[(3-i)%3])<1e-11);
  }
}

test('跨缝钉距恰为 0.015 时换序仍能读回，短 1e-8 时两向都拒绝',()=>{
  const base=to(7);
  assert.ok(base.ruler('pin').ok);
  for(const id of ['plus','minus']) {
    const g=resume(base);
    travel(g,id);g.move(.1368);
    assert.ok(g.ruler('pin').ok);
    const close=resume(g);
    close.move(.015-1e-8);
    const before=close.serialize();
    assert.equal(close.ruler('pin').code,'near-pin');
    assert.equal(close.serialize(),before);
    g.move(.015);
    assert.ok(g.ruler('pin').ok);
    const a=resume(g).view().survey;
    assert.equal(a.degenerate,false);
    assert.equal(Math.abs(a.legs[1].k),1);
    assert.ok(Math.abs(a.legs[1].length-.015)<1e-12);
    assert.ok(g.ruler('reverse').ok);
    const h=resume(g);
    checkReversal(a,h.view().survey);
    h.ruler('reverse');
    assert.deepEqual(resume(h).view().survey,a);
  }
});

test('测线刚好半周时保留本图，微移到切割轨迹两侧会改变净绕数',()=>{
  for(const delta of [-1e-6,0,1e-6]) {
    const p=m.fermi(-.5,.3),q=m.fermi(.5+delta,-.15),r=m.fermi(.13,.05);
    const a=world.field.inspect(rooms.r7,[p,q,r]);
    assert.equal(a.ambiguous,delta===0);
    assert.equal(a.legs[0].k,delta>0?-1:0);
    assert.equal(a.winding,delta>0?-1:0);
    assert.equal(a.defect===null,delta>0);
    checkReversal(a,world.field.inspect(rooms.r7,[p,r,q]));
  }
});

test('离轴三等分测线绕一圈的针偏角符合解析值，纸上绕行不能换复印',()=>{
  const base=to(7);
  operate(base,'stamp','ink2');
  for(const t of [-.28,.28]) {
    let g=resume(base);
    for(const s of [-2/3,0,2/3]) {
      walkTo(g,m.fermi(s,t));
      assert.ok(g.ruler('pin').ok);
      g=resume(g);
    }
    // 相邻钉在双曲面上等高，纵坐标相差 2/3。沿测地线的切向
    // 相对当地纵向标架从 −θ 到 +θ，tan θ = sinh(t) tanh(1/3)。
    const expected=6*Math.atan(Math.sinh(t)*Math.tanh(1/3));
    const a=g.view().survey;
    assert.equal(a.winding,1);
    assert.equal(a.defect,null);
    assert.ok(Math.abs(a.rotation-expected)<1e-11);
    g.ruler('reverse');
    checkReversal(a,resume(g).view().survey);
    travel(g,'stamp');
    assert.equal(g.pose().wind,0);
    assert.equal(g.use('stamp','copy').ok,false);
  }
});

test('环室所有物件的可操作区都不跨缝，到缝上和刚越缝的两种距离可区分',()=>{
  const base=to(7),r=base.scene();
  const seams=r.portals.filter(p=>p.kind==='identification');
  assert.equal(seams.length,2);
  for(const o of r.objects) for(const edge of seams) {
    assert.ok(m.segmentDistance(edge.a,edge.b,o.p)>o.reach+1e-9,o.id);
  }
  for(const [id,other] of [['plus','minus'],['minus','plus']]) {
    const g=resume(base),obj=name=>g.view().objects.find(o=>o.id===name);
    travel(g,id);
    walkTo(g,seams.find(s=>s.id===id).foot);
    for(const mouth of [id,other]) {
      assert.ok(Math.abs(obj(mouth).distance-.15)<1e-10);
      assert.equal(obj(mouth).near,false);
      assert.equal(g.use(mouth,'cross').code,'far');
    }
    assert.ok(Math.abs(obj(other).chartDistance-1.85)<1e-10);
    g.move(.02);
    assert.equal(obj(id).near,false);
    assert.equal(obj(other).near,true);
    assert.ok(Math.abs(obj(other).chartDistance-.13)<1e-10);
    assert.ok(g.use(other,'cross').ok);
    assert.equal(resume(g).pose().wind,0);
  }
});

test('量尺只准保留本次入库后经过的格，读旧档可省略测点，显式空值拒绝',()=>{
  const g=to(4),old=g.save(),bad=g.save();
  delete old.pose.marks;
  assert.deepEqual(world.load(old).view().survey.points,[]);
  bad.pose.marks=null;
  assert.throws(()=>world.load(bad),RangeError);
  const unvisited=g.save();
  unvisited.pose.marks=[rooms.r4.cells.find(c=>c.id==='b4').center];
  assert.throws(()=>world.load(unvisited),RangeError);
  for(const id of ['hub','n4','b4']) {
    travel(g,id);
    assert.ok(g.ruler('pin').ok);
  }
  g.ruler('reverse');
  const valid=resume(g);
  const marks=valid.save().pose.marks;
  operate(valid,'back','enter');operate(valid,'next','enter');
  assert.deepEqual(resume(valid).view().survey.points,[]);
  const stale=valid.save();
  stale.pose.marks=marks;
  assert.throws(()=>world.load(stale),RangeError);
});
