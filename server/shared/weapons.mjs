// Weapon rules shared by the server (authority) and the client (prediction + animation).
// Times are in ms. Each entry of damage/knock is one hit of the combo, in order.
//
// 첫 획득은 0별. 이후 같은 무기를 1개, 2개, 3개 더 얻으면 자동으로 별이 오른다.
export const starThresholds=[1,2,4,7]
export function weaponProgress(copies){
 const stars=copies>=7?3:copies>=4?2:copies>=2?1:0
 return {stars,xp:stars===3?0:Math.max(0,copies-starThresholds[stars]),needed:stars===3?0:stars+1}
}

// Optional per-hit arrays override the single value for that hit of the combo:
//  windups (ms before the hit lands), ranges, arcs (min cos of the angle off the facing direction).
export const compactGuns={
 uzi:{rounds:24,reload:3200},
 glock:{rounds:15,reload:2300}
}
export const isCompactGun=id=>id==='uzi'||id==='glock'
export const toolGun=id=>id==='uziTool'?'uzi':id==='glockTool'?'glock':null
export const weapons = {
 boomerang:{name:'부메랑',damage:[22],knock:[0],windup:0,chain:0,recover:1600,window:0,range:12,arc:.15,maxStars:3,smash:0},
 pickaxe:{name:'곡괭이',damage:[18],knock:[9],windup:200,chain:0,recover:850,window:0,range:2.65,arc:.3,maxStars:3,smash:0},
 pan:{name:'프라이팬',damage:[25],knock:[14],windup:160,chain:0,recover:820,window:0,range:2.8,arc:.15,maxStars:3,smash:0},
 brush:{name:'붓펜',damage:[45],knock:[0],windup:0,chain:0,recover:1900,window:0,range:9,arc:.15,maxStars:3,smash:0},
 rod:{name:'낚싯대',damage:[18],knock:[0],windup:0,chain:0,recover:650,window:0,range:13,arc:.15,maxStars:3,smash:0},

 uzi:{name:'UZI',damage:[4],knock:[0],windup:0,chain:125,recover:125,window:0,range:14,arc:1,maxStars:3,smash:0},
 glock:{name:'글록',damage:[6],knock:[0],windup:0,chain:200,recover:200,window:0,range:18,arc:1,maxStars:3,smash:0},
 rifle:{name:'소총',damage:[18],knock:[0],windup:0,chain:480,recover:480,window:0,range:21,arc:1,maxStars:3,smash:0},
 // AK-47: held down it fires 4 shots a second; after a magazine (ak47Magazine) it reloads.
 ak47:{name:'AK-47',damage:[10],knock:[0],windup:0,chain:250,recover:250,window:0,range:26,arc:1,maxStars:3,smash:0},
 // 활: hold the left button to draw (bow.draw by stars), let go when fully drawn to loose an arrow.
 bow:{name:'활',damage:[32],knock:[0],windup:0,chain:0,recover:0,window:0,range:32,arc:1,maxStars:3,smash:0},
 repulsor:{name:"리펄서",damage:[25],knock:[0],windup:0,chain:800,recover:800,window:0,range:28,arc:1,maxStars:3,smash:0},
 roller:{name:"페인트 롤러",damage:[0],knock:[0],windup:0,chain:0,recover:0,window:0,range:0,arc:1,maxStars:3,smash:0},
 fist: {name:'주먹', damage:[13,13,13], knock:[8,16,26], windup:110, chain:280, recover:560, window:650,
  range:2.35, arc:.43, maxStars:3, smash:0},
 hammer: {name:'망치', damage:[25,25,30], knock:[34,34,39], windup:300, chain:600, recover:1120, window:1700,
  range:3.3, arc:-.2, maxStars:3, smash:1},
 toy_hammer: {name:'뿅망치', damage:[1,1], knock:[40,40], windup:300, chain:600, recover:1120, window:1700,
  range:3.3, arc:-.2, maxStars:3, smash:1},
 baseball_bat:{name:'야구 방망이',damage:[14,14,14],knock:[15,19,22],windup:130,windups:[130,90,130,55],
  chain:350,recover:1120,window:720,range:3.65,arc:-.2,maxStars:3,smash:1},
 // 경찰봉: the 시민봇's stick (and any duck given one): a quick chop from overhead, two in a row at 1★.
 baton: {name:'경찰봉', damage:[22,22,24], knock:[7,12,16], windup:110, chain:420, recover:760, window:800,
  range:2.8, arc:.3, maxStars:3, smash:0},
 katana: {name:'칼', damage:[15,15,20], knock:[0,0,0], windup:80, windups:[80,80,300], chain:250, recover:670, window:650,
  range:2.9, arc:.15, ranges:[2.9,2.9,3.5], arcs:[.15,.15,.62], maxStars:3, smash:1}
}
export const weaponNames = Object.keys(weapons)
export const rifleMuzzle={side:.096,forward:.90,height:.77}
// Guns: aimed with the mouse, the shot flying from the muzzle (server/game/repulsor.mjs rifle).
export const isGun=weapon=>isCompactGun(weapon)||weapon==='rifle'||weapon==='ak47'
// Firing a gun slows its holder: 30% slower for a moment after each shot (server and screen alike).
export const gunSlow={factor:.7,ms:450}
// The AK-47's magazine: 30 rounds, then 5 seconds to reload.
export const ak47Magazine={rounds:30,reload:5000}
// 활: ms to draw fully at 0★ / 1★; letting go earlier lowers the bow without a shot. The arrow
// flies straight (toward the aim, up and down too in the 3D view) at speed m/s for range m.
export const bow={draw:[1000,750,500],speed:36,range:32,radius:.5,recover:250,height:.92,slack:90}
export const bowDraw=stars=>bow.draw[Math.max(0,Math.min(bow.draw.length-1,stars|0))]
export const baseballCharge={hold:220,max:3000}
export const baseballPower=elapsed=>Math.max(0,Math.min(1,(elapsed-baseballCharge.hold)/(baseballCharge.max-baseballCharge.hold)))
export const isHammer = weapon => weapon==='hammer'||weapon==='toy_hammer'
export const katanaFlurry = [
 {at:38,damage:3},{at:113,damage:3},{at:188,damage:3},{at:263,damage:3},{at:300,damage:8}
]
// Every account starts with these; others (the katana) are owned per account.
export const starterWeapons = ['fist','hammer']

