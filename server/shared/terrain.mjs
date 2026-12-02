import {sampleCurve,distanceToSegment,distanceToLine} from './curve.mjs'
import {trailSpecs,trails,stream,jungleEdge} from './jungle.mjs'
import {cityEdge,onAsphalt} from './city.mjs'
export {sampleCurve}
// The world is 800 x 800: the jungle in the west, the plazas in the middle, the city in the east.
export const halfSize = 400
export {jungleEdge,cityEdge}

// Road ribbons made from hand-placed waypoints. Every view uses the same spline samples.
const road = (width, color, points) => ({width,color,points})
const routeSpecs = [
 road(5.8,'#dfc7a0',[[-117,4],[-94,-8],[-72,-7],[-53,5],[-36,3],[-19,1],[0,0],[18,-2],[37,-16],[54,-24],[67,-37],[83,-50],[103,-54],[125,-44],[150,-40]]),
 road(4.5,'#dbc19c',[[11,-12],[12,-26],[8,-44],[-8,-60],[-17,-76],[-14,-97],[-3,-117],[17,-128]]),
 road(5.2,'#dec5a0',[[0,0],[1,16],[-3,32],[5,48],[22,63],[46,72],[65,84],[85,95],[111,108]]),
 road(3.4,'#d9ba91',[[-46,4],[-52,22],[-68,34],[-83,46],[-79,60],[-80,72],[-90,80],[-102,88],[-99,100],[-96,108],[-102,116]]),
 road(3.7,'#dbbd95',[[-19,1],[-32,-13],[-49,-22],[-67,-28],[-86,-54],[-102,-63],[-118,-86],[-113,-105]]),
 road(4.2,'#e0cda8',[[51,-22],[62,-5],[78,7],[90,18],[91,41],[82,63],[65,84]]),
 road(3.1,'#c9ae88',[[3,43],[-15,53],[-38,61],[-54,75],[-71,81],[-85,76]]),
 road(3.6,'#e1ccaa',[[15,-127],[38,-122],[59,-103],[64,-82],[76,-63],[98,-55]]),
 road(2.9,'#d8bf9c',[[37,-16],[34,6],[41,22],[50,25],[58,20],[71,12]]),
 road(3.5,'#e4caa2',[[15,51],[24,39],[37,35],[50,25],[59,36],[61,58],[46,72]]),
 road(4.5,'#dcc39d',[[90,-49],[92,-67],[86,-84],[97,-105],[121,-115]]),
 road(3.4,'#dcc6a2',[[-102,-63],[-97,-40],[-103,-24],[-108,-14],[-116,4]]),
 road(3.2,'#e1c9a3',[[-32,-13],[-29,-24],[-33,-31],[-43,-37],[-52,-44],[-66,-36]]),
 road(3.1,'#dfc6a0',[[3,32],[-10,34],[-20,32],[-32,32],[-45,30],[-60,36]]),
 road(2.9,'#dfc6a0',[[11,-23],[19,-30],[18,-44],[25,-51],[34,-53],[51,-47],[66,-40]]),
 road(3,'#d9c09d',[[52,23],[59,33],[71,44],[84,43],[90,35]]),
 road(3.1,'#dbc5a0',[[31,66],[32,78],[37,81],[46,84],[56,81],[65,84]]),
 road(3.1,'#d3bc97',[[-72,81],[-72,97],[-68,103],[-56,109],[-45,114],[-32,121]]),
 road(3.4,'#dbc5a0',[[63,118],[70,125],[82,123],[94,119],[108,109]]),
 // South (+z): the trampoline park, the stage, the carousel, the sunset village and the lakes.
 road(5,'#dfc7a0',[[-32,121],[-18,137],[-2,153],[12,168],[18,180]]),
 road(4.4,'#dec5a0',[[20,220],[24,244],[38,266],[52,288]]),
 road(4.2,'#dbc19c',[[0,202],[-22,214],[-38,236],[-45,262]]),
 road(3.8,'#e0cda8',[[-45,298],[-46,320],[-40,340],[-35,357]]),
 road(4,'#dcc6a2',[[56,318],[45,338],[30,357],[0,358.5],[-35,357]]),
 road(4.2,'#e1c9a3',[[108,109],[122,130],[130,158],[140,182],[150,200]]),
 road(3.6,'#dfc6a0',[[40,201],[60,205],[81,209]]),
 road(3.4,'#d9c09d',[[-66,284],[-84,262],[-98,236]]),
 road(4,'#e0cda8',[[91,41],[118,40],[150,40]]),
 // North (-z): the crossroads, skate park, maze, flower clock, water garden and the wildflower village.
 road(5,'#dfc7a0',[[16,-128],[12,-150],[3,-175],[-4,-196]]),
 road(4,'#dec5a0',[[-13,-207],[-32,-214],[-48,-221]]),
 road(4,'#dbc19c',[[4,-207],[22,-214],[40,-228],[43,-235]]),
 road(4.6,'#e0cda8',[[-4,-214],[-3,-244],[-1,-268],[0,-283]]),
 road(3.8,'#e1ccaa',[[-15,-302],[-38,-310],[-56,-318]]),
 road(4.2,'#dcc6a2',[[15,-302],[30,-318],[45,-339],[60,-344.5],[90,-345],[116,-352],[150,-360]]),
]

