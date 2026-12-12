// 잠수 카펫: a big warm carpet on the grass west of the fountain. E on it lies you down under a
// blanket; lying there earns napGold every napMinute, up to napDailyMinutes a day (Korean time)
// for an account. Getting up (E, or moving away) stops it.
import {landmarkPosition} from './map-layout.mjs'

export const napCarpet = {...landmarkPosition('napCarpet'), w: 6.5, d: 8.8, top: .05, label: '잠수 카펫'}
export const napGold = 5, napMinute = 60_000, napDailyMinutes = 60
// The places to lie on: four rows of four (16), heads to the north (-z), feet to the south.
export const napDailyGold = napGold * napDailyMinutes
export const napSpots = [-3, -1, 1, 3].flatMap(row => [-4.2, -1.4, 1.4, 4.2].map(along => ({
 x: napCarpet.x + along, z: napCarpet.z + row * 2.1, y: .1, yaw: 0, minY: -.12, level: 0,
})))
export const onNapCarpet = (x, z, grow = 0) => Math.abs(x - napCarpet.x) < napCarpet.w + grow && Math.abs(z - napCarpet.z) < napCarpet.d + grow
// The Korean calendar day (YYYY-MM-DD) of a time in ms, for the daily limit.
export const napDay = ms => new Date(ms + 9 * 3600_000).toISOString().slice(0, 10)
