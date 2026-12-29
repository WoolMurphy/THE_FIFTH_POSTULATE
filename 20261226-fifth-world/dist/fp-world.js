// FP.world 1.0.0 · 20261226-fifth-world · 生成文件，修改请从 src/ 重建。
// —— src/story.js ——
// 《复线》场内可见文本。章节下标固定为 0…7。原件编号见 docs/STORY.md。
(function (root) {
  'use strict';
  const fp = root.FP ??= {};
  const w = fp.world ??= {};

  w.story = {
    title: '第五条公设',
    subtitle: 'THE FIFTH POSTULATE',
    caseTitle: '复线',
    facility: '回水岭地线实验站',
    player: '受托办理销站交接的外勤复测员',
    opening: '井口接应员在一张新纸上写下你的名字。他不用站里的旧表。今天要复测这座废站，决定怎样交出原卷。卷首夹着秦苹的来信。\n「请把我第二天出来的时间，接在头一天进去的那一行。」',
    inscription: [
      '从任一点到任一点，可作直线段。',
      '一段有限的直线，可沿直线连续延长。',
      '任取圆心与半径，可作圆。',
      '凡直角，彼此相等。'
    ],
    scar: '第五行让人一凿一凿剔到了字底。槽里搁着半截扁铅笔，两头都削过。',
    relay: {
      arrival:'柜后的门通向旧传印间。油盘里浸着两只铜套。机心送出来的空表，四个角上各撕了一道口子。',
      title:'空表背面 · 试车字样',
      text:'正面只有四只对得严严的角印。\n\n翻到背面，铅笔写着「试车时，随手写个字。再拿到另一头去，看它反不反。」\n\n下面先写了个「人」。有人嫌它左右太像，划掉，改成了「我」。'
    },
    chapters: [
      {
        title: '正常的世界',
        place: '入口校线厅',
        arrival: '水印齐腰。有人把历年的水位线描得很细，每条线尽头都写了一个小小的「平」。',
        cleared: '这段短线验过了。记录纸上，给偏差留的格子比给读数留的还宽。',
        transition: '过了帘子，贴墙的木踢脚板一段比一段新。',
        artifact: {
          title: '销站委托单',
          text: '2024 年 11 月 6 日。回水岭末次交接。可封井留卷，或开卷撤站。申请留点须另附三样原件，查针、查人、查图各一。秦苹的异议随卷走，哪一路都不许抽掉。'
        },
        secret: {
          title: '石工结算联',
          text: '1976 年。剔去门额第五行，留槽搁笔。工钱照刻字计。赵秉直批「上回让人照碑把记录改了。以后先交底稿，再发样图。」'
        }
      },
      {
        title: '第五面墙',
        place: '直角工间',
        arrival: '木拐尺拴在一根长链上。链子拖过的地方，地砖磨出了一道亮痕。',
        cleared: '五处墙角都合这把尺。工间的验收图画到第四处，用浆糊续了一条纸。',
        transition: '接纸的地方签了个名字。秦苹。她在这里做过巡尺工。',
        artifact: {
          title: '退件签',
          text: '头一次退回，叫换把尺。第二次退回，叫换个人。第三次秦苹把两把尺连同两个检验员一起借了来。背面批了两个字，「加纸」。'
        },
        secret: {
          title: '拐尺的纸套',
          text: '试印的通行牌拿来包了尺。环班打一孔，量周廊打两孔。秦苹写「戴了手套也摸得出。孔打在字旁边，别打在字上。」'
        }
      },
      {
        title: '不可靠的指南针',
        place: '三角回路陀螺室',
        arrival: '柜门上还看得出「指南针」三个字。下头贴着舒宜的更正条，「游针，不寻北。借去找路的请送还。」',
        cleared: '同一个起点，针尖在记录纸上压出了两个窝。旧纸上也有，一直透到第三张。',
        transition: '一卷针迹摊在灯下。纸的两面都写了字，两个人各写一面。',
        artifact: {
          title: '针迹卷的两面',
          text: '赵秉直写「给我一条没走过的回路。我先封好预报，你们走。」舒宜在背面回他「可以。针我从院里另借。你那两只昨晚睡在同一个箱子里。」'
        },
        secret: {
          title: '双针复验联',
          text: '外检组，1994 年 10 月 28 日。院针、站针进洞前后均过台检。洞内互换针架，沿同一三角反向绕行，两针偏向均随之反转。附两卷原迹。这个结果只管试过的路。'
        }
      },
      {
        title: '永不相遇',
        place: '三列轨道平行实验场',
        arrival: '轨旁积了一堆拆下来的灯座。发料单上，安装地点一律写着「再往前一节」。',
        cleared: '验收表的末栏原印着「相交处」。有人划掉它，写上「最后一次观测处」。',
        transition: '两枚瓷牌挂在档案室门边，正面都是七。一枚磕在门上，另一枚也跟着响。',
        artifact: {
          title: '工期追加单',
          text: '接长一次，测完拆回。又接长一次，又拆回。第三次舒宜把经费栏空着，夹了一张便笺。「再批一段，我也只能多签一段。」'
        },
        secret: {
          title: '移机小票',
          text: '旧值房迁至井口。话机、台历、搪瓷杯各一，已收。量周廊来的传声铜管，长度不够，留在原墙。1994 年 11 月 2 日。'
        }
      },
      {
        title: '无限档案馆',
        place: '分格档案库',
        arrival: '每排柜子尽头都挂着本排的平面图。每张图上，你站的地方都画着一颗钉子。',
        cleared: '1994 年 11 月 6 日。清场借了设备表，同号只抄一格。整张表上只有一个「七」。21 时 07 分，贺春水交牌。旁边盖了「全清」。',
        transition: '21 时 12 分，井闸落锁。夹在总表后面的是早班收条，日期晚了一天。',
        artifact: {
          title: '临时抄表令',
          text: '1994 年 11 月 6 日。清场暂借环内设备表，同号并一格。赵秉直签。下边有人用指甲掐了一排小月牙，正好掐在原来该填姓名的地方。'
        },
        secret: {
          title: '两张领牌底联',
          text: '11 月 6 日，测工队留底。20 时 27 分，贺春水领环七，单孔。20 时 31 分，秦苹领廊七，双孔。两人各有亲签。背面的当晚交牌栏，只有贺春水签过。'
        }
      },
      {
        title: '世界的边缘',
        place: '量周廊',
        arrival: '一只搪瓷饭盒垫在传声铜管下面。盒底朝上，中间凹下去一块，大小正合管口。',
        cleared: '早班收条写着「11 月 7 日，6 时 05 分，开闸，从里面接出秦苹。收双孔牌一面。」',
        transition: '她活着回了家。后来站里请她说明，为什么夜里又进了一次洞。',
        artifact: {
          title: '饭盒里的复写纸',
          text: '秦苹的陈述副本。「我隔一阵敲几下，敲完把耳朵贴上去。后来听见很轻的一声，我问了两遍谁在那里。把饭盒盖一掀，又响了一声。是盒扣。」'
        },
        secret: {
          title: '旧值房财物清单',
          text: '11 月 7 日。空屋一间。窗扣完好。墙上伸出铜管一截。管口放着半杯茶，茶面落了白灰。早班在「接听人」一栏画了一条直线。'
        }
      },
      {
        title: '另一种直线',
        place: '双投影制图区',
        arrival: '两张图钉在透光板上。路的形状差得很远，连修补过的针眼却都能找到对应。',
        cleared: '两张图都标了两处工位。贴着装订线的两个小字露了出来。环七，旁边画着单孔牌。廊七，旁边画着双孔牌。',
        transition: '清场总表抄走了「七」。现在去看看，究竟哪两处允许合在一起。',
        artifact: {
          title: '晒图退补单',
          text: '吕棠退回清样。「图框里少了两个小字。纸不够，宁可把我的名字裁掉。」重晒栏空白。退件章是 11 月 7 日。'
        },
        secret: {
          title: '并号图覆片',
          text: '吕棠签发的透明覆片。两枚配对箭头只连交接环的前、后口。止线外，廊七另有独立的钉孔。下沿印着「只供环内设备登记。人员逐名另记。」'
        }
      },
      {
        title: '第五条公设',
        place: '封存交接室',
        arrival: '交接台的抽屉从两头都能拉开。抽屉底下，铅笔滚来滚去，总在同一道缝里停住。',
        cleared: '环七两口相通，廊七另列。调查结语拿「全清」章算作秦苹也出过井，才有了「再次进洞」这一行。签名的是贺春水。秦苹第一次出井的凭据呢？',
        transition: '你把来信摊在交接台上。秦苹只改了一处。她把两行之间那道横线轻轻擦断了。',
        artifact: {
          title: '调查结语与附签',
          text: '「据 21 时 07 分全清章，秦苹其后自行返洞。」次页附签，「我认得贺春水的字。他写的是自己的名字。请找找我的。」'
        },
        secret: {
          title: '旧表背面的试印',
          text: '一格里套着两格，左边收领牌人签名，右边收退牌人签名。赵秉直在两格上都写了自己的名字，试笔的日期在停站以后。纸边打了两个孔。'
        }
      }
    ],
    disposition: '三种处置都附秦苹的异议。针迹、底联和覆片是申请保留复测线的附件。',
    addendum: {
      title: '复核附页 · 复线',
      caption: '另纸接录。原表不动。',
      former: '七　　11 月 6 日　21:07　贺春水交牌　　全清',
      source: '11 月 7 日　06:05　闸内接出秦苹，收双孔牌一面。',
      he: '贺春水　11 月 6 日 21:07 交牌。清场总表有签名。',
      qin: '秦苹　11 月 6 日入井，自述，时刻未记。接 11 月 7 日 06:05，闸内接出，见早班收条。',
      stub: '底联补记　20:27 贺春水领环七，20:31 秦苹领廊七。两笔只记领牌。',
      map: '覆片补记　并号箭头只连环内两口，廊七另列。人员逐名登记。',
      blank: '秦苹首次退场凭据　　未见',
      last: '你把笔停在「未见」下面。那枚「全清」章，留在了旧纸上。'
    },
    witnessRequires: [2, 4, 6],
    evidence: [
      {
        chapter: 2,
        title: '双针复验联',
        observed: '两套针架互换后，绕行反向，两针的偏向都跟着反转。',
        limit: '削弱了单针失准的解释。共同的装置误差仍可能存在，也看不出谁曾出井。',
        reason: '有独立对照，值得留下现场再测。'
      },
      {
        chapter: 4,
        title: '两张领牌底联',
        observed: '两名领牌人，两次签领。底联所载当晚交牌只有一次。',
        limit: '领牌不等于进井。缺一笔交牌也无法排除漏记或另路退出。',
        reason: '有具体的人和时刻可查，清场总表须逐人重核。'
      },
      {
        chapter: 6,
        title: '并号图覆片',
        observed: '原图只配对交接环的两口，廊七另列。人员登记另有要求。',
        limit: '图上规定了可并的范围，单凭图无法还原那晚每个人的行程。',
        reason: '重查时可以按原界线分开两个工位。'
      }
    ],
    endings: [
      {
        id: 'seal',
        label: '封井留卷',
        cost: '原卷和设备原位封存十年。异议登记在案，现场复核与公开查阅一并推迟。',
        text: '你把异议夹在总表上面。接应员合上井门，在封条上写下下一次开封的年份。\n秦苹收到一张新收据。收件名目是「更正申请一份」。她把它贴在旧回执旁，没盖住日期。'
      },
      {
        id: 'publish',
        label: '开卷撤站',
        cost: '公布原始测量和隐去姓名的工单副本。两名领牌人各用一个固定代号。原卷移交，旧装置拆走，原位对照无法重做。',
        text: '阅览室借来第二张长桌，才摊得下整卷纸。第一位读者要了张薄纸，把那个「全清」章下面的每一笔都描了出来。\n工人拔出三颗测钉，把它们装进同一只小信封。'
      },
      {
        id: 'witness',
        label: '留设复测点',
        cost: '保留一条复测线，下一季由两组人分开复核。你须回来带班，原卷在核对期间限阅。',
        text: '你把针迹、底联和覆片分装，申请复核「再次进洞」一项。新卷的结论栏还空着。\n开春，秦苹来认牌。她戴着手套摸了摸那两个孔，把牌递还给你。「这回你们几点出来？我给你们留饭。」'
      }
    ]
  };
})(globalThis);

// —— src/survey.js ——
// FP.world 的关卡测量尺。K = -1，交换点 {x,y} 在开圆盘中。
// 只服务于离线关卡与验收，不占用 FP.geometry。
(function (root) {
  'use strict';
  const world = (root.FP ??= {}).world ??= {};
  const { PI, sin, cos, tanh, atanh, sinh, cosh, asinh, acosh, atan2, sqrt, hypot, abs } = Math;
  const tau = 2 * PI;
  const point = (x, y) => ({x, y});
  const zero = Object.freeze(point(0, 0));
  const norm2 = a => a.x * a.x + a.y * a.y;
  const dot = (a,b) => a.x*b.x + a.y*b.y;
  const cross = (a,b) => a.x*b.y - a.y*b.x;
  const sub = (a,b) => point(a.x - b.x, a.y - b.y);
  const times = (a,n) => point(a.x*n, a.y*n);
  const mix = (a,b,t) => point(a.x + t*(b.x - a.x), a.y + t*(b.y - a.y));
  const polar = (angle,r=1) => point(cos(angle)*r,sin(angle)*r);
  const radial = (angle,length) => polar(angle,tanh(length/2));
  const arg = p => atan2(p.y, p.x);
  const wrap = angle => atan2(sin(angle),cos(angle));
  const mod = (i,n) => (i % n + n) % n;
  const inDisk = p => !!p && Number.isFinite(p.x) && Number.isFinite(p.y) && norm2(p) < 1;
  const disk = p => {
    if (!inDisk(p)) throw new RangeError('测点不在开单位圆盘内');
    return p;
  };
  function divide(x,y,u,v) {
    const r = u*u + v*v;
    return point((x*u+y*v)/r, (y*u-x*v)/r);
  }
  // z ↦ (z-a)/(1-conj(a)z)，在 a 处的微分没有旋转。
  function local(a,z) {
    return divide(z.x-a.x,z.y-a.y,1-dot(a,z),-cross(a,z));
  }
  function place(a,z) {
    return divide(z.x+a.x,z.y+a.y,1+dot(a,z),cross(a,z));
  }
  function distance(a,b) {
    disk(a); disk(b);
    return 2 * asinh(hypot(a.x-b.x,a.y-b.y)/sqrt((1-norm2(a))*(1-norm2(b))));
  }
  const bearing = (a,b) => arg(local(a,b));
  const turn = (a,b,c) => wrap(bearing(b,c)-bearing(b,a));
  // 解开原点处的局部框架。沿 a→b 的平移对世界图上的切向角加上此量。
  const transport = (a,b) => 2*atan2(-cross(a,b),1-dot(a,b));
  const advance = (p,yaw,d) => disk(place(p,radial(yaw,d)));
  function along(a,b,t) {
    if (t === 0) return a;
    if (t === 1) return b;
    return advance(a,bearing(a,b),distance(a,b)*t);
  }
  function trace(path) {
    let da=0, length=0;
    for(let i=1;i<path.length;i++) {
      da += transport(path[i-1],path[i]);
      length += distance(path[i-1],path[i]);
    }
    return {rotation:da, length};
  }
  function klein(p) { return times(disk(p),2/(1+norm2(p))); }
  function poincare(k) { return times(disk(k),1/(1+sqrt(1-norm2(k)))); }
  function projectOnLine(a,b,p) {
    const q=local(a,p), v=polar(bearing(a,b));
    // Fermi 坐标。s 是从 a 到垂足的有向长度，t 左正右负。
    return {s:atanh(2*dot(q,v)/(1+norm2(q))),t:asinh(2*cross(v,q)/(1-norm2(q)))};
  }
  function segmentDistance(a,b,p) {
    const {s,t}=projectOnLine(a,b,p);
    if(s<=0) return distance(a,p);
    if(s>=distance(a,b)) return distance(b,p);
    return abs(t);
  }
  function fermi(s,t) {
    const z=cosh(s)*cosh(t);
    return point(sinh(s)*cosh(t)/(z+1),sinh(t)/(z+1));
  }
  function readFermi(p) {
    return {s:atanh(klein(p).x),t:asinh(2*p.y/(1-norm2(p)))};
  }
  function shift(p,ds) {
    return place(point(tanh(ds/2),0),p);
  }
  function shiftPose(p,yaw,ds) {
    const c=tanh(ds/2);
    return {p:shift(p,ds),yaw:wrap(yaw-2*atan2(c*p.y,1+c*p.x))};
  }
  function reflect(a,b,p) {
    const q=local(a,p), e=polar(bearing(a,b));
    return place(a,sub(times(e,2*dot(q,e)),q));
  }
  function regular(n,radius,start=0) {
    return Array.from({length:n},(_,i)=>radial(start+tau*i/n,radius));
  }
  function regularTiling(p,q) {
    if(!Number.isInteger(p)||!Number.isInteger(q)||p<3||q<3||(p-2)*(q-2)<=4)
      throw new RangeError('需要有限顶点的双曲正镶嵌');
    const a=PI/p,b=PI/q;
    return {
      p,q,angle:tau/q, side:2*acosh(cos(a)/sin(b)),
      inradius:acosh(cos(b)/sin(a)),
      radius:acosh(1/Math.tan(a)/Math.tan(b)),
      area:(p-2)*PI-p*tau/q
    };
  }
  // 全部建筑轮廓按逆时针给出，Klein 弦的左侧即室内。
  function contains(poly,p,eps=2e-12) {
    if(!inDisk(p)) return false;
    const k=klein(p);
    for(let i=0;i<poly.length;i++) {
      const a=klein(poly[i]),b=klein(poly[(i+1)%poly.length]);
      if(cross(sub(b,a),sub(k,a)) < -eps) return false;
    }
    return true;
  }
  // 仅限凸简单多边形。自交线用 trace 的有向转角，不能取每个角的小角。
  function angleDefect(poly) {
    return (poly.length-2)*PI - poly.reduce((sum,p,i)=>
      sum+abs(turn(poly[mod(i-1,poly.length)],p,poly[(i+1)%poly.length])),0);
  }
  function deepFreeze(o) {
    if(o && typeof o==='object' && !Object.isFrozen(o)) {
      for(const v of Object.values(o)) deepFreeze(v);
      Object.freeze(o);
    }
    return o;
  }
  world.survey = Object.freeze({
    tau,point,zero,norm2,dot,cross,sub,times,mix,polar,radial,arg,wrap,mod,inDisk,
    local,place,distance,bearing,turn,transport,advance,along,trace,klein,poincare,
    projectOnLine,segmentDistance,fermi,readFermi,shift,shiftPose,reflect,
    regular,regularTiling,contains,angleDefect,deepFreeze
  });
})(globalThis);

