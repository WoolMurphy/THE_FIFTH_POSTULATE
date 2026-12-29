import test from 'node:test';
import assert from 'node:assert/strict';
import world from '../index.mjs';
import {travel,operate,loop,feed,stamp,clip,main,secret,collect,complete,to,ending} from './routes.mjs';

function sameCheckpoint(g) {
  const a=g.snapshot(),b=world.load(g.serialize()).snapshot();
  assert.ok(Math.abs(world.survey.wrap(a.yaw-b.yaw))<1e-11);
  b.yaw=a.yaw;
  assert.deepEqual(a,b);
}
function fail(g,id,verb,code) {
  travel(g,id);
  const before=g.snapshot(),r=g.use(id,verb);
  assert.equal(r.ok,false,id+'/'+verb+' 本应拒绝');
  if(code) assert.equal(r.code,code);
  assert.deepEqual(g.snapshot(),before,'失败操作不能悄悄改状态');
  return r;
}

test('正式入口、16 件藏品、所有动作后读档、三个结局独立分支',()=>{
  const root=world.create();
  let checks=0;
  // 包装公开接口。每个成功动作后只经序列化/载入继续游戏。
  let current=root;
  const rolling=new Proxy({}, {get(_,k) {
    if(!['use','guide','reset','hint'].includes(k)) return current[k];
    return (...args)=>{
      const result=current[k](...args);
      sameCheckpoint(current);current=world.load(current.save());checks++;
      return result;
    };
  }});
  operate(rolling,'slab','read');
  for(let i=0;i<8;i++) {
    assert.equal(rolling.view().chapter,i);
    if(i<7) fail(rolling,'next','enter','locked');
    fail(rolling,'hatch','enter','locked');
    for(let j=0;j<4;j++) rolling.hint();
    assert.equal(rolling.view().mainHints.length,3);
    rolling.reset();operate(rolling,'note','read');main[i](rolling);
    assert.ok(rolling.view().done);
    for(let j=0;j<3;j++) rolling.hint();
    assert.equal(rolling.view().extraHints.length,3);
    rolling.reset();secret[i](rolling);collect(rolling);
    rolling.reset();
    assert.ok(rolling.view().flags.taken[i]);
    if(i<7) operate(rolling,'next','enter');
  }
  assert.ok(checks>300);
  assert.equal(rolling.view().inventory.length,16);
  assert.equal(rolling.view().evidence.length,3);
  assert.ok(rolling.view().flags.clear.every(Boolean));
  assert.ok(rolling.view().flags.opened.every(Boolean));
  const shared=rolling.save();
  for(const id of ['seal','publish','witness']) {
    const g=world.load(shared);
    operate(g,'desk','plan-'+id);
    assert.match(g.view().pending.cost,/。/);
    operate(g,'desk','cancel');
    assert.equal(g.view().pending,null);
    ending(g,id);sameCheckpoint(g);
    assert.equal(g.reset().code,'ended');
    assert.equal(g.move(.1).code,'ended');
    assert.equal(g.use('desk','confirm').code,'ended');
    const fork=g.beforeEnding();
    assert.equal(fork.view().ending,null);assert.equal(fork.view().pending,null);
    assert.equal(g.view().ending.id,id);
    ending(fork,id==='seal'?'publish':'seal');
  }
});

test('只做主线也能触发两结局，申请复测缺件逐一回取，不靠单纯开门记账',()=>{
  const g=to(7);main[7](g);
  const pre=g.serialize();
  ending(world.load(pre),'seal');ending(world.load(pre),'publish');
  assert.deepEqual(g.view().missing,[2,4,6]);
  fail(g,'desk','plan-witness','missing');
  let n=3;
  for(let i=6;i>=2;i--) {
    operate(g,'back','enter');assert.equal(g.view().chapter,i);
    if([6,4,2].includes(i)) {
      secret[i](g);
      assert.equal(g.view().flags.taken[i],false);
      operate(g,'hatch','enter');operate(g,'return','enter');
      assert.equal(g.view().flags.taken[i],false);
      collect(g);n--;
      assert.equal(g.view().evidence.length,3-n);
    }
  }
  for(let i=3;i<=7;i++) operate(g,'next','enter');
  assert.deepEqual(g.view().missing,[]);
  assert.ok(g.view().done);
  ending(g,'witness');
});

