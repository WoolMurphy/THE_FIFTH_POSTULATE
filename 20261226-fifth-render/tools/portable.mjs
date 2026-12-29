// Assemble a transferable, network-free HTML file. The same source scripts
// run in a top-level document, with no iframe, eval() or remote dependencies.
import {readFileSync,writeFileSync} from 'node:fs';
const root=new URL('../',import.meta.url);
function read(name) {
  return readFileSync(new URL(name,root),'utf8').replaceAll('\r\n','\n').trimEnd();
}
function body(name) {
  return read(name).match(/<body>([\s\S]+?)<\/body>/)[1]
    .replace(/<script\b[^>]*><\/script>/g,'').trim()
    .replace('href="assets.html"','href="?assets=1"')
    .replace('href="index.html"','href="?scene=atrium"');
}
function script(name) {
  const text=read(name);
  if (/<\/script\b/i.test(text)) throw Error('Unexpected script terminator in '+name);
  return '\n'+text+'\n';
}
const target=new URL('THE_FIFTH_POSTULATE.html',root);
const result=[
  '<!doctype html><html lang="zh-CN"><head>',
  '<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">',
  '<meta name="theme-color" content="#111a1a"><meta name="color-scheme" content="dark">',
  '<title>第五条公设 · THE FIFTH POSTULATE</title></head><body>',
  '<template id="observatory"><style>',read('demo/style.css'),'</style>',body('index.html'),'</template>',
  '<template id="workbench"><style>',read('demo/bench.css'),'</style>',body('assets.html'),'</template>',
  '<script>',script('renderer.js'),'</script>',
  '<script>',"'use strict';",
  '(()=>{',
  "const parts=new URLSearchParams(location.search).has('assets');",
  "const page=document.getElementById(parts?'workbench':'observatory');",
  "document.body.appendChild(page.content);",
  "document.querySelectorAll('template').forEach(el=>el.remove());",
  "if (parts) {document.title='构件试装台 · 第五条公设';",
  script('demo/bench.js'),
  '} else {',script('demo/laboratory.js'),script('demo/scene.js'),script('demo/app.js'),
  '}})();','</script>','</body></html>',''
].join('\n');
if (/<(?:script|img)\b[^>]*\bsrc\s*=|<link\b[^>]*href\s*=/i.test(result))
  throw Error('Unexpected resource dependency in standalone version');
if(process.argv.includes('--check')) {
  if (readFileSync(target,'utf8').replaceAll('\r\n','\n')!==result)
    throw Error('Run node tools/portable.mjs to refresh the single-file build');
} else writeFileSync(target,result);
console.log('THE_FIFTH_POSTULATE.html · '+Buffer.byteLength(result)+' bytes');
