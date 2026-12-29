'use strict';
// Spoilers. Exercise real game transitions and read only nodes that Screens
// writes for the player. This detached text sink has no layout or input APIs.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const game=require('../game.cjs');
const {memory}=require('./harness.cjs');
const {field,view,execute,walk,main,sides,loop}=require('./journey.cjs');
const story=FP.world.story;
const noop=()=>{};
const host=(opts={})=>game.createRuntime({...opts,vault:game.Storage.create({storage:memory()})});
let trip;
function route(){
  if(trip)return trip;
  const originals=new Map();
  const result=walk({notes:true,collect:[0,1,2,3,4,5,6,7],hook(s,events,row){
    if(row.id==='record')originals.set(view(s).chapter,s.snapshot());
  }});
  trip={...result,originals};
  return trip;
}
function continueAt(snapshot){
  const s=field();
  s.restore(snapshot);
  s.drain();
  return s;
}
function run(s,seq){
  const log=[];
  execute(s,seq,(_,events)=>log.push(...events));
  return log;
}
function currentPanel(s){
  s.drain();
  s.interact();
  const p=s.drain().findLast(e=>e.type==='panel');
  assert.ok(p,'no device panel');
  return p;
}
function archive(lib,s){
  for(const e of s.drain())lib.record(s,e);
}
function register(lib,s,seq){
  const log=[];
  execute(s,seq,(_,events)=>{
    for(const ev of events)if(['achievement','chapter','document','ending'].includes(ev.type)){
      lib.record(s,ev);
      log.push(ev);
    }
  });
  return log;
}
function stage(rt,s=null){
  const {library:lib,campaigns,world,bench,homing}=rt;
  const node=tag=>{
    const event={};
    return {
      tagName:tag.toUpperCase(),children:[],dataset:{},classList:{toggle:noop},isConnected:false,
      addEventListener(k,f){event[k]=f;},setAttribute:noop,
      appendChild(b){b.parentNode=this;this.children.push(b);},
      replaceChildren(){this.children=[];},
      querySelector(query){
        assert.equal(query,'button:enabled');
        return this.children.find(n=>n.tagName==='BUTTON'&&!n.disabled);
      },
      getContext:()=>null,
      remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(n=>n!==this);},
      click(){assert.ok(!this.disabled);assert.ok(event.click);event.click();}
    };
  };
  const roots={'main-menu':node('nav'),overlays:node('div'),'curvature-stamp':node('span')};
  const doc={getElementById:id=>roots[id],createElement:node};
  const settings=lib.settings;
  const calls=[];
  const app={doc,session:s,settings,lib,campaigns,world,bench,homing,
    display(mode){this.mode=mode;},audio:{unlock:noop,play:noop},
    safe:f=>f(),perform:f=>f(),play(){s?.closePanel();},home:noop,reopen:()=>calls.push({type:'reopen'}),
    key:id=>game.Profile.displayKey(settings.bindings[id]),
    instrument:(lab,back)=>calls.push({lab,back}),
    get labUnlocked(){return !!lib.profile.projects[campaigns[0].id]?.endings.length;}};
  const ui=game.Screens.create(app);
  const flatten=n=>n.hidden?[]:[n,...n.children.flatMap(flatten)];
  const nodes=()=>flatten(roots[app.mode==='title'?'main-menu':'overlays']);
  const text=parent=>(parent?flatten(parent):nodes()).map(n=>n.textContent).filter(Boolean).join('\n');
  const action=id=>nodes().find(n=>n.dataset.action===id);
  const click=id=>{const b=action(id);assert.ok(b,id+' missing');b.click();};
  return {ui,text,action,click,calls,app,nodes};
}

