'use strict';
// Spoilers. These independent oracles use the Lorentz model, transfer
// matrices and a reversing deck transformation, not world.survey.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
require('../vendor/world.js');
require('../src/plates.js');
const Workshop=FP.world.workshop, Plates=FP.game.Plates;
const ids=['L01','L06','L08','L09','L11','L14','L16'];
const {PI,log,exp,cos,sin,cosh,sinh,asinh,atanh,acosh,abs,sqrt,hypot}=Math;
const tau=2*PI,live='#a5e0c9',brass='#dab77e',ink='#eee8d5';
const near=(a,b,eps=2e-11)=>assert.ok(Number.isFinite(a)&&abs(a-b)<=eps,
  'expected '+a+' to be within '+eps+' of '+b);
function same(a,b,eps){
  assert.equal(a.length,b.length);
  a.forEach((x,i)=>near(x,b[i],eps));
}
function play(id,...verbs){
  const machine=Workshop.create(id);
  for(const verb of verbs)assert.equal(machine.use(verb).ok,true,id+' '+verb);
  return machine;
}
function adjust(machine,k,from,to){
  for(const d of [-10,10,-1,1])while((to-from)/d>=1){
    const verb=k+(d>0?'+':'')+d;
    assert.ok(machine.use(verb).ok,verb);
    from+=d;
  }
  assert.equal(from,to);
  return machine;
}
function make08(i,j,xy=true,back=false){
  const m=Workshop.create('L08');
  if(xy)m.use('swap');
  if(back)m.use('reverse');
  adjust(m,'x',38,i);
  return adjust(m,'y',128,j);
}

// Record the coordinates sent to Canvas. Assertions are made after rendering,
// so a drawing failure cannot swallow an assertion in a mocked API call.
function canvas(){
  const paths=[],stamps=[],labels=[],attrs={};
  let points=[],arc=null,dash=[];
  const c={
    depth:0,save(){this.depth++;},restore(){this.depth--;},
    setTransform(...matrix){this.matrix=matrix;},
    beginPath(){points=[];arc=null;},
    moveTo(x,y){points.push([x,y]);},lineTo(x,y){points.push([x,y]);},
    closePath(){},
    arc(x,y,r,a,b,ccw=false){arc={x,y,r,a,b,ccw};},
    stroke(){paths.push({points,arc,dash,color:this.strokeStyle,width:this.lineWidth});},
    fill(){stamps.push({points,arc,color:this.fillStyle});},fillRect(){},
    setLineDash(next){dash=next.slice();},
    fillText(text,x,y){labels.push({text,x,y,font:this.font,color:this.fillStyle});}
  };
  return {paths,stamps,labels,attrs,c,
    getContext:key=>key==='2d'?c:null,setAttribute:(k,v)=>{attrs[k]=v;},getAttribute:k=>attrs[k]};
}
function checkBounds(p){
  const inside=([x,y])=>assert.ok(x>=0&&x<=720&&y>=0&&y<=260,'off plate '+x+' / '+y);
  assert.equal(p.width,1440);assert.equal(p.height,520);
  assert.equal(p.c.depth,0);assert.deepEqual(p.c.matrix,[2,0,0,2,0,0]);
  assert.equal(p.attrs.role,'img');assert.ok(p.attrs['aria-label']?.length);
  for(const {points,arc} of [...p.paths,...p.stamps]){
    for(const pt of points)inside(pt);
    if(arc){
      const {x,y,r,a,b,ccw}=arc;
      assert.ok(r>0&&Number.isFinite(r));
      const delta=ccw?-((a-b+tau)%tau):((b-a+tau)%tau);
      const span=abs(b-a)>=tau?tau:delta;
      for(let j=0;j<=32;j++)inside([x+r*cos(a+j*span/32),y+r*sin(a+j*span/32)]);
    }
  }
  // Conservative boxes for CJK and the actual numeric monospace labels.
  const boxes=[];
  for(const {text,x,y,font} of p.labels){
    assert.ok(text&&!/undefined|NaN|Infinity/.test(text));
    const h=Number(/ ([.\d]+)px/.exec(font)[1]);
    assert.ok(h>=20);
    const half=h*text.length*(font.includes('monospace')?.31:.5);
    inside([x-half,y-h/2]);inside([x+half,y+h/2]);
    for(const q of boxes)assert.ok(abs(x-q.x)>=half+q.half||abs(y-q.y)>=(h+q.h)/2,
      'label collision '+text+' / '+q.text);
    boxes.push({x,y,h,half,text});
  }
  return p;
}
function draw(v,options){
  const p=canvas();
  assert.ok(Plates.draw(p,v,options),'undrawn '+v.id);
  return checkBounds(p);
}
function freeze(a){
  if(a&&typeof a==='object'&&!Object.isFrozen(a)){
    for(const v of Object.values(a))freeze(v);
    Object.freeze(a);
  }
  return a;
}
test('workshop plates stay DOM-free, preserve FP and read a single frozen view',()=>{
  const sandbox={FP:{geometry:{},world:{},renderer:{},game:{sentinel:true}}};
  const neighbors={...sandbox.FP};
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../src/plates.js'),'utf8'),sandbox);
  for(const [key,v] of Object.entries(neighbors))assert.equal(sandbox.FP[key],v);
  assert.equal(sandbox.FP.game.sentinel,true);
  const c=canvas();
  for(const id of ids){
    const v=freeze(Workshop.create(id).view()),snapshot=structuredClone(v);
    const normal=draw(v),high=draw(v,{highContrast:true});
    assert.ok(normal.paths.some(p=>p.color===live));
    assert.ok(high.paths.some(p=>p.color==='#abffdb'));
    assert.ok(high.labels.some(p=>p.color==='#ffffff'));
    assert.deepEqual(v,snapshot);
    const publicReadings=new Proxy(v,{get(target,key){
      if(!['id','plot','title'].includes(key))throw Error('unexpected view field '+String(key));
      return target[key];
    }});
    assert.deepEqual(draw(publicReadings).paths,normal.paths);
    assert.ok(sandbox.FP.game.Plates.draw(c,v));
    assert.ok(c.attrs['aria-label'].includes(v.title));
    assert.ok(!normal.labels.some(l=>v.lines.includes(l.text)));
  }
  c.setAttribute('aria-label','host-owned');
  assert.ok(Plates.draw(c,Workshop.create('L08').view()));
  assert.equal(c.attrs['aria-label'],'host-owned');
});
test('a missing context, invalid reading or unsupported plate fails locally and balances save/restore',()=>{
  const v=Workshop.create('L08').view(),c=canvas();
  assert.equal(Plates.draw(null,v),false);
  assert.equal(Plates.draw({getContext:()=>null},v),false);
  assert.equal(Plates.draw({getContext(){throw Error('unavailable');}},v),false);
  for(const id of ['__proto__','constructor','L99',{},null,undefined])assert.equal(Plates.draw(c,{id,plot:{}}),false);
  const bad14=Workshop.create('L14').view(),bad16=Workshop.create('L16').view();
  const bad01=Workshop.create('L01').view(),bad06=Workshop.create('L06').view();
  const bad09=Workshop.create('L09').view(),bad11=Workshop.create('L11').view();
  bad01.plot.armB[0].x=1;
  bad06.plot.a=bad06.plot.b;
  bad09.plot.angles[0]=PI+1;
  bad11.plot.filters.reverse();
  bad14.plot.actual.profile[3].x=NaN;
  bad16.plot.streams[4].even=Infinity;
  for(const bad of [{...v,plot:{...v.plot,tipError:-.001}},
    {...v,plot:{...v.plot,tolerance:0}},{...v,plot:{...v.plot,angleError:NaN}},
    {...v,plot:{...v.plot,trace:[{x:1,y:0}]}},bad01,bad06,bad09,bad11,bad14,bad16]){
    assert.equal(Plates.draw(c,bad),false);
    assert.equal(c.c.depth,0);
  }
  c.c.fillText=()=>{throw Error('mock loss');};
  assert.equal(Plates.draw(c,v),false);
  assert.equal(c.c.depth,0);
});

