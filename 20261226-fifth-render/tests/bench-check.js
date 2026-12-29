'use strict';
// The local harness injects this script on its own ephemeral loopback origin.
// Inspect the download as a Blob, without writing to the user's download folder.
(() => {
  const $=id=>document.getElementById(id),R=globalThis.FP.renderer;
  const gl=$('bench').getContext('webgl2');
  const report={views:0,materials:0,exports:[],angles:[]};
  const check=(ok,m)=>{if (!ok) throw Error(m);};
  const change=(id,v)=>{const f=$(id);f.value=String(v);f.dispatchEvent(new Event('input'));};
  function step() {
    globalThis.advancePreviewFrame(32);
    check($('failure').hidden,$('failure').textContent);
    const e=gl.getError();check(!e,'Workbench WebGL error '+e);
    check($('bench').clientWidth>0 && $('bench').clientHeight>0,'Layout failed');
    report.views++;
  }
  function exportPart() {
    const src=$('source').value;
    const key=src.match(/assets\.(\w+)\(/)?.[1];
    const options=JSON.parse(src.slice(src.indexOf('{'),src.lastIndexOf('}')+1));
    const expected=R.assets[key](options);
    const original=HTMLAnchorElement.prototype.click;
    let actual;
    try {
      HTMLAnchorElement.prototype.click=function() {
        check(this.href.startsWith('blob:') && this.download.endsWith('.json'),'Not a local Blob');
        const request=new XMLHttpRequest();
        request.open('GET',this.href,false);request.send();
        actual=JSON.parse(request.responseText);
      };
      $('save').click();
    } finally {HTMLAnchorElement.prototype.click=original;}
    check(JSON.stringify(actual)===JSON.stringify(expected),'JS/JSON export disagreement for '+key);
    const test=R.prepare(actual);
    report.exports.push([key,test.faceCount]);
  }
  step();
  const buttons=Array.from($('parts').children);
  check(buttons.length===5,'Asset catalog incomplete');
  for (const button of buttons) {
    button.click();step();
    for (const option of $('surface').options) {
      change('surface',option.value);step();report.materials++;
    }
    change('surface',$('surface').options[0].value);
    change('size',$('size').min);change('K',-.25);step();
    change('size',$('size').max);change('K',-2.25);step();
    change('K',-1);button.click();step();
    if (!$('front').hidden) {$('front').click();step();}
    exportPart();
  }
  buttons[0].click();step();$('front').click();
  for (const k of [.5,Math.SQRT1_2,1,Math.sqrt(1.5),1.5]) {
    change('K',-Math.round(100*k*k)/100);step();
    const horizontal=360/Math.PI*Math.atan(Math.tanh(k*.39)/Math.sinh(k*1.32));
    const vertical=360/Math.PI*Math.atan(.39/1.32);
    const text=$('readout').textContent;
    check(text.includes(horizontal.toFixed(2)+'°') && text.includes(vertical.toFixed(2)+'°'),
      'Angular metrics '+text+' vs '+horizontal+' '+vertical);
    report.angles.push([k,horizontal,vertical]);
  }
  for (const option of $('mode').options) {change('mode',option.value);step();}
  submitTestResult('PASS '+JSON.stringify(report));
})();
