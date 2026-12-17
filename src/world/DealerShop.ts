import * as T from 'three'
import {box,cylinder,oval} from '../core/shapes'
import {dealerCeiling} from './InteriorLighting'
import {sign} from '../core/textures'
import {dealerShop,dealerFront,dealerDesk,displayCars,inDealerShop} from '../../server/shared/dealer.mjs'
import {napCarpet,napSpots} from '../../server/shared/nap.mjs'

// 자동차 가게 (shared/dealer.mjs): a big glass showroom. Light stone walls on three sides, a
// polished floor, a glass front either side of a wide doorway with the sign above it, two round
// stages for the cars on show, a desk at the back right for 딜러봇, and a flat roof with a cornice.
const wallColor=0xe9e4da,trim=0x3a4152,floorColor=0xf1efea,accent=0xc23a3a
const glass=new T.MeshStandardMaterial({color:0xbfe6f2,transparent:true,opacity:.25,roughness:.05,metalness:.1,depthWrite:false})
export class DealerShop{
 private readonly roof:T.Mesh
 setViewer(x:number,y:number,z:number,cutaway:boolean){
  this.roof.visible=!cutaway||y>=dealerShop.height-.2||!inDealerShop(x,z)
 }
 constructor(s:T.Group,scene:T.Scene){
  const {x,z,w,d,height,wall,doorHalf}=dealerShop
  const ceiling=new T.Group();ceiling.position.set(x,0,z);s.add(ceiling);dealerCeiling(ceiling)
  const floor=box(s,floorColor,x,.03,z,w*2,.06,d*2);floor.castShadow=false
  for(let i=-5;i<=5;i++){const line=box(s,0xd9d6cf,x+i*2.2,.065,z,.03,.01,d*2);line.castShadow=false}
  // Walls: back and sides, with a dark band along the top.
  box(s,wallColor,x,height/2,z-d,w*2+wall*2,height,wall*2)
  for(const side of [-1,1])box(s,wallColor,x+side*w,height/2,z,wall*2,height,d*2+wall*2)
  box(s,trim,x,height-.25,z-d+wall+.02,w*2,.5,.04)
  // The front: glass either side of the doorway, posts, and the sign band above the door.
  const side=(w-doorHalf)/2
  for(const s2 of [-1,1]){
   const pane=box(scene,glass,x+s2*(doorHalf+side),height/2,dealerFront,side*2,height,.06);pane.castShadow=false;pane.receiveShadow=false
   for(const px of [doorHalf,doorHalf+side,w])box(s,trim,x+s2*px,height/2,dealerFront,.16,height,.18)
  }
  box(s,trim,x,(3.2+height)/2,dealerFront,doorHalf*2,height-3.2,.4)
  const board=new T.Mesh(new T.PlaneGeometry(4.6,1.1),sign('🚗 자동차 가게','#3a4152','#ffe9a8',768,184))
  board.position.set(x,(3.2+height)/2,dealerFront+.22);s.add(board)
  this.roof=box(scene,0xdad4c8,x,height+.18,z,w*2+.4,.12,d*2+.4);this.roof.castShadow=false;this.roof.userData.showOnMap=true
  for(const s2 of [-1,1]){box(s,trim,x,height+.12,z+s2*(d+.1),w*2+.5,.24,.3);box(s,trim,x+s2*(w+.1),height+.12,z,.3,.24,d*2+.5)}
  // Stages under the cars, with a red rim.
  for(const car of displayCars){
   const stage=cylinder(s,0xfafafa,car.x,.08,car.z,2.6,2.6,.1,40);stage.castShadow=false
   cylinder(s,accent,car.x,.05,car.z,2.7,2.7,.06,40).castShadow=false
  }
  const back=z-d+wall
  box(s,trim,x-3,2.57,back+.03,14,1.74,.06)
  for(const row of [-1,0,1])for(let col=0;col<7;col++){
   if((row+col)%2===0)box(s,0xfbf5eb,x-9.5+col*.49,2.57+row*.49,back+.08,.49,.49,.04)
  }
  for(let j=0;j<3;j++)box(s,accent,x-5+j*.82,2.57,back+.08,.53,1.51,.04).rotation.z=-.42
  for(const row of [-1,1])box(s,row>0?0xffffff:accent,x+.36,2.57+row*.22,back+.08,6.1,.21,.05)
  const dx=dealerDesk.x+1.32,dy=dealerDesk.top+.06,dz=dealerDesk.z
  box(s,trim,dx,dy+.028,dz,.58,.055,.32)
  box(s,trim,dx,dy+.21,dz,.11,.42,.08)
  box(s,trim,dx,dy+.47,dz,.88,.5,.075)
  box(s,0x8ec3cb,dx,dy+.47,dz-.04,.79,.41,.015)
  box(s,accent,dx,dy+.48,dz+.04,.19,.06,.014)
  box(s,trim,dx,dy+.022,dz-.31,.68,.044,.18)
  // The desk: a dark counter with a light top and a little name plate.
  box(s,trim,dealerDesk.x,dealerDesk.top/2,dealerDesk.z,dealerDesk.w*2,dealerDesk.top,dealerDesk.d*2)
  box(s,0xf4efe6,dealerDesk.x,dealerDesk.top+.03,dealerDesk.z,dealerDesk.w*2+.1,.06,dealerDesk.d*2+.1)
  const plate=new T.Mesh(new T.PlaneGeometry(1.6,.3),sign('딜러봇 · E로 차 사기','#3a4152','#fff6dc',512,96))
  plate.position.set(dealerDesk.x,.72,dealerDesk.z+dealerDesk.d+.02);s.add(plate)
  // Price boards beside the cars and a couple of plants by the door.
  for(const [px,pz] of [[x-w+.6,z-d+.6],[x+w-.6,z-d+.6],[x-doorHalf-.6,dealerFront-.6],[x+doorHalf+.6,dealerFront-.6]]){
   cylinder(s,0x8a6a4a,px,.25,pz,.28,.22,.5,12)
   cylinder(s,0x563e36,px,.5,pz,.24,.24,.02,12)
   for(let i=0;i<7;i++){
    const a=i*Math.PI*2/7
    const leaf=oval(s,i%2?0x478463:0x75a153,px+.16*Math.sin(a),.84,pz+.16*Math.cos(a),.115,.44,.069)
    leaf.rotation.set(.44+i%2*.21,a,0,'YXZ')
   }
  }
 }
}

