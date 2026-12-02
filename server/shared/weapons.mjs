// Weapon rules shared by the server (authority) and the client (prediction + animation).
// Times are in ms. Each entry of damage/knock is one hit of the combo, in order.
//
// Stars (★) unlock longer combos: a weapon starts at 0★ and merging two copies adds a star.
//  fist:   0★ jab · 1★ one-two · 2★ one-two-three
//  hammer: 0★ one sweep · 1★ two sweeps (2★ not designed yet, so it caps at 1★)
//  katana: 0★ diagonal slash · 1★ second slash crossing it (an X) · 2★ flurry of stabs ending in a lunge
//
// Optional per-hit arrays override the single value for that hit of the combo:
//  windups (ms before the hit lands), ranges, arcs (min cos of the angle off the facing direction).
export const weapons = {
 roller:{name:"페인트 롤러",damage:[0],knock:[0],windup:0,chain:0,recover:0,window:0,range:0,arc:1,maxStars:0,smash:0},
 fist: {name:'주먹', damage:[15,15,22], knock:[8,16,26], windup:110, chain:280, recover:520, window:650,
  range:2.35, arc:.43, maxStars:2, smash:0},
 hammer: {name:'뿅망치', damage:[25,25], knock:[34,34], windup:300, chain:720, recover:1080, window:1700,
  range:3.3, arc:-.2, maxStars:1, smash:1},
 katana: {name:'카타나', damage:[15,15,20], knock:[10,12,18], windup:80, windups:[80,80,300], chain:250, recover:470, window:650,
  range:2.9, arc:.15, ranges:[2.9,2.9,3.5], arcs:[.15,.15,.62], maxStars:2, smash:1}
}
export const weaponNames = Object.keys(weapons)
// Every account starts with these; others (the katana) are owned per account.
export const starterWeapons = ['fist','hammer']

// Per-hit values (fall back to the weapon's single value).
export const windupFor = (weapon, hit) => { const w = weapons[weapon] || weapons.fist; return w.windups?.[hit] ?? w.windup }
export const rangeFor = (weapon, hit) => { const w = weapons[weapon] || weapons.fist; return w.ranges?.[hit] ?? w.range }
export const arcFor = (weapon, hit) => { const w = weapons[weapon] || weapons.fist; return w.arcs?.[hit] ?? w.arc }
// Copies needed to add one star (two copies merge into one stronger weapon).
export const copiesPerStar = 2

// How many hits the combo has at a star level.
export function comboHits(weapon, stars = 0) {
 const w = weapons[weapon] || weapons.fist
 return Math.min(w.damage.length, 1 + Math.max(0, Math.min(w.maxStars, stars | 0)))
}

// Decide whether an attack can start now and which hit of the combo it is.
// state: {attackReady, lastAttackAt, combo}. Mutates state; returns the hit index or -1.
// slack lets the server accept a press that arrives a little early because of network jitter.
export function startAttack(state, weapon, time, slack = 0, stars = 0) {
 const w = weapons[weapon] || weapons.fist
 if (time + slack < state.attackReady) return -1
 const hits = comboHits(weapon, stars)
 const combo = state.combo + 1 < hits && time - state.lastAttackAt <= w.window ? state.combo + 1 : 0
 state.combo = combo
 state.lastAttackAt = time
 state.attackReady = time + (combo + 1 < hits ? w.chain : w.recover)
 return combo
}
