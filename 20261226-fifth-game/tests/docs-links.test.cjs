// Documentation in the package must remain readable after moving the directory.
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const root=path.resolve(__dirname,'..');
const docs=['FP-CONTRACT.md','README.md',...fs.readdirSync(path.join(root,'docs'))
  .filter(name=>name.endsWith('.md')).map(name=>'docs/'+name)];
test('Moving the complete package preserves every relative handbook link',()=>{
  const invalid=[];
  let count=0;
  for(const doc of docs){
    const file=path.join(root,doc);
    const body=fs.readFileSync(file,'utf8').replace(/^\x60\x60\x60.*?^\x60\x60\x60\s*$/gms,'');
    for(const match of body.matchAll(/!?\[[^\]\n]*\]\(([^)\s]+)\)/g)){
      const href=match[1];
      if(/^(?:https?:|#)/.test(href))continue;
      const relative=decodeURIComponent(href.split(/[?#]/)[0]);
      const target=path.resolve(path.dirname(file),relative);
      const norm=path.relative(root,target).split(path.sep).join('/');
      count++;
      if(!norm||norm.startsWith('.')||path.isAbsolute(relative)||norm.startsWith('review/')||!fs.existsSync(target)){
        invalid.push(doc+' -> '+relative);
        continue;
      }
      let parent=root;
      for(const segment of norm.split('/')){
        if(!fs.readdirSync(parent).includes(segment)){invalid.push(doc+' -> '+relative+' (case mismatch)');break;}
        parent=path.join(parent,segment);
      }
    }
  }
  assert.ok(count>=30,'Expected the handbook and reference links to be checked.');
  assert.deepEqual(invalid,[]);
});