test('终章任缺一件都不能申请，落闸前可离开，重新来时必须重新复核',()=>{
  for(const miss of [2,4,6]) {
    const g=to(7,[2,4,6].filter(i=>i!==miss));
    main[7](g);
    assert.deepEqual(g.view().missing,[miss]);
    fail(g,'desk','plan-witness','missing');
    operate(g,'desk','plan-seal');
    operate(g,'back','enter');operate(g,'next','enter');
    assert.equal(g.view().pending,null);
    fail(g,'desk','confirm','unavailable');
  }
});

test('任意起角、正反绕线与长绳。短档、跳角、重压、提前闭合可恢复',()=>{
  const base=to(1).save();
  for(let a=0;a<5;a++) for(const sign of [-1,1]) {
    const g=world.load(base);
    operate(g,'gauge','inc');
    for(let k=0;k<=5;k++) operate(g,'v'+world.survey.mod(a+sign*k,5),'attach');
    assert.ok(g.view().done);
    operate(g,'gauge','star');
    for(let k=0;k<=5;k++) operate(g,'v'+world.survey.mod(a+2*sign*k,5),'attach');
    assert.ok(g.view().opened);
  }
  const g=world.load(base);
  operate(g,'v0','attach');fail(g,'v1','attach');operate(g,'gauge','inc');
  fail(g,'v2','attach');operate(g,'v1','attach');
  fail(g,'v0','attach');fail(g,'v1','attach');fail(g,'gauge','inc');
  operate(g,'v2','undo');operate(g,'gauge','unroll');g.reset();main[1](g);
});

test('两圈和三圈游针的所有达标顺序、带针中途撤回与反向复验',()=>{
  const base=to(2).save();
  const routes=[[1,2],[2,1],[3,4],[4,3]];
  const deltas=[-1,1,-2,2];
  let count=0;
  for(let n=2;n<=3;n++) for(let i=0;i<4**n;i++) {
    const ids=Array.from({length:n},(_,j)=>Math.floor(i/4**j)%4);
    if(!ids.some(i=>i<2)||!ids.some(i=>i>=2)||ids.reduce((v,k)=>v+deltas[k],0)!==1) continue;
    const g=world.load(base);
    ids.forEach(k=>loop(g,...routes[k]));
    operate(g,'pin0','test');assert.equal(g.view().done,true);count++;
    const k=i%4;
    loop(g,...routes[k]);loop(g,...routes[k^1]);operate(g,'pin0','test');
    assert.ok(g.view().opened);
  }
  assert.equal(count,8);
  const g=world.load(base);
  fail(g,'pin1','seat');operate(g,'pin0','lift');operate(g,'pin1','seat');
  fail(g,'pin1','seat');fail(g,'pin3','seat');fail(g,'pin0','dock');
  operate(g,'pin0','cancel');
  for(let i=0;i<3;i++) loop(g,1,2);
  fail(g,'pin0','test');fail(g,'pin0','lift','unavailable');
  operate(g,'pin0','undo');operate(g,'pin0','blank');main[2](g);
  loop(g,2,1);loop(g,2,1);fail(g,'pin0','test');
  operate(g,'pin0','undo');loop(g,1,2);operate(g,'pin0','test');
});

test('两条分流可换，超平行而不对称的护轨仍须调整',()=>{
  const g=to(3);
  operate(g,'lever0','dec',4);operate(g,'lever1','inc',2);operate(g,'lever2','dec',4);
  fail(g,'brake','test');
  operate(g,'lever2','inc');operate(g,'brake','test');
  assert.ok(g.view().done);
});

test('两套骑缝奇偶解、两向拓印，进错壁格能沿原路撤一步',()=>{
  const before=to(4).save();
  for(const list of [[3,0],[1,2,4],[2,4,1]]) for(const route of [[1,2],[2,1]]) {
    const g=world.load(before);
    operate(g,'n2','flip',2);
    for(const i of list) operate(g,'n'+i,'flip');
    fail(g,'b3','bind');operate(g,'b1','bind');
    operate(g,'hub','paper');travel(g,'n0');travel(g,'hub');
    assert.deepEqual(g.view().mechanism.trip,['hub']);
    travel(g,'n'+route[0]);travel(g,'b1');travel(g,'n'+route[1]);
    operate(g,'hub','rub');assert.ok(g.view().opened);
    sameCheckpoint(g);
  }
});

