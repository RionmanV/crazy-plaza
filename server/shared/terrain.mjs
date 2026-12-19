import {sampleCurve,distanceToSegment,distanceToLine} from './curve.mjs'
import {jungleArea,inJungle,jungleEntrance} from './jungle.mjs'
import {cityArea,inCity,ringX,ringPoint,cityRoadSpecs} from './city.mjs'
import {waterpark,parkEntrance,parkSpring,parkOutdoorSpring} from './waterpark.mjs'
import {mansion,mansionHome,mansionPaths} from './mansion.mjs'
import {observatoryRoadFor} from './observatory.mjs'
import {baseHalls,hallPoint} from './realty.mjs'
import {villaStreet,baseVillaSpots,onVillaStreet,villaSize,villaDoorsLocal,villaParkingX,villaParkingZ,villaParkingSpace} from './villas.mjs'
import {asphaltWidthForLanes,mapHalfSize,roadKey,roadPath,roadTypes,storedMapLayout,applyVillas,applyShops,landmarkAt,landmarkPosition,landmarkTypes,landmarkIds,namedRoad,objectRemoved,sceneryAt,sceneryKey,riverMouths,riverWidth} from './map-layout.mjs'
export {sampleCurve}
// The round meadow has plazas in the middle, the jungle in the west and
// the round city in the east, joined by roads. More round regions can be added around them later.
export const halfSize = mapHalfSize
export {jungleArea,inJungle,cityArea,inCity}
const round = ([x, z]) => [+x.toFixed(1), +z.toFixed(1)]
const cityWest = z => [+ringX(z, -1).toFixed(1), z]

// Road ribbons made from hand-placed waypoints. Every view uses the same spline samples.
const road = (width, color, points) => ({width,color,points})
// Where a movable landmark stands now (the map editor may have moved it; shared/map-layout.mjs).
const at = id => {const {x,z}=landmarkAt(id);return {x,z}}
const noteWidth=1.38
const whiteNotes=[48,60,72].flatMap(c=>[0,2,4,5,7,9,11].map(interval=>c+interval)).concat(84)
export const stepPiano={...at('stepPiano'),w:whiteNotes.length*noteWidth/2+.58,d:2.75,top:.2,label:'발판 피아노',color:'#b5c6ba'}
const whiteKeys=whiteNotes.map((note,i)=>({note,black:false,x:stepPiano.x+(i-(whiteNotes.length-1)/2)*noteWidth,z:stepPiano.z,w:noteWidth/2,d:2.3}))
const blackKeys=whiteKeys.flatMap(({note,x},i)=>whiteNotes[i+1]===note+2?
 [{note:note+1,black:true,x:x+noteWidth/2,z:stepPiano.z-1.18,w:.42,d:1.12}]:[])
