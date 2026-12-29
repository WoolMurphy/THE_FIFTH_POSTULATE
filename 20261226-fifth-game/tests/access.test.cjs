'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {join}=require('node:path');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');

// Only event ordering, keyboard dispatch and focus. These are synthetic
// bounds, not a substitute for checking physical screen geometry.
function setup(buttonBottom=390){
  const noop=()=>{},tasks=[],roots=new Map();
  let doc,app,ui,uses=0;
  function node(tag='div'){
    const events=new Map();
    return {
      tagName:tag.toUpperCase(),children:[],dataset:{},style:{setProperty:noop},classList:{toggle:noop},
      setAttribute:noop,scrollIntoView:noop,
      get firstElementChild(){return this.children[0];},
      get isConnected(){return this.parentElement?.isConnected??this.root;},
      getBoundingClientRect(){return {bottom:this.tagName==='BUTTON'?buttonBottom:272};},
      addEventListener(name,fn){events.set(name,fn);},removeEventListener(name){events.delete(name);},
      fire(name,payload={}){events.get(name)?.({target:this,...payload});},
      focus(){
        if(this===doc.activeElement)return;
        doc.activeElement?.fire('blur',{relatedTarget:this});
        doc.activeElement=this;this.fire('focus');
      },
      click(){if(!this.disabled){this.focus();this.fire('click');}},
      appendChild(child){child.parentElement=this;this.children.push(child);},
      append(...values){for(const n of values)if(typeof n!=='string')this.appendChild(n);},
      replaceChildren(){for(const n of this.children)n.parentElement=null;this.children=[];},
      contains(target){return this===target||this.children.some(n=>n.contains(target));},
      all(){return this.children.flatMap(n=>[n,...n.all()]);},
      querySelectorAll(q){
        if(q==='[data-binding]')return this.all().filter(n=>n.dataset.binding);
        if(q.startsWith('[data-initial]'))return this.all().filter(n=>n.dataset.initial&&!n.disabled);
        return this.all().filter(n=>{
          const enabled=n.tagName.toLowerCase()+':enabled';
          return !n.disabled&&q.includes(enabled)&&(!n.hidden||!q.includes(enabled+':not([hidden])'));
        });
      },
      querySelector(q){return this.querySelectorAll(q)[0];}
    };
  }
  const el=id=>{if(!roots.has(id))roots.set(id,Object.assign(node(),{root:true}));return roots.get(id);};
  const win={...node(),performance,requestAnimationFrame:()=>1,cancelAnimationFrame:noop};
  doc={...node(),defaultView:win,documentElement:node(),createElement:node,getElementById:el};
  const c={id:'field',title:'测区',opening:'导言',chapters:[{id:'r0'}]};
  const s={campaign:c,chapterId:'r0',scene:{id:'r0',title:'入口',entities:[]},history:[],player:{p:{},vx:0,vy:0},
    description:{inventory:[],objective:'入口'},look:noop,drain:()=>[],target:()=>null,closePanel:noop,stop:noop,
    interact(){uses++;}};
  const surface=()=>({resize:noop,render:noop,destroy:noop,stats:{frameMs:0}});
  const game={
    Session:{create:()=>({start:noop,snapshot:noop,canRestore:()=>true})},
    Storage:{prefix:'fp.'},Title:{create:surface},View:{create:surface},Motion:{create:()=>({})},
    WorldAdapter:{create:()=>c},Calibration:{create:()=>({...c,id:'calibration'})},
    Probe:{create:()=>({hide:noop})},Atmosphere:{create:()=>({reset:noop})},
    Audio:{labels:{},create:()=>({unlock:noop,configure:noop,play:noop,suspend:noop,destroy:noop})},
    Library:{create:()=>({vault:{persistent:true},profile:{projects:{}},settings:game.Profile.settings(),latest:()=>null,
      begin:()=>s,watch:()=>true,save:()=>({persistent:true}),saveSettings:noop,refreshProfile:noop})}
  };
  const env={FP:{game},queueMicrotask:f=>tasks.push(f),console};
  for(const name of ['profile','screens','app']){
    const path=join(__dirname,'..','src',name+'.js');
    runInNewContext(readFileSync(path,'utf8'),env,{filename:path});
  }
  const screens=game.Screens;
  game.Screens={create(x){app=x;return ui=screens.create(app);}};
  game.createApp(doc);
  const flush=()=>{while(tasks.length)tasks.shift()();assert.notEqual(app.mode,'error');};
  const press=id=>{
    const list=el(app.mode==='title'?'main-menu':'overlays');
    const b=list.all().find(n=>n.dataset.action===id);
    assert.ok(b,id);b.click();flush();
  };
  const key=(code,extra={})=>{
    let blocked=false;
    doc.fire('keydown',{code,target:doc.activeElement,preventDefault(){blocked=true;},...extra});
    doc.fire('keyup',{code});flush();
    return blocked;
  };
  return {el,win,doc,ui,app,flush,press,key,uses:()=>uses,focused:()=>doc.activeElement?.dataset.action};
}

