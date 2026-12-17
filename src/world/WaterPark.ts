import {exteriorCut} from './Ghost'
import * as T from 'three'
import {box,cylinder,material,mesh,oval,cutaway,cut,seeGroup,type See} from '../core/shapes'
import {sign,texture} from '../core/textures'
import {hallCutId} from './InteriorLighting'
import {
 wavePool,waveWalls,lazyRiver,caveRiver,lazyAt,caveAt,divingPool,diveDeck,diveTower,diveLadder,parkDeck,parkEntrance,parkBridges,parkBridgeSteps,
 tubeStations,dolphinStation,parkMaxDepth,parkWallSlope,parkDepth,parkEdge,insidePark,wallOutline,wallSolids,wallHeight,wallThick,parkGate,
 hall,hallSolids,hallColumns,hallPlanters,hallPools,mezzanine,hallStair,foodStalls,foodTables,foodChairs,tubeShop,slideTower,slideLadder,slidePath,splashPool,sunbeds,
 parkCave,wavePoint,waveSpan,inHall,type ParkWave,
 outdoorRestaurant,churrosCart,cabanas,cabanaBeds,playPool,playPillar,playBucket,bucketCycle,bucketDump,waterCannons,bucketPhase,cannonRange,cannonReach,parkOutdoorSpring,
 waterRides,rideTower,rideTowerLadder,boomPool,loopPool,adventurePool,raftPool,fortressDecks,fortressSteps,raftLift,raftTrack,raftLiftEnd,
} from '../../server/shared/waterpark.mjs'
import {clearAt} from '../../server/shared/world.mjs'

const cream=0xe9e0c9,teal=0x4aaeb3,coral=0xdb7563,stone=0xc9b28d,stoneDark=0xa89270,roofRed=0xc8553f
const wallRun=parkMaxDepth/parkWallSlope
const waterTime={value:0},waterSubmerged={value:0}
// basin.x<0: the depth is stored in the uv's y (metres): the park's one water surface.
const waterPaint=(halfWidth:number,halfLength:number)=>new T.ShaderMaterial({
 transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
 uniforms:{clock:waterTime,submerged:waterSubmerged,basin:{value:new T.Vector2(halfWidth,halfLength)},wallRun:{value:wallRun}},
 vertexShader:`varying vec3 worldAt;varying vec2 waterUv;
 void main(){
  worldAt=(modelMatrix*vec4(position,1.)).xyz;
  waterUv=uv;
  gl_Position=projectionMatrix*viewMatrix*vec4(worldAt,1.);
 }`,
 fragmentShader:`uniform float clock,submerged,wallRun;uniform vec2 basin;
 varying vec3 worldAt;varying vec2 waterUv;
 void main(){
  vec2 p=worldAt.xz*.68;
  float first=sin(p.y+p.x*.22+sin(p.x*.73+clock*.54)*.83-clock*1.30);
  float second=sin(p.y*.63-p.x*.52+sin(p.x*.54-clock*.38)*.72+clock*.91);
  float glint=smoothstep(.87,1.,first)*smoothstep(.25,.95,second);
  // Rectangular pools use their UVs. The river strip stores its cross-channel distance in metres / 2.4.
  vec2 edge=(1.-abs(waterUv*2.-1.))*basin;
  float distanceToBank=basin.x<0.?waterUv.y/3.*(wallRun+.5):basin.y>0.?min(edge.x,edge.y):min(waterUv.y*2.4,basin.x*2.-waterUv.y*2.4);
  float depth=smoothstep(0.,wallRun+.5,distanceToBank);
  float grazing=1.-abs(normalize(cameraPosition-worldAt).y);
  float reflection=grazing*grazing*grazing;
  vec3 tint=mix(vec3(.30,.78,.80),vec3(.06,.48,.62),depth);
  vec3 color=mix(tint,vec3(.48,.74,.84),reflection*.68+glint*.17);
  float opacity=mix(.08,.24,depth)+reflection*.12+glint*.08;
  gl_FragColor=vec4(color,mix(opacity,.20+reflection*.10,submerged));
  #include <colorspace_fragment>
 }`
})
const turned=(m:T.Object3D,yaw:number)=>{m.rotation.y=yaw;return m}
// A box turned by yaw (local x along (cos yaw, -sin yaw), the obstacles' convention).
const tbox=(p:T.Object3D,c:number|T.Material,x:number,y:number,z:number,w:number,h:number,d:number,yaw:number)=>turned(box(p,c,x,y,z,w,h,d),yaw)

// ---- Depth map --------------------------------------------------------------------------------
// The park's depth on a half-metre grid over the whole deck. Only blocks with water nearby are
// sampled finely (most of the park is dry deck).
type Grid={step:number;x0:number;z0:number;cols:number;rows:number;depth:Float32Array;edge:Float32Array}
let depthGrid:Grid|null=null
function wetGrid():Grid{
 if(depthGrid)return depthGrid
 const step=.5,x0=parkDeck.x-parkDeck.w,z0=parkDeck.z-parkDeck.d
 const cols=Math.ceil(parkDeck.w*2/step)+1,rows=Math.ceil(parkDeck.d*2/step)+1
 const depth=new Float32Array(cols*rows),edge=new Float32Array(cols*rows).fill(-3)
 const block=8,bc=Math.ceil(cols/block),br=Math.ceil(rows/block),wet=new Uint8Array(bc*br)
 const probes=[[0,0],[1,0],[0,1],[1,1],[.5,.5],[.5,0],[0,.5],[1,.5],[.5,1]]
 for(let j=0;j<br;j++)for(let i=0;i<bc;i++){
  if(probes.some(([a,b])=>parkDepth(x0+(i+a)*block*step,z0+(j+b)*block*step)>0))wet[j*bc+i]=1
 }
 for(let j=0;j<br;j++)for(let i=0;i<bc;i++){
  let near=false
  for(let dj=-1;dj<=1&&!near;dj++)for(let di=-1;di<=1;di++){
   const ii=i+di,jj=j+dj
   if(ii>=0&&jj>=0&&ii<bc&&jj<br&&wet[jj*bc+ii]){near=true;break}
  }
  if(!near)continue
  for(let r=j*block;r<Math.min(rows,(j+1)*block+1);r++)for(let c=i*block;c<Math.min(cols,(i+1)*block+1);c++){
   const x=x0+c*step,z=z0+r*step
   edge[r*cols+c]=parkEdge(x,z);depth[r*cols+c]=edge[r*cols+c]>0?parkDepth(x,z):0
  }
 }
 depthGrid={step,x0,z0,cols,rows,depth,edge}
 return depthGrid
}
// The water's edge as a texture (how far inside the edge, -1..1 m), for leaving the water out of
// the deck and the hall floor: blended between samples it draws a clean line, not steps.
let wetTexture:T.DataTexture|null=null
function keepDry(m:T.MeshStandardMaterial,key:string,hallHole:boolean){
 const {step,x0,z0,cols,rows,edge}=wetGrid()
 if(!wetTexture){
  const data=new Uint8Array(cols*rows)
  for(let i=0;i<data.length;i++)data[i]=Math.round((Math.max(-1,Math.min(1,edge[i]))+1)*127.5)
  wetTexture=new T.DataTexture(data,cols,rows,T.RedFormat,T.UnsignedByteType)
  // One byte per texel and rows of any width: no row padding (else the map shears).
  wetTexture.unpackAlignment=1
  wetTexture.magFilter=wetTexture.minFilter=T.LinearFilter;wetTexture.needsUpdate=true
 }
 const uniforms={
  parkWet:{value:wetTexture},parkGrid:{value:new T.Vector4(x0,z0,1/(cols*step),1/(rows*step))},
  parkCell:{value:new T.Vector2(.5/cols,.5/rows)},parkHall:{value:new T.Vector4(hall.x0,hall.z0,hall.x1,hall.z1)},
 }
 m.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,uniforms)
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vParkXZ;')
   .replace('#include <project_vertex>','#include <project_vertex>\nvParkXZ=(modelMatrix*vec4(transformed,1.)).xz;')
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
varying vec2 vParkXZ;
uniform sampler2D parkWet;uniform vec4 parkGrid,parkHall;uniform vec2 parkCell;`)
   .replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
 if(texture(parkWet,(vParkXZ-parkGrid.xy)*parkGrid.zw+parkCell).r>.5)discard;
 ${hallHole?'if(vParkXZ.x>parkHall.x&&vParkXZ.x<parkHall.z&&vParkXZ.y>parkHall.y&&vParkXZ.y<parkHall.w)discard;':''}`)
 }
 m.customProgramCacheKey=()=>key
 m.userData.noSnow=true
 return m
}

// ---- Water: one surface over one tiled basin ----------------------------------------------------
// All the park's water (the river and its arm, the lagoon, the pools) is a single see-through
// surface over a single basin, both made from the depth map: no seams where channels meet, and
// the same water everywhere. The basin is tiled like a real pool, pale in the shallows and a
// deeper aqua where it is deep. The grid points just outside the water are moved onto the
// water's edge itself, so the banks are smooth lines and curves.
function waterBody(scene:T.Scene){
 const {step,x0,z0,cols,rows,depth,edge}=wetGrid()
 const index=new Int32Array(cols*rows).fill(-1)
 const bed:number[]=[],top:number[]=[],uv:number[]=[],tileUv:number[]=[],colors:number[]=[],tris:number[]=[]
 const shallow=new T.Color(0xe4f7f4),deep=new T.Color(0x86d3df),c=new T.Color(),h=.05
 const vertex=(i:number,j:number)=>{
  const k=j*cols+i
  if(index[k]<0){
   index[k]=bed.length/3
   let x=x0+i*step,z=z0+j*step,d=depth[k]
   const e=edge[k]
   if(e<=0){
    const gx=parkEdge(x+h,z)-parkEdge(x-h,z),gz=parkEdge(x,z+h)-parkEdge(x,z-h),g=Math.hypot(gx,gz)
    if(g>1e-6){x-=e*gx/g;z-=e*gz/g}
    d=0
   }
   bed.push(x,-d,z);top.push(x,0,z);uv.push(0,d);tileUv.push(x/2.4,-z/2.4)
   c.copy(shallow).lerp(deep,Math.min(1,d/2.6))
   colors.push(c.r,c.g,c.b)
  }
  return index[k]
 }
 for(let j=0;j<rows-1;j++)for(let i=0;i<cols-1;i++){
  const k=j*cols+i
  if(edge[k]<=0&&edge[k+1]<=0&&edge[k+cols]<=0&&edge[k+cols+1]<=0)continue
  const a=vertex(i,j),b=vertex(i+1,j),cc=vertex(i,j+1),dd=vertex(i+1,j+1)
  tris.push(a,cc,b,b,cc,dd)
 }
 const basin=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(bed,3))
 basin.setAttribute('color',new T.Float32BufferAttribute(colors,3));basin.setAttribute('uv',new T.Float32BufferAttribute(tileUv,2))
 basin.setIndex(tris);basin.computeVertexNormals()
 const paint=new T.MeshStandardMaterial({map:texture('tile'),vertexColors:true,roughness:.5,side:T.DoubleSide});paint.userData.noSnow=true
 // Its own shader key: a plain key could share another material's compiled (snow-coated) program.
 paint.customProgramCacheKey=()=>'parkBasin'
 const floor=new T.Mesh(basin,paint);floor.receiveShadow=true;scene.add(floor)
 const sheet=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(top,3))
 sheet.setAttribute('uv',new T.Float32BufferAttribute(uv,2));sheet.setIndex(tris.slice())
 const surface=new T.Mesh(sheet,waterPaint(-1,-1));surface.position.y=.042;scene.add(surface)
}

// ---- Deck: one smooth coated floor, like the soft sand-coloured paving of a real water park -----
function foamTexture(){
 const canvas=document.createElement('canvas'),n=256;canvas.width=canvas.height=n
 const g=canvas.getContext('2d')!
 g.fillStyle='#ffffff';g.fillRect(0,0,n,n)
 let seed=11
 const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647}
 // Large soft blotches (a coating is never perfectly even)…
 for(let i=0;i<70;i++){
  const x=rnd()*n,y=rnd()*n,r=14+rnd()*44,light=rnd()<.5
  for(const [dx,dy] of [[0,0],[n,0],[-n,0],[0,n],[0,-n]]){
   const grad=g.createRadialGradient(x+dx,y+dy,0,x+dx,y+dy,r)
   grad.addColorStop(0,light?'rgba(255,255,255,.05)':'rgba(140,100,60,.025)');grad.addColorStop(1,'rgba(0,0,0,0)')
   g.fillStyle=grad;g.fillRect(x+dx-r,y+dy-r,r*2,r*2)
  }
 }
 // …and fine pores, like foam.
 for(let i=0;i<5200;i++){
  const x=rnd()*n,y=rnd()*n,s=.4+rnd()*.8
  g.fillStyle=rnd()<.6?'rgba(255,255,255,.35)':'rgba(120,85,50,.06)'
  g.beginPath();g.arc(x,y,s,0,Math.PI*2);g.fill()
 }
 const tex=new T.CanvasTexture(canvas);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 return tex
}
function deck(scene:T.Scene){
 const geometry=new T.ShapeGeometry(parkDeckOutline()).rotateX(-Math.PI/2)
 const p=geometry.getAttribute('position'),uv=geometry.getAttribute('uv')
 for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/3,p.getZ(i)/3)
 const paint=keepDry(new T.MeshStandardMaterial({map:foamTexture(),color:0xf2dfbd,roughness:1,metalness:0}),'parkDeck',true)
 const floor=new T.Mesh(geometry,paint);floor.position.y=.002;floor.receiveShadow=true;scene.add(floor)
}
// The hole the meadow leaves for the park (Landscape.ts): the wall's outline.
export function parkDeckOutline(){
 return new T.Shape(wallOutline.map(([x,z])=>new T.Vector2(x,-z)))
}

