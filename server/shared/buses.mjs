// 버스 노선: robot-driven buses (game/buses.mjs) going round their stops, driving with the same
// autopilot as the taxis (shared/autopilot.mjs).
//  Stops (정류장) are map objects: the ones below are where they stand by default (the map editor
//  can move them), and more can be put down in the editor (additions of kind 'busStop'), numbered
//  on from the last default one in the order they were placed.
//  Lines (노선) are set here in code: which stops each numbered bus calls at, in order (round and
//  back to the first). A stop number the map does not have is left out.
import {storedMapLayout,sceneryAt} from './map-layout.mjs'
import {taxiLoop,cityTaxiLoop} from './taxi.mjs'

export const busRules={fare:5,dwell:4000,top:13,reach:7}
// A default stop: beside the plaza's ring road (or the city's loop), on the right of the lane.
const beside=(loop,i,name)=>{
 const n=loop.length,[x,z]=loop[i%n],[nx,nz]=loop[(i+1)%n],d=Math.hypot(nx-x,nz-z)||1
 const fx=(nx-x)/d,fz=(nz-z)/d
 // Right of the way the lane runs, a few metres off it, facing the road.
 return {x:+(x-fz*4.6).toFixed(2),z:+(z+fx*4.6).toFixed(2),yaw:+Math.atan2(fz,-fx).toFixed(3),name}
}
const ringStops=taxiLoop.length?[[0,'광장 서문'],[69,'꽃시계 앞'],[138,'남동 사거리'],[207,'광장 동문'],[276,'회전목마 광장'],[345,'노을 마을 입구']]
 .map(([i,name])=>beside(taxiLoop,Math.round(i*taxiLoop.length/416),name)):[]
const cityStops=cityTaxiLoop.length?[[0,'도시 동쪽'],[122,'도시 북쪽'],[245,'도시 서쪽'],[368,'도시 남쪽']]
 .map(([i,name])=>beside(cityTaxiLoop,Math.round(i*cityTaxiLoop.length/491),name)):[]
export const baseBusStops=[...ringStops,...cityStops].map((s,k)=>({...s,number:k+1}))
const firstAdded=baseBusStops.length+1
export const busStops=[
 ...baseBusStops.map(s=>{const moved=sceneryAt('busStop',s.x,s.z);return moved?{...s,x:moved.x,z:moved.z,yaw:moved.yaw??s.yaw}:s}),
 ...storedMapLayout.additions.filter(a=>a.kind==='busStop').map((a,k)=>({x:a.x,z:a.z,yaw:a.yaw??0,number:firstAdded+k,name:`${firstAdded+k}번 정류장`})),
]
export const busStopByNumber=new Map(busStops.map(s=>[s.number,s]))
// The lines. To change where a bus goes, change its stops here.
const baseBusLines=[
 {number:1,color:'#2f7de1',stops:[1,2,3,4,5,6]},
 {number:2,color:'#2fa84f',stops:[4,7,8,9,10]},
]
export const busLines=baseBusLines.map(l=>({...l,stops:l.stops.filter(n=>busStopByNumber.has(n))})).filter(l=>l.stops.length>=2)
export const busLineName=n=>`${n}번 버스`
