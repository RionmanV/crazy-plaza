// 몬스터 빌딩: a bright three-storey building for ducks new to hunting, in the far north corner of
// the map (the top corner of the map screen), well away from everything else. Its door faces the
// middle of the map. It is built like a city building (buildings.mjs: walls, stairs in the
// back-left corner, a roof), type 'dungeon': pillars on every floor instead of furniture.
//  1층: the lobby. 관리인 모루 stands behind a counter and hands out hunting jobs;
//       a duck that falls anywhere in the building gets up here again (no penalty).
//  2층: 이끼 슬라임 · 3층: 돌 골렘. Monsters go after any duck on their floor, drop a little gold
//       when beaten and come back after a while. They never leave their floor.
import {toWorld, storey, stairwell, wall} from './buildings.mjs'
import {dungeonPillars, keeperDesk} from './dungeon-layout.mjs'
import {random} from './random.mjs'
import {landmarkPosition} from './map-layout.mjs'
export {dungeonPillars, keeperDesk}

export const dungeon = {...landmarkPosition('dungeon'), w: 20, d: 16, yaw: Math.PI / 4, floors: 3, type: 'dungeon', style: 0,
 name: '몬스터 빌딩', seed: 20261207, landmark: true, plaza: true}
// The paved yard in front of the keep, ringed by stone braziers (solid: you walk round them).
export const dungeonYard = {r: 30, ...(() => {const [x, z] = toWorld(dungeon, 0, dungeon.d + 4); return {x, z}})()}
export const dungeonBraziers = [-1.05, -.7, -.35, 0, .35, .7, 1.05].map(a => {
 const [x, z] = toWorld(dungeon, Math.sin(a) * 26, dungeon.d + 4 + Math.cos(a) * 26)
 return {x: +x.toFixed(3), z: +z.toFixed(3), r: .55, top: 1.3}
})
// Mossy boulders (rock) and broken pillars round the yard's edge, outside the braziers (solid).
export const dungeonRocks = (() => {
 const rand = random(dungeon.seed), list = []
 for (let i = 0; i < 14; i++) {
  const a = -1.5 + rand() * 3, out = dungeonYard.r - 1 + rand() * 4, rock = rand() < .5
  const [x, z] = toWorld(dungeon, Math.sin(a) * out, dungeon.d + 4 + Math.cos(a) * out)
  const size = rock ? .6 + rand() * .7 : .45, top = rock ? size * 1.1 : .8 + rand() * 1.6
  list.push({x: +x.toFixed(3), z: +z.toFixed(3), r: size, top, rock, turn: rand() * 3})
 }
 return list
})()

const iw = dungeon.w - wall, id = dungeon.d - wall, stairs = stairwell(iw, id)
const local = (x, z, y = 0) => {const [wx, wz] = toWorld(dungeon, x, z); return {x: +wx.toFixed(3), z: +wz.toFixed(3), y}}
// Facing the door (local +z) in the world.
const facingDoor = dungeon.yaw
export const keeper = {...local(-10, -6), yaw: facingDoor, name: '관리인 모루', look: 'bear-2',
 lines: [
  '몬스터 빌딩에 온 걸 환영해! 사냥이 처음이라면 여기서 연습하면 돼.',
  '2층은 초급, 말랑한 이끼 슬라임이 있어. 3층은 중급, 돌 골렘이 살아.',
  '쓰러져도 걱정 마. 여기 1층 로비에서 다시 일어나니까. 잃는 것도 없어.',
  '몬스터를 잡으면 골드를 조금씩 떨어뜨려. 내 의뢰도 받아 가고!'
 ]}
// Where a duck gets up again after falling in the building: in the lobby, beside the door.
export const dungeonLobby = local(-4, 11)

// Monsters: name, health, damage per hit, how far they notice ducks, how far they stroll from
// their spot, walking pace, seconds before they come back, gold dropped, and their swing
// (reach in metres, windup and time between swings in ms).
export const monsterKinds = {
 slime: {name: '이끼 슬라임', hp: 70, damage: 9, sight: 8, wander: 4, pace: .55, respawn: 20, gold: 3,
  weapon: 'fist', reach: 1.6, windup: 420, every: 1300},
 golem: {name: '돌 골렘', hp: 170, damage: 18, sight: 9, wander: 3.5, pace: .45, respawn: 40, gold: 9,
  weapon: 'fist', reach: 2, windup: 650, every: 1800}
}
const spots = [
 ...[[-8, -4], [0, -12], [10, -4], [-2, 6], [10, 12], [16, -11]].map(([x, z]) => ({kind: 'slime', floor: 1, x, z})),
 ...[[-8, -5], [9, -12], [10, 4], [0, 12], [17, 13]].map(([x, z]) => ({kind: 'golem', floor: 2, x, z}))
]
export const dungeonMonsters = spots.map(s => ({kind: s.kind, floor: s.floor, ...local(s.x, s.z, s.floor * storey), yaw: facingDoor}))

// In the building's own frame.
export function dungeonLocal(x, z) {
 const c = Math.cos(dungeon.yaw), s = Math.sin(dungeon.yaw), dx = x - dungeon.x, dz = z - dungeon.z
 return [dx * c - dz * s, dx * s + dz * c]
}
// Inside the keep's walls.
export function inDungeon(x, z) {
 const [lx, lz] = dungeonLocal(x, z)
 return Math.abs(lx) < dungeon.w && Math.abs(lz) < dungeon.d
}
// The monsters' part of a floor: right of the stairwell, inside the walls. They stay in it, so they
// never walk off down the stairs (and a duck on the stairs is out of their reach).
export function inMonsterRoom(x, z) {
 const [lx, lz] = dungeonLocal(x, z)
 return lx > stairs.edge + .8 && lx < iw - .5 && Math.abs(lz) < id - .5
}
// 관리인's hunting jobs, one after another (then from the start again).
export const hunts = [
 {monster: 'slime', count: 5, reward: 15, title: '이끼 슬라임 퇴치'},
 {monster: 'golem', count: 3, reward: 30, title: '돌 골렘 퇴치'},
 {monster: 'slime', count: 10, reward: 30, title: '슬라임 대청소'},
 {monster: 'golem', count: 6, reward: 60, title: '골렘 사냥꾼'}
]
