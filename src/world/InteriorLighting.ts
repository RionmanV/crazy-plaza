import * as T from 'three'
import {box,cutaway,material} from '../core/shapes'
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

const glow=new Map<number,T.MeshStandardMaterial>()
export function ceilingFixtures(group:T.Group,fixtures:readonly Fixture[]){
 for(const {x,y,z,w,d,color} of fixtures){
  let panel=glow.get(color)
  if(!panel){
   panel=cutaway(new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.6,roughness:.7}))
   panel.userData.noSnow=true;glow.set(color,panel)
  }
  const mount=box(group,material(0xb9bec4,'cut'),x,y+.045,z,w,.09,d)
  const diffuser=box(group,panel,x,y-.012,z,w-.1,.034,d-.1)
  for(const piece of [mount,diffuser]){piece.userData.floor=true;piece.castShadow=false}
 }
}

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
 setRoom(room:number,y:number){
  const b=room>0&&room<shopCutBase?buildings[room-1]:undefined
  const shop=room>=shopCutBase?shops[room-shopCutBase]:undefined
  const level=b?Math.min(b.floors-1,storeyAt(y)):0
  if(room===this.room&&level===this.level)return
  this.room=room;this.level=level
  const fixtures=b?buildingFixtures(b,level):shop?shopFixtures(shop):[]
  for(const [i,light] of this.lights.entries()){
   const fixture=fixtures[i]
   if(!fixture){
    light.intensity=0
    light.distance=1
    light.position.set(0,-100,0)
    light.target.position.set(0,-103,0)
    continue
   }
   const [x,z]=b?toWorld(b,fixture.x,fixture.z):shopPoint(shop!,fixture.x,fixture.z)
   light.position.set(x,fixture.y-.09,z)
   light.target.position.set(x,fixture.y-3,z)
   light.color.setHex(fixture.color)
   light.intensity=fixture.power
   light.distance=fixture.reach
  }
 }
}
