// Stand-alone scene factory. No page globals other than this function.
function buildLaboratory(curvature = -1) {
  if (!Number.isFinite(curvature) || curvature >= 0) throw new RangeError('The laboratory requires negative curvature');
  const { math: M, builders } = globalThis.FP.renderer;
  const k = Math.sqrt(-curvature);
  // Prefer a familiar desk height. Limit horizontal extent in curvature radii
  // so the physical plates remain legible across the three demonstration scales.
  const s = k < 1 ? Math.min(1.2, 1/k) : Math.min(1, 1.08/k);
  const eye = 1.50, roof = 3.32, O = [0, 0];
  const z = level => eye + s * level;
  const scene = {
    curvature,
    floor: { z: 0, anchor: O, yaw: Math.PI/2 - .66, material: 'floor' },
    ceiling: { z: roof, material: 'ceiling' },
    walls: [], objects: [], cylinders: [], doors: [], lights: [],
    materials: {
      casework: { base: 'green', color: '#28463f', roughness: .52 },
      collar: { base: 'brass', color: '#b99457', roughness: .46 },
      oxide: { base: 'steel', color: '#53483b', roughness: .74, metalness: .26 },
      lining: { base: 'tiles', color: '#5b7775', roughness: .5 },
      milk: { base: 'opal', color: '#c3ddde', emission: 1.72 },
      amber: { base: 'tungsten', color: '#ffc16d', emission: 2.9 },
      led: { base: 'signal', emission: 1.95 }
    }
  };
  const camera = { position: [0, 0], yaw: Math.PI/2, pitch: -.043, eyeHeight: eye, fov: 1.18 };
  // Angles below are descriptive offsets to the right of the viewing axis.
  // Every stored point is a genuine Poincare coordinate. A station is a Fermi
  // chart (u transverse, d axial), with d=constant an exact geodesic sheet.
  const polar = (angle, d) => M.along(O, Math.PI/2 - angle, d * s, curvature);
  const station = angle => (u,d) => M.along(polar(angle,d), -angle, u * s, curvature);
  const extent = (d, a) => Math.atanh(Math.tan(a) * Math.sinh(k * d * s)) / (k * s);
  const board = station(-.365), meter = station(.286), passage = station(.66);
  const storage = station(2.95), service = station(-1.515), switchbay = station(1.525);
  function wall(id, a, b, bottom, top, material, extra = {}) {
    scene.walls.push({id, a, b, bottom, top, material, ...extra});
  }
  function panel(id, at, d, x0, x1, bottom, top, material, extra) {
    wall(id, at(x0,d), at(x1,d), bottom, top, material, extra);
  }
  function cabinet(id, at, left, right, front, back, bottom, top, material, extra) {
    const vertices = [at(left,front), at(right,front), at(right,back), at(left,back)];
    scene.objects.push({id, vertices, bottom, top, material, ...extra});
  }
  function post(id, position, radius, bottom, top, material, extra) {
    scene.cylinders.push({id, position, radius: radius*s, bottom, top, material, ...extra});
  }
  function light(id, position, height, color, strength, radius, range, shadow) {
    scene.lights.push({id, position, z:height, color, intensity:strength*s*s, radius:radius*s,
      range:range*s, shadow, flicker:0, scatter:id==='passage-cold'?.68:0});
  }
  const fixture = {solid:false, castShadow:false};
  const trim = {solid:false};
  // Shell. The cut angles leave an independent walkable passage on the right.
  const back = 1.17, edge = extent(back,.482);
  const threshold = 1.70, jamb = extent(threshold,.277);
  const W = Math.min(1.05, 1.79*jamb*s), half = .5 * W / s;
  const head = 2.32;
  const mouth = builders.opening({
    id:'gate', a:passage(-jamb,threshold), b:passage(jamb,threshold),
    width:W, height:head, top:roof, curvature, material:'ash'
  });
  scene.walls.push(...mouth.walls);
  scene.doors.push({...mouth.door, mode:'split', open:.78, interactive:true});
  const shell = [
    passage(jamb,threshold), switchbay(-.60,1.79), switchbay(.60,1.79), polar(2.23,2.31),
    storage(-1.04,1.86), storage(1.04,1.86), polar(-2.34,2.19),
    service(-.66,1.68), service(.66,1.68), polar(-1.024,1.92),
    board(-edge,back), board(edge,back), passage(-jamb,threshold)
  ];
  const skin = ['concrete','lining','ash','concrete','ash','concrete',
    'lining','ash','concrete','concrete','concrete','rib'];
  for (let i = 0; i < shell.length - 1; ++i) {
    const a = shell[i], b = shell[i+1];
    wall('bay-'+i, a, b, 0, roof, skin[i]);
    wall('cable-tray-'+i, M.lerp(O,a,.965), M.lerp(O,b,.965), 2.64, 2.85, 'grille',trim);
  }
  for (const i of [1,2,3,4,5,6,7,8,9]) {
    post('fluted-'+i, shell[i], .086, 0, roof, 'rib');
    post('foot-'+i, shell[i], .105, 0, .24, 'oxide');
    post('ring-'+i, shell[i], .093, .83, .864, 'collar');
  }

  // The board is one continuous geodesic face. At its stored aspect ratio the
  // chalk diagram is intrinsically round, with foreshortening left to the optics.
  const boardW = 1.08, boardH = boardW/1.65;
  const lower = z(.096 - boardH/2), upper = z(.096 + boardH/2);
  cabinet('slate-case',board,-.581,.581,1.044,1.15,lower-.036*s,upper+.035*s,'black');
  panel('slate-bronze',board,1.035,-.558,.558,lower-.017*s,upper+.017*s,'collar',trim);
  panel('slate', board,1.024,-boardW/2,boardW/2,lower,upper,'chalkboard',trim);
  cabinet('chalk-ledge',board,-.562,.562,.950,1.056,lower-.039*s,lower-.015*s,'oxide',
    {topMaterial:'collar',solid:false});
  // A real hood, opal diffuser, and two ceiling drops over the writing surface.
  cabinet('fluorescent-hood',board,-.498,.498,.904,1.071,z(.501),z(.553),'black',trim);
  panel('fluorescent',board,.900,-.471,.471,z(.477),z(.503),'milk',fixture);
  for (const sign of [-1,1]) {
    post('hanger-'+sign,board(.406*sign,.99),.012,z(.553),roof,'steel',trim);
    post('slate-rail-'+sign,board(.573*sign,1.04),.013,lower-.026*s,upper+.026*s,'brass',trim);
  }
  light('board-light',board(-.155,.558),z(.502),'#add7ed',.64,.21,2.65,true);

  // Worktop. Its front edge and the vertical paper holder have distinct depths,
  // so moving sideways reveals both the folds of the plan and the pens behind.
  const desk = z(-.534);
  cabinet('writing-desk',board,-.663,.526,.613,1.115,0,desk-.055*s,'casework');
  cabinet('writing-top',board,-.685,.538,.577,1.126,desk-.056*s,desk,'oxide',
    {topMaterial:'matte'});
  panel('desk-edge',board,.571,-.679,.531,desk-.032*s,desk-.022*s,'collar',trim);
  cabinet('paper-frame',board,-.36,-.075,.91,.966,desk,z(-.240),'black',trim);
  panel('survey-sheet',board,.902,-.347,-.088,z(-.512),z(-.253),'plan',trim);
  for (const [i, u] of [.025,.107,.178].entries()) {
    const at=board(u,.868);
    post('ink-'+i,at,.031,desk,desk+.078*s,'black');
    post('ink-neck-'+i,at,.025,desk+.075*s,desk+.093*s,'collar',trim);
    post('stylus-'+i,at,.0055,desk+.089*s,desk+(.168+i*.027)*s,i===1?'stripe':'ochre',trim);
  }
  post('counterweight',board(-.507,.853),.075,desk,desk+.04*s,'brass');
  post('zero-pin',board(-.507,.853),.021,desk+.04*s,desk+.097*s,'black');

  // The front disc and the relay box share a deep enamel plinth. The dial has
  // a fixed casing and a separately addressable angular value in radians.
  cabinet('azimuth-body',meter,-.187,.187,.926,1.195,0,z(.169),'casework',
    {topMaterial:'black',sides:['green','rib','black','rib']});
  panel('dial-surround',meter,.906,-.166,.166,z(-.194),z(.138),'collar',trim);
  panel('dial',meter,.894,-.151,.151,z(-.179),z(.123),'gauge',
    {interactive:true, value:Math.PI/4, data:{label:'测角器',unit:'rad'}});
  panel('relay',meter,.915,-.132,.132,z(-.517),z(-.253),'relay',trim);
  panel('bezel',meter,.911,-.177,.177,z(-.231),z(-.213),'brass',trim);
  panel('lower-vent',meter,.919,-.127,.127,z(-.728),z(-.554),'grille',trim);
  for (const sign of [-1,1]) {
    post('meter-post-'+sign,meter(.177*sign,.916),.014,.085,z(.157),'brass',trim);
    post('level-foot-'+sign,meter(.177*sign,.916),.026,0,.093,'black');
  }
  // A brass-shaded worklamp picks out the rim of the mechanical dial.
  post('lamp-stem',meter(.039,1.00),.016,z(.162),z(.399),'brass');
  post('lamp-joint',meter(.039,1.00),.032,z(.366),z(.411),'black');
  cabinet('lamp-arm',meter,.023,.055,.74,1.014,z(.376),z(.398),'brass',trim);
  post('lamp-shade',meter(.039,.75),.092,z(.333),z(.387),'collar',trim);
  post('lamp-bead',meter(.039,.75),.071,z(.316),z(.334),'amber',fixture);
  post('lamp-core',meter(.039,.75),.052,z(.283),z(.319),'amber',fixture);
  light('tungsten',meter(.035,.594),z(.256),'#ffb867',.32,.143,1.98,true);

  // A split pressure door opens onto a sequence of cross-frames. They are
  // independent sheets along one true geodesic, never copies of a rendered view.
  for (const sign of [-1,1]) {
    const x = sign*(half+.035);
    post('jamb-'+sign,passage(x,1.673),.034,0,head+.065,'black');
    post('sleeve-'+sign,passage(x,1.673),.039,.81,.865,'ochre');
    post('status-'+sign,passage(x,1.673),.039,1.61,1.695,sign===1?'led':'ready',fixture);
  }
  cabinet('gate-header',passage,-half-.08,half+.08,1.607,1.72,head,head+.154,'steel',trim);
  panel('gate-strip',passage,1.601,-half+.04,half-.04,head+.044,head+.068,'milk',fixture);
  const spans = [threshold,2.09,2.84,3.61,4.40,5.18];
  const widths = [jamb,.88,.89,.87,.85,.85];
  for (let i = 1; i < spans.length; i++) {
    const d = spans[i], h = widths[i];
    for (const sign of [-1,1]) {
      const a = passage(sign*widths[i-1],spans[i-1]), b = passage(sign*h,d);
      wall('gallery-'+i+'-'+sign,a,b,0,roof,i%2?'lining':'ash');
      const place = passage(sign*(h-.13),d);
      post('rib-'+i+'-'+sign,place,.064,0,roof,'black');
      post('guide-'+i+'-'+sign,place,.067,.86,.905,'ochre');
      post('tube-'+i+'-'+sign,place,.067,1.55,1.93,i===2?'amber':'milk',fixture);
    }
    cabinet('gallery-beam-'+i,passage,-h+.14,h-.14,d-.053,d+.036,2.33,2.54,'ash',trim);
    panel('gallery-strip-'+i,passage,d-.056,-.36,.36,2.345,2.374,i&1?'milk':'amber',fixture);
  }
  panel('gallery-end',passage,5.18,-.85,.85,0,roof,'rib');
  panel('gallery-label',passage,5.152,-.52,.52,1.57-.26*s,1.57+.26*s,'lightbox',fixture);
  light('passage-cold',passage(0,2.23),2.03,'#84cce5',1.24,.225,2.5,true);
  light('passage-end',passage(-.25,4.27),1.94,'#ffb267',1.03,.16,2.14,false);

  // Details behind the observer reward a turn away from the experiment.
  cabinet('archive-case',storage,-.862,.862,1.54,1.839,.185,2.33,'oxide',
    {sides:['black','oxide','oxide','oxide']});
  for (const [i, x] of [-.526,0,.526].entries()) {
    panel('archive-'+i,storage,1.529,x-.247,x+.247,1.11-.247*s,1.11+.247*s,'archive',trim);
    panel('doors-'+i,storage,1.532,x-.247,x+.247,1.15+.247*s,2.075,'green',trim);
    panel('drawer-'+i,storage,1.531,x-.189,x+.189,.394,.683,'grille',trim);
    post('rack-'+i,storage(x-.254,1.504),.014,.31,2.203,'steel',trim);
  }
  panel('rack-label',storage,1.515,-.413,.413,2.114,2.153,'amber',fixture);
  panel('survey-sector',service,1.658,-.355,.355,1.509-.355*s,1.509+.355*s,'sector',trim);
  cabinet('machine-case',switchbay,-.466,.466,1.47,1.77,.182,2.18,'casework',
    {sides:['rib','steel','steel','steel']});
  panel('warning',switchbay,1.453,-.214,.214,1.438-.214*s,1.438+.214*s,'warning',trim);
  panel('machine-slats',switchbay,1.464,-.323,.323,.45,.91,'grille',trim);
  panel('machine-beacon',switchbay,1.447,-.049,.049,1.818,1.878,'led',fixture);
  light('archive-light',storage(.192,1.00),2.12,'#e4ab70',.91,.17,2.22,false);

  const options = {
    ambient:.42, exposure:1.06, fogColor:'#354b4c', fogDensity:.057/s,
    far:Math.max(8.4,8.6*s), focus:1.018*s, aperture:.0015,
    blurLimit:2.1, bloom:.18, vignette:.25, grain:.007
  };
  return {scene, camera, options, name:'测角实验室',
    subtitle:'五个直角围成的房间，留在粉笔和黄铜刻度之间。',
    target:'对准测角盘调整指针，比较黑板与测量图，再穿过右侧闸门。'};
}
