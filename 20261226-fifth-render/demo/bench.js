'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const R=globalThis.FP?.renderer,M=R?.math,A=R?.assets,O=[0,0],pi=Math.PI;
  const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
  const names={gauge:'测角表盘',chalkboard:'粉笔黑板',plan:'复测图纸',sector:'分区路牌',warning:'安全警示',
    lightbox:'透光铭牌',relay:'控制盘',archive:'档案书脊',brass:'黄铜',black:'黑钢',steel:'氧化钢',
    azimuth:'黄铜刻度',ochre:'赭色漆',green:'绿珐琅',opal:'冷白灯',tungsten:'钨丝灯',
    ready:'就绪灯',signal:'警报灯',compass:'双针测盘'};
  const catalog=[
    {fn:'panel',id:'plate',name:'仪表板',title:'嵌装仪表板',code:'FITTED PANEL',field:'面板宽度',
      min:36,max:126,start:78,extra:['表针角度',0,360,45],
      materials:['gauge','chalkboard','plan','sector','relay','warning','lightbox','archive'],
      z:1.44,d:1.32,tilt:.051,yaw:.13,
      tip:'板面内的刻度盘是正圆。转到正面改变曲率，观察水平与竖直视角如何分离。'},
    {fn:'azimuthRing',id:'scale',name:'测角环',title:'悬挂测角环',code:'AZIMUTH RING',field:'外半径',
      min:24,max:85,start:54,extra:['分划转角',0,360,9],
      materials:['azimuth','brass','steel','green'],z:1.48,d:1.72,tilt:.026,yaw:-.22,
      tip:'内环中空。屏幕后方的构件能从开孔中直接看到，CPU 拾取和阴影图也会穿过孔洞。'},
    {fn:'compass',id:'compass',name:'测针',title:'平行移动测针',code:'TRANSPORT DIAL',field:'圆盘半径',
      min:12,max:54,start:31,extra:['顺时针偏角',-180,180,90],
      materials:['compass'],z:.077,d:1.08,tilt:1.07,yaw:.03,
      tip:'青色圆珠标记参考方向，琥珀指针显示带回的方向。盘面按真实极径与极角刻线。'},
    {fn:'pendant',id:'lamp',name:'吊灯',title:'测量廊吊灯',code:'PENDANT LIGHT',field:'灯芯半径',
      min:5,max:27,start:15,extra:['点光强度',0,500,128],
      materials:['tungsten','opal','ready','signal'],z:1.76,d:.96,tilt:-.22,yaw:.17,
      tip:'吊线、接头、钢罩、玻璃与压圈分开建模。灯芯和数学光源是两项独立输入，可分别调节。'},
    {fn:'railing',id:'rail',name:'栏杆',title:'检修道栏杆',code:'GEODESIC RAIL',field:'护栏高度',
      min:55,max:139,start:94,extra:['立柱最大间距',15,66,37],
      materials:['brass','black','steel','green','ochre'],z:.58,d:2.46,tilt:.32,yaw:.3,
      tip:'柱脚沿同一条测地线等弧长布置，首尾都落在端点上。调整曲率后再比较顶杆在画面中的弯曲程度。'}
  ];
  const canvas=$('bench');
  let app,part,model,scene,az=0,tilt=0,zoom=1,anchor=null,dirty=false,rebuild=false;
  function fail(err) {
    $('failure').hidden=false;
    $('failure').textContent='试装中断\n'+err.message;
    console.error(err);
  }
  function request(change=false) {
    rebuild||=change;
    if (!dirty) {dirty=true;requestAnimationFrame(draw);}
  }
  function reset() {az=part.yaw;tilt=part.tilt;zoom=1;request();}
  function choose(item) {
    part=item;
    const index=catalog.indexOf(part);
    $('partCode').textContent='B · 0'+(index+1)+'   /   '+part.code;
    $('title').textContent=part.title;
    $('description').textContent=part.tip;
    const surface=$('surface');surface.replaceChildren();
    $('front').hidden=!['panel','compass','azimuthRing'].includes(part.fn);
    for (const key of part.materials) surface.add(new Option(names[key],key));
    surface.disabled=surface.length===1;
    $('sizeName').textContent=part.field;
    Object.assign($('size'),{min:part.min,max:part.max,step:1,value:part.start});
    const [label,min,max,value]=part.extra;
    $('valueName').textContent=label;
    Object.assign($('param'),{min,max,step:1,value});
    Array.from($('parts').children).forEach((b,j)=>b.setAttribute('aria-pressed',String(j===index)));
    reset();request(true);
  }
  function definition() {
    const K=Number($('K').value),size=Number($('size').value)/100,t=Number($('param').value);
    const param=+(t*pi/180).toFixed(9),mat=$('surface').value;
    const options={id:part.id,position:[0,0],curvature:K};
    const yaw=-pi/2;
    $('sizeValue').value=size.toFixed(2);
    $('angleValue').value=part.fn==='pendant'||part.fn==='railing'?(t/100).toFixed(2):t+'°';
    $('angleRow').hidden=(part.fn==='panel' && mat!=='gauge') || (part.fn==='azimuthRing' && mat!=='azimuth');
    switch(part.fn) {
      case 'panel': {
        const ratio={chalkboard:.64,plan:.82,sector:.8,warning:.7,lightbox:.39,relay:.82,archive:1};
        return {...options,yaw,z:part.z,width:size,height:+(size*(ratio[mat]??1)).toFixed(5),
          material:mat,...(mat==='gauge'?{interactive:true,value:param}:{})};
      }
      case 'azimuthRing':
        return {...options,yaw,z:part.z,radius:size,width:+(.135*size).toFixed(5),ceiling:3.4,
          material:mat,...(mat==='azimuth'?{value:param}:{})};
      case 'compass':
        return {...options,yaw:pi/2,radius:size,bottom:.008,interactive:true,value:param};
      case 'pendant':
        return {...options,z:part.z,ceiling:3.4,radius:size,material:mat,
          light:{intensity:t/100,range:3.4,scatter:.29,shadow:true}};
      case 'railing':
        return {id:part.id,curvature:K,a:M.along(O,pi,1.08,K),b:M.along(O,0,1.08,K),
          height:size,spacing:t/100,rail:mat};
    }
  }
  function prepare() {
    const options=definition(),K=options.curvature;
    model=A[part.fn](options);
    const args=JSON.stringify(options,null,2).replace(/\[\s*0,\s*0\s*\]/g,'[0,0]');
    $('source').value='const part =\nFP.renderer.assets.'+part.fn+'('+args+');';
    const total=Object.values(model).reduce((s,v)=>s+(Array.isArray(v)?v.length:0),0);
    $('count').textContent=total+' 项';
    $('feedback').textContent='只包含所选构件，预览布景不会导出。';
    // The enclosure and inspection lights are deliberately absent from exports.
    const at=(a,d)=>M.along(O,a,d,K);
    const wall=(d,side)=>M.along(at(pi/2,d),0,side,K);
    const room=[
      {id:'_wall',a:wall(.81,-3.1),b:wall(.81,3.1),bottom:0,top:3.4,material:'ash'},
      {id:'_stripe',a:wall(.792,-2.95),b:wall(.792,2.95),bottom:1.03,top:1.048,material:'brass'}
    ];
    // A closed circular test chamber, plus two geodesic wall brackets.
    const posts=[{position:O,radius:4.82,top:3.4,caps:false,material:'rib',castShadow:false},
      {position:O,radius:4.8,bottom:.71,top:.726,caps:false,material:'brass',castShadow:false}];
    const mounts=[];
    const home=at(-pi/2,part.d*Math.cos(part.tilt));
    for (const s of [-1,1]) {
      if (part.fn==='panel') {
        const x=s*.23*options.width;
        const vertices=[wall(.053,x-.026),wall(.053,x+.026),wall(.83,x+.026),wall(.83,x-.026)];
        mounts.push({vertices,bottom:part.z-.067,top:part.z+.067,material:'black'});
      }
      for (let j=0;j<3;j++) {
        const p=M.along(home,pi/2+s*(.354+.147*j),part.d+1.35,K);
        posts.push({position:p,radius:.143,bottom:0,top:3.39,material:j===0?'grille':'steel'},
          {position:p,radius:.147,bottom:1.334,top:1.36,material:'brass'},
          {position:p,radius:.149,bottom:2.27,top:2.4,material:j===0?'opal':'tungsten',gain:.205});
      }
      posts.push({position:wall(.426,s*.865),radius:.045,top:3.4,material:'steel'},
        {position:wall(.411,s*.752),radius:.018,top:3.4,material:'brass'},
        {position:wall(.43,s*.925),radius:.021,bottom:.34,top:2.35,material:'opal'});
    }
    scene={...model,ceiling:3.4,floor:{z:0,material:'terrazzo'},
      walls:[...model.walls,...room],cylinders:[...model.cylinders,...posts],objects:[...model.objects,...mounts],
      lights:[...model.lights,
        {id:'_key',color:'#ffd7a3',position:at(-2.074,.94),z:2.34,intensity:2.8,shadow:true,haze:0},
        {id:'_fill',color:'#a9e3ee',position:at(-.71,.86),z:1.37,intensity:1.01,shadow:true,haze:0},
        {id:'_rim',color:'#76b1b7',position:at(pi/2,.43),z:2.64,intensity:1.2,haze:0}]};
    app.setScene(scene).setOptions({mode:$('mode').value});
  }
  function angularSpan(cam,face) {
    // Measure angular extents at the eye, also for tilted and oblique views.
    // No screen-pixel/degree approximation is involved.
    const log=(p,z)=>{
      const r=M.distance(cam.position,p,scene.curvature),a=M.bearing(cam.position,p);
      const h=z-cam.eyeHeight,d=Math.hypot(r,h);
      return [r*Math.cos(a)/d,r*Math.sin(a)/d,h/d];
    };
    const angle=(a,b)=>(180/pi*Math.acos(clamp(a.reduce((v,x,j)=>v+x*b[j],0),-1,1))).toFixed(2)+'°';
    return '\n'+angle(log(face.a,part.z),log(face.b,part.z))+'   横角'+
      '\n'+angle(log(O,face.bottom),log(O,face.top))+'   纵角';
  }
  function draw() {
    dirty=false;
    try {
      if (rebuild) {prepare();rebuild=false;}
      app.resize(Math.max(1,canvas.clientWidth),Math.max(1,canvas.clientHeight),Math.min(2,devicePixelRatio||1));
      const d=part.d*zoom;
      const position=M.along(O,az-pi/2,d*Math.cos(tilt),scene.curvature);
      const camera={position,yaw:M.bearing(position,O),pitch:-tilt,
        eyeHeight:part.z+d*Math.sin(tilt),fov:1.046};
      const stats=app.render(camera,{options:{focus:d},time:0});
      const measure=['panel','azimuthRing'].includes(part.fn);
      $('readout').textContent='K  −'+(-scene.curvature).toFixed(2)+'\n'+d.toFixed(2)+'   光程'+
        (measure?angularSpan(camera,model.walls[0]):'\n'+stats.faces+'   场景面');
    } catch(e) {fail(e);}
  }
  function orbit(x,y) {
    az=clamp(az+x,-1.2,1.2);
    const d=part.d*zoom;
    tilt=clamp(tilt+y,Math.asin(clamp((.085-part.z)/d,-.98,.98)),Math.asin(clamp((3.27-part.z)/d,-.98,.999)));
    request();
  }
  function setup() {
    for (const item of catalog) {
      const b=document.createElement('button');b.textContent=item.name;b.onclick=()=>choose(item);
      $('parts').append(b);
    }
    $('reset').onclick=reset;
    $('front').onclick=()=>{az=0;tilt=part.fn==='compass'?pi/2:0;request();};
    for (const id of ['K','surface','size','param']) $(id).oninput=()=>request(true);
    $('mode').oninput=()=>{app.setOptions({mode:$('mode').value});request();};
    canvas.onpointerdown=e=>{anchor=e;canvas.setPointerCapture(e.pointerId);};
    canvas.onpointermove=e=>{
      if (!anchor || e.pointerId!==anchor.pointerId) return;
      orbit((anchor.clientX-e.clientX)*.008,(e.clientY-anchor.clientY)*.007);anchor=e;
    };
    canvas.onlostpointercapture=()=>{anchor=null;};
    canvas.onwheel=e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(.0011*e.deltaY),.55,1.6);orbit(0,0);};
    canvas.ondblclick=reset;
    canvas.onkeydown=e=>{
      const dir={ArrowLeft:[-.1,0],ArrowRight:[.1,0],ArrowUp:[0,.09],ArrowDown:[0,-.09]}[e.code];
      if (dir) {e.preventDefault();orbit(...dir);}
    };
    $('copy').onclick=async()=>{
      const field=$('source');
      try {await navigator.clipboard.writeText(field.value);$('feedback').textContent='已复制构件调用。';}
      catch {field.focus();field.select();$('feedback').textContent='已选中调用代码，可按 Ctrl+C 复制。';}
    };
    $('save').onclick=()=>{
      if (rebuild) prepare();
      const blob=new Blob([JSON.stringify(model,null,2)+'\n'],{type:'application/json'});
      const link=document.createElement('a');
      link.download='fp-'+part.id+'.json';link.href=URL.createObjectURL(blob);
      link.click();setTimeout(()=>URL.revokeObjectURL(link.href),4000);
      $('feedback').textContent='已生成 '+link.download+'。';
    };
    addEventListener('resize',()=>request());
    canvas.addEventListener('webglcontextrestored',()=>request(true));
    const name=new URLSearchParams(location.search).get('part');
    choose(catalog.find(x=>x.fn===name) || catalog[0]);
  }
  try {
    app=R.create(canvas,{quality:'high',ambient:.31,exposure:1,reflection:0,aperture:.0012,far:7,
      fogColor:'#283e41',fogDensity:.087,vignette:.31,grain:.005,bloom:.215});
    setup();
    draw();
  } catch(e) {fail(e);}
})();
