'use strict';
// Optional loopback-only preview; the manual and examples work from file:// too.
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const root = path.resolve(__dirname,'..');
const types = {'.html':'text/html','.css':'text/css','.js':'text/javascript',
  '.cjs':'text/plain','.svg':'image/svg+xml','.md':'text/plain','.ts':'text/plain'};
const names = new Map();
for(const dir of ['','examples','handbook','docs','tests','tools','src']) {
  for(const f of fs.readdirSync(path.join(root,dir),{withFileTypes:true})) {
    if(f.isFile() && /^[a-z0-9][a-z0-9.-]*$/i.test(f.name) && types[path.extname(f.name)]) {
      const key = '/'+(dir ? dir+'/' : '')+f.name;
      names.set(key,path.join(root,dir,f.name));
    }
  }
}
const server = http.createServer((req,res)=>{
  const site='127.0.0.1:'+server.address().port;
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Cross-Origin-Resource-Policy','same-origin');
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'");
  const send=(status,text,type='text/plain')=>{
    res.writeHead(status,{'Content-Type':type+'; charset=utf-8'});
    res.end(text);
  };
  if(req.headers.host!==site || !['GET','HEAD'].includes(req.method)) return send(403,'Forbidden');
  const key = req.url.split('?')[0];
  if(key==='/tests/') return send(200,'<!doctype html><meta charset="utf-8"><title>FP.geometry tests</title>'+
    Array.from(names.keys()).filter(k=>k.startsWith('/tests/')).sort()
      .map(k=>'<p><a href="'+k+'">'+k+'</a></p>').join(''),'text/html');
  const file = names.get(key==='/' ? '/index.html' : key);
  if (!file) return send(404,'Not found');
  fs.readFile(file,(err,data)=>err?send(404,'Not found'):send(200,data,types[path.extname(file)]));
});
server.listen(0,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port+'/'));
process.on('SIGINT',()=>server.close());
