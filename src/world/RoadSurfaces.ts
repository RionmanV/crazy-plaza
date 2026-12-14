import type {Ribbon} from '../../server/shared/terrain.mjs'

const materialRank=(road:Ribbon)=>road.kind==='asphalt'?2:road.kind==='trail'?0:1
export const compareSurfaces=(a:Ribbon,b:Ribbon)=>(a.layer??0)-(b.layer??0)||materialRank(a)-materialRank(b)||a.width-b.width
const closed=(points:number[][])=>points.length>3&&Math.hypot(points[0][0]-points.at(-1)![0],points[0][1]-points.at(-1)![1])<.01

export function roadNormals(points:number[][]){
 const last=points.length-1,loop=closed(points)
 return points.map((_,i)=>{
  const a=points[i===0&&loop?last-1:Math.max(0,i-1)],b=points[i===last&&loop?1:Math.min(last,i+1)]
  const length=Math.hypot(b[0]-a[0],b[1]-a[1])||1
  return [(b[1]-a[1])/length,(a[0]-b[0])/length]
 })
}

type Surface={road:Ribbon;widths:number[];normals:number[][];links:Map<number,number[]>;distances:number[];phase?:{origin:number;direction:number}}
const cell=6
const key=(x:number,z:number)=>x*8192+z
export function roadSurfaces(roads:Ribbon[]){
 const surfaces:Surface[]=roads.map(road=>{
  let distance=0
  const distances=road.points.map(([x,z],i)=>i===0?0:distance+=Math.hypot(x-road.points[i-1][0],z-road.points[i-1][1]))
  return {road,widths:road.points.map(()=>road.width),normals:roadNormals(road.points),links:new Map(),distances}
 })
 const ends=surfaces.flatMap(({road},index)=>closed(road.points)?[]:[0,road.points.length-1].map(i=>{
  const [x,z]=road.points[i],next=road.points[i===0?1:i-1],len=Math.hypot(next[0]-x,next[1]-z)||1
  return {index,i,x,z,dx:(next[0]-x)/len,dz:(next[1]-z)/len}
 }))
 const neighbours=surfaces.map(()=>[] as {i:number;other:number;j:number}[])
 for(const end of ends){
  const surface=surfaces[end.index]
  const other=ends.find(test=>test.index!==end.index&&roads[test.index].kind===surface.road.kind&&
   Math.hypot(test.x-end.x,test.z-end.z)<.45&&test.dx*end.dx+test.dz*end.dz<-.9)
  if(!other)continue
  surface.links.set(other.index,[end.x,end.z])
  neighbours[end.index].push({i:end.i,other:other.index,j:other.i})
  const target=(surface.road.width+roads[other.index].width)/2
  const direction=end.i===0?1:-1,run=Math.max(3,Math.abs(surface.road.width-target)*2)
  let distance=0
  for(let i=end.i;i>=0&&i<surface.widths.length&&distance<run;i+=direction){
   const points=surface.road.points
   if(i!==end.i)distance+=Math.hypot(points[i][0]-points[i-direction][0],points[i][1]-points[i-direction][1])
   surface.widths[i]+=(target-surface.road.width)*Math.max(0,1-distance/run)
  }
 }
 // Carry the centre dash spacing across a continuous pair, regardless of which way it was drawn.
 for(const [index,anchor] of surfaces.entries()){
  if(anchor.phase)continue
  anchor.phase={origin:0,direction:1}
  const connected=[index]
  for(const current of connected){
   const surface=surfaces[current],phase=surface.phase!
   for(const {i,other,j} of neighbours[current]){
    const next=surfaces[other]
    if(next.phase)continue
    const direction=(i===0)===(j===0)?-phase.direction:phase.direction
    next.phase={origin:phase.origin+phase.direction*surface.distances[i]-direction*next.distances[j],direction}
    connected.push(other)
   }
  }
 }
 const grid=new Map<number,{road:number;i:number}[]>()
 surfaces.forEach(({road,widths},index)=>road.points.slice(1).forEach(([x,z],i)=>{
  const [ax,az]=road.points[i],reach=Math.max(widths[i],widths[i+1])/2+.15
  for(let gx=Math.floor((Math.min(ax,x)-reach)/cell);gx<=Math.floor((Math.max(ax,x)+reach)/cell);gx++){
   for(let gz=Math.floor((Math.min(az,z)-reach)/cell);gz<=Math.floor((Math.max(az,z)+reach)/cell);gz++){
    const at=key(gx,gz),list=grid.get(at)??[];list.push({road:index,i});grid.set(at,list)
   }
  }
 }))
 const covers=(x:number,z:number,self:number,marking=false)=>(grid.get(key(Math.floor(x/cell),Math.floor(z/cell)))??[]).some(segment=>{
  if(segment.road===self)return false
  const joined=marking?surfaces[self].links.get(segment.road):undefined
  if(joined&&Math.hypot(x-joined[0],z-joined[1])<Math.max(roads[self].width,roads[segment.road].width))return false
  const {road,widths}=surfaces[segment.road],i=segment.i
  const [ax,az]=road.points[i],[bx,bz]=road.points[i+1],dx=bx-ax,dz=bz-az,len2=dx*dx+dz*dz||1
  const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/len2))
  const radius=(widths[i]+(widths[i+1]-widths[i])*t)/2
  return Math.hypot(x-ax-dx*t,z-az-dz*t)<radius-.04
 })
 return {surfaces,covers}
}

export const offsetEdge=(surface:Surface,offset:number,extra=0)=>surface.road.points.map(([x,z],i)=>{
 const [nx,nz]=surface.normals[i],r=(surface.widths[i]/2+extra)*offset
 return [x+nx*r,z+nz*r]
})

export const joinsRoad=(points:number[][],i:number,index:number,covers:ReturnType<typeof roadSurfaces>['covers'])=>{
 const [ax,az]=points[i-1],[bx,bz]=points[i]
 return covers(ax,az,index,true)||covers(bx,bz,index,true)||covers((ax+bx)/2,(az+bz)/2,index,true)
}

export function asphaltMarkings(lanes=1){
 const marks=[{offset:0,color:'#e5bd45',width:.18,dashed:false},
  ...[-.905,.905].map(offset=>({offset,color:'#ece8dc',width:.16,dashed:false}))]
 for(let lane=1;lane<lanes;lane++)for(const side of [-1,1]){
  marks.push({offset:side*.905*lane/lanes,color:'#ece8dc',width:.16,dashed:true})
 }
 return marks
}

export function inRoadDash(surface:Surface,i:number){
 const {origin,direction}=surface.phase!
 const distance=origin+direction*(surface.distances[i-1]+surface.distances[i])/2
 return ((distance%6)+6)%6<3.2
}
