/* THE FIFTH POSTULATE · D / FP.game.View
 * Classic script, no build, no network, no engine namespace takeover.
 * Software path: scanline visibility in the camera's Klein disc, then
 * analytic H² × R intersections. See docs/view.md for derivation and limits.
 */
(function installView(root) {
  'use strict';
  const game = (root.FP ??= {}).game ??= {};
  const PI = Math.PI, EPS = 1e-10, FAR = 12;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const finite = (x, fallback = 0) => Number.isFinite(x) ? x : fallback;
  const inside = p => p && Number.isFinite(p.x) && Number.isFinite(p.y) && p.x*p.x + p.y*p.y < 1;
  const clock = () => root.performance?.now?.() ?? Date.now();
  const rgb = (s, fallback) => /^#[\da-f]{6}$/i.test(s) ? parseInt(s.slice(1), 16) : fallback;
  const fov = frame => clamp(finite(frame.settings?.fov, 74), 20, 145) * (PI/180);

  function camera(frame) {
    const {scene, player} = frame??{};
    if (!scene || !inside(player?.p) || !Number.isFinite(player.yaw) ||
        !Number.isFinite(player.pitch??0) || Math.abs(player.pitch??0)>PI*.5+EPS)
      throw new RangeError('View: invalid scene or pose');
    const p = player.p;
    const floor = finite(scene.floor), ceiling = finite(scene.ceiling, floor+1.55);
    const eye = floor + finite(player.eye, 0.62);
    if (!(floor < eye && eye < ceiling)) throw new RangeError('View: eye outside room');
    const cy = Math.cos(player.yaw), sy = Math.sin(player.yaw);
    const cp = Math.cos(player.pitch??0), sp = Math.sin(player.pitch??0);
    const k = 2/(1 - p.x*p.x - p.y*p.y);
    const px = k*p.x, py = k*p.y;
    const pf = p.x*cy + p.y*sy, pr = p.x*sy - p.y*cy;
    // Spatial components of the boost from camera coordinates to the
    // global hyperboloid. Right is yaw - π/2, not yaw + π/2.
    return {p, eye, floor, ceiling, cy, sy, cp, sp, px, py,
      fx:cy+px*pf, fy:sy+py*pf, rx:sy+px*pr, ry:-cy+py*pr,
      tan:Math.tan(fov(frame)*0.5)};
  }

  function local(c, p) {
    const a = c.p, dx = p.x-a.x, dy = p.y-a.y;
    const re = 1-a.x*p.x-a.y*p.y, im = a.y*p.x-a.x*p.y;
    // Lift w=(p-a)/(1-conj(a)p) directly. Expanding 1-|w|² before
    // division avoids subtracting nearly equal numbers at the far rim.
    const gain=2/((1-a.x*a.x-a.y*a.y)*(1-p.x*p.x-p.y*p.y));
    const x=(dx*re+dy*im)*gain, y=(dy*re-dx*im)*gain;
    const sf=c.cy*x+c.sy*y, sr=c.sy*x-c.cy*y, ct=1+(dx*dx+dy*dy)*gain;
    return {f:sf/ct,r:sr/ct,sf,sr,ct};
  }

  // Project any world point using the logarithm in the product metric.
  // Output uses CSS edge coordinates, with the first pixel centre at 0.5.
  function project(frame, point, z, width, height) {
    if (!inside(point) || ![z,width,height].every(Number.isFinite) || !(width>0 && height>0)) return null;
    const c = camera(frame), q = local(c, point);
    const r = Math.hypot(q.sf, q.sr), factor = r ? Math.asinh(r)/r : 1;
    const f = q.sf*factor, x = q.sr*factor, h = z-c.eye;
    const depth = c.cp*f+c.sp*h;
    if (!(depth>EPS)) return null;
    const scale = height/(2*c.tan*depth);
    return {x:width*.5+x*scale, y:height*.5-(c.cp*h-c.sp*f)*scale,
      distance:Math.hypot(Math.asinh(r),h)};
  }

  // Prepare an oriented wedge spanning the angular support of a segment.
  // Constraints for this row are af*X >= ar*d_f and bf*X >= br*d_f.
  function wedge(a,b,sign) {
    return {af:a.f*sign, ar:a.r*sign, bf:-b.f*sign, br:-b.r*sign};
  }
  function wall(c,w) {
    if (!w || w.open || w.solid===false || !inside(w.a) || !inside(w.b)) return null;
    const a = local(c,w.a), b = local(c,w.b);
    const df = b.f-a.f, dr = b.r-a.r, len = Math.hypot(df,dr);
    const det = a.f*b.r-a.r*b.f;
    if (!(len>1e-14) || Math.abs(det)<len*1e-13) return null; // zero solid angle
    const tf = df/len, tr = dr/len, h=a.f*tr-a.r*tf;
    const extent = Math.hypot(1/a.ct,a.f*tf+a.r*tr);
    const u0 = Math.asinh(a.sf*tf+a.sr*tr);
    const length=2*Math.asinh(Math.hypot(w.a.x-w.b.x,w.a.y-w.b.y)/
      Math.sqrt((1-w.a.x*w.a.x-w.a.y*w.a.y)*(1-w.b.x*w.b.x-w.b.y*w.b.y)));
    const bottom = finite(w.bottom,c.floor), top = finite(w.top,c.ceiling);
    if (!(bottom<top && length>0)) return null;
    const ring=w.annulus?{u:finite(w.annulus.u,length*.5),z:bottom+finite(w.annulus.v,(top-bottom)*.5),
      min:finite(w.annulus.inner)**2,max:w.annulus.outer**2}:null;
    return {type:0, raw:w, bottom, top, scaleY:1/(top-bottom),ring,
      full:!ring && bottom<=c.floor && top>=c.ceiling, nf:tr/h, nr:-tf/h,
      tf,tr,u0,length,a,b,incidence:Math.abs(h)/extent,
      ...wedge(a,b,Math.sign(det)), sign:Math.sign(det)};
  }
  function cylinder(c,e) {
    if (!e || e.hidden || !inside(e.p) || !(Number.isFinite(e.radius) && e.radius>0)) return null;
    const bottom = finite(e.bottom,c.floor), top = finite(e.top,c.ceiling);
    if (!(bottom<top)) return null;
    const q = local(c,e.p), sr = Math.sinh(e.radius), cr = Math.cosh(e.radius);
    const d2 = q.sf*q.sf + q.sr*q.sr, gap = d2-sr*sr;
    let edges = {af:0,ar:0,bf:0,br:0};
    // At a hyperbolic tangent, sin(aperture) = sinh(radius) / sinh(distance).
    if (gap>1e-13) {
      const cos = Math.sqrt(gap);
      edges = wedge({f:q.sf*cos+q.sr*sr,r:q.sr*cos-q.sf*sr},
                    {f:q.sf*cos-q.sr*sr,r:q.sr*cos+q.sf*sr},1);
    }
    const halo=Math.cosh(e.radius+.155*(c.ceiling-c.floor))-cr;
    return {type:1, raw:e, bottom, top, scaleY:1/(top-bottom),
      cf:q.sf, cr:q.sr, ct:q.ct, sr, radiusCosh:cr, halo, gap, ...edges};
  }
  function flatFace(c,raw) {
    if (Math.abs(raw.z-c.eye)<1e-13) return null;
    // Outward lids of enclosed cases. The separate underside of a light
    // diffuser is two-sided, and is therefore left without an up flag.
    const back=raw.up===true && c.eye<raw.z || raw.up===false && c.eye>raw.z;
    if (back && (raw.up?c.eye<raw.opposite:c.eye>raw.opposite)) return null;
    const p=raw.vertices.map(q=>local(c,q));
    const edges=[];
    let inside=true, area=0;
    for (let j=1;j<p.length-1;j++) {
      const a=p[j],b=p[j+1],o=p[0];
      area+=(a.f-o.f)*(b.r-o.r)-(b.f-o.f)*(a.r-o.r);
    }
    if (Math.abs(area)<1e-24) return null;
    const sign=Math.sign(area);
    for (let j=0;j<p.length;j++) {
      const a=p[j], b=p[(j+1)%p.length], f=a.r-b.r, r=b.f-a.f;
      const scale=sign/Math.hypot(f,r);
      const edge={f:f*scale,r:r*scale,w:(a.f*b.r-a.r*b.f)*scale};
      if (edge.w<0) inside=false;
      edges.push(edge);
    }
    // A non-blocking case can contain the camera. Keep its actual exit
    // surface even if the face normal points away from the eye.
    if (back && !inside) return null;
    let span={af:0,ar:0,bf:0,br:0};
    if (!inside) {
      const order=p.map(a=>({a,u:Math.atan2(a.r,a.f)})).sort((a,b)=>a.u-b.u);
      for (let j=0;j<p.length;j++) {
        const a=order[j], b=order[(j+1)%p.length];
        if (b.u-a.u+(j===p.length-1?2*PI:0)>PI) {
          span=wedge(b.a,a.a,1); break;
        }
      }
    }
    return {type:2,raw,bottom:raw.z,top:raw.z,p,edges,...span};
  }

  // In log projection a point is proportional to
  // (K_f, K_r, (z-eye) tanh(t)/t). A rectangle bounding the first and
  // last component therefore bounds the affected scanlines. Near-plane
  // crossings keep a full range, so the optimisation never cuts a hit.
  function bounds(g,c) {
    let f0=Infinity,f1=-Infinity,r0=Infinity,r1=-Infinity,dMax=0;
    if (g.type===1) {
      f0=g.cf/g.ct-g.raw.radius; f1=g.cf/g.ct+g.raw.radius;
      r0=g.cr/g.ct-g.raw.radius; r1=g.cr/g.ct+g.raw.radius;
      dMax=Math.acosh(Math.max(1,g.ct))+g.raw.radius;
    } else {
      const vertices=g.type===0?[g.a,g.b]:g.p;
      for (const q of vertices) {
        f0=Math.min(f0,q.f); f1=Math.max(f1,q.f);
        r0=Math.min(r0,q.r); r1=Math.max(r1,q.r);
        dMax=Math.max(dMax,q.ct);
      }
      dMax=Math.acosh(Math.max(1,dMax));
    }
    const kMin=Math.min(1-1e-12,Math.hypot(Math.max(0,f0,-f1),Math.max(0,r0,-r1)));
    g.dMin=Math.atanh(kMin); g.dMax=dMax;
    const shrinkMin=dMax>1e-9?Math.tanh(dMax)/dMax:1;
    const shrinkMax=kMin>1e-9?kMin/g.dMin:1;
    const z0=g.bottom-c.eye,z1=g.top-c.eye;
    const v0=z0*(z0>0?shrinkMin:shrinkMax), v1=z1*(z1>0?shrinkMax:shrinkMin);
    const w0=c.cp*f0+Math.min(c.sp*v0,c.sp*v1);
    const w1=c.cp*f1+Math.max(c.sp*v0,c.sp*v1);
    if (w1<0) return false;
    g.yMin=-Infinity; g.yMax=Infinity;
    if (w0>1e-10) {
      const y0=c.cp*v0+Math.min(-c.sp*f0,-c.sp*f1);
      const y1=c.cp*v1+Math.max(-c.sp*f0,-c.sp*f1);
      g.yMin=y0/(y0<0?w0:w1)-1e-8;
      g.yMax=y1/(y1>0?w0:w1)+1e-8;
    }
    return true;
  }
  function candidateRows(world,height,step,start=0,stop=height-1) {
    const rows=Array.from({length:stop-start+1},()=>({ids:[],wallCount:0}));
    const half=(height-1)*.5;
    for (let i=0;i<world.primitives.length;i++) {
      const g=world.primitives[i];
      const top=Math.max(start,Math.ceil(half-g.yMax/step));
      const bottom=Math.min(stop,Math.floor(half-g.yMin/step));
      for (let j=top;j<=bottom;j++) {
        rows[j-start].ids.push(i);
        if (i<world.wallCount) rows[j-start].wallCount++;
      }
    }
    return rows;
  }

  function portalReady(scene,w) {
    return w.portal && (scene.entities||[]).some(e=>e &&
      (e.id===w.portal || e.baseId===w.portal) && !e.hidden && e.active);
  }
  function prepare(frame, materials,model=null) {
    const c = camera(frame), primitives = [], lights = [];
    for (const w of frame.scene.walls || []) {
      const g = wall(c,w);
      if (!g || (model && !bounds(g,c))) continue;
      if (materials) {g.ready=portalReady(frame.scene,w);materials.wall(g,frame.scene);}
      primitives.push(g);
    }
    if (model) for (const w of model.walls) {
      const g=wall(c,w);
      if (!g || !bounds(g,c)) continue;
      if (materials) materials.part(g,frame);
      primitives.push(g);
    }
    const wallCount = primitives.length;
    for (const e of model?model.cylinders:frame.scene.entities || []) {
      const g = cylinder(c,e);
      if (!g || (model && !bounds(g,c))) continue;
      if (materials) materials.part(g,frame);
      primitives.push(g);
    }
    if (model) for (const plane of model.planes) {
      const g=flatFace(c,plane);
      if (!g || !bounds(g,c)) continue;
      if (materials) materials.part(g,frame);
      primitives.push(g);
    }
    const lamps=materials ? frame.scene.lights || [] : [];
    const designated=lamps.some(l=>validLamp(l) && l.shadow===true);
    for (const light of lamps) {
      if (!validLamp(light)) continue;
      const q = local(c,light.p), color = rgb(light.color,0xdbebdd);
      const z = finite(light.z,c.ceiling-.18*(c.ceiling-c.floor)), inv = 1/(light.radius*light.radius);
      const gain = clamp(light.intensity,0,8)/255;
      const emitter=lightFrame(frame.scene,light);
      let cone=null;
      if (emitter.spot) {
        // Transport the lamp's tangent axis to camera hyperboloid coordinates.
        // The surface sample will use log_L(P), never a disc position delta.
        const {yaw,pitch,angle,inner}=emitter.spot;
        const axis=normalInCamera(tangent(lift(light.p),light.p,yaw),c);
        const cp=Math.cos(pitch), outside=Math.cos(angle);
        cone={f:axis.f*cp,r:axis.r*cp,t:axis.t*cp,z:Math.sin(pitch),outside,
          scale:1/Math.max(1e-6,Math.cos(inner)-outside)};
      }
      lights.push({p:light.p,f:q.sf,r:q.sr,t:q.ct,z,inv,reach:Math.cosh(light.radius),
        shadow:designated?light.shadow===true:light.shadow!==false,
        phase:emitter.shadowYaw,cone,scatter:emitter.scatter,
        red:(color>>16)*gain,green:((color>>8)&255)*gain,blue:(color&255)*gain,
        score:gain/(1+(2*(q.ct-1)+(z-c.eye)**2)*inv)});
    }
    if (lights.length>8) {
      lights.sort((a,b)=>b.score-a.score);
      lights.length=8;
    }
    const marks=materials?orderedMarks(frame.scene).map(m=>markDefinition(m,c)).filter(Boolean):[];
    const contacts=materials?primitives.slice(wallCount).filter(g=>g.type===1 && g.raw.contact)
      .sort((a,b)=>a.ct-b.ct).slice(0,8):[];
    return {c,primitives,wallCount,lights,marks,contacts,
      far:clamp(finite(frame.scene.far,FAR),.01,FAR)};
  }

  // inv = |D_xy| / tanh(horizontalDistance), larger means nearer.
  // The common factor |D_xy| removes all transcendental work for a
  // full-height wall's coverage/depth pass. z is handled in the next pass.
  function makeRow(width) {
    return {width, x:new Float64Array(width), h:new Float64Array(width),
      inv:new Float64Array(width), index:new Int32Array(width),
      ct:new Float64Array(width),scale:new Float64Array(width),key:new Int32Array(width),
      red:new Float32Array(width),green:new Float32Array(width),blue:new Float32Array(width),
      side:new Float64Array(width), depth:new Float64Array(width)};
  }
  function distantWall(g,f,r) {
    // If u is distance from A, [A,D]/[D,B] = sinh(u)/sinh(L-u).
    // This ratio gives u without atanh(tanh(t)) at large t. Both
    // coefficients of the hyperboloid interpolation are nonnegative.
    const a=Math.abs(g.a.sf*r-g.a.sr*f), b=Math.abs(g.b.sf*r-g.b.sr*f);
    const exp=Math.exp(g.length);
    const u=clamp(.5*Math.log((b+a*exp)/(b+a/exp)),0,g.length);
    const ct=(Math.sinh(g.length-u)*g.a.ct+Math.sinh(u)*g.b.ct)/Math.sinh(g.length);
    return {distance:Math.acosh(Math.max(1,ct)),u};
  }
  // The inverse depth of a horizontal slice is K(x)=h*coth(lambda*h),
  // h=hypot(f,x). K is convex, so a secant majorises it and any tangent
  // minorises it. Using the outer halfspaces of these affine bounds clips
  // long thin meshes cheaply. The exact hit check is still required.
  function depthEnvelope(row,left,right,lambda,lower) {
    if (lower) {
      const j=(left+right)>>1, h=row.h[j], x=row.x[j];
      const t=lambda*h, a=Math.tanh(t);
      const depth=a?h/a:1/lambda;
      const slope=t>.0001?(a-t*(1-a*a))/(a*a):t*(2/3-t*t*4/45);
      row.lowerA=h?x*slope/h:0;
      row.lowerB=depth-x*row.lowerA-1e-10*(1+depth);
    } else {
      const h0=row.h[left], h1=row.h[right], x=row.x[left];
      const lo=h0?h0/Math.tanh(h0*lambda):1/lambda;
      const hi=h1?h1/Math.tanh(h1*lambda):1/lambda;
      row.upperA=(hi-lo)/(row.x[right]-x);
      row.upperB=lo-x*row.upperA+1e-10*(1+lo+hi);
    }
  }
  function clipAffine(row,a,b,step) {
    // Permit a tiny overestimate at the boundary of a halfspace.
    b+=1e-10*(Math.abs(b)+Math.abs(a)+1);
    const atLeft=a*row.x[row.left]+b;
    if (atLeft<0) {
      if (a*row.x[row.right]+b<0) return false;
      row.left=Math.max(row.left,Math.ceil((-b/a-row.x[0])/step-1e-9));
    } else if (a*row.x[row.right]+b<0) {
      row.right=Math.min(row.right,Math.floor((-b/a-row.x[0])/step+1e-9));
    }
    return row.right>=row.left;
  }
  function clipSlice(row,left,right,step,g,f,low,high) {
    row.left=left; row.right=right;
    if (g.type===0) {
      depthEnvelope(row,left,right,high,true);
      if (!clipAffine(row,g.nr-row.lowerA,g.nf*f-row.lowerB,step)) return false;
      if (low>1e-10) {
        depthEnvelope(row,left,right,low,false);
        if (!clipAffine(row,row.upperA-g.nr,row.upperB-g.nf*f,step)) return false;
      }
      return true;
    }
    depthEnvelope(row,left,right,high,true);
    depthEnvelope(row,left,right,high,false);
    for (const e of g.edges) {
      const a=e.w>0?row.upperA:row.lowerA, b=e.w>0?row.upperB:row.lowerB;
      if (!clipAffine(row,e.r+e.w*a,e.f*f+e.w*b,step)) return false;
    }
    return true;
  }

  function visibility(world,row,y,step,band) {
    const {c,primitives,wallCount} = world;
    const {width,x,h,inv,index,side} = row;
    const f = c.cp-c.sp*y, vz = c.sp+c.cp*y, origin = x[0];
    row.f=f; row.vz=vz;
    inv.fill(0); index.fill(-1);
    for (let i=0; i<width; i++) h[i]=Math.sqrt(f*f+x[i]*x[i]);
    const count=band?band.ids.length:primitives.length, end=band?band.wallCount:wallCount;
    for (let n=0; n<=count; n++) {
      if (n===end) {
        // Resolve the winning wall once, before possible cylinder occlusion.
        // Around six curvature radii, inverse Klein depth is ill-conditioned.
        for (let i=0; i<width; i++) {
          const d=inv[i], hor=h[i];
          if (!d) row.depth[i]=Infinity;
          else if (hor>d*.99998) {
            const exact=distantWall(primitives[index[i]],f,x[i]);
            row.depth[i]=exact.distance/hor;
            side[i]=exact.u;
          } else row.depth[i]=hor<1e-13?1/d:Math.atanh(hor/d)/hor;
        }
      }
      if (n===count) break;
      const k=band?band.ids[n]:n;
      const g=primitives[k];
      let left=0, right=width-1;
      if (g.af>0) left=Math.max(0,Math.ceil((g.ar*f/g.af-origin)/step-1e-9));
      else if (g.af<0) right=Math.min(right,Math.floor((g.ar*f/g.af-origin)/step+1e-9));
      else if (g.ar*f>0) continue;
      if (g.bf>0) left=Math.max(left,Math.ceil((g.br*f/g.bf-origin)/step-1e-9));
      else if (g.bf<0) right=Math.min(right,Math.floor((g.br*f/g.bf-origin)/step+1e-9));
      else if (g.br*f>0) continue;
      if (left>right) continue;
      if (band && !g.full) {
        // True horizontal arc t=h*lambda. A long overhead beam close to
        // the vertical axis can subtend almost 180° yet miss the viewport.
        if (Math.abs(vz)>1e-13) {
          const low=(vz>0?g.bottom-c.eye:g.top-c.eye)/vz;
          const high=(vz>0?g.top-c.eye:g.bottom-c.eye)/vz;
          const h0=x[left]*x[right]<=0?Math.abs(f):Math.min(h[left],h[right]);
          const h1=Math.max(h[left],h[right]);
          if (high<0 || low*h0>g.dMax+1e-9 || high*h1<g.dMin-1e-9) continue;
          if (low>0 && low*h1>g.dMax+1e-9) {
            const maxH=(g.dMax+1e-9)/low;
            const bound=Math.sqrt(Math.max(0,maxH*maxH-f*f));
            left=Math.max(left,Math.ceil((-bound-origin)/step-1e-9));
            right=Math.min(right,Math.floor((bound-origin)/step+1e-9));
            if (left>right) continue;
          }
          if (g.type!==1 && right-left>28 && high>1e-10) {
            if (!clipSlice(row,left,right,step,g,f,low,high)) continue;
            left=row.left; right=row.right;
          }
        } else if (c.eye<g.bottom-EPS || c.eye>g.top+EPS) continue;
      }
      if (k<wallCount) {
        const nf=g.nf*f, nr=g.nr;
        if (g.full) {
          for (let i=left; i<=right; i++) {
            const d=nf+nr*x[i];
            if (d>inv[i] && d>h[i]) {inv[i]=d; index[i]=k;}
          }
        } else {
          for (let i=left; i<=right; i++) {
            const d=nf+nr*x[i];
            if (d<=inv[i] || d<=h[i] || h[i]<1e-13) continue;
            const far=h[i]>d*.99998?distantWall(g,f,x[i]):null;
            const horizontal=far?far.distance:Math.atanh(h[i]/d);
            const z=c.eye+vz*horizontal/h[i];
            if (z<g.bottom-EPS || z>g.top+EPS) continue;
            if (g.ring) {
              const u=far?far.u:Math.asinh((f*g.tf+x[i]*g.tr)/Math.sqrt((d-h[i])*(d+h[i])))-g.u0;
              const r2=(u-g.ring.u)**2+(z-g.ring.z)**2;
              if (r2<g.ring.min-1e-14 || r2>g.ring.max+1e-14) continue;
            }
            inv[i]=d; index[i]=k;
          }
        }
        continue;
      }
      if (g.type===2) {
        const lambda=(g.raw.z-c.eye)/vz;
        if (!(lambda>EPS && lambda<FAR)) continue;
        for (let i=left;i<=right;i++) {
          if (lambda>=row.depth[i]) continue;
          const scale=h[i]>1e-13?Math.tanh(h[i]*lambda)/h[i]:lambda;
          const q=f*scale,t=x[i]*scale;
          let valid=true;
          for (let j=0;j<g.edges.length;j++) {
            const e=g.edges[j];
            if (e.f*q+e.r*t+e.w < -1e-12) {valid=false;break;}
          }
          if (!valid) continue;
          row.depth[i]=lambda; index[i]=k; side[i]=2;
        }
        continue;
      }
      // Intersect the horizontal circle interval with the height interval.
      // A ray starting inside a closed device sees the first exit surface.
      let low=-Infinity, high=Infinity;
      if (Math.abs(vz)>1e-14) {
        low=(g.bottom-c.eye)/vz; high=(g.top-c.eye)/vz;
        if (high<low) {const temp=low; low=high; high=temp;}
        if (high<EPS) continue;
      } else if (c.eye<g.bottom || c.eye>g.top) continue;
      const sr2=g.sr*g.sr;
      for (let i=left; i<=right; i++) {
        const hor=h[i], xx=x[i];
        let near=-Infinity, far=Infinity, cross=0;
        if (hor<1e-13) {
          if (g.gap>EPS) continue;
        } else {
          const b=(f*g.cf+xx*g.cr)/hor;
          if (b<=0 && g.gap>=0) continue;
          cross=(g.cf*xx-g.cr*f)/hor;
          const delta=sr2-cross*cross;
          if (delta < -1e-12) continue;
          const normalizer=1/Math.sqrt(1+cross*cross);
          const foot=Math.asinh(b*normalizer);
          const reach=Math.asinh(Math.sqrt(Math.max(0,delta))*normalizer);
          near=(foot-reach)/hor; far=(foot+reach)/hor;
        }
        const a=Math.max(near,low), b=Math.min(far,high);
        if (a>b+EPS || b<=EPS) continue;
        const depth=a>EPS?a:b;
        if (depth<row.depth[i]-EPS) {
          row.depth[i]=depth; index[i]=k;
          // 2 marks a cap, [-1,+1] is the signed sine of incidence.
          side[i]=(a>EPS ? low>near : high<far) ? 2 : clamp(cross/g.sr,-1,1);
        }
      }
    }
  }

  function resolve(scene,row,i) {
    const h=row.h[i], vz=row.vz, f=row.f, x=row.x[i], c=scene.c;
    let id=null, kind=null, u;
    let lambda=row.depth[i];
    const plane=vz>0 ? c.ceiling : c.floor;
    if (vz!==0 && (plane-c.eye)/vz<=lambda+EPS) {
      lambda=(plane-c.eye)/vz; kind=vz>0?'ceiling':'floor'; id=kind;
    } else if (row.index[i]>=0) {
      const g=scene.primitives[row.index[i]];
      id=g.raw.id;
      kind=g.raw.part?(g.raw.owner?'entity':id==='ceiling'?'ceiling':'wall'):g.type?'entity':'wall';
      if (!g.type && !g.raw.part) {
        const d=row.inv[i];
        const along=h>d*.99998?row.side[i]:
          Math.asinh((f*g.tf+x*g.tr)/Math.sqrt((d-h)*(d+h)))-g.u0;
        u=along/g.length;
      }
    }
    const distance=lambda*Math.hypot(h,vz);
    if (!(distance>=0 && distance<scene.far)) return null;
    const scale=h>1e-13 ? Math.tanh(h*lambda*.5)/h : 0;
    const a=(f*c.cy+x*c.sy)*scale, b=(f*c.sy-x*c.cy)*scale;
    const re=1+c.p.x*a+c.p.y*b, im=c.p.x*b-c.p.y*a, den=re*re+im*im;
    const point={x:((a+c.p.x)*re+(b+c.p.y)*im)/den,
                 y:((b+c.p.y)*re-(a+c.p.x)*im)/den};
    return {kind,id,point,z:c.eye+vz*lambda,distance,u};
  }

  // Diagnostic entry points share the scanline solver with the visible pass.
  // x and y are camera-plane slopes (right and up), default = optical axis.
  function trace(frame,x=0,y=0) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    const world=prepare(frame), row=makeRow(1);
    row.x[0]=x;
    visibility(world,row,y,1);
    return resolve(world,row,0);
  }
  function traceVisual(frame,x=0,y=0) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    const world=prepare(frame,null,visualModel(frame.scene)),row=makeRow(1);
    row.x[0]=x;
    visibility(world,row,y,1);
    return resolve(world,row,0);
  }
  function scan(frame,width,height,j,visual=false) {
    if (![width,height,j].every(Number.isInteger) || width<1 || width>8192 ||
        height<1 || height>8192 || j<0 || j>=height) throw new RangeError('View: invalid scanline');
    const world=prepare(frame,null,visual?visualModel(frame.scene):null);
    const row=makeRow(width), step=world.c.tan*2/height;
    for (let i=0; i<width; i++) row.x[i]=(i+.5-width*.5)*step;
    visibility(world,row,(height*.5-j-.5)*step,step,visual?candidateRows(world,height,step,j,j)[0]:null);
    return Array.from({length:width},(_,i)=>resolve(world,row,i));
  }

  // Small original material sheets. Everything is made in memory once per
  // used material. RGB = painted surface, high byte = self illumination.
  const byte = x => clamp(x|0,0,255);
  const ink = (r,g,b,e=0) => byte(r)<<16 | byte(g)<<8 | byte(b) | e<<24;
  const glow = (rgb,e=160) => rgb | e<<24;
  const steel=0x424e4c, glass=0x132926, brass=0xc19b5e, bone=0xdbd2b2, shadow=0x172122;
  function paint(height=512, seed=12345) {
    const pixels = new Uint32Array(256*height);
    function random() {
      seed = (Math.imul(1664525,seed)+1013904223)>>>0;
      return seed/4294967296;
    }
    function rect(x,y,w,h,color) {
      const r=clamp((x+w)|0,0,256), bottom=clamp((y+h)|0,0,height);
      x=clamp(x|0,0,256);
      for (let j=Math.max(0,y|0); j<bottom; j++) pixels.fill(color,j*256+x,j*256+r);
    }
    function disk(x,y,r,color) {
      for (let j=Math.max(0,Math.ceil(y-r)); j<=Math.min(height-1,Math.floor(y+r)); j++) {
        const d=Math.sqrt(Math.max(0,r*r-(j-y)**2));
        pixels.fill(color, j*256+clamp(Math.ceil(x-d),0,256), j*256+clamp(Math.floor(x+d)+1,0,256));
      }
    }
    function line(x,y,u,v,width,color) {
      const n=Math.ceil(Math.max(1,Math.abs(u-x),Math.abs(v-y)));
      for (let i=0; i<=n; i++) {
        const a=Math.round(x+(u-x)*i/n), b=Math.round(y+(v-y)*i/n);
        if (width===1) {if (a>=0 && a<256 && b>=0 && b<height) pixels[b*256+a]=color;}
        else disk(a,b,width*.5,color);
      }
    }
    function bevel(x,y,w,h,color,lip=0x84918a) {
      rect(x,y,w,h,shadow); rect(x+1,y+1,w-3,h-3,lip); rect(x+3,y+3,w-6,h-6,color);
    }
    function bolt(x,y,r=4) {
      disk(x,y+1,r+1,0x282e2d); disk(x,y-1,r,0x948979); disk(x,y,r-1,0x56605c);
      line(x-r+2,y+1,x+r-2,y-1,1,0x2b3738);
    }
    function scratches(n,minY,maxY,col) {
      for (let i=0; i<n; i++) {
        const x=random()*256, y=minY+random()*(maxY-minY);
        line(x,y,x+12*random(),y+5*random()-3,1,col);
      }
    }
    function grain(amount=18) {
      // Deterministic pore noise and a larger, bilinearly filtered patina.
      const spots=new Float32Array(17*(height/16+1));
      for (let i=0; i<spots.length; i++) spots[i]=random()-.5;
      for (let y=0; y<height; y++) {
        const fy=(y&15)/16, j=(y>>4)*17;
        for (let x=0; x<256; x++) {
          const k=y*256+x, color=pixels[k], m=j+(x>>4), fx=(x&15)/16;
          const a=spots[m]*(1-fx)+spots[m+1]*fx;
          const b=spots[m+17]*(1-fx)+spots[m+18]*fx;
          const v=(a+(b-a)*fy+random()-.5)*amount;
          pixels[k]=ink(((color>>16)&255)+v,((color>>8)&255)+v,(color&255)+v,color>>>24);
        }
      }
    }
    function finish() {
      const levels=[pixels];
      for (let n=1; n<=4; n++) {
        const prev=levels[n-1], next=new Uint32Array(prev.length/4), w=256>>n;
        for (let i=0; i<next.length; i++) {
          const k=(Math.floor(i/w)*w+i)*2;
          const a=prev[k], b=prev[k+1], c=prev[k+w*2], d=prev[k+w*2+1];
          const rb=((a&0xff00ff)+(b&0xff00ff)+(c&0xff00ff)+(d&0xff00ff))>>>2;
          const ge=(((a>>>8)&0xff00ff)+((b>>>8)&0xff00ff)+
                    ((c>>>8)&0xff00ff)+((d>>>8)&0xff00ff))>>>2;
          next[i]=(rb&0xff00ff)|((ge&0xff00ff)<<8);
        }
        levels.push(next);
      }
      return levels;
    }
    return {pixels,rect,disk,line,bevel,bolt,scratches,grain,finish,random};
  }

  function wheel(p,x,y,size) {
    const {disk,line}=p;
    disk(x,y+3,size+6,shadow); disk(x,y,size+4,0x73766a); disk(x,y,size,0x273735);
    disk(x,y,size-5,0x92907c); disk(x,y,size-10,0x263332);
    for (let j=0; j<6; j++) {
      const a=j*PI/3+.21;
      line(x,y,x+Math.cos(a)*(size-7),y+Math.sin(a)*(size-7),6,0x818574);
    }
    disk(x,y,15,0x232623); disk(x,y,12,brass); disk(x,y,7,0x685540);
  }
  function panelGraph(p,x,y,r,color) {
    // Orthogonal circles |c|² = R² + r² inside a disk of radius r.
    const {line}=p;
    function arc(cx,cy,radius,start,end) {
      let u=cx+radius*Math.cos(start), v=cy+radius*Math.sin(start);
      for (let i=1; i<=80; i++) {
        const a=start+(end-start)*i/80, s=cx+radius*Math.cos(a), t=cy+radius*Math.sin(a);
        line(u,v,s,t,1,color); u=s; v=t;
      }
    }
    arc(x,y,r,0,2*PI);
    for (let i=0; i<5; i++) {
      const a=i*2*PI/5-PI*.5, d=r/Math.sqrt(Math.cos(2*PI/5)), phi=Math.asin(r/d);
      arc(x+Math.cos(a)*d,y+Math.sin(a)*d,Math.sqrt(d*d-r*r),a+PI-phi,a+PI+phi);
    }
    line(x-r-10,y,x+r+10,y,1,color);
    line(x,y-r-10,x,y+r+10,1,color);
  }
  function wallSheet(kind) {
    const p=paint(), {rect,disk,line,bevel,bolt,grain,scratches,random}=p;
    rect(0,0,256,512,0x999987);
    rect(0,0,256,15,0x3a4642);
    rect(0,15,256,6,0x5e665d);
    rect(0,319,256,193,0x526460);
    rect(0,312,256,4,0x92653f); rect(0,316,256,3,0xc2b181);
    rect(1,20,2,465,0x424e4b); rect(3,20,2,465,0x8a8e80);
    rect(0,479,256,33,0x303634); rect(0,479,256,4,0x787b68);
    for (let y=72; y<=412; y+=168) {
      for (const x of [22,234]) {
        disk(x,y+1,5,0x9e9c8d); disk(x,y,5,0x444e46); disk(x,y,3,0x37413c);
        for (let a=0; a<7; a++) {
          const u=x+random()*6-3;
          line(u,y+6,u+1,y+8+random()*51,1,a<2?0x797364:0x888477);
        }
      }
    }
    for (let j=0; j<115; j++) {
      const y=random()*25;
      rect(random()*256,20,random()*5+1,y,y>17?0x767966:0x848476);
    }
    // Suspended cable tray and metal collars.
    rect(0,46,256,16,0x4c554d);
    rect(0,46,256,4,0x939583); rect(0,58,256,3,0x263633);
    rect(0,64,256,6,0x565e50); rect(0,65,256,2,0xab916b);
    for (const x of [52,178]) {
      bevel(x,39,12,36,steel); bolt(x+5,42,2); bolt(x+5,69,2);
    }
    if (kind==='archive') {
      // Shelving follows one full wall bay, including the oxidised frame.
      rect(0,14,256,473,0x26302e);
      const cloth=[0x635744,0x625240,0x44574e,0x4f5f5b,0x64463b,0x52534c,0x7c745d];
      for (let row=0;row<5;row++) {
        const y=35+row*89;
        bevel(3,y+73,250,15,0x4d5550);
        let x=16;
        while (x<231) {
          const w=Math.floor(15+random()*10), h=48+Math.floor(random()*22);
          const start=y+73-h;
          rect(x,start,w-2,h,cloth[Math.floor(random()*cloth.length)]);
          rect(x+1,start,1,h,0x908875);
          rect(x+3,start+6,w-8,16,0xbbad89);
          rect(x+4,start+9,w-10,1,0x5c5342);
          rect(x+4,start+13,w-11,2,0x665d4e);
          disk(x+(w>>1),y+62,4,0x96835a);disk(x+(w>>1),y+62,2,shadow);
          x+=w;
        }
        if (row===1 || row===4) {
          bevel(97,y+71,58,17,0xa48e5d);
          for(let i=0;i<4;i++) disk(108+12*i,y+79,2,shadow);
        }
      }
      for(const x of [0,241]) {
        bevel(x,4,15,490,steel);
        for(let i=0;i<9;i++) bolt(x+7,25+54*i,3);
      }
    } else if (kind==='panel') {
      bevel(13,98,231,206,0x513e2a,0xb49764);
      bevel(18,103,221,193,0x1b4037,0x352e26);
      scratches(100,119,286,0x27473c);
      panelGraph(p,105,200,72,0xc4cfb0);
      for (let i=0; i<5; i++) {
        disk(205,152+15*i,4,0x53695e); disk(205,152+15*i,2,0x18342c);
        line(215,152+15*i,226,152+15*i,1,0xb7bf9c);
      }
      rect(189,255,24,2,0xb19d79); rect(189,261,17,2,0xb19d79);
      bevel(14,290,227,10,0x97764f); rect(39,287,34,4,bone);
    } else if (kind==='tile') {
      for (let j=0; j<7; j++) for (let i=0; i<4; i++) {
        const y=72+j*58, value=(j<4?154:102)+random()*14;
        bevel(i*64,y,64,58,ink(value-10,value+2,value),0xa3aea1);
      }
      rect(0,303,256,6,0xaf854f);
      for (const x of [31,166]) {
        line(x,139,x+12,148,1,0x616c5f); line(x+12,148,x+14,170,1,0x616c5f);
        line(x+12,148,x+28,139,1,0x616c5f);
      }
    } else if (kind==='metal') {
      bevel(0,16,256,465,steel,0x758075);
      bevel(8,28,240,161,0x182523);
      for (let y=36; y<180; y+=10) {
        rect(14,y,224,6,0x545f58); rect(14,y,224,2,0x777e6e);
      }
      bevel(16,209,224,250,0x53615a);
      for (let k=0; k<4; k++) bevel(32+49*k,226,40,212,steel);
      for (const x of [28,228]) for (const y of [199,469]) bolt(x,y);
      rect(96,265,64,32,shadow);
      for (let x=103; x<=150; x+=11) disk(x,281,3,x===147?brass:0x848a70);
      scratches(62,211,476,0x806042);
    } else if (kind==='glass') {
      bevel(8,78,240,238,0x24403b);
      for (let x=17; x<241; x+=7) {
        rect(x,86,2,221,0x526e62);
        rect(x+2,86,1,221,0x8b9983);
      }
      rect(10,184,236,8,shadow); rect(122,80,9,231,steel);
      bevel(9,322,238,153,0x4d645d);
      for (const x of [18,235]) for (const y of [331,466]) bolt(x,y);
    } else if (kind==='door') {
      rect(0,0,256,512,shadow);
      for (const x of [22,129]) {
        bevel(x,37,105,455,0x665d4c);
        bevel(x+7,50,91,421,0x515b54);
        bevel(x+15,73,75,89,0x182c2c);
        for (let j=0; j<9; j++) rect(x+20,80+j*9,65,3,0x6b7869);
        for (const y of [177,374]) bevel(x+15,y,75,78,steel);
        rect(x+10,328,85,5,brass);
        rect(x+10,337,85,2,brass);
        for (const k of [x+10,x+94]) for (const y of [59,352,457]) bolt(k,y);
      }
      for (const x of [0,234]) {
        bevel(x,5,22,501,0x665c47);
        for (let y=19; y<=485; y+=29) {
          line(x+5,y,x+16,y+11,4,0xba8a4d);
          line(x+5,y+8,x+16,y+19,4,0x302c26);
        }
      }
      bevel(19,0,218,36,0x384441);
      bevel(97,4,62,25,shadow); rect(106,11,44,10,glow(0xf46638,220));
      rect(29,491,198,7,0x817965);
      bevel(48,280,160,32,0x979380); wheel(p,128,295,45);
      scratches(132,42,489,0x755538);
    } else if (kind==='damp') {
      for (let j=0;j<4;j++) {
        const y=279+j*9;
        for (let x=0;x<256;x++) {
          const start=y+Math.round(Math.sin(.044*x+j)*1.6);
          const drip=1+Math.floor(random()*4);
          rect(x,start,1,drip,0x6b6852);
          rect(x,start-1,1,1,0xcac3a5);
          if (random()<.064) rect(x,start,1,12+random()*29,0x747262);
        }
      }
      scratches(105,102,271,0x818374);
    } else {
      scratches(65,77,307,0x858473);
      for (let j=0; j<92; j++) {
        const x=random()*256;
        rect(x,477-random()*9,1+random()*4,2+random()*7,0x56513d);
      }
    }
    grain(kind==='concrete'||kind==='damp'?28:15);
    return p.finish();
  }

  function horizontalSheet(upper) {
    const p=paint(256), {rect,disk,line,bevel,bolt,grain,random}=p;
    if (upper) {
      rect(0,0,256,256,0x232f30);
      bevel(4,4,248,248,0x62695f);
      rect(16,19,224,15,0x273532);
      rect(16,20,222,3,0x8a8e7d);
      for (let x=25; x<232; x+=9) rect(x,201,4,34,0x293935);
      // Diffusers belong to the real fixture bodies in structuralParts.
      // The ceiling panels carry only seams and a narrow return grille.
      rect(21,55,214,1,0x4c584f); rect(21,56,214,1,0x777d6e);
      rect(21,184,214,1,0x4c584f);rect(21,185,214,1,0x777d6e);
      rect(189,59,2,125,0x596258);
      for (const x of [19,236]) for (const y of [57,186]) bolt(x,y);
    } else {
      rect(0,0,256,256,0x76786c);
      for (let i=0; i<1450; i++) {
        disk(random()*256,random()*256,random()*1.9,random()>.5?0x858678:0x67685f);
      }
      for (const i of [0,128]) {
        rect(i,0,2,256,0x393e36); rect(i+2,0,1,256,0x999785);
        rect(0,i,256,2,0x393e36); rect(0,i+2,256,1,0x999785);
      }
      for (const [x,y] of [[12,12],[245,12],[245,245],[12,245]]) bolt(x,y,3);
      for (let i=0; i<38; i++) {
        const x=random()*256, y=random()*256;
        line(x,y,x+random()*19-2,y-random()*9,1,0x505952);
      }
      disk(129,129,10,shadow); disk(129,129,8,0xa8976b); disk(129,129,5,0x686152);
      line(121,129,137,129,1,brass); line(129,121,129,137,1,brass);
    }
    grain(upper?16:22);
    return p.finish();
  }

  function deviceStyle(e,scene) {
    const id=e.baseId??e.id;
    if (scene.id==='relay' && (e.drive===1 || e.drive===-1)) return 'flywheel';
    if (e.kind==='item' && id==='fuse') return 'fuse';
    if (scene.id==='r0') {
      if (id==='front' || id==='rear') return 'aperture';
      if (id==='target') return 'target';
    }
    if (scene.id==='r1' && (id==='gauge'||/^v[0-4]$/.test(id))) return 'square';
    if (scene.id==='r2' && id==='pin0') return 'gyro';
    if (scene.id==='r4' && /^b[0-4]$/.test(id)) return 'shelf';
    if (scene.id==='r5' && /^ring[0-2]$/.test(id)) return 'chain';
    if (scene.id==='r7' && id==='stamp') return 'stamp';
    return e.kind;
  }
  function deviceSheet(kind,active) {
    // The aperture, sights and calibrated dials use the same geometry on
    // both backends. Only flat front-panel artwork belongs in this atlas.
    const p=paint(192), {rect,disk,line,bevel,bolt,scratches,grain}=p;
    const lamp=glow(active?0x74e8ca:0xffb447,206);
    rect(0,0,256,192,0x424d4b);
    bevel(19,26,218,184,0x4f5b55);
    bevel(31,39,194,165,0x273632);
    for (const x of [44,211]) bolt(x,49,5);
    if (kind==='chain') {
      bevel(53,54,150,122,glass);
      wheel(p,128,114,47);
      for (let i=0;i<7;i++) {
        const y=66+i*15;
        for(const x of [67,189]) {
          disk(x,y,8,brass);disk(x,y,5,shadow);
          if (i<6) rect(x-2,y+4,4,9,0xb5a47f);
        }
      }
    } else if (kind==='console') {
      bevel(47,61,162,113,0x0d241f,0x9d966f);
      for (let i=0; i<10; i++) rect(61+i*15,75,1,85,0x254139);
      for (let i=0; i<6; i++) rect(61,75+i*17,135,1,0x254139);
      let last=118;
      for (let x=62; x<194; x++) {
        const y=118-29*Math.sin((x-62)/14)*Math.exp(-(x-62)/100);
        line(x-1,last,x,y,2,glow(0x8de9bf,125)); last=y;
      }
      rect(62,84,24,4,lamp);
    } else if (kind==='switch') {
      bevel(83,52,90,125,shadow);
      for (let i=0; i<7; i++) {
        rect(59,67+i*16,16,3,bone); rect(181,67+i*16,16,3,bone);
      }
      const y=active?55:131;
      rect(109,66,38,96,0x414445);
      bevel(63,y,130,39,active?0x54897a:0xab582f,brass);
      rect(76,y+10,104,6,lamp);
    } else if (kind==='document') {
      bevel(50,46,158,188,0x67583e);
      rect(58,55,141,166,0xdccba1); rect(89,49,78,14,steel);
      rect(72,76,70,7,0x55534b);
      for (let i=0; i<11; i++) rect(72,96+i*9,103-(i*47)%40,2,0x69695a);
      disk(171,143,21,0xbe5339); disk(171,143,17,bone);
      line(162,151,180,135,3,0xbe5339);
    } else if (kind==='exit') {
      bevel(49,59,159,110,glass);
      for (const y of [82,116]) {
        line(84,y+23,128,y,9,lamp); line(128,y,172,y+23,9,lamp);
      }
    } else if (kind==='door') {
      wheel(p,128,112,54);
    } else {
      for (let y=72; y<168; y+=12) bevel(49,y,158,10,shadow);
    }
    scratches(12,48,173,0x68664f);
    grain(14);
    return p.finish();
  }

  function labelTexture(doc,text) {
    if (!text || !doc?.createElement) return null;
    try {
      const canvas=doc.createElement('canvas');
      canvas.width=384; canvas.height=96;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      if (!ctx?.fillText || !ctx?.getImageData) return null;
      ctx.fillStyle='#162926'; ctx.fillRect(0,0,384,96);
      ctx.lineWidth=3; ctx.strokeStyle='#b99e6e'; ctx.strokeRect(5,5,374,86);
      ctx.textAlign='center'; ctx.textBaseline='middle';
      ctx.font='bold 55px "Microsoft YaHei", "PingFang SC", sans-serif';
      ctx.fillStyle='#fff1c5';
      ctx.fillText(text,192,50,345);
      const data=ctx.getImageData(0,0,384,96).data;
      const colors=new Uint32Array(384*96);
      for (let i=0; i<colors.length; i++)
        colors[i]=ink(data[i*4],data[i*4+1],data[i*4+2],data[i*4]>>2);
      return colors;
    } catch (_) {
      // Privacy settings can disable canvas readback. The gameplay HUD still
      // presents the interactive name; no external text or network fallback.
      return null;
    }
  }

  // CPU equivalents of the workshop's named native surface finishes. A
  // device sheet is reserved for legible dials, labels and printed sheets.
  const finishes=Object.freeze({
    fpWater:0x756344,fpDamp:0x867c68,fpIron:0x333d3d,fpWood:0x604b35,
    fpInk:0x64594b,fpCopper:0xaa6946,fpLamp:glow(0xffda8c,238),fpGlass:0x5b867d,
    fpSteel:0x53605c,fpRib:0x555f58,fpGrille:0x47554f,fpCeramic:glow(0xe8e1cc,22),
    fpRed:glow(0xb83d27,13),fpStandby:glow(0xf7a94b,165),fpPaper:glow(0xf1d6a0,26),
    fpScale:glow(0xf9e5af,56),black:0x1c2524,green:0x346157,brass:0xbf9358,
    ready:glow(0x84edc5,217),tungsten:glow(0xffd896,213),opal:glow(0xc5f3ec,213),
    lightbox:glow(0xffe2a8,210),archive:0x826b47,relay:0x647a69,gauge:0xc8c0a2,
    warning:0xb16144
  });
  function finishColor(o) {
    const m=o.material;
    if (typeof m==='object' && m) return glow(rgb(m.color,0xdbddb6),clamp(122*finite(m.emission),0,255));
    return finishes[m]??0x606960;
  }
  function partColor(g,u,v,lod) {
    if (g.label) return signPixel(g,u,v);
    if (g.art) return texel(g.art,(35+186*u)|0,(38+135*v)|0,lod);
    const m=g.raw.material;
    if ((m==='fpGrille'||m==='fpRib') && lod<7 && (Math.floor(v*26)&1)) return 0x36413c;
    if (m==='brass' && lod<9 && (v<.04 || u<.027)) return 0xf2ce7a;
    return g.tint;
  }

  function materials(doc,options={}) {
    const sheets=new Map(), labels=new Map();
    let current,revision,model;
    const shadows=shadowCache(options);
    const walls=new Set(['panel','metal','tile','door','glass']);
    const types=new Set(['console','door','document','switch','exit','chain']);
    const variable=new Set(['console','switch','exit']);
    const ground=horizontalSheet(false), roof=horizontalSheet(true);
    function label(value) {
      const text=typeof value==='string'?value.slice(0,16):'';
      if (!text) return null;
      if (!labels.has(text)) {
        if (labels.size>=96) labels.delete(labels.keys().next().value);
        labels.set(text,labelTexture(doc,text));
      }
      return labels.get(text);
    }
    return {
      ground,roof,shadows,
      model(scene) {
        if (scene!==current || revision!==scene.revision) {
          current=scene; revision=scene.revision; model=visualModel(scene);
        }
        return model;
      },
      wall(g,scene) {
        let kind=walls.has(g.raw.material)?g.raw.material:'concrete';
        if (scene.id==='r4' && (kind==='panel' || kind==='metal')) kind='archive';
        if (scene.id==='r0' && kind==='concrete') kind='damp';
        if (!sheets.has(kind)) sheets.set(kind,wallSheet(kind));
        g.texture=sheets.get(kind);
        const height=g.top-g.bottom;
        g.repeat=kind==='door'?1:Math.max(1,Math.round(g.length/Math.max(.36,.58*height)));
        if (kind==='panel' && g.repeat>1) {
          if (!sheets.has('concrete')) sheets.set('concrete',wallSheet('concrete'));
          g.secondary=sheets.get('concrete');
        }
        g.label=label(g.raw.label);
        if (g.label) {
          const width=Math.min(g.length*.87,height*clamp(.08*g.raw.label.length+.08,.23,.54));
          g.labelX=g.length/width;
          g.labelY=kind==='door' ? .41 : .51;
          g.labelH=Math.min(.12,width/height*.32);
        }
      },
      part(g,frame) {
        const e=g.raw.owner;
        g.tint=finishColor(g.raw);
        g.focus=!!e && !!frame.focusId && frame.focusId===e.id;
        if (!e || !g.raw.display) return;
        if (g.raw.display==='code') {g.label=label(e.code);return;}
        const design=deviceStyle(e,frame.scene), kind=types.has(design)?design:'prop';
        const key='!'+kind+(e.active && variable.has(kind)?1:0);
        if (!sheets.has(key)) sheets.set(key,deviceSheet(kind,e.active));
        g.art=sheets.get(key);
      },
      clear() {sheets.clear(); labels.clear(); shadows.clear(); current=null; model=null;}
    };
  }

  function texel(sheet,u,v,lod) {
    const l=lod>13?4:lod>6.5?3:lod>3.25?2:lod>1.625?1:0;
    return sheet[l][((v>>l)<<(8-l))+(u>>l)];
  }
  function signPixel(g,u,v) {
    const x=clamp((u*384)|0,0,383), y=clamp((v*96)|0,0,95);
    return g.label[y*384+x];
  }

  // Ground records are ink on the true z=floor surface. In world coordinates
  // Q=(x,y,t), a geodesic has signed distance asinh(<Q,N>) and its foot is
  // at asinh(<Q,T>/cosh(crossTrack)). T is the unit tangent at endpoint a.
  function lift(p) {
    const k=2/(1-p.x*p.x-p.y*p.y);
    return {x:k*p.x,y:k*p.y,t:k-1};
  }
  function tangent(a,p,angle) {
    const u=Math.cos(angle), v=Math.sin(angle), q=p.x*u+p.y*v;
    return {x:u+a.x*q,y:v+a.y*q,t:a.x*u+a.y*v};
  }
  function normalInCamera(n,c) {
    if (!c) return null;
    const df=c.px*c.cy+c.py*c.sy, dr=c.px*c.sy-c.py*c.cy;
    return {f:n.x*c.fx+n.y*c.fy-n.t*df,r:n.x*c.rx+n.y*c.ry-n.t*dr,
      t:n.t*Math.sqrt(1+c.px*c.px+c.py*c.py)-n.x*c.px-n.y*c.py};
  }
  function orderedMarks(scene) {
    const input=scene.marks||[];
    if (!scene.quotient) return input;
    // Each neighbouring lift brings its copy of the same joint. Draw it
    // once and below the measuring tape, independent of sheet ordering.
    const seen=new Set(), seams=[], other=[];
    const key=p=>Math.round(p.x*1e11)+','+Math.round(p.y*1e11);
    for (const m of input) {
      if (m?.style==='seam' && inside(m.a) && inside(m.b)) {
        const pair=[key(m.a),key(m.b)].sort().join('/');
        if (!seen.has(pair)) {seen.add(pair); seams.push(m);}
      } else if (m?.type==='circle' && inside(m.center)) {
        other.push({...m,phase:fixtureFrame(scene,{p:m.center}).phase});
      } else other.push(m);
    }
    return seams.concat(other);
  }
  function markDefinition(m,c) {
    if (!m) return null;
    const style=m.style||'inlay', link=finite(m.link);
    const half=style==='seam' ? .006 : style==='chain' ? .008 : style==='wire' ? .0038 : .003;
    const paint=style==='seam'?0xf8784b:style==='wire'?0x81dfcc:
      style==='scale'?0xf3e3b7:style==='chain'?0xeab768:0xc8a56b;
    if (m.type==='circle' && inside(m.center) && Number.isFinite(m.radius) && m.radius>0 && m.radius<=12) {
      const a=lift(m.center), r=m.radius, sr=Math.sinh(r),phase=finite(m.phase);
      return {style,link,half,paint,circle:true,a,r,sr,ct:Math.cosh(r),length:2*PI*sr,
        normal:normalInCamera(a,c),
        t:tangent(a,m.center,phase),n:tangent(a,m.center,phase+PI*.5)};
    }
    if (m.type!=='geodesic' || !inside(m.a) || !inside(m.b)) return null;
    const a=lift(m.a), b=lift(m.b), dx=m.b.x-m.a.x, dy=m.b.y-m.a.y;
    const re=1-m.a.x*m.b.x-m.a.y*m.b.y, im=m.a.y*m.b.x-m.a.x*m.b.y;
    const angle=Math.atan2(dy*re-dx*im,dx*re+dy*im);
    const length=2*Math.asinh(.5*Math.hypot(dx,dy)*Math.sqrt((a.t+1)*(b.t+1)));
    if (!(length>1e-10)) return null;
    const n=tangent(a,m.a,angle+PI*.5);
    return {style,link,half,paint,circle:false,a,length,sinh:Math.sinh(length),
      t:tangent(a,m.a,angle),n,normal:normalInCamera(n,c)};
  }
  function blend(color,top,factor) {
    if (factor>=1) return top;
    const inv=1-factor;
    return ink(((color>>16)&255)*inv+((top>>16)&255)*factor,
      ((color>>8)&255)*inv+((top>>8)&255)*factor,
      (color&255)*inv+(top&255)*factor,(color>>>24)*inv+(top>>>24)*factor);
  }
  function coverage(offset,half,blur) {
    return clamp(Math.min(half/blur,.5+(half-offset)/blur*.5),0,1);
  }
  function engraved(color,records,x,y,footprint,c,step,f,r,hor,vz,depth,scale,ct) {
    const t=Math.sqrt(1+x*x+y*y), search=Math.min(footprint*.9,.06);
    for (let j=0; j<records.length; j++) {
      const m=records[j], limit=(m.style==='scale' ? .024 : m.half)+search;
      let cross,along=0,normalizer;
      if (m.circle) {
        const ch=t*m.a.t-x*m.a.x-y*m.a.y;
        if (Math.abs(ch-m.ct)>limit*(m.sr+limit*m.ct)*1.001) continue;
        cross=Math.abs(Math.acosh(Math.max(1,ch))-m.r);
        normalizer=Math.sqrt(Math.max(1e-16,ch*ch-1));
        if (m.style==='scale' || m.link>0) {
          const a=Math.atan2(x*m.n.x+y*m.n.y-t*m.n.t,x*m.t.x+y*m.t.y-t*m.t.t);
          along=(a<0?a+2*PI:a)*m.sr;
        }
      } else {
        const w=x*m.n.x+y*m.n.y-t*m.n.t;
        if (Math.abs(w)>limit*1.002) continue;
        const p=x*m.t.x+y*m.t.y-t*m.t.t;
        if (p<0 || p>m.sinh*1.001) continue;
        cross=Math.abs(Math.asinh(w));
        normalizer=Math.sqrt(1+w*w);
        along=Math.asinh(p/normalizer);
        if (along>m.length) continue;
      }
      // Jacobian of the ground inverse projection. The radial derivative
      // carries distance; the angular one carries sinh(distance). A shared
      // isotropic blur would erase transverse wires at grazing incidence.
      let blur=step*depth*.5, alongBlur=blur;
      if (hor>1e-8) {
        const n=m.normal, inv=1/(normalizer*hor);
        const radial=((n.f*f+n.r*r)*ct-n.t*hor*hor*scale)*inv;
        const angular=(n.r*f-n.f*r)*inv;
        const a=depth*r/hor, b=scale*f/hor;
        const d=-depth*(f+c.cp*r*r)/(hor*vz), e=scale*c.sp*r/hor;
        blur=step*.57*Math.sqrt((a*radial+b*angular)**2+(d*radial+e*angular)**2);
        alongBlur=step*.57*Math.sqrt((a*angular-b*radial)**2+(d*angular-e*radial)**2);
      }
      // Fermi strip arclength scales with cosh(v), polar arclength with
      // sinh(r). Ticks are measured on the centreline or the target ring.
      alongBlur*=m.circle?m.sr/normalizer:1/normalizer;
      blur=clamp(blur,.00001,.06);
      alongBlur=clamp(alongBlur,.00001,.06);
      let opacity=coverage(cross,m.half,blur), tint=m.paint;
      if (m.style==='scale') {
        const tick=Math.round(along*20), end=tick*.05;
        if (end<=m.length+1e-9) {
          const tickCoverage=coverage(Math.abs(along-end),.0018,alongBlur)
            *coverage(cross,tick%2 ? .012 : .024,blur);
          opacity=Math.max(opacity,tickCoverage);
        }
      } else if (m.style==='chain') {
        if (m.link>0 && Math.abs(along-Math.round(along/m.link)*m.link)<.005) tint=0xf7e3a6;
        else tint=blend(tint,0x523626,coverage(cross,.0036,blur));
      } else if (m.style==='seam') {
        tint=blend(tint,0xffedba,coverage(cross,.0017,blur));
      }
      if (opacity>0) color=blend(color,glow(tint,tint===0x523626?0:78),opacity);
    }
    return color;
  }


  // A cubemap here parameterises *directions in the lamp tangent space*.
  // Each texel uses the same product-space first hit as a camera pixel.
  // It stores depth in that face's unnormalised ray parameter.
  const cubeAngles=[[0,0],[PI/2,0],[PI,0],[-PI/2,0],[0,PI/2],[0,-PI/2]];
  function captureShadow(scene,light,size,model) {
    const map=new Float32Array(size*size*6), step=2/size, row=makeRow(size);
    for (let i=0;i<size;i++) row.x[i]=(i+.5)*step-1;
    for (let face=0;face<6;face++) {
      const [yaw,pitch]=cubeAngles[face];
      const player={p:light.p,yaw:yaw+light.phase,pitch,eye:light.z-finite(scene.floor)};
      const localWorld=prepare({scene,player,settings:{fov:90}},null,model);
      const bands=candidateRows(localWorld,size,step);
      for (let j=0;j<size;j++) {
        visibility(localWorld,row,1-(j+.5)*step,step,bands[j]);
        map.set(row.depth,(face*size+j)*size);
      }
    }
    return {map,size};
  }

  function shadowCache(options) {
    const maps=new Map();
    let last=null,revision=null,key='',occluders;
    function clear() {maps.clear(); last=null; key='';occluders=null;}
    function apply(frame,world,model) {
      const {scene,settings}=frame, c=world.c;
      if (settings?.quality==='low' || options.softwareShadows===false) return;
      const size=settings?.quality==='high'?64:40;
      if (last!==scene || revision!==scene.revision) {
        // Labels, power and lamp colors do not change blocker geometry.
        const signature=JSON.stringify([scene.id,scene.floor,scene.ceiling,scene.quotient,scene.spawn,
          (scene.walls||[]).map(w=>w && [w.a,w.b,w.bottom,w.top,w.open,w.solid]),
          (scene.entities||[]).map(e=>e && [e.id,e.kind,e.p,e.radius,e.bottom,e.top,e.hidden,
            e.axis,e.yaw,e.adjustment,e.detents,e.baseId,e.sheet,
            (e.kind==='switch'||scene.id==='r4') && e.active])]);
        if (signature!==key) {
          maps.clear(); key=signature;
          const casts=p=>p.castShadow!==false;
          occluders={walls:model.walls.filter(casts),cylinders:model.cylinders.filter(casts),
            planes:model.planes.filter(casts)};
        }
        last=scene; revision=scene.revision;
      }
      let budget=scene.quotient?5:settings?.quality==='high'?4:3;
      for (const light of world.lights) {
        if (!light.shadow || light.z<=c.floor+EPS || light.z>=c.ceiling-EPS) continue;
        if (budget--<1) break;
        const id=[size,light.p.x,light.p.y,light.z,light.phase].join('/');
        let cube=maps.get(id);
        if (!cube) {
          if (maps.size>=24) maps.delete(maps.keys().next().value);
          cube=captureShadow(scene,light,size,occluders);
          maps.set(id,cube);
        }
        light.cube=cube;
        const axes=basis(light.p,light.phase);
        light.ex=normalInCamera(axes.t,c); light.ey=normalInCamera(axes.n,c);
      }
    }
    return {apply,clear};
  }

  function shadowVisibility(l,f,r,t,z,logScale,normal) {
    const dx=logScale*(l.ex.f*f+l.ex.r*r-l.ex.t*t);
    const dy=logScale*(l.ey.f*f+l.ey.r*r-l.ey.t*t);
    const dz=z-l.z;
    const a=Math.abs(dx), b=Math.abs(dy), h=Math.abs(dz);
    let face,x,y,depth;
    if (a>=b && a>=h) {
      face=dx>=0?0:2; depth=a; x=dx>=0?-dy:dy; y=dz;
    } else if (b>=h) {
      face=dy>=0?1:3; depth=b; x=dy>=0?dx:-dx; y=dz;
    } else {
      face=dz>=0?4:5; depth=h; x=-dy; y=dz>=0?-dx:dx;
    }
    if (depth<1e-6) return 1;
    const {size,map}=l.cube;
    const u=clamp((1+x/depth)*size*.5-.5,0,size-1.000001);
    const v=clamp((1-y/depth)*size*.5-.5,0,size-1.000001);
    const i=u|0, j=v|0, fu=u-i, fv=v-j, k=(face*size+j)*size+i;
    // Compare, then interpolate. The slope term is artistic bias against
    // self-shadowing at oblique incidence, shared by all elevations.
    const test=depth-.00025-depth*(.58+1.9*(1-normal))/size;
    const lo=(map[k]>=test?1-fu:0)+(map[k+1]>=test?fu:0);
    const hi=(map[k+size]>=test?1-fu:0)+(map[k+size+1]>=test?fu:0);
    return lo+(hi-lo)*fv;
  }


  function shoulder(x) {
    return x<=186?x:186+69*(x-186)/(x-117);
  }

  function sampleLight(world,row,i) {
    const {c,lights,primitives,wallCount}=world;
    const {f,vz,x,side}=row, k=row.index[i], isPlane=row.key[i]===-1;
    const upper=vz>0, z=isPlane?(upper?c.ceiling:c.floor):c.eye+vz*row.depth[i];
    const scale=row.scale[i], ct=row.ct[i], sf=f*scale, sr=x[i]*scale;
    let red=.38, green=.46, blue=.49;
    for (let j=0; j<lights.length; j++) {
      const l=lights[j], height=z-l.z;
      const ch=ct*l.t-sf*l.f-sr*l.r;
      if (ch>=l.reach) continue;
      const rho=ch>1?Math.acosh(ch):0;
      const dist2=rho*rho+height*height;
      const norm2=dist2*l.inv;
      if (norm2>=1) continue;
      const logScale=rho>1e-6?rho/Math.sqrt((ch-1)*(ch+1)):1;
      let dot;
      if (isPlane) dot=upper?height:-height;
      else if (k<wallCount) {
        const g=primitives[k];
        dot=(l.t-g.nf*l.f-g.nr*l.r)*g.incidence*logScale;
      } else if (side[i]===2) dot=c.eye>z?-height:height;
      else {
        const g=primitives[k];
        dot=(g.ct*l.t-g.cf*l.f-g.cr*l.r-g.radiusCosh*ch)*logScale/g.sr;
        if (g.gap<0) dot=-dot;
      }
      if (dot<=0) continue;
      const distance=Math.sqrt(Math.max(1e-12,dist2));
      const cosine=Math.min(1,dot/distance);
      let beam=1;
      if (l.cone) {
        const a=l.cone;
        const cosAngle=((sf*a.f+sr*a.r-ct*a.t)*logScale+height*a.z)/distance;
        if (cosAngle<=a.outside) continue;
        const t=Math.min(1,(cosAngle-a.outside)*a.scale);
        beam=t*t*(3-2*t);
      }
      if (l.scatter>0) beam*=Math.exp(-.104*distance);
      const visible=l.cube?shadowVisibility(l,sf,sr,ct,z,logScale,cosine):1;
      // Artistic, range limited emitter. Position and cutoff use d_(H²×R).
      const falloff=2.06*(1-norm2)/(1+2*norm2)*(.28+.72*cosine)*(.15+.85*visible)*beam;
      red+=falloff*l.red; green+=falloff*l.green; blue+=falloff*l.blue;
    }
    row.red[i]=red;row.green[i]=green;row.blue[i]=blue;
  }
  // Reconstruct broad light gradients between sparse samples of a single
  // continuous surface. Fine shadow detail may be softened in this pass.
  // Small cylinder profiles retain per-pixel normals. Geometry, engraving,
  // texture LOD, flashlight and fog are sampled for every visible pixel.
  function lightRow(world,row,planeDepth,stride,y) {
    const {width,x,h,inv,index,depth,side,red,green,blue,key}=row;
    for (let i=0;i<width;i++) {
      const isPlane=planeDepth<=depth[i]+EPS;
      const lambda=isPlane?planeDepth:depth[i], hor=h[i];
      if (!(lambda>=0 && lambda*lambda*(1+x[i]*x[i]+y*y)<world.far*world.far)) {
        key[i]=-2;continue;
      }
      const d=inv[i], k=index[i];
      if (isPlane || k>=world.wallCount || hor>d*.99998) {
        const exp=Math.exp(lambda*hor);
        row.ct[i]=(exp+1/exp)*.5;
        row.scale[i]=hor>1e-13?(exp-1/exp)*.5/hor:lambda;
      } else {
        const scale=1/Math.sqrt((d-hor)*(d+hor));
        row.ct[i]=d*scale; row.scale[i]=scale;
      }
      key[i]=isPlane?-1:2*k+(k>=world.wallCount && side[i]===2?1:0);
    }
    let start=0;
    while (start<width) {
      const surface=key[start];
      let end=start;
      while (end+1<width && key[end+1]===surface) end++;
      if (surface!==-2) {
        const jump=surface>=2*world.wallCount && (surface&1)===0 ? 1 : stride;
        sampleLight(world,row,start);
        for (let a=start;a<end;) {
          const b=Math.min(end,a+jump);
          sampleLight(world,row,b);
          if (b>a+1) {
            const n=1/(b-a), dr=(red[b]-red[a])*n,dg=(green[b]-green[a])*n,db=(blue[b]-blue[a])*n;
            for (let j=a+1;j<b;j++) {
              red[j]=red[a]+dr*(j-a); green[j]=green[a]+dg*(j-a); blue[j]=blue[a]+db*(j-a);
            }
          }
          a=b;
        }
      }
      start=end+1;
    }
  }

  function shade(world,row,y,step,data,offset,materials,look) {
    const {c,primitives,wallCount,contacts}=world;
    const {f,vz,x,h,inv,index,side,width}=row;
    const upper=vz>0, plane=upper?c.ceiling:c.floor;
    const planeDepth=vz===0?Infinity:(plane-c.eye)/vz;
    const period=upper?look.roof:look.period;
    const planeSheet=upper?materials.roof:materials.ground;
    lightRow(world,row,planeDepth,look.stride,y);
    const gasR=17, gasG=32, gasB=34;
    for (let i=0; i<width; i++,offset+=4) {
      const r=x[i], hor=h[i], d=inv[i];
      const isPlane=row.key[i]===-1;
      if (row.key[i]===-2) {
        data[offset]=gasR; data[offset+1]=gasG; data[offset+2]=gasB; data[offset+3]=255;
        continue;
      }
      const depth=isPlane?planeDepth:row.depth[i];
      const ray=Math.sqrt(1+r*r+y*y), distance=ray*depth;
      const z=isPlane?plane:c.eye+vz*depth;
      const scale=row.scale[i],ct=row.ct[i];
      const sf=f*scale, sr=r*scale;
      let color, incidence, detail=1;
      const k=index[i];
      if (isPlane) {
        // Fermi chart tied to the world x axis. The perpendicular coordinate
        // is true distance; these seams are not an equal-area square tiling.
        const wx=c.px*ct+c.fx*sf+c.rx*sr;
        const wy=c.py*ct+c.fy*sf+c.ry*sr;
        const u=Math.asinh(wx/Math.sqrt(1+wy*wy))/period, v=Math.asinh(wy)/period;
        incidence=Math.abs(vz)/ray;
        const lod=Math.max(hor*scale,depth/(incidence+.012))*step*256/period;
        color=texel(planeSheet,Math.floor(u*256)&255,Math.floor(v*256)&255,lod);
        if (!upper && world.marks.length) {
          color=engraved(color,world.marks,wx,wy,lod*period/256,c,step,f,r,hor,vz,depth,scale,ct);
        } else if (!upper && Math.abs(v)<.037 && lod<16) {
          const cross=Math.abs(v);
          if (cross>.018 && cross<.028) color=0xb89c60;
          else if (cross<.018 && (Math.floor(u*64)&7)===0) color=0x9d916d;
        }
        if (k>=0 && k<wallCount) {
          const g=primitives[k];
          const gap=Math.abs(ct-sf*g.nf-sr*g.nr)*g.incidence;
          detail*=1-.43/(1+36*gap);
        }
        if (!upper) {
          for (let j=0; j<contacts.length; j++) {
            const g=contacts[j];
            const gap=g.ct*ct-g.cf*sf-g.cr*sr-g.radiusCosh;
            if (gap<g.halo) {
              const t=clamp(gap/g.halo,0,1);
              detail*=1-.66*(1-t)*(1-t);
            }
          }
        }
      } else if (k<wallCount) {
        const g=primitives[k];
        const along=hor>d*.99998?side[i]:Math.asinh(sf*g.tf+sr*g.tr)-g.u0;
        const u=clamp(along/g.length,0,1);
        const v=clamp((g.top-z)*g.scaleY,0,1);
        const horizontal=Math.min(1,g.incidence/Math.max(hor*scale,1e-12));
        incidence=horizontal*hor/ray;
        if (g.raw.part) {
          const lod=Math.max(hor*scale*188/(g.length*(horizontal+.01)),depth*135*g.scaleY)*step;
          color=partColor(g,g.sign>0?u:1-u,v,lod);
          detail=(.98-.14/(1+Math.min(v,1-v)*42))*(g.focus?1.44:g.raw.interactive?1.16:1);
        } else {
          const lod=Math.max(hor*scale*g.repeat*256/(g.length*(horizontal+.01)),
                             depth*512*g.scaleY)*step;
          const tx=Math.min(.99999999,u)*g.repeat;
          const paint=g.secondary && (Math.floor(tx)&1)?g.secondary:g.texture;
          color=texel(paint,Math.floor(tx*256)&255,Math.min(511,(v*512)|0),lod);
          if (g.ready && (color>>>24)>135) color=glow(0x70d8af,211);
          if (g.label) {
            const a=(u-.5)*g.labelX*g.sign+.5, b=(v-g.labelY)/g.labelH+.5;
            if (a>=0 && a<1 && b>=0 && b<1) color=signPixel(g,a,b);
          }
          const edge=Math.min(u,1-u)*g.length;
          detail=(.96-.24/(1+edge*38))*(1-.37/(1+Math.min(v,1-v)*24));
        }
      } else {
        const g=primitives[k];
        const a=side[i];
        if (a===2) {
          color=g.tint;
          if (g.type!==2) {
            const rr=clamp((g.ct*ct-g.cf*sf-g.cr*sr-1)/(g.radiusCosh-1),0,1);
            if (rr>.92) detail*=.64;
          }
          incidence=Math.abs(vz)/ray;
        } else {
          const u=(a+1)*.5, v=clamp((g.top-z)*g.scaleY,0,1);
          const normal=Math.sqrt(Math.max(0,1-a*a));
          incidence=hor/ray*normal;
          const lod=step*Math.max(hor*scale*128/g.sr,depth*g.scaleY*135);
          color=partColor(g,u,v,lod);
          detail=(.45+.55*normal)*(.98-.24/(1+Math.min(v,1-v)*46));
        }
        detail*=g.focus?1.45:g.raw.interactive?1.19:1;
      }

      const radial=r*r+y*y;
      let red=row.red[i],green=row.green[i],blue=row.blue[i];
      if (look.beam) {
        const cone=1+radial*9.4;
        const beam=(1.35+.83*incidence)/(cone*cone*(1+distance*distance*.36));
        red+=beam; green+=beam*.94; blue+=beam*.76;
      }
      const fog=1/(1+distance*.089+distance*distance*.036);
      const edge=clamp(3*(1-distance/world.far),0,1);
      const density=fog*edge*edge*(3-2*edge);
      const vignette=1-.36*radial/(radial+1.1);
      const diffuse=detail*(.72+.28*incidence);
      let emission=(color>>>24)/176;
      if (emission && !isPlane && primitives[k].raw.owner && primitives[k].focus) emission*=look.pulse/195;
      const gain=look.brightness*vignette*density;
      const cr=(color>>16)&255, cg=(color>>8)&255, cb=color&255;
      data[offset]=shoulder(cr*(red*diffuse+emission)*gain+gasR*(1-density));
      data[offset+1]=shoulder(cg*(green*diffuse+emission)*gain+gasG*(1-density));
      data[offset+2]=shoulder(cb*(blue*diffuse+emission)*gain+gasB*(1-density));
      data[offset+3]=255;
    }
  }

  function draw(frame,mat,row,buffer) {
    const model=mat.model(frame.scene);
    const world=prepare(frame,mat,model), settings=frame.settings || {};
    mat.shadows.apply(frame,world,model);
    const {width,height,data}=buffer;
    const step=world.c.tan*2/height;
    const bands=candidateRows(world,height,step);
    const pulse=settings.reducedMotion?195:Math.round(195+17*Math.sin(2*finite(frame.time)));
    const size=clamp((world.c.ceiling-world.c.floor)*.62,.36,1.25);
    const repeat=finite(frame.scene.quotient?.period);
    const period=n=>repeat>0?repeat/Math.max(1,Math.round(repeat/n)):n;
    const look={brightness:clamp(finite(settings.brightness,1),.25,2.5)*(settings.highContrast?1.24:1),
      period:period(size),roof:period(size*1.76),pulse,beam:!!frame.flashlight,
      stride:settings.quality==='high'?2:settings.quality==='low'?6:4};
    for (let i=0; i<width; i++) row.x[i]=(i+.5-width*.5)*step;
    for (let j=0; j<height; j++) {
      const y=(height*.5-j-.5)*step;
      visibility(world,row,y,step,bands[j]);
      shade(world,row,y,step,data,j*width*4,mat,look);
    }
  }

  // Pixel count rather than a fixed width ceiling preserves portrait fields
  // of view. Buffers are reused and row workspace scales only with width.
  function pixelSize(css,quality,factor) {
    const budget=quality==='low'?384*216:quality==='high'?768*432:560*315;
    const gain=Math.min(css.dpr,Math.sqrt(budget/(css.w*css.h))*factor,
                        2048/css.w,2048/css.h);
    return {w:Math.max(1,Math.round(css.w*gain)),h:Math.max(1,Math.round(css.h*gain))};
  }

  function createSoftware(canvas,doc,options) {
    const ctx=canvas.getContext('2d',{alpha:false});
    if (!ctx) throw new Error('View: Canvas 2D not available');
    const mat=materials(doc,options);
    let buffer=null, row=null, adjustment=1, quality=null, ema=0, frames=0;
    function reset() {adjustment=1; ema=0; frames=0;}
    return {
      resize:reset,
      render(frame,css) {
        const q=frame.settings?.quality ?? 'medium';
        if (quality!==q) {reset(); quality=q;}
        const size=pixelSize(css,q,adjustment);
        if (!buffer || buffer.width!==size.w || buffer.height!==size.h) {
          canvas.width=size.w; canvas.height=size.h;
          buffer=ctx.createImageData(size.w,size.h);
          row=makeRow(size.w);
        }
        const start=clock();
        draw(frame,mat,row,buffer);
        ctx.putImageData(buffer,0,0);
        if (options.adaptive===false) return;
        const ms=clock()-start;
        // Ignore atlas creation and JIT warm-up. Hysteresis prevents hunting.
        if (++frames>3) ema=ema ? .91*ema+.09*Math.min(ms,100) : ms;
        if (frames>=36) {
          const budget=q==='high'?31:q==='low'?15:21;
          const minimum=q==='high' ? .61 : .68;
          if (ema>budget*1.18) adjustment=Math.max(minimum,adjustment*.88);
          else if (ema<budget*.61) adjustment=Math.min(1,adjustment/.88);
          frames=0;
        }
      },
      destroy() {buffer=null; row=null; mat.clear();}
    };
  }

  // ---- FP.renderer 1.x scene conversion -----------------------------------
  // Main wall sheets retain the original geodesics. Equipment is assembled
  // inside interaction cylinders. Thin architectural relief is visual only.
  function planePoint(mark,s,v) {
    const a=mark.a, t=mark.t, n=mark.n;
    let A,B,C;
    if (mark.circle) {
      A=Math.cosh(v); B=Math.sinh(v)*Math.cos(s); C=Math.sinh(v)*Math.sin(s);
    } else {
      A=Math.cosh(s)*Math.cosh(v); B=Math.sinh(s)*Math.cosh(v); C=Math.sinh(v);
    }
    const den=1+a.t*A+t.t*B+n.t*C;
    return [(a.x*A+t.x*B+n.x*C)/den,(a.y*A+t.y*B+n.y*C)/den];
  }
  function basis(p,angle=0) {
    const a=lift(p);
    return {a,t:tangent(a,p,angle),n:tangent(a,p,angle+PI*.5)};
  }
  function patchAt(mark,s0,s1,v0,v1) {
    return [planePoint(mark,s0,v0),planePoint(mark,s1,v0),
            planePoint(mark,s1,v1),planePoint(mark,s0,v1)];
  }
  const markerTypes=Object.freeze({
    scale:'fpScale',wire:'fpWire',chain:'fpChain',inlay:'fpInlay',seam:'fpSeam'
  });
  function addMarks(planes,scene,floor,unit) {
    const offset=Math.min(.00018,.00025*unit);
    let serial=0;
    for (const record of orderedMarks(scene)) {
      const m=markDefinition(record);
      if (!m) continue;
      const id='@ground/'+serial++;
      const paint=markerTypes[m.style]||'fpInlay';
      const add=(s0,s1,v0,v1,material,layer)=>{
        if (!(s1-s0>1e-8 && v1-v0>1e-8)) return;
        const priority=scene.quotient && m.style==='scale'?Math.min(3,1+layer):layer;
        planes.push({id,z:floor+offset*priority,vertices:patchAt(m,s0,s1,v0,v1),
          material,solid:false,castShadow:false});
      };
      if (m.circle) {
        // Geodesic chord midradius = atanh(tanh(r) cos(π/n)).
        // Bound the radial sagitta at the OUTER edge to 0.0012.
        const r=m.r+m.half;
        const parts=Math.max(20,Math.ceil(PI/Math.acos(Math.tanh(r-.0012)/Math.tanh(r))));
        if (parts>4096) throw new RangeError('刻线过大，采用解析软件视图');
        for (let i=0; i<parts; i++) {
          const s0=i*2*PI/parts, s1=(i+1)*2*PI/parts;
          add(s0,s1,Math.max(.00001,m.r-m.half),r,paint,1);
          if (m.style==='chain' && m.r>.004) add(s0,s1,m.r-.0036,m.r+.0036,'black',2);
        }
      } else {
        // Offsets from the centre geodesic are hypercycles. Short chords
        // prevent a constant-width strip from thinning towards its middle.
        const parts=Math.ceil(m.length/.32);
        for (let i=0; i<parts; i++)
          add(i*m.length/parts,(i+1)*m.length/parts,-m.half,m.half,paint,1);
      }
      const pitch=m.style==='scale' ? .05 : m.style==='chain' ? m.link : 0;
      if (!(pitch>0)) continue;
      const count=Math.floor(m.length/pitch+1e-9);
      if (count>2048) throw new RangeError('刻度过密，采用解析软件视图');
      for (let j=0; j<=count; j++) {
        const u=j*pitch;
        if (m.circle && Math.abs(u-m.length)<1e-8) continue;
        const h=m.style==='chain' ? .008 : j%2 ? .012 : .024;
        const w=m.style==='chain' ? .005 : .0018;
        if (m.circle) {
          add((u-w)/m.sr,(u+w)/m.sr,Math.max(.00001,m.r-h),m.r+h,'fpScale',3);
        } else add(Math.max(0,u-w),Math.min(m.length,u+w),-h,h,'fpScale',2);
      }
    }
  }

  function nativeWalls(scene,source,floor,ceiling) {
    for (const w of scene.walls||[]) {
      if (!w || w.open || w.solid===false || !inside(w.a) || !inside(w.b) ||
          (w.a.x===w.b.x && w.a.y===w.b.y)) continue;
      const bottom=finite(w.bottom,floor), top=finite(w.top,ceiling), h=top-bottom;
      if (!(h>0)) continue;
      const emit=(lo,hi,material,a=w.a,b=w.b)=>{
        source.walls.push({id:w.id,a,b,bottom:bottom+h*lo,top:bottom+h*hi,material});
      };
      function inset(lo,hi,material,side,ratio) {
        const line=markDefinition({type:'geodesic',a:w.a,b:w.b});
        if (!line) return;
        const len=line.length, margin=(1-ratio)*len*.5;
        const a=planePoint(line,margin,0), b=planePoint(line,len-margin,0);
        emit(lo,hi,side,w.a,a); emit(lo,hi,material,a,b); emit(lo,hi,side,b,w.b);
      }
      if (w.material==='door') {
        emit(0,.044,'black'); emit(.044,.88,'fpDoor');
        inset(.88,.919,portalReady(scene,w)?'ready':'signal','steel',.19);
        emit(.919,1,'fpRib');
      } else if (w.material==='metal') {
        emit(0,.073,'black'); emit(.073,.31,'fpRib');
        emit(.31,.785,scene.id==='r4'?'archive':'fpSteel');
        emit(.785,.925,'fpGrille'); emit(.925,1,'steel');
      } else if (w.material==='glass') {
        emit(0,.32,'green'); emit(.32,.34,'brass'); emit(.34,.92,'fpGlass');
        emit(.92,1,'steel');
      } else if (w.material==='tile') {
        emit(0,.055,'black'); emit(.055,.305,'fpTiles'); emit(.305,.327,'brass');
        emit(.327,.91,'fpPaleTiles'); emit(.91,1,'fpRib');
      } else {
        emit(0,.065,'black'); emit(.065,.302,'green'); emit(.302,.321,'brass');
        if (w.material==='panel') {
          emit(.321,.392,'fpPlaster');
          inset(.392,.823,scene.id==='r4'?'archive':'chalkboard','fpPlaster',.78);
          emit(.823,.922,'fpPlaster');
        } else if (scene.id==='r0') {
          emit(.321,.369,'fpPlaster'); emit(.369,.375,'fpWater');
          emit(.375,.403,'fpPlaster'); emit(.403,.407,'fpWater');
          emit(.407,.922,'fpPlaster');
        } else emit(.321,.922,'fpPlaster');
        emit(.922,1,'fpGrille');
      }
    }
  }
  function fixtureFrame(scene,item) {
    const p=item.p, period=scene.quotient?.period;
    const longitude=period?Math.atanh(2*p.x/(1+p.x*p.x+p.y*p.y)):0;
    const sheet=period?finite(item.sheet,Math.round(longitude/period)):0;
    const shift=sheet?Math.tanh(sheet*period*.5):0;
    // Inverse shift derivative at p determines the angle of a copied
    // fixture, including the nonzero rotation away from the x axis.
    const phase=-2*Math.atan2(shift*p.y,1-shift*p.x);
    const anchor=period || !inside(scene.spawn?.p)?{x:shift,y:0}:scene.spawn.p;
    const dx=anchor.x-p.x, dy=anchor.y-p.y;
    const re=1-p.x*anchor.x-p.y*anchor.y, im=p.y*anchor.x-p.x*anchor.y;
    const toward=Math.hypot(dx,dy)>EPS?Math.atan2(dy*re-dx*im,dx*re+dy*im):phase-PI*.5;
    return {phase,yaw:Number.isFinite(item.yaw)?item.yaw+phase:toward+PI};
  }
  function carriedYaw(origin,target,yaw) {
    return yaw+2*Math.atan2(origin.y*target.x-origin.x*target.y,
      1-origin.x*target.x-origin.y*target.y);
  }
  function segmentAngle(a,b) {
    const dx=b.x-a.x, dy=b.y-a.y;
    const re=1-a.x*b.x-a.y*b.y, im=a.y*b.x-a.x*b.y;
    return Math.atan2(dy*re-dx*im,dx*re+dy*im);
  }
  // Shared visual model. The authored cylinder stays the conservative body
  // and activation envelope. Fine apparatus has real holes, rims and separate
  // supports in both backends; the rangefinder hits this finer model.
  const pointPair=v=>({x:v[0],y:v[1]});
  function addBox(parts,base,vertices,bottom,top,material,front=material,display='') {
    if (!(top>bottom)) return;
    for (let i=0;i<4;i++) {
      parts.walls.push({...base,a:vertices[i],b:vertices[(i+1)%4],bottom,top,
        material:i===0?front:material,display:i===0?display:''});
    }
    parts.planes.push({...base,vertices,z:bottom,material,up:false,opposite:top});
    parts.planes.push({...base,vertices,z:top,material,up:true,opposite:bottom});
  }
  function equipment(parts,scene,e) {
    const floor=finite(scene.floor), lo=finite(e.bottom,floor);
    const h=finite(e.top,finite(scene.ceiling,floor+1.55))-lo;
    if (!(h>0)) return;
    const radius=e.radius;
    const base={id:e.id,owner:e,part:true,interactive:!!e.interactive};
    const {yaw,phase}=fixtureFrame(scene,e);
    const horizontal=Number.isFinite(e.axis)?e.axis+phase:yaw-PI/2;
    const site=basis(e.p,horizontal);
    const z=y=>lo+y*h;
    // All primitive corners are inside the same geodesically convex disk.
    function point(x,y) {
      const d=Math.acosh(Math.cosh(x*radius)*Math.cosh(y*radius));
      const k=d>radius*.988?radius*.988/d:1;
      return pointPair(planePoint(site,x*radius*k,y*radius*k));
    }
    function drum(x,y,r,b,t,material,display='') {
      const p=point(x,y);
      const limit=radius-Math.acosh(Math.cosh(x*radius)*Math.cosh(y*radius));
      const size=Math.min(r*radius,limit);
      if (size<=.00001) return;
      parts.cylinders.push({...base,p,radius:size,bottom:z(b),top:z(t),
        yaw:carriedYaw(e.p,p,yaw),material,display,contact:b===0});
    }
    function box(x,y,s,d,b,t,material,front=material,display='') {
      addBox(parts,base,[point(x-s,y-d),point(x+s,y-d),point(x+s,y+d),point(x-s,y+d)],
        z(b),z(t),material,front,display);
    }
    function face(x,y,s,b,t,material,display='') {
      parts.walls.push({...base,a:point(x-s,y),b:point(x+s,y),bottom:z(b),top:z(t),material,display});
    }
    // A vertical geodesic sheet has the Euclidean induced metric du²+dz².
    // Both renderers use an analytic radial mask on this actual sheet.
    function ring(x,y,center,outer,inner,material) {
      const r=Math.min(outer*radius,z(center)-lo,lo+h-z(center));
      if (!(r>inner*radius+1e-6)) return;
      parts.walls.push({...base,a:point(x-outer,y),b:point(x+outer,y),
        bottom:z(center)-r,top:z(center)+r,material,annulus:{inner:inner*radius,outer:r}});
    }
    const signal=e.color && /^#[\da-f]{6}$/i.test(e.color)?
      {base:'opal',color:e.color,emission:e.active?2.25:1.18}:e.active?'ready':'fpStandby';
    const design=deviceStyle(e,scene);
    const id=e.baseId??e.id;
    const detents=Number.isInteger(e.detents) && e.detents>=2 && e.detents<=20 &&
      Number.isInteger(e.adjustment) && e.adjustment>=0 && e.adjustment<e.detents?e.detents:0;
    // Counted indices only. Unavailable settings are not invented.
    function slide(y,b,t) {
      if (!detents) return;
      face(0,y,.627,b,t,'black');
      const u=i=>.99*(i/(detents-1)-.5);
      for (let i=0;i<detents;i++) {
        face(u(i),y-.018,Math.min(.03,.23/detents),b+(t-b)*.12,b+(i%2 ? .59 : .82)*(t-b),'fpScale');
      }
      box(u(e.adjustment),y-.057,.045,.029,b,t,'fpRed',signal);
    }
    function gauge(y,center,outer) {
      ring(0,y,center,outer,.82*outer,'brass');
      ring(0,y,center,.823*outer,0,'fpCeramic');
      ring(0,y-.027,center,.144*outer,0,'black');
      for (let i=0;i<detents;i++) {
        const a=PI*(1.195-1.39*i/(detents-1));
        const x=.625*outer*Math.cos(a), z=center+.625*outer*radius*Math.sin(a)/h;
        const selected=i===e.adjustment;
        ring(x,y-.036,z,(selected ? .143 : .071)*outer,0,selected?'fpRed':'fpIron');
      }
    }
    const plaque=(y,b=.285,t=.403)=>face(0,y,.47,b,t,'black','code');
    function pedestal(top=.45) {
      drum(0,0,.72,.07,.145,'fpSteel');
      drum(0,0,.41,.145,top,'fpRib');
      drum(0,0,.49,top-.056,top-.035,'brass');
      drum(0,0,.63,top-.035,top,'black');
    }
    drum(0,0,1,0,.046,'black');
    drum(0,0,.94,.046,.07,'brass');
    if (design==='aperture') {
      // The side inspection window passes right through the cast-iron
      // yoke. The nine-notch indicator is a dial, not the optical offset.
      box(0,0,.78,.50,.07,.202,'fpIron');
      box(0,0,.63,.41,.202,.542,'fpRib','fpSteel');
      plaque(-.422,.235,.385);
      box(0,0,.8,.5,.50,.565,'brass');
      for (const s of [-1,1]) {
        box(.628*s,0,.126,.35,.565,.938,'fpIron','green');
        drum(.63*s,-.43,.077,.60,.907,'brass');
        box(.62*s,-.483,.112,.071,.647,.71,'fpSteel','brass');
        box(.62*s,-.483,.112,.071,.847,.91,'fpSteel','brass');
      }
      box(0,0,.777,.372,.91,.969,'fpIron','brass');
      drum(0,0,.20,.969,1,'fpSteel');
      box(0,0,.54,.32,.565,.632,'fpSteel');
      box(0,0,.714,.41,.414,.501,'black');
      for(let i=-4;i<=4;i++) face(i*.144,-.422,.019,.43,i%2===0 ? .488 : .465,'fpScale');
      const index=clamp(Math.round(finite(e.adjustment)), -4,4);
      box(index*.144,-.462,.052,.04,.412,.501,'fpRed',signal);
      box(0,-.352,.42,.054,.58,.611,'brass',signal);
      return;
    }
    if (design==='lamp') {
      pedestal(.434);
      for (const s of [-1,1]) {
        drum(.75*s,0,.097,.247,.768,'brass');
        box(.656*s,0,.183,.144,.36,.41,'fpIron');
        box(.63*s,0,.156,.11,.704,.761,'fpSteel');
      }
      drum(0,0,.571,.434,.507,'green');
      drum(0,0,.53,.507,.822,'fpLamp');
      for (let j=0;j<6;j++)
        drum(.558*Math.cos(j*PI/3),.558*Math.sin(j*PI/3),.037,.5,.828,'fpIron');
      drum(0,0,.65,.817,.862,'brass');
      drum(0,0,.956,.862,.897,'fpIron');
      drum(0,0,.768,.897,.931,'green');
      drum(0,0,.51,.931,.961,'green');
      drum(0,0,.195,.961,1,'brass');
      return;
    }
    if (design==='target') {
      for (const s of [-1,1]) {
        drum(.56*s,.09,.105,.07,.89,'fpIron');
        drum(.56*s,.09,.147,.157,.204,'brass');
      }
      box(0,0,.73,.17,.269,.32,'fpSteel');
      box(0,-.12,.797,.17,.437,.96,'fpIron','brass');
      face(0,-.302,.717,.476,.928,'fpPaper');
      ring(0,-.321,.701,.666,.49,'fpRed');
      ring(0,-.342,.701,.376,.303,'fpRed');
      ring(0,-.348,.701,.211,0,signal);
      face(0,-.364,.015,.484,.921,'black');
      face(0,-.365,.677,.696,.706,'black');
      box(0,-.10,.305,.135,.96,1,'fpSteel',signal);
      return;
    }
    if (id==='knot' || id==='counter' || id==='rack') {
      pedestal(.42);
      box(0,0,.79,.49,.42,.57,'fpSteel','fpRib');
      for (const s of [-1,1]) {
        drum(.43*s,0,.36,.57,.63,'brass');
        drum(.43*s,0,.233,.63,.789,'fpIron');
        drum(.43*s,0,.32,.789,.827,'brass');
        drum(.43*s,0,.124,.827,.9,'fpSteel');
      }
      box(0,0,.606,.121,.9,.94,'fpIron');
      drum(0,0,.147,.94,1,signal);
      plaque(-.507,.444,.541);
      return;
    }
    if (id==='slab') {
      // Four cut lines. The surviving tablet has an uninscribed lower band.
      box(0,.11,.806,.352,.07,.176,'fpIron','brass');
      box(0,.04,.76,.194,.176,.946,'fpDamp','fpCeramic');
      box(0,.04,.81,.253,.946,1,'fpDamp','brass');
      for (let j=0;j<4;j++) {
        const t=.8-j*.117;
        face(-.564,-.17,.04,t-.034,t+.012,'fpRed');
        face(-.051-.029*j,-.171,.418-.029*j,t-.007,t+.009,'fpInk');
        face(.47,-.17,.11,t-.008,t+.009,'fpInk');
      }
      face(0,-.17,.616,.3,.31,'brass');
      face(0,-.172,.13,.2,.275,signal);
      return;
    }
    if (design==='document' || design==='shelf') {
      box(0,.21,.623,.226,.07,.176,'fpWood');
      for (const s of [-1,1]) box(.55*s,.19,.083,.089,.176,.838,'fpWood');
      box(0,.06,.858,.145,.247,.918,'fpWood',design==='shelf'?'archive':'fpWood');
      if (design==='document') {
        face(0,-.10,.779,.283,.884,'fpPaper','paper');
        for (let j=0;j<8;j++) {
          const y=.772-j*.042;
          face(-.09-j%3*.055,-.108,.54-(j%3)*.06,y,y+.008,'fpInk');
        }
        face(.44,-.122,.16,.332,.446,'fpRed');
        face(.44,-.132,.12,.354,.424,'fpPaper');
      } else {
        // Repeated pull strips on the archive cabinet. Only a pressed
        // record bears the individual wax seal.
        for (let i=0;i<3;i++) {
          const v=.36+.172*i;
          face(0,-.101,.71,v-.042,v+.06,'fpWood');
          face(0,-.117,.32,v+.015,v+.049,'fpPaper');
          box(0,-.144,.34,.076,v-.022,v+.009,'fpIron','brass');
        }
        face(.541,-.12,.118,.445,.598,'fpPaper');
        if (e.active) ring(.534,-.14,.492,.093,0,'fpRed');
      }
      box(0,-.113,.327,.067,.842,.957,'fpSteel','brass');
      box(0,-.065,.122,.101,.957,1,'black',signal);
      box(0,-.028,.851,.281,.204,.259,'fpWood','brass');
      return;
    }
    if (id==='film') {
      pedestal(.38);
      box(0,0,.794,.212,.38,.956,'fpIron','fpGlass');
      for (const side of [-1,1]) {
        box(.669*side,-.224,.084,.046,.403,.93,'brass');
        for (let j=0;j<6;j++) {
          const v=.443+.079*j;
          face(.67*side,-.302,.046,v,v+.03,'black');
        }
      }
      face(0,-.243,.507,.474,.859,'plan');
      box(0,0,.541,.155,.956,1,'fpSteel',signal);
      return;
    }
    if (id==='beacon' && design==='item') {
      pedestal(.478);
      box(0,0,.63,.286,.389,.51,'green','fpSteel');
      slide(-.296,.401,.498);
      drum(0,0,.164,.51,.951,'fpIron');
      ring(0,-.184,.704,.826,.672,'brass');
      ring(0,-.184,.704,.673,0,'fpGlass');
      ring(0,-.206,.704,.343,.323,'fpCeramic');
      drum(0,0,.227,.951,1,signal);
      return;
    }
    if (id==='cup') {
      pedestal(.429);
      drum(0,0,.714,.429,.489,'fpIron');
      drum(0,0,.634,.489,.926,'fpCeramic');
      drum(0,0,.653,.818,.855,'fpCopper');
      drum(0,0,.708,.926,1,'brass');
      for (const v of [.594,.789]) box(.737,0,.161,.112,v,v+.045,'fpSteel');
      drum(.883,0,.079,.594,.827,'fpSteel');
      for (let i=0;i<4;i++) face(-.237,-.651,i%2 ? .118 : .21,.559+i*.062,.57+i*.062,'fpInk');
      slide(-.65,.38,.487);
      return;
    }
    if (design==='fuse'||design==='item') {
      pedestal(.437);
      box(0,0,.723,.396,.437,.492,'fpSteel','brass');
      for (const s of [-1,1]) drum(.617*s,.15,.089,.47,.826,'fpIron');
      drum(0,0,.46,.492,.558,'brass');
      drum(0,0,.337,.558,.907,'fpCeramic');
      drum(0,0,.353,.706,.753,'fpRed');
      drum(0,0,.448,.907,.95,'brass');
      drum(0,0,.235,.95,1,signal);
      return;
    }
    if (design==='chain') {
      pedestal(.33);
      for (const s of [-1,1]) {
        box(.658*s,0,.1,.213,.325,.921,'green','fpSteel');
        drum(.66*s,-.22,.078,.39,.867,'brass');
      }
      box(0,0,.644,.302,.451,.53,'fpSteel','brass');
      drum(0,0,.224,.33,.451,'fpIron');
      face(0,-.316,.218,.464,.516,signal);
      box(0,0,.7,.25,.53,.795,'fpIron','fpRib','dial');
      ring(0,-.295,.664,.578,.421,'brass');
      ring(0,-.295,.664,.147,0,'brass');
      face(0,-.309,.471,.655,.672,'fpSteel');
      face(0,-.312,.044,.568,.756,'fpSteel');
      box(0,0,.78,.29,.873,.942,'fpSteel',signal);
      drum(0,0,.286,.942,1,'brass');
      return;
    }
    if (design==='stamp') {
      box(0,0,.792,.534,.07,.215,'fpIron');
      box(0,.381,.415,.168,.215,.875,'green');
      box(0,0,.74,.623,.215,.265,'fpPaper');
      box(0,0,.629,.56,.838,.942,'fpIron',signal);
      drum(0,-.124,.152,.493,.838,'brass');
      box(0,-.138,.45,.35,.401,.493,'fpRed');
      drum(0,0,.24,.942,1,'fpSteel');
      return;
    }
    if (/^lever[0-2]$/.test(id)) {
      pedestal(.375);
      box(0,.025,.759,.394,.375,.906,'fpIron','green');
      box(0,.025,.794,.441,.906,.948,'fpSteel','brass');
      gauge(-.415,.71,.644);
      plaque(-.402,.41,.503);
      const shift=detents ? .537*(2*e.adjustment/(detents-1)-1) : 0;
      drum(shift,.056,.094,.948,.971,'fpSteel');
      box(shift,.056,.226,.126,.971,1,'fpRed',signal);
      for (const side of [-1,1]) drum(.718*side,-.409,.06,.41,.882,'brass');
      return;
    }
    if (id==='ruler' || id==='comb') {
      pedestal(.354);
      box(0,0,.826,.392,.354,.789,'fpSteel','green');
      box(0,0,.852,.408,.764,.826,'black','brass');
      slide(-.408,.595,.743);
      plaque(-.415,.422,.532);
      if (id==='comb') {
        const count=detents||2;
        for (let i=0;i<count;i++) {
          const x=.99*(i/(count-1)-.5);
          box(x,0,.18/count,.118,.826,.977,'fpSteel',detents && i===e.adjustment?signal:'brass');
        }
        box(0,0,.696,.119,.977,1,'fpSteel');
      } else {
        for (const side of [-1,1]) {
          box(.683*side,0,.101,.177,.826,1,'fpIron','brass');
        }
        box(0,0,.677,.069,.907,.957,'brass');
        if (detents) {
          const x=.99*(e.adjustment/(detents-1)-.5);
          box(x,0,.077,.129,.842,.99,'fpRed',signal);
        }
      }
      return;
    }
    if (design==='flywheel') {
      // Bearing straps, two open rims and a line of direction rivets. Looking
      // at the enamel plate from the front, +1 (clockwise in the workshop)
      // puts the arrowhead at the right of the upper tangent. This is the
      // commanded drive on the spanning tree, not a claimed physical spin
      // on a jammed belt loop. The C instrument reports both arriving signs.
      const d=e.drive;
      const iron=id==='C'?'fpCopper':/^B/.test(id)?'fpSteel':'fpIron';
      const mark=id==='C'?'fpLamp':/^S/.test(id)?'fpGlass':/^A/.test(id)?'fpCopper':'fpPaleTiles';
      drum(0,0,.72,.07,.126,iron);
      drum(0,0,.43,.126,.359,'fpRib');
      drum(0,0,.76,.359,.413,'brass');
      drum(0,0,.75,.413,.452,iron);
      for(const side of [-1,1]){
        drum(side*.574,.205,.127,.44,.758,iron);
        drum(side*.574,.205,.151,.677,.755,'brass');
      }
      const y=-.086,c=.714;
      face(0,.223,.72,.684,.737,iron);
      ring(0,y,c,.965,.80,'brass');
      ring(0,y-.018,c,.81,.70,iron);
      ring(0,y-.028,c,.52,.426,mark);
      face(0,y-.038,.899,.698,.729,'fpSteel');
      face(0,y-.039,.077,.521,.907,'fpSteel');
      ring(0,y-.062,c,.264,.14,'brass');
      ring(0,y-.067,c,.153,0,signal);
      // Epoxy index bar and three stepped strips form the direction arrow.
      const hUnit=radius/h;
      // The rear plate keeps the same physical tangent. Viewed from the
      // other side of a wheel, its apparent rotation must be reversed.
      for(const side of [-1,1]){
        face(-d*.089,y+side*.081,.241,c+.838*hUnit,c+.909*hUnit,'fpRed');
        for(let j=0;j<3;j++) {
          face(d*(.206+j*.072),y+side*.085,.041,c+(.712+j*.052)*hUnit,c+(.998-j*.052)*hUnit,'fpRed');
        }
      }
      box(0,-.121,.637,.366,.232,.347,iron,'black','code');
      drum(0,.248,.175,.69,.951,iron);
      drum(0,.248,.214,.951,.977,'brass');
      drum(0,.248,.166,.977,1,signal);
      return;
    }
    if (design==='gyro') {
      pedestal(.431);
      box(0,0,.744,.431,.431,.551,'fpIron','brass');
      for (const side of [-1,1]) {
        drum(.768*side,0,.083,.55,.813,'fpSteel');
        drum(.764*side,0,.143,.687,.791,'brass');
      }
      ring(0,-.039,.74,.807,.63,'brass');
      ring(0,-.042,.74,.54,.457,'fpSteel');
      ring(0,-.053,.74,.153,0,signal);
      face(0,-.064,.067,.608,.874,'fpCopper');
      face(0,-.069,.72,.731,.749,'fpSteel');
      box(0,0,.175,.133,.882,1,'fpIron','brass');
      return;
    }
    if (design==='beacon'||design==='square') {
      pedestal(.534);
      drum(0,0,.585,.534,.597,'brass');
      drum(0,0,.465,.597,.827,'fpGlass');
      drum(0,0,.509,.699,.766,signal);
      drum(0,0,.72,.827,.886,'fpSteel');
      drum(0,0,.66,.886,.94,'brass');
      drum(0,0,.553,.94,.954,'black');
      if (design==='square') {
        // Centre lines are the two perpendicular axes of the local chart.
        box(0,.31,.094,.407,.954,.998,'brass');
        box(.31,0,.407,.094,.954,.998,'brass');
        drum(0,0,.117,.998,1,'fpSteel');
        if (detents) {
          box(0,0,.685,.378,.221,.412,'fpIron','green');
          slide(-.396,.251,.388);
        }
      } else {
        box(0,0,.677,.031,.954,.977,'fpScale');
        box(0,0,.031,.677,.954,.977,'fpScale');
        drum(0,0,.131,.977,1,signal);
      }
      box(0,-.42,.39,.12,.56,.711,'fpIron','fpSteel','code');
      return;
    }
    const lift=design==='exit'||design==='door';
    const dial=lift?(design==='exit'?'lightbox':'warning'):design==='switch'?'gauge':'relay';
    if (lift) {
      box(0,0,.655,.49,.07,.377,'fpSteel','fpRib');
      box(0,0,.705,.529,.377,.945,'green',dial,'dial');
      for (const s of [-1,1]) drum(.767*s,-.418,.069,.355,.907,'brass');
      box(0,0,.736,.513,.945,1,'black',signal);
    } else {
      pedestal(.36);
      box(0,0,.754,.479,.36,.526,'green','fpGrille');
      box(0,0,.809,.461,.526,.928,'fpIron',dial,'dial');
      for (const s of [-1,1]) {
        box(.725*s,-.502,.054,.046,.526,.928,'brass');
        drum(.658*s,-.533,.059,.569,.644,signal);
      }
      box(0,0,.812,.51,.928,.975,'fpSteel','brass');
      drum(0,.126,.306,.975,1,signal);
      box(0,-.516,.563,.141,.421,.535,'fpSteel','black','code');
      if (design==='switch')
        box(.22*(e.active?1:-1),-.6,.202,.134,e.active ? .81 : .61,e.active ? .882 : .682,'brass',signal);
      else face(0,-.498,.605,.822,.869,signal);
    }
  }

  // A maintenance number is attached to an authored name wall. It uses
  // two enamel stencil digits and stays legible without a dynamic GPU atlas.
  const numeralMasks=[63,6,91,79,102,109,125,7,127,111];
  function workshopSigns(parts,scene,wall,m,base,h,floor) {
    const chapter=/^r([0-7])$/.exec(scene.id);
    if (!chapter) return;
    const L=m.length, key=String(wall.baseId??wall.id);
    const shift=finite(wall.sheet)*finite(scene.quotient?.period);
    const side=Math.sinh(shift)*m.n.x-Math.cosh(shift)*m.n.t>0?1:-1;
    const at=(u,d)=>pointPair(planePoint(m,u,side*d*h));
    function strip(u,v,w,height,depth,material,annulus) {
      parts.walls.push({...base,a:at(u+side*w*.5,depth),b:at(u-side*w*.5,depth),
        bottom:floor+v*h-height*.5,top:floor+v*h+height*.5,material,annulus});
    }
    if (wall.material==='door') {
      if (wall.portal==='hatch' && !portalReady(scene,wall) && L>.14*h) {
        const w=Math.min(.046*h,.151*L),u=.787*L;
        strip(u,.427,w,.127*h,.003,'fpPaper');
        strip(u,.456,w*.71,.004*h,.0045,'fpInk');
        strip(u,.445,w*.51,.003*h,.0045,'fpInk');
        strip(u,.399,w*.816,w*.816,.0058,'fpRed',{outer:w*.404,inner:0});
        strip(u,.399,w*.317,.0032*h,.0075,'fpPaper');
      }
      return;
    }
    if ((wall.label || scene.id==='r7' && key==='wall-0') && L>.29*h) {
      const panel=wall.material==='panel';
      const center=panel ? .062*L : Math.min(.247*L,.186*h);
      const width=Math.min(.146*h,(panel ? .087 : .326)*L);
      const y=.663;
      strip(center,y,width,width*.828,.002,'fpIron');
      strip(center,y,width*.908,width*.726,.0037,'fpCeramic');
      strip(center,y-.384*width/h,width*.656,width*.038,.0041,'fpRed');
      const strokes=[
        [0,.268,.296,.058],[.147,.139,.059,.238],[.147,-.139,.059,.238],
        [0,-.268,.296,.058],[-.147,-.139,.059,.238],[-.147,.139,.059,.238],[0,0,.296,.056]
      ];
      for (const [digit,start] of [[0,-.201],[Number(chapter[1])+1,.201]]) {
        for (const [j,[x,z,w,t]] of strokes.entries()) {
          if (numeralMasks[digit]&(1<<j)) {
            strip(center-side*(x+start)*width,y+z*width/h,w*width,t*width,.0052,'black');
          }
        }
      }
    }
    // Mineral runs descend from one former water level. Irregular clusters
    // use the canonical wall key so adjacent lifts never change the pattern.
    if (L<.3*h || wall.material!=='concrete' || !['r0','r3','r5'].includes(scene.id)) return;
    let seed=0;
    for (const c of key) seed=(Math.imul(33,seed)+c.charCodeAt(0))>>>0;
    const sample=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    for(let j=0;j<2;j++) {
      const origin=L*(.166+j*.497+.087*sample());
      const y=scene.id==='r0'?(j ? .405 : .373) : .318;
      const w=Math.min(L*.19,h*(.13+.163*sample()));
      strip(origin,y,w,.004*h,.0021,'fpDamp');
      for (let i=0;i<4;i++) {
        const length=h*(.016+.089*sample());
        strip(origin+(.5-sample())*w,y-length/(2*h),(.002+.006*sample())*h,length,
          .0024+i*.0003,i?'fpDamp':'fpWater');
      }
    }
  }

  function validLamp(light) {
    return inside(light?.p) && Number.isFinite(light.intensity) && light.intensity>0 &&
      Number.isFinite(light.radius) && light.radius>0;
  }
  function lightFrame(scene,light) {
    // The author supplies orientation in the original sheet. Copies of
    // both the cone and the shadow sampling frame follow the deck derivative.
    const phase=scene.quotient?fixtureFrame(scene,light).phase:0;
    const spec=light.spot;
    let spot=null;
    if (spec && typeof spec==='object') {
      const angle=clamp(finite(spec.angle,.48),1e-4,PI*.5-1e-4);
      const inner=Number.isFinite(spec.inner) && spec.inner>=0 && spec.inner<angle
        ?spec.inner:.67*angle;
      spot={yaw:finite(spec.yaw)+phase,pitch:clamp(finite(spec.pitch),-PI*.5,PI*.5),
        angle,inner};
    }
    return {spot,shadowYaw:phase+finite(light.shadowYaw),
      scatter:Math.max(0,finite(light.scatter)),haze:Math.max(0,finite(light.haze,.22))};
  }
  function structuralParts(parts,scene) {
    if ((scene.walls?.length||0)<3) return;
    const floor=finite(scene.floor), h=finite(scene.ceiling,floor+1.55)-floor;
    const z=v=>floor+h*v;
    const overhead={part:true,id:'ceiling',castShadow:false};
    const rect=(base,m,u0,u1,v0,v1,b,t,material)=>{
      if (u1-u0<1e-6 || v1-v0<1e-6) return;
      addBox(parts,base,patchAt(m,u0,u1,v0,v1).map(pointPair),z(b),z(t),material);
    };
    // Concrete reveals and door jambs protrude by less than the clearance
    // radius in either campaign. They never bridge an open passage.
    for (const wall of scene.walls||[]) {
      if (!wall || wall.open || wall.solid===false || finite(wall.bottom,floor)>floor+EPS ||
          finite(wall.top,z(1))<z(1)-EPS) continue;
      const m=markDefinition({type:'geodesic',a:wall.a,b:wall.b});
      if (!m || m.length<.05*h) continue;
      const base={part:true,id:wall.id,castShadow:false};
      const L=m.length;
      if (wall.material==='door') {
        const w=Math.min(.067*L,.031*h);
        rect(base,m,0,w,-.025*h,.025*h,0,.95,'fpIron');
        rect(base,m,L-w,L,-.025*h,.025*h,0,.95,'fpIron');
        rect(base,m,0,L,-.028*h,.028*h,.922,.995,'fpIron');
        rect(base,m,w,L-w,-.011*h,.011*h,0,.022,'brass');
      } else {
        rect(base,m,0,L,-.013*h,.013*h,0,.046,'fpWood');
        if (L>.38*h) {
          rect(base,m,0,L,-.019*h,.019*h,.897,.928,'fpIron');
          parts.cylinders.push({...base,p:wall.a,yaw:segmentAngle(wall.a,wall.b),
            radius:.014*h,bottom:z(.046),top:z(.9),
            material:'fpSteel'});
        }
      }
      workshopSigns(parts,scene,wall,m,base,h,floor);
    }
    function serviceRun(axis,lo,hi,wide,offset=0) {
      if (hi-lo<.2*h) return;
      const w=(wide ? .024 : .012)*h;
      const bar=(a,b,c,d,e,f,m)=>rect(overhead,axis,a,b,c+offset,d+offset,e,f,m);
      bar(lo,hi,-w,w,wide ? .906 : .953,wide ? .946 : .973,'fpIron');
      bar(lo,hi,1.24*w,1.93*w,wide ? .92 : .956,wide ? .939 : .968,'fpCopper');
      if (wide) bar(lo,hi,-1.85*w,-1.32*w,.92,.938,'fpSteel');
      const n=clamp(Math.floor((hi-lo)/(.68*h)),1,9);
      for (let j=0;j<n;j++) {
        const center=lo+(hi-lo)*(j+.5)/n;
        // A geodesic joining equal Fermi offsets bows toward the axis:
        // tanh v(s) / cosh(s-mid) = tanh(offset) / cosh((hi-lo)/2).
        const v=Math.atanh(Math.tanh(offset)*Math.cosh(center-(hi+lo)*.5)/Math.cosh((hi-lo)*.5));
        rect(overhead,axis,center-.015*h,center+.015*h,v-2.15*w,v+2.15*w,
          wide ? .898 : .947,1,'fpSteel');
      }
    }
    if (!scene.quotient) {
      // Trace from the centre to real walls to hang the service lines.
      // No infinite decorative beams across the sky outside the building.
      const empty={...scene,entities:[],lights:[],marks:[]};
      const span=(px,py,yaw,wide)=>{
        const p={x:Math.tanh(px*.5),y:Math.tanh(py*.5)};
        const end=a=>trace({scene:empty,player:{p,yaw:a,pitch:0,eye:.93*h}})?.distance;
        const lo=end(yaw+PI), hi=end(yaw);
        if (lo && hi) serviceRun(basis(p,yaw),-lo,hi,wide);
      };
      span(-.56*h,0,PI/2,true);
      span(.56*h,0,PI/2,true);
      span(0,-.52*h,0,false);
      span(0,.47*h,0,false);
    } else {
      const period=scene.quotient.period;
      for (let j=-2;j<=2;j++) {
        const p={x:Math.tanh(j*period*.5),y:0};
        // Keep the main axis clear for the periodic pendant lamp.
        serviceRun(basis(p),-period*.5,period*.5,true,-.25*h);
      }
    }
    for (const lamp of scene.lights||[]) {
      if (!validLamp(lamp) || lamp.fixture===false) continue;
      const {phase}=fixtureFrame(scene,lamp);
      const m=basis(lamp.p,phase);
      const color=rgb(lamp.color,0xffc177), warm=(color>>16)>(color&255);
      const length=(lamp.intensity>.75 ? .177 : .112)*h, width=.036*h;
      rect(overhead,m,-length,length,-width,width,.953,.987,'fpIron');
      const vertices=patchAt(m,-length*.88,length*.88,-width*.68,width*.68).map(pointPair);
      parts.planes.push({...overhead,z:z(.951),vertices,material:warm?'tungsten':'opal',gain:.56});
      for(const a of [-1,1]) {
        const u=a*length*.76;
        rect(overhead,m,u-.005*h,u+.005*h,-width*1.12,width*1.12,.945,1,'fpSteel');
      }
    }
  }


  function visualModel(scene) {
    const parts={walls:[],cylinders:[],planes:[]};
    structuralParts(parts,scene);
    for (const e of scene.entities||[]) {
      if (!e || e.hidden || !inside(e.p) || !Number.isFinite(e.radius) || !(e.radius>0)) continue;
      equipment(parts,scene,e);
    }
    return parts;
  }

  function nativeDevices(scene,source) {
    const model=visualModel(scene);
    function attrs(o) {
      const e=o.owner;
      return {id:o.id,material:o.material,castShadow:o.castShadow!==false,
        solid:e?!!e.solid:false,interactive:!!e?.interactive,
        value:e?.active ? .84 : 2.3,gain:o.gain??1,
        data:{part:true,kind:e?'entity':o.id==='ceiling'?'ceiling':'wall',
          label:e?.label,code:e?.code,active:!!e?.active,ghost:!!e?.ghost}};
    }
    for (const o of model.walls) source.walls.push({...attrs(o),a:o.a,b:o.b,bottom:o.bottom,
      top:o.top,annulus:o.annulus});
    for (const o of model.cylinders) source.cylinders.push({...attrs(o),position:o.p,
      radius:o.radius,top:o.top,bottom:o.bottom,yaw:o.yaw??0,caps:true});
    for (const o of model.planes) source.planes.push({...attrs(o),vertices:o.vertices,z:o.z,
      anchor:o.vertices[0],yaw:segmentAngle(o.vertices[0],o.vertices[1])});
  }


  function nativeScene(scene) {
    const floor=finite(scene.floor), ceiling=finite(scene.ceiling,floor+1.55);
    const h=ceiling-floor, scale=clamp(1.72/h,.4,4);
    const material=(base,color,emission=0)=>({base,color,scale,emission});
    const source={
      curvature:-1, floor:{z:floor,material:'fpFloor',yaw:-PI*.5},
      ceiling:{z:ceiling,material:'fpRoof',yaw:-PI*.5},
      walls:[],cylinders:[],planes:[],lights:[],
      materials:{
        fpFloor:material('terrazzo','#74796f'),fpRoof:material('ceiling','#747871'),
        fpPlaster:material('ceiling','#a6a492'),fpTiles:material('tiles','#476861'),
        fpWater:material('matte','#756344'),fpDamp:material('matte','#867c68'),
        fpIron:material('steel','#333d3d'),fpWood:material('ochre','#604b35'),
        fpInk:material('matte','#64594b'),fpCopper:material('brass','#aa6946'),
        fpLamp:material('opal','#ffda8c',2.06),
        fpPaleTiles:material('tiles','#98a199'),fpGlass:material('rib','#5b867d'),
        fpSteel:material('steel','#53605c'),fpRib:material('rib','#555f58'),
        fpDoor:material('door','#626a59'),fpGrille:material('grille','#47554f'),
        fpCeramic:material('green','#e8e1cc',.16),fpRed:material('green','#b83d27',.1),
        fpStandby:material('tungsten','#f7a94b',1.34),fpBeacon:material('rib','#8e7954'),
        fpPaper:material('matte','#f1d6a0',.20),fpScale:material('stripe','#f9e5af',.33),
        fpWire:material('stripe','#8de5d2',.4),fpChain:material('brass','#e4ad5f',.34),
        fpInlay:material('stripe','#caa96a',.21),fpSeam:material('stripe','#fc7953',.55)
      }
    };
    const repeat=finite(scene.quotient?.period);
    if (repeat>0) {
      // Identical local anchors on successive lifted domains. A second
      // copy must not inherit the origin cell's material coordinates.
      source.floor.visible=source.ceiling.visible=false;
      // The B 1.x terrazzo and concrete pitches are .62 and 1.4.
      // Whole panels meet at the joint. Fine stains repeat with each cell.
      for (const [m,pitch] of [[source.materials.fpFloor,.62],[source.materials.fpRoof,1.4]]) {
        m.scale=pitch*Math.max(1,Math.round(repeat*scale/pitch))/repeat;
      }
      const axis=basis({x:0,y:0});
      const span=Math.min(12,Math.max(1,Math.ceil(finite(scene.far,3.8)/repeat)));
      for (let i=-span; i<=span; i++) {
        const anchor=planePoint(axis,i*repeat,0);
        const vertices=patchAt(axis,(i-.5)*repeat,(i+.5)*repeat,-1.45,1.45);
        for (const key of ['floor','ceiling']) {
          const {z,material,yaw}=source[key];
          source.planes.push({id:key,z,material,yaw,vertices,anchor});
        }
      }
    }
    nativeWalls(scene,source,floor,ceiling);
    nativeDevices(scene,source);
    const decalStart=source.planes.length;
    addMarks(source.planes,scene,floor,h);
    if (repeat>0) for (let i=decalStart;i<source.planes.length;i++) {
      const mark=source.planes[i], [a,b]=mark.vertices.map(pointPair);
      mark.anchor=a; mark.yaw=segmentAngle(a,b);
    }
    const designated=(scene.lights||[]).some(l=>validLamp(l) && l.shadow===true);
    for (const light of scene.lights||[]) {
      if (!validLamp(light)) continue;
      const z=finite(light.z,ceiling-.18*h), range=light.radius;
      const color=/^#[\da-f]{6}$/i.test(light.color)?light.color:'#d6ede4';
      const id=light.id??'@light/'+source.lights.length;
      source.lights.push({id,position:light.p,z,color,range,
        intensity:clamp(.29*light.intensity*range*range,0,9),
        radius:clamp(range*.068,.015,.28),
        shadow:designated?light.shadow===true:light.shadow!==false,...lightFrame(scene,light)});
    }
    if (repeat>0) {
      // Ascending Fermi longitude makes even the summation order repeat.
      const key=l=>l.position.x/(1+l.position.x**2+l.position.y**2);
      source.lights.sort((a,b)=>key(a)-key(b));
    }
    return source;
  }

  // Early B snapshots share a version with releases supporting actual
  // apertures. Probe the prepared geometry before allocating a GL context.
  function checkAnnulus(renderer) {
    if (typeof renderer.prepare!=='function') return;
    const prepared=renderer.prepare({walls:[{id:'probe',a:{x:.2,y:-.2},b:{x:.2,y:.2},
      bottom:0,top:1,annulus:{inner:.1,outer:.28}}]});
    const reads=h=>prepared?.castRay?.({position:{x:0,y:0},eyeHeight:h},[1,0,0])?.id;
    if (reads(.5)==='probe' || reads(.68)!=='probe' || reads(.87)==='probe')
      throw new Error('FP.renderer 未通过圆孔、内环和外缘求交检查');
  }
  // Native renderer bindings live here. Never silently keep a partial scene.
  function createNative(canvas,renderer,options) {
    if (typeof renderer?.create!=='function' ||
        (renderer.version!=null && !/^1\./.test(String(renderer.version))))
      throw new Error('FP.renderer 接口主版本不匹配');
    checkAnnulus(renderer);
    const engine=renderer.create(canvas,{curvature:-1,quality:'medium',
      timing:!!options.timing,preserveDrawingBuffer:!!options.preserveDrawingBuffer});
    if (!['render','setScene','resize'].every(key=>typeof engine?.[key]==='function')) {
      engine?.dispose?.();
      throw new Error('FP.renderer 缺少场景或相机入口');
    }
    let current=null, signature='', revision=null, focus=null, stats=null;
    function sync(scene) {
      if (scene===current && scene.revision===revision) return;
      // Restored branches can share a revision. Compare their content.
      const next=JSON.stringify([scene.id,scene.revision,scene.floor,scene.ceiling,scene.spawn,
        scene.quotient,scene.far,scene.walls,scene.entities,scene.lights,scene.marks]);
      if (signature!==next) {
        engine.setScene(nativeScene(scene));
        signature=next; focus=undefined;
      }
      current=scene; revision=scene.revision;
    }
    function eye(frame,c) {
      return {position:c.p,yaw:frame.player.yaw,pitch:frame.player.pitch??0,
        eyeHeight:c.eye,fov:fov(frame)};
    }
    return {
      resize(css) {
        // Avoid a huge final presentation buffer before the native internal
        // quality preset limits the visibility pass.
        engine.resize(css.w,css.h,Math.min(css.dpr,4096/Math.max(css.w,css.h),
          Math.sqrt(3840*2160/(css.w*css.h))));
      },
      sight(frame,max,c) {
        if (typeof engine.castRay!=='function') return traceVisual(frame);
        const scene=frame.scene;
        sync(scene);
        const hit=engine.castRay(eye(frame,c),[c.cp*c.cy,c.cp*c.sy,c.sp],
          {near:.0002,far:Math.min(max+EPS,clamp(finite(scene.far,FAR),.01,FAR)),
            // Ignore the depth bias used solely to composite floor paint.
            filter:face=>!String(face.id).startsWith('@ground/')});
        if (!hit) return null;
        let id=hit.id, kind='wall';
        if (id==='floor' || String(id).startsWith('@ground/')) id=kind='floor';
        else if (id==='ceiling' || String(id).endsWith('/fixture')) id=kind='ceiling';
        else if ((scene.entities||[]).some(e=>e?.id===id)) kind='entity';
        return {kind,id,point:{x:hit.position[0],y:hit.position[1]},z:hit.z,distance:hit.distance};
      },
      render(frame,css,c) {
        const scene=frame.scene, settings=frame.settings||{};
        sync(scene);
        const chosen=frame.focusId??null;
        if (chosen!==focus) {engine.highlight?.(chosen); focus=chosen;}
        const h=c.ceiling-c.floor;
        const q=settings.quality==='high'?'high':settings.quality==='low'?'low':'medium';
        const contrast=!!settings.highContrast;
        const view=eye(frame,c);
        const params={quality:q,near:.0002,far:clamp(finite(scene.far,FAR),.01,FAR),
          ambient:contrast?1.02:.77,occlusion:.66,
          exposure:1.19*clamp(finite(settings.brightness,1),.25,2.5)*(contrast?1.23:1),
          fogDensity:.104,fogColor:'#344549',grain:settings.reducedMotion?0:.007,
          volumeSamples:q==='high'?clamp(Math.round(finite(settings.volumeSamples,8)),0,16):0,
          anisotropy:clamp(finite(settings.anisotropy,.24),-.85,.85),
          vignette:contrast ? .085 : .22,aperture:0,flashlight:!!frame.flashlight,
          torchAngle:.438,torchPower:clamp(1.1*h*h,.14,5.8),
          maxLights:q==='low'?6:scene.quotient?(q==='medium'?9:12):(q==='medium'?12:16),
          shadowLights:q==='low'?0:scene.quotient?5:q==='medium'?3:4};
        stats=engine.render(view,{time:settings.reducedMotion?0:finite(frame.time),options:params});
        if (stats?.lost || engine.lost) throw new Error('WebGL2 上下文丢失');
      },
      get stats() {return stats;},
      destroy() {engine.dispose?.(); current=null; stats=null;}
    };
  }

  function create(container,options={}) {
    const doc=container?.ownerDocument ?? root.document;
    if (!container?.appendChild || !doc?.createElement)
      throw new TypeError('View.create expects a DOM container');
    const css={w:Math.max(1,finite(container.clientWidth,640)),
               h:Math.max(1,finite(container.clientHeight,360)),dpr:1};
    const renderer=options.renderer===undefined?root.FP?.renderer:options.renderer;
    let canvas=null, driver=null, source='', reason='', closed=false, lost=false;
    let frameMs=0, frames=0;
    function onLost(event) {event?.preventDefault?.(); lost=true;}
    function detach() {
      canvas?.removeEventListener?.('webglcontextlost',onLost);
      try {driver?.destroy?.();} catch (_) { /* an already lost GPU may reject cleanup */ }
      if (canvas?.parentNode===container) container.removeChild(canvas);
      driver=null; canvas=null;
    }
    function attach(native) {
      detach(); lost=false;
      canvas=doc.createElement('canvas');
      canvas.className='fp-view';
      if (canvas.style) canvas.style.cssText='display:block;width:100%;height:100%;pointer-events:none';
      canvas.setAttribute?.('aria-hidden','true');
      driver=native?createNative(canvas,renderer,options):createSoftware(canvas,doc,options);
      source=native?'FP.renderer':'canvas';
      if (native) canvas.addEventListener?.('webglcontextlost',onLost);
      container.appendChild(canvas);
      driver.resize(css);
    }
    function fallback(error) {
      reason=String(error?.message || error || 'WebGL2 不可用');
      attach(false);
      options.onFallback?.(reason);
    }
    if (options.backend==='canvas') attach(false);
    else if (!renderer) fallback('FP.renderer 未加载');
    else {
      try {attach(true);} catch (error) {fallback(error);}
    }
    function resize(width,height,dpr=1) {
      if (closed || !Number.isFinite(width) || !Number.isFinite(height) || width<=0 || height<=0) return;
      const density=clamp(finite(dpr,1),.25,4);
      if (css.w===width && css.h===height && css.dpr===density) return;
      css.w=width; css.h=height; css.dpr=density;
      try {driver.resize(css);} catch (error) {
        if (source==='canvas') throw error;
        fallback(error);
      }
    }
    function render(frame) {
      if (closed) return;
      const start=clock();
      if (lost) fallback('WebGL2 上下文丢失');
      // Reject a bad caller pose before entering the GPU recovery path.
      // A valid frame can still use the same canvas and compiled scene.
      const pose=source==='FP.renderer'?camera(frame):null;
      try {driver.render(frame,css,pose);} catch (error) {
        if (source==='canvas') throw error;
        fallback(error);
        driver.render(frame,css);
      }
      frameMs=clock()-start; frames++;
    }
    function sight(frame,max=8) {
      if (closed || typeof max!=='number' || !(max>0)) return null;
      const pose=source==='FP.renderer'?camera(frame):null;
      let hit;
      try {hit=driver.sight?driver.sight(frame,max,pose):traceVisual(frame);}
      catch (error) {
        if (source==='canvas') throw error;
        fallback(error); hit=traceVisual(frame);
      }
      return hit && hit.distance<=max+EPS?hit:null;
    }
    function destroy() {if (!closed) {closed=true; detach();}}
    return Object.freeze({resize,render,sight,destroy,
      get source() {return source;}, get reason() {return reason;},
      get stats() {return {width:canvas?.width||0,height:canvas?.height||0,frameMs,frames,source,
        native:driver?.stats?{...driver.stats}:null};}
    });
  }

  game.View=Object.freeze({version:'1.0.0',create,project,trace,traceVisual,scan,nativeScene});
})(globalThis);