// —— src/layout.js ——
// 现场测绘。所有房间按各自的局部庞加莱图给出，只有环缝使用连续等距识别。
// 渡门是显式场景切换，不声称八张底图可无缝拼成同一块 H²。
(function(root) {
  'use strict';
  const w=root.FP.world, m=w.survey, {chapters}=w.story;
  const {PI,sqrt,tan,sinh,log,abs,cos}=Math;
  const {point,zero,sub,local,place,along,bearing,advance,polar,radial,regular,regularTiling,klein,poincare,
    distance,reflect,fermi,mod,mix,tau}=m;
  const rooms={};
  const pentagon=regularTiling(5,4);
  const vertices=regular(5,pentagon.radius,-PI*.7);
  // 木作工印没有序号。即使从远处先看见末角，也不会直接读出这间屋的边数。
  const corners=['墨','尺','锯','刨','钉'];
  const names=['雨','渠','闸','井','砂'];
  const glyphs=[...'泉顶井针塔石霜林帆鸟山日灯桥线杆镜岸舟圆月板影夜'];
  const pegNames=[...'瓦石砂木灰'];
  const spoolNames=[...'麻桐灰铜瓷铁纸胶'];
  const chainR=log(2), link=3*PI/8;
  // 机械规格按实际展开长度结算。冲孔条只是等长节距的无数字表示。
  const chainLengths=[1,2,3,4,5,6,7,7].map(count=>link*count);
  const rings=[1,2,3].map(i=>({radius:i*chainR,length:tau*sinh(i*chainR)}));
  const pointOnBench=(s,t=0)=>place(point(0,.08),fermi(s,t));
  const bench={s:[-.75,-.21,.24,.73],pitch:.028,shift:point(0,.08),aperture:.009};
  const lampP=bench.s.map(s=>pointOnBench(s));
  const pins=[zero,polar(0,sqrt(tan(PI/24))),polar(PI/2,sqrt(tan(PI/24))),
    polar(PI,sqrt(tan(PI/12))),polar(3*PI/2,sqrt(tan(PI/12)))];
  const pinNames=['中座','小环 · 东','小环 · 北','大环 · 西','大环 · 南'];
  // 旧轨是 Klein 图上 x=1/2 的弦。端字为理想点的离散索引。
  const track={rim:[4,20],a:poincare(point(.5,-.5)),b:poincare(point(.5,.5)),baseline:.5,probe:.93,
    cup:poincare(point(.5,.5*tan(PI/6)))};
  // 用 Klein 图的极线关系放样。配准后两张图都只交换圆盘点。
  const railY=.54, fixtureX=.4;
  const drain=point(fixtureX+(-.5-railY)*(-fixtureX*railY/(1-railY*railY)),-.5);
  const rawHinges=[-.44,-.1,.16,fixtureX,.62].map(x=>point(x,railY));
  const drawing={a:poincare(point(-.64,railY)),b:poincare(point(.70,railY)),q:poincare(drain),
    hinges:rawHinges.map(poincare),studs:rawHinges.map(k=>poincare(mix(k,drain,.53)))};
  const rimR=1.0;
  const config={
    curvature:-1,up:'z',eye:.21,bodyRadius:.032,reach:.235,wallHeight:.56,
    pentagon,vertices,corners,gauges:[.84,1,1.16].map(k=>k*pentagon.side),
    bench,lampP,pins,pinNames,track,glyphs,names,chainR,link,chainLengths,rings,spoolNames,
    beaconStops:[[.812,.848,15/17,.915,.948],[.901,.917,.928,31/33,.959]],
    drawing,pegNames,period:2*rimR,halfPeriod:rimR,stripHalfSide:1.0,
    seals:['圆','方','三角'],collar:[point(.42,.15),point(-.31,.28),point(-.1,-.51)]
  };

  function cell(id,outline,center=zero) {
    return {id,outline,center,neighbors:[]};
  }
  function make(id,ch,title,cells,kind='main') {
    const room=rooms[id]={id,ch,title,kind,cells,walls:[],portals:[],objects:[],marks:[],
      spawn:{p:zero,yaw:PI/2},ceiling:config.wallHeight};
    return room;
  }
  function item(r,id,name,p,kind='device',cellId=r.cells[0].id,extra={}) {
    const o={id,name,p,kind,cell:cellId,reach:config.reach,...extra};
    r.objects.push(o);
    return o;
  }
  function line(r,a,b,style='inlay',extra={}) {
    r.marks.push({type:'geodesic',a,b,style,...extra});
  }
  function circle(r,center,radius,style='inlay') {
    r.marks.push({type:'circle',center,radius,style});
  }
  function wall(r,c,i,a,b,extra={}) {
    const o={id:'wall-'+r.walls.length,cell:c.id,side:i,a,b,material:'concrete',height:r.ceiling,...extra};
    r.walls.push(o);
    return o;
  }
  function closeRoom(r) {
    for(const c of r.cells) c.outline.forEach((p,i)=>wall(r,c,i,p,c.outline[(i+1)%c.outline.length]));
  }
  function edgePose(c,i,u=.5,inset=.128) {
    const p=along(c.outline[i],c.outline[(i+1)%c.outline.length],u);
    return {p:advance(p,bearing(p,c.center),inset),foot:p};
  }
  function port(r,id,name,c,i,to,gate='none',u=.5,returnId) {
    const {p,foot}=edgePose(c,i,u);
    const targetWall=r.walls.find(e=>e.cell===c.id&&e.side===i);
    if(!targetWall) throw new Error('渡门必须挂在实体边界上');
    const obj=item(r,id,name,p,'door',c.id,{gate,to});
    const h=.11/distance(targetWall.a,targetWall.b);
    const portal={id,kind:'transfer',cell:c.id,side:i,wall:targetWall.id,foot,
      a:along(targetWall.a,targetWall.b,u-h),b:along(targetWall.a,targetWall.b,u+h),to,gate};
    if(returnId) portal.returnId=returnId;
    r.portals.push(portal);
    return obj;
  }
  function note(r,c,i,u=.5) {
    item(r,'note',chapters[r.ch].artifact.title,edgePose(c,i,u).p,'artifact',c.id);
  }
  function fromSouth(r,c,inset=.27) {
    const p=edgePose(c,0,.5,inset).p;
    r.spawn={p,yaw:bearing(p,c.center)};
  }
  function hall(ch,n,radius,polygon) {
    const c=cell('floor',polygon??regular(n,radius,-PI/2-PI/n));
    const r=make('r'+ch,ch,chapters[ch].place,[c]);
    closeRoom(r);
    if(ch) port(r,'back','回程 · '+chapters[ch-1].place,c,0,'r'+(ch-1),'none',.5,'next');
    else item(r,'slab','门额 · 四行石刻',edgePose(c,0).p,'inscription');
    port(r,'next','去往 · '+chapters[ch+1].place,c,Math.floor(n/2),'r'+(ch+1),'clear');
    port(r,'hatch','暗门 · 夹层',c,ch===0?8:Math.floor(n*.75),'a'+ch,'secret');
    note(r,c,Math.floor(n*.25));
    fromSouth(r,c);
    return r;
  }

  {
    const r=hall(0,10,1.13);
    ['lamp','front','rear','target'].forEach((id,i)=>item(r,id,['灯座','前孔架','后孔架','接收靶'][i],lampP[i]));
    line(r,lampP[0],lampP[3],'scale');
    for(const i of [1,2]) line(r,pointOnBench(bench.s[i],-.15),pointOnBench(bench.s[i],.15));
    item(r,'knot','双绳扣',radial(PI/2,.48),'aux');
  }
  {
    const r=hall(1,5,0,vertices);
    fromSouth(r,r.cells[0],.18);
    r.spawn.yaw+=.38;
    item(r,'gauge','伸缩撑杆',zero);
    vertices.forEach((p,i)=>{
      item(r,'v'+i,'接角 · '+corners[i],advance(p,bearing(p,zero),.135),'pin');
      line(r,p,vertices[(i+1)%5],'scale');
    });
  }
  {
    const r=hall(2,12,1.82);
    pins.forEach((p,i)=>item(r,'pin'+i,pinNames[i],p,i?'pin':'device'));
    for(const [a,b,c] of [[0,1,2],[0,3,4]]) {
      line(r,pins[a],pins[b],'wire'); line(r,pins[b],pins[c],'wire'); line(r,pins[c],pins[a],'wire');
    }
    circle(r,zero,.155,'scale');
  }
  {
    const r=hall(3,14,1.91);
    const xs=['分流甲','分流乙','中护轨'];
    [-.58,.58,0].forEach((y,i)=>item(r,'lever'+i,xs[i],fermi(-.47,y)));
    item(r,'brake','旧轨验收闸',poincare(point(.5,0)));
    item(r,'cup','搪瓷接水杯',track.cup,'aux');
    line(r,poincare(point(.5,-.78)),poincare(point(.5,.78)),'scale');
    circle(r,zero,.13,'scale');
  }

  // {5,4} 的一片。反射共享边，实顶点处四格合一周。墙只按几何配对，
  // 不以「七」字、架号、路径字符串或固定邻接矩阵模拟同一性。
  function archive() {
    const ref=(i,p)=>reflect(vertices[i],vertices[(i+1)%5],p);
    const hub=cell('hub',vertices);
    const near=vertices.map((_,i)=>cell('n'+i,vertices.map(p=>ref(i,p)).reverse(),ref(i,zero)));
    const outer=vertices.map((_,i)=>{
      const copy=p=>ref(i,ref((i+1)%5,p));
      return cell('b'+i,vertices.map(copy),copy(zero));
    });
    const r=make('r4',4,chapters[4].place,[hub,...near,...outer]);
    const boundary=joinTiles(r);
    port(r,'back','回程 · '+chapters[3].place,near[0],boundary(near[0]),'r3','none',.5,'next');
    port(r,'next','去往 · '+chapters[5].place,near[2],boundary(near[2]),'r5','clear');
    port(r,'hatch','暗门 · 夹层',near[4],boundary(near[4]),'a4','secret');
    note(r,near[3],boundary(near[3]));
    item(r,'hub','总台 · 印痕图',zero,'device','hub');
    near.forEach((c,i)=>item(r,c.id,'近库 · '+names[i],c.center,'lever',c.id));
    outer.forEach((c,i)=>item(r,c.id,'七 · '+c.neighbors.map(id=>names[+id[1]]).sort().join('与'),c.center,'bin',c.id));
    fromSouth(r,hub,.29);
    return r;
  }
  // 按成对顶点认共边，只有一份墙体。两个镶嵌都沿共边中央开 0.31 的实体门洞。
  function joinTiles(r) {
    const unpaired=[];
    for(const c of r.cells) {
      c.outline.forEach((a,i)=>{
        const b=c.outline[(i+1)%c.outline.length];
        const j=unpaired.findIndex(s=>distance(s.a,b)<1e-8 && distance(s.b,a)<1e-8);
        if(j<0) { unpaired.push({a,b,c,i}); return; }
        const {c:other,i:oi}=unpaired.splice(j,1)[0];
        const t=.155/distance(a,b);
        const l=along(a,b,.5-t), h=along(a,b,.5+t), foot=along(a,b,.5);
        c.neighbors.push(other.id); other.neighbors.push(c.id);
        wall(r,c,i,a,l,{also:other.id}); wall(r,c,i,h,b,{also:other.id});
        r.portals.push({id:'aisle-'+c.id+'-'+other.id,kind:'aisle',cell:c.id,other:other.id,side:i,otherSide:oi,a:l,b:h,foot});
      });
    }
    for(const edge of unpaired) wall(r,edge.c,edge.i,edge.a,edge.b);
    return c=>r.walls.filter(e=>e.cell===c.id&&!e.also)
      .sort((e,f)=>distance(zero,along(f.a,f.b,.5))-distance(zero,along(e.a,e.b,.5)))[0].side;
  }
  archive();

  {
    const r=hall(5,32,2.62);
    item(r,'rack','井心 · 链架',zero);
    rings.forEach(({radius},i)=>{
      circle(r,zero,radius,'chain');
      item(r,'ring'+i,['内环','中环','外环'][i]+' · 量轮',radial(PI*.06,radius));
    });
    line(r,zero,radial(PI*.06,2.2),'scale');
    item(r,'beacon','延尺窥镜',radial(PI*.72,1.37),'aux');
  }
  {
    const r=hall(6,16,2.06);
    item(r,'ruler','直线图台',radial(PI*.87,.82));
    item(r,'comb','角尺图台',radial(.13*PI,.82));
    item(r,'joint','覆片桌',radial(-PI/2,.54));
    item(r,'film','透光板',radial(PI*.57,1.14),'aux');
    line(r,drawing.a,drawing.b,'scale');
  }
  {
    const b=config.stripHalfSide, L=config.halfPeriod;
    const c=cell('band',[fermi(-L,-b),fermi(L,-b),fermi(L,b),fermi(-L,b)]);
    const r=make('r7',7,chapters[7].place,[c]);
    r.quotient={type:'cyclic-translation',period:config.period,axis:'x',halfLength:L};
    for(const i of [0,2]) wall(r,c,i,c.outline[i],c.outline[(i+1)%4]);
    for(const sign of [-1,1]) {
      const id=sign<0?'minus':'plus';
      const a=fermi(sign*L,-b),d=fermi(sign*L,b);
      r.portals.push({id,kind:'identification',cell:c.id,other:c.id,side:sign<0?3:1,a,b:d,foot:fermi(sign*L,0),ds:-sign*config.period});
      item(r,id,sign<0?'后口 · 逆行':'前口 · 顺行',fermi(sign*(L-.15),0),'seam',c.id,{reach:.14});
      line(r,a,d,'seam');
    }
    port(r,'back','回程 · '+chapters[6].place,c,0,'r6','none',.2,'next');
    port(r,'spur','侧门 · 廊七',c,0,'spur','none',.64);
    port(r,'hatch','暗门 · 夹层',c,2,'a7','secret',.74);
    note(r,c,2,.26);
    item(r,'stamp','环七 · 初印与复印',fermi(0,.19));
    item(r,'desk','交接桌 · 双夹',fermi(.43,-.045));
    item(r,'counter','返程计',fermi(-.42,-.04),'aux');
    line(r,fermi(-L,0),fermi(L,0),'scale');
    r.spawn={p:fermi(-.27,-.22),yaw:1.02};
    const g=cell('spur',regular(7,.82,-PI/2-PI/7));
    const s=make('spur',7,'量周廊侧室 · 廊七',[g],'spur');
    closeRoom(s); fromSouth(s,g);
    port(s,'return','回交接环',g,0,'r7','none',.5,'spur');
    item(s,'foil','廊七 · 独立台',radial(PI/2,.26));
  }
  chapters.forEach((chapter,i)=>{
    const c=cell('vault',regular(6,.72,-PI/2-PI/6));
    const r=make('a'+i,i,['石工龛','纸套柜','台检柜','移机间','底联柜','旧值房','晒图室','试印龛'][i],[c],'vault');
    closeRoom(r); fromSouth(r,c);
    port(r,'return','回到 · '+chapter.place,c,0,'r'+i,'none',.5,'hatch');
    item(r,'record',chapter.secret.title,radial(PI/2,.21),'secret');
    line(r,radial(0,.45),radial(PI,.45),'scale');
  });
  // L15 支线。绕中央四个顶点各有五格。门洞取自几何，皮带跟着门洞走。
  {
    const a=rooms.a4;
    port(a,'drive','附间 · 传印间',a.cells[0],3,'relay');
    const square=regularTiling(4,5),base=regular(4,square.radius,-3*PI/4);
    const sides=[0,1,2,3],labels={C:'机心'};
    const around=['东南','东北','西北','西南'];
    const tile=(id,word)=>{
      const act=p=>word.reduce((v,i)=>reflect(base[i],base[(i+1)%4],v),p);
      const outline=base.map(act);
      return cell(id,word.length%2?outline.reverse():outline,act(zero));
    };
    const near=sides.map(i=>tile('S'+i,[i]));
    const outside=sides.flatMap(i=>{
      const j=(i+1)%4;
      labels['S'+i]=['南轮','东轮','北轮','西轮'][i];
      labels['A'+i]=around[i]+'甲';labels['B'+i]=around[i]+'乙';
      return [tile('A'+i,[j,i]),tile('B'+i,[i,j])];
    });
    const r=make('relay',4,'传印间',[...near,tile('C',[]),...outside],'annex');
    const boundary=joinTiles(r),exit=boundary(near[0]);
    const links=r.portals.map(u=>[u.cell,u.other].sort());
    const loops=sides.map(i=>['C','S'+i,'A'+i,'B'+i,'S'+((i+1)%4)]);
    if(links.length!==16||loops.some(loop=>loop.some((id,i)=>!links.some(pair=>
      pair.includes(id)&&pair.includes(loop[(i+1)%5]))))) throw new Error('传印间五轮回路没有合拢');
    r.annex={id:'L15',square,labels,around,links,loops};
    for(const c of r.cells) item(r,c.id,labels[c.id],c.center,'drive',c.id);
    for(const [i,[u,v]] of links.entries()) {
      const center=id=>r.cells.find(t=>t.id===id).center;
      // 每一段都在自己的格内，到真实门槛上续接另一半。
      const {foot}=r.portals[i];
      line(r,center(u),foot,'belt',{link:i});
      line(r,foot,center(v),'belt',{link:i});
    }
    port(r,'return','回到 · 底联柜',near[0],exit,'a4','none',.5,'drive');
    const start=edgePose(near[0],exit,.5,.23);
    r.spawn={p:start.p,yaw:bearing(start.p,near[0].center)};
  }
  w.config=m.deepFreeze(config);
  w.rooms=m.deepFreeze(rooms);
  w.story=m.deepFreeze(w.story);
})(globalThis);

