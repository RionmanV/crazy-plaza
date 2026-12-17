// Who may go into a home that has an owner (부동산, shared/realty.mjs): the owner and the guests
// set in the 내 집 app. Everyone else is kept out of its private ground (barrier) on the server
// and on their own screen alike; a home nobody owns yet is open to all.
import {apartmentSpots,apartmentAt,apartmentDoors,apartmentSize,flatId,apartmentHomes} from './apartments.mjs'
import {houses,house,firstVillaDoor,firstApartmentDoor} from './world.mjs'
import {villageHomes,homes,parkingSpots} from './realty.mjs'
import {estates,mansion,mansionRamp,insideMansion,mansionBays} from './mansion.mjs'
import {villaHomes,villaDoorsLocal,villaSize,insideVilla} from './villas.mjs'

// The village houses' indices in world.houses (for doors and furniture).
export const homeHouse = Object.fromEntries(villageHomes.map(h => [h.id, houses.findIndex(([x, z]) => x === h.x && z === h.z)]))
export const homeOfHouse = index => villageHomes.find(h => homeHouse[h.id] === index)?.id ?? null
// The home a door (index in world.doors) belongs to: a village house's, or a 솔바람 저택's.
export function homeOfDoor(index) {
 const d=apartmentDoors[index-firstApartmentDoor]
 if(d)return d.flat==null?null:flatId(apartmentSpots[d.apartment],d.floor,d.flat)
 const village = homeOfHouse(index)
 if (village) return village
 const v = Math.floor((index - firstVillaDoor) / villaDoorsLocal.length)
 return index >= firstVillaDoor && villaHomes[v] ? villaHomes[v].id : null
}
const facade = mansion.z + mansion.d
// The private ground (x,z) is in, at height y, or null. Over a roof is not inside.
export function homeAt(x, z, y = 0) {
 const a=apartmentSpots[apartmentAt(x,z)]
 if(a?.number&&y>=0&&y<a.floors*apartmentSize.floor&&Math.abs(x-a.x)>apartmentSize.hall*a.scale)
  return flatId(a,Math.floor(y/apartmentSize.floor+1e-6),x<a.x?0:1)
 for (const h of villageHomes)
  if (y < house.wallTop + .2 && Math.abs(x - h.x) < house.w && z < h.z + house.d - .02 && z > h.z - house.d) return h.id
 for (const v of villaHomes) if (y < villaSize.roof + villaSize.attic + .5 && insideVilla(v, x, z, .05)) return v.id
 if(y<mansion.roof-.4)for(const e of estates){
  if(insideMansion(x-e.dx,z-e.dz,.2)||Math.abs(x-e.dx-mansionRamp.x)<mansionRamp.w+.4&&z-e.dz>=facade&&z-e.dz<mansionRamp.mouth-4)return e.id
 }
 return null
}
// Where someone found inside a home they may not be in is put: just outside its front.
export function homeExit(id) {
 const flat=apartmentHomes.find(h=>h.id===id)
 if(flat)return {x:flat.x,z:flat.z+(flat.kind==='apartmentB'?17:12)}
 const h = villageHomes.find(v => v.id === id)
 if (h) return {x: h.x + house.doorX, z: h.z + house.d + 1.3}
 const v = villaHomes.find(v => v.id === id)
 if (v) return {x: v.x + villaDoorsLocal[0].x, z: v.z + villaSize.d + 1.4}
 const estate=estates.find(e=>e.id===id)??estates[0]
 return {x:estate.x,z:estate.z+mansion.d+2.6}
}
// state: {owner, guests: [{id}]} per home id. True when this account may go in.
export function mayEnter(state, uid) {
 if (!state?.owner) return true
 return !!uid && (uid === state.owner || state.guests?.some(g => g.id === uid))
}
// The set of homes closed to an account.
export function lockedHomes(states, uid) {
 const locked = new Set()
 for (const h of homes) if (!mayEnter(states.get(h.id), uid)) locked.add(h.id)
 return locked
}
// The blocking test for movement (open.barred): true where the ground is a closed home's.
export function homeBarrier(locked) {
 if (!locked?.size) return null
 return (x, z, y = 0) => {const id = homeAt(x, z, y); return id !== null && locked.has(id)}
}
// A home's parking spaces, slot by slot (the 대저택's are its garage bays, down the ramp).
export function homeSpots(id) {
 const estate=estates.find(e=>e.id===id)
 if(estate)return estate.bays.map((b, slot) => ({home: id, slot, x: b.x, z: b.z, y: b.y, yaw: b.yaw, w: b.w, d: b.d}))
 return parkingSpots.filter(p => p.home === id).map(p => ({...p, y: 0}))
}
// The space a car sits in (centre near the space's, roughly lined up), or null.
export function spotOf(id, x, z, y = 0) {
 return homeSpots(id).find(p => Math.abs(y - p.y) < 1 && Math.hypot(x - p.x, z - p.z) < Math.min(p.w, p.d) * .8) ?? null
}
// For a driver: the outdoor spaces of homes owned by someone else are closed to their car.
export function parkingBarrier(states, uid) {
 const closed = parkingSpots.filter(p => {const s = states.get(p.home); return s?.owner && s.owner !== uid})
 if (!closed.length) return null
 return (x, z) => closed.some(p => Math.abs(x - p.x) < p.w - .1 && Math.abs(z - p.z) < p.d - .1)
}