test('small plates enlarge legends without moving readings or changing the nominal aspect',()=>{
  for(const id of ids){
    const view=Workshop.create(id).view(),regular=draw(view);
    for(const w of [320,380,439,440,700]){
      const p=canvas();
      p.clientWidth=w;
      assert.equal(Plates.draw(p,view),true);
      checkBounds(p);
      for(const item of p.labels){
        const size=Number(/ ([.\d]+)px/.exec(item.font)[1]);
        assert.ok(size*w/720>=10.6);
      }
      assert.equal(p.paths.length,regular.paths.length);
      assert.deepEqual(p.paths.filter(a=>a.points.length>10).map(a=>a.points),
        regular.paths.filter(a=>a.points.length>10).map(a=>a.points));
    }
  }
});

test('normal and high-contrast legend inks remain legible against the lighter plate face',()=>{
  function luma(hex){
    const channels=hex.slice(1).match(/../g).map(c=>parseInt(c,16)/255)
      .map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
    return channels[0]*.2126+channels[1]*.7152+channels[2]*.0722;
  }
  for(const highContrast of [false,true])for(const id of ids){
    const p=draw(Workshop.create(id).view(),{highContrast});
    for(const {color} of p.labels){
      const ratio=(luma(color)+.05)/(luma('#1e3931')+.05);
      assert.ok(ratio>=(highContrast?9.9:6.5));
    }
  }
});

// Model coordinates have time first. In particular, distances near a perfect
// registration use the Lorentz norm of the chord to avoid acosh(1+roundoff).
const O=[1,0,0],T=[cosh(.6),0,sinh(.6)];
const dot=([t,x,y],[T,X,Y])=>x*X+y*Y-t*T;
const det=([a,b,c],[d,e,f],[g,h,i])=>a*(e*i-f*h)+b*(f*g-d*i)+c*(d*h-e*g);
const plus=(a,b,k=1)=>a.map((q,i)=>q+k*b[i]);
const mul=(a,k)=>a.map(v=>k*v);
const disk=([t,x,y])=>({x:x/(t+1),y:y/(t+1)});
const chart=p=>[119+98*p.x,139-98*p.y];
const boost=([t,x,y],axis,s)=>{
  const c=cosh(s),z=sinh(s);
  return axis==='X'?[c*t+z*x,z*t+c*x,y]:[c*t+z*y,x,z*t+c*y];
};
const target=P=>boost(boost(P,'X',log(2)),'Y',log(3));
const X=i=>i===38?atanh(9/25):i===69?log(2):i/100;
const Y=j=>j===128?asinh(5/3):j===110?log(3):j/100;
function length(P,Q){
  const V=plus(P,Q,-1);
  return 2*asinh(.5*sqrt(Math.max(0,dot(V,V))));
}
const tangent=(P,Q)=>mul(plus(Q,P,-cosh(.6)),1/sinh(.6));
function rotation(P,U,Q,V){
  const from=tangent(P,U),ref=tangent(Q,V);
  const moved=plus(from,plus(P,Q),dot(from,Q)/(1-dot(P,Q)));
  return Math.atan2(det(Q,ref,moved),dot(ref,moved));
}
function sample(P,Q,t){
  const d=length(P,Q);
  if(d<1e-12)return plus(P,plus(Q,P,-1),t);
  return plus(mul(P,sinh((1-t)*d)/sinh(d)),Q,sinh(t*d)/sinh(d));
}
const projected=([t,x,y],cx,cy,r)=>[cx+r*x/(t+1),cy-r*y/(t+1)];
const withinAngle=(a,b)=>same([cos(a),sin(a)],[cos(b),sin(b)],1e-9);

