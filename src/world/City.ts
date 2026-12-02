import * as T from 'three'
import {box,cylinder,blob,textured,flat,rect,circle,material,mesh} from '../core/shapes'
import {sign,type Surface} from '../core/textures'
import {bench,lamp,streetTree} from './Furniture'
import {avenues,streets,roadHalf,walkEdge,kerb,blocks,park,cityHall,cityHallBlock,buildings,streetLamps,streetTrees,cityBenches,hydrants,
 trafficLights,busStops,bins,parkFountain,parkTrees,parkBenches,parkLamps,cityEdge} from '../../server/shared/city.mjs'
import {halfSize} from '../../server/shared/world.mjs'
import {cityGate} from '../../server/shared/world.mjs'
import {random} from '../../server/shared/random.mjs'

const H=halfSize
const facades:Surface[]=['glass','office','brickFacade','whiteFins','tealGlass','sandstone']
const awnings=[0xc8553d,0x2f7d6d,0xe0a34e,0x4a6fa5,0x8f4d77,0x3f7f4f]
const white=0xf1efe6,yellow=0xe7c04a
// Thin painted marks on the asphalt.
const paint=(p:T.Object3D,color:number,x:number,z:number,w:number,d:number)=>{const m=box(p,color,x,.016,z,w,.012,d);m.castShadow=false;return m}

