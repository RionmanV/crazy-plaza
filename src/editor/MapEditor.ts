// Fixed terrain, road geometry, plants and transparent model views are independent.
// Changing a placement never reads or paints over pixels of an earlier layout.
import {atFront,entrance} from '../world/RoadPorts'
import {mapScenery,type Scenery} from './MapScenery'
import './map-editor.css'
import {arena,baseHouses,halfSize,house,pond,regions} from '../../server/shared/world.mjs'
import {carousel,flowerClock,lakes,playground,springs,trampolinePark} from '../../server/shared/terrain.mjs'
import {editRoadSpec,lakeBank,lakeIds,layPlazaRoads,terrainRegions,nearestOnLines,plazaRoadsFor,ringRoad,riverHandles,watersFor,type RoadSpec,type Ribbon} from '../../server/shared/terrain.mjs'
import {asphaltMarkings,compareSurfaces,inRoadDash,joinsRoad,offsetEdge,roadSurfaces} from '../world/RoadSurfaces'
import {distanceToLine} from '../../server/shared/curve.mjs'
import {baseCarSpawns,vehicleName,vehicles} from '../../server/shared/cars.mjs'
import {districtLots,lotPosition} from '../../server/shared/map-layout.mjs'
import {districtRoads,courts,parkTrees,park as centralPark,garages,rampPoint,rampLength,inDistrict} from '../../server/shared/residential.mjs'
import {halls as allHalls} from '../../server/shared/realty.mjs'
import {shops as allShops,baseShops,shopKinds} from '../../server/shared/shops.mjs'
import {baseHalls,homeKinds,villagePlots,parkingOffset,parkingSpace} from '../../server/shared/realty.mjs'
import {baseVillaSpots,villaSize} from '../../server/shared/villas.mjs'
import {mansionHome} from '../../server/shared/mansion.mjs'
import {clampMapPoint,insideMap,objectRemoved,fixedNpcIds,fixedNpcAt,type FixedNpcId,apartmentTypes,maxApartments,baseRoadKinds,editableVehicle,homeTypes,houseKey,decorKinds,maxMansions,landmarkAt,landmarkIds,landmarkTypes,landVehicles,maxVillas,namedRoad,readLayout,roadPath,roadTypes,shopTypes,storedMapLayout,vehicleKey,
 asphaltWidthForLanes,maxAsphaltWidth,maxRoadLanes,riverWidth,type BaseRoadEdit,type HomeId,type LandmarkId,type Layout,type Point,type Placement,type RoadLayer,type RoadPlacement,type RoadType,type ShopType,type SceneryKind} from '../../server/shared/map-layout.mjs'

import {baseJungleObjects,jungleArea} from '../../server/shared/jungle.mjs'
import {wildlifeKinds} from '../../server/shared/map-layout.mjs'

type JungleKind=(typeof baseJungleObjects)[number]['kind']
type Kind=FixedNpcId|Placement['kind']|'mansion'|LandmarkId|SceneryKind|JungleKind
type Source='npcs'|'houses'|'vehicles'|'shops'|'homes'|'additions'|'landmarks'|'scenery'|'jungle'
type MapObject={id:string;kind:Kind;x:number;z:number;yaw:number;style?:number;source:Source;locked?:boolean;number?:number;radius?:number;sprite?:string;label?:string}
type Tool=Placement['kind']|RoadType|'loop'
type Selection={type:'object';key:string}|{type:'road';id:string}|{type:'base';key:string}|{type:'river'}
type BaseRoad={key:string;name?:string;width:number;color:string;points:[number,number][];kind:RoadType;drive?:boolean;closed?:boolean}
type SavePicker=(options:{suggestedName:string;types:{description:string;accept:Record<string,string[]>}[]})=>Promise<{createWritable():Promise<{write(text:string):Promise<void>;close():Promise<void>;abort():Promise<void>}>}>

const get=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T
const map=get<HTMLCanvasElement>('map'),ctx=map.getContext('2d')!
const palette=get('palette'),form=get<HTMLFormElement>('selection'),status=get('status')
const xField=get<HTMLInputElement>('object-x'),zField=get<HTMLInputElement>('object-z'),yawField=get<HTMLInputElement>('object-yaw')
const snap=get<HTMLInputElement>('snap'),showRemoved=get<HTMLInputElement>('show-removed'),fileInput=get<HTMLInputElement>('file-input'),autoApply=get<HTMLInputElement>('auto-apply')
const editScenery=get<HTMLInputElement>('edit-scenery')
const reset=get<HTMLButtonElement>('reset-object'),duplicate=get<HTMLButtonElement>('duplicate-object')
const restoreSceneryPosition=get<HTMLButtonElement>('restore-scenery-position')
const roadWidth=get<HTMLInputElement>('road-width'),roadCurve=get<HTMLInputElement>('road-curve'),roadClosed=get<HTMLInputElement>('road-closed'),roadKind=get<HTMLSelectElement>('road-kind')
const roadLayer=get<HTMLSelectElement>('road-layer')
const roadLanes=get<HTMLSelectElement>('road-lanes')
for(let i=1;i<=maxRoadLanes;i++)roadLanes.add(new Option(i+'차선',String(i)))
const applyButton=get<HTMLButtonElement>('apply-file'),applyState=get('apply-state')
const storageKey='crazy-plaza-map-editor-v1',viewKey='crazy-plaza-map-editor-view',autoKey='crazy-plaza-map-editor-auto'
const reach=28 // how far (screen pixels) a click looks for the nearest thing
const snapReach=12 // how close (screen pixels) a road point must come to another road to join it
const deg=Math.PI/180

// ---- What can be placed ----
const roadNames:Record<RoadType,string>={paved:'보도블록 길',asphalt:'아스팔트 도로',trail:'흙길'}
const roadType=(kind:string):kind is RoadType=>Object.hasOwn(roadTypes,kind)
const shopType=(kind:string):kind is ShopType=>shopTypes.includes(kind as ShopType)
const landmark=(kind:string):kind is LandmarkId=>Object.hasOwn(landmarkTypes,kind)
const natureKinds:readonly LandmarkId[]=['starlightLake','reedsLake','pond','eastSpring','forestSpring','camp','windmill']
const facilityKinds:readonly LandmarkId[]=['botShop','dealerShop','boardCafe','center','dungeon','napCarpet','christmasTree','charity','market','arena','fountain']
const singletonShops:readonly LandmarkId[]=['botShop','dealerShop']
const riverName='두 호수 사이 물길'
const sceneryNames:Record<SceneryKind,string>={tree:'나무',boulder:'바위',bush:'덤불',bench:'벤치',lamp:'가로등',building:'도시 건물',hydrant:'소화전',bin:'쓰레기통',busStop:'버스 정류장',trafficLight:'신호등'}
const isScenery=(kind:Kind):kind is SceneryKind=>Object.hasOwn(sceneryNames,kind)
const landmarkLabels=new Set(Object.values(landmarkTypes).map(type=>type.name))
landmarkLabels.add('바람 전망대')
const isVehicle=(kind:Kind)=>landVehicles.includes(kind as never)
const shopTemplates=[...baseShops,...baseHalls]
const shopsByType=new Map(shopTemplates.map(shop=>[shop.kind,shop]))
const shopLabels=new Map<Kind,string>([...baseShops.map(shop=>[shop.kind,shopKinds[shop.kind].name] as const),...baseHalls.map(shop=>[shop.kind,shop.label] as const)])
const shopLabelNames=new Set(shopLabels.values())
const nameFor=(kind:Kind,style=0)=>kind==='bear'?'곰 출현 지점':kind==='tiger'?'호랑이 출현 지점':kind==='leopard'?'표범 출현 지점':kind==='grandma'?'코코아 할머니':kind==='bell'?'구세군':kind==='house'?'소형주택':kind==='home'?'소형주택(집)':kind==='grass'?'풀':kind==='villa'||kind==='mansion'?homeTypes[kind].name:kind==='apartmentA'||kind==='apartmentB'?apartmentTypes[kind].name:landmark(kind)?landmarkTypes[kind].name:
 isScenery(kind)?sceneryNames[kind]:shopLabels.get(kind)??vehicleName(kind)
// 을 or 를 after a name (a final Latin letter or digit is read as Koreans say it).
const withObjectParticle=(name:string)=>{const c=name.charCodeAt(name.length-1);return name+(c>=0xac00&&c<=0xd7a3?(c-0xac00)%28?'을':'를':/[LMNR0136789]$/i.test(name)?'을':'를')}
const saleId=(object:MapObject)=>object.kind==='home'?'village'+object.number:object.kind==='villa'?'villa'+object.number:
 object.kind==='mansion'?(object.number?'mansion'+object.number:'mansion'):undefined
const propertyId=(object:MapObject)=>object.kind==='realty'?object.id:saleId(object)
const propertyName=(object:MapObject,from:Layout)=>object.kind==='realty'?from.realtyNames?.[object.id]:from.homeInfo?.[saleId(object)??'']?.name
const fullName=(object:MapObject)=>object.label??propertyName(object,layout)??(nameFor(object.kind,object.style)+(object.number?` ${object.number}호`:''))
// The game builds these facing one way only (their rooms, doors and furniture are laid out that way).
const jungleIcons:Partial<Record<Kind,{symbol:string;color:string}>>={
 bear:{symbol:'곰',color:'#62422b'},tiger:{symbol:'호',color:'#a14321'},leopard:{symbol:'표',color:'#79603a'},hideTrader:{symbol:'G',color:'#226950'}
}
const fixedFacing:Partial<Record<Kind,string>>={house:'소형주택',home:'소형주택(집)',mart:'오리 상점',gacha:'캡슐 뽑기점',villa:'중형주택',mansion:'대저택',apartmentA:'아파트A',apartmentB:'아파트B'}
const canTurn=(kind:Kind)=>kind!=='grandma'&&kind!=='bell'&&!jungleIcons[kind]&&!fixedFacing[kind]&&!landmark(kind)&&(!isScenery(kind)||kind==='building'||kind==='bench'||kind==='lamp'||kind==='busStop')
const colors:Partial<Record<Kind,string>>={apartmentA:'#d9cfbd',apartmentB:'#428078',villa:homeKinds.villa.color,mansion:homeKinds.mansion.color,house:'#d6a577',car:'#f19c85',retona:'#a6b979',bike:'#d8aee4',cybertruck:'#b5bfcc',bicycle:'#dbab72',scooter:'#6cc4aa',bus:'#efd070',camper:'#91bedb',mart:'#70c5b8',gacha:'#d88dac',realty:'#b69367',apparel:'#d88da7',skills:'#9c91d0'}
const colorOf=(kind:Kind)=>colors[kind]??'#9fc5a0'
const assetSpan:Partial<Record<Kind,number>>={bench:2,lamp:2,tree:2,boulder:1.54,home:5,apartmentA:18,apartmentB:26,house:5,villa:21,mansion:30,mart:6,gacha:6,realty:7,apparel:7,skills:7,car:2.5,retona:3.2,bike:1.8,cybertruck:4,bicycle:1.8,scooter:1.8,camper:5,bus:5.5,
 botShop:9,boardCafe:18,dealerShop:15,napCarpet:11,christmasTree:9,fountain:7,charity:2.5}
const roundSize:Partial<Record<Kind,number>>={bell:.72,grandma:.72,bear:1.9,tiger:1.5,leopard:1.5,hideTrader:2,
 carousel:carousel.r,flowerClock:flowerClock.r,playground:playground.r,
 trampolinePark:trampolinePark.r,arena:arena.r,pond:pond.r+1,fountain:5.6,market:8.5,camp:15,
 starlightLake:lakes[0].r+lakeBank,reedsLake:lakes[1].r+lakeBank,eastSpring:springs[0].r+.8,forestSpring:springs[1].r+.8,
 christmasTree:8,observatory:10
}
function dimensions(kind:Kind){
 const r=roundSize[kind]
 if(r)return [r,r] as const
 if(kind==='bench')return [1.11,.55] as const
 if(kind==='lamp')return [.65,.65] as const
 if(kind==='tree'||kind==='boulder')return [1.4,1.4] as const
 if(kind==='busStop')return [2.25,1.2] as const
 if(isScenery(kind))return [.55,.55] as const
 if(kind==='botShop')return [7.3,2.1] as const
 if(kind==='dealerShop')return [12.3,8.3] as const
 if(kind==='center')return [8,6.5] as const
 if(kind==='napCarpet')return [6.5,8.8] as const
 if(kind==='dungeon')return [26,26] as const
 if(kind==='grass')return [.6,.6] as const
 if(kind==='house'||kind==='home')return [house.w,house.d] as const
 if(kind==='villa')return [villaSize.w,villaSize.d] as const
 if(kind==='apartmentB')return [24,15] as const
 if(kind==='apartmentA')return [16,10] as const
 if(kind==='mansion')return [17,13] as const
 if(landmark(kind)){const half=landmarkTypes[kind].half*.8;return [half,half] as const}
 if(shopType(kind)){const shop=shopsByType.get(kind)!,r='r'in shop?shop.r:undefined;return [shop.w??r??4,shop.d??r??4] as const}
 const vehicle=vehicles[kind as keyof typeof vehicles]
 return [vehicle.w,vehicle.l] as const
}
const sceneryCell=24,sceneryCells=new Map<string,MapObject[]>(),sceneryById=new Map<string,MapObject>()
let plants:Scenery['plants'],attached:Scenery['items']
function indexScenery(data:Scenery){
 plants=data.plants;attached=[]
 sceneryById.clear();sceneryCells.clear()
 for(const object of data.items){
  sceneryById.set(object.id,object)
  if(object.anchor){attached.push(object);continue}
  const key=Math.floor(object.x/sceneryCell)+','+Math.floor(object.z/sceneryCell)
  const cell=sceneryCells.get(key)??[];cell.push(object);sceneryCells.set(key,cell)
 }
}
indexScenery(mapScenery())