// —— src/instruments.js ——
// 仪表只依赖实物参数与可见状态。判定基于测量，显示保留的小数从不回写。
(function(root) {
  'use strict';
  const w=root.FP.world,m=w.survey,c=w.config;
  const {PI,sin,cos,cosh,tanh,atanh,abs,max,min}=Math;
  const {point,distance,along,advance,bearing,wrap,turn,trace,radial,polar,
    mod,place,fermi,klein,projectOnLine,zero,dot,cross}=m;
  const TICK=PI/12;
  function bench(p) {
    if(![p.front,p.rear].every(k=>Number.isInteger(k)&&abs(k)<=4))
      throw new RangeError('孔架超出机械止挡');
    const {s,pitch,shift,aperture}=c.bench;
    const pts=s.map((x,i)=>fermi(x,i===1?p.front*pitch:i===2?p.rear*pitch:0));
    const [a,b]=pts.map(klein);
    const slope=(b.y-a.y)/(b.x-a.x);
    const offsetAt=x=>atanh((a.y+slope*(tanh(x)-a.x))*cosh(x));
    const rear=offsetAt(s[2])-p.rear*pitch, target=offsetAt(s[3]);
    const hit=place(shift,fermi(s[3],offsetAt(s[3])));
    const rearHit=place(shift,fermi(s[2],offsetAt(s[2])));
    const blocked=abs(rear)>=aperture;
    const knot=place(shift,fermi((s[3]+s[0])/2+p.knot*.08,0));
    const left=distance(c.lampP[0],knot), right=distance(knot,c.lampP[3]);
    return {pins:pts.map(pt=>place(shift,pt)),rear,target,hit,rearHit,blocked,knot,left,right,
      ok:!blocked&&abs(target)<aperture,centered:abs(left-right)<.016};
  }
  function wire(path,gauge,star=false) {
    const pts=path.map(id=>c.vertices[id]);
    const length=star?distance(c.vertices[0],c.vertices[2]):c.gauges[gauge];
    const turns=[], lengths=[];
    const closed=path.length>=2&&path[0]===path[path.length-1];
    for(let i=1;i<pts.length;i++) lengths.push(distance(pts[i-1],pts[i]));
    const base=closed?pts.slice(0,-1):pts;
    for(let i=closed?0:1;i<(closed?base.length:base.length-1);i++) {
      const a=base[mod(i-1,base.length)],b=base[i],z=base[(i+1)%base.length];
      turns.push(wrap(turn(a,b,z)-PI));
    }
    const distinct=new Set(closed?path.slice(0,-1):path);
    const rightShape=turns.every(d=>star?abs(wrap(d-turns[0]))<.012:abs(abs(d)-PI/2)<.012);
    const oneSide=turns.every(d=>Math.sign(d)===Math.sign(turns[0]));
    const fits=lengths.every(d=>abs(d-length)<.012);
    const simplePins=distinct.size===base.length;
    const valid=fits&&rightShape&&oneSide&&simplePins;
    return {length,turns,lengths,closed,fits,rightShape,oneSide,simplePins,
      valid,ok:closed&&valid&&distinct.size===c.vertices.length,...rotationInfo(pts)};
  }
  function rotationInfo(pts) {
    const stats=trace(pts);
    return {travel:stats.length,rotation:stats.rotation};
  }
  function loop(ids) {
    const points=ids.map(i=>c.pins[i]);
    const {rotation,length}=trace(points);
    return {ids:[...ids],rotation,length,ticks:rotation/TICK,ring:ids[1]<=2?'小':'大'};
  }
  function gyro(p) {
    const closedTriangle=ids=>ids.length===4&&ids[0]===0&&ids[3]===0&&
      [1,2,3,4].includes(ids[1])&&[1,2,3,4].includes(ids[2])&&ids[1]!==ids[2]&&
      (ids[1]<=2)===(ids[2]<=2);
    const loops=p.loops.map(loop), checks=p.checks.map(loop);
    const rotation=loops.reduce((a,x)=>a+x.rotation,0);
    const both=new Set(loops.map(x=>x.ring)).size===2;
    const ok=p.loops.every(closedTriangle)&&loops.length<=3&&both&&abs(wrap(rotation-TICK))<.035;
    const reversed=checks.length===2&&p.checks.every(closedTriangle)&&checks[0].ring===checks[1].ring&&
      abs(wrap(checks[0].rotation+checks[1].rotation))<.035;
    return {loops,checks,rotation,both,ticks:rotation/TICK,ok,reversed};
  }
  function rail(index) {
    if(!Number.isInteger(index)) throw new RangeError('手柄必须落在刻度上');
    index=mod(index,24);
    const {a,b,baseline,rim,probe,cup}=c.track;
    const angle=index*TICK;
    const ends=[index,mod(index+12,24)];
    const shared=ends.find(t=>rim.includes(t));
    const type=shared!==undefined?'limit':(abs(cos(angle))>baseline?'cross':'ultra');
    const d1=abs(projectOnLine(a,b,radial(angle,probe)).t);
    const d2=abs(projectOnLine(a,b,radial(angle+PI,probe)).t);
    const miss=projectOnLine(zero,radial(angle,.5),cup).t;
    return {index,angle,ends,shared:shared??null,type,d1,d2,miss};
  }
  function tracks(p) {
    const [a,b,h]=p.hand.map(rail), cup=rail(p.cup);
    const split=a.type==='limit'&&b.type==='limit'&&a.shared!==b.shared;
    const guard=h.type==='ultra'&&abs(h.d1-h.d2)<.012;
    return {arms:[a,b,h],cup,split,guard,ok:split&&guard,fills:abs(cup.miss)<.012};
  }
  // 取同侧的两枚内角印。过总站和垂足的测地线截分流轨与旧轨。
  function crosscut(p) {
    const r=tracks(p);
    if(!r.ok) return null;
    const foot=m.poincare(point(c.track.baseline,0));
    return r.arms.slice(0,2).map(a=>{
      const end=radial(a.shared*TICK,.35);
      const sameSide=end.y>0?c.track.b:c.track.a;
      const alpha=abs(turn(foot,zero,end)), beta=abs(turn(zero,foot,sameSide));
      return {alpha,beta,gap:PI-alpha-beta,glyph:c.glyphs[a.shared],foot,end};
    });
  }
  // 沿一条有向射线量到旧轨的带符号垂距。把理想端的系数用符号索引定为零，
  // 避免 cos(π/3) 的舍入误差被 e^s 放大，更不靠像素距离判断是否相交。
  function extendRail(index,s) {
    if(!Number.isInteger(index)||!Number.isFinite(s)||s<0||s>8)
      throw new RangeError('延长镜需要一个端字和 0 至 8 的有限标距');
    index=mod(index,24);
    const {baseline:h,rim}=c.track,angle=index*TICK;
    const u=rim.includes(index)?h:rim.includes(mod(index+12,24))?-h:cos(angle);
    const delta=(h-u)*Math.exp(s)+(h+u)*Math.exp(-s);
    const gap=Math.asinh(delta/(2*Math.sqrt(1-h*h)));
    const foot=m.poincare(point(h,(1-h*h)*sin(angle)*tanh(s)/(1-h*u*tanh(s))));
    return {index,glyph:c.glyphs[index],angle,s,p:radial(angle,s),foot,gap,
      meet:u>h?'finite':u===h?'ideal':'apart',cutAt:u>h?atanh(h/u):null};
  }
  // 井心两根杆的分离。k 是纸上比较底片的高斯曲率，场内始终取 -1。
  function spread(radius,angle,k=-1) {
    if(![radius,angle,k].every(Number.isFinite)||radius<0||radius>8||angle<0||angle>PI||k< -4||k>0)
      throw new RangeError('试片支持半径 0 至 8，夹角 0 至 π，曲率 −4 至 0');
    const a=Math.sqrt(-k);
    const jacobi=r=>a?Math.sinh(a*r)/a:r;
    const width=jacobi(radius), half=width*sin(angle/2);
    return {radius,angle,k,width,arc:angle*width,
      chord:a?2*Math.asinh(a*half)/a:2*half,
      circumference:2*PI*width,area:4*PI*jacobi(radius/2)**2};
  }
  function stains(p) {
    const {cells}=w.rooms.r4;
    const neighbors=c.names.map((_,i)=>cells.find(x=>x.id==='b'+i).neighbors.map(n=>+n.slice(1)));
    const flags=neighbors.map(pair=>pair.reduce((v,index)=>v!==p.levers[index],false));
    const count=flags.filter(Boolean).length;
    const shared=neighbors.findIndex(list=>list.includes(c.names.indexOf('渠'))&&list.includes(c.names.indexOf('闸')));
    const ok=count===flags.length-1&&!flags[shared];
    return {neighbors,flags,count,shared,ok};
  }
  function chains(p) {
    const held=p.loc.indexOf(3);
    const rings=c.rings.map((ring,i)=>{
      const ids=c.chainLengths.map((_,j)=>j).filter(j=>p.loc[j]===i);
      const total=ids.reduce((d,j)=>d+c.chainLengths[j],0);
      const slack=ring.length-total;
      return {ids,total,slack,ok:abs(slack)<.04*c.link};
    });
    const stage=p.stage??0;
    const radius=2*atanh(c.beaconStops[stage][p.beacon]);
    const extension=radius-(3+stage)*c.chainR;
    return {held,rings,radius,extension,extended:abs(extension-c.chainR)<.016,
      ok:rings.every(r=>r.ok)&&p.loc.every(n=>n>=0&&n<3)};
  }
  function rotate(p,angle,flip=false) {
    const x=p.x,y=flip?-p.y:p.y;
    return point(x*cos(angle)-y*sin(angle),x*sin(angle)+y*cos(angle));
  }
  function print(p) {
    const {a,b,q,hinges,studs}=c.drawing;
    const h=hinges[p.hinge],s=studs[p.stud];
    const angle=abs(turn(a,h,s)),corner=angle-PI/2;
    const bend=PI-abs(turn(h,s,q));
    const onBeam=abs(projectOnLine(a,b,h).t)<.005&&distance(a,h)+distance(h,b)<distance(a,b)+.005;
    const overlay=c.collar.map(v=>rotate(rotate(v,PI/2,true),p.quarter*PI/2,p.flip));
    const residual=max(...overlay.map((v,i)=>distance(v,c.collar[i])));
    const mirrored=cross(m.sub(overlay[1],overlay[0]),m.sub(overlay[2],overlay[0]))*
      cross(m.sub(c.collar[1],c.collar[0]),m.sub(c.collar[2],c.collar[0]))<0;
    return {h,s,angle,corner,bend,onBeam,overlay,residual,mirrored,
      ok:onBeam&&abs(corner)<.012&&bend<.012,aligned:residual<.018};
  }
  function slips(p) {
    const source=[p.stamp,p.copy?.mark??null,p.foil];
    // 纸夹在装入后转过几个槽位。桌面只认印面，槽序不能充当固定答案。
    const offset=mod((p.stamp??0)+2*(p.foil??0)+(p.copy?Math.sign(p.copy.wind-p.base):0),3);
    const marks=source.map((_,i)=>source[mod(i+offset,3)]);
    const pair=marks.filter((_,i)=>i!==p.single);
    const ready=p.copy!==null&&p.checked===true&&marks.every(n=>[0,1,2].includes(n))&&
      Number.isSafeInteger(p.base)&&Number.isSafeInteger(p.copy.wind)&&p.copy.wind!==p.base&&
      p.stamp===p.copy.mark&&p.stamp!==p.foil;
    const ok=ready&&pair.length===2&&pair[0]===pair[1]&&marks[p.single]!==pair[0];
    return {marks,ready,ok};
  }
  // net 说明哪张纸在计数。走道累计数、初印相对数和返程相对数有不同的原点。
  function crossing(p,{wind,done,opened},direction) {
    if(direction!==1&&direction!==-1) throw new RangeError('只读一次越缝的方向');
    const passage=direction>0?'前口出，后口进。':'后口出，前口进。';
    const tell=(basis,net,note)=>({basis,net,text:passage+note});
    if(done) {
      if(opened) return tell('walk',wind,'返程纸已验过。');
      if(p.reverseBase===null) return tell('walk',wind,'领了返程纸，走过的圈才记在纸上。');
      const net=wind-p.reverseBase;
      const note=net===0?'两次方向抵消了。':net*(p.copy.wind-p.base)<0?'回返程计验纸。':'同复印时的方向一样。';
      return tell('reverse',net,'返程纸净过缝 '+net+'。'+note);
    }
    if(p.stamp===null) return tell('walk',wind,'打过初印，走过的圈才记在纸上。');
    if(p.copy) return tell('copy',p.copy.wind-p.base,'取下的绕行复印还在，记的是取纸时的方向。');
    const net=wind-p.base;
    return tell('stamp',net,'初印后净过缝 '+net+'。'+(net===0?'两次方向抵消了。':'沿中线去环七看看原来的印。眼前这个口通回原路。'));
  }
  w.instruments=Object.freeze({TICK,bench,wire,gyro,loop,rail,tracks,crosscut,extendRail,spread,stains,chains,print,slips,crossing,rotate});
})(globalThis);

// —— src/jobs.js ——
// 前两级提示保留推理，末级给出一条可操作的恢复路线。可随时回看。
(function(root) {
  'use strict';
  const w=root.FP.world;
  w.jobs=w.survey.deepFreeze([
    {
      name:'第一束光',goal:'调两座孔架，让一束直光穿过后孔，落到靶心。到接收靶验光。',
      observe:'前孔管灯头，后孔只遮光。靶纸保留延长线的落点，即使后孔遮住了光也看得见。',
      hints:['试挪一齿，再看靶纸和后孔各变了什么。','先看靶纸，把前孔调到延长线过靶心。再去后孔接住它。','从复位开始，前孔升两齿，后孔降三齿，去接收靶按验光片。'],
      side:'灯座抽屉有把双绳扣。沿钢线挪动它，直到绳的两头一样长，再扣紧。',
      sideHints:['去双绳扣，读哪一边的绳绷得更紧。','哪边绳长，就向那边挪。','复位后的扣子靠灯。朝接收靶移动两齿，扣紧。']
    },
    {
      name:'借一把拐尺',goal:'用同档撑杆沿墙铺一整圈线。每到一角朝同侧直转，压遍所有角，再接回起点。',
      observe:'先去角缝比一比。挂线后可去别处查看，只有压角才会放线。第一次跨角不合就去中间换档。',
      hints:['带尺贴邻墙比长短。两个接角之间要走最直的一段。','沿墙压完四跨，再检查你脚下的字。它和起头压的字一样吗？','复位后把撑杆调到中档。按墨、尺、锯、刨、钉、墨接线，反过来也行。'],
      side:'把撑杆换成备用的长绳。每跨都要同样长，不许沿墙走。再次把所有接角连成闭线。',
      sideHints:['绳可以从中间跨过自己。','跳过紧挨着的角，按同一方向继续。','在撑杆处取长绳，依次压墨、锯、钉、尺、刨，最后回墨。']
    },
    {
      name:'借来的游针',goal:'大、小两环都要留印。纸上最多三圈，满不满都行。让针停在起线逆时针一格，然后在中座验纸。',
      observe:'从中座提针，按同一环的两个外托，再回中座。沿铁轨搬运时不用拧针。每圈都可读出偏向。换纸不限次。',
      hints:['沿一个环绕一圈，再倒着绕一圈。记下两次偏向。','大环偏两格，小环偏一格。要一格净偏转，可以让它们往两边使劲。','换纸后走中、东、北、中。再提针走中、南、西、中，验纸。'],
      side:'复验联要求换一把针，在同一块三角地上留下两幅反向、一合便归零的针迹。',
      sideHints:['回座处再提一次针。沿一条辐条来回，纸上没有三角印。','在同一个环换一下经过两只外托的次序。','走中、东、北、中，再走中、北、东、中。回中座核对双针。']
    },
    {
      name:'让出另一端',goal:'两条分流轨各接旧轨不同的远端，不能撞轨。护轨两端都要避开旧轨，等程两脚到旧轨一样远。',
      observe:'转柄一齿，直轨两端各走一个字。延长镜把直轨画成弦。只有圆周共字，才是只在远端相接。看两脚的读数，最后拉旧轨验收闸。',
      hints:['旧轨两头叫塔、月。先找能单独共用其中一字的分流轨。','护轨的弦也不能穿过旧轨。让两只测脚一齐离开旧轨，试找两边垂距相同的档。','甲乙可互换。两副分流端印调成塔镜与帆月，护轨调成霜舟，拉验收闸。'],
      side:'迁走的值房留下了一只杯子。用总站引出的短水管穿过杯心，容许它与旧轨相交。',
      sideHints:['去接水杯旁转小管，留意杯心落在管线的哪一侧。','小管从总站出发，指向图纸右上方的杯子。','短管两端调到井线，试着放水。']
    },
    {
      name:'五道骑缝印',goal:'压出四道印。只让渠、闸两库都直接相通的那一座「七」留白，在那座背架装订。',
      observe:'每座近库都管两道门。扳一下，两座相邻背架一同翻面。已经有印的再翻就空了。总台能看全卷。',
      hints:['背架门上的两道划痕分别来自哪间近库？别靠漆着的七字认路。','试着不碰渠和闸。剩下的把手里，挑两把互不争用同一架的。','初始全空。扳雨、井，各一次。到渠与闸之间的七号背架装订。'],
      side:'在总台领一张拓纸。沿留白架所对的那一个墙角绕回总台，四格都要走过，别越到别的角去。',
      sideHints:['以总台为一格。角的两边各有一个门，背后还有一格。','带纸依次经过一个近库、空架、另一个近库，回总台。走错可原路退一步。','从总台领纸，走渠、渠闸之间的七、闸、总台。最后在总台核拓。']
    },
    {
      name:'借短了的链',goal:'从井心逐卷抱链，把三圈都接满。每卷只能整挂，八卷都要用上。回链架封口。',
      observe:'相邻水尺隔着同样长的一杆。去量轮看空尺和缺口。先猜外环，再放尺看看。取错能退回，已经挂上的也能拆。',
      hints:['先走到每圈的量轮，看看把杆长加一倍时链长有没有跟着加一倍。','内、中、外三圈各要四、十、二十一孔。试先给内圈留一整卷。','内挂铜，中挂灰和纸，其余五卷全挂外环。别忘了回链架封口。'],
      side:'窥镜纸上有三根等长的杆。先猜再试放，给第四、第五根各找一个灯位。齿条翻面后档位会换。',
      sideHints:['靠外的杆在纸上显得更短。放杆前，先估一估下一截占多宽。','先试放一杆。灯比杆头靠里就往外推，反之朝里。换齿条后重新看。','按复位状态，第四杆从最外档退两格后试放，第五杆从最里档进三格后试放。']
    },
    {
      name:'没有弯头的水管',goal:'从上梁选一只铰座，垂直引出支管。支管要直穿一枚支钉，通到下方排水口。到覆片桌压合。',
      observe:'直线图台可换铰座，看支钉处折不折。角尺图台可换支钉，看铰座的切线合不合拐尺。两台画的是同一条管。',
      hints:['先在直线图上把三点连直。换图后弯起来的线仍可能是一条直管。','看角尺台的局部梳齿。尝试另一组直通的铰座和钉，观察角差往哪边走。','在直线图选从左第四座，角尺图选木钉。两处都合上后到覆片桌压合。'],
      side:'透光板的覆片可以翻面和转四分之一圈。让三种不同的钉眼各归各位，再揭开装订线。',
      sideHints:['先沿着圆、方、三角绕读底图。再照样绕读覆片。','次序颠倒就翻面。次序一致了再转。','复位状态下先翻面，再逆时针转一次。确认三孔重合后揭片。']
    },
    {
      name:'同号的两只抽屉',goal:'环七打初印，净绕行后回原台复印。去侧室廊七留一枚可区分的印并核实。按工位归档，让双夹只合并同一台的两次采样。',
      observe:'环道两口接通。前后口都能过，原路退回会抵消。重打初印会换掉环七的纸。廊七可单独重印。装入双夹后纸序会变。',
      hints:['给两座台各选一种容易辨认的形状。环七复印要认那枚旧印，不要再敲一次。','穿过一个口子后沿环道继续走，直接回环七取复印。检查廊七，桌上只按拓片分组。','环七印圆，走前口并跨缝，回环七复印。侧门进廊七，印方并核实，回来把方印单列。'],
      side:'在返程计领一张底纸。以归档那张复印的方向为准，反向净绕至少一圈，回同一计座。',
      sideHints:['返程计记得归档复印的方向。领纸前的行走不算。','前口和后口给相反的记号。折回同一条缝会把记号擦掉。','如果先前用前口取复印，这次从返程计领纸，过后口，回返程计验收。先前用后口则反之。']
    }
  ]);
})(globalThis);

