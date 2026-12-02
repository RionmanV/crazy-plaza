import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {seeThrough} from '../core/shapes'

// Plain flat colours are baked into the vertices and drawn with one shared material, so a cell
// of scenery costs one draw call however many colours it has (plus one per textured surface).
const painted=new T.MeshStandardMaterial({vertexColors:true,flatShading:true})
const paintedSee=seeThrough(new T.MeshStandardMaterial({vertexColors:true,flatShading:true}))
function plain(m:T.Material):m is T.MeshStandardMaterial{
 return m instanceof T.MeshStandardMaterial&&!m.map&&!m.transparent&&m.opacity===1&&
  m.emissive.getHex()===0&&m.roughness===1&&m.metalness===0&&m.flatShading
}
const isSee=(m:T.Material)=>m.customProgramCacheKey?.()==='xray'

// Batch static scenery per 30-unit cell and material, so a whole district is a handful of draw
// calls and far cells are culled. Textured materials keep their uv; plain colours drop it.
export function merge(source:T.Object3D,cell=30){
 source.updateMatrixWorld(true)
 const buckets=new Map<string,{material:T.Material;casts:boolean;parts:T.BufferGeometry[]}>()
 const centre=new T.Vector3()
 source.traverse(object=>{
  if(!(object instanceof T.Mesh))return
  let material=object.material as T.MeshStandardMaterial
  const keep=material.map?['position','normal','uv']:['position','normal']
  const geometry=(object.geometry.index?object.geometry.toNonIndexed():object.geometry.clone()) as T.BufferGeometry
  for(const name of Object.keys(geometry.attributes))if(!keep.includes(name))geometry.deleteAttribute(name)
  geometry.morphAttributes={}
  if(plain(material)){
   const {r,g,b}=material.color,n=geometry.attributes.position.count,c=new Float32Array(n*3)
   for(let i=0;i<n;i++){c[i*3]=r;c[i*3+1]=g;c[i*3+2]=b}
   geometry.setAttribute('color',new T.BufferAttribute(c,3))
   material=isSee(material)?paintedSee:painted
  }
  geometry.applyMatrix4(object.matrixWorld)
  geometry.computeBoundingBox()
  geometry.boundingBox?.getCenter(centre)
  const key=material.uuid+':'+Number(object.castShadow)+':'+Math.floor(centre.x/cell)+':'+Math.floor(centre.z/cell)
  let bucket=buckets.get(key)
  if(!bucket){bucket={material,casts:object.castShadow,parts:[]};buckets.set(key,bucket)}
  bucket.parts.push(geometry)
 })
 const result=new T.Group()
 for(const {material,casts,parts} of buckets.values()){
  const merged=mergeGeometries(parts)
  parts.forEach(g=>g.dispose())
  if(!merged)continue
  merged.computeBoundingSphere()
  const m=new T.Mesh(merged,material);m.castShadow=casts;m.receiveShadow=true
  result.add(m)
 }
 return result
}