test('L01 all 181 inclinations retain perpendicular arms, H² × R distances and the marked shadow',()=>{
  const m=Workshop.create('L01'),A=[cosh(2),sinh(2),0],passes=[];
  const span=angle=>hypot(acosh(cosh(2)*cosh(1.4*cos(angle))),1.4*sin(angle));
  const target=span(PI/4);
  let previous=Infinity,mark=null;
  for(let i=0;i<=180;++i){
    if(i>0)assert.ok(m.use('lift+1').ok);
    if([0,37,90].includes(i)){
      assert.ok(m.use('mark').ok);
      mark=i;
    }
    const v=m.view(),p=v.plot;
    const beta=i*PI/180,q=1.4*cos(beta),z=1.4*sin(beta),B=[cosh(q),0,sinh(q)];
    const d=hypot(length(A,B),z);
    near(p.span,d);near(p.target,target);near(p.gap,d-target);
    near(p.height,z);near(p.horizontal,q);near(hypot(q,z),1.4);
    near(p.mark.beta,mark*PI/180);near(p.mark.span,span(mark*PI/180));
    // The first true sample on each arm gives its tangent length at O.
    const velocity=arm=>{
      const {x,y,z}=arm[1],r=hypot(x,y);
      const k=r===0?0:2*Math.atanh(r)*(arm.length-1)/r;
      return [x*k,y*k,z*(arm.length-1)];
    };
    const va=velocity(p.armA),vb=velocity(p.armB);
    near(hypot(...va),2);near(hypot(...vb),1.4);
    near(va.reduce((q,x,i)=>q+x*vb[i],0),0);
    assert.ok(i>90?d>previous:d<previous);
    previous=d;
    const ok=abs(d-target)<=.01;
    assert.equal(p.inTolerance,ok);assert.equal(m.use('check').ok,ok);
    if(ok)passes.push(i);
    if(![0,37,43,44,45,46,80,89,90,91,110,134,135,136,180].includes(i))continue;
    const image=draw(v);
    for(const [color,F] of [[brass,t=>sample(O,A,t)],[live,t=>sample(O,B,t)],[ink,t=>sample(A,B,t)]]){
      const path=image.paths.find(s=>s.points.length===33&&s.color===color);
      for(const [n,point] of path.points.entries())same(point,projected(F(n/32),125,111,92));
    }
    for(let k=0;k<=32;k++){
      near(p.brace[k].z,z*k/32);near(p.armB[k].z,z*k/32);near(p.armA[k].z,0);
      const phase=mark*PI/180;
      const Q=[cosh(1.4*cos(phase)),0,sinh(1.4*cos(phase))];
      const [x,y]=projected(sample(A,Q,k/32),0,0,1);
      near(p.mark.brace[k].x,x);near(p.mark.brace[k].y,-y);
    }
    same(image.paths.find(s=>s.width===4.4).points[1],[355+84*q/1.4,150-84*z/1.4]);
    const pin=image.paths.find(s=>s.width===3&&s.color===live&&s.points[0]?.[1]===68);
    near(pin.points[0][0],494+460*(d-2.4));
    const inset=image.paths.find(s=>s.width===3.3&&s.color===live);
    if(abs(d-target)<=.05)near(inset.points[0][0],586+1840*(d-target),1e-8);
    else assert.equal(inset,undefined);
  }
  assert.deepEqual(passes,[44,45,46,134,135,136]);
  assert.ok(m.use('upright').ok);
  assert.equal(m.view().plot.horizontal,0);
  assert.ok(m.use('flat').ok);
  assert.equal(m.view().plot.tick,0);
});

// Parallel transport in the ambient Lorentz plane, continuously reprojected.
const vertex=i=>{
  const c=1+sqrt(2),r=sqrt(c*c-1),a=PI/2+i*PI/4;
  return [c,r*cos(a),r*sin(a)];
};
const carry=(P,Q,V)=>plus(V,plus(P,Q),dot(V,Q)/(1-dot(P,Q)));
const heading=([t,x,y],[a,b,c])=>Math.atan2((1+t)*c-y*a,(1+t)*b-x*a);
const wrap=x=>Math.atan2(sin(x),cos(x));
function checkTrack(track,start,count,dir){
  const indices=Array.from({length:count+1},(_,i)=>(start+i)%8);
  if(count<8)indices.push(start);
  if(dir<0)indices.reverse();
  const P=vertex(start);
  let V=mul(plus(O,P,-P[0]),1/sqrt(P[0]*P[0]-1));
  let angle=heading(P,V),total=0;
  assert.ok(track.tested);
  assert.equal(track.dir,dir);
  assert.equal(track.needles.length,1+12*(indices.length-1));
  withinAngle(track.needles[0].yaw,angle);
  const totals=[0];
  for(let i=1;i<indices.length;i++){
    const from=vertex(indices[i-1]),to=vertex(indices[i]);
    const startRotation=total;
    for(let j=1;j<=12;++j){
      const pt=sample(from,to,j/12);
      const N=carry(from,pt,V),next=heading(pt,N);
      const needle=track.needles[12*(i-1)+j];
      same([needle.x,-needle.y],projected(pt,0,0,1));
      withinAngle(needle.yaw,next);
      near(dot(pt,N),0,1e-9);near(dot(N,N),1,1e-9);
      total+=wrap(next-angle);
      totals.push(total);
      angle=next;
    }
    // The inverse disk chart adds 2 arg(1-conj(p)q) on this segment.
    // Testing this per edge also distinguishes clockwise from anticlockwise
    // transport when the final direction repeats after a full revolution.
    const p=disk(from),q=disk(to);
    near(total-startRotation,2*Math.atan2(p.y*q.x-p.x*q.y,1-p.x*q.x-p.y*q.y),1e-9);
    V=carry(from,to,V);
  }
  const alpha=count*PI/4,r2=sqrt(2)-1;
  const chord=2*Math.atan2(r2*sin(alpha),1-r2*cos(alpha));
  near(total,dir*(chord-alpha),1e-9);
  withinAngle(track.angle,total);
  return totals;
}
test('L06 all 56 ordered clips in both directions match all Lorentz-transported needles and unwrapped full turns',()=>{
  const configurations=new Set(),accepted=[];
  for(let a=0;a<8;++a)for(let j=0;j<7;++j)for(const dir of [1,-1]){
    // Holding B on vertex 3 blocks A there. Move B once before that case.
    const m=Workshop.create('L06');
    if(a===2)m.use('b+1');
    for(let n=0;n<a-(a>2?1:0);n++)m.use('a+1');
    for(let n=0;n<j;n++)m.use('b+1');
    if(dir<0)m.use('reverse');
    assert.equal(m.use('check').code,'unrun');
    m.use('run-a');m.use('run-b');m.use('run-rim');
    const view=m.view(),p=view.plot,b=p.b,k=(b-a+8)%8;
    assert.equal(p.a,a);assert.notEqual(a,b);
    configurations.add(8*a+b);
    const turns=[checkTrack(p.tracks[0],a,k,dir),checkTrack(p.tracks[1],b,8-k,dir),
      checkTrack(p.outer,0,8,dir)];
    near(turns[0].at(-1)+turns[1].at(-1),-dir*tau,1e-9);
    near(turns[2].at(-1),-dir*tau,1e-9);near(p.outer.angle,0);
    const verdict=m.use('check');
    assert.equal(verdict.ok,k===4);
    if(verdict.ok)accepted.push([a,b,dir]);
    if(k===1||k===7)assert.equal(verdict.code,'returned');
    if(a!==0&&a!==7)continue;
    const image=draw(view);
    const track=image.paths.find(s=>s.color===ink&&s.points.length===33);
    for(const [n,q] of track.points.entries())same(q,projected(sample(vertex(a),vertex(b),n/32),135,130,136));
    for(const [i,line] of turns.entries()){
      const x=345+143*i;
      const strip=image.paths.find(s=>s.points.length===line.length&&s.points[0][0]===x-52);
      for(const [n,theta] of line.entries())same(strip.points[n],[x-52+104*n/(line.length-1),212.5-24*theta/tau],1e-8);
      const arrow=image.stamps.find(s=>s.points.length===4&&s.points[2][0]>=x-13&&s.points[2][0]<=x+13);
      same(arrow.points[0],[x-48*sin(line.at(-1)),109-48*cos(line.at(-1))],1e-8);
    }
  }
  assert.equal(configurations.size,56);assert.equal(accepted.length,16);
});
test('L06 reversing preserves earlier runs and moving a clip clears only the two cut traces',()=>{
  const m=play('L06','run-a','reverse','run-b','run-rim','reverse');
  const v=m.view(),p=v.plot;
  const before=draw(v);
  checkTrack(p.tracks[0],0,2,1);checkTrack(p.tracks[1],2,6,-1);checkTrack(p.outer,0,8,-1);
  assert.equal(before.labels.some(t=>t.text==='未跑'),false);
  assert.ok(m.use('b+1').ok);
  const after=m.view();
  assert.deepEqual(after.plot.outer,p.outer);
  assert.equal(after.plot.tracks.every(t=>!t.tested&&!t.needles.length&&t.angle===null),true);
  assert.equal(draw(after).labels.filter(t=>t.text==='未跑').length,2);
});