// —— src/puzzles-a.js ——
// 关卡 0–3。每个机关提供初态、当前动作、状态转移与玩家可读仪表。
// act 仅由 runtime 在核实距离、房间、动作可用性之后调用。
(function(root) {
  'use strict';
  const w=root.FP.world, m=w.survey, c=w.config, measure=w.instruments;
  const {PI,abs,round}=Math;
  const yes=(text,code='changed')=>({ok:true,code,text});
  const no=(text,code='retry')=>({ok:false,code,text});
  const award=(text,grant='clear')=>({ok:true,code:grant,text,grant});
  const side=text=>award(text,'secret');
  const buttons=(...pairs)=>pairs;
  const pair=(a,b)=>buttons(['dec',a],['inc',b]);
  const sign=cmd=>cmd==='inc'?1:-1;
  const tick=n=>abs(n)<.005?'归零':(n>0?'逆时针 ':'顺时针 ')+round(abs(n))+' 格';
  const decimal=v=>Math.abs(v)<.0005?'0.000':Number(v).toFixed(3);
  const seq=['一','二','三','四','五','六','七','八'];
  w.ruleTools=Object.freeze({yes,no,award,side,buttons,pair,sign,tick,decimal,seq});
  const rules=w.puzzles=[];

  function lightReadout(p,ctx) {
    const r=measure.bench(p), d=c.bench.aperture;
    const alignment=t=>abs(t)<d?'居中':(t>0?'偏上':'偏下');
    const strings=r.centered?'双绳等长':(r.left>r.right?'灯侧绳长':'靶侧绳长');
    const lines=['靶纸延长线 · '+alignment(r.target),'光相对后孔 · '+alignment(r.rear),
      abs(r.rear)<d?(r.ok?'实光进靶':'实光过孔，偏离靶心'):'后孔遮光，纸上留影'];
    if(ctx.done) lines.push('绳扣 · '+strings);
    return {lines,readings:r};
  }
  rules[0]={
    init:()=>({front:-2,rear:3,knot:-2}),
    menu(p,id,ctx) {
      if(id==='lamp') return buttons(['sight','看延长线']);
      if(!ctx.done) {
        if(id==='front'||id==='rear') return pair('↓ 降一齿','↑ 升一齿');
        if(id==='target') return buttons(['test','按下验光片']);
      } else if(!ctx.opened&&id==='knot') return [...pair('向灯挪','向靶挪'),['lock','扣紧双绳']];
      return [];
    },
    read:lightReadout,
    act(p,id,cmd,ctx) {
      if(cmd==='sight') return yes(lightReadout(p,ctx).lines.slice(0,3).join('。'),'observation');
      if(cmd==='test') {
        const r=measure.bench(p);
        if(r.ok) return award('两道光斑叠成了一道。验光片弹出。');
        return no(abs(r.target)>=c.bench.aperture?'留影偏离靶心。前孔架牵着灯头。':'靶纸已经对中。实光还被后孔挡着。');
      }
      if(cmd==='lock') return measure.bench(p).centered?side('两头绳结同时贴住铜片。夹层的小门开了。'):no('只有一根绳碰到了铜片。');
      if(abs(p[id]+sign(cmd))>4) return no('到止挡了。可以朝另一侧退一齿。','stop');
      p[id]+=sign(cmd);
      const lines=lightReadout(p,ctx).lines;
      return yes(id==='knot'?lines.at(-1):lines.slice(0,2).join('。'));
    }
  };

  const rodNames=['短','中','长'];
  const rulerFeedback=g=>g<1?'杆比一面墙短':g>1?'杆比一面墙长':'杆和一面墙一样长';
  function attach(p,i,star) {
    const path=star?p.diagonal:p.path;
    if(path.at(-1)===i) return no('线头已在这里。去另一角，或撤回上一段。');
    if(path.includes(i)&&path[0]!==i) return no('这个接角已经压过。线没有放出。');
    if(path.length&&path[0]===i&&path.length<5) return no('还有空着的压印。不能提前封环。');
    const trial=[...path,i], r=measure.wire(trial,p.gauge,star);
    if(!r.fits) return no(star?'长绳垂到了地上。这一跨太近。':(r.lengths.at(-1)>r.length?'撑杆够不到这一角。':'撑杆伸过了接角。'));
    if(!r.rightShape||!r.oneSide) return no('拐尺合不上。转角要同向，不能折返。');
    if(!r.simplePins) return no('有角被重复压过。');
    path.push(i);
    if(r.ok) return star?side('绳影在中间交错，五个线扣同时拉紧。'):award('最后一声扣响。这间屋用了五次直转。');
    if(path.length===1) return yes('在'+c.corners[i]+'挂线。回到这里才能接头。');
    if(path.length===5) {
      const first=c.corners[path[0]];
      return yes(star?'旧压印已经全亮。现在接回'+first+'。':
        '第四跨扣上了。起头压的是「'+first+'」，脚下却是「'+c.corners[i]+'」。拐尺还贴得严丝合缝。');
    }
    if(!star&&path.length===2) return yes('第一跨正好抵住两面墙的接角。再铺一跨，看拐尺合不合。');
    return yes((star?'长绳绷紧。':'拐尺贴合。')+'已铺 '+(path.length-1)+' 跨。');
  }
  rules[1]={
    init:()=>({gauge:0,path:[],star:false,diagonal:[]}),
    menu(p,id,ctx) {
      if(ctx.opened) return [];
      const path=ctx.done?p.diagonal:p.path;
      if(id==='gauge') {
        if(ctx.done&&!p.star) return buttons(['star','取备用长绳']);
        const actions=ctx.done?[]:[...pair('缩一档','伸一档'),['compare','到邻墙比长短']];
        if(path.length) actions.push(['unroll','收卷重铺']);
        return actions;
      }
      if(id.startsWith('v')&&(!ctx.done||p.star)) {
        const actions=buttons(['attach',path.length?(path[0]===+id[1]?'接回起角':'在这角压线'):'在这角挂线']);
        if(path.length) actions.push(['undo','撤回上一扣']);
        return actions;
      }
      return [];
    },
    read(p,ctx) {
      const path=p.star?p.diagonal:p.path;
      const lines=[p.star?'备用绳 · 可跨线':('撑杆 · '+rodNames[p.gauge]+'档'),
        path.length?'线迹 · '+path.map(i=>c.corners[i]).join(' → '):'线还在卷上'];
      if(path.length===5) lines.push('已压遍 · 回起角接头');
      return {lines,readings:measure.wire(path,p.gauge,p.star)};
    },
    act(p,id,cmd) {
      if(cmd==='star') {p.star=true;return yes('长绳没有直角卡扣。试着跨过一面墙。');}
      if(cmd==='compare') return yes(rulerFeedback(p.gauge),'observation');
      if(cmd==='attach') return attach(p,+id[1],p.star);
      const path=p.star?p.diagonal:p.path;
      if(cmd==='undo') {path.pop();return yes(path.length?'撤下一扣，余线还挂着。':'起头的线扣也取下来了。');}
      if(cmd==='unroll') {path.length=0;return yes('整条线收回卷上。');}
      if(path.length>1) return no('已经铺好一跨。要换档，先收卷。');
      if(p.gauge+sign(cmd)<0||p.gauge+sign(cmd)>2) return no('已到挡块。','stop');
      p.gauge+=sign(cmd);
      return yes('调到'+rodNames[p.gauge]+'档。可以比尺。');
    }
  };

  const shortNames=['中','东','北','西','南'];
  const pathLabel=path=>path.map(i=>shortNames[i]).join(' → ');
  const imprints=loops=>loops.map(l=>pathLabel(l.ids)+' · '+tick(l.ticks));
  rules[2]={
    init:()=>({leg:[],loops:[],checks:[]}),
    stub(p) {
      const r=measure.gyro(p);
      const retry=p.loops.length===2?'不改终点，能不能把三道印用满？':'只留两道印，能不能停在同一格？';
      return ['站针存根 · '+tick(r.ticks),...imprints(r.loops),...r.checks.length?['复验针',...imprints(r.checks)]:[],retry].join('\n');
    },
    menu(p,id,ctx) {
      if(!id.startsWith('pin')||ctx.opened) return [];
      if(id!=='pin0') return buttons(['seat','把针放入外托']);
      const rolls=ctx.done?p.checks:p.loops;
      const a=[];
      if(p.leg.length) a.push(['dock','回座落印'],['cancel','只撤本圈']);
      else {
        if(rolls.length<(ctx.done?2:3)) a.push(['lift',ctx.done?'提复验针':'从中座提针']);
        if(rolls.length) a.push(['test',ctx.done?'核对双针':'验纸'],['undo','去掉末圈']);
      }
      a.push(['blank','换本轮空纸']);
      return a;
    },
    read(p,ctx) {
      const r=measure.gyro(p), rolls=ctx.done?r.checks:r.loops;
      const net=rolls.reduce((sum,l)=>sum+l.ticks,0);
      const lines=[(ctx.done?'复验针 · ':'站针 · ')+tick(net)+' / '+(ctx.done?'目标归零':'目标逆时针 1 格'),
        ...imprints(rolls)];
      if(!ctx.opened) lines.push(p.leg.length?'在途 · '+pathLabel(p.leg):'可留印 '+((ctx.done?2:3)-rolls.length)+' 圈');
      if(ctx.done) lines.push('站针存根 · '+tick(r.ticks),...imprints(r.loops));
      return {lines,readings:r};
    },
    act(p,id,cmd,ctx) {
      const rolls=ctx.done?p.checks:p.loops;
      if(cmd==='lift') {p.leg=[0];return yes('游针离座。找一只外托，让沿轨的针车滑过去。');}
      if(cmd==='blank') {p.leg=[];rolls.length=0;return yes('换好纸，指针与起线重合。');}
      if(cmd==='undo') {rolls.pop();return yes('去掉末圈，针回到上道印。');}
      if(cmd==='cancel') {p.leg=[];return yes('针车沿来路退回。');}
      if(cmd==='test') {
        const r=measure.gyro(p);
        if(ctx.done) return r.reversed?side('复验针的两道印一正一反。从站针纸上找出同一环、同一方向的针迹，对齐起线，针尖落在同一个窝里。'):no('请在同一块三角地上，留一正一反两道印。');
        if(!r.both) return no('纸上要有大小两种三角印。可撤末圈或换纸。');
        if(r.ok) return award('针尖扣住了起刻旁的验收槽。');
        return no('两种印都有了，针尖还偏。现在是'+tick(r.ticks)+'。可撤末圈。');
      }
      if(cmd==='dock') {
        if(p.leg.length!==3) return no('两只外托都要经过。也可以撤掉本圈。');
        const ids=[...p.leg,0]; rolls.push(ids); p.leg=[];
        return yes(pathLabel(ids)+'。本圈'+tick(measure.loop(ids).ticks)+'。');
      }
      const i=+id.slice(3);
      if(!p.leg.length) return no('针还在中座。先去提针。');
      if(p.leg.length===3) return no('两只外托都已印过。回中座落印。');
      if(p.leg.includes(i)) return no('这里已经过针，去同环另一只托。');
      if(p.leg.length===2&&(p.leg[1]<=2)!==(i<=2)) return no('两条轨只在中座相连。沿同环走，或回中座撤销本圈。');
      p.leg.push(i);
      return yes(p.leg.length===2?'针车到了'+shortNames[i]+'。找同一个环的另一只外托。':'针车到了'+shortNames[i]+'。回中座落印。');
    }
  };

  const armNames=['分流甲','分流乙','护轨'];
  const ends=r=>r.ends.map(x=>c.glyphs[x]).join(' · ');
  function trackLine(a) {
    return a.type==='cross'?'延长后相撞':a.type==='limit'?'只在「'+c.glyphs[a.shared]+'」共端':'延长后仍分开';
  }
  rules[3]={
    init:()=>({hand:[0,2,9],cup:0}),
    menu(p,id,ctx) {
      if(!ctx.done&&id.startsWith('lever')) return pair('顺转一字','逆转一字');
      if(!ctx.done&&id==='brake') return buttons(['test','拉验收闸']);
      if(ctx.done&&!ctx.opened&&id==='cup') return [...pair('顺转小管','逆转小管'),['pour','放水']];
      return [];
    },
    read(p,ctx) {
      const r=measure.tracks(p), h=r.arms[2];
      const lines=['旧轨 · '+c.track.rim.map(x=>c.glyphs[x]).join(' · ')];
      for(const [i,a] of r.arms.entries()) lines.push(armNames[i]+' · '+ends(a)+' / '+trackLine(a));
      lines.push('两脚 · '+decimal(h.d1)+' / '+decimal(h.d2)+' · '+(abs(h.d1-h.d2)<.012?'相等':h.d1<h.d2?'前近':'后近'));
      if(ctx.done) lines.push('小管 · '+ends(r.cup)+' / '+(r.fills?'正对杯心':(r.cup.miss>0?'杯在管左':'杯在管右')));
      return {lines,readings:r};
    },
    act(p,id,cmd) {
      if(cmd==='test') {
        const r=measure.tracks(p);
        if(!r.split) return no('两支分流轨要分别去往两个不同的端印。');
        if(!r.guard) return no('检查护轨。它不能沾着旧轨的端印，两只测脚还要一样远。');
        return award('分流有了两条出路。轨身不碰旧轨，护轨留出了余地。闸边压着第五行的旧拓本。');
      }
      if(cmd==='pour') return measure.tracks(p).fills?side('杯底响了一声。下方的票据匣弹开。'):no('水落在杯外。');
      if(id==='cup') {
        p.cup=m.mod(p.cup+sign(cmd),12);
        return yes('短水管 · '+ends(measure.rail(p.cup)));
      }
      const i=+id.slice(-1);
      p.hand[i]=m.mod(p.hand[i]+sign(cmd),12);
      const r=measure.rail(p.hand[i]);
      return yes(armNames[i]+' · '+ends(r)+'。'+trackLine(r)+'。');
    }
  };
})(globalThis);

// —— src/puzzles-b.js ——
// 关卡 4–7。可恢复的机械操作与物证核验。空间移动由 runtime.js 处理。
(function(root) {
  'use strict';
  const w=root.FP.world, m=w.survey, c=w.config, measure=w.instruments;
  const rules=w.puzzles;
  const {yes,no,award,side,buttons,pair,sign,decimal,seq}=w.ruleTools;
  const {PI,abs,round}=Math;
  const label=i=>c.names[i];
  const tileName=id=>id==='hub'?'总台':id[0]==='n'?label(+id[1]):'七';
  const doorName=(r,i)=>r.neighbors[i].map(label).sort().join('与');

  // 每次实际越过一条共用边，才会触发一次 onTile。领纸后可以原路倒回。
  rules[4]={
    init:()=>({levers:[false,false,false,false,false],trip:[],spoiled:false}),
    onTile(p,from,to,ctx) {
      if(!ctx.done||ctx.opened||!p.trip.length||p.spoiled) return;
      if(p.trip.at(-1)!==from) {p.spoiled=true;return;}
      if(p.trip.at(-2)===to) p.trip.pop();
      else if(p.trip.length<5) p.trip.push(to);
      else p.spoiled=true;
    },
    menu(p,id,ctx) {
      if(!ctx.done&&/^n[0-4]$/.test(id)) return buttons(['flip','翻两张骑缝纸']);
      if(!ctx.done&&/^b[0-4]$/.test(id)) return buttons(['bind','在本架装订']);
      if(id==='hub') {
        const acts=buttons(['map','看五道压痕']);
        if(ctx.done&&!ctx.opened) {
          if(p.trip.length) acts.push(['rub','核对角拓']);
          acts.push(['paper',p.trip.length?'换一张拓纸':'领角拓纸']);
        }
        return acts;
      }
      return [];
    },
    read(p,ctx) {
      const r=measure.stains(p);
      const lines=['压痕 · '+r.count+' / 5',
        r.flags.map((b,i)=>doorName(r,i)+(b?' 有':' 空')).join('　')];
      if(ctx.done) lines.push(p.spoiled?'拓纸叠印 · 回总台换纸':p.trip.length?'踏迹 · '+p.trip.map(tileName).join(' → '):'总台可领拓纸');
      return {lines,readings:r};
    },
    act(p,id,cmd) {
      if(cmd==='flip') {
        const i=+id[1];p.levers[i]=!p.levers[i];
        const r=measure.stains(p);
        const info=r.neighbors.map((pair,j)=>pair.includes(i)?doorName(r,j)+(r.flags[j]?'有印':'空白'):null).filter(Boolean);
        return yes('翻过两张。'+info.join('，')+'。');
      }
      const r=measure.stains(p);
      if(cmd==='map') return yes(r.flags.map((b,i)=>doorName(r,i)+(b?'有印':'空白')).join('，'),'observation');
      if(cmd==='bind') {
        if(r.count!==4) return no('目前有 '+r.count+' 张带印。要留一张空白。');
        if(!r.ok) return no('空白纸不在渠、闸共同通往的库格。门上的划痕还能核对。');
        if(+id[1]!==r.shared) return no('这座背架有印。请到留白的那座装订。');
        return award('手压下去，干净的一页上透出了下一页的字。');
      }
      if(cmd==='paper') {
        p.trip=['hub']; p.spoiled=false;
        return yes('踩过共用门槛，纸上便留一道印。沿来路退一步能揭掉末印。');
      }
      const [a,b,d,e,f]=p.trip, around=r.neighbors[r.shared].map(x=>'n'+x);
      if(!p.spoiled&&a==='hub'&&d==='b'+r.shared&&f==='hub'&&b!==e&&around.includes(b)&&around.includes(e))
        return side('四块地砖压成了一只完整的角。底联柜的扣子松了。');
      return no('拓纸没拼成留白架所对的墙角。可从总台重新领纸。');
    }
  };

  const spool=i=>c.spoolNames[i]+' · '+round(c.chainLengths[i]/c.link)+' 孔';
  const ringNames=['内','中','外'];
  function gap(r) {
    return r.ok?'严合':(r.slack>0?'缺 ':'多 ')+round(abs(r.slack)/c.link)+' 孔';
  }
  rules[5]={
    init:()=>({loc:Array(8).fill(-1),measured:[false,false,false],beacon:4,stage:0}),
    menu(p,id,ctx) {
      if(ctx.done) return id==='beacon'&&!ctx.opened?[...pair('向内移','向外移'),['lock','试放一杆']]:[];
      const r=measure.chains(p);
      if(id==='rack') {
        const acts=r.held>=0?buttons(['put','放回'+spool(r.held)]):
          p.loc.flatMap((value,i)=>value===-1?[['take'+i,'抱'+spool(i)]]:[]);
        acts.push(['test','三环封口']);
        return acts;
      }
      if(/^ring[0-2]$/.test(id)) {
        const i=+id[4],acts=buttons(['measure','放尺量周']);
        if(r.held>=0) acts.push(['hang','挂上'+spool(r.held)]);
        for(const j of r.rings[i].ids) acts.push(['remove'+j,'拆回架 · '+spool(j)]);
        return acts;
      }
      return [];
    },
    read(p,ctx) {
      const r=measure.chains(p);
      const lines=[r.held<0?'两手空着':'抱着 · '+spool(r.held)];
      for(const [i,t] of r.rings.entries()) {
        const tags=t.ids.map(n=>c.spoolNames[n]).join('、');
        lines.push(ringNames[i]+'环 · '+(p.measured[i]?gap(t)+' / 全长 '+round(c.rings[i].length/c.link)+' 孔':'未放尺')+(tags?' · '+tags:''));
      }
      if(p.measured.every(Boolean)) {
        const [a,b,d]=c.rings.map(r=>round(r.length/c.link));
        lines.push('同样向外一杆，头一次多 '+(b-a)+' 孔，再一次多 '+(d-b)+' 孔。');
      }
      if(ctx.done) lines.push(ctx.opened?'两道杆影全部落销':'预置第'+(p.stage?'五':'四')+'杆 · 从内第'+seq[p.beacon]+'档，试放后读差');
      return {lines,readings:r};
    },
    act(p,id,cmd) {
      const r=measure.chains(p);
      if(cmd==='lock') {
        if(!r.extended) return no(r.extension<c.chainR?'还差一截，灯比杆头靠里。':'走过了，灯比杆头靠外。');
        if(p.stage===0) {
          p.stage=1;p.beacon=0;
          return yes('第四杆落销。齿条翻到背面，五个档位都换了。再接一杆。');
        }
        return side('第五道杆影更短了。杆身却一根也没换，远处的边还在那里。');
      }
      if(id==='beacon') {
        if(p.beacon+sign(cmd)<0||p.beacon+sign(cmd)>4) return no('灯已到止挡。','stop');
        p.beacon+=sign(cmd);
        return yes('灯影预置到从内第'+seq[p.beacon]+'档。试放后看杆头。');
      }
      if(cmd==='test') {
        if(r.held>=0||p.loc.includes(-1)) return no('手里或架上还留着链。整卷挂完再试。');
        if(!r.ok) return no('有的合口搭住了，有的留缝。去量轮看差多少孔，挂错能整卷退回。');
        return award('三只合口一同扣住。三趟一样远的径向步子，换来了越来越长的链。');
      }
      if(cmd==='put') {p.loc[r.held]=-1; return yes('已放回架上。');}
      if(cmd.startsWith('take')) {
        const j=+cmd.at(-1); p.loc[j]=3;
        return yes('抱起'+spool(j)+'。去任一量轮挂链。');
      }
      const i=+id[4];
      p.measured[i]=true;
      if(cmd==='hang') p.loc[r.held]=i;
      if(cmd.startsWith('remove')) p.loc[+cmd.at(-1)]=-1;
      return yes(ringNames[i]+'环 · '+gap(measure.chains(p).rings[i])+'。');
    }
  };

  function jointFeedback(r) {
    const angle=abs(r.corner)<.012?'梳齿重合':(r.corner>0?'比拐尺张得大':'比拐尺收得窄');
    const bend=r.bend<.012?'支钉处无折痕':'支钉处有折痕';
    return [angle,bend];
  }
  function sample(p,mode) {
    p.view=mode;
    const r=measure.print(p);
    const answer=jointFeedback(r)[mode==='line'?1:0];
    p.probes[mode][p.hinge*5+p.stud]=answer;
    return answer;
  }
  rules[6]={
    init:()=>({hinge:1,stud:0,view:'line',probes:{line:{},angle:{}},quarter:0,flip:false}),
    menu(p,id,ctx) {
      if(ctx.done) return id==='film'&&!ctx.opened?buttons(['flip','翻面'],['cw','顺转一角'],['ccw','逆转一角'],['lift','揭片']):[];
      if(id==='ruler') return [...pair('左移铰座','右移铰座'),['read','看直线图']];
      if(id==='comb') return [...pair('左移支钉','右移支钉'),['read','看角尺图']];
      if(id==='joint') return buttons(['test','压合管线']);
      return [];
    },
    read(p,ctx) {
      const r=measure.print(p), key=p.hinge*5+p.stud;
      const lines=['铰座 · 左起第'+seq[p.hinge]+'　支钉 · '+c.pegNames[p.stud],
        '直线图 · '+(p.probes.line[key]??'未取样'),'角尺图 · '+(p.probes.angle[key]??'未取样')];
      if(ctx.done) lines.push('覆片 · '+(r.aligned?'三孔重合':r.mirrored?'孔序反向':'孔序一致，位置还错开'));
      return {lines,readings:r};
    },
    act(p,id,cmd) {
      if(id==='film') {
        if(cmd==='lift') return measure.print(p).aligned?side('装订线松开了。小字的边界留在覆片上。'):no('三种钉眼各有各的位置。还有孔没压实。');
        // 翻面是对当前片施加水平轴反射。F R(θ) = R(-θ) F。
        if(cmd==='flip') {p.flip=!p.flip;p.quarter=m.mod(-p.quarter,4);}
        else p.quarter=m.mod(p.quarter+(cmd==='ccw'?1:-1),4);
        const r=measure.print(p);
        return yes(r.aligned?'三种孔都透光了。':r.mirrored?'底图与覆片的孔序相反。':'孔序相同了，转一转。');
      }
      if(cmd==='test') {
        const r=measure.print(p);
        if(r.ok) return award('一条管，没有弯头。图上钉眼的位置变了，每个孔都能找到它在另一张图上的记号。');
        return no((r.bend>=.012?'支钉处压出了折痕。去直线图台检查。':'铰座没有贴住拐尺。去角尺图台检查。'));
      }
      const line=id==='ruler', index=line?'hinge':'stud';
      if(cmd!=='read') p[index]=m.mod(p[index]+sign(cmd),5);
      return yes((line?'直线图 · ':'角尺图 · ')+sample(p,line?'line':'angle'));
    }
  };

  const stampHeads=prefix=>c.seals.map((seal,i)=>['ink'+i,prefix+seal+'印']);
  const stampName=i=>i===null?'空':c.seals[i];
  const direction=k=>k>0?'前口':k<0?'后口':'未绕回';
  rules[7]={
    init:()=>({stamp:null,foil:null,base:0,copy:null,checked:false,single:0,reverseBase:null}),
    menu(p,id,ctx) {
      if(ctx.done) {
        if(id==='counter'&&!ctx.opened) return p.reverseBase===null?buttons(['paper','领返程纸']):buttons(['check','验返程纸'],['paper','换返程纸']);
        return [];
      }
      if(id==='stamp') return [...(p.stamp!==null?buttons(['copy','取复印']):[]),...stampHeads(p.stamp===null?'初印 · ':'重打初印 · ')];
      if(id==='foil') return [...(p.foil!==null?buttons(['verify','核实廊七独立印']):[]),...stampHeads('廊七 · ')];
      if(id==='desk') return [...pair('单夹左移','单夹右移'),['file','并联归档']];
      return [];
    },
    read(p,ctx) {
      const r=measure.slips(p), turns=ctx.wind-p.base;
      const lines=['环七 · '+stampName(p.stamp)+'　复印 · '+(p.copy?stampName(p.copy.mark):'未取'),
        '廊七 · '+stampName(p.foil)+(p.checked?' 已核':' 待核')];
      if(!ctx.done&&p.stamp!==null) lines.push('初印后净过缝 · '+turns+'　'+direction(turns));
      if(r.ready) lines.push('夹板 · '+r.marks.map((v,i)=>(i===p.single?'〔'+stampName(v)+'〕':stampName(v))).join('　')+'　〔 〕单列');
      if(ctx.done) {
        lines.push('复印所经 · '+direction(p.copy.wind-p.base));
        if(p.reverseBase!==null) lines.push('返程纸净过缝 · '+(ctx.wind-p.reverseBase));
      }
      return {lines,readings:r};
    },
    act(p,id,cmd,ctx) {
      if(id==='counter') {
        if(cmd==='paper') {p.reverseBase=ctx.wind;return yes('返程纸夹好了。朝复印的反方向绕回这只座。');}
        if((ctx.wind-p.reverseBase)*Math.sign(p.copy.wind-p.base)<0) return side('返程纸压出反向的一道印。计座底下露出一张旧表。');
        return no('这张底纸还没有反向绕回的印。原路退回会抵消。');
      }
      if(cmd.startsWith('ink')) {
        const index=+cmd.at(-1);
        p.checked=false;
        if(id==='stamp') {
          p.stamp=index; p.base=ctx.wind; p.copy=null;
          return yes('环七初印 · '+stampName(index)+'。旧复印作废，绕回后取复印。');
        }
        p.foil=index;
        return yes('廊七 · '+stampName(index)+'。环七留纸没有动。');
      }
      if(cmd==='copy') {
        if(ctx.wind===p.base) return no('净过缝为零。沿环道穿过一个口子，继续走回这张台。');
        p.copy={wind:ctx.wind,mark:p.stamp};p.checked=false;
        return yes('旧印仍在。复印取下了，去侧室核实另一张台。');
      }
      if(cmd==='verify') {
        if(!p.copy) return no('先去环七取回绕行复印，再回来核实。');
        if(p.stamp===p.foil) return no('印形一样，没法区分。在廊七换一枚，不必重绕。');
        p.checked=true;
        return yes('这张印和环七的不同。回到交接桌，纸夹已转位。');
      }
      if(cmd==='file') {
        const r=measure.slips(p);
        if(!r.ready) return no('初印、过缝复印、廊七核实，三道手续未齐。');
        if(!r.ok) return no('双夹里混了两处工位的纸。把环七初印和绕回的复印夹在一起，廊七单列。');
        return award('两枚同印夹在一处，另一枚独占一行。交接桌的处置把手升起来了。');
      }
      if(!measure.slips(p).ready) return no('纸还没装齐。须先核实廊七。');
      p.single=m.mod(p.single+sign(cmd),3);
      return yes('单夹移到左起第'+seq[p.single]+'格。');
    }
  };
  for(const rule of rules) Object.freeze(rule);
  Object.freeze(rules);
})(globalThis);

