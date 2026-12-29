'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {game,source,make}=require('./harness.cjs');
source('src/atmosphere.js');
source('src/audio.js');
const {field,walk}=require('./journey.cjs');
test('each field station has a quiet, captioned cue, once per visit history',()=>{
  const ambience=game.Atmosphere.create();
  const s=field(),ids=[];
  for(const raw of walk().saves) {
    s.restore(raw);
    const before=s.snapshot();
    const {room}=ambience.update(s,0);
    assert.ok(room.gain>0&&room.gain<=.1);
    assert.ok(room.cutoff>=90&&room.cutoff<=350);
    ids.push(room.id);
    for(const dt of [NaN,0,-1,100,Infinity])assert.equal(ambience.update(s,dt).cue,null);
    let heard=0;
    for(let i=0;i<180;i++){
      const {cue}=ambience.update(s,.12);
      if(cue){
        heard++;
        assert.equal(cue.id,room.id);
        assert.ok(game.Audio.labels[cue.id]);
        assert.ok(Math.abs(cue.pan)<=1&&cue.level>0&&cue.level<=1);
      }
    }
    assert.equal(heard,1);
    assert.deepEqual(before,s.snapshot());
  }
  assert.equal(new Set(ids).size,8);
  const old=field();
  for(let i=0;i<180;i++)assert.equal(ambience.update(old,.12).cue,null);
  ambience.reset();
  assert.equal(ambience.update(old,0).room.id,'drip');
});
test('scripted cues are deferred during movement and do not drive the clock',()=>{
  const ambience=game.Atmosphere.create(),s=make();
  s.player.vx=.2;
  for(let i=0;i<300;i++)assert.equal(ambience.update(s,.1).cue,null);
  assert.equal(s.elapsed,0);
  s.stop();
  for(let i=0;i<4;i++)assert.equal(ambience.update(s,.1).cue,null);
  assert.equal(ambience.update(s,.1).cue.id,'rail');
  assert.equal(ambience.update(s,.1).cue,null);
});
test('game and captions survive an unavailable audio context or an initialization failure',()=>{
  for(const options of [{},{context:{state:'suspended'}}]){
    const audio=game.Audio.create(options);
    assert.doesNotThrow(()=>{
      audio.configure(game.Profile.settings(),true);audio.unlock();
      audio.space({gain:.08,cutoff:190});audio.play('probe',make().ping());
      audio.configure({mute:true,volume:1},false);audio.suspend();audio.destroy();
    });
    assert.equal(audio.status.sources,0);
  }
});
