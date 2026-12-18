import {sillHeight,suiteSill} from '../core/BuildingCut'
import * as T from 'three'
import {fixturePaint} from './InteriorLighting'
import {box,cylinder,oval,disposeScratch} from '../core/shapes'
import {sign} from '../core/textures'
import {merge} from './merge'
import {behindCutWall,registerBuilding} from './Ghost'
import type {Reflector} from 'three/examples/jsm/objects/Reflector.js'
import {furnish,buildFixture,animateFixture} from './Mansion'
import {buildCabin,buildLanding,animateLift,type LiftCabin} from './LiftCabin'
import {apartmentSpots,partsFor,apartmentFurniture,apartmentDoors,levelsFor,liftLevels,apartmentPlan,apartmentRooms,
 apartmentSize,openingHalf,apartmentWindows,apartmentTelevisions,flatDoorsLocal,flatToLocal,flatNumber,insideApartment,apartmentFloor,type ApartmentPart} from '../../server/shared/apartments.mjs'
import {basement,parkingFloor,type BlockSpot} from '../../server/shared/residential.mjs'
import {ResidentialPark} from './ResidentialPark'
import {firstApartmentDoor} from '../../server/shared/world.mjs'
import type {MansionElevator} from '../net/Network'

// 아파트A (shared/apartments.mjs). From outside it is a closed building: walls, framed windows of
// recessed glass, floor bands, corner pilasters and a canopy over the entrance. Inside, only
// where you are is open: in the hall you see the hall (and the stairs and lift),
// in a flat that flat, with the hall beyond its front door shown but dimmed; the other flat stays a
// solid block. The storeys above and the outside walls between you and the camera (front, east) are
// hidden. Furniture, the 세면대 with its mirror, the TV and the lift are the 대저택's and 전망대's.
const P=apartmentPlan,H=apartmentSize.floor,W=apartmentSize.w,D=apartmentSize.d,C=apartmentSize.hall
const ceiling=H-.26,t=.16
const paint:Record<string,number>={shell:0xf3f0ea,hallWall:0xebe5da,partition:0xf5f1ea,slab:0xcfc7b8,roof:0x9d9a92,rail:0x55636b,
 stairShell:0xe2dccf,stairWall:0xe2dccf,landing:0xbdb5a8,step:0xbdb5a8,lift:0x8e989d,parapet:0xf3f0ea,machine:0xd5cfc4,hut:0xf3f0ea,
 hutRoof:0x5d7787,mailbox:0x8a9aa3,canopy:0x4d6470,post:0x4d6470}
const accent=0x5d7787,warmPanel=0xd8c3a5,band=0xdcd6cb,stone=0xa9a39a,trim=0x4d6470,frame=0xf7f4ee,glass=0x46606d
const wood=0xc39a72,tile=0xd9dcd6,hallTile=0xd8d2c6,capBody=0xe6e0d5,capTop=0x897d70
const bronze=0x988065
const warm=new T.MeshBasicMaterial({color:0xffe2ae})
const paneGlass=new T.MeshStandardMaterial({color:0xb7ddef,roughness:.17,metalness:.08,transparent:true,opacity:.3,depthWrite:false})
const dim=new T.MeshBasicMaterial({color:0x10141a,transparent:true,opacity:.5,depthWrite:false})
const areas=[0,1,2] as const
type Mode={inside:boolean;floor:number;area:number;cut:boolean}
type Door={group:T.Group;hold:T.Group;hinge:T.Group;index:number;floor:number;areas:number[];swing:number}
// Walls inside a storey (per area: the west flat's, the hall's two, the east flat's), drawn full and
// cut down to waist height: inside, your storey shows the cut ones so you see over them (and its
// ceiling lamps go), like looking into a doll's house.
type Walls={tall:T.Object3D[][];low:T.Object3D[][][];lamps:T.Object3D[][]}
type Block={shell:T.Group;lower:T.Group;frame:T.Object3D[];near:T.Object3D[][];rooms:T.Object3D[][];caps:T.Object3D[][];live:T.Group[][];shades:T.Mesh[];doors:Door[];lift:LiftCabin;area:number}&Walls


