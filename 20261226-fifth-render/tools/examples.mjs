// Pull the actual snippets from local documentation. No script runs in Node.
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
const extract=(file,language,count)=>{
  const text=readFileSync(new URL('../'+file,import.meta.url),'utf8');
  const blocks=[...text.matchAll(/^\x60{3}(\w+)[ \t]*\r?\n([\s\S]*?)^\x60{3}/gm)]
    .filter(m=>m[1]===language).map(m=>m[2]);
  if (blocks.length!==count) throw Error(file+' expected '+count+' '+language+' blocks');
  return blocks;
};
export function examples() {
  const [html]=extract('README.md','html',1);
  const main=html.match(/<script>\s*([\s\S]*?)<\/script>/)?.[1];
  const canvas=html.match(/<canvas [^>]+><\/canvas>/)?.[0];
  if (!main || !canvas) throw Error('README sample must include canvas and a classic script');
  const [setup,loop,materials,lighting,interaction,visibility,transport]=extract('docs/api.zh-CN.md','js',7);
  const [parts]=extract('docs/assets.zh-CN.md','js',1);
  const [range]=extract('docs/parallel.zh-CN.md','js',1);
  // Isolated scopes below reflect the preceding text of each snippet.
  const fixture=JSON.parse(readFileSync(new URL('../tests/handoff.json',import.meta.url),'utf8'));
  const js=[
    "'use strict';",
    "const observed=[], report={}, assert=(test,label)=>{if(!test)throw Error(label);};",
    "const console={log:(...args)=>observed.push(args)};",
    "const canvas=document.getElementById('world');",
    '{',main,
    "report.readme={id:observed[0][0].id,distance:observed[0][0].distance};",
    "assert(report.readme.id==='gate' && Math.abs(report.readme.distance-.893843729125795)<1e-9,'README gate');",
    "view.dispose();observed.length=0;",
    '}',
    '{',setup,
    "report.opening=observed.splice(0);",
    "assert(hit.id==='airlock' && Math.abs(hit.distance-Math.LN2)<1e-10 && Math.abs(hit.z-1.45)<1e-10 && view.pick().id==='back','airlock');",
    "let pending=null; const requestAnimationFrame=fn=>{pending=fn;};",
    loop,
    "pending(1450);assert(typeof pending==='function','animation loop');",
    '{',materials,
    "assert(R.prepare({walls:[dial],materials:{iron:material}}).castRay({...camera,yaw:Math.PI/2},[0,1,0])?.id==='theta','dial');",
    '}',
    '{',lighting,
    "report.air=observed.pop()[0];assert(report.air===1,'volume count');",
    '}',
    "{const rect=canvas.getBoundingClientRect(),event={clientX:rect.left+rect.width/2,clientY:rect.top+rect.height/2};",
    interaction,
    "assert(hit?.id==='back','CSS to backing pixels');",
    '}',
    '{',visibility,
    "report.gpu={id,s};assert(id==='back' && Number.isFinite(s) && Number.isFinite(u),'visibility sample');",
    '}',
    '{',transport,
    "report.holonomy=observed.pop()[0];assert(Math.abs(yaw)<1e-12,'transport');",
    '}',
    "release();pending(1500);",
    '}',
    '{',parts,
    "report.asset=observed.pop();assert(h.id==='meter' && h.data.channel===5 && Math.abs(h.distance-1.4)<1e-12,'assets');",
    '}',
    "assert(FP.geometry===101 && FP.world===102 && FP.game===103,'namespace isolation');",
    '{',range,
    "report.parallel=observed.pop();assert(exact.relation==='crossing' && Math.abs(exact.signedDistance-5.06490714)<1e-7 && hit===null,'line example');",
    '}',
    "{const data="+JSON.stringify(fixture)+";",
    "const view=FP.renderer.create(canvas,{...data.options,scene:data.scene});",
    "view.resize(...data.viewport);let previous=data.scene.curvature,maxDepth=0,maxPixel=0;",
    "for(const sample of data.cases) {",
    "  const {test,curvature,open,camera,pixel:[x,y],expected}=sample;",
    "  if(curvature!==previous) {view.setOptions({curvature});previous=curvature;}",
    "  view.setDoor('gate',open).render(camera,{time:0});",
    "  const picked=view.pick(x,y),v=view.readVisibility(),i=y*v.width+x;",
    "  assert(v.width===9 && v.height===9 && (picked?.id??null)===(expected?.id??null),test+' CPU');",
    "  assert((v.keys[v.ids[i]]??null)===(expected?.id??null),test+' GPU');",
    "  if(!expected) continue;",
    "  const p=view.project(expected.position,expected.z);",
    "  assert(p && p.inside && picked.interactive===expected.interactive,test+' project');",
    "  maxPixel=Math.max(maxPixel,Math.abs(p.x-x),Math.abs(p.y-y));",
    "  maxDepth=Math.max(maxDepth,Math.abs(v.depth[i]-expected.distance));",
    "}",
    "assert(maxDepth<2e-5 && maxPixel<1e-9,'handoff errors '+[maxDepth,maxPixel]);",
    "report.handoff={cases:data.cases.length,maxDepth,maxPixel};view.dispose();}",
    "report.snippets=10;submitTestResult('PASS '+JSON.stringify(report));"
  ].join('\n');
  new Script(js,{filename:'documented-examples.js'});
  return {html:'<!doctype html><meta charset="utf-8"><title>FP.renderer examples</title>'+canvas+
    '<script src="report.js"></script><script>globalThis.FP={geometry:101,world:102,game:103}</script>'+
    '<script src="../renderer.js"></script><script src="examples.js"></script>',js};
}
