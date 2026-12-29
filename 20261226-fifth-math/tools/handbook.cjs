'use strict';
// Development-only publishing step. The exported HTML itself has no CDN,
// network, MathJax, server, or package dependency.
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const base = path.resolve(__dirname,'..');
const dest = path.join(base,'handbook');
const check = process.argv.includes('--check');
const volumes = [
  ['foundations','数学基础'], ['mechanisms','五个专题'], ['tiling','正镶嵌与迷宫'],
  ['quotient','八边形商面'], ['collision','求交与碰撞'], ['api','接口手册'], ['integration','接入指南'],
  ['audit','独立审查'], ['validation','验证指南']
];
const file = (name, data) => {
  const full=path.join(dest,name);
  if(check) {
    const current = fs.readFileSync(full,'utf8').replace(/\r\n/g,'\n');
    if(current!==data) throw new Error(name+' differs from current sources. Rebuild handbook');
  } else fs.writeFileSync(full,data);
};
const clean=html=>html.replace(/<annotation [^>]+>[\s\S]*?<\/annotation>/g,'')
  .replace(/<msup><mi>H<\/mi><mn>2<\/mn><\/msup>/g,'H²')
  .replace(/<[^>]*>/g,'').replaceAll('&#8289;','').trim();
const pageNumber=i=>String(i+1).padStart(2,'0');
function article(i) {
  const [key,title]=volumes[i];
  const md=path.join(base,'docs',key+'.md');
  const args=['--from=markdown+tex_math_dollars+tex_math_single_backslash-smart',
    '--to=html5','--math-method=mathml','--wrap=none','--syntax-highlighting=none',md];
  const res=spawnSync('pandoc',args,{encoding:'utf8',maxBuffer:8*1024*1024,windowsHide:true});
  if(res.error) throw res.error;
  if(res.status || res.stderr) throw new Error(key+': '+res.stderr);
  let body=res.stdout.replace(/\r\n/g,'\n')
    .replace(/href="([\w-]+)\.md([#"])/g,'href="$1.html$2')
    .replace(/<colgroup>[\s\S]*?<\/colgroup>/g,'')
    .replace(/<table\b[^>]*>/g,'<div class="table-scroll"><table>')
    .replace(/<\/table>/g,'</table></div>')
    .replace(/<math display="block"[\s\S]*?<\/math>/g,m=>' <span class="equation">'+m+'</span> ')
    .replace(/<math display="inline"[\s\S]*?<\/math>/g,m=>'<span class="math-inline">'+m+'</span>')
    .replace(/<a href="https?:/g, m => m.replace('<a ','<a rel="noreferrer" '));
  const toc=[];
  for(const m of body.matchAll(/<h([23]) id="([^"]+)">([\s\S]*?)<\/h\1>/g)) {
    const label=clean(m[3]);
    const link=`<a href="#${m[2]}">${label}</a>`;
    if(m[1]==='2') toc.push({link,children:[]});
    else if(toc.length) toc.at(-1).children.push(link);
  }
  const index=toc.map(r=>`<li>${r.link}${r.children.length?'<div>'+r.children.join('')+'</div>':''}</li>`).join('\n');
  const more=volumes.map(([id,name],j)=>`<a href="${id}.html"${i===j?' aria-current="page"':''}>${name}</a>`).join('\n');
  const prev=i?`<a href="${volumes[i-1][0]}.html">← ${volumes[i-1][1]}</a>`:'<a href="../index.html">← 目录</a>';
  const next=i<volumes.length-1?`<a href="${volumes[i+1][0]}.html">${volumes[i+1][1]} →</a>`:'<a href="../index.html">返回目录 ↑</a>';
  const html=`<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${title} · 第五条公设</title>
  <link rel="stylesheet" href="reader.css">
  <script defer src="reader.js"></script>
</head>
<body class="reader" id="top">
  <a class="skip" href="#article">跳到正文</a>
  <header>
    <a class="home" href="../index.html"><img alt="" width="28" height="28" src="seal.svg">第五条公设</a>
    <span class="series">GEOMETRY　/　${pageNumber(i)}　${title}</span>
    <a href="../examples/lab.html">几何实验台 ↗</a>
  </header>
  <div class="library">
    <nav class="volume" aria-label="手册分册">${more}</nav>
    <div class="layout">
      <aside>
        <details open id="navigation">
          <summary>本篇目录</summary>
          <nav aria-label="本篇目录"><ol>${index}</ol></nav>
        </details>
        <div class="source"><a href="../docs/${key}.md">Markdown 原稿 ↗</a></div>
      </aside>
      <main id="article">
        <article>${body}</article>
        <footer>${prev}<a href="#top">回到顶部</a>${next}</footer>
      </main>
    </div>
  </div>
</body>
</html>
`;
  file(key+'.html',html);
  console.log(key, (body.match(/<math /g)||[]).length+' formulae',toc.length+' chapters');
}