test('reading a secret exposes only the observations, limitations and reasons acquired by this live investigation',()=>{
  const {originals}=route();
  const rt=host();
  // A new branch on an old profile should not inherit the later readings.
  archive(rt.library,rt.library.resume({payload:originals.get(7)}));
  assert.ok(rt.library.profile.projects.field.documents.length>=16);
  for(let ch=0;ch<8;ch++){
    const s=continueAt(originals.get(ch));
    const {ui,action,click,text}=stage(rt,s);
    const eligible=story.evidence.filter(e=>e.chapter<=ch);
    assert.deepEqual(s.description.evidence,eligible);
    ui.archives(noop,'job');
    assert.equal(!!action('evidence'),!!eligible.length);
    if(eligible.length){
      const journal=s.snapshot();
      click('evidence');
      assert.match(text(),/附件复核/);
      for(const e of story.evidence){
        for(const lines of [e.observed,e.limit,e.reason]){
          assert.equal(text().includes(lines),e.chapter<=ch,'evidence text shown in wrong chapter');
        }
      }
      click('close');
      assert.ok(action('records'));
      assert.equal(action('evidence').dataset.initial,'true');
      assert.deepEqual(s.snapshot(),journal);
    }
    ui.inventory();
    for(const e of story.evidence){
      const id='item-secret-'+e.chapter;
      assert.equal(!!action(id),e.chapter<=ch);
      if(e.chapter>ch)continue;
      click(id);
      assert.ok(text().includes(story.chapters[e.chapter].secret.text));
      assert.ok(text().includes(e.limit));
      for(const other of story.evidence)if(other.chapter!==e.chapter)assert.ok(!text().includes(other.reason));
      click('close');
      assert.equal(action(id).dataset.initial,'true');
    }
  }
  const reset=rt.library.begin('field');
  const {ui,action,text}=stage(rt,reset);
  ui.archives(noop,'job');
  assert.ok(!action('evidence'));
  for(const e of story.evidence)assert.ok(!text().includes(e.observed));
  ui.inventory();
  assert.ok(!action('item-secret-2'));
  ui.archives(noop,'papers');
  assert.ok(action('doc-secret-2'),'global files are still available');
});

test('reading a pending handoff never signs, loses the cost, or reveals the actual ending on any of the three branches',()=>{
  const rt=host(),lib=rt.library,original=route().s.snapshot();
  for(const branch of story.endings){
    const s=continueAt(original);
    run(s,[['desk','plan-'+branch.id]]);
    const record=lib.save(s,'manual2');
    const pending=lib.resume(lib.importFile(record.raw));
    archive(lib,pending);
    assert.equal(view(pending).pending.id,branch.id);
    const {ui,action,click,text,calls}=stage(rt,pending);
    ui.panel(currentPanel(pending));
    const before=pending.snapshot();
    assert.ok(text().includes(branch.cost));
    assert.ok(!text().includes(branch.text));
    assert.equal(action('close').dataset.initial,'true');
    click('evidence');
    for(const e of story.evidence)assert.ok(text().includes(e.limit));
    assert.ok(!action('choose-confirm'));
    ui.back();
    assert.ok(text().includes(branch.cost));
    assert.equal(action('close').dataset.initial,'true');
    let prevented=false;
    ui.keyDown({code:'Digit1',preventDefault(){prevented=true;}});
    assert.equal(prevented,false);
    assert.ok(!pending.ending);
    assert.deepEqual(pending.snapshot(),before);
    click('choose-confirm');
    archive(lib,pending);
    assert.equal(pending.ending.id,branch.id);
    assert.equal(pending.ending.text,branch.text);
    ui.ending(pending.ending);
    assert.ok(text().includes(branch.text));
    click('workshop');
    assert.ok(action('bench-L01'));
    ui.back();
    assert.ok(text().includes(branch.text));
    click('laboratory');
    assert.equal(calls.at(-1).lab,true);
    calls.at(-1).back();
    assert.ok(text().includes(branch.text));
    click('credits');
    ui.back();
    assert.ok(text().includes(branch.text));
    click('reopen');
    assert.equal(calls.at(-1).type,'reopen');
    const replay=pending.snapshot();
    replay.world=pending.campaign.beforeEnding(replay.world);
    const rewound=continueAt(replay);
    assert.ok(!view(rewound).pending&&!rewound.ending&&view(rewound).done);
    assert.equal(rewound.description.evidence.length,3);
  }
  assert.deepEqual(lib.profile.projects.field.endings,story.endings.map(e=>e.id));
  assert.ok(lib.profile.awards.includes('second'));
  const {ui,click,text,action}=stage(rt);
  ui.archives(noop,'papers');
  for(const branch of story.endings){
    click('receipt-'+branch.id);
    assert.ok(text().includes(branch.text));
    ui.back();
    assert.equal(action('receipt-'+branch.id).dataset.initial,'true');
  }
});

