// 솔바람 저택 1~3호: three 중형 저택 in a row west of the 스킬 가게, on a street of their own.
// Each is a two-storey house with a 옥탑방 (a small room on the roof, the rest of the roof a deck
// with a parapet), three parking spaces on its east side, and a 소방봉: a hole in the upstairs
// floor with a brass pole through it, so you drop straight to the living room (E at the pole goes
// back up). Houses face +z (front door on the street side). Local coordinates: x across the front,
// z towards the front, both from the middle of the house.
import {applyVillas, storedMapLayout} from './map-layout.mjs'
import {furnitureSeats} from './furniture.mjs'
export const villaSize = {w: 8, d: 6.5, upper: 3.6, roof: 7.2, attic: 2.6}
export const villaStreetZ = -136
export const villaStreet = [[14.6, villaStreetZ], [8, villaStreetZ], [-20, villaStreetZ + .3], [-60, villaStreetZ], [-100, villaStreetZ + .3], [-130, villaStreetZ], [-149, villaStreetZ]]
// The three on 솔바람 길, then any moved or added in the map editor (shared/map-layout.json).
export const baseVillaSpots = [-68, -100, -132].map(x => ({x, z: villaStreetZ - 13.5}))
export const villaSpots = applyVillas(baseVillaSpots, storedMapLayout)
// A villa still in its row on 솔바람 길 gets paths down to the street; one moved or added elsewhere
// gets short ones (draw its road in the editor).
export const onVillaStreet = v => Math.abs(v.z - (villaStreetZ - 13.5)) < .5 && v.x > villaStreet.at(-1)[0] && v.x < villaStreet[0][0]
const {w: W, d: D, upper: U, roof: R, attic: A} = villaSize
const t = .16
// Stairs: the first flight along the east wall (rising to the back), the second along the back
// wall (rising to the west) up into the 옥탑방.
export const villaStairs = [
 {axis: 'z', across: [6, W - t], from: 4.8, to: -2.4, bottom: 0, top: U, count: 12},
 {axis: 'x', across: [-D + t, -4.7], from: 5.6, to: -1.6, bottom: U, top: R, count: 12},
]
export const villaAttic = {left: -5, right: 3.9, back: -D, front: -1.8}
export const villaPole = {x: -7.2, z: 5.5, hole: {left: -W, right: -6.5, back: 4.7, front: D}}
export const villaBath = {left: 1, right: 5.84, back: 1.4, front: D, doorZ: 4.8}
// Parking: three spaces east of the house, noses to the street.
export const villaParkingSpace = {w: 1.55, d: 2.9}
export const villaParkingX = [10.6, 13.8, 17]
export const villaParkingZ = D - villaParkingSpace.d - .1

const local = (v, x, z) => ({x: v.x + x, z: v.z + z})
export const villaHomes = villaSpots.map(v => ({
 id: 'villa' + v.number, number: v.number, label: storedMapLayout.homeInfo?.['villa'+v.number]?.name??`솔바람 저택 ${v.number}번지`, kind: 'villa', x: v.x, z: v.z,
 parking: villaParkingX.map(px => ({...local(v, px, villaParkingZ), yaw: 0, ...villaParkingSpace}))
}))
export const insideVilla = (v, x, z, grow = 0) => Math.abs(x - v.x) < W + grow && Math.abs(z - v.z) < D + grow
export const villaAt = (x, z, grow = 0) => villaSpots.findIndex(v => insideVilla(v, x, z, grow))
// The level a duck stands on in a villa: 0 downstairs, 1 upstairs, 2 on the roof.
export const villaLevel = y => y >= R - .3 ? 2 : y >= U - .3 ? 1 : 0

