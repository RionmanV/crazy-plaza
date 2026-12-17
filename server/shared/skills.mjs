// Skill rules shared by the server (authority) and the client (aim preview + effects).
// Times in ms, distances in world units. A duck equips up to `skillSlots` owned skills and
// casts them with the number keys 1..3.
export const skillSlots = 3
export const skills = {
 carry:{name:'들기',detail:'가까운 플레이어를 3초간 들어 이동합니다. 들고 있을 때 던지기도 가능해요.',damage:0,radius:0,range:2.35,delay:0,cooldown:15000,knock:0,duration:3000},
 toss:{name:'던지기',detail:'들고 있거나 가까이 있는 플레이어를 조준 방향으로 던집니다.',damage:0,radius:0,range:2.5,delay:0,cooldown:10000,knock:53},
 kick:{name:'발차기',detail:'앞쪽 적을 강하게 차서 35 피해를 주고 멀리 밀어냅니다.',damage:35,radius:0,range:2.65,delay:0,cooldown:8000,knock:39},
 swap:{name:'자리 바꾸기',detail:'커서 가까이 있는 상대와 자리를 바꿔요',damage:0,knock:0,delay:0,cooldown:20000,range:13,radius:2,duration:0},
 giant:{name:'거대화',detail:'12초간 몸집 2배 · 근접 피해 20% 증가 · 밀리는 거리 절반',damage:0,knock:0,delay:0,cooldown:45000,range:0,radius:0,duration:12000},
 spring:{name:'회복의 샘',detail:'6초 동안 샘 안의 모든 플레이어가 초당 체력 8을 회복해요',damage:0,knock:0,delay:0,cooldown:30000,range:10,radius:4,duration:6000},

 // A bolt strikes the ground at the cursor after a short warning flash.
 lightning: {name:'라이트닝', detail:'마우스가 가리키는 땅에 번개를 내리쳐요', damage:50, radius:1.9,
  range:13, delay:380, cooldown:6000, knock:12, smash:2},
 // A big wave rises in front of the caster and rolls forward ("휘우우욱"), sweeping up everyone
 // in its path once and carrying them along. radius: half its width; range: how far it rolls.
 wave: {name:'파도', detail:'커다란 파도를 일으켜 앞쪽을 휩쓸고 밀어내요', damage:20, radius:2.9,
  range:23, delay:260, cooldown:12000, knock:24, smash:1, speed:13},
 // A celebration: a rocket whistles up over the aimed spot, bursts with a "팡!" and crackles,
 // and petals flutter down over a circle about the size of the fountain. Hurts nobody.
 firework: {name:'폭죽', detail:'팡! 불꽃놀이를 터뜨리고 축하 꽃잎을 뿌려요', damage:0, radius:2.6,
  range:13, delay:650, cooldown:4000, knock:0, smash:0},
 // 아이스 에이지: a burst of frost round the caster ("빡!") freezes everyone close by solid for a
 // moment: they cannot move, attack or cast. Centred on the caster, so range 0. radius: 2.5x 폭죽.
 iceAge: {name:'아이스 에이지', detail:'몸 주변에 냉기를 터뜨려 가까운 사람들을 1.5초 동안 얼려요', damage:0, radius:6.5,
  range:0, delay:120, cooldown:15000, knock:0, smash:0, freeze:1500},
 // 점멸: a flash of light and the caster is somewhere else, up to range away toward the cursor
 // (1.5x the firework's width). It hops over thin walls and fences when the far side is clear.
 blink: {name:'점멸', detail:'마우스 쪽으로 짧은 거리를 순간이동해요', damage:0, radius:0,
  range:7.8, delay:0, cooldown:12000, knock:0, smash:0},
 haste:{name:'질주',detail:'5초 동안 걷기와 달리기 속도가 35% 빨라져요',damage:0,radius:0,
  range:0,delay:0,cooldown:18000,knock:0,duration:5000,moveMultiplier:1.35},
 stealth: {name:'은신', detail:'5초 동안 몸을 숨겨 희미한 윤곽만 남겨요', damage:0, radius:0,
  range:0, delay:0, cooldown:30000, knock:0, duration:5000}
}
export const skillNames = Object.keys(skills)

// Where a cast at (tx,tz) actually lands: pulled back to the skill's range from the caster.
export function castTarget(skill, x, z, tx, tz) {
 const s = skills[skill]
 if (s && !s.range) return {x, z}
 const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz)
 if (!s || !Number.isFinite(d)) return {x, z}
 const k = d > s.range ? s.range / d : 1
 return {x: x + dx * k, z: z + dz * k}
}
