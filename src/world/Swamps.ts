import * as T from 'three'
import {swampLevel,swampBounds} from '../../server/shared/swamps.mjs'
import {onPath} from '../../server/shared/terrain.mjs'
import {random} from '../../server/shared/random.mjs'

// 늪 (shared/swamps.mjs): one marsh winding through the jungle. Cut from the same wetness field the
// server uses, on a grid: a ring of mud along every shore, dark still water inside, algae scum and
// lily pads on it, reeds and cattails at the edges and rotten logs half sunk here and there.
const mud=new T.MeshStandardMaterial({color:0x4a3b24,roughness:.95})
const water=new T.MeshStandardMaterial({color:0x34421f,roughness:.18,metalness:.15})
const scum=new T.MeshStandardMaterial({color:0x667d2c,roughness:.8})
const pad=new T.MeshStandardMaterial({color:0x4f8a3a,roughness:.6,side:T.DoubleSide})
const reed=new T.MeshStandardMaterial({color:0x7d8b3c,roughness:.8})
const cattail=new T.MeshStandardMaterial({color:0x5b3a22,roughness:.9})
const bark=new T.MeshStandardMaterial({color:0x4b3626,roughness:.95})
const step=2.5
const wet=(x:number,z:number)=>onPath(x,z)?-1:swampLevel(x,z)

type P=[number,number,number]
// The part of a triangle (x, z, wetness) where wetness > cut, as a fan of triangles.
function clip(tri:P[],cut:number,out:number[],y:number){
 const poly:P[]=[]
 for(let i=0;i<3;i++){
  const a=tri[i],b=tri[(i+1)%3],ia=a[2]>cut,ib=b[2]>cut
  if(ia)poly.push(a)
  if(ia!==ib){const t=(cut-a[2])/(b[2]-a[2]);poly.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,cut])}
 }
 for(let i=1;i+1<poly.length;i++)for(const p of [poly[0],poly[i],poly[i+1]])out.push(p[0],y,p[1])
}
function sheet(points:number[],paint:T.Material){
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.computeVertexNormals()
 const m=new T.Mesh(g,paint);m.receiveShadow=true;return m
}
export class Swamps{
 constructor(root:T.Group){
  const {x0,z0,size}=swampBounds,n=Math.ceil(size/step)
  const field:number[]=[]
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++)field.push(wet(x0+i*step,z0+j*step))
  const at=(i:number,j:number):P=>[x0+i*step,z0+j*step,field[j*(n+1)+i]]
  const shore:number[]=[],pool:number[]=[]
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const a=at(i,j),b=at(i+1,j),c=at(i,j+1),d=at(i+1,j+1)
   if(Math.max(a[2],b[2],c[2],d[2])<=-.02)continue
   for(const tri of [[a,c,b],[b,c,d]] as P[][]){clip(tri,-.012,shore,.025);clip(tri,0,pool,.05)}
  }
  root.add(sheet(shore,mud),sheet(pool,water))
  // Things on and round the water, scattered where the field says.
  // Drawn as instances (one draw call per kind): the marsh is big.
  const rng=random(7041),o=new T.Object3D()
  const reeds:T.Matrix4[]=[],tails:T.Matrix4[]=[],scums:T.Matrix4[]=[],pads:T.Matrix4[]=[],logs:T.Matrix4[]=[]
  const put=(list:T.Matrix4[],x:number,y:number,z:number,rx:number,ry:number,rz:number,sx=1,sy=1,sz=1)=>{
   o.position.set(x,y,z);o.rotation.set(rx,ry,rz);o.scale.set(sx,sy,sz);o.updateMatrix();list.push(o.matrix.clone())
  }
  for(let k=0;k<size*size/30;k++){
   const x=x0+rng()*size,z=z0+rng()*size,w=wet(x,z)
   if(w<=-.012)continue
   if(w<.008){
    // Shore: a clump of reeds, some with cattails.
    if(rng()>.55)continue
    for(let r=0;r<5;r++){
     const h=.8+rng()*1.1,rx=x+(rng()-.5)*.9,rz=z+(rng()-.5)*.9
     put(reeds,rx,h/2,rz,(rng()-.5)*.25,0,(rng()-.5)*.25,1,h,1)
     if(rng()<.35)put(tails,rx,h+.05,rz,0,0,0)
    }
   }else if(rng()<.3){
    if(rng()<.45){const r=.6+rng()*1.4;put(scums,x,.055,z,-Math.PI/2,0,rng()*Math.PI,r,r*(.6+rng()*.4),1)}
    else{const r=.22+rng()*.18;put(pads,x,.06,z,-Math.PI/2,0,rng()*Math.PI*2,r,r,1)}
   }else if(rng()<.012){
    const length=2.5+rng()*2.5;o.rotation.order='YXZ';put(logs,x,.08,z,0,rng()*Math.PI,Math.PI/2,1,length,1);o.rotation.order='XYZ'
   }
  }
  const many=(geometry:T.BufferGeometry,paint:T.Material,list:T.Matrix4[],shadow=false)=>{
   if(!list.length)return
   const mesh=new T.InstancedMesh(geometry,paint,list.length);list.forEach((m,i)=>mesh.setMatrixAt(i,m))
   mesh.castShadow=shadow;mesh.receiveShadow=true;mesh.computeBoundingSphere();root.add(mesh)
  }
  many(new T.CylinderGeometry(.018,.03,1,5),reed,reeds)
  many(new T.CylinderGeometry(.055,.055,.26,6),cattail,tails)
  many(new T.CircleGeometry(1,10),scum,scums)
  many(new T.CircleGeometry(1,10,.35,Math.PI*2-.7),pad,pads)
  many(new T.CylinderGeometry(.22,.28,1,8),bark,logs,true)
 }
}