// Moving a road or building can change which trees, flowers and roadside furniture the
// game generates. Recompute only after an edit settles, never during pointer movement.
const sceneryKeyFor=({vehicles,additions,npcs,...rest}:Layout)=>JSON.stringify({...rest,additions:additions.filter(a=>!isVehicle(a.kind))})
let indexedKey=sceneryKeyFor(storedMapLayout),requestedKey=indexedKey,sceneryTimer=0,worker:Worker|undefined
function scheduleScenery(){
 const key=sceneryKeyFor(layout)
 if(key===requestedKey)return
 requestedKey=key
 clearTimeout(sceneryTimer);worker?.terminate();worker=undefined
 if(key===indexedKey)return
 const draft=structuredClone(layout)
 sceneryTimer=window.setTimeout(()=>{
  const job=new Worker(new URL('./SceneryWorker.ts',import.meta.url),{type:'module'})
  worker=job
  const finish=(result:Scenery|null)=>{
   job.terminate()
   if(worker!==job)return
   worker=undefined
   if(!result){requestedKey=indexedKey;status.textContent='주변 식물과 소품을 다시 계산하지 못했어요.';return}
   indexedKey=key;indexScenery(result);refresh()
  }
  job.onmessage=({data}:MessageEvent<Scenery|null>)=>finish(data)
  job.onerror=()=>finish(null)
  job.postMessage(draft)
 },250)
}
function sceneryPosition(object:MapObject,from:Layout){return {...object,...from.scenery[object.id]}}
function nearbyScenery(min:Point,max:Point){
 const near:MapObject[]=[]
 for(const item of attached){
  if(layout.scenery[item.id]||objectRemoved(layout,'scenery',item.id))continue
  const anchor=item.anchor!,at=landmarkAt(anchor.owner,layout)
  const x=item.x+at.x-anchor.x,z=item.z+at.z-anchor.z
  if(x>=min.x&&x<=max.x&&z>=min.z&&z<=max.z)near.push({...item,x,z})
 }
 for(let x=Math.floor(min.x/sceneryCell);x<=Math.floor(max.x/sceneryCell);x++)for(let z=Math.floor(min.z/sceneryCell);z<=Math.floor(max.z/sceneryCell);z++){
  for(const item of sceneryCells.get(`${x},${z}`)??[])if(!layout.scenery[item.id]&&!objectRemoved(layout,'scenery',item.id))near.push(item)
 }
 for(const [id,at] of Object.entries(layout.scenery))if(at.x>=min.x&&at.x<=max.x&&at.z>=min.z&&at.z<=max.z){
  const base=sceneryById.get(id);if(base&&!objectRemoved(layout,'scenery',id))near.push(sceneryPosition(base,layout))
 }
 return near
}
const art=import.meta.glob<string>('./art/*.webp',{eager:true,query:'?url',import:'default'})
const imageUrl=(name:string)=>art[`./art/${name}.webp`]
const imageCache=new Map<string,HTMLImageElement>()
function asset(name:string){
 const url=imageUrl(name)
 if(!url)return
 let image=imageCache.get(name)
 if(!image){image=new Image();image.src=url;image.onload=()=>draw();imageCache.set(name,image)}
 return image.complete&&image.naturalWidth?image:undefined
}

// ---- The layout: as edited, and as last written to the project file ----
const numbers=new Map(villagePlots.map((plot,i)=>[houseKey(plot),i+1]))
const baseObjects:MapObject[]=[
 ...districtLots.map(a=>({...a,label:a.number+'동 · '+(a.number<200?'A':'B'),yaw:0,source:'homes' as const})),
 ...baseHouses.map((home,i):MapObject=>({id:houseKey(home),kind:numbers.has(houseKey(home))?'home':'house',number:numbers.get(houseKey(home)),x:home[0],z:home[1],yaw:0,style:i%4,source:'houses'})),
 ...baseCarSpawns.filter(editableVehicle).map(car=>({...car,id:vehicleKey(car),source:'vehicles' as const})),
 ...shopTemplates.map(shop=>({id:shop.kind,kind:shop.kind,x:shop.x,z:shop.z,yaw:'yaw'in shop?shop.yaw??0:0,source:'shops' as const})),
 ...baseVillaSpots.map((spot,i)=>({id:'villa'+(i+1),kind:'villa' as const,x:spot.x,z:spot.z,yaw:0,source:'homes' as const,number:i+1})),
 {id:'mansion',kind:'mansion',x:mansionHome.x,z:mansionHome.z,yaw:0,source:'homes'},
 ...fixedNpcIds.map(id=>({id,kind:id,...fixedNpcAt(id),yaw:0,source:'npcs' as const})),
 ...baseJungleObjects.map(object=>({...object,yaw:0,source:'jungle' as const})),
 ...landmarkIds.map(id=>({id,kind:id,x:landmarkTypes[id].x,z:landmarkTypes[id].z,yaw:0,source:'landmarks' as const})),
]
let applied:Layout=structuredClone(storedMapLayout),appliedText=JSON.stringify(applied)
let layout:Layout=structuredClone(applied)
try{
 const saved=JSON.parse(localStorage.getItem(storageKey)??'null')
 const draft=saved&&'layout'in saved?saved as {file:string;layout:unknown}:saved?{file:appliedText,layout:saved}:undefined
 if(draft&&draft.file===appliedText)layout=readLayout(draft.layout,halfSize)
 else if(draft)status.textContent='프로젝트의 배치 파일이 바뀌어서 이전 임시 배치 대신 파일을 열었어요.'
}catch{status.textContent='이전 임시 배치를 읽지 못해 현재 맵을 열었어요.'}

const objectKey=(object:{source:Source;id:string})=>object.source+':'+object.id
function objectsOf(from:Layout){
 const editOf=(base:MapObject):{x?:number;z?:number;yaw?:number;style?:number}=>base.source==='npcs'?fixedNpcAt(base.id as FixedNpcId,from):base.source==='houses'?from.houses[base.id]??{}:
  base.source==='shops'?from.shops[base.kind as ShopType]??{}:base.source==='homes'?from.homes[base.id as HomeId]??{}:
  base.source==='landmarks'?from.landmarks[base.id as LandmarkId]??{}:base.source==='jungle'?from.jungle?.[base.id]??{}:from.vehicles[base.id]??{}
 return [...baseObjects.filter(base=>!objectRemoved(from,base.source,base.id)).map(base=>{
  const edit=base.locked?{}:editOf(base)
  return {...base,x:edit.x??base.x,z:edit.z??base.z,yaw:edit.yaw??base.yaw,style:edit.style??base.style}
 }),...from.additions.map((object,i):MapObject=>({...object,yaw:'yaw'in object?object.yaw:0,
  style:'style'in object?object.style:object.kind==='house'?(baseHouses.length+from.additions.slice(0,i).filter(item=>item.kind==='house').length)%4:undefined,
  number:'number'in object?object.number:undefined,source:'additions'}))]
}
// The game's own roads for a layout: plaza roads (their ends follow moved landmarks; a moved
// building's paths follow it) and the ring road, each before the layout's own edit.
function baseRoadsFor(from:Layout):BaseRoad[]{
 return [...plazaRoadsFor(from).map(spec=>({key:spec.key!,name:namedRoad(spec.key!)?.name,width:spec.width,color:spec.color,points:spec.points as [number,number][],kind:spec.asphalt?'asphalt' as const:spec.kind==='trail'?'trail' as const:'paved' as const,...(spec.drive?{drive:true}:{}),...(spec.closed?{closed:true}:{})})),
  {...ringRoad,kind:'asphalt'}]
}
let objects:MapObject[]=[],appliedObjects=new Map<string,MapObject>(),liveRoads:BaseRoad[]=[]
const rebuildRoads=()=>{liveRoads=baseRoadsFor(layout);roadsChanged()}
const waterRoutes=new Map<string,ReturnType<typeof watersFor>>()
function visibleWaters(from:Layout){
 const key=JSON.stringify([from.river,...lakeIds.map(id=>from.landmarks[id])])
 const cached=waterRoutes.get(key)
 if(cached)return cached
 if(waterRoutes.size>=4)waterRoutes.delete(waterRoutes.keys().next().value!)
 const waters=watersFor(from);waterRoutes.set(key,waters);return waters
}
const rebuild=()=>{objects=objectsOf(layout);rebuildRoads();scheduleScenery()}
const rebuildApplied=()=>{appliedObjects=new Map(objectsOf(applied).map(object=>[objectKey(object),object]))}
const pendingObject=(object:MapObject)=>{const was=appliedObjects.get(objectKey(object));return !was||was.x!==object.x||was.z!==object.z||was.yaw!==object.yaw||was.style!==object.style}
// A game road with a layout's change on it (null: taken away), and the ribbons it is drawn as.
function roadSpec(road:BaseRoad,from:Layout):RoadSpec|null{
 const edit=from.baseRoads[road.key]
 if(edit?.removed)return null
 if(road.key==='plaza-ring')return {width:edit?.width??(edit?.lanes?asphaltWidthForLanes(edit.lanes):road.width),color:road.color,asphalt:true,lanes:edit?.lanes,layer:edit?.layer,points:edit?.points??road.points}
 return editRoadSpec({...road,kind:road.kind==='trail'?'trail':undefined,asphalt:road.kind==='asphalt'},edit)
}
const ribbonsOf=(road:BaseRoad,spec:RoadSpec,from:Layout):Ribbon[]=>road.key==='plaza-ring'?[{points:roadPath(spec.points,true,1,true),width:spec.width,kind:'asphalt',color:spec.color,lanes:spec.lanes,layer:spec.layer,ring:true}]:layPlazaRoads([spec],from)
const baseRoadOf=(key:string)=>liveRoads.find(road=>road.key===key)

// ---- Selection, tools, view ----
let selection:Selection|undefined,placing:Tool|undefined,curveDefault=false
let draftingRoad:RoadPlacement|undefined,roadCursor:Point|undefined,loopCenter:Point|undefined,snapMark:Point|undefined
let center:Point={x:0,z:0},scale=3,width=0,height=0,pixelRatio=1,activePoint=-1,hover:Selection|undefined
try{const view=JSON.parse(sessionStorage.getItem(viewKey)??'null');if(view&&Number.isFinite(view.x)&&Number.isFinite(view.z)&&Number.isFinite(view.scale)){center={x:view.x,z:view.z};scale=view.scale}}catch{}
const keepView=()=>{try{sessionStorage.setItem(viewKey,JSON.stringify({...center,scale}))}catch{}}
try{autoApply.checked=localStorage.getItem(autoKey)!=='0'}catch{}
const selectedObject=()=>{
 const chosen=selection
 if(chosen?.type!=='object')return
 if(chosen.key.startsWith('scenery:')){
  const original=sceneryById.get(chosen.key.slice(8))
  return original?sceneryPosition(original,layout):undefined
 }
 return objects.find(object=>objectKey(object)===chosen.key)
}
const selectedRoad=()=>{const chosen=selection;return chosen?.type==='road'?layout.roads.find(road=>road.id===chosen.id):undefined}
const selectedBase=()=>selection?.type==='base'?baseRoadOf(selection.key):undefined
const selectedRiver=()=>selection?.type==='river'
// Points of whatever road is selected or being drawn, in editing terms, and whether it is a loop.
function editedPoints():[number,number][]|undefined{
 if(draftingRoad)return draftingRoad.points
 if(selectedRiver())return riverHandles(layout)
 const road=selectedRoad();if(road)return road.points
 const base=selectedBase();if(base&&!layout.baseRoads[base.key]?.removed)return layout.baseRoads[base.key]?.points??base.points
}
const editedClosed=()=>!!(draftingRoad?.closed??selectedRoad()?.closed??selectedBase()?.closed)
const pointLimit=()=>selectedBase()?.closed?120:40

// ---- History: every finished change can be undone ----
let committed=JSON.stringify(layout)
const undoStack:string[]=[],redoStack:string[]=[]
function commit(message:string){
 // Kept in the file's own form (key order too), so comparing with what is applied is exact.
 try{layout=readLayout(layout,halfSize)}catch{}
 rebuild()
 const now=JSON.stringify(layout)
 if(now!==committed){undoStack.push(committed);if(undoStack.length>200)undoStack.shift();redoStack.length=0;committed=now}
 saveDraft();status.textContent=message;refresh();scheduleApply()
}
function travel(from:string[],to:string[],message:string){
 const state=from.pop()
 if(!state)return
 to.push(JSON.stringify(layout));layout=JSON.parse(state);committed=state
 box=undefined;rebuild();activePoint=-1
 if(selection?.type==='object'&&!selectedObject()||selection?.type==='road'&&!selectedRoad()||selection?.type==='base'&&!selectedBase())selection=undefined
 saveDraft();status.textContent=message;refresh();scheduleApply()
}
const undo=()=>travel(undoStack,redoStack,'되돌렸어요.')
const redo=()=>travel(redoStack,undoStack,'다시 했어요.')
function saveDraft(){try{localStorage.setItem(storageKey,JSON.stringify({file:appliedText,layout}))}catch{status.textContent='브라우저 임시 저장 공간을 사용할 수 없어요.'}}

