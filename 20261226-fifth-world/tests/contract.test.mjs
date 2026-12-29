// 从宿主可用的入口与随附 JSON 出发，不调用底层导航，不改写解谜状态。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import w, { world } from '../index.mjs';

const checkpoint = id => w.load(readFileSync(new URL('../examples/checkpoints/'+id+'.json', import.meta.url), 'utf8'));
const near = (a,b) => assert.ok(Math.abs(a-b)<2e-12, a+' ≠ '+b);
const object = (s,id) => s.view().objects.find(o=>o.id===id);
function operate(s,id,verb) {
  assert.ok(s.guide(id).ok, id);
  const o=object(s,id);
  assert.ok(o.near && o.verbs.some(v=>v.verb===verb), id+'/'+verb);
  const result=s.use(id,verb);
  assert.ok(result.ok, result.text);
  return result;
}

test('接入示例的七种简写和 dispatch 给出相同回执、位姿和存档',()=>{
  assert.equal(w,world);
  assert.equal(w,globalThis.FP.world);
  const a=w.create(), b=w.create({save:a.save()});
  const steps=[
    ['use',['front','inc'],{id:'front',verb:'inc'},'far'],
    ['guide',['front'],{id:'front'},'guide'],
    ['use',['front','inc'],{id:'front',verb:'inc'},'changed'],
    ['move',[.012],{forward:.012},'move'],
    ['turn',[-.2],{radians:-.2},'turn'],
    ['hint',[],{},'hint'],
    ['ruler',['pin'],{tool:'pin'},'pin'],
    ['reset',[],{},'reset']
  ];
  for(const [type,args,payload,code] of steps) {
    const res=a[type](...args);
    assert.equal(res.code,code);
    assert.deepEqual(b.dispatch({type,...payload}),res);
    assert.deepEqual(b.pose(),a.pose());
    assert.equal(b.serialize(),a.serialize());
    assert.deepEqual(w.load(a.serialize()).snapshot(),a.snapshot());
  }
  assert.equal(a.view().survey.points.length,1);
  assert.equal(a.view().mainHints.length,1);
  assert.equal(a.view().mechanism.front,w.create().view().mechanism.front);
});

test('圆盘中心的正右、正转和斜步按本地切向结算，合步长的舍入不吞动作',()=>{
  const s=checkpoint('r2');
  s.guide('pin0');
  s.turn(-s.pose().yaw);
  near(s.move(0,.2).moved,.2);
  near(s.pose().p.x,0);
  near(s.pose().p.y,-Math.tanh(.1));
  s.move(0,-.2);
  s.turn(Math.PI/2);
  near(s.move(.3,.4).moved,.5);
  near(s.pose().p.x,.8*Math.tanh(.25));
  near(s.pose().p.y,.6*Math.tanh(.25));
  const a=Math.PI/90;
  const edge=w.create().move(2*Math.cos(a),2*Math.sin(a));
  assert.equal(edge.code,'move');
  assert.ok(edge.moved>0 && edge.moved<=2+2e-12);
  const before=s.serialize();
  const message=JSON.parse(JSON.stringify({type:'move',forward:NaN,right:.1}));
  for(const invalid of [s.move(2+1e-8),s.turn(Infinity),s.dispatch(message),s.move(.1,null)]) {
    assert.equal(invalid.code,'invalid');
    assert.deepEqual(invalid.events.map(e=>e.type),['invalid']);
  }
  assert.equal(s.view().last.code,'invalid');
  assert.equal(s.serialize(),before);
  const blocked=w.create().move(-2);
  assert.ok(blocked.ok && blocked.blocked && blocked.moved>0 && blocked.moved<2);
  assert.deepEqual(blocked.events,[]);
});

test('建议路径不移动人，引路按穿越次序回报各格，存档只保留越格',()=>{
  const s=checkpoint('r4'), before=s.save();
  const route=s.route('b1');
  assert.equal(s.route('desk'),null);
  assert.equal(route.tiles[0],s.pose().cell);
  assert.equal(route.tiles.at(-1),'b1');
  assert.deepEqual(route.pts.at(-1),object(s,'b1').p);
  route.pts.at(-1).x=99;
  assert.deepEqual(s.save(),before);
  const {events,...receipt}=s.guide('b1');
  assert.deepEqual(events.slice(0,-1),route.tiles.slice(1).map(cell=>({type:'cell',cell})));
  assert.deepEqual(events.at(-1),{type:'guide',room:'r4',chapter:4,text:receipt.text});
  assert.deepEqual(s.view().last,receipt);
  assert.deepEqual(s.save().actions.slice(before.actions.length),route.tiles.slice(1).map(id=>['t',id]));
  assert.equal(s.pose().cell,'b1');
  assert.equal(s.view().done,false);
});

