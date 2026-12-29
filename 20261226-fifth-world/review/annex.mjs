// 在项目目录执行 node review/annex.mjs。只通过两个公开的黑箱入口操作。
import assert from 'node:assert/strict'
import { start } from '../tests/annex-kit.mjs'
import { open } from '../tests/cabinet-kit.mjs'

const words = sequence => sequence.trim().split(/\s+/)
function walk(room, sequence) {
  for (const command of words(sequence)) {
    const [id, verb] = command.split('.')
    if (!verb) room.go(id)
    else room.press(id, verb)
  }
  return room.look()
}
function play(sample, sequence) {
  for (const button of words(sequence)) sample.press(button)
  return sample.look()
}

// 先复演首解，再另开新局检验反例和替代解。下列路径中的移动也计入操作。
const firstRoom = 'A0 A0.compare S0 C C.belt-S0 C.belt-S2 S0 A0 A0.compare A0.press S0 B3 B3.press S0 C S2 B1 B1.press S2 A2 A2.press S2 C C.print'
const firstDrawers = {
  L01: 'mark upright lift-10 lift-10 lift-10 lift-10 lift-10 lift+1 lift+1 lift+1 lift+1 lift+1 check',
  L06: 'run-rim run-a run-b b+1 run-a b+1 run-a run-b check',
  L09: 'free-a free-b free-a free-b free-a free-b free-a free-b free-a free-b check',
  L11: 'zoom a+10 a+1 a+1 a+1 b+10 b+10 b+10 b-1 check'
}
const first = walk(start(), firstRoom)
assert.equal(first.done, true)
console.log('首解', first.title, words(firstRoom).length, '次操作')
for (const [id, sequence] of Object.entries(firstDrawers)) {
  const sample = open(id)
  const initial = sample.look()
  const outcome = play(sample, sequence)
  assert.equal(outcome.done, true, id)
  assert.deepEqual(play(sample, 'reset'), initial)
  console.log('首解', id, outcome.title, words(sequence).length, '次操作')
}

function testRoom() {
  const initial = start().look()
  const edge = (a, b) => [a, b].sort().join('-')
  const belts = [...new Set(initial.map.flatMap(([u, ...vs]) => vs.map(v => edge(u, v))))].sort()
  assert.equal(belts.length, 16)
  const pairs = belts.flatMap((x, i) => belts.slice(i + 1).map(y => [x, y]))
  const winners = []
  for (const sleeves of [[], ...belts.map(x => [x]), ...pairs]) {
    const room = start()
    for (const belt of sleeves) {
      const [u, v] = belt.split('-')
      room.go(u)
      room.press(u, 'belt-' + v)
    }
    // 每条未加套的带反转一次，分别计算机心到甲、乙的短路与长路。
    function spin(...route) {
      let sign = 1
      for (let i = 1; i < route.length; i++) {
        if (!sleeves.includes(edge(route[i - 1], route[i]))) sign *= -1
      }
      return sign === 1 ? '顺转' : '逆转'
    }
    let marks = 0
    for (let i = 0; i < 4; i++) {
      const a = 'A' + i, b = 'B' + i, s = 'S' + i, t = 'S' + ((i + 1) % 4)
      for (const [near, far, from, other] of [[a, b, s, t], [b, a, t, s]]) {
        const expected = [spin('C', from, near), spin('C', other, far, near)]
        room.go(near)
        room.press(near, 'compare')
        assert.deepEqual(room.look().last.match(/[顺逆]转/g), expected, [sleeves, near].join(' '))
        room.press(near, 'press')
        if (near === a && expected[0] === expected[1]) marks++
        assert.match(room.look().lines.join(' '), new RegExp('角样\\s*' + marks + '\\s*/\\s*4'))
      }
    }
    const result = walk(room, 'C C.print')
    assert.equal(result.done, marks === 4)
    if (result.done) winners.push(sleeves)
  }
  assert.deepEqual(winners, [['C-S0', 'C-S2'], ['C-S1', 'C-S3']])
  // 两对合法铜套各测 16 种甲乙选择，单角只压一次。
  for (const [x, y] of winners) {
    for (let mask = 0; mask < 16; mask++) {
      const room = start()
      walk(room, 'C C.belt-' + x.slice(2) + ' C.belt-' + y.slice(2))
      for (let i = 0; i < 4; i++) {
        const target = ((mask >> i) & 1 ? 'B' : 'A') + i
        room.go(target)
        room.press(target, 'press')
      }
      assert.equal(walk(room, 'C C.print').done, true)
    }
  }
  const room = start()
  assert.equal(walk(room, 'C C.belt-S0 C.belt-S1 A0 A0.press C C.print').done, false)
  assert.deepEqual(walk(room, 'A1 A1.press A1.return-all').lines, initial.lines)
  assert.equal(walk(room, 'C C.belt-S1 C.belt-S3 C.print').done, false)
  const full = walk(room, 'A0 A0.press B0 B0.press B1 B1.press A2 A2.press A3 A3.press')
  const ticket = room.store()
  const changed = walk(room, 'S1 S1.belt-C C C.belt-S1 C.print')
  assert.equal(changed.done, false)
  assert.match(changed.lines.join(' '), /西北 已压.*西南 已压/)
  assert.equal(walk(room, 'B0 B0.press A1 A1.press C C.print').done, true)
  room.reset()
  assert.deepEqual(room.look().lines, initial.lines)
  room.load(ticket)
  assert.deepEqual(room.look().lines, full.lines)
  assert.equal(walk(room, 'C C.print').done, true)
  console.log('传印间 137 种装法，其中两套搭配', pairs.length, '种，通过', winners, '，32 种甲乙组合均可过')
}
testRoom()

