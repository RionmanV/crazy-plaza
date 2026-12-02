import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {box,oval,cylinder,mesh} from '../core/shapes'
import {Fountain} from './Fountain'
import {Landscape} from './Landscape'
import {Props} from './Props'
import type {PropSnapshot} from '../../server/shared/props.mjs'
import {forest,orchard,isNearRoad,inCircle} from '../../server/shared/terrain.mjs'
import {halfSize,trees,props,house,houses,benches,pond,arena,market,garden,planters,stalls,bumpers,openGround,moveAcross,houseAt} from '../../server/shared/world.mjs'

const H=halfSize
const roofColors=[0xb96550,0x6f8fa8,0x8f9e5b,0xc98a4b]
const wallColor=0xe9cb9d
const cone=new T.ConeGeometry(1,1,7)
const rock=new T.IcosahedronGeometry(1,0)
// Cheap deterministic pseudo-random numbers so every client builds the same scenery.
const hash=(n:number)=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)}

export class World {
 private fountainWater=new T.Group()
 private fountain!:Fountain
 // Fade of each house's cut-away (1 solid, .2 see-through) and its own materials to fade.
 private fades:{opacity:number;target:number;materials:T.MeshStandardMaterial[];meshes:T.Mesh[]}[]=[]
 private readonly landscape:Landscape
 private props!:Props
 private viewerX=0
 private viewerZ=0
 // Per house: the cut-away part (upper walls, roof) and the hinged door.
 private cutaways:T.Group[]=[]
 private doors:T.Group[]=[]
 private doorAngles:number[]=houses.map(()=>0)
 constructor(private scene:T.Scene){
  const s=new T.Group()
  box(s,0xb4cb82,0,-.24,0,H*2,.45,H*2).castShadow=false
  this.landscape=new Landscape(s,scene,trees)
  // The central plaza meets the winding paths.
  cylinder(s,0xd4b792,0,.015,0,5.6,5.6,.08,40)
  cylinder(s,0xf0dbb6,0,.07,0,5.35,5.35,.045,40)
  for(let i=0;i<16;i++){const a=i/16*Math.PI*2;box(s,0xe2c79a,Math.cos(a)*4.6,.1,Math.sin(a)*4.6,.5,.03,.5).rotation.y=-a}
  this.fountain=new Fountain(s,this.fountainWater,0,0)
  scene.add(this.fountainWater)
  houses.forEach(([x,z],i)=>this.house(s,i,x,z))
  for(const [x,z] of benches)this.bench(s,x,z)
  this.districts(s)
  this.scatter(s)
  this.fence(s)
  this.lamps(s)
  scene.add(merge(s))
 }
 // Knockable trees and furniture: built separately so each one can move.
 setupProps(onKnock:(id:number)=>void,onLand:(id:number)=>void){this.props=new Props(this.scene,(id,parent)=>this.prop(id,parent),onKnock,onLand)}
 setProps(states:readonly PropSnapshot[],dt:number,now:number){this.props?.update(states,dt,now)}
 // One knockable prop standing in place (world coordinates).
 private prop(id:number,p:T.Object3D){
  const prop=props[id]
  if(prop.kind==='tree'){
   const [x,z]=trees[id]
   if(!inCircle(x,z,orchard)&&(inCircle(x,z,forest)||id>=26&&id%2===0))this.pine(p,x,z);else this.tree(p,x,z)
   // Fruit hangs in the orchard trees (and falls with them).
   if(inCircle(x,z,orchard))for(let j=0;j<5;j++){
    const a=j*2.31+id
    oval(p,j%3===0?0xe99668:0xe1b567,x+Math.cos(a)*.89,2.24+(j%3)*.28,z+Math.sin(a)*.83,.16,.16,.16)
   }
   return
  }
  const [hx,hz]=houses[prop.house],g=new T.Group();g.position.set(hx,0,hz);p.add(g)
  if(prop.kind==='bed'){
   box(g,0xa87051,1.75,.22,-1.3,1.44,.44,1.9)
   box(g,0xfff3dd,1.75,.5,-1.3,1.3,.16,1.76)
   box(g,[0x88bcbb,0xe0a34e,0xb98ec4,0x8fbf7a][prop.house%4],1.75,.56,-.95,1.34,.1,1.1)
   oval(g,0xffffff,1.75,.66,-1.95,.42,.12,.24)
  }else if(prop.kind==='dresser'){
   box(g,0xb67f50,-1.45,.45,-1.75,1.6,.9,.76)
   for(const y of [.3,.62])box(g,0x8d5b3e,-1.45,y,-1.36,1.4,.05,.03)
   cylinder(g,0x6e5a48,-1.05,1.05,-1.8,.05,.09,.3,8)
   oval(g,0xffe2a3,-1.05,1.27,-1.8,.2,.16,.2)
  }else if(prop.kind==='table'){
   cylinder(g,0xb67f50,.1,.72,.35,.6,.6,.08,14)
   cylinder(g,0x8d5b3e,.1,.36,.35,.08,.12,.7,8)
  }else cylinder(g,0xc58e5e,prop.x-hx,.24,prop.z-hz,.24,.24,.48,10)
 }
 private tree(p:T.Object3D,x:number,z:number){
  cylinder(p,0x966b4a,x,1,z,.27,.42,2,8)
  const h=2.8+Math.abs(x%3)*.2
  const crown=mesh(p,new T.IcosahedronGeometry(1,1),x%2?0x86ae68:0x74a477,x,h,z)
  crown.scale.set(1.53,1.82,1.45);crown.rotation.y=x
 }
 private pine(p:T.Object3D,x:number,z:number){
  cylinder(p,0x8a5f43,x,.7,z,.22,.32,1.4,7)
  ;[[2.1,1.5,1.9],[3.1,1.2,1.6],[3.95,.85,1.3]].forEach(([y,r,h],k)=>{
   const c=mesh(p,cone,k%2?0x5f9269:0x6d9f70,x,y,z);c.scale.set(r,h,r);c.rotation.y=x+k
  })
 }
 private house(s:T.Object3D,index:number,x:number,z:number){
  const {w,d,doorX,doorHalf}=house
  const left=doorX-doorHalf,right=doorX+doorHalf
  const g=new T.Group();g.position.set(x,0,z);s.add(g)
  // Floor and the knee-high walls stay; everything above is the cut-away.
  box(g,0xd8b98c,0,.03,0,w*2-.3,.06,d*2-.3)
  box(g,0xd98b74,.1,.07,.35,2.3,.02,1.6)
  const segments:[number,number,number,number][]=[
   [0,-d+.1,w*2,.2],[-w+.1,0,.2,d*2],[w-.1,0,.2,d*2],
   [(-w+left)/2,d-.1,left+w,.2],[(right+w)/2,d-.1,w-right,.2]]
  for(const [sx,sz,sw,sd] of segments)box(g,wallColor,sx,.5,sz,sw,1,sd)
  box(g,0xc99a6b,0,.06,d-.1,w*2+.04,.12,.24)
  // Furniture (bed, dresser, table, stools) is drawn by prop(), so it can be knocked about.
  // Outside: stepping stones to the door, a mailbox, a flower box.
  for(let k=0;k<3;k++)cylinder(g,0xd9cbb2,doorX+(k%2?.15:-.1),.03,d+.8+k*.8,.38,.42,.06,9)
  cylinder(g,0x6e5a48,w-.3,.45,d+1.1,.06,.06,.9,6)
  box(g,0xd06b55,w-.3,.98,d+1.1,.32,.26,.5)
  box(g,0xa87051,1.3,.92,d+.12,1.5,.22,.26)
  for(let k=0;k<4;k++)oval(g,[0xf4979d,0xffd06e,0xf8e5b5,0xdac0ea][(k+index)%4],.8+k*.34,1.1,d+.12,.13,.1,.12)

  const cut=new T.Group();cut.position.copy(g.position);this.scene.add(cut);this.cutaways.push(cut)
  for(const [sx,sz,sw,sd] of segments)box(cut,wallColor,sx,2,sz,sw,2,sd)
  box(cut,wallColor,doorX,2.55,d-.1,doorHalf*2,.9,.2)
  // Windows: front and the right side (the side the camera sees).
  box(cut,0xffefc7,1.3,1.72,d+.02,1.4,1.1,.12)
  box(cut,0x88bcbb,1.3,1.72,d+.06,1.18,.88,.08)
  box(cut,0xffefc7,1.3,1.72,d+.1,.08,.88,.04)
  box(cut,0xffefc7,w+.02,1.72,-.4,.12,1.1,1.6)
  box(cut,0x88bcbb,w+.06,1.72,-.4,.08,.88,1.38)
  const roof=new T.Shape();roof.moveTo(-w-.4,0);roof.lineTo(0,1.85);roof.lineTo(w+.4,0);roof.closePath()
  mesh(cut,new T.ExtrudeGeometry(roof,{depth:d*2+.6,bevelEnabled:false}),roofColors[index%4],0,3,-d-.3)
  box(cut,0xcb9476,w-1.1,4.1,-.7,.55,1.4,.6)
  box(cut,0xa86a56,0,3.02,0,w*2+.1,.08,d*2+.1)
  // Own materials per house so one house can fade without fading every wall of that colour.
  const own=new Map<T.Material,T.MeshStandardMaterial>(),meshes:T.Mesh[]=[]
  cut.traverse(o=>{
   if(!(o instanceof T.Mesh))return
   const base=o.material as T.MeshStandardMaterial
   if(!own.has(base))own.set(base,base.clone())
   o.material=own.get(base)!;meshes.push(o)
  })
  this.fades.push({opacity:1,target:1,materials:[...own.values()],meshes})

  const door=new T.Group();door.position.set(x+left,0,z+d-.1);this.scene.add(door);this.doors.push(door)
  box(door,0x678d83,doorHalf,1.05,0,doorHalf*2-.04,2.1,.12)
  box(door,0x5a7c73,doorHalf,1.55,.07,doorHalf*2-.4,.7,.03)
  oval(door,0xecc782,doorHalf*2-.25,1,.1,.07,.07,.07)
 }
 private bench(p:T.Object3D,x:number,z:number){
  for(const side of [-1,1]){box(p,0x49695f,x+side*.83,.32,z,.16,.65,.65);box(p,0x49695f,x+side*.83,.85,z-.32,.12,.86,.12)}
  for(let i=0;i<3;i++)box(p,0xb67f50,x,.62,z-.24+i*.23,2.14,.13,.19)
  box(p,0xc58e5e,x,1.10,z-.34,2.14,.32,.13)
 }
 private districts(s:T.Object3D){
  cylinder(s,0xcca97d,pond.x,.055,pond.z,pond.r,pond.r,.11,44)
  cylinder(s,0x60bdb8,pond.x,.11,pond.z,7.62,7.62,.055,44)
  cylinder(s,0x8cd4c9,pond.x,.14,pond.z,5.7,5.7,.022,40)
  for(let i=0;i<13;i++){
   const a=i*2.399,r=2+(i%5)*1.04
   const x=pond.x+Math.cos(a)*r,z=pond.z+Math.sin(a)*r
   oval(s,0x78a955,x,.18,z,.48,.035,.39)
   if(i%3===0)oval(s,0xffb7af,x,.25,z,.16,.095,.16)
  }
  for(let i=0;i<34;i++){ // reeds on the bank
   const a=i*.37+hash(i)*.2,r=pond.r+.15
   if(Math.sin(a*1.7)>.35)continue
   const x=pond.x+Math.cos(a)*r,z=pond.z+Math.sin(a)*r
   for(let k=0;k<3;k++)box(s,k?0x7fa86a:0x6c9658,x+(k-1)*.12,.45+k*.1,z+(k%2)*.1,.05,.9+k*.2,.05)
  }
  cylinder(s,0xcb937d,arena.x,.03,arena.z,arena.r,arena.r,.08,44)
  cylinder(s,0xf0c4ae,arena.x,.08,arena.z,arena.r-.42,arena.r-.42,.065,44)
  for(const [x,z] of bumpers){
   cylinder(s,0x916459,x,.24,z,.75,.78,.44)
   oval(s,0xf2ae73,x,.61,z,.76,.54,.76)
   oval(s,0xffce9b,x,.98,z,.55,.15,.55)
  }
  for(let i=0;i<8;i++){ // pennant posts around the ring
   const a=i*Math.PI/4,x=arena.x+Math.cos(a)*(arena.r+.2),z=arena.z+Math.sin(a)*(arena.r+.2)
   cylinder(s,0x7a5a48,x,1,z,.06,.08,2,6)
   box(s,i%2?0xe0a34e:0xc97464,x+.25,1.75,z,.5,.32,.04)
  }
  cylinder(s,0xe6b083,market.x,.023,market.z,8.5,8.5,.056,36)
  for(const [index,[x,z]] of stalls.entries()){
   box(s,0xa57455,x,.58,z,3.6,1.14,1.85)
   box(s,0xf0c89a,x,1.16,z,3.8,.19,2.02)
   for(const side of [-1,1])box(s,0x875a45,x+side*1.58,1.93,z-.75,.14,1.6,.15)
   for(let stripe=0;stripe<8;stripe++)box(s,stripe%2?0xffe5b0:[0xc97464,0x7fa79c,0xe0a34e][index%3],x-1.575+stripe*.45,2.75,z,.455,.13,2.22).rotation.x=.15
   for(let fruit=0;fruit<5;fruit++)oval(s,fruit%2?0xe38471:0xfac46c,x-1.05+fruit*.46,1.35,z+.37,.2,.17,.2)
  }
  for(const [x,z,kind] of [[-35,-24.6,0],[-34.2,-24.2,1],[-29,-24.6,1],[-35,-39.4,0],[-28.8,-39.4,1],[-29.6,-39.6,0]]){
   if(kind)cylinder(s,0x9b6a45,x,.45,z,.38,.42,.9,12)
   else box(s,0xc49461,x,.35,z,.7,.7,.7)
  }
  cylinder(s,0x9fbd6b,garden.x,.035,garden.z,8.5,8.5,.08,36)
  for(const [index,[x,z]] of planters.entries()){
   box(s,0xb8895b,x,.35,z,3,.68,1.6)
   box(s,0x82684a,x,.7,z,2.8,.08,1.4)
   for(let i=0;i<6;i++){
    const px=x-1.14+i*.46,pz=z+(i%2?.33:-.33)
    oval(s,0x74a768,px,.85,pz,.18,.21,.17)
    oval(s,[0xffd06e,0xf4979d,0xf8e5b5,0xdac0ea][index],px,1.04,pz,.17,.12,.15)
   }
  }
  for(let i=0;i<28;i++){ // little picket fence around the garden
   const a=i/28*Math.PI*2
   if(Math.abs(Math.sin(a))<.16||Math.abs(Math.cos(a))<.16)continue
   box(s,0xf3ead2,garden.x+Math.cos(a)*8.9,.38,garden.z+Math.sin(a)*8.9,.14,.76,.14)
  }
 }
 // Flowers, bushes and rocks on open grass, placed the same way on every client.
 private scatter(s:T.Object3D){
  const near=(x:number,z:number,r:number)=>trees.some(([tx,tz])=>Math.hypot(x-tx,z-tz)<r)
  for(let i=0;i<660;i++){
   const x=(hash(i)*2-1)*(H-3),z=(hash(i+500)*2-1)*(H-3)
   if(!openGround(x,z,.3)||near(x,z,1.2))continue
   const g=new T.Group();s.add(g);g.position.set(x,0,z)
   for(let k=0;k<3;k++){
    const a=k*2.3+i,bx=Math.cos(a)*.2,bz=Math.sin(a)*.2
    box(g,0x779a58,bx,.12,bz,.04,.23,.04)
    oval(g,[0xffc868,0xfff0d4,0xf4979d,0xdac0ea][(i+k)%4],bx,.24,bz,.095,.064,.09)
   }
  }
  for(let i=0;i<210;i++){
   const x=(hash(i+900)*2-1)*(H-3),z=(hash(i+1400)*2-1)*(H-3)
   if(!openGround(x,z,.8)||near(x,z,2))continue
   const size=.45+hash(i+77)*.35
   oval(s,i%2?0x6f9e5a:0x5f8f52,x,size*.7,z,size*1.2,size,size)
   oval(s,0x7fae64,x+size*.6,size*.55,z+.2,size*.8,size*.75,size*.8)
   if(i%4===0)for(let k=0;k<3;k++)oval(s,0xd9534f,x+Math.cos(k*2)*size,size*1.1,z+Math.sin(k*2)*size*.8,.07,.07,.07)
  }
  for(let i=0;i<130;i++){
   const x=(hash(i+2100)*2-1)*(H-3),z=(hash(i+2600)*2-1)*(H-3)
   if(!openGround(x,z,.6)||near(x,z,1.5))continue
   const r=mesh(s,rock,i%3?0xb3aea2:0x9d998e,x,.15,z)
   r.scale.set(.35+hash(i)*.4,.22+hash(i+1)*.2,.3+hash(i+2)*.35);r.rotation.y=i
  }
 }
 // Wooden fence along the edge of the world.
 private fence(s:T.Object3D){
  const e=H-.6
  for(let t=-e;t<=e;t+=2.6)for(const [x,z] of [[t,-e],[t,e],[-e,t],[e,t]])box(s,0x9a6b48,x,.45,z,.2,.9,.2)
  for(const y of [.35,.72]){
   box(s,0xb3825a,0,y,-e,e*2,.09,.08);box(s,0xb3825a,0,y,e,e*2,.09,.08)
   box(s,0xb3825a,-e,y,0,.08,.09,e*2);box(s,0xb3825a,e,y,0,.08,.09,e*2)
  }
 }
 private lamps(s:T.Object3D){
  const spots:number[][]=[[-5,10],[5,10],[-32,-14],[32,-12],[-32,17],[32,16],[-10,-32],[11,32]]
  for(const [x,z] of [[-35,7],[-58,9],[-85,-6],[-109,0],[38,-11],[59,-23],[81,-44],[98,-58],[-8,30],[12,52],[49,74],[76,91],[100,109],[-98,-70],[-107,-82]])if(isNearRoad(x,z,2))spots.push([x,z])
  for(const [x,z] of spots){
   if(houses.some(([hx,hz])=>Math.abs(x-hx)<house.w+1&&Math.abs(z-hz)<house.d+1)||
    trees.some(([tx,tz])=>Math.hypot(x-tx,z-tz)<1.5))continue
   cylinder(s,0x586b54,x,1.1,z,.09,.14,2.25,8)
   oval(s,0xffdc8f,x,2.25,z,.23,.26,.23)
   cylinder(s,0x586b54,x,2.52,z,.16,.29,.15,8)
  }
 }
 // Swing doors toward their shared open/closed state.
 setDoors(open:ArrayLike<number>|undefined,dt:number){
  this.doors.forEach((door,i)=>{
   this.doorAngles[i]=T.MathUtils.damp(this.doorAngles[i],open?.[i]?-1.9:0,9,dt)
   door.rotation.y=this.doorAngles[i]
  })
 }
 // Fade the roof and upper walls of the house the player is in (or just behind) to 20% so the
 // inside shows but the house is still faintly there.
 setViewer(x:number,z:number){
  this.viewerX=x;this.viewerZ=z
  const inside=houseAt(x,z)
  houses.forEach(([hx,hz],i)=>{
   const behind=x>hx-house.w-2.5&&x<hx+house.w+.5&&z>hz-house.d-4.5&&z<hz-house.d+.4
   this.fades[i].target=i===inside?0:behind?.15:1
  })
 }
 update(dt:number){
  this.fountain.update(dt)
  this.landscape.update(dt,this.viewerX,this.viewerZ)
  for(const fade of this.fades){
   if(Math.abs(fade.opacity-fade.target)<.005)continue
   fade.opacity=T.MathUtils.damp(fade.opacity,fade.target,10,dt)
   if(Math.abs(fade.opacity-fade.target)<.01)fade.opacity=fade.target
   const solid=fade.opacity>=.999
   for(const m of fade.materials){
    // Switching transparency changes the shader program, so the material must be rebuilt.
    if(m.transparent===solid){m.transparent=!solid;m.depthWrite=solid;m.needsUpdate=true}
    m.opacity=fade.opacity
   }
   for(const m of fade.meshes){m.castShadow=solid;m.visible=fade.opacity>.01}
  }
 }
 bounceAt(x:number,z:number){this.landscape.bounceAt(x,z)}
 move(pos:T.Vector3,dx:number,dz:number,open?:ArrayLike<number>){
  moveAcross(pos,dx,dz,open)
 }
}

