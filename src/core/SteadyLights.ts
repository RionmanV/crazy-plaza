import * as T from 'three'
import {lightBudget} from './LightBudget'

// three.js builds every material's shader for the exact number of point and spot lights that are
// switched on. So whenever that number changed — a lamp, the tree or a skill's flash switching on
// or off, or a group with lights in it going off screen — everything in view had its shader
// rebuilt, and the game froze for up to seconds (worst on the highest quality, with the most
// lights). Here the number is the same in every picture: the lights that matter most (lit, then
// nearest) up to the budget are on, any others are off for that picture, and placeholders that
// give no light fill up to the budget. A shader is then built once (behind the loading screen,
// see prepareShaders) and never again, unless the quality step changes the budget.
type Kind='point'|'spot'
const lights:{point:T.Light[];spot:T.Light[]}={point:[],spot:[]}
const pads:{point:T.Light[];spot:T.Light[]}={point:[],spot:[]}
const padSet=new Set<T.Light>()
let scannedAt=-Infinity
const hidden:T.Light[]=[]
const where=new T.Vector3()

function scan(scene:T.Scene,now:number){
 if(now-scannedAt<2000)return
 scannedAt=now
 lights.point.length=0;lights.spot.length=0
 scene.traverse(object=>{
  // Shadow-casting lights are left alone: their own count is part of the shader too, and the sun
  // is the only one.
  if(padSet.has(object as T.Light)||!(object as T.Light).isLight||(object as T.Light).castShadow)return
  if(object instanceof T.PointLight)lights.point.push(object)
  else if(object instanceof T.SpotLight)lights.spot.push(object)
 })
}
function pad(scene:T.Scene,kind:Kind,count:number){
 const list=pads[kind]
 while(list.length<count){
  const light=kind==='point'?new T.PointLight(0,0,1):new T.SpotLight(0,0,1)
  // Far under the map and giving no light: only there to be counted.
  light.position.set(0,-5000,0);light.matrixAutoUpdate=false;light.updateMatrix()
  scene.add(light);list.push(light);padSet.add(light)
 }
}
// On in the picture: its own flag and all its parents', and its top-level group not left out of
// this picture (cull.ts leaves off-screen movers out of scene.children).
function shown(light:T.Object3D,scene:T.Scene,away?:ReadonlySet<T.Object3D>){
 let object:T.Object3D=light
 while(object.parent&&object.parent!==scene){if(!object.visible)return false;object=object.parent}
 return object.visible&&object.parent===scene&&!away?.has(object)
}
function settle(scene:T.Scene,kind:Kind,cap:number,eye:T.Vector3,away?:ReadonlySet<T.Object3D>){
 const on:{light:T.Light;score:number}[]=[]
 for(const light of lights[kind]){
  if(!shown(light,scene,away))continue
  light.getWorldPosition(where)
  // Lit lights first, then the nearest.
  on.push({light,score:(light.intensity>0?0:1e9)+where.distanceToSquared(eye)})
 }
 if(on.length>cap){
  on.sort((a,b)=>a.score-b.score)
  for(let i=cap;i<on.length;i++){on[i].light.visible=false;hidden.push(on[i].light)}
 }
 pad(scene,kind,cap)
 const missing=Math.max(0,cap-on.length)
 pads[kind].forEach((light,i)=>light.visible=i<missing)
 for(let i=cap;i<pads[kind].length;i++)pads[kind][i].visible=false
}
// Draws (or prepares) a picture of the main scene with the steady light count.
export function withSteadyLights<R>(scene:T.Scene,eye:T.Vector3,draw:()=>R,away?:ReadonlySet<T.Object3D>):R{
 scan(scene,performance.now())
 settle(scene,'point',lightBudget.points,eye,away)
 settle(scene,'spot',lightBudget.spots,eye,away)
 try{return draw()}
 finally{for(const light of hidden.splice(0))light.visible=true}
}
// Behind the loading screen: every material in the scene gets its shader built for the steady
// light count (in parallel where the browser can), instead of one by one as each first comes
// into view.
export async function prepareShaders(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.Camera){
 scannedAt=-Infinity
 await withSteadyLights(scene,camera.position,()=>renderer.compileAsync(scene,camera))
}
