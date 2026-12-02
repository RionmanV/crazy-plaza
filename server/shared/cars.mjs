import {clearAt,houseAt,circleBlocked,playerRadius} from './world.mjs'
// Vehicles face +z at yaw 0, so the driver's left is local +x. The driver sits on the left.
// w/l: half width and half length of the body (players bump into this box).
// The body is overlapping circles along its length for walls and other vehicles.
// mass decides who flies further when two vehicles bump: a bike (1) bounces off a car (3).
export const vehicles={
 car:{w:1.12,l:1.98,radius:1.1,offsets:[-.88,0,.88],seats:2,mass:3,top:22,reverse:8,accel:17,brake:30,coast:4.5,turn:2.4},
 bike:{w:.42,l:1.05,radius:.5,offsets:[-.55,.55],seats:1,mass:1,top:27,reverse:5,accel:24,brake:34,coast:5,turn:3.3}
}
export const carSpawns=[
 {kind:'car',x:14,z:-3,yaw:Math.PI/2},{kind:'car',x:-14,z:-3,yaw:-Math.PI/2},{kind:'car',x:3,z:-16,yaw:Math.PI},
 {kind:'bike',x:-3,z:-16,yaw:Math.PI}
]
export const specOf=car=>vehicles[car.kind]??vehicles.car
// Bumper-car bounce: how much speed survives a bump, the least bounce even a gentle tap
// gets, and how fast the sideways shove fades.
const bounciness=.9,minBounce=6,slideFade=2.2
const circles=(spec,x,z,yaw)=>spec.offsets.map(o=>({x:x+Math.sin(yaw)*o,z:z+Math.cos(yaw)*o}))
// Walls and scenery only; other vehicles are handled by bumpVehicles.
export function carBlocked(car,x=car.x,z=car.z,yaw=car.yaw,open){
 const spec=specOf(car)
 return circles(spec,x,z,yaw).some(c=>circleBlocked(c.x,c.z,spec.radius,open))
}
export function canReachCar(player,car,doors){
 if(player.y>.4||Math.hypot(car.x-player.x,car.z-player.z)>3.2||houseAt(player.x,player.z)!==houseAt(car.x,car.z))return false
 const steps=Math.max(1,Math.ceil(Math.hypot(car.x-player.x,car.z-player.z)/.1))
 for(let i=0;i<=steps;i++)if(!clearAt(player.x+(car.x-player.x)*i/steps,player.z+(car.z-player.z)*i/steps,doors,0))return false
 return true
}
// Each seat gets out on its own side first.
export function exitCar(car,doors,seat=0){
 const spec=specOf(car),side=seat===1?-Math.PI/2:Math.PI/2
 for(const angle of [side,-side,Math.PI,0]){
  const yaw=car.yaw+angle,away=angle===0||angle===Math.PI?spec.l+.62:spec.w+.88
  const x=car.x+Math.sin(yaw)*away,z=car.z+Math.cos(yaw)*away
  if(canReachCar({x,z,y:0},car,doors))return {x,z}
 }
 return null
}
// 0 = driver (left side), 1 = passenger (right side). A bike has only the driver's seat.
export function seatNear(player,car){
 if(specOf(car).seats<2)return 0
 const side=(player.x-car.x)*Math.cos(car.yaw)-(player.z-car.z)*Math.sin(car.yaw)
 return side>=0?0:1
}
// Velocity on the ground: driven speed along the heading plus the sideways shove from bumps.
export const velocityOf=car=>({x:Math.sin(car.yaw)*(car.speed||0)+(car.vx||0),z:Math.cos(car.yaw)*(car.speed||0)+(car.vz||0)})
// One step of driving. gas: +1 W (accelerate / brake when reversing), -1 S (brake, then reverse).
// steer: +1 D turns right, -1 A turns left. Steering needs the vehicle to roll, and reverses when backing up.
// Returns how hard it hit a wall (its speed before the hit), or 0.
export function driveCar(car,gas,steer,dt,open){
 const spec=specOf(car)
 let speed=car.speed||0,vx=car.vx||0,vz=car.vz||0
 if(gas>0)speed=speed<0?Math.min(0,speed+spec.brake*dt):Math.min(spec.top,speed+spec.accel*gas*(1-.45*speed/spec.top)*dt)
 else if(gas<0)speed=speed>0?Math.max(0,speed-spec.brake*dt):Math.max(-spec.reverse,speed+spec.accel*.7*gas*dt)
 else speed=Math.sign(speed)*Math.max(0,Math.abs(speed)-spec.coast*dt)
 const fade=Math.exp(-slideFade*dt);vx*=fade;vz*=fade
 if(Math.hypot(vx,vz)<.05)vx=vz=0
 // Already overlapping something (spawned or bumped into it): move freely until clear.
 const stuck=carBlocked(car,car.x,car.z,car.yaw,open)
 const blocked=(x,z,yaw)=>!stuck&&carBlocked(car,x,z,yaw,open)
 const grip=Math.min(1,Math.abs(speed)/4)*Math.sign(speed),rate=spec.turn*(1-.3*Math.abs(speed)/spec.top)
 const yaw=car.yaw-steer*rate*grip*dt
 if(!blocked(car.x,car.z,yaw))car.yaw=Math.atan2(Math.sin(yaw),Math.cos(yaw))
 const mx=(Math.sin(car.yaw)*speed+vx)*dt,mz=(Math.cos(car.yaw)*speed+vz)*dt
 const steps=Math.max(1,Math.ceil(Math.hypot(mx,mz)/.25))
 let impact=0
 for(let i=0;i<steps;i++){
  const dx=mx/steps,dz=mz/steps
  if(!blocked(car.x+dx,car.z+dz,car.yaw)){car.x+=dx;car.z+=dz;continue}
  impact=Math.max(Math.abs(speed),Math.hypot(vx,vz))
  // Scrape along a wall at a glancing angle, bounce back off a head-on hit.
  if(!blocked(car.x+dx,car.z,car.yaw)&&Math.abs(dx)>Math.abs(dz)*.5){car.x+=dx;speed*=.75;vz*=-.4}
  else if(!blocked(car.x,car.z+dz,car.yaw)&&Math.abs(dz)>Math.abs(dx)*.5){car.z+=dz;speed*=.75;vx*=-.4}
  else{speed=-speed*.25;vx*=-.4;vz*=-.4}
  break
 }
 Object.assign(car,{speed,vx,vz})
 return impact
}
// Vehicles that touch bounce off each other like bumper cars, parked ones too.
// The push is shared by mass. Each vehicle passed in is moved; to only move some of them
// (a client predicting its own car), pass copies of the others.
// Returns the pairs that bumped, as [i,j,strength].
export function bumpVehicles(cars,open){
 const bumps=[]
 for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++){
  const a=cars[i],b=cars[j],sa=specOf(a),sb=specOf(b)
  if(Math.hypot(a.x-b.x,a.z-b.z)>sa.l+sb.l+sa.radius+sb.radius)continue
  let depth=0,nx=0,nz=0
  for(const p of circles(sa,a.x,a.z,a.yaw))for(const q of circles(sb,b.x,b.z,b.yaw)){
   const dx=p.x-q.x,dz=p.z-q.z,d=Math.hypot(dx,dz),overlap=sa.radius+sb.radius-d
   if(overlap>depth){depth=overlap;nx=d>.001?dx/d:1;nz=d>.001?dz/d:0}
  }
  if(depth<=0)continue
  // Separate them, the lighter one moving more (a wall behind one makes the other move instead).
  const ia=1/sa.mass,ib=1/sb.mass,share=ia/(ia+ib)
  let moveA=depth*share,moveB=depth*(1-share)
  if(carBlocked(a,a.x+nx*moveA,a.z+nz*moveA,a.yaw,open)){moveB+=moveA;moveA=0}
  else if(carBlocked(b,b.x-nx*moveB,b.z-nz*moveB,b.yaw,open)){moveA+=moveB;moveB=0}
  a.x+=nx*moveA;a.z+=nz*moveA;b.x-=nx*moveB;b.z-=nz*moveB
  // Bounce: closing speed along the contact normal comes back out, at least minBounce.
  const va=velocityOf(a),vb=velocityOf(b),closing=(va.x-vb.x)*nx+(va.z-vb.z)*nz
  if(closing>-.3)continue
  const impulse=Math.max(-(1+bounciness)*closing,minBounce)/(ia+ib)
  push(a,nx*impulse*ia,nz*impulse*ia);push(b,-nx*impulse*ib,-nz*impulse*ib)
  bumps.push([i,j,-closing])
 }
 return bumps
}
// A change of velocity: the part along the heading becomes rolling speed, the rest a sideways slide.
function push(car,dx,dz){
 const s=Math.sin(car.yaw),c=Math.cos(car.yaw),along=dx*s+dz*c
 car.speed=(car.speed||0)+along
 car.vx=(car.vx||0)+dx-s*along;car.vz=(car.vz||0)+dz-c*along
}
// Where a player standing at (x,z) touches a vehicle's body: the push out of it, or null.
export function carOverlap(x,z,car,margin=0){
 const spec=specOf(car),dx=x-car.x,dz=z-car.z,s=Math.sin(car.yaw),c=Math.cos(car.yaw)
 const along=dx*s+dz*c,side=dx*c-dz*s
 const l=spec.l+playerRadius+margin,w=spec.w+playerRadius+margin
 if(Math.abs(along)>=l||Math.abs(side)>=w)return null
 const pushAlong=l-Math.abs(along),pushSide=w-Math.abs(side)
 if(pushAlong<pushSide){const k=Math.sign(along)||1;return {x:s*pushAlong*k,z:c*pushAlong*k}}
 const k=Math.sign(side)||1;return {x:c*pushSide*k,z:-s*pushSide*k}
}
// Players walk around vehicles instead of through them (unless jumping over the roof line).
export function pushFromCars(position,cars,open){
 if((position.y||0)>1.6)return
 for(const car of cars){
  const push=carOverlap(position.x,position.z,car)
  if(!push)continue
  if(clearAt(position.x+push.x,position.z+push.z,open,position.y||0)){position.x+=push.x;position.z+=push.z}
 }
}