test('过缝的手动和引导回执有别，转入侧室不重复计章，净圈仍在',()=>{
  const s=checkpoint('r7');
  s.guide('plus');
  s.ruler('pin');
  const manual=w.load(s.serialize());
  const last=manual.view().last;
  const event={type:'seam',direction:1,net:1};
  const events=manual.move(.3).events;
  assert.deepEqual(events,[event]);
  assert.deepEqual(manual.view().last,last);
  const crossing=s.use('plus','cross');
  assert.deepEqual(crossing.events,[event,{type:'cross',room:'r7',chapter:7,text:crossing.text}]);
  const v=manual.view();
  const report=w.instruments.crossing(v.mechanism,{wind:events[0].net,done:v.done,opened:v.opened},events[0].direction);
  assert.deepEqual(report,{basis:'walk',net:1,text:crossing.text});
  assert.deepEqual(s.save().actions,manual.save().actions);
  assert.equal(s.view().survey.points.length,1);
  const door=operate(s,'spur','enter');
  assert.deepEqual([door.from,door.to,door.firstVisit],['r7','spur',false]);
  assert.deepEqual(door.events,[{type:'enter',room:'spur',chapter:7,text:door.text}]);
  assert.equal(s.view().survey.points.length,0);
  assert.equal(w.load(s.serialize()).pose().wind,1);
});

test('八个入口以 0.05 为指归下限，短 1e−8 拒绝，恰达下限的指痕能读回',()=>{
  for(let i=0;i<8;i++) {
    const s=checkpoint('r'+i);
    assert.equal(s.ruler('hide').code,'conceal');
    const short=w.load(s.serialize());
    short.move(.05-1e-8);
    assert.equal(short.ruler('aim').code,'near-pin');
    assert.equal(short.view().survey.hidden,true);
    near(s.move(.05).moved,.05);
    assert.equal(s.ruler('aim').code,'aim','r'+i);
    const survey=w.load(s.serialize()).view().survey;
    assert.equal(survey.hidden,false);
    near(survey.aim.length,.05);
    near(Math.abs(survey.aim.delta),Math.PI);
  }
});

test('物件与动作成对分派。挂线、接录和图台采样各有独立结果',()=>{
  const wire=checkpoint('r1'), paper=checkpoint('decision'), probe=checkpoint('r6');
  assert.equal(operate(wire,'v0','attach').code,'changed');
  assert.deepEqual(wire.view().mechanism.path,[0]);
  assert.equal(wire.view().addendum,null);
  assert.equal(operate(paper,'desk','attach').code,'addendum');
  assert.equal(paper.use('desk','attach').code,'reread');
  assert.ok(paper.view().addendum.rows.length);
  assert.equal(operate(probe,'ruler','read').code,'changed');
  const p=w.load(probe.serialize()).view().mechanism;
  const k=p.hinge*5+p.stud;
  assert.ok(p.probes.line[k]);
  assert.equal(p.probes.angle[k],undefined);
});

test('侧室任务区分待核、已核和归档后回访，停用印台时仍有回程',()=>{
  const s=checkpoint('r7');
  operate(s,'stamp','ink0');
  operate(s,'plus','cross');
  operate(s,'stamp','copy');
  operate(s,'spur','enter');
  operate(s,'foil','ink0');
  assert.match(s.view().task,/相同|换/);
  operate(s,'foil','ink1');
  assert.match(s.view().task,/核实/);
  operate(s,'foil','verify');
  assert.match(s.view().task,/交接桌/);
  const after=checkpoint('decision');
  operate(after,'spur','enter');
  const restored=w.load(after.serialize());
  assert.deepEqual(object(restored,'foil').verbs,[]);
  assert.match(restored.view().task,/交接桌/);
  assert.equal(operate(restored,'return','enter').to,'r7');
});

test('夹层里能收到取件和回程指引。回访时的过门回执与背包一致',()=>{
  const s=w.create();
  for(const [id,verb,count] of [
    ['front','inc',2],['rear','dec',3],['target','test',1],['knot','inc',2],['knot','lock',1]
  ]) for(let i=0;i<count;i++) operate(s,id,verb);
  assert.equal(operate(s,'hatch','enter').firstVisit,false);
  assert.equal(s.view().extra,null);
  assert.match(s.hint().text,/取阅/);
  assert.equal(operate(s,'record','read').code,'evidence');
  assert.equal(s.view().evidence.length,0); // 第 0 章原件不属于终章三项附件。
  assert.match(s.hint().text,/回程/);
  operate(s,'return','enter');
  assert.match(operate(s,'hatch','enter').text,/已经|已取/);
  assert.equal(operate(s,'record','read').code,'reread');
  assert.equal(s.view().inventory.length,1);
});

