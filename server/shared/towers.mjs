// Buildings you can walk into and climb, floor by floor.
// A tower faces +z in its own frame (yaw turns it, in quarter turns): the entrance is in the
// middle of the front wall. In the back-left corner a switchback staircase climbs each storey:
// flight 1 goes back along lane A to a landing, flight 2 comes forward along lane B and
// arrives on the next floor. The roof has a parapet and a small stair house.
//
// Every solid part is an obstacle box {x,z,w,d,bottom,top} (w/d are half sizes). `bottom`
// lets a duck walk underneath (floors, stair steps); `level` says which storey it belongs to
// (the client hides the storeys above the one you are on).
export const storey = 3.6
const wall = .3, rise = .3, run = .55, steps = 6, landingDepth = 1.6, lane = 2.1, door = 2
const flightLength = steps * run // 3.3
// Local layout of the stairwell (interior half sizes iw, id).
function stairwell(iw, id) {
 const x0 = -iw, laneA = x0 + lane / 2, laneB = x0 + lane * 1.5, edge = x0 + lane * 2
 const back = -id, landingEnd = back + landingDepth, front = landingEnd + flightLength
 return {x0, laneA, laneB, edge, back, landingEnd, front}
}
// Turn a local box by the tower's yaw (a multiple of 90°) and move it into place.
function place(t, part) {
 const c = Math.round(Math.cos(t.yaw)), s = Math.round(Math.sin(t.yaw))
 const x = t.x + part.x * c + part.z * s, z = t.z - part.x * s + part.z * c
 const turned = s !== 0
 return {...part, x, z, w: turned ? part.d : part.w, d: turned ? part.w : part.d}
}
// All parts of a tower in world coordinates. kind: wall, glass, slab, roof, step, landing,
// rail, divider, parapet, stairhouse, desk, counter, sofa, plant.
export function towerParts(t) {
 const {w, d, floors} = t, H = storey, iw = w - wall, id = d - wall
 const s = stairwell(iw, id), parts = []
 const add = (kind, level, x, z, hw, hd, bottom, top) => parts.push({kind, level, x, z, w: hw, d: hd, bottom, top})
 for (let k = 0; k < floors; k++) {
  const base = k * H, top = base + H
  // Outer walls (the front one has the entrance on the ground floor).
  add('wall', k, 0, -d + wall / 2, w, wall / 2, base, top)
  add('wall', k, -w + wall / 2, 0, wall / 2, d, base, top)
  add('wall', k, w - wall / 2, 0, wall / 2, d, base, top)
  if (k === 0) {
   add('wall', k, (-w - door) / 2, d - wall / 2, (w - door) / 2, wall / 2, base, top)
   add('wall', k, (w + door) / 2, d - wall / 2, (w - door) / 2, wall / 2, base, top)
   add('wall', k, 0, d - wall / 2, door, wall / 2, 3, top)
  } else add('wall', k, 0, d - wall / 2, w, wall / 2, base, top)
  // Floor of this storey (the ground floor is the ground), with the stairwell left open.
  if (k > 0) {
   add('slab', k, (s.edge + iw) / 2, 0, (iw - s.edge) / 2, id, base - .3, base)
   add('slab', k, s.laneB - lane / 2, (s.front + id) / 2, lane, (id - s.front) / 2, base - .3, base)
   // A rail stops anyone walking off the floor into the stairwell.
   add('rail', k, s.edge, (s.back + s.front) / 2, .06, (s.front - s.back) / 2, base, base + 1)
  }
  // Stairs up to the next storey.
  for (let i = 1; i <= steps; i++) {
   add('step', k, s.laneA, s.front - (i - .5) * run, lane / 2, run / 2, base + i * rise - .35, base + i * rise)
   add('step', k, s.laneB, s.landingEnd + (i - .5) * run, lane / 2, run / 2, base + H / 2 + i * rise - .35, base + H / 2 + i * rise)
  }
  add('landing', k, s.x0 + lane, s.back + landingDepth / 2, lane, landingDepth / 2, base + H / 2 - .35, base + H / 2)
  add('divider', k, s.x0 + lane, (s.landingEnd + s.front) / 2, .06, flightLength / 2, base, top)
 }
 // Roof: floor, parapet and the stair house over the stairwell (open on lane B).
 const roof = floors * H
 add('roof', floors, (s.edge + iw) / 2, 0, (iw - s.edge) / 2, id, roof - .3, roof)
 add('roof', floors, s.laneB - lane / 2, (s.front + id) / 2, lane, (id - s.front) / 2, roof - .3, roof)
 add('parapet', floors, 0, -d + wall / 2, w, wall / 2, roof, roof + 1.1)
 add('parapet', floors, 0, d - wall / 2, w, wall / 2, roof, roof + 1.1)
 add('parapet', floors, -w + wall / 2, 0, wall / 2, d, roof, roof + 1.1)
 add('parapet', floors, w - wall / 2, 0, wall / 2, d, roof, roof + 1.1)
 add('stairhouse', floors, s.edge, (s.back + s.front) / 2, .1, (s.front - s.back) / 2, roof, roof + 2.6)
 add('stairhouse', floors, s.laneA, s.front, lane / 2, .1, roof, roof + 2.6)
 // Furniture: a reception counter and sofas in the lobby, desks upstairs, a lounge on top.
 for (let k = 0; k < floors; k++) {
  const base = k * H
  if (k === 0) {
   add('counter', k, iw - 3, -id + 2.4, 2, .45, base, base + 1.1)
   add('sofa', k, iw - 1.2, id - 3, .5, 1.3, base, base + .7)
   add('plant', k, -door - 1.1, id - .8, .35, .35, base, base + 1.4)
   add('plant', k, door + 1.1, id - .8, .35, .35, base, base + 1.4)
  } else if (k === floors - 1) {
   add('sofa', k, 2.5, -id + .8, 2, .5, base, base + .7)
   add('sofa', k, iw - .8, 0, .5, 2, base, base + .7)
   add('plant', k, iw - .8, id - .8, .35, .35, base, base + 1.4)
  } else {
   for (const lx of [0, 3.6]) for (const lz of [-2.6, .6, 3.8]) {
    if (lz > id - 1.5) continue
    add('desk', k, lx + 1.6, lz, .8, .45, base, base + .78)
   }
   add('plant', k, iw - .6, id - .6, .35, .35, base, base + 1.4)
  }
 }
 return parts.map(part => ({...place(t, part), level: part.level, kind: part.kind}))
}
// The storey a duck standing at height y is on (0 = ground floor).
export const storeyAt = y => Math.max(0, Math.floor((y + .6) / storey))
// True when (x,z) is inside the tower's outer walls.
export function insideTower(t, x, z) {
 const turned = Math.round(Math.sin(t.yaw)) !== 0, hw = turned ? t.d : t.w, hd = turned ? t.w : t.d
 return Math.abs(x - t.x) < hw && Math.abs(z - t.z) < hd
}
