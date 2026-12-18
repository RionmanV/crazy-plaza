import * as T from 'three'
import {normalizeAppearance} from '../../server/shared/characters.mjs'
import {buildAvatar,avatarArmParts} from '../character/AvatarModel'
import {robotDuckKit} from '../character/RobotDuckKit'
import {createWearMounts,setWearMeshes} from '../character/ApparelModel'
import type {PlayerSnapshot} from '../net/Network'

export const paint=(color:number)=>new T.MeshStandardMaterial({color,roughness:.5})
export function piece(parent:T.Object3D,g:T.BufferGeometry,m:T.Material,x=0,y=0,z=0){
 const p=new T.Mesh(g,m);p.position.set(x,y,z);parent.add(p);return p
}
export function disc(parent:T.Object3D,r:number,h:number,y:number,color:number,ratio=1){
 const p=piece(parent,new T.CylinderGeometry(r,r,h,80),paint(color),0,y)
 p.scale.z=ratio;return p
}
export function ring(parent:T.Object3D,r:number,t:number,y:number,color:number,ratio=1){
 const p=piece(parent,new T.TorusGeometry(r,t,8,96),paint(color),0,y)
 p.rotation.x=-Math.PI/2;p.scale.y=ratio;return p
}

export function character(snapshot?:PlayerSnapshot){
 const root=new T.Group(),body=new T.Group(),face=new T.Group(),arms=[new T.Group(),new T.Group()] as const
 const look=normalizeAppearance(snapshot?.appearance),wear=createWearMounts(),robot=snapshot?.npc==='aiduck'
 const feet=buildAvatar(body,face,arms,look,wear)
 setWearMeshes(wear,snapshot?.clothing)
 if(robot)robotDuckKit(body,face)
 root.add(body);body.scale.setScalar(1.24);body.position.y=-.68
 for(const f of feet)f.visible=false
 const cuff=robot?new T.Mesh(new T.CylinderGeometry(.185,.185,.115,18),paint(0x75ceff)):null
 if(cuff){
  for(const arm of arms){
   const {upper,palm}=avatarArmParts(arm)
   upper.material=paint(0xeff8ff);palm.material=paint(0xc6e7ff)
   const band=cuff.clone();band.position.y=-.24;arm.add(band)
  }
 }
 // The head follows the torso. Only a small nod and a glance toward the
 // active hand are needed; nobody twists their neck to face the camera.
 const up=new T.Vector3(0,1,0),grip=new T.Vector3(),direction=new T.Vector3()
 const mallet=new T.Group(),shaft=paint(0xb96828),red=paint(0xde523e),brass=paint(0xffc855)
 const handle=piece(mallet,new T.CylinderGeometry(.052,.066,1,12),shaft)
 const tip=new T.Group();mallet.add(tip)
 const knob=piece(tip,new T.SphereGeometry(.205,20,12),red)
 knob.scale.y=1.16
 piece(tip,new T.CylinderGeometry(.21,.21,.062,20),brass)
 root.add(mallet)
 function pose(x:number,z:number,reach:number,lift:number,throwing=false){
  root.rotation.y=Math.atan2(-x,-z);root.position.set(x,0,z)
  face.rotation.set(-.5+.18*reach,.08+.16*reach,0,'YXZ')
  face.position.z=.045+.04*reach
  body.position.z=reach*.22
  body.rotation.x=.045+.1*reach
  for(let i=0;i<2;i++){
   const arm=arms[i],side=i?-1:1
   arm.position.set(side*.365,.76,.11)
   arm.rotation.set(-1.19-(i?0:reach*.31+lift),0,side*.22,'XYZ')
  }
  // Work in seat coordinates, so the tool stays in the palm at every angle.
  const hand=avatarArmParts(arms[0]).palm
  grip.copy(hand.position);arms[0].localToWorld(grip);root.worldToLocal(grip)
  mallet.visible=!throwing&&reach>0
  if(mallet.visible){
   const distance=Math.hypot(x,z)
   direction.set(-grip.x,.91-grip.y,distance-grip.z)
   const length=direction.length()
   direction.normalize().applyAxisAngle(up,.63*(1-reach))
   direction.y+=2.7*(1-reach);direction.normalize()
   mallet.position.copy(grip);mallet.quaternion.setFromUnitVectors(up,direction)
   // Raise the mallet from its resting position before bringing it down.
   const span=length
   handle.scale.y=span+.17;handle.position.y=(span-.17)/2
   tip.position.y=span
   mallet.scale.setScalar(Math.min(1,reach*8))
  }
  return grip
 }
 return {root,pose}
}
