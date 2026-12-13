// Following an owner around: what the 비서봇 (assistant.mjs) and the AI 오리 (aiduck.mjs) both do
// when told 따라와. One set of rules so the two behave the same:
//  - on foot: a step behind the owner (or, when the owner has a line of followers, behind the
//    one in front — `leader` — so they queue instead of standing on each other). Far away or
//    on another floor: hop to the owner's side.
//  - the owner gets in a car: walk up to it and get in (the wheel when the owner sits elsewhere
//    and the robot may drive it, else any free seat). The owner gets out: stop, get out, follow.
//  - the bus (or the camper's cabin): walk round to the door and step in; sit near the owner
//    when they sit, stand beside them in the aisle when they stand, and follow each change.
//    Getting up from the camper's driving seat while the owner is inside: stand inside too.
//  - the owner leaves the bus / cabin: out of the door after them.
import {clearAt} from '../shared/world.mjs'
import {head,stop,face} from './bots.mjs'
import {exitCar,specOf,isBus,hasCabin,cabinFloor,busToWorld,worldToBus,busDoorOutside,busFloorFree,busStandFrom,camperBedSeat} from '../shared/cars.mjs'

export function createFollower({players,cars,open,mayDrive=()=>true,mayTakeSeat=(bot,car,seat)=>seat!==0||mayDrive(bot,car),seatTaken,driveTo,reach=2.2,catchUp=45}){
 // Seats taken by others (not the robot itself).
 const takenSeats=(car,bot)=>{
  const taken=new Set([...players.values()].filter(p=>p!==bot&&p.car===car.id&&!p.respawnAt).map(p=>p.seat))
  for(const seat of [0,1])if(!mayTakeSeat(bot,car,seat))taken.add(seat)
  return taken
 }
 // Takes the wheel (driver's seat) when it may: the owner's choice in its window (mind.wheel,
 // on unless turned off), the seat free, the owner not driving, and allowed to drive this one.
 const wantsWheel=(bot,car,owner)=>bot.mind.wheel!==false&&!(owner.car===car.id&&owner.seat===0)&&!takenSeats(car,bot).has(0)&&mayDrive(bot,car)
 const warpNear=(bot,owner)=>{
  for(const [ox,oz] of [[-1.6,-1.6],[1.6,-1.6],[-2,0],[2,0],[0,-2.2],[0,2.2]]){
   const c=Math.cos(owner.yaw),s=Math.sin(owner.yaw),x=owner.x+ox*c+oz*s,z=owner.z-ox*s+oz*c
   if(clearAt(x,z,open,owner.y)){Object.assign(bot,{x,z,y:owner.y,vy:0,knockX:0,knockZ:0});bot.warped++;bot.mind.path=[];return true}
  }
  return false
 }
 // Somewhere clear right next to (x, z) (by a car, for one): the robot is put there.
 const hopTo=(bot,x,z,y=0)=>{
  for(const [ox,oz] of [[2.6,0],[-2.6,0],[0,3.6],[0,-3.6],[2.6,2.6],[-2.6,-2.6],[3.4,-2],[-3.4,2]]){
   if(clearAt(x+ox,z+oz,open,y)){Object.assign(bot,{x:x+ox,z:z+oz,y,vy:0,knockX:0,knockZ:0});bot.warped++;bot.mind.path=[];return true}
  }
  return false
 }
 const board=(bot,car,seat)=>{
  if(!mayTakeSeat(bot,car,seat))return
  Object.assign(bot,{car:car.id,seat,bus:-1,x:car.x,z:car.z,moveX:0,moveZ:0,running:false})
  bot.warped++;bot.mind.path=[]
 }
 // Out of the bus / cabin by its door.
 const offBus=(bot,bus)=>{
  const out=busDoorOutside(bus)
  Object.assign(bot,{car:-1,seat:-1,bus:-1,y:0,vy:0});bot.warped++
  if(clearAt(out.x,out.z,open,0))Object.assign(bot,out);else if(!hopTo(bot,out.x,out.z))Object.assign(bot,out)
 }
 // Out of whatever it rides, to the outside.
 const leaveCar=bot=>{
  const cabin=bot.bus>=0?cars[bot.bus]:hasCabin(cars[bot.car])?cars[bot.car]:null
  if(bot.bus>=0||cabin){if(cabin)offBus(bot,cabin);else Object.assign(bot,{car:-1,seat:-1,bus:-1});return}
  if(bot.car<0)return
  const car=cars[bot.car],exit=car&&exitCar(car,open,bot.seat)
  Object.assign(bot,exit??{x:car?.x??bot.x,z:(car?.z??bot.z)+2},{car:-1,seat:-1,gas:0,steer:0});bot.warped++
 }
 // In the bus or cabin with the owner: a free seat near the owner's when the owner sits (never
 // the driver's or a camper bed), else standing beside the owner. busKey: what the owner was
 // doing when it chose — when that changes it chooses again.
 const busKeyOf=(owner,bus)=>owner.car===bus.id?'seat'+owner.seat:'stand'
 const onBus=(bot,bus,owner)=>{
  bot.mind.busKey=busKeyOf(owner,bus)
  // The bus (or camper) wheel first, when it is to drive.
  if(wantsWheel(bot,bus,owner)){if(!(bot.car===bus.id&&bot.seat===0))board(bot,bus,0);return}
  const taken=takenSeats(bus,bot),seats=specOf(bus).seatsAt
  if(owner.car===bus.id){
   const [os,oa]=seats[owner.seat]??[0,0]
   const free=seats.map((_,i)=>i).filter(i=>i>0&&!taken.has(i)&&!camperBedSeat(bus,i)).sort((a,b)=>Math.hypot(seats[a][0]-os,seats[a][1]-oa)-Math.hypot(seats[b][0]-os,seats[b][1]-oa))
   if(free.length){board(bot,bus,free[0]);return}
  }
  standIn(bot,bus,owner.car===bus.id?busStandFrom(owner.seat,bus):worldToBus(bus,owner.x,owner.z))
 }
 // Standing on the floor of the bus or cabin, as close to `from` (side, along) as there is room.
 const standIn=(bot,bus,from=bot.car===bus.id?busStandFrom(bot.seat,bus):worldToBus(bus,bot.x,bot.z))=>{
  let spot=null
  for(const [ds,da] of [[0,-.7],[0,.7],[.55,0],[-.55,0],[0,-1.4],[0,1.4],[.55,-.7],[-.55,.7]]){
   if(busFloorFree(from.side+ds,from.along+da,bus)){spot={side:from.side+ds,along:from.along+da};break}
  }
  spot??=busFloorFree(0,0,bus)?{side:0,along:0}:{...busStandFrom(0,bus)}
  const at=busToWorld(bus,spot.side,spot.along)
  Object.assign(bot,{car:-1,seat:-1,bus:bus.id,busSide:spot.side,busAlong:spot.along,x:at.x,z:at.z,busX:at.x,busZ:at.z,y:cabinFloor(bus),vy:0,knockX:0,knockZ:0,moveX:0,moveZ:0,running:false})
  bot.warped++;bot.mind.path=[]
 }
 // A seat in the owner's car (or camper): the wheel when free and allowed, else any seat left.
 const seatFor=(bot,car,owner)=>{
  const taken=takenSeats(car,bot),seats=specOf(car).seatsAt.map((_,i)=>i).filter(i=>!taken.has(i)&&!camperBedSeat(car,i))
  return wantsWheel(bot,car,owner)?0:seats.find(i=>i!==0)
 }
 // On foot to (x, z): true once within `near`. Only when it gets no closer for 5 s (a wall,
 // water) or is very far does it hop to the spot.
 const walkUp=(bot,key,x,z,near,time,dt)=>{
  const m=bot.mind,d=Math.hypot(x-bot.x,z-bot.z)
  if(d<near){stop(bot);m.walk=null;return true}
  const w=m.walk?.key===key?m.walk:(m.walk={key,best:Infinity,at:time})
  if(d<w.best-.4){w.best=d;w.at=time}
  if(d>catchUp||time-w.at>5000){
   if(clearAt(x,z,open,0)){Object.assign(bot,{x,z,y:0,vy:0,knockX:0,knockZ:0});bot.warped++;bot.mind.path=[];w.best=Infinity;w.at=time}
   else if(hopTo(bot,x,z)){w.best=Infinity;w.at=time}
   return false
  }
  head(bot,x,z,2,dt,open,time);return false
 }
 // Brakes when it holds the wheel of a moving car: true while still rolling.
 const braking=(bot,car)=>{
  if(bot.seat!==0)return false
  driveTo?.(car,null)
  if(Math.abs(car.speed??0)>.4){bot.gas=car.speed>0?-1:1;return true}
  return false
 }

 // One tick of following. order 'stay': stays put (but still rides along / gets off with the
 // owner). fight: called instead of following on foot while it has someone to fight.
 // wheel: false and it never takes the driver's seat (the 비서봇 window's 운전대 setting).
 function follow(bot,owner,time,dt,{order='follow',leader=null,fight=null,wheel=true}={}){
  const m=bot.mind
  m.wheel=wheel
  bot.gas=0;bot.steer=0
  const ownerCar=owner.car>=0&&!owner.respawnAt?cars[owner.car]:null
  // The bus or cabin the owner is in (sitting or standing): the robot rides along in it.
  const ownerCabin=owner.respawnAt?null:owner.bus>=0?cars[owner.bus]:hasCabin(ownerCar)?ownerCar:null
  const riding=v=>v&&!v.gone&&v===ownerCabin&&!fight&&order!=='stay'
  if(bot.bus>=0){
   const bus=cars[bot.bus]
   if(!bus||bus.gone)bot.bus=-1
   else if(!riding(bus))offBus(bot,bus)
   else if(!isBus(bus)&&owner.car===bus.id){
    // The owner sat down in the camper: take the wheel (or a seat) as in any car.
    const seat=seatFor(bot,bus,owner)
    if(seat!==undefined){board(bot,bus,seat);m.busKey=busKeyOf(owner,bus)}
    else{stop(bot);face(bot,owner.x-bot.x,owner.z-bot.z,dt,8)}
    return
   }else{
    const key=busKeyOf(owner,bus)
    if(m.busKey!==key||key==='stand'&&Math.hypot(owner.x-bot.x,owner.z-bot.z)>2.6)onBus(bot,bus,owner)
    if(bot.bus>=0){stop(bot);face(bot,owner.x-bot.x,owner.z-bot.z,dt,8)}
    return
   }
  }
  if(fight&&bot.car<0){fight();return}
  // To the door of the bus (or of the camper the owner stands in) and in.
  if(ownerCabin&&bot.car<0&&riding(ownerCabin)&&(isBus(ownerCabin)||owner.bus===ownerCabin.id)){
   if(Math.abs(ownerCabin.speed??0)<(isBus(ownerCabin)?4:1.2)){
    const door=busDoorOutside(ownerCabin)
    // From the far side: round an end first (the nearer one that is open ground), then along
    // to the door. No way round: straight for the door (hopping there if stuck).
    const spec=specOf(ownerCabin),at=worldToBus(ownerCabin,bot.x,bot.z),far=at.side>-spec.w-.4
    // Going round takes 5 s at most (stuck on a corner, or flipping between the two ways
    // round at the end): then it hops to the door.
    if(!far)m.rounding=null;else if(m.rounding?.id!==ownerCabin.id)m.rounding={id:ownerCabin.id,since:time}
    if(m.rounding&&time-m.rounding.since>5000){
     m.roundFail=time+8000;m.rounding=null
     if(clearAt(door.x,door.z,open,0)){Object.assign(bot,{x:door.x,z:door.z,y:0,vy:0,knockX:0,knockZ:0});bot.warped++;m.path=[]}
    }
    if(far&&!(m.roundFail>time)){
     const ends=[at.along>=0?1:-1,at.along>=0?-1:1].map(k=>k*(spec.l+1.6)).filter(e=>{const p=busToWorld(ownerCabin,at.side,e),q=busToWorld(ownerCabin,-(spec.w+.9),e);return clearAt(p.x,p.z,open,0)&&clearAt(q.x,q.z,open,0)})
     if(ends.length){
      const e=ends[0],beside=Math.abs(at.along)<spec.l+.9,way=busToWorld(ownerCabin,beside?at.side:-(spec.w+.9),e)
      const w=m.walk,key='way'+ownerCabin.id+e+(beside?'a':'b')
      if(w?.key===key&&time-w.at>3000)m.roundFail=time+8000
      else{walkUp(bot,key,way.x,way.z,.3,time,dt);return}
     }
    }
    if(walkUp(bot,'bus'+ownerCabin.id,door.x,door.z,1.6,time,dt))onBus(bot,ownerCabin,owner)
    return
   }
  }
  // In a car with the owner (or the owner just got out of it).
  if(bot.car>=0){
   const car=cars[bot.car]
   if(!car||car.gone){bot.car=-1;bot.seat=-1}
   else if(isBus(car)){
    if(!riding(car)){if(!braking(bot,car))offBus(bot,car);return}
    // At the wheel but told not to drive: back to a seat (once it has stopped).
    if(bot.seat===0&&!wantsWheel(bot,car,owner)&&!braking(bot,car)){onBus(bot,car,owner);return}
    if(m.busKey!==busKeyOf(owner,car))onBus(bot,car,owner)
    return
   }
   else if(ownerCar!==car){
    if(braking(bot,car))return
    // The owner got up but is still in the camper's cabin: stand up inside beside them.
    if(hasCabin(car)&&riding(car)){onBus(bot,car,owner);return}
    leaveCar(bot)
   }else{
    // Take the wheel when the owner rides anywhere else (unless told not to: then off it,
    // to a free seat, once the car has stopped).
    if(bot.seat!==0&&wantsWheel(bot,car,owner))bot.seat=0
    if(bot.seat===0&&!wantsWheel(bot,car,owner)&&Math.abs(car.speed??0)<.4){const other=seatFor(bot,car,owner);if(other!==undefined)bot.seat=other}
    if(bot.seat===0&&!car.auto&&Math.abs(car.speed??0)>.3)bot.gas=car.speed>0?-1:1
    return
   }
  }
  if(ownerCar&&!isBus(ownerCar)){
   const seat=seatFor(bot,ownerCar,owner)
   // Walks up to the car and gets in there (no hopping in from afar). Once it drives off
   // without the robot, it just follows.
   if(seat!==undefined&&Math.abs(ownerCar.speed??0)<3){
    if(walkUp(bot,'car'+ownerCar.id,ownerCar.x,ownerCar.z,specOf(ownerCar).w+2,time,dt))board(bot,ownerCar,seat)
    return
   }
  }
  if(order==='stay'&&!ownerCar){stop(bot);return}
  // A step behind the owner — or behind the follower in front of it, so they form a line.
  const lead=leader&&!leader.respawnAt&&leader.car<0&&leader.bus<0&&owner.car<0&&owner.bus<0&&Math.hypot(leader.x-owner.x,leader.z-owner.z)<reach*3?leader:owner
  const behind=owner.car>=0?4:reach
  const tx=lead.x-Math.sin(lead.yaw)*behind,tz=lead.z-Math.cos(lead.yaw)*behind
  const far=Math.hypot(owner.x-bot.x,owner.z-bot.z),d=Math.hypot(lead.x-bot.x,lead.z-bot.z)
  if(far>catchUp||Math.abs(owner.y-bot.y)>2.5&&owner.car<0&&!owner.flying&&!owner.swimming&&!bot.swimming){if(warpNear(bot,owner))return}
  if(d>reach+.9)head(bot,tx,tz,d>7?2:1,dt,open,time)
  else{stop(bot);face(bot,lead.x-bot.x,lead.z-bot.z,dt,6)}
 }
 // Following on foot right now (not riding, not off somewhere): a follower may queue behind it.
 const walking=bot=>!bot.respawnAt&&bot.car<0&&bot.bus<0
 return {follow,leaveCar,offBus,board,standIn,hopTo,warpNear,walking}
}
