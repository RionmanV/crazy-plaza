// Knocking scenery over: furniture slides and tumbles the way it was hit, trees fall over.
// Everything stands back up after `propLife` (the client blinks it for the last `propBlink`).
import {props,house,houses,playerRadius} from './world.mjs'
export const propLife=30000
export const propBlink=3000
// How far each kind slides per hit (scaled by the hit's power), and whether it tips over.
const slide={bed:1.1,dresser:1.3,table:2,stool:2.6}
const tips={table:true,stool:true,tree:true}
// state: Map id -> {dx,dz,yaw,fall,dir,until}. dx/dz: offset from where it stands,
// yaw: extra spin, fall: 1 when lying on its side, dir: the direction it fell or slid.
// open.knocked is kept in step so knocked props stop blocking.
export function knockProp(state,open,id,dirX,dirZ,power,time){
 const prop=props[id]
 if(!prop||power<prop.power)return false
 const length=Math.hypot(dirX,dirZ)||1,ux=dirX/length,uz=dirZ/length,dir=Math.atan2(ux,uz)
 const now=state.get(id)??{dx:0,dz:0,yaw:0,fall:0,dir,hits:0}
 now.hits++;now.until=time+propLife
 if(prop.kind==='tree'){if(!now.fall)Object.assign(now,{fall:1,dir})}
 else{
  // Slide, but stay inside the house walls.
  const [hx,hz]=houses[prop.house],room=.35+prop.r*.6
  const distance=slide[prop.kind]*(.8+.4*power)
  const clampX=v=>Math.max(hx-house.w+room,Math.min(hx+house.w-room,v))
  const clampZ=v=>Math.max(hz-house.d+room,Math.min(hz+house.d-room,v))
  const fromX=prop.x+now.dx,fromZ=prop.z+now.dz
  let x=clampX(fromX+ux*distance),z=clampZ(fromZ+uz*distance)
  // Shoved into a wall: the rest of the push skids it along the wall.
  // Straight into it: skid towards the middle of the room, where there is space.
  const left=distance-Math.hypot(x-fromX,z-fromZ)
  if(left>.2){
   if(Math.abs(uz)>Math.abs(ux))x=clampX(x+(Math.abs(ux)>.2?Math.sign(ux):Math.sign(hx-x)||1)*left*.8)
   else z=clampZ(z+(Math.abs(uz)>.2?Math.sign(uz):Math.sign(hz-z)||1)*left*.8)
  }
  now.dx=x-prop.x;now.dz=z-prop.z;now.dir=dir
  now.yaw+=(now.hits%2?1:-1)*(.5+.35*power)
  if(tips[prop.kind])now.fall=1
 }
 state.set(id,now)
 open.knocked?.add(id)
 return true
}
// Props whose time is up stand back up, unless someone is standing where they go.
export function restoreProps(state,open,time,bodies=[]){
 for(const [id,now] of state){
  if(time<now.until)continue
  const prop=props[id]
  if(bodies.some(b=>Math.hypot(b.x-prop.x,b.z-prop.z)<prop.r+(b.radius??playerRadius)+.2)){now.until=time+1000;continue}
  state.delete(id);open.knocked?.delete(id)
 }
}
// Props within `reach` of (x,z): [id, distance, dx, dz] measured to where each one is now.
export function propsNear(state,x,z,reach){
 const found=[]
 for(const [id,prop] of props.entries()){
  const now=state.get(id),px=prop.x+(now?.dx??0),pz=prop.z+(now?.dz??0)
  const dx=px-x,dz=pz-z,distance=Math.hypot(dx,dz)
  if(distance<reach+prop.r)found.push([id,distance,dx,dz])
 }
 return found
}
// Snapshot form: [id, dx, dz, yaw, fall, dir, seconds left].
export const propSnapshot=(state,time)=>[...state].map(([id,s])=>[id,+s.dx.toFixed(2),+s.dz.toFixed(2),+s.yaw.toFixed(2),s.fall,+s.dir.toFixed(2),+Math.max(0,(s.until-time)/1000).toFixed(1)])
