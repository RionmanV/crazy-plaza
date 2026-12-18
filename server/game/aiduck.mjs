// AI 오리 (shared/aiduck.mjs): robot ducks waiting in the 봇 SHOP's glass case (shared/botshop.mjs), like
// the 비서봇. E by a free one takes it along (for now only admin accounts may); E again, or /오리,
// sends it home. It is played through `input` — the very commands a player's screen sends — so
// it can do anything a player can. What its owner says to it in the chat goes to the brain
// (duck-brain.mjs, Claude Haiku), which answers with a line to say and a few actions; the duck
// works through those here, tick by tick.
//  · Cost: what each answer cost is kept per owner for an hour; at aiDuck.hourUsd (and at the
//    server-wide dailyUsd) it stops asking and only follows until older answers drop out.
//  · The owner gone (offline) for aiDuck.leaveAfter: the duck goes home, free again.
import {aiDuck} from '../shared/aiduck.mjs'
import {shopHome,popOut} from '../shared/botshop.mjs'
import {regions} from '../shared/world.mjs'
import {vehicleName,isBus,hasCabin,specOf,camperBedSeat} from '../shared/cars.mjs'
import {seats,seatAvailable} from '../shared/plaza-interactions.mjs'
import {rangeFor,weapons} from '../shared/weapons.mjs'
import {skills} from '../shared/skills.mjs'
import {emotes} from '../shared/emotes.mjs'
import {buildingAt} from '../shared/city.mjs'
import {carousel} from '../shared/terrain.mjs'
import {carouselBody} from '../shared/world.mjs'
import {tools} from '../shared/equipment.mjs'
import {emoteIds} from '../shared/emotes.mjs'
import {cafeTables,gameNames,fruits,yachtCats} from '../shared/boardgames.mjs'
import {yachtPlan} from './yacht.mjs'
import {head,stop,face} from './bots.mjs'
import {createFollower} from './follow.mjs'

const round = v => Math.round(v)
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
// What happened lately counts for this long (hits, skills); an emote for a few seconds.
const recentMs = 20000, emoteMs = 8000
const seatNames = {bench: '벤치', stool: '의자', cafeChair: '카페 의자', bed: '침대', horse: '회전목마 말', swing: '그네', seesaw: '시소', spinner: '뺑뺑이', sofa: '소파'}
const fruitNames = Object.fromEntries(fruits.map(f => [f.id, f.name]))
// A seat's name as the brain sees it (a board game table's chair says which game).
const seatName = seat => seat.kind === 'cafeChair' && cafeTables[seat.table]?.game ? `${gameNames[cafeTables[seat.table].game]} 테이블 의자` : seat.sofa ? '소파' : seatNames[seat.kind] ?? '자리'
const emoteNames = Object.fromEntries(emotes.map(e => [e.id, e.name]))