// ---- Applying to the game ----
let applyTimer=0,applying=false,applyAgain=false
function setApplyState(state:'applied'|'pending'|'applying'|'error',text?:string){
 applyState.dataset.state=state
 applyState.textContent=text??{applied:'게임에 적용됨',pending:'적용 대기',applying:'적용 중…',error:'적용 실패'}[state]
}
function scheduleApply(){
 clearTimeout(applyTimer)
 const pending=JSON.stringify(layout)!==appliedText
 if(!pending){if(!applying)setApplyState('applied');return}
 setApplyState(applying?'applying':'pending')
 if(autoApply.checked&&!draftingRoad&&!dragging())applyTimer=window.setTimeout(()=>void apply(),1200)
}
async function apply(){
 clearTimeout(applyTimer)
 if(applying){applyAgain=true;return}
 let contents:Layout
 try{contents=readLayout(layout,halfSize)}catch(error){setApplyState('error');status.textContent=error instanceof Error?error.message:'배치를 확인해 주세요.';return}
 const text=JSON.stringify(contents)
 if(text===appliedText){setApplyState('applied');return}
 applying=true;applyButton.disabled=true;setApplyState('applying')
 try{
  const response=await fetch('/__map-layout',{method:'POST',headers:{'content-type':'application/json','x-map-editor':'1'},body:text})
  const result=await response.json().catch(()=>({}))
  if(!response.ok)throw new Error(result.error??(response.status===404?'맵편집기.cmd로 연 편집기에서만 바로 적용할 수 있어요. "다른 이름으로 저장"을 쓰세요.':'적용하지 못했어요.'))
  applied=contents;appliedText=text;rebuildApplied();saveDraft()
  setApplyState(JSON.stringify(layout)===appliedText?'applied':'pending')
 }catch(error){
  setApplyState('error');status.textContent=error instanceof Error?error.message:'적용하지 못했어요.'
 }finally{
  applying=false;applyButton.disabled=false
  if(applyAgain){applyAgain=false;scheduleApply()}
 }
 refresh()
}
// The file changed some other way (git, by hand, another editor tab): taken in if nothing here is waiting.
import.meta.hot?.on('map-layout:applied',async()=>{
 let text:string
 try{text=JSON.stringify(readLayout(await (await fetch('/__map-layout',{cache:'no-store'})).json(),halfSize))}catch{return}
 if(text===appliedText||applying)return
 if(JSON.stringify(layout)!==appliedText){status.textContent='배치 파일이 편집기 밖에서 바뀌었어요. 지금 편집을 적용하면 그 내용을 덮어써요.';return}
 applied=JSON.parse(text);appliedText=text;layout=JSON.parse(text);committed=text
 rebuild();rebuildApplied();selection=undefined;activePoint=-1;saveDraft()
 status.textContent='배치 파일이 바뀌어서 다시 읽었어요.';refresh();scheduleApply()
})
const removedPanel=get<HTMLDetailsElement>('removed-panel')
const previewAll=()=>removedPanel.open&&showRemoved.checked
function endPreview(){
 const base=selectedBase()
 if(base&&layout.baseRoads[base.key]?.removed)selection=undefined
 hover=undefined;refresh()
}
showRemoved.onchange=endPreview
removedPanel.ontoggle=()=>{if(!removedPanel.open)endPreview();else refresh()}
function resetRoad(base:BaseRoad){
 const removed=layout.baseRoads[base.key]?.removed
 delete layout.baseRoads[base.key];activePoint=-1
 commit(withObjectParticle(base.name??roadNames[base.kind])+(removed?' 복구했어요.':' 원래대로 돌렸어요.'))
}
let removedSignature=''
function showRemovedRoads(){
 const removed=liveRoads.filter(road=>layout.baseRoads[road.key]?.removed)
 const selected=removed.find(road=>selection?.type==='base'&&selection.key===road.key)
 get('map-state').hidden=!selected&&!(removed.length&&previewAll())
 get('road-reset').textContent=selected?'도로 복구':'원래대로'
 const signature=JSON.stringify(removed.map(({key,points})=>[key,points[0],points.at(-1)]))
 const list=get('removed-list')
 if(signature!==removedSignature){
  removedSignature=signature
  get('removed-count').textContent=String(removed.length)
  showRemoved.disabled=!removed.length
  list.replaceChildren()
  if(!removed.length)list.textContent='삭제한 기본 도로가 없어요.'
  for(const {key,name,kind,points} of removed){
   const row=document.createElement('div'),go=document.createElement('button'),restore=document.createElement('button')
   const coords=document.createElement('small'),pos=([x,z]:number[])=>Math.round(x)+', '+Math.round(z)
   coords.textContent=pos(points[0])+' → '+pos(points.at(-1)!)
   go.textContent=name??roadNames[kind];go.append(coords);go.dataset.key=key
   go.title='지도에서 위치 보기'
   go.onclick=()=>{
    chooseTool(undefined)
    const road=baseRoadOf(key)!
    const xs=road.points.map(p=>p[0]),zs=road.points.map(p=>p[1])
    const x=Math.min(...xs),z=Math.min(...zs),w=Math.max(...xs)-x,d=Math.max(...zs)-z
    center={x:x+w/2,z:z+d/2};scale=Math.min(9,width/(w+road.width+8),height/(d+road.width+8))*.78
    selection={type:'base',key};activePoint=-1;hover=undefined;keepView();refresh()
   }
   restore.textContent='복구';restore.onclick=()=>resetRoad(baseRoadOf(key)!)
   row.append(go,restore);list.append(row)
  }
 }
 list.querySelectorAll<HTMLButtonElement>('[data-key]').forEach(button=>{
  const value=String(button.dataset.key===selected?.key)
  if(button.getAttribute('aria-pressed')!==value)button.setAttribute('aria-pressed',value)
 })
}
autoApply.onchange=()=>{try{localStorage.setItem(autoKey,autoApply.checked?'1':'0')}catch{};scheduleApply()}
applyButton.onclick=()=>{if(draftingRoad)finishRoad();void apply()}

// ---- Editable road surfaces and the lines a new road point can join ----
let joinLines:{owner:string;points:number[][];width:number}[]=[]
let roadPreview:ReturnType<typeof roadSurfaces>
const roadShape=(road:BaseRoad|undefined,from:Layout)=>{const spec=road&&roadSpec(road,from);return spec&&road?{spec,ribbons:ribbonsOf(road,spec,from)}:undefined}
function roadsChanged(){
 const edited=liveRoads.flatMap(road=>(roadShape(road,layout)?.ribbons??[]).map(ribbon=>({owner:'base:'+road.key,ribbon})))
 const added=layout.roads.map(road=>({owner:'road:'+road.id,ribbon:{...road,color:roadTypes[road.kind],points:roadPath(road.points,road.curve,1,road.closed)}}))
 const ordered=[...edited,...added].reverse().sort((a,b)=>compareSurfaces(a.ribbon,b.ribbon))
 roadPreview=roadSurfaces(ordered.map(({ribbon})=>ribbon))
 joinLines=[
  ...[...added,...edited].map(({owner,ribbon})=>({owner,points:ribbon.points,width:ribbon.width})),
 ]
}
const joinObjects=get<HTMLInputElement>('join-objects')
function ports(o:MapObject){
 const entry=entrance(o.kind,dimensions(o.kind)[1])
 if(!entry)return []
 const result=[atFront(o,o.yaw,entry)]
 if(o.kind==='home')result.push({x:o.x+parkingOffset,z:o.z+parkingSpace.d})
 return result
}
function alignObject(o:MapObject,p:Point,free:boolean){
 snapMark=undefined
 if(free||!joinObjects.checked)return rounded(p)
 let best=Math.min(3,Math.max(.55,14/scale)),out=rounded(p)
 for(const port of ports({...o,...p})){
  const consider=(x:number,z:number,bonus=0)=>{
   const d=Math.hypot(x-port.x,z-port.z)-bonus
   if(d>=best)return
   best=d;out={x:+(p.x+x-port.x).toFixed(2),z:+(p.z+z-port.z).toFixed(2)};snapMark={x,z}
  }
  for(const line of joinLines){
   if(/^base:(villa|estate-|mansion-|hall-)/.test(line.owner))continue
   const end=line.points.at(-1)!
   consider(line.points[0][0],line.points[0][1],.35);consider(end[0],end[1],.35)
   const q=nearestOnLines(port.x,port.z,[line.points])
   if(!q)continue
   const dx=q[0]-port.x,dz=q[1]-port.z,len=Math.hypot(dx,dz)
   if(len>.01&&(dx*Math.sin(o.yaw)+dz*Math.cos(o.yaw))/len>.82){
    const t=(line.width/2-.08)/len
    consider(q[0]-dx*t,q[1]-dz*t)
   }
  }
 }
 return out
}
// Where a road point at (sx,sy) joins another road: one of its ends, else the nearest point on it.
function joinAt(sx:number,sy:number,own?:string):Point|undefined{
 const position=world(sx,sy)
 let best:Point|undefined,bestGap=snapReach
 if(joinObjects.checked){
  for(const object of objects){
   const candidates=ports(object),r=roundSize[object.kind]
   if(r&&!['pond','starlightLake','reedsLake','eastSpring','forestSpring'].includes(object.kind)){
    const a=Math.atan2(position.z-object.z,position.x-object.x)
    candidates.push({x:object.x+Math.cos(a)*(r-.65),z:object.z+Math.sin(a)*(r-.65)})
   }
   for(const p of candidates){
    const gap=Math.hypot(p.x-position.x,p.z-position.z)*scale
    if(gap<bestGap&&gap<4*scale){best=p;bestGap=gap}
   }
  }
  if(best)return best
 }
 const ends=[...layout.roads.filter(road=>'road:'+road.id!==own&&!road.closed).flatMap(road=>[road.points[0],road.points.at(-1)!]),
  ...liveRoads.filter(road=>'base:'+road.key!==own&&!road.closed&&!layout.baseRoads[road.key]?.removed).flatMap(road=>{const points=layout.baseRoads[road.key]?.points??road.points;return [points[0],points.at(-1)!]})]
 for(const [x,z] of ends){const [px,py]=screen(x,z),gap=Math.hypot(px-sx,py-sy);if(gap<bestGap+4){bestGap=gap-4;best={x,z}}}
 if(best)return best
 for(const line of joinLines){
  if(line.owner===own)continue
  const point=nearestOnLines(position.x,position.z,[line.points])
  if(!point)continue
  const [px,py]=screen(point[0],point[1]),gap=Math.hypot(px-sx,py-sy)
  if(gap<bestGap){bestGap=gap;best={x:point[0],z:point[1]}}
 }
 return best
}

