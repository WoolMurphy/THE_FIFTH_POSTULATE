// 纯用户输入的验收路线。没有写入机关状态的后门。
import assert from 'node:assert/strict';
import world from '../index.mjs';
export function travel(g,id) {
  const result=g.guide(id);
  assert.ok(result.ok,'不能抵达 '+g.scene().id+'/'+id+' '+result.text);
  assert.ok(g.view().objects.find(o=>o.id===id)?.near,'未进入交互距离 '+id);
  return result;
}
export function operate(g,id,verb,n=1) {
  travel(g,id);
  let last;
  for(let j=0;j<n;j++) {
    last=g.use(id,verb);
    assert.ok(last.ok,g.scene().id+'/'+id+'/'+verb+' '+last.text);
  }
  return last;
}
export function loop(g,a,b) {
  operate(g,'pin0','lift');
  for(const id of [a,b]) operate(g,'pin'+id,'seat');
  operate(g,'pin0','dock');
}
export function feed(g,tags) {
  for(let j=0;j<tags.length;j++) for(const label of tags[j]) {
    operate(g,'rack','take'+world.config.spoolNames.indexOf(label));
    operate(g,'ring'+j,'hang');
  }
}
export function stamp(g,sign=1,first=0,foil=1) {
  operate(g,'stamp','ink'+first);
  operate(g,sign>0?'plus':'minus','cross');
  operate(g,'stamp','copy');
  operate(g,'spur','enter');
  operate(g,'foil','ink'+foil);
  operate(g,'foil','verify');
  operate(g,'return','enter');
}
export function clip(g) {
  travel(g,'desk');
  const marks=g.view().instrument.readings.marks;
  const next=marks.findIndex((a,i)=>marks.indexOf(a)===i&&marks.lastIndexOf(a)===i);
  assert.notEqual(next,-1);
  for(let n=0;n<3&&g.view().mechanism.single!==next;n++) operate(g,'desk','inc');
  operate(g,'desk','file');
}
export const main=[
  g=>{
    operate(g,'front','inc',2);operate(g,'rear','dec',3);operate(g,'target','test');
  },
  g=>{
    operate(g,'gauge','inc');
    for(const i of [0,1,2,3,4,0]) operate(g,'v'+i,'attach');
  },
  g=>{
    loop(g,1,2);loop(g,4,3);operate(g,'pin0','test');
  },
  g=>{
    operate(g,'lever0','inc',4);operate(g,'lever1','inc',6);operate(g,'lever2','dec',3);
    operate(g,'brake','test');
  },
  g=>{
    operate(g,'n0','flip');operate(g,'n3','flip');operate(g,'b1','bind');
  },
  g=>{
    feed(g,['铜','灰纸','麻桐瓷铁胶']);operate(g,'rack','test');
  },
  g=>{
    operate(g,'ruler','inc',2);operate(g,'comb','inc',3);operate(g,'ruler','read');operate(g,'joint','test');
  },
  g=>{stamp(g);clip(g);}
];
export const secret=[
  g=>{operate(g,'knot','inc',2);operate(g,'knot','lock');},
  g=>{
    operate(g,'gauge','star');
    for(const i of [0,2,4,1,3,0]) operate(g,'v'+i,'attach');
  },
  g=>{loop(g,3,4);loop(g,4,3);operate(g,'pin0','test');},
  g=>{operate(g,'cup','inc',2);operate(g,'cup','pour');},
  g=>{
    operate(g,'hub','paper');
    for(const id of ['n1','b1','n2']) travel(g,id);
    operate(g,'hub','rub');
  },
  g=>{operate(g,'beacon','dec',2);operate(g,'beacon','lock');operate(g,'beacon','inc',3);operate(g,'beacon','lock');},
  g=>{operate(g,'film','flip');operate(g,'film','ccw');operate(g,'film','lift');},
  g=>{operate(g,'counter','paper');operate(g,'minus','cross');operate(g,'counter','check');}
];
export function collect(g) {
  const ch=g.view().chapter;
  operate(g,'hatch','enter');assert.equal(g.scene().id,'a'+ch);
  operate(g,'record','read');assert.equal(g.view().flags.taken[ch],true);
  operate(g,'return','enter');assert.equal(g.scene().id,'r'+ch);
}
export function complete(g,ch,side=true) {
  assert.equal(g.scene().id,'r'+ch);
  operate(g,'note','read');
  main[ch](g);
  assert.ok(g.view().done);
  if(side) {secret[ch](g);assert.ok(g.view().opened);collect(g);}
  return g;
}
export function to(ch,side=false) {
  const g=world.create();
  for(let i=0;i<ch;i++) {
    complete(g,i,side&&(!Array.isArray(side)||side.includes(i)));
    operate(g,'next','enter');
  }
  return g;
}
export function ending(g,id) {
  operate(g,'desk','plan-'+id);
  assert.equal(g.view().pending.id,id);
  operate(g,'desk','confirm');
  assert.equal(g.view().ending.id,id);
}
