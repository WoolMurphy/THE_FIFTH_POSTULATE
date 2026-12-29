import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import w from '../index.mjs';
import '../demo/optics.js';
import '../demo/materials.js';
import '../demo/fixtures.js';
import {to,main,secret,operate,travel,loop} from './routes.mjs';

// 只记录图例实际使用的 2D 指令，以便比较操作前后的可见变化。
function canvas(tag) {
  assert.equal(tag,'canvas');
  const calls=[];
  const el={calls,getContext(type){assert.equal(type,'2d');return g;}};
  const g={canvas:el};
  const check=args=>assert.ok(args.every(Number.isFinite),'图例坐标应为有限数');
  for(const type of ['beginPath','closePath','moveTo','lineTo','arc','ellipse','fillRect','strokeRect','stroke','fill','fillText']) {
    g[type]=(...args)=>{
      check(type==='fillText'?args.slice(1):args);
      if(type==='arc'||type==='ellipse') assert.ok(args[2]>0);
      if(type==='ellipse') assert.ok(args[3]>0);
      if(type==='fillText') assert.ok(typeof args[0]==='string'&&args[0].length);
      if(type.startsWith('fill')) args.push(g.fillStyle);
      if(type.startsWith('stroke')) args.push(g.strokeStyle,g.lineWidth);
      if(type==='fillText') args.push(g.font);
      calls.push([type,...args]);
    };
  }
  for(const type of ['createLinearGradient','createRadialGradient']) {
    g[type]=(...args)=>{
      check(args);
      const stops=[];
      return {type,args,stops,addColorStop(p,color){
        assert.ok(p>=0&&p<=1);
        stops.push([p,color]);
      }};
    };
  }
  return el;
}

const previous=globalThis.document;
before(()=>{globalThis.document={createElement:canvas};});
after(()=>{
  if(previous===undefined) delete globalThis.document;
  else globalThis.document=previous;
});

const {device,key}=w.demo.fixtures;
function plate(v,id) {
  const o=v.objects.find(t=>t.id===id),room=w.rooms[v.room];
  assert.ok(o,v.room+'/'+id);
  const k=key(o,room,v),el=device(o,room,v);
  assert.ok(typeof k==='string'&&k.length>0&&k.length<50,id+' 缓存键');
  assert.ok(el&&el.width===160&&el.height===224,id+' 画幅');
  assert.ok(el.calls.some(t=>t[0]==='fill'||t[0]==='fillRect'));
  return {k,calls:el.calls};
}
function compare(a,b,changed,stable=[]) {
  for(const id of [...changed,...stable]) {
    const x=plate(a,id),y=plate(b,id),expected=changed.includes(id);
    assert.equal(x.k!==y.k,expected,id+' 缓存与实物状态不符');
    assert.equal(JSON.stringify(x.calls)!==JSON.stringify(y.calls),expected,id+' 落笔与实物状态不符');
  }
}

test('图例使用只读视图，八章主件、夹层器件可绘，门户和普通文书回退',()=>{
  const run=w.create();
  for(let i=0;i<8;i++) {
    for(const stage of [null,main[i],secret[i]]) {
      if(stage) stage(run);
      const v=w.survey.deepFreeze(run.view()),room=w.rooms[v.room];
      for(const o of v.objects) {
        if(['door','seam','inscription'].includes(o.kind)||o.id==='note'&&i!==5) {
          assert.equal(device(o,room,v),null);
          assert.equal(key(o,room,v),'');
        } else plate(v,o.id);
      }
    }
    if(i<7) operate(run,'next','enter');
  }
});

test('前孔换向会移动后孔照点与靶纸留影。只调后孔，延长线不动，实光出现',()=>{
  const run=to(0),before=run.view();
  operate(run,'front','inc',2);
  const dark=run.view();
  compare(before,dark,['front','rear','target'],['lamp','knot']);
  operate(run,'rear','dec',3);
  const lit=run.view();
  compare(dark,lit,['rear','target'],['front','lamp']);
  const center=v=>plate(v,'target').calls.filter(([op,x,y])=>op==='arc'&&x===80&&y===84);
  assert.equal(dark.instrument.readings.blocked,true);
  assert.equal(lit.instrument.readings.blocked,false);
  assert.equal(center(lit).length,center(dark).length+1);
  run.reset();
  compare(before,run.view(),[],['front','rear','target']);
});

