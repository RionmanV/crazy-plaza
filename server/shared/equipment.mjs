export const paintLife=6500
export const paintRadius=1.05
export const paintLimit=320
export const hookRange=12
export const hookCooldown=4500
export const tools={
 umbrella:{name:'우산',detail:'공중에서 우클릭을 누르고 있으면 우산을 펼쳐 천천히 내려와요.'},
 bell:{name:'오리 소환벨',detail:'우클릭으로 친구를 골라 초대해요. 20초 안에 수락하면 내 옆으로 이동해요. 재사용 30초.'},

 uziTool:{name:'보조 UZI',detail:'우클릭 연사 · 피해 4 · 14m · 24발 후 3.2초 재장전. 차량에서도 주무기와 동시에 사용해요.'},
 glockTool:{name:'보조 글록',detail:'우클릭 연사 · 피해 6 · 18m · 15발 후 2.3초 재장전. 차량에서도 주무기와 동시에 사용해요.'},
 bamboo:{name:'대나무헬리콥터',detail:'공중에서 Space로 호버링 · Space 길게 상승 · Ctrl 하강 · Space 두 번으로 비행 해제. 최대 20초 비행, 비행하지 않을 때 10초마다 1초 충전.'},hook:{name:'블츠손',detail:'우클릭으로 손을 뻗어 처음 맞은 상대를 끌어옵니다. 재사용 4.5초.'},arrow:{name:'욘두 화살',detail:'곁에 떠다니다 상대를 우클릭하면 휘어지며 끝까지 추적해 관통합니다. 피해 40 · 맞히면 재사용 15초 · 빈 곳 우클릭(꾹 누르면 조종)으로 날려 보내기는 피해 없이 언제든.'},
 rewind:{name:'되감기 시계',detail:'사용할 수 있을 때 하늘색 윤곽에 3초 전 모습이 보여요. 우클릭하면 그 자리로 돌아가고, 그때 체력이 더 높았다면 회복해요. 재사용 12초.'},
 decoy:{name:'분신 인형',detail:'우클릭하면 그 자리에 나와 똑같이 생긴 가짜 오리(이름표까지 같음)를 세웁니다. 맞으면 "펑!" 하고 색종이로 터져요. 20초 유지 · 재사용 8초.'},
 magnet:{name:'자석 장갑',detail:'우클릭을 꾹 누르면 주변 오리와 집 안 가구를 끌어당기고(최대 3초), 놓으면 한꺼번에 바깥으로 튕겨 냅니다. 재사용 7초.'},
 banana:{name:'바나나 껍질',detail:'우클릭하면 발밑에 껍질을 떨어뜨립니다. 밟은 오리는 쭉 미끄러져 넘어져요. 최대 5개 · 90초 뒤 사라짐.'},
 portal:{name:'포탈건',detail:'우클릭으로 겨눈 땅이나 벽에 파란 포탈, 다음엔 주황 포탈을 번갈아 쏩니다. 두 포탈이 다 있으면 한쪽으로 들어가 다른 쪽으로 나와요. 들어갈 때 빠르기 그대로 튀어나옵니다.'}}
// 장난감 도구 (server/game/gadgets.mjs). ms for times, m for distances, m/s for speeds.
export const gadgets={
 rewind:{back:3000,keep:3600,every:100,cooldown:12000},
 decoy:{life:20000,cooldown:8000},
 magnet:{range:9,pull:6.5,hold:3000,blast:15,blastRange:6,lift:5,cooldown:7000},
 banana:{max:5,life:90000,radius:.6,slip:15,spin:900,safe:1500,cooldown:400},
 portal:{range:45,gap:600,width:.7,height:1.05,floorRadius:.7,minOut:6,maxOut:24,cooldown:350},
}

export function rollStep(state,gas,steer,dt,stars=0){
 state.yaw-=steer*2.5*dt
 state.speed+=(gas*(stars>=3?12:stars>=2?11:10)-state.speed)*(1-Math.exp(-8*dt))
 return {x:Math.sin(state.yaw)*state.speed*dt,z:Math.cos(state.yaw)*state.speed*dt}
}
export function paintStep(state,patches,id,x,z,dt){
 const slippery=patches.some(p=>p.owner!==id&&Math.hypot(state.x-p.x,state.z-p.z)<(p.radius??paintRadius))
 const blend=slippery?1-Math.exp(-2.5*dt):1
 state.slipX+=(x-state.slipX)*blend
 state.slipZ+=(z-state.slipZ)*blend
 return {x:state.slipX*dt,z:state.slipZ*dt}
}
