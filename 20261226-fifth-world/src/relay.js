// L15「坏掉的四只角」。从共边门洞读传动带，传播轮向。支线独立于主线与卷宗门槛。
(function(root){
  'use strict';
  const w=root.FP.world,{links,loops,labels,around}=w.rooms.relay.annex;
  const {yes,no}=w.ruleTools;
  const band=(a,b)=>links.findIndex(pair=>pair.includes(a)&&pair.includes(b));
  const cycleEdges=loops.map(loop=>loop.map((id,i)=>band(id,loop[(i+1)%loop.length])));
  // 四道接合缝都开着时，余下的十二条带是一棵树。先从机心把两路方向送到缝边。
  const joins=loops.map(loop=>band(loop[2],loop[3]));
  const arrows=k=>k>0?'顺转':'逆转';
  const pairName=j=>links[j].map(id=>labels[id]).join('—');
  const job=w.survey.deepFreeze({
    name:'坏掉的四只角',
    goal:'用两只铜套，让四个角上的两路轮向都合拍。每角在甲轮或乙轮压一张角样，回机心走一页空表。',
    observe:'一条带让相邻轮反转。给带子加铜套，两头就同向。两端都能装拆。每改一条带，经过它的角样要重压。随时能从南轮旁的门退出。',
    hints:[
      '从机心顺着带子绕一个角，过几条带才能转回来？在角轮上对照两路轮向。',
      '看图上哪条带同时管两个角。装上一只套，记下是哪两个角合了拍。再给另两个角找一条共用的带。',
      '复位后，到机心把一只铜套装在通南轮的带上，另一只装在通北轮的带上。东南、东北、西北、西南各挑一只甲轮或乙轮压角样。回机心走纸。'
    ]
  });
  const init=()=>({sleeves:[],samples:loops.map(()=>false),hints:0,complete:false,earned:false});
  function measure(sleeves,direction=1) {
    if(!Array.isArray(sleeves)||sleeves.length>2||new Set(sleeves).size!==sleeves.length||
      [...sleeves].some(i=>!Number.isInteger(i)||i<0||i>=links.length)||![1,-1].includes(direction))
      throw new RangeError('铜套只能接在至多两条不同的实带上，机心方向取 ±1');
    const ratio=links.map((_,i)=>sleeves.includes(i)?1:-1);
    const drive={C:direction},q=['C'];
    for(const a of q) {
      for(const [j,pair] of links.entries()) {
        if(joins.includes(j)||!pair.includes(a)) continue;
        const b=pair[0]===a?pair[1]:pair[0],next=drive[a]*ratio[j];
        if(drive[b]===undefined) {drive[b]=next;q.push(b);}
        else if(drive[b]!==next) throw new Error('传印间开缝后不应有方向冲突');
      }
    }
    if(q.length!==Object.keys(labels).length) throw new Error('传印间有孤立的轮');
    const clash=links.map(([a,b],i)=>drive[a]*ratio[i]!==drive[b]);
    const corners=joins.map((i,k)=>{
      const [, ,a,b]=loops[k];
      return {name:around[k],link:i,clash:clash[i],a:drive[a],b:drive[b],intoA:drive[b]*ratio[i],intoB:drive[a]*ratio[i]};
    });
    return {ratio,drive,clash,corners,ok:!clash.some(Boolean)};
  }
  function menu(p,id) {
    if(!Object.hasOwn(labels,id)) return [];
    if(p.complete) return id==='C'?[['sheet','重读空表背面']]:[];
    const actions=[];
    if(id==='C') actions.push(['print','走一页空表']);
    if(/^[AB]/.test(id)) actions.push(['compare','对照两路轮向'],['press','压一张角样']);
    for(const [j,pair] of links.entries()) {
      if(!pair.includes(id)) continue;
      const other=pair.find(n=>n!==id),has=p.sleeves.includes(j);
      if(has||p.sleeves.length<2) actions.push(['belt-'+other,(has?'取回':'加套')+' · 通'+labels[other]]);
    }
    if(p.sleeves.length) actions.push(['return-all','拉索收回全部铜套']);
    return actions;
  }
  function read(p) {
    const r=measure(p.sleeves);
    const lines=['铜套 · '+(p.sleeves.length?p.sleeves.map(pairName).join('，'):'两只都在盘里'),
      '角轮 · '+r.corners.map((v,i)=>v.name+(p.samples[i]?' 已压':v.clash?' 顶住':' 合拍')).join('　')];
    if(!p.complete) lines.push('角样 '+p.samples.filter(Boolean).length+' / 4　·　待装铜套 '+(2-p.sleeves.length));
    else lines.push('试车完毕 · 四只角印都在纸上了');
    return {lines,readings:r};
  }
  function act(p,id,cmd) {
    if(cmd==='sheet') return yes(w.story.relay.title+'\n'+w.story.relay.text,'reread');
    if(cmd==='return-all') {
      p.sleeves=[];p.samples.fill(false);
      return yes('两只铜套都回到油盘里。四道角印一起松开。');
    }
    if(cmd.startsWith('belt-')) {
      const other=cmd.slice(5),j=band(id,other);
      if(j<0||id===other) return no('这两只轮之间没有带子。');
      const remove=p.sleeves.includes(j);
      if(!remove&&p.sleeves.length>=2) return no('油盘空了。先取回一只铜套。');
      if(remove) p.sleeves.splice(p.sleeves.indexOf(j),1);
      else p.sleeves.push(j);
      const lost=[];
      cycleEdges.forEach((edges,k)=>{
        if(!edges.includes(j)) return;
        if(p.samples[k]) lost.push(around[k]);
        p.samples[k]=false;
      });
      const r=measure(p.sleeves);
      const affected=r.corners.flatMap((z,i)=>cycleEdges[i].includes(j)?[z.name+(z.clash?'顶住':'合拍')]:[]);
      return yes(pairName(j)+(remove?'改回反转。':'改为同向。')+affected.join('，')+'。'+
        (lost.length?lost.join('、')+'的角样须重压。':''));
    }
    const r=measure(p.sleeves);
    if(cmd==='print') {
      const stuck=r.corners.filter(v=>v.clash).map(v=>v.name);
      if(stuck.length) return no(stuck.join('、')+'的轮顶住了。去那里的甲轮或乙轮对照两路。');
      if(!p.samples.every(Boolean)) return no('四角合拍。还缺'+around.filter((_,i)=>!p.samples[i]).join('、')+'的角样。甲、乙任选一只。');
      p.complete=true;p.earned=true;
      return yes(w.story.relay.title+'\n'+w.story.relay.text,'printed');
    }
    const k=+id[1],corner=r.corners[k],atA=id[0]==='A';
    const report=labels[id]+'从近路收来'+arrows(r.drive[id])+'，绕另一边收来'+arrows(atA?corner.intoA:corner.intoB)+'。';
    if(cmd==='compare') return yes(report+(corner.clash?'两路顶住了。':'两路合拍。'),'observation');
    if(corner.clash) return no(report+'角样压不下来。');
    if(p.samples[k]) return yes(around[k]+'已经留过印。','observation');
    p.samples[k]=true;
    return yes(around[k]+'角样压好了。'+(p.samples.every(Boolean)?'回机心试走一张空表。':''));
  }
  function hint(p) {
    if(p.complete) return yes('空表的字样已抄入随身夹。出口在南轮旁。','observation');
    const old=p.hints;
    p.hints=Math.min(3,old+1);
    return yes('提示 '+p.hints+' / 3　'+job.hints[p.hints-1],old===3?'observation':'hint');
  }
  function reset(p) {
    const {earned,hints}=p;
    Object.assign(p,init(),{earned,hints});
    return yes('铜套、角样已复位。随身夹和档案馆的工单保留。','reset');
  }
  w.relay=Object.freeze({init,job,measure,menu,act,read,hint,reset});
})(globalThis);
