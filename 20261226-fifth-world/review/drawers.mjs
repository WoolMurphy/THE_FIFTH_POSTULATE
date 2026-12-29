// 在项目根目录执行 node review/drawers.mjs。只重放手动选择的路线与反例。
import assert from 'node:assert/strict';
import { open } from '../tests/cabinet-kit.mjs';

function play(id) {
  const game = open(id);
  const start = game.look();
  console.log(`\n${id}　${start.title}\n${start.lines.join('\n')}`);

  function press(verb, expected = true) {
    const { ok, code, text } = game.press(verb);
    console.log(`  ${verb} [${code}] ${text}`);
    assert.equal(ok, expected, `${id} ${verb}　${text}`);
    return game.look();
  }
  function move(...verbs) {
    for (const verb of verbs) press(verb);
    console.log(game.look().lines.join('\n'));
  }
  function check(pass) {
    const after = press('check', pass);
    assert.equal(after.done, pass, `${id} 验收状态`);
  }
  function reset() {
    assert.deepEqual(press('reset'), start, `${id} 复位`);
  }
  return { move, check, reset, press };
}

const times = (n, verb) => Array(n).fill(verb);

{
  const { move, check, reset } = play('L08');
  check(false);
  move('x+1');
  move('x-1', 'swap');
  move('reverse');
  move('y-10');
  move('x+10'); // 折点不动
  move('y-10'); // 越过东西轴
  move('y+1', 'y+1');
  move('x+10', 'x+10');
  check(true);  // 68、110，第一次通过
  move('x+1');
  check(true);  // 69、110，两差归零
  move('reverse');
  check(true);
  move('x-1', 'y-1');
  check(true);  // 68、109
  move('y+1', 'y+1', 'reverse');
  check(false); // 68、111，只过圆孔
  move('y-1');
  check(true);
  move('x+1', 'x+1', 'x+1');
  check(true);  // 71、110，箭差显示 0.0200
  move('x+1');
  check(false); // 72、110，折点仍对中
  move('x-1');
  check(true);
  move('x-1', 'x-1', 'x+10');
  check(false); // 79、110，折点对中，东杆偏长
  move('x-10');
  check(true);
  reset();
  move('reverse');
  check(false); // 原先后，折点和圆孔都对中，箭尖仍偏
  reset();
  move('swap', ...times(3, 'x+10'), 'y-10', 'y-10');
  check(false);
  move('y+1');
  check(true);  // 纯正送也可过
  reset();
}
{
  const { move, check, reset, press } = play('L14');
  check(false);
  move('w-10');
  move('w+10', 'swap');
  check(false);
  move(...times(6, 'w-10'));
  move('w-1', 'w-1');
  check(false); // 82
  move('w-1');
  check(true);  // 81
  move('w-1');
  check(true);  // 80
  move('swap');
  check(false); // 同长，反序，只过短针
  move('swap', 'w-1');
  check(true);  // 79
  move('w-1');
  check(false); // 78
  reset();
  move(...times(6, 'w-10'), ...times(4, 'w-1'), 'swap');
  check(true);
  reset();
  move(...times(3, 'w+10')); // 165，短针 2.5075，平段 0.1500
  press('w+1', false);
  move('swap'); // 宽度多约 0.3761
  check(false);
  reset();
}
{
  const { move, check, reset, press } = play('L16');
  check(false);
  move('u+10');
  move('u-10', 'u-10');
  move(...times(3, 'u-10'));
  move('swap'); // -40 留位换筒
  check(false);
  move('u-10', 'u-10');
  check(false); // -60，一圈先回
  move('u-10');
  check(false); // -70，两圈先回
  move(...times(5, 'u+1'));
  check(false); // -65
  move('u+1');
  check(true);  // -64
  move('u+1');
  check(true);  // -63
  move('u+1');
  check(false); // -62
  move('swap', ...times(4, 'u-10'));
  press('u-10', false); // 长筒止挡
  check(false);
  move('swap'); // 原地换短筒，先回来的变成了两圈的正面
  check(false);
  move(...times(3, 'u+10'));
  check(false); // -66
  move('u+1', 'u+1');
  check(true);
  reset();
  move(...times(8, 'u+10'));
  check(false); // +80，长筒
  move('swap');
  check(false); // +80，初测能过的位置现在也须调整
  move('u-10', 'u-10', 'u+1', 'u+1');
  check(false); // +62
  move('u+1');
  check(true);  // +63
  move('u+1');
  check(true);  // +64
  move('u+1');
  check(false); // +65
  move('u-1');
  check(true);
  reset();
}

console.log('\n三题的手动路线、反例和复位均符合预期。');
