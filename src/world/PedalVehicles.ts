import * as T from 'three'
import type {RideMotion} from '../../server/shared/cars.mjs'
import {avatarLegs,fitAvatarLeg,type WearMounts} from '../character/AvatarModel'

const rubber=new T.MeshStandardMaterial({color:0x293039,roughness:.88})
const steel=new T.MeshStandardMaterial({color:0xb8c8ce,metalness:.62,roughness:.31})
const bicyclePaint=new T.MeshStandardMaterial({color:0x54b872,metalness:.3,roughness:.36})
const scooterPaint=new T.MeshStandardMaterial({color:0xf0a449,metalness:.28,roughness:.4})
const red=new T.MeshStandardMaterial({color:0xed5a52})
const white=new T.MeshStandardMaterial({color:0xf7e6a9,emissive:0x423720})
const axis=new T.Vector3(0,1,0)
const delta=new T.Vector3(),hip=new T.Vector3(),foot=new T.Vector3(),stepFoot=new T.Vector3()
const hand=new T.Vector3(),gripOffset=new T.Vector3(),orientation=new T.Quaternion(),inverseRider=new T.Matrix4()
const tau=Math.PI*2
const pedalY=.49,pedalZ=-.15,pedalRadius=.093
type Point=[number,number,number]

function part(parent:T.Object3D,geometry:T.BufferGeometry,material:T.Material,[x,y,z]:Point){
 const mesh=new T.Mesh(geometry,material)
 mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh)
 return mesh
}
function bar(parent:T.Object3D,a:Point,b:Point,radius:number,material:T.Material){
 const length=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])
 const mesh=part(parent,new T.CylinderGeometry(radius,radius,length,10),material,[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2])
 mesh.quaternion.setFromUnitVectors(axis,delta.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize())
 return mesh
}
function box(parent:T.Object3D,size:Point,at:Point,material:T.Material){
 return part(parent,new T.BoxGeometry(...size),material,at)
}

export type PedalRider={feet:T.Mesh[];arms:[T.Group,T.Group];wear:WearMounts;legs:T.Mesh[]}
export type PedalRig={
 kind:'bicycle'|'scooter';root:T.Group;body:T.Group;wheels:T.Group[];wheelRadius:number
 front:T.Group[];steering:T.Object3D;riders:T.Group[];handle:T.Group;crank?:T.Group;pedals:T.Mesh[]
 phase:number;reversePhase:number;push:number;back:number;stand:number;avatar?:PedalRider
}

export function buildPedalVehicle(scene:T.Scene,kind:PedalRig['kind'],at:{x:number;z:number;yaw:number}):PedalRig{
 const bicycle=kind==='bicycle',root=new T.Group(),body=new T.Group(),facing=new T.Group(),handle=new T.Group()
 const radius=bicycle?.36:.19,axle=bicycle?.66:.57
 const paint=bicycle?bicyclePaint:scooterPaint
 root.add(body);body.add(facing);facing.position.z=axle
 handle.position.set(0,bicycle?1.10:.94,bicycle?-.40:-.23);facing.add(handle)
 const grips=bicycle?.32:.29
 bar(handle,[-grips,0,0],[grips,0,0],.029,steel)
 for(const side of [-1,1])bar(handle,[side*(grips-.105),0,0],[side*(grips+.034),0,0],.053,rubber)
 part(handle,new T.SphereGeometry(.049,10,6),white,[0,.045,.06])
 const wheels=[body,facing].map((parent,i)=>{
  const wheel=new T.Group();wheel.position.set(0,radius,i===0?-axle:0);parent.add(wheel)
  const tire=bicycle?.055:.065
  part(wheel,new T.TorusGeometry(radius-tire,tire,10,32).rotateY(Math.PI/2),rubber,[0,0,0])
  part(wheel,new T.TorusGeometry(radius-tire*1.9,.021,8,30).rotateY(Math.PI/2),steel,[0,0,0])
  const count=bicycle?10:5
  for(let j=0;j<count;j++){
   const a=j/count*tau,r=radius-tire*1.7
   bar(wheel,[0,0,0],[0,Math.cos(a)*r,Math.sin(a)*r],bicycle?.009:.015,steel)
  }
  bar(wheel,[-.095,0,0],[.095,0,0],.05,steel)
  return wheel
 })
 for(const side of [-1,1])bar(facing,[side*.085,radius,0],[side*.055,bicycle?.89:.80,-.08],.031,steel)
 bar(facing,[0,bicycle?.86:.74,-.08],[0,handle.position.y,handle.position.z],.042,paint)
 let crank:T.Group|undefined
 const pedals:T.Mesh[]=[]
 if(bicycle){
  const bottom:Point=[0,pedalY,pedalZ],seat:Point=[0,.79,-.33],head:Point=[0,.85,.49],rear:Point=[0,.36,-axle]
  for(const [a,b] of [[bottom,seat],[seat,head],[head,bottom],[seat,rear],[rear,bottom]])bar(body,a,b,.04,paint)
  bar(body,seat,[0,.86,-.36],.034,steel)
  box(body,[.26,.08,.37],[0,.86,-.36],rubber)
  box(body,[.12,.075,.06],[0,.77,-.63],red)
  crank=new T.Group();crank.position.set(...bottom);body.add(crank)
  part(crank,new T.CylinderGeometry(.123,.123,.032,20).rotateZ(Math.PI/2),steel,[.085,0,0])
  for(const side of [-1,1]){
   bar(crank,[side*.12,0,0],[side*.19,pedalRadius*side,0],.022,steel)
   pedals.push(box(crank,[.15,.036,.125],[side*.19,pedalRadius*side,0],rubber))
  }
  bar(body,[.08,.36,-axle],[.08,pedalY,pedalZ],.012,rubber)
 }else{
  box(body,[.40,.095,1.08],[0,.17,-.07],paint)
  box(body,[.365,.022,.87],[0,.226,-.09],rubber)
  for(const z of [-.43,-.24,-.05,.14,.33])box(body,[.31,.01,.019],[0,.241,z],steel)
  bar(body,[0,.18,.40],[0,.53,.53],.072,paint)
  box(body,[.19,.06,.2],[0,.28,-.55],paint)
  box(body,[.095,.045,.045],[0,.26,-.66],red)
 }
 const rider=new T.Group();rider.scale.setScalar(.64);body.add(rider)
 root.position.set(at.x,0,at.z);root.rotation.y=at.yaw;scene.add(root)
 return {kind,root,body,wheels,wheelRadius:radius,front:[facing],steering:new T.Object3D(),riders:[rider],handle,crank,pedals,phase:0,reversePhase:0,push:0,back:0,stand:0}
}

