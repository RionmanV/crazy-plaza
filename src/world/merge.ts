import * as T from 'three'
import {seeThrough,cutaway,cutKey} from '../core/shapes'
import {addCell,freeze} from './cull'

// Plain flat colours are baked into the vertices and drawn with one shared material, so a cell
// of scenery costs one draw call however many colours it has (plus one per textured surface).
export const painted=new T.MeshStandardMaterial({vertexColors:true,flatShading:true})
const paintedSee=seeThrough(new T.MeshStandardMaterial({vertexColors:true,flatShading:true}))
const paintedCut=cutaway(new T.MeshStandardMaterial({vertexColors:true,flatShading:true}))
export function plain(m:T.Material):m is T.MeshStandardMaterial{
 return m instanceof T.MeshStandardMaterial&&!m.map&&!m.vertexColors&&!m.transparent&&m.opacity===1&&
  m.emissive.getHex()===0&&m.roughness===1&&m.metalness===0&&m.flatShading
}
const isSee=(m:T.Material)=>m.customProgramCacheKey?.()==='xray2'
const isCut=(m:T.Material)=>m.customProgramCacheKey?.()===cutKey
// Decorations under a cutId inherit the building rules even when their
// material was originally made for an ordinary prop.
const sectionPaints=new WeakMap<T.MeshStandardMaterial,T.MeshStandardMaterial>()
function sectionPaint(m:T.MeshStandardMaterial){
 let painted=sectionPaints.get(m)
 if(!painted){painted=cutaway(m.clone());sectionPaints.set(m,painted)}
 return painted
}
// The building a cut piece belongs to (userData.cutId on an ancestor) and whether it is a floor.
function cutOf(o:T.Object3D){
 let floor=0,owner:T.Object3D|null=o
 while(owner&&owner.userData.cutId===undefined){if(owner.userData.floor)floor=1;owner=owner.parent}
 return [owner?.userData.cutId??0,floor]
}

// Batch static scenery per 30-unit cell and material, so a whole district is a handful of draw
// calls and far cells are culled. Textured materials keep their uv; plain colours drop it.
// cull: the result is fixed scenery for good — each cell becomes its own group that cull.ts hides
// as a whole when it is off screen, and the matrices are frozen.
// Two passes, no copies in between: first every mesh is sorted into its batch and counted, then
// each batch's arrays are made once at full size and every mesh's vertices are written straight
// into them, already moved into place. (Copying each piece, moving the copy and then joining the
// copies took most of the map's loading time.)
type Piece={object:T.Mesh;geometry:T.BufferGeometry;count:number;fill:Record<string,Float32Array|undefined>}
type Batch={material:T.Material;casts:boolean;cell:string;names:string[]|null;sizes:Record<string,number>;count:number;pieces:Piece[];broken:boolean}
const centre=new T.Vector3(),normalMatrix=new T.Matrix3()
const get=[(a:T.BufferAttribute|T.InterleavedBufferAttribute,i:number)=>a.getX(i),(a:T.BufferAttribute|T.InterleavedBufferAttribute,i:number)=>a.getY(i),
 (a:T.BufferAttribute|T.InterleavedBufferAttribute,i:number)=>a.getZ(i),(a:T.BufferAttribute|T.InterleavedBufferAttribute,i:number)=>a.getW(i)]