export const pianoKeys=[...blackKeys,...whiteKeys]
export function pianoKeyAt(x,y,z){
 if(Math.abs(y-stepPiano.top)>.15||Math.abs(x-stepPiano.x)>stepPiano.w||Math.abs(z-stepPiano.z)>stepPiano.d)return undefined
 return pianoKeys.find(key=>Math.abs(x-key.x)<=key.w&&Math.abs(z-key.z)<=key.d)
}
// Written for the landmarks' default spots (landmarkTypes); routeSpecs below bends the ends that
// reach a moved landmark to where it stands now.
const defaultSpecs = [
 road(5.8,'#dfc7a0',[[-117,4],[-94,-8],[-72,-7],[-53,5],[-36,3],[-19,1],[0,0],[18,-2],[37,-16],[54,-24],[67,-37],[83,-50],[103,-54],[125,-44],[160,-40],[220,-40],cityWest(-40)]),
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
 // To the 부동산's door, round its west side.
 road(3.1,'#dfc6a0',[[3,32],[-10,34],[-20,32],[-32,32],[-45,30],[-56,35],[-66,39.5],[-69.5,46],[-67,53.5],[-60,55.2]]),
 road(2.9,'#dfc6a0',[[11,-23],[19,-30],[18,-44],[25,-51],[34,-53],[51,-47],[66,-40]]),
 road(3,'#d9c09d',[[52,23],[59,33],[71,44],[84,43],[90,35]]),
 road(3.1,'#dbc5a0',[[-2,153],[4,136],[15,118],[27,101],[37,89],[46,84],[56,81],[65,84]]),
 road(3.1,'#d3bc97',[[-72,81],[-72,97],[-68,103],[-56,109],[-45,114],[-32,121]]),
 road(3.4,'#dbc5a0',[[63,118],[70,125],[82,123],[94,119],[108,109]]),
 // Round the 봇 SHOP's east side to its glass front (shared/botshop.mjs).
 {...road(3.4,'#dec5a0',[[100,114.6],[106,118],[110,124],[110.5,131],[107,135.6],[100,136.2],[92,135.6]]),owner:'botShop'},
 // South (+z): the trampoline park, the stage, the carousel, the sunset village and the lakes.
 road(5,'#dfc7a0',[[-32,121],[-18,137],[-2,153],[12,168],[18,180]]),
 road(4.4,'#dec5a0',[[20,220],[24,244],[38,266],[52,288]]),
 road(4.2,'#dbc19c',[[0,202],[-22,214],[-38,236],[-45,262]]),
 road(3.4,'#dbc19c',[[-30.2,223.1],[-29.8,219.2],[landmarkTypes.stepPiano.x,211],[landmarkTypes.stepPiano.x,landmarkTypes.stepPiano.z+2.63]]),
 road(3.8,'#e0cda8',[[-45,298],[-46,320],[-40,340],[-35,357]]),
 road(4,'#dcc6a2',[[56,318],[45,338],[30,357],[0,358.5],[-35,357]]),
 // 노을 마을's back lane, for 6~10번지 and their parking spaces.
 road(3.6,'#dcc6a2',[[-40.5,342],[-20,342.3],[0,342],[20,342.3],[43.5,341]]),
 // 솔바람 저택's street off the road to the 갈림길, a path to each front door and a driveway to
 // each house's three parking spaces.
 road(7,'#cfc2a8',villaStreet),
 road(3.2,'#e1ccaa',[[80.5,305],[83,305],[85.5,305]]),
 road(4.2,'#e1c9a3',[[108,109],[122,130],[130,158],[140,182],[178,178],[220,172],[262,166],[300,162],round(ringPoint(2.3))]),
 road(3.6,'#dfc6a0',[[40,201],[60,205],[78,208]]),
 road(3.4,'#d9c09d',[[-66,284],[-84,262],[-98,236]]),
 road(4,'#e0cda8',[[91,41],[118,40],[170,36],[210,31],cityWest(30)]),
 // North (-z): the crossroads, maze, flower clock, water garden and the wildflower village.
 road(5,'#dfc7a0',[[16,-128],[12,-150],[3,-175],[-4,-196]]),
 road(4,'#dbc19c',[[4,-207],[22,-214],[40,-228],[43,-235]]),
 road(4.6,'#e0cda8',[[-4,-214],[-3,-244],[-1,-268],[0,-283]]),
 road(3.8,'#e1ccaa',[[-15,-302],[-38,-310],[-56,-318]]),
 road(4.2,'#dcc6a2',[[15,-302],[30,-318],[45,-339],[60,-344.5],[90,-345],[116,-352],[160,-336],[205,-300],[248,-250],[290,-200],round(ringPoint(-2.3))]),
 // 크레이지 베이: from the north road out to the arch gate in the park's south-west wall.
 road(6,'#e6c9a4',[[205,-300],[248,-318],[300,-337],[352,-352],[395,-361],[parkEntrance.x,parkEntrance.z]]),
 // From the road to the city up to the 자동차 가게's doorway.
 {...road(6,'#d3c7b4',[[landmarkTypes.dealerShop.x,-50],[landmarkTypes.dealerShop.x,landmarkTypes.dealerShop.z+8.3]]),owner:'dealerShop'},
 // From the path to the 옷가게's and the 스킬 가게's doorways.
]
// Each of those is named by its default end points (an edit stays with its road).
{const seen=new Map();for(const spec of defaultSpecs){const key=roadKey(spec.points),n=seen.get(key)??0;seen.set(key,n+1);spec.key=n?key+'#'+n:key}}
// Keep the original road key so existing custom edits still apply when the maze grows.
defaultSpecs.find(spec=>spec.key==='4,-207>43,-235').points=[[4,-207],[22,-214],[30,-228],[34,-236],[38,-236]]