// —— src/relay.js ——
// L15「坏掉的四只角」。从共边门洞读传动带，传播轮向。支线独立于主线与卷宗门槛。
(function(root){
  'use strict';
  const w=root.FP.world,{links,loops,labels,around}=w.rooms.relay.annex;
  const {yes,no}=w.ruleTools;
  const band=(a,b)=>links.findIndex(pair=>pair.includes(a)&&pair.includes(b));
  const cycleEdges=loops.map(loop=>loop.map((id,i)=>band(id,loop[(i+1)%loop.length])));
  // 四道接合缝都开着时，余下的十二条带是一棵树。先从机心把两路方向送到缝边。
  const joins=loops.map(loop=>band(loop[2],loop[3]));
  const arrows=k=>k>0?'顺转':'逆转';
  const pairName=j=>links[j].map(id=>labels[id]).join('—');
  const job=w.survey.deepFreeze({
    name:'坏掉的四只角',
    goal:'用两只铜套，让四个角上的两路轮向都合拍。每角在甲轮或乙轮压一张角样，回机心走一页空表。',
    observe:'一条带让相邻轮反转。给带子加铜套，两头就同向。两端都能装拆。每改一条带，经过它的角样要重压。随时能从南轮旁的门退出。',
    hints:[
      '从机心顺着带子绕一个角，过几条带才能转回来？在角轮上对照两路轮向。',
      '看图上哪条带同时管两个角。装上一只套，记下是哪两个角合了拍。再给另两个角找一条共用的带。',
      '复位后，到机心把一只铜套装在通南轮的带上，另一只装在通北轮的带上。东南、东北、西北、西南各挑一只甲轮或乙轮压角样。回机心走纸。'
    ]
  });
  const init=()=>({sleeves:[],samples:loops.map(()=>false),hints:0,complete:false,earned:false});
  function measure(sleeves,direction=1) {
    if(!Array.isArray(sleeves)||sleeves.length>2||new Set(sleeves).size!==sleeves.length||
      [...sleeves].some(i=>!Number.isInteger(i)||i<0||i>=links.length)||![1,-1].includes(direction))
      throw new RangeError('铜套只能接在至多两条不同的实带上，机心方向取 ±1');
    const ratio=links.map((_,i)=>sleeves.includes(i)?1:-1);
    const drive={C:direction},q=['C'];
    for(const a of q) {
      for(const [j,pair] of links.entries()) {
        if(joins.includes(j)||!pair.includes(a)) continue;
        const b=pair[0]===a?pair[1]:pair[0],next=drive[a]*ratio[j];
        if(drive[b]===undefined) {drive[b]=next;q.push(b);}
        else if(drive[b]!==next) throw new Error('传印间开缝后不应有方向冲突');
      }
    }
    if(q.length!==Object.keys(labels).length) throw new Error('传印间有孤立的轮');
    const clash=links.map(([a,b],i)=>drive[a]*ratio[i]!==drive[b]);
    const corners=joins.map((i,k)=>{
      const [, ,a,b]=loops[k];
      return {name:around[k],link:i,clash:clash[i],a:drive[a],b:drive[b],intoA:drive[b]*ratio[i],intoB:drive[a]*ratio[i]};
    });
    return {ratio,drive,clash,corners,ok:!clash.some(Boolean)};
  }
  function menu(p,id) {
    if(!Object.hasOwn(labels,id)) return [];
    if(p.complete) return id==='C'?[['sheet','重读空表背面']]:[];
    const actions=[];
    if(id==='C') actions.push(['print','走一页空表']);
    if(/^[AB]/.test(id)) actions.push(['compare','对照两路轮向'],['press','压一张角样']);
    for(const [j,pair] of links.entries()) {
      if(!pair.includes(id)) continue;
      const other=pair.find(n=>n!==id),has=p.sleeves.includes(j);
      if(has||p.sleeves.length<2) actions.push(['belt-'+other,(has?'取回':'加套')+' · 通'+labels[other]]);
    }
    if(p.sleeves.length) actions.push(['return-all','拉索收回全部铜套']);
    return actions;
  }
  function read(p) {
    const r=measure(p.sleeves);
    const lines=['铜套 · '+(p.sleeves.length?p.sleeves.map(pairName).join('，'):'两只都在盘里'),
      '角轮 · '+r.corners.map((v,i)=>v.name+(p.samples[i]?' 已压':v.clash?' 顶住':' 合拍')).join('　')];
    if(!p.complete) lines.push('角样 '+p.samples.filter(Boolean).length+' / 4　·　待装铜套 '+(2-p.sleeves.length));
    else lines.push('试车完毕 · 四只角印都在纸上了');
    return {lines,readings:r};
  }
  function act(p,id,cmd) {
    if(cmd==='sheet') return yes(w.story.relay.title+'\n'+w.story.relay.text,'reread');
    if(cmd==='return-all') {
      p.sleeves=[];p.samples.fill(false);
      return yes('两只铜套都回到油盘里。四道角印一起松开。');
    }
    if(cmd.startsWith('belt-')) {
      const other=cmd.slice(5),j=band(id,other);
      if(j<0||id===other) return no('这两只轮之间没有带子。');
      const remove=p.sleeves.includes(j);
      if(!remove&&p.sleeves.length>=2) return no('油盘空了。先取回一只铜套。');
      if(remove) p.sleeves.splice(p.sleeves.indexOf(j),1);
      else p.sleeves.push(j);
      const lost=[];
      cycleEdges.forEach((edges,k)=>{
        if(!edges.includes(j)) return;
        if(p.samples[k]) lost.push(around[k]);
        p.samples[k]=false;
      });
      const r=measure(p.sleeves);
      const affected=r.corners.flatMap((z,i)=>cycleEdges[i].includes(j)?[z.name+(z.clash?'顶住':'合拍')]:[]);
      return yes(pairName(j)+(remove?'改回反转。':'改为同向。')+affected.join('，')+'。'+
        (lost.length?lost.join('、')+'的角样须重压。':''));
    }
    const r=measure(p.sleeves);
    if(cmd==='print') {
      const stuck=r.corners.filter(v=>v.clash).map(v=>v.name);
      if(stuck.length) return no(stuck.join('、')+'的轮顶住了。去那里的甲轮或乙轮对照两路。');
      if(!p.samples.every(Boolean)) return no('四角合拍。还缺'+around.filter((_,i)=>!p.samples[i]).join('、')+'的角样。甲、乙任选一只。');
      p.complete=true;p.earned=true;
      return yes(w.story.relay.title+'\n'+w.story.relay.text,'printed');
    }
    const k=+id[1],corner=r.corners[k],atA=id[0]==='A';
    const report=labels[id]+'从近路收来'+arrows(r.drive[id])+'，绕另一边收来'+arrows(atA?corner.intoA:corner.intoB)+'。';
    if(cmd==='compare') return yes(report+(corner.clash?'两路顶住了。':'两路合拍。'),'observation');
    if(corner.clash) return no(report+'角样压不下来。');
    if(p.samples[k]) return yes(around[k]+'已经留过印。','observation');
    p.samples[k]=true;
    return yes(around[k]+'角样压好了。'+(p.samples.every(Boolean)?'回机心试走一张空表。':''));
  }
  function hint(p) {
    if(p.complete) return yes('空表的字样已抄入随身夹。出口在南轮旁。','observation');
    const old=p.hints;
    p.hints=Math.min(3,old+1);
    return yes('提示 '+p.hints+' / 3　'+job.hints[p.hints-1],old===3?'observation':'hint');
  }
  function reset(p) {
    const {earned,hints}=p;
    Object.assign(p,init(),{earned,hints});
    return yes('铜套、角样已复位。随身夹和档案馆的工单保留。','reset');
  }
  w.relay=Object.freeze({init,job,measure,menu,act,read,hint,reset});
})(globalThis);

// —— src/navigation.js ——
// 小型关卡步行替身。真实测地步进、沿程运输镜头、连续扫掠检查和双曲柱面折返。
// 这里的动作只是 FP.world 的关卡输入。集成宿主可把自己的输入换算成弧长和转角。
(function(root) {
  'use strict';
  const w=root.FP.world, m=w.survey, c=w.config;
  const {distance,bearing,advance,transport,wrap,along,shift,shiftPose,contains,readFermi}=m;
  const {abs,min,max,atan2,hypot,ceil,PI}=Math;
  const getCell=(r,id)=>r.cells.find(cell=>cell.id===id);
  const getObject=(r,id)=>r.objects.find(o=>o.id===id);
  const adj=(r,id,next)=>!!getCell(r,id)?.neighbors.includes(next);
  const boundaryCache=new WeakMap();
  function sections(r) {
    if(!boundaryCache.has(r)) {
      const images=r.quotient?[-1,0,1]:[0];
      const list=images.flatMap(i=>r.walls.map(wall=>{
        const a=i?shift(wall.a,i*c.period):wall.a,b=i?shift(wall.b,i*c.period):wall.b;
        return {a,b,length:distance(a,b),v:m.polar(bearing(a,b))};
      }));
      boundaryCache.set(r,list);
    }
    return boundaryCache.get(r);
  }
  function clearance(r,p) {
    let best=Infinity;
    for(const {a,b,length,v} of sections(r)) {
      const q=m.local(a,p), den=m.norm2(q), u=m.dot(v,q);
      const d=u<=0?distance(a,p):2*u>=(1+den)*Math.tanh(length)?distance(b,p):
        abs(Math.asinh(2*m.cross(v,q)/(1-den)));
      best=min(best,d);
    }
    return best;
  }
  const bodyMin=c.bodyRadius-2e-12;
  // d(·,墙) 为 1-Lipschitz。能用两端下界放行时无需逐墙求极值。
  // 否则有限两段的最短线只可能在端点、交点或公垂线上。
  function safe(r,a,b,len,da,db) {
    if(min(da,db)<bodyMin) return false;
    if((da+db-len)*.5>=bodyMin) return true;
    const heading=bearing(a,b);
    for(const wall of sections(r)) {
      if(m.segmentDistance(a,b,wall.a)<bodyMin||m.segmentDistance(a,b,wall.b)<bodyMin) return false;
      const q=m.local(wall.a,a);
      const v=m.polar(heading-transport(wall.a,a));
      // 沿步长 t，墙的有向距离 δ 满足 sinh δ=A cosh t+B sinh t。
      // 求零点及驻点，两端已查。用初速度求 B，避免小步差商的消减。
      const A=2*m.cross(wall.v,q)/(1-m.norm2(q));
      const B=m.cross(wall.v,v)+A*m.dot(q,v);
      for(const tanhT of [-A/B,-B/A]) {
        if(!(tanhT>0&&tanhT<Math.tanh(len))) continue;
        const mid=advance(a,heading,Math.atanh(tanhT));
        if(m.segmentDistance(wall.a,wall.b,mid)<bodyMin) return false;
      }
    }
    return true;
  }
  function locate(r,p,previous) {
    if(previous&&contains(getCell(r,previous).outline,p)) return previous;
    return r.cells.find(t=>contains(t.outline,p))?.id;
  }
  function legalPose(r,p,cell) {
    const roomCell=getCell(r,cell);
    return !!roomCell&&m.inDisk(p)&&contains(roomCell.outline,p)&&clearance(r,p)>=bodyMin;
  }
  function fold(r,p,yaw) {
    if(!r.quotient) return {p,yaw,wind:0};
    const {s,t}=readFermi(p);
    // 切向沿缝走时留在原图一侧。只在明确越过后才移动图及计圈。
    if(abs(abs(s)-c.halfPeriod)<=2e-13) {
      return {p:m.fermi(Math.sign(s)*c.halfPeriod,t),yaw,wind:0};
    }
    if(abs(s)>c.halfPeriod) {
      const k=s>0?1:-1;
      return {...shiftPose(p,yaw,-c.period*k),wind:k};
    }
    return {p,yaw,wind:0};
  }
  // 长度上限确保共边事件逐一登记。扫掠判在未折回的覆盖空间中做。
  function walk(s,forward,right,notify) {
    const r=w.rooms[s.room],total=hypot(forward,right);
    if(total===0) return {moved:0,blocked:false};
    const steps=ceil(total/.04),len=total/steps,offset=atan2(-right,forward);
    let d=clearance(r,s.p),moved=0;
    for(let i=0;i<steps;i++) {
      const target=advance(s.p,s.yaw+offset,len), de=clearance(r,target);
      if(!safe(r,s.p,target,len,d,de)) return {moved,blocked:true};
      const yaw=wrap(s.yaw+transport(s.p,target));
      const next=fold(r,target,yaw),cell=locate(r,next.p,s.cell);
      if(!cell||(cell!==s.cell&&!adj(r,s.cell,cell))) return {moved,blocked:true};
      s.p=next.p; s.yaw=next.yaw; moved+=len;
      if(next.wind) notify('w',next.wind);
      if(cell!==s.cell) notify('t',cell);
      d=next.wind?clearance(r,s.p):de;
    }
    return {moved,blocked:false};
  }
  function corridor(r,from,to) {
    const seen=new Set([from]), q=[[from]];
    for(let i=0;i<q.length;i++) {
      const path=q[i],last=path.at(-1);
      if(last===to) return path;
      for(const n of getCell(r,last).neighbors) if(!seen.has(n)) {
        q.push([...path,n]); seen.add(n);
      }
    }
    return null;
  }
  function route(s,id) {
    const r=w.rooms[s.room], obj=getObject(r,id);
    if(!obj) return null;
    const tiles=corridor(r,s.cell,obj.cell);
    if(!tiles) return null;
    const pts=tiles.length>1?tiles.map(t=>getCell(r,t).center):[];
    pts.push(obj.p);
    return {tiles,pts};
  }
  function toPoint(s,p,notify) {
    const d=distance(s.p,p);
    if(d<1e-9) return {moved:0,blocked:false};
    s.yaw=bearing(s.p,p);
    return walk(s,d,0,notify);
  }
  function guide(s,id,notify) {
    const r=w.rooms[s.room],dest=route(s,id);
    if(!dest) return {blocked:true,moved:0};
    let moved=0;
    for(const point of dest.pts) {
      let result=toPoint(s,point,notify);
      moved+=result.moved;
      if(result.blocked) {
        // 狭门边缘的直接连线或会擦到门柱。先退回本格中心。
        const escape=toPoint(s,getCell(r,s.cell).center,notify);
        moved+=escape.moved;
        if(escape.blocked) return {blocked:true,moved};
        result=toPoint(s,point,notify);
        moved+=result.moved;
        if(result.blocked) return {blocked:true,moved};
      }
    }
    const obj=getObject(r,id);
    // 站到标记上后面朝相关墙面或工作场地。任何谜题动作仍需另按。
    const door=r.portals.find(e=>e.id===id);
    if(door) s.yaw=bearing(s.p,door.foot);
    else if(distance(s.p,getCell(r,obj.cell).center)>.06) s.yaw=bearing(s.p,getCell(r,obj.cell).center);
    return {moved,blocked:false};
  }
  function crossSeam(s,sign,notify) {
    return toPoint(s,m.fermi(sign*(c.halfPeriod+.17),0),notify);
  }
  function enter(s,roomId,returnId) {
    const r=w.rooms[roomId],anchor=returnId&&getObject(r,returnId);
    s.room=roomId;
    if(anchor) {
      s.p={...anchor.p}; s.cell=anchor.cell;
      s.yaw=bearing(anchor.p,getCell(r,s.cell).center);
    } else {
      s.p={...r.spawn.p}; s.yaw=r.spawn.yaw;
      s.cell=locate(r,s.p);
    }
  }
  function near(s,o) {
    return s.cell===o.cell&&distance(s.p,o.p)<=o.reach+1e-10;
  }
  w.navigation=Object.freeze({getCell,getObject,adj,sections:r=>structuredClone(sections(r)),
    clearance,legalPose,walk,corridor,route,guide,crossSeam,enter,near});
})(globalThis);

// —— src/field.js ——
// 可选的随身量尺。只记录玩家选下的测点，不参与机关或结局。
// 这里量的是地面图上两点间的最短测线。它可以穿过设备或墙，不能替代寻路。
(function(root) {
  'use strict';
  const w=root.FP.world,m=w.survey,{period,halfPeriod}=w.config;
  const {PI,abs,tanh,cosh,sinh,asinh,hypot}=Math;
  const pinSpacing=.015;
  const tooClose=d=>d<pinSpacing-1e-12;
  const letters=['甲','乙','丙'];
  const label=(i,n)=>letters[i]+'—'+letters[(i+1)%n];
  const cm=v=>v.toFixed(3);
  const deg=v=>(v*180/PI).toFixed(1)+'°';
  const turnText=a=>abs(a)<.00087?'针与原刻重合':(a<0?'顺时针偏转 ':'逆时针偏转 ')+deg(abs(a));

  // 柱面中 cosh d(A,G^k B) 对 |sA−sB−kL| 严格递增。两点在一个基本域，
  // 故只需三个候选。等长时保留本图一支，并显式报告切割轨迹上的歧义。
  function shortest(room,a,b) {
    if(!room.quotient) return {k:0,d:m.distance(a,b),lifted:b,tie:false};
    // 用半距式避免 cosh(d)−1 在近重合时的消减。反向只改变差的符号，
    // 量距本身不依赖选择提升哪一个端点，避免同一对钉换序后读档失败。
    const u=m.readFermi(a),v=m.readFermi(b),ds=u.s-v.s;
    const lateral=sinh((u.t-v.t)/2),factor=Math.sqrt(cosh(u.t)*cosh(v.t));
    const length=j=>2*asinh(hypot(lateral,factor*sinh((ds-j*period)/2)));
    let k=0,d=length(0),tie=false;
    for(const j of [-1,1]) {
      const candidate=length(j);
      if(candidate<d-1e-11) {k=j;d=candidate;tie=false;}
      else if(abs(candidate-d)<=1e-11) tie=true;
    }
    return {k,d,lifted:k?m.shift(b,k*period):b,tie};
  }
  function split(a,b,lifted,k) {
    if(!k) return [[a,b]];
    const ka=m.klein(a),kb=m.klein(lifted);
    const dx=kb.x-ka.x;
    // 两点都在识别缝上时，整段可留在 a 所在的图侧。
    if(abs(dx)<1e-12) return [[a,lifted]];
    const t=Math.max(0,Math.min(1,(k*tanh(halfPeriod)-ka.x)/dx));
    const hit=m.poincare(m.mix(ka,kb,t));
    return [[a,hit],[m.shift(hit,-k*period),b]];
  }
  function intersects(a,b,c,d) {
    const p=m.klein(a),q=m.klein(c),u=m.sub(m.klein(b),p),v=m.sub(m.klein(d),q);
    const den=m.cross(u,v);if(abs(den)<1e-14) return false;
    const t=m.cross(m.sub(q,p),v)/den,h=m.cross(m.sub(q,p),u)/den;
    return t>1e-10&&t<1-1e-10&&h>=-1e-10&&h<=1+1e-10;
  }
  function makeLeg(room,a,b,{k,d,lifted,tie}) {
    const segments=split(a,b,lifted,k);
    const heading=m.bearing(a,lifted);
    const rotation=m.wrap(m.transport(a,lifted)+(k?m.shiftPose(lifted,0,-k*period).yaw:0));
    const cut=segments.some(([p,q])=>room.walls.some(e=>intersects(p,q,e.a,e.b)));
    return {length:d,k,tie,segments,heading,rotation,back:m.wrap(heading+rotation+PI),cut};
  }
  const leg=(room,a,b)=>makeLeg(room,a,b,shortest(room,a,b));
  // 先凭朝向指归，再揭开测线。切割轨迹上的两个等长方向都算对。
  const minHoming=.05;
  function homing(room,p,yaw,target) {
    if(!Number.isFinite(yaw)) throw new RangeError('指归须给出有限朝向');
    const first=leg(room,p,target);
    // 从不同图位走同样的 .05，末位会因 Möbius 换图相差若干 ulp。
    if(first.length<minHoming-1e-12) return null;
    const candidates=[first];
    if(first.tie) {
      const k=Math.sign(m.readFermi(p).s-m.readFermi(target).s);
      candidates.push(makeLeg(room,p,target,{k,d:first.length,lifted:m.shift(target,k*period),tie:true}));
    }
    for(const way of candidates) way.delta=m.wrap(way.heading-yaw);
    candidates.sort((a,b)=>abs(a.delta)-abs(b.delta));
    const {delta,length,cut}=candidates[0];
    const direction=abs(delta)<.00087?'正对着甲钉':PI-abs(delta)<.00087?'甲钉在正后方':
      '从指痕向'+(delta>0?'左':'右')+'转 '+deg(abs(delta))+' 才是甲钉';
    const lines=['指归 · '+direction+'。纸上直距 '+cm(length)+'。'];
    if(first.tie) lines.push('同样短的路有两条。两支都描出，列出靠近指痕的那支。');
    if(cut) lines.push('指向的最短测线穿墙。行走须另寻通道。');
    return {p:{...p},yaw,candidates,delta,length,lines};
  }
  function inspect(room,points) {
    const n=points.length;
    if(n>3||points.some(p=>!m.inDisk(p))) throw new RangeError('量尺最多记录三个有效圆盘点');
    const pts=points.map(p=>m.point(p.x,p.y));
    const legs=Array.from({length:n===3?3:n===2?1:0},(_,i)=>leg(room,pts[i],pts[(i+1)%n]));
    const lines=legs.map((l,i)=>label(i,n)+'　'+cm(l.length)+(l.k?' · 跨配对缝':''));
    const ambiguous=legs.some(l=>l.tie),short=legs.some(l=>tooClose(l.length));
    const cut=legs.some(l=>l.cut);
    const total=legs.reduce((t,l)=>t+l.length,0);
    const out={points:pts,legs,lines,ambiguous,cut,total,rotation:null,winding:null,
      angles:null,angleSum:null,defect:null,degenerate:short};
    if(n===3&&!short) {
      const winding=legs.reduce((t,l)=>t+l.k,0);
      const rotation=m.wrap(legs.reduce((t,l)=>t+l.rotation,0));
      const angles=legs.map((l,i)=>abs(m.wrap(l.heading-legs[(i+2)%3].back)));
      const angleSum=angles.reduce((s,v)=>s+v,0);
      const defect=winding?null:Math.max(0,PI-angleSum);
      Object.assign(out,{rotation,winding,angles,angleSum,defect,degenerate:!winding&&defect<1e-8});
      if(winding) lines.push('测线净绕 '+abs(winding)+' 圈。它没有在本面上围成三角地。');
      else if(out.degenerate) lines.push('三点几乎共线，换一个站位再量。');
      else lines.push('三角印合计 '+deg(angleSum)+'，拼平还差 '+deg(defect)+'。');
      lines.push('沿画出的测线绕回，'+turnText(rotation)+'。');
    }
    if(n===0) lines.push('在脚下留一枚钉印，走到别处再留一枚。');
    if(n===1) lines.push('已有甲钉。去第二个地点留乙钉。');
    if(n===2) lines.push('再留一枚钉，查看三段测线绕回时的针迹。');
    if(short) lines.push('有两枚钉太近，无法可靠取角。');
    if(cut) lines.push('纸上测线穿过实体墙，不能沿它直走。');
    if(ambiguous) lines.push('有两条等长的最短测线。本页取不跨缝的一支。');
    return out;
  }
  w.field=Object.freeze({shortest,leg,inspect,homing,minHoming,pinSpacing,tooClose,letters:Object.freeze(letters)});
})(globalThis);