// ---- Pool rims (diving pool, splash pool) -----------------------------------------------------
type Rect={x:number;z:number;w:number;d:number}
function rim(parent:T.Group,area:Rect){
 const {x,z,w,d}=area
 for(const side of [-1,1]){
  box(parent,teal,x,.078,z+side*(d+.14),w*2+.45,.14,.25)
  box(parent,teal,x+side*(w+.14),.078,z,.25,.14,d*2)
  for(let i=-w+2;i<w;i+=4)box(parent,0xf8eee2,x+i,.16,z+side*(d+.15),1.75,.045,.26)
 }
}

// ---- Wave pool: the walled rectangle, the wave wall at its end, islands -----------------------
function wavePoolDressing(parent:T.Group,scene:T.Scene){
 const {ux,uz,nx,nz,half,length}=wavePool
 // Tall walls down both sides of the rectangle, as far as its mouth, with arches and pillars.
 for(const w of waveWalls){
  tbox(parent,0xe8d6b8,w.x,w.top/2,w.z,w.w*2,w.top,w.d*2,w.yaw)
  tbox(parent,0xc7a47c,w.x,w.top+.15,w.z,w.w*2+.5,.3,w.d*2+.35,w.yaw)
  tbox(parent,teal,w.x,.35,w.z,w.w*2+.06,.5,w.d*2+.08,w.yaw)
  const side=Math.sign((w.x-wavePool.x)*nx+(w.z-wavePool.z)*nz)
  for(let s=3;s<length;s+=6){
   const p=wavePoint(s,side*(half+.7))
   tbox(parent,0xf2e6cf,p.x,(w.top+.9)/2,p.z,.9,w.top+.9,w.d*2+.3,w.yaw)
   const a=wavePoint(s+3,side*(half-.02))
   tbox(parent,0x2f6f7a,a.x,2.3,a.z,2.4,2.6,.08,w.yaw)
  }
 }
 // The wave wall (파도 벽) at the channel's end: a tall facade with arches, like a seaside town.
 const back=wavePoint(-2.6,0),facadeYaw=Math.atan2(-nz,nx)
 tbox(parent,0xe8d6b8,back.x,5,back.z,half*2+6,10,4.4,facadeYaw)
 tbox(parent,0xc7a47c,back.x,10.3,back.z,half*2+7,.6,5,facadeYaw)
 for(let k=-3;k<=3;k++){
  const a=wavePoint(-.35,k*4.4)
  const arch=tbox(parent,0x2f6f7a,a.x,3.1,a.z,2.6,4.2,.3,facadeYaw);arch.castShadow=false
  const top=cylinder(parent,0x2f6f7a,a.x,5.2,a.z,1.3,1.3,.3,16);top.rotation.set(0,facadeYaw,0);top.rotateX(Math.PI/2)
  const pillar=wavePoint(-.3,k*4.4+2.2);if(Math.abs(k)<3)tbox(parent,0xf2e6cf,pillar.x,3.3,pillar.z,.7,6.6,.6,facadeYaw)
 }
 for(const side of [-1,1]){
  const t=wavePoint(-2.6,side*(half+4.2))
  cylinder(parent,0xe3c9a0,t.x,6.5,t.z,2.2,2.4,13,14)
  const roof=new T.Mesh(new T.ConeGeometry(2.9,3.4,14),material(roofRed));roof.position.set(t.x,14.7,t.z);roof.castShadow=true;parent.add(roof)
 }
 const board=new T.Mesh(new T.PlaneGeometry(16,2.4),sign('🌊 파도풀 🌊','#2a7f8c','#fff6dc',640,96))
 const front=wavePoint(.25,0);board.position.set(front.x,8.4,front.z);board.rotation.y=Math.atan2(ux,uz);scene.add(board)
 for(const island of wavePool.islands){
  const cx=island.reduce((s,p)=>s+p[0],0)/island.length,cz=island.reduce((s,p)=>s+p[1],0)/island.length
  palm(parent,cx,cz,5.5);palm(parent,cx+2.4,cz-1.6,4.4)
 }
}
function palm(parent:T.Object3D,x:number,z:number,height=5,see:See=false){
 const lean=new T.Group();lean.position.set(x,0,z);lean.rotation.z=.08;lean.rotation.y=x*.7;parent.add(lean)
 for(let i=0;i<5;i++){const s=cylinder(lean,material(0x9a7350,see),0,(i+.5)*height/5,0,.2-i*.018,.24-i*.018,height/5,8);s.rotation.x=Math.sin(i)*.04}
 for(let i=0;i<7;i++){
  const a=i/7*Math.PI*2,leaf=oval(lean,material(i%2?0x4f9e4a:0x63b257,see),Math.cos(a)*1.5,height-.1,Math.sin(a)*1.5,2.2,.12,.55)
  leaf.rotation.y=-a;leaf.rotation.z=-.35
 }
 oval(lean,material(0x7b5a3a,see),0,height-.25,0,.45,.35,.45)
}

// ---- Diving tower (unchanged, at its new place) ----------------------------------------------
function buildDiveTower(parent:T.Group){
 const t=diveTower,board=diveDeck,steel=0xc7d0d6
 const shaftTop=board.bottom
 const bands=[0,shaftTop*.29,shaftTop*.29+.18,shaftTop*.62,shaftTop*.62+.18,shaftTop]
 for(let i=1;i<bands.length;i++){
  const lo=bands[i-1],hi=bands[i]
  box(parent,i%2?teal:cream,t.x,(lo+hi)/2,t.z,t.w*2,hi-lo,t.d*2).receiveShadow=false
 }
 const length=board.z+board.d-t.z
 const outline=new T.Shape([
  new T.Vector2(-t.w,t.d),new T.Vector2(t.w,t.d),new T.Vector2(t.w,-t.d),new T.Vector2(board.w,-t.d),
  new T.Vector2(board.w,-length),new T.Vector2(-board.w,-length),new T.Vector2(-board.w,-t.d),new T.Vector2(-t.w,-t.d),
 ])
 const deck=new T.ExtrudeGeometry(outline,{depth:board.top-board.bottom,bevelEnabled:false}).rotateX(-Math.PI/2)
 // The scenery merger takes one material per mesh, so the top/bottom faces and the edges become
 // two meshes (one mesh with two materials was dropped: the board was invisible).
 const paints=[material(0xb9d8d7),material(0x286f79)]
 for(const group of deck.groups){
  const piece=new T.BufferGeometry()
  for(const [name,attribute] of Object.entries(deck.attributes)){
   const size=attribute.itemSize
   piece.setAttribute(name,new T.BufferAttribute((attribute.array as Float32Array).slice(group.start*size,(group.start+group.count)*size),size))
  }
  const platform=new T.Mesh(piece,paints[group.materialIndex??0])
  platform.position.set(t.x,board.bottom,t.z);platform.castShadow=true;parent.add(platform)
 }
 deck.dispose()
 const mark=new T.PlaneGeometry(board.w*2-.11,.44).rotateX(-Math.PI/2)
 const stripe=mesh(parent,mark,coral,board.x,board.top+.018,board.z+board.d-.32)
 stripe.castShadow=false;stripe.receiveShadow=false
 const ladderZ=diveLadder.face-.18,ladderX=diveLadder.w*.80
 for(const side of [-1,1]){
  const x=diveLadder.x+side*ladderX
  cylinder(parent,steel,x,(t.top+.82)/2,ladderZ,.05,.05,t.top+.82,12).receiveShadow=false
  for(let y=1.1;y<shaftTop;y+=2.25)box(parent,steel,x,y,ladderZ+.07,.075,.10,.18).receiveShadow=false
  box(parent,steel,t.x+side*(t.w-.10),t.top+.83,t.z,.083,.083,t.d*2-.12).receiveShadow=false
  for(const dz of [-t.d+.13,t.d-.13])box(parent,steel,t.x+side*(t.w-.10),t.top+.42,t.z+dz,.078,.84,.078).receiveShadow=false
  box(parent,steel,board.x+side*(board.w-.08),board.top+.68,t.z+t.d+.85,.067,.067,1.7).receiveShadow=false
  box(parent,steel,board.x+side*(board.w-.08),board.top+.34,t.z+t.d+1.65,.055,.68,.055).receiveShadow=false
 }
 for(let y=.30;y<t.top;y+=.33){
  const rung=cylinder(parent,0xdfe5e9,diveLadder.x,y,ladderZ,.034,.034,ladderX*2,10)
  rung.rotation.z=Math.PI/2;rung.receiveShadow=false
 }
}

// ---- Castle wall and the arch gate ------------------------------------------------------------
function castle(parent:T.Group,scene:T.Scene){
 for(const s of wallSolids){
  const len=Math.hypot(s.bx-s.ax,s.bz-s.az)
  tbox(parent,stone,s.x,wallHeight/2,s.z,len+wallThick*.7,wallHeight,wallThick,s.yaw)
  tbox(parent,stoneDark,s.x,.35,s.z,len+wallThick*.7+.1,.7,wallThick+.2,s.yaw)
  tbox(parent,0xd9c4a0,s.x,wallHeight+.1,s.z,len+wallThick*.7,.2,wallThick+.25,s.yaw)
  // Merlons along the top (the crenellation that makes it a castle wall).
  const ux=(s.bx-s.ax)/len,uz=(s.bz-s.az)/len,count=Math.floor(len/2.4)
  for(let k=0;k<count;k++){
   const t=(k+.5)/count*len
   tbox(parent,stone,s.ax+ux*t,wallHeight+.75,s.az+uz*t,1.15,1.1,wallThick+.1,s.yaw)
  }
 }
 // Round towers with red cone roofs: on both sides of the gate and every so often along the wall.
 const towers:[number,number][]=[]
 let walked=0,last:[number,number]|null=null
 for(const p of wallOutline){
  if(last)walked+=Math.hypot(p[0]-last[0],p[1]-last[1])
  last=p as [number,number]
  if(walked>95&&Math.hypot(p[0]-parkGate.x,p[1]-parkGate.z)>40&&!(p[0]>hall.x0-4&&p[1]>hall.z0-4&&p[1]<hall.z1+4)){towers.push(p as [number,number]);walked=0}
 }
 for(const [x,z] of towers)tower(parent,x,z,3.1,7.5)
 const g=parkGate
 for(const side of [-1,1])tower(parent,g.x+g.ax*side*(g.half+3.6),g.z+g.az*side*(g.half+3.6),3.6,9.5)
 // The ∩ arch: two pillars and a round top, in one extruded shape.
 const o=g.span+g.pillar,shape=new T.Shape()
 shape.moveTo(-o,0);shape.lineTo(-o,g.rise);shape.absarc(0,g.rise,o,Math.PI,0,true);shape.lineTo(o,0);shape.lineTo(g.span,0);shape.lineTo(g.span,g.rise)
 shape.absarc(0,g.rise,g.span,0,Math.PI,false);shape.lineTo(-g.span,0);shape.closePath()
 const archGeo=new T.ExtrudeGeometry(shape,{depth:2.6,bevelEnabled:true,bevelSize:.18,bevelThickness:.18,bevelSegments:2,curveSegments:36})
 archGeo.translate(0,0,-1.3)
 const arch=new T.Mesh(archGeo,material(0xf3e3c3));arch.castShadow=true;arch.receiveShadow=true
 arch.position.set(g.x,0,g.z);arch.rotation.y=g.yaw;parent.add(arch)
 // A teal stripe running round the arch, and a shell-pink keystone at the crown.
 const trim=new T.Mesh(new T.TorusGeometry(g.span+g.pillar/2,.22,8,48,Math.PI),material(teal))
 for(const side of [-1,1]){const t=trim.clone();t.position.set(g.x+g.nx*side*1.45,g.rise,g.z+g.nz*side*1.45);t.rotation.y=g.yaw;parent.add(t)}
 const key=box(parent,coral,g.x,g.rise+o-.2,g.z,2.2,2.4,3.2);key.rotation.y=g.yaw
 for(const side of [-1,1]){
  for(const k of [-1,1])box(parent,teal,g.x+g.ax*k*(g.span+g.pillar/2)+g.nx*side*1.45,g.rise*.5,g.z+g.az*k*(g.span+g.pillar/2)+g.nz*side*1.45,g.pillar+.3,.35,.25).rotation.y=g.yaw
 }
 // The name over the arch, outside and inside.
 const name=sign('🌴 크레이지 베이 🌴','#1f7d8c','#fff6dc',1024,160)
 for(const side of [-1,1]){
  const plate=new T.Mesh(new T.PlaneGeometry(15,2.35),name)
  plate.position.set(g.x+g.nx*side*1.72,g.rise+o+1.55,g.z+g.nz*side*1.72);plate.rotation.y=g.yaw+(side>0?0:Math.PI);scene.add(plate)
 }
 box(parent,0x1f6c78,g.x,g.rise+o+1.55,g.z,15.6,2.9,3.1).rotation.y=g.yaw
 // Flags on top, palms either side outside, and a paved apron in front of the gate.
 for(const k of [-1,0,1]){
  const fx=g.x+g.ax*k*6,fz=g.z+g.az*k*6,top=k?g.rise+o+3.1:g.rise+o+4.4
  cylinder(parent,0xe8e8e8,fx,top,fz,.07,.07,3.2,8)
  const flag=box(parent,k?coral:teal,fx+g.ax*.8,top+1.1,fz+g.az*.8,1.6,.9,.05);flag.rotation.y=g.yaw
 }
 for(const k of [-1,1])palm(parent,g.x+g.ax*k*15+g.nx*6,g.z+g.az*k*15+g.nz*6,6.5)
 const apron=new T.Mesh(new T.CircleGeometry(14,40,0,Math.PI).rotateX(-Math.PI/2),material(0xe6d2a8))
 apron.position.set(g.x+g.nx*1.4,.03,g.z+g.nz*1.4);apron.rotation.y=g.yaw+Math.PI;apron.castShadow=false;parent.add(apron)
 void parkEntrance
}
function tower(parent:T.Object3D,x:number,z:number,r:number,h:number){
 cylinder(parent,stone,x,h/2,z,r,r+.25,h,16)
 cylinder(parent,0xd9c4a0,x,h+.15,z,r+.35,r+.35,.3,16)
 for(let i=0;i<10;i++){const a=i/10*Math.PI*2;box(parent,stone,x+Math.cos(a)*r,h+.75,z+Math.sin(a)*r,.9,1,.9).rotation.y=-a}
 const roof=new T.Mesh(new T.ConeGeometry(r+.7,r*1.3,16),material(roofRed));roof.position.set(x,h+.3+r*.65,z);roof.castShadow=true;parent.add(roof)
}

