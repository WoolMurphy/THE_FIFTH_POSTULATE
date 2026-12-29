'use strict';
(() => {
  // Loaded only by the loopback test tool. The shipped demo never imports this.
  const $=id=>document.getElementById(id);
  const params=new URLSearchParams(location.search);
  function check(x,message) { if (!x) throw new Error(message); }
  const output={};
  function validate() {
    check($('failure').hidden,'Render failure '+$('failure').textContent);
    const g=$('view').getContext('webgl2');
    const error=g.getError();check(!error,'WebGL status '+error);
    check($('rooms').children.length===7,'Expected seven rooms');
    check($('name').textContent,'Missing room title');
    check(Math.abs($('view').width/$('view').height-innerWidth/innerHeight)<.005,'Aspect error');
    output.canvas=[$('view').width,$('view').height];output.room=$('name').textContent;
  }
  validate();
  if (params.has('exercise')) {
    const type=(key,code,up=false)=>window.dispatchEvent(new KeyboardEvent(up?'keyup':'keydown',{code,key,cancelable:true}));
    const next=(count=1)=>{for(let i=0;i<count;i++) globalThis.advancePreviewFrame(36); validate();};
    const names=[];
    $('next').click();next();
    $('prev').click();next();
    type('Tab','Tab');check($('drawer').open,'Tab failed');
    for (const b of $('rooms').querySelectorAll('button')) {
      b.click();next();names.push($('name').textContent);
    }
    check(new Set(names).size===7,'Room selector failed');output.scenes=names;
    const set=(id,value,ev='input')=>{const el=$(id);el.value=String(value);el.dispatchEvent(new Event(ev));};
    set('K',-25);next();check($('curvature').textContent.includes('0.25'),'Curvature did not update');
    set('K',-225);next();set('K',-100);next();
    for (const mode of FP.renderer.modes) {set('mode',mode,'change');next();}
    set('mix',75);next();set('mode','lit','change');next();
    for (const q of ['medium','low','high']) {set('quality',q,'change');next();}
    for (const s of [.75,2,1]) {set('scale',s,'change');next();}
    for (const [id,v] of Object.entries({far:70,focus:400,aperture:43,exposure:92,fog:45,volume:4,fov:68,eye:155})) set(id,v);
    next();
    $('reflection').click();$('shadows').click();next();
    $('shadows').click();$('reflection').click();next();
    $('gate').click();next(5);$('close').click();
    check(!$('drawer').open,'Close failed');
    type('2','Digit2');next();type('f','KeyF');next();
    check($('torch').getAttribute('aria-pressed')==='true','Flashlight did not turn on');
    type('h','KeyH');check($('stage').classList.contains('pure'),'Could not hide UI');
    type('h','KeyH');
    type('w','KeyW');type('ArrowLeft','ArrowLeft');next(4);
    type('w','KeyW',true);type('ArrowLeft','ArrowLeft',true);
    type('m','KeyM');next();type('m','KeyM');next(17);type('m','KeyM');next();
    type('r','KeyR');next();
    type('g','KeyG');next(6);
    type('f','KeyF');
    type('4','Digit4');next();type('m','KeyM');next();
    check($('samples').rows.length===5 && $('verdict').textContent.includes('11.30'),'Optics reading missing');
    type('3','Digit3');next();type('e','KeyE');
    check($('notice').textContent.includes('穿门 3'),'Initial archive ray');
    type('w','KeyW');type('Shift','ShiftLeft');next(24);
    type('w','KeyW',true);type('Shift','ShiftLeft',true);type('m','KeyM');next();
    check($('verdict').textContent.includes('铜线'),'Missing descending marker');
    type('m','KeyM');next();type('m','KeyM');next();
    type('s','KeyS');type('Shift','ShiftLeft');next(24);type('s','KeyS',true);type('Shift','ShiftLeft',true);
    type('m','KeyM');next();
    check($('verdict').textContent.includes('吊灯'),'Did not return to entry');
    output.archiveRoundTrip=true;
    type('6','Digit6');next();
    check(!$('transport').hidden && $('rotation').textContent==='0.000π','Initial survey heading');
    type('e','KeyE');next(4);type('e','KeyE');
    const pause=$('progress').textContent;
    next(2);check($('progress').textContent===pause,'Survey did not pause');
    type('m','KeyM');next();type('e','KeyE');next(157);
    check($('rotation').textContent==='−0.500π' && $('runLabel').textContent==='原路返回','Survey holonomy');
    type('e','KeyE');next(161);
    check($('rotation').textContent==='0.000π','Reverse loop did not restore axis');
    output.surveyRoundTrip=true;
    type('7','Digit7');next();
    output.measurements=[];
    for(const reading of ['命中长墙','命中长墙','交点超量程','极限平行','超平行','超平行','命中长墙']) {
      check($('rotation').textContent===reading,'Line state '+$('rotation').textContent+' vs '+reading);
      output.measurements.push($('rangeReport').textContent);
      type('e','KeyE');next();
    }
    set('aim',1000);next();
    check($('rotation').textContent==='极限平行','Continuous aim did not reach the limiting parallel');
    set('aim',1310);next();
    check($('rotation').textContent==='超平行','No positive gap');
    type('1','Digit1');next();
    output.controls='pass';output.views=FP.renderer.modes.length;
  }
  submitTestResult('PASS '+JSON.stringify(output));
})();
