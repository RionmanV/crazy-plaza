import {vehicles} from './cars.mjs'
import {clearAt,fall,groundAt,grounded,houseAt,obstacles,playerRadius} from './world.mjs'
import {insideMap} from './map-layout.mjs'

export const flightLimit=7.5
export const bambooCapacity=20
export function bambooCharge(state,mode,dt){
 const flying=state.flying&&mode==='bamboo'
 const charge=state.bambooCharge??bambooCapacity
 state.bambooCharge=Math.max(0,Math.min(bambooCapacity,charge+(flying?-dt:dt*.1)))
 if(flying&&state.bambooCharge===0){state.flying=false;state.thrust=0;state.tap=-Infinity}
}
const tallest=Math.max(14,...obstacles.map(o=>o.top??0))
export const flightProfiles={
 bamboo:{limit:flightLimit,speed:10.5,boostSpeed:10.5,vertical:4},
 iron:{limit:Math.max(88,tallest+20),speed:12,boostSpeed:vehicles.bike.top*1.5,vertical:23},
}
export function flightMode(tool,clothing){
 return clothing?.top==='ironSuit'?'iron':tool==='bamboo'?'bamboo':null
}
const roofHeight=5.4
const doubleTap=260

export function flightTap(state,time){
 if(state.flying&&time-state.tap<=doubleTap){
  state.flying=false
  state.thrust=0
  state.tap=-Infinity
  return
 }
 if(!state.flying)state.thrust=0
 state.flying=true
 state.tap=time
 state.vy=0
}

export function flightClear(x,z,y,open){
 if(y<roofHeight)return clearAt(x,z,open,y)
 if(!insideMap(x,z,playerRadius))return false
 if(y>=tallest)return true
 return !obstacles.some(o=>{
  if(o.house!==undefined||y>=(o.top??14)-.001||o.bottom!==undefined&&y+1.3<=o.bottom+.001)return false
  if(open?.knocked?.has(o.prop))return false
    const dx=x-o.x,dz=z-o.z
  if('r' in o)return Math.hypot(dx,dz)<o.r+playerRadius
  const side=o.yaw?dx*Math.cos(o.yaw)-dz*Math.sin(o.yaw):dx
  const along=o.yaw?dx*Math.sin(o.yaw)+dz*Math.cos(o.yaw):dz
  return Math.hypot(Math.max(0,Math.abs(side)-o.w),Math.max(0,Math.abs(along)-o.d))<playerRadius
 })
}

export function flightGrounded(state,open){
 return grounded(state,open)||state.vy<=0&&state.y===roofHeight&&houseAt(state.x,state.z)>=0
}
export function canToggleFlight(state,mode,open){
 return !!mode&&(state.flying||(mode!=='bamboo'||(state.bambooCharge??bambooCapacity)>=.25)&&state.y<=flightProfiles[mode].limit&&!flightGrounded(state,open)&&(state.vy>0||state.y>.15))
}

export function flightStep(state,x,z,up,down,time,dt,open,mode='bamboo',run=false){
 const profile=flightProfiles[mode]
 const boosting=mode==='iron'&&run&&Math.hypot(x,z)>.01
 const thrust=state.thrust??0
 state.thrust=thrust+((boosting?1:0)-thrust)*(1-Math.exp(-(boosting?5.4:7.6)*dt))
 if(state.thrust<.001)state.thrust=0
 const speed=profile.speed+(profile.boostSpeed-profile.speed)*state.thrust
 const oldX=state.x,oldZ=state.z
 x*=speed*dt;z*=speed*dt
 const steps=Math.max(1,Math.ceil(Math.hypot(x,z)/.2))
 for(let i=0;i<steps;i++){
  if(flightClear(state.x+x/steps,state.z,state.y,open))state.x+=x/steps
  if(flightClear(state.x,state.z+z/steps,state.y,open))state.z+=z/steps
 }
 const dy=down?-profile.vertical*dt:up&&time-state.tap>=180?profile.vertical*dt:0
 const roof=state.y>=roofHeight&&houseAt(state.x,state.z)>=0?roofHeight:groundAt(state.x,state.z,state.y,open)
 const next=Math.max(roof,Math.min(Math.max(profile.limit,state.y),state.y+dy))
 const verticalSteps=Math.max(1,Math.ceil(Math.abs(next-state.y)/.28))
 const increment=(next-state.y)/verticalSteps
 for(let i=0;dy&&i<verticalSteps;i++){
  const y=state.y+increment
  if(!flightClear(state.x,state.z,y,open))break
  state.y=i===verticalSteps-1?next:y
 }
 state.vy=0
 if(down&&state.y<=roof+.001){state.flying=false;state.tap=-Infinity;state.thrust=0}
 const dx=state.x-oldX,dz=state.z-oldZ
 if(boosting&&state.flying&&Math.hypot(dx,dz)>1e-6)return Math.atan2(dx,dz)
}

export function fallFromFlight(state,dt,open,diveHeld=false,umbrella=false){
 if(umbrella&&!state.swimming&&state.vy< -2.2)state.vy=-2.2
 if(state.y>=roofHeight&&houseAt(state.x,state.z)>=0&&state.vy<=0){
  fall(state,dt,open)
  if(state.y<=roofHeight){state.y=roofHeight;state.vy=0;state.bounced=false}
 }else fall(state,dt,open,diveHeld)
}
