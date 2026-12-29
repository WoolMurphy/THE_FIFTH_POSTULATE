(function installScreens(global){
  'use strict';
  const game=(global.FP??={}).game??={};
  const pad=n=>String(n).padStart(2,'0');
  const duration=t=>pad(Math.floor(t/3600))+':'+pad(Math.floor(t/60)%60)+':'+pad(Math.floor(t%60));
  const date=t=>new Date(t).toLocaleString('zh-CN',{hour12:false});
  function create(app){
    const {doc,lib,settings,campaigns}=app;
    const by=id=>doc.getElementById(id);
    const overlay=by('overlays'),nav=by('main-menu');
    let onBack=null,capture=null,captureNode=null,numbers=[],current=null;
    function cancelCapture(){capture?.('Escape');}
    function el(tag,cls,text,parent){
      const node=doc.createElement(tag);
      if(cls)node.className=cls;
      if(text!==undefined&&text!==null)node.textContent=String(text);
      if(parent)parent.appendChild(node);
      return node;
    }
    function btn(parent,text,fn,cls='action',id=''){
      const b=el('button',cls,text,parent);
      b.type='button';
      if(id)b.dataset.action=id;
      if(fn)b.addEventListener('click',()=>app.safe(()=>{app.audio.unlock();app.audio.play('click');fn();}));
      else b.disabled=true;
      return b;
    }
    function line(parent,label,fn,desc='',index='',id=''){
      const b=btn(parent,'',fn,'line-action',id);
      if(index)el('span','digit',index,b);
      const content=el('span','caption',label,b);
      if(desc)el('small','',desc,content);
      el('span','arrow',fn?'›':'—',b);
      return b;
    }
    const para=(target,text,cls='')=>el('p',cls,text,target);
    const row=(target,cls='actions')=>el('div',cls,'',target);
    const sub=(parent,text)=>el('h3','',text,parent);
    function clear(){
      onBack=capture=captureNode=current=null;
      numbers=[];
      overlay.replaceChildren();
    }
    function focus(where){
      if(!where||where.disabled||!where.isConnected)return;
      where.focus({preventScroll:true});
      where.scrollIntoView({block:'nearest',inline:'nearest'});
    }
    function modal(title,kicker,back=app.play,size='',name=''){
      clear();
      app.display('dialog');
      current=name;onBack=back;
      const surface=el('section','surface '+size,'',overlay);
      surface.dataset.screen=name;
      surface.setAttribute('aria-modal','true');surface.setAttribute('role','dialog');
      const head=el('header','surface-head','',surface);
      el('div','kicker',kicker,head);
      el('h2','',title,head).id='screen-title';
      surface.setAttribute('aria-labelledby','screen-title');
      const ret=back && btn(head,'返回',back,'return','back');
      if(ret)ret.setAttribute('aria-keyshortcuts','Escape');
      const body=el('div','surface-body','',surface);
      // Focus on a real command once the caller has populated the plate.
      queueMicrotask(()=>{
        if(!surface.isConnected||surface.contains(doc.activeElement))return;
        const first=body.querySelector('[data-initial]:enabled')||
          body.querySelector('button:enabled,input:enabled:not([hidden]),select:enabled')||ret;
        // Let the reader see the first line of a long document. The pinned
        // header also has a return action, so it is a useful initial focus.
        const reading=['','document','help','intro','arrive','credits','ending'].includes(name)||
          (name==='panel'&&size==='arrival');
        if(ret&&reading&&first?.getBoundingClientRect().bottom>body.getBoundingClientRect().bottom)focus(ret);
        else focus(first);
      });
      return body;
    }
    function notice(title,text,back=app.play,kicker='复测工单　/　现场记录') {
      const body=modal(title,kicker,back);
      para(body,text,'lead');
      btn(row(body),'知道了',back,'action primary','close');
    }
    function confirm(title,message,yes,back,accept='确认',danger=false) {
      const body=modal(title,'复核　/　请确认',back,'narrow','confirm');
      para(body,message,'lead');
      const box=row(body);
      const b=btn(box,accept,yes,'action '+(danger?'danger':'primary'),'confirm');
      const cancel=btn(box,'取消',back,'action','cancel');
      focus(danger?cancel:b);
    }
    function begin(campaign,chapter=campaign.chapters[0].id,back=menu) {
      const slot=lib.autoslot(campaign.id);
      const old=lib.read(slot).current;
      const doStart=()=>app.start(campaign.id,chapter,old?.raw??null);
      if(old)confirm('另起一份现场记录','这会替换「'+lib.label(old)+'」的自动存档。手动存档、已收录的档案和到访过的章节会保留。',doStart,back,'开始调查',true);
      else doStart();
    }
    function menu(selection) {
      clear();
      app.display('title');
      nav.replaceChildren();
      const recent=lib.latest();
      function highlight(b) {
        for(const el of nav.children)el.classList.toggle('selected',el===b);
      }
      function option(label,id,fn,note) {
        const b=btn(nav,label,fn,'menu-choice',id);
        if(note)el('small','',note,b);
        b.addEventListener('focus',()=>highlight(b));
        return b;
      }
      const primary=campaigns[0];
      const stamp=by('curvature-stamp');
      if(stamp)stamp.textContent=app.labUnlocked?'K = −1':'K = ?';
      if(recent)option('继续调查','continue',()=>app.load(recent),lib.label(recent));
      option('新游戏','new',()=>begin(primary),recent?'':primary.title);
      option('存档管理','saves',()=>saves(()=>menu('saves')));
      option('章节选择','chapters',chapters);
      option('研究档案','archives',()=>archives(()=>menu('archives')));
      option('几何实验室','lab',app.labUnlocked?()=>laboratory():null,app.labUnlocked?'':(primary.id==='field'?'主调查通关后开放':'通关后开放'));
      option('设置','settings',()=>options(()=>menu('settings')));
      option('制作名单','credits',()=>credits(()=>menu('credits')));
      const chosen=Array.from(nav.children).find(b=>b.dataset.action===selection&&!b.disabled)||nav.querySelector('button:enabled');
      highlight(chosen);focus(chosen);
    }
    function intro(){
      const s=app.session;
      const first=s.chapterId===s.campaign.chapters[0].id;
      const body=modal(s.scene.title,first?'外勤复测　/　'+s.campaign.title:'章节复查　/　'+s.campaign.title,
        ()=>pause(),'arrival','intro');
      if(first) {
        const [paragraph,...letter]=s.campaign.opening.split('\n');
        para(body,paragraph,'lead');
        if(letter.length)el('blockquote','letter',letter.join('\n'),body);
      }
      if(s.description.arrival)para(body,s.description.arrival);
      para(body,s.description.objective,'signal');
      const walk=['forward','left','back','right'].map(app.key).join(' ');
      para(body,walk+' 移动，鼠标或方向键转向。'+app.key('guide')+' 可选择设备自动走近，'+app.key('interact')+
        ' 操作。'+app.key('journal')+' 查工单，Tab 查看地图，Esc 暂停。','quiet');
      const box=row(body);
      btn(box,'进入现场',app.play,'action primary','enter');
      btn(box,'查看操作',()=>help(intro));
    }
    function arrive(text) {
      const s=app.session;
      const index=s.campaign.chapters.findIndex(c=>c.id===s.chapterId);
      const seq=pad(index+1)+' / '+pad(s.campaign.chapters.length);
      const body=modal(s.scene.title,'转场记录　/　'+seq,app.play,'arrival','arrive');
      para(body,text,'lead');
      if(text!==s.description.objective)para(body,s.description.objective,'signal');
      const box=row(body);
      btn(box,'进入现场',app.play,'action primary','close');
      btn(box,'查看工单',()=>archives(app.play,'job'),'action','orders');
    }
    function chapters(){
      const body=modal('章节选择','索引　/　调取首次到访记录',()=>menu('chapters'),'','chapters');
      para(body,'已到访的章节可从首次抵达时重走。重走会建立新的自动存档。','quiet');
      for(const c of campaigns){
        sub(body,c.id==='calibration'?'独立校准练习　·　地线外站':c.title+'　·　主调查');
        for(const [i,ch] of c.chapters.entries()){
          const unlocked=lib.chapterAvailable(c.id,ch.id);
          line(body,unlocked?ch.title:'尚未到达',unlocked?()=>begin(c,ch.id,chapters):null,
            unlocked?ch.summary:'',pad(i+1),'chapter-'+c.id+'-'+ch.id);
        }
      }
    }
    function pause(){
      const s=app.session;
      if(!s)return menu();
      if(s.ending)return ending(s.ending);
      const body=modal('暂停调查','现场　/　'+s.scene.title,app.play,'narrow','pause');
      para(body,s.description.objective,'quiet');
      line(body,'继续',app.play,'','','resume');
      line(body,'工单与研究档案',()=>archives(pause),'','','journal');
      line(body,'保存与读取',()=>saves(pause),'','','saves');
      line(body,'操作说明',()=>help(pause),'','','help');
      line(body,'设置',()=>options(pause),'','','settings');
      line(body,'撤销上一次操作',s.history.length?app.undo:null,'','','undo');
      line(body,'重置本章机关',()=>reset(pause),'','','reset');
      line(body,'返回标题',app.home,'','','home');
    }
    function reset(back=app.play) {
      confirm('重置本章机关','正在进行的试验将复位。已通行的主线关卡和研究档案保留。本次重置也可撤销。',
        ()=>app.perform(()=>app.session.reset()),back,'重置',true);
    }
    function help(back=pause){
      const body=modal('操作说明','使用须知　/　键盘与鼠标',back,'','help');
      const key=app.key;
      const commands=[
        ['行走',[key('forward'),key('left'),key('back'),key('right')].join('　')+'　/　'+key('run')+' 奔跑'],
        ['转动视角','移动鼠标或方向键。无法锁定鼠标时按住左键拖动。'],
        ['操作设备',key('interact')+' 或锁定后的左键。先对准物体，再走到操作距离内。'],
        ['辅助行走',key('guide')+' 选择设备，沿通路自动走近。用移动键中止。'+key('aim')+' 对准下一个可见设备。'],
        ['观察与照明',key('inspect')+' 或右键切换近看，'+key('light')+' 开关手电。'],
        ['测量',key('measure')+' 落钉，最多三枚，再按从 A 重记。空中准星也能投到有交点的墙、地面或顶板。'],
        ['敲击测杆',key('probe')+' 发出水平脉冲。表盘向上为敲击时的前方，亮点离中心越远，总程越长。铜点经一次墙面反射，青环表示无反射绕返。忽略设备与楼板。回放每秒 8 个单位。按 Tab 再按 L 查看本场最后一次读数。'],
        ['盲指回程','主调查中按 '+key('homing')+' 暗记脚下起点，走开后凭记忆朝向起点，再按一次复核。'+key('journal')+' 可重读，转场、撤销、重置与读取会清除这张临时复核纸。'],
        ['世界观察仪','Tab 打开，Esc 收起。T 切换画布与控件。V 切换实走，方向键上下行走、左右转向。仪器内可切换模型核对地面距离，三维视距还计入高度。'],
        ['工单与提示',key('journal')+' 查工单、档案与成就。'+key('hint')+' 逐级提示，第三次包含操作路线。'],
        ['持物',key('items')+' 查看随身物品。抱链后在量轮上操作。'],
        ['进度',key('undo')+' 撤销，'+key('reset')+' 重置当前机关，'+key('save')+' 快存到手动一，'+key('load')+' 读取快存。'],
        ['暂停','Esc 打开暂停，退出鼠标锁定也会暂停。窗口失焦时停止移动。']
      ];
      for(const [title,text] of commands)lineLabel(body,title,text);
      btn(row(body),'返回',back,'action primary');
    }
    function lineLabel(body,title,text){
      const r=row(body,'list-row');
      const caption=el('div','','',r);el('span','',title,caption);el('small','',text,caption);
      return r;
    }
    function archives(back=()=>menu('archives'),tab=app.session?'job':'papers',selected=''){
      const s=app.session;
      const body=modal('研究档案','研究室　/　归档与复核',back,'','archives');
      const tabs=row(body,'tabs');
      const go=value=>archives(back,value);
      const sections=[['papers','收录文件'],['awards','成就']];
      if(s)sections.unshift(['job','当前工单']);
      for(const [key,label] of sections){
        const b=btn(tabs,label,()=>go(key),'action compact','tab-'+key);
        b.setAttribute('aria-pressed',String(tab===key));
        if(tab===key&&!selected)b.dataset.initial='true';
      }
      if(tab==='job'&&s){
        const d=s.description;
        sub(body,d.task||s.scene.title);
        para(body,d.objective,'lead');
        if(d.observe)para(body,d.observe);
        if(s.campaign.journal){
          const b=line(body,'回看现场记录',()=>journal(()=>archives(back,'job','records')),
            '卷首来信与本次调查的到场、验收和转场记录','记','records');
          if(selected==='records')b.dataset.initial='true';
        }
        if(d.evidence?.length){
          const b=line(body,'附件复核',()=>evidence(d.evidence,()=>archives(back,'job','evidence')),
            '只对照本次取回的原件，区分所见与所能证明的事。','证','evidence');
          if(selected==='evidence')b.dataset.initial='true';
        }
        if(d.readings?.length)el('div','readings',d.readings.join('\n'),body);
        if(d.extra){sub(body,'补充工单');para(body,d.extra);}
        if(d.hints?.length){sub(body,'已取提示');for(const h of d.hints)para(body,h,'quiet');}
        if(s.pins.length>0) {
          sub(body,'测量钉 · 地面复核');
          const result=s.campaign.inspect?.(s.world,s.pins);
          if(result?.lines?.length) {
            el('div','readings',result.lines.join('\n'),body);
            para(body,'甲、乙、丙分别对应 A、B、C。这里量地面投影。测线允许穿墙，现场行走需绕开障碍。','quiet');
          }else para(body,s.pins.map(p=>p.label+'　高度 '+p.z.toFixed(3)).join('\n'),'quiet');
        }
        if(app.homing?.available(s)) {
          const slip=app.homing.state(s);
          if(slip){
            sub(body,slip.label);
            el('div','readings',slip.text,body);
            btn(row(body),slip.pending?'撤去暗记':'清除复核纸',()=>{app.homing.clear();go('job');},
              'action compact','clear-homing');
          } else {
            sub(body,'选做 · 盲指回程');
            para(body,'按 '+app.key('homing')+' 暗记脚下起点。绕开设备走一段，凭记忆面向起点，再按一次复核。','quiet');
          }
        }
        if(s.discoveries.length){sub(body,'本场走访');para(body,s.discoveries.map(d=>d.label).join('　·　'),'quiet');}
        const buttons=row(body);
        btn(buttons,'分级提示',()=>app.perform(()=>s.hint()),'action','hint');
        btn(buttons,'场内引路',guide,'action','guide');
        btn(buttons,'返回现场',app.play,'action primary','resume');
      }else if(tab==='papers'){
        let count=0;
        for(const c of campaigns) {
          const project=game.Profile.project(lib.profile,c);
          if(!project.documents.length&&!project.endings.length)continue;
          sub(body,c.title);
          for(const d of project.documents) {
            const id='doc-'+d.id;
            const b=line(body,d.title,()=>documentPage(d,()=>archives(back,'papers',id)),'',pad(++count),id);
            if(selected===id)b.dataset.initial='true';
          }
          if(project.endings.length){
            for(const id of project.endings) {
              const e=c.receipt?.(id);
              if(e){
                const action='receipt-'+id;
                const b=line(body,e.title,()=>documentPage(e,()=>archives(back,'papers',action)),'交接回执','印',action);
                if(selected===action)b.dataset.initial='true';
                count++;
              }
            }
          }
        }
        if(!count)para(body,'纸夹还是空的。现场的纸卷和门额在取阅后会收入这里。','quiet');
      }else if(tab==='awards'){
        const list=lib.profile.awards;
        para(body,'已取得 '+list.length+' / '+Object.keys(game.Profile.achievements).length,'quiet');
        for(const [id,[title,text]] of Object.entries(game.Profile.achievements)){
          const got=list.includes(id);
          lineLabel(body,(got?'◆　':'◇　')+(id==='secret'&&!got?'未编目':title),
            id==='secret'&&!got?'调查夹层里的原件。':text);
        }
      }
    }
    function journal(back,selected=app.session.description.chapterId) {
      const s=app.session;
      const body=modal('现场记录','研究室　/　本次调查',back,'','records');
      for(const d of s.campaign.journal(s.world)) {
        const b=line(body,d.title,()=>documentPage(d,()=>journal(back,d.id)),d.summary,'','record-'+d.id);
        if(d.id===selected)b.dataset.initial='true';
      }
    }
    function evidenceText(e){
      return '所见　'+e.observed+'\n\n限度　'+e.limit+'\n\n留站复查的理由　'+e.reason;
    }
    function evidence(pages,back){
      documentPage({id:'evidence',title:'附件复核',
        text:pages.map(e=>'〔 '+pad(e.chapter+1)+'　'+e.title+' 〕\n\n'+evidenceText(e)).join('\n\n\n')},back);
    }
    function documentPage(d,back=app.play) {
      const body=modal(d.title,'档案　/　现场誊本',back,'','document');
      if(d.id==='angle-paper' && game.Blueprints?.paper) {
        const angles=d.angles||app.session?.campaign.read?.(app.session.world)?.anglePaper?.angles;
        const canvas=el('canvas','job-drawing','',body);
        canvas.setAttribute('aria-label','第五行拓本 · 同侧内角对照');
        if(!game.Blueprints.paper(canvas,{anglePaper:{angles}},app.world||global.FP.world))canvas.remove();
      }
      el('article','paper-text',d.text,body);
      const copy=app.session?.description?.evidence?.find(e=>d.id==='secret-'+e.chapter);
      if(copy){sub(body,'附件复核');para(body,evidenceText(copy),'quiet');}
      btn(row(body),'收起',back,'action primary','close');
    }
    function inventory(selected=''){
      const s=app.session,body=modal('随身物品','工具袋　/　文件夹',app.play,'','items');
      const items=s.description.inventory;
      if(!items.length)para(body,'暂时没有携带的物品。','quiet');
      for(const item of items){
        const read=()=>documentPage({id:item.id,title:item.label,text:item.text,angles:item.angles},()=>inventory(item.id));
        const b=line(body,item.label,item.document||item.held?read:()=>app.perform(()=>s.select(item.id)),
          item.document?'查看原件':item.held?'正在携带':s.selected===item.id?'已取出':item.text,'','item-'+item.id);
        if(selected===item.id)b.dataset.initial='true';
      }
      if(s.selected)btn(row(body),'收起当前道具',()=>app.perform(()=>s.select(null)));
      if(s.pins.length)btn(row(body),'取下全部测量钉',()=>app.perform(()=>s.pin(true)));
      btn(row(body),'返回现场',app.play,'action primary');
    }
    function guide(){
      const s=app.session;
      const body=modal('场内引路','引路员　/　'+s.scene.title,app.play,'','guide');
      para(body,'方向键与回车选择设备。移动或转向可中止。停稳后按 '+app.key('interact')+
        ' 操作。数字为本图到设备中心的地面直距。','quiet');
      const devices=s.scene.entities.filter(e=>!e.hidden&&!e.ghost&&e.interactive);
      const rank={document:2,door:3,exit:3};
      devices.sort((a,b)=>(rank[a.kind]||1)-(rank[b.kind]||1));
      const aimed=s.target(8)?.entity;
      devices.forEach((e,i)=>{
        const d=s.g.distance(s.player.p,e.p);
        let info=e.info||'';
        if(e.kind==='door'||e.kind==='exit')info=e.active?'可通行':e.id==='lift'?'尚未接通':'门闩未开';
        else if(e.kind==='document'&&e.active)info='已取阅　·　可复读';
        const b=line(body,e.label,()=>app.guide(e.id),d.toFixed(3)+'　'+info,e.code||pad(i+1),'guide-'+e.id);
        if(e.id===(aimed?.baseId||aimed?.id))b.dataset.initial='true';
      });
      btn(row(body),'手动行走',app.play);
    }
    function panel(ev,previous) {
      const pending=ev.id==='desk'&&!!ev.view?.pending;
      const body=modal(ev.title,'现场操作　/　'+(ev.view?.job||app.session.scene.title),
        ()=>{app.session.closePanel();app.play();},pending?'arrival':ev.view?'wide':'','panel');
      if(!pending&&ev.view && game.Blueprints) {
        const canvas=el('canvas','job-drawing','',body);
        if(ev.view.room!=='relay')canvas.setAttribute('aria-label',ev.view.job+'示意图，读数见下方');
        if(!game.Blueprints.draw(canvas,ev.view,app.world||global.FP.world))canvas.remove();
      }
      if(!pending&&ev.view?.instrument?.lines?.length)el('div','readings',ev.view.instrument.lines.join('\n'),body);
      if(ev.view?.chapter===0&&['front','rear'].includes(ev.id)) {
        para(body,'机架上的指针表示档位。工单放大了横向偏移，虚线表示被挡光路的延长线。','quiet opt-note');
      }
      if(ev.text)para(body,ev.text,'lead');
      else if(ev.view)para(body,ev.view.done?(ev.view.extra||ev.view.task):ev.view.task,'quiet');
      const box=row(body,'action-list');
      for(const [i,choice] of ev.choices.entries()){
        const b=btn(box,'',choice.disabled?null:()=>app.perform(()=>app.session.choose(choice.id),choice.id),
          'action'+(choice.id==='confirm'?' danger':''),'choose-'+choice.id);
        // A rebound interaction key can itself be a digit. Require an
        // explicit focus or click for the seal, even after reopening a save.
        if(!pending&&i<9){el('kbd','',i+1,b);numbers.push(b);}
        el('span','',choice.label,b);
        if(choice.id===previous)b.dataset.initial='true';
      }
      const actions=row(body);
      const cancel=btn(actions,pending?'保留方案，返回现场':'离开设备',onBack,'action compact','close');
      if(pending)cancel.dataset.initial='true';
      if(pending&&ev.view.evidence?.length){
        btn(actions,'附件复核',()=>evidence(ev.view.evidence,()=>panel(ev,previous)),'action compact','evidence');
      }
    }
    function download(record,id){
      const a=el('a','');
      const url=URL.createObjectURL(new Blob([record.raw],{type:'application/json'}));
      a.href=url;a.download='FP-'+id+'-'+record.time+'.json';
      doc.body.appendChild(a);a.click();a.remove();
      global.setTimeout(()=>URL.revokeObjectURL(url),1500);
    }
    function portfolio(back,feedback='',failed=false) {
      const body=modal('整册迁移','记录卷　/　换电脑或移动游戏',back,'narrow','portfolio');
      para(body,'把当前的自动与手动存档、首次到访、研究档案、成就和试片装进一份本地文件。','lead');
      para(body,'每槽只带一份可用记录。旧副本、画面设置和键位留在原浏览器。迁入时只填空槽，既有档案整份保留。','quiet');
      const status=para(body,feedback,failed?'warning':'signal');
      status.setAttribute('role','status');
      const buttons=row(body);
      const transfer=app.portfolio();
      btn(buttons,'导出整册',()=>{
        try {
          const result=transfer.exportFile();
          status.className=result.skipped?'warning':'signal';
          status.textContent=result.count?
            '已请求下载 '+result.count+' 份记录。请检查下载目录再离开。':'当前没有可以导出的记录。';
          if(result.skipped)status.textContent+=' 未带走 '+result.skipped+' 份异常记录。';
          if(result.count)download({raw:result.raw,time:Date.now()},'portfolio');
        }catch(error){
          status.className='warning';
          status.textContent='未能导出整册 · '+error.message;
        }
      },'action primary','export-portfolio');
      const file=el('input','','',body);
      file.type='file';file.hidden=true;file.accept='.json,application/json';
      const review=()=>portfolio(back);
      file.addEventListener('change',async()=>{
        const selected=file.files?.[0];
        if(!selected)return;
        try {
          if(selected.size>game.Portfolio.maxSize*3)throw Error('整册文件过大');
          const text=await selected.text();
          if(!body.isConnected)return;
          const plan=transfer.preview(text);
          if(!plan.available){
            portfolio(back,'已核对 '+plan.count+' 份记录。没有可填的空槽，未作更改。');
            return;
          }
          confirm('迁入空槽','文件内共有 '+plan.count+' 份记录。可迁入 '+plan.available+
            ' 份，另有 '+plan.occupied+' 个槽已占用。已有的槽位不会替换。\n\n空间不足时，部分记录可能只在本页有效。请保留原文件。',()=>{
            try {
              const r=plan.apply();
              lib.refreshProfile();
              const msg='已保存 '+r.saved+' 份　·　跳过 '+r.skipped+' 份　·　仅本页 '+r.temporary+' 份　·　失败 '+r.failed+' 份';
              portfolio(back,msg+(r.temporary||r.failed?'。请保留原文件。':'。可回到标题继续调查。'),!!(r.temporary||r.failed));
            }catch(error){portfolio(back,'迁入未完成。请核对槽位并保留原文件。'+error.message,true);}
          },review,'只填空槽',true);
        }catch(error){if(body.isConnected)portfolio(back,'未迁入 · '+error.message,true);}
      });
      btn(buttons,'选择整册文件',()=>file.click(),'action','import-portfolio');
      btn(buttons,'返回存档管理',back,'action','close');
    }
    function saves(back,noticeText='',selected='') {
      const s=app.session;
      const body=modal('存档管理','记录卷　/　保存、调取与导出',back,'wide','saves');
      const redraw=text=>saves(back,text);
      const slotName=slot=>slot.startsWith('auto.') ? '自动 · '+campaigns.find(c=>slot===lib.autoslot(c.id)).title :
        '手动 '+slot.slice(-1)+(slot==='manual1'?' · 快存':'');
      if(noticeText)para(body,noticeText,'signal');
      if(!lib.vault.persistent)para(body,'本地写入受限。仅保留在本次页面的记录请先导出。','warning');
      else if(global.location.protocol==='file:')para(body,'直接打开文件时，保存位置由浏览器决定。移动游戏、换浏览器或清理数据前，请先导出。','quiet');
      for(const slot of lib.slots) {
        const revision=lib.vault.revision(slot);
        const {current:r,previous:prev,damaged,reason}=lib.read(slot);
        const title=slotName(slot);
        const desc=r ? date(r.time)+'　·　'+duration(r.payload.elapsed)+(r.persistent?'':'　·　本页临时') :
          damaged ? '无法恢复　·　'+reason : '空白记录';
        const rec=lineLabel(body,title+(r?'　'+lib.label(r):''),desc);
        const ops=row(rec,'hbox');
        const op=(label,fn,id)=>{
          const b=btn(ops,label,fn,'action compact',id+'-'+slot);
          b.setAttribute('aria-label',label+' · '+title);
          return b;
        };
        const load=(which,label)=>()=>{
          if(s)confirm('读取「'+lib.label(which)+'」','现场将切换到 '+date(which.time)+' 的'+label+'。',()=>app.load(which),()=>redraw(),'读取');
          else app.load(which);
        };
        if(r)op('读取',load(r,title),'load');
        if(s&&slot.startsWith('manual')){
          op('写入',()=>{
            const write=()=> {
              const result=lib.save(s,slot,r?.raw??null);
              redraw(result.conflict?'此槽刚被另一窗口更新，未覆盖。':result.persistent?'已保存到'+title:'已存为临时记录，请导出。');
            };
            if(r||damaged)confirm('写入'+title,'现有记录将被新进度替换。',write,()=>redraw(),'写入',true);
            else write();
          },'write');
        }
        if(r)op('导出',()=>download(r,slot),'export');
        if(prev)op('上一份',load(prev,title+'上一份记录'),'previous');
        if(r||damaged)op('删除',()=>confirm('删除'+title,'该槽和上一份副本都会删除。其他槽和研究档案保留。自动槽会在下次保存时重建。',
          ()=>redraw(lib.remove(slot,revision)?'已删除'+title:'此槽已变化或浏览器拒绝删除。请复核记录。'),()=>redraw(),'删除',true),'delete');
        if(damaged&&r)el('small','warning','一份记录异常，已显示可用副本。',rec);
      }
      const ops=row(body);
      const file=el('input','','',body);file.type='file';file.accept='.json,application/json';file.hidden=true;
      file.addEventListener('change',async()=>{
        const selected=file.files?.[0];
        if(!selected)return;
        try {
          if(selected.size>game.Storage.maxSize*3)throw new Error('文件过大');
          const record=lib.importFile(await selected.text());
          if(!body.isConnected)return;
          confirm('导入现场记录',lib.label(record)+'\n'+date(record.time)+'　·　'+duration(record.payload.elapsed)+
            '\n将从这份文件开始，并更新对应项目的自动存档。手动记录保留。',()=>app.load(record),()=>redraw(),'载入');
        }catch(error){if(body.isConnected)redraw('文件未载入 · '+error.message);}
      });
      btn(ops,'从文件导入',()=>file.click(),'action','import');
      if(!s&&app.portfolio) {
        const open=btn(ops,'整册迁移',()=>portfolio(()=>saves(back,'','portfolio')),'action','portfolio');
        if(selected==='portfolio')open.dataset.initial='true';
      }
      if(s)btn(ops,'导出当前进度',()=>download({raw:game.Storage.encode(s.snapshot(),'save',1,Date.now()),time:Date.now()},'field'),'action','export-now');
      btn(ops,'返回',back);
    }
    function options(back,page='visual'){
      const body=modal('设置','仪器参数　/　即改即存',back,'','settings');
      const tabs=row(body,'tabs');
      for(const [key,label] of [['visual','图形'],['controls','控制'],['access','无障碍'],['audio','声音']]){
        const b=btn(tabs,label,()=>options(back,key),'action compact','settings-'+key);
        b.setAttribute('aria-pressed',String(key===page));
        if(key===page)b.dataset.initial='true';
      }
      const changed=(key,val)=>{settings[key]=val;app.changed(key);};
      function range(key,label,lo,hi,step,format) {
        const cell=el('label','control',label,body);
        const value=row(cell,'control-value');
        const input=el('input','','',value);
        input.type='range';input.min=lo;input.max=hi;input.step=step;input.value=settings[key];input.dataset.setting=key;
        const out=el('span','range-output',format(settings[key]),value);
        out.setAttribute('aria-hidden','true');
        input.setAttribute('aria-label',label);
        input.setAttribute('aria-valuetext',out.textContent);
        input.addEventListener('input',()=>{
          changed(key,input.valueAsNumber);out.textContent=format(settings[key]);
          input.setAttribute('aria-valuetext',out.textContent);
        });
      }
      function toggle(key,label) {
        const cell=el('label','control',label,body);
        const input=el('input','','',cell);input.type='checkbox';input.dataset.setting=key;input.checked=settings[key];
        input.addEventListener('change',()=>changed(key,input.checked));
      }
      function select(key,label,choices) {
        const cell=el('label','control',label,body);
        const sel=el('select','','',cell);sel.dataset.setting=key;
        for(const [value,text] of choices) {const o=el('option','',text,sel);o.value=value;}
        sel.value=settings[key];sel.addEventListener('change',()=>changed(key,sel.value));
      }
      const percent=v=>Math.round(100*v)+'%';
      if(page==='visual') {
        select('backend','渲染器',[['auto','自动选择'],['webgl','优先 WebGL2'],['canvas','软件视图']]);
        select('quality','图形质量',[['low','低'],['medium','中'],['high','高']]);
        range('fov','垂直视野',48,94,1,v=>v+'°');
        range('brightness','亮度',.65,1.65,.05,percent);
        toggle('showFPS','显示帧率和绘图尺寸');
        para(body,'进入现场后应用渲染设置。若硬件不支持 WebGL2，会自动启用软件视图。','quiet control-description');
        if(app.view)para(body,'当前使用 '+app.view.source+(app.view.reason?'　·　'+app.view.reason:''),'quiet');
      } else if(page==='controls') {
        range('sensitivity','鼠标灵敏度',.25,3,.05,v=>v.toFixed(2)+'×');
        toggle('invertY','反转垂直视角');
        toggle('toggleSprint','按一下切换奔跑');
        toggle('dragLook','按住鼠标左键拖动视角，不锁定指针');
        sub(body,'重新分配按键');
        para(body,'点选后按下新键，重复的键会交换。Esc 取消。方向键、Tab 和 Esc 保留。','quiet');
        for(const {id,label} of game.Profile.entries) {
          const item=row(body,'control');el('span','',label,item);
          const b=btn(item,app.key(id),()=>{
            cancelCapture();focus(b);captureNode=b;
            b.textContent='按下新键…';
            capture=code=>{
              if(code!=='Escape') {
                try {changed('bindings',game.Profile.remap(settings.bindings,id,code));}
                catch(error){app.toast(error.message);}
              }
              capture=captureNode=null;
              for(const button of body.querySelectorAll('[data-binding]'))button.textContent=app.key(button.dataset.binding);
            };
          },'action compact','bind-'+id);b.dataset.binding=id;
          b.addEventListener('blur',()=>{if(captureNode===b)cancelCapture();});
          const description=item.firstElementChild;
          description.id='binding-label-'+id;
          b.id='binding-value-'+id;
          b.setAttribute('aria-labelledby',description.id+' '+b.id);
        }
        btn(row(body),'还原按键',()=>{changed('bindings',{...game.Profile.defaults});options(back,page);});
      } else if(page==='access') {
        range('fontScale','界面字号',.9,1.4,.05,percent);
        toggle('reducedMotion','减少动态效果');
        toggle('highContrast','高对比文字与标记');
        toggle('highlight','对准可操作设备时高亮整机');
        toggle('captions','显示环境音字幕');
        toggle('guidance','显示现场按键提示和操作距离');
        toggle('aimAssist','接近目标时辅助对准');
        para(body,'无需鼠标也可以调查。方向键转向，'+app.key('aim')+' 切换可见目标，'+app.key('guide')+' 选择要走近的设备。','quiet control-description');
      } else {
        toggle('mute','静音');
        toggle('environment','通风与场地环境音');
        range('volume','环境与机械音量',0,1,.02,percent);
        para(body,'关闭场地环境音可保留操作反馈与测杆回放。字幕在无障碍页设置。','quiet control-description');
        btn(row(body),'试听继电器',()=>app.audio.play('switch'));
        if(!app.audio.available)para(body,'这个浏览器无法建立音频环境。','warning');
      }
      btn(row(body),'完成',back,'action primary','done');
    }
    function laboratory(back=()=>menu('lab'),selected='free'){
      if(!app.labUnlocked)return back();
      if(!app.bench)return app.instrument(true,back);
      const body=modal('几何实验室','地线站　/　复测许可',back,'','lab-menu');
      const free=line(body,'自由作图',()=>app.instrument(true,()=>laboratory(back)),
        '在三种模型中作图，研究极限平行、圆周与闭路平行移动。','01','lab-free');
      if(selected==='free')free.dataset.initial='true';
      sub(body,'留存试片');
      for(const item of app.bench.list()){
        const b=line(body,item.title,()=>bench(item.id,()=>laboratory(back,item.id)),
          (item.passed?'已验收　':'')+(item.temporary?'本页临时　':'')+item.goal,item.id,'bench-'+item.id);
        if(selected===item.id)b.dataset.initial='true';
      }
      para(body,'每台装置独立保存。试片允许更换局部曲率或翻面方式，现场调查不受影响。','quiet control-description');
    }
    function bench(id,back){
      const device=app.bench.open(id),initial=device.view();
      const body=modal(initial.title,'试片工房　/　'+id,back,'bench','bench');
      const figure=row(body,'bench-figure');
      const canvas=el('canvas','bench-plate','',figure);
      const legend={
        L01:'左图为地面投影，中表显示短臂抬角。右侧量跨度，橙色虚线表示旧影。右下的跨度差放大四倍。',
        L06:'甲路实线，乙路虚线。三表把起针统一朝上，试跑后才显示归针。下方曲线展开针向变化，满幅为正负一整圈。',
        L08:'铜色空心标为参考位置，青色实线为试拉位置。斜纹标出容差，右箭头代表超出刻度。',
        L09:'左图为保角圆盘，角规的竖线表示直角。折线记录最近桥长。退回上一步只退回脚位。',
        L11:'曲线下的面积计灰量。三盘共用铜色均分线，末盘斜纹表示窗外尾量。',
        L14:'铜色短虚线沿旧样出口的切线，铜标是旧样针位。',
        L16:'菱形实线记反面印，空心圆虚线记正面印。对中图放大 40 倍，箭头代表越界。'
      };
      canvas.setAttribute('aria-label',initial.title+'工程图。'+legend[id]);
      const readings=el('div','readings','',figure);
      const info=el('div','bench-info','',figure);
      info.setAttribute('role','status');
      const warning=para(figure,'','warning');
      const controls=row(body,'bench-controls');
      para(controls,initial.goal,'lead');
      const axes=row(controls,'bench-axis'+(initial.verbs.some(v=>v.verb.endsWith('+10'))?'':' pairs'));
      const tools=row(controls,'bench-tools');
      const opMap=new Map();
      function button(where,label,key,style='action'){
        const b=btn(where,label,()=>act(key),style,'plate-'+key);
        opMap.set(key,b);
        return b;
      }
      const axisNames=new Set();
      for(const {label,verb} of initial.verbs){
        const axis=/^([a-z]+)[+-]\d+$/.exec(verb)?.[1];
        if(axis){
          if(!axisNames.has(axis))el('span','bench-axis-name',label.split(' ')[0],axes);
          axisNames.add(axis);
          const b=button(axes,label.slice(label.lastIndexOf(' ')+1),verb);
          b.setAttribute('aria-label',label);
        } else {
          const b=button(tools,label,verb,verb==='check'?'action primary':'action');
          if(verb==='check')b.dataset.initial='true';
        }
      }
      const assists=row(controls,'bench-tools secondary');
      if(!opMap.has('undo'))button(assists,'上一步','undo','action compact');
      button(assists,'提示','hint','action compact');
      button(assists,'取验收件','recall','action compact');
      para(controls,legend[id],'quiet control-description');
      const details=el('section','bench-details','',body);
      const hint=para(details,'','quiet');
      const explanation=para(details,'','signal');
      function draw(message){
        const v=device.view();
        canvas.hidden=!game.Plates?.draw(canvas,v,{highContrast:settings.highContrast});
        readings.textContent=v.lines.join('\n');
        canvas.setAttribute('aria-description',readings.textContent);
        info.textContent=(v.done?'已验收　':'')+(message?.text||v.observe);
        info.classList.toggle('miss',message?.ok===false);
        warning.hidden=!v.warning;warning.textContent=v.warning;
        if(v.id==='L09')for(const [name,b] of opMap){
          if(!['undo','hint','check','reset','recall'].includes(name))b.disabled=v.full;
        }
        opMap.get('undo').disabled=!v.undo;
        opMap.get('recall').hidden=!v.passed;
        opMap.get('hint').textContent=v.hints.length?'提示　'+v.hints.length+'/3':'提示';
        const reverse=v.verbs.find(b=>b.verb==='reverse');
        if(reverse)opMap.get('reverse').textContent=reverse.label;
        hint.hidden=!v.hints.length;hint.textContent=v.hints.at(-1)||'';
        explanation.hidden=!v.explain;
        explanation.textContent=v.explain?'复核　'+v.explain:'';
        details.hidden=hint.hidden&&explanation.hidden;
      }
      function act(key){
        const response=device.use(key);
        app.audio.play(response.code==='clear'?'success':response.ok?'turn':'fail');
        draw(response);
        if(opMap.get(key)?.disabled)focus(opMap.get('check'));
        if(response.code==='clear')explanation.scrollIntoView({block:'nearest'});
      }
      draw();
    }
    function ending(e){
      const back=()=>ending(e);
      const body=modal(e.title,'交接回执　/　'+app.session.campaign.title,app.home,'','ending');
      el('article','paper-text',e.text,body);
      if(app.labUnlocked)para(body,'几何实验室已开放。','signal');
      const actions=row(body);
      btn(actions,'制作名单',()=>credits(back),'action primary','credits');
      if(app.session.history.length||app.session.campaign.beforeEnding)btn(actions,'回到落印前',app.reopen,'action','reopen');
      if(app.labUnlocked)btn(actions,'进入实验室',()=>app.instrument(true,back),'action','laboratory');
      if(app.labUnlocked&&app.bench)btn(actions,'试片工房',()=>laboratory(back),'action','workshop');
      btn(actions,'返回标题',app.home,'action','home');
    }
    function credits(back) {
      const body=modal('制作名单','THE FIFTH POSTULATE　/　第一卷',back,'','credits');
      para(body,'第五条公设','lead');
      for(const [a,b] of [['数学与几何引擎','A　·　FP.geometry'],['实时渲染与视觉技术','B　·　FP.renderer'],
        ['场地设计、谜题与叙事','C　·　FP.world　《复线》'],['游戏架构与交互、世界观察仪、集成','D　·　FP.game　《地线外站》']]){
        lineLabel(body,a,b);
      }
      if(app.labUnlocked)para(body,'地面曲率 −1　·　高度独立　·　H² × ℝ','quiet control-description');
      const ops=row(body);
      btn(ops,'返回',back,'action primary');
      if(app.session?.ending)btn(ops,'返回标题',app.home);
    }
    function keyDown(e){
      if(capture) {
        e.preventDefault();
        if(!e.repeat)capture(e.code);
        return;
      }
      if(e.code==='Escape'&&onBack){
        e.preventDefault();if(!e.repeat)onBack();return;
      }
      const isMenu=app.mode==='title';
      const container=isMenu?nav:overlay;
      if(!isMenu&&current==='panel'&&!e.repeat&&/^Digit[1-9]$/.test(e.code)){
        const b=numbers[Number(e.code.slice(-1))-1];
        if(b){e.preventDefault();b.click();}
        return;
      }
      const nodes=Array.from(container.querySelectorAll('button:enabled:not([hidden]),input:enabled:not([hidden]),select:enabled'));
      if(!nodes.length)return;
      const focused=doc.activeElement;
      if(!isMenu&&['PageUp','PageDown','Home','End'].includes(e.code)&&
          !['INPUT','SELECT'].includes(focused?.tagName)) {
        const pane=overlay.querySelector('.surface-body');
        if(pane) {
          e.preventDefault();
          if(e.code==='Home'||e.code==='End')pane.scrollTop=e.code==='Home'?0:pane.scrollHeight;
          else pane.scrollBy(0,pane.clientHeight*.82*(e.code==='PageUp'?-1:1));
        }
        return;
      }
      if((e.code==='ArrowUp'||e.code==='ArrowDown')&&(!focused||!['INPUT','SELECT'].includes(focused.tagName))) {
        e.preventDefault();
        const index=nodes.indexOf(focused);
        focus(index<0?nodes[0]:nodes[(index+(e.code==='ArrowUp'?nodes.length-1:1))%nodes.length]);
      } else if(e.code==='Tab'&&!isMenu) {
        const first=nodes[0],last=nodes[nodes.length-1];
        if((e.shiftKey&&focused===first)||(!e.shiftKey&&focused===last)||!container.contains(focused)) {
          e.preventDefault();(e.shiftKey?last:first).focus();
        }
      } else if(isMenu&&['Enter','Space'].includes(e.code)&&!e.repeat) {
        const b=nodes.includes(focused)?focused:nav.querySelector('.selected');
        if(b){e.preventDefault();b.click();}
      } else if(e.repeat&&['Enter','Space'].includes(e.code))e.preventDefault();
    }
    return {menu,modal,notice,confirm,guide,documentPage,inventory,archives,pause,panel,saves,options,arrive,
      reset,help,intro,ending,keyDown,clear,cancelCapture,back:()=>onBack?.()};
  }
  game.Screens=Object.freeze({create});
})(globalThis);
