// A recording of one tap. The dial freezes its forward direction at emission.
// Radius is elapsed path length, not distance on the Poincaré map.
(function installProbe(global) {
  'use strict';
  const game=(global.FP??={}).game??={};
  const TAU=2*Math.PI;
  function create(host,canvas,output) {
    const cx=canvas.getContext('2d');
    let record=null,at=-Infinity,painted=-1,contrast=false;
    function hide(){host.hidden=true;record=null;}
    function show(data,now,settings) {
      if(!data)return hide();
      record=data;at=now;painted=-1;host.hidden=false;
      const paths=data.returns,loop=paths.find(r=>r.kind==='loop');
      contrast=!!settings.highContrast;
      output.textContent=paths.length?'最短总程　'+paths[0].length.toFixed(3)+
        (loop?'\n无反射　'+loop.length.toFixed(3):'\nTab · L　查看记录'):'量程内没有回波';
      step(now,record,settings);
    }
    function step(now,current,settings) {
      if(!record)return;
      if(record!==current||now-at>7600)return hide();
      const limit=record.range;
      const t=settings.reducedMotion?limit:Math.min(limit,Math.max(0,now-at)*game.Acoustics.pace*.001);
      if(t===painted)return;
      painted=t;
      if(!cx)return;
      const R=157,scale=R/limit;
      const amber=contrast?'#ffdc64':'#eac286',cyan=contrast?'#99ffff':'#8ef6dd';
      const dim=contrast?'#a6b6ac':'#718376';
      const disk=(x,y,r,col,fill=false,width=1)=>{
        cx.beginPath();cx.arc(x,y,r,0,TAU);
        if(fill){cx.fillStyle=col;cx.fill();}
        else{cx.lineWidth=width;cx.strokeStyle=col;cx.stroke();}
      };
      const line=(x,y,u,v,col,w=1)=>{
        cx.strokeStyle=col;cx.lineWidth=w;cx.beginPath();cx.moveTo(x,y);cx.lineTo(u,v);cx.stroke();
      };
      cx.setTransform(1,0,0,1,200,200);
      cx.clearRect(-200,-200,400,400);
      disk(0,0,191,contrast?'#071210':'#091813eb',true);
      disk(0,0,189,amber,false,2);disk(0,0,179,dim);
      for(let i=0;i<72;i++){
        const a=TAU*i/72,x=Math.cos(a),y=Math.sin(a);
        const start=i%6?165:154;
        line(x*start,y*start,x*176,y*176,i%6?dim:amber,i%6?1:2);
      }
      for(const r of [R/3,R*2/3,R])disk(0,0,r,dim,false,1.2);
      line(-R,0,R,0,dim);line(0,-R,0,R,dim);
      cx.font='600 22px "Microsoft YaHei", sans-serif';
      cx.textAlign='center';cx.fillStyle=amber;
      cx.fillText('前',0,-123);
      cx.font='20px Consolas, monospace';
      cx.fillText(limit.toFixed(1),-29,147);
      if(t<limit)disk(0,0,t*scale,cyan,false,2);
      for(const item of record.returns){
        if(item.length>t)continue;
        const dir=record.yaw-item.angle,r=item.length*scale;
        const x=r*Math.sin(dir),y=-r*Math.cos(dir);
        line(0,0,x,y,item.kind==='loop'?cyan+'a5':amber+'85',2);
        if(item.kind==='loop'){
          disk(x,y,11,cyan,false,3);disk(x,y,3,cyan,true);
        }else disk(x,y,5,amber,true);
      }
      disk(0,0,5,'#fff7d9',true);
    }
    return Object.freeze({step,show,hide,get triggeredAt(){return at;}});
  }
  game.Probe=Object.freeze({create});
})(globalThis);
