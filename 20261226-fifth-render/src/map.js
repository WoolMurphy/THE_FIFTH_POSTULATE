// Survey instrument. This draws a metric model deliberately distinct from vision.
function survey(ctx,scene,camera,{mix=0,center=camera.position,rings=6,pad=.076,labels=true,
    width=ctx.canvas.width,height=ctx.canvas.height}={}) {
  const blend=clamp(finite(mix),0,1), c=point(center),k=scene.k;
  const R=Math.min(width,height)*(.5-pad), x0=width*.5,y0=height*.5;
  function planar(p) {
    const w=local(c,p),f=1+blend*(2/(1+dot2(w,w))-1);
    return [x0+R*w[0]*f,y0-R*w[1]*f];
  }
  function circle(x,y,r,paint,stroke=0) {
    ctx.beginPath();ctx.arc(x,y,Math.max(0,r),0,TAU);
    if (stroke) { ctx.lineWidth=stroke;ctx.strokeStyle=paint;ctx.stroke(); }
    else { ctx.fillStyle=paint;ctx.fill(); }
  }
  function line(a,b,paint,w=1) {
    ctx.strokeStyle=paint;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();
  }
  function text(value,x,y,size,paint='#b3c9bd',align='center') {
    ctx.textAlign=align;ctx.font='500 '+size+'px Consolas, monospace';
    ctx.fillStyle=paint;ctx.fillText(value,x,y);
  }
  ctx.save();
  ctx.fillStyle='#0c171a';ctx.fillRect(0,0,width,height);
  const paper=ctx.createRadialGradient(x0,y0,R*.1,x0,y0,R);
  paper.addColorStop(0,'#203439');paper.addColorStop(1,'#142226');
  circle(x0,y0,R,paper);
  for (let i=0;i<60;i++) {
    const a=i*TAU/60,x=Math.cos(a),y=Math.sin(a);
    const end=i%5===0?1.032:1.011;
    line([x0+x*R,y0+y*R],[x0+x*R*end,y0+y*R*end],i%5===0?'#bba780':'#58706b',1);
    if (i%5===0) line([x0,y0],[x0+x*R,y0+y*R],'#2b4244');
  }
  for (let i=1;i<=rings;i++) {
    const t=Math.tanh(k*i*.5),r=R*((1.-blend)*t+blend*Math.tanh(i*k));
    circle(x0,y0,r,'#3a5051',1);
    if (labels && r<R-12) text(i+'',x0+r-5,y0-4,11,'#83a49d','right');
  }
  const eye=planar(camera.position);
  const heading=camera.yaw;
  // All possible horizontal bearings in the actual pitched view rectangle.
  // When it contains a vertical ray in its interior, every bearing is visible.
  const ty=Math.tan(camera.fov*.5);
  const front=Math.cos(camera.pitch)-Math.abs(Math.sin(camera.pitch))*ty;
  const hf=front<0?Math.PI:Math.atan2(ty*width/height,front);
  const focus=[],extent=5;
  for (let j=1;j<13;j++) focus.push(planar(unitAlong(camera.position,heading-hf,extent*j/13)));
  for (let j=-36;j<=36;j++) {
    const a=heading+hf*j/36;
    focus.push(planar(unitAlong(camera.position,a,extent)));
  }
  for (let j=12;j>0;j--) focus.push(planar(unitAlong(camera.position,heading+hf,extent*j/13)));
  ctx.beginPath();ctx.moveTo(...eye);
  for (const xy of focus) ctx.lineTo(...xy);
  ctx.closePath();ctx.fillStyle='rgba(245,190,87,.103)';ctx.fill();
  const cell=scene.lattice;
  if (cell && camera.eyeHeight>=cell.bottom && camera.eyeHeight<=cell.top) {
    // Nearby context in the folded eye chart. Only the survey drawing is
    // layer-limited. The primary sight rays continue by the analytic walk.
    if (!scene.surveyPieces) {
      const tiles=tessellate({p:cell.p,q:cell.q,yaw:cell.yaw,curvature:scene.curvature,
        layers:cell.p<=6?3:2,maxCells:240});
      const w=.5*(1.-cell.doorWidth/cell.side);
      scene.surveyPieces=tiles.edges.map(e=>{
        const n=10;
        const arc=(a,b)=>Array.from({length:n+1},(_,i)=>unitLerp(e.a,e.b,a+(b-a)*i/n));
        return [arc(0,w),arc(1-w,1),arc(w,1-w)];
      });
    }
    const eyeChart=foldIntoCell(cell,camera.position);
    const ca=Math.cos(eyeChart.rotation),sa=Math.sin(eyeChart.rotation);
    const open=camera.eyeHeight<cell.bottom+cell.doorHeight;
    for (const pieces of scene.surveyPieces) {
      for (let i=0;i<(open?2:3);i++) {
        ctx.beginPath();
        for (const [j,p] of pieces[i].entries()) {
          const w=local(eyeChart.position,p);
          const point=world(camera.position,[w[0]*ca+w[1]*sa,w[1]*ca-w[0]*sa]);
          const xy=planar(point);
          if (j) ctx.lineTo(...xy); else ctx.moveTo(...xy);
        }
        ctx.strokeStyle='#98b9b2';ctx.lineWidth=1.32;ctx.stroke();
      }
    }
  }
  for (const f of scene.faces) {
    const crosses=f.bottom<=camera.eyeHeight && f.top>=camera.eyeHeight;
    if (!crosses) continue;
    const color=f.interactive?'#f2b256':f.solid?'#aecac3':'#758d83';
    if (f.kind===0) {
      const a=scene.points[f.ia],b=scene.points[f.ib];
      const steps=f.annulus?72:blend===1?1:Math.max(2,Math.min(64,Math.ceil(f.L*R*.086)));
      ctx.beginPath();ctx.moveTo(...planar(a));
      for (let j=1;j<=steps;j++) {
        const xy=planar(unitLerp(a,b,j/steps));
        if (f.annulus) {
          const [inner,outer,u,v]=f.annulus;
          const r=Math.hypot(f.u0+f.len*(j-.5)/steps-u,camera.eyeHeight-f.bottom+f.v0-v);
          if (r<inner || r>outer) {ctx.moveTo(...xy);continue;}
        }
        ctx.lineTo(...xy);
      }
      ctx.lineWidth=f.interactive?2.4:1.45;
      ctx.strokeStyle=color;ctx.stroke();
    } else if (f.kind===5) {
      const L=lineFrame(c,f.line,k),[x,y]=L.e;
      const steps=blend===1?1:Math.max(48,Math.min(320,Math.ceil(R*.32)));
      ctx.beginPath();
      for (let i=0;i<=steps;i++) {
        const t=Math.PI*(i/steps-.5),v=L.sech*Math.sin(t);
        const scale=R*(blend+(1-blend)/(1+L.sech*Math.cos(t)));
        const px=x0+scale*(L.T*x-v*y),py=y0-scale*(L.T*y+v*x);
        if (i) ctx.lineTo(px,py);else ctx.moveTo(px,py);
      }
      ctx.lineWidth=2.25;ctx.strokeStyle=color;ctx.stroke();
    } else if (f.kind===3) {
      ctx.beginPath();
      for (let i=0;i<18;i++) {
        const q=planar(unitAlong(scene.points[f.center],i*TAU/18,f.R));
        if (i) ctx.lineTo(...q); else ctx.moveTo(...q);
      }
      ctx.closePath();ctx.fillStyle=color;ctx.fill();
    }
  }
  // Artist-declared measurement traces below or above the current eye slice.
  for (const guide of scene.source.guides ?? []) {
    const a=point(guide.a),b=point(guide.b);
    const steps=blend===1?1:Math.max(10,Math.ceil(unitDistance(a,b)*12));
    const color=guide.color ?? '#e4b879';
    ctx.strokeStyle=color;ctx.lineWidth=guide.width ?? 1.55;
    ctx.beginPath();ctx.moveTo(...planar(a));
    for (let i=1;i<=steps;i++) ctx.lineTo(...planar(unitLerp(a,b,i/steps)));
    if (guide.dash) ctx.setLineDash([4,4]);
    ctx.stroke();ctx.setLineDash([]);
    if (guide.dots) {
      circle(...planar(a),2.6,color);circle(...planar(b),2.6,color);
    }
  }
  for (const light of scene.lights) if (light.active) {
    const xy=planar(light.position);
    circle(...xy,3,'#e4ae5d');circle(...xy,6,'#ecb96666',1);
  }
  const end=planar(unitAlong(camera.position,heading,.55));
  line(eye,end,'#ffcd7d',2.5);
  circle(...eye,7,'#ffcc793d');circle(...eye,3.5,'#ffe3a1');
  circle(x0,y0,R,'#9dada0',1.3);
  if (labels) {
    const size=Math.max(10,Math.min(15,width*.026));
    const name=blend===1?'KLEIN':blend===0?'POINCARÉ':'P → K  '+(blend*100).toFixed(0)+'%';
    text(name+'   /   K '+scene.curvature.toFixed(3),x0,Math.max(size+3,(y0-R)*.56),size,'#dec59b');
    text('H²   ·   z '+camera.eyeHeight.toFixed(2)+'    /    Δρ 1.00',x0,Math.min(height-4,y0+R+(y0-R)*.79),size-1);
  }
  ctx.restore();
}
