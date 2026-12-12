import * as T from 'three'
import type {Drop} from '../net/Network'
import {roastColor} from '../../server/shared/marshmallow.mjs'
import {dropLife,dropBlink,throwRelease,throwFlight} from '../../server/shared/cocoa.mjs'
import {buildMug,buildFood} from '../character/CocoaMug'

// 마시멜로 sticks and 코코아 cups lying where someone dropped them (E). They blink for the last
// couple of seconds, like knocked-over furniture, and then they are gone.
const stickGeometry=new T.CylinderGeometry(.016,.016,.55,6).rotateX(Math.PI/2)
const puffGeometry=new T.BoxGeometry(.2,.23,.2)
const puddleGeometry=new T.CircleGeometry(1,20).rotateX(-Math.PI/2)
const stickPaint=new T.MeshStandardMaterial({color:0x9b7a55,roughness:1})
const puddlePaint=new T.MeshStandardMaterial({color:0x4a2a1b,roughness:.25,transparent:true,opacity:.85,depthWrite:false})
type Shown={group:T.Group;thing:T.Group;hand:T.Vector3;puddle?:T.Mesh;spill:number;spin:number;born:number;puff?:T.MeshStandardMaterial}

export class Drops{
 private readonly shown=new Map<number,Shown>()
 constructor(private readonly scene:T.Scene){}
 private build(drop:Drop):Shown{
  const group=new T.Group();group.position.set(drop.x,drop.y,drop.z);group.rotation.y=drop.yaw
  // thing: the object itself, which tumbles through the air and settles at rest in place.
  const thing=new T.Group();group.add(thing)
  // Where the toss starts, in the drop's own frame (it lies along +z from the thrower): the hand.
  const hand=new T.Vector3(.2,1.05+(drop.lift??0),-Math.max(0,(drop.toss??1.3)-.45))
  if(drop.kind==='cocoa'&&drop.treat){
   // 햄버거·치킨·츄러스: the food itself (held twice the model's size, so it lies that size too), no puddle.
   const food=buildFood(drop.treat);food.scale.setScalar(2);food.visible=true
   // 치킨 and 츄러스 stand up in the hand: on the ground they lie on their side, centred on the spot.
   if(drop.treat==='churros'){food.rotation.z=Math.PI/2;food.position.set(.44,.07,0)}
   else if(drop.treat==='chicken'){food.rotation.z=Math.PI/2;food.position.set(.3,.15,0)}
   thing.add(food)
   this.scene.add(group);return {group,thing,hand,spill:0,spin:2.5,born:0}
  }
  if(drop.kind==='cocoa'){
   // The mug on its side with cocoa spilled in front of it.
   const mug=buildMug(false);mug.liquid.visible=false
   mug.group.rotation.set(0,0,Math.PI/2);mug.group.position.set(.1,.095,0);thing.add(mug.group)
   const puddle=new T.Mesh(puddleGeometry,puddlePaint);puddle.position.set(-.18,.012,.04);group.add(puddle)
   this.scene.add(group);return {group,thing,hand,puddle,spill:drop.full?1:.68,spin:3,born:0}
  }
  const puff=new T.MeshStandardMaterial({color:roastColor(drop.roast),roughness:.95})
  const stick=new T.Mesh(stickGeometry,stickPaint);stick.position.y=.02;stick.castShadow=true
  const blob=new T.Mesh(puffGeometry,puff);blob.position.set(0,.11,.33);blob.rotation.y=.4;blob.castShadow=true
  thing.add(stick,blob);thing.rotation.y=.6
  this.scene.add(group);return {group,thing,hand,spill:0,spin:4,born:0,puff}
 }
 // t: seconds since it left the hand. An arc from the hand to the spot, tumbling end over end,
 // a small bounce on landing, then the cocoa spreads into a puddle.
 private fly(s:Shown,t:number){
  const u=Math.max(0,Math.min(1,t/throwFlight)),thing=s.thing,hand=s.hand
  if(t<0){thing.visible=false;if(s.puddle)s.puddle.visible=false;return}
  thing.visible=true
  if(u<1){
   const arc=4*u*(1-u)*.55
   thing.position.set(hand.x*(1-u),hand.y*(1-u)*(1-u)+arc,hand.z*(1-u))
   thing.rotation.x=(1-u)*s.spin*Math.PI
  }else{
   const b=t-throwFlight,hop=b<.22?Math.sin(b/.22*Math.PI)*.07:0
   thing.position.set(0,hop,0);thing.rotation.x=hop*1.5
  }
  if(s.puddle){
   const grow=Math.max(0,Math.min(1,(t-throwFlight)/.6))
   s.puddle.visible=grow>0;s.puddle.scale.set(.3*s.spill*grow+.001,1,.24*s.spill*grow+.001)
  }
 }
 update(drops:readonly Drop[],now:number){
  const seen=new Set<number>()
  for(const drop of drops){
   seen.add(drop.id)
   let s=this.shown.get(drop.id)
   if(!s){s=this.build(drop);s.born=now-drop.age;this.shown.set(drop.id,s)}
   const left=dropLife-(now-s.born)
   s.group.visible=left>dropBlink||Math.floor(left/110)%2===0
   this.fly(s,(now-s.born)/1000-throwRelease)
  }
  for(const [id,s] of this.shown)if(!seen.has(id)){this.scene.remove(s.group);s.puff?.dispose();this.shown.delete(id)}
 }
}
