// Chromium CLI harness. Temporary isolated profile, loopback only, no npm dependency.
import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {existsSync,mkdtempSync,readFileSync,realpathSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve,dirname,basename} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {examples} from './examples.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const browser=[process.env.FP_BROWSER,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/chromium','/usr/bin/google-chrome','/usr/bin/chromium-browser'].find(x=>x && existsSync(x));
if (!browser) throw new Error('Set FP_BROWSER to a local Chromium browser executable');
const opts=new URLSearchParams(process.argv.slice(2).filter(x=>!x.startsWith('--')).join('&'));
const standalone=process.argv.includes('--demo');
const workbench=process.argv.includes('--assets');
const portable=process.argv.includes('--portable');
const bundle='THE_FIFTH_POSTULATE.html';
if (portable && workbench) opts.set('assets','1');
const layout=process.argv.includes('--layout');
const docs=process.argv.includes('--examples')?examples():null;
const localFile=process.argv.includes('--file');
const paths=new Set([bundle,'index.html','renderer.js','tests/browser.html','tests/browser.js','tests/report.js',
  'assets.html','demo/bench.css','demo/bench.js','tests/bench-check.js',
  'tests/layout.html','tests/layout.js','tests/gpu-doors.js','tests/gpu-lines.js',
  'tests/gpu-cases.js','tests/gpu-air.js','tests/gpu-light.js','tests/gpu-post.js','tests/profile.js',
  'tests/inspect.js','tests/frame-pump.js','demo/style.css','demo/scene.js','demo/laboratory.js','demo/app.js']);
