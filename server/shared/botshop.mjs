// 봇 SHOP: a small shop by the river, east of the 강변 bridge, where the free 비서봇 and AI 오리
// wait in a glass display case. Stand at the glass and press E by one to hire it (비서봇) or take
// it along (AI 오리); it hops out through the front to your side. Let go again, it walks back to
// the front of the case and is put back inside.
// The glass faces south (+z), toward the camera, so the robots show through it; a paved path comes
// round the east side from the road to the front. Half sizes (w, d) like the other boxes.
import {landmarkPosition} from './map-layout.mjs'

export const botShop = {...landmarkPosition('botShop'), w: 7, d: 1.9, wall: .18, height: 3, glassTop: 2.3, label: '봇 SHOP'}
// The glass front: z of its middle; the bots stand a little behind it, the players in front.
export const shopGlassZ = botShop.z + botShop.d
const standZ = shopGlassZ - 1.25
// Where each one waits inside (x along the case): three 비서봇, then two AI 오리.
export const assistantDesks = [[botShop.x - 5, standZ], [botShop.x - 3, standZ], [botShop.x - 1, standZ]]
export const duckHomes = [[botShop.x + 2.5, standZ], [botShop.x + 4.8, standZ]]
// They face the glass.
export const shopYaw = 0
// The spot in front of the glass for one waiting at x: where it lands when hired, and where it
// walks back to before it is put inside again.
export const shopFront = x => [x, shopGlassZ + 1.6]
// Inside the case (behind the glass).
export const inBotShop = (x, z) => Math.abs(x - botShop.x) < botShop.w && z < shopGlassZ && z > botShop.z - botShop.d
// Walls of the case (solid as high as they stand: nothing invisible above them; the glass too).
export const botShopWalls = (() => {
 const {x, z, w, d, wall, height} = botShop, top = height + .12
 return [
  {x, z: z - d, w, d: wall, top},            // back
  {x: x - w, z, w: wall, d, top},            // sides
  {x: x + w, z, w: wall, d, top},
  {x, z: shopGlassZ, w, d: .06, glass: true, top}, // the glass front
  {x,z,w:w+wall+.07,d:d+wall+.07,bottom:height+.1,top:height+.26}
 ]
})()
// One step of the way home for a bot whose spot is (x, z); true once it is there. Inside the case
// it walks to its spot; outside, to the front of the glass, where (or from farther than `far`)
// it is put back in.
export function shopHome(bot, x, z, walk, far = 60) {
 const [fx, fz] = shopFront(x), d = Math.hypot(x - bot.x, z - bot.z), fd = Math.hypot(fx - bot.x, fz - bot.z)
 if (d < .6) return true
 if (d > far || fd < 1.2) {Object.assign(bot, {x, z, y: 0, vy: 0, knockX: 0, knockZ: 0}); bot.warped++; return false}
 if (inBotShop(bot.x, bot.z)) walk(x, z, d); else walk(fx, fz, fd)
 return false
}
// Hired: out through the glass with a little hop, onto the spot in front.
export function popOut(bot) {
 if (!inBotShop(bot.x, bot.z)) return
 const [fx, fz] = shopFront(bot.x)
 Object.assign(bot, {x: fx, z: fz, y: 0, vy: 5.5, knockX: 0, knockZ: 0}); bot.warped++
}