// ---- Cave over the river ---------------------------------------------------------------------
// Rock banks, a vaulted rock ceiling over the water and rocky lumps on top. All of it belongs to
// the cave group, which turns half see-through while you are inside (not in the 3D view).
function cave(group:T.Group){
 const c=parkCave,rock=[0x8a8174,0x9a9082,0x7b7266]
 let k=0
 for(let d=c.from;d<=c.to;d+=3,k++){
  const at=lazyAt(d)
  for(const side of [-1,1]){
   const p=lazyAt(d,side*(c.inner+c.outer)/2)
   const b=oval(group,rock[k%3],p.x,c.height*.5,p.z,(c.outer-c.inner)*.62,c.height*.62,2.4);b.rotation.y=at.yaw+k*.3
  }
  const top=oval(group,rock[(k+1)%3],at.x,c.height+.9,at.z,c.outer*.8,1.4,2.6);top.rotation.y=at.yaw
  if(k%2===0)for(const s of [-.4,.5]){const p=lazyAt(d,s*c.inner);const drip=new T.Mesh(new T.ConeGeometry(.35,1.4,6),material(0x8c8476));drip.position.set(p.x,c.height-2.1,p.z);drip.rotation.x=Math.PI;group.add(drip)}
 }
 // The ceiling: a rock vault from bank to bank along the whole cave, rough on the inside.
 const ring=12,pos:number[]=[],idx:number[]=[]
 const stations:number[]=[];for(let d=c.from-1.5;d<=c.to+1.5;d+=1.5)stations.push(d)
 const noise=(a:number,b:number)=>Math.sin(a*12.9898+b*78.233)*43758.5453%1
 stations.forEach((d,si)=>{
  for(let layer=0;layer<2;layer++)for(let q=0;q<=ring;q++){
   const a=q/ring*Math.PI,r=layer?c.outer+.6:c.inner+.4,lift=layer?.9:0
   const bump=layer?0:(noise(si,q)*.5)
   const p=lazyAt(d,Math.cos(a)*r)
   pos.push(p.x,c.height-2.2+lift+Math.sin(a)*(1.6+lift)+bump,p.z)
  }
  if(si){
   const row=(ring+1)*2,b=(si-1)*row,cur=si*row
   for(let layer=0;layer<2;layer++){
    const o=layer*(ring+1)
    for(let q=0;q<ring;q++){
     if(layer)idx.push(b+o+q,b+o+q+1,cur+o+q,b+o+q+1,cur+o+q+1,cur+o+q)
     else idx.push(b+o+q,cur+o+q,b+o+q+1,b+o+q+1,cur+o+q,cur+o+q+1)
    }
   }
   // Close the two edges between the inner and outer skins.
   for(const q of [0,ring])idx.push(b+q,b+ring+1+q,cur+q,cur+q,b+ring+1+q,cur+ring+1+q)
  }
 })
 const vault=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pos,3))
 vault.setIndex(idx);vault.computeVertexNormals()
 const ceiling=new T.Mesh(vault,new T.MeshStandardMaterial({color:0x857c70,flatShading:true,side:T.DoubleSide,roughness:1}))
 ceiling.castShadow=true;ceiling.receiveShadow=true;group.add(ceiling)
 for(const d of [c.from,c.to]){
  const at=lazyAt(d)
  const lip=oval(group,0x7d7468,at.x,c.height+.2,at.z,c.outer+1.6,2.6,2);lip.rotation.y=at.yaw
 }
}

// ---- Indoor hall (실내동) ---------------------------------------------------------------------------
// Built like the city's buildings (a cut-away, see shapes.ts): while you are inside, everything
// above your floor goes and the walls on the camera's side drop to their low solid base, so you
// look into the hall from above with the far walls still standing. Outside, only a dim low section remains
// when it stands between the camera and you. In the 3D view (U) nothing is cut or faded.
// The three glass vaults are a single group hidden by the same section test.
function buildHall(s:T.Group,scene:T.Scene,roof:T.Group,roofPaints:{glass:T.MeshStandardMaterial;ribs:T.MeshStandardMaterial}){
 const h=hall,root=new T.Group();root.userData.cutId=hallCutId;s.add(root)
 const floors=new T.Group();floors.userData.floor=true;root.add(floors)
 const C=(c:number)=>material(c,'cut')
 const white=0xf5f2ea,frame=0x2f7d88,base=0xe6d6b8
 const glassCut=cutaway(new T.MeshStandardMaterial({color:0x8fd0d8,transparent:true,opacity:.4,roughness:.08,metalness:.15,depthWrite:false}))
 glassCut.side=T.FrontSide
 const cutSign=(text:string,bg:string,width:number,height:number)=>{const m=cutaway(sign(text,bg,'#fff6dc',width,height));m.side=T.FrontSide;return m}
 // The ground floor: light tiles, left out where the river and the spring are.
 const floorGeo=new T.PlaneGeometry(h.x1-h.x0,h.z1-h.z0).rotateX(-Math.PI/2)
 const fp=floorGeo.getAttribute('position'),fuv=floorGeo.getAttribute('uv')
 for(let i=0;i<fp.count;i++)fuv.setXY(i,(fp.getX(i)+(h.x0+h.x1)/2)/2.4,(fp.getZ(i)+(h.z0+h.z1)/2)/2.4)
 const tiles=keepDry(new T.MeshStandardMaterial({map:texture('tile'),color:0xf6efe0,roughness:.55}),'hallFloor',false)
 const ground=new T.Mesh(floorGeo,tiles);ground.position.set((h.x0+h.x1)/2,.012,(h.z0+h.z1)/2);ground.receiveShadow=true;scene.add(ground)
 // Walls: a low solid base all round, glass above in white mullions, teal bands.
 for(const w of hallSolids){
  if(w.step||w.floor||w.rail)continue
  const bottom=w.bottom??0,top=w.top??h.top,along=w.w>w.d,len=(along?w.w:w.d)*2,thick=(along?w.d:w.w)*2
  if(bottom<.5){box(root,C(base),w.x,.55,w.z,w.w*2,1.1,w.d*2);box(root,C(teal),w.x,1.12,w.z,w.w*2+.06,.1,w.d*2+.06)}
  const g0=Math.max(bottom,1.1)
  const pane=new T.Mesh(new T.BoxGeometry(along?w.w*2:thick*.4,top-g0,along?thick*.4:w.d*2),glassCut)
  pane.position.set(w.x,(top+g0)/2,w.z);root.add(pane)
  const n=Math.max(1,Math.round(len/4))
  for(let k=0;k<=n;k++){
   const t=-len/2+k*len/n
   box(root,C(white),w.x+(along?t:0),(top+bottom)/2,w.z+(along?0:t),along?.24:thick+.1,top-bottom,along?thick+.1:.24)
  }
  for(const y of [g0,h.floor,top-.15])if(y>=bottom-.01&&y<=top)box(root,C(frame),w.x,y,w.z,w.w*2+.05,.24,w.d*2+.12)
 }
 for(const [x,z] of [[h.x0,h.z0],[h.x1,h.z0],[h.x0,h.z1],[h.x1,h.z1]])box(root,C(white),x,h.top/2,z,1.3,h.top,1.3)
 // Everything inside (columns, stairs, counters, pools…) is only cut above your floor, never
 // sideways like the walls on the camera's side.
 const inside=new T.Group();inside.userData.floor=true;root.add(inside)
 // Columns under the roof's gutters and the mezzanine.
 for(const c of hallColumns){
  cylinder(inside,C(white),c.x,c.top/2,c.z,c.r,c.r+.08,c.top,14)
  cylinder(inside,C(0xd9cfbd),c.x,.15,c.z,c.r+.25,c.r+.3,.3,14)
 }
 // Upstairs (2F): the mezzanine floor with a glass railing, reached by the straight stair.
 const m=mezzanine,f=h.floor
 box(floors,C(0xece3d2),(m.x0+m.x1)/2,(m.top+m.bottom)/2,(m.z0+m.z1)/2,m.x1-m.x0,m.top-m.bottom,m.z1-m.z0)
 box(inside,C(frame),(m.x0+m.x1)/2,m.bottom+.1,m.z1-.06,m.x1-m.x0,.36,.14)
 box(inside,C(frame),m.x1-.06,m.bottom+.1,(m.z0+m.z1)/2,.14,.36,m.z1-m.z0)
 for(const r of hallSolids){
  if(!r.rail)continue
  const pane=new T.Mesh(new T.BoxGeometry(r.w*2,(r.top??0)-(r.bottom??0),r.d*2),glassCut);pane.position.set(r.x,((r.top??0)+(r.bottom??0))/2,r.z);inside.add(pane)
  box(inside,C(white),r.x,r.top??0,r.z,r.w*2+.08,.1,r.d*2+.12)
 }
 const st=hallStair
 for(const r of hallSolids)if(r.step)box(floors,C(0xe4d9c6),r.x,(r.top??0)/2,r.z,r.w*2,r.top??0,r.d*2)
 for(const side of [-1,1]){
  const len=st.count*st.run,rail=box(inside,C(white),st.x+side*(st.half+.06),st.count*st.rise/2+.95,st.z0-len/2,.1,.1,len+.2)
  rail.rotation.x=Math.atan2(st.count*st.rise,len)
 }
 // The food court: counters with their cooks and menus on the wall, tables and chairs.
 for(const s of foodStalls){
  if(s.floor!==h.floor)continue
  box(inside,C(s.food==='burger'?0xd9963f:0xc9782d),s.x,s.top-.5,s.z,s.w*2,1.0,s.d*2)
  box(inside,C(0xfff4e0),s.x,f+1.08,s.z,s.w*2+.2,.08,s.d*2+.2)
  const menu=new T.Mesh(new T.PlaneGeometry(6,1.3),cutSign(s.food==='burger'?'🍔 햄버거':'🍗 치킨','#7a3b1d',420,92))
  menu.position.set(s.x,f+2.6,h.z0+h.thick+.06);inside.add(menu)
  chef(inside,C,s.x,f,s.z-2.1,s.food==='burger'?0xf2d36b:0xe9e4d8)
  if(s.food==='burger')for(const dx of [-2.4,-1.2,1.2,2.4]){cylinder(inside,C(0xd9963f),s.x+dx,f+1.17,s.z+.2,.17,.17,.1,10);cylinder(inside,C(0x5b3421),s.x+dx,f+1.24,s.z+.2,.17,.17,.05,10)}
  else for(const dx of [-2.4,-1.2,1.2,2.4])oval(inside,C(0xc9782d),s.x+dx,f+1.22,s.z+.2,.16,.13,.22)
 }
 for(const t of foodTables){
  if(t.outdoor)continue
  cylinder(inside,C(0xf7efe2),t.x,t.top-.04,t.z,t.r,t.r,.08,20)
  cylinder(inside,C(0x8b8b8b),t.x,(f+t.top)/2,t.z,.08,.12,t.top-f,8)
 }
 for(const c of foodChairs){
  if(c.floor!==h.floor)continue
  const seat=box(inside,C(teal),c.x,c.y-.05,c.z,.5,.08,.5);seat.rotation.y=c.yaw
  const back=box(inside,C(teal),c.x-Math.sin(c.yaw)*.24,c.y+.3,c.z-Math.cos(c.yaw)*.24,.5,.6,.07);back.rotation.y=c.yaw
  for(const [dx,dz] of [[-.2,-.2],[.2,-.2],[-.2,.2],[.2,.2]])box(inside,C(0x8b8b8b),c.x+dx,(f+c.y)/2-.05,c.z+dz,.05,c.y-f-.1,.05)
 }
 // The tube rental (튜브 대여점) on the ground floor under the food court: a counter with the
 // attendant behind it, a sign on the wall, spare tubes stacked against the wall either side.
 const ts=tubeShop,wallZ=h.z0+h.thick
 box(inside,C(0x2f7d88),ts.x,ts.top/2,ts.z,ts.w*2,ts.top,ts.d*2)
 box(inside,C(0xfff6dc),ts.x,ts.top+.03,ts.z,ts.w*2+.16,.06,ts.d*2+.2)
 for(const s of [-1,1])box(inside,C(0xffd35c),ts.x+s*ts.w*.55,ts.top*.55,ts.z+ts.d+.01,ts.w*.5,.18,.02)
 lifeguard(inside,C,ts.x,0,ts.z-1.4)
 const rental=new T.Mesh(new T.PlaneGeometry(6,1.3),cutSign('🛟 튜브 대여','#2f7d88',420,92))
 rental.position.set(ts.x,3,wallZ+.06);inside.add(rental)
 const ring=new T.TorusGeometry(.55,.2,10,20)
 for(let i=0;i<10;i++){
  const side=i<5?-1:1,k=i%5
  const tube=new T.Mesh(ring,C([0xff6f61,0xffd35c,0x5bc0eb,0x9bdf6a][i%4]))
  tube.position.set(ts.x+side*(ts.w+1.6),.22+k*.4,wallZ+.9);tube.rotation.x=Math.PI/2;tube.castShadow=true;inside.add(tube)
 }
 // Ground floor: palms in round planters, plants by the doors, stones round the spring.
 for(const p of hallPlanters){
  cylinder(inside,C(0xd8c39c),p.x,p.top/2,p.z,p.r,p.r-.1,p.top,16)
  cylinder(inside,C(0x6b5a3c),p.x,p.top+.01,p.z,p.r-.15,p.r-.15,.04,16)
  // Whole palms (they fade when they hide you, like the trees outside, rather than being cut).
  palm(s,p.x,p.z,6+(Math.abs(p.x*7+p.z)%3),true)
 }
 // The indoor pools: tiled rims; massage jets along the bade pool's back, a mushroom fountain
 // in the kids' pool, and a sign over each.
 for(const p of hallPools){
  rim(s,p)
  const kids=p.name==='키즈풀'
  if(kids){
   cylinder(inside,C(0xf5f2ea),p.x,1.2,p.z,.28,.34,2.4,12)
   const cap=oval(inside,C(0xff8a7a),p.x,2.5,p.z,2.3,.7,2.3);cap.scale.y=.45
   for(let i=0;i<6;i++){const a=i/6*Math.PI*2;oval(inside,C(0xfff6dc),p.x+Math.cos(a)*1.3,2.68,p.z+Math.sin(a)*1.3,.28,.12,.28)}
   for(const [dx,dz,c] of [[-5.5,-3.6,0xffd35c],[5.6,3.4,0x5bc0eb],[-5.2,3.8,0x9bdf6a]]){
    const ring=new T.Mesh(new T.TorusGeometry(.5,.18,10,20),material(c));ring.position.set(p.x+dx,.08,p.z+dz);ring.rotation.x=Math.PI/2;inside.add(ring)
   }
  }else for(let dx=-p.w+1.5;dx<p.w-1;dx+=2.4){
   box(inside,C(0xc9d2d6),p.x+dx,.55,p.z-p.d+.15,.14,1.1,.14)
   box(inside,C(0xc9d2d6),p.x+dx,1.06,p.z-p.d+.4,.12,.12,.6)
  }
  const board=new T.Mesh(new T.PlaneGeometry(7,1.4),cutSign(kids?'🐥 키즈풀':'💆 바데풀','#2f7d88',420,84))
  board.position.set(p.x,3,p.z+(kids?p.d+1.2:-p.d-.6));if(!kids)board.rotation.y=0;inside.add(board)
  for(const dx of [-3,3])box(inside,C(0xf5f2ea),p.x+dx,1.5,board.position.z-.08,.12,3,.12)
 }
 for(const [x,z] of [[698,-566],[698,-554],[724,-514.5],[736,-514.5]]){cylinder(inside,C(0xb8865b),x,.35,z,.45,.35,.7,10);oval(inside,C(0x5f9e5a),x,1.1,z,.7,.8,.7)}
 // The name over the front (outside; it goes with the walls when you are in).
 const board=new T.Mesh(new T.PlaneGeometry(26,3),cutSign('🌴 실내 워터파크 · 2F 식당가','#2f7d88',1000,116))
 board.position.set(740,h.top-1.6,h.z1+.32);root.add(board)
 // The roof: three glass vaults side by side (their gutters on the columns), white ribs.
 const {glass,ribs}=roofPaints
 const bay=(h.x1-h.x0)/3,rise=6,across=18
 for(let b=0;b<3;b++){
  const xa=h.x0+bay*b,pos:number[]=[],idx:number[]=[]
  for(let q=0;q<=across;q++){
   const u=q/across,x=xa+bay*u,y=h.top+rise*4*u*(1-u)
   pos.push(x,y,h.z0,x,y,h.z1)
   if(q)idx.push((q-1)*2,q*2,(q-1)*2+1,(q-1)*2+1,q*2,q*2+1)
  }
  const vault=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pos,3));vault.setIndex(idx);vault.computeVertexNormals()
  roof.add(new T.Mesh(vault,glass))
  // Gable ends (glass) and the ribs every bay of the hall.
  const shape=new T.Shape();shape.moveTo(0,0)
  for(let q=0;q<=across;q++){const u=q/across;shape.lineTo(bay*u,rise*4*u*(1-u))}
  shape.closePath()
  for(const z of [h.z0,h.z1]){const end=new T.Mesh(new T.ShapeGeometry(shape),glass);end.position.set(xa,h.top,z);roof.add(end)}
  for(let z=h.z0;z<=h.z1+.01;z+=(h.z1-h.z0)/10){
   const pts=Array.from({length:across+1},(_,q)=>{const u=q/across;return new T.Vector3(xa+bay*u,h.top+rise*4*u*(1-u)+.12,z)})
   const rib=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),24,.2,6,false),ribs);rib.castShadow=true;roof.add(rib)
  }
  const ridge=new T.Mesh(new T.BoxGeometry(.3,.3,h.z1-h.z0),ribs);ridge.position.set(xa+bay/2,h.top+rise+.15,(h.z0+h.z1)/2);roof.add(ridge)
 }
 for(let b=0;b<=3;b++){const g=new T.Mesh(new T.BoxGeometry(.9,.5,h.z1-h.z0+.6),ribs);g.position.set(h.x0+bay*b,h.top+.05,(h.z0+h.z1)/2);g.castShadow=true;roof.add(g)}
 for(const z of [h.z0,h.z1]){const e=new T.Mesh(new T.BoxGeometry(h.x1-h.x0+.6,.5,.6),ribs);e.position.set((h.x0+h.x1)/2,h.top+.05,z);roof.add(e)}
 scene.add(roof)
}
// A cook: a round duck in an apron and a tall white hat behind the counter.
// The tube rental's attendant: a duck in a red lifeguard cap with a whistle.
function lifeguard(parent:T.Object3D,C:(c:number)=>T.Material,x:number,y:number,z:number){
 oval(parent,C(0xfff3c4),x,y+.55,z,.42,.5,.38)
 oval(parent,C(0xe8473c),x,y+.5,z+.12,.44,.2,.36)
 oval(parent,C(0xfff3c4),x,y+1.15,z+.05,.3,.3,.3)
 oval(parent,C(0xff9f2e),x,y+1.12,z+.38,.14,.06,.12)
 for(const s of [-1,1])oval(parent,C(0x222222),x+s*.12,y+1.22,z+.31,.04,.05,.03)
 const cap=oval(parent,C(0xe8473c),x,y+1.36,z+.02,.31,.14,.31);cap.scale.y=.12
 oval(parent,C(0xe8473c),x,y+1.31,z+.3,.2,.03,.16)
 oval(parent,C(0xd7dde2),x,y+.82,z+.36,.06,.06,.08)
}
function chef(parent:T.Object3D,C:(c:number)=>T.Material,x:number,y:number,z:number,feathers:number){
 oval(parent,C(feathers),x,y+.55,z,.42,.5,.38)
 oval(parent,C(0xffffff),x,y+.52,z+.3,.32,.38,.1)
 oval(parent,C(feathers),x,y+1.15,z+.05,.3,.3,.3)
 oval(parent,C(0xff9f2e),x,y+1.12,z+.38,.14,.06,.12)
 for(const s of [-1,1])oval(parent,C(0x222222),x+s*.12,y+1.22,z+.31,.04,.05,.03)
 cylinder(parent,C(0xffffff),x,y+1.55,z+.02,.2,.22,.36,12)
 oval(parent,C(0xffffff),x,y+1.78,z+.02,.3,.16,.3)
}