export function createDucks({players, cars, open, addNpc, input, say, reply, findPlayer, store = null, brain = null, clock = Date.now, dailyUsd = 3,
 mayDrive = () => true, mayTakeSeat = (duck,car,seat)=>seat!==0||mayDrive(duck,car), seatTaken = () => false, driveTo = null, leaderOf = () => null, boardOf = () => null, rides = () => null}) {
 const follower = createFollower({players, cars, open, mayDrive, mayTakeSeat, seatTaken, driveTo, reach: aiDuck.follow, catchUp: aiDuck.catchUp})
 const spends = new Map()  // owner uid -> [{at, usd}] (the hour's answers, whichever duck)
 let day = '', spentToday = 0
 const spendOf = uid => {if (!spends.has(uid)) spends.set(uid, []); return spends.get(uid)}
 const spentHour = (uid, now) => {const list = spendOf(uid).filter(s => now - s.at < 3600_000); spends.set(uid, list); return list.reduce((a, s) => a + s.usd, 0)}
 const ownerOf = duck => duck.ownerUid ? [...players.values()].find(p => !p.npc && p.uid === duck.ownerUid && players.get(p.token) === p) ?? null : null
 const duckOf = uid => uid ? ducks.find(d => d.ownerUid === uid) ?? null : null

 // A duck with nobody's things: fists only, its own name, no memory.
 function reset(duck) {
  duck.fun = {}
  duck.boardMemory = null
  Object.assign(duck, {
   ownerUid: null, ownerName: '', awaySince: 0, name: aiDuck.name, persona: '', history: [], plan: {kind: 'follow'}, queue: [], waitUntil: 0,
   asking: false, pending: null, listenUntil: 0, direct: false, pulse: {}, wantWeapon: 'fist', wantTool: '', owned: new Set(['fist']), stars: {fist: 0}, gear: new Set(), restNoted: -Infinity,
  })
 }
 const ducks = aiDuck.homes.map(([x, z], home) => {
  const duck = addNpc('aiduck', aiDuck.name, x, z, aiDuck.homeYaw)
  Object.assign(duck, {swims: true, home, seq: 0, askReady: 0, mind: {path: [], navX: Infinity, navZ: Infinity, replanAt: 0}})
  duck.appearance = {...duck.appearance, animal: 'duck', color: 1} // 크림: goes with the white shell
  reset(duck)
  return duck
 })
 function hire(duck, owner) {
  reset(duck)
  Object.assign(duck, {ownerUid: owner.uid, ownerName: owner.name})
  // Its bag while it is yours: your weapons (and stars) and tools, not your cars.
  duck.owned = new Set(owner.owned); duck.stars = {...owner.stars}
  duck.gear = new Set([...owner.gear].filter(id => Object.hasOwn(tools, id)))
  const uid = owner.uid
  if (store) Promise.resolve().then(() => store.load(uid)).then(saved => {
   if (!saved || duck.ownerUid !== uid) return
   if (saved.name) duck.name = saved.name
   if (saved.persona) duck.persona = saved.persona
  }).catch(() => {})
  popOut(duck)
  speak(duck, '꽥! 같이 가자. 채팅으로 아무거나 시켜 줘.')
 }

 // ---- Carrying out actions ----
 // A target spot from an action: a person by name, a place on the map, or x/z.
 function spotOf(a, owner) {
  const who = a.target && (isOwnerWord(a.target, owner) ? owner : findPlayer(a.target, null))
  if (who) return {x: who.x, z: who.z, who}
  const place = a.target && regions.find(r => r.label.replace(/\s/g, '').includes(a.target.replace(/\s/g, '')))
  if (place) return {x: place.x, z: place.z}
  if (Number.isFinite(a.x) && Number.isFinite(a.z) && (a.x || a.z)) return {x: a.x, z: a.z}
  return null
 }
 const isOwnerWord = (t, owner) => ['주인', '주인님', '나', '저', 'me', owner.name].includes(t.trim())
 // A car to get into: by name, else the owner's, else the nearest one (not the bus: that one is
 // by its door) within 30 m that has the seat it wants free.
 const seatsFree = (car,duck=null) => {const taken = new Set([...players.values()].filter(p => p.car === car.id && !p.respawnAt).map(p => p.seat)); return specOf(car).seatsAt.map((_, i) => i).filter(i => !taken.has(i) && !camperBedSeat(car, i) && (!duck||mayTakeSeat(duck,car,i)))}
 function carFor(duck, owner, name, wheel) {
  const mine = c => [duck.car, duck.bus, owner.car, owner.bus].includes(c.id)
  const ok = c => !c.gone && (!isBus(c) || mine(c)) && !c.heldBy && (!wheel ? seatsFree(c,duck).length : wheelFor(duck, c) && mayDrive(duck, c))
  // The vehicle it is in (or the owner is in) first.
  for (const id of [duck.car, duck.bus, owner.car, owner.bus]) if (id >= 0 && cars[id] && ok(cars[id]) && !name) return cars[id]
  const near = cars.filter(c => ok(c) && dist(c, duck) < 30).sort((a, b) => dist(a, duck) - dist(b, duck))
  return (name && near.find(c => vehicleName(c.kind).replace(/\s/g, '').includes(name.replace(/\s/g, '')))) || near[0] || null
 }
 // The driver's seat is free for the duck — or held by its owner's own 비서봇, who makes way.
 const helperAt = (duck, car) => [...players.values()].find(p => p.npc === 'assistant' && p.ownerUid === duck.ownerUid && p.car === car.id && p.seat === 0 && !p.respawnAt)
 const wheelFor = (duck, car) => seatsFree(car).includes(0) || !!helperAt(duck, car) || duck.car === car.id && duck.seat === 0
 function takeWheel(duck, car) {
  const bot = helperAt(duck, car)
  if (bot) {
   const free = seatsFree(car,bot).filter(i => i !== 0)
   if (duck.car === car.id && duck.seat > 0) bot.seat = duck.seat
   else if (free.length) bot.seat = free[0]
   else if (hasCabin(car)) follower.standIn(bot, car)
   else follower.leaveCar(bot)
  }
  follower.board(duck, car, 0)
 }
 // A seat to sit on (bench, stool, cafe chair; or the kind asked for) near the spot, free.
 const sitKinds = ['bench', 'stool', 'cafeChair', 'bed', 'horse', 'swing', 'seesaw', 'spinner', 'sofa']
 const kindWords = Object.fromEntries([...Object.entries(seatNames).map(([k, n]) => [n.replace(/\s/g, ''), k]), ['회전목마', 'horse'], ['말', 'horse'], ['의자', 'stool']])
 const takenSeats = duck => new Set([...players.values()].filter(p => p !== duck && p.sitting >= 0 && !p.respawnAt).map(p => p.sitting))
 const freeSeat = (duck, id) => !!seats[id] && !takenSeats(duck).has(id) && seatAvailable(seats[id], open)
 // kind: a seat kind or its Korean name, or a game (할리갈리: a free chair at its table — the
 // owner's table first). Nothing asked: a bench or chair.
 function seatFor(duck, near, kind = '', owner = null) {
  const taken = takenSeats(duck), word = String(kind).replace(/\s/g, '')
  const game = Object.entries(gameNames).find(([id, n]) => word === id || word.includes(n.replace(/\s/g, '')) || word.includes(n.split(' ')[0]))?.[0]
  const k = sitKinds.includes(word) ? word : kindWords[word]
  const kinds = game ? ['cafeChair'] : k ? [k] : ['bench', 'stool', 'cafeChair']
  const ownerTable = owner && owner.sitting >= 0 ? seats[owner.sitting]?.table : undefined
  let best = -1, bestD = game ? 400 : 40
  seats.forEach((seat, id) => {
   if (taken.has(id) || !kinds.includes(seat.kind) || !seatAvailable(seat, open) || Math.abs((seat.y ?? 0) - duck.y) > 3) return
   if (game && cafeTables[seat.table]?.game !== game) return
   const d = Math.hypot(seat.x - near.x, seat.z - near.z) - (ownerTable !== undefined && seat.table === ownerTable ? 1000 : 0)
   if (d < bestD) {best = id; bestD = d}
  })
  return best
 }
 // What there is to do around it (the brain picks by id): the nearest free seat of each kind,
 // the playground rides, every board game table — and where the owner sits.
 function thingsNear(duck, owner) {
  const taken = takenSeats(duck), best = new Map()
  seats.forEach((seat, id) => {
   if (!seatAvailable(seat, open) || Math.abs((seat.y ?? 0) - duck.y) > 3) return
   const d = dist(seat, duck)
   if (d > 60) return
   const key = seat.kind === 'cafeChair' ? 'table' + seat.table : seat.kind
   const free = !taken.has(id), cur = best.get(key)
   if (!cur || free && !cur.free || free === cur.free && d < cur.d) best.set(key, {id, seat, d, free})
  })
  return [...best.values()].sort((a, b) => a.d - b.d).slice(0, 10).map(({id, seat, d, free}) => {
   const at = [...players.values()].filter(p => p.sitting >= 0 && !p.respawnAt && (seat.kind === 'cafeChair' ? seats[p.sitting]?.table === seat.table : seats[p.sitting]?.kind === seat.kind) && dist(seats[p.sitting], seat) < 8)
   const who = at.map(p => p === owner ? '주인' : p === duck ? '나' : p.name)
   return `${seatName(seat)}(S${id}, ${round(d)}m${free ? '' : ', 다 참'}${who.length ? ', ' + who.join('·') + ' 앉음' : ''})`
  }).join(' ')
 }
 // Next action from the queue (actions that take no time run straight after each other).
 // Still on the way (walking somewhere, getting in, sitting down, in a fight): the next action
 // waits for it — except right after a new answer, whose first action starts at once.
 const busy = duck => ['go', 'board', 'sit', 'attack'].includes(duck.plan.kind)
 function next(duck, owner, time) {
  if (duck.fresh) duck.fresh = false
  else if (busy(duck)) return
  while (duck.queue.length) {
   const a = duck.queue.shift()
   switch (a.do) {
    // Just got up inside the bus or camper: 따라와 keeps it on its feet there (not back in a seat).
    case 'follow': if (duck.plan.kind !== 'standing') duck.plan = {kind: 'follow'}; break
    case 'stay': if (atWheel(duck)) {park(duck); break} duck.plan = {kind: 'stay'}; break
    // At the wheel: 멈춰 / 기다려 pulls over (the car stays put, the duck at the wheel).
    case 'stop': if (atWheel(duck)) {park(duck); break} duck.plan = {kind: duck.plan.kind === 'stay' ? 'stay' : 'follow'}; break
    case 'go': {const s = spotOf(a, owner); if (s) {duck.plan = {kind: 'go', x: s.x, z: s.z, who: s.who ?? null}; return} break}
    case 'attack': {
     // Anyone — the owner too, when the owner wants a fight ("나랑 싸우자").
     const t = a.target && (isOwnerWord(a.target, owner) ? owner : findPlayer(a.target, null))
     if (t && t !== duck && !t.respawnAt) {duck.plan = {kind: 'attack', who: t, until: time + aiDuck.attackFor}; return}
     break
    }
    case 'drive': {
     // At the wheel already: off to the spot. Otherwise into a driver's seat first (the
     // owner's car, or the nearest free one), then off. No spot named: it drives around on its
     // own, place to place, like a player out for a drive (cruise).
     const s = a.target || a.x || a.z ? spotOf(a, owner) : null, goal = s ? [s.x, s.z] : null
     const label = (s && (s.who?.name ?? a.target)) || undefined
     if (atWheel(duck)) {duck.plan = {kind: 'ride', drive: goal, cruise: !goal, label}; return}
     const car = carFor(duck, owner, '', true)
     if (car) {duck.plan = {kind: 'board', car, wheel: true, drive: goal, cruise: !goal, label, until: time + 20000}; return}
     speak(duck, '운전할 수 있는 차가 근처에 없어 꽥…'); break
    }
    case 'board': {
     // In something: get out. Otherwise into the car named (or the nearest).
     if (duck.car >= 0 || duck.bus >= 0) {follower.leaveCar(duck); duck.plan = {kind: 'stay'}; break}
     const car = carFor(duck, owner, a.target, false)
     if (car) {duck.plan = {kind: 'board', car, wheel: false, drive: null, until: time + 20000}; return}
     speak(duck, '탈 수 있는 게 근처에 없어 꽥…'); break
    }
    case 'sit': {
     // A thing from the list it was shown (S12), a kind (시소·그네·할리갈리…), or near a place.
     const byId = /^S(\d+)$/i.exec(a.target.trim())
     const s = !byId && a.target ? spotOf(a, owner) : null
     const id = byId ? (freeSeat(duck, +byId[1]) ? +byId[1] : -1) : seatFor(duck, s ?? duck, a.item || a.target, owner)
     if (id >= 0) {duck.plan = {kind: 'sit', seat: id, until: time + 20000}; return}
     speak(duck, '앉을 데가 근처에 없어 꽥…'); break
    }
    case 'stand': {
     // Up from a bench or chair (move() presses E), or out of a car seat: inside the bus or
     // camper it stands on the floor there; out of an ordinary car it steps out.
     const car = duck.car >= 0 ? cars[duck.car] : null
     if (car && hasCabin(car)) {if (Math.abs(car.speed ?? 0) > .6 && duck.seat === 0) {speak(duck, '달리는 중이라 지금은 못 일어나 꽥!'); break} follower.standIn(duck, car); duck.plan = {kind: 'standing', bus: car.id}; break}
     if (car) {follower.leaveCar(duck); duck.plan = {kind: 'stay'}; break}
     duck.plan = duck.bus >= 0 ? {kind: 'standing', bus: duck.bus} : {kind: 'stay'}
     break
    }
    case 'emote': if (emoteIds.has(a.item)) {duck.pulse.emote = a.item; duck.waitUntil = time + 700; return} break
    case 'jump': duck.pulse.jump = true; duck.waitUntil = time + 500; return
    case 'roll': duck.pulse.dodge = true; duck.waitUntil = time + 600; return
    case 'weapon': if (duck.owned.has(a.item) || a.item === 'fist') duck.wantWeapon = a.item; break
    case 'tool': if (!a.item || duck.gear.has(a.item)) duck.wantTool = a.item || ''; break
    case 'use': duck.pulse.toolUse = true; duck.waitUntil = time + 400; return
    case 'interact': duck.pulse.interact = true; duck.waitUntil = time + 500; return
    case 'wait': duck.waitUntil = time + Math.max(1, Math.min(10, Number(a.item) || 2)) * 1000; return
   }
  }
 }
 // At the wheel (of an ordinary car, the bus or the camper).
 const atWheel = duck => duck.car >= 0 && duck.seat === 0
 // Pulls over: the autopilot off, the duck stays at the wheel.
 function park(duck) {duck.pulse.autoDrive = null; duck.plan = {kind: 'ride'}}
 // A place to drive to on its own: a named place a fair way off, not the one it just left.
 function pickPlace(car, last) {
  const far = regions.filter(r => r.label !== last && dist(r, car) > 70 && dist(r, car) < 700)
  const list = far.length ? far : regions.filter(r => r.label !== last)
  return list[Math.floor(Math.random() * list.length)] ?? null
 }
 // Driving, the way a player does it with the autopilot (server/game/room.mjs autoDrive): off to
 // the spot it was told; told nowhere, it picks places itself and says where it goes next. On
 // the way it checks now and then: there (or stuck) — the next place, or it stops and says so.
 function drive(duck, owner, plan, time) {
  const car = cars[duck.car]
  if (!car) return
  // Not on the autopilot: foot on the brake until the car stands (then nothing).
  if (!car.auto) {const v = car.speed ?? 0; duck.gas = v > .4 ? -1 : v < -.4 ? 1 : 0; duck.steer = 0}
  if (plan.drive) {
   duck.pulse.autoDrive = plan.drive
   plan.goal = plan.drive; plan.drive = null; plan.checkAt = time + 2500
   return
  }
  if (!plan.cruise && !plan.goal) return
  if (time < (plan.checkAt ?? 0) || car.auto) return
  // The autopilot is off: arrived, or it found no way (or someone took over).
  const there = plan.goal && Math.hypot(plan.goal[0] - car.x, plan.goal[1] - car.z) < 20
  if (!plan.cruise) {
   speak(duck, there ? `도착! ${plan.label ?? '여기'}야 꽥` : '거기까지 가는 길을 못 찾았어 꽥… 다른 데 말해 줄래?')
   plan.goal = null; return
  }
  // Out for a drive: on to the next place while the owner rides along (alone: one stop, then it waits).
  const along = owner.car === car.id || owner.bus === car.id
  if (plan.goal && !along) {speak(duck, `${plan.label ?? '여기'} 도착! 여기서 기다릴게 꽥`); plan.cruise = false; plan.goal = null; return}
  const place = pickPlace(car, plan.label)
  if (!place) {plan.cruise = false; return}
  speak(duck, plan.goal ? (there ? `${plan.label} 찍었고, 다음은 ${place.label}! 꽥` : `${plan.label} 쪽은 길이 막혔네, 대신 ${place.label}! 꽥`) : `좋아, 드라이브 가자! 먼저 ${place.label} 쪽으로 갈게 꽥`)
  plan.label = place.label; plan.drive = [place.x, place.z]
 }
 // 회전목마: the horses go round, so (as a player does) it steps up onto the turning deck and
 // waits there for a free horse to come by, then E.
 function catchHorse(duck, time, dt) {
  const dx = duck.x - carousel.x, dz = duck.z - carousel.z, d = Math.hypot(dx, dz) || 1
  const ux = dx / d, uz = dz / d
  // Up to the edge with the usual path finding (the deck is a step it does not plan over)…
  if (d > carouselBody.r + 2) {walkTo(duck, carousel.x + ux * (carouselBody.r + 1.2), carousel.z + uz * (carouselBody.r + 1.2), .9, time, dt); return}
  // …then straight up onto the deck, between the horses' ring and its rim.
  const r = carouselBody.r - .6
  if (d > r + .3) {const tx = carousel.x + ux * r - duck.x, tz = carousel.z + uz * r - duck.z, l = Math.hypot(tx, tz) || 1; duck.moveX = tx / l; duck.moveZ = tz / l; duck.running = false; face(duck, tx, tz, dt); return}
  stop(duck)
  const taken = takenSeats(duck)
  const horse = seats.map((s, id) => ({s, id})).filter(({s, id}) => s.kind === 'horse' && !taken.has(id) && dist(s, duck) < s.reach - .1).sort((a, b) => dist(a.s, duck) - dist(b.s, duck))[0]
  if (horse && !(duck.pressReady > time)) {duck.pulse.interact = true; duck.pulse.useYaw = Math.atan2(horse.s.x - duck.x, horse.s.z - duck.z); duck.pressReady = time + 250}
 }
 // On a ride or at a game table it plays as a player would, with the same keys: the seesaw
 // (space when its end is down), the swing (pushing with the swing), the 뺑뺑이 (turning it),
 // 할리갈리 (start when it is the 방장 and someone sits with it, flip on its turn, ring the bell
 // when five of a fruit show — a little slower than a quick person, so people can win).
 function play(duck, owner, time) {
  const seat = seats[duck.sitting], fun = duck.fun ??= {}
  if (!seat) return
  if (seat.kind === 'seesaw') {if (!(fun.jumpAt > time)) {duck.pulse.jump = true; fun.jumpAt = time + 450}; return}
  if (seat.kind === 'swing') {const r = rides()?.swingRates?.[seat.ride] ?? 0, a = rides()?.swings?.[seat.ride] ?? 0; duck.pulse.gas = Math.abs(a) > 1 ? 0 : Math.abs(r) < .05 ? 1 : Math.sign(r); return}
  if (seat.kind === 'spinner') {duck.pulse.steer = 1; return}
  if (seat.kind !== 'cafeChair') return
  const g = boardOf(duck)
  if (g) observeGame(duck, owner, g)
  if (g?.game === 'yacht') return playYacht(duck, owner, g, time, fun)
  if (!g || g.game !== 'halligalli') return
  const me = g.players.find(p => p.me)
  if (g.phase !== 'playing') {
   if (g.winner && fun.saidWinner !== g.winner.name) {fun.saidWinner = g.winner.name; speak(duck, g.winner.id === duck.id ? '내가 이겼다! 꽥꽥!' : `${g.winner.name === owner.name ? '주인' : g.winner.name} 승리! 한 판 더 하자 꽥`)}
   // The 방장 starts once someone else (the owner, or anyone) sits with it, after a moment.
   if (g.canStart) {fun.startAt ??= time + 2500; if (time >= fun.startAt) {duck.pulse.boardStart = true; fun.startAt = time + 4000}}
   else fun.startAt = undefined
   return
  }
  fun.startAt = undefined; fun.saidWinner = undefined
  if (!me || me.out) return
  if (g.bell && g.bell.seq !== fun.bellSeq) {fun.bellSeq = g.bell.seq; fun.fiveAt = undefined; if (g.bell.me && g.bell.ok && Math.random() < .5) speak(duck, '땡! 내 거야 꽥')}
  // Five of one fruit on top: ring after a reaction time.
  const sum = {}
  for (const p of g.players) if (p.top && !p.out) sum[p.top.fruit] = (sum[p.top.fruit] ?? 0) + p.top.count
  const five = Object.keys(sum).find(f => sum[f] === 5)
  const tops = g.players.map(p => p.top ? p.top.fruit + p.top.count : '').join()
  if (five && !g.bell) {
   if (fun.fiveTops !== tops) {fun.fiveTops = tops; fun.fiveAt = time + 400 + Math.random() * 500}
   if (time >= fun.fiveAt) {duck.pulse.boardRing = true; fun.fiveAt = Infinity}
   return
  }
  fun.fiveTops = undefined
  // Its turn: flip after a short look.
  if (me.turn && g.flipIn <= 0) {fun.flipAt ??= time + 500 + Math.random() * 600; if (time >= fun.flipAt) {duck.pulse.boardFlip = true; fun.flipAt = undefined}}
  else fun.flipAt = undefined
 }
 // 야추 다이스: the 방장 starts once someone sits with it; on its turn it rolls, keeps the dice
 // worth keeping (yacht.mjs yachtPlan), and fills a box — a little pause between moves like a person.
 function playYacht(duck, owner, g, time, fun) {
  if (g.phase !== 'playing') {
   if (g.winner && fun.saidWinner !== g.winner.name) {fun.saidWinner = g.winner.name; speak(duck, g.winner.id === duck.id ? `내가 이겼다! ${g.winner.total}점 꽥꽥!` : `${g.winner.name === owner.name ? '주인' : g.winner.name} 승리! ${g.winner.total}점이야 꽥`)}
   if (g.canStart && g.seated >= 2) {fun.startAt ??= time + 2500; if (time >= fun.startAt) {duck.pulse.boardStart = true; fun.startAt = time + 4000}}
   else fun.startAt = undefined
   return
  }
  fun.startAt = undefined; fun.saidWinner = undefined
  if (g.last && g.last.seq !== fun.lastSeq) {fun.lastSeq = g.last.seq; if (g.last.me && g.last.cat === 'yacht' && g.last.points) speak(duck, '야추!!! 꽥꽥꽥!')}
  const me = g.players.find(p => p.me)
  if (!me || me.out || !me.turn) {fun.diceAt = undefined; return}
  fun.diceAt ??= time + 900 + Math.random() * 600
  if (time < fun.diceAt) return
  const plan = yachtPlan(me.scores, g.dice, g.rolls)
  const flip = plan.keep ? g.held.findIndex((h, i) => h !== plan.keep[i]) : -1
  duck.pulse.boardAct = plan.score ? `score:${plan.score}` : flip >= 0 ? `hold:${flip}` : 'roll'
  fun.diceAt = time + (flip >= 0 ? 250 : 900 + Math.random() * 600)
 }
 // Walking: the same path finding the robots use; the result goes out as a player's stick.
 function walkTo(duck, x, z, near, time, dt) {
  const d = Math.hypot(x - duck.x, z - duck.z)
  if (d < near) {stop(duck); duck.walkWatch = null; return true}
  // Getting nowhere for 3 s (no way round something): next to the spot, as the 비서봇 catches up.
  const w = duck.walkWatch
  if (!w || Math.hypot(w.x - x, w.z - z) > 2) duck.walkWatch = {x, z, best: d, at: time}
  else if (d < w.best - .5) {w.best = d; w.at = time}
  else if (time - w.at > 3000) {duck.walkWatch = null; if (follower.hopTo(duck, x, z, duck.y)) return false}
  head(duck, x, z, d > 6 ? 2 : 1, dt, open, time)
  return false
 }
 function move(duck, owner, time, dt) {
  const plan = duck.plan
  // Sitting but told to do something else: get up first (E).
  if (duck.sitting >= 0 && plan.kind !== 'sitting' && plan.kind !== 'sit') {if (!(duck.pressReady > time)) {duck.pulse.interact = true; duck.pressReady = time + 800} return}
  if (plan.kind === 'sitting') {stop(duck); if (duck.sitting < 0) {duck.plan = {kind: 'stay'}; return} play(duck, owner, time); return}
  if (plan.kind === 'sit') {
   const seat = seats[plan.seat], on = seats[duck.sitting]
   // Sat down there (or on the chair next to it at the same table): done. Sitting elsewhere: up first.
   if (on) {
    if (duck.sitting === plan.seat || seat && (seat.kind === 'horse' && on.kind === 'horse' || seat.table !== undefined ? on.table === seat.table : on.kind === seat.kind && dist(on, seat) < 3)) {duck.plan = {kind: 'sitting'}; return}
    if (!(duck.pressReady > time)) {duck.pulse.interact = true; duck.pressReady = time + 800}
    return
   }
   if (!seat || time > plan.until) {duck.plan = {kind: 'stay'}; return}
   if (duck.car >= 0 || duck.bus >= 0) {follower.leaveCar(duck); return}
   // Far off (a game table across the map): next to it at once, as the 비서봇 catches up.
   if (dist(seat, duck) > aiDuck.catchUp && Math.abs((seat.y ?? 0) - duck.y) < 3) follower.hopTo(duck, seat.x, seat.z, duck.y)
   if (seat.kind === 'horse') {catchHorse(duck, time, dt); return}
   // The seat itself is on the bench (solid): close enough is within its reach, as for a player.
   if (!walkTo(duck, seat.x, seat.z, seat.reach * .8, time, dt)) return
   // Next to it: E, facing the seat (again every second until it sits).
   if (!(duck.pressReady > time)) {duck.pulse.interact = true; duck.pulse.useYaw = Math.atan2(seat.x - duck.x, seat.z - duck.z); duck.pressReady = time + 1000}
   return
  }
  // Standing in the bus or camper (told to get up): stays on its feet until the owner leaves it.
  if (plan.kind === 'standing') {
   if (duck.bus !== plan.bus || owner.bus !== plan.bus && owner.car !== plan.bus) {duck.plan = {kind: 'follow'}; return}
   stop(duck); face(duck, owner.x - duck.x, owner.z - duck.z, dt, 8); return
  }
  if (plan.kind === 'board') {
   const car = plan.car
   const inside = duck.car === car.id || duck.bus === car.id
   if (inside && plan.wheel && !(duck.car === car.id && duck.seat === 0) && wheelFor(duck, car) && mayDrive(duck, car)) {if (Math.abs(car.speed ?? 0) > .6) return; takeWheel(duck, car)}
   if (duck.car === car.id) {duck.plan = {kind: 'ride', drive: plan.drive, cruise: plan.cruise, label: plan.label}; return}
   if (car.gone || time > plan.until) {duck.plan = {kind: 'stay'}; return}
   if (inside) {
    const free=seatsFree(car,duck),seat=free.find(i=>i!==0)??free[0]
    if(seat!==undefined){follower.board(duck,car,seat);duck.plan={kind:'ride',drive:plan.drive}}
    return
   }
   if (duck.car >= 0 || duck.bus >= 0) {follower.leaveCar(duck); return}
   if (Math.abs(car.speed ?? 0) > 3) {walkTo(duck, car.x, car.z, 2, time, dt); return}
   // Walks up to it and gets in (the wheel when it wants to drive and may), as the 비서봇 does.
   if (!walkTo(duck, car.x, car.z, specOf(car).w + 1.8, time, dt)) return
   if (plan.wheel && wheelFor(duck, car) && mayDrive(duck, car)) {takeWheel(duck, car); duck.plan = {kind: 'ride', drive: plan.drive, cruise: plan.cruise, label: plan.label}; return}
   const free = seatsFree(car,duck), seat = free.find(i => i !== 0) ?? free[0]
   if (seat === undefined) {duck.plan = {kind: 'stay'}; return}
   follower.board(duck, car, seat); duck.plan = {kind: 'ride', drive: plan.drive}; return
  }
  if (plan.kind === 'ride') {
   // In the car until told otherwise; at the wheel with a goal: the car drives itself there.
   if (duck.car < 0) {duck.plan = {kind: 'stay'}; return}
   stop(duck)
   if (duck.seat === 0) drive(duck, owner, plan, time)
   return
  }
  // 따라와 / 기다려: exactly what the 비서봇 does (follow.mjs) — rides along in cars, the bus and
  // the camper, and queues behind the owner's 비서봇 when both follow.
  if (plan.kind === 'follow' || plan.kind === 'stay') {follower.follow(duck, owner, time, dt, {order: plan.kind, leader: leaderOf(owner), wheel: false}); return}
  if (duck.car >= 0 || duck.bus >= 0) follower.leaveCar(duck)
  if (plan.kind === 'attack') {
   const t = plan.who
   if (!t || t.respawnAt || players.get(t.token) !== t || time > plan.until || dist(t, duck) > 40) {duck.plan = {kind: 'follow'}; return}
   const reach = Math.max(1.2, Math.min(18, rangeFor(duck.weapon, 0) * .8))
   if (!walkTo(duck, t.x, t.z, reach, time, dt)) return
   face(duck, t.x - duck.x, t.z - duck.z, dt, 14); duck.pulse.attack = true; return
  }
  if (plan.kind === 'go') {
   const tx = plan.who ? plan.who.x : plan.x, tz = plan.who ? plan.who.z : plan.z
   if (walkTo(duck, tx, tz, plan.who ? 2 : 1.2, time, dt)) duck.plan = {kind: 'stay'}
  }
 }
 // Nobody's duck: out of any car or bus, back to its spot, facing the fountain.
 function goHome(duck, time, dt) {
  if (duck.car >= 0 || duck.bus >= 0) {follower.leaveCar(duck); return}
  const [x, z] = aiDuck.homes[duck.home]
  if (Math.abs(duck.y) > 3) {Object.assign(duck, {x, z, y: 0, vy: 0, knockX: 0, knockZ: 0}); duck.warped++; duck.mind.path = []; return}
  // Back into the 봇 SHOP's case (shared/botshop.mjs): to the front of the glass, then put inside.
  if (shopHome(duck, x, z, (tx, tz) => walkTo(duck, tx, tz, .5, time, dt))) {duck.mind.path = []; face(duck, Math.sin(aiDuck.homeYaw), Math.cos(aiDuck.homeYaw), dt, 6)}
 }

 // ---- Talking to Haiku ----
 function view(duck, owner, heard) {
  const near = [...players.values()].filter(p => p !== duck && p !== owner && !p.respawnAt && p.npc !== 'decoy' && dist(p, duck) < 40)
   .sort((a, b) => dist(a, duck) - dist(b, duck)).slice(0, 8)
  const nearCars = cars.filter(c => !c.gone && dist(c, duck) < 30).sort((a, b) => dist(a, duck) - dist(b, duck)).slice(0, 4)
  const places = [...regions].sort((a, b) => dist(a, duck) - dist(b, duck)).slice(0, 14)
  const ride = p => p.car >= 0 ? vehicleName(cars[p.car]?.kind) : p.bus >= 0 ? vehicleName(cars[p.bus]?.kind) : ''
  const now = duck.lastTick ?? 0, ago = at => `${Math.max(0, Math.round((now - at) / 1000))}초 전`
  const who = p => p === duck ? '나' : p === owner ? '주인' : p.name
  // Where someone is: the nearest named place (or how far from it), indoors, up high.
  const where = p => {
   const r = regions.reduce((a, b) => dist(b, p) < dist(a, p) ? b : a), d = dist(r, p)
   return (d < 25 ? r.label : `${r.label}에서 ${round(d)}m`) + (buildingAt(p.x, p.z) >= 0 ? ' · 건물 안' : '') + (p.y > 3 && !p.flying && p.car < 0 ? ` · ${round(p.y)}m 높이` : '')
  }
  // What someone is up to, read from the game state (no pictures, a few words: cheap).
  const status = p => {
   const s = [`체력 ${round(p.hp)}/${p.maxHp}`]
   if (p.respawnAt) s.push('쓰러짐')
   const car = p.car >= 0 ? cars[p.car] : null, cabin = p.bus >= 0 ? cars[p.bus] : null
   if (car) s.push(`${vehicleName(car.kind)} ${p.seat === 0 ? '운전석' : '좌석'}에 앉음${Math.abs(car.speed ?? 0) > 1 ? '(달리는 중)' : '(서 있음)'}`)
   else if (cabin) s.push(`${vehicleName(cabin.kind)} 안에 서 있음`)
   if (p.sitting >= 0) s.push(`${seats[p.sitting] ? seatName(seats[p.sitting]) : '의자'}에 앉아 있음`)
   if (p.swimming) s.push('수영 중')
   if (p.diving) s.push('다이빙 중')
   if (p.surfing) s.push('파도 타는 중')
   if (p.flying) s.push('날고 있음')
   if (p.waveRide) s.push('파도에 휩쓸림')
   if (p.frozenUntil > now) s.push('얼어붙음')
   if (p.hurtBy && now - p.hurtAt < recentMs) s.push(`${ago(p.hurtAt)} ${who(p.hurtBy)}에게 맞음`)
   if (p.castSkill && now - (p.castAt ?? -Infinity) < recentMs) s.push(`${ago(p.castAt)} 스킬 ${skills[p.castSkill]?.name ?? p.castSkill} 씀`)
   if (p.emote && now - (p.emoteAt ?? -Infinity) < emoteMs) s.push(`감정표현 ${emoteNames[p.emote] ?? p.emote}`)
   if (p !== duck) s.push(`손에 ${weapons[p.weapon]?.name ?? p.weapon}${p.tool ? '·' + (tools[p.tool]?.name ?? p.tool) : ''}`)
   return s.join(', ')
  }
  // Who the owner or the duck hit lately (the people around remember who hit them).
  const hits = [...players.values()].filter(p => (p.hurtBy === owner || p.hurtBy === duck) && p !== owner && p !== duck && now - p.hurtAt < recentMs)
   .slice(0, 4).map(p => `${ago(p.hurtAt)} ${p.hurtBy === duck ? "내가" : "주인이"} ${p.name}을(를) 때림${p.respawnAt ? '(쓰러짐)' : ''}`)
  return {
   name: duck.name, x: round(duck.x), z: round(duck.z), hp: round(duck.hp), weapon: duck.weapon, tool: duck.tool, car: ride(duck), seat: duck.seat,
   doing: {standing: '서 있음', follow: '주인 따라가기', stay: '기다리기', go: '이동 중', attack: '공격 중', sit: '앉으러 가는 중', sitting: '앉아 있음', board: '타러 가는 중', ride: duck.plan.cruise ? '드라이브 중' : duck.plan.goal ? '운전해서 가는 중' : '타고 있음'}[duck.plan.kind] ?? duck.plan.kind,
   weapons: [...duck.owned], tools: [...duck.gear],
   owner: {name: owner.name, x: round(owner.x), z: round(owner.z), car: ride(owner), where: where(owner), status: status(owner)},
   where: where(duck), status: status(duck), hits,
   people: near.map(p => ({name: p.name, d: round(dist(p, duck)), npc: p.npc === 'citizen' ? '시민봇' : p.npc === 'assistant' ? '비서봇' : p.npc ? 'NPC' : ''})),
   cars: nearCars.map(c => ({name: vehicleName(c.kind) + (c.id === owner.car ? '(주인이 탐)' : c.owner ? '(누군가의 차)' : '') + (seatsFree(c).includes(0) ? '' : '(운전석 참)'), d: round(dist(c, duck))})),
   seats: (() => {const id = seatFor(duck, duck, ''); return id >= 0 ? `${{bench: '벤치', stool: '의자', cafeChair: '카페 의자'}[seats[id].kind] ?? '의자'} ${round(dist(seats[id], duck))}m` : ''})(),
   sitting: duck.sitting >= 0,
   things: thingsNear(duck, owner),
   game: gameLine(duck, owner),
   places: places.map(r => ({label: r.label, x: round(r.x), z: round(r.z)})),
   persona: duck.persona, history: duck.history, heard,
  }
 }
 // Remember confirmed public results, not the inputs the bot hoped would succeed.
 function observeGame(duck, owner, g) {
  if (duck.boardMemory?.table !== g.table)
   duck.boardMemory = {table:g.table, name:g.name, events:[]}
  const m = duck.boardMemory
  const me = g.players.find(p=>p.me)
  const note = text => {m.events.push(text); if (m.events.length>5) m.events.shift()}
  if (g.phase==='playing' && m.phase!=='playing') {
   m.open=0; m.held=''; m.events=[]
   note(g.host?.me?'내가 방장으로 게임 시작':'새 판 시작')
  }
  if (me && g.game==='halligalli') {
   if (me.open>m.open && me.top) note(`내가 뒤집은 카드 ${fruitNames[me.top.fruit]} ${me.top.count}개`)
   m.open=me.open
   const b=g.bell
   if (b && m.bell!==b.seq) {
    m.bell=b.seq
    const who=b.me?'내가':b.id===owner.id?'주인이':b.name+'님이'
    note(who+(b.ok?` ${fruitNames[b.fruit]} 5개에 먼저 종을 쳐서 카드 획득`:' 종을 잘못 쳐서 벌칙'))
   }
   if (b?.follow?.includes(duck.id) && m.late!==b.seq) {
    m.late=b.seq; note('나도 한발 늦게 종을 쳤어. 벌칙 없음')
   }
  }
  if (me && g.game==='yacht') {
   if (me.turn && g.rolls && m.roll!==g.rollSeq) {
    m.roll=g.rollSeq; note(`내 ${g.rolls}번째 굴리기 ${g.dice.join(' ')}`)
   }
   const held=me.turn?g.dice.filter((_,i)=>g.held[i]).join(' '):''
   if (held && held!==m.held) note('내가 남긴 눈 '+held)
   m.held=held
   if (g.last && m.score!==g.last.seq) {
    m.score=g.last.seq
    const cat=yachtCats.find(c=>c.id===g.last.cat)
    note(`${g.last.me?'내가':g.last.name+'님이'} ${cat.name} 칸에 ${g.last.points}점 기록`)
   }
  }
  if (g.winner && m.phase!=='over') note(`판 종료 · ${g.winner.id===duck.id?'내가':g.winner.name+'님이'} ${g.winner.tie?'공동 ':''}승리`)
  m.phase=g.phase
 }
 function gameLine(duck, owner) {
  const g = boardOf(duck)
  if (g) observeGame(duck, owner, g)
  const m=duck.boardMemory
  const recent=m?.events.length?' · 최근 기록 '+m.events.join(' → '):''
  if (!g) return recent?'지금은 자리에서 일어남 · 직전 게임 '+m.name+recent:''
  const name = p => p.me ? '나' : p.id === owner.id ? '주인' : p.name
  if (g.phase==='over') return g.name+' 종료'+recent
  if (g.phase==='waiting') return `${g.name} 대기 중 · ${g.seated}명 앉음 · 방장 ${g.host?name(g.host):'없음'}`+recent
  if (!g.players.some(p=>p.me)) return g.name+' 진행 중 · 나는 다음 판 대기 중'+recent
  if (g.game === 'yacht' && g.phase === 'playing') {
   const players=g.players.map(p=>`${name(p)} ${p.total}점${p.turn?'←차례':''}${p.out?'(나감)':''}`).join(', ')
   const dice=g.rolls?g.dice.map((n,i)=>g.held[i]?n+'(남김)':n).join(' '):'아직 굴리기 전'
   return `${g.name} ${g.round}/${g.rounds}라운드 · ${players} · 주사위 ${dice} · 남은 굴리기 ${g.rollsLeft}회`+recent
  }
  return `${g.name} 게임 중 · ` + g.players.map(p => `${name(p)} 남은 ${p.closed}장, 낸 ${p.open}장${p.top ? `(위 ${fruitNames[p.top.fruit]}${p.top.count})` : ''}${p.flipping?' 뒤집는 중':p.turn?'←차례':''}${p.out?'(탈락)':''}`).join(', ') + recent
 }
 function remember(duck, me, text) {duck.history.push({me, text}); while (duck.history.length > aiDuck.history) duck.history.shift()}
 // Out loud (a bubble over it, the owner's chat), or, while the owner talks with it 1대1
 // (휴대폰 → AI 오리 → 대화), only in that talk.
 const speak = (duck, text) => {
  const owner = ownerOf(duck)
  if (owner && duck.direct) say(text, {from: duck.name, by: duck.id, to: [owner.id], channel: 'friend', uids: [owner.uid, 'aiduck'], names: {[owner.uid]: owner.name, aiduck: duck.name}})
  else say(text, {from: duck.name, by: duck.id, to:owner?.id??null, bubble: true})
 }
 function ask(duck, owner, heard, time) {
  const now = clock(), today = new Date(now).toISOString().slice(0, 10)
  if (today !== day) {day = today; spentToday = 0}
  if (!brain) {if (time - duck.restNoted > 60000) {duck.restNoted = time; reply(owner, 'AI 오리의 AI가 아직 연결되지 않았어요. 지금은 따라다니기만 해요.')} return}
  if (spentHour(duck.ownerUid, now) >= aiDuck.hourUsd || spentToday >= dailyUsd) {
   if (time - duck.restNoted > 120000) {duck.restNoted = time; speak(duck, '배터리 충전 중이야… 🔋 조금 있다가 다시 얘기하자, 꽥.')}
   return
  }
  duck.asking = true; duck.askReady = time + aiDuck.gapMs
  remember(duck, false, heard)
  const v = view(duck, owner, heard), uid = duck.ownerUid
  Promise.resolve().then(() => brain(v)).then(out => {
   duck.asking = false
   const usd = Number(out?.usd) || 0
   spendOf(uid).push({at: clock(), usd}); spentToday += usd
   if (players.get(duck.token) !== duck || duck.ownerUid !== uid) return
   const line = typeof out?.say === 'string' ? out.say.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, aiDuck.maxSay) : ''
   if (typeof out?.name === 'string' && out.name.trim()) duck.name = out.name.trim().slice(0, aiDuck.maxName)
   if (typeof out?.persona === 'string' && out.persona.trim()) duck.persona = out.persona.trim().slice(0, aiDuck.maxPersona)
   if ((out?.name?.trim() || out?.persona?.trim()) && store) Promise.resolve().then(() => store.save(uid, {name: duck.name, persona: duck.persona})).catch(() => {})
   if (line) {speak(duck, line); remember(duck, true, line)}
   const actions = Array.isArray(out?.actions) ? out.actions.slice(0, aiDuck.actionsAtOnce) : []
   const clean = actions.filter(a => a && typeof a.do === 'string').map(a => ({do: a.do, target: String(a.target ?? '').slice(0, 24), x: Number(a.x) || 0, z: Number(a.z) || 0, item: String(a.item ?? '').slice(0, 24)}))
   if (clean.length) {duck.queue = clean; duck.waitUntil = 0; duck.fresh = true}
   duck.listenUntil = (duck.lastTick ?? 0) + aiDuck.listenMs
  }, () => {
   duck.asking = false
   if (players.get(duck.token) === duck && duck.ownerUid === uid) speak(duck, '삐빅… 통신이 잠깐 끊겼어. 다시 말해 줄래?')
  })
 }

 return {
  // Every tick: each duck follows its owner (or walks home) and sends its input.
  tick(time, dt) {
   for (const duck of ducks) {
    if (players.get(duck.token) !== duck || duck.respawnAt) continue
    duck.lastTick = time
    const owner = ownerOf(duck)
    // The owner went offline: it waits a minute, then goes home.
    if (duck.ownerUid && !owner) {if (!duck.awaySince) duck.awaySince = time; else if (time - duck.awaySince > aiDuck.leaveAfter) reset(duck)}
    else duck.awaySince = 0
    // Back from being knocked out: next to the owner again.
    if (duck.justSpawned) {duck.justSpawned = false; if (owner) follower.warpNear(duck, owner)}
    // A line the owner said while it was still answering (or too soon after): its turn now.
    if (owner && duck.pending && !duck.asking && time >= duck.askReady) {const heard = duck.pending; duck.pending = null; ask(duck, owner, heard, time)}
    if (time - duck.lastInput < 40) continue
    duck.pulse.attack = false
    if (owner) {
     if (!(duck.waitUntil > time)) next(duck, owner, time)
     if (duck.plan.kind === 'stay' || duck.waitUntil > time) stop(duck)
     if (!(duck.waitUntil > time)) move(duck, owner, time, dt)
    } else if (duck.ownerUid) stop(duck)
    else goHome(duck, time, dt)
    const p = duck.pulse
    duck.pulse = {}
    const command = {x: duck.moveX || 0, z: duck.moveZ || 0, yaw: duck.yaw, run: !!duck.running, sequence: ++duck.seq,
     weapon: duck.wantWeapon, tool: duck.wantTool, attack: !!p.attack, jump: !!p.jump, dodge: !!p.dodge, interact: !!p.interact,
     board: false, toolUse: !!p.toolUse, toolHeld: !!p.toolUse, useYaw: p.useYaw ?? duck.yaw}
    if (p.emote) command.emote = p.emote
    if (p.autoDrive !== undefined) command.autoDrive = p.autoDrive
    if (duck.car >= 0) Object.assign(command, {gas: duck.gas || 0, steer: duck.steer || 0})
    else if (p.gas !== undefined || p.steer !== undefined) Object.assign(command, {gas: p.gas ?? 0, steer: p.steer ?? 0})
    if (p.boardStart) command.boardStart = true
    if (p.boardFlip) command.boardFlip = true
    if (p.boardRing) command.boardRing = true
    if (p.boardAct) command.boardAct = p.boardAct
    input(duck.token, command)
   }
  },
  // A line in the chat: the owner talking to their duck? A line starting with its name or
  // "오리", or any line within aiDuck.listenMs of its last answer (so a talk goes on without
  // the name). Other lines cost nothing. direct: said in the 1대1 talk, always for the duck (and
  // it answers there until the owner calls it in the open chat again).
  hear(player, text, time, direct = false) {
   const duck = !player.npc && duckOf(player.uid)
   if (!duck) return
   const plain = text.replace(/\s/g, ''), name = duck.name.replace(/\s/g, '')
   const called = direct || plain.startsWith(name) || /^@?(AI|ai)?오리/.test(plain)
   if (!called && !(duck.listenUntil > time)) return
   duck.direct = direct
   if (duck.asking || time < duck.askReady) {duck.pending = text; return}
   ask(duck, player, text, time)
  },
  // The duck's window (E by it, src/ui/DuckMenu.ts): take a free one along (admins only, for
  // now), or tell yours to follow / wait, or send it home. Only by the duck (or for your own).
  order(player, {no, order} = {}) {
   const duck = Number.isInteger(no) ? ducks[no] : null
   if (!duck || player.npc || player.respawnAt) return
   const mine = !!player.uid && duck.ownerUid === player.uid
   if (order === 'take') {
    if (mine || dist(player, duck) > 6) return
    if (duck.ownerUid) return reply(player, duck.ownerName + '님과 다니는 AI 오리예요.')
    if (!player.uid || !player.admin) return reply(player, 'AI 오리는 지금 관리자만 데려갈 수 있어요.')
    if (duckOf(player.uid)) return reply(player, 'AI 오리는 한 마리만 데려갈 수 있어요.')
    return hire(duck, player)
   }
   if (!mine) return
   if (order === 'follow' || order === 'stay') {duck.plan = {kind: order}; duck.queue = []; duck.waitUntil = 0}
   else if (order === 'release') {reset(duck); reply(player, 'AI 오리를 돌려보냈어요.')}
  },
  // /오리: send your duck home.
  toggle(player) {
   const duck = duckOf(player.uid)
   if (!duck) return reply(player, 'AI 오리는 봇 SHOP(강변 다리 동쪽)에서 E로 데려갈 수 있어요.')
   reset(duck); reply(player, 'AI 오리를 돌려보냈어요.')
  },
  // For the snapshot: which spot, whose duck it is, and whether it is waiting for the brain.
  // used: how much of this hour's budget the owner has used (0..1), for the owner's window.
  viewOf(duck, viewer) {
   const mine = !!viewer.uid && viewer.uid === duck.ownerUid
   return {no: duck.home, owner: duck.ownerName, mine, thinking: !!duck.asking, canTake: !duck.ownerUid && !!viewer.uid && !!viewer.admin && !duckOf(viewer.uid),
    order: duck.plan.kind === 'follow' || duck.plan.kind === 'stay' ? duck.plan.kind : 'busy', used: mine ? Math.min(1, Math.round(spentHour(duck.ownerUid, clock()) / aiDuck.hourUsd * 100) / 100) : 0}
  },
  respawned(duck) {duck.justSpawned = true},
  spentHour: uid => spentHour(uid, clock()),
  duckOf,
 }
}
