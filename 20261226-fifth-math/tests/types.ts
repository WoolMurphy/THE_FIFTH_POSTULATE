/** Optional compile-only public contract. No Node type packages required. */
import geo = require('../geometry');
const g: geo.Geometry = globalThis.FP.geometry;
const independent: geo.Geometry = geo.create({curvature:-.25});
const actor: geo.Pose = g.pose({x:.1,y:.2},.5);
const target: geo.Point = independent.move(actor.point,actor.heading,.125);
const scene = g.prepareWalls([{a:target,b:actor.point,id:'panel'}]);
const outcome = g.moveCircle(g.origin,0,.2,.05,scene);
const atlas = g.createTiling({p:5,q:4});
const chart = atlas.recenter(atlas.root,outcome.point);
if (chart.status==='interior') {
  const id:string = chart.roomId;
  const pose:geo.Pose = g.pose(chart.point,g.wrapAngle(actor.heading+outcome.rotation+chart.rotation));
  const trace=atlas.traceGeodesic(id,pose.point,pose.heading,.2);
  void trace;
} else if (chart.status==='seam') {
  const unset:null = chart.roomId;
  const gap:geo.Interval = chart.bounds.x;
  void [gap,unset];
}
const eye:geo.Point3 = {...actor.point,z:1.6};
const p=g.product.camera({position:eye}).at(.1,-.1,1);
const q=g.product.exp(eye,{x:.1,y:.5,z:.1});
const {a,b,C,deflections}=g.measureTiltedHolonomy(eye,p,q);
const plan=g.planFourthProbe(deflections);
if (plan) {
  const deflection=g.measureTiltedProbe(eye,p,q,plan.angle);
  const estimate=g.inferAdaptiveHolonomy(a,b,C,deflections,deflection);
  if (estimate.status==='negative') {
    const expected:number=estimate.curvature;
    const bounds=g.tiltedBounds(a,b,C,deflections,[.001,.001,.001],{
      probe:{angle:plan.angle,deflection,error:.001}});
    if(bounds) void (bounds.curvature[0]<=expected);
  }
}
const design=g.holonomyEnvelope(8,4,.5);
const proof=g.proveDiskStride(8,design.witness.radius);
if(proof.status==='certified') void proof.repeats;
const loop=g.closedWalk(.8,2,5);
const next=loop.at(100,actor);
const regular=g.regularForHolonomy(next.point,5,-1,0,2);
const motion=g.curvaturePlan({vertices:regular.vertices,mode:'scaled',toCurvature:-4});
const verdict=motion.provePath([0,1],[[2,3]],.05);
if (verdict.status==='blocked') void verdict.witness.distanceUpper;
// @ts-expect-error API rejects untagged scalar curvature arguments
geo.create(-1);
// @ts-expect-error no cross-module registration through a geometry object
g.renderer = {};
