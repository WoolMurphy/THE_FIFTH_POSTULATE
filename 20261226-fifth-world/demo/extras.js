// 可替换工间的图板。所有度量、路径和指针都来自样片的只读输出。
// 台面一为斜投影，台面二、三为圆盘图，台面四以井壁真行程为横轴。
(function(root) {
  'use strict';
  const w=root.FP.world,m=w.survey,demo=w.demo;
  const {line,rect,disk}=demo.materials;
  const {min,max,cos,sin,atan2,hypot,exp,log,PI,abs}=Math;
  const ink='#c3d6c9',gold='#f6bb6b',teal='#8edbc2',dim='#5b7772',blue='#a6c5ee',red='#e88465',bg='#0c1b1c';
  const around=2*PI;
  function arrow(d,a,yaw,L,color,width=1.7) {
    const tip=(r,t=0)=>({x:a.x+L*r*cos(yaw+t),y:a.y-L*r*sin(yaw+t)});
    const b=tip(1);
    d.stroke(a,b,color,width);
    d.stroke(b,tip(.63,.38),color,width);
    d.stroke(b,tip(.63,-.38),color,width);
  }
  function brace(d,p) {
    const {W,H,S,fs,g,poly,txt,round,stroke}=d;
    const at=({x,y,z=0})=>({x:W*(.414+.495*x-.302*y),y:H*(.565+.13*x-.214*y-.259*z)});
    for(const r of [.20,.40,.60,.80]) {
      poly(Array.from({length:73},(_,i)=>at(m.polar(i*around/72,r))),'#284443');
    }
    for(let i=0;i<8;i++) stroke(at(m.zero),at(m.polar(PI*i/4,.8)),'#365856');
    const origin=at(p.origin),a=at(p.armA.at(-1)),b=at(p.armB.at(-1));
    const up=at({x:0,y:0,z:p.b});
    poly([origin,up],dim,1,null,true);
    if(p.mark) {
      const q=at(p.mark.armB.at(-1));
      for(const path of [p.mark.armB,p.mark.brace]) poly(path.map(at),'#8fa7b7',1.7,null,true);
      disk(g,q.x,q.y,5,null,blue,1.5);
    }
    const floor=at({...p.armB.at(-1),z:0});
    poly([b,floor,origin],teal,1,null,true);
    const fit=p.inTolerance?teal:gold;
    for(const [path,color] of [[p.armA,ink],[p.armB,teal],[p.brace,fit]]) {
      poly(path.map(at),bg,6.5);poly(path.map(at),color,3);
    }
    round(origin,6,ink);round(a,5.8,gold);round(b,5.8,teal);
    txt('长臂',a.x,a.y-19,ink);
    txt('短臂',b.x,max(29,b.y-18),teal);
    txt('圆盘底图 · 高度另标',W*.055,fs+7,dim,fs,'left');
    const sx=t=>W*(.10+.80*(t-2.405)/.41),y=H*.854;
    rect(g,sx(p.target-p.tolerance),y-9,sx(p.target+p.tolerance)-sx(p.target-p.tolerance),18,'#32675a');
    line(g,W*.10,y,W*.90,y,dim,2);
    line(g,sx(p.target),y-10,sx(p.target),y+10,teal,1.4);
    if(p.mark) disk(g,sx(p.mark.span),y,6,null,blue,1.5);
    round({x:sx(p.span),y},5.4,fit);
    txt('有余量',W*.10,H-13,ink,fs,'left');
    txt('扣合区',sx(p.target),H-13,teal);
    txt('够不到',W*.9,H-13,ink,fs,'right');
  }
  function octagon(d,p) {
    const {g,W,H,S,fs,txt,round,poly,map,text}=d;
    const r=min(W*.282,H*.404),sx=W*.349,sy=H*.5,at=map(r/.665,sx,sy);
    for(const [i,t] of p.tracks.entries()) {
      poly(t.path.map(at),null,1,i?'#be8c4936':'#41917e4c');
      poly(t.path.map(at),i?gold:teal,2.1);
    }
    poly(p.chord.map(at),ink,2.1,null,true);
    const latest=p.last==='rim'?p.outer:p.last==='a'?p.tracks[0]:p.last==='b'?p.tracks[1]:null;
    if(latest?.tested) latest.needles.forEach((pt,i)=>{
      if(i%12===6) arrow(d,at(pt),pt.yaw,r*.15,ink,1.45);
    });
    const place=v=>({x:sx+(v.x-sx)*1.17,y:sy+(v.y-sy)*1.17});
    for(const [i,q] of p.vertices.entries()) {
      const color=i===p.a?teal:i===p.b?gold:ink;
      round(at(q),i===p.a||i===p.b?5.2:3.7,color);
      text(place(at(q)),String(i+1),color,fs);
    }
    // 三只小表都把起针正向转到十二点，读的是一趟之后的相对转角。
    const R=min(W*.094,H*.093);
    for(const [i,t] of [...p.tracks,p.outer].entries()) {
      const color=[teal,gold,blue][i],q={x:.838*W,y:H*(.16+.318*i)};
      disk(g,q.x,q.y,R,bg,dim,1.25);
      line(g,q.x,q.y-R*.91,q.x,q.y+R*.91,dim,1);
      line(g,q.x-3,q.y-R,q.x+3,q.y-R,ink,2.4);
      if(t.tested) {
        arrow(d,q,PI/2+t.angle,R*.84,color,2.1);
        disk(g,q.x,q.y,2.8,color);
      } else text(q,'·',dim,15);
      txt(['甲路','乙路','外圈'][i],q.x,q.y+R+fs,color);
    }
  }
  function bridge(d,p) {
    const {W,H,g,S,fs,txt,poly,round,stroke,map}=d;
    // 轨道沿自身弧长参数排列。用端点切向画角规，避免顺着弦画出来的假直角。
    const xs=p.rails.flat().map(q=>q.x),ys=p.rails.flat().map(q=>q.y);
    const x0=min(...xs),x1=max(...xs),y0=min(...ys),y1=max(...ys);
    const scale=min(W*.72/(x1-x0),H*.635/(y1-y0));
    const at=map(scale,.5*W-scale*(x1+x0)/2,.422*H+scale*(y1+y0)/2);
    for(const [i,path] of p.rails.entries()) {
      poly(path.map(at),bg,7);poly(path.map(at),ink,2.6);
      path.forEach((pt,j)=>{if(j%4===0) round(at(pt),2.5,ink);});
      const head=at(path.at(-1));
      txt(i?'右轨':'左轨',head.x,head.y-14,ink);
    }
    poly(p.bridge.map(at),bg,6);
    poly(p.bridge.map(at),p.inTolerance?teal:gold,3);
    for(const [i,q] of p.feet.entries()) {
      const rail=p.rails[i],b=at(q);
      const a=m.distance(q,rail.at(-1))<1e-8?m.bearing(q,rail[0])+PI:m.bearing(q,rail.at(-1));
      const v=a+(i?1:-1)*PI/2,rad=S*.062;
      const loc=(s,t)=>({x:b.x+rad*(cos(a)*s+cos(v)*t),y:b.y-rad*(sin(a)*s+sin(v)*t)});
      poly([loc(.67,0),loc(.67,.67),loc(0,.67)],blue,1.3);
      stroke(b,loc(0,1.35),blue,1.3);
      round(b,5.6,p.ready[i]?teal:gold);
      if(p.ready[i]) disk(g,b.x,b.y,8,null,teal,1.4);
    }
    const x=t=>W*(.12+.76*t),high=max(p.target+.08,...p.history);
    const y=t=>H*(.917-.11*(t-p.target)/(high-p.target));
    line(g,x(0),y(p.target),x(1),y(p.target),teal,1.25);
    const path=p.history.map((t,i)=>({x:x(i/max(1,p.history.length-1)),y:y(t)}));
    poly(path,ink,1.45);round(path.at(-1),4.5,p.inTolerance?teal:gold);
    txt('桥长记录',W*.12,H-10,ink,fs-1,'left');txt('锁桥跨度',W*.88,H-10,teal,fs-1,'right');
  }
  function ash(d,p) {
    const {W,H,g,S,fs,txt,poly,round}=d;
    const sx=t=>W*(.105+.80*t/log(p.cap)),sy=v=>H*(.513-.177*v);
    const cuts=[0,...p.filters,log(p.cap)],colors=[teal,gold,blue];
    for(let i=0;i<3;i++) {
      const a=cuts[i],b=cuts[i+1],color=colors[i];
      const pts=p.profile.filter(v=>v.x>=a&&v.x<=b).map(v=>({x:sx(v.x),y:sy(v.y)}));
      if(pts.length) {
        poly([{x:sx(a),y:sy(0)},...pts,{x:sx(b),y:sy(0)}],null,0,color+'46');
        poly(pts,color,2.25);
      }
    }
    line(g,sx(0),sy(0),sx(cuts[3]),sy(0),dim,1.3);
    for(const [i,v] of p.filters.entries()) {
      const x=sx(v),top=sy(2*exp(-v)),col=colors[i];
      line(g,x,sy(0),x,H*.145,col,1.8);
      round({x,y:top},4,col);txt(i?'后片':'前片',x+(i?17:-17),H*.105,col);
    }
    txt('…',W*.948,H*.485,blue,fs+4);
    txt('井壁行程',sx(0),H*.567,ink,fs,'left');
    txt('窗外另计',W*.92,H*.567,blue,fs,'right');
    const largest=max(p.target*1.32,...p.bins);
    const x=t=>W*(.196+.684*t/largest);
    const h=min(S*.046,16);
    for(const [i,v] of p.visible.entries()) {
      const y=H*(.687+.116*i);
      txt(['一盘','中盘','末盘'][i],W*.158,y,colors[i],fs,'right');
      rect(g,x(0),y-h/2,x(v)-x(0),h,colors[i]);
      if(i===2) {
        const end=x(p.bins[2]);
        rect(g,x(v),y-h/2,end-x(v),h,'#456890');
        for(let u=x(v)+2;u<end;u+=5) line(g,u,y-h*.45,u,y+h*.45,blue,1);
      }
    }
    line(g,x(p.target),H*.63,x(p.target),H*.965,'#f3e2c5',1.65);
    txt('平',x(p.target),H*.602,ink,fs-1);
  }
  demo.extraCharts=Object.freeze({L01:brace,L06:octagon,L09:bridge,L11:ash});
})(globalThis);
