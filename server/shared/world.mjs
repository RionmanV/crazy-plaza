import {halfSize,roads,isNearRoad,terrainRegions,ledges,boulders,forest,orchard,bounceAt,boostAt,mudAt,riverFlow,warps,inCircle,windField,tents,windmill,lakes,gateway,trampolinePark,stage,carousel,crossroads,skatePark,maze,flowerClock,waterGarden,bridges} from './terrain.mjs'
import {cityObstacles,cityRegions,cityEdge,towers} from './city.mjs'
import {jungleObstacles,jungleTrees,jungleRegions,jungleEdge} from './jungle.mjs'
import {towerParts} from './towers.mjs'
import {random} from './random.mjs'
import {distanceToLine} from './curve.mjs'
export {halfSize,roads}
export const maxHealth=200
export const healingPerSecond=18
export const walkSpeed = 5
export const runSpeed = 8.5
export const dodgeTime = 0.36
export const dodgeSpeed = 11.5
export const dodgeCooldown = 4
export const jumpTime = 0.55
export const jumpHeight = 1.15
// Ballistic jump that peaks at jumpHeight after jumpTime/2 (units/s and units/s^2).
export const jumpSpeed = 4 * jumpHeight / jumpTime
export const gravity = 8 * jumpHeight / jumpTime ** 2
// Ducks are drawn at duckScale; playerRadius is their collision radius at that size.
export const duckScale = 0.8
export const playerRadius = 0.44

export const spawnPoints = [[0,5],[-3,5],[3,5],[-3,9],[3,9],[0,11]]

const baseTrees = [
 [-8,-5],[9,4],[-14,12],[17,-8],[-19,-8],[20,14],[-20,11],
 [-44,-33],[-32,-44],[-17,-38],[13,-39],[36,-42],[-45,38],
 [-14,39],[15,40],[41,43],[44,21],[21,-24],[-14,-30],[-39,14],[31,47],[-47,-5]
]
// Enterable houses. Each faces +z with its door on the left of the front wall.
export const house = {w:3, d:2.4, doorX:-1.1, doorHalf:.78}
export const houses = [[-12,-12],[18,-12.5],[-17,-22],[-48,-12],[-48.5,-49.5],[12,-52],[22,-54],[47,-55],[56,-50],
 [-16.5,47],[-25,50],[48,10],[63,-14.5],
 // 노을 마을 (south) and 들꽃 마을 (north), along their village roads.
 [-25,350],[-12,350],[1,350],[14,350],[27,350],
 [52,-352],[65,-352],[78,-352],[91,-352]]
// Original districts sit where two or more winding routes meet.
export const pond = {x:32,z:-32,r:8.1}
export const arena = {x:45,z:31,r:10.6}
export const market = {x:-32,z:-32}
export const garden = {x:-32,z:32}
export const village = {x:34,z:-53}
export const regions = [
 {x:0,z:0,label:'분수 광장',color:'#efd6a4'},
 {x:market.x,z:market.z,label:'달빛 장터',color:'#f2b98f'},
 {x:pond.x,z:pond.z,label:'물결 연못',color:'#93d4ce'},
 {x:garden.x,z:garden.z,label:'토끼풀 정원',color:'#bfce8c'},
 {x:arena.x,z:arena.z,label:'쿠션 링',color:'#e1b2ac'},
 {x:village.x,z:village.z,label:'솔방울 마을',color:'#d9c49a'},
 ...terrainRegions,
 {x:trampolinePark.x,z:trampolinePark.z-24,label:'통통 공원'},
 {x:stage.x,z:stage.z-20,label:'노을 무대'},
 {x:carousel.x,z:carousel.z-19,label:'회전목마 광장'},
 {x:1,z:340,label:'노을 마을'},
 {x:crossroads.x,z:crossroads.z-12,label:'갈림길'},
 {x:skatePark.x,z:skatePark.z-18,label:'바람 스케이트장'},
 {x:maze.x,z:maze.z-20,label:'초록 미로'},
 {x:flowerClock.x,z:flowerClock.z-20,label:'꽃시계 광장'},
 {x:waterGarden.x,z:waterGarden.z-16,label:'물빛 정원'},
 {x:72,z:-362,label:'들꽃 마을'},
 ...lakes.map(l=>({x:l.x,z:l.z,label:l.label})),
 ...cityRegions,
 ...jungleRegions
]
// Planters, market stalls and padded obstacles leave irregular paths between them.
export const planters = [[-37,27],[-27,28],[-36,38],[-26,36]]
export const stalls = [[-37.5,-27],[-26.5,-27],[-37.5,-37],[-26.5,-37]]
export const bumpers = [[38,26],[52,25],[40,40],[53,36]]
// Round paved places (and the rectangular ones) that scenery keeps out of.
const placeRings = [{x:0,z:0,r:6.6},{...pond,r:9},{...arena,r:10.5},{...market,r:9.5},{...garden,r:9.5},
 {...gateway,r:gateway.r+1},{...trampolinePark,r:trampolinePark.r+1},{...carousel,r:carousel.r+1},{...crossroads,r:crossroads.r+1},
 {...flowerClock,r:flowerClock.r+1},...lakes.map(l=>({...l,r:l.r+2.5}))]
