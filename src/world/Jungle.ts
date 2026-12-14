import * as T from 'three'
import {box,cylinder,blob,material,seeGroup} from '../core/shapes'
import {giantTrees} from '../../server/shared/jungle.mjs'
import {random} from '../../server/shared/random.mjs'

const canopy=[0x3f7a45,0x4c8a4a,0x357040,0x5a9450,0x2f6638]
export class Jungle{
 constructor(root:T.Group){
  giantTrees.forEach(([x,z,r,h],i)=>this.giant(root,x,z,r,h,i))
 }
 private giant(root:T.Group,x:number,z:number,r:number,h:number,i:number){
  const s=seeGroup(root)
  const rand=random(i*7+3),see=true
  cylinder(s,material(0x7a6248,see),x,h*.4,z,r*.55,r*.85,h*.8,9)
  for(let k=0;k<4;k++){
   const a=k*Math.PI/2+i,root=box(s,material(0x6e5840,see),x+Math.cos(a)*r*.9,.6,z+Math.sin(a)*r*.9,r*1.3,1.2,.35)
   root.rotation.y=-a;root.rotation.z=.25
  }
  for(let k=0;k<4;k++){
   const a=rand()*Math.PI*2,d=k?r*1.6+rand()*2.2:0,y=h*.78+k*.9+rand()*1.2,size=k?3+rand()*1.6:4.2+r
   const c=blob(s,material(canopy[(i+k)%canopy.length],see),x+Math.cos(a)*d,y,z+Math.sin(a)*d,size*1.25,size*.55,size*1.2)
   c.rotation.y=rand()*3
  }
  for(let k=0;k<3;k++){
   const a=rand()*Math.PI*2,vx=x+Math.cos(a)*(r+2.5),vz=z+Math.sin(a)*(r+2.5),len=3+rand()*4
   box(s,material(0x4f7d3c,see),vx,h*.72-len/2,vz,.08,len,.08)
  }
 }
}
