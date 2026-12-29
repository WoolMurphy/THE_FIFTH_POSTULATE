'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname,'..');
function source(file) { require(path.join(root,file)); }
if (fs.existsSync(path.join(root,'vendor','geometry.js'))) source('vendor/geometry.js');
for (const name of ['storage','motion','profile','charts','acoustics','session','calibration']) source('src/'+name+'.js');
const game = globalThis.FP.game;
function make(factory=game.Calibration.create,engine=null) {
  const geometry = game.Motion.create(engine);
  const campaign = factory(geometry);
  const s = game.Session.create({campaign,geometry});
  s.start();
  return s;
}
function turn(s,p,pitch = 0) {
  const yaw = s.g.bearing(s.player.p,p);
  s.look(s.g.wrap(yaw-s.player.yaw),pitch-s.player.pitch);
}
function approach(s,p,range = .5,limit = 7) {
  const g = s.g;
  for (let n = 0; n < limit*90; n++) {
    if (g.distance(s.player.p,p) <= range) {
      s.advance(.15,{});
      return true;
    }
    turn(s,p);
    s.advance(1/90,{forward:1});
  }
  return false;
}
function face(s,id) {
  const e = s.scene.entities.find(x => x.id === id && !x.hidden);
  assert.ok(e,'entity missing: '+id);
  const d = s.g.distance(s.player.p,e.p);
  turn(s,e.p,Math.atan2((e.top+e.bottom)/2-(s.scene.floor+s.player.eye),d));
  return s.target();
}
function use(s,id) {
  assert.equal(face(s,id)?.entity.id,id,'inaccessible: '+id);
  s.interact();
  return s.drain();
}
function memory() {
  const data = new Map();
  return {data,getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value),
    removeItem:key=>data.delete(key)};
}
module.exports = {make,game,turn,face,use,approach,memory,source,root};
