// 크레이지 센터: a two-storey glass building west of the Christmas tree, its door on the south side
// (towards the camera, so you see it from the front).
// It is built like a city building (see buildings.mjs: walls, sliding glass door, stairs to a
// lounge upstairs and the roof). On the ground floor a long counter closes off the back of the
// lobby (glass above it, higher than anyone jumps; each bot's name plate is on the counter's front),
// and three bots stand behind it: 출석봇 (daily attendance), 촌장봇 (village head) and 꿀팁봇 (tips).
// The bots are drawn on each screen only (they are not players), so nothing can hurt or push them.

import {landmarkPosition} from './map-layout.mjs'

export const center = {...landmarkPosition('center'), w: 8, d: 6.5, yaw: 0, floors: 2, type: 'center', style: 0,
 name: '크레이지 센터', seed: 20261204, plaza: true}
// The counter in the building's own frame (half sizes): from the stairwell's wall to the right wall.
export const centerDesk = {x: 2.15, z: -3.2, w: 5.55, d: .45, top: 1.1, screenTop: 2.3}
// Behind the counter, facing the door. reach: how far from a bot you can talk to it (across the counter).
const spots = [
 {id: 'attendance', name: '출석봇', x: 0, color: 0xffc94a},
 {id: 'chief', name: '촌장봇', x: 2.6, color: 0x7fd08a},
 {id: 'tips', name: '꿀팁봇', x: 5.2, color: 0xf59fc0}
]
export const clerkReach = 2.9
export const clerks = spots.map(s => {
 // The building's frame to the world (as toWorld in buildings.mjs, which imports this file).
 const c = Math.cos(center.yaw), n = Math.sin(center.yaw), x = center.x + s.x * c - 4.3 * n, z = center.z - s.x * n - 4.3 * c
 return {...s, x: +x.toFixed(3), z: +z.toFixed(3), yaw: center.yaw, localX: s.x}
})
