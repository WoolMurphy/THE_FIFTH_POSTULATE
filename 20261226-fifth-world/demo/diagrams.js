// 仪器与平面索引。线元、角和圈数只从世界读取。图像取样从不回写判定。
(function(root) {
  'use strict';
  const w=root.FP.world, m=w.survey,c=w.config, demo=w.demo;
  const {rect,line,label,disk,font,serif}=demo.materials;
  const {PI,abs,max,min,hypot,atan2,cos,sin,tanh}=Math;
  const ink='#b4c9bd',chalk='#f0e5be',light='#8ce0c8',gold='#f0ae58',red='#f48560',dim='#557471',black='#101f20',haze='#294342';
  function prep(canvas) {
    const b=canvas.getBoundingClientRect();
    const dpr=min(2,window.devicePixelRatio||1);
    const W=Math.max(1,Math.round(b.width)),H=Math.max(1,Math.round(b.height));
    if(W<5||H<5) return null;
    canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);
    const g=canvas.getContext('2d');g.scale(dpr,dpr);
    const cx=W/2,cy=H/2,S=min(W,H);
    rect(g,0,0,W,H,black);
    for(let x=cx%20;x<W;x+=20) line(g,x,0,x,H,'#9fc7a60b');
    for(let y=cy%20;y<H;y+=20) line(g,0,y,W,y,'#9fc7a60b');
    g.lineCap='round';g.lineJoin='round';
    const fs=max(11,min(16,S/22));
    const txt=(str,x,y,color=chalk,size=fs,align='center',face=font)=>label(g,str,x,y,color,size,face,500,align);
    const poly=(pts,stroke=ink,thick=1,fill=null,dashed=false)=>{
      if(!pts.length) return;
      g.save();g.beginPath();g.moveTo(pts[0].x,pts[0].y);
      for(const p of pts.slice(1)) g.lineTo(p.x,p.y);
      if(fill){g.closePath();g.fillStyle=fill;g.fill();}
      if(dashed) g.setLineDash([4,4]);
      if(stroke){g.lineWidth=thick;g.strokeStyle=stroke;g.stroke();}
      g.restore();
    };
    const map=(scale=1,x=cx,y=cy)=>p=>({x:x+scale*p.x,y:y-scale*p.y});
    const arc=(A,B,transform,count=28)=>Array.from({length:count+1},(_,i)=>transform(m.along(A,B,i/count)));
    const round=(p,r,color=gold)=>disk(g,p.x,p.y,r,color,black,1.5);
    const text=(p,t,color=chalk,size=fs)=>txt(t,p.x,p.y,color,size);
    const stroke=(a,b,col=ink,width=1)=>line(g,a.x,a.y,b.x,b.y,col,width);
    return {g,W,H,cx,cy,S,fs,txt,poly,map,arc,round,text,stroke};
  }
  function bit(g,x,y,size,color,index) {
    if(index===null) {disk(g,x,y,size,null,dim);return;}
    g.strokeStyle=color;g.lineWidth=2;
    if(index===0) disk(g,x,y,size,null,color,2);
    if(index===1) g.strokeRect(x-size,y-size,2*size,2*size);
    if(index===2) {
      g.beginPath();g.moveTo(x,y-size);g.lineTo(x+size,y+size);g.lineTo(x-size,y+size);g.closePath();g.stroke();
    }
  }
  function sight(d,view) {
    const {g,W,H,cx,cy,fs,txt,round,stroke,poly}=d;
    const r=view.instrument.readings,datum=c.bench.shift;
    const at=q=>{
      const p=m.klein(m.local(datum,q));
      return {x:cx+p.x*W*.59,y:cy-p.y*H*.98};
    };
    const [source,first,rear,target]=r.pins.map(at),hit=at(r.hit);
    line(g,W*.055,cy,W*.945,cy,dim);
    for(const [i,p] of [first,rear].entries()) {
      const gap=6;
      line(g,p.x,H*.24,p.x,p.y-gap,ink,3);
      line(g,p.x,p.y+gap,p.x,H*.76,ink,3);
      disk(g,p.x,p.y,5,null,light,1);
      txt(i?'后孔':'前孔',p.x,H*.16);
    }
    for(const p of [source,target]) disk(g,p.x,p.y,9,black,chalk,1.5);
    const blocked=r.blocked,exit=at(r.rearHit);
    stroke(source,exit,gold,2);
    poly([exit,hit],gold,2,null,blocked);
    round(hit,4,r.ok?light:red);
    txt('灯',source.x,cy+24);txt('靶',target.x+(W>290?20:15),cy);
    if(view.done) {
      const knot=at(r.knot);
      round(knot,6,light);txt('扣',knot.x,cy-17,light);
    }
    txt('横向刻度放大 · 只读偏移',cx,H-13,ink,fs-1);
  }
  function pent(d,view) {
    const {g,S,cy,cx,fs,map,text,arc,round,stroke,poly}=d;
    const p=view.mechanism,factor=S*.365/m.norm2(c.vertices[0])**.5;
    const at=map(factor);
    const pts=c.vertices,ids=p.star?p.diagonal:p.path;
    if(!p.star&&!view.done&&!ids.length) {
      // 首次见到工间只给一把局部拐尺。总平面按需打开，挂线后才展开旧压印。
      const left=cx-S*.31,y=cy+S*.16,l=S*.39;
      line(g,left,y,left+l*1.55,y,gold,4);
      line(g,left,y,left,y-l,gold,4);
      for(let j=1;j<=12;j++){
        const size=j%3?4:8;
        line(g,left+j*l/8,y-size,left+j*l/8,y+2,ink,1);
        if(j<8) line(g,left-2,y-j*l/8,left+size,y-j*l/8,ink,1);
      }
      poly([{x:left,y:y-13},{x:left+13,y:y-13},{x:left+13,y}],chalk,1.5);
      d.txt('贴墙比尺',cx+S*.11,cy-S*.08,ink);
      d.txt('挂线后展开压印',cx,S*.885,ink,fs-1);
      return;
    }
    const measured=new Set(ids.slice(1,-1));
    for(const [i,v] of pts.entries()) {
      const q=pts[(i+1)%5];
      // 压完一跨只确知一段墙。要有两条实测邻边才能在中间标直角。
      if(view.done) poly(arc(v,q,at),dim,3);
      if(!view.done&&!measured.has(i)) continue;
      const left=m.polar(m.bearing(v,q),S*.042);
      const right=m.polar(m.bearing(v,pts[(i+4)%5]),S*.042);
      const a=at(v);
      const t=(u,v)=>({x:a.x+u*left.x+v*right.x,y:a.y-u*left.y-v*right.y});
      poly([t(0,1),t(1,1),t(1,0)],ink,1.1);
    }
    for(let k=1;k<ids.length;k++) poly(arc(pts[ids[k-1]],pts[ids[k]],at),p.star?gold:light,2.3);
    for(const [i,v] of pts.entries()) {
      if(!view.done&&!ids.includes(i)) continue;
      const color=ids.includes(i)?gold:chalk;
      round(at(v),5,color);
      text(at(m.times(v,1.2)),c.corners[i],color,fs+1);
    }
    if(!view.done&&ids.length===1) d.txt('起角 · '+c.corners[ids[0]],cx,cy,ink);
  }
  function needle(d,view) {
    const {g,W,S,H,cx,cy,fs,poly,map,text,round,arc,txt}=d,p=view.mechanism,r=view.instrument.readings;
    const frame=min(S*.79,W*.56);
    const at=map(frame,W*.365+frame*.07,cy-frame*.08);
    for(const [a,b] of [[0,1],[1,2],[2,0],[0,3],[3,4],[4,0]]) poly(arc(c.pins[a],c.pins[b],at),dim,2);
    for(let i=1;i<p.leg.length;i++) poly(arc(c.pins[p.leg[i-1]],c.pins[p.leg[i]],at),gold,2.8);
    c.pins.forEach((a,i)=>{
      const q=at(a);round(q,4.4,p.leg.includes(i)?gold:light);
      txt('中东北西南'[i],q.x+(i===0?12:0),q.y+(i===2||i===3?-13:13),chalk);
    });
    const base={x:W*.81,y:cy-3},R=min(.14*W,.25*S),hand=view.done?r.checks:r.loops;
    const total=hand.reduce((sum,v)=>sum+v.rotation,0);
    disk(g,base.x,base.y,R+5,null,dim);
    const pt=(a,k)=>({x:base.x-R*k*sin(a),y:base.y-R*k*cos(a)});
    for(let i=0;i<24;i++) {
      const a=i*PI/12;d.stroke(pt(a,.83),pt(a,1),i===(view.done?0:1)?gold:dim,i%6?1:2);
    }
    d.stroke(pt(0,0),pt(total,.97),light,2.2);
    round(base,3,light);
    text(pt(view.done?0:PI/12,1.37),'▽',gold,fs+3);
    txt(view.done?'复验':'游针',base.x,base.y+R+20,ink);
  }
  function rail(d,view) {
    const {g,cx,cy,S,fs,map,text,stroke,poly,round}=d,r=view.instrument.readings;
    const R=S*.38,at=map(R),edge=map(S*.452);
    disk(g,cx,cy,R,null,dim,1.2);
    c.glyphs.forEach((ch,i)=>{
      const u=m.polar(i*PI/12);
      stroke(at(m.times(u,.94)),at(u),dim,1);
      text(edge(u),ch,c.track.rim.includes(i)?gold:ink,fs);
    });
    stroke(at(m.polar(PI/3)),at(m.polar(-PI/3)),gold,2.4);
    r.arms.forEach((a,i)=>{
      const points=a.ends.map(j=>at(m.polar(j*PI/12)));
      poly(points,[light,'#a9bcf2',chalk][i],i===2?1.6:2.1,null,i===2);
      points.forEach(p=>round(p,2.8,i===2?chalk:light));
    });
    if(view.done) {
      const end=at(m.polar(r.cup.angle));
      poly([at(m.zero),end],red,2.2);
      round(at(m.klein(c.track.cup)),4.5,chalk);
    }
    round(at(m.zero),3.4,ink);
  }
  function relay(d,view) {
    const {g,arc,map,poly,S,fs,round,text,stroke}=d,p=view.mechanism,r=w.rooms.relay;
    const at=map(S*.52),read=view.instrument.readings;
    const tile=id=>r.cells.find(t=>t.id===id);
    for(const t of r.cells) {
      const pts=t.outline.flatMap((v,i)=>arc(v,t.outline[(i+1)%4],at,10));
      poly(pts,'#2e4644',.9,t.id===view.pose.cell?'#284a49':'#122727');
    }
    const tag=max(6,min(13,S*.042));
    r.annex.links.forEach(([a,b],i)=>{
      const u=tile(a).center,v=tile(b).center,tied=read.clash[i],sleeve=p.sleeves.includes(i);
      poly(arc(u,v,at),sleeve?gold:tied?red:ink,sleeve?3:1.45,null,tied);
      const mid=at(m.along(u,v,.5));
      if(sleeve) disk(g,mid.x,mid.y,tag*.48,gold,black,1.3);
      if(tied) {
        const w=tag*.59;
        for(const k of [1,-1]) line(g,mid.x-k*w,mid.y-w,mid.x+k*w,mid.y+w,red,1.9);
      }
    });
    for(const t of r.cells) {
      const q=at(t.center),id=t.id;
      const seal='AB'.includes(id[0])&&p.samples[+id[1]];
      const name=id==='C'?'心':id[0]==='S'?r.annex.labels[id][0]:id[0]==='A'?'甲':'乙';
      disk(g,q.x,q.y,tag,seal?'#326955':black,seal?light:ink,1.05);
      if(view.pose.cell===id) disk(g,q.x,q.y,tag+3,null,gold,1.7);
      text(q,name,seal?chalk:ink,min(fs,tag*1.42));
    }
  }
  function archive(d,view) {
    if(view.annex) return relay(d,view);
    const {g,arc,map,poly,S,fs,round,text}=d,p=view.mechanism;
    const at=map(S*.526),r=w.rooms.r4;
    const value=view.instrument.readings;
    for(const tile of r.cells) {
      const path=tile.outline.flatMap((v,i)=>arc(v,tile.outline[(i+1)%5],at,16));
      const dimmed=tile.id[0]==='b',num=+tile.id[1];
      const on=dimmed?value.flags[num]:p.levers[num];
      poly(path,dim,1,on?(dimmed?'#805b32':'#1e504a'):'#15282a');
      const q=at(tile.center);
      text(q,dimmed?'七':tile.id==='hub'?'总':c.names[num],on?chalk:ink,fs);
      if(tile.id===view.pose.cell) disk(g,q.x,q.y,fs*.81,null,light,1.5);
    }
    if(p.trip.length>=2) {
      const seq=p.trip.map(id=>at(w.navigation.getCell(r,id).center));
      poly(seq,gold,1.5,null,true);
    }
  }
  function rings(d,view) {
    const {g,W,H,cx,cy,S,fs,txt,map,round,poly}=d,r=view.instrument.readings,p=view.mechanism;
    if(view.done) {
      const y=H*.3;
      line(g,.08*W,y,.92*W,y,dim,2);
      const rho=k=>tanh(c.chainR*k/2);
      const sx=t=>.08*W+.84*W*t;
      for(let i=0;i<=3+p.stage;i++) {
        const x=sx(rho(i));
        round({x,y},4,light);txt(i===0?'井心':String(i),x,y-16,light);
      }
      line(g,sx(1),y-27,sx(1),y+20,red,1.5);
      const guess=c.beaconStops[p.stage][p.beacon];
      round({x:sx(guess),y},5,gold);
      const left=rho(3+p.stage),zoom=t=>.08*W+.84*W*(t-left)/(1-left);
      poly([{x:sx(left),y:y+10},{x:.08*W,y:H*.64}],dim,1,null,true);
      line(g,W*.08,H*.68,W*.92,H*.68,dim,2);
      for(const [i,t] of c.beaconStops[p.stage].entries()) {
        round({x:zoom(t),y:H*.68},i===p.beacon?6:4,i===p.beacon?gold:ink);
        txt(String(i+1),zoom(t),H*.68+18,i===p.beacon?gold:ink);
      }
      txt('放大镜 · 估好位置后试放',cx,H-14,ink);
      return;
    }
    const R=S*.44;
    for(let i=2;i>=0;i--) {
      const a=c.rings[i],radius=tanh(a.radius/2)*R,k=r.rings[i];
      disk(g,cx,cy,radius,null,dim,3);
      if(k.total>0) {
        g.beginPath();
        g.arc(cx,cy,radius,-PI/2,-PI/2+Math.PI*2*min(1,k.total/a.length));
        g.lineWidth=4;g.strokeStyle=k.ok?light:k.slack<0?red:gold;g.stroke();
      }
      if(p.measured[i]) for(let j=0;j<Math.round(a.length/c.link);j++) {
        const angle=2*PI*j/Math.round(a.length/c.link)-PI/2;
        const at=map(radius);d.stroke(at(m.polar(angle,.965)),at(m.polar(angle,1.045)),chalk,1);
      }
    }
    disk(g,cx,cy,R,null,'#49645d',.75);
    txt(r.held<0?'井':c.spoolNames[r.held],cx,cy,ink,fs+2);
  }
  function plans(d,view) {
    const {g,W,H,S,fs,cx,cy,map,txt,poly,round,stroke,arc}=d,p=view.mechanism,r=view.instrument.readings;
    if(view.done) {
      const at=map(S*.65);
      for(const [k,layer] of [c.collar,r.overlay].entries()) {
        const positions=layer.map(at);
        poly([...positions,positions[0]],k?gold:light,k?1.8:1.2,null,!!k);
        positions.forEach((q,i)=>bit(g,q.x,q.y,fs*(k?.36:.67),k?gold:light,i));
      }
      txt('底图',26,H-14,light);txt('覆片',W-26,H-14,gold);
      return;
    }
    const lineMode=p.view==='line',a=c.drawing;
    const at=map(min(W*.55,H*(lineMode?.68:1.12)),cx-(lineMode?.04:.03)*W,cy);
    const pos=q=>at(lineMode?m.klein(q):q);
    const wire=(a,b,color,size)=>lineMode?stroke(pos(a),pos(b),color,size):poly(arc(a,b,pos),color,size);
    wire(a.a,a.b,ink,1.8);
    wire(r.h,r.s,light,2);wire(r.s,a.q,light,2);
    if(!lineMode) {
      const v=m.bearing(r.h,a.b)-PI/2;
      const atH=pos(r.h),len=S*.15;
      // 金线是铰座切空间的拐尺，实际管线仍画成圆盘测地弧。
      const tip=(a,b)=>({x:atH.x+len*(a*cos(v)-b*sin(v)),y:atH.y-len*(a*sin(v)+b*cos(v))});
      poly([tip(.72,0),tip(0,0),tip(0,.72)],gold,1.7,null,true);
      poly([tip(.31,0),tip(.31,.31),tip(0,.31)],gold,1.25);
    }
    a.hinges.forEach((q,i)=>{
      const u=pos(q);round(u,i===p.hinge?5:3,i===p.hinge?gold:ink);
      txt(String(i+1),u.x,u.y-12,i===p.hinge?gold:ink);
    });
    a.studs.forEach((q,i)=>{
      const u=pos(q);round(u,i===p.stud?5:3,i===p.stud?gold:ink);
      txt(c.pegNames[i],u.x-3,u.y+15,i===p.stud?gold:ink);
    });
    const q=pos(a.q);round(q,4,light);txt('口',q.x-14,q.y,light);
    txt(lineMode?'直线图':'角尺图',13,H-17,ink,fs,'left');
  }
  function loop(d,view) {
    const {g,W,H,S,fs,txt,map,arc,poly}=d;
    const at=map(min(W*.58,S*.59),W/2,H*.39);
    for(const e of w.rooms.r7.walls) poly(arc(e.a,e.b,at),ink,2);
    for(const e of w.rooms.r7.portals.filter(p=>p.kind==='identification')) {
      poly(arc(e.a,e.b,at),gold,2,null,true);
      const q=at(e.foot);txt(e.id==='plus'?'前':'后',q.x+(e.id==='plus'?13:-13),q.y,gold);
    }
    const a=at(w.navigation.getObject(w.rooms.r7,'stamp').p);
    txt('环七',a.x,a.y,light);
    const state=view.mechanism;
    if(view.room==='r7') d.round(at(view.pose.p),4,light);
    const slips=view.instrument.readings;
    for(let i=0;i<3;i++) {
      const x=W*(.3+.2*i),y=H*.82;
      rect(g,x-16,y-15,32,30,'#294541');
      bit(g,x,y,7,slips.ready?chalk:dim,slips.ready?slips.marks[i]:null);
      if(slips.ready&&i===state.single) line(g,x-14,y+18,x+14,y+18,gold,2.5);
    }
  }
  const instruments=[sight,pent,needle,rail,archive,rings,plans,loop];
  function meter(canvas,view) {
    const d=prep(canvas);
    if(!d) return;
    instruments[view.chapter](d,view);
  }
  function plan(canvas,v,active,measureOnly=false) {
    const d=prep(canvas);if(!d) return [];
    const {g,W,H,cx,cy,S,fs,txt,poly,round,arc,map}=d,r=w.rooms[v.room];
    const rad=max(...r.cells.flatMap(t=>t.outline.map(p=>hypot(p.x,p.y))));
    const scale=S*.428/rad,at=map(scale);
    disk(g,cx,cy,scale*rad+15,null,haze);
    for(const e of r.walls) poly(arc(e.a,e.b,at,16),ink,e.also?1:2.6);
    for(const t of r.portals) poly(arc(t.a,t.b,at),t.kind==='aisle'?dim:gold,1.8,null,t.kind==='identification');
    for(const mark of r.marks) {
      if(mark.type==='circle') disk(g,cx,cy,tanh(mark.radius*.5)*scale,null,dim,1);
      else poly(arc(mark.a,mark.b,at),haze,1.6);
    }
    const hero=at(v.pose.p),a=v.pose.yaw;
    const hand=delta=>({x:hero.x+cos(a+delta)*19,y:hero.y-sin(a+delta)*19});
    const hit=[];
    const rr=max(8,min(13,S*.03));
    for(const [i,o] of (measureOnly?[]:v.objects).entries()) {
      const q=at(o.p);
      const col=o.id===active?gold:o.kind==='door'?(o.locked?dim:light):ink;
      disk(g,q.x,q.y,rr,black,col,1.45);
      txt(String(i+1),q.x,q.y,col,rr);
      hit.push({x:q.x,y:q.y,r:rr+5,id:o.id});
    }
    for(const leg of v.survey.legs) {
      for(const [a,b] of leg.segments) poly(arc(a,b,at),leg.cut?red:light,2,null,true);
    }
    if(measureOnly&&v.survey.aim) {
      const {p,yaw,candidates}=v.survey.aim,origin=at(p);
      for(const [j,way] of candidates.entries()) {
        for(const [a,b] of way.segments) poly(arc(a,b,at),j?'#a9bce2':way.cut?red:light,2.3,null,true);
      }
      const tip=(a,r)=>({x:origin.x+r*cos(a),y:origin.y-r*sin(a)});
      const length=min(50,S*.15);
      d.stroke(origin,tip(yaw,length),gold,2.6);
      for(const s of [1,-1]) d.stroke(tip(yaw,length),tip(yaw+.14*s,length*.76),gold,1.9);
      round(origin,3,gold);
    }
    if(!v.survey.hidden) v.survey.points.forEach((p,i)=>{
      const q=at(p);
      if(measureOnly) {
        disk(g,q.x,q.y,rr,black,gold,1.5);
        txt(w.field.letters[i],q.x,q.y,gold,fs);
      } else disk(g,q.x,q.y,rr+5,null,light,1);
    });
    poly([hero,hand(-.28),hand(.28)],gold,1,'#d9a34e8e');
    disk(g,hero.x,hero.y,rr+3,null,gold,1.3);
    return hit;
  }
  demo.diagrams=Object.freeze({meter,plan,prep});
})(globalThis);