// Every solid piece of one villa: walls, floors, steps, railings (kind, level for the screen).
function shell(v) {
 const parts = []
 const block = (kind, x1, x2, z1, z2, bottom, top, level) =>
  parts.push({...local(v, (x1 + x2) / 2, (z1 + z2) / 2), w: (x2 - x1) / 2, d: (z2 - z1) / 2, bottom, top, kind, level})
 const wallX = (z, x1, x2, bottom, top, level, kind = 'wall') => block(kind, x1, x2, z - t, z + t, bottom, top, level)
 const wallZ = (x, z1, z2, bottom, top, level, kind = 'wall') => block(kind, x - t, x + t, z1, z2, bottom, top, level)
 // Floors: upstairs (holes for the first flight and the pole), the roof (a hole for the second
 // flight, inside the 옥탑방) and the 옥탑방's own roof.
 const {hole} = villaPole
 block('slab', -W, hole.right, -D, hole.back, U - .26, U, 1)
 // The first flight's hole is a little wider than its steps, with a wall on its open side from
 // the floor up, so your head never catches the floor's edge while you climb.
 block('slab', hole.right, 5.7, -D, D, U - .26, U, 1)
 block('slab', 5.7, W, -D, -2.4, U - .26, U, 1)
 block('slab', 5.7, W, 4.8, D, U - .26, U, 1)
 block('stairWall', 5.7, 6, -2.4, 4.8, 0, U - .26, 0)
 block('roof', -W, -1.6, -D, D, R - .26, R, 2)
 block('roof', -1.6, 3.3, -4.3, D, R - .26, R, 2)
 block('roof', 3.3, W, -D, D, R - .26, R, 2)
 block('atticRoof', villaAttic.left - .2, villaAttic.right + .2, -D - .1, villaAttic.front + .2, R + A, R + A + .26, 3)
 // Outer walls, a storey at a time; the front door downstairs.
 for (const [floor, level] of [[0, 0], [U, 1]]) {
  const top = level ? R - .26 : U - .26
  wallX(-D + t, -W, W, floor, top, level, 'shell')
  wallZ(-W + t, -D, D, floor, top, level, 'shell')
  wallZ(W - t, -D, D, floor, top, level, 'shell')
  if (level) wallX(D - t, -W, W, floor, top, level, 'front')
  else {
   wallX(D - t, -W, -4, floor, top, level, 'front'); wallX(D - t, -2, W, floor, top, level, 'front')
   wallX(D - t, -4, -2, 2.6, top, level, 'front')
  }
 }
 // The bathroom upstairs (door on its west side) and the railings round the stair and pole holes.
 const b = villaBath
 wallX(b.back, b.left, b.right + t, U, R - .26, 1, 'bathWall')
 wallZ(b.right, b.back, D, U, R - .26, 1, 'bathWall')
 wallZ(b.left, b.back, b.doorZ - .8, U, R - .26, 1, 'bathWall')
 wallZ(b.left, b.doorZ + .8, D, U, R - .26, 1, 'bathWall')
 wallZ(b.left, b.doorZ - .8, b.doorZ + .8, U + 2.4, R - .26, 1, 'bathWall')
 wallZ(5.85, -2.4, b.back, U, U + .95, 1, 'guard')
 wallX(hole.back - t, -W, hole.right, U, U + .95, 1, 'guard')
 // Parapet round the roof; the 옥탑방 on its back west part (door to the deck at the front).
 wallX(D - t, -W, W, R, R + 1, 2, 'parapet')
 wallZ(-W + t, -D, D, R, R + 1, 2, 'parapet')
 wallZ(W - t, -D, D, R, R + 1, 2, 'parapet')
 wallX(-D + t, villaAttic.right, W, R, R + 1, 2, 'parapet')
 wallX(-D + t, -W, villaAttic.left, R, R + 1, 2, 'parapet')
 const a = villaAttic
 wallX(-D + t, a.left, a.right, R, R + A, 2, 'attic')
 wallZ(a.left, -D, a.front + t, R, R + A, 2, 'attic')
 wallZ(a.right, -D, a.front + t, R, R + A, 2, 'attic')
 wallX(a.front, a.left, -4.1, R, R + A, 2, 'attic'); wallX(a.front, -2.5, a.right, R, R + A, 2, 'attic')
 wallX(a.front, -4.1, -2.5, R + 2.3, R + A, 2, 'attic')
 wallX(-4.3 + t, -1.6, 3.3, R, R + .95, 2, 'guard')
 wallZ(3.3 + t, -D, -4.3, R, R + .95, 2, 'guard')
 // The steps.
 for (const s of villaStairs) {
  const tread = (s.from - s.to) / s.count
  for (let step = 0; step < s.count; step++) {
   const at = s.from - step * tread, top = s.bottom + (step + 1) * (s.top - s.bottom) / s.count
   const level = s.bottom ? 1 : 0
   if (s.axis === 'z') block('step', s.across[0], s.across[1], at - tread, at, Math.max(s.bottom - .05, top - .32), top, level)
   else block('step', at - tread, at, s.across[0], s.across[1], Math.max(s.bottom - .05, top - .32), top, level)
  }
 }
 return parts
}
export const villaParts = villaSpots.map(shell)

