// 从项目根目录运行 node review/trial.mjs。本脚本只接触公开的玩家黑箱。
// token 为物件:动作:动作。每次先走近，动作前的 ! 表示预计被拒绝。
// 编号按试走顺序从 1 数，入口校线厅在内。黑箱的 chapter 字段从 0 数。
import { openKit } from '../tests/field-kit.mjs';
const k = openKit();
const look = () => k.look();
let checks = 0;
function check(condition, reason) {
  if (!condition) throw Error(reason+' / '+look().title+' / '+look().last);
  checks++;
}
function same(actual, expected, name) {
  check(JSON.stringify(actual)===JSON.stringify(expected), name);
}
function act(seq) {
  for (const token of seq.trim().split(/\s+/).filter(Boolean)) {
    const [id,...verbs] = token.split(':');
    const [near] = k.go(id);
    check(near,'走近 '+id);
    for (const item of verbs) {
      const fail = item.startsWith('!');
      const v = fail ? item.slice(1) : item;
      const entry = look().panel.find(r=>r[0]===id);
      check(entry && entry[3].split(/\s+/).some(x=>x.startsWith(v+'=')), '缺少动作 '+id+' '+v);
      const [ok,msg] = k.press(id,v);
      check(ok===!fail, id+' '+item+' '+msg);
    }
  }
}
function back(slot) { k.load(slot); }
function ready(n) { check(look().chapter===n-1 && look().done, '第'+n+'章验收'); }
function unlocked(n) { ready(n); check(look().opened, '第'+n+'章夹层'); }
function meter(text) { check(look().meters.some(x=>x.includes(text)), '读数应包含 '+text); }

// 入口校线厅。每次进夹层都核对首次入袋和重复查阅。
const startSlot=k.store();
const first='front:inc:inc rear:dec:dec:dec target:test';
act('slab:read note:read '+first);
ready(1);
function collect(n) {
  unlocked(n);
  const count = look().bag.length;
  act('hatch:enter record:read');
  check(look().bag.length===count+1,'夹层取件');
  act('record:read');
  check(look().bag.length===count+1,'夹层重复取件');
  act('return:enter');
}
const knotSlot=k.store();
act('knot:inc:inc:lock');
collect(1);
act('next:enter');
act('note:read');

// 第五面墙。两类闭线各试全部起点和两个方向。
function steps(start,step) {return Array.from({length:6},(_,j)=>'v'+((start+step*j+20)%5)+':attach').join(' ');}
const plainSlot=k.store();
for (const d of [1,-1]) for(let i=0;i<5;i++) {
  back(plainSlot);
  act('gauge:inc '+steps(i,d));
  ready(2);
}
back(plainSlot);
act('v0:attach v1:!attach gauge:inc v1:attach v0:!attach v2:attach v3:attach v4:attach v0:attach');
ready(2);
const starSlot=k.store();
for(const d of [-2,2]) for(let i=4;i>=0;i--) {
  back(starSlot);act('gauge:star '+steps(i,d));unlocked(2);
}
collect(2);
act('next:enter');
act('note:read');

// 不可靠的指南针。符号按针偏转记，逆时针为正。
function coils(...turns) {
  return turns.map(d=>{
    const [a,b] = ({'-1':[1,2],'1':[2,1],'-2':[3,4],'2':[4,3]})[d];
    return 'pin0:lift pin'+a+':seat pin'+b+':seat pin0:dock';
  }).join(' ');
}
const coilSlot=k.store();
for(const turns of [[-1,2],[2,-1],[1,2,-2],[1,-2,2],[2,1,-2],[2,-2,1],[-2,1,2],[-2,2,1]]) {
  back(coilSlot);
  act(coils(...turns)+':test');
  ready(3);
}
const needleSlot=k.store();
for(const d of [-1,1,-2,2]) {
  back(needleSlot);
  act(coils(d,-d)+':test');
  unlocked(3);
}
collect(3);
act('next:enter note:read');

// 永不相遇。分流对调和三根轨各转半圈的等价操作。
function dial(id, amount) { return id + (amount>0 ? ':inc' : ':dec').repeat(Math.abs(amount)); }
function rails(a,b,c) {return [a,b,c].map((n,i)=>dial('lever'+i,n)).join(' ');}
const railSlot=k.store();
for(const [a,b] of [[8,4],[4,8]]) for(const da of [12,0]) for(const db of [12,0]) for(const dc of [12,0]) {
  back(railSlot);
  act(rails(a+da,b-2+db,-3+dc)+' brake:test');
  ready(4);
}
const cupSlot=k.store();
act('cup:inc:inc:pour');
collect(4);
act('next:enter note:read');

