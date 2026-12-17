import test from 'node:test'
import {blocks,garages,basement,rampPoint,rampLength,inDistrict,park} from '../shared/residential.mjs'
import {apartmentDoors,apartmentLifts,liftLevels} from '../shared/apartments.mjs'
import {createPlaza} from '../game/room.mjs'
import {canReachOutdoorParking,chooseInteraction} from '../shared/plaza-interactions.mjs'
import {villageHomes,parkingSpots} from '../shared/realty.mjs'
import {flightClear} from '../shared/flight.mjs'
import {boulders,onBridge,terrainRegions} from '../shared/terrain.mjs'

test('원형 확장 경계가 지상과 비행에 같고 다리에는 자동 소품이 생기지 않는다',()=>{
 assert.ok(clearAt(1050,0,[]))
 assert.ok(flightClear(1050,0,100,[]))
 assert.ok(!clearAt(1000,1000,[]))
 assert.ok(!flightClear(1000,1000,100,[]))
 assert.ok(!terrainRegions.some(region=>['솔바람 숲','바람 전망대'].includes(region.label)))
 assert.ok(bridges.every(({x,z})=>!openGround(x,z,1)))
 assert.ok(boulders.every(([x,z,r])=>!onBridge(x,z,r)))
})

test('소형주택 벽 안에서는 옆 주차칸을 조작할 수 없다',async()=>{
 const home=villageHomes[0],id=parkingSpots.findIndex(spot=>spot.home===home.id),spot=parkingSpots[id]
 const inside={x:home.x+2.85,y:0,z:home.z}
 const outside={x:spot.x,y:0,z:spot.z}
 assert.equal(canReachOutdoorParking(inside,spot),false)
 assert.equal(canReachOutdoorParking(outside,spot),true)
 assert.notEqual(chooseInteraction(inside,[],[])?.kind,'parking')
 assert.deepEqual(chooseInteraction(outside,[],[]),{kind:'parking',id,x:outside.x,z:outside.z})
 let time=2000,sequence=0
 const room=createPlaza(()=>time)
 const who=room.join('집주인',{uid:'owner',gear:['myCar']})
 room.setHomes([{home:home.id,owner:'owner',guests:[]}])
 const summon=()=>room.input(who.token,{x:0,z:0,yaw:0,weapon:'fist',sequence:sequence++,parkCar:{spot:id,car:'myCar'}})
 room._place(who.token,inside.x,inside.z)
 assert.ok(!summon().cars.some(car=>car.owner===who.id))
 time+=1600
 room._place(who.token,outside.x,outside.z)
 assert.ok(summon().cars.some(car=>car.owner===who.id))
})
import {autoSteer,indoors,planRoute} from '../shared/autopilot.mjs'

test('택시는 건물 안 목적지를 실외에 정하고 보행자가 서 있으면 멈춘 뒤 우회한다',()=>{
 const [x,z]=routeHouses[0]
 assert.ok(indoors(x,z))
 const route=planRoute(x+14,z+12,x,z,undefined,null,'taxi')
 assert.ok(route?.length)
 assert.equal(indoors(...route.at(-1)),false)
 const car={kind:'taxi',x:0,z:0,yaw:0,speed:0}
 const auto={route:[[0,30]],i:0}
 const body=[{x:0,z:3}]
 assert.equal(autoSteer(car,auto,.05,body).gas,0)
 for(let i=0;i<35;i++)autoSteer(car,auto,.05,body)
 assert.ok(auto.avoid?.size)
 for(let i=0;i<25;i++)autoSteer(car,auto,.05,body)
 assert.equal(auto.replan,true)
})
import {houses as routeHouses} from '../shared/world.mjs'
import assert from 'node:assert/strict'
import {cameraClearAt,clearAt,walkTerrain,fall,grounded,jumpSpeed,obstacles,benches,lamps,roads,houses,house,props,trees,halfSize,playerRadius,groundAt,waterDepth,doors,firstBuildingDoor,inDoorway,regions,openGround} from '../shared/world.mjs'
import {buildings,corners,boxesTouch,inCity,parkTrees,parkBenches,parkLamps} from '../shared/city.mjs'
import {storey,storeyAt,toWorld,wall} from '../shared/buildings.mjs'
import {inJungle,jungleDepth,jungleAnimals,hideTrader,giantTrees} from '../shared/jungle.mjs'
import {knockProp} from '../shared/props.mjs'
import {carSpawns,carBlocked,driveCar} from '../shared/cars.mjs'
import {mansion,mansionRamp,mansionBays,mansionStairs,mansionDoors,mansionBookcaseDoor,mansionFixtures,mansionLiftExit,garageGround} from '../shared/mansion.mjs'
import {observatory} from '../shared/observatory.mjs'
import {distanceToLine} from '../shared/curve.mjs'
import {springs,lakes,lakeBank,river,bridges,onPath} from '../shared/terrain.mjs'
import {riverDistance} from '../shared/world.mjs'

