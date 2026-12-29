(function installApp(global){
  'use strict';
  const game=(global.FP??={}).game??={};
  // Identical module negotiation for the UI, examples and headless playback.
  // Only the host creates a keyboard, a frame clock or a rendering surface.
  function createRuntime({geometry=global.FP.geometry,world=global.FP.world,renderer=global.FP.renderer,
    vault,reducedMotion=false}={}){
    const g=game.Motion.create(geometry);
    const campaigns=[];
    let issue='',bench=null;
    try {
      const field=game.WorldAdapter.create(g,world);
      const test=game.Session.create({campaign:field,geometry:g});
      test.start();
      if(!test.canRestore(test.snapshot()))throw Error('校验首个出生点和读档接口失败');
      campaigns.push(field);
    } catch(error){issue=error.message;}
    campaigns.push(game.Calibration.create(g));
    const library=game.Library.create({campaigns,geometry:g,reducedMotion,vault});
    if(campaigns[0].id==='field'&&world?.workshop&&game.Bench){
      try {bench=game.Bench.create(world.workshop,library.vault);}
      catch(error){issue='实验室试片未安装 · '+error.message;}
    }
    return Object.freeze({geometry:g,world,renderer,campaigns:Object.freeze(campaigns),library,
      bench,homing:game.Homing?.create(world),issue});
  }
  function create(doc=global.document,options={}) {
    const win=doc.defaultView;
    const root=doc.getElementById('game');
    const el=id=>doc.getElementById(id);
    const viewport=el('viewport'), instrumentHost=el('instrument');
    const audio=game.Audio.create();
    const probe=game.Probe.create(el('probe'),el('echogram'),el('probe-reading'));
    const ambience=game.Atmosphere.create();
    const reducedMotion=!!win.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const runtime=createRuntime({...options,reducedMotion});
    const {geometry:g,world,renderer,campaigns,library:lib,bench,homing,issue}=runtime;
    const settings=lib.settings;
    const keys=new Set();
    let session=null,ui=null,view=null,dial=null,instrumentInstance=null,mode='init';
    let activeGuide=null,inspecting=false,sprinting=false,captured=false,drag=null,lockFailed=false;
    let frameId=0,lastTime=null,playTime=0,titleTime=0,alive=true,lastDraw=0,dirty=true;
    let autoAt=0,autoConflict=false,toastEnd=0,saveEnd=0,captionEnd=0,arrival=0;
    let fpsStart=0,lastHud=0,fps=0,fpsCount=0,viewRevision=-1,lookMode='',labReturn=null;
    let lastFocus='',lastObjective='',statsTime=0,statsSamples=0;
    let liveSurvey=false,lastSurvey=0,labMode=false,previewPending=false;
    const newAwards=new Set();
    const listeners=[];
    const now=()=>win.performance.now();
    const listen=(node,name,callback,opts)=>{
      node.addEventListener(name,callback,opts);
      listeners.push(()=>node.removeEventListener(name,callback,opts));
    };
    const key=id=>game.Profile.displayKey(settings.bindings[id]);
    function setText(node,t) { if(node.textContent!==t)node.textContent=t; }
    function toast(text,ms=3000) {
      if(!text)return;
      const node=el('toast');node.textContent=text;node.hidden=false;
      toastEnd=now()+Math.max(ms,Math.min(6500,String(text).length*92));
    }
    function sound(id,data) {
      audio.play(id,data);
      if(!settings.captions||id==='click'||id==='step')return;
      const label=game.Audio.labels[id];
      if(label){setText(el('captions'),'〔 '+label+' 〕');captionEnd=now()+Math.max(1450,label.length*165);}
    }
    function fatal(error) {
      console.error(error);
      try {display('error');}catch{}
      const box=el('fatal');
      box.hidden=false;
      box.textContent='复测中断\n\n'+String(error?.message || error)+'\n\n';
      const b=doc.createElement('button');b.type='button';b.textContent='返回标题';
      b.addEventListener('click',()=>{box.hidden=true;home();});
      box.appendChild(b);b.focus();
    }
    function safe(f){try{return f();}catch(error){fatal(error);}}
    function resize(){
      const w=Math.max(1,root.clientWidth||win.innerWidth);
      const h=Math.max(1,root.clientHeight||win.innerHeight);
      const dpr=Math.min(win.devicePixelRatio||1,2);
      dial?.resize(w,h,dpr);view?.resize(w,h,dpr);
      instrumentInstance?.refresh?.();
      if(mode==='dialog'&&session&&view)previewPending=true;
      dirty=true;
    }
    function changed(which){
      root.style.setProperty('--scale',String(settings.fontScale));
      doc.documentElement.style.setProperty('--scale',String(settings.fontScale));
      root.classList.toggle('reduced',settings.reducedMotion);
      root.classList.toggle('high',settings.highContrast);
      if(which==='backend'&&view){view.destroy();view=null;}
      if(which==='bindings'||which==='guidance'||which==='dragLook')lookMode='';
      if(which==='reducedMotion')resize();
      audio.configure(settings,mode==='play');
      if(which==='mute'&&!settings.mute)audio.unlock();
      if(which)lib.saveSettings();
      dirty=true;
    }
    function clearMotion() {
      keys.clear();drag=null;sprinting=false;
      if(session?.player)session.stop();
      cancelGuide();
    }
    function cancelGuide(notify=false){
      if(activeGuide){
        activeGuide.cancel();
        activeGuide=null;
        if(notify)toast('引路已中止',1300);
      }
      el('route').textContent='';
    }
    function release(){
      captured=false;
      if(doc.pointerLockElement===viewport) {
        try {doc.exitPointerLock?.();}catch{}
      }
    }
    function lockDenied() {
      if(mode!=='play'||captured||settings.dragLook)return;
      if(!lockFailed)toast(viewport.requestPointerLock?
        '按住左键拖动视角，或使用方向键。点击画面可重试锁定。':
        '按住左键拖动视角，轻点操作。也可以使用方向键转向。');
      lockFailed=true;
      lookMode='';
    }
    function pointer() {
      if(mode!=='play'||settings.dragLook||doc.pointerLockElement===viewport)return;
      if(!viewport.requestPointerLock){lockDenied();return;}
      try {viewport.requestPointerLock()?.catch(lockDenied);}catch{lockDenied();}
    }
    function display(next){
      if(mode!==next){el('toast').hidden=true;toastEnd=0;}
      if(mode==='instrument'&&liveSurvey)clearMotion();
      if(next!=='instrument') {liveSurvey=false;labMode=false;}
      mode=next;root.dataset.mode=mode;
      if(next!=='play') {
        clearMotion();release();inspecting=false;
        setText(el('captions'),'');
      }
      if(next!=='instrument'&&instrumentInstance) {
        instrumentInstance.destroy();instrumentInstance=null;
        instrumentHost.replaceChildren();labReturn=null;
      }
      const titleVisible=mode==='title'||(!session&&mode==='dialog');
      el('title').hidden=!titleVisible;
      el('title').inert=mode!=='title';
      el('viewport').hidden=!session || mode==='title';
      viewport.inert=mode!=='play';
      el('overlays').hidden=mode!=='dialog';
      el('hud').hidden=mode!=='play';
      instrumentHost.hidden=mode!=='instrument';
      if(mode!=='error')el('fatal').hidden=true;
      if(titleVisible&&!dial){dial=game.Title.create(el('dial'));resize();}
      if(session&&dial) {dial.destroy();dial=null;}
      if(mode!=='dialog')ui.clear();
      audio.configure(settings,mode==='play');
      lastTime=null;dirty=true;lookMode='';
    }
    function startView(){
      if(!view){
        view=game.View.create(viewport,{geometry:g,renderer,backend:settings.backend,
          timing:settings.showFPS,adaptive:options.adaptive!==false});
        resize();
      }
    }
    function play(){
      if(!session)return ui.menu();
      if(session.ending)return ui.ending(session.ending);
      session.closePanel();
      display('play');
      audio.unlock();
      viewport.focus({preventScroll:true});
      pointer();
      startView();
      draw(0,true);
      showAwards();
      fpsStart=now();fpsCount=0;fps=0;
    }
    function save(automatic=true){
      if(!session)return;
      if(automatic&&autoConflict)return;
      try {
        if(mode==='instrument'&&instrumentInstance&&!labMode)session.points=instrumentInstance.getPoints();
        const result=lib.save(session,automatic?undefined:'manual1');
        if(result.conflict){
          autoConflict=true;
          toast('另一窗口更新了自动存档。本站已暂停自动写入，请另存到手动槽。',6200);
        }
        autoAt=session.elapsed+22;
        if(result.unchanged)return result;
        const saved=el('saved');
        saved.classList.toggle('warn',!result.persistent);
        saved.textContent=result.conflict?'自动保存已暂停':result.persistent?
          (automatic?'已自动保存':'已快速保存'):'临时记录 · 请导出';
        saveEnd=result.persistent?now()+2300:Infinity;
        if(!automatic)toast(result.persistent?'已写入手动一':'已暂存。请在存档管理中导出文件。');
        return result;
      } catch(error){
        setText(el('saved'),'写入失败 · 请导出');
        saveEnd=Infinity;
        toast('未能保存 · '+error.message,6200);
      }
    }
    function showAwards() {
      if(!newAwards.size||mode!=='play')return;
      const titles=Array.from(newAwards,id=>game.Profile.achievements[id][0]);
      newAwards.clear();
      const note=el('earned');
      note.textContent='◆　'+titles.join('　·　');
      note.hidden=false;
      note.dataset.until=String(now()+3500);
    }
    function handle(previous,resume=false,initial=false) {
      const batch=session.drain();
      let screen=null,changed=false,walk=0,comment='',feedback='';
      for(const ev of batch){
        switch(ev.type){
          case 'probe':probe.show(ev.probe,now(),settings);sound('probe',ev.probe);break;
          case 'sound': sound(ev.id);break;
          case 'checkpoint': changed=true;break;
          case 'message': comment=ev.text;break;
          case 'panel':case 'notice':case 'document':case 'ending':screen=ev;break;
          case 'traverse':walk=ev.sign;break;
          case 'travel': {
            arrival=now()+6500;
            screen={type:'arrival',text:ev.text||session.description.arrival||session.description.objective};
            break;
          }
        }
        if(['achievement','chapter','document','ending'].includes(ev.type)){
          try {for(const id of lib.record(session,ev).fresh)newAwards.add(id);}
          catch(error){feedback='研究档案未写入 · '+error.message;}
        }
      }
      if(changed&&!initial)save();
      if(screen) {
        if(screen.type==='arrival'){ui.arrive(screen.text);previewPending=true;}
        if(screen.type==='panel')ui.panel(screen,previous);
        if(screen.type==='notice')ui.notice(screen.title,screen.text);
        if(screen.type==='document')ui.documentPage(screen);
        if(screen.type==='ending')ui.ending(screen);
      }
      if(walk){
        if(mode!=='play')play();
        activeGuide=game.Guide.traverse(session,walk);
        if(!activeGuide)toast('请在轴线附近面对接缝，沿线走过。');
        else toast('开始过缝。穿过后请沿同一方向继续。');
      }
      if(resume&&!screen&&!walk&&mode!=='play')play();
      if(feedback||comment)toast(feedback||comment);
      showAwards();
      dirty=dirty||changed;
      return !!screen||!!walk;
    }
    function perform(fn,previous) {
      cancelGuide();
      fn();
      handle(previous,true);
      if(mode==='play')dirty=true;
    }
    function launch(s,intro,expectedRaw) {
      if(!lib.watch(s.campaign.id,expectedRaw)){
        if(!session)ui.menu();else ui.pause();
        toast('另一窗口已更新自动存档。本次未切换，请重新选择记录。',5500);
        return false;
      }
      clearMotion();
      homing?.clear();
      session=s;
      ambience.reset();
      newAwards.clear();el('earned').hidden=true;
      autoConflict=false;autoAt=0;
      playTime=s.elapsed;arrival=now()+5500;
      fpsStart=now();fpsCount=0;fps=0;statsSamples=0;statsTime=0;
      lastObjective=lastFocus='';viewRevision=-1;
      handle(undefined,false,true);
      save();
      if(intro){ui.intro();previewPending=true;}
      else {
        if(!s.ending){play();toast('已调取　·　'+s.scene.title);}
      }
      return true;
    }
    function start(id,ch,expectedRaw){return launch(lib.begin(id,ch),true,expectedRaw);}
    function load(r){
      const expected=r.expectedAuto===undefined&&r.slot===lib.autoslot(r.payload.campaign)?r.raw:r.expectedAuto;
      return launch(lib.resume(r),false,expected);
    }
    function undo(){perform(()=>session.undo());}
    function reopen() {
      if(!session.campaign.beforeEnding){undo();return;}
      const data=session.snapshot();
      data.world=session.campaign.beforeEnding(data.world);
      session.restore(data);
      handle();save();play();
    }
    function home(){
      if(session)save();
      clearMotion();
      homing?.clear();
      session=null;
      probe.hide();
      view?.destroy();view=null;
      el('toast').hidden=true;
      ui.menu();
    }
    function guide(id){
      play();
      activeGuide=game.Guide.follow(session,id);
      if(!activeGuide)toast('没有找到安全通路，请换个位置或先检查门闩。');
    }
    function instrument(laboratory=false,back=null) {
      if(laboratory&&!app.labUnlocked)return;
      display('instrument');
      labMode=laboratory;
      const s=session;
      const context=laboratory?lib.get(campaigns[0].id):s;
      if(laboratory){context.start();context.drain();}
      labReturn=()=>{
        if(!laboratory) {
          const points=instrumentInstance?.getPoints();
          if(points)s.points=points;
          save();play();
        } else if(back)back();
        else ui.menu('lab');
      };
      instrumentInstance=game.Instrument.mount(instrumentHost,{
        laboratory,getSnapshot:()=>context.instrumentSnapshot(settings),
        initialPoints:laboratory?[]:s.points,
        onClose:()=>safe(labReturn),
        onLiveChange:laboratory?undefined:enabled=>{
          clearMotion();liveSurvey=!!enabled;lastSurvey=0;lastTime=null;
        },
        onMeasure:data=>safe(()=>{
          context.measure(data);
          if(!laboratory)handle();
          else {
            for(const e of context.drain())if(e.type==='achievement')lib.record(context,e);
          }
        })
      });
    }
    function blindBearing(){
      if(!homing?.available(session)){toast('盲指回程仅在主调查的测区内开放。');return;}
      cancelGuide();
      const pending=homing.state(session)?.pending;
      const result=pending?homing.shoot(session):homing.mark(session);
      if(result.ok)sound('pin');
      if(pending&&result.ok)ui.notice(result.title,result.text,play,'实地测量　/　盲指回程');
      else toast(result.text+(pending||!result.ok?'':'　再按 '+key('homing')+' 留下指向。'),4700);
      lookMode='';dirty=true;
    }
    function keyAction(id) {
      const s=session;
      switch(id) {
        case 'run':if(settings.toggleSprint)sprinting=!sprinting;break;
        case 'interact':perform(()=>s.interact(settings.aimAssist));break;
        case 'inspect':cancelGuide();inspecting=!inspecting;dirty=true;break;
        case 'light':perform(()=>s.toggleLight());dirty=true;break;
        case 'measure':perform(()=>s.pin(false,view?.sight?.(sceneFrame(0),Math.min(8,s.scene.far??Infinity))));break;
        case 'probe':if(now()-probe.triggeredAt>=850)perform(()=>s.ping());break;
        case 'homing':blindBearing();break;
        case 'items':ui.inventory();break;
        case 'journal':ui.archives(play,'job');break;
        case 'hint':perform(()=>s.hint());break;
        case 'undo':undo();break;
        case 'reset':ui.reset();break;
        case 'guide':ui.guide();break;
        case 'aim':
          cancelGuide();
          if(!s.orient(true))toast('这一侧没有可见的设备');
          dirty=true;
          break;
        case 'save':save(false);break;
        case 'load': {
          const quick=lib.read('manual1').current;
          if(quick)ui.confirm('调取快速存档','回到「'+lib.label(quick)+'」。此后的自动进度将被替换。',()=>load(quick),play,'读取',true);
          else toast('手动一还没有记录');
          break;
        }
      }
    }
    function keyDown(e){
      if(e.isComposing||e.ctrlKey||e.metaKey||e.altKey)return;
      if(mode==='instrument') {
        if(liveSurvey&&e.code.startsWith('Arrow')&&e.target?.tagName!=='INPUT') {
          e.preventDefault();if(!e.repeat)keys.add(e.code);return;
        }
        if(e.code==='Escape'||(e.code==='Tab'&&!e.shiftKey&&doc.activeElement?.tagName==='CANVAS')){
          e.preventDefault();if(!e.repeat)labReturn?.();
        }
        return;
      }
      if(mode==='dialog'||mode==='title'){ui.keyDown(e);return;}
      if(mode!=='play')return;
      const code=e.code;
      const action=Object.keys(settings.bindings).find(k=>settings.bindings[k]===code);
      if(!action&&!['Tab','Escape','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(code))return;
      e.preventDefault();
      if(e.repeat||keys.has(code))return;
      keys.add(code);
      if(code==='Escape'){ui.pause();return;}
      if(code==='Tab'){instrument();return;}
      if(['left','right','back','forward'].includes(action)||code.startsWith('Arrow'))cancelGuide(true);
      if(action)keyAction(action);
    }
    function look(x,y){
      if(mode!=='play'||(!x&&!y)||!Number.isFinite(x+y))return;
      if(activeGuide&&Math.abs(x)+Math.abs(y)>3)cancelGuide();
      if(activeGuide)return;
      const scale=.00224*settings.sensitivity*(inspecting?.62:1);
      session.look(-x*scale,y*scale*(settings.invertY?1:-1));
      dirty=true;
    }
    function input(){
      const held=id=>keys.has(settings.bindings[id])?1:0;
      const arrow=direction=>keys.has('Arrow'+direction)?1:0;
      return {forward:held('forward')-held('back'),right:held('right')-held('left'),
        run:settings.toggleSprint?sprinting:!!held('run'),
        yaw:(arrow('Left')-arrow('Right'))*(inspecting?.52:1),
        pitch:(arrow('Up')-arrow('Down'))*(inspecting?.52:1)};
    }
    function updateLabels(frame,focus) {
      const root=el('labels');
      if(!inspecting&&!activeGuide) {
        if(root.childElementCount)root.replaceChildren();
        return;
      }
      const w=viewport.clientWidth,h=viewport.clientHeight,player=session.player;
      if(h<385||w<490){
        if(root.childElementCount)root.replaceChildren();
        return;
      }
      const labels=[];
      for(const e of session.scene.entities) {
        if(e.hidden||!e.interactive||(!inspecting&&e.id!==activeGuide?.route.id))continue;
        const z=e.top-.12*(e.top-e.bottom);
        const q=game.View.project(frame,e.p,z,w,h);
        if(!q||q.x<.06*w||q.x>.94*w||q.y<.1*h||q.y>.9*h||q.distance>(session.scene.far??4))continue;
        const yaw=g.bearing(player.p,e.p);
        const pitch=Math.atan2(z-player.eye-session.scene.floor,g.distance(player.p,e.p));
        const hit=g.ray({...player,yaw,pitch},session.scene,q.distance+.01);
        if(hit?.entity.id!==e.id)continue;
        labels.push({e,q,selected:e.id===focus?.entity.id});
      }
      labels.sort((a,b)=>Number(b.selected)-Number(a.selected)||a.q.distance-b.q.distance);
      const used=[];
      for(const {q,e,selected} of labels){
        if(used.length>=5)break;
        if(used.some(p=>Math.abs(p.x-q.x)<155&&Math.abs(p.y-q.y)<36))continue;
        const index=used.length;
        let node=root.children[index];
        if(!node){node=doc.createElement('span');root.appendChild(node);}
        node.className='world-label'+(selected?' selected':'');
        setText(node,e.label);
        node.style.left=q.x.toFixed(1)+'px';
        node.style.top=Math.min(h*.85,q.y-14).toFixed(1)+'px';
        used.push(q);
      }
      while(root.childElementCount>used.length)root.lastChild.remove();
    }
    function commands(){
      const aiming=homing?.state(session)?.pending;
      const compact=viewport.clientWidth<880*settings.fontScale||viewport.clientHeight<420;
      const state=[settings.guidance,settings.dragLook,captured,now()<arrival,inspecting,lockFailed,aiming,compact].join('/');
      if(state===lookMode)return;
      lookMode=state;
      const area=el('commands');
      area.replaceChildren();
      if(!settings.guidance)return;
      const parts=[];
      if(!captured&&!compact)parts.push([settings.dragLook||!viewport.requestPointerLock?'左键拖动':'点击 / 拖动','视角']);
      if(aiming)parts.push([key('homing'),'指回起点'],[key('journal'),'复核纸']);
      else if(inspecting)parts.push([key('inspect'),'退出近看'],[key('measure'),'落钉'],[key('probe'),'敲测']);
      else if(compact)parts.push([key('interact'),'操作'],[key('guide'),'引路'],[key('journal'),'工单']);
      else if(now()<arrival)parts.push([key('forward')+key('left')+key('back')+key('right'),'移动'],[key('interact'),'操作']);
      else parts.push([key('inspect'),'近看'],[key('probe'),'敲测'],[key('journal'),'工单'],[key('hint'),'提示']);
      if(!compact)parts.push([key('guide'),'引路'],['Tab','观察仪']);
      parts.push(['Esc','暂停']);
      for(const [keyName,action] of parts){
        const tag=doc.createElement('span'),kbd=doc.createElement('kbd');
        kbd.textContent=keyName;
        tag.append(kbd,' '+action);
        area.appendChild(tag);
      }
    }
    function hud(frame,hit,near,force) {
      const t=now();
      if(t-lastHud<52&&!force)return;
      lastHud=t;
      const s=session;
      if(viewRevision!==s.scene.revision||lastObjective!==s.description.objective||force) {
        const id=s.campaign.chapters.findIndex(c=>c.id===s.chapterId)+1;
        const item=s.description.inventory.find(o=>o.held||o.id===s.selected);
        setText(el('location'),String(id).padStart(2,'0')+'　/　'+s.scene.title);
        setText(el('objective'),s.description.objective);
        setText(el('held'),item?'持有　'+item.label:'');
        lastObjective=s.description.objective;
        viewRevision=s.scene.revision;
      }
      setText(el('power'),s.flashlight?'◉  手电  ·  亮':'○  手电  ·  '+key('light'));
      el('power').classList.toggle('on',s.flashlight);
      const target=hit?.entity;
      const prompt=target?
        (near?'〔 '+key('interact')+' 〕  ':'')+target.label+
          (near?'':settings.guidance?'   ·   走近操作':''):'';
      const text=prompt+(target&&settings.guidance?'   '+g.distance(s.player.p,target.p).toFixed(2):'');
      if(text!==lastFocus||force) {
        setText(el('focus-readout'),prompt);
        lastFocus=text;setText(el('focus-info'),text);
        el('focus-info').classList.toggle('far',!near);
        el('reticle').classList.toggle('hot',!!near);
      }
      setText(el('look-info'),inspecting?(target?.info||'近看　·　'+key('measure')+' 放置测量钉'):'');
      if(activeGuide) {
        const e=s.scene.entities.find(e=>e.id===activeGuide.route.id);
        setText(el('route'),'引路　·　'+(e?.label||'过缝')+'　/　移动键中止');
      }
      updateLabels(frame,hit);
      commands();
      setText(el('stats'),settings.showFPS?(fps?Math.round(fps):'…')+' FPS　'+view.stats.width+'×'+view.stats.height+
        '\n'+view.source+'  CPU '+view.stats.frameMs.toFixed(1)+' ms':'');
    }
    function sceneFrame(dt,focusId=null) {
      const s=session;
      return {scene:s.scene,player:s.player,time:settings.reducedMotion?0:playTime,dt,focusId,
        flashlight:s.flashlight,settings:inspecting?{...settings,fov:settings.fov*.58}:settings};
    }
    function draw(dt,force=false){
      if(mode!=='play'||!view||!session)return;
      const s=session;
      const hit=s.target(8);
      const near=!!hit&&hit.distance<=(s.scene.reach??2.1)+1e-10&&
        (!hit.entity.reach||g.distance(s.player.p,hit.entity.p)<=hit.entity.reach+1e-10);
      const frame=sceneFrame(dt,near&&settings.highlight?hit.entity.id:null);
      const t=now();
      const p=s.player;
      const moving=Math.abs(p.vx)+Math.abs(p.vy)>.0001||keys.size>0||activeGuide;
      if(force||dirty||moving||!settings.reducedMotion||t-lastDraw>250||settings.showFPS) {
        view.render(frame);
        lastDraw=t;
        fpsCount++;statsSamples++;
        statsTime+=view.stats.frameMs;
      }
      if(t-fpsStart>=550){
        fps=1000*fpsCount/Math.max(t-fpsStart,1);
        fpsStart=t;fpsCount=0;
      }
      hud(frame,hit,near,force||dirty);
      dirty=false;
    }
    function step(ts){
      const dt=lastTime==null?0:Math.min(.15,Math.max(0,(ts-lastTime)*.001));
      lastTime=ts;
      if(ts>=toastEnd)el('toast').hidden=true;
      if(ts>=saveEnd)setText(el('saved'),'');
      if(ts>=captionEnd)setText(el('captions'),'');
      const note=el('earned');
      if(!note.hidden&&ts>=Number(note.dataset.until))note.hidden=true;
      if(previewPending) {
        if(mode==='dialog'&&session&&!session.ending){
          startView();
          view.render(sceneFrame(0));
        }
        previewPending=false;
      }
      if(mode==='title'&&dial){titleTime+=dt;dial.render(titleTime,settings.reducedMotion);}
      if(mode==='instrument'&&liveSurvey&&!doc.hidden&&session) {
        const held=side=>keys.has('Arrow'+side)?1:0;
        session.advance(dt,{forward:held('Up')-held('Down'),yaw:held('Left')-held('Right')});
        if(session.events.length)handle();
        if(ts-lastSurvey>=45){instrumentInstance?.refresh();lastSurvey=ts;}
        if(session.elapsed>=autoAt)save();
        return;
      }
      if(mode!=='play'||doc.hidden)return;
      playTime+=dt;
      probe.step(ts,session.lastProbe,settings);
      if(activeGuide) {
        activeGuide.update(dt);dirty=true;
        if(activeGuide.done){
          const ok=activeGuide.ok;
          activeGuide=null;el('route').textContent='';
          if(!ok)toast('引路暂停 · 可手动走近或更换目标');
          else if(session.target())toast('已走近 · '+key('interact')+' 操作',1450);
        }
      } else session.advance(dt,input());
      if(session.events.length)handle();
      if(session.elapsed>=autoAt)save();
      if(mode==='play'&&settings.environment) {
        const {room,cue}=ambience.update(session,dt);
        if(room)audio.space(room);
        if(cue)sound(cue.id,cue);
      }
      draw(dt);
    }
    function loop(ts) {
      if(!alive)return;
      if(mode!=='error')safe(()=>step(ts));
      frameId=win.requestAnimationFrame(loop);
    }
    function suspend(){
      clearMotion();
      ui.cancelCapture();
      if(mode==='play'){save();ui.pause();}
      else if(liveSurvey)save();
      audio.suspend();
      lastTime=null;
    }
    function destroy(){
      alive=false;
      win.cancelAnimationFrame(frameId);release();
      for(const remove of listeners)remove();
      instrumentInstance?.destroy();dial?.destroy();view?.destroy();audio.destroy();
    }
    function diagnostics() {
      return {version:game.version,mode,source:{geometry:g.source,view:view?.source||null,
        world:session?.campaign.source||session?.campaign.id||campaigns[0].id},
        issue,viewReason:view?.reason||'',focused:session?.target()?.entity.id??null,
        scene:session?.scene.id??null,chapter:session?.chapterId??null,
        movingTo:activeGuide?.route.id??null,locked:captured,inspect:inspecting,liveSurvey,
        measuredFrames:statsSamples,meanSubmissionMs:statsSamples?statsTime/statsSamples:0,
        fps,stats:view?.stats??null,ending:session?.ending?.id??null,storage:lib.vault.persistent,
        audio:audio.status};
    }
    const app={doc,lib,settings,campaigns,world,audio,key,display,changed,play,home,start,load,guide,instrument,homing,bench,
      portfolio:game.Portfolio?()=>game.Portfolio.create(runtime):null,
      save,perform,undo,reopen,toast,safe,destroy,diagnostics,get session(){return session;},
      get mode(){return mode;},get view(){return view;},
      get labUnlocked(){return !!lib.profile.projects[campaigns[0].id]?.endings.length;}};
    ui=game.Screens.create(app);
    listen(doc,'keydown',e=>safe(()=>keyDown(e)));
    listen(doc,'keyup',e=>keys.delete(e.code));
    listen(instrumentHost,'focusin',e=>{
      if(liveSurvey&&e.target?.tagName==='INPUT')clearMotion();
    });
    listen(doc,'pointerlockchange',()=>safe(()=>{
      const was=captured;
      captured=doc.pointerLockElement===viewport;
      if(captured&&mode!=='play'){release();return;}
      if(captured){drag=null;lockFailed=false;}
      else if(was&&mode==='play')ui.pause();
      lookMode='';
    }));
    listen(doc,'pointerlockerror',lockDenied);
    listen(doc,'mousemove',e=>{if(captured)look(e.movementX,e.movementY);});
    listen(viewport,'pointerdown',e=>safe(()=>{
      if(mode!=='play')return;
      e.preventDefault();audio.unlock();
      if(e.button===2){keyAction('inspect');return;}
      if(e.button!==0)return;
      if(captured){keyAction('interact');return;}
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
      try {viewport.setPointerCapture?.(e.pointerId);}catch{}
    }));
    listen(viewport,'pointermove',e=>{
      if(mode!=='play'||!drag||captured||e.pointerId!==drag.id)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!drag.moved&&Math.abs(dx)+Math.abs(dy)<3)return;
      drag.moved=true;drag.x=e.clientX;drag.y=e.clientY;look(dx,dy);
    });
    listen(viewport,'pointerup',e=>safe(()=>{
      if(!drag||drag.id!==e.pointerId)return;
      const moved=drag.moved;drag=null;
      if(!moved&&mode==='play'&&!captured){
        if(settings.dragLook||!viewport.requestPointerLock)keyAction('interact');
        else pointer();
      }
    }));
    listen(viewport,'pointercancel',()=>{drag=null;});
    listen(viewport,'contextmenu',e=>e.preventDefault());
    listen(doc,'visibilitychange',()=>safe(()=>{if(doc.hidden)suspend();else lastTime=null;}));
    listen(win,'blur',()=>safe(suspend));
    listen(win,'pagehide',()=>safe(()=>{if(session)save();}));
    listen(win,'resize',()=>safe(resize));
    listen(win,'storage',e=>{
      if(e.key?.startsWith(game.Storage.prefix+'profile.'))lib.refreshProfile();
      if(e.key?.startsWith(game.Storage.prefix)&&mode==='title')ui.menu(doc.activeElement?.dataset?.action);
    });
    changed();
    ui.menu();
    if(issue)toast((campaigns[0].id==='field'?'':'主调查暂不可用，已装入独立校准练习。')+issue,6500);
    frameId=win.requestAnimationFrame(loop);
    return Object.freeze({destroy,diagnostics,snapshot:()=>session?.snapshot()||null});
  }
  game.createRuntime=createRuntime;
  game.createApp=create;
  if(global.document?.getElementById('game')){
    try {game.running=create();}
    catch(error) {
      console.error(error);
      const box=global.document.getElementById('fatal');
      box.hidden=false;box.textContent='无法启动 · '+error.message+'\n请重新打开完整目录内的 index.html。';
    }
  }
})(globalThis);