// —— src/workshop.js ——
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

// —— src/workshop-extra.js ——
// 桌上工间扩展。复用 survey.js 的圆盘测量和 workshop.js 的会话协议。
// 原有三个装置连同在运行的旧会话都保留，后续工间也可用同一方式扩展。
(function (root) {
  'use strict';
  const world = root.FP?.world, m = world?.survey, base = world?.workshop;
  if (!m || !base) throw new Error('请先载入 survey.js 与 workshop.js');
  const {abs, min, max, PI, cos, sin, tanh, atanh, cosh, exp, log, hypot} = Math;
  const yes = (code,text) => ({ok:true,code,text});
  const no = (code,text) => ({ok:false,code,text});
  const changed = text => yes('changed',text);
  const stop = text => no('stop',text);
  const fmt = value => (abs(value) < 0.00005 ? 0 : value).toFixed(4);
  const clamp = (x,lo,hi) => max(lo,min(hi,x));
  const sample = (n,fn) => Array.from({length:n+1},(_,i)=>fn(i/n));
  const steps = (key,label,fast=true) => (fast ? [-10,-1,1,10] : [-1,1]).map(n=>[
    key+(n>0?'+':'')+n, label+(n>0?' +':' −')+abs(n)
  ]);
  // 只对当前菜单已经核准的步进动词调用。
  const delta = verb => Number(verb.slice(verb.search(/[+-]/)));

  const info = m.deepFreeze([
    {
      id:'L01', title:'斜撑',
      goal:'把短臂从地面抬起，让两端的套筒恰好夹住这根定长斜撑。',
      observe:'两臂各自的长度不变，铰链始终成直角。短臂能越过头顶落到另一侧。可留一道旧影比较跨度。',
      hints:[
        '记下一次跨度，再分别把短臂放平和立起。',
        '从放平到立起，留意是哪一头绷紧了，哪一头有余量。',
        '从任一侧往竖直处抬。看到“够不到”变为“有余量”后逐齿退回，让两环落在限差内。'
      ]
    },
    {
      id:'L06', title:'走满一圈',
      goal:'指定两个角安装直导轨。转弯只转车头，不拨针。两路各试跑一遍，让两枚单头针回来时都与起针相反。',
      observe:'八角从上方起逆时针编号 1 至 8。正向时，甲路沿逆时针外缘从甲到乙，乙路从乙到甲，各沿直轨返回。换向后从原起点反走原路，直至再次换向。旧针迹保留，移扣后两路须重跑。',
      hints:[
        '完整外圈跑完了，单看针的首尾朝向，能分清没动和转满一圈吗？',
        '先切出较小的一块，再挪一格。看哪些首尾差越来越接近半转。',
        '让两扣落在正对面的角上。各发一车，比较两针的起点与终点。'
      ]
    },
    {
      id:'L09', title:'找桥脚',
      goal:'让临时测绳收至桥梁可落锁的最短跨度。两只脚座都要进入各自的锁槽。',
      observe:'同推可让两脚走相同的距离。松一脚时，另一端不动，自由脚会被绳子拉到最近的位置。可以逐步撤销。',
      hints:[
        '先同推一格，比较前后的桥长。再松一脚，看看哪只角规立正了。',
        '一端已经立正，试试保持它不动，放开另一端。',
        '轮流松左脚、松右脚，直到两边都在锁槽范围内，再放下桥梁。'
      ]
    },
    {
      id:'L11', title:'纸灰井',
      goal:'沿井壁移动两道滤片，使三只秤盘接到一样多的纸灰。尾部也由末盘承接。',
      observe:'每一段按真实面积记重。检修窗能向远处展开，窗外的纸灰另有尾量针。前片只分一、二盘，后片只分二、三盘。',
      hints:[
        '展开检修窗，看看多出来的灰原先记在哪一盘。',
        '先将前片调到第一盘压住均分刻痕。后片再动也不会碰到第一盘。',
        '第一盘对好后只动后片。末盘较重就向远处推，反过来就往近处退。'
      ]
    }
  ]);
  const duplicate = info.filter(row=>base.list.some(item=>item.id===row.id));
  if (duplicate.length === info.length) return;
  if (duplicate.length) throw new Error('备用工间编号重复，未改动原有装置');

  // L01  两条初始切向量始终垂直。横向投影在 H² 上走，竖直量线性推进。
  const longArm = 2, shortArm = 1.4, barTolerance = 0.01;
  const barOrigin = () => ({x:0,y:0,z:0});
  const fixedArm = t => ({x:tanh(t*longArm/2),y:0,z:0});
  function bar(tick) {
    const beta = tick*PI/180;
    const horizontal = tick===90 ? 0 : shortArm*cos(beta);
    const height = tick===0 || tick===180 ? 0 : shortArm*sin(beta);
    const moving = t => ({x:0,y:tanh(t*horizontal/2),z:t*height});
    const start = fixedArm(1), end = moving(1);
    return {beta, horizontal, height, moving, start, end, span:hypot(m.distance(start,end),height)};
  }
  const barTarget = bar(45).span;
  function barPlot(r) {
    return {
      beta:r.beta, span:r.span, armB:sample(32,r.moving),
      brace:sample(32,t=>({...m.along(r.start,r.end,t),z:t*r.height}))
    };
  }
  const barDevice = {
    init:()=>({tick:0,mark:null}),
    buttons:()=>[...steps('lift','短臂'),['flat','放平'],['upright','立起'],['mark','留一道旧影']],
    use(s,verb) {
      if (verb==='mark') {
        s.mark=s.tick;
        return yes('marked','已留下端环和测绳的位置。再次留影可替换它。');
      }
      const next = verb==='flat' ? (s.tick>90?180:0) : verb==='upright' ? 90
        : clamp(s.tick+delta(verb),0,180);
      if (next===s.tick) return stop(s.tick===90?'短臂已经竖直。':'已落到地面，换一侧抬起。');
      s.tick=next;
      return changed('短臂移到第 '+next+' 齿。两环相距 '+fmt(bar(next).span)+'。');
    },
    read(s) {
      const r=bar(s.tick), gap=r.span-barTarget, inTolerance=abs(gap)<=barTolerance;
      const mark=s.mark===null?null:barPlot(bar(s.mark));
      return {
        lines:[
          '铰臂 '+s.tick+' 齿 · '+fmt(r.beta)+' 弧度　端环高度 '+fmt(r.height),
          '跨度 '+fmt(r.span)+'　斜撑 '+fmt(barTarget)+'　限差 0.0100',
          inTolerance?'两只套筒已在容差内':(gap>0?'斜撑够不到，差 ':'斜撑有余量，多出 ')+fmt(abs(gap)),
          mark?'旧影 '+fmt(mark.span)+'　两次跨度差 '+fmt(abs(r.span-mark.span)):'旧影槽未用'
        ],
        plot:{
          ...barPlot(r), origin:barOrigin(), armA:sample(32,fixedArm), tick:s.tick, a:longArm,
          b:shortArm, target:barTarget, gap, height:r.height, horizontal:r.horizontal,
          tolerance:barTolerance, inTolerance, mark
        }
      };
    },
    check(s) {
      const gap=bar(s.tick).span-barTarget;
      if (abs(gap)<=barTolerance) return yes('clear','两只端环同时扣紧。可以留影，再从另一侧试挂。');
      return no(gap>0?'short':'slack',gap>0?'还够不到。让短臂再向竖直靠一些。':'斜撑还有余量。让短臂往地面放一点。');
    }
  };

  // L06  使用真实八边形测地轨道逐段搬运针。切轨的两条回路各保留一份跑向。
  const octagon = m.regular(8,m.regularTiling(8,4).radius,PI/2);
  const needleTolerance=0.03;
  const runName = key=>key==='rim'?'外圈':key==='a'?'甲路':'乙路';
  const runDir = dir=>dir>0?'逆时针':'顺时针';
  const halfError = angle=>abs(abs(angle)-PI);
  function loopPoints(s,key,dir) {
    const start=key==='rim'?0:s[key];
    const count=key==='rim'?8:m.mod((key==='a'?s.b:s.a)-start,8);
    const points=Array.from({length:count+1},(_,i)=>octagon[(start+i)%8]);
    if (key!=='rim') points.push(points[0]);
    return dir>0?points:points.reverse();
  }
  function needleAngle(s,key) {
    if (!s.runs[key]) return null;
    const rot=m.trace(loopPoints(s,key,s.runs[key])).rotation;
    const v=m.wrap(rot);
    // 只规范显示分支。半转与负半转代表同一个方向。
    if (abs(v)<1e-12) return 0;
    return halfError(v)<1e-12 ? Math.sign(rot)*PI : v;
  }
  function loopView(s,key) {
    const dir=s.runs[key]||s.dir, tested=!!s.runs[key], points=loopPoints(s,key,dir);
    const angle=needleAngle(s,key), path=[{...points[0]}], needles=[];
    let yaw=m.bearing(points[0],m.zero);
    if (tested) needles.push({...points[0],yaw});
    for (let i=1;i<points.length;i++) {
      const p=points[i-1], q=points[i];
      for (let j=1;j<=12;j++) {
        const pt={...m.along(p,q,j/12)};
        path.push(pt);
        if (tested) needles.push({...pt,yaw:m.wrap(yaw+m.transport(p,pt))});
      }
      if (tested) yaw+=m.transport(p,q);
    }
    return {
      path, needles, tested, dir, angle,
      ok:tested && (key==='rim'?abs(angle):halfError(angle))<=needleTolerance
    };
  }
  function needleLine(s,key) {
    const v=needleAngle(s,key);
    if (v===null) return runName(key)+' · 未试跑';
    const turn=abs(v)<1e-9?'首尾同向':halfError(v)<=needleTolerance?'针尖倒扣'
      :(v>0?'逆偏 ':'顺偏 ')+fmt(abs(v))+' 弧度';
    return runName(key)+' · '+runDir(s.runs[key])+'跑 · '+turn;
  }
  const needleDevice = {
    init:()=>({a:0,b:2,dir:1,runs:{a:0,b:0,rim:0},last:null}),
    buttons:()=>[
      ...steps('a','甲扣',false),...steps('b','乙扣',false),['reverse','切换跑向'],
      ['run-a','跑甲路'],['run-b','跑乙路'],['run-rim','跑外圈']
    ],
    use(s,verb) {
      if (verb==='reverse') {
        s.dir*=-1;
        return yes('direction','下一趟'+runDir(s.dir)+'。已跑过的针迹保留。');
      }
      if (verb.startsWith('run-')) {
        const key=verb.slice(4);
        s.runs[key]=s.dir;
        s.last=key;
        return yes('tested',needleLine(s,key)+'。');
      }
      const key=verb[0], other=key==='a'?'b':'a', step=delta(verb);
      const next=m.mod(s[key]+step,8), occupied=next===s[other];
      s[key]=occupied?m.mod(next+step,8):next;
      s.runs.a=s.runs.b=0;
      if (s.last!=='rim') s.last=null;
      return changed((occupied?'让过另一只扣，':'')+runName(key)+'起点移到 '+(s[key]+1)+' 角。两路要分别重跑。');
    },
    read(s) {
      const tracks=[loopView(s,'a'),loopView(s,'b')], outer=loopView(s,'rim');
      return {
        lines:[
          '甲扣 '+(s.a+1)+'　乙扣 '+(s.b+1)+'　下趟'+runDir(s.dir),
          needleLine(s,'a'),needleLine(s,'b'),needleLine(s,'rim')
        ],
        plot:{
          a:s.a,b:s.b,dir:s.dir,vertices:octagon.map(p=>({...p})),rim:outer.path.map(p=>({...p})),
          chord:sample(32,t=>({...m.along(octagon[s.a],octagon[s.b],t)})),
          tracks,outer,last:s.last,tolerance:needleTolerance
        }
      };
    },
    check(s) {
      if (!s.runs.a || !s.runs.b) {
        const missing=['a','b'].filter(k=>!s.runs[k]).map(runName).join('、');
        return no('unrun',missing+'还没有本次切轨的针迹。');
      }
      const angles=['a','b'].map(k=>needleAngle(s,k));
      if (angles.every(v=>halfError(v)<=needleTolerance)) {
        return yes('clear','两支单头针都倒过来了。两张片可以各自扣入背面的槽。');
      }
      if (angles.every(v=>abs(v)<needleTolerance)) {
        return no('returned','两针都指回原方向。一边只是在原轨上折返，试着把两扣拉开。');
      }
      return no('partial','两针都偏了，却还没有倒扣。挪一只扣，试试两块更接近时的针迹。');
    }
  };

  // L09  Fermi 坐标中 s 固定的两条测地轨。整片移位，锁槽不必在画面中心。
  const gap=log(3), footTolerance=0.015, pitch=1/8;
  const limits=[[-1.375,1],[-0.875,1.5]];
  const railPoint=(side,u)=>m.place({x:0.08,y:-0.09},m.fermi((side-0.5)*gap,u));
  const freeFoot=other=>atanh(tanh(other)/cosh(gap));
  const feetAt=values=>values.map((u,i)=>railPoint(i,u));
  const lengthAt=values=>m.distance(...feetAt(values));
  const lastFeet=s=>s.history[s.history.length-1];
  function recordFeet(s,feet) {
    s.history.push(feet);
    if (s.history.length>33) s.history.shift();
  }
  const bridgeReady=feet=>feet.every(v=>abs(v)<=footTolerance);
  const legName=i=>i===0?'左脚':'右脚';
  const bridgeDevice = {
    init:()=>({history:[[0.875,-0.625]]}),
    buttons:()=>[
      ...steps('a','左脚',false),...steps('b','右脚',false),...steps('sync','同推',false),
      ['free-a','松左脚'],['free-b','松右脚'],['undo','退回上一步']
    ],
    use(s,verb) {
      if (verb==='undo') {
        if (s.history.length<=1) return stop('没有更早保留的脚位。仍可恢复初态。');
        s.history.pop();
        return changed('已回到上一步。桥长 '+fmt(lengthAt(lastFeet(s)))+'。');
      }
      const previous=lastFeet(s), next=previous.slice();
      if (verb.startsWith('free-')) {
        const i=verb==='free-a'?0:1;
        next[i]=freeFoot(previous[1-i]);
        if (abs(previous[i]-next[i])<1e-13) {
          return yes('held',bridgeReady(previous)?'两只脚都能入槽了。':legName(i)+'已立正，试松'+legName(1-i)+'。');
        }
      } else if (verb.startsWith('sync')) {
        // 同推总是同位移，不能把两只脚分别截到各自端点。
        const lower=max(limits[0][0]-previous[0],limits[1][0]-previous[1]);
        const upper=min(limits[0][1]-previous[0],limits[1][1]-previous[1]);
        const shift=clamp(pitch*delta(verb),lower,upper);
        if (abs(shift)<1e-13) return stop('一侧已经到头，改用单脚移动或往回推。');
        for (let i=0;i<2;i++) next[i]=clamp(previous[i]+shift,...limits[i]);
      } else {
        const i=verb[0]==='a'?0:1;
        next[i]=clamp(previous[i]+pitch*delta(verb),...limits[i]);
        if (abs(previous[i]-next[i])<1e-13) return stop(legName(i)+'抵到了轨端，换个方向。');
      }
      recordFeet(s,next);
      const diff=lengthAt(next)-lengthAt(previous);
      if (bridgeReady(next)) return changed('两只脚都进了锁槽范围。可以试放桥梁。');
      return changed(abs(diff)<0.00005?'桥长变化小于仪表末位。':(diff<0?'桥缩短了 ':'桥伸长了 ')+fmt(abs(diff))+'。');
    },
    read(s) {
      const offsets=lastFeet(s).slice(), feet=feetAt(offsets), length=m.distance(...feet);
      const angles=feet.map((p,i)=>abs(m.turn(railPoint(i,offsets[i]+0.1),p,feet[1-i])));
      const ready=offsets.map(v=>abs(v)<=footTolerance), inTolerance=bridgeReady(offsets);
      const history=s.history.slice(-12).map(lengthAt);
      const status=offsets.map((v,i)=>{
        const pull=freeFoot(offsets[1-i])-v;
        const arrow=abs(pull)<1e-10?'已立正':pull>0?'松开向上':'松开向下';
        return legName(i)+'夹角 '+fmt(angles[i])+' · '+arrow+(ready[i]?' · 可入槽':'');
      });
      return {
        lines:[
          '桥长 '+fmt(length)+'　锁桥跨度 '+fmt(gap)+'　角规直角 '+fmt(PI/2),
          ...status,
          inTolerance?'两脚均在锁槽范围内':'同推量相等 · 单松只动一脚 · 可撤销 '+(s.history.length-1)+' 步'
        ],
        plot:{
          rails:limits.map(([lo,hi],i)=>sample(32,t=>railPoint(i,lo+(hi-lo)*t))),
          feet,bridge:sample(32,t=>({...m.along(feet[0],feet[1],t)})),length,target:gap,
          angles,history,offsets,ready,tolerance:footTolerance,inTolerance
        }
      };
    },
    check(s) {
      const p=lastFeet(s);
      if (bridgeReady(p)) {
        // 只有主动落锁才吸附。每只脚的剩余位移均不超过机械余量。
        if (p[0]!==0 || p[1]!==0) recordFeet(s,[0,0]);
        return yes('clear','两只脚同时落进槽底。桥与两条轨各成直角。');
      }
      const pull=p.map((v,i)=>abs(v-freeFoot(p[1-i])));
      const i=pull[0]>=pull[1]?0:1;
      if (min(...pull)<1e-10) return no('one-level',legName(1-i)+'已立正，先别动它。试松'+legName(i)+'。');
      return no('miss','还不能落锁。看看哪一头的角规更歪，先松那一头。');
    }
  };

  // L11  上半平面 0≤x≤2、y≥1。墙上行程 s=log y，剩余面积 2e^(-s)。
  const windows=[6,12,24], filterLimit=128, ashTarget=2/3, ashTolerance=0.015;
  const filterPosition=i=>log(4)*i/filterLimit;
  const tailAt=s=>2*exp(-s);
  function weighing(s) {
    const filters=[s.a,s.b].map(filterPosition), levels=filters.map(exp);
    const cap=windows[s.window], tail=2/cap, [a,b]=filters.map(tailAt);
    const bins=[2-a,a-b,b], visible=[2-a,a-b,b-tail];
    const errors=bins.map(n=>n-ashTarget);
    return {filters,levels,cap,tail,bins,visible,errors,inTolerance:errors.every(v=>abs(v)<=ashTolerance)};
  }
  function separate(s) {
    return weighing(s).errors[0]>ashTolerance
      ? '两片相抵，中盘空了。前片往近处退，给中盘留出位置。'
      : '两片相抵，中盘空了。后片向远处推，给中盘留出位置。';
  }
  const ashDevice = {
    init:()=>({a:24,b:72,window:0}),
    buttons:()=>[...steps('a','前片'),...steps('b','后片'),['zoom','换检修窗']],
    use(s,verb) {
      if (verb==='zoom') {
        s.window=(s.window+1)%windows.length;
        return yes('window','检修窗换到 '+windows[s.window]+'。窗外还有 '+fmt(2/windows[s.window])+'，已计入末盘。');
      }
      const key=verb[0], from=s[key];
      const next=key==='a'?clamp(from+delta(verb),0,s.b):clamp(from+delta(verb),s.a,filterLimit);
      if (next===from) {
        return stop(s.a===s.b?separate(s):'已到滤片行程末端，可以向回移动。');
      }
      s[key]=next;
      if (s.a===s.b) return changed(separate(s));
      return changed(key==='a'?'前片已移动，末盘重量保持不变。':'后片已移动，第一盘重量保持不变。');
    },
    read(s) {
      const r=weighing(s);
      const abscissas=sample(96,t=>t*log(r.cap)).concat(r.filters).sort((a,b)=>a-b);
      const profile=abscissas.filter((x,i)=>i===0 || x-abscissas[i-1]>1e-13).map(x=>({x,y:tailAt(x)}));
      const weights=r.bins.map((v,i)=>fmt(v)+(abs(r.errors[i])<=ashTolerance?' 合':r.errors[i]>0?' 重':' 轻'));
      return {
        lines:[
          '前片 '+s.a+' 齿 · '+fmt(r.filters[0])+'　后片 '+s.b+' 齿 · '+fmt(r.filters[1]),
          '一盘 '+weights[0]+'　中盘 '+weights[1]+'　末盘 '+weights[2],
          '末盘可见 '+fmt(r.visible[2])+'　另含尾量 '+fmt(r.tail),
          '均分线 '+fmt(ashTarget)+'　限差 0.0150'+(r.inTolerance?'　均在容差内':'')
        ],
        plot:{
          ...r,filterTicks:[s.a,s.b],tickLimit:filterLimit,profile,target:ashTarget,tolerance:ashTolerance
        }
      };
    },
    check(s) {
      const r=weighing(s);
      if (r.inTolerance) return yes('clear','三盘的秤梁对齐了。换检修窗也可复核同一份灰。');
      if (s.a===s.b) return no('touching',separate(s));
      if (abs(r.errors[0])>ashTolerance) {
        return no('front',r.errors[0]<0?'第一盘偏轻，前片可以向远处推。':'第一盘偏重，把前片往近处退。');
      }
      return no('rear','第一盘已在刻槽内。'+(r.bins[2]>r.bins[1]?'末盘较重，向远处推后片。':'中盘较重，把后片往近处退。'));
    }
  };

  const devices={L01:barDevice,L06:needleDevice,L09:bridgeDevice,L11:ashDevice};
  function create(id) {
    const row=info.find(item=>item.id===id);
    if (!row) {
      if (base.list.some(item=>item.id===id)) return base.create(id);
      throw new RangeError('没有这张试片，请使用工间清单中的编号');
    }
    const d=devices[id];
    let s=d.init(), done=false;
    function view() {
      const verbs=d.buttons().concat([['check',id==='L09'?'落桥验收':'压片验收'],['reset','恢复初态']])
        .map(([verb,label])=>({verb,label}));
      return {...row,hints:row.hints.slice(),verbs,...d.read(s),done};
    }
    function use(verb) {
      if (verb==='reset') {
        s=d.init(); done=false;
        return yes('reset','已恢复初态。');
      }
      if (verb==='check') {
        const result=d.check(s);
        done=result.ok;
        return result;
      }
      if (!d.buttons().some(([key])=>key===verb)) return no('invalid','这台装置没有该动作。');
      const result=d.use(s,verb);
      if (result.ok && result.code==='changed') done=false;
      return result;
    }
    return Object.freeze({view,use});
  }
  world.workshop=Object.freeze({...base,list:Object.freeze([...base.list,...info]),create});
})(globalThis);

