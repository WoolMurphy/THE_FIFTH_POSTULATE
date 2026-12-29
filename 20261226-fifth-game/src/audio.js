// Original non-musical Foley. No samples, music tracks, network requests or microphone.
(function installAudio(global) {
  'use strict';
  const game = (global.FP ??= {}).game ??= {};
  const labels = Object.freeze({click:'开关轻响',step:'脚步',run:'急促脚步',door:'门闩退回',
    pickup:'瓷件碰响',travel:'升降机震动',pin:'触针落下',seal:'压印',paper:'纸页翻动',
    turn:'棘轮转动',success:'锁舌弹开',fail:'止挡声',echo:'管道回响',switch:'电闸合上',probe:'测杆敲击，回波慢放',
    drip:'一滴水敲在铁皮上',drag:'拖链擦过地砖',spin:'停转的轴承又响了一下',rail:'轨道里有一声闷响',
    pair:'两枚瓷牌先后碰响',duct:'传声管那头，搪瓷碗轻轻一震',sheet:'透光板后的纸角翻动',roll:'有支铅笔滚过，又滚了回来'});
  function create(options={}) {
    let ctx=null,master=null,air=null,buf=null,env=null,tunnel=null;
    let enabled=!!(options.context||global.AudioContext||global.webkitAudioContext);
    let volume=.4,inside=false,muted=false,step=0,background=true;
    let wind={gain:.055,cutoff:241};
    const grains=new Set();
    const offline=!!options.context?.startRendering;
    const recent=new Map();
    function level() {
      if(!ctx||!master||!env||!tunnel)return;
      const t=ctx.currentTime;
      master.gain.setTargetAtTime(muted?0:volume*volume,t,.035);
      env.gain.setTargetAtTime(inside&&background?wind.gain:0,t,.22);
      tunnel.frequency.setTargetAtTime(wind.cutoff,t,.45);
    }
    function build(){
      const Audio=global.AudioContext||global.webkitAudioContext;
      if(!Audio&&!options.context) {enabled=false;return;}
      ctx=options.context||new Audio({latencyHint:'interactive'});
      const limiter=ctx.createDynamicsCompressor();
      limiter.threshold.value=-14;limiter.ratio.value=5;limiter.attack.value=.008;limiter.release.value=.18;
      limiter.connect(ctx.destination);
      master=ctx.createGain();master.gain.value=0;master.connect(limiter);
      buf=ctx.createBuffer(1,Math.floor(ctx.sampleRate*2.83),ctx.sampleRate);
      const data=buf.getChannelData(0);
      let seed=248596;
      for(let i=0;i<data.length;i++){
        seed=(1664525*seed+1013904223)>>>0;
        data[i]=seed/2147483648-1;
      }
      air=ctx.createBufferSource();air.buffer=buf;air.loop=true;
      tunnel=ctx.createBiquadFilter();tunnel.type='lowpass';tunnel.frequency.value=wind.cutoff;tunnel.Q.value=1.6;
      env=ctx.createGain();env.gain.value=0;air.connect(tunnel);tunnel.connect(env);env.connect(master);air.start();
      level();
    }
    function unlock(){
      if(!enabled||muted)return;
      try {
        if(!ctx)build();
        if(ctx&&!offline&&ctx.state==='suspended')ctx.resume()?.catch(()=>{});
      } catch {enabled=false;}
    }
    function grain(at,life,freq,amount,q=1.25,pan=0,offset){
      if(grains.size>=80)return;
      const gain=ctx.createGain();
      gain.gain.setValueAtTime(.00001,at);
      gain.gain.linearRampToValueAtTime(amount,at+Math.min(.007,life*.08));
      gain.gain.exponentialRampToValueAtTime(.00001,at+life);
      const filter=ctx.createBiquadFilter();
      filter.type='bandpass';filter.frequency.value=freq;filter.Q.value=q;
      const noise=ctx.createBufferSource();noise.buffer=buf;
      noise.connect(filter);filter.connect(gain);
      const route=ctx.createStereoPanner?.();
      if(route){route.pan.value=pan;gain.connect(route);route.connect(master);}
      else gain.connect(master);
      grains.add(noise);
      noise.onended=()=>{grains.delete(noise);noise.disconnect();filter.disconnect();gain.disconnect();route?.disconnect();};
      noise.start(at,offset??Math.random()*(buf.duration-life));noise.stop(at+life+.008);
    }
    function play(id,probe) {
      if(!enabled||!ctx||(!offline&&ctx.state!=='running')||muted||!volume)return;
      const t=ctx.currentTime;
      if(t-(recent.get(id)??-1)<.04)return;
      recent.set(id,t);
      const fx=(offset,life,freq,amount,q,pan=0)=>{
        const side=Math.max(-1,Math.min(1,pan+(probe?.pan??0)));
        grain(t+offset,life,freq,amount*(probe?.level??1),q,side);
      };
      switch(id){
        case 'drip':
          fx(0,.086,3270,.42,5);fx(.023,.35,1086,.37,12);fx(.175,.42,480,.2,6,-.3);break;
        case 'drag':
          fx(0,.74,836,.32,1.4,-.09);fx(.13,.26,2270,.23,4);fx(.43,.37,354,.48,.9,.12);
          fx(.6,.18,1200,.28,5,.2);break;
        case 'spin':
          fx(0,1.01,299,.41,2.9);fx(.14,.27,1720,.18,5);fx(.52,.27,1613,.12,6);break;
        case 'rail':
          fx(0,.46,92,.95,.84);fx(.085,.68,271,.51,2.3,.26);fx(.4,.8,133,.29,3.2);break;
        case 'pair':
          fx(0,.31,1691,.38,10,.3);fx(.02,.22,3360,.18,5,.3);
          fx(.242,.38,1577,.34,10,-.97);fx(.281,.26,2960,.16,4,-.84);break;
        case 'duct':
          fx(0,.81,212,.56,3.7);fx(.064,.69,935,.36,12);fx(.27,.85,178,.48,4,.26);break;
        case 'sheet':
          fx(0,.72,2016,.21,.64,-.19);fx(.26,.32,3220,.17,.93,.16);fx(.39,.16,503,.23,.85);break;
        case 'roll':
          fx(0,.78,356,.38,1.6,.27);fx(.36,.14,644,.41,3.7,-.42);
          fx(.65,.78,400,.28,1.4,-.42);fx(1.06,.18,689,.37,3.2,.29);break;
        case 'probe': {
          // All copies use the same finite noise sample. No musical notes.
          const tap=(delay,gain,pan)=>{
            grain(t+.008+delay,.052,1850,.85*gain,1.7,pan,.86);
            grain(t+.016+delay,.092,337,.81*gain,1.1,pan,.59);
          };
          tap(0,.8,0);
          if(probe)for(const path of game.Acoustics.audible(probe))
            tap(path.delay,Math.min(.63,Math.sqrt(path.amplitude)*.71),path.pan*.92);
          break;
        }
        case 'run':case 'step': {
          const pan=(step++%2?1:-1)*.16;
          grain(t,.22,id==='run'?107:123,1.14,.72,pan);
          grain(t+.028,.21,1380+Math.random()*140,.19,.83,pan);
          break;
        }
        case 'door':case 'travel':
          grain(t,.19,350,1,.85);grain(t+.06,1.12,93,1.33,1.6);
          grain(t+.18,.8,650,.37,2.3);grain(t+.63,.38,144,1.12);break;
        case 'paper': grain(t,.53,2410,.32,.67,-.1);grain(t+.09,.31,1260,.17,.9,.1);break;
        case 'pin':case 'pickup':
          grain(t,.12,570,.68,1);grain(t+.015,.31,id==='pin'?3270:2130,.42,15);break;
        case 'seal':case 'success':case 'switch':
          grain(t,.28,222,.92,.6);grain(t+.059,.16,1130,.42);grain(t+.092,.52,488,.59,6);break;
        case 'fail': grain(t,.24,169,.97,3.2);grain(t+.08,.14,317,.46,2);break;
        case 'turn': grain(t,.09,477,.51,2.2);grain(t+.033,.16,1403,.29,2.9);break;
        case 'echo':
          for(let i=0;i<3;i++) grain(t+i*.24,.58,448,.86/(i+1),8,.6-i*.5);
          break;
        default: grain(t,.081,1410,.27,1.63);grain(t+.012,.09,504,.37,.74);
      }
    }
    function configure(settings,active) {
      volume=settings.volume;muted=settings.mute;inside=active;background=settings.environment!==false;level();
    }
    function space(plan){
      if(!plan||!Number.isFinite(plan.cutoff)||!Number.isFinite(plan.gain))return;
      wind={cutoff:Math.min(650,Math.max(40,plan.cutoff)),gain:Math.min(.15,Math.max(0,plan.gain))};
      level();
    }
    function suspend(){if(!offline&&ctx?.state==='running')ctx.suspend()?.catch(()=>{});}
    function destroy(){
      for(const noise of grains){try{noise.stop();}catch{}}
      if(ctx){try{air?.stop();}catch{} if(!options.context)ctx.close()?.catch(()=>{});}
      ctx=air=master=env=buf=tunnel=null;recent.clear();grains.clear();
    }
    return {unlock,configure,play,space,suspend,destroy,get available(){return enabled;},
      get status(){return {state:ctx?.state??'idle',sources:grains.size};}};
  }
  game.Audio=Object.freeze({create,labels});
})(globalThis);
