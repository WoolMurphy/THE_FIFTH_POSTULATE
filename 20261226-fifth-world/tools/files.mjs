// 离线包和回环预览共用的明确文件名单。不会自动收录目录中的玩家档案。
const group=(dir,ext,names)=>names.split(/\s+/).map(name=>dir+'/'+name+'.'+ext);
export const checkpoints=group('examples/checkpoints','json','r0 r1 r2 r3 r4 r5 r6 r7 relay decision');
export const files=Object.freeze([
  'README.md','index.mjs','ATLAS.html','PLAY.html','dist/fp-world.js','dist/world.json',
  'examples/start.mjs',...checkpoints,
  'atlas/book.css','atlas/shell.html','atlas/map.js','atlas/app.js',
  'demo/serve.mjs','demo/style.css','demo/index.html',
  ...group('demo','js','optics materials fixtures scene diagrams cabinet extras closing cover app'),
  ...group('docs','md','ADDITIONS API CHAPTERS GDD LAB PLAYTEST QA RELAY RESEARCH RIGS SOLUTIONS SPACES STORY WORKSHOP'),
  ...group('review','md','ANNEX BLIND CLOSING CONTRACT DRAWERS EDITOR GEOMETRY PLAYER RECOVERY'),
  ...group('review','mjs','trial drawers annex closing'),
  ...group('src','js','story survey layout instruments jobs puzzles-a puzzles-b relay navigation field workshop workshop-extra workshop-closing runtime'),
  ...group('tests','mjs','annex-kit cabinet-kit field-kit independent lab routes run'),
  ...group('tests','test.mjs','atlas campaign case contract controls experiments field fixtures foot-tour homing math optics recovery relay release walk workshop-extra workshop-closing workshop'),
  ...group('tools','mjs','atlas build manual math files pack')
].sort());