// Paved plaza roads (kind 'paved') and the jungle's dirt trails (kind 'trail'), sampled once.
export const roads = [...routeSpecs.map(spec=>({...spec,kind:'paved',points:sampleCurve(spec.points)})),...trails]
const allSpecs=[...routeSpecs,...trailSpecs]
// Near any road or trail (or the city's asphalt).
export function isNearRoad(x,z,clearance){
 if(onAsphalt(x,z,clearance+1))return true
 return allSpecs.some(route=>route.points.slice(1).some((b,i)=>
  distanceToSegment(x,z,route.points[i],b)<route.width/2+clearance+1.4))
}

export const river = {
 width:13,color:'#73bab7',
 points:sampleCurve([[100,192],[93,172],[87,153],[83,138],[78,117],[61,107],[50,94],[45,81],[30,74],[16,81],[3,88],[-13,89],[-32,94],[-54,108],[-63,133],[-62,140],[-66,158],[-77,177],[-91,197]],1.25),
}
export const bridges=[[46,84],[-56,109],[82,123]].map(([px,pz])=>{
 let index=1
 for(let i=2;i<river.points.length-1;i++){
  const distance=point=>Math.hypot(px-point[0],pz-point[1])
  if(distance(river.points[i])<distance(river.points[index]))index=i
 }
 const [x,z]=river.points[index],a=river.points[index-1],b=river.points[index+1]
 return {x,z,width:4.7,length:20.25,yaw:Math.atan2(b[1]-a[1],a[0]-b[0])}
})
export function onBridge(x,z){
 return bridges.some(bridge=>{
  const dx=x-bridge.x,dz=z-bridge.z,c=Math.cos(bridge.yaw),s=Math.sin(bridge.yaw)
  return Math.abs(dx*c-dz*s)<bridge.width/2+.2 && Math.abs(dx*s+dz*c)<bridge.length/2
 })
}
// The lakes the river runs between (water you cannot walk into).
export const lakes = [{x:108,z:214,r:24,label:'별빛 호수'},{x:-100,z:208,r:19,label:'갈대 호수'}]
function flowAlong(line,x,z){
 for(let i=1;i<line.points.length;i++){
  const a=line.points[i-1],b=line.points[i]
  if(distanceToSegment(x,z,a,b)>line.width/2)continue
  const length=Math.hypot(b[0]-a[0],b[1]-a[1])
  if(length>0)return {x:(b[0]-a[0])/length,z:(b[1]-a[1])/length}
 }
 return null
}
// Which way the water pushes at (x,z): the plaza's river or the jungle stream, else null.
export function riverFlow(x,z){
 if(x>-95&&x<106&&z>63&&z<200)return onBridge(x,z)?null:flowAlong(river,x,z)
 if(x>-360&&x<-205&&z<-200)return flowAlong(stream,x,z)
 return null
}

