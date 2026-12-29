// 回水岭走查用的器件图例。每块小板都以底脚为基准，光从左上角照进来。
// 图例只读器械的现状。数值标尺仍由夹板提供，空间位置由现场投影决定。
(function(root) {
  'use strict';
  const w=root.FP.world, demo=w.demo, m=w.survey, c=w.config;
  const {rect,grad,line,label,disk,glow,serif}=demo.materials;
  const {PI,sin,cos,round,tanh,abs,min,max}=Math, tau=2*PI;
  const coal='#0b191a',iron='#243638',blue='#315158',green='#49716c',edge='#80958a',
    vellum='#e8d9ab',chalk='#ffefc6',brass='#ba8b50',gold='#f5cc7b',rust='#865432',
    blackRed='#5a2920',red='#b5482c',mint='#a6e3cb',cream='#fff3d0';
  const metal=[iron,'#53746f','#39615c','#263d3f',coal];
  const bronze=['#704227','#dbac61','#ad8148','#865638','#492f25'];
  const bone=['#a2926f','#e5dab7','#f9ebc6','#cfc194','#998164'];
  const tint=(g,x,y,w,h,colors)=>grad(g,x,y,x+w,y+h,colors.map((k,i)=>[i/(colors.length-1),k]));
  function finish(g,fill,stroke,weight) {
    if(fill) {g.fillStyle=fill;g.fill();}
    if(stroke) {g.strokeStyle=stroke;g.lineWidth=weight;g.stroke();}
  }
  function path(g,points,fill,stroke=coal,weight=2) {
    g.beginPath();g.moveTo(...points[0]);
    for(const p of points.slice(1)) g.lineTo(...p);
    if(fill) g.closePath();
    finish(g,fill,stroke,weight);
  }
  function oval(g,x,y,rx,ry,fill,stroke=coal,width=2) {
    g.beginPath();g.ellipse(x,y,rx,ry,0,0,tau);finish(g,fill,stroke,width);
  }
  function arc(g,x,y,r,start,end,color,width=2) {
    g.beginPath();g.arc(x,y,r,start,end);finish(g,null,color,width);
  }
  // 固定位置的细刮痕。换档时，壳上的旧伤应当留在原处。
  function wear(g,x,y,width,height) {
    const count=min(14,Math.floor(width*height/124));
    for(let i=0;i<count;i++) {
      const x0=x+(i*(47+i*11)+13+y)%(width-4),y0=y+(i*(19+i*13)+4+x)%(height-2);
      const x1=x0+2+i%3,y1=y0+(i%2?1:-1);
      line(g,x0,y0,x1,y1,'#45220f73',1.4);
      line(g,x0,y0+1,x1,y1+1,'#ffedba69',.9);
    }
  }
  // 铸件的翻边、旧铜圆杆、漆面裂口。短边在缩小后仍要看得出明暗。
  function casting(g,x,y,width,height,paint=metal,cut=4) {
    const u=x+width,t=y+height,d=min(cut,height/3,width/3);
    path(g,[[x+d,y],[u-d,y],[u,y+d],[u,t-d],[u-d,t],[x+d,t],[x,t-d],[x,y+d]],
      tint(g,x,y,width,0,paint),coal,2.5);
    line(g,x+d,y+1.5,u-d,y+1.5,'#ffefbf88',1.6);
    line(g,x+d,t-2,u-d,t-2,'#10151788',2);
    if(height>20&&width>=12) {
      line(g,x+2.5,y+d,x+2.5,t-d,'#d6e2b960',1.6);
      line(g,u-2.5,y+d,u-2.5,t-d,'#17282599',1.5);
    }
    if(width>=18&&height>=15) wear(g,x+4,y+4,width-8,height-8);
    if(width>36) {
      line(g,x+width*.21,y+1,x+width*.29,y+1,'#533629ae',2);
      line(g,x+width*.71,y+3,x+width*.75,y+2,'#fbe4b980',1);
    }
  }
  function pipe(g,x1,y1,x2,y2,size=9,color=brass,light=gold) {
    line(g,x1,y1,x2,y2,coal,size+4);
    line(g,x1,y1,x2,y2,color,size);
    line(g,x1-size*.18,y1-size*.18,x2-size*.18,y2-size*.18,light,max(1,size*.22));
  }
  function screw(g,x,y,size=3.2) {
    disk(g,x,y,size,brass,coal,1);
    arc(g,x,y,size*.75,.05*PI,.76*PI,rust,1.2);
    line(g,x-size*.65,y,x,y-size*.65,chalk,1);
    line(g,x-size*.55,y+size*.45,x+size*.55,y-size*.45,'#574630',1.2);
  }
  function badge(g,x,y,word,size=17,color=coal) {
    label(g,word,x,y,color,size,serif,800);
  }
  function feet(g,width=114) {
    const x=80-width/2;
    rect(g,x+5,213,width-10,10,coal);
    casting(g,x+6,197,width-12,13);
    casting(g,x,206,width,14,metal,5);
    for(const px of [x+13,147-x]) screw(g,px,212);
    line(g,x+18,215,x+width-18,215,'#121f24ab',1.5);
  }
  function pier(g,top=115,width=40) {
    const x=80-width/2;
    casting(g,x,top,width,202-top);
    rect(g,x+6,top+7,3,184-top,'#a4b3a166');
    for(let i=0;i<3;i++) rect(g,x+width*.38,180+5*i,width*.41,2,coal);
    casting(g,x-6,189,width+12,12,bronze,3);
    feet(g);
  }
  function dial(g,x,y,r,face=coal) {
    disk(g,x,y+3,r,coal,coal,3);
    disk(g,x,y,r,tint(g,x-r,y-r,2*r,2*r,[edge,green,iron,coal]),coal,3);
    arc(g,x,y,r-2,-PI*.92,-PI*.28,'#c7cead',1.7);
    disk(g,x,y,r-6,tint(g,x-r,y,r*2,0,bronze),coal,1.5);
    disk(g,x,y,r-11,face,'#493825',2);
    arc(g,x,y,r-9,.21*PI,.93*PI,gold,1.5);
    for(const a of [.04,.15,.47,.67,1.04,1.38,1.44,1.79]) {
      const angle=a*PI;
      arc(g,x,y,r-4,angle,angle+.067,'#120d10a1',1.6);
      arc(g,x,y,r-5,angle,angle+.035,'#ffefbd9b',1.1);
    }
  }
  function ticks(g,x,y,r,count,color=brass) {
    for(let i=0;i<count;i++) {
      const a=tau*i/count,major=i%(count/4)===0;
      const d=r-(major?9:4);
      line(g,x+d*cos(a),y+d*sin(a),x+r*cos(a),y+r*sin(a),color,major?2.5:1.4);
    }
  }
  function page(g,x,y,width,height,used=false) {
    const r=x+width,b=y+height;
    path(g,[[x,y],[r,y],[r,b-7],[r-8,b],[x,b]],
      tint(g,x,y,0,height,used?['#c1b79a','#857e64']:['#cbb38b',cream,vellum]),'#614d34',1.6);
    path(g,[[r-8,b],[r-8,b-8],[r,b-7]],'#b8a277',null);
  }
  function mark(g,x,y,size,shape,color) {
    if(shape===0) disk(g,x,y,size,null,color,3.6);
    if(shape===1) {
      g.strokeStyle=color;g.lineWidth=3.6;
      g.strokeRect(x-size,y-size,2*size,2*size);
    }
    if(shape===2) path(g,[[x,y-size*1.15],[x+size,y+size*.8],[x-size,y+size*.8],[x,y-size*1.15]],null,color,3.6);
  }

  // 入口校线厅。挡光时靶上的空圈是延长线留影，实光才点亮白芯。
  function lamp(g) {
    pier(g);
    for(const side of [-1,1]) {
      const x=80+side*49,u=x+side*25;
      path(g,[[x,49],[u,26],[u,117],[x,105]],green);
      line(g,u-side*3,33,u-side*3,112,edge,2);
      casting(g,x-7,63,14,84,bronze);
    }
    casting(g,20,135,120,18);
    path(g,[[18,50],[35,14],[125,14],[142,50]],blue);
    line(g,37,17,123,17,edge,3);
    dial(g,80,77,58);
    disk(g,80,77,41,tint(g,50,45,55,60,['#fdd791','#a36a35',blackRed]),coal,3);
    disk(g,80,77,31,'#513522',gold,2);
    disk(g,80,77,22,cream,brass,2);
    for(let i=-2;i<=2;i++) {
      const y=77+i*11,r=Math.sqrt(38*38-(y-77)**2);
      line(g,80-r,y,80+r,y,'#5e422da0',1.7);
    }
    glow(g,80,77,68,'#ffc55a91');
    disk(g,80,77,11,'#fffce5');
    for(const x of [30,130]) screw(g,x,143);
  }
  function aperture(g,rear,step,beam,blocked) {
    const y=85-step*8;
    feet(g,118);
    rect(g,39,21,83,135,rear?iron:'#263d3f');
    if(rear) for(let k=0;k<15;k++) rect(g,42,27+8*k,76,1,'#81958c51');
    for(const x of [33,127]) {
      casting(g,x-8,14,16,190,rear?metal:bronze);
      for(let t=-4;t<=4;t++) line(g,x-6,85+8*t,x+(t?0:5),85+8*t,coal,1.8);
    }
    casting(g,18,9,124,16,rear?metal:bronze);
    casting(g,27,152,106,38);
    rect(g,50,156,60,29,coal);
    badge(g,80,171,rear?'后':'前',23,vellum);
    // 滑块的孔轴和入射光共用同一刻度。
    casting(g,40,y-19,80,38,rear?bronze:metal,6);
    for(const x of [23,116]) {
      casting(g,x,y-12,21,24);
      screw(g,x+10,y,4);
    }
    disk(g,80,y,24,iron,coal,3);
    disk(g,80,y,18,brass,cream,1.3);
    disk(g,80,y,12,coal,rust,2);
    if(rear&&blocked) {
      const hit=85-beam;
      line(g,58,hit,102,hit,'#e1b770',1.6);
      disk(g,80,hit,6,gold,blackRed,2);
      glow(g,80,hit,18,'#ffc65bb3');
    } else {
      disk(g,80,y,8,cream);
      glow(g,80,y,26,'#ffce6cad');
    }
  }
  function target(g,hit,blocked) {
    pier(g);
    casting(g,10,12,140,144);
    page(g,18,20,124,127);
    for(const x of [23,136]) screw(g,x,25);
    for(const r of [51,33,15]) disk(g,80,84,r,null,red,r===33?6:2.5);
    line(g,22,84,138,84,blackRed,1.4);line(g,80,28,80,140,blackRed,1.4);
    const y=84-hit;
    disk(g,80,y,9,blocked?null:gold,coal,2.4);
    if(!blocked) {glow(g,80,y,26,'#fff2a8dc');disk(g,80,y,6,'#fffef7');}
    casting(g,46,149,68,22,bronze);
    for(let i=0;i<8;i++) rect(g,58+6*i,152,2,14,rust);
  }
  function knot(g,step,locked) {
    pier(g,99);
    const x=80+step*10;
    for(const t of [20,140]) {
      pipe(g,t,51,t,123,10,green,edge);
      disk(g,t,50,10,brass,coal,2);disk(g,t,50,5,coal);
      pipe(g,t,50,x,72,3,vellum,cream);
    }
    casting(g,10,112,140,22);
    pipe(g,17,82,143,82,7);
    casting(g,x-12,60,24,44,bronze);
    disk(g,x,78,10,locked?mint:coal,rust,2);
    arc(g,x,61,12,PI,2*PI,brass,5);
  }

  // 直角工间。角字只出现在各自的座上，首扣挂有一圈绳结。
  function square(g,gear,star) {
    pier(g,116,52);
    casting(g,17,124,126,25);
    const end=35+round(101*c.gauges[gear]/c.gauges[1]);
    casting(g,23,23,25,115,bronze);
    casting(g,30,107,end-30,21,bronze);
    line(g,27,26,27,107,cream,2.2);
    for(let y=34;y<105;y+=6) rect(g,46-((y-34)%24?6:12),y,(y-34)%24?6:12,2,coal);
    for(let x=54;x<end-4;x+=6) rect(g,x,108,2,(x-54)%24?6:12,coal);
    casting(g,end-8,100,12,35,metal,2);
    path(g,[[48,51],[48,107],[104,107],[92,95],[60,63]],green);
    path(g,[[60,80],[60,96],[77,96]],coal);
    for(const a of [[36,35],[36,118],[92,117]]) screw(g,...a);
    if(star) {
      pipe(g,83,92,107,67,8,green,edge);
      disk(g,107,67,11,brass,coal,2);
      screw(g,107,67,5);
      for(let r=26;r>=12;r-=5) oval(g,107,67,r,r+3,null,gold,3);
      line(g,98,39,98,55,iron,5);
      line(g,97,40,97,54,mint,1.4);
      path(g,[[83,57],[74,65],[82,79],[103,92]],null,brass,3);
    }
  }
  function corner(g,letter,pressed,first,last,star) {
    pier(g,121,56);
    casting(g,37,35,86,118,metal,8);
    casting(g,17,119,126,26,bronze);
    casting(g,27,21,106,15);
    rect(g,47,43,66,65,coal);
    rect(g,51,46,58,56,pressed?(star?gold:mint):vellum);
    badge(g,80,76,letter,42);
    for(const x of [32,128]) screw(g,x,132,5);
    const y=pressed?131:151;
    if(first) {
      oval(g,66,162,15,16,null,gold,4);
      oval(g,94,162,15,16,null,brass,4);
    }
    casting(g,69,112,22,y-90);
    disk(g,80,y,18,iron,coal,2.5);
    disk(g,80,y,12,pressed?(star?gold:mint):rust,brass,2);
    if(last) {
      path(g,[[66,11],[94,11],[80,28]],gold);
      glow(g,80,y,30,'#f5cf7499');
    }
  }

  // 陀螺室。中座只留回座时的针迹，离座中的针车以带轴耳的铜套表示。
  function gyro(g,steps,away,previous) {
    const repeat=previous!==null;
    pier(g,124,50);
    for(const x of [19,141]) {
      casting(g,x-6,74,12,78,bronze);
      screw(g,x,77,5);
    }
    casting(g,13,135,134,15);
    dial(g,80,76,64,repeat?'#203e3c':'#142829');
    ticks(g,80,76,48,24,vellum);
    if(repeat) {
      const notch=previous*PI/12;
      line(g,80-61*sin(notch),76-61*cos(notch),80-50*sin(notch),76-50*cos(notch),gold,4);
    }
    const a=steps*PI/12,at=(r,d=0)=>[80-r*sin(a)+d*cos(a),76-r*cos(a)-d*sin(a)];
    if(away) {
      for(let i=8;i<40;i+=7) line(g,...at(i),...at(i+3),vellum,2.5);
    } else {
      path(g,[at(43),at(-7,8),at(-20),at(-7,-8)],repeat?mint:gold,coal,2);
      path(g,[at(43),at(-7,8),at(-20)],'#75442f',null);
    }
    disk(g,80,76,10,away?coal:brass,edge,2);
    if(!away) screw(g,80,76,5);
    casting(g,49,150,62,21);
    rect(g,56,154,48,11,repeat?mint:vellum);
    line(g,62,159,98,159,iron,1.6);
  }
  function support(g,word,state,repeat) {
    pier(g,116,52);
    for(const x of [31,129]) {
      casting(g,x-11,39,22,94,metal,7);
      casting(g,x-14,27,28,21,bronze);
      screw(g,x,38,4);
    }
    casting(g,19,111,122,27);
    if(state===2) {
      casting(g,35,59,90,24,bronze);
      dial(g,80,69,35);
      disk(g,80,69,19,repeat?mint:gold,coal,3);
      screw(g,80,69,7);
    } else {
      oval(g,80,110,39,14,coal,brass,4);
      oval(g,80,109,23,8,state?mint:iron,edge,2);
    }
    rect(g,51,125,58,44,coal);
    badge(g,80,148,word,33,vellum);
  }

  // 分流轨的把手绕轴转动，端印始终按延长镜的次序装在铭牌上。
  function lever(g,i,index,glyphs) {
    pier(g,117,59);
    casting(g,20,64,120,96,metal,9);
    dial(g,80,68,54);
    ticks(g,80,68,40,24,edge);
    const a=index*PI/12,dx=cos(a)*52,dy=-sin(a)*52;
    const paint=[gold,mint,vellum][i];
    pipe(g,80-dx,68-dy,80+dx,68+dy,10,brass,paint);
    for(const k of [-1,1]) {
      const x=80+k*dx,y=68+k*dy;
      disk(g,x,y,10,paint,coal,3);
      arc(g,x,y,7,-PI,-PI/3,cream,1.6);
    }
    disk(g,80,68,14,rust,coal,3);screw(g,80,68,8);
    rect(g,27,132,106,24,coal);
    for(let j=0;j<2;j++) badge(g,49+62*j,145,glyphs[j],19,paint);
    line(g,65,144,95,144,paint,2.2);
    casting(g,54,159,52,25,bronze);
    badge(g,80,172,['甲','乙','护'][i],18);
  }
  function brake(g,down) {
    pier(g,115,64);
    casting(g,26,70,108,90);
    for(const x of [40,120]) {
      rect(g,x-6,81,12,69,coal);
      for(let j=0;j<7;j++) rect(g,x-5,90+8*j,10,3,brass);
    }
    const y=down?66:24;
    pipe(g,80,116,80,y,15,red,'#ff9660');
    casting(g,12,y-11,136,22,bronze);
    for(const x of [26,134]) {
      disk(g,x,y,15,blackRed,coal,3);
      disk(g,x-2,y-2,10,red,'#e38957',1.3);
    }
    disk(g,80,112,24,iron,brass,4);screw(g,80,112,11);
    rect(g,43,143,74,11,coal);
    if(down) {
      page(g,51,148,58,40);
      for(let k=0;k<4;k++) rect(g,57,154+k*6,43,2,'#9c7548');
    }
  }
  function cup(g,index,wet) {
    pier(g,142,36);
    casting(g,20,144,120,21,bronze);
    pipe(g,29,142,29,38,14,green,edge);
    pipe(g,29,38,79,38,12);
    pipe(g,79,38,79,64,10);
    if(index>=0) {
      dial(g,76,38,29);
      const a=index*PI/12;
      line(g,76,38,76+19*cos(a),38-19*sin(a),gold,5);
      screw(g,76,38);
    }
    // 试水以后杯内才出现水面。
    oval(g,117,111,21,20,null,coal,13);
    oval(g,117,110,21,20,null,'#b1c7b8',7);
    path(g,[[35,83],[116,83],[111,139],[106,145],[46,145],[41,139]],
      tint(g,36,80,78,0,['#96b6ae','#fff0ce','#e7e1c9','#a2b9ae','#637f7f']),coal,3);
    oval(g,76,84,42,9,wet?mint:'#7d9591','#173743',5);
    arc(g,74,104,19,.08*PI,.92*PI,'#34596b',4);
    path(g,[[75,118],[67,106],[75,97],[83,106]],red,blackRed,1);
    line(g,48,135,103,135,blue,2);
    line(g,51,92,50,122,'#fff2cf99',3);
    line(g,100,81,106,81,rust,4);
    if(wet) line(g,56,83,81,83,cream,2.6);
  }

  // 档案库。每张骑缝纸是两库共用的那一张，两面的印痕来自同一份测读。
  function seal(g,x,y,size) {
    disk(g,x,y,size,null,red,2.4);
    if(size<10) {disk(g,x,y,size*.39,red);return;}
    const at=(u,v)=>[x+u*size,y+v*size];
    arc(g,x,y,size*.79,-1.45,4.42,red,1.2);
    path(g,[at(-.57,-.12),at(0,-.42),at(.54,-.15),at(.31,.44),at(-.29,.44),at(-.57,-.12)],null,red,1.8);
    path(g,[at(-.57,-.12),at(0,.06),at(.54,-.15)],null,red,1.7);
    line(g,...at(0,.06),...at(-.29,.44),red,1.5);
    line(g,...at(0,.06),...at(.31,.44),red,1.5);
  }
  function flip(g,title,l,r,on) {
    pier(g,120,52);
    casting(g,16,38,128,122,metal,8);
    for(const [j,printed] of [l,r].entries()) {
      const x=24+j*64;
      page(g,x,52,47,63);
      if(printed) seal(g,x+24,84,16);
      casting(g,x+6,46,34,11,bronze);
    }
    casting(g,48,7,64,36,bronze);
    rect(g,54,12,52,25,coal);badge(g,80,25,title,22,vellum);
    rect(g,67,64,26,90,iron);
    const tip=on?121:39;
    pipe(g,80,140,tip,116,10);
    disk(g,80,139,14,brass,coal,3);screw(g,80,139,7);
    disk(g,tip,116,13,red,coal,3);
    arc(g,tip,116,9,PI,PI*1.6,'#ef8b5c',2.5);
    casting(g,22,151,116,13);
  }
  function drawers(g,printed) {
    feet(g,139);
    casting(g,14,16,132,191,metal,5);
    casting(g,7,9,146,15);
    for(let j=0;j<4;j++) {
      const y=27+j*42;
      rect(g,21,y,118,41,coal);
      casting(g,24,y+2,112,37,j===0?bronze:metal,2);
      for(const x of [36,124]) screw(g,x,y+20);
      if(j===0) {
        rect(g,47,y,66,41,'#162525');
        rect(g,50,y+3,60,35,vellum);
        badge(g,80,y+21,'七',32);
      } else {
        rect(g,53,y+7,54,21,'#162525');
        rect(g,56,y+9,48,17,vellum);
        line(g,60,y+17,88,y+17,'#9f8152',1.6);
        rect(g,53,y+31,54,6,coal);
        line(g,52,y+30,108,y+30,brass,3);
      }
    }
    page(g,79,85,50,62);
    casting(g,87,80,34,12,bronze,2);
    if(printed) seal(g,104,117,18);
    casting(g,19,195,122,13);
  }
  function ledger(g,flags) {
    pier(g,121,67);
    casting(g,8,39,144,122,bronze);
    casting(g,12,32,136,114,metal);
    pipe(g,80,29,80,147,11);
    for(const x of [17,84]) {
      page(g,x,34,59,103);
      for(let j=0;j<5;j++) {
        const y=45+j*19;
        rect(g,x+5,y+7,47,1,'#9c7e53');
        if(x<80) line(g,x+9,y,x+40-j*3,y,'#594831',2.5);
        else if(flags[j]==='1') seal(g,x+31,y,7);
      }
    }
    for(let j=0;j<4;j++) rect(g,75,40+j*25,10,7,rust);
    casting(g,11,145,138,13);
  }

  // 量周廊。轮子未放尺时不刻孔数，链架只在取走卷时空出对应的轴。
  function rack(g,stock) {
    feet(g,136);
    casting(g,13,16,134,187,metal,8);
    rect(g,21,27,118,162,coal);
    for(let j=0;j<4;j++) {
      const y=48+j*41;
      pipe(g,19,y,141,y,6,edge,green);
      for(let i=0;i<2;i++) {
        const x=50+i*60,k=j*2+i;
        if(stock[k]==='1') {
          for(const dx of [-18,18]) casting(g,x+dx-4,y-17,8,34,bronze,2);
          rect(g,x-15,y-12,30,24,iron);
          for(let t=0;t<6;t++) {
            const p=x-14+5*t;
            line(g,p,y-10,p+3,y+10,t%2?edge:vellum,2.6);
          }
          rect(g,x-9,y-11,18,22,coal);
          badge(g,x,y,c.spoolNames[k],16,gold);
        } else {
          disk(g,x,y,9,iron,edge,2);
          disk(g,x,y,4,coal);
        }
      }
    }
    casting(g,8,8,144,15,bronze);
    casting(g,11,190,138,16);
  }
  function wheel(g,n,used) {
    pier(g,122,43);
    const rad=55+n*5;
    casting(g,22,133,116,24,metal);
    dial(g,80,79,rad);
    for(let i=0;i<6;i++) {
      const a=i*PI/3;
      pipe(g,80,79,80+(rad-21)*cos(a),79+(rad-21)*sin(a),6,green,edge);
    }
    if(used>=0) {
      const holes=round(c.rings[n].length/c.link);
      if(used) arc(g,80,79,rad-10,-PI/2,-PI/2+tau*min(1,used/holes),used>holes?red:used===holes?mint:gold,9);
      if(used>holes) arc(g,80,79,rad-18,-PI/2,-PI/2+tau*min(1,(used-holes)/holes),gold,4);
      for(let k=0;k<holes;k++) {
        const a=tau*k/holes-PI/2;
        disk(g,80+(rad-10)*cos(a),79+(rad-10)*sin(a),3.2,coal,vellum,1.2);
      }
      path(g,[[70,6],[90,6],[80,80-rad]],gold);
    }
    disk(g,80,79,21,brass,coal,3);
    badge(g,80,80,['内','中','外'][n],22,coal);
    casting(g,48,143,64,22);
    for(let i=0;i<5;i++) line(g,58+i*11,150,58+i*11,158,edge,3);
  }
  function beacon(g,stage,slot) {
    pier(g,129,38);
    casting(g,10,102,140,47);
    casting(g,67,39,26,76,bronze);
    for(const [i,d] of [51,40,30].entries()) {
      const x=46+i*31;
      casting(g,x,41-d/2,37,d,metal);
      casting(g,x-7,35-d/2,13,d+12,bronze);
    }
    disk(g,36,40,26,blue,coal,4);
    disk(g,36,40,20,'#173b40',mint,2);
    arc(g,36,40,15,PI*1.07,PI*1.63,vellum,3);
    if(stage>=0) {
      const left=tanh(c.chainR*(3+stage)*.5);
      const pos=r=>17+126*(r-left)/(1-left);
      rect(g,16,111,128,29,coal);
      for(const t of c.beaconStops[stage]) line(g,pos(t),115,pos(t),136,edge,2);
      const x=pos(c.beaconStops[stage][slot]);
      disk(g,x,125,7,gold,coal,1.6);glow(g,x,125,17,'#ffcb78bd');
    }
  }
  function lunch(g,used) {
    pier(g,139,64);
    casting(g,11,149,138,18);
    // 倒扣的搪瓷盒与夹在盒底的复写纸。纸上没有新增文字。
    pipe(g,31,21,31,71,17,brass,gold);
    pipe(g,31,24,66,24,17,brass,gold);
    for(const x of [57,66]) casting(g,x,10,7,28,bronze,2);
    casting(g,26,52,110,80,bone,12);
    casting(g,21,120,120,14,metal);
    oval(g,80,84,38,21,'#bfc3ab','#778b80',3);
    oval(g,80,84,26,13,'#8a9d91','#d5dec0',2);
    wear(g,52,74,54,23);
    line(g,34,64,32,74,rust,3);line(g,30,111,36,114,rust,2);
    page(g,55,127,72,60,used);
    for(let i=0;i<5;i++) line(g,63,138+8*i,114-i*4,138+8*i,blue,1.7);
    casting(g,33,107,17,34,bronze,2);
    screw(g,41,130);
  }

  // 两张图都用现场的钉位。选中的图台才夹上支管轮廓，另一张只留针眼。
  function board(g,straight,hinge,stud,active) {
    for(const k of [-1,1]) pipe(g,80+k*19,105,80+k*50,211,9,green,edge);
    feet(g,130);
    casting(g,7,21,146,124,straight?bronze:metal,7);
    rect(g,15,29,130,107,straight?'#e0d2a9':'#1c3d43');
    const a=c.drawing,k=straight?78:116,ink=straight?iron:vellum,lacquer=straight?red:mint;
    const map=p=>{
      const q=straight?m.klein(p):p;
      return [76+q.x*k,82-q.y*k];
    };
    function wire(u,v,color,width) {
      if(straight) {line(g,...map(u),...map(v),color,width);return;}
      path(g,Array.from({length:17},(_,i)=>map(m.along(u,v,i/16))),null,color,width);
    }
    wire(a.a,a.b,ink,2.5);
    if(active) {
      wire(a.hinges[hinge],a.studs[stud],lacquer,3);
      wire(a.studs[stud],a.q,lacquer,3);
    }
    for(const [q,i] of [[a.hinges,hinge],[a.studs,stud]]) q.forEach((p,j)=>{
      disk(g,...map(p),i===j?4:2.2,i===j?lacquer:ink,ink,.9);
    });
    disk(g,...map(a.q),4,null,ink,2);
    casting(g,55,12,50,15,bronze);
    if(straight) {
      casting(g,16,145,129,17,bronze);
      for(let x=23;x<=139;x+=6) rect(g,x,147,1.6,(x-23)%24?6:11,coal);
    } else {
      path(g,[[16,111],[25,111],[25,152],[93,152],[93,163],[16,163]],brass);
      for(let x=30;x<=90;x+=8) rect(g,x,153,2,6,coal);
      screw(g,21,157);
    }
  }
  function film(g,quarter,flip) {
    pier(g,122,36);
    casting(g,7,11,146,143,metal,9);
    const lit=quarter>=0;
    rect(g,18,22,124,121,lit?'#38595a':'#213536');
    if(lit) {
      const at=q=>[80+q.x*96,82-q.y*96];
      for(const [i,p] of c.collar.entries()) {
        const rotated=w.instruments.rotate(w.instruments.rotate(p,PI/2,true),quarter*PI/2,flip);
        mark(g,...at(p),10,i,mint);
        mark(g,...at(rotated),4.5,i,gold);
      }
    }
    for(const x of [39,121]) {
      casting(g,x-10,6,20,23,bronze,2);
      screw(g,x,17);
    }
    casting(g,23,146,114,16,bronze);
    rect(g,56,150,48,6,lit?mint:coal);
  }
  function clamp(g,pressed) {
    pier(g,137,47);
    for(const x of [25,135]) casting(g,x-8,51,16,108);
    casting(g,10,38,140,21);
    const y=pressed?107:81;
    casting(g,70,15,20,y-12,bronze);
    for(let j=25;j<y;j+=7) line(g,72,j+3,86,j,iron,2);
    pipe(g,30,19,130,19,7);
    for(const x of [30,130]) disk(g,x,19,11,red,coal,3);
    casting(g,32,y,96,23,bronze);
    casting(g,8,136,144,26);
    casting(g,20,126,120,13,bronze);
    rect(g,40,139,80,12,coal);
    if(pressed) rect(g,51,143,58,5,mint);
  }

  // 交接处。两张台共用一枚「七」字，牌孔分别留在自己的卡座上。
  function press(g,spur,inked,kept) {
    pier(g,148,68);
    casting(g,17,56,29,116);
    path(g,[[18,80],[18,53],[32,39],[109,39],[116,48],[116,71],[50,71],[40,87]],green);
    line(g,35,42,106,42,edge,3);
    casting(g,75,14,25,76,bronze);
    oval(g,87,17,30,11,blackRed,coal,3);
    oval(g,86,14,27,8,red,blackRed,2);
    casting(g,62,76,53,19);
    rect(g,68,94,41,6,blackRed);
    casting(g,18,142,128,33);
    if(kept&&!spur) page(g,76,111,58,70);
    page(g,59,104,58,65);
    if(inked!==null) mark(g,88,133,16,inked,red);
    if(spur&&kept) casting(g,103,101,11,22,bronze,2);
    casting(g,20,82,33,71,bronze);
    rect(g,24,87,25,59,coal);
    badge(g,36,108,'七',23,vellum);
    const holes=spur?[30,43]:[36];
    for(const x of holes) disk(g,x,134,5.3,vellum);
    casting(g,7,164,146,17,bronze);
  }
  function desk(g,order,single,filed) {
    for(const x of [27,133]) casting(g,x-8,116,16,98);
    feet(g,139);
    casting(g,8,39,144,123);
    casting(g,15,24,130,24,bronze);
    pipe(g,15,57,145,57,8);
    for(let i=0;i<3;i++) {
      const x=36+44*i;
      rect(g,x-20,68,40,76,coal);
      if(order) {
        page(g,x-17,72,34,66);
        mark(g,x,108,10,Number(order[i]),red);
        casting(g,x-10,50,20,34,i===single?bronze:metal);
        if(i===single) {
          path(g,[[x-14,15],[x+14,15],[x,35]],gold);
          rect(g,x-17,141,34,6,gold);
        }
      }
    }
    casting(g,4,152,152,23,bronze);
    rect(g,47,159,66,9,filed?mint:coal);
  }
  function counter(g,net) {
    pier(g,139,46);
    casting(g,19,20,122,146,metal,7);
    dial(g,80,74,56);
    ticks(g,80,74,42,24,edge);
    rect(g,57,60,46,29,'#243735');
    line(g,57,60,103,60,'#081112',2);
    if(net!==null) {
      const k=Math.sign(net);
      if(k) {
        arc(g,80,74,31,PI*.88,PI*2.12,brass,5);
        path(g,[[80+38*k,86],[80+20*k,77],[80+21*k,100]],gold);
      }
      badge(g,80,75,abs(net)>99?'99+':String(abs(net)).padStart(2,'0'),21,vellum);
    } else line(g,66,75,94,75,edge,2);
    casting(g,29,128,102,25,bronze);
    rect(g,36,134,88,12,coal);
    if(net!==null) page(g,47,140,66,36);
  }

  // 传印间的轮向来自两路传动。外轮处上下两支箭头各对应一次实测。
  function drive(g,name,spin,other,sample,done) {
    pier(g,130,54);
    const center=name==='机心',r=center?65:57;
    for(let i=0;i<16;i++) {
      const a=i*PI/8,at=(u,v)=>[80+u*cos(a)-v*sin(a),79+u*sin(a)+v*cos(a)];
      path(g,[at(r-6,-7),at(r+6,-5),at(r+6,5),at(r-6,7)],brass);
    }
    dial(g,80,79,r,iron);
    function arrow(y,direction,paint) {
      line(g,80-direction*22,y,80+direction*21,y,paint,5);
      path(g,[[80+direction*10,y-9],[80+direction*27,y],[80+direction*10,y+9]],paint,null);
    }
    arrow(54,spin,gold);
    arrow(104,-other,other===spin?mint:'#f27e51');
    badge(g,80,80,name,name.length===3?18:21,vellum);
    casting(g,35,133,90,26,bronze);
    rect(g,44,141,72,10,coal);
    if(sample||done) {
      page(g,55,146,50,42);
      if(sample) seal(g,80,165,13);
    }
  }

  // 同一组离散参数用于绘图和缓存。走动、转头、翻随身夹都不会重做未变的图。
  function parts(o,room,v) {
    const id=o.id,i=Number(id.at(-1)),p=v.mechanism,r=v.instrument.readings;
    switch(room.id) {
      case 'r0':
        if(id==='lamp') return [lamp];
        if(id==='front') return [aperture,false,p.front,0,false];
        if(id==='rear') return [aperture,true,p.rear,round(8*(r.rear/c.bench.pitch+p.rear)),r.blocked];
        if(id==='target') return [target,round(108*r.target),r.blocked];
        if(id==='knot') return [knot,p.knot,v.opened];
        break;
      case 'r1':
        if(id==='gauge') return [square,p.gauge,p.star];
        if(/^v[0-4]$/.test(id)) {
          const ids=p.star?p.diagonal:p.path;
          return [corner,c.corners[i],ids.includes(i),ids[0]===i,ids.at(-1)===i&&!r.closed,p.star];
        }
        break;
      case 'r2':
        if(id==='pin0') {
          const steps=round(r.ticks);
          return [gyro,v.done?round(r.checks.reduce((t,d)=>t+d.ticks,0)):steps,p.leg.length>0,v.done?steps:null];
        }
        if(/^pin[1-4]$/.test(id)) {
          const state=p.leg.at(-1)===i?2:p.leg.includes(i)?1:0;
          return [support,c.pinNames[i].at(-1),state,v.done&&state===2];
        }
        break;
      case 'r3':
        if(/^lever[0-2]$/.test(id)) return [lever,i,r.arms[i].index,r.arms[i].ends.map(n=>c.glyphs[n]).join('')];
        if(id==='cup') return [cup,v.done?r.cup.index:-1,v.opened];
        if(id==='brake') return [brake,v.done];
        break;
      case 'r4':
        if(id==='hub') return [ledger,r.flags.map(Number).join('')];
        if(/^b[0-4]$/.test(id)) return [drawers,r.flags[i]];
        if(/^n[0-4]$/.test(id)) {
          const adjacent=r.neighbors.flatMap((pair,j)=>pair.includes(i)?[r.flags[j]]:[]);
          return [flip,c.names[i],...adjacent,p.levers[i]];
        }
        break;
      case 'r5':
        if(id==='rack') return [rack,p.loc.map(t=>Number(t===-1)).join('')];
        if(/^ring[0-2]$/.test(id)) return [wheel,i,p.measured[i]?round(r.rings[i].total/c.link):-1];
        if(id==='beacon') return [beacon,v.done?p.stage:-1,v.done?p.beacon:0];
        if(id==='note') return [lunch,o.collected];
        break;
      case 'r6':
        if(id==='ruler'||id==='comb') return [board,id==='ruler',p.hinge,p.stud,(id==='ruler')===(p.view==='line')];
        if(id==='joint') return [clamp,v.done];
        if(id==='film') return [film,v.done?p.quarter:-1,v.done&&p.flip];
        break;
      case 'r7':
        if(id==='stamp') return [press,false,p.stamp,!!p.copy];
        if(id==='desk') return [desk,r.ready?r.marks.join(''):'',r.ready?p.single:-1,v.done];
        if(id==='counter') return [counter,p.reverseBase===null?null:v.pose.wind-p.reverseBase];
        break;
      case 'spur':
        if(id==='foil') return [press,true,p.foil,p.checked];
        break;
      case 'relay':
        if(o.kind==='drive') {
          const corner=r.corners[i],outer=/^[AB]/.test(id),dir=r.drive[id];
          const other=outer?(id[0]==='A'?corner.intoA:corner.intoB):dir;
          return [drive,o.name,dir,other,outer&&p.samples[i],id==='C'&&p.complete];
        }
        break;
    }
    return null;
  }
  function key(o,room,v) {
    const spec=parts(o,room,v);
    return spec?o.id+':'+spec.slice(1).join(','):'';
  }
  function device(o,room,v) {
    const spec=parts(o,room,v);
    if(!spec) return null;
    const [paint,...args]=spec,el=document.createElement('canvas');
    el.width=160;el.height=224;
    const g=el.getContext('2d');
    g.lineJoin='round';
    paint(g,...args);
    return el;
  }
  demo.fixtures=Object.freeze({device,key});
})(globalThis);
