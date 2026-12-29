// 仅供关卡验收的本地控制台。所有操作经过与宿主相同的 session API。
(function() {
  'use strict';
  const world=globalThis.FP.world, desk=world.demo;
  const $=id=>document.getElementById(id);
  const storeKey='FP.world.20261226.slot.1', autoKey='FP.world.20261226.auto.1';
  const endKey=id=>'FP.world.20261226.end.1.'+id;
  const copies=JSON.parse($('copies').textContent||'{}');
  let rehearsal=false,campaign=null;
  const stage=desk.createScene($('viewport'));
  const modal=$('modal'),body=$('modal-body'),actions=$('modal-actions');
  let session,view,active=null,markers=[],autoTimer=null,gesture=null,raf=null,frameTime=0;
  let mapOn=false,zoom=false,drawLater=false,quiet=false;
  const drawScene=()=>stage.draw(view,!quiet);
  const held=new Set();
  const chapterNames=['序章','第一章','第二章','第三章','第四章','第五章','第六章','终章'];
  const say=(id,txt)=>{$(id).textContent=txt;};
  const row=(parent,tag,text,attr='')=>{
    const node=document.createElement(tag);
    if(text!==null) node.textContent=text;
    if(attr) node.className=attr;
    parent.append(node);return node;
  };
  function button(parent,text,click,style='') {
    const b=row(parent,'button',text,style);b.type='button';b.addEventListener('click',click);return b;
  }
  function stop() {
    held.clear();gesture=null;
    if(raf!==null) cancelAnimationFrame(raf);
    raf=null;frameTime=0;
  }
  // 只折起走查用的界面。移动、相机与房间都沿用当前会话。
  function sight(on) {
    stop();
    if(mapOn) map(false);
    quiet=on;
    $('game').dataset.sight=on?'clear':'work';
    $('sight').setAttribute('aria-pressed',String(on));
    say('sight',on?'展开夹板　V':'收起夹板　V');
    refresh();
    $('viewport').focus({preventScroll:true});
  }
  function readStored(key) {
    try {return localStorage.getItem(key);} catch {return null;}
  }
  function writeStored(key) {
    if(!session||rehearsal) return false;
    try {localStorage.setItem(key,session.serialize());return true;}
    catch {return false;}
  }
  function auto(immediate=false) {
    clearTimeout(autoTimer);
    if(rehearsal) return;
    if(immediate) writeStored(autoKey);
    else autoTimer=setTimeout(()=>writeStored(autoKey),390);
  }
  function message(title,text,kind='') {
    $('message').hidden=!text;
    $('message').dataset.kind=kind;
    say('message-title',title);say('message-text',text);
    say('map-note',text||'圆盘测绘图 · 点击标号前往');
    $('map-note').scrollTop=0;
  }
  function dismiss() {
    zoom=false;
    if(modal.open) modal.close();
  }
  function open(title,wide=false) {
    stop();zoom=false;
    modal.className=wide?'wide':'';
    say('modal-title',title);body.replaceChildren();actions.replaceChildren();
    if(!modal.open) modal.showModal();
    modal.scrollTop=0;body.scrollTop=0;
  }
  const para=(s,cls='')=>row(body,'p',s,cls);
  const footer=(text,click,style)=>button(actions,text,click,style);
  const cabinet=desk.createCabinet({open,modal,body,row,button,footer,dismiss,para});
  function info(title,text) {
    open(title);para(text);footer('知道了',dismiss,'primary');
  }
  function confirm(title,text,yes,label='确认') {
    open(title);para(text);footer('取消',dismiss);footer(label,()=>{dismiss();yes();},'primary');
  }
  function help() {
    open('现场走查说明');
    row(body,'h3','走近，再操作');
    para('点视野里的物件牌走近它，或按 M 打开巡站图，按门、器件或文件名寻路。抵达后看夹板下方的操作键。地图可以一直开着。');
    row(body,'h3','自己行走');
    para('W、S 前后走，A、D 横移。按 ← → 或水平拖动画面转身。按住 Shift 放慢。E 用于当前单项操作，有多个把手时移到按钮区。手动转身之外，朝向随路程平行移动。');
    para('按 V 暂时收起夹板、标号和准星，沿墙走一圈。再按 V、Esc 或轻点画面可恢复。收起时按 E 只展开夹板，不触动器件。');
    row(body,'h3','看读数');
    para('点图板放大，单独的器件说明可以展开。每间工单和夹层各有三层提示。复位只重做当前未完的试验。短线能否接上、针偏了几格都能从文字确认。');
    row(body,'h3','自由试验');
    para('P 在脚下放钉，R 打开量尺。换三个位置，看看角印能不能拼平。量尺画的是纸上的最短线，可以穿墙，和人走过的路线分开记录。过渡门收钉，跨环缝保留。');
    para('还没放钉时按 G，在脚下藏好起点。转弯走两段，再凭直觉向起点转身。第二次按 G 指回去，按 R 比较。这个小试验没有过关要求。');
    row(body,'h3','交接与存档');
    para('每间有回程。夹层打开后还要进去取件。结局需二次确认，之后可另开落闸前的副本。当前浏览器会尝试自动保存，切换电脑或移动文件前请导出 JSON。');
    para('M 寻路　J 随身夹　I 放大图板　H 提示　Esc 收起。离线走查中没有计时和声音线索。','quiet');
    footer('关闭',dismiss,'primary');
  }
  function cover() {
    stop();dismiss();
    if(rehearsal) {session=campaign;campaign=null;rehearsal=false;}
    if(session) auto(true);
    $('game').hidden=true;$('cover').hidden=false;
    const has=!!session||!!readStored(autoKey);
    $('resume').hidden=!has;
    $('begin').className=has?'ghost':'primary';
    say('begin',has?'重新进站':'进站复测　→');
    desk.cover($('cover-art'));
  }
  function start(run,newGame=false) {
    stop();dismiss();session=run;view=run.view();active=null;mapOn=false;
    $('cover').hidden=true;$('game').hidden=false;$('observation').open=false;
    $('map').hidden=true;$('map-toggle').setAttribute('aria-pressed','false');
    $('console').scrollTop=0;
    say('files',rehearsal?'试档':'存档');
    refresh();auto(true);
    if(view.ending) {finish();return;}
    if(newGame) message('进站委托',world.story.opening+'\n'+world.story.chapters[0].arrival);
    else if(rehearsal) message('制作走查 · 不写本机槽',view.annex?world.story.relay.arrival:world.story.chapters[view.chapter].arrival);
    else message('回到现场',view.last.text);
    if(view.pending&&view.objects.find(o=>o.id==='desk')?.near) proposal();
  }
  function restore(data) {
    try {start(world.load(data));}
    catch(error) {info('这份记录没有载入',error.message+'。当前进度未被替换。');}
  }
  function rehearsals() {
    open('制作组 · 分章走查',true);
    para('含剧透。各章从本间第一步开始，前章的原件已经取齐。试档只留在当前页面。回封面退出，正篇、手动槽和结局留底都会保留。','quiet');
    const grid=row(body,'div',null,'checkpoint-grid');
    function jump(id) {
      const run=world.load(copies[id]);
      if(!rehearsal) {campaign=session;rehearsal=true;}
      start(run);
    }
    for(const [i,t] of world.story.chapters.entries()) button(grid,chapterNames[i]+'　'+t.title,()=>jump('r'+i));
    button(grid,'附间　传印间',()=>jump('relay'));
    button(grid,'终章　落闸前 · 全原件',()=>jump('decision'));
    footer('返回存档页',files);
  }
  function files() {
    open('存档与读取');
    const inGame=!$('game').hidden;
    if(inGame) para(chapterNames[view.chapter]+' · '+view.place+'　随身原件 '+view.inventory.length+' / 16');
    if(rehearsal) para('当前是临时试档，重新加载或回封面会退出走查。可以导出本次进度到文件。','quiet');
    else para('自动存一份，手动槽另存一份。每种结局保留最近一次落闸的底稿。部分浏览器会限制本地网页存储。导出文件可以保留独立副本。','quiet');
    if(inGame) {
      if(!rehearsal) button(body,'保存到本机手动槽',()=>{
        info('手动槽',writeStored(storeKey)?'这次走查已存入本机。':'浏览器没有接受本地写入。请改用导出文件。');
      });
      button(body,'导出当前进度 · JSON',()=>{
        const url=URL.createObjectURL(new Blob([session.serialize()],{type:'application/json'}));
        const a=document.createElement('a');a.href=url;a.download='回水岭-复线-'+view.chapter+(view.ending?'-'+view.ending.id:'')+'.json';
        document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
      });
    }
    if(rehearsal) {
      button(body,'另选试档',rehearsals);
      button(body,'退出走查 · 回封面',cover);
      footer('回现场',dismiss);
      return;
    }
    const local=readStored(storeKey);
    if(local) button(body,'读取本机手动槽',()=>{
      if(inGame) confirm('读取手动槽','读取时会替换当前进度，手动槽本身保留。',()=>restore(local),'读取');
      else restore(local);
    });
    button(body,'从文件读取 · JSON',()=>{$('import').value='';$('import').click();});
    for(const e of world.story.endings) {
      const data=readStored(endKey(e.id));
      if(data) button(body,'结局留底 · '+e.label,()=>{
        if(inGame) confirm('查看结局留底','读取后将替换当前进度。',()=>restore(data),'读取');
        else restore(data);
      });
    }
    if(!inGame&&copies.r0&&copies.decision) button(body,'制作组 · 分章走查（含剧透）',rehearsals,'rehearsal');
    footer('关闭',dismiss);
  }
  $('import').onchange=async()=>{
    const file=$('import').files[0];if(!file) return;
    if(file.size>12*1024*1024) return info('档案过大','请选择由这份走查版导出的 JSON 文件。');
    let raw;try {raw=await file.text();world.load(raw);}
    catch {return info('不是有效的走查记录','当前进度未变，请检查文件。');}
    if(!session||$('game').hidden) restore(raw);
    else confirm('从文件读取','载入这份记录将替换当前进度。',()=>restore(raw),'读取');
  };

  function book() {
    open('随身夹 · '+view.inventory.length+' / 16');
    para(world.story.opening,'quiet');
    const add=(title,text,reason)=>{
      const details=row(body,'details',null);row(details,'summary',title);row(details,'p',text);
      if(reason) row(details,'p',reason,'quiet');
    };
    if(view.anglePaper) add('旧拓本 · 残缺的第五行',view.anglePaper.text);
    if(view.needleStub) add('陀螺室 · 两张针纸',view.needleStub,'要重做站针试验，可取另一个存档副本。');
    if(view.printSlip) add(view.printSlip.title,view.printSlip.text);
    if(view.addendum) add(view.addendum.title,view.addendum.text);
    for(const item of view.inventory) {
      const evidence=item.kind==='secret'&&view.evidence.find(e=>e.chapter===item.ch);
      add(chapterNames[item.ch]+'　'+item.title,item.text,evidence?evidence.observed+' '+evidence.limit+' '+evidence.reason:null);
    }
    if(view.inventory.length===0) para('现场原件会按房间归入这里。');
    row(body,'h3','已封的工单');
    world.story.chapters.forEach((chapter,i)=>{
      if(view.flags.clear[i]) add(chapterNames[i]+'　'+chapter.title,chapter.cleared+'\n'+chapter.transition);
    });
    if(view.ending) add('处置 · '+view.ending.label,view.ending.text);
    if(view.anglePaper) footer('重看延长镜',()=>cabinet.extend(view.anglePaper,book));
    footer('样片柜',cabinet.shelf);
    footer('收起',dismiss,'primary');
  }
  function hint() {
    if(view.ending) return;
    const r=session.hint();view=session.view();refresh();auto();
    const closed=view.annex?view.annex.complete:view.opened;
    open(view.annex?'传印间 · 试车提示':view.done?'夹层提示':'工单提示');
    para(view.annex?view.task:view.done?view.extra:view.task,'quiet');
    if(closed) para(r.text);
    else view.hints.forEach((text,i)=>para('第'+['一','二','三'][i]+'层　'+text));
    if(view.hints.length<3&&!closed) footer(view.hints.length===2?'查看一条解法':'再看一层',hint);
    footer('回现场',dismiss,'primary');
  }
  function enlarged() {
    open(view.job+' · 图板',true);zoom=true;
    const el=row(body,'canvas',null,'big-meter');
    para(view.instrument.lines.join('\n'));
    if(view.observe) para(view.observe,'quiet');
    const obj=chosen();
    if(obj) for(const a of obj.verbs) {
      if(obj.kind!=='door'&&obj.kind!=='seam'&&!a.verb.startsWith('plan-')&&!['confirm','cancel','fold'].includes(a.verb)&&
        !(obj.id==='desk'&&a.verb==='attach')&&(a.verb!=='read'||obj.kind==='device'))
        footer(a.label,()=>execute(obj.id,a.verb,true));
    }
    footer('收起图板',dismiss,'primary');
    desk.diagrams.meter(el,view);
  }
  function measure(tool) {
    const result=session.ruler(tool);
    view=session.view();refresh();auto(true);
    notice(result);return result;
  }
  function pocket(note) {
    open('随身量尺 · '+view.place,true);
    const v=view.survey,n=v.points.length;
    const el=row(body,'canvas',null,'ruler-map');
    if(note) para(note,'quiet');
    para(v.lines.join('\n'));
    if(v.aim) para('实线金箭是留下的指痕，虚线通向甲钉。可以再找一个位置按 G。','quiet');
    if(!v.hidden) para('P 在脚下放钉。也可以先藏一枚甲钉，绕行后用 G 指回去。量尺画在纸上。渡门收钉，配对缝两边仍是同一张图。','quiet');
    if(n===3) {
      const fold=row(body,'details',null);
      row(fold,'summary','展开测量刻度');
      const facts=['总长 '+v.total.toFixed(6)];
      if(v.angles) facts.push('各角弧度 '+v.angles.map(a=>a.toFixed(6)).join('、'));
      if(v.defect!==null) facts.push('角亏 '+v.defect.toFixed(6)+' 弧度');
      if(v.rotation!==null) facts.push('回针 '+v.rotation.toFixed(6)+' 弧度，逆时针为正');
      if(v.winding!==null&&view.room==='r7') facts.push('这一支测线的净圈数 '+v.winding);
      row(fold,'p',facts.join('\n'));
    }
    const operate=which=>()=>pocket(measure(which).text);
    if(!view.ending) {
      if(!v.hidden&&n<3) footer('脚下放'+world.field.letters[n]+'钉',operate('pin'),'primary');
      if(n<=1&&!v.hidden) footer(n?'遮住甲钉':'藏下起点',()=>{measure('hide');dismiss();});
      if(v.hidden) footer('揭钉',operate('show'));
      if(n) footer('指回甲钉',()=>{const r=measure('aim');pocket(r.ok?null:r.text);});
      if(n&&!v.hidden) footer('拔去末钉',operate('undo'));
      if(n===3) footer('反向走纸',operate('reverse'));
      if(n>1) footer('收全钉',operate('clear'));
    }
    footer('回现场',dismiss);
    desk.diagrams.plan(el,view,null,true);
  }
  function proposal() {
    const e=view.pending;if(!e) return;
    open('复核处置 · '+e.label);para(e.cost,'stationery');
    para(world.story.disposition);
    if(view.addendum) para('附《复线》一页。'+view.addendum.blank,'quiet');
    para('确认会结束本次交接。暂缓后仍可回程取件。','quiet');
    footer('暂缓',()=>{dismiss();execute('desk','cancel');});
    footer('确认落闸',()=>{dismiss();execute('desk','confirm');},'primary');
  }
  function finish() {
    open('交接已归档 · '+view.ending.label);
    para(view.ending.text,'stationery');para(view.ending.cost,'quiet');
    if(view.addendum) para('复核附页和旧表一起交出。'+view.addendum.blank);
    footer('另开落闸前副本',()=>start(session.beforeEnding()));
    footer('回封面',cover);
    footer('查看随身夹',book,'primary');
  }
  function notice(r) {
    const name={clear:'工单已封',secret:'夹层已开',enter:'移交路线',cross:'交接环',guide:'到达',reset:'复位',ending:'交接已归档'};
    const title=r.ok?(name[r.code]??'现场读数'):'复核';
    message(title,r.text,!r.ok?'warn':['clear','secret'].includes(r.code)?'good':'');
  }

  function chosen() {
    const near=view.objects.filter(o=>o.near).sort((a,b)=>a.distance-b.distance);
    return near.find(o=>o.id===active)||near.find(o=>o.verbs.length>0)||near[0]||null;
  }
  function drawPlan() {
    if(mapOn) markers=desk.diagrams.plan($('plan'),view,active);
  }
  function fillPlan() {
    const menu=$('destinations');
    const top=menu.parentElement.scrollTop;menu.replaceChildren();
    view.objects.forEach((o,i)=>{
      const b=button(menu,'',()=>approach(o.id));
      row(b,'span',String(i+1).padStart(2,'0'));
      b.append(document.createTextNode(o.name));
      const state=o.locked?'锁':o.collected?'已取':o.near?'近':o.kind==='door'?'门':'';
      if(state) row(b,'em',state);
      if(o.id===active) b.classList.add('chosen');
      if(o.locked) b.classList.add('locked');
      b.setAttribute('aria-label',o.name+' '+state);
    });
    menu.parentElement.scrollTop=top;drawPlan();
  }
  function map(toggle) {
    stop();mapOn=toggle??!mapOn;$('map').hidden=!mapOn;
    $('map-toggle').setAttribute('aria-pressed',String(mapOn));
    if(mapOn) fillPlan();else drawScene();
  }
  function actionsPanel() {
    const selected=chosen(),box=$('verbs');
    const old=document.activeElement;
    const wasFocused=old&&box.contains(old),wasVerb=old?.dataset?.verb;
    box.replaceChildren();
    if(view.ending) {
      say('selected','交接已结束');button(box,'重读结局',finish);return;
    }
    say('selected',selected?selected.name:'走近一件物品');
    if(!selected) row(box,'p','点击现场的物件牌，或用寻路图选择目标。');
    else if(!selected.verbs.length) row(box,'p',selected.kind==='aux'&&!view.done?'完成本间工单后再来复查。':'这一步没有要动的把手。可以前往其他物件。');
    else selected.verbs.forEach(a=>{
      const b=button(box,a.label,()=>execute(selected.id,a.verb));
      b.dataset.verb=a.verb;
    });
    if(wasFocused&&wasVerb) Array.from(box.children).find(b=>b.dataset.verb===wasVerb)?.focus({preventScroll:true});
  }
  function refresh() {
    const i=view.chapter;
    say('chapter',chapterNames[i]);
    say('chapter-title',view.displayTitle);
    say('bag-count',view.inventory.length);say('place',(rehearsal?'试档　/　':'')+view.place);
    say('paper-label',view.annex?'试车　/　附间 15':'现场工单　/　'+String(i).padStart(2,'0'));
    say('status',view.annex?view.annex.complete?'已试印':'待试印':view.ending?'已归档':view.done?view.flags.taken[i]?'原件已取':view.opened?'夹层已开':'工单已封':'复测中');
    say('job',view.job);say('task',view.task);say('extra',view.extra??'');$('extra').hidden=!view.extra;
    $('observation').hidden=!view.observe;say('observe',view.observe??'');
    $('hint').disabled=!!view.ending;$('reset').disabled=!!view.ending;
    say('hint',view.hints.length===3?'重看提示':'提示　'+view.hints.length+' / 3');
    $('readouts').replaceChildren();
    view.instrument.lines.forEach(str=>row($('readouts'),'div',str));
    say('meter-label',view.instrument.lines.join('。'));
    actionsPanel();
    if(mapOn) fillPlan();else drawScene();
    desk.diagrams.meter($('meter'),view);
  }
  function execute(id,verb,fromZoom=false) {
    const r=session.use(id,verb);
    view=session.view();
    if(r.code==='enter') {
      active=null;$('console').scrollTop=0;$('observation').open=false;
      $('destinations').parentElement.scrollTop=0;
      if(mapOn) map(false);
    }
    if(r.code==='cross') active=null;
    refresh();auto(true);
    notice(r);
    if(r.code==='proposal') {proposal();return;}
    if(r.code==='ending') {writeStored(endKey(view.ending.id));finish();return;}
    if(id==='desk'&&verb==='attach'&&r.ok) {
      const sheet=view.addendum,a=world.story.addendum;
      open(sheet.title,true);
      para(a.caption,'quiet');
      const page=row(body,'div',null,'case-sheet');
      row(page,'small','清场总表　/　原行照录');
      row(page,'p',a.former,'copied');
      row(page,'small','复核　/　按姓名分行');
      sheet.rows.forEach(text=>row(page,'p',text));
      sheet.notes.forEach(text=>row(page,'p',text,'annotation'));
      row(page,'p',a.blank,'unknown');
      para(a.last);
      footer('夹入随身卷',dismiss,'primary');
      message('复核附页',a.last);
      return;
    }
    if(verb==='fold'&&r.ok) {
      const paper=()=>{
        const [title,...lines]=view.anglePaper.text.split('\n');
        open(title);para(lines.join('\n'),'stationery');
        footer('放进延长镜',()=>cabinet.extend(view.anglePaper,paper));
        footer('收好',dismiss,'primary');
      };
      paper();message('旧拓本已夹入随身卷','可在随身夹重看延长镜。');
      return;
    }
    if(['artifact','reread','inscription','evidence','printed'].includes(r.code)) {
      const lines=r.text.split('\n');
      const title=r.code==='inscription'?'入口门额':lines.shift();
      open(title);para(lines.join('\n'),'stationery');
      if(r.code==='evidence') {
        const e=view.evidence.find(e=>e.chapter===view.chapter);
        if(e) para(e.limit,'quiet');
      }
      footer('收好',dismiss,'primary');
      message('已查阅',title);
      return;
    }
    if(fromZoom) {
      if(!r.ok||r.code==='clear'||r.code==='secret') dismiss();
      else enlarged();
    }
  }
  function doorScars(v,from,events) {
    if(v.room!=='r4'||!/^b[0-4]$/.test(v.pose.cell)) return false;
    const steps=[from,...events.filter(e=>e.type==='cell').map(e=>e.cell)];
    if(steps.length<2) return false;
    const last=steps.at(-2),index=+v.pose.cell[1],r=v.instrument.readings;
    const entrance=+last[1],exit=r.neighbors[index].find(n=>n!==entrance);
    if(!r.neighbors[index].includes(entrance)||last[0]!=='n') return false;
    message('背架 · 七','漆字还是「七」。来门刻「'+world.config.names[entrance]+'」，另一道门刻「'+world.config.names[exit]+'」。'+
      (r.flags[index]?'架上有一道印。':'架上空白。'));
    return true;
  }
  function approach(id) {
    if(!id||view.ending) return;
    const from=view.pose.cell;
    const r=session.guide(id);
    active=r.ok?id:null;
    view=session.view();
    if(mapOn&&!$('keep-map').checked) map(false);
    refresh();auto();
    if(!r.ok) notice(r);
    else if(!doorScars(view,from,r.events)) message('抵达',view.objects.find(t=>t.id===id).name+'　·　操作键在复测夹板上。');
  }
  function interact() {
    if(view.ending) return finish();
    const o=chosen();if(!o||!o.verbs.length) return map(true);
    if(o.verbs.length===1) return execute(o.id,o.verbs[0].verb);
    $('verbs').querySelector('button')?.focus();
  }

  // WASD 给出切平面分量。转身与实际步行分开，观察帧率不会决定谜题结果。
  function advance(now) {
    const dt=frameTime?Math.min(.06,(now-frameTime)/1000):.016;
    frameTime=now;raf=null;
    if(modal.open||mapOn||!held.size||view.ending||$('game').hidden) {stop();return;}
    const turn=Number(held.has('ArrowLeft'))-Number(held.has('ArrowRight'));
    const u=Number(held.has('KeyW')||held.has('ArrowUp'))-Number(held.has('KeyS')||held.has('ArrowDown'));
    const v=Number(held.has('KeyD'))-Number(held.has('KeyA'));
    const speed=held.has('ShiftLeft')||held.has('ShiftRight') ? .17 : .51;
    if(turn) session.turn(turn*dt*1.72);
    if(u||v) {
      const length=speed*dt/Math.hypot(u,v);
      const result=session.move(u*length,v*length);
      if(result.events.some(e=>e.type==='cell')) doorScars(session.view(),view.pose.cell,result.events);
      for(const e of result.events) if(e.type==='seam') {
        const report=world.instruments.crossing(view.mechanism,{wind:e.net,done:view.done,opened:view.opened},e.direction);
        message('交接环',report.text,'good');
      }
    }
    const old=chosen()?.id;
    view=session.view();
    if(old!==chosen()?.id) {
      active=null;actionsPanel();
    }
    drawScene();
    if(!quiet&&(view.chapter===4||view.chapter===7)) {
      desk.diagrams.meter($('meter'),view);
      $('readouts').replaceChildren();view.instrument.lines.forEach(t=>row($('readouts'),'div',t));
    }
    auto();raf=requestAnimationFrame(advance);
  }
  const moveKeys=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','ShiftLeft','ShiftRight']);
  document.addEventListener('keydown',e=>{
    if($('game').hidden||modal.open||e.ctrlKey||e.metaKey||e.altKey) return;
    if(moveKeys.has(e.code)&&!mapOn&&!view.ending) {
      e.preventDefault();held.add(e.code);if(raf===null) raf=requestAnimationFrame(advance);return;
    }
    if(e.repeat) return;
    if(e.code==='KeyV'){e.preventDefault();sight(!quiet);return;}
    if(quiet) {
      if(['Escape','KeyE'].includes(e.code)){e.preventDefault();sight(false);return;}
      if(['KeyM','KeyJ','KeyR','KeyP','KeyG','KeyI','KeyH'].includes(e.code))sight(false);
    }
    if(e.code==='KeyE') interact();
    else if(e.code==='KeyM') map();
    else if(e.code==='KeyJ') book();
    else if(e.code==='KeyR') pocket();
    else if(e.code==='KeyP'&&!view.ending) measure('pin');
    else if(e.code==='KeyG'&&!view.ending) measure(view.survey.points.length?'aim':'hide');
    else if(e.code==='KeyI') enlarged();
    else if(e.code==='KeyH') hint();
    else if(e.code==='Escape'&&mapOn) map(false);
    else return;
    e.preventDefault();
  });
  document.addEventListener('keyup',e=>{held.delete(e.code);if(!held.size) frameTime=0;});
  window.addEventListener('blur',stop);
  window.addEventListener('pagehide',()=>{if(session)auto(true);});
  const surface=$('viewport');
  surface.addEventListener('pointerdown',e=>{
    if(e.button!==0||view.ending) return;
    gesture={start:e.clientX,x:e.clientX,y:e.clientY,drag:false,id:e.pointerId};surface.setPointerCapture(e.pointerId);
  });
  surface.addEventListener('pointermove',e=>{
    if(!gesture||gesture.id!==e.pointerId) return;
    if(Math.abs(e.clientX-gesture.start)>4) gesture.drag=true;
    if(gesture.drag) {
      session.turn((gesture.x-e.clientX)*.0043);view=session.view();
      drawScene();auto();
    }
    gesture.x=e.clientX;
  });
  surface.addEventListener('pointerup',e=>{
    if(gesture&&!gesture.drag&&Math.abs(e.clientY-gesture.y)<10) {
      if(quiet)sight(false);else approach(stage.pick(e.clientX,e.clientY));
    }
    gesture=null;
  });
  surface.addEventListener('pointercancel',()=>{gesture=null;});
  $('plan').addEventListener('click',e=>{
    const b=$('plan').getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top;
    const nearest=markers.map(t=>({...t,d:Math.hypot(t.x-x,t.y-y)})).sort((a,b)=>a.d-b.d)[0];
    if(nearest&&nearest.d<nearest.r+3) approach(nearest.id);
  });
  $('resume').onclick=()=>{if(session) start(session);else restore(readStored(autoKey));};
  $('begin').onclick=()=>{
    const fresh=()=>start(world.create(),true);
    if(session||readStored(autoKey)) confirm('重新进站','自动存档将由新进度接替。已导出的文件和手动槽仍然保留。',fresh,'重新进站');
    else fresh();
  };
  $('home').onclick=cover;$('cover-help').onclick=$('help').onclick=help;
  $('sight').onclick=()=>sight(!quiet);
  $('cover-lab').onclick=cabinet.shelf;
  $('cover-files').onclick=$('files').onclick=files;
  $('map-toggle').onclick=$('choose').onclick=()=>map();
  $('map-close').onclick=()=>map(false);
  $('book').onclick=book;$('close').onclick=dismiss;
  $('ruler').onclick=()=>pocket();
  $('hint').onclick=hint;$('enlarge').onclick=enlarged;
  $('reset').onclick=()=>confirm('复位本间器件','本轮尚未完成的操作会撤回。已封工单、已开夹层和随身原件都保留。',()=>{
    const r=session.reset();view=session.view();refresh();auto(true);notice(r);
  },'复位');
  modal.addEventListener('close',()=>{zoom=false;});
  window.addEventListener('resize',()=>{
    if(drawLater) return;drawLater=true;
    requestAnimationFrame(()=>{
      if(!$('cover').hidden) desk.cover($('cover-art'));
      else refresh();
      if(zoom&&modal.open) enlarged();
      drawLater=false;
    });
  });
  cover();
})();
