// Assisted walking. A sparse visibility roadmap in the hyperbolic metric.
// No coordinate teleport, no interaction, no access to puzzle solutions.
(function installGuide(global) {
  'use strict';
  const game = (global.FP ??= {}).game ??= {};
  const TAU=2*Math.PI;
  const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
  const lineOfSight = (g,scene,player,p,e) => {
    const d=g.distance(p,e.p);
    if(d<1e-6 || d>(e.reach ?? scene.reach ?? 2.1)) return null;
    const yaw=g.bearing(p,e.p);
    const eye=player.eye+scene.floor;
    const center=game.Session.framingPitch(d,e,eye);
    // A low obstacle can mask the angular midpoint but leave an alternate
    // line of contact. Both alternatives use the very same E ray.
    for(const pitch of [center,clamp(Math.atan2((e.bottom+e.top)*.5-eye,d),-1.45,1.45)]) {
      const hit=g.ray({...player,p,yaw,pitch},scene,scene.reach??2.1);
      if(hit?.entity.id===e.id)return {yaw,pitch};
    }
    return null;
  };
  function plan(g,scene,player,id) {
    const target=scene.entities.find(e=>e.id===id&&e.interactive&&!e.hidden&&!e.ghost);
    if(!target) return null;
    const approachRadius=target.reach ?? scene.reach ?? 2.1;
    const start=player.p;
    const already=lineOfSight(g,scene,player,start,target);
    if(already) return {id,path:[],length:0,aim:already};
    const h=player.eye+.1;
    const skin=player.radius*.09;
    const normal=g.preparePassage(scene,player.radius,h);
    const padded=g.preparePassage(scene,player.radius+skin,h);
    const points=[start], unique=new Set();
    const destinations=new Map();
    function add(p,goal=false) {
      const key=Math.round(p.x*1e6)+'/'+Math.round(p.y*1e6);
      if(unique.has(key) || !padded(p,p)) return;
      if(scene.quotient&&Math.abs(game.Charts.longitude(p))>=scene.quotient.period/2-1e-6) return;
      if(!game.Session.inside(g,p,scene.boundary))return;
      if(goal) {
        const aim=lineOfSight(g,scene,player,p,target);
        if(!aim)return;
        destinations.set(points.length,aim);
      }
      unique.add(key);points.push(p);
    }
    const endRadius=Math.min(approachRadius*.74,Math.max(player.radius*4.7,target.radius+player.radius*3.4));
    const first=g.bearing(target.p,start);
    const rings=[endRadius,Math.min(approachRadius*.93,target.radius+player.radius*1.6)];
    // Try a wider framing ring for tall equipment. It never displaces
    // the close approach needed to get between a wall and an apparatus.
    const frameRadius=Math.min(approachRadius*.91,target.radius+.64*(target.top-target.bottom));
    if(frameRadius>endRadius+skin)rings.unshift(frameRadius);
    for(const r of rings) {
      for(let n=0;n<16;n++) add(g.step(target.p,first+TAU*n/16,r),true);
    }
    if(!destinations.size)return null;
    const goals=Array.from(destinations.keys());
    goals.sort((i,j)=>g.distance(start,points[i])-g.distance(start,points[j]));
    for(const i of goals) {
      if(normal(start,points[i]))return {id,path:[points[i]],length:g.distance(start,points[i]),aim:destinations.get(i)};
    }
    for(const p of scene.waypoints || [])add(p);
    for(const e of scene.entities) {
      if(e.hidden||e.ghost||!e.solid)continue;
      // Adjacent sample chords have clearance at least r: tanh(r)=tanh(R)cos(pi/n).
      const n=10;
      const q=Math.tanh(e.radius+player.radius+skin*2)/Math.cos(Math.PI/n);
      if(q>=1)continue;
      const R=Math.atanh(q);
      for(let i=0;i<n;i++)add(g.step(e.p,TAU*i/n,R));
      // On a post, a coarse global ring can have every visible sample cut
      // off by a wall. Build a start-relative fan inside the tangent cone.
      // In the right triangle at contact cos(alpha) = tanh(r)/tanh(R).
      // A narrower second ring admits exits through a post/wall throat.
      const r=e.radius+player.radius;
      if(g.distance(start,e.p)<=R+skin) {
        const angle=g.bearing(e.p,start);
        for(const reach of [R,r+skin*1.25]) {
          const limit=Math.acos(clamp(Math.tanh(r)/Math.tanh(reach),-1,1));
          for(const f of [0,-.48,.48,-.965,.965]) {
            add(g.step(e.p,angle+limit*f,reach));
          }
        }
      }
    }
    // Common doors have shoulders; optional anchors prevent a path ending in a jamb.
    for(const wall of scene.walls) {
      if(!wall.open || wall.ghost)continue;
      const foot=g.lerp(wall.a,wall.b,.5);
      const tangent=g.bearing(foot,wall.b);
      add(foot);
      for(const direction of [-1,1])add(g.step(foot,tangent+direction*Math.PI/2,player.radius*1.8));
    }
    const N=points.length;
    const score=new Float64Array(N).fill(Infinity);
    const predecessor=new Int32Array(N).fill(-1);
    const visited=new Uint8Array(N);
    const estimates=points.map((p,i)=>destinations.has(i)?0:Math.max(0,g.distance(p,target.p)-approachRadius));
    score[0]=0;
    // A* with a metric lower bound. Each edge uses the same continuous sweep as locomotion.
    for(let k=0;k<N;k++) {
      let current=-1,best=Infinity;
      for(let i=0;i<N;i++) if(!visited[i] && score[i]+estimates[i]<best) {
        current=i;best=score[i]+estimates[i];
      }
      if(current<0)break;
      if(destinations.has(current)) {
        const path=[];
        for(let j=current;j>0;j=predecessor[j])path.unshift(points[j]);
        return {id,path,length:score[current],aim:destinations.get(current)};
      }
      visited[current]=1;
      const visible=current===0?normal:padded;
      for(let j=1;j<N;j++) {
        if(visited[j])continue;
        const next=score[current]+g.distance(points[current],points[j]);
        if(next+1e-9<score[j] && visible(points[current],points[j])) {
          score[j]=next;predecessor[j]=current;
        }
      }
    }
    return null;
  }
  function follow(session,id,provided) {
    const {g,scene,player}=session;
    const route=provided || plan(g,scene,player,id);
    if(!route)return null;
    session.stop();
    const goal=scene.entities.find(e=>e.id===id);
    let index=0,timer=0,finished=false,ok=false,age=0,remaining=route.length;
    const fixed=game.Session.fixed;
    const limit=(route.length/(scene.walkSpeed || 1.1))*3+route.path.length*4+5;
    const tolerance=Math.min(.004,player.radius*.085);
    function stop(success=false){
      session.stop();
      finished=true;ok=success;
    }
    function tick() {
      if(session.ending || session.pending || session.scene.id!==scene.id || age>limit) {stop();return;}
      const p=session.player;
      const waypoint=route.path[index];
      age+=fixed;
      if(!waypoint) {
        const aim=lineOfSight(g,session.scene,p,p.p,goal);
        if(!aim){stop();return;}
        const yaw=g.wrap(aim.yaw-p.yaw),pitch=aim.pitch-p.pitch;
        session.look(clamp(yaw,-3*fixed,3*fixed),clamp(pitch,-2*fixed,2*fixed));
        session.advance(fixed,{});
        if(Math.abs(yaw)<.009 && Math.abs(pitch)<.009) {
          stop(session.target()?.entity.id===id);
        }
        return;
      }
      const d=g.distance(p.p,waypoint);
      if(d<=tolerance) {
        session.stop();index++;
        return;
      }
      const error=g.wrap(g.bearing(p.p,waypoint)-p.yaw);
      session.look(clamp(error,-3.1*fixed,3.1*fixed),clamp(-p.pitch,-1.7*fixed,1.7*fixed));
      // Settle heading before accelerating. Proportional approach damps room-scale overshoot.
      const forward=Math.abs(error)>.036 ? 0 : Math.min(1,d*4.8/(scene.walkSpeed||1.1));
      session.advance(fixed,{forward});
      remaining=Math.max(0,remaining-g.distance(p.p,session.player.p));
    }
    return {route,cancel:()=>stop(),update(dt){
      if(!Number.isFinite(dt)||dt<=0||finished)return;
      timer+=Math.min(.15,dt);
      while(timer+1e-12>=fixed&&!finished) {timer-=fixed;tick();}
    },get done(){return finished;},get ok(){return ok;},get remaining(){return remaining;}};
  }
  // Continue on the universal cover until the ordinary movement integrator
  // detects the actual crossing. Never change a winding counter here.
  function traverse(session,sign) {
    const {g,scene,player}=session;
    if(!scene.quotient || ![-1,1].includes(sign))return null;
    const L=scene.quotient.period, x=sign*L*.5;
    const pose={...player};
    const straight=g.preparePassage(scene,player.radius,player.eye+.1);
    const post=scene.entities.find(e=>e.id===(sign>0?'plus':'minus'));
    const candidates=[pose.p];
    if(post)for(let i=0;i<16;i++)candidates.push(g.step(post.p,TAU*i/16,post.radius+player.radius+.05));
    const ends=[0,-.10,.18,.27,-.19].map(t=>game.Charts.shift({x:0,y:Math.tanh(t/2)},x+sign*.08));
    const path=[];
    let shortest=Infinity;
    for(const p of candidates) {
      if(p!==pose.p&&!straight(pose.p,p))continue;
      for(const end of ends) {
        if(!straight(p,end))continue;
        const cost=g.distance(pose.p,p)+g.distance(p,end)+(p===pose.p?0:.05);
        if(cost<shortest){
          shortest=cost;path.length=0;
          if(p!==pose.p)path.push(p);
          path.push(end);
        }
      }
    }
    if(!path.length)return null;
    session.stop();
    let timer=0,age=0,done=false,ok=false;
    function finish(success) {done=true;ok=success;session.stop();}
    return {
      route:{id:sign>0?'plus':'minus'},cancel:()=>finish(false),
      get done(){return done;},get ok(){return ok;},
      get remaining(){return Math.abs(x-game.Charts.longitude(session.player.p));},
      update(dt) {
        if(!Number.isFinite(dt)||dt<=0||done)return;
        const h=game.Session.fixed;
        timer+=Math.min(.15,dt);
        while(timer+1e-12>=h&&!done){
          timer-=h;age+=h;
          if(age>7||session.scene.id!==scene.id){finish(false);break;}
          const p=session.player;
          const target=path[0],d=g.distance(p.p,target);
          if(path.length>1&&d<.003){path.shift();session.stop();continue;}
          const error=g.wrap(g.bearing(p.p,target)-p.yaw);
          session.look(clamp(error,-3.1*h,3.1*h),clamp(-p.pitch,-1.7*h,1.7*h));
          const speed=path.length>1?Math.min(.72,d*4.8/(scene.walkSpeed||1.1)):.85;
          session.advance(h,{forward:Math.abs(error)<.036?speed:0});
          if((game.Charts.longitude(p.p)-game.Charts.longitude(session.player.p))*sign>L*.5)finish(true);
        }
      }
    };
  }
  game.Guide=Object.freeze({plan,follow,traverse});
})(globalThis);
