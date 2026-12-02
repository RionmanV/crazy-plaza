import {clearAt,houseAt} from './world.mjs'
export const carSpawns=[{x:5,z:5},{x:-5,z:5},{x:8,z:8}];
export const carSpeed=24;
export function canReachCar(player,car,doors){
 if(player.y>.4||Math.hypot(car.x-player.x,car.z-player.z)>3||houseAt(player.x,player.z)!==houseAt(car.x,car.z))return false
 const steps=Math.max(1,Math.ceil(Math.hypot(car.x-player.x,car.z-player.z)/.1))
 for(let i=0;i<=steps;i++)if(!clearAt(player.x+(car.x-player.x)*i/steps,player.z+(car.z-player.z)*i/steps,doors,0))return false
 return true
}
export function exitCar(car,doors){
 for(const angle of [Math.PI/2,-Math.PI/2,Math.PI,0]){
  const yaw=car.yaw+angle,x=car.x+Math.sin(yaw)*2,z=car.z+Math.cos(yaw)*2
  if(canReachCar({x,z,y:0},car,doors))return {x,z}
 }
 return null
}

export function seatNear(player,car){
 const side=(player.x-car.x)*Math.cos(car.yaw)-(player.z-car.z)*Math.sin(car.yaw)
 return side>0?1:0
}
export function steerCar(yaw,x,z,dt){
 if(Math.hypot(x,z)<.01)return yaw
 const target=Math.atan2(x,z),angle=Math.atan2(Math.sin(target-yaw),Math.cos(target-yaw))
 return yaw+Math.max(-2.8*dt,Math.min(2.8*dt,angle))
}
