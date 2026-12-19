import {mine,ridge,dealer,smith,veins} from './mining.mjs'
import {center} from './center.mjs'
import {dungeon,dungeonYard,dungeonBraziers,dungeonRocks} from './dungeon.mjs'
import {springs,halfSize,roads,isNearRoad,terrainRegions,ledges,boulders,bounceAt,bouncePadTop,mudAt,riverFlow,inCircle,windField,camp,camps,treeHouses,tents,windmill,lakes,lakeBank,lakeDocks,gateway,river,onBridge,trampolinePark,stepPiano,stage,carousel,maze,flowerClock,waterGarden,bridges,playground,playOffsets,swingFrame,seesaw,roundabout} from './terrain.mjs'
import {baseCityScenery,cityObstacles,cityRegions,buildings,inCity,parkBenches,parkLamps} from './city.mjs'
import {baseGiantTrees,giantTrees,jungleTrees,jungleArea,jungleDepth,inJungle} from './jungle.mjs'
import {buildingParts,toWorld,doorHalf,wall as buildingWall} from './buildings.mjs'
import {estates,mansionClearance,garageGround,mansionSolids,mansionDoors} from './mansion.mjs'
import {observatory,observatoryClearance,observatorySolids,observatoryDoors} from './observatory.mjs'
import {blobRadius} from './blob.mjs'
import {random} from './random.mjs'
import {distanceToLine,distanceToSegment} from './curve.mjs'
import {christmasTree} from './winter.mjs'
import {kettle} from './charity.mjs'
import {boardCafe,cafeTables,tableRadius,tableTop} from './boardgames.mjs'
import {botShop,botShopWalls} from './botshop.mjs'
import {dealerShop,dealerSolids} from './dealer.mjs'
import {villageBackHouses,villageHomes,halls,hallSolids} from './realty.mjs'
import {villaSpots,villaSolids,villaDoors,villaSize,villaParkingX} from './villas.mjs'
import {gardenBenches,districtSolids,garageSolids,inDistrict,park as residentialPark} from './residential.mjs'
import {apartmentSolids,apartmentDoors} from './apartments.mjs'
import {napCarpet} from './nap.mjs'
import {parkCurrent,parkDepth,parkDeck,diveDeck,diveSteps,parkBridges,parkBridgeRails,parkBridgeSteps,onLadder,climbSpeed,parkSolids} from './waterpark.mjs'
import {shops,shopSolids,shopAt,shopKinds} from './shops.mjs'
import {applyHouses,insideMap,objectRemoved,houseKey,landmarkPosition,storedMapLayout,sceneryAt,sceneryKey} from './map-layout.mjs'
import {riverBankBounds} from './terrain.mjs'
export {halfSize,roads}
export const maxHealth=200
export const healingPerSecond=18
// 자연 회복: after this long (ms) without being hit, health comes back at restHealing a second.
export const restAfter=20000
export const restHealing=1
export const walkSpeed = 5
// On foot (walking, running, swimming, flying) the server keeps moving you with your last stick
// this long after your last input arrived; the client moves itself by up to the same real time
// per frame. A slow laptop whose frames (and so its inputs) come late then lands where the server
// put it, instead of being pulled back. Rides and cars still stop after 300 ms.
export const footTrust = 800
export const runSpeed = 8.5
// Shift in deep water swims freestyle (자유형): a little faster than running through the water.
export const swimSprint = 1.25
export const dodgeTime = 0.36
export const dodgeSpeed = 11.5
export const dodgeCooldown = 3
export const jumpTime = 0.55
export const jumpHeight = 1.15
// Ballistic jump that peaks at jumpHeight after jumpTime/2 (units/s and units/s^2).
export const jumpSpeed = 4 * jumpHeight / jumpTime
export const gravity = 8 * jumpHeight / jumpTime ** 2
// Ducks are drawn at duckScale; playerRadius is their collision radius at that size.
export const duckScale = 0.8
export const playerRadius = 0.44

const baseTrees = [
 [-8,-5],[9,4],[-14,12],[17,-8],[20,14],[-20,11],
 [-44,-33],[-32,-44],[-17,-38],[13,-39],[36,-42],[-45,38],
 [-14,39],[15,40],[41,43],[44,21],[21,-24],[-14,-30],[-39,14],[31,47],[-47,-5]
]
// Enterable houses. Each faces +z with its door on the left of the front wall.
export const house = {w:3, d:2.4, doorX:-1.1, doorHalf:.78, wallTop:3}
export const baseHouses = [[18,-12.5],[-48,-12],[-48.5,-49.5],[12,-52],[22,-54],[47,-55],[56,-50],
 [-16.5,47],[-25,50],[48,10],[63,-14.5],
 // 노을 마을 (south) and 들꽃 마을 (north), along their village roads.
 [-25,350],[-12,350],[1,350],[14,350],[27,350],
 [52,-352],[65,-352],[78,-352],[91,-352],
 // 노을 마을's back row (shared/realty.mjs: 6~10번지).
 ...villageBackHouses]