// 광장 순환도로: a city road (asphalt) all the way round the plazas, like the ring road inside the
// city. Laid along the big loop drawn on the map, kept out of the jungle, the 크레이지 베이, the
// mansion and the city, and outside the villages, lakes and plazas (scratch work: the sketch was
// traced, then pushed out or in wherever the road would touch something, and smoothed).
// Inside it the plaza paths stay as they are; every road outside it is a city road (asphalt).
// The editor can redraw it (baseRoads['plaza-ring']: its points and width).
export const defaultPlazaRing=[[-240,-10],[-246,-34],[-248,-58],[-247,-83],[-244,-109],[-239,-136],[-233,-163],[-223,-191],[-212,-221],[-197,-251],[-179,-281],[-156,-311],[-129,-339],[-97,-364],[-60,-373],[-22,-378],[17,-379],[56,-375],[95,-369],[120,-329],[139,-289],[152,-250],[162,-214],[168,-181],[171,-150],[172,-122],[172,-96],[173,-73],[173,-51],[173,-30],[173,-10],[173,10],[173,31],[172,53],[172,76],[171,101],[170,129],[168,161],[163,196],[156,235],[144,277],[126,322],[93,345],[57,363],[18,374],[-22,373],[-60,350],[-92,321],[-119,290],[-141,256],[-155,221],[-163,185],[-167,151],[-174,127],[-181,106],[-190,87],[-199,69],[-209,51],[-220,32],[-232,12]]
const ringEdit=storedMapLayout.baseRoads['plaza-ring']
export const plazaRing=ringEdit?.points??defaultPlazaRing
export const plazaRingWidth=ringEdit?.width??(ringEdit?.lanes?asphaltWidthForLanes(ringEdit.lanes):13)
const asphalt='#5f6368'
// Closed Catmull-Rom through the loop's points.
function closedCurve(points,step=.85){
 const n=points.length,out=[]
 for(let i=0;i<n;i++){
  const a=points[(i+n-1)%n],b=points[i],c=points[(i+1)%n],d=points[(i+2)%n]
  const count=Math.max(1,Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/step))
  for(let k=0;k<count;k++){
   const t=k/count,t2=t*t,t3=t2*t
   out.push(b.map((_,j)=>.5*(2*b[j]+(-a[j]+c[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t2+(-a[j]+3*b[j]-3*c[j]+d[j])*t3)))
  }
 }
 out.push(out[0])
 return out
}
export function insidePlazaRing(x,z,ring=plazaRing){
 let inside=false
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const [xi,zi]=ring[i],[xj,zj]=ring[j]
  if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)inside=!inside
 }
 return inside
}
// A plaza road split where it leaves the ring: the part outside becomes asphalt (at least 8 m wide).
function cityRuns(spec,ring=plazaRing,width=plazaRingWidth){
 const runs=[],inside=spec.points.map(([x,z])=>insidePlazaRing(x,z,ring))
 let run=[spec.points[0]],state=inside[0]
 for(let i=1;i<spec.points.length;i++){
  if(inside[i]!==state){
   let a=spec.points[i-1],b=spec.points[i]
   for(let k=0;k<24;k++){const m=[(a[0]+b[0])/2,(a[1]+b[1])/2];if(insidePlazaRing(m[0],m[1],ring)===state)a=m;else b=m}
   const cross=[+a[0].toFixed(2),+a[1].toFixed(2)]
   run.push(cross);runs.push({state,points:run,meets:[runs.length>0,true]});run=[cross];state=inside[i]
  }
  run.push(spec.points[i])
 }
 runs.push({state,points:run,meets:[runs.length>0,false]})
 return runs.filter(r=>r.points.length>1&&Math.hypot(r.points[0][0]-r.points.at(-1)[0],r.points[0][1]-r.points.at(-1)[1])>.5)
  .map(r=>({...(r.state?spec:{...spec,width:spec.asphaltWidth??(spec.drive?8:width),color:asphalt,asphalt:true}),points:r.points,meets:r.meets}))
}
// Where a road reaches the ring it stops at the ring's edge (a T-junction, the way a side street
// meets a main road) rather than running on across the asphalt.
const ringCurve=closedCurve(plazaRing,2)
function ringDistance(x,z,curve=ringCurve){
 let best=Infinity
 for(let i=1;i<curve.length;i++){
  const [ax,az]=curve[i-1],[bx,bz]=curve[i],dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)))
  best=Math.min(best,Math.hypot(x-ax-dx*t,z-az-dz*t))
 }
 return best
}
function trimAtRing(points,meets,curve=ringCurve,width=plazaRingWidth){
 const reach=width/2-.3
 let list=points
 for(const end of [0,1]){
  if(!meets[end])continue
  if(end)list=[...list].reverse()
  let k=0
  while(k<list.length-2&&ringDistance(...list[k],curve)<reach)k++
  if(k>0){
   let a=list[k-1],b=list[k]
   for(let n=0;n<20;n++){const m=[(a[0]+b[0])/2,(a[1]+b[1])/2];if(ringDistance(...m,curve)<reach)a=m;else b=m}
   list=[[+b[0].toFixed(2),+b[1].toFixed(2)],...list.slice(k)]
  }
  if(end)list=[...list].reverse()
 }
 return list
}
// A jungle trail that crosses the ring is cut where the asphalt is, so it meets the road on each
// side instead of running over it.
function crossRing(trail,curve,width){
 const reach=width/2-.3,pieces=[[]]
 for(const p of trail.points){if(ringDistance(...p,curve)<reach){if(pieces.at(-1).length)pieces.push([])}else pieces.at(-1).push(p)}
 return pieces.filter(p=>p.length>1).map(points=>({...trail,points}))
}
// Paved plaza roads (kind 'paved'), city roads outside the ring (kind 'asphalt') and the jungle's
// dirt trails (kind 'trail'), sampled once.
// The plaza roads as the code lays them, each with its name for the map editor, then with the
// editor's changes (shared/map-layout.json: moved waypoints, width, asphalt, or taken away).
// The point on a set of lines nearest to (x,z).
export function nearestOnLines(x,z,lines){
 let best,bestDistance=Infinity
 for(const points of lines)for(let i=1;i<points.length;i++){
  const [ax,az]=points[i-1],[bx,bz]=points[i],dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)))
  const px=ax+dx*t,pz=az+dz*t,d=Math.hypot(x-px,z-pz)
  if(d<bestDistance){bestDistance=d;best=[+px.toFixed(2),+pz.toFixed(2)]}
 }
 return best
}
// A mansion moved by the editor: its road runs straight out of the front for 28 m (where the drive
// to the garage leaves it), then to the nearest road, the ring road or a city street.
export function mansionApproach(front,lines){
 const [x,z]=front,out=[x,z+28],join=nearestOnLines(...out,lines)
 const points=[[x,z+1],[x,z+14],out]
 if(join&&Math.hypot(join[0]-out[0],join[1]-out[1])>4){
  const length=Math.hypot(join[0]-out[0],join[1]-out[1]),n=Math.ceil(length/25)
  for(let k=1;k<n;k++)points.push([+(out[0]+(join[0]-out[0])*k/n).toFixed(2),+(out[1]+(join[1]-out[1])*k/n).toFixed(2)])
  points.push(join)
 }
 return points.reverse()
}
// Every plaza road for a layout (before the layout's own road edits): the fixed list with its ends
// bent to moved landmarks, then the roads that belong to buildings the editor moves (each villa's
// path and driveway, the 옷가게's and 스킬 가게's doorways, the mansion's road and drive). The game
// lays these from the saved layout; the map editor asks again whenever something moves.
export function plazaRoadsFor(layout,ring=layout.baseRoads?.['plaza-ring']?.points??defaultPlazaRing){
 // Compact shops and props do not pull the public street with them. The two shop approaches are
 // translated separately and reconnect at the nearest street.
 const detached=new Set(['botShop','dealerShop','boardCafe','center','dungeon','napCarpet','christmasTree','charity','market','arena'])
 const moved=landmarkIds.filter(id=>!detached.has(id)).map(id=>({...landmarkTypes[id],...landmarkAt(id,layout)})).filter(m=>m.dx||m.dz)
 const bend=points=>points.map(([x,z])=>{
  const m=moved.find(m=>Math.hypot(x-(m.x-m.dx),z-(m.z-m.dz))<m.half+6)
  return m?[+(x+m.dx).toFixed(2),+(z+m.dz).toFixed(2)]:[x,z]
 })
 const specs=defaultSpecs.map(spec=>{
  if(!spec.owner)return moved.length?{...spec,points:bend(spec.points)}:spec
  const {dx,dz}=landmarkAt(spec.owner,layout)
  return dx||dz?{...spec,points:spec.points.map(([x,z])=>[+(x+dx).toFixed(2),+(z+dz).toFixed(2)])}:spec
 })
 const fix=v=>+v.toFixed(2)
 applyVillas(baseVillaSpots,layout).forEach(v=>{
  const end=onVillaStreet(v)?villaStreet[2][1]-2.6:v.z+villaSize.d+4
  specs.push({...road(2.4,'#dcc6a2',[[fix(v.x+villaDoorsLocal[0].x),fix(v.z+villaSize.d+.2)],[fix(v.x+villaDoorsLocal[0].x),fix(end)]]),key:`villa${v.number}-door`},
   {...road(villaParkingSpace.w*2,'#cfc2a8',[[fix(v.x+villaParkingX[0]),fix(v.z+villaParkingZ+villaParkingSpace.d)],[fix(v.x+villaParkingX[0]),fix(end)]]),key:`villa${v.number}-parking`})
 })
 const count=new Map()
 for(const h of applyShops(baseHalls,layout,true).filter(h=>h.kind!=='realty')){
  const n=count.get(h.kind)??0;count.set(h.kind,n+1)
  specs.push({...road(3.2,'#dcc39d',[hallPoint(h,0,h.d+.2),hallPoint(h,0,h.d+4.4)].map(p=>p.map(fix))),key:`hall-${h.kind}${n?'-'+n:''}`})
 }
 for(const spec of specs){
  if(!spec.owner)continue
  const {dx,dz}=landmarkAt(spec.owner,layout)
  if(!dx&&!dz)continue
  const lines=specs.filter(other=>!other.owner).map(other=>editRoadSpec(other,layout.baseRoads?.[other.key])).filter(Boolean).map(other=>other.points)
  lines.push(...layout.roads.filter(road=>road.kind!=='trail').map(road=>road.points))
  const [x,z]=spec.points[0],join=nearestOnLines(x,z,lines)
  if(join&&Math.hypot(join[0]-x,join[1]-z)>1)spec.points=[[fix(join[0]),fix(join[1])],...spec.points]
 }
 specs.push({...road(4.2,'#d6c2a8',observatoryRoadFor(layout)),key:'observatory-approach'},...cityRoadSpecs)
 const start=nearestOnLines(-180,jungleEntrance.z,[closedCurve(ring,4)])
 if(start&&!layout.baseRoads?.['plaza-ring']?.removed){
  const mine=landmarkPosition('mine',layout)
  const fork=nearestOnLines(mine.x+18,mine.z+11,[closedCurve(ring,4)])
  if(fork)specs.push({...road(8,'#bf9970',[fork,[fork[0]*.6+(mine.x+18)*.4,fork[1]*.6+(mine.z+11)*.4],[mine.x+18,mine.z+11],[mine.x+5,mine.z+10]]),key:'mine-approach',kind:'trail'})
  specs.push({...road(5.4,'#b29a73',[start,[-260,128],[-365,145],[jungleEntrance.x,jungleEntrance.z]]),key:'jungle-approach',kind:'trail'})
 }
 const sites=[...(layout.removed?.includes('homes:mansion')?[]:[{...mansionHome,...layout.homes?.mansion,id:'mansion'}]),...layout.additions.filter(a=>a.kind==='mansion')]
 for(const home of sites){
 const prefix=home.id!=='mansion'?'estate-'+home.id:'mansion',paths=mansionPaths(home)
 let approach=paths.road
 if(home.x!==mansionHome.x||home.z!==mansionHome.z){
  // Roads as edited (one taken away is not joined), the editor's own roads too.
  const lines=[...specs.map(spec=>editRoadSpec(spec,layout.baseRoads?.[spec.key])).filter(spec=>spec&&spec.width>=3.5).map(spec=>spec.points),
   ...(layout.baseRoads?.['plaza-ring']?.removed?[]:[closedCurve(ring,4)]),
   ...(layout.roads??[]).filter(r=>r.kind!=='trail'&&r.width>=3.5).map(r=>roadPath(r.points,r.curve,3,r.closed))]
  approach=mansionApproach([home.x,home.z+mansion.d],lines)
 }
 specs.push({...road(6.3,'#c9b79f',approach),key:prefix+'-approach'},{...road(5.7,'#b9b3a4',paths.drive),drive:true,key:prefix+'-drive'})
 }
 return specs
}
const routeSpecs=plazaRoadsFor(storedMapLayout)
export const editableRoads=routeSpecs.map(spec=>{
 const key=spec.key
 return {key,...(namedRoad(key)?{name:namedRoad(key).name}:{}),width:spec.width,color:spec.color,points:spec.points.map(([x,z])=>[x,z]),kind:spec.asphalt?'asphalt':spec.kind==='trail'?'trail':'paved',...(spec.drive?{drive:true}:{}),...(spec.closed?{closed:true}:{})}
})
export function editRoadSpec(spec,change){
 if(!change)return spec
 if(change.removed)return null
 const asphaltNow=change.kind?change.kind==='asphalt':spec.asphalt
 const asphaltWidth=change.lanes!==undefined?change.width??asphaltWidthForLanes(change.lanes):asphaltNow?change.width:undefined
 const width=asphaltNow?asphaltWidth??change.width??spec.width:asphaltWidth===undefined?change.width??spec.width:spec.width
 return {...spec,...(change.points?{points:change.points}:{}),width,asphaltWidth,lanes:change.lanes,layer:change.layer,
  ...(asphaltNow?{asphalt:true,color:asphalt}:{asphalt:false,color:spec.asphalt&&change.kind==='paved'?'#dfc7a0':spec.color})}
}
// The ribbons a set of plaza road specs become (split at the ring, outside parts asphalt).
const appliedSpecs=routeSpecs.map(spec=>editRoadSpec(spec,storedMapLayout.baseRoads[spec.key])).filter(Boolean)
const ringSpec={width:plazaRingWidth,color:asphalt,asphalt:true,ring:true,points:plazaRing}
const paved=(spec,curve,width)=>({width:spec.width,color:spec.color,kind:spec.asphalt?'asphalt':'paved',lanes:spec.lanes,layer:spec.layer,points:spec.meets&&curve?trimAtRing(sampleCurve(spec.points),spec.meets,curve,width):sampleCurve(spec.points)})
export function layPlazaRoads(specs,layout=storedMapLayout){
 const edit=layout.baseRoads['plaza-ring'],ring=edit?.points??defaultPlazaRing,width=edit?.width??(edit?.lanes?asphaltWidthForLanes(edit.lanes):13)
 const curve=edit?.removed?undefined:layout===storedMapLayout?ringCurve:closedCurve(ring,2)
 return specs.flatMap(spec=>{
  if(spec.key?.startsWith('city-'))return [{
   width:spec.width,color:spec.color,kind:spec.asphalt?'asphalt':'paved',lanes:spec.lanes,layer:spec.layer,ring:spec.closed,
   points:roadPath(spec.points,spec.closed,1,spec.closed),
  }]
  if(spec.kind==='trail'){
   const trail={...spec,kind:spec.asphalt?'asphalt':'trail',points:sampleCurve(spec.points)}
   return curve?crossRing(trail,curve,width):[trail]
  }
  return cityRuns(spec,ring,width).map(run=>paved(run,curve,width))
 })
}
// The ring road as the game lays it by default (the editor's starting point for it).
export const ringRoad={key:'plaza-ring',name:'광장 순환도로',width:13,points:defaultPlazaRing,closed:true}
export {closedCurve}
export const baseRoads = [...layPlazaRoads(appliedSpecs),...ringEdit?.removed?[]:[{width:plazaRingWidth,color:asphalt,kind:'asphalt',ring:true,lanes:ringEdit?.lanes,layer:ringEdit?.layer,points:closedCurve(plazaRing)}]]
const editorRoads=storedMapLayout.roads.map(({width,kind,lanes,layer,curve,closed,points})=>({width,kind,lanes,layer,color:roadTypes[kind],points:roadPath(points,curve,1,closed),editor:true}))
import {districtRoads,courts,park as centralPark} from './residential.mjs'
export const roads=[...baseRoads,...editorRoads,...districtRoads.map(r=>({...r,points:roadPath(r.points,false,2,false)}))]
const allSpecs=[...appliedSpecs.flatMap(spec=>spec.key?.startsWith('city-')?[{...spec,points:spec.closed?roadPath(spec.points,true,3,true):spec.points}]:spec.kind==='trail'?[spec]:cityRuns(spec)),
 ...(ringEdit?.removed?[]:[{...ringSpec,points:[...plazaRing,plazaRing[0]]}]),...editorRoads,...districtRoads]
