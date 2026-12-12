import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {painted,plain} from './merge'
import {addCell,freeze} from './cull'

// Stamping: a kind of thing (a pine, a park bench, a clump of flowers) is built once at its own
// origin and drawn wherever it stands with an InstancedMesh: the shape once plus a matrix per
// copy. Far quicker to build and far smaller in memory than copying every copy's vertices into
// a big batch, and still one draw call per kind and material in a map cell.
export type Stamp={key:string;build:(parent:T.Object3D)=>void;matrix:T.Matrix4}
export type Part={geometry:T.BufferGeometry;material:T.Material;casts:boolean}
// Geometries the shape helpers share between meshes must not be disposed with a copy.
export const ownGeometry=(g:T.BufferGeometry)=>g instanceof T.CylinderGeometry||g instanceof T.IcosahedronGeometry

// The meshes under `root`, as pieces in root's space: plain colours go into the vertices so every
// colour shares one material (one draw call), other materials (lamp glass) keep their own.
export function pieces(root:T.Object3D,each:(material:T.Material,casts:boolean,geometry:T.BufferGeometry)=>void){
 root.updateMatrixWorld(true)
 root.traverse(object=>{
  if(!(object instanceof T.Mesh))return
  const geometry=(object.geometry.index?object.geometry.toNonIndexed():object.geometry.clone()) as T.BufferGeometry
  for(const name of Object.keys(geometry.attributes))if(name!=='position'&&name!=='normal')geometry.deleteAttribute(name)
  geometry.applyMatrix4(object.matrixWorld)
  let material=object.material as T.Material
  if(plain(material)){
   const {r,g,b}=material.color,n=geometry.attributes.position.count,c=new Float32Array(n*3)
   for(let i=0;i<n;i++){c[i*3]=r;c[i*3+1]=g;c[i*3+2]=b}
   geometry.setAttribute('color',new T.BufferAttribute(c,3));material=painted
  }
  each(material,object.castShadow,geometry)
  if(ownGeometry(object.geometry))object.geometry.dispose()
 })
}
// One kind, built once at its origin: a merged geometry per material.
export function template(build:(parent:T.Object3D)=>void):Part[]{
 const root=new T.Group();build(root)
 const byKey=new Map<string,{material:T.Material;casts:boolean;parts:T.BufferGeometry[]}>()
 pieces(root,(material,casts,geometry)=>{
  const key=material.uuid+':'+Number(casts)
  let bucket=byKey.get(key)
  if(!bucket){bucket={material,casts,parts:[]};byKey.set(key,bucket)}
  bucket.parts.push(geometry)
 })
 const parts:Part[]=[]
 for(const {material,casts,parts:list} of byKey.values()){
  const geometry=mergeGeometries(list);list.forEach(g=>g.dispose())
  if(geometry)parts.push({geometry,material,casts})
 }
 return parts
}

// Fixed things that never move: stamped per map cell (`cell` metres), each cell one group that
// cull.ts hides as a whole when it is off screen. Returns the groups (to add to the map picture).
const templates=new Map<string,Part[]>()
export function stampField(scene:T.Scene,stamps:Stamp[],cell=60){
 const groups=new Map<string,{key:string;cell:string;matrices:T.Matrix4[]}>()
 const spot=new T.Vector3()
 for(const s of stamps){
  if(!templates.has(s.key))templates.set(s.key,template(s.build))
  spot.setFromMatrixPosition(s.matrix)
  const c=Math.floor(spot.x/cell)+':'+Math.floor(spot.z/cell),k=s.key+'|'+c
  let g=groups.get(k)
  if(!g){g={key:s.key,cell:c,matrices:[]};groups.set(k,g)}
  g.matrices.push(s.matrix)
 }
 const cells=new Map<string,{group:T.Group;box:T.Box3}>()
 for(const {key,cell:c,matrices} of groups.values()){
  let home=cells.get(c)
  if(!home){home={group:new T.Group(),box:new T.Box3()};home.group.matrixAutoUpdate=false;scene.add(home.group);cells.set(c,home)}
  for(const {geometry,material,casts} of templates.get(key)!){
   const mesh=new T.InstancedMesh(geometry,material,matrices.length)
   matrices.forEach((m,i)=>mesh.setMatrixAt(i,m))
   mesh.castShadow=casts;mesh.receiveShadow=true;mesh.matrixAutoUpdate=false
   mesh.computeBoundingBox();mesh.computeBoundingSphere()
   home.box.union(mesh.boundingBox!)
   home.group.add(mesh)
  }
 }
 const result=[...cells.values()]
 for(const {group,box} of result){addCell(group,box);freeze(group)}
 return result.map(r=>r.group)
}
