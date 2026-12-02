// The city east of the plaza: a grid of asphalt avenues (north-south, x) and streets (east-west, z)
// with raised sidewalks, blocks of high-rises, a central park, city hall and five towers you can
// walk into and climb. Everything is generated from fixed numbers and a seeded random, so the
// server and every browser build exactly the same city.
import {random} from './random.mjs'
export const cityEdge = 150
const worldEdge = 400
export const avenues = [176, 236, 296, 356]
export const streets = [-360, -280, -200, -120, -40, 40, 120, 200, 280, 360]
// Half width of the asphalt, and how far the sidewalk reaches from the road's centre line.
export const roadHalf = 6.5, walkEdge = 11, kerb = .15
export const downtown = {x: 266, z: 0}
// Lines bounding the blocks: the world edge counts as a line without a road.
const xLines = [cityEdge, ...avenues, worldEdge], zLines = [-worldEdge, ...streets, worldEdge]
const isRoadX = x => avenues.includes(x), isRoadZ = z => streets.includes(z)
// Inside an avenue's or a street's asphalt (only east of the city edge).
export function onAsphalt(x, z, margin = 0) {
 if (x < cityEdge - margin) return false
 return avenues.some(a => Math.abs(x - a) < roadHalf + margin && Math.abs(z) < worldEdge) ||
  streets.some(s => Math.abs(z - s) < roadHalf + margin)
}
export const inCity = (x, z, margin = 0) => x > cityEdge - margin
// Blocks: the raised sidewalk-and-lots slab between roads.
export const blocks = []
for (let i = 0; i < xLines.length - 1; i++) for (let j = 0; j < zLines.length - 1; j++) {
 const x0 = xLines[i] + (isRoadX(xLines[i]) ? roadHalf : 0), x1 = xLines[i + 1] - (isRoadX(xLines[i + 1]) ? roadHalf : 0)
 const z0 = zLines[j] + (isRoadZ(zLines[j]) ? roadHalf : 0), z1 = zLines[j + 1] - (isRoadZ(zLines[j + 1]) ? roadHalf : 0)
 blocks.push({i, j, x0, x1, z0, z1, x: (x0 + x1) / 2, z: (z0 + z1) / 2,
  roads: {west: isRoadX(xLines[i]), east: isRoadX(xLines[i + 1]), north: isRoadZ(zLines[j]), south: isRoadZ(zLines[j + 1])}})
}
const blockAt = (x, z) => blocks.find(b => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1)
export const park = blockAt(266, 0)
export const cityHallBlock = blockAt(326, 160)
// The lots inside a block: where a building may stand (inside the sidewalks).
function lotsOf(b) {
 const inset = walkEdge - roadHalf
 const x0 = b.x0 + (b.roads.west ? inset : 1.5), x1 = b.x1 - (b.roads.east ? inset : 1.5)
 const z0 = b.z0 + (b.roads.north ? inset : 1.5), z1 = b.z1 - (b.roads.south ? inset : 1.5)
 const cols = x1 - x0 > 30 && b.roads.west && b.roads.east ? 2 : 1, rows = z1 - z0 > 40 ? 2 : 1, lots = []
 for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
  const lx0 = x0 + (x1 - x0) * c / cols, lx1 = x0 + (x1 - x0) * (c + 1) / cols
  const lz0 = z0 + (z1 - z0) * r / rows, lz1 = z0 + (z1 - z0) * (r + 1) / rows
  // A building faces the road it is closest to (avenues first: they are the busy ones).
  const face = cols === 2 ? (c ? [1, 0] : [-1, 0]) : b.roads.west && !b.roads.east ? [-1, 0] : b.roads.east ? [1, 0] : rows === 2 ? (r ? [0, 1] : [0, -1]) : b.roads.north ? [0, -1] : [0, 1]
  lots.push({x0: lx0, x1: lx1, z0: lz0, z1: lz1, face})
 }
 return lots
}
// Towers: five storeys you can walk into, all around the park. yaw turns the entrance to the road.
export const towers = [
 {x: 217, z: -15, yaw: Math.PI / 2, w: 8, d: 7, floors: 5, style: 0, name: '하늘 타워'},
 {x: 217, z: 16, yaw: Math.PI / 2, w: 8, d: 7, floors: 5, style: 1, name: '구름 빌딩'},
 {x: 315, z: -15, yaw: -Math.PI / 2, w: 8, d: 7, floors: 5, style: 2, name: '별빛 센터'},
 {x: 315, z: 16, yaw: -Math.PI / 2, w: 8, d: 7, floors: 5, style: 3, name: '노을 오피스'},
 {x: 266, z: 59, yaw: Math.PI, w: 8, d: 7, floors: 5, style: 4, name: '광장 타워'}
]
const towerBox = t => {const turned = Math.round(Math.sin(t.yaw)) !== 0; return {x: t.x, z: t.z, w: turned ? t.d : t.w, d: turned ? t.w : t.d}}
// Ordinary buildings (walls on every side). style picks the facade (see the client's textures).
export const buildings = []
{
 const rand = random(7331)
 for (const b of blocks) {
  if (b === park) continue
  if (b === cityHallBlock) continue
  for (const lot of lotsOf(b)) {
   const cx = (lot.x0 + lot.x1) / 2, cz = (lot.z0 + lot.z1) / 2
   if (towers.some(t => {const box = towerBox(t); return Math.abs(box.x - cx) < (lot.x1 - lot.x0) / 2 + box.w && Math.abs(box.z - cz) < (lot.z1 - lot.z0) / 2 + box.d})) {
    // A tower takes part of this lot: fill the rest with a low building only if there is room.
    continue
   }
   const away = Math.hypot(cx - downtown.x, cz - downtown.z)
   const tall = Math.max(0, 1 - away / 330)
   const lw = lot.x1 - lot.x0, ld = lot.z1 - lot.z0
   // Long lots facing an avenue sometimes hold two buildings side by side.
   const split = lot.face[0] !== 0 && ld > 40 && rand() < .45
   const parts = split ? [[lot.z0, cz], [cz, lot.z1]] : [[lot.z0, lot.z1]]
   for (const [z0, z1] of parts) {
    const gap = 1.2 + rand() * 1.5
    const w = (lw - gap * 2) / 2 * (.86 + rand() * .14), d = (z1 - z0 - gap * 2) / 2 * (.84 + rand() * .16)
    // Pushed up to the sidewalk on its front side.
    const x = lot.face[0] > 0 ? lot.x1 - .6 - w : lot.face[0] < 0 ? lot.x0 + .6 + w : (lot.x0 + lot.x1) / 2
    const z = lot.face[1] > 0 ? z1 - .6 - d : lot.face[1] < 0 ? z0 + .6 + d : (z0 + z1) / 2
    const storeys = Math.round(2 + tall * 5 + rand() * (2 + tall * 3))
    buildings.push({x: +x.toFixed(2), z: +z.toFixed(2), w: +w.toFixed(2), d: +d.toFixed(2), h: +(storeys * 3.6 + .6).toFixed(1), style: Math.floor(rand() * 6), face: lot.face, seed: Math.floor(rand() * 1e6)})
   }
  }
 }
}
// City hall: a wide hall with columns at the back of its block, a plaza and steps in front (+z).
export const cityHall = {x: cityHallBlock.x, z: cityHallBlock.z0 + 18, w: 17, d: 11, h: 15}
// Street furniture along the sidewalks. Each item: [x, z, yaw] (yaw faces the road).
export const streetLamps = [], streetTrees = [], cityBenches = [], hydrants = [], trafficLights = [], busStops = [], bins = []
const intersections = []
for (const a of avenues) for (const s of streets) intersections.push([a, s])
// Positions along a block side, starting `first` in from each corner, every `step`.
function along(from, to, first, step) {
 const list = []
 for (let t = from + first; t <= to - first + .01; t += step) list.push(t)
 return list
}
for (const b of blocks) {
 const sides = []
 // [road centre line, side axis ('x' road runs along z), sign towards the block, from, to]
 if (b.roads.west) sides.push({axis: 'z', line: b.x0 - roadHalf, sign: 1, from: b.z0, to: b.z1})
 if (b.roads.east) sides.push({axis: 'z', line: b.x1 + roadHalf, sign: -1, from: b.z0, to: b.z1})
 if (b.roads.north) sides.push({axis: 'x', line: b.z0 - roadHalf, sign: 1, from: b.x0, to: b.x1})
 if (b.roads.south) sides.push({axis: 'x', line: b.z1 + roadHalf, sign: -1, from: b.x0, to: b.x1})
 sides.forEach((side, k) => {
  const at = (t, offset) => side.axis === 'z' ? [side.line + side.sign * offset, t] : [t, side.line + side.sign * offset]
  // Yaw that faces the road: the road is at -sign along the cross axis.
  const facing = side.axis === 'z' ? (side.sign > 0 ? -Math.PI / 2 : Math.PI / 2) : (side.sign > 0 ? Math.PI : 0)
  const stagger = (b.i + b.j + k) % 2 ? 12 : 0
  const lamps = along(side.from, side.to, 9 + stagger / 2, 24)
  for (const t of lamps) streetLamps.push([...at(t, 7.1), facing])
  // Trees halfway between lamps, benches and bins beside every other tree.
  for (let n = 0; n < lamps.length - 1; n++) {
   const t = (lamps[n] + lamps[n + 1]) / 2
   streetTrees.push(at(t, 7.5))
   if (n % 2 === 0 && b !== park) cityBenches.push([...at(t + 4.5, 10), facing])
   if (n % 2 === 1) bins.push(at(t + 3.2, 7.3))
  }
  // A hydrant near one corner of each side.
  hydrants.push(at(side.from + 5, 7.2))
  // Bus shelters on the avenues, one per block side, facing the road.
  if (side.axis === 'z' && (b.j % 2 === 0) && b !== park && side.to - side.from > 50) busStops.push({x: at((side.from + side.to) / 2, 9.6)[0], z: (side.from + side.to) / 2, yaw: facing})
 })
}
// Traffic lights on the corners of every crossing, each looking along its road.
for (const [a, s] of intersections) for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
 trafficLights.push([a + sx * (roadHalf + .7), s + sz * (roadHalf + .7), sx > 0 ? Math.PI / 2 : -Math.PI / 2])
}
// The park in the middle of downtown: a fountain plaza, paths, lawns.
export const parkFountain = {x: park.x, z: park.z, r: 4.2}
export const parkTrees = []
{
 const rand = random(991)
 for (let n = 0; n < 60 && parkTrees.length < 22; n++) {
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
// Rotated box obstacle for a bench: its long side across `yaw`.
const benchBox = (x, z, yaw) => {const across = Math.abs(Math.sin(yaw)) > .7; return {x, z, w: across ? .44 : 1.11, d: across ? 1.11 : .44, top: .7}}
// Everything solid in the city.
export const cityObstacles = [
 ...blocks.map(b => ({x: b.x, z: b.z, w: (b.x1 - b.x0) / 2, d: (b.z1 - b.z0) / 2, top: kerb, kerb: true})),
 ...buildings.map(({x, z, w, d, h}) => ({x, z, w, d, top: h})),
 {x: cityHall.x, z: cityHall.z, w: cityHall.w, d: cityHall.d, top: cityHall.h},
 parkFountain,
 ...streetLamps.map(([x, z]) => ({x, z, r: .18})),
 ...parkLamps.map(([x, z]) => ({x, z, r: .18})),
 ...streetTrees.map(([x, z]) => ({x, z, r: .32})),
 ...parkTrees.map(([x, z]) => ({x, z, r: .45})),
 ...hydrants.map(([x, z]) => ({x, z, r: .22})),
 ...bins.map(([x, z]) => ({x, z, r: .3})),
 ...trafficLights.map(([x, z]) => ({x, z, r: .18})),
 ...[...cityBenches, ...parkBenches].map(([x, z, yaw]) => benchBox(x, z, yaw)),
 // The back panel of each bus shelter (open towards the road).
 ...busStops.map(({x, z, yaw}) => {const ox = -Math.sin(yaw) * .9, oz = -Math.cos(yaw) * .9; const across = Math.abs(Math.sin(yaw)) > .7; return {x: x + ox, z: z + oz, w: across ? .1 : 2.1, d: across ? 2.1 : .1}})
]
export const cityRegions = [
 {x: 266, z: -60, label: '구름 도시'},
 {x: park.x, z: park.z - 18, label: '중앙 공원'},
 {x: cityHall.x, z: cityHall.z + 24, label: '시청 광장'}
]
