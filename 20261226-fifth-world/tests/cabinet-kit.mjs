// 样片柜黑箱。只转交面向玩家的句子和按键。无档案、答案、提示和图层坐标。
import world from '../index.mjs';
export function drawers() {
  return world.workshop.list.map(({id,title})=>({id,title}));
}
export function open(id) {
  const trial=world.workshop.create(id);
  function look() {
    const v=trial.view();
    const {title,goal,observe,lines,verbs,done}=v;
    return {title,goal,observe,lines,verbs,done};
  }
  return Object.freeze({look,press:verb=>trial.use(verb)});
}