// ---- Outdoor snack bar (야외 식당) and the churros cart -------------------------------------------
function buildSnackBar(parent:T.Group,scene:T.Scene){
 const r=outdoorRestaurant,M=(c:number)=>material(c),S=(c:number)=>material(c,true)
 const roof=seeGroup(parent)
 // The kitchen at the back, a striped awning over the counters, posts at the front.
 box(parent,M(0xf3e6cf),r.x,r.top/2,r.z-1.4,r.w*2,r.top,4)
 box(parent,M(teal),r.x,.25,r.z-1.4,r.w*2+.1,.5,4.1)
 for(let i=0;i<13;i++)box(roof,S(i%2?0xfff4dc:coral),r.x-r.w+(i+.5)*r.w*2/13,r.top+.15,r.z+1.4,r.w*2/13,.12,6.6)
 box(roof,S(coral),r.x,r.top-.15,r.z+4.6,r.w*2+.2,.5,.12)
 for(const dx of [-r.w+.2,0,r.w-.2])cylinder(roof,S(0xf5f2ea),r.x+dx,r.top/2,r.z+4.5,.12,.12,r.top,8)
 const board=new T.Mesh(new T.PlaneGeometry(9,1.3),sign('🍔 스낵바 · 🍗','#2f7d88','#fff6dc',520,76))
 board.position.set(r.x,r.top+.95,r.z+4.6);scene.add(board)
 for(const s of foodStalls){
  if(!s.outdoor)continue
  box(parent,M(s.food==='burger'?0xd9963f:0xc9782d),s.x,s.top/2,s.z,s.w*2,s.top,s.d*2)
  box(parent,M(0xfff4e0),s.x,s.top+.04,s.z,s.w*2+.2,.08,s.d*2+.2)
  chef(parent,M,s.x,0,s.z-1.6,s.food==='burger'?0xf2d36b:0xe9e4d8)
  const menu=new T.Mesh(new T.PlaneGeometry(4,.9),sign(s.food==='burger'?'🍔 햄버거':'🍗 치킨','#7a3b1d','#fff6dc',300,68))
  menu.position.set(s.x,r.top-.75,r.z+4.68);scene.add(menu)
 }
 // Tables under umbrellas, two chairs each.
 for(const t of foodTables){
  if(!t.outdoor)continue
  cylinder(parent,M(0xf7efe2),t.x,t.top-.04,t.z,t.r,t.r,.08,20)
  cylinder(parent,M(0x8b8b8b),t.x,t.top/2,t.z,.08,.12,t.top,8)
  const shade=seeGroup(parent)
  cylinder(shade,S(0xf5f2ea),t.x,1.5,t.z,.04,.04,2.2,6)
  for(let i=0;i<8;i++){
   const piece=new T.Mesh(new T.CylinderGeometry(.05,1.9,.55,1,1,true,i*Math.PI/4,Math.PI/4),S(i%2?0xffd35c:teal))
   piece.position.set(t.x,2.75,t.z);shade.add(piece)
  }
 }
 for(const c of foodChairs){
  if(c.floor!==0)continue
  const seat=box(parent,M(teal),c.x,c.y-.05,c.z,.5,.08,.5);seat.rotation.y=c.yaw
  const back=box(parent,M(teal),c.x-Math.sin(c.yaw)*.24,c.y+.3,c.z-Math.cos(c.yaw)*.24,.5,.6,.07);back.rotation.y=c.yaw
  for(const [dx,dz] of [[-.2,-.2],[.2,-.2],[-.2,.2],[.2,.2]])box(parent,M(0x8b8b8b),c.x+dx,c.y/2-.05,c.z+dz,.05,c.y-.1,.05)
 }
 // The churros cart: a little stall on wheels under a striped canopy, the vendor behind it.
 const k=churrosCart,cart=foodStalls.find(s=>s.cart)!
 box(parent,M(0xe2574c),k.x,.65,k.z,cart.w*2,.8,cart.d*2)
 box(parent,M(0xffd35c),k.x,1.08,k.z,cart.w*2+.15,.08,cart.d*2+.15)
 for(const dx of [-1,1]){const wheel=cylinder(parent,M(0x3a3a3a),k.x+dx*(cart.w-.3),.25,k.z+cart.d+.05,.25,.25,.1,14);wheel.rotation.x=Math.PI/2}
 for(let i=0;i<6;i++){const stick=cylinder(parent,M(0xd99a52),k.x-.9+i*.36,1.32,k.z+.1,.04,.04,.45,6);stick.rotation.z=.25-i*.1}
 const canopy=seeGroup(parent)
 for(const [dx,dz] of [[-1,-1],[1,-1],[-1,1],[1,1]])cylinder(canopy,S(0xf5f2ea),k.x+dx*(cart.w-.05),2,k.z+dz*(cart.d-.05),.05,.05,1.9,6)
 for(let i=0;i<6;i++)box(canopy,S(i%2?0xfff4dc:0xe2574c),k.x-cart.w-.2+(i+.5)*(cart.w*2+.4)/6,2.98,k.z-.4,(cart.w*2+.4)/6,.1,cart.d*2+1.6)
 const label=new T.Mesh(new T.PlaneGeometry(2.4,.5),sign('🥖 츄러스','#e2574c','#fff6dc',260,54))
 label.position.set(k.x,.66,k.z+cart.d+.02);scene.add(label)
 chef(parent,M,k.x,0,k.z-1.4,0xf2d36b)
}

