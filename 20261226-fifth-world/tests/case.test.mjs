import test from 'node:test';
import assert from 'node:assert/strict';
import world from '../index.mjs';
import {main,secret,operate,travel,ending,to,collect} from './routes.mjs';

function passWithoutPapers() {
  const g=world.create();
  for(let i=0;i<8;i++) {
    main[i](g);
    if(i<7) operate(g,'next','enter');
  }
  assert.equal(g.view().inventory.length,0);
  return g;
}

test('无收集路线也能区分借表、交牌人、翌日接出和调查推断',()=>{
  const g=world.create(),feedback=[];
  for(let i=0;i<8;i++) {
    main[i](g);
    feedback.push(g.view().last.text);
    if(i<7) feedback.push(operate(g,'next','enter').text);
  }
  const log=feedback.join('\n');
  for(const text of ['设备表','21 时 07 分','贺春水交牌','21 时 12 分','6 时 05 分','里面接出秦苹',
                     '环七，旁边画着单孔牌','廊七，旁边画着双孔牌','再次进洞','第一次出井的凭据']) assert.ok(log.includes(text),text);
  assert.ok(!log.includes('20 时 31 分'));
  assert.equal(g.view().addendum,null);
  const e=operate(g,'desk','attach');
  assert.equal(e.code,'addendum');
  assert.equal(g.view().addendum.notes.length,0);
  assert.equal(g.view().inventory.length,0);
  assert.match(e.text,/时刻未记/);assert.match(e.text,/首次退场凭据.*未见/);
  assert.doesNotMatch(e.text,/20:31/);
  assert.equal(operate(g,'desk','attach').code,'reread');
  assert.equal(g.save().actions.filter(row=>row[1]==='desk'&&row[2]==='attach').length,1);
  assert.equal(g.use('desk','plan-witness').code,'missing');
  assert.deepEqual(g.view().missing,[2,4,6]);
});

test('附页先成，回程取件才抄领牌时刻；原表不改，复核线无额外通关条件',()=>{
  const g=passWithoutPapers();
  operate(g,'desk','attach');
  const initial=g.serialize(),rows=g.view().addendum.rows;
  for(let i=6;i>=2;i--) {
    operate(g,'back','enter');
    if(i%2===0) {
      const before=g.view().addendum.notes.length;
      secret[i](g);
      assert.equal(g.view().addendum.notes.length,before);
      collect(g);
      assert.equal(g.view().addendum.notes.length,i===6?1:2);
    }
  }
  for(let i=2;i<7;i++) operate(g,'next','enter');
  const sheet=g.view().addendum;
  assert.deepEqual(rows,sheet.rows);
  assert.match(sheet.notes[0],/20:31 秦苹领廊七/);
  assert.match(sheet.notes[1],/廊七另列/);
  assert.doesNotMatch(sheet.rows.join(''),/20:31/);
  sheet.notes.length=0;
  assert.equal(g.view().addendum.notes.length,2);
  assert.equal(world.load(initial).view().addendum.notes.length,0);
  const all=g.serialize();
  for(const kind of ['seal','publish','witness']) {
    const fork=world.load(all);
    ending(fork,kind);
    assert.deepEqual(fork.view().addendum,g.view().addendum);
    const saved=world.load(fork.serialize());
    assert.deepEqual(saved.view().addendum,g.view().addendum);
    assert.equal(saved.beforeEnding().view().pending,null);
    assert.deepEqual(saved.beforeEnding().view().addendum,g.view().addendum);
    assert.equal(saved.view().ending.id,kind);
  }
});

test('附页只在正确工位、完成归档且没有待决处置时开放',()=>{
  const g=to(7,true);
  travel(g,'desk');
  assert.equal(g.use('desk','attach').code,'unavailable');
  main[7](g);
  operate(g,'desk','plan-witness');
  assert.equal(g.use('desk','attach').code,'unavailable');
  operate(g,'desk','cancel');
  travel(g,'minus');
  assert.equal(g.use('desk','attach').code,'far');
  const snapshot=g.save();
  const file=snapshot.actions.findLastIndex(row=>row[2]==='file');
  assert.ok(file>=0);
  snapshot.actions.splice(file,Infinity,['u','desk','attach']);
  assert.throws(()=>world.load(snapshot));
  travel(g,'desk');
  ending(g,'witness');
  assert.equal(g.view().addendum,null);
  assert.equal(g.use('desk','attach').code,'ended');
});
