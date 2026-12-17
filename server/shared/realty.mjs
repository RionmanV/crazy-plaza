// 부동산, 옷가게 and 스킬 가게: walk-in halls with a duck keeper behind a counter, and the homes
// the 부동산 sells (노을 마을 1~10번지, each with one parking space beside it, and the 대저택).
// A home with an owner can be entered only by the owner and the guests they let in (내 집 app).
// Also 솔바람 저택 1~3호 (shared/villas.mjs), three parking spaces each.
import {apartmentHomes} from './apartments.mjs'
import {villaHomes} from './villas.mjs'
import {mansion} from './mansion.mjs'
import {applyShops,storedMapLayout,houseKey,objectRemoved} from './map-layout.mjs'

// 노을 마을: the five houses on the village road and five more behind them, on a lane of their own.
// Houses face +z (door on the front). Each one's parking space is on its east side, nose to +z.
export const villageRow = [-25, -12, 1, 14, 27]
export const villageFrontZ = 350, villageBackZ = 334, villageLaneZ = 342
export const villageBackHouses = villageRow.map(x => [x, villageBackZ])
// The space is right beside the house (its east wall at x + 3).
export const parkingOffset = 4.7
export const parkingSpace = {w: 1.55, d: 2.9}
export const villagePlots=[...villageRow.map(x=>[x,villageFrontZ]),...villageBackHouses]
function cottage(x,z,number){
 return {id:'village'+number,number,label:storedMapLayout.homeInfo?.['village'+number]?.name??'노을 마을 '+number+'번지',kind:'house',x,z,
  parking:{x:x+parkingOffset,z,yaw:0,...parkingSpace}}
}
export const villageHomes=villagePlots.map((plot,i)=>{
 if(objectRemoved(storedMapLayout,'houses',houseKey(plot)))return null
 const p=storedMapLayout.houses[houseKey(plot)]
 return cottage(p?.x??plot[0],p?.z??plot[1],i+1)
}).filter(Boolean)
for(const a of storedMapLayout.additions)if(a.kind==='home')villageHomes.push(cottage(a.x,a.z,a.number))
export const mansionHome = {id: 'mansion', label: '대저택', kind: 'mansion'}
export const homes = [...apartmentHomes,...villageHomes, ...villaHomes, ...(objectRemoved(storedMapLayout,'homes','mansion')?[]:[mansionHome]),...storedMapLayout.additions.filter(a=>a.kind==='mansion').map(a=>({id:'mansion'+a.number,kind:'mansion',label:'대저택 '+a.number+'호',x:a.x,z:a.z}))]
export const homeIds = homes.map(h => h.id)
export const homeLabel = id => storedMapLayout.homeInfo?.[id]?.name ?? homes.find(h => h.id === id)?.label ?? id
// The 부동산 list and the map: each home by its size (소형주택 3호), in that size's colour.
export const homeKinds = {apartmentA:{name:'아파트 A',color:'#30758d'},apartmentB:{name:'아파트 B',color:'#aa7736'},house: {name: '소형주택', color: '#35a865'}, villa: {name: '중형주택', color: '#3b82f6'}, mansion: {name: '대저택', color: '#a35fd6'}}
export const homeKindOf = id => homes.find(h => h.id === id)?.kind ?? null
export const homeShortName = id => {
 const h = homes.find(home => home.id === id)
 return storedMapLayout.homeInfo?.[id]?.name ?? (!h ? id : h.kind === 'mansion'||h.kind.startsWith('apartment') ? h.label : homeKinds[h.kind].name + ' ' + h.number + '호')
}
// Where a home stands (its middle), for the map.
export const homeSpot = id => {
 const h = homes.find(home => home.id === id)
 return !h ? null : h.id === 'mansion' ? {x: mansion.x, z: mansion.z} : {x: h.x, z: h.z}
}
export const defaultHomePrice = {apartmentA:20000,apartmentB:35000,house: 10000, villa: 40000, mansion: 100000}
export const maxGuests = 30
// How near a parking space you stand to take your car out there.
export const parkingReach = 3.4
// Every outdoor parking space that belongs to a home (노을 마을: one each; 솔바람 저택: three each):
// slot: its number within the home (the 대저택's garage bays are slots too, shared/homes.mjs).
export const parkingSpots = [
 ...villageHomes.map(h => ({home: h.id, slot: 0, label: h.label, ...h.parking})),
 ...villaHomes.flatMap(h => h.parking.map((p, slot) => ({home: h.id, slot, label: `${h.label} ${slot + 1}번 칸`, ...p}))),
]
export const parkingAt = (x, z) => parkingSpots.findIndex(p => Math.abs(x - p.x) < p.w + 1.6 && Math.abs(z - p.z) < p.d + 1.4)

