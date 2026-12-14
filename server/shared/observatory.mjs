import {landmarkAt} from './map-layout.mjs'

// Where it stands (the map editor can move it; its path moves along).
const spot=landmarkAt('observatory')
export const observatory={x:spot.x,z:spot.z,lobby:6.4,gallery:9.9,terrace:9,deck:39,roof:45,mast:69,cabinEntry:.80}
export const observatoryLevels=[0,observatory.deck,observatory.roof]
export const observatoryFloorNames=['1층 로비','유리 전망층','야외 전망대']
export const canSelectObservatoryFloor=({x,z})=>Math.abs(x-observatory.x)<=1.24&&z>=observatory.z-1.1&&z<=observatory.z+observatory.cabinEntry
export function observatoryRoadFor(layout){
 const {dx,dz}=landmarkAt('observatory',layout)
 return [[-11,-105],[-4,-101],[3.5,-97.8],[10.5,-96],[10.5,-98.8]].map(([x,z])=>[+(x+dx).toFixed(2),+(z+dz).toFixed(2)])
}
export const observatoryScopes=[
 {x:-7.35,z:0,y:observatory.deck,yaw:-Math.PI/2,label:'서쪽 들판 방면'},
 {x:7.35,z:0,y:observatory.deck,yaw:Math.PI/2,label:'구름 도시 방면'},
 {x:0,z:-6.85,y:observatory.roof,yaw:Math.PI,label:'들꽃마을 방면'},
 {x:-1.10,z:6.85,y:observatory.roof,yaw:-.12,label:'분수 광장 방면'},
]
export function observatoryScopeAt({x,y,z},reach=1.65){
 return observatoryScopes.find(scope=>Math.abs(y-scope.y)<.55&&Math.hypot(x-observatory.x-scope.x,z-observatory.z-scope.z)<reach)
}

// Each ring has a panel centred on the south approach.
const count=16,angle=Math.PI*2/count
export function observatoryRing(radius){
 return Array.from({length:count},(_,i)=>{
  const a=i*angle
  return {x:Math.sin(a)*radius*Math.cos(angle/2),z:Math.cos(a)*radius*Math.cos(angle/2),yaw:a,length:2*radius*Math.sin(angle/2)}
 })
}

export const observatoryDoors=observatoryLevels.map(y=>({x:observatory.x,z:observatory.z+1.4,bottom:y,top:y+3.5,half:1.45,yaw:0,thick:.10,lift:true}))
export const observatoryInteractionPoints=({x,z,y})=>observatoryLevels.flatMap((floor,id)=>{
 const point={x:observatory.x+1.05,z:observatory.z+2.25,y:floor,kind:'observatoryLift',id,reach:2.5}
 return Math.abs(y-floor)<.65&&Math.hypot(x-point.x,z-point.z)<point.reach?[point]:[]
})

const {x,z,lobby,gallery,terrace,deck,roof}=observatory
const wall=(ox,oz,w,d,bottom,top,yaw=0)=>({x:x+ox,z:z+oz,w,d,bottom,top,yaw})
const ringWalls=(radius,bottom,top,entry=false)=>observatoryRing(radius).slice(entry?1:0).map(panel=>wall(panel.x,panel.z,panel.length/2,.12,bottom,top,panel.yaw))
const shaftTop=roof+3.5
export const observatorySolids=[
 {x,z,r:lobby+.35,bottom:4.92,top:5.3},
 {x,z,r:gallery,bottom:deck-.55,top:deck},
 {x,z,r:gallery+.24,bottom:roof-.48,top:roof},
 ...ringWalls(lobby,0,4.92,true),...ringWalls(gallery,deck,roof),...ringWalls(terrace,roof,roof+1.96),
 wall(0,-1.5,1.76,.13,0,shaftTop),
 ...[-1.65,1.65].map(side=>wall(side,-.05,.12,1.45,0,shaftTop)),
 ...observatoryLevels.flatMap((floor,i)=>[
  ...[-2.21,2.21].map(side=>wall(side,1.4,.76,.19,floor,floor+3.5)),
  wall(0,1.4,1.77,.13,floor+3.5,observatoryLevels[i+1]??shaftTop),
 ]),
 {x,z,r:1.91,bottom:shaftTop,top:observatory.mast},
 ...observatoryScopes.map(s=>({x:x+s.x,z:z+s.z,r:.33,bottom:s.y,top:s.y+1.45})),
]
export const observatoryClearance=(x,z,margin=0)=>Math.hypot(x-observatory.x,z-observatory.z)<observatory.lobby+.35+margin
export const atObservatoryDeck=(x,y,z)=>y>=observatory.deck-.15&&y<observatory.roof+2.2&&Math.hypot(x-observatory.x,z-observatory.z)<observatory.gallery