function testBrace() {
  const sample = open('L01')
  const winners = []
  const spans = []
  sample.press('lift-1')
  for (let i = 0; i <= 180; i++) {
    if (i) sample.press('lift+1')
    const { lines, done } = play(sample, 'check')
    assert.equal(Number(lines[0].match(/(\d+)\s*齿/)[1]), i)
    const [span, target, tol] = lines[1].match(/\d+\.\d+/g).map(Number)
    spans.push(span)
    assert.equal(done, Math.abs(span - target) <= tol)
    if (done) winners.push(i)
  }
  assert.deepEqual(winners, [44, 45, 46, 134, 135, 136])
  assert.deepEqual([...spans].reverse(), spans)
  const before = sample.look()
  assert.deepEqual(play(sample, 'lift+1'), before)
  assert.equal(play(sample, 'upright check').done, false)
  assert.equal(play(sample, 'lift+10 lift+10 lift+10 lift+10 lift+1 lift+1 lift+1 lift+1 lift+1 check').done, true)
  assert.equal(play(sample, 'mark').done, true)
  assert.equal(play(sample, 'flat').done, false)
  console.log('L01 181 个齿位，通过', winners)
}
testBrace()

function testRound() {
  const sample = open('L06')
  function place(index, target) {
    for (let step = 0; step < 8; step++) {
      const pair = sample.look().lines[0].match(/\d+/g).map(Number)
      if (pair[index] === target) return
      sample.press(index ? 'b+1' : 'a+1')
    }
    assert.fail('没有到达指定角')
  }
  const winners = []
  for (let a = 1; a <= 8; a++) {
    for (let b = 1; b <= 8; b++) {
      if (a === b) continue
      for (const sequence of ['run-a run-b', 'reverse run-a run-b', 'run-a reverse run-b', 'reverse run-a reverse run-b']) {
        sample.press('reset')
        if (a === 3) sample.press('b+1')
        place(0, a)
        place(1, b)
        const outcome = play(sample, sequence + ' check')
        assert.equal(outcome.done, Math.abs(a - b) === 4)
        if (outcome.done && sequence === 'run-a run-b') winners.push([a, b])
      }
    }
  }
  assert.equal(winners.length, 8)
  assert.equal(play(sample, 'reset run-rim b-1 run-a run-b check').done, false)
  assert.equal(play(sample, 'b+1 b+1 b+1 run-a check').done, false)
  assert.equal(play(sample, 'reverse run-b check').done, true)
  assert.equal(play(sample, 'b+1 check').done, false)
  console.log('L06 56 对有序角各验四种跑向，通过', winners.length, '对相对角')
}
testRound()

