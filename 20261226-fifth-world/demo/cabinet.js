// 复测用样片。所有按钮只改手里这张试片，不代替场内动作。
// 旧拓本与延长镜需要先在实地拼过角。其余为独立对照装置，关闭不写战役存档。
(function(root) {
  'use strict';
  const w=root.FP.world,m=w.survey,c=w.config,demo=w.demo;
  const {disk,line,rect}=demo.materials;
  const {PI,sin,cos,abs,min,max,sqrt,tanh}=Math;
  const paper='#ede5c6',gold='#f1b469',teal='#91dfc4',blue='#acc6f0',weak='#94aea5',ink='#122224',muted='#4b6b66';
  const fmt=(x,n=3)=>(abs(x)<.5*10**(-n)?0:x).toFixed(n);
  function angle(g,o,a,b,r,color) {
    g.beginPath();g.moveTo(o.x,o.y);
    g.arc(o.x,o.y,r,-max(a,b),-min(a,b));
    g.closePath();g.fillStyle=color+'45';g.fill();g.strokeStyle=color;g.lineWidth=1.7;g.stroke();
  }
  function tickRing(d,at) {
    const {g,S,cx,cy}=d;
    disk(g,cx,cy,S*.398,'#0f2020',muted,1.4);
    for(let i=0;i<24;i++) {
      const a=i*PI/12;d.stroke(at(m.polar(a,i%6?.972:.944)),at(m.polar(a)),muted,i%6?1:2);
    }
  }
  function paperDiagram(d,run) {
    const {g,S,cx,cy,poly,arc,round,text,stroke,map,fs}=d;
    const R=S*.398,at=map(R),o=at(m.zero),p=at(run.p),foot=at(run.foot);
    const f=m.poincare(m.point(.5,0)),u=at(f),a=run.angle>PI?run.angle-2*PI:run.angle;
    tickRing(d,at);
    // K 图 x=1/2 的整条弦在共形图上是圆心 (2,0)、半径 √3 的一段圆弧。
    g.beginPath();g.arc(cx+2*R,cy,sqrt(3)*R,5*PI/6,7*PI/6);
    g.strokeStyle=gold;g.lineWidth=2.65;g.stroke();
    for(const i of [4,20]) text(at(m.polar(i*PI/12,1.10)),c.glyphs[i],gold);
    text({x:u.x+28,y:u.y+(a>0?29:-29)},'旧轨',gold,fs-1);
    stroke(o,u,paper,1.55);
    poly([o,at(m.polar(a))],teal,1.3,null,true);
    if(run.meet==='ideal') {
      angle(g,o,0,a,S*.042,teal);
      angle(g,u,a>0?PI/2:PI,a>0?PI:PI*1.5,S*.042,gold);
    }
    stroke(o,p,teal,2.8);
    if(run.cutAt!==null) {
      const k=at(m.radial(a,run.cutAt));disk(g,k.x,k.y,6,null,paper,1.4);
    }
    if(abs(run.gap)>1e-10) poly(arc(run.p,run.foot,at),blue,2,null,true);
    round(o,4.3,paper);round(foot,4,gold);round(p,4.5,teal);
    text({x:o.x-21,y:o.y+17},'总站',paper,fs-1);
    text({x:cx-R*.71,y:cy-R*.84},'共形图',weak,fs-1);
    text({x:cx+R*.76,y:cy+R*.88},'窗沿',weak,fs-1);
  }
  function radiusDiagram(d,actual,n) {
    const {g,S,cx,cy,poly,arc,round,text,stroke,map,fs}=d;
    const R=S*.398,at=map(R),o=at(m.zero),half=actual.angle/2;
    const r=tanh(actual.radius/2),upper=m.polar(half,r),lower=m.polar(-half,r);
    tickRing(d,at);
    for(let i=1;i<=6;i++) {
      const rho=tanh(c.chainR*i/2),x=cx-rho*R;
      disk(g,cx,cy,rho*R,null,n===i?paper:muted,n===i?1.5:1);
      if(i<=3) text({x,y:cy+15},String(i),i===n?gold:weak,fs-2);
    }
    angle(g,o,-half,half,r*R,teal);
    g.beginPath();g.arc(cx,cy,R*r,-half,half);g.strokeStyle=gold;g.lineWidth=3.1;g.stroke();
    poly(arc(upper,lower,at,60),blue,2.5);
    for(const pt of [upper,lower]) {stroke(o,at(pt),teal,1.7);round(at(pt),3.8,teal);}
    round(o,4,paper);
    text({x:o.x-5,y:o.y-15},'井',paper,fs);
    text({x:cx-R*.8,y:cy-R*.84},n<=3?'实地底图':'纸上接长',weak,fs-1);
    text({x:cx-R*.55,y:cy+R*1.09},'直连',blue);
    text({x:cx+R*.5,y:cy+R*1.09},'贴圈',gold);
  }

  // 试片接口只读 plot。目标值和当前值完全由工作台逻辑计算。
  function pullDiagram(d,p) {
    const {S,cx,cy,poly,stroke,round,text,fs,txt}=d;
    const at=d.map(S*.398);
    tickRing(d,at);
    for(const a of [0,PI/2]) stroke(at(m.polar(a)),at(m.polar(a+PI)),muted,1.2);
    text(at(m.point(1.1,0)),'东',weak);text(at(m.point(0,1.1)),'北',weak);
    poly(p.trace.map(at),weak,1.6,null,true);
    const pin=(obj,color,ghost)=>{
      const h=at(obj.hole),t=at(obj.tip);
      poly(obj.shaft.map(at),color,ghost?1.8:2.5,null,ghost);
      if(ghost) disk(d.g,h.x,h.y,7.5,ink,color,1.8);
      else round(h,4.3,color);
      const arr=obj.shaft.map(at),z=arr[max(0,arr.length-2)];
      const a=Math.atan2(t.y-z.y,t.x-z.x);
      for(const k of [-1,1]) stroke(t,{x:t.x-9*cos(a+.48*k),y:t.y-9*sin(a+.48*k)},color,2.1);
      disk(d.g,t.x,t.y,ghost?5:3,ghost?null:color,color,1.2);
    };
    pin(p.mode==='reverse'?p.target:p.origin,muted,true);
    if(p.via) {round(at(p.via.hole),3.2,weak);poly(p.via.shaft.map(at),muted,1.1,null,true);}
    pin(p.ref,gold,true);pin(p.actual,teal,false);
    txt('旧样目标',14,S*.054,gold,fs-1,'left');
    txt('活动板',14,d.H-16,teal,fs-1,'left');
    txt(p.mode==='reverse'?'回卷':'正送',d.W-13,d.H-16,weak,fs-1,'right');
  }
  function stripDiagram(d,p) {
    const {W,H,g,txt,poly,stroke,fs}=d;
    const L=W*.09,U=W*.83,dy=H*.71/p.maxH,cy=H*.45;
    const x=t=>L+(U-L)*t/p.total;
    const pos=(v,side=1)=>({x:x(v.x),y:cy-side*v.y*dy*.5});
    const band=side=>p.actual.profile.map(v=>pos(v,side));
    const boundary=x(p.boundary);
    rect(g,L,cy-H*.33,boundary-L,H*.66,p.curvedFirst?'#294741':'#223238');
    rect(g,boundary,cy-H*.33,U-boundary,H*.66,p.curvedFirst?'#223238':'#294741');
    line(g,L,cy,U,cy,muted,1);
    line(g,boundary,cy-H*.33,boundary,cy+H*.33,weak,1.5);
    const edge=(v,side)=>({x:U,y:cy-side*v.h*dy*.5});
    for(const side of [-1,1]) {
      poly(band(side),teal,2.2);
      for(const [v,color] of [[p.target,gold],[p.actual,teal]]) {
        const q=edge(v,side);
        const half=dy*.5*side*v.slope;
        stroke({x:x(p.total-.22),y:q.y+.22*half},{x:x(p.total+.22),y:q.y-.22*half},color,2.1);
        disk(g,q.x,q.y,color===gold?6:3,color===gold?null:color,color,2);
      }
    }
    for(const [shift,v,color] of [[0,p.actual,teal],[12,p.target,gold]]) {
      const a=edge(v,1),b=edge(v,-1);
      line(g,a.x+shift,a.y,b.x+shift,b.y,color,1.4);
    }
    txt('入口',L,.074*H,weak,fs-1);txt('出口',U,.074*H,weak,fs-1);
    txt(p.curvedFirst?'展开段　→　平段':'平段　→　展开段',W*.49,H*.827,paper,fs);
    txt('旧样出口',L,H-16,gold,fs-1,'left');txt('本次试装',W*.92,H-16,teal,fs-1,'right');
  }
  function reelDiagram(d,p) {
    const {W,H,g,txt,poly,fs}=d;
    const mid=H*.53,L=W*.13,R=W*.93;
    const x=u=>L+(R-L)*(.5+.5*u/p.range),y=s=>mid-H*.43*s/p.maxDistance,scan=s=>L+(R-L)*s/p.maxDistance;
    for(const side of [-p.range,0,p.range]) line(g,x(side),H*.09,x(side),mid,muted,1);
    for(const [property,color] of [['odd',teal],['even',gold]]) {
      poly(p.streams.map(q=>({x:x(q.u),y:y(q[property])})),color,2.1,null,property==='even');
      disk(g,x(p.u),y(p[property]),4.3,color,ink,1.5);
    }
    line(g,L,mid,R,mid,weak,1.2);line(g,x(p.u),H*.09,x(p.u),mid+9,paper,1.4);
    txt('横轨',12,mid,weak,fs-1,'left');txt('中线',x(0),mid+17,weak,fs-1);
    txt('路程',12,H*.09,weak,fs-1,'left');
    const y0=H*.83;
    rect(g,L,y0-21,R-L,42,'#253b38');
    for(const n of p.ticks) line(g,scan(n),y0-21,scan(n),y0-15,weak,1);
    for(const [name,sign,color] of [['odd',1,teal],['even',-1,gold]]) {
      const a=scan(p[name]);
      line(g,a+sign*9,y0-13,a-sign*9,y0+13,color,2.6);
    }
    txt('卷片',12,y0,paper,fs-1,'left');
    txt('奇圈 ／',L,H-14,teal,fs-1,'left');txt('偶圈 ＼',R,H-14,gold,fs-1,'right');
  }
  
  function createCabinet(ui) {
    const {open,modal,body,row,button,footer,dismiss,para}=ui;
    const kits=Object.create(null);
    let chart,plot,observer;
    function redraw() {
      if(!modal.open||!chart?.isConnected||!plot) return;
      const d=demo.diagrams.prep(chart);
      if(d) plot(d);
    }
    function setup(title,legend) {
      open(title,true);modal.classList.add('cabinet');
      const parts=row(body,'div',null,'cab-layout');
      const left=row(parts,'div',null,'cab-paper');
      chart=row(left,'canvas',null,'cab-canvas');chart.setAttribute('aria-label',legend);
      const read=row(left,'div',null,'cab-read');
      read.setAttribute('aria-live','polite');
      const side=row(parts,'div',null,'cab-knobs');
      const status=row(side,'div',null,'cab-reply');
      status.setAttribute('role','status');
      observer?.disconnect();
      if(typeof ResizeObserver!=='undefined') {observer=new ResizeObserver(redraw);observer.observe(chart);}
      const group=heading=>{
        const group=row(side,'div',null,'cab-row');
        if(heading) row(group,'span',heading);
        side.append(status);
        return group;
      };
      const draw=(lines,method)=>{
        read.replaceChildren();lines.forEach(line=>row(read,'p',line));
        plot=method;redraw();
      };
      return {side,read,group,status,draw};
    }
    function select(group,values,names,initial,onchange) {
      const items=values.map((v,i)=>button(group,names[i],()=>{set(v);onchange(v);}));
      function set(v) {items.forEach((b,j)=>b.setAttribute('aria-pressed',String(values[j]===v)));}
      set(initial);return set;
    }
    function extend(sheet,back) {
      const ui=setup('第五行 · 延长镜','旧轨、总站、分流射线和当前垂距');
      const angles=sheet.angles;
      const first=c.glyphs.indexOf(angles[0].glyph),second=c.glyphs.indexOf(angles[1].glyph);
      let j=first,s=.5;
      const directions=ui.group('换一支轨');
      select(directions,[first,second,6,2],[angles[0].glyph+'端',angles[1].glyph+'端','护轨','短水管'],j,v=>{j=v;update();});
      const lengths=ui.group('沿这一侧延长');
      const reached=select(lengths,[0,.5,1,2,4,8],['起点','半节','1 节','2 节','4 节','8 节'],s,v=>{s=v;update();});
      const cross=button(lengths,'停在交点',()=>{s=w.instruments.extendRail(j,0).cutAt;reached(null);update();});
      row(ui.side,'p','金线是旧轨。青色虚线是延长方向，浅蓝虚线量到旧轨的垂距。跨出场地的部分只在镜中推演。','quiet');
      ui.side.append(ui.status);
      function update() {
        const q=w.instruments.extendRail(j,s);
        cross.hidden=q.cutAt===null;
        const sign=abs(q.gap)<1e-10?'正好相交':q.gap>0?'尚在这一侧':'已穿过旧轨';
        const lines=['延出 '+fmt(s)+'　/　垂距 '+fmt(abs(q.gap),6),'落点　'+sign];
        if(q.meet==='ideal') lines.push('同侧拼角　60° + 90°　缺 30°');
        ui.status.textContent=q.meet==='ideal'?'镜盘里的两条轨越来越近。在这张底图里，它们共用窗沿的一点。窗沿上不能放钉。':
          q.meet==='apart'?'护轨在总站就已离旧轨最近。再往前放，间隙只会加宽。':'这根管在有限的一段里穿过旧轨。可以把尺停在相交处。';
        ui.draw(lines,d=>paperDiagram(d,q));
      }
      footer('看旧拓本',()=>back(),undefined);
      footer('收起',dismiss,'primary');
      update();
    }
    function radius(back) {
      const ui=setup('井心 · 两杆分路','两条等长半径的端点，贴圈弧和最短连线');
      let n=1,angle=PI/3,k=0;
      const params=ui.group('同走几杆');
      select(params,[1,2,3,4,5,6],['一','二','三','四','五','六'],n,v=>{n=v;update();});
      const spread=ui.group('拨开两杆');
      select(spread,[PI/12,PI/6,PI/3,PI/2,PI*2/3],['15°','30°','60°','90°','120°'],angle,v=>{angle=v;update();});
      const films=ui.group('只更换比较底片');
      select(films,[0,-.25,-4],['平地','曲率 −¼','曲率 −4'],k,v=>{k=v;update();});
      row(ui.side,'p','前三圈铺在地上，后三圈在纸上接长。继续伸杆，试一次贴圈拉链，再拉两端之间的直线。底片只作预报，脚下的地面照旧。','quiet');
      ui.side.append(ui.status);
      function update() {
        const r=n*c.chainR,v=w.instruments.spread(r,angle),q=w.instruments.spread(r,angle,k);
        ui.draw([(n<=3?'实地':'接长')+'　杆程 '+fmt(r)+'　/　曲率 −1','直连 '+fmt(v.chord)+'　贴圈 '+fmt(v.arc),
          '整圈 '+fmt(v.circumference)+'　圈内面积 '+fmt(v.area)],d=>radiusDiagram(d,v,n));
        ui.status.textContent='底片预报\n直连 '+fmt(q.chord)+'　贴圈 '+fmt(q.arc)+'\n整圈 '+fmt(q.circumference)+'　圈内面积 '+fmt(q.area);
      }
      if(back) footer('返回',back);
      footer('收起',dismiss,'primary');
      update();
    }
    function kit(id) {
      const run=kits[id]??=(w.workshop.create(id));
      const v=run.view(),ui=setup('样片 '+id.slice(1)+' · '+v.title,v.goal);
      const chart=({L08:pullDiagram,L14:stripDiagram,L16:reelDiagram,...demo.extraCharts})[id];
      row(ui.side,'p',v.goal,'cab-goal');
      const groups=new Map(),controls=[];
      const keyLabel={x:'东西牵引',y:'南北牵引',w:'展开段长度',u:'打孔头横移',lift:'铰臂转齿',roll:'卷钩 · 绕柱',push:'推钩 · 横轨',rail:'调底轨',
        a:({L06:'甲扣',L09:'左脚',L11:'前片'})[id],b:({L06:'乙扣',L09:'右脚',L11:'后片'})[id],sync:'两脚同推',options:''};
      function change(verb) {
        const r=run.use(verb);
        ui.status.textContent=r.text;ui.status.dataset.kind=r.ok?'ok':'warn';
        refresh();
      }
      for(const {verb,label} of v.verbs) {
        const key=verb.match(/^([a-z]+)[+-]\d+$/)?.[1]??'options';
        if(!groups.has(key)) groups.set(key,ui.group(keyLabel[key]));
        const b=button(groups.get(key),key==='options'?label:verb.slice(key.length).replace('-','−'),()=>change(verb),verb==='check'?'primary':'');
        b.title=label;
        b.setAttribute('aria-label',label);
        controls.push({b,verb});
      }
      const explain=row(ui.side,'details',null);
      row(explain,'summary','看使用说明');row(explain,'p',v.observe,'quiet');
      const hints=row(ui.side,'details',null);
      row(hints,'summary','需要一条线索');
      let n=0;
      const more=button(hints,'翻第一张',()=>{
        const t=row(hints,'p',v.hints[n++],'quiet');hints.insertBefore(t,more);
        more.textContent=n===1?'翻第二张':'查看一条解法';more.hidden=n>=3;
      });
      ui.side.append(ui.status);
      function refresh() {
        const next=run.view();
        for(const {b,verb} of controls) {
          const slot=next.verbs.find(a=>a.verb===verb);
          b.disabled=!slot;
          if(slot&&['swap','reverse'].includes(verb)) b.textContent=slot.label;
          if(slot) b.setAttribute('aria-label',slot.label);
        }
        ui.draw(next.lines,d=>chart(d,next.plot));
      }
      ui.status.textContent=v.observe;
      footer('回样片柜',()=>shelf());
      footer('收起',dismiss,'primary');
      refresh();
    }
    function shelf() {
      open('样片柜');
      para('舒宜　「先把今晚的预报封上。明天走完，拿尺来开。」','quiet');
      const choices=row(body,'div',null,'cab-choices');
      const add=(title,text,fn)=>{
        const entry=button(choices,'',fn);
        row(entry,'strong',title);
        row(entry,'span',text);
      };
      add('量周廊　两杆分路','同时伸长两根杆。贴圈拉的链，会比横着拉的长多少？',()=>radius(shelf));
      const sub={
        L01:'臂长没动，直角还在。把短臂抬起来，看斜撑为什么松了。',
        L06:'一整圈都没留下偏角。把它切开，让两枚游针都掉头。',
        L08:'孔已经对准了，可箭尖还歪着。试着回拉这块板。',
        L09:'隔着维修沟，两个脚座都不肯落锁。轮流松手试一试。',
        L11:'检修窗外还有灰落下来。让三只秤盘分得一样多。',
        L14:'量带只剩下出口的两道刻线，试着把它拼回来。',
        L16:'让两种斜印在同一刻返回，在卷片上打出一个叉。',
        L17:'两张索长表读数一样，篮子为什么还向一边歪？',
        L18:'退回去的缩印图上，三只角规都没有画错。试着铆一次。'
      };
      if(w.workshop) for(const lab of [...w.workshop.list].sort((a,b)=>a.id.localeCompare(b.id))) {
        add('样片 '+lab.id.slice(1)+'　'+lab.title,sub[lab.id],()=>kit(lab.id));
      }
      para('单独演算的试验台。可随时重做，不计入工单。样片位置只保留到关闭网页。','quiet');
      footer('收起',dismiss,'primary');
    }
    modal.addEventListener('close',()=>{if(!modal.open) observer?.disconnect();});
    return {shelf,extend,radius,redraw};
  }
  demo.createCabinet=createCabinet;
})(globalThis);
