// Input colors are display sRGB. Intensities, shading and fog are linear.
function srgb(c) {
  if (typeof c === 'string') {
    if (!/^#[0-9a-f]{6}$/i.test(c)) throw new TypeError('Expected #rrggbb color');
    return [1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255);
  }
  if (!c || c.length!==3) throw new TypeError('Expected #rrggbb or a three-component sRGB color');
  return Array.from(c,x=>clamp(finite(x,'color'),0,1));
}
function linearRGB(c) {
  return srgb(c).map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4);
}
const types = Object.freeze({
  concrete:0, stone:1, ceiling:2, steel:3, brass:4, enamel:5,
  door:6, lamp:7, plate:8, rib:9, painted:10, tile:11, matte:12,
  grille:13, terrazzo:14, scale:15, stacks:16, compass:17, survey:18, ranging:19
});
const finish = (type,color,roughness,metalness,emission=0,extra={}) =>
  Object.freeze({type,color,roughness,metalness,emission,...extra});
const library = Object.freeze({
  concrete:finish('concrete','#89897e',.84,0),
  ash:finish('concrete','#646962',.9,0),
  floor:finish('stone','#5a625f',.39,.08),
  ceiling:finish('ceiling','#606861',.87,0),
  steel:finish('steel','#414b49',.53,.55),
  black:finish('steel','#232c2c',.49,.48),
  brass:finish('brass','#b78b51',.34,.72),
  green:finish('enamel','#304d43',.47,.22),
  door:finish('door','#42554d',.48,.39),
  tungsten:finish('lamp','#ffba66',.28,.1,4.5),
  opal:finish('lamp','#b0d4d8',.3,.05,2.4),
  signal:finish('lamp','#fd3320',.36,.12,2.95),
  ready:finish('lamp','#6ad5a9',.4,.12,1.75),
  chalkboard:finish('plate','#ffffff',.93,.02,0,{plate:0}),
  gauge:finish('plate','#ffffff',.49,.29,0,{plate:1}),
  sector:finish('plate','#ffffff',.6,.14,0,{plate:2}),
  warning:finish('plate','#ffffff',.71,.14,0,{plate:3}),
  relay:finish('plate','#ffffff',.61,.24,0,{plate:4}),
  lightbox:finish('plate','#fff5d8',.56,.09,1.8,{plate:5}),
  plan:finish('plate','#fffcef',.9,0,0,{plate:6}),
  archive:finish('plate','#ffffff',.68,.05,0,{plate:7}),
  rib:finish('rib','#424a45',.55,.52),
  ochre:finish('painted','#c2964b',.56,.18),
  stripe:finish('painted','#d5c8a3',.67,.03),
  tiles:finish('tile','#5b7269',.38,.04),
  matte:finish('matte','#b6b2a4',.78,.01),
  grille:finish('grille','#343e3e',.71,.55),
  terrazzo:finish('terrazzo','#656e67',.36,.03),
  azimuth:finish('scale','#bd9457',.31,.64,.082),
  stacks:finish('stacks','#5b6151',.64,.1),
  compass:finish('compass','#b78b51',.34,.72),
  survey:finish('survey','#364744',.53,.27),
  ranging:finish('ranging','#29494a',.45,.36)
});
function material(def) {
  if (typeof def==='string') {
    if (!(Object.hasOwn(library,def))) throw new RangeError('Unknown material '+def);
    return library[def];
  }
  if (!def || typeof def!=='object') throw new TypeError('Invalid material');
  const baseline = def.base ?? 'concrete';
  if (!Object.hasOwn(library,baseline)) throw new RangeError('Unknown base material '+baseline);
  const m = {...library[baseline],...def};
  if (!Object.hasOwn(types,m.type)) throw new RangeError('Unknown material type '+m.type);
  srgb(m.color);
  m.roughness = clamp(finite(m.roughness),.03,1);
  m.metalness = clamp(finite(m.metalness),0,1);
  m.emission = Math.max(0,finite(m.emission));
  m.scale = positive(m.scale ?? 1,'material.scale');
  m.plate = clamp(Math.trunc(finite(m.plate ?? 0,'plate')),0,7);
  return Object.freeze(m);
}
function palette(overrides={}) {
  const entries = [], ids = new Map();
  for (const [name,def] of Object.entries({...library,...overrides})) {
    ids.set(name,entries.length);
    entries.push(material(def));
  }
  function add(def) {
    if (ids.has(def)) return ids.get(def);
    const m = material(def);
    ids.set(def,entries.length); entries.push(m);
    return entries.length-1;
  }
  function pack() {
    if (entries.length>1024) throw new RangeError('Limit of 1024 materials exceeded');
    const data = new Float32Array(entries.length*8);
    entries.forEach((m,i)=>data.set([...linearRGB(m.color),types[m.type],
      m.roughness,m.metalness,m.emission,m.type==='plate' ? m.plate : (m.scale ?? 1)],8*i));
    return data;
  }
  return {add,pack,entries};
}
function lamp(l,i) {
  const id = l.id ?? 'light-'+i;
  const position = point(l.position ?? l.pos,'light '+id);
  const z = finite(l.z ?? l.height ?? 2.4,'light.z');
  const color = linearRGB(l.color ?? '#ffb35e');
  const intensity = Math.max(0,finite(l.intensity ?? 3.6));
  const range = positive(l.range ?? 5.5,'light.range');
  const radius = positive(l.radius ?? .12,'light.radius');
  const flicker = clamp(finite(l.flicker ?? 0),0,1);
  const phase = finite(l.phase ?? (i*2.719));
  const haze = Math.max(0,finite(l.haze ?? 1,'light.haze'));
  const shadow = l.shadow ?? l.castShadow ?? false;
  const shadowYaw = wrapAngle(finite(l.shadowYaw ?? 0,'light.shadowYaw'));
  const scatter=Math.max(0,finite(l.scatter ?? 0,'light.scatter'));
  let spot=null;
  if (l.spot) {
    const yaw=wrapAngle(finite(l.spot.yaw ?? 0,'spot.yaw'));
    const pitch=finite(l.spot.pitch ?? 0,'spot.pitch');
    const angle=positive(l.spot.angle ?? .48,'spot.angle');
    const inner=finite(l.spot.inner ?? .67*angle,'spot.inner');
    if (Math.abs(pitch)>HALF_PI || inner<0 || !(inner<angle && angle<HALF_PI))
      throw new RangeError('Use |pitch| ≤ π/2 and 0 ≤ inner < angle < π/2 for a spotlight');
    spot={yaw,pitch,angle,inner};
  }
  return {id,position,z,color,intensity,range,radius,flicker,phase,shadow,haze,shadowYaw,spot,scatter,
    active:l.enabled!==false, source:l};
}
