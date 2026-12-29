// A co-located emitter/receiver at eye height. Horizontal rays in H² × R,
// not a wave solver. Only structural walls participate, up to one reflection.
// A repeated chart may also return a direct geodesic with nonzero winding.
(function installAcoustics(global) {
  'use strict';
  const game=(global.FP??={}).game??={};
  const epsilon=1e-8, pace=8;
  const point=p=>!!p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x*p.x+p.y*p.y<1;
  // Reflection in ab is a global H² isometry. In geodesic polar coordinates
  // at a, the metric dr²+sinh²(r)dθ² is invariant under θ → 2θ_ab − θ.
  function reflect(g,x,a,b) {
    const length=g.distance(a,x);
    if(length<1e-13)return {...a};
    return g.step(a,2*g.bearing(a,b)-g.bearing(a,x),length);
  }
  // Image construction in a Lorentz frame with wall.a at the origin and
  // wall.b on the first spatial axis. The support has normal coordinate N=0.
  // Keep X0±X1 separately so no large cosh − sinh subtraction is necessary.
  function specular(g,p,q,wall) {
    const {a,b}=wall;
    const direction=g.bearing(a,b);
    const frame=x=>{
      const d=g.distance(a,x),theta=g.bearing(a,x)-direction;
      const h=Math.cos(.5*theta)**2,k=Math.sin(.5*theta)**2;
      const v=Math.exp(d);
      return {plus:v*h+k/v,minus:h/v+v*k,n:Math.sinh(d)*Math.sin(theta)};
    };
    const P=frame(p),Q=frame(q);
    if(P.n*Q.n<=0||Math.min(Math.abs(P.n),Math.abs(Q.n))<=epsilon)return null;
    // Reflect Q across N=0. The ray span intersects N=0 in the positive
    // combination |Q.n| P + |P.n| Q'. The normalization cancels in the ratio.
    const s=.5*Math.log((P.plus*Math.abs(Q.n)+Q.plus*Math.abs(P.n))/
      (P.minus*Math.abs(Q.n)+Q.minus*Math.abs(P.n)));
    const length=g.distance(a,b);
    if(!(s>=-1e-12&&s<=length+1e-12))return null;
    return g.step(a,direction,Math.max(0,Math.min(length,s)));
  }
  // A real corner or T junction has no single normal. A merely split wall,
  // however, is still smooth. Evaluate the 1e-8 boundary band in true length
  // so an isometric change of chart cannot change a 4e-9 endpoint case.
  function smooth(g,x,wall,walls) {
    const far=g.distance(x,wall.a)>g.distance(x,wall.b)?wall.a:wall.b;
    const theta=g.bearing(x,far);
    let pos=false,neg=false;
    for(const w of walls) {
      if(w!==wall&&g.distance(x,g.closest(x,w.a,w.b))>epsilon)continue;
      for(const point of [w.a,w.b]) {
        if(g.distance(x,point)<=epsilon)continue;
        const delta=g.bearing(x,point)-theta;
        if(Math.abs(Math.sin(delta))>1e-7)return false;
        if(Math.cos(delta)>0)pos=true;
        else neg=true;
      }
    }
    return pos&&neg;
  }
  const material={door:.83,metal:.84,tile:.73,concrete:.58,panel:.47};
  function amplitude(r,wall) {
    // Horizontal ray tube area per unit solid angle is r sinh(r). Regularize
    // the point singularity and mix for readability, not calibrated loudness.
    const a=.42;
    return (wall?(material[wall.material]??.62):1)/Math.sqrt(1+r*Math.sinh(r)/(a*a));
  }
  function trace(g,scene,player,requested=6) {
    if(!point(player?.p)||!Number.isFinite(player?.yaw)||!Number.isFinite(player?.eye)||
       !Number.isFinite(requested)||requested<=0)throw new RangeError('敲测位姿或量程无效');
    const L=scene.quotient?.period;
    if(scene.quotient&&(!Number.isFinite(L)||L<=0||scene.quotient.axis!=='x'||
        scene.quotient.type!=='cyclic-translation'))throw new RangeError('敲测不支持该配对方式');
    // The five-sheet cover covers all allowed legs (ds is 1-Lipschitz).
    const range=Math.min(requested,scene.far??8,L?2*L-1e-5:8);
    if(!(range>0))throw new RangeError('场地量程无效');
    const origin={...player.p},yaw=player.yaw,z=scene.floor+player.eye;
    const walls=scene.walls.filter(w=>!w.open&&w.solid!==false&&
      z>(w.bottom??scene.floor)+epsilon&&z<(w.top??scene.ceiling)-epsilon);
    const returns=[];
    const clear=(p,q,length,reflector=null)=>{
      // The strict same-side test already proves no earlier intersection
      // with the reflecting support. Avoid a fragile grazing self-hit.
      const blockers=reflector?walls.filter(w=>w!==reflector):walls;
      const first=g.wallRay(p,g.bearing(p,q),blockers,length);
      return !first||first.distance>=length-epsilon;
    };
    function add(image,winding,bounce,wall,length) {
      const angle=g.bearing(origin,bounce||image);
      const pan=Math.sin(yaw-angle);
      returns.push({kind:wall?'wall':'loop',wallId:wall?.id??null,winding,length,
        angle,pan,delay:length/pace,amplitude:amplitude(length,wall),bounce,image});
    }
    const maxSheet=L?Math.floor(range/L):0;
    // If the listener is at p, enumerating images q=T_k(p) enumerates
    // homotopy classes. We trace back from the listener towards the source.
    for(let k=-maxSheet;k<=maxSheet;k++){
      const winding=k||0;
      const image=k?game.Charts.shift(origin,k*L):{...origin};
      if(k) {
        const loop=g.distance(origin,image);
        if(loop>range+epsilon)continue;
        if(clear(origin,image,loop))add(image,winding,null,null,loop);
      }
      for(const wall of walls) {
        const {a,b}=wall;
        // Exact lower bound avoids distant copies and numerically poorly
        // conditioned image points near the ideal circle.
        const first=g.distance(origin,g.closest(origin,a,b));
        const second=k?g.distance(image,g.closest(image,a,b)):first;
        if(first+second>range+epsilon||Math.min(first,second)<epsilon)continue;
        const hit=specular(g,origin,image,wall);
        if(!hit)continue;
        const left=g.distance(origin,hit),right=k?g.distance(image,hit):left;
        if(left+right>range+epsilon || !clear(origin,hit,left,wall)||
           (k&&!clear(image,hit,right,wall))||!smooth(g,hit,wall,walls)||
           returns.some(r=>r.bounce&&r.winding===winding&&g.distance(r.bounce,hit)<=epsilon))continue;
        add(image,winding,hit,wall,left+right);
      }
    }
    returns.sort((a,b)=>a.length-b.length||a.angle-b.angle);
    return {sceneId:scene.id,origin,yaw,range,z,returns};
  }
  // Keep direct loops, then the earliest clearly distinguishable returns.
  // The observation instrument keeps every valid geometric path.
  function audible(probe,cap=10) {
    const picked=probe.returns.filter(e=>e.kind==='loop').slice(0,cap);
    for(const e of probe.returns) {
      if(picked.length>=cap)break;
      if(e.kind==='loop'||picked.some(p=>Math.abs(e.delay-p.delay)<.006&&Math.abs(e.pan-p.pan)<.18))continue;
      picked.push(e);
    }
    return picked.sort((a,b)=>a.delay-b.delay);
  }
  game.Acoustics=Object.freeze({trace,reflect,audible,pace});
})(globalThis);