// Every door open: the walks below go in and out of buildings.
const open=doors.map(()=>1)
// Walk a duck towards (x,z) the way the server does (60 ticks a second), up stairs and off steps.
function walkTo(body,x,z,limit=12,doorState=open){
 for(let t=0;t<limit;t+=1/60){
  const dx=x-body.x,dz=z-body.z,d=Math.hypot(dx,dz)
  if(d<.12)return true
  const step=Math.min(d,5/60)
  walkTerrain(body,dx/d*step,dz/d*step,1/60,doorState)
  fall(body,1/60,doorState)
 }
 return false
}
test('a shoulder camera sees through an open door but stays clear of walls and roofs',()=>{
 const [x,z]=houses[0],door=doors[0]
 assert.ok(cameraClearAt(x,1.65,z))
 assert.equal(cameraClearAt(x,1.65,z-house.d+.1),false)
 assert.equal(cameraClearAt(x,house.wallTop+.25,z),false)
 assert.equal(cameraClearAt(door.x,1.65,door.z,[]),false)
 assert.ok(cameraClearAt(door.x,1.65,door.z,open))
})
test('observatory: the approach joins the lobby and both decks have walkable floors and guarded edges',()=>{
 const {x,z,deck,roof,gallery,terrace}=observatory
 const body={x,y:0,z:z+9.3,vy:0}
 assert.ok(onPath(body.x,body.z))
 assert.ok(walkTo(body,x,z+2.15),'walk from path to lobby lift')
 for(const [level,radius] of [[deck,gallery],[roof,terrace]]){
  const visitor={x,y:level,z:z+2.15,vy:0}
  assert.ok(walkTo(visitor,x+3.8,z+3.9),'walk out of the landing into the ring')
  assert.ok(walkTo(visitor,x,z+radius-1.2),'reach the viewing edge')
  assert.equal(visitor.y,level)
  assert.ok(!walkTo(visitor,x,z+radius+1,1),'the glass guard blocks a fall')
  assert.equal(visitor.y,level)
 }
})
test('mansion: foyer connects to the vanity, living room and kitchen on foot',()=>{
 const body={x:mansion.x,y:0,z:mansion.z+11,vy:0}
 const go=(x,z)=>assert.ok(walkTo(body,mansion.x+x,mansion.z+z),`clear route to ${x}, ${z}`)
 go(-3,8);go(-3,-1.88);go(-12.8,-1.88);go(-12.8,-7.5)
 const sink=mansionFixtures[0]
 go(sink.x-mansion.x-1.1,sink.z-mansion.z)
 assert.ok(!clearAt(sink.x,sink.z,open,0),'the vanity itself has collision')
 go(-12.8,-7.5);go(-12.8,-1.88);go(-3,-1.88);go(-3,7);go(-8.7,7)
 go(-3,7);go(-3,10.8);go(6.3,10.8);go(6.3,4.8);go(9.15,4.8)
 assert.equal(body.y,0)
})
test('mansion: the approach, stairs and garage ramp stay continuous and the ramp excludes buses',()=>{
 assert.ok(onPath(mansion.x,-40)&&onPath(mansion.x,mansion.z+mansion.d+2))
 const visitor={x:mansion.x,y:0,z:mansion.z+mansion.d+4,vy:0}
 assert.ok(walkTo(visitor,mansion.x,mansion.z+8))
 assert.ok(walkTo(visitor,mansion.x+3,mansion.z+mansionStairs.start+.3))
 assert.ok(walkTo(visitor,mansion.x+3,mansion.z-3.65))
 assert.equal(visitor.y,mansion.upper)
 for(const side of [-1,1]){
  const landing={...visitor}
  assert.ok(walkTo(landing,mansion.x+3+side*3,mansion.z-3.65),'clear turn off the landing')
  assert.equal(landing.y,mansion.upper)
 }
 const facade=mansion.z+mansion.d
 assert.equal(mansionRamp.mouth-facade,15)
 assert.equal(facade-mansionRamp.foot,8)
 assert.ok(garageGround(mansionRamp.x,facade)<-2.5)
 let last=0
 for(let z=mansionRamp.mouth;z>=mansionRamp.foot;z-=.25){
  const height=garageGround(mansionRamp.x,z)
  assert.ok(height<=last&&last-height<.055)
  last=height
 }
 const car={kind:'cybertruck',x:mansionRamp.x,z:mansionRamp.foot-5,yaw:0,speed:0}
 for(let i=0;i<150;i++)driveCar(car,1,0,1/60,open)
 assert.ok(car.z>mansionRamp.mouth)
 car.yaw=Math.PI;car.speed=0
 for(let i=0;i<145;i++)driveCar(car,1,0,1/60,open)
 assert.equal(garageGround(car.x,car.z),mansion.basement)
 const bus={kind:'bus',x:mansionRamp.x,z:mansionRamp.mouth+9,yaw:Math.PI,speed:0}
 for(let i=0;i<150;i++)driveCar(bus,1,0,1/60,open)
 assert.ok(bus.z>=mansionRamp.mouth)
 assert.equal(mansionBays.length,6)
 assert.ok(mansionBays.every(bay=>!carBlocked({kind:'cybertruck'},bay.x,bay.z,bay.yaw,open)))
})
test('mansion: walking through the bookcase requires opening it',()=>{
 const shelf=mansionDoors[mansionBookcaseDoor],body={x:shelf.x,y:mansion.upper,z:shelf.z-1.3,vy:0}
 assert.equal(walkTo(body,shelf.x,shelf.z+1.35,1,[]),false)
 assert.ok(walkTo(body,shelf.x,shelf.z+1.35,1,open))
 assert.equal(body.y,mansion.upper)
})
test('mansion: the upper landing opens toward the stair, lounge and east windows',()=>{
 const landing={...mansionLiftExit(2),vy:0}
 for(const route of [[[3,-3.65]],[[12,3],[14,9.8]],[[14.7,-4.45],[14.7,-8.2]]]){
  const body={...landing}
  for(const [x,z] of route)assert.ok(walkTo(body,mansion.x+x,mansion.z+z),`clear route to ${x}, ${z}`)
  assert.equal(body.y,mansion.upper)
 }
})
// A point in a building's own frame (front +z) turned into the world.
const local=(b,x,z)=>toWorld(b,x,z)
// One building of every kind, plus ones turned to face the curved ring road.
const sample=[...new Set(buildings.map(b=>b.type))].map(type=>buildings.find(b=>b.type===type))
 .concat(buildings.filter(b=>Math.abs(b.yaw/(Math.PI/2)-Math.round(b.yaw/(Math.PI/2)))>.05).slice(0,3))

