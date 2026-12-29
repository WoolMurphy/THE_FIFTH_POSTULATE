// 统一离线检查入口。显式枚举文件，避免 Windows 命令行展开通配符的差异。
import {readdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const cwd=fileURLToPath(new URL('../',import.meta.url));
const units=readdirSync(new URL('.',import.meta.url))
  .filter(name=>name.endsWith('.test.mjs')||name==='lab.mjs').sort().map(name=>'tests/'+name);
const groups=[
  ['构建一致性',['tools/build.mjs','--check']],
  ['单元与通关',['--test','--test-concurrency=3',...units]],
  ['独立数学与空间复核',['tests/independent.mjs']],
  ['早期全线盲解',['review/trial.mjs']],
  ['首批样片盲解',['review/drawers.mjs']],
  ['传印间和增补样片盲解',['review/annex.mjs']],
  ['收卷样片盲解',['review/closing.mjs']]
];
let failures=0;
for(const [title,args] of groups) {
  console.log('\n── '+title+' ──');
  const result=spawnSync(process.execPath,args,{cwd,stdio:'inherit',windowsHide:true});
  if(result.error) throw result.error;
  if(result.status!==0){failures++; console.error('未通过 · '+title);}
}
console.log('\n'+(failures?failures+' 组未通过':'全部 '+groups.length+' 组通过'));
process.exitCode=Number(failures!==0);
