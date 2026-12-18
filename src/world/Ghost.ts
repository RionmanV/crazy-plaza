import * as T from 'three'
import {cut,sillHeight,sectionShader,type Section} from '../core/BuildingCut'
import {queueInterior} from './cull'
import {merge} from './merge'

type Site={
 x:number;z:number;w:number;d:number;yaw:number;top:number
 // Floors are world heights. The final height is the roof.
 sill?:number;clearance?:number;floors?:number[];floorAt?:(y:number)=>number;house?:number;cutId?:number;round?:boolean
 inside?:(x:number,y:number,z:number)=>boolean
}
type Piece={mesh:T.Mesh;normal:T.Material;clipped:T.Material}
type Building={
 roots:T.Object3D[];box:Site;section:Section;actors:T.Object3D[]
 pieces?:Piece[];active:boolean;outside:boolean;amount:number
}
const buildings:Building[]=[]
export function registerBuilding(roots:T.Object3D[],box:Site){
 const {x,z,w,d,yaw}=box
 const section={sill:{value:box.sill??sillHeight},levels:{value:new T.Vector4()},bounds:{value:new T.Vector4(x,z,w,d)},
  rotation:{value:new T.Vector2(Math.cos(yaw),Math.sin(yaw))}}
 const actors=roots.filter(o=>o.userData.ghostActor)
 const parts=roots.filter(o=>!o.userData.ghostActor)
 buildings.push({roots:parts,box,section,actors,active:false,outside:false,amount:0})
 if(parts.length&&!box.cutId)queueInterior(parts,x,z)
}

// Keep each static shell together while leaving doors and moving parts in the scene.
export function buildBuilding<R>(scene:T.Scene,box:Site,build:(parts:T.Group)=>R){
 const parts=new T.Group(),start=scene.children.length
 const result=build(parts)
 const live=scene.children.slice(start)
 const baked=merge(parts,10000)
 scene.add(baked)
 registerBuilding([baked,...live],box)
 return result
}

// A cut never changes a material shared with another building or the player.
// Cache variants lazily and retain the original texture, snow and lighting hooks.
function collect(b:Building){
 const variants=[new Map<T.Material,T.Material>(),new Map<T.Material,T.Material>()]
 const pieces:Piece[]=[]
 function visit(o:T.Object3D,wall=false){
  wall||=!!o.userData.sectionWall
  if(o instanceof T.Mesh&&o.material instanceof T.Material&&!o.material.userData.indoorFixture){
   const m=o.material,cache=variants[Number(wall)]
   let clipped=cache.get(m)
   if(!clipped){
    clipped=m.clone()
    clipped.onBeforeCompile=m.onBeforeCompile
    const key=m.customProgramCacheKey()
    clipped.customProgramCacheKey=()=>key
    sectionShader(clipped,b.section,wall)
    cache.set(m,clipped)
   }
   pieces.push({mesh:o,normal:m,clipped})
  }
  for(const child of o.children)visit(child,wall)
 }
 for(const root of b.roots)visit(root,!!b.box.round)
 return pieces
}
const ray=new T.Ray(),hit=new T.Vector3(),area=new T.Box3()
const samples=[.32,.92,1.55]
// Tall roofs can cross the camera ray well beyond 40 m. Leave room for
// the character's outline and the fade before the roof reaches their feet.
function blocks(b:Building,lx:number,lz:number,y:number,eye:T.Vector3,reach:number){
 const {w,d,top}=b.box,{x:c,y:s}=b.section.rotation.value
 const margin=Math.min(1.8,.45+.04*(top-y))
 area.min.set(-w-margin,0,-d-margin);area.max.set(w+margin,top+.25,d+margin)
 ray.direction.set(eye.x*c-eye.z*s,eye.y,eye.x*s+eye.z*c)
 for(const h of samples){
  ray.origin.set(lx,y+h,lz)
  if(ray.intersectBox(area,hit)&&hit.distanceToSquared(ray.origin)<=reach*reach)return true
 }
 return false
}

