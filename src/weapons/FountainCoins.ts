import * as T from 'three'
import type {CoinThrow} from '../../server/shared/plaza-interactions.mjs'
import {fountainSite} from '../../server/shared/world.mjs'

const gold=new T.MeshStandardMaterial({color:0xffcf51,metalness:.62,roughness:.24,emissive:0x382300})
const edge=new T.MeshStandardMaterial({color:0xffe594,metalness:.5,roughness:.28})
const disk=new T.CylinderGeometry(.125,.125,.045,24)
const rim=new T.TorusGeometry(.089,.012,6,22).rotateX(-Math.PI/2)
const ring=new T.RingGeometry(.9,1,28).rotateX(-Math.PI/2)
const drop=new T.SphereGeometry(.031,8,5)
const waterHeight=.44
type Effect={root:T.Group;coin:T.Group;splash:T.Mesh[];ripple:T.Mesh;water:T.MeshBasicMaterial}

export class FountainCoins {
 private readonly effects=new Map<number,Effect>()
 private version=-1
 private stamp=0
 constructor(private readonly scene:T.Scene){}
 private make(){
  const root=new T.Group(),coin=new T.Group()
  root.position.set(fountainSite.x,0,fountainSite.z)
  coin.add(new T.Mesh(disk,gold))
  for(const side of [-1,1]){const face=new T.Mesh(rim,edge);face.position.y=side*.024;coin.add(face)}
  root.add(coin)
  const water=new T.MeshBasicMaterial({color:0xc8f4ff,transparent:true,depthWrite:false})
  const splash=Array.from({length:3},()=>new T.Mesh(drop,water))
  const ripple=new T.Mesh(ring,water)
  root.add(...splash,ripple)
  this.scene.add(root)
  return {root,coin,splash,ripple,water}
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
   const {coin,splash,ripple,water}=effect
   const x=event.x-fountainSite.x,z=event.z-fountainSite.z,radius=Math.hypot(x,z)||1
   const ux=x/radius,uz=z/radius
   const start=Math.max(1.65,radius-.36),landing=1.42
   const flight=(age-.18)/.66
   const t=T.MathUtils.clamp(flight,0,1),sink=Math.max(0,age-.84)
   const r=T.MathUtils.lerp(start,landing,t)
   coin.visible=flight>=0&&sink<.17
   coin.position.set(ux*r,T.MathUtils.lerp(event.y+1.04,waterHeight,t)+3.8*t*(1-t)-sink*.9,uz*r)
   coin.rotation.set(.45+t*10,t*4,.18+t*2)
   const landed=flight>=1
   ripple.visible=landed&&sink<.56
   ripple.position.set(ux*landing,waterHeight+.009,uz*landing)
   ripple.scale.setScalar(.065+sink*.82);water.opacity=.58*Math.max(0,1-sink/.56)
   splash.forEach((mark,i)=>{
    mark.visible=landed&&sink<.22
    if(!mark.visible)return
    const a=i*2.399,d=sink*(.54+i*.16)
    mark.position.set(ux*landing+Math.cos(a)*d,waterHeight+sink*(1.8+i*.26-9.7*sink),uz*landing+Math.sin(a)*d)
   })
  }
  for(const [id,effect] of this.effects)if(!active.has(id)){
   this.scene.remove(effect.root);effect.water.dispose();this.effects.delete(id)
  }
 }
}
