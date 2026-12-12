import * as T from 'three'
import {withSteadyLights} from '../core/SteadyLights'

// Big batches of fixed scenery are split into map cells (see merge.ts and Props.ts). three.js
// walks every object in the scene twice a frame (once for the sun's shadow, once for the picture)
// and recomputes every world matrix on the way, so thousands of far-away batches cost CPU even
// though none is drawn. Here each cell is one group: when its box is outside the camera's view the
// whole group is hidden and three.js skips everything under it. The box is grown a little so
// shadows from just off screen still fall onto the edge of the picture.
type Cell={group:T.Object3D;box:T.Box3}
const cells:Cell[]=[]
const frustum=new T.Frustum(),viewProjection=new T.Matrix4()
const shadowMargin=new T.Vector3(16,4,16)
export function addCell(group:T.Object3D,box:T.Box3){cells.push({group,box:box.clone().expandByVector(shadowMargin)})}
// Fixed scenery never moves: work out its matrices once and then stop three.js recomputing them
// (and walking its children for that) every frame.
export function freeze(root:T.Object3D){
 root.updateMatrixWorld(true)
 root.updateMatrixWorld=()=>{}
 root.updateWorldMatrix=()=>{}
}
export function cullCells(camera:T.Camera){
 camera.updateMatrixWorld()
 viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
 frustum.setFromProjectionMatrix(viewProjection)
 for(const cell of cells)cell.group.visible=frustum.intersectsBox(cell.box)
}
// Things that move but sit where their position says (other players' avatars, building doors):
// while one is off screen it is left out of the scene for that render, so three.js neither works
// out its matrices nor walks its parts. Its own visible flag is never touched.
const movers=new Map<T.Object3D,number>()
export function addMover(object:T.Object3D,radius:number){movers.set(object,radius)}
const sphere=new T.Sphere(),away=new Set<T.Object3D>()
export function renderCulled(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.Camera){
 cullCells(camera)
 away.clear()
 for(const [object,radius] of movers){
  if(object.parent!==scene){if(!object.parent)movers.delete(object);continue}
  sphere.center.copy(object.position);sphere.radius=radius+shadowMargin.x
  if(!frustum.intersectsSphere(sphere))away.add(object)
 }
 const start=performance.now()
 // The light count is settled with every child still in the scene (movers' lights included).
 withSteadyLights(scene,camera.position,()=>{
  const all=scene.children
  if(away.size)scene.children=all.filter(object=>!away.has(object))
  try{renderer.render(scene,camera)}finally{scene.children=all}
 },away)
 renderTime+=(performance.now()-start-renderTime)*.2
}
// For a picture of the whole map: every cell shown.
export function showAllCells(){for(const cell of cells)cell.group.visible=true}

// Warming: three.js sends a cell's shapes to the graphics card the first time it is drawn, and a
// first look at a whole new district (or the map picture, which draws everything) can freeze the
// game for most of a second. So in frames with time to spare, the nearest cells not yet seen are
// drawn one or two at a time into a single corner pixel just before the real picture (which then
// paints over it). Once every cell is on the card, onWarm's callbacks run (the map picture waits
// for this: then it costs a few milliseconds instead of a freeze).
const warm=new WeakSet<T.Object3D>(),warmWaiters:(()=>void)[]=[]
const warmCamera=new T.OrthographicCamera(-1,1,1,-1,.1,10),boxSize=new T.Vector3(),boxMiddle=new T.Vector3()
const viewport=new T.Vector4(),scissor=new T.Vector4()
warmCamera.up.set(0,0,-1)
let renderTime=6,warmDone=false
// Above the tallest tower, so a cell's whole column is in the warming view.
const warmTop=600
type Interior={objects:T.Object3D[];x:number;z:number;index:number;meshes?:T.Mesh[]}
const interiors:Interior[]=[]
export function queueInterior(objects:T.Object3D[],x:number,z:number){interiors.push({objects,x,z,index:0})}