// —— src/workshop-closing.js ——
/* 两件收卷样片。复用同一把双曲测量尺，不向战役写入档位或解锁状态。 */
(function(root) {
  'use strict';
  const w=root.FP?.world,m=w?.survey,base=w?.workshop;
  if(!m||!base)throw new Error('请先载入测量尺与样片柜');
  const {PI,abs,min,max,cos,sin,cosh,acosh,acos}=Math;
  const ok=(code,text)=>({ok:true,code,text}),no=(code,text)=>({ok:false,code,text});
  const change=text=>ok('changed',text),stop=text=>no('stop',text);
  const fmt=x=>(abs(x)<.00005?0:x).toFixed(4),angle=x=>(x*180/PI).toFixed(2)+'°';
  const keys=(verb,label,fast)=>[-fast,-1,1,fast].map(n=>[verb+(n>0?'+':'')+n,label+(n>0?' +':' −')+abs(n)]);
  const delta=v=>Number(v.slice(v.search(/[+-]/)));
  const info=m.deepFreeze([
    {id:'L17',title:'两边吊运',goal:'两根索都要绷到铜线刻度。让它们各走一边，合吊同一只篮。',
      observe:'两索拴着同一只钩。穿索把其中一根改绕一周，卷钩沿柱转，推钩远离或靠近中线。过纸缝时两枚幅号一起变，索痕仍连续。换纸缝只挪图纸接头。图上反复画的是同一只钩，长度看表。',
      hints:['先试提一次。两张表一样长的时候，纸上能找出几道不同的索痕？',
        '只改穿一根。再卷钩，看一短一长的两条索能不能同时靠近中间。',
        '从初态按「乙绕左一周」。向正向卷钩，直到两索同长。保持卷筒不动，向外推钩，见两表都贴铜线就试提。']},
    {id:'L18',title:'铆模',goal:'底轨两端的角规已经铆死。让准线在同一侧交到一处，用第三只角模扣住交点。',
      observe:'图纸上的三角架缩印过。两个脚座只能一起翻面。留一道旧影再拉底轨，比较新顶点和旧顶点。「共端挡」使两线通向同一远端，挡位可从两侧退出。',
      hints:['留一道影，拉长底轨。脚下的两个角没动，顶上那只角呢？',
        '试一下共端挡，再往两边各走一齿。没有实际交点的那边装不了角模。',
        '挂上共端挡，向短处退。遇到顶角从偏窄变成偏宽，就逐齿回调到两边贴合。整架翻面也能铆。']}
  ]);
  const duplicates=info.filter(d=>base.list.some(t=>t.id===d.id));
  if(duplicates.length===info.length)return;
  if(duplicates.length)throw new Error('样片编号重复');

  // F(s,t) 为轴向、法向 Fermi 坐标。两索分开记覆盖空间中的端点，
  // 改换基本域只改纸上的层号，不增减绕行，不会使同一路忽然变成两路。
  const pitch=40,far=64,origin=m.fermi(0,-.5);
  const target=m.distance(origin,m.fermi(1,.65)),tolerance=.015;
  const ropeButtons=[...keys('roll','卷钩',5),...keys('push','推钩',5),
    ['left-a','甲绕左一周'],['right-a','甲绕右一周'],['left-b','乙绕左一周'],['right-b','乙绕右一周'],['cut','换纸缝']];
  function ropes(s) {
    const u=s.high/20,tick=s.x.slice(),cut=s.cut;
    const local=m.mod(tick[0]-20*cut,pitch)+20*cut;
    const copies=tick.map(n=>(n-local)/pitch);
    const ends=tick.map(n=>m.fermi(n/20,u));
    const lengths=ends.map(b=>m.distance(origin,b)),different=copies[0]!==copies[1];
    const ready=different&&lengths.every(l=>abs(l-target)<=tolerance);
    return {tick,u,delta:local/20,cut,origin:{...origin},copies,lengths,different,target,tolerance,ready,ends};
  }
  const winding=i=>i===0?'原幅':(i<0?'左':'右')+abs(i)+' 幅';
  const rope={
    init:()=>({x:[7,7],high:5,cut:-1}),buttons:ropeButtons,label:'试提吊篮',
    use(s,v) {
      if(v==='cut') {s.cut=s.cut===0?-1:0;return ok('paper','接头换了一处。两根索都没有动。');}
      if(v.startsWith('push')) {
        const h=min(24,max(0,s.high+delta(v)));
        if(h===s.high)return stop('横轨到头了。可以往回推。');
        const sign=h>s.high;s.high=h;
        return change(sign?'钩往外走，两根索一起变长。':'钩往中线走，两根索一起变短。');
      }
      const roll=v.startsWith('roll');
      const next=roll?s.x.map(x=>x+delta(v)):s.x.map((x,i)=>x+(v.endsWith(i?'b':'a')?(v.startsWith('left')?-pitch:pitch):0));
      if(next.some(x=>abs(x)>far))return stop('有一根索走到了卷筒尽头。先把最外面那根往中间绕回一周，或反向卷钩。');
      s.x=next;
      if(roll)return change('两只导口一起移动。横轨位置不变。');
      return change(next[0]===next[1]?'两根又压在同一道索痕上。':'改穿完毕。钩没动，去看哪只表变了。');
    },
    read(s) {
      const p=ropes(s);
      const paths=p.ends.map(b=>Array.from({length:65},(_,i)=>m.readFermi(m.along(origin,b,i/64))));
      const gauge=l=>abs(l-target)<=tolerance?'贴线':l>target?'够不到':'还松着';
      return {plot:{...p,paths},lines:[
        '纸上钩位 '+fmt(p.delta)+'　离中线 '+fmt(p.u)+'　'+(p.different?'分路 · 相隔 '+abs(p.copies[0]-p.copies[1])+' 幅':'同路'),
        ...p.lengths.map((l,i)=>(i?'乙':'甲')+'索　'+winding(p.copies[i])+'　'+fmt(l)+'　'+gauge(l)),
        '铜线 '+fmt(target)+'　限差 0.0150'
      ]};
    },
    check(s) {
      const p=ropes(s);
      if(!p.different)return no('same','秤梁歪了。两根索穿的是同一道口。抽出其中一根，改走另一边。');
      if(p.ready)return ok('clear','吊篮平平地离开了地面。两边送上来的，是同一只钩。');
      if(abs(s.x[0]-s.x[1])>pitch)return no('turns','中间还空着导口。有一根多绕了，先退掉一周。');
      if(s.x[0]!==-s.x[1])return no('balance','一头先吃力。卷钩往'+(s.x[0]+s.x[1]>0?'负':'正')+'向走，让长的一头短下来。');
      return no('reach',p.lengths[0]<target?'两索一样松。把钩再往外推。':'两根都够不到。把钩往中线退。');
    }
  };

  // c 以 .01 为一齿。极限挡是一个由解析式定义的独立槽位，不把近似值吸到无穷。
  const A=PI/4,B=PI/3,C=PI/6,cosC=cos(C),critical=acosh((1+cos(A)*cos(B))/(sin(A)*sin(B)));
  const slots=Array.from({length:111},(_,i)=>(55+i)/100);
  const slot=slots.findIndex(x=>x>critical);
  slots.splice(slot,0,critical);
  function template(index,sign) {
    const c=slots[index],left=m.fermi(-c/2,0),right=m.fermi(c/2,0);
    const q=index===slot?1:cosh(c)*sin(A)*sin(B)-cos(A)*cos(B);
    const mode=index===slot?'limit':index<slot?'finite':'apart';
    const gamma=mode==='finite'?acos(q):null;
    const bearings=[sign*A,sign*(PI-B)];
    const ideal=[left,right].map((p,i)=>m.place(p,m.polar(bearings[i])));
    let apex=null;
    if(gamma!==null) {
      const b=acosh((cos(B)+cos(A)*q)/(sin(A)*sin(gamma)));
      apex=m.advance(left,bearings[0],b);
    }
    const ready=mode==='finite'&&abs(q-cosC)<=.01;
    return {left,right,apex,ideal,mode,sign,bearings,c,angle:gamma,target:C,cosine:q,critical,ready};
  }
  function drawing(k,sign) {
    const p=template(k,sign);
    // 用局部圆盘半径均分已知射线。最后一个采样是方向标，不作为有限测点。
    const rays=[p.left,p.right].map((a,i)=>Array.from({length:81},(_,j)=>m.place(a,m.polar(p.bearings[i],j/80))));
    return {...p,rays};
  }
  const rivet={
    init:()=>({i:25,sign:1,mark:null}),buttons:[...keys('rail','底轨',10),['limit','共端挡'],['flip','翻转两脚'],['mark','留一道旧影']],label:'扣上角模',
    use(s,v) {
      if(v==='mark') {s.mark=[s.i,s.sign];return ok('paper','旧影已压在背纸上。可以沿原轨重试。');}
      if(v==='flip'){s.sign*=-1;return change('两脚已翻到另一侧。开口不动。');}
      const i=v==='limit'?slot:min(slots.length-1,max(0,s.i+delta(v)));
      if(i===s.i)return stop(v==='limit'?'已经在共端挡。':'底轨到头了。可反向回调。');
      s.i=i;
      return change(i===slot?'两根线通往同一远端。':i>slot?'两束准线分开了。':'脚座已锁，试一试顶角。');
    },
    read(s) {
      const p=drawing(s.i,s.sign),fit=p.ready?'贴合':p.angle>C?'偏宽':'偏窄';
      const mark=s.mark?drawing(...s.mark):null;
      return {plot:{...p,mark},lines:[
        '底轨 '+fmt(p.c)+'　'+(p.sign>0?'正装':'翻装')+'　'+(p.mode==='limit'?'共端挡':'常规挡'),
        '左脚 '+angle(A)+'　右脚 '+angle(B)+'　角模 '+angle(C),
        p.mode==='finite'?'顶角 '+angle(p.angle)+'　'+fit:p.mode==='limit'?'同一远端 · 没有有限交点':'远端各自分开 · 没有交点',
        '角模槽口约 '+angle(acos(cosC+.01))+' 至 '+angle(acos(cosC-.01)),
        mark?'旧影底轨 '+fmt(mark.c)+'　'+(mark.sign>0?'正装':'翻装')+'　'+(mark.angle!==null?angle(mark.angle):mark.mode==='limit'?'共端':'分离'):'可以留一道旧影，对照两次装配。'
      ]};
    },
    check(s) {
      const p=template(s.i,s.sign);
      if(p.mode==='apart')return no('apart','两束准线从两边溜走了。把底轨收短。');
      if(p.mode==='limit')return no('limit','两线共用远端，铆钉却无处可落。从这里收短一齿再看。');
      if(!p.ready)return no('fit',p.angle>C?'顶角撑在模外。把两脚再分开一点。':'顶角在模里打晃。把底轨收短一点。');
      return ok('clear','三只角规一起咬紧。这一副不能照缩印图缩小，翻到背面却还能扣上。');
    }
  };
  function create(id) {
    const row=info.find(item=>item.id===id);
    if(!row)return base.create(id);
    const device=id==='L17'?rope:rivet;
    let state=device.init(),done=false;
    const verbs=[...device.buttons,['check',device.label],['reset','恢复初态']];
    function view() {
      return {...row,hints:[...row.hints],verbs:verbs.map(([verb,label])=>({verb,label})),done,...device.read(state)};
    }
    function use(action) {
      if(action==='reset'){state=device.init();done=false;return ok('reset','装置、纸样和手柄都已复位。');}
      if(action==='check'){const reply=device.check(state);done=reply.ok;return reply;}
      if(!device.buttons.some(([key])=>action===key))return no('invalid','这件装置没有该操作。');
      const r=device.use(state,action);
      if(r.code==='changed')done=false;
      return r;
    }
    return Object.freeze({view,use});
  }
  w.workshop=Object.freeze({...base,list:Object.freeze([...base.list,...info]),create});
})(globalThis);

