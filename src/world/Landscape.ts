import * as T from 'three'
import {box,oval,cylinder,mesh} from '../core/shapes'
import {halfSize,roads,river,bridges,buildings,ledges,boulders,bouncePads,springs,boostPads,mudPatches,warps,terrainRegions,forest,orchard,taxis,tents,windmill,windField,inCircle,onBridge,type Bridge,type Circle,type Ribbon} from '../../server/shared/terrain.mjs'

const stone = new T.IcosahedronGeometry(1,0)
const colors = [0x9fafa4,0xa3aa8b,0xa2b1b7,0xb3a48d]
export const trailColors = {bounce:'#d77866',spring:'#398d80',boost:'#daaa54',portal:'#8266a9',mud:'#7b694a',wind:'#638b9b'}

function ribbon(parent:T.Object3D,route:Ribbon,height:number,extraWidth=0){
 const positions:number[]=[],indices:number[]=[]
 for(const [i,[x,z]] of route.points.entries()){
  const a=route.points[Math.max(0,i-1)],b=route.points[Math.min(route.points.length-1,i+1)]
  const length=Math.hypot(b[0]-a[0],b[1]-a[1])||1
  const variation=Math.sin(i*.071)*.13+Math.sin(i*.22)*.06
  const radius=route.width/2+extraWidth+variation
  const sideX=(b[1]-a[1])/length*radius,sideZ=(a[0]-b[0])/length*radius
  positions.push(x+sideX,height,z+sideZ,x-sideX,height,z-sideZ)
  if(i){const j=i*2;indices.push(j-2,j-1,j,j-1,j+1,j)}
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setIndex(indices)
 geometry.computeVertexNormals()
 const surface=mesh(parent,geometry,new T.Color(route.color).getHex(),0,0,0)
 surface.castShadow=false
 return surface
}
function stain(parent:T.Object3D,place:Circle,color:number,y:number,seed:number){
 const outline=new T.Shape()
 for(let i=0;i<64;i++){
  const a=i*Math.PI*2/64
  const r=place.r*(1+.07*Math.sin(a*3+seed)+.045*Math.cos(a*7+seed))
  const px=Math.cos(a)*r,pz=Math.sin(a)*r*.86
  if(!i)outline.moveTo(px,pz);else outline.lineTo(px,pz)
 }
 outline.closePath()
 const patch=mesh(parent,new T.ShapeGeometry(outline),color,place.x,y,place.z)
 patch.rotation.x=-Math.PI/2;patch.castShadow=false
}
function skyBuildings(group:T.Group){
 buildings.forEach(({x,z,w,d,h,color},index)=>{
  box(group,0xb7b5a6,x,.07,z,w*2+1,.13,d*2+1)
  box(group,color,x,h/2,z,w*2,h,d*2)
  box(group,0xd7d9cf,x,h-.14,z,w*2+.32,.3,d*2+.32)
  box(group,0x52676e,x,h+.075,z,w*2-.56,.18,d*2-.56)
  box(group,0xa7b5ad,x-w*.36,h+.47,z+d*.32,1.28,.84,1.5)
  if(index%3===0){
   cylinder(group,0x647f7a,x+w*.55,h+.85,z-d*.6,.065,.1,1.65,8)
   oval(group,0xf5b772,x+w*.55,h+1.69,z-d*.6,.13,.13,.13)
  }
  const face=0x657982, lit=0xffdf99
  for(let y=1.8;y<h-.85;y+=1.39){
   box(group,face,x,y,z+d+.014,w*1.77,.44,.045)
   box(group,face,x+w+.014,y,z,.045,.44,d*1.73)
   for(let j=-2;j<=2;j++){
    const color=(Math.round(y*3)+j+index)%4===0?lit:0xb9d1cf
    box(group,color,x+j*w*.32,y,z+d+.043,w*.2,.29,.035)
    box(group,color,x+w+.043,y,z+j*d*.32,.035,.29,d*.2)
   }
  }
  box(group,0xf5d6a8,x,.89,z+d+.045,1.28,1.78,.095)
  box(group,0x34646c,x,1.97,z+d+.27,2.7,.16,.63)
  for(const side of [-1,1])box(group,0x415b61,x+side*(w-.13),h/2,z+d+.1,.2,h,.12)
 })
 for(const [x,z,a] of taxis){
  const taxi=new T.Group();taxi.position.set(x,0,z);taxi.rotation.y=a;group.add(taxi)
  box(taxi,0xe6a96b,0,.42,0,1.24,.54,2.31)
  box(taxi,0x89a9ad,0,.77,-.12,.95,.47,1.29)
  box(taxi,0xffd77a,0,1.055,-.17,.45,.11,.27)
  for(const px of [-.57,.57])for(const pz of [-.71,.71]){
   const wheel=cylinder(taxi,0x354b50,px,.255,pz,.245,.245,.17,10)
   wheel.rotation.z=Math.PI/2
  }
 }
}
function stoneSteps(group:T.Group){
 for(const [i,p] of ledges.entries()){
  box(group,colors[i%colors.length],p.x,p.top/2,p.z,p.w*2,p.top,p.d*2)
  box(group,0xd4c7a4,p.x,p.top-.085,p.z,p.w*2+.05,.17,p.d*2+.04)
  for(const side of [-1,1]){
   const chip=mesh(group,stone,colors[(i+1)%colors.length],p.x+side*(p.w-.13),p.top*.35,p.z+p.d)
   chip.scale.set(.36,p.top*.36,.28);chip.rotation.y=i
  }
  for(let k=0;k<3;k++){
   cylinder(group,k===1?0xf5db9a:0xd7bc8c,p.x+k*.59-.59,p.top+.012,p.z-.17*k,.12,.12,.025,10)
  }
 }
 for(const [i,[x,z,r]] of boulders.entries()){
  const base=mesh(group,stone,colors[i%colors.length],x,r*.38,z)
  base.scale.set(r,r*.86,r*.93);base.rotation.y=i*.63
  const moss=mesh(group,stone,i%2?0x90a56b:0xa8b780,x,r*.99,z-.11)
  moss.scale.set(r*.66,r*.15,r*.6);moss.rotation.y=i*.63
 }
}
function bridgeDeck(group:T.Group,bridge:Bridge){
 const path=new T.Group();path.position.set(bridge.x,0,bridge.z)
 path.rotation.y=bridge.yaw;group.add(path)
 const count=27
 for(let i=0;i<count;i++){
  const z=(i+.5)*bridge.length/count-bridge.length/2
  box(path,i%3?0xba8d61:0xc99d6e,0,.036,z,bridge.width,.1,bridge.length/count-.04)
 }
 for(const x of [-2.25,2.25]){
  box(path,0x7d6650,x,.92,0,.13,.13,19.7)
  for(let z=-9;z<=9;z+=3)box(path,0xa57957,x,.49,z,.19,.99,.19)
 }
}

function campGround(group:T.Group){
 for(const [x,z,color] of tents){
  const canvas=new T.Shape()
  canvas.moveTo(-2.35,0);canvas.lineTo(0,2.75);canvas.lineTo(2.35,0);canvas.closePath()
  mesh(group,new T.ExtrudeGeometry(canvas,{depth:3.6,bevelEnabled:false}),color,x,0,z-1.8)
  const flap=mesh(group,new T.ShapeGeometry(canvas),0x634b44,x,.03,z+1.81)
  flap.scale.set(.45,.57,1);flap.castShadow=false
  box(group,0xc0a487,x,.04,z+2.36,2.75,.08,1.06)
  for(const side of [-1,1])box(group,0x765748,x+side*2.34,.12,z, .12,.24,3.8)
 }
 const x=-104,z=-28
 cylinder(group,0xaa8064,x,.023,z,3.4,3.4,.045,28).castShadow=false
 for(let i=0;i<9;i++){
  const a=i*Math.PI*2/9
  oval(group,0xa49789,x+Math.cos(a)*1.03,.19,z+Math.sin(a)*1.03,.31,.21,.29)
 }
 for(const side of [-1,1])box(group,0x855f4c,x+side*.18,.11,z,.32,.22,1.35).rotation.y=side*.58
 for(let i=0;i<3;i++){
  const a=i*Math.PI*2/3,seat=new T.Group();seat.position.set(x+Math.cos(a)*2.6,0,z+Math.sin(a)*2.6)
  seat.rotation.y=-a+Math.PI/2;group.add(seat)
  box(seat,0xa97d57,0,.39,0,1.48,.22,.46)
  for(const side of [-1,1])box(seat,0x7d5c49,side*.5,.17,0,.22,.33,.39)
 }
}

export class Landscape {
 private time=0
 private readonly rotor=new T.Group()
 private readonly windStreaks:T.Mesh[]=[]
 private readonly ember:T.Mesh
 private readonly currents:{mesh:T.Mesh;offset:number}[]=[]
 private readonly pads:{disc:T.Mesh;rims:T.Mesh[];radius:number;pressedAt:number}[]=[]
 private readonly gates:T.Group[]=[]
 private readonly glow:T.Mesh[]=[]
 constructor(staticParts:T.Group,private scene:T.Scene,trees:number[][]) {
  for(const [i,region] of terrainRegions.entries()){
   stain(staticParts,region,new T.Color(region.color).getHex(),-.011+i*.0004,i)
   const nest={...region,r:region.r*.82}
   const light=new T.Color(region.color).lerp(new T.Color(0xefdbb5),.17)
   stain(staticParts,nest,light.getHex(),-.008+i*.00035,i+.7)
  }
  for(const [i,route] of roads.entries()){
   ribbon(staticParts,{...route,color:'#b99c76'},.002+i*.0003,.24)
   ribbon(staticParts,route,.008+i*.0003)
  }
  ribbon(staticParts,{...river,color:'#aba77c'},.018,.83)
  ribbon(staticParts,river,.025)
  ribbon(staticParts,{...river,width:river.width*.52,color:'#8ac9c4'},.027)
  for(const bridge of bridges)bridgeDeck(staticParts,bridge)
  for(const [i,patch] of mudPatches.entries()){
   stain(staticParts,patch,i%2?0xb49a70:0xa99264,.047+i*.001,i)
   for(let j=0;j<11;j++){
    const a=j*2.399,r=patch.r*.76*(j%9)/9
    const x=patch.x+Math.cos(a)*r,z=patch.z+Math.sin(a)*r
    oval(staticParts,0x887851,x,.056,z,.68,.024,.36).rotation.y=j*.38
    if(j%3===0)for(let k=0;k<3;k++)cylinder(staticParts,0x968d58,x+k*.08,.36,z,.025,.034,.73+(.1*k),5)
   }
  }
  campGround(staticParts)
  const {x,z}=windmill
  this.ember=oval(this.scene,0xffbf73,-104,.38,-28,.24,.55,.24);this.ember.castShadow=false
  cylinder(staticParts,0xdcc69d,x,2.32,z,.92,windmill.r,4.64,12)
  cylinder(staticParts,0x9b665b,x,5.31,z,0,1.14,1.35,12)
  this.rotor.position.set(x,4.08,z+1.04);this.scene.add(this.rotor)
  oval(this.rotor,0xa67960,0,0,0,.22,.22,.18)
  for(let i=0;i<4;i++){
   const blade=new T.Group();blade.rotation.z=i*Math.PI/2;this.rotor.add(blade)
   box(blade,0x9e795c,0,1.42,0,.13,2.74,.13)
   box(blade,0xf1dbad,.25,1.8,0,.53,1.52,.08)
  }
  for(let i=0;i<15;i++){
   const streak=oval(this.scene,0xe0e7d2,0,0,0,.54,.019,.08)
   streak.rotation.y=-Math.atan2(windField.dz,windField.dx);streak.castShadow=false
   this.windStreaks.push(streak)
  }
  skyBuildings(staticParts)
  stoneSteps(staticParts)
  for(const [i,[x,z]] of trees.entries()){
   if(inCircle(x,z,orchard)){
    for(let j=0;j<5;j++){
     const a=j*2.31+i
     oval(staticParts,j%3===0?0xe99668:0xe1b567,x+Math.cos(a)*.89,2.24+(j%3)*.28,z+Math.sin(a)*.83,.16,.16,.16)
    }
   }else if(inCircle(x,z,forest)&&i%4===0){
    for(let j=0;j<3;j++){
     const a=j*2.09,x1=x+Math.cos(a)*1.18,z1=z+Math.sin(a)*1.25,h=.18+.05*j
     cylinder(staticParts,0xe9d4af,x1,h/2,z1,.06,.07,h,8)
     oval(staticParts,j%2?0xc97262:0xe3b873,x1,h,z1,.17,h*.42,.17)
    }
   }
  }
  this.createGimmicks(staticParts)
  for(let i=0;i<54;i++){
   const index=(i*11)%river.points.length,[x,z]=river.points[index]
   if(onBridge(x,z))continue
   const spark=oval(scene,i%3?0xacddd4:0xd2e9d8,x,.034,z,.43,.004,1.1)
   spark.castShadow=false
   this.currents.push({mesh:spark,offset:i*13.7})
  }
  // Silhouettes beyond the playable fence. No solid geometry intrudes into routes.
  for(let i=0;i<20;i++){
   const a=i*2.399,distance=halfSize+8+(i%3)*6
   const x=Math.cos(a)*distance,z=Math.sin(a)*distance
   if(Math.max(Math.abs(x),Math.abs(z))<halfSize-7)continue
   const hill=mesh(staticParts,stone,i%2?0x92aa79:0x829c74,x,1,z)
   hill.scale.set(7+i%5,6+i%8,7+i%5);hill.castShadow=false
  }
 }
 private createGimmicks(group:T.Group){
  for(const pad of bouncePads){
   cylinder(group,0xe5a192,pad.x,.095,pad.z,pad.r+.48,pad.r+.57,.19,48)
   const disc=cylinder(this.scene,0xbd6365,pad.x,.211,pad.z,pad.r,pad.r,.05,48)
   disc.castShadow=false
   const rims=[.38,.65,.87].map(factor=>{
    const r=pad.r*factor
    const band=mesh(this.scene,new T.RingGeometry(r-.07,r+.07,48),0xffdbb4,pad.x,.24,pad.z)
    band.rotation.x=-Math.PI/2;band.castShadow=false
    return band
   })
   this.pads.push({disc,rims,radius:pad.r,pressedAt:-Infinity})
   for(let i=0;i<14;i++){
    const a=i*Math.PI/7
    oval(group,i%2?0xefb991:0xf6d1a3,pad.x+Math.cos(a)*(pad.r+.27),.25,pad.z+Math.sin(a)*(pad.r+.27),.22,.15,.22)
   }
  }
  for(const p of springs){
   cylinder(group,0xa8c7a0,p.x,.095,p.z,p.r+.31,p.r+.58,.2,32)
   const glow=cylinder(this.scene,0x7dcab5,p.x,.198,p.z,p.r,p.r,.03,40)
   glow.castShadow=false;this.glow.push(glow)
   for(let i=0;i<9;i++){
    const a=i*2.4
    oval(group,0xbce1d0,p.x+Math.cos(a)*(p.r-.19),.28,p.z+Math.sin(a)*(p.r-.19),.26,.23,.24)
   }
   for(const a of [-1,1])box(group,0xf3f4cc,p.x,.225,p.z,a===1?1.6:.44,.027,a===1?.44:1.6).castShadow=false
  }
  for(const p of boostPads){
   cylinder(group,0xc9aa67,p.x,.059,p.z,p.r+.24,p.r+.24,.12,32)
   cylinder(group,0xf0d083,p.x,.132,p.z,p.r,p.r,.044,32)
   for(const z of [-1.2,0,1.2])for(const side of [-1,1])
    box(group,0xfff0b3,p.x+side*.37,.166,p.z+z,.25,.037,1.15).rotation.y=side*.68
  }
  for(const [i,p] of warps.entries()){
   cylinder(group,0x8c79a9,p.x,.145,p.z,2.15,2.3,.29,24)
   cylinder(group,i<2?0xccabdb:0x96c5bd,p.x,.296,p.z,1.89,1.89,.038,24)
   for(const x of [-1.48,1.48]){
    cylinder(group,0xb5a8c2,p.x+x,1.05,p.z,.19,.21,1.64,8)
    oval(group,0xe6d4f3,p.x+x,1.94,p.z,.29,.28,.28)
   }
   const gate=new T.Group();gate.position.set(p.x,.402,p.z);this.scene.add(gate);this.gates.push(gate)
   for(let k=0;k<5;k++){
    const a=k*Math.PI*2/5
    const star=mesh(gate,stone,i<2?0xf4e4fd:0xe4ffe6,Math.cos(a)*1.34,.28,Math.sin(a)*1.34)
    star.scale.set(.11,.22,.11);star.castShadow=false
   }
  }
 }
 bounceAt(x:number,z:number){
  for(const pad of this.pads){
   if(Math.hypot(x-pad.disc.position.x,z-pad.disc.position.z)<pad.radius)pad.pressedAt=this.time
  }
 }
 update(dt:number,x:number,z:number){
  this.time+=dt
  this.rotor.rotation.z-=dt*.87
  this.ember.scale.y=.83+Math.sin(this.time*11)*.17
  for(const [i,streak] of this.windStreaks.entries()){
   streak.visible=Math.hypot(x-windField.x,z-windField.z)<30
   if(!streak.visible)continue
   const t=(this.time*.24+i*.217)%1
   streak.position.set(windField.x+(t-.5)*12,.48+(i%4)*.37+Math.sin(t*Math.PI)*.8,windField.z+Math.sin(i*2.4)*4+(t-.5)*3.7)
   streak.scale.x=.55+.45*Math.sin(t*Math.PI)
  }
  for(const [i,current] of this.currents.entries()){
   const index=(Math.floor(current.offset+this.time*6)+i)%river.points.length
   const [px,pz]=river.points[index],a=river.points[(index+1)%river.points.length]
   current.mesh.visible=Math.hypot(x-px,z-pz)<27&&!onBridge(px,pz)
   if(!current.mesh.visible)continue
   current.mesh.position.x=px+Math.sin(i*4.7+this.time)*3.65
   current.mesh.position.z=pz+Math.cos(i*3.4)*2.4
   current.mesh.rotation.y=Math.atan2(a[0]-px,a[1]-pz)
  }
  for(const [i,pad] of this.pads.entries()){
   const beat=Math.sin(this.time*4+i)
   const recoil=.09*Math.exp(-10*(this.time-pad.pressedAt))
   pad.disc.position.y=.213+beat*.022-recoil
   pad.rims.forEach((ring,j)=>{
    ring.position.y=.257+Math.sin(this.time*4-j*.68+i)*.018-recoil
    ring.scale.setScalar(1+recoil*(j+1)*.14)
   })
  }
  for(const [i,glow] of this.glow.entries())glow.position.y=.21+Math.sin(this.time*2+i)*.014
  for(const [i,gate] of this.gates.entries()){
   gate.rotation.y+=dt*(i%2?-.65:.65);gate.position.y=.53+Math.sin(this.time*2.1+i)*.13
  }
 }
}
