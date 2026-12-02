import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {props} from '../../server/shared/world.mjs'
import {propBlink,type PropSnapshot} from '../../server/shared/props.mjs'

// Trees and furniture that can be knocked over.
// Standing ones are batched into a few big meshes (cheap to draw). When one is knocked,
// its vertices in the batch are collapsed and a separate copy is built that slides, spins
// and tips over; when the server puts it back, the copy goes and the batch is restored.
type Range={attribute:T.BufferAttribute;rest:Float32Array;start:number;count:number}
type Live={outer:T.Group;x:number;z:number;yaw:number;tilt:number;tiltSpeed:number}
const up=new T.Vector3(0,1,0),axis=new T.Vector3(),tilt=new T.Quaternion(),spin=new T.Quaternion()
// Geometries the shape helpers share between meshes must not be disposed with a copy.
const ownGeometry=(g:T.BufferGeometry)=>g instanceof T.CylinderGeometry||g instanceof T.IcosahedronGeometry

export class Props{
 private ranges:Range[][]=props.map(()=>[])
 private live=new Map<number,Live>()
 // build(id, parent): draws prop `id` standing, in world coordinates.
 // onKnock(id): a prop just got knocked; onLand(id): it hit the ground after tipping over (sounds).
 constructor(private scene:T.Scene,private build:(id:number,parent:T.Object3D)=>void,private onKnock:(id:number)=>void=()=>{},
  private onLand:(id:number)=>void=()=>{}){
  const buckets=new Map<string,{material:T.Material;casts:boolean;parts:{id:number;geometry:T.BufferGeometry}[]}>()
  for(const [id,prop] of props.entries()){
   const group=new T.Group();build(id,group);group.updateMatrixWorld(true)
   group.traverse(object=>{
    if(!(object instanceof T.Mesh))return
    const geometry=(object.geometry.index?object.geometry.toNonIndexed():object.geometry.clone()) as T.BufferGeometry
    for(const name of Object.keys(geometry.attributes))if(name!=='position'&&name!=='normal')geometry.deleteAttribute(name)
    geometry.applyMatrix4(object.matrixWorld)
    const material=object.material as T.Material
    // Batches per 30-unit cell, so distant ones are culled.
    const key=material.uuid+':'+Number(object.castShadow)+':'+Math.floor(prop.x/30)+':'+Math.floor(prop.z/30)
    let bucket=buckets.get(key)
    if(!bucket){bucket={material,casts:object.castShadow,parts:[]};buckets.set(key,bucket)}
    bucket.parts.push({id,geometry})
    if(ownGeometry(object.geometry))object.geometry.dispose()
   })
  }
  for(const {material,casts,parts} of buckets.values()){
   const merged=mergeGeometries(parts.map(p=>p.geometry))
   parts.forEach(p=>p.geometry.dispose())
   if(!merged)continue
   const attribute=merged.getAttribute('position') as T.BufferAttribute
   const rest=(attribute.array as Float32Array).slice()
   let start=0
   for(const {id,geometry} of parts){
    const count=geometry.getAttribute('position').count
    this.ranges[id].push({attribute,rest,start,count});start+=count
   }
   const mesh=new T.Mesh(merged,material);mesh.castShadow=casts;mesh.receiveShadow=true
   scene.add(mesh)
  }
 }
 // Collapse (hide) or restore a prop's vertices in the batches.
 private show(id:number,visible:boolean){
  for(const {attribute,rest,start,count} of this.ranges[id]){
   const array=attribute.array as Float32Array
   if(visible)array.set(rest.subarray(start*3,(start+count)*3),start*3)
   else array.fill(0,start*3,(start+count)*3)
   attribute.addUpdateRange(start*3,count*3);attribute.needsUpdate=true
  }
 }
 update(states:readonly PropSnapshot[],dt:number,now:number){
  const seen=new Set<number>()
  for(const [id,dx,dz,yaw,fall,dir,left] of states){
   const prop=props[id];if(!prop)continue
   seen.add(id)
   let live=this.live.get(id)
   if(!live){
    const outer=new T.Group(),inner=new T.Group()
    outer.position.set(prop.x,0,prop.z);inner.position.set(-prop.x,0,-prop.z)
    this.build(id,inner);outer.add(inner);this.scene.add(outer)
    live={outer,x:0,z:0,yaw:0,tilt:0,tiltSpeed:0};this.live.set(id,live)
    this.show(id,false);this.onKnock(id)
   }
   // Slide and spin towards where the server says it ended up: a fast shove that drags to a stop.
   live.x=T.MathUtils.damp(live.x,dx,9,dt);live.z=T.MathUtils.damp(live.z,dz,9,dt)
   live.yaw=T.MathUtils.damp(live.yaw,yaw,8,dt)
   // Tipping over speeds up like a real fall, then thuds with a little bounce.
   const target=fall?Math.PI/2*(prop.kind==='tree'?.96:1):0
   if(live.tilt<target){
    live.tiltSpeed+=dt*(prop.kind==='tree'?4.5:16)
    live.tilt=Math.min(target,live.tilt+live.tiltSpeed*dt)
    if(live.tilt>=target&&live.tiltSpeed>1){live.tiltSpeed=-live.tiltSpeed*.22;live.tilt=target-.001;this.onLand(id)}
   }else if(live.tiltSpeed<0){live.tilt+=live.tiltSpeed*dt;live.tiltSpeed+=dt*6;if(live.tiltSpeed>=0)live.tiltSpeed=0}
   axis.set(Math.cos(dir),0,-Math.sin(dir))
   tilt.setFromAxisAngle(axis,live.tilt);spin.setFromAxisAngle(up,live.yaw)
   live.outer.quaternion.copy(tilt).multiply(spin)
   // Small pieces tip over their edge rather than sinking into the floor.
   live.outer.position.set(prop.x+live.x,prop.kind==='tree'?0:Math.sin(live.tilt)*prop.r*.55,prop.z+live.z)
   // Blinks during the last seconds before it stands back up.
   live.outer.visible=left>propBlink/1000||Math.floor(now/110)%2===0
  }
  for(const [id,live] of this.live){
   if(seen.has(id))continue
   this.scene.remove(live.outer)
   live.outer.traverse(o=>{if(o instanceof T.Mesh&&ownGeometry(o.geometry))o.geometry.dispose()})
   this.live.delete(id);this.show(id,true)
  }
 }
}