test('a verified pair supersedes a same-length failed pair, including after merging a pre-verification profile',()=>{
  const rt=host(),lib=rt.library;
  const s=continueAt(route().saves[2]);
  register(lib,s,[...main[2],...loop(1,2),...loop(1,2),['pin0','test']]);
  assert.ok(!view(s).opened);
  const failed=view(s).needleStub;
  const oldSlot=s.snapshot();
  register(lib,s,[['next'],['back']]);
  const doc=p=>p.projects.field.documents.find(d=>d.id==='needle-stub');
  const legacy=game.Profile.profile(lib.profile);
  // Older editions archived even a failed pair on chapter exit.
  doc(legacy).text=failed;
  delete doc(legacy).verified;
  register(lib,s,[['pin0','blank'],...sides[2]]);
  const received=view(s).needleStub;
  assert.ok(view(s).opened);
  assert.notEqual(received,failed);
  assert.equal(received.split('\n').length,failed.split('\n').length);
  lib.refreshProfile();
  assert.equal(doc(lib.profile).text,received);
  for(const versions of [[legacy,lib.profile],[lib.profile,legacy]])assert.equal(doc(game.Profile.merge(...versions)).text,received);
  const reopened=lib.resume({payload:oldSlot});
  archive(lib,reopened);
  assert.equal(view(reopened).needleStub,failed);
  const {ui,text,click}=stage(rt,reopened);
  ui.archives(noop,'papers');
  click('doc-needle-stub');
  assert.ok(text().includes(received));
  assert.ok(!text().includes(failed));
  ui.inventory();
  click('item-needle-stub');
  assert.ok(text().includes(failed));
  const transferred=host().library;
  archive(transferred,transferred.resume({payload:s.snapshot()}));
  assert.equal(doc(game.Profile.merge(legacy,transferred.profile)).text,received);
});

test('a late original updates an existing attachment in the vault before leaving, while the original stays on top',()=>{
  const rt=host(),lib=rt.library,{s}=walk();
  const read=()=>lib.profile.projects.field.documents.find(d=>d.id==='addendum').text;
  register(lib,s,[['desk','attach']]);
  assert.equal(read(),view(s).addendum.text);
  const before=s.snapshot();
  const {ui,text,click}=stage(rt,s);
  for(const i of [6,4]){
    register(lib,s,[['back'],...(i===4?[['back']]:[]),...sides[i],['hatch']]);
    const newLine=i===6?story.addendum.map:story.addendum.stub;
    assert.ok(!read().includes(newLine));
    const events=register(lib,s,[['record']]);
    assert.equal(events.filter(e=>e.type==='document').at(-1).id,'secret-'+i);
    assert.ok(view(s).addendum.text.includes(newLine));
    lib.refreshProfile();
    assert.equal(read(),view(s).addendum.text);
    ui.archives(noop,'papers');
    click('doc-addendum');
    assert.ok(text().includes(newLine));
    ui.inventory();
    click('item-addendum');
    assert.ok(text().includes(newLine));
    register(lib,s,[['return']]);
  }
  const complete=read(),older=lib.resume({payload:before});
  archive(lib,older);
  assert.deepEqual(view(older).addendum.notes,[]);
  assert.equal(read(),complete);
});

test('the held needle and spool return to the correct workstation after a trip with an intervening save',()=>{
  for(const [ch,step,depart,restore] of [
    [2,['pin0','lift'],/游针留在原轨/,/已接回游针/],
    [5,['rack','take1'],/链卷暂留在量周廊/,/已抱起上次留下的链卷/]
  ]){
    const s=continueAt(route().saves[ch]);
    run(s,[step]);
    const held=s.description.inventory.filter(i=>i.held);
    assert.equal(held.length,1);
    const mechanism=view(s).mechanism;
    const previous=run(s,[['back']]).find(e=>e.type==='travel');
    assert.match(previous.text,depart);
    assert.deepEqual(s.description.inventory.filter(i=>i.held),[]);
    const copy=continueAt(s.snapshot());
    assert.equal(copy.chapterId,'r'+(ch-1));
    const returning=run(copy,[['next']]).find(e=>e.type==='travel');
    assert.match(returning.text,restore);
    assert.deepEqual(copy.description.inventory.filter(i=>i.held),held);
    assert.deepEqual(view(copy).mechanism,mechanism);
    // The recovered item is usable, and it can be put back before moving on.
    run(copy,[ch===2?['pin0','cancel']:['rack','put']]);
    assert.deepEqual(copy.description.inventory.filter(i=>i.held),[]);
    run(copy,main[ch]);
    assert.ok(view(copy).done);
  }
});

