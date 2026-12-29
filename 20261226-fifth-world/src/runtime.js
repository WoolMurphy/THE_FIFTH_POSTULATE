// FP.world 1.0。无 DOM、无网络、无其他模块依赖。结局、暗门与章节进度仅由已验证的事件产生。
(function(root) {
  'use strict';
  const w=root.FP.world, m=w.survey, nav=w.navigation;
  const {story,jobs,rooms,puzzles,ruleTools}=w, {yes,no}=ruleTools;
  const ID='20261226-fifth-world', FORMAT=1;
  const even=()=>Array(8).fill(false);
  const blank=()=>Array(8).fill(0);
  const clone=value=>structuredClone(value);
  const levels=story.chapters.map((v,i)=>({
    id:i,key:'r'+i,title:v.title,place:v.place,job:jobs[i].name,
    rooms:Object.values(rooms).filter(r=>r.ch===i).map(r=>r.id),
    entry:'r'+i,previous:i?i-1:null,next:i===7?null:i+1
  }));
  function context(s) {
    const room=rooms[s.room], chapter=room.ch;
    return {chapter,room:room.id,done:s.clear[chapter],opened:s.opened[chapter],wind:s.wind};
  }
  function initialState() {
    const s={
      room:'r0',cell:'floor',p:{x:0,y:0},yaw:0,wind:0,
      clear:even(),opened:even(),notes:even(),taken:even(),hints:blank(),sideHints:blank(),
      visited:even(),puzzles:puzzles.map(rule=>rule.init()),relay:w.relay.init(),anglePaper:false,attached:false,marks:[],hiddenPin:false,aim:null,pending:null,ending:null
    };
    nav.enter(s,'r0');s.visited[0]=true;
    return s;
  }
  const missing=s=>story.witnessRequires.filter(i=>!s.taken[i]);
  const doorOpen=(s,o)=>o.gate==='none'||(o.gate==='clear'?s.clear[rooms[s.room].ch]:s.opened[rooms[s.room].ch]);
  const ending=id=>story.endings.find(e=>e.id===id);
  function menu(s,obj) {
    if(s.ending) return [];
    const ctx=context(s), i=ctx.chapter, id=obj.id;
    const paper=s.clear[3]?[['fold','拼角纸 · 残缺的第五行']]:[];
    if(obj.kind==='inscription') return [['read','查阅门额'],...paper];
    if(obj.kind==='artifact'||obj.kind==='secret') return [['read',obj.kind==='secret'?'取阅底稿':'查阅']];
    if(i===3&&ctx.done&&id==='brake') return paper;
    if(obj.kind==='door') return [['enter',doorOpen(s,obj)?'通过':'检查门闩']];
    if(ctx.room==='relay') return w.relay.menu(s.relay,id);
    if(obj.kind==='seam') return [['cross','沿中线跨过接缝']];
    if(i===7&&ctx.done&&id==='desk') {
      if(s.pending) return [['confirm','确认 · '+ending(s.pending).label],['cancel','暂缓，保留回程']];
      return [['attach',s.attached?'查看复核附页':'把早班收条接到秦苹名下'],...story.endings.map(e=>['plan-'+e.id,e.label+(e.id==='witness'&&missing(s).length?' · 缺件':'')]),...paper];
    }
    return puzzles[i].menu(s.puzzles[i],id,ctx);
  }
  function paperText(s) {
    const pair=w.instruments.crosscut(s.puzzles[3]);
    const degree=a=>Math.round(a*180/Math.PI)+'°';
    const mark=pair[0];
    return '第五行 · 旧拓本\n一直线横截两线，若同侧的两个内角合起来小于两个直角，把那两线一直延长，它们就在这一侧相遇。\n\n'
      +'把「'+mark.glyph+'」侧的两枚角印拼到拐尺上。总站 '+degree(mark.alpha)+'，旧轨 '+degree(mark.beta)+'。还差 '+degree(mark.gap)+' 才能拼平。\n'
      +'另一侧换用通往「'+pair[1].glyph+'」的分流轨，纸缝一样宽。两次都只有窗沿共字，图内没有交点。\n\n'
      +'舒宜的批注　窗沿是延长镜的画法。我量到哪里，就签在哪里。';
  }
  function narrative(s,o) {
    const i=rooms[s.room].ch,chapter=story.chapters[i];
    if(o.kind==='inscription') return yes(story.inscription.map((row,j)=>['Ⅰ','Ⅱ','Ⅲ','Ⅳ'][j]+'　'+row).join('\n')+'\nⅤ　'+story.scar,'inscription');
    const secret=o.kind==='secret',flags=secret?s.taken:s.notes;
    const record=secret?chapter.secret:chapter.artifact;
    const result=yes(record.title+'\n'+record.text,flags[i]?'reread':secret?'evidence':'artifact');
    flags[i]=true;
    return result;
  }
  function transfer(s,o) {
    const i=rooms[s.room].ch;
    if(!doorOpen(s,o)) {
      if(o.gate==='secret') return no(s.clear[i]?jobs[i].side:'夹层门还扣着。先完成本间的工单。','locked');
      return no('通行凭据还没压出来。'+jobs[i].goal,'locked');
    }
    const from=s.room,portal=rooms[from].portals.find(u=>u.id===o.id);
    s.pending=null;s.marks=[];s.hiddenPin=false;s.aim=null;
    nav.enter(s,o.to,portal.returnId);
    const next=rooms[s.room], fresh=!s.visited[next.ch];
    s.visited[next.ch]=true;
    if(i===4&&s.puzzles[4].trip.length&&!s.opened[4]) {
      s.puzzles[4].trip=[];s.puzzles[4].spoiled=false;
    }
    const msg=next.id==='relay'?(s.relay.complete?'机房静下来了。四个印还在那张纸上。':s.relay.sleeves.length?'回到传印间。铜套留在你装上去的地方。':story.relay.arrival):
      next.kind==='vault'?(s.taken[next.ch]?'这份原件已经装入随身夹。还可以对着存根重读。':'门背后夹着一份原件。取阅才会装入随身夹。'):
      next.kind==='spur'?'门楣下有一对钉孔。这里有自己的一张台。'+spurTask(context(s),s.puzzles[7]):
      fresh?story.chapters[i].transition+'\n'+story.chapters[next.ch].arrival:'回到'+next.title+'。';
    return {...yes(msg,'enter'),from,to:s.room,firstVisit:fresh};
  }
  // 附页只作来源分列。补取底联后才可抄录领牌时刻，不能填作进井时刻。
  function addendum(s) {
    const a=story.addendum;
    const rows=[a.he,a.qin];
    const notes=[s.taken[4]?a.stub:null,s.taken[6]?a.map:null].filter(Boolean);
    const text=[a.caption,'原表　'+a.former,'收条　'+a.source,...rows,...notes,a.blank,a.last].join('\n');
    return {title:a.title,text,rows,notes,blank:a.blank};
  }
  function decision(s,verb) {
    if(verb==='attach') {
      const page=addendum(s);
      const result=yes(page.title+'\n'+page.text,s.attached?'reread':'addendum');
      s.attached=true;
      return result;
    }
    if(verb==='cancel') {s.pending=null;return yes('把手放回。可以回去补取原件。','cancel');}
    if(verb==='confirm') {
      const e=ending(s.pending);
      if(!e||e.id==='witness'&&missing(s).length) return no('交接材料不全。','locked');
      s.ending=e.id;s.pending=null;
      return {...yes(e.text,'ending'),ending:e.id};
    }
    const e=ending(verb.slice(5)),need=missing(s);
    if(e.id==='witness'&&need.length) {
      const list=need.map(i=>'第'+ruleTools.seq[i-1]+'章「'+story.chapters[i].secret.title+'」');
      return no('申请留点尚缺 '+list.join('、')+'。可从回程门补取。'+story.disposition,'missing');
    }
    s.pending=e.id;
    return yes(e.label+'\n'+e.cost+'\n'+story.disposition+'\n再次确认才会落闸。','proposal');
  }
  function interact(s,id,verb,replay=false) {
    const o=nav.getObject(rooms[s.room],id);
    if(!o) return no('此处没有这件物品。','unknown');
    if(s.cell!==o.cell||(!replay&&!nav.near(s,o))) return no('离得太远。可以先走近'+o.name+'。','far');
    if(!menu(s,o).some(a=>a[0]===verb)) return no('这项操作目前不可用。','unavailable');
    if(verb==='fold') {
      const action=yes(paperText(s),s.anglePaper?'reread':'fifth');
      s.anglePaper=true;
      return action;
    }
    if(o.kind==='door') return transfer(s,o);
    if(s.room==='relay') return w.relay.act(s.relay,id,verb);
    if(['inscription','artifact','secret'].includes(o.kind)) return narrative(s,o);
    if(o.kind==='seam') return no('跨缝须通过连续步行。','movement');
    const ctx=context(s),i=ctx.chapter;
    if(i===7&&ctx.done&&id==='desk') return decision(s,verb);
    const result=puzzles[i].act(s.puzzles[i],id,verb,ctx);
    if(result.grant==='clear') {
      s.clear[i]=true;
      result.text+='\n'+story.chapters[i].cleared;
      if(i===5&&!s.notes[5]) result.text+='\n铜管下那只倒扣的饭盒里，还夹着一张复写纸。';
      if(i===7) result.text+='\n'+story.chapters[i].transition;
    } else if(result.grant==='secret') {
      s.opened[i]=true;
      result.text+='\n可进入夹层取阅原件。';
    }
    return result;
  }
  function hint(s) {
    const {chapter:i,done,opened}=context(s);
    if(s.room==='relay') return w.relay.hint(s.relay);
    if(rooms[s.room].kind==='vault') return yes(s.taken[i]?'已经把这份原件装进随身夹。从回程门回到工间。':'你已经在夹层里了。走到原件前取阅，才能带回去。','observation');
    if(opened) return yes(s.taken[i]?(i===7?'去交接桌复核处置。':'本间已完成。回程和下一站都可通行。'):'进入本间的暗门，取阅夹层里的原件。','observation');
    const counts=done?s.sideHints:s.hints, choices=done?jobs[i].sideHints:jobs[i].hints;
    const was=counts[i];
    counts[i]=Math.min(3,was+1);
    return yes('提示 '+counts[i]+' / 3　'+choices[counts[i]-1],was>=3?'observation':'hint');
  }
  function reset(s) {
    const {chapter:i,done,opened}=context(s);
    if(s.room==='relay') return w.relay.reset(s.relay);
    if(!done) s.puzzles[i]=puzzles[i].init();
    else if(!opened) {
      const extras=[['knot'],['diagonal','star'],['checks','leg'],['cup'],['trip','spoiled'],['beacon','stage'],['flip','quarter'],['reverseBase']];
      const clean=puzzles[i].init();
      for(const k of extras[i]) s.puzzles[i][k]=clean[k];
    }
    s.pending=null;
    return yes(done?(opened?'已完成的记录原样保留。':'只复位了夹层机关。通行凭据保留。'):'本间的试验器件已复位，随身原件和其他工单保留。','reset');
  }
  function ruler(s,tool) {
    const r=rooms[s.room],p=s.marks;
    if(tool==='hide'&&p.length<=1) {
      if(!p.length) p.push({...s.p});
      s.hiddenPin=true;s.aim=null;return yes('甲钉已遮好。留在本间走两段路。凭印象面向甲钉，按 G 指回去。','conceal');
    }
    if(tool==='show'&&s.hiddenPin) {s.hiddenPin=false;return yes('揭开甲钉。','reveal');}
    if(tool==='aim'&&p.length) {
      const a=w.field.homing(r,s.p,s.yaw,p[0]);
      if(!a) return no('距甲钉太近，先走远一些。','near-pin');
      s.aim={p:{...s.p},yaw:s.yaw};s.hiddenPin=false;
      return yes(a.lines.join('\n'),'aim');
    }
    if(tool==='pin') {
      if(p.length>=3) return no('三钉已经齐全。可拔掉末钉或重放。','full');
      if(p.some(q=>w.field.tooClose(w.field.shortest(r,s.p,q).d))) return no('太靠近原钉。走远一些再放。','near-pin');
      s.hiddenPin=false;p.push({...s.p});return yes('留下'+w.field.letters[p.length-1]+'钉。','pin');
    }
    if(tool==='undo'&&p.length) {
      p.pop();
      if(!p.length) {s.aim=null;s.hiddenPin=false;}
      return yes('拔下末钉。','unpin');
    }
    if(tool==='reverse'&&p.length===3) {
      [p[1],p[2]]=[p[2],p[1]];
      return yes('保留甲钉，对调乙、丙。测线换了方向。','reverse');
    }
    if(tool==='clear') {s.marks=[];s.hiddenPin=false;s.aim=null;return yes('收好量尺。工单原样保留。','unpin');}
    return no('这一步还没有可用的测点。','unavailable');
  }
  function passage(s,kind,value) {
    const r=rooms[s.room];
    if(kind==='w'&&r.quotient&&(value===1||value===-1)) {
      s.wind+=value; return true;
    }
    if(kind==='t'&&(r.id==='r4'||r.id==='relay')&&nav.adj(r,s.cell,value)) {
      if(r.id==='r4') puzzles[4].onTile(s.puzzles[4],s.cell,value,context(s));
      s.cell=value;return true;
    }
    return false;
  }
  function replayRow(s,row) {
    if(!Array.isArray(row)||s.ending) return false;
    if(row[0]==='u'&&row.length===3) return interact(s,row[1],row[2],true).ok;
    if(row[0]==='h'&&row.length===1) return hint(s).ok;
    if(row[0]==='r'&&row.length===1) return reset(s).ok;
    return row.length===2&&passage(s,row[0],row[1]);
  }
  function restore(data) {
    let saved;
    try {saved=typeof data==='string'?JSON.parse(data):clone(data);} catch {throw new TypeError('无法读取世界存档');}
    // 控制外部文件体积由宿主在读取前完成。世界本身能读回自己产生的长会话。
    if(!saved||saved.id!==ID||saved.version!==FORMAT||!Array.isArray(saved.actions))
      throw new TypeError('存档不属于本版本，或缺少动作记录');
    const s=initialState();
    const walked=new Set([s.cell]);
    for(const [j,row] of saved.actions.entries()) {
      const from=s.room;
      if(!replayRow(s,row)) throw new RangeError('存档动作不可达 · '+j);
      if(from!==s.room) walked.clear();
      walked.add(s.cell);
    }
    const {pose}=saved;
    if(!pose||pose.room!==s.room||pose.cell!==s.cell||!Number.isFinite(pose.yaw)||!nav.legalPose(rooms[s.room],pose.p,s.cell))
      throw new RangeError('存档终点与已走路线不符');
    s.p=m.point(pose.p.x,pose.p.y);s.yaw=Math.abs(pose.yaw)<=Math.PI?pose.yaw:m.wrap(pose.yaw);
    const points=Object.hasOwn(pose,'marks')?pose.marks:[],r=rooms[s.room];
    if(!Array.isArray(points)||points.length>3) throw new RangeError('量尺记录不完整');
    for(const v of points) {
      if(!r.cells.some(cell=>walked.has(cell.id)&&nav.legalPose(r,v,cell.id))||s.marks.some(q=>w.field.tooClose(w.field.shortest(r,v,q).d)))
        throw new RangeError('量尺测点无效');
      s.marks.push(m.point(v.x,v.y));
    }
    if(Object.hasOwn(pose,'hiddenPin')) {
      if(typeof pose.hiddenPin!=='boolean'||(pose.hiddenPin&&points.length!==1)) throw new RangeError('遮钉记录无效');
      s.hiddenPin=pose.hiddenPin;
    }
    if(Object.hasOwn(pose,'aim')&&pose.aim!==null) {
      const a=pose.aim;
      if(!a||s.hiddenPin||!points.length||!Number.isFinite(a.yaw)||Math.abs(a.yaw)>Math.PI||
         !r.cells.some(cell=>walked.has(cell.id)&&nav.legalPose(r,a.p,cell.id))||
         !w.field.homing(r,a.p,a.yaw,s.marks[0])) throw new RangeError('指归记录无效');
      s.aim={p:m.point(a.p.x,a.p.y),yaw:a.yaw};
    }
    if(s.ending&&!nav.near(s,nav.getObject(rooms.r7,'desk')))
      throw new RangeError('已交接的终点必须在交接桌旁');
    return {s,ledger:saved.actions};
  }
  function spurTask(ctx,p) {
    if(ctx.done) return '两处工位已分别归档。回交接环，去交接桌复核处置。';
    if(p.checked) return '廊七的独立印已核实。回交接环，在交接桌按工位夹纸。';
    if(p.foil===null) return p.copy?'选一枚与环七不同的印，盖好后核实。':'这里可先留印。回环七取到绕行复印后，再来核实。';
    if(!p.copy) return '廊七的印已留下。回环七取到绕行复印后，再来核实。';
    if(p.foil===p.stamp) return '两座台的印形相同。换一枚廊七的印再核实。';
    return '两张纸都在了。在廊七台前核实独立印。';
  }
  function buildView(s,last) {
    const r=rooms[s.room],ctx=context(s),i=r.ch,annex=r.id==='relay';
    const p=annex?s.relay:s.puzzles[i],job=jobs[i];
    const objects=r.objects.map(o=>{
      const verbs=menu(s,o).map(([verb,label])=>({verb,label}));
      return {...o,verbs,near:nav.near(s,o),distance:w.field.shortest(r,s.p,o.p).d,chartDistance:m.distance(s.p,o.p),
        locked:o.kind==='door'&&!doorOpen(s,o),
        collected:o.kind==='artifact'?s.notes[i]:o.kind==='secret'?s.taken[i]:false};
    });
    const mainHints=job.hints.slice(0,s.hints[i]),extraHints=job.sideHints.slice(0,s.sideHints[i]);
    const inventory=[];
    for(const [ch,chapter] of story.chapters.entries()) {
      if(s.notes[ch]) inventory.push({ch,kind:'artifact',...chapter.artifact});
      if(s.taken[ch]) inventory.push({ch,kind:'secret',...chapter.secret});
    }
    const survey=w.field.inspect(r,s.marks);
    survey.hidden=s.hiddenPin;
    survey.aim=s.aim?w.field.homing(r,{...s.aim.p},s.aim.yaw,{...s.marks[0]}):null;
    if(s.hiddenPin) survey.lines=['甲钉已遮。面向你记得的起点，再按 G 留一道指痕。'];
    if(survey.aim) survey.lines.unshift(...survey.aim.lines);
    const task=s.ending?'交接已归档 · '+ending(s.ending).label:
      annex?(p.complete?'角样已收齐。空表字样夹在随身夹里。回底联柜，或复位再试。':w.relay.job.goal):
      r.kind==='vault'?(s.taken[i]?'原件已装入随身夹，可以回程。':'取阅这间夹层里的原件。'):
      r.kind==='spur'?spurTask(ctx,p):
      !ctx.done?job.goal:(i===7?'在交接桌选处置方案，复核后落闸。':'去往下一站，或留下来查夹层。');
    return {
      chapter:i,title:story.chapters[i].title,room:r.id,place:r.title,roomKind:r.kind,
      displayTitle:i===1&&!ctx.done&&p.path.length<5?story.chapters[i].place:story.chapters[i].title,
      pose:{p:{...s.p},yaw:s.yaw,cell:s.cell,wind:s.wind},objects,
      job:annex?w.relay.job.name:job.name,task,observe:annex?w.relay.job.observe:ctx.done?null:job.observe,
      extra:r.id==='a4'?'背后还有一扇门，通往传印间。可去试机，取底联不需要开机。':
        ctx.done&&!s.ending&&r.kind==='main'?(ctx.opened?(s.taken[i]?'夹层原件已取。':'暗门已开。进入夹层取件。'):job.side):null,
      hints:annex?w.relay.job.hints.slice(0,p.hints):ctx.done?extraHints:mainHints,mainHints,extraHints,
      instrument:clone(annex?w.relay.read(p):puzzles[i].read(p,ctx)),mechanism:clone(p),inventory,survey,
      annex:annex?{id:'L15',complete:p.complete}:null,printSlip:s.relay.earned?story.relay:null,
      evidence:story.evidence.filter(e=>s.taken[e.chapter]),missing:i===7?missing(s):[],
      anglePaper:s.anglePaper?{text:paperText(s),angles:w.instruments.crosscut(s.puzzles[3])}:null,
      needleStub:s.clear[2]?puzzles[2].stub(s.puzzles[2]):null,
      addendum:s.attached?addendum(s):null,
      flags:{clear:[...s.clear],opened:[...s.opened],taken:[...s.taken],notes:[...s.notes],visited:[...s.visited]},
      done:ctx.done,opened:ctx.opened,pending:ending(s.pending)??null,ending:ending(s.ending)??null,
      last:clone(last)
    };
  }

  function create(options={}) {
    const restoring=Object.hasOwn(options,'save');
    const {s,ledger}=restoring?restore(options.save):{s:initialState(),ledger:[]};
    let last=yes(!restoring?story.opening+'\n'+story.chapters[0].arrival:
      s.ending?ending(s.ending).text:'已回到'+rooms[s.room].title+'。',s.ending?'ending':'loaded');
    const events=[];
    function notify(kind,value) {
      if(!passage(s,kind,value)) throw new Error('出现非相邻移动');
      ledger.push([kind,value]);
      events.push(kind==='w'?{type:'seam',direction:value,net:s.wind}:{type:'cell',cell:value});
    }
    function action(a) {
      if(s.ending) return no('这一份交接已经完成。可以另开落闸前的副本。','ended');
      if(!a||typeof a!=='object') return no('无效动作。','invalid');
      if(a.type==='ruler') return ruler(s,a.tool);
      if(a.type==='turn') {
        if(!Number.isFinite(a.radians)) return no('转角应为有限弧度。','invalid');
        s.yaw=m.wrap(s.yaw+a.radians);
        return yes('','turn');
      }
      if(a.type==='move') {
        const {forward:f=0,right=0}=a;
        if(!Number.isFinite(f)||!Number.isFinite(right)) return no('步长超出范围。','invalid');
        const length=Math.hypot(f,right);
        if(length>2+8*Number.EPSILON) return no('步长超出范围。','invalid');
        const scale=length>2?2/length:1;
        const result=nav.walk(s,f*scale,right*scale,notify);
        return {...yes(result.blocked?'到墙边了。':'','move'),...result};
      }
      if(a.type==='guide') {
        const o=nav.getObject(rooms[s.room],a.id);
        if(!o) return no('本间没有这个目的地。','unknown');
        const result=nav.guide(s,a.id,notify);
        return {...(result.blocked?no('受墙边阻挡。退离墙边再试。','blocked'):yes('走到'+o.name+'。','guide')),...result};
      }
      if(a.type==='hint'||a.type==='reset') {
        const result=a.type==='hint'?hint(s):reset(s);
        if(result.code!=='observation') ledger.push([a.type==='hint'?'h':'r']);
        return result;
      }
      if(a.type==='use') {
        const o=nav.getObject(rooms[s.room],a.id);
        if(o?.kind==='seam'&&a.verb==='cross') {
          if(!nav.near(s,o)) return no('请先走到口子前。','far');
          const previous=s.wind, travelled=nav.crossSeam(s,o.id==='plus'?1:-1,notify);
          if(s.wind===previous) return no('未能通过接缝。','blocked');
          const report=w.instruments.crossing(s.puzzles[7],context(s),s.wind-previous);
          return {...yes(report.text,'cross'),...travelled};
        }
        const result=interact(s,a.id,a.verb);
        if(result.ok&&!['observation','reread','inscription'].includes(result.code)) ledger.push(['u',a.id,a.verb]);
        return result;
      }
      return no('无法识别的动作。','invalid');
    }
    function dispatch(a) {
      events.length=0;
      const result=action(a);
      if(!['move','turn'].includes(result.code)) {
        last=clone(result);
        events.push({type:result.code,room:s.room,chapter:rooms[s.room].ch,text:result.text});
      }
      return {...result,events:clone(events)};
    }
    const save=()=>({id:ID,version:FORMAT,actions:clone(ledger),
      pose:{room:s.room,cell:s.cell,p:{...s.p},yaw:s.yaw,marks:clone(s.marks),hiddenPin:s.hiddenPin,aim:clone(s.aim)}});
    function beforeEnding() {
      const data=save();
      if(s.ending) data.actions.pop();
      if(s.ending||s.pending) {
        // 从提出该方案前分支，保留此后无关的行走、收件与提示。
        const at=data.actions.findLastIndex(row=>row[0]==='u'&&row[1]==='desk'&&row[2].startsWith('plan-'));
        if(at>=0) data.actions.splice(at,1);
      }
      return create({save:data});
    }
    return Object.freeze({
      dispatch,view:()=>buildView(s,last),save,serialize:()=>JSON.stringify(save()),beforeEnding,
      scene:()=>rooms[s.room],snapshot:()=>clone(s),route:id=>clone(nav.route(s,id)),
      pose:()=>({room:s.room,cell:s.cell,p:{...s.p},yaw:s.yaw,wind:s.wind}),
      guide:id=>dispatch({type:'guide',id}),use:(id,verb)=>dispatch({type:'use',id,verb}),
      ruler:tool=>dispatch({type:'ruler',tool}),
      move:(forward,right=0)=>dispatch({type:'move',forward,right}),
      turn:radians=>dispatch({type:'turn',radians}),
      hint:()=>dispatch({type:'hint'}),reset:()=>dispatch({type:'reset'})
    });
  }
  Object.assign(w,{id:ID,version:'1.0.0',saveVersion:FORMAT,levels:m.deepFreeze(levels),create,
    load:save=>{
      if(save===undefined) throw new TypeError('缺少世界存档');
      return create({save});
    }});
})(globalThis);
