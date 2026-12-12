// The plaza's own clock: one day passes in dayLength real milliseconds, the same for everyone.
// The server sends the time of day (0..1, 0 = midnight, .5 = noon) and clients carry it on.
export const dayLength = 24 * 60 * 1000
// Hours of the day (0..24) for an admin's /time words.
export const timeWords = {
 아침: 7, 낮: 12, 점심: 12, 저녁: 18.5, 밤: 22, 새벽: 4, 자정: 0,
 morning: 7, day: 12, noon: 12, evening: 18.5, dusk: 18.5, night: 22, midnight: 0, dawn: 4
}
// Time of day at a moment (ms since the epoch), shifted by an admin's offset.
export const timeOfDay = (ms, offset = 0) => (((ms + offset) % dayLength) + dayLength) % dayLength / dayLength
const smooth = (a, b, v) => {const t = Math.max(0, Math.min(1, (v - a) / (b - a)));return t * t * (3 - 2 * t)}
// How dark it is: 0 in full daylight, 1 at night. Dawn is 5–7 h, dusk 17.5–19.5 h.
export function nightness(day) {
 const hour = (((day % 1) + 1) % 1) * 24
 return hour < 12 ? 1 - smooth(5, 7, hour) : smooth(17.5, 19.5, hour)
}
// Street lamps come on a little before full dark and go off after sunrise.
export const lampsOn = day => nightness(day) > .35
