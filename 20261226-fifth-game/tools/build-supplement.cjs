'use strict';
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const root=path.resolve(__dirname,'..');
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const closing='039bf146c56bdfd617318d836656fb066a85af9a491f97f10a5f1903b2f034f1';
const sources=['vendor/world.js','vendor/closing.js','src/supplement.js','src/supplement-ui.js'];
function buildSupplement(check=false){
  function read(file){
    const p=path.join(root,file);
    if(!fs.lstatSync(p).isFile())throw Error('Unexpected input '+file);
    const data=fs.readFileSync(p);
    const hash=file===sources[0]?require('../vendor/snapshots.json').world.sha256:file===sources[1]?closing:null;
    if(hash&&digest(data)!==hash)throw Error('Different experiment source '+file);
    return data.toString('utf8');
  }
  const style=read('styles/supplement.css');
  if(/<\/style/i.test(style))throw Error('Invalid style closure');
  const scripts=sources.map(file=>{
    const js=read(file);
    if(/<\/script/i.test(js))throw Error('Invalid script closure');
    return '<script data-source="'+file+'">\n'+js+'\n</script>';
  });
  const policy="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'";
  const page='<!doctype html>\n<html lang="zh-CN"><head><meta charset="utf-8">'+
    '<meta http-equiv="Content-Security-Policy" content="'+policy+'">'+
    '<meta name="viewport" content="width=device-width, initial-scale=1">'+
    '<title>收卷样片　·　第五条公设</title><link rel="icon" href="data:,">\n<style>'+style+
    '</style></head>\n<body><main id="desk"></main>\n'+scripts.join('\n')+'\n</body></html>\n';
  const dest=path.join(root,'supplement.html');
  if(!check){
    if(fs.existsSync(dest)&&!fs.lstatSync(dest).isFile())throw Error('Unexpected output');
    fs.writeFileSync(dest,page);
  }
  if(fs.readFileSync(dest,'utf8')!==page)throw Error('Stale supplement.html');
  return {entry:'supplement.html',sha256:digest(page),bytes:Buffer.byteLength(page)};
}
if(require.main===module)console.log(buildSupplement(process.argv.includes('--check')));
module.exports={buildSupplement};
