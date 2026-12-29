// 走查用的本地材质。只绘制墙面、标牌和器件图例，不需要图片、字体或网络服务。
(function(root) {
  'use strict';
  const w=root.FP.world,m=w.survey,demo=w.demo;
  const palettes=[
    ['#a39f85','#345655','#f6da8e'],['#b19473','#733c2c','#ffd690'],
    ['#819799','#234550','#b4e4db'],['#939f92','#2a504a','#e9dfaa'],
    ['#9a8a6b','#4c483a','#ffcc79'],['#78959b','#174559','#9bd9e4'],
    ['#a1b1a6','#305357','#e4efc6'],['#ad9d87','#4a403a','#ffdb9c']
  ];
  const font='"Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif';
  const serif='"STSong","SimSun","Songti SC",serif';
  function rng(seed) {
    let n=seed;
    return ()=>{ n=(Math.imul(n,1664525)+1013904223)>>>0; return n/4294967296; };
  }
  function make(width,height) {
    const el=document.createElement('canvas');el.width=width;el.height=height;
    return el.getContext('2d');
  }
  function rect(g,x,y,width,height,style) {
    g.fillStyle=style;g.fillRect(x,y,width,height);
  }
  function line(g,x,y,endX,endY,color,weight=1) {
    g.strokeStyle=color;g.lineWidth=weight;g.beginPath();g.moveTo(x,y);g.lineTo(endX,endY);g.stroke();
  }
  function grad(g,x,y,X,Y,stops) {
    const grd=g.createLinearGradient(x,y,X,Y);
    for(const [pos,col] of stops) grd.addColorStop(pos,col);
    return grd;
  }
  function label(g,str,x,y,style,size,face=font,bold=600,align='center') {
    g.font=bold+' '+size+'px '+face;
    g.fillStyle=style;g.textAlign=align;g.textBaseline='middle';g.fillText(str,x,y);
  }
  function disk(g,x,y,radius,fill,stroke,width=1) {
    g.beginPath();g.arc(x,y,radius,0,Math.PI*2);
    if(fill) {g.fillStyle=fill;g.fill();}
    if(stroke) {g.strokeStyle=stroke;g.lineWidth=width;g.stroke();}
  }
  function glow(g,x,y,radius,core) {
    const grd=g.createRadialGradient(x,y,0,x,y,radius);
    grd.addColorStop(0,core);grd.addColorStop(1,'rgba(246,220,147,0)');
    rect(g,x-radius,y-radius,2*radius,2*radius,grd);
  }
  function door(g,r,x,span,obj,palette) {
    const accessible=!obj.locked;
    const paint=accessible?'#4a7469':'#484f48';
    const signal=accessible?'#bff2c8':'#e4ad61';
    const phr=obj.id==='back'||obj.id==='return'?'回 程':obj.id==='hatch'?'夹 层':obj.id==='spur'?'廊 七':'通 行';
    g.save();g.translate(x,0);g.scale(span/142,1);
    rect(g,-80,80,160,243,'#121f20');
    rect(g,-78,82,156,241,'#534f41');
    rect(g,-75,85,150,238,'#192a2b');
    rect(g,-69,91,138,231,'#0b1416');
    for(const s of [-1,1]) {
      const l=s===-1?-66:1;
      rect(g,l,93,65,229,paint);
      rect(g,l+4,97,56,218,'#1a2927');
      rect(g,l+6,100,52,212,paint);
      rect(g,l+9,123,46,45,'#111c1c');
      rect(g,l+11,125,42,41,grad(g,0,125,0,166,[[0,'#182b2c'],[1,accessible?'#759588':'#394747']]));
      for(let u=0;u<3;u++) rect(g,l+20+u*11,123,2,45,'#141e1d');
      for(let t=0;t<4;t++) rect(g,l+12,266+t*6,40,3,'#192728');
      rect(g,l+(s<0?51:8),196,6,38,'#b3a07b');
      rect(g,l+(s<0?52:9),197,2,36,'#e6c796');
    }
    rect(g,-53,61,106,26,'#1f3130');
    label(g,phr,0,74,'#f2e9c9',15);
    rect(g,-16,50,32,8,'#102324');rect(g,-13,52,26,4,signal);
    glow(g,0,56,33,accessible?'#8bffcf66':'#ffbc5677');
    rect(g,-79,315,158,6,'#c5a96a');
    if(!accessible) {
      rect(g,-55,189,110,10,'#292c27');rect(g,-54,191,108,4,'#bfa674');
      rect(g,-10,187,20,16,'#29291f');disk(g,0,194,3,signal);
    }
    g.restore();
  }
  function wall(room,e,objects) {
    const length=m.distance(e.a,e.b),W=Math.max(64,Math.min(1900,Math.round(length*595))),H=320;
    const g=make(W,H),i=+e.id.slice(5),pr=rng(381*room.ch+17*i+7);
    const palette=palettes[room.ch],[plaster,dado,accent]=palette;
    rect(g,0,0,W,H,plaster);
    rect(g,0,171,W,150,dado);
    for(let j=0;j<40;j++) {
      const x=pr()*W,y=pr()*290;
      rect(g,x,y,1+pr()*W*.22,6+pr()*120,pr()>.58?'#fff7d006':'#101f2209');
    }
    for(let j=0;j<180;j++) {
      const x=pr()*W;
      rect(g,x,pr()>.4?4:167,1+pr()*2,pr()**3*124,'rgba(35,45,41,'+(.01+pr()*.1)+')');
    }
    for(let x=0;x<W;x+=Math.max(68,W/Math.round(W/130))) {
      rect(g,x,0,2,320,'#1a272631');rect(g,x+2,1,1,315,'#f1f4d325');
      for(const y of [39,152,187,282]) {
        disk(g,x+8,y,2.3,'#22322e83');disk(g,x+8,y-1,1,'#e8c89377');
      }
    }
    for(let i=0;i<W*5;i++) {
      const b=pr();
      rect(g,pr()*W,pr()*H,pr()*2+1,pr()+.5,b<.5?'#00141e0e':'#ffffdf0e');
    }
    rect(g,0,0,W,20,'#1f302f');rect(g,0,17,W,7,'#3a433e');
    rect(g,0,163,W,4,'#243938');rect(g,0,168,W,2,'#c1b181');rect(g,0,173,W,2,'#192d2d');
    rect(g,0,199,W,1,'#aac1af66');rect(g,0,203,W,2,'#d4d0acaa');
    rect(g,0,290,W,30,'#192a2a');rect(g,0,293,W,1,'#819486');
    rect(g,0,298,W,6,'#3c4c43');rect(g,0,302,W,2,'#292e27');
    for(const x of [0,W-11]) {
      rect(g,x,0,11,H,'#172b2c');rect(g,x+2,8,7,H-11,'#435049');
      rect(g,x+2,8,1,H-11,'#998e72');
    }
    const mid=W/2;
    const doors=room.portals.filter(p=>p.wall===e.id);
    const plaque=room.id==='r0'&&e.side===0;
    if(plaque) {
      const x=mid-149;
      rect(g,x-4,65,306,173,'#424739');
      rect(g,x,69,298,165,'#b5ad8d');
      rect(g,x+5,74,288,155,'#c9c19d');
      w.story.inscription.forEach((s,j)=>label(g,['Ⅰ','Ⅱ','Ⅲ','Ⅳ'][j]+'　'+s,x+13,92+26*j,'#342f25',14,serif,600,'left'));
      for(let j=0;j<92;j++) {
        const rx=x+15+pr()*262;
        line(g,rx,197+pr()*15,rx+6,192+pr()*15,pr()>.55?'#6f715f':'#ded2a7',pr()*3.2+.8);
      }
    } else if(!doors.length&&W>108) {
      const code=room.id==='relay'?room.annex.labels[e.cell].slice(-1):room.id==='r4'?'七':room.kind==='vault'?'副':String(room.ch).padStart(2,'0');
      label(g,code,mid,117,'#2439358c',W>215?51:35,serif,800);
      label(g,room.id==='relay'?'传 印  /  '+room.annex.labels[e.cell]:room.id==='r4'?'分 格 库':room.id==='r1'?'木 作  /  巡 尺':'回 水 岭  /  '+String(i+1).padStart(2,'0'),mid,151,'#233530b0',10);
      if(W>270&&room.ch!==4) {
        for(const x of [30,W-111]) {
          for(let j=0;j<5;j++) rect(g,x,91+6*j,76,3,'#12262970');
        }
      }
    }
    for(const p of doors) {
      const o=objects.find(y=>y.id===p.id);
      const x=(1-m.distance(e.a,p.foot)/length)*W;
      door(g,room,x,.22/length*W,o,palette);
    }
    // 横向金属管、带箍、壁灯均画在真实墙程上。
    for(const y of [28,36]) {
      rect(g,0,y,W,7,'#26322f');rect(g,0,y+1,W,3,'#6b6b55');rect(g,0,y+1,W,1,'#9b9479');
    }
    for(let x=27;x<W;x+=148) rect(g,x,26,4,19,'#243131');
    const light=W>110&&(i%3!==1||doors.length);
    if(light) {
      const sw=Math.min(152,W*.60);
      rect(g,mid-sw/2-6,39,sw+12,13,'#182928');rect(g,mid-sw/2,43,sw,6,accent);
      glow(g,mid,51,110,'#ffe3a745');
      rect(g,mid-sw/2,44,sw,2,'#fff8dd');
    }
    rect(g,0,0,W,H,grad(g,0,0,0,H,[[0,'#00171bcc'],[.148,'#00232a00'],[.58,'#00191b24'],[1,'#061c21a1']]));
    rect(g,0,0,W,H,grad(g,0,0,W,0,[[0,'#02181abb'],[.11,'#06161626'],[.42,'#06161607'],[.84,'#181d1609'],[1,'#061615af']]));
    return g.canvas;
  }
  function device(o,room,on=false) {
    const g=make(160,224),accent=palettes[room.ch][2],small=o.kind==='pin';
    const page=['secret','artifact','inscription'].includes(o.kind);
    const dark='#142524',gold='#b48d58',ivory='#e6dfbf',cyan='#87cbc0';
    if(page) {
      rect(g,35,70,92,149,dark);rect(g,40,71,79,141,'#586457');
      rect(g,19,42,122,105,'#1c2b27');rect(g,23,45,114,99,'#9e8358');
      rect(g,31,50,98,87,o.collected?'#a2aa92':'#f1deb0');
      rect(g,67,42,26,13,'#4a4b3d');
      for(let j=0;j<5;j++) rect(g,42,74+9*j,j===4?39:66,2,'#75644e');
      label(g,o.kind==='secret'?'存 根':'副 本',79,63,'#6d422f',10);
      disk(g,101,116,13,null,'#904f3c',2);
      rect(g,23,211,114,10,dark);
      return g.canvas;
    }
    rect(g,17,207,126,16,dark);rect(g,22,204,116,8,'#706d57');
    rect(g,43,104,74,100,dark);rect(g,50,105,58,99,'#334c44');
    rect(g,53,105,6,99,'#718073');rect(g,91,105,11,99,'#283c37');
    for(let i=0;i<3;i++) rect(g,67,178+5*i,26,2,'#122726');
    const wire=room.ch===2||room.ch===1;
    if(o.kind==='bin') {
      for(let x=22;x<=100;x+=77) rect(g,x,23,39,177,'#303b34');
      for(let y=30;y<187;y+=42) {
        rect(g,17,y,126,40,'#1b2924');rect(g,22,y+4,116,34,'#5e6251');
        rect(g,54,y+11,52,17,dark);rect(g,59,y+13,42,13,ivory);
        label(g,'七',80,y+20,'#664733',11);
      }
    } else if(wire||o.id==='lamp'||o.id==='cup'||o.id==='brake') {
      rect(g,24,108,112,23,dark);rect(g,10,118,140,10,gold);
      disk(g,80,77,57,dark,'#6c755e',4);disk(g,80,77,47,'#2f453d',gold,5);
      disk(g,80,77,38,'#0c2325','#a9a073',2);
      for(let j=0;j<24;j++) {
        const a=j*Math.PI/12;
        line(g,80+31*Math.cos(a),77+31*Math.sin(a),80+37*Math.cos(a),77+37*Math.sin(a),ivory,1);
      }
      if(o.id==='lamp') {
        disk(g,80,77,25,accent);glow(g,80,77,66,'#ffec9ed9');
      } else {
        const tag=o.name.split('·').at(-1).trim();
        label(g,tag.length<=2?tag:'＋',80,79,ivory,26,serif);
      }
    } else {
      rect(g,11,53,138,94,'#101e1e');
      rect(g,16,49,128,92,'#697562');rect(g,20,54,119,81,'#284640');
      rect(g,27,63,106,40,dark);rect(g,30,66,100,34,'#cab887');
      const text=o.name.split('·')[0].trim();
      label(g,text.substring(0,4),80,84,dark,17,serif);
      rect(g,34,113,70,10,'#0f211d');
      rect(g,59,103,9,20,'#7d6243');disk(g,63,105,11,'#ad5836','#713921',2);
      disk(g,120,118,5,accent);
    }
    rect(g,41,143,78,13,'#132725');
    rect(g,47,146,66,5,on?cyan:accent);
    glow(g,80,148,45,on?'#80fff557':'#ffe69d45');
    return g.canvas;
  }
  function grain() {
    const g=make(170,170),im=g.createImageData(170,170),random=rng(301);
    for(let i=0;i<im.data.length;i+=4) {
      const a=random();const value=a>.5?255:0;
      im.data[i]=im.data[i+1]=im.data[i+2]=value;
      im.data[i+3]=Math.abs(a-.5)*12;
    }
    g.putImageData(im,0,0);return g.canvas;
  }
  demo.materials=Object.freeze({wall,device,grain,font,serif,rect,line,label,grad,disk,glow,palettes});
})(globalThis);
