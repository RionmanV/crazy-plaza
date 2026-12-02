import {clearAt,houseAt,circleBlocked,playerRadius} from './world.mjs'
// Cars face +z at yaw 0, so the driver's left is local +x. The driver sits on the left.
export const carSpawns=[{x:14,z:-3,yaw:Math.PI/2},{x:-14,z:-3,yaw:-Math.PI/2},{x:3,z:-16,yaw:Math.PI}]
// Half width and half length of the body, for players bumping into a car.
export const carSize={w:1.12,l:1.98}
export const carTop=22       // forward top speed
export const carReverse=8    // reverse top speed
const accel=17,brake=30,coast=4.5,turn=2.4
// The body is three overlapping circles along its length for walls and other cars.
const radius=1.1,offsets=[-.88,0,.88]
const circles=(x,z,yaw)=>offsets.map(o=>({x:x+Math.sin(yaw)*o,z:z+Math.cos(yaw)*o}))
export function carBlocked(x,z,yaw,open,others=[]){
 for(const c of circles(x,z,yaw)){
  if(circleBlocked(c.x,c.z,radius,open))return true
  for(const other of others)for(const d of circles(other.x,other.z,other.yaw))
   if(Math.hypot(c.x-d.x,c.z-d.z)<radius*2)return true
 }
 return false
}
export function canReachCar(player,car,doors){
 if(player.y>.4||Math.hypot(car.x-player.x,car.z-player.z)>3.2||houseAt(player.x,player.z)!==houseAt(car.x,car.z))return false
 const steps=Math.max(1,Math.ceil(Math.hypot(car.x-player.x,car.z-player.z)/.1))
 for(let i=0;i<=steps;i++)if(!clearAt(player.x+(car.x-player.x)*i/steps,player.z+(car.z-player.z)*i/steps,doors,0))return false
 return true
}
// Each seat gets out on its own side first.
export function exitCar(car,doors,seat=0){
 const side=seat===1?-Math.PI/2:Math.PI/2
 for(const angle of [side,-side,Math.PI,0]){
  const yaw=car.yaw+angle,away=angle===0||angle===Math.PI?2.6:2
  const x=car.x+Math.sin(yaw)*away,z=car.z+Math.cos(yaw)*away
  if(canReachCar({x,z,y:0},car,doors))return {x,z}
 }
 return null
}
// 0 = driver (left side), 1 = passenger (right side).
export function seatNear(player,car){
 const side=(player.x-car.x)*Math.cos(car.yaw)-(player.z-car.z)*Math.sin(car.yaw)
 return side>=0?0:1
}
// One step of driving. gas: +1 W (accelerate / brake when reversing), -1 S (brake, then reverse).
// steer: +1 D turns right, -1 A turns left. Steering needs the car to roll, and reverses when backing up.
// Returns how hard the car hit something (its speed before the hit), or 0.
export function driveCar(car,gas,steer,dt,open,others=[]){
 let speed=car.speed||0
 if(gas>0)speed=speed<0?Math.min(0,speed+brake*dt):Math.min(carTop,speed+accel*gas*(1-.45*speed/carTop)*dt)
 else if(gas<0)speed=speed>0?Math.max(0,speed-brake*dt):Math.max(-carReverse,speed+accel*.7*gas*dt)
 else speed=Math.sign(speed)*Math.max(0,Math.abs(speed)-coast*dt)
 // Already overlapping something (spawned on top of each other): move freely until clear.
 const stuck=carBlocked(car.x,car.z,car.yaw,open,others)
 const blocked=(x,z,yaw)=>!stuck&&carBlocked(x,z,yaw,open,others)
 const grip=Math.min(1,Math.abs(speed)/4)*Math.sign(speed),rate=turn*(1-.3*Math.abs(speed)/carTop)
 const yaw=car.yaw-steer*rate*grip*dt
 if(!blocked(car.x,car.z,yaw))car.yaw=Math.atan2(Math.sin(yaw),Math.cos(yaw))
 const distance=speed*dt,steps=Math.max(1,Math.ceil(Math.abs(distance)/.25))
 let impact=0
 for(let i=0;i<steps;i++){
  const dx=Math.sin(car.yaw)*distance/steps,dz=Math.cos(car.yaw)*distance/steps
  if(!blocked(car.x+dx,car.z+dz,car.yaw)){car.x+=dx;car.z+=dz;continue}
  impact=Math.abs(speed)
  // Scrape along a wall at a glancing angle, bounce back off a head-on hit.
  if(!blocked(car.x+dx,car.z,car.yaw)&&Math.abs(dx)>Math.abs(dz)*.5){car.x+=dx;speed*=.75}
  else if(!blocked(car.x,car.z+dz,car.yaw)&&Math.abs(dz)>Math.abs(dx)*.5){car.z+=dz;speed*=.75}
  else speed=-speed*.25
  break
 }
 car.speed=speed
 return impact
}
// Where a player standing at (x,z) touches a car's body: the push out of it, or null.
export function carOverlap(x,z,car,margin=0){
 const dx=x-car.x,dz=z-car.z,s=Math.sin(car.yaw),c=Math.cos(car.yaw)
 const along=dx*s+dz*c,side=dx*c-dz*s
 const l=carSize.l+playerRadius+margin,w=carSize.w+playerRadius+margin
 if(Math.abs(along)>=l||Math.abs(side)>=w)return null
 const pushAlong=l-Math.abs(along),pushSide=w-Math.abs(side)
 if(pushAlong<pushSide){const k=Math.sign(along)||1;return {x:s*pushAlong*k,z:c*pushAlong*k}}
 const k=Math.sign(side)||1;return {x:c*pushSide*k,z:-s*pushSide*k}
}
// Players walk around cars instead of through them (unless jumping over the roof line).
export function pushFromCars(position,cars,open){
 if((position.y||0)>1.6)return
 for(const car of cars){
  const push=carOverlap(position.x,position.z,car)
  if(!push)continue
  if(clearAt(position.x+push.x,position.z+push.z,open,position.y||0)){position.x+=push.x;position.z+=push.z}
 }
}
