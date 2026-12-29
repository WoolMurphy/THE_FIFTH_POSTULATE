// 两种正盘图。矢量弧线从未投影的测地端点生成，读数来自构建时的关卡会话。
const atlasMap=(()=>{
  'use strict';
  const {sqrt,tanh,hypot,PI,abs,cos,sin,max}=Math;
  const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
  const n=x=>Number(x.toFixed(4));
  const norm=q=>q.x*q.x+q.y*q.y;
  const kle=q=>({x:2*q.x/(1+norm(q)),y:2*q.y/(1+norm(q))});
  function curve(a,b) {
    const det=a.x*b.y-a.y*b.x;
    if(abs(det)<1e-11) return null;
    const A=(1+norm(a))*.5,B=(1+norm(b))*.5;
    const x=(A*b.y-a.y*B)/det,y=(a.x*B-A*b.x)/det;
    const r=sqrt(max(0,x*x+y*y-1));
    // 翻转图纸 y 轴，圆心处的负定向对应 SVG 的顺向小弧。
    const sweep=(a.x-x)*(b.y-y)-(b.x-x)*(a.y-y)<0?1:0;
    return {x,y,r,sweep};
  }
  function circlePoint(c,d,t) {
    const r=tanh(d/2),x=r*cos(t),y=r*sin(t);
    const u=1+c.x*x+c.y*y,v=c.x*y-c.y*x,h=u*u+v*v;
    return {x:((x+c.x)*u+(y+c.y)*v)/h,y:((y+c.y)*u-(x+c.x)*v)/h};
  }
  function measure(r,start,end) {
    const a=start===0?r.spawn:r.objects[start-1],b=r.objects[end],leg=r.routes[start][end];
    const road=[a.p,...leg.steps.map(i=>r.cells[i].center),b.p];
    return {a,b,leg,road,segments:leg.split??[[a.p,b.p]]};
  }
  // 标号属于纸面。相邻工位会在 Klein 图上挤到一起，避让时留引线和原点。
  // 保留出生点占位，即使临时改了起点，同一组标号也不随点击跳动。
  function labels(sites,spawn) {
    const distance=([x,y],[u,v])=>hypot(x-u,y-v);
    const placed=[];
    return sites.map((site,i)=>{
      const [x,y]=site;
      const others=sites.filter((_,k)=>i!==k);
      const valid=p=>distance(p,spawn)>38&&others.every(q=>distance(p,q)>36)&&placed.every(q=>distance(p,q)>41);
      let best=site,score=-Infinity;
      if(!valid(site)) {
        for(const rad of [38,52,68,82]) {
          for(let j=0;j<24;j++) {
            const t=j*PI/12,p=[n(x+rad*cos(t)),n(y+rad*sin(t))];
            if(p[0]<28||p[0]>672||p[1]<28||p[1]>574||!valid(p))continue;
            const room=Math.min(90,distance(p,spawn),...others.map(q=>distance(p,q)),...placed.map(q=>distance(p,q)));
            // 优先朝外，避免遮住格心和向内的测线。
            const grade=room+.24*distance(p,[350,301]);
            if(grade>score){best=p;score=grade;}
          }
          if(score>-Infinity)break;
        }
      }
      placed.push(best);return best;
    });
  }
  function draw(r,options) {
    const {model,fit,names,start,end,route}=options;
    const project=model==='k'?kle:q=>q;
    const edge=max(...r.cells.flatMap(c=>c.outline.map(p=>sqrt(norm(project(p))))));
    const scale=fit?267/edge:263;
    const x=350,y=301;
    const at=q=>{const p=project(q);return [n(x+p.x*scale),n(y-p.y*scale)];};
    const pair=p=>at(p).join(' ');
    const geo=(a,b)=>{
      const bow=model==='p'?curve(a,b):null;
      if(!bow||bow.r>1e6)return 'L'+pair(b);
      return 'A'+n(bow.r*scale)+' '+n(bow.r*scale)+' 0 0 '+bow.sweep+' '+pair(b);
    };
    function path(pts,closed=false) {
      let str='M'+pair(pts[0]);
      for(let i=1;i<pts.length;i++) str+=geo(pts[i-1],pts[i]);
      return str+(closed?geo(pts.at(-1),pts[0])+'Z':'');
    }
    const out=[],add=s=>out.push(s);
    const line=(a,b,cls)=>add('<path class="'+cls+'" d="'+path([a,b])+'"/>');
    add('<svg id="survey" viewBox="0 0 700 602" role="group" aria-label="可交互的'+esc(r.title)+'平面图" xmlns="http://www.w3.org/2000/svg">');
    add('<g class="ticks">');
    for(let i=0;i<72;i++) {
      const a=i*PI/36,l=i%3?282:i%9?279:274;
      add('<path d="M'+n(350+cos(a)*l)+' '+n(301+sin(a)*l)+' L'+n(350+cos(a)*287)+' '+n(301+sin(a)*287)+'"/>');
    }
    add('</g><g class="stencil">');
    for(let i=1;i<8;i++) {
      const rad=tanh(i*(model==='k'?.5:.25))*scale;
      if(rad<275) add('<circle cx="350" cy="301" r="'+n(rad)+'"/>');
    }
    add('<path d="M350 12V590 M60 301H640"/><circle cx="350" cy="301" r="287"/></g>');
    if(!fit)add('<circle class="rim" cx="350" cy="301" r="263"/>');
    add('<path class="fine" d="M21 14H49M21 14V42M679 14H651M679 14V42M21 588H49M21 588V560M679 588H651M679 588V560"/>');
    add('<g class="north"><text x="51" y="47">N</text><path d="M51 58L45 82L51 78L57 82Z"/><path d="M51 78V98"/></g>');
    const {a,b,leg,road,segments}=measure(r,start,end);
    for(const tile of r.cells) {
      const state=tile.id===b.cell?' pick':tile.id===a.cell?' first':'';
      add('<path d="'+path(tile.outline,true)+'" class="slab'+state+'"/>');
    }
    for(const mark of r.marks) {
      if(mark.type==='circle') {
        const shape=Array.from({length:128},(_,i)=>pair(circlePoint(mark.center,mark.radius,i*PI/64)));
        add('<path class="guide" d="M'+shape.join('L')+'Z"/>');
      } else line(mark.a,mark.b,'guide');
    }
    for(const e of r.walls) line(e.a,e.b,'concrete');
    for(const e of r.portals) line(e.a,e.b,'threshold '+e.kind);
    if(route&&leg.d>1e-8) {
      add('<path class="walk-base" d="'+path(road)+'"/><path class="walk" d="'+path(road)+'"/>');
      for(const [p,q] of segments)line(p,q,'thread'+(leg.cut?' through':''));
    }
    const sites=r.objects.map(o=>at(o.p)),marks=labels(sites,at(r.spawn.p));
    if(names)for(const [i,[x,y]] of sites.entries()) {
      const [u,v]=marks[i];
      if(u===x&&v===y)continue;
      add('<g class="lead"><path d="M'+x+' '+y+' L'+u+' '+v+'"/><circle cx="'+x+'" cy="'+y+'" r="3.75"/></g>');
    }
    if(start===0) {
      const [u,v]=at(a.p);
      const ha=at({x:a.p.x+1e-5*cos(a.yaw),y:a.p.y+1e-5*sin(a.yaw)});
      const angle=Math.atan2(ha[1]-v,ha[0]-u)*180/PI;
      add('<g class="spawn" transform="translate('+u+' '+v+') rotate('+n(angle)+')"><circle r="8"/><path d="M11 0L25 -6V6Z"/></g>');
    }
    for(const [i,o] of r.objects.entries()) {
      const [u,v]=names?marks[i]:sites[i];
      const state=(i===end?' active':'')+(start===i+1?' anchor':'');
      const tile=o.kind==='door'?'portal':o.kind==='artifact'||o.kind==='secret'?'paper':'machine';
      add('<g role="button" tabindex="0" class="pin '+tile+state+'" transform="translate('+u+' '+v+')" data-point="'+i+'" aria-label="在图上选择 '+esc(o.name)+'" aria-pressed="'+(i===end)+'">');
      add('<title>'+esc(o.name)+'</title>'+ (names?
        '<circle class="pin-halo" r="20"/><circle class="pin-border" r="15.6"/><text y="1">'+String(i+1).padStart(2,'0')+'</text>':
        '<circle class="pin-halo" r="9"/><circle class="pin-border" r="'+(state?'5':'3')+'"/>')+'</g>');
    }
    add('<text class="map-id" x="35" y="565">'+esc(r.id.toUpperCase())+'　·　'+(model==='k'?'K':'P')+'</text>');
    add('</svg>');
    return out.join('');
  }
  return Object.freeze({draw,measure,curve,circlePoint,kle,labels});
})();