// ---- Drawing the map ----
function world(x:number,y:number){return {x:center.x+(x-width/2)/scale,z:center.z+(y-height/2)/scale}}
function screen(x:number,z:number){return [(x-center.x)*scale+width/2,(z-center.z)*scale+height/2] as const}
const clampPosition=(x:number,z:number)=>clampMapPoint(x,z,6.02)
function line(points:readonly (readonly number[])[],lineWidth:number,color:string){
 if(points.length<2)return
 ctx.beginPath()
 for(const [index,[x,z]] of points.entries()){const p=screen(x,z);if(index===0)ctx.moveTo(...p);else ctx.lineTo(...p)}
 ctx.lineWidth=Math.max(1,lineWidth*scale);ctx.strokeStyle=color;ctx.stroke()
}
// Preview the pavement, edging and lane markings while drawing a road.
function styledRoad(points:number[][],roadWidth:number,kind:string|undefined,color:string,lanes?:number){
 if(kind==='asphalt'){
  line(points,roadWidth,'#4b4d51')
  if(roadWidth*scale<6)return
  if(points.length<2)return
  const surface=roadSurfaces([{points,width:roadWidth,color,kind}]).surfaces[0]
  for(const mark of asphaltMarkings(lanes)){
   ctx.setLineDash(mark.dashed?[3.2*scale,2.8*scale]:[])
   line(offsetEdge(surface,mark.offset),mark.width,mark.color)
  }
  ctx.setLineDash([])
 }else if(kind==='trail'){line(points,roadWidth+.76,'#8f7a55');line(points,roadWidth,color)}
 else{line(points,roadWidth,'#cdb995');line(points,roadWidth*.86,color)}
}
function paintRoads(min:Point,max:Point){
 if(!roadPreview)return
 const {surfaces,covers}=roadPreview,thresholds=objects.flatMap(ports)
 for(const [index,surface] of surfaces.entries()){
  const {road}=surface
  if(!road.points.some(([x,z])=>x>=min.x-20&&x<=max.x+20&&z>=min.z-20&&z<=max.z+20))continue
  const upper=offsetEdge(surface,1),lower=offsetEdge(surface,-1)
  ctx.beginPath()
  for(const [i,[x,z]] of [...upper,...lower.reverse()].entries()){
   if(i===0)ctx.moveTo(...screen(x,z));else ctx.lineTo(...screen(x,z))
  }
  ctx.closePath();ctx.fillStyle=road.kind==='asphalt'?'#545b60':road.color;ctx.fill()
  if(road.width*scale<4)continue
  const flush=[road.points[0],road.points.at(-1)!].map(([x,z])=>thresholds.some(p=>Math.abs(p.x-x)<.08&&Math.abs(p.z-z)<.08))
  const marking=(points:number[][],color:string,w:number,dashed=false)=>{
   ctx.beginPath()
   for(let i=1;i<points.length;i++){
    if(flush[0]&&i<=2||flush[1]&&i>=points.length-2||dashed&&!inRoadDash(surface,i)||joinsRoad(points,i,index,covers))continue
    const [ax,az]=points[i-1],[bx,bz]=points[i]
    ctx.moveTo(...screen(ax,az));ctx.lineTo(...screen(bx,bz))
   }
   ctx.lineWidth=Math.max(.75,w*scale);ctx.strokeStyle=color;ctx.stroke()
  }
  ctx.save();ctx.lineCap='butt'
  if(road.kind==='asphalt')for(const mark of asphaltMarkings(road.lanes))marking(offsetEdge(surface,mark.offset),mark.color,mark.width,mark.dashed)
  else if(road.kind!=='trail')for(const side of [-1,1])marking(offsetEdge(surface,.905*side),'#cdb995',.3)
  ctx.restore()
 }
}
const routeOf=(road:RoadPlacement,extra?:Point)=>roadPath(extra?[...road.points,[extra.x,extra.z]]:road.points,road.curve,Math.max(.5,8/scale),road.closed)
function handles(points:readonly (readonly number[])[],anchored=false){
 for(const [i,[x,z]] of points.entries()){
  const end=i===0||i===points.length-1
  const active=i===activePoint&&!draftingRoad
  ctx.beginPath();ctx.arc(...screen(x,z),active?7:end?6:5,0,2*Math.PI)
  ctx.fillStyle=anchored&&end?'#84d4e1':active?'#ff9d5c':'#fff1b1';ctx.fill();ctx.lineWidth=1.5;ctx.strokeStyle='#5b4a1f';ctx.stroke()
 }
}
function paintMeadow(min:Point,max:Point){
 if(scale<.8)return
 for(const {x,z,kind,i} of plants){
  if(x<min.x-2||x>max.x+2||z<min.z-2||z>max.z+2)continue
  const [u,v]=screen(x,z)
  if(kind==='flowers'){
   if(scale<2)continue
   for(let k=0;k<3;k++){
    const a=k*2.3+i
    disc(u+Math.cos(a)*.2*scale,v+Math.sin(a)*.2*scale,Math.max(.65,.095*scale),['#ffc868','#fff0d4','#f4979d','#dac0ea'][(i+k)%4])
   }
  }
 }
}
function disc(x:number,y:number,r:number,color:string){
 ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fill()
}
function paintBush(x:number,y:number,r:number){
 disc(x,y,r*1.1,'#5f8f52')
 disc(x+.6*r,y+.32*r,r*.8,'#7fae64')
}
const spanOf=(kind:Kind)=>assetSpan[kind]??(landmark(kind)?landmarkTypes[kind].half:4)
function drawLook(object:MapObject,x:number,z:number){
 const icon=jungleIcons[object.kind]
 if(icon){
  const r=Math.max(7,(roundSize[object.kind]??1)*scale)
  ctx.save()
  disc(x,z,r+1,'#fff8db');disc(x,z,r,icon.color)
  ctx.fillStyle='#fff8db';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`bold ${Math.max(11,r*1.15)}px system-ui`
  ctx.fillText(icon.symbol,x,z+.4);ctx.restore();return
 }
 if(object.source==='npcs'){
  const radius=Math.max(5,.72*scale)
  ctx.save();ctx.translate(x,z);ctx.scale(radius,radius)
  disc(0,0,1.05,'#273b3f');disc(0,0,.93,object.kind==='bell'?'#d64238':'#80538f')
  disc(0,.08,.71,'#ffe58a');disc(-.26,0,.115,'#392d26');disc(.26,0,.115,'#392d26')
  ctx.scale(1,.54);disc(0,.56,.32,'#ec8426');ctx.restore();return
 }
 const kind=object.kind,sprite=asset((kind==='house'||kind==='home'?'house'+(object.style??0):kind)+'-top'),span=spanOf(kind)*scale
 ctx.save();ctx.translate(x,z);ctx.rotate(-object.yaw)
 if(kind==='apartmentB'&&!sprite){
  ctx.save();ctx.scale(scale,scale)
  ctx.fillStyle='#345655';ctx.fillRect(-24,-15,48,30)
  ctx.fillStyle='#baa990';ctx.fillRect(-22,-14,44,28)
  ctx.fillStyle='#e8d9b9';ctx.fillRect(-6,-13,12,7)
  ctx.fillStyle='#28514e';ctx.fillRect(-5,14,10,4)
  for(const s of [-1,1]){ctx.fillStyle='#e5dfd5';ctx.fillRect(s*16-3,14,6,2)}
  ctx.restore()
 }
 if(kind==='fountain'){disc(0,0,5.6*scale,'#d4b792');disc(0,0,5.35*scale,'#f0dbb6')}
 if(kind==='pond')disc(0,0,(pond.r+.7)*scale,'#c6ae83')
 if(kind==='home'){
  const x=parkingOffset*scale,w=parkingSpace.w*scale,d=parkingSpace.d*scale
  ctx.fillStyle='#5f6368';ctx.fillRect(x-w,-d,w*2,d*2)
  ctx.beginPath();ctx.moveTo(x-w,d);ctx.lineTo(x-w,-d);ctx.lineTo(x+w,-d);ctx.lineTo(x+w,d)
  ctx.strokeStyle='#f0ede4';ctx.lineWidth=Math.max(1,.11*scale);ctx.stroke()
  if(scale>=3){ctx.fillStyle='#fff';ctx.textAlign='center';ctx.font='bold '+Math.max(8,scale)+'px system-ui';ctx.fillText('P',x,.3*scale)}
 }
 if(kind==='grass')for(let i=0;i<9;i++)disc(Math.cos(i*2.4)*.32*scale,Math.sin(i*2.4)*.32*scale,.16*scale,i%2?'#679847':'#85b951')
 if(kind==='bush')paintBush(0,0,.65*scale)
 if(sprite)ctx.drawImage(sprite,-span,-span,span*2,span*2)
 ctx.restore()
}
// Drawing waits for the next frame, so many changes in one frame paint once.
let frameAsked=false
function draw(){if(!frameAsked){frameAsked=true;requestAnimationFrame(()=>{frameAsked=false;paint()})}}
function paint(){
 ctx.setTransform(pixelRatio,0,0,pixelRatio,0,0)
 ctx.fillStyle='#20342a';ctx.fillRect(0,0,width,height)
 const [left,top]=screen(-halfSize,-halfSize),[right,bottom]=screen(halfSize,halfSize)
 ctx.save();ctx.beginPath();ctx.arc(...screen(0,0),halfSize*scale,0,2*Math.PI);ctx.clip()
 ctx.fillStyle='#a9b873';ctx.fillRect(left,top,right-left,bottom-top)
 const picture=asset('basemap')
 if(picture){
  // Only the part in view is drawn from the (large) picture.
  const min=world(0,0),max=world(width,height),size=picture.width,unit=size/(2*halfSize)
  const x0=Math.max(-halfSize,min.x),z0=Math.max(-halfSize,min.z),x1=Math.min(halfSize,max.x),z1=Math.min(halfSize,max.z)
  if(x1>x0&&z1>z0){
   const [dx,dy]=screen(x0,z0),[dx1,dy1]=screen(x1,z1)
   ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality=scale<unit*2?'high':'low'
   ctx.drawImage(picture,(x0+halfSize)*unit,(z0+halfSize)*unit,(x1-x0)*unit,(z1-z0)*unit,dx,dy,dx1-dx,dy1-dy)
  }
 }
 ctx.lineJoin='round';ctx.lineCap='round'
 const currentWater=visibleWaters(layout),nextRiver=currentWater.river
 const bridgeEnds=(b:typeof currentWater.bridges[number])=>[-1,1].map(side=>[b.x+side*Math.sin(b.yaw)*b.length/2,b.z+side*Math.cos(b.yaw)*b.length/2])
 const min=world(0,0),max=world(width,height)
 ctx.imageSmoothingQuality='low'
 for(const [i,patch] of terrainRegions.entries()){
  if(!i)continue // water park deck is part of the fixed terrain
  const at=landmarkAt('camp',layout),base=landmarkAt('camp')
  const x=patch.x+(at&&base?at.x-base.x:0),z=patch.z+(at&&base?at.z-base.z:0)
  ctx.fillStyle=patch.color;ctx.beginPath()
  for(let k=0;k<64;k++){
   const a=k*Math.PI/32,r=patch.r*(1+.07*Math.sin(a*3+i)+.045*Math.cos(a*7+i))
   ctx.lineTo(...screen(x+Math.cos(a)*r,z-Math.sin(a)*r*.86))
  }
  ctx.fill()
 }
 paintMeadow(min,max)
 for(const lake of currentWater.lakes)disc(...screen(lake.x,lake.z),(lake.r+lakeBank)*scale,'#c6ae83')
 line(nextRiver.points,nextRiver.width+nextRiver.bank*2,'#c6ae83')
 const step=scale>3?10:scale>1?25:100
 ctx.strokeStyle='#ffffff14';ctx.lineWidth=1;ctx.beginPath()
 for(let x=Math.ceil(min.x/step)*step;x<max.x;x+=step){const [sx]=screen(x,0);ctx.moveTo(sx,0);ctx.lineTo(sx,height)}
 for(let z=Math.ceil(min.z/step)*step;z<max.z;z+=step){const [,sz]=screen(0,z);ctx.moveTo(0,sz);ctx.lineTo(width,sz)}
 ctx.stroke()
 const glow=(points:readonly (readonly number[])[],_roadWidth:number,strong:boolean)=>line(points,strong?.36:.2,strong?'#ffe296':'#ffffff90')
 const same=(a:Selection|undefined,b:Selection)=>!!a&&a.type===b.type&&('key'in a?a.key:'id'in a?a.id:'')===('key'in b?b.key:'id'in b?b.id:'')
 const highlighted=(choice:Selection)=>same(selection,choice)?2:same(hover,choice)?1:0
 paintRoads(min,max)
 // 편집기의 배경 그림이 오래됐어도 고정 도로와 지하 진입로를 같은 좌표에 그린다.
 if(inDistrict((min.x+max.x)/2,(min.z+max.z)/2,Math.max(max.x-min.x,max.z-min.z)/2+60)){
  ctx.save()
  for(const r of districtRoads)styledRoad(r.points,r.width,r.kind,r.color,r.lanes)
  const {x,z}=centralPark
  for(const [u,v] of parkTrees)disc(...screen(x+u,z+v),2.3*scale,'#568454')
  line([[x,z-99],[x,z-44]],6,'#e3d0ad');line([[x,z+44],[x,z+137]],6,'#e3d0ad')
  for(const [dz,span] of [[-82,105],[92,109],[137,84]])line([[x-span,z+dz],[x+span,z+dz]],4,'#dec59e')
  for(const [u,v] of courts){
   disc(...screen(x+u,z+v),11*scale,'#5bb4aa')
   disc(...screen(x+u,z+v),9.8*scale,'#f6c582')
   for(const [a,b] of [[-7,0],[6,-6],[5,1]])disc(...screen(x+u+a,z+v+b),2*scale,'#d96849')
  }
  disc(...screen(x,z),10*scale,'#f4d7a1')
  ctx.font='bold 12px system-ui';ctx.textAlign='center';ctx.textBaseline='middle'
  for(const g of garages.filter(g=>g.side)){
   const a=rampPoint(g,0),b=rampPoint(g,rampLength)
   line([[a.x,a.z],[b.x,b.z]],9,'#405468')
   if(scale>=.65){ctx.fillStyle='white';ctx.fillText('P ↓',...screen((a.x+b.x)/2,a.z))}
  }
  for(const h of [...allHalls,...allShops].filter(h=>inDistrict(h.x,h.z))){
   const [sx,sy]=screen(h.x,h.z)
   ctx.fillStyle=colors[h.kind]??'#bb9065';ctx.fillRect(sx-scale*5,sy-scale*5,scale*10,scale*10)
   if(scale>1){ctx.fillStyle='#272727';ctx.fillText(shopLabels.get(h.kind)??h.kind,sx,sy)}
  }
  ctx.restore()
 }
 for(const lake of currentWater.lakes)disc(...screen(lake.x,lake.z),lake.r*scale,'#579ca3')
 line(nextRiver.points,nextRiver.width,'#579ca3')
 ctx.lineCap='butt'
 for(const bridge of currentWater.bridges){
  line(bridgeEnds(bridge),bridge.width,'#795837')
  line(bridgeEnds(bridge),bridge.width-.46,'#c69c6e')
 }
 ctx.lineCap='round'
 const riverHighlight=highlighted({type:'river'})
 if(riverHighlight)glow(nextRiver.points,nextRiver.width,riverHighlight===2)
 for(const road of liveRoads){
  const mark=highlighted({type:'base',key:road.key})
  if(!mark)continue
  const shape=roadShape(road,layout)
  if(!shape)continue
  for(const ribbon of shape.ribbons)glow(ribbon.points,ribbon.width,mark===2)
 }
 for(const road of layout.roads){
  const mark=highlighted({type:'road',id:road.id})
  if(mark)glow(routeOf(road),road.width,mark===2)
 }
 if(draftingRoad){
  const road=draftingRoad
  if(roadCursor&&road.points.length){ctx.globalAlpha=.6;styledRoad(routeOf(road,roadCursor),road.width,road.kind,roadTypes[road.kind],road.lanes);ctx.globalAlpha=1}
  styledRoad(routeOf(road),road.width,road.kind,roadTypes[road.kind],road.lanes)
 }
 if(placing==='loop'&&loopCenter&&roadCursor){
  const r=Math.hypot(roadCursor.x-loopCenter.x,roadCursor.z-loopCenter.z)
  ctx.globalAlpha=.6;styledRoad(loopPoints(loopCenter,r,true),3.4,'paved',roadTypes.paved);ctx.globalAlpha=1
 }
 const labels:{text:string;x:number;y:number}[]=[]
 if(showNames.checked&&scale>=.6)for(const region of regions){
  const [x,y]=screen(region.x,region.z)
  if(!shopLabelNames.has(region.label)&&!landmarkLabels.has(region.label))labels.push({text:region.label,x,y})
 }
 const chosen=selectedObject(),hovered=hover?.type==='object'?hover.key:undefined
 for(const object of objects){
  const [x,z]=screen(object.x,object.z),[w,d]=dimensions(object.kind)
  const margin=spanOf(object.kind)*scale*1.42
  if(x<-margin||x>width+margin||z<-margin||z>height+margin)continue
  const a=Math.max(3,w*scale),b=Math.max(3,d*scale),pending=pendingObject(object)
  drawLook(object,x,z)
  const active=object===chosen,over=objectKey(object)===hovered
  if(active||over||pending){
   ctx.save();ctx.translate(x,z);ctx.rotate(-object.yaw)
   if(pending&&!active&&!over)ctx.setLineDash([4,3])
   ctx.beginPath()
   if(roundSize[object.kind])ctx.arc(0,0,a+2,0,2*Math.PI)
   else if(object.kind==='home')ctx.rect(-a-2,-parkingSpace.d*scale-2,a+(parkingOffset+parkingSpace.w)*scale+4,parkingSpace.d*2*scale+4)
   else ctx.rect(-a-2,-b-2,2*a+4,2*b+4)
   ctx.strokeStyle=active?'#fff4b9':over?'#ffffffc0':'#f0c35f';ctx.lineWidth=active?2:1.5;ctx.stroke()
   if(active&&canTurn(object.kind)){
    ctx.fillStyle='#fff4b9';ctx.beginPath();ctx.moveTo(0,b+9);ctx.lineTo(-4,b+3);ctx.lineTo(4,b+3);ctx.fill()
   }
   ctx.restore()
  }
  if(showNames.checked&&(jungleIcons[object.kind]?scale>=.6:
   scale>=1.5&&(object.source==='npcs'||shopType(object.kind)||object.kind==='villa'||object.kind==='apartmentA'||object.kind==='apartmentB'||object.kind==='mansion'||landmark(object.kind))))
   labels[active?'unshift':'push']({text:fullName(object),x,y:z+Math.min(b,spanOf(object.kind)*scale)+12})
 }
 paintScenery(min,max,chosen,hovered)
 for(const road of liveRoads){
  if(!layout.baseRoads[road.key]?.removed)continue
  const mark=highlighted({type:'base',key:road.key})
  if(!mark&&!previewAll())continue
  for(const {points} of baseLines(road)){
   line(points,road.width,mark?'#d9372550':'#cf362025')
   ctx.setLineDash([9,7]);line(points,(mark?4:2)/scale,mark?'#bf2215':'#d54234');ctx.setLineDash([])
  }
 }
 ctx.font='600 12px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=3
 const placed:{x:number;y:number;w:number}[]=[]
 for(const label of labels){
  const {text,x,y}=label
  if(x<0||x>width||y<0||y>height)continue
  const w=ctx.measureText(text).width/2+4
  if(placed.some(other=>Math.abs(y-other.y)<16&&Math.abs(x-other.x)<w+other.w))continue
  placed.push({x,y,w});ctx.strokeStyle='#ffffefdc';ctx.strokeText(text,x,y);ctx.fillStyle='#20352b';ctx.fillText(text,x,y)
 }
 const points=editedPoints()
 if(points)handles(points,selectedRiver())
 if(placing&&!roadType(placing)&&placing!=='loop'&&placementCursor){
  const point=placePosition(...placementCursor,freePlacement)
  ctx.globalAlpha=.74;drawLook(placementFor(placing,point,''),...screen(point.x,point.z));ctx.globalAlpha=1
 }
 paintBox()
 if(snapMark){const [x,z]=screen(snapMark.x,snapMark.z);ctx.beginPath();ctx.arc(x,z,9,0,2*Math.PI);ctx.lineWidth=2.5;ctx.strokeStyle='#6fe3ff';ctx.stroke()}
 ctx.restore()
}
function paintScenery(min:Point,max:Point,chosen:MapObject|undefined,hovered:string|undefined){
 const show=editScenery.checked&&scale>=1.5
 const items=nearbyScenery({x:min.x-5,z:min.z-5},{x:max.x+5,z:max.z+5})
 for(const object of items){
  const active=chosen?.source==='scenery'&&chosen.id===object.id,over=hovered===objectKey(object)
  if(scale<.8&&!active&&(object.sprite==='bush'||object.sprite==='pebble'))continue
  const [x,z]=screen(object.x,object.z),name=object.sprite??object.kind
  const span=(object.radius?object.radius*1.1:name==='palm'||name==='broadleaf'?4:2)*scale
  const sprite=asset(name+'-top')
  if(sprite){
   if(object.yaw){ctx.save();ctx.translate(x,z);ctx.rotate(-object.yaw);ctx.drawImage(sprite,-span,-span,span*2,span*2);ctx.restore()}
   else ctx.drawImage(sprite,x-span,z-span,span*2,span*2)
  }else if(name==='bush')paintBush(x,z,span/1.1)
  else if(name==='pebble')disc(x,z,span/1.1,'#a9a59a')
  if(!show&&!active)continue
  ctx.save();ctx.translate(x,z);ctx.rotate(-object.yaw)
  ctx.beginPath()
  const rect=object.kind==='bench'?dimensions(object.kind):undefined
  if(rect)ctx.rect(-rect[0]*scale,-rect[1]*scale,rect[0]*2*scale,rect[1]*2*scale)
  else ctx.arc(0,0,Math.max(3,(object.radius??(object.kind==='tree'?1.65:.85))*scale),0,2*Math.PI)
  ctx.strokeStyle=active?'#fff1a5':over?'#fff4da':'#f4f6de60';ctx.lineWidth=active?2:1;ctx.stroke()
  ctx.restore()
 }
}
const showNames=get<HTMLInputElement>('show-names')
showNames.onchange=draw
editScenery.onchange=()=>{if(!editScenery.checked&&selectedObject()?.source==='scenery')selection=undefined;refresh()}
function refresh(){showSelection();draw()}