const bridgeGap=log(3);
const level=(s,u)=>[cosh(u)*cosh(s),cosh(u)*sinh(s),sinh(u)];
function rail(index,u){
  const [t,x,y]=level((index-.5)*bridgeGap,u);
  // Boost the reference origin to the off-centre station in a single step.
  const X=.08,Y=-.09,h=2/(1-X*X-Y*Y),a=X*h,b=Y*h,c=h-1;
  const k=t+(a*x+b*y)/(c+1);
  return [c*t+a*x+b*y,x+a*k,y+b*k];
}
function checkBridge(view,render=false){
  const p=view.plot,[u,v]=p.offsets;
  const d=acosh(cosh(bridgeGap)*cosh(u)*cosh(v)-sinh(u)*sinh(v));
  near(p.length,d);near(p.target,bridgeGap);
  const feet=p.offsets.map((t,i)=>rail(i,t));
  near(length(...feet),d);
  for(const [i,q] of p.offsets.entries()){
    const other=p.offsets[1-i];
    const c=(cosh(q)*sinh(other)-cosh(bridgeGap)*sinh(q)*cosh(other))/sinh(d);
    near(p.angles[i],Math.acos(c));
    assert.equal(p.ready[i],abs(q)<=.015);
  }
  if(!render)return;
  const image=draw(view);
  const rails=image.paths.filter(s=>s.width===6.8);
  const bridge=image.paths.find(s=>s.width===6.5);
  for(let i=0;i<=32;i++){
    for(let j=0;j<2;j++){
      const point=rail(j,-1.375+j*.5+2.375*i/32);
      same(rails[j].points[i],projected(point,128,130,108));
    }
    same(bridge.points[i],projected(sample(...feet,i/32),128,130,108));
  }
  for(let j=0;j<2;j++){
    const x=367+224*j;
    const needle=image.stamps.find(s=>s.points.length===4&&s.points[2][0]===x);
    same(needle.points[0],[x+89*cos(p.angles[j]),124-89*sin(p.angles[j])]);
  }
  const history=p.history;
  if(history.length>=2){
    const line=image.paths.find(s=>s.width===2.4&&s.points[0]?.[0]>340);
    for(const [j,h] of history.entries())same(line.points[j],[679-(history.length-1-j)*29.5,
      232-46*(h-bridgeGap)/(3.5-bridgeGap)]);
  }
}
test('L09 the 400 snapped foot pairs match the moved rail, point-to-point distance and both angular gauges',()=>{
  const m=Workshop.create('L09');
  adjustBridge(m,0,-18);adjustBridge(m,1,-2);
  let shortest=Infinity,where;
  for(let i=0;i<=19;++i){
    if(i>0)m.use('a+1');
    for(let j=0;j<=19;j++){
      if(j>0)assert.ok(m.use(i%2?'b-1':'b+1').ok);
      const v=m.view(),p=v.plot;
      same(p.offsets,[-1.375+i/8,-.875+(i%2?19-j:j)/8]);
      checkBridge(v,(i%5===0&&j%5===0)||((i===0||i===19)&&(j===0||j===19))||p.inTolerance);
      if(p.length<shortest){shortest=p.length;where=p.offsets;}
    }
  }
  near(shortest,bridgeGap);same(where,[0,0]);
  assert.equal(m.view().plot.history.length,12);
  for(let i=0;i<32;i++)assert.ok(m.use('undo').ok);
  assert.equal(m.use('undo').code,'stop');
});
function adjustBridge(m,i,n){
  const cmd=(i?'b':'a')+(n>0?'+1':'-1');
  for(let k=0;k<abs(n);k++)assert.ok(m.use(cmd).ok);
}
test('L09 alternating feet contract in tanh coordinates and only acceptance snaps the final gap',()=>{
  for(const first of [0,1]){
    const m=Workshop.create('L09');
    const before=m.view().plot;
    let last=before;
    for(let j=0;!last.inTolerance&&j<20;++j){
      const i=(first+j)%2;
      assert.ok(m.use(i?'free-b':'free-a').ok);
      const view=m.view(),p=view.plot;
      checkBridge(view,true);
      near(Math.tanh(p.offsets[i]),.6*Math.tanh(last.offsets[1-i]));
      near(p.angles[i],PI/2);
      assert.ok(p.length<last.length);
      assert.equal(m.use(i?'free-b':'free-a').code,'held');
      last=p;
    }
    assert.ok(last.inTolerance&&last.offsets.every(t=>t!==0));
    assert.ok(m.use('check').ok);same(m.view().plot.offsets,[0,0]);
    assert.ok(m.use('undo').ok);
    same(m.view().plot.offsets,last.offsets);
    assert.equal(m.view().done,false);
  }
  const common=play('L09','free-a',...Array(10).fill('sync+1'));
  const before=common.view().plot.offsets;
  assert.ok(common.use('sync+1').ok);
  const next=common.view().plot,shift=next.offsets[0]-before[0];
  near(next.offsets[0],1);
  assert.ok(shift>0&&shift<.125);
  near(shift,next.offsets[1]-before[1]);
  assert.equal(common.use('sync+1').code,'stop');
  checkBridge(common.view(),true);
  assert.ok(common.use('undo').ok);
  same(common.view().plot.offsets,before);
});

