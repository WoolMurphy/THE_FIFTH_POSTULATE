// Optional stable origin for local storage. No installations or directory listings.
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root=path.resolve(__dirname,'..');
const staticFile=/^\/(?:(?:src|vendor)\/[a-z\d-]+\.js|styles\/[a-z\d-]+\.css|index\.html|play\.html|supplement\.html)$/;
function server() {
  return http.createServer((req,res)=>{
    const pathname=req.url.split('?')[0];
    const file=pathname==='/'?'/index.html':pathname;
    if(!['GET','HEAD'].includes(req.method)||!staticFile.test(file)) {
      res.writeHead(404);res.end();return;
    }
    const type=file.endsWith('.html')?'text/html':file.endsWith('.css')?'text/css':'text/javascript';
    fs.readFile(path.join(root,file.slice(1)),(error,data)=>{
      if(error){res.writeHead(404);res.end();return;}
      res.writeHead(200,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store',
        'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});
      res.end(req.method==='HEAD'?undefined:data);
    });
  });
}
if(require.main===module){
  const port=Number(process.argv[2]||8617);
  const s=server();
  s.on('error',e=>{console.error('启动失败 · '+e.message);process.exitCode=1;});
  s.listen(port,'127.0.0.1',()=>console.log('第五条公设　http://127.0.0.1:'+s.address().port+'/　按 Ctrl+C 关闭。'));
}
module.exports={server};
