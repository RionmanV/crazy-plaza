import {clearAt,houseAt,circleBlocked,playerRadius} from './world.mjs'
// Vehicles face +z at yaw 0, so the driver's left is local +x. The driver sits on the left.
// w/l: half width and half length of the body (players bump into this box).
// The body is overlapping circles along its length for walls and other vehicles.
// mass decides who flies further when two vehicles bump: a bike (1) bounces off a car (3),
// and the heavy Retona (7) shoves a car aside while barely moving itself.
// seatsAt: [side, along] of each seat in the vehicle's own frame (side + = left); seat 0 drives.
// Number rows from front to back, then left (+x) to right within the row.
export const seatLayout=(...rows)=>rows.flatMap(row=>[...row].sort((a,b)=>b[0]-a[0]))
export const seatLabel=seat=>['운전석','조수석','운전석 뒤','조수석 뒤'][seat]??(seat+1)+'번 좌석'
export const hasHorn=car=>car.kind!=='bike'
export const vehicles={
 car:{w:1.12,l:1.98,radius:1.1,offsets:[-.88,0,.88],seats:2,mass:3,top:22,reverse:8,accel:17,brake:30,coast:4.5,turn:2.4,
  seatsAt:seatLayout([[.53,-.05],[-.53,-.05]])},
 bike:{w:.42,l:1.05,radius:.5,offsets:[-.55,.55],seats:1,mass:1,top:27,reverse:5,accel:24,brake:34,coast:5,turn:3.3,
  seatsAt:[[0,-.42]]},
 retona:{w:1.34,l:2.32,radius:1.3,offsets:[-1.05,0,1.05],seats:4,mass:7,top:21,reverse:7,accel:15,brake:27,coast:4,turn:2.1,
  seatsAt:seatLayout([[.6,.25],[-.6,.25]],[[.6,-.95],[-.6,-.95]])}
}
export const carSpawns=[
 {kind:'car',x:14,z:-3,yaw:Math.PI/2},{kind:'car',x:-14,z:-3,yaw:-Math.PI/2},{kind:'car',x:3,z:-16,yaw:Math.PI},
 {kind:'bike',x:-3,z:-16,yaw:Math.PI},{kind:'retona',x:0,z:-23,yaw:Math.PI/2},
 // Parked in the city, in the outside lane beside the kerb.
 {kind:'car',x:240.6,z:-80,yaw:0},{kind:'car',x:231.4,z:80,yaw:Math.PI},{kind:'car',x:300.6,z:-160,yaw:0},
 {kind:'bike',x:180.6,z:-12,yaw:0},{kind:'retona',x:320,z:-35.4,yaw:Math.PI/2},
 // A Retona waiting at the jungle temple.
 {kind:'retona',x:-257,z:68,yaw:Math.PI/2}
]
export const specOf=car=>vehicles[car.kind]??vehicles.car
// Crashes are heavy, not bouncy: little of the closing speed comes back (bounciness),
// the rest is shared by mass, so the hit vehicle gets shoved and skids to a stop
// (slideFriction, in units/s²). Off-centre hits spin it (spinKick), and the spin dies out.
const bounciness=.12,slideFriction=7,spinKick=.55,spinFade=3.5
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
 const spec=specOf(car),side=(spec.seatsAt[seat]?.[0]??1)<0?-Math.PI/2:Math.PI/2
 for(const angle of [side,-side,Math.PI,0]){
  const yaw=car.yaw+angle,away=angle===0||angle===Math.PI?spec.l+.62:spec.w+.88
  const x=car.x+Math.sin(yaw)*away,z=car.z+Math.cos(yaw)*away
  if(canReachCar({x,z,y:0},car,doors))return {x,z}
 }
 return null
}
// The seat closest to where the player stands: 0 = driver (front left), 1 = front passenger,
// 2/3 = back seats (Retona). A bike has only the driver's seat.
const seatOrder=(player,car)=>{
 const spec=specOf(car),dx=player.x-car.x,dz=player.z-car.z,s=Math.sin(car.yaw),c=Math.cos(car.yaw)
 const side=dx*c-dz*s,along=dx*s+dz*c
 return spec.seatsAt.map(([x,z],seat)=>({seat,d:Math.hypot(side-x*2,along-z)})).sort((a,b)=>a.d-b.d||a.seat-b.seat).map(o=>o.seat)
}
export const seatNear=(player,car)=>seatOrder(player,car)[0]
// The closest seat nobody sits in (taken: a Set of seat numbers), or -1 when full.
export function freeSeat(player,car,taken){return seatOrder(player,car).find(seat=>!taken.has(seat))??-1}
// Velocity on the ground: driven speed along the heading plus the sideways shove from bumps.
export const velocityOf=car=>({x:Math.sin(car.yaw)*(car.speed||0)+(car.vx||0),z:Math.cos(car.yaw)*(car.speed||0)+(car.vz||0)})
// One step of driving. gas: +1 W (accelerate / brake when reversing), -1 S (brake, then reverse).
// steer: +1 D turns right, -1 A turns left. Steering needs the vehicle to roll, and reverses when backing up.
// parked: nobody at the wheel, so the handbrake is on and a shove skids to a stop quickly.
// Returns how hard it hit a wall (its speed before the hit), or 0.
export function driveCar(car,gas,steer,dt,open,parked=false){
 const spec=specOf(car)
 let speed=car.speed||0,vx=car.vx||0,vz=car.vz||0
 if(gas>0)speed=speed<0?Math.min(0,speed+spec.brake*dt):Math.min(spec.top,speed+spec.accel*gas*(1-.45*speed/spec.top)*dt)
 else if(gas<0)speed=speed>0?Math.max(0,speed-spec.brake*dt):Math.max(-spec.reverse,speed+spec.accel*.7*gas*dt)
 else speed=Math.sign(speed)*Math.max(0,Math.abs(speed)-(parked?slideFriction*1.6:spec.coast)*dt)
 const slide=Math.hypot(vx,vz)
 if(slide>0){const keep=Math.max(0,slide-slideFriction*dt)/slide*Math.exp(-.8*dt);vx*=keep;vz*=keep}
 let spin=(car.spin||0)*Math.exp(-spinFade*dt)
 if(Math.abs(spin)<.03)spin=0
 // Already overlapping something (spawned or bumped into it): move freely until clear.
 const stuck=carBlocked(car,car.x,car.z,car.yaw,open)
 const blocked=(x,z,yaw)=>!stuck&&carBlocked(car,x,z,yaw,open)
 const grip=Math.min(1,Math.abs(speed)/4)*Math.sign(speed),rate=spec.turn*(1-.3*Math.abs(speed)/spec.top)
 const yaw=car.yaw-steer*rate*grip*dt+spin*dt
 if(!blocked(car.x,car.z,yaw))car.yaw=Math.atan2(Math.sin(yaw),Math.cos(yaw));else spin=0
 const mx=(Math.sin(car.yaw)*speed+vx)*dt,mz=(Math.cos(car.yaw)*speed+vz)*dt
 const steps=Math.max(1,Math.ceil(Math.hypot(mx,mz)/.25))
 let impact=0
 for(let i=0;i<steps;i++){
  const dx=mx/steps,dz=mz/steps
  if(!blocked(car.x+dx,car.z+dz,car.yaw)){car.x+=dx;car.z+=dz;continue}
  impact=Math.max(Math.abs(speed),Math.hypot(vx,vz))
  // Scrape along a wall at a glancing angle; a head-on hit stops it dead (a small kick back).
  if(!blocked(car.x+dx,car.z,car.yaw)&&Math.abs(dx)>Math.abs(dz)*.5){car.x+=dx;speed*=.8;vz=0;impact*=.4}
  else if(!blocked(car.x,car.z+dz,car.yaw)&&Math.abs(dz)>Math.abs(dx)*.5){car.z+=dz;speed*=.8;vx=0;impact*=.4}
  else{speed=-speed*.08;vx*=-.1;vz*=-.1;spin=0}
  break
 }
 Object.assign(car,{speed,vx,vz,spin})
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
  let depth=0,nx=0,nz=0,cx=0,cz=0
  for(const p of circles(sa,a.x,a.z,a.yaw))for(const q of circles(sb,b.x,b.z,b.yaw)){
   const dx=p.x-q.x,dz=p.z-q.z,d=Math.hypot(dx,dz),overlap=sa.radius+sb.radius-d
   if(overlap>depth){depth=overlap;nx=d>.001?dx/d:1;nz=d>.001?dz/d:0;cx=(p.x+q.x)/2;cz=(p.z+q.z)/2}
  }
  if(depth<=0)continue
  // Separate them, the lighter one moving more (a wall behind one makes the other move instead).
  const ia=1/sa.mass,ib=1/sb.mass,share=ia/(ia+ib)
  let moveA=depth*share,moveB=depth*(1-share)
  if(carBlocked(a,a.x+nx*moveA,a.z+nz*moveA,a.yaw,open)){moveB+=moveA;moveA=0}
  else if(carBlocked(b,b.x-nx*moveB,b.z-nz*moveB,b.yaw,open)){moveA+=moveB;moveB=0}
  a.x+=nx*moveA;a.z+=nz*moveA;b.x-=nx*moveB;b.z-=nz*moveB
  // Crash: the closing speed along the contact normal is shared out by mass.
  const va=velocityOf(a),vb=velocityOf(b),closing=(va.x-vb.x)*nx+(va.z-vb.z)*nz
  if(closing>=0)continue
  const impulse=-(1+bounciness)*closing/(ia+ib)
  push(a,nx*impulse*ia,nz*impulse*ia);push(b,-nx*impulse*ib,-nz*impulse*ib)
  twist(a,cx,cz,nx*impulse,nz*impulse);twist(b,cx,cz,-nx*impulse,-nz*impulse)
  if(closing<-1.5)bumps.push([i,j,-closing])
 }
 return bumps
}
// An off-centre hit (force fx,fz at cx,cz) spins the vehicle around.
function twist(car,cx,cz,fx,fz){
 const spec=specOf(car),rx=cx-car.x,rz=cz-car.z
 const inertia=spec.mass*(spec.l*spec.l+spec.w*spec.w)/3
 car.spin=(car.spin||0)+(rz*fx-rx*fz)/inertia*spinKick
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