// Per-hit values (fall back to the weapon's single value).
export const windupFor = (weapon, hit) => { const w = weapons[weapon] || weapons.fist; return w.windups?.[hit] ?? w.windup }
export const rangeFor = (weapon, hit) => { const w = weapons[weapon] || weapons.fist; return w.ranges?.[hit] ?? w.range }
export const arcFor = (weapon, hit) => { const w = weapons[weapon] || weapons.fist; return w.arcs?.[hit] ?? w.arc }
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
 if(weapon==='katana'&&combo===0&&state.combo+1<hits&&time-state.lastAttackAt<w.window+200)return -1
 if(weapon==='baseball_bat'&&combo===0&&state.combo+1<hits&&time-state.lastAttackAt<w.recover)return -1
 state.combo = combo
 state.lastAttackAt = time
 state.attackReady = time + (combo + 1 < hits ? w.chain : w.recover)
 return combo
}

export function magazine(id,stars=0){
 if(!stars)return id==='ak47'?ak47Magazine:compactGuns[id]
 const top=stars>=3,fast=stars>=2
 if(id==='ak47')return {rounds:top?45:40,reload:fast?4000:5000}
 if(id==='uzi')return {rounds:top?36:30,reload:fast?2800:3200}
 return {rounds:top?21:18,reload:fast?1900:2300}
}
export const holdMelee=(id,stars)=>stars>=3&&(id==='baseball_bat'||isHammer(id))
