// 택시: taxis (robot drivers) going round the 광장 순환도로 in its right-hand lane. Called on the
// phone (전화 → 택시), the nearest free one comes; get in (F, the passenger seat), pick where to
// go on the map (M, right click) and the meter runs. Get out before the end and the driver goes
// "손님?"; walk off and he comes after you in the taxi, and when ramming fails he gets out with
// an AK-47. Knocked out: the fare is taken. The server's side is server/game/taxi.mjs.
import {plazaRing,closedCurve} from './terrain.mjs'

export const taxiRules={
 count:3,
 // Meter: the flag fall, then 1G for every 10 m driven with a passenger aboard.
 base:20,perMeter:1/30,
 lane:3,           // m right of the ring road's middle
 cruise:11,        // speed going round
 board:9,          // a called taxi waits this close (m)
 wait:60000,       // ms a called taxi waits before driving on
 warnAt:6,         // m the passenger may walk off before "너 뭐야!"
 chaseAt:14,
 rams:3,           // tries at running the runaway over before the AK-47
 giveUp:150,       // m: gone this far, the driver lets them go
 chaseFor:120000,  // ms before giving up
 shootRange:20,
}
export const taxiFare=meters=>taxiRules.base+Math.floor(Math.max(0,meters)*taxiRules.perMeter)
// The loop the taxis drive: the ring road's middle line, moved into the right-hand lane (as
// driven: the points run in their stored order).
export const taxiLoop=(()=>{
 const line=closedCurve(plazaRing,5),n=line.length
 return line.map((p,i)=>{
  const a=line[(i+n-1)%n],b=line[(i+1)%n],fx=b[0]-a[0],fz=b[1]-a[1],len=Math.hypot(fx,fz)||1
  return [+(p[0]-fz/len*taxiRules.lane).toFixed(2),+(p[1]+fx/len*taxiRules.lane).toFixed(2)]
 })
})()
// Where each taxi starts: evenly round the loop, facing along it.
export const taxiStarts=Array.from({length:taxiRules.count},(_,k)=>{
 const n=taxiLoop.length,i=Math.floor(k*n/taxiRules.count),[x,z]=taxiLoop[i],[nx,nz]=taxiLoop[(i+1)%n]
 return {x,z,yaw:Math.atan2(nx-x,nz-z),at:i}
})
// The loop point nearest (x, z).
export function nearestOnLoop(x,z){
 let best=0,bestD=Infinity
 taxiLoop.forEach(([px,pz],i)=>{const d=Math.hypot(px-x,pz-z);if(d<bestD){bestD=d;best=i}})
 return best
}
