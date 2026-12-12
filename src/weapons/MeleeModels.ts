import * as T from 'three'
import {cylinder,material} from '../core/shapes'
import {toyHammerModel,woodHammerModel} from './HammerModel'

// Hand-held weapon models, gripped at the origin and pointing down (-y) along the holder's arm.
// Sizes are the ducks' own (Player); robots (NpcModels) scale them down to their hands.

// 칼: a wrapped grip poking out above the hand, a round guard, and a long pale blade with one
// straight bevel and a pointed tip.
export function katanaModel(){
 const k=new T.Group()
 cylinder(k,0x2f2633,0,.16,0,.055,.055,.42,8)                          // grip, poking out above the hand
 for(let i=0;i<3;i++)cylinder(k,0xd9c08a,0,.04+i*.11,0,.06,.06,.025,8)  // grip wraps
 cylinder(k,0xd6a646,0,-.13,0,.15,.15,.04,16)                          // guard (tsuba)
 const blade=new T.Group();blade.position.y=-.15;k.add(blade)
 const outline=new T.Shape()
 outline.moveTo(-.066,0);outline.lineTo(-.06,-1.39);outline.lineTo(.006,-1.63)
 outline.lineTo(.062,-1.37);outline.lineTo(.067,0);outline.closePath()
 const steel=new T.Mesh(new T.ExtrudeGeometry(outline,{depth:.021,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.006,bevelThickness:.006}),material(0xaebfce))
 steel.position.z=-.0105;steel.castShadow=true;blade.add(steel)
 const bevel=new T.Shape()
 bevel.moveTo(-.063,0);bevel.lineTo(-.057,-1.39);bevel.lineTo(.006,-1.63);bevel.lineTo(-.023,-1.37);bevel.lineTo(-.026,0);bevel.closePath()
 for(const side of [-1,1]){
  const shine=new T.Mesh(new T.ShapeGeometry(bevel),material(0xf4fcff))
  shine.position.z=side*.017;shine.scale.x=side;shine.rotation.y=side<0?Math.PI:0;blade.add(shine)
 }
 return k
}

// 경찰봉: a black rubber-gripped stick with a navy ring above the hand, a short side handle
// (like a tonfa's) and a rounded metal end cap.
export function batonModel(){
 const b=new T.Group()
 cylinder(b,0x16181c,0,.13,0,.07,.07,.3,10)                   // grip, poking out above the hand
 for(let i=0;i<4;i++)cylinder(b,0x2a2d33,0,.03+i*.065,0,.076,.076,.02,10) // grip ridges
 cylinder(b,0xc9ccd2,0,.3,0,.075,.06,.05,10)                  // pommel
 cylinder(b,0x2f3f8f,0,-.12,0,.085,.085,.09,12)               // navy ring
 cylinder(b,0x16181c,0,-.62,0,.062,.052,.95,10)               // the stick
 cylinder(b,0x9aa1ab,0,-1.1,0,.06,.06,.04,10)                 // end band
 const cap=new T.Mesh(new T.SphereGeometry(.058,10,8),material(0x16181c));cap.position.y=-1.12;cap.castShadow=true;b.add(cap)
 const handle=cylinder(b,0x16181c,0,-.3,.14,.04,.04,.24,8);handle.rotation.x=Math.PI/2 // side handle
 return b
}

export function baseballBatModel(){
 const bat=new T.Group()
 const profile=[[0,.23],[.076,.23],[.097,.20],[.085,.145],[.05,.11],[.045,-.20],[.073,-.39],[.112,-.66],[.139,-1.09],[.131,-1.28],[.104,-1.35],[0,-1.36]]
 const wood=new T.Mesh(new T.LatheGeometry(profile.reverse().map(([radius,y])=>new T.Vector2(radius,y)),24),material(0xc18449))
 wood.castShadow=true;bat.add(wood)
 cylinder(bat,0x292d37,0,-.017,0,.052,.05,.33,16)
 for(let i=0;i<8;i++)cylinder(bat,i%2?0x555867:0x444553,0,.125-i*.039,0,.054,.054,.013,16)
 cylinder(bat,0xf9cf9a,0,-1.18,0,.14,.141,.026,24)
 cylinder(bat,0x773932,0,-1.22,0,.136,.139,.04,24)
 return bat
}

// The model for a melee weapon (none for fists and the ranged ones).
export function meleeModel(weapon:string):T.Group|null{
 if(weapon==='baton')return batonModel()
 if(weapon==='baseball_bat')return baseballBatModel()
 if(weapon==='katana')return katanaModel()
 if(weapon==='hammer')return woodHammerModel()
 if(weapon==='toy_hammer')return toyHammerModel(new T.Group())
 return null
}