function ashRead(a,b){
  // Integrate dx dy / y² on [0,2] × [1,infinity) at the two actual levels.
  const low=4**(a/128),high=4**(b/128);
  return [2-2/low,2/low-2/high,2/high];
}
test('L11 all 8385 ordered filter settings agree with the improper area integral',()=>{
  const accepted=[];
  for(let a=0;a<=128;a++){
    const m=Workshop.create('L11');
    if(a>72){adjust(m,'b',72,a);adjust(m,'a',24,a);}
    else {adjust(m,'a',24,a);adjust(m,'b',72,a);}
    for(let b=a;b<=128;++b){
      if(b>a)assert.ok(m.use('b+1').ok);
      const matches=ashRead(a,b).every(q=>abs(q-2/3)<=.015);
      assert.equal(m.use('check').ok,matches);
      if(matches){accepted.push([a,b]);same(m.view().plot.filterTicks,[a,b]);}
    }
  }
  assert.deepEqual(accepted,[[37,100],[37,101],[37,102],[38,101],[38,102],[38,103]]);
});
test('L11 moving the window leaves bin totals invariant, and the hatched tail is counted once',()=>{
  for(const [a,b] of [[0,0],[0,128],[128,128],[24,72],[37,102],[38,103],[64,64]]){
    const m=Workshop.create('L11');
    if(a>72){adjust(m,'b',72,b);adjust(m,'a',24,a);}
    else {adjust(m,'a',24,a);adjust(m,'b',72,b);}
    const totals=ashRead(a,b);
    for(const cap of [6,12,24,6]){
      const v=m.view(),p=v.plot,fig=draw(v);
      assert.equal(p.cap,cap);near(p.tail,2/cap);same(p.bins,totals);
      near(p.visible.reduce((a,b)=>a+b,0)+p.tail,2);
      const curve=fig.paths.find(s=>s.color===ink&&s.width===3.1);
      let area=0;
      for(const [i,[x,y]] of curve.points.entries()){
        const s=(x-48)*log(cap)/366,value=(190-y)/82;
        near(value,2/exp(s));
        if(i>0){
          const [u,v]=curve.points[i-1];
          area+=(x-u)*log(cap)/366*(value+(190-v)/82)/2;
        }
      }
      assert.ok(abs(area-(2-2/cap))<=log(cap)**3/(6*96**2)+1e-12);
      const bars=fig.paths.filter(t=>t.width===3&&t.points[0][0]>440);
      for(let i=0;i<3;i++)near(bars[i].points[0][1],164-67*totals[i]);
      const hatch=fig.stamps.find(s=>s.color==='#0a1816'&&s.points[0]?.[0]===632);
      near(hatch.points[2][1]-hatch.points[0][1],67*2/cap);
      const pointer=fig.stamps.find(s=>s.color===ink&&s.points.length===3&&s.points[1][1]===224);
      near(pointer.points[1][0],530+450*2/cap);
      assert.ok(m.use('zoom').ok);
    }
  }
});

