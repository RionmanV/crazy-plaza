import * as T from 'three'
import {box,cylinder,oval,textured,material,cutaway,type See} from '../core/shapes'
import {sign} from '../core/textures'
import {registerBuilding} from './Ghost'
import {shops,shopAt,shopWalls,shopKinds,shopWall,shopHeight,shopDoorHalf,octagonSide,shopPoint,type Shop} from '../../server/shared/shops.mjs'
import {Player} from '../character/Player'
import {woodHammerModel} from '../weapons/HammerModel'
import {shopFinish} from './ShopDetails'
import {merge} from './merge'
import {ceilingFixtures,shopCutBase,shopFixtures} from './InteriorLighting'

// The walk-in shops (see shops.mjs for where they stand and what they sell). Each kind has its
// own fixed look so it reads as that shop wherever it is built:
//  오리 상점: white walls with a teal band, flat teal roof, teal-and-white striped awning, gold coin
//  캡슐 뽑기점: pink octagon with a white stripe, lilac dome, a giant yellow-and-white capsule on top
// Walls are drawn with the cutaway material, like the city buildings: from inside you look into
// the room from above (the roof and the walls on the camera's side are cut away).
const S:See='cut'
const mart={wall:0xfbf6ea,band:0x2f9c95,roof:0x267f79,trim:0xffffff,awning:[0x2f9c95,0xfbf6ea],coin:0xf2c14e,floor:0xeef3ef}
const gacha={wall:0xf3a6bd,stripe:0xffffff,dome:0xc7b3f0,capTop:0xffd447,capBottom:0xfdfbf5,band:0xe2577f,floor:0xfde7ef}
const glass=new T.MeshStandardMaterial({color:0xbfe6f2,transparent:true,opacity:.45,roughness:.1,metalness:.1})
const ballColors=[0xff6b8b,0x5cc8f0,0xffd447,0x8ee07a,0xb48cf0]

