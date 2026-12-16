import {house,houses} from '../../server/shared/world.mjs'
import {shops} from '../../server/shared/shops.mjs'
import {halls,parkingSpots} from '../../server/shared/realty.mjs'
import {landmarkAt,type LandmarkId,type Point} from '../../server/shared/map-layout.mjs'
import {apartmentSpots} from '../../server/shared/apartments.mjs'

const entrances:Partial<Record<LandmarkId,number>>={botShop:2.1,dealerShop:8.3,center:6.5,boardCafe:16,stage:14,stepPiano:2.6,waterGarden:12,observatory:6.4}
export function entrance(kind:string,depth:number){
 if(kind==='house'||kind==='home')return {x:house.doorX,z:house.d}
 if(kind==='villa')return {x:-3,z:10.5}
 if(kind==='mansion')return {x:0,z:13}
 if(kind==='apartmentB')return {x:0,z:16.6}
 if(kind==='apartmentA')return {x:0,z:11.6}
 const d=entrances[kind as LandmarkId]??(['mart','gacha','realty','skills','apparel'].includes(kind)?depth:undefined)
 return d===undefined?undefined:{x:0,z:d}
}
export function atFront(p:Point,yaw:number,port:Point){
 const c=Math.cos(yaw),s=Math.sin(yaw)
 return {x:p.x+c*port.x+s*port.z,z:p.z-s*port.x+c*port.z}
}
// Stop rounded caps and lane markings at the threshold instead of drawing inside the building.
export function gameThresholds(){
 const points:Point[]=houses.map(([x,z])=>({x:x+house.doorX,z:z+house.d}))
 for(const p of parkingSpots)points.push({x:p.x,z:p.z+p.d})
 for(const p of [...shops,...halls])points.push(atFront(p,'yaw'in p?p.yaw??0:0,{x:0,z:p.d??('r'in p?p.r??4:4)}))
 for(const p of apartmentSpots)points.push({x:p.x,z:p.z+p.d+1.6})
 for(const [id,d] of Object.entries(entrances)){
  const {x,z}=landmarkAt(id as LandmarkId);points.push({x,z:z+d})
 }
 return (x:number,z:number)=>points.some(p=>Math.abs(p.x-x)<.08&&Math.abs(p.z-z)<.08)
}
