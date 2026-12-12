import {lightBudget} from '../core/LightBudget'
import * as T from 'three'
import {props} from '../../server/shared/world.mjs'
import {nightness} from '../../server/shared/daytime.mjs'
import {setFashionNight} from '../character/FashionModels'
import {buildings} from '../../server/shared/city.mjs'
import {toWorld,doorHalf} from '../../server/shared/buildings.mjs'
import {cutaway} from '../core/shapes'

// Day and night: the sunlight turns orange at dusk and becomes a dim blue moonlight (still
// casting shadows, so the night is dark but readable). After dark every street lamp's glass
// glows, a warm pool of light lies under it, and the lamps nearest the camera really light up
// what is around them (a few point lights handed out to the closest lamps).
// The lanterns either side of every city building's door (Buildings.ts), and their house-number lamp:
// see-through with the walls when the camera looks inside, lit with the street lamps.
export const doorGlass=cutaway(new T.MeshStandardMaterial({color:0xfff1d0,emissive:0xffc46a,emissiveIntensity:0,flatShading:true}))
export const lampGlass=new T.MeshStandardMaterial({color:0xfff3cf,emissive:0xffcf7a,emissiveIntensity:0,flatShading:true})

type Lamp={id:number;x:number;y:number;z:number;ground:number;size:number}
type LampPool={mesh:T.InstancedMesh;lamps:Lamp[]}
const day={sky:new T.Color(0xfff5dd),ground:new T.Color(0xb0bc93),sun:new T.Color(0xffe4bd),back:new T.Color(0x84c6ef)}
const night={sky:new T.Color(0x7d93c8),ground:new T.Color(0x2b3838),sun:new T.Color(0xa9bdf5),back:new T.Color(0x203652)}
const dusk=new T.Color(0xff9a62)
const lightCount=8
// A soft round spot: bright in the middle, fading to nothing at the rim.
function poolTexture(){
 const c=document.createElement('canvas');c.width=c.height=128
 const g=c.getContext('2d')!,r=g.createRadialGradient(64,64,0,64,64,64)
 r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.45,'rgba(255,255,255,.55)');r.addColorStop(1,'rgba(255,255,255,0)')
 g.fillStyle=r;g.fillRect(0,0,128,128)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t
}
export class DayNight{
 private lamps:Lamp[]=[]
 private pools:LampPool[]=[]
 private poolMaterial:T.MeshBasicMaterial
 private lights:T.PointLight[]=[]
 private knocked=new Set<number>()
 private poolsDirty=true
 private nextAssign=0
 night=0
 constructor(private scene:T.Scene,private hemi:T.HemisphereLight,private sun:T.DirectionalLight){
  for(const [id,p] of props.entries()){
   if(p.kind!=='lamp')continue
   const yaw=p.yaw??0,kind=p.style
   // Where the lamp head hangs (see Furniture.lamp): over the post for park lanterns, at the end
   // of the arm for street lamps.
   const reach=kind==='park'?0:kind==='city'?1.8:1.3,height=kind==='park'?2.86:kind==='city'?5.4:4.2
   this.lamps.push({id,x:p.x+Math.sin(yaw)*reach,y:(p.base??0)+height,z:p.z+Math.cos(yaw)*reach,ground:(p.base??0)+.08,size:kind==='park'?3.4:kind==='city'?5.4:4.6})
  }
  // A warm pool of light on the step in front of every building's door (ids below zero: they are never knocked over).
  buildings.forEach((b,i)=>{
   const [x,z]=toWorld(b,0,b.d+.9)
   this.lamps.push({id:-1-i,x,y:2.3,z,ground:.06,size:doorHalf*2.4})
  })
  this.poolMaterial=new T.MeshBasicMaterial({map:poolTexture(),color:0xffc777,transparent:true,opacity:0,depthWrite:false,
   blending:T.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4})
  // The texture has transparent corners. A two-triangle plane draws the same light pool.
  const plane=new T.PlaneGeometry(2,2);plane.rotateX(-Math.PI/2)
  const cells=new Map<string,Lamp[]>()
  for(const lamp of this.lamps){
   const key=Math.floor(lamp.x/64)+':'+Math.floor(lamp.z/64)
   const cell=cells.get(key)
   if(cell)cell.push(lamp);else cells.set(key,[lamp])
  }
  // Each cell can be culled independently, including when the camera only sees a small area.
  for(const lamps of cells.values()){
   const mesh=new T.InstancedMesh(plane,this.poolMaterial,lamps.length)
   mesh.renderOrder=2;mesh.visible=false
   this.pools.push({mesh,lamps});scene.add(mesh)
  }
  this.placePools()
  for(let i=0;i<lightCount;i++){
   const light=new T.PointLight(0xffc77a,0,11,1.4)
   light.position.set(0,-50,0);light.visible=false;scene.add(light);this.lights.push(light)
  }
 }
 // Knocked-over lamps stop lighting the ground.
 setKnocked(ids:Iterable<number>){
  const next=new Set(ids)
  if(next.size===this.knocked.size&&[...next].every(id=>this.knocked.has(id)))return
  this.knocked=next;this.poolsDirty=true
 }
 private placePools(){
  const m=new T.Matrix4(),q=new T.Quaternion(),s=new T.Vector3(),p=new T.Vector3()
  for(const {mesh,lamps} of this.pools){
   lamps.forEach((lamp,i)=>{
    const size=this.knocked.has(lamp.id)?0:lamp.size
    p.set(lamp.x,lamp.ground,lamp.z);s.set(size,1,size)
    mesh.setMatrixAt(i,m.compose(p,q,s))
   })
   // The initial bounds include all lamps, so switching individual lamps off cannot grow them.
   if(!mesh.boundingSphere)mesh.computeBoundingSphere()
   mesh.instanceMatrix.needsUpdate=true
  }
  this.poolsDirty=false
 }
 // day: 0..1 (0 midnight); focus: what the camera looks at.
 update(dayTime:number,focus:T.Vector3,now:number){
  const n=nightness(dayTime),edge=Math.sin(Math.min(1,n*1.15)*Math.PI)
  this.night=n
  setFashionNight(n)
  this.hemi.color.lerpColors(day.sky,night.sky,n);this.hemi.groundColor.lerpColors(day.ground,night.ground,n)
  this.hemi.intensity=2.05-1.35*n
  this.sun.color.lerpColors(day.sun,night.sun,n).lerp(dusk,edge*.55)
  this.sun.intensity=2.25-1.65*n
  if(this.scene.background instanceof T.Color)this.scene.background.lerpColors(day.back,night.back,n)
  // Lamps: off by day, warming up through dusk.
  const glow=T.MathUtils.smoothstep(n,.3,.8)
  lampGlass.emissiveIntensity=glow*1.6
  doorGlass.emissiveIntensity=glow*1.8
  this.poolMaterial.opacity=glow*.42
  for(const {mesh} of this.pools)mesh.visible=glow>.01
  if(glow>.01&&this.poolsDirty)this.placePools()
  // Lamp lights exist only at night (and only as many as the budget allows); the count stays the
  // same all night so shaders are not rebuilt while walking about.
  this.lights.forEach((light,i)=>{light.visible=glow>.01&&i<lightBudget.lamps})
  if(glow<=.01){for(const light of this.lights)light.intensity=0;return}
  if(now>=this.nextAssign){
   this.nextAssign=now+250
   const near=this.lamps.filter(l=>!this.knocked.has(l.id)&&Math.abs(l.x-focus.x)<40&&Math.abs(l.z-focus.z)<40)
    .sort((a,b)=>Math.hypot(a.x-focus.x,a.z-focus.z)-Math.hypot(b.x-focus.x,b.z-focus.z))
   this.lights.forEach((light,i)=>{
    const lamp=near[i]
    if(lamp)light.position.set(lamp.x,lamp.y-.35,lamp.z);else light.position.set(0,-50,0)
    light.distance=lamp?lamp.size*2.2:1
   })
  }
  for(const light of this.lights)light.intensity=light.position.y<0?0:glow*14
 }
}