test('a tall transfer note starts on the pinned return, a short one starts on entering',()=>{
  for(const [bottom,id] of [[390,'back'],[220,'close']]){
    const {app,ui,flush,focused}=setup(bottom);
    app.start('field','r0');flush();
    ui.arrive('归还工单');flush();
    assert.equal(focused(),id);
  }
});
test('a storage update from another page preserves the title menu choice',()=>{
  const {press,key,focused,win}=setup();
  press('settings');key('Escape');
  assert.equal(focused(),'settings');
  win.fire('storage',{key:'fp.auto.field.1'});
  assert.equal(focused(),'settings');
  key('ArrowUp');assert.equal(focused(),'archives');
});
test('a key reassignment ends on element blur and on window blur, leaving Space to the checkbox',()=>{
  const {app,el,press,key,win}=setup();
  press('settings');press('settings-controls');
  const checkbox=el('overlays').all().find(n=>n.dataset.setting==='invertY');
  press('bind-light');checkbox.focus();
  assert.equal(key('Space'),false);
  assert.equal(app.settings.bindings.light,'KeyF');
  press('bind-light');win.fire('blur');
  assert.equal(key('KeyJ'),false);
  assert.equal(app.settings.bindings.light,'KeyF');
  press('bind-light');key('KeyJ');
  assert.equal(app.settings.bindings.light,'KeyJ');
  assert.equal(app.settings.bindings.journal,'KeyF');
});
function clickViewport(viewport){
  const event={button:0,pointerId:1,clientX:100,clientY:95,preventDefault(){}};
  viewport.fire('pointerdown',event);viewport.fire('pointerup',event);
}
test('missing pointer lock and denied pointer lock advertise the actual click behavior',()=>{
  for(const denied of [false,true]){
    const {app,el,doc,uses}=setup();
    const viewport=el('viewport');
    let attempts=0;
    if(denied)viewport.requestPointerLock=()=>{attempts++;doc.fire('pointerlockerror');};
    app.start('field','r0');app.play();
    const prompt=el('toast').textContent;
    assert.match(prompt,denied?/重试锁定/:/轻点操作/);
    if(!denied)assert.doesNotMatch(prompt,/重试锁定/);
    clickViewport(viewport);
    assert.equal(uses(),denied?0:1);
    assert.equal(attempts,denied?2:0);
  }
});
test('user release pauses play, automatic release and late success never hijack a dialog',()=>{
  const {app,el,doc,key,flush,focused}=setup();
  const viewport=el('viewport');
  viewport.requestPointerLock=()=>{};
  const change=value=>{doc.pointerLockElement=value;doc.fire('pointerlockchange');flush();};
  doc.exitPointerLock=()=>change(null);
  app.start('field','r0');app.play();
  change(viewport);assert.equal(app.diagnostics().locked,true);
  change(null);assert.equal(focused(),'resume');
  key('Escape');change(viewport);key('KeyR');
  assert.equal(focused(),'cancel');
  change(viewport);assert.equal(focused(),'cancel');
  assert.equal(doc.pointerLockElement,null);
  key('Escape');assert.equal(app.mode,'play');
});
test('Digit1 remapped to use cannot also confirm an existing proposal, even on a second press',()=>{
  for(const [bottom,id] of [[390,'back'],[220,'close']]){
    const {app,el,flush,press,key,focused}=setup(bottom);
    press('settings');press('settings-controls');press('bind-interact');key('Digit1');press('done');
    app.start('field','r0');flush();app.play();
    const calls=[],queue=[];
    app.session.drain=()=>queue.splice(0);
    const panel={type:'panel',id:'desk',title:'交接桌',text:'方案待复核',
      view:{job:'交接',pending:{id:'seal'},instrument:{lines:['多余的读数']}},
      choices:[{id:'confirm',label:'确认'},{id:'cancel',label:'暂缓'}]};
    app.session.interact=()=>queue.push(panel);
    app.session.choose=verb=>calls.push(verb);
    key('Digit1');assert.equal(focused(),id);
    assert.ok(!el('overlays').all().some(n=>n.tagName==='KBD'||n.textContent==='多余的读数'));
    key('Digit1');key('Digit2');
    assert.deepEqual(calls,[]);assert.equal(app.mode,'dialog');
    press('choose-confirm');assert.deepEqual(calls,['confirm']);
    panel.view.pending=null;panel.choices=[{id:'inc',label:'调一格'}];
    key('Digit1');key('Digit1');
    assert.deepEqual(calls,['confirm','inc']);
  }
});
test('an unearned hidden lab command does not break the last-to-first Tab cycle',()=>{
  const {app,ui,key,press,focused}=setup();
  app.lib.profile.projects.field={endings:['publish']};
  const state={goal:'试验',title:'两台牵引机',lines:['读数'],hints:[],undo:false,passed:false,
    verbs:[{label:'压片验收',verb:'check'}]};
  app.bench={list:()=>[{id:'L08',...state}],open:()=>({view:()=>state})};
  ui.menu('lab');
  press('lab');press('bench-L08');
  assert.equal(focused(),'plate-check');
  key('ArrowDown');assert.equal(focused(),'plate-hint');
  assert.equal(key('Tab'),true);
  assert.equal(focused(),'back');
  key('Tab',{shiftKey:true});assert.equal(focused(),'plate-hint');
  key('Escape');assert.equal(focused(),'bench-L08');
  key('Escape');assert.equal(focused(),'lab');
});
test('returning from a long paper list, receipt, field log or inventory restores the same item',()=>{
  const {app,press,key,flush,focused}=setup();
  const documents=Array.from({length:16},(_,i)=>({id:'file'+i,title:'文档'+i,text:'原件'}));
  app.lib.profile.projects.field={chapters:['r0'],endings:['seal'],documents};
  app.campaigns[0].receipt=id=>({id,title:'交接回执',text:'处置记录'});
  press('archives');press('doc-file14');key('Escape');
  assert.equal(focused(),'doc-file14');
  key('ArrowDown');assert.equal(focused(),'doc-file15');
  press('receipt-seal');press('close');
  assert.equal(focused(),'receipt-seal');
  key('Escape');app.start('field','r0');flush();app.play();
  const s=app.session;
  s.pins=[];s.discoveries=[];
  s.description.chapterId='r6';
  s.campaign.journal=()=>documents.slice(0,7).map((d,i)=>({...d,id:'r'+i}));
  key('KeyJ');press('records');assert.equal(focused(),'record-r6');
  press('record-r2');key('Escape');assert.equal(focused(),'record-r2');
  key('Escape');key('Escape');
  s.description.inventory=documents.map(d=>({...d,label:d.title,document:true}));
  key('KeyI');press('item-file13');press('close');
  assert.equal(focused(),'item-file13');
});