export const protectedHouses = new Set()
export const houses = applyHouses(baseHouses,protectedHouses,storedMapLayout)
export const houseRoofStyles = baseHouses.flatMap((home,i)=>objectRemoved(storedMapLayout,'houses',houseKey(home))?[]:[storedMapLayout.houses[houseKey(home)]?.style??i%4])
for(const object of storedMapLayout.additions)if(object.kind==='house'||object.kind==='home')houseRoofStyles.push(object.style??houseRoofStyles.length%4)
// Original districts sit where two or more winding routes meet.
export const pond = {...landmarkPosition('pond'),r:8.1}
export const arena = {...landmarkPosition('arena'),r:10.6}
export const market = landmarkPosition('market')
export const fountainSite = landmarkPosition('fountain')
export const spawnPoints = [[0,5],[-3,5],[3,5],[-3,9],[3,9],[0,11]].map(([x,z])=>[fountainSite.x+x,fountainSite.z+z])
export const village = {x:34,z:-53}
export const regions = [
 {...residentialPark,label:'별빛마을 중앙공원'},
 {...fountainSite,label:'분수 광장',color:'#efd6a4'},
 christmasTree,
 {x:center.x,z:center.z,label:center.name},
 {x:market.x,z:market.z,label:'달빛 장터',color:'#f2b98f'},
 {x:pond.x,z:pond.z,label:'물결 연못',color:'#93d4ce'},
 {x:arena.x,z:arena.z,label:'쿠션 링',color:'#e1b2ac'},
 {x:village.x,z:village.z,label:'솔방울 마을',color:'#d9c49a'},
 ...shops.map(shop=>({x:shop.x,z:shop.z+(shop.d??shop.r)+3,label:shopKinds[shop.kind].name})),
 ...terrainRegions,
 {x:observatory.x,z:observatory.z,label:'바람 전망대'},
 {x:boardCafe.x,z:boardCafe.z,r:boardCafe.r,label:boardCafe.label,color:'#d8b98a'},
 {x:botShop.x,z:botShop.z-botShop.d-2,label:botShop.label},
 {x:dealerShop.x,z:dealerShop.z,label:dealerShop.label},
 ...halls.map(h=>({x:h.x,z:h.z,label:h.label})),
 {x:villaSpots[1].x+5,z:villaSpots[1].z-9,label:'솔바람 저택'},
 {x:napCarpet.x,z:napCarpet.z-napCarpet.d-2,label:napCarpet.label},
 {x:trampolinePark.x,z:trampolinePark.z-24,label:'통통 공원'},
 stepPiano,
 {x:stage.x,z:stage.z-20,label:'노을 무대'},
 {x:carousel.x,z:carousel.z-19,label:'회전목마 광장'},
 {x:playground.x,z:playground.z-14,label:'꼬마 놀이터'},
 {x:1,z:340,label:'노을 마을'},
 {x:maze.x,z:maze.z-maze.half-4,label:'초록 미로'},
 {x:flowerClock.x,z:flowerClock.z-20,label:'꽃시계 광장'},
 {x:waterGarden.x,z:waterGarden.z-16,label:'물빛 정원'},
 {x:72,z:-362,label:'들꽃 마을'},
 ...lakes.map(l=>({x:l.x,z:l.z,label:l.label})),
 ...cityRegions,
 {x:jungleArea.x,z:jungleArea.z,label:'초록 정글'}
]
// Planters, market stalls and padded obstacles leave irregular paths between them.
export const stalls = [[-5.5,5],[5.5,5],[-5.5,-5],[5.5,-5]].map(([x,z])=>[market.x+x,market.z+z])
export const bumpers = [[-7,-5],[7,-6],[-5,9],[8,5]].map(([x,z])=>[arena.x+x,arena.z+z])
// Leave these two former attractions open for future buildings.
const buildingPlots=[{x:-32,z:32,r:11.8},{x:72,z:43,r:18}]
// Round paved places (and the rectangular ones) that scenery keeps out of.
const placeRings = [{...fountainSite,r:6.6},{...pond,r:9},{...arena,r:10.5},{...market,r:9.5},...buildingPlots,...springs.map(p=>({...p,r:p.r+1.25})),
 {x:christmasTree.x,z:christmasTree.z,r:christmasTree.radius+1},
 {x:boardCafe.x,z:boardCafe.z,r:boardCafe.r+1.5},
{...trampolinePark,r:trampolinePark.r+1},{...carousel,r:carousel.r+1},{...playground,r:playground.r+1},
 {...flowerClock,r:flowerClock.r+1},...lakes.map(l=>({...l,r:l.r+2.5}))]
const placeRects = [stage,stepPiano,waterGarden,parkDeck,{x:botShop.x,z:botShop.z+1.5,w:botShop.w+2,d:botShop.d+3.5},{...maze,w:maze.half+1,d:maze.half+1},
 {x:dealerShop.x,z:dealerShop.z+2,w:dealerShop.w+3,d:dealerShop.d+5},{x:napCarpet.x,z:napCarpet.z,w:napCarpet.w+2,d:napCarpet.d+2},
 // 노을 마을's parking spaces, and the 부동산 / 옷가게 / 스킬 가게 halls (turned: a square round them).
 ...villageHomes.map(h=>({x:h.parking.x,z:h.parking.z,w:h.parking.w+.6,d:h.parking.d+.6})),
 ...halls.map(h=>({x:h.x,z:h.z,w:Math.hypot(h.w,h.d)+1,d:Math.hypot(h.w,h.d)+1})),
 // 솔바람 저택: each house with its parking spaces and front yard.
 ...villaSpots.map(v=>({x:v.x+(villaParkingX[2]+1.6-villaSize.w)/2,z:v.z+2,w:(villaParkingX[2]+1.6+villaSize.w)/2+1.5,d:villaSize.d+4}))]
// The hedge maze: walls of a grid of cells carved by a seeded depth-first walk.
// Entrance in the middle of the west side, exit in the middle of the east side.
export const mazeWalls = []
{
 const n=Math.round(maze.half*2/maze.cell),rand=random(77),open=new Set(),seen=new Set([0])
 const key=(a,b)=>a<b?a+':'+b:b+':'+a,stack=[0]
 while(stack.length){
  const c=stack.at(-1),cx=c%n,cz=Math.floor(c/n)
  const next=[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dz])=>[cx+dx,cz+dz]).filter(([x,z])=>x>=0&&z>=0&&x<n&&z<n&&!seen.has(z*n+x))
  if(!next.length){stack.pop();continue}
  const [x,z]=next[Math.floor(rand()*next.length)],to=z*n+x
  open.add(key(c,to));seen.add(to);stack.push(to)
 }
 const x0=maze.x-maze.half,z0=maze.z-maze.half,c=maze.cell,t=.3,mid=Math.floor(n/2)
 for(let z=0;z<n;z++)for(let x=0;x<n;x++){
  const cell=z*n+x
  // Wall on the east side of the cell (open at the exit), then on its south side.
  if(x<n-1?!open.has(key(cell,cell+1)):z!==mid)mazeWalls.push({x:x0+(x+1)*c,z:z0+(z+.5)*c,w:t,d:c/2+t})
  if(z<n-1&&!open.has(key(cell,cell+n)))mazeWalls.push({x:x0+(x+.5)*c,z:z0+(z+1)*c,w:c/2+t,d:t})
 }
 for(let z=0;z<n;z++)if(z!==mid)mazeWalls.push({x:x0,z:z0+(z+.5)*c,w:t,d:c/2+t})
 mazeWalls.push({x:maze.x,z:z0,w:maze.half+t,d:t},{x:maze.x,z:z0+n*c,w:maze.half+t,d:t})
}
// The carousel, the flower clock's dial post, the water garden's pool, the stage's backdrop.
// The carousel's turning deck: a low step you walk up onto (horses are not solid), with the
// centre pole the only thing in the way.
export const carouselBody = {x:carousel.x,z:carousel.z,r:5.6,top:.42}
export const carouselPole = {x:carousel.x,z:carousel.z,r:.55}
// 놀이터: the swing frame's splayed legs, the seesaw's pivot block, and the roundabout's low deck
// (a step you can walk onto) with its handle post in the middle.
const playParts = [
 ...[-1,1].flatMap(side=>[-1,1].map(end=>({x:swingFrame.x+side*(swingFrame.half+.1),z:swingFrame.z+end*.85,r:.14}))),
 {x:seesaw.x,z:seesaw.z,w:.3,d:.35,top:seesaw.pivot},
 {x:roundabout.x,z:roundabout.z,r:roundabout.r,top:roundabout.top},
 {x:roundabout.x,z:roundabout.z,r:.16}
]
export const playgroundSolids=playOffsets.flatMap(({x,z},i)=>playParts.map(p=>i?{...p,x:p.x+x,z:p.z+z,bottom:0,top:p.top??3}:p))
export const clockPost = {x:flowerClock.x,z:flowerClock.z,r:.7}
export const gardenPool = {x:waterGarden.x,z:waterGarden.z,w:14,d:4.6}
export const stageWall = {x:stage.x,z:stage.z-9.4,w:9.5,d:.35}
// The gate where the plaza road meets the city.