// ---- Side panel ----
function showSelection(){
 showRemovedRoads()
 const object=selectedObject(),road=draftingRoad??selectedRoad(),base=selectedBase(),waterway=selectedRiver()
 const removed=!!base&&!!layout.baseRoads[base.key]?.removed
 get('undo').toggleAttribute('disabled',!undoStack.length);get('redo').toggleAttribute('disabled',!redoStack.length)
 get('road-properties').hidden=!road&&!base&&!waterway
 form.hidden=!object
 get('selection-empty').hidden=!!(object||road||base||waterway||placing==='loop')
 get('road-layer-row').hidden=waterway||removed
 get('road-width-row').hidden=removed
 get('road-lanes-row').hidden=true
 get('road-width-label').textContent=waterway?'물길 폭':'도로 폭'
 if(waterway){
  get('road-name').textContent=riverName
  roadWidth.min=String(riverWidth.min);roadWidth.max=String(riverWidth.max);roadWidth.value=String(layout.river?.width??riverWidth.default)
  roadWidth.disabled=false
  for(const id of ['road-kind-row','road-curve-row','road-closed-row','road-finish','road-undo','road-delete'])get(id).hidden=true
  get('road-reset').hidden=!layout.river
  get('road-help').textContent='가운데 점은 끌어서 옮기고, 물길을 더블클릭하면 점을 추가해요. Delete 또는 우클릭으로 점을 지워요. 양 끝은 호수를 따라갑니다.'
 }
 if(road||base){
  const kinds:string[]=road?Object.keys(roadTypes):[...baseRoadKinds]
  roadKind.replaceChildren(...kinds.map(kind=>new Option(roadNames[kind as RoadType],kind)))
  const asphalt=base?roadShape(base,layout)?.ribbons.find(ribbon=>ribbon.kind==='asphalt'):road?.kind==='asphalt'?road:undefined
  roadWidth.max=String(asphalt?maxAsphaltWidth:14);roadWidth.min=String(base?.key==='plaza-ring'?8:2)
  get('road-lanes-row').hidden=removed||!asphalt
  roadLanes.value=String(asphalt?.lanes??1)
  if(road){
   get('road-name').textContent=draftingRoad?'새 '+roadNames[road.kind]:'추가한 '+roadNames[road.kind]
   roadKind.value=road.kind;roadWidth.value=String(road.width);roadCurve.checked=!!road.curve;roadClosed.checked=!!road.closed
   get('road-help').textContent=draftingRoad?'지도에서 점을 찍거나 누른 채 끌어 그리고 Enter를 누르세요. 다른 길 가까이 찍으면 그 길에 붙어요(Alt: 붙지 않기). Backspace로 마지막 점을 지워요.':'점을 끌어 옮기고, 도로 위를 더블클릭해 점을 넣어요. 점을 누르고 Delete(또는 점 우클릭)로 지워요.'
  }else if(base){
   const spec=roadSpec(base,layout),edit=layout.baseRoads[base.key]
   get('road-name').textContent=(base.name??'기존 도로')+(edit?.removed?' · 삭제됨':edit?' · 수정됨':'')
   roadKind.value=spec?.asphalt?'asphalt':'paved';roadWidth.value=String(asphalt?.width??spec?.width??base.width)
   get('road-help').textContent=edit?.removed?'빨간 점선은 복구할 위치예요. 복구 후에 편집할 수 있어요.':base.key==='plaza-ring'?'점을 끌어 순환도로 모양을 바꿔요. 안쪽 길은 순환도로까지, 바깥 길은 아스팔트로 저절로 이어져요.':
    base.key.startsWith('city-')?'일반 도로처럼 점을 옮기고 폭과 포장을 바꿀 수 있어요.':
    base.key.startsWith('mansion')?'대저택을 옮기면 진입로가 가장 가까운 길까지 저절로 이어져요. 직접 고치면 그 모양을 써요.':
    '광장 순환도로 밖으로 나간 부분은 게임에서 저절로 아스팔트가 돼요. 점 편집은 추가한 도로와 같아요.'
  }
  get('road-curve-row').hidden=get('road-closed-row').hidden=!road
  get('road-kind-row').hidden=removed||base?.key==='plaza-ring'||base?.kind==='trail'
  roadLayer.value=String(road?.layer??(base?layout.baseRoads[base.key]?.layer:0)??0)
  roadKind.disabled=roadWidth.disabled=roadLayer.disabled=!!base&&!!layout.baseRoads[base.key]?.removed
  get<HTMLButtonElement>('road-finish').disabled=!!draftingRoad&&draftingRoad.points.length<2
  get('road-finish').hidden=get('road-undo').hidden=!draftingRoad
  get('road-delete').hidden=!!draftingRoad||!!base&&!!layout.baseRoads[base.key]?.removed
  get('road-reset').hidden=!base||!layout.baseRoads[base.key]
 }
 if(placing==='loop'){get('selection-empty').hidden=false;get('selection-empty').textContent='둘레길: 호수를 클릭하면 호숫가를 한 바퀴 도는 길이 생겨요. 다른 곳은 가운데를 찍고 반지름만큼 떨어진 곳을 찍으세요.'}
 else get('selection-empty').textContent='지도에서 건물·명소·차량·도로·물길을 고르세요.'
 if(!object)return
 const nameInput=get<HTMLInputElement>('property-name')
 get('property-name-row').hidden=!propertyId(object)
 get('listing-realty-row').hidden=!saleId(object)
 nameInput.value=propertyName(object,layout)??''
 nameInput.placeholder=object.kind==='home'?'노을 마을 '+object.number+'번지':fullName(object)
 const seller=get<HTMLSelectElement>('listing-realty')
 seller.replaceChildren(...objects.filter(o=>o.kind==='realty').map(o=>new Option(fullName(o),o.id)))
 seller.value=layout.homeInfo?.[saleId(object)??'']?.realty??'realty'
 get('object-name').textContent=fullName(object)+(object.locked?' · 노을 마을 주택':'')
 xField.value=String(object.x);zField.value=String(object.z)
 yawField.value=String(Math.round(object.yaw/deg))
 get('roof-row').hidden=object.kind!=='house'&&object.kind!=='home'
 get<HTMLSelectElement>('roof-color').value=String(object.style??0)
 const turn=canTurn(object.kind)&&!object.locked
 get('rotation-row').hidden=get('turn-buttons').hidden=!turn
 get('object-note').textContent=object.kind==='home'?'오른쪽 전용 주차칸은 집과 함께 이동해요.':
  landmark(object.kind)?'명소는 옮길 수만 있어요. 옮기면 이어진 길의 끝도 따라가요.':
  object.kind==='mansion'?'옮기면 진입로와 차고 길이 따라오고, 진입로는 가장 가까운 길까지 이어져요. 방향은 바꿀 수 없어요.':
  object.kind==='villa'?'옮기면 현관 길과 주차장 길이 따라와요. 방향은 바꿀 수 없어요.':
  object.kind==='apartmentB'?'8층, 층마다 두 세대 · 지하주차장과 엘리베이터, 옥상 계단':
  object.kind==='apartmentA'?'5층, 층마다 두 세대 · 아래쪽 가운데 현관 하나로 들어가 복도 끝에 엘리베이터와 계단(옥상까지). 엘리베이터가 한 방향으로만 움직여서 돌릴 수 없어요.':
  object.source==='npcs'?'실외 고정 NPC · 끌거나 X와 Z를 입력해 위치를 바꾸세요.':
  object.source==='jungle'?'정글 요소 · 끌거나 X와 Z를 입력해 위치를 바꾸세요. 동물 표식은 출현 지점이에요.':
  object.source==='scenery'?(canDelete(object)?'좌표를 바꾸거나 삭제할 수 있어요.':'원래 자리로 되돌리거나 좌표를 직접 바꿀 수 있어요.'):
  fixedFacing[object.kind]?`${fixedFacing[object.kind]}은 게임 안 방·문·가구가 한 방향으로만 지어져 있어 돌릴 수 없어요.`:''
 xField.disabled=zField.disabled=yawField.disabled=!!object.locked
 reset.disabled=!!object.locked
 reset.textContent=canDelete(object)?'삭제':'원래 자리로'
 restoreSceneryPosition.hidden=object.source==='jungle'?!layout.jungle?.[object.id]:object.source!=='scenery'||!canDelete(object)||!layout.scenery[object.id]
 duplicate.hidden=object.source!=='additions'
}

