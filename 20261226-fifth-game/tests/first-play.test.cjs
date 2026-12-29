'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {source,game}=require('./harness.cjs');
const {field,view,walk,execute,main,sides,record}=require('./journey.cjs');
const {story}=globalThis.FP.world;
source('src/screens.js');

let trip;
const plain=()=>trip??=walk();
function resume(snapshot){
  const s=field();
  s.restore(snapshot);
  s.drain();
  return s;
}
function run(s,...steps){
  const events=[];
  execute(s,steps,(_,batch)=>events.push(...batch));
  return events;
}
function hint(s){
  s.hint();
  return s.drain().find(e=>e.type==='notice').text;
}

// Only read text the real screen writes. Keep all nodes detached. No browser,
// focus simulation or interpretation of hidden fields as player-visible text.
function screen(s,ev){
  const noop=()=>{};
  const element=()=>({
    children:[],dataset:{},isConnected:false,addEventListener:noop,setAttribute:noop,remove:noop,
    appendChild(node){this.children.push(node);},replaceChildren(){this.children=[];}
  });
  const overlay=element();
  const doc={createElement:element,getElementById:()=>overlay};
  const ui=game.Screens.create({session:s,doc,display:noop,play:noop,key:id=>id});
  if(ev)ui.panel(ev);else ui.guide();
  const text=node=>[node.textContent,...node.children.map(text)].filter(Boolean).join('\n');
  return text(overlay);
}
function panel(s,...steps){
  const ev=run(s,...steps).findLast(e=>e.type==='panel');
  assert.ok(ev);
  return screen(s,ev);
}

test('earned hints survive reset and reload, then switch to the optional task',()=>{
  const s=field();
  assert.equal(s.g.sight(s.player,s.scene).id,'front');
  assert.match(hint(s),/1\s*\/\s*3/);
  run(s,['front','inc']);
  assert.ok(s.reset());
  assert.equal(s.g.sight(s.player,s.scene).id,'front');
  const again=resume(s.snapshot());
  assert.match(hint(again),/2\s*\/\s*3/);
  const last=hint(again);
  assert.match(last,/3\s*\/\s*3/);
  assert.equal(hint(again),last);
  assert.equal(again.description.hints.length,3);
  execute(again,main[0]);
  assert.deepEqual(again.description.hints,[]);
  assert.match(hint(again),/1\s*\/\s*3/);
  execute(again,sides[0]);
  run(again,['hatch']);
  assert.equal(again.description.extra,null);
  assert.equal(hint(again),again.description.objective);
  run(again,['record']);
  assert.equal(hint(again),again.description.objective);
});

test('an active device still exposes the necessary return action in the guide',()=>{
  const s=resume(plain().saves[2]);
  run(s,['pin0','lift'],['pin1','seat'],['pin2','seat']);
  assert.match(screen(s),/回座落印/);
});

test('missing originals point to the corresponding locations in the chapter selector',()=>{
  const s=resume(plain().s.snapshot());
  const text=panel(s,['desk','plan-witness']);
  assert.equal(view(s).pending,null);
  assert.deepEqual(view(s).missing,[2,4,6]);
  for(const i of view(s).missing){
    const number=String(i+1).padStart(2,'0');
    const row=text.split('\n').find(t=>t.includes(story.chapters[i].secret.title));
    assert.ok(row?.includes(number)&&row.includes(s.campaign.chapters[i].summary),text);
  }
});

test('a player can return for the three originals after writing an incomplete addendum',()=>{
  const s=resume(plain().s.snapshot());
  run(s,['desk','attach']);
  assert.equal(view(s).addendum.notes.length,0);
  const missing=view(s).missing.slice();
  for(let i=6;i>=2;--i){
    run(s,['back']);
    assert.equal(s.scene.title,s.campaign.chapters[i].summary);
    if(!missing.includes(i))continue;
    execute(s,sides[i]);
    execute(s,record);
    assert.ok(view(s).flags.taken[i]);
  }
  for(let i=3;i<=7;++i)run(s,['next']);
  assert.deepEqual(view(s).missing,[]);
  assert.deepEqual(view(s).addendum.notes,[story.addendum.stub,story.addendum.map]);
  run(s,['desk','plan-witness','confirm']);
  assert.equal(s.ending.id,'witness');
});

test('a reopened proposal shows the cost again without revealing the ending',()=>{
  const s=resume(plain().s.snapshot());
  run(s,['desk','plan-publish']);
  const proposal=view(s).pending;
  for(const context of [s,resume(s.snapshot())]){
    const text=panel(context,['desk']);
    assert.ok(text.includes(proposal.label));
    assert.ok(text.includes(proposal.cost),text);
    assert.ok(text.includes(story.disposition));
    assert.ok(!text.includes(proposal.text));
    run(context,['desk','cancel']);
    assert.equal(view(context).pending,null);
    assert.equal(context.ending,null);
  }
});

test('an exploratory crossing does not count on new paper and verified foil directs the player back',()=>{
  const s=resume(plain().saves[7]);
  const events=run(s,['minus'],['stamp','ink2'],['plus']);
  const line=s.description.readings.find(t=>t.includes('初印后净过缝'));
  assert.match(line,/·\s*1\s+前口/);
  assert.equal(view(s).pose.wind,0);
  assert.ok(events.findLast(e=>e.type==='message').text.includes(line));
  run(s,['stamp','copy'],['spur'],['foil','ink1','verify']);
  assert.equal(view(s).mechanism.checked,true);
  assert.match(s.description.objective,/已核实.*回交接环/);
  const prior=s.world.actions.length;
  assert.equal(hint(s),s.description.objective);
  assert.ok(panel(s,['foil']).includes(s.description.objective));
  assert.equal(s.world.actions.length,prior);
});

test('the same crossing is measured from the paper start in both toast and instrument',()=>{
  const s=resume(plain().s.snapshot());
  run(s,['counter','paper']);
  const events=run(s,['minus']);
  const line=s.description.readings.find(t=>t.includes('返程纸净过缝'));
  assert.match(line,/-1/);
  assert.equal(view(s).pose.wind,0);
  const message=events.findLast(e=>e.type==='message').text;
  assert.ok(message.includes(line),message);
  run(s,['counter','check']);
  assert.ok(view(s).opened);
});
