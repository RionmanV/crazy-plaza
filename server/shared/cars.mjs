import {clearAt,houseAt,circleBlocked,playerRadius,waterDepth,waterSurface,runSpeed,swimSprint} from './world.mjs'
import {onBridge,onPath,pathBoost,lakeDocks} from './terrain.mjs'
import {parkCurrent,tubeStations,dolphinStation,parkSurfStep,tubeRental,raftAt,raftDuration,raftStart} from './waterpark.mjs'
import {parkingSpots} from './city.mjs'
import {garageGround,carGround} from './mansion.mjs'
import {displayCars} from './dealer.mjs'
import {swampDepth,swampCarTop,bogsDown} from './swamps.mjs'
import {applyVehicles,storedMapLayout} from './map-layout.mjs'
// Vehicles face +z at yaw 0, so the driver's left is local +x. The driver sits on the left.
// w/l: half width and half length of the body (players bump into this box).
// The body is overlapping circles along its length for walls and other vehicles.
// mass decides who flies further when two vehicles bump: a bike (1) bounces off a car (3),
// and the heavy Retona (7) shoves a car aside while barely moving itself.
// seatsAt: [side, along] of each seat in the vehicle's own frame (side + = left); seat 0 drives.
// Number rows from front to back, then left (+x) to right within the row.
export const seatLayout=(...rows)=>rows.flatMap(row=>[...row].sort((a,b)=>b[0]-a[0]))
export const seatLabel=(seat,car)=>car?.kind==='camper'?(['운전석','조수석','소파 1','소파 2','소파 3','왼쪽 침대','오른쪽 침대'][seat]??'좌석'):['운전석','조수석','운전석 뒤','조수석 뒤'][seat]??(seat+1)+'번 좌석'
// 상향등 (H): cars, the Retona and the motorbike have headlights to flick on.
export const canBeam=car=>car.kind===undefined||car.kind==='car'||car.kind==='taxi'||car.kind==='retona'||car.kind==='bike'||car.kind==='bus'||car.kind==='camper'||car.kind==='cybertruck'
export const hasHorn=car=>car.kind===undefined||car.kind==='car'||car.kind==='taxi'||car.kind==='retona'||car.kind==='bus'||car.kind==='camper'||car.kind==='cybertruck'
export const vehicleName=kind=>({camper:'캠핑카',bus:'버스',car:'자동차',taxi:'택시',bike:'오토바이',retona:'레토나',cybertruck:'사이버트럭',bicycle:'자전거',scooter:'킥보드',boat:'보트',tube:'튜브',dolphin:'돌고래 튜브',raft:'2인용 고무보트'}[kind]??'자동차')
export const isTube=car=>car.kind==='tube'||car.kind==='dolphin'||car.kind==='raft'
export const isAquatic=car=>car.kind==='boat'||isTube(car)
// On the 크레이지 리버 run a boat is wherever the run's table says, up the conveyor and down the rapids.
export const onRapids=car=>car.course!==undefined&&car.course>=0
export const aquaticY=car=>onRapids(car)?raftAt(car.course).y:waterDepth(car.x,car.z)>.25?waterSurface(car.x,car.z)+(car.parkSurf??0):0
export function surfCraft(car,wave,dt,open){
 if(onRapids(car))return
 const height=car.parkSurf??0
 const surf=wave&&isAquatic(car)&&!car.heldBy?parkSurfStep(car.x,car.z,height,wave,height>0,dt):null
 if(surf&&waterDepth(surf.x,surf.z)>.65&&!carBlocked(car,surf.x,surf.z,car.yaw,open)){
  car.x=surf.x;car.z=surf.z;car.parkSurf=surf.y
 }else if(height)car.parkSurf=height*Math.exp(-9*dt)>.01?height*Math.exp(-9*dt):0
}
export const scooterSpeed={startPush:8,stopPush:12}
const pedalReverseSpeed=scooterSpeed.stopPush/6
export const vehicles={
 car:{w:1.12,l:1.98,radius:1.1,offsets:[-.88,0,.88],seats:2,mass:3,top:22,reverse:8,accel:17,brake:30,coast:4.5,turn:2.4,
  seatsAt:seatLayout([[.53,-.05],[-.53,-.05]])},
 // 택시: driver and front passenger, then left and right rear passengers.
 taxi:{w:1.12,l:2.28,radius:1.1,offsets:[-1.15,0,1.15],seats:4,mass:3,top:22,reverse:8,accel:17,brake:30,coast:4.5,turn:2.4,
  seatsAt:seatLayout([[.5,.25],[-.5,.25]],[[.5,-.85],[-.5,-.85]])},
 bike:{w:.42,l:1.05,radius:.5,offsets:[-.55,.55],seats:1,mass:1,top:27,reverse:5,accel:24,brake:34,coast:5,turn:3.3,
  seatsAt:[[0,-.42]]},
 retona:{w:1.34,l:2.32,radius:1.3,offsets:[-1.05,0,1.05],seats:4,mass:7,top:21,reverse:7,accel:15,brake:27,coast:4,turn:2.1,
  seatsAt:seatLayout([[.6,.25],[-.6,.25]],[[.6,-.95],[-.6,-.95]])},
 // 사이버트럭: a long, wide, angular steel pickup. Heavy and quick; 4 seats. It can drive itself
 // (autopilot: on the map, M then right click) — see shared/autopilot.mjs.
 cybertruck:{w:1.36,l:2.95,radius:1.36,offsets:[-1.55,-.5,.5,1.55],seats:4,mass:9,top:26,reverse:8,accel:19,brake:32,coast:4,turn:2.05,
  seatsAt:seatLayout([[.6,.55],[-.6,.55]],[[.6,-.55],[-.6,-.55]])},
 bicycle:{w:.36,l:1.02,radius:.38,offsets:[-.64,0,.64],seats:1,mass:.62,top:10,reverse:pedalReverseSpeed,accel:9,brake:16,coast:2.5,turn:3.3,seatsAt:[[0,-.2]]},
 scooter:{w:.33,l:.84,radius:.33,offsets:[-.5,0,.5],seats:1,mass:.45,top:scooterSpeed.stopPush,reverse:pedalReverseSpeed,accel:7.7,brake:16,coast:.85,turn:3.9,seatsAt:[[0,-.2]]},
 boat:{w:.91,l:1.62,radius:.8,offsets:[-.8,.8],seats:2,mass:1.8,top:9,reverse:3,accel:7,brake:8,coast:2,turn:2.6,seatsAt:seatLayout([[0,.52]],[[0,-.68]])},
 tube:{w:.65,l:.65,radius:.64,offsets:[0],seats:1,mass:.4,top:2.75,reverse:1.35,accel:4,brake:5,coast:1.8,turn:3.4,seatsAt:[[0,0]]},
 dolphin:{w:.61,l:1.33,radius:.56,offsets:[-.62,0,.66],seats:1,mass:.47,top:2.75,reverse:1.35,accel:4,brake:5,coast:1.8,turn:3.4,seatsAt:[[0,-.16]]},
 // 2인용 고무보트: a round-ended rubber raft, one rider in front and one behind; paddled like a tube.
 raft:{w:.82,l:1.35,radius:.8,offsets:[-.6,.6],seats:2,mass:.7,top:2.6,reverse:1.3,accel:4,brake:5,coast:1.8,turn:3,seatsAt:[[0,.45],[0,-.5]]},
 camper:{w:1.58,l:4.18,radius:1.58,offsets:[-2.6,-1.3,0,1.3,2.6],seats:7,mass:11,top:22,reverse:6,accel:10,brake:24,coast:3.5,turn:1.55,
  seatsAt:seatLayout([[.83,2.71],[-.83,2.71]],[[1.03,.45]],[[1.03,-.48]],[[1.03,-1.41]],[[.70,-3.12],[-.70,-3.12]])},
 // 버스: long, wide and tall. You walk in through the door (E) and sit down inside (F): the
 // driver at the front left, then three rows of two seats either side of the aisle.
 bus:{w:1.5,l:4.6,radius:1.52,offsets:[-3.08,-1.54,0,1.54,3.08],seats:7,mass:14,top:25,reverse:6,accel:9,brake:22,coast:3.5,turn:1.35,
  seatsAt:seatLayout([[.88,3.4]],[[.92,1.5],[-.92,1.5]],[[.92,.05],[-.92,.05]],[[.92,-1.4],[-.92,-1.4]])}
}
// Vehicles that drive themselves to a spot picked on the map (shared/autopilot.mjs).
export const selfDriving=car=>car?.kind==='cybertruck'
export const baseCarSpawns=[
 {kind:'car',x:14,z:-3,yaw:Math.PI/2},{kind:'car',x:-14,z:-3,yaw:-Math.PI/2},{kind:'car',x:9,z:-20,yaw:Math.PI},
 {kind:'bike',x:-8,z:-9,yaw:Math.PI},{kind:'retona',x:-7.5,z:-29,yaw:Math.PI},
 // Parked in the city, in the outside lane of a few streets.
 ...parkingSpots.map((p,i)=>({kind:['car','car','bike','retona','car'][i],...p})),
 // A Retona waiting at the jungle temple.
 {kind:'retona',x:-272,z:193,yaw:Math.PI/2},
 {kind:'bicycle',x:-8,z:7,yaw:0},{kind:'scooter',x:8,z:7,yaw:0},
 ...tubeStations.map(([x,z])=>({kind:'tube',x,z,yaw:0})),
 {kind:'dolphin',x:dolphinStation[0],z:dolphinStation[1],yaw:0},
 // The indoor tube rental (튜브 대여점).
 ...tubeRental.tubes.map(([x,z])=>({kind:'tube',x,z,yaw:0})),
 ...tubeRental.dolphins.map(([x,z])=>({kind:'dolphin',x,z,yaw:Math.PI/2})),
 ...tubeRental.rafts.map(([x,z])=>({kind:'raft',x,z,yaw:0})),
 // Two boats tied up either side of the end of each lake's dock.
 ...lakeDocks.flatMap(d=>[-1,1].map(side=>({kind:'boat',x:d.x+side*1.9,z:d.z-d.d+.4,yaw:Math.PI}))),
 // The bus waits on the road south of the fountain.
 {kind:'bus',x:1,z:20,yaw:0},
 // A 사이버트럭 anyone may take, east of the fountain.
 {kind:'cybertruck',x:1,z:-29,yaw:Math.PI},
 {kind:'camper',x:-4,z:31,yaw:0},
 // On show in the 자동차 가게 (shared/dealer.mjs): get in and sit, but they never drive.
 ...displayCars.map(c=>({...c,display:true})),
]
export const carSpawns=applyVehicles(baseCarSpawns,storedMapLayout)
// 내 차: vehicles an account owns (kept as gear, DB 036). The owner calls one out from the 내 차
// list (under the skill slots); it is theirs to drive (and their 비서봇's), others may ride along.
export const ownedCars={myCar:'car',myBike:'bike',myRetona:'retona',myCybertruck:'cybertruck',myBicycle:'bicycle',myScooter:'scooter',myCamper:'camper'}
export const specOf=car=>vehicles[car.kind]??vehicles.car
// ── 버스 실내 ── Positions inside are kept in the bus's own frame: side (+ = left) and along
// (+ = front), so whoever stands inside rides along when it drives off.
export const isBus=car=>car?.kind==='bus'
export const busInside={floor:.62,halfW:1.28,halfL:4.32,reach:.22,doorAlong:3.05}
// Where the door is: on the right side (−x) at the front, opposite the driver.
export const hasCabin=car=>isBus(car)||car?.kind==='camper'
export const camperInside={floor:.67,halfW:1.42,halfL:3.94,reach:.22,doorAlong:1.18}
const insideOf=car=>car?.kind==='camper'?camperInside:busInside
export const cabinFloor=car=>insideOf(car).floor
export const camperLightSwitch={side:-.55,along:-1.42}
export const atCamperLight=(car,spot)=>car?.kind==='camper'&&Math.hypot(spot.side-camperLightSwitch.side,spot.along-camperLightSwitch.along)<.96
export const cabinDoorInside=car=>car?.kind==='camper'?{side:-.95,along:camperInside.doorAlong}:busDoorInside
export const busDoorInside={side:-.95,along:busInside.doorAlong}
export function busToWorld(car,side,along){
 const s=Math.sin(car.yaw),c=Math.cos(car.yaw)
 return {x:car.x+side*c+along*s,z:car.z-side*s+along*c}
}
export function worldToBus(car,x,z){
 const s=Math.sin(car.yaw),c=Math.cos(car.yaw),dx=x-car.x,dz=z-car.z
 return {side:dx*c-dz*s,along:dx*s+dz*c}
}
export const busDoorOutside=car=>busToWorld(car,-(specOf(car).w+.7),insideOf(car).doorAlong)
// Seats (and the driver's cab) are solid; the aisle, the front and the back are open floor.
const busBlocks=vehicles.bus.seatsAt.map(([side,along],seat)=>seat===0?{side,along,hw:.36,hl:.42}:{side,along,hw:.42,hl:.36})
const camperBlocks=[
 ...vehicles.camper.seatsAt.slice(0,2).map(([side,along])=>({side,along,hw:.45,hl:.51})),
 {side:1.03,along:-.48,hw:.43,hl:1.42},
 {side:-1.16,along:-.54,hw:.34,hl:1.05},
 {side:0,along:-3.12,hw:1.42,hl:.82},
 {side:0,along:3.58,hw:1.42,hl:.37}
]
export function busFloorFree(side,along,car){
 const cabin=insideOf(car),r=cabin.reach
 if(Math.abs(side)>cabin.halfW-r||Math.abs(along)>cabin.halfL-r)return false
 return !(car?.kind==='camper'?camperBlocks:busBlocks).some(b=>Math.abs(side-b.side)<b.hw+r&&Math.abs(along-b.along)<b.hl+r)
}
// One step of walking inside (dx,dz: the step in world directions). Slides along the walls.
export function busWalk(car,spot,dx,dz){
 const s=Math.sin(car.yaw),c=Math.cos(car.yaw),dSide=dx*c-dz*s,dAlong=dx*s+dz*c
 if(busFloorFree(spot.side+dSide,spot.along+dAlong,car)){spot.side+=dSide;spot.along+=dAlong}
 else if(busFloorFree(spot.side+dSide,spot.along,car))spot.side+=dSide
 else if(busFloorFree(spot.side,spot.along+dAlong,car))spot.along+=dAlong
 return spot
}
// Standing inside by the door (E gets out), or outside by it (E gets in).
export const atBusDoorInside=(spot,car)=>{const door=cabinDoorInside(car);return Math.hypot(spot.side-door.side,spot.along-door.along)<(car?.kind==='camper'?.72:1.05)}
export const canEnterCamper=(player,car)=>Math.abs(player.y??0)<.5&&Math.hypot(car.speed??0,car.vx??0,car.vz??0)<1.2&&atBusDoorOutside(player,car)
export function atBusDoorOutside(player,car){
 const door=busDoorOutside(car)
 return (player.y||0)<.5&&Math.hypot(player.x-door.x,player.z-door.z)<1.7
}
// The seat to sit in from where you stand (closest one within reach that nobody is in), or -1.
export function busSeatNear(spot,taken,car,aim){
 if(car?.kind==='camper')return camperTarget(car,spot,taken,aim,true)?.seat??-1
 let best=-1,bestD=1.15
 specOf(car??{kind:'bus'}).seatsAt.forEach(([side,along],seat)=>{
  const d=Math.hypot(spot.side-side*.55,spot.along-along)
  if(!taken.has(seat)&&d<bestD){best=seat;bestD=d}
 })
 return best
}
// Getting up from a seat: into the aisle beside it.
export const camperBedSeat=(car,seat)=>car?.kind==='camper'&&seat>=5&&seat<vehicles.camper.seats
export function busStandFrom(seat,car){
 const [side,along]=specOf(car??{kind:'bus'}).seatsAt[seat]??[0,0]
 if(camperBedSeat(car,seat))return {side:Math.sign(side)*.24,along:-2.01}
 return {side:car?.kind==='camper'?0:seat===0?.2:0,along}
}
export const camperRestSeat=(car,seat)=>car?.kind==='camper'&&seat>=2&&seat<vehicles.camper.seats
// front: false = sofa, beds, light and door; true = the two front seats; 'use' = every seat and the
// light (what E reaches inside: the door is F's).
export function camperTarget(car,spot,taken,aim,front=false){
 const all=front==='use'
 let best,bestScore=Infinity
 const localYaw=aim-car.yaw
 function consider(target,side,along){
  const x=side-spot.side,z=along-spot.along,d=Math.hypot(x,z)
  const dot=Number.isFinite(localYaw)&&d>.05?(x*Math.sin(localYaw)+z*Math.cos(localYaw))/d:0
  const score=d+(Number.isFinite(localYaw)?(1-dot)*2.6:0)
  if(score<bestScore){best=target;bestScore=score}
 }
 vehicles.camper.seatsAt.forEach(([side,along],seat)=>{
  if(!all&&(seat<2)!==front||taken.has(seat))return
  const access=busStandFrom(seat,car)
  if(Math.hypot(spot.side-access.side,spot.along-access.along)<1.12)
   consider({kind:'seat',seat},side,along)
 })
 if(!front||all){
  if(atCamperLight(car,spot))consider({kind:'light'},-1.44,camperLightSwitch.along)
  if(!all&&atBusDoorInside(spot,car))consider({kind:'exit'},-1.53,camperInside.doorAlong)
 }
 return best
}
// Crashes are heavy, not bouncy: little of the closing speed comes back (bounciness),
// the rest is shared by mass, so the hit vehicle gets shoved and skids to a stop
// (slideFriction, in units/s²). Off-centre hits spin it (spinKick), and the spin dies out.
const bounciness=.12,slideFriction=7,spinKick=.55,spinFade=3.5
const circles=(spec,x,z,yaw)=>spec.offsets.map(o=>({x:x+Math.sin(yaw)*o,z:z+Math.cos(yaw)*o}))
// Walls and scenery only; other vehicles are handled by bumpVehicles.
export function carBlocked(car,x=car.x,z=car.z,yaw=car.yaw,open,onProp){
 const spec=specOf(car)
 const hull=circles(spec,x,z,yaw)
 if(car.kind==='boat'&&(waterDepth(x,z)<.65||hull.some(c=>waterDepth(c.x,c.z)<.35)))return true
 const y=carGround(car,x,z),previous=carGround(car)
 if(Math.abs(y-previous)>.65&&Number.isFinite(car.x))return true
 if(hasCabin(car)&&(y<-.035||hull.some(c=>carGround(car,c.x,c.z)<-.035)))return true
 // A boat sits down on the water: it slips under the bridges (and their railings) over the river.
 return hull.some(c=>circleBlocked(c.x,c.z,spec.radius,open,onProp,car.kind==='boat'?Math.min(0,waterSurface(c.x,c.z)):y<0?carGround(car,c.x,c.z):0))
}
export function canReachCar(player,car,doors){
 if(hasCabin(car))return false
 if(car.heldBy||isTube(car)&&waterDepth(car.x,car.z)<.65)return false
 const floor=carGround(car)
 if(player.y>.4||floor<0&&Math.abs(player.y-garageGround(player.x,player.z))>.58||
  floor===0&&player.y<-.75&&garageGround(player.x,player.z)<0||Math.hypot(car.x-player.x,car.z-player.z)>3.2||houseAt(player.x,player.z)!==houseAt(car.x,car.z))return false
 const steps=Math.max(1,Math.ceil(Math.hypot(car.x-player.x,car.z-player.z)/.1))
 for(let i=0;i<=steps;i++){
  const x=player.x+(car.x-player.x)*i/steps,z=player.z+(car.z-player.z)*i/steps
  const y=isAquatic(car)&&waterDepth(x,z)>.65?waterSurface(x,z)-.28:floor<0?carGround(car,x,z):0
  if(!clearAt(x,z,doors,y))return false
 }
 return true
}
// A seat prefers its own side, with the other side and the ends as fallbacks.
export function* carAccessPoints(car,doors,seat=0){
 const spec=specOf(car),side=(spec.seatsAt[seat]?.[0]??1)<0?-Math.PI/2:Math.PI/2
 for(const angle of [side,-side,Math.PI,0]){
  const yaw=car.yaw+angle,away=angle===0||angle===Math.PI?spec.l+.62:spec.w+.88
  const x=car.x+Math.sin(yaw)*away,z=car.z+Math.cos(yaw)*away
  const y=carGround(car,x,z)
  if(canReachCar({x,z,y},car,doors))yield {x,z,y:isAquatic(car)?aquaticY({x,z})-.24:y}
 }
}
export const exitCar=(car,doors,seat=0)=>carAccessPoints(car,doors,seat).next().value??null
// The seat closest to where the player stands: 0 = driver (front left), 1 = front passenger,
// 2/3 = back seats (Retona). A bike has only the driver's seat.
const seatOrder=(player,car)=>{
 const spec=specOf(car),dx=player.x-car.x,dz=player.z-car.z,s=Math.sin(car.yaw),c=Math.cos(car.yaw)
 const side=dx*c-dz*s,along=dx*s+dz*c
 return spec.seatsAt.map(([x,z],seat)=>({seat,d:Math.hypot(side-x*2,along-z)})).sort((a,b)=>a.d-b.d||a.seat-b.seat).map(o=>o.seat)
}
export const seatNear=(player,car)=>seatOrder(player,car)[0]
// The closest seat nobody sits in (taken: a Set of seat numbers), or -1 when full.
// A boat you paddle (tube, raft) has no doors: the first one in takes the paddling seat, wherever
// they climb in from (in the back seat nobody could steer it).
export function freeSeat(player,car,taken){return isTube(car)&&!taken.has(0)?0:seatOrder(player,car).find(seat=>!taken.has(seat))??-1}
// Velocity on the ground: driven speed along the heading plus the sideways shove from bumps.
export const velocityOf=car=>({x:Math.sin(car.yaw)*(car.speed||0)+(car.vx||0),z:Math.cos(car.yaw)*(car.speed||0)+(car.vz||0)})
const pushForce=phase=>phase<.62?Math.sin(Math.PI*phase/.62):0
// One step of driving. gas: +1 W (accelerate / brake when reversing), -1 S (brake, then reverse).
// steer: +1 D turns right, -1 A turns left. Steering needs the vehicle to roll, and reverses when backing up.
// parked: nobody at the wheel, so the handbrake is on and a shove skids to a stop quickly.
// Returns how hard it hit a wall (its speed before the hit), or 0.
export function driveCar(car,gas,steer,dt,open,parked=false,hitProp,sprint=false,motion){
 const spec=specOf(car)
 let speed=car.speed||0,vx=car.vx||0,vz=car.vz||0
 // Driven into deep water: the engine drowns. It drifts to a stop and will not drive again
 // (the room puts an abandoned one back where it started).
 const aquatic=isAquatic(car)
 car.sunk=!aquatic&&!onBridge(car.x,car.z)&&waterDepth(car.x,car.z)>.9
 if(aquatic){
  if(onRapids(car)){
   car.course+=dt
   const at=raftAt(car.course)
   Object.assign(car,{x:at.x,z:at.z,yaw:at.yaw,speed:0,vx:0,vz:0,parkSurf:0})
   if(car.course>=raftDuration){car.course=-1;car.vx=Math.sin(at.yaw)*2.5;car.vz=Math.cos(at.yaw)*2.5}
   return 0
  }
  // Paddled into the foot of the conveyor (rafts and tubes, someone aboard): the run starts.
  if(!parked&&(car.kind==='raft'||car.kind==='tube')&&!car.heldBy&&Math.hypot(car.x-raftStart.x,car.z-raftStart.z)<raftStart.reach){
   Object.assign(car,{course:0,speed:0,vx:0,vz:0,parkSurf:0});return 0
  }
  if(car.heldBy||waterDepth(car.x,car.z)<.65){car.speed=car.vx=car.vz=0;return 0}
  const current=parkCurrent(car.x,car.z)
  if(current){
   const turn=Math.atan2(current.x,current.z)
   if(car.kind==='dolphin'&&!steer)car.yaw+=Math.atan2(Math.sin(turn-car.yaw),Math.cos(turn-car.yaw))*Math.min(1,dt*2)
   const x=car.x+current.x*2.15*dt,z=car.z+current.z*2.15*dt
   if(waterDepth(x,z)>.65&&!carBlocked(car,x,z,car.yaw,open)){car.x=x;car.z=z}
  }
  if(car.kind==='tube'||car.kind==='raft'){
   const inputX=motion?.x??0,inputZ=motion?.z??0
   const pace=paddleTop(spec,sprint)/Math.max(1,Math.hypot(inputX,inputZ)),ease=1-Math.exp(-8*dt)
   vx+=(inputX*pace-vx)*ease;vz+=(inputZ*pace-vz)*ease
   if(Math.hypot(inputX,inputZ)>.01)car.yaw=Math.atan2(inputX,inputZ)
   const x=car.x+vx*dt,z=car.z+vz*dt
   if(waterDepth(x,car.z)>.65&&!carBlocked(car,x,car.z,car.yaw,open))car.x=x
   else vx=0
   if(waterDepth(car.x,z)>.65&&!carBlocked(car,car.x,z,car.yaw,open))car.z=z
   else vz=0
   Object.assign(car,{speed:0,vx,vz})
   return 0
  }
  return driveWatercraft(car,spec,gas,steer,dt,open,parked,car.kind==='dolphin'&&sprint)
 }
 if(car.sunk){gas=0;steer=0;speed*=Math.exp(-2.5*dt);vx*=Math.exp(-2.5*dt);vz*=Math.exp(-2.5*dt);parked=false}
 const bicycle=car.kind==='bicycle',scooter=car.kind==='scooter'
 const pedalVehicle=bicycle||scooter
 const roadBoost=pedalVehicle&&!car.sunk&&onPath(car.x,car.z)?pathBoost:1
 if(pedalVehicle)car.backPushing=gas<0&&speed<=0
 if(bicycle){
  car.pedaling=gas>0&&speed>=0
  car.standing=car.pedaling&&sprint
  if(car.pedaling)car.cycle=((car.cycle??0)+(car.standing?2.2:1.38)*dt)%1
 }
 if(scooter)car.pedaling=false
 if(pedalVehicle&&gas<0){
  if(speed>0)speed=Math.max(0,speed-spec.brake*dt)
  else{
   const phase=car.reverseCycle??0
   const force=bicycle?Math.max(pushForce(phase),pushForce((phase+.5)%1)):pushForce(phase)
   car.reverseCycle=(phase+dt*(bicycle?1.25:1.65))%1
   speed=Math.max(-spec.reverse,speed+3.8*force*gas*dt)
  }
 }else if(pedalVehicle&&speed<0){
  speed=Math.min(0,speed+(gas>0?spec.brake:4)*dt)
 }else if(scooter){
  const top=spec.top*roadBoost
  if(speed>=scooterSpeed.stopPush*roadBoost)car.pushCoast=true
  else if(speed<scooterSpeed.startPush*roadBoost)car.pushCoast=false
  car.pedaling=gas>0&&!car.pushCoast
  if(car.pedaling){
   const phase=car.cycle??0
   const drive=pushForce(phase)
   speed=Math.max(0,Math.min(top,speed+(spec.accel*roadBoost*drive-spec.coast*.35)*dt))
   car.cycle=(phase+dt/.57)%1
   if(speed>=top){car.pushCoast=true;car.pedaling=false}
  }else speed=Math.max(0,speed-(parked?slideFriction*1.6:spec.coast)*dt)
  speed=Math.max(0,Math.min(speed,top+Math.max(0,speed-top)*Math.exp(-4*dt))-Math.abs(steer)*2.5*dt)
 }else if(gas>0){
  const top=(bicycle&&car.standing?15:spec.top)*roadBoost
  speed=speed>top?Math.max(top,speed-spec.coast*dt):speed<0?Math.min(0,speed+spec.brake*dt):Math.min(top,speed+spec.accel*roadBoost*gas*(1-.45*speed/top)*dt)
 }
 else if(gas<0)speed=speed>0?Math.max(0,speed-spec.brake*dt):Math.max(-spec.reverse,speed+spec.accel*.7*gas*dt)
 else speed=Math.sign(speed)*Math.max(0,Math.abs(speed)-(parked?slideFriction*1.6:spec.coast)*dt)
 // 늪: bogged down (all but the 레토나), slowing hard to a crawl the deeper in it is.
 if(bogsDown(car.kind)){
  const bog=swampDepth(car.x,car.z)
  if(bog>0){const cap=spec.top-(spec.top-swampCarTop)*bog;if(Math.abs(speed)>cap)speed=Math.sign(speed)*Math.max(cap,Math.min(Math.abs(speed),Math.abs(car.speed||0))-16*dt)}
 }
 const slide=Math.hypot(vx,vz)
 if(slide>0){const keep=Math.max(0,slide-slideFriction*dt)/slide*Math.exp(-.8*dt);vx*=keep;vz*=keep}
 let spin=(car.spin||0)*Math.exp(-spinFade*dt)
 if(Math.abs(spin)<.03)spin=0
 // Already overlapping something (spawned or bumped into it): move freely until clear.
 const stuck=carBlocked(car,car.x,car.z,car.yaw,open)
 const blocked=(x,z,yaw,onProp)=>!stuck&&carBlocked(car,x,z,yaw,open,onProp)
 const grip=Math.min(1,Math.abs(speed)/4)*Math.sign(speed),rate=spec.turn*(1-.3*Math.abs(speed)/spec.top)
 const yaw=car.yaw-steer*rate*grip*dt+spin*dt
 if(!blocked(car.x,car.z,yaw))car.yaw=Math.atan2(Math.sin(yaw),Math.cos(yaw));else spin=0
 const mx=(Math.sin(car.yaw)*speed+vx)*dt,mz=(Math.cos(car.yaw)*speed+vz)*dt
 const steps=Math.max(1,Math.ceil(Math.hypot(mx,mz)/.25))
 let impact=0
 const onProp=hitProp?id=>hitProp(id,mx/dt,mz/dt):undefined
 for(let i=0;i<steps;i++){
  const dx=mx/steps,dz=mz/steps
  car.b1=carGround(car)<0
  if(!blocked(car.x+dx,car.z+dz,car.yaw,dt>0?onProp:undefined)){car.x+=dx;car.z+=dz;continue}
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
// Shift on a tube, raft or dolphin: kick hard, about as fast as swimming with Shift.
export const paddleSprint=runSpeed*swimSprint
const paddleTop=(spec,sprint)=>sprint?paddleSprint:spec.top
function driveWatercraft(car,spec,gas,steer,dt,open,parked,sprint=false){
 const target=parked?0:gas*(gas>=0?paddleTop(spec,sprint):spec.reverse)
 const speed=car.speed??0
 car.speed=speed+(target-speed)*(1-Math.exp(-dt*(gas?2.1:1.5)))
 car.yaw-=steer*spec.turn*dt*.72
 const dx=Math.sin(car.yaw)*car.speed*dt,dz=Math.cos(car.yaw)*car.speed*dt
 const x=car.x+dx,z=car.z+dz
 if(waterDepth(x,z)>.65&&!carBlocked(car,x,z,car.yaw,open)){car.x=x;car.z=z}
 else car.speed*=.72
 return 0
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
  if(Math.abs(carGround(a)-carGround(b))>1.8)continue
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
  const va=velocityOf(a),vb=velocityOf(b)
  const towardB=-(va.x*nx+va.z*nz),towardA=vb.x*nx+vb.z*nz,closing=-(towardA+towardB)
  if(closing>=0)continue
  const impulse=-(1+bounciness)*closing/(ia+ib)
  push(a,nx*impulse*ia,nz*impulse*ia);push(b,-nx*impulse*ib,-nz*impulse*ib)
  twist(a,cx,cz,nx*impulse,nz*impulse);twist(b,cx,cz,-nx*impulse,-nz*impulse)
  if(closing<-1.5)bumps.push([i,j,-closing,towardB,towardA])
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
  const floor=carGround(car)
  if((floor<0||garageGround(position.x,position.z)<0)&&Math.abs((position.y??0)-floor)>1.6)continue
  const push=carOverlap(position.x,position.z,car)
  if(!push)continue
  if(clearAt(position.x+push.x,position.z+push.z,open,position.y||0)){position.x+=push.x;position.z+=push.z}
 }
}