// ---- Cabanas (카바나) ------------------------------------------------------------------------------
function buildCabanas(parent:T.Group){
 const M=(c:number)=>material(c),S=(c:number)=>material(c,true)
 for(const c of cabanas){
  box(parent,M(0xb98658),c.x,c.floor/2,c.z,c.w*2,c.floor,c.d*2)
  for(let i=-2;i<=2;i++)box(parent,M(0xa87550),c.x,c.floor+.005,c.z+i*c.d*.4,c.w*2,.01,.05)
  const top=seeGroup(parent)
  for(const [a,b] of [[-1,-1],[1,-1],[-1,1],[1,1]])cylinder(top,S(0xf5f2ea),c.x+a*(c.w-.15),c.roof/2,c.z+b*(c.d-.15),.12,.12,c.roof,8)
  const peak=new T.Mesh(new T.ConeGeometry(Math.hypot(c.w,c.d)+.6,1.6,4),S(0xd9b26b));peak.rotation.y=Math.PI/4
  peak.position.set(c.x,c.roof+.8,c.z);top.add(peak)
  box(top,S(0xc89a52),c.x,c.roof+.02,c.z,c.w*2+.5,.14,c.d*2+.5)
  // Curtains tied back at the front posts, hanging down the back.
  box(top,S(0xfffaf0),c.x,c.roof/2+.2,c.z-c.d+.12,c.w*2-.3,c.roof-.4,.04)
  for(const a of [-1,1])box(top,S(0xfffaf0),c.x+a*(c.w-.35),c.roof/2+.2,c.z+c.d-.2,.35,c.roof-.4,.1)
 }
 cabanaBeds.forEach((b,i)=>{
  box(parent,M(0xf7f3ea),b.x,b.y-.25,b.z,1,.22,2.1)
  box(parent,M(i%2?teal:coral),b.x,b.y-.1,b.z,.94,.1,2)
  oval(parent,M(0xfff4dc),b.x,b.y,b.z-.75,.36,.12,.2)
 })
}

// ---- Water playground (워터 놀이터) ------------------------------------------------------------------
type Playground={bucket:T.Group;fill:T.Mesh;fall:T.Mesh;splash:T.Mesh;cannons:T.Group[];drops:T.InstancedMesh}
// The water cannons' aim and firing from the server ([yaw, firing] each), set by main.ts.
export const cannonView:{aims:[number,number,number?][]}={aims:[]}
const cannonDrops=24
function buildPlayground(parent:T.Group,scene:T.Scene):Playground{
 const p=playPool,f=playPillar,M=(c:number)=>material(c),S=(c:number)=>material(c,true)
 rim(parent,p)
 // One tall striped pillar (기둥) with an arm reaching out over the pad; the bucket hangs from the
 // arm's fork by an axle, right over the middle.
 const frame=seeGroup(parent),b=playBucket
 for(let y=0;y<f.top-.01;y+=1.7){const h=Math.min(1.7,f.top-y);cylinder(frame,S(Math.round(y/1.7)%2?0xffd35c:0x5bc0eb),f.x,y+h/2,f.z,f.r,f.r+.04,h,14)}
 oval(frame,S(0xff6f61),f.x,f.top+.15,f.z,.75,.4,.75)
 const reach=b.x-f.x
 for(const a of [-1,1]){
  box(frame,S(0xff6f61),f.x+reach/2,f.top-.35,b.z+a*(b.r+.45),reach,.26,.2)
  cylinder(frame,S(0x9bdf6a),b.x,(f.top-.35+b.y)/2,b.z+a*(b.r+.45),.1,.1,f.top-.35-b.y,8)
 }
 box(frame,S(0xff6f61),f.x+.3,f.top-.35,b.z,.6,.26,b.r*2+1.1)
 const axle=cylinder(frame,S(0x9bdf6a),b.x,b.y,b.z,.1,.1,b.r*2+1,8);axle.rotation.x=Math.PI/2
 // Little sprinkler mushrooms and spouts round the frame.
 for(const [dx,dz,c] of [[-8,-4,0xff8a7a],[8,4,0x9bdf6a],[-7,6,0x5bc0eb],[7,-6,0xffd35c]]){
  cylinder(parent,M(0xf5f2ea),p.x+dx,.6,p.z+dz,.12,.16,1.2,8)
  const cap=oval(parent,M(c),p.x+dx,1.25,p.z+dz,1,.4,1);cap.scale.y=.5
 }
 const sign2=new T.Mesh(new T.PlaneGeometry(6,1.1),sign('💦 워터 놀이터','#2f7d88','#fff6dc',420,76))
 sign2.position.set(p.x-6.5,2.6,p.z+p.d+.6);scene.add(sign2)
 for(const a of [-1,1])cylinder(parent,M(0xf5f2ea),p.x-6.5+a*2.6,1.1,p.z+p.d+.55,.08,.08,2.2,8)
 // The bucket (pivots on the axle), the water in it, the fall and the splash below.
 const bucket=new T.Group();bucket.position.set(b.x,b.y,b.z);scene.add(bucket)
 const pail=new T.Mesh(new T.CylinderGeometry(b.r,b.r*.8,1.6,20,1,true),new T.MeshStandardMaterial({color:0xffd35c,side:T.DoubleSide,roughness:.5}))
 bucket.add(pail)
 const base=new T.Mesh(new T.CircleGeometry(b.r*.8,20).rotateX(Math.PI/2),pail.material);base.position.y=-.8;bucket.add(base)
 const waterPaint=new T.MeshBasicMaterial({color:0x8fdcef,transparent:true,opacity:.8})
 const fill=new T.Mesh(new T.CylinderGeometry(b.r*.95,b.r*.8,1,20),waterPaint);bucket.add(fill)
 const fall=new T.Mesh(new T.CylinderGeometry(1.1,2.2,1,20,1,true),new T.MeshBasicMaterial({color:0xdff7ff,transparent:true,opacity:.65,side:T.DoubleSide,depthWrite:false}))
 fall.visible=false;fall.userData.skipMap=true;scene.add(fall)
 const splash=new T.Mesh(new T.RingGeometry(.6,1,32).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.7,depthWrite:false}))
 splash.position.set(b.x,.1,b.z);splash.visible=false;splash.userData.skipMap=true;scene.add(splash)
 // Water cannons on posts round the pad, each with a stool behind it that turns with it.
 const cannons:T.Group[]=[]
 for(const w of waterCannons){
  cylinder(parent,M(0x5bc0eb),w.x,w.y+.6,w.z,.3,.35,1.2,12)
  const gun=new T.Group();gun.position.set(w.x,w.y+1.35,w.z);gun.rotation.y=w.yaw;scene.add(gun)
  const barrel=new T.Mesh(new T.CylinderGeometry(.13,.17,1.3,10),material(0xff6f61));barrel.rotation.x=Math.PI/2-.35;barrel.position.set(0,.2,.45);gun.add(barrel);gun.userData.barrel=barrel
  const grip=new T.Mesh(new T.BoxGeometry(.5,.3,.5),material(0xffd35c));gun.add(grip)
  for(const s of [-1,1]){const handle=new T.Mesh(new T.CylinderGeometry(.05,.05,.32,8),material(0x34575d));handle.rotation.x=Math.PI/2;handle.position.set(s*.32,.1,-.25);gun.add(handle)}
  const stool=new T.Mesh(new T.CylinderGeometry(.3,.26,.12,14),material(0x5bc0eb));stool.position.set(0,-1.35+.5,-1.05);gun.add(stool)
  const leg=new T.Mesh(new T.CylinderGeometry(.06,.08,.5,8),material(0xd8dde2));leg.position.set(0,-1.35+.22,-1.05);gun.add(leg)
  cannons.push(gun)
 }
 const drops=new T.InstancedMesh(new T.SphereGeometry(.2,8,6),new T.MeshBasicMaterial({color:0x6cc8f2,transparent:true,opacity:.9}),waterCannons.length*cannonDrops)
 drops.frustumCulled=false;drops.userData.skipMap=true;scene.add(drops)
 return {bucket,fill,fall,splash,cannons,drops}
}

// ---- Troughs along a track (the new rides) -----------------------------------------------------
// An open half pipe (or a closed see-through tube) round a rider's path. Its cross-section turns
// with the track, so it keeps its shape where the aqua loop stands on end and goes over the top.
// lift: the trough's middle above the rider's feet. water: a running stream along the bottom.
function troughAlong(scene:T.Object3D,points:number[][],o:{lift:number;radius:number;paint:T.Material;closed?:boolean;plane?:number;water?:boolean}){
 const ring=o.closed?18:14,pos:number[]=[],idx:number[]=[],wet:number[]=[],wetUv:number[]=[],wetIdx:number[]=[],strands=6
 const frame:number[][]=[]
 let ps=[1,0,0],run=0
 for(let i=0;i<points.length;i++){
  const p=points[i],q=points[Math.min(points.length-1,i+1)],r=points[Math.max(0,i-1)]
  let tx=q[0]-r[0],ty=q[1]-r[1],tz=q[2]-r[2];const tl=Math.hypot(tx,ty,tz)||1;tx/=tl;ty/=tl;tz/=tl
  let s:number[]
  if(o.plane!==undefined)s=[-Math.cos(o.plane),0,Math.sin(o.plane)]
  else{const h=Math.hypot(tx,tz);s=h>.05?[-tz/h,0,tx/h]:ps}
  ps=s
  // n = s × t (up for a track running level), then s again square to both.
  let n=[s[1]*tz-s[2]*ty,s[2]*tx-s[0]*tz,s[0]*ty-s[1]*tx];const nl=Math.hypot(n[0],n[1],n[2])||1;n=n.map(v=>v/nl)
  s=[ty*n[2]-tz*n[1],tz*n[0]-tx*n[2],tx*n[1]-ty*n[0]]
  frame.push([...s,...n])
  const cx=p[0],cy=p[1]+o.lift,cz=p[2]
  for(let k=0;k<=ring;k++){
   const a=o.closed?k/ring*Math.PI*2:Math.PI+k/ring*Math.PI,c=Math.cos(a)*o.radius,d=Math.sin(a)*o.radius
   pos.push(cx+s[0]*c+n[0]*d,cy+s[1]*c+n[1]*d,cz+s[2]*c+n[2]*d)
  }
  if(i){const b=(i-1)*(ring+1),cc=i*(ring+1);for(let k=0;k<ring;k++)idx.push(b+k,cc+k,b+k+1,b+k+1,cc+k,cc+k+1)}
  if(o.water){
   if(i)run+=Math.hypot(p[0]-points[i-1][0],p[1]-points[i-1][1],p[2]-points[i-1][2])
   for(let k=0;k<=strands;k++){
    const a=Math.PI*(1.18+.64*k/strands),c=Math.cos(a)*(o.radius-.03),d=Math.sin(a)*(o.radius-.03)+.02
    wet.push(cx+s[0]*c+n[0]*d,cy+s[1]*c+n[1]*d,cz+s[2]*c+n[2]*d);wetUv.push(run,k/strands)
   }
   if(i){const b=(i-1)*(strands+1),cc=i*(strands+1);for(let k=0;k<strands;k++)wetIdx.push(b+k,cc+k,b+k+1,b+k+1,cc+k,cc+k+1)}
  }
 }
 const geometry=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geometry.setIndex(idx);geometry.computeVertexNormals()
 const tube=new T.Mesh(geometry,o.paint);tube.castShadow=!o.closed;tube.receiveShadow=true;scene.add(tube)
 if(o.water){
  const water=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(wet,3)).setAttribute('uv',new T.Float32BufferAttribute(wetUv,2))
  water.setIndex(wetIdx)
  const stream=new T.Mesh(water,slideWater);stream.renderOrder=2;stream.userData.skipMap=true;scene.add(stream)
 }
 return tube
}
// Every ride's tube as the posts see it: its points and how far below/around them the tube reaches.
type Run={points:number[][];bottom:number;r:number}
let runs:Run[]|undefined
const trackRuns=()=>runs??=[
 {points:slidePath.points,bottom:-.1,r:1.05},
 ...waterRides.slice(1).map(r=>({points:r.track.points,bottom:r.lift-r.radius,r:r.radius})),
 ...waterRides.filter(r=>r.exit).map(r=>({points:straight(r.exit![0],r.exit![1]),bottom:-.1,r:1.1})),
 {points:raftTrack.points,bottom:-.25,r:1.9},
]
// A post (radius r, up to `top`) stands only on plain dry ground: no river, pool or splash pad
// under it, clear of every ride, stall and wall, and not through any other part of a tube.
function postSpot(x:number,z:number,top:number,r:number){
 const k=r+.35
 for(const [dx,dz] of [[0,0],[k,0],[-k,0],[0,k],[0,-k]])if(parkDepth(x+dx,z+dz)>0)return false
 if(!clearAt(x,z,undefined,0))return false
 for(const run of trackRuns())for(const q of run.points){
  if(Math.abs(q[0]-x)>run.r+r+.3||Math.abs(q[2]-z)>run.r+r+.3)continue
  if(Math.hypot(q[0]-x,q[2]-z)>=run.r+r+.2||q[1]+run.bottom>=top-.4)continue
  // The tube the post holds up, right where it holds it, is not in its way.
  if(Math.hypot(q[0]-x,q[1]+run.bottom-top,q[2]-z)<3)continue
  return false
 }
 return true
}
// The usable point nearest to index i (within `range` either way), or -1.
function postNear(points:number[][],i:number,range:number,ok:(x:number,y:number,z:number)=>boolean){
 for(let o=0;o<=range;o++)for(const j of o?[i-o,i+o]:[i]){
  if(j<0||j>=points.length)continue
  const [x,y,z]=points[j]
  if(ok(x,y,z))return j
 }
 return -1
}
// Posts from the ground up under a track, about every `every` points, clear of `skip`.
function trackPosts(parent:T.Group,points:number[][],every:number,color:number,r:number,lift=0,skip=(x:number,z:number)=>false){
 for(let i=Math.floor(every/2);i<points.length-2;i+=every){
  const j=postNear(points,i,Math.floor(every/2),(x,y,z)=>y+lift>1.2&&!skip(x,z)&&postSpot(x,z,y+lift-.3,r*1.3))
  if(j<0)continue
  const [x,y,z]=points[j]
  cylinder(parent,color,x,(y+lift-.3)/2,z,r,r*1.3,y+lift-.3,8)
 }
}
const straight=(a:number[],b:number[],step=.4)=>{
 const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])/step))
 return Array.from({length:n+1},(_,i)=>a.map((v,j)=>v+(b[j]-v)*i/n))
}