// True when a decoration at (x,z) with the given clearance stays off roads, plazas and houses
// (outside the city and the jungle: they place their own).
const nearEdge=(x,z,m)=>!insideMap(x,z,m)
export function openGround(x, z, clearance = 1) {
 if(mansionClearance(x,z,clearance)||observatoryClearance(x,z,clearance+1))return false
 if(Math.hypot(x-dungeonYard.x,z-dungeonYard.z)<dungeonYard.r+Math.max(4,clearance)||
    Math.hypot(x-dungeon.x,z-dungeon.z)<Math.hypot(dungeon.w,dungeon.d)+clearance)return false
 if (nearEdge(x,z,3) || inJungle(x,z,2) || inCity(x,z,3)) return false
 if (isNearRoad(x,z,clearance)||onBridge(x,z,clearance)||riverFlow(x,z)) return false
 if (placeRings.some(p => Math.hypot(x - p.x, z - p.z) < p.r + clearance - 1)) return false
 if (placeRects.some(p => Math.abs(x-p.x)<p.w+clearance && Math.abs(z-p.z)<p.d+clearance)) return false
 return !houses.some(([hx,hz]) => Math.abs(x - hx) < house.w + clearance + .5 && Math.abs(z - hz) < house.d + clearance + 2)
}
// Extra trees for the outer band, placed deterministically so server and client agree.
function outerTrees() {
 const rand=random(432),list = []
 for (let i = 0; i < 160 && list.length < 46; i++) {
  const a = rand()*Math.PI*2, r = 35+rand()*45
  const x = Math.round(Math.cos(a) * r * 10) / 10, z = Math.round(Math.sin(a) * r * 10) / 10
  if (!openGround(x, z, 1.6)) continue
  if ([...baseTrees, ...list].some(([tx,tz]) => Math.hypot(x - tx, z - tz) < 4.2)) continue
  list.push([x, z])
 }
 return list
}
// Seeded clusters of different sizes, with a shared tree budget even as the world grows.
function bandWoods(seed){
 const rand=random(seed),list=[],cells=new Map(),spacing=4.6
 const key=(x,z)=>x+':'+z
 for(let grove=0;grove<440&&list.length<3500;grove++){
  const angle=rand()*Math.PI*2,distance=halfSize*Math.sqrt(rand())
  const cx=Math.cos(angle)*distance,cz=Math.sin(angle)*distance,spread=16+rand()*45
  const count=6+Math.floor(rand()*17)
  for(let i=0;i<count&&list.length<3500;i++){
   const a=rand()*Math.PI*2,r=spread*Math.sqrt(rand())
   const x=+(cx+Math.cos(a)*r).toFixed(1),z=+(cz+Math.sin(a)*r).toFixed(1)
   if(Math.hypot(x,z)<140||!openGround(x,z,2.4))continue
   const gx=Math.floor(x/spacing),gz=Math.floor(z/spacing)
   let near=false
   for(let ox=-1;ox<=1&&!near;ox++)for(let oz=-1;oz<=1&&!near;oz++)
    near=(cells.get(key(gx+ox,gz+oz))??[]).some(([tx,tz])=>Math.hypot(x-tx,z-tz)<spacing)
   if(near)continue
   const cell=key(gx,gz),spots=cells.get(cell)??[]
   const point=[x,z];spots.push(point);cells.set(cell,spots);list.push(point)
  }
 }
 return list
}
const outerTreesList = outerTrees().filter(([x,z])=>!inCircle(x,z,arena))
const oldTrees = [...baseTrees,...outerTreesList]
const bandTrees = bandWoods(515).filter(([x,z])=>!oldTrees.some(([tx,tz])=>Math.hypot(x-tx,z-tz)<4))
// Where the plaza meets the jungle, jungle trees thin out into the meadow over about 20 units
// (and the plaza's own trees thin out into the jungle), so there is no straight border.
function jungleFringe(seed){
 const rand=random(seed),list=[],j=jungleArea
 for(let t=0;t<Math.PI*2*j.r;t+=5.5)for(let k=0;k<4;k++){
  const a=(t+(rand()-.5)*4)/j.r,edge=blobRadius(j,a),out=rand()*26-6
  const x=+(j.x+Math.cos(a)*(edge+out)).toFixed(1),z=+(j.z+Math.sin(a)*(edge+out)).toFixed(1)
  // Fewer the further out into the meadow.
  if(rand()>Math.min(1,1.15-out/22))continue
  const ok=out<0?jungleDepth(x,z)>=2&&out>-4:openGround(x,z,2)
  if(!ok||[...oldTrees,...bandTrees,...list,...jungleTrees].some(([tx,tz])=>Math.abs(x-tx)<3.4&&Math.abs(z-tz)<3.4))continue
  list.push([x,z])
 }
 return list
}
const fringeTrees = jungleFringe(737)
// Keep explicit edits from older generated scenery when its original placement is replaced.
const treeIds=new Set([...oldTrees,...bandTrees,...fringeTrees,...jungleTrees,...baseGiantTrees,...baseCityScenery.map(({x,z})=>[x,z])].map(([x,z])=>sceneryKey('tree',x,z)))
const editedTrees=Object.keys(storedMapLayout.scenery).flatMap(id=>{
 if(!id.startsWith('tree:')||treeIds.has(id))return []
 const point=id.slice(5).split(',').map(Number)
 return point.every(Number.isFinite)?[point]:[]
})
const keepTree=([x,z])=>!inDistrict(x,z,3)&&!objectRemoved(storedMapLayout,'scenery',sceneryKey('tree',x,z))
const plazaTrees=[...oldTrees,...bandTrees,...editedTrees].filter(keepTree)
const customTrees=storedMapLayout.additions.filter(a=>a.kind==='tree').map(a=>[a.x,a.z])
export const firstJungleTree=plazaTrees.length+customTrees.length
export const baseMapTrees=[...plazaTrees,...customTrees,...[...fringeTrees,...jungleTrees].filter(keepTree)]
export const trees=baseMapTrees.map(([x,z])=>{const moved=sceneryAt('tree',x,z);return moved?[moved.x,moved.z]:[x,z]})
const nearTree=(x,z,r)=>trees.some(([tx,tz])=>Math.hypot(x-tx,z-tz)<r)
const nearHouse=(x,z,m)=>houses.some(([hx,hz])=>Math.abs(x-hx)<house.w+m&&Math.abs(z-hz)<house.d+m+1.2)

