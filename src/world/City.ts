import * as T from 'three'
import {cylinder,blob,flat,rect,circle} from '../core/shapes'
import {streetTree} from './Furniture'
import {park,parkFountain,parkTrees} from '../../server/shared/city.mjs'

export class City{
 private readonly water:T.Mesh
 private time=0
 constructor(s:T.Group,scene:T.Scene){
  this.water=this.park(s,scene)
 }
 // The park: lawn, paved paths and a round plaza with a fountain.
 private park(s:T.Group,scene:T.Scene){
  const {x0,x1,z0,z1}=park,y=.01
  flat(s,'lawn',[[x0,z0],[x1,z0],[x1,z1],[x0,z1]],y)
  const px=park.x,pz=park.z
  flat(s,'pavers',circle(px,pz,13),y+.003)
  flat(s,'pavers',rect(px,pz,2.5,(z1-z0)/2),y+.002)
  flat(s,'pavers',rect(px,pz,(x1-x0)/2,2.5),y+.002)
  for(const [sx,sz] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
   const ex=sx>0?x1:x0,ez=sz>0?z1:z0,ux=ex-px,uz=ez-pz,l=Math.hypot(ux,uz),nx=-uz/l*2,nz=ux/l*2
   flat(s,'pavers',[[px+nx,pz+nz],[ex+nx,ez+nz],[ex-nx,ez-nz],[px-nx,pz-nz]],y+.001)
  }
  const beds=[0xf4979d,0xffd06e,0xdac0ea,0xf8e5b5]
  for(const [i,[sx,sz]] of [[-1,-1],[1,-1],[1,1],[-1,1]].entries())for(let k=0;k<14;k++){
   const a=k/14*Math.PI/2,r=15.5,x=px+sx*Math.cos(a)*r,z=pz+sz*Math.sin(a)*r
   if(Math.abs(Math.abs(x-px)-Math.abs(z-pz))<3)continue
   blob(s,0x6f9e58,x,y+.18,z,.4,.22,.4);blob(s,beds[(i+k)%4],x,y+.36,z,.24,.14,.24)
  }
  const {r}=parkFountain
  cylinder(s,0xd8d2c2,px,y+.35,pz,r,r+.1,.7,40)
  const water=cylinder(scene,0x79c4d0,px,y+.66,pz,r-.35,r-.35,.04,40) as T.Mesh;water.castShadow=false
  cylinder(s,0xcfc8b6,px,y+1.1,pz,.5,.7,1.6,16)
  cylinder(s,0xd8d2c2,px,y+1.95,pz,1.6,1.3,.3,24)
  cylinder(s,0xcfc8b6,px,y+2.6,pz,.3,.4,1.2,12)
  cylinder(s,0xd8d2c2,px,y+3.2,pz,.9,.7,.22,20)
  blob(s,0xbfe6ee,px,y+3.55,pz,.35,.5,.35)
  parkTrees.forEach(([x,z],i)=>streetTree(s,x,y,z,i+3,true))
  return water
 }
 update(dt:number){
  this.time+=dt
  this.water.position.y=.68+Math.sin(this.time*2)*.01
 }
}
