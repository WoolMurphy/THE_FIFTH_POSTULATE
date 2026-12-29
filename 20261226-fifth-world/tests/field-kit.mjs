// 独立玩家用黑箱。界面只给文字、物件名称和当前操作，不传解法、调试数据、提示或内部状态。
import world from '../index.mjs';
export function openKit() {
  let session=world.create();
  const slots=[];
  return Object.freeze({
    look() {
      const v=session.view();
      const {chapter,title,place,task,observe,extra,done,opened}=v;
      return {chapter,title,place,task,observe,extra,done,opened,meters:v.instrument.lines,
        panel:v.objects.map(o=>[o.id,o.name,o.near?'近':'远',o.verbs.map(a=>a.verb+'='+a.label).join(' ')]),
        bag:v.inventory.map(item=>item.title),ending:v.ending?.label??null,last:v.last.text};
    },
    go(id) {const r=session.guide(id);return [r.ok,r.text];},
    press(id,verb) {const r=session.use(id,verb);return [r.ok,r.text];},
    reset() {const r=session.reset();return [r.ok,r.text];},
    store() {slots.push(session.serialize());return slots.length-1;},
    load(i) {session=world.load(slots[i]);}
  });
}