// Batch static scenery per cell and material so distant districts are culled.
function merge(source:T.Group){
 source.updateMatrixWorld(true)
 const buckets=new Map<string,{material:T.Material;casts:boolean;parts:T.BufferGeometry[]}>()
 const centre=new T.Vector3()
 source.traverse(object=>{
  if(!(object instanceof T.Mesh))return
  const geometry=(object.geometry.index?object.geometry.toNonIndexed():object.geometry.clone()) as T.BufferGeometry
  for(const name of Object.keys(geometry.attributes))if(name!=='position'&&name!=='normal')geometry.deleteAttribute(name)
  geometry.applyMatrix4(object.matrixWorld)
  geometry.computeBoundingBox()
  geometry.boundingBox?.getCenter(centre)
  const material=object.material as T.Material
  const key=material.uuid+':'+Number(object.castShadow)+':'+Math.floor(centre.x/30)+':'+Math.floor(centre.z/30)
  let bucket=buckets.get(key)
  if(!bucket){bucket={material,casts:object.castShadow,parts:[]};buckets.set(key,bucket)}
  bucket.parts.push(geometry)
 })
 const result=new T.Group()
 for(const {material,casts,parts} of buckets.values()){
  const merged=mergeGeometries(parts)
  parts.forEach(g=>g.dispose())
  if(!merged)continue
  const m=new T.Mesh(merged,material);m.castShadow=casts;m.receiveShadow=true
  result.add(m)
 }
 return result
}
