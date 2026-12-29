// Two standalone calibration plates, entirely separate from story saves.
(function attach(global){
  'use strict';
  const game=(global.FP??={}).game??={};
  const ids=Object.freeze(['L17','L18']),key='the-fifth-postulate.supplement.1';
  function check(b){if(!b)throw Error('样片没有通过复核。');}
  function turn(list,axis,n,fast){
    check(Number.isSafeInteger(n)&&Math.abs(n)<=200);
    const sign=n>0?'+':'-';
    n=Math.abs(n);
    while(n>=fast){list.push(axis+sign+fast);n-=fast;}
    while(n-->0)list.push(axis+sign+'1');
  }
  function recipe(view){
    const p=view.plot,list=[];
    if(view.id==='L17'){
      // Move to a central representative, then thread each cable separately.
      const [a,b]=p.tick,x=((a%40+60)%40)-20;
      turn(list,'roll',x-7,5);
      for(const [q,label] of [[a,'a'],[b,'b']]){
        check((q-x)%40===0&&Math.abs(q)<=64);
        for(let i=0;i<Math.abs(q-x)/40;i++)list.push((q<x?'left-':'right-')+label);
      }
      turn(list,'push',Math.round(p.u*20)-5,5);
      if(p.cut===0)list.push('cut');
    }else{
      check(view.id==='L18');
      let current=25,side=1;
      const seek=t=>{
        const next=t.mode==='limit'?Math.floor(t.critical*100)-54:
          Math.round(t.c*100)-55+(t.c>t.critical?1:0);
        turn(list,'rail',next-current,10);current=next;
        if(t.sign!==side){side=t.sign;list.push('flip');}
      };
      if(p.mark){seek(p.mark);list.push('mark');}
      seek(p);
    }
    if(view.done)list.push('check');
    return list;
  }
  function create(workshop=global.FP.world.workshop){
    let current='L17';
    const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
    let slots=Object.fromEntries(ids.map(id=>[id,{device:workshop.create(id),first:null,hints:0,undo:[]}]));
    const actions=new Map(ids.map(id=>[id,new Set(slots[id].device.view().verbs.map(k=>k.verb))]));
    function reconstruct(id,seq,certified=false){
      check(Array.isArray(seq)&&seq.length<=64);
      const d=workshop.create(id);
      for(const action of seq)check(actions.get(id).has(action)&&d.use(action).ok);
      const v=d.view();
      check((!certified||v.done)&&eq(recipe(v),seq));
      return d;
    }
    function remember(s,before){
      if(s.undo.length===32)s.undo.shift();
      s.undo.push(before);
    }
    function use(action){
      const s=slots[current];
      if(action==='undo'){
        if(!s.undo.length)return {ok:false,text:'没有可撤销的操作。'};
        s.device=reconstruct(current,s.undo.pop());
        return {ok:true,text:'已退回上一个档位。'};
      }
      if(action==='restore'){
        if(!s.first)return {ok:false,text:'还没有合格样片。'};
        remember(s,recipe(s.device.view()));
        s.device=reconstruct(current,s.first,true);
        return {ok:true,text:'已装回第一份合格样片。'};
      }
      if(action==='hint'){
        const hints=s.device.view().hints;
        if(s.hints<hints.length)s.hints++;
        return {ok:true,text:'提示 '+s.hints+' / '+hints.length+'　'+hints[s.hints-1]};
      }
      if(!actions.get(current).has(action))return {ok:false,text:'这台仪器没有该操作。'};
      const before=recipe(s.device.view());
      const answer=s.device.use(action);
      if(answer.ok){
        const next=recipe(s.device.view());
        if(!eq(next,before))remember(s,before);
        if(action==='check'&&!s.first)s.first=next;
      }
      return answer;
    }
    function read(){
      const s=slots[current];
      return {...s.device.view(),earned:ids.map(id=>!!slots[id].first),
        hintCount:s.hints,undoCount:s.undo.length,certified:!!s.first};
    }
    function select(id){check(ids.includes(id));current=id;return read();}
    function save(){
      return JSON.stringify({format:'FPSC1',current,rows:ids.map(id=>{
        const s=slots[id];return {id,seq:recipe(s.device.view()),first:s.first,hints:s.hints};
      })});
    }
    function load(raw){
      check(typeof raw==='string'&&raw.length>20&&raw.length<=8192);
      let file;
      try{file=JSON.parse(raw);}catch{check(false);}
      check(file?.format==='FPSC1'&&ids.includes(file.current)&&Array.isArray(file.rows)&&file.rows.length===2);
      const copy={};
      for(let i=0;i<2;i++){
        const row=file.rows[i],id=ids[i];
        check(row?.id===id&&Number.isInteger(row.hints)&&row.hints>=0&&row.hints<=3);
        const device=reconstruct(id,row.seq);
        if(row.first!==null)reconstruct(id,row.first,true);
        check(!device.view().done||row.first!==null);
        copy[id]={device,hints:row.hints,first:row.first,undo:[]};
      }
      slots=copy;current=file.current;
      return read();
    }
    return Object.freeze({read,select,save,load,use});
  }
  game.Supplement=Object.freeze({create,ids,key,recipe});
})(globalThis);