const placeRects = [stage,skatePark,waterGarden,{...maze,w:maze.half+1,d:maze.half+1}]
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
export const carouselBody = {x:carousel.x,z:carousel.z,r:5.6}
export const clockPost = {x:flowerClock.x,z:flowerClock.z,r:.7}
export const gardenPool = {x:waterGarden.x,z:waterGarden.z,w:14,d:4.6}
export const stageWall = {x:stage.x,z:stage.z-9.4,w:9.5,d:.35}
// The gate where the plaza road meets the city.
export const cityGate = [{x:146,z:-45.6,r:.75},{x:146,z:-34.4,r:.75}]

// True when a decoration at (x,z) with the given clearance stays off roads, plazas and houses
// (inside the plaza zone: the city and the jungle place their own).
export function openGround(x, z, clearance = 1) {
 if (Math.abs(z) > halfSize - 3 || x < jungleEdge + 2 || x > cityEdge - 3) return false
 if (isNearRoad(x,z,clearance)||riverFlow(x,z)) return false
 if (warps.some(w=>Math.hypot(x-w.x,z-w.z)<4+clearance))return false
 if (placeRings.some(p => Math.hypot(x - p.x, z - p.z) < p.r + clearance - 1)) return false
 if (placeRects.some(p => Math.abs(x-p.x)<p.w+clearance && Math.abs(z-p.z)<p.d+clearance)) return false
 if (Math.hypot(x-cityGate[0].x,z+40)<8+clearance) return false
 return !houses.some(([hx,hz]) => Math.abs(x - hx) < house.w + clearance + .5 && Math.abs(z - hz) < house.d + clearance + 2)
}
// Extra trees for the outer band, placed deterministically so server and client agree.
function outerTrees() {
 const list = []
 for (let i = 0; i < 160 && list.length < 46; i++) {
  const a = i * 2.399, r = 50 + (i * 37 % 14)
  const x = Math.round(Math.cos(a) * r * 10) / 10, z = Math.round(Math.sin(a) * r * 10) / 10
  if (!openGround(x, z, 1.6)) continue
  if ([...baseTrees, ...list].some(([tx,tz]) => Math.hypot(x - tx, z - tz) < 4.2)) continue
  list.push([x, z])
 }
 return list
}
// Irregular stands of trees, with clearings for paths, springs and rock climbing.
function grove(region,count,seed) {
 const list=[]
 for(let i=0;i<count*5 && list.length<count;i++){
  const a=i*2.399+seed,r=region.r*(.13+.81*((i*37)%101)/101)
  const x=Math.round((region.x+Math.cos(a)*r)*10)/10,z=Math.round((region.z+Math.sin(a)*r)*10)/10
  if(!openGround(x,z,1.2)||Math.hypot(x+92,z+100)<6||Math.hypot(x-70,z-48)<7)continue
  if(list.some(([tx,tz])=>Math.hypot(x-tx,z-tz)<3.35))continue
  list.push([x,z])
 }
 return list
}
// Woods filling the new bands north and south of the old map, with glades left open.
function bandWoods(seed){
 const rand=random(seed),list=[]
 for(let gx=jungleEdge+6;gx<cityEdge-6;gx+=10)for(let gz=-halfSize+6;gz<halfSize-6;gz+=10){
  const x=+(gx+(rand()-.5)*7).toFixed(1),z=+(gz+(rand()-.5)*7).toFixed(1),glade=rand()
  if(Math.abs(gz)<142&&Math.abs(gx)<128)continue
  // Glades: a gentle wave of open meadow so the woods are clumps, not a carpet.
  if(Math.sin(x*.045)+Math.cos(z*.05)+glade*.6>.9)continue
  if(!openGround(x,z,2.4))continue
  list.push([x,z])
 }
 return list
}
const woodland = grove(forest,42,1)
const fruitTrees = grove(orchard,18,3)
const outerTreesList = outerTrees().filter(([x,z])=>!inCircle(x,z,arena))
const oldTrees = [...baseTrees,...outerTreesList,...woodland,...fruitTrees]
const bandTrees = bandWoods(515).filter(([x,z])=>!oldTrees.some(([tx,tz])=>Math.hypot(x-tx,z-tz)<4))
// Knockable trees: the plaza's first, then the jungle's (the client draws those as jungle trees).
export const trees = [...oldTrees,...bandTrees,...jungleTrees]
export const firstJungleTree = trees.length - jungleTrees.length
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
 if(Math.abs(z)>halfSize-4||x<jungleEdge+3||x>cityEdge-4)return false
 if(riverFlow(x,z)||bridges.some(b=>Math.hypot(x-b.x,z-b.z)<b.length/2+2))return false
 if(lakes.some(l=>Math.hypot(x-l.x,z-l.z)<l.r+1.2))return false
 if(nearHouse(x,z,clear)||nearTree(x,z,clear+.8))return false
 if(warps.some(w=>Math.hypot(x-w.x,z-w.z)<3.2+clear))return false
 if(ledges.some(l=>Math.abs(x-l.x)<l.w+clear&&Math.abs(z-l.z)<l.d+clear))return false
 if(boulders.some(([bx,bz,r])=>Math.hypot(x-bx,z-bz)<r+clear))return false
 if(tents.some(([tx,tz])=>Math.abs(x-tx)<2.4+clear&&Math.abs(z-tz)<1.9+clear))return false
 return !roads.some(r=>distanceToLine(x,z,r.points)<r.width/2+.4+clear*.5)
}
const plazaBenches=[
 // Fountain plaza: on the paving's edge between the three roads that leave it.
 ...ring({x:0,z:0},7.2,[deg(270),deg(240),deg(300)]),
 ...ring({x:0,z:0},9.6,[deg(50),deg(130)]),
 ...ring(pond,pond.r+2.2,[deg(200),deg(250),deg(130)]),
 ...ring(garden,10.6,[deg(250),deg(290),deg(110),deg(70)]),
 ...ring(trampolinePark,trampolinePark.r-1.6,[deg(225),deg(315),deg(135),deg(45)]),
 ...ring(carousel,carousel.r-2,[deg(0),deg(60),deg(120),deg(180),deg(240),deg(300)]),
 ...ring(crossroads,crossroads.r-1.4,[deg(135),deg(45)]),
 ...ring(flowerClock,flowerClock.r-1.6,[deg(45),deg(135),deg(225),deg(315)]),
 ...ring(gateway,gateway.r-1.5,[deg(200),deg(320)]),
 // The stage's audience: rows facing the stage.
 ...[[-51,287],[-45,287],[-39,287],[-51,291.5],[-45,291.5],[-39,291.5],[-48,296],[-42,296]].map(([x,z])=>[x,z,Math.PI]),
 // The water garden: along both long sides of the pool, facing it.
 ...[-92,-80,-68].flatMap(x=>[[x,waterGarden.z-8,0],[x,waterGarden.z+8,Math.PI]]),
 // Skate park: spectators on the south edge.
 ...[-78,-62].map(x=>[x,skatePark.z+12.4,Math.PI]),
 // Lake shores, looking out over the water.
 ...lakes.flatMap(l=>ring(l,l.r+3.4,[deg(150),deg(110),deg(70)]))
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
   if(besideOneRoad(x,z)&&freeSpot(x,z,1.2))list.push([x,z,Math.atan2(-nx,-nz)])
  }
 })
 return list
}
export const benches=[...plazaBenches.filter(([x,z])=>freeSpot(x,z,1.1)),...roadBenches()].filter(([x,z],i,all)=>!all.slice(0,i).some(([ox,oz])=>Math.hypot(x-ox,z-oz)<2.6))
// Street lamps along the paved roads: every ~22 units, alternating sides, the lamp's arm over
// the road. Skipped at crossings, bridges, houses and trees. Each [x, z, yaw] (yaw faces the road).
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
 for(const place of [trampolinePark,carousel,flowerClock,gateway])for(const [x,z] of ring(place,place.r-.6,[deg(0),deg(90),deg(180),deg(270)])){
  if(roads.some(r=>distanceToLine(x,z,r.points)<r.width/2+.6)||benches.some(([bx,bz])=>Math.hypot(x-bx,z-bz)<2))continue
  lamps.push([x,z,facing(x,z,place.x,place.z)])
 }
}

