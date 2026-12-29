// L15 盲测入口。交给复测员的是图板、工单和按钮，隐藏验收关系与历史存档。
import w from '../index.mjs';
import {operate,to,complete} from './routes.mjs';
export function start() {
  let g=to(4);
  complete(g,4);
  operate(g,'hatch','enter');operate(g,'drive','enter');
  const slots=[];
  return Object.freeze({
    look() {
      const v=g.view();
      return {title:v.place,goal:v.task,observe:v.observe,here:v.pose.cell,
        done:v.annex?.complete,lines:v.instrument.lines,last:v.last.text,
        panel:v.objects.map(({id,name,near,verbs})=>({id,name,near,verbs})),
        map:g.scene().cells.map(({id,neighbors})=>[id,...neighbors])};
    },
    go(id){const {ok,text}=g.guide(id);return {ok,text};},
    press(id,verb){const {ok,text}=g.use(id,verb);return {ok,text};},
    reset(){return g.reset().text;},
    store(){slots.push(g.serialize());return slots.length-1;},
    load(i){g=w.load(slots[i]);}
  });
}
