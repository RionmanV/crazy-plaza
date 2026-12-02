import * as T from 'three'
import {box,cylinder,blob,textured,material} from '../core/shapes'
import {sign} from '../core/textures'
import {towers,kerb} from '../../server/shared/city.mjs'
import {storey,storeyAt,insideTower,type TowerPart} from '../../server/shared/towers.mjs'
import {towerSolids} from '../../server/shared/world.mjs'
import {merge} from './merge'

// The five walk-in towers. Each storey is its own batch, so when you are inside a tower the
// storeys above you are hidden and the camera looks straight into your floor.
const carpets=[0x8c9fae,0xa98f7a,0x7f9a86,0xb09aa8,0x9a9a86]
export class Towers{
 private readonly levels:T.Object3D[][]=[]
 constructor(scene:T.Scene){
  towers.forEach((t,i)=>{
   const groups:T.Group[]=Array.from({length:t.floors+1},()=>new T.Group())
   for(const part of towerSolids[i])this.part(groups[part.level],part,i)
   this.extras(groups,t,i)
   this.levels.push(groups.map(g=>{const m=merge(g,1000);scene.add(m);return m}))
  })
 }
 private part(g:T.Group,p:TowerPart,i:number){
  const h=p.top-p.bottom,y=(p.top+p.bottom)/2,w=p.w*2,d=p.d*2,see=true
  switch(p.kind){
   case 'wall':textured(g,'towerGlass',p.x,y,p.z,w,h,d,{see});break
   case 'divider':box(g,material(0xe9e3d7,see),p.x,y,p.z,w,h,d);break
   case 'slab':
    box(g,material(0xc9c3b6,see),p.x,y-.03,p.z,w,h-.06,d)
    textured(g,'tile',p.x,p.top-.03,p.z,w,.06,d,{color:carpets[i],see,shadow:false})
    break
   case 'roof':textured(g,'concrete',p.x,y,p.z,w,h,d,{see});break
   case 'step':case 'landing':
    box(g,material(0xd6cfc1,see),p.x,y,p.z,w,h,d)
    break
   case 'rail':
    box(g,material(0x55606a,see),p.x,p.top-.03,p.z,w+.04,.06,d)
    box(g,material(0xb7d3dc,see),p.x,y,p.z,.04,h-.1,d)
    break
   case 'parapet':box(g,material(0xcfcabe,see),p.x,y,p.z,w,h,d);break
   case 'stairhouse':box(g,material(0xdcd6c9,see),p.x,y,p.z,w,h,d);break
   case 'desk':
    box(g,material(0xb58a5e,see),p.x,p.top-.03,p.z,w,.06,d)
    for(const sx of [-1,1])box(g,material(0x6a6f73,see),p.x+sx*(p.w-.06),p.bottom+.37,p.z,.06,.74,d-.1)
    box(g,material(0x2b2f33,see),p.x,p.top+.22,p.z-p.d*.4,.6,.38,.04)
    break
   case 'counter':
    box(g,material(0xe8e1d2,see),p.x,y,p.z,w,h,d)
    box(g,material(0x8a6a4e,see),p.x,p.top+.03,p.z,w+.1,.06,d+.1)
    break
   case 'sofa':{
    const along=p.w>p.d,color=[0x5d7f9a,0xb0644f,0x6c8f6a,0x8a6f9e,0xc29a4e][i]
    box(g,material(color,see),p.x,p.bottom+.22,p.z,w,.44,d)
    box(g,material(color,see),along?p.x:p.x+p.w*.6,p.bottom+.55,along?p.z-p.d*.6:p.z,along?w:w*.35,.7,along?d*.35:d)
    break}
   case 'plant':
    cylinder(g,material(0xc9b79c,see),p.x,p.bottom+.25,p.z,.3,.24,.5,10)
    blob(g,material(0x5f9150,see),p.x,p.bottom+.95,p.z,.45,.6,.45)
    break
  }
 }
 // The lobby floor, the canopy and name over the door, the stair house's roof, rooftop units.
 private extras(groups:T.Group[],t:typeof towers[number],i:number){
  const c=Math.round(Math.cos(t.yaw)),s=Math.round(Math.sin(t.yaw)),at=(x:number,z:number)=>[t.x+x*c+z*s,t.z-x*s+z*c]
  const turned=s!==0,iw=t.w-.3,id=t.d-.3
  textured(groups[0],'tile',t.x,kerb+.02,t.z,(turned?id:iw)*2,.04,(turned?iw:id)*2,{color:0xf4efe4,shadow:false})
  const [cx,cz]=at(0,t.d+1.1)
  box(groups[0],material(0x40484e,true),cx,3.2,cz,turned?2.2:4.6,.18,turned?4.6:2.2)
  const name=new T.Mesh(new T.PlaneGeometry(6,1),sign(t.name,'#24343d','#fff2cf'))
  const [nx,nz]=at(0,t.d+.02);name.position.set(nx,3.85,nz);name.rotation.y=t.yaw;groups[0].add(name)
  // Stair house roof over the stairwell.
  const roof=t.floors*storey,[sx,sz]=at(-iw+2.1,-id+2.45)
  box(groups[t.floors],material(0xbfb9ad,true),sx,roof+2.68,sz,turned?5.2:4.5,.16,turned?4.5:5.2)
  for(const [k,[ux,uz]] of [[2,-2],[4.5,2.5]].entries()){const [x,z]=at(ux,uz);box(groups[t.floors],material(0x9aa0a3,true),x,roof+.45,z,1.6,.9,1.1+k*.3)}
  // A small garden and seats on the roof.
  const [gx,gz]=at(3.5,-3.5);box(groups[t.floors],material(0x7b6a55,true),gx,roof+.25,gz,2.2,.5,2.2);blob(groups[t.floors],material(0x6f9e58,true),gx,roof+.7,gz,.9,.5,.9)
 }
 // Show only the storeys at and below the viewer's when they are inside a tower.
 update(x:number,y:number,z:number){
  towers.forEach((t,i)=>{
   const inside=insideTower(t,x,z),level=storeyAt(y)
   this.levels[i].forEach((group,k)=>{group.visible=!inside||k<=level})
  })
 }
}
