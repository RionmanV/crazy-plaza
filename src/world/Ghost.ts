import * as T from 'three'
import {queueInterior} from './cull'

// A building between the camera and the duck (when the duck is outside it) turns into a ghost:
// its outside shell (walls, roof, windows) drawn at 20% and everything inside it not drawn, so you
// see the duck through a faint building instead of looking into its rooms. For the houses drawn as
// separate meshes (아파트A, 솔바람 저택, 대저택, 전망대); the city's merged buildings do the same in
// their shader (shapes.ts, cutaway). A mesh is inside when it lies wholly within the footprint
// (less a wall's thickness) below the roof, or when it or a parent is marked userData.ghostInner.
export type GhostBox={x:number;z:number;w:number;d:number;yaw:number;top:number}
type Entry={objects:T.Object3D[];box:GhostBox;shell?:T.Mesh[];inner?:T.Mesh[];on:boolean}
const entries:Entry[]=[]
export const ghostOpacity=.2
const ghosts=new WeakMap<T.Material,T.Material>(),hidden=new WeakMap<T.Material,T.Material>()
function ghostOf(m:T.Material){
 let g=ghosts.get(m)
 if(!g){g=m.clone();g.transparent=true;g.opacity=ghostOpacity*m.opacity;g.depthWrite=false;ghosts.set(m,g)}
 return g
}
function hiddenOf(m:T.Material){
 let g=hidden.get(m)
 if(!g){g=m.clone();g.visible=false;hidden.set(m,g)}
 return g
}
export function addGhost(objects:T.Object3D[],box:GhostBox){
 entries.push({objects,box,on:false})
 queueInterior(objects,box.x,box.z)
}

const cutawayMeshes=new WeakMap<T.Object3D,T.Mesh[]>()
const cutawayMaterials=new WeakMap<T.Mesh,T.Material>()
const cutawayState=new WeakMap<T.Object3D,boolean>()
export function fadeInteriorWalls(group:T.Object3D,faint:boolean){
 if((cutawayState.get(group)??false)===faint)return
 cutawayState.set(group,faint)
 let meshes=cutawayMeshes.get(group)
 if(!meshes){
  meshes=[]
  group.traverse(object=>{if(object instanceof T.Mesh&&object.material instanceof T.Material&&!object.userData.ghostTwin)meshes!.push(object)})
  cutawayMeshes.set(group,meshes)
 }
 for(const mesh of meshes){
  const current=(mesh.userData.ghostFrom??mesh.material) as T.Material
  const original=cutawayMaterials.get(mesh)??current
  if(faint)cutawayMaterials.set(mesh,original)
  else cutawayMaterials.delete(mesh)
  const material=faint?ghostOf(original):original
  if(mesh.userData.ghostFrom)mesh.userData.ghostFrom=material
  else mesh.material=material
 }
}

const tmp=new T.Box3(),corner=new T.Vector3()
function classify(e:Entry){
 const {x,z,w,d,yaw,top}=e.box,c=Math.cos(yaw),s=Math.sin(yaw),shell:T.Mesh[]=[],inner:T.Mesh[]=[]
 const within=(m:T.Mesh)=>{
  tmp.setFromObject(m)
  if(tmp.isEmpty()||tmp.max.y>top-.35)return false
  for(let i=0;i<8;i++){
   corner.set(i&1?tmp.max.x:tmp.min.x,i&2?tmp.max.y:tmp.min.y,i&4?tmp.max.z:tmp.min.z)
   const dx=corner.x-x,dz=corner.z-z
   if(Math.abs(dx*c-dz*s)>w-.55||Math.abs(dx*s+dz*c)>d-.55)return false
  }
  return true
 }
 const visit=(o:T.Object3D,inside:boolean)=>{
  const marked=inside||o.userData.ghostInner===true
  if(o instanceof T.Mesh)(marked||within(o)||!(o.material instanceof T.Material)?inner:shell).push(o)
  for(const child of o.children)visit(child,marked)
 }
 for(const o of e.objects){o.updateWorldMatrix(true,true);visit(o,false)}
 e.shell=shell;e.inner=inner
}
function apply(e:Entry,on:boolean){
 if(!e.shell)classify(e)
 const swap=(m:T.Mesh,make:(m:T.Material)=>T.Material)=>{
  if(on){m.userData.ghostFrom=m.material;m.material=Array.isArray(m.material)?m.material.map(make):make(cutawayMaterials.get(m)??m.material as T.Material)}
  else if(m.userData.ghostFrom){m.material=m.userData.ghostFrom;delete m.userData.ghostFrom}
 }
 for(const m of e.shell!)swap(m,ghostOf)
 for(const m of e.inner!)swap(m,hiddenOf)
 e.on=on
}
const ray=new T.Ray(),local=new T.Vector3(),dir=new T.Vector3(),hit=new T.Vector3(),area=new T.Box3()
// Every frame (World.setViewer): which registered building, if any, stands in front of the duck.
export function updateGhosts(x:number,y:number,z:number,toCamera:T.Vector3,enabled:boolean){
 let best=-1,nearest=Infinity
 if(enabled)entries.forEach((e,i)=>{
  const {w,d,yaw,top}=e.box,dx=x-e.box.x,dz=z-e.box.z
  if(Math.abs(dx)>60||Math.abs(dz)>60)return
  const c=Math.cos(yaw),s=Math.sin(yaw),lx=dx*c-dz*s,lz=dx*s+dz*c
  if(Math.abs(lx)<w&&Math.abs(lz)<d&&y<top)return
  local.set(lx,y+1,lz);dir.set(toCamera.x*c-toCamera.z*s,toCamera.y,toCamera.x*s+toCamera.z*c)
  ray.set(local,dir);area.min.set(-w,0,-d);area.max.set(w,top+1,d)
  if(ray.intersectBox(area,hit)){const t=hit.distanceTo(local);if(t<nearest&&t<40){nearest=t;best=i}}
 })
 entries.forEach((e,i)=>{if((i===best)!==e.on)apply(e,i===best)})
}
