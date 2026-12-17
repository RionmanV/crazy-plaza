import * as T from 'three'
import {box,cylinder,blob} from '../core/shapes'
import {lampGlass} from './DayNight'

// Street furniture shared by the plazas, the city and the park. Every piece is built facing +z
// (yaw 0) at its own origin and turned with `yaw`; `y` lifts it onto a sidewalk.
function place(p:T.Object3D,x:number,y:number,z:number,yaw:number){
 const g=new T.Group();g.position.set(x,y,z);g.rotation.y=yaw;p.add(g);return g
}
export function modernSofa(parent:T.Object3D,x:number,y:number,z:number,yaw:number,w:number,d:number,seats:number,color=0xcebda7){
 const g=place(parent,x,y,z,yaw)
 for(const side of [-1,1])for(const end of [-1,1])box(g,0x45403a,side*(w-.23),.15,end*(d-.13),.13,.3,.14)
 box(g,0x66594c,0,.34,0,w*2-.036,.34,d*2-.044)
 box(g,color,0,.89,-d+.17,w*2-.026,1.05,.31)
 for(const side of [-1,1])box(g,color,side*(w-.14),.69,0,.28,.69,d*2)
 const span=(w*2-.58)/seats
 for(let i=0;i<seats;i++){
  const cx=(i-(seats-1)/2)*span
  box(g,color,cx,.55,.1,span-.045,.23,d*1.45)
  box(g,color,cx,.91,-d+.35,span-.05,.55,.33).rotation.x=-.16
 }
 for(const side of [-1,1]){
  const pillow=box(g,side===-1?0x32726d:0xb87157,side*(w-.53),.97,-d+.48,.46,.42,.18)
  pillow.rotation.z=side*.23;pillow.rotation.x=-.24
 }
 return g
}
export function modernBed(parent:T.Object3D,x:number,y:number,z:number,yaw:number,w:number,d:number,sleepers:number){
 const g=place(parent,x,y,z,yaw)
 box(g,0x634d3d,0,.23,0,w*2,.46,d*2)
 box(g,0x8f755d,0,.91,-d-.04,w*2+.12,1.82,.22)
 box(g,0xf9f0dc,0,.52,0,w*2-.14,.24,d*2-.16)
 box(g,0x426b70,0,.655,.26,w*2-.04,.105,d*1.55)
 box(g,0xb99172,0,.732,d*.7,w*2-.018,.048,.39)
 for(let i=0;i<sleepers;i++){
  const px=(i-(sleepers-1)/2)*w*.93
  box(g,0xfff8eb,px,.714,-d+.37,w*.77,.14,.52)
 }
 return g
}
export function diningChair(parent:T.Object3D,x:number,y:number,z:number,yaw:number){
 const g=place(parent,x,y,z,yaw)
 for(const side of [-1,1])for(const end of [-1,1])box(g,0x443e37,side*.29,.265,end*.28,.085,.53,.085)
 box(g,0xb29173,0,.54,.01,.78,.12,.76)
 box(g,0xa17d5d,0,.875,-.34,.748,.68,.14)
 for(const side of [-1,1])box(g,0x5a4c3e,side*.32,.84,-.34,.055,.69,.15)
 return g
}
// Wooden slats on cast legs, the backrest on the -z side (it faces +z).
export function bench(p:T.Object3D,x:number,y:number,z:number,yaw:number,city=false){
 const g=place(p,x,y,z,yaw),leg=city?0x3c4246:0x49695f,wood=city?0x9c6b47:0xb67f50
 for(const side of [-1,1]){
  box(g,leg,side*.86,.3,.02,.12,.6,.62)
  box(g,leg,side*.86,.78,-.33,.1,.86,.1)
  box(g,leg,side*.86,.62,.02,.14,.06,.7)
 }
 for(let i=0;i<3;i++)box(g,wood,0,.62,-.22+i*.22,2.1,.08,.18)
 for(let i=0;i<2;i++)box(g,wood,0,.98+i*.24,-.36,2.1,.16,.06)
}
// 모닥불 벤치: no backrest — a thick squared-off log plank (bark sides, pale cut ends) on two
// chunky stump legs. Same footprint and seat height as a plaza bench.
export function campBench(p:T.Object3D,x:number,y:number,z:number,yaw:number){
 const g=place(p,x,y,z,yaw)
 for(const side of [-1,1]){
  box(g,0x7a5538,side*.72,.27,0,.42,.54,.46)
  box(g,0xd9b483,side*.72,.545,0,.36,.02,.4)
  box(g,0x6a4a30,side*.72,.05,0,.5,.1,.54)
 }
 box(g,0x8d5f3a,0,.6,0,2.14,.12,.62)
 box(g,0xc48a55,0,.665,0,2.06,.02,.54)
 for(const side of [-1,1])box(g,0xe2c08e,side*1.072,.6,0,.02,.1,.56)
 for(const [sx,sz] of [[-.4,.12],[.3,-.14],[.62,.16]])box(g,0x9d6a42,sx,.677,sz,.22,.01,.04)
}
// A park lamp (lantern on a post) or a street lamp (taller, its arm reaching over the road).
export function lamp(p:T.Object3D,x:number,y:number,z:number,yaw:number,kind:'park'|'street'|'city'='park'){
 const g=place(p,x,y,z,yaw)
 if(kind==='park'){
  cylinder(g,0x3f4a45,0,.12,0,.2,.24,.24,10)
  cylinder(g,0x46524c,0,1.35,0,.07,.1,2.5,8)
  box(g,0x3f4a45,0,2.62,0,.42,.06,.42)
  box(g,lampGlass,0,2.86,0,.3,.42,.3)
  cylinder(g,0x3f4a45,0,3.13,0,.04,.3,.18,4).rotation.y=Math.PI/4
  return
 }
 const tall=kind==='city'?5.6:4.4,reach=kind==='city'?1.8:1.3
 cylinder(g,0x5c6369,0,.18,0,.16,.2,.36,10)
 cylinder(g,0x6b7378,0,tall/2,0,.07,.11,tall,8)
 // The arm leans out over the road (+z) and holds the lamp head.
 box(g,0x6b7378,0,tall-.05,reach/2,.08,.08,reach+.1)
 box(g,0x585f64,0,tall-.12,reach,.34,.14,.62)
 box(g,lampGlass,0,tall-.21,reach,.26,.04,.5)
}
// A street tree in a grate: a straight trunk and a round crown.
export function streetTree(p:T.Object3D,x:number,y:number,z:number,seed:number,big=false){
 const s=big?1.35:1
 box(p,0x3d4244,x,y+.01,z,1.3,.02,1.3)
 cylinder(p,0x7a5a42,x,y+1.2*s,z,.14*s,.2*s,2.4*s,7)
 const greens=[0x6f9e58,0x7aa860,0x5f9150]
 blob(p,greens[seed%3],x,y+3*s,z,1.5*s,1.35*s,1.5*s).rotation.y=seed
 blob(p,greens[(seed+1)%3],x+.5*s,y+3.6*s,z-.3*s,1*s,.9*s,1*s).rotation.y=seed*2
 blob(p,greens[(seed+2)%3],x-.55*s,y+3.4*s,z+.35*s,.95*s,.85*s,.95*s)
}
