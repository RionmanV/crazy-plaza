import * as T from 'three'
import {addGhost,fadeOccludingWall} from './Ghost'
import {box,cylinder,oval} from '../core/shapes'
import {sign} from '../core/textures'
import {villaSpots,villaParts,villaSize,villaFurniture,villaFixtures,villaDoors,villaPole,villaHomes,villaAt,villaLevel,villaAttic,type VillaPart} from '../../server/shared/villas.mjs'
import {firstVillaDoor} from '../../server/shared/world.mjs'
import {furnish,buildFixture,animateFixture} from './Mansion'
import {diningChair} from './Furniture'
import type {Reflector} from 'three/examples/jsm/objects/Reflector.js'

// 솔바람 저택 1~3호 (shared/villas.mjs): the solid pieces drawn as walls, floors, steps and
// railings; windows on the outer walls; the 대저택's furniture and fixtures (Mansion.ts) plus a few
// new pieces (신발장, 화분, 책상, 파라솔 테이블, 빨래 건조대); the 소방봉; doors that swing open; and
// the three parking spaces beside each house. Inside a villa the floors above you and the walls
// between you and the camera (front and east) are hidden, like the 대저택.
const {w:W,d:D,upper:U,roof:R}=villaSize
const looks=[
 {wall:0xf1e6d2,trim:0x5a7d6a,attic:0xdfe9ef,cap:0xb4634a},
 {wall:0xe4ecef,trim:0x4f6688,attic:0xf6ead2,cap:0x5f7fa8},
 {wall:0xf3e0d6,trim:0x9a5a48,attic:0xe7efdf,cap:0x6f9468},
]
const glass=new T.MeshStandardMaterial({color:0x9cc6d2,roughness:.12,metalness:.1,transparent:true,opacity:.55})
const brass=new T.MeshStandardMaterial({color:0xcfae6c,metalness:.6,roughness:.3})
type Level={all:T.Group;front:T.Group;east:T.Group}
type Villa={root:T.Group;levels:Level[];doors:{hinge:T.Group;index:number}[]}
export class Villas{
 private readonly villas:Villa[]=[]
 private readonly effects:T.Group[]=[]
 readonly aquariumFish:T.Group[]=[]
 readonly mirrors:{glass:Reflector;x:number;y:number;z:number}[]=[]
 constructor(scene:T.Scene){
  villaSpots.forEach((v,i)=>this.villas.push(this.build(scene,v,i)))
  villaFixtures.forEach(f=>{
   const villa=this.villas[f.villa],level=villaLevel(f.y)
   this.effects.push(buildFixture(villa.levels[level].all,f,villaSpots[f.villa],this))
  })
 }
 private build(scene:T.Scene,v:{x:number;z:number},i:number):Villa{
  const look=looks[i%looks.length],root=new T.Group();root.position.set(v.x,0,v.z);scene.add(root)
  addGhost([root],{x:v.x,z:v.z,w:villaSize.w,d:villaSize.d,yaw:0,top:villaSize.roof+1})
  const levels=[0,1,2,3].map(()=>{const all=new T.Group(),front=new T.Group(),east=new T.Group();all.add(front,east);root.add(all);return {all,front,east}})
  // The ground floor's boards, a doormat, the pole's landing cushion.
  box(levels[0].all,0xc89f74,0,.03,0,W*2-.3,.06,D*2-.3).castShadow=false
  box(levels[0].all,0x8a5a3c,-3,.065,D+.55,1.8,.02,.9).castShadow=false
  cylinder(levels[0].all,0xd77a5a,villaPole.x,.08,villaPole.z,.55,.55,.1,20)
  for(const p of villaParts[i])this.part(levels,p,v,look)
  this.windows(levels,look)
  // The 소방봉: a brass pole from the living room through the hole upstairs.
  cylinder(levels[0].all,brass,villaPole.x,(U+1.1)/2,villaPole.z,.06,.06,U+1.1,12)
  cylinder(levels[1].all,brass,villaPole.x,U+1.12,villaPole.z,.1,.1,.06,12)
  const plate=new T.Mesh(new T.PlaneGeometry(.9,.24),sign('🚒 소방봉 · E','#9a3b2f','#fff6dc',256,68))
  plate.position.set(villaPole.x+.75,U+1.25,villaPole.hole.back-.2);plate.rotation.y=Math.PI/2;levels[1].all.add(plate)
  // The name over the front door, and the house number on the 옥탑방.
  const name=new T.Mesh(new T.PlaneGeometry(2.2,.5),sign(villaHomes[i].label,'#'+look.trim.toString(16).padStart(6,'0'),'#fff6dc',512,116))
  name.position.set(-3,3.05,D+.02);levels[0].front.add(name)
  // Furniture and the new pieces.
  for(const f of villaFurniture.filter(f=>f.villa===i)){
   const room=levels[villaLevel(f.y)].all,x=f.x-v.x,z=f.z-v.z
   if(f.kind==='chair'&&f.y>=R-.3)diningChair(room,x,f.y,z,f.yaw)
   else if(['sofa','bed','chair','table','coffeeTable','wardrobe','nightstand','fridge','counter'].includes(f.kind))furnish(room,f,x,z)
   else this.newPiece(room,f.kind,x,f.y,z,f.w,f.d)
  }
  // Doors (each swings in on a hinge at its left end).
  const doors:{hinge:T.Group;index:number}[]=[]
  villaDoors.forEach((d,index)=>{
   if(d.villa!==i)return
   const frame=new T.Group();frame.position.set(d.x-v.x,d.bottom,d.z-v.z);frame.rotation.y=d.yaw
   levels[villaLevel(d.bottom)].all.add(frame)
   const hinge=new T.Group();hinge.position.x=-d.half;frame.add(hinge)
   const height=d.top-d.bottom
   box(hinge,index%3===0?look.trim:0xe9e0d0,d.half,height/2,0,d.half*2-.06,height-.04,.08)
   box(hinge,brass,d.half*2-.22,height*.45,.07,.06,.16,.05)
   doors.push({hinge,index:firstVillaDoor+index})
  })
  this.parking(root,i)
  return {root,levels,doors}
 }
 private part(levels:Level[],p:VillaPart,v:{x:number;z:number},look:typeof looks[number]){
  const x=p.x-v.x,z=p.z-v.z,h=p.top-p.bottom,y=(p.top+p.bottom)/2
  const level=levels[p.level]
  const group=p.level<2&&p.kind==='front'?level.front:p.level<2&&p.kind==='shell'&&x>W-1?level.east:level.all
  const color={slab:0xc89f74,roof:0xb9a38a,atticRoof:look.cap,shell:look.wall,front:look.wall,bathWall:0xf4f1ea,
   guard:look.trim,parapet:look.wall,attic:look.attic,step:0x956446}[p.kind]??look.wall
  const mesh=box(group,color,x,y,z,p.w*2,h,p.d*2)
  if(p.kind==='slab'||p.kind==='step')mesh.castShadow=false
  // A coloured cap along the top of walls and railings, a cornice under the roof.
  if(p.kind==='parapet'||p.kind==='guard'||p.kind==='attic'&&h<1)box(group,look.trim,x,p.top+.04,z,p.w*2+.04,.08,p.d*2+.04)
  if(p.kind==='roof')box(levels[2].all,look.trim,x,p.bottom-.06,z,p.w*2+.02,.12,p.d*2+.02).castShadow=false
 }
 // Windows on the outer walls: each a pane with a white frame, on both storeys and the 옥탑방.
 private windows(levels:Level[],look:typeof looks[number]){
  const pane=(group:T.Group,x:number,y:number,z:number,along:'x'|'z',out:number,wide=1.2)=>{
   const [w,d]=along==='x'?[wide,.05]:[.05,wide]
   const [ox,oz]=along==='x'?[0,out*.2]:[out*.2,0]
   box(group,glass,x+ox,y,z+oz,w,1.1,d).castShadow=false
   box(group,0xfaf6ee,x+ox,y-.6,z+oz,along==='x'?wide+.16:.12,.08,along==='x'?.12:wide+.16)
   box(group,look.trim,x+ox,y+.6,z+oz,along==='x'?wide+.16:.12,.1,along==='x'?.12:wide+.16)
  }
  for(const [level,floor] of [[0,0],[1,U]] as const){
   const at=floor+1.55
   for(const x of level?[-5.5,-1.5,3,6.6]:[-6,1.5,4.2])pane(levels[level].front,x,at,D,'x',1)
   for(const x of [-5.5,-1.5,3])pane(levels[level].all,x,at,-D,'x',-1)
   for(const z of [-3,2.5])pane(levels[level].all,-W,at,z,'z',-1)
   for(const z of level?[-4.2,-.5]:[-4.2])pane(levels[level].east,W,at,z,'z',1)
  }
  pane(levels[2].all,0,R+1.5,villaAttic.front,'x',1,1.4)
  pane(levels[2].all,villaAttic.left,R+1.5,-4,'z',-1,1)
 }
 // The pieces the 대저택 has none of.
 private newPiece(room:T.Group,kind:string,x:number,y:number,z:number,w:number,d:number){
  if(kind==='shoeRack'){
   box(room,0x8d6a4f,x,y+.45,z,w*2,.9,d*2)
   for(const k of [0,1])box(room,0x6e523d,x,y+.25+k*.35,z+d+.01,w*2-.1,.04,.02)
   for(let k=0;k<3;k++)oval(room,[0xd96b4a,0x3e5a7a,0xe8e1d4][k],x-.45+k*.45,y+.95,z,.12,.07,.2)
  }else if(kind==='plant'){
   cylinder(room,0xb0714f,x,y+.22,z,w*.85,w*.65,.44,14)
   for(let k=0;k<6;k++)oval(room,k%2?0x5f9a5a:0x4d8452,x+Math.cos(k*1.05)*.13,y+.62+(k%3)*.12,z+Math.sin(k*1.05)*.13,.2,.3,.2)
  }else if(kind==='desk'){
   box(room,0xa47a55,x,y+.73,z,w*2,.06,d*2)
   for(const a of [-1,1])box(room,0x7a5a40,x+a*(w-.05),y+.36,z,.06,.72,d*2-.04)
   box(room,0x2f3a44,x-.2,y+.95,z-.1,.5,.36,.03)
   box(room,0x2f3a44,x-.2,y+.78,z-.08,.08,.08,.06)
   box(room,0xe9e2d4,x+.35,y+.77,z+.05,.3,.02,.22)
  }else if(kind==='parasolTable'){
   cylinder(room,0xf4f1ea,x,y+.72,z,w,w,.05,24)
   cylinder(room,0x9aa3a8,x,y+.36,z,.05,.07,.72,10)
   cylinder(room,0x9aa3a8,x,y+1.4,z,.03,.03,1.4,8)
   const top=new T.Mesh(new T.ConeGeometry(1.5,.55,8,1,true),new T.MeshStandardMaterial({color:0xe76f51,side:T.DoubleSide,flatShading:true}))
   top.position.set(x,y+2.25,z);room.add(top)
  }else if(kind==='dryingRack'){
   for(const a of [-1,1])box(room,0xcfd6da,x+a*w,y+.6,z,.04,1.2,d*2)
   for(const h of [.9,1.15])box(room,0xcfd6da,x,y+h,z,w*2,.03,.03)
   for(let k=0;k<4;k++)box(room,[0xf2c14e,0x7cbf8a,0xf6f2ea,0x5c8ccf][k],x-w+.25+k*.45,y+.82,z,.36,.6,.02)
  }
 }
 // Each house's three spaces: asphalt with white lines and the space number.
 private parking(root:T.Group,i:number){
  const home=villaHomes[i]
  home.parking.forEach((p,slot)=>{
   const x=p.x-villaSpots[i].x,z=p.z-villaSpots[i].z
   box(root,0x5f6368,x,.025,z,p.w*2,.05,p.d*2).castShadow=false
   for(const side of [-1,1])box(root,0xf0ede4,x+side*(p.w-.06),.055,z,.1,.01,p.d*2-.1).castShadow=false
   box(root,0xf0ede4,x,.055,z-p.d+.06,p.w*2,.01,.1).castShadow=false
   const number=new T.Mesh(new T.PlaneGeometry(.9,.6),new T.MeshBasicMaterial({map:sign(String(slot+1),'#00000000','#f0ede4',128,84).map,transparent:true,depthWrite:false}))
   number.rotation.x=-Math.PI/2;number.position.set(x,.07,z-p.d+.8);root.add(number)
  })
 }
 // Every frame: doors, switched-on fixtures, and the cut-away of the villa you stand in.
 update(x:number,y:number,z:number,doors:readonly number[],water:readonly boolean[]|undefined,now:number,dt:number,showCutaway:boolean){
  const here=villaAt(x,z,.1),level=villaLevel(y)
  this.villas.forEach((villa,i)=>{
   const inside=showCutaway&&i===here&&y<R+villaSize.attic
   const inAttic=inside&&level===2&&x-villa.root.position.x>villaAttic.left&&x-villa.root.position.x<villaAttic.right&&z-villa.root.position.z<villaAttic.front
   villa.levels.forEach((l,k)=>{
    l.all.visible=!inside||k<=level||k===3&&level===2&&!inAttic
    fadeOccludingWall(l.front,inside&&k===level,x,y,z)
    fadeOccludingWall(l.east,inside&&k===level,x,y,z)
   })
   for(const d of villa.doors){
    d.hinge.rotation.y=T.MathUtils.damp(d.hinge.rotation.y,doors[d.index]?-Math.PI/2:0,10,dt)
    fadeOccludingWall(d.hinge,inside&&villaLevel(d.hinge.parent!.position.y)===level,x,y,z,true)
   }
  })
  this.effects.forEach((effect,i)=>{
   effect.visible=!!water?.[i]
   if(effect.visible)animateFixture(villaFixtures[i].kind,effect,now)
  })
 }
}
