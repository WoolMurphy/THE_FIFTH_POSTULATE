// View and input for the standalone afterword. C owns all instrument readings.
(function present(){
  'use strict';
  const root=document.querySelector('#desk');
  const api=FP.game.Supplement,desk=api.create(),$=id=>document.getElementById(id);
  root.innerHTML=`
  <header>
    <div><small>第五条公设　 /　 回水岭地线实验站</small><h1>收卷样片</h1></div>
    <nav aria-label="切换样片">
      <button id="L17" data-act="L17">17　两边吊运</button>
      <button id="L18" data-act="L18">18　铆模</button>
    </nav>
  </header>
  <section>
    <article>
      <div class="plate">
        <canvas id="graph" role="img" aria-describedby="readings"></canvas>
        <div class="under"><span id="scale"></span><span id="caption"></span></div>
      </div>
      <div class="readings" id="readings"></div>
      <p id="principle" hidden></p>
    </article>
    <aside>
      <div class="cap"><h2 id="name"></h2><span id="stamp"></span></div>
      <p id="goal"></p><p id="observe"></p>
      <div id="knobs"></div>
      <button id="test" data-act="check"></button>
      <div class="right">
        <button data-act="undo">撤销</button><button data-act="reset">复位</button>
        <button data-act="hint">提示</button><button data-act="restore">取回合格件</button>
      </div>
      <p id="answer" role="status"></p>
    </aside>
  </section>
  <footer>
    <div><div id="status"></div><div class="tip">1 / 2 换样片　H 提示　Z 撤销　·　与主调查分开保存</div></div>
    <div class="right"><button data-act="export">导出样片</button><button data-act="import">导入样片</button>
      <input type="file" id="load" hidden accept="application/json,.json"></div>
  </footer>`;
  const chart=$('graph'),g=chart.getContext('2d'),W=760,H=412,tau=Math.PI*2;
  const colors=['#80ead0','#f6ca83'],ink='#dde7d2',dim='#8db6a9',rust='#f09371',grid='#28524c';
  const ctl=key=>root.querySelector('[data-act="'+key+'"]');
  let installed=null,warning='',initial='';
  function line(points,color,width=1,dashes=[]){
    g.beginPath();
    for(const [i,p] of points.entries()){
      if(i)g.lineTo(...p);else g.moveTo(...p);
    }
    g.strokeStyle=color;g.lineWidth=width;g.setLineDash(dashes);g.stroke();g.setLineDash([]);
  }
  function circle(x,y,r,stroke,fill,width=1.5){
    g.beginPath();g.arc(x,y,r,0,tau);
    if(fill){g.fillStyle=fill;g.fill();}
    if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke();}
  }
  function label(txt,x,y,color=ink,size=15,align='center'){
    g.textAlign=align;g.textBaseline='middle';g.font=size+'px Consolas, "Microsoft YaHei", sans-serif';
    g.fillStyle=color;g.fillText(txt,x,y);
  }
  function backdrop(){
    const ratio=Math.max(1,Math.min(2,devicePixelRatio||1));
    chart.width=Math.round(W*ratio);chart.height=Math.round(H*ratio);g.setTransform(chart.width/W,0,0,chart.height/H,0,0);
    const bg=g.createRadialGradient(330,190,20,330,190,510);
    bg.addColorStop(0,'#113635');bg.addColorStop(1,'#061414');g.fillStyle=bg;g.fillRect(0,0,W,H);
    for(let x=0;x<=W;x+=19)line([[x+.5,0],[x+.5,H]],x%95?'#193833':'#21433d',.7);
    for(let y=0;y<=H;y+=19)line([[0,y+.5],[W,y+.5]],y%95?'#193833':'#21433d',.7);
    for(const x of [14,W-14])for(const y of [14,H-14]){
      circle(x,y,5,'#5a7368','#263b34');line([[x-3,y+3],[x+3,y-3]],'#a3b0a2');
    }
  }
  function sling(p){
    label('卷筒展开图　/　轴距 s',35,29,ink,17,'left');
    label('纸缝间距 2　·　图上不量长度',724,29,dim,14,'right');
    const X=s=>380+102*s,Y=t=>208-108*t;
    g.save();g.beginPath();g.rect(26,55,708,233);g.clip();
    for(let i=-5;i<=5;i++){
      const cut=p.cut+2*i;
      const x=X(cut);
      if(!(i%2)){g.fillStyle='#c2b1740b';g.fillRect(x,55,204,233);}
      line([[x,55],[x,290]],'#6e9a88',1.5,[5,5]);
      label('缝',x,65,dim,12);
    }
    line([[26,Y(0)],[734,Y(0)]],'#7fa694',1,[12,3,2,3]);
    for(let j=-13;j<=13;j++){
      const x=X(j*.25);
      line([[x,207],[x,j%4?212:217]],dim,1);
      if(j%4===0)label(String(j/4),x,228,dim,12);
    }
    const py=Y(p.u);
    line([[26,py],[734,py]],'#965e47',1,[2,4]);
    for(let i=-3;i<=3;i++){
      const x=X(p.delta+2*i);
      circle(x,py,8,dim,'#132926',1.2);
      line([[x-4,py-3],[x,py+3],[x+4,py-3]],dim,1);
    }
    for(const [i,path] of p.paths.entries()){
      const points=path.map(q=>[X(q.s),Y(q.t)]);
      const [x,y]=points[points.length-1],col=colors[i];
      line(points,col,i?2.7:3.2,i?[7,4]:[]);
      circle(x,y,10+i*2,col,null,2);
      label(i?'乙':'甲',x+(i?18:-18),y-14,col,17);
    }
    circle(X(0),Y(-.5),9,ink,'#081a19',2);circle(X(0),Y(-.5),3,null,ink);
    label('索座',418,Y(-.5),ink,14);
    g.restore();
    line([[26,295],[734,295]],grid,2);
    // Both rulers share a linear physical scale, independent of the paper chart.
    // At the mechanical stop cosh d <= cosh(.5) cosh(1.2) cosh(3.2)
    // + sinh(.5) sinh(1.2) < cosh(4). The copper mark never moves.
    const finish=4;
    const meter=t=>109+481*t/finish;
    const target=meter(p.target);
    for(let i=0;i<=4;i++)label(String(i),meter(i),315,dim,12);
    g.fillStyle='#f3c77e26';g.fillRect(meter(p.target-.015),317,meter(.03)-109,72);
    line([[target,314],[target,387]],'#ffcc86',1.8);
    label('铜线',target,305,colors[1],12);
    for(const [i,l] of p.lengths.entries()){
      const y=337+39*i,col=colors[i];
      label(i?'乙索':'甲索',62,y,col,17);
      line([[109,y],[590,y]],'#4b6861',2);
      for(let k=0;k<=finish*10;k++)line([[meter(k/10),y],[meter(k/10),y-(k%5?4:9)]],dim,1);
      line([[109,y],[meter(l),y]],col,4);
      line([[meter(l),y-12],[meter(l),y+10]],col,3);
      label(l.toFixed(4),669,y,col,21);
    }
  }
  function rivet(p){
    const O=[213,207],R=174,xy=q=>[O[0]+R*q.x,O[1]-R*q.y];
    for(let i=1;i<=5;i++)circle(...O,R*i/5,grid,null,1);
    for(let i=0;i<72;i++){
      const a=tau*i/72;
      line([R,R+(i%6?4:10)].map(r=>[O[0]+r*Math.cos(a),O[1]+r*Math.sin(a)]),dim,1);
    }
    circle(...O,R,'#87b3a2',null,1.6);
    line([[O[0],32],[O[0],382]],grid,1,[3,5]);
    line([[39,207],[387,207]],grid,1,[3,5]);
    function draw(t,ghost){
      const L=xy(t.left),B=xy(t.right);
      for(const [i,ray] of t.rays.entries()){
        line(ray.map(xy),ghost?'#b3c6a094':colors[i],ghost?1.5:2.4,ghost?[4,5]:[]);
        if(!ghost)circle(...xy(t.ideal[i]),4.7,colors[i],'#0c2021');
      }
      line([L,B],ghost?dim:ink,ghost?1:4,ghost?[4,4]:[]);
      if(t.apex)circle(...xy(t.apex),ghost?4:6.5,ghost?dim:ink,ghost?null:'#15211e',2);
      if(ghost)return;
      for(const [j,r] of [L,B].entries()){
        circle(...r,5.8,colors[j],'#172825',2);
        label(j?'60°':'45°',r[0]+(j?14:-14),r[1]+t.sign*23,colors[j],16);
      }
      if(t.apex)circle(...xy(t.apex),2,null,colors[1]);
    }
    if(p.mark)draw(p.mark,true);
    draw(p);
    line([[418,30],[418,380]],'#48655b');
    label('庞加莱盘　 /　角模',450,47,ink,18,'left');
    label(p.mode==='finite'?'有限交点':p.mode==='limit'?'只在盘缘共端':'两线分离',450,82,colors[0],16,'left');
    const cx=578,cy=246,r=108;
    for(let i=0;i<=45;i++){
      const a=(180+i*4)*Math.PI/180;
      line([r-(i%5?5:13),r].map(d=>[cx+Math.cos(a)*d,cy+Math.sin(a)*d]),dim,1.3);
    }
    function arm(angle,color,w,len){
      const a=Math.PI+angle;
      line([[cx,cy],[cx+Math.cos(a)*len,cy+Math.sin(a)*len]],color,w);
    }
    arm(p.target,colors[1],4,121);
    if(p.mark?.angle!=null)arm(p.mark.angle,'#a7b9aa8a',2,87);
    if(p.angle!=null)arm(p.angle,colors[0],3,107);
    circle(cx,cy,7,colors[1],'#192a21');
    label('0°',cx-r,cy+17,dim,13);label('180°',cx+r,cy+17,dim,13);
    label(p.angle==null?'无顶角':(p.angle*180/Math.PI).toFixed(2)+'°',cx,296,colors[0],27);
    label('角模　30°',cx,332,colors[1],16);
    label(p.mark?'灰虚线为旧影':'可留影比较两次装配',cx,365,dim,14);
  }
  function controls(v){
    const knobs=$('knobs');knobs.replaceChildren();
    const names=new Map(v.verbs.map(e=>[e.verb,e.label]));
    const row=(title,verbs,short=false)=>{
      const wrap=document.createElement('div');wrap.className='rail';
      if(title){const tag=document.createElement('span');tag.textContent=title;wrap.append(tag);}
      for(const verb of verbs){
        const b=document.createElement('button');b.dataset.act=verb;
        const full=names.get(verb);if(!full)throw Error('Unknown setting');
        b.setAttribute('aria-label',full);b.textContent=short?full.split(' ').at(-1):full;
        wrap.append(b);
      }
      knobs.append(wrap);
    };
    if(v.id==='L17'){
      row('卷钩',['roll-5','roll-1','roll+1','roll+5'],true);
      row('推钩',['push-5','push-1','push+1','push+5'],true);
      row('', ['left-a','right-a']);row('', ['left-b','right-b']);row('', ['cut']);
    }else{
      row('底轨',['rail-10','rail-1','rail+1','rail+10'],true);
      row('',['limit','flip']);row('',['mark']);
    }
    $('test').textContent=names.get('check');
  }
  function persist(){
    try{
      const data=desk.save();
      localStorage.setItem(api.key,data);
      if(localStorage.getItem(api.key)!==data)throw Error('readback');
      warning='';
    }catch{warning='仅本页记录，请导出';}
  }
  function render(reply){
    const v=desk.read(),p=v.plot,lift=v.id==='L17';
    if(installed!==v.id){installed=v.id;controls(v);}
    api.ids.forEach((id,i)=>{
      $(id).setAttribute('aria-pressed',String(id===v.id));
      $(id).dataset.passed=String(v.earned[i]);
    });
    $('name').textContent=v.title;
    $('goal').textContent=v.goal;$('observe').textContent=v.observe;
    $('readings').textContent=v.lines.join('\n');
    chart.setAttribute('aria-label',v.title+'　'+v.lines.join('。'));
    $('caption').textContent=lift?'实线甲索　虚线乙索':'铜针为角模　青针为顶角';
    $('scale').textContent=lift?'L17   /   FERMI':'L18   /   POINCARÉ';
    $('stamp').textContent=v.done?'验收合格':v.certified?'已存样片':'待验收';
    $('stamp').dataset.state=v.done?'ok':'';
    ctl('undo').disabled=!v.undoCount;ctl('restore').disabled=!v.certified;
    ctl('hint').textContent='提示 '+v.hintCount+'/3';
    const answer=$('answer');
    answer.textContent=reply?.text||(lift?'先试提一次，听听秤梁的反应。':'先留一道旧影，再把底轨拉长。');
    answer.dataset.ok=reply?(reply.ok?'yes':'no'):'';
    $('principle').hidden=!v.certified;
    $('principle').textContent=lift?
      '验收批注　同一只钩在展开图上相隔一个周期。吊点居中时，向左和向右的两条短索可以一样长。移纸缝只改图纸的编号。':
      '验收批注　固定两个底角，拉长底边会减小顶角。顶角趋近于零时，两条准线趋向同一个理想端点。盘缘不能安装铆钉。';
    $('status').textContent='合格件　'+v.earned.filter(Boolean).length+' / 2　　'+(warning||'此页独立记录');
    backdrop();if(lift)sling(p);else rivet(p);
  }
  function act(action){
    if(action==='export'){
      const url=URL.createObjectURL(new Blob([desk.save()],{type:'application/json'}));
      const a=document.createElement('a');a.download='FP-samples-'+Date.now()+'.json';a.href=url;
      a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);return;
    }
    if(action==='import'){$('load').value='';$('load').click();return;}
    let response;
    if(api.ids.includes(action))desk.select(action);else response=desk.use(action);
    persist();render(response);
  }
  root.addEventListener('click',e=>{const b=e.target.closest('button[data-act]');if(b&&!b.disabled)act(b.dataset.act);});
  document.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing||e.repeat)return;
    const action={Digit1:'L17',Digit2:'L18',KeyH:'hint',KeyZ:'undo'}[e.code];
    if(action){e.preventDefault();act(action);}
  });
  $('load').addEventListener('change',async e=>{
    const f=e.target.files[0];if(!f)return;
    try{
      if(f.size>24000)throw Error();
      const text=await f.text(),trial=api.create();trial.load(text);
      if(!confirm('导入会替换这两台仪器的进度和样片。主调查不受影响。继续吗？'))return;
      desk.load(text);persist();render({ok:true,text:'两台仪器都已复核。'});
    }catch{render({ok:false,text:'没有导入。请选择本页导出的完整样片文件。'});}
  });
  try{const raw=localStorage.getItem(api.key);if(raw)desk.load(raw);}
  catch{warning='没有可用记录，请及时导出';initial='暂时无法读取这两台仪器的记录。';}
  render(initial?{ok:false,text:initial}:null);
})();
