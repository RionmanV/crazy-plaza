import * as T from 'three'
import {box,cylinder,blob,textured,material,oval,cut,cutaway,disposeScratch,type See} from '../core/shapes'
import {sign,type Surface} from '../core/textures'
import {buildings} from '../../server/shared/city.mjs'
import {buildingLocalParts,storey,storeyAt,stairwell,wall,doorHalf,doorTop,type BuildingPart,type Building} from '../../server/shared/buildings.mjs'
import {random} from '../../server/shared/random.mjs'
import {firstBuildingDoor} from '../../server/shared/world.mjs'
import {clerks} from '../../server/shared/center.mjs'
import {shops,shopAt,shopHeight} from '../../server/shared/shops.mjs'
import {fixturePaint,buildingFixtures,ceilingFixtures,shopCutBase,hallCutId} from './InteriorLighting'
import {hall,inHall} from '../../server/shared/waterpark.mjs'
import {merge} from './merge'
import {addMover} from './cull'
import {doorGlass} from './DayNight'

// Every city building, walk-in, drawn from the same parts the server collides with. All of it is
// drawn with the cutaway material (see shapes.cutaway): the building you are in loses the storeys
// above you and its walls on the camera's side, so you look into your room like a doll's house.
const S:See='cut'
// The outside of each kind of building (four styles each): a plain wall finish, and real windows
// set into it (frames, sills, balconies) instead of windows painted all over the wall.
//  punched: separate windows per bay · ribbon: a glass strip per storey · curtain: a glass wall with
//  mullions and floor bands · fins: glass with tall white fins.
type Skin={wall:Surface;tint:number;kind:'punched'|'ribbon'|'curtain'|'fins';frame:'dark'|'white'|'bronze';trim:number
 bay:number;win:[number,number,number];balcony?:boolean;bands?:boolean;pilasters?:boolean;shutter?:number;plinth:number}
const res=(wall:Surface,tint:number,frame:Skin['frame'],trim:number,o:Partial<Skin>={}):Skin=>
 ({wall,tint,kind:'punched',frame,trim,bay:2.6,win:[1.25,1.55,.95],bands:true,plinth:0x7d756b,...o})
