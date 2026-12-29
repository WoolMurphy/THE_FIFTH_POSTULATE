(function installProfile(global) {
  'use strict';
  const game = (global.FP ??= {}).game ??= {};
  const entries = [
    ['forward','前进','KeyW'], ['back','后退','KeyS'], ['left','左移','KeyA'], ['right','右移','KeyD'],
    ['run','奔跑','ShiftLeft'], ['interact','操作 / 使用','KeyE'], ['inspect','近看','KeyQ'],
    ['light','手电筒','KeyF'], ['measure','测量钉','KeyM'], ['items','随身物品','KeyI'],
    ['journal','研究档案','KeyJ'], ['hint','分级提示','KeyH'], ['undo','撤销操作','KeyZ'],
    ['reset','重置本章','KeyR'], ['save','快速存档','KeyK'], ['load','读取快存','KeyL'],
    ['guide','场内引路','KeyG'], ['aim','对准下个设备','KeyX'], ['probe','敲击测杆','KeyC'],
    ['homing','盲指回程','KeyB']
  ].map(([id, label, key]) => Object.freeze({id,label,key}));
  const defaults = Object.freeze(Object.fromEntries(entries.map(({id,key}) => [id,key])));
  const optionKeys = ['invertY','toggleSprint','reducedMotion','highContrast','captions',
    'guidance','showFPS','aimAssist','dragLook','mute','environment','highlight'];
  const allowed = code => typeof code === 'string' &&
    /^(Key[A-Z]|Digit[0-9]|ShiftLeft|ShiftRight|Space|BracketLeft|BracketRight|Comma|Period|Slash|Semicolon|Minus|Equal)$/.test(code);
  function displayKey(code) {
    return ({ShiftLeft:'左 Shift',ShiftRight:'右 Shift',Space:'空格',BracketLeft:'[',BracketRight:']',
      Comma:',',Period:'.',Slash:'/',Semicolon:';',Minus:'−',Equal:'=',ArrowUp:'↑',ArrowDown:'↓',
      ArrowLeft:'←',ArrowRight:'→',Escape:'Esc',Enter:'回车'})[code] || String(code).replace(/^(Key|Digit)/,'');
  }
  function remap(bindings, action, key) {
    if (!Object.hasOwn(defaults,action) || !allowed(key)) throw new Error('请选择字母、数字、空格、Shift 或标点键');
    const next = {...bindings};
    const other = Object.keys(defaults).find(id => next[id] === key);
    if (other) next[other] = next[action];
    next[action] = key;
    return next;
  }
  function settings(source = {}, osReducedMotion = false) {
    source = source || {};
    const toggle = (id, fallback = false) => typeof source[id] === 'boolean' ? source[id] : fallback;
    const number = (id,min,max,fallback) => Number.isFinite(source[id]) ? Math.max(min,Math.min(max,source[id])) : fallback;
    const select = (key, options, fallback) => options.includes(source[key]) ? source[key] : fallback;
    const bindings = {...defaults};
    const stored={...source.bindings};
    // Keep preview keymaps even if the new default keys are already in use.
    const occupied=new Set(Object.values(stored));
    for(const id of ['probe','homing'])if(!stored[id]){
      const order=[defaults[id],...Array.from('VNJYTUOPABCDEFHIKLMQRSWXZG',s=>'Key'+s)];
      stored[id]=order.find(key=>!occupied.has(key));
      occupied.add(stored[id]);
    }
    const candidates = Object.keys(defaults).map(id => stored[id]);
    if (candidates.every(allowed) && new Set(candidates).size === entries.length) {
      for (const id of Object.keys(bindings)) bindings[id] = stored[id];
    }
    const result = {
      fov:number('fov',48,94,72),
      brightness:number('brightness',0.65,1.65,1),
      sensitivity:number('sensitivity',0.25,3,1),
      volume:number('volume',0,1,0.44),
      fontScale:number('fontScale',0.9,1.4,1),
      quality:select('quality',['low','medium','high'],'medium'),
      backend:select('backend',['auto','webgl','canvas'],'auto'),
      bindings
    };
    for (const id of optionKeys) {
      result[id] = toggle(id, ['captions','guidance','environment'].includes(id) || (id === 'reducedMotion' && osReducedMotion));
    }
    return result;
  }
  const achievements = Object.freeze({
    contact: ['值班员','让第一台设备回应。'],
    survey: ['留下刻度','在现场标记两处不同的位置。'],
    triangle: ['缺的一角','在世界观察仪中完成一次非退化三角测量。'],
    archive: ['未归还的卷宗','在同一项目下收录三份档案。'],
    transit: ['隔离门之后','到达下一处实验场地。'],
    complete: ['越过公设','取得第一份交接回执。'],
    second: ['复写纸','在同一项目中记录两种不同的结局。'],
    secret: ['暗房','发现一条未列入索引的记录。']
  });
  const clean = (v,n) => typeof v === 'string' ? v.slice(0,n) : '';
  const ids = (a, max) => Array.isArray(a) ?
    [...new Set(a.map(v => clean(v,100)).filter(Boolean))].slice(-max) : [];
  function copyDoc(d) {
    const doc={id:clean(d?.id,100),title:clean(d?.title,150),text:clean(d?.text,12000)};
    if(doc.id==='needle-stub'&&d.verified===true)doc.verified=true;
    const goodPoint=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y)&&Math.hypot(p.x,p.y)<1;
    const angle=a=>Number.isFinite(a)&&a>0&&a<Math.PI;
    if(doc.id==='angle-paper' && Array.isArray(d.angles) && d.angles.length===2 &&
      d.angles.every(a=>angle(a?.alpha)&&angle(a?.beta)&&goodPoint(a?.foot)&&goodPoint(a?.end))){
      doc.angles=d.angles.map(({alpha,beta,foot,end,glyph})=>({
        alpha,beta,gap:Math.PI-alpha-beta,glyph:clean(glyph,12),foot:{x:foot.x,y:foot.y},end:{x:end.x,y:end.y}
      }));
    }
    return doc;
  }
  function profile(source = {}) {
    const progress = {};
    const projects = Object.entries(source?.projects || {}).slice(0,12);
    for (const [k, item] of projects) {
      if (!/^[a-z][\w-]{0,47}$/.test(k) || ['constructor','prototype','__proto__'].includes(k)) continue;
      const docs = Array.isArray(item?.documents) ? item.documents.map(copyDoc).filter(d => d.id && d.title && d.text).slice(-72) : [];
      progress[k] = {chapters:ids(item?.chapters,100), documents:docs, endings:ids(item?.endings,20)};
    }
    return {projects:progress, awards:ids(source?.awards,60).filter(id => Object.hasOwn(achievements,id))};
  }
  function project(record, campaign) {
    const id = campaign.id;
    if (!Object.hasOwn(record.projects,id)) record.projects[id] = {chapters:[],documents:[],endings:[]};
    return record.projects[id];
  }
  function recordEvent(record, campaign, ev) {
    const p = project(record,campaign);
    const fresh = [];
    let changed = false;
    const add = (list,id) => {
      if (!id || list.includes(id)) return false;
      list.push(id);
      changed = true;
      return true;
    };
    function award(id) {
      if (Object.hasOwn(achievements,id) && add(record.awards,id)) fresh.push(id);
    }
    if (ev.type === 'chapter') add(p.chapters,ev.id);
    if (ev.type === 'document') {
      const doc = copyDoc(ev);
      if (doc.id && doc.title && doc.text) {
        const prior=p.documents.findIndex(d=>d.id===doc.id);
        if(prior>=0){
          const old=p.documents[prior];
          // Only replace an existing receipt when a newly collected source
          // supplies another line, or a missing technical diagram was recovered.
          const richer=doc.id==='addendum' && old.text.split('\n').every(line=>doc.text.includes(line)) &&
            doc.text.length>old.text.length;
          const completeStub=doc.id==='needle-stub'&&!old.verified&&
            (doc.verified||doc.text.split('\n').length>old.text.split('\n').length);
          if(richer||completeStub||(!old.angles&&doc.angles)){p.documents[prior]=doc;changed=true;}
          return {changed,fresh};
        }
        p.documents.push(doc);
        if (p.documents.length > 72) p.documents.shift();
        changed = true;
        if (p.documents.length >= 3) award('archive');
      }
    }
    if (ev.type === 'ending') {
      add(p.endings,ev.id);
      award('complete');
      if (p.endings.length > 1) award('second');
    }
    if (ev.type === 'achievement') award(ev.id);
    return {changed,fresh};
  }
  function merge(stored,active) {
    const result=profile(stored);
    const local=profile(active);
    for(const award of local.awards)if(!result.awards.includes(award))result.awards.push(award);
    for(const [id,items] of Object.entries(local.projects)) {
      const campaign={id};
      for(const chapter of items.chapters)recordEvent(result,campaign,{type:'chapter',id:chapter});
      for(const doc of items.documents)recordEvent(result,campaign,{type:'document',...doc});
      for(const ending of items.endings)recordEvent(result,campaign,{type:'ending',id:ending});
    }
    return result;
  }
  game.Profile = Object.freeze({entries,defaults,displayKey,remap,settings,achievements,profile,project,recordEvent,merge});
})(globalThis);
