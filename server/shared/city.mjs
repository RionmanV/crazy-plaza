import {dungeon} from './dungeon.mjs'
import {center} from './center.mjs'
import {random} from './random.mjs'
import {blobRadius,inBlob} from './blob.mjs'
import {objectRemoved,sceneryAt,sceneryKey,storedMapLayout} from './map-layout.mjs'

export const cityArea = {x: 530, z: 0, r: 240, waves: [[3, 12, 1.1], [5, 8, .3], [7, 5, 2]]}
const C = cityArea
const roadHalf = 6.5, walkEdge = 11, ringInset = 30
const ringRadius = a => blobRadius(C, a) - ringInset
export const ringPoint = a => {const r = ringRadius(a); return [C.x + Math.cos(a) * r, C.z + Math.sin(a) * r]}
const angleOf = (x, z) => Math.atan2(z - C.z, x - C.x)
// Where a straight line across the city meets the ring's centre line: x on the line z (side -1
// west, +1 east), or z on the line x (side -1 north, +1 south).
function ringCross(fixed, side, horizontal) {
 let lo = 0, hi = 220
 for (let i = 0; i < 40; i++) {
  const t = (lo + hi) / 2, x = horizontal ? C.x + side * t : fixed, z = horizontal ? fixed : C.z + side * t
  if (Math.hypot(x - C.x, z - C.z) < ringRadius(angleOf(x, z))) lo = t; else hi = t
 }
 return (horizontal ? C.x : C.z) + side * (lo + hi) / 2
}
export const ringX = (z, side) => ringCross(z, side, true)
const ringZ = (x, side) => ringCross(x, side, false)
// The inner streets: axis 'x' runs east-west along z=at, 'z' runs north-south along x=at, from
// a0 to a1 (null: all the way to the ring). Uneven spacing and a few T-junctions on purpose.
const R = (axis, at, a0 = null, a1 = null) => ({axis, at, a0, a1})
const X = [-152, -95, -30, 33, 86, 150].map(v => C.x + v)
const streetPlan = [
 R('x', -150, X[1], X[5]), R('x', -92), R('x', -40), R('x', 30, null, X[5]), R('x', 92, X[0]), R('x', 150, X[1], X[4]),
 R('z', X[0], -92), R('z', X[1]), R('z', X[2]), R('z', X[3], -150), R('z', X[4]), R('z', X[5], null, 92)
]
const cityRoads = streetPlan.map(r => {
 const ring = side => r.axis === 'x' ? ringX(r.at, side) : ringZ(r.at, side)
 const a0 = +(r.a0 ?? ring(-1)).toFixed(2), a1 = +(r.a1 ?? ring(1)).toFixed(2)
 return {...r,a0,a1}
})

export const cityRoadSpecs=[
 {key:'city-ring',width:roadHalf*2,color:'#55575a',asphalt:true,closed:true,points:Array.from({length:96},(_,i)=>ringPoint(i/96*Math.PI*2).map(v=>+v.toFixed(2)))},
 ...cityRoads.map(({axis,at,a0,a1},i)=>({key:'city-street-'+(i+1),width:roadHalf*2,color:'#55575a',asphalt:true,
  points:axis==='x'?[[a0,at],[a1,at]]:[[at,a0],[at,a1]]})),
]
export const inCity = (x,z,margin=0)=>inBlob(C,x,z,margin)


// A box {x, z, w, d, yaw} (half sizes, turned by yaw like everything else: local +z faces
// (sin yaw, cos yaw)) and its corners.
export function corners(o, grow = 0) {
 const c = Math.cos(o.yaw || 0), s = Math.sin(o.yaw || 0)
 return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, k]) => {
  const px = i * (o.w + grow), pz = k * (o.d + grow)
  return [o.x + px * c + pz * s, o.z - px * s + pz * c]
 })
}
// Do two turned boxes come closer than gap? (separating axis test)
export function boxesTouch(a, b, gap = 0) {
 const axes = o => {const c = Math.cos(o.yaw || 0), s = Math.sin(o.yaw || 0); return [[c, -s], [s, c]]}
 const [ax, az] = axes(a), [bx, bz] = axes(b), dx = b.x - a.x, dz = b.z - a.z
 for (const [nx, nz] of [ax, az, bx, bz]) {
  const reach = o => {const [ux, uz] = axes(o); return o.w * Math.abs(ux[0] * nx + ux[1] * nz) + o.d * Math.abs(uz[0] * nx + uz[1] * nz)}
  if (Math.abs(dx * nx + dz * nz) > reach(a) + reach(b) + gap) return false
 }
 return true
}

