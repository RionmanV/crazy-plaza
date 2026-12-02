// Weapon rules shared by the server (authority) and the client (prediction + animation).
// Times are in ms. Each entry of damage/knock is one hit of the combo, in order.
//
// Stars (★) unlock longer combos: a weapon starts at 0★ and merging two copies adds a star.
//  fist:   0★ jab · 1★ one-two · 2★ one-two-three
//  hammer: 0★ one sweep · 1★ two sweeps (2★ not designed yet, so it caps at 1★)
export const weapons = {
 fist: {name:'주먹', damage:[15,15,22], knock:[8,16,26], windup:110, chain:280, recover:520, window:650,
  range:2.35, arc:.43, maxStars:2},
 hammer: {name:'뿅망치', damage:[25,25], knock:[34,34], windup:300, chain:720, recover:1080, window:1700,
  range:3.3, arc:-.2, maxStars:1}
}
export const weaponNames = Object.keys(weapons)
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