const types={html:'text/html',js:'text/javascript',css:'text/css'};
let result=null,reportReady;
const posted=new Promise(resolve=>{reportReady=resolve;});
const visits=[];
const asyncTest=opts.has('lifecycle') || opts.has('profile');
const timeoutMs=asyncTest?65000:19000;
const gates=new Set();
function releaseGates() {
  for (const res of gates) res.writeHead(204).end();
  gates.clear();
}
// Edge on Windows may exit successfully but mute --dump-dom stdout. Use only
// an ephemeral loopback origin, with an explicit whitelist of project files.
const server=createServer((req,res)=>{
  const path=req.url.split('?')[0].slice(1);
  visits.push(req.method+' /'+path+' '+(req.headers.origin??''));
  if (req.method==='POST' && path==='result' && req.headers.origin===origin) {
    const chunks=[];let total=0;
    req.on('data',b=>{total+=b.length;if (total<20000000) chunks.push(b);else req.destroy();});
    req.on('end',()=>{
      try {
        result=JSON.parse(Buffer.concat(chunks).toString());
        res.writeHead(204).end();releaseGates();reportReady();
      }
      catch {res.writeHead(400).end();}
    });
  } else if (docs && req.method==='GET' && (path==='tests/examples.html' || path==='tests/examples.js')) {
    const ext=path.split('.').pop();
    res.writeHead(200,{'Content-Type':types[ext]+'; charset=utf-8','Cache-Control':'no-store'});
    res.end(docs[ext]);
  } else if (asyncTest && req.method==='GET' && path==='wait-for-result') {
    // dump-dom finishes as soon as window.onload fires. Keep a single pending
    // local image while the event loop services WebGL query / context events.
    if (result) return res.writeHead(204).end();
    gates.add(res);
    const alarm=setTimeout(()=>releaseGates(),timeoutMs-1000);
    res.once('close',()=>{clearTimeout(alarm);gates.delete(res);});
  } else if (req.method==='GET' && paths.has(path) && existsSync(join(root,path))) {
    const type=types[path.split('.').pop()];
    res.writeHead(200,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store'});
    if ((path==='assets.html' || path===bundle) && workbench) {
      const html=readFileSync(join(root,path),'utf8')
        .replace('</head>','<script src="tests/frame-pump.js"></script><script defer src="tests/report.js"></script>'+
          '<script defer src="tests/bench-check.js"></script></head>');
      res.end(html);
    } else if ((path==='index.html' || path===bundle) && standalone) {
      let html=readFileSync(join(root,path),'utf8');
      if (opts.has('exercise')) html=html.replace('</head>','<script src="tests/frame-pump.js"></script></head>');
      res.end(html.replace('</body>','<script src="tests/report.js"></script><script src="tests/inspect.js"></script></body>'));
    } else if (path==='tests/browser.html' && asyncTest) {
      const html=readFileSync(join(root,path),'utf8');
      res.end(html.replace('<h1>','<img hidden alt="" src="/wait-for-result"><h1>'));
    } else res.end(readFileSync(join(root,path)));
  } else res.writeHead(404).end();
});
if (!localFile) await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve));
const origin=localFile?'':'http://127.0.0.1:'+server.address().port;
const entry=portable?bundle:docs?'tests/examples.html':layout?'tests/layout.html':workbench?'assets.html':localFile||standalone?'index.html':'tests/browser.html';
const file=localFile?pathToFileURL(join(root,entry)):new URL('/'+entry,origin);
if (!localFile) opts.set('report','local');
file.search=opts;
const tmp=realpathSync(tmpdir());
const profile=mkdtempSync(join(tmp,'fp-webgl-'));
const p=realpathSync(profile);
try {
  const size=[Number(opts.get('vw')||960),Number(opts.get('vh')||600)];
  if (size.some(n=>!Number.isInteger(n) || n<240 || n>3200)) throw new Error('Invalid viewport');
  const args=['--headless=new','--no-first-run','--no-default-browser-check','--disable-background-networking',
    '--disable-extensions','--disable-component-update','--disable-sync','--disable-default-apps',
    '--user-data-dir='+p,'--window-size='+size.join(','),'--dump-dom'];
  if (process.argv.includes('--software')) args.push('--use-angle=swiftshader');
  const screenshot=process.argv.includes('--screenshot') || localFile;
  const shot=join(p,'capture.png');
  if (screenshot) args.push('--screenshot='+shot);
  args.push(file.href);
  const proc=spawn(browser,args,{windowsHide:true,timeout:Math.max(45000,timeoutMs+3000),stdio:['ignore','ignore','pipe']});
  let err='';
  proc.stderr.on('data',x=>{err=(err+x).slice(-3500);});
  const status=await new Promise((resolve,reject)=>proc.once('error',reject).once('close',resolve));
  if (!status && !result && !localFile) {
    const timeout=new Promise(resolve=>setTimeout(resolve,timeoutMs).unref());
    await Promise.race([posted,timeout]);
  }
  if (screenshot) {
    for (let i=0;i<112 && !existsSync(shot);i++) await new Promise(resolve=>setTimeout(resolve,100));
    if (!existsSync(shot)) throw new Error('Missing screenshot');
    const name=opts.get('ui') ?? 'browser-ui';
    if (!/^[a-zA-Z0-9_-]{1,60}$/.test(name)) throw new Error('Bad screenshot name');
    const dest=join(root,'tests',name+'.png');
    writeFileSync(dest,readFileSync(shot));
    if (localFile) result={text:'PASS · file screenshot saved for visual inspection'};
    console.log(dest);
  }
  if (!result || status || process.argv.includes('--verbose')) console.log('Chromium',status,err,visits);
  const report=result?.text ?? '';
  if (report.startsWith('PASS ') && opts.has('record')) {
    const name=opts.get('record');
    if (!/^[a-zA-Z0-9_-]{1,60}$/.test(name)) throw new Error('record must be a simple basename');
    const dest=resolve(root,'tests',name+'.json');
    const data=JSON.parse(report.slice(5));
    writeFileSync(dest,JSON.stringify(data,null,2)+'\n');
    console.log(dest);
  }
  console.log(report.slice(0,opts.has('profile')?12000:8000));
  const image=result?.image?.match(/^data:image\/png;base64,([A-Za-z0-9+/=]+)$/);
  if (image && opts.has('image')) {
    const name=opts.get('image');
    if (!/^[a-zA-Z0-9_-]{1,60}$/.test(name)) throw new Error('image must be a simple basename');
    const dest=resolve(root,'tests',name+'.png');
    writeFileSync(dest,Buffer.from(image[1],'base64'));
    console.log(dest);
  }
  if (!report.startsWith('PASS')) {
    if (!report) console.error('No report from the isolated test page.');
    process.exitCode=1;
  }
} catch (e) {
  console.error(String(e.message).slice(0,1500),String(e.stderr ?? '').slice(-1800));process.exitCode=1;
} finally {
  if (!localFile) {releaseGates();server.close();server.closeAllConnections();}
  // Remove only the empty-session profile freshly made by this invocation.
  if (dirname(p)===tmp && /^fp-webgl-[A-Za-z0-9]{6}$/.test(basename(p)) && realpathSync(profile)===p) {
    for (let i=0;i<6;i++) {
      try { rmSync(p,{recursive:true,force:true}); break; }
      catch (err) {
        if (i===5) console.warn('Chromium left temporary data at '+p+' ('+err.code+')');
        else await new Promise(resolve=>setTimeout(resolve,100*(i+1)));
      }
    }
  }
}