// 无限档案馆。两组基本解共八种顺序，角拓可正反绕行。
const archiveSlot=k.store();
function flips(order) { return Array.from(order,n=>'n'+n+':flip').join(' '); }
for(const order of ['03','30','124','142','214','241','412','421']) {
  back(archiveSlot);
  act(flips(order)+' b2:!bind');
  check(!look().done,'错误装订');
  act('b1:bind');
  ready(5);
}
const hubSlot=k.store();
for(const loop of ['n1 b1 n2','n2 b1 n1']) {
  back(hubSlot);
  act('hub:paper '+loop+' hub:rub');
  unlocked(5);
}
collect(5);
act('next:enter note:read');

// 世界的边缘。卷号为从麻到胶依次 0 至 7，斜线分隔三圈。
const ringSlot=k.store();
function chains(s) {
  const groups=s.split('/');
  const order=groups.join('');
  check([...order].sort().join('')==='01234567','八卷分配');
  return groups.flatMap((group,i)=>Array.from(group,n=>'rack:take'+n+' ring'+i+':hang')).join(' ');
}
for(const rolls of ['3/26/01457','3/27/01456','3/016/2457','3/017/2456','3/025/1467','3/124/0567','02/35/1467']) {
  back(ringSlot);
  act('ring0:measure ring1:measure ring2:measure '+chains(rolls)+' rack:test');
  ready(6);
}
const beaconSlot=k.store();
// 试放前只读档位。第四杆起于第五档，翻面后第五杆起于第一档。
for(const [stage,start,target] of [[4,5,3],[5,1,4]]) {
  for(let rank=1;rank<=5;rank++) {
    back(beaconSlot);
    if(stage===5) act('beacon:dec:dec:lock');
    act(dial('beacon',rank-start));
    const hint=look().meters.at(-1);
    check(hint.includes('预置') && !/靠里|靠外|还差一截|走过了/.test(hint),'试放前不提示误差');
    act('beacon:'+(rank===target?'lock':'!lock'));
    if(rank!==target) {
      check(look().last.includes(rank<target?'靠里':'靠外'),'错档提示方向');
      same(look().meters.at(-1),hint,'试放失败不移动灯位');
    } else {
      meter(stage===4?'预置第五杆':'全部落销');
    }
    same(look().opened,stage===5 && rank===target,'两杆都对才开门');
  }
}
back(beaconSlot);
act('beacon:!inc:!lock:dec:!lock:dec:dec:!lock:inc:lock');
act('beacon:!dec:!lock:inc:inc:!lock:inc:lock');
collect(6);
act('next:enter note:read');

// 另一种直线。逐一核对二十五对，并保留初次逐台试的走法。
const plotSlot=k.store();
for(let a=1;a<=5;a++) for(let b=1;b<=5;b++) {
  back(plotSlot);
  act(dial('ruler',a-2)+' '+dial('comb',b-1)+' ruler:read comb:read joint:'+(a===4&&b===4?'test':'!test'));
  check(look().done===(a===4&&b===4),'铰座'+a+' 支钉'+b);
}
back(plotSlot);
act('ruler:read comb:read:inc:read ruler:read:inc comb:inc:read ruler:read:inc comb:inc:read ruler:read joint:test');
ready(7);
const filmSlot=k.store();
act('film:flip:ccw:lift');
collect(7);
act('next:enter note:read');

// 第五条公设。只靠当前可读的纸序和形状定位异印。
const finalSlot=k.store();
check(look().task.includes('同一台') && !look().task.includes('异印单列'),'交接按工位归档');
function closed(title) {
  check(look().task.includes(title) && !look().task.includes('选处置方案'),'结束后更新任务');
  check(!look().extra,'结束后隐藏未完夹层提示');
}
function imprint(a,b,dir) {
  return 'stamp:ink'+a+' '+dir+':cross stamp:copy spur:enter foil:ink'+b+':verify return:enter';
}
function positions() {
  const marks=look().meters.find(line=>line.startsWith('夹板')).match(/〔?(圆|方|三角)〕?/g);
  check(marks.length===3,'夹板纸数');
  const selected=marks.findIndex(s=>s.startsWith('〔'));
  const symbols=marks.map(v=>v.replace(/[〔〕]/g,''));
  const unique=symbols.findIndex((s,i)=>symbols.indexOf(s)===i&&symbols.lastIndexOf(s)===i);
  check(selected>=0&&unique>=0,'单夹与异印可辨');
  return [selected,unique];
}
function file() {
  const [sel,dst]=positions();
  act(dial('desk',dst-sel)+':file');
  ready(8);
}
const distributions=[0,0,0];
for (const dir of ['minus','plus']) for (const a of [2,1,0]) for (const b of [2,1,0]) if(a!==b) {
  back(finalSlot);
  act(imprint(a,b,dir));
  const [,unique]=positions();
  distributions[unique]++;
  for(const j of [0,1,2]) if(j!==unique) {
    act(dial('desk',j-positions()[0])+':!file');
    check(!look().done,'误夹也归档');
  }
  file();
}
act('counter:paper minus:cross counter:check');
collect(8);
same(look().bag.length,16,'普通文书与夹层文书总数');
const endingSlot=k.store();
for (const [key,title] of [['seal','封井留卷'],['publish','开卷撤站'],['witness','留设复测点']]) {
  back(endingSlot);
  act('desk:plan-'+key+':cancel');
  check(!look().ending,'取消 '+title);
  act('desk:plan-'+key);
  check(!look().ending,'尚未确认 '+title);
  act('desk:confirm');
  same(look().ending,title,'确认 '+title);
  closed(title);
}

