// Exact translation along the +x geodesic, K=-1. One central chart, finite
// neighboring lifts for drawing and contact queries. No world state lives here.
(function installCharts(global) {
  'use strict';
  const game = (global.FP ??= {}).game ??= {};
  const wrap = a => Math.atan2(Math.sin(a),Math.cos(a));
  function longitude(p) {
    const x = 2*p.x/(1+p.x*p.x+p.y*p.y);
    if (!Number.isFinite(x) || Math.abs(x) >= 1) throw new RangeError('横向图幅超界');
    return Math.atanh(x);
  }
  function shift(p,d) {
    const a = Math.tanh(d/2);
    const den = (1+a*p.x)**2 + (a*p.y)**2;
    const out = {x:((p.x+a)*(1+a*p.x) + a*p.y*p.y)/den, y:(1-a*a)*p.y/den};
    if (!(out.x*out.x+out.y*out.y<1)) throw new RangeError('超出局部图精度');
    return out;
  }
  // T_a(z)=(z+a)/(1+az), a real. arg T'_a(z) = -2 arg(1+az).
  function shiftPlayer(player,d) {
    const a = Math.tanh(d/2);
    const angle = -2*Math.atan2(a*player.p.y,1+a*player.p.x);
    const c = Math.cos(angle), s = Math.sin(angle);
    return {...player,p:shift(player.p,d),yaw:wrap(player.yaw+angle),heading:wrap(player.heading+angle),
      vx:c*player.vx-s*player.vy,vy:s*player.vx+c*player.vy};
  }
  function validPeriod(L) {
    if (!Number.isFinite(L) || !(L>0)) throw new RangeError('识别周期无效');
    return L;
  }
  function sheet(p,L) {
    const u=longitude(p)/validPeriod(L)+.5;
    // One half-open convention even when T_{−L}(+L/2) rounds slightly
    // below −L/2. The tolerance is much smaller than one gameplay step.
    const nearest=Math.round(u);
    return Math.abs(u-nearest)<1e-12?(nearest||0):Math.floor(u);
  }
  function canonical(p,L) {
    const n = sheet(p,L);
    return n ? shift(p,-n*L) : {...p};
  }
  // An intrinsic straight-line reading in the unobstructed cylinder.
  // cosh(d_k)=cosh(t1)cosh(t2)cosh(s1-s2-kL)-sinh(t1)sinh(t2).
  function distance(g,p,q,L) {
    const n = Math.round((longitude(p)-longitude(q))/validPeriod(L));
    return g.distance(p,n ? shift(q,n*L) : q);
  }
  // Recover the trace annotation at the seam by intersecting the short
  // step's endpoint chord with the constant Klein-x line. Physics uses
  // the continuously swept disk itself; only the painted trail uses a chord.
  function fold(g,before,moved,L) {
    if (Math.abs(longitude(moved.p)) <= validPeriod(L)/2 + 1e-12) return null;
    const n = sheet(moved.p,L);
    if (!n) return null;
    if (Math.abs(n)>1) throw new RangeError('一步跨越了多个基本域');
    const offset = -n*L;
    const a = g.klein(before.p), b = g.klein(moved.p);
    const x = Math.tanh(n*L/2);
    const u = a.x === b.x ? 0 : Math.max(0,Math.min(1,(x-a.x)/(b.x-a.x)));
    const edge = g.fromKlein({x,y:a.y+u*(b.y-a.y)});
    return {winding:n,player:shiftPlayer(moved,offset),exit:edge,
      entry:{...shift(edge,offset),breakBefore:true}};
  }
  function cover(scene,copies=2) {
    const q=scene.quotient;
    if (!q) return scene;
    if (q.type !== 'cyclic-translation' || q.axis !== 'x' ||
        !Number.isInteger(copies) || copies<1 || copies>3) throw new RangeError('未知的商空间图幅');
    const L=validPeriod(q.period);
    const result = {...scene,walls:[...scene.walls],entities:[...scene.entities],
      lights:[...scene.lights],marks:[...(scene.marks||[])]};
    for(let k=-copies;k<=copies;k++) {
      if (k===0) continue;
      const at = p=>shift(p,k*L);
      const label = e=>({...e,id:'@'+k+'/'+e.id,baseId:e.id,ghost:true,sheet:k});
      for(const wall of scene.walls) result.walls.push({...label(wall),a:at(wall.a),b:at(wall.b)});
      for(const e of scene.entities) result.entities.push({...label(e),p:at(e.p)});
      for(const l of scene.lights) result.lights.push({...l,p:at(l.p),ghost:true});
      for(const m of scene.marks||[]) {
        const dst = {...m,ghost:true};
        if(m.center) dst.center=at(m.center);
        if(m.a) dst.a=at(m.a);
        if(m.b) dst.b=at(m.b);
        result.marks.push(dst);
      }
    }
    return result;
  }
  game.Charts = Object.freeze({longitude,shift,shiftPlayer,sheet,canonical,distance,fold,cover});
})(globalThis);
