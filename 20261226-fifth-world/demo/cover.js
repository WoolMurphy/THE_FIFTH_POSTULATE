// 封面测绘版。由正直角五边形逐边反射得到有限镶嵌，图外环保留尺规刻度。
(function(root) {
  'use strict';
  const w=root.FP.world,m=w.survey,mat=w.demo.materials;
  const {PI,cos,sin,min,max}=Math;
  function surveyPlate() {
    const origin=m.point(-.075,.088),ang=-.15;
    const seed=w.config.vertices.map(p=>m.place(origin,w.instruments.rotate(p,ang)));
    const tiles=[{v:seed,o:origin,depth:0}],seen=new Set();
    const key=p=>[Math.round(p.x*1e7),Math.round(p.y*1e7)].join('/');
    seen.add(key(origin));
    for(let k=0;k<tiles.length;k++) {
      const {v,o,depth}=tiles[k];
      if(depth>=5) continue;
      for(let i=0;i<5;i++) {
        const mirror=p=>m.reflect(v[i],v[(i+1)%5],p),center=mirror(o),code=key(center);
        if(seen.has(code)||m.norm2(center)>.982) continue;
        seen.add(code);
        tiles.push({v:v.map(mirror).reverse(),o:center,depth:depth+1});
      }
    }
    return tiles;
  }
  let plates;
  function cover(canvas) {
    const {width,height}=canvas.getBoundingClientRect();
    if(width<10) return;
    const dpr=min(2,window.devicePixelRatio||1),g=canvas.getContext('2d');
    canvas.width=width*dpr;canvas.height=height*dpr;
    const S=min(canvas.width,canvas.height);
    g.translate(canvas.width/2,canvas.height/2);g.scale(S/1000,S/1000);
    const R=392;
    const at=p=>({x:p.x*R,y:-p.y*R});
    const polar=(a,r)=>({x:r*cos(a),y:r*sin(a)});
    const stroke=(a,b,col,w=1)=>mat.line(g,a.x,a.y,b.x,b.y,col,w);
    const ring=(r,col,width=1)=>mat.disk(g,0,0,r,null,col,width);
    const dot=(p,r,col)=>mat.disk(g,p.x,p.y,r,col);
    const arc=(a,b,n=10)=>{
      for(let k=1;k<=n;k++) {
        const q=at(m.along(a,b,k/n));g.lineTo(q.x,q.y);
      }
    };
    const label=(p,text,size,color)=>mat.label(g,text,p.x,p.y,color,size,'Consolas,monospace',400);
    const amber='#ebbf7f',chalk='#cadac1';
    for(const r of [464,433,423,400,392,370]) ring(r,r===392?'#cbbf88ba':'#8bac8d48',r===392?1.4:1);
    for(let i=0;i<240;i++) {
      const a=i*PI/120;
      const major=i%10===0;
      stroke(polar(a,401),polar(a,major?422:i%2?406:411),major?'#e1bb7ba6':'#95b9a571',major?1.5:1);
      if(major&&i%20===0) label(polar(a,446),String(i*1.5).padStart(3,'0'),11,'#bed0aa8c');
    }
    for(let i=0;i<4;i++) {
      const a=i*PI/2;
      stroke(polar(a,381),polar(a,484),'#e1bf789b');
      stroke(polar(a,452),polar(a,464),'#e4c586',3);
    }
    plates??=surveyPlate();
    g.save();g.beginPath();g.arc(0,0,R,0,Math.PI*2);g.clip();
    const bloom=g.createRadialGradient(-1,0,0,0,0,R);
    bloom.addColorStop(0,'#55807155');bloom.addColorStop(.72,'#25463f48');bloom.addColorStop(1,'#0a211f88');
    mat.rect(g,-R,-R,2*R,2*R,bloom);
    for(const [i,{v,o,depth}] of plates.entries()) {
      const q=at(v[0]);
      g.beginPath();g.moveTo(q.x,q.y);
      for(let j=0;j<5;j++) arc(v[j],v[(j+1)%5],depth>=3?5:18);
      g.closePath();
      if(i%11===3||depth===0) {
        g.fillStyle=depth===0?'#c9984426':'#457a683a';g.fill();
      }
      g.strokeStyle=['#f0ca8f','#b2c3a265','#9fc6aa50','#94b29a4f','#71957f51','#8ca8933f'][depth];
      g.lineWidth=depth===0?2.7:depth===1?1.5:1;
      g.stroke();
      if(depth<3) {
        const center=at(o);
        mat.disk(g,center.x,center.y,depth===0?7:2.5,depth===0?amber:'#bdc49a8c');
      }
    }
    const {v,o}=plates[0],origin=at(o);
    for(let i=0;i<5;i++) {
      const a=v[i],b=v[(i+2)%5],p=at(a);
      g.beginPath();g.moveTo(p.x,p.y);arc(a,b,21);g.strokeStyle='#efc58261';g.lineWidth=1.2;g.stroke();
      const next=v[(i+1)%5];
      const A=m.bearing(a,next),B=m.bearing(a,v[(i+4)%5]);
      const u=polar(-A,14),t=polar(-B,14);
      const q=(x,y)=>({x:p.x+x*u.x+y*t.x,y:p.y+x*u.y+y*t.y});
      stroke(q(1,0),q(1,1),amber,1.6);stroke(q(0,1),q(1,1),amber,1.6);
      mat.disk(g,p.x,p.y,5,'#203530',amber,1.8);
      mat.disk(g,p.x,p.y,1.5,chalk);
      const towards=m.bearing(o,a);
      const ideal=m.place(o,m.polar(towards,1-1e-8)),end=at(ideal);
      g.beginPath();g.moveTo(origin.x,origin.y);arc(o,m.along(o,ideal,.5),35);
      g.setLineDash([4,8]);g.strokeStyle='#dac7906b';g.lineWidth=1;g.stroke();g.setLineDash([]);
      dot(end,i===3?6:3,amber);
    }
    // 一条偏心测地线及其两个理想端印。
    const a=m.point(.5,-Math.sqrt(.75)+1e-6),b=m.point(.5,Math.sqrt(.75)-1e-6);
    g.beginPath();
    for(let j=0;j<=140;j++) {
      const q=at(m.poincare(m.mix(a,b,j/140)));
      if(j===0) g.moveTo(q.x,q.y);else g.lineTo(q.x,q.y);
    }
    g.strokeStyle='#fbbe69ba';g.lineWidth=1.8;g.stroke();
    for(const p of [a,b]) {const e=at(m.poincare(p));mat.disk(g,e.x,e.y,6,amber);}
    g.restore();
    g.save();g.globalAlpha=.65;
    mat.rect(g,-470,-470,940,940,g.createPattern(mat.grain(),'repeat'));
    g.restore();
  }
  w.demo.cover=cover;
})(globalThis);
