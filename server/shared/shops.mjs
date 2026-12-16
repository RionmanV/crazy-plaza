import {applyShops,storedMapLayout} from './map-layout.mjs'

// Walk-in shops with a merchant behind the counter. Each kind of shop has one fixed look (shape,
// colours, sign) so the same shop can be built again in other places and is known at a glance:
//  mart  – 오리 상점: a white box with a teal band and roof, a teal-and-white awning, a gold coin sign
//  gacha – 캡슐 뽑기점: a pink octagon under a lilac dome topped by a giant yellow capsule
// Positions inside a shop are local: the door on the local -z side, the counter across the back.
// Every shop is built turned half round, so in the world its door and signs face +z, towards
// the camera (which looks from the south-east), and the counter stands on its north side.

// Things for sale, by id: what the buyer gets and the price in gold.
export const goods = {
 hammer: {kind: 'weapon', item: 'hammer', name: '망치', price: 500}
}
export const shopKinds = {
 mart: {name: '오리 상점', merchant: '상인 오리'},
 gacha: {name: '캡슐 뽑기점', merchant: '뽑기 오리'}
}
export const shopWall = .3, shopHeight = 3.2, shopDoorHalf = 1.2
export const baseShops = [
 // Behind the spawn, either side of the road south from the fountain; the mart's door opens
 // onto the little path along its south side.
 {kind: 'mart', x: -14, z: 26, w: 4.6, d: 3.6, goods: ['hammer'], counter: {x: 0, z: 1.75, w: 1.9, d: .35}, merchant: {x: 0, z: 2.65}},
 {kind: 'gacha', x: 13, z: 27, r: 4.4, goods: [], counter: {x: 0, z: 1.9, w: 1.6, d: .35}, merchant: {x: 0, z: 2.9},
  machines: [[3, .2], [-3, .2]]}
]
export const shops=applyShops(baseShops,storedMapLayout).concat([
 {...baseShops[0],x:454,z:393},{...baseShops[1],x:606,z:393}
])
// Half the length of one side of the gacha octagon (apothem r).
export const octagonSide = r => r * Math.tan(Math.PI / 8)
// Local wall boxes {x, z, w, d, yaw?} (w, d half sizes), the doorway left open.
export function shopWalls(shop) {
 const t = shopWall / 2, door = shopDoorHalf
 if (shop.kind === 'gacha') {
  const side = octagonSide(shop.r) + .06, out = shop.r - t, list = []
  for (let k = 0; k < 8; k++) {
   const a = k * Math.PI / 4, nx = Math.sin(a), nz = Math.cos(a), tx = Math.cos(a), tz = -Math.sin(a)
   if (k !== 4) {list.push({x: nx * out, z: nz * out, w: side, d: t, yaw: a});continue}
   const half = (side - door) / 2
   for (const s of [-1, 1]) {const along = s * (door + half);list.push({x: nx * out + tx * along, z: nz * out + tz * along, w: half, d: t, yaw: a})}
  }
  return list
 }
 const {w, d} = shop, half = (w - door) / 2
 return [
  {x: -(door + half), z: -d + t, w: half, d: t}, {x: door + half, z: -d + t, w: half, d: t},
  {x: 0, z: d - t, w, d: t},
  {x: -w + t, z: 0, w: t, d: d - shopWall}, {x: w - t, z: 0, w: t, d: d - shopWall}
 ]
}
// A local point of a shop in world coordinates (turned half round: local -z is world +z).
export const shopPoint = (shop, x, z) => [shop.x - x, shop.z - z]
// Everything solid in a shop, in world coordinates: walls, the counter, the merchant, machines.
// (A box turned half round covers the same ground, so yaws stay as they are.)
// Walls stop at their drawn height; the roof (the mart's flat lid, the gacha's dome in steps) is
// solid from there up, so you can stand on it and cannot drop through it from the air.
export function shopSolids(shop) {
 const at = o => {const [x, z] = shopPoint(shop, o.x, o.z);return {...o, x, z}}
 const roof = shop.kind === 'gacha'
  ? [[.97, .55], [.75, 1.6], [.45, 2.2]].map(([k, rise]) => ({x: shop.x, z: shop.z, r: (shop.r / Math.cos(Math.PI / 8) + .1) * k, bottom: shopHeight, top: shopHeight + rise}))
  : [{x: shop.x, z: shop.z, w: shop.w + .15, d: shop.d + .15, bottom: shopHeight, top: shopHeight + .3}]
 return [
  ...shopWalls(shop).map(w => at({...w, top: shopHeight})),
  // Above the doorway: the wall band from the top of the door up.
  at({x: 0, z: (shop.kind === 'gacha' ? -shop.r : -shop.d) + shopWall / 2, w: shopDoorHalf, d: shopWall / 2, bottom: 2.45, top: shopHeight}),
  ...roof,
  at({...shop.counter, top: .88}),
  at({x: shop.merchant.x, z: shop.merchant.z, r: .45}),
  ...(shop.machines ?? []).map(([x, z]) => at({x, z, r: .62}))
 ]
}
// Which shop (index) a point is inside, or -1.
export function shopAt(x, z, margin = 0) {
 return shops.findIndex(s => s.kind === 'gacha'
  ? Math.max(Math.abs(x - s.x), Math.abs(z - s.z), (Math.abs(x - s.x) + Math.abs(z - s.z)) / Math.SQRT2) < s.r + margin
  : Math.abs(x - s.x) < s.w + margin && Math.abs(z - s.z) < s.d + margin)
}
// The shop whose counter a duck stands at (inside, in front of the counter and near it), or -1.
export function counterNear(x, z, y = 0) {
 if (y > .6) return -1
 const index = shopAt(x, z)
 if (index < 0) return -1
 const s = shops[index], lx = s.x - x - s.counter.x, lz = s.z - z - s.counter.z
 return lz < 0 && lz > -2.4 && Math.abs(lx) < s.counter.w + .9 ? index : -1
}
export const gachaLocations=shops.flatMap((shop,shopIndex)=>shop.kind==='gacha'?shop.machines.map(([x,z],slot)=>{
 const [wx,wz]=shopPoint(shop,x,z-.62)
 return {x:wx,z:wz,slot,shopIndex}
}):[])
export const gachaStations=gachaLocations.slice(0,2).map(({x,z})=>[x,z])
export const inGachaShop=(x,z)=>shops[shopAt(x,z)]?.kind==='gacha'
export const nearGachaLocation=(player,at)=>Math.abs(player.y??0)<.6&&shopAt(player.x,player.z)===at.shopIndex&&Math.hypot(player.x-at.x,player.z-at.z)<1.65
export const canUseGacha=(player,index)=>gachaLocations.some(at=>at.slot===index&&nearGachaLocation(player,at))
