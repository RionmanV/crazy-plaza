import * as T from 'three'
import {merge} from './merge'
import {xray} from '../core/shapes'
import {queueInterior} from './cull'

// A building between the camera and the duck (when the duck is outside it) turns into a ghost: it
// looks just as it does from outside (roof, walls, windows; nothing of the inside), only faint, at
// 20%, so the duck shows through it. Each of its meshes gets a twin that writes only depth, drawn
// first; then the building is drawn at 20% where it is nearest, so its back walls, rooms and
// furniture (all behind its own front surface) do not show through. For the houses drawn as
// separate meshes (아파트A, 솔바람 저택, 대저택, 전망대); the city's merged buildings do the same in
// their shader (shapes.ts, cutaway).
export type GhostBox={x:number;z:number;w:number;d:number;yaw:number;top:number;house?:number}
type Entry={hidden?:T.Object3D[];objects:T.Object3D[];box:GhostBox;meshes?:T.Mesh[];twins?:(T.Mesh|null)[];on:boolean}
const entries:Entry[]=[]
export const ghostOpacity=.2
// After everything solid (both are in the transparent queue), the depth twins before the faint copy.
const depthOrder=900,faintOrder=901
const ghosts=new WeakMap<T.Material,T.Material>()
function ghostOf(m:T.Material){
 let g=ghosts.get(m)
 if(!g){
  g=m.clone();g.transparent=true;g.opacity=ghostOpacity;g.depthWrite=false;g.depthFunc=T.LessEqualDepth
  g.onBeforeCompile=m.onBeforeCompile
  const cacheKey=m.customProgramCacheKey()
  g.customProgramCacheKey=()=>cacheKey+'|ghost'
  ghosts.set(m,g)
 }
 return g
}
const invisibleInterior=new T.MeshBasicMaterial({visible:false})
const depthOnly=new Map<T.Side,T.Material>()
function depthOf(side:T.Side){
 let m=depthOnly.get(side)
 if(!m){m=new T.MeshBasicMaterial({colorWrite:false,depthWrite:true,transparent:true,side});depthOnly.set(side,m)}
 return m
}
export function addGhost(objects:T.Object3D[],box:GhostBox){
 entries.push({objects,box,on:false})
 queueInterior(objects,box.x,box.z)
}