test('buildings: walk in the door, climb the switchback stairs to each floor and onto the roof',()=>{
 for(const t of sample){
  const iw=t.w-wall,id=t.d-wall,lane=2.1,laneA=-iw+lane/2,laneB=-iw+lane*1.5
  const back=-id,landingEnd=back+1.6,front=landingEnd+3.3
  const [sx,sz]=local(t,0,t.d+2.5)
  const body={x:sx,z:sz,y:0,vy:0}
  fall(body,1/60,[])
  const go=(x,z,what)=>{const [wx,wz]=local(t,x,z);assert.ok(walkTo(body,wx,wz),`${t.name} (${t.type}): ${what} (stuck at y=${body.y.toFixed(2)})`)}
  go(0,id-1.2,'through the entrance')
  go(laneA,front+.8,'to the stairs')
  for(let k=0;k<t.floors;k++){
   const base=k*storey
   assert.ok(Math.abs(body.y-base)<.02,`${t.name}: on floor ${k}, y=${body.y}`)
   assert.equal(storeyAt(body.y),k)
   go(laneA,back+.8,'up the first flight')
   assert.ok(Math.abs(body.y-(base+storey/2))<.02,`${t.name}: on the landing of floor ${k}`)
   go(laneB,back+.8,'across the landing')
   go(laneB,front+1,'up the second flight')
   go(-iw+lane*2+.9,front+1.6,'onto the floor')
   go(laneA,front+.8,'back to the stairs')
  }
  assert.ok(Math.abs(body.y-t.floors*storey)<.02,`${t.name}: on the roof`)
  const [ex,ez]=local(t,t.w+2,0)
  walkTo(body,ex,ez,3)
  assert.ok(body.y>=t.floors*storey-.01,'the parapet stops a walk off the roof')
 }
})

test('nobody crawls under the ground floor stairs or jumps off a flight into the room',()=>{
 for(const t of sample){
  const iw=t.w-wall,id=t.d-wall,lane=2.1,landingEnd=-id+1.6,front=landingEnd+3.3,edge=-iw+lane*2
  // Under the second flight and the landing is solid now.
  for(const [x,z] of [[-iw+lane*1.5,landingEnd+1],[-iw+lane,-id+.8]]){const [wx,wz]=local(t,x,z);assert.ok(!clearAt(wx,wz,open,0),t.name+' under the stairs')}
  // Walking from the ground under the second flight stops at its front.
  const [sx,sz]=local(t,-iw+lane*1.5,front+1.2),body={x:sx,z:sz,y:0,vy:0}
  const [ux,uz]=local(t,-iw+lane*1.5,-id+.8);walkTo(body,ux,uz,3)
  assert.ok(Math.hypot(body.x-ux,body.z-uz)>2,t.name+' crawled under the flight')
  // From the second flight's middle, walking sideways into the room is blocked by the wall.
  for(let k=0;k<t.floors;k++){
   const [mx,mz]=local(t,-iw+lane*1.5,landingEnd+1.5),y=k*storey+storey/2+.9
   const [rx,rz]=local(t,edge+1.5,landingEnd+1.5)
   const b={x:mx,z:mz,y,vy:0};walkTo(b,rx,rz,2)
   const [ex]=[(b.x-t.x)*Math.cos(t.yaw)-(b.z-t.z)*Math.sin(t.yaw)]
   assert.ok(ex<edge,t.name+' floor '+k+' walked off the flight')
  }
 }
})

test('buildings have automatic glass doors: shut they block, open they let you in',()=>{
 for(const t of sample){
  const index=doors.findIndex(d=>d.building===buildings.indexOf(t))
  assert.ok(index>=firstBuildingDoor)
  const [ox,oz]=local(t,0,t.d+1.5),[ix,iz]=local(t,0,t.d-2)
  const shut={x:ox,z:oz,y:0,vy:0};walkTo(shut,ix,iz,3,[])
  assert.ok(Math.hypot(shut.x-ix,shut.z-iz)>2,t.name+' shut door let a duck through')
  const opened=doors.map((_,i)=>i===index?1:0),body={x:ox,z:oz,y:0,vy:0}
  for(let s=0;s<240&&Math.hypot(body.x-ix,body.z-iz)>.12;s++){const dx=ix-body.x,dz=iz-body.z,d=Math.hypot(dx,dz),st=Math.min(d,5/60);walkTerrain(body,dx/d*st,dz/d*st,1/60,opened);fall(body,1/60,opened)}
  assert.ok(Math.hypot(body.x-ix,body.z-iz)<.2,t.name+' open door')
  assert.ok(inDoorway(doors[index],doors[index].x,doors[index].z))
 }
})

