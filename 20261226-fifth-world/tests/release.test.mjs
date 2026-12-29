import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Script,createContext} from 'node:vm';
import w from '../index.mjs';
import {buildAssets} from '../tools/build.mjs';
import {main,ending} from './routes.mjs';
const pending=buildAssets();
const get=async name=>(await pending).get(name);

test('发行物逐一来自源码，离线页无需外部脚本、样式、资源或运行服务',async()=>{
  const play=await get('PLAY.html');
  assert.match(play,/lang="zh-Hans"/);
  assert.doesNotMatch(play,/<script\s+src=|<link\s+rel="stylesheet"|@import\s|<iframe|<img|fetch\s*\(|https?:\/\/(?!www\.w3\.org)/i);
  const scripts=[...play.matchAll(/<script>\s*([\s\S]+?)<\/script>/g)];
  assert.ok(scripts.length>10);
  for(const [,js] of scripts) new Script(js);
  for(const [name,text] of await pending) {
    const actual=(await readFile(new URL('../'+name,import.meta.url),'utf8')).replace(/\r\n?/g,'\n');
    assert.ok(actual.trimEnd()===text.trimEnd(),name+' 需要运行 node tools/build.mjs');
  }
});

test('经典脚本独立运行，保留宿主 A、B、D 及其他字段，不污染全局',async()=>{
  const code=await get('dist/fp-world.js');
  const geometry=Object.freeze({owner:'A'}),renderer=Object.freeze({owner:'B'}),game=Object.freeze({owner:'D'});
  const FP={geometry,renderer,game,world:{extension:47}};
  const box=createContext({FP,structuredClone});
  new Script(code).runInContext(box);
  assert.equal(box.FP,FP);assert.equal(FP.geometry,geometry);assert.equal(FP.renderer,renderer);assert.equal(FP.game,game);
  assert.equal(FP.world.extension,47);
  assert.deepEqual(Object.keys(box).sort(),['FP','structuredClone']);
  const script=FP.world;
  assert.equal(script.id,w.id);
  assert.equal(script.demo,undefined);
  assert.equal(script.workshop.list.length,9);
  const x=script.create();main[0](x);
  assert.equal(w.load(x.serialize()).view().done,true);
  const saved=w.load(await get('examples/checkpoints/decision.json')).save();
  const y=script.load(saved);ending(y,'witness');
  assert.equal(w.load(y.serialize()).view().ending.id,'witness');
  const empty=createContext({structuredClone});new Script(code).runInContext(empty);
  assert.equal(empty.FP.world.create().scene().id,'r0');
});

test('静态图集可序列化，和逻辑引用的世界逐字段一致，所有章节与落闸前可读档',async()=>{
  const atlas=JSON.parse(await get('dist/world.json'));
  for(const key of ['rooms','config','jobs','story','levels']) {
    assert.deepEqual(atlas[key],JSON.parse(JSON.stringify(w[key])));
    assert.ok(Object.isFrozen(w[key]));
  }
  assert.deepEqual(atlas.workshop,w.workshop.list);
  assert.deepEqual(atlas.relayJob,w.relay.job);
  const annex=w.load(await get('examples/checkpoints/relay.json'));
  assert.equal(annex.scene().id,'relay');
  assert.equal(annex.view().annex.complete,false);
  assert.equal(annex.view().printSlip,null);
  for(let i=0;i<8;i++) {
    const g=w.load(await get('examples/checkpoints/r'+i+'.json'));
    const view=g.view();
    assert.equal(view.chapter,i);
    assert.equal(view.done,false);
    assert.equal(view.inventory.length,2*i);
    assert.equal(view.flags.clear.filter(Boolean).length,i);
    assert.equal(view.flags.taken.filter(Boolean).length,i);
    main[i](g);
    assert.equal(g.view().done,true);
  }
  const seed=await get('examples/checkpoints/decision.json');
  for(const e of w.story.endings) {
    const g=w.load(seed);
    assert.deepEqual(g.view().missing,[]);assert.equal(g.view().inventory.length,16);
    assert.equal(g.view().pending,null);assert.equal(g.view().ending,null);
    assert.ok(g.view().objects.find(o=>o.id==='desk').near);ending(g,e.id);
  }
});
