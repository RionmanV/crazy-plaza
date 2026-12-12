// 마시멜로: take one from the tub beside a campfire (E), hold the right button near a lit fire to
// roast it (it slowly turns golden, then brown, and in the end burns black), left-click to eat.
// While you hold one your weapon and tool are put away; eating it gives them back.
// roast runs 0 (raw, white) → 1 (burnt black).
import {campfires} from './plaza-interactions.mjs'
import {marshmallowBoxes} from './world.mjs'
export const roastTime = 11           // seconds until the darkest color
export const roastReach = 4.6         // a long roasting stick: you can toast from the benches
export const tubReach = 1.5
// The tub you are standing at (or -1).
export function tubNear(x, z) {
 return marshmallowBoxes.findIndex(b => Math.hypot(b.x - x, b.z - z) < tubReach)
}
// A lit campfire close enough to toast over (or -1). fires: which campfires burn.
export function fireNear(x, z, fires, y=0) {
 if(y>=1.3)return -1
 return campfires.findIndex((c, id) => fires[id] && Math.hypot(c.x - x, c.z - z) < roastReach)
}
export const roastStage = roast => roast < 4/roastTime ? 'raw' : roast < 7/roastTime ? 'golden' : roast < 9/roastTime ? 'toasted' : 'burnt'
export const roastName = roast => ({raw: '말랑한 마시멜로', golden: '노릇한 마시멜로', toasted: '갈색 마시멜로', burnt: '까맣게 탄 마시멜로'})[roastStage(roast)]
// Health it gives back: golden is the best; burnt only tastes of ash.
export const snackHeal = roast => ({raw: 6, golden: 25, toasted: 14, burnt: 1})[roastStage(roast)]
export const snackPop = roast => ({raw: '😊', golden: '😋', toasted: '🙂', burnt: '🤢'})[roastStage(roast)]
// White → golden → brown → black, as 0xRRGGBB.
const shades = [[0, 0xfffaf0], [.35, 0xf3c76c], [.7, 0xa8652e], [1, 0x2b211c]]
export function roastColor(roast) {
 const r = Math.max(0, Math.min(1, roast))
 let i = 0
 while (i < shades.length - 2 && r > shades[i + 1][0]) i++
 const [a, ca] = shades[i], [b, cb] = shades[i + 1], t = (r - a) / (b - a)
 const mix = s => Math.round(((ca >> s) & 255) * (1 - t) + ((cb >> s) & 255) * t)
 return (mix(16) << 16) | (mix(8) << 8) | mix(0)
}