// 空背包独立通关，无夹层、无文书，随后从交接室逆行补三件。
back(startSlot);
act(first+' next:enter gauge:inc '+steps(0,1));
act('next:enter '+coils(-1,2)+':test next:enter '+rails(4,6,-3)+' brake:test');
act('next:enter '+flips('03')+' b1:bind next:enter '+chains('3/26/01457')+' rack:test');
act('next:enter ruler:inc:inc comb:inc:inc:inc joint:test');
ready(7);
act('next:enter '+imprint(0,1,'plus'));
file();
check(look().bag.length===0,'空背包归档');
const noPapers=k.store();
for(const [key,title] of [['seal','封井留卷'],['publish','开卷撤站']]) {
  back(noPapers);
  act('desk:plan-'+key+':confirm');
  same(look().ending,title,'普通处置允许空背包');
  closed(title);
}
back(noPapers);
const required=['并号图覆片','两张领牌底联','双针复验联'];
function checkMissing(from) {
  act('desk:!plan-witness');
  const remaining=required.filter(title=>look().last.includes(title));
  same(remaining,required.slice(from),'缺件单');
  check(!look().ending,'缺件阻止落闸');
}
checkMissing(0);
act('back:enter film:flip:ccw:lift');collect(7);
act('next:enter');checkMissing(1);
act('back:enter back:enter back:enter hub:paper n1 b1 n2 hub:rub');collect(5);
act('next:enter next:enter next:enter');checkMissing(2);
act('back:enter back:enter back:enter back:enter back:enter '+coils(1,-1)+':test');collect(3);
act('next:enter next:enter next:enter next:enter next:enter');
same([...look().bag].sort(),[...required].sort(),'只补三件');
act('desk:plan-witness:confirm');
same(look().ending,'留设复测点','只补三件可申请');
closed('留设复测点');

// 八章做一半时和八处夹层做一半时分别复位。已收文书及通行凭据应保留。
for(const [slot,op] of [
  [startSlot,'front:inc:inc'],[plainSlot,'gauge:inc v0:attach'],
  [coilSlot,coils(1)],[railSlot,'lever1:inc'],
  [archiveSlot,'n0:flip'],[ringSlot,'rack:take0'],
  [plotSlot,'comb:read'],[finalSlot,'stamp:ink0 plus:cross'],
  [knotSlot,'knot:inc:inc'],[starSlot,'gauge:star v0:attach v2:attach'],
  [needleSlot,coils(1)],[cupSlot,'cup:inc'],
  [hubSlot,'hub:paper n1 b1'],[beaconSlot,'beacon:dec:dec:lock:inc'],
  [filmSlot,'film:flip'],[noPapers,'counter:paper plus:cross']
]) {
  back(slot);
  const before=look();
  act(op);
  check(JSON.stringify(before.meters)!==JSON.stringify(look().meters),'复位前有进度');
  const partial=look().meters;
  const resume=k.store();
  check(k.reset()[0],'本间复位');
  const after=look();
  for(const key of ['meters','done','opened','bag']) same(after[key],before[key],'复位 '+key);
  back(resume);
  same(look().meters,partial,'读档恢复半成品');
}

// 根据实际止挡，逐齿验证入门题全部 9×9 组合。居中时前孔升二、后孔降三。
for(let f=-2;f<=6;f++) for(let r=-7;r<=1;r++) {
  back(startSlot);
  const exact=f===2 && r===-3;
  act(dial('front',f)+' '+dial('rear',r)+' target:'+(exact?'test':'!test'));
  same(look().done,exact,'两孔判定');
}
back(startSlot);
act('front:inc:inc target:!test');
meter('后孔遮光');
act('rear:dec:dec:dec target:test');ready(1);
back(starSlot);
act('gauge:star v0:attach v2:attach');
check(!look().last.includes('拐尺贴合'),'备用绳不应报直角尺');

