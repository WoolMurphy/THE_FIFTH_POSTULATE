'use strict';
(() => {
  const frame=document.getElementById('surface');
  const params=new URLSearchParams(location.search);
  const answer={frames:0,rectangles:0,overlaps:[],outside:[],failed:[],drawer:0};
  frame.onload=()=>{
    const page=frame.contentDocument,host=frame.contentWindow;
    if (!page.getElementById('view')) return;
    const $=s=>page.querySelector(s);
    if (!$('#failure').hidden) throw Error($('#failure').textContent);
    const sizes=[[320,568],[360,740],[390,844],[412,915],[568,320],[640,360],[844,390],
      [768,1024],[820,492],[1024,768],[1280,720],[1440,900]];
    const ids=['.identity','.tools','.location','.paging','#stick','#touchUse','#transport','#guide','#sheet'];
    function bounds(el) {
      const v=el.getBoundingClientRect();
      return {x:v.x,y:v.y,r:v.right,b:v.bottom,width:v.width,height:v.height};
    }
    for (const touch of [true,false]) {
      if ($('#touchMode').checked!==touch) $('#touchMode').click();
      for (const map of [false,true]) for (const [w,h] of sizes) {
        frame.width=w;frame.height=h;
        $('#mode').value=map?'poincare':'lit';
        $('#mode').dispatchEvent(new Event('change'));
        const tag=w+'×'+h+(touch?' touch':' mouse')+(map?' map':' view');
        host.dispatchEvent(new Event('resize'));
        const box=bounds($('#view'));
        if (box.width!==w || box.height!==h) answer.failed.push([tag,box]);
        const active=[];
        for (const id of ids) {
          const rect=bounds($(id));
          if (!rect.width || !rect.height) continue;
          answer.rectangles++;
          if (rect.x<-.02 || rect.r>w+.02 || rect.y<-.02 || rect.b>h+.02)
            answer.outside.push([tag,id,rect]);
          for (const [other,prev] of active) {
            if (Math.min(prev.r,rect.r)-Math.max(prev.x,rect.x)>1 &&
                Math.min(prev.b,rect.b)-Math.max(prev.y,rect.y)>1)
              answer.overlaps.push([tag,id,other]);
          }
          active.push([id,rect]);
        }
        if (touch!==active.some(([id])=>id==='#stick')) answer.failed.push([tag,'stick']);
        $('#open').click();
        const drawer=bounds($('#drawer')),scroll=$('.scroll');
        if (!$('#drawer').open || drawer.x<-.1 || drawer.r>w+.1 || drawer.b>h+.1 || scroll.scrollWidth>scroll.clientWidth+1)
          answer.failed.push([tag,'drawer',drawer,scroll.scrollWidth,scroll.clientWidth]);
        answer.drawer++;
        $('#close').click();
        answer.frames++;
      }
    }
    if (!$('#touchMode').checked) $('#touchMode').click();
    $('#mode').value='lit';
    $('#mode').dispatchEvent(new Event('change'));
    frame.width=Number(params.get('width')||390);
    frame.height=Number(params.get('height')||844);
    if (params.has('panel')) $('#open').click();
    const ok=!answer.outside.length && !answer.overlaps.length && !answer.failed.length;
    const result=(ok?'PASS ':'FAIL ')+JSON.stringify(answer);
    document.getElementById('result').textContent=result;
    submitTestResult(result);
  };
  frame.src='../index.html?touch=1&quality=low&scene='+(params.get('scene')==='parallel'?'parallel':'pentagon');
})();