// The halls. yaw: the way the front (and its doorway) faces, as for a car (0: +z).
export const hallWall = .25, hallHeight = 4, hallDoorHalf = 1.4
export const baseHalls = [
 // Where the 갈대 습지 was, at the end of its path from the fountain road.
 {kind: 'realty', label: '부동산', x: -60, z: 47, w: 5.5, d: 4.2, yaw: 0,
  keeper: {name: '부동산 오리', color: 4}, wall: '#f3e6cf', trim: '#7c5a3c', roof: '#b4634a'},
 // Off the path from 바람 전망대 to the 자동차 가게 (its east side), the doorway towards the path.
 {kind: 'apparel', label: '옷가게', x: 70.5, z: -95, w: 6, d: 4.5, yaw: -1.34,
  keeper: {name: '옷가게 오리', color: 3}, wall: '#f6e3ea', trim: '#9b4f6c', roof: '#d77a98'},
 // Off the road from the 갈림길 to 바람 전망대 (its west side): 마법사 오리 sells skills.
 {kind: 'skills', label: '스킬 가게', x: -1.4, z: -158.8, w: 6, d: 4.5, yaw: 1.92,
  keeper: {name: '마법사 오리', color: 0, clothing: {hat: 'wizardHat', top: 'wizardCloak'}}, wall: '#e4e0f4', trim: '#4b3f86', roof: '#5b4ba5'},
 {kind:'dojo',label:'무술도장',x:-62.15,z:13.24,w:8.6,d:7,yaw:-3.13,
  keeper:{name:'곰 사범',color:0,clothing:{hat:'mongkhon',top:'dobok'}},wall:'#f6e5ca',trim:'#70362b',roof:'#373e50'},
]
export const halls = applyShops(baseHalls,storedMapLayout,true)
// 도장 바닥과 판정은 동일한 로컬 좌표를 쓴다. 편집기에서 복제하거나 회전해도 함께 이동한다.
export const ring={x:-2.45,z:1.35,half:3.65}
export const bag={x:4.9,z:1.35,r:.48}
const dojos=halls.filter(h=>h.kind==='dojo')
export function ringAt(x,z,y=0){
 if(y<-.2||y>=hallHeight)return
 for(const h of dojos){
  if(Math.abs(x-h.x)>12||Math.abs(z-h.z)>12)continue
  const dx=x-h.x,dz=z-h.z,c=Math.cos(h.yaw),s=Math.sin(h.yaw)
  if(Math.abs(dx*c-dz*s-ring.x)<ring.half&&Math.abs(dx*s+dz*c-ring.z)<ring.half)return h
 }
}
export const realtyId=hall=>hall.id??'realty'
// 한 동의 모든 호수는 편집기에서 그 동에 지정한 부동산이 맡는다.
export function listingRealty(home,layout=storedMapLayout){
 const id=home.replace(/^apt([0-9]+)-[0-9]+$/,'park-$1')
 return layout.homeInfo?.[id]?.realty??'realty'
}
export const hallOf = kind => halls.findIndex(h => h.kind === kind)
export const nearHallKeeper = (kind,x,z,y) => halls.some(hall=>hall.kind===kind&&nearKeeper(hall,x,z,y))
// A hall's local point (x across the front, z towards the front) in world coordinates.
export function hallPoint(hall, x, z) {
 const c = Math.cos(hall.yaw), s = Math.sin(hall.yaw)
 return [hall.x + x * c + z * s, hall.z - x * s + z * c]
}
// The counter across the back and the keeper behind it (local).
export const hallCounter = hall => hall.kind==='dojo'?{x:2.09,z:-hall.d+1.9,w:1.14,d:.38,top:.9}:({x: 0, z: -hall.d + 1.9, w: 1.7, d: .38, top: 1.05})
export const hallKeeper = hall => {
 const [x, z] = hallPoint(hall, 0, -hall.d + 1.05)
 return {x, z, yaw: hall.yaw}
}
// Inside the walls.
export function inHall(hall, x, z, grow = 0) {
 const dx = x - hall.x, dz = z - hall.z, c = Math.cos(hall.yaw), s = Math.sin(hall.yaw)
 const lx = dx * c - dz * s, lz = dx * s + dz * c
 return Math.abs(lx) < hall.w + grow && Math.abs(lz) < hall.d + grow
}
export const hallAt = (x, z, grow = 0) => halls.findIndex(h => inHall(h, x, z, grow))
// Near enough the keeper's counter to talk (E): inside, in front of the counter.
export function nearKeeper(hall, x, z, y = 0) {
 if (Math.abs(y) > .8 || !inHall(hall, x, z)) return false
 const [cx, cz] = hallPoint(hall, 0, -hall.d + 1.9)
 return Math.hypot(x - cx, z - cz) < 2.6
}
// Solid parts in world coordinates: walls (the doorway left open in the front wall), the band
// over the doorway, the counter, the keeper and the roof.
export function hallSolids(hall) {
 const t = hallWall / 2, {w, d} = hall, side = (w - hallDoorHalf) / 2
 const box = (x, z, bw, bd, extra = {}) => {
  const [wx, wz] = hallPoint(hall, x, z)
  return {x: wx, z: wz, w: bw, d: bd, yaw: hall.yaw, ...extra}
 }
 const counter = hallCounter(hall), keeper = hallKeeper(hall)
 return [
  box(0, -d + t, w, t, {top: hallHeight}),
  box(-w + t, 0, t, d, {top: hallHeight}), box(w - t, 0, t, d, {top: hallHeight}),
  box(-(hallDoorHalf + side), d - t, side, t, {top: hallHeight}), box(hallDoorHalf + side, d - t, side, t, {top: hallHeight}),
  box(0, d - t, hallDoorHalf, t, {bottom: 2.7, top: hallHeight}),
  ...(hall.kind==='dojo'?[box(bag.x,bag.z,bag.r,bag.r,{top:2.15})]:[]),
  box(counter.x, counter.z, counter.w, counter.d, {top: counter.top}),
  {x: keeper.x, z: keeper.z, r: .45, top: 1.6},
  box(0, 0, w + .2, d + .2, {bottom: hallHeight, top: hallHeight + .35}),
 ]
}
