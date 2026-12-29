// 离线走查相机。仅供 FP.world 的演示页，不注册 FP.renderer。
// 相机切平面针孔成像，光线在 H² 和竖直方向的分量分别匀速。墙是测地线段 × 高度。
(function(root) {
  'use strict';
  const w=root.FP.world, demo=w.demo??={}, m=w.survey;
  const {sin,cos,hypot,sqrt,tan,atanh,acosh,min,max,floor,ceil}=Math;
  const FAR=5.35;
  function camera(p,yaw,width,height,fov=1.46) {
    const f=width/(2*tan(fov/2)),cx=width/2,cy=height*.425;
    const forward=m.polar(yaw),right=m.point(forward.y,-forward.x);
    function localK(q) {
      const k=m.klein(m.local(p,q));
      return {x:m.dot(right,k),z:m.dot(forward,k)};
    }
    function projectK(k,alt=0) {
      const rho=hypot(k.x,k.z);
      if(rho>=1||k.z<=1e-6) return null;
      const distance=atanh(rho),scale=f*rho/(distance*k.z);
      return {x:cx+f*k.x/k.z, y:cy+(w.config.eye-alt)*scale, scale,distance};
    }
    const project=(q,alt=0)=>projectK(localK(q),alt);
    return {p,yaw,width,height,f,cx,cy,forward,right,localK,projectK,project};
  }
  function wallImages(room) {
    const result=[];
    for(const tile of (room.quotient?[-3,-2,-1,0,1,2,3]:[0])) for(const wall of room.walls) {
      const move=p=>tile?m.shift(p,tile*w.config.period):p;
      result.push({wall,tile,a:move(wall.a),b:move(wall.b),length:m.distance(wall.a,wall.b)});
    }
    return result;
  }
  // 每个像素列只需求一次水平交点。乘积度量使同一列内所有射线的底面轨迹相同。
  function cast(cam,images) {
    const {width,cx,cy,f}=cam;
    const depth=new Float64Array(width).fill(FAR);
    const index=new Int32Array(width).fill(-1);
    const texel=new Float64Array(width),scale=new Float64Array(width);
    // 一堵隔墙有两块朝向相反的字牌。a→b 是测量方向，图文方向随观察侧改变。
    const reverse=new Uint8Array(images.length);
    const perspective=Array.from({length:width},(_,x)=>hypot(1,(x+.5-cx)/f));
    for(let j=0;j<images.length;j++) {
      const e=images[j],a=cam.localK(e.a),b=cam.localK(e.b);
      if(max(a.z,b.z)<=0) continue;
      const dx=b.x-a.x, dz=b.z-a.z, inv=1/sqrt(max(1e-16,1-a.x*a.x-a.z*a.z));
      reverse[j]=Number(dx*a.z-dz*a.x<0);
      let left=0,right=width;
      if(a.z>0&&b.z>0) {
        const p=f*a.x/a.z+cx,q=f*b.x/b.z+cx;
        left=max(0,floor(min(p,q)));right=min(width,ceil(max(p,q)));
      }
      for(let x=left;x<right;x++) {
        const slope=(x+.5-cx)/f,den=dx-slope*dz;
        if(Math.abs(den)<1e-14) continue;
        const u=(slope*a.z-a.x)/den;
        if(u< -1e-11||u>1+1e-11) continue;
        const z=a.z+dz*u, rho=z*perspective[x];
        if(!(rho>1e-8&&rho<1)) continue;
        const d=atanh(rho);
        if(d>=depth[x]) continue;
        depth[x]=d;index[x]=j;
        scale[x]=f*perspective[x]/d;
        // 用双曲墙程上纹理。沿 Klein 弦等分会让门宽随观察点漂移。
        const coshLength=(1-a.x*(a.x+dx*u)-a.z*z)*inv/sqrt(1-rho*rho);
        texel[x]=max(0,min(1,acosh(max(1,coshLength))/e.length));
      }
    }
    return {depth,index,texel,scale,images,reverse};
  }
  // 用圆盘测地弦裁去相机后半平面和左右视锥。插值参数只供描线，不作测量。
  function stripe(cam,a,b,alt=0,segments=12) {
    const k0=cam.localK(a),k1=cam.localK(b);
    const v={x:k1.x-k0.x,z:k1.z-k0.z};
    let start=0,end=1;
    for(const [x,z,bias] of [[0,1,.008],[1,cam.cx/cam.f,0],[-1,cam.cx/cam.f,0]]) {
      const p=k0.x*x+k0.z*z-bias,d=v.x*x+v.z*z;
      if(Math.abs(d)<1e-14) {if(p<0) return []; continue;}
      if(d>0) start=max(start,-p/d);
      else end=min(end,-p/d);
    }
    if(start>=end) return [];
    const result=[];
    for(let i=0;i<=segments;i++) {
      const s=start+(end-start)*i/segments;
      const p=cam.projectK({x:k0.x+s*v.x,z:k0.z+s*v.z},alt);
      if(p) result.push(p);
    }
    return result;
  }
  demo.optics=Object.freeze({camera,wallImages,cast,stripe,FAR});
})(globalThis);