// ---- Editing ----
function move(object:MapObject,point:Point,yaw=object.yaw,batch=false){
 if(object.source==='scenery'&&!layout.scenery[object.id]&&Object.keys(layout.scenery).length>=512){status.textContent='한 파일에서 소품은 512개까지 옮길 수 있어요.';return}
 const lot=districtLots.find(l=>l.id===object.id)
 const position=lot?lotPosition(lot,point):clampPosition(point.x,point.z)
 object.x=+position.x.toFixed(2);object.z=+position.z.toFixed(2);object.yaw=+(((yaw%(2*Math.PI))+2*Math.PI)%(2*Math.PI)).toFixed(4)
 const {x,z}=object
 if(object.source==='houses')layout.houses[object.id]={x,z,style:object.style}
 else if(object.source==='vehicles')layout.vehicles[object.id]={x,z,yaw:object.yaw}
 else if(object.source==='shops')layout.shops[object.kind as ShopType]={x,z,...(object.yaw?{yaw:object.yaw}:{})}
 else if(object.source==='homes')layout.homes[object.id as HomeId]={x,z}
 else if(object.source==='npcs')(layout.npcs??={})[object.id as FixedNpcId]={x,z}
 else if(object.source==='jungle')(layout.jungle??={})[object.id]={x,z}
 else if(object.source==='landmarks'){
  layout.landmarks[object.id as LandmarkId]={x,z}
  if(object.id==='charity'&&!layout.npcs?.bell)Object.assign(objects.find(o=>o.kind==='bell')!,fixedNpcAt('bell',layout))
 }
 else if(object.source==='scenery')layout.scenery[object.id]={x,z,...(canTurn(object.kind)?{yaw:object.yaw}:{})}
 else{
  const added=layout.additions.find(entry=>entry.id===object.id)!
  Object.assign(added,{x,z})
  if('yaw'in added)added.yaw=object.yaw
  if(added.kind==='house'||added.kind==='home')added.style=object.style
 }
 if(batch)return
 // Paths that belong to it (villas, mansion, halls, landmarks) follow as it moves.
 if(['villa','mansion','apparel','skills'].includes(object.kind)||object.source==='landmarks'||object.source==='shops')rebuildRoads()
 refresh()
}
function turn(degrees:number){
 const object=selectedObject()
 if(!object||object.locked||!canTurn(object.kind))return
 move(object,object,object.yaw+degrees*deg);commit(`${fullName(object)} 방향을 ${Math.round(object.yaw/deg)}°로 바꿨어요.`)
}
let placementCursor:[number,number]|undefined
function placementFor(tool:Exclude<Tool,RoadType|'loop'>,point:Point,id:string){
 const kind=tool
 const style=kind==='house'||kind==='home'?0:undefined
 return {id,...point,kind,style,yaw:0,source:'additions' as const}
}
function nextNumber(kind:'home'|'mansion'|'villa'){
 let n=kind==='home'?11:kind==='villa'?4:2
 while(layout.additions.some(a=>a.kind===kind&&a.number===n))n++
 return n
}
let freePlacement=false
function placePosition(x:number,y:number,free:boolean){
 const p=world(x,y)
 return placing&&!roadType(placing)&&placing!=='loop'?alignObject(placementFor(placing,p,''),p,free):rounded(p)
}
function placeAt(position:Point,keep=false){
 const tool=placing
 if(!tool||roadType(tool)||tool==='loop')return
 if(layout.additions.length>=100){status.textContent='새 물체는 100개까지 놓을 수 있어요.';return}
 if(tool==='villa'&&layout.additions.filter(entry=>entry.kind==='villa').length>=maxVillas-baseVillaSpots.length){status.textContent=`중형주택은 모두 ${maxVillas}채까지 놓을 수 있어요.`;return}
 if((tool==='apartmentA'||tool==='apartmentB')&&layout.additions.filter(entry=>entry.kind==='apartmentA'||entry.kind==='apartmentB').length>=maxApartments){status.textContent=`단독 아파트는 ${maxApartments}동까지 놓을 수 있어요.`;return}
 const {id,x,z,kind,style}=placementFor(tool,position,crypto.randomUUID())
 if(kind==='mansion'&&nextNumber(kind)>maxMansions){status.textContent='대저택은 최대 4채까지 설치할 수 있어요.';return}
 layout.additions.push(kind==='home'||kind==='mansion'?{id,kind,x,z,number:nextNumber(kind),style}:kind==='house'?{id,kind,x,z,style}:kind==='villa'?{id,kind,x,z,number:nextNumber(kind)}:kind==='apartmentA'||kind==='apartmentB'?{id,kind,x,z}:{id,kind,x,z,yaw:0})
 rebuild();selection={type:'object',key:'additions:'+id}
 if(!keep)chooseTool(undefined)
 commit(withObjectParticle(nameFor(kind,style))+' 놓았어요. (Shift를 누른 채 클릭하면 계속 놓아요)')
}
function duplicateSelected(){
 const object=selectedObject()
 if(!object||object.source!=='additions')return
 const original=layout.additions.find(entry=>entry.id===object.id)!
 if((original.kind==='apartmentA'||original.kind==='apartmentB')&&layout.additions.filter(entry=>entry.kind==='apartmentA'||entry.kind==='apartmentB').length>=maxApartments){status.textContent='단독 아파트는 '+maxApartments+'동까지 놓을 수 있어요.';return}
 if(original.kind==='villa'&&layout.additions.filter(entry=>entry.kind==='villa').length>=maxVillas-baseVillaSpots.length){status.textContent=`중형주택은 모두 ${maxVillas}채까지 놓을 수 있어요.`;return}
 if(layout.additions.length>=100){status.textContent='새 물체는 100개까지 놓을 수 있어요.';return}
 const [w]=dimensions(object.kind),id=crypto.randomUUID()
 const copy={...original,id,...clampPosition(original.x+w*2+(original.kind==='home'?5:2),original.z)}
 if(copy.kind==='home'||copy.kind==='mansion'||copy.kind==='villa'){
  copy.number=nextNumber(copy.kind)
  if(copy.kind==='mansion'&&copy.number>maxMansions){status.textContent='대저택은 최대 4채까지 설치할 수 있어요.';return}
 }
 layout.additions.push(copy)
 rebuild();selection={type:'object',key:'additions:'+id};commit(withObjectParticle(fullName(object))+' 복제했어요.')
}
const canDelete=(object:MapObject)=>!districtLots.some(a=>a.id===object.id)&&['additions','houses','vehicles','shops','homes','jungle'].includes(object.source)||
 object.source==='scenery'&&['tree','boulder','bush'].includes(object.kind)
function removeSelected(){
 const object=selectedObject(),road=selectedRoad(),base=selectedBase()
 if(object&&!object.locked){
  if(object.source==='additions')layout.additions=layout.additions.filter(entry=>entry.id!==object.id)
  else if(canDelete(object)){
   if((layout.removed?.length??0)>=512){status.textContent='한 배치 파일에서 기본 물체는 512개까지 삭제할 수 있어요.';return}
   (layout.removed??=[]).push(objectKey(object))
  }
  if(object.kind==='realty'&&object.source==='additions'){
   delete layout.realtyNames?.[object.id]
   for(const info of Object.values(layout.homeInfo??{}))if(info.realty===object.id)delete info.realty
  }
  if(canDelete(object)){
   rebuild();selection=undefined;commit(withObjectParticle(fullName(object))+' 지웠어요.');return
  }
  if(object.source==='shops')delete layout.shops[object.kind as ShopType]
  else if(object.source==='homes')delete layout.homes[object.id as HomeId]
  else if(object.source==='npcs'){delete layout.npcs?.[object.id as FixedNpcId];if(!Object.keys(layout.npcs??{}).length)delete layout.npcs}
  else if(object.source==='landmarks')delete layout.landmarks[object.id as LandmarkId]
  else if(object.source==='scenery')delete layout.scenery[object.id]
  rebuild();if(object.source==='additions')selection=undefined
  commit(object.source==='additions'?withObjectParticle(fullName(object))+' 지웠어요.':withObjectParticle(fullName(object))+' 원래 자리로 돌렸어요.')
 }else if(road){layout.roads=layout.roads.filter(entry=>entry!==road);selection=undefined;commit('도로를 지웠어요.')}
 else if(base&&!layout.baseRoads[base.key]?.removed){layout.baseRoads[base.key]={removed:true};selection=hover=undefined;commit('기본 도로를 삭제했어요. 오른쪽 ‘삭제한 기본 도로’에서 복구할 수 있어요.')}
}
// A change to one of the game's own roads; back to the original drops the entry.
function editBase(base:BaseRoad,change:BaseRoadEdit){
 const next:BaseRoadEdit={...layout.baseRoads[base.key],...change}
 delete next.removed
 if(next.points&&JSON.stringify(next.points)===JSON.stringify(base.points))delete next.points
 if(next.width===base.width&&next.lanes===undefined)delete next.width
 if(next.kind===base.kind||base.key==='plaza-ring')delete next.kind
 if(!next.layer)delete next.layer
 if(Object.keys(next).length)layout.baseRoads[base.key]=next;else delete layout.baseRoads[base.key]
}
function setPoints(points:[number,number][]){
 if(selectedRiver()){
  const original=riverHandles({...layout,river:undefined}).slice(1,-1),interior=points.slice(1,-1)
  const edit:NonNullable<Layout['river']>={...layout.river,points:interior}
  if(JSON.stringify(original)===JSON.stringify(interior))delete edit.points
  if(Object.keys(edit).length)layout.river=edit;else delete layout.river
  return
 }
 if(draftingRoad)draftingRoad.points=points
 const road=selectedRoad();if(road)road.points=points
 const base=selectedBase();if(base)editBase(base,{points})
 if(!draftingRoad)roadsChanged()
}

function chooseTool(kind:Tool|undefined){
 if(draftingRoad&&draftingRoad.points.length>=2&&kind!==placing)finishRoad()
 box=undefined;placing=kind;loopCenter=undefined;snapMark=undefined;placementCursor=undefined;roadCursor=undefined;hover=undefined
 draftingRoad=kind&&roadType(kind)?{id:crypto.randomUUID(),kind,width:kind==='asphalt'?8:kind==='trail'?3:4,...(curveDefault?{curve:true}:{}),points:[]}:undefined
 if(kind)selection=undefined
 setCursor(placing?'crosshair':'default')
 palette.querySelectorAll('button').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.kind===kind)))
 refresh()
}
function finishRoad(){
 const road=draftingRoad
 if(!road)return
 if(road.points.length<2){chooseTool(undefined);return}
 if(road.closed&&road.points.length<3)delete road.closed
 try{
  if(layout.roads.length>=60)throw new Error('도로는 최대 60개까지 놓을 수 있어요.')
  readLayout({...layout,roads:[...layout.roads,road]},halfSize)
  layout.roads.push(road);draftingRoad=undefined;placing=undefined;snapMark=undefined
  palette.querySelectorAll('button').forEach(button=>button.setAttribute('aria-pressed','false'))
  setCursor('default');selection={type:'road',id:road.id};commit(roadNames[road.kind]+'를 놓았어요.')
 }catch(error){status.textContent=error instanceof Error?error.message:'도로를 저장하지 못했어요.'}
}
function addRoadPoint(point:Point){
 const road=draftingRoad!
 const last=road.points.at(-1)
 if(road.points.length>=40){status.textContent='도로 한 개에 점은 40개까지 놓을 수 있어요.';return}
 if(!last||Math.hypot(last[0]-point.x,last[1]-point.z)>=.3){road.points.push([point.x,point.z]);refresh()}
}
// A loop of n points round a centre (for 둘레길), or its drawn route.
function loopPoints(at:Point,radius:number,route=false){
 const n=Math.max(8,Math.min(24,Math.round(2*Math.PI*radius/12)))
 const points=Array.from({length:n},(_,i)=>[+(at.x+Math.cos(i/n*2*Math.PI)*radius).toFixed(1),+(at.z+Math.sin(i/n*2*Math.PI)*radius).toFixed(1)] as [number,number])
 return route?roadPath(points,true,2,true):points
}
// Water a 둘레길 goes round when clicked: the lakes and the pond, with room for their banks.
function waterAt(position:Point){
 const pondPosition=landmarkAt('pond',layout)
 const water=[...visibleWaters(layout).lakes.map(lake=>({x:lake.x,z:lake.z,r:lake.r+lakeBank})),{x:pondPosition.x,z:pondPosition.z,r:pond.r+1}]
 return water.find(w=>Math.hypot(position.x-w.x,position.z-w.z)<w.r+2)
}
function placeLoop(at:Point,radius:number){
 if(radius<4){status.textContent='둘레길이 너무 작아요. 가운데에서 더 멀리 찍으세요.';return}
 const road:RoadPlacement={id:crypto.randomUUID(),kind:'paved',width:3.4,curve:true,closed:true,points:loopPoints(at,radius)}
 try{
  if(layout.roads.length>=60)throw new Error('도로는 최대 60개까지 놓을 수 있어요.')
  readLayout({...layout,roads:[...layout.roads,road]},halfSize)
  layout.roads.push(road);chooseTool(undefined);selection={type:'road',id:road.id};commit('둘레길을 놓았어요. 점을 끌어 모양을 다듬을 수 있어요.')
 }catch(error){status.textContent=error instanceof Error?error.message:'둘레길을 놓지 못했어요.'}
}

