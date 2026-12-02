// Skill rules shared by the server (authority) and the client (aim preview + effects).
// Times in ms, distances in world units. A duck equips up to `skillSlots` owned skills and
// casts them with the number keys 1..3.
export const skillSlots = 3
export const skills = {
 // A bolt strikes the ground at the cursor after a short warning flash.
 lightning: {name:'라이트닝', detail:'마우스가 가리키는 땅에 번개를 내리쳐요', damage:50, radius:1.9,
  range:13, delay:380, cooldown:6000, knock:12, smash:2},
 // A big wave rises in front of the caster and rolls forward ("휘우우욱"), sweeping up everyone
 // in its path once and carrying them along. radius: half its width; range: how far it rolls.
 wave: {name:'파도', detail:'커다란 파도를 일으켜 앞쪽을 휩쓸고 밀어내요', damage:20, radius:2.6,
  range:15, delay:260, cooldown:12000, knock:24, smash:1, speed:13},
 // A celebration: a rocket whistles up over the aimed spot, bursts with a "팡!" and crackles,
 // and petals flutter down over a circle about the size of the fountain. Hurts nobody.
 firework: {name:'폭죽', detail:'팡! 불꽃놀이를 터뜨리고 축하 꽃잎을 뿌려요', damage:0, radius:2.6,
  range:13, delay:650, cooldown:4000, knock:0, smash:0}
}
export const skillNames = Object.keys(skills)

// Where a cast at (tx,tz) actually lands: pulled back to the skill's range from the caster.
export function castTarget(skill, x, z, tx, tz) {
 const s = skills[skill]
 const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz)
 if (!s || !Number.isFinite(d)) return {x, z}
 const k = d > s.range ? s.range / d : 1
 return {x: x + dx * k, z: z + dz * k}
}