test('压线保留起角与末扣，撤线还原。外托只在针车到达时接针',()=>{
  const room=to(1);
  operate(room,'gauge','inc');
  const clean=room.view();
  operate(room,'v3','attach');
  const first=room.view();
  compare(clean,first,['v3'],['v0','v1','v2','v4']);
  operate(room,'v2','attach');
  compare(first,room.view(),['v3','v2'],['gauge','v0','v1','v4']);
  operate(room,'v2','undo');
  compare(first,room.view(),[],['v3','v2']);
  const gyro=to(2),initial=gyro.view();
  operate(gyro,'pin0','lift');
  const lifted=gyro.view();
  compare(initial,lifted,['pin0'],['pin1','pin2','pin3','pin4']);
  operate(gyro,'pin1','seat');
  const seat=gyro.view();
  compare(lifted,seat,['pin1'],['pin0','pin2','pin3','pin4']);
  operate(gyro,'pin2','seat');
  compare(seat,gyro.view(),['pin1','pin2'],['pin0','pin3','pin4']);
  operate(gyro,'pin0','dock');
  compare(initial,gyro.view(),['pin0'],['pin1','pin2']);
  loop(gyro,2,1);
  compare(initial,gyro.view(),[],['pin0','pin1','pin2']);
});

test('分流柄只改本轨的端印。翻一把手，更新真实邻格上的两道印及相邻库的纸',()=>{
  const run=to(3),before=run.view();
  operate(run,'lever0','dec');
  const turned=run.view();
  compare(before,turned,['lever0'],['lever1','lever2','cup']);
  const board=plate(turned,'lever0').calls.filter(t=>t[0]==='fillText').map(t=>t[1]);
  for(const i of turned.instrument.readings.arms[0].ends) assert.ok(board.includes(w.config.glyphs[i]));
  const archive=to(4),plain=archive.view();
  operate(archive,'n0','flip');
  compare(plain,archive.view(),['n0','n1','n4','b0','b4','hub'],['n2','n3','b1','b2','b3']);
  operate(archive,'n0','flip');
  compare(plain,archive.view(),[],['n0','n1','n4','b0','b4','hub']);
});

test('未放尺不泄露孔数，挂链与退链分别更新量轮和空轴，图台追踪同一对钉',()=>{
  const run=to(5),start=run.view();
  operate(run,'ring2','measure');
  const measured=run.view();
  compare(start,measured,['ring2'],['ring0','ring1','rack']);
  const holes=v=>plate(v,'ring2').calls.filter(([op,x,y,r])=>op==='arc'&&r===3.2&&y<156);
  assert.equal(holes(measured).length-holes(start).length,Math.round(w.config.rings[2].length/w.config.link));
  operate(run,'rack','take6');
  const held=run.view();
  compare(measured,held,['rack'],['ring2']);
  operate(run,'ring2','hang');
  compare(held,run.view(),['ring2'],['rack']);
  operate(run,'ring2','remove6');
  compare(measured,run.view(),[],['rack','ring2']);
  const print=to(6),base=print.view();
  operate(print,'ruler','inc');operate(print,'comb','inc');
  compare(base,print.view(),['ruler','comb'],['joint','film']);
});

test('交接纸序只在核实后出现，穿缝保持环七原印，廊七有独立印形',()=>{
  const run=to(7),plain=run.view();
  operate(run,'stamp','ink2');
  const original=run.view();
  compare(plain,original,['stamp'],['desk','counter']);
  operate(run,'plus','cross');
  compare(original,run.view(),[],['stamp','desk','counter']);
  operate(run,'stamp','copy');
  const copy=run.view();
  compare(original,copy,['stamp'],['desk']);
  operate(run,'spur','enter');
  const other=run.view();
  operate(run,'foil','ink0');
  compare(other,run.view(),['foil']);
  operate(run,'foil','verify');operate(run,'return','enter');
  const ready=run.view();
  compare(copy,ready,['desk'],['stamp']);
  operate(run,'desk','inc');
  compare(ready,run.view(),['desk'],['stamp','counter']);
  compare(run.view(),w.load(run.serialize()).view(),[],['desk','stamp','counter']);
});

test('传印间只标明实际的轮向与已压角样。改带以后旧角样随机关撤下',()=>{
  const run=to(4);
  main[4](run);secret[4](run);
  operate(run,'hatch','enter');operate(run,'drive','enter');
  const before=run.view();
  for(const o of before.objects.filter(t=>t.kind==='drive')) plate(before,o.id);
  operate(run,'C','belt-S0');
  const linked=run.view();
  compare(before,linked,['S0','A0','B0'],['S1','C']);
  operate(run,'A0','press');
  compare(linked,run.view(),['A0','B0'],['S0']);
  operate(run,'C','belt-S0');
  travel(run,'S1');run.turn(.32);
  compare(before,run.view(),[],['S0','A0','B0','S1','C']);
});
