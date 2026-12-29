// 走查视口。墙与地面轨迹由真实交点投影，立式仪器用带深度裁剪的图例表示。
(function(root) {
  'use strict';
  const w=root.FP.world,m=w.survey,c=w.config,{optics:op,materials:mat}=w.demo;
  const {rect,grad,line,label,disk,glow,font}=mat;
  const {PI,max,min,abs,cos,sin,atan,sinh,tanh,ceil,floor}=Math;
  const inside=(a,lo,hi)=>max(lo,min(a,hi));
  function grid(r) {
    const lines=[],wide=r.quotient?7:r.ch===5||r.ch===4?2.8:2.2;
    const reach=r.quotient?1:wide;
    for(let i=-Math.ceil(wide*5);i<=Math.ceil(wide*5);i++) {
      const s=i*.2;
      lines.push([m.fermi(s,-reach),m.fermi(s,reach)]);
    }
    for(let j=-Math.ceil(reach*5);j<=Math.ceil(reach*5);j++) {
      const row=[];
      for(let i=-Math.ceil(wide*5);i<=Math.ceil(wide*5);i++) row.push(m.fermi(i*.2,j*.2));
      lines.push(row);
    }
    return lines;
  }
  function floorLines(g,cam,rows,alt,color,weight) {
    g.beginPath();
    for(const row of rows) {
      for(let i=1;i<row.length;i++) {
        const pts=op.stripe(cam,row[i-1],row[i],alt,row.length===2?24:3);
        if(!pts.length) continue;
        g.moveTo(pts[0].x,pts[0].y);
        for(let j=1;j<pts.length;j++) g.lineTo(pts[j].x,pts[j].y);
      }
    }
    g.strokeStyle=color;g.lineWidth=weight;g.stroke();
  }
  function deck(g,cam,r,mesh) {
    const {width:W,height:H,cy}=cam;
    const walls=mat.palettes[r.ch];
    rect(g,0,0,W,H,grad(g,0,0,0,H,[[0,'#0c1c1e'],[.26,'#314042'],[.42,'#07181a'],[.54,'#1c2929'],[.87,'#3d4943'],[1,'#273633']]));
    // 同一条纹理网格在等高面上的投影。Fermi 横纹用短弦描边。
    floorLines(g,cam,mesh,0,'#0a1516a0',1.35);
    floorLines(g,cam,mesh,r.ceiling,'#060f13a0',2.2);
    const hi=mesh.length/2;
    for(let i=0;i<mesh.length;i+=5) {
      if(i>=hi) continue;
      floorLines(g,cam,[mesh[i]],r.ceiling-.005,'#172322',5);
      floorLines(g,cam,[mesh[i]],r.ceiling-.012,'#53605a70',1.2);
    }
    // 设备上方横梁，只用在开敞的屋顶。
    if(r.kind==='main') {
      for(const t of [-.52,.52]) {
        const lane=[[],[]];
        const n=r.quotient?34:12;
        for(let i=-n;i<=n;i++) {
          lane[0].push(m.fermi(i*.2,t));
          lane[1].push(m.fermi(i*.2,t+.035));
        }
        floorLines(g,cam,lane,r.ceiling-.018,'#182422',4.5);
        floorLines(g,cam,lane,r.ceiling-.025,'#695e45',1.4);
      }
    }
    const glowPos=cam.project(m.zero,.002);
    if(glowPos&&glowPos.x>-W&&glowPos.x<2*W&&glowPos.y<2*H)
      glow(g,glowPos.x,glowPos.y,min(W,.68*glowPos.scale),'rgba(219,214,161,.14)');
    rect(g,0,cy-H*.14,W,H*.28,grad(g,0,cy-.14*H,0,cy+.14*H,[[0,'#05191b00'],[.5,'#091d1d'],[1,'#071c1f00']]));
  }
  function ringPath(center,radius,n=80,start=0,fraction=1) {
    return Array.from({length:n+1},(_,i)=>m.advance(center,start+2*PI*i/n*fraction,radius));
  }
  function marks(g,cam,r,view) {
    const bands={inlay:'#a59b7173',scale:'#e2c576bf',wire:'#85c5b2',chain:'#d7af6d',seam:'#dceae0bf',belt:'#9ab1ac'};
    const p=view.mechanism;
    for(const leg of view.survey.legs) {
      g.setLineDash([5,5]);
      floorLines(g,cam,leg.segments,.006,'#d4dcee',2);
      g.setLineDash([]);
    }
    if(!view.survey.hidden) for(const post of view.survey.points) floorLines(g,cam,[ringPath(post,.038,14)],.006,'#f3db86',3);
    for(const tile of r.quotient?[-2,-1,0,1,2]:[0]) {
      const moved=q=>tile?m.shift(q,tile*c.period):q;
      for(const mark of r.marks) {
        const pts=mark.type==='circle'?ringPath(moved(mark.center),mark.radius):[moved(mark.a),moved(mark.b)];
        if(mark.style==='belt') {
          const j=mark.link,sleeve=p.sleeves.includes(j),stuck=view.instrument.readings.clash[j];
          floorLines(g,cam,[pts],.001,'#0d1715',8);
          const tint=sleeve?'#efb769':stuck?'#ea8360':'#92b7af';
          if(stuck) g.setLineDash([7,4]);
          floorLines(g,cam,[pts],.002,tint,sleeve?4:2.3);
          g.setLineDash([]);
          continue;
        }
        floorLines(g,cam,[pts],.001,'#0c1919',5);
        floorLines(g,cam,[pts],.002,bands[mark.style],mark.style==='seam'?4:2.25);
      }
    }
    if(r.kind!=='main') return;
    const rails=[];
    if(r.ch===0) {
      const a=view.instrument.readings;
      rails.push([a.pins[0],a.blocked?a.rearHit:a.hit]);
      if(a.blocked) {
        g.setLineDash([5,5]);
        floorLines(g,cam,[[a.rearHit,a.hit]],.004,'#ffe6ad99',1.7);
        g.setLineDash([]);
      }
    }
    if(r.ch===1) {
      const ids=p.star?p.diagonal:p.path;
      const events=ids.map(i=>c.vertices[i]);
      if(events.length>=2) rails.push(events);
    }
    if(r.ch===2&&p.leg.length>=2) rails.push(p.leg.map(i=>c.pins[i]));
    if(r.ch===3) {
      for(const angle of view.instrument.readings.arms.map(a=>a.angle)) rails.push([m.radial(angle,-1.61),m.radial(angle,1.61)]);
      if(view.done) rails.push([m.zero,m.radial(view.instrument.readings.cup.angle,.85)]);
    }
    if(r.ch===4) {
      const ids=p.trip;
      for(let i=1;i<ids.length;i++) rails.push([ids[i-1],ids[i]].map(id=>w.navigation.getCell(r,id).center));
    }
    if(r.ch===5) {
      view.instrument.readings.rings.forEach((ring,i)=>{
        const fraction=min(1,ring.total/c.rings[i].length);
        if(fraction>0) {
          const start=m.bearing(m.zero,w.navigation.getObject(r,'ring'+i).p);
          rails.push(ringPath(m.zero,c.rings[i].radius,ceil(fraction*112),start,fraction));
        }
      });
    }
    if(r.ch===6) rails.push([view.instrument.readings.h,view.instrument.readings.s,c.drawing.q]);
    for(const path of rails) {
      floorLines(g,cam,[path],.003,'#874c20',5);
      floorLines(g,cam,[path],.004,'#ffdb8e',2.2);
    }
  }
  function paintColumns(g,cam,hits,materials) {
    g.imageSmoothingEnabled=true;
    let last=-1;
    for(let x=0;x<cam.width;x++) {
      const index=hits.index[x];
      if(index<0) continue;
      const wall=hits.images[index].wall, image=materials.get(wall.id),scale=hits.scale[x];
      const top=cam.cy+(c.eye-wall.height)*scale,span=wall.height*scale;
      const tx=inside(floor((hits.reverse[index]?1-hits.texel[x]:hits.texel[x])*image.width),0,image.width-1);
      g.drawImage(image,tx,0,1,image.height,x,top,1,span+.75);
      const level=inside(Math.round((.045+.10*hits.depth[x]**1.63)*58),0,57);
      if(level!==last) {last=level;g.fillStyle='rgba(8,24,26,'+level/58+')';}
      g.fillRect(x,top-.4,1,span+1);
    }
  }
  function objects(g,cam,hits,view,r,deviceMap,showTags) {
    const acc=[],click=[],cx=cam.cx,W=cam.width,H=cam.height;
    const p=cam.p;
    for(const o of view.objects) {
      const rep=r.quotient?[-2,-1,0,1,2]:[0];
      for(const tile of rep) {
        const at=tile?m.shift(o.p,c.period*tile):o.p;
        const pt=cam.project(at);
        if(!pt||pt.distance<.085||pt.distance>op.FAR) continue;
        if(pt.x<-.16*W||pt.x>W*1.16) continue;
        const tag=cam.project(at,o.kind==='door'?.275:.238);
        acc.push({o,tile,pt,at,tag});
      }
    }
    const markers=[];
    for(const {o,tile,pt,at,tag} of acc.sort((a,b)=>b.pt.distance-a.pt.distance)) {
      const d=pt.distance, xx=Math.round(pt.x);
      const actual=d<=hits.depth[inside(xx,0,W-1)]+.003;
      const fixture=!['door','inscription','seam'].includes(o.kind);
      let y=tag.y;
      if(fixture&&d>.105) {
        const bmp=deviceMap.get(o.id);
        const objHeight=o.kind==='pin'?.147:o.kind==='bin'?.27:.195;
        const hh=pt.scale*objHeight;
        const ww=2*cam.f*tanh(.35*objHeight)/sinh(d)*(1+((xx-cx)/cam.f)**2);
        const left=xx-ww*.5,top=pt.y-hh;
        // 实体墙按列遮挡图例。图例不参与碰撞，不会承担光路判定。
        if(ww>2&&hh>2&&top<H) {
          let seg=null;
          for(let x=max(0,floor(left)),last=min(W,ceil(left+ww));x<=last;x++) {
            if(x<last&&d<=hits.depth[x]+.003) {
              if(seg===null) seg=x;
            } else if(seg!==null) {
              g.save();
              g.beginPath();g.rect(seg,0,x-seg,H);g.clip();
              g.fillStyle='#08161194';g.beginPath();g.ellipse(xx,pt.y,ww*.66,hh*.076,0,0,PI*2);g.fill();
              g.globalAlpha=inside(1-.09*d**1.5,.19,1);
              g.drawImage(bmp,left,top,ww,hh);
              if(o.kind==='pin'||o.id==='lamp') glow(g,xx,top+hh*.34,ww*.64,'#f3d37b4d');
              g.restore();
              seg=null;
            }
          }
          y=top-16;
          if(!tile&&actual&&xx>=0&&xx<=W) click.push({id:o.id,x:xx,y:top+hh/2,w:ww,h:hh});
        }
      } else if(o.kind==='seam'&&actual) {
        const k=cam.project(at,.25);
        line(g,k.x,k.y,k.x,pt.y,'#94cfc29c',2);
        disk(g,k.x,k.y,5,'#d9deae');glow(g,k.x,k.y,18,'#93efdf9e');
      }
      if(tile||!actual||xx<3||xx>W-3||!showTags) continue;
      if(!o.verbs.length&&o.kind!=='door') continue;
      markers.push({o,x:xx,y,d});
    }
    const boxes=[];
    const fs=inside(W/76,12,15);
    for(const marker of markers.sort((a,b)=>a.d-b.d)) {
      const {o,d}=marker;
      let text=o.name.replace('去往 · ','→ ').replace('回程 · ','← ').replace('暗门 · ','');
      if(o.kind==='bin'&&!o.near) text='七';
      if(text.length>10&&W<720) text=text.slice(0,9)+'…';
      const bright=!!o.verbs.length&&!o.locked;
      const col=o.locked?'#e1b875':o.collected?'#b5c5bf':o.kind==='door'?'#9ce2cb':'#ede2bd';
      g.font='500 '+fs+'px '+font;
      const ww=Math.ceil(g.measureText(text).width+24),h=fs+13;
      const x=inside(marker.x,ww/2+7,W-ww/2-7);
      const y=inside(marker.y,44,H-74);
      const options=[0,-h-5,h+5,-2*h-9];
      const off=options.find(off=>y+off>24&&y+off<H-40&&boxes.every(b=>abs(x-b.x)>(ww+b.w)/2+6||abs(y+off-b.y)>h+4));
      if(off===undefined) continue;
      const v=y+off;
      if(abs(v-marker.y)>9) line(g,x,v,marker.x,inside(marker.y,34,H-60),'#e0d1aa64',1);
      rect(g,x-ww/2,v-h/2,ww,h,'#0c1b1eda');
      rect(g,x-ww/2,v-h/2,2,h,col);
      label(g,text,x+1,v,col,fs,font,bright?600:400);
      const slot={id:o.id,x,y:v,w:ww,h};boxes.push(slot);click.push(slot);
    }
    return click.reverse();
  }

  function createScene(el) {
    const g=el.getContext('2d',{alpha:false}),grain=mat.grain();
    let key='',walls=new Map(),devices=new Map(),deviceKeys=new Map(),wallData,mesh,areas=[];
    function draw(view,showTags=true) {
      const box=el.getBoundingClientRect();
      const ratio=min(1.5,window.devicePixelRatio||1,1420/max(1,box.width));
      const W=max(1,Math.round(box.width*ratio)),H=max(1,Math.round(box.height*ratio));
      if(W<5||H<5) return;
      if(el.width!==W||el.height!==H) {el.width=W;el.height=H;}
      const r=w.rooms[view.room],id=r.id+'-'+view.done+'-'+view.opened+'-'+view.inventory.length;
      if(id!==key) {
        walls=new Map(r.walls.map(e=>[e.id,mat.wall(r,e,view.objects)]));
        devices.clear();deviceKeys.clear();
        wallData=op.wallImages(r);mesh=grid(r);key=id;
      }
      for(const o of view.objects) {
        const signature=w.demo.fixtures?.key(o,r,view)??'base';
        if(deviceKeys.get(o.id)===signature) continue;
        devices.set(o.id,w.demo.fixtures?.device(o,r,view)??mat.device(o,r,view.done));
        deviceKeys.set(o.id,signature);
      }
      const angle=2*atan(inside(.64*W/H,.63,1.08));
      const cam=op.camera(view.pose.p,view.pose.yaw,W,H,angle);
      const hits=op.cast(cam,wallData);
      deck(g,cam,r,mesh);marks(g,cam,r,view);
      paintColumns(g,cam,hits,walls);
      const vignette=g.createRadialGradient(W*.5,H*.44,0,W*.5,H*.44,Math.hypot(W,H)*.61);
      vignette.addColorStop(0,'#00141400');vignette.addColorStop(.58,'#0925241d');vignette.addColorStop(1,'#020b0ccf');
      rect(g,0,0,W,H,vignette);
      rect(g,0,0,W,H,g.createPattern(grain,'repeat'));
      areas=objects(g,cam,hits,view,r,devices,showTags);
      if(showTags) {
        disk(g,cam.cx,cam.cy,2,'#e6e9cf88','#162220bf',1);
        line(g,cam.cx-12,cam.cy,cam.cx-5,cam.cy,'#efeed48f',1);
        line(g,cam.cx+5,cam.cy,cam.cx+12,cam.cy,'#efeed48f',1);
      }
    }
    function pick(clientX,clientY) {
      const b=el.getBoundingClientRect(),x=(clientX-b.left)*el.width/b.width,y=(clientY-b.top)*el.height/b.height;
      return areas.find(t=>Math.abs(x-t.x)<=t.w/2+4&&Math.abs(y-t.y)<=t.h/2+4)?.id;
    }
    return {draw,pick};
  }
  w.demo.createScene=createScene;
})(globalThis);