// Near any road or trail (or the city's asphalt).
export function isNearRoad(x,z,clearance){
 return allSpecs.some(route=>route.points.slice(1).some((b,i)=>
  distanceToSegment(x,z,route.points[i],b)<route.width/2+clearance+1.4))
}

// Walking on a road, path, trail or city sidewalk (25% faster on foot). Segments are put in an
// 8 m grid once so the lookup stays cheap for every duck on every tick.
const pathCell=8,pathGrid=new Map()
for(const r of roads)for(let i=1;i<r.points.length;i++){
 const a=r.points[i-1],b=r.points[i],half=r.width/2
 for(let gx=Math.floor((Math.min(a[0],b[0])-half)/pathCell);gx<=Math.floor((Math.max(a[0],b[0])+half)/pathCell);gx++)
  for(let gz=Math.floor((Math.min(a[1],b[1])-half)/pathCell);gz<=Math.floor((Math.max(a[1],b[1])+half)/pathCell);gz++){
   const key=gx*4096+gz;let list=pathGrid.get(key);if(!list)pathGrid.set(key,list=[]);list.push([a,b,half,r.kind==='asphalt'])
  }
}
export function onPath(x,z){
 const list=pathGrid.get(Math.floor(x/pathCell)*4096+Math.floor(z/pathCell))
 return !!list&&list.some(([a,b,half])=>distanceToSegment(x,z,a,b)<half)
}
export function rightLaneAt(x,z,forwardX,forwardZ,halfCar){
 const list=pathGrid.get(Math.floor(x/pathCell)*4096+Math.floor(z/pathCell))
 let best=null,closest=Infinity
 for(const [a,b,half,asphaltRoad] of list??[]){
  if(!asphaltRoad||half<halfCar*2+.45)continue
  const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz)
  if(length<.01)continue
  const ux=dx/length,uz=dz/length,alignment=ux*forwardX+uz*forwardZ
  if(Math.abs(alignment)<.87)continue
  const along=(x-a[0])*ux+(z-a[1])*uz
  if(along<-.1||along>length+.1)continue
  const cx=a[0]+ux*along,cz=a[1]+uz*along,distance=Math.hypot(x-cx,z-cz)
  if(distance>half||distance>=closest)continue
  const offset=Math.min(half*.5,half-halfCar-.35)*Math.sign(alignment)
  best=[cx-uz*offset,cz+ux*offset];closest=distance
 }
 return best
}
export const pathBoost=1.25

