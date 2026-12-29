'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const cache=new Map();
function read(name){
  const filename=path.resolve(root,name);
  if(!cache.has(filename)) cache.set(filename,fs.readFileSync(filename,'utf8'));
  return cache.get(filename);
}
function names(folder,suffix){
  return fs.readdirSync(path.join(root,folder),{withFileTypes:true})
    .filter(x=>x.isFile() && suffix.test(x.name)).map(x=>path.join(folder,x.name));
}
const pages=['index.html',...names('examples',/\.html$/),...names('handbook',/\.html$/)];
function checkLink(name,src) {
  if(/^(https?:|mailto:)/.test(src))return;
  const [url,hash]=src.split('#'),target=url?path.join(path.dirname(name),decodeURIComponent(url)):name;
  assert.ok(!target.startsWith('..') && !path.isAbsolute(target),name+' outside root '+src);
  assert.ok(fs.existsSync(path.join(root,target)),name+' missing '+src);
  if(!hash)return;
  if(target.endsWith('lab.html') && ['A','C','D','E'].includes(hash))return;
  const actual=target.endsWith('.md')?path.join('handbook',path.basename(target,'.md')+'.html'):target;
  const anchor=decodeURIComponent(hash);
  assert.ok(read(actual).includes('id="'+anchor+'"'),name+' unresolved '+src);
}
test('delivery | local links and anchors are present, no remote script or stylesheet',()=>{
  const errors=[];
  const link=(name,src)=>{try{checkLink(name,src);}catch(e){errors.push(e.message);}};
  for(const name of pages){
    const html=read(name);
    assert.doesNotMatch(html,/<(?:script|link|img|iframe)\b[^>]*(?:href|src)="(?:https?:)?\/\//i);
    for(const [,src] of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) link(name,src);
    const ids=[...html.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);
    assert.equal(new Set(ids).size,ids.length,'duplicate id in '+name);
    assert.match(html,/<html lang="zh-CN">/);
  }
  for(const name of ['README.md',...names('docs',/\.md$/)]){
    for(const [,src] of read(name).matchAll(/\[[^\]\r\n]+\]\(((?!https?:)[^\s)]+)\)/g))link(name,src);
  }
  for(const name of [...names('examples',/\.css$/),...names('handbook',/\.css$/)]){
    for(const [,src] of read(name).matchAll(/url\(["']?([^"')]+)["']?\)/g))link(name,src);
  }
  assert.deepEqual(errors,[]);
});
test('delivery | all sources parse and each research volume is linked from the home page',()=>{
  const home=read('index.html');
  const docs=names('docs',/\.md$/);
  for(const name of docs){
    const page='handbook/'+path.basename(name,'.md')+'.html';
    assert.ok(home.includes('href="'+page+'"'),page);
    const html=read(page);
    assert.match(html,/<math /,page);
    assert.doesNotMatch(html,/<span class="math (inline|display)">/);
    assert.ok(!/<!-- CONTINUE -->|\uff20/.test(read(name)),name);
  }
  assert.equal(docs.length,names('handbook',/\.html$/).length);
  for(const dir of ['','src','examples','handbook','tests','tools']){
    for(const name of names(dir,/\.(?:c?js)$/)){
      const source=read(name);
      if(!name.includes('delivery.test.cjs'))assert.doesNotMatch(source,/^\s*\/\/ PASS\s*$/m);
      assert.doesNotThrow(()=>new vm.Script(source,{filename:name}));
    }
  }
});
