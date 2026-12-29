// 三台独立校验装置。只依赖 FP.world.survey，不写入剧情、成就或存档。
(function (root) {
  'use strict';
  const world = root.FP?.world, m = world?.survey;
  if (!m) throw new Error('请先载入 FP.world 的 survey.js');
  const {abs, min, max, log, cosh, sinh, tanh, asinh, acosh, hypot} = Math;
  const list = m.deepFreeze([
    {
      id:'L08', title:'两台牵引机',
      goal:'让圆孔和箭尖同时贴合旧样，再压片。也可倒车，试着把旧样退回出发位。',
      observe:'牵引轴固定在厂房里。换序保留两杆行程。倒车沿相反的次序回拉，折点是两杆交接时的孔位。',
      hints:[
        '圆孔可以严丝合缝，箭尖还差一截。先看看两杆是谁先动。',
        '试倒车。退完第一杆时，圆孔应该落在下一杆的轴上。',
        '换成正送先东后北，再倒车。先调北杆让折点落到东西轴，接着调东杆让孔回中心。'
      ]
    },
    {
      id:'L14', title:'双夹层',
      goal:'旧试片只剩出口一截。调两层的长短和次序，让宽度、展宽率同时对上。',
      observe:'两段总长不变。长针量出口多宽，短针量继续前进时宽度增加得多快。换序时两段各自的长度不变。',
      hints:[
        '哪支针已经对上了？试着只换前后，观察另一支。',
        '先调弯段的长度，让短针对准展宽率。',
        '保留短针读数。若出口仍太窄，让弯段先行，接上平段。'
      ]
    },
    {
      id:'L16', title:'谁先回来',
      goal:'让正反两枚回程印同时抵达，压出一个叉。打孔头可移到中线的任一侧。',
      observe:'卷片每跨一道接缝就翻面。反面印走一圈，正面印走两圈。印距越短，回来越早。',
      hints:[
        '把打孔头推向外沿，观察两枚印谁在前。',
        '在中线和外沿各试一次。找一只会让先后次序互换的卷筒。',
        '装短筒。从中线向任一边快移，等两枚印换位再逐齿退回交点。'
      ]
    }
  ]);
  const yes = (code, text) => ({ok:true, code, text});
  const no = (code, text) => ({ok:false, code, text});
  const fmt = n => (abs(n) < 0.00005 ? 0 : n).toFixed(4);
  const direction = (n, positive, negative) =>
    abs(n) < 0.00005 ? '对中' : (n > 0 ? positive : negative) + ' ' + fmt(abs(n));
  const button = (verb, label) => ({verb, label});

  // 齿号是整数。牵引杆和试片的校准槽按解析行程切制，卷筒横轨全程均匀。
  // 此表仅用于从齿号恢复行程。验收只认由行程实测出的几何量。
  const A = log(2), B = log(3);
  const backY = asinh(cosh(A) * sinh(B));
  const backX = asinh(sinh(A) / cosh(backY));
  const sampleWidth = Math.exp(0.8), sampleSlope = sinh(0.8);
  const rails = {
    x:{label:'东杆', lo:0, hi:140, unit:100, cuts:{38:backX, 69:A}},
    y:{label:'北杆', lo:0, hi:140, unit:100, cuts:{110:B, 128:backY}},
    w:{label:'弯段', lo:15, hi:165, unit:100, cuts:{144:acosh(sampleWidth)}},
    u:{label:'横轨', lo:-96, hi:96, unit:80, cuts:{}}
  };
  const travel = (rail, i) => rails[rail].cuts[i] ?? i / rails[rail].unit;

  // L08   X、Y 均为通过原点的固定轴平移。换序与反向是两种独立操作。
  const start = {hole:m.point(0,0), tip:m.point(0,tanh(0.3))};
  function pull(p, axis, s) {
    const v = tanh(s / 2);
    return m.place(axis === 'X' ? m.point(v,0) : m.point(0,v), p);
  }
  const move = (plate, axis, s) => ({
    hole:pull(plate.hole, axis, s), tip:pull(plate.tip, axis, s)
  });
  const old = move(move(start, 'X', A), 'Y', B);
  const samples = (n, at) => Array.from({length:n + 1}, (_,i) => at(i / n));
  function plateView(plate) {
    const hole = {...plate.hole}, tip = {...plate.tip};
    return {hole, tip, shaft:samples(16, t => m.along(hole, tip, t))};
  }
  function pulls(s) {
    const x = travel('x', s.x), y = travel('y', s.y);
    const sequence = s.reverse ? s.order[1] + s.order[0] : s.order;
    const [first, second] = sequence;
    const a = (s.reverse ? -1 : 1) * (first === 'X' ? x : y);
    const b = (s.reverse ? -1 : 1) * (second === 'X' ? x : y);
    const from = s.reverse ? old : start, ref = s.reverse ? start : old;
    const via = move(from, first, a), actual = move(via, second, b);
    const holeError = m.distance(actual.hole, ref.hole), tipError = m.distance(actual.tip, ref.tip);
    return {x, y, sequence, a, b, from, ref, via, actual, holeError, tipError};
  }
  const plateTolerance = 0.02;
  const plateFits = r => r.holeError <= plateTolerance && r.tipError <= plateTolerance;
  const plateAngle = ({actual,ref}) => m.wrap(m.bearing(actual.hole,actual.tip)
    + m.transport(actual.hole,ref.hole) - m.bearing(ref.hole,ref.tip));
  function transferOffset({sequence,via}) {
    const across = sequence[1] === 'X' ? via.hole.y : via.hole.x;
    return asinh(2 * across / (1 - m.norm2(via.hole)));
  }
  // 只有相邻的一齿经过完整复测能让两处同时吻合，才给这条建议。
  // 先查倒车的第一杆。它能单独修正折点，不依赖另一杆的行程。
  function adjacentFit(s) {
    for (const axis of [s.order[1],s.order[0]]) {
      const key = axis.toLowerCase(), rail = rails[key];
      for (const step of [-1,1]) {
        const tick = s[key] + step;
        if (tick < rail.lo || tick > rail.hi) continue;
        if (plateFits(pulls({...s,[key]:tick}))) return rail.label + (step < 0 ? ' −1' : ' +1');
      }
    }
    return null;
  }
  function plateCheck(s) {
    const r = pulls(s);
    if (plateFits(r)) {
      return yes('clear', s.reverse ? '旧样倒回了原位。孔和箭羽都回到了起印。' : '圆孔和箭羽同时套准，压出了完整的印。');
    }
    const holeFits = r.holeError <= plateTolerance, code = holeFits ? 'hole-only' : 'miss';
    if (holeFits && abs(plateAngle(r)) > Math.PI/12) {
      return no(code,'圆孔贴住了，箭羽却转过一大截。试着交换两台机器的先后次序。');
    }
    const offset = transferOffset(r), aligned = s.reverse && abs(offset) < 0.00005;
    const status = aligned ? '折点已对中。' : holeFits ? '孔已合，箭尖还差 ' + fmt(r.tipError) + '。'
      : r.tipError <= plateTolerance ? '箭尖已合，圆孔还偏。' : '圆孔还差 ' + fmt(r.holeError) + '。';
    if (max(r.holeError,r.tipError) <= 0.05) {
      const next = adjacentFit(s);
      if (next) return no(code,status + '只差一齿，试 ' + next + '。');
    }
    if (s.reverse) {
      const first = r.sequence[0].toLowerCase(), second = r.sequence[1].toLowerCase();
      const adjust = (key,amount) => rails[key].label + (amount > 0 ? '加长' : '缩短');
      if (aligned) {
        return no(code,status + '保留' + rails[first].label + '行程，' + adjust(second,r.actual.hole[second]) + '。');
      }
      return no(code,status + '先让' + adjust(first,offset) + '，把折点收到轴上。');
    }
    return no(code,status + '倒车试拉，看看两杆交接时的孔位。');
  }
  function plateRead(s) {
    const r = pulls(s), {x, y, sequence, via, actual, ref, holeError, tipError} = r;
    const trace = samples(20, t => pull(r.from.hole, sequence[0], r.a * t))
      .concat(samples(20, t => pull(via.hole, sequence[1], r.b * t)).slice(1));
    // 孔位残差取目标点的对数映射，角差须先将实测箭羽平移回目标孔。
    const local = m.local(ref.hole, actual.hole), norm = hypot(local.x, local.y);
    const scale = norm > 0 ? holeError / norm : 0;
    const dx = local.x * scale, dy = local.y * scale;
    const angleError = plateAngle(r), crossTrack = transferOffset(r);
    const mid = sequence[1] === 'X'
      ? '折点对东西轴 · ' + direction(crossTrack,'偏北','偏南')
      : '折点对南北轴 · ' + direction(crossTrack,'偏东','偏西');
    const actualOrder = sequence === 'XY' ? '东 → 北' : '北 → 东';
    return {
      lines:[
        (s.reverse ? '倒车 · ' : '正送 · ') + actualOrder + '　东杆 ' + s.x + ' 齿 ' + fmt(x) + '　北杆 ' + s.y + ' 齿 ' + fmt(y),
        s.reverse ? mid : '相对样孔 · 横 ' + direction(dx,'偏右','偏左') + '　纵 ' + direction(dy,'偏上','偏下'),
        '圆孔差 ' + fmt(holeError) + '　箭尖差 ' + fmt(tipError) + '　各限 0.0200',
        s.reverse ? '归位偏差 · 横 ' + direction(dx,'偏右','偏左') + '　纵 ' + direction(dy,'偏上','偏下')
          : '箭羽转差 · ' + direction(angleError,'逆时针','顺时针') + (abs(angleError) < 0.00005 ? '' : ' 弧度')
      ],
      plot:{
        order:s.order, mode:s.reverse ? 'reverse' : 'forward', sequence,
        x, y, xTick:s.x, yTick:s.y, max:1.4, origin:plateView(start), target:plateView(old),
        actual:plateView(actual), ref:plateView(ref), via:plateView(via), trace,
        dx, dy, crossTrack, angleError, holeError, tipError, tolerance:plateTolerance
      }
    };
  }

  // L14   台面度量 du²+h(u)²dv²。变的是试片，不改变世界的基础曲率。
  const total = 1.8, layerTolerance = 0.02;
  function layerAt(first, w, x) {
    const curved = first ? min(x,w) : max(0,x - (total - w));
    const slope = sinh(curved);
    return {h:cosh(curved) + (first ? max(0,x - w) * slope : 0), slope};
  }
  function layers(s) {
    const w = travel('w',s.w), boundary = s.curvedFirst ? w : total - w;
    const {h,slope} = layerAt(s.curvedFirst,w,total);
    return {w, boundary, h, slope, dh:h - sampleWidth, ds:slope - sampleSlope};
  }
  function layerCheck(s) {
    const r = layers(s);
    const width = abs(r.dh) <= layerTolerance, rate = abs(r.ds) <= layerTolerance;
    if (width && rate) return yes('clear','出口宽度和展宽率同时对上了。两小段印痕连成一条。');
    if (width) return no('width-only','长针对上了，短针仍偏。两条同宽的带子还能以不同的速度变宽。');
    if (rate) return no('slope-only','短针已经对上。保持两段长度，试着交换前后。');
    return no('miss','两针都偏。先调弯段，观察短针。');
  }
  function layerRead(s) {
    const {w,boundary,h,slope,dh,ds} = layers(s);
    const at = x => ({x, y:layerAt(s.curvedFirst,w,x).h});
    const profile = samples(24,t => at(boundary * t))
      .concat(samples(24,t => at(boundary + (total - boundary) * t)).slice(1));
    return {
      lines:[
        (s.curvedFirst ? '弯 → 平' : '平 → 弯') + '　弯段 ' + s.w + ' 齿 ' + fmt(w) + '　平段 ' + fmt(total-w),
        '出口宽度 ' + fmt(h) + '　旧样 ' + fmt(sampleWidth) + '　' + direction(dh,'偏宽','偏窄'),
        '展宽率 ' + fmt(slope) + '　旧样 ' + fmt(sampleSlope) + '　' + direction(ds,'偏快','偏慢'),
        '两针各限 0.0200 · 分界处宽度和展宽率连续'
      ],
      plot:{
        curvedFirst:s.curvedFirst, w, wTick:s.w, total, boundary, maxH:4,
        actual:{h,slope,profile}, target:{h:sampleWidth,slope:sampleSlope,profile:[]},
        widthError:dh, slopeError:ds, tolerance:layerTolerance
      }
    };
  }

  // L16   展开同一打孔头的奇数、偶数副本。两类最先返回者分别绕 1、2 圈。
  const stampTolerance = 0.015;
  function stamps(L,u) {
    const c = cosh(u);
    return {u, odd:2 * asinh(hypot(c * sinh(L / 2),sinh(u))), even:2 * asinh(c * sinh(L))};
  }
  function roll(s) {
    const L = log(s.short ? 2 : 3);
    const {u,odd,even} = stamps(L,travel('u',s.u));
    return {L,u,odd,even,difference:odd-even};
  }
  function rollCheck(s) {
    const {difference} = roll(s);
    if (abs(difference) <= stampTolerance) return yes('clear','两道斜印压成一个叉。另一侧也可以试。');
    if (difference < 0 && abs(s.u) === rails.u.hi) {
      return no('odd-first','到了外沿，反面仍先回来。保持横轨位置，换一只卷筒比较。');
    }
    return difference < 0
      ? no('odd-first','反面先回来。向外推，看看正面能否追上。')
      : no('even-first','绕两圈的正面印先到了。朝中线退一点。');
  }
  function rollRead(s) {
    const {L,u,odd,even,difference} = roll(s);
    const {hi,lo,unit} = rails.u;
    const inTolerance = abs(difference) <= stampTolerance;
    const streams = Array.from({length:hi-lo+1}, (_,i) => stamps(L,travel('u',i + lo)));
    return {
      lines:[
        (s.short ? '短筒' : '长筒') + '　轴距 ' + fmt(L) + '　横轨 ' + s.u + ' 齿 ' + fmt(u),
        '反面 ／ 一圈 ' + fmt(odd) + '　正面 ＼ 两圈 ' + fmt(even),
        '印位差 · ' + direction(difference,'正面先到','反面先到') + '　限 0.0150'
          + (inTolerance ? '　已在容差内' : '')
      ],
      plot:{
        short:s.short, L, u, uTick:s.u, range:travel('u',hi), tickLimit:hi, tickLength:1/unit,
        odd, even, maxDistance:4, difference,
        ticks:samples(8,t => t * 4), streams, tolerance:stampTolerance, inTolerance
      }
    };
  }

  const devices = [
    {
      id:'L08', axes:['x','y'], init:() => ({x:38,y:128,order:'YX',reverse:false}),
      read:plateRead, check:plateCheck, label:'交换牵引次序',
      swap(s) { s.order = s.order === 'XY' ? 'YX' : 'XY'; return '已交换两杆次序，行程保持不变。'; }
    },
    {
      id:'L14', axes:['w'], init:() => ({w:144,curvedFirst:false}),
      read:layerRead, check:layerCheck, label:'交换前后层',
      swap(s) { s.curvedFirst = !s.curvedFirst; return '两层已换位。留意哪支针没有动。'; }
    },
    {
      id:'L16', axes:['u'], init:() => ({u:0,short:false}),
      read:rollRead, check:rollCheck, label:'更换卷筒',
      swap(s) { s.short = !s.short; return '装上了' + (s.short ? '短筒。' : '长筒。') + '横轨留在原位。'; }
    }
  ];
  function create(id) {
    const d = devices.find(v => v.id === id);
    if (!d) throw new RangeError('没有这张试片，请选 L08、L14 或 L16');
    const info = list.find(v => v.id === id);
    const increments = d.axes.flatMap(axis => [-10,-1,1,10].map(n => ({
      axis, n, verb:axis + (n > 0 ? '+' : '') + n,
      label:rails[axis].label + (n > 0 ? ' +' : ' −') + abs(n)
    })));
    let s = d.init(), done = false;
    function view() {
      const verbs = increments.map(row => button(row.verb,row.label));
      verbs.push(button('swap',d.label));
      if (id === 'L08') verbs.push(button('reverse',s.reverse ? '改为正送' : '倒车试拉'));
      verbs.push(button('check','压片验收'),button('reset','恢复初态'));
      return {...info, hints:info.hints.slice(), verbs, ...d.read(s), done};
    }
    function use(verb) {
      if (verb === 'reset') {
        s = d.init(); done = false;
        return yes('reset','装置已恢复到初始位置。');
      }
      if (verb === 'check') {
        const result = d.check(s);
        done = result.ok;
        return result;
      }
      if (verb === 'swap') {
        done = false;
        return yes('changed',d.swap(s));
      }
      if (verb === 'reverse' && id === 'L08') {
        // 切换验收参考系不改变装配。两点的位置残差在逆等距变换下分别不变。
        s.reverse = !s.reverse;
        return yes('reverse',s.reverse ? '从旧样倒车，先回拉后动的那台。' : '回到正送，从原位试拉。');
      }
      const step = increments.find(row => row.verb === verb);
      if (!step) return no('invalid','这台装置没有该动作。');
      const {axis,n} = step, rail = rails[axis];
      const next = min(rail.hi,max(rail.lo,s[axis] + n));
      if (s[axis] === next) return no('stop','已经到止挡了。可以往回退。');
      s[axis] = next; done = false;
      return yes('changed',rail.label + '移至 ' + next + ' 齿，行程 ' + fmt(travel(axis,next)) + '。');
    }
    return Object.freeze({view,use});
  }
  world.workshop = Object.freeze({list,create});
})(globalThis);
