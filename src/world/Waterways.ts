import * as T from 'three'
import {riverDistance,terrainFloor,riverLevel,pond} from '../../server/shared/world.mjs'
import {lakes,lakeBank,river,riverBankBounds,riverFlow} from '../../server/shared/terrain.mjs'
import {pool,lagoon,stream} from '../../server/shared/jungle.mjs'
import {distanceToLine} from '../../server/shared/curve.mjs'

// The river and the two lakes it joins, sunk below the grass: a sloped earth bank all round
// (the same slope ducks walk down: bankHeight) and one shared water surface over both lakes and
// the channel, so the river runs straight into each lake with no rim in between.
// The ground is sampled on a fine grid wherever there is bank or water; the grass plane has a
// matching hole cut in it (terrainGround), and grid points just outside sit under the grass.
const step=.6
const bounds=(x0:number,x1:number,z0:number,z1:number)=>({x0,x1,z0,z1})
const shore=(b:{x:number;z:number;r:number},x:number,z:number)=>Math.hypot(x-b.x,z-b.z)-b.r
type Basin=ReturnType<typeof bounds>&{level:number;edge:(x:number,z:number)=>number;zones?:ReturnType<typeof bounds>[]}
const reach=river.width/2+river.bank+step*3
const riverBasin:Basin={
 ...riverBankBounds,level:riverLevel,
 zones:[...lakes.map(({x,z,r})=>bounds(x-r-lakeBank-step*3,x+r+lakeBank+step*3,z-r-lakeBank-step*3,z+r+lakeBank+step*3)),
  ...river.points.slice(1).map(([x,z],i)=>{
   const [px,pz]=river.points[i]
   return bounds(Math.min(x,px)-reach,Math.max(x,px)+reach,Math.min(z,pz)-reach,Math.max(z,pz)+reach)
  })],
 edge:(x:number,z:number)=>Math.min(riverDistance(x,z)-river.width/2-river.bank,...lakes.map(l=>shore(l,x,z)-lakeBank))
}
export const jungleWaterBounds=bounds(Math.min(pool.x-pool.r,lagoon.x-lagoon.r)-3,Math.max(pool.x+pool.r,lagoon.x+lagoon.r)+3,
 Math.min(pool.z-pool.r,lagoon.z-lagoon.r)-3,Math.max(pool.z+pool.r,lagoon.z+lagoon.r)+3)
const jungleBasin={...jungleWaterBounds,level:0,edge:(x:number,z:number)=>Math.min(shore(pool,x,z),shore(lagoon,x,z),distanceToLine(x,z,stream.points)-stream.width/2)}
const pondBasin={...bounds(pond.x-pond.r-2,pond.x+pond.r+2,pond.z-pond.r-2,pond.z+pond.r+2),level:0,edge:(x:number,z:number)=>shore(pond,x,z)}
const basins=[riverBasin,jungleBasin,pondBasin]

// Sample only the columns alongside a shore or channel. Lakes may be moved far apart, so scanning
// their whole bounding rectangle would make the map build cost depend on all the empty land inside.
function grid(box:Basin){
 const nx=Math.ceil((box.x1-box.x0)/step)+1,nz=Math.ceil((box.z1-box.z0)/step)+1
 const columns:Array<[number,number][]|undefined>=[]
 for(const zone of box.zones??[box]){
  const left=Math.max(0,Math.floor((zone.x0-box.x0)/step)),right=Math.min(nx-1,Math.ceil((zone.x1-box.x0)/step))
  const near=Math.max(0,Math.floor((zone.z0-box.z0)/step)),far=Math.min(nz-1,Math.ceil((zone.z1-box.z0)/step))
  for(let i=left;i<=right;i++)(columns[i]??=[]).push([near,far])
 }
 const merged=columns.map(spans=>{
  const result:[number,number][]=[]
  for(const span of spans!.sort((a,b)=>a[0]-b[0])){
   const last=result.at(-1)
   if(last&&span[0]<=last[1]+1)last[1]=Math.max(last[1],span[1])
   else result.push(span)
  }
  return result
 })
 function* cells(quad=false){
  for(let i=0;i<nx-(quad?1:0);i++)for(const [lo,hi] of merged[i]??[]){
   for(let j=lo;j<=Math.min(hi,nz-(quad?2:1));j++)yield [i,j] as const
  }
 }
 return {nz,cells}
}

