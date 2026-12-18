// 할리갈리 at a 보드게임 카페 table (shared/boardgames.mjs). One game per table:
//  waiting   – people sit down. The first of them to sit (still sitting) is the 방장; with two
//              or more at the table the 방장 starts the game (nothing starts by itself). When
//              the 방장 gets up, the next one who sat down earliest takes over.
//  playing   – in turn each player flips the top of their face-down pile onto their face-up pile.
//              When exactly five of one fruit show on top of the face-up piles, the first to ring
//              the bell takes every face-up pile under their face-down pile and starts the next
//              turn. Ringing when it is not five: give one card to every other player.
//              With no cards left at all you are out; the last one with cards wins. There is
//              an idle turn flips automatically. Only a player can claim the bell.
//              A flip takes a moment (halli.flipShow, random): the card shows to everyone at the
//              same time, so the one flipping can't ring the instant they press flip — a bell
//              before the card shows counts on the table as it was (usually wrong).
//  over      – the result stays for a moment, then the table waits for the 방장 again (the
//              방장 may also start the next game straight away).
import {fruits,fruitCounts,halli,idleTurnMs} from '../shared/boardgames.mjs'

export function newDeck(rand = Math.random) {
 const deck = fruits.flatMap(f => fruitCounts.map(count => ({fruit: f.id, count})))
 for (let i = deck.length - 1; i > 0; i--) {const j = Math.floor(rand() * (i + 1));[deck[i], deck[j]] = [deck[j], deck[i]]}
 return deck
}
// The fruit totals on top of the face-up piles; the fruit at exactly five, or null.
export function fiveOf(players) {
 const sum = {}
 for (const p of players) {const top = p.open.at(-1); if (top && !p.out) sum[top.fruit] = (sum[top.fruit] ?? 0) + top.count}
 return Object.keys(sum).find(f => sum[f] === 5) ?? null
}