export const park = (() => {
 const x0 = X[2] + walkEdge, x1 = X[3] - walkEdge, z0 = -40 + walkEdge, z1 = 30 - walkEdge
 return {x0, x1, z0, z1, x: (x0 + x1) / 2, z: (z0 + z1) / 2}
})()


export const buildings=[center,dungeon]


// Is (x,z) inside a building's outer walls? (index or -1)
export function buildingAt(x, z, grow = 0) {
 for (let i = 0; i < buildings.length; i++) {
  const b = buildings[i], c = Math.cos(b.yaw), s = Math.sin(b.yaw), dx = x - b.x, dz = z - b.z
  if (Math.abs(dx * c - dz * s) < b.w + grow && Math.abs(dx * s + dz * c) < b.d + grow) return i
 }
 return -1
}

// Cars parked by the kerb line of a few streets: {x, z, yaw}.
export const parkingSpots = [
 {x: X[1] + 4.1, z: -64, yaw: 0}, {x: X[3] - 4.1, z: 62, yaw: Math.PI}, {x: X[4] + 4.1, z: 0, yaw: 0},
 {x: C.x + 60, z: -40 - 4.1, yaw: Math.PI / 2}, {x: C.x - 60, z: -92 + 4.1, yaw: -Math.PI / 2}
]
// The park in the middle of downtown: a fountain plaza, paths, lawns.
export const parkFountain = {x: park.x, z: park.z, r: 4.2}
export const parkTrees = []
{
 const rand = random(991)
 for (let n = 0; n < 90 && parkTrees.length < 24; n++) {
  const x = park.x0 + 4 + rand() * (park.x1 - park.x0 - 8), z = park.z0 + 4 + rand() * (park.z1 - park.z0 - 8)
  const dx = x - park.x, dz = z - park.z
  // Keep clear of the round plaza and the four paths (along the axes and the diagonals).
  if (Math.hypot(dx, dz) < 13 || Math.abs(dx) < 3.5 || Math.abs(dz) < 3.5 || Math.abs(Math.abs(dx) - Math.abs(dz)) < 4) continue
  if (parkTrees.some(([tx, tz]) => Math.hypot(x - tx, z - tz) < 6)) continue
  parkTrees.push([+x.toFixed(1), +z.toFixed(1)])
 }
}
// Benches around the fountain plaza, facing it.
export const parkBenches = []
for (let k = 0; k < 8; k++) {
 const a = (k + .5) * Math.PI / 4
 parkBenches.push([park.x + Math.cos(a) * 10.4, park.z + Math.sin(a) * 10.4, Math.atan2(-Math.cos(a), -Math.sin(a))])
}
export const parkLamps = []
for (let k = 0; k < 8; k++) {
 const a = k * Math.PI / 4
 parkLamps.push([park.x + Math.cos(a) * 12.6, park.z + Math.sin(a) * 12.6])
}


export const baseCityScenery=parkTrees.map(([x,z])=>({kind:'tree',x,z}))
for(let i=parkTrees.length-1;i>=0;i--){
 const tree=parkTrees[i]
 if(objectRemoved(storedMapLayout,'scenery',sceneryKey('tree',tree[0],tree[1]))){parkTrees.splice(i,1);continue}
 const moved=sceneryAt('tree',tree[0],tree[1])
 if(moved){tree[0]=moved.x;tree[1]=moved.z}
}
export const cityObstacles=[parkFountain,...parkTrees.map(([x,z])=>({x,z,r:.45}))]
export const cityRegions=[
 {x:C.x,z:C.z-120,label:'구름 도시'},
 {x:park.x,z:park.z-18,label:'중앙 공원'},
]
