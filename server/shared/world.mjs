export const halfSize = 66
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
 [-8,-5],[9,4],[-14,12],[17,-8],[-19,-8],[20,14],[-20,11],[40,-15],[-40,-16],
 [-44,-33],[-32,-44],[-17,-38],[13,-39],[36,-42],[45,-22],[-44,29],[-45,38],
 [-14,39],[15,40],[41,43],[44,21],[21,-24],[-14,-30],[-39,14],[31,47],[-47,-5]
]
// Enterable houses. Each faces +z with its door on the left of the front wall.
export const house = {w:3, d:2.4, doorX:-1.1, doorHalf:.78}
export const houses = [[-12,-12],[13,-13],[-17,-22],[-48,-12],[-50,-44],[12,-52],[22,-54],[46,-52],[56,-50],
 [-14,52],[-24,54],[48,10],[57,-10]]
export const benches = [[-6,-3],[6,-3],[-7,6],[7,6],[23,-12],[30,-12],[-36,21],[20,36],[20,26],[-6,48],[40,-44],[-52,-30]]
// Each area sits exactly on a road crossing (roads run along -32, 0 and 32).
export const pond = {x:32,z:-32,r:8.1}
export const arena = {x:32,z:32,r:9.5}
export const market = {x:-32,z:-32}
export const garden = {x:-32,z:32}
export const village = {x:34,z:-53}
export const regions = [
 {x:0,z:0,label:'분수 광장',color:'#efd6a4'},
 {x:market.x,z:market.z,label:'달빛 장터',color:'#f2b98f'},
 {x:pond.x,z:pond.z,label:'물결 연못',color:'#93d4ce'},
 {x:garden.x,z:garden.z,label:'토끼풀 정원',color:'#bfce8c'},
 {x:arena.x,z:arena.z,label:'쿠션 링',color:'#e1b2ac'},
 {x:village.x,z:village.z,label:'솔방울 마을',color:'#d9c49a'}
]
// Placed symmetrically in the four corners between the crossing roads.
export const planters = [[-37,27],[-27,27],[-37,37],[-27,37]]
export const stalls = [[-37.5,-27],[-26.5,-27],[-37.5,-37],[-26.5,-37]]
export const bumpers = [[26,26],[38,26],[26,38],[38,38]]
export const roads = [-32,0,32]
const placeRings = [{x:0,z:0,r:6.6},{...pond,r:9},{...arena,r:10.5},{...market,r:9.5},{...garden,r:9.5}]

// True when a decoration at (x,z) with the given clearance stays off roads, plazas and houses.
export function openGround(x, z, clearance = 1) {
 if (Math.max(Math.abs(x), Math.abs(z)) > halfSize - 2) return false
 if (roads.some(o => Math.abs(x - o) < 2.05 + clearance || Math.abs(z - o) < 2.05 + clearance)) return false
 if (placeRings.some(p => Math.hypot(x - p.x, z - p.z) < p.r + clearance - 1)) return false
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
export const trees = [...baseTrees, ...outerTrees()]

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
  {x:1.75, z:-1.3, w:.72, d:.95, top:.6},  // bed
  {x:-1.45, z:-1.75, w:.8, d:.38, top:.9}  // dresser
 ]
}
export const doors = houses.map(([x,z]) => ({x:x + house.doorX, z:z + house.d - .1}))
export const obstacles = [
 {x:0,z:0,r:2.1}, // fountain at the road crossing
 pond,
 ...trees.map(([x,z])=>({x,z,r:.5})),
 ...houses.flatMap(([hx,hz],index)=>[
  ...houseWalls().map(o=>({...o,x:hx+o.x,z:hz+o.z,house:index})),
  {x:doors[index].x,z:doors[index].z,w:house.doorHalf,d:.1,house:index,door:index}
 ]),
 ...benches.map(([x,z])=>({x,z,w:1.11,d:.44,top:.7})),
 ...planters.map(([x,z])=>({x,z,w:1.5,d:.8,top:.72})),
 ...stalls.map(([x,z])=>({x,z,w:1.8,d:.95})),
 ...bumpers.map(([x,z])=>({x,z,r:.75,top:1}))
]
const overlaps=(o,x,z,radius)=>'r' in o
 ? Math.hypot(x-o.x,z-o.z)<o.r+radius
 : Math.hypot(Math.max(0,Math.abs(x-o.x)-o.w),Math.max(0,Math.abs(z-o.z)-o.d))<radius
// open: door states indexed like `doors` (truthy = open). Omitted means every door is closed.
// y: the feet height; an obstacle whose top is at or below the feet does not block.
export function clearAt(x,z,open,y=0) {
 if (Math.max(Math.abs(x),Math.abs(z))>halfSize-playerRadius) return false
 return !obstacles.some(o=>{
  if(o.door!==undefined && open && open[o.door])return false
  if(o.top!==undefined && y>=o.top-.001)return false
  return overlaps(o,x,z,playerRadius)
 })
}
// Height of whatever a duck centred at (x,z) stands on: 0 for the ground, or the top of a
// bench/planter/... it is over (half the body must be over it, so ducks drop off edges).
export function groundAt(x,z,y=Infinity) {
 let ground=0
 for(const o of obstacles)if(o.top!==undefined && o.top<=y+.001 && o.top>ground && overlaps(o,x,z,playerRadius*.5))ground=o.top
 return ground
}
export function moveAcross(position,dx,dz,open) {
 const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.22))
 const y=position.y||0
 for(let step=0;step<steps;step++) {
  if(clearAt(position.x+dx/steps,position.z,open,y))position.x+=dx/steps
  if(clearAt(position.x,position.z+dz/steps,open,y))position.z+=dz/steps
 }
}
// Vertical motion for one step: gravity, then land on the ground or on top of something.
// state: {x,z,y,vy}. Returns true while airborne.
export function fall(state,dt) {
 const floor=groundAt(state.x,state.z,state.y)
 if(state.vy<=0 && state.y<=floor+.001){state.y=floor;state.vy=0;return false}
 state.vy-=gravity*dt
 state.y+=state.vy*dt
 if(state.y<=floor){state.y=floor;state.vy=0;return false}
 return true
}
// Standing on something (or the ground), so a jump may start.
export const grounded=state=>state.vy<=0 && state.y<=groundAt(state.x,state.z,state.y)+.02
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