// 잠수 카펫 (shared/nap.mjs): a big warm carpet with a fringe and a pillow at each place; a blanket
// appears over whoever lies at a place.
export class NapCarpet{
 private blankets:T.Mesh[]=[]
 constructor(s:T.Group,scene:T.Scene){
  const {x,z,w,d,top}=napCarpet
  const carpet=box(s,0xc4553f,x,top/2,z,w*2,top,d*2);carpet.castShadow=false
  const inner=box(s,0xe08a4f,x,top+.004,z,w*2-.8,.01,d*2-.8);inner.castShadow=false
  const middle=box(s,0xf2c46d,x,top+.008,z,w*2-2.2,.01,d*2-2.2);middle.castShadow=false
  for(let i=0;i<26;i++)for(const s2 of [-1,1]){
   const fringe=box(s,0xf5e2b8,x-w+.25+i*(w*2-.5)/25,.012,z+s2*(d+.12),.06,.02,.24);fringe.castShadow=false
  }
  const blanket=new T.MeshStandardMaterial({color:0x6f8fd8,roughness:.9})
  for(const spot of napSpots){
   const pillow=box(s,0xfff8ec,spot.x,top+.07,spot.z-.78,.62,.14,.36);pillow.castShadow=false
   // A soft rounded lump over the body from the neck down (the head stays out on the pillow).
   const cover=new T.Mesh(new T.SphereGeometry(1,20,12,0,Math.PI*2,0,Math.PI/2),blanket);cover.scale.set(.62,.5,.72);cover.position.set(spot.x,top+.04,spot.z+.26)
   cover.visible=false;cover.castShadow=true;scene.add(cover);this.blankets.push(cover)
  }
 }
 // taken[i]: someone lies at napSpots[i].
 update(taken:readonly boolean[]){this.blankets.forEach((b,i)=>{b.visible=!!taken[i]})}
}
