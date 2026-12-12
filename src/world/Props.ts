import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {addCell,freeze} from './cull'
import {pieces,template,ownGeometry,type Stamp} from './stamps'
import {props} from '../../server/shared/world.mjs'
import {propBlink,type PropSnapshot} from '../../server/shared/props.mjs'

// Trees and furniture that can be knocked over.
// Each kind of prop (a pine, a park bench, a street lamp...) is built once at its own origin and
// then stamped all over the map: per map cell, one InstancedMesh per kind and material, which is
// that shape once plus a matrix per copy. Far quicker to build and far smaller in memory than
// copying every tree's vertices into a big batch. When one is knocked, its copy is shrunk to
// nothing and a separate one is built that slides, spins and tips over; when the server puts it
// back, the separate one goes and the stamp is restored (stamps.ts).
// Props without a stamp (none at the moment) fall back to having their vertices batched per cell.
type Part={geometry:T.BufferGeometry;material:T.Material;casts:boolean}
type Slot={mesh:T.InstancedMesh;index:number;home:T.Matrix4}
type Range={attribute:T.BufferAttribute;rest:Float32Array;start:number;count:number}
type Live={outer:T.Group;x:number;z:number;yaw:number;tilt:number;tiltSpeed:number}
const up=new T.Vector3(0,1,0),axis=new T.Vector3(),tilt=new T.Quaternion(),spin=new T.Quaternion()
const gone=new T.Matrix4().makeScale(0,0,0)
// Stamps (and batches) per 120-unit cell, so distant ones are culled. Bigger than the scenery's
// cells: each kind is its own draw call, so smaller cells would mean many more of them.
const cellOf=(x:number,z:number)=>Math.floor(x/120)+':'+Math.floor(z/120)