test('walls of a building block from the outside',()=>{
 for(const t of sample){
  const [x,z]=local(t,0,-t.d-1.5)
  const body={x,z,y:0,vy:0}
  const [ix,iz]=local(t,0,0)
  walkTo(body,ix,iz,4)
  assert.ok(Math.hypot(body.x-ix,body.z-iz)>t.d-1,'the back wall blocks')
 }
})

test('the city and the jungle are round regions that do not overlap anything else',()=>{
 for(let i=0;i<buildings.length;i++)for(let k=i+1;k<buildings.length;k++)assert.ok(!boxesTouch(buildings[i],buildings[k],.5),`buildings ${i} and ${k} overlap`)
 assert.ok(buildings.every(b=>!inCity(b.x,b.z)),'the old city building lots are clear')
 for(const [x,z] of trees)assert.ok(!(inCity(x,z)&&inJungle(x,z)))
})

test('the former jungle temple and pool are dry ground',()=>{
 for(const [x,z] of [[-315,185],[-442,120]]){
  assert.equal(groundAt(x,z,20),0)
  assert.equal(waterDepth(x,z),0)
 }
})

test('물총 좌석은 다른 지도에서 옷장과 같은 번호를 받아도 물총으로 계산한다',async()=>{
 const {seats,firstCannonSeat,seatIndexForSnapshot}=await import('../shared/plaza-interactions.mjs')
 const cannon=seats[firstCannonSeat]
 const wardrobe=seats.findIndex(seat=>seat.kind==='wardrobe')
 assert.ok(wardrobe>=0)
 const snapshot={x:cannon.x,y:cannon.y,z:cannon.z,sitting:wardrobe}
 assert.equal(seatIndexForSnapshot({...snapshot,sittingCannon:0}),firstCannonSeat)
 assert.equal(seatIndexForSnapshot(snapshot),firstCannonSeat)
 assert.equal(seatIndexForSnapshot({...seats[wardrobe],sitting:wardrobe}),wardrobe)
})

test('정글은 순환도로와 떨어져 있고 사냥터와 잡화상은 걸어서 접근할 수 있다',()=>{
 const ring=roads.find(r=>r.ring&&!r.editor)
 assert.ok(ring.points.every(([x,z])=>jungleDepth(x,z)<-120))
 const entrance=roads.find(r=>r.key==='jungle-approach')
 assert.ok(entrance?.points.length>2)
 for(const spot of [...jungleAnimals,hideTrader]){
  assert.ok(inJungle(spot.x,spot.z))
  assert.ok(clearAt(spot.x,spot.z,[],0))
  assert.equal(waterDepth(spot.x,spot.z),0)
 }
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
 for(const [x,z] of [...parkTrees,...parkBenches,...parkLamps])assert.ok(!onPath(x,z),`(${x},${z}) on a road`)
})

test('trees, houses and buildings keep off the roads; vehicles start on clear ground',()=>{
 for(const [x,z] of trees)for(const r of roads)assert.ok(distanceToLine(x,z,r.points)>r.width/2+.4,`tree (${x},${z}) on a road`)
 for(const [x,z] of houses)for(const r of roads)assert.ok(distanceToLine(x,z,r.points)>r.width/2+house.d,`house (${x},${z}) on a road`)
 for(const [x,z] of giantTrees)for(const r of roads)assert.ok(distanceToLine(x,z,r.points)>r.width/2+2,`giant tree (${x},${z}) on a trail`)
 for(const spawn of carSpawns)assert.equal(carBlocked(spawn,spawn.x,spawn.z,spawn.yaw,[]),false,`${spawn.kind} at (${spawn.x},${spawn.z})`)
 for(const l of lakes)for(const r of roads)assert.ok(distanceToLine(l.x,l.z,r.points)>l.r+lakeBank+r.width/2,'road into a lake or its bank')
 // Roads cross the river only on its bridges, and keep off its banks elsewhere.
 for(const r of roads)for(const [x,z] of r.points)if(!bridges.some(b=>Math.hypot(x-b.x,z-b.z)<11))
  assert.ok(riverDistance(x,z)>river.width/2+river.bank+r.width/2,'road on the river bank at '+x.toFixed(1)+','+z.toFixed(1))
 // Everything stays inside the world.
 for(const o of obstacles)assert.ok(Math.abs(o.x)<=halfSize&&Math.abs(o.z)<=halfSize)
 // Doors open onto clear ground.
 for(const d of doors)assert.ok(clearAt(d.x+Math.sin(d.yaw)*1.2,d.z+Math.cos(d.yaw)*1.2,[],d.bottom??0),`door (${d.x},${d.z})`)
})

test('each lake has a dock with two boats by its end that a duck on the dock can board',async()=>{
 const {lakeDocks}=await import('../shared/terrain.mjs'),{carSpawns,canReachCar,carBlocked}=await import('../shared/cars.mjs'),{groundAt,riverLevel}=await import('../shared/world.mjs')
 for(const dock of lakeDocks){
  const boats=carSpawns.filter(c=>c.kind==='boat'&&Math.hypot(c.x-dock.x,c.z-dock.z)<6)
  assert.equal(boats.length,2)
  const end={x:dock.x,z:dock.z-dock.d+.5,y:0}
  end.y=groundAt(end.x,end.z,0)
  assert.ok(end.y>riverLevel&&end.y<0,'standing on the deck, y='+end.y)
  for(const boat of boats){assert.ok(!carBlocked(boat,boat.x,boat.z,boat.yaw,[]));assert.ok(canReachCar(end,boat,[]),'boat in reach')}
 }
})