export const gateway = {x:108,z:-61,r:13}
export const forest = {x:-96,z:-85,r:35}
export const ridge = {x:-102,z:82,r:24}
export const marsh = {x:-59,z:50,r:14}
export const orchard = {x:72,z:43,r:18}
export const meadow = {x:91,z:111,r:18}
export const summit = {x:8,z:-109,r:17}
export const camp = {x:-104,z:-28,r:15}
export const windField = {x:-5,z:-104,r:7.5,dx:1.9,dz:.72}
export const tents = [[-112,-34,0xb77964],[-101,-38,0x729483],[-110,-22,0xd6a76d]]
export const windmill = {x:-13,z:-111,r:1.48}
// New plazas in the bands north and south of the old map.
export const trampolinePark = {x:20,z:200,r:19}
export const stage = {x:-45,z:282,w:19,d:15}
export const carousel = {x:66,z:305,r:15}
export const crossroads = {x:-4,z:-206,r:8.5}
export const skatePark = {x:-70,z:-224,w:20,d:14}
export const maze = {x:62,z:-236,half:16,cell:4}
export const flowerClock = {x:0,z:-300,r:16}
export const waterGarden = {x:-80,z:-320,w:22,d:12}
export const ledges = [
 // The stage: the platform and a step on each side.
 {x:-45,z:276,w:8,d:3.6,top:1.15,kind:'stage'},
 {x:-54,z:278.5,w:1,d:1.1,top:.76,kind:'stage'},{x:-56,z:278.5,w:1,d:1.1,top:.38,kind:'stage'},
 {x:-36,z:278.5,w:1,d:1.1,top:.76,kind:'stage'},{x:-34,z:278.5,w:1,d:1.1,top:.38,kind:'stage'},
 // Skate park: a fun box in the middle and two quarter pipes you can jump onto.
 {x:-70,z:-224,w:3,d:2,top:.8,kind:'skate'},
 {x:-84.5,z:-224,w:1.5,d:6,top:1.1,kind:'skate'},{x:-55.5,z:-224,w:1.5,d:6,top:1.1,kind:'skate'},
 {x:-76,z:-215,w:2.2,d:.9,top:.4,kind:'skate'},{x:-64,z:-233,w:2.2,d:.9,top:.4,kind:'skate'},
 {x:-109,z:76,w:3.8,d:2.6,top:.65},
 {x:-104,z:75,w:2.1,d:2.2,top:1.35},
 {x:-101,z:72,w:2.6,d:2.4,top:2.08},
 {x:-98,z:69,w:2.45,d:2,top:2.78},
 {x:-93,z:67,w:2.8,d:2.2,top:3.5},
 {x:-87,z:66,w:4,d:3.2,top:4.22},
 {x:-118,z:96,w:2.8,d:2.5,top:1.5},
 {x:-110,z:102,w:3.4,d:2.6,top:2.6},
 {x:-108,z:112,w:2.1,d:2.5,top:1.45},
 {x:18,z:-114,w:4.4,d:3.2,top:1.04},
 {x:23,z:-117,w:3.1,d:3.2,top:1.78},
 {x:28,z:-116,w:5,d:4.2,top:2.49},
]
export const boulders = [
 [-115,58,2.6],[-128,72,3.8],[-126,91,3.25],[-118,111,3.8],[-92,120,2.8],[-78,104,2.5],
 [-105,-104,1.5],[-83,-110,2],[-119,-78,2.4],[-128,-99,3.3],[-70,-120,2.1],[-51,-112,1.8],
 [21,-122,2.2],[41,-112,2.1],[23,-83,1.4],[29,-89,2],[124,112,1.7],[120,105,1.4],[127,79,2.5],
 [-64,36,1.65],[-75,58,1.9],[-42,57,1.6],[64,101,1.8],[56,122,2.1],[37,119,1.6],[13,125,2.2]
]

export const bouncePads = [
 {x:45,z:31,r:6.2,velocity:15.2},
 {x:20,z:200,r:3.6,velocity:16.8},
 {x:29.5,z:193,r:2.6,velocity:14.6},{x:10.5,z:193,r:2.6,velocity:14.6},
 {x:29.5,z:208,r:2.6,velocity:15.4},{x:10.5,z:208,r:2.6,velocity:15.4},
 {x:1,z:-111,r:3.9,velocity:16.4},
 {x:-97,z:91,r:3.2,velocity:15.9},
]
export const springs = [
 {x:70,z:48,r:4.15},
 {x:-92,z:-100,r:3.65},
]
export const boostPads = [{x:4,z:47,r:3.9},{x:45,z:70,r:3.4}]
export const mudPatches = [{x:-56,z:44,r:8},{x:-68,z:50,r:8.4},{x:-60,z:58,r:7.2}]
export const warps = [
 {x:18,z:11,to:1,label:'구름 도시'},
 {x:256,z:14,to:0,label:'분수 광장'},
 {x:-96,z:-67,to:3,label:'강변'},
 {x:102,z:119,to:2,label:'솔숲'},
 {x:-12,z:18,to:5,label:'정글 신전'},
 {x:-251,z:52,to:4,label:'분수 광장'},
]
export const inCircle = (x,z,spot) => Math.hypot(x-spot.x,z-spot.z)<=spot.r
export const bounceAt = (x,z)=>bouncePads.find(p=>inCircle(x,z,p))
export const springAt = (x,z)=>springs.some(p=>inCircle(x,z,p))
export const boostAt = (x,z)=>boostPads.some(p=>inCircle(x,z,p))
export const mudAt = (x,z)=>mudPatches.some(p=>inCircle(x,z,p))
export const warpAt = (x,z)=>warps.findIndex(p=>Math.hypot(x-p.x,z-p.z)<2.6)
export function warpDestination(index){
 const target=warps[warps[index].to]
 return {x:target.x,z:target.z+3.2}
}

export const terrainRegions = [
 {...gateway,label:'도시 입구',color:'#cdbfa2'},
 {...forest,label:'솔바람 숲',color:'#95b483'},
 {...ridge,label:'바위 능선',color:'#c7ad90'},
 {...marsh,label:'갈대 습지',color:'#acaa76'},
 {...orchard,label:'햇살 과수원',color:'#cdd7a1'},
 {...meadow,label:'반딧불 강변',color:'#b5c996'},
 {...summit,label:'바람 전망대',color:'#d6c2a8'},
 {...camp,label:'모닥불 야영지',color:'#c8b399'},
]
