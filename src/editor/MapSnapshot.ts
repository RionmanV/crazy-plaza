// The map editor's picture of the map: the game's own map (World.ts, the same build the game runs)
// drawn from straight above by World.renderMap, plus a sharper close-up of each building the editor
// can move (it asks for them in snapshotAreas). Loaded in a hidden iframe only when the editor asks
// for a new picture, then thrown away, so editing never pays for a 3D world.
import * as T from 'three'
import {World} from '../world/World'
import {storedMapLayout} from '../../server/shared/map-layout.mjs'

export type SnapshotArea={key:string;x:number;z:number;half:number;box?:{x0:number;x1:number;z0:number;z1:number;yaw:number;ground?:boolean}}
export type SnapshotDetail=SnapshotArea&{picture:Blob;icon?:Blob}
export type SnapshotMessage={type:'progress';done:number;label:string}|{type:'done';picture:Blob;details:SnapshotDetail[];layout:string}|{type:'failed';error:string}
const send=(message:SnapshotMessage)=>parent.postMessage(message,location.origin)
const webp=(canvas:HTMLCanvasElement,quality=.9)=>new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('지도 그림을 만들지 못했어요.')),'image/webp',quality))
// About 12 pixels a metre, so a building still looks sharp when the editor is zoomed in.
const sizeOf=(half:number)=>Math.max(96,Math.min(640,Math.round(half*24)))

async function shoot(){
 const areas=((parent as Window&{snapshotAreas?:SnapshotArea[]}).snapshotAreas??[]).slice(0,80)
 const renderer=new T.WebGLRenderer({canvas:document.querySelector<HTMLCanvasElement>('#view')!,antialias:true})
 const world=new World(new T.Scene())
 await world.build(async(done:number,label:string)=>send({type:'progress',done:done*.85,label}),true)
 send({type:'progress',done:.88,label:'지도와 건물 사진을 찍는 중…'})
 const shot=await world.renderMap(renderer,4096,areas.map(area=>({...area,size:sizeOf(area.half)})))
 const picture=await webp(shot.plain)
 const details=await Promise.all(shot.details.map(async(canvas,i)=>{const icon=shot.icons[i];return {...areas[i],picture:await webp(canvas,.92),...(icon?{icon:await webp(icon,.92)}:{})}}))
 renderer.dispose()
 send({type:'done',picture,details,layout:JSON.stringify(storedMapLayout)})
}
shoot().catch(error=>send({type:'failed',error:error instanceof Error?error.message:String(error)}))