test('water: a duck walks down the sloped bank into a sunken lake, floats, dives with a push down and comes back up; a car drowns',async()=>{
 const {waterDepth,swimDepth,floatAt,waterSurface,riverLevel,groundAt}=await import('../shared/world.mjs')
 const {driveCar}=await import('../shared/cars.mjs')
 const lake=lakes[0],body={x:lake.x+lake.r+2,z:lake.z,y:0,vy:0}
 assert.ok(waterDepth(lake.x,lake.z)>3)
 assert.equal(waterSurface(lake.x,lake.z),riverLevel)
 // The bank slopes from the grass down to the water's edge.
 const slope=[3,2,1,0].map(d=>groundAt(lake.x+lake.r+d,lake.z))
 assert.ok(slope[0]>-.01&&slope.every((h,i)=>!i||h<slope[i-1])&&Math.abs(slope[3]-riverLevel)<.01,String(slope))
 walkTo(body,lake.x,lake.z,12)
 for(let i=0;i<120;i++)fall(body,1/60,[])
 assert.ok(body.swimming,'swimming in the middle')
 const surface=riverLevel+floatAt
 assert.ok(Math.abs(body.y-surface)<.1,'floating, y='+body.y)
 assert.ok(!grounded(body,[]),'no jumping off the water')
 body.vy=-3.6
 let low=0
 for(let i=0;i<60;i++){fall(body,1/60,[]);low=Math.min(low,body.y)}
 assert.ok(low<surface-.8,'dived, low='+low)
 for(let i=0;i<240;i++)fall(body,1/60,[])
 assert.ok(Math.abs(body.y-surface)<.1,'back at the surface')
 // Walk back out onto the bank.
 assert.ok(walkTo(body,lake.x+lake.r+4,lake.z,20),'climbs out')
 for(let i=0;i<30;i++)fall(body,1/60,[])
 assert.equal(body.y,0)
 assert.ok(swimDepth<1)
 const car={kind:'car',x:lake.x,z:lake.z,yaw:0,speed:5}
 driveCar(car,1,0,1/60,[])
 for(let i=0;i<120;i++)driveCar(car,1,1,1/60,[])
 assert.ok(car.sunk&&Math.abs(car.speed)<.1,'the engine drowned')
})

test('shops behind the spawn: off the roads and clear of trees; walk in from the fountain to the counter',async()=>{
 const {shops,shopAt,counterNear,shopPoint}=await import('../shared/shops.mjs')
 for(const [i,shop] of shops.entries()){
  const half=shop.w??shop.r
  for(const r of roads)assert.ok(distanceToLine(shop.x,shop.z,r.points)>r.width/2+half+.5,`${shop.kind} is on a road`)
  assert.ok(!trees.some(([x,z])=>shopAt(x,z,1)===i),`${shop.kind}: a tree grows in it`)
  assert.ok(!props.some(p=>p.kind!=='tree'&&shopAt(p.x,p.z,1)===i),`${shop.kind}: a bench or lamp is in it`)
  // From the spawn, in through the door, up to the counter.
  // The door faces south (+z): round the side of the shop, then in.
  const body=inDistrict(shop.x,shop.z)?{x:shop.x-13,z:park.z,y:0,vy:0}:{x:0,z:5,y:0,vy:0},d=shop.d??shop.r,side=Math.sign(shop.x)*-1
  assert.ok(walkTo(body,shop.x+side*(half+2),shop.z-d,20),`${shop.kind}: beside the shop`)
  assert.ok(walkTo(body,shop.x+side*(half+2),shop.z+d+2),`${shop.kind}: round the corner`)
  assert.ok(walkTo(body,shop.x,shop.z+d+2),`${shop.kind}: reach the door`)
  const [cx,cz]=shopPoint(shop,shop.counter.x,shop.counter.z-1)
  assert.ok(walkTo(body,cx,cz),`${shop.kind}: walk to the counter`)
  assert.equal(counterNear(body.x,body.z,body.y),i)
  // The walls block from outside (the back and the side).
  assert.ok(!clearAt(shop.x,shop.z-d+.15,open),`${shop.kind}: back wall`)
  assert.ok(!clearAt(shop.x+half-.15,shop.z,open),`${shop.kind}: side wall`)
 }
})

test('hot springs sit off the roads and ducks can wade in without swimming',async()=>{
 const {waterDepth,swimDepth,springDepth}=await import('../shared/world.mjs')
 for(const s of springs){
  for(const road of roads)assert.ok(distanceToLine(s.x,s.z,road.points)>=s.r+.8+road.width/2,'even the stone rim clears the road')
  assert.ok(Math.abs(waterDepth(s.x,s.z)-springDepth)<1e-9);assert.ok(springDepth<swimDepth)
  const body={x:s.x-s.r-2,z:s.z,y:0,vy:0}
  assert.ok(walkTo(body,s.x,s.z),'walk into the middle')
  assert.ok(Math.abs(body.y+springDepth)<.02,`stands in the water at ${body.y}`)
  assert.ok(walkTo(body,s.x+s.r+2,s.z),'and out the other side')
  assert.ok(Math.abs(body.y)<.02)
 }
})
test('the removed garden and orchard stay clear for future buildings',()=>{
 assert.ok(!regions.some(r=>['토끼풀 정원','햇살 과수원'].includes(r.label)))
 for(const [x,z,r] of [[-32,32,9],[72,43,16]]){
  assert.ok(clearAt(x,z,[],0))
  assert.equal(openGround(x,z),false,'scenery should not respawn in a cleared plot')
  assert.ok(![...trees,...benches,...lamps].some(([a,b])=>Math.hypot(x-a,z-b)<r))
 }
})