// The boomerang is a U channel with a side outlet. Build the junction from
// shared edge vertices, so the exit never crosses a solid wall of the chute.
function buildBoomerang(parent:T.Group,scene:T.Scene,ride:typeof waterRides[number]){
 const path=ride.track.points,R=ride.radius,[x0,,start]=path[0],end=path[path.length-1][2]
 const [exit,pool]=ride.exit!,mouth=1.38,steps=20
 const mix=T.MathUtils.lerp,smooth=T.MathUtils.smoothstep
 const joinX=x0+R,joinZ=mix(exit[2],pool[2],R/(pool[0]-x0))
 const north=joinZ-mouth,south=joinZ+mouth
 const gold=new T.MeshStandardMaterial({color:0xffc13e,roughness:.32,side:T.DoubleSide})
 const shell=new T.MeshStandardMaterial({color:0xec7135,roughness:.38,side:T.DoubleSide})
 const edge=0xfff4cd
 type Row=T.Vector3[]
 // Surface strips share normals across bends; the foam has its own flowing UVs.
 function surface(rows:Row[],paint:T.Material,wet=false){
  const pos:number[]=[],uv:number[]=[],index:number[]=[],n=rows[0].length
  let distance=0
  rows.forEach((row,i)=>{
   if(i)distance+=row[n>>1].distanceTo(rows[i-1][n>>1])
   row.forEach((p,j)=>{
    pos.push(p.x,p.y,p.z);uv.push(distance,j/(n-1))
    const b=i*n+j
    if(i&&j)index.push(b-n-1,b-1,b-n,b-n,b-1,b)
   })
  })
  const geo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setIndex(index)
  if(wet)geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  else geo.computeVertexNormals()
  const m=new T.Mesh(geo,paint);scene.add(m)
  if(wet){m.renderOrder=2;m.userData.skipMap=true}
  else{m.castShadow=true;m.receiveShadow=true}
 }
 function trim(line:Row,r=.085,color=edge){
  const curve=new T.CatmullRomCurve3(line)
  const m=new T.Mesh(new T.TubeGeometry(curve,Math.max(12,line.length*2),r,8,false),material(color))
  scene.add(m)
  for(const p of [line[0],line[line.length-1]])oval(parent,color,p.x,p.y,p.z,r,r,r)
 }
 function finish(rows:Row[],main:boolean){
  const bottom=rows.map(row=>row.map(p=>{
   const back=main?smooth(p.y,4,14)*smooth(-p.z,-end-9,-end):0
   return new T.Vector3(p.x,p.y-.16,p.z-.15*back)
  }))
  surface(rows,gold);surface(bottom,shell)
  for(const k of [0,steps]){
   const side=rows.map(row=>row[k]),lower=bottom.map(row=>row[k])
   const ranges=main&&k===steps?[[0,first+1],[last,rows.length]]:[[0,rows.length]]
   for(const [a,b] of ranges){
    surface(side.slice(a,b).map((p,i)=>[p,lower[a+i]]),shell)
    trim(side.slice(a,b))
   }
  }
  const tip=rows.length-1
  for(const i of main?[0,tip]:[tip])surface([rows[i],bottom[i]],shell)
  trim(rows[tip],main ? .1 : .062)
  // Carry the stream right up to the outlet instead of leaving a dry seam.
  const water=rows.map((row,i)=>{
   const spread=main?1-smooth(Math.abs(i-first-steps/2),6,10):0
   return row.slice(4,-4).map((p,j)=>{
    const q=p.clone()
    if(j>6&&spread)q.lerp(row[j+8],spread)
    q.y+=.032
    return q
   })
  })
  surface(water,slideWater,true)
 }
 // Insert a precisely sampled lip between the original track points. Flare
 // from the launch gate only after the channel clears the platform railing.
 const zs=path.map(p=>p[2]).filter(z=>z>south+.05||z<north-.05)
 const first=zs.findIndex(z=>z<north),last=first+steps
 zs.splice(first,0,...Array.from({length:steps+1},(_,i)=>mix(south,north,i/steps)))
 let segment=0
 const rows=zs.map(z=>{
  while(segment<path.length-2&&path[segment+1][2]>z)segment++
  const a=path[segment],b=path[segment+1],y=mix(a[1],b[1],(z-a[2])/(b[2]-a[2]))
  const deck=rideTower.z-rideTower.core-.2
  const launch=smooth(deck-z,0,3.5)
  const floor=mix(rideTower.top+.035,y-.09,smooth(deck-z,0,.8))
  const width=mix(.96,R,launch),height=mix(.38,R,launch)
  const lip=smooth(Math.abs(z-joinZ)-mouth,0,2.2)
  return Array.from({length:steps+1},(_,k)=>{
   const angle=Math.PI*(k/steps-.5),side=k>steps/2?lip:1
   return new T.Vector3(x0+Math.sin(angle)*width,floor+height*(1-Math.cos(angle))*side,z)
  })
 })
 finish(rows,true)
 const seam=rows.slice(first,last+1).map(row=>row[steps])
 const outlet=Array.from({length:33},(_,i)=>{
  const t=i/32,open=smooth(t,0,.19),z=mix(joinZ,pool[2],t)
  const floor=mix(exit[1],pool[1],(mix(joinX,pool[0],t)-x0)/(pool[0]-x0))-.09
  return seam.map((p,k)=>{
   const angle=Math.PI*(k/steps-.5)
   return new T.Vector3(mix(p.x,pool[0],t),mix(p.y,floor+1.1*(1-Math.cos(angle)),open),mix(p.z,z-1.1*Math.sin(angle),open))
  })
 })
 finish(outlet,false)
 // Rounded backboard above the highest swing, with a double chevron.
 const crown=rows[rows.length-1],high=crown[0].y
 const arch=crown.map(p=>new T.Vector3(p.x,high+.55+.44*(1-((p.x-x0)/R)**2),end))
 const rear=arch.map(p=>new T.Vector3(p.x,p.y,end-.18))
 surface([crown,arch],shell);surface([arch,rear],gold)
 surface([rear,crown.map(p=>new T.Vector3(p.x,p.y-.16,end-.15))],shell)
 for(const k of [0,steps])surface([[crown[k],arch[k]],[new T.Vector3(crown[k].x,high-.16,end-.15),rear[k]]],shell)
 trim(arch,.11)
 for(const k of [0,steps])trim([crown[k],arch[k]],.095)
 for(const dy of [-.69,-.17])for(const side of [-1,1]){
  const stripe=box(parent,edge,x0+side*.48,high+dy,end+.055,1.1,.14,.072)
  stripe.rotation.z=-side*.4
 }
 // A pair of braced uprights carries the high end. The other columns end
 // against the underside of the chute, with a collar at each bearing.
 const steel=0xd8e5e5,link=(a:T.Vector3,b:T.Vector3,r:number,color:number)=>{
  const mid=a.clone().lerp(b,.5),bar=cylinder(parent,color,mid.x,mid.y,mid.z,r,r,a.distanceTo(b),10)
  bar.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize())
 }
 const outletBase=outlet[8][steps/2]
 if(postSpot(outletBase.x,outletBase.z,outletBase.y-.15,.23)){
  const {x,y,z}=outletBase
  cylinder(parent,steel,x,(y-.13)/2,z,.16,.22,y-.13,12)
  cylinder(parent,teal,x,.1,z,.28,.32,.2,12)
 }
 const backZ=end-.46
 for(const side of [-1,1]){
  const x=x0+side*1.24
  cylinder(parent,steel,x,high/2,backZ,.17,.19,high,12)
  cylinder(parent,teal,x,.22,backZ,.32,.38,.44,12)
  // Pick the seats on the curved underside, not an imaginary vertical wall.
  for(const offset of [3,7,11]){
   const p=rows[rows.length-offset][side>0?15:5]
   const seat=new T.Vector3(p.x,p.y-.2,p.z-.06)
   link(new T.Vector3(x,seat.y,backZ),seat,.115,teal)
   link(new T.Vector3(x,seat.y-2.3,backZ),seat,.085,steel)
  }
  link(new T.Vector3(x,high-.26,backZ),new T.Vector3(x,high-.26,end-.06),.13,teal)
 }
 for(let k=0;k<3;k++){
  const y=1+k*6,dx=k%2?1.24:-1.24
  link(new T.Vector3(x0+dx,y,backZ),new T.Vector3(x0-dx,y+6,backZ),.09,steel)
  link(new T.Vector3(x0-1.24,y,backZ),new T.Vector3(x0+1.24,y,backZ),.12,teal)
 }
 let previous=Infinity
 for(const row of rows){
  const {x,y,z}=row[steps/2],h=y-.14
  if(z>rideTower.z-rideTower.core-1||previous-z<4.5||h<1.1||z<end+1||!postSpot(x,z,h,.26))continue
  previous=z
  cylinder(parent,steel,x,h/2,z,.17,.22,h,12)
  cylinder(parent,teal,x,h-.17,z,.28,.22,.22,12)
  cylinder(parent,teal,x,.15,z,.3,.36,.3,12)
 }
}

// ---- 타워 슬라이드: 부메랑 월 and 스핀 루프 ------------------------------------------------------
function buildRideTower(parent:T.Group,scene:T.Scene){
 const t=rideTower,c=t.core,storey=2.5,S=(color:number)=>material(color,true)
 const tower=seeGroup(parent)
 // The striped storeys stop under the deck slab (their tops on the slab's top flickered).
 const under=t.top-.2
 for(let y=0;y<under-.01;y+=storey){const h=Math.min(storey,under-y);box(tower,S(Math.round(y/storey)%2?coral:cream),t.x,y+h/2,t.z,c*2,h,c*2)}
 box(tower,S(0xf4ead6),t.x,t.top-.1,t.z,c*2+.4,.2,c*2+.4)
 // The ladder and the railing are never faded: up on the deck they stand above you, and fading
 // them turned the top into a flickering dither.
 const L=rideTowerLadder,ladderZ=L.face+.18,ladderX=L.w*.8,steel=0xdfe5e9
 for(const side of [-1,1])cylinder(parent,material(steel),L.x+side*ladderX,(t.top+1)/2,ladderZ,.05,.05,t.top+1,10)
 for(let y=.3;y<t.top;y+=.33){const rung=cylinder(parent,material(steel),L.x,y,ladderZ,.034,.034,ladderX*2,8);rung.rotation.z=Math.PI/2}
 // Railing round the top: open at the ladder (front) and at the two rides' starts (back).
 const rail=(x0:number,z0:number,x1:number,z1:number)=>{
  const len=Math.hypot(x1-x0,z1-z0),mx=(x0+x1)/2,mz=(z0+z1)/2,horizontal=Math.abs(x1-x0)>Math.abs(z1-z0)
  box(parent,material(0xffffff),mx,t.top+1,mz,horizontal?len:.08,.08,horizontal?.08:len)
  for(let k=0;k<=Math.round(len/1.4);k++){const u=k/Math.max(1,Math.round(len/1.4));box(parent,material(0xffffff),x0+(x1-x0)*u,t.top+.5,z0+(z1-z0)*u,.07,1,.07)}
 }
 const x0=t.x-c,x1=t.x+c,z0=t.z-c,z1=t.z+c
 rail(x0,z1,L.x-.9,z1);rail(L.x+.9,z1,x1,z1)
 rail(x0,z0,x0,z1);rail(x1,z0,x1,z1)
 rail(t.x-1.8,z0,t.x+1.8,z0)
 const board=new T.Mesh(new T.PlaneGeometry(6,1.2),sign('타워 슬라이드','#db7563','#fff6dc',520,104))
 board.position.set(t.x,t.top-2,t.z+c+.05);scene.add(board)
 const boom=waterRides.find(r=>r.boomerang)!,loop=waterRides.find(r=>r.tube)!
 // 스핀 루프: a see-through capsule over its start (the trapdoor), then the closed tube.
 const glass=new T.MeshStandardMaterial({color:0x8fd8f2,transparent:true,opacity:.32,roughness:.15,side:T.DoubleSide,depthWrite:false})
 const capsule=new T.Mesh(new T.CylinderGeometry(.75,.75,2.3,20,1,true),glass);capsule.position.set(loop.start.x,t.top+1.15,loop.start.z);capsule.userData.skipMap=true;scene.add(capsule)
 cylinder(scene,material(coral),loop.start.x,t.top+2.35,loop.start.z,.82,.82,.12,20)
 const pipe=troughAlong(scene,loop.track.points,{lift:loop.lift,radius:loop.radius,paint:glass,closed:true,plane:loop.plane})
 pipe.userData.skipMap=true;pipe.renderOrder=3
 // Coloured hoops round the pipe so the loop reads from far away.
 loop.track.points.forEach((p,i)=>{if(i%6||i<4)return;const hoop=new T.Mesh(new T.TorusGeometry(loop.radius+.04,.06,6,20),material(0xff8a3d));hoop.position.set(p[0],p[1]+loop.lift,p[2]);const q=loop.track.points[Math.min(i+1,loop.track.points.length-1)];hoop.lookAt(q[0],q[1]+loop.lift,q[2]);scene.add(hoop)})
 trackPosts(parent,loop.track.points.filter(p=>p[2]>-660||p[2]<-667),8,0xd8dde2,.14,loop.lift-loop.radius,(x,z)=>Math.abs(x-t.x)<c+1&&Math.abs(z-t.z)<c+1)
 // 부메랑 월: a wide chute down into a towering curved wall, and the flume out into its pool.
 buildBoomerang(parent,scene,boom)
 rim(parent,boomPool);rim(parent,loopPool)
}

