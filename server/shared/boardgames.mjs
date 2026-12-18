// 야외 보드게임 카페: a big wooden deck on the open meadow near 도시 입구,
// with rows of round tables under parasols. Each table can hold a game (game: its id) — sit on
// one of its chairs and you join it; tables without a game yet are just for sitting.
// To add a game later: give a table `game: '<id>'`, write its rules on the server
// (server/game/<id>.mjs) and its window on the client.
import {landmarkPosition} from './map-layout.mjs'

export const boardCafe = {...landmarkPosition('boardCafe'), r: 16, label: '보드게임 카페'}
export const tableRadius = .95, tableTop = .78, chairRing = 1.6
const table = (dx, dz, chairs, game = null, name = '빈 테이블') => ({x: boardCafe.x + dx, z: boardCafe.z + dz, chairs, game, name})
export const cafeTables = [
 table(0, 4.5, 6, 'halligalli', '할리갈리'),
 table(-7, 4.5, 4), table(7, 4.5, 4, 'yacht', '야추 다이스'),
 table(-7, -4, 4), table(0, -4, 4), table(7, -4, 4),
]
// Chair i of a table: round the table, facing its middle.
export function chairSpots(t) {
 return Array.from({length: t.chairs}, (_, i) => {
  const a = i / t.chairs * Math.PI * 2 + Math.PI / t.chairs
  const x = +(t.x + Math.sin(a) * chairRing).toFixed(3), z = +(t.z + Math.cos(a) * chairRing).toFixed(3)
  return {x, z, yaw: Math.atan2(t.x - x, t.z - z), slot: i}
 })
}
export const gameNames = {halligalli: '할리갈리', yacht: '야추 다이스'}

// 할리갈리: 56 cards, four fruits; per fruit five cards of 1, three of 2, three of 3, two of 4 and
// one of 5. Ring the bell when exactly five of one fruit show on the table.
export const fruits = [
 {id: 'banana', name: '바나나', icon: '🍌', color: '#f2c94c'},
 {id: 'strawberry', name: '딸기', icon: '🍓', color: '#e0474c'},
 {id: 'lime', name: '라임', icon: '🍋', color: '#6dbb4a'},
 {id: 'plum', name: '자두', icon: '🫐', color: '#7b4aa8'},
]
export const fruitCounts = [1, 1, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 5]
// Per seat, reset by an accepted manual action or a new deal.
export const idleTurnMs = misses => misses === 0 ? 15000 : misses === 1 ? 10000 : 3000
export const halli = {
 minPlayers: 2, maxPlayers: 6,
 bellShow: 1600,      // ms the bell result stays on screen
 ringCooldown: 900,   // ms before the same player may ring again
 flipShow: [300, 700], // ms a flipped card takes to land face up (random, the same moment for everyone)
 flipGap: 1000,       // ms after any flip (or a won bell) before the next card can be flipped
 lateWindow: 1000,    // ms after a won bell in which a ring is just late (no penalty)
 resultShow: 8000,    // ms the result stays before the table waits for the next game
}

// 야추 다이스: five dice, up to three rolls a turn (keep any dice between rolls), then fill one
// empty box of your score card. Twelve boxes = twelve rounds; the highest total wins.
export const yachtCats = [
 {id: 'ones', name: '1', upper: 1}, {id: 'twos', name: '2', upper: 2}, {id: 'threes', name: '3', upper: 3},
 {id: 'fours', name: '4', upper: 4}, {id: 'fives', name: '5', upper: 5}, {id: 'sixes', name: '6', upper: 6},
 {id: 'choice', name: '초이스', help: '주사위 합'},
 {id: 'fourKind', name: '포카드', help: '같은 눈 4개 이상: 주사위 합'},
 {id: 'fullHouse', name: '풀하우스', help: '같은 눈 3개 + 2개: 주사위 합'},
 {id: 'smallStraight', name: '스몰 스트레이트', help: '4개 연속: 15점'},
 {id: 'largeStraight', name: '라지 스트레이트', help: '5개 연속: 30점'},
 {id: 'yacht', name: '야추', help: '5개 모두 같은 눈: 50점'},
]
export const yacht = {
 minPlayers: 1, maxPlayers: 4,
 rolls: 3,            // rolls a turn
 bonusAt: 63, bonus: 35, // the 1~6 boxes adding up to 63 or more give 35 more
 turnMs: idleTurnMs(0),       // nobody acts on their turn this long: the dice roll and the best box fills by itself
 rollShow: 600,       // ms the dice tumble on screen after a roll
 scoreShow: 2200,     // ms the last filled box stays announced
 resultShow: 10000,   // ms the result stays before the table waits for the next game
}
// Points the five dice make in box `cat`.
export function yachtScore(cat, dice) {
 const count = [0, 0, 0, 0, 0, 0, 0]
 for (const d of dice) count[d]++
 const sum = dice.reduce((a, b) => a + b, 0)
 const c = yachtCats.find(k => k.id === cat)
 if (!c || dice.some(d => !(d >= 1 && d <= 6))) return 0
 if (c.upper) return c.upper * count[c.upper]
 const run = n => [1, 2, 3, 4, 5, 6].some(s => s + n - 1 <= 6 && Array.from({length: n}, (_, i) => count[s + i] > 0).every(Boolean))
 const most = Math.max(...count)
 switch (cat) {
  case 'choice': return sum
  case 'fourKind': return most >= 4 ? sum : 0
  case 'fullHouse': return most === 5 || (most === 3 && count.includes(2)) ? sum : 0
  case 'smallStraight': return run(4) ? 15 : 0
  case 'largeStraight': return run(5) ? 30 : 0
  case 'yacht': return most === 5 ? 50 : 0
 }
 return 0
}
// A score card's totals: {upper, bonus, total} (empty boxes count 0).
export function yachtTotals(scores) {
 const upper = yachtCats.filter(c => c.upper).reduce((a, c) => a + (scores[c.id] ?? 0), 0)
 const bonus = upper >= yacht.bonusAt ? yacht.bonus : 0
 return {upper, bonus, total: yachtCats.reduce((a, c) => a + (scores[c.id] ?? 0), 0) + bonus}
}
