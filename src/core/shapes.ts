import * as T from 'three'
import {texture,tileSize,type Surface} from './textures'
const materials = new Map<string,T.MeshStandardMaterial>()
const cube = new T.BoxGeometry()
const ball = new T.SphereGeometry(1,12,8)
// Few-sided shapes for scenery that appears thousands of times (bushes, leaves, flowers).
export const lowBall = new T.IcosahedronGeometry(1,0)
export const leaf = new T.OctahedronGeometry(1,0)

// See-through: tall things between the camera and the player (city buildings, the towers, giant
// trees) leave a round hole around the player, so the duck never disappears behind them.
// The hole is a cylinder along the view direction; only what is above the player's feet and
// on the camera's side of the player is cut, with a dithered rim.
export const xray={player:{value:new T.Vector3(0,-100,0)},toCamera:{value:new T.Vector3(0,1,0)},radius:{value:3.4}}
export function seeThrough<M extends T.Material>(m:M):M{
 m.onBeforeCompile=shader=>{
  shader.uniforms.xPlayer=xray.player;shader.uniforms.xToCam=xray.toCamera;shader.uniforms.xRadius=xray.radius
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vXWorld;')
   .replace('#include <project_vertex>','#include <project_vertex>\nvXWorld=(modelMatrix*vec4(transformed,1.0)).xyz;')
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vXWorld;\nuniform vec3 xPlayer;\nuniform vec3 xToCam;\nuniform float xRadius;')
   .replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
 {
  vec3 xd=vXWorld-xPlayer;
  float along=dot(xd,xToCam);
  if(along>.3&&vXWorld.y>xPlayer.y+.3){
   float r=length(xd-xToCam*along)/xRadius;
   float noise=fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*43758.5453);
   if(r<.72||(r<1.&&noise>(r-.72)/.28))discard;
  }
 }`)
 }
 m.customProgramCacheKey=()=>'xray'
 return m
}
// One shared flat-shaded material per colour (and per colour that can be seen through).
export function material(color:number,see=false){
 const key=color+(see?'x':'')
 if(!materials.has(key)){const m=new T.MeshStandardMaterial({color,flatShading:true});materials.set(key,see?seeThrough(m):m)}
 return materials.get(key)!
}
// A textured surface (see textures.ts), tinted by `color`.
export function surface(kind:Surface,color=0xffffff,see=false){
 const key=kind+':'+color+(see?'x':'')
 if(!materials.has(key)){
  const m=new T.MeshStandardMaterial({map:texture(kind),color,roughness:kind.includes('lass')?.45:.9,metalness:0})
  materials.set(key,see?seeThrough(m):m)
 }
 return materials.get(key)!
}
export function mesh(parent:T.Object3D, geo:T.BufferGeometry,color:number|T.Material,x:number,y:number,z:number){
  const m=new T.Mesh(geo,typeof color==='number'?material(color):color)
  parent.add(m); m.position.set(x,y,z); m.castShadow=m.receiveShadow=true
  return m
}
export function box(p:T.Object3D,c:number|T.Material,x:number,y:number,z:number,w:number,h:number,d:number){
 const m=mesh(p,cube,c,x,y,z); m.scale.set(w,h,d);return m
}
export function oval(p:T.Object3D,c:number|T.Material,x:number,y:number,z:number,w:number,h:number,d:number){
 const m=mesh(p,ball,c,x,y,z);m.scale.set(w,h,d);return m
}
// A cheap rounded lump (icosahedron) for scenery.
export function blob(p:T.Object3D,c:number|T.Material,x:number,y:number,z:number,w:number,h:number,d:number){
 const m=mesh(p,lowBall,c,x,y,z);m.scale.set(w,h,d);return m
}
export function cylinder(p:T.Object3D,c:number|T.Material,x:number,y:number,z:number,top:number,base:number,h:number,n=16){
 return mesh(p,new T.CylinderGeometry(top,base,h,n),c,x,y,z)
}
// A box whose texture keeps its real-world size on every face (a 30 m wall shows five window
// bays, not one stretched one). w/h/d are full sizes; yaw turns it about its centre.
export function textured(p:T.Object3D,kind:Surface,x:number,y:number,z:number,w:number,h:number,d:number,
 {color=0xffffff,see=false,yaw=0,shadow=true}:{color?:number;see?:boolean;yaw?:number;shadow?:boolean}={}){
 const g=new T.BoxGeometry(w,h,d),uv=g.getAttribute('uv') as T.BufferAttribute,[su,sv]=tileSize[kind]
 // Faces in order +x, -x, +y, -y, +z, -z; each face is 4 vertices.
 const faces=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]]
 for(let f=0;f<6;f++)for(let v=0;v<4;v++){const i=f*4+v;uv.setXY(i,uv.getX(i)*faces[f][0]/su,uv.getY(i)*faces[f][1]/sv)}
 const m=new T.Mesh(g,surface(kind,color,see));m.position.set(x,y,z);m.rotation.y=yaw
 m.castShadow=shadow;m.receiveShadow=true;p.add(m)
 return m
}
// A flat horizontal patch with world-scaled texture (plazas, lawns), outlined by [x, z] points.
export function flat(p:T.Object3D,kind:Surface,outline:number[][],y:number,color=0xffffff,holes:number[][][]=[]){
 const shape=new T.Shape(outline.map(([x,z])=>new T.Vector2(x,-z)))
 for(const hole of holes)shape.holes.push(new T.Path(hole.map(([x,z])=>new T.Vector2(x,-z))))
 const g=new T.ShapeGeometry(shape,12);g.rotateX(-Math.PI/2)
 const pos=g.getAttribute('position') as T.BufferAttribute,uv=g.getAttribute('uv') as T.BufferAttribute,[su,sv]=tileSize[kind]
 for(let i=0;i<pos.count;i++)uv.setXY(i,pos.getX(i)/su,pos.getZ(i)/sv)
 const m=new T.Mesh(g,surface(kind,color));m.position.y=y;m.receiveShadow=true;m.castShadow=false;p.add(m)
 return m
}
// Points around a circle (for flat round plazas).
export const circle=(x:number,z:number,r:number,n=48)=>Array.from({length:n},(_,i)=>[x+Math.cos(i/n*Math.PI*2)*r,z+Math.sin(i/n*Math.PI*2)*r])
export const rect=(x:number,z:number,w:number,d:number)=>[[x-w,z-d],[x+w,z-d],[x+w,z+d],[x-w,z+d]]
