'use strict';
// A numerical contract test, not a rendering pipeline. No pixels or
// browser information are collected. The only GPU output is vertex data.
(function () {
  const vertex=`#version 300 es
precision highp float;
layout(location=0) in vec4 directionDistance;
layout(location=1) in vec3 hyperboloid;
uniform mat3 transfer;
uniform float k;
uniform float eyeZ;
out vec3 resultRay;
out vec3 resultMatrix;
vec3 pointOnProductRay(vec3 v, float s, float k, float eyeZ) {
    float h = length(v.xy);
    float x = 0.5 * k * s * h;
    float factor = abs(x) < 1.0e-3
        ? 0.5 * k * s * (1.0 - x*x/3.0)
        : tanh(x) / h;
    return vec3(v.xy * factor, eyeZ + s * v.z);
}
void main() {
    resultRay = pointOnProductRay(directionDistance.xyz, directionDistance.w, k, eyeZ);
    resultMatrix = transfer * hyperboloid;
    gl_Position = vec4(0.,0.,0.,1.);
    gl_PointSize = 1.;
}`;
  const fragment=`#version 300 es
precision highp float;
out vec4 color;
void main() { color = vec4(0.); }`;

  const limits=[2e-5,3e-5,2e-3,3e-5], eye={x:0,y:0,z:1.62};
  function columnMajor(m) {
    return new Float32Array([m[0],m[3],m[6], m[1],m[4],m[7], m[2],m[5],m[8]])
  }
  function samples(g,far=false) {
    const rays=[];
    const add=(x,y,z,s)=>{
      const r=Math.hypot(x,y,z);
      const v={x:x/r,y:y/r,z:z/r}, t=s/g.k;
      rays.push({v,t,position:g.product.rayAt(eye,v,t)});
    };
    if (far) {
      for (const s of [4,8,12,14,16,18,20,22,26]) add(1,0,0,s);
    } else {
      const up=1e-7;
      for (const d of [[1,0,0],[0,-1,0],[0,0,1],[0,0,-1],[up,-up,1],
        [-.3,.7,-.8],[-1,.001,.2],[.3,-.4,Math.sqrt(.75)],[1,1,1]]) {
        for(const s of [0,1e-7,.001999,.002001,.16,1.2,3,5]) add(...d,s);
      }
    }
    return rays;
  }
  function prepare(g,orientation,far=false) {
    const rays=samples(g,far), data=new Float32Array(7*rays.length);
    const f=g.isometry({x:.18,y:-.23},.713,orientation);
    rays.forEach(({v,t,position:p},i)=>{
      const q=g.toHyperboloid(p);
      data.set([v.x,v.y,v.z,t,q.x,q.y,q.t],i*7);
    });
    return {rays,data,f,matrix:columnMajor(g.toLorentzMatrix(f))};
  }
  function compare(g,batch,values) {
    const worst=[0,0,0,0];
    for(let i=0;i<batch.rays.length;i++){
      const p=batch.rays[i].position, j=6*i;
      const q={x:values[j],y:values[j+1]}, Z=values[j+2];
      const expected=g.apply(batch.f,p);
      const denominator=values[j+5]+1;
      const errors=[Math.hypot(p.x-q.x,p.y-q.y),Math.abs(p.z-Z),
        g.k*g.distance(p,q),
        Math.hypot(expected.x-values[j+3]/denominator,expected.y-values[j+4]/denominator)];
      if (!errors.every(Number.isFinite)) throw new Error('局部坐标输出不是有限数');
      for(let k=0;k<4;k++)worst[k]=Math.max(worst[k],errors[k]);
    }
    return worst;
  }
  if(typeof module!=='undefined' && module.exports) {
    module.exports={vertex,fragment,limits,eye,prepare,compare};
    return;
  }
  function compile(gl) {
    const toDelete=[];
    function own(item,remove) {
      if(!item)throw new Error('WebGL2 对象创建失败');
      toDelete.push(()=>remove.call(gl,item)); return item;
    }
    function shader(type,source) {
      const sh=own(gl.createShader(type),gl.deleteShader);
      gl.shaderSource(sh,source); gl.compileShader(sh);
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(sh));
      return sh;
    }
    function dispose(){
      gl.disable(gl.RASTERIZER_DISCARD);
      gl.useProgram(null); gl.bindVertexArray(null);
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,null);
      gl.bindBuffer(gl.ARRAY_BUFFER,null);
      gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,null);
      while(toDelete.length)toDelete.pop()();
    }
    try {
      const program=own(gl.createProgram(),gl.deleteProgram);
      gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex));
      gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment));
      gl.transformFeedbackVaryings(program,['resultRay','resultMatrix'],gl.INTERLEAVED_ATTRIBS);
      gl.linkProgram(program);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
      const input=own(gl.createBuffer(),gl.deleteBuffer);
      const output=own(gl.createBuffer(),gl.deleteBuffer);
      gl.useProgram(program);
      gl.bindVertexArray(own(gl.createVertexArray(),gl.deleteVertexArray));
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,own(gl.createTransformFeedback(),gl.deleteTransformFeedback));
      gl.bindBuffer(gl.ARRAY_BUFFER,input);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,4,gl.FLOAT,false,28,0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,3,gl.FLOAT,false,28,16);
      const k=gl.getUniformLocation(program,'k'),z=gl.getUniformLocation(program,'eyeZ');
      const matrix=gl.getUniformLocation(program,'transfer');
      gl.uniform1f(z,eye.z);
      gl.enable(gl.RASTERIZER_DISCARD);
      function read(g,{rays,data,matrix:values}){
        const result=new Float32Array(6*rays.length);
        gl.uniform1f(k,g.k);
        gl.uniformMatrix3fv(matrix,false,values);
        gl.bufferData(gl.ARRAY_BUFFER,data,gl.STREAM_DRAW);
        gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,output);
        gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,result.byteLength,gl.STREAM_READ);
        gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,output);
        gl.beginTransformFeedback(gl.POINTS);
        gl.drawArrays(gl.POINTS,0,rays.length);
        gl.endTransformFeedback();
        gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,result);
        const error=gl.getError();
        if (error!==gl.NO_ERROR || gl.isContextLost()) throw new Error('WebGL2 回读失败，错误码 '+error);
        return result;
      }
      return {read,dispose};
    } catch(err) {dispose(); throw err;}
  }