// width: the water; bank: the sloped earth on each side, from the grass down to the water.
export const lakeIds=['starlightLake','reedsLake']
const lakeRadii=[24,19]
const riverWaypoints=[[100,192],[93,172],[87,153],[83,138],[78,117],[61,107],[50,94],[45,82],[31,80],[17,84],[3,89],[-13,89],[-32,94],[-54,108],[-63,133],[-62,140],[-66,158],[-77,177],[-91,197]]
export function riverHandles(layout=storedMapLayout){
 const [start,end]=riverMouths(layout)
 if(layout.river?.points)return [start,...layout.river.points,end]
 const ends=lakeIds.map(id=>landmarkAt(id,layout))
 // Taper the change from each mouth toward the middle. Moving both lakes together shifts the whole river.
 return riverWaypoints.map(([x,z],i)=>{
  const t=i/(riverWaypoints.length-1),mix=t*t*(3-2*t)
  return [x+ends[0].dx*(1-mix)+ends[1].dx*mix,z+ends[0].dz*(1-mix)+ends[1].dz*mix]
 })
}
const originalRiver=sampleCurve(riverWaypoints,1.25)
const bridgeReferences=[[46,84],[-56,109],[82,123]].map(([px,pz])=>{
 let index=1
 for(let i=2;i<originalRiver.length-1;i++){
  const distance=point=>Math.hypot(px-point[0],pz-point[1])
  if(distance(originalRiver[i])<distance(originalRiver[index]))index=i
 }
 return {index,px,pz}
})
export function watersFor(layout=storedMapLayout){
 const lakes=lakeIds.map((id,i)=>({...landmarkPosition(id,layout),r:lakeRadii[i],label:landmarkTypes[id].name}))
 const points=sampleCurve(riverHandles(layout),1.25),width=layout.river?.width??riverWidth.default,bank=2.3
 const bridges=bridgeReferences.map(({index,px,pz})=>{
  const along=Math.max(1,Math.min(points.length-2,Math.round(index/(originalRiver.length-1)*(points.length-1))))
  let bridge=along
  if(layout.river?.points){
   const span=Math.round(points.length*.14)
   let best=Infinity
   for(let i=Math.max(1,along-span);i<=Math.min(points.length-2,along+span);i++){
    const [x,z]=points[i],score=Math.hypot(x-px,z-pz)+Math.abs(i-along)*.25
    if(score<best){best=score;bridge=i}
   }
  }
  const [x,z]=points[bridge],a=points[bridge-1],b=points[bridge+1]
  return {x,z,width:4.7,length:Math.max(20.25,width+bank*2+4),yaw:Math.atan2(b[1]-a[1],a[0]-b[0])}
 })
 return {lakes,river:{width,bank,color:'#73bab7',points},bridges}
}
export const {lakes,river,bridges}=watersFor()
export function onBridge(x,z,margin=0){
 return bridges.some(bridge=>{
  const dx=x-bridge.x,dz=z-bridge.z,c=Math.cos(bridge.yaw),s=Math.sin(bridge.yaw)
  return Math.abs(dx*c-dz*s)<bridge.width/2+.2+margin && Math.abs(dx*s+dz*c)<bridge.length/2+margin
 })
}
// The lakes the river runs between: sunk to the river's level, with a sloped bank lakeBank wide
// all the way round (the river runs into them through a gap in it).
export const lakeBank = 3
export const riverBankBounds=(()=>{
 const margin=river.width/2+river.bank+2
 const x=river.points.map(([x])=>x),z=river.points.map(([,z])=>z)
 return {x0:Math.min(Math.min(...x)-margin,...lakes.map(l=>l.x-l.r-lakeBank-2)),x1:Math.max(Math.max(...x)+margin,...lakes.map(l=>l.x+l.r+lakeBank+2)),
  z0:Math.min(Math.min(...z)-margin,...lakes.map(l=>l.z-l.r-lakeBank-2)),z1:Math.max(Math.max(...z)+margin,...lakes.map(l=>l.z+l.r+lakeBank+2))}
})()
// The boat dock on each lake's near (+z) shore: a wooden deck from the foot of the bank out over
// the water, a little above it (boats wait either side of its end).
export const lakeDocks = lakes.map(l => ({x: l.x + 6, z: l.z + l.r - 1.75, w: 1, d: 2.75}))
// Which way the plaza's river pushes at (x,z).
const riverFlowCells=new Map(),flowCell=8
for(let i=1;i<river.points.length;i++){
 const a=river.points[i-1],b=river.points[i],r=river.width/2
 for(let x=Math.floor((Math.min(a[0],b[0])-r)/flowCell);x<=Math.floor((Math.max(a[0],b[0])+r)/flowCell);x++){
  for(let z=Math.floor((Math.min(a[1],b[1])-r)/flowCell);z<=Math.floor((Math.max(a[1],b[1])+r)/flowCell);z++){
   const key=x*4096+z,list=riverFlowCells.get(key)??[]
   list.push([a,b]);riverFlowCells.set(key,list)
  }
 }
}
export function riverFlow(x,z,underBridge=false){
 const candidates=riverFlowCells.get(Math.floor(x/flowCell)*4096+Math.floor(z/flowCell))
 if(candidates){
  if(!underBridge&&onBridge(x,z))return null
  for(const [a,b] of candidates){
   if(distanceToSegment(x,z,a,b)>river.width/2)continue
   const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz)
   if(length>0)return {x:dx/length,z:dz/length}
  }
 }
 return null
}

