// 택시: taxis (robot drivers) going round the 광장 순환도로 in its right-hand lane. Called on the
// phone (전화 → 택시), the nearest free one comes; get in (F, the passenger seat), pick where to
// go on the map (M, right click) and the meter runs. Get out before the end and the driver goes
// "손님?"; walk off and he comes after you in the taxi, and when ramming fails he gets out with
// an AK-47. Knocked out: the fare is taken. The server's side is server/game/taxi.mjs.
import {plazaRing,plazaRingWidth,closedCurve} from './terrain.mjs'
import {cityRoadSpecs} from './city.mjs'
import {asphaltWidthForLanes,storedMapLayout} from './map-layout.mjs'

export const taxiRules={
 count:3,
 // Meter: the flag fall, then 1G for every 30 m driven with a passenger aboard.
 base:20,perMeter:1/30,
 lane:3,           // m right of the ring road's middle
 cruise:11,        // speed going round
 board:9,          // a called taxi waits this close (m)
 wait:60000,       // ms a called taxi waits before driving on
 warnAt:6,         // m the passenger may walk off before "너 뭐야!"
 chaseAt:14,
 rams:3,           // tries at running the runaway over before the AK-47
 giveUp:175,       // m: gone this far, the driver lets them go
 chaseFor:120000,  // ms before giving up
 shootRange:8.5,
 hailReach:22,hailWait:6000,minGold:100,pickupMisses:3,
 sorryReach:16,pardonFor:180000,fleeAt:40,fleeFor:25000,remountAt:30,
}
export const taxiFare=meters=>taxiRules.base+Math.floor(Math.max(0,meters)*taxiRules.perMeter)
// The loop the taxis drive: the ring road's middle line, moved into the right-hand lane (as
// driven: the points run in their stored order).
function inLane(line,offset=taxiRules.lane){
 const n=line.length
 return line.map((p,i)=>{
  const a=line[(i+n-1)%n],b=line[(i+1)%n],fx=b[0]-a[0],fz=b[1]-a[1],len=Math.hypot(fx,fz)||1
  return [+(p[0]-fz/len*offset).toFixed(2),+(p[1]+fx/len*offset).toFixed(2)]
 })
}
const rightLane=(width,lanes)=>lanes?width*.905/2*(1-.5/lanes):taxiRules.lane
export const taxiLoop=inLane(closedCurve(plazaRing,5),rightLane(plazaRingWidth,storedMapLayout.baseRoads['plaza-ring']?.lanes))
const citySpec=cityRoadSpecs.find(road=>road.key==='city-ring')
const cityEdit=storedMapLayout.baseRoads['city-ring']
const cityWidth=cityEdit?.width??(cityEdit?.lanes?asphaltWidthForLanes(cityEdit.lanes):citySpec.width)
export const cityTaxiLoop=cityEdit?.removed?[]:inLane(closedCurve(cityEdit?.points??citySpec.points,3),rightLane(cityWidth,cityEdit?.lanes))
// Where each taxi starts: evenly round the loop, facing along it.
export const taxiStarts=Array.from({length:taxiRules.count},(_,k)=>{
 const n=taxiLoop.length,i=Math.floor(k*n/taxiRules.count),[x,z]=taxiLoop[i],[nx,nz]=taxiLoop[(i+1)%n]
 return {x,z,yaw:Math.atan2(nx-x,nz-z),at:i,loop:taxiLoop}
})
if(cityTaxiLoop.length){
 const [x,z]=cityTaxiLoop[0],[nx,nz]=cityTaxiLoop[1]
 taxiStarts.push({x,z,yaw:Math.atan2(nx-x,nz-z),at:0,loop:cityTaxiLoop})
}
// The loop point nearest (x, z).
export function nearestOnLoop(x,z,loop=taxiLoop){
 let best=0,bestD=Infinity
 loop.forEach(([px,pz],i)=>{const d=Math.hypot(px-x,pz-z);if(d<bestD){bestD=d;best=i}})
 return best
}