// Furniture, by kind (the 대저택's and the houses' pieces, and a few new ones), in local units.
// top: how high it stands (for its solid); seats: how many can sit on it.
const piece = (kind, x, z, y, w, d, yaw = 0, seats = 0) => ({kind, x, z, y, w, d, yaw, seats})
export const villaFurnitureLocal = [
 // Downstairs: the living room round the fire, the kitchen and dining table, shoes by the door.
 piece('sofa', -4, -1.6, 0, 1.86, .8, Math.PI, 3),
 piece('coffeeTable', -4, -3.5, 0, 1.2, .6),
 piece('table', 3.3, -1.8, 0, 1.2, .75),
 ...[-3.25, -.35].flatMap(z => [2.35, 4.25].map(x => piece('chair', x, z, 0, .39, .38, z < -1 ? 0 : Math.PI, 1))),
 piece('counter', 2.9, -5.85, 0, 2.4, .45),
 piece('fridge', 7.1, -5.75, 0, .62, .45),
 piece('shoeRack', -5.7, 5.9, 0, .8, .24),
 piece('plant', -7.25, -5.7, 0, .35, .35),
 piece('plant', .6, 5.8, 0, .35, .35),
 // Upstairs: the bedroom at the back, a lounge at the front, a desk under the stairs' end.
 piece('bed', -6.1, -1.4, U, 1.85, 1.66, Math.PI / 2, 2),
 piece('nightstand', -7.4, -3.7, U, .35, .36),
 piece('nightstand', -7.4, .85, U, .35, .36),
 piece('wardrobe', -5, -5.75, U, 1.3, .59),
 piece('desk', -2.7, -5.9, U, .75, .38),
 piece('sofa', -3.5, 2.6, U, 1.86, .8, 0, 3),
 // 옥탑방: an empty room with a plant (no bed), and on the deck a parasol table with two chairs, a drying rack, pots.
 piece('plant', -4.4, -5.8, R, .35, .35),
 piece('parasolTable', 2.6, 2.4, R, .6, .6),
 piece('chair', 1.45, 2.4, R, .39, .38, Math.PI / 2, 1),
 piece('chair', 3.75, 2.4, R, .39, .38, -Math.PI / 2, 1),
 piece('dryingRack', -5.6, 3, R, .9, .3),
 piece('plant', -7.3, 5.8, R, .35, .35),
 piece('plant', 7.3, 5.8, R, .35, .35),
 piece('plant', 7.3, -5.8, R, .35, .35),
]
export const villaFurnitureTop = {bed: .63, sofa: .61, chair: .56, wardrobe: 2.25, nightstand: .58, counter: 1.08, table: .84,
 coffeeTable: .51, fridge: 2.36, shoeRack: .9, plant: 1.1, desk: .76, parasolTable: .74, dryingRack: 1.2}
