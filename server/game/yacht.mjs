// 야추 다이스 at a 보드게임 카페 table (shared/boardgames.mjs). One game per table:
//  waiting   – people sit down; the first of them still sitting is the 방장, who starts the game
//              (one player may also play alone). When the 방장 gets up the next earliest takes over.
//  playing   – in seat order each player rolls the five dice up to three times, keeping (hold)
//              any dice between rolls, then fills one empty box of their score card with what
//              the dice make there (0 if nothing). Twelve boxes, twelve rounds. Doing nothing on
//              your turn until the idle timer expires rolls and fills your best box for you.
//  over      – the highest total wins; the result stays a moment, then the table waits again.
// Getting up mid-game puts you out (your card stays on screen but you can't win).
import {yachtCats, yacht, idleTurnMs, yachtScore, yachtTotals} from '../shared/boardgames.mjs'

const cats = yachtCats.map(c => c.id)

// The box that scores the most with these dice (first of equals), among the empty ones.
export function bestBox(scores, dice) {
 let best = null, most = -1
 for (const c of cats) if (scores[c] == null) {const n = yachtScore(c, dice); if (n > most) {most = n; best = c}}
 return best
}

// A simple player's plan for the dice it has (the AI 오리 plays with this, no AI question):
// {score: box to fill now} or {keep: which dice to hold before rolling again}.
const expect = {ones: 2, twos: 5, threes: 8, fours: 11, fives: 14, sixes: 17, choice: 22, fourKind: 13, fullHouse: 12, smallStraight: 10, largeStraight: 15, yacht: 20}
function worth(cat, n) {
 const c = yachtCats.find(k => k.id === cat)
 return n - expect[cat] + (c.upper && n >= c.upper * 3 ? 3 : 0)
}
export function yachtPlan(scores, dice, rolls) {
 const open = c => scores[c] == null
 const pick = () => {let best = null, most = -Infinity; for (const c of cats) if (open(c)) {const w = worth(c, yachtScore(c, dice)); if (w > most) {most = w; best = c}}; return best}
 if (!rolls) return {roll: true}
 if (rolls >= yacht.rolls) return {score: pick()}
 // Good enough to stop now.
 for (const c of ['yacht', 'largeStraight', 'fullHouse']) if (open(c) && yachtScore(c, dice) > 0 && (c !== 'fullHouse' || yachtScore(c, dice) >= 16)) return {score: c}
 if (open('smallStraight') && !open('largeStraight') && yachtScore('smallStraight', dice)) return {score: 'smallStraight'}
 const count = [0, 0, 0, 0, 0, 0, 0]
 for (const d of dice) count[d]++
 const most = Math.max(...count)
 // A run of three or more different faces, with a straight box still empty: keep the run.
 if (most < 3 && (open('smallStraight') || open('largeStraight'))) {
  let bestRun = []
  for (let s = 1; s <= 6; s++) {const run = []; for (let f = s; f <= 6 && count[f]; f++) run.push(f); if (run.length > bestRun.length) bestRun = run}
  if (bestRun.length >= 3) {const seen = new Set(); return {keep: dice.map(d => bestRun.includes(d) && !seen.has(d) && seen.add(d) && true)}}
 }
 // Keep a set only if it improves a box that is still open. Ones are a poor
 // choice for the four of a kind or choice unless they also have an upper box.
 let face = 0
 let priority=-Infinity
 for(let f=6;f>=1;f--){
  if(!count[f])continue
  const upper=open(yachtCats[f-1].id)
  const set=open('yacht')||f>=3&&(open('fourKind')||open('fullHouse'))
  if(!upper&&!set&&!(open('choice')&&f>=5))continue
  const weight=count[f]*(set?2:1.4)+f*.3+(upper?1:0)
  if(weight>priority){face=f;priority=weight}
 }
 if(!face&&open('choice'))return {keep:dice.map(d=>d>=5)}
 return {keep: dice.map(d => d === face)}
}

