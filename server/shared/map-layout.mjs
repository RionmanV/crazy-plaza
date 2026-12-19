export const parkCentre={x:530,z:410}
const cluster=(kind,number,sites)=>sites.map(([dx,dz],i)=>({kind,number:number+i,x:parkCentre.x+dx,z:parkCentre.z+dz,id:'park-'+(number+i)}))
export const districtLots=[
 ...cluster('apartmentA',101,[[-89,-102],[0,-111],[85,-104],[-56,-62],[53,-64]]),
 ...cluster('apartmentB',201,[[-87,68],[86,70],[-40,114],[41,117]])
]
export function lotPosition(lot,p){
 const dx=lot.kind==='apartmentA'?9:6
 return {x:lot.x+Math.min(dx,Math.max(-dx,p.x-lot.x)),z:lot.z+Math.min(4,Math.max(-4,p.z-lot.z))}
}
import storedLayout from './map-layout.json' with {type:'json'}

export const mapHalfSize = 1200
export const insideMap=(x,z,margin=0,radius=mapHalfSize)=>Math.hypot(x,z)<=radius-margin
export function clampMapPoint(x,z,margin=0){
 const scale=Math.min(1,(mapHalfSize-margin)/(Math.hypot(x,z)||1))
 return {x:x*scale,z:z*scale}
}
export const landVehicles = ['car','retona','bike','cybertruck','bicycle','scooter','bus','camper']
export const houseStyles = ['붉은 지붕 집','푸른 지붕 집','초록 지붕 집','황토색 지붕 집']
export const retiredHousingKinds=['townhouse','apartment']
export const shopTypes = ['mart','gacha','realty','apparel','skills','dojo']
export const roadTypes = {paved:'#d6c2a8',asphalt:'#55575a',trail:'#b49b76'}
export const maxRoadLanes = 4
export const asphaltWidthForLanes = lanes=>+(1.6+6.4*lanes).toFixed(1)
export const maxAsphaltWidth = 28
const validRoadLanes=lanes=>lanes===undefined||Number.isInteger(lanes)&&lanes>=1&&lanes<=maxRoadLanes
export const roadLayers = [-2,-1,0,1,2]
const validRoadLayer=layer=>layer===undefined||roadLayers.includes(layer)
export const sceneryKey=(kind,x,z)=>`${kind}:${+x.toFixed(3)},${+z.toFixed(3)}`
const jungleObjectId=/^(trader|animal-[1-8])$/
const retiredJungleClue=/^clue-[1-6]$/
export const wildlifeKinds=['tiger','leopard','bear']
// 중형주택 (솔바람 저택) and 대저택: homes sold at 부동산. 중형주택 can be moved and added (up to
// maxVillas, the ids the database allows); the one 대저택 can only be moved.
export const homeTypes = {villa:{name:'중형주택'},mansion:{name:'대저택'}}
export const decorKinds=['tree','boulder','bush','grass','bench','lamp','busStop']
export const maxMansions=4
export const maxVillas = 9
// 아파트A (shared/apartments.mjs): five storeys with a lift; placed in the editor, up to maxApartments.
export const apartmentTypes = {apartmentA:{name:'아파트A'},apartmentB:{name:'아파트B'}}
export const maxApartments = 4
// Plazas and sights the editor can move (one of each). Their default spots are here; the code that
// builds each one (shared/terrain.mjs, observatory.mjs) asks landmarkAt for where it stands now.
export const landmarkTypes = {
 observatory:{name:'전망대',x:10.5,z:-105.5,half:12},
 stepPiano:{name:'발판 피아노',x:-30,z:203,half:12},
 trampolinePark:{name:'통통 공원',x:20,z:200,half:20},
 stage:{name:'노을 무대',x:-45,z:282,half:18},
 carousel:{name:'회전목마 광장',x:66,z:305,half:16},
 playground:{name:'꼬마 놀이터',x:96,z:305,half:12},
 maze:{name:'초록 미로',x:62,z:-236,half:25},
 flowerClock:{name:'꽃시계 광장',x:0,z:-300,half:17},
 waterGarden:{name:'물빛 정원',x:-80,z:-320,half:22},
 starlightLake:{name:'별빛 호수',x:108,z:214,half:29},
 reedsLake:{name:'갈대 호수',x:-100,z:208,half:24},
 pond:{name:'물결 연못',x:32,z:-32,half:11},
 camp:{name:'모닥불 야영지',x:-104,z:-28,half:17},
 mine:{name:'돌빛 광산',x:-280,z:-260,half:27},
 windmill:{name:'풍차',x:-13,z:-111,half:4},
 eastSpring:{name:'광장 온천',x:69,z:50.5,half:7},
 forestSpring:{name:'숲 온천',x:-92,z:-100,half:7},
 botShop:{name:'봇 SHOP',x:100,z:129,half:9},
 dealerShop:{name:'자동차 가게',x:112,z:-72,half:15},
 boardCafe:{name:'보드게임 카페',x:90,z:-19,half:18},
 center:{name:'크레이지 센터',x:-17,z:-17.5,half:11},
 dungeon:{name:'몬스터 빌딩',x:-800,z:-800,half:53},
 napCarpet:{name:'잠수 카펫',x:-29,z:13.8,half:11},
 christmasTree:{name:'크리스마스트리',x:0,z:-21,half:9},
 charity:{name:'자선냄비',x:.1,z:-12.5,half:2.5},
 market:{name:'달빛 장터',x:-32,z:-32,half:10},
 arena:{name:'쿠션 링',x:45,z:31,half:12},
 fountain:{name:'분수 광장',x:0,z:0,half:7},
}
export const landmarkIds = Object.keys(landmarkTypes)
export const riverWidth={default:6.4,min:3,max:14}
export function riverMouths(layout){
 return [['starlightLake',-8,-22],['reedsLake',9,-11]].map(([id,dx,dz])=>{
  const {x,z}=layout.landmarks?.[id]??landmarkTypes[id]
  return [x+dx,z+dz]
 })
}
// Base roads with a name instead of their end points: the ring road and the mansion's two roads
// (those move with the mansion, so their end points do).
// So are the paths of buildings the editor moves: each villa's path and driveway, a hall's doorway.
export const namedRoads = {'plaza-ring':{name:'광장 순환도로',closed:true,minWidth:8,maxWidth:20},'city-ring':{name:'도시 순환도로',closed:true},'mansion-approach':{name:'대저택 진입로'},'mansion-drive':{name:'대저택 차고 길'},'observatory-approach':{name:'전망대 길'},'mine-approach':{name:'광산 진입로'},'jungle-approach':{name:'정글 진입로'}}
export function namedRoad(key) {
 if(Object.hasOwn(namedRoads,key))return namedRoads[key]
 if(/^estate-[\w-]+-(drive|approach)$/.test(key))return {name:key.endsWith('drive')?'대저택 차고 길':'대저택 진입로'}
 const street=/^city-street-([1-9]|1[0-2])$/.exec(key)
 if(street)return {name:`도시 도로 ${street[1]}`}
 const villa=/^villa([1-9])-(door|parking)$/.exec(key)
 if(villa)return {name:`중형주택 ${villa[1]}호 ${villa[2]==='door'?'현관 길':'주차장'}`}
 if(/^hall-(apparel|skills|dojo)(-\d{1,2})?$/.test(key))return {name:key.startsWith('hall-dojo')?'무술도장 앞길':key.startsWith('hall-apparel')?'옷가게 앞길':'스킬 가게 앞길'}
 if(/^jungle-trail-[1-9]\d?$/.test(key))return {name:`정글 흙길 ${key.slice(13)}`}
}
// The game's own roads (shared/terrain.mjs) are named by their first and last waypoint, so an edit
// stays with its road; one laid from a building that has moved gets a new name and its edit lapses.
const spot = ([x, z]) => `${+x.toFixed(1)},${+z.toFixed(1)}`
export const roadKey = points => spot(points[0]) + '>' + spot(points.at(-1))
export const baseRoadKinds = ['paved', 'asphalt']
// A road's route as the game lays it: straight between the points, or (curve) a smooth curve
// through them. Points come every ~step metres.
export function roadPath(points, curve=false, step=3, closed=false) {
 if(points.length<2)return points.map(p=>[...p])
 // A loop: the same curve carried on through the first point again, without kinks where it closes.
 if(closed&&points.length>=3){
  const n=points.length,ring=[points[n-1],...points,points[0],points[1]]
  return roadPath(ring,curve,step).slice(...loopSlice(ring,curve,step))
 }
 const out=[[...points[0]]]
 for(let i=1;i<points.length;i++){
  const a=points[Math.max(0,i-2)],b=points[i-1],c=points[i],d=points[Math.min(points.length-1,i+1)]
  const count=Math.max(1,Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/step))
  for(let k=1;k<=count;k++){
   const t=k/count
   if(!curve||k===count){out.push(k===count?[...c]:[b[0]+(c[0]-b[0])*t,b[1]+(c[1]-b[1])*t]);continue}
   const t2=t*t,t3=t2*t
   out.push([0,1].map(j=>+(.5*(2*b[j]+(-a[j]+c[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t2+(-a[j]+3*b[j]-3*c[j]+d[j])*t3)).toFixed(2)))
  }
 }
 return out
}
// The part of a road laid through [last, ...points, first, second] that is the loop itself.
function loopSlice(ring,curve,step){
 const count=(b,c)=>Math.max(1,Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/step))
 const start=count(ring[0],ring[1]),end=start+ring.slice(1,-1).reduce((sum,p,i,list)=>i?sum+count(list[i-1],p):sum,0)
 return [start,end+1]
}
export const houseKey = ([x,z]) => `${x},${z}`
export const vehicleKey = ({kind,x,z}) => `${kind}:${x},${z}`
export const editableVehicle = vehicle => !vehicle.display && landVehicles.includes(vehicle.kind)