// Bank colours: grass at the top, bare earth in the middle, dark wet earth at the waterline.
const grass=new T.Color(0x9db46f),earth=new T.Color(0xa88d62),wet=new T.Color(0x76654a),scratch=new T.Color()
function bankColor(t:number,noise:number){
 if(t<.3)scratch.copy(grass).lerp(earth,t/.3)
 else scratch.copy(earth).lerp(wet,Math.min(1,(t-.3)/.7))
 return scratch.multiplyScalar(.94+noise*.12)
}

export class Waterways{
 private readonly time={value:0}
 private readonly submerged={value:0}
 constructor(scene:T.Scene){
  const water=waterMaterial(this.time,this.submerged)
  for(const basin of basins)this.build(scene,basin,water)
 }
 private build(scene:T.Scene,box:Basin,waterPaint:T.Material){
  const {nz,cells}=grid(box)
  const bank:number[]=[],bankColors:number[]=[],water:number[]=[],waterInfo:number[]=[]
  const heights=new Map<number,number>(),depths=new Map<number,number>()
  for(const [i,j] of cells()){
   const x=box.x0+i*step,z=box.z0+j*step,k=i*nz+j
   if(box.edge(x,z)>step*1.5)continue
   const floor=terrainFloor(x,z)
   if(floor<box.level)depths.set(k,box.level-floor)
   // The rendered bed follows the same depth used to stop a diving avatar.
   heights.set(k,Math.min(floor,-.03))
  }
  // Bank cells: any corner on the bank or at the water's edge (deep water needs no bed).
  const bankIndex=new Map<number,number>(),waterIndex=new Map<number,number>()
  const bankTris:number[]=[],waterTris:number[]=[]
  const vertex=(k:number,i:number,j:number)=>{
   let v=bankIndex.get(k)
   if(v!==undefined)return v
   v=bank.length/3;bankIndex.set(k,v)
   const x=box.x0+i*step,z=box.z0+j*step,y=heights.get(k)!
   bank.push(x,y,z)
   const t=Math.min(1,Math.max(0,-y/(-riverLevel+1))),noise=Math.sin(x*1.7+z*.9)*Math.cos(z*1.3-x*.4)*.5+.5
   const c=bankColor(t,noise);bankColors.push(c.r,c.g,c.b)
   return v
  }
  const flow=new T.Vector2()
  const waterVertex=(k:number,i:number,j:number)=>{
   let v=waterIndex.get(k)
   if(v!==undefined)return v
   v=water.length/3;waterIndex.set(k,v)
   const x=box.x0+i*step,z=box.z0+j*step
   water.push(x,box.level+.012,z)
   const f=box===riverBasin?riverFlow(x,z,true):undefined;flow.set(f?.x??0,f?.z??0)
   waterInfo.push(depths.get(k)??0,flow.x,flow.y)
   return v
  }
  for(const [i,j] of cells(true)){
   const a=i*nz+j,b=(i+1)*nz+j,c=(i+1)*nz+j+1,d=i*nz+j+1
   if(!heights.has(a)||!heights.has(b)||!heights.has(c)||!heights.has(d))continue
   const va=vertex(a,i,j),vb=vertex(b,i+1,j),vc=vertex(c,i+1,j+1),vd=vertex(d,i,j+1)
   bankTris.push(va,vd,vb,vb,vd,vc)
   if(depths.has(a)||depths.has(b)||depths.has(c)||depths.has(d)){
    const wa=waterVertex(a,i,j),wb=waterVertex(b,i+1,j),wc=waterVertex(c,i+1,j+1),wd=waterVertex(d,i,j+1)
    waterTris.push(wa,wd,wb,wb,wd,wc)
   }
  }
  const ground=new T.BufferGeometry()
  ground.setAttribute('position',new T.Float32BufferAttribute(bank,3))
  ground.setAttribute('color',new T.Float32BufferAttribute(bankColors,3))
  ground.setIndex(bankTris);ground.computeVertexNormals()
  const bedPaint=new T.MeshStandardMaterial({vertexColors:true,roughness:1})
  bedPaint.userData.noSnow=true
  const banks=new T.Mesh(ground,bedPaint)
  banks.receiveShadow=true;banks.name='river banks'
  scene.add(banks)
  const surface=new T.BufferGeometry()
  surface.setAttribute('position',new T.Float32BufferAttribute(water,3))
  surface.setAttribute('waterInfo',new T.Float32BufferAttribute(waterInfo,3))
  surface.setAttribute('normal',new T.Float32BufferAttribute(new Float32Array(water.length).map((_,n)=>n%3===1?1:0),3))
  surface.setIndex(waterTris)
  const waterMesh=new T.Mesh(surface,waterPaint)
  waterMesh.receiveShadow=true;waterMesh.name='natural water surface'
  scene.add(waterMesh)
 }
 update(dt:number,submerged:number){
  this.time.value=(this.time.value+dt)%3600
  this.submerged.value=submerged
 }
}

