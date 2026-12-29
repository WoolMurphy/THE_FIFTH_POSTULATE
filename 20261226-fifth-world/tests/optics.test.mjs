import test from 'node:test';
import assert from 'node:assert/strict';
import world from '../index.mjs';
import '../demo/optics.js';
const {survey:m,rooms,config:c,demo:{optics:o}}=world;
const near=(a,b,e=2e-8)=>assert.ok(Math.abs(a-b)<e,a+' != '+b);

test('正对墙面的牌宽与高度服从不同尺度，有真正的双曲横向压缩',()=>{
  const {atanh,cosh,sinh,tanh,acosh}=Math;
  const cam=o.camera(m.zero,0,1280,720,Math.PI*5/9);
  for(const d of [.35,.65,1,2]) for(const offset of [-.19,.015,.32]) {
    const p=m.fermi(d,offset),y=.17;
    const q=cam.project(p,y+c.eye),D=acosh(cosh(d)*cosh(offset));
    near(q.distance,D);
    near(q.x-cam.cx,-cam.f*tanh(offset)/sinh(d));
    near(q.y-cam.cy,-cam.f*y*sinh(D)/(D*sinh(d)*cosh(offset)));
    const v=cam.project(m.fermi(d,0),y+c.eye);
    near(v.y-cam.cy,-cam.f*y/d);
  }
});

test('逐间核对相机射线、墙脚高程和贴图沿程。所有非周期场景的中央一周没有漏墙',()=>{
  let count=0;
  for(const room of Object.values(rooms)) {
    const images=o.wallImages(room);
    for(let j=0;j<5;j++) {
      const cam=o.camera(room.spawn.p,j*m.tau/5,113,91,1.55);
      const hits=o.cast(cam,images);
      for(let x=0;x<cam.width;x++) {
        if(hits.index[x]<0) {
          assert.ok(room.quotient,room.id+' missing ray '+x);
          continue;
        }
        const image=hits.images[hits.index[x]],a=image.a,b=image.b;
        const hit=m.along(a,b,hits.texel[x]);
        const pic=cam.project(hit,0);
        near(pic.x,x+.5,3e-4);
        near(pic.distance,hits.depth[x],3e-6);
        near(pic.y-cam.cy,c.eye*hits.scale[x],3e-4);
        assert.ok(m.segmentDistance(a,b,hit)<1e-6);
        count++;
      }
    }
  }
  assert.ok(count>8500);
});

test('穿过等距缝的切向变换保持画面深度，轴心射线可穿过所有重复像',()=>{
  const r=rooms.r7,images=o.wallImages(r);
  const left=o.camera(m.fermi(-1,.16),.25,129,111);
  const transformed=m.shiftPose(left.p,left.yaw,2);
  const right=o.camera(transformed.p,transformed.yaw,129,111);
  const one=o.cast(left,images),two=o.cast(right,images);
  for(let x=0;x<129;x++) near(one.depth[x],two.depth[x],2e-7);
  const axial=o.cast(o.camera(m.zero,0,161,100),images);
  assert.equal(axial.index[80],-1);
  assert.equal(axial.depth[80],o.FAR);
});
test('五边形实机入场方向只见两个墙角，转动一周水平平视线保持等高',()=>{
  const r=rooms.r1;
  for(const fov of [1.22,1.46,1.7,1.91]) {
    const cam=o.camera(r.spawn.p,r.spawn.yaw,1015,720,fov);
    const projected=c.vertices.map(p=>cam.project(p,c.eye)).filter(p=>p&&p.x>=0&&p.x<=cam.width);
    assert.equal(projected.length,2);
    projected.forEach(p=>near(p.y,cam.cy));
  }
});
test('从墙的两侧看同一块编号板，字面坐标都向右增加，墙程仍从 a 量起',()=>{
  const a=m.fermi(-.3,0),b=m.fermi(.3,0);
  const images=[{a,b,length:m.distance(a,b)}];
  const sides=[];
  for(const side of [-1,1]) {
    const origin=m.fermi(0,.52*side);
    const probe=o.camera(origin,m.bearing(origin,m.zero),121,80);
    const {texel,reverse}=o.cast(probe,images);
    const u=x=>reverse[0]?1-texel[x]:texel[x];
    near(u(60),.5);
    assert.ok(u(48)<u(60)&&u(60)<u(72));
    sides.push(reverse[0]);
  }
  assert.equal(sides[0]+sides[1],1);
});
test('前孔、后挡板光斑和推算靶点保持共线，虚线仅在遮光时出现',()=>{
  for(let front=-4;front<=4;front++) for(let rear=-4;rear<=4;rear++) {
    const r=world.instruments.bench({front,rear,knot:0});
    near(m.distance(r.pins[0],r.hit),m.distance(r.pins[0],r.rearHit)+m.distance(r.rearHit,r.hit));
    near(m.distance(r.rearHit,r.pins[2]),Math.abs(r.rear));
    assert.equal(r.blocked,Math.abs(r.rear)>=c.bench.aperture);
  }
});
