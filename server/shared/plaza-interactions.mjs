import {veins,atRock,dealer,smith,nearSmith} from './mining.mjs'
import {canReachCar,freeSeat,isTube} from './cars.mjs'
import {camps,tents,treeHouses,carousel,playOffsets,swingFrame,seesaw,roundabout} from './terrain.mjs'
import {createPlayground} from './playground-motion.mjs'

import {clearAt,groundAt,houseAt,houses,props,doors,marshmallowBoxes,fountainSite} from './world.mjs'
import {shops,counterNear,shopPoint,gachaLocations,nearGachaLocation} from './shops.mjs'
import {grandma} from './cocoa.mjs'
import {bellRinger,kettle} from './charity.mjs'
import {cafeTables,chairSpots} from './boardgames.mjs'
import {buildings} from './city.mjs'
import {buildingParts,buildingLocalParts,toWorld,insideBuilding} from './buildings.mjs'
import {center,clerks,clerkReach} from './center.mjs'
import {hideTrader} from './jungle.mjs'
import {estates,mansionSeats,mansionFurniture,mansionInteractionPoints} from './mansion.mjs'
import {villaSeats,villaFurniture,villaInteractionPoints} from './villas.mjs'
import {observatoryInteractionPoints} from './observatory.mjs'
import {sectorAt,apartmentSeats,apartmentFurniture,apartmentInteractionPoints} from './apartments.mjs'
import {napSpots} from './nap.mjs'
import {nearDealer,dealerBot} from './dealer.mjs'
import {halls,nearKeeper,hallKeeper,parkingSpots,parkingReach} from './realty.mjs'
import {sunbeds,foodChairs,foodStalls,stallNear,cabanaBeds,waterCannons,cannonSeat} from './waterpark.mjs'

