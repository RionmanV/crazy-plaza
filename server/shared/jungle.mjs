// The jungle west of the plaza: dirt trails under giant trees, a stepped temple you can climb,
// a waterfall with its pool and stream, a tree house, old ruins and an explorers' camp.
import {random} from './random.mjs'
import {sampleCurve, distanceToLine} from './curve.mjs'
export const jungleEdge = -150
const edge = 400
const trail = points => ({width: 3.6, color: '#a88a5f', kind: 'trail', points})
export const trailSpecs = [
 // From the plaza's west road to the temple.
 trail([[-117, 4], [-140, 10], [-165, 22], [-195, 34], [-225, 46], [-246, 56]]),
 // Temple to the waterfall (south-west), joined by the forest road from the plaza.
 trail([[-258, 44], [-268, 26], [-284, 2], [-292, -40], [-297, -82], [-301, -122], [-306, -160], [-316, -186]]),
 trail([[-113, -105], [-136, -117], [-162, -128], [-192, -146], [-226, -165], [-262, -180], [-292, -186], [-316, -186]]),
 // Temple to the explorers' camp, joined by the ridge road.
 trail([[-258, 76], [-266, 100], [-282, 140], [-293, 185], [-298, 228], [-300, 268]]),
 trail([[-102, 116], [-126, 130], [-152, 146], [-182, 160], [-214, 174], [-246, 188], [-276, 196], [-294, 202]]),
 // Spur to the tree house.
 trail([[-195, 34], [-199, 6], [-202, -24], [-204, -46]]),
 // From the water garden in the north to the ruins.
 trail([[-96, -322], [-126, -330], [-160, -338], [-188, -343]])
]
export const trails = trailSpecs.map(spec => ({...spec, points: sampleCurve(spec.points)}))
// The stepped temple: tiers shrinking towards the top, a stair up the east face, a shrine on top.
export const temple = {x: -282, z: 60, tiers: 5, half: 13, shrink: 2.2, rise: .9}
const stair = {steps: 15, rise: .3, from: -267.5, half: 2.2}
stair.run = (stair.from - (temple.x + temple.half - temple.shrink * (temple.tiers - 1))) / stair.steps
export const templeStair = stair
export const templeTop = temple.tiers * temple.rise
export const templePlaza = {x: -255, z: 60, w: 11, d: 17}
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
export const shrinePillars = [[-2.6, -2.6], [2.6, -2.6], [-2.6, 2.6], [2.6, 2.6]].map(([x, z]) => [temple.x + x, temple.z + z])
// Broken columns lining the temple plaza.
export const columns = [[-262, 46, 3.2], [-250, 46, 1.6], [-262, 74, 2.4], [-250, 74, 3.4], [-244, 52, 1.1], [-244, 68, 2.8]]
// Waterfall: a cliff along the west edge, a plunge pool, and the stream it feeds.
export const cliff = {x: -383, z: -205, w: 17, d: 55, h: 16}
export const pool = {x: -350, z: -205, r: 13}
export const stream = {width: 7, color: '#5aa9a6', points: sampleCurve([[-350, -216], [-336, -238], [-312, -262], [-282, -290], [-252, -320], [-228, -356], [-212, -400]], 1.25)}
// The tree house: a giant tree with planks spiralling up to a deck.
export const treeHouse = {x: -205, z: -62, trunk: 2.3, deck: 6.4}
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
// Ruins in the north: broken walls of different heights (some you can climb), fallen columns.
export const ruins = {x: -205, z: -352, r: 15}
export const ruinWalls = [
 {x: -214, z: -360, w: 4, d: .6, top: 2.2}, {x: -199, z: -361, w: 3, d: .6, top: 1.1}, {x: -218.6, z: -351, w: .6, d: 4.5, top: 1.6},
 {x: -192, z: -350, w: .6, d: 3.5, top: 2.6}, {x: -209, z: -343, w: 2.4, d: .6, top: .8}, {x: -203, z: -355, w: 1.4, d: 1.4, top: 3.4}
]
// The explorers' camp at the end of the northern trail (+z).
export const jungleCamp = {x: -300, z: 286, r: 12}
export const campTents = [[-308, 292, 0xc27b55], [-292, 293, 0x5f8f74], [-300, 300, 0xd9b26b]]
export const jungleRegions = [
 {x: -282, z: 40, label: '해돋이 신전'},
 {x: pool.x, z: pool.z - 18, label: '무지개 폭포'},
 {x: treeHouse.x, z: treeHouse.z - 12, label: '나무 위 오두막'},
 {x: ruins.x, z: ruins.z - 18, label: '잊힌 유적'},
 {x: jungleCamp.x, z: jungleCamp.z - 16, label: '탐험가 캠프'},
 {x: -270, z: -260, label: '초록 정글'}
]
// Ground free for trees and plants: off trails, water and the places above.
export function jungleClear(x, z, clearance = 1) {
 if (x > jungleEdge - 4 || Math.abs(z) > edge - 3 || x < -edge + 3) return false
 for (const t of trails) if (distanceToLine(x, z, t.points) < t.width / 2 + clearance) return false
 if (distanceToLine(x, z, stream.points) < stream.width / 2 + clearance) return false
 if (Math.abs(x - temple.x) < temple.half + 5 + clearance && Math.abs(z - temple.z) < temple.half + 5 + clearance) return false
 if (Math.abs(x - templePlaza.x) < templePlaza.w + clearance && Math.abs(z - templePlaza.z) < templePlaza.d + clearance) return false
 if (Math.hypot(x - pool.x, z - pool.z) < pool.r + 3 + clearance) return false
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
 for (let gx = -edge + 10; gx < jungleEdge - 6; gx += 22) for (let gz = -edge + 10; gz < edge - 6; gz += 22) {
  const x = gx + (rand() - .5) * 14, z = gz + (rand() - .5) * 14
  if (!jungleClear(x, z, 4.5)) continue
  giantTrees.push([+x.toFixed(1), +z.toFixed(1), +(1.3 + rand() * .7).toFixed(2), +(13 + rand() * 7).toFixed(1)])
 }
 for (let gx = -edge + 6; gx < jungleEdge - 4; gx += 13) for (let gz = -edge + 6; gz < edge - 4; gz += 13) {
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
 pool,
 ...giantTrees.map(([x, z, r]) => ({x, z, r})),
 {x: treeHouse.x, z: treeHouse.z, r: treeHouse.trunk},
 ...treeLedges.map(({x, z, w, d, top, bottom}) => ({x, z, w, d, top, ...(bottom !== undefined ? {bottom} : {})})),
 ...deckRails,
 ...ruinWalls,
 ...campTents.map(([x, z]) => ({x, z, w: 2.35, d: 1.8})),
 {x: jungleCamp.x, z: jungleCamp.z, r: 1.15}
]