export function merge(source:T.Object3D,cell=30,cull=false){
 source.updateMatrixWorld(true)
 const batches=new Map<string,Batch>()
 // The box a see-through piece fades with: its seeGroup's, or else its own.
 const boxes=new Map<T.Object3D,T.Box3>()
 const boxOf=(o:T.Object3D)=>{
  let owner:T.Object3D|null=o
  while(owner&&!owner.userData.seeBox)owner=owner.parent
  owner??=o
  if(!boxes.has(owner))boxes.set(owner,new T.Box3().setFromObject(owner))
  return boxes.get(owner)!
 }
 source.traverse(object=>{
  if(!(object instanceof T.Mesh))return
  let material=object.material as T.MeshStandardMaterial
  const geometry=object.geometry as T.BufferGeometry
  const keep=['position','normal','xBoxMin','xBoxMax','cutInfo',...(material.map||material.alphaMap?['uv']:[]),...(material.vertexColors?['color']:[])]
  const fill:Piece['fill']={}
  const see=isSee(material),[id,floor]=cutOf(object)
  if(id&&!see&&!isCut(material)&&!material.userData.indoorFixture&&material instanceof T.MeshStandardMaterial)
   material=sectionPaint(material)
  const cut=isCut(material)
  if(see){const {min,max}=boxOf(object);fill.xBoxMin=new Float32Array(min.toArray());fill.xBoxMax=new Float32Array(max.toArray())}
  if(cut)fill.cutInfo=new Float32Array([id,floor])
  if(plain(material)){
   const {r,g,b}=material.color;fill.color=new Float32Array([r,g,b])
   material=cut?paintedCut:see?paintedSee:painted
  }
  // The batch's cell: where the middle of the piece ends up.
  if(!geometry.boundingBox)geometry.computeBoundingBox()
  geometry.boundingBox!.getCenter(centre).applyMatrix4(object.matrixWorld)
  const place=Math.floor(centre.x/cell)+':'+Math.floor(centre.z/cell),key=material.uuid+':'+Number(object.castShadow)+':'+place
  let batch=batches.get(key)
  if(!batch){batch={material,casts:object.castShadow,cell:place,names:null,sizes:{},count:0,pieces:[],broken:false};batches.set(key,batch)}
  // The attributes it brings (all pieces of a batch must bring the same ones, as when joining).
  const names=[...new Set([...Object.keys(geometry.attributes).filter(n=>keep.includes(n)),...Object.keys(fill)])].sort()
  const sizes:Record<string,number>={}
  for(const n of names)sizes[n]=fill[n]?fill[n]!.length:geometry.getAttribute(n).itemSize
  if(!batch.names){batch.names=names;batch.sizes=sizes}
  else if(batch.names.join()!==names.join()||names.some(n=>batch.sizes[n]!==sizes[n]))batch.broken=true
  const count=geometry.index?geometry.index.count:geometry.getAttribute('position').count
  batch.pieces.push({object,geometry,count,fill});batch.count+=count
 })
 const result=new T.Group()
 const groups=new Map<string,{group:T.Group;box:T.Box3}>()
 for(const [key,batch] of batches){
  const {material,casts,cell:place,names,sizes,count,pieces}=batch
  if(batch.broken||!names||!count){if(batch.broken)console.error('merge: pieces with different attributes',key);continue}
  const arrays:Record<string,Float32Array>={}
  for(const n of names)arrays[n]=new Float32Array(count*sizes[n])
  let at=0
  for(const {object,geometry,count:n,fill} of pieces){
   const index=geometry.index,ix=index?.array as ArrayLike<number>|undefined,e=object.matrixWorld.elements
   normalMatrix.getNormalMatrix(object.matrixWorld);const q=normalMatrix.elements
   for(const name of names){
    const out=arrays[name],size=sizes[name],constant=fill[name]
    if(constant){for(let v=0,o=at*size;v<n;v++)for(let k=0;k<size;k++)out[o++]=constant[k];continue}
    const a=geometry.getAttribute(name)
    const direct=!(a as T.InterleavedBufferAttribute).isInterleavedBufferAttribute&&!a.normalized?(a.array as ArrayLike<number>):null
    const at3=at*size
    if(direct&&name==='position')for(let v=0;v<n;v++){
     const i=(index?ix![v]:v)*3,o=at3+v*3,x=direct[i],y=direct[i+1],z=direct[i+2]
     const w=1/(e[3]*x+e[7]*y+e[11]*z+e[15])
     out[o]=(e[0]*x+e[4]*y+e[8]*z+e[12])*w;out[o+1]=(e[1]*x+e[5]*y+e[9]*z+e[13])*w;out[o+2]=(e[2]*x+e[6]*y+e[10]*z+e[14])*w
    }else if(direct&&name==='normal')for(let v=0;v<n;v++){
     const i=(index?ix![v]:v)*3,o=at3+v*3,x=direct[i],y=direct[i+1],z=direct[i+2]
     const nx=q[0]*x+q[3]*y+q[6]*z,ny=q[1]*x+q[4]*y+q[7]*z,nz=q[2]*x+q[5]*y+q[8]*z,l=Math.sqrt(nx*nx+ny*ny+nz*nz)||1
     out[o]=nx/l;out[o+1]=ny/l;out[o+2]=nz/l
    }else if(direct)for(let v=0;v<n;v++){
     const i=(index?ix![v]:v)*size,o=at3+v*size
     for(let k=0;k<size;k++)out[o+k]=direct[i+k]
    }else{
     // Interleaved or normalized (rare): the slow, general way, then moved like the rest.
     for(let v=0;v<n;v++){const i=index?ix![v]:v,o=at3+v*size;for(let k=0;k<size;k++)out[o+k]=get[k](a,i)}
     if(name==='position'||name==='normal')for(let v=0;v<n;v++){
      const o=at3+v*3,x=out[o],y=out[o+1],z=out[o+2]
      if(name==='position'){const w=1/(e[3]*x+e[7]*y+e[11]*z+e[15]);out[o]=(e[0]*x+e[4]*y+e[8]*z+e[12])*w;out[o+1]=(e[1]*x+e[5]*y+e[9]*z+e[13])*w;out[o+2]=(e[2]*x+e[6]*y+e[10]*z+e[14])*w}
      else{const nx=q[0]*x+q[3]*y+q[6]*z,ny=q[1]*x+q[4]*y+q[7]*z,nz=q[2]*x+q[5]*y+q[8]*z,l=Math.sqrt(nx*nx+ny*ny+nz*nz)||1;out[o]=nx/l;out[o+1]=ny/l;out[o+2]=nz/l}
     }
    }
   }
   at+=n
  }
  const merged=new T.BufferGeometry()
  for(const n of names)merged.setAttribute(n,new T.BufferAttribute(arrays[n],sizes[n]))
  merged.computeBoundingSphere()
  const m=new T.Mesh(merged,material);m.castShadow=casts;m.receiveShadow=true
  // Never moves: its matrix is worked out once, not every frame.
  m.matrixAutoUpdate=false;m.updateMatrix()
  if(!cull){result.add(m);continue}
  let home=groups.get(place)
  if(!home){home={group:new T.Group(),box:new T.Box3()};home.group.matrixAutoUpdate=false;result.add(home.group);groups.set(place,home)}
  merged.computeBoundingBox();home.box.union(merged.boundingBox!)
  home.group.add(m)
 }
 result.matrixAutoUpdate=false;result.updateMatrix()
 if(cull){for(const {group,box} of groups.values())addCell(group,box);freeze(result)}
 return result
}
