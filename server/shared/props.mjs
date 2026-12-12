// Knocking scenery over: furniture slides and tumbles the way it was hit, trees fall over.
// Everything stands back up after `propLife` (the client blinks it for the last `propBlink`).
import {props,house,houses,playerRadius} from './world.mjs'
export const propLife=30000
export const propBlink=3000
// How far each kind slides per hit (scaled by the hit's power), and whether it tips over.
const slide={bed:1.1,dresser:1.3,table:2,stool:2.6}
const tips={table:true,stool:true,tree:true}
// How tall the pieces that tip over are (lying down, they reach that much further).
const standing={table:.76,stool:.48}
// state: Map id -> {dx,dz,yaw,fall,dir,until}. dx/dz: offset from where it stands,
// yaw: extra spin, fall: 1 when lying on its side, dir: the direction it fell or slid.
// open.knocked is kept in step so knocked props stop blocking.
export function knockProp(state,open,id,dirX,dirZ,power,time){
 const prop=props[id]
 if(!prop||power<prop.power)return false
 const length=Math.hypot(dirX,dirZ)||1,ux=dirX/length,uz=dirZ/length,dir=Math.atan2(ux,uz)
 const now=state.get(id)??{dx:0,dz:0,yaw:0,fall:0,dir,hits:0}
 now.hits++;now.until=time+propLife
 if(prop.house<0){
  if(!now.fall)Object.assign(now,{fall:1,dir,dx:prop.kind==='bench'?ux*.38:0,dz:prop.kind==='bench'?uz*.38:0})
 }
 else{
  const [hx,hz]=houses[prop.house]
  const distance=slide[prop.kind]*(.8+.4*power)
  now.yaw+=(now.hits%2?1:-1)*(.5+.35*power)
  if(tips[prop.kind])now.fall=1
  // Slide, but keep the whole piece inside the walls: its turned footprint, plus its height
  // once it lies on its side. (Walls are .2 thick, so the room is 2.8 x 2.2 each way.)
  const [ax,az]=prop.half??[prop.r,prop.r],c=Math.abs(Math.cos(now.yaw)),s=Math.abs(Math.sin(now.yaw))
  const lying=now.fall?(standing[prop.kind]??0):0
  const roomX=Math.min(house.w-.2,c*ax+s*az+lying+.03),roomZ=Math.min(house.d-.2,s*ax+c*az+lying+.03)
  const clampX=v=>Math.max(hx-house.w+.2+roomX,Math.min(hx+house.w-.2-roomX,v))
  const clampZ=v=>Math.max(hz-house.d+.2+roomZ,Math.min(hz+house.d-.2-roomZ,v))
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