test('显式缺档不能变成新局。凭 JSON 恢复确认页后，另开分支不影响原局',()=>{
  const a=checkpoint('decision');
  a.use('desk','attach');
  assert.equal(a.use('desk','plan-witness').code,'proposal');
  const saved=a.serialize();
  for(const save of [undefined,null,'{',a.snapshot()]) {
    assert.throws(()=>w.create({save}),TypeError);
    assert.throws(()=>w.load(save),TypeError);
  }
  assert.equal(a.serialize(),saved);
  const b=w.create({save:saved});
  assert.equal(b.view().pending.id,'witness');
  assert.equal(b.use('desk','confirm').ending,'witness');
  const sealed=w.load(b.serialize());
  assert.equal(sealed.view().last.code,'ending');
  const alternative=sealed.beforeEnding();
  assert.equal(alternative.view().pending,null);
  assert.deepEqual(alternative.view().addendum,a.view().addendum);
  assert.equal(alternative.use('desk','plan-publish').code,'proposal');
  assert.equal(alternative.use('desk','confirm').ending,'publish');
  assert.equal(sealed.view().ending.id,'witness');
  assert.equal(sealed.reset().code,'ended');
  assert.equal(a.serialize(),saved);
});

test('刻度与内在长度分开取值。灯位用圆盘半径，旧轨基准用 Klein 横坐标',()=>{
  const {mechanism:p,instrument:{readings:r}}=checkpoint('r5').view();
  const rho=w.config.beaconStops[p.stage][p.beacon];
  near(r.radius,2*Math.atanh(rho));
  near(r.extension,r.radius-(3+p.stage)*w.config.chainR);
  const old=w.config.track;
  for(const {x,y} of [old.a,old.b]) near(2*x/(1+x*x+y*y),old.baseline);
  const loop=w.instruments.loop([0,1,2,0]);
  near(loop.rotation,loop.ticks*Math.PI/12);
  near(loop.ticks,-1);
});

test('十八处场景逐件靠近。每个可见按钮从同一份现场副本单独试按',t=>{
  const scenes=new Set(), buttons=new Set();
  let samples=0, attempts=0;
  function inspect(s) {
    const room=s.scene().id;
    scenes.add(room);
    samples++;
    for(const {id} of s.view().objects) {
      const here=w.load(s.serialize());
      assert.ok(here.guide(id).ok,room+'/'+id);
      const menu=object(here,id);
      assert.ok(menu.near);
      for(const {verb} of menu.verbs) {
        const key=[room,id,verb].join('/');
        buttons.add(key);
        attempts++;
        const trial=w.load(here.serialize());
        const {events,...result}=trial.use(id,verb);
        // 未满足机关条件、门上锁、止挡等都是有效反馈。
        assert.ok(!['far','unavailable','invalid','unknown','ended'].includes(result.code),key);
        assert.equal(events.at(-1).type,result.code,key);
        assert.deepEqual(trial.view().last,result,key);
        assert.deepEqual(w.load(trial.serialize()).snapshot(),trial.snapshot(),key);
      }
    }
  }
  for(let i=0;i<8;i++) inspect(checkpoint('r'+i));
  const full=checkpoint('decision');
  for(let i=7;i>=0;i--) {
    inspect(full);
    operate(full,'hatch','enter');
    inspect(full);
    if(i===4) {
      operate(full,'drive','enter');inspect(full);
      operate(full,'C','belt-S0');operate(full,'C','belt-S2');inspect(full);
      for(let n=0;n<4;n++) operate(full,'A'+n,'press');
      operate(full,'C','print');inspect(full);operate(full,'return','enter');
    }
    operate(full,'return','enter');
    if(i) operate(full,'back','enter');
  }
  const side=checkpoint('r7');
  operate(side,'spur','enter');
  inspect(side);
  const pending=checkpoint('decision');
  operate(pending,'desk','plan-publish');
  inspect(pending);
  const campaign=Array.from({length:8},(_,i)=>['r'+i,'a'+i]).flat();
  assert.deepEqual(scenes,new Set([...campaign,'spur','relay']));
  t.diagnostic(samples+' 个状态，'+buttons.size+' 种场景、物件与动作组合，试按 '+attempts+' 次');
});