export class Apartments{
 private readonly blocks:(Block|undefined)[]=[]
 private readonly park:ResidentialPark
 private readonly televisions:T.Group[]=[]
 // The 세면대 mirrors (reflecting in the U view, Mansion.setMirrors) and the fish of no aquarium.
 readonly mirrors:{glass:Reflector;x:number;y:number;z:number}[]=[]
 readonly aquariumFish:T.Group[]=[]
 constructor(private readonly scene:T.Scene){
  this.park=new ResidentialPark(scene)
 }
 private build(spot:BlockSpot,index:number):Block{
  const apartmentLevels=levelsFor(spot),s=spot.scale,cutHeight=s>1?suiteSill:sillHeight
  const label=spot.number?spot.number+'동':spot.kind.slice(-1)+'동'
  const shell=new T.Group();this.scene.add(shell)
  const levelCount=apartmentLevels.length+1
  // Drawn into scratch groups and merged: per storey its frame, its near outside walls, and per area
  // (west flat, hall, east flat) the inside and the solid block shown in its place.
  const scratch=new T.Group();scratch.position.set(spot.x,0,spot.z);scratch.scale.set(s,1,s)
  const group=()=>{const g=new T.Group();scratch.add(g);return g}
  const frame=Array.from({length:levelCount},group),near=Array.from({length:levelCount},()=>[group(),group()] as const)
  const rooms=Array.from({length:levelCount},()=>areas.map(group)),caps=Array.from({length:levelCount},()=>areas.map(group))
  const tall=Array.from({length:levelCount},()=>areas.map(group))
  const low=Array.from({length:levelCount},()=>areas.map(()=>[] as T.Group[]))
  const lamps=Array.from({length:levelCount},()=>areas.map(group))
  const root=new T.Group();root.position.set(spot.x,0,spot.z);this.scene.add(root)
  const live=Array.from({length:levelCount},()=>areas.map(()=>{const g=new T.Group();root.add(g);return g}))
  this.grounds(frame[0],frame[0],label,s)
  for(const p of partsFor(spot)){
   if(p.kind==='lift'){
    this.part(rooms[p.level][1],{...p,x:P.liftX+(p.x-P.liftX)/s,z:P.stairFront+(p.z-P.stairFront)/s,w:p.w/s,d:p.d/s})
    continue
   }
   if(p.kind==='window')continue
   const slot=p.kind==='partition'?p.area:p.kind==='hallWall'?1:-1
   if(slot>=0){
    this.part(tall[p.level][slot],p)
    if(p.bottom<p.level*H+cutHeight){
     const section=group();this.cutPart(section,p,cutHeight);low[p.level][slot].push(section)
    }
    continue
   }
   // The slab is also the ceiling below. Keep it with the structure even when
   // the next storey's furniture is culled in the U view.
   if(p.kind==='slab'){this.part(frame[p.level],p);continue}
   this.part(p.area>=0?rooms[p.level][p.area]:p.near?near[p.level][p.x>=W-.55?1:0]:frame[p.level],p)
  }
  apartmentLevels.forEach((y,floor)=>{
   this.facade(frame[floor],...near[floor],floor,y,s>1)
   this.floors(rooms[floor],y,s>1)
   this.lamps(lamps[floor],y)
   this.hallDetails(rooms[floor][1],floor,y,s>1)
   this.blocksInPlace(caps[floor],y)
  })
  this.roof(frame[spot.floors],near[spot.floors][0],spot.floors*H,label)
  for(const f of apartmentFurniture.filter(f=>f.apartment===index)){
   if(f.kind==='sink')buildFixture(live[f.floor][f.area],f,spot,this)
   else if(f.kind==='television')this.televisions[apartmentTelevisions.indexOf(f)]=buildFixture(live[f.floor][f.area],f,spot,this)
   else{
    const holder=group()
    rooms[f.floor][f.area].add(holder)
    holder.scale.set(1/s,1,1/s)
    this.furniture(holder,f,f.x-spot.x,f.z-spot.z)
   }
  }
  scratch.updateMatrixWorld(true)
  const baked:T.Object3D[]=[]
  const bake=(g:T.Object3D)=>{const m=merge(g,1e4);shell.add(m);baked.push(m);return m}
  const block={frame:frame.map(bake),near:near.map(row=>row.map(bake)),rooms:rooms.map(row=>row.map(bake)),caps:caps.map(row=>row.map(bake)),
   tall:tall.map(row=>row.map(bake)),low:low.map(row=>row.map(sections=>sections.map(bake))),lamps:lamps.map(row=>row.map(bake))}
  disposeScratch(scratch)
  // Doors that swing: the entrance (two leaves) and the flats' doors.
  const doors:Door[]=[]
  apartmentDoors.forEach((d,i)=>{
   if(d.apartment!==index||d.lift)return
   const holder=new T.Group();root.add(holder)
   const leaves=d.room==='entrance'?[-1,1]:[-1]
   for(const side of leaves){
    const hold=new T.Group();hold.position.set(d.x-spot.x,d.bottom,d.z-spot.z);hold.rotation.y=d.yaw;holder.add(hold)
    const half=d.room==='entrance'?d.half/2:d.half,height=d.top-d.bottom
    const hinge=new T.Group();hinge.position.x=side*d.half;hold.add(hinge)
    const leaf=new T.Group();leaf.position.x=-side*half;hinge.add(leaf)
    if(d.room==='entrance'){
     for(const end of [-1,1]){
      box(leaf,trim,end*(half-.08),height/2,0,.12,height-.04,.12)
      box(leaf,trim,0,height/2+end*(height/2-.12),0,half*2-.28,.2,.12)
     }
     box(leaf,glass,0,height/2,0,half*2-.27,height-.43,.075)
     box(leaf,bronze,side*(-half+.18),height*.45,.09,.05,.5,.05)
    }else{
     box(leaf,d.room==='entry'?trim:0xe9e0d0,0,height/2,0,half*2-.06,height-.04,.08)
     box(leaf,bronze,-side*(half-.2),height*.45,.07,.06,.16,.05)
    }
    const flatArea=d.flat===undefined?1:d.flat*2
    doors.push({group:holder,hold,hinge,index:firstApartmentDoor+i,floor:d.floor,swing:side*Math.PI/2,
     areas:d.room==='entrance'?[-1]:d.room==='entry'?[1,flatArea]:[flatArea]})
   }
  })
  // The hall seen from a flat: a dark veil just under its ceiling.
  const shades=apartmentLevels.map(y=>{const m=box(root,dim,0,y+ceiling-.08,0,(C*2-t*2)*s,.02,(D*2-t*4)*s);m.castShadow=m.receiveShadow=false;m.visible=false;return m})
  const cabin=new T.Group(),lower=new T.Group()
  root.add(cabin,lower)
  const liftZ=P.stairFront*s-1.4
  cabin.position.set(P.liftX*s,0,liftZ)
  const landings=liftLevels(spot).map((y,level)=>{
   const landing=new T.Group();landing.position.copy(cabin.position)
   const parent=level===0?lower:live[level-1][1]
   parent.add(landing)
   return buildLanding(landing,y,level?level+'층':'B1')
  })
  const lift={...buildCabin(cabin,landings.length,{height:1.1,first:1.32,gap:.12,light:.075}),landings}
  for(const door of doors)door.hold.userData.sectionWall=true
  registerBuilding([...baked,root],{x:spot.x,z:spot.z,w:spot.w,d:spot.d,yaw:0,top:H*spot.floors+3.2,
   clearance:.05,sill:cutHeight,floors:[...apartmentLevels,H*spot.floors],inside:(x,_,z)=>insideApartment(spot,x,z,-.05)})
  return {...block,shell,lower,live,shades,doors,lift,area:1}
 }
 private part(group:T.Object3D,p:ApartmentPart){
  const h=p.top-p.bottom,mesh=box(group,paint[p.kind]??paint.shell,p.x,(p.top+p.bottom)/2,p.z,p.w*2,h,p.d*2-(p.kind==='canopy' ? .06 : 0))
  if(p.kind==='slab'||p.kind==='step'||p.kind==='landing'||p.kind==='roof')mesh.castShadow=false
  if(p.kind==='parapet'||p.kind==='rail')box(group,trim,p.x,p.top+.035,p.z,p.w*2+.04,.07,p.d*2+.04)
  if(p.kind==='hutRoof'||p.kind==='canopy')box(group,band,p.x,p.top+.02,p.z,p.w*2-.1,.04,p.d*2-.1).castShadow=false
  if(p.kind==='mailbox')for(let row=0;row<3;row++)for(let col=0;col<5;col++)
   box(group,0xb8c4ca,p.x+p.w+.01,.95+row*.38,p.z-p.d+.33+col*.58,.02,.3,.48)
 }
 // A wall cut at waist height, its cut top darker; the part of it over a doorway is left out.
 private cutPart(group:T.Object3D,p:ApartmentPart,cutHeight:number){
  const floor=p.level*H,top=Math.min(p.top,floor+cutHeight)
  if(p.bottom>=top)return
  box(group,paint[p.kind]??paint.shell,p.x,(p.bottom+top)/2,p.z,p.w*2,top-p.bottom,p.d*2)
  box(group,capTop,p.x,top+.01,p.z,p.w*2+.01,.02,p.d*2+.01).castShadow=false
 }
 // Paving round the block and up to the entrance; a stone plinth.
 private grounds(frameGroup:T.Object3D,nearGroup:T.Object3D,label:string,s:number){
  // Keep the foundation below the finished floors and pave only the exterior.
  box(frameGroup,0xb7ae9f,0,-.009,0,W*2+1.6,.042,D*2+1.6).castShadow=false
  for(const side of [-1,1]){
   box(frameGroup,0xb7ae9f,side*(W+.39),.034,.39,.82,.068,D*2+.82)
   box(frameGroup,0xb7ae9f,side*(W+3.68)/2,.034,D+.39,W-3.72,.068,.82)
  }
  box(frameGroup,0xb7ae9f,0,.034,-D-.39,W*2+1.6,.068,.82)
  box(nearGroup,0x91877b,0,.04,D+2.21,7.4,.08,4.38).castShadow=false
  for(let i=-2;i<=2;i++)for(let j=0;j<3;j++)
   box(nearGroup,(i+j)%2?0xc9c1b3:0xd2cabc,i*1.48,.089,D+.75+j*1.46,1.46,.018,1.44).castShadow=false
  box(nearGroup,0x62574d,0,.109,D+.65,2.8/s,.022,1).castShadow=false
  box(nearGroup,0xd6ad65,0,.11,D+.08,2.9/s,.026,.09).castShadow=false
  if(s>1){
   for(const side of [-1,1]){
    for(let i=0;i<5;i++)box(nearGroup,0x774d38,side*(2.42+.12*i),1.53,D+2.29,.062,3.01,.14)
    box(nearGroup,warm,side*2,2.99,D+1.22,.2,.055,1.9)
    box(nearGroup,0x2b5451,side*2.46,.27,D+.76,.86,.54,1.25)
    box(nearGroup,0x52905b,side*2.46,.71,D+.76,.76,.46,1.1)
   }
   box(nearGroup,0x21494b,0,3.408,D+1.22,6.5,.132,2.34)
   box(nearGroup,0xd6ad65,0,3.52,D+2.395,6.55,.09,.09)
  }
  const sign1=new T.Mesh(new T.PlaneGeometry(4.2,.55),sign('별빛마을 '+label,s>1?'#28514e':'#4d6470','#fff6dc',512,68))
  sign1.position.set(0,3.28,D+(s>1?2.49:2.34));nearGroup.add(sign1)
 }
 // One storey's outside: plinth, the band at its floor, corner pilasters, the hall's warm panel up
 // the front, and windows. Faces: front (z +D) and east (x +W) go with the near walls.
 private facade(frameGroup:T.Object3D,front:T.Object3D,east:T.Object3D,floor:number,y:number,suite:boolean){
  const entrance=openingHalf('entrance',suite)
  const out=.06
  const faceX=(g:T.Object3D,z:number,dir:number,x:number,w:number,y0:number,h:number,color:number,depth=out)=>box(g,color,x,y0+h/2,z+dir*depth/2,w,h,depth)
  const faceZ=(g:T.Object3D,x:number,dir:number,z:number,w:number,y0:number,h:number,color:number,depth=out)=>box(g,color,x+dir*depth/2,y0+h/2,z,depth,h,w)
  if(floor===0){
   faceX(frameGroup,-D,-1,0,W*2-.02,0,1,stone,.08);faceZ(frameGroup,-W,-1,0,D*2+.12,0,1,stone,.08)
   faceX(front,D,1,-(W+entrance+.4)/2,W-entrance-.4,0,1,stone,.08);faceX(front,D,1,(W+entrance+.4)/2,W-entrance-.4,0,1,stone,.08)
   faceZ(east,W,1,0,D*2+.12,0,1,stone,.08)
  }else{
   faceX(frameGroup,-D,-1,0,W*2-.02,y-.22,.3,band,.14);faceZ(frameGroup,-W,-1,0,D*2+.28,y-.22,.3,band,.14)
   faceX(front,D,1,0,W*2-.02,y-.22,.3,band,.14);faceZ(east,W,1,0,D*2+.28,y-.22,.3,band,.14)
  }
  const lo=floor===0?1:y+.08,hi=y+H-.22
  // Corner pilasters, in the accent colour.
  for(const sx of [-1,1])for(const sz of [-1,1]){
   faceX(sz>0?front:frameGroup,sz*D,sz,sx*(W-.5),1,lo,hi-lo,accent,.1)
   faceZ(sx>0?east:frameGroup,sx*W,sx,sz*(D-.5),1,lo,hi-lo,accent,.1)
  }
  // The hall's facade trim also has an opening where glass meets it.
  const windows=apartmentWindows(floor,suite)
  for(const out of [-1,1]){
   const g=out>0?front:frameGroup,x=out>0?0:P.stairX+C/2,z=out*D
   const width=out>0?C*2-.4:C+.6,opening=windows.find(w=>w.hall&&w.out===out)
   if(!opening){
    for(const side of [-1,1]){
     const wing=(width-2*entrance)/2
     faceX(g,z,out,side*(entrance+wing/2),wing,lo,hi-lo,warmPanel,.04)
    }
    faceX(g,z,out,0,2*entrance,3.18,hi-3.18,warmPanel,.04)
    continue
   }
   const wing=(width-opening.w)/2
   for(const side of [-1,1])faceX(g,z,out,x+side*(opening.w+wing)/2,wing,lo,hi-lo,warmPanel,.04)
   const sill=y+opening.y-opening.h/2,head=y+opening.y+opening.h/2
   if(sill>lo)faceX(g,z,out,x,opening.w,lo,sill-lo,warmPanel,.04)
   if(hi>head)faceX(g,z,out,x,opening.w,head,hi-head,warmPanel,.04)
  }
  for(const w of windows)this.window(w.face==='front'?front:w.face==='east'?east:frameGroup,w.x,y+w.y,w.z,w.axis,w.out,w.w,w.h,w.balcony)
  if(floor===0){
   // Glass beside and above the entrance.
   box(front,glass,0,2.99,D+.06,entrance*2-.02,.36,.05)
   for(const s of [-1,1])box(front,trim,s*(entrance+.07),1.55,D+.082,.14,3.1,.08)
  }
 }
 // A glazed opening, with recessed glass and physical framing on the inside and outside.
 private window(group:T.Object3D,x:number,y:number,z:number,along:'x'|'z',out:number,w:number,h:number,balcony=false){
  // The frame stands proud of the facade trim, while the pane sits inside the reveal.
  const thick=.46
  const at=(a:number,b:number,c:number,sx:number,sy:number,sz:number,color:number|T.Material)=>along==='x'?box(group,color,x+a,y+b,z+c,sx,sy,sz):box(group,color,x+c,y+b,z+a,sz,sy,sx)
  at(0,0,0,w-.04,h-.04,.024,paneGlass).castShadow=false
  for(const side of [-1,1])at(side*(w/2-.025),0,0,.05,h,.32,trim)
  for(const side of [-1,1])at(0,side*(h/2-.025),0,w-.1,.05,.32,trim)
  for(const side of [-1,1]){
   const face=side*(thick/2+.015)
   at(0,h/2+.05,face,w+.2,.1,.04,frame);at(0,-h/2-.05,face,w+.2,.1,.04,frame)
   at(-w/2-.05,0,face,.1,h,.04,frame);at(w/2+.05,0,face,.1,h,.04,frame)
  }
  if(w>1.8)at(0,0,0,.065,h-.10,.34,frame)
  if(balcony){
   const ledge=out*(thick/2+.3)
   at(0,-h/2-.076,ledge+out*.014,w+.6,.12,.6,band).castShadow=false
   at(0,-h/2+.9,out*(thick/2+.57),w+.6,.05,.05,trim)
   for(let i=0;i<=Math.round((w+.5)/.25);i++)at(-w/2-.25+i*.25,-h/2+.45,out*(thick/2+.57),.03,.85,.03,trim)
  }else at(0,-h/2-.12,out*(thick/2+.08),w+.3,.06,.18,trim).castShadow=false
 }
 // Wood in the rooms, tile in the 부엌 and 화장실, stone in the hall.
 private floors(rooms:T.Object3D[],y:number,suite:boolean){
  if(suite){
   for(const flat of [0,1]){
    const side=flat?1:-1,g=rooms[flat*2]
    box(g,wood,side*10,y+.012,0,11.72,.024,19.58)
    box(g,tile,side*11.55,y+.027,.5,8.46,.02,6.65)
    box(g,0xadc5bc,side*13.8,y+.028,-5.3,4.1,.02,4.35)
    box(g,0x99b1a2,side*14,y+.032,6.85,3.43,.02,4.82)
    box(g,0xdac9b0,side*5.53,y+.03,-.42,2.76,.02,4.36)
    for(let i=0;i<8;i++)box(g,0x995d3a,side*(4.44+i*.3),y+1.49,2.16,.09,2.97,.1)
    for(const u of [5.55,6.65]){
     box(g,fixturePaint(trim),side*(4+u),y+2.91,.65,.03,1.05,.03)
     box(g,fixturePaint(0xffe2ae,true),side*(4+u),y+2.35,.65,.52,.16,.49)
    }
   }
  }else
  for(const flat of [0,1])for(const [name,room] of Object.entries(apartmentRooms)){
   const a=flatToLocal(flat,room.u[0],room.v[0]),b=flatToLocal(flat,room.u[1],room.v[1])
   const tiled=name==='kitchen'||name==='bath'
   box(rooms[flat*2],tiled?tile:wood,(a.x+b.x)/2,y+.015,(a.z+b.z)/2,Math.abs(b.x-a.x)-.3,.03,Math.abs(b.z-a.z)-.3).castShadow=false
  }
  box(rooms[1],hallTile,0,y+.015,(P.stairFront+D)/2,C*2-.34,.03,D-P.stairFront-.34).castShadow=false
  for(let z=P.stairFront+1.6;z<D-.5;z+=1.6)box(rooms[1],0xc9c2b4,0,y+.038,z,C*2-.4,.008,.05).castShadow=false
 }
 private lamps(rooms:T.Object3D[],y:number){
  for(const flat of [0,1])for(const room of Object.values(apartmentRooms)){
   const a=flatToLocal(flat,(room.u[0]+room.u[1])/2,(room.v[0]+room.v[1])/2)
   box(rooms[flat*2],fixturePaint(0xffe2ae,true),a.x,y+ceiling-.03,a.z,.8,.03,.8).castShadow=false
  }
  for(const z of [7,2,-2.5])box(rooms[1],fixturePaint(0xffe2ae,true),0,y+ceiling-.03,z,1.6,.03,.4).castShadow=false
 }
 // The hall: number plates beside the two front doors, the floor's name facing the entrance.
 private hallDetails(hall:T.Object3D,floor:number,y:number,suite:boolean){
  for(const flat of [0,1]){
   const side=flat?1:-1
   const plate=new T.Mesh(new T.PlaneGeometry(.62,.26),sign(flatNumber(floor,flat),'#4d6470','#fff6dc',192,80))
   const entry=flatDoorsLocal.entry
   plate.position.set(side*(C-t-.026),y+1.68,D-entry.v+openingHalf('entry',suite)+.52);plate.rotation.y=-side*Math.PI/2;hall.add(plate)
  }
  const name=new T.Mesh(new T.PlaneGeometry(1.4,.6),sign(`${floor+1}층`,'#4d6470','#fff6dc',192,80))
  name.position.set(P.stairX+t*2+.01,y+2.1,P.stairFront-1.2);name.rotation.y=Math.PI/2;hall.add(name)
 }
 // In place of the other flat: a solid block up to the ceiling, dark on top like a cut wall.
 private blocksInPlace(caps:T.Object3D[],y:number){
  for(const area of [0,2]){
   const [x1,x2]=area?[C+t,W-t*2]:[-W+t*2,-C-t],z1=-D+t*2,z2=D-t*2
   box(caps[area],capBody,(x1+x2)/2,y+(ceiling-.05)/2,(z1+z2)/2,x2-x1,ceiling-.05,z2-z1).castShadow=false
   box(caps[area],capTop,(x1+x2)/2,y+ceiling-.02,(z1+z2)/2,x2-x1,.04,z2-z1).castShadow=false
   box(caps[area],0x807569,(x1+x2)/2,y+ceiling+.009,(z1+z2)/2,x2-x1-.56,.018,z2-z1-.56).castShadow=false
  }
 }
 // On the roof: a cornice band, the name across the front, the block's letter on the stair hut.
 private roof(frameGroup:T.Object3D,nearGroup:T.Object3D,R:number,label:string){
  box(frameGroup,accent,0,R-.12,-D-.07,W*2+.3,.34,.14);box(frameGroup,accent,-W-.07,R-.12,0,.14,.34,D*2+.3)
  box(nearGroup,accent,0,R-.12,D+.07,W*2+.3,.34,.14);box(nearGroup,accent,W+.07,R-.12,0,.14,.34,D*2+.3)
  const name=new T.Mesh(new T.PlaneGeometry(6,1),sign('별빛마을 '+label,'#f3f0ea','#4d6470',640,104))
  name.position.set(0,R+.55,D+.01);nearGroup.add(name)
  const letter=new T.Mesh(new T.PlaneGeometry(2.2,1.8),sign(label,'#5d7787','#ffffff',256,208))
  letter.position.set(W+.09,R-2.2,-7.6);letter.rotation.y=Math.PI/2;nearGroup.add(letter)
  const back=new T.Mesh(new T.PlaneGeometry(2.2,1.8),sign(label,'#5d7787','#ffffff',256,208))
  back.position.set(-W-.09,R-2.2,-7.6);back.rotation.y=-Math.PI/2;frameGroup.add(back)
  // A water tank on legs by the machine room.
  box(frameGroup,0xc9c4bb,-9,R+1.35,-6,2.6,1.6,2);for(const sx of [-1,1])for(const sz of [-1,1])box(frameGroup,trim,-9+sx*1.1,R+.28,-6+sz*.8,.12,.56,.12)
 }
 private furniture(room:T.Object3D,f:{kind:string;y:number;w:number;d:number;yaw:number;seats:number},x:number,z:number){
  if(['sofa','bed','chair','table','coffeeTable','wardrobe','nightstand','fridge','counter'].includes(f.kind)){furnish(room,f,x,z);return}
  const g=new T.Group();g.position.set(x,f.y,z);g.rotation.y=f.yaw;room.add(g)
  const {w,d}=f
  if(f.kind==='shoeRack'){
   box(g,0x8d6a4f,0,.45,0,w*2,.9,d*2)
   for(let k=0;k<3;k++)oval(g,[0xd96b4a,0x3e5a7a,0xe8e1d4][k],-.45+k*.45,.95,0,.12,.07,.2)
  }else if(f.kind==='plant'){
   cylinder(g,0xb0714f,0,.22,0,w*.85,w*.65,.44,14)
   for(let k=0;k<6;k++)oval(g,k%2?0x5f9a5a:0x4d8452,Math.cos(k*1.05)*.13,.62+(k%3)*.12,Math.sin(k*1.05)*.13,.2,.3,.2)
  }else if(f.kind==='bathtub'){
   box(g,0xf4f3ef,0,.31,0,w*2,.62,d*2)
   box(g,0x9fc9d6,0,.58,0,w*2-.24,.04,d*2-.24)
   cylinder(g,0xb9c2c6,w-.22,.75,-d+.12,.03,.03,.3,8)
   }else if(f.kind==='toilet'){
   box(g,0xf7f7f4,0,.2,0,w*1.6,.4,d*1.6)
   oval(g,0xf7f7f4,0,.42,.05,w*1.7,.1,d*1.7)
   box(g,0xf7f7f4,0,.65,-d+.1,w*2,.5,.2)
  }else if(f.kind==='rug'){
   box(g,0xc7b9a3,0,.035,0,w*2,.01,d*2).castShadow=false
   box(g,0xb19c7f,0,.04,0,w*2-.3,.01,d*2-.3).castShadow=false
  }
 }
 // Where you are in a block: outside (or on the roof), or inside on a storey, in one of its areas.
 // Near a wall between areas the last area holds, so a doorway does not flicker.
 private mode(block:Block,spot:BlockSpot,x:number,y:number,z:number,riding:boolean,cut:boolean):Mode{
  const floor=apartmentFloor(y,spot.floors)
  const inside=riding||insideApartment(spot,x,z,-.05)&&floor<spot.floors
  if(!inside)return {inside,floor,area:1,cut}
  const lx=(x-spot.x)/spot.scale
  if(riding)block.area=1
  else if(Math.abs(Math.abs(lx)-C)>.4)block.area=lx<-C?0:lx>C?2:1
  return {inside,floor,area:block.area,cut}
 }
 // Every frame: what shows of the block you are in, doors, and each lift.
 updateTelevisions(state:readonly boolean[]|undefined,now:number){
  this.televisions.forEach((tv,i)=>{
   tv.visible=!!state?.[i]
   if(tv.visible&&tv.parent?.parent?.visible)animateFixture(apartmentTelevisions[i].kind,tv,now)
  })
 }
 update(x:number,y:number,z:number,doors:readonly number[],lifts:readonly MansionElevator[]|undefined,ridingIn:number,dt:number,showCutaway:boolean){
  const below=y<-.22&&parkingFloor(x,z)<0
  this.park.update(x,y,z)
  apartmentSpots.forEach((spot,i)=>{
   const riding=ridingIn===i,near=Math.abs(x-spot.x)<spot.w+15&&Math.abs(z-spot.z)<spot.d+17
   const underground=below&&Math.abs(z-spot.z)<85&&Math.abs(x-spot.x)<260
   if(!this.blocks[i]&&(near||riding))this.blocks[i]=this.build(spot,i)
   const block=this.blocks[i]
   this.park.fronts[i].visible=!underground&&!near&&!riding
   if(!block)return
   block.shell.visible=!underground&&(near||riding)
   block.lower.visible=underground
   if(!near&&!riding&&!underground){
    block.lift.cabin.parent!.visible=false
    return
   }
   block.lift.cabin.parent!.visible=true
   const {inside,floor,area,cut}=this.mode(block,spot,x,y,z,riding,showCutaway)
   // In a flat the hall beyond its door shows too, dimmed (like a room you are not in).
   const nearbyExterior=!inside&&near&&!underground&&!behindCutWall({x:spot.x,y:0,z:spot.z})
   const seen=(k:number,a:number)=>nearbyExterior||inside&&(cut?k===floor&&(a===area||a===1)||a===1&&area===1&&k<floor:k===floor)
   block.frame.forEach((g,k)=>g.visible=!inside||!cut||k<=floor)
   block.near.forEach((row,k)=>row.forEach(g=>{
    g.visible=!inside||!cut||k<=floor
   }))
   block.rooms.forEach((row,k)=>row.forEach((g,a)=>g.visible=seen(k,a)))
   block.live.forEach((row,k)=>row.forEach((g,a)=>g.visible=!underground&&seen(k,a)))
   block.caps.forEach((row,k)=>row.forEach((g,a)=>g.visible=inside&&cut&&k===floor&&a!==area&&a!==1))
   block.shades.forEach((m,k)=>m.visible=!underground&&inside&&cut&&k===floor&&area!==1)
   const lowered=(k:number)=>inside&&cut&&k===floor
   const walls=(k:number,a:number)=>a===1?!inside||!cut||k<=floor:seen(k,a)
   block.tall.forEach((row,k)=>row.forEach((g,a)=>g.visible=walls(k,a)&&!lowered(k)))
   block.low.forEach((row,k)=>row.forEach((parts,a)=>parts.forEach(g=>{
    g.visible=walls(k,a)&&lowered(k)
   })))
   block.lamps.forEach((row,k)=>row.forEach((g,a)=>g.visible=!showCutaway&&seen(k,a)))
   for(const d of block.doors){
    d.group.visible=!underground&&(d.areas[0]<0||d.areas.some(a=>seen(d.floor,a)))
    d.hinge.rotation.y=T.MathUtils.damp(d.hinge.rotation.y,doors[d.index]?d.swing:0,10,dt)
   }
   block.lift.cabin.visible=riding||inside&&(!underground||!!lifts?.[i]&&lifts[i].y<basement+1)
   block.lift.ceiling.visible=!showCutaway||!riding
   const cab=lifts?.[i]
   if(cab)animateLift(block.lift,cab,dt)
  })
 }
}
