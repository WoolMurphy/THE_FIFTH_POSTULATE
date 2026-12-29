// 用 Node 自带压缩器写一个受限的经典 ZIP。文件名单明确，路径与时间固定。
// 只支持本项目的几兆小文件，不使用分卷、额外字段、数据描述符或 ZIP64。
import assert from 'node:assert/strict';
import {deflateRawSync,inflateRawSync,crc32} from 'node:zlib';
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {files} from './files.mjs';
import {buildAssets} from './build.mjs';

export const archiveName='FP-world-20261226.zip';
const root=new URL('../',import.meta.url),prefix='20261226-fifth-world/';
const output=new URL(archiveName,root);
const fixedDate=((2026-1980)<<9)|(12<<5)|26;
const word=(b,i,x)=>b.writeUInt16LE(x,i);
const long=(b,i,x)=>b.writeUInt32LE(x,i);
function header(n,signature) {const b=Buffer.alloc(n);long(b,0,signature);return b;}

export async function makeRelease() {
  assert.equal(new Set(files).size,files.length);
  const compiled=await buildAssets();
  for(const p of compiled.keys())assert.ok(files.includes(p),'漏列发行物 '+p);
  let position=0;
  const chunks=[],dir=[],sources=new Map();
  for(const p of files) {
    assert.match(p,/^[\w.-]+(?:\/[\w.-]+)*$/);
    assert.ok(!p.includes('..')&&!p.endsWith('.zip'));
    const body=await readFile(new URL(p,root));
    if(compiled.has(p))assert.equal(body.toString('utf8').replace(/\r\n?/g,'\n')===compiled.get(p),true,p+' 请先重建');
    const path=Buffer.from(prefix+p),encoded=deflateRawSync(body,{level:9});
    sources.set(p,body);
    const h=header(30,0x04034b50);
    word(h,4,20);word(h,6,0x800);word(h,8,8);word(h,12,fixedDate);
    long(h,14,crc32(body));long(h,18,encoded.length);long(h,22,body.length);word(h,26,path.length);
    const d=header(46,0x02014b50);word(d,4,20);h.copy(d,6,4,30);long(d,42,position);
    dir.push(d,path);chunks.push(h,path,encoded);position+=h.length+path.length+encoded.length;
  }
  const central=Buffer.concat(dir);
  const end=header(22,0x06054b50);
  word(end,8,files.length);word(end,10,files.length);long(end,12,central.length);long(end,16,position);
  const archive=Buffer.concat([...chunks,central,end]);
  verify(archive,sources);
  return {archive,sources};
}
export function verify(zip,sources) {
  const short=i=>zip.readUInt16LE(i),full=i=>zip.readUInt32LE(i);
  const last=zip.length-22;
  assert.equal(full(last),0x06054b50);
  assert.equal(short(last+10),files.length);
  let offset=full(last+16),expected=0;
  assert.equal(offset+full(last+12),last);
  for(const name of files) {
    assert.equal(full(offset),0x02014b50);
    assert.equal(short(offset+10),8);
    const pos=full(offset+42),n=short(offset+28);
    assert.equal(pos,expected);assert.equal(full(pos),0x04034b50);
    assert.equal(zip.toString('utf8',offset+46,offset+46+n),prefix+name);
    assert.equal(zip.toString('utf8',pos+30,pos+30+n),prefix+name);
    assert.equal(short(pos+26),n);
    const start=pos+30+n,stop=start+full(offset+20);
    const bytes=inflateRawSync(zip.subarray(start,stop),{maxOutputLength:sources.get(name).length+1});
    assert.ok(bytes.equals(sources.get(name)),name);
    assert.equal(full(offset+16),crc32(bytes));assert.equal(full(pos+14),crc32(bytes));
    assert.equal(full(offset+24),bytes.length);
    expected=stop;offset+=46+n;
  }
  assert.equal(expected,full(last+16));assert.equal(offset,last);
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const check=process.argv.includes('--check');
  const {archive,sources}=await makeRelease();
  if(!check)await writeFile(output,archive);
  const stored=await readFile(output);
  verify(stored,sources);
  console.log(check?'已核验':'已生成并回读',archiveName,sources.size+' 个文件',stored.length+' B');
}
