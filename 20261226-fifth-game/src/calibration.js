// D's integration fixture is also a playable short outside the main campaign.
// No FP.world is registered here. Measurements come from the active geometry layer.
(function installCalibration(global) {
  'use strict';
  const game = (global.FP ??= {}).game ??= {};
  const chapters = [
    {id:'relay',title:'断开的电路',summary:'在山外的校准间恢复供电，打开内闸。'},
    {id:'rule',title:'同长的影子',summary:'用三枚基准钉检查一张缩印底图。'}
  ];
  const text = {
    receipt: {
      type:'document',id:'receipt',title:'电工留的字条',
      text:'拆闸那天我带走了一截线。早上来拿工具，看见线还挂在墙上，两头又接在了一起。\n\n新的熔芯在进门正中。取出来，装进右手的联锁箱。过闸以后，压一下升降机的白钮。'
    },
    proof:{
      type:'document',id:'proof',title:'铜尺背面的划痕',
      text:'我把图上两段一样长的线剪下来。确实能叠在一起。\n\n可把铜尺搬到东边，杆头刚好够不着。第二次带了两把尺。第三次没再带图。'
    },
    memo:{
      type:'document',id:'memo',title:'底图校验单 03',
      text:'在圆盘底图上，三座的横坐标为 0、0.3、0.6，纵坐标均为 0。制图员在两段旁各盖了一个「等长」。\n\n请把三座的中心位置抄进观察仪。长杆送往较远的一跨。若两跨相等，照原单领料。'
    }
  };
  function create(g) {
    const k = (x,y) => g.fromKlein({x,y});
    const chamber = [[-.91,-.26],[-.42,-.81],[.26,-.81],[.945,-.25],
      [.945,.25],[.26,.81],[-.42,.81],[-.91,.26]].map(a=>k(...a));
    const bench = [[-.76,-.58],[.38,-.875],[.945,-.25],[.945,.25],[.42,.87],[-.63,.68]].map(a=>k(...a));
    const centers = [{x:0,y:0},{x:.30,y:0},{x:.60,y:0}];
    const ab = g.distance(centers[0],centers[1]), bc = g.distance(centers[1],centers[2]);
    const answer = Math.abs(ab-bc) < 1e-8 ? 'equal' : ab > bc ? 'AB' : 'BC';
    const spawn = state => state.chapter === 'relay' ? {p:{x:-.39,y:0},yaw:0,pitch:-.025} :
      {p:{x:.105,y:-.42},yaw:g.bearing({x:.105,y:-.42},centers[1]),pitch:-.02};
    function start(which = 'relay') {
      if (!chapters.some(ch=>ch.id===which)) throw new Error('未知校准场地');
      return {chapter:which,fuse:which === 'rule' ? 'fixed':'box',seen:[],docs:[],ended:false};
    }
    function valid(s) {
      const unique = (v,keys) => Array.isArray(v) && v.length <= keys.length &&
        v.every(item=>keys.includes(item)) && new Set(v).size === v.length;
      return !!s && (s.chapter === 'relay' || s.chapter === 'rule') && ['box','held','fixed'].includes(s.fuse) &&
        unique(s.seen,['A','B','C']) && unique(s.docs,Object.keys(text)) && typeof s.ended === 'boolean' &&
        (s.chapter === 'rule' ? s.fuse === 'fixed' : !s.seen.length && !s.ended && s.docs.every(id=>id==='receipt')) &&
        (!s.ended || s.seen.length === 3);
    }
    function scene(s) {
      const relay = s.chapter === 'relay', power = s.fuse === 'fixed';
      const boundary = relay ? chamber : bench;
      const walls = boundary.map((a,i) => ({id:'shell-'+i,a,b:boundary[(i+1)%boundary.length],
        material:['concrete','panel','metal','panel','tile','metal','concrete','panel'][i],
        label:relay ? (['', '联锁箱', '', '升降井', '检修线','','','地线外站'][i]) :
          (['校准单','', '东 03', '备用尺','校验','计量室'][i])}));
      const entities = [];
      function add(id,kind,label,p,code,extra = {}) {
        entities.push({id,kind,label,p,code,interactive:true,solid:true,radius:.122,bottom:0,top:.79,...extra});
      }
      let lights;
      if (relay) {
        const lower = k(.26,-.31), upper = k(.26,.31);
        walls.push(
          {id:'wing-a',a:chamber[2],b:lower,material:'metal',label:'闸 01'},
          {id:'gate',a:lower,b:upper,material:'door',open:power,label:'隔离闸'},
          {id:'wing-b',a:upper,b:chamber[5],material:'metal',label:'内站'}
        );
        add('fuse','item','陶瓷熔芯',{x:-.095,y:0},'01',
          {hidden:s.fuse !== 'box',radius:.116,top:.69,color:'#ecc480',info:'新换的白瓷管。卡口还沾着松香。'});
        add('box','switch',power?'联锁已接通':'联锁箱',k(-.01,-.52),'02',
          {active:power,info:power?'白瓷管已扣紧。穿过隔离闸，启动升降机。':'槽内缺一截熔芯。旁边刻着与白瓷管相同的圆点。'});
        add('note','document','电工留的字条',k(-.27,.54),'N',
          {top:.69,active:s.docs.includes('receipt')});
        add('lift','exit','升降机',k(.836,0),'03',{active:power,radius:.137,top:.95,reach:.78});
        lights = [
          [{x:-.2,y:.05},'#a2d5cb',.96], [k(.1,-.42),'#e0a56e',.82],
          [k(.68,0),power?'#b2eada':'#d57150',power?1.24:.45]
        ];
      } else {
        centers.forEach((p,i)=>{
          const id = 'ABC'[i];
          add(id,'beacon','基准座 ' + id,p,id,{active:s.seen.includes(id),radius:.098,top:.74,
            info:'铜座中心有一道十字刻痕。按下触头，铭牌的位置会自动抄录到观察仪。'});
        });
        add('dispatch','console','配杆台',k(-.48,.24),'D',{active:s.seen.length===3,top:.88,radius:.14});
        add('memo','document','底图校验单',k(-.37,-.55),'03',{active:s.docs.includes('memo'),top:.72});
        add('proof','document','半截铜尺',k(.412,.727),'//',{active:s.docs.includes('proof'),top:.57,radius:.078});
        lights = [[k(-.42,.23),'#efb472',1.12], [k(.17,-.48),'#91cfc0',.87],
          [k(.76,.2),'#adceb8',1.07]];
      }
      return {id:s.chapter,title:relay?'地线外站 · 配电间':'地线外站 · 径向计量室',
        revision:1,floor:0,ceiling:1.55,walkSpeed:.9,runSpeed:1.6,reach:1.42,boundary,walls,entities,
        lights:lights.map(([p,color,intensity])=>({p,color,intensity,z:1.24,radius:2.35}))};
    }
    function describe(s) {
      const relay = s.chapter === 'relay';
      const inventory = s.fuse === 'held' ? [{id:'fuse',label:'陶瓷熔芯',text:'联锁箱用的白瓷熔芯，侧面有一圈红线。'}] : [];
      for(const id of s.docs)inventory.push({id,label:text[id].title,text:text[id].text,document:true});
      const objective = relay ? ({
        box:'取出正前方的白瓷熔芯',held:'把熔芯装入右侧联锁箱',fixed:'穿过隔离闸，启动升降机'
      })[s.fuse] : s.seen.length < 3 ? '记录三座中心，找出更长的一跨 · '+s.seen.length+'/3' : '在配杆台决定长杆的去向';
      const marks = scene(s).entities.filter(e=>!e.hidden).map(e=>(
        {id:e.id,p:e.p,label:e.label,range:.78,known:e.id==='dispatch'||s.seen.includes(e.id)}
      ));
      return {objective,marks,inventory,chapterId:s.chapter,
        arrival:relay?'墙里传来一声合闸响。面前的白瓷管却还没装回去。':'配杆台上压着两条一样长的纸样。为它们备好的铜杆，一长一短。'};
    }
    function ending(s) {
      return s.ended ? {type:'ending',id:'verified',title:'误差单已退回',
        text:'你把长杆送到东边。它落在两枚铜钉上，刚好没有缝。\n\n制图员把两张纸样叠好，重新归进标着「影子」的抽屉。'} : null;
    }
    function act(original,cmd,player) {
      const s = {...original,seen:[...original.seen],docs:[...original.docs]};
      const effects = [];
      const send = (type,fields) => effects.push({type,...fields});
      const say = message => send('message',{text:message});
      const sound = id => send('sound',{id});
      const read = id => {
        if (!s.docs.includes(id)) s.docs.push(id);
        effects.push(text[id]);
      };
      const result = {state:s,effects};
      if (s.ended) return result;
      if (cmd.type === 'hint') {
        const tips = s.chapter === 'relay' ? [
          '准星对正亮起编号的设备时，可以拿取或操作。纸签上写着送电顺序。',
          '白瓷管在入口和铁门之间。插座在它的右边。',
          '先取 01，操作 02 并选装入熔芯，穿过打开的门，操作 03。'
        ] : [
          '底图上的线段可以重叠，尺子要量的是地面的路。',
          '在 A、B、C 三座上依次取样。观察仪会自动放好三个中心，比较 AB 和 BC。',
          'AB = '+ab.toFixed(3)+'，BC = '+bc.toFixed(3)+'。到配杆台为更长的一跨选杆。'
        ];
        send('notice',{title:'校准提示 · '+cmd.level+'/3',text:tips[cmd.level-1]});
        return result;
      }
      if (cmd.type === 'interact' && s.chapter === 'relay') {
        if (cmd.id === 'note') read('receipt');
        if (cmd.id === 'fuse' && s.fuse === 'box') {
          s.fuse = 'held';
          sound('pickup');
          send('equip',{id:'fuse'});
        }
        if (cmd.id === 'box') {
          if (s.fuse === 'box') say('联锁箱的圆槽是空的。先取出白瓷管。');
          else if (s.fuse === 'fixed') say('回路闭合。升降机已经来电。');
          else send('panel',{id:'box',title:'隔离闸联锁',text:'压片已经翘起。瓷管的两端正对着铜夹。',
            choices:[{id:'fit',label:'装入陶瓷熔芯'}]});
        }
        if (cmd.id === 'lift' && s.fuse === 'fixed') {
          if (g.klein(player.p).x <= .26) say('请跨过门槛，站到升降机这一边。');
          else {
            s.chapter = 'rule';
            send('travel',{id:s.chapter,spawn:spawn(s)});
            sound('travel');
          }
        }
      } else if (cmd.type === 'choose' && cmd.id === 'box' && cmd.choice === 'fit' && s.fuse === 'held') {
        s.fuse = 'fixed';
        sound('door');
        say('联锁接通 · 隔离闸已开');
      } else if (cmd.type === 'interact' && s.chapter === 'rule') {
        if (cmd.id === 'memo') read('memo');
        if (cmd.id === 'proof') { read('proof'); send('achievement',{id:'secret'}); }
        if (['A','B','C'].includes(cmd.id)) {
          if (!s.seen.includes(cmd.id)) s.seen.push(cmd.id);
          // Pin letters are array positions, independently of which fixture
          // was surveyed first. Only a complete set has the ABC rack order.
          const keys=s.seen.length===3?['A','B','C']:s.seen;
          const pins=keys.map((seat,index)=>{
            const i='ABC'.indexOf(seat);
            return {p:centers[i],id:'point-'+i,label:keys.length===3?seat:'ABC'[index]+' · 座 '+seat,z:.74};
          });
          send('pins',{pins});
          sound('pin');
          say(s.seen.length===3 ? '三座抄齐 · 测量钉已按座号 ABC 排列，Tab 比较地面长度' :
            '已抄录　'+pins.map(p=>p.label).join('，')+'　'+s.seen.length+'/3');
        }
        if (cmd.id === 'dispatch') {
          if (s.seen.length < 3) read('memo');
          else send('panel',{id:'dispatch',title:'给长杆开领料单',
            text:'缩印底图上 AB 与 BC 同长。请按地面实测发料，长杆应该送到哪一跨？',
            choices:[{id:'AB',label:'A → B'},{id:'BC',label:'B → C'},{id:'equal',label:'两跨相等，重领两根等长杆'}]});
        }
      } else if (cmd.type === 'choose' && cmd.id === 'dispatch' && s.seen.length === 3) {
        if (cmd.choice === answer) {
          s.ended = true;
          sound('seal');
          effects.push(ending(s));
        } else say('杆端的孔对不上。按 Tab 复查地面长度，领料单还可以重开。');
      }
      return result;
    }
    return Object.freeze({id:'calibration',version:'1.0.0',title:'地线外站',chapters,
      opening:'外站只收旧式测量仪。门内留了两件活，修闸，校尺。',start,scene,spawn,act,describe,valid,ending,
      restart:s=>({...start(s.chapter),docs:[...s.docs]}),
      receipt:id=>id==='verified'?ending({ended:true}):null,
      validPose:(s,player)=>s.chapter!=='relay'||s.fuse==='fixed'||g.klein(player.p).x<.26,
      beforeEnding:s=>({...s,ended:false}),
      entrances:s=>new Map(s.chapter==='relay'?[['relay',start()]]:
        [['relay',start()],['rule',{...start('rule'),docs:s.docs.filter(id=>id==='receipt')}]])});
  }
  game.Calibration = Object.freeze({create});
})(globalThis);
