// 可选本机预览。直接双击 index.html 也能游玩。只把明确列名的本模块文件提供给回环地址。
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import {files,checkpoints} from '../tools/files.mjs';
const base=new URL('../',import.meta.url);
const routes=new Map(files.filter(p=>!p.startsWith('atlas/')).map(p=>['/'+p,new URL(p,base)]));
const mime={html:'text/html',css:'text/css',js:'text/javascript',mjs:'text/javascript',md:'text/plain',json:'application/json'};
const server=createServer(async(req,res)=>{
  if(req.url==='/') {res.writeHead(302,{Location:'/demo/index.html'});res.end();return;}
  if(req.url==='/examples/checkpoints/'&&['GET','HEAD'].includes(req.method)){
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','X-Content-Type-Options':'nosniff'});
    const body='<!doctype html><html lang="zh-Hans"><title>分章走查</title><h1>分章走查</h1>'+
      checkpoints.map(p=>'<p><a download href="/'+p+'">'+p.split('/').at(-1)+'</a></p>').join('')+'</html>';
    res.end(req.method==='HEAD'?undefined:body);return;
  }
  const route=(req.url||'').split('?')[0],file=routes.get(route);
  if(!file||!['GET','HEAD'].includes(req.method)) {res.writeHead(404);res.end();return;}
  try {
    const data=await readFile(file);
    res.writeHead(200,{'Content-Type':mime[route.split('.').pop()]+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
    res.end(req.method==='HEAD'?undefined:data);
  } catch {res.writeHead(404);res.end();}
});
server.listen(Number(process.argv[2]??41763),'127.0.0.1',()=>console.log('走查页 http://127.0.0.1:'+server.address().port+'/demo/index.html'));
process.stdin.on('data',data=>{if(String(data).trim()==='stop') {server.close();process.stdin.unref();}});
