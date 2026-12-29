// This checks the custom small ZIP32 writer independently from the final
// package contents. It can be run from the unpacked source tree too.
'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs'),path=require('node:path');
const {zip,verify,sources}=require('../tools/package.cjs');
const fixture=()=>new Map([
  ['README.md',Buffer.from('第五条公设\n')],
  ['tests/demo.test.cjs',Buffer.from('0\n')],
  ['src/demo.js',Buffer.from('1\n')],
  ['tests/fixtures/old.json',Buffer.from('{"层":4}')],
  ['evidence/demo.png',Buffer.from([0,1,2,3,250,255])],
  ['empty.txt',Buffer.alloc(0)]
]);
test('ZIP round trip uses UTF-8, forward slashes and reproducible bytes',()=>{
  const files=fixture(),a=zip(files);
  assert.ok(a.equals(zip(files)));
  assert.equal(a.readUInt16LE(6)&0x800,0x800);
  assert.ok(a.includes(Buffer.from('/tests/fixtures/old.json')));
  verify(a,files);
  for(const p of [0,14,a.length-23,a.length-22]){
    const copy=Buffer.from(a);copy[p]^=32;
    assert.throws(()=>verify(copy,files));
  }
  const changed=fixture();changed.set('README.md',Buffer.from('old'));
  assert.throws(()=>verify(a,changed));
});
test('Archive labels stay inside one top-level directory',()=>{
  for(const file of ['../foo.txt','review/../bar.txt','/root.html','C:/tmp/a.md',
    '..\\notes.md','a//file.js','folder/.temp','user/hidden/../f.md']){
    assert.throws(()=>zip(new Map([[file,Buffer.alloc(0)]])),file);
  }
});
test('Source archive excludes work profiles, personal files and local scratch images',()=>{
  const all=sources();
  for(const name of all.keys()){
    assert.ok(!name.includes('.headless-')&&!name.startsWith('review/'));
    assert.doesNotMatch(name,/\.(?:dmp|zip|tmp|log|bak|bin)$/i);
  }
  const lines=all.get('SHA256SUMS.txt').toString().trimEnd().split('\n');
  assert.equal(lines.length,all.size-1);
  const hashed=new Set();
  for(const line of lines){
    assert.match(line,/^[a-f0-9]{64}  /);
    const name=line.slice(66);
    assert.equal(hashed.has(name),false);hashed.add(name);
    const bytes=fs.readFileSync(path.join(__dirname,'..',name));
    assert.ok(all.get(name).equals(bytes),name);
    assert.equal(line.slice(0,64),require('node:crypto').createHash('sha256').update(bytes).digest('hex'));
  }
  for(const name of ['play.html','supplement.html','game.cjs','index.html','package.json','README.md',
      'vendor/geometry.js','vendor/renderer.js','vendor/world.js','vendor/closing.js','src/app.js','FP-CONTRACT.md','docs/qa.md'])
    assert.ok(hashed.has(name),name);
});