function compare08(i,j,forwardXY,reverse){
  const m=make08(i,j,forwardXY,reverse),view=m.view(),p=view.plot;
  const seq=(forwardXY!==reverse)?'XY':'YX';
  assert.equal(p.sequence,seq);
  assert.equal(p.mode,reverse?'reverse':'forward');
  assert.equal(p.xTick,i);assert.equal(p.yTick,j);
  near(p.x,X(i));near(p.y,Y(j));
  const shaft=t=>[cosh(t*.6),0,sinh(t*.6)];
  const step=(P,k,t=1)=>boost(P,seq[k],(reverse?-1:1)*(seq[k]==='X'?X(i):Y(j))*t);
  const from=P=>reverse?target(P):P,ref=P=>reverse?P:target(P);
  const via=P=>step(from(P),0),actual=P=>step(via(P),1);
  const A=actual(O),R=ref(O),D=length(A,R),E=length(actual(T),ref(T));
  const angle=rotation(A,actual(T),R,ref(T));
  near(p.holeError,D);near(p.tipError,E);near(p.angleError,angle);
  near(p.crossTrack,asinh(via(O)[seq[1]==='X'?2:1]));
  const [t,x,y]=R,scale=D===0?1:D/sinh(D);
  near(p.dx,dot(A,[x,1+x*x/(t+1),x*y/(t+1)])*scale);
  near(p.dy,dot(A,[y,x*y/(t+1),1+y*y/(t+1)])*scale);
  const display=draw(view);
  const trace=display.paths.find(path=>path.points.length===41);
  assert.ok(trace&&trace.dash.length);
  for(let k=0;k<=40;k++){
    const expected=k<=20?step(from(O),0,k/20):step(via(O),1,(k-20)/20);
    same(trace.points[k],chart(disk(expected)),1e-9);
  }
  for(const [pose,color] of [[actual,live],[ref,brass]]){
    const shaftLine=display.paths.find(path=>path.color===color&&path.points.length===17);
    assert.ok(shaftLine);
    for(let k=0;k<=16;k++)same(shaftLine.points[k],chart(disk(pose(shaft(k/16)))),1e-9);
  }
  // Differentiate stereographic projection at the end point. The bisector
  // of the small filled head must follow the transported terminal tangent.
  const [tt,tx,ty]=actual(T),[dt,dx,dy]=actual([sinh(.6),0,cosh(.6)]);
  const axis=[dx*(tt+1)-tx*dt,ty*dt-dy*(tt+1)];
  const head=display.stamps.find(s=>s.color===live&&s.points.length===3&&s.points[0][0]<251).points;
  const bisector=head[0].map((n,k)=>n-.5*(head[1][k]+head[2][k]));
  same(bisector.map(v=>v/hypot(...bisector)),axis.map(v=>v/hypot(...axis)));
  const needle=display.stamps.find(({color,points})=>color===live&&points.length===4);
  same(needle.points[0],[358-76*sin(angle),115-76*cos(angle)],1e-9);
  for(const [index,distance] of [D,E].entries()){
    const y=87+61*index;
    const indicator=display.paths.find(s=>s.color===live&&s.width===3.5&&s.points[0]?.[1]===y-10);
    if(distance<=.08){
      assert.ok(indicator);
      same(indicator.points[0],[518+41*distance/.02,y-10],1e-8);
    }else{
      assert.equal(indicator,undefined);
      assert.ok(display.paths.some(s=>s.points.length===3&&s.points[1][0]===696&&s.points[1][1]===y));
    }
  }
  assert.equal(m.use('check').ok,D<=.02&&E<=.02);
  return {D,E,angle};
}
test('L08 orbital tracks, transported angle and both distance gauges agree with independent Lorentz boosts',()=>{
  const gears=[[0,0],[0,140],[140,0],[140,140],[38,128],[69,110],[69,109],[71,110],[72,112],[31,127]];
  for(const [i,j] of gears)for(const xy of [false,true])for(const rev of [false,true])compare08(i,j,xy,rev);
  const start=compare08(38,128,false,false);
  near(start.D,0);
  near(start.angle,-Math.atan2(3,5));
  near(start.E,2*asinh(sinh(.6)*sin(Math.atan2(3,5)/2)));
  assert.equal(Workshop.create('L08').use('check').code,'hole-only');
});
test('L08 the same hole is insufficient and reversing cannot produce an extra solution',()=>{
  const R=target(O),tip=target(T);
  same(R,[25/12,3/4,5/3]);
  // Every Y-then-X image of the original shaft has constant Fermi longitude.
  // The two target longitudes differ by more than twice the tolerance. This
  // excludes even a hypothetical continuously adjustable pair of such axes.
  const s=([t,x])=>atanh(x/t);
  near(s(R)-s(tip),atanh(9/25)-atanh(9/(25+16*Math.tanh(.6))));
  assert.ok(s(R)-s(tip)>.04);
  const solved=[];
  let minWrong=Infinity;
  for(let i=0;i<=140;++i)for(let j=0;j<=140;++j){
    const x=X(i),y=Y(j);
    const xy=P=>boost(boost(P,'X',x),'Y',y);
    const yx=P=>boost(boost(P,'Y',y),'X',x);
    if(i%10===0&&j%10===0)near(s(yx(O)),s(yx(T)));
    minWrong=Math.min(minWrong,Math.max(length(yx(O),R),length(yx(T),tip)));
    if(length(xy(O),R)>.02||length(xy(T),tip)>.02)continue;
    solved.push([i,j]);
    for(const back of [false,true])assert.equal(make08(i,j,true,back).use('check').code,'clear');
  }
  assert.deepEqual(solved,[[68,109],[68,110],[69,109],[69,110],[69,111],[70,109],[70,110],[70,111],[71,110]]);
  near(minWrong,.129904628734379,1e-12);
});