const byId=id=>document.getElementById(id);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1;
  const exp=n=>n===0 ? '0' : n.toExponential(3).replace('-','−');
  function row(id,values,warnings=[]) {
    const tr=byId(id).insertRow();
    for(let i=0;i<values.length;i++){
      const cell=tr.insertCell();
      cell.textContent=values[i];
      if(warnings[i])cell.className='warn';
    }
  }
  function status(state,description){
    byId('status').textContent=description;
    byId('status').dataset.state=state;
  }
  function run() {
    byId('report').hidden=byId('horizon').hidden=true;
    byId('short-body').replaceChildren(); byId('far-body').replaceChildren();
    let driver;
    try {
      const gl=canvas.getContext('webgl2',{alpha:false,depth:false,antialias:false,stencil:false});
      if(!gl){
        status('missing','此浏览器没有提供 WebGL2。没有执行着色器校准，CPU 端实验仍可使用。');
        return;
      }
      driver=compile(gl);
      const master=globalThis.FP.geometry;
      let passed=true,total=0;
      for(const curvature of [-.0625,-1,-6.25]){
        const g=master.create({curvature});
        for(const parity of [1,-1]){
          const batch=prepare(g,parity);
          const errors=compare(g,batch,driver.read(g,batch));
          const flags=errors.map((e,i)=>e>limits[i]);
          if (flags.some(Boolean)) passed=false;
          row('short-body',[curvature,parity===1?'保向':'镜像',...errors.map(exp)],[false,false,...flags]);
          total+=batch.rays.length;
        }
      }
      const far=prepare(master,1,true), output=driver.read(master,far);
      let lost=null;
      far.rays.forEach(({t,position},i)=>{
        const x=output[6*i];
        const inside=Number.isFinite(x) && Math.abs(x)<1;
        if(!Number.isFinite(x))throw new Error('边界实验出现非有限数');
        const actual=inside?master.distance(master.origin,{x,y:0}):null;
        if(!inside && lost===null)lost=t;
        row('far-body',[t,exp(1-position.x),exp(1-x),inside?actual.toFixed(6):'已到盘边',
          inside?exp(Math.abs(t-actual)):'无法反算'],[false,false,!inside,!inside,!inside]);
      });
      const note=lost===null?'远点均落在开盘内。':'远距样本从 s = '+lost+' 起首次到达盘边。';
      status(passed?'pass':'fail', (passed?'通过':'超出误差上限')+'　·　'+total+' 组局部射线与矩阵回读。'+note);
      byId('report').hidden=byId('horizon').hidden=false;
    } catch(err) {
      status('fail','计算中断　·　'+err.message);
    } finally {
      if(driver)driver.dispose();
    }
  }
  byId('run').addEventListener('click',run);
  run();
})();
