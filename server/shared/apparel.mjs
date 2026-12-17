import {cosmeticStats} from './clothingBalance.mjs'
import {fashion} from './fashion.mjs'

export const apparel={
 straw:{slot:'hat',name:'밀짚모자',icon:'👒',stats:cosmeticStats('straw')},
 ironHelmet:{slot:'hat',name:'아이언맨 헬멧',icon:'🤖',detail:'자비스 · 다른 플레이어의 체력과 화면 밖 방향 · 내 속도 · M 지도 좌클릭으로 핑(화면 끝에 방향 표시)',stats:{defense:30,health:100}},
 ironSuit:{slot:'top',name:'아이언맨 슈트',icon:'🦾',detail:'점프 후 Space로 비행, 길게 상승 · Ctrl 하강 · Shift+WASD로 이동 방향을 보며 가속 · Space 두 번으로 종료',stats:{defense:30,health:200}},
 leather:{slot:'top',name:'가죽 재킷',icon:'🧥',stats:cosmeticStats('leather')},
 jetHelmet:{slot:'hat',name:'제트러너 헬멧',icon:'🔹',detail:'슈트와 함께 장착하면 고속 이동과 회전 공 모드를 쓸 수 있어요.',stats:{defense:15,health:100}},
 jetSuit:{slot:'top',name:'제트러너 슈트',icon:'⚡',detail:'세트 효과 · 걷기 2배 · 달리기 5배 · Ctrl로 회전 공 전환(2초). 공 모드에서 높이 뛰고 상대와 부딪히면 피해 20.',stats:{defense:15,health:100}},
 padding:{slot:'top',name:'패딩',icon:'🧥',detail:'도톰한 남색 누빔에 눈산 패치와 귤색 지퍼를 달았어요.',stats:cosmeticStats('padding')},
 santaHat:{slot:'hat',name:'산타 모자',icon:'🎅',stats:cosmeticStats('santaHat')},
 santaSuit:{slot:'top',name:'산타 복장',icon:'🎅',stats:cosmeticStats('santaSuit')},
 sunglasses:{slot:'face',name:'선글라스',icon:'🕶️',stats:cosmeticStats('sunglasses')},
 roundGlasses:{slot:'face',name:'동그란 통안경',icon:'👓',stats:cosmeticStats('roundGlasses')},
 aiGlasses:{slot:'face',name:'AI 안경',icon:'🥽',detail:'AI 비서 · 150m 안의 플레이어 체력과 화면 밖 방향 · 내 속도 · M 지도 좌클릭으로 핑(화면 끝에 방향 표시)',stats:cosmeticStats('aiGlasses')},
 scarf:{slot:'neck',name:'목도리',icon:'🧣',stats:cosmeticStats('scarf')},
 furCoat:{slot:'top',name:'모피 코트',icon:'🧥',stats:cosmeticStats('furCoat')},
 headset:{slot:'hat',name:'헤드셋',icon:'🎧',stats:cosmeticStats('headset')},
 ...fashion,
}
// Every place something can be worn. Hats, glasses and scarves sit on separate mounts but share
// one 모자 칸: only one of them is worn at a time (the bag lists them all under 모자).
export const apparelSlots=['hat','top','face','neck']
export const headSlots=['hat','face','neck']
export const bagSlot=id=>headSlots.includes(apparel[id]?.slot)?'hat':apparel[id]?.slot
export const hasJetSet=clothing=>clothing?.hat==='jetHelmet'&&clothing?.top==='jetSuit'
export const jetSet={walk:2,run:5,jump:1.45,toggleCooldown:2000,hitCooldown:700,damage:20}

export function normalizeApparel(value){
 const at=slot=>{
  const id=value?.[slot]
  return typeof id==='string'&&Object.hasOwn(apparel,id)&&apparel[id].slot===slot?id:null
 }
 const hat=at('hat'),face=hat?null:at('face'),neck=hat||face?null:at('neck')
 return {hat,top:at('top'),face,neck}
}
export function apparelStats(loadout){
 const stats={defense:0,health:0}
 for(const id of Object.values(normalizeApparel(loadout))){
  if(!id)continue
  for(const [key,value] of Object.entries(apparel[id].stats))stats[key]=(stats[key]??0)+value
 }
 return stats
}
export function damageAfterDefense(damage,defense){
 return damage*(100-Math.max(0,Math.min(100,defense)))/100
}
