// Stand-alone B-module visual studies. No FP.world, FP.game or external assets.
const FPScenes=(()=>{
  'use strict';
  const {math:M,builders:B}=globalThis.FP.renderer;
  const pi=Math.PI, tau=2*pi;
  const lerp=M.lerp;
  const polar=(a,r)=>M.along([0,0],pi/2-a,r);
  const at=(c,a,x)=>M.along(c,a,x);
  const amber='#ffb366',day='#9dcbd2';
  const kit=(curvature,ceiling=5.7)=>{
    const k=Math.sqrt(-curvature);
    const scene={curvature,floor:{z:0,material:'floor'},ceiling:{z:ceiling,material:'ceiling'},
      walls:[],cylinders:[],objects:[],lights:[],slabs:[],doors:[],materials:{}};
    let serial=0;
    const wall=(a,b,bottom,top,material,meta={})=>scene.walls.push(
      {a,b,bottom,top,material,id:'wall.'+(serial++),...meta});
    const pole=(position,r,bottom,top,material,meta={})=>scene.cylinders.push(
      {position,radius:r/k,bottom,top,material,id:'shaft.'+(serial++),...meta});
    const lum=(position,z,intensity,color=amber,shadow=false,extras={})=>{
      const light={id:'light.'+(serial++),position,z,color,intensity,shadow,range:5.3,radius:.14,...extras};
      scene.lights.push(light);return light.id;
    };
    function band(a,b,z0,z1,mat,delta=.12,inner='black',under='steel',from=[0,0]) {
      const inset=p=>lerp(p,from,delta/M.distance(p,from));
      const A=inset(a),B=inset(b);
      wall(A,B,z0,z1,mat,{solid:false});
      wall(a,b,z0,z1,inner,{solid:false});
      const vertices=[A,B,b,a];
      scene.slabs.push({z:z0,vertices,material:under},{z:z1,vertices,material:inner});
    }
    // A transverse geodesic at normal distance d/k. x is arc length in curvature radii.
    function bay(theta,d) {
      const p=(x,offset=0)=>at(polar(theta,d+offset),-theta,x);
      const strip=(x0,x1,y0,y1,mat,offset=0,meta)=>wall(p(x0,offset),p(x1,offset),y0,y1,mat,meta);
      function plate(x,z,w,h,mat,depth=-.04,meta={}) {
        const nonSolid={solid:false,castShadow:false};
        strip(x-w*.5-.027,x+w*.5+.027,z-h*.5-.028,z+h*.5+.028,'black',depth+.012,nonSolid);
        strip(x-w*.5,x+w*.5,z-h*.5,z+h*.5,mat,depth,{...nonSolid,...meta});
      }
      function rib(x,width,z0,z1,mat,depth=-.08) {
        const corners=[p(x-width*.5,depth),p(x+width*.5,depth),p(x+width*.5,.006),p(x-width*.5,.006)];
        scene.objects.push({vertices:corners,bottom:z0,top:z1,material:mat,caps:true});
      }
      return {p,strip,plate,rib};
    }
    function pendant(position,z,style='tungsten',top=ceiling,sz=1) {
      const parts=[['black',.009,z+.12,top],['brass',.046,z+.085,z+.16],
        ['steel',.135,z+.043,z+.093],[style,.098,z-.036,z+.048],['brass',.11,z-.053,z-.04]];
      for(const [material,r,b,t] of parts) if (t>b)
        pole(position,r*sz,b,t,material,{solid:false,castShadow:false});
    }
    return {k,scene,wall,pole,lum,band,bay,pendant};
  };

  function atrium(curvature=-1) {
    const {scene,k,wall,pole,lum,band,bay,pendant}=kit(curvature,6.45);
    const camera={position:[0,0],yaw:pi/2,pitch:.01,eyeHeight:1.292,fov:1.436};
    scene.materials.shutter={base:'rib',color:'#4e5d57'};
    scene.materials.rustbelt={base:'steel',color:'#804830'};
    scene.materials.celadon={base:'tiles',color:'#8a9687'};
    scene.materials.beacon={base:'tungsten',color:'#ff9c44',emission:2.65};
    scene.materials.ice={base:'opal',color:'#93c4c0',emission:1.21};
    scene.materials.guide={base:'ochre',emission:.12};
    const n=26,da=tau/n,r=3.5,ri=Math.atanh(Math.tanh(r)*Math.cos(.5*da));
    // Offset courses live on a different supporting geodesic. Their sector
    // width is atanh(sinh(d) * tan(da/2)), not the width of the original bay.
    const widthAt=(d,half)=>Math.atanh(Math.sinh(d)*Math.tan(half));
    const wallMat=i=>['ash','concrete','ash','shutter','concrete'][(i+35)%5];
    const panel=(a,b,u,v,z0,z1,mat,extra)=>wall(lerp(a,b,u),lerp(a,b,v),z0,z1,mat,extra);
    // Survey rotunda. Each bay has a true chord, including its curving lintels.
    for (let i=-n/2;i<n/2;i++) {
      const theta=i*da;
      const a=polar(theta-da/2,r),b=polar(theta+da/2,r);
      const visible=Math.abs(i)<5;
      const arch=bay(theta,ri);
      if (i===0) {
        const gate=B.opening({a,b,bottom:0,top:2.44,height:2.06,width:1.70/k,id:'gate',curvature});
        scene.walls.push(...gate.walls);
        scene.doors.push({...gate.door,mode:'split',open:.64});
        arch.plate(0,2.262,1.42,.246,'lightbox',-.087);
        arch.strip(-1.11,1.11,2.11,2.15,'black',-.095);
        for (const sign of [-1,1]) {
          arch.rib(sign*.953,.142,0,2.44,'steel',-.14);
          arch.strip(sign*.953-.038,sign*.953+.038,.14,2.02,'brass',-.148);
          arch.plate(sign*.948,1.54,.095,.113,'signal',-.157);
        }
      } else if (i%3===0 || Math.abs(i)===1) {
        panel(a,b,0,.18,0,2.44,'concrete');panel(a,b,.82,1,0,2.44,'concrete');
        panel(a,b,.18,.82,1.93,2.44,wallMat(i));
        arch.strip(-1.04,1.04,.008,.13,'steel',-.049);
        if (visible) {
          arch.strip(-.94,.94,1.908,1.951,'brass',-.082);
          arch.strip(-.83,.83,1.863,1.895,i<0?'beacon':'ice',-.096);
          for (const s of [-1,1]) arch.rib(s*.984,.108,.017,2.39,'steel');
        }
      } else {
        wall(a,b,0,2.44,wallMat(i));
        if (visible) {
          arch.plate(0,1.27,1.97,1.12,'grille',-.058);
          const span=widthAt(ri-.036,da/2)-.015;
          arch.strip(-span,span,.19,.264,'steel',-.036);
          arch.strip(-span,span,.275,.295,'guide',-.034);
        }
      }
      // Cast balcony with a reveal, a brass nosing and steel handrails.
      band(a,b,2.42,2.605,'concrete',.36,'ash','ceiling');
      if (visible) {
        const aa=polar(theta-da/2,r-.376),bb=polar(theta+da/2,r-.376);
        wall(aa,bb,2.46,2.504,'black');
        wall(aa,bb,2.518,2.544,'brass');
        for (const z of [2.74,2.895,3.07]) wall(aa,bb,z,z+.022,'steel');
        for (let j=0;j<7;j++) pole(lerp(aa,bb,j/7),.014,2.60,3.097,'black');
      }
      wall(a,b,3.92,4.23,'concrete');
      wall(a,b,4.23,6.45,visible?'shutter':'ash');
      wall(a,b,4.31,4.356,i%3===0?'ice':'brass');
      // Continuous stanchions linking both levels. Octaves of dark and pale concrete.
      pole(a,.213,0,4.28,'ash');
      pole(a,.237,.024,.253,'steel');
      pole(a,.227,.287,.348,'brass');
      pole(a,.231,1.89,2.39,'steel');
      if (visible) {
        const left=polar(theta-.5*da,r-.293);
        pole(left,.048,.04,4.03,'black');
        pole(left,.052,1.665,2.02,'tungsten',{castShadow:false});
        pole(left,.071,1.63,1.665,'brass'); pole(left,.067,2.019,2.083,'brass');
      }
      if (Math.abs(i)<=3 && i!==0) {
        const light=polar(theta,ri-.29),warm=i<0;
        if (Math.abs(i)>1) pendant(light,2.133,warm?'tungsten':'opal',2.41,.94);
        lum(light,2.006,warm?2.17:1.36,warm?amber:day,Math.abs(i)===2,
          {flicker:i===-2?.14:0,radius:.18,haze:.48});
      }
    }
    // Second register: a much denser series of measuring lockers. It is visible
    // through real openings, so walking towards any bay resolves it naturally.
    const outerN=76;
    for (let i=-outerN/2;i<outerN/2;i++) {
      const u=(i-.5)*tau/outerN,v=(i+.5)*tau/outerN;
      const a=polar(u,5.16),b=polar(v,5.16);
      const mat=i%3===0?'grille':i%3===1?'green':'ash';
      wall(a,b,0,5.03,mat);
      pole(a,.102,.07,4.94,'black');
      if (Math.abs(i)<13) {
        const t=i*tau/outerN;
        const d=Math.atanh(Math.tanh(5.16)*Math.cos(pi/outerN)),unit=bay(t,d);
        const span=widthAt(d-.078,pi/outerN)-.016;
        for (const h of [.17,2.049,3.82]) unit.strip(-span,span,h,h+.044,'steel',-.078);
        for (const h of [.36,2.73]) unit.strip(-1.32,1.32,h,h+1.01,i===0?'lightbox':'archive',-.05);
        unit.strip(-1.1,1.1,3.76,3.815,i%3===0?'beacon':'ice',-.086);
        unit.strip(-1.12,1.12,1.735,1.824,i%5===0?'signal':'tungsten',-.08);
        for (const x of [-1.48,1.48]) unit.strip(x-.05,x+.05,.04,4.99,'brass',-.052);
      }
    }
    // Near vestibule, 05 stencil on the left, a powered vernier stand on the right.
    for (const side of [-1,1]) {
      const theta=side*(side===1?.85:.859),d=side===1?1.84:1.76;
      const box=bay(theta,d),width=side===1?.645:.617;
      const {p,strip,plate,rib}=box;
      const front=[p(-width),p(width),p(width,.54),p(-width,.54)];
      scene.objects.push({vertices:front,height:3.41,material:'concrete',sides:['concrete','ash','ash','ash']});
      const edge=-side*width;
      rib(edge,.13,0,3.42,'black',-.126);
      rib(edge+side*.103,.047,0,3.4,'brass',-.089);
      rib(side*(width-.06),.12,.05,3.4,'steel',-.106);
      strip(-width,width,.048,.134,'black',-.046);
      strip(-width,width,.78,.84,'steel',-.056);
      strip(-width,width,.847,.864,'guide',-.055);
      if (side<0) {
        const h=Math.max(1,k);
        plate(.014,1.292+.365/h,.685,.676/h,'sector',-.051);
        plate(-.059,1.031,.512,.19,'grille',-.041);
        strip(-.398,.397,2.102,2.176,'brass',-.103);
        strip(-.34,.338,2.083,2.113,'tungsten',-.11,{castShadow:false});
      } else {
        plate(-.066,1.366,.715,.952,'relay',-.093);
        plate(-.092,1.482,.401,.417,'gauge',-.135,{id:'dial',interactive:true,value:3*pi/4});
        plate(-.065,2.019,.291,.213,'warning',-.061);
        pole(p(-.46,-.123),.04,0,2.942,'rustbelt');
        for (let i=0;i<6;i++) pole(p(-.46,-.123),.052,.16+.49*i,.208+.49*i,'brass');
        pole(p(.192,-.157),.052,1.779,1.888,'signal',{castShadow:false});
      }
      const lamp=p(-side*.234,-.36);
      lum(lamp,side<0?2.01:1.887,side<0?.742:.516,side<0?'#ffca86':'#c4eddb',false,
        {radius:.25,haze:.02,range:2.7});
      const cord=p(edge,-.275);
      pole(cord,.036,0,3.44,'steel');
      for (const z of [.22,1.07,2.25,2.39]) pole(cord,.052,z,z+.043,'brass');
    }
    // Suspended mechanical datum. The crossbar is one horizontal geodesic.
    const gantry=bay(0,1.45);
    gantry.strip(-2.8,2.8,2.70,2.96,'black');
    gantry.strip(-2.8,2.8,2.686,2.725,'brass',-.029);
    for (let i=-3;i<=3;i++) {
      const p=gantry.p(.435*i);
      pole(p,.017,2.41,3.22,'steel',{solid:false});
    }
    pendant(polar(0,1.54),2.475,'tungsten',5.9,1.04);
    lum(polar(0,1.39),2.31,1.37,'#ffad54',true,{range:4.3,haze:.12,scatter:.37});
    lum(polar(0,3.48),1.75,3.15,'#83c8d0',false,{radius:.29,range:2.9,haze:.05});
    lum(polar(.28,2.9),3.59,2.6,'#91c5d3',false,{haze:.4,range:4.4});
    // Distant plinth and a single forbidden red sight line.
    const plinth=bay(0,3.43);
    plinth.strip(-.66,.66,0,.86,'black');
    plinth.strip(-.68,.68,.861,.934,'brass',-.052);
    plinth.strip(-.064,.064,.95,2.08,'signal',-.082,{castShadow:false});
    // Hanging azimuth circle. Each bezel is an annulus cut out of a real
    // geodesic plane. The supporting cables, the inner circle and the door
    // have different depths, and parallax reveals their separation.
    const dial=bay(0,1.682),cz=1.464;
    for (const [inner,outer,mat,dz] of [
      [.673,.751,'black',.024],[.68,.738,'azimuth',0],[.613,.624,'brass',.012],
      [.625,.632,'tungsten',.014],[.518,.527,'brass',.081]
    ]) {
      dial.strip(-outer*k,outer*k,cz-outer,cz+outer,mat,dz,
        {annulus:{inner,outer},id:'circle.'+outer,solid:false,castShadow:true});
    }
    for (const side of [-1,1]) {
      pole(dial.p(side*.411*k),.012,cz+.584,2.86,'brass',{solid:false});
      pole(dial.p(side*.696*k),.031,cz-.044,cz+.044,'brass',{solid:false});
    }
    scene.camera=camera;
    return {scene,camera,name:'测量中庭',subtitle:'THE SURVEY ATRIUM',target:'dial',
      options:{ambient:.239,fogDensity:.093,fogColor:'#35484c',exposure:.907,focus:2.07,aperture:.0024,far:Math.max(8,7.5/k)}};
  }
  function library(curvature=-1) {
    const k=Math.sqrt(-curvature),s=1/k;
    const camera={position:[0,-.12],yaw:pi/2+.0172,pitch:-.065,eyeHeight:1.38*s,fov:1.365};
    const lattice={p:6,q:6,yaw:pi/2,bottom:0,top:3.61*s,doorWidth:1.14*s,doorHeight:2.29*s,id:'shelves',cellUV:true};
    const {scene,pendant,lum,pole,bay}=kit(curvature,3.61*s);
    scene.lattice=lattice;
    scene.camera=camera;
    scene.floor.material='floor';
    pendant(polar(0,.913),2.006*s,'tungsten',3.51*s,.86);
    lum(polar(.05,.712),1.79*s,1.19*s*s,'#ffbd72',true,{range:3.77*s,haze:.17,scatter:.265});
    lum(polar(-.46,2.64),1.31*s,2.44*s*s,'#9dced8',true,{range:3.82*s,haze:.84});
    lum(polar(.31,2.65),1.68*s,2.64*s*s,'#ffc88e',true,{range:3.82*s,haze:.69});
    // Survey pegs are unique to the starting cell. The archives continue on demand.
    for (const i of [-1,1]) {
      const p=polar(i*.443,1.11);
      pole(p,.043,0,2.23*s,'steel');
      for (const z of [.15,.94,1.91]) pole(p,.057,z*s,(z+.05)*s,'brass');
      pole(p,.041,1.55*s,1.766*s,i<0?'signal':'tungsten',{castShadow:false});
    }
    const gate=bay(0,1.126);
    gate.strip(-.607,.607,2.19*s,2.24*s,'brass');
    // The only nonperiodic geometry and lamps are on the entry side. Their
    // influence lies within 6.47/k of its center. The local eye is within
    // acosh(3)/k and the demo limits far to 12/k. No radiance is removed
    // by omitting the group at a center separation above 21/k.
    const chart=B.archiveChart(curvature);
    function chartScene() {
      if (chart.atEntry) return scene;
      const near=chart.centerDistance<=21/k;
      const gate=chart.returnGate;
      return {...scene,
        cylinders:near?scene.cylinders.map(c=>({...c,position:chart.map(c.position),
          yaw:chart.heading(c.position,c.yaw)})):[],
        walls:near?scene.walls.map(w=>({...w,a:chart.map(w.a),b:chart.map(w.b)})):[],
        lights:near?scene.lights.map(l=>({...l,position:chart.map(l.position),
          shadowYaw:chart.heading(l.position,l.shadowYaw)})):[],
        guides:[{a:[0,0],b:gate.position,color:'#ffac45',width:3,dots:true}]};
    }
    return {scene,camera,chart,chartScene,name:'无穷书库',subtitle:'THE UNBOUNDED ARCHIVE',
      options:{ambient:.41,far:8.2*s,fogDensity:.154*k,fogColor:'#32484b',exposure:1.,focus:1.7*s,aperture:.0012}};
  }
  // The signal carries an axis along the five actual geodesic sides. The
  // stationary gauge reads it after transport back along the current radius.
  // It never uses an angle interpolated from a precomputed angular deficit.
  function surveyLoop(scene,vertices) {
    const origin=[0,0],k=Math.sqrt(-scene.curvature),initial=pi/2;
    const headings=[M.transportYaw(origin,vertices[0],initial)];
    for (let i=0;i<5;i++)
      headings.push(M.transportYaw(vertices[i],vertices[(i+1)%5],headings[i]));
    function sample(progress) {
      if (!Number.isFinite(progress) || progress<0 || progress>5) throw RangeError('Loop progress must be in [0,5]');
      const i=Math.min(4,Math.floor(progress)),t=progress-i;
      const a=vertices[i],b=vertices[(i+1)%5];
      const point=t===0?a:t===1?b:lerp(a,b,t);
      const direction=M.transportYaw(a,point,headings[i]);
      const read=M.transportYaw(point,origin,direction);
      const turn=Math.atan2(Math.sin(read-initial),Math.cos(read-initial));
      return {progress,point,direction,turn,read,bearing:M.bearing(origin,point)};
    }
    const start=sample(0);
    const sweep={a:origin,b:start.point,color:'#7ae7e7',width:1.8,dots:true};
    const carried={a:start.point,b:at(start.point,start.direction,.248),color:'#ffdc73',width:2.5};
    const dial={a:origin,b:at(origin,start.read,.38),color:'#ffdc73',width:2.6};
    const zero={a:origin,b:at(origin,initial,.46),color:'#93d3d8',width:2.2,dash:true};
    scene.guides.push(sweep,zero,dial,carried);
    // A narrow radial line on a survey plate. This layer has real finite
    // boundaries in the room and is occluded by the brass and by the gate.
    scene.slabs.push({id:'sweep',vertices,z:.0025,material:'survey',value:start.bearing,solid:false,castShadow:false});
    const instrument=globalThis.FP.renderer.assets.compass({id:'compass',position:origin,
      yaw:initial,curvature:scene.curvature,radius:.262/k,interactive:true,castShadow:false});
    scene.cylinders.push(...instrument.cylinders);
    scene.lights.push({id:'tracer',position:start.point,z:.125,intensity:.086/(k*k),radius:.057/k,
      range:.55/k,color:'#66e6fb',haze:.5,shadow:false});
    function apply(renderer,progress) {
      const obs=sample(progress);
      sweep.b=carried.a=obs.point;
      carried.b=at(obs.point,obs.direction,.248);
      dial.b=at(origin,obs.read,.38);
      renderer.setValue('compass',-obs.turn).setValue('sweep',obs.bearing).setLight('tracer',{position:obs.point});
      return obs;
    }
    return {sample,apply};
  }
  function pentagon(curvature=-1) {
    const scene=globalThis.FP.renderer.createTestScene({curvature});
    const k=Math.sqrt(-curvature);
    const mesh=B.tessellate({layers:2,curvature});
    scene.floor=0;scene.ceiling=3;
    scene.rooms[0].floor=false;scene.rooms[0].ceiling=false;
    Object.assign(scene.camera,{position:polar(pi,.46),eyeHeight:1.67,
      fov:Math.min(1.88,2*Math.atan(.69/k)),pitch:-Math.atan2(1.595,.355/k)});
    scene.doors[0].open=.46;
    scene.lights[0].scatter=.22;
    const P=scene.rooms[0].vertices;
    scene.slabs=[];scene.cylinders=[];
    scene.guides=P.map((a,i)=>{
      const b=P[(i+1)%5];
      scene.slabs.push({vertices:[a,b,lerp(b,[0,0],.046),lerp(a,[0,0],.046)],z:.009,
        material:'tungsten',solid:false,castShadow:false});
      scene.cylinders.push({position:a,radius:.037/k,bottom:0,top:.098,material:'brass',
        solid:false,castShadow:false});
      return {a,b,color:'#ffbb52',width:2,dots:true};
    });
    for (const edge of mesh.edges) {
      if (edge.cells.includes(0)) continue;
      const material=edge.id%3===0?'ash':'concrete';
      if (edge.cells.length===2 && edge.id%3!==0) {
        const gate=B.opening({id:'bay.'+edge.id,a:edge.a,b:edge.b,material,
          width:mesh.side*.66,height:2.218,curvature,top:3});
        scene.walls.push(...gate.walls);
      } else {
        scene.walls.push({...edge,id:'edge.'+edge.id,bottom:0,top:3,material});
      }
    }
    const Y=mesh.inradius;
    scene.lights.push({id:'beyond',position:M.along([0,0],pi/2,2*Y,curvature),z:1.715,
      color:'#82c4cd',intensity:1.7/k,shadow:true});
    scene.walls.push({a:lerp(scene.doors[0].a,mesh.cells[0].center,.026),
      b:lerp(scene.doors[0].b,mesh.cells[0].center,.026),material:'tungsten',bottom:2.29,top:2.347});
    const transport=surveyLoop(scene,P);
    return {scene,camera:scene.camera,transport,name:'正交五边形',subtitle:'RIGHT-ANGLED PENTAGON',
      options:{ambient:.38,exposure:1.,focus:Math.hypot(1.6,.46/k),aperture:.0016,
        fogColor:'#344446',fogDensity:.066,far:9}};
  }

  // Seven normals to one transverse geodesic. The metric dimensions of this
  // apparatus remain fixed as K changes, unlike the modular {p,q} buildings.
  function optics(curvature=-1) {
    const {scene,k,wall,lum,pole,bay}=kit(curvature,4.4);
    const camera={position:[0,0],yaw:pi/2,pitch:-.193,fov:1.37,eyeHeight:1.164};
    const O=[0,0],base=M.along(O,pi/2,.83,curvature);
    const F=(u,d)=>M.fromLocal(base,M.fromLocal([Math.tanh(.5*k*u),0],[0,Math.tanh(.5*k*d)]));
    const free={solid:false,castShadow:false};
    scene.camera=camera;
    scene.floor.material='terrazzo';
    scene.materials.laser={base:'opal',color:'#68fceb',emission:3.25};
    scene.materials.sodium={base:'tungsten',color:'#ff8f33',emission:4.45};
    scene.materials.bot={base:'steel',color:'#202e2d'};
    scene.materials.burn={base:'green',color:'#204440'};
    const beamZ=.634,spacing=.238;
    const stations=[0,.85,1.7,2.55,3.40];
    scene.guides=[];
    for (let i=-3;i<=3;i++) {
      const u=i*spacing,hot=i===0,beam=hot?'sodium':'laser';
      const a=F(u,.062),b=F(u,3.4);
      scene.guides.push({a:F(u,0),b,color:hot?'#ffbb52':'#7df2de',width:2,dots:true});
      if (i<3) for (const d of stations) {
        scene.guides.push({a:F(u,d),b:F(u+spacing,d),color:'#caa676',width:1,dash:true});
      }
      wall(a,b,beamZ-.008,beamZ+.008,beam,{...free,id:'channel.'+i});
      // Physical bundle thickness. All four corners lie on two normal rays.
      // Width fans out with κ instead of remaining a Euclidean strip.
      const half=.0032;
      scene.slabs.push({vertices:[F(u-half,.066),F(u+half,.066),F(u+half,3.394),F(u-half,3.394)],
        z:beamZ,material:beam,...free});
      for (const [j,d] of stations.entries()) {
        const p=F(u,d);
        const r=j===0?.058:j===4?.085:.026, height=j===4?.842:j===0?.68:.442;
        pole(p,r*k,0,height,'bot',{id:'stand.'+i+'.'+j});
        pole(p,(r+.008)*k,.018,.069,'brass');
        pole(p,(r+.003)*k,height-.069,height-.033,hot?'brass':'steel');
        if (j===0 || j===4) pole(p,(r+.008)*k,height-.03,height+.006,beam,free);
        if (j>0 && j<4) pole(p,r*.82*k,height,height+.016,'opal',free);
      }
      if (i!==0) {
        const anchor=F(u,3.534);
        pole(anchor,.103*k,.05,3.7,'ash');pole(anchor,.121*k,.49,.69,'brass');
        pole(anchor,.111*k,.735,1.91,'laser',free);
      }
    }
    // Survey marks in actual metres at equal travel times.
    for (let j=0;j<4;j++) {
      const d=stations[j];
      for (let i=-3;i<3;i++) {
        const u=i*spacing,v=(i+1)*spacing;
        wall(F(u,d),F(v,d),.349,.386,'brass',free);
        wall(F(u,d),F(v,d),.303,.342,'steel',free);
      }
    }
    const lab=bay(0,.8*k);
    lab.strip(-.866*k,.866*k,.088,.306,'burn',0);
    lab.strip(-.912*k,.912*k,.304,.337,'brass',-.023*k);
    for (const i of [-1,1]) {
      const angle=i*.74,desk=bay(angle,1.52*k);
      const w=.465*k;
      desk.strip(-w,w,0,2.95,'concrete');
      desk.plate(0,1.14,.494*k,.49,i<0?'plan':'gauge',-.068*k,
        i>0?{id:'dial',interactive:true,value:2*pi/3}:{});
      desk.strip(-.372*k,.372*k,1.514,1.550,'tungsten',-.093*k,free);
      lum(desk.p(-i*.102*k,-.401*k),1.475,.658,amber,true,{range:2.6,haze:.02});
    }
    const end=bay(0,4.555*k);
    end.strip(-1.6*k,1.6*k,0,3.97,'black');
    end.plate(0,1.522,.628*k,.314,'sodium',-.13*k);
    end.strip(-.012*k,.012*k,.024,1.124,'sodium',-.138*k,free);
    for(let i=-3;i<=3;i++) {
      const u=i*spacing,stop=F(u,3.61),a=M.bearing(stop,F(u,3.4))+pi/2;
      const terminal=x=>M.along(stop,a,x,curvature);
      wall(terminal(-.356),terminal(.356),0,2.48,'grille');
      wall(terminal(-.36),terminal(.36),2.48,2.55,'brass');
      wall(terminal(-.35),terminal(.35),2.555,2.6,i===0?'sodium':'laser');
      if (i!==0) {
        pole(terminal(-.31),.037*k,0,2.73,'steel');
        pole(terminal(.31),.037*k,0,2.73,'steel');
      }
    }
    const R=5.31*k,N=68;
    for(let i=0;i<N;i++) {
      if (Math.abs(Math.atan2(Math.sin((i+.5)*tau/N),Math.cos((i+.5)*tau/N)))<1.002) continue;
      const a=polar(i*tau/N,R),b=polar((i+1)*tau/N,R);
      wall(a,b,0,4.42,i%4?'ash':'rib');
      wall(lerp(a,O,.021),lerp(b,O,.021),2.128,2.17,i%5?'steel':'tungsten');
      pole(a,.064*k,0,4.42,'bot');
    }
    lum(F(0,.084),.784,.69,'#a8efe8',true,{radius:.279,range:2.8,haze:.1});
    for (const u of [-.443,.443]) lum(F(u,1.41),.773,1.06,'#67e6d9',false,{radius:.371,range:3.43,haze:.14});
    lum(F(0,2.875),1.72,2.64,'#ff9952',true,{radius:.271,range:4.34,haze:.12,scatter:.57,
      spot:{yaw:-pi/2,pitch:-.45,angle:.64,inner:.41}});
    lum([0,-.176],2.03,1.44,'#bbc8c6',false,{haze:0});
    const readings=stations.map(s=>[s,M.distance(F(0,s),F(spacing,s),curvature)]);
    return {scene,camera,name:'测地光轨',subtitle:'GEODESIC DEVIATION',spacing,readings,
      options:{ambient:.232,fogColor:'#20363c',fogDensity:.123,far:8.8,focus:2.13,
        aperture:.0014,bloom:.39,exposure:1.04}};
  }
  function well(curvature=-1) {
    const {scene,k,wall,pole,lum,bay}=kit(curvature,6.6);
    scene.floor={z:-7.3,material:'black'};
    scene.materials.shaft={base:'concrete',color:'#717975'};
    scene.materials.burnt={base:'steel',color:'#7c4834'};
    scene.materials.dim={base:'opal',color:'#78b8c7',emission:.78};
    scene.materials.hot={base:'tungsten',color:'#ff9e42',emission:2.81};
    scene.materials.needle={base:'brass',color:'#cab16a',emission:.192};
    const camera={position:[0,0],yaw:pi/2,pitch:-.479,eyeHeight:1.508,fov:1.277};
    scene.camera=camera;
    const free={castShadow:false,solid:false};
    const n=80,R=3.41;
    // Ranks of test stations around a shaft, each with its own reveal and windows.
    // A high-sided ring makes the silhouette almost equidistant from the eye.
    for (let i=-n/2;i<n/2;i++) {
      const theta=tau*i/n,da=pi/n;
      const a=polar(theta-da,R),b=polar(theta+da,R);
      const F=polar(theta-da,R-.126),G=polar(theta+da,R-.126);
      const detail=Math.abs(i)<=17;
      wall(a,b,-7.3,6.6,i%4===0?'rib':'shaft');
      for (let j=-3;j<3;j++) {
        const z=.021+j*1.84;
        if (detail) {
          wall(F,G,z-.16,z+.098,j===0?'steel':'concrete');
          wall(polar(theta-da,R-.169),polar(theta+da,R-.169),z+.041,z+.079,
            j===0?'needle':'black');
          const m=i%4===0?'steel':(Math.abs(i*7+j*5)%11<2?'hot':(i+j)%3===0?'dim':'grille');
          const A=lerp(F,G,.107),B=lerp(F,G,.893);
          wall(A,B,z+.426,z+1.372,m,free);
          if (m==='dim'||m==='hot') {
            const C=polar(theta,R-.298);
            pole(C,.02,z+.402,z+1.393,'black',free);
          }
        } else if (j===0 || j===-1) wall(F,G,z-.178,z+.075,'steel');
      }
      if (i%4===0) {
        pole(F,.128,-7.3,6.56,'ash');
        pole(polar(theta-da,R-.266),.047,-7.3,6.5,'black');
        if (detail) for (const j of [-3,-2,-1,0,1]) {
          const z=j*1.84;
          pole(F,.138,z+.23,z+.35,'burnt');
          pole(polar(theta-da,R-.267),.057,z+.34,z+.398,'signal',free);
        }
      }
    }
    // The suspended top is a genuine π/2 pentagon, its rails and five cables
    // retain the same footpoints at every height in the product.
    const center=polar(0,2.06),pent=B.regularCell({curvature,center,yaw:pi/2+.667});
    camera.position=polar(Math.atan2(.065,.28),Math.hypot(.065,.28));
    camera.yaw=M.bearing(camera.position,center);
    camera.pitch=-Math.atan2(camera.eyeHeight+.09,M.distance(camera.position,center,curvature))+.045;
    camera.fov=1.20;
    const P=pent.vertices;
    scene.guides=P.map((a,i)=>({a,b:P[(i+1)%5],width:2,color:'#ffbb52',dots:true}));
    scene.slabs.push({vertices:P,z:-.124,material:'terrazzo',anchor:center});
    scene.slabs.push({vertices:P,z:-.422,material:'steel',anchor:center});
    for(let i=0;i<5;i++) {
      const a=P[i],b=P[(i+1)%5];
      wall(a,b,-.42,-.324,'steel');
      wall(a,b,-.324,-.292,'tungsten',free);
      wall(a,b,-.292,-.124,'brass');
      wall(a,b,-.105,-.052,'hot',free);
      pole(a,.038,-.6,6.6,'black');
      pole(a,.022,-6.93,-.6,'brass');
      for (const z of [-.62,-.123,.15,1.385]) pole(a,.068,z,z+.076,'needle');
      pole(a,.033,1.472,1.558,'signal',free);
      const arm=lerp(center,a,.586);
      pole(arm,.033,-.122,.112,'brass');
      wall(arm,lerp(center,P[(i+2)%5],.586),.061,.078,'opal',free);
      wall(center,arm,.002,.018,'needle',free);
    }
    pole(center,.29,-.12,-.008,'black');
    pole(center,.244,-.008,.024,'brass');
    pole(center,.17,.024,.038,'tungsten',free);
    pole(center,.036,.038,3.918,'brass');
    pole(center,.067,.26,.498,'tungsten',free);
    pole(center,.047,-7.31,-.42,'brass');
    lum(lerp([0,0],center,.90),.526,1.27,'#ffb04b',true,{haze:.065,radius:.27});
    lum(lerp([0,0],center,.918),-2.14,3.96,'#61aaba',false,{radius:.36,haze:.17});
    const search=polar(-.294,1.984);
    pole(search,.103,2.264,2.381,'black',free);
    pole(search,.086,2.237,2.267,'opal',free);
    pole(search,.016,2.38,6.61,'steel',free);
    lum(search,2.19,6.28,'#97cfdc',true,{radius:.17,range:5.8,haze:0,scatter:2.46,
      spot:{yaw:M.bearing(search,center),pitch:-Math.atan2(2.33,M.distance(search,center,curvature)),
        angle:.364,inner:.201}});
    for (const i of [-2,-1,1,2]) {
      const a=i*.439;
      lum(polar(a,2.61),i%2?.882:-.475,i<0?1.83:1.416,i<0?'#a4d8d7':'#ffbd84',i===1||i===-1,
        {haze:0,radius:.32,range:3.44});
    }
    // A small ledge on the rim. Lateral brackets let the player look down.
    const deck=bay(0,.64),back=bay(pi,1.88);
    const A=deck.p(-1.05),B1=deck.p(1.05),C=back.p(-1.37),D=back.p(1.37);
    const platform=[A,B1,C,D];
    scene.objects.push({id:'observer-balcony',vertices:platform,top:0,bottom:-.196,
      material:'steel',topMaterial:'floor',anchor:[0,0]});
    for (const [a,b] of [[A,B1],[B1,C],[C,D],[D,A]]) {
      for (const z of [.384,.802]) wall(a,b,z,z+.033,z>.5?'brass':'black');
      wall(a,b,.747,.801,'steel');
      for (let i=0;i<4;i++) {
        const p=lerp(a,b,i/4);
        pole(p,.025,-.1,.844,'black');
        pole(p,.032,.819,.855,'brass');
        pole(p,.034,.064,.136,'burnt');
      }
    }
    for (const side of [-1,1]) {
      const theta=side*1.034;
      const frame=bay(theta,1.458);
      frame.strip(-.592,.592,-5.93,5.7,'concrete');
      frame.rib(-side*.542,.132,-5.75,5.29,'black');
      frame.rib(-side*.367,.084,-5.75,5.29,'burnt');
      frame.plate(.03,1.418,.53,.547,side<0?'warning':'sector',-.067);
      frame.plate(.04,.566,.61,.718,'grille',-.047);
      pole(frame.p(-side*.461,-.145),.052,1.578,1.745,'signal',free);
      lum(frame.p(-side*.466,-.486),1.473,.72,side<0?'#ffba63':'#9dbbbc',false,
        {range:2.5,haze:.04,radius:.29});
    }
    lum([0,-.17],1.79,1.41,'#f7bd82',false,{range:2.3,haze:0});
    return {scene,camera,platform,name:'悬垂井',subtitle:'THE PLUMB SHAFT',
      options:{ambient:.315,fogDensity:.123,fogColor:'#273d44',exposure:.986,focus:2.16,
        far:10.6,aperture:.003,reflectionZ:0}};
  }
  // A four-unit optical bench aimed at a *complete* geodesic. The instrument
  // has its own origin. The observer may walk around it without changing a shot.
  function parallel(curvature=-1) {
    const {scene,k,pole,wall,lum}=kit(curvature,4.6);
    const O=[0,0],Y=pi/2,D=1.05,Z=.94;
    const step=(p,heading,s)=>M.along(p,heading,s,curvature);
    const at=(heading,s)=>step(O,heading,s);
    const camera=scene.camera={position:at(-Y,.74),yaw:Y,pitch:-.281,eyeHeight:1.51,fov:1.392};
    const a=at(Y,D),line={id:'datum',a,b:step(a,0,.8),bottom:0,top:4.6,material:'ranging'};
    const Pi=M.lineProbe(O,Y,line,curvature).parallelAngle;
    scene.lines=[line];
    scene.floor={z:0,material:'survey',anchor:O,yaw:Y};
    scene.materials={...scene.materials,
      coldRail:{base:'opal',color:'#66ccde',emission:1.72},
      lens:{base:'tungsten',color:'#fff2ba',emission:8.8},
      trace:{base:'tungsten',color:'#ffc362',emission:5.1},
      salt:{base:'steel',color:'#766349'},paint:{base:'green',color:'#284447'}};
    const quiet={solid:false,castShadow:false};
    const shaft=(p,r,z0,z1,mat,extra)=>pole(p,r*k,z0,z1,mat,extra);
    // Metal instrument support, reference needle, brass annular gimbal.
    for(const [r,z0,z1,mat] of [[.265,0,.055,'black'],[.254,.055,.072,'brass'],
        [.203,.072,.163,'steel'],[.165,.163,.627,'rib'],[.177,.616,.655,'black'],
        [.211,.655,.699,'brass'],[.224,.699,.735,'green'],[.217,.735,.762,'salt'],
        [.197,.762,.779,'black']]) shaft(O,r,z0,z1,mat);
    for(let j=0;j<12;j++) {
      const h=Y+j*tau/12,p=at(h,.194);
      shaft(p,.007,.758,.789,'brass',quiet);
      if(j%3===0) shaft(at(h,.158),.015,.176,.623,'brass');
    }
    // A chain of counterweights disappears along either side of the range.
    // The slab extends between their bases. No end panel closes the datum.
    for (const side of [-1,1]) {
      const prev=[];
      for (let i=0;i<11;i++) {
        const angle=Y+side*(1.466+.038*Math.cos(i*.81));
        const p=at(angle,.89+i*.53);
        const r=i%4===0?.139:.091;
        shaft(p,r*1.28,0,.192,'black');
        shaft(p,r*1.21,.192,.224,'brass');
        shaft(p,r,.224,4.6,i%3?'rib':'ash');
        for (const z of [.29,.68,1.66,2.04,3.06]) shaft(p,1.08*r,z,z+.038,'salt');
        shaft(p,1.013*r,1.69,1.975,i%4===3?'signal':side>0?'tungsten':'opal',quiet);
        shaft(p,1.16*r,2.15,2.72,'paint');
        shaft(p,1.17*r,2.7,2.725,'brass');
        if (prev.length) {
          const old=prev.at(-1);
          wall(old,p,0,.273,'concrete');
          wall(old,p,.275,.3,'steel');
          wall(old,p,2.41,2.62,'black');
          wall(old,p,2.369,2.403,'brass');
          wall(old,p,2.621,2.66,side>0?'tungsten':'coldRail',quiet);
        }
        prev.push(p);
      }
      for(let i=0;i<4;i++) {
        const p=at(Y+side*1.39,1.18+i*1.05);
        shaft(p,.012,2.49,4.6,'brass',quiet);
        shaft(p,.12,2.43,2.51,'black',quiet);
        shaft(p,.078,2.28,2.438,i===3?'signal':side>0?'tungsten':'opal',quiet);
        shaft(p,.081,2.27,2.31,'brass',quiet);
      }
      lum(at(Y+side*1.32,.94),2.12,1.03,side>0?amber:day,true,{haze:.85});
      lum(at(Y+side*1.43,2.35),1.45,.74,side>0?day:amber);
    }
    // A ventilated arc of hanging rods in the non-intersecting sectors.
    // A clear horizontal slit runs through every bay at the reference height.
    for (const side of [-1,1]) {
      const count=Math.ceil((1.52-Pi)*Math.sinh(3.11*k)/(.196*k));
      let old;
      for(let j=0;j<=Math.min(78,count);j++) {
        const t=j/Math.min(78,count),heading=Y+side*(Pi+.018+(1.513-Pi)*t);
        const p=at(heading,3.11);
        const dense=j%5===0;
        const r=dense?.067:.029;
        const bottom=1.28+.28*Math.sin(9*t)**2;
        shaft(p,r,bottom,4.6,dense?'rib':'steel');
        shaft(p,r*1.24,bottom-.102,bottom,'brass');
        shaft(p,r*1.09,bottom-.247,bottom-.105,
          j%10===5?'signal':side===1?'tungsten':'opal',{...quiet,gain:dense?.5:.17});
        shaft(p,r*1.23,0,.39,dense?'ash':'black');
        shaft(p,r*1.39,.39,.421,'brass');
        if(old) {
          wall(old,p,0,.28,'steel');
          wall(old,p,2.20,2.46,'paint');
          wall(old,p,2.205,2.226,side===1?'tungsten':'opal',{...quiet,gain:.42});
        }
        old=p;
      }
      const p=at(Y+side*(Pi+.31),2.59);
      lum(p,1.74,.97,side===1?amber:day,false,{range:2.7,haze:0});
    }
    // Three strips of metal on the ceiling. Physical marks on the floor have
    // a fixed origin, unlike a screen-space sight.
    for(const h of [.92,1.57,2.22]) {
      const p=at(h,.23);
      shaft(p,.012,2.92,4.60,'steel',quiet);
      shaft(p,.049,2.739,2.941,'salt',quiet);
      shaft(p,.038,2.675,2.743,'tungsten',quiet);
    }
    lum(at(Y,.2),2.42,2.04,'#ffdfb7',true,{scatter:.48,haze:.19,range:4.1,radius:.17});
    lum(at(-Y,.51),1.59,.31,day,false,{haze:0});
    const model=globalThis.FP.renderer.prepare({curvature,lines:[line],floor:false,ceiling:false});
    const reach=4,margin=Math.min(.0001,.5*(Pi-Math.acos(Math.tanh(k*D)/Math.tanh(k*reach))));
    const stops=[.71*Pi,.965*Pi,Pi-margin,Pi,Pi+margin,Pi+.221,0];
    function shot(alpha) {
      const yaw=Y-alpha,dir=[Math.cos(yaw),Math.sin(yaw),0];
      const probe=M.lineProbe(O,yaw,line,curvature);
      const hit=model.castRay({position:O,eyeHeight:Z},dir,{near:.001,far:reach});
      const end=hit?.distance ?? reach;
      const state=hit?'命中长墙':probe.relation==='crossing'?'交点超量程':
        probe.relation==='limiting'?'极限平行':'超平行';
      const q={...scene,walls:scene.walls.slice(),cylinders:scene.cylinders.slice(),
        slabs:scene.slabs.slice(),lights:scene.lights.slice(),guides:[]};
      const pin=(id,p,r,z0,z1,material,extra={})=>q.cylinders.push(
        {id,position:p,radius:r,bottom:z0,top:z1,material,...quiet,...extra});
      const ray=(id,h,z,s,mat,width)=>{
        const p=at(h,.105),b=at(h,s);
        const x=(at,sign)=>step(at,h+sign*Y,width);
        q.walls.push({id,a:p,b,bottom:z-width,top:z+width,material:mat,...quiet});
        q.slabs.push({id:id+'-top',vertices:[x(p,-1),x(p,1),x(b,1),x(b,-1)],z:z+width,material:mat,...quiet});
        q.guides.push({a:O,b,dots:true,color:mat==='trace'?'#ffbd47':'#5cbfcc',width:mat==='trace'?2.4:1.2});
      };
      pin('circle',O,.183,.773,.793,'compass',{yaw:Y,value:alpha});
      pin('axis',O,.027,.792,.945,'brass');
      pin('socket',O,.076,.895,.978,'paint');
      pin('crown',O,.067,.978,.992,'brass');
      pin('jewel',O,.036,.991,1.001,'lens');
      for(const sign of [-1,1]) {
        // Reference rays lie in a different height slice to keep them distinct.
        const heading=Y+Pi*sign;
        ray('limit'+sign,heading,.855,reach,'coldRail',.003);
        pin('reference'+sign,at(heading,.15),.012,.794,.854,'coldRail');
      }
      ray('measure',yaw,Z,end,'trace',.0055);
      for (const j of [0,1,2,3,4]) pin('sight'+j,at(yaw,.056+.013*j),.027,.913,.963,j===4?'lens':'brass');
      for (let j=1;j<end/.5;j++) pin('tick'+j,at(yaw,.5*j),.008,Z-.017,Z+.017,'lens');
      if (hit) {
        const p=at(yaw,end-.008);
        pin('contact',p,.021,Z-.04,Z+.04,'lens');
        q.lights.push({id:'return',position:at(yaw,end-.076),z:Z,intensity:.098,
          color:'#ff972f',radius:.055,range:.65,shadow:false,haze:.56});
      }
      return {scene:q,probe,hit,alpha,yaw,state,end};
    }
    const instrument={Pi,stops,shot,reach,margin};
    return {camera,scene:shot(stops[0]).scene,instrument,name:'平行角测站',subtitle:'LIMITING PARALLELS',
      options:{ambient:.38,exposure:1.08,focus:1.61,aperture:.0016,bloom:.28,
        fogDensity:.108,fogColor:'#25393e',far:8.7}};
  }
  return {atrium,laboratory:buildLaboratory,library,optics,well,pentagon,parallel};
})();
