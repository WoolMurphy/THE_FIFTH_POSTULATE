// Title assembly drawn once per viewport. The lens contains an actual {5,4}
// disk tessellation, with a slowly moving survey ray and a reflected highlight.
(function installTitle(global) {
  'use strict';
  const game = (global.FP ??= {}).game ??= {};
  const {PI,cos,sin,atan2,tanh,hypot,abs}=Math;
  const TAU=2*PI;
  const polar=(r,a)=>({x:r*cos(a),y:r*sin(a)});
  const norm2=p=>p.x*p.x+p.y*p.y;
  function reflection(a,b,p) {
    const cross=2*(a.x*b.y-a.y*b.x);
    if (abs(cross)<1e-11) {
      const t=2*(p.x*a.x+p.y*a.y)/norm2(a);
      return {x:a.x*t-p.x,y:a.y*t-p.y};
    }
    const x=((1+norm2(a))*b.y-(1+norm2(b))*a.y)/cross;
    const y=(a.x*(1+norm2(b))-b.x*(1+norm2(a)))/cross;
    const k=(x*x+y*y-1)/((p.x-x)**2+(p.y-y)**2);
    return {x:x+k*(p.x-x),y:y+k*(p.y-y)};
  }
  function tiling() {
    const radius=tanh(Math.acosh(1/Math.tan(PI/5))/2);
    const verts=Array.from({length:5},(_,i)=>polar(radius,TAU*i/5-.34));
    const queue=[{c:{x:0,y:0},v:verts,layer:0}];
    const seen=new Set(['0/0']);
    for(let j=0;j<queue.length;j++) {
      const {v,c,layer}=queue[j];
      if(layer>=6) continue;
      for(let i=0;i<5;i++) {
        const f=p=>reflection(v[i],v[(i+1)%5],p);
        const m=f(c);
        if(norm2(m)>.989**2) continue;
        const key=Math.round(m.x*1e6)+'/'+Math.round(m.y*1e6);
        if(seen.has(key)) continue;
        seen.add(key);
        queue.push({c:m,v:v.map(f),layer:layer+1});
      }
    }
    return queue;
  }
  function geodesic(ctx,a,b,R) {
    const d=2*(a.x*b.y-a.y*b.x);
    ctx.moveTo(R*a.x,R*a.y);
    if(abs(d)<1e-8) {ctx.lineTo(R*b.x,R*b.y);return;}
    const x=((1+norm2(a))*b.y-(1+norm2(b))*a.y)/d;
    const y=(a.x*(1+norm2(b))-b.x*(1+norm2(a)))/d;
    const t=atan2(a.y-y,a.x-x), u=atan2(b.y-y,b.x-x);
    ctx.arc(R*x,R*y,R*hypot(a.x-x,a.y-y),t,u,sin(u-t)<0);
  }
  function create(canvas) {
    const ctx=canvas.getContext('2d',{alpha:false});
    const base=canvas.ownerDocument.createElement('canvas');
    const plate=base.getContext('2d',{alpha:false});
    const cells=tiling();
    let width=0,height=0,scale=1,x0=0,y0=0,radius=0,last=-1;
    function drawBase() {
      const c=plate, R=radius, G=R*.772;
      let seed=47129;
      function random() { seed=(Math.imul(1664525,seed)+1013904223)>>>0; return seed/4294967296; }
      function gradient(g,colors) {
        for(let i=0;i<colors.length;i++) g.addColorStop(i/(colors.length-1),colors[i]);
        return g;
      }
      function brass(r,colors) {return gradient(c.createLinearGradient(-r,-r*.75,r,r*.75),colors);}
      function circle(r,color,fill=true,lw=1,x=0,y=0) {
        c.beginPath(); c.arc(x,y,r,0,TAU);
        if(fill){c.fillStyle=color;c.fill();}
        else {c.strokeStyle=color;c.lineWidth=lw;c.stroke();}
      }
      function line(a,b,color,lw) {
        c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);
        c.strokeStyle=color;c.lineWidth=lw;c.stroke();
      }
      function screw(x,y,r) {
        c.save();c.translate(x,y);
        circle(r+2,'#050b0ac9');circle(r,brass(r,['#c5b088','#6b6252','#302e29']));
        circle(.76*r,'#7b705a',false,.65);
        c.rotate(random()*PI);
        line({x:-.82*r,y:0},{x:.82*r,y:0},'#1d1c17',.31*r);
        line({x:-.76*r,y:.20*r},{x:.76*r,y:.20*r},'#b0a183',.1*r);
        c.restore();
      }
      c.setTransform(scale,0,0,scale,0,0);
      const light=gradient(c.createRadialGradient(x0-R*.3,y0-R,0,x0,y0,width*.72),
        ['#4b5a4b','#253730','#162724','#111c1b','#0c1414','#070c0d']);
      c.fillStyle=light;c.fillRect(0,0,width,height);
      c.save();c.translate(x0,y0);
      // Recessed plate, registration pins and the clamp at the edge of the optical bench.
      c.rotate(-.128);
      const edge=1.19*R;
      c.fillStyle=brass(edge,['#111917','#455248','#273630','#11211f','#090f10']);
      c.fillRect(-edge,-edge,2.67*R,2*edge);
      for(const v of [-1,1]) {
        for(const off of [0,2.1,7.2]){
          const clr=off===2.1?'#98a17c36':'#04090966';
          line({x:-edge+off,y:-edge},{x:-edge+off,y:edge},clr,1.6);
          line({x:-edge,y:v*(edge-off)},{x:R*2,y:v*(edge-off)},clr,1.6);
        }
        for(const u of [-1,1]) screw(u*R*1.06,v*R*1.06,R*.024);
      }
      for(let i=0;i<15;i++) {
        const yy=(-.45+i*.063)*R;
        line({x:1.105*R,y:yy},{x:1.35*R,y:yy},'#b5ae8738',.021*R);
        line({x:1.105*R,y:yy-1},{x:1.35*R,y:yy-1},'#0b120ff0',.018*R);
      }
      c.restore();
      c.save();
      c.translate(x0,y0);
      // Radial shadows, knurling, relief, graduated brass ring.
      c.shadowColor='#000e';c.shadowOffsetY=R*.048;c.shadowOffsetX=R*.034;c.shadowBlur=R*.11;
      circle(R*1.037,'#111917');c.shadowColor='transparent';
      circle(R*1.035,brass(R,['#b1a17c','#545242','#181e1b','#565342','#0c100f']));
      circle(R*1.027,'#0e1716');
      circle(R*1.018,brass(R,['#4b4637','#c1ae84','#645c43','#2f322a','#615743','#181d19']));
      for(let j=0;j<360;j++){
        const a=j*PI/180;
        line(polar(1.002*R,a),polar(1.019*R,a),'#09121199',.0028*R);
      }
      circle(R,brass(R,['#74613e','#e7cd94','#83734d','#51452f','#171c19','#a38952']));
      circle(R*.993,brass(R,['#313630','#525440','#18221e','#0c1816','#13211d']));
      circle(R*.953,'#0d1816',false,1.7);
      circle(R*.946,'#bdad77',false,.65);
      for(let n=0;n<12;n++) {
        const p=polar(.969*R,TAU*n/12+PI/12);
        screw(p.x,p.y,.013*R);
      }
      for(let n=0;n<360;n++) {
        const a=n*PI/180-PI/2;
        const ten=n%10===0,five=n%5===0;
        line(polar(.89*R,a),polar((ten?.943:five?.924:.908)*R,a),
          ten?'#d6c59a':five?'#b9ae8a':'#a499765e',ten?R*.0029:R*.0019);
        if(n%15===0) {
          c.save();c.rotate(a+PI/2);
          c.textAlign='center';c.fillStyle=n%45?'#b3ab8d':'#dacba6';
          c.font='500 '+Math.max(8,R*.032)+'px Consolas, monospace';
          c.fillText(String(n).padStart(3,'0'),0,-.844*R);
          c.restore();
        }
      }
      circle(.831*R,brass(R,['#271f14','#776144','#e5c792','#3c3a2b','#d2aa6b','#392f20']));
      circle(.822*R,'#1a1913');
      circle(.815*R,brass(R,['#cbae71','#83704b','#332f23','#95805e','#605537']));
      circle(.797*R,'#0c1613');
      circle(.779*R,'#9a845b',false,R*.004);
      circle(G,gradient(c.createRadialGradient(-G*.15,-G*.26,0,0,0,G),
        ['#284945','#183530','#142f2b','#0e2623','#081d1b','#061412']));
      c.save();c.beginPath();c.arc(0,0,G,0,TAU);c.clip();
      // Printed fiducials and inked paths under glass.
      for(let i=-14;i<=14;i++) {
        const a=i*G/14;
        line({x:a,y:-G},{x:a,y:G},i?'#9fb49513':'#becda96b',i?.52:.75);
        line({x:-G,y:a},{x:G,y:a},i?'#9fb49513':'#becda96b',i?.52:.75);
      }
      c.setLineDash([R*.006,R*.011]);
      for(const d of [1,2,3,4]) circle(tanh(d/2)*G,'#afcbab46',false,.72);
      c.setLineDash([]);
      for(const {v,layer} of cells) {
        c.beginPath();
        for(let j=0;j<5;j++) geodesic(c,v[j],v[(j+1)%5],G);
        c.strokeStyle=['#c5debf','#91b8a1','#79ac99','#709e8c','#699887','#597f70','#517869'][layer];
        c.globalAlpha=[.96,.86,.69,.54,.45,.32,.22][layer];
        c.lineWidth=[.0048,.0034,.0029,.0025,.002,.0018,.0016][layer]*R;
        c.stroke();
      }
      c.globalAlpha=1;
      for(const v of cells[0].v) {
        circle(.011*R,'#0b221e',true,0,v.x*G,v.y*G);
        circle(.006*R,'#cfcc9a',true,0,v.x*G,v.y*G);
      }
      c.save();
      c.shadowBlur=R*.035;c.shadowColor='#c0a46787';
      const A=polar(1,2.85),B=polar(1,-.93),C=polar(1,-.02);
      c.beginPath();geodesic(c,A,B,G);geodesic(c,A,C,G);
      c.strokeStyle='#e5b56e';c.lineWidth=.004*R;c.stroke();c.restore();
      c.fillStyle='#d6c6a0';c.textAlign='center';c.font='italic '+G*.057+'px Georgia, serif';
      for(const [letter,t] of [['A',2.85],['B',-.93],['C',-.02]]){
        const p=polar(.912*G,t);
        c.fillText(letter,p.x,p.y+4);
      }
      circle(G,gradient(c.createRadialGradient(0,0,G*.73,0,0,G),['#0000','#00000017','#050a09b3']));
      c.beginPath();c.ellipse(-.35*G,-.48*G,.7*G,.20*G,-.58,0,TAU);
      c.fillStyle=gradient(c.createLinearGradient(-G,-G,G*.25,.4*G),['#edfff018','#c5ffed13','#ffffff00']);
      c.fill();
      c.restore();
      // Retaining clamps and a fixed index.
      for(let i=0;i<4;i++){
        c.save();c.rotate(i*PI/2);
        c.beginPath();c.moveTo(-.018*R,-.826*R);c.lineTo(0,-.773*R);c.lineTo(.018*R,-.826*R);c.closePath();
        c.fillStyle=i?'#c6a66b':'#dd734e';c.fill();
        c.restore();
      }
      for(let i=0;i<780;i++) {
        const a=random()*TAU,b=.8+random()*.226;
        line(polar(R*b,a),polar(R*b+random()*R*.017,a+random()*.02),
          random()>.5?'#fff2c71c':'#000b0b3d',random()*1.18);
      }
      c.restore();
      // A small tile of deterministic film grain avoids touching a full-resolution
      // image buffer on every frame.
      const tex=canvas.ownerDocument.createElement('canvas');
      tex.width=tex.height=193;
      const tc=tex.getContext('2d'), data=tc.createImageData(193,193);
      for(let j=0;j<data.data.length;j+=4) {
        data.data[j]=data.data[j+1]=data.data[j+2]=random()>.4?5:248;
        data.data[j+3]=random()*15;
      }
      tc.putImageData(data,0,0);
      c.fillStyle=c.createPattern(tex,'repeat');c.fillRect(0,0,width,height);
      const vignette=c.createLinearGradient(0,0,width,0);
      vignette.addColorStop(0,'#090f10e5');vignette.addColorStop(.32,'#0a1212b5');
      vignette.addColorStop(.55,'#0814121a');vignette.addColorStop(.82,'#07100f00');vignette.addColorStop(1,'#060d0e71');
      c.fillStyle=vignette;c.fillRect(0,0,width,height);
    }
    function resize(w,h,dpr) {
      width=w;height=h;scale=Math.min(1.7,dpr,2400/w,1700/h);
      if(!(scale>0)||!(width>0&&height>0))return;
      canvas.width=base.width=Math.round(width*scale);
      canvas.height=base.height=Math.round(height*scale);
      const narrow=w/h<1.15;
      x0=w*(narrow?.84:.74);y0=h*(narrow?.39:.49);radius=Math.min(w*(narrow?.52:.302),h*.446);
      drawBase();last=-1;
      render(0,true);
    }
    function render(seconds,still=false) {
      if(!width || !height || (last>=0 && (still || seconds-last<1/24))) return;
      last=seconds;
      ctx.setTransform(1,0,0,1,0,0);
      ctx.drawImage(base,0,0);
      ctx.setTransform(scale,0,0,scale,x0*scale,y0*scale);
      ctx.save();
      ctx.rotate(-.8+.24*sin(seconds*.23)+.046*cos(seconds*.46));
      const R=radius;
      ctx.beginPath();ctx.moveTo(-.94*R,0);ctx.lineTo(.94*R,0);
      ctx.strokeStyle='#e6c391bb';ctx.lineWidth=.002*R;ctx.stroke();
      ctx.beginPath();ctx.moveTo(.932*R,0);ctx.lineTo(.812*R,.011*R);ctx.lineTo(.61*R,0);ctx.lineTo(.812*R,-.011*R);
      ctx.closePath();ctx.fillStyle='#e3b469';ctx.fill();
      ctx.shadowColor='#a4ffcd';ctx.shadowBlur=.027*R;
      const pulse=.63*R*sin(.38*seconds+1);
      ctx.beginPath();ctx.arc(pulse,0,.008*R,0,TAU);ctx.fillStyle='#ceffe7';ctx.fill();
      ctx.restore();
      for(const [r,color] of [[.033,'#0b1412'],[.026,'#b4a878'],[.019,'#504531'],[.008,'#e1c990']]){
        ctx.beginPath();ctx.arc(0,0,r*R,0,TAU);ctx.fillStyle=color;ctx.fill();
      }
    }
    function destroy(){base.width=base.height=canvas.width=canvas.height=1;width=height=0;}
    return {resize,render,destroy};
  }
  game.Title=Object.freeze({create,tiling,reflection});
})(globalThis);
