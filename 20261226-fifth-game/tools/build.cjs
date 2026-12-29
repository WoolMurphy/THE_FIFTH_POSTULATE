// Deterministic offline build. All inputs are from this game folder. The
// optional sibling snapshot tool is deliberately not called by build or test.
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const destination=path.join(root,'play.html');
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const read=name=>fs.readFileSync(path.join(root,name));
function gameBundle(){
  const modules=JSON.parse(read('vendor/snapshots.json'));
  const originals=new Map(), scripts=[],styles=[];
  for(const name of ['geometry','renderer','world']) {
    const meta=modules[name];
    if(!meta||meta.snapshot!==name+'.js')throw Error('Missing snapshot '+name);
    const file='vendor/'+meta.snapshot;
    const bytes=read(file);
    if(sha(bytes)!==meta.sha256||meta.bytes!==bytes.length)throw Error('Snapshot differs from manifest: '+file);
    originals.set(file,bytes.toString('utf8'));
  }
  function inline(file,style) {
    if(scripts.includes(file)||styles.includes(file))throw Error('Duplicate input '+file);
    const source=originals.get(file)??read(file).toString('utf8');
    // No untrusted HTML is pasted in. Reject raw HTML parser transitions,
    // which could otherwise change quoted JS/GLSL independently of JS parsing.
    if(/<\/?(?:script|style)\b|<!--/i.test(source))
      throw Error('Escape markup tokens in '+file+' before bundling');
    const tag=style?'style':'script';
    if(style){
      if(/@import|\burl\(/i.test(source))throw Error('External CSS in '+file);
      styles.push(file);
    }else{
      new vm.Script(source,{filename:file});
      scripts.push(file);
    }
    return '<'+tag+' data-source="'+file+'">\n'+source+'\n</'+tag+'>';
  }
  let html=read('index.html').toString('utf8')
    .replace(/<link rel="stylesheet" href="(styles\/[a-z\d-]+\.css)">/g,(_,f)=>inline(f,true))
    .replace(/<script src="((?:src|vendor)\/[a-z\d-]+\.js)"><\/script>/g,(_,f)=>inline(f,false));
  if(![...originals.keys()].every(f=>scripts.includes(f)) || !styles.length ||
     scripts.at(-1)!=='src/app.js'|| /<script\s+src=|<link rel="stylesheet"/.test(html))
    throw Error('Inconsistent entry point');
  const policy="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'; base-uri 'none'; form-action 'none'; object-src 'none'";
  html=html.replace('<meta charset="utf-8">',tag=>tag+'\n  <meta http-equiv="Content-Security-Policy" content="'+policy+'">');
  return {html,scripts,styles};
}
function build(check=false) {
  const {html,scripts,styles}=gameBundle();
  if(check) {
    if(!fs.existsSync(destination)||fs.readFileSync(destination,'utf8')!==html)
      throw Error('play.html is stale. Run node tools/build.cjs.');
  } else {
    if(fs.existsSync(destination)&&!fs.lstatSync(destination).isFile())throw Error('Unexpected output type');
    fs.writeFileSync(destination,html,'utf8');
  }
  return {entry:'play.html',scripts:scripts.length,styles:styles.length,bytes:Buffer.byteLength(html),sha256:sha(html)};
}
if(require.main===module)console.log(build(process.argv.includes('--check')));
module.exports={gameBundle,build};
