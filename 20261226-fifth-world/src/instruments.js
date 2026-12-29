// 仪表只依赖实物参数与可见状态。判定基于测量，显示保留的小数从不回写。
(function(root) {
  'use strict';
  const w=root.FP.world,m=w.survey,c=w.config;
  const {PI,sin,cos,cosh,tanh,atanh,abs,max,min}=Math;
  const {point,distance,along,advance,bearing,wrap,turn,trace,radial,polar,
    mod,place,fermi,klein,projectOnLine,zero,dot,cross}=m;
  const TICK=PI/12;
  function bench(p) {
    if(![p.front,p.rear].every(k=>Number.isInteger(k)&&abs(k)<=4))
      throw new RangeError('孔架超出机械止挡');
    const {s,pitch,shift,aperture}=c.bench;
    const pts=s.map((x,i)=>fermi(x,i===1?p.front*pitch:i===2?p.rear*pitch:0));
    const [a,b]=pts.map(klein);
    const slope=(b.y-a.y)/(b.x-a.x);
    const offsetAt=x=>atanh((a.y+slope*(tanh(x)-a.x))*cosh(x));
    const rear=offsetAt(s[2])-p.rear*pitch, target=offsetAt(s[3]);
    const hit=place(shift,fermi(s[3],offsetAt(s[3])));
    const rearHit=place(shift,fermi(s[2],offsetAt(s[2])));
    const blocked=abs(rear)>=aperture;
    const knot=place(shift,fermi((s[3]+s[0])/2+p.knot*.08,0));
    const left=distance(c.lampP[0],knot), right=distance(knot,c.lampP[3]);
    return {pins:pts.map(pt=>place(shift,pt)),rear,target,hit,rearHit,blocked,knot,left,right,
      ok:!blocked&&abs(target)<aperture,centered:abs(left-right)<.016};
  }
  function wire(path,gauge,star=false) {
    const pts=path.map(id=>c.vertices[id]);
    const length=star?distance(c.vertices[0],c.vertices[2]):c.gauges[gauge];
    const turns=[], lengths=[];
    const closed=path.length>=2&&path[0]===path[path.length-1];
    for(let i=1;i<pts.length;i++) lengths.push(distance(pts[i-1],pts[i]));
    const base=closed?pts.slice(0,-1):pts;
    for(let i=closed?0:1;i<(closed?base.length:base.length-1);i++) {
      const a=base[mod(i-1,base.length)],b=base[i],z=base[(i+1)%base.length];
      turns.push(wrap(turn(a,b,z)-PI));
    }
    const distinct=new Set(closed?path.slice(0,-1):path);
    const rightShape=turns.every(d=>star?abs(wrap(d-turns[0]))<.012:abs(abs(d)-PI/2)<.012);
    const oneSide=turns.every(d=>Math.sign(d)===Math.sign(turns[0]));
    const fits=lengths.every(d=>abs(d-length)<.012);
    const simplePins=distinct.size===base.length;
    const valid=fits&&rightShape&&oneSide&&simplePins;
    return {length,turns,lengths,closed,fits,rightShape,oneSide,simplePins,
      valid,ok:closed&&valid&&distinct.size===c.vertices.length,...rotationInfo(pts)};
  }
  function rotationInfo(pts) {
    const stats=trace(pts);
    return {travel:stats.length,rotation:stats.rotation};
  }
  function loop(ids) {
    const points=ids.map(i=>c.pins[i]);
    const {rotation,length}=trace(points);
    return {ids:[...ids],rotation,length,ticks:rotation/TICK,ring:ids[1]<=2?'小':'大'};
  }
  function gyro(p) {
    const closedTriangle=ids=>ids.length===4&&ids[0]===0&&ids[3]===0&&
      [1,2,3,4].includes(ids[1])&&[1,2,3,4].includes(ids[2])&&ids[1]!==ids[2]&&
      (ids[1]<=2)===(ids[2]<=2);
    const loops=p.loops.map(loop), checks=p.checks.map(loop);
    const rotation=loops.reduce((a,x)=>a+x.rotation,0);
    const both=new Set(loops.map(x=>x.ring)).size===2;
    const ok=p.loops.every(closedTriangle)&&loops.length<=3&&both&&abs(wrap(rotation-TICK))<.035;
    const reversed=checks.length===2&&p.checks.every(closedTriangle)&&checks[0].ring===checks[1].ring&&
      abs(wrap(checks[0].rotation+checks[1].rotation))<.035;
    return {loops,checks,rotation,both,ticks:rotation/TICK,ok,reversed};
  }
  function rail(index) {
    if(!Number.isInteger(index)) throw new RangeError('手柄必须落在刻度上');
    index=mod(index,24);
    const {a,b,baseline,rim,probe,cup}=c.track;
    const angle=index*TICK;
    const ends=[index,mod(index+12,24)];
    const shared=ends.find(t=>rim.includes(t));
    const type=shared!==undefined?'limit':(abs(cos(angle))>baseline?'cross':'ultra');
    const d1=abs(projectOnLine(a,b,radial(angle,probe)).t);
    const d2=abs(projectOnLine(a,b,radial(angle+PI,probe)).t);
    const miss=projectOnLine(zero,radial(angle,.5),cup).t;
    return {index,angle,ends,shared:shared??null,type,d1,d2,miss};
  }
  function tracks(p) {
    const [a,b,h]=p.hand.map(rail), cup=rail(p.cup);
    const split=a.type==='limit'&&b.type==='limit'&&a.shared!==b.shared;
    const guard=h.type==='ultra'&&abs(h.d1-h.d2)<.012;
    return {arms:[a,b,h],cup,split,guard,ok:split&&guard,fills:abs(cup.miss)<.012};
  }
  // 取同侧的两枚内角印。过总站和垂足的测地线截分流轨与旧轨。
  function crosscut(p) {
    const r=tracks(p);
    if(!r.ok) return null;
    const foot=m.poincare(point(c.track.baseline,0));
    return r.arms.slice(0,2).map(a=>{
      const end=radial(a.shared*TICK,.35);
      const sameSide=end.y>0?c.track.b:c.track.a;
      const alpha=abs(turn(foot,zero,end)), beta=abs(turn(zero,foot,sameSide));
      return {alpha,beta,gap:PI-alpha-beta,glyph:c.glyphs[a.shared],foot,end};
    });
  }
  // 沿一条有向射线量到旧轨的带符号垂距。把理想端的系数用符号索引定为零，
  // 避免 cos(π/3) 的舍入误差被 e^s 放大，更不靠像素距离判断是否相交。
  function extendRail(index,s) {
    if(!Number.isInteger(index)||!Number.isFinite(s)||s<0||s>8)
      throw new RangeError('延长镜需要一个端字和 0 至 8 的有限标距');
    index=mod(index,24);
    const {baseline:h,rim}=c.track,angle=index*TICK;
    const u=rim.includes(index)?h:rim.includes(mod(index+12,24))?-h:cos(angle);
    const delta=(h-u)*Math.exp(s)+(h+u)*Math.exp(-s);
    const gap=Math.asinh(delta/(2*Math.sqrt(1-h*h)));
    const foot=m.poincare(point(h,(1-h*h)*sin(angle)*tanh(s)/(1-h*u*tanh(s))));
    return {index,glyph:c.glyphs[index],angle,s,p:radial(angle,s),foot,gap,
      meet:u>h?'finite':u===h?'ideal':'apart',cutAt:u>h?atanh(h/u):null};
  }
  // 井心两根杆的分离。k 是纸上比较底片的高斯曲率，场内始终取 -1。
  function spread(radius,angle,k=-1) {
    if(![radius,angle,k].every(Number.isFinite)||radius<0||radius>8||angle<0||angle>PI||k< -4||k>0)
      throw new RangeError('试片支持半径 0 至 8，夹角 0 至 π，曲率 −4 至 0');
    const a=Math.sqrt(-k);
    const jacobi=r=>a?Math.sinh(a*r)/a:r;
    const width=jacobi(radius), half=width*sin(angle/2);
    return {radius,angle,k,width,arc:angle*width,
      chord:a?2*Math.asinh(a*half)/a:2*half,
      circumference:2*PI*width,area:4*PI*jacobi(radius/2)**2};
  }
  function stains(p) {
    const {cells}=w.rooms.r4;
    const neighbors=c.names.map((_,i)=>cells.find(x=>x.id==='b'+i).neighbors.map(n=>+n.slice(1)));
    const flags=neighbors.map(pair=>pair.reduce((v,index)=>v!==p.levers[index],false));
    const count=flags.filter(Boolean).length;
    const shared=neighbors.findIndex(list=>list.includes(c.names.indexOf('渠'))&&list.includes(c.names.indexOf('闸')));
    const ok=count===flags.length-1&&!flags[shared];
    return {neighbors,flags,count,shared,ok};
  }
  function chains(p) {
    const held=p.loc.indexOf(3);
    const rings=c.rings.map((ring,i)=>{
      const ids=c.chainLengths.map((_,j)=>j).filter(j=>p.loc[j]===i);
      const total=ids.reduce((d,j)=>d+c.chainLengths[j],0);
      const slack=ring.length-total;
      return {ids,total,slack,ok:abs(slack)<.04*c.link};
    });
    const stage=p.stage??0;
    const radius=2*atanh(c.beaconStops[stage][p.beacon]);
    const extension=radius-(3+stage)*c.chainR;
    return {held,rings,radius,extension,extended:abs(extension-c.chainR)<.016,
      ok:rings.every(r=>r.ok)&&p.loc.every(n=>n>=0&&n<3)};
  }
  function rotate(p,angle,flip=false) {
    const x=p.x,y=flip?-p.y:p.y;
    return point(x*cos(angle)-y*sin(angle),x*sin(angle)+y*cos(angle));
  }
  function print(p) {
    const {a,b,q,hinges,studs}=c.drawing;
    const h=hinges[p.hinge],s=studs[p.stud];
    const angle=abs(turn(a,h,s)),corner=angle-PI/2;
    const bend=PI-abs(turn(h,s,q));
    const onBeam=abs(projectOnLine(a,b,h).t)<.005&&distance(a,h)+distance(h,b)<distance(a,b)+.005;
    const overlay=c.collar.map(v=>rotate(rotate(v,PI/2,true),p.quarter*PI/2,p.flip));
    const residual=max(...overlay.map((v,i)=>distance(v,c.collar[i])));
    const mirrored=cross(m.sub(overlay[1],overlay[0]),m.sub(overlay[2],overlay[0]))*
      cross(m.sub(c.collar[1],c.collar[0]),m.sub(c.collar[2],c.collar[0]))<0;
    return {h,s,angle,corner,bend,onBeam,overlay,residual,mirrored,
      ok:onBeam&&abs(corner)<.012&&bend<.012,aligned:residual<.018};
  }
  function slips(p) {
    const source=[p.stamp,p.copy?.mark??null,p.foil];
    // 纸夹在装入后转过几个槽位。桌面只认印面，槽序不能充当固定答案。
    const offset=mod((p.stamp??0)+2*(p.foil??0)+(p.copy?Math.sign(p.copy.wind-p.base):0),3);
    const marks=source.map((_,i)=>source[mod(i+offset,3)]);
    const pair=marks.filter((_,i)=>i!==p.single);
    const ready=p.copy!==null&&p.checked===true&&marks.every(n=>[0,1,2].includes(n))&&
      Number.isSafeInteger(p.base)&&Number.isSafeInteger(p.copy.wind)&&p.copy.wind!==p.base&&
      p.stamp===p.copy.mark&&p.stamp!==p.foil;
    const ok=ready&&pair.length===2&&pair[0]===pair[1]&&marks[p.single]!==pair[0];
    return {marks,ready,ok};
  }
  // net 说明哪张纸在计数。走道累计数、初印相对数和返程相对数有不同的原点。
  function crossing(p,{wind,done,opened},direction) {
    if(direction!==1&&direction!==-1) throw new RangeError('只读一次越缝的方向');
    const passage=direction>0?'前口出，后口进。':'后口出，前口进。';
    const tell=(basis,net,note)=>({basis,net,text:passage+note});
    if(done) {
      if(opened) return tell('walk',wind,'返程纸已验过。');
      if(p.reverseBase===null) return tell('walk',wind,'领了返程纸，走过的圈才记在纸上。');
      const net=wind-p.reverseBase;
      const note=net===0?'两次方向抵消了。':net*(p.copy.wind-p.base)<0?'回返程计验纸。':'同复印时的方向一样。';
      return tell('reverse',net,'返程纸净过缝 '+net+'。'+note);
    }
    if(p.stamp===null) return tell('walk',wind,'打过初印，走过的圈才记在纸上。');
    if(p.copy) return tell('copy',p.copy.wind-p.base,'取下的绕行复印还在，记的是取纸时的方向。');
    const net=wind-p.base;
    return tell('stamp',net,'初印后净过缝 '+net+'。'+(net===0?'两次方向抵消了。':'沿中线去环七看看原来的印。眼前这个口通回原路。'));
  }
  w.instruments=Object.freeze({TICK,bench,wire,gyro,loop,rail,tracks,crosscut,extendRail,spread,stains,chains,print,slips,crossing,rotate});
})(globalThis);