// The water: deep teal in the middle shading to clear green at the edges, a band of soft foam
// along the banks, ripples that drift downstream in the river (and wander slowly on the lakes)
// and catch the sun as little sparkles. Lit like everything else (day and night follow the sun).
function waterMaterial(time:{value:number},submerged:{value:number}){
 const material=new T.MeshStandardMaterial({color:0xffffff,roughness:.16,metalness:0,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true})
 material.onBeforeCompile=shader=>{
  shader.uniforms.waterTime=time
  shader.uniforms.submerged=submerged
  shader.vertexShader=shader.vertexShader
   .replace('#include <common>','#include <common>\nattribute vec3 waterInfo;\nvarying vec3 vWaterInfo;\nvarying vec2 vWaterPos;')
   .replace('#include <begin_vertex>','#include <begin_vertex>\nvWaterInfo=waterInfo;\nvWaterPos=(modelMatrix*vec4(position,1.)).xz;')
  shader.fragmentShader=shader.fragmentShader
   .replace('#include <common>',`#include <common>
uniform float waterTime;
uniform float submerged;
varying vec3 vWaterInfo;
varying vec2 vWaterPos;
// Ripple height field: a few travelling waves, carried along by the current.
float ripple(vec2 p){
 vec2 f=vWaterInfo.yz;
 vec2 q=p-f*waterTime*1.6;
 float h=sin(q.x*1.3+waterTime*1.1)*.5+sin(q.y*1.7-waterTime*.9)*.5;
 h+=sin((q.x+q.y)*2.9+waterTime*2.)*.25+sin((q.x-q.y)*3.7-waterTime*1.7)*.2;
 h+=sin(dot(q,vec2(5.3,-4.1))+waterTime*3.1)*.1;
 return h;
}`)
   .replace('#include <color_fragment>',`#include <color_fragment>
 float waterDepth=vWaterInfo.x;
 if(waterDepth<.016)discard;
 diffuseColor.a=gl_FrontFacing?mix(.64,.17,submerged):.42;
 vec3 shallowWater=vec3(.45,.78,.74),deepWater=vec3(.12,.42,.55);
 diffuseColor.rgb=mix(shallowWater,deepWater,smoothstep(.1,2.6,waterDepth));
 // Foam along the banks, breaking up and drifting.
 float edge=1.-smoothstep(.0,.55,waterDepth);
 float broken=.55+.45*sin(vWaterPos.x*2.3+vWaterPos.y*1.9+waterTime*1.4)*sin(vWaterPos.y*3.1-waterTime);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.97,.96),clamp(edge*broken*1.15,0.,.85));
 // Lighter crests where the ripples rise.
 float crest=ripple(vWaterPos);
 diffuseColor.rgb+=vec3(.05,.07,.07)*smoothstep(.6,1.2,crest);`)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 {
  float e=.15,h0=ripple(vWaterPos);
  vec2 slope=vec2(ripple(vWaterPos+vec2(e,0.))-h0,ripple(vWaterPos+vec2(0.,e))-h0)/e;
  vec3 bent=normalize(vec3(-slope.x*.09,1.,-slope.y*.09));
  normal=normalize((viewMatrix*vec4(bent,0.)).xyz)*(gl_FrontFacing?1.:-1.);
 }`)
 }
 material.customProgramCacheKey=()=>'plaza-water'
 return material
}

// The outline of the sunken ground (river, lakes and their banks together), traced from the same
// grid (marching squares) just outside the top of the banks: the holes cut in the grass plane.
let jungleShore:T.Vector2[][]|undefined
export const jungleWaterOutlines=()=>jungleShore??=waterOutlines(jungleBasin)
export const waterwayOutlines=()=>[...waterOutlines(riverBasin),...jungleWaterOutlines(),...waterOutlines(pondBasin)]
function waterOutlines(box:Basin):T.Vector2[][]{
 const {nz,cells}=grid(box)
 const margin=.1
 const field=new Map<number,number>()
 for(const [i,j] of cells()){
  const x=box.x0+i*step,z=box.z0+j*step
  const value=box.edge(x,z)-margin
  if(value<.9)field.set(i*nz+j,value)
 }
 // Edge crossing points, keyed by edge: horizontal (i,j)-(i+1,j) and vertical (i,j)-(i,j+1).
 const at=(i:number,j:number)=>field.get(i*nz+j)??.9
 const point=(key:string)=>{
  const [kind,si,sj]=[key[0],...key.slice(1).split(',').map(Number)] as [string,number,number]
  const a=at(si,sj),b=kind==='h'?at(si+1,sj):at(si,sj+1),t=a/(a-b)
  const x=box.x0+(si+(kind==='h'?t:0))*step,z=box.z0+(sj+(kind==='v'?t:0))*step
  return new T.Vector2(x,-z)
 }
 const links=new Map<string,string[]>()
 const link=(p:string,q:string)=>{(links.get(p)??links.set(p,[]).get(p)!).push(q);(links.get(q)??links.set(q,[]).get(q)!).push(p)}
 for(const [i,j] of cells(true)){
  const c=(at(i,j)<0?1:0)|(at(i+1,j)<0?2:0)|(at(i+1,j+1)<0?4:0)|(at(i,j+1)<0?8:0)
  if(c===0||c===15)continue
  const bottom='h'+i+','+j,right='v'+(i+1)+','+j,top='h'+i+','+(j+1),left='v'+i+','+j
  const pairs:Record<number,[string,string][]>={1:[[left,bottom]],2:[[bottom,right]],3:[[left,right]],4:[[right,top]],5:[[left,top],[bottom,right]],6:[[bottom,top]],7:[[left,top]],
   8:[[top,left]],9:[[top,bottom]],10:[[top,right],[left,bottom]],11:[[top,right]],12:[[right,left]],13:[[right,bottom]],14:[[bottom,left]]}
  for(const [p,q] of pairs[c])link(p,q)
 }
 const loops:T.Vector2[][]=[],used=new Set<string>()
 for(const start of links.keys()){
  if(used.has(start))continue
  const loop:T.Vector2[]=[];let previous='',current=start
  while(!used.has(current)){
   used.add(current);loop.push(point(current))
   const next=(links.get(current)??[]).find(k=>k!==previous&&!used.has(k))
   if(!next)break
   previous=current;current=next
  }
  if(loop.length>8)loops.push(loop)
 }
 return loops
}
