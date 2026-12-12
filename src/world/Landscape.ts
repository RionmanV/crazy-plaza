import {gameThresholds} from './RoadPorts'
import {compareSurfaces,inRoadDash,joinsRoad,offsetEdge,roadNormals,roadSurfaces} from './RoadSurfaces'
import * as T from 'three'
import {riverLevel} from '../../server/shared/world.mjs'
import {riverFlow} from '../../server/shared/terrain.mjs'
import {box,oval,cylinder,mesh,surface} from '../core/shapes'
import {waterwayOutlines} from './Waterways'
import {parkDeckOutline} from './WaterPark'
import {waterpark} from '../../server/shared/waterpark.mjs'
import {estates,mansionGroundHole} from '../../server/shared/mansion.mjs'
import {halfSize,roads,river,bridges,boulders,bouncePads,bouncePadTop,springs,mudPatches,terrainRegions,forest,camp,tents,windmill,windField,inCircle,onBridge,type Bridge,type Circle,type Ribbon} from '../../server/shared/terrain.mjs'

const stone = new T.IcosahedronGeometry(1,0)
// Hot spring water: a disc, deep teal in the middle fading to pale turquoise at the stones.
const springSurface = new T.CircleGeometry(1,40).rotateX(-Math.PI/2)
const steamTexture=(()=>{
 const canvas=document.createElement('canvas');canvas.width=canvas.height=64
 const ctx=canvas.getContext('2d')!,fade=ctx.createRadialGradient(32,32,2,32,32,32)
 fade.addColorStop(0,'rgba(247,250,248,.92)')
 fade.addColorStop(.5,'rgba(247,250,248,.34)')
 fade.addColorStop(1,'rgba(247,250,248,0)')
 ctx.fillStyle=fade;ctx.fillRect(0,0,64,64)
 const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace
 return texture
})()
const springWater = (()=>{
 const c=document.createElement('canvas');c.width=c.height=128
 const g=c.getContext('2d')!,r=g.createRadialGradient(64,64,4,64,64,64)
 r.addColorStop(0,'#1f7f86');r.addColorStop(.55,'#3fa8a3');r.addColorStop(.85,'#7fd3c4');r.addColorStop(1,'#bfeee0')
 g.fillStyle=r;g.fillRect(0,0,128,128)
 // A few warm shimmer rings.
 g.strokeStyle='rgba(255,246,214,.35)';g.lineWidth=2
 for(const rad of [22,38,50]){g.beginPath();g.arc(64,64,rad,0,Math.PI*2);g.stroke()}
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
 return new T.MeshStandardMaterial({map,roughness:.18,metalness:.05,emissive:0x2a6f66,emissiveIntensity:.35,transparent:true,opacity:.92})
})()
const colors = [0x9fafa4,0xa3aa8b,0xa2b1b7,0xb3a48d]
export const trailColors = {mud:'#7b694a'}

