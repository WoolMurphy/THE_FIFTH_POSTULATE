'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {game,memory,source}=require('./harness.cjs');
source('vendor/world.js');
source('src/bench.js');
const workshop=FP.world.workshop;
const rep=(k,n)=>Array(n).fill(k);
const paths=require('./lab-routes.cjs');
function site(storage=memory()){
  const vault=game.Storage.create({storage}),bench=game.Bench.create(workshop,vault);
  return {storage,vault,bench};
}
const equivalent=(a,b)=>{
  assert.equal(a.done,b.done);
  assert.deepEqual(a.lines,b.lines);
  assert.deepEqual(a.plot,b.plot);
};
for(const [id,steps] of Object.entries(paths)){
  test('lab '+id+' uses C readings and can recall the first certified settings after changes',()=>{
    const {storage,vault,bench}=site();
    assert.equal(bench.list().find(b=>b.id===id).passed,false);
    const original=workshop.create(id),d=bench.open(id);
    assert.equal(d.use('recall').ok,false);
    assert.equal(d.use('check').ok,false);
    for(const verb of steps){
      assert.deepEqual(d.use(verb),original.use(verb));
      equivalent(d.view(),original.view());
      equivalent(site(storage).bench.open(id).view(),original.view());
    }
    assert.equal(d.view().passed,false);
    assert.equal(d.use('check').code,'clear');
    assert.equal(original.use('check').code,'clear');
    assert.ok(bench.list().find(b=>b.id===id).passed);
    assert.equal(d.view().done,true);
    const cert=original.view();
    const r=site(storage).bench.open(id);
    equivalent(r.view(),cert);
    r.use('reset');
    assert.ok(!r.view().done&&r.view().passed);
    if(id==='L09'){
      assert.equal(r.use('undo').ok,false);
      assert.equal(r.view().undo,false);
    }else{
      assert.equal(r.use('undo').code,'undo');
      equivalent(r.view(),cert);
    }
    r.use('swap');
    assert.equal(r.use('recall').code,'recall');
    equivalent(r.view(),cert);
    assert.ok(vault.read('lab.'+id).current.raw.length<1500);
    assert.equal(vault.read('auto.field').current,null);
    assert.equal(vault.read('resume').current,null);
  });
}
test('lab L08 reverse changes the reference and preserves acceptance on reopen',()=>{
  const {bench}=site(),d=bench.open('L08');
  for(const verb of [...paths.L08,'reverse','check'])assert.ok(d.use(verb).ok);
  assert.equal(bench.open('L08').view().plot.mode,'reverse');
  d.use('reverse');
  assert.ok(d.view().done);
  assert.equal(bench.open('L08').view().plot.mode,'forward');
  d.use('recall');
  assert.equal(d.view().plot.mode,'reverse');
});
test('hints persist per machine, stop at three, undo never erases the certified recipe',()=>{
  const {bench}=site(),d=bench.open('L16');
  for(let i=0;i<5;i++)assert.ok(d.use('hint').ok);
  assert.equal(d.view().hints.length,3);
  assert.deepEqual(bench.open('L16').view().hints,d.view().hints);
  assert.equal(bench.open('L14').view().hints.length,0);
  for(const op of [...paths.L16,'check'])d.use(op);
  for(let i=0;i<29;i++)d.use(i%2?'u+1':'u-1');
  for(let i=0;i<24;i++)assert.ok(d.use('undo').ok);
  assert.equal(d.use('undo').ok,false);
  assert.equal(d.use('recall').ok,true);
  assert.equal(d.view().plot.uTick,64);
});
test('lab certified records require a canonical successful C replay, even after file resealing',()=>{
  const {bench,vault}=site();
  const slot='lab.L14';
  for(const seal of [['check'],['hint'],['swap','swap'],null,[],Array(65).fill('w+1'),'done']) {
    const data={schema:1,id:'L14',seal,state:seal===null?[...paths.L14,'check']:[],hints:0};
    vault.write(slot,data);
    const v=bench.open('L14').view();
    assert.ok(v.warning.length);
    assert.ok(!v.done&&!v.passed);
  }
  assert.throws(()=>vault.write('lab.unknown',{}));
  assert.throws(()=>game.Storage.decode(vault.read(slot).current.raw));
  assert.throws(()=>bench.open('constructor'));
  assert.equal(game.Bench.create(null,vault),null);
});
test('lab stale windows and offline mode do not disturb another machine or overwrite a later result',()=>{
  const {bench,storage}=site();
  const writer=bench.open('L08'),stale=site(storage).bench.open('L08');
  writer.use('x+10');
  stale.use('x-10');
  assert.match(stale.view().warning,/另一窗口/);
  assert.equal(bench.open('L08').view().plot.xTick,48);
  const offline=site(null).bench;
  const b=offline.open('L14');
  b.use('swap');
  assert.match(b.view().warning,/本页/);
  assert.equal(offline.open('L14').view().plot.curvedFirst,true);
});
test('near both axis stops compressed reload agrees with actual bounded gear travel',()=>{
  for(const [id,axes] of [['L08','xy'],['L16','u'],['L14','w']]){
    const {bench}=site(),d=bench.open(id),c=workshop.create(id);
    for(const a of axes)for(const sign of ['-','+','-']){
      const verb=a+sign+'10';
      for(let i=0;i<23;i++)assert.deepEqual(d.use(verb),c.use(verb));
      equivalent(bench.open(id).view(),c.view());
    }
    assert.equal(d.use('toString').ok,false);
  }
});

