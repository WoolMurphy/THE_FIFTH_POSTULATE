'use strict';
// Small reproducible numerical experiments. No random inputs or file writes.
const g = require('..');
const oracle = require('./audit-oracle.cjs');
const max = values => values.reduce((a,b)=>Math.max(a,b),0);
const radial = (d,a) => ({x:Math.tanh(d/2)*Math.cos(a), y:Math.tanh(d/2)*Math.sin(a)});
const O = g.origin;
function roundTrips() {
  const rows = [];
  for(const r of [.1,1,3,5,7,9,12,15,17,20]) {
    const errors={doubleDisk:[],doubleKlein:[],doubleHyperboloid:[],floatDisk:[],floatKlein:[],floatLog:[],splitLog:[]};
    const rejects={};
    for(let i=0;i<16;i++) {
      const p=radial(r,.111+i*2.399963229728653), v=g.createView(O);
      const decode=(format,a)=>format==='klein'?g.fromKlein({x:a[0],y:a[1]}):
        format==='log'?g.exp(O,{x:a[0],y:a[1]}):{x:a[0],y:a[1]};
      const f32=format=>decode(format,v.pack([p],{format,output:new Float32Array(2)}));
      const cases={doubleDisk:()=>g.exp(O,g.log(O,p)),
        doubleKlein:()=>g.fromKlein(g.toKlein(p)),
        doubleHyperboloid:()=>g.fromHyperboloid(g.toHyperboloid(p)),
        floatDisk:()=>f32('poincare'),floatKlein:()=>f32('klein'),floatLog:()=>f32('log'),
        splitLog:()=>{
          const [x,y,u,w]=v.pack([p],{format:'logSplit',output:new Float32Array(4)});
          return g.exp(O,{x:x+u,y:y+w});
        }};
      for(const [name,fn] of Object.entries(cases)) {
        try { errors[name].push(oracle.distance(p,fn())); }
        catch(err) {
          if(!(err instanceof RangeError)) throw err;
          rejects[name]=(rejects[name]||0)+1;
        }
      }
    }
    const result={kr:r};
    for(const [name,values] of Object.entries(errors)) {
      result[name]=values.length?max(values).toExponential(3):'rejected';
      if(values.length && rejects[name]) result[name]+=' ('+rejects[name]+' rejects)';
    }
    rows.push(result);
  }
  return rows;
}
function drift() {
  const rows=[];
  for(const [p,q,l] of [[1,4,.8],[2,5,1.7],[3,11,1.4],[1,31,1]]) {
    const w=g.closedWalk(l,p,q);
    const P=g.pose({x:.07,y:-.19},.31);
    const path=Array.from({length:q},(_,i)=>w.at(i,P).point);
    let m=P;
    for(let i=0;i<q*100;i++) m=g.stepTurn(m,l,w.turn);
    rows.push({p,q,step:l, steps:q*100, position:oracle.distance(m.point,P.point),
      heading:Math.abs(g.wrapAngle(m.heading-P.heading)),
      areaDelta:Math.abs(g.signedArea(path)-w.signedArea),
      symbolic:oracle.distance(w.at(q*100,P).point,P.point)});
  }
  return rows;
}
function main() {
  const result={node:process.version,roundedModels:roundTrips(),cycles:drift()};
  if(process.argv.includes('--json')) return console.log(JSON.stringify(result,null,2));
  console.log('Node '+process.version+' | worst true distance over 16 fixed bearings per radius');
  console.table(result.roundedModels);
  console.log('100 cycles | position, heading and area absolute error');
  console.table(result.cycles);
}
if(require.main===module) main();
module.exports={roundTrips,drift};
