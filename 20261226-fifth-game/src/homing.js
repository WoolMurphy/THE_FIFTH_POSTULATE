// Blind homing is an optional experiment. The hidden starting point lives
// only in this recorder. Neither the ledger nor the player's pins are changed.
(function installHoming(global) {
  'use strict';
  const game=(global.FP??={}).game??={};
  const {isFinite:finite,isSafeInteger:integer}=Number;
  const {PI,abs}=Math;
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const degrees=a=>(abs(a)*180/PI).toFixed(1)+'°';
  const point=p=>p&&finite(p.x)&&finite(p.y)&&p.x*p.x+p.y*p.y<1;
  const reject=text=>({ok:false,title:'盲指回程',text});
  function direction(angle,needle=false) {
    const value=degrees(angle);
    if(value==='0.0°')return needle?'与起针相差不到 0.05°':'正对起点，偏差小于 0.05°';
    if(value==='180.0°')return needle?'与起针相差 180.0°':'起点在正后方 180.0°';
    if(needle)return (angle>0?'逆时针':'顺时针')+'偏 '+value;
    return (angle>0?'向左转 ':'向右转 ')+value;
  }
  function legLine(leg,paired) {
    const side=!paired?'':leg.k>0?'前口侧图　':leg.k<0?'后口侧图　':'本图　';
    const gap=leg.cut?'测线碰墙':leg.passable===null?'未检净空':leg.passable?'净空足':'净空不足';
    return direction(leg.delta)+'　'+side+gap;
  }
  function receipt(legs,walked,paired) {
    const [leg,other]=legs;
    const {length,delta,holonomy,winding}=leg;
    const lines=['指痕　'+legLine(leg,paired)];
    if(other)lines.push('另一路等长　'+legLine(other,paired));
    lines.push('纸上最短 '+length.toFixed(3)+(walked===null?'':'　步程约 '+walked.toFixed(3)));
    lines.push('沿'+(other?'第一条':'')+'测线送针回起点，针尖'+direction(holonomy,true)+'。');
    if(winding)lines.push('回路向'+(winding>0?'前':'后')+'净绕 '+abs(winding)+' 圈。不能据针偏直接读面积。');
    else if(other)lines.push('第一条回路净绕 0 圈。换另一条，绕数会变。');
    else if(leg.passable===false)lines.push('纸上测线越得过障碍。人要另找通路。');
    else lines.push('试试走两段直线再送针。三角内角和少了几度？');
    const text=lines.join('\n');
    return Object.freeze({ok:true,title:'盲指回程 · 复核纸',text,length,delta,walked,holonomy,winding,
      candidates:Object.freeze(legs)});
  }
  function create(world=global.FP.world) {
    let start=null,page=null;
    function available(s) {
      const id=s?.scene?.id;
      return !!(s&&!s.ending&&s.campaign?.source==='FP.world'&&typeof s.world?.id==='string'&&s.world.id===world?.id&&
        typeof world?.field?.homing==='function'&&finite(world.field.minHoming)&&world.field.minHoming>0&&
        world.rooms&&Object.hasOwn(world.rooms,id)&&s.world.pose?.room===id&&
        point(s.player?.p)&&finite(s.player.yaw)&&finite(s.player.heading)&&
        typeof s.g?.distance==='function'&&typeof s.g?.bearing==='function');
    }
    // A new discoveries array is installed on restore, undo, reset and every
    // transfer. Unlike a scene revision it survives opening a panel, changing
    // cells, crossing an identification seam and thinning a long trail.
    function clear() { start=page=null; }
    function state(s) {
      if(start&&(s!==start.session||!available(s)||s.discoveries!==start.visit||s.scene.id!==start.room))clear();
      return page;
    }
    function wind(s) {
      if(!s.scene.quotient)return 0;
      const n=s.campaign.read(s.world).pose.wind;
      if(!integer(n))throw Error('过缝数无效');
      return n;
    }
    function mark(s) {
      if(!available(s))return reject('本场没有可用的回程尺。');
      let n;
      try {n=wind(s);} catch {return reject('无法读取过缝数，请重新落钉。');}
      start={session:s,visit:s.discoveries,room:s.scene.id,p:{...s.player.p},
        heading:s.player.heading,wind:n,walked:s.walked};
      const text='起点已遮。离开至少 '+world.field.minHoming.toFixed(3)+'，凭记忆面向起点。';
      page=Object.freeze({pending:true,label:'盲指回程 · 暗记',text:text+'只看水平朝向。'});
      return {ok:true,title:page.label,text};
    }
    function measure(s) {
      const {player,scene,g}=s, room=world.rooms[scene.id];
      const reading=world.field.homing(room,{...player.p},player.yaw,{...start.p});
      if(reading===null)return reject('离起点太近。请再走远些，暗记仍在原处。');
      if(!Array.isArray(reading.candidates)||reading.candidates.length<1||reading.candidates.length>2)
        throw Error('测线数量无效');
      const n=wind(s)-start.wind;
      const period=scene.quotient?.period;
      const distance=period?game.Charts.distance(g,player.p,start.p,period):g.distance(player.p,start.p);
      const free=g.preparePassage?.(scene,player.radius,player.eye+.10);
      const legs=reading.candidates.map(leg=>{
        const {k,heading,length,delta,rotation,cut}=leg;
        if(!integer(k)||abs(k)>1||(!period&&k)||length<world.field.minHoming-1e-12||
            ![length,delta,rotation,heading].every(finite)||typeof cut!=='boolean'||
            abs(delta)>PI+1e-10||abs(wrap(heading-player.yaw-delta))>1e-9)throw Error('回程尺读数无效');
        // Stay in the current lift for the entire body sweep. A straight
        // chord across the two canonical endpoints can be the long way round.
        const end=k?game.Charts.shift(start.p,k*period):start.p;
        // Cross-check C against the D movement core. A geodesic transports
        // its own tangent, so the terminal direction must be opposite to
        // the back bearing in the STARTING POINT'S frame, not the lift's.
        const back=k?game.Charts.shift(player.p,-k*period):player.p;
        const error=Math.max(abs(distance-length),abs(g.distance(player.p,end)-length),
          abs(wrap(g.bearing(player.p,end)-heading)),abs(wrap(g.bearing(start.p,back)+PI-heading-rotation)));
        if(!(error<=1e-9))throw Error('测线与行走坐标不符');
        const passable=cut?false:free?free(player.p,end):null;
        // player.heading is the independent reference needle, not camera yaw.
        // C's rotation already includes the change of frame at the far end.
        const holonomy=wrap(player.heading-start.heading+rotation);
        return Object.freeze({k,heading,length,delta,rotation,cut,passable,holonomy,winding:n+k});
      });
      if(legs[1]&&legs[0].k===legs[1].k)throw Error('测线重复');
      legs.sort((a,b)=>abs(a.delta)-abs(b.delta));
      const travel=s.walked-start.walked;
      const walked=finite(travel)&&travel>=legs[0].length-1e-8?travel:null;
      const result=receipt(legs,walked,!!scene.quotient);
      const other=legs[1];
      const extra=other?'另一条送针，净绕 '+other.winding+' 圈，针尖'+direction(other.holonomy,true)+'。':
        '平移针沿脚步走，转头时不跟着转。';
      page=Object.freeze({pending:false,label:result.title,result,text:result.text+'\n'+extra});
      return result;
    }
    function shoot(s) {
      const current=state(s);
      if(!current)return reject('请先暗记脚下的起点。');
      if(!current.pending)return current.result;
      try {return measure(s);} catch {return reject('回程尺读数异常，请换个位置再试。');}
    }
    return Object.freeze({available,mark,shoot,state,clear});
  }
  game.Homing=Object.freeze({create});
})(globalThis);