function testBridge() {
  const sample = open('L09')
  const initial = sample.look()
  assert.deepEqual(play(sample, 'undo sync+1 undo'), initial)
  const one = play(sample, 'free-a')
  assert.deepEqual(play(sample, 'free-a check'), one)
  assert.deepEqual(play(sample, 'free-b undo'), one)
  for (const side of ['a', 'b']) {
    sample.press('reset')
    for (let i = 0; i < 9; i++) {
      const foot = i % 2 === 0 ? side : (side === 'a' ? 'b' : 'a')
      const outcome = play(sample, 'free-' + foot + ' check')
      assert.equal(outcome.done, i === 8)
    }
    assert.equal(play(sample, 'undo').done, false)
    assert.equal(play(sample, 'check').done, true)
  }
  // 完整保留同位置的不同操作串。只枚举八种直接控制脚座的动作。
  const moves = initial.verbs.map(v => v.verb).filter(v => !['undo', 'check', 'reset'].includes(v))
  assert.equal(moves.length, 8)
  const totals = []
  for (let n = 1; n <= 5; n++) {
    let accepted = 0
    for (let i = 0; i < moves.length ** n; i++) {
      const s = open('L09')
      let key = i
      for (let step = 0; step < n; step++) {
        s.press(moves[key % moves.length])
        key = Math.floor(key / moves.length)
      }
      s.press('check')
      if (s.look().done) accepted++
    }
    totals.push(accepted)
  }
  assert.deepEqual(totals, [0, 0, 0, 0, 10])
  assert.equal(play(sample, 'reset free-a free-b free-a sync+1 free-b check').done, true)
  assert.equal(play(sample, 'reset b+1 b+1 b+1 b+1 b+1 free-a check').done, true)
  console.log('L09 37448 条操作串，按 1 至 5 步统计通过数', totals)
}
testBridge()

function testAsh() {
  const winners = []
  for (let a = 0; a <= 128; a++) {
    const sample = open('L11')
    play(sample, 'a-10 a-10 a-10 b+10 b+10 b+10 b+10 b+10 b+10')
    for (let k = 0; k < a; k++) sample.press('a+1')
    for (let b = 128; b >= a; b--) {
      const before = sample.look()
      assert.deepEqual([...before.lines[0].matchAll(/(\d+)\s*齿/g)].map(m => +m[1]), [a, b])
      const masses = before.lines[1].match(/\d+\.\d+/g).map(Number)
      assert.ok(Math.abs(masses.reduce((x, y) => x + y, 0) - 2) < 0.00016)
      const inRange = masses.every(x => Math.abs(x - 2 / 3) < 0.015)
      for (let window = 0; window < 3; window++) {
        const { lines, done } = play(sample, 'zoom check')
        assert.equal(done, inRange)
        assert.equal(lines[1], before.lines[1])
        const [visible, tail] = lines[2].match(/\d+\.\d+/g).map(Number)
        assert.ok(Math.abs(visible + tail - masses[2]) < 0.00016)
      }
      if (inRange) winners.push([a, b])
      if (b > a) sample.press('b-1')
    }
  }
  assert.deepEqual(winners, [[37, 102], [37, 101], [37, 100], [38, 103], [38, 102], [38, 101]])
  const sample = open('L11')
  assert.equal(play(sample, 'a+10 a+1 a+1 a+1 b+10 b+10 b+10 b+1 check').done, false)
  assert.equal(play(sample, 'b-1 check zoom').done, true)
  console.log('L11 8385 对齿位各验三窗，通过', winners)
}
testAsh()
