export const apparel={
 straw:{slot:'hat',name:'밀짚모자',icon:'👒',stats:{defense:10,health:30}},
 ironHelmet:{slot:'hat',name:'아이언맨 헬멧',icon:'🤖',detail:'자비스 · 다른 플레이어의 체력과 화면 밖 방향 표시',stats:{defense:30,health:100}},
 ironSuit:{slot:'top',name:'아이언맨 슈트',icon:'🦾',detail:'점프 후 Space로 비행, 길게 상승 · Ctrl 하강 · Shift로 전진 가속 · Space 두 번으로 종료',stats:{defense:30,health:200}},
 leather:{slot:'top',name:'가죽 재킷',icon:'🧥',stats:{defense:10,health:40}},
}

export function normalizeApparel(value){
 const at=slot=>{
  const id=value?.[slot]
  return typeof id==='string'&&Object.hasOwn(apparel,id)&&apparel[id].slot===slot?id:null
 }
 return {hat:at('hat'),top:at('top')}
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