test('a finished entrance hall offers the onward route without promising a return door',()=>{
  const s=continueAt(route().originals.get(0));
  run(s,[['return']]);
  const exits=s.scene.entities.filter(e=>e.active&&['door','exit'].includes(e.kind));
  assert.ok(exits.some(e=>e.id==='next')&&!exits.some(e=>e.id==='back'));
  s.hint();
  const hint=s.drain().find(e=>e.type==='notice');
  assert.match(hint.text,/下一站/);
  assert.doesNotMatch(hint.text,/回程/);
});

test('the three track guides report the actual rail endpoints through all twelve detents',()=>{
  const s=continueAt(route().saves[3]),rt=host(),{ui,text,action}=stage(rt,s);
  const seen=[new Set(),new Set(),new Set()];
  for(let k=0;k<12;k++){
    ui.guide();
    for(const [i,arm] of view(s).instrument.readings.arms.entries()){
      const index=view(s).mechanism.hand[i];
      seen[i].add(index);
      const row=action('guide-lever'+i);
      assert.ok(row);
      const description=text(row);
      assert.ok(description.includes('齿位 '+(index+1)+' / 12'));
      assert.ok(description.includes(arm.ends.map(n=>FP.world.config.glyphs[n]).join(' · ')));
    }
    run(s,[['lever0','inc'],['lever1','dec'],['lever2','inc']]);
  }
  assert.deepEqual(seen.map(v=>v.size),[12,12,12]);
  run(s,main[3]);
  assert.ok(view(s).done);
});

test('the archive has one discovery per station even after importing the earlier cell-and-device pairs',()=>{
  const rt=host(),s=continueAt(route().saves[4]);
  const stations=FP.world.rooms.r4.cells.map(cell=>cell.id);
  assert.equal(stations.length,11);
  run(s,stations.map(id=>[id,'walk']));
  const records=s.discoveries.filter(e=>stations.includes(e.id));
  assert.equal(records.length,stations.length);
  assert.equal(new Set(records.map(e=>e.label)).size,stations.length);
  assert.ok(!s.discoveries.some(e=>e.id.startsWith('cell-')));
  const old=s.snapshot();
  old.discoveries=old.discoveries.flatMap(e=>{
    if(!stations.includes(e.id))return [e];
    const extra={...e,id:'cell-'+e.id,label:e.id.startsWith('b')?'背架七':e.label.replace(' · ',' ')};
    return e.id==='hub'?[extra,e]:e.id.startsWith('n')?[e,extra]:[extra];
  });
  const imported=rt.library.resume(rt.library.importFile(game.Storage.encode(old,'save',1,1)));
  assert.deepEqual(imported.discoveries,s.discoveries);
  assert.deepEqual(imported.instrumentSnapshot(rt.library.settings).discoveries,s.discoveries);
  const {ui,text}=stage(rt,imported);
  ui.archives(noop,'job');
  for(const {label} of records)assert.equal(text().split(label).length,2,label);
});

test('rubbing paper is preserved by a local save, expires at departure and can be reissued for a complete rubbing',()=>{
  const s=continueAt(route().saves[4]);
  run(s,[...main[4],['hub','paper'],['n1','walk']]);
  const t=continueAt(s.snapshot());
  const {ui,text,click,action}=stage(host(),t);
  ui.inventory();
  click('item-rubbing');
  assert.match(text(),/离开档案库.*重领/);
  assert.deepEqual(view(t).mechanism.trip,['hub','n1']);
  const departure=run(t,[['next']]).find(e=>e.type==='travel');
  assert.match(departure.text,/角拓纸.*失效.*重领/);
  ui.inventory();
  assert.ok(!action('item-rubbing'));
  run(t,[['back']]);
  assert.deepEqual(view(t).mechanism.trip,[]);
  run(t,sides[4]);
  assert.ok(view(t).opened);
  ui.inventory();
  assert.ok(!action('item-rubbing'));
});