// ---- 모험섬 풀 + 물대포 성 ---------------------------------------------------------------------------
function buildFortress(parent:T.Group,scene:T.Scene){
 const S=(c:number)=>material(c,true),M=(c:number)=>material(c),wood=0xc98d55,plank=0xe2b27a
 rim(parent,adventurePool)
 const fort=seeGroup(parent)
 for(const d of fortressDecks){
  box(fort,S(plank),d.x,d.top-.15,d.z,d.w*2,.3,d.d*2)
  for(const [a,b] of [[-1,-1],[1,-1],[-1,1],[1,1]])cylinder(fort,S(wood),d.x+a*(d.w-.2),d.top/2,d.z+b*(d.d-.2),.2,.2,d.top,8)
  // Crenellated walls round the back and sides (the front and the joins stay open).
  for(let i=-d.w+.4;i<=d.w-.4;i+=.8)box(fort,S(i%1.6<.8?0xff6f61:0xffd35c),d.x+i,d.top+.45,d.z-d.d+.1,.5,.9,.16)
 }
 for(const s of fortressSteps)box(fort,S(0x5bc0eb),s.x,s.top/2,s.z,s.w*2,s.top,s.d*2)
 // Turrets with pointed roofs and flags at the high deck's back corners.
 const high=fortressDecks[1]
 for(const a of [-1,1]){
  const x=high.x+a*(high.w+.45),z=high.z-high.d-.4
  cylinder(fort,S(0xf1e4c8),x,2.7,z,.55,.6,5.4,14)
  const roof=new T.Mesh(new T.ConeGeometry(.8,1.5,14),S(0xff6f61));roof.position.set(x,6.15,z);fort.add(roof)
  cylinder(fort,S(0x888888),x,7.3,z,.03,.03,1,6)
  const flag=new T.Mesh(new T.PlaneGeometry(.7,.42),new T.MeshStandardMaterial({color:a<0?0x5bc0eb:0x9bdf6a,side:T.DoubleSide}));flag.position.set(x+.36,7.55,z);fort.add(flag)
 }
 // The two little slides off the high deck.
 for(const r of waterRides.filter(r=>r.small)){
  troughAlong(scene,r.track.points,{lift:r.lift,radius:r.radius,paint:new T.MeshStandardMaterial({color:r.start.x>560?0x9bdf6a:0xff8fb1,roughness:.35,side:T.DoubleSide}),water:true})
  trackPosts(parent,r.track.points,10,0xffd35c,.1,r.lift-r.radius)
 }
 const board=new T.Mesh(new T.PlaneGeometry(5.5,1),sign('🏰 모험섬 풀','#2f7d88','#fff6dc',420,76))
 board.position.set(adventurePool.x-8,2.4,adventurePool.z+adventurePool.d+.7);scene.add(board)
 for(const a of [-1,1])cylinder(parent,M(0xf5f2ea),adventurePool.x-8+a*2.4,1,adventurePool.z+adventurePool.d+.65,.07,.07,2,8)
}

// ---- 크레이지 리버: the conveyor up and the rapids channel down ---------------------------------------
function buildRapids(parent:T.Group,scene:T.Scene){
 rim(parent,raftPool)
 const l=raftLift,S=(c:number)=>material(c,true)
 // The conveyor: a ribbed belt between two rails, on legs.
 const length=Math.hypot(l.z0-l.z1,l.top),angle=Math.atan2(l.top,l.z0-l.z1)
 const belt=new T.Group();belt.position.set(l.x,l.top/2-.12,(l.z0+l.z1)/2);belt.rotation.x=angle;scene.add(belt)
 const slab=new T.Mesh(new T.BoxGeometry(2.4,.2,length),material(0x3b4650));belt.add(slab)
 for(let u=-length/2+.4;u<length/2;u+=.8){const rib=new T.Mesh(new T.BoxGeometry(2.3,.06,.12),material(0x6c7a86));rib.position.set(0,.12,u);belt.add(rib)}
 for(const s of [-1,1]){const side=new T.Mesh(new T.BoxGeometry(.18,.7,length),material(0xffc94a));side.position.set(s*1.3,.3,0);belt.add(side)}
 for(let z=l.z0-6;z>l.z1;z-=7){const y=l.top*(l.z0-z)/(l.z0-l.z1);if(y>1)for(const s of [-1,1])cylinder(parent,S(0x9aa5ad),l.x+s*1.1,y/2-.2,z,.14,.18,y-.4,8)}
 box(parent,S(0x9c8f7a),l.x,l.top-.35,l.z1-2.2,3.2,.5,4.6)
 cylinder(parent,S(0x9aa5ad),l.x,(l.top-.6)/2,l.z1-2.2,.35,.45,l.top-.6,10)
 // The rapids: a wide, rocky channel with white water racing down it, boulders along its lips.
 const points=raftTrack.points.filter((_,i)=>raftTrack.at[i]>=raftLiftEnd-1)
 const rock=new T.MeshStandardMaterial({color:0xa89a82,roughness:.9,side:T.DoubleSide})
 troughAlong(scene,points,{lift:1.65,radius:1.9,paint:rock,water:true})
 for(let i=6;i<points.length-6;i+=9){
  const p=points[i],q=points[i+1],dx=q[0]-p[0],dz=q[2]-p[2],h=Math.hypot(dx,dz)||1,side=i%18?1:-1
  const stone=oval(scene,material(0x8d8273),p[0]-dz/h*1.85*side,p[1]+1.7,p[2]+dx/h*1.85*side,.45,.32,.55);stone.rotation.y=i
 }
 trackPosts(parent,points,24,0x8d8273,.3,-.25)
 const board=new T.Mesh(new T.PlaneGeometry(5.5,1),sign('🛶 크레이지 리버','#2f7d88','#fff6dc',420,76))
 board.position.set(raftPool.x-4,2.4,raftPool.z+raftPool.d+.7);scene.add(board)
 for(const a of [-1,1])cylinder(parent,material(0xf5f2ea),raftPool.x-4+a*2.4,1,raftPool.z+raftPool.d+.65,.07,.07,2,8)
}

// ---- Giant slide --------------------------------------------------------------------------------
// A slim striped tower with a ladder up its front (the camera's side). The tower turns see-through
// where it stands between the camera and you (seeGroup); in the 3D view it stays solid. No roof
// over the top, so you see the whole park from up there.
const slideWater=new T.ShaderMaterial({
 transparent:true,depthWrite:false,side:T.DoubleSide,
 uniforms:{clock:waterTime},
 vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 // uv.x: metres down the tube, uv.y: 0..1 across. Streaks race down it, foam along the sides.
 fragmentShader:`uniform float clock;varying vec2 vUv;
 void main(){
  float across=abs(vUv.y*2.-1.);
  float run=vUv.x*.45-clock*5.5;
  float streak=smoothstep(.72,1.,sin(run*6.2831+sin(vUv.y*9.+vUv.x*.3)*1.4))*(1.-across*.6);
  float foam=smoothstep(.62,.98,across)*(.6+.4*sin(vUv.x*3.1-clock*20.));
  vec3 color=mix(vec3(.36,.78,.92),vec3(.95,1.,1.),clamp(streak*.7+foam*.8,0.,1.));
  gl_FragColor=vec4(color,.55+streak*.3+foam*.25);
  #include <colorspace_fragment>
 }`
})
function buildSlide(parent:T.Group,scene:T.Scene){
 const t=slideTower,c=t.core,storey=3
 const S=(color:number)=>material(color,true)
 const tower=seeGroup(parent)
 for(let y=0;y<t.top-.01;y+=storey){const h=Math.min(storey,t.top-y);box(tower,S(Math.round(y/storey)%2?teal:cream),t.x,y+h/2,t.z,c*2,h,c*2)}
 box(tower,S(0xf4ead6),t.x,t.top-.1,t.z,c*2+.4,.2,c*2+.4)
 // The ladder up the front: two rails and a rung every third of a metre, hoops up high.
 const L=slideLadder,ladderZ=L.face+.18,ladderX=L.w*.8,steel=0xdfe5e9
 for(const side of [-1,1])cylinder(tower,S(steel),L.x+side*ladderX,(t.top+1)/2,ladderZ,.05,.05,t.top+1,10)
 for(let y=.3;y<t.top;y+=.33){const rung=cylinder(tower,S(steel),L.x,y,ladderZ,.034,.034,ladderX*2,8);rung.rotation.z=Math.PI/2}
 // A railing round the top deck, open at the ladder and where the tube leaves.
 for(const [dx,dz,w,d] of [[-.6,-1,c*.8,0],[.6,-1,c*.8,0],[-1,0,0,c*2],[1,0,0,c*2],[-.55,1,c*.9,0],[.55,1,c*.9,0]]){
  const x=t.x+dx*c,z=t.z+dz*c,len=Math.max(w,d)
  box(tower,S(0xffffff),x,t.top+1,z,w||.08,.08,d||.08)
  for(let k=0;k<=Math.round(len/1.5);k++){const u=-len/2+k*len/Math.round(len/1.5);box(tower,S(0xffffff),x+(w?u:0),t.top+.5,z+(d?u:0),.07,1,.07)}
 }
 const board=new T.Mesh(new T.PlaneGeometry(6,1.2),sign('거대 슬라이드','#e2574c','#fff6dc',520,104))
 board.position.set(t.x,t.top-2,t.z+c+.05);scene.add(board)
 const o=c
 // The tube: an open trough (a half pipe) along the ride's path, on posts.
 const {points}=slidePath,ring=14,radius=1.05,pos:number[]=[],idx:number[]=[]
 for(let i=0;i<points.length;i++){
  const p=points[i],q=points[Math.min(points.length-1,i+1)],r=points[Math.max(0,i-1)]
  const dx=q[0]-r[0],dz=q[2]-r[2],len=Math.hypot(dx,dz)||1,sx=-dz/len,sz=dx/len
  for(let k=0;k<=ring;k++){
   const a=Math.PI+k/ring*Math.PI
   pos.push(p[0]+sx*Math.cos(a)*radius,p[1]+.95+Math.sin(a)*radius,p[2]+sz*Math.cos(a)*radius)
  }
  if(i){const b=(i-1)*(ring+1),cc=i*(ring+1);for(let k=0;k<ring;k++)idx.push(b+k,cc+k,b+k+1,b+k+1,cc+k,cc+k+1)}
 }
 const trough=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pos,3))
 trough.setIndex(idx);trough.computeVertexNormals()
 const slidePaint=new T.MeshStandardMaterial({color:0xffb347,roughness:.35,side:T.DoubleSide})
 const tube=new T.Mesh(trough,slidePaint);tube.castShadow=true;tube.receiveShadow=true;scene.add(tube)
 // Running water in the bottom of the tube.
 const wet:number[]=[],wetUv:number[]=[],wetIdx:number[]=[],strands=6
 let run=0
 for(let i=0;i<points.length;i++){
  const p=points[i],q=points[Math.min(points.length-1,i+1)],r=points[Math.max(0,i-1)]
  if(i)run+=Math.hypot(p[0]-points[i-1][0],p[1]-points[i-1][1],p[2]-points[i-1][2])
  const dx=q[0]-r[0],dz=q[2]-r[2],len=Math.hypot(dx,dz)||1,sx=-dz/len,sz=dx/len
  for(let k=0;k<=strands;k++){
   const a=Math.PI*(1.18+.64*k/strands),rr=radius-.03
   wet.push(p[0]+sx*Math.cos(a)*rr,p[1]+.95+Math.sin(a)*rr+.02,p[2]+sz*Math.cos(a)*rr);wetUv.push(run,k/strands)
  }
  if(i){const b=(i-1)*(strands+1),cc=i*(strands+1);for(let k=0;k<strands;k++)wetIdx.push(b+k,cc+k,b+k+1,b+k+1,cc+k,cc+k+1)}
 }
 const water=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(wet,3)).setAttribute('uv',new T.Float32BufferAttribute(wetUv,2))
 water.setIndex(wetIdx)
 const stream=new T.Mesh(water,slideWater);stream.renderOrder=2;stream.userData.skipMap=true;scene.add(stream)
 for(let i=20;i<points.length-4;i+=40){
  const j=postNear(points,i,20,(x,y,z)=>y>1&&!(Math.abs(x-t.x)<o+1.5&&Math.abs(z-t.z)<o+1.5)&&postSpot(x,z,y,.34))
  if(j<0)continue
  const [x,y,z]=points[j]
  cylinder(parent,0xd8dde2,x,y/2,z,.24,.34,y,10)
 }
 rim(parent,splashPool)
}

// ---- Sunbeds, bridges, tubes, palms ---------------------------------------------------------
function loungers(parent:T.Group){
 sunbeds.forEach((b,i)=>{
  const g=new T.Group();g.position.set(b.x,0,b.z);g.rotation.y=b.yaw;parent.add(g)
  box(g,0xf7f3ea,0,.32,.15,.9,.12,1.6)
  const back=box(g,0xf7f3ea,0,.55,-.75,.9,.1,.7);back.rotation.x=-.6
  box(g,i%2?0x4aaeb3:0xdb7563,0,.4,.15,.82,.05,1.5)
  for(const [x,z] of [[-.38,.8],[.38,.8],[-.38,-.6],[.38,-.6]])box(g,0xbdbdbd,x,.14,z,.06,.28,.06)
  if(i%2===0&&!inHall(b.x,b.z)){
   cylinder(g,0xeeeeee,.9,1.2,-.2,.04,.04,2.4,6)
   for(let k=0;k<8;k++){
    const piece=new T.Mesh(new T.CylinderGeometry(.08,1.4,.45,1,1,false,k*Math.PI/4,Math.PI/4),material(k%2?0xffffff:(i%4?coral:teal)))
    piece.material.side=T.DoubleSide;piece.position.set(.9,2.35,-.2);g.add(piece)
   }
  }
 })
}
function bridges(parent:T.Group){
 for(const b of parkBridges){
  const g=new T.Group();g.position.set(b.x,0,b.z);g.rotation.y=b.yaw;parent.add(g)
  box(g,0xaf8463,0,(b.top+b.bottom)/2,0,b.w*2,b.top-b.bottom,b.d*2)
  for(let i=0;i<24;i++)box(g,i%2?0xd0a77f:0xe0b990,0,b.top+.015,-6.1+i*.53,b.w*2,.035,.5)
  for(const side of [-1,1]){
   const x=side*(b.w-.09)
   box(g,0x785d52,x,b.top+1,0,.16,.13,b.d*2)
   for(const z of [-6,-3,0,3,6])box(g,0xb88b6e,x,b.top+.5,z,.16,1,.16)
  }
 }
 for(const s of parkBridgeSteps)tbox(parent,cream,s.x,s.top/2,s.z,s.w*2,s.top,s.d*2,s.yaw)
}