export const fixedNpcIds=['grandma','bell']
export function validNpcPosition({kind,x,z}){
 return fixedNpcIds.includes(kind)&&Number.isFinite(x)&&Number.isFinite(z)&&insideMap(x,z,6)
}
export function fixedNpcAt(kind,layout=storedMapLayout){
 if(!fixedNpcIds.includes(kind))throw new Error('고정 NPC를 확인해 주세요.')
 if(layout.npcs?.[kind])return {...layout.npcs[kind]}
 if(kind==='grandma')return {x:15.7,z:-30.2}
 const {x,z}=landmarkPosition('charity',layout)
 return {x:+(x-1.45).toFixed(2),z:+(z-.2).toFixed(2)}
}
const emptyLayout = {version:1,houses:{},vehicles:{},additions:[],shops:{},roads:[]}
export function readLayout(input, limit) {
 const record = value => value && typeof value==='object' && !Array.isArray(value)
 const point = value => record(value) && Number.isFinite(value.x) && Number.isFinite(value.z) &&
  insideMap(value.x,value.z,6,limit)
 const yaw = value => Number.isFinite(value) && Math.abs(value)<=Math.PI*2
 if(input?.version!==1 || !record(input.houses) || !record(input.vehicles) || !Array.isArray(input.additions)){
  throw new Error('맵 배치 파일 형식이 올바르지 않아요.')
 }
 const npcs={}
 if(input.npcs!==undefined&&!record(input.npcs))throw new Error('NPC 배치를 확인해 주세요.')
 for(const [id,p] of Object.entries(input.npcs??{})){
  if(!fixedNpcIds.includes(id)||!point(p))throw new Error('고정 NPC와 위치를 확인해 주세요.')
  npcs[id]={x:p.x,z:p.z}
 }
 const removed=input.removed??[]
 if(!Array.isArray(removed)||removed.length>512||removed.some(key=>typeof key!=='string'||
  !/^(houses|vehicles|shops|homes):[\w.,:-]{1,100}$/.test(key)&&!/^scenery:(tree|boulder|bush):-?[\d.]+,-?[\d.]+$/.test(key)&&
  !(key.startsWith('jungle:')&&(jungleObjectId.test(key.slice(7))||retiredJungleClue.test(key.slice(7))))))throw new Error('삭제한 물체 목록을 확인해 주세요.')
 const validName=name=>typeof name==='string'&&name.trim().length>0&&name.trim().length<=32
 const homeInfo=input.homeInfo??{},realtyNames=input.realtyNames??{}
 const realties=new Set(['realty',...input.additions.filter(a=>a?.kind==='realty').map(a=>a.id)])
 if(!record(homeInfo)||!record(realtyNames)||Object.keys(homeInfo).length>250)throw new Error('집과 부동산 설정을 확인해 주세요.')
 for(const [id,info] of Object.entries(homeInfo)){
  const district=districtLots.some(a=>a.id===id)
  if(!district&&!/^(village|villa|mansion)[0-9]*$/.test(id)||!record(info)||
   info.name!==undefined&&(district||!validName(info.name))||info.realty!==undefined&&!realties.has(info.realty))throw new Error('집 이름과 판매 부동산을 확인해 주세요.')
 }
 for(const [id,name] of Object.entries(realtyNames))if(!realties.has(id)||!validName(name))throw new Error('부동산 이름을 확인해 주세요.')
 const style = value => value===undefined || Number.isInteger(value)&&value>=0&&value<houseStyles.length
 const shopEdits=input.shops??{}
 const roadEdits=input.roads??[]
 const homeEdits=input.homes??{}
 const baseRoadEdits=input.baseRoads??{}
 const landmarkEdits=input.landmarks??{}
 const sceneryEdits=input.scenery??{}
 const jungle=input.jungle??{}
 if(!record(jungle)||Object.entries(jungle).some(([id,position])=>!retiredJungleClue.test(id)&&(!jungleObjectId.test(id)||!point(position))))throw new Error('정글 요소 위치를 확인해 주세요.')
 if(!record(sceneryEdits)||Object.keys(sceneryEdits).length>512)throw new Error('소품 배치를 확인해 주세요. 한 파일에 소품을 최대 512개까지 옮길 수 있어요.')
 for(const [key,position] of Object.entries(sceneryEdits)){
  if(!/^(tree|bench|lamp|boulder|bush|building|hydrant|bin|busStop|trafficLight):-?[\d.]+,-?[\d.]+$/.test(key)||!point(position)||position.yaw!==undefined&&!yaw(position.yaw))throw new Error('소품 위치나 방향을 확인해 주세요.')
 }
 if(!record(landmarkEdits))throw new Error('명소 배치 형식이 올바르지 않아요.')
 for(const [id,position] of Object.entries(landmarkEdits))if(id!=='skatePark'&&id!=='crossroads'&&(!landmarkIds.includes(id)||!point(position)))throw new Error('명소 배치를 확인해 주세요.')
 if(!record(baseRoadEdits)||Object.keys(baseRoadEdits).length>200)throw new Error('기존 도로 수정 형식이 올바르지 않아요.')
 const route = (points,most=40) => Array.isArray(points)&&points.length>=2&&points.length<=most&&
  points.every((p,i)=>Array.isArray(p)&&p.length===2&&point({x:p[0],z:p[1]})&&(i===0||Math.hypot(p[0]-points[i-1][0],p[1]-points[i-1][1])>=.3))
 const river=input.river
 if(river!==undefined&&(!record(river)||river.width!==undefined&&
  !(Number.isFinite(river.width)&&river.width>=riverWidth.min&&river.width<=riverWidth.max)))throw new Error('호수 물길의 폭을 확인해 주세요.')
 if(river?.points!==undefined){
  const [start,end]=riverMouths(input)
  const points=Array.isArray(river.points)&&[start,...river.points,end]
  if(!route(points)||points.reduce((sum,p,i)=>i?sum+Math.hypot(p[0]-points[i-1][0],p[1]-points[i-1][1]):sum,0)>1800)
   throw new Error('호수 물길은 점 40개와 총길이 1.8km까지 편집할 수 있어요. 점 사이도 0.3m 이상 띄워 주세요.')
 }
 for(const [key,change] of Object.entries(baseRoadEdits)){
  const named=namedRoad(key)
  if(key.length>64||!named&&!/^-?[\d.]+,-?[\d.]+>-?[\d.]+,-?[\d.]+(#\d+)?$/.test(key)||!record(change)||
   change.removed!==undefined&&change.removed!==true||
   change.points!==undefined&&!(named?.closed?route(change.points,120)&&change.points.length>=6:route(change.points))||
   change.width!==undefined&&!(Number.isFinite(change.width)&&change.width>=(named?.minWidth??2)&&change.width<=(change.lanes!==undefined||change.kind==='asphalt'||key==='plaza-ring'||key.startsWith('city-')?maxAsphaltWidth:named?.maxWidth??14))||
   !validRoadLanes(change.lanes)||
   change.kind!==undefined&&(key==='plaza-ring'||!baseRoadKinds.includes(change.kind))||!validRoadLayer(change.layer))throw new Error('기존 도로 수정 내용을 확인해 주세요.')
 }
 if(!record(homeEdits))throw new Error('집 배치 형식이 올바르지 않아요.')
 for(const [id,position] of Object.entries(homeEdits)){
  const lot=districtLots.find(l=>l.id===id)
  if(lot){
   if(!point(position)||Object.entries(lotPosition(lot,position)).some(([k,v])=>Math.abs(v-position[k])>.001))throw new Error('아파트 동은 해당 주차장 부지 내에서 옮겨 주세요.')
   continue
  }
  const n=/^villa(\d)$/.exec(id)?.[1]
  if(!(id==='mansion'||n&&+n>=1&&+n<=3)||!point(position))throw new Error('중형주택·대저택 배치를 확인해 주세요.')
 }
 if(!record(shopEdits)||!Array.isArray(roadEdits)||roadEdits.length>60)throw new Error('상점이나 도로 배치 형식이 올바르지 않아요.')
 for(const [kind,position] of Object.entries(shopEdits)){
  if(!shopTypes.includes(kind)||!point(position)||position.yaw!==undefined&&!yaw(position.yaw))throw new Error('상점 배치를 확인해 주세요.')
 }
 for(const position of Object.values(input.houses))if(!point(position)||!style(position.style))throw new Error('집 배치를 확인해 주세요.')
 for(const position of Object.values(input.vehicles))if(!point(position)||!yaw(position.yaw))throw new Error('차량 좌표나 방향이 올바르지 않아요.')
 const activeAdditions=input.additions.filter(object=>!retiredHousingKinds.includes(object?.kind))
 if(activeAdditions.length>100)throw new Error('한 배치 파일에 새 물체를 최대 100개까지 놓을 수 있어요.')
 if(activeAdditions.filter(object=>object?.kind==='villa').length>maxVillas-3)throw new Error(`중형주택은 모두 ${maxVillas}채까지 놓을 수 있어요.`)
 if(activeAdditions.filter(object=>['apartmentA','apartmentB'].includes(object?.kind)).length>maxApartments)throw new Error(`단독 아파트는 ${maxApartments}동까지 놓을 수 있어요.`)
 const ids=new Set(),numbers=new Set()
 if(activeAdditions.filter(a=>a?.kind==='mansion').length>=maxMansions)throw new Error('대저택은 기본 건물 포함 4채까지 놓을 수 있어요.')
 for(const object of activeAdditions){
  if(!point(object)||typeof object.id!=='string'||!/^[\w-]{1,64}$/.test(object.id)||ids.has(object.id)||
   (['house','home'].includes(object.kind)?!style(object.style):['mansion','villa','apartmentA','apartmentB'].includes(object.kind)?false:!(wildlifeKinds.includes(object.kind)||decorKinds.includes(object.kind)||landVehicles.includes(object.kind)||shopTypes.includes(object.kind))||!yaw(object.yaw)))throw new Error('추가한 물체의 종류, 좌표 또는 방향을 확인해 주세요.')
  if(object.kind==='home'||object.kind==='mansion'){
   const n=object.number,home=object.kind==='home'
   if(!Number.isInteger(n)||n<(home?11:2)||n>(home?110:maxMansions)||numbers.has(n))throw new Error('주택 번호가 올바르지 않거나 중복돼요.')
   numbers.add(n)
  }
  ids.add(object.id)
 }
 let routeLength=0
 for(const road of roadEdits){
  if(!record(road)||typeof road.id!=='string'||!/^[\w-]{1,64}$/.test(road.id)||ids.has(road.id)||!Object.hasOwn(roadTypes,road.kind)||
   !Number.isFinite(road.width)||road.width<2||road.width>(road.kind==='asphalt'?maxAsphaltWidth:14)||!validRoadLanes(road.lanes)||road.lanes!==undefined&&road.kind!=='asphalt'||!validRoadLayer(road.layer)||road.curve!==undefined&&typeof road.curve!=='boolean'||road.closed!==undefined&&(typeof road.closed!=='boolean'||road.points?.length<3)||!Array.isArray(road.points)||road.points.length<2||road.points.length>40||
   road.points.some((p,i)=>!Array.isArray(p)||p.length!==2||!point({x:p[0],z:p[1]})||i>0&&Math.hypot(p[0]-road.points[i-1][0],p[1]-road.points[i-1][1])<.3))throw new Error('도로 종류, 폭 또는 경로를 확인해 주세요.')
  ids.add(road.id)
  const route=roadPath(road.points,road.curve,3,road.closed)
  routeLength+=route.reduce((length,[x,z],i)=>i===0?length:length+Math.hypot(x-route[i-1][0],z-route[i-1][1]),0)
 }
 if(routeLength>6000)throw new Error('추가 도로의 총 길이가 6km를 넘어요.')
 const houses=Object.fromEntries(Object.entries(input.houses).map(([key,{x,z,style}])=>[key,{x,z,style}]))
 const vehicles=Object.fromEntries(Object.entries(input.vehicles).map(([key,{x,z,yaw}])=>[key,{x,z,yaw}]))
 const villaNumbers=new Set(activeAdditions.filter(a=>a.kind==='villa'&&a.number!==undefined).map(a=>a.number))
 const explicitVillas=activeAdditions.filter(a=>a.kind==='villa'&&a.number!==undefined)
 if(villaNumbers.size!==explicitVillas.length||[...villaNumbers].some(n=>!Number.isInteger(n)||n<4||n>maxVillas))throw new Error('중형주택 번호를 확인해 주세요.')
 const additions=activeAdditions.map(({id,kind,x,z,yaw,style,number})=>{
  const item={id,kind,x,z}
  if(kind==='home'||kind==='mansion')item.number=number
  if(kind==='villa'){
   let slot=number??4
   if(number===undefined)while(villaNumbers.has(slot))slot++
   villaNumbers.add(slot);item.number=slot
  }
  if(kind==='house'||kind==='home')item.style=style
  else if(!['villa','apartmentA','apartmentB','mansion'].includes(kind))item.yaw=yaw
  return item
 })
 const shops=Object.fromEntries(Object.entries(shopEdits).map(([kind,{x,z,yaw}])=>[kind,{x,z,yaw}]))
 const roads=roadEdits.map(({id,kind,width,lanes,layer,curve,closed,points})=>({id,kind,width,...(lanes?{lanes}:{}),...(layer?{layer}:{}),...(curve?{curve:true}:{}),...(closed?{closed:true}:{}),points:points.map(([x,z])=>[x,z])}))
 const homes=Object.fromEntries(Object.entries(homeEdits).map(([id,{x,z}])=>[id,{x,z}]))
 const baseRoads=Object.fromEntries(Object.entries(baseRoadEdits).map(([key,{removed,points,width,kind,lanes,layer}])=>[key,removed?{removed:true}:{
  ...(points?{points:points.map(([x,z])=>[x,z])}:{}),...(width!==undefined?{width}:{}),...(kind?{kind}:{}),...(lanes?{lanes}:{}),...(layer?{layer}:{})}]))
 const landmarks=Object.fromEntries(Object.entries(landmarkEdits).filter(([id])=>id!=='skatePark'&&id!=='crossroads').map(([id,{x,z}])=>[id,{x,z}]))
 const scenery=Object.fromEntries(Object.entries(sceneryEdits).map(([key,{x,z,yaw}])=>[key,{x,z,...(yaw===undefined?{}:{yaw})}]))
 const water=river?{...(river.width===undefined?{}:{width:river.width}),...(river.points===undefined?{}:{points:river.points.map(([x,z])=>[x,z])})}:undefined
 const junglePositions=Object.fromEntries(Object.entries(jungle).filter(([id])=>jungleObjectId.test(id)).map(([id,{x,z}])=>[id,{x,z}]))
 const activeRemoved=[...new Set(removed)].filter(key=>!key.startsWith('jungle:')||!retiredJungleClue.test(key.slice(7)))
 return {version:1,...(activeRemoved.length?{removed:activeRemoved}:{}),...(Object.keys(homeInfo).length?{homeInfo:Object.fromEntries(Object.entries(homeInfo).map(([id,{name,realty}])=>[id,{...(name?{name:name.trim()}:{}),...(realty?{realty}:{})}]))}:{}),...(Object.keys(realtyNames).length?{realtyNames:Object.fromEntries(Object.entries(realtyNames).map(([id,name])=>[id,name.trim()]))}:{}),...(Object.keys(npcs).length?{npcs}:{}),houses,vehicles,additions,shops,roads,homes,baseRoads,landmarks,scenery,...(Object.keys(junglePositions).length?{jungle:junglePositions}:{}),...(water&&Object.keys(water).length?{river:water}:{})}
}

export function sceneryAt(kind,x,z,layout=storedMapLayout){return layout.scenery[sceneryKey(kind,x,z)]}

export const objectRemoved=(layout,source,id)=>layout.removed?.includes(source+':'+id)??false
export function applyHouses(base, protectedKeys, layout) {
 const positioned=base.filter(home=>!objectRemoved(layout,"houses",houseKey(home))).map(home=>{
  const key=houseKey(home)
  const edit=protectedKeys.has(key)?undefined:layout.houses[key]
  return edit?[edit.x,edit.z]:home
 })
 return positioned.concat(layout.additions.filter(object=>object.kind==='house'||object.kind==='home').map(({x,z})=>[x,z]))
}

export function applyVehicles(base, layout) {
 const positioned=base.filter(vehicle=>!editableVehicle(vehicle)||!objectRemoved(layout,"vehicles",vehicleKey(vehicle))).map(vehicle=>{
  const edit=editableVehicle(vehicle)?layout.vehicles[vehicleKey(vehicle)]:undefined
  return edit?{...vehicle,x:edit.x,z:edit.z,yaw:edit.yaw}:vehicle
 })
 return positioned.concat(layout.additions.filter(object=>landVehicles.includes(object.kind)).map(({kind,x,z,yaw})=>({kind,x,z,yaw})))
}

export function applyShops(base, layout, rotatable=false){
 const place=(shop,edit)=>({...shop,x:edit.x,z:edit.z,...(rotatable&&edit.yaw!==undefined?{yaw:edit.yaw}:{})})
 const named=(shop,id)=>shop.kind==='realty'?{...shop,id,label:layout.realtyNames?.[id]??shop.label}:shop
 return base.filter(shop=>!objectRemoved(layout,'shops',shop.kind)).map(shop=>named(layout.shops[shop.kind]?place(shop,layout.shops[shop.kind]):shop,shop.kind)).concat(
  layout.additions.flatMap(object=>{
   const template=base.find(shop=>shop.kind===object.kind)
   return template?[named(place(template,object),object.id)]:[]
  }))
}

// The villa spots: the three on 솔바람 길 (each maybe moved), then the ones added in the editor.
export function applyVillas(base, layout) {
 return base.flatMap((spot,i)=>{
  const number=i+1,id='villa'+number
  return objectRemoved(layout,'homes',id)?[]:[{...(layout.homes[id]??spot),number}]
 }).concat(layout.additions.filter(object=>object.kind==='villa').map(({x,z,number})=>({x,z,number})))
}
// Tests run on the game's own map, whatever the editor has saved (server/tests/default-map.mjs).
const useDefault = globalThis.process?.env?.CRAZY_PLAZA_DEFAULT_MAP === '1'
export const storedMapLayout = readLayout(useDefault ? emptyLayout : storedLayout,mapHalfSize)
// Where a landmark stands now, and how far it moved from its default spot.
export function landmarkAt(id, layout=storedMapLayout) {
 const type=landmarkTypes[id],at=layout.landmarks?.[id]??type
 return {x:at.x,z:at.z,dx:+(at.x-type.x).toFixed(2),dz:+(at.z-type.z).toFixed(2)}
}
export function landmarkPosition(id,layout=storedMapLayout){
 const {x,z}=layout.landmarks?.[id]??landmarkTypes[id]
 return {x,z}
}
