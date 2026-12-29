// A disposable, headless Edge / Chromium instance only. Never uses an existing tab,
// a system browser profile, a fixed debugging port, a browser driver or a package.
'use strict';
const {spawn}=require('node:child_process');
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {pathToFileURL}=require('node:url');
const {once}=require('node:events');
const {setTimeout:delay}=require('node:timers/promises');
const {server}=require('./serve.cjs');
const root=path.resolve(__dirname,'..');
const output=path.join(root,'review');
const executables=[
  process.env.FP_BROWSER,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  '/usr/bin/chromium','/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
];
async function withPage(callback,{file=true,entry='index.html',width=1280,height=720,software=false,downloads=false,extra=[]}={}) {
  if(!['index.html','play.html','supplement.html'].includes(entry))throw Error('Only game entries are supported.');
  const sha256=entry!=='index.html'?createHash('sha256').update(fs.readFileSync(path.join(root,entry))).digest('hex'):undefined;
  const browser=executables.find(p=>p&&fs.existsSync(p));
  if(!browser)throw Error('Set FP_BROWSER to a Chromium or Microsoft Edge executable.');
  const profile=fs.mkdtempSync(path.join(root,'.headless-'));
  const args=['--headless=new','--no-first-run','--no-default-browser-check','--disable-background-networking',
    '--disable-sync','--disable-extensions','--mute-audio','--remote-debugging-port=0','--remote-debugging-address=127.0.0.1',
    '--user-data-dir='+profile,'--window-size='+width+','+height,'--force-device-scale-factor=1',
    ...extra,'about:blank'];
  const proc=spawn(browser,args,{windowsHide:true,stdio:['ignore','ignore','pipe']});
  let diag='',sock,serverInstance,exited=false,closing=false;
  const done=once(proc,'exit').then(()=>{exited=true;});
  proc.stderr.on('data',c=>{diag=(diag+c.toString()).slice(-3500);});
  const log=[];
  let send;
  try {
    const start=Date.now();
    const portFile=path.join(profile,'DevToolsActivePort');
    while(!fs.existsSync(portFile)){
      if(Date.now()-start>9500)throw Error('Unable to start headless browser. Exit '+proc.exitCode+' '+JSON.stringify(fs.readdirSync(profile))+' '+diag);
      await delay(45);
    }
    const port=Number(fs.readFileSync(portFile,'utf8').split('\n')[0]);
    if(!(port>0&&port<65536))throw Error('Unexpected isolated port');
    const endpoint='http://127.0.0.1:'+port;
    const meta=await (await fetch(endpoint+'/json/version')).json();
    const targets=await (await fetch(endpoint+'/json/list')).json();
    const target=targets.find(tab=>tab.type==='page'&&tab.url==='about:blank')||targets.find(tab=>tab.type==='page');
    if(!target)throw Error('Missing isolated page');
    const ws=new URL(target.webSocketDebuggerUrl);
    if(ws.hostname!=='127.0.0.1'||Number(ws.port)!==port)throw Error('Expected local browser');
    sock=new WebSocket(ws);
    await new Promise((resolve,reject)=>{sock.onopen=resolve;sock.onerror=reject;});
    const waiting=new Map(),delays=[];
    const expired=message=>{
      for(const h of waiting.values()){clearTimeout(h.timer);h.reject(Error(message));}
      waiting.clear();
    };
    sock.onclose=()=>expired('Test page connection closed');
    let seq=0;
    sock.onmessage=ev=>{
      const msg=JSON.parse(ev.data),handler=waiting.get(msg.id);
      if(handler){
        waiting.delete(msg.id);
        clearTimeout(handler.timer);
        const ms=Date.now()-handler.t0;
        if(ms>1500)delays.push({method:handler.method,ms});
        if(msg.error)handler.reject(Error(msg.error.message));
        else handler.resolve(msg.result);
      }else if(!closing&&(msg.method==='Inspector.targetCrashed'||msg.method==='Inspector.detached')){
        const why=msg.method+' '+(msg.params?.reason||'');
        log.push(why);expired(why);
      }else if(msg.method==='Runtime.exceptionThrown')log.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
      else if(msg.method==='Runtime.consoleAPICalled'&&msg.params.type==='error')log.push(msg.params.args.map(a=>a.description||a.value).join(' '));
      else if(msg.method==='Log.entryAdded'&&msg.params.entry.level==='error')log.push(msg.params.entry.text+' '+(msg.params.entry.url||''));
    };
    send=(method,params={})=>new Promise((resolve,reject)=>{
      const id=++seq;
      if(sock.readyState!==1)throw Error('Test page unavailable for '+method);
      const t0=Date.now();
      const timer=setTimeout(()=>{waiting.delete(id);reject(Error(method+' timed out after '+(Date.now()-t0)+' ms: '+
        (params.expression?.slice(0,85)||params.type||'')+'; browser open='+(!exited)));},35000);
      waiting.set(id,{resolve,reject,timer,method,t0});
      sock.send(JSON.stringify({method,params,id}));
    });
    await send('Page.enable');await send('Runtime.enable');await send('Log.enable');await send('Inspector.enable');
    const resize=async(width,height,dpr=1)=>send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:dpr,mobile:false});
    await resize(width,height);
    async function js(expression){
      const result=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,userGesture:true});
      if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description||result.exceptionDetails.text);
      return result.result.value;
    }
    const wait=async(expression,timeout=6000)=>{
      const stamp=Date.now();
      do {
        if(await js(expression))return;
        if(log.length)throw Error(log.join('\n'));
        await delay(40);
      }while(Date.now()-stamp<timeout);
      throw Error('Timed out waiting for '+expression+' at '+JSON.stringify(await js('document.body.innerText.slice(0,600)')));
    };
    const click=async selector=>{
      const rect=await js('(()=>{const n=Array.from(document.querySelectorAll('+JSON.stringify(selector)+')).find(e=>e.getClientRects().length&&!e.disabled&&!e.closest("[inert]"));if(!n)return null;n.scrollIntoView({block:"nearest"});const r=n.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()');
      if(!rect)throw Error('Cannot click '+selector+' at '+await js('document.body.innerText.slice(0,650)'));
      await send('Input.dispatchMouseEvent',{...rect,type:'mouseMoved'});
      for(const type of ['mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{...rect,type,button:'left',clickCount:1});
    };
    const action=id=>click('[data-action="'+id+'"]');
    const key=async(code,hold=0)=>{
      const name=code.replace(/^(Key|Digit)/,'');
      const k=code==='Space'?' ':name.length===1?name.toLowerCase():name;
      const windowsVirtualKeyCode=({Enter:13,Space:32,Escape:27,Tab:9,ArrowUp:38,ArrowDown:40,ArrowRight:39,ArrowLeft:37,
        PageUp:33,PageDown:34,Home:36,End:35,ShiftLeft:16})[code]||name.charCodeAt(0);
      const data={code,key:k,windowsVirtualKeyCode};
      await send('Input.dispatchKeyEvent',{...data,type:'keyDown',text:code==='Enter'?'\r':k.length===1?k:''});
      if(hold)await delay(hold);
      await send('Input.dispatchKeyEvent',{...data,type:'keyUp'});
    };
    async function image(name){
      if(!/^[\w-]+$/.test(name))throw Error('Expected a local review basename');
      fs.mkdirSync(output,{recursive:true});
      const data=await send('Page.captureScreenshot',{format:'png',fromSurface:true});
      fs.writeFileSync(path.join(output,name+'.png'),Buffer.from(data.data,'base64'));
    }
    if(software){
      await send('Page.addScriptToEvaluateOnNewDocument',{source:
        "if(location.protocol!=='about:')addEventListener('DOMContentLoaded',()=>{}, {once:true});"+
        "if(location.protocol!=='about:'){const c=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'?null:c.call(this,type,...args)}}"
      });
    }
    let url=pathToFileURL(path.join(root,entry)).href;
    if(!file){
      serverInstance=server();serverInstance.listen(0,'127.0.0.1');await once(serverInstance,'listening');
      url='http://127.0.0.1:'+serverInstance.address().port+'/'+entry;
    }
    await send('Page.navigate',{url});
    await wait(entry==='supplement.html'?'document.readyState==="complete" && !!document.querySelector("#stamp")?.textContent':'document.readyState==="complete" && !!globalThis.FP?.game?.running',9500);
    const status=()=>js('FP.game.running.diagnostics()');
    let downloadPath=null;
    if(downloads){
      downloadPath=path.join(profile,'FP-Downloads');
      fs.mkdirSync(downloadPath);
      await send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath});
    }
    return await callback({js,send,click,action,key,image,resize,log,wait,status,url,version:meta.Browser,delay,delays,downloadPath,entry,sha256});
  } finally {
    closing=true;
    if(sock?.readyState===1){
      const closed = new Promise(r=>{sock.onclose=r;});
      try{sock.send(JSON.stringify({id:0,method:'Browser.close'}));}catch{}
      await Promise.race([closed,delay(1100)]);
      sock.close();
      await delay(450);
    }
    if(serverInstance)serverInstance.close();
    if(!exited){
      await Promise.race([done,delay(1200,undefined,{ref:false})]);
      if(!exited){proc.kill();await done;}
    }
    // Only this process's uniquely allocated directory inside the D workspace.
    if(path.dirname(profile)===root && /^\.headless-[\w-]+$/.test(path.basename(profile)) &&
       fs.realpathSync(profile)===path.join(fs.realpathSync(root),path.basename(profile))){
      try{fs.rmSync(profile,{recursive:true,maxRetries:5,retryDelay:180});}
      catch(e){console.warn('Profile cleanup delayed:',e.code,path.basename(profile));}
    }
  }
}
module.exports={withPage};
if(require.main===module)withPage(async page=>{
  const {action,image,delay,version,status,log,key,wait,js}=page;
  console.log('Browser',version);
  await delay(200);
  console.log('Selected',await js('document.querySelector(".selected")?.textContent'));
  await image('title');
  await action('new');await delay(240);await image('intro');
  await action('enter');await wait("FP.game.running.diagnostics().mode==='play'");
  await delay(360);console.log('First field',await status());
  await image(process.argv.includes('--software')?'field-software':'field-native');
  await key('Tab');await delay(220);await image('instrument');
  console.log('Observer',(await status()).mode);
  if(log.length)throw Error(log.join('\n'));
},{software:process.argv.includes('--software'),entry:process.argv.includes('--single')?'play.html':'index.html'})
  .catch(e=>{console.error(e);process.exitCode=1;});
