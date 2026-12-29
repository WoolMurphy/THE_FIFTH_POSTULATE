// 可选的随身量尺。只记录玩家选下的测点，不参与机关或结局。
// 这里量的是地面图上两点间的最短测线。它可以穿过设备或墙，不能替代寻路。
(function(root) {
  'use strict';
  const w=root.FP.world,m=w.survey,{period,halfPeriod}=w.config;
  const {PI,abs,tanh,cosh,sinh,asinh,hypot}=Math;
  const pinSpacing=.015;
  const tooClose=d=>d<pinSpacing-1e-12;
  const letters=['甲','乙','丙'];
  const label=(i,n)=>letters[i]+'—'+letters[(i+1)%n];
  const cm=v=>v.toFixed(3);
  const deg=v=>(v*180/PI).toFixed(1)+'°';
  const turnText=a=>abs(a)<.00087?'针与原刻重合':(a<0?'顺时针偏转 ':'逆时针偏转 ')+deg(abs(a));

  // 柱面中 cosh d(A,G^k B) 对 |sA−sB−kL| 严格递增。两点在一个基本域，
  // 故只需三个候选。等长时保留本图一支，并显式报告切割轨迹上的歧义。
  function shortest(room,a,b) {
    if(!room.quotient) return {k:0,d:m.distance(a,b),lifted:b,tie:false};
    // 用半距式避免 cosh(d)−1 在近重合时的消减。反向只改变差的符号，
    // 量距本身不依赖选择提升哪一个端点，避免同一对钉换序后读档失败。
    const u=m.readFermi(a),v=m.readFermi(b),ds=u.s-v.s;
    const lateral=sinh((u.t-v.t)/2),factor=Math.sqrt(cosh(u.t)*cosh(v.t));
    const length=j=>2*asinh(hypot(lateral,factor*sinh((ds-j*period)/2)));
    let k=0,d=length(0),tie=false;
    for(const j of [-1,1]) {
      const candidate=length(j);
      if(candidate<d-1e-11) {k=j;d=candidate;tie=false;}
      else if(abs(candidate-d)<=1e-11) tie=true;
    }
    return {k,d,lifted:k?m.shift(b,k*period):b,tie};
  }
  function split(a,b,lifted,k) {
    if(!k) return [[a,b]];
    const ka=m.klein(a),kb=m.klein(lifted);
    const dx=kb.x-ka.x;
    // 两点都在识别缝上时，整段可留在 a 所在的图侧。
    if(abs(dx)<1e-12) return [[a,lifted]];
    const t=Math.max(0,Math.min(1,(k*tanh(halfPeriod)-ka.x)/dx));
    const hit=m.poincare(m.mix(ka,kb,t));
    return [[a,hit],[m.shift(hit,-k*period),b]];
  }
  function intersects(a,b,c,d) {
    const p=m.klein(a),q=m.klein(c),u=m.sub(m.klein(b),p),v=m.sub(m.klein(d),q);
    const den=m.cross(u,v);if(abs(den)<1e-14) return false;
    const t=m.cross(m.sub(q,p),v)/den,h=m.cross(m.sub(q,p),u)/den;
    return t>1e-10&&t<1-1e-10&&h>=-1e-10&&h<=1+1e-10;
  }
  function makeLeg(room,a,b,{k,d,lifted,tie}) {
    const segments=split(a,b,lifted,k);
    const heading=m.bearing(a,lifted);
    const rotation=m.wrap(m.transport(a,lifted)+(k?m.shiftPose(lifted,0,-k*period).yaw:0));
    const cut=segments.some(([p,q])=>room.walls.some(e=>intersects(p,q,e.a,e.b)));
    return {length:d,k,tie,segments,heading,rotation,back:m.wrap(heading+rotation+PI),cut};
  }
  const leg=(room,a,b)=>makeLeg(room,a,b,shortest(room,a,b));
  // 先凭朝向指归，再揭开测线。切割轨迹上的两个等长方向都算对。
  const minHoming=.05;
  function homing(room,p,yaw,target) {
    if(!Number.isFinite(yaw)) throw new RangeError('指归须给出有限朝向');
    const first=leg(room,p,target);
    // 从不同图位走同样的 .05，末位会因 Möbius 换图相差若干 ulp。
    if(first.length<minHoming-1e-12) return null;
    const candidates=[first];
    if(first.tie) {
      const k=Math.sign(m.readFermi(p).s-m.readFermi(target).s);
      candidates.push(makeLeg(room,p,target,{k,d:first.length,lifted:m.shift(target,k*period),tie:true}));
    }
    for(const way of candidates) way.delta=m.wrap(way.heading-yaw);
    candidates.sort((a,b)=>abs(a.delta)-abs(b.delta));
    const {delta,length,cut}=candidates[0];
    const direction=abs(delta)<.00087?'正对着甲钉':PI-abs(delta)<.00087?'甲钉在正后方':
      '从指痕向'+(delta>0?'左':'右')+'转 '+deg(abs(delta))+' 才是甲钉';
    const lines=['指归 · '+direction+'。纸上直距 '+cm(length)+'。'];
    if(first.tie) lines.push('同样短的路有两条。两支都描出，列出靠近指痕的那支。');
    if(cut) lines.push('指向的最短测线穿墙。行走须另寻通道。');
    return {p:{...p},yaw,candidates,delta,length,lines};
  }
  function inspect(room,points) {
    const n=points.length;
    if(n>3||points.some(p=>!m.inDisk(p))) throw new RangeError('量尺最多记录三个有效圆盘点');
    const pts=points.map(p=>m.point(p.x,p.y));
    const legs=Array.from({length:n===3?3:n===2?1:0},(_,i)=>leg(room,pts[i],pts[(i+1)%n]));
    const lines=legs.map((l,i)=>label(i,n)+'　'+cm(l.length)+(l.k?' · 跨配对缝':''));
    const ambiguous=legs.some(l=>l.tie),short=legs.some(l=>tooClose(l.length));
    const cut=legs.some(l=>l.cut);
    const total=legs.reduce((t,l)=>t+l.length,0);
    const out={points:pts,legs,lines,ambiguous,cut,total,rotation:null,winding:null,
      angles:null,angleSum:null,defect:null,degenerate:short};
    if(n===3&&!short) {
      const winding=legs.reduce((t,l)=>t+l.k,0);
      const rotation=m.wrap(legs.reduce((t,l)=>t+l.rotation,0));
      const angles=legs.map((l,i)=>abs(m.wrap(l.heading-legs[(i+2)%3].back)));
      const angleSum=angles.reduce((s,v)=>s+v,0);
      const defect=winding?null:Math.max(0,PI-angleSum);
      Object.assign(out,{rotation,winding,angles,angleSum,defect,degenerate:!winding&&defect<1e-8});
      if(winding) lines.push('测线净绕 '+abs(winding)+' 圈。它没有在本面上围成三角地。');
      else if(out.degenerate) lines.push('三点几乎共线，换一个站位再量。');
      else lines.push('三角印合计 '+deg(angleSum)+'，拼平还差 '+deg(defect)+'。');
      lines.push('沿画出的测线绕回，'+turnText(rotation)+'。');
    }
    if(n===0) lines.push('在脚下留一枚钉印，走到别处再留一枚。');
    if(n===1) lines.push('已有甲钉。去第二个地点留乙钉。');
    if(n===2) lines.push('再留一枚钉，查看三段测线绕回时的针迹。');
    if(short) lines.push('有两枚钉太近，无法可靠取角。');
    if(cut) lines.push('纸上测线穿过实体墙，不能沿它直走。');
    if(ambiguous) lines.push('有两条等长的最短测线。本页取不跨缝的一支。');
    return out;
  }
  w.field=Object.freeze({shortest,leg,inspect,homing,minHoming,pinSpacing,tooClose,letters:Object.freeze(letters)});
})(globalThis);