export class City{
 private readonly water:T.Mesh
 private time=0
 constructor(s:T.Group,scene:T.Scene){
  this.roads(s)
  this.markings(s)
  this.sidewalks(s)
  for(const b of buildings)this.building(s,b)
  this.streetFurniture(s)
  this.water=this.park(s,scene)
  this.hall(s)
  this.gate(s)
  this.edge(s)
 }
 // Asphalt: whole avenues, and street pieces between them (no overlaps, so no flicker).
 private roads(s:T.Group){
  for(const a of avenues)flat(s,'asphalt',rect(a,0,roadHalf,H),.006)
  const xs=[cityEdge,...avenues,H]
  for(const z of streets)for(let i=0;i<xs.length-1;i++){
   const x0=i?xs[i]+roadHalf:xs[i],x1=i+1<xs.length-1?xs[i+1]-roadHalf:xs[i+1]
   flat(s,'asphalt',rect((x0+x1)/2,z,(x1-x0)/2,roadHalf),.006)
  }
 }
 // Centre lines, lane dashes, crosswalks and stop lines.
 private markings(s:T.Group){
  const lanes=(along:'x'|'z',line:number,from:number,to:number)=>{
   const len=to-from,mid=(from+to)/2
   if(len<=1)return
   const at=(o:number,t:number,w:number,l:number)=>along==='z'?paint(s,yellow,line+o,t,w,l):paint(s,yellow,t,line+o,l,w)
   for(const o of [-.14,.14])at(o,mid,.12,len)
   for(let t=from+1.5;t<to-3;t+=7)for(const o of [-3.25,3.25]){
    if(along==='z')paint(s,white,line+o,t+1.5,.14,3);else paint(s,white,t+1.5,line+o,3,.14)
   }
  }
  const gap=roadHalf+5.2
  for(const a of avenues){
   const stops=[-H,...streets,H]
   for(let i=0;i<stops.length-1;i++)lanes('z',a,stops[i]+(i?gap:0),stops[i+1]-(i+1<stops.length-1?gap:0))
  }
  const xs=[cityEdge,...avenues,H]
  for(const z of streets)for(let i=0;i<xs.length-1;i++)lanes('x',z,xs[i]+(i?gap:2),xs[i+1]-(i+1<xs.length-1?gap:0))
  // Zebra crossings on every arm of every crossing, and a stop line before each.
  for(const a of avenues)for(const z of streets)for(const side of [-1,1]){
   // Across the avenue, north and south of the street.
   const cz=z+side*(roadHalf+2.3)
   for(let x=a-roadHalf+.7;x<a+roadHalf-.4;x+=1.1)paint(s,white,x,cz,.55,3.2)
   paint(s,white,a-side*roadHalf/2,z+side*(roadHalf+4.4),roadHalf-.3,.35)
   // Across the street, east and west of the avenue.
   const cx=a+side*(roadHalf+2.3)
   for(let t=z-roadHalf+.7;t<z+roadHalf-.4;t+=1.1)paint(s,white,cx,t,3.2,.55)
   paint(s,white,a+side*(roadHalf+4.4),z+side*roadHalf/2,.35,roadHalf-.3)
  }
 }
 // Raised sidewalks with kerb stones, and a lawn inside the park.
 private sidewalks(s:T.Group){
  for(const b of blocks){
   const w=b.x1-b.x0,d=b.z1-b.z0
   textured(s,'sidewalk',b.x,kerb/2,b.z,w,kerb,d,{shadow:false})
   const k=0xbab6ad
   if(b.roads.west)box(s,k,b.x0+.15,kerb/2+.005,b.z,.3,kerb+.01,d).castShadow=false
   if(b.roads.east)box(s,k,b.x1-.15,kerb/2+.005,b.z,.3,kerb+.01,d).castShadow=false
   if(b.roads.north)box(s,k,b.x,kerb/2+.005,b.z0+.15,w,kerb+.01,.3).castShadow=false
   if(b.roads.south)box(s,k,b.x,kerb/2+.005,b.z1-.15,w,kerb+.01,.3).castShadow=false
  }
 }
 private building(s:T.Group,b:typeof buildings[number]){
  const rand=random(b.seed),kind=facades[b.style],y0=kerb
  const [fx,fz]=b.face
  // The body, with its windows; a darker band hides the slab edge at the top.
  textured(s,kind,b.x,y0+b.h/2,b.z,b.w*2,b.h,b.d*2,{see:true})
  const trim=[0xd9d4c8,0xc9c0ad,0xe2dccf,0xf4f2ec,0xb9c4c6,0xead7b5][b.style]
  box(s,material(trim,true),b.x,y0+b.h+.2,b.z,b.w*2+.3,.4,b.d*2+.3)
  box(s,material(0x6d7378,true),b.x,y0+b.h+.42,b.z,b.w*2-.5,.08,b.d*2-.5)
  // Shopfronts along the front at street level, with an awning and a sign band.
  const across=fx!==0?b.d*2:b.w*2,ox=b.x+fx*(b.w+.16),oz=b.z+fz*(b.d+.16),yaw=fx>0?Math.PI/2:fx<0?-Math.PI/2:fz<0?Math.PI:0
  textured(s,'shopfront',ox,y0+2,oz,across-1,4,.3,{yaw,see:true})
  const color=awnings[Math.floor(rand()*awnings.length)]
  const awning=box(s,material(color,true),b.x+fx*(b.w+.9),y0+4.05,b.z+fz*(b.d+.9),fx?1.5:across-1.4,.14,fz?1.5:across-1.4)
  awning.rotation[fx?'z':'x']=(fx||fz)*-.18*(fx?-1:1)
  box(s,material(0x2b3033,true),b.x+fx*(b.w+.2),y0+4.55,b.z+fz*(b.d+.2),fx?.12:across-1,.5,fz?.12:across-1)
  // Rooftop: air-conditioning units, a water tank on some, an aerial on the tall ones.
  const top=y0+b.h+.46
  for(let i=0;i<1+Math.floor(rand()*3);i++)box(s,material(0x9aa0a3,true),b.x+(rand()-.5)*b.w,top+.45,b.z+(rand()-.5)*b.d,1.6,.9,1.1)
  if(rand()<.35){cylinder(s,material(0x8a6f58,true),b.x-b.w*.4,top+1.4,b.z+b.d*.3,1,1,1.8,10);for(const k of [-1,1])box(s,material(0x5b5f62,true),b.x-b.w*.4+k*.6,top+.25,b.z+b.d*.3,.12,.5,.12)}
  if(b.h>30)cylinder(s,material(0x7d8285,true),b.x+b.w*.5,top+2.5,b.z-b.d*.5,.05,.08,5,6)
 }
 private streetFurniture(s:T.Group){
  for(const [x,z,yaw] of streetLamps)lamp(s,x,kerb,z,yaw,'city')
  streetTrees.forEach(([x,z],i)=>streetTree(s,x,kerb,z,i))
  for(const [x,z,yaw] of cityBenches)bench(s,x,kerb,z,yaw,true)
  for(const [x,z] of hydrants){cylinder(s,0xc8423a,x,kerb+.35,z,.16,.2,.7,8);blob(s,0xd8554a,x,kerb+.74,z,.17,.12,.17);box(s,0xc8423a,x,kerb+.45,z,.5,.1,.1)}
  for(const [x,z] of bins){cylinder(s,0x3b5d4b,x,kerb+.45,z,.3,.27,.9,10);cylinder(s,0x2c4538,x,kerb+.93,z,.33,.33,.08,10)}
  for(const [x,z] of trafficLights){
   // The arm reaches over the avenue the light stands beside.
   const a=avenues.reduce((m,v)=>Math.abs(v-x)<Math.abs(m-x)?v:m),dir=Math.sign(a-x)
   cylinder(s,0x4a5054,x,kerb+2.2,z,.09,.12,4.4,8)
   box(s,0x4a5054,x+dir*1.6,kerb+4.3,z,3.2,.1,.1)
   const hx=x+dir*2.9
   box(s,0x2b2f31,hx,kerb+3.75,z,.36,1,.3)
   for(const [k,c] of [[0,0xe8463c],[1,0xe8b23c],[2,0x4cc26e]] as const)box(s,c,hx,kerb+4.08-k*.32,z+(z>0?-.16:.16),.2,.2,.04)
  }
  for(const {x,z,yaw} of busStops){
   const g=new T.Group();g.position.set(x,kerb,z);g.rotation.y=yaw;s.add(g)
   box(g,0x5f676c,0,2.55,-.2,4.6,.12,1.9)
   box(g,0xbcd6dd,0,1.3,-.92,4.2,2.2,.06)
   for(const k of [-1,1]){box(g,0x5f676c,k*2.2,1.3,-.2,.1,2.5,.1);box(g,0x5f676c,k*2.2,1.3,-.9,.1,2.5,.1);box(g,0xbcd6dd,k*2.2,1.4,-.55,.05,1.8,.6)}
   box(g,0x8d6a4f,0,.5,-.55,3,.1,.5)
   box(g,0x2f6f9a,1.6,2.1,-.86,1,.7,.04)
  }
 }
 // The park: lawn, paved paths and a round plaza with a fountain.
 private park(s:T.Group,scene:T.Scene){
  const inset=walkEdge-roadHalf,x0=park.x0+inset,x1=park.x1-inset,z0=park.z0+inset,z1=park.z1-inset,y=kerb+.004
  flat(s,'lawn',[[x0,z0],[x1,z0],[x1,z1],[x0,z1]],y)
  const px=park.x,pz=park.z
  flat(s,'pavers',circle(px,pz,13),y+.003)
  flat(s,'pavers',rect(px,pz,2.5,(z1-z0)/2),y+.002)
  flat(s,'pavers',rect(px,pz,(x1-x0)/2,2.5),y+.002)
  for(const [sx,sz] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
   const ex=sx>0?x1:x0,ez=sz>0?z1:z0,ux=ex-px,uz=ez-pz,l=Math.hypot(ux,uz),nx=-uz/l*2,nz=ux/l*2
   flat(s,'pavers',[[px+nx,pz+nz],[ex+nx,ez+nz],[ex-nx,ez-nz],[px-nx,pz-nz]],y+.001)
  }
  // Flower beds in the lawn corners between the paths.
  const beds=[0xf4979d,0xffd06e,0xdac0ea,0xf8e5b5]
  for(const [i,[sx,sz]] of [[-1,-1],[1,-1],[1,1],[-1,1]].entries())for(let k=0;k<14;k++){
   const a=k/14*Math.PI/2,r=15.5,x=px+sx*Math.cos(a)*r,z=pz+sz*Math.sin(a)*r
   if(Math.abs(Math.abs(x-px)-Math.abs(z-pz))<3)continue
   blob(s,0x6f9e58,x,y+.18,z,.4,.22,.4);blob(s,beds[(i+k)%4],x,y+.36,z,.24,.14,.24)
  }
  // The fountain: a wide stone basin, water, and three tiers.
  const {r}=parkFountain
  cylinder(s,0xd8d2c2,px,y+.35,pz,r,r+.1,.7,40)
  const water=cylinder(scene,0x79c4d0,px,y+.66,pz,r-.35,r-.35,.04,40) as T.Mesh;water.castShadow=false
  cylinder(s,0xcfc8b6,px,y+1.1,pz,.5,.7,1.6,16)
  cylinder(s,0xd8d2c2,px,y+1.95,pz,1.6,1.3,.3,24)
  cylinder(s,0xcfc8b6,px,y+2.6,pz,.3,.4,1.2,12)
  cylinder(s,0xd8d2c2,px,y+3.2,pz,.9,.7,.22,20)
  blob(s,0xbfe6ee,px,y+3.55,pz,.35,.5,.35)
  parkTrees.forEach(([x,z],i)=>streetTree(s,x,y,z,i+3,true))
  for(const [x,z,yaw] of parkBenches)bench(s,x,y,z,yaw)
  for(const [x,z] of parkLamps)lamp(s,x,y,z,0,'park')
  return water
 }
 // City hall: a sandstone hall with a columned portico, a pediment and a dome, flags on top.
 private hall(s:T.Group){
  const {x,z,w,d,h}=cityHall,y=kerb
  textured(s,'sandstone',x,y+h/2,z-1.2,w*2,h,d*2-2.4,{see:true})
  box(s,material(0xe9d6b2,true),x,y+.3,z+d-.6,w*2,.6,1.2)
  for(let i=0;i<8;i++)cylinder(s,material(0xf1e4c8,true),x-w+1.6+i*(w*2-3.2)/7,y+h/2,z+d-.6,.45,.5,h-1,12)
  box(s,material(0xe9d6b2,true),x,y+h+.35,z,w*2+.6,.7,d*2+.4)
  const pediment=new T.Shape([new T.Vector2(-w,0),new T.Vector2(w,0),new T.Vector2(0,3.4)])
  mesh(s,new T.ExtrudeGeometry(pediment,{depth:1.6,bevelEnabled:false}),material(0xf1e4c8,true),x,y+h+.7,z+d-1.6)
  cylinder(s,material(0xd9c6a2,true),x,y+h+1.6,z-2,4.2,4.6,2.2,24)
  mesh(s,new T.SphereGeometry(4,20,10,0,Math.PI*2,0,Math.PI/2),material(0x8fb0a6,true),x,y+h+2.7,z-2)
  cylinder(s,material(0x7d8285,true),x,y+h+7.4,z-2,.06,.08,1.6,6)
  // Plaza in front: paving, two flagpoles, planters.
  flat(s,'pavers',rect(x,(z+d+cityHallBlock.z1-(walkEdge-roadHalf))/2,cityHallBlock.x1-cityHallBlock.x0-9-2*(walkEdge-roadHalf)/2,(cityHallBlock.z1-(walkEdge-roadHalf)-z-d)/2),kerb+.004)
  for(const k of [-1,1]){
   cylinder(s,0xd0d0d0,x+k*9,y+4,z+d+6,.07,.09,8,8)
   box(s,k<0?0xd8443c:0x3c6fb8,x+k*9+.7,y+7.4,z+d+6,1.3,.8,.04)
  }
  const hallSign=new T.Mesh(new T.PlaneGeometry(9,1.3),sign('구름 도시 시청','#6d5a3c','#fff3d8'))
  hallSign.position.set(x,y+h-1.2,z+d+.02);s.add(hallSign)
 }
 // The gate where the plaza road enters the city.
 private gate(s:T.Group){
  const [a,b]=cityGate
  for(const p of [a,b]){cylinder(s,0xd9d3c4,p.x,3,p.z,p.r,p.r+.1,6,14);box(s,0xc6bfae,p.x,.3,p.z,p.r*2+.5,.6,p.r*2+.5)}
  box(s,0xd9d3c4,a.x,6.3,(a.z+b.z)/2,1.1,.7,Math.abs(b.z-a.z)+1.6)
  const board=new T.Mesh(new T.PlaneGeometry(Math.abs(b.z-a.z)-1.4,1.6),sign('구름 도시','#2f5d73','#fff6dc'))
  board.position.set(a.x+.56,5.2,(a.z+b.z)/2);board.rotation.y=Math.PI/2;s.add(board)
  const back=board.clone();back.position.x=a.x-.56;back.rotation.y=-Math.PI/2;s.add(back)
 }
 // A low concrete wall where the city meets the edge of the world.
 private edge(s:T.Group){
  const e=H-.4
  box(s,0xb4b0a6,e,.6,0,.5,1.2,H*2)
  for(const z of [-e,e])box(s,0xb4b0a6,(cityEdge+H)/2,.6,z,H-cityEdge,1.2,.5)
 }
 update(dt:number){
  this.time+=dt
  this.water.position.y=kerb+.67+Math.sin(this.time*2)*.01
 }
}