// The sofas and stools inside city buildings (크레이지 센터 included): one seat per stool, a seat
// every metre or so along a sofa. A sofa faces away from the wall its back is to (the same rule the
// screen draws it by); a stool faces the nearest table on its floor (the last steps onto a stool
// brush the table, so they are not checked).
export function buildingSeats(b){
 const parts=buildingLocalParts(b),out=[]
 for(const p of parts){
  if(p.kind!=='sofa'&&p.kind!=='stool')continue
  const sofa=p.kind==='sofa',along=p.w>p.d
  let yaw=0
  if(sofa)yaw=along?(p.z>0?Math.PI:0):(p.x>0?-Math.PI/2:Math.PI/2)
  else{
   const table=parts.filter(t=>t.kind==='table'&&t.level===p.level).sort((a,c)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(c.x-p.x,c.z-p.z))[0]
   if(table&&Math.hypot(table.x-p.x,table.z-p.z)<2.5)yaw=Math.atan2(table.x-p.x,table.z-p.z)
  }
  const long=sofa?Math.max(p.w,p.d)*2:0,count=sofa?Math.max(1,Math.round(long/1)):1
  for(let i=0;i<count;i++){
   const side=sofa?(i-(count-1)/2)*long/count:0,ahead=sofa?Math.min(p.w,p.d)*.25:0
   const lx=p.x+(along?side:0)+Math.sin(yaw)*ahead,lz=p.z+(along?0:side)+Math.cos(yaw)*ahead
   const [x,z]=toWorld(b,lx,lz)
   out.push({x:+x.toFixed(3),z:+z.toFixed(3),y:p.bottom+(sofa?.44:p.top-p.bottom),minY:p.bottom-.12,building:b,
    yaw:yaw+b.yaw,reach:sofa?1.5:1.2,kind:'stool',...(sofa?{sofa:true}:{}),exitSide:side<0?-1:1,
    // The way in is checked above the sofa's back (the sofa itself does not block it). A stool is
    // tucked against its table, so the short way onto it (within 1 m) is not checked.
    clearY:p.top+.02,level:p.bottom,...(sofa?{}:{clearRun:0,reach:1})})
  }
 }
 return out
}
// Two seats per bench, side by side along it, facing the way the bench faces.
export const seats=[
 ...props.flatMap(({kind,x,z,yaw,seatY},prop)=>kind==='bench'?[-.47,.47].map(side=>({
  x:x+Math.cos(yaw)*side,z:z-Math.sin(yaw)*side,y:seatY,yaw,reach:1.6,kind,prop
 })):[]),
 ...props.flatMap((p,id)=>p.kind==='stool'?[{x:p.x,z:p.z,y:.48,yaw:p.x>houses[p.house][0]?-Math.PI/2:Math.PI/2,reach:1.15,kind:'stool',prop:id}]:[]),
 // Beds: lie down in the middle of the mattress, head on the pillow, feet towards the foot end
 // (yaw points from head to feet). Only the small-house beds can be knocked over.
 ...props.flatMap((p,id)=>p.kind==='bed'?[{x:p.x,z:p.z,y:.55,yaw:0,reach:1.75,kind:'bed',prop:id}]:[]),
 ...buildings.flatMap(b=>buildingParts(b).filter(part=>part.kind==='bed').map(part=>({
  x:part.x,z:part.z,y:part.bottom+.55,minY:part.bottom-.12,building:b,yaw:b.yaw,reach:1.75,kind:'bed'
 }))),
 ...buildings.flatMap(buildingSeats),
 // 보드게임 카페 chairs: sitting at a table with a game joins it.
 ...cafeTables.flatMap((t,table)=>chairSpots(t).map(c=>({x:c.x,z:c.z,y:.5,yaw:c.yaw,reach:1.3,kind:'cafeChair',table,slot:c.slot}))),
 ...estates.flatMap(e=>mansionSeats.map(e.offset)),...villaSeats,
 // 크레이지 베이: lie down on a sunbed (head at the back end), sit at the food court upstairs.
 ...sunbeds.map(b=>({x:b.x,z:b.z,y:.5,yaw:b.yaw,reach:1.75,kind:'bed',sunbed:true})),
 ...foodChairs.map(c=>({x:c.x,z:c.z,y:c.y,yaw:c.yaw,minY:c.floor-.3,reach:1.3,kind:'chair'})),
 // The cabanas' day beds.
 ...cabanaBeds.map(b=>({x:b.x,z:b.z,y:b.y,yaw:b.yaw,minY:-.1,reach:1.6,kind:'bed',sunbed:true})),
 // 잠수 카펫 (shared/nap.mjs): lie down under a blanket.
 ...napSpots.map(s=>({...s,reach:1.6,kind:'bed',nap:true})),
 // 아파트A: the sofas, dining chairs and beds of every flat.
 ...apartmentSeats
]
// 회전목마: it turns at a fixed rate on the server's clock (everyone sees the same angle) and its
// eight horses are seats that go round with it, bobbing up and down. turnCarousel moves them; the
// server calls it every tick and the client every frame.
export const carouselSpeed = .55, horseRing = 4.3, horseCount = 8, horseGripZ = .47
export const carouselAngleAt = ms => (ms / 1000 * carouselSpeed) % (Math.PI * 2)
export const horseLift = (i, angle) => Math.sin(angle * 4 + i * 1.3) * .28
let spin = 0
export const carouselAngle = () => spin
// Horse i: where its saddle is and which way it faces (along the way it moves).
export function horsePlace(i, angle) {
 const phi = i / horseCount * Math.PI * 2 - angle
 return {x: carousel.x + Math.cos(phi) * horseRing, z: carousel.z + Math.sin(phi) * horseRing,
  y: 1.62 + horseLift(i, angle), yaw: Math.atan2(Math.sin(phi), -Math.cos(phi))}
}
const horses = Array.from({length: horseCount}, (_, horse) => ({x: 0, z: 0, y: 0, yaw: 0, reach: 1.9, kind: 'horse', horse}))
export function turnCarousel(angle) {
 spin = angle
 for (const seat of horses) Object.assign(seat, horsePlace(seat.horse, angle))
}
seats.push(...horses)
turnCarousel(0)