// ---- Palette ----
function addGroup(label:string,tools:readonly (Tool|LandmarkId|'mansion'|'river')[],open:boolean){
 const details=document.createElement('details'),title=document.createElement('summary'),grid=document.createElement('div')
 details.className='asset-group';details.open=open;title.textContent=label;grid.className='asset-grid'
 for(const kind of tools){
  const button=document.createElement('button'),text=document.createElement('span')
  button.type='button';button.dataset.kind=kind;button.setAttribute('aria-pressed','false')
  if(roadType(kind)||kind==='loop'||kind==='river'){
   const swatch=document.createElement('span');swatch.className=kind==='loop'?'swatch loop':'swatch';swatch.style.setProperty('--asset-color',kind==='river'?'#579ca3':kind==='asphalt'?'#4b4d51':roadTypes[kind==='loop'?'paved':kind])
   button.append(swatch);text.textContent=kind==='river'?riverName:kind==='loop'?'둘레길 (호숫길)':roadNames[kind]
  }else{
   const url=imageUrl((kind==='home'||kind==='house'?'house0':kind==='apartmentB'?'apartmentA':kind)+'-icon')??imageUrl(kind+'-top')
   if(url){const image=new Image();image.alt='';image.src=url;button.append(image)}
   else{const block=document.createElement('span');block.className='block';block.style.setProperty('--asset-color',jungleIcons[kind]?.color??colorOf(kind));button.append(block)}
   text.textContent=nameFor(kind as Kind)
  }
  if(!landmark(kind)&&kind!=='river'&&!roadType(kind)&&kind!=='loop'){
   button.draggable=true
   button.ondragstart=event=>{chooseTool(kind);event.dataTransfer!.setData('application/x-plaza',kind);event.dataTransfer!.effectAllowed='copy'}
   button.ondragend=()=>{if(placing===kind)chooseTool(undefined)}
  }
  button.append(text)
  button.onclick=()=>{
   // One of a kind (the mansion, a landmark): found and chosen rather than placed.
   if(kind==='river'){
    chooseTool(undefined);selection={type:'river'};activePoint=-1
    const points=riverHandles(layout),[x,z]=points[Math.floor(points.length/2)]
    center={x,z};scale=2.5;keepView();refresh()
   }else if(landmark(kind)){
    chooseTool(undefined);const object=objects.find(entry=>entry.kind===kind)!
    selection={type:'object',key:objectKey(object)};center={x:object.x,z:object.z};scale=Math.max(scale,2.5);keepView()
    status.textContent=`${fullName(object)}은 하나뿐이에요. 끌거나 좌표를 입력해 옮기세요.`;refresh()
   }else chooseTool(placing===kind?undefined:kind)
   map.focus({preventScroll:true})
  }
  grid.append(button)
 }
 details.append(title,grid);palette.append(details)
}
addGroup('도로',[...Object.keys(roadTypes) as RoadType[],'loop'],true)
addGroup('집',['house','home','villa','apartmentA','apartmentB','mansion'],true)
addGroup('자연과 소품',decorKinds,true)
addGroup('야생동물',wildlifeKinds,true)
addGroup('상점',[...shopTypes,...singletonShops],true)
addGroup('주요 시설',facilityKinds.filter(kind=>!singletonShops.includes(kind)),true)
addGroup('명소',landmarkIds.filter(id=>!natureKinds.includes(id)&&!facilityKinds.includes(id)),true)
addGroup('호수와 자연',[...natureKinds,'river'],true)
addGroup('차량',landVehicles,false)
// ---- Picking: a click takes the nearest thing within reach, so it almost always picks something ----
const lineCache=new Map<string,{sig:string;lines:Ribbon[]}>()
function baseLines(road:BaseRoad){
 const sig=JSON.stringify([layout.baseRoads[road.key]??null,road.points,road.width]),known=lineCache.get(road.key)
 if(known?.sig===sig)return known.lines
 const shape=roadShape(road,layout),lines=shape?shape.ribbons:[{points:roadPath(road.points,!!road.closed,1,road.closed),width:road.width,color:road.color}]
 lineCache.set(road.key,{sig,lines});return lines
}
type Hit={choice:Selection;gap:number;object?:MapObject}
function hitAt(sx:number,sy:number):Hit|undefined{
 const position=world(sx,sy)
 const hitProps=editScenery.checked&&scale>=1.5
 const range=reach/scale+4
 const propsNear=hitProps?nearbyScenery({x:position.x-range,z:position.z-range},{x:position.x+range,z:position.z+range}):[]
 let best:Hit|undefined,bestArea=Infinity
 for(const object of [...objects,...propsNear]){
  const dx=position.x-object.x,dz=position.z-object.z,[w,d]=(object.radius?[object.radius,object.radius]:dimensions(object.kind)),c=Math.cos(object.yaw),s=Math.sin(object.yaw)
  const r=roundSize[object.kind]??object.radius
  const parkingGap=object.kind==='home'?Math.hypot(Math.max(0,Math.abs(dx-parkingOffset)-parkingSpace.w),Math.max(0,Math.abs(dz)-parkingSpace.d)):Infinity
  const gap=Math.min(parkingGap,r?Math.max(0,Math.hypot(dx,dz)-r):Math.hypot(Math.max(0,Math.abs(dx*c-dz*s)-w),Math.max(0,Math.abs(dx*s+dz*c)-d)))*scale
  // Inside two at once (a car parked by a shop, a shop in a plaza): the smaller one.
  if(!best||gap<best.gap||gap===0&&best.gap===0&&w*d<bestArea){best={choice:{type:'object',key:objectKey(object)},gap,object};bestArea=w*d}
 }
 const road=(points:readonly (readonly number[])[],roadWidth:number,choice:Selection)=>{
  if(points.length<2)return
  const gap=Math.max(0,distanceToLine(position.x,position.z,points as number[][])-roadWidth/2)*scale
  // Inside a big landmark, a road on it is still yours to pick.
  const inLandmark=best?.object&&landmark(best.object.kind)&&best.gap===0
  if(!best||gap<best.gap||inLandmark&&gap===0)best={choice,gap}
 }
 for(const entry of layout.roads)road(routeOf(entry),entry.width,{type:'road',id:entry.id})
 for(const entry of liveRoads)if(!layout.baseRoads[entry.key]?.removed)for(const ribbon of baseLines(entry))road(ribbon.points,ribbon.width,{type:'base',key:entry.key})
 const {river}=visibleWaters(layout)
 road(river.points,river.width,{type:'river'})
 if(previewAll()&&best?.gap!==0)for(const entry of liveRoads)if(layout.baseRoads[entry.key]?.removed)
  for(const ribbon of baseLines(entry))road(ribbon.points,ribbon.width,{type:'base',key:entry.key})
 return best&&best.gap<=reach?best:undefined
}
function choose(hit:Hit|undefined){
 selection=hit?.choice;activePoint=-1
 status.textContent=hit?.object?.locked?'노을 마을 주택은 주소·주차장과 연결되어 있어 옮길 수 없어요.':''
 refresh()
}
// The handle of the road being edited under the pointer (screen pixels).
function pointAt(sx:number,sy:number){
 const points=editedPoints()
 if(!points)return -1
 let best=-1,bestDistance=11
 for(const [i,[x,z]] of points.entries()){
  if(selectedRiver()&&(i===0||i===points.length-1))continue
  const [px,py]=screen(x,z),d=Math.hypot(px-sx,py-sy);if(d<bestDistance){bestDistance=d;best=i}
 }
 return best
}
function insertPoint(position:Point){
 const points=editedPoints()
 if(!points||draftingRoad||points.length>=pointLimit())return false
 const closed=editedClosed()
 let best=-1,bestDistance=Infinity
 for(let i=1;i<=points.length;i++){
  if(i===points.length&&!closed)break
  const d=distanceToLine(position.x,position.z,[points[i-1],points[i%points.length]])
  if(d<bestDistance){bestDistance=d;best=i}
 }
 const road=selectedRoad()??selectedBase()
 const river=selectedRiver()
 if(best<0||bestDistance>(river?layout.river?.width??riverWidth.default:road?.width??4)/2+reach/scale)return false
 if(points.some(([x,z])=>Math.hypot(x-position.x,z-position.z)<.3))return true
 const next=[...points];next.splice(best,0,[position.x,position.z])
 if(changePoints(next,river?'물길에 점을 넣었어요.':'도로에 점을 넣었어요.')){activePoint=best;refresh()}
 return true
}
function removePoint(index:number){
 const points=editedPoints()
 if(!points||draftingRoad||index<0||index>=points.length)return false
 const least=selectedBase()?.closed?6:editedClosed()?3:2
 if(points.length<=least){status.textContent=`점이 ${least}개 넘게 있어야 지울 수 있어요.`;return true}
 if(changePoints(points.filter((_,i)=>i!==index),selectedRiver()?'물길 점을 지웠어요.':'도로 점을 지웠어요.')){activePoint=-1;refresh()}
 return true
}
function changePoints(points:[number,number][],message:string){
 const before=layout.river
 setPoints(points)
 if(selectedRiver())try{readLayout(layout,halfSize)}catch(error){
  layout.river=before;status.textContent=error instanceof Error?error.message:'물길을 바꾸지 못했어요.';refresh();return false
 }
 commit(message);return true
}

// ---- Pointer on the map: left picks and moves, right or middle drag moves the view ----
function pointer(event:MouseEvent){const rect=map.getBoundingClientRect();return [event.clientX-rect.left,event.clientY-rect.top] as const}
function rounded(point:Point){
 const unit=snap.checked?1:10
 return clampPosition(Math.round(point.x*unit)/unit,Math.round(point.z*unit)/unit)
}
// Where a road point goes: onto another road if one is close (not with Alt), else the grid.
function roadPoint(sx:number,sy:number,event:MouseEvent,own?:string){
 const joined=event.altKey?undefined:joinAt(sx,sy,own)
 snapMark=joined
 return joined?{x:+joined.x.toFixed(2),z:+joined.z.toFixed(2)}:rounded(world(sx,sy))
}
const ownRoad=()=>selection?.type==='road'?'road:'+selection.id:selection?.type==='base'?'base:'+selection.key:undefined
type Box={a:Point;b:Point}
let box:Box|undefined
const within=({x,z}:Point,b:Box)=>(x-b.a.x)*(x-b.b.x)<=0&&(z-b.a.z)*(z-b.b.z)<=0
function groupIn(b:Box){
 const items=objects.filter(o=>within(o,b))
 if(editScenery.checked&&scale>=1.5){
  const lo={x:Math.min(b.a.x,b.b.x),z:Math.min(b.a.z,b.b.z)},hi={x:Math.max(b.a.x,b.b.x),z:Math.max(b.a.z,b.b.z)}
  for(const o of nearbyScenery(lo,hi))if(within(o,b)&&!('anchor'in o&&o.anchor))items.push({...o})
 }
 const roads=layout.roads.filter(road=>road.points.every(([x,z])=>within({x,z},b)))
 return {items:items.map(object=>({object,x:object.x,z:object.z})),roads:roads.map(road=>({road,points:road.points}))}
}
function paintBox(){
 if(!box)return
 const [x,y]=screen(box.a.x,box.a.z),[u,v]=screen(box.b.x,box.b.z)
 ctx.save();ctx.fillStyle='#39edff26';ctx.strokeStyle='#a6f7ff';ctx.lineWidth=2
 ctx.fillRect(x,y,u-x,v-y);ctx.setLineDash([6,4]);ctx.strokeRect(x,y,u-x,v-y);ctx.restore()
}
type Drag={pointer:number;button:number;screenX:number;screenY:number;moved:boolean}&(
 {kind:'select';start:Point}|({kind:'group';grab:Point;start:Box;before:string}&ReturnType<typeof groupIn>)|{kind:'pan';start:Point}|{kind:'object';object:MapObject;start:Point;grab:Point}|{kind:'point';index:number;before:[number,number][]}|{kind:'sketch'})
let drag:Drag|undefined
const dragging=()=>drag?.kind==='group'||drag?.kind==='select'||drag?.kind==='object'||drag?.kind==='point'||drag?.kind==='sketch'
const setCursor=(cursor:string)=>{if(map.style.cursor!==cursor)map.style.cursor=cursor}
map.ondragover=event=>{
 if(!placing||!event.dataTransfer?.types.includes('application/x-plaza'))return
 event.preventDefault();event.dataTransfer.dropEffect='copy'
 placementCursor=[...pointer(event)];freePlacement=event.altKey;draw()
}
map.ondrop=event=>{
 if(!placing||event.dataTransfer?.getData('application/x-plaza')!==placing)return
 event.preventDefault();placeAt(placePosition(...pointer(event),event.altKey));map.focus()
}
map.ondragleave=()=>{placementCursor=undefined;snapMark=undefined;draw()}
map.oncontextmenu=event=>event.preventDefault()
map.ondblclick=event=>{
 if(placing)return
 const [sx,sy]=pointer(event),position=world(sx,sy)
 if(insertPoint(rounded(position)))return
 const hit=hitAt(sx,sy)
 if(hit&&(hit.choice.type==='road'||hit.choice.type==='base'||hit.choice.type==='river')){choose(hit);insertPoint(rounded(position))}
}
map.onpointerdown=event=>{
 if(drag)return
 const [screenX,screenY]=pointer(event),position=world(screenX,screenY)
 const start={pointer:event.pointerId,button:event.button,screenX,screenY,moved:false}
 map.focus({preventScroll:true})
 if(event.button===1||event.button===2){
  event.preventDefault();drag={...start,kind:'pan',start:{...center}}
 }else if(event.button===0){
  if(!placing&&event.shiftKey){
   selection=hover=undefined;activePoint=-1;box={a:position,b:position}
   drag={...start,kind:'select',start:position};map.setPointerCapture(event.pointerId);refresh();return
  }
  if(!placing&&box&&within(position,box)){
   const group=groupIn(box)
   if(group.items.filter(i=>i.object.source==='scenery'&&!layout.scenery[i.object.id]).length+Object.keys(layout.scenery).length>512){
    status.textContent='나무·소품을 포함하려면 선택 범위를 줄여 주세요.';return
   }
   drag={...start,kind:'group',grab:position,start:box,before:JSON.stringify(layout),...group}
   map.setPointerCapture(event.pointerId);return
  }
  box=undefined
  if(placing==='loop'){
   const water=loopCenter?undefined:waterAt(position)
   if(water)placeLoop(water,water.r+4)
   else if(!loopCenter){loopCenter=rounded(position);refresh()}
   else placeLoop(loopCenter,Math.hypot(position.x-loopCenter.x,position.z-loopCenter.z))
   return
  }
  if(draftingRoad){addRoadPoint(roadPoint(screenX,screenY,event));drag={...start,kind:'sketch'}}
  else if(placing){placeAt(placePosition(screenX,screenY,event.altKey),event.shiftKey);return}
  else{
   const index=pointAt(screenX,screenY),points=editedPoints()
   if(index>=0&&points){
    activePoint=index;refresh()
    drag={...start,kind:'point',index,before:points.map(p=>[...p] as [number,number])}
   }else{
    const hit=hitAt(screenX,screenY)
    choose(hit)
    const object=hit?.object
    drag=object&&!object.locked?{...start,kind:'object',object,start:{x:object.x,z:object.z},grab:position}:{...start,kind:'pan',start:{...center}}
   }
  }
 }else return
 map.setPointerCapture(event.pointerId)
}
map.onpointermove=event=>{
 const [x,y]=pointer(event),position=world(x,y)
 showPosition(position)
 if(drag?.pointer===event.pointerId){
  if(!drag.moved&&Math.abs(x-drag.screenX)+Math.abs(y-drag.screenY)>3){drag.moved=true;setCursor(drag.kind==='pan'?'grabbing':drag.kind==='sketch'?'crosshair':'move')}
  if(!drag.moved)return
  if(drag.kind==='select'){box={a:drag.start,b:position};draw()}
  else if(drag.kind==='group'){
   const dx=position.x-drag.grab.x,dz=position.z-drag.grab.z
   const unit=snap.checked?1:10,deltaX=Math.round(dx*unit)/unit,deltaZ=Math.round(dz*unit)/unit
   const offset=({x,z}:Point)=>({x:+(x+deltaX).toFixed(2),z:+(z+deltaZ).toFixed(2)})
   const a=offset(drag.start.a),b=offset(drag.start.b)
   if(!insideMap(a.x,a.z,6)||!insideMap(b.x,b.z,6))return
   box={a,b}
   for(const entry of drag.items)move(entry.object,offset(entry),entry.object.yaw,true)
   for(const {road,points} of drag.roads)road.points=points.map(([x,z])=>{const p=offset({x,z});return [p.x,p.z]})
   rebuildRoads();draw()
  }
  else if(drag.kind==='pan'){center={x:drag.start.x-(x-drag.screenX)/scale,z:drag.start.z-(y-drag.screenY)/scale};keepView();draw()}
  else if(drag.kind==='object')move(drag.object,alignObject(drag.object,{x:drag.start.x+position.x-drag.grab.x,z:drag.start.z+position.z-drag.grab.z},event.altKey))
  else if(drag.kind==='sketch'){
   // Drawn by hand: a point every few metres along the drag.
   const last=draftingRoad?.points.at(-1),spacing=Math.max(5,30/scale)
   if(draftingRoad&&last&&Math.hypot(position.x-last[0],position.z-last[1])>=spacing){addRoadPoint(rounded(position));if(!draftingRoad.curve){draftingRoad.curve=true;roadCurve.checked=true}}
   roadCursor=rounded(position);draw()
  }else{
   const points=editedPoints()
   if(points){const next=points.map(p=>[...p] as [number,number]),p=selectedRiver()?rounded(position):roadPoint(x,y,event,ownRoad());next[drag.index]=[p.x,p.z];setPoints(next);refresh()}
  }
  return
 }
 if(draftingRoad){snapMark=event.altKey?undefined:joinAt(x,y);roadCursor=snapMark??rounded(position);draw();return}
 if(placing==='loop'){roadCursor=position;const water=!loopCenter&&waterAt(position);snapMark=water?{x:water.x,z:water.z}:undefined;draw();return}
 if(placing){freePlacement=event.altKey;placementCursor=[x,y];setCursor('crosshair');draw();return}
 // What a click here would pick, outlined.
 const handle=pointAt(x,y)>=0,hit=handle?undefined:hitAt(x,y),next=hit?.choice
 setCursor(handle||hit?.object&&!hit.object.locked?'move':hit?'pointer':'default')
 if(JSON.stringify(next)!==JSON.stringify(hover)){hover=next;draw()}
}
map.onpointerleave=()=>{if(hover||snapMark||placementCursor||roadCursor){hover=undefined;snapMark=undefined;placementCursor=undefined;roadCursor=undefined;draw()}}
function finishDrag(event:PointerEvent){
 if(drag?.pointer!==event.pointerId)return
 const ended=drag;drag=undefined;setCursor(placing?'crosshair':'default')
 const cancel=event.type==='pointercancel'
 if(ended.kind==='select'&&box){
  const {items,roads}=groupIn(box)
  if(cancel||!ended.moved||!items.length&&!roads.length){box=undefined;status.textContent='선택한 물체나 추가 도로가 없어요.'}
  else status.textContent='물체 '+items.length+'개 · 추가 도로 '+roads.length+'개 선택. 영역 안을 끌어서 옮기세요. Esc로 해제해요.'
  refresh()
 }else if(ended.kind==='group'){
  if(cancel){layout=JSON.parse(ended.before);box=ended.start;rebuild();refresh()}
  else if(ended.moved)commit('선택 영역을 함께 옮겼어요.')
 }else if(ended.kind==='point'){
  snapMark=undefined
  if(!ended.moved){draw();return}
  if(cancel){setPoints(ended.before);refresh();return}
  try{readLayout(layout,halfSize);if(!draftingRoad)commit(selectedRiver()?'물길 점을 옮겼어요.':'도로 점을 옮겼어요.');else refresh()}
  catch(error){setPoints(ended.before);refresh();status.textContent=error instanceof Error?error.message:'도로를 바꾸지 못했어요.'}
 }else if(ended.kind==='object'){
  snapMark=undefined
  if(!ended.moved)return
  if(cancel){move(ended.object,ended.start);return}
  commit(fullName(ended.object)+' 위치를 바꿨어요.')
 }else if(ended.kind==='sketch'){
  if(ended.moved&&draftingRoad&&!cancel){const [sx,sy]=pointer(event);addRoadPoint(roadPoint(sx,sy,event))}
 }else if(ended.button===2&&!ended.moved&&!cancel){
  // A right click (not a drag) on a road point removes it.
  const [sx,sy]=pointer(event);removePoint(pointAt(sx,sy))
 }
}
map.onpointercancel=map.onpointerup=finishDrag
map.onwheel=event=>{
 event.preventDefault()
 if(dragging())return
 const position=pointer(event),before=world(...position)
 scale=Math.min(32,Math.max(.12,scale*Math.exp(-event.deltaY*.0015)))
 const after=world(...position);center.x+=before.x-after.x;center.z+=before.z-after.z;keepView();draw()
}
const positionLabel=get('map-position')
function showPosition(position:Point){positionLabel.textContent=`X ${position.x.toFixed(1)}  Z ${position.z.toFixed(1)}`}