let last=0
const hiddenHouses=new Set<number>()
const coveredSites:Building[]=[]
export function behindCutWall(at:{x:number;y:number;z:number}){
 for(const b of coveredSites){
  const {box}=b,{x:c,y:s}=b.section.rotation.value
  const dx=at.x-box.x,dz=at.z-box.z
  if(at.y<-.45||at.y>box.top+.3)continue
  if(Math.abs(dx*c-dz*s)>=box.w||Math.abs(dx*s+dz*c)>=box.d)continue
  if(!box.inside||box.inside(at.x,at.y,at.z))return true
 }
 return false
}
export function houseHidden(index?:number){return index!==undefined&&hiddenHouses.has(index)}
export function exteriorCut(id:number){
 return cut.outside.value.some(slot=>slot.x===id)
}
export function updateSections(x:number,y:number,z:number,eye:T.Vector3,enabled:boolean){
 const now=performance.now(),step=Math.min(1,Math.max(0,now-last)/200);last=now
 cut.player.value.set(x,y,z)
 cut.dir.value.set(eye.x,eye.z).normalize()
 cut.a.value=cut.progress.value=cut.floorA.value=cut.ceiling.value=0
 for(const slot of cut.outside.value)slot.set(0,0)
 hiddenHouses.clear();coveredSites.length=0
 const slope=eye.y>.05?1/eye.y:0 // Normalized direction toward the camera.
 let slot=0,room=0
 for(const b of buildings){
  const box=b.box,dx=x-box.x,dz=z-box.z,{w,d,top,cutId:id}=box
  const reach=Math.max(40,(top+.25-y)*slope)
  const range=reach+w+d+1.8
  if(!b.active&&(Math.abs(dx)>range||Math.abs(dz)>range))continue
  const {x:c,y:s}=b.section.rotation.value,lx=dx*c-dz*s,lz=dx*s+dz*c
  const floors=box.floors,roof=floors?floors[floors.length-1]:top-.3
  const inside=Math.abs(lx)<w+.2&&Math.abs(lz)<d+.2&&y>=-.45&&y<roof-.18&&(box.inside?box.inside(x,y,z):Math.abs(lx)<w&&Math.abs(lz)<d)
  if(id&&inside)room=id
  const interior=enabled&&inside
  const outside=enabled&&!inside&&y>=-.45&&y<roof-.18&&blocks(b,lx,lz,y,eye,reach)
  // Switch between indoor and outdoor sections at the threshold.
  if(!enabled||y<-.45||y>=roof-.18||(!interior&&!outside&&!b.outside))b.amount=0
  else if(outside||interior)b.amount=Math.min(1,b.amount+step)
  else b.amount=Math.max(0,b.amount-step)
  const active=b.amount>0
  if(active!==b.active){
   b.pieces??=collect(b)
   for(const p of b.pieces)p.mesh.material=active?p.clipped:p.normal
   if(!active)b.section.levels.value.set(0,0,0,0)
   b.active=active
  }
  const covered=active&&!interior
  if(covered!==b.outside){
   for(const actor of b.actors)actor.visible=!covered
   b.outside=covered
  }
  if(!active)continue
  if(covered){
   coveredSites.push(b)
   if(box.house!==undefined)hiddenHouses.add(box.house)
   if(id&&slot<cut.outside.value.length)cut.outside.value[slot++].set(id,b.amount)
   b.section.levels.value.set(0,0,b.amount,0)
   continue
  }
  let floor=0,ceiling=roof
  const feet=box.floorAt?.(y)??(y+.4)
  if(floors)for(const level of floors){
   if(level>feet){ceiling=level;break}
   floor=level
  }
  // Keep the section below the underside of the next slab. Apartments already hide upper floors.
  ceiling-=box.clearance??.36
  if(id){cut.a.value=id;cut.floorA.value=floor;cut.ceiling.value=ceiling;cut.progress.value=b.amount}
  b.section.levels.value.set(floor,ceiling,0,b.amount)
 }
 return room
}