// Transfer the pair (h,h') with two independent fundamental matrices.
const propagate=([a,b],t,bent)=>bent?[a*cosh(t)+b*sinh(t),a*sinh(t)+b*cosh(t)]:[a+t*b,b];
function strip(t,cut,bent){
  const joint=propagate([1,0],Math.min(t,cut),bent);
  return propagate(joint,Math.max(0,t-cut),!bent);
}
test('L14 both layer orders and all 151 settings agree with Jacobi transfer, including the machined notch',()=>{
  const old=exp(.8),derivative=(old-1/old)/2,solved=[];
  for(const first of [false,true]){
    const m=Workshop.create('L14');
    if(first)m.use('swap');
    adjust(m,'w',144,15);
    for(let i=15;i<=165;++i){
      if(i>15)assert.ok(m.use('w+1').ok);
      const view=m.view(),p=view.plot;
      const w=i===144?log(old+sqrt(old*old-1)):i/100;
      const cut=first?w:1.8-w;
      const [h,s]=strip(1.8,cut,first);
      assert.equal(p.curvedFirst,first);assert.equal(p.wTick,i);
      near(p.boundary,cut);near(p.w,w);
      near(p.actual.h,h);near(p.actual.slope,s);
      near(p.widthError,h-old);near(p.slopeError,s-derivative);
      near(p.target.h,old);near(p.target.slope,derivative);
      assert.deepEqual(p.target.profile,[]);
      assert.equal(p.actual.profile.length,49);
      for(const [n,point] of p.actual.profile.entries()){
        const t=n<=24?cut*n/24:cut+(1.8-cut)*(n-24)/24;
        near(point.x,t);
        near(point.y,strip(t,cut,first)[0]);
      }
      const fits=abs(h-old)<=.02&&abs(s-derivative)<=.02;
      if(fits)solved.push([first,i]);
      assert.equal(m.use('check').ok,fits);
      if(![15,16,79,80,81,90,144,165].includes(i))continue;
      const image=draw(view);
      const trace=image.paths.find(s=>s.points.length===49);
      for(const [k,point] of trace.points.entries()){
        const t=p.actual.profile[k].x;
        same(point,[48+366*t/1.8,190-41*strip(t,cut,first)[0]]);
      }
      const tangent=image.paths.find(s=>s.color===brass&&s.width===3&&s.dash.length===2);
      same(tangent.points[1],[414,190-41*old]);
      same(tangent.points[0],[414-.17*366,190-41*(old-.17*1.8*derivative)]);
      for(const [value,r,stroke] of [[h,105,3],[s,62,3.6]]){
        const arm=image.paths.find(a=>a.width===stroke&&a.points[0]?.[0]===568&&a.points[0][1]===151);
        assert.ok(arm);
        const angle=(7/6-value/3)*PI;
        same(arm.points[1],[568+r*cos(angle),151-r*sin(angle)]);
      }
    }
  }
  assert.deepEqual(solved,[[true,79],[true,80],[true,81]]);
  assert.equal(Workshop.create('L14').use('check').code,'width-only');
  assert.equal(adjust(Workshop.create('L14'),'w',144,80).use('check').code,'slope-only');
});

