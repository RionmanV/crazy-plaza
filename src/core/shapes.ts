import * as T from 'three'
const materials = new Map<number,T.MeshStandardMaterial>()
const cube = new T.BoxGeometry()
const ball = new T.SphereGeometry(1,12,8)
// One shared flat-shaded material per colour.
export function material(color:number){
  if(!materials.has(color)) materials.set(color,new T.MeshStandardMaterial({color,flatShading:true}))
  return materials.get(color)!
}
export function mesh(parent:T.Object3D, geo:T.BufferGeometry,color:number,x:number,y:number,z:number){
  const m=new T.Mesh(geo,material(color))
  parent.add(m); m.position.set(x,y,z); m.castShadow=m.receiveShadow=true
  return m
}
export function box(p:T.Object3D,c:number,x:number,y:number,z:number,w:number,h:number,d:number){
 const m=mesh(p,cube,c,x,y,z); m.scale.set(w,h,d);return m
}
export function oval(p:T.Object3D,c:number,x:number,y:number,z:number,w:number,h:number,d:number){
 const m=mesh(p,ball,c,x,y,z);m.scale.set(w,h,d);return m
}
export function cylinder(p:T.Object3D,c:number,x:number,y:number,z:number,top:number,base:number,h:number,n=16){
 return mesh(p,new T.CylinderGeometry(top,base,h,n),c,x,y,z)
}
