'use strict';
// An executable contract with local stand-ins for world, game and renderer.
// No DOM, other FP registrations, asset files, or production modules required.
const geometry = require('../geometry.js');

function wallPatch(g, atlas, room, point, reach, width) {
  const {p, sideLength} = atlas.metrics;
  if (!(width >= 0 && width <= sideLength)) throw new RangeError('invalid door width');
  const rooms = atlas.cover(room, point, reach);
  const unique = new Set(), walls = [];
  const fraction = (1 - width / sideLength) / 2;
  for (const tile of rooms) {
    const v = atlas.vertices.map(q => g.apply(tile.transform, q));
    for (let i = 0; i < p; i++) {
      const e = atlas.edge(tile.id, i);
      if (unique.has(e.key)) continue;
      unique.add(e.key);
      // Canonical ordering makes jamb IDs stable in both charts.
      const forward = tile.id < e.id, a = v[forward ? i : (i+1)%p], b = v[forward ? (i+1)%p : i];
      if (!e.open || width === 0) {
        walls.push({id:e.key, a, b});
      } else if (fraction > 0) {
        walls.push({id:e.key + '/0', a, b:g.interpolate(a,b,fraction)});
        walls.push({id:e.key + '/1', a:g.interpolate(a,b,1-fraction), b});
      }
    }
  }
  return {rooms, walls, snapshot:g.prepareWalls(walls)};
}

function travel(g, atlas, state, length, offset, radius, width) {
  // A sweep cannot leave this ball even after the allowed initial correction.
  const maxCorrection = 2*radius;
  const cache = wallPatch(g, atlas, state.id, state.point, length + radius + maxCorrection, width);
  const movement = g.moveCircle(state.point, state.heading + offset, length, radius,
    cache.snapshot, {maxCorrection});
  if (movement.status === 'unresolved') throw new RangeError('no verified initial placement');
  const heading = g.wrapAngle(state.heading + movement.rotation);
  const pointer = g.wrapAngle(state.pointer + movement.rotation);
  const hits = [];
  for (const room of cache.rooms) {
    const change = g.inverse(room.transform);
    const point = g.apply(change, movement.point);
    const where = g.locatePoint(atlas.vertices, point, {tolerance:1e-10 / g.k});
    if (where.location !== 'outside') hits.push({room, change, point, where});
  }
  if (hits.length !== 1 || hits[0].where.location !== 'inside') {
    // In a real controller keep the incoming chart at a seam and use the
    // outgoing tangent on the next tick. This sample only commits interior poses.
    throw new RangeError('no unique destination room');
  }
  const {room, change, point} = hits[0];
  const next = {id:room.id, point, heading:g.applyAngle(change,movement.point,heading),
    pointer:g.applyAngle(change,movement.point,pointer)};
  return {next, movement, chartToOld:room.transform, patchSize:cache.rooms.length};
}

function observe(g, state) {
  // A vertical calibration panel, half a physical unit in front of the eye.
  const center = g.advance(state, .5);
  const wall = {a:g.move(center.point,center.heading - Math.PI/2,.3),
                b:g.move(center.point,center.heading + Math.PI/2,.3), minZ:0, maxZ:2.5};
  const eye = {...state.point, z:1.62};
  const camera = g.product.camera({position:eye, heading:state.heading, aspect:16/9});
  const hit = g.product.rayWall(eye, camera.ray(0,0), wall, 1);
  if (!hit) throw new Error('center ray missed the panel');
  const ground = g.product.rayPlane(eye, camera.ray(0,-1), 0, 8);
  const packed = g.createView(state.point,state.heading).pack([wall.a,wall.b], {
    format:'hyperboloid', output:new Float32Array(6)
  });
  return {hit, ground, ndc:camera.project(hit.point), packed};
}

function demo(g = geometry) {
  const atlas = g.createTiling({p:5,q:4});
  const state = {...g.pose(), id:atlas.root, pointer:.25};
  const width = .72, radius = .15, distance = atlas.metrics.centerDistance;
  const moved = travel(g,atlas,state,distance,0,radius,width);
  const seen = observe(g,moved.next);
  const ray = atlas.traceGeodesic(state.id,state.point,state.heading,distance,
    {respectDoors:true,doorWidth:width});
  return {id:moved.next.id,status:moved.movement.status,patchSize:moved.patchSize,
    distance:moved.movement.distance,centerError:g.distance(moved.next.point,g.origin),
    pointerRelative:g.wrapAngle(moved.next.pointer - moved.next.heading),
    rayRoom:ray.roomId,edgeCount:ray.crossings.length,
    panelDistance:seen.hit.distance,wallFraction:seen.hit.u,ndc:[seen.ndc.x,seen.ndc.y],
    floorDistance:seen.ground.distance,gpu:[...seen.packed]};
}

if (require.main === module) console.log(JSON.stringify(demo(), null, 2));
module.exports = {wallPatch,travel,observe,demo};
