import * as T from 'three'
import {box,cylinder,blob} from '../core/shapes'

// Street furniture shared by the plazas, the city and the park. Every piece is built facing +z
// (yaw 0) at its own origin and turned with `yaw`; `y` lifts it onto a sidewalk.
function place(p:T.Object3D,x:number,y:number,z:number,yaw:number){
 const g=new T.Group();g.position.set(x,y,z);g.rotation.y=yaw;p.add(g);return g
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
// A park lamp (lantern on a post) or a street lamp (taller, its arm reaching over the road).
export function lamp(p:T.Object3D,x:number,y:number,z:number,yaw:number,kind:'park'|'street'|'city'='park'){
 const g=place(p,x,y,z,yaw)
 if(kind==='park'){
  cylinder(g,0x3f4a45,0,.12,0,.2,.24,.24,10)
  cylinder(g,0x46524c,0,1.35,0,.07,.1,2.5,8)
  box(g,0x3f4a45,0,2.62,0,.42,.06,.42)
  box(g,0xfff0c4,0,2.86,0,.3,.42,.3)
  cylinder(g,0x3f4a45,0,3.13,0,.04,.3,.18,4).rotation.y=Math.PI/4
  return
 }
 const tall=kind==='city'?5.6:4.4,reach=kind==='city'?1.8:1.3
 cylinder(g,0x5c6369,0,.18,0,.16,.2,.36,10)
 cylinder(g,0x6b7378,0,tall/2,0,.07,.11,tall,8)
 // The arm leans out over the road (+z) and holds the lamp head.
 box(g,0x6b7378,0,tall-.05,reach/2,.08,.08,reach+.1)
 box(g,0x585f64,0,tall-.12,reach,.34,.14,.62)
 box(g,0xfff3cf,0,tall-.21,reach,.26,.04,.5)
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
