// Development-only. Read explicitly listed deliverables; write ONLY D/vendor.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const vm = require('node:vm');
const root = path.resolve(__dirname,'..');
const dir = path.join(root,'vendor');
const targets = {
  math: {entry:'geometry.js', target:'geometry.js', name:'geometry'},
  render: {entry:'renderer.js', target:'renderer.js', name:'renderer'},
  world: {entry:'index.mjs', target:'world.js', name:'world'}
};
if (!fs.existsSync(dir)) fs.mkdirSync(dir);
if (fs.realpathSync(dir) !== path.join(fs.realpathSync(root),'vendor')) throw Error('Unsafe vendor directory');
const file = path.join(dir,'snapshots.json');
const manifest = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file,'utf8')) : {};
for (const arg of process.argv.slice(2)) {
  if (!Object.hasOwn(targets,arg)) throw Error('Available targets: '+Object.keys(targets).join(', '));
  const {entry,target,name} = targets[arg];
  const source = path.join('20261226-fifth-'+arg,entry);
  const original = path.join(root,'..',source);
  let bytes = fs.readFileSync(original);
  let files;
  if(arg === 'world'){
    files = Array.from(bytes.toString('utf8').matchAll(/^import ['"]\.\/(src\/[a-z\d-]+\.js)['"];?/gm),m=>m[1]);
    if (!files.includes('src/runtime.js')) throw Error('Unknown world entry');
    bytes = Buffer.from(files.map(f=>'// C / '+f+'\n'+fs.readFileSync(path.join(path.dirname(original),f),'utf8')).join('\n;\n'));
  }
  const result = path.join(dir,target);
  const scope = {FP:{sentinel:true},structuredClone};
  vm.runInNewContext(bytes.toString('utf8'),scope,{filename:source,timeout:3000});
  if (!scope.FP.sentinel || !scope.FP[name]) throw Error('Module does not preserve FP');
  if (fs.existsSync(result) && !fs.lstatSync(result).isFile()) throw Error('Unexpected output type');
  fs.writeFileSync(result,bytes);
  manifest[name] = {source:source.replaceAll('\\','/'),snapshot:target,
    version:scope.FP[name].version || 'unversioned',files,
    bytes:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex')};
  console.log(name,manifest[name]);
}
if (process.argv.length>2) fs.writeFileSync(file,JSON.stringify(manifest,null,2)+'\n');
