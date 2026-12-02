import test from 'node:test'
import assert from 'node:assert/strict'
import {clearAt,walkTerrain,fall,grounded,jumpSpeed,obstacles,benches,lamps,roads,houses,house,props,trees,halfSize,playerRadius,groundAt,doors} from '../shared/world.mjs'
import {towers,streetLamps,cityBenches,streetTrees,onAsphalt,buildings,blocks} from '../shared/city.mjs'
import {towerParts,storey,storeyAt} from '../shared/towers.mjs'
import {temple,templeStair,templeTop,treeLedges,giantTrees} from '../shared/jungle.mjs'
import {knockProp} from '../shared/props.mjs'
import {carSpawns,carBlocked} from '../shared/cars.mjs'
import {distanceToLine} from '../shared/curve.mjs'
import {warps,warpDestination,lakes} from '../shared/terrain.mjs'

// Walk a duck towards (x,z) the way the server does (60 ticks a second), up stairs and off steps.
function walkTo(body,x,z,limit=12){
 for(let t=0;t<limit;t+=1/60){
  const dx=x-body.x,dz=z-body.z,d=Math.hypot(dx,dz)
  if(d<.12)return true
  const step=Math.min(d,5/60)
  walkTerrain(body,dx/d*step,dz/d*step,1/60,[])
  fall(body,1/60,[])
 }
 return false
}
// A point in a tower's own frame (front +z) turned into the world.
function local(t,x,z){
 const c=Math.round(Math.cos(t.yaw)),s=Math.round(Math.sin(t.yaw))
 return [t.x+x*c+z*s,t.z-x*s+z*c]
}

test('every tower: walk in the door, climb the switchback stairs to each floor and onto the roof',()=>{
 for(const t of towers){
  const iw=t.w-.3,id=t.d-.3,lane=2.1,laneA=-iw+lane/2,laneB=-iw+lane*1.5
  const back=-id,landingEnd=back+1.6,front=landingEnd+3.3
  const [sx,sz]=local(t,0,t.d+2.5)
  const body={x:sx,z:sz,y:0,vy:0}
  fall(body,1/60,[])
  const go=(x,z,what)=>{const [wx,wz]=local(t,x,z);assert.ok(walkTo(body,wx,wz),`${t.name}: ${what} (stuck at y=${body.y.toFixed(2)})`)}
  go(0,id-1.2,'through the entrance')
  go(laneA,front+.8,'to the stairs')
  for(let k=0;k<t.floors;k++){
   const base=k*storey
   assert.ok(Math.abs(body.y-Math.max(base,.15))<.02,`${t.name}: on floor ${k}, y=${body.y}`)
   assert.equal(storeyAt(body.y),k)
   go(laneA,back+.8,'up the first flight')
   assert.ok(Math.abs(body.y-(base+storey/2))<.02,`${t.name}: on the landing of floor ${k}`)
   go(laneB,back+.8,'across the landing')
   go(laneB,front+1,'up the second flight')
   // Off the stairs, onto the floor above, and back round to the next flight.
   go(-iw+lane*2+.9,front+1.6,'onto the floor')
   go(laneA,front+.8,'back to the stairs')
  }
  assert.ok(Math.abs(body.y-t.floors*storey)<.02,`${t.name}: on the roof`)
  // The roof parapet keeps you on top.
  const [ex,ez]=local(t,t.w+2,0)
  walkTo(body,ex,ez,3)
  assert.ok(body.y>=t.floors*storey-.01,'the parapet stops a walk off the roof')
 }
})

test('a duck on the ground floor walks under the landing but bumps its head jumping there',()=>{
 const t=towers[0],iw=t.w-.3,id=t.d-.3,[x,z]=local(t,-iw+2.1,-id+.8)
 const body={x,z,y:.15,vy:0}
 assert.ok(clearAt(x,z,[],.15))
 body.vy=jumpSpeed
 let top=0
 for(let i=0;i<60;i++){fall(body,1/60,[]);top=Math.max(top,body.y)}
 assert.ok(top<storey/2-.35-1.29,'head stopped under the landing, top='+top)
 assert.ok(Math.abs(body.y-.15)<.01)
})

test('walls and floors of a tower block from the outside and between storeys',()=>{
 for(const t of towers){
  const [x,z]=local(t,0,-t.d-1.5)
  const body={x,z,y:0,vy:0}
  const [ix,iz]=local(t,0,0)
  walkTo(body,ix,iz,4)
  assert.ok(Math.hypot(body.x-ix,body.z-iz)>t.d-1,'the back wall blocks')
 }
})

test('the temple stair climbs to the top tier; tiers can be jumped up one by one',()=>{
 const body={x:templeStair.from+2,z:temple.z,y:0,vy:0}
 assert.ok(walkTo(body,temple.x+2,temple.z,20),'up the stair, y='+body.y)
 assert.ok(Math.abs(body.y-templeTop)<.02)
 // Each tier is lower than a jump.
 assert.ok(temple.rise<1.15)
 // The tree house planks: each one a jump higher than the last, and the deck one more.
 const planks=treeLedges.filter(l=>!l.deck)
 for(let i=1;i<planks.length;i++)assert.ok(planks[i].top-planks[i-1].top<1.1)
 assert.ok(treeLedges.find(l=>l.deck).top-planks.at(-1).top<1.1)
})