// Obstacles with a `top` can be jumped onto and stood on; the rest are walls.
// Wall segments of a house (local centre and half extents), plus solid furniture.
function houseWalls() {
 const {w,d,doorX,doorHalf} = house, t = .1
 const left = doorX - doorHalf, right = doorX + doorHalf
 return [
  {x:0, z:-d + t, w, d:t},
  {x:-w + t, z:0, w:t, d},
  {x:w - t, z:0, w:t, d},
  {x:(-w + left) / 2, z:d - t, w:(left + w) / 2, d:t},
  {x:(right + w) / 2, z:d - t, w:(w - right) / 2, d:t},
  {x:1.75, z:-1.3, w:.72, d:.95, top:.6, furniture:0},  // bed
  {x:-1.45, z:-1.75, w:.8, d:.38, top:.9, furniture:1}  // dresser
 ]
}
export const doors = houses.map(([x,z]) => ({x:x + house.doorX, z:z + house.d - .1}))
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
export const props = [
 ...trees.map(([x,z])=>({kind:'tree', x, z, r:.6, power:2, house:-1})),
 ...houses.flatMap(([hx,hz],index)=>furniture.map(f=>({...f, x:hx+f.x, z:hz+f.z, power:1, house:index})))
]
const propOf = (index, piece) => trees.length + index*furniture.length + piece
// A knocked-over prop stops blocking: open.knocked (a Set of prop ids) lists them.
const ignored = (o, open) => (o.door!==undefined && open && open[o.door]) || (o.prop!==undefined && open?.knocked?.has(o.prop))
// Solid parts of the five walk-in towers (with the storey each belongs to).
export const towerSolids = towers.map(t=>towerParts(t))
export const obstacles = [
 {x:0,z:0,r:2.1}, // fountain at the road crossing
 pond,
 ...lakes.map(({x,z,r})=>({x,z,r})),
 ...ledges,
 ...tents.map(([x,z])=>({x,z,w:2.35,d:1.8})),
 windmill,
 ...boulders.map(([x,z,r])=>({x,z,r:r*.74})),
 ...trees.map(([x,z],i)=>({x,z,r:i>=firstJungleTree?.45:.5,prop:i})),
 ...houses.flatMap(([hx,hz],index)=>[
  ...houseWalls().map(o=>({...o,x:hx+o.x,z:hz+o.z,house:index,...(o.furniture!==undefined?{prop:propOf(index,o.furniture)}:{})})),
  {x:doors[index].x,z:doors[index].z,w:house.doorHalf,d:.1,house:index,door:index}
 ]),
 ...benches.map(([x,z,yaw])=>({x,z,w:1.11,d:.44,top:.7,...(yaw?{yaw}:{})})),
 ...lamps.map(([x,z])=>({x,z,r:.16})),
 ...planters.map(([x,z])=>({x,z,w:1.5,d:.8,top:.72})),
 ...stalls.map(([x,z])=>({x,z,w:1.8,d:.95})),
 ...bumpers.map(([x,z])=>({x,z,r:.75,top:1})),
 ...mazeWalls,
 carouselBody,clockPost,gardenPool,stageWall,...cityGate,
 ...cityObstacles,
 ...jungleObstacles,
 ...towerSolids.flat().map(({x,z,w,d,top,bottom})=>({x,z,w,d,top,bottom}))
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
 if (Math.max(Math.abs(x),Math.abs(z))>halfSize-playerRadius) return false
 return !nearObstacles(x,z).some(o=>{
  if(ignored(o,open))return false
  // Kerbs are walked over (and stood on: see groundAt).
  if(o.top!==undefined && (y+step>=o.top-.001||o.top<=.2))return false
  if(o.bottom!==undefined && y+bodyHeight<=o.bottom+.001)return false
  return overlaps(o,x,z,playerRadius)
 })
}
// A wider round body (a car's bumper circle): every obstacle on the ground blocks it, low ones
// too; floors and stairs overhead do not.
export function circleBlocked(x,z,radius,open) {
 if (Math.max(Math.abs(x),Math.abs(z))>halfSize-radius) return true
 for(let ix=cellIndex(x-radius);ix<=cellIndex(x+radius);ix++)
  for(let iz=cellIndex(z-radius);iz<=cellIndex(z+radius);iz++)
   for(const o of cells.get(cellKey(ix,iz))??noObstacles){
    if(ignored(o,open)||o.bottom>1.2)continue
    if(overlaps(o,x,z,radius))return true
   }
 return false
}
// Height of whatever a duck centred at (x,z) stands on: 0 for the ground, or the top of a
// bench/step/floor... no higher than y (half the body must be over it, so ducks drop off edges).
export function groundAt(x,z,y=Infinity,open) {
 let ground=0
 for(const o of nearObstacles(x,z))if(o.top!==undefined && !ignored(o,open) && o.top<=y+.001 && o.top>ground && overlaps(o,x,z,playerRadius*.5))ground=o.top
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
 const low=(position.y||0)<.4
 const current=low?riverFlow(position.x,position.z):null
 const scale=low&&!dodging?(mudAt(position.x,position.z)?.59:current?.67:boostAt(position.x,position.z)?1.52:1):1
 const wind=!low&&inCircle(position.x,position.z,windField)?windField:null
 moveAcross(position,dx*scale+((current?.x??0)*2.15+(wind?.dx??0))*dt,
  dz*scale+((current?.z??0)*2.15+(wind?.dz??0))*dt,open)
}
// Reflect a landing, including each return from a previous bounce. Walking onto a
// pad does not launch the player; a jump or a fall is required.
export function fall(state,dt,open) {
 state.bounced=false
 const floor=groundAt(state.x,state.z,state.y+(state.vy>0?0:stepUp),open)
 if(state.vy<=0 && state.y<=floor+.001){state.y=floor;state.vy=0;return false}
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
  const pad=floor===0?bounceAt(state.x,state.z):undefined
  state.y=floor
  state.vy=pad&&nextVy< -2?pad.velocity:0
  state.bounced=state.vy>0
  return state.bounced
 }
 state.y=nextY;state.vy=nextVy
 return true
}
// Standing on something (or the ground), so a jump may start.
export const grounded=(state,open)=>state.vy<=0 && state.y<=groundAt(state.x,state.z,state.y+stepUp,open)+.02
// The nearest door within reach, or -1.
export function doorNear(x,z,reach=2.1) {
 let best=-1,bestDistance=reach
 doors.forEach((door,index)=>{const distance=Math.hypot(x-door.x,z-door.z);if(distance<bestDistance){best=index;bestDistance=distance}})
 return best
}
// Index of the house whose inside contains (x,z), or -1.
export function houseAt(x,z) {
 return houses.findIndex(([hx,hz])=>Math.abs(x-hx)<house.w&&Math.abs(z-hz)<house.d)
}
