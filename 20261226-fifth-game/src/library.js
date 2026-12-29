// Preservation and discovery of genuine chapter entrances, independent of the DOM.
(function installLibrary(global) {
  'use strict';
  const game = (global.FP ??= {}).game ??= {};
  const autoslot=id=>'auto.'+id;
  const entry=(campaign,id)=>'entry.'+campaign+'.'+id;
  // Reopening a save, a second pagehide, or waiting without moving should
  // preserve the preceding distinct generation. A restored body is at rest.
  const comparable=s=>JSON.stringify({...s,elapsed:0,player:{...s.player,vx:0,vy:0}});
  function create({geometry,campaigns,vault=game.Storage.create(),reducedMotion=false}) {
    const index=new Map(campaigns.map(c=>[c.id,c]));
    const profile=game.Profile.profile(vault.read('profile').current?.payload);
    const settings=game.Profile.settings(vault.read('settings').current?.payload,reducedMotion);
    const get=id=> {
      const campaign=index.get(id);
      if(!campaign)throw new Error('找不到记录所属的场地');
      return game.Session.create({geometry,campaign});
    };
    const canRead=data=>{
      try {return get(data?.campaign).canRestore(data);} catch {return false;}
    };
    function read(id){
      const records=vault.read(id,canRead);
      if(id.startsWith('entry.'))return records;
      for(const record of [records.current,records.previous]){
        if(!record)continue;
        const auto=autoslot(record.payload.campaign);
        record.slot=id;
        // Even selecting the previous generation intentionally must not
        // discard an unrelated update made while confirmation was open.
        record.expectedAuto=(id===auto?records:vault.read(auto,canRead)).current?.raw??null;
      }
      return records;
    }
    const slots=[...campaigns.map(c=>autoslot(c.id)),'manual1','manual2','manual3','manual4'];
    const current=new Map();
    function latest(){
      const recent=vault.read('resume').current?.payload;
      if(recent&&slots.includes(recent.slot)){
        const record=read(recent.slot).current;
        if(record&&recent.sum===game.Storage.checksum(record.raw))return record;
      }
      let choice=null;
      for(const id of slots){
        const record=read(id).current;
        if(record&&(!choice||record.time>choice.time))choice={...record,slot:id};
      }
      return choice;
    }
    function begin(id,which) {
      const s=get(id);
      if(which&&which!==s.campaign.chapters[0].id){
        const record=read(entry(id,which)).current;
        if(!record)throw new Error('尚未保存此章入口');
        s.restore(record.payload);
      } else s.start();
      return s;
    }
    function resume(record) {
      const s=get(record?.payload?.campaign);
      s.restore(record.payload);
      return s;
    }
    function watch(id,expectedRaw) {
      const slot=autoslot(id);
      const observed=read(slot).current?.raw??null;
      if(expectedRaw!==undefined&&observed!==expectedRaw)return false;
      current.set(slot,observed);
      return true;
    }
    // A failed autosave may be followed by a successful one after quota
    // becomes available. The original visit and achievements cannot always
    // fire a second time. Retry only these derived, non-user-managed slots.
    function recoverMetadata() {
      for (const [slot] of vault.warnings||[]) {
        if(slot!=='profile'&&!slot.startsWith('entry.'))continue;
        const validate=slot==='profile'?undefined:canRead;
        const local=vault.read(slot,validate).current;
        if(!local||local.persistent)continue;
        try {
          vault.write(slot,local.payload,{validate,expectedRaw:local.raw,unchanged:()=>true});
        } catch { /* The source file remains valid even when metadata exceeds quota. */ }
      }
    }
    function save(s,slot=autoslot(s.campaign.id),expectedRaw) {
      const automatic=slot===autoslot(s.campaign.id);
      if(!automatic&&!/^manual[1-4]$/.test(slot))throw new Error('写入槽位无效');
      const opts={validate:canRead};
      if(automatic)opts.unchanged=(a,b)=>comparable(a)===comparable(b);
      if(automatic&&current.has(slot))opts.expectedRaw=current.get(slot);
      if(!automatic&&expectedRaw!==undefined)opts.expectedRaw=expectedRaw;
      const result=vault.write(slot,s.snapshot(),opts);
      if(result.ok&&automatic)current.set(slot,result.raw);
      if(result.ok){
        // A bookmark can move between two campaigns without occupying a
        // second generation in either autosave. The file remains authoritative.
        const sum=game.Storage.checksum(result.raw);
        try {
          vault.write('resume',{slot,sum},{unchanged:(old,next)=>old.slot===next.slot&&old.sum===next.sum});
        } catch { /* A missing bookmark falls back to a scan by time. */ }
        if(result.persistent)recoverMetadata();
      }
      return result;
    }
    function refreshProfile() {
      const latest=vault.read('profile').current;
      Object.assign(profile,game.Profile.merge(latest?.payload,profile));
      return latest?.raw??null;
    }
    function record(s,ev) {
      const campaign=s.campaign;
      let expectedRaw=refreshProfile();
      const result=game.Profile.recordEvent(profile,campaign,ev);
      function register(item) {
        const sync=game.Profile.recordEvent(profile,campaign,{type:'document',id:item.id,title:item.label,
          text:item.text,angles:item.angles,verified:item.verified});
        result.changed ||= sync.changed;
        result.fresh.push(...sync.fresh);
      }
      // The attached slip changes at the instant of collection. The player
      // may inspect the archive now, without going through the return door.
      if(ev.type==='document'&&campaign.id==='field'&&['secret-4','secret-6'].includes(ev.id)) {
        const slip=s.description.inventory.find(i=>i.id==='addendum'&&i.document);
        if(slip)register(slip);
      }
      if(ev.type==='chapter') {
        const entries=campaign.entrances?.(s.world)??new Map([[ev.id,s.world]]);
        for(const [id,state] of entries) {
          if(id!==ev.id){
            const known=game.Profile.recordEvent(profile,campaign,{type:'chapter',id});
            result.changed ||= known.changed;
          }
          if(id===campaign.chapters[0].id)continue;
          const slot=entry(campaign.id,id);
          if(read(slot).current)continue;
          const incoming=get(campaign.id);
          incoming.startAt(state);
          if(incoming.chapterId!==id)throw new Error('入口与索引不一致');
          // Keep the measured timing and lamp on a genuine in-game arrival.
          const sameLedger=Array.isArray(state.actions)&&JSON.stringify(s.world.actions)===JSON.stringify(state.actions);
          if(s.scene.id===incoming.scene.id&&!s.ending&&s.trail.length===1&&
            (ev.arrival||(sameLedger&&geometry.distance(s.player.p,incoming.player.p)<1e-9))){
            incoming.elapsed=s.elapsed;
            incoming.flashlight=s.flashlight;
          }
          vault.write(slot,incoming.snapshot(),{validate:canRead,expectedRaw:null});
        }
        // Portable saves can bring documents to a fresh machine.
        for(const item of s.description.inventory.filter(it=>it.document)){
          register(item);
          if((campaign.id==='field'&&item.id.startsWith('secret-'))||
            (campaign.id==='calibration'&&item.id==='proof')){
            const secret=game.Profile.recordEvent(profile,campaign,{type:'achievement',id:'secret'});
            result.changed ||= secret.changed;
            result.fresh.push(...secret.fresh);
          }
        }
      }
      if(result.changed){
        for(let attempt=0;attempt<3;attempt++){
          const output=vault.write('profile',profile,{expectedRaw});
          if(!output.conflict)return result;
          expectedRaw=refreshProfile();
        }
        throw new Error('其他窗口正在更新同一份研究档案');
      }
      return result;
    }
    function chapterAvailable(id,ch) {
      return index.get(id)?.chapters[0].id===ch || !!read(entry(id,ch)).current;
    }
    function saveSettings() {return vault.write('settings',settings);}
    function importFile(raw) {
      const record=game.Storage.decode(raw);
      // Validate against a separate session before an explicit user-selected load.
      resume(record);
      return {...record,raw,expectedAuto:read(autoslot(record.payload.campaign)).current?.raw??null};
    }
    function remove(id,expected) {
      if(!slots.includes(id))throw new Error('无效的记录槽');
      const result=vault.remove(id,expected);
      if(result&&current.has(id))current.set(id,null);
      return result;
    }
    function label(record) {
      const v=record.payload;
      const c=index.get(v.campaign);
      if(!c)return '未安装的内容';
      return c.scene(v.world).title;
    }
    return {get,read,latest,begin,resume,watch,save,record,chapterAvailable,saveSettings,
      importFile,remove,label,slots,profile,settings,vault,autoslot,refreshProfile};
  }
  game.Library=Object.freeze({create});
})(globalThis);
