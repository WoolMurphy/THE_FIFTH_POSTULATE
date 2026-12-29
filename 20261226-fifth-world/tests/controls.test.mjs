// 最小 DOM 测试替身复用真实 app、样片柜与图板，检查可见操作、事件和读数。
// 不模拟布局、光栅化、系统存储策略、浏览器合成事件或移动端手势。
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,Script} from 'node:vm';
import world from '../index.mjs';
import {complete,operate,ending,to,travel} from './routes.mjs';

const read=p=>readFileSync(new URL('../demo/'+p,import.meta.url),'utf8');
const scripts=['materials.js','diagrams.js','extras.js','closing.js','cabinet.js','app.js'].map(f=>new Script(read(f),{filename:f}));
const markup=read('index.html');
class Element {
  constructor(tag='div') {
    this.tag=tag;this.children=[];this.dataset={};this.attrs={};this.handlers={};
    this.scrollTop=0;this.hidden=false;this.isConnected=true;
    this.parentElement={scrollTop:0};this.classList={add:()=>{}};
    this._text='';this.lettering=[];
  }
  set textContent(t) {this._text=String(t);this.children=[];}
  get textContent() {return this._text+this.children.map(o=>o.textContent).join('');}
  append(el) {
    const old=this.children.indexOf(el);if(old!==-1)this.children.splice(old,1);
    this.children.push(el);el.parentElement=this;
  }
  insertBefore(el,other) {this.children.splice(this.children.indexOf(other),0,el);el.parentElement=this;}
  contains(el) {return this===el||this.children.some(q=>q.contains(el));}
  replaceChildren() {this.textContent='';}
  getBoundingClientRect() {return {width:362,height:235,left:0,top:0};}
  getContext() {
    this.lettering=[];
    const lettering=this.lettering;
    return new Proxy({}, {get(target,key) {
      if(Object.hasOwn(target,key)) return target[key];
      return (...args)=>{
        if(key==='fillText') lettering.push(String(args[0]));
        for(const x of args) if(typeof x==='number') assert.ok(Number.isFinite(x),String(key)+' 坐标无效');
      };
    }});
  }
  setAttribute(key,value) {this.attrs[key]=value;}
  addEventListener(name,fn) {(this.handlers[name]??=[]).push(fn);}
  dispatch(name,e={}) {for(const fn of this.handlers[name]??[]) fn(e);}
  showModal() {this.open=true;}
  close() {this.open=false;this.dispatch('close');}
  focus() {}
  click() {assert.ok(!this.disabled&&!this.hidden,'不可点 '+this.textContent);this.onclick?.();this.dispatch('click');}
  find(fn) {if(fn(this))return this;for(const n of this.children){const q=n.find(fn);if(q)return q;}}
  querySelector(tag) {return this.find(n=>n.tag===tag);}
}
function screen(from,copies) {
  const nodes=Object.fromEntries([...markup.matchAll(/<([a-z][a-z0-9]*) [^<>]*?\bid="([^"]+)"[^>]*>/g)].map(([tag,name,id])=>{
    const el=new Element(name);el.hidden=tag.includes(' hidden');return [id,el];
  }));
  const el=id=>{assert.ok(nodes[id],id+' 缺少元素');return nodes[id];};
  if(copies) el('copies').textContent=JSON.stringify(copies);
  const doc=Object.assign(new Element(),{getElementById:el,createElement:t=>new Element(t),
    createTextNode:s=>{const n=new Element('#text');n.textContent=s;return n;}});
  const autoKey='FP.world.20261226.auto.1';
  const data=new Map();
  if(from)data.set(autoKey,from.serialize());
  let v,frame,tags;
  const demo={cover(){},createScene:()=>({draw(value,showTags=true){v=value;tags=showTags;}})};
  const box=createContext({FP:{world:{...world,demo}},window:new Element(),document:doc,
    localStorage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)},
    requestAnimationFrame:f=>(frame=f,1),cancelAnimationFrame:()=>{frame=null;},
    setTimeout:f=>{f();return 1;},clearTimeout:()=>{}});
  for(const script of scripts) script.runInContext(box);
  const hit=id=>el(id).click();
  const choose=(id,text)=>{
    const b=el(id).find(n=>n.tag==='button'&&!n.hidden&&(typeof text==='string'?n.textContent===text:text.test(n.textContent)));
    assert.ok(b,String(text)+' 未出现于 '+id+' / '+el(id).textContent);
    b.click();
  };
  const modal=()=>!!el('modal').open;
  const close=()=>{if(modal())hit('close');};
  const key=code=>doc.dispatch('keydown',{code,preventDefault(){}});
  const walk=(code,frames)=>{
    key(code);for(let i=0;i<frames;i++) frame(20+i*46);doc.dispatch('keyup',{code});
  };
  const here=()=>world.load(data.get(autoKey));
  const view=()=>v;
  const scene=()=>world.rooms[v.room];
  const guide=id=>{
    assert.ok(!modal());
    if(el('map').hidden) hit('map-toggle');
    const index=v.objects.findIndex(o=>o.id===id);
    assert.ok(index!==-1,id+' 不在 '+v.room);
    el('destinations').children[index].click();
    assert.equal(el('selected').textContent,v.objects[index].name);
    return {ok:true};
  };
  const push=verb=>{
    const target=el('verbs').children.find(n=>n.dataset.verb===verb);
    assert.ok(target,'未出现 '+verb+' '+el('selected').textContent);
    target.click();
  };
  const use=(id,verb)=>{
    assert.ok(!modal());
    assert.equal(el('selected').textContent,v.objects.find(o=>o.id===id).name);
    push(verb);
    if(verb==='attach'&&id!=='desk') assert.equal(modal(),false,'挂线不应打开附页');
    const ok=!v.last||v.last.ok;
    const result={ok,text:v.last.text};
    close();return result;
  };
  hit(from?'resume':'begin');
  return {el,hit,choose,close,key,walk,modal,here,view,scene,guide,push,use,stored:()=>[...data.keys()],tags:()=>tags};
}