test('non-integer bridge positions, 32 retained lengths, reversals, lifting records and coincident filters survive reopen',()=>{
  const seq={
    L01:['mark','upright','mark','flat','lift+1','lift+10','mark','upright','lift-1','mark','flat'],
    L06:['run-rim','reverse','run-a','a+1','a+1','run-a','reverse','run-b','run-rim','a-1','b-1','a-1','reverse'],
    L09:['free-b','free-a','free-b',...Array.from({length:35},(_,i)=>i%2?'sync-1':'sync+1'),'free-a','free-b','undo','undo','undo'],
    L11:['zoom','zoom',...rep('a+10',6),...rep('b+10',4),...rep('a+10',5),'zoom','b-10','a-1','b-10','zoom','zoom']
  };
  for(const [id,moves] of Object.entries(seq)){
    const {bench,vault}=site(),d=bench.open(id),c=workshop.create(id);
    for(const op of moves){
      assert.deepEqual(d.use(op),c.use(op));
      equivalent(d.view(),c.view());
      const fresh=bench.open(id);
      assert.equal(fresh.view().warning,'',id+' '+op);
      equivalent(fresh.view(),c.view());
    }
    assert.ok(vault.read('lab.'+id).current.raw.length<1600);
  }
});

test('every ordered pair of octagonal clips retains the tested half-loops, outer needle and last-run direction',()=>{
  const queue=[[]],visited=new Set();
  const {bench}=site();
  for(const path of queue) {
    const ref=workshop.create('L06');
    for(const verb of path)ref.use(verb);
    const {a,b}=ref.view().plot,key=a*8+b;
    if(visited.has(key))continue;
    assert.notEqual(a,b);
    visited.add(key);
    const device=bench.open('L06');
    device.use('reset');
    for(const verb of path)device.use(verb);
    const route=['run-rim','reverse',a%2?'run-b':'run-a','reverse',a%2?'run-a':'run-b',...(b%2?['reverse']:[])];
    for(const verb of route){ref.use(verb);device.use(verb);}
    equivalent(bench.open('L06').view(),ref.view());
    for(const next of ['a+1','a-1','b+1','b-1'])queue.push([...path,next]);
  }
  assert.equal(visited.size,56);
});