// Benches, each [x, z, yaw]: yaw 0 faces +z (the backrest on the -z side).
// Around the plazas they face the middle; along the roads they face the road.
const facing=(x,z,tx,tz)=>Math.atan2(tx-x,tz-z)
const deg=d=>d*Math.PI/180
function ring(place,r,angles){return angles.map(a=>{const x=+(place.x+Math.cos(a)*r).toFixed(2),z=+(place.z+Math.sin(a)*r).toFixed(2);return [x,z,facing(x,z,place.x,place.z)]})}
// Near exactly one road (so not at a crossing).
function besideOneRoad(x,z){
 let near=0
 for(const r of roads)if(distanceToLine(x,z,r.points)<r.width/2+3)near++
 return near===1
}
// A place for a bench or a lamp is good when nothing else is there and it is not on a road.
function freeSpot(x,z,clear){
 if(inDistrict(x,z,clear))return false
 if(mansionClearance(x,z,clear)||observatoryClearance(x,z,clear+1))return false
 if([parkDeck,stepPiano].some(p=>Math.abs(x-p.x)<p.w+clear&&Math.abs(z-p.z)<p.d+clear))return false
 if(nearEdge(x,z,4)||inJungle(x,z,3)||inCity(x,z,4))return false
 if(riverFlow(x,z)||bridges.some(b=>Math.hypot(x-b.x,z-b.z)<b.length/2+2))return false
 if(lakes.some(l=>Math.hypot(x-l.x,z-l.z)<l.r+1.2))return false
 if(nearHouse(x,z,clear)||nearTree(x,z,clear+.8)||shopAt(x,z,1.5+clear)>=0)return false
 if([...buildingPlots,...springs].some(p=>Math.hypot(x-p.x,z-p.z)<p.r+clear+.72))return false
 if(ledges.some(l=>Math.abs(x-l.x)<l.w+clear&&Math.abs(z-l.z)<l.d+clear))return false
 if(boulders.some(([bx,bz,r])=>Math.hypot(x-bx,z-bz)<r+clear))return false
 if(tents.some(([tx,tz])=>Math.abs(x-tx)<2.4+clear&&Math.abs(z-tz)<1.9+clear))return false
 return !roads.some(r=>distanceToLine(x,z,r.points)<r.width/2+.4+clear*.5)
}
// Keep the link to a landmark for live editor drags, without adding fields to game props.
export const outdoorAnchors=new Map()
const anchored=(id,seats,kind='bench')=>{
 for(const [x,z] of seats)outdoorAnchors.set(sceneryKey(kind,x,z),id)
 return seats
}
const plazaBenches=[
 // Fountain plaza: on the paving's edge between the three roads that leave it.
 ...anchored('fountain',ring(fountainSite,7.2,[deg(270),deg(240),deg(300)])),
 ...anchored('fountain',ring(fountainSite,9.6,[deg(50),deg(130)])),
 ...anchored('pond',ring(pond,pond.r+2.2,[deg(200),deg(250),deg(130)])),
 ...anchored('trampolinePark',ring(trampolinePark,trampolinePark.r-1.6,[deg(225),deg(315),deg(135),deg(45)])),
 ...anchored('carousel',ring(carousel,carousel.r-2,[deg(60),deg(120),deg(180),deg(240),deg(300)])),
 ...anchored('flowerClock',ring(flowerClock,flowerClock.r-1.6,[deg(45),deg(135),deg(225),deg(315)])),
 // The stage's audience: rows facing the stage.
 ...anchored('stage',[[-6,5],[0,5],[6,5],[-6,9.5],[0,9.5],[6,9.5],[-3,14],[3,14]].map(([x,z])=>[stage.x+x,stage.z+z,Math.PI])),
 // The water garden: along both long sides of the pool, facing it.
 ...anchored('waterGarden',[-12,0,12].flatMap(x=>[[waterGarden.x+x,waterGarden.z-8,0],[waterGarden.x+x,waterGarden.z+8,Math.PI]])),
 // Lake shores, looking out over the water.
 ...lakes.flatMap((l,i)=>anchored(i?'reedsLake':'starlightLake',ring(l,l.r+3.4,[deg(150),deg(110),deg(70)])))
]
// Every ~50 units along a paved road, on alternating sides, facing it, where the ground is free.
function roadBenches(){
 const list=[]
 roads.forEach((road,k)=>{
  if(road.kind!=='paved')return
  const pts=road.points
  for(let i=30+(k*7)%25,n=0;i<pts.length-25;i+=58,n++){
   const a=pts[i-1],b=pts[i+1],len=Math.hypot(b[0]-a[0],b[1]-a[1])||1
   const side=(n+k)%2?1:-1,nx=(b[1]-a[1])/len*side,nz=-(b[0]-a[0])/len*side
   const off=road.width/2+1.5,x=+(pts[i][0]+nx*off).toFixed(2),z=+(pts[i][1]+nz*off).toFixed(2)
   // Not among a campfire's log benches either.
   if([camp].some(c=>Math.hypot(x-c.x,z-c.z)<6.4))continue
   if(besideOneRoad(x,z)&&freeSpot(x,z,1.2))list.push([x,z,Math.atan2(-nx,-nz)])
  }
 })
 return list
}
export const benches=[...plazaBenches.filter(([x,z])=>freeSpot(x,z,1.1)),...roadBenches()].filter(([x,z],i,all)=>!all.slice(0,i).some(([ox,oz])=>Math.hypot(x-ox,z-oz)<2.6))
// Street lamps along the paved roads: every ~22 units, alternating sides, the lamp's arm over
// the road. Skipped at crossings, bridges, houses and trees. Each [x, z, yaw] (yaw faces the road).
// 모닥불 벤치: four backless log benches round each campfire, facing the fire (same size as a
// plaza bench, so two ducks fit on each). [x, z, yaw]
export const campBenchRing=3.7
export const campBenches=camps.flatMap(c=>[0,1,2,3].map(i=>{
 const a=i*Math.PI/2,x=+(c.x+Math.cos(a)*campBenchRing).toFixed(2),z=+(c.z+Math.sin(a)*campBenchRing).toFixed(2)
 return [x,z,Math.atan2(c.x-x,c.z-z)]
}))
anchored('camp',campBenches.slice(0,4))
// 마시멜로 통: one beside each campfire, between two benches.
export const marshmallowBoxes=camps.map(c=>({x:+(c.x+2.3).toFixed(2),z:+(c.z+2.3).toFixed(2)}))
export const lamps=[]
{
 for(const [k,road] of roads.entries()){
  if(road.kind!=='paved')continue
  const pts=road.points
  for(let i=8,n=0;i<pts.length-6;i+=26,n++){
   const a=pts[i-1],b=pts[i+1],len=Math.hypot(b[0]-a[0],b[1]-a[1])||1
   const side=(n+k)%2?1:-1,nx=(b[1]-a[1])/len*side,nz=-(b[0]-a[0])/len*side
   const off=road.width/2+.75,x=+(pts[i][0]+nx*off).toFixed(2),z=+(pts[i][1]+nz*off).toFixed(2)
   if(!besideOneRoad(x,z)||!freeSpot(x,z,.6))continue
   if(placeRings.some(p=>Math.hypot(x-p.x,z-p.z)<p.r-.5))continue
   if(lamps.some(([lx,lz])=>Math.hypot(x-lx,z-lz)<12))continue
   if(benches.some(([bx,bz])=>Math.hypot(x-bx,z-bz)<2))continue
   lamps.push([x,z,Math.atan2(-nx,-nz)])
  }
 }
 // Lamps around the round plazas, on the paving's edge.
 for(const place of [trampolinePark,carousel,flowerClock])for(const [x,z] of ring(place,place.r-.6,[deg(0),deg(90),deg(180),deg(270)])){
  if(roads.some(r=>distanceToLine(x,z,r.points)<r.width/2+.6)||benches.some(([bx,bz])=>Math.hypot(x-bx,z-bz)<2))continue
  outdoorAnchors.set(sceneryKey('lamp',x,z),place===trampolinePark?'trampolinePark':place===carousel?'carousel':'flowerClock')
  lamps.push([x,z,facing(x,z,place.x,place.z)])
 }
}

