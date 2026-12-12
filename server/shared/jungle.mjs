// The jungle west of the plaza: one big round forest (it ends all round, so the world can grow
// later) with dirt trails under giant trees, a stepped temple you can climb, a waterfall with its
// pool and the stream it feeds into a lagoon, a tree house, old ruins and an explorers' camp.
import {random} from './random.mjs'
import {sampleCurve, distanceToLine} from './curve.mjs'
import {inBlob, blobDepth} from './blob.mjs'
import {storedMapLayout} from './map-layout.mjs'
// The jungle's round edge (see blob.mjs): about 262 from its middle, wobbling ±25.
// The whole jungle sits south-west of the plaza (about 8 o'clock); everything below is laid out
// around its old spot and moved by (DX, DZ) with J.
const DX = -15, DZ = 160
const J = (x, z) => [x + DX, z + DZ]
export const jungleArea = {x: -440 + DX, z: -10 + DZ, r: 262, waves: [[3, 13, .5], [5, 8, 1.7], [9, 4, 0]]}
export const inJungle = (x, z, margin = 0) => inBlob(jungleArea, x, z, margin)
// How deep (x,z) is inside the jungle (negative outside).
export const jungleDepth = (x, z) => blobDepth(jungleArea, x, z)
const trail = points => ({width: 3.6, color: '#a88a5f', kind: 'trail', points})
// The stepped temple: tiers shrinking towards the top, a stair up the east face, a shrine on top.
export const temple = {x: -300 + DX, z: 25 + DZ, tiers: 5, half: 13, shrink: 2.2, rise: .9}
const T = (x, z) => [temple.x + x, temple.z + z]
// Trails that start on a plaza road keep that first point and bend over to the moved jungle.
const link = points => points.map(([x, z], i) => {const f = i / (points.length - 1); return [x + DX * f, z + DZ * f]})
const inside = points => points.map(([x, z]) => J(x, z))
export const trailSpecs = [
 // From the plaza's west road to the temple plaza.
 trail(link([[-117, 4], [-140, 8], [-165, 14], [-195, 20], [-228, 24], [-262, 25]])),
 // Temple to the waterfall (west).
 trail(inside([[-273, 8], [-286, -8], [-310, -22], [-345, -32], [-380, -38], [-412, -40]])),
 // The forest road from the plaza to the tree house, and on to the waterfall trail.
 trail(link([[-113, -105], [-140, -108], [-170, -104], [-200, -96], [-235, -88], [-269, -84]])),
 trail(inside([[-283, -73], [-291, -52], [-305, -27]])),
 // Down to the lagoon at the end of the stream.
 trail(inside([[-345, -32], [-352, -70], [-360, -100], [-369, -128]])),
 // Temple to the explorers' camp, joined by the ridge road from the plaza.
 trail(inside([[-273, 42], [-278, 60], [-276, 74], [-268, 81]])),
 trail(link([[-102, 116], [-130, 118], [-165, 114], [-200, 107], [-232, 99], [-255, 95]])),
 // Camp to the ruins.
 trail(inside([[-280, 95], [-305, 101], [-332, 106], [-356, 106]]))
]
export const trails = trailSpecs.flatMap((spec,i)=>{
 const edit=storedMapLayout.baseRoads[`jungle-trail-${i+1}`]
 return edit?.removed?[]:[{...spec,width:edit?.width??spec.width,points:sampleCurve(edit?.points??spec.points)}]
})
const stair = {steps: 15, rise: .3, from: temple.x + 14.5, half: 2.2}
stair.run = (stair.from - (temple.x + temple.half - temple.shrink * (temple.tiers - 1))) / stair.steps
export const templeStair = stair
export const templeTop = temple.tiers * temple.rise
export const templePlaza = {x: temple.x + 27, z: temple.z, w: 11, d: 17}
const templeParts = []
for (let k = 0; k < temple.tiers; k++) {
 const half = temple.half - temple.shrink * k
 templeParts.push({x: temple.x, z: temple.z, w: half, d: half, top: temple.rise * (k + 1), tier: k})
}
for (let i = 1; i <= stair.steps; i++) {
 templeParts.push({x: stair.from - (i - .5) * stair.run, z: temple.z, w: stair.run / 2, d: stair.half, top: +(stair.rise * i).toFixed(2), step: i})
}
export {templeParts}
// Shrine pillars on the top tier.
export const shrinePillars = [[-2.6, -2.6], [2.6, -2.6], [-2.6, 2.6], [2.6, 2.6]].map(([x, z]) => T(x, z))
// Broken columns lining the temple plaza.
export const columns = [[20, -14, 3.2], [32, -14, 1.6], [20, 14, 2.4], [32, 14, 3.4], [38, -8, 1.1], [38, 8, 2.8]].map(([x, z, h]) => [...T(x, z), h])
// Waterfall: a cliff on the jungle's west side, a plunge pool, and the stream it feeds, which
// winds south-east into a quiet lagoon.
export const cliff = {x: -460 + DX, z: -40 + DZ, w: 17, d: 32, h: 16}
export const pool = {x: -427 + DX, z: -40 + DZ, r: 13}
export const lagoon = {x: -380 + DX, z: -140 + DZ, r: 11}
export const stream = {width: 7, color: '#5aa9a6', points: sampleCurve(inside([[-427, -52], [-421, -74], [-410, -97], [-397, -116], [-386, -131]]), 1.25)}
// A box around the stream, to look it up quickly.
export const streamBox = {x0: -440 + DX, x1: -375 + DX, z0: -145 + DZ, z1: -45 + DZ}
// The tree house: a giant tree with planks spiralling up to a deck.
export const treeHouse = {x: -280 + DX, z: -82 + DZ, trunk: 2.3, deck: 6.4}
// Six planks on a circle around the trunk, each .9 higher (a jump), the last one beside the deck.
export const treeLedges = []
for (let i = 0; i < 6; i++) {
 const a = (-135 + i * 45) * Math.PI / 180, top = +(1 + i * .9).toFixed(2)
 treeLedges.push({x: +(treeHouse.x + Math.cos(a) * 6.2).toFixed(2), z: +(treeHouse.z + Math.sin(a) * 6.2).toFixed(2), w: .95, d: .95, top, ...(i ? {bottom: top - .3} : {})})
}
// The deck around the trunk, in four planks so the trunk stays in the middle.
{
 const {x, z, deck} = treeHouse, plank = {top: deck, bottom: deck - .35, deck: true}
 treeLedges.push({x, z: z - 3.4, w: 4.6, d: 1.2, ...plank}, {x, z: z + 3.4, w: 4.6, d: 1.2, ...plank},
  {x: x - 3.4, z, w: 1.2, d: 2.2, ...plank}, {x: x + 3.4, z, w: 1.2, d: 2.2, ...plank})
}
// The railing: open on the south side, where the planks arrive.
export const deckRails = [
 {x: treeHouse.x, z: treeHouse.z - 4.55, w: 4.6, d: .06, top: treeHouse.deck + 1, bottom: treeHouse.deck},
 {x: treeHouse.x - 4.55, z: treeHouse.z, w: .06, d: 4.6, top: treeHouse.deck + 1, bottom: treeHouse.deck},
 {x: treeHouse.x + 4.55, z: treeHouse.z, w: .06, d: 4.6, top: treeHouse.deck + 1, bottom: treeHouse.deck}
]
// Ruins in the north-west: broken walls of different heights (some you can climb), fallen columns.
export const ruins = {x: -372 + DX, z: 105 + DZ, r: 15}
export const ruinWalls = [
 {x: -381.0, z: 97.0, w: 4, d: .6, top: 2.2}, {x: -366.0, z: 96.0, w: 3, d: .6, top: 1.1}, {x: -385.6, z: 106.0, w: .6, d: 4.5, top: 1.6},
 {x: -359.0, z: 107.0, w: .6, d: 3.5, top: 2.6}, {x: -376.0, z: 114.0, w: 2.4, d: .6, top: .8}, {x: -370.0, z: 102.0, w: 1.4, d: 1.4, top: 3.4}
].map(o => ({...o, x: o.x + DX, z: o.z + DZ}))
// The explorers' camp, where the ridge road and the temple trail meet.
export const jungleCamp = {x: -268 + DX, z: 92 + DZ, r: 12}
export const campTents = [[-276, 98, 0xc27b55], [-260, 99, 0x5f8f74], [-268, 106, 0xd9b26b]].map(([x, z, c]) => [...J(x, z), c])
export const jungleRegions = [
 {x: temple.x, z: temple.z - 20, label: '해돋이 신전'},
 {x: pool.x, z: pool.z - 18, label: '무지개 폭포'},
 {x: treeHouse.x, z: treeHouse.z - 12, label: '나무 위 오두막'},
 {x: ruins.x, z: ruins.z - 18, label: '잊힌 유적'},
 {x: jungleCamp.x, z: jungleCamp.z - 16, label: '탐험가 캠프'},
 {x: lagoon.x, z: lagoon.z - 16, label: '고요한 늪'},
 {x: -540 + DX, z: 40 + DZ, label: '초록 정글'}
]
// Ground free for trees and plants: off trails, water and the places above.
export function jungleClear(x, z, clearance = 1) {
 if (jungleDepth(x, z) < 4) return false
 for (const t of trails) if (distanceToLine(x, z, t.points) < t.width / 2 + clearance) return false
 if (distanceToLine(x, z, stream.points) < stream.width / 2 + clearance) return false
 if (Math.abs(x - temple.x) < temple.half + 5 + clearance && Math.abs(z - temple.z) < temple.half + 5 + clearance) return false
 if (Math.abs(x - templePlaza.x) < templePlaza.w + clearance && Math.abs(z - templePlaza.z) < templePlaza.d + clearance) return false
 if (Math.hypot(x - pool.x, z - pool.z) < pool.r + 3 + clearance) return false
 if (Math.hypot(x - lagoon.x, z - lagoon.z) < lagoon.r + 2 + clearance) return false
 if (x < cliff.x + cliff.w + 2 + clearance && Math.abs(z - cliff.z) < cliff.d + clearance) return false
 if (Math.hypot(x - treeHouse.x, z - treeHouse.z) < 9 + clearance) return false
 if (Math.hypot(x - ruins.x, z - ruins.z) < ruins.r + clearance) return false
 if (Math.hypot(x - jungleCamp.x, z - jungleCamp.z) < jungleCamp.r + 4 + clearance) return false
 return true
}
// Giant trees (do not fall): [x, z, trunk radius, height]. Jittered grid so the canopy is even.
export const giantTrees = []
// Smaller jungle trees that can be knocked over like the plaza's: [x, z].
export const jungleTrees = []
{
 const rand = random(4242)
 const {x: cx, z: cz} = jungleArea, reach = jungleArea.r + 30
 for (let gx = cx - reach; gx < cx + reach; gx += 22) for (let gz = cz - reach; gz < cz + reach; gz += 22) {
  const x = gx + (rand() - .5) * 14, z = gz + (rand() - .5) * 14
  if (!jungleClear(x, z, 4.5) || jungleDepth(x, z) < 9) continue
  giantTrees.push([+x.toFixed(1), +z.toFixed(1), +(1.3 + rand() * .7).toFixed(2), +(13 + rand() * 7).toFixed(1)])
 }
 for (let gx = cx - reach; gx < cx + reach; gx += 13) for (let gz = cz - reach; gz < cz + reach; gz += 13) {
  const x = gx + (rand() - .5) * 9, z = gz + (rand() - .5) * 9
  if (rand() < .45 || !jungleClear(x, z, 2)) continue
  if (giantTrees.some(([tx, tz, r]) => Math.hypot(x - tx, z - tz) < r + 4.5)) continue
  jungleTrees.push([+x.toFixed(1), +z.toFixed(1)])
 }
}
// Everything solid in the jungle (the knockable trees are added with the other props).
export const jungleObstacles = [
 ...templeParts.map(({x, z, w, d, top}) => ({x, z, w, d, top})),
 ...shrinePillars.map(([x, z]) => ({x, z, r: .42})),
 ...columns.map(([x, z, h]) => ({x, z, r: .62, top: h})),
 {x: cliff.x, z: cliff.z, w: cliff.w, d: cliff.d},
 ...giantTrees.map(([x, z, r]) => ({x, z, r})),
 {x: treeHouse.x, z: treeHouse.z, r: treeHouse.trunk},
 ...treeLedges.map(({x, z, w, d, top, bottom}) => ({x, z, w, d, top, ...(bottom !== undefined ? {bottom} : {})})),
 ...deckRails,
 ...ruinWalls,
 ...campTents.map(([x, z]) => ({x, z, w: 2.35, d: 1.8})),
 {x: jungleCamp.x, z: jungleCamp.z, r: 1.15, top: .62}
]