// 꼬마 놀이터: turns the simulated equipment angles into seat positions.
export {swingFrame, seesaw, roundabout}
export const swingXs = [swingFrame.x - 1.05, swingFrame.x + 1.05]
export const rideStates=playOffsets.map(()=>createPlayground())
export const rideState=rideStates[0]
const rideSeats = [
 ...swingXs.map((x, i) => ({x, z: swingFrame.z, y: .7, yaw: 0, reach: 1.7, kind: 'swing', ride: i})),
 ...[-1, 1].map(end => ({x: seesaw.x + end * 1.75, z: seesaw.z, y: .75, yaw: end > 0 ? -Math.PI / 2 : Math.PI / 2, reach: 1.6, kind: 'seesaw', ride: 2, end})),
 ...[0, 1, 2, 3].map(slot => ({x: 0, z: 0, y: roundabout.top + .38, yaw: 0, reach: 1.7, kind: 'spinner', ride: 3, slot}))
]
export const firstRideSeat = seats.length
const rideGroups=playOffsets.map(({x,z},site)=>rideSeats.map(s=>({...s,site,x:s.x+x,z:s.z+z})))
seats.push(...rideGroups.flat())
// 워터 놀이터: a stool behind each water cannon. It swings round with the cannon (aimCannons).
export const firstCannonSeat = seats.length
seats.push(...waterCannons.map((w, cannon) => ({...cannonSeat(w, w.yaw), y: w.y + .55, yaw: w.yaw, reach: 1.7, kind: 'cannon', cannon, ...(w.y ? {minY: w.y - .3} : {})})))
for(const f of [...estates.flatMap(e=>mansionFurniture.map(e.offset)),...villaFurniture,...apartmentFurniture]){
 if(f.kind==='wardrobe')seats.push({x:f.x,z:f.z,y:f.y,yaw:f.yaw,kind:'wardrobe',reach:1.55,minY:f.y-.2,level:f.y,clearRun:0,clearY:f.y})
}
for(const b of buildings){
 for(const f of buildingLocalParts(b)){
  if(f.kind!=='wardrobe')continue
  const [x,z]=toWorld(b,f.x,f.z)
  seats.push({x,z,y:f.bottom,yaw:b.yaw-Math.PI/2,kind:'wardrobe',reach:1.55,minY:f.bottom-.2,level:f.bottom,clearRun:0,clearY:f.bottom,building:b})
 }
}
export function aimCannons(yaws) {
 yaws.forEach((yaw, i) => Object.assign(seats[firstCannonSeat + i], cannonSeat(waterCannons[i], yaw), {yaw}))
}
// 기존 좌석 번호를 유지하기 위해 야영지 좌석은 끝에 추가한다.
for(const [x,z] of tents)seats.push({kind:'bed',tent:true,x,z,y:.24,yaw:0,reach:3.85})
for(const {x,y,z} of treeHouses)seats.push({kind:'bed',treeBed:true,x:x-2.28,z:z+.15,y:y+.57,yaw:0,level:y,minY:y-.2,reach:2})
// Seat indices can differ between map layouts. The cannon number is independent of other furniture.
export function seatIndexForSnapshot(player) {
 const id=player?.sitting??-1
 if(id<0)return -1
 const cannon=player.sittingCannon
 if(Number.isInteger(cannon)&&cannon>=0&&cannon<waterCannons.length)return firstCannonSeat+cannon
 const distance=seat=>{
  if(!seat||Math.abs(seat.y-player.y)>.8)return Infinity
  const gap=Math.hypot(seat.x-player.x,seat.z-player.z)
  const moving=seat.kind==='cannon'||seat.kind==='horse'||seat.ride!==undefined
  return gap<=(moving?2.35:.8)?gap:Infinity
 }
 if(distance(seats[id])<Infinity)return id
 let closest=Infinity,best=-1
 for(const [index,seat] of seats.entries()){
  const gap=distance(seat)
  if(gap<closest){closest=gap;best=index}
 }
 return best
}
export function moveRides({swings,tilt,turn}=rideState,site=0) {
 const offset=playOffsets[site]
 for (const seat of rideGroups[site]) {
  if (seat.kind === 'swing') {
   const a = swings[seat.ride]
   seat.z = offset.z+swingFrame.z + Math.sin(a) * swingFrame.rope
   seat.y = swingFrame.top - Math.cos(a) * swingFrame.rope
  } else if (seat.kind === 'seesaw') {
   seat.x = offset.x+seesaw.x + seat.end * 1.75 * Math.cos(tilt)
   seat.y = .75 + seat.end * 1.75 * Math.sin(tilt)
  } else {
   const phi = turn + seat.slot * Math.PI / 2 + Math.PI / 4
   seat.x = offset.x+roundabout.x + Math.cos(phi) * roundabout.ring
   seat.z = offset.z+roundabout.z + Math.sin(phi) * roundabout.ring
   seat.yaw = Math.atan2(-Math.cos(phi), -Math.sin(phi))
  }
 }
}
rideStates.forEach((pose,site)=>moveRides(pose,site))
export function seatAvailable(seat,open){return !!seat&&(seat.prop===undefined||!open?.knocked?.has(seat.prop))}
function reachableSeats(player,open,taken){
 const result=[]
 for(const [id,seat] of seats.entries()){
  const range=Math.hypot(seat.x-player.x,seat.z-player.z)
  if(range>seat.reach||taken.has(id)||!seatAvailable(seat,open))continue
  if(seat.minY!==undefined&&player.y<seat.minY)continue
  if(seat.tent){
   if(player.z>seat.z+1.8&&Math.abs(player.x-seat.x)<1.55&&player.y<.5)
    result.push({kind:'seat',id,x:seat.x,z:seat.z+1.8,range:range-1.8})
   continue
  }
  if(seat.building&&!insideBuilding(seat.building,player.x,player.z))continue
  if(player.y>seat.y+.35||seat.kind==='swing'&&seat.y-player.y>1.3||houseAt(player.x,player.z)!==houseAt(seat.x,seat.z))continue
  if(seat.kind==='wardrobe'){
   const exit=standFrom(seat,open)
   if(!exit||Math.hypot(exit.x-player.x,exit.z-player.z)>1.55||
    !clearAt((exit.x+player.x)/2,(exit.z+player.z)/2,open,player.y))continue
  }
  let reachable=true
  // Check the whole path at seat height so the seat itself does not block entry.
  for(let t=.15;t<(seat.clearRun??1);t+=.15)if(!clearAt(player.x+(seat.x-player.x)*t,player.z+(seat.z-player.z)*t,open,seat.clearY??seat.y+.05)){reachable=false;break}
  if(reachable)result.push({kind:'seat',id,x:seat.x,z:seat.z,range})
 }
 return result
}
export function nearbySeat(player,open,taken){
 return reachableSeats(player,open,taken).sort((a,b)=>a.range-b.range)[0]?.id??-1
}
export function standFrom(seat,open){
 if(seat.tent){
  for(const dx of [0,1,-1])if(clearAt(seat.x+dx,seat.z+2.65,open,0))return {x:seat.x+dx,z:seat.z+2.65,y:0}
  return null
 }
 const bed=seat.kind==='bed',horse=seat.kind==='horse'||seat.ride!==undefined
 const side=(seat.exitSide??1)*Math.PI/2
 // Sofas and stools in city buildings stand among tables and armrests: fan out from straight ahead
 // round to behind, a little farther each time, until there is floor to stand on.
 const fan=seat.clearY!==undefined?[.8,1.2,1.6,2].flatMap(dist=>[0,1,-1,2,-2,3,-3,4,-4,5,-5,6,-6,8].map(k=>[k*Math.PI/8,dist])):null
 // A mansion sofa stands deep: step out a little farther when the first spot still touches it.
 const angles=bed||horse?[side,-side,0,Math.PI]:[0,-Math.PI/2,Math.PI/2,Math.PI]
 const reach=seat.level!==undefined&&!bed?[0,1.5,1.8]:[0]
 for(const [angle,fanDist] of fan??reach.flatMap(d=>angles.map(a=>[a,d]))){
  const yaw=seat.yaw+angle,dist=fanDist||(seat.level!==undefined?(bed?2.05:1.22):bed?(angle===0||angle===Math.PI?1.5:1.25):horse?.9:seat.kind==='bench'?1.1:.7)
  const x=seat.x+Math.sin(yaw)*dist,z=seat.z+Math.cos(yaw)*dist,y=groundAt(x,z,seat.y+.02,open)
  if(seat.minY!==undefined&&y<seat.minY)continue
  // Get up onto the floor, not onto the low table in front of a sofa.
  if(seat.level!==undefined&&y>seat.level+.1)continue
  if(seat.building&&!insideBuilding(seat.building,x,z))continue
  if(houseAt(x,z)===houseAt(seat.x,seat.z)&&clearAt(x,z,open,y))return {x,z,y}
 }
 return null
}
export const nearFountain=({x,y,z})=>y<.65&&Math.hypot(x-fountainSite.x,z-fountainSite.z)<3.75
export const campfires=camps
export const nearClerk=(player,clerk)=>Math.abs(player.y??0)<.75&&insideBuilding(center,player.x,player.z)&&
 Math.hypot(clerk.x-player.x,clerk.z-player.z)<clerkReach

