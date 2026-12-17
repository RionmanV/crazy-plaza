import * as T from 'three'
import {box} from '../core/shapes'
import {halls,hallAt,hallHeight,hallPoint,type Hall} from '../../server/shared/realty.mjs'
import {houseAt,houses,house} from '../../server/shared/world.mjs'
import {apartmentAt,apartmentSpots,apartmentSize,apartmentFloor} from '../../server/shared/apartments.mjs'
import {dealerShop,inDealerShop} from '../../server/shared/dealer.mjs'
import {buildings} from '../../server/shared/city.mjs'
import {stairwell,storey,storeyAt,toWorld,wall,type Building} from '../../server/shared/buildings.mjs'
import {shopHeight,shopPoint,shops,type Shop} from '../../server/shared/shops.mjs'

// Shop cutaway IDs are separate from city building IDs.
export const shopCutBase=1000
// The water park's indoor hall (WaterPark.ts) is cut away like a building, under this id.
export const hallCutId=3000
type Fixture={x:number;y:number;z:number;w:number;d:number;color:number;power:number;reach:number}

export function buildingFixtures(b:Building,level:number):Fixture[]{
 if(b.type!=='center'&&b.type!=='shop'&&b.type!=='cafe'&&b.type!=='hotel'&&!b.landmark)return []
 const roomEdge=stairwell(b.w-wall,b.d-wall).edge
 const x=(roomEdge+b.w-wall)*.5,y=level*storey+3.15
 const color=b.type==='center'?0xfff1d9:b.type==='office'?0xe4f1ff:0xffdfa8
 return [-b.d*.36,b.d*.31].map(z=>({x,y,z,w:b.type==='center'?3:1.9,d:.56,color,power:b.type==='center'?29:24,reach:7.4}))
}

export function shopFixtures(shop:Shop):Fixture[]{
 const gacha=shop.kind==='gacha'
 const color=gacha?0xffe1f5:0xffedd1
 return [-1.5,1.5].map(z=>({x:0,y:shopHeight-.24,z,w:gacha?2.15:2.85,d:.55,color,power:23,reach:5.6}))
}

// 전등 재질은 일반 가구와 병합하지 않는다. 광원은 시점 전환과 무관하게 유지한다.
const fittings=new Map<string,T.MeshStandardMaterial>()
let uView=false
export function fixturePaint(color:number,lit=false){
 const key=color+':'+lit
 let paint=fittings.get(key)
 if(!paint){
  paint=new T.MeshStandardMaterial({color,emissive:lit?color:0,emissiveIntensity:.62,roughness:.7,visible:uView})
  paint.userData.noSnow=true;paint.userData.indoorFixture=true
  fittings.set(key,paint)
 }
 return paint
}
export function showFixtures(show:boolean){
 if(show===uView)return
 uView=show
 for(const paint of fittings.values())paint.visible=show
}
export function ceilingFixtures(group:T.Group,fixtures:readonly Fixture[]){
 for(const {x,y,z,w,d,color} of fixtures){
  box(group,fixturePaint(0x675b53),x,y+.045,z,w,.09,d).castShadow=false
  box(group,fixturePaint(color,true),x,y-.012,z,w-.1,.034,d-.1).castShadow=false
 }
}
export function hallFixtures(h:Hall):Fixture[]{
 const color=h.kind==='skills'?0xe2d5ff:h.kind==='apparel'?0xffe2d3:0xffedcb
 return [-1,1].map(s=>({x:s*h.w*.39,y:hallHeight-.16,z:0,w:1.75,d:.52,color,power:36,reach:7.8}))
}
const dealerFixtures=[-1,1].map(s=>({x:s*4.7,y:dealerShop.height-.14,z:0,w:3,d:.7,color:0xf1f6ff,power:55,reach:10}))
export function dealerCeiling(g:T.Group){ceilingFixtures(g,dealerFixtures)}
// Reuse two downlights for the occupied room. Keep both visible and parked underground when
// unused (pointing up so spotAttenuation stays 0) so NUM_SPOT_LIGHTS never changes on entry.
export class InteriorLighting{
 private readonly lights:T.SpotLight[]=[]
 private room=-1
 private level=-1
 constructor(scene:T.Scene){
  for(let i=0;i<2;i++){
   const light=new T.SpotLight(0xffffff,0,1,1.04,.62,2)
   light.position.set(0,-100,0)
   light.target.position.set(0,-103,0)
   scene.add(light,light.target)
   this.lights.push(light)
  }
 }
 setRoom(room:number,y:number,x:number,z:number){
  const b=room>0&&room<shopCutBase?buildings[room-1]:undefined
  const shop=room>=shopCutBase?shops[room-shopCutBase]:undefined
  const hall=!room&&y>=0&&y<hallHeight-.2?hallAt(x,z):-1
  const home=!room&&y>=0&&y<house.wallTop-.2?houseAt(x,z):-1
  const block=!room&&y>=0?apartmentAt(x,z):-1,a=apartmentSpots[block]
  const level=b?Math.min(b.floors-1,storeyAt(y)):a?apartmentFloor(y,a.floors):0
  const area=a&&Math.abs(x-a.x)>apartmentSize.hall*a.scale?Math.sign(x-a.x):0
  const showroom=!room&&y>=0&&y<dealerShop.height&&inDealerShop(x,z)
  const id=room|| (hall>=0?4000+hall:home>=0?5000+home:a?6000+block*3+area:showroom?7000:0)
  if(id===this.room&&level===this.level)return
  this.room=id;this.level=level
  const fixtures=b?buildingFixtures(b,level):shop?shopFixtures(shop):hall>=0?hallFixtures(halls[hall]):showroom?[...dealerFixtures]:[]
  const fill=(x:number,y:number,z:number,power:number,reach:number)=>fixtures.push({x,y,z,w:0,d:0,color:0xffe2b7,power,reach})
  if(!fixtures.length&&home>=0)fill(houses[home][0],house.wallTop-.24,houses[home][1],16,5)
  if(!fixtures.length&&a&&level<a.floors){
   for(const side of [-1,1])fill(a.x+area*10*a.scale,(level+1)*apartmentSize.floor-.42,a.z+side*5*a.scale,25,7.5)
  }
  for(const [i,light] of this.lights.entries()){
   const fixture=fixtures[i]
   if(!fixture){
    light.intensity=0
    light.distance=1
    light.position.set(0,-100,0)
    light.target.position.set(0,-103,0)
    continue
   }
   const [x,z]=b?toWorld(b,fixture.x,fixture.z):shop?shopPoint(shop,fixture.x,fixture.z):
    hall>=0?hallPoint(halls[hall],fixture.x,fixture.z):showroom?[dealerShop.x+fixture.x,dealerShop.z+fixture.z]:[fixture.x,fixture.z]
   light.position.set(x,fixture.y-.09,z)
   light.target.position.set(x,fixture.y-3,z)
   light.color.setHex(fixture.color)
   light.intensity=fixture.power
   light.distance=fixture.reach
  }
 }
}
