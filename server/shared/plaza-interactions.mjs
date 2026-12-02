import {canReachCar,freeSeat} from './cars.mjs'
import {warps} from './terrain.mjs'
import {benches,clearAt,groundAt,houseAt,houses,props,doors} from './world.mjs'
import {cityBenches,parkBenches,kerb} from './city.mjs'

const benchSeats=(list,y,turned=true)=>list.flatMap(([x,z,yaw=0])=>{
 if(!turned)yaw=0
 return [-.47,.47].map(side=>({x:x+Math.cos(yaw)*side,z:z-Math.sin(yaw)*side,y,yaw,reach:1.6,kind:'bench'}))
})
export const seats=[
 ...benchSeats(benches,.685,false),
 ...benchSeats(cityBenches,kerb+.66),
 ...benchSeats(parkBenches,kerb+.664),
 ...props.flatMap((p,id)=>p.kind==='stool'?[{x:p.x,z:p.z,y:.48,yaw:p.x>houses[p.house][0]?-Math.PI/2:Math.PI/2,reach:1.15,kind:'stool',prop:id}]:[])
]
export function seatAvailable(seat,open){return !!seat&&(seat.prop===undefined||!open?.knocked?.has(seat.prop))}
function reachableSeats(player,open,taken){
 const result=[]
 for(const [id,seat] of seats.entries()){
  if(taken.has(id)||!seatAvailable(seat,open))continue
  const range=Math.hypot(seat.x-player.x,seat.z-player.z)
  if(range>seat.reach||player.y>seat.y+.35||houseAt(player.x,player.z)!==houseAt(seat.x,seat.z))continue
  let reachable=true
  // Check the whole path at seat height so the seat itself does not block entry.
  for(let t=.15;t<1;t+=.15)if(!clearAt(player.x+(seat.x-player.x)*t,player.z+(seat.z-player.z)*t,open,seat.y+.05)){reachable=false;break}
  if(reachable)result.push({kind:'seat',id,x:seat.x,z:seat.z,range})
 }
 return result
}
export function nearbySeat(player,open,taken){
 return reachableSeats(player,open,taken).sort((a,b)=>a.range-b.range)[0]?.id??-1
}
export function standFrom(seat,open){
 for(const angle of [0,-Math.PI/2,Math.PI/2,Math.PI]){
  const yaw=seat.yaw+angle,dist=seat.kind==='bench'?1.1:.7
  const x=seat.x+Math.sin(yaw)*dist,z=seat.z+Math.cos(yaw)*dist,y=groundAt(x,z,seat.y+.02,open)
  if(houseAt(x,z)===houseAt(seat.x,seat.z)&&clearAt(x,z,open,y))return {x,z,y}
 }
 return null
}
export const nearFountain=({x,y,z})=>y<.65&&Math.hypot(x,z)<3.75

export function chooseInteraction(player,cars,players,open,yaw){
 const active=players.filter(p=>p.hp>0)
 const candidates=reachableSeats(player,open,new Set(active.map(p=>p.sitting)))
 for(const car of cars){
  if(!canReachCar(player,car,open))continue
  const seat=freeSeat(player,car,new Set(active.filter(p=>p.car===car.id).map(p=>p.seat)))
  if(seat>=0)candidates.push({kind:'car',id:car.id,seat,x:car.x,z:car.z})
 }
 if(player.y<.5)warps.forEach(({x,z},id)=>{
  if(Math.hypot(x-player.x,z-player.z)<2.6)candidates.push({kind:'warp',id,x,z})
 })
 if(player.y<1.3)doors.forEach(({x,z},id)=>{
  if(Math.hypot(x-player.x,z-player.z)<2.1)candidates.push({kind:'door',id,x,z})
 })
 if(nearFountain(player))candidates.push({kind:'fountain',id:0,x:0,z:0})
 let best,bestScore=Infinity
 for(const candidate of candidates){
  const dx=candidate.x-player.x,dz=candidate.z-player.z,distance=Math.hypot(dx,dz)
  const dot=Number.isFinite(yaw)&&distance>.05?(dx*Math.sin(yaw)+dz*Math.cos(yaw))/distance:0
  const score=distance+(Number.isFinite(yaw)?(1-dot)*2.6:0)
  if(score<bestScore){best=candidate;bestScore=score}
 }
 return best
}
