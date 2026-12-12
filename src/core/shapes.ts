import * as T from 'three'
import {texture,tileSize,type Surface} from './textures'
const materials = new Map<string,T.MeshStandardMaterial>()
const cube = new T.BoxGeometry()
const ball = new T.SphereGeometry(1,12,8)
// Few-sided shapes for scenery that appears thousands of times (bushes, leaves, flowers).
export const lowBall = new T.IcosahedronGeometry(1,0)
export const leaf = new T.OctahedronGeometry(1,0)
const sharedGeometries=new Set<T.BufferGeometry>([cube,ball,lowBall,leaf])
export function disposeScratch(root:T.Object3D){
 root.traverse(o=>{if(o instanceof T.Mesh&&!sharedGeometries.has(o.geometry))o.geometry.dispose()})
}

// See-through: when a building, a tower storey or a giant tree stands between the camera and
// the player, that whole object turns see-through (a fine dither, so it still reads as there)
// instead of a hole being cut around the duck. Each merged vertex carries the world box of the
// object it belongs to (xBoxMin/xBoxMax, see merge.ts); the vertex shader tests whether the line
// from the duck to the camera passes through that box. Only what is above the duck's feet fades,
// so the floor under it stays solid.
export const xray={player:{value:new T.Vector3(0,-100,0)},toCamera:{value:new T.Vector3(0,1,0)}}
// Objects built inside this group fade together (one box for all of them).
export function seeGroup(p:T.Object3D){const g=new T.Group();g.userData.seeBox=true;p.add(g);return g}
export function seeThrough<M extends T.Material>(m:M):M{
 m.onBeforeCompile=shader=>{
  shader.uniforms.xPlayer=xray.player;shader.uniforms.xToCam=xray.toCamera
  shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
attribute vec3 xBoxMin;
attribute vec3 xBoxMax;
uniform vec3 xPlayer;
uniform vec3 xToCam;
varying vec3 vXWorld;
varying float vXHide;
// Does the line from o toward the camera pass through the (slightly grown) box?
bool xHits(vec3 o){
 vec3 inv=1./xToCam,t0=(xBoxMin-vec3(.35)-o)*inv,t1=(xBoxMax+vec3(.35)-o)*inv;
 vec3 lo=min(t0,t1),hi=max(t0,t1);
 float a=max(max(lo.x,lo.y),lo.z),b=min(min(hi.x,hi.y),hi.z);
 return b>max(a,0.);
}`).replace('#include <project_vertex>',`#include <project_vertex>
vXWorld=(modelMatrix*vec4(transformed,1.0)).xyz;
vXHide=xPlayer.y>-999.&&xBoxMax.x>xBoxMin.x&&(xHits(xPlayer+vec3(0.,.25,0.))||xHits(xPlayer+vec3(0.,1.,0.)))?1.:0.;`)
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vXWorld;
varying float vXHide;
uniform vec3 xPlayer;`)
   .replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
 if(vXHide>.5&&vXWorld.y>xPlayer.y+.2){
  // 4x4 ordered dither: a fifth of the pixels stay, so it looks like frosted glass.
  ivec2 q=ivec2(mod(gl_FragCoord.xy,4.));
  int k=q.x+q.y*4;
  float bayer[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
  if(bayer[k]>2.)discard;
 }`)
 }
 m.customProgramCacheKey=()=>'xray2'
 return m
}
// Cutaway (like Project Zomboid): buildings are never made see-through. Instead, for the
// building the player is in (A), everything above the player's storey is not drawn and the
// walls on the camera's side of the player are cut down to knee-high stubs, so you look into
// the room from above. A building standing between the camera and a player outside (B) is not
// cut at all: the whole of it turns evenly see-through (a fine dither that fades in), so it still
// reads as a building and the duck behind it shows; what is inside it (floors, furniture, inner
// walls: anything within its footprint less a wall's thickness) is not drawn at all, so only the
// shell shows, at about 20%. Each merged vertex carries cutInfo =
// (building id + 1, 1 for floors/stairs that are never cut sideways); see merge.ts.
export const cut={a:{value:0},b:{value:0},fade:{value:0},floorA:{value:0},floorB:{value:0},player:{value:new T.Vector3(0,-100,0)},dir:{value:new T.Vector2(0,1)},
 // B's footprint (middle x, z, half width, half depth), its turn (cos, sin) and its top.
 bArea:{value:new T.Vector4()},bRot:{value:new T.Vector2(1,0)},bTop:{value:0}}
// Shader cache key of the cutaway material (merge.ts uses it to tell cut pieces apart).
export const cutKey='cut2'
export function cutaway<M extends T.Material>(m:M):M{
 m.side=T.DoubleSide
 // Shadows from the back faces like every other (closed) shape: drawing both sides into the
 // shadow map makes lit walls shade themselves in flickering stripes.
 m.shadowSide=T.BackSide
 m.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{cutA:cut.a,cutB:cut.b,cutFade:cut.fade,cutFloorA:cut.floorA,cutFloorB:cut.floorB,cutPlayer:cut.player,cutDir:cut.dir,
   cutBArea:cut.bArea,cutBRot:cut.bRot,cutBTop:cut.bTop})
  shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
attribute vec2 cutInfo;
varying vec2 vCut;
varying vec3 vCutWorld;`).replace('#include <project_vertex>',`#include <project_vertex>
vCut=cutInfo;vCutWorld=(modelMatrix*vec4(transformed,1.0)).xyz;`)
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
varying vec2 vCut;
varying vec3 vCutWorld;
uniform float cutA,cutB,cutFade,cutFloorA,cutFloorB,cutBTop;
uniform vec4 cutBArea;
uniform vec2 cutBRot;
uniform vec3 cutPlayer;
uniform vec2 cutDir;`)
   .replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
 float camSide=dot(vCutWorld.xz-cutPlayer.xz,cutDir);
 if(vCut.x>.5){
  if(abs(vCut.x-cutA)<.5){
   if(vCutWorld.y>cutFloorA+3.25)discard;
   if(vCut.y<.5&&vCutWorld.y>cutFloorA+1.05&&camSide>.35)discard;
  }else if(abs(vCut.x-cutB)<.5&&vCutWorld.y>cutFloorB+.15){
   vec2 rel=vCutWorld.xz-cutBArea.xy,inB=vec2(rel.x*cutBRot.x-rel.y*cutBRot.y,rel.x*cutBRot.y+rel.y*cutBRot.x);
   if(cutFade>.4&&abs(inB.x)<cutBArea.z-.6&&abs(inB.y)<cutBArea.w-.6&&vCutWorld.y<cutBTop-.4)discard;
   // 4x4 ordered dither: at full fade about a fifth of the pixels stay (frosted glass).
   ivec2 q=ivec2(mod(gl_FragCoord.xy,4.));
   int k=q.x+q.y*4;
   float bayer[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
   if(bayer[k]>=16.-cutFade*13.)discard;
  }
 }`)
   // Where a wall is cut, its inside shows: paint the cut faces a dark, even colour.
   .replace('#include <dithering_fragment>',`#include <dithering_fragment>
 if(!gl_FrontFacing)gl_FragColor.rgb=vec3(.2,.19,.18);`)
 }
 m.customProgramCacheKey=()=>cutKey
 return m
}
export type See=boolean|'cut'
const seeKey=(see:See)=>see==='cut'?'c':see?'x':''
const withSee=<M extends T.Material>(m:M,see:See)=>see==='cut'?cutaway(m):see?seeThrough(m):m
// One shared flat-shaded material per colour (and per colour that can be seen through or cut).
export function material(color:number,see:See=false){
 const key=color+seeKey(see)
 if(!materials.has(key)){const m=new T.MeshStandardMaterial({color,flatShading:true});materials.set(key,withSee(m,see))}
 return materials.get(key)!
}
// A textured surface (see textures.ts), tinted by `color`.
export function surface(kind:Surface,color=0xffffff,see:See=false){
 const key=kind+':'+color+seeKey(see)
 if(!materials.has(key)){
  const m=new T.MeshStandardMaterial({map:texture(kind),color,roughness:kind.includes('lass')?.45:.9,metalness:0})
  materials.set(key,withSee(m,see))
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
 {color=0xffffff,see=false,yaw=0,shadow=true}:{color?:number;see?:See;yaw?:number;shadow?:boolean}={}){
 const g=new T.BoxGeometry(w,h,d),uv=g.getAttribute('uv') as T.BufferAttribute,[su,sv]=tileSize[kind]
 // Faces in order +x, -x, +y, -y, +z, -z; each face is 4 vertices.
 const faces=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]]
 for(let f=0;f<6;f++)for(let v=0;v<4;v++){const i=f*4+v;uv.setXY(i,uv.getX(i)*faces[f][0]/su,uv.getY(i)*faces[f][1]/sv)}
 const m=new T.Mesh(g,surface(kind,color,see));m.position.set(x,y,z);m.rotation.y=yaw
 m.castShadow=shadow;m.receiveShadow=true;p.add(m)
 return m
}
// A flat horizontal patch with world-scaled texture (plazas, lawns), outlined by [x, z] points.
export function flat(p:T.Object3D,kind:Surface,outline:number[][],y:number,color=0xffffff,holes:number[][][]=[],see:See=false){
 const shape=new T.Shape(outline.map(([x,z])=>new T.Vector2(x,-z)))
 for(const hole of holes)shape.holes.push(new T.Path(hole.map(([x,z])=>new T.Vector2(x,-z))))
 const g=new T.ShapeGeometry(shape,12);g.rotateX(-Math.PI/2)
 const pos=g.getAttribute('position') as T.BufferAttribute,uv=g.getAttribute('uv') as T.BufferAttribute,[su,sv]=tileSize[kind]
 for(let i=0;i<pos.count;i++)uv.setXY(i,pos.getX(i)/su,pos.getZ(i)/sv)
 const m=new T.Mesh(g,surface(kind,color,see));m.position.y=y;m.receiveShadow=true;m.castShadow=false;p.add(m)
 return m
}
// Points around a circle (for flat round plazas).
export const circle=(x:number,z:number,r:number,n=48)=>Array.from({length:n},(_,i)=>[x+Math.cos(i/n*Math.PI*2)*r,z+Math.sin(i/n*Math.PI*2)*r])
export const rect=(x:number,z:number,w:number,d:number)=>[[x-w,z-d],[x+w,z-d],[x+w,z+d],[x-w,z+d]]