test('houses, shops and the fountain are only as tall as drawn: roofs hold you up, the air above is open',async()=>{
 const {clearAt,groundAt,houses,house}=await import('../shared/world.mjs')
 const {shops,shopHeight}=await import('../shared/shops.mjs')
 const [hx,hz]=houses[0]
 // A wall blocks on the ground, but not high above the roof.
 assert.equal(clearAt(hx+house.w-.1,hz,[],0),false,'house wall blocks a walker')
 assert.equal(clearAt(hx+house.w-.1,hz,[],house.wallTop+2),true,'no invisible wall over the house')
 // Coming down from the sky over the roof stops on it; inside, the floor is still the floor.
 assert.ok(groundAt(hx,hz,20,[])>=house.wallTop+1,'lands on the roof ridge')
 assert.ok(groundAt(hx+house.w,hz,20,[])>=house.wallTop,'lands on the roof edge')
 assert.equal(groundAt(hx,hz,1,[]),0,'inside, the floor')
 for(const s of shops){
  assert.ok(groundAt(s.x,s.z,30,[])>shopHeight,s.kind+': roof holds you')
  assert.equal(groundAt(s.x,s.z,1,[]),0,s.kind+': floor inside')
  assert.equal(clearAt(s.x,s.z,[],shopHeight+4),true,s.kind+': open air above the roof')
 }
 // The fountain: blocked at the basin, standable on top, nothing above it.
 assert.equal(clearAt(1.5,0,[],0),false)
 assert.ok(groundAt(0,0,10,[])>2,'stands on the fountain top')
 assert.equal(clearAt(1.5,0,[],3),true,'open air over the fountain')
})

test('크레이지 센터: in through the glass door to the counter, E talks to each bot, nobody gets behind the counter',async()=>{
 const {center,clerks,centerDesk}=await import('../shared/center.mjs')
 const {chooseInteraction}=await import('../shared/plaza-interactions.mjs')
 assert.ok(buildings.includes(center))
 // The two houses that stood here are gone, and the center keeps off the roads.
 assert.ok(!houses.some(([x,z])=>Math.abs(x-center.x)<center.d+house.w&&Math.abs(z-center.z)<center.w+house.d))
 const [sx,sz]=toWorld(center,0,center.d+2.5),body={x:sx,z:sz,y:0,vy:0}
 fall(body,1/60,[])
 const [cx,cz]=toWorld(center,0,centerDesk.z+centerDesk.d+.5)
 assert.ok(walkTo(body,cx,cz),'through the door to the counter')
 const yaw=Math.atan2(clerks[0].x-body.x,clerks[0].z-body.z)
 assert.deepEqual(chooseInteraction({...body,id:'me'},[],open,yaw),{kind:'clerk',id:0,x:clerks[0].x,z:clerks[0].z})
 for(const [i,c] of clerks.entries()){
  const [fx,fz]=toWorld(center,c.localX,centerDesk.z+centerDesk.d+.5)
  const at={x:fx,z:fz,y:0,vy:0};fall(at,1/60,[])
  assert.equal(chooseInteraction({...at,id:'me'},[],open,Math.atan2(c.x-fx,c.z-fz))?.id,i,c.name)
  // Walking (or jumping) at the bot stops at the counter: the glass above it is higher than a jump.
  walkTo(at,c.x,c.z,3)
  assert.ok(Math.hypot(at.x-c.x,at.z-c.z)>1.4,c.name+' reached from the lobby')
  at.vy=jumpSpeed;walkTo(at,c.x,c.z,2)
  assert.ok(Math.hypot(at.x-c.x,at.z-c.z)>1.4,c.name+' jumped over the counter')
 }
 // Outside, behind the back wall, the bots are out of reach.
 const [bx,bz]=toWorld(center,0,-center.d-.8)
 assert.equal(chooseInteraction({x:bx,z:bz,y:0,id:'me'},[],open,Math.atan2(clerks[0].x-bx,clerks[0].z-bz))?.kind==='clerk',false)
})


test('몬스터 빌딩: in the far north corner, its yard clear of everything else; in through the door to the keeper',async()=>{
 const {dungeon,dungeonYard,dungeonBraziers,dungeonRocks,keeperDesk,keeper,dungeonLobby,inMonsterRoom}=await import('../shared/dungeon.mjs')
 assert.ok(buildings.includes(dungeon))
 // As far into the corner as it goes, still inside the world.
 for(const [x,z] of corners(dungeon))assert.ok(Math.max(Math.abs(x),Math.abs(z))<halfSize-5,`corner ${x},${z}`)
 assert.ok(dungeon.x<-780&&dungeon.z<-780)
 for(const b of [...dungeonBraziers,...dungeonRocks])assert.ok(Math.max(Math.abs(b.x),Math.abs(b.z))<halfSize-2)
 // Nothing else stands in the yard: no trees, lamps, benches, houses or other buildings.
 const near=(x,z,m=0)=>Math.hypot(x-dungeonYard.x,z-dungeonYard.z)<dungeonYard.r+m
 assert.ok(!trees.some(([x,z])=>near(x,z,4)))
 assert.ok(![...lamps,...benches].some(([x,z])=>near(x,z,4)))
 assert.ok(!buildings.some(b=>b!==dungeon&&near(b.x,b.z,60)))
 // From the yard through the door to the keeper's counter; the keeper stands behind it.
 const [sx,sz]=toWorld(dungeon,0,dungeon.d+6),body={x:sx,z:sz,y:0,vy:0}
 fall(body,1/60,[])
 const [cx,cz]=toWorld(dungeon,keeperDesk.x,keeperDesk.z+keeperDesk.d+.6)
 const [ix,iz]=toWorld(dungeon,0,dungeon.d-1.5)
 assert.ok(walkTo(body,ix,iz,20),'through the door')
 assert.ok(walkTo(body,cx,cz,20),'to the counter')
 assert.ok(Math.hypot(body.x-keeper.x,body.z-keeper.z)<2.6,'close enough to talk across the counter')
 walkTo(body,keeper.x,keeper.z,3)
 assert.ok(Math.hypot(body.x-keeper.x,body.z-keeper.z)>1.2,'the counter is in the way')
 // The hall's get-up spot is clear ground, outside the monsters' rooms (they are upstairs only).
 assert.ok(clearAt(dungeonLobby.x,dungeonLobby.z,open))
 assert.ok(!inMonsterRoom(toWorld(dungeon,-17,12)[0],toWorld(dungeon,-17,12)[1]),'the stairwell is not part of a monster room')
})