// Obstacles with a `top` can be jumped onto and stood on; the rest are walls.
// Wall segments of a house (local centre and half extents), plus solid furniture.
// Walls are as tall as drawn (house.wallTop); the pitched roof above them is solid in three steps,
// so you land on it from the air instead of dropping through, and nothing invisible rises higher.
function houseWalls() {
 const {w,d,doorX,doorHalf,wallTop:top} = house, t = .1
 const left = doorX - doorHalf, right = doorX + doorHalf
 return [
  {x:0, z:-d + t, w, d:t, top},
  {x:-w + t, z:0, w:t, d, top},
  {x:w - t, z:0, w:t, d, top},
  {x:(-w + left) / 2, z:d - t, w:(left + w) / 2, d:t, top},
  {x:(right + w) / 2, z:d - t, w:(w - right) / 2, d:t, top},
  {x:0, z:0, w:w + .4, d:d + .3, bottom:top, top:top + .5},
  {x:0, z:0, w:(w + .4) * .62, d:d + .3, bottom:top, top:top + 1},
  {x:0, z:0, w:(w + .4) * .28, d:d + .3, bottom:top, top:top + 1.5},
  {x:1.75, z:-1.3, w:.72, d:.95, top:.6, furniture:0},  // bed
  {x:-1.45, z:-1.75, w:.8, d:.38, top:.9, furniture:1}  // dresser
 ]
}
// Every door you open with E: the houses' swing doors, then each city building's automatic glass
// doors (two panels that slide apart). half: half the doorway's width; yaw: which way it faces
// (local +z points out); thick: half the door's depth.
export const doors = [
 ...houses.map(([x,z]) => ({x:x + house.doorX, z:z + house.d - .1, half:house.doorHalf, yaw:0, thick:.1})),
 ...buildings.map((b,building) => {const [x,z]=toWorld(b,0,b.d-buildingWall/2);return {x,z,half:doorHalf,yaw:b.yaw,thick:buildingWall/2,building}}),
 ...estates.flatMap(e=>mansionDoors.map(e.offset)),...observatoryDoors,...villaDoors,...apartmentDoors
]
export const firstBuildingDoor = houses.length
export const firstMansionDoor=houses.length+buildings.length
export const firstObservatoryDoor=firstMansionDoor+mansionDoors.length*estates.length
export const firstVillaDoor=firstObservatoryDoor+observatoryDoors.length
export const firstApartmentDoor=firstVillaDoor+villaDoors.length
// True when a duck at (x,z) stands in the doorway, so the door must not close on it.
export function inDoorway(door,x,z){
 const dx=x-door.x,dz=z-door.z,c=Math.cos(door.yaw),s=Math.sin(door.yaw)
 return Math.hypot(Math.max(0,Math.abs(dx*c-dz*s)-door.half),Math.max(0,Math.abs(dx*s+dz*c)-door.thick))<playerRadius
}
// Things a hit can knock over, in a fixed order shared by server and client (the id is the index).
// power: how strong the hit must be (1: hammer/katana, 2: lightning or a fast vehicle).
// Furniture belongs to a house; the five pieces of each house follow the trees.
// half: the piece's half size, used to keep it inside the walls when it slides.
export const furniture = [
 {kind:'bed', x:1.75, z:-1.3, r:.9, half:[.72,.95]},
 {kind:'dresser', x:-1.45, z:-1.75, r:.8, half:[.8,.38]},
 {kind:'table', x:.1, z:.35, r:.6, half:[.6,.6]},
 {kind:'stool', x:-.85, z:.35, r:.28, half:[.24,.24]},
 {kind:'stool', x:1.05, z:.35, r:.28, half:[.24,.24]}
]
export const baseOutdoorProps=[
 ...[[benches,'plaza',0,.685],[parkBenches,'park',.01,.664],[gardenBenches,'park',.06,.714]].flatMap(([list,style,base,seatY])=>
  list.map(([x,z,yaw=0])=>({kind:'bench',x,z,yaw,style,base,seatY,r:1.11,top:.7,house:-1,power:3}))),
 ...[[lamps,'plaza',0,.16,4.4],[parkLamps,'park',.01,.18,3.22]].flatMap(([list,style,base,r,top])=>
  list.map(([x,z,yaw=0])=>({kind:'lamp',x,z,yaw,style,base,r,top,house:-1,power:3}))),
 ...campBenches.map(([x,z,yaw])=>({kind:'bench',x,z,yaw,style:'camp',base:0,seatY:.66,r:1.11,top:.66,house:-1,power:3}))
]
const outdoorProps=baseOutdoorProps.map(prop=>{
 const moved=sceneryAt(prop.kind,prop.x,prop.z)
 return moved?{...prop,x:moved.x,z:moved.z,yaw:moved.yaw??prop.yaw}:prop
})
for(const {kind,x,z,yaw} of storedMapLayout.additions){
 if(kind==='bench'||kind==='lamp'){
  const template=baseOutdoorProps.find(p=>p.kind===kind&&p.style==='plaza')
  outdoorProps.push({...template,kind,x,z,yaw})
 }
}
const firstOutdoorProp=trees.length+houses.length*furniture.length
export const props = [
 ...trees.map(([x,z])=>({kind:'tree', x, z, r:.6, power:2, house:-1})),
 ...houses.flatMap(([hx,hz],index)=>furniture.map(f=>({...f, x:hx+f.x, z:hz+f.z, power:1, house:index}))),
 ...outdoorProps
]
const propOf = (index, piece) => trees.length + index*furniture.length + piece
// A knocked-over prop stops blocking: open.knocked (a Set of prop ids) lists them.
const ignored = (o, open) => (o.door!==undefined && open && open[o.door]) || (o.prop!==undefined && open?.knocked?.has(o.prop))
// Solid parts of every city building (with the storey each belongs to).
export const buildingSolids = buildings.map(b=>buildingParts(b))
// The sunken water of the river and lakes (riverLevel), and the docks' decks just above it.
const waterLevel=-1.8,dockTop=waterLevel+.3
export const obstacles = [
 {x:mine.x,z:mine.z-11.4,w:2.95,d:1.2,top:4.8},
 {x:mine.x,z:mine.z-7.6,w:1.15,d:1.25,top:1.85},
 ...ridge,...veins.map(v=>({...v,top:v.r*4.8/mine.r})),{...smith,w:2.55,d:1.35,top:3.6},{...dealer,w:2.55,d:1.35,top:3.6},
 // The fountain at the road crossing: the basin up to its rim, the column and upper bowl above it
 // (as tall as they are drawn, so nothing invisible stands over it).
 {...fountainSite,r:2.1,top:.66},{...fountainSite,r:.98,top:2.17},
 {x:christmasTree.x,z:christmasTree.z,r:christmasTree.trunk,top:christmasTree.height},
 // 구세군 자선냄비 on its stand (shared/charity.mjs).
 {x:kettle.x,z:kettle.z,r:kettle.r,top:kettle.top},
 // 몬스터 빌딩's braziers and rocks round its yard (shared/dungeon.mjs).
 ...dungeonBraziers,...dungeonRocks.map(({x,z,r,top})=>({x,z,r,top})),
 // 보드게임 카페 tables (shared/boardgames.mjs): the round tops stop you; chairs do not.
 ...cafeTables.map(t=>({x:t.x,z:t.z,r:tableRadius,top:tableTop})),
 // 봇 SHOP's glass case (shared/botshop.mjs).
 ...botShopWalls.map(({x,z,w,d,bottom,top})=>({x,z,w,d,bottom,top})),
 // The 자동차 가게's walls, glass, desk and roof (shared/dealer.mjs).
 ...dealerSolids,
 ...halls.flatMap(hallSolids),
 ...villaSolids,...apartmentSolids,...garageSolids,...districtSolids,
 ...camps.map(({x,z})=>({x,z,r:1.15,top:.62})),
 ...treeHouses.flatMap(({x,y,z})=>[
  {x,z:z-1.35,r:1.22,top:y+5},
  {x,z,w:3.7,d:3.4,bottom:y-.32,top:y},
  {x,z:z-3.3,w:3.7,d:.1,bottom:y,top:y+2.6},
  ...[-1,1].flatMap(s=>[
   {x:x+s*3.6,z,w:.1,d:3.4,bottom:y,top:y+1},
   {x:x+s*2.22,z:z+3.3,w:1.48,d:.1,bottom:y,top:y+1}
  ]),
  {x:x-2.28,z:z+.15,w:.74,d:1.22,bottom:y,top:y+.57}
 ]),
 ...bridges.map(({x,z,yaw,width,length})=>({x,z,yaw,w:width/2,d:length/2,top:.086,bottom:-.064,bridge:true})),
 // Their handrails (drawn at ±2.25 m, 1 m high) stop you; swimmers and boats pass under them.
 ...bridges.flatMap(({x,z,yaw,length})=>[-1,1].map(side=>({x:x+side*2.25*Math.cos(yaw),z:z-side*2.25*Math.sin(yaw),yaw,w:.1,d:length/2-.275,bottom:.086,top:1}))),
 ...diveSteps,diveDeck,...parkBridges,...parkBridgeRails,...parkBridgeSteps,
 // 크레이지 베이: the castle wall, the arch gate, the hall, the slide tower, the cave and the rest.
 ...parkSolids,
 stepPiano,
 ...lakeDocks.map(d=>({...d,top:dockTop})),
 ...marshmallowBoxes.map(({x,z})=>({x,z,r:.32,top:.62})),
 ...ledges,
 ...tents.map(([x,z])=>({x,z,w:2.35,d:1.8})),
 windmill,
 ...boulders.map(([x,z,r])=>({x,z,r:r*.74})),
 ...trees.map(([x,z],i)=>({x,z,r:i>=firstJungleTree?.45:.5,prop:i})),
 ...houses.flatMap(([hx,hz],index)=>[
  ...houseWalls().map(o=>({...o,x:hx+o.x,z:hz+o.z,house:index,...(o.furniture!==undefined?{prop:propOf(index,o.furniture)}:{})})),
  {x:doors[index].x,z:doors[index].z,w:house.doorHalf,d:.1,house:index,door:index,top:house.wallTop}
 ]),
 // The closed glass doors of the city buildings (open ones let ducks through).
 ...doors.slice(firstBuildingDoor).map((d,i)=>({x:d.x,z:d.z,w:d.half,d:d.thick,door:firstBuildingDoor+i,bottom:d.bottom,top:d.top,...(d.yaw?{yaw:d.yaw}:{})})),
 ...outdoorProps.map(({kind,x,z,yaw,top,r},i)=>({
  x,z,top,prop:firstOutdoorProp+i,...(kind==='bench'?{w:1.11,d:.44,yaw}:{r})
 })),
 ...stalls.map(([x,z])=>({x,z,w:1.8,d:.95})),
 ...bumpers.map(([x,z])=>({x,z,r:.75,top:1})),
 ...mazeWalls.map(wall=>({...wall,top:maze.height})),
 carouselBody,carouselPole,...playgroundSolids,clockPost,gardenPool,stageWall,
 ...cityObstacles,
 ...giantTrees.map(([x,z,r])=>({x,z,r})),
 ...buildingSolids.flat().map(({x,z,w,d,top,bottom,yaw})=>({x,z,w,d,top,bottom,...(yaw?{yaw}:{})})),
 ...estates.flatMap(e=>mansionSolids.map(e.offset)),...observatorySolids,
 ...shops.flatMap(shopSolids)
]
for(const o of obstacles)if(o.yaw){o.cos=Math.cos(o.yaw);o.sin=Math.sin(o.yaw)}
// Put obstacles in every cell their footprint can touch, including player clearance.
const cellSize=12, cells=new Map()
const cellKey=(ix,iz)=>ix+1000*iz
const cellIndex=v=>Math.floor(v/cellSize)
for(const obstacle of obstacles){
 const reach='r' in obstacle?obstacle.r:obstacle.yaw?Math.hypot(obstacle.w,obstacle.d):0
 const w=(reach||obstacle.w)+playerRadius
 const d=(reach||obstacle.d)+playerRadius
 for(let x=cellIndex(obstacle.x-w);x<=cellIndex(obstacle.x+w);x++)
  for(let z=cellIndex(obstacle.z-d);z<=cellIndex(obstacle.z+d);z++){
   const key=cellKey(x,z)
   if(!cells.has(key))cells.set(key,[])
   cells.get(key).push(obstacle)
  }
}
const noObstacles=[]
const nearObstacles=(x,z)=>cells.get(cellKey(cellIndex(x),cellIndex(z)))??noObstacles
function overlaps(o,x,z,radius){
 if('r' in o)return Math.hypot(x-o.x,z-o.z)<o.r+radius
 let dx=x-o.x,dz=z-o.z
 // A turned box (a bench facing a plaza): measure in its own frame.
 if(o.cos!==undefined){const lx=dx*o.cos-dz*o.sin;dz=dx*o.sin+dz*o.cos;dx=lx}
 return Math.hypot(Math.max(0,Math.abs(dx)-o.w),Math.max(0,Math.abs(dz)-o.d))<radius
}
// The lakes, the pond and the river. The
// bottom shelves down from the bank over a few units; deeper than swimDepth a duck swims.
export const swimDepth=.75, floatAt=-.3, springDepth=.5
export const riverLevel=waterLevel
// The river and both lakes share one sunken water level.
export function waterSurface(x,z){
 if(lakes.some(l=>Math.hypot(x-l.x,z-l.z)<l.r))return riverLevel
 if(riverDistance(x,z)>=river.width/2)return 0
 return riverLevel
}
// The sloped banks down to that water: 0 at the top edge, riverLevel at the water's edge, so a
// duck walks down to the water (and the ground drawn there follows the same slope).
// The river's segments bucketed in 8 m cells (each cell lists the ones that come within the bank
// of it), so finding the distance to the river only looks at a couple of segments.
const riverCell=8,riverReach=river.width/2+river.bank+1.5,riverCells=new Map()
for(let i=1;i<river.points.length;i++){
 const [ax,az]=river.points[i-1],[bx,bz]=river.points[i]
 for(let cx=Math.floor((Math.min(ax,bx)-riverReach)/riverCell);cx<=Math.floor((Math.max(ax,bx)+riverReach)/riverCell);cx++)
  for(let cz=Math.floor((Math.min(az,bz)-riverReach)/riverCell);cz<=Math.floor((Math.max(az,bz)+riverReach)/riverCell);cz++){
   const key=cx*4096+cz;if(!riverCells.has(key))riverCells.set(key,[]);riverCells.get(key).push(i)
  }
}
// Distance to the river's middle line, or Infinity when further than its banks.
export function riverDistance(x,z){
 const list=riverCells.get(Math.floor(x/riverCell)*4096+Math.floor(z/riverCell))
 if(!list)return Infinity
 let best=Infinity
 for(const i of list){const d=distanceToSegment(x,z,river.points[i-1],river.points[i]);if(d<best)best=d}
 return best<riverReach?best:Infinity
}
const bankBox=riverBankBounds
export function bankHeight(x,z){
 if(x<bankBox.x0||x>bankBox.x1||z<bankBox.z0||z>bankBox.z1)return 0
 let h=0
 for(const l of lakes){const d=Math.hypot(x-l.x,z-l.z)-l.r;if(d>=0&&d<lakeBank)h=Math.min(h,riverLevel*(1-d/lakeBank))}
 {const d=riverDistance(x,z)-river.width/2;if(d>=0&&d<river.bank)h=Math.min(h,riverLevel*(1-d/river.bank))}
 return h
}
export function swimmingAt(x,y,z){return waterDepth(x,z)>swimDepth&&y<waterSurface(x,z)-.15}
const basins=[...lakes.map(l=>({x:l.x,z:l.z,r:l.r,deep:4})),{...pond,deep:2.2},
 // The hot springs: a shallow warm pool, waist-deep in the middle (too shallow to swim in).
 ...springs.map(p=>({x:p.x,z:p.z,r:p.r,deep:springDepth}))]