test('the cylindrical path records distinguish both axial measurements from their offset hand controls',()=>{
  const t=continueAt(route().saves[7]);
  for(const id of ['plus','minus']){
    run(t,[[id,'walk']]);
    const device=t.scene.entities.find(d=>d.id===id);
    const m=t.discoveries.find(d=>d.id===id);
    assert.ok(m.label.includes(device.label)&&m.label.includes('轴线'));
    assert.ok(Math.abs(t.g.distance(m.p,device.p)-.063)<1e-10);
    assert.ok(Math.abs(m.p.y)<1e-10);
    assert.ok(Math.abs(game.Charts.longitude(m.p)-game.Charts.longitude(device.p))<1e-10);
  }
});

test('on power-up the outside station changes its inspection and guide text along with the gate',()=>{
  const rt=host(),s=rt.library.begin('calibration');
  const {ui,text}=stage(rt,s);
  const box=()=>s.scene.entities.find(e=>e.id==='box');
  const gate=()=>s.scene.walls.find(e=>e.id==='gate');
  ui.guide();
  assert.match(text(),/槽内缺一截熔芯/);
  assert.ok(!gate().open&&!box().active);
  run(s,[['fuse'],['box','fit']]);
  assert.ok(gate().open&&box().active);
  assert.doesNotMatch(box().info,/缺一截熔芯/);
  ui.guide();
  assert.doesNotMatch(text(),/槽内缺一截熔芯/);
  assert.match(text(),/启动升降机/);
  assert.ok(s.undo());
  assert.ok(!gate().open&&!box().active);
  assert.match(box().info,/缺一截熔芯/);
});

test('resetting the second training room preserves its papers and the note from behind the one-way lift',()=>{
  const rt=host(),s=rt.library.begin('calibration');
  run(s,[['note'],['fuse'],['box','fit'],['lift'],['proof'],['memo'],['B']]);
  const before=s.description.inventory;
  assert.deepEqual(before.map(d=>d.id),['receipt','proof','memo']);
  assert.ok(s.reset());
  assert.deepEqual(s.description.inventory,before);
  assert.equal(s.pins.length,0);
  assert.deepEqual(s.world.seen,[]);
  assert.ok(s.undo());
  assert.deepEqual(s.world.seen,['B']);
  assert.deepEqual(s.description.inventory,before);
  const {ui,text,click}=stage(rt,s);
  ui.inventory();
  click('item-receipt');
  assert.ok(text().includes(before[0].text));
});

test('all six calibration orders distinguish seat lettering from pin order, including mixed surface pins and old saves',()=>{
  const rt=host(),lib=rt.library;
  const original=lib.begin('calibration');
  run(original,[['fuse'],['box','fit'],['lift']]);
  const entrance=lib.save(original,'manual3');
  for(const order of ['ABC','ACB','BAC','BCA','CAB','CBA']){
    const s=lib.resume(lib.importFile(entrance.raw));
    for(let i=0;i<order.length;i++){
      const messages=run(s,[[order[i]]]).filter(e=>e.type==='message');
      const seats=i===2?'ABC':order.slice(0,i+1);
      const labels=i===2?['A','B','C']:[...seats].map((name,j)=>'ABC'[j]+' · 座 '+name);
      assert.deepEqual(s.pins.map(p=>p.label),labels);
      assert.deepEqual(s.points,[...seats].map(name=>s.scene.entities.find(e=>e.id===name).p));
      if(i===2){
        const reading=game.Instrument.math.survey(s.points);
        assert.ok(Math.abs(reading.sides[0]-Math.log(13/7))<1e-12);
        assert.ok(Math.abs(reading.sides[1]-Math.log(28/13))<1e-12);
      }else{
        for(const text of labels)assert.ok(messages.some(msg=>msg.text.includes(text)));
      }
      // Test both a first-person M observation and the old branch where
      // a fixture's letter doubled as the pin's letter.
      const hit=game.View.traceVisual({player:s.player,scene:s.scene,settings:lib.settings});
      assert.ok(hit);
      const added=s.pin(false,hit);
      assert.equal(added.label,'BCA'[i]);
      const line=s.drain().findLast(e=>e.type==='message').text;
      assert.equal(line.split(/\s+/)[0],['AB','BC','A'][i]);
      if(i<2){
        const held=s.pins[i];
        const d=s.g.distance(held.p,hit.point);
        assert.ok(line.includes(d.toFixed(3))&&line.includes(Math.hypot(d,hit.z-held.z).toFixed(3)));
      }
      const old=s.snapshot();
      for(const pin of old.pins)if(pin.id.startsWith('point-'))pin.label='ABC'[Number(pin.id.at(-1))];
      const restored=lib.resume(lib.importFile(game.Storage.encode(old,'save',1,1)));
      assert.deepEqual(restored.pins,s.pins);
      assert.equal(new Set(restored.pins.map(p=>p.label[0])).size,restored.pins.length);
      assert.deepEqual(restored.points,s.points);
      assert.deepEqual(restored.world,s.world);
    }
    run(s,[[order[0]]]);
    assert.deepEqual(s.pins.map(p=>p.label),['A','B','C']);
    run(s,[['dispatch','BC']]);
    assert.equal(s.ending.id,'verified');
  }
});