// 一至三圈所有带方向的走法。总和对了但只走小环时不可验收。
const signs=[-2,-1,1,2];
let accepted=0;
function probeNeedle(turns) {
  if(turns.length>0) {
    back(coilSlot);
    const valid=turns.reduce((a,b)=>a+b,0)===1 && new Set(turns.map(Math.abs)).size===2;
    act(coils(...turns)+(valid?':test':':!test'));
    same(look().done,valid,'验针 '+turns);
    if(look().done) accepted++;
  }
  if(turns.length<3) for(const sign of signs) probeNeedle([...turns,sign]);
}
probeNeedle([]);
same(accepted,8,'两种短解和六种长解');
back(coilSlot);
act('pin0:lift pin1:seat pin3:!seat pin0:cancel '+coils(-1,2)+':test');
ready(3);
back(needleSlot);
act(coils(1,1)+':!test:blank '+coils(1,-1)+':test');
unlocked(3);

// 三种不共远端的候选护轨，两侧的测脚读数互换。
back(railSlot);
act(rails(4,6,-2)+' brake:!test');meter('后近');
act('lever2:dec');meter('相等');
act('lever2:dec brake:!test');meter('前近');
act('lever2:inc brake:test');ready(4);
back(archiveSlot);
for(const [,name] of look().panel.filter(p=>/^b[0-4]$/.test(p[0]))) {
  meter(name.split(' · ').at(-1));
}
for(let mask=0;mask<32;mask++) {
  back(archiveSlot);
  const order=[0,1,2,3,4].filter(n=>mask & (1<<n)).join('');
  const ok=order==='03'||order==='124';
  act(flips(order)+' b1:'+(ok?'bind':'!bind'));
  same(look().done,ok,'五库奇偶 '+mask);
}
back(hubSlot);
act('hub:paper n0 b0 n1 hub:!rub:paper n1 b1 n2 hub:rub');
unlocked(5);
back(ringSlot);
act('rack:take4 ring0:hang');meter('多 1 孔');
act('ring0:remove4');meter('缺 4 孔');
act('rack:take6:put '+chains('3/26/01457')+' rack:test');
ready(6);
back(plotSlot);
act('ruler:read comb:read:inc');meter('直线图 · 未取样');
act('ruler:inc');meter('角尺图 · 未取样');

// 重打、同形、提前核实、折返及反向返程。
back(finalSlot);
act('stamp:ink0 plus:cross minus:cross stamp:!copy');
meter('未绕回');
act('plus:cross stamp:copy spur:enter foil:ink0:!verify:ink1:verify return:enter');
act('stamp:ink0:!copy desk:!file');
meter('复印 · 未取');
meter('待核');
act('minus:cross stamp:copy spur:enter foil:verify return:enter');
file();
act('counter:paper minus:cross counter:!check plus:cross counter:!check plus:cross counter:check');
unlocked(8);
back(finalSlot);
act('stamp:ink0 plus:cross spur:enter foil:ink1:!verify return:enter stamp:copy spur:enter foil:verify return:enter');
file();
act('counter:paper plus:cross counter:!check minus:cross minus:cross counter:check');
unlocked(8);
// 拼角纸在轨道验收后可读。比较三个阅读位置的全文，读物不计入收藏。
function hasFold() { return look().panel.some(p=>p[3].includes('fold=')); }
function readFold(id) {
  const before=look();
  act(id+':fold');
  const after=look();
  for(const key of ['bag','meters','done','opened','ending']) same(after[key],before[key],'读拼角纸后保留 '+key);
  check(after.last.includes('第五行') && after.last.includes('塔') && after.last.includes('月'),'拼角纸可读');
  return after.last;
}
back(startSlot);check(!hasFold(),'入站不提前揭示拼角纸');
back(railSlot);check(!hasFold(),'轨道验收前不展示拼角纸');
act('back:enter back:enter back:enter');
check(!hasFold(),'验收前回入口仍不展示拼角纸');
back(cupSlot);
const folded=readFold('brake');
act('back:enter back:enter back:enter');
same(readFold('slab'),folded,'入口拼角纸全文一致');
back(noPapers);
same(readFold('desk'),folded,'无文书归档后可读拼角纸');
back(endingSlot);
same(readFold('desk'),folded,'取齐文书后可读拼角纸');
act('desk:plan-seal:cancel');
same(readFold('desk'),folded,'暂缓处置仍可读拼角纸');
console.log('探灯第四杆与第五杆各五档、拼角纸三处取阅及终局提示均通过。');
console.log('八间工单、八处夹层、十六件文书及三个结局均通过。');
console.log('空背包完成两种普通处置、逐件回取后留点、十六组半途复位和读档均通过。');
console.log('单夹正确位置的次数（左、中、右）',distributions);
console.log('检查通过总数（含操作可用性、走近及反馈）',checks);
