// 两边吊运与铆模。展开坐标只用来排图，索长和顶角由样片读出。
(function(root) {
  'use strict';
  const w=root.FP.world, demo=w.demo;
  const {disk,line,rect}=demo.materials;
  const {min,max,abs,sin,cos,PI}=Math;
  const bg='#0c1b1c',paper='#eee4c2',mint='#8edbc2',gold='#f6bb6b',blue='#a6c5ee';
  const weak='#a1bbb1',edge='#52716c',grid='#304c49',copper='#f1b995';

  function hoist(d,p) {
    const {g,W,H,fs,txt,poly}=d;
    const L=3.55*fs,R=W-1.55*fs,T=2.7*fs,B=.593*H;
    const x=s=>L+(s+3.2)*(R-L)/6.4,y=t=>B-(t+.5)*(B-T)/1.7;
    const at=q=>({x:x(q.s),y:y(q.t)});
    const small=fs*.92;
    txt(W<19*fs?'展开图':'费米展开图',fs,fs*1.14,paper,fs,'left');
    txt(p.cut===0?'本幅 [0, 2)':'本幅 [−1, 1)',.529*W,fs*1.14,blue,small);
    txt(p.different?(p.ready?'双索就位':'分路'):'同路',W-fs,fs*1.14,p.different?mint:gold,fs,'right');

    // 同向的尖标表示接缝按平移配对。换基本域仅移动底色和接缝。
    rect(g,L,T,R-L,B-T,bg);
    rect(g,x(p.cut),T,x(p.cut+2)-x(p.cut),B-T,'#213d40');
    for(let n=-6;n<=6;n++) line(g,x(n/2),T,x(n/2),B,n%2?'#213836':grid);
    for(const t of [-.5,0,.4,.8,1.2]) {
      line(g,L,y(t),R,y(t),t===0?weak:t===-.5||t===1.2?edge:grid,t===0?1.4:1);
    }
    for(let s=p.cut-2;s<=3.2;s+=2) {
      const a=x(s),active=s===p.cut||s===p.cut+2,col=active?blue:'#769593';
      poly([{x:a,y:T},{x:a,y:B}],col,active?1.45:1,null,true);
      const h=y(.88),k=fs*.3;
      poly([{x:a-k,y:h+k},{x:a,y:h-k*.45},{x:a+k,y:h+k}],col,1.5);
    }
    line(g,x(p.cut),T,x(p.cut+2),T,blue,1.8);
    for(const t of [-.5,0,1.2]) txt(t<0?'−0.5':String(t),L-fs*.74,y(t),weak,small,'right');
    txt('t',fs*1.56,y(.6),paper,fs);
    for(let s=-3;s<=3;s++) {
      line(g,x(s),B,x(s),B+3,weak);
      txt(String(s).replace('-','−'),x(s),B+fs*1.13,weak,small);
    }
    txt('s',W-fs*.73,B+fs*1.13,paper,fs);

    const paths=p.paths.map(path=>path.map(at)),hooks=paths.map(path=>path.at(-1));
    const colors=[mint,gold],r=fs*.375;
    // 同路时交替露出两股颜色，不偏移任一根索的路径。
    if(p.different) poly(hooks,'#afc6ca99',1.2,null,true);
    for(const path of paths) poly(path,bg,6);
    poly(paths[0],mint,p.different?2.7:4);
    poly(paths[1],gold,2.7,null,!p.different);
    const pulley=(q,i)=>{
      if(i===0) disk(g,q.x,q.y,r,bg,mint,2);
      else {
        const a=r*1.18;
        poly([{x:q.x-a,y:q.y},{x:q.x,y:q.y-a},{x:q.x+a,y:q.y},{x:q.x,y:q.y+a}],gold,2,bg);
      }
    };
    if(p.different) hooks.forEach(pulley);
    else {
      disk(g,hooks[0].x,hooks[0].y,r+1,bg,mint,2);
      disk(g,hooks[0].x,hooks[0].y,r*.57,gold);
    }
    const anchor=paths[0][0];
    disk(g,anchor.x,anchor.y,r+1,paper,bg,1.7);
    disk(g,anchor.x,anchor.y,r*.44,bg);

    // 两只长度表共用零点和线性比例。窄容差带保持真实宽度。
    const right=W-4.36*fs,scale=(right-L)/max(4,...p.lengths);
    const pos=v=>L+scale*v,rows=[.755*H,.864*H],a=rows[0]-r*1.4,b=rows[1]+r*1.4;
    rect(g,pos(p.target-p.tolerance),a,2*p.tolerance*scale,b-a,'#65be9d8c');
    for(const [i,h] of rows.entries()) {
      const color=colors[i],v=p.lengths[i];
      txt(i?'乙':'甲',1.5*fs,h,color);
      line(g,L,h,right,h,edge,1.4);
      for(let n=0;n<=8;n++) line(g,pos(n/2),h-2,pos(n/2),h+2,edge);
      line(g,L,h,pos(v),h,color,2.6);
      txt(v.toFixed(3),W-.72*fs,h,color,fs,'right');
    }
    line(g,pos(p.target),a,pos(p.target),b,copper,1.6);
    for(const [i,v] of p.lengths.entries()) {
      const q={x:pos(v),y:rows[i]};
      pulley(q,i);
      if(abs(v-p.target)<=p.tolerance) disk(g,q.x,q.y,r*.48,paper);
    }
    const foot=H-.85*fs;
    txt('短',L,foot,weak,small);
    txt('铜线',pos(p.target),foot,copper,small);
    txt('长',right,foot,weak,small);
  }

  // 把两只角规的起边对齐，外圈读实测值，内圈保留原模。
  function angleGauge(d,p,stack) {
    const {g,W,H,fs,txt,poly,stroke}=d;
    const x=W*(stack?.25:.822),y=H*(stack?.917:.548);
    const r=stack?min(W*.22,H*.167):min(W*.191,H*.327);
    const start=-3*PI/4;
    const tip=(a,k=1)=>({x:x+r*k*cos(start+a),y:y+r*k*sin(start+a)});
    const arc=(a,k,col,width,fill)=>{
      g.beginPath();
      if(fill) g.moveTo(x,y);
      g.arc(x,y,r*k,start,start+a);
      if(fill) {g.closePath();g.fillStyle=fill;g.fill();}
      g.strokeStyle=col;g.lineWidth=width;g.stroke();
    };
    const center={x,y};
    arc(PI/2,1,edge,1.25,'#142c2c');
    for(let i=0;i<=18;i++) {
      const a=i*PI/36;
      stroke(tip(a,i%3?.941:.885),tip(a),i%3?edge:weak,i%3?1:1.4);
    }
    if(p.mark?.mode==='finite') poly([center,tip(p.mark.angle,1.08)],blue,1.5,null,true);
    if(p.mode==='finite') {
      arc(p.angle,.83,mint,1.6,'#8edbc21e');
      stroke(center,tip(p.angle,1.04),mint,2.5);
    }
    arc(p.target,.55,gold,1.8,'#f6bb6b33');
    stroke(tip(p.target,.9),tip(p.target,1.1),gold,2.2);
    disk(g,x,y,fs*.296,paper,bg,1.5);

    const tx=stack?W*.712:x,dy=stack?H*.063:min(H*.12,fs*2.05);
    const ty=stack?H*.811:H*.701;
    const state={finite:'盘内相交',limit:'共用理想端',apart:'两线分离'}[p.mode];
    txt(p.ready?'角模吻合':state,tx,stack?ty-dy:H*.115,p.ready?mint:paper);
    const degrees=a=>(a*180/PI).toFixed(1).replace(/\.0$/,'')+'°';
    txt('角模 '+degrees(p.target),tx,ty,gold);
    txt(p.mode==='finite'?'顶角 '+degrees(p.angle):'无有限顶点',tx,ty+dy,p.mode==='finite'?mint:weak);
    if(p.mark) txt(p.mark.mode==='finite'?'旧影 '+degrees(p.mark.angle):'旧影无顶点',tx,ty+dy*2,blue,fs*.92);
  }

  function rivet(d,p) {
    const {g,W,H,fs,map,poly,stroke}=d;
    const stack=H>W*1.12,x=W*(stack?.5:.334),y=H*(stack?.35:.5);
    const r=stack?min(.436*W,.293*H):min(.299*W,.431*H);
    const at=map(r,x,y);
    disk(g,x,y,r,bg,edge,1.6);
    for(let i=0;i<24;i++) {
      const a=i*PI/12;
      stroke(at(w.survey.polar(a,i%6?.967:.932)),at(w.survey.polar(a)),edge,i%6?1:2);
    }
    line(g,x-r,y,x+r,y,grid);
    line(g,x,y-r,x,y+r,grid);
    if(p.mode==='finite') {
      // 只给闭合的三角架上色。两侧沿原测地弧取样，底轨本身就在直径上。
      poly([...d.arc(p.left,p.apex,at),...d.arc(p.apex,p.right,at)],null,1,'#42756453');
    }
    if(p.mark) {
      for(const path of p.mark.rays) poly(path.map(at),'#90aec8',1.55,null,true);
      for(const point of [p.mark.left,p.mark.right,p.mark.apex]) if(point) {
        const q=at(point);
        disk(g,q.x,q.y,fs*.45,null,blue,1.3);
      }
    }
    const left=at(p.left),right=at(p.right),gap=right.x-left.x;
    const clamp=min(fs*.37,gap*.15);
    stroke(left,right,bg,clamp*2);
    stroke(left,right,edge,clamp*1.5);
    stroke(left,right,paper,1.55);
    for(const [i,path] of p.rays.entries()) {
      const col=i?paper:mint,q=i?right:left;
      poly(path.map(at),col,2.45);
      // 共形图中的夹角由端点切向给出，不能用端点到窗沿的弦代替。
      const theta=-w.survey.bearing(i?p.right:p.left,p.ideal[i]);
      const base=i?-p.sign*PI:0;
      g.beginPath();g.moveTo(q.x,q.y);
      g.arc(q.x,q.y,min(gap*.39,fs*1.22),min(base,theta),max(base,theta));
      g.closePath();g.fillStyle=col+'30';g.fill();g.strokeStyle=col;g.lineWidth=1.25;g.stroke();
      disk(g,q.x,q.y,clamp,bg,col,1.85);
      disk(g,q.x,q.y,clamp*.43,col);
    }
    // 只在有限交点处画实铆钉。分离时两端可能只差一个像素，
    // 用相背的空心角标指向各自的真实端点，保留原位置。
    if(p.mode==='limit') {
      const q=at(p.ideal[0]);
      disk(g,q.x,q.y,fs*.485,bg,blue,1.8);
      disk(g,q.x,q.y,fs*.24,null,paper,1.2);
    } else if(p.mode==='apart') {
      for(const [i,pt] of p.ideal.entries()) {
        const q=at(pt),k=fs*.67*(i?1:-1)*p.sign;
        const wing=h=>({x:q.x+k*pt.y+h*pt.x,y:q.y+k*pt.x-h*pt.y});
        poly([q,wing(-fs*.27),wing(fs*.27)],i?paper:mint,1.6,bg);
      }
    } else {
      const q=at(p.apex),clearance=r*(1-Math.hypot(p.apex.x,p.apex.y));
      for(const [i,pt] of p.ideal.entries()) {
        const end=at(pt);
        disk(g,end.x,end.y,min(fs*.273,.28*clearance),bg,i?paper:mint,1.6);
      }
      disk(g,q.x,q.y,min(fs*.41,max(2,.55*clearance)),p.ready?mint:gold,bg,1.6);
      if(p.ready) disk(g,q.x,q.y,fs*.605,null,mint,1.3);
    }
    angleGauge(d,p,stack);
  }
  demo.extraCharts=Object.freeze({...demo.extraCharts,L17:hoist,L18:rivet});
})(globalThis);
