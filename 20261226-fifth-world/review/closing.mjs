// 独立文字试玩。只通过普通玩家可见的读数和按钮建图，不访问关卡内部状态。
import assert from 'node:assert/strict';
import { open } from '../tests/cabinet-kit.mjs';

const first = {
  L17: 'left-b roll+5 roll+5 roll+1 roll+1 roll+1 push+5 push+1 push+1 push+1 check',
  L18: 'mark rail+10 rail+10 rail+10 rail+10 rail+10 rail+10 rail-10 rail+1 check',
};

function play(id, path, trace = false) {
  const game = open(id);
  for (const action of path) {
    const reply = game.press(action);
    if (trace) {
      const lines = game.look().lines;
      console.log(action, reply.code, lines[0], id === 'L17' ? lines[1] : lines.at(-1), lines[2]);
    }
    if (!reply.ok) assert.fail(id + ' ' + action + ' ' + reply.code);
  }
  return game;
}

for (const [id, route] of Object.entries(first)) {
  console.log('\n' + id + ' 首轮复演');
  assert(play(id, route.split(' '), true).look().done);
}

// 按可见数值独立预测。索表上的幅号为整数，长度带小数点。
const numbers = line => line.match(/-?\d+\.\d+/g)?.map(Number) ?? [];
function expected(id, lines) {
  if (id === 'L17') {
    const [target, tolerance] = numbers(lines.find(s => s.includes('铜线')));
    const lengths = lines.filter(s => /^[甲乙]索/.test(s)).map(s => numbers(s)[0]);
    assert.equal(lengths.length, 2);
    const [position] = numbers(lines[0]);
    // 首轮过缝可见横向周期为 2。用纸位和幅号还原两索的有向横移。
    const offsets = lines.slice(1, 3).map(line => {
      const turn = line.match(/([左右])\s*(\d+)/);
      return position + (turn ? (turn[1] === '左' ? -2 : 2) * Number(turn[2]) : 0);
    });
    const opposite = offsets[0] * offsets[1] < 0;
    return opposite && lengths.every(d => Math.abs(d - target) <= tolerance + 1e-9);
  }
  const [lo, hi] = numbers(lines.find(s => s.includes('槽口')));
  const [angle] = numbers(lines.find(s => s.startsWith('顶角')) ?? '');
  assert(lo < hi);
  return angle >= lo && angle <= hi;
}

function explore(id) {
  const start = open(id).look();
  const moves = start.verbs.map(v => v.verb).filter(a => !['reset', 'check'].includes(a));
  const queue = [], known = new Map(), codes = {}, wins = [], solutions = new Map();
  // 初态按一次换纸缝可能看不出差别，因此另存换缝奇偶。旧影本身在读数里。
  function add(lines, seam, path, previous) {
    const key = seam + lines.join('\n');
    if (!known.has(key)) {
      known.set(key, queue.length);
      queue.push({ path, seam, from: [] });
    }
    if (previous !== undefined) queue[known.get(key)].from.push(previous);
  }
  add(start.lines, 0, []);
  let blocked = 0, transitions = 0, sameOnTarget = 0;
  for (let i = 0; i < queue.length; i++) {
    const { path, seam } = queue[i];
    const game = play(id, path);
    const { lines, done } = game.look();
    assert(!done);
    const result = game.press('check');
    assert.equal(result.ok, expected(id, lines), path.join(' ') + '\n' + lines.join('\n'));
    assert.equal(game.look().done, result.ok);
    assert.deepEqual(game.look().lines, lines);
    codes[result.code] = (codes[result.code] ?? 0) + 1;
    if (id === 'L17' && lines[0].includes('同路') && lines.filter(s => s.includes('贴线')).length === 2)
      sameOnTarget++;
    if (result.ok) {
      wins.push(i);
      const [paper, move] = id === 'L17' ? ['cut', 'roll+1'] : ['mark', 'rail+1'];
      assert(game.press(paper).ok && game.look().done);
      assert(game.press(move).ok && !game.look().done);
      // 解只按实物区分，舍去换缝纸样或旧影，保留甲乙、正反。
      if (!seam) {
        const key = id === 'L17' ? lines.slice(0, 3).join(' | ') : lines[0] + ' | ' + lines[2];
        if (!solutions.has(key)) solutions.set(key, [...path, 'check'].join(' '));
      }
    }
    assert(game.press('reset').ok);
    assert.deepEqual(game.look().lines, start.lines);
    assert(!game.look().done);
    for (const action of moves) {
      const branch = play(id, path);
      const reply = branch.press(action);
      const next = branch.look();
      assert(!next.done);
      if (!reply.ok) {
        assert.deepEqual(next.lines, lines);
        blocked++;
        continue;
      }
      if (action === 'cut') {
        for (const j of [1, 2]) assert.deepEqual(numbers(next.lines[j]), numbers(lines[j]));
      }
      transitions++;
      add(next.lines, seam ^ Number(action === 'cut'), [...path, action], i);
    }
  }
  // 从所有能通过的状态沿入边反向查找，不使用复位。
  const live = new Set(wins);
  for (const i of live) for (const p of queue[i].from) live.add(p);
  console.log('\n' + id, { states: queue.length, transitions, blocked, codes,
    dead: queue.length - live.size, sameOnTarget, solutions: solutions.size });
  for (const [state, path] of solutions) console.log(state, '\n ', path);
  // 首次独立遍历得到的覆盖基准。将解数、最短按键数和状态覆盖变动显式报出。
  assert.deepEqual([queue.length, wins.length, solutions.size, queue[wins[0]].path.length + 1],
    id === 'L17' ? [21150, 4, 2, 11] : [50400, 900, 4, 5]);
  assert.equal(live.size, queue.length);
}

explore('L17');
explore('L18');
