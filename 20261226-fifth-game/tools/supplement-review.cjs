'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {withPage}=require('./browser.cjs');
async function run({js,send,log,delay,click,image,key,wait,resize,entry,version,sha256,downloadPath}){
  const report={entry,version,sha256,errors:log,sizes:[]};
  const txt=id=>js('document.getElementById('+JSON.stringify(id)+').textContent');
  const act=name=>click('[data-act="'+name+'"]');
  const use=async(...steps)=>{for(const a of steps)await act(a);};
  const earned=()=>txt('stamp');
  const checkSizes=async id=>{
    for(const [w,h] of [[1280,800],[800,600],[640,360],[390,844],[320,460]]){
      await resize(w,h);await delay(55);
      const values=await js('(()=>{const q=document.getElementById("graph"),r=q.getBoundingClientRect();'+
        'return {canvas:r.width,overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,'+
        'cuts:[...document.querySelectorAll("button")].filter(e=>e.scrollWidth>e.clientWidth+1).length};})()');
      assert.ok(values.overflow===0&&values.cuts===0&&values.canvas>200,JSON.stringify({w,h,values}));
      report.sizes.push({id,w,h,...values});
      if(w===390)await image(id+'-narrow');
    }
    await resize(1280,800);await js('scrollTo(0,0)');
  };
  assert.equal(await txt('name'),'两边吊运');
  await act('check');assert.match(await txt('answer'),/同一道口/);
  await key('KeyH');assert.match(await txt('answer'),/提示/);
  await use('left-b','roll+5','roll+5');
  await checkSizes('hoist');await image('hoist');
  await use('roll+1','roll+1','roll+1','push+5','push+1','push+1','push+1');
  const before=await txt('readings');await act('cut');
  const after=await txt('readings');
  assert.notEqual(after,before);
  assert.deepEqual(after.match(/\d+\.\d{4}　贴线/g),['1.5597　贴线','1.5597　贴线']);
  assert.deepEqual(before.match(/\d+\.\d{4}　贴线/g),after.match(/\d+\.\d{4}　贴线/g));
  await act('check');assert.equal(await earned(),'验收合格');
  report.hoist=after;
  await act('reset');await key('KeyZ');assert.equal(await earned(),'验收合格');
  await key('Digit2');assert.equal(await txt('name'),'铆模');
  await use('mark','limit','check');assert.match(await txt('answer'),/共用远端/);
  await use('rail+1','check');assert.match(await txt('answer'),/溜走/);
  await use('reset','mark','rail+10','rail+10','rail+10');
  await checkSizes('rivet');await image('rivet');
  await use('rail+10','rail+10','rail+1','flip','check');
  assert.equal(await earned(),'验收合格');
  report.rivet=await txt('readings');
  await act('export');
  let file;
  for(let i=0;i<80&&!file;i++){file=fs.readdirSync(downloadPath).find(s=>/^FP-samples-\d+\.json$/.test(s));if(!file)await delay(55);}
  assert.ok(file);
  const data=fs.readFileSync(path.join(downloadPath,file),'utf8');
  assert.deepEqual(JSON.parse(data).rows.map(v=>v.first.at(-1)),['check','check']);
  const original=await js('performance.timeOrigin');
  await send('Page.reload');
  await wait('performance.timeOrigin!=='+original+'&&document.querySelector("#stamp")?.textContent==="验收合格"');
  assert.equal(await txt('name'),'铆模');
  assert.equal(await txt('readings'),report.rivet);
  await key('Digit1');await use('reset','restore');assert.equal(await earned(),'验收合格');
  assert.equal(await txt('readings'),report.hoist);
  assert.deepEqual(await js('Object.keys(localStorage)'),['the-fifth-postulate.supplement.1']);
  assert.deepEqual(log,[]);report.passed=true;
  fs.writeFileSync(path.resolve(__dirname,'../review/supplement.json'),JSON.stringify(report,null,2)+'\n');
  console.log('L17 and L18, both sides of ideal contact, paper seam, undo, reload, download, ten layouts passed.');
}
if(require.main===module)withPage(run,{entry:'supplement.html',width:1280,height:800,downloads:true})
  .catch(e=>{console.error(e);process.exitCode=1;});
