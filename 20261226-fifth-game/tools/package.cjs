// Local, auditable, reproducible distribution with no archiver dependency.
// Only the files on the public allowlist enter the package. The temporary
// headless profiles, work captures and the archive itself are never traversed.
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {crc32,deflateRawSync,inflateRawSync}=require('node:zlib');
const {createHash}=require('node:crypto');
const assert=require('node:assert/strict');
const {build}=require('./build.cjs');
const root=path.resolve(__dirname,'..');
const version=require('../package.json').version;
assert.match(version,/^\d+\.\d+\.\d+$/);
const name='THE_FIFTH_POSTULATE-'+version;
const output=name+'.zip';
const digest=data=>createHash('sha256').update(data).digest('hex');
function readList(folder){
  const dir=path.join(root,folder);
  if(fs.realpathSync(dir)!==path.join(fs.realpathSync(root),folder))throw Error('Unexpected directory '+folder);
  const files=[];
  for(const item of fs.readdirSync(dir,{withFileTypes:true})){
    const file=folder+'/'+item.name;
    if(item.isDirectory()&&file==='tests/fixtures')files.push(...readList(file));
    else if(!item.isFile()||!/^[a-zA-Z0-9_-]+(?:\.test)?\.(cjs|js|css|json|md|png|txt)$/.test(item.name))
      throw Error('Unexpected package input '+file);
    else files.push(file);
  }
  return files;
}
function sources(){
  build(true);
  require('./build-supplement.cjs').buildSupplement(true);
  const files=['README.md','play.html','supplement.html','index.html','game.cjs','FP-CONTRACT.md','package.json'];
  for(const dir of ['src','vendor','styles','docs','tools','tests','evidence']){
    if(dir==='evidence'&&!fs.existsSync(path.join(root,dir)))continue;
    files.push(...readList(dir));
  }
  files.sort();
  const content=new Map();
  for(const file of files){
    const p=path.join(root,file);
    if(!fs.lstatSync(p).isFile())throw Error('Expected a plain file '+file);
    content.set(file,fs.readFileSync(p));
  }
  const hashes=[...content].map(([file,data])=>digest(data)+'  '+file).join('\n')+'\n';
  content.set('SHA256SUMS.txt',Buffer.from(hashes));
  return content;
}
// ZIP32. All times are pinned to the project date. UTF-8 paths use '/' also
// on Windows. No executable wrappers, data descriptors or custom extra fields.
function zip(content){
  let offset=0;
  const local=[],central=[];
  for(const [file,data] of content) {
    assert.match(file,/^[A-Za-z\d_-]+(?:\/[A-Za-z\d_-]+)*(?:\.test)?\.[A-Za-z\d]+$/);
    const label=Buffer.from(name+'/'+file);
    const packed=deflateRawSync(data,{level:9});
    const info=Buffer.alloc(26);
    info.writeUInt16LE(20,0);
    info.writeUInt16LE(0x800,2);
    info.writeUInt16LE(8,4);
    info.writeUInt16LE((2026-1980)*512+12*32+26,8);
    info.writeUInt32LE(crc32(data),10);
    info.writeUInt32LE(packed.length,14);
    info.writeUInt32LE(data.length,18);
    info.writeUInt16LE(label.length,22);
    const record=Buffer.alloc(46);
    record.writeUInt32LE(0x02014b50,0);
    record.writeUInt16LE(20,4);
    info.copy(record,6);
    record.writeUInt32LE(offset,42);
    local.push(Buffer.from([80,75,3,4]),info,label,packed);
    central.push(record,label);
    offset+=30+label.length+packed.length;
  }
  const directory=Buffer.concat(central),end=Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(content.size,8);
  end.writeUInt16LE(content.size,10);
  end.writeUInt32LE(directory.length,12);
  end.writeUInt32LE(offset,16);
  return Buffer.concat([...local,directory,end]);
}
function verify(archive,content){
  const end=archive.length-22;
  assert.equal(archive.readUInt32LE(end),0x06054b50);
  assert.equal(archive.readUInt16LE(end+10),content.size);
  let i=archive.readUInt32LE(end+16),local=0;
  const first=i;
  assert.equal(i+archive.readUInt32LE(end+12),end);
  for(const [file,original] of content) {
    assert.equal(archive.readUInt32LE(i),0x02014b50);
    const size=archive.readUInt32LE(i+20),n=archive.readUInt16LE(i+28);
    const label=archive.subarray(i+46,i+46+n).toString();
    assert.equal(label,name+'/'+file);
    assert.equal(archive.readUInt32LE(i+42),local);
    assert.equal(archive.readUInt32LE(local),0x04034b50);
    assert.ok(archive.subarray(local+4,local+30).equals(archive.subarray(i+6,i+32)));
    assert.equal(archive.subarray(local+30,local+30+n).toString(),label);
    local+=30+n;
    const restored=inflateRawSync(archive.subarray(local,local+size),{maxOutputLength:original.length+1});
    assert.ok(original.equals(restored),file);
    assert.equal(archive.readUInt32LE(i+16),crc32(restored));
    local+=size;i+=46+n;
  }
  assert.equal(local,first);assert.equal(i,end);
}
function release(check=false){
  const content=sources(),target=path.join(root,output),hashes=target+'.sha256';
  for(const f of [target,hashes]){
    if(fs.existsSync(f)&&!fs.lstatSync(f).isFile())throw Error('Unexpected destination '+f);
  }
  if(!check) {
    const data=zip(content);
    verify(data,content);
    fs.writeFileSync(target,data);
    fs.writeFileSync(hashes,digest(data)+'  '+output+'\n'+digest(content.get('play.html'))+'  play.html\n');
  }
  const final=fs.readFileSync(target);
  verify(final,content);
  assert.equal(fs.readFileSync(hashes,'utf8'),digest(final)+'  '+output+'\n'+digest(content.get('play.html'))+'  play.html\n');
  return {output,files:content.size,bytes:final.length,sha256:digest(final)};
}
if(require.main===module)console.log(release(process.argv.includes('--check')));
module.exports={sources,zip,verify,release};