const cutawayMeshes=new WeakMap<T.Object3D,T.Mesh[]>()
const cutawayMaterials=new WeakMap<T.Mesh,T.Material>()
const cutawayState=new WeakMap<T.Object3D,boolean>()
function fadeInteriorWalls(group:T.Object3D,faint:boolean){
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

const wallBounds=new WeakMap<T.Object3D,T.Box3>()
const wallRay=new T.Ray(),wallHit=new T.Vector3()
const avatarSamples=[.32,.84,1.32]
// Interior cutaways are decided per wall section, from the duck toward the camera.
export function fadeOccludingWall(group:T.Object3D,active:boolean,x:number,y:number,z:number,moving=false){
 let faint=false
 if(active){
  let bounds=wallBounds.get(group)
  if(!bounds){bounds=new T.Box3().setFromObject(group);wallBounds.set(group,bounds)}
  else if(moving)bounds.setFromObject(group)
  wallRay.direction.copy(xray.toCamera.value)
  if(!bounds.isEmpty())for(const height of avatarSamples){
   wallRay.origin.set(x,y+height,z)
   if(wallRay.intersectBox(bounds,wallHit)&&wallHit.distanceToSquared(wallRay.origin)<1600){faint=true;break}
  }
 }
 fadeInteriorWalls(group,faint)
}

function collect(e:Entry){
 const meshes:T.Mesh[]=[],twins:(T.Mesh|null)[]=[]
 const bounds=new T.Box3(),{x,z,w,d,yaw,top}=e.box,c=Math.cos(yaw),s=Math.sin(yaw)
 const within=(mesh:T.Mesh)=>{
  bounds.setFromObject(mesh)
  if(bounds.isEmpty()||bounds.max.y>top-.35)return false
  for(const px of [bounds.min.x,bounds.max.x])for(const pz of [bounds.min.z,bounds.max.z]){
   const dx=px-x,dz=pz-z
   if(Math.abs(dx*c-dz*s)>w-.55||Math.abs(dx*s+dz*c)>d-.55)return false
  }
  return true
 }
 const visit=(object:T.Object3D,inner:boolean,shell:boolean)=>{
  if(object.userData.ghostTwin)return
  if(object.userData.ghostActor){(e.hidden??=[]).push(object);return}
  inner||=object.userData.ghostInner===true
  shell||=object.userData.ghostShell===true
  if(object instanceof T.Mesh&&object.material instanceof T.Material){
   meshes.push(object)
   if(object.material.userData.indoorFixture||inner||!shell&&within(object))twins.push(null)
   else{
    const material=depthOf(cutawayMaterials.get(object)?.side??object.material.side)
    const twin=object instanceof T.InstancedMesh?new T.InstancedMesh(object.geometry,material,object.count):new T.Mesh(object.geometry,material)
    if(twin instanceof T.InstancedMesh&&object instanceof T.InstancedMesh)twin.instanceMatrix=object.instanceMatrix
    twin.userData.ghostTwin=true;twin.renderOrder=depthOrder;twin.visible=false;twin.frustumCulled=object.frustumCulled
    object.add(twin);twins.push(twin)
   }
  }
  for(const child of object.children)visit(child,inner,shell)
 }
 for(const root of e.objects){root.updateWorldMatrix(true,true);visit(root,false,false)}
 e.meshes=meshes;e.twins=twins
}
function apply(e:Entry,on:boolean){
 if(!e.meshes)collect(e)
 e.meshes!.forEach((m,i)=>{
  const twin=e.twins![i]
  if(on){m.userData.ghostFrom=m.material;m.userData.ghostOrder=m.renderOrder;m.material=twin?ghostOf(cutawayMaterials.get(m)??m.material as T.Material):invisibleInterior;m.renderOrder=faintOrder}
  else if(m.userData.ghostFrom){m.material=m.userData.ghostFrom;m.renderOrder=m.userData.ghostOrder??0;delete m.userData.ghostFrom}
  // A mesh hidden (another storey, a closed door) keeps its twin hidden with it: the twin is its child.
  if(twin)twin.visible=on
 })
 for(const actor of e.hidden??[])actor.visible=!on
 e.on=on
}
const ray=new T.Ray(),local=new T.Vector3(),dir=new T.Vector3(),hit=new T.Vector3(),area=new T.Box3()
function blocksView(box:GhostBox,x:number,y:number,z:number,toCamera:T.Vector3){
 const {w,d,yaw,top}=box,dx=x-box.x,dz=z-box.z
 if(Math.abs(dx)>40+w+d||Math.abs(dz)>40+w+d||y>=top)return false
 const c=Math.cos(yaw),s=Math.sin(yaw),lx=dx*c-dz*s,lz=dx*s+dz*c
 if(Math.abs(lx)<w&&Math.abs(lz)<d)return false
 dir.set(toCamera.x*c-toCamera.z*s,toCamera.y,toCamera.x*s+toCamera.z*c)
 area.min.set(-w,0,-d);area.max.set(w,top+.25,d)
 for(const height of avatarSamples){
  local.set(lx,y+height,lz);ray.set(local,dir)
  if(ray.intersectBox(area,hit)&&hit.distanceToSquared(local)<1600)return true
 }
 return false
}
export function updateGhosts(x:number,y:number,z:number,toCamera:T.Vector3,enabled:boolean){
 let house=-1
 for(const e of entries){
  const on=enabled&&blocksView(e.box,x,y,z,toCamera)
  if(on!==e.on)apply(e,on)
  if(on&&e.box.house!==undefined)house=e.box.house
 }
 return house
}

// 정적 부분은 건물 단위로 합쳐서 인접한 건물까지 함께 투명해지지 않도록 한다.
export function buildBuilding<R>(scene:T.Scene,box:GhostBox,build:(parts:T.Group)=>R){
 const parts=new T.Group(),start=scene.children.length
 const result=build(parts)
 const live=scene.children.slice(start)
 const baked=merge(parts,10000)
 scene.add(baked)
 addGhost([baked,...live],box)
 return result
}

// 여러 구조물이 한 메시로 합쳐지거나 별도의 건물 경계가 없는 경우도 시야를 확보한다.
// 카메라 공간에서 플레이어보다 앞에 있는 부분만 흐리게 하고 발밑 바닥은 유지한다.
const patched=new WeakSet<T.Material>()
export function protectView(root:T.Object3D){
 root.traverse(o=>{
  if(!(o instanceof T.Mesh))return
  for(const m of Array.isArray(o.material)?o.material:[o.material]){
   if(!(m instanceof T.MeshStandardMaterial||m instanceof T.MeshBasicMaterial)||m.transparent||patched.has(m))continue
   patched.add(m)
   const previous=m.onBeforeCompile.bind(m),key=m.customProgramCacheKey()
   m.customProgramCacheKey=()=>key+'|playerView'
   m.onBeforeCompile=(shader,renderer)=>{
    previous(shader,renderer)
    shader.uniforms.viewPlayer=xray.player
    shader.vertexShader='uniform vec3 viewPlayer; varying vec3 vToSurface;\n'+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
      vec3 focus=(viewMatrix*vec4(viewPlayer+vec3(0.,.95,0.),1.)).xyz;
      vToSurface=viewPlayer.y > -999. ? mvPosition.xyz-focus : vec3(0.);`)
    shader.fragmentShader='varying vec3 vToSurface;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
      #ifdef OPAQUE
      float r2=dot(vToSurface.xy,vToSurface.xy);
      if(vToSurface.z>1.1 && r2<4. && dot(viewMatrix[1].xyz,vToSurface)>-.75){
       float pattern=mod(floor(gl_FragCoord.x)+2.*floor(gl_FragCoord.y),5.);
       if(pattern>4.*smoothstep(1.7,4.,r2))discard;
      }
      #endif`)
   }
  }
 })
}
