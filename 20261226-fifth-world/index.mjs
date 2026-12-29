// ES module / Node 入口。离线 file: 浏览器使用 demo/index.html 中的经典脚本顺序。
import './src/story.js';
import './src/survey.js';
import './src/layout.js';
import './src/instruments.js';
import './src/jobs.js';
import './src/puzzles-a.js';
import './src/puzzles-b.js';
import './src/relay.js';
import './src/navigation.js';
import './src/field.js';
import './src/workshop.js';
import './src/workshop-extra.js';
import './src/workshop-closing.js';
import './src/runtime.js';

export const world=globalThis.FP.world;
export default world;