// —— src/runtime.js ——
// FP.world 1.0。无 DOM、无网络、无其他模块依赖。结局、暗门与章节进度仅由已验证的事件产生。
(function(root) {
  'use strict';
  const w=root.FP.world, m=w.survey, nav=w.navigation;
  const {story,jobs,rooms,puzzles,ruleTools}=w, {yes,no}=ruleTools;
  const ID='20261226-fifth-world', FORMAT=1;
  const even=()=>Array(8).fill(false);
  const blank=()=>Array(8).fill(0);
  const clone=value=>structuredClone(value);
  const levels=story.chapters.map((v,i)=>({
    id:i,key:'r'+i,title:v.title,place:v.place,job:jobs[i].name,
    rooms:Object.values(rooms).filter(r=>r.ch===i).map(r=>r.id),
    entry:'r'+i,previous:i?i-1:null,next:i===7?null:i+1
  }));
  function context(s) {
    const room=rooms[s.room], chapter=room.ch;
    return {chapter,room:room.id,done:s.clear[chapter],opened:s.opened[chapter],wind:s.wind};
  }
  function initialState() {
    const s={
      room:'r0',cell:'floor',p:{x:0,y:0},yaw:0,wind:0,
      clear:even(),opened:even(),notes:even(),taken:even(),hints:blank(),sideHints:blank(),
      visited:even(),puzzles:puzzles.map(rule=>rule.init()),relay:w.relay.init(),anglePaper:false,attached:false,marks:[],hiddenPin:false,aim:null,pending:null,ending:null
    };
    nav.enter(s,'r0');s.visited[0]=true;
    return s;
  }
  const missing=s=>story.witnessRequires.filter(i=>!s.taken[i]);
  const doorOpen=(s,o)=>o.gate==='none'||(o.gate==='clear'?s.clear[rooms[s.room].ch]:s.opened[rooms[s.room].ch]);
  const ending=id=>story.endings.find(e=>e.id===id);
  function menu(s,obj) {
    if(s.ending) return [];
    const ctx=context(s), i=ctx.chapter, id=obj.id;
    const paper=s.clear[3]?[['fold','拼角纸 · 残缺的第五行']]:[];
    if(obj.kind==='inscription') return [['read','查阅门额'],...paper];
    if(obj.kind==='artifact'||obj.kind==='secret') return [['read',obj.kind==='secret'?'取阅底稿':'查阅']];
    if(i===3&&ctx.done&&id==='brake') return paper;
    if(obj.kind==='door') return [['enter',doorOpen(s,obj)?'通过':'检查门闩']];
    if(ctx.room==='relay') return w.relay.menu(s.relay,id);
    if(obj.kind==='seam') return [['cross','沿中线跨过接缝']];
    if(i===7&&ctx.done&&id==='desk') {
      if(s.pending) return [['confirm','确认 · '+ending(s.pending).label],['cancel','暂缓，保留回程']];
      return [['attach',s.attached?'查看复核附页':'把早班收条接到秦苹名下'],...story.endings.map(e=>['plan-'+e.id,e.label+(e.id==='witness'&&missing(s).length?' · 缺件':'')]),...paper];
    }
    return puzzles[i].menu(s.puzzles[i],id,ctx);
  }
  function paperText(s) {
    const pair=w.instruments.crosscut(s.puzzles[3]);
    const degree=a=>Math.round(a*180/Math.PI)+'°';
    const mark=pair[0];
    return '第五行 · 旧拓本\n一直线横截两线，若同侧的两个内角合起来小于两个直角，把那两线一直延长，它们就在这一侧相遇。\n\n'
      +'把「'+mark.glyph+'」侧的两枚角印拼到拐尺上。总站 '+degree(mark.alpha)+'，旧轨 '+degree(mark.beta)+'。还差 '+degree(mark.gap)+' 才能拼平。\n'
      +'另一侧换用通往「'+pair[1].glyph+'」的分流轨，纸缝一样宽。两次都只有窗沿共字，图内没有交点。\n\n'
      +'舒宜的批注　窗沿是延长镜的画法。我量到哪里，就签在哪里。';
  }
  function narrative(s,o) {
    const i=rooms[s.room].ch,chapter=story.chapters[i];
    if(o.kind==='inscription') return yes(story.inscription.map((row,j)=>['Ⅰ','Ⅱ','Ⅲ','Ⅳ'][j]+'　'+row).join('\n')+'\nⅤ　'+story.scar,'inscription');
    const secret=o.kind==='secret',flags=secret?s.taken:s.notes;
    const record=secret?chapter.secret:chapter.artifact;
    const result=yes(record.title+'\n'+record.text,flags[i]?'reread':secret?'evidence':'artifact');
    flags[i]=true;
    return result;
  }
  function transfer(s,o) {
    const i=rooms[s.room].ch;
    if(!doorOpen(s,o)) {
      if(o.gate==='secret') return no(s.clear[i]?jobs[i].side:'夹层门还扣着。先完成本间的工单。','locked');
      return no('通行凭据还没压出来。'+jobs[i].goal,'locked');
    }
    const from=s.room,portal=rooms[from].portals.find(u=>u.id===o.id);
    s.pending=null;s.marks=[];s.hiddenPin=false;s.aim=null;
    nav.enter(s,o.to,portal.returnId);
    const next=rooms[s.room], fresh=!s.visited[next.ch];
    s.visited[next.ch]=true;
    if(i===4&&s.puzzles[4].trip.length&&!s.opened[4]) {
      s.puzzles[4].trip=[];s.puzzles[4].spoiled=false;
    }
    const msg=next.id==='relay'?(s.relay.complete?'机房静下来了。四个印还在那张纸上。':s.relay.sleeves.length?'回到传印间。铜套留在你装上去的地方。':story.relay.arrival):
      next.kind==='vault'?(s.taken[next.ch]?'这份原件已经装入随身夹。还可以对着存根重读。':'门背后夹着一份原件。取阅才会装入随身夹。'):
      next.kind==='spur'?'门楣下有一对钉孔。这里有自己的一张台。'+spurTask(context(s),s.puzzles[7]):
      fresh?story.chapters[i].transition+'\n'+story.chapters[next.ch].arrival:'回到'+next.title+'。';
    return {...yes(msg,'enter'),from,to:s.room,firstVisit:fresh};
  }
  // 附页只作来源分列。补取底联后才可抄录领牌时刻，不能填作进井时刻。
  function addendum(s) {
    const a=story.addendum;
    const rows=[a.he,a.qin];
    const notes=[s.taken[4]?a.stub:null,s.taken[6]?a.map:null].filter(Boolean);
    const text=[a.caption,'原表　'+a.former,'收条　'+a.source,...rows,...notes,a.blank,a.last].join('\n');
    return {title:a.title,text,rows,notes,blank:a.blank};
  }
  function decision(s,verb) {
    if(verb==='attach') {
      const page=addendum(s);
      const result=yes(page.title+'\n'+page.text,s.attached?'reread':'addendum');
      s.attached=true;
      return result;
    }
    if(verb==='cancel') {s.pending=null;return yes('把手放回。可以回去补取原件。','cancel');}
    if(verb==='confirm') {
      const e=ending(s.pending);
      if(!e||e.id==='witness'&&missing(s).length) return no('交接材料不全。','locked');
      s.ending=e.id;s.pending=null;
      return {...yes(e.text,'ending'),ending:e.id};
    }
    const e=ending(verb.slice(5)),need=missing(s);
    if(e.id==='witness'&&need.length) {
      const list=need.map(i=>'第'+ruleTools.seq[i-1]+'章「'+story.chapters[i].secret.title+'」');
      return no('申请留点尚缺 '+list.join('、')+'。可从回程门补取。'+story.disposition,'missing');
    }
    s.pending=e.id;
    return yes(e.label+'\n'+e.cost+'\n'+story.disposition+'\n再次确认才会落闸。','proposal');
  }
  function interact(s,id,verb,replay=false) {
    const o=nav.getObject(rooms[s.room],id);
    if(!o) return no('此处没有这件物品。','unknown');
    if(s.cell!==o.cell||(!replay&&!nav.near(s,o))) return no('离得太远。可以先走近'+o.name+'。','far');
    if(!menu(s,o).some(a=>a[0]===verb)) return no('这项操作目前不可用。','unavailable');
    if(verb==='fold') {
      const action=yes(paperText(s),s.anglePaper?'reread':'fifth');
      s.anglePaper=true;
      return action;
    }
    if(o.kind==='door') return transfer(s,o);
    if(s.room==='relay') return w.relay.act(s.relay,id,verb);
    if(['inscription','artifact','secret'].includes(o.kind)) return narrative(s,o);
    if(o.kind==='seam') return no('跨缝须通过连续步行。','movement');
    const ctx=context(s),i=ctx.chapter;
    if(i===7&&ctx.done&&id==='desk') return decision(s,verb);
    const result=puzzles[i].act(s.puzzles[i],id,verb,ctx);
    if(result.grant==='clear') {
      s.clear[i]=true;
      result.text+='\n'+story.chapters[i].cleared;
      if(i===5&&!s.notes[5]) result.text+='\n铜管下那只倒扣的饭盒里，还夹着一张复写纸。';
      if(i===7) result.text+='\n'+story.chapters[i].transition;
    } else if(result.grant==='secret') {
      s.opened[i]=true;
      result.text+='\n可进入夹层取阅原件。';
    }
    return result;
  }
  function hint(s) {
    const {chapter:i,done,opened}=context(s);
    if(s.room==='relay') return w.relay.hint(s.relay);
    if(rooms[s.room].kind==='vault') return yes(s.taken[i]?'已经把这份原件装进随身夹。从回程门回到工间。':'你已经在夹层里了。走到原件前取阅，才能带回去。','observation');
    if(opened) return yes(s.taken[i]?(i===7?'去交接桌复核处置。':'本间已完成。回程和下一站都可通行。'):'进入本间的暗门，取阅夹层里的原件。','observation');
    const counts=done?s.sideHints:s.hints, choices=done?jobs[i].sideHints:jobs[i].hints;
    const was=counts[i];
    counts[i]=Math.min(3,was+1);
    return yes('提示 '+counts[i]+' / 3　'+choices[counts[i]-1],was>=3?'observation':'hint');
  }
  function reset(s) {
    const {chapter:i,done,opened}=context(s);
    if(s.room==='relay') return w.relay.reset(s.relay);
    if(!done) s.puzzles[i]=puzzles[i].init();
    else if(!opened) {
      const extras=[['knot'],['diagonal','star'],['checks','leg'],['cup'],['trip','spoiled'],['beacon','stage'],['flip','quarter'],['reverseBase']];
      const clean=puzzles[i].init();
      for(const k of extras[i]) s.puzzles[i][k]=clean[k];
    }
    s.pending=null;
    return yes(done?(opened?'已完成的记录原样保留。':'只复位了夹层机关。通行凭据保留。'):'本间的试验器件已复位，随身原件和其他工单保留。','reset');
  }
  function ruler(s,tool) {
    const r=rooms[s.room],p=s.marks;
    if(tool==='hide'&&p.length<=1) {
      if(!p.length) p.push({...s.p});
      s.hiddenPin=true;s.aim=null;return yes('甲钉已遮好。留在本间走两段路。凭印象面向甲钉，按 G 指回去。','conceal');
    }
    if(tool==='show'&&s.hiddenPin) {s.hiddenPin=false;return yes('揭开甲钉。','reveal');}
    if(tool==='aim'&&p.length) {
      const a=w.field.homing(r,s.p,s.yaw,p[0]);
      if(!a) return no('距甲钉太近，先走远一些。','near-pin');
      s.aim={p:{...s.p},yaw:s.yaw};s.hiddenPin=false;
      return yes(a.lines.join('\n'),'aim');
    }
    if(tool==='pin') {
      if(p.length>=3) return no('三钉已经齐全。可拔掉末钉或重放。','full');
      if(p.some(q=>w.field.tooClose(w.field.shortest(r,s.p,q).d))) return no('太靠近原钉。走远一些再放。','near-pin');
      s.hiddenPin=false;p.push({...s.p});return yes('留下'+w.field.letters[p.length-1]+'钉。','pin');
    }
    if(tool==='undo'&&p.length) {
      p.pop();
      if(!p.length) {s.aim=null;s.hiddenPin=false;}
      return yes('拔下末钉。','unpin');
    }
    if(tool==='reverse'&&p.length===3) {
      [p[1],p[2]]=[p[2],p[1]];
      return yes('保留甲钉，对调乙、丙。测线换了方向。','reverse');
    }
    if(tool==='clear') {s.marks=[];s.hiddenPin=false;s.aim=null;return yes('收好量尺。工单原样保留。','unpin');}
    return no('这一步还没有可用的测点。','unavailable');
  }
  function passage(s,kind,value) {
    const r=rooms[s.room];
    if(kind==='w'&&r.quotient&&(value===1||value===-1)) {
      s.wind+=value; return true;
    }
    if(kind==='t'&&(r.id==='r4'||r.id==='relay')&&nav.adj(r,s.cell,value)) {
      if(r.id==='r4') puzzles[4].onTile(s.puzzles[4],s.cell,value,context(s));
      s.cell=value;return true;
    }
    return false;
  }
  function replayRow(s,row) {
    if(!Array.isArray(row)||s.ending) return false;
    if(row[0]==='u'&&row.length===3) return interact(s,row[1],row[2],true).ok;
    if(row[0]==='h'&&row.length===1) return hint(s).ok;
    if(row[0]==='r'&&row.length===1) return reset(s).ok;
    return row.length===2&&passage(s,row[0],row[1]);
  }
  function restore(data) {
    let saved;
    try {saved=typeof data==='string'?JSON.parse(data):clone(data);} catch {throw new TypeError('无法读取世界存档');}
    // 控制外部文件体积由宿主在读取前完成。世界本身能读回自己产生的长会话。
    if(!saved||saved.id!==ID||saved.version!==FORMAT||!Array.isArray(saved.actions))
      throw new TypeError('存档不属于本版本，或缺少动作记录');
    const s=initialState();
    const walked=new Set([s.cell]);
    for(const [j,row] of saved.actions.entries()) {
      const from=s.room;
      if(!replayRow(s,row)) throw new RangeError('存档动作不可达 · '+j);
      if(from!==s.room) walked.clear();
      walked.add(s.cell);
    }
    const {pose}=saved;
    if(!pose||pose.room!==s.room||pose.cell!==s.cell||!Number.isFinite(pose.yaw)||!nav.legalPose(rooms[s.room],pose.p,s.cell))
      throw new RangeError('存档终点与已走路线不符');
    s.p=m.point(pose.p.x,pose.p.y);s.yaw=Math.abs(pose.yaw)<=Math.PI?pose.yaw:m.wrap(pose.yaw);
    const points=Object.hasOwn(pose,'marks')?pose.marks:[],r=rooms[s.room];
    if(!Array.isArray(points)||points.length>3) throw new RangeError('量尺记录不完整');
    for(const v of points) {
      if(!r.cells.some(cell=>walked.has(cell.id)&&nav.legalPose(r,v,cell.id))||s.marks.some(q=>w.field.tooClose(w.field.shortest(r,v,q).d)))
        throw new RangeError('量尺测点无效');
      s.marks.push(m.point(v.x,v.y));
    }
    if(Object.hasOwn(pose,'hiddenPin')) {
      if(typeof pose.hiddenPin!=='boolean'||(pose.hiddenPin&&points.length!==1)) throw new RangeError('遮钉记录无效');
      s.hiddenPin=pose.hiddenPin;
    }
    if(Object.hasOwn(pose,'aim')&&pose.aim!==null) {
      const a=pose.aim;
      if(!a||s.hiddenPin||!points.length||!Number.isFinite(a.yaw)||Math.abs(a.yaw)>Math.PI||
         !r.cells.some(cell=>walked.has(cell.id)&&nav.legalPose(r,a.p,cell.id))||
         !w.field.homing(r,a.p,a.yaw,s.marks[0])) throw new RangeError('指归记录无效');
      s.aim={p:m.point(a.p.x,a.p.y),yaw:a.yaw};
    }
    if(s.ending&&!nav.near(s,nav.getObject(rooms.r7,'desk')))
      throw new RangeError('已交接的终点必须在交接桌旁');
    return {s,ledger:saved.actions};
  }
  function spurTask(ctx,p) {
    if(ctx.done) return '两处工位已分别归档。回交接环，去交接桌复核处置。';
    if(p.checked) return '廊七的独立印已核实。回交接环，在交接桌按工位夹纸。';
    if(p.foil===null) return p.copy?'选一枚与环七不同的印，盖好后核实。':'这里可先留印。回环七取到绕行复印后，再来核实。';
    if(!p.copy) return '廊七的印已留下。回环七取到绕行复印后，再来核实。';
    if(p.foil===p.stamp) return '两座台的印形相同。换一枚廊七的印再核实。';
    return '两张纸都在了。在廊七台前核实独立印。';
  }
  function buildView(s,last) {
    const r=rooms[s.room],ctx=context(s),i=r.ch,annex=r.id==='relay';
    const p=annex?s.relay:s.puzzles[i],job=jobs[i];
    const objects=r.objects.map(o=>{
      const verbs=menu(s,o).map(([verb,label])=>({verb,label}));
      return {...o,verbs,near:nav.near(s,o),distance:w.field.shortest(r,s.p,o.p).d,chartDistance:m.distance(s.p,o.p),
        locked:o.kind==='door'&&!doorOpen(s,o),
        collected:o.kind==='artifact'?s.notes[i]:o.kind==='secret'?s.taken[i]:false};
    });
    const mainHints=job.hints.slice(0,s.hints[i]),extraHints=job.sideHints.slice(0,s.sideHints[i]);
    const inventory=[];
    for(const [ch,chapter] of story.chapters.entries()) {
      if(s.notes[ch]) inventory.push({ch,kind:'artifact',...chapter.artifact});
      if(s.taken[ch]) inventory.push({ch,kind:'secret',...chapter.secret});
    }
    const survey=w.field.inspect(r,s.marks);
    survey.hidden=s.hiddenPin;
    survey.aim=s.aim?w.field.homing(r,{...s.aim.p},s.aim.yaw,{...s.marks[0]}):null;
    if(s.hiddenPin) survey.lines=['甲钉已遮。面向你记得的起点，再按 G 留一道指痕。'];
    if(survey.aim) survey.lines.unshift(...survey.aim.lines);
    const task=s.ending?'交接已归档 · '+ending(s.ending).label:
      annex?(p.complete?'角样已收齐。空表字样夹在随身夹里。回底联柜，或复位再试。':w.relay.job.goal):
      r.kind==='vault'?(s.taken[i]?'原件已装入随身夹，可以回程。':'取阅这间夹层里的原件。'):
      r.kind==='spur'?spurTask(ctx,p):
      !ctx.done?job.goal:(i===7?'在交接桌选处置方案，复核后落闸。':'去往下一站，或留下来查夹层。');
    return {
      chapter:i,title:story.chapters[i].title,room:r.id,place:r.title,roomKind:r.kind,
      displayTitle:i===1&&!ctx.done&&p.path.length<5?story.chapters[i].place:story.chapters[i].title,
      pose:{p:{...s.p},yaw:s.yaw,cell:s.cell,wind:s.wind},objects,
      job:annex?w.relay.job.name:job.name,task,observe:annex?w.relay.job.observe:ctx.done?null:job.observe,
      extra:r.id==='a4'?'背后还有一扇门，通往传印间。可去试机，取底联不需要开机。':
        ctx.done&&!s.ending&&r.kind==='main'?(ctx.opened?(s.taken[i]?'夹层原件已取。':'暗门已开。进入夹层取件。'):job.side):null,
      hints:annex?w.relay.job.hints.slice(0,p.hints):ctx.done?extraHints:mainHints,mainHints,extraHints,
      instrument:clone(annex?w.relay.read(p):puzzles[i].read(p,ctx)),mechanism:clone(p),inventory,survey,
      annex:annex?{id:'L15',complete:p.complete}:null,printSlip:s.relay.earned?story.relay:null,
      evidence:story.evidence.filter(e=>s.taken[e.chapter]),missing:i===7?missing(s):[],
      anglePaper:s.anglePaper?{text:paperText(s),angles:w.instruments.crosscut(s.puzzles[3])}:null,
      needleStub:s.clear[2]?puzzles[2].stub(s.puzzles[2]):null,
      addendum:s.attached?addendum(s):null,
      flags:{clear:[...s.clear],opened:[...s.opened],taken:[...s.taken],notes:[...s.notes],visited:[...s.visited]},
      done:ctx.done,opened:ctx.opened,pending:ending(s.pending)??null,ending:ending(s.ending)??null,
      last:clone(last)
    };
  }

  function create(options={}) {
    const restoring=Object.hasOwn(options,'save');
    const {s,ledger}=restoring?restore(options.save):{s:initialState(),ledger:[]};
    let last=yes(!restoring?story.opening+'\n'+story.chapters[0].arrival:
      s.ending?ending(s.ending).text:'已回到'+rooms[s.room].title+'。',s.ending?'ending':'loaded');
    const events=[];
    function notify(kind,value) {
      if(!passage(s,kind,value)) throw new Error('出现非相邻移动');
      ledger.push([kind,value]);
      events.push(kind==='w'?{type:'seam',direction:value,net:s.wind}:{type:'cell',cell:value});
    }
    function action(a) {
      if(s.ending) return no('这一份交接已经完成。可以另开落闸前的副本。','ended');
      if(!a||typeof a!=='object') return no('无效动作。','invalid');
      if(a.type==='ruler') return ruler(s,a.tool);
      if(a.type==='turn') {
        if(!Number.isFinite(a.radians)) return no('转角应为有限弧度。','invalid');
        s.yaw=m.wrap(s.yaw+a.radians);
        return yes('','turn');
      }
      if(a.type==='move') {
        const {forward:f=0,right=0}=a;
        if(!Number.isFinite(f)||!Number.isFinite(right)) return no('步长超出范围。','invalid');
        const length=Math.hypot(f,right);
        if(length>2+8*Number.EPSILON) return no('步长超出范围。','invalid');
        const scale=length>2?2/length:1;
        const result=nav.walk(s,f*scale,right*scale,notify);
        return {...yes(result.blocked?'到墙边了。':'','move'),...result};
      }
      if(a.type==='guide') {
        const o=nav.getObject(rooms[s.room],a.id);
        if(!o) return no('本间没有这个目的地。','unknown');
        const result=nav.guide(s,a.id,notify);
        return {...(result.blocked?no('受墙边阻挡。退离墙边再试。','blocked'):yes('走到'+o.name+'。','guide')),...result};
      }
      if(a.type==='hint'||a.type==='reset') {
        const result=a.type==='hint'?hint(s):reset(s);
        if(result.code!=='observation') ledger.push([a.type==='hint'?'h':'r']);
        return result;
      }
      if(a.type==='use') {
        const o=nav.getObject(rooms[s.room],a.id);
        if(o?.kind==='seam'&&a.verb==='cross') {
          if(!nav.near(s,o)) return no('请先走到口子前。','far');
          const previous=s.wind, travelled=nav.crossSeam(s,o.id==='plus'?1:-1,notify);
          if(s.wind===previous) return no('未能通过接缝。','blocked');
          const report=w.instruments.crossing(s.puzzles[7],context(s),s.wind-previous);
          return {...yes(report.text,'cross'),...travelled};
        }
        const result=interact(s,a.id,a.verb);
        if(result.ok&&!['observation','reread','inscription'].includes(result.code)) ledger.push(['u',a.id,a.verb]);
        return result;
      }
      return no('无法识别的动作。','invalid');
    }
    function dispatch(a) {
      events.length=0;
      const result=action(a);
      if(!['move','turn'].includes(result.code)) {
        last=clone(result);
        events.push({type:result.code,room:s.room,chapter:rooms[s.room].ch,text:result.text});
      }
      return {...result,events:clone(events)};
    }
    const save=()=>({id:ID,version:FORMAT,actions:clone(ledger),
      pose:{room:s.room,cell:s.cell,p:{...s.p},yaw:s.yaw,marks:clone(s.marks),hiddenPin:s.hiddenPin,aim:clone(s.aim)}});
    function beforeEnding() {
      const data=save();
      if(s.ending) data.actions.pop();
      if(s.ending||s.pending) {
        // 从提出该方案前分支，保留此后无关的行走、收件与提示。
        const at=data.actions.findLastIndex(row=>row[0]==='u'&&row[1]==='desk'&&row[2].startsWith('plan-'));
        if(at>=0) data.actions.splice(at,1);
      }
      return create({save:data});
    }
    return Object.freeze({
      dispatch,view:()=>buildView(s,last),save,serialize:()=>JSON.stringify(save()),beforeEnding,
      scene:()=>rooms[s.room],snapshot:()=>clone(s),route:id=>clone(nav.route(s,id)),
      pose:()=>({room:s.room,cell:s.cell,p:{...s.p},yaw:s.yaw,wind:s.wind}),
      guide:id=>dispatch({type:'guide',id}),use:(id,verb)=>dispatch({type:'use',id,verb}),
      ruler:tool=>dispatch({type:'ruler',tool}),
      move:(forward,right=0)=>dispatch({type:'move',forward,right}),
      turn:radians=>dispatch({type:'turn',radians}),
      hint:()=>dispatch({type:'hint'}),reset:()=>dispatch({type:'reset'})
    });
  }
  Object.assign(w,{id:ID,version:'1.0.0',saveVersion:FORMAT,levels:m.deepFreeze(levels),create,
    load:save=>{
      if(save===undefined) throw new TypeError('缺少世界存档');
      return create({save});
    }});
})(globalThis);