// Where the 도시 입구 stood: the 자동차 가게 (shared/dealer.mjs) stands there now.
export const gateway = {x:108,z:-61,r:13}
// 갈대 습지 (-59,50) is gone: the 부동산 stands there now (shared/realty.mjs).
export const camp = {...at('camp'),r:15}
const millOffset=landmarkAt('windmill')
export const windField = {x:-5+millOffset.dx,z:-104+millOffset.dz,r:7.5,dx:1.9,dz:.72}
export const jungleCamp={x:-639,z:121,r:14}
export const camps=[camp,jungleCamp]
export const treeHouses=[{x:-761,z:98,y:6},{x:-667,z:200,y:6}]
export const tents=camps.flatMap(({x,z},i)=>[
 [x-8,z-6,i?0x528178:0xb77964],
 [x+3,z-10,i?0xc48a4b:0x729483],
 [x-6,z+6,i?0x798754:0xd6a76d]
])
export const windmill = {...at('windmill'),r:1.48}
// New plazas in the bands north and south of the old map.
export const trampolinePark = {...at('trampolinePark'),r:19}
export const stage = {...at('stage'),w:19,d:15}
export const carousel = {...at('carousel'),r:15}
// 꼬마 놀이터: just east of the carousel plaza, joined to it by a short path.
export const playground = {...at('playground'),r:11}
export const playOffsets=[{x:0,z:0},...courts.map(([x,z])=>({x:centralPark.x+x-playground.x,z:centralPark.z+z-playground.z}))]
export const swingFrame = {x:playground.x-1,z:playground.z-5.5,half:2.6,top:2.75,rope:2.05}
export const seesaw = {x:playground.x-2.5,z:playground.z+4.5,half:2,pivot:.5}
export const roundabout = {x:playground.x+5,z:playground.z+1,r:1.75,ring:1.52,top:.3}
export const maze = {...at('maze'),half:24,cell:3.2,height:2.35}
export const flowerClock = {...at('flowerClock'),r:16}
export const waterGarden = {...at('waterGarden'),w:22,d:12}
export const ledges = [
 // The stage: the platform and a step on each side.
 {x:-45,z:276,w:8,d:3.6,top:1.15,kind:'stage'},
 {x:-54,z:278.5,w:1,d:1.1,top:.76,kind:'stage'},{x:-56,z:278.5,w:1,d:1.1,top:.38,kind:'stage'},
 {x:-36,z:278.5,w:1,d:1.1,top:.76,kind:'stage'},{x:-34,z:278.5,w:1,d:1.1,top:.38,kind:'stage'},
].map(ledge=>{
 const {dx,dz}=landmarkAt('stage')
 return {...ledge,x:ledge.x+dx,z:ledge.z+dz}
})
export const baseBoulders = [
 [-105,-104,1.5],[-83,-110,2],[-119,-78,2.4],[-128,-99,3.3],[-70,-120,2.1],[-51,-112,1.8],
 [41,-112,2.1],[23,-83,1.4],[29,-89,2],[124,112,1.7],[120,105,1.4],[127,79,2.5],
 [-64,36,1.65],[-75,58,1.9],[-42,57,1.6],[64,101,1.8],[56,122,2.1],[37,119,1.6],[13,125,2.2]
]
export const boulders=baseBoulders.flatMap(([x,z,r])=>{
 if(objectRemoved(storedMapLayout,'scenery',sceneryKey('boulder',x,z)))return []
 const moved=sceneryAt('boulder',x,z)
 if(moved)return [[moved.x,moved.z,r]]
 return onBridge(x,z,r)?[]:[[x,z,r]]
}).concat(storedMapLayout.additions.filter(a=>a.kind==='boulder').map(a=>[a.x,a.z,1.4]))

