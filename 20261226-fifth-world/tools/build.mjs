// node tools/build.mjs [--check]
// 仅使用 Node 内置模块。脚本顺序取自 index.mjs 并与演示页交叉校验。
// 产物不写入机器路径或时间。示例存档通过公开操作生成，绝不修改内部状态。
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import w from '../index.mjs';
import {complete,operate,travel} from '../tests/routes.mjs';
import {buildAtlas} from './atlas.mjs';

const root=new URL('../',import.meta.url);
const read=async name=>(await readFile(new URL(name,root),'utf8')).replace(/\r\n?/g,'\n').trimEnd()+'\n';
const json=data=>JSON.stringify(data,null,2)+'\n';
export async function buildAssets() {
  const modules=[...(await read('index.mjs')).matchAll(/^import '\.\/(src\/[\w-]+\.js)';$/gm)].map(t=>t[1]);
  assert.ok(modules.length>=10);
  const page=await read('demo/index.html');
  const paths=[...page.matchAll(/<script src="([^"]+)"><\/script>/g)].map(t=>t[1]);
  assert.deepEqual(paths.filter(t=>t.startsWith('../')).map(t=>t.slice(3)),modules);
  const fragments={};
  for(const path of paths) {
    assert.match(path,/^(?:\.\.\/src\/)?[a-z-]+\.js$/);
    const name=path.startsWith('../')?path.slice(3):'demo/'+path;
    const source=await read(name);
    assert.doesNotMatch(source,/<\/script/i,'脚本包含 HTML 结束标签 '+name);
    fragments[path]='// —— '+name+' ——\n'+source;
  }
  const css=await read('demo/style.css');
  assert.doesNotMatch(css,/<\/style/i);
  const banner='// FP.world '+w.version+' · '+w.id+' · 生成文件，修改请从 src/ 重建。\n';
  const single=banner+modules.map(p=>fragments['../'+p]).join('\n');
  const inline=page.replace('<link rel="stylesheet" href="style.css">',()=>'<style>\n'+css+'</style>')
    .replace(/<script src="([^"]+)"><\/script>/g,(_,path)=>'<script>\n'+fragments[path]+'</script>');
  assert.doesNotMatch(inline,/<script\s+src=|<link\s+rel="stylesheet"/i);
  const atlas={id:w.id,version:w.version,saveVersion:w.saveVersion,
    space:{floor:'Poincare open disk',curvature:-1,product:'H^2 x R',x:'right',y:'up',z:'height',
      angle:'radians CCW from +x',distance:'hyperbolic',charts:'local per room'},
    levels:w.levels,rooms:w.rooms,config:w.config,jobs:w.jobs,story:w.story,workshop:w.workshop.list,relayJob:w.relay.job};
  const assets=new Map([['PLAY.html',inline],['dist/fp-world.js',single],['dist/world.json',json(atlas)]]);
  const g=w.create();
  for(let i=0;i<8;i++) {
    assert.equal(g.view().chapter,i);
    assert.equal(g.view().done,false);
    assets.set('examples/checkpoints/r'+i+'.json',g.serialize()+'\n');
    complete(g,i);
    if(i===3) operate(g,'brake','fold');
    if(i===4) {
      const branch=w.load(g.serialize());
      operate(branch,'hatch','enter');operate(branch,'drive','enter');
      assert.equal(branch.scene().id,'relay');
      assert.equal(branch.view().annex.complete,false);
      assets.set('examples/checkpoints/relay.json',branch.serialize()+'\n');
    }
    if(i<7) operate(g,'next','enter');
  }
  travel(g,'desk');
  assert.equal(g.view().inventory.length,16);
  assert.ok(g.view().flags.clear.every(Boolean)&&g.view().flags.taken.every(Boolean));
  assert.equal(g.view().ending,null);
  assets.set('examples/checkpoints/decision.json',g.serialize()+'\n');
  // 隔离的制作走查从同一批公开输入现场生成。无需文件对话框或本地服务器。
  const copies=Object.fromEntries([...assets].filter(([p])=>p.startsWith('examples/checkpoints/'))
    .map(([p,src])=>[p.split('/').at(-1).slice(0,-5),JSON.parse(src)]));
  const marker='<script type="application/json" id="copies">{}</script>';
  assert.ok(inline.includes(marker));
  assets.set('PLAY.html',inline.replace(marker,()=>marker.replace('{}',()=>JSON.stringify(copies).replaceAll('<','\\u003c'))));
  assets.set('ATLAS.html',await buildAtlas());
  return assets;
}
export async function produce(check=false) {
  const assets=await buildAssets();
  for(const [name,data] of assets) {
    const url=new URL(name,root);
    if(check) {
      if(await read(name)!==data.trimEnd()+'\n') throw new Error(name+' 有变动，请运行 node tools/build.mjs');
    } else {
      await mkdir(new URL('.',url),{recursive:true});
      await writeFile(url,data,'utf8');
    }
    console.log(check?'一致':'已生成',name,Buffer.byteLength(data),'B');
  }
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) await produce(process.argv.includes('--check'));
