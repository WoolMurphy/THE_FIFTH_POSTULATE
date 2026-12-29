'use strict';
// Optional small local baseline, never used as a correctness test.
// Same geometric fixture for prepared/unprepared measurements.
const {performance} = require('node:perf_hooks');
const g = require('..');
const {wallPatch} = require('../examples/contract.cjs');
const t = g.createTiling(), origin = g.origin;
const patch = wallPatch(g,t,t.root,origin,2.2,.56);
const points = patch.walls.flatMap(w=>[w.a,w.b]).slice(0,256);
const eye = g.createView({x:.03,y:-.07},.614);
const buffer = new Float32Array(3*points.length);
const pose = g.pose({x:.1,y:0},.76);
const angles = Array.from({length:97},(_,i)=>2*Math.PI*(i/97));
const results = [];
let checksum = 0;
function measure(operation,count,fn) {
  const run = n=>{
    let sum=0;
    const start=performance.now();
    for(let i=0;i<n;i++) sum+=fn(i);
    const elapsed=performance.now()-start;
    checksum+=sum;
    return elapsed*1000/n;
  };
  run(Math.min(64,count));
  const readings = Array.from({length:5},()=>run(count)).sort((a,b)=>a-b);
  const row={operation,count,medianUs:+readings[2].toPrecision(4),
    minUs:+readings[0].toPrecision(4),maxUs:+readings.at(-1).toPrecision(4)};
  results.push(row);
}

measure('distance',4096,i=>g.distance(points[i%points.length],pose.point));
measure('advance',2048,i=>g.advance(pose,.02,angles[i%97]).point.x);
measure('pack one batch',80,()=>eye.pack(points,{format:'hyperboloid',output:buffer})[1]);
measure('raycast, raw',60,i=>g.raycast(origin,angles[i%97],patch.walls,1.7)?.distance??1.7);
measure('raycast, prepared',60,i=>g.raycast(origin,angles[i%97],patch.snapshot,1.7)?.distance??1.7);
measure('short circle step, raw',48,i=>g.moveCircle(pose.point,angles[i%97],.055,.15,patch.walls).point.x);
measure('short circle step, prepared',48,i=>g.moveCircle(pose.point,angles[i%97],.055,.15,patch.snapshot).point.x);
measure('long circle step, prepared',48,i=>g.moveCircle(pose.point,angles[i%97],1.2,.15,patch.snapshot).point.x);
measure('neighbor',1024,i=>t.neighbor(t.root,i%5).id.length);
measure('trace 5 units',4,i=>t.traceGeodesic(t.root,origin,angles[i%97],5).crossings.length);
if(!Number.isFinite(checksum)) throw new Error('benchmark reached an invalid result');
const fixture={node:process.version,walls:patch.walls.length,batch:points.length,checksum};
if(process.argv.includes('--json')) console.log(JSON.stringify({fixture,results},null,2));
else {console.log(fixture);console.table(results);}
