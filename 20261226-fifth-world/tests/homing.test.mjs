import test from 'node:test';
import assert from 'node:assert/strict';
import w from '../index.mjs';
import {to,travel,operate} from './routes.mjs';
const m=w.survey,near=(a,b,t=1e-10)=>assert.ok(Math.abs(a-b)<t,a+' != '+b);
const {PI,cosh,atan}=Math;

test('等臂直角折返。按平面直觉转 135° 后，实地还应转 atan 差',()=>{
  for(const side of [-1,1]) for(const length of [.16,.44,.8,1]) {
    const g=to(2);travel(g,'pin0');
    assert.equal(g.ruler('aim').code,'unavailable');
    assert.equal(g.ruler('hide').code,'conceal');
    assert.equal(g.view().survey.hidden,true);
    assert.equal(g.ruler('aim').code,'near-pin');
    near(g.move(length).moved,length);g.turn(side*PI/2);
    near(g.move(length).moved,length);g.turn(side*PI*.75);
    const h=w.load(g.serialize());assert.equal(h.view().survey.hidden,true);
    const answer=h.ruler('aim');
    assert.equal(answer.code,'aim');
    const v=h.view().survey;
    assert.equal(v.hidden,false);
    near(v.aim.delta,side*(PI/4-atan(1/cosh(length))));
    near(cosh(v.aim.length),cosh(length)**2);
    h.turn(v.aim.delta);
    assert.ok(h.ruler('aim').ok);near(h.view().survey.aim.delta,0);
    h.move(-.1);
    const record=h.view().survey.aim;
    assert.deepEqual(w.load(h.serialize()).view().survey.aim,record);
    record.candidates[0].segments[0][0].x=1;
    near(h.view().survey.aim.delta,0);
    h.ruler('undo');assert.equal(h.view().survey.aim,null);
  }
});

test('一钉有两条等长最短线，两种朝向都能指中。偏离半周时不保留另一支',()=>{
  const a=m.fermi(-.51,.2),b=m.fermi(.49,-.21);
  for(const q of [b,m.shift(b,-2)]) {
    const mark=w.field.homing(w.rooms.r7,a,m.bearing(a,q),b);
    assert.equal(mark.candidates.length,2);near(mark.delta,0);
    near(mark.candidates[0].length,mark.candidates[1].length);
    for(const v of mark.candidates) near(v.segments.reduce((sum,[p,r])=>sum+m.distance(p,r),0),mark.length);
  }
  const nonTie=w.field.homing(w.rooms.r7,a,0,m.fermi(.49000001,-.21));
  assert.equal(nonTie.candidates.length,1);
  assert.equal(nonTie.candidates[0].k,-1);
  assert.equal(w.field.homing(w.rooms.r7,a,0,a),null);
  assert.throws(()=>w.field.homing(w.rooms.r7,a,NaN,b));
});
test('指痕记录独立于实际绕圈，渡门收钉。复测朝向和地点须可读回',()=>{
  const g=to(7);
  travel(g,'plus');g.ruler('hide');operate(g,'plus','cross');
  assert.ok(g.ruler('aim').ok);
  const v=g.view();
  assert.equal(v.pose.wind,1);
  assert.equal(v.survey.aim.candidates[0].k,-1);near(v.survey.aim.length,.32);
  const saved=g.save();
  for(const bad of [{p:{x:1,y:0},yaw:0},{p:g.pose().p,yaw:4},{p:saved.pose.marks[0],yaw:0}]) {
    const record=g.save();record.pose.aim=bad;
    assert.throws(()=>w.load(record));
  }
  const bad=g.save();bad.pose.hiddenPin=true;
  assert.throws(()=>w.load(bad));
  operate(g,'spur','enter');assert.equal(g.view().survey.aim,null);
  assert.equal(g.view().survey.points.length,0);
  assert.deepEqual(w.load(saved).view().survey.aim,v.survey.aim);
});
test('纸上指归允许穿墙，但告知另寻通道。恢复时只认本次进入已经踩过的格',()=>{
  const g=to(4);travel(g,'n0');g.ruler('hide');travel(g,'n1');
  assert.ok(g.ruler('aim').ok);assert.ok(g.view().survey.aim.candidates[0].cut);
  const save=g.save();
  save.pose.aim.p=w.rooms.r4.cells.find(v=>v.id==='b4').center;
  assert.throws(()=>w.load(save));
  g.ruler('hide');assert.ok(!g.view().survey.aim);
  g.ruler('show');assert.ok(!g.view().survey.hidden);
  g.ruler('hide');g.ruler('clear');
  assert.equal(g.view().survey.hidden,false);
});