test('the field unlocks all seven experiments, a standalone training receipt is scoped to its own campaign',()=>{
  for(const primaryInstalled of [true,false]){
    const rt=host(primaryInstalled?{}:{world:null});
    const lib=rt.library;
    const {ui,action,click,calls,text,app}=stage(rt);
    const verifyStamp=unlocked=>{
      ui.menu();
      assert.equal(app.doc.getElementById('curvature-stamp').textContent,unlocked?'K = −1':'K = ?');
      click('credits');
      assert.equal(text().includes('H² × ℝ'),unlocked);
      ui.back();
    };
    ui.menu();
    assert.ok(action('lab').disabled);
    verifyStamp(false);
    const practice=lib.begin('calibration');
    run(practice,[['fuse'],['box','fit'],['lift'],['B'],['C'],['A'],['dispatch','BC']]);
    const saved=lib.save(practice,'manual1');
    archive(lib,lib.resume(lib.importFile(saved.raw)));
    ui.menu();
    assert.equal(!!action('lab').disabled,primaryInstalled);
    verifyStamp(!primaryInstalled);
    if(primaryInstalled){
      const s=continueAt(route().s.snapshot());
      run(s,[['desk','plan-publish','confirm']]);
      const fieldSave=lib.save(s,'manual4');
      archive(lib,lib.resume(lib.importFile(fieldSave.raw)));
      const before=lib.latest().raw;
      verifyStamp(true);
      click('lab');
      const list=rt.bench.list().map(v=>v.id);
      assert.deepEqual(list,['L01','L06','L08','L09','L11','L14','L16']);
      for(const id of list){
        click('bench-'+id);
        assert.ok(action('plate-check')&&action('plate-reset')&&action('plate-hint'));
        ui.back();
        assert.equal(action('bench-'+id).dataset.initial,'true');
      }
      click('lab-free');
      assert.ok(calls.at(-1).lab);
      calls.at(-1).back();
      assert.equal(action('lab-free').dataset.initial,'true');
      assert.equal(lib.latest().raw,before);
    }else{
      click('lab');
      assert.equal(calls.at(-1).lab,true);
      assert.equal(rt.bench,null);
    }
  }
});

test('after swapping keys, in-world and menu text consistently name the current bindings',()=>{
  const rt=host(),settings=rt.library.settings;
  for(const [name,code] of [['guide','KeyB'],['journal','Digit7'],['hint','KeyI'],['interact','Digit1'],
      ['forward','KeyV'],['measure','ShiftRight'],['run','Space']]){
    settings.bindings=game.Profile.remap(settings.bindings,name,code);
  }
  assert.equal(new Set(Object.values(settings.bindings)).size,game.Profile.entries.length);
  const s=rt.library.begin('field');
  const {ui,text}=stage(rt,s);
  ui.intro();
  assert.match(text(),/V A S D 移动/);
  assert.match(text(),/B 可选择设备自动走近，1 操作。7 查工单，Tab/);
  ui.help();
  for(const label of ['空格 奔跑','右 Shift 落钉','按 G 暗记脚下起点','I 逐级提示','H 查看随身物品','B 选择设备'])assert.ok(text().includes(label),label);
  ui.guide();
  assert.match(text(),/停稳后按 1 操作/);
  ui.archives(noop,'job');
  assert.match(text(),/按 G 暗记脚下起点/);
  assert.doesNotMatch(text(),/按 B 暗记脚下起点/);
});
