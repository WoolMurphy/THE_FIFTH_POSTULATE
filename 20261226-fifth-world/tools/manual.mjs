// 回水岭制作图册的构建期排版器。只处理本项目使用的 Markdown 子集。
// 代码、公式和链接先单独提取，正文始终转义，不直接嵌入作者 HTML。
import {posix as path} from 'node:path';
import {mathML} from './math.mjs';
export const escapeHTML=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;')
  .replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const esc=escapeHTML;
const protectedTokens=/\x60[^\x60\n]+\x60|\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\$[^$\n]+\$|\\\([\s\S]+?\\\)|\[[^\]\n]+\]\((?:[^\s()]+|\([^()\s]*\))+\)/g;
const section=(tag,text)=>'<'+tag+'>'+text+'</'+tag+'>';
const isExternal=u=>/^https?:\/\//i.test(u);
function resolveLink(file,href) {
  if(isExternal(href)) return href;
  if(href.startsWith('#')) return '#book/'+path.basename(file,'.md');
  if(/^[a-z]+:|^\/|\\|\.\.\/\.\.\//i.test(href)) throw new Error(file+' 不支持的链接 '+href);
  const dest=path.normalize(path.join(path.dirname(file),href));
  if(dest.startsWith('..')) throw new Error(file+' 交付范围之外的链接 '+href);
  if(dest.endsWith('.md')) return '#book/'+path.basename(dest,'.md');
  if(dest==='ATLAS.html') return '#plan/r4';
  return dest;
}
export function renderManual(file,source) {
  const key=path.basename(file,'.md'),index=[],links=[],parts=[];
  const hold=html=>'\uE000'+(parts.push(html)-1)+'\uE001';
  const restore=s=>s.replace(/\uE000(\d+)\uE001/g,(_,n)=>parts[+n]);
  let count=0,title='',chapter=0;
  function protect(s) {
    return s.replace(protectedTokens,token=>{
      if(token.startsWith('\x60'))return hold(section('code',esc(token.slice(1,-1))));
      if(token.startsWith('[')) {
        const split=token.indexOf(']('),url=resolveLink(file,token.slice(split+2,-1));
        links.push(url);
        const attrs=url.startsWith('#')?'':' target="_blank" rel="noopener noreferrer"';
        const label=token.slice(1,split).replaceAll('\x60','');
        return hold('<a href="'+esc(url)+'"'+attrs+'>'+esc(label)+'</a>');
      }
      const display=token.startsWith('$$')||token.startsWith('\\['),len=token.startsWith('$')&&!display?1:2;
      count++;
      const src=token.slice(len,-len).trim();
      let body;
      try {body=mathML(src,display);} catch (err) {throw new Error(file+' 公式 '+src+' · '+err.message);}
      return hold(display?'<span class="display-math">'+body+'</span>':body);
    });
  }
  const inline=s=>restore(esc(s.trim()).replace(/\*\*([^*]+?)\*\*/g,'<strong>$1</strong>')
    .replace(/(^|[\s，。])\*([^*]+)\*/g,'$1<em>$2</em>'));
  let raw=source.replace(/\r\n?/g,'\n').trimEnd();
  raw=raw.replace(/^\x60{3}([^\n]*)\n([\s\S]*?)^\x60{3}\s*$/gm,(_,lang,code)=>{
    const label=lang.trim();
    return '\n\n'+hold('<pre data-lang="'+esc(label)+'"><code>'+esc(code.trimEnd())+'</code></pre>')+'\n\n';
  });
  const lines=protect(raw).split('\n'),html=[];
  function head(h,content) {
    const name=restore(content).replace(/<[^>]+>/g,'').replaceAll('*','').trim();
    if(h===1&&!title) title=name;
    const code=name.match(/^([MS][0-7]|L\d{2})(?:\s|　|$)/)?.[1];
    const label=key==='CHAPTERS'&&h===2?'ch'+chapter++:code??'s'+index.length;
    const id=index.some(entry=>entry.id===label)?'s'+index.length:label;
    index.push({h,id,name});
    html.push('<h'+h+' id="'+key+'-'+id+'">'+inline(content)+'</h'+h+'>');
  }
  const fields=s=>s.trim().replace(/^\||\|$/g,'').split('|');
  const row=(s,tag)=>'<tr>'+fields(s).map(v=>section(tag,inline(v))).join('')+'</tr>';
  const divider=s=>/^\s*\|?\s*:?-{2,}:?\s*\|/.test(s??'');
  const begins=i=>/^(?:\s*$|#{1,5} |>\s?|[-+] |\d+\. |-{3,}\s*$|\uE000\d+\uE001$)/.test(lines[i])
    ||(lines[i]?.startsWith('|')&&divider(lines[i+1]));
  for(let i=0;i<lines.length;) {
    let s=lines[i++];
    if(!s.trim())continue;
    if(/^\uE000\d+\uE001$/.test(s)) {html.push(restore(s));continue;}
    const h=s.match(/^(#{1,5}) (.+)$/);
    if(h){head(h[1].length,h[2]);continue;}
    if(/^---+$/.test(s)){html.push('<hr>');continue;}
    if(s.startsWith('|')&&divider(lines[i])) {
      const n=fields(s).length;
      let str='<div class="table"><table><thead>'+row(s,'th')+'</thead><tbody>';
      i++;
      while(i<lines.length&&lines[i].startsWith('|')) {
        const r=lines[i++];
        if(fields(r).length!==n) throw new Error(file+' 表格列数 '+i+' '+restore(r).slice(0,140));
        str+=row(r,'td');
      }
      html.push(str+'</tbody></table></div>');continue;
    }
    if(/^>/.test(s)) {
      const quotes=[s];
      while(i<lines.length&&/^>/.test(lines[i]))quotes.push(lines[i++]);
      html.push(section('blockquote',quotes.map(q=>inline(q.slice(1))).join('<br>')));continue;
    }
    if(/^[-+] |^\d+\. /.test(s)) {
      const tag=/^\d/.test(s)?'ol':'ul';
      const match=tag==='ol'?/^\d+\. /:/^[-+] /;
      const items=[s];
      while(i<lines.length&&match.test(lines[i]))items.push(lines[i++]);
      html.push(section(tag,items.map(x=>section('li',inline(x.replace(match,'')))).join('')));continue;
    }
    const paragraphs=[s];
    while(i<lines.length&&!begins(i))paragraphs.push(lines[i++]);
    html.push(section('p',paragraphs.map(x=>inline(x)).join('<br>')));
  }
  const content=html.join('\n');
  if(content.includes('\uE000'))throw new Error('未还原的排版记号 '+file);
  if(!title)throw new Error('缺少卷名 '+file);
  return {file,key,title,index,links,count,content};
}
