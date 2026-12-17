// 도장의 링 안은 같은 링에 들어온 상대와만 싸울 수 있다. 나머지 상점 공간은 안전 구역이다.
import {shops} from './shops.mjs'
import {inBotShop} from './botshop.mjs'
import {inDealerShop} from './dealer.mjs'
import {boardCafe} from './boardgames.mjs'
import {center} from './center.mjs'
import {hallAt,ringAt} from './realty.mjs'

export function inShop(x, z) {
 return shops.some(s => s.r !== undefined ? Math.hypot(x - s.x, z - s.z) < s.r : Math.abs(x - s.x) < s.w && Math.abs(z - s.z) < s.d)
}
export const inCenter = (x, z) => Math.abs(x - center.x) < center.w && Math.abs(z - center.z) < center.d
export function havenAt(x, z, y=0) {
 return inShop(x, z) || inBotShop(x, z) || inDealerShop(x, z) || (hallAt(x, z) >= 0 && !ringAt(x,z,y)) || inCenter(x, z) ||
  Math.hypot(x - boardCafe.x, z - boardCafe.z) < boardCafe.r
}
// Whether a hit on target (from attacker, if any) lands at all: never in a haven, and never
// through a house wall (a duck inside a house is out of reach from outside, and the other way).
export function shielded(target, attacker, houseAt) {
 const ring=ringAt(target.x,target.z,target.y)
 if(attacker&&ring!==ringAt(attacker.x,attacker.z,attacker.y))return true
 if(havenAt(target.x,target.z,target.y))return true
 if (attacker && houseAt && houseAt(target.x, target.z) !== houseAt(attacker.x, attacker.z)) return true
 return false
}