export function chooseVehicle(player,cars,players,open,yaw,mayTakeSeat=()=>true){
 const candidates=[]
 for(const car of cars){
  if(!canReachCar(player,car,open))continue
  const taken=new Set(players.filter(p=>p.hp>0&&p.car===car.id).map(p=>p.seat))
  for(const seat of [0,1])if(!mayTakeSeat(car,seat))taken.add(seat)
  const seat=freeSeat(player,car,taken)
  if(seat>=0)candidates.push({kind:'car',id:car.id,seat,x:car.x,z:car.z})
 }
 return facing(player,candidates,yaw)
}
export function canReachOutdoorParking(player,spot){
 return Boolean(spot)&&Math.abs(player.y??0)<.75&&houseAt(player.x,player.z)<0&&
  Math.abs(player.x-spot.x)<spot.w+parkingReach*.6&&Math.abs(player.z-spot.z)<spot.d+.9
}
export function chooseInteraction(player,players,open,yaw,vehicles=[]){
 const active=players.filter(p=>p.hp>0)
 const taken=new Set(active.map(p=>p.sitting))
 const candidates=reachableSeats(player,open,taken)
 const sector=sectorAt(player)
 if(sector)candidates.push({kind:'mansionGarage',id:sector.number,x:sector.x,z:sector.z})
 candidates.push(...[...mansionInteractionPoints(player),...observatoryInteractionPoints(player),...villaInteractionPoints(player),...apartmentInteractionPoints(player)].filter(p=>clearAt((player.x+p.x)/2,(player.z+p.z)/2,open,player.y)))
 for(const [site,offset] of playOffsets.entries())if(Math.abs(player.x-offset.x-swingFrame.x)<swingFrame.half&&player.z-offset.z<swingFrame.z+.2&&Math.abs(player.y-groundAt(player.x,player.z,player.y+.42,open))<.45){
  for(let i=0;i<swingXs.length;i++){
   const id=firstRideSeat+site*rideSeats.length+i,seat=seats[id],behind=seat.z-player.z
   if(taken.has(id)&&Math.abs(seat.x-player.x)<.8&&behind>=.46&&behind<1.85&&Math.abs(seat.y-player.y)<1.35)
    candidates.push({kind:'swingPush',id,x:seat.x,z:seat.z})
  }
 }
 const carried=vehicles.find(v=>isTube(v)&&v.heldBy&&v.heldBy===player.id)
 if(carried)return {kind:'tube',id:carried.id,x:player.x,z:player.z}
 for(const v of vehicles){
  if(isTube(v)&&!v.heldBy&&!active.some(p=>p.car===v.id)&&player.y<.8&&Math.hypot(v.x-player.x,v.z-player.z)<2.2)
   candidates.push({kind:'tube',id:v.id,x:v.x,z:v.z})
 }
 if(Math.abs(player.y)<.75)campfires.forEach(({x,z},id)=>{
  // Only right up at the stones (they sit 1.1 m out; a duck can stand 1.6 m from the middle).
  if(Math.hypot(x-player.x,z-player.z)<2.2)candidates.push({kind:'campfire',id,x,z})
 })
 if(Math.abs(player.y)<.75)marshmallowBoxes.forEach(({x,z},id)=>{
  if(Math.hypot(x-player.x,z-player.z)<1.5)candidates.push({kind:'marshmallow',id,x,z})
 })
 doors.forEach(({x,z,bottom,lift},id)=>{
  if(!lift&&(bottom===undefined?player.y<1.3:Math.abs(player.y-bottom)<.65)&&Math.hypot(x-player.x,z-player.z)<2.1)candidates.push({kind:'door',id,x,z})
 })
 if(nearFountain(player))candidates.push({kind:'fountain',id:0,...fountainSite})
 if(Math.abs(player.y??0)<.8){
  if(nearSmith(player))candidates.push({kind:'smith',id:0,...smith})
  veins.forEach((rock,id)=>{if(atRock(player,rock))candidates.push({kind:'mine',id,x:rock.x,z:rock.z})})
  if(Math.hypot(player.x-dealer.x,player.z-dealer.z)<3.9)candidates.push({kind:'oreDealer',id:0,...dealer})
  if(hideTrader&&Math.hypot(player.x-hideTrader.x,player.z-hideTrader.z)<2.4)candidates.push({kind:'hideTrader',id:0,...hideTrader})
  for(const p of players)if(p.wildlife&&p.hp<=0&&p.lootable&&Math.hypot(player.x-p.x,player.z-p.z)<2.4&&clearAt((player.x+p.x)/2,(player.z+p.z)/2,open,0))
   candidates.push({kind:'wildlifeLoot',id:p.number??Number(p.id),x:p.x,z:p.z})
 }
 // A 시민봇 close by (not while it is angry): press E to talk.
 for(const p of active)if(p.npc==='citizen'&&!p.angry&&!p.mind?.chase&&Math.abs((p.y??0)-(player.y??0))<1.5&&Math.hypot(p.x-player.x,p.z-player.z)<2.6)
  candidates.push({kind:'talk',id:p.number??0,x:p.x,z:p.z})
 // A 비서봇 on foot close by: E opens its window (hire it, or give orders to your own).
 for(const p of active)if(p.npc==='assistant'&&!p.respawnAt&&!(p.hp<=0)&&!((p.car??-1)>=0)&&Math.abs((p.y??0)-(player.y??0))<1.5&&Math.hypot(p.x-player.x,p.z-player.z)<2.8)
  candidates.push({kind:'assistant',id:p.desk??p.assistant?.desk??0,x:p.x,z:p.z})
 // An AI 오리 on foot close by: E takes a free one along, or sends yours home.
 for(const p of active)if(p.npc==='aiduck'&&!p.respawnAt&&!(p.hp<=0)&&!((p.car??-1)>=0)&&!((p.bus??-1)>=0)&&Math.abs((p.y??0)-(player.y??0))<1.5&&Math.hypot(p.x-player.x,p.z-player.z)<2.8)
  candidates.push({kind:'aiduck',id:p.home??p.aiduck?.no??0,x:p.x,z:p.z})
 // An NPC made in the admin program (not while it is after someone): E to talk.
 for(const p of active)if(p.npc==='custom'&&!p.monster&&!p.wildlife&&!p.angry&&!p.mind?.chase&&!p.respawnAt&&!(p.hp<=0)&&Math.abs((p.y??0)-(player.y??0))<1.5&&Math.hypot(p.x-player.x,p.z-player.z)<2.6)
  candidates.push({kind:'npc',id:p.number??0,x:p.x,z:p.z})
 // 코코아 할머니 close by: press E and she asks if you would like a cup of cocoa.
 for(const p of active)if(p.npc==='grandma'&&!(p.frozen>0)&&Math.abs((p.y??0)-(player.y??0))<1.5&&Math.hypot(p.x-player.x,p.z-player.z)<grandma.reach)
  candidates.push({kind:'grandma',id:p.number??0,x:p.x,z:p.z})
 // 구세군 by the Christmas tree: E and he asks for a 100G gift; E at the red pot shows the totals.
 for(const p of active)if(p.npc==='bell'&&!(p.frozen>0)&&Math.abs((p.y??0)-(player.y??0))<1.5&&Math.hypot(p.x-player.x,p.z-player.z)<bellRinger.reach)
  candidates.push({kind:'bell',id:p.number??0,x:p.x,z:p.z})
 // 크레이지 베이's food court: at a counter, E and the cook hands you that food.
 {const stall=stallNear(player);if(stall>=0)candidates.push({kind:'food',id:stall,x:foodStalls[stall].x,z:foodStalls[stall].z})}
 if(Math.abs(player.y??0)<.75&&Math.hypot(kettle.x-player.x,kettle.z-player.z)<kettle.reach)candidates.push({kind:'kettle',id:0,x:kettle.x,z:kettle.z})
 // 크레이지 센터: the bots behind the counter, from the lobby side (inside, on the ground floor).
 clerks.forEach((clerk,id)=>{
  if(nearClerk(player,clerk))candidates.push({kind:'clerk',id,x:clerk.x,z:clerk.z})
 })
 // 자동차 가게: 딜러봇 behind the desk (the car window opens on the client).
 if(nearDealer(player))candidates.push({kind:'dealer',id:0,x:dealerBot.x,z:dealerBot.z})
 // 부동산 / 옷가게 / 스킬 가게: the keeper behind the counter (the window opens on the screen).
 halls.forEach((hall,id)=>{if(nearKeeper(hall,player.x,player.z,player.y)){const k=hallKeeper(hall);candidates.push({kind:'hall',id,x:k.x,z:k.z})}})
 // The homes' outdoor parking spaces (노을 마을, 솔바람 저택): the owner takes a car out there.
 parkingSpots.forEach((p,id)=>{
  if(canReachOutdoorParking(player,p))candidates.push({kind:'parking',id,x:p.x,z:p.z})
 })
 // At a shop's counter: talk to the merchant (the trade window opens on the client).
 const shop=counterNear(player.x,player.z,player.y)
 if(shop>=0){const s=shops[shop],[x,z]=shopPoint(s,s.merchant.x,s.merchant.z);candidates.push({kind:'shop',id:shop,x,z})}
 for(const at of gachaLocations)if(nearGachaLocation(player,at))candidates.push({kind:'gachaMachine',id:at.slot,x:at.x,z:at.z})
 return facing(player,candidates,yaw)
}
function facing(player,candidates,yaw){
 let best,bestScore=Infinity
 for(const candidate of candidates){
  const dx=candidate.x-player.x,dz=candidate.z-player.z,distance=Math.hypot(dx,dz)
  const dot=Number.isFinite(yaw)&&distance>.05?(dx*Math.sin(yaw)+dz*Math.cos(yaw))/distance:0
  const score=distance+(Number.isFinite(yaw)?(1-dot)*2.6:0)
  if(score<bestScore){best=candidate;bestScore=score}
 }
 return best
}
