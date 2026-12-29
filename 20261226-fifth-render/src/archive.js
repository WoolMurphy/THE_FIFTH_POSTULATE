// A floating chart with an exact address for the {6,6} archive.
// Standard Lorentz coordinates are diag(sqrt(2),sqrt(6),1) times address
// coordinates. Edge midpoint half-turns preserve diag(2,6,-1) over Z.
function archiveChart(curvature=-1) {
  const spec=cellSpecification({p:6,q:6,yaw:HALF_PI},curvature);
  const identity=[1n,0n,0n,0n,1n,0n,0n,0n,1n];
  const gates=[[0n,2n],[-1n,1n],[-1n,-1n],[0n,-2n],[1n,-1n],[1n,1n]].map(([a,b])=>[
    -1n-3n*a*a,-3n*a*b,3n*a,
    -a*b,-1n-b*b,b,
    -6n*a,-6n*b,5n
  ]);
  let chart=identity,steps=0,transform=null;
  function change(edge) {
    const G=gates[edge],next=Array(9);
    for (let i=0;i<9;i+=3) for (let j=0;j<3;j++)
      next[i+j]=G[i]*chart[j]+G[i+1]*chart[j+3]+G[i+2]*chart[j+6];
    chart=next;steps++;transform=null;
  }
  function centerDistance() {
    const T=chart[8];
    if (T<1n<<52n) return Math.acosh(Number(T))/spec.k;
    const shift=T.toString(2).length-52;
    return (Math.log(Number(T>>BigInt(shift)))+(shift+1)*Math.LN2)/spec.k;
  }
  function localTransform() {
    if (transform) return transform;
    if (chart[8]>BigInt(Math.floor(Math.cosh(24))))
      throw new RangeError('Entrance beyond 24 curvature radii. Cull its finite objects before converting to disk points.');
    const t=Number(chart[8]);
    const origin=[Math.SQRT2*Number(chart[2])/(1+t),Math.sqrt(6)*Number(chart[5])/(1+t)];
    // For L=Boost(origin) R, trace(L_xy) and the antisymmetric part of
    // L_xy equal (1+Ltt) times cos and sin. No subtraction of a large boost.
    const x=Number(chart[0]+chart[4]);
    const y=Number(3n*chart[3]-chart[1])/Math.sqrt(3);
    const h=1/Math.hypot(x,y);
    return transform={origin,x:x*h,y:y*h,angle:Math.atan2(y,x)};
  }
  function rotate(p,t) {
    const v=point(p);
    return [v[0]*t.x-v[1]*t.y,v[1]*t.x+v[0]*t.y];
  }
  return Object.freeze({
    get matrix() {return chart.slice();},
    get steps() {return steps;},
    get atEntry() {return chart[8]===1n;},
    get centerDistance() {return centerDistance();},
    get returnGate() {
      if (chart[8]===1n) return null;
      let best=chart[8],index=-1;
      for (let i=0;i<6;i++) {
        const G=gates[i];
        const next=G[6]*chart[2]+G[7]*chart[5]+G[8]*chart[8];
        if (next<best) {best=next;index=i;}
      }
      if (index<0) throw new Error('Archive address has no descending edge');
      const n=spec.normals[index],v=Math.tanh(spec.h/2);
      return {index,position:[v*n[0],v*n[1]]};
    },
    reset() {chart=identity;steps=0;transform=null;},
    rebase(camera) {
      const cam=cameraOf(camera),sequence=[];
      const folded=foldIntoCell(spec,cam.position,sequence);
      for (const edge of sequence) change(edge);
      return {...cam,position:folded.position,yaw:wrapAngle(cam.yaw+folded.rotation),transitions:sequence.length};
    },
    map(p) {
      const t=localTransform();
      return point(world(t.origin,rotate(p,t)),'reprojected entrance point');
    },
    heading(p,yaw=0) {
      const t=localTransform(),w=rotate(p,t);
      return wrapAngle(finite(yaw)+t.angle-2*Math.atan2(det2(t.origin,w),1+dot2(t.origin,w)));
    }
  });
}
