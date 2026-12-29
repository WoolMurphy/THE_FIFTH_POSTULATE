// Environmental cues follow the walk and machinery. These are scripted
// sound effects. The independent, measured paths are in acoustics.js.
(function installAtmosphere(global){
  'use strict';
  const game=(global.FP??={}).game??={};
  const rooms={
    r0:[241,.055,'drip','lamp',7.4],
    r1:[188,.047,'drag','gauge',5.1],
    r2:[157,.051,'spin','pin0',6.6],
    r3:[293,.059,'rail','brake',6.2],
    r4:[128,.048,'pair','hub',5.1],
    r5:[332,.075,'duct','rack',6.8],
    r6:[173,.043,'sheet','film',4.7],
    r7:[109,.064,'roll','desk',5.2],
    spur:[186,.044,'pair','foil',3.6],
    vault:[94,.036,'drip','return',4.2],
    relay:[196,.058,'rail','lift',5.3],
    press:[142,.063,'roll','C',5.4],
    rule:[273,.042,'roll','dispatch',6.8]
  };
  function create(){
    let room=null,age=0,stationary=0,origin=null,plan=null,travelled=false;
    const heard=new Set();
    function reset(){
      room=plan=origin=null;
      age=stationary=0;
      travelled=false;
      heard.clear();
    }
    function update(s,dt){
      const {scene,player,g}=s;
      const entry=room!==scene.id;
      if(entry){
        room=scene.id;
        origin={...player.p};age=stationary=0;travelled=false;
        const key=room==='relay'&&s.campaign?.id==='field'?'press':room;
        const [cutoff,gain,id,anchor,delay]=rooms[key]||rooms.vault;
        plan={cutoff,gain,id,anchor,delay};
      }
      const delta=Number.isFinite(dt)?Math.min(Math.max(dt,0),.15):0;
      age+=delta;
      let cue=null;
      if(!heard.has(room)){
        if(!travelled)travelled=g.distance(origin,player.p)>Math.min(.32,player.eye*1.2);
        stationary=Math.hypot(player.vx,player.vy)<.012?stationary+delta:0;
        // Let players notice the last little sound after they have stopped.
        // No random countdown, no time-dependent mechanism or reward.
        if(age>=plan.delay&&(travelled||age>=plan.delay+6)&&stationary>.48) {
          const at=scene.entities.find(e=>e.id===plan.anchor);
          const v=at?g.distance(player.p,at.p):0;
          const pan=v>.002?Math.sin(player.yaw-g.bearing(player.p,at.p)):0;
          cue={id:plan.id,pan:pan*.82,level:1/Math.sqrt(1+.7*v*v)};
          heard.add(room);
        }
      }
      return {room:entry?plan:null,cue};
    }
    return Object.freeze({update,reset});
  }
  game.Atmosphere=Object.freeze({create});
})(globalThis);