export class Shops{
 private merchants:Player[]=[]
 constructor(scene:T.Scene){
  const root=new T.Group()
  shops.forEach((shop,i)=>{
   const start=this.merchants.length
   // Built in the shop's own frame and turned half round (see shops.mjs).
   const g=new T.Group();g.position.set(shop.x,0,shop.z);g.rotation.y=Math.PI;g.userData.cutId=shopCutBase+i;root.add(g)
   if(shop.kind==='gacha')this.gacha(g,shop);else this.mart(g,shop)
   this.counter(g,shop)
   shopFinish(g,shop)
   ceilingFixtures(g,shopFixtures(shop))
   // The merchant: a duck in the shop's colours behind the counter, facing the door.
   const merchant=new Player({animal:'duck',color:shop.kind==='gacha'?2:1})
   const [mx,mz]=shopPoint(shop,shop.merchant.x,shop.merchant.z);merchant.root.position.set(mx,0,mz)
   scene.add(merchant.root);this.merchants.push(merchant)
   const label=new T.Sprite(new T.SpriteMaterial({map:(sign(shopKinds[shop.kind].merchant,'#3c5a48','#fff3d6',256,64).map as T.Texture),depthTest:true}))
   label.scale.set(1.6,.4,1);label.position.set(0,2.05/.8,0);label.renderOrder=3;merchant.root.add(label)
   const actors=this.merchants.slice(start).map(m=>m.root)
   for(const actor of actors)actor.userData.ghostActor=true
   registerBuilding(actors,{cutId:shopCutBase+i,x:shop.x,z:shop.z,w:shop.w??shop.r!,d:shop.d??shop.r!,yaw:0,
    top:shopHeight+4,floors:[0,shopHeight],inside:(x,_,z)=>shopAt(x,z)===i})
  })
  scene.add(merge(root,30,true))
 }
 // Walls with a band of colour higher up: the same box drawn as two stacked pieces.
 private wallBoxes(g:T.Group,shop:Shop,lower:number,upper:number,split:number){
  for(const w of shopWalls(shop)){
   const yaw=w.yaw??0
   if(shop.kind==='mart'&&w.z<0){
    box(g,material(lower,S),w.x,.335,w.z,w.w*2,.67,w.d*2)
    box(g,material(lower,S),w.x,2.15,w.z,w.w*2,.3,w.d*2)
    for(const s of [-1,1])box(g,material(lower,S),w.x+s*(w.w-.125),1.335,w.z,.25,1.33,w.d*2)
   }else box(g,material(lower,S),w.x,split/2,w.z,w.w*2,split,w.d*2).rotation.y=yaw
   box(g,material(upper,S),w.x,(split+shopHeight)/2,w.z,w.w*2,shopHeight-split,w.d*2).rotation.y=yaw
  }
 }
 private mart(g:T.Group,shop:Shop){
  const w=shop.w!,d=shop.d!,t=shopWall
  const floor=textured(g,'tile',0,.03,0,w*2-t*2,.06,d*2-t*2,{color:mart.floor,see:S});floor.userData.floor=true;floor.castShadow=false
  this.wallBoxes(g,shop,mart.wall,mart.band,2.3)
  // Over the doorway: a lintel in the band colour, and door posts.
  box(g,material(mart.band,S),0,(2.45+shopHeight)/2,-d+t/2,shopDoorHalf*2,shopHeight-2.45,t)
  for(const s of [-1,1])box(g,material(mart.trim,S),s*(shopDoorHalf+.06),1.25,-d-.02,.12,2.5,.08)
  // Shop windows either side of the door.
  for(const s of [-1,1]){
   const cx=s*(w+shopDoorHalf)/2
   box(g,cutaway(glass.clone()),cx,1.335,-d+t/2,w-shopDoorHalf-.46,1.35,.04).castShadow=false
   for(const dx of [-1,0,1])box(g,material(mart.trim,S),cx+dx*(w-shopDoorHalf-.5)/2,1.34,-d+t/2,.072,1.41,t+.04)
   box(g,material(mart.band,S),cx,2,-d+t/2,w-shopDoorHalf-.36,.095,t+.05)
   box(g,material(mart.trim,S),s*(w+shopDoorHalf)/2,.66,-d-.1,w-shopDoorHalf-.3,.1,.16)
  }
  // The striped awning along the front.
  const slats=Math.round(w*2),slat=w*2/slats
  for(let k=0;k<slats;k++){
   const piece=box(g,material(mart.awning[k%2],S),-w+slat*(k+.5),2.5,-d-.66,slat,.06,1.2);piece.rotation.x=-.32
  }
  box(g,material(mart.band,S),0,2.27,-d-1.12,w*2,.14,.06)
  // Flat roof with a white rim, just above the walls (so a cut-away roof leaves no lid).
  box(g,material(mart.roof,S),0,shopHeight+.18,0,w*2+.3,.24,d*2+.3)
  box(g,material(mart.trim,S),0,shopHeight+.36,-d-.12,w*2+.3,.12,.08)
  // The sign on the roof: name board with the gold coin beside it.
  const board=new T.Mesh(new T.PlaneGeometry(4.6,1),cutaway(sign(shopKinds.mart.name,'#2f9c95','#fffaf0',512,112)))
  board.position.set(.5,shopHeight+.95,-d+.25);board.rotation.y=Math.PI;g.add(board)
  box(g,material(mart.trim,S),.5,shopHeight+.95,-d+.32,4.8,1.15,.1)
  const coin=cylinder(g,material(mart.coin,S),-2.4,shopHeight+.95,-d+.25,.62,.62,.14,24);coin.rotation.x=Math.PI/2
  const mark=cylinder(g,material(0xd9a531,S),-2.4,shopHeight+.95,-d+.17,.36,.36,.04,20);mark.rotation.x=Math.PI/2
  for(const s of [-1,1])box(g,material(mart.band,S),.5+s*2.2,shopHeight+.45,-d+.32,.12,.5,.12)
  for(const side of [-1,1]){
   const px=side*2.94
   box(g,material(mart.roof,S),px,1.58,d-t-.055,1.34,1.17,.09)
   box(g,material(0xffefcb,S),px,1.58,d-t-.106,1.2,1.03,.03)
   box(g,material(mart.band,S),px,1.22,d-t-.13,.85,.07,.03)
   if(side===1){
    box(g,material(0x996341,S),px,1.59,d-t-.14,.105,.64,.06).rotation.z=-.65
    box(g,material(0xda823a,S),px+.16,1.79,d-t-.16,.55,.26,.09).rotation.z=-.65
   }else{
    box(g,material(mart.band,S),px,1.59,d-t-.14,.46,.41,.06)
    box(g,material(mart.band,S),px,1.89,d-t-.14,.28,.2,.06)
    box(g,material(mart.coin,S),px,1.64,d-t-.18,.54,.1,.04)
    box(g,material(mart.coin,S),px,1.64,d-t-.18,.1,.54,.04)
   }
  }
  // Shelves of colourful goods along both side walls.
  for(const s of [-1,1]){
   const x=s*(w-.64),paint=(c:number)=>material(c,S)
   box(g,paint(0x855638),s*(w-.35),1.11,.2,.08,2.22,3.68)
   for(const end of [-1,1])box(g,paint(0x92623f),x,1.11,.2+end*1.84,.67,2.22,.083)
   for(let row=0;row<=3;row++){
    const y=.25+row*.64
    box(g,paint(0xe4bb82),x,y,.2,.7,.09,3.7)
    box(g,paint(mart.roof),x-s*.36,y,.2,.03,.083,3.68)
    if(row===3)continue
    for(let k=0;k<5;k++){
     const z=-1.21+k*.7,color=paint(ballColors[(k+row+(s>0?2:0))%5])
     if((k+row)%3===0){
      cylinder(g,color,x,y+.21,z,.18,.18,.34,12)
      cylinder(g,paint(0xffefd1),x,y+.425,z,.119,.119,.102,12)
      cylinder(g,paint(0xd7ab50),x,y+.496,z,.13,.13,.05,12)
     }else{
      box(g,color,x,y+.255,z,.39,.42,.47)
      box(g,paint(0xfff6dd),x-s*.201,y+.25,z,.02,.18,.32)
      box(g,paint(mart.roof),x-s*.216,y+.27,z,.014,.045,.21)
     }
    }
   }
  }
 }
 private gacha(g:T.Group,shop:Shop){
  const r=shop.r!,corner=r/Math.cos(Math.PI/8)
  const floor=cylinder(g,material(gacha.floor,S),0,.03,0,corner-.2,corner-.2,.06,8);floor.rotation.y=Math.PI/8;floor.userData.floor=true;floor.castShadow=false
  this.wallBoxes(g,shop,gacha.wall,gacha.wall,2.3)
  // A white stripe round the outside and posts at the corners.
  const side=octagonSide(r)
  for(let k=0;k<8;k++){
   const a=k*Math.PI/4,out=r+.02
   if(k!==4){const band=box(g,material(gacha.stripe,S),Math.sin(a)*out,2.45,Math.cos(a)*out,side*2,.28,.05);band.rotation.y=a}
   const c=a+Math.PI/8
   cylinder(g,material(gacha.stripe,S),Math.sin(c)*corner*.99,shopHeight/2,Math.cos(c)*corner*.99,.16,.16,shopHeight,8)
  }
  box(g,material(gacha.wall,S),0,(2.45+shopHeight)/2,-r+shopWall/2,shopDoorHalf*2,shopHeight-2.45,shopWall)
  box(g,material(gacha.band,S),0,2.42,-r-.03,shopDoorHalf*2+.2,.12,.1)
  // The lilac dome and the giant capsule on top.
  const dome=new T.Mesh(new T.SphereGeometry(corner+.1,24,10,0,Math.PI*2,0,Math.PI/2),material(gacha.dome,S))
  // Starts just above the walls: when the roof is cut away from inside, no rim of it is left.
  dome.position.y=shopHeight+.06;dome.scale.y=.5;dome.castShadow=dome.receiveShadow=true;g.add(dome)
  const capY=shopHeight+.06+(corner+.1)*.5+.75
  const top=new T.Mesh(new T.SphereGeometry(1.05,20,10,0,Math.PI*2,0,Math.PI/2),material(gacha.capTop,S));top.position.y=capY;top.castShadow=true;g.add(top)
  const bottom=new T.Mesh(new T.SphereGeometry(1.05,20,10,0,Math.PI*2,Math.PI/2,Math.PI/2),material(gacha.capBottom,S));bottom.position.y=capY;bottom.castShadow=true;g.add(bottom)
  const ring=new T.Mesh(new T.TorusGeometry(1.06,.07,8,32),material(gacha.band,S));ring.rotation.x=Math.PI/2;ring.position.y=capY;g.add(ring)
  // The sign stands up on the dome above the door, facing straight out of the entrance like the
  // 오리 상점's board (the door is on -z here), lettered on both faces.
  {
   const face=Math.PI,ux=Math.sin(face),uz=Math.cos(face),out=2.5,base=shopHeight+.06+Math.sqrt((corner+.1)**2-out*out)*.5
   const sx=ux*out,sz=uz*out,y=base+.55
   const frame=box(g,material(gacha.stripe,S),sx,y,sz,4.1,1.15,.12);frame.rotation.y=face
   for(const side of [-1,1]){const post=box(g,material(gacha.band,S),sx+Math.cos(face)*side*1.6,base-.05,sz-Math.sin(face)*side*1.6,.14,.5,.14);post.rotation.y=face}
   for(const back of [0,1]){
    const board=new T.Mesh(new T.PlaneGeometry(3.9,.95),cutaway(sign(shopKinds.gacha.name,'#e2577f','#fffaf0',512,112)))
    const k=back?-.065:.065
    board.position.set(sx+ux*k,y,sz+uz*k);board.rotation.y=face+(back?Math.PI:0);g.add(board)
   }
  }
  // Two capsule machines inside: a red stand, a glass globe full of coloured balls.
  for(const [i,[x,z]] of (shop.machines??[]).entries()){
   const accent=i===0?0xe2577f:0x6c66cc
   cylinder(g,material(accent,S),x,.5,z,.5,.58,1,16)
   box(g,material(0xfdfbf5,S),x,.7,z-.52,.32,.22,.06)
   const globe=new T.Mesh(new T.SphereGeometry(.55,16,12),glass);globe.position.set(x,1.5,z);g.add(globe)
   for(let k=0;k<9;k++){const a=k*2.4;oval(g,material(ballColors[k%5],S),x+Math.cos(a)*.28*(k%3?.9:.4),1.25+(k%3)*.16,z+Math.sin(a)*.28*(k%3?.9:.4),.13,.13,.13)}
   cylinder(g,material(0xffd447,S),x,2.07,z,.18,.3,.12,12)
   const plate=new T.Mesh(new T.PlaneGeometry(.79,.26),cutaway(sign(i===0?'왼쪽':'오른쪽',i===0?'#ab375e':'#51449c','#fff6e0',256,72)))
   plate.position.set(x,1.01,z-.54);plate.rotation.y=Math.PI;g.add(plate)
  }
 }
 // The counter across the back: wood with a top in the shop's colour, goods on it.
 private counter(g:T.Group,shop:Shop){
  const c=shop.counter,top=shop.kind==='gacha'?gacha.band:mart.band
  box(g,material(0xc98f5a,S),c.x,.41,c.z,c.w*2,.82,c.d*2)
  box(g,material(top,S),c.x,.85,c.z,c.w*2+.12,.08,c.d*2+.12)
  if(shop.kind==='mart'){
   const h=woodHammerModel()
   h.position.set(c.x+.35,1.05,c.z);h.rotation.set(-Math.PI/2,Math.PI/2,0,'YXZ')
   h.scale.setScalar(.37);g.add(h)
  }else for(let k=0;k<4;k++)oval(g,material(ballColors[k],S),c.x+.17+k*.31,1.02,c.z,.13,.13,.13)
 }
 update(dt:number){for(const merchant of this.merchants)merchant.animate(dt,false)}
}
