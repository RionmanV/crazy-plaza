import * as T from 'three'
import type {CoinThrow} from '../../server/shared/plaza-interactions.mjs'

const gold=new T.MeshStandardMaterial({color:0xffcf51,metalness:.62,roughness:.24,emissive:0x382300})
const edge=new T.MeshStandardMaterial({color:0xffe594,metalness:.5,roughness:.28})
const disk=new T.CylinderGeometry(.125,.125,.045,24)
const rim=new T.TorusGeometry(.089,.012,6,22).rotateX(-Math.PI/2)
const spark=new T.OctahedronGeometry(.05)
const ring=new T.RingGeometry(.9,1,28).rotateX(-Math.PI/2)
const drop=new T.SphereGeometry(.045,8,5)
type Effect={root:T.Group;coin:T.Group;trail:T.Mesh[];splash:T.Mesh[];ripple:T.Mesh;ringMaterial:T.MeshBasicMaterial}

export class FountainCoins {
 private readonly effects=new Map<number,Effect>()
 private version=-1
 private stamp=0
 constructor(private readonly scene:T.Scene){}
 private make(){
  const root=new T.Group(),coin=new T.Group()
  coin.add(new T.Mesh(disk,gold))
  for(const side of [-1,1]){const face=new T.Mesh(rim,edge);face.position.y=side*.024;coin.add(face)}
  root.add(coin)
  const trail=Array.from({length:8},()=>new T.Mesh(spark,edge))
  const splash=Array.from({length:9},()=>new T.Mesh(drop,edge))
  const ringMaterial=new T.MeshBasicMaterial({color:0xfff3b7,transparent:true,depthWrite:false})
  const ripple=new T.Mesh(ring,ringMaterial)
  root.add(...trail,...splash,ripple)
  this.scene.add(root)
  return {root,coin,trail,splash,ripple,ringMaterial}
 }
 update(items:readonly CoinThrow[],version:number,now:number,onToss:(coin:CoinThrow)=>void){
  if(version!==this.version){this.version=version;this.stamp=now}
  const active=new Set<number>()
  for(const event of items){
   const age=(1700-event.left+now-this.stamp)/1000
   if(age>=1.7)continue
   active.add(event.id)
   let effect=this.effects.get(event.id)
   if(!effect){effect=this.make();this.effects.set(event.id,effect);if(age<.45)onToss(event)}
   const {coin,trail,splash,ripple,ringMaterial}=effect
   const radius=Math.hypot(event.x,event.z)||1
   const ux=event.x/radius,uz=event.z/radius
   const start=Math.max(1.5,radius-.45),landing=1.35
   const path=(target:T.Object3D,t:number)=>{
    const r=T.MathUtils.lerp(start,landing,t)
    target.position.set(ux*r,T.MathUtils.lerp(event.y+1.02,.46,t)+Math.sin(t*Math.PI)*1.7,uz*r)
   }
   const flight=Math.max(0,age-.12)/.76
   coin.visible=flight<1
   path(coin,Math.min(1,flight));coin.rotation.set(flight*18,flight*8,flight*10)
   trail.forEach((mark,i)=>{
    const t=flight-(i+1)*.05
    mark.visible=t>0&&t<1&&flight<1.12
    if(mark.visible){path(mark,t);mark.scale.setScalar(1-i*.095)}
   })
   const water=flight-1
   ripple.visible=water>=0
   ripple.position.set(ux*landing,.458,uz*landing)
   ripple.scale.setScalar(.1+water*.75);ringMaterial.opacity=Math.max(0,.9-water*.86)
   splash.forEach((mark,i)=>{
    mark.visible=water>=0&&water<.62
    if(!mark.visible)return
    const a=i*2.399,d=water*(.55+(i%3)*.16)
    mark.position.set(ux*landing+Math.cos(a)*d,.45+Math.sin(water/.62*Math.PI)*(.22+i%3*.075),uz*landing+Math.sin(a)*d)
   })
  }
  for(const [id,effect] of this.effects)if(!active.has(id)){
   this.scene.remove(effect.root);effect.ringMaterial.dispose();this.effects.delete(id)
  }
 }
}