function makePlate() {
  const g=require('../geometry.js');
  const {arc}=require('../examples/lab.js');
  const t=g.createTiling({p:5,q:4});
  const cover=t.cover(t.root,g.origin,3.7);
  const coords=p=>(290+252*p.x).toFixed(4)+' '+(290-252*p.y).toFixed(4);
  const line=(v,closed=true)=>'M'+coords(v[0])+' '+v.map((p,i)=>!closed&&i===v.length-1?'':arc(p,v[(i+1)%v.length],'poincare')).join(' ')+(closed?'Z':'');
  const ring=g.regularForHolonomy(g.origin,5,-Math.PI/2,-Math.PI/2).vertices;
  const inner=t.vertices;
  const chosen=[0,1,1,0].reduce((a,i)=>a.concat(t.neighbor(a.at(-1),i).id),[t.root]);
  const centers=chosen.map(id=>cover.find(room=>room.id===id).transform.point);
  const cells=cover.map(room=>{
    const v=inner.map(p=>g.apply(room.transform,p));
    const tint=chosen.includes(room.id)?'#bee2d6':room.depth%2?'#f9f8f0':'#e9efe5';
    return `<path d="${line(v)}" fill="${tint}"/>`;
  });
  const ticks=Array.from({length:72},(_,i)=>{
    const a=i*Math.PI/36;
    const pt=r=>coords({x:r*Math.cos(a),y:r*Math.sin(a)});
    return `<path d="M${pt(1.014)}L${pt(i%6===0?1.058:1.032)}"/>`;
  });
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="16 16 548 548" role="img" aria-label="正五边形镶嵌中的四室闭路">
<circle cx="290" cy="290" r="252" fill="#edf1e8" stroke="#153a37" stroke-width="1.5"/>
<g stroke="#638b82" stroke-width="0.85" stroke-linejoin="round">
${cells.join('\n')}
</g>
<g stroke="#436e65" stroke-width="1">${ticks.join('')}</g>
<path d="${line(centers,false)}" stroke="#a74121" stroke-linejoin="round" stroke-width="3.5" fill="#cd6d38" fill-opacity=".12"/>
${centers.slice(0,-1).map(p=>`<circle cx="${290+252*p.x}" cy="${290-252*p.y}" r="5" fill="#a74121" stroke="#fcfbf6" stroke-width="1.7"/>`).join('\n')}
</svg>
`;
  file('plate.svg',svg);
  file('seal.svg',`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 580 580">
<circle cx="290" cy="290" r="267" fill="none" stroke="#183635" stroke-width="29"/>
<path d="${line(ring)}" fill="none" stroke="#183635" stroke-width="27" transform="translate(-58 -58) scale(1.2)"/>
<circle cx="290" cy="290" r="34" fill="#183635"/>
</svg>
`);
  console.log('plate.svg',cover.length+' cells');
}
if(!check) fs.mkdirSync(dest,{recursive:true});
volumes.forEach((_,i)=>article(i));
makePlate();
