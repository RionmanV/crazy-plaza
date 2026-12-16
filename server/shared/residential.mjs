import {storedMapLayout,maxApartments} from './map-layout.mjs'

// 구름 도시 남쪽. 일반 도로는 지하주차장 위를 지나지 않게 배치한다.
export const park={x:530,z:410}
export const inDistrict=(x,z,pad=0)=>Math.abs(x-park.x)<170+pad&&Math.abs(z-park.z)<168+pad
export const basement=-4.2
const placed=storedMapLayout.additions.filter(a=>a.kind==='apartmentA'||a.kind==='apartmentB').slice(0,maxApartments)
// 안뜰을 사이에 두고 앞뒤 동을 엇갈리게 놓는다. 중앙에는 공원으로 이어지는 보행축을 비운다.
const cluster=(kind,number,sites)=>sites.map(([dx,dz],i)=>({kind,number:number+i,x:park.x+dx,z:park.z+dz,id:'park-'+(number+i)}))
export const blocks=[...placed,
 ...cluster('apartmentA',101,[[-89,-102],[0,-111],[85,-104],[-56,-62],[53,-64]]),
 ...cluster('apartmentB',201,[[-87,68],[86,70],[-40,114],[41,117]])
].map(a=>{
 const b=a.kind==='apartmentB',scale=b?1.5:1
 return {...a,scale,floors:b?8:5,w:16*scale,d:10*scale}
})
// A 서쪽, B 동쪽. 편집기에서 단독 배치한 동은 정면 우측 진입로를 사용한다.
export const garages=[
 {x:530,z:325,w:125,d:39,side:-1,label:'101 – 105'},
 {x:530,z:503,w:125,d:47,side:1,label:'201 – 204'},
 ...blocks.filter(a=>!a.number).map(a=>({x:a.x,z:a.z,w:a.w,d:a.d,side:0,label:a.kind.slice(-1)}))
]
export const rampLength=23,rampHalf=4.5
export function rampPoint(g,u,v=0){
 return g.side?{x:g.x+g.side*(g.w+u),z:g.z+v}:{x:g.x+g.w-6+v,z:g.z+g.d+u}
}
export function parkingFloor(x,z){
 for(const g of garages){
  const dx=x-g.x,dz=z-g.z
  if(Math.abs(dx)<=g.w&&Math.abs(dz)<=g.d)return basement
  const u=g.side?dx*g.side-g.w:dz-g.d,v=g.side?dz:dx-g.w+6
  if(u>=0&&u<=rampLength&&Math.abs(v)<=rampHalf)return basement*(1-u/rampLength)
 }
 return 0
}
export const garageSolids=garages.flatMap(g=>{
 const walls=[{x:g.x,z:g.z,w:g.w,d:g.d,bottom:-.28,top:0,deck:true}]
 const wall=(x,z,w,d,top=0)=>walls.push({x,z,w,d,top,bottom:basement})
 for(const s of [-1,1]){
  if(s!==g.side)wall(g.x+s*g.w,g.z,.16,g.d)
  if(s!==1||g.side)wall(g.x,g.z+s*g.d,g.w,.16)
  const p=rampPoint(g,rampLength/2,s*rampHalf)
  wall(p.x,p.z,g.side?rampLength/2:.15,g.side?.15:rampLength/2,.55)
  const end=g.side?g.d:s>0?6:2*g.w-6
  const q=rampPoint(g,0,s*(end+rampHalf)/2),span=(end-rampHalf)/2
  wall(q.x,q.z,g.side?.16:span,g.side?span:.16)
 }
 return walls
})
const road=(width,points)=>({width,kind:'asphalt',color:'#60656b',lanes:width>=12?2:1,points:points.map(([x,z])=>[park.x+x,park.z+z])})
function ring(w,d,r){
 const path=[]
 for(let i=0;i<4;i++)for(let j=0;j<=8;j++){
  const a=(i+j/8)*Math.PI/2
  path.push([(i===0||i===3?1:-1)*(w-r)+r*Math.cos(a),(i<2?1:-1)*(d-r)+r*Math.sin(a)])
 }
 return [...path,path[0]]
}
export const districtRoads=[
 road(12,ring(160,158,36)),road(12,[[0,-196],[0,-158]]),
 ...[-39,39].map(z=>road(9,[[-160,z],[160,z]])),
 ...[-1,1].map(s=>road(9,[[s*51,-39],[s*51,39]])),
 ...[-1,1].map(s=>road(9,[[s*117,-39],[s*117,39]])),
 road(9,[[-160,-85],[-148,-85]]),road(9,[[148,93],[160,93]])
]
export const parkTrees=[-1,1].flatMap(s=>[-1,1].flatMap(t=>[[s*36,t*24],[s*27,t*26],[s*39,t*14],[s*17,t*23],[s*32,t*12]]))
for(const s of [-1,1]){
 for(let i=0;i<12;i++)parkTrees.push([s*(8+i*11),-143+(i%3)*2],[s*(9+i*11),147-(i%3)*2])
 for(const z of [-120,-110,-72,-62,-52,-27,-16,-5,6,17,28,55,65,75,111,124])parkTrees.push([s*(136+Math.sin(z)*4),z])
 for(const [x,z] of [[113,-61],[93,-53],[82,-69],[31,-72],[11,-54],[13,-93],[36,-111],[51,-104],[63,-122],[49,56],[38,60],[46,79],[13,79],[57,87],[83,112],[99,123],[11,112],[75,136],[113,100]])parkTrees.push([s*x,z])
}
export const courts=[[-21,-62],[22,67]]
export const stepping=Array.from({length:9},(_,i)=>({x:(i-4)*1.68,z:4.6+Math.sin(i)*1.1,r:.76,top:.22+Math.min(i,8-i)*.21}))
export const gardenBenches=[-1,1].flatMap(s=>[-1,1].flatMap(t=>[[park.x+s*8,park.z+t*8,Math.atan2(-s,-t)],[park.x+s*11,park.z+t*69,-s*Math.PI/2]]))
export const districtSolids=[...courts.flatMap(([u,v])=>stepping.map(p=>({...p,x:park.x+u+p.x,z:park.z+v+p.z,bottom:0}))),{x:park.x,z:park.z,r:3.2,top:3.8},...parkTrees.map(([x,z])=>({x:park.x+x,z:park.z+z,r:.4,bottom:0,top:5.2}))]
