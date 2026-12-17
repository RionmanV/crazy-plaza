import {fixturePaint} from './InteriorLighting'
import * as T from 'three'
import {box,material} from '../core/shapes'
import {sign} from '../core/textures'
import {cabinPanel} from '../../server/shared/lift-cabin.mjs'
import type {MansionElevator} from '../net/Network'

// The glass-door lift shared by the 전망대 and 아파트A (lift-cabin.mjs): the cabin with a button
// light per floor, each landing's doors, header and call button, and how they move with the lift.
const bronze=0x988065,ink=0x24383f,slate=0x3e5a61,oak=0xa67b56
const warm=new T.MeshBasicMaterial({color:0xffe2ae}),cool=new T.MeshBasicMaterial({color:0xbce8ee})
export type LiftLanding={leaves:T.Mesh[];indicator:T.Mesh}
export type LiftCabin={cabin:T.Group;ceiling:T.Group;leaves:T.Mesh[];lights:T.Mesh[];landings:LiftLanding[]}

export function liftPlacard(parent:T.Object3D,label:string,x:number,y:number,z:number,w:number,h:number,width=160){
 const plate=new T.Mesh(new T.PlaneGeometry(w,h),sign(label,'#24383f','#ffefd1',width,72))
 plate.position.set(x,y,z);parent.add(plate)
}
// The cabin, in its own group (placed at the lift's x, z); floors: how many buttons.
export function buildCabin(cabin:T.Group,floors:number,panel={height:.68,first:1.29,gap:.18,light:.09}):Omit<LiftCabin,'landings'>{
 const ceiling=new T.Group();cabin.add(ceiling)
 box(cabin,oak,0,-.07,-.03,3.20,.14,2.84)
 box(cabin,slate,0,1.58,-1.34,3.05,3.16,.12)
 box(cabin,bronze,0,1.1,-1.25,2.73,.06,.09)
 box(cabin,ink,-1.50,1.52,-.04,.10,3.04,2.54)
 box(cabin,slate,1.50,.47,-.04,.10,.94,2.54)
 box(ceiling,slate,1.50,2.08,-.04,.10,2.28,2.54)
 box(ceiling,ink,0,3.21,0,3.12,.12,2.69)
 box(ceiling,fixturePaint(0xffe2ae,true),0,3.14,0,2.15,.03,.53).castShadow=false
 box(cabin,ink,cabinPanel.x,1.49,cabinPanel.z,.47,panel.height,.12)
 const lights=Array.from({length:floors},(_,i)=>{
  const y=panel.first+i*panel.gap
  liftPlacard(cabin,String(i+1),cabinPanel.x+.091,y,cabinPanel.z+.069,panel.light+.04,panel.light+.03)
  return box(cabin,cool,cabinPanel.x-.105,y,cabinPanel.z+.074,.092,panel.light,.024)
 })
 const leaves=[-1,1].map(side=>box(cabin,slate,side*.72,1.565,1.31,1.42,3.10,.07))
 return {cabin,ceiling,leaves,lights}
}
// One landing's doors (in a group placed like the cabin): header with the floor's name, call
// button with its light, two sliding leaves.
export function buildLanding(landing:T.Object3D,y:number,label:string,header={z:1.62,depth:.16,labelZ:1.705,labelW:.9,width:160}):LiftLanding{
 box(landing,ink,0,y+3.38,header.z,3.24,.24,header.depth)
 box(landing,slate,1.83,y+1.37,1.668,.24,.45,.14)
 liftPlacard(landing,label,0,y+3.37,header.labelZ,header.labelW,.2,header.width)
 const indicator=box(landing,cool,1.83,y+1.43,1.75,.085,.10,.018)
 const leaves=[-1,1].map(side=>box(landing,slate,.72*side,y+1.56,1.43,1.42,3.11,.08))
 return {leaves,indicator}
}
// Every frame: the cabin's height, its doors and lights, each landing's doors and light.
export function animateLift(lift:LiftCabin,cab:MansionElevator,dt:number){
 lift.cabin.position.y=cab.phase==='moving'?T.MathUtils.damp(lift.cabin.position.y,cab.y,18,dt):cab.y
 lift.leaves.forEach((leaf,k)=>leaf.position.x=(k?1:-1)*(.72+1.46*cab.opening))
 lift.lights.forEach((light,k)=>light.material=k===cab.floor||cab.queue.includes(k)||k===cab.target?warm:material(slate))
 lift.landings.forEach(({leaves,indicator},k)=>{
  const opening=cab.floor===k?cab.opening:0
  leaves.forEach((leaf,side)=>leaf.position.x=(side?1:-1)*(.72+1.47*opening))
  indicator.material=cab.floor===k&&cab.phase==='open'?warm:cab.target===k||cab.queue.includes(k)?cool:material(slate)
 })
}