test('boats sail under every river bridge (and its railings), and the wave wall and the 봇 SHOP stop you only where they stand',async()=>{
 const {bridges,river}=await import('../shared/terrain.mjs'),{carBlocked}=await import('../shared/cars.mjs')
 for(const b of bridges)for(const [x,z] of river.points.filter(p=>Math.hypot(p[0]-b.x,p[1]-b.z)<9))
  assert.equal(carBlocked({kind:'boat',x,z,yaw:0},x,z,0,new Set()),false,`boat under the bridge at ${x},${z}`)
 const {waveFacade,wavePoint}=await import('../shared/waterpark.mjs')
 assert.equal(waveFacade.length,3)
 for(const t of [-12,0,12]){const p=wavePoint(-2.6,t);assert.equal(clearAt(p.x,p.z,undefined,0),false,'the wave wall at '+t)}
 const {botShop}=await import('../shared/botshop.mjs')
 assert.equal(clearAt(botShop.x,botShop.z-botShop.d,undefined,0),false,'the back wall')
 assert.equal(clearAt(botShop.x,botShop.z,undefined,0),true,'the showroom floor is clear')
 assert.equal(clearAt(botShop.x,botShop.z,undefined,botShop.height+.2),false,'the roof is solid')
 assert.equal(clearAt(botShop.x,botShop.z,undefined,botShop.height+.4),true,'nothing above the roof')
})

test('every mansion sofa seat is called a sofa and lets you get up onto the floor',async()=>{
 const {mansionSeats}=await import('../shared/mansion.mjs'),{seats,standFrom}=await import('../shared/plaza-interactions.mjs')
 const sofas=seats.filter(s=>s.sofa&&mansionSeats.some(m=>m.x===s.x&&m.z===s.z))
 assert.equal(sofas.length,8)
 for(const s of sofas){const spot=standFrom(s,new Set());assert.ok(spot&&Math.abs(spot.y-s.level)<.05,`sofa seat at ${s.x},${s.z}: ${JSON.stringify(spot)}`)}
})

test('정글 늪에서는 일반 차와 걷는 사람이 느려지고 레토나는 그대로 달린다',async()=>{
 const {swampDepth,swampPace,swampWalk,swampCarTop,swampBounds}=await import('../shared/swamps.mjs')
 const {driveCar}=await import('../shared/cars.mjs')
 const {inJungle,hideTrader,jungleAnimals,jungleEntrance}=await import('../shared/jungle.mjs')
 // About 40% of the jungle floor is swamp, joined up into channels (most wet cells touch another).
 let floor=0,wet=0,joined=0,s=null
 const {x0,z0,size}=swampBounds
 for(let x=x0;x<x0+size;x+=4)for(let z=z0;z<z0+size;z+=4){
  if(!inJungle(x,z))continue
  floor++
  if(swampDepth(x,z)<=0)continue
  wet++
  if([[4,0],[-4,0],[0,4],[0,-4]].some(([dx,dz])=>swampDepth(x+dx,z+dz)>0))joined++
  if(!s&&swampDepth(x,z)===1)s={x,z}
 }
 assert.ok(wet/floor>.33&&wet/floor<.47,`늪 비율 ${(wet/floor).toFixed(2)}`)
 assert.ok(joined/wet>.95,'늪이 이어져 있다')
 for(const p of [hideTrader,jungleEntrance,...jungleAnimals])assert.equal(swampDepth(p.x,p.z),0,'잡화상·입구·동물 자리는 마른 땅')
 assert.equal(swampDepth(s.x,s.z),1);assert.equal(swampPace(s.x,s.z),swampWalk)
 const run=kind=>{const car={kind,x:s.x,z:s.z,yaw:0,speed:14};for(let i=0;i<60;i++){driveCar(car,1,0,.05,[]);car.x=s.x;car.z=s.z}return car.speed}
 assert.ok(run('car')<=swampCarTop+.01,'일반 차는 늪에서 느려진다')
 assert.ok(run('retona')>swampCarTop+3,'레토나는 늪에서도 빠르다')
})