// The generator translates along X and reverses the transverse coordinate.
function orbit(u,L){
  const P=[cosh(u),0,sinh(u)];
  let Q=P;
  const ds=[];
  for(let n=1;n<=8;n++){
    Q=boost(Q,'X',L);
    Q[2]=-Q[2];
    const d=acosh(-dot(P,Q));
    if(n>2)assert.ok(d>ds[n-3]);
    ds.push(d);
  }
  return {odd:ds[0],even:ds[1]};
}
test('L16 two reversing deck orbits give 386 readings, both admissible sides and precise printed crosses',()=>{
  const solved=[];
  for(const short of [false,true]){
    const m=Workshop.create('L16'),L=log(short?2:3);
    if(short)m.use('swap');
    adjust(m,'u',0,-96);
    const expected=Array.from({length:193},(_,index)=>orbit((index-96)/80,L));
    for(let i=-96;i<=96;++i){
      if(i>-96)assert.ok(m.use('u+1').ok);
      const v=m.view(),p=v.plot,{odd,even}=expected[i+96];
      const diff=odd-even,ok=abs(diff)<=.015;
      near(p.u,i/80);near(p.L,L);near(p.odd,odd);near(p.even,even);near(p.difference,diff);
      assert.equal(p.inTolerance,ok);assert.equal(m.use('check').ok,ok);
      if(ok)solved.push([short,i]);
      if(![0,1,59,60,61,62,63,64,65,66,67,68,95,96].includes(abs(i)))continue;
      const image=draw(v);
      for(const [name,color] of [['odd',live],['even',brass]]){
        const trace=image.paths.find(s=>s.color===color&&s.points.length===193);
        assert.equal(trace.dash.length>0,name==='even');
        for(const [k,t] of expected.entries()){
          same(trace.points[k],[48+366*k/192,190-41*t[name]]);
        }
      }
      const cursor=image.paths.find(s=>s.width===1.8&&s.color===ink&&s.points[1]?.[1]===198);
      same(cursor.points[0],[48+366*(i+96)/192,26]);
      const fixed=image.stamps.find(s=>s.points.length===6&&s.color===brass).points;
      const stamp=image.stamps.find(s=>s.points.length===6&&s.color===live);
      const zoom=55*40;
      const limit=zoom*.015;
      same(fixed[0],[580-limit/2,176]);same(fixed[3],[580+limit/2,220]);
      if(abs(diff)>.05){
        assert.equal(stamp,undefined);
        const out=image.paths.find(s=>s.color===live&&s.width===3.6&&s.points.length===3);
        near(out.points[1][0],diff>0?690:470);
      }else{
        const a=stamp.points[0],b=stamp.points[3];
        // Interpolate at centre height. This works even for a clipped edge.
        const x=a[0]+(b[0]-a[0])*(198-a[1])/(b[1]-a[1]);
        near((x-580)/zoom,diff);
        for(const poly of [fixed,stamp.points]){
          for(const [x] of poly)assert.ok(x>=poly[0][0]&&x<=poly[3][0]);
        }
        assert.equal(a[0]<=fixed[3][0]&&b[0]>=fixed[0][0],ok);
      }
    }
  }
  assert.deepEqual(solved,[[true,-64],[true,-63],[true,63],[true,64]]);
  const critical=atanh(sqrt(7)/4),pair=orbit(critical,log(2));
  near(pair.odd,pair.even);
  assert.ok(critical*80>63&&critical*80<64);
});
test('interior samples of plotted chords respect their analytical subpixel bounds',t=>{
  const max={brace:0,rim:0,chord:0,orbit:0,shaft:0,bridge:0,ash:0,profile:0,odd:0,even:0};
  function compare(key,points,truth,bound){
    for(let i=1;i<points.length;i++)for(const f of [.25,.5,.75]){
      const a=points[i-1],b=points[i];
      const [x,y]=truth(i-1,f);
      const err=2*hypot(x-a[0]-f*(b[0]-a[0]),y-a[1]-f*(b[1]-a[1]));
      max[key]=Math.max(max[key],err);
      assert.ok(err<=bound+1e-9,key+' '+err+' > '+bound);
    }
  }
  const geoBound=(r,step)=>2*r*step*step/(24*sqrt(3));
  for(const angle of [0,45,90,135,180]){
    const image=draw(adjust(Workshop.create('L01'),'lift',0,angle).view());
    const A=boost(O,'X',2),B=boost(O,'Y',1.4*cos(PI*angle/180));
    for(const [color,P,Q] of [[brass,O,A],[live,O,B],[ink,A,B]]){
      const points=image.paths.find(s=>s.points.length===33&&s.color===color).points;
      compare('brace',points,(n,f)=>projected(sample(P,Q,(n+f)/32),125,111,92),
        geoBound(92,acosh(cosh(2)*cosh(1.4))/32));
    }
  }
  const R=acosh(1+sqrt(2));
  for(let k=1;k<=7;k++)for(const dir of [-1,1]){
    const m=Workshop.create('L06');
    for(let j=0;j<abs(k-2);++j)m.use(k<2?'b-1':'b+1');
    if(dir<0)m.use('reverse');
    const image=draw(m.view());
    const chord=image.paths.find(v=>v.color===ink&&v.points.length===33);
    compare('chord',chord.points,(n,f)=>projected(sample(vertex(0),vertex(k),(n+f)/32),135,130,136),
      geoBound(136,2*R/32));
    for(const [color,start,count] of [[live,0,k],[brass,k,8-k]]){
      const rim=image.paths.find(v=>v.color===color&&v.points.length===12*count+1);
      compare('rim',rim.points,(n,f)=>{
        const a=dir===1?start+Math.floor(n/12):start+count-Math.floor(n/12);
        return projected(sample(vertex(a),vertex(a+dir),(n%12+f)/12),135,130,136);
      },geoBound(136,R/12));
    }
  }
  for(const u of [-1.375,1])for(const v of [-.875,1.5]){
    const m=Workshop.create('L09');
    adjustBridge(m,0,8*(u-.875));adjustBridge(m,1,8*(v+.625));
    const image=draw(m.view());
    const rails=image.paths.filter(p=>p.width===6.8);
    for(let j=0;j<2;++j)compare('bridge',rails[j].points,
      (n,f)=>projected(rail(j,-1.375+j*.5+2.375*(n+f)/32),128,130,108),geoBound(108,2.375/32));
    const span=image.paths.find(p=>p.width===6.5);
    compare('bridge',span.points,(n,f)=>projected(sample(rail(0,u),rail(1,v),(n+f)/32),128,130,108),
      geoBound(108,3.2/32));
  }
  const ash=Workshop.create('L11');
  for(const cap of [6,12,24]){
    const image=draw(ash.view());
    const curve=image.paths.find(t=>t.width===3.1&&t.color===ink);
    compare('ash',curve.points,(n,f)=>{
      const x=(1-f)*curve.points[n][0]+f*curve.points[n+1][0];
      return [x,190-164/exp((x-48)*log(cap)/366)];
    },164*2*(log(cap)/96)**2/8);
    ash.use('zoom');
  }
  for(const [i,j] of [[0,140],[140,0],[140,140],[38,128],[69,110]])for(const xy of [true,false]){
    for(const reverse of [false,true]){
      const v=make08(i,j,xy,reverse).view(),image=draw(v);
      const seq=xy!==reverse?'XY':'YX';
      const move=(P,k,u)=>boost(P,seq[k],(reverse?-1:1)*(seq[k]==='X'?X(i):Y(j))*u);
      function trace(P,t){
        const start=reverse?target(P):P;
        const via=move(start,0,Math.min(t,1));
        return chart(disk(move(via,1,Math.max(0,t-1))));
      }
      const orbitPoints=image.paths.find(s=>s.points.length===41).points;
      compare('orbit',orbitPoints,(k,f)=>trace(O,(k+f)/20),196*(1.4/20)**2/8);
      const direction=image.paths.find(s=>s.color===live&&s.points.length===17).points;
      compare('shaft',direction,(k,f)=>{
        const s=.6*(k+f)/16;
        return trace([cosh(s),0,sinh(s)],2);
      },196*(.6/16)**2/16);
    }
  }
  for(const first of [true,false])for(const tick of [15,80,144,165]){
    const m=adjust(Workshop.create('L14'),'w',144,tick);
    if(first)m.use('swap');
    const v=m.view(),points=draw(v).paths.find(s=>s.points.length===49).points;
    const cut=v.plot.boundary;
    compare('profile',points,(k,f)=>{
      const t=k<24?cut*(k+f)/24:cut+(1.8-cut)*(k+f-24)/24;
      return [48+366*t/1.8,190-41*strip(t,cut,first)[0]];
    },82*cosh(1.65)*(1.65/24)**2/8);
  }
  for(const short of [false,true]){
    const m=Workshop.create('L16');
    if(short)m.use('swap');
    const p=draw(m.view());
    for(const [name,color] of [['odd',live],['even',brass]]){
      const points=p.paths.find(s=>s.color===color&&s.points.length===193).points;
      compare(name,points,(k,f)=>[48+366*(k+f)/192,190-41*orbit((k+f-96)/80,log(short?2:3))[name]],
        82*(name==='odd'?6:2)*(.0125**2)/8);
    }
  }
  t.diagnostic(JSON.stringify({maxSampledBackingError:max}));
});

test('C procedures can be followed with the same visible 1- and 10-tooth commands as the player',()=>{
  const machines=[
    play('L01',...Array(4).fill('lift+10'),...Array(5).fill('lift+1')),
    play('L06','b+1','b+1','run-a','run-b'),
    play('L09',...Array(5).fill('b+1'),'free-a'),
    play('L11','a+10','a+1','a+1','a+1','b+10','b+10','b+10'),
    play('L08','swap',...Array(3).fill('x+10'),'x+1','y-10','y-10','y+1','y+1'),
    play('L14','swap',...Array(6).fill('w-10'),...Array(4).fill('w-1')),
    play('L16','swap',...Array(6).fill('u+10'),...Array(4).fill('u+1'))
  ];
  for(const m of machines){
    assert.equal(m.view().done,false);
    assert.equal(m.use('check').code,'clear');
    const before=m.view();
    draw(before);
    assert.equal(m.view().done,true);
    assert.equal(m.use('reset').code,'reset');
    assert.deepEqual(m.view(),Workshop.create(before.id).view());
  }
});
