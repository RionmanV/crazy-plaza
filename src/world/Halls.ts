import * as T from 'three'
import {box,cylinder,oval} from '../core/shapes'
import {ceilingFixtures,hallFixtures} from './InteriorLighting'
import {Dojo} from './Dojo'
import {hallFinish} from './ShopDetails'
import {buildBuilding} from './Ghost'
import {sign} from '../core/textures'
import {halls,hallAt,hallWall,hallHeight,hallDoorHalf,hallCounter,hallKeeper,villageHomes,type Hall} from '../../server/shared/realty.mjs'
import {Player} from '../character/Player'

// 부동산, 옷가게 and 스킬 가게 (shared/realty.mjs): a little shop each, turned to face its path.
// Painted walls with a trim band, a glass shop window either side of the doorway, the name board
// over the door and a see-through roof (solid to stand on) so you can look in from the camera.
// Inside: a counter across the back with the keeper duck behind it, and each shop's own things:
// house listings on the 부동산's wall, clothes rails and a long mirror in the 옷가게, shelves of
// spell books and glowing orbs in the 스킬 가게 (its keeper, 마법사 오리, wears the wizard set).
// Also 노을 마을's parking spaces: an asphalt pad beside each house with its 번지 painted on.
const glass=new T.MeshStandardMaterial({color:0xcfeaf2,transparent:true,opacity:.35,roughness:.05,metalness:.1,depthWrite:false})
const hex=(c:string)=>new T.Color(c).getHex()
export class Halls{
 private dojos:Dojo[]=[]
 hitBag(x:number,z:number,tx:number,tz:number){for(const d of this.dojos)d.hit(x,z,tx,tz)}
 private keepers:Player[]=[]
 private roofs:T.Mesh[]=[]
 constructor(s:T.Group,scene:T.Scene){
  for(const hall of halls)buildBuilding(scene,{...hall,top:hallHeight+.3},parts=>this.build(parts,scene,hall))
  this.parking(s)
 }
 setViewer(x:number,y:number,z:number,cutaway:boolean){
  const inside=cutaway&&y<hallHeight-.2?hallAt(x,z):-1
  this.roofs.forEach((roof,i)=>roof.visible=i!==inside)
 }
 private build(s:T.Group,scene:T.Scene,hall:Hall){
  const g=new T.Group();g.position.set(hall.x,0,hall.z);g.rotation.y=hall.yaw;s.add(g)
  const see=new T.Group();see.position.set(hall.x,0,hall.z);see.rotation.y=hall.yaw;scene.add(see)
  const {w,d}=hall,t=hallWall,h=hallHeight,wall=hex(hall.wall),trim=hex(hall.trim),roof=hex(hall.roof)
  // (No two faces share a plane: the floor stands a little proud of the paving, the trim bands
  // rise just past the wall tops, the corner posts stop short of the side walls' faces.)
  const floor=box(g,hall.kind==='skills'?0x433b6e:0xf0e5d2,0,.035,0,w*2,.07,d*2);floor.castShadow=false
  box(g,wall,0,h/2,-d+t/2,w*2,h,t)
  for(const side of [-1,1])box(g,wall,side*(w-t/2),h/2,0,t,h,d*2-2*t)
  // The front: wall either side of the doorway with a shop window in each, the band over the door.
  const part=(w-hallDoorHalf)/2
  for(const side of [-1,1]){
   const cx=side*(hallDoorHalf+part)
   box(g,wall,cx,.45,d-t/2,part*2,.9,t)
   box(g,wall,cx,(2.6+h)/2,d-t/2,part*2,h-2.6,t)
   const pane=box(see,glass,cx,1.75,d-t/2,part*2-.1,1.7,.05);pane.castShadow=false;pane.receiveShadow=false
   for(const px of [hallDoorHalf+.08,w-.09])box(g,trim,side*px,h/2,d-t/2,.16,h-.01,t+.06)
   box(g,trim,cx,.92,d-t/2+.02,part*2,.08,t+.14)
  }
  box(g,wall,0,(2.7+h)/2,d-t/2,hallDoorHalf*2,h-2.7,t)
  box(g,trim,0,2.74,d-t/2,hallDoorHalf*2+.2,.12,t+.1)
  for(const side of [-1,1]){box(g,trim,0,h-.115,side*(d-t/2),w*2+.06,.25,t+.06);box(g,trim,side*(w-t/2),h-.11,0,t+.08,.26,d*2+.08)}
  // The name board over the doorway, and a striped awning across the front.
  const board=new T.Mesh(new T.PlaneGeometry(3.2,.78),sign(hall.label,hall.trim,'#fff6dc',640,156))
  board.position.set(0,3.34,d+.065);g.add(board)
  if(hall.kind==='dojo'){
   for(let i=0;i<3;i++)box(g,i===1?0xa26034:roof,0,3.84+i*.16,d+.46-i*.14,6.6-i*.45,.16,1.44-i*.14)
  }else for(let i=0;i<8;i++){
   const stripe=box(g,i%2?0xfff6e6:roof,-w+(i+.5)*w/4,2.98,d+.55,w/4,.07,1.05)
   stripe.rotation.x=.28;stripe.castShadow=false
  }
  const lid=box(see,roof,0,h+.18,0,w*2+.4,.12,d*2+.4)
  lid.castShadow=false;this.roofs.push(lid)
  for(const side of [-1,1]){box(g,roof,0,h+.14,side*(d+.12),w*2+.5,.28,.26);box(g,roof,side*(w+.12),h+.14,0,.26,.28,d*2+.5)}
  // The counter and the keeper.
  const c=hallCounter(hall)
  box(g,trim,c.x,c.top/2,c.z,c.w*2,c.top,c.d*2)
  box(g,0xf7efe0,c.x,c.top+.03,c.z,c.w*2+.12,.06,c.d*2+.12)
  ceilingFixtures(g,hallFixtures(hall))
  if(hall.kind==='dojo'){this.dojos.push(new Dojo(g,see,hall));this.keeper(scene,hall);return}
  hallFinish(g,hall)
  this.keeper(scene,hall)
  if(hall.kind==='realty')this.realty(g,hall)
  else if(hall.kind==='apparel')this.apparel(g,see,hall)
  else this.skills(g,hall)
 }
 private keeper(scene:T.Scene,hall:Hall){
  const duck=new Player({animal:hall.kind==='dojo'?'bear':'duck',color:hall.keeper.color})
  const at=hallKeeper(hall)
  if(hall.kind==='dojo')duck.root.scale.multiplyScalar(1.2)
  duck.root.position.set(at.x,0,at.z);duck.root.rotation.y=hall.yaw
  if(hall.keeper.clothing)duck.setClothing({hat:hall.keeper.clothing.hat??null,top:hall.keeper.clothing.top??null,face:null,neck:null})
  duck.root.userData.ghostActor=true;scene.add(duck.root);this.keepers.push(duck)
  const label=new T.Sprite(new T.SpriteMaterial({map:(sign(hall.keeper.name,'#3c5a48','#fff3d6',256,64).map as T.Texture),depthTest:true}))
  label.scale.set(1.6,.4,1);label.position.set(0,2.05/.8+(hall.keeper.clothing?.hat?.45:0),0);label.renderOrder=3;duck.root.add(label)
 }
 // 매물 boards on the back wall: little houses on cards, and a potted plant in each corner.
 private realty(g:T.Group,hall:Hall){
  const {w,d}=hall
  for(let i=0;i<5;i++){
   const x=-w+1.4+i*(w*2-2.8)/4
   box(g,0x886243,x,2.25,-d+hallWall+.012,1.12,.92,.023)
   box(g,0xfff7e6,x,2.25,-d+hallWall+.03,1,.8,.04)
   box(g,0xd77a5a,x,2.3,-d+hallWall+.094,.42,.26,.03)
   const peak=box(g,0x8c4a3a,x,2.5,-d+hallWall+.068,.36,.36,.03);peak.rotation.z=Math.PI/4
   box(g,0x6f8f5a,x,1.98,-d+hallWall+.06,.8,.06,.03)
  }
  const plate=new T.Mesh(new T.PlaneGeometry(1.6,.3),sign('부동산 오리 · E로 집 계약','#7c5a3c','#fff6dc',512,96))
  const c=hallCounter(hall);plate.position.set(0,.6,c.z+c.d+.02);g.add(plate)
  for(const side of [-1,1]){cylinder(g,0x9a6a48,side*(w-.6),.25,-d+.7,.28,.22,.5,12);oval(g,0x5f9a5a,side*(w-.6),.85,-d+.7,.42,.5,.42)}
 }
 // Clothes rails along both side walls (hangers in many colours), a long mirror on the back wall
 // and a round fitting rug in the middle.
 private apparel(g:T.Group,see:T.Group,hall:Hall){
  const {w,d}=hall,colors=[0xd96b8a,0x5c8ccf,0xf2c14e,0x7cbf8a,0xa77bd1,0xf08a5d,0x3e5a7a,0xe8e1d4]
  for(const side of [-1,1]){
   const x=side*(w-.75)
   box(g,0xa97955,x,.16,-.2,.78,.2,d*1.36)
   box(g,0xf0cf9d,x,.28,-.2,.83,.06,d*1.36)
   box(g,0x8a8f98,x,1.75,-.2,.05,.05,d*1.3)
   for(const end of [-1,1])box(g,0x8a8f98,x,.88,-.2+end*d*.65,.05,1.75,.05)
   for(let i=0;i<7;i++){
    const z=-.2-d*.55+i*d*1.1/6
    const color=colors[(i+(side>0?3:0))%colors.length]
    box(g,0xbb955c,x,1.66,z,.04,.23,.04)
    box(g,color,x,1.12,z,.14,.86,.46).castShadow=false
    for(const s of [-1,1]){
     box(g,0xd2a965,x,1.56,z+s*.15,.05,.044,.35).rotation.x=s*.46
     box(g,color,x,1.36,z+s*.268,.145,.32,.16).rotation.x=-s*.42
    }
    box(g,0xffefdc,x,1.54,z,.162,.064,.18)
    box(g,0xffefdc,x-side*.076,.755,z,.015,.05,.42)
   }
  }
  const frame=box(g,0xb08a5a,-w*.45,1.6,-d+hallWall+.04,1.1,2.4,.06);frame.castShadow=false
  const mirror=new T.Mesh(new T.PlaneGeometry(.9,2.2),new T.MeshStandardMaterial({color:0xdfeef4,metalness:.9,roughness:.08}))
  mirror.position.set(-w*.45,1.6,-d+hallWall+.08);g.add(mirror)
  const plate=new T.Mesh(new T.PlaneGeometry(1.6,.3),sign('옷가게 오리 · E로 옷 구경','#9b4f6c','#fff6dc',512,96))
  const c=hallCounter(hall);plate.position.set(0,.6,c.z+c.d+.02);g.add(plate)
  void see
 }
 // Shelves of spell books along the side walls, glowing orbs on the counter and a star rug.
 private skills(g:T.Group,hall:Hall){
  const {w,d}=hall,books=[0x8e3b46,0x2f5d8a,0x3f7a4f,0x7a5a2f,0x5b3f8a]
  for(const side of [-1,1]){
   const x=side*(w-.45)
   box(g,0x49374c,side*(w-.3),1.44,-.3,.07,2.84,d*1.24)
   for(const end of [-1,1])box(g,0x775040,x-side*.18,1.44,-.3+end*d*.62,.71,2.88,.1)
   for(let j=0;j<5;j++){
    box(g,0x885941,x-side*.18,.19+j*.66,-.3,.74,.088,d*1.25)
    box(g,0xd1a360,x-side*.56,.19+j*.66,-.3,.035,.047,d*1.22)
   }
   for(let shelf=0;shelf<4;shelf++)for(let i=0;i<19;i++){
    const z=-.3-d*.55+i*d*1.1/18,y=.24+shelf*.66,height=.39+((i*7+shelf)%4)*.052
    if((i+3*shelf)%8===0){
     oval(g,0x79bdab,x-side*.18,y+.17,z,.14,.17,.13)
     cylinder(g,0xd4ae67,x-side*.18,y+.36,z,.07,.07,.13,8)
    }else{
     box(g,books[(i+shelf)%books.length],x-side*.18,y+height/2,z,.38,height,.218).castShadow=false
     box(g,0xe9c77f,x-side*.38,y+height*.74,z,.023,.04,.185).castShadow=false
    }
   }
  }
  const c=hallCounter(hall)
  const glow=new T.MeshStandardMaterial({color:0x9fd8ff,emissive:0x5fb8ff,emissiveIntensity:.9,roughness:.2})
  const pink=new T.MeshStandardMaterial({color:0xf2b8ff,emissive:0xc06cff,emissiveIntensity:.9,roughness:.2})
  for(const [x,m] of [[-1.1,glow],[1.1,pink]] as const){cylinder(g,0x3a2e5a,x,c.top+.08,c.z,.16,.2,.12,12);oval(g,m,x,c.top+.34,c.z,.22,.22,.22)}
  const plate=new T.Mesh(new T.PlaneGeometry(1.6,.3),sign('마법사 오리 · E로 스킬 배우기','#4b3f86','#fff6dc',512,96))
  plate.position.set(0,.6,c.z+c.d+.02);g.add(plate)
 }
 // 노을 마을's parking spaces: an asphalt pad with white side lines and the 번지 painted at the head.
 private parking(s:T.Group){
  for(const home of villageHomes){
   const p=home.parking
   box(s,0x5f6368,p.x,.025,p.z,p.w*2,.05,p.d*2).castShadow=false
   for(const side of [-1,1])box(s,0xf0ede4,p.x+side*(p.w-.06),.055,p.z,.1,.01,p.d*2-.1).castShadow=false
   box(s,0xf0ede4,p.x,.055,p.z-p.d+.06,p.w*2,.01,.1).castShadow=false
   const number=new T.Mesh(new T.PlaneGeometry(1.6,.8),new T.MeshBasicMaterial({map:sign(home.number+'번지','#00000000','#f0ede4',256,128).map,transparent:true,depthWrite:false}))
   number.rotation.x=-Math.PI/2;number.position.set(p.x,.07,p.z-p.d+.9);s.add(number)
  }
 }
 update(dt:number){for(const d of this.dojos)d.update(dt);for(const k of this.keepers)k.animate(dt,false)}
}