test('아파트 문짝 양끝과 벽 개구부 일치',async()=>{
 const {apartmentParts}=await import('../shared/apartments.mjs')
 for(const d of apartmentDoors){
  if(d.lift)continue
  const parts=apartmentParts[d.apartment].filter(p=>p.bottom<d.bottom+1&&p.top>d.bottom+1)
  const blocked=offset=>parts.some(p=>Math.abs(d.x+(d.yaw?0:offset)-p.x)<p.w&&Math.abs(d.z+(d.yaw?offset:0)-p.z)<p.d)
  const label=blocks[d.apartment].number+'동 '+d.floor+' '+d.room
  assert.equal(blocked(0),false,label)
  for(const sign of [-1,1]){
   assert.equal(blocked(sign*(d.half-.01)),false,label)
   assert.equal(blocked(sign*(d.half+.01)),true,label)
  }
 }
})

test('아파트 단지의 각 층 두 세대와 지하주차장 진입로',async()=>{
 const {carBlocked}=await import('../shared/cars.mjs'),{garageGround}=await import('../shared/mansion.mjs')
 assert.deepEqual(blocks.filter(a=>a.number).map(a=>a.number),[101,102,103,104,105,201,202,203,204])
 for(const [i,a] of blocks.entries()){
  const lift=apartmentLifts[i]
  for(let dz=0;dz<=3;dz+=.25)assert.ok(clearAt(lift.x,lift.z+dz,open,basement),a.number+'동 지하 출입문')
  const ds=apartmentDoors.filter(d=>d.apartment===i)
  assert.deepEqual(ds.filter(d=>d.lift).map(d=>d.bottom),liftLevels(a))
  for(let floor=0;floor<a.floors;floor++)assert.equal(ds.filter(d=>d.room==='entry'&&d.floor===floor).length,2)
 }
 for(const g of garages.filter(g=>g.side)){
  const car={kind:'car',...rampPoint(g,rampLength+2),yaw:-g.side*Math.PI/2}
  for(let u=rampLength+2;u>=-2*g.w+5;u-=.5){
   const {x,z}=rampPoint(g,u)
   assert.ok(!carBlocked(car,x,z,car.yaw,[]),g.label+' '+u)
   Object.assign(car,{x,z})
   if(u<=0)assert.equal(garageGround(x,z),basement)
  }
 }
})
test('아파트 단지 B동 엘리베이터 1층 → 지하주차장 → 8층',()=>{
 let t=0,sequence=0
 const room=createPlaza(()=>t),a=room.join('탑승'),i=blocks.findIndex(b=>b.number===201),lift=apartmentLifts[i]
 const send=(ms,cmd={})=>{
  for(let n=0;n<ms;n+=20){t+=20;room.tick()}
  return room.input(a.token,{x:0,z:0,yaw:0,run:false,dodge:false,attack:false,weapon:'fist',sequence:sequence++,...cmd}).estate
 }
 room._place(a.token,lift.x,lift.z+2.25,0)
 send(0,{interact:true,useYaw:Math.PI})
 for(let n=0;n<7;n++)send(n?80:900,{z:-1})
 for(let n=0;n<2;n++)send(80,{x:1})
 assert.equal(send(80).lift?.floor,1)
 for(const floor of [0,8]){
  send(60,{mansion:{floor}})
  let state
  for(let n=0;n<55;n++){
   state=send(200).lift
   if(state?.floor===floor&&state.phase==='open')break
  }
  assert.equal(state?.floor,floor)
  assert.equal(state.phase,'open')
  assert.equal(state.y,liftLevels(blocks[i])[floor])
 }
})

test('별빛마을 지상 진입은 평지로, 차로 경사로를 통과할 때만 지하로 내려간다',async()=>{
 const {driveCar}=await import('../shared/cars.mjs'),{carGround}=await import('../shared/mansion.mjs')
 for(const [x,z,yaw,end] of [[530,365,Math.PI,0],[530,455,0,0],[379,325,Math.PI/2,basement],[681,503,-Math.PI/2,basement]]){
  const car={kind:'car',x,z,yaw,speed:5}
  for(let n=0;n<165;n++)driveCar(car,1,0,1/60,[])
  assert.ok(Math.hypot(car.x-x,car.z-z)>40)
  assert.equal(carGround(car),end)
 }
})

test('워터파크 입구 스낵바는 유수풀과 튜브 거치대를 피하고 두 매대 앞에서 주문할 수 있다',async()=>{
 const {outdoorRestaurant:r,foodStalls,foodTables,foodChairs,insidePark,parkEdge,tubeStations,stallNear}=await import('../shared/waterpark.mjs')
 const dry=(x,z)=>assert.ok(insidePark(x,z)&&parkEdge(x,z)<-2,'마른 데크 '+x+','+z)
 for(const side of [-1,1])for(const dz of [-r.d,4.7])dry(r.x+side*r.w,r.z+dz)
 for(const [x,z] of tubeStations)assert.ok(Math.hypot(Math.max(0,Math.abs(x-r.x)-r.w),Math.max(0,Math.abs(z-r.z)-r.d))>3)
 for(const t of foodTables.filter(t=>t.outdoor))dry(t.x,t.z)
 for(const c of foodChairs.filter(c=>c.floor===0))dry(c.x,c.z)
 const stalls=foodStalls.filter(s=>s.outdoor)
 assert.equal(stalls.length,2)
 for(const s of stalls){
  const z=s.z+s.d+s.reach/2
  dry(s.x,z)
  assert.ok(clearAt(s.x,z,undefined,0))
  assert.equal(stallNear({x:s.x,z}),foodStalls.indexOf(s))
 }
})
