// Buildings you can walk into and climb, floor by floor, up to the roof.
// A building faces +z in its own frame (yaw turns it; local +z points to (sin yaw, cos yaw)):
// the front door is in the middle of the front wall. In the back-left corner a switchback
// staircase climbs each storey: flight 1 goes back along lane A to a landing, flight 2 comes
// forward along lane B and arrives on the next floor. The roof has a parapet and a small stair
// house over the stairs. Rooms, partitions and furniture depend on the kind of building.
//
// Every solid part is an obstacle box {x,z,w,d,bottom,top,yaw} (w/d are half sizes). `bottom`
// lets a duck walk underneath (floors, stair steps); `level` says which storey it belongs to.
import {centerDesk} from './center.mjs'
import {dungeonPillars, keeperDesk} from './dungeon-layout.mjs'
export const storey = 3.6
export const wall = .3, doorHalf = 1, doorTop = 2.7
const rise = .3, run = .55, steps = 6, landingDepth = 1.6, lane = 2.1
const flightLength = steps * run // 3.3
// Local layout of the stairwell (interior half sizes iw, id).
export function stairwell(iw, id) {
 const x0 = -iw, laneA = x0 + lane / 2, laneB = x0 + lane * 1.5, edge = x0 + lane * 2
 const back = -id, landingEnd = back + landingDepth, front = landingEnd + flightLength
 return {x0, laneA, laneB, edge, back, landingEnd, front, lane}
}
// A point in the building's own frame, in the world.
export function toWorld(b, x, z) {
 const c = Math.cos(b.yaw), s = Math.sin(b.yaw)
 return [b.x + x * c + z * s, b.z - x * s + z * c]
}
// A local box moved into place. Quarter turns stay plain boxes (w and d swap); any other
// angle keeps the yaw, which the collision code turns into the box's own frame.
function place(b, part) {
 const [x, z] = toWorld(b, part.x, part.z), q = Math.round(b.yaw / (Math.PI / 2))
 if (Math.abs(b.yaw - q * Math.PI / 2) < 1e-4) {
  const turned = Math.abs(q) % 2 === 1
  return {...part, x, z, w: turned ? part.d : part.w, d: turned ? part.w : part.d}
 }
 return {...part, x, z, yaw: b.yaw}
}
// All parts of a building in world coordinates. kind: wall, front (front wall), slab, roof, step,
// landing, stairwall, divider, partition, parapet, stairhouse, and furniture: desk, counter, sofa,
// plant, bed, wardrobe, shelf, table, stool, crate, kitchen, parasol, bathtub; pillar (the dungeon's).
export function buildingLocalParts(b) {
 const {w, d, floors} = b, H = storey, iw = w - wall, id = d - wall
 const s = stairwell(iw, id), parts = []
 const add = (kind, level, x, z, hw, hd, bottom, top) => parts.push({kind, level, x, z, w: hw, d: hd, bottom, top})
 // Right of the stairwell: where rooms and furniture go (stairs and the walk to them stay free).
 // On the ground floor the way in from the door stays free too.
 const upper = {x0: s.edge + 1.9, x1: iw - .25, z0: -id + .25, z1: id - .25}
 const lobby = {...upper, x0: Math.max(upper.x0, doorHalf + .75)}
 for (let k = 0; k < floors; k++) {
  const base = k * H, top = base + H
  // 몬스터 빌딩 (dungeon.mjs): stone pillars from floor to ceiling on every storey.
  if (b.type === 'dungeon') for (const p of dungeonPillars) add('pillar', k, p.x, p.z, p.r, p.r, base, top - .3)
  // The back and front walls run the full width; the side walls fit between them, so no two
  // walls share a face at the corners (shared faces flicker on screen).
  add('wall', k, 0, -d + wall / 2, w, wall / 2, base, top)
  add('wall', k, -w + wall / 2, 0, wall / 2, d - wall, base, top)
  add('wall', k, w - wall / 2, 0, wall / 2, d - wall, base, top)
  if (k === 0) {
   add('front', k, (-w - doorHalf) / 2, d - wall / 2, (w - doorHalf) / 2, wall / 2, base, top)
   add('front', k, (w + doorHalf) / 2, d - wall / 2, (w - doorHalf) / 2, wall / 2, base, top)
   add('front', k, 0, d - wall / 2, doorHalf, wall / 2, doorTop, top)
  } else add('front', k, 0, d - wall / 2, w, wall / 2, base, top)
  // Floor of this storey (the ground floor is the ground), with the stairwell left open.
  if (k > 0) {
   add('slab', k, (s.edge + iw) / 2, 0, (iw - s.edge) / 2, id, base - .3, base)
   add('slab', k, s.laneB - lane / 2, (s.front + id) / 2, lane, (id - s.front) / 2, base - .3, base)
  }
  // The stairwell's own wall on the room side, full height on every storey: nobody walks off a
  // floor into the stairwell or jumps off a flight or the landing into the room.
  // (Its ends and top stop a hair short of the steps and the floor above, so no faces are shared.)
  add('stairwall', k, s.edge, (s.back + s.front - .02) / 2, .08, (s.front - s.back - .02) / 2, base, top - .31)
  // Stairs up to the next storey (the top floor's go up to the roof).
  // On the ground floor the stairs are solid down to the ground, so nobody crawls under the
  // flight and the landing and gets stuck there. Higher up the space under a flight is the
  // headroom of the flight below, so those stay thin.
  const under = (topY) => k === 0 ? 0 : topY - .35
  for (let i = 1; i <= steps; i++) {
   add('step', k, s.laneA, s.front - (i - .5) * run, lane / 2, run / 2, under(base + i * rise), base + i * rise)
   add('step', k, s.laneB, s.landingEnd + (i - .5) * run, lane / 2, run / 2, under(base + H / 2 + i * rise), base + H / 2 + i * rise)
  }
  add('landing', k, s.x0 + lane, s.back + landingDepth / 2, lane, landingDepth / 2, under(base + H / 2), base + H / 2)
  add('divider', k, s.x0 + lane, (s.landingEnd + s.front) / 2, .06, (flightLength - .04) / 2, base, top + .02)
 }
 // Roof: floor, parapet and the stair house over the stairwell (open on lane B).
 const roof = floors * H
 add('roof', floors, (s.edge + iw) / 2, 0, (iw - s.edge) / 2, id, roof - .3, roof)
 add('roof', floors, s.laneB - lane / 2, (s.front + id) / 2, lane, (id - s.front) / 2, roof - .3, roof)
 add('parapet', floors, 0, -d + wall / 2, w, wall / 2, roof, roof + 1.1)
 add('parapet', floors, 0, d - wall / 2, w, wall / 2, roof, roof + 1.1)
 add('parapet', floors, -w + wall / 2, 0, wall / 2, d - wall, roof, roof + 1.1)
 add('parapet', floors, w - wall / 2, 0, wall / 2, d - wall, roof, roof + 1.1)
 add('stairhouse', floors, s.edge, (s.back + s.front) / 2, .1, (s.front - s.back) / 2, roof, roof + 2.6)
 add('stairhouse', floors, s.laneA, s.front, lane / 2, .1, roof, roof + 2.6)
 add('stairhouse', floors, s.x0 + lane, s.back + .1, lane, .1, roof, roof + 2.6)
 // Rooms and furniture, storey by storey.
 const f = (kind, k, x, z, hw, hd, h) => add(kind, k, x, z, hw, hd, k * H, k * H + h)
 // A partition wall across the room part (along z at x), with a doorway at doorZ.
 const partition = (k, x, doorZ) => {
  const base = k * H, z0 = -id, z1 = id
  add('partition', k, x, (z0 + doorZ - .8) / 2, .07, (doorZ - .8 - z0) / 2, base, base + H - .3)
  add('partition', k, x, (doorZ + .8 + z1) / 2, .07, (z1 - doorZ - .8) / 2, base, base + H - .3)
  add('partition', k, x, doorZ, .07, .8, base + 2.4, base + H - .3)
 }
 let room = upper
 for (let k = 0; k <= floors; k++) {
  room = k === 0 ? lobby : upper
  if (k === floors) break
  const roomW = room.x1 - room.x0, mid = (room.x0 + room.x1) / 2
  const ground = k === 0, x1 = room.x1, z0 = room.z0, z1 = room.z1
  switch (b.type) {
   case 'office':
    if (ground) {
     f('counter', k, x1 - 2.2, z0 + 1.6, 1.8, .45, 1.1)
     f('sofa', k, x1 - .55, z1 - 2.6, .5, 1.3, .7)
     f('table', k, x1 - 1.75, z1 - 2.6, .4, .6, .45)
     f('plant', k, x1 - .5, z0 + .5, .35, .35, 1.4)
     f('plant', k, x1 - .4, z1 - .4, .3, .3, 1.4)
    } else {
     for (let x = room.x0 + .9; x + .9 < x1; x += 2.4) for (let z = z0 + 1; z + 1 < z1 - 1.4; z += 2.6) f('desk', k, x, z, .8, .45, .78)
     f('plant', k, x1 - .4, z1 - .4, .3, .3, 1.4)
    }
    break
   case 'hotel':
    if (ground) {
     f('counter', k, x1 - .7, 0, .5, 2.2, 1.1)
     f('sofa', k, mid - 1, z1 - .7, 1.4, .5, .7)
     f('table', k, mid - 1, z1 - 2.2, .55, .55, .5)
     f('plant', k, room.x0 + .3, z0 + .4, .3, .3, 1.4)
     f('plant', k, x1 - .4, z1 - .4, .3, .3, 1.4)
     f('plant', k, x1 - .4, z0 + .4, .3, .3, 1.4)
     // A sitting corner along the back wall: two armchairs and a low table.
     f('sofa', k, mid - 1.6, z0 + .55, .5, .45, .7)
     f('sofa', k, mid + .2, z0 + .55, .5, .45, .7)
     f('table', k, mid - .7, z0 + .6, .4, .35, .45)
    } else if (roomW > 5) {
     partition(k, mid, 0)
     for (const [x0, x1r] of [[room.x0, mid - .07], [mid + .07, x1]]) {
      f('bed', k, (x0 + x1r) / 2, z0 + 1.1, .85, 1.05, .6)
      f('wardrobe', k, x1r - .35, z1 - 1, .3, .8, 2)
     }
    } else {f('bed', k, mid, z0 + 1.1, .85, 1.05, .6); f('wardrobe', k, x1 - .35, z1 - 1, .3, .8, 2)}
    break
   case 'apartment':
   case 'townhouse':
    if (ground && b.type === 'apartment') {
     f('shelf', k, x1 - .25, 0, .25, 1.5, 1.6)
     f('plant', k, room.x0 + .3, z0 + .4, .3, .3, 1.4)
     f('sofa', k, mid, z0 + .55, 1.2, .5, .7)
    } else if (ground || k % 2 === 0) {
     // Living room and kitchen.
     f('kitchen', k, x1 - .35, z0 + 1.8, .35, 1.6, .95)
     f('sofa', k, mid - .4, z1 - .6, 1.3, .5, .7)
     f('table', k, mid - .4, z1 - 2.1, .7, .45, .45)
     f('table', k, mid, z0 + 1.2, .6, .6, .78)
     f('stool', k, mid - 1, z0 + 1.2, .22, .22, .48)
    } else {
     // Bedrooms either side of a partition.
     if (roomW > 5) {
      partition(k, mid, z1 - 1.4)
      f('bed', k, (room.x0 + mid) / 2, z0 + 1.1, .85, 1.05, .6)
      f('bed', k, (mid + x1) / 2, z0 + 1.1, .85, 1.05, .6)
      f('wardrobe', k, x1 - .35, z1 - 2.6, .3, .7, 2)
     } else {
      f('bed', k, mid, z0 + 1.1, .85, 1.05, .6)
      f('wardrobe', k, x1 - .35, z1 - 1.4, .3, .7, 2)
     }
     f('bathtub', k, room.x0 + .9, z1 - .55, .8, .4, .55)
    }
    break
   case 'shop':
    if (ground) {
     for (let x = room.x0 + .6; x + .4 < x1 - 1.6; x += 2.1) f('shelf', k, x, z0 + 2.4, .3, 1.7, 1.6)
     f('counter', k, x1 - .6, z1 - 2, .5, 1.3, 1.05)
     f('shelf', k, mid, z0 + .3, roomW / 2 - .2, .25, 1.6)
     // Low display tables of goods near the window, crates by the counter.
     f('table', k, room.x0 + 1, z1 - 1.2, .55, .55, .78)
     f('crate', k, x1 - .5, z1 - .5, .4, .4, .8)
    } else {
     for (let x = room.x0 + .6; x < x1 - .4; x += 1.5) f('crate', k, x, z0 + .6, .5, .5, .9)
     f('table', k, mid, z1 - 1.5, .7, .5, .78)
    }
    break
   case 'center':
    // 크레이지 센터 (center.mjs): the counter with glass above it (the name plates are on its front), a waiting corner;
    // upstairs a lounge.
    if (ground) {
     const c = centerDesk
     f('counter', k, c.x, c.z, c.w, c.d, c.top)
     add('screen', k, c.x, c.z, c.w, .04, c.top, c.screenTop)
     f('sofa', k, x1 - .5, 1.9, .5, 1.5, .7)
     f('table', k, x1 - 1.75, 1.9, .45, .7, .45)
     f('plant', k, x1 - .4, z1 - .4, .35, .35, 1.4)
     f('plant', k, x1 - .4, c.z + c.d + .5, .3, .3, 1.4)
     f('plant', k, s.edge + .5, z1 - .4, .35, .35, 1.4)
    } else {
     f('sofa', k, mid, z0 + .55, 2, .5, .7)
     f('table', k, mid, z0 + 2.1, .8, .5, .45)
     for (const x of [room.x0 + 1.4, mid + 1.6]) {
      f('table', k, x, z1 - 1.6, .5, .5, .78)
      f('stool', k, x - .85, z1 - 1.6, .22, .22, .48)
      f('stool', k, x + .85, z1 - 1.6, .22, .22, .48)
     }
     f('plant', k, x1 - .4, z0 + .4, .35, .35, 1.4)
     f('plant', k, x1 - .4, z1 - .4, .35, .35, 1.4)
    }
    break
   case 'dungeon':
    // The waiting hall: the keeper's counter, benches along the right wall, a few crates.
    // Upstairs the monsters' floors: only crates in the corners.
    if (ground) {
     const c = keeperDesk
     f('counter', k, c.x, c.z, c.w, c.d, c.top)
     f('sofa', k, x1 - .5, -3, .5, 2.4, .7)
     f('sofa', k, x1 - .5, 4.5, .5, 2.4, .7)
     f('crate', k, x1 - .6, z0 + .6, .5, .5, .9)
     f('crate', k, room.x0 + .6, z0 + .6, .45, .45, .8)
     f('crate', k, s.edge + .7, z1 - .7, .5, .5, .9)
    } else {
     f('crate', k, x1 - .6, z0 + .6, .5, .5, .9)
     f('crate', k, x1 - .6, z1 - .6, .5, .5, .9)
     f('crate', k, x1 - 1.7, z1 - .6, .45, .45, .8)
     f('crate', k, s.edge + .8, z1 - .7, .5, .5, .9)
    }
    break
   case 'cafe':
    if (ground) {
     f('counter', k, mid, z0 + .6, roomW / 2 - .3, .45, 1.05)
     for (let x = room.x0 + 1; x + .5 < x1; x += 2.2) for (const z of [z0 + 3, z1 - 1.4]) {
      f('table', k, x, z, .45, .45, .78)
      f('stool', k, x + .8, z, .2, .2, .48)
     }
    } else {
     for (let x = room.x0 + 1; x + .5 < x1; x += 2.4) f('table', k, x, 0, .5, .5, .78)
     f('sofa', k, mid, z1 - .55, roomW / 2 - .4, .5, .7)
    }
    break
  }
 }
 // Up on the roof: a terrace with parasols on cafes, a garden on homes, machines on the rest.
 if (b.type === 'cafe' || b.type === 'hotel') {
  for (let x = room.x0 + .8; x + .5 < room.x1; x += 2.6) f('parasol', floors, x, room.z1 - 1.6, .45, .45, .78)
 } else if (b.type === 'apartment' || b.type === 'townhouse' || b.type === 'center') {
  f('plant', floors, room.x1 - .5, room.z0 + .5, .5, .5, .6)
  f('plant', floors, room.x1 - .5, room.z1 - .5, .5, .5, .6)
 } else f('crate', floors, (room.x0 + room.x1) / 2, room.z0 + .8, 1, .55, .9)
 return parts
}
export const buildingParts = b => buildingLocalParts(b).map(part => ({...place(b, part), level: part.level, kind: part.kind}))
// The storey a duck standing at height y is on (0 = ground floor).
export const storeyAt = y => Math.max(0, Math.floor((y + .6) / storey))
// True when (x,z) is inside the building's outer walls (grown by grow).
export function insideBuilding(b, x, z, grow = 0) {
 const c = Math.cos(b.yaw), s = Math.sin(b.yaw), dx = x - b.x, dz = z - b.z
 return Math.abs(dx * c - dz * s) < b.w + grow && Math.abs(dx * s + dz * c) < b.d + grow
}
