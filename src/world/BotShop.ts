import * as T from 'three'
import {box,cylinder} from '../core/shapes'
import {sign} from '../core/textures'
import {botShop,shopGlassZ,assistantDesks,duckHomes} from '../../server/shared/botshop.mjs'

// 봇 SHOP (shared/botshop.mjs): a glass display case by the river. Grey walls on three sides,
// a roof and a glass front facing south with a sign above
// it, a round pedestal under each robot, and a name plate for each kind on the kerb.
const wallColor=0x5d6b77,trim=0x2f3d48,floorColor=0xe4e6ea,kerb=0x46525c
const glass=new T.MeshStandardMaterial({color:0xbfe6f2,transparent:true,opacity:.28,roughness:.05,metalness:.1,depthWrite:false})
export class BotShop{
 constructor(s:T.Group,scene:T.Scene){
  const {x,z,w,d,wall,height,glassTop}=botShop
  const floor=box(s,floorColor,x,.03,z,w*2,.06,d*2);floor.castShadow=false
  for(let i=-3;i<=3;i++){const line=box(s,0xcfd3da,x+i*2,.065,z,.04,.01,d*2);line.castShadow=false}
  box(s,wallColor,x,height/2,z-d,w*2+wall*2,height,wall*2)
  for(const side of [-1,1])box(s,wallColor,x+side*w,height/2,z,wall*2,height,d*2+wall*2)
  // A cap along the top of the walls.
  box(s,trim,x,height+.06,z-d,w*2+wall*2+.1,.12,wall*2+.1)
  for(const side of [-1,1])box(s,trim,x+side*w,height+.06,z,wall*2+.1,.12,d*2+wall*2+.1)
  box(s,trim,x,height+.18,z,w*2+wall*2+.14,.16,d*2+wall*2+.14).castShadow=false
  // The front: a low kerb, the glass, posts, and the sign band above.
  box(s,kerb,x,.1,shopGlassZ,w*2+wall*2,.2,.3)
  const pane=box(scene,glass,x,.2+(glassTop-.2)/2,shopGlassZ,w*2,glassTop-.2,.06);pane.castShadow=false;pane.receiveShadow=false
  for(const px of [x-w,x-2,x+w])box(s,trim,px,glassTop/2,shopGlassZ,.12,glassTop,.14)
  box(s,trim,x,(glassTop+height)/2+.03,shopGlassZ,w*2+wall*2,height-glassTop+.06,.26)
  const board=new T.Mesh(new T.PlaneGeometry(5.2,.62),sign('🤖 봇 SHOP','#2f3d48','#9ff3ff',768,96))
  board.position.set(x,(glassTop+height)/2+.03,shopGlassZ+.14);s.add(board)
  // Pedestals, a soft light strip at the back, and the name plates.
  for(const [px,pz] of [...assistantDesks,...duckHomes]){
   const back=z-d+wall,accent=px<x?0x82e2e0:0xffc76d
   box(s,trim,px,1.48,back+.04,1.77,2.54,.08)
   box(s,0x354e60,px,1.5,back+.09,1.6,2.33,.04)
   for(const side of [-1,1]){
    box(s,accent,px+side*.74,1.56,back+.12,.045,1.95,.025)
    box(s,accent,px+side*.61,2.52,back+.12,.29,.045,.025)
   }
   for(let j=-2;j<=2;j++)box(s,j===2?wallColor:accent,px+j*.20,2.25,back+.12,.15,.12,.03)
   const base=cylinder(s,0xd3d8df,px,.09,pz,.55,.6,.06,24);base.castShadow=false
   cylinder(s,0x9ff3ff,px,.125,pz,.5,.5,.01,24).castShadow=false
  }
  box(s,0x9ff3ff,x,height-.25,z-d+wall+.02,w*2-.4,.06,.03)
  const plate=(text:string,px:number,width:number)=>{
   const m=new T.Mesh(new T.PlaneGeometry(width,.26),sign(text,'#2f3d48','#fff6dc',512,96))
   m.position.set(px,.32,shopGlassZ+.16);s.add(m)
  }
  plate('비서봇 · E로 고용',(assistantDesks[0][0]+assistantDesks[2][0])/2,2.6)
  plate('AI 오리 · E로 데려가기',(duckHomes[0][0]+duckHomes[1][0])/2,2.6)
 }
}
