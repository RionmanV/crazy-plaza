export const paintLife=6500
export const paintRadius=1.05
export const paintLimit=320
export const hookRange=12
export const hookCooldown=4500
export const tools={bamboo:{name:'대나무헬리콥터',detail:'공중에서 Space로 호버링 · Space 길게 상승 · Ctrl 하강 · Space 두 번으로 비행 해제.'},hook:{name:'블츠손',detail:'우클릭으로 손을 뻗어 처음 맞은 상대를 끌어옵니다. 재사용 4.5초.'}}

export function rollStep(state,gas,steer,dt){
 state.yaw-=steer*2.5*dt
 state.speed+=(gas*10-state.speed)*(1-Math.exp(-8*dt))
 return {x:Math.sin(state.yaw)*state.speed*dt,z:Math.cos(state.yaw)*state.speed*dt}
}
export function paintStep(state,patches,id,x,z,dt){
 const slippery=patches.some(p=>p.owner!==id&&Math.hypot(state.x-p.x,state.z-p.z)<paintRadius)
 const blend=slippery?1-Math.exp(-2.5*dt):1
 state.slipX+=(x-state.slipX)*blend
 state.slipZ+=(z-state.slipZ)*blend
 return {x:state.slipX*dt,z:state.slipZ*dt}
}