const interiorScene=new T.Scene()
const interiorCamera=new T.OrthographicCamera(-1,1,1,-1,.1,100)
function warmInterior(renderer:T.WebGLRenderer,job:Interior){
 if(!job.meshes){
  job.meshes=[]
  for(const root of job.objects){
   root.updateWorldMatrix(true,true)
   root.traverse(object=>{if(object instanceof T.Mesh&&!object.userData.ghostTwin)job.meshes!.push(object)})
  }
 }
 // Upload a limited number of meshes per frame. Furnishings behind walls or in hidden rooms
 // share their actual geometry and textures with these temporary meshes.
 for(const source of job.meshes.slice(job.index,job.index+24)){
  if(source instanceof T.InstancedMesh)continue
  const mesh=new T.Mesh(source.geometry,source.material)
  mesh.matrix.copy(source.matrixWorld);mesh.matrixAutoUpdate=false;mesh.frustumCulled=false
  interiorScene.add(mesh)
 }
 interiorCamera.position.set(job.x,55,job.z+2);interiorCamera.lookAt(job.x,0,job.z)
 try{renderer.render(interiorScene,interiorCamera)}finally{interiorScene.clear()}
 job.index+=24
}
export function onWarm(callback:()=>void){if(warmDone)callback();else warmWaiters.push(callback)}
// While the loading screen is up nobody is playing yet: each frame may spend `ms` warming, late or not.
let rush=0
export function warmRush(ms:number){rush=ms}
// Share of the cells within `radius` of a point that are already on the graphics card (the loading
// screen waits for those round the start, so the first steps never meet a cold cell).
export function warmedNear(point:T.Vector3,radius:number){
 let near=0,ready=0
 for(const cell of cells){
  if(!cell.group.parent||cell.box.distanceToPoint(point)>radius)continue
  near++;if(warm.has(cell.group))ready++
 }
 return near?ready/near:1
}
// frameStart: when this frame's work began; gap: time since the frame before; interval: the time
// a frame may take (from the frame limit). Nothing happens when the frames are already late.
export function warmCells(renderer:T.WebGLRenderer,scene:T.Scene,near:T.Vector3,frameStart:number,gap:number,interval:number){
 if((warmDone&&!interiors.length)||document.hidden||!rush&&gap>interval*1.25)return
 const budget=rush||Math.min(4,interval-(performance.now()-frameStart)-renderTime-2)
 if(budget<=0)return
 const start=performance.now()
 const shown=cells.map(c=>c.group.visible)
 const shadows=renderer.shadowMap.needsUpdate,scissorTest=renderer.getScissorTest()
 renderer.getViewport(viewport);renderer.getScissor(scissor)
 try{
  renderer.shadowMap.needsUpdate=false
  renderer.setScissorTest(true);renderer.setScissor(0,0,1,1);renderer.setViewport(0,0,1,1)
  let interior:Interior|undefined,distance=65
  if(!rush)for(const job of interiors){
   const gap=Math.hypot(job.x-near.x,job.z-near.z)
   if(gap<distance){distance=gap;interior=job}
  }
  if(interior){
   warmInterior(renderer,interior)
   if(interior.index>=interior.meshes!.length)interiors.splice(interiors.indexOf(interior),1)
  }
  if(warmDone||performance.now()-start>=budget)return
  do{
   let best:Cell|null=null,bestDistance=Infinity
   for(const cell of cells){
    if(warm.has(cell.group)||!cell.group.parent)continue
    const d=cell.box.distanceToPoint(near)
    if(d<bestDistance){best=cell;bestDistance=d}
   }
   if(!best){warmDone=true;break}
   warm.add(best.group)
   // Only this cell, seen from straight above so all of it is in view, together with everything
   // else standing in its column (buildings, shops, props… added to the scene on their own): a cell
   // that merely came into the camera's view is still drawn here once, since the things on it
   // outside the view were not sent to the card then.
   for(const cell of cells)cell.group.visible=cell===best
   best.box.getSize(boxSize);best.box.getCenter(boxMiddle)
   Object.assign(warmCamera,{left:-boxSize.x/2,right:boxSize.x/2,top:boxSize.z/2,bottom:-boxSize.z/2,near:.1,far:warmTop-best.box.min.y+10})
   warmCamera.position.set(boxMiddle.x,warmTop,boxMiddle.z);warmCamera.lookAt(boxMiddle.x,best.box.min.y,boxMiddle.z)
   warmCamera.updateProjectionMatrix();warmCamera.updateMatrixWorld()
   withSteadyLights(scene,near,()=>renderer.render(scene,warmCamera))
  }while(performance.now()-start<budget)
 }finally{
  cells.forEach((c,i)=>c.group.visible=shown[i])
  renderer.setScissorTest(scissorTest);renderer.setScissor(scissor);renderer.setViewport(viewport)
  renderer.shadowMap.needsUpdate=shadows
 }
 if(warmDone)for(const callback of warmWaiters.splice(0))callback()
}
