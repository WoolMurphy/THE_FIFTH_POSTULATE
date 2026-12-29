// node examples/start.mjs
// 纯 Node / ESM。初始观察、走近、校准、留钉、转门和断点续走。
import world from '../index.mjs';
const session=world.create();
console.log('模块',world.id,world.version,world.levels.length,'章');
console.log('委托',session.view().task);
console.log('远处先按',session.use('front','inc').code);
function by(id,verb,n=1) {
  const r=session.guide(id);
  if(!r.ok) throw new Error(r.text);
  let event;
  for(let i=0;i<n;i++) {
    event=session.use(id,verb);
    if(!event.ok) throw new Error(event.text);
  }
  return event;
}
by('front','inc',2);
session.ruler('pin');
by('rear','dec',3);
session.ruler('pin');
console.log('两孔架操作位的地面距离',session.view().survey.total.toFixed(6));
const light=by('target','test');
console.log('验收',light.code,session.view().done);
console.log('门闩',session.view().objects.find(o=>o.id==='next').locked);
const load=world.load(session.serialize());
load.guide('next');
const {from,to,firstVisit}=load.use('next','enter');
console.log('转场',{from,to,firstVisit});
console.log('两份独立进度',session.scene().id,load.scene().id);