// ---- Keyboard ----
function onKey(event:KeyboardEvent){
 const target=event.target as HTMLElement|null
 if(target&&(target.tagName==='INPUT'||target.tagName==='SELECT'||target.tagName==='TEXTAREA'))return
 const key=event.key.toLowerCase(),ctrl=event.ctrlKey||event.metaKey
 if(dragging())return
 if(ctrl&&key==='z'){event.preventDefault();if(event.shiftKey)redo();else undo();return}
 if(ctrl&&key==='y'){event.preventDefault();redo();return}
 if(ctrl&&key==='d'){event.preventDefault();duplicateSelected();return}
 if(ctrl&&key==='s'){event.preventDefault();void apply();return}
 if(ctrl||event.altKey)return
 if(event.key==='Escape'){box=undefined;if(placing){if(draftingRoad&&draftingRoad.points.length)draftingRoad.points.length=0;chooseTool(undefined)}else{selection=undefined;activePoint=-1;refresh()};return}
 if(event.key==='Enter'&&draftingRoad){event.preventDefault();finishRoad();return}
 if(event.key==='Backspace'&&draftingRoad){event.preventDefault();draftingRoad.points.pop();refresh();return}
 if(event.key==='Delete'){if(activePoint<0||!removePoint(activePoint))removeSelected();return}
 if(key==='q'||key==='e'){turn((key==='q'?-1:1)*(event.shiftKey?90:15));return}
 const arrow={arrowleft:[-1,0],arrowright:[1,0],arrowup:[0,-1],arrowdown:[0,1]}[key]
 const object=selectedObject()
 if(arrow&&object&&!object.locked){
  event.preventDefault()
  const step=event.shiftKey?1:.1
  move(object,{x:object.x+arrow[0]*step,z:object.z+arrow[1]*step})
  clearTimeout(nudgeTimer);nudgeTimer=window.setTimeout(()=>commit(fullName(object)+' 위치를 바꿨어요.'),400)
 }
}
let nudgeTimer=0
addEventListener('keydown',onKey)

// ---- Panel inputs ----
get<HTMLSelectElement>('roof-color').onchange=()=>{
 const object=selectedObject()
 if(!object||(object.kind!=='home'&&object.kind!=='house'))return
 object.style=Number(get<HTMLSelectElement>('roof-color').value)
 move(object,object);commit('지붕 색을 바꿨어요.')
}
form.onsubmit=event=>{event.preventDefault();const active=document.activeElement;if(active instanceof HTMLInputElement)active.blur()}
for(const input of [xField,zField,yawField])input.onchange=()=>{
 const object=selectedObject()
 if(!object||object.locked)return
 if(!Number.isFinite(input.valueAsNumber)){showSelection();return}
 move(object,{x:input===xField?input.valueAsNumber:object.x,z:input===zField?input.valueAsNumber:object.z},input===yawField?input.valueAsNumber*deg:object.yaw)
 commit('배치 값을 바꿨어요.')
}
get('turn-buttons').onclick=event=>{const value=(event.target as HTMLElement).closest('button')?.dataset.turn;if(value)turn(Number(value))}
get<HTMLInputElement>('property-name').onchange=e=>{
 const object=selectedObject(),id=object&&propertyId(object)
 if(!object||!id)return
 const name=(e.target as HTMLInputElement).value.trim()
 if(object.kind==='realty'){
  if(name)(layout.realtyNames??={})[id]=name
  else delete layout.realtyNames?.[id]
 }else{
  const info=((layout.homeInfo??={})[id]??={})
  if(name)info.name=name
  else delete info.name
 }
 commit('이름을 저장했어요.');refresh()
}
get<HTMLSelectElement>('listing-realty').onchange=e=>{
 const object=selectedObject(),id=object&&saleId(object)
 if(!id)return
 const realty=(e.target as HTMLSelectElement).value
 if(realty){((layout.homeInfo??={})[id]??={}).realty=realty;commit('판매 부동산을 저장했어요.')}
}
reset.onclick=removeSelected
restoreSceneryPosition.onclick=()=>{
 const object=selectedObject()
 if(object?.source==='scenery')delete layout.scenery[object.id]
 else if(object?.source==='jungle')delete layout.jungle?.[object.id]
 else return
 rebuild();commit(withObjectParticle(fullName(object))+' 원래 자리로 돌렸어요.')
}
duplicate.onclick=duplicateSelected
get('undo').onclick=undo
get('redo').onclick=redo
get('road-finish').onclick=finishRoad
get('road-undo').onclick=()=>{draftingRoad?.points.pop();refresh()}
get('road-delete').onclick=removeSelected
get('road-reset').onclick=()=>{
 if(selectedRiver()){delete layout.river;activePoint=-1;commit('물길을 원래대로 돌렸어요.');return}
 const base=selectedBase();if(base)resetRoad(base)
}
roadCurve.onchange=()=>{
 const road=draftingRoad??selectedRoad()
 if(!road)return
 if(roadCurve.checked)road.curve=true;else delete road.curve
 curveDefault=roadCurve.checked
 if(draftingRoad)refresh();else commit(roadCurve.checked?'도로를 곡선으로 바꿨어요.':'도로를 직선으로 바꿨어요.')
}
roadClosed.onchange=()=>{
 const road=draftingRoad??selectedRoad()
 if(!road)return
 if(roadClosed.checked&&road.points.length<3&&!draftingRoad){roadClosed.checked=false;status.textContent='점이 세 개 넘게 있어야 한 바퀴로 이을 수 있어요.';return}
 if(roadClosed.checked)road.closed=true;else delete road.closed
 if(draftingRoad)refresh();else commit(roadClosed.checked?'도로를 한 바퀴로 이었어요.':'도로의 끝을 열었어요.')
}
roadWidth.onchange=()=>{
 if(!Number.isFinite(roadWidth.valueAsNumber)){showSelection();return}
 if(selectedRiver()){
  const width=Math.max(riverWidth.min,Math.min(riverWidth.max,roadWidth.valueAsNumber))
  const edit:NonNullable<Layout['river']>={...layout.river,width}
  if(width===riverWidth.default)delete edit.width
  if(Object.keys(edit).length)layout.river=edit;else delete layout.river
  commit('물길 폭을 바꿨어요.');return
 }
 const road=draftingRoad??selectedRoad(),base=selectedBase()
 const value=Math.max(Number(roadWidth.min),Math.min(Number(roadWidth.max),roadWidth.valueAsNumber))
 if(road)road.width=value
 if(base)editBase(base,{width:value,...(!get('road-lanes-row').hidden?{lanes:Number(roadLanes.value)}:{})})
 if(draftingRoad)refresh();else commit('도로 폭을 바꿨어요.')
}
roadLanes.onchange=()=>{
 const road=draftingRoad??selectedRoad(),base=selectedBase(),lanes=Number(roadLanes.value),width=asphaltWidthForLanes(lanes)
 if(road?.kind==='asphalt'){road.lanes=lanes;road.width=width}
 else if(base)editBase(base,{lanes,width})
 if(draftingRoad)refresh();else commit('방향별 '+lanes+'차선으로 바꿨어요.')
}
roadKind.onchange=()=>{
 const road=draftingRoad??selectedRoad(),base=selectedBase(),kind=roadKind.value
 if(road&&roadType(kind)){road.kind=kind;if(kind!=='asphalt'){delete road.lanes;road.width=Math.min(14,road.width)}}
 if(base&&(kind==='paved'||kind==='asphalt'))editBase(base,{kind})
 if(draftingRoad)refresh();else commit(roadNames[kind as RoadType]+'로 바꿨어요.')
}
roadLayer.onchange=()=>{
 const layer=Number(roadLayer.value) as RoadLayer,road=draftingRoad??selectedRoad(),base=selectedBase()
 if(road){if(layer)road.layer=layer;else delete road.layer}
 if(base)editBase(base,{layer})
 if(draftingRoad)refresh();else commit('도로 겹침 순서를 바꿨어요.')
}

// ---- View and files ----
get('star-town').onclick=()=>{
 center={...centralPark};scale=Math.min(width/375,height/375);keepView();draw()
}
get('home').onclick=()=>{center={x:0,z:0};scale=3;keepView();draw()}
get('jungle-view').onclick=()=>{
 center={x:jungleArea.x,z:jungleArea.z}
 scale=Math.min(width,height)/(jungleArea.r*2+30)
 keepView();draw()
}
const npcPicker=get('npc-picker')
for(const id of fixedNpcIds){
 const option=document.createElement('button')
 option.type='button';option.textContent=nameFor(id)
 option.onclick=()=>{
  chooseTool(undefined)
  const object=objects.find(o=>o.kind===id)!
  selection={type:'object',key:objectKey(object)};activePoint=-1
  center={x:object.x,z:object.z};scale=Math.max(scale,12)
  npcPicker.removeAttribute('open');keepView();refresh();map.focus({preventScroll:true})
  status.textContent=fullName(object)+' · 끌어서 옮기거나 오른쪽에서 좌표를 입력하세요.'
 }
 npcPicker.querySelector('div')!.append(option)
}
document.addEventListener('pointerdown',e=>{if(!npcPicker.contains(e.target as Node))npcPicker.removeAttribute('open')})
get('fit').onclick=()=>{center={x:0,z:0};scale=Math.min(width,height)/(halfSize*2+20);keepView();draw()}
get('load-file').onclick=()=>fileInput.click()
fileInput.onchange=async()=>{
 const file=fileInput.files?.[0];fileInput.value=''
 if(!file)return
 try{layout=readLayout(JSON.parse(await file.text()),halfSize);selection=undefined;chooseTool(undefined);rebuild();commit('배치 파일을 열었어요.')}
 catch(error){status.textContent=error instanceof Error?error.message:'파일을 읽지 못했어요.'}
}
get('export-file').onclick=async()=>{
 const fileName='map-layout.json',contents=JSON.stringify(readLayout(layout,halfSize),null,2)+'\n'
 const picker=(window as Window&{showSaveFilePicker?:SavePicker}).showSaveFilePicker
 try{
  if(picker){
   const file=await picker.call(window,{suggestedName:fileName,types:[{description:'광장 맵 배치',accept:{'application/json':['.json']}}]})
   const stream=await file.createWritable()
   try{await stream.write(contents);await stream.close()}catch(error){await stream.abort();throw error}
   status.textContent='파일로 저장했어요.'
  }else{
   const url=URL.createObjectURL(new Blob([contents],{type:'application/json'}))
   const download=document.createElement('a');download.href=url;download.download=fileName;download.click()
   setTimeout(()=>URL.revokeObjectURL(url),1000)
   status.textContent='배치 파일을 내려받았어요.'
  }
 }catch(error){if(!(error instanceof DOMException&&error.name==='AbortError'))status.textContent='저장하지 못했어요. 파일 권한을 확인해 주세요.'}
}
addEventListener('beforeunload',event=>{if(JSON.stringify(layout)!==appliedText&&!autoApply.checked)event.preventDefault()})

rebuild();rebuildApplied();showSelection();scheduleApply()
new ResizeObserver(()=>{
 width=map.clientWidth;height=map.clientHeight;pixelRatio=Math.min(devicePixelRatio,2)
 map.width=Math.round(width*pixelRatio);map.height=Math.round(height*pixelRatio);draw()
}).observe(map)
// For checking the editor from the browser console while developing.
if(import.meta.env.DEV)Object.assign(window,{__mapEditor:{get state(){return {center,scale,selection,width,height,layout,applied,hover,liveRoads}},world,screen,hitAt}})
