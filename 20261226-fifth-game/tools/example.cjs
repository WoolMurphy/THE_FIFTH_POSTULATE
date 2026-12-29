// Run from the game directory with node tools/example.cjs. No browser,
// external storage, network access or call to any sibling project.
'use strict';
const game=require('../game.cjs');
function example(){
  const vault=game.Storage.create({storage:null});
  const {geometry:g,library}=game.createRuntime({vault});
  const s=library.begin('field');
  const opened=s.drain().map(o=>o.type);
  const origin={x:0,y:0},endpoint=g.step(origin,0,1);
  const steps=s.advance(1/30,{forward:1});
  const guide=game.Guide.follow(s,'front');
  if(!guide)throw Error('No physical route');
  for(let i=0;!guide.done&&i<500;i++)guide.update(1/30);
  if(!guide.ok)throw Error('Failed to arrive');
  s.interact();
  const device=s.pending?.title,choices=s.pending?.choices.map(o=>o.id);
  if(!s.choose('inc'))throw Error('No change');
  s.closePanel();
  const record=library.save(s,'manual1');
  const resumed=library.resume(library.importFile(record.raw));
  return {version:game.version,geometry:g.source,world:s.campaign.source,opened,
    endpoint,distance:g.distance(origin,endpoint),steps,scene:s.scene.id,target:s.target().entity.id,
    device,choices,last:resumed.world.actions.at(-1),valid:s.canRestore(resumed.snapshot()),
    persistent:record.persistent};
}
if(require.main===module)console.log(JSON.stringify(example(),null,2));
module.exports={example};