test('收起夹板时可行走和转身，展开时不代按机关，不把界面写进关卡',()=>{
  const d=screen();
  d.guide('slab');
  const before=d.here().serialize();
  d.key('KeyV');
  assert.equal(d.tags(),false);assert.equal(d.el('game').dataset.sight,'clear');
  d.key('KeyE');
  assert.equal(d.tags(),true);assert.equal(d.modal(),false);
  assert.equal(d.here().serialize(),before);
  d.hit('sight');d.walk('ArrowLeft',3);
  assert.equal(d.tags(),false);assert.notEqual(d.here().serialize(),before);
  const yaw=d.view().pose.yaw;
  d.key('Escape');assert.equal(d.tags(),true);
  assert.equal(d.view().pose.yaw,yaw);
  d.key('KeyM');d.key('KeyV');
  assert.equal(d.tags(),false);assert.equal(d.el('map').hidden,true);
  d.key('KeyM');assert.equal(d.el('map').hidden,false);
  d.hit('map-close');assert.equal(d.tags(),true);
  d.key('KeyV');d.key('KeyR');assert.equal(d.modal(),true);
  assert.equal(d.tags(),true);
});

test('复测夹板 · 真实注册的按钮完成八章与全部夹层，两个 attach 各归其位，附页与结局相容',()=>{
  const d=screen();
  for(let ch=0;ch<8;ch++) {
    if(ch===1) assert.equal(d.el('chapter-title').textContent,'直角工间');
    complete(d,ch);
    if(ch===4) {
      operate(d,'hatch','enter');operate(d,'drive','enter');
      d.key('KeyH');assert.match(d.el('modal-title').textContent,/传印间/);d.close();
      operate(d,'C','belt-S0');operate(d,'S2','belt-C');
      for(let i=0;i<4;i++) operate(d,'B'+i,'press');
      travel(d,'C');d.push('print');
      assert.equal(d.el('modal-title').textContent,world.story.relay.title);d.close();
      operate(d,'return','enter');operate(d,'return','enter');
    }
    if(ch===1) assert.equal(d.el('chapter-title').textContent,'第五面墙');
    if(ch===3) operate(d,'brake','fold');
    if(ch<7) operate(d,'next','enter');
  }
  travel(d,'desk');d.push('attach');
  assert.equal(d.el('modal-title').textContent,world.story.addendum.title);
  assert.match(d.el('modal-body').textContent,/秦苹/);
  d.choose('modal-actions','夹入随身卷');
  d.push('plan-witness');
  assert.ok(d.modal());
  d.choose('modal-actions','暂缓');
  assert.equal(d.view().pending,null);
  ending(d,'witness');
  const result=d.here().view();
  assert.equal(result.ending.id,'witness');
  assert.equal(result.inventory.length,16);
  assert.ok(result.addendum&&result.anglePaper);
  d.key('KeyE');d.choose('modal-actions','另开落闸前副本');
  assert.equal(d.here().view().ending,null);
});
test('放大的工间图板 · 可挂线和撤扣，四跨前只画亲手量过的角',()=>{
  const d=screen(to(1));
  assert.deepEqual(d.view().objects.filter(o=>o.kind==='pin').map(o=>o.name),['墨','尺','锯','刨','钉'].map(s=>'接角 · '+s));
  operate(d,'gauge','inc');
  for(const [j,i] of [2,1,0,4,3,2].entries()) {
    travel(d,'v'+i);d.key('KeyI');
    d.choose('modal-actions',j===0?'在这角挂线':j===5?'接回起角':'在这角压线');
    const letters=d.el('meter').lettering.filter(t=>world.config.corners.includes(t));
    assert.equal(letters.length,Math.min(5,j+1));
    assert.equal(d.el('chapter-title').textContent,j<4?'直角工间':'第五面墙');
    assert.equal(d.view().displayTitle,j<4?'直角工间':'第五面墙');
    if(j===4) assert.match(d.el('message-text').textContent,/锯.*刨/);
    d.close();
  }
  assert.ok(d.here().view().done);
});
test('随身工具 · 遮钉、移动、指归、放大量尺、旧拓本与九台样片的交互',()=>{
  const d=screen(to(4));
  d.key('KeyG');assert.equal(d.view().survey.hidden,true);
  d.walk('KeyW',6);d.key('KeyG');
  assert.ok(d.here().view().survey.aim);
  d.key('KeyR');assert.match(d.el('modal-body').textContent,/指痕/);d.close();
  operate(d,'back','enter');travel(d,'brake');
  d.push('fold');d.choose('modal-actions','放进延长镜');
  d.choose('modal-body','8 节');assert.match(d.el('modal-body').textContent,/0\.00019/);
  d.choose('modal-body','短水管');d.choose('modal-body','停在交点');
  assert.match(d.el('modal-body').textContent,/正好相交/);d.close();
  const saved=d.here().serialize();
  for(const id of ['01','06','08','09','11','14','16','17','18']) {
    d.key('KeyJ');d.choose('modal-actions','样片柜');
    d.choose('modal-body',new RegExp('样片 '+id));
    for(const label of ({'01':['留一道旧影','立起'],'06':['跑外圈','跑甲路','切换跑向','跑乙路'],
      '09':['松右脚','松左脚','退回上一步'],'11':['换检修窗'],
      '17':['乙绕左一周','换纸缝','试提吊篮'],'18':['留一道旧影','共端挡','翻转两脚','扣上角模']})[id]??[]) d.choose('modal-body',label);
    d.choose('modal-body','翻第一张');d.choose('modal-body','翻第二张');d.close();
  }
  d.key('KeyJ');d.choose('modal-actions','样片柜');
  d.choose('modal-body',/两杆分路/);d.choose('modal-body','六');d.choose('modal-body','曲率 −¼');
  assert.match(d.el('modal-body').textContent,/贴圈/);
  assert.equal(d.here().serialize(),saved);
});
test('制作走查 · 内置十份临时存档，不写入正篇、手动槽和结局留底',()=>{
  const compiled=read('../PLAY.html');
  const copies=JSON.parse(compiled.match(/<script type="application\/json" id="copies">([^<]+)<\/script>/)[1]);
  assert.equal(Object.keys(copies).length,10);
  for(const [key,save] of Object.entries(copies)) {
    assert.deepEqual(save,JSON.parse(read('../examples/checkpoints/'+key+'.json')));
  }
  const d=screen(to(2),copies);
  const original=d.here().serialize(),keys=d.stored();
  d.hit('home');d.hit('cover-files');d.choose('modal-body',/制作组/);
  d.choose('modal-body',/传印间/);
  assert.equal(d.scene().id,'relay');
  operate(d,'C','belt-S1');
  d.hit('files');d.choose('modal-body','另选试档');
  d.choose('modal-body',/落闸前/);
  ending(d,'witness');
  assert.equal(d.view().ending.id,'witness');assert.deepEqual(d.stored(),keys);
  assert.equal(d.here().serialize(),original);
  d.hit('home');d.hit('resume');assert.equal(d.scene().id,'r2');
  assert.equal(d.here().serialize(),original);
});