export function pedalLegs(rider:T.Group,material:T.Material){
 return avatarLegs(rider,material)
}

const wrapPhase=(phase:number)=>(phase%1+1)%1
function blendPhase(from:number,to:number,dt:number){
 const difference=(to-from)*tau
 return from+Math.atan2(Math.sin(difference),Math.cos(difference))/tau*(1-Math.exp(-24*dt))
}

// The sole stays at ground height during the push, then lifts on the way back.
function kick(out:T.Vector3,side:number,phase:number,reverse:boolean,bicycle=false){
 const contact=phase<.62
 const travel=contact?phase/.62:(1-phase)/.38
 const lift=contact?0:Math.sin(travel*Math.PI)*.10
 const sweep=reverse?T.MathUtils.lerp(-.29,.055,travel):T.MathUtils.lerp(.005,-.34,travel)
 return out.set(side*(bicycle?.27:.30),.085+lift,sweep)
}

export function posePedalVehicle(rig:PedalRig,motion:RideMotion,dt:number){
 const bicycle=rig.kind==='bicycle',rider=rig.riders[0],avatar=rig.avatar
 rig.phase=blendPhase(rig.phase,motion.cycle??0,dt)
 rig.reversePhase=blendPhase(rig.reversePhase,motion.reverseCycle??0,dt)
 const phase=wrapPhase(rig.phase),reversePhase=wrapPhase(rig.reversePhase),spin=phase*tau
 if(rig.crank)rig.crank.rotation.x=spin
 for(const pedal of rig.pedals)pedal.rotation.x=-spin
 if(!avatar||!rider.visible)return
 rig.push=T.MathUtils.damp(rig.push,motion.pedaling?1:0,15,dt)
 rig.back=T.MathUtils.damp(rig.back,motion.backPushing?1:0,13,dt)
 rig.stand=T.MathUtils.damp(rig.stand,motion.standing?1:0,10,dt)
 const sway=Math.sin(spin)*.036*rig.stand
 const pushing=Math.max(rig.push,rig.back)
 rider.position.set(sway,bicycle?T.MathUtils.lerp(.64+.105*rig.stand,.24,rig.back):.205-.035*pushing,
  bicycle?-.28+.10*rig.stand+.20*rig.back:-.23+.12*pushing)
 rider.rotation.set(bicycle?.43+.11*rig.stand+.04*rig.back:.26+.14*pushing,0,-sway)
 rider.updateMatrix()
 inverseRider.copy(rider.matrix).invert()
 for(const [i,side] of [1,-1].entries()){
  if(bicycle){
   foot.set(side*.19,pedalY+Math.cos(spin)*pedalRadius*side+.066,pedalZ+Math.sin(spin)*pedalRadius*side)
   foot.lerp(kick(stepFoot,side,wrapPhase(reversePhase+i*.5),true,true),rig.back)
  }
  else if(side<0)foot.set(-.10,.30,.05)
  else{
   foot.set(.10,.30,-.20)
   foot.lerp(kick(stepFoot,side,phase,false),rig.push)
   foot.lerp(kick(stepFoot,side,reversePhase,true),rig.back)
  }
  foot.applyMatrix4(inverseRider);avatar.feet[i].position.copy(foot)
  avatar.wear.boots[i].position.copy(foot)
  const leg=avatar.legs[i]
  hip.set(side*.25,.18,.02)
  fitAvatarLeg(leg,hip,foot)
  const arm=avatar.arms[i],reach=bicycle?.32:.29
  hand.set(side*reach,0,0);rig.handle.localToWorld(hand);rider.worldToLocal(hand)
  arm.position.set(side*.49,.77,-.01)
  delta.copy(hand).sub(arm.position)
  const reachDistance=delta.length()
  delta.normalize()
  arm.scale.y=T.MathUtils.clamp(reachDistance/.307,.90,1.14)
  gripOffset.set(side*.074,-.289*arm.scale.y,.068)
  orientation.setFromUnitVectors(gripOffset.normalize(),delta)
  arm.quaternion.copy(orientation)
  arm.position.addScaledVector(delta,T.MathUtils.clamp(reachDistance-.34,0,.06))
 }
}