export const bouncePadTop = .27
export const bouncePads = [
 {...at('arena'),r:6.2,velocity:15.2},
 {x:20,z:200,r:3.6,velocity:16.8},
 {x:29.5,z:193,r:2.6,velocity:14.6},{x:10.5,z:193,r:2.6,velocity:14.6},
 {x:29.5,z:208,r:2.6,velocity:15.4},{x:10.5,z:208,r:2.6,velocity:15.4},
 ...courts.flatMap(([x,z])=>[[-7,-.6],[6,-6]].map(([u,v])=>({x:centralPark.x+x+u,z:centralPark.z+z+v,r:2.55,velocity:13}))),
].map((pad,i)=>i>0&&i<6?{...pad,x:pad.x+trampolinePark.x-20,z:pad.z+trampolinePark.z-200}:pad)
export const springs = [
 {...at('eastSpring'),r:4.15},
 {...at('forestSpring'),r:3.65},
 // 크레이지 베이's indoor hot spring (온천), in the hall on its ground floor, and the open-air one.
 parkSpring,parkOutdoorSpring,
]
// The marsh's mud went with it (the 부동산 stands there now); none elsewhere for now.
export const mudPatches = []
export const inCircle = (x,z,spot) => Math.hypot(x-spot.x,z-spot.z)<=spot.r
export const bounceAt = (x,z)=>bouncePads.find(p=>inCircle(x,z,p))
export const springAt = (x,z)=>springs.some(p=>inCircle(x,z,p))
export const mudAt = (x,z)=>mudPatches.some(p=>inCircle(x,z,p))
export const terrainRegions = [
 {...landmarkPosition('mine'),label:'돌빛 광산',r:21,color:'#997657'},
 {...waterpark,color:'#dcc8a3'},
 {...camp,label:'모닥불 야영지',color:'#c8b399'},
]
