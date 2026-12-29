// 本地阅览器。所有检索、翻页、量距和筛选均在本页完成。
(()=>{
  'use strict';
  const $=id=>document.getElementById(id),main=$('main'),modal=$('finder');
  const db=JSON.parse($('archive-data').textContent);
  const byRoom=Object.fromEntries(db.plans.map(r=>[r.id,r]));
  const byBook=Object.fromEntries(db.books.map(b=>[b.key,b]));
  const format=n=>String(n).padStart(2,'0');
  const num=n=>n.toFixed(4);
  const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const tags=['序章','第一章','第二章','第三章','第四章','第五章','第六章','终章'];
  const grades=['全部','可玩','主线','夹层','支线','样片','候选'];
  const counts=grade=>db.puzzles.filter(q=>valid(q,grade)).length;
  const valid=(q,g)=>g==='全部'||(g==='可玩'?q.kind!=='候选':g===q.kind);
  const slug=(key,id)=>'#book/'+key+(id?'/'+id:'');
  const asLink=(url,label,cls='')=>'<a class="'+cls+'" href="'+url+'">'+esc(label)+'</a>';
  const link=(key,id,label,cls)=>asLink(slug(key,id),label??byBook[key].short,cls);
  const print='<button class="soft" data-act="print">打印此页</button>';
  const label=(a,b)=>'<div class="overline"><span>'+esc(a)+'</span><i></i><span>'+esc(b)+'</span></div>';
  const chapterId=k=>k==='relay'?'L15':k==='spur'?'M7':(k[0]==='a'?'S':'M')+k[1];
  const saveLink=r=>'examples/checkpoints/'+(r.id==='relay'?'relay':'r'+r.ch)+'.json';
  let opts={model:'p',fit:true,names:true,route:true,start:0,end:0},room=null;
  let current='',book='',filter='全部',topic=0,word='',rows=null;
  function setTitle(s) {document.title=s+' · 第五条公设制作图册';}
  function plan(id) {
    const r=Object.hasOwn(byRoom,id)?byRoom[id]:byRoom.r4;
    if(r!==room) {
      opts.start=r.id==='r7'?r.objects.findIndex(o=>o.id==='plus')+1:0;
      const targets={r0:'target',r1:'v2',r2:'pin3',r3:'brake',r4:'b1',r5:'ring2',r6:'joint',r7:'minus',relay:'A1',spur:'foil'};
      opts.end=Math.max(0,r.objects.findIndex(o=>o.id===(targets[r.id]??'record')));
    }
    room=r;
    const ch=db.levels[r.ch],key=chapterId(r.id);
    const intro=r.annex?'从底联柜走入另一种镶嵌。在五格相接的墙角，试试两路轮子是否同向。':db.chapters[r.ch];
    const study=r.annex?link('RELAY','','传印间手册'):link('SOLUTIONS',key,key+' 解法');
    setTitle(r.title);
    main.className='plan-page';
    main.innerHTML='<aside class="rail stations">'+label('实装底图','18')+
      '<div class="station-steps">'+db.levels.map(l=>'<a class="'+(l.id===r.ch?'here':'')+'" href="#plan/'+l.entry+'"><small>'+format(l.id)+'</small><span>'+esc(l.title)+'</span></a>').join('')+
      '</div><div class="tail"><strong>回水岭地线实验站</strong><span>驻站平面记录 · 复核本</span><p>游戏世界与关卡<br>FP.world　'+db.version+'</p></div></aside>'+
      '<section class="station">'+
      '<div class="headroom"><div>'+label(tags[r.ch]+'　/　'+ch.title,'H² × ℝ')+'<h1>'+esc(r.title)+'</h1></div>'+
      '<div class="study">'+link('CHAPTERS','ch'+r.ch,'本章设计')+study+'</div></div>'+
      '<div class="roomtabs">'+ch.rooms.map(rid=>asLink('#plan/'+rid,byRoom[rid].title,rid===r.id?'here':'')).join('')+'</div>'+
      '<div class="survey-board"><div class="chart"><div class="chart-top">'+
      '<div class="mode"><button data-act="p">庞加莱</button><button data-act="k">Klein</button></div>'+
      '<div class="switches"><button data-act="fit">全圆</button><button data-act="names">标号</button><button data-act="route">测线</button></div></div>'+
      '<div id="plot"></div><div class="legend"><span><i class="wall-key"></i>实体墙</span><span><i class="door-key"></i>渡门</span><span><i class="pin-key"></i>测线</span><span><i class="road-key"></i>引路</span></div></div>'+
      '<div class="registry">'+label('站位索引',format(r.objects.length))+'<div id="places">'+r.objects.map((o,i)=>
        '<button data-point="'+i+'"><b>'+format(i+1)+'</b><span>'+esc(o.name)+'</span><i></i></button>').join('')+'</div><div id="reading"></div></div></div>'+
      '<div class="note-row"><section><h2>走查要点</h2><p>'+esc(intro)+'</p></section>'+
      '<section><h2>图纸约定</h2><p id="projection"></p></section></div>'+
      '<details class="sheet"><summary>底图数据与门表</summary><div class="fields"><span>'+r.cells.length+' 格</span><span>'+r.walls.length+' 段墙</span><span>'+r.portals.filter(e=>e.kind==='aisle').length+' 个共边门洞</span><span>层高 '+r.ceiling+'</span></div>'+
      '<div class="table"><table><thead><tr><th>编号</th><th>类型</th><th>去向</th><th>条件</th></tr></thead><tbody>'+r.portals.map(p=>'<tr><td>'+esc(p.id)+'</td><td>'+({transfer:'渡门',identification:'等距识别',aisle:'共边'})[p.kind]+'</td><td>'+
        (p.to?asLink('#plan/'+p.to,byRoom[p.to].title):esc(p.other))+'</td><td>'+(({none:'可回访',clear:'主工单通过',secret:'附试验通过'})[p.gate]??'连续行走')+
        '</td></tr>').join('')+'</tbody></table></div></details>'+
      '<footer><span>本地制作资料　·　含机制与剧情剧透</span><span><a href="'+saveLink(r)+'" download>入口存档 ↓</a>'+print+'</span></footer></section>';
    paint(true);
  }
  function paint(reveal=false) {
    const r=room,{a,b,leg,road}=atlasMap.measure(r,opts.start,opts.end);
    $('plot').innerHTML=atlasMap.draw(r,opts);
    const chosen=Array.from($('places').children);
    chosen.forEach((el,i)=>{
      el.setAttribute('aria-pressed',String(opts.end===i));
      el.lastElementChild.textContent=opts.start===i+1?'起':opts.end===i?'止':'';
    });
    for(const e of main.querySelectorAll('.chart-top button')) {
      const a=e.dataset.act;
      e.setAttribute('aria-pressed',String(a==='p'||a==='k'?a===opts.model:a==='fit'?!opts.fit:opts[a]));
    }
    const description=!opts.route?'测线已收起。两种长度仍可比较。':leg.d<1e-8?'请选择另一个编号，测量两点之间的距离。':
      leg.tie?'有两条等长测线。本页画当前图内的一支。':
      leg.k?'测线越过配对缝。引路留在本图内。':
      leg.cut?'虚线穿墙。引路实际穿过共边门洞。':
      leg.walk-leg.d>1e-5?'引路经过格心，可能比最短测线长。':'测线和引路重合。';
    const destination=b.to?asLink('#plan/'+b.to,'查看门后 ↗','go'):'';
    $('reading').innerHTML='<div class="leg"><small>'+esc(a.name??'出生点')+'　→</small><strong>'+esc(b.name)+'</strong></div>'+
      '<div class="meter-pair"><span><small>纸上直距</small>'+num(leg.d)+'</span><span><small>引路全程</small>'+num(leg.walk)+'</span></div>'+
      '<p aria-live="polite">'+esc(description)+'</p>'+
      '<div class="coordinate">P　('+num(b.p.x)+', '+num(b.p.y)+')</div>'+
      '<div class="callouts"><button data-act="anchor">设为起点</button><button data-act="spawn">回出生点</button>'+destination+'</div>';
    // 门和普通物件下方的按钮数不同，读数排好后再量索引栏的可见高度。
    const q=chosen[opts.end],box=$('places');
    if(reveal||q.offsetTop<box.scrollTop||q.offsetTop+q.offsetHeight>box.clientHeight+box.scrollTop)
      box.scrollTop=q.offsetTop-(box.clientHeight-q.offsetHeight)*.5;
    $('projection').textContent=(opts.model==='p'?'庞加莱图保局部角度。测地线是直径或与理想边界正交的弧。':'Klein 图把测地线画成弦。图上夹角不能直接当作现场角度。')+
      (opts.fit?'当前放大到房间边界。':'外轮廓虚线是理想边界。')+' 选择编号量距。标号避让时以引线末端为准。P 坐标始终用庞加莱图。';
  }
  function puzzles() {
    setTitle('谜题索引');main.className='catalog-page';
    main.innerHTML='<section class="directory">'+label('试验目录　/　'+db.puzzles.length+' 项设计',counts('可玩')+' 项可操作')+
      '<h1>谜题索引</h1><p>十六张工单、十八个候选工间。支线和九台试片保留原实验编号。打开条目会看到解法。</p>'+
      '<div class="filters"><div id="grades">'+grades.map(g=>'<button data-grade="'+g+'">'+g+' <small>'+counts(g)+'</small></button>').join('')+'</div>'+
      '<select id="topic" aria-label="按数学主题筛选"><option value="0">全部几何主题</option>'+db.themes.map((t,i)=>'<option value="'+(i+1)+'">'+format(i+1)+'　'+t+'</option>').join('')+'</select>'+
      '<input type="search" id="term" placeholder="名称或关键词" aria-label="检索题目"></div>'+
      '<div id="found" aria-live="polite"></div><div id="puzzle-list"></div></section>';
    $('topic').value=String(topic);$('term').value=word;
    $('topic').onchange=()=>{topic=+$('topic').value;filterIndex();};
    $('term').oninput=()=>{word=$('term').value;filterIndex();};
    filterIndex();
  }
  function filterIndex() {
    const term=word.trim().toLowerCase();
    const visible=db.puzzles.filter(p=>valid(p,filter)&&(!topic||p.tags.includes(topic))&&
      [p.id,p.name,p.line,...p.tags.map(n=>db.themes[n-1])].join(' ').toLowerCase().includes(term));
    const list=$('puzzle-list');
    for(const b of $('grades').children)b.setAttribute('aria-pressed',String(filter===b.dataset.grade));
    $('found').textContent=visible.length+' 项符合条件';
    list.innerHTML=visible.map(q=>{
      const extra=q.station?asLink('#plan/'+q.station,'现场图 ↗'):
        q.kind==='样片'?link(q.manual,q.id,'操作 ↗'):'';
      return '<section><b>'+q.id+'</b><div><h2>'+link(q.doc,q.id,q.name)+'<span class="'+(q.kind==='候选'?'muted':'')+'">'+q.kind+'</span></h2>'+
        '<p>'+esc(q.line)+'</p><small>'+q.tags.map(t=>db.themes[t-1]).join('　·　')+'</small></div><div class="links">'+extra+link(q.doc,q.id,'解法 →')+'</div></section>';
    }).join('')||'<p>没有这样的条目。试试删去关键词或更换筛选。</p>';
  }
  const pairings=[
    [9,14,'交牌的人','按姓名逐行核对。哪些人有领牌签名？哪一行能单凭交牌推出秦苹曾经退场？'],
    [7,11,'空值房','屋里的话机和墙上的铜管分别到哪里去了？两张票据中间空了几天？'],
    [10,11,'听见的回声','陈述里可以确定声音出自何处吗？清单能告诉我们屋里有没有人接听过吗？'],
    [8,13,'表格的边界','设备表用的同号规则，究竟在哪两道门之间有效？'],
    [4,5,'两只针','把两支针装进同一只箱子，会留下什么疑问？调换针架排除了什么？'],
    [3,9,'手套与孔','不看字，能否摸出手里的牌属于哪个班？有几张牌，退回了几张？'],
    [1,15,'两次落笔','石工的结算联和旧表背面的试笔，都有同一个人的名字。哪件事能从签名确定？'],
    [0,14,'委托与异议','把哪条推断交给下一位复测员时，需要连着附签一起交？']
  ];
  function papers(left,right) {
    const safe=(s,n)=>/^\d+$/.test(s)&&db.papers[+s]?+s:n;
    const a=safe(left,9),b=safe(right,14);
    const path=(x,y)=>'#papers/'+x+'/'+y;
    const pair=pairings.find(([x,y])=>x===a&&y===b||x===b&&y===a);
    const card=(idx,i)=>{
      const q=db.papers[idx],r=byRoom[q.room];
      const options=db.papers.map((p,j)=>'<option value="'+j+'"'+(j===idx?' selected':'')+'>'+format(j+1)+'　'+esc(p.title)+'</option>').join('');
      return '<section class="case-file"><label>'+(i?'右侧':'左侧')+'<select id="paper-'+i+'">'+options+'</select></label>'+
        '<div class="sheet-copy '+q.kind+'"><div class="punch"></div><div class="folio-tag"><span>回水岭地线实验站</span><span>复线　/　'+format(idx+1)+'</span></div>'+
        '<h2>'+esc(q.title)+'</h2><p>'+esc(q.text)+'</p><div class="stub">'+
        '<span>'+tags[q.ch]+'　·　'+esc(r.title)+'</span><span>'+(q.kind==='artifact'?'现场文书':'夹层原件')+'</span></div></div>'+
        '<div class="paper-links">'+asLink('#plan/'+q.room,'查看存放处 ↗')+link('CHAPTERS','ch'+q.ch,'本章工单 ↗')+'</div></section>';
    };
    setTitle('原件夹');main.className='paper-page';
    main.innerHTML='<div class="directory">'+label('销站交接卷　/　原件夹','16 件')+
      '<div class="headroom"><h1>把两张纸摆在一起</h1><div class="study">'+link('STORY','','事故卷')+print+'</div></div>'+
      '<p>左右各选一件，或沿一条线索翻阅。正文与现场逐字相同，页号与版式仅供制作对照。含剧情剧透。</p>'+
      '<nav class="threads" aria-label="并读线索">'+pairings.map(([x,y,name])=>asLink(path(x,y),name,x===pair?.[0]?'here':'')).join('')+'</nav>'+
      '<div class="evidence-desk">'+card(a,0)+card(b,1)+'</div>'+
      '<div class="prompt"><b>复核时再问</b><span>'+esc(pair?.[3]??(a===b?'同一件纸再抄一份，会多出一个独立的证人吗？':'两张纸分别是谁在什么情况下留下的？有没有一处仍然需要另找记录？'))+'</span>'+
      asLink(path(b,a),'对调左右 ⇄')+'</div><footer><span>单独打印本组，可把问题留给主持人。</span>'+link('PLAYTEST','','试走主持册 →')+'</footer></div>';
    for(const i of [0,1])$('paper-'+i).onchange=()=>{location.hash=path(+$('paper-0').value,+$('paper-1').value);};
  }
  function read(key,anchor='') {
    const meta=Object.hasOwn(byBook,key)?byBook[key]:byBook.GDD;key=meta.key;
    setTitle(meta.short);
    if(current!=='book'||book!==key) {
      book=key;
      main.className='reader';
      const chapters=db.topics.map((t,i)=>'<div class="shelf">'+label(t,format(i+1))+
        db.books.filter(m=>m.group===i).map(m=>link(m.key,'',m.short,m.key===key?'here':'')).join('')+'</div>').join('');
      const index=meta.index.filter(h=>h.h>1);
      main.innerHTML='<aside class="rail books">'+chapters+'</aside><div class="leaf">'+
        '<div class="read-head"><span>'+db.topics[meta.group]+'　/　'+esc(meta.short)+'</span><span><a target="_blank" rel="noopener" href="'+meta.file+'">原稿 ↗</a>'+print+'</span></div>'+
        '<article></article><footer>'+link(key,'','回到卷首 ↑')+link('QA','','核验记录 →')+'</footer></div>'+
        '<aside class="toc">'+label('本卷目录',format(index.length))+index.map(h=>link(key,h.id,h.name,'depth-'+h.h)).join('')+'</aside>';
      main.querySelector('article').append($('page-'+key).content.cloneNode(true));
      const bar=main.querySelector('.books'),here=bar.querySelector('.here');
      if(here) {
        bar.scrollTop=Math.max(0,here.offsetTop-bar.clientHeight*.46);
        bar.scrollLeft=Math.max(0,here.offsetLeft-bar.clientWidth*.35);
      }
    }
    const target=anchor?$(key+'-'+anchor):null;
    for(const a of main.querySelectorAll('.toc a')) a.classList.toggle('here',a.getAttribute('href')===slug(key,anchor));
    if(target) target.scrollIntoView({block:'start'});else window.scrollTo(0,0);
  }
  function buildSearch() {
    const result=[];
    for(const [i,q] of db.papers.entries())result.push({title:'原件夹　/　'+q.title,url:'#papers/'+i+'/'+(i^1),text:q.text});
    for(const r of db.plans)result.push({title:'现场图　/　'+r.title,url:'#plan/'+r.id,
      text:[db.levels[r.ch].title,r.title,...r.objects.map(o=>o.name)].join('　')});
    for(const item of db.books) {
      let h;
      for(const el of $('page-'+item.key).content.children) {
        if(/^H[1-5]$/.test(el.tagName)) {
          const target=el.id.slice(item.key.length+1);
          h={title:item.short+'　/　'+el.textContent,url:slug(item.key,target),text:''};result.push(h);
        } else if(h) h.text+=el.textContent.replace(/\s+/g,' ')+'　';
      }
    }
    return result;
  }
  function search() {
    const input=$('query').value.trim().toLowerCase();
    if(!input) {
      $('matches').textContent='从这些地方开始';
      $('results').innerHTML=['第五行','角亏','传印间','盒扣','净过缝','空表','取件'].map(s=>'<button data-query="'+s+'">'+s+'</button>').join('');
      return;
    }
    rows??=buildSearch();
    const hits=rows.filter(r=>(r.title+' '+r.text).toLowerCase().includes(input));
    $('matches').textContent=hits.length+' 个房间或章节包含这段字'+(hits.length>50?'，展示前 50 项':'');
    $('results').innerHTML=hits.slice(0,50).map(h=>{
      const where=h.text.toLowerCase().indexOf(input),at=Math.max(0,where-26);
      const sample=(at?'…':'')+h.text.slice(at,at+93)+(at+93<h.text.length?'…':'');
      return '<a href="'+h.url+'"><b>'+esc(h.title)+'</b><span>'+esc(sample)+'</span></a>';
    }).join('');
  }
  function find() {
    modal.showModal();$('query').focus();$('query').select();search();
  }
  function route() {
    const [tab,k,section]=(location.hash||'#plan/r4').slice(1).split('/');
    const group=tab==='book'&&(byBook[k]?.group===3||k==='QA'||k==='PLAYTEST')?'reviews':tab;
    for(const nav of document.querySelectorAll('header nav a')) nav.classList.toggle('here',nav.dataset.view===group);
    if(tab==='book') read(k,section);
    else {
      window.scrollTo(0,0);
      if(tab==='puzzles')puzzles();else if(tab==='papers')papers(k,section);else {
        plan(k);
        const rail=main.querySelector('.stations'),item=rail.querySelector('.here');
        if(item&&rail.scrollWidth>rail.clientWidth)
          rail.scrollLeft=item.offsetLeft-(rail.clientWidth-item.offsetWidth)*.5;
      }
    }
    current=tab;
  }
  function switchTo(point,fromPin) {
    opts.end=point;paint(fromPin);
  }
  $('search').onclick=find;$('query').oninput=search;
  document.addEventListener('click',e=>{
    const el=e.target.closest('a,button,[data-point]');if(!el)return;
    if(el.matches('a')) {
      if(el.matches('.skip')) {e.preventDefault();main.focus();window.scrollTo(0,0);return;}
      if(modal.open)modal.close();
      if(el.getAttribute('href')===location.hash){e.preventDefault();route();}
      return;
    }
    const v=el.dataset;
    if(v.query){$('query').value=v.query;search();$('query').focus();}
    if(v.grade){filter=v.grade;filterIndex();}
    if(v.point!==undefined){switchTo(+v.point,el.classList.contains('pin'));return;}
    if(!v.act)return;
    if(v.act==='print'){window.print();return;}
    if(['k','p'].includes(v.act))opts.model=v.act;
    else if(v.act==='anchor')opts.start=opts.end+1;
    else if(v.act==='spawn')opts.start=0;
    else opts[v.act]=!opts[v.act];
    paint();
  });
  document.addEventListener('keydown',e=>{
    if(e.target.tagName==='INPUT'||e.target.tagName==='SELECT')return;
    if(!modal.open&&!e.metaKey&&!e.ctrlKey&&e.key==='/'){e.preventDefault();find();}
    if(['Enter',' '].includes(e.key)&&e.target.matches('g[data-point]')) {
      e.preventDefault();const index=+e.target.dataset.point;switchTo(index,true);
      $('survey').querySelector('[data-point="'+index+'"]')?.focus();
    }
  });
  window.addEventListener('hashchange',route);
  route();
})();
