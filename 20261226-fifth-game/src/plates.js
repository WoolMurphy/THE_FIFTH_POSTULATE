/* THE FIFTH POSTULATE · D / FP.game.Plates
 * Seven post-game instruments. The entire reading comes from one immutable
 * FP.world.workshop view. The drawing is not a second puzzle state machine.
 */
(function installPlates(root) {
  'use strict';
  const game=(root.FP??={}).game??={};
  const {PI,cos,sin,abs,hypot,sign}=Math;
  const tau=2*PI, W=720, H=260, density=2;
  const descriptions=new WeakMap();
  const typeface='"Microsoft YaHei UI","Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif';
  const polar=(x,y,r,a)=>[x+r*cos(a),y-r*sin(a)];
  const within=(v,a,b)=>Number.isFinite(v)&&a<=v&&v<=b;
  const onDisk=q=>q&&Number.isFinite(q.x)&&Number.isFinite(q.y)&&hypot(q.x,q.y)<1;
  const series=(arr,test)=>Array.isArray(arr)&&arr.length>=2&&arr.length<=512&&arr.every(test);
  function requirePlot(ok){if(!ok)throw new RangeError('仪表读数无效');}

  function makePen(c,high,compact){
    const bg='#0a1816',face='#132a25',shade='#1e3931';
    const ink=high?'#ffffff':'#eee8d5', brass=high?'#ffe3a3':'#dab77e';
    const live=high?'#abffdb':'#a5e0c9', rust=high?'#ffc498':'#e6a379';
    const edge=high?'#9dbfad':'#638778',hair=high?'#506d62':'#304f45';
    const scale=high||compact?1.16:1;
    function finish(color,w,fill,dash){
      if(fill){c.fillStyle=fill;c.fill();}
      if(color&&w>0){
        c.strokeStyle=color;c.lineWidth=w*scale;
        if(dash)c.setLineDash(dash);
        c.stroke();
        if(dash)c.setLineDash([]);
      }
    }
    function path(points,color=edge,w=1,fill,dash){
      c.beginPath();c.moveTo(...points[0]);
      for(let i=1;i<points.length;++i)c.lineTo(...points[i]);
      if(fill)c.closePath();
      finish(color,w,fill,dash);
    }
    function line(x,y,u,v,color=edge,w=1,dash){
      path([[x,y],[u,v]],color,w,null,dash);
    }
    function box(x,y,w,h,color=edge,thick=1,fill){
      path([[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]],color,thick,fill);
    }
    function circle(x,y,r,color=edge,w=1,fill){
      c.beginPath();c.arc(x,y,r,0,tau);
      finish(color,w,fill);
    }
    function arc(x,y,r,a,b,color,w){
      c.beginPath();c.arc(x,y,r,-a,-b,b>a);
      finish(color,w);
    }
    function label(x,y,text,color=ink,size=22,mono=false){
      if(compact)size=mono||String(text).length>=10?24:26;
      c.fillStyle=color;c.font='600 '+size+'px '+(mono?'Consolas,"Courier New",monospace':typeface);
      c.fillText(String(text),x,y);
    }
    function screw(x,y,r=5){
      circle(x,y,r,edge,1.3,bg);
      line(x-.45*r,y+.45*r,x+.45*r,y-.45*r,edge,1.5);
    }
    function lozenge(x,y,r,color=brass,fill=bg){
      path([[x-r,y],[x,y-r],[x+r,y],[x,y+r]],color,1.9,fill);
    }
    function partition(x){
      line(x,30,x,H-30,hair,1.3);
      for(const y of [22,H-22])circle(x,y,2,edge,1);
    }
    function base(){
      c.fillStyle=bg;c.fillRect(0,0,W,H);
      for(let i=15;i<W-5;i+=20)line(i,10,i,H-10,'#538a7521',.8);
      for(let j=10;j<H;j+=20)line(12,j,W-12,j,'#538a7521',.8);
      path([[16,4],[W-16,4],[W-4,16],[W-4,H-16],[W-16,H-4],[16,H-4],
        [4,H-16],[4,16],[16,4]],edge,1.3);
      for(const x of [17,W-17])for(const y of [17,H-17])screw(x,y);
    }
    return {bg,face,shade,ink,brass,live,rust,edge,hair,compact,
      path,line,box,circle,arc,label,screw,lozenge,partition,base};
  }

  // The dotted trace is a sampled orbit of fixed-axis translations. Only
  // the arrow shafts are geodesics. Treating both as geodesics is incorrect.
  function registration(d,p){
    const point=onDisk;
    const arrow=a=>a&&point(a.hole)&&point(a.tip)&&series(a.shaft,point);
    requirePlot(series(p.trace,point)&&arrow(p.actual)&&arrow(p.ref)&&point(p.via?.hole)&&
      within(p.angleError,-PI-1e-8,PI+1e-8)&&within(p.tolerance,1e-7,1)&&
      within(p.holeError,0,10)&&within(p.tipError,0,10)&&
      ['forward','reverse'].includes(p.mode)&&['XY','YX'].includes(p.sequence));
    const cx=119,cy=139,R=98;
    const project=q=>[cx+R*q.x,cy-R*q.y];
    d.partition(251);d.partition(466);
    d.circle(cx,cy,R+4,d.hair,1.5,d.face);
    d.circle(cx,cy,R,d.edge,1.6,d.bg);
    for(const s of [.5,1,1.5,2,2.5])d.circle(cx,cy,R*Math.tanh(s/2),d.hair,1);
    for(let i=0;i<32;i++){
      const angle=i*tau/32;
      d.path([polar(cx,cy,R,angle),polar(cx,cy,i%4?R-4:0,angle)],i%4?d.edge:d.hair,1.2);
    }
    d.line(cx-R,cy,cx+R,cy,d.edge,1.4);
    d.line(cx,cy-R,cx,cy+R,d.edge,1.4);
    d.label(cx,22,'北',d.ink,21);d.label(235,cy,'东',d.ink,21);
    d.path(p.trace.map(project),d.ink,2,null,[3,5]);
    d.lozenge(...project(p.via.hole),5,d.ink);
    const actual=p.actual,ref=p.ref;
    const [rx,ry]=project(ref.hole),[tx,ty]=project(ref.tip);
    d.path(ref.shaft.map(project),d.brass,4.8,null,[5,4]);
    d.circle(rx,ry,8,d.brass,2.3);
    d.lozenge(tx,ty,7,d.brass);
    const shaft=actual.shaft.map(project);
    const [hx,hy]=project(actual.hole),[x,y]=project(actual.tip);
    // The inverse disk translation at the tip has positive real derivative.
    // Negate the direction from tip back to hole in that chart. The final
    // heading is then exact even when the sampled shaft is strongly curved.
    const h=actual.hole,t=actual.tip;
    const a=Math.atan2(t.y-h.y,t.x-h.x)-Math.atan2(t.y*h.x-t.x*h.y,1-t.x*h.x-t.y*h.y);
    d.path(shaft,d.live,2.6);
    d.path([[x,y],polar(x,y,8,a+2.52),polar(x,y,8,a-2.52)],d.live,1.5,d.live);
    d.circle(hx,hy,4,d.live,2.4,d.bg);

    // The two directions are based at different holes. C first transports
    // the actual direction to the reference hole. Positive error is CCW.
    const X=358,Y=115,home=PI/2,theta=home+p.angleError;
    d.circle(X,Y,91,d.edge,1.2,d.face);d.circle(X,Y,86,d.hair,1.5,d.bg);
    for(let i=0;i<48;i++){
      const t=home+i*tau/48;
      d.path([polar(X,Y,85,t),polar(X,Y,i%4?80:74,t)],i%4?d.edge:d.ink,i%4?1:1.6);
    }
    d.line(X-68,Y,X+68,Y,d.hair);
    d.line(X,Y+68,X,Y-71,d.brass,2.1,[5,5]);
    d.path([[X-6,Y-93],[X,Y-83],[X+6,Y-93]],d.brass,1.5,d.brass);
    d.label(X-98,Y,'+',d.brass,22,true);d.label(X+98,Y,'−',d.brass,22,true);
    if(abs(p.angleError)>1e-6)d.arc(X,Y,43,home,theta,d.live,3);
    d.path([polar(X,Y,76,theta),polar(X,Y,4.6,theta+PI/2),
      polar(X,Y,-14,theta),polar(X,Y,4.6,theta-PI/2)],d.live,1.2,d.live);
    d.screw(X,Y,6);
    d.label(X,229,'平移后转差');

    const feed=p.mode==='forward'?'正送':'倒车';
    d.label(588,35,feed+' · '+(p.sequence==='XY'?'东→北':'北→东'),d.brass);
    // One division is one acceptance tolerance. A chevron is off-scale,
    // not a clipped measurement masquerading as exactly four tolerances.
    for(const [i,e] of [p.holeError,p.tipError].entries()){
      const y=87+61*i,x0=518,L=41;
      const ratio=e/p.tolerance;
      d.label(492,y,i?'尖':'孔');
      d.box(x0,y-11,L*4,22,d.edge,1.4,d.face);
      d.box(x0,y-11,L,22,d.brass,1,d.shade);
      for(let j=0;j<4;++j)d.line(x0+2+j*9,y+9,x0+10+j*9,y-9,d.edge);
      for(let j=1;j<16;++j)d.line(x0+j*L/4,y+11,x0+j*L/4,j%4?y+5:y-11,
        j===4?d.brass:d.edge,j%4?1:1.7);
      if(ratio<=4){
        const x=x0+L*ratio;
        d.line(x,y-10,x,y+13,d.live,3.5);
        d.path([[x-7,y-21],[x+7,y-21],[x,y-10]],d.live,1.5,d.live);
      }else{
        d.line(666,y,696,y,d.rust,2.6);d.path([[687,y-7],[696,y],[687,y+7]],d.rust,2.8);
      }
    }
    for(let i=0;i<5;i++)d.label(518+41*i,186,i,i===1?d.brass:d.ink,21,true);
    d.label(592,229,'误差 / 容差');
  }

  // Common orthographic strip recorder. These are functions of position,
  // not pictures of an embedded surface. Both axes use a linear scale.
  function chart(d,lo,hi,yMax,divisions){
    const x=t=>48+366*(t-lo)/(hi-lo), y=h=>190-164*h/yMax;
    d.box(48,26,366,164,d.hair,1.5,d.face);
    for(let n=1;n<divisions;n++)d.line(48+366*n/divisions,26,48+366*n/divisions,190,d.hair,1);
    for(let i=0;i<=4;++i){
      const h=i*yMax/4;
      d.line(43,y(h),414,y(h),i===0?d.edge:d.hair,i===0?1.8:1.2);
      if(Number.isInteger(h))d.label(31,y(h),h,d.ink,20,true);
    }
    d.line(48,26,48,190,d.edge,1.5);
    return {x,y};
  }

  function layers(d,p){
    const bounded=n=>within(n,0,p.maxH);
    const good=q=>q&&bounded(q.h)&&bounded(q.slope);
    requirePlot(p.maxH===4&&within(p.total,.6,4)&&within(p.boundary,.08*p.total,.92*p.total)&&
      typeof p.curvedFirst==='boolean'&&good(p.actual)&&good(p.target)&&
      series(p.actual.profile,q=>q&&within(q.x,0,p.total+1e-10)&&bounded(q.y)));
    const {x,y}=chart(d,0,p.total,p.maxH,6);
    const cut=x(p.boundary),end=x(p.total);
    d.partition(433);
    d.line(cut,24,cut,207,d.brass,1.8,[5,5]);
    const points=p.actual.profile.map(t=>[x(t.x),y(t.y)]);
    d.path([[48,190],...points,[end,190]],null,0,'#a5e0c914');
    d.path(points,d.live,3.4);
    const joint=p.actual.profile.reduce((a,b)=>abs(a.x-p.boundary)<abs(b.x-p.boundary)?a:b);
    d.lozenge(cut,y(joint.y),4.5,d.ink);
    // C supplies just the exit width and derivative of the old sample.
    // Draw a short dashed tangent, never invent a target profile.
    const q=p.target,delta=.17*p.total;
    d.line(x(p.total-delta),y(q.h-delta*q.slope),end,y(q.h),d.brass,3,[7,5]);
    d.circle(end,y(q.h),7.5,d.brass,2.4);
    d.circle(end,y(p.actual.h),4,d.live,1.6,d.live);
    for(const [a,b,bent] of [[48,cut,p.curvedFirst],[cut,end,!p.curvedFirst]]){
      d.box(a,205,b-a,36,d.edge,1.3,bent?d.shade:d.face);
      if(bent){
        for(let u=a+3;u<b-18;u+=10)d.line(u,238,u+15,208,d.edge,.85);
      }else{
        for(const v of [211,235])d.line(a+3,v,b-3,v,d.edge,1);
      }
      d.box((a+b)/2-14,207,28,32,null,0,bent?d.shade:d.face);
      d.label((a+b)/2,223,bent?'弯':'平',bent?d.brass:d.ink);
    }

    // A common linear sweep lets the long and short hands be read against
    // the same engraved scale. Old exit measurements remain fixed stops.
    const X=568,Y=151,A=n=>(7/6-n/3)*PI;
    for(const r of [110,67]){
      d.arc(X,Y,r,A(0),A(4),d.edge,1.8);
      d.arc(X,Y,r-11,A(0),A(4),d.hair,1.5);
      for(let j=0;j<=40;++j){
        const a=A(j/10);
        d.path([polar(X,Y,r,a),polar(X,Y,r-(j%5?5:11),a)],j%5?d.edge:d.ink,j%5?1.1:1.8);
      }
    }
    for(let i=0;i<=4;++i)d.label(...polar(X,Y,d.compact?125:129,A(i)),i,d.ink,21,true);
    for(const [r,key] of [[110,'h'],[67,'slope']]){
      const a=A(q[key]),b=A(p.actual[key]);
      d.path([polar(X,Y,r+7,a-.053),polar(X,Y,r-2,a),polar(X,Y,r+7,a+.053)],d.brass,1.8,d.brass);
      const top=polar(X,Y,r-5,b);
      if(key==='h'){
        d.path([[X,Y],top],d.live,3);
        d.path([top,polar(X,Y,r-16,b-.046),polar(X,Y,r-16,b+.046)],d.live,1.7,d.live);
      }else{
        d.path([[X,Y],top],d.bg,8);
        d.path([[X,Y],top],d.ink,3.6,null,[6,4]);
        d.circle(...top,4.6,d.ink,2,d.bg);
      }
    }
    d.screw(X,Y,8);
    d.label(X,d.compact?239:234,'长针宽度　短针展宽率',d.ink,21);
  }

  function returns(d,p){
    const bounded=n=>within(n,0,p.maxDistance);
    requirePlot(p.maxDistance===4&&within(p.range,.1,5)&&within(p.u,-p.range,p.range)&&
      Number.isInteger(p.tickLimit)&&within(p.tickLimit,1,999)&&bounded(p.odd)&&bounded(p.even)&&
      within(p.tolerance,1e-5,.02)&&Number.isFinite(p.difference)&&
      abs(p.difference-p.odd+p.even)<1e-8&&
      series(p.streams,q=>q&&within(q.u,-p.range,p.range)&&bounded(q.odd)&&bounded(q.even)));
    const {x,y}=chart(d,-p.range,p.range,p.maxDistance,8);
    const carriage=x(p.u);
    d.partition(438);
    d.path(p.streams.map(s=>[x(s.u),y(s.even)]),d.brass,3.3,null,[7,5]);
    d.path(p.streams.map(s=>[x(s.u),y(s.odd)]),d.live,3.1);
    d.line(carriage,26,carriage,198,d.ink,1.8);
    d.circle(carriage,y(p.even),7,d.brass,2.4);
    d.lozenge(carriage,y(p.odd),4,d.live,d.live);
    for(let n=-12;n<=12;n++){
      const t=x(p.range*n/12);
      d.line(t,191,t,n%3?197:203,d.edge,n%3?1:1.6);
    }
    d.path([[carriage-7,210],[carriage,199],[carriage+7,210]],d.ink,1.2,d.ink);
    for(const s of [-1,0,1])d.label(x(s*p.range),230,
      s===0?'0':(s>0?'+':'−')+p.tickLimit,d.ink,21,true);

    // Full-length tape. Opposite index tabs indicate the two arrivals.
    const start=470,stop=690,mid=(start+stop)/2,step=(stop-start)/p.maxDistance;
    d.label(515,32,'反面 ／',d.live);d.label(644,32,'正面 ＼',d.brass);
    d.box(start,64,stop-start,28,d.edge,1.4,d.face);
    for(let i=0;i<=32;++i){
      const t=start+(stop-start)*i/32;
      d.line(t,92,t,i%4?85:73,i%4?d.edge:d.ink,i%4?1:1.6);
    }
    for(const [v,sgn,color] of [[p.odd,1,d.live],[p.even,-1,d.brass]]){
      const t=start+step*v,base=sgn>0?53:103;
      d.path([[t-7,base],[t+7,base],[t,base+sgn*10]],color,1.5,color);
      d.line(t,base+sgn*10,t,78,color,2.8);
    }

    // Centre the even two-turn return and magnify horizontal distance ×40.
    // Two diagonal centrelines cross iff their centre gap <= one tolerance.
    d.label(mid,131,'双圈印对中　×40',d.ink,21);
    const zoom=40*step,limit=p.tolerance*zoom,offset=p.difference*zoom;
    const Y=198,b=22;
    d.box(454,157,252,82,d.edge,1.4,d.face);
    for(let j=0;j<=18;j++){
      const t=460+j*13.3;
      d.box(t,161,5,5,d.hair,1,d.bg);d.box(t,230,5,5,d.hair,1,d.bg);
    }
    d.box(mid-limit,171,2*limit,54,d.edge,1,d.shade);
    d.line(start,Y,stop,Y,d.edge,1,[4,4]);
    // Round line caps could let two *failed* impressions touch, especially
    // at tooth 65. A tapered punch stays inside the exact horizontal span.
    function punch(x1,y1,x2,y2,color){
      const dx=x2-x1,dy=y2-y1;
      const width=Math.min(2.2,.12*dx)/hypot(dx,dy);
      const at=(t,s)=>[x1+t*dx-s*width*dy,y1+t*dy+s*width*dx];
      d.path([[x1,y1],at(.15,1),at(.85,1),[x2,y2],at(.85,-1),at(.15,-1)],null,0,color);
    }
    punch(mid-limit/2,Y-b,mid+limit/2,Y+b,d.brass);
    if(abs(offset)<=stop-mid){
      const t=mid+offset;
      const left=Math.max(458,t-limit/2),right=Math.min(702,t+limit/2);
      const ordinate=x=>Y-(x-t)*2*b/limit;
      punch(left,ordinate(left),right,ordinate(right),d.live);
    }else{
      const s=sign(offset),t=mid+s*110;
      d.path([[t-s*12,Y-9],[t,Y],[t-s*12,Y+9]],d.live,3.6);
      d.line(t-s*36,Y,t,Y,d.live,3.6);
    }
  }

  function groundScope(d,cx,cy,R){
    d.circle(cx,cy,R+4,d.hair,1.5,d.face);
    d.circle(cx,cy,R,d.edge,1.6,d.bg);
    for(const s of [.5,1,1.5,2,2.5])d.circle(cx,cy,R*Math.tanh(s/2),d.hair,1);
    d.line(cx-R,cy,cx+R,cy,d.hair,1.3);
    d.line(cx,cy-R,cx,cy+R,d.hair,1.3);
    for(let k=0;k<40;k++){
      const a=k*tau/40;
      d.path([polar(cx,cy,R,a),polar(cx,cy,R-(k%5?3:7),a)],d.edge,1.1);
    }
    return q=>[cx+R*q.x,cy-R*q.y];
  }

  // L01. Separate the disk projection from the actual, intrinsically flat
  // vertical plane through arm B. A single Euclidean 3D ruler would lie.
  function brace(d,p){
    const valid=t=>t&&within(t.beta,0,PI)&&within(t.span,2.4,2.8)&&
      series(t.armB,onDisk)&&series(t.brace,onDisk);
    requirePlot(valid(p)&&(!p.mark||valid(p.mark))&&series(p.armA,onDisk)&&onDisk(p.origin)&&
      within(p.target,2.46,2.74)&&within(p.tolerance,.001,.02)&&within(p.b,.1,3)&&
      within(p.horizontal,-p.b,p.b)&&within(p.height,0,p.b));
    d.partition(244);d.partition(467);
    const project=groundScope(d,125,111,92);
    const joint=(position,color)=>{
      d.circle(...position,6,color,2.2,d.bg);d.circle(...position,1.7,color,1,color);
    };
    const [a,b]=[p.armA.at(-1),p.armB.at(-1)].map(project);
    if(p.mark){
      d.path(p.mark.brace.map(project),d.rust,2.4,null,[5,5]);
      d.path(p.mark.armB.map(project),d.rust,2.4,null,[5,5]);
      d.lozenge(...project(p.mark.armB.at(-1)),7,d.rust);
    }
    d.path(p.armA.map(project),d.brass,4);
    d.path(p.armB.map(project),d.live,4);
    d.path(p.brace.map(project),d.ink,2.5);
    d.screw(...project(p.origin),5);
    joint(a,d.brass);joint(b,d.live);
    d.label(125,232,'地面投影');

    const X=355,Y=150,r=84,t=polar(X,Y,r,p.beta);
    d.arc(X,Y,95,0,PI,d.edge,1.5);d.arc(X,Y,83,0,PI,d.hair,1);
    for(let n=0;n<=36;n++){
      const angle=n*PI/36;
      d.path([polar(X,Y,95,angle),polar(X,Y,n%3?90:83,angle)],n%3?d.edge:d.ink,n%3?1.2:1.7);
    }
    d.line(X-100,Y,X+100,Y,d.edge,1.5);
    d.line(X,Y+8,X,Y-96,d.hair,1.3);
    if(p.mark){
      const old=polar(X,Y,r,p.mark.beta);
      d.path([[X,Y],old],d.rust,2.7,null,[5,5]);
      d.lozenge(...old,7,d.rust);
    }
    d.path([[X,t[1]],t,[t[0],Y]],d.edge,1.6,null,[4,5]);
    d.path([[X,Y],t],d.live,4.4);
    d.screw(X,Y,7);joint(t,d.live);
    d.label(X,30,'竖');d.label(X-r,181,'南');d.label(X+r,181,'北');
    d.label(X,232,'短臂侧视');

    const x=s=>494+460*(s-2.4),window=460*p.tolerance;
    d.label(586,30,'两端跨度');
    d.box(494,68,184,25,d.edge,1.5,d.face);
    d.box(x(p.target)-window,65,2*window,31,d.brass,1.8,d.shade);
    for(let i=0;i<=40;i++){
      const u=494+4.6*i;
      d.line(u,93,u,i%5?87:76,i%5?d.edge:d.ink,i%5?1:1.5);
    }
    if(p.mark)d.line(x(p.mark.span),54,x(p.mark.span),100,d.rust,2.7,[4,4]);
    const pin=x(p.span);
    d.line(pin,68,pin,95,d.live,3);
    d.path([[pin-7,56],[pin,67],[pin+7,56]],d.live,1,d.live);
    for(let i=0;i<3;i++)d.label(494+92*i,114,(2.4+.2*i).toFixed(1),d.ink,21,true);
    const mid=586,delta=1840*(p.span-p.target);
    d.box(494,157,184,36,d.edge,1.5,d.face);
    for(const s of [-1,1]){
      const u=mid+s*4*window;
      d.path([[u+s*8,151],[u,151],[u,199],[u+s*8,199]],d.brass,3);
    }
    d.line(mid,153,mid,197,d.edge,1.5,[4,4]);
    if(abs(delta)<=92){
      const t=mid+delta;
      d.line(t,158,t,193,d.live,3.3);
      d.lozenge(t,175,6,d.live);
    }else{
      const s=sign(delta),t=mid+s*108;
      d.line(t-s*51,175,t,175,d.live,3.6);
      d.path([[t-s*10,166],[t,175],[t-s*10,184]],d.live,3.6);
    }
    d.label(mid,232,'跨度差 ×4');
  }

  // L06. Each loop remembers the direction of its own run. Only untested
  // loops follow the next-run selector. Never use a precomputed answer.
  function octagon(d,p){
    const loop=t=>t&&series(t.path,onDisk)&&abs(t.dir)===1&&typeof t.tested==='boolean'&&
      (!t.tested||(within(t.angle,-PI-1e-8,PI+1e-8)&&series(t.needles,q=>within(q?.yaw,-PI-1e-8,PI+1e-8))
        &&t.needles.length===t.path.length));
    requirePlot(series(p.vertices,onDisk)&&p.vertices.length===8&&series(p.chord,onDisk)&&
      Number.isInteger(p.a)&&Number.isInteger(p.b)&&p.a!==p.b&&p.vertices[p.a]&&p.vertices[p.b]&&
      p.tracks?.length===2&&p.tracks.every(loop)&&loop(p.outer));
    const X=135,Y=130,project=q=>[X+136*q.x,Y-136*q.y];
    const colors=[d.live,d.brass,d.ink];
    const k=(p.b-p.a+8)%8;
    d.partition(267);
    d.circle(X,Y,136*hypot(p.vertices[0].x,p.vertices[0].y),d.hair,1.5,d.bg);
    for(const q of p.vertices)d.path([[X,Y],project(q)],d.hair);
    const shared=p.chord.map(project);
    const rims=p.tracks.map((track,i)=>{
      const count=i?8-k:k;
      const step=(track.path.length-1)/(count+1);
      requirePlot(Number.isInteger(step)&&step>=2);
      const points=(track.dir>0?track.path.slice(0,-step):track.path.slice(step)).map(project);
      const chord=(i===0)===(track.dir>0)?shared.slice().reverse():shared;
      if(count>1)d.path(points.concat(chord),null,0,colors[i]+'23');
      return points;
    });
    d.path(shared,d.ink,2.6);
    for(const [i,points] of rims.entries()){
      d.path(points,colors[i],3.5,null,i?[6,4]:null);
    }
    for(const [i,q] of p.vertices.entries()){
      const [x,y]=project(q);
      const a=Math.atan2(q.y,q.x);
      if(i===p.a)d.circle(x,y,6,d.live,2.6,d.bg);
      else if(i===p.b)d.lozenge(x,y,7,d.brass);
      else d.circle(x,y,2.5,d.edge,1.1,d.ink);
      d.label(...polar(X,Y,110,a),i+1,i===p.a?d.live:i===p.b?d.brass:d.ink,21,true);
    }
    for(const [i,loop] of [...p.tracks,p.outer].entries()){
      const x=345+143*i,y=109,r=58,color=colors[i];
      const recent=p.last===['a','b','rim'][i];
      d.label(x,29,['甲路','乙路','外圈'][i],color);
      d.circle(x,y,r+3,recent?color:d.hair,recent?2.4:1.5,d.face);
      d.circle(x,y,r-2,d.edge,1.2,d.bg);
      for(let j=0;j<24;j++){
        const t=tau*j/24;
        d.path([polar(x,y,r-2,t),polar(x,y,r-(j%3?7:12),t)],j%3?d.edge:d.ink,1.2);
      }
      d.line(x,y+39,x,y-48,d.edge,1.5,[4,4]);
      d.path([[x-6,y-r-5],[x,y-r+4],[x+6,y-r-5]],d.ink,1,d.ink);
      d.box(x-57,184,114,57,d.edge,1.2,d.face);
      if(loop.tested){
        const a=PI/2+loop.angle;
        d.path([polar(x,y,r-10,a),polar(x,y,4,a+PI/2),polar(x,y,-13,a),
          polar(x,y,4,a-PI/2)],color,1.4,color);
        // Unwrap each short sample increment in the fixed disk frame. The
        // final bearing alone cannot distinguish a full turn from zero.
        d.line(x-56,212.5,x+56,212.5,d.edge,1.1,[4,4]);
        for(const s of [-1,1])for(const t of [-1,1])
          d.line(x-56*s,212.5+24*t,x-49*s,212.5+24*t,d.edge,1.4);
        let total=0;
        const strip=loop.needles.map(({yaw},j,pts)=>{
          const delta=j?yaw-pts[j-1].yaw:0;
          total+=Math.atan2(sin(delta),cos(delta));
          requirePlot(abs(total)<=tau+1e-8);
          return [x-52+104*j/(pts.length-1),212.5-24*total/tau];
        });
        d.path(strip,color,2.3);
        d.circle(...strip.at(-1),2.9,color,1,color);
      }else d.label(x,212.5,'未跑',d.ink,21);
      d.screw(x,y,6);
    }
  }

  function bridge(d,p){
    requirePlot(p.rails?.length===2&&p.rails.every(r=>series(r,onDisk))&&series(p.bridge,onDisk)&&
      p.feet?.length===2&&p.feet.every(onDisk)&&p.angles?.length===2&&p.angles.every(t=>within(t,0,PI))&&
      p.ready?.length===2&&p.ready.every(t=>typeof t==='boolean')&&within(p.target,1,1.2)&&
      Array.isArray(p.history)&&within(p.history.length,1,12)&&p.history.every(h=>within(h,p.target-1e-8,3.5)));
    d.partition(254);
    const project=groundScope(d,128,130,108);
    for(const track of p.rails){
      const rail=track.map(project);
      d.path(rail,d.brass,6.8);d.path(rail,d.face,2.8);
      for(const q of [rail[0],rail.at(-1)])d.circle(...q,4,d.brass,1.8,d.bg);
    }
    const span=p.bridge.map(project);
    d.path(span,d.live,6.5);d.path(span,d.bg,2);
    for(const [i,foot] of p.feet.entries()){
      const [x,y]=project(foot);
      d.circle(x,y,7,d.live,2.4,d.bg);
      if(p.ready[i])d.lozenge(x,y,3.2,d.ink,d.ink);
      else d.screw(x,y,3);
    }
    for(const [i,angle] of p.angles.entries()){
      const x=367+224*i,y=124,r=95;
      d.arc(x,y,r,0,PI,d.edge,2);
      d.arc(x,y,r-12,0,PI,d.hair,1.4);
      for(let j=0;j<=36;j++){
        const a=j*PI/36;
        d.path([polar(x,y,r,a),polar(x,y,r-(j%3?5:12),a)],j%3?d.edge:d.ink,1.4);
      }
      d.line(x-r,y,x+r,y,d.edge,1.5);
      d.line(x,y,x,y-r-4,d.brass,2.2,[6,4]);
      d.path([[x-7,y-r-10],[x,y-r],[x+7,y-r-10]],d.brass,1.3,d.brass);
      d.path([polar(x,y,r-6,angle),polar(x,y,4.5,angle+PI/2),
        [x,y+5],polar(x,y,4.5,angle-PI/2)],d.live,1.2,d.live);
      d.screw(x,y,6);
      d.label(x,151,(i?'右脚':'左脚')+(p.ready[i]?' · 可入槽':''),p.ready[i]?d.live:d.ink,21);
    }
    // Fixed vertical range; never renormalize as the old sample rolls out.
    d.box(342,181,347,58,d.hair,1.5,d.face);
    d.line(346,232,685,232,d.brass,1.5,[7,5]);
    for(let i=0;i<12;++i)d.line(679-i*29.5,234,679-i*29.5,238,d.edge,1.4);
    d.label(302,210,'桥长',d.ink,21);
    const samples=p.history.map((h,n)=>[679-(p.history.length-1-n)*29.5,232-46*(h-p.target)/(3.5-p.target)]);
    if(samples.length>1)d.path(samples,d.live,2.4);
    for(const q of samples)d.circle(...q,2.3,d.live,1,d.live);
    d.lozenge(...samples.at(-1),5,d.live);
  }

  // Upper half-plane area density per unit wall travel is 2 exp(-s).
  // The window ends at log(cap). Bins include the unseen tail at all zooms.
  function ash(d,p){
    const end=Math.log(p.cap);
    const triple=t=>t?.length===3&&t.every(v=>within(v,-1e-10,2+1e-10));
    requirePlot([6,12,24].includes(p.cap)&&series(p.profile,q=>q&&within(q.x,0,end+1e-9)&&within(q.y,0,2))&&
      p.filters?.length===2&&within(p.filters[0],0,p.filters[1])&&within(p.filters[1],0,end)&&
      triple(p.bins)&&triple(p.visible)&&within(p.target,.2,1.5)&&within(p.tail,0,1/3+1e-10));
    d.partition(438);
    const {x,y}=chart(d,0,end,2,6),splits=[0,...p.filters,end];
    const colors=[d.live,d.brass,d.ink];
    for(let i=0;i<3;i++){
      const lo=splits[i],hi=splits[i+1];
      if(hi-lo<1e-12)continue;
      const filled=p.profile.filter(q=>q.x>=lo-1e-10&&q.x<=hi+1e-10).map(q=>[x(q.x),y(q.y)]);
      d.path([[x(lo),190],...filled,[x(hi),190]],null,0,colors[i]+'46');
    }
    d.path(p.profile.map(q=>[x(q.x),y(q.y)]),d.ink,3.1);
    for(const [i,t] of p.filters.entries()){
      const u=x(t);
      d.line(u,30,u,195,colors[i],2.9,i?[6,4]:null);
      if(i)d.lozenge(u,52,6,d.brass);
      else d.circle(u,30,5,d.live,2.5,d.bg);
    }
    d.label(48,226,0,d.ink,21,true);
    d.label(230,226,'壁上行程');
    d.label(381,226,'ln '+p.cap,d.ink,21,true);
    const height=n=>164-67*n;
    for(const [i,mass] of p.bins.entries()){
      const u=490+83*i,top=height(mass),base=height(p.visible[i]);
      d.box(u-25,30,50,134,d.edge,1.4,d.face);
      d.box(u-24,base,48,164-base,null,0,colors[i]+'59');
      if(i===2){
        d.box(u-24,top,48,base-top,null,0,d.bg);
        // Clip hatch lines analytically to the *actual* fraction of ash
        // still beyond the window. Their width is never given a minimum.
        for(let j=0;j<48+base-top;j+=7){
          const t=Math.max(0,j-48),s=Math.min(base-top,j);
          d.line(u-24+j-t,top+t,u-24+j-s,top+s,d.ink,1.4);
        }
      }
      d.line(u-25,top,u+25,top,colors[i],3);
      d.label(u,188,['一盘','中盘','末盘'][i],colors[i]);
    }
    d.line(452,height(p.target),694,height(p.target),d.brass,1.8,[7,4]);
    for(const [u,s] of [[451,1],[696,-1]])d.path([[u,height(p.target)-5],[u+7*s,height(p.target)],
      [u,height(p.target)+5]],d.brass,1,d.brass);
    d.label(487,227,'尾量',d.ink,21);
    d.line(530,225,680,225,d.edge,2);
    for(let j=0;j<=12;++j)d.line(530+j*12.5,225,530+j*12.5,j%3?230:235,d.edge,1.5);
    const index=530+450*p.tail;
    d.path([[index-6,214],[index,224],[index+6,214]],d.ink,1,d.ink);
  }

  const plates=Object.freeze({
    L01:[brace,'左图为地面投影，中表显示短臂抬角。右侧量跨度，橙色虚线表示旧影。下表将跨度差放大四倍。'],
    L06:[octagon,'甲路实线，乙路虚线。三表把起针统一朝上，试跑后才显示归针。下图按顺序展开圆盘中的针向变化。'],
    L09:[bridge,'左图为保角圆盘，角规的竖线表示直角。右下折线记录最近的桥长，铜色虚线为锁桥跨度。'],
    L11:[ash,'曲线下的面积计灰量。三盘共用铜色均分线，末盘斜纹表示窗外尾量。'],
    L08:[registration,'左图绘出孔位轨迹与箭羽。铜色空心标记是参考位置，青色实线是实测位置。中针比对平移后的方向。右侧斜纹为容差，箭头表示超量程。'],
    L14:[layers,'图中实线为宽度，铜色短虚线为旧样出口切线。长针指宽度，短针指展宽率，铜色三角是旧样刻度。'],
    L16:[returns,'横轴为横轨齿号，纵轴为回程距离。实线菱形标出反面印，虚线圆圈标出正面印。右下放大印位差，箭头表示偏出窗口。']
  });
  function draw(canvas,v,opts={}){
    if(!canvas?.getContext||!v?.plot||typeof v.id!=='string'||!Object.hasOwn(plates,v.id))return false;
    const [render,description]=plates[v.id];
    let c,saved=false;
    try {
      c=canvas.getContext('2d');
      if(!c)return false;
      if(canvas.width!==W*density)canvas.width=W*density;
      if(canvas.height!==H*density)canvas.height=H*density;
      c.save();saved=true;
      c.setTransform(density,0,0,density,0,0);
      c.lineCap='round';c.lineJoin='round';c.textAlign='center';c.textBaseline='middle';
      c.setLineDash([]);
      const high=opts?.highContrast??canvas.ownerDocument?.getElementById?.('game')?.classList?.contains('high');
      const width=canvas.clientWidth;
      const pen=makePen(c,high,width>0&&width<440);
      pen.base();render(pen,v.plot);
      canvas.setAttribute?.('role','img');
      const existing=canvas.getAttribute?.('aria-label');
      if(!existing||existing===descriptions.get(canvas)){
        const alt=v.title?v.title+'。'+description:description;
        canvas.setAttribute?.('aria-label',alt);
        descriptions.set(canvas,alt);
      }
      return true;
    }catch(_){
      // The host keeps the textual readings and can remove this drawing.
      return false;
    }finally{
      if(saved)c.restore();
    }
  }
  game.Plates=Object.freeze({version:'1.0.0',draw});
})(globalThis);
