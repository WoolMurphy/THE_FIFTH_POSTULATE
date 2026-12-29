// Optional offline migration of the current, recoverable generation of each
// logical slot. No DOM, network, keymap, preferences or live Session writes.
(function installPortfolio(global){
  'use strict';
  const game=(global.FP??={}).game??={};
  const maxSize=18*1024*1024, maxRecords=24;
  const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
  const shape=(v,keys)=>object(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
  const requireValid=(ok,message)=>{if(!ok)throw Error(message);};
  function parse(text){
    try{return JSON.parse(text);}catch{throw Error('无法读取整册文件。请使用游戏导出的 JSON。');}
  }
  function create(runtime){
    const {library,world,campaigns,bench}=runtime;
    const {vault}=library,S=game.Storage;
    const catalog=new Map(), games=new Map(campaigns.map(c=>[c.id,c]));
    for(const campaign of campaigns){
      const project=campaign.id;
      catalog.set(library.autoslot(project),{kind:'save',project,playable:true});
      // Chapter zero is always constructed afresh and has no storage slot.
      for(const chapter of campaign.chapters.slice(1)){
        catalog.set('entry.'+project+'.'+chapter.id,{kind:'save',project,entry:chapter.id});
      }
    }
    for(const slot of library.slots)if(/^manual[1-4]$/.test(slot))
      catalog.set(slot,{kind:'save',playable:true});
    catalog.set('profile',{kind:'profile'});
    if(bench&&world?.workshop&&game.Bench){
      const offline=game.Bench.create(world.workshop,S.create({storage:null}));
      for(const {id} of offline?.list()||[])catalog.set('lab.'+id,{kind:'lab',lab:id});
    }
    requireValid(catalog.size<=maxRecords,'本版整册不支持这么多记录槽。');

    // Include both generations, even a blank, truncated or incompatible
    // value, and both memory and backing-store observations.
    function empty(slot){
      try{
        if(typeof vault.empty==='function')return vault.empty(slot)===true;
        const revision=vault.revision(slot);
        return Array.isArray(revision)&&revision.length===4&&revision.every(x=>x===null);
      }catch{return false;}
    }
    function cleanProfile(value){
      requireValid(object(value.projects)&&Array.isArray(value.awards),'研究档案缺少项目或成就。');
      const profile=game.Profile.profile(value);
      for(const [key,project] of Object.entries(profile.projects)){
        const campaign=games.get(key);
        requireValid(campaign,'研究档案含未安装的项目。');
        project.chapters=project.chapters.filter(id=>campaign.chapters.some(row=>row.id===id));
        if(campaign.receipt)project.endings=project.endings.filter(id=>!!campaign.receipt(id));
      }
      return profile;
    }
    function cleanLab(slot,spec,value){
      requireValid(shape(value,['schema','id','state','seal','hints'])&&value.id===spec.lab,
        '试片与记录槽不符。');
      // A private vault per candidate prevents a broken generation from
      // appearing valid by falling back to a previous machine's good record.
      const scratch=S.create({storage:null});
      scratch.write(slot,value);
      let accepted=false;
      const isolated=game.Bench.create(world.workshop,{
        read(name,validate){
          requireValid(name===slot&&typeof validate==='function','无法复核试片。');
          const file=scratch.read(name,validate);
          accepted=!!file.current&&!file.damaged;
          return file;
        }
      });
      isolated.open(spec.lab);
      requireValid(accepted,'试片操作无法复现。');
      return value;
    }
    function cleanSave(spec,value){
      requireValid(games.has(value.campaign)&&(!spec.project||value.campaign===spec.project),
        '存档与项目不符。');
      const s=library.resume({payload:value});
      if(spec.entry){
        requireValid(!s.ending&&s.chapterId===spec.entry&&s.scene.id===spec.entry,
          '首访与章节不符。');
        if(s.campaign.entrances){
          const state=s.campaign.entrances(s.world).get(spec.entry);
          // Field entries end at the first successful portal command. The
          // calibration room has no command ledger, only chapter flags.
          const atStart=state&&(Array.isArray(state.actions)?
            state.actions.length===s.world.actions.length:
            Object.keys(state).every(k=>JSON.stringify(state[k])===JSON.stringify(s.world[k])));
          requireValid(atStart,'首访不是本章入口。');
          const first=library.get(spec.project);
          first.startAt(state);
          requireValid(s.trail.length===1&&runtime.geometry.distance(s.player.p,first.player.p)<1e-8,
            '首访位置不在入口。');
        }
      }
      // Use the formal deserializer's canonical snapshot. This migrates
      // old labels, normalizes proven-equivalent ledgers and stops motion.
      return s.snapshot();
    }
    function validate(slot,spec,value){
      requireValid(object(value),'缺少记录内容。');
      // Check tree depth, number bounds and individual FP1 size before
      // invoking any campaign or device. Recheck the normalized output.
      S.encode(value,spec.kind,1,0);
      const payload=spec.kind==='save'?cleanSave(spec,value):
        spec.kind==='profile'?cleanProfile(value):cleanLab(slot,spec,value);
      S.encode(payload,spec.kind,1,8640000000000000);
      return payload;
    }
    function latest(){
      try{return library.latest();}catch{return null;}
    }
    function exportFile(){
      let skipped=0;
      const records=[];
      for(const [slot,spec] of catalog){
        if(empty(slot))continue;
        try{
          const clean=new Map();
          const {current}=vault.read(slot,value=>{
            try{clean.set(value,validate(slot,spec,value));return true;}
            catch{return false;}
          });
          if(!current||!clean.has(current.payload)){skipped++;continue;}
          records.push({slot,kind:spec.kind,payload:clean.get(current.payload)});
        }catch{skipped++;}
      }
      const count=records.length;
      if(!count)return {raw:'',count,skipped};
      const recent=latest()?.slot;
      const selected=records.some(r=>r.slot===recent&&catalog.get(r.slot).playable)?recent:null;
      const data=JSON.stringify({selected,records});
      const raw=JSON.stringify({format:'FPP1',sum:S.checksum(data),data});
      requireValid(raw.length<=maxSize,'整册过大，请分别导出现场。');
      return {raw,count,skipped};
    }
    function readFile(raw){
      requireValid(typeof raw==='string'&&raw.length>0&&raw.length<=maxSize,'整册文件大小无效。');
      const envelope=parse(raw);
      requireValid(shape(envelope,['format','sum','data'])&&envelope.format==='FPP1'&&
        typeof envelope.data==='string'&&envelope.sum===S.checksum(envelope.data),
        '整册格式或校验不符。单份 FP1 请从存档管理导入。');
      const data=parse(envelope.data);
      requireValid(shape(data,['selected','records'])&&Array.isArray(data.records)&&data.records.length>0&&
        data.records.length<=catalog.size&&data.records.length<=maxRecords,'整册条目数量或目录无效。');
      const seen=new Set();
      // Reject the whole file, including an invalid row aimed at a slot we
      // would have skipped. No destination write is possible in this phase.
      for(const r of data.records){
        requireValid(shape(r,['slot','kind','payload'])&&catalog.get(r.slot)?.kind===r.kind&&catalog.has(r.slot),
          '整册含未知或不匹配的记录种类。');
        requireValid(!seen.has(r.slot),'整册中有重复记录槽。');
        seen.add(r.slot);
      }
      requireValid(data.selected===null||(seen.has(data.selected)&&catalog.get(data.selected).playable),
        '继续调查所指的记录无效。');
      const records=data.records.map(({slot,payload})=>{
        try{return {slot,payload:validate(slot,catalog.get(slot),payload)};}
        catch{throw Error('整册中的 '+slot+' 无法通过复核。未写入任何记录。');}
      });
      return {records,selected:data.selected};
    }
    function preview(raw){
      const {records,selected}=readFile(raw);
      const offered=records.filter(r=>empty(r.slot));
      const count=records.length,available=offered.length,occupied=count-available;
      const mayBookmark=empty('resume');
      let used=false;
      function apply(){
        if(used)return {saved:0,skipped:count,temporary:0,failed:0};
        used=true;
        const report={saved:0,skipped:occupied,temporary:0,failed:0};
        const local=latest();
        let preferred=local,addedSave=false;
        // If quota is tight, try the requested current investigation first.
        offered.sort((a,b)=>Number(b.slot===selected)-Number(a.slot===selected));
        for(const {slot,payload} of offered){
          if(!empty(slot)){report.skipped++;continue;}
          try{
            const result=vault.write(slot,payload,{expectedRaw:null,onlyEmpty:true});
            if(!result.ok){if(result.conflict)report.skipped++;else report.failed++;continue;}
            if(result.persistent)report.saved++;else report.temporary++;
            if(catalog.get(slot).playable){
              addedSave=true;
              if(!local&&slot===selected)preferred={slot,raw:result.raw};
            }
          }catch{report.failed++;}
        }
        // Never import a stale checksum or overwrite a destination bookmark.
        // This derived pointer is not a content slot in the numerical report.
        if(addedSave&&mayBookmark&&preferred&&empty('resume')){
          try{
            const {slot,raw}=preferred;
            if(library.read(slot).current?.raw===raw)
              vault.write('resume',{slot,sum:S.checksum(raw)},{expectedRaw:null,onlyEmpty:true});
          }catch{ /* The library falls back to the latest readable save. */ }
        }
        return report;
      }
      return Object.freeze({count,available,occupied,apply});
    }
    return Object.freeze({exportFile,preview});
  }
  game.Portfolio=Object.freeze({create,maxSize});
})(globalThis);
