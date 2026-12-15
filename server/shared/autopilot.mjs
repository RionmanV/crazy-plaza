// 자율 주행: a vehicle driving itself to a spot picked on the map — the 사이버트럭's autopilot and
// a 비서봇 at the wheel use the same code (the server drives; screens only draw the route).
//  planRoute – A* over a 4 m grid of the whole map. A cell is open when a car fits there (some
//              way round) and it is not deep water. What a step costs: the city's asphalt and the
//              plaza's roads and trails 1, open ground 3, a city sidewalk or square 9 (so in town
//              the route keeps to the streets), and more next to trees, lamps and walls (so it
//              keeps clear of them). Cells are worked out the first time a search reaches them and
//              remembered (the scenery does not move). `avoid`: cells found blocked on the way.
//  autoSteer – follows the route by looking a little ahead, slowing for bends, for the goal and
//              for anyone standing in the way. Stuck: it notes the spot in front as blocked,
//              backs up and plans again around it.
import {carBlocked,specOf,velocityOf} from './cars.mjs'
import {waterDepth,circleBlocked} from './world.mjs'
import {onPath,rightLaneAt} from './terrain.mjs'
import {insideMap} from './map-layout.mjs'
import {inCity,buildingAt} from './city.mjs'
import {insideBuilding} from './buildings.mjs'
import {center} from './center.mjs'
import {houseAt} from './world.mjs'
import {inSwamp,bogsDown} from './swamps.mjs'
// Under a roof: a city building, the 크레이지 센터 or a house (a car never goes in, nor is set down there).
export const indoors = (x, z) => buildingAt(x, z, .6) >= 0 || insideBuilding(center, x, z, .6) || houseAt(x, z) >= 0