// A strip along a route. `kind` paints it with a texture whose uv runs in world units
// (across the strip, and along it by distance); otherwise it is a plain colour.
function ribbon(parent:T.Object3D,route:Ribbon,height:number,extraWidth=0,kind?:'pavers'|'dirt'|'asphalt',from=-1,to=1,skip?:(i:number)=>boolean,rounded=[false,false],widths?:number[]){
 const positions:number[]=[],indices:number[]=[],uvs:number[]=[]
 const [su,sv]=kind==='dirt'?[6,6]:kind==='asphalt'?[8,8]:[2.4,2.4]
 const radiusAt=(i:number)=>(widths?.[i]??route.width)/2+extraWidth
 const normals=roadNormals(route.points)
 // All asphalt patches sample the same texture at a world position, including where two strips overlap.
 const uv=(x:number,z:number,side:number,distance:number)=>{
  if(kind==='asphalt')uvs.push(x/su,z/sv)
  else uvs.push(side/su,distance/sv)
 }
 let travelled=0
 for(const [i,[x,z]] of route.points.entries()){
  if(i)travelled+=Math.hypot(x-route.points[i-1][0],z-route.points[i-1][1])
  const [nx,nz]=normals[i],radius=radiusAt(i)
  for(const offset of [to,from]){
   const edgeX=x+nx*radius*offset,edgeZ=z+nz*radius*offset
   positions.push(edgeX,height,edgeZ);uv(edgeX,edgeZ,radius*offset,travelled)
  }
  if(i&&!skip?.(i)){const j=i*2;indices.push(j-2,j-1,j,j-1,j+1,j)}
 }
 for(const [end,cap] of rounded.entries()){
  if(!cap)continue
  const i=end?route.points.length-1:0,[x,z]=route.points[i],b=route.points[i+(end?-1:1)],radius=radiusAt(i)
  const span=Math.hypot(x-b[0],z-b[1])||1,dx=(x-b[0])/span,dz=(z-b[1])/span,sign=end?1:-1
  const distance=end?travelled:0,base=positions.length/3
  positions.push(x,height,z);uv(x,z,0,distance)
  for(let n=0;n<=12;n++){
   const angle=(n/12-.5)*Math.PI,forward=radius*Math.cos(angle),side=radius*Math.sin(angle)
   const edgeX=x+dx*forward+dz*side,edgeZ=z+dz*forward-dx*side
   positions.push(edgeX,height,edgeZ);uv(edgeX,edgeZ,sign*side,distance+sign*forward)
   if(n)indices.push(base,base+n,base+n+1)
  }
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setIndex(indices)
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2))
 geometry.computeVertexNormals()
 const tint=new T.Color(route.color).lerp(new T.Color(0xffffff),.35).getHex()
 const surfaceMesh=mesh(parent,geometry,kind?surface(kind,kind==='pavers'?tint:0xffffff):new T.Color(route.color).getHex(),0,0,0)
 surfaceMesh.castShadow=false
 return surfaceMesh
}
export function terrainGround(parent:T.Group){
 const h=halfSize,ground=new T.Shape([new T.Vector2(-h,-h),new T.Vector2(h,-h),new T.Vector2(h,h),new T.Vector2(-h,h)])
 // The river, the lakes and their banks are sunk below the grass (see Waterways).
 for(const loop of waterwayOutlines())ground.holes.push(new T.Path(loop))
 ground.holes.push(new T.Path(parkDeckOutline().getPoints()))
 for(const e of estates)ground.holes.push(new T.Path(mansionGroundHole.map(([x,z])=>new T.Vector2(x+e.dx,z-e.dz))))
 mesh(parent,new T.ShapeGeometry(ground).rotateX(-Math.PI/2),0xb4cb82,0,-.015,0).castShadow=false
}
// Roads that cross or join get their own height layer, with harder surfacing on top, with
// clear gaps between layers so they never flicker against each other. Each road's stone edging is
// left out wherever it would lie on another road's surface, so joins meet cleanly instead of
// edging lines running across the other road.
type Laid={route:Ribbon;layer:number}
function layRoads():Laid[]{
 const list=roads.filter(r=>r.points.length>1)
 const near=(a:Ribbon,b:Ribbon)=>a.points.some(([x,z])=>b.points.some(([u,v])=>Math.abs(x-u)+Math.abs(z-v)<(a.width+b.width)/2+.5))
 const order=list.map((_,i)=>i).sort((a,b)=>compareSurfaces(list[a],list[b])||b-a)
 const layer:number[]=[]
 for(const i of order){
  let top=-1
  for(const j of order){if(j===i)break;if(near(list[i],list[j]))top=Math.max(top,layer[j])}
  layer[i]=top+1
 }
 return list.map((route,i)=>({route,layer:layer[i]}))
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
function rocks(group:T.Group){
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
  const rail=bridge.length-.55,span=bridge.length/2-1.125,posts=Math.ceil(span*2/3)
  box(path,0x7d6650,x,.92,0,.13,.13,rail)
  for(let i=0;i<=posts;i++)box(path,0xa57957,x,.49,-span+i*span*2/posts,.19,.99,.19)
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
 const {x,z}=camp
 cylinder(group,0xaa8064,x,.023,z,4.9,4.9,.045,32).castShadow=false
}

export class Landscape {
 private time=0
 private readonly rotor=new T.Group()
 private readonly windStreaks:T.Mesh[]=[]
 private readonly currents:{mesh:T.Mesh;offset:number}[]=[]
 private readonly pads:{disc:T.Mesh;rims:T.Mesh[];radius:number;pressedAt:number}[]=[]
 private readonly glow:T.Mesh[]=[]
 private readonly steam:{x:number;z:number;r:number;puffs:T.Sprite[]}[]=[]
 constructor(staticParts:T.Group,private scene:T.Scene,trees:number[][],omitRoads=false) {
  for(const [i,region] of terrainRegions.entries()){
   // The water park has its own deck and see-through water; a ground stain would show under the water.
   if(region.label===waterpark.label)continue
   stain(staticParts,region,new T.Color(region.color).getHex(),-.011+i*.0004,i)
   const nest={...region,r:region.r*.82}
   const light=new T.Color(region.color).lerp(new T.Color(0xefdbb5),.17)
   stain(staticParts,nest,light.getHex(),-.008+i*.00035,i+.7)
  }
  // Paved roads: brick paving with a stone edging on both sides. Trails: packed dirt.
  const laid=omitRoads?[]:layRoads(),{surfaces,covers:onOther}=roadSurfaces(laid.map(({route})=>route))
  const threshold=gameThresholds()
  for(const [i,{route,layer}] of laid.entries()){
   const y=.006+layer*.0035,surface=surfaces[i],widths=surface.widths
   const last=route.points.length-1,flush=[0,last].map(k=>threshold(route.points[k][0],route.points[k][1]))
   const trim=(k:number)=>flush[0]&&k<=2||flush[1]&&k>=last-1
   const cut=(k:number)=>{const a=route.points[k-1],b=route.points[k];return !!riverFlow((a[0]+b[0])/2,(a[1]+b[1])/2,true)}
   if(route.kind==='trail'){
    const outer=offsetEdge(surface,1,.38),inner=offsetEdge(surface,-1,.38)
    const hide=outer.map(([x,z],k)=>onOther(x,z,i)||onOther(inner[k][0],inner[k][1],i))
    ribbon(staticParts,{...route,color:'#8f7a55'},y-.002,.5,undefined,-1,1,k=>cut(k)||hide[k]&&hide[k-1],[false,false],widths)
    ribbon(staticParts,route,y,0,'dirt',-1,1,cut,[false,false],widths)
    continue
   }
   // City roads (the ring round the plazas and every road outside it): asphalt with white edge
   // lines and a dashed yellow centre line, left out where another road crosses.
   if(route.kind==='asphalt'){
    const ends=[route.points[0],route.points[route.points.length-1]].map(([x,z],end)=>!flush[end]&&!onOther(x,z,i)&&!cut(end?route.points.length-1:1))
    ribbon(staticParts,route,y,0,'asphalt',-1,1,cut,route.ring?[false,false]:ends,widths)
    // Only the marking touched by the branch is removed. The other side of a T-junction keeps its line.
    for(const side of [-1,1]){
     const edge=offsetEdge(surface,.905*side)
     ribbon(staticParts,{...route,color:'#ece8dc'},y+.0013,0,undefined,side>0?.88:-.93,side>0?.93:-.88,k=>cut(k)||trim(k)||joinsRoad(edge,k,i,onOther),[false,false],widths)
    }
    ribbon(staticParts,{...route,color:'#e5bd45'},y+.0016,0,undefined,-.022,.022,k=>cut(k)||trim(k)||!inRoadDash(surface,k)||joinsRoad(route.points,k,i,onOther),[false,false],widths)
    continue
   }
   const roundEnds=[route.points[0],route.points[route.points.length-1]].map(([x,z],end)=>
    !flush[end]&&!onOther(x,z,i)&&!cut(end?route.points.length-1:1))
   ribbon(staticParts,route,y,0,'pavers',-1,1,cut,roundEnds,widths)
   for(const side of [-1,1]){
    const edges=offsetEdge(surface,.93*side,.12)
    ribbon(staticParts,{...route,color:'#cdb995'},y+.0013,.12,undefined,side>0?.86:-1,side>0?1:-.86,k=>cut(k)||trim(k)||joinsRoad(edges,k,i,onOther),[false,false],widths)
   }
  }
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
  rocks(staticParts)
  for(const [i,[x,z]] of trees.entries()){
   if(inCircle(x,z,forest)&&i%4===0){
    for(let j=0;j<3;j++){
     const a=j*2.09,x1=x+Math.cos(a)*1.18,z1=z+Math.sin(a)*1.25,h=.18+.05*j
     cylinder(staticParts,0xe9d4af,x1,h/2,z1,.06,.07,h,8)
     oval(staticParts,j%2?0xc97262:0xe3b873,x1,h,z1,.17,h*.42,.17)
    }
   }
  }
  this.createGimmicks(staticParts)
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
   const disc=cylinder(this.scene,0xbd6365,pad.x,bouncePadTop-.025,pad.z,pad.r,pad.r,.05,48)
   disc.castShadow=false
   const rims=[.38,.65,.87].map(factor=>{
    const r=pad.r*factor
    const band=mesh(this.scene,new T.RingGeometry(r-.07,r+.07,48),0xffdbb4,pad.x,bouncePadTop+.006,pad.z)
    band.rotation.x=-Math.PI/2;band.castShadow=false
    return band
   })
   this.pads.push({disc,rims,radius:pad.r,pressedAt:-Infinity})
   for(let i=0;i<14;i++){
    const a=i*Math.PI/7
    oval(group,i%2?0xefb991:0xf6d1a3,pad.x+Math.cos(a)*(pad.r+.27),.25,pad.z+Math.sin(a)*(pad.r+.27),.22,.15,.22)
   }
  }
  // Hot springs: a warm pool sunk into the ground (ducks wade in up to the waist, see
  // world.waterDepth), ringed with round stones, darker where it is deep, and steaming.
  for(const [n,p] of springs.entries()){
   // A ring of stones round the rim (more of them round a bigger pool).
   const stones=Math.max(22,Math.round(p.r*Math.PI*2/1.05))
   for(let i=0;i<stones;i++){
    const a=i/stones*Math.PI*2+n,big=i%3===0
    const s=oval(group,i%2?0xb8b2a4:0xa39d90,p.x+Math.cos(a)*(p.r+.22),.1,p.z+Math.sin(a)*(p.r+.22),big?.52:.42,big?.3:.24,big?.44:.36)
    s.rotation.y=a
   }
   const water=mesh(this.scene,springSurface,springWater,p.x,.07,p.z);water.scale.setScalar(p.r+.08);water.castShadow=false
   this.glow.push(water)
   const puffs:T.Sprite[]=[]
   for(let k=0;k<14;k++){
    const puff=new T.Sprite(new T.SpriteMaterial({map:steamTexture,transparent:true,opacity:0,depthWrite:false}))
    puff.userData.seed=k;this.scene.add(puff);puffs.push(puff)
   }
   this.steam.push({x:p.x,z:p.z,r:p.r,puffs})
  }
 }
 bounceAt(x:number,z:number){
  for(const pad of this.pads){
   if(Math.hypot(x-pad.disc.position.x,z-pad.disc.position.z)<pad.radius)pad.pressedAt=this.time
  }
 }
 update(dt:number,x:number,z:number,sees:(x:number,z:number,r:number)=>boolean=(px,pz,r)=>Math.hypot(x-px,z-pz)<r){
  this.time+=dt
  this.rotor.rotation.z-=dt*.87
  for(const [i,streak] of this.windStreaks.entries()){
   streak.visible=sees(windField.x,windField.z,30)
   if(!streak.visible)continue
   const t=(this.time*.24+i*.217)%1
   streak.position.set(windField.x+(t-.5)*12,.48+(i%4)*.37+Math.sin(t*Math.PI)*.8,windField.z+Math.sin(i*2.4)*4+(t-.5)*3.7)
   streak.scale.x=.55+.45*Math.sin(t*Math.PI)
  }
  for(const [i,current] of this.currents.entries()){
   const index=(Math.floor(current.offset+this.time*6)+i)%river.points.length
   const [px,pz]=river.points[index],a=river.points[(index+1)%river.points.length]
   current.mesh.visible=sees(px,pz,27)&&!onBridge(px,pz)
   if(!current.mesh.visible)continue
   current.mesh.position.x=px+Math.sin(i*4.7+this.time)*3.65
   current.mesh.position.z=pz+Math.cos(i*3.4)*2.4
   current.mesh.rotation.y=Math.atan2(a[0]-px,a[1]-pz)
  }
  for(const pad of this.pads){
   const recoil=.09*Math.exp(-10*(this.time-pad.pressedAt))
   pad.disc.position.y=bouncePadTop-.025-recoil*.2
   pad.rims.forEach((ring,j)=>{
    ring.position.y=pad.disc.position.y+.031
    ring.scale.setScalar(1+recoil*(j+1)*.14)
   })
  }
  for(const [i,glow] of this.glow.entries()){glow.position.y=.07+Math.sin(this.time*2+i)*.012;glow.rotation.y+=dt*.05}
  // Warm steam: puffs rise from the water, swell and fade, drifting a little with the breeze.
  for(const spring of this.steam){
   const near=sees(spring.x,spring.z,45)
   for(const puff of spring.puffs){
    puff.visible=near
    if(!near)continue
    const k=puff.userData.seed as number,t=(this.time*.18+k/spring.puffs.length)%1,a=k*2.39996,spot=spring.r*(.25+.6*((k*.618)%1))
    puff.position.set(spring.x+Math.cos(a)*spot+t*.9,.25+t*2.8,spring.z+Math.sin(a)*spot-t*.4)
    const size=.65+t*2.0
    puff.scale.set(size,size*1.24,1)
    puff.material.opacity=Math.sin(t*Math.PI)**1.5*.53
   }
  }
 }
}