const skins:Record<Building['type'],Skin[]>={
 office:[
  {wall:'curtain',tint:0xffffff,kind:'curtain',frame:'dark',trim:0x3b464d,bay:1.5,win:[1.4,2.2,.6],plinth:0x4f565b},
  {wall:'panel',tint:0xf2f0ea,kind:'ribbon',frame:'dark',trim:0xc9c4ba,bay:1.3,win:[1.2,1.55,.95],bands:true,plinth:0x5d6266},
  {wall:'curtain',tint:0xb9e2da,kind:'fins',frame:'white',trim:0xf3f3ef,bay:1.5,win:[1.4,2.2,.6],plinth:0x4f565b},
  res('ashlar',0xffffff,'dark',0xeee5d2,{bay:2.2,win:[1.4,2.05,.8],pilasters:true})],
 hotel:[
  res('stucco',0xffffff,'dark',0xe6dfd2,{bay:2.8,win:[1.15,2.2,.25],balcony:true}),
  res('ashlar',0xf6ead6,'bronze',0xf4ead6,{bay:2.6,win:[1.2,2.05,.7],pilasters:true}),
  res('stucco',0xe3edf4,'white',0xffffff,{bay:2.8,win:[1.15,2.2,.25],balcony:true}),
  res('facadeBrick',0xffffff,'white',0xf1ebdf,{bay:2.6,win:[1.2,2,.7]})],
 apartment:[
  res('facadeBrick',0xffffff,'white',0xefe7d8,{balcony:true}),
  res('stucco',0xf6e7cd,'white',0xffffff,{balcony:true}),
  res('panel',0xe9ebe9,'dark',0xd9d6cf,{balcony:true}),
  res('facadeBrick',0xd9b5a6,'white',0xefe7d8)],
 shop:[
  res('facadeBrick',0xffffff,'white',0xefe7d8,{bay:2.4}),res('stucco',0xf7dccb,'white',0xffffff,{bay:2.4}),
  res('ashlar',0xffffff,'dark',0xeee5d2,{bay:2.4,pilasters:true}),res('stucco',0xdcebe2,'dark',0xffffff,{bay:2.4})],
 cafe:[
  res('ashlar',0xffffff,'bronze',0xeee5d2,{bay:2.4,pilasters:true}),res('facadeBrick',0xffffff,'white',0xefe7d8,{bay:2.4}),
  res('stucco',0xfbeedc,'bronze',0xffffff,{bay:2.4}),res('stucco',0xe2e7f3,'white',0xffffff,{bay:2.4})],
 // 크레이지 센터: white fins over glass (one look).
 center:Array.from({length:4},()=>({wall:'curtain',tint:0xffffff,kind:'fins',frame:'white',trim:0xf6f4ee,bay:1.6,win:[1.4,2.4,.5],plinth:0x3e4549} as Skin)),
 // 몬스터 빌딩 (for beginners): warm sunny stucco, white frames, a brown base (one look).
 dungeon:Array.from({length:4},()=>res('stucco',0xffe2a6,'white',0xffffff,{bay:2.8,win:[1.1,1.8,.7],pilasters:true,plinth:0x8a5f3c})),
 townhouse:[
  res('facadeBrick',0xf0c8b6,'white',0xf6efe2,{bay:2.5,shutter:0x3f6b5a}),res('stucco',0xf6e4b8,'white',0xffffff,{bay:2.5,shutter:0x4a6fa5}),
  res('stucco',0xd5e5f0,'white',0xffffff,{bay:2.5,shutter:0xc8553d}),res('stucco',0xdfeccf,'white',0xffffff,{bay:2.5,shutter:0x8f4d77})]
}
// Furniture is never cut down on the camera's side like the walls are (only with the storeys
// above you), so a counter or a shelf next to you keeps its top instead of showing its inside.
const furnitureKinds=new Set(['desk','counter','sofa','plant','bed','wardrobe','shelf','table','stool','crate','kitchen','bathtub','parasol'])
function furnitureGroup(g:T.Group){
 let f=g.userData.furniture as T.Group|undefined
 if(!f){f=new T.Group();f.userData.floor=true;g.add(f);g.userData.furniture=f}
 return f
}
// Which way a sofa's back is (+1/-1 along its short side): towards the nearer outer wall.
const sofaBack=(p:BuildingPart)=>(p.w>p.d?p.z:p.x)>0?1:-1
// Shops, cafes, hotels and offices have a glass shop front on the ground floor.
const hasShopfront=(b:Building)=>b.type==='center'||b.type==='shop'||b.type==='cafe'||b.type==='hotel'||b.type==='office'
// Window panes: a painted frame and glass (sky reflections, a few lit warm) on a thin box.
const paneMaterials=new Map<string,T.MeshStandardMaterial>()
const frameColors={dark:'#3a4044',white:'#f3f1eb',bronze:'#6b5442'}
export function pane(frame:'dark'|'white'|'bronze'|'inside',look:number,cross:boolean){
 const key=frame+look+cross
 let m=paneMaterials.get(key)
 if(!m){
  const c=document.createElement('canvas'),W=128,H=160;c.width=W;c.height=H
  const g=c.getContext('2d')!,inside=frame==='inside',f=inside?'#f7f5f0':frameColors[frame],t=10
  g.fillStyle=f;g.fillRect(0,0,W,H)
  const grad=g.createLinearGradient(0,0,W*.4,H)
  const glass=inside?[['#d9f0fa','#a8d4ea'],['#e3f3fb','#b6dbee'],['#cfe9f6','#9fcbe2']][((look%3)+3)%3]
   :look===3?['#ffe7ae','#f2bd63']:[['#a9c9d8','#58778a'],['#b9d3de','#67869a'],['#9dbccd','#4d6b7e']][((look%3)+3)%3]
  grad.addColorStop(0,glass[0]);grad.addColorStop(1,glass[1]);g.fillStyle=grad;g.fillRect(t,t,W-t*2,H-t*2)
  if(look===3){g.fillStyle='rgba(150,95,40,.35)';g.fillRect(t,H*.62,W-t*2,H*.38-t)}           // a lit room: warm light, a dim sill
  g.fillStyle='rgba(255,255,255,.22)';g.beginPath();g.moveTo(t,t);g.lineTo(W*.62,t);g.lineTo(t,H*.55);g.fill()
  g.fillStyle='rgba(0,0,0,.28)';g.fillRect(t,t,W-t*2,5);g.fillRect(t,t,5,H-t*2)             // the frame's shadow on the glass
  g.fillStyle=f
  if(cross){g.fillRect(W/2-4,t,8,H-t*2);g.fillRect(t,H*.36,W-t*2,7)}
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
  m=cutaway(new T.MeshStandardMaterial({map:tex,roughness:.35,metalness:.05}))
  paneMaterials.set(key,m)
 }
 return m
}
const floors:Record<Building['type'],[Surface,number]>={
 office:['tile',0xd9dde0],hotel:['wood',0xe8cfa8],apartment:['wood',0xf0d9b5],shop:['tile',0xf1ece1],cafe:['wood',0xd8b48a],townhouse:['wood',0xf4dcb8],center:['tile',0xf4f1ea],dungeon:['tile',0xeadfc6]
}
const awnings=[0xc8553d,0x2f7d6d,0xe0a34e,0x4a6fa5,0x8f4d77,0x3f7f4f]
const plaster=0xf1ece2
// The automatic doors: two glass panels per building that slide apart along the front.
const glass=new T.MeshStandardMaterial({color:0xa9d3e4,transparent:true,opacity:.55,roughness:.1,metalness:.2})
const glassEdge=new T.MeshStandardMaterial({color:0x4a5054,roughness:.5})
// 몬스터 빌딩's door: warm wooden planks instead of glass.
const planks=new T.MeshStandardMaterial({color:0x9a6235,roughness:.85})
const maxRooms=48
const clerkPlates=new Map<string,T.MeshStandardMaterial>()
export class Buildings{
 private doors:{left:T.Object3D;right:T.Object3D;open:number;front:number}[]=[]
 private furniture=new Map<string,BuildingPart[]>()
 private rooms=new Map<string,T.Group>()
 private activeRoom?:T.Group
 private roomTarget?:{id:number;level:number}
 private prefetchQueue:string[]=[]
 private prefetchQueued=false
 private prefetchX=Infinity
 private prefetchZ=Infinity
 constructor(private readonly scene:T.Scene){
  const root=new T.Group()
  buildings.forEach((b,i)=>{
   const g=new T.Group();g.position.set(b.x,0,b.z);g.rotation.y=b.yaw;g.userData.cutId=i+1;root.add(g)
   const rand=random(b.seed)
   for(const p of buildingLocalParts(b)){
    if(p.level>=b.floors||!furnitureKinds.has(p.kind))this.part(g,p,b)
    else{
     const key=(i+1)+':'+p.level
     let list=this.furniture.get(key)
     if(!list){list=[];this.furniture.set(key,list)}
     list.push(p)
    }
   }
   this.outside(g,b,rand)
   this.facade(g,b,rand)
   // The sliding panels are not merged: they move.
   const door=new T.Group();door.position.set(b.x,0,b.z);door.rotation.y=b.yaw;scene.add(door);addMover(door,b.d+4)
   const panel=()=>{
    const p=new T.Group();door.add(p)
    const pane=new T.Mesh(new T.BoxGeometry(doorHalf,doorTop-.1,.05),b.type==='dungeon'?planks:glass);pane.position.y=(doorTop-.1)/2;p.add(pane)
    for(const x of [-doorHalf/2+.03,doorHalf/2-.03]){const e=new T.Mesh(new T.BoxGeometry(.06,doorTop-.1,.07),glassEdge);e.position.set(x,(doorTop-.1)/2,0);p.add(e)}
    const handle=new T.Mesh(new T.BoxGeometry(.04,.5,.1),glassEdge);handle.position.y=1.05;p.add(handle)
    p.position.z=b.d-wall/2+.02
    return p
   }
   const left=panel(),right=panel()
   left.children[3].position.x=doorHalf/2-.12;right.children[3].position.x=-doorHalf/2+.12
   this.doors.push({left,right,open:0,front:b.d-wall/2+.02})
  })
  scene.add(merge(root,40,true))
  disposeScratch(root)
  this.setDoors(undefined,1)
 }
 private buildRoom(id:number,level:number){
  const key=id+':'+level,cached=this.rooms.get(key)
  if(cached)return cached
  const b=buildings[id-1],root=new T.Group()
  root.position.set(b.x,0,b.z);root.rotation.y=b.yaw;root.userData.cutId=id
  const parts=this.furniture.get(key)??[]
  for(const p of parts)this.part(root,p,b)
  this.decor(root,b,level,parts)
  ceilingFixtures(root,buildingFixtures(b,level))
  const room=merge(root,1e4)
  disposeScratch(root)
  this.rooms.set(key,room)
  if(this.rooms.size>maxRooms){
   const keep=(this.roomTarget?.id??0)+':'
   for(const oldest of this.rooms.keys()){
    if(oldest.startsWith(keep))continue
    const expired=this.rooms.get(oldest)!
    this.rooms.delete(oldest);expired.removeFromParent()
    expired.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose()})
    break
   }
  }
  return room
 }
 private schedulePrefetch(){
  if(this.prefetchQueued||!this.prefetchQueue.length)return
  this.prefetchQueued=true
  const run=(deadline?:IdleDeadline)=>{
   this.prefetchQueued=false
   if(deadline&&deadline.timeRemaining()<4){this.schedulePrefetch();return}
   while(this.prefetchQueue.length){
    const key=this.prefetchQueue.shift()!
    if(this.rooms.has(key))continue
    const [idText,levelText]=key.split(':')
    this.buildRoom(Number(idText),Number(levelText))
    break
   }
   if(this.prefetchQueue.length)this.schedulePrefetch()
  }
  if(typeof window.requestIdleCallback==='function')window.requestIdleCallback(run)
  else window.setTimeout(()=>run(),40)
 }
 private queueNearby(x:number,z:number){
  if((x-this.prefetchX)**2+(z-this.prefetchZ)**2<16)return
  this.prefetchX=x;this.prefetchZ=z
  const near:{key:string;dist2:number}[]=[]
  for(let i=0;i<buildings.length;i++){
   const b=buildings[i],dx=x-b.x,dz=z-b.z
   if(Math.abs(dx)>42||Math.abs(dz)>42)continue
   const dist2=dx*dx+dz*dz
   if(dist2>42*42)continue
   const key=(i+1)+':0'
   if(!this.rooms.has(key))near.push({key,dist2})
  }
  if(!near.length)return
  near.sort((a,b)=>a.dist2-b.dist2)
  this.prefetchQueue=near.slice(0,2).map(n=>n.key)
  this.schedulePrefetch()
 }
 // Show the current floor immediately (pre-built nearby while approaching or climbing stairs).
 setInterior(id:number,y:number,x?:number,z?:number){
  const b=id>0?buildings[id-1]:undefined
  const level=b?Math.min(b.floors-1,storeyAt(y)):0
  const same=(this.roomTarget?.id??0)===id&&(!id||this.roomTarget?.level===level)
  if(!same){
   if(this.activeRoom){this.activeRoom.removeFromParent();this.activeRoom=undefined}
   this.roomTarget=id?{id,level}:undefined
   if(id){
    const key=id+':'+level
    const room=this.rooms.get(key)??this.buildRoom(id,level)
    this.rooms.delete(key);this.rooms.set(key,room)
    this.scene.add(room);this.activeRoom=room
    this.prefetchQueue.length=0
    if(level+1<b!.floors)this.prefetchQueue.push(id+':'+(level+1))
    if(level>0)this.prefetchQueue.push(id+':'+(level-1))
    this.schedulePrefetch()
    return
   }
  }
  if(!id&&x!==undefined&&z!==undefined)this.queueNearby(x,z)
 }
 // Slide each pair of panels toward its shared open/closed state (open: tucked beside the doorway).
 setDoors(open:ArrayLike<number>|undefined,dt:number){
  this.doors.forEach((d,i)=>{
   d.open=T.MathUtils.damp(d.open,open?.[firstBuildingDoor+i]?1:0,8,dt)
   const x=doorHalf/2+d.open*(doorHalf-.08)
   d.left.position.x=-x;d.right.position.x=x
   // Open panels slide out in front of the wall so they do not sink into it.
   d.left.position.z=d.right.position.z=d.front+d.open*(wall/2+.06)
  })
 }
 private part(g:T.Group,p:BuildingPart,b:Building){
  if(furnitureKinds.has(p.kind))g=furnitureGroup(g)
  const h=p.top-p.bottom,y=(p.top+p.bottom)/2,w=p.w*2,d=p.d*2
  const skin=skins[b.type][b.style]
  const floor=(m:T.Mesh)=>{m.userData.floor=true;return m}
  switch(p.kind){
   case 'wall':case 'front':{
    // Ground floor fronts of shops and cafes are shop windows.
    const shopfront=p.kind==='front'&&p.level===0&&p.bottom<1&&hasShopfront(b)
    textured(g,shopfront?'shopfront':skin.wall,p.x,y,p.z,w,h,d,{color:shopfront?0xffffff:skin.tint,see:S})
    // A plastered lining on the inside face.
    const inX=p.w<p.d?-Math.sign(p.x)*(p.w+.012):0,inZ=p.d<=p.w?-Math.sign(p.z)*(p.d+.012):0
    if(p.w<p.d)box(g,material(plaster,S),p.x+inX,y,p.z,.02,h,d);else box(g,material(plaster,S),p.x,y,p.z+inZ,w,h,.02)
    break}
   // 크레이지 센터's counter glass.
   case 'screen':box(g,glass,p.x,y,p.z,w,h,d);box(g,material(0xd9dde0,S),p.x,p.top-.03,p.z,w,.06,d+.04);break
   case 'partition':box(g,material(0xe9e3d7,S),p.x,y,p.z,w,h,d);break
   case 'divider':box(g,material(0xe9e3d7,S),p.x,y,p.z,w,h,d);break
   // 몬스터 빌딩's pillars: an eight-sided cream column on a square wooden foot, with a square cap.
   case 'pillar':
    cylinder(g,material(0xf3e3c0,S),p.x,y,p.z,p.w*.85,p.w*.85,h,8)
    box(g,material(0xb07a4a,S),p.x,p.bottom+.15,p.z,w+.1,.3,d+.1)
    box(g,material(0xb07a4a,S),p.x,p.top-.15,p.z,w+.1,.3,d+.1)
    break
   case 'slab':{
    floor(box(g,material(0xc9c3b6,S),p.x,y-.03,p.z,w,h-.06,d))
    const [kind,color]=floors[b.type]
    floor(textured(g,kind,p.x,p.top-.03,p.z,w,.06,d,{color,see:S,shadow:false}))
    break}
   case 'roof':floor(textured(g,'concrete',p.x,y,p.z,w,h,d,{see:S}));break
   case 'step':case 'landing':floor(box(g,material(0xd6cfc1,S),p.x,y,p.z,w,h,d));break
   case 'stairwall':box(g,material(0xe4ddd0,S),p.x,y,p.z,w,h,d);break
   case 'parapet':box(g,material([0xd9d4c8,0xc9c0ad,0xe2dccf,0xb9c4c6][b.style],S),p.x,y,p.z,w,h,d);break
   case 'stairhouse':box(g,material(0xdcd6c9,S),p.x,y,p.z,w,h,d);break
   case 'desk':{
    box(g,material(0xb58a5e,S),p.x,p.top-.03,p.z,w,.06,d)
    for(const sx of [-1,1])box(g,material(0x6a6f73,S),p.x+sx*(p.w-.06),p.bottom+.37,p.z,.06,.74,d-.1)
    // Monitor on a stand, keyboard, a mug; an office chair pulled up to it.
    box(g,material(0x23272b,S),p.x,p.top+.28,p.z-p.d*.45,.62,.38,.04)
    box(g,material(0x4c6f8c,S),p.x,p.top+.28,p.z-p.d*.45+.022,.56,.32,.005)
    box(g,material(0x3b3f44,S),p.x,p.top+.06,p.z-p.d*.45,.06,.12,.06)
    box(g,material(0x50565c,S),p.x,p.top+.012,p.z+.05,.45,.02,.15)
    cylinder(g,material([0xd9534f,0xf4f1ea,0x3d8fe5][b.seed%3],S),p.x+p.w*.6,p.top+.06,p.z+.1,.04,.035,.11,8)
    const cz=p.z+p.d+.34
    box(g,material(0x2f3a45,S),p.x,p.bottom+.47,cz,.46,.07,.44)
    box(g,material(0x2f3a45,S),p.x,p.bottom+.8,cz+.21,.44,.55,.06)
    cylinder(g,material(0x6a6f73,S),p.x,p.bottom+.24,cz,.03,.03,.42,6)
    box(g,material(0x3b3f44,S),p.x,p.bottom+.04,cz,.5,.04,.08);box(g,material(0x3b3f44,S),p.x,p.bottom+.04,cz,.08,.04,.5)
    break}
   case 'counter':{
    box(g,material(0xe8e1d2,S),p.x,y,p.z,w,h,d)
    box(g,material(0x8a6a4e,S),p.x,p.top+.03,p.z,w+.1,.06,d+.1)
    box(g,material(0x6d5238,S),p.x,p.bottom+.06,p.z,w-.06,.1,d-.06)
    // 크레이지 센터: each bot's name plate stands on a little shelf on the counter's front.
    if(b.type==='center')for(const c of clerks){
     box(g,material(0x8a6a4e,S),c.localX,p.bottom+.46,p.z+p.d+.07,1.5,.05,.14)
     let mat=clerkPlates.get(c.name)
     if(!mat){mat=cutaway(sign(c.name,'#'+c.color.toString(16).padStart(6,'0'),'#2b2320',256,76));clerkPlates.set(c.name,mat)}
     const plate=new T.Mesh(new T.PlaneGeometry(1.3,.38),mat)
     plate.position.set(c.localX,p.bottom+.68,p.z+p.d+.1);plate.rotation.x=-.18;plate.castShadow=false;g.add(plate)
    }
    // What sits on it: a till in shops, a coffee machine and cups in cafes, a bell and a screen elsewhere.
    const along=p.w>p.d,ax=along?p.w*.5:0,az=along?0:p.d*.5
    if(b.type==='shop'){box(g,material(0x2b2f33,S),p.x+ax,p.top+.15,p.z+az,.4,.24,.36);box(g,material(0x7fd0c0,S),p.x+ax,p.top+.32,p.z+az,.3,.14,.04)}
    else if(b.type==='cafe'){
     box(g,material(0xb8bfc4,S),p.x-ax,p.top+.25,p.z-az,.55,.44,.42);box(g,material(0x2b2f33,S),p.x-ax,p.top+.12,p.z-az+.12,.4,.12,.25)
     for(let k=0;k<4;k++)cylinder(g,material(0xf4f1ea,S),p.x+ax*.4+(along?k*.18:0),p.top+.1,p.z+az*.4+(along?0:k*.18),.05,.04,.12,8)
     box(g,material(0x2f3437,S),p.x,p.top+1.25,p.z,along?1.4:.04,.7,along?.04:1.4)
    } else {
     box(g,material(0x23272b,S),p.x+ax*.5,p.top+.22,p.z+az*.5,along?.5:.04,.32,along?.04:.5)
     oval(g,material(0xd9a630,S),p.x-ax*.5,p.top+.08,p.z-az*.5,.08,.06,.08)
    }
    break}
   case 'sofa':{
    // Its back to the nearer wall, facing into the room; armrests at the ends.
    const along=p.w>p.d,color=[0x5d7f9a,0xb0644f,0x6c8f6a,0x8a6f9e,0xc29a4e][b.seed%5],back=sofaBack(p)
    box(g,material(color,S),p.x,p.bottom+.22,p.z,w,.44,d)
    box(g,material(color,S),along?p.x:p.x+back*p.w*.6,p.bottom+.55,along?p.z+back*p.d*.6:p.z,along?w:w*.35,.7,along?d*.35:d)
    for(const e of [-1,1])box(g,material(color,S),along?p.x+e*(p.w-.08):p.x,p.bottom+.42,along?p.z:p.z+e*(p.d-.08),along?.16:w,.42,along?d:.16)
    break}
   case 'plant':
    cylinder(g,material(0xc9b79c,S),p.x,p.bottom+.25,p.z,.3,.24,.5,10)
    blob(g,material(0x5f9150,S),p.x,p.bottom+.95,p.z,.45,.6,.45)
    break
   case 'bed':
    box(g,material(0x6d5238,S),p.x,p.bottom+.55,p.z-p.d+.04,w+.06,1.1,.08)   // headboard
    box(g,material(0x8a6a4e,S),p.x,p.bottom+.2,p.z,w,.4,d)
    box(g,material(0xf4f1ea,S),p.x,p.bottom+.47,p.z,w-.1,.14,d-.1)
    box(g,material([0x7da0c8,0xd98f7a,0x9cc28a,0xc9a7d9][b.seed%4],S),p.x,p.bottom+.56,p.z+p.d*.25,w-.06,.06,d*.6)
    box(g,material(0xffffff,S),p.x,p.bottom+.6,p.z-p.d+.35,w*.7,.14,.4)
    break
   case 'wardrobe':box(g,material(0xa07c58,S),p.x,y,p.z,w,h,d);box(g,material(0x6d5238,S),p.x-p.w-.01,y,p.z,.02,h*.9,.04);break
   case 'shelf':{
    box(g,material(0x9c7a58,S),p.x,y,p.z,w,h,d)
    const colors=[0xe5533d,0x3d8fe5,0xf2c14b,0x5fb36a,0xe58fd0]
    for(let k=0;k<3;k++)box(g,material(colors[(k+b.seed)%5],S),p.x,p.bottom+.35+k*.5,p.z,w+.06,.24,d*.8)
    break}
   case 'table':
    box(g,material(0xc49a6c,S),p.x,p.top-.03,p.z,w,.06,d)
    cylinder(g,material(0x6a6f73,S),p.x,p.bottom+(p.top-p.bottom)/2,p.z,.06,.08,p.top-p.bottom-.06,6)
    break
   case 'stool':cylinder(g,material(0x8a5a3e,S),p.x,y,p.z,p.w,p.w,h,8);break
   case 'crate':textured(g,'wood',p.x,y,p.z,w,h,d,{color:0xd8b88a,see:S});break
   case 'kitchen':{
    box(g,material(0xf4f2ec,S),p.x,y,p.z,w,h,d)
    box(g,material(0x50575c,S),p.x,p.top+.02,p.z,w+.04,.04,d+.04)
    // Sink with a tap, a hob with four rings, cupboard doors, wall cabinets and a hood.
    box(g,material(0xc9d0d4,S),p.x,p.top+.045,p.z-p.d*.45,w*.6,.012,d*.22)
    cylinder(g,material(0xb7bdc0,S),p.x+p.w*.55,p.top+.16,p.z-p.d*.45,.02,.02,.26,6)
    box(g,material(0x2b2f33,S),p.x,p.top+.045,p.z+p.d*.4,w*.7,.012,d*.3)
    for(const [a,c2] of [[-1,-1],[-1,1],[1,-1],[1,1]])cylinder(g,material(0x8a3a30,S),p.x+a*p.w*.2,p.top+.055,p.z+p.d*.4+c2*p.d*.08,.07,.07,.01,10)
    for(let k=0;k<4;k++)box(g,material(0xe2ded5,S),p.x-p.w-.005,p.bottom+.45,p.z-p.d+.2+k*d/4+d/8-.2,.01,.7,d/4-.06)
    box(g,material(0xf4f2ec,S),p.x+p.w-.15,p.bottom+1.85,p.z,.3,.7,d)
    box(g,material(0x9aa0a3,S),p.x+p.w-.2,p.bottom+1.45,p.z+p.d*.4,.4,.12,.55)
    break}
   case 'bathtub':box(g,material(0xf7f7f4,S),p.x,y,p.z,w,h,d);box(g,material(0x9fd3e0,S),p.x,p.top-.04,p.z,w-.2,.04,d-.2);break
   case 'parasol':
    box(g,material(0xc49a6c,S),p.x,p.top-.03,p.z,w,.06,d)
    cylinder(g,material(0xdddddd,S),p.x,p.bottom+1.3,p.z,.04,.04,2.6,6)
    cylinder(g,material(awnings[b.seed%6],S),p.x,p.bottom+2.55,p.z,.15,1.4,.45,8)
    break
  }
 }
 // The door, a sign and an awning over it, the stair house's roof, rooftop machines.
 private outside(g:T.Group,b:Building,rand:()=>number){
  const {w,d,floors:n}=b,iw=w-wall,id=d-wall,roof=n*storey
  // The ground floor's own floor.
  {const [kind,color]=floors[b.type];const f=textured(g,kind,0,.012,0,iw*2,.024,id*2,{color,see:S,shadow:false});f.userData.floor=true}
  // Door frame (the sliding glass panels are added in the constructor) and a sensor over it.
  const frame=0x4a5054
  for(const sx of [-1,1])box(g,material(frame,S),sx*(doorHalf+.05),doorTop/2,d-wall/2,.1,doorTop,wall+.06)
  box(g,material(frame,S),0,doorTop+.05,d-wall/2,doorHalf*2+.2,.1,wall+.06)
  box(g,material(0x2b2f33,S),0,doorTop+.2,d+.05,.5,.12,.08)
  // A mat and a step light.
  const mat=box(g,material(0x6b4f3a,S),0,.01,d+.7,doorHalf*2,.02,.9);mat.userData.floor=true;mat.castShadow=false
  // Shops, cafes and hotels: an awning and their name over the door; landmarks: name up high.
  if(b.type!=='apartment'&&b.type!=='townhouse'&&b.type!=='dungeon'){
   const color=awnings[Math.floor(rand()*awnings.length)]
   const awning=box(g,material(color,S),0,3.2,d+.75,Math.min(w*2-1,7),.12,1.5);awning.rotation.x=.2
   // A strip of light along its front edge (lit at night).
   const strip=box(g,doorGlass,0,3.04,d+1.48,Math.min(w*2-1,7)-.1,.06,.06);strip.rotation.x=.2
  }
  // 몬스터 빌딩: a wooden frame round the door and its name up high on a sunny board.
  if(b.type==='dungeon'){
   const wood=material(0xb07a4a,S),dark=material(0x7a4a26,S)
   for(const sx of [-1,1])box(g,wood,sx*(doorHalf+.35),1.65,d+.1,.5,3.3,.5)
   box(g,wood,0,3.45,d+.1,doorHalf*2+1.2,.5,.5)
   const big=new T.Mesh(new T.PlaneGeometry(9,1.5),cutaway(sign(b.name,'#ffcf4a','#5a3410',768,128)))
   big.position.set(0,roof+2.35,d-wall/2+.08);g.add(big)
   box(g,dark,0,roof+2.35,d-wall/2-.02,9.3,1.75,.16)
  }
  if((b.type!=='townhouse'||b.landmark)&&b.type!=='center'){
   const label=new T.Mesh(new T.PlaneGeometry(Math.min(w*2-1.2,b.name.length*.8+1.2),.8),cutaway(sign(b.name,b.type==='office'?'#24343d':'#3b2f2a','#fff2cf',512,110)))
   label.position.set(0,b.type==='apartment'?3.05:b.type==='dungeon'?4.35:3.75,d+.02);g.add(label)
  }
  // 크레이지 센터: its name again in big letters on the front parapet (the awning hides the door sign from above).
  if(b.type==='center'){
   const big=new T.Mesh(new T.PlaneGeometry(9,1.5),cutaway(sign(b.name,'#2f7d6d','#fffaf0',768,128)))
   big.position.set(0,roof+2.15,d-wall/2+.08);g.add(big)
   box(g,material(0xf6f4ee,S),0,roof+2.15,d-wall/2-.02,9.3,1.75,.16)
   for(const sx of [-3.6,3.6])box(g,material(0x3e4549,S),sx,roof+1.3,d-wall/2-.02,.16,.6,.16)
  }
  // A lantern either side of the door (lit at night, see DayNight), and the house number lamp for homes.
  for(const sx of [-1,1]){
   const x=sx*(doorHalf+.42)
   box(g,material(0x2f3437,S),x,2.05,d+.03,.3,.5,.06)
   box(g,material(0x2f3437,S),x,2.05,d+.12,.06,.06,.16)
   box(g,doorGlass,x,2.05,d+.24,.2,.3,.2)
   box(g,material(0x2f3437,S),x,2.23,d+.24,.26,.05,.26);box(g,material(0x2f3437,S),x,1.88,d+.24,.24,.04,.24)
  }
  if(b.type==='apartment'||b.type==='townhouse')box(g,doorGlass,doorHalf+.95,2.6,d+.06,.25,.18,.06)
  // Two low bollard lights either side of the mat, seen from above under the awning.
  for(const sx of [-1,1]){
   const x=sx*(doorHalf+.35)
   cylinder(g,material(0x2f3437,S),x,.3,d+1.35,.09,.11,.6,8)
   cylinder(g,doorGlass,x,.68,d+1.35,.1,.1,.16,8)
   cylinder(g,material(0x2f3437,S),x,.79,d+1.35,.13,.11,.06,8)
  }
  // Stair house roof.
  const s=stairwell(iw,id)
  box(g,material(0xbfb9ad,S),s.x0+s.lane,roof+2.68,(s.back+s.front)/2,s.lane*2+.4,.16,s.front-s.back+.4)
  // Machines, a water tank, an aerial on the tall ones.
  for(let k=0;k<1+Math.floor(rand()*2);k++)box(g,material(0x9aa0a3,S),iw-1.4-k*2.2,roof+.45,-id+1.2,1.6,.9,1.1)
  if(rand()<.35)cylinder(g,material(0x8a6f58,S),iw-1.2,roof+1.2,id-1.4,.8,.8,1.6,10)
  if(n>=6)cylinder(g,material(0x7d8285,S),s.x0+1,roof+2.76+2,s.back+1,.05,.08,4,6)
  // Coping along the top of the parapet (the two pairs of sides at slightly different heights,
  // so their tops never share a face at the corners).
  const top=material(skins[b.type][b.style].trim,S)
  box(g,top,0,roof+1.15,d-wall/2,w*2+.16,.1,wall+.16);box(g,top,0,roof+1.15,-d+wall/2,w*2+.16,.1,wall+.16)
  box(g,top,w-wall/2,roof+1.16,0,wall+.16,.1,d*2-.2);box(g,top,-w+wall/2,roof+1.16,0,wall+.16,.1,d*2-.2)
 }
 // Things that only dress the rooms (nobody bumps into them): rugs under tables and in front of
 // sofas, cushions, bedside tables with lamps, floor lamps, pictures between the windows.
 private decor(g:T.Group,b:Building,level:number,parts:BuildingPart[]){
  const rand=random(b.seed+level)
  const room=furnitureGroup(g)
  const rugs=[0xb5553f,0x3f6b8f,0xc9a14a,0x6c8f6a,0x8f4d77,0xd8c3a0]
  const rug=(x:number,z:number,y:number,w:number,d:number)=>{
   const color=rugs[Math.floor(rand()*rugs.length)]
   // The ground floor's own floor is .024 thick: lie on it, not under it.
   if(y<.01)y=.024
   const r=box(room,material(color,S),x,y+.012,z,w,.014,d);r.userData.floor=true;r.castShadow=false
   const edge=box(room,material(0xf1e7d0,S),x,y+.011,z,w+.14,.012,d+.14);edge.userData.floor=true;edge.castShadow=false
  }
  const lamp=(x:number,z:number,y:number,tall:boolean)=>{
   cylinder(room,fixturePaint(0x3b3f44),x,y+.02,z,.16,.18,.04,10)
   cylinder(room,fixturePaint(0x6a6f73),x,y+(tall?.75:.25),z,.02,.02,tall?1.45:.4,6)
   cylinder(room,fixturePaint(0xfff1cc,true),x,y+(tall?1.55:.5),z,.13,.2,.26,10)
  }
  for(const p of parts){
   const y=p.bottom
   switch(p.kind){
    case 'sofa':{
     const along=p.w>p.d,back=sofaBack(p)
     if(along)rug(p.x,p.z-back*(p.d+1.3),y,p.w*2+.6,2.4);else rug(p.x-back*(p.w+1.3),p.z,y,2.4,p.d*2+.6)
     // Two cushions against the back.
     for(const e of [-1,1]){
      const cx=along?p.x+e*p.w*.45:p.x+back*p.w*.2,cz=along?p.z+back*p.d*.2:p.z+e*p.d*.45
      const cushion=box(room,material(0xf1e7d0,S),cx,y+.6,cz,along?.42:.14,.36,along?.14:.42)
      cushion.rotation[along?'x':'z']=along?-.2:.2;cushion.castShadow=false
     }
     break}
    case 'table':
     if(p.top-p.bottom<.6)break
     if(p.w>=.5&&b.type!=='cafe')rug(p.x,p.z,y,p.w*2+1.5,p.d*2+1.5)
     cylinder(room,material(0x8fb3c9,S),p.x,p.top+.12,p.z,.06,.05,.2,8).castShadow=false
     blob(room,material([0xf4979d,0xffd06e,0xdac0ea][b.seed%3],S),p.x,p.top+.27,p.z,.1,.08,.1).castShadow=false
     break
    case 'bed':
     // Bedside table and lamp on the side away from the room's middle.
     box(room,material(0x8a6a4e,S),p.x+p.w+.3,y+.25,p.z-p.d+.3,.42,.5,.4)
     lamp(p.x+p.w+.3,p.z-p.d+.3,y+.5,false)
     rug(p.x,p.z+p.d+.5,y,p.w*2-.2,.9)
     break
    case 'wardrobe':
     for(const e of [-.12,.12])box(room,material(0xd9c39a,S),p.x-p.w-.02,p.bottom+1.05,p.z+e,.03,.25,.03).castShadow=false
     break
    case 'plant':
     if(p.level>0&&(b.type==='apartment'||b.type==='townhouse'||b.type==='hotel')&&p.top-p.bottom>1)lamp(p.x-.9,p.z,y,true)
     break
   }
  }
  // A big rug in the middle of hotel, office and apartment lobbies.
  if(level===0&&(b.type==='hotel'||b.type==='office'||b.type==='apartment')){
   const iw=b.w-wall,id=b.d-wall,s=stairwell(iw,id),x0=Math.max(s.edge+1.9,doorHalf+.75),x1=iw-.25
   const bw=(x1-x0)*.45,bd=id*.7
   const r=box(room,material(b.type==='office'?0x5d6f7f:0x9b3f3a,S),(x0+x1)/2,.03,0,bw,.012,bd);r.userData.floor=true;r.castShadow=false
   const e=box(room,material(0xd9b86a,S),(x0+x1)/2,.029,0,bw+.2,.01,bd+.2);e.userData.floor=true;e.castShadow=false
  }
  // Pictures between the windows on the walls seen from inside (the far ones from the camera).
  const skin=skins[b.type][b.style]
  if(skin.kind!=='punched')return
  const c=Math.cos(b.yaw),s=Math.sin(b.yaw),{w,d}=b
  const sides=[{nx:0,nz:1,len:w*2,at:d},{nx:0,nz:-1,len:w*2,at:d},{nx:1,nz:0,len:d*2,at:w},{nx:-1,nz:0,len:d*2,at:w}]
  const art=[0xd9534f,0x3d8fe5,0xf2c14b,0x5fb36a,0x8f6fc7,0xe58fd0,0x2f7d6d]
  for(const side of sides){
   if((side.nx*c+side.nz*s)*10+(-side.nx*s+side.nz*c)*14>0)continue
   const put=(m:T.Material,u:number,y:number,o:number,su:number,sy:number,so:number)=>{
    const r=side.at+o
    return side.nz?box(g,m,side.nz*u,y,side.nz*r,su,sy,so):box(g,m,side.nx*r,y,-side.nx*u,so,sy,su)
   }
   const count=Math.max(1,Math.floor((side.len-1)/skin.bay)),first=-(count-1)*skin.bay/2
   for(let i=0;i<count-1;i++){
    const gap=skin.bay-skin.win[0]
    if(gap<1.05||rand()<.35)continue
    const u=first+(i+.5)*skin.bay,fw=Math.min(.9,gap-.3)
    put(material(0x4a3a2c,S),u,level*storey+1.75,-wall-.04,fw,fw*.75,.04).castShadow=false
    put(material(art[Math.floor(rand()*art.length)],S),u,level*storey+1.75,-wall-.065,fw-.12,fw*.75-.12,.015).castShadow=false
   }
  }
 }
 // The building's skin: windows, sills, floor bands, balconies, cornice and plinth on the two sides
 // the camera can see from outside; on the other two (seen only from inside, past the cut-away)
 // windows on the inside face of the wall, and skirting along the floor.
 private facade(g:T.Group,b:Building,rand:()=>number){
  const skin=skins[b.type][b.style],{w,d,floors:n}=b,H=storey,roof=n*H
  const c=Math.cos(b.yaw),s=Math.sin(b.yaw)
  const trim=material(skin.trim,S),dark=material(0x3b4146,S),plinth=material(skin.plinth,S)
  const rail=material(0x41484d,S),railGlass=material(0xa9c6cf,S),slab=material(0xd9d4ca,S)
  const sides=[{nx:0,nz:1,len:w*2,at:d},{nx:0,nz:-1,len:w*2,at:d},{nx:1,nz:0,len:d*2,at:w},{nx:-1,nz:0,len:d*2,at:w}]
  for(const side of sides){
   const front=side.nz===1
   // Seen from outside? (the camera always looks from +x,+z: offset (10, 16, 14))
   const outside=(side.nx*c+side.nz*s)*10+(-side.nx*s+side.nz*c)*14>0
   // A box on this face: u along the face (left to right seen from outside), o outward from it.
   const put=(m:T.Material,u:number,y:number,o:number,su:number,sy:number,so:number)=>{
    const r=side.at+o
    return side.nz?box(g,m,side.nz*u,y,side.nz*r,su,sy,so):box(g,m,side.nx*r,y,-side.nx*u,so,sy,su)
   }
   const L=side.len,count=Math.max(1,Math.floor((L-1)/skin.bay)),first=-(count-1)*skin.bay/2
   const [ww,wh,sill]=skin.win
   const shop=front&&hasShopfront(b)
   // Keep the doorway (and the shop window round it) clear on the ground floor.
   const clear=(k:number,u:number,half:number)=>k>0||!front||(!shop&&Math.abs(u)>doorHalf+half+.45)
   if(!outside){
    // Inside face: windows and skirting, storey by storey.
    for(let k=0;k<n;k++){
     const base=k*H
     put(material(0x8a7560,S),0,base+.07,-wall-.035,L-wall*2-.1,.13,.05)
     if(skin.kind==='punched')for(let i=0;i<count;i++){
      const u=first+i*skin.bay
      if(!clear(k,u,ww/2))continue
      put(pane('inside',i+k,true),u,base+sill+wh/2,-wall-.04,ww,wh,.03)
      put(material(0xf4f1ea,S),u,base+sill-.03,-wall-.08,ww+.2,.06,.12)
     } else {
      const m=Math.max(1,Math.round((L-1.4)/1.5))
      for(let i=0;i<m;i++){const u=-(L-1.4)/2+(i+.5)*(L-1.4)/m;if(clear(k,u,.7))put(pane('inside',i+k,false),u,base+1.65,-wall-.04,(L-1.4)/m-.08,2.3,.03)}
     }
    }
    continue
   }
   // Plinth along the foot of the wall (not across the doorway), cornice under the parapet.
   const plinthAt=(u0:number,u1:number)=>{if(u1-u0>.1)put(plinth,(u0+u1)/2,.31,.04,u1-u0,.6,.08)}
   if(front){plinthAt(-L/2-.03,-doorHalf-.12);plinthAt(doorHalf+.12,L/2+.03)}else plinthAt(-L/2-.03,L/2+.03)
   put(trim,0,roof-.2,.11,L+.18,.32,.22)
   if(skin.pilasters)for(const k of [-1,1])put(trim,k*(L/2-.2),roof/2,.03,.46,roof-.1,.06)
   if(skin.kind==='curtain'||skin.kind==='fins'){
    // Glass all the way up: mullions, a dark band at each floor; or tall white fins.
    const m=Math.max(2,Math.round(L/1.5)),from=shop?H:0
    for(let j=1;j<m;j++){
     const u=-L/2+j*L/m
     if(skin.kind==='fins')put(trim,u,(roof+from)/2,.16,.12,roof-from,.32)
     else put(dark,u,(roof+from)/2,.03,.07,roof-from,.06)
    }
    for(let k=1;k<n;k++)put(material(skin.kind==='fins'?0x35585a:0x34414a,S),0,k*H-.2,.045,L+.06,.6,.09)
    continue
   }
   for(let k=0;k<n;k++){
    const base=k*H
    if(skin.bands&&k>0)put(trim,0,base-.02,.06,L+.1,.17,.12)
    if(skin.kind==='ribbon'){
     // One long band of glass per storey, split by thin mullions, on a sill.
     if(k===0&&shop)continue
     const half=(L-1.1)/2
     const strip=(u0:number,u1:number)=>{
      if(u1-u0<.8)return
      put(pane(skin.frame,(k+Math.floor(u0))%3,false),(u0+u1)/2,base+sill+wh/2,.025,u1-u0,wh,.05)
      for(let u=u0+1.3;u<u1-.3;u+=1.3)put(dark,u,base+sill+wh/2,.06,.05,wh,.04)
     }
     if(k===0&&front){strip(-half,-doorHalf-.5);strip(doorHalf+.5,half)}else strip(-half,half)
     put(trim,0,base+sill-.04,.09,L-.9,.08,.18)
     continue
    }
    for(let i=0;i<count;i++){
     const u=first+i*skin.bay
     if(!clear(k,u,ww/2))continue
     const look=rand()<.12?3:Math.floor(rand()*3)
     const balcony=skin.balcony&&k>0&&i%2===(count>2?1:0)
     if(balcony){
      // A French window onto a little balcony: slab, posts, glass panels, a handrail.
      const bw=Math.min(skin.bay-.25,2.3),fh=2.35
      put(pane(skin.frame,look,true),u,base+.08+fh/2,.03,ww+.2,fh,.05)
      put(slab,u,base+.02,.47,bw,.16,.94)
      put(railGlass,u,base+.62,.9,bw-.1,.8,.03)
      put(rail,u,base+1.05,.9,bw+.04,.06,.07)
      for(const e of [-1,1]){put(rail,u+e*(bw/2),base+.58,.47,.05,.94,.9);put(railGlass,u+e*(bw/2-.03),base+.62,.47,.03,.8,.86)}
      continue
     }
     put(pane(skin.frame,look,true),u,base+sill+wh/2,.03,ww,wh,.05)
     put(trim,u,base+sill-.05,.08,ww+.3,.09,.16)                        // sill
     put(trim,u,base+sill+wh+.07,.04,ww+.22,.14,.08)                    // lintel
     if(skin.shutter!==undefined)for(const e of [-1,1])put(material(skin.shutter,S),u+e*(ww/2+.27),base+sill+wh/2,.05,.42,wh,.05)
     // Flower boxes on homes, an air conditioner here and there on flats.
     if(b.type==='townhouse'&&k>0){
      put(material(0x8a5a3e,S),u,base+sill+.06,.22,ww+.1,.22,.26)
      for(let f=0;f<3;f++)put(material([0xf4979d,0xffd06e,0xdac0ea][(f+i)%3],S),u-ww*.3+f*ww*.3,base+sill+.22,.22,.22,.14,.18)
     } else if(b.type==='apartment'&&k>0&&rand()<.22){
      put(material(0xe8e8e4,S),u+ww*.25,base+sill-.42,.22,.75,.48,.36)
      put(material(0x9a9c9a,S),u+ww*.25-.12,base+sill-.42,.405,.42,.38,.02)
     }
    }
   }
  }
 }
}
// Which building the camera should cut away: the one the player is in (A, below its roof) and
// the nearest one between the player and the camera (B).
const tmpBox=new T.Box3(),ray=new T.Ray(),hit=new T.Vector3(),local=new T.Vector3(),dir=new T.Vector3()
// The see-through building (B) fades in and out; a new one waits until the old one has faded.
let lastFade=0
function fadeB(want:number){
 const now=performance.now(),dt=Math.min(.1,(now-lastFade)/1000);lastFade=now
 if(cut.b.value!==want){
  cut.fade.value=Math.max(0,cut.fade.value-dt*7)
  if(cut.fade.value<=0||!cut.b.value){cut.b.value=want;cut.fade.value=0}
 } else if(want)cut.fade.value=Math.min(1,cut.fade.value+dt*6)
}
// The see-through building's footprint, for leaving out what is inside it (shapes.ts).
const area=(x:number,z:number,w:number,d:number,c:number,s:number,top:number)=>{
 cut.bArea.value.set(x,z,w,d);cut.bRot.value.set(c,s);cut.bTop.value=top
}
export function updateCutaway(x:number,y:number,z:number,toCamera:T.Vector3,enabled:boolean){
 cut.player.value.set(x,y,z)
 const flat=Math.hypot(toCamera.x,toCamera.z)||1
 cut.dir.value.set(toCamera.x/flat,toCamera.z/flat)
 let a=0,b=0,best=Infinity
 for(let i=0;i<buildings.length;i++){
  const bd=buildings[i],dx=x-bd.x,dz=z-bd.z
  if(Math.abs(dx)>60||Math.abs(dz)>60)continue
  const c=Math.cos(bd.yaw),s=Math.sin(bd.yaw),lx=dx*c-dz*s,lz=dx*s+dz*c,top=bd.floors*storey
  if(Math.abs(lx)<bd.w&&Math.abs(lz)<bd.d&&y<top-.5){a=i+1;cut.floorA.value=storeyAt(y)*storey;continue}
  if(!enabled)continue
  // The line from the duck's chest towards the camera, in the building's own frame.
  local.set(lx,y+1,lz);dir.set(toCamera.x*c-toCamera.z*s,toCamera.y,toCamera.x*s+toCamera.z*c)
  ray.set(local,dir)
  tmpBox.min.set(-bd.w,0,-bd.d);tmpBox.max.set(bd.w,top+1.2,bd.d)
  if(ray.intersectBox(tmpBox,hit)){const t=hit.distanceTo(local);if(t<best&&t<40){best=t;b=i+1;area(bd.x,bd.z,bd.w,bd.d,c,s,top)}}
 }
 // The shops (one storey, not turned) work the same way.
 const inShop=shopAt(x,z)
 for(let i=0;i<shops.length;i++){
  const s=shops[i],dx=x-s.x,dz=z-s.z,w=s.w??s.r!,d=s.d??s.r!
  if(Math.abs(dx)>60||Math.abs(dz)>60)continue
  if(inShop===i&&y<shopHeight-.5){a=shopCutBase+i;cut.floorA.value=0;continue}
  if(!enabled)continue
  local.set(dx,y+1,dz);ray.set(local,toCamera)
  tmpBox.min.set(-w,0,-d);tmpBox.max.set(w,shopHeight+4,d)
  if(ray.intersectBox(tmpBox,hit)){const t=hit.distanceTo(local);if(t<best&&t<40){best=t;b=shopCutBase+i;area(s.x,s.z,w,d,1,0,shopHeight)}}
 }
 // The water park's indoor hall: two floors (the ground and the mezzanine at hall.floor).
 if(inHall(x,z)&&y<hall.top-.5){a=hallCutId;cut.floorA.value=y>hall.floor-.8?hall.floor:0}
 else if(enabled&&x>hall.x0-60&&x<hall.x1+60&&z>hall.z0-60&&z<hall.z1+60){
  local.set(x,y+1,z);ray.set(local,toCamera)
  tmpBox.min.set(hall.x0,0,hall.z0);tmpBox.max.set(hall.x1,hall.top+1,hall.z1)
  if(ray.intersectBox(tmpBox,hit)){const t=hit.distanceTo(local);if(t<best&&t<40){best=t;b=hallCutId;area((hall.x0+hall.x1)/2,(hall.z0+hall.z1)/2,(hall.x1-hall.x0)/2,(hall.z1-hall.z0)/2,1,0,hall.top)}}
 }
 cut.a.value=enabled?a:0
 if(enabled)fadeB(b)
 else {cut.b.value=0;cut.fade.value=0}
 cut.floorB.value=y
 return a
}