export class WaterPark{
 setSubmerged(submerged:number){waterSubmerged.value=submerged}
 private readonly wave=new T.Group()
 private readonly foam:T.InstancedMesh<T.IcosahedronGeometry,T.MeshBasicMaterial>
 private readonly riverFoam:T.InstancedMesh
 private readonly caveGroup=new T.Group()
 private readonly cavePaints:T.Material[]=[]
 private readonly hallRoof=new T.Group()
 private readonly roofPaints={
  glass:new T.MeshStandardMaterial({color:0xcfeef2,transparent:true,opacity:.3,roughness:.08,metalness:.1,depthWrite:false,side:T.DoubleSide}),
  ribs:new T.MeshStandardMaterial({color:0xf6f4ee,roughness:.6,transparent:true,opacity:1}),
 }
 private readonly point=new T.Object3D()
 private readonly play:Playground
 private time=0
 constructor(s:T.Group,scene:T.Scene){
  this.wave.userData.skipMap=true
  deck(scene)
  waterBody(scene)
  wavePoolDressing(s,scene)
  rim(s,divingPool)
  buildDiveTower(s)
  castle(s,scene)
  cave(this.caveGroup);scene.add(this.caveGroup)
  // The cave's own copies of its paints, so it can turn half see-through on its own.
  const own=new Map<T.Material,T.Material>()
  this.caveGroup.traverse(o=>{
   if(!(o instanceof T.Mesh))return
   const m=o.material as T.Material
   if(!own.has(m)){const copy=m.clone();copy.transparent=true;own.set(m,copy);this.cavePaints.push(copy)}
   o.material=own.get(m)!
  })
  buildHall(s,scene,this.hallRoof,this.roofPaints)
  buildSlide(s,scene)
  buildSnackBar(s,scene)
  buildCabanas(s)
  buildRideTower(s,scene)
  buildFortress(s,scene)
  buildRapids(s,scene)
  // 노천 회복 온천 (the pool itself, its stones and steam are drawn with the other hot springs).
  {
   const p=parkOutdoorSpring,board=new T.Mesh(new T.PlaneGeometry(5,1),sign('♨ 노천 회복 온천','#a5523a','#fff6dc',420,76))
   board.position.set(p.x,2.3,p.z+p.r+1.4);scene.add(board)
   for(const a of [-1,1])cylinder(s,material(0x8a5a3e),p.x+a*2.2,1,p.z+p.r+1.35,.08,.08,2,8)
  }
  this.play=buildPlayground(s,scene)
  loungers(s)
  bridges(s)
  for(const [x,z] of [...tubeStations,dolphinStation]){
   box(s,0xceaa78,x,.027,z,1.92,.035,1.8)
   for(const side of [-1,1])box(s,0xf2e9ca,x+side*.97,.054,z,.046,.021,1.8)
  }
  // Palms dotted round the park (only where it is dry and nothing stands).
  const slideNear=(x:number,z:number)=>[slidePath,raftTrack,...waterRides.map(r=>r.track)].some(t=>t.points.some(p=>Math.abs(p[0]-x)<7&&Math.abs(p[2]-z)<7))||[adventurePool,raftPool,boomPool,loopPool].some(p=>Math.abs(p.x-x)<p.w+11&&Math.abs(p.z-z)<p.d+11)||Math.hypot(x-rideTower.x,z-rideTower.z)<14||Math.hypot(x-parkOutdoorSpring.x,z-parkOutdoorSpring.z)<parkOutdoorSpring.r+4
  for(let i=0;i<60;i++){
   const x=parkDeck.x+(Math.sin(i*12.9898)*43758.5453%1)*parkDeck.w*1.8,z=parkDeck.z+(Math.sin(i*78.233)*12543.13%1)*parkDeck.d*1.8
   if(!insidePark(x,z)||parkDepth(x,z)>0||parkDepth(x+3,z)>0||parkDepth(x-3,z)>0||parkDepth(x,z+3)>0||parkDepth(x,z-3)>0)continue
   if(x>hall.x0-4&&x<hall.x1+4&&z>hall.z0-4&&z<hall.z1+4)continue
   if(Math.hypot(x-slideTower.x,z-slideTower.z)<16||slideNear(x,z)||Math.hypot(x-divingPool.x,z-divingPool.z)<24||Math.hypot(x-parkGate.x,z-parkGate.z)<18)continue
   if(sunbeds.some(b=>Math.hypot(b.x-x,b.z-z)<4)||parkBridges.some(b=>Math.hypot(b.x-x,b.z-z)<12)||tubeStations.some(([tx,tz])=>Math.hypot(tx-x,tz-z)<5))continue
   if(Math.hypot(x-wavePool.cx,z-wavePool.cz)<80)continue
   if(Math.hypot(x-playPool.x,z-playPool.z)<24||Math.hypot(x-outdoorRestaurant.x,z-outdoorRestaurant.z-8)<22||Math.hypot(x-churrosCart.x,z-churrosCart.z)<8||cabanas.some(c=>Math.hypot(c.x-x,c.z-z)<8))continue
   palm(s,x,z,5+(i%3))
  }
  // The wave crest (one per period, it runs out of the channel).
  const waveShape=new T.Shape()
  waveShape.moveTo(2.6,0);waveShape.quadraticCurveTo(.85,.16,.28,1.45)
  waveShape.quadraticCurveTo(-.13,2.43,-.93,2.12)
  waveShape.quadraticCurveTo(-.51,1.46,-.97,.91)
  waveShape.quadraticCurveTo(-1.27,.23,-1.77,0);waveShape.closePath()
  const crestGeo=new T.ExtrudeGeometry(waveShape,{depth:wavePool.half*2-.4,bevelEnabled:false,curveSegments:12})
  crestGeo.translate(0,0,-wavePool.half+.2);crestGeo.rotateY(Math.PI/2)
  const positions=crestGeo.attributes.position,colors:number[]=[]
  const tint=new T.Color(),base=new T.Color(0x43aebf),lip=new T.Color(0xbaf5ff)
  for(let i=0;i<positions.count;i++){
   const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i),rise=y/2.25
   positions.setXYZ(i,x,y*(.975+.025*Math.cos(x*.24)),z+Math.sin(x*.34)*rise*.32)
   tint.copy(base).lerp(lip,T.MathUtils.smoothstep(rise,.20,1));colors.push(tint.r,tint.g,tint.b)
  }
  crestGeo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const crest=new T.Mesh(crestGeo,new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.58,depthWrite:false}))
  crest.renderOrder=2
  this.wave.add(crest)
  const foamPaint=new T.MeshBasicMaterial({color:0xeaffef,transparent:true,opacity:.8,depthWrite:false})
  this.foam=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),foamPaint,176)
  this.foam.renderOrder=3;this.foam.frustumCulled=false;this.wave.add(this.foam);this.wave.visible=false;scene.add(this.wave)
  this.wave.rotation.y=Math.atan2(wavePool.ux,wavePool.uz)
  this.riverFoam=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial({color:0xa9e3df}),280)
  this.riverFoam.userData.skipMap=true
  this.riverFoam.frustumCulled=false;scene.add(this.riverFoam)
 }
 // The tipping bucket fills, tips, pours and swings back; the cannons sweep and spray.
 private animatePlayground(now:number){
  const g=this.play,phase=bucketPhase(now),pour=phase-(bucketCycle-bucketDump),b=playBucket
  const t=pour>0?pour/bucketDump:-1
  const tilt=t<0?Math.sin(now/700)*.03:t<.25?t/.25*2.3:t<.7?2.3:2.3*(1-(t-.7)/.3)
  g.bucket.rotation.z=tilt
  const level=t<0?phase/(bucketCycle-bucketDump):Math.max(0,1-t/.45)
  g.fill.visible=level>.02;g.fill.scale.y=Math.max(.01,level*1.4);g.fill.position.y=-.8+level*.7
  const falling=t>.15&&t<.8
  g.fall.visible=falling
  if(falling){const h=b.y-.6;g.fall.scale.set(1,h,1);g.fall.position.set(b.x,h/2,b.z)}
  const ring=t>.2&&t<1?(t-.2)/.8:-1
  g.splash.visible=ring>=0
  if(ring>=0){g.splash.scale.setScalar(1.5+ring*9);(g.splash.material as T.MeshBasicMaterial).opacity=.7*(1-ring)}
  const point=this.point,per=cannonDrops
  g.cannons.forEach((gun,i)=>{
   const w=waterCannons[i],[yaw,firing,lift=0]=cannonView.aims[i]??[w.yaw,0,0]
   // W/S: the nozzle tips up (a higher, longer arc) or down (short and low).
   const barrel=gun.userData.barrel as T.Mesh,tip=Math.PI/2-.35-lift*.35
   barrel.rotation.x+=(tip-barrel.rotation.x)*.35
   gun.rotation.y+=Math.atan2(Math.sin(yaw-gun.rotation.y),Math.cos(yaw-gun.rotation.y))*.35
   const ux=Math.sin(gun.rotation.y),uz=Math.cos(gun.rotation.y)
   // Firing: an arc out to the cannon's reach (higher and longer with the nozzle up). Idle: nothing.
   const reach=cannonReach(lift),rise=.9+lift*1.6
   for(let k=0;k<per;k++){
    const u=((now/450+k/per)%1),dist=u*(reach-.6)
    if(firing)point.position.set(w.x+ux*(.9+dist),w.y+1.75+u*rise-u*u*(rise+1+w.y*.9),w.z+uz*(.9+dist))
    else point.position.set(w.x,-5,w.z)
    point.scale.setScalar(firing?.8+u*.9:.001);point.updateMatrix();g.drops.setMatrixAt(i*per+k,point.matrix)
   }
  })
  g.drops.instanceMatrix.needsUpdate=true
 }
 // viewer: where the camera's duck is; cut: false in the 3D view (U), where nothing is faded.
 update(dt:number,wave:ParkWave|null,near:boolean,viewer?:{x:number;y:number;z:number;cut?:boolean}){
  this.riverFoam.visible=near
  if(viewer){
   const c=parkCave,fade=viewer.cut!==false
   let inside=false
   // Under the vault: within its inner walls, anywhere along the tunnel.
   if(fade&&viewer.y<c.height-1)for(let d=c.from;d<=c.to&&!inside;d+=1.5){const p=lazyAt(d);inside=Math.hypot(p.x-viewer.x,p.z-viewer.z)<c.inner+.4}
   for(const m of this.cavePaints){m.opacity=inside?.5:1;m.depthWrite=!inside}
   this.hallRoof.visible=!fade||cut.a.value!==hallCutId&&!exteriorCut(hallCutId)
  }
  if(!near){this.wave.visible=false;return}
  this.time+=dt;waterTime.value=this.time
  this.animatePlayground(Date.now())
  const point=this.point,mainFoam=232
  for(let i=0;i<this.riverFoam.count;i++){
   const arm=i>=mainFoam,length=arm?caveRiver.length:lazyRiver.length,share=arm?(i-mainFoam)/(this.riverFoam.count-mainFoam):i/mainFoam
   const d=(share*length+this.time*3.9)%length
   const at=arm?caveAt(d,((i%5)-2)*1.2):lazyAt(d,((i%7)-3)*1.04)
   point.position.set(at.x,.062,at.z)
   point.rotation.set(0,at.yaw,0)
   point.scale.set(.085,.014,.3+(i%4)*.12);point.updateMatrix();this.riverFoam.setMatrixAt(i,point.matrix)
  }
  this.riverFoam.instanceMatrix.needsUpdate=true
  this.wave.visible=wave!==null
  if(!wave)return
  const at=wavePoint(wave.front,0)
  this.wave.position.set(at.x,0,at.z)
  this.wave.scale.set(1,Math.max(.01,wave.height/2.23),1)
  this.foam.material.opacity=Math.min(.86,wave.height*.58)
  point.rotation.set(0,0,0)
  for(let i=0;i<this.foam.count;i++){
   const spray=i>=112,along=spray?(i-112)/63:i/111
   const x=(along-.5)*(wavePool.half*2-.7),r=.6+.4*Math.sin(i*7.3)
   const age=spray?(this.time*(1.7+r*.5)+i*.538)%1:0
   const z=.48+Math.sin(i*3.6)*.33+Math.sin(x*.34)*.24+age*1.18
   const y=2.02+r*.22+.08*Math.sin(this.time*10+i*.83)+age*(1.1-age*2.25)
   point.position.set(x,y,z)
   if(spray)point.scale.setScalar((.07+r*.16)*(1-age))
   else point.scale.set(.22+r*.35,.07+r*.12,.17+r*.21)
   point.updateMatrix();this.foam.setMatrixAt(i,point.matrix)
  }
  this.foam.instanceMatrix.needsUpdate=true
  void waveSpan;void parkEntrance;void mesh;void wallRun;void diveDeck;void diveTower;void diveLadder;void parkBridgeSteps;void wallSolids;void wallHeight;void wallThick;void stone;void stoneDark
 }
}
