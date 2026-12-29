// 现场测绘。所有房间按各自的局部庞加莱图给出，只有环缝使用连续等距识别。
// 渡门是显式场景切换，不声称八张底图可无缝拼成同一块 H²。
(function(root) {
  'use strict';
  const w=root.FP.world, m=w.survey, {chapters}=w.story;
  const {PI,sqrt,tan,sinh,log,abs,cos}=Math;
  const {point,zero,sub,local,place,along,bearing,advance,polar,radial,regular,regularTiling,klein,poincare,
    distance,reflect,fermi,mod,mix,tau}=m;
  const rooms={};
  const pentagon=regularTiling(5,4);
  const vertices=regular(5,pentagon.radius,-PI*.7);
  // 木作工印没有序号。即使从远处先看见末角，也不会直接读出这间屋的边数。
  const corners=['墨','尺','锯','刨','钉'];
  const names=['雨','渠','闸','井','砂'];
  const glyphs=[...'泉顶井针塔石霜林帆鸟山日灯桥线杆镜岸舟圆月板影夜'];
  const pegNames=[...'瓦石砂木灰'];
  const spoolNames=[...'麻桐灰铜瓷铁纸胶'];
  const chainR=log(2), link=3*PI/8;
  // 机械规格按实际展开长度结算。冲孔条只是等长节距的无数字表示。
  const chainLengths=[1,2,3,4,5,6,7,7].map(count=>link*count);
  const rings=[1,2,3].map(i=>({radius:i*chainR,length:tau*sinh(i*chainR)}));
  const pointOnBench=(s,t=0)=>place(point(0,.08),fermi(s,t));
  const bench={s:[-.75,-.21,.24,.73],pitch:.028,shift:point(0,.08),aperture:.009};
  const lampP=bench.s.map(s=>pointOnBench(s));
  const pins=[zero,polar(0,sqrt(tan(PI/24))),polar(PI/2,sqrt(tan(PI/24))),
    polar(PI,sqrt(tan(PI/12))),polar(3*PI/2,sqrt(tan(PI/12)))];
  const pinNames=['中座','小环 · 东','小环 · 北','大环 · 西','大环 · 南'];
  // 旧轨是 Klein 图上 x=1/2 的弦。端字为理想点的离散索引。
  const track={rim:[4,20],a:poincare(point(.5,-.5)),b:poincare(point(.5,.5)),baseline:.5,probe:.93,
    cup:poincare(point(.5,.5*tan(PI/6)))};
  // 用 Klein 图的极线关系放样。配准后两张图都只交换圆盘点。
  const railY=.54, fixtureX=.4;
  const drain=point(fixtureX+(-.5-railY)*(-fixtureX*railY/(1-railY*railY)),-.5);
  const rawHinges=[-.44,-.1,.16,fixtureX,.62].map(x=>point(x,railY));
  const drawing={a:poincare(point(-.64,railY)),b:poincare(point(.70,railY)),q:poincare(drain),
    hinges:rawHinges.map(poincare),studs:rawHinges.map(k=>poincare(mix(k,drain,.53)))};
  const rimR=1.0;
  const config={
    curvature:-1,up:'z',eye:.21,bodyRadius:.032,reach:.235,wallHeight:.56,
    pentagon,vertices,corners,gauges:[.84,1,1.16].map(k=>k*pentagon.side),
    bench,lampP,pins,pinNames,track,glyphs,names,chainR,link,chainLengths,rings,spoolNames,
    beaconStops:[[.812,.848,15/17,.915,.948],[.901,.917,.928,31/33,.959]],
    drawing,pegNames,period:2*rimR,halfPeriod:rimR,stripHalfSide:1.0,
    seals:['圆','方','三角'],collar:[point(.42,.15),point(-.31,.28),point(-.1,-.51)]
  };

  function cell(id,outline,center=zero) {
    return {id,outline,center,neighbors:[]};
  }
  function make(id,ch,title,cells,kind='main') {
    const room=rooms[id]={id,ch,title,kind,cells,walls:[],portals:[],objects:[],marks:[],
      spawn:{p:zero,yaw:PI/2},ceiling:config.wallHeight};
    return room;
  }
  function item(r,id,name,p,kind='device',cellId=r.cells[0].id,extra={}) {
    const o={id,name,p,kind,cell:cellId,reach:config.reach,...extra};
    r.objects.push(o);
    return o;
  }
  function line(r,a,b,style='inlay',extra={}) {
    r.marks.push({type:'geodesic',a,b,style,...extra});
  }
  function circle(r,center,radius,style='inlay') {
    r.marks.push({type:'circle',center,radius,style});
  }
  function wall(r,c,i,a,b,extra={}) {
    const o={id:'wall-'+r.walls.length,cell:c.id,side:i,a,b,material:'concrete',height:r.ceiling,...extra};
    r.walls.push(o);
    return o;
  }
  function closeRoom(r) {
    for(const c of r.cells) c.outline.forEach((p,i)=>wall(r,c,i,p,c.outline[(i+1)%c.outline.length]));
  }
  function edgePose(c,i,u=.5,inset=.128) {
    const p=along(c.outline[i],c.outline[(i+1)%c.outline.length],u);
    return {p:advance(p,bearing(p,c.center),inset),foot:p};
  }
  function port(r,id,name,c,i,to,gate='none',u=.5,returnId) {
    const {p,foot}=edgePose(c,i,u);
    const targetWall=r.walls.find(e=>e.cell===c.id&&e.side===i);
    if(!targetWall) throw new Error('渡门必须挂在实体边界上');
    const obj=item(r,id,name,p,'door',c.id,{gate,to});
    const h=.11/distance(targetWall.a,targetWall.b);
    const portal={id,kind:'transfer',cell:c.id,side:i,wall:targetWall.id,foot,
      a:along(targetWall.a,targetWall.b,u-h),b:along(targetWall.a,targetWall.b,u+h),to,gate};
    if(returnId) portal.returnId=returnId;
    r.portals.push(portal);
    return obj;
  }
  function note(r,c,i,u=.5) {
    item(r,'note',chapters[r.ch].artifact.title,edgePose(c,i,u).p,'artifact',c.id);
  }
  function fromSouth(r,c,inset=.27) {
    const p=edgePose(c,0,.5,inset).p;
    r.spawn={p,yaw:bearing(p,c.center)};
  }
  function hall(ch,n,radius,polygon) {
    const c=cell('floor',polygon??regular(n,radius,-PI/2-PI/n));
    const r=make('r'+ch,ch,chapters[ch].place,[c]);
    closeRoom(r);
    if(ch) port(r,'back','回程 · '+chapters[ch-1].place,c,0,'r'+(ch-1),'none',.5,'next');
    else item(r,'slab','门额 · 四行石刻',edgePose(c,0).p,'inscription');
    port(r,'next','去往 · '+chapters[ch+1].place,c,Math.floor(n/2),'r'+(ch+1),'clear');
    port(r,'hatch','暗门 · 夹层',c,ch===0?8:Math.floor(n*.75),'a'+ch,'secret');
    note(r,c,Math.floor(n*.25));
    fromSouth(r,c);
    return r;
  }

  {
    const r=hall(0,10,1.13);
    ['lamp','front','rear','target'].forEach((id,i)=>item(r,id,['灯座','前孔架','后孔架','接收靶'][i],lampP[i]));
    line(r,lampP[0],lampP[3],'scale');
    for(const i of [1,2]) line(r,pointOnBench(bench.s[i],-.15),pointOnBench(bench.s[i],.15));
    item(r,'knot','双绳扣',radial(PI/2,.48),'aux');
  }
  {
    const r=hall(1,5,0,vertices);
    fromSouth(r,r.cells[0],.18);
    r.spawn.yaw+=.38;
    item(r,'gauge','伸缩撑杆',zero);
    vertices.forEach((p,i)=>{
      item(r,'v'+i,'接角 · '+corners[i],advance(p,bearing(p,zero),.135),'pin');
      line(r,p,vertices[(i+1)%5],'scale');
    });
  }
  {
    const r=hall(2,12,1.82);
    pins.forEach((p,i)=>item(r,'pin'+i,pinNames[i],p,i?'pin':'device'));
    for(const [a,b,c] of [[0,1,2],[0,3,4]]) {
      line(r,pins[a],pins[b],'wire'); line(r,pins[b],pins[c],'wire'); line(r,pins[c],pins[a],'wire');
    }
    circle(r,zero,.155,'scale');
  }
  {
    const r=hall(3,14,1.91);
    const xs=['分流甲','分流乙','中护轨'];
    [-.58,.58,0].forEach((y,i)=>item(r,'lever'+i,xs[i],fermi(-.47,y)));
    item(r,'brake','旧轨验收闸',poincare(point(.5,0)));
    item(r,'cup','搪瓷接水杯',track.cup,'aux');
    line(r,poincare(point(.5,-.78)),poincare(point(.5,.78)),'scale');
    circle(r,zero,.13,'scale');
  }

  // {5,4} 的一片。反射共享边，实顶点处四格合一周。墙只按几何配对，
  // 不以「七」字、架号、路径字符串或固定邻接矩阵模拟同一性。
  function archive() {
    const ref=(i,p)=>reflect(vertices[i],vertices[(i+1)%5],p);
    const hub=cell('hub',vertices);
    const near=vertices.map((_,i)=>cell('n'+i,vertices.map(p=>ref(i,p)).reverse(),ref(i,zero)));
    const outer=vertices.map((_,i)=>{
      const copy=p=>ref(i,ref((i+1)%5,p));
      return cell('b'+i,vertices.map(copy),copy(zero));
    });
    const r=make('r4',4,chapters[4].place,[hub,...near,...outer]);
    const boundary=joinTiles(r);
    port(r,'back','回程 · '+chapters[3].place,near[0],boundary(near[0]),'r3','none',.5,'next');
    port(r,'next','去往 · '+chapters[5].place,near[2],boundary(near[2]),'r5','clear');
    port(r,'hatch','暗门 · 夹层',near[4],boundary(near[4]),'a4','secret');
    note(r,near[3],boundary(near[3]));
    item(r,'hub','总台 · 印痕图',zero,'device','hub');
    near.forEach((c,i)=>item(r,c.id,'近库 · '+names[i],c.center,'lever',c.id));
    outer.forEach((c,i)=>item(r,c.id,'七 · '+c.neighbors.map(id=>names[+id[1]]).sort().join('与'),c.center,'bin',c.id));
    fromSouth(r,hub,.29);
    return r;
  }
  // 按成对顶点认共边，只有一份墙体。两个镶嵌都沿共边中央开 0.31 的实体门洞。
  function joinTiles(r) {
    const unpaired=[];
    for(const c of r.cells) {
      c.outline.forEach((a,i)=>{
        const b=c.outline[(i+1)%c.outline.length];
        const j=unpaired.findIndex(s=>distance(s.a,b)<1e-8 && distance(s.b,a)<1e-8);
        if(j<0) { unpaired.push({a,b,c,i}); return; }
        const {c:other,i:oi}=unpaired.splice(j,1)[0];
        const t=.155/distance(a,b);
        const l=along(a,b,.5-t), h=along(a,b,.5+t), foot=along(a,b,.5);
        c.neighbors.push(other.id); other.neighbors.push(c.id);
        wall(r,c,i,a,l,{also:other.id}); wall(r,c,i,h,b,{also:other.id});
        r.portals.push({id:'aisle-'+c.id+'-'+other.id,kind:'aisle',cell:c.id,other:other.id,side:i,otherSide:oi,a:l,b:h,foot});
      });
    }
    for(const edge of unpaired) wall(r,edge.c,edge.i,edge.a,edge.b);
    return c=>r.walls.filter(e=>e.cell===c.id&&!e.also)
      .sort((e,f)=>distance(zero,along(f.a,f.b,.5))-distance(zero,along(e.a,e.b,.5)))[0].side;
  }
  archive();

  {
    const r=hall(5,32,2.62);
    item(r,'rack','井心 · 链架',zero);
    rings.forEach(({radius},i)=>{
      circle(r,zero,radius,'chain');
      item(r,'ring'+i,['内环','中环','外环'][i]+' · 量轮',radial(PI*.06,radius));
    });
    line(r,zero,radial(PI*.06,2.2),'scale');
    item(r,'beacon','延尺窥镜',radial(PI*.72,1.37),'aux');
  }
  {
    const r=hall(6,16,2.06);
    item(r,'ruler','直线图台',radial(PI*.87,.82));
    item(r,'comb','角尺图台',radial(.13*PI,.82));
    item(r,'joint','覆片桌',radial(-PI/2,.54));
    item(r,'film','透光板',radial(PI*.57,1.14),'aux');
    line(r,drawing.a,drawing.b,'scale');
  }
  {
    const b=config.stripHalfSide, L=config.halfPeriod;
    const c=cell('band',[fermi(-L,-b),fermi(L,-b),fermi(L,b),fermi(-L,b)]);
    const r=make('r7',7,chapters[7].place,[c]);
    r.quotient={type:'cyclic-translation',period:config.period,axis:'x',halfLength:L};
    for(const i of [0,2]) wall(r,c,i,c.outline[i],c.outline[(i+1)%4]);
    for(const sign of [-1,1]) {
      const id=sign<0?'minus':'plus';
      const a=fermi(sign*L,-b),d=fermi(sign*L,b);
      r.portals.push({id,kind:'identification',cell:c.id,other:c.id,side:sign<0?3:1,a,b:d,foot:fermi(sign*L,0),ds:-sign*config.period});
      item(r,id,sign<0?'后口 · 逆行':'前口 · 顺行',fermi(sign*(L-.15),0),'seam',c.id,{reach:.14});
      line(r,a,d,'seam');
    }
    port(r,'back','回程 · '+chapters[6].place,c,0,'r6','none',.2,'next');
    port(r,'spur','侧门 · 廊七',c,0,'spur','none',.64);
    port(r,'hatch','暗门 · 夹层',c,2,'a7','secret',.74);
    note(r,c,2,.26);
    item(r,'stamp','环七 · 初印与复印',fermi(0,.19));
    item(r,'desk','交接桌 · 双夹',fermi(.43,-.045));
    item(r,'counter','返程计',fermi(-.42,-.04),'aux');
    line(r,fermi(-L,0),fermi(L,0),'scale');
    r.spawn={p:fermi(-.27,-.22),yaw:1.02};
    const g=cell('spur',regular(7,.82,-PI/2-PI/7));
    const s=make('spur',7,'量周廊侧室 · 廊七',[g],'spur');
    closeRoom(s); fromSouth(s,g);
    port(s,'return','回交接环',g,0,'r7','none',.5,'spur');
    item(s,'foil','廊七 · 独立台',radial(PI/2,.26));
  }
  chapters.forEach((chapter,i)=>{
    const c=cell('vault',regular(6,.72,-PI/2-PI/6));
    const r=make('a'+i,i,['石工龛','纸套柜','台检柜','移机间','底联柜','旧值房','晒图室','试印龛'][i],[c],'vault');
    closeRoom(r); fromSouth(r,c);
    port(r,'return','回到 · '+chapter.place,c,0,'r'+i,'none',.5,'hatch');
    item(r,'record',chapter.secret.title,radial(PI/2,.21),'secret');
    line(r,radial(0,.45),radial(PI,.45),'scale');
  });
  // L15 支线。绕中央四个顶点各有五格。门洞取自几何，皮带跟着门洞走。
  {
    const a=rooms.a4;
    port(a,'drive','附间 · 传印间',a.cells[0],3,'relay');
    const square=regularTiling(4,5),base=regular(4,square.radius,-3*PI/4);
    const sides=[0,1,2,3],labels={C:'机心'};
    const around=['东南','东北','西北','西南'];
    const tile=(id,word)=>{
      const act=p=>word.reduce((v,i)=>reflect(base[i],base[(i+1)%4],v),p);
      const outline=base.map(act);
      return cell(id,word.length%2?outline.reverse():outline,act(zero));
    };
    const near=sides.map(i=>tile('S'+i,[i]));
    const outside=sides.flatMap(i=>{
      const j=(i+1)%4;
      labels['S'+i]=['南轮','东轮','北轮','西轮'][i];
      labels['A'+i]=around[i]+'甲';labels['B'+i]=around[i]+'乙';
      return [tile('A'+i,[j,i]),tile('B'+i,[i,j])];
    });
    const r=make('relay',4,'传印间',[...near,tile('C',[]),...outside],'annex');
    const boundary=joinTiles(r),exit=boundary(near[0]);
    const links=r.portals.map(u=>[u.cell,u.other].sort());
    const loops=sides.map(i=>['C','S'+i,'A'+i,'B'+i,'S'+((i+1)%4)]);
    if(links.length!==16||loops.some(loop=>loop.some((id,i)=>!links.some(pair=>
      pair.includes(id)&&pair.includes(loop[(i+1)%5]))))) throw new Error('传印间五轮回路没有合拢');
    r.annex={id:'L15',square,labels,around,links,loops};
    for(const c of r.cells) item(r,c.id,labels[c.id],c.center,'drive',c.id);
    for(const [i,[u,v]] of links.entries()) {
      const center=id=>r.cells.find(t=>t.id===id).center;
      // 每一段都在自己的格内，到真实门槛上续接另一半。
      const {foot}=r.portals[i];
      line(r,center(u),foot,'belt',{link:i});
      line(r,foot,center(v),'belt',{link:i});
    }
    port(r,'return','回到 · 底联柜',near[0],exit,'a4','none',.5,'drive');
    const start=edgePose(near[0],exit,.5,.23);
    r.spawn={p:start.p,yaw:bearing(start.p,near[0].center)};
  }
  w.config=m.deepFreeze(config);
  w.rooms=m.deepFreeze(rooms);
  w.story=m.deepFreeze(w.story);
})(globalThis);
