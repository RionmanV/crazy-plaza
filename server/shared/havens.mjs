// 무적 구역: inside every shop and centre, on the 잠수 카펫 and in the 보드게임 카페 nobody can be
// hurt or knocked about (a hit lands on nothing). Shared so the client need not play hits there.
import {shops} from './shops.mjs'
import {inBotShop} from './botshop.mjs'
import {inDealerShop} from './dealer.mjs'
import {onNapCarpet} from './nap.mjs'
import {boardCafe} from './boardgames.mjs'
import {center} from './center.mjs'
import {hallAt} from './realty.mjs'

export function inShop(x, z) {
 return shops.some(s => s.r !== undefined ? Math.hypot(x - s.x, z - s.z) < s.r : Math.abs(x - s.x) < s.w && Math.abs(z - s.z) < s.d)
}
export const inCenter = (x, z) => Math.abs(x - center.x) < center.w && Math.abs(z - center.z) < center.d
export function havenAt(x, z) {
 return inShop(x, z) || inBotShop(x, z) || inDealerShop(x, z) || hallAt(x, z) >= 0 || inCenter(x, z) ||
  onNapCarpet(x, z, .3) || Math.hypot(x - boardCafe.x, z - boardCafe.z) < boardCafe.r
}
// Whether a hit on target (from attacker, if any) lands at all: never in a haven, and never
// through a house wall (a duck inside a house is out of reach from outside, and the other way).
export function shielded(target, attacker, houseAt) {
 if (havenAt(target.x, target.z)) return true
 if (attacker && houseAt && houseAt(target.x, target.z) !== houseAt(attacker.x, attacker.z)) return true
 return false
}