export const routeCell = 4
// Per kind of vehicle (a 사이버트럭 is wider and longer than a small car): key -> what a step
// into the cell costs (Infinity: blocked), and which steps between cells the body fits through.
const byKind = new Map()
const memo = kind => {let m = byKind.get(kind); if (!m) byKind.set(kind, m = {cells: new Map(), edges: new Map()}); return m}
const keyOf = (gx, gz) => (gx + 512) * 1024 + (gz + 512)
const blocked = Infinity
function cellCost(gx, gz, avoid, kind = 'car') {
 const key = keyOf(gx, gz)
 if (avoid?.has(key)) return blocked
 const cells = memo(kind).cells
 let cost = cells.get(key)
 if (cost === undefined) {
  const x = (gx + .5) * routeCell, z = (gz + .5) * routeCell
  const fits = yaw => !carBlocked({kind}, x, z, yaw)
  if (!insideMap(x,z,4) || waterDepth(x, z) > .45 || indoors(x, z)) cost = blocked
  else if (!fits(0) && !fits(Math.PI / 2) && !fits(Math.PI / 4) && !fits(-Math.PI / 4)) cost = blocked
  else {
   const town = inCity(x, z, 4)
   cost = onPath(x, z) ? 1 : town ? 9 : 3
   // 늪: round it if there is a way (the 레토나 goes straight through).
   if (bogsDown(kind) && inSwamp(x, z)) cost += 12
   // Something solid close by (a street tree, a lamp, a wall): keep away if there is room.
   if (circleBlocked(x, z, 2.2)) cost += 6
   else if (circleBlocked(x, z, 3.4)) cost += 2
  }
  cells.set(key, cost)
 }
 return cost
}
const toCell = v => Math.floor(v / routeCell)
const centre = g => (g + .5) * routeCell
// Whether the body, pointing from a to b, fits all along the straight line between them
// (checked every 1.2 m): nothing solid in the way, no deep water, not under a roof.
export function lineClear(kind, ax, az, bx, bz) {
 const d = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(bx - ax, bz - az), n = Math.max(1, Math.ceil(d / 1.2))
 for (let k = 1; k <= n; k++) {
  const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n
  if (waterDepth(x, z) > .45 || indoors(x, z) || carBlocked({kind}, x, z, yaw)) return false
 }
 return true
}
// A step from one cell to the next: the body must fit on the way (half-way and at the far
// cell's middle), pointing the way it moves — not just at some angle in each cell.
function stepFits(gx, gz, dx, dz, kind) {
 const edges = memo(kind).edges, key = keyOf(gx, gz) * 9 + (dx + 1) * 3 + (dz + 1)
 let ok = edges.get(key)
 if (ok === undefined) {
  const yaw = Math.atan2(dx, dz), x = centre(gx), z = centre(gz)
  ok = !carBlocked({kind}, x + dx * routeCell / 2, z + dz * routeCell / 2, yaw) && !carBlocked({kind}, x + dx * routeCell, z + dz * routeCell, yaw)
  edges.set(key, ok)
 }
 return ok
}
// The nearest open cell to (x, z), looking out a few rings; null when there is none.
function openNear(x, z, avoid, kind) {
 const gx = toCell(x), gz = toCell(z)
 for (let r = 0; r <= 4; r++) {
  let best = null, bestD = Infinity
  for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
   if (Math.max(Math.abs(dx), Math.abs(dz)) !== r || cellCost(gx + dx, gz + dz, avoid, kind) === blocked) continue
   const d = Math.hypot(centre(gx + dx) - x, centre(gz + dz) - z)
   if (d < bestD) {bestD = d; best = [gx + dx, gz + dz]}
  }
  if (best) return best
 }
 return null
}
// A small binary heap of [priority, key].
class Heap {
 items = []
 push(p, v) {const a = this.items; a.push([p, v]); let i = a.length - 1; while (i) {const j = (i - 1) >> 1; if (a[j][0] <= a[i][0]) break;[a[i], a[j]] = [a[j], a[i]]; i = j}}
 pop() {
  const a = this.items, top = a[0], last = a.pop()
  if (a.length) {a[0] = last; let i = 0; for (;;) {const l = i * 2 + 1, r = l + 1; let m = i; if (l < a.length && a[l][0] < a[m][0]) m = l; if (r < a.length && a[r][0] < a[m][0]) m = r; if (m === i) break;[a[i], a[m]] = [a[m], a[i]]; i = m}}
  return top
 }
 get size() {return this.items.length}
}
const steps = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]
// Way points [[x, z], …] from near (fromX, fromZ) to (toX, toZ), the last one the goal itself;
// null when no way is found (within `budget` cells looked at).
export function planRoute(fromX, fromZ, toX, toZ, budget = 80000, avoid = null, kind = 'car') {
 const start = openNear(fromX, fromZ, null, kind), goal = openNear(toX, toZ, avoid, kind)
 if (!start || !goal) return null
 const goalKey = keyOf(...goal), startKey = keyOf(...start)
 const h = (gx, gz) => Math.hypot(gx - goal[0], gz - goal[1]) * 1.15
 const cost = new Map([[startKey, 0]]), from = new Map(), heap = new Heap()
 heap.push(h(...start), startKey)
 const unkey = k => [Math.floor(k / 1024) - 512, k % 1024 - 512]
 let seen = 0, found = false
 while (heap.size && seen < budget) {
  const [, key] = heap.pop()
  if (key === goalKey) {found = true; break}
  seen++
  const [gx, gz] = unkey(key), here = cost.get(key)
  for (const [dx, dz] of steps) {
   const nx = gx + dx, nz = gz + dz, price = cellCost(nx, nz, avoid, kind)
   if (price === blocked) continue
   // No cutting corners past something solid, and the body must fit on the way over.
   if (dx && dz && (cellCost(gx + dx, gz, avoid, kind) === blocked || cellCost(gx, gz + dz, avoid, kind) === blocked)) continue
   if (!stepFits(gx, gz, dx, dz, kind)) continue
   const step = (dx && dz ? Math.SQRT2 : 1) * price
   const nk = keyOf(nx, nz), next = here + step
   if (next < (cost.get(nk) ?? Infinity)) {cost.set(nk, next); from.set(nk, key); heap.push(next + h(nx, nz), nk)}
  }
 }
 if (!found) return null
 const cellsBack = []
 for (let k = goalKey; k !== undefined; k = from.get(k)) cellsBack.push(unkey(k))
 const path = cellsBack.reverse(), route = path.map(([gx, gz]) => [centre(gx), centre(gz)])
 const price = path.map(([gx, gz]) => cellCost(gx, gz, avoid, kind))
 // Straighten: from each way point, jump to the furthest one further on that the body reaches
 // in a straight line without leaving the kind of ground the route was on (no shortcut across
 // a sidewalk or past a tree the route went round).
 const lean = [route[0]]
 for (let i = 0; i < route.length - 1;) {
  let j = i + 1, worst = price[i]
  for (let k = i + 1; k < route.length && k - i <= 12; k++) {
   worst = Math.max(worst, price[k])
   if (k - i > 1 && !shortcut(route[i], route[k], worst, avoid, kind)) break
   j = k
  }
  lean.push(route[j]); i = j
 }
 if(lean.length>1&&shortcut([fromX,fromZ],lean[1],Infinity,avoid,kind))lean.shift()
 const last=lean.at(-1)
 if(Math.hypot(last[0]-toX,last[1]-toZ)>.01&&shortcut(last,[toX,toZ],Infinity,avoid,kind))lean.push([toX,toZ])
 // Every vehicle keeps to the right of the centre line on a two-way road (the taxi's way).
 const shifted=[],width=specOf({kind}).w
 let a=[fromX,fromZ]
 for(const b of lean){
  const dx=b[0]-a[0],dz=b[1]-a[1],distance=Math.hypot(dx,dz)
  if(distance>14){
   const lane=t=>rightLaneAt(a[0]+dx*t,a[1]+dz*t,dx/distance,dz/distance,width)
   const first=lane(.32),last=lane(.68)
   if(first&&last&&shortcut(a,first,Infinity,avoid,kind)&&shortcut(first,last,Infinity,avoid,kind)&&shortcut(last,b,Infinity,avoid,kind))
    shifted.push(first,last)
  }
  shifted.push(b);a=b
 }
 return shifted
}
// A straight line from a to b whose cells cost no more than `worst` and that the body fits along.
function shortcut(a, b, worst, avoid, kind) {
 const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / 1.5)
 for (let k = 1; k < n; k++) {
  const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n
  if (avoid?.has(keyOf(toCell(x),toCell(z))) || cellCost(toCell(x), toCell(z), avoid, kind) > worst) return false
 }
 return lineClear(kind, a[0], a[1], b[0], b[1])
}
// Whether `o` lies within `reach` of the route over the next `ahead` metres from the car.
function onRouteAhead(route, i, car, o, reach, ahead) {
 let ax = car.x, az = car.z, left = ahead
 for (let k = i; k < route.length && left > 0; k++) {
  const [bx, bz] = route[k], dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz) || 1e-6
  const t = Math.max(0, Math.min(1, ((o.x - ax) * dx + (o.z - az) * dz) / (len * len)))
  if (Math.hypot(ax + dx * t - o.x, az + dz * t - o.z) < reach) return true
  left -= len; ax = bx; az = bz
 }
 return false
}
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a))
// Where to aim while passing o on side (1 right, -1 left): beside it and a car's length beyond.
function passPoint(car,o,spec,side,beyond){
 const os=specOf(o),fx=Math.sin(car.yaw),fz=Math.cos(car.yaw),rx=-fz,rz=fx,lat=(spec.w+os.w+.9)*side
 return [o.x+rx*lat+fx*beyond,o.z+rz*lat+fz*beyond]
}
function sideFree(car,o,spec,side,others){
 const kind=car.kind??'car',os=specOf(o)
 const beside=passPoint(car,o,spec,side,0),past=passPoint(car,o,spec,side,os.l+spec.l+4)
 if(!lineClear(kind,car.x,car.z,beside[0],beside[1])||!lineClear(kind,beside[0],beside[1],past[0],past[1]))return false
 return !others.some(c=>c!==o&&[beside,past].some(([x,z])=>Math.hypot(c.x-x,c.z-z)<spec.w+specOf(c).w+1.2))
}
function overtake(car,auto,spec,others,dt){
 const fx=Math.sin(car.yaw),fz=Math.cos(car.yaw)
 if(auto.pass){
  const o=others.find(c=>c.id===auto.pass.id)
  const along=o?(o.x-car.x)*fx+(o.z-car.z)*fz:-Infinity
  if(!o||along<-(spec.l+specOf(o).l+.5)||auto.time>auto.pass.until)auto.pass=null
  else{
   const p=passPoint(car,o,spec,auto.pass.side,specOf(o).l+spec.l+4)
   if(lineClear(car.kind??'car',car.x,car.z,p[0],p[1]))return p
   auto.pass=null
  }
 }
 let slowest=null
 const top=auto.top??spec.top
 for(const o of others){
  const os=specOf(o),dx=o.x-car.x,dz=o.z-car.z,along=dx*fx+dz*fz,side=Math.abs(dx*fz-dz*fx)
  if(along<=0||along>spec.l+os.l+12||side>=spec.w+os.w+.35)continue
  const m=velocityOf(o),v=m.x*fx+m.z*fz
  if(v<1.5||v>top-3)continue
  if(!slowest||along<slowest.along)slowest={o,along}
 }
 if(!slowest){auto.behind=null;return null}
 auto.behind=auto.behind?.id===slowest.o.id?{id:slowest.o.id,t:auto.behind.t+dt}:{id:slowest.o.id,t:0}
 if(auto.behind.t<1.2)return null
 auto.behind=null
 const side=[1,-1].find(s=>sideFree(car,slowest.o,spec,s,others))
 if(!side)return null
 auto.pass={id:slowest.o.id,side,until:auto.time+9}
 return passPoint(car,slowest.o,spec,side,specOf(slowest.o).l+spec.l+4)
}
export function replanAuto(car,auto){
 auto.replan=false
 const rejoin=auto.loop?auto.route.findIndex(([x,z],i)=>i>auto.i&&Math.hypot(x-car.x,z-car.z)>=18):-1
 const [x,z]=auto.route[rejoin]??auto.goal
 const detour=planRoute(car.x,car.z,x,z,undefined,auto.avoid,car.kind??'car')
 if(!detour)return false
 const route=rejoin<0?detour:[...detour,...auto.route.slice(rejoin+1)]
 Object.assign(auto,{route,i:0,checkAt:0,clear:undefined})
 return true
}
// One tick of driving along auto.route: returns {gas, steer, done}. auto keeps its own state
// (index, stuck timer). bodies: [{x, z}] of whoever might be in the way.
export function autoSteer(car, auto, dt, bodies = [], others = []) {
 // Every vehicle drives the same way (what used to be the taxi's rules).
 const spec = specOf(car), route = auto.route, speed = car.speed ?? 0, taxi=true
 // A parked car (or one stopped) on the road ahead: its cells go off the route and the way is
 // planned again round it, before getting there. Cars on the move are slowed for below.
 auto.passed ??= new Map()
 for (const o of others) {
  const seen=auto.passed.get(o.id),motion=velocityOf(o)
  const aheadSpeed=Math.hypot(motion.x,motion.z)
  const slow=aheadSpeed<=(taxi?2.8:1)
  if (!slow||seen&&Math.hypot(seen.x-o.x,seen.z-o.z)<2 || Math.hypot(o.x-car.x,o.z-car.z)>30) continue
  if (!onRouteAhead(route, auto.i, car, o, spec.w + specOf(o).l * .6 + 1.4, 30)) continue
  auto.passed.set(o.id,{x:o.x,z:o.z}); auto.avoid ??= new Set()
  const os = specOf(o), fx = Math.sin(o.yaw ?? 0), fz = Math.cos(o.yaw ?? 0)
  // Every cell whose middle is close enough that this car would scrape it.
  const room = spec.w + os.w + 1.4
  for (const a of [-os.l, 0, os.l]) {
   const px = o.x + fx * a, pz = o.z + fz * a
   for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
    const gx = toCell(px) + dx, gz = toCell(pz) + dz
    if (Math.hypot(centre(gx) - px, centre(gz) - pz) < room) auto.avoid.add(keyOf(gx, gz))
   }
  }
  auto.replan = true
 }
 while(auto.i<route.length-1){
  const point=route[auto.i],next=route[auto.i+1]
  const distance=Math.hypot(point[0]-car.x,point[1]-car.z)
  if(distance>=6||(!auto.loop||taxi&&auto.avoid?.size)&&distance>1.5&&!shortcut([car.x,car.z],next,Infinity,auto.avoid,car.kind??'car'))break
  auto.i++
 }
 const [gx, gz] = route.at(-1), left = Math.hypot(gx - car.x, gz - car.z)
 if (left < 3.2 || auto.i >= route.length - 1 && left < 4.5) {
  return {gas: speed > .4 ? -1 : speed < -.4 ? 1 : 0, steer: 0, done: Math.abs(speed) < .5}
 }
 // Backing up out of a jam.
 if (auto.back > 0) {
  const fx=Math.sin(car.yaw),fz=Math.cos(car.yaw)
  const behind=(point,reach)=>{
   const dx=point.x-car.x,dz=point.z-car.z,along=dx*fx+dz*fz
   return along<0&&along>-spec.l-reach&&Math.abs(dx*fz-dz*fx)<spec.w+reach
  }
  const rearBlocked=bodies.some(p=>behind(p,1.2))||others.some(o=>behind(o,specOf(o).l+1))
  auto.back=rearBlocked?0:auto.back-dt
  if(auto.back<=0)auto.replan=true
  return {gas:rearBlocked?0:-1,steer:rearBlocked?0:auto.backSteer,done:false}
 }
 // Aim at the next way point at least 6 m off; never past one the car cannot reach in a
 // straight line from where it is (then aim at the next way point itself).
 let target = route.at(-1)
 for (let k = auto.i; k < route.length; k++) {
  const p = route[k]
  if (Math.hypot(p[0] - car.x, p[1] - car.z) >= 6) {target = p; break}
 }
 if (target !== route[auto.i] && (auto.checkAt = (auto.checkAt ?? 0) - dt) <= 0) {
  auto.checkAt = .25
  auto.clear = auto.loop&&!(taxi&&auto.avoid?.size)?lineClear(car.kind??'car',car.x,car.z,target[0],target[1]):shortcut([car.x,car.z],target,Infinity,auto.avoid,car.kind??'car')
 }
 if (auto.clear === false) target = route[auto.i]
 // Overtaking: behind something slower going the same way, past it on the outside (right)
 // when there is room there, else on the inside; stopped cars are planned round above.
 auto.time=(auto.time??0)+dt
 const passing=overtake(car,auto,spec,others,dt)
 if(passing)target=passing
 const diff = wrap(Math.atan2(target[0] - car.x, target[1] - car.z) - car.yaw)
 const steer = Math.max(-1, Math.min(1, -diff * 2.4))
 let want = Math.min(auto.top ?? spec.top, Math.abs(diff) > 1.1 ? 5 : Math.abs(diff) > .5 ? 10 : 20, 3 + left * .9)
 // Someone ahead: slow down, stop if they are close.
 const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw)
 let pedestrian=null
 for (const b of bodies) {
  const dx = b.x - car.x, dz = b.z - car.z, along = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx)
  if(along>0&&along<spec.l+8&&side<spec.w+1){
   if(along<spec.l+3){pedestrian=b;want=0}
   else want=Math.min(want,4)
  }
 }
 auto.pedestrianWait=pedestrian&&Math.abs(speed)<.8?(auto.pedestrianWait??0)+dt:0
 if(pedestrian&&auto.pedestrianWait>1.5){
  auto.pedestrianWait=0
  auto.avoid??=new Set()
  if(taxi){
   const room=spec.w+1.1
   for(const x of [-room,0,room])for(const z of [-room,0,room]){
    auto.avoid.add(keyOf(toCell(pedestrian.x+x),toCell(pedestrian.z+z)))
   }
  }else{
   const distance=Math.max(1,Math.hypot(pedestrian.x-car.x,pedestrian.z-car.z))
   const sideX=(pedestrian.z-car.z)/distance,sideZ=(car.x-pedestrian.x)/distance
   for(const offset of [-spec.w,0,spec.w]){
    auto.avoid.add(keyOf(toCell(pedestrian.x+sideX*offset),toCell(pedestrian.z+sideZ*offset)))
   }
  }
  auto.back=.75
  auto.backSteer=0
 }
 for (const o of others) {
  const os = specOf(o), dx = o.x - car.x, dz = o.z - car.z, along = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx)
  if(auto.pass?.id===o.id)continue
  if(!taxi){
   if(Math.abs(o.speed??0)>1&&along>0&&along<spec.l+os.l+10&&side<spec.w+os.w+.5)want=Math.min(want,along<spec.l+os.l+2?0:5)
   continue
  }
  const angle=o.yaw-car.yaw,cos=Math.abs(Math.cos(angle)),sin=Math.abs(Math.sin(angle))
  const width=os.w*cos+os.l*sin,length=os.l*cos+os.w*sin
  if(along<=0||along>spec.l+length+10||side>=spec.w+width+.35)continue
  // Only what is on the way (not a car parked beside the route, e.g. next to it in a car park).
  if(!onRouteAhead(route,auto.i,car,o,spec.w+width+.35,spec.l+length+10))continue
  const motion=velocityOf(o),aheadSpeed=Math.max(0,motion.x*fx+motion.z*fz)
  const clearance=along-spec.l-length
  want=Math.min(want,clearance<.9?0:aheadSpeed+Math.min(5,(clearance-.9)*2))
 }
 const brakeMargin=taxi?Math.min(2.5,want*.35):2.5
 const gas = want === 0 ? (speed > .3 ? -1 : 0) : speed < want ? 1 : speed > want + brakeMargin ? -1 : 0
 // Stuck against something or braking to a full stop behind a blocked lane.
 if ((gas>0||want===0&&!pedestrian)&&Math.abs(speed)<.8)auto.stuck=(auto.stuck??0)+dt;else auto.stuck=0
 if (auto.stuck > 1.3) {
  auto.stuck = 0; auto.back = 1.1; auto.backSteer = -Math.sign(steer || 1)
  // Whatever stopped it is in front: that cell (and the next one on) is off the next route.
  auto.avoid ??= new Set()
  for (const d of [spec.l + 1.5, spec.l + 4]) auto.avoid.add(keyOf(toCell(car.x + fx * d), toCell(car.z + fz * d)))
 }
 return {gas, steer, done: false}
}
