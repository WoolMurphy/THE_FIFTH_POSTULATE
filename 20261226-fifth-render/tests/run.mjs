// Node-only quick suite. Run the optional GPU tests separately in a browser.
import {spawnSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const record=process.argv.includes('--record'),logs=['Node '+process.version+' · '+process.platform+' '+process.arch];
const targets=[
  ['tools/build.mjs','--check'],
  ['tools/portable.mjs','--check'],
  ...['core','oracle-selftest','adversarial','curved-oracle','lattice-oracle',
    'archive-oracle','air-oracle','air-holdout','holonomy','differential-oracle',
    'proxy-oracle','aperture','assets','line-oracle','handoff','contract'].map(s=>['tests/'+s+'.mjs'])
];
for (const args of targets) {
  const run=spawnSync(process.execPath,args,{cwd:root,encoding:'utf8',stdio:record?'pipe':'inherit',windowsHide:true});
  if (record) {
    if (run.stderr) process.stderr.write(run.stderr);
    if (run.stdout) process.stdout.write(run.stdout);
    logs.push('\n# node '+args.join(' ')+'\n'+(run.stdout ?? '').replaceAll(root,'').trimEnd());
  }
  if (run.error) throw run.error;
  if (run.status!==0) process.exit(run.status ?? 1);
}
if (record) writeFileSync(new URL('cpu-verification.txt',import.meta.url),logs.join('\n')+'\n');
console.log('PASS · All local CPU checks. Optional WebGL tests: node tools/browser.mjs suite=1');
