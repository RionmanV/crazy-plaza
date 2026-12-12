import * as T from 'three'
import {house,houses} from '../../server/shared/world.mjs'
import {buildings} from '../../server/shared/city.mjs'
import {storey} from '../../server/shared/buildings.mjs'
import {shops,shopHeight} from '../../server/shared/shops.mjs'
import {treeHouse} from '../../server/shared/jungle.mjs'
import {mansion} from '../../server/shared/mansion.mjs'
import {villaSpots,villaSize} from '../../server/shared/villas.mjs'
import {halls,hallHeight} from '../../server/shared/realty.mjs'
import {apartmentSpots,apartmentSize,apartmentRoof} from '../../server/shared/apartments.mjs'

// Roof heights are independent of the cutaway effect, which only hides parts of a building.
const roofs=[
 {...mansion,yaw:0,top:mansion.roof},
 ...houses.map(([x,z])=>({x,z,w:house.w,d:house.d,yaw:0,top:house.wallTop})),
 ...buildings.map(b=>({...b,top:b.floors*storey})),
 ...shops.map(s=>({x:s.x,z:s.z,w:s.w??s.r!,d:s.d??s.r!,yaw:0,top:shopHeight,octagon:s.kind==='gacha'})),
 // 솔바람 저택: indoors stays dry (snow only on the roof deck); the shops and 부동산 halls too.
 ...villaSpots.map(v=>({x:v.x,z:v.z,w:villaSize.w,d:villaSize.d,yaw:0,top:villaSize.roof})),
 ...halls.map(h=>({x:h.x,z:h.z,w:h.w,d:h.d,yaw:h.yaw,top:hallHeight})),
 ...apartmentSpots.map(a=>({x:a.x,z:a.z,w:apartmentSize.w,d:apartmentSize.d,yaw:0,top:apartmentRoof})),
 {x:treeHouse.x,z:treeHouse.z,w:2.4,d:2.4,yaw:0,top:treeHouse.deck+2.6},
].map(roof=>{
 const {x,z,w,d,yaw,top}=roof,octagon='octagon' in roof&&roof.octagon,c=Math.cos(yaw),s=Math.sin(yaw)
 return {x,z,w,d,c,s,top,octagon,rx:Math.abs(c)*w+Math.abs(s)*d,rz:Math.abs(s)*w+Math.abs(c)*d}
})
type Roof=typeof roofs[number]
const cell=16,cells=new Map<number,Roof[]>()
const key=(x:number,z:number)=>x+4096*z
for(const roof of roofs){
 for(let x=Math.floor((roof.x-roof.rx)/cell);x<=Math.floor((roof.x+roof.rx)/cell);x++)
  for(let z=Math.floor((roof.z-roof.rz)/cell);z<=Math.floor((roof.z+roof.rz)/cell);z++){
   const id=key(x,z),at=cells.get(id)
   if(at)at.push(roof);else cells.set(id,[roof])
  }
}
function roofInset(roof:Roof,x:number,z:number){
 const dx=x-roof.x,dz=z-roof.z
 const u=Math.abs(dx*roof.c-dz*roof.s),v=Math.abs(dx*roof.s+dz*roof.c)
 return Math.min(roof.w-u,roof.d-v,roof.octagon?roof.w-(u+v)/Math.SQRT2:Infinity)
}
export const roofCovers=(roof:Roof,x:number,z:number)=>roofInset(roof,x,z)>0
export function snowShelterAt(x:number,z:number){
 const at=cells.get(key(Math.floor(x/cell),Math.floor(z/cell)))
 let best:Roof|undefined
 if(at)for(const roof of at)if((!best||roof.top>best.top)&&roofCovers(roof,x,z))best=roof
 return best
}
export const snowRoofAt=(x:number,z:number)=>snowShelterAt(x,z)?.top??-Infinity

// Rasterise only the roofs into a compact height texture. The same shelter bounds are used
// when deciding where snow particles and tracks can appear.
const texel=.45,heightRange=64
const minX=Math.floor(Math.min(...roofs.map(r=>r.x-r.rx))-2)
const minZ=Math.floor(Math.min(...roofs.map(r=>r.z-r.rz))-2)
const spanX=Math.max(...roofs.map(r=>r.x+r.rx))+2-minX
const spanZ=Math.max(...roofs.map(r=>r.z+r.rz))+2-minZ
const width=Math.min(2048,Math.ceil(spanX/texel)),height=Math.min(2048,Math.ceil(spanZ/texel))
const stepX=spanX/width,stepZ=spanZ/height
const data=new Uint8Array(width*height*2)
const padding=Math.hypot(stepX,stepZ)*.5
for(const r of roofs){
 const roof=Math.floor(r.top/heightRange*255)
 const border=2*padding
 const x0=Math.max(0,Math.floor((r.x-r.rx-border-minX)/stepX))
 const x1=Math.min(width-1,Math.floor((r.x+r.rx+border-minX)/stepX))
 const z0=Math.max(0,Math.floor((r.z-r.rz-border-minZ)/stepZ))
 const z1=Math.min(height-1,Math.floor((r.z+r.rz+border-minZ)/stepZ))
 for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
  const inset=roofInset(r,minX+(x+.5)*stepX,minZ+(z+.5)*stepZ)
  if(inset< -border)continue
  const index=(z*width+x)*2
  data[index]=Math.max(data[index],roof)
  const coverage=T.MathUtils.clamp(1.5+inset/padding,0,1)
  data[index+1]=Math.max(data[index+1],Math.round(coverage*255))
 }
}
const texture=new T.DataTexture(data,width,height,T.RGFormat)
texture.minFilter=texture.magFilter=T.LinearFilter
texture.needsUpdate=true
export const snowShelterUniforms={
 snowRoofs:{value:texture},
 snowRoofRect:{value:new T.Vector4(minX,minZ,1/(width*stepX),1/(height*stepZ))},
 snowRoofRange:{value:heightRange},
}
