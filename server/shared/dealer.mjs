// 자동차 가게: a big glass showroom where the 도시 입구 used to be, east of the fountain on the
// road to the city. Its glass front (and the wide doorway in the middle of it) faces south (+z),
// towards the road and the camera. Two cars stand on show inside: you can get in and sit, but
// they never drive (display). 딜러봇, a robot in a suit behind the desk at the back, sells the
// cars the admin program lists (관리자 프로그램 → 게임 설정 → 자동차 가게), each at its price;
// a car bought is the account's own (내 차), called out like any other.
// Half sizes (w, d) like the other boxes.
import {landmarkPosition} from './map-layout.mjs'

export const dealerShop = {...landmarkPosition('dealerShop'), w: 12, d: 8, height: 5, wall: .25, doorHalf: 2.4, label: '자동차 가게'}
const {x, z, w, d, height, wall, doorHalf} = dealerShop
export const dealerFront = z + d
// The desk and the dealer behind it (facing the door).
export const dealerDesk = {x: x + 7, z: z - 4.4, w: 2.2, d: .45, top: 1.05}
export const dealerBot = {x: dealerDesk.x, z: dealerDesk.z - 1.25, yaw: 0, name: '딜러봇', color: 0x3a4152}
export const dealerReach = 3.2
// The cars on show (by kind), standing on low round stages.
export const displayCars = [
 {kind: 'retona', x: x - 6, z: z + 1, yaw: Math.PI * .8},
 {kind: 'car', x: x + 1, z: z + 2.2, yaw: -Math.PI * .75},
]
// Which cars can ever be sold here (owned-car item ids, shared/cars.mjs ownedCars) and their names.
export const dealerItems = {myRetona: '레토나', myCar: '자동차 (2인승)', myCybertruck: '사이버트럭', myBike: '오토바이', myBicycle: '자전거', myScooter: '킥보드', myCamper: '캠핑카 (침대 2개)'}
// What it sells until the admin program says otherwise.
export const defaultDealer = [{item: 'myRetona', price: 5000}, {item: 'myCar', price: 3000}, {item: 'myCamper', price: 20000}]
export const inDealerShop = (px, pz, grow = 0) => Math.abs(px - x) < w + grow && Math.abs(pz - z) < d + grow
// Walls (solid as high as they stand), the glass front either side of the doorway, the band above
// it, the desk and the roof.
export const dealerSolids = (() => {
 const top = height, t = wall, side = (w - doorHalf) / 2
 return [
  {x, z: z - d, w, d: t, top},
  {x: x - w, z, w: t, d, top},
  {x: x + w, z, w: t, d, top},
  ...[-1, 1].map(s => ({x: x + s * (doorHalf + side), z: dealerFront, w: side, d: .08, top})),
  {x, z: dealerFront, w: doorHalf, d: .2, bottom: 3.2, top},
  {x: dealerDesk.x, z: dealerDesk.z, w: dealerDesk.w, d: dealerDesk.d, top: dealerDesk.top},
  {x: dealerBot.x, z: dealerBot.z, r: .4, top: 1.6},
  {x, z, w: w + .2, d: d + .2, bottom: top, top: top + .35},
 ]
})()
// Standing where 딜러봇 hears you: in the showroom, in front of the desk.
export const nearDealer = (p) => Math.abs((p.y ?? 0)) < .8 && inDealerShop(p.x, p.z) && p.z > dealerDesk.z &&
 Math.hypot(p.x - dealerBot.x, p.z - dealerBot.z) < dealerReach
// A list from the admin program, cleaned: known items, whole prices 0–1,000,000,000, no repeats.
export function normalizeDealer(list) {
 if (!Array.isArray(list) || list.length > Object.keys(dealerItems).length) return null
 const seen = new Set(), out = []
 for (const entry of list) {
  const item = entry?.item, price = entry?.price
  if (!Object.hasOwn(dealerItems, item) || seen.has(item) || !Number.isSafeInteger(price) || price < 0 || price > 1e9) return null
  seen.add(item); out.push({item, price})
 }
 return out
}