test('furniture never pokes through a wall, however it is hit',()=>{
 const state=new Map(),open=Object.assign([],{knocked:new Set()})
 let seed=1
 const rand=()=>(seed=(seed*16807)%2147483647)/2147483647
 for(let n=0;n<4000;n++){
  const id=props.findIndex(p=>p.house===n%houses.length&&p.kind===['bed','dresser','table','stool'][n%4])
  knockProp(state,open,id,rand()*2-1,rand()*2-1,1+Math.floor(rand()*2),n)
  const prop=props[id],now=state.get(id),[hx,hz]=houses[prop.house]
  const [ax,az]=prop.half,c=Math.abs(Math.cos(now.yaw)),s=Math.abs(Math.sin(now.yaw))
  const lying=now.fall?{table:.76,stool:.48}[prop.kind]??0:0
  const x=prop.x+now.dx-hx,z=prop.z+now.dz-hz
  assert.ok(Math.abs(x)+Math.min(house.w-.2,c*ax+s*az+lying)<=house.w-.2+.04,`${prop.kind} x ${x}`)
  assert.ok(Math.abs(z)+Math.min(house.d-.2,s*ax+c*az+lying)<=house.d-.2+.04,`${prop.kind} z ${z}`)
 }
})

// Solid things that a bench or lamp must not overlap (kerbs and the ground slabs do not count).
const solid=obstacles.filter(o=>!(o.top!==undefined&&o.top<=.2))
const touching=(x,z,r,self)=>solid.filter(o=>o!==self&&('r' in o?Math.hypot(x-o.x,z-o.z)<o.r+r:Math.abs(x-o.x)<o.w+r&&Math.abs(z-o.z)<o.d+r))

test('benches and lamps sit beside the roads, never on them or inside something else',()=>{
 for(const [x,z] of benches){
  for(const r of roads)assert.ok(distanceToLine(x,z,r.points)>r.width/2+.9,`bench (${x},${z}) on a road`)
  const self=solid.find(o=>o.x===x&&o.z===z&&o.top===.7)
  assert.deepEqual(touching(x,z,.85,self),[],`bench (${x},${z}) overlaps something`)
 }
 for(const [x,z] of lamps){
  for(const r of roads)assert.ok(distanceToLine(x,z,r.points)>r.width/2+.25,`lamp (${x},${z}) on a road`)
  const self=solid.find(o=>o.x===x&&o.z===z&&o.r===.16)
  assert.deepEqual(touching(x,z,.3,self),[],`lamp (${x},${z}) overlaps something`)
 }
 // City street furniture stays on the sidewalk.
 for(const [x,z] of [...streetLamps,...cityBenches,...streetTrees])assert.ok(!onAsphalt(x,z),`(${x},${z}) on the asphalt`)
})

test('trees, houses and buildings keep off the roads; vehicles and warps start on clear ground',()=>{
 for(const [x,z] of trees)for(const r of roads)assert.ok(distanceToLine(x,z,r.points)>r.width/2+.4,`tree (${x},${z}) on a road`)
 for(const [x,z] of houses)for(const r of roads)assert.ok(distanceToLine(x,z,r.points)>r.width/2+house.d,`house (${x},${z}) on a road`)
 for(const b of buildings)assert.ok(!onAsphalt(b.x,b.z,Math.max(b.w,b.d)*0)&&!onAsphalt(b.x+b.w,b.z+b.d)&&!onAsphalt(b.x-b.w,b.z-b.d),`building (${b.x},${b.z}) on a road`)
 for(const [x,z] of giantTrees)for(const r of roads)assert.ok(distanceToLine(x,z,r.points)>r.width/2+2,`giant tree (${x},${z}) on a trail`)
 for(const spawn of carSpawns)assert.equal(carBlocked(spawn,spawn.x,spawn.z,spawn.yaw,[]),false,`${spawn.kind} at (${spawn.x},${spawn.z})`)
 for(const [i] of warps.entries()){const d=warpDestination(i);assert.ok(clearAt(d.x,d.z,[],0),`warp ${i}`)}
 for(const l of lakes)for(const r of roads)assert.ok(distanceToLine(l.x,l.z,r.points)>l.r+r.width/2,'road into a lake')
 // Everything stays inside the world.
 for(const o of obstacles)assert.ok(Math.abs(o.x)<=halfSize&&Math.abs(o.z)<=halfSize)
 // Doors open onto clear ground.
 for(const d of doors)assert.ok(clearAt(d.x,d.z+1.2,[],0),`door (${d.x},${d.z})`)
})

test('kerbs: ducks step up onto the sidewalk, vehicles cannot drive onto it',()=>{
 const b=blocks.find(b=>b.roads.west&&b.roads.north)
 const body={x:b.x0-3,z:b.z+5,y:0,vy:0}
 assert.ok(walkTo(body,b.x0+2,b.z+5))
 assert.ok(Math.abs(body.y-.15)<.01)
 assert.ok(grounded(body,[]))
 assert.equal(carBlocked({kind:'car'},b.x0+1.5,b.z+5,0,[]),true)
 assert.equal(carBlocked({kind:'car'},b.x0-3.2,b.z+5,0,[]),false)
 assert.equal(groundAt(b.x0-3,b.z+5),0)
})
