// Dependency-free, deterministic assembly. Open the built file via file:// or HTTP.
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const root=new URL('../',import.meta.url);
const load=path=>readFileSync(new URL(path,root),'utf8').replaceAll('\r\n','\n').trimEnd();
function shader(name,parents=[]) {
  if (parents.includes(name)) throw new Error('Recursive GLSL include: '+name);
  return load('src/glsl/'+name).replace(/^#include "([a-zA-Z0-9.]+)"$/gm,
    (_,child)=>shader(child,[...parents,name]));
}
const shaders={};
for (const pass of ['rect','screen','visibility','lattice','shade','present','read','copy']) {
  shaders[pass]='#version 300 es\n'+shader(pass+(['screen','rect'].includes(pass)?'.vert':'.frag')+'.glsl')+'\n';
}
const sections=['space','palette','scene','lattice','archive','builders','assets','batch','map','plates','gl','renderer'];
const out=[
  '// THE FIFTH POSTULATE · FP.renderer · 20261226-fifth-render',
  '// Generated from src/ by node tools/build.mjs. No runtime imports.',
  "(function fifthPostulateRenderer(){\n'use strict';",
  'const GLSL=Object.freeze('+JSON.stringify(shaders,null,2)+');',
  ...sections.map(name=>'// ─── src/'+name+'.js ───\n'+load('src/'+name+'.js')),
  '})();\n'
].join('\n\n');
const path=new URL('renderer.js',root);
if (process.argv.includes('--check')) {
  if (readFileSync(path,'utf8').replaceAll('\r\n','\n')!==out) throw new Error('renderer.js is stale. Run node tools/build.mjs');
} else writeFileSync(path,out);
console.log(fileURLToPath(path)+' · '+Buffer.byteLength(out)+' bytes');
