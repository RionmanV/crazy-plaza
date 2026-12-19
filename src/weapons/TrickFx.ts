import {pickaxeModel} from './Pickaxe'
import * as T from 'three'
import type {TrickEffect} from '../net/Network'

const cube=new T.BoxGeometry(),orb=new T.SphereGeometry(1,12,8)
const disk=new T.CircleGeometry(1,48),ring=new T.RingGeometry(.94,1,48)
const materials=new Map<string,T.MeshBasicMaterial>()
function part(root:T.Group,geometry:T.BufferGeometry,color:number,alpha=1){
 const key=color+'-'+alpha
 let mat=materials.get(key)
 if(!mat){
  mat=new T.MeshBasicMaterial({color,transparent:alpha<1,opacity:alpha,depthWrite:alpha===1,side:T.DoubleSide})
  materials.set(key,mat)
 }
 const mesh=new T.Mesh(geometry,mat);root.add(mesh);return mesh
}
function returning(){
 const root=new T.Group()
 for(const side of [-1,1]){
  const wing=part(root,cube,0xffb234)
  wing.scale.set(.19,.12,.68);wing.position.set(.18*side,0,.18);wing.rotation.y=side*.76
  const tip=part(root,cube,0xff4552)
  tip.scale.set(.2,.13,.15);tip.rotation.y=wing.rotation.y;tip.position.set(.32*side,0,.33)
 }
 return root
}
export function carriedTricks(){
 const pan=new T.Group(),rod=new T.Group(),brush=new T.Group(),umbrella=new T.Group()
 const shaft=(g:T.Group,h:number,r:number,color:number)=>{
  const handle=part(g,new T.CylinderGeometry(r,r,h,10),color)
  handle.position.y=h/2-.12
 }
 shaft(pan,.58,.05,0xbc6330)
 const head=part(pan,new T.CylinderGeometry(.32,.29,.11,24),0x41465b)
 head.rotation.x=Math.PI/2;head.position.y=.7
 const rim=part(pan,ring,0xbfc4cd);rim.position.set(0,.7,.057);rim.scale.setScalar(.32)
 shaft(rod,1.75,.026,0xc97232)
 const reel=part(rod,orb,0xffbf38);reel.scale.setScalar(.11);reel.position.set(.06,.16,0)
 const float=part(rod,orb,0xfb4654);float.scale.set(.065,.1,.065);float.position.set(0,1.63,0)
 shaft(brush,.81,.065,0xaa5232)
 const nib=part(brush,new T.ConeGeometry(.12,.38,10),0x382049);nib.position.y=.87
 const band=part(brush,orb,0xffc340);band.scale.set(.12,.07,.12);band.position.y=.68
 shaft(umbrella,1.38,.027,0x504564)
 umbrella.position.y=.91
 for(let i=0;i<10;i++){
  const wedge=part(umbrella,new T.SphereGeometry(1,4,6,i*Math.PI/5,Math.PI/5,0,Math.PI/2),i%2?0xff557a:0xffedd2)
  wedge.position.y=.94;wedge.scale.set(1.05,.42,1.05)
 }
 const boomerang=returning();boomerang.scale.setScalar(.8);boomerang.rotation.x=Math.PI/2
 const hand=new T.Group()
 hand.position.set(0,-.29,.08);hand.rotation.x=1.1
 const pickaxe=pickaxeModel()
 hand.add(pickaxe,rod,brush,pan,boomerang)
 return {hand,pickaxe,umbrella,pan,rod,brush,boomerang}
}

function build(kind:TrickEffect['kind']){
 if(kind==='boomerang')return returning()
 const g=new T.Group()
 if(kind==='spring'||kind==='swap'){
  const color=kind==='spring'?0x46ffb3:0xc392ff
  part(g,disk,color,.21).rotation.x=-Math.PI/2
  part(g,ring,color,.88).rotation.x=-Math.PI/2
  for(let i=0;i<8;i++){
   const cross=new T.Group();g.add(cross)
   for(const axis of [0,1]){
    const line=part(cross,cube,color)
    line.scale.set(.032,.105,.032);line.rotation.z=axis*Math.PI/2
   }
  }
 }else{
  const ink=kind==='brush'||kind==='ink'
  part(g,cube,ink?kind==='ink'?0xff58c8:0x572478:0xffef99,ink?.75:1)
  part(g,orb,ink?0xbf88ff:0xff5050)
  if(ink)for(let i=0;i<13;i++)part(g,orb,0xef9aff,.85)
 }
 return g
}

export class TrickFx{
 private groups=new Map<number,T.Group>()
 private bags=new Set<number>()
 constructor(private scene:T.Scene,private hitBag:(fx:TrickEffect)=>void){}
 update(list:TrickEffect[],now:number){
  const seen=new Set<number>(),bags=new Set<number>()
  for(const fx of list){
   const {id,kind,x,y,z,tx,tz,left}=fx
   if(kind==='bag'){bags.add(id);if(!this.bags.has(id))this.hitBag(fx);continue}
   seen.add(id)
   let g=this.groups.get(id)
   if(!g){g=build(kind);this.groups.set(id,g);this.scene.add(g)}
   const dx=tx-x,dz=tz-z,d=Math.hypot(dx,dz)
   if(kind==='boomerang'){
    g.position.set(tx,y+.72,tz);g.rotation.y=now*.018
   }else if(kind==='spring'||kind==='swap'){
    const radius=kind==='spring'?4:1.5-left/420
    g.position.set(tx,y+.06,tz);g.scale.setScalar(radius)
    for(let i=2;i<g.children.length;i++){
     const cross=g.children[i],a=i*Math.PI/4+now*.0004
     cross.position.set(.73*Math.sin(a),.05+((now+i*150)%1200)/4000,.73*Math.cos(a))
     cross.rotation.y=now*.002
    }
   }else{
    const ink=kind==='brush'||kind==='ink',burst=kind==='ink'
    g.position.set(x,y+(ink?.06:.78),z);g.rotation.y=Math.atan2(dx,dz)
    const line=g.children[0],end=g.children[1]
    line.position.z=d/2;line.scale.set(ink?2.3:.027,burst?.42:ink?.045:.027,d)
    end.position.z=d;end.scale.setScalar(ink?.18:.11)
    for(let i=2;i<g.children.length;i++){
     const bead=g.children[i],t=1-left/300
     bead.position.set(Math.sin(i*17)*.87,burst?Math.sin(Math.PI*t)*(1+i%3):.07,(i-2)*d/12)
     bead.scale.setScalar(burst?.22:.1+.04*Math.sin(now*.024+i))
    }
   }
  }
  this.bags=bags
  for(const [id,g] of this.groups)if(!seen.has(id)){this.scene.remove(g);this.groups.delete(id)}
 }
}
