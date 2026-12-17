import * as T from 'three'
import {box,cylinder} from '../core/shapes'
import {playground,playOffsets} from '../../server/shared/terrain.mjs'
import {swingFrame,seesaw,roundabout,swingXs,rideStates} from '../../server/shared/plaza-interactions.mjs'

// 꼬마 놀이터: a soft rubber floor, a red-and-yellow swing frame with two swings, a blue seesaw on
// a yellow pivot and a four-colour 뺑뺑이. The frame, pivot and floor are static (merged); the swings,
// the seesaw plank and the roundabout move with the shared ride state every frame.
const up=new T.Vector3(0,1,0)
function rod(p:T.Object3D,color:number,a:T.Vector3,b:T.Vector3,r:number){
 const axis=b.clone().sub(a),mesh=cylinder(p,color,0,0,0,r,r,axis.length(),8)
 mesh.position.copy(a).lerp(b,.5);mesh.quaternion.setFromUnitVectors(up,axis.normalize())
 return mesh
}
export class Playground{
 private readonly swings:T.Group[]=[]
 private readonly plank=new T.Group()
 private readonly spinner=new T.Group()
 private readonly root=new T.Group()
 constructor(parent:T.Group,scene:T.Scene,private site=0){
  const offset=playOffsets[site],s=new T.Group()
  s.position.set(offset.x,0,offset.z);parent.add(s)
  this.root.position.copy(s.position)
  this.root.userData.showOnMap=true
  const {x,z,r}=playground
  // Rubber floor: peach with a mint rim and a few round play spots.
  cylinder(s,0x8fd3bf,x,.02,z,r+.35,r+.35,.04,48).castShadow=false
  cylinder(s,0xf3c49a,x,.03,z,r,r,.04,48).castShadow=false
  for(const [dx,dz,color] of [[-6.5,-1,0xf7a6a0],[2,-7.5,0xa7d4f2],[6.5,6.5,0xf9dc7c],[-6,6.8,0xb9e3a3]] as const)
   cylinder(s,color,x+dx,.034,z+dz,.9,.9,.04,24).castShadow=false
  // Swing frame: two splayed legs at each end and a yellow bar across the top.
  const f=swingFrame
  for(const side of [-1,1]){
   const top=new T.Vector3(f.x+side*(f.half+.1),f.top+.05,f.z)
   for(const end of [-1,1])rod(s,0xe2574c,new T.Vector3(f.x+side*(f.half+.1),0,f.z+end*.85),top,.09)
   box(s,0xe2574c,f.x+side*(f.half+.1),f.top+.05,f.z,.24,.2,.24)
  }
  rod(s,0xf5c242,new T.Vector3(f.x-f.half-.2,f.top+.05,f.z),new T.Vector3(f.x+f.half+.2,f.top+.05,f.z),.08)
  swingXs.forEach((sx,i)=>{
   const g=new T.Group();g.position.set(sx,f.top,f.z);this.root.add(g);this.swings.push(g)
   for(const side of [-1,1])box(g,0x8b8f95,side*.3,-f.rope/2,0,.03,f.rope,.03)
   box(g,i?0x5aa6e0:0xf07c5c,0,-f.rope-.04,0,.72,.08,.34)
  })
  // Seesaw: a pivot block, and a plank with a handle near each end.
  box(s,0xf5c242,seesaw.x,seesaw.pivot/2,seesaw.z,.34,seesaw.pivot,.42)
  this.plank.position.set(seesaw.x,seesaw.pivot+.08,seesaw.z);this.root.add(this.plank)
  box(this.plank,0x4a9fd8,0,0,0,seesaw.half*2+.2,.1,.42)
  for(const end of [-1,1]){
   box(this.plank,0x3a83b8,end*(seesaw.half+.05),.06,0,.2,.04,.46)
   box(this.plank,0xe2574c,end*1.4,.22,0,.06,.34,.06)
   box(this.plank,0xe2574c,end*1.4,.4,0,.06,.06,.36)
  }
  // 뺑뺑이: a four-colour deck on a grey hub, a centre post and four hand rails.
  cylinder(s,0x9aa3a8,roundabout.x,.1,roundabout.z,.45,.5,.2,16)
  this.spinner.position.set(roundabout.x,0,roundabout.z);this.root.add(this.spinner)
  const colors=[0xf07c5c,0xf5c242,0x5aa6e0,0x7cc47a]
  colors.forEach((color,i)=>{
   const deck=new T.Mesh(new T.CylinderGeometry(roundabout.r,roundabout.r,.1,12,1,false,i*Math.PI/2,Math.PI/2),new T.MeshStandardMaterial({color,roughness:.7}))
   deck.position.y=roundabout.top-.05;deck.castShadow=true;deck.receiveShadow=true;this.spinner.add(deck)
  })
  cylinder(this.spinner,0xd9dde0,0,.75,0,.1,.12,.9,10)
  for(let i=0;i<4;i++){
   const a=i*Math.PI/2+Math.PI/4,rail=new T.Group();rail.rotation.y=-a;this.spinner.add(rail)
   box(rail,0xd9dde0,.55,1.05,0,1.1,.06,.06)
   box(rail,0xd9dde0,1.08,.68,0,.06,.74,.06)
  }
  scene.add(this.root)
 }
 update(viewerX:number,viewerZ:number,sees:(x:number,z:number,r:number)=>boolean=(px,pz,r)=>Math.hypot(viewerX-px,viewerZ-pz)<r){
  const rideState=rideStates[this.site]
  const near=sees(playground.x+this.root.position.x,playground.z+this.root.position.z,90)
  this.root.visible=near
  if(!near)return
  this.swings.forEach((g,i)=>{g.rotation.x=-rideState.swings[i]})
  this.plank.rotation.z=rideState.tilt
  this.spinner.rotation.y=-rideState.turn
 }
}