export function createHalliGalli({now, rand = Math.random}) {
 // seats: slot -> {id, name}; the game's own players keep their cards.
 let turnAt = 0
 let phase = 'waiting', until = 0, turn = -1, players = [], bell = null, bellSeq = 0, winner = null, seated = new Map(), sitSeq = 0, flipReady = 0, wonAt = -Infinity, late = null, turning = null
 const active = () => players.filter(p => !p.out)
 const cards = p => p.closed.length + p.open.length
 function retire(p) {
  // Out of cards: anything still face up stays in the middle for the next bell.
  if (!p.out && p.closed.length === 0 && p.open.length === 0) p.out = true
 }
 function nextTurn(from, time) {
  turnAt = time; turning = null
  const n = players.length
  for (let k = 1; k <= n; k++) {
   const p = players[(from + k) % n]
   if (!p.out && p.closed.length) {turn = (from + k) % n; return}
  }
  turn = -1
 }
 function finish(time) {
  const left = active()
  const best = [...players].sort((a, b) => cards(b) - cards(a))[0]
  winner = left.length === 1 ? left[0] : best
  winner = winner ? {id: winner.id, name: winner.name, cards: cards(winner)} : null
  phase = 'over'; until = time + halli.resultShow; turn = -1
 }
 function checkEnd(time) {
  players.forEach(retire)
  const left = active()
  if (left.length <= 1) return finish(time)
  // Nobody can flip: whoever holds the most wins.
  if (!left.some(p => p.closed.length)) return finish(time)
  if (turn < 0 || players[turn].out || !players[turn].closed.length) nextTurn(turn < 0 ? players.length - 1 : turn, time)
 }
 function deal(time) {
  const order = [...seated.entries()].sort((a, b) => a[0] - b[0])
  players = order.map(([slot, who]) => ({slot, id: who.id, name: who.name, closed: [], open: [], out: false, ringAt: 0, misses: 0}))
  newDeck(rand).forEach((card, i) => players[i % players.length].closed.push(card))
  phase = 'playing'; bell = null; winner = null
  turn = 0; turnAt = flipReady = time; wonAt = -Infinity; late = null; turning = null
 }
 // The card being flipped lands face up for everyone at once.
 function land(time) {
  if (!turning || time < turning.at) return
  const p = players[turning.turn], at = turning.at; turning = null
  if (phase !== 'playing' || !p || p.out || !p.closed.length) return
  p.open.push(p.closed.shift())
  // Everyone gets at least halli.flipGap to look (from the moment it landed) before the next card turns.
  flipReady = at + halli.flipGap
  nextTurn(players.indexOf(p), at); checkEnd(time)
 }
 function beginFlip(time, automatic) {
  const p = players[turn], [lo, hi] = halli.flipShow
  p.misses = automatic ? p.misses + 1 : 0
  turning = {turn, at: time + lo + rand() * (hi - lo)}
 }
 const remaining = time => phase === 'playing' && turn >= 0 && !turning
  ? Math.max(0, turnAt + idleTurnMs(players[turn].misses) - time) : 0
 function settle(time) {
  if (phase === 'playing') return
  if (phase === 'over' && time < until) return
  phase = 'waiting'
 }
 return {
  // Someone sat down on chair `slot` / got up.
  sit(slot, who) {
   seated.set(slot, {...who, order: ++sitSeq})
   settle(now())
  },
  leave(slot) {
   const who = seated.get(slot); seated.delete(slot)
   const time = now()
   if (phase === 'playing' && who) {
    const p = players.find(q => q.id === who.id && !q.out)
    if (p) {p.closed = []; p.open = []; p.out = true; p.left = true; checkEnd(time)}
   }
   settle(time)
  },
  // The 방장 deals the cards (two or more at the table).
  start(id) {
   const time = now()
   if (phase === 'playing' || seated.size < halli.minPlayers || this.host()?.id !== id) return false
   deal(time)
   return true
  },
  host() {
   let first = null
   for (const who of seated.values()) if (!first || who.order < first.order) first = who
   return first
  },
  flip(id) {
   land(now())
   if (phase !== 'playing' || turn < 0) return false
   const p = players[turn]
   if (p.id !== id || !p.closed.length || turning || now() < flipReady) return false
   beginFlip(now(), false)
   return true
  },
  ring(id) {
   const time = now()
   land(time)
   if (phase !== 'playing') return false
   const p = players.find(q => q.id === id && !q.out)
   if (!p || time < p.ringAt) return false
   p.misses = 0
   if (players[turn] === p) turnAt = time
   p.ringAt = time + halli.ringCooldown
   const fruit = fiveOf(players)
   if (fruit) {
    // Finish the ducks' already planned strokes visually. Never call ring()
    // again: the first player has won, even if the next turn starts early.
    const follow = []
    for (const q of active()) {
     const seat = seated.get(q.slot)
     if (q === p || !seat?.duck || seat.id !== q.id) continue
     // A player can beat even the duck's first observation of the card.
     const at = Number.isFinite(seat.reactionAt) ? seat.reactionAt : time + 400 + rand() * 500
     follow.push({id:q.id, at:Math.max(time + 140, at)})
    }
    // Every face-up pile goes under the ringer's face-down pile; the ringer flips next.
    for (const q of players) {p.closed.push(...q.open); q.open = []}
    bell = {seq: ++bellSeq, id: p.id, name: p.name, ok: true, fruit, follow, until: time + halli.bellShow}
    // A card still in the air goes back on its pile.
    turn = players.indexOf(p); turnAt = wonAt = time; flipReady = time + halli.flipGap; turning = null
   } else if (time - wonAt < halli.lateWindow) {
    // Someone else just took the cards: this ring was only too late, not wrong.
    late = {id: p.id, until: time + halli.bellShow}
    return true
   } else {
    for (const q of active()) if (q !== p && p.closed.length) q.closed.push(p.closed.pop())
    bell = {seq: ++bellSeq, id: p.id, name: p.name, ok: false, fruit: null, until: time + halli.bellShow}
   }
   checkEnd(time)
   return true
  },
  tick() {
   const time = now()
   land(time)
   if (phase === 'playing' && turn >= 0 && !turning && time >= flipReady && !remaining(time)) beginFlip(time, true)
   if (phase === 'over' && time >= until) {phase = 'waiting'; players = []; winner = null; bell = null; settle(time)}
  },
  // What the people at the table see (face-down piles only as a count).
  view(viewer) {
   const time = now()
   land(time)
   const list = phase === 'playing' || phase === 'over' ? players : [...seated.entries()].sort((a, b) => a[0] - b[0]).map(([slot, who]) => ({slot, id: who.id, name: who.name, closed: [], open: [], out: false}))
   return {
    game: 'halligalli', phase,
    host: this.host() ? {id: this.host().id, name: this.host().name, me: this.host().id === viewer} : null,
    canStart: phase !== 'playing' && seated.size >= halli.minPlayers && this.host()?.id === viewer,
    turnLeft: remaining(time),
    flipIn: phase !== 'playing' ? 0 : turning ? turning.at - time + halli.flipGap : Math.max(0, flipReady - time),
    late: !!late && late.id === viewer && time < late.until,
    seated: seated.size,
    players: list.map((p, i) => ({slot: p.slot, id: p.id, name: p.name, closed: p.closed.length, open: p.open.length, top: p.open.at(-1) ?? null, flipping: !!turning && turning.turn === i, out: !!p.out, left: !!p.left, turn: phase === 'playing' && i === turn, me: p.id === viewer})),
    bell: bell && time < bell.until ? {seq: bell.seq, id: bell.id, name: bell.name, ok: bell.ok, fruit: bell.fruit, me: bell.id === viewer,
     follow: bell.follow?.filter(hit=>time>=hit.at).map(hit=>hit.id)} : null,
    winner: phase === 'over' ? winner : null,
   }
  },
  // The room tells the table who sits on which chair every tick: [{slot, id, name}].
  sync(list) {
   for (const slot of [...seated.keys()]) if (!list.some(s => s.slot === slot && s.id === seated.get(slot).id)) this.leave(slot)
   for (const s of list) {
    if (seated.get(s.slot)?.id !== s.id) this.sit(s.slot, {id:s.id, name:s.name, duck:s.duck})
    if (s.duck) seated.get(s.slot).reactionAt = s.reactionAt
   }
  },
  get phase() {return phase},
 }
}