export class Props{
 private ranges:Range[][]=props.map(()=>[])
 private slots:Slot[][]=props.map(()=>[])
 private stamps:(Stamp|null)[]
 private live=new Map<number,Live>()
 private hiddenHouse=-1
 private houseProps=new Map<number,number[]>()
 // build(id, parent): draws prop `id` standing, in world coordinates (used when there is no stamp).
 // stamp(id): its kind (key), how to build that kind at the origin, and where it stands.
 // onKnock(id): a prop just got knocked; onLand(id): it hit the ground after tipping over (sounds).
 constructor(private scene:T.Scene,private build:(id:number,parent:T.Object3D)=>void,private onKnock:(id:number)=>void=()=>{},
  private onLand:(id:number)=>void=()=>{},stamp:(id:number)=>Stamp|null=()=>null){
  this.stamps=props.map((_,id)=>stamp(id))
  const cells=new Map<string,{group:T.Group;box:T.Box3}>()
  const home=(cell:string)=>{
   let h=cells.get(cell)
   if(!h){h={group:new T.Group(),box:new T.Box3()};h.group.matrixAutoUpdate=false;this.scene.add(h.group);cells.set(cell,h)}
   return h
  }
  // Stamped: which props of each kind stand in each cell.
  const templates=new Map<string,Part[]>(),groups=new Map<string,{key:string;cell:string;ids:number[]}>()
  const buckets=new Map<string,{material:T.Material;casts:boolean;cell:string;parts:{id:number;geometry:T.BufferGeometry}[]}>()
  for(const [id,prop] of props.entries()){
   if(prop.house>=0){
    const group=this.houseProps.get(prop.house)??[]
    group.push(id);this.houseProps.set(prop.house,group)
   }
   const s=this.stamps[id],cell=cellOf(prop.x,prop.z)
   if(s){
    if(!templates.has(s.key))templates.set(s.key,template(s.build))
    const k=s.key+'|'+cell
    let g=groups.get(k)
    if(!g){g={key:s.key,cell,ids:[]};groups.set(k,g)}
    g.ids.push(id);continue
   }
   const group=new T.Group();build(id,group)
   pieces(group,(material,casts,geometry)=>{
    const key=material.uuid+':'+Number(casts)+':'+cell
    let bucket=buckets.get(key)
    if(!bucket){bucket={material,casts,cell,parts:[]};buckets.set(key,bucket)}
    bucket.parts.push({id,geometry})
   })
  }
  const box=new T.Box3()
  for(const {key,cell,ids} of groups.values()){
   const h=home(cell)
   for(const {geometry,material,casts} of templates.get(key)!){
    const mesh=new T.InstancedMesh(geometry,material,ids.length)
    ids.forEach((id,index)=>{const m=this.stamps[id]!.matrix;mesh.setMatrixAt(index,m);this.slots[id].push({mesh,index,home:m})})
    mesh.castShadow=casts;mesh.receiveShadow=true;mesh.matrixAutoUpdate=false
    mesh.computeBoundingBox();mesh.computeBoundingSphere()
    // Room for a knocked prop to stay inside the box as it slides and falls.
    h.box.union(box.copy(mesh.boundingBox!).expandByScalar(4))
    h.group.add(mesh)
   }
  }
  for(const {material,casts,cell,parts} of buckets.values()){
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
   mesh.matrixAutoUpdate=false
   const h=home(cell)
   merged.computeBoundingBox();h.box.union(merged.boundingBox!.clone().expandByScalar(4))
   h.group.add(mesh)
  }
  // One group per cell, hidden as a whole when off screen (cull.ts).
  for(const {group,box} of cells.values()){addCell(group,box);freeze(group)}
 }
 hideHouseInterior(house:number){
  if(this.hiddenHouse===house)return
  for(const id of this.houseProps.get(this.hiddenHouse)??[]){
   const live=this.live.get(id)
   if(live)live.outer.visible=true
   else this.show(id,true)
  }
  this.hiddenHouse=house
  for(const id of this.houseProps.get(house)??[]){
   const live=this.live.get(id)
   if(live)live.outer.visible=false
   else this.show(id,false)
  }
 }
 // Hide or restore a prop where it stands (its stamp, or its vertices in a batch).
 private show(id:number,visible:boolean){
  for(const {mesh,index,home} of this.slots[id]){
   mesh.setMatrixAt(index,visible?home:gone)
   mesh.instanceMatrix.addUpdateRange(index*16,16);mesh.instanceMatrix.needsUpdate=true
  }
  for(const {attribute,rest,start,count} of this.ranges[id]){
   const array=attribute.array as Float32Array
   if(visible)array.set(rest.subarray(start*3,(start+count)*3),start*3)
   else array.fill(0,start*3,(start+count)*3)
   attribute.addUpdateRange(start*3,count*3);attribute.needsUpdate=true
  }
 }
 // The prop on its own (for the copy that falls over), exactly as its stamp shows it.
 private standalone(id:number,parent:T.Object3D){
  const s=this.stamps[id]
  if(!s){this.build(id,parent);return}
  const g=new T.Group();s.build(g);g.matrixAutoUpdate=false;g.matrix.copy(s.matrix);parent.add(g)
 }
 update(states:readonly PropSnapshot[],dt:number,now:number){
  const seen=new Set<number>()
  for(const [id,dx,dz,yaw,fall,dir,left] of states){
   const prop=props[id];if(!prop)continue
   seen.add(id)
   let live=this.live.get(id)
   if(!live){
    const outer=new T.Group(),inner=new T.Group()
    outer.position.set(prop.x,prop.base??0,prop.z);inner.position.copy(outer.position).negate()
    this.standalone(id,inner);outer.add(inner);this.scene.add(outer)
    live={outer,x:0,z:0,yaw:0,tilt:0,tiltSpeed:0};this.live.set(id,live)
    this.show(id,false);this.onKnock(id)
   }
   // Slide and spin towards where the server says it ended up: a fast shove that drags to a stop.
   live.x=T.MathUtils.damp(live.x,dx,9,dt);live.z=T.MathUtils.damp(live.z,dz,9,dt)
   live.yaw=T.MathUtils.damp(live.yaw,yaw,8,dt)
   // Tipping over speeds up like a real fall, then thuds with a little bounce.
   const target=fall?Math.PI/2*(prop.kind==='tree'?.96:1):0
   if(live.tilt<target){
    live.tiltSpeed+=dt*(prop.kind==='tree'||prop.kind==='lamp'?4.5:16)
    live.tilt=Math.min(target,live.tilt+live.tiltSpeed*dt)
    if(live.tilt>=target&&live.tiltSpeed>1){live.tiltSpeed=-live.tiltSpeed*.22;live.tilt=target-.001;this.onLand(id)}
   }else if(live.tiltSpeed<0){live.tilt+=live.tiltSpeed*dt;live.tiltSpeed+=dt*6;if(live.tiltSpeed>=0)live.tiltSpeed=0}
   axis.set(Math.cos(dir),0,-Math.sin(dir))
   tilt.setFromAxisAngle(axis,live.tilt);spin.setFromAxisAngle(up,live.yaw)
   live.outer.quaternion.copy(tilt).multiply(spin)
   // Small pieces tip over their edge rather than sinking into the floor.
   const lift=prop.kind==='lamp'?.24:prop.kind==='tree'?0:prop.kind==='bench'?.34:prop.r*.55
   live.outer.position.set(prop.x+live.x,(prop.base??0)+Math.sin(live.tilt)*lift,prop.z+live.z)
   // Blinks during the last seconds before it stands back up.
   live.outer.visible=(this.hiddenHouse<0||prop.house!==this.hiddenHouse)&&(left>propBlink/1000||Math.floor(now/110)%2===0)
  }
  for(const [id,live] of this.live){
   if(seen.has(id))continue
   this.scene.remove(live.outer)
   live.outer.traverse(o=>{if(o instanceof T.Mesh&&ownGeometry(o.geometry))o.geometry.dispose()})
   this.live.delete(id);this.show(id,this.hiddenHouse<0||props[id].house!==this.hiddenHouse)
  }
 }
}
