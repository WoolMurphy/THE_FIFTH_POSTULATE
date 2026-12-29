// CommonJS entry for local smoke tests, REPLs and custom hosts. No global
// event handlers are registered in Node. Never replace a sibling's FP module.
'use strict';
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const FP=globalThis.FP??={};
const source=readFileSync(join(__dirname,'index.html'),'utf8');
const tags=source.matchAll(/<script src="(vendor|src)\/([a-z\d-]+)\.js"><\/script>/g);
for(const [,dir,name] of tags){
  if(dir==='vendor'&&Object.hasOwn(FP,name))continue;
  require('./'+dir+'/'+name+'.js');
}
if(!FP.game?.createRuntime)throw Error('Incomplete game entry');
module.exports=FP.game;