export function createYacht({now, rand = Math.random}) {
 let phase = 'waiting', until = 0, turn = -1, players = [], seated = new Map(), sitSeq = 0
 let dice = [0, 0, 0, 0, 0], held = [false, false, false, false, false], rolls = 0, rollSeq = 0, turnAt = 0
 let last = null, lastSeq = 0, winner = null
 const active = () => players.filter(p => !p.out)
 const filled = p => cats.filter(c => p.scores[c] != null).length
 function newTurn(time) {dice = [0, 0, 0, 0, 0]; held = [false, false, false, false, false]; rolls = 0; turnAt = time}
 function finish(time) {
  const ranked = players.filter(p => !p.left).map(p => ({p, total: yachtTotals(p.scores).total})).sort((a, b) => b.total - a.total)
  winner = ranked.length ? {id: ranked[0].p.id, name: ranked[0].p.name, total: ranked[0].total, tie: ranked.length > 1 && ranked[1].total === ranked[0].total} : null
  phase = 'over'; until = time + yacht.resultShow; turn = -1
 }
 // The next one still playing who has an empty box; nobody: the game is over.
 function nextTurn(time) {
  const n = players.length
  for (let k = 1; k <= n; k++) {
   const i = (turn + k) % n, p = players[i]
   if (!p.out && filled(p) < cats.length) {turn = i; newTurn(time); return}
  }
  finish(time)
 }
 function deal(time) {
  const order = [...seated.entries()].sort((a, b) => a[0] - b[0])
  players = order.map(([slot, who]) => ({slot, id: who.id, name: who.name, misses: 0, scores: Object.fromEntries(cats.map(c => [c, null])), out: false}))
  phase = 'playing'; winner = null; last = null; turn = 0; newTurn(time)
 }
 function settle(time) {
  if (phase === 'playing') return
  if (phase === 'over' && time < until) return
  phase = 'waiting'
 }
 const current = id => phase === 'playing' && turn >= 0 && players[turn]?.id === id ? players[turn] : null
 const remaining = time => Math.max(0, turnAt + idleTurnMs(players[turn].misses) - time)
 function roll(id) {
  const p = current(id)
  if (!p || rolls >= yacht.rolls) return false
  const time = now()
  for (let i = 0; i < 5; i++) if (!held[i] || rolls === 0) dice[i] = 1 + Math.floor(rand() * 6)
  if (rolls === 0) held = [false, false, false, false, false]
  rolls++; rollSeq++; turnAt = time; p.misses = 0
  return true
 }
 function hold(id, i) {
  const p = current(id)
  if (!p || rolls === 0 || rolls >= yacht.rolls || !(i >= 0 && i < 5)) return false
  held[i] = !held[i]; turnAt = now(); p.misses = 0
  return true
 }
 function score(id, cat) {
  const p = current(id)
  if (!p || rolls === 0 || !cats.includes(cat) || p.scores[cat] != null) return false
  const time = now(), points = yachtScore(cat, dice)
  p.misses = 0
  p.scores[cat] = points
  last = {seq: ++lastSeq, id: p.id, name: p.name, cat, points, dice: [...dice], until: time + yacht.scoreShow}
  nextTurn(time)
  return true
 }
 return {
  sit(slot, who) {seated.set(slot, {...who, order: ++sitSeq}); settle(now())},
  leave(slot) {
   const who = seated.get(slot); seated.delete(slot)
   const time = now()
   if (phase === 'playing' && who) {
    const p = players.find(q => q.id === who.id && !q.out)
    if (p) {
     p.out = true; p.left = true
     if (!active().length) {phase = 'waiting'; players = []; turn = -1}
     else if (players[turn] === p) nextTurn(time)
    }
   }
   settle(time)
  },
  start(id) {
   const time = now()
   if (phase === 'playing' || seated.size < yacht.minPlayers || this.host()?.id !== id) return false
   deal(time)
   return true
  },
  host() {
   let first = null
   for (const who of seated.values()) if (!first || who.order < first.order) first = who
   return first
  },
  roll, hold, score,
  // One string from the client: 'roll', 'hold:<0-4>' or 'score:<box id>'.
  act(id, what) {
   if (typeof what !== 'string' || what.length > 24) return false
   if (what === 'roll') return roll(id)
   const [kind, arg] = what.split(':')
   if (kind === 'hold') return hold(id, Number(arg))
   if (kind === 'score') return score(id, arg)
   return false
  },
  tick() {
   const time = now()
   if (phase === 'over' && time >= until) {phase = 'waiting'; players = []; winner = null; last = null; settle(time)}
   // Away from the keyboard: the dice roll and the best box fills by itself.
   if (phase === 'playing' && turn >= 0 && !remaining(time)) {
    const p = players[turn], misses = p.misses
    if (!rolls) roll(p.id)
    score(p.id, bestBox(p.scores, dice))
    p.misses = misses + 1
   }
  },
  view(viewer) {
   const time = now()
   const list = phase === 'playing' || phase === 'over' ? players : [...seated.entries()].sort((a, b) => a[0] - b[0]).map(([slot, who]) => ({slot, id: who.id, name: who.name, scores: {}, out: false}))
   const playing = phase === 'playing'
   return {
    game: 'yacht', phase,
    host: this.host() ? {id: this.host().id, name: this.host().name, me: this.host().id === viewer} : null,
    canStart: phase !== 'playing' && seated.size >= yacht.minPlayers && this.host()?.id === viewer,
    seated: seated.size,
    round: playing ? Math.min(cats.length, Math.min(...active().map(filled)) + 1) : 0, rounds: cats.length,
    dice: playing ? [...dice] : [0, 0, 0, 0, 0], held: playing ? [...held] : [false, false, false, false, false],
    rolls: playing ? rolls : 0, rollsLeft: playing ? yacht.rolls - rolls : 0, rollSeq,
    turnLeft: playing ? remaining(time) : 0,
    players: list.map((p, i) => ({slot: p.slot, id: p.id, name: p.name, scores: {...p.scores}, ...yachtTotals(p.scores), out: !!p.out, left: !!p.left, turn: playing && i === turn, me: p.id === viewer})),
    last: last && time < last.until ? {seq: last.seq, name: last.name, cat: last.cat, points: last.points, me: last.id === viewer} : null,
    winner: phase === 'over' ? winner : null,
   }
  },
  sync(list) {
   for (const slot of [...seated.keys()]) if (!list.some(s => s.slot === slot && s.id === seated.get(slot).id)) this.leave(slot)
   for (const s of list) if (seated.get(s.slot)?.id !== s.id) this.sit(s.slot, {id: s.id, name: s.name})
  },
  get phase() {return phase},
 }
}
