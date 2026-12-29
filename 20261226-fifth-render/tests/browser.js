'use strict';
(async () => {
  const result=document.getElementById('result'), canvas=document.getElementById('view');
  const params=new URLSearchParams(location.search);
  const R=globalThis.FP.renderer;
  const scene=R.createTestScene();
  const app=R.create(canvas,{scene,quality:'medium',preserveDrawingBuffer:!params.has('profile')});
  const defaults={...app.options};
  const g=canvas.getContext('webgl2');
  const info=g.getExtension('WEBGL_debug_renderer_info');
  const out={renderer:info?g.getParameter(info.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER)};
  function check(test,message) { if (!test) throw new Error(message); }
  function glOk(label) {
    const ec=g.getError();check(ec===0,label+' error 0x'+ec.toString(16));
  }
  glOk('Init');
  out.stats=app.render(scene.camera,{time:.25});
  glOk('Draw');
  const v=app.readVisibility(),i=Math.floor(v.ids.length/2);
  glOk('Read');
  out.center={id:v.keys[v.ids[i]],depth:v.depth[i],cpu:app.pick()?.distance};
  check(out.center.id==='gate','Expected gate, got '+out.center.id);
  check(Math.abs(out.center.cpu-out.center.depth)<.00005,'Center GPU and CPU depth disagree '+JSON.stringify(out.center));
  if (params.has('suite')) out.suite=validateGPU(R,app,g,check,glOk);
  if (params.has('suite') || params.has('polar')) {
    out.polar=polarProbe(R,app,g);
    check(out.polar.every(x=>x.center===0 && x.off===0 && x.layers[0][3]===2),'Axial shadow mismatch '+JSON.stringify(out.polar));
    glOk('Polar shadow seam');
  }
  if (params.has('suite') || params.has('air')) out.air=validateAir(R,app,g,check,glOk);
  if (params.has('suite') || params.has('light')) out.light=validateLight(R,app,g,check,glOk);
  if (params.has('suite') || params.has('post')) out.post=validatePost(R,app,g,check,glOk);
  if (params.has('suite') || params.has('doors')) out.doors=validateDoorCache(R,app,g,check,glOk);
  if (params.has('suite') || params.has('lines')) out.lines=validateLines(R,app,g,check,glOk);
  if (params.has('lifecycle')) out.lifecycle=await validateLifecycle(R,app.setOptions(defaults),g,check,glOk);
  if (params.has('profile')) out.profile=await profileCases(R,app.setOptions(defaults),g,check,glOk,params);
  if (params.has('scene')) {
    app.setOptions(defaults);
    const shot=FPScenes[params.get('scene')](Number(params.get('K') || -1),Number(params.get('layers') || 4));
    const c={...shot.camera};
    const options={quality:params.get('quality') || 'high',mode:'lit',shadows:true,...shot.options};
    for (const key of ['yaw','pitch','eyeHeight','fov']) if (params.has(key)) c[key]=Number(params.get(key));
    for (const key of ['ambient','exposure','bloom','fogDensity','volumeSamples','anisotropy','aperture','focus','far','shadowLights','shadowSize','modelMix','reflection','reflectionScale','contact','resolutionScale','maxPixels'])
      if (params.has(key)) options[key]=Number(params.get(key));
    if (params.has('mode')) options.mode=params.get('mode');
    if (params.has('torch')) options.flashlight=true;
    if (params.has('step')) Object.assign(c,R.math.moveCamera(c,Number(params.get('step')),0,shot.scene.curvature));
    app.setScene(shot.scene).setOptions(options).resize(Number(params.get('w')||960),Number(params.get('h')||540));
    if (shot.transport && params.has('leg')) out.reading=shot.transport.apply(app,Number(params.get('leg')));
    if (params.has('door')) app.setDoor('gate',Number(params.get('door')));
    out.shot=app.render(c,{time:.314});
    out.target=app.pick()?.id;
    glOk('Scene');
  }
  if (params.has('image')) {
    const data=document.createElement('output');data.id='capture';data.hidden=true;
    data.textContent=canvas.toDataURL();document.body.append(data);
  }
  app.dispose();
  app.dispose();
  let disposed=false;
  try { app.render(); } catch (err) { disposed=/disposed/.test(err.message); }
  check(disposed,'Renderer should reject drawing after disposal');
  glOk('Dispose');
  result.textContent='PASS '+JSON.stringify(out,null,2);
  submitTestResult(result.textContent,document.getElementById('capture')?.textContent);
})().catch(err=>{
  const text='ERROR '+err.message+'\n'+(err.stack ?? '');
  document.getElementById('result').textContent=text;
  submitTestResult(text);
});