const shelf=(inside,deep,width)=>deep*Math.min(1,Math.max(0,inside)/width)
export function waterDepth(x,z){
 let depth=parkDepth(x,z)
 for(const b of basins){const inside=b.r-Math.hypot(x-b.x,z-b.z);if(inside>0)depth=Math.max(depth,shelf(inside,b.deep,Math.min(4,b.r*.4)))}
 // Where the river runs into a lake the deeper of the two counts, so the lake's shallow rim does not
 // shut the river mouth (boats sail from the river into the lake and back).
 const inside=river.width/2-riverDistance(x,z)
 if(inside>0)depth=Math.max(depth,shelf(inside,1.8,1.6))
 if(depth)return depth

 return 0
}
// The bare surface profile, independent of the floors, decks and other solids built over it.
export function terrainFloor(x,z){
 const garage=garageGround(x,z)
 if(garage<0)return garage
 const depth=waterDepth(x,z)
 return depth?waterSurface(x,z)-depth:bankHeight(x,z)
}
// Body height of a duck: something whose underside (`bottom`) is at least this far above the
// feet does not block (the floor of the storey above, a stair flight overhead).
export const bodyHeight = 1.3
// Steps up to this high are walked up (stairs, kerbs); a smaller drop is walked down.
export const stepUp = .42
// open: door states indexed like `doors` (truthy = open). Omitted means every door is closed.
// open.knocked: ids of props knocked over (they do not block).
// y: the feet height; an obstacle whose top is at or below the feet does not block.
// step: also let obstacles no higher than y+step through (walking up stairs).
export function clearAt(x,z,open,y=0,step=0) {
 if (!insideMap(x,z,playerRadius)) return false
 // A home someone else owns (shared/homes.mjs): open.barred is set for whoever is moving.
 if (open?.barred?.(x,z,y)) return false
 return !nearObstacles(x,z).some(o=>{
  if(ignored(o,open))return false
  // Kerbs are walked over (and stood on: see groundAt).
  if(o.top!==undefined && (y+step>=o.top-.001||o.top<=.2&&(o.bottom??0)>=-.1))return false
  if(o.bottom!==undefined && y+bodyHeight<=o.bottom+.001)return false
  return overlaps(o,x,z,playerRadius)
 })
}
// The camera needs clearance at lens height, rather than the duck's full standing volume.
export function cameraClearAt(x,y,z,open){
 const padding=.15
 if(y<terrainFloor(x,z)+padding)return false
 return !nearObstacles(x,z).some(o=>!ignored(o,open)&&
  y+padding>(o.bottom??0)&&y-padding<(o.top??3)&&overlaps(o,x,z,padding))
}
// A wider round body (a car's bumper circle): every obstacle on the ground blocks it, low ones
// too; floors and stairs overhead do not.
export function circleBlocked(x,z,radius,open,onProp,y=0) {
 if (!insideMap(x,z,radius)) return true
 if (open?.barred?.(x,z,y)) return true
 for(let ix=cellIndex(x-radius);ix<=cellIndex(x+radius);ix++)
  for(let iz=cellIndex(z-radius);iz<=cellIndex(z+radius);iz++)
   for(const o of cells.get(cellKey(ix,iz))??noObstacles){
    if(y>=0&&o.top===0&&o.bottom<0||ignored(o,open)||o.bottom>y+1.2||o.bridge||o.top!==undefined&&o.top<=y-.02)continue
    if(overlaps(o,x,z,radius)&&!(o.prop!==undefined&&onProp?.(o.prop)))return true
   }
 return false
}
// Height of whatever a duck centred at (x,z) stands on: 0 for the ground, or the top of a
// bench/step/floor... no higher than y (half the body must be over it, so ducks drop off edges).
export function groundAt(x,z,y=Infinity,open) {
 let ground=terrainFloor(x,z)
 for(const o of nearObstacles(x,z))if(o.top!==undefined && !ignored(o,open) && o.top<=y+.001 && o.top>ground && overlaps(o,x,z,playerRadius*.5))ground=o.top
 if(y+.001>=bouncePadTop&&ground>=0&&ground<bouncePadTop&&bounceAt(x,z))ground=bouncePadTop
 return ground
}
// The lowest underside above a duck's head at (x,z), or Infinity.
function ceilingAt(x,z,y,open) {
 let ceiling=Infinity
 for(const o of nearObstacles(x,z))if(o.bottom!==undefined && !ignored(o,open) && o.bottom>=y+bodyHeight-.05 && o.bottom<ceiling && overlaps(o,x,z,playerRadius*.8))ceiling=o.bottom
 return ceiling
}
export function moveAcross(position,dx,dz,open) {
 if(!dx&&!dz)return
 const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.22))
 for(let step=0;step<steps;step++) {
  const y=position.y||0
  if(dx&&clearAt(position.x+dx/steps,position.z,open,y,stepUp))position.x+=dx/steps
  if(dz&&clearAt(position.x,position.z+dz/steps,open,y,stepUp))position.z+=dz/steps
  // Walked onto a step: stand on it.
  const ground=groundAt(position.x,position.z,y+stepUp,open)
  if(ground>y&&!(position.vy>0))position.y=ground
 }
}
// Full movement on terrain. The river only nudges a player while close to the ground.
export function walkTerrain(position,dx,dz,dt,open,dodging=false) {
 // Ladders (다이빙대, 슬라이드): pushing towards one (even at a slant, as the turned camera makes most
 // pushes) climbs straight up; the sideways part used to slide ducks off the ladder's edge.
 const ladder=onLadder(position)
 if(ladder&&dz*ladder.dir<0)dx=0
 const low=(position.y||0)<.4
 const {x,y=0,z}=position
 const current=low?parkCurrent(x,z)??riverFlow(x,z,y<riverLevel+.4):null
 const swimming=swimmingAt(x,y,z)
 const scale=swimming?.55:low&&!dodging?(mudAt(position.x,position.z)?.59:current?.67:1):1
 const wind=!low&&inCircle(position.x,position.z,windField)?windField:null
 moveAcross(position,dx*scale+((current?.x??0)*2.15+(wind?.dx??0))*dt,
  dz*scale+((current?.z??0)*2.15+(wind?.dz??0))*dt,open)
}
function land(state,floor,impact,remaining){
 const pad=floor===bouncePadTop&&impact< -2?bounceAt(state.x,state.z):undefined
 state.y=floor+(pad?pad.velocity*remaining-.5*gravity*remaining*remaining:0)
 state.vy=pad?pad.velocity-gravity*remaining:0
 state.bounced=!!pad
 return state.bounced
}
// Reflect a landing, including each return from a previous bounce. Walking onto a
// pad does not launch the player; a jump or a fall is required.
export function fall(state,dt,open,diveHeld=false) {
 state.bounced=false
 // In deep water a duck floats with its head out; a dive (state.vy < 0) sinks it for a while
 // and the water lifts it back up. It touches the bottom at most.
 if(swimmingAt(state.x,state.y,state.z)){
  const bottom=groundAt(state.x,state.z,state.y+stepUp,open)
  if(diveHeld)state.vy=Math.max(-3.6,state.vy-16*dt)
  else state.vy+=((waterSurface(state.x,state.z)+floatAt-state.y)*5-state.vy*2.4)*dt
  state.y+=state.vy*dt
  if(state.y<bottom){state.y=bottom;state.vy=Math.max(0,state.vy)}
  state.swimming=true
  return false
 }
 state.swimming=false
 // Pressed against a ladder: climb it instead of falling.
 const ladder=state.vy<=0?onLadder(state):null
 if(ladder){state.y=Math.min(ladder.top,state.y+climbSpeed*dt);state.vy=0;return false}
 const floor=groundAt(state.x,state.z,state.y+(state.vy>0?0:stepUp),open)
 if(state.vy<=0 && state.y<=floor+.001)return land(state,floor,state.vy,dt)
 // Walking down a step (resting, not falling): stay on the ground.
 if(state.vy===0 && state.y-floor<=stepUp){state.y=floor;return false}
 let nextY=state.y+state.vy*dt-.5*gravity*dt*dt
 let nextVy=state.vy-gravity*dt
 // Bump your head on a floor or a flight of stairs overhead.
 if(state.vy>0){
  const ceiling=ceilingAt(state.x,state.z,state.y,open)
  if(nextY+bodyHeight>ceiling){nextY=Math.max(state.y,ceiling-bodyHeight);nextVy=Math.min(0,nextVy)}
 }
 if(nextY<=floor&&nextVy<=0){
  const impact=-Math.sqrt(state.vy*state.vy+2*gravity*Math.max(0,state.y-floor))
  const hitAt=(state.vy-impact)/gravity
  return land(state,floor,impact,Math.max(0,dt-hitAt))
 }
 state.y=nextY;state.vy=nextVy
 return true
}
// Standing on something (or the ground), so a jump may start.
export const grounded=(state,open)=>state.vy<=0 && state.y<=groundAt(state.x,state.z,state.y+stepUp,open)+.02 && !swimmingAt(state.x,state.y,state.z)
// The nearest door within reach, or -1.
export function doorNear(x,z,reach=2.1) {
 let best=-1,bestDistance=reach
 doors.forEach((door,index)=>{const distance=Math.hypot(x-door.x,z-door.z);if(distance<bestDistance){best=index;bestDistance=distance}})
 return best
}
// Index of the house whose inside contains (x,z), or -1.
// 점멸: where a blink from state toward (tx,tz) lands: the target, or the furthest clear spot short of
// it on the way. It goes over thin walls, fences and trees, but never into or out of a house
// through its walls. A flyer keeps its height; anyone else lands on whatever is underfoot there.
export function blinkSpot(state,tx,tz,open) {
 const home=houseAt(state.x,state.z),dx=tx-state.x,dz=tz-state.z,length=Math.hypot(dx,dz)||1
 const y=state.y||0
 for(let along=Math.hypot(dx,dz);along>0;along-=.2){
  const x=state.x+dx*along/length,z=state.z+dz*along/length
  if(houseAt(x,z)!==home||!clearAt(x,z,open,y,stepUp))continue
  return {x,z,y:state.flying?y:groundAt(x,z,y+stepUp,open)}
 }
 return {x:state.x,z:state.z,y}
}
export function houseAt(x,z) {
 return houses.findIndex(([hx,hz])=>Math.abs(x-hx)<house.w&&Math.abs(z-hz)<house.d)
}
