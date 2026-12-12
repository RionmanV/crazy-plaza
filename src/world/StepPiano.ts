import * as T from 'three'
import {box,textured} from '../core/shapes'
import {sign} from '../core/textures'
import {pianoKeyAt,pianoKeys,stepPiano} from '../../server/shared/terrain.mjs'
import type {PlayerSnapshot} from '../net/Network'

const audibleRange=24

export class StepPiano{
 private readonly keys:{note:number;mesh:T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;height:number;press:number}[]=[]
 private readonly notes=new Map<number,number>()
 constructor(staticParts:T.Group,scene:T.Scene){
  const {x,z,w,d,top,label}=stepPiano
  box(staticParts,0x435654,x,.059,z,w*2,.14,d*2)
  textured(staticParts,'wood',x,.118,z,w*2-.13,.064,d*2-.13,{color:0xd4ab82,shadow:false})
  const board=new T.Mesh(new T.PlaneGeometry(4.2,.77),sign(label,'#355d55','#fff4da',420,77))
  board.position.set(x,1.35,z-d+.05);staticParts.add(board)
  for(const side of [-1,1])box(staticParts,0x465851,x+side*1.81,.79,z-d,.085,1.55,.085)
  const moving=new T.Group()
  for(const {note,x,z,w,d,black} of pianoKeys){
   const height=black?top+.019:top-.036,thickness=black?.092:.072
   const paint=new T.MeshStandardMaterial({color:black?0x28373f:0xffffff,roughness:.54,emissive:0x54cecf,emissiveIntensity:0})
   paint.userData.noSnow=true
   const key=new T.Mesh(new T.BoxGeometry(w*2-.055,thickness,d*2-.06),paint)
   key.position.set(x,height,z);key.receiveShadow=true
   moving.add(key);this.keys.push({note,mesh:key,height,press:0})
  }
  scene.add(moving)
 }

 update(dt:number,viewer:T.Vector3,standing:boolean,others:readonly PlayerSnapshot[]){
  this.notes.clear()
  const dx=Math.max(0,Math.abs(viewer.x-stepPiano.x)-stepPiano.w)
  const dz=Math.max(0,Math.abs(viewer.z-stepPiano.z)-stepPiano.d)
  if(Math.hypot(dx,dz)<audibleRange){
   if(standing){
    const key=pianoKeyAt(viewer.x,viewer.y,viewer.z)
    if(key)this.notes.set(key.note,1)
   }
   for(const p of others){
    if(p.npc||p.hp<=0||p.flying||(p.car??-1)>=0||(p.bus??-1)>=0||(p.sitting??-1)>=0)continue
    const key=pianoKeyAt(p.x,p.y,p.z)
    if(!key)continue
    const distance=Math.hypot(p.x-viewer.x,p.z-viewer.z,p.y-viewer.y)
    const volume=.85*Math.max(0,1-distance/audibleRange)
    if(volume>(this.notes.get(key.note)??0))this.notes.set(key.note,volume)
   }
  }
  for(const key of this.keys){
   const target=this.notes.has(key.note)?1:0
   if(key.press===target)continue
   key.press=T.MathUtils.damp(key.press,target,19,dt)
   if(Math.abs(key.press-target)<.001)key.press=target
   key.mesh.material.emissiveIntensity=key.press*.76
   key.mesh.position.y=key.height-key.press*.033
  }
  return this.notes
 }
}
