import test from 'node:test';
import assert from 'node:assert/strict';
import world from '../index.mjs';
import {travel,operate,to,main} from './routes.mjs';
const {survey:m,navigation:nav,config:c,rooms}=world;
const eps=1e-8;
function checkPose(g) {
  const {p,cell,yaw}=g.pose();
  assert.ok(Number.isFinite(yaw)&&nav.legalPose(g.scene(),p,cell));
}
function forwardTo(g,target) {
  const {p,yaw}=g.pose(),d=m.distance(p,target);
  if(d<eps) return;
  g.turn(m.bearing(p,target)-yaw);
  const n=Math.ceil(d/1.35);
  for(let k=0;k<n;k++) {
    const t=g.move(d/n); assert.ok(!t.blocked,'manual move '+g.scene().id);
    checkPose(g);
  }
  assert.ok(m.distance(g.pose().p,target)<eps);
}
test('无引路员，手动转角与直走完成最初三章',()=>{
  const g=world.create();
  function touch(id,verb,n=1) {
    const r=g.scene();
    forwardTo(g,nav.getObject(r,id).p);
    for(let j=0;j<n;j++) assert.ok(g.use(id,verb).ok,id+'/'+verb);
  }
  touch('front','inc',2);touch('rear','dec',3);touch('target','test');
  touch('next','enter');touch('gauge','inc');
  for(const i of [3,2,1,0,4,3]) touch('v'+i,'attach');
  touch('next','enter');
  for(const [a,b] of [[4,3],[1,2]]) {
    touch('pin0','lift');touch('pin'+a,'seat');touch('pin'+b,'seat');touch('pin0','dock');
  }
  touch('pin0','test');assert.ok(g.view().flags.clear.slice(0,3).every(Boolean));
  touch('next','enter');assert.equal(g.scene().id,'r3');
});

test('分段侧移保持自由镜头，回到三角起点的偏转独立等于负角亏',()=>{
  const g=to(2);travel(g,'pin0');
  const original=g.pose();
  for(const q of [c.pins[3],c.pins[4],c.pins[0]]) {
    const {p,yaw}=g.pose();
    const a=m.bearing(p,q)-yaw,d=m.distance(p,q);
    const r=g.move(Math.cos(a)*d,-Math.sin(a)*d);
    assert.ok(!r.blocked);
    assert.ok(m.distance(g.pose().p,q)<eps);
  }
  assert.ok(Math.abs(m.wrap(g.pose().yaw-original.yaw)+Math.PI/6)<eps);
  assert.equal(g.view().mechanism.loops.length,0,'镜头回转不替代实物提针');
});

test('连续跨缝保持余程、航向微分与净圈。原路回退不产生复印',()=>{
  for(const sign of [-1,1]) {
    const g=to(7);
    operate(g,'stamp','ink0');travel(g,sign===1?'plus':'minus');
    const a=g.pose();
    g.turn(.22*sign);
    const start=g.pose(),d=.41;
    const cover=m.advance(start.p,start.yaw,d);
    const unwrappedHeading=m.wrap(start.yaw+m.transport(start.p,cover));
    const expected=m.shiftPose(cover,unwrappedHeading,-sign*c.period);
    const move=g.move(d);
    assert.equal(move.blocked,false);
    assert.equal(move.events.filter(x=>x.type==='seam').length,1);
    const b=g.pose();assert.equal(b.wind,sign);checkPose(g);
    assert.ok(m.distance(b.p,expected.p)<eps);
    assert.ok(Math.abs(m.wrap(b.yaw-expected.yaw))<eps);
    const loaded=world.load(g.serialize());
    const back=loaded.move(-d);
    assert.ok(!back.blocked);
    assert.ok(m.distance(loaded.pose().p,a.p)<eps);
    assert.ok(Math.abs(m.wrap(loaded.pose().yaw-start.yaw))<eps);
    assert.equal(loaded.pose().wind,0);
    travel(loaded,'stamp');assert.equal(loaded.use('stamp','copy').ok,false);
  }
});
test('沿柱面轴线净绕多圈只改变圈数，轴上的平移向量不额外转动',()=>{
  const g=to(7);
  forwardTo(g,m.zero);g.turn(-g.pose().yaw);
  for(let i=1;i<=5;i++) {
    const r=g.move(2);
    assert.equal(r.blocked,false);
    assert.equal(g.pose().wind,i);
    assert.ok(m.distance(g.pose().p,m.zero)<eps&&Math.abs(g.pose().yaw)<eps);
  }
});

test('极快直走不会穿过锁门或档案库内墙，轻退仍可引路',()=>{
  const g=world.create();
  travel(g,'next');let hit=g.move(2);
  assert.ok(hit.blocked&&hit.moved<.15);
  assert.equal(g.scene().id,'r0');checkPose(g);
  assert.equal(g.use('next','enter').code,'locked');
  assert.equal(g.move(-.09).blocked,false);
  travel(g,'front');
  const h=to(4);travel(h,'hub');
  const r=h.scene();
  const jamb=r.walls.find(e=>e.also==='hub');
  const mid=m.along(jamb.a,jamb.b,.45);
  h.turn(m.bearing(h.pose().p,mid)-h.pose().yaw);
  hit=h.move(1.65);
  assert.ok(hit.blocked&&hit.moved<m.distance(m.zero,mid));
  assert.equal(h.pose().cell,'hub');checkPose(h);
  travel(h,'b1');assert.equal(h.pose().cell,'b1');
});
test('所有房间的全部有序物件对可达。移动本身不执行解题与门控',()=>{
  let routes=0;
  for(const room of Object.values(rooms)) {
    for(const src of room.objects) for(const dst of room.objects) if(src!==dst) {
      const s={room:room.id,cell:src.cell,p:{...src.p},yaw:0,wind:0};
      const result=nav.guide(s,dst.id,(kind,value)=>{
        if(kind==='t') {
          assert.ok(nav.adj(room,s.cell,value));s.cell=value;
        } else s.wind+=value;
      });
      assert.equal(result.blocked,false,room.id+'/'+src.id+' -> '+dst.id);
      assert.ok(nav.near(s,dst));assert.ok(nav.legalPose(room,s.p,s.cell));
      routes++;
    }
  }
  assert.ok(routes>500);
});
test('主动找软锁 · 每个房间轻量定向探墙，任一点重返已知目标',()=>{
  let attempts=0;
  for(const r of Object.values(rooms)) {
    for(let seed=0;seed<17;seed++) {
      const s={wind:0};nav.enter(s,r.id);
      const notify=(k,x)=>{if(k==='t')s.cell=x;else s.wind+=x;};
      s.yaw=seed*(Math.PI*2/17);
      nav.walk(s,1.92,0,notify);
      s.yaw+=1.26;
      nav.walk(s,.41,.08,notify);
      assert.ok(nav.legalPose(r,s.p,s.cell),r.id);
      const dst=r.objects[seed%r.objects.length];
      assert.ok(!nav.guide(s,dst.id,notify).blocked,'无法重返 '+r.id+' '+seed);
      assert.ok(nav.near(s,dst));
      attempts++;
    }
  }
  assert.equal(attempts,18*17);
});
test('遇角拓中断，渡门不充当共边。换纸后可以恢复',()=>{
  const g=to(4);main[4](g);
  operate(g,'hub','paper');travel(g,'n0');operate(g,'back','enter');
  operate(g,'next','enter');assert.equal(g.view().mechanism.trip.length,0);
  operate(g,'hub','paper');travel(g,'n1');travel(g,'b1');travel(g,'n2');operate(g,'hub','rub');
  assert.ok(g.view().opened);
});
