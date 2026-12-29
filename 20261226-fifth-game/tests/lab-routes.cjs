// Acceptance recipes, spoilers. Intentionally absent from the runtime bundle.
'use strict';
const rep=(verb,n)=>Array(n).fill(verb);
const routes={
  L01:[...rep('lift+10',4),...rep('lift+1',5)],
  L06:['b+1','b+1','run-a','run-b'],
  L08:['swap',...rep('x+10',3),'x+1',...rep('y-10',2),'y+1','y+1'],
  L09:[...rep('b+1',5),'free-a'],
  L11:['a+10',...rep('a+1',3),...rep('b+10',3)],
  L14:['swap',...rep('w-10',6),...rep('w-1',4)],
  L16:['swap',...rep('u+10',6),...rep('u+1',4)]
};
module.exports=routes;