export const villaFurniture = villaSpots.flatMap((v, villa) => villaFurnitureLocal.map(f => ({...f, ...local(v, f.x, f.z), villa})))
// Things that switch on and off with E (the 대저택's kinds): the fire, the kitchen tap, the TV,
// a reading lamp, and upstairs the washbasin and the shower.
const fixture = (kind, x, z, y, yaw, label) => ({kind, x, z, y, yaw, label})
export const villaFixturesLocal = [
 fixture('fire', -4, -5.85, 0, 0, '벽난로 켜기'),
 fixture('kitchen', 2.2, -5.85, 0, 0, '주방 수도 틀기'),
 fixture('television', -3.5, 5.95, U, Math.PI, 'TV 켜기'),
 fixture('readingLamp', -6.4, 2.6, U, Math.PI / 2, '무드등 켜기'),
 // The 세면대 stands off the bathroom wall (its face at x 5.68) so its mirror is in front of it.
 fixture('sink', 5.05, 4.6, U, -Math.PI / 2, '세면대 물 틀기'),
 fixture('shower', 2.3, 2.75, U, 0, '샤워기 켜기'),
]
export const villaFixtures = villaSpots.flatMap((v, villa) => villaFixturesLocal.map(f => ({...f, ...local(v, f.x, f.z), villa})))
export const villaSeats = furnitureSeats(villaFurniture)
// Doors: the front door, the bathroom's and the 옥탑방's (in this order for each villa).
export const villaDoorsLocal = [
 {x: -3, z: D - t, bottom: 0, top: 2.6, half: 1, yaw: 0},
 {x: villaBath.left, z: villaBath.doorZ, bottom: U, top: U + 2.4, half: .8, yaw: Math.PI / 2},
 {x: -3.3, z: villaAttic.front, bottom: R, top: R + 2.3, half: .8, yaw: 0},
]
export const villaDoors = villaSpots.flatMap((v, villa) => villaDoorsLocal.map(d => ({...d, ...local(v, d.x, d.z), thick: .1, villa})))
const offset = (f, d) => ({x: f.x + d * Math.sin(f.yaw ?? 0), z: f.z + d * Math.cos(f.yaw ?? 0)})
export const villaSolids = [
 ...villaParts.flat(),
 ...villaFurniture.map(f => f.kind === 'plant' || f.kind === 'parasolTable'
  ? {x: f.x, z: f.z, r: f.kind === 'plant' ? .32 : .62, bottom: f.y, top: f.y + villaFurnitureTop[f.kind]}
  : {x: f.x, z: f.z, w: f.w, d: f.d, yaw: f.yaw, bottom: f.y, top: f.y + villaFurnitureTop[f.kind]}),
 ...villaFixtures.filter(f => f.kind === 'sink').map(f => ({...offset(f, -.145), w: .94, d: .525, yaw: f.yaw, bottom: f.y, top: f.y + 1.12})),
 ...villaFixtures.filter(f => f.kind === 'fire').map(f => ({x: f.x, z: f.z, w: 1.49, d: .62, bottom: f.y, top: f.y + 1.18})),
 ...villaFixtures.filter(f => f.kind === 'readingLamp').map(f => ({x: f.x, z: f.z, r: .28, bottom: f.y, top: f.y + 1.95})),
 ...villaFixtures.filter(f => f.kind === 'television').map(f => ({x: f.x, z: f.z, w: 1.42, d: .49, yaw: f.yaw, bottom: f.y, top: f.y + .72})),
 ...villaFixtures.filter(f => f.kind === 'shower').flatMap(f => [
  {x: f.x - .99, z: f.z, w: .04, d: 1.06, bottom: f.y, top: f.y + 2.21},
  {x: f.x + 1.05, z: f.z - .31, w: .035, d: .75, bottom: f.y, top: f.y + 2.21}]),
]
// E points: each fixture, and the 소방봉 (from upstairs: slide down; from downstairs: climb up).
export function villaInteractionPoints(player) {
 const points = []
 villaFixtures.forEach((f, id) => {
  const approach = {sink: .67, fire: 1.0, kitchen: 1.1, readingLamp: .6, television: .95}[f.kind] ?? 0
  points.push({...offset(f, approach), y: f.y, kind: 'villaFixture', id, reach: 1.85})
 })
 villaSpots.forEach((v, id) => {
  for (const y of [0, U]) points.push({...local(v, villaPole.x + (y ? 1.15 : .35), villaPole.z - (y ? 0 : .85)), y, kind: 'villaPole', id, reach: 1.5})
 })
 return points.filter(p => Math.abs(p.y - player.y) < .65 && Math.hypot(p.x - player.x, p.z - player.z) < p.reach)
}
// Where the pole takes you: down into the hole (you fall to the living room), or up beside it.
export const villaPoleSpot = (id, up) => up
 ? {...local(villaSpots[id], villaPole.x + 1.2, villaPole.z), y: U}
 : {...local(villaSpots[id], villaPole.x + .05, villaPole.z), y: U - .3}