test('七种量链解均可封口，手持和挂错可恢复',()=>{
  const base=to(5).save();
  const groups=[['铜','灰纸'],['铜','灰胶'],['铜','麻桐纸'],['铜','麻桐胶'],['铜','麻灰铁'],['铜','桐灰瓷'],['麻灰','铜铁']];
  for(const [a,b] of groups) {
    const g=world.load(base);
    const rest=world.config.spoolNames.filter(t=>!(a+b).includes(t)).join('');
    feed(g,[a,b,rest]);operate(g,'rack','test');assert.ok(g.view().done);
  }
  const g=world.load(base);
  operate(g,'rack','take7');fail(g,'rack','take6','unavailable');
  operate(g,'ring0','hang');assert.match(g.view().instrument.lines[1],/多 3 孔/);
  operate(g,'ring0','remove7');operate(g,'rack','take0');operate(g,'rack','put');main[5](g);
});
test('二十五组投影接头只有正确那组可压合，翻片次序符合反射',()=>{
  const base=to(6).save();
  let count=0;
  for(let j=0;j<5;j++) for(let k=0;k<5;k++) {
    const g=world.load(base);
    if(j) operate(g,'ruler','inc',j);
    if(k) operate(g,'comb','inc',k);
    travel(g,'joint');
    const result=g.use('joint','test');
    assert.equal(result.ok,j===2&&k===3);
    if(!result.ok) continue;
    count++;operate(g,'film','cw');operate(g,'film','flip');operate(g,'film','lift');
    assert.ok(g.view().opened);
  }
  assert.equal(count,1);
});
test('交接环双向及多圈，六种异印，遮盖、折返、重印、错夹与回头验计',()=>{
  const base=to(7).save();
  const positions=new Set();
  for(const turns of [-2,-1,1,2]) for(const first of [0,1,2]) for(const foil of [0,1,2]) if(first!==foil) {
    const g=world.load(base);
    operate(g,'stamp','ink'+first);
    for(let i=0;i<Math.abs(turns);i++) operate(g,turns>0?'plus':'minus','cross');
    operate(g,'stamp','copy');
    operate(g,'spur','enter');operate(g,'foil','ink'+foil);operate(g,'foil','verify');operate(g,'return','enter');
    assert.equal(g.pose().wind,turns);
    clip(g);positions.add(g.view().mechanism.single);
    operate(g,'counter','paper');fail(g,'counter','check');
    operate(g,turns>0?'minus':'plus','cross');operate(g,'counter','check');
    assert.ok(g.view().opened);sameCheckpoint(g);
  }
  assert.equal(positions.size,3);
  const g=world.load(base);
  operate(g,'stamp','ink0');operate(g,'plus','cross');operate(g,'minus','cross');
  fail(g,'stamp','copy');operate(g,'plus','cross');operate(g,'stamp','copy');
  operate(g,'stamp','ink0');fail(g,'stamp','copy');
  operate(g,'minus','cross');operate(g,'stamp','copy');
  operate(g,'spur','enter');operate(g,'foil','ink0');fail(g,'foil','verify');
  operate(g,'foil','ink2');operate(g,'foil','verify');operate(g,'foil','ink1');
  operate(g,'return','enter');fail(g,'desk','file');
  operate(g,'spur','enter');operate(g,'foil','verify');operate(g,'return','enter');
  if(g.view().instrument.readings.ok) operate(g,'desk','inc');
  fail(g,'desk','file');clip(g);
});
test('未知输入、非法存档、远程触发、可变副本和读档原子性',()=>{
  const g=world.create();
  assert.equal(g.use('target','test').code,'far');
  for(const a of [null,{}, {type:'move',forward:Infinity},{type:'turn',radians:NaN},{type:'move',right:3},{type:'use',id:'__proto__',verb:'enter'}])
    assert.equal(g.dispatch(a).ok,false);
  const x=g.snapshot();x.clear.fill(true);
  const v=g.view();v.mechanism.front=0;v.flags.clear.fill(true);
  assert.equal(g.view().done,false);assert.equal(g.view().mechanism.front,-2);
  for(const mutate of [
    x=>x.id='other',x=>x.version=0,x=>x.pose.p.x=1,x=>x.pose.yaw=NaN,x=>x.pose.room='r7',
    x=>x.actions.push(['u','next','enter']),x=>x.actions.push(['u','stamp','copy']),
    x=>x.actions.push(['w',1]),x=>x.actions.push(['t','b1']),x=>x.actions.push(['u','front','test']),
  ]) {
    const save=g.save();mutate(save);assert.throws(()=>world.load(save));
  }
  assert.throws(()=>world.load('{'));assert.throws(()=>world.load(null));
  assert.equal(g.view().done,false);
  fail(g,'front','test','unavailable');
  operate(g,'front','dec',2);fail(g,'front','dec','stop');g.reset();main[0](g);
});
