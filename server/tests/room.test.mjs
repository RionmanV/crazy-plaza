import test from 'node:test'
import assert from 'node:assert/strict'
import {createPlaza} from '../game/room.mjs'
import {clearAt,moveAcross,halfSize,maxHealth,pond,playerRadius,dodgeTime,dodgeSpeed,doors,jumpTime,benches,groundAt,walkTerrain} from '../shared/world.mjs'
import {bouncePads,springs,boostPads,mudPatches,river,riverFlow,bridges,windField,warps,warpDestination} from '../shared/terrain.mjs'
import {skills} from '../shared/skills.mjs'
import {weapons,windupFor,rangeFor,arcFor} from '../shared/weapons.mjs'

function scenario(hooks) {
 let now=0
 const room=createPlaza(()=>now,hooks)
 const advance=milliseconds=>{
  for(let n=0;n<milliseconds;n+=10){now+=10;room.tick()}
 }
 function connect(name,account){
  const entry=room.join(name,account)
  let sequence=0
  function send(command={}){
   return room.input(entry.token,{x:0,z:0,yaw:0,run:false,dodge:false,attack:false,weapon:'fist',sequence:sequence++,...command})
  }
  return {...entry,send}
 }
 return {room,advance,connect}
}
function player(snapshot,id){return snapshot.players.find(p=>p.id===id)}

test('players share movement, punches, and knockback in one plaza',()=>{
 const {room,advance,connect}=scenario()
 const a=connect('오리둘'),b=connect()
 assert.notEqual(a.id,b.id)
 assert.equal(room.input('invalid',{}),null)
 assert.equal(a.send({x:-1,yaw:-Math.PI/2}).players.length,2)
 assert.equal(a.send().limited,true)
 advance(180)
 const snapshot=a.send({yaw:-Math.PI/2,attack:true})
 assert.ok(player(snapshot,a.id).x<-.8)
 assert.equal(player(snapshot,a.id).name,'오리둘')
 assert.equal(player(snapshot,b.id).hp,maxHealth)
 advance(190)
 const hit=b.send()
 assert.equal(player(hit,b.id).hp,maxHealth-weapons.fist.damage[0])
 assert.equal(player(hit,b.id).hit,1)
 assert.equal(player(hit,a.id).landed,1)
 assert.ok(player(hit,b.id).x<-3)
 room.leave(a.token)
 advance(70)
 assert.equal(b.send().players.length,1)
 advance(4600)
 assert.equal(b.send(),null)
})

test('sprint is faster and dodge is bounded by four-second cooldown',()=>{
 function distance(run) {
  const {advance,connect}=scenario(),a=connect()
  a.send({z:1,run});advance(200)
  return player(a.send(),a.id).z-5
 }
 assert.ok(distance(true)>distance(false)*1.5)
 const {advance,connect}=scenario(),a=connect()
 const start=player(a.send({dodge:true,z:1}),a.id)
 assert.equal(start.cooldown,4)
 assert.equal(start.dodges,1)
 advance(dodgeTime*1000+10)
 const first=player(a.send({dodge:true,z:1}),a.id)
 assert.ok(first.z>5+dodgeSpeed*dodgeTime*.9)
 assert.equal(first.dodging,false)
 assert.equal(first.dodges,1)
 advance(4000-dodgeTime*1000-10)
 const second=player(a.send({dodge:true,z:1}),a.id)
 assert.equal(second.dodging,true)
 assert.equal(second.dodges,2)
})

function duel(weapon,stars=0){
 const {advance,connect}=scenario()
 const a=connect(undefined,{uid:'a',weapon,stars:{[weapon]:stars},owned:['fist','hammer',weapon]}),b=connect()
 // a starts at (0,5) and walks toward b at (-3,5) until within reach.
 const send=(command={})=>a.send({yaw:-Math.PI/2,weapon,...command})
 send({x:-1});advance(220)
 send();advance(320)
 return {a:{...a,send},b,advance}
}

test('fist combos grow with stars: jab, one-two, one-two-three',()=>{
 // Count how many punches land when mashing attack as fast as the combo allows.
 function mash(stars){
  const {a,b,advance}=duel('fist',stars)
  const combos=[]
  for(let i=0;i<3;i++){
   const me=player(a.send({attack:true}),a.id);combos.push(me.combo)
   advance(weapons.fist.chain+10)
  }
  advance(400)
  return {combos,hp:player(b.send(),b.id).hp}
 }
 const zero=mash(0),one=mash(1),two=mash(2)
 assert.deepEqual(zero.combos,[0,0,0],'0 stars: every press is a fresh jab, after the long recovery')
 assert.equal(zero.hp,maxHealth-weapons.fist.damage[0],'only one jab fits in the time')
 assert.deepEqual(one.combos.slice(0,2),[0,1])
 assert.deepEqual(two.combos,[0,1,2])
 assert.ok(weapons.fist.damage[2]>weapons.fist.damage[0],'the third punch is the strongest')
})
test('hammer: one sweep at 0 stars, two sweeps at 1 star; stars upgrade live',()=>{
 function sweeps(stars){
  const {a,advance}=duel('hammer',stars)
  a.send({attack:true});advance(weapons.hammer.chain+10)
  return player(a.send({attack:true}),a.id)
 }
 assert.equal(sweeps(0).attack,1)
 const two=sweeps(1);assert.equal(two.attack,2);assert.equal(two.combo,1)
 const {room,advance,connect}=scenario()
 const c=connect(undefined,{uid:'c',weapon:'hammer'})
 room.setStars('c','hammer',1)
 c.send({weapon:'hammer',attack:true});advance(weapons.hammer.chain+10)
 assert.equal(player(c.send({weapon:'hammer',attack:true}),c.id).attack,2)
})
test('squeaky hammer hits harder, knocks farther and swings slower than a fist',()=>{
 function knockback(weapon){
  const {a,b,advance}=duel(weapon)
  const before=player(b.send(),b.id).x
  a.send({attack:true})
  advance(weapons[weapon].windup+600)
  const target=player(b.send(),b.id)
  return {distance:before-target.x,hp:target.hp,hitWeapon:target.hitWeapon}
 }
 const fist=knockback('fist'),hammer=knockback('hammer')
 assert.equal(hammer.hp,maxHealth-weapons.hammer.damage[0])
 assert.equal(hammer.hitWeapon,'hammer')
 assert.ok(hammer.distance>fist.distance*2.5)
 assert.ok(weapons.hammer.recover>weapons.fist.recover*1.8)
 const {a,advance}=duel('hammer')
 a.send({attack:true});advance(weapons.fist.chain)
 assert.equal(player(a.send({attack:true}),a.id).attack,1)
 advance(50)
 assert.equal(player(a.send({weapon:"laser"}),a.id).weapon,"hammer")
})

test('doors open and close with interact, block when shut, and stay open on someone in the doorway',()=>{
 let now=0
 const room=createPlaza(()=>now)
 const advance=ms=>{for(let n=0;n<ms;n+=10){now+=10;room.tick()}}
 const a=room.join('문지기'),b=room.join()
 let sa=0,sb=0
 const send=(c={})=>room.input(a.token,{x:0,z:0,yaw:0,run:false,dodge:false,attack:false,weapon:'fist',sequence:sa++,...c})
 const door=doors[0]
 const entry=send()
 assert.equal(entry.doors[0],0)
 const player=snapshot=>snapshot.players.find(p=>p.id===a.id)
 room._place(a.token,door.x,door.z+1.2)
 advance(50)
 let s=send({interact:true})
 assert.equal(s.doors[0],1,'door opens when in reach')
 advance(300)
 const walk=(z,ms)=>{for(let t=0;t<ms;t+=100){s=send({z});advance(100)}return send()}
 s=walk(-1,400)
 assert.ok(player(s).z<door.z-.5,'walks in through the open door')
 assert.equal(player(s).ack,sa-1,'snapshot acknowledges the last command')
 advance(300)
 s=send({interact:true})
 assert.equal(s.doors[0],0,'closes from inside')
 advance(300)
 s=walk(1,900)
 assert.ok(player(s).z<door.z,'closed door blocks the way out')
 // b standing in the doorway keeps it from closing.
 advance(300);s=send({interact:true});assert.equal(s.doors[0],1)
 room._place(b.token,door.x,door.z)
 advance(300);s=send({interact:true})
 assert.equal(s.doors[0],1,'does not close on a player in the doorway')
 advance(300)
 assert.equal(room.input(b.token,{x:0,z:0,yaw:0,sequence:sb++,interact:true}).doors[0],1)
})

test('jump is a short airborne window counted for other players',()=>{
 const {advance,connect}=scenario(),a=connect()
 const first=player(a.send({jump:true}),a.id)
 assert.equal(first.jumps,1)
 advance(100)
 assert.equal(player(a.send({jump:true}),a.id).jumps,1,'no double jump mid-air')
 advance(jumpTime*1000)
 assert.equal(player(a.send({jump:true}),a.id).jumps,2)
})

test('ducks jump onto a bench, stand on it, and drop off the edge',()=>{
 const {room,advance,connect}=scenario(),a=connect()
 const [bx,bz]=benches[0]
 // Start in front of the bench (+z side) and walk into it: the seat blocks a duck on the ground.
 room._place(a.token,bx,bz+1.6)
 let y=0
 for(let i=0;i<8;i++){advance(100);a.send({z:-1})}
 advance(50);let me=player(a.send({z:-1}),a.id)
 assert.ok(me.z>bz+.44,'blocked on the ground');assert.equal(me.y,0)
 // Jump while pushing forward: lands on the seat.
 advance(50);a.send({z:-1,jump:true})
 advance(100);a.send({z:-1});advance(100);a.send({z:-1})
 for(let i=0;i<6;i++){advance(100);me=player(a.send(),a.id)}
 assert.ok(Math.abs(me.y-.7)<.01,'standing on the bench, y='+me.y)
 assert.ok(Math.abs(me.z-bz)<.5)
 assert.equal(groundAt(me.x,me.z),.7)
 // Walk off the far side... the backrest side is also part of the seat footprint, so walk sideways.
 for(let i=0;i<10;i++){advance(100);me=player(a.send({x:1}),a.id)}
 advance(400);me=player(a.send(),a.id)
 assert.equal(me.y,0,'fell back to the ground');assert.ok(me.x>bx+1.1)
 y=me.y;assert.equal(y,0)
})

test('lightning strikes the aimed ground for 50 after a short warning, only if owned',()=>{
 const {room,advance,connect}=scenario()
 const a=connect(undefined,{uid:'a',skills:['lightning']}),b=connect(),c=connect()
 const bolt=skills.lightning
 room._place(b.token,5,5);room._place(c.token,9,5)
 advance(50)
 c.send({cast:'lightning',tx:5,tz:5}) // c owns no skills: ignored
 let snap=a.send({cast:'lightning',tx:5.3,tz:5})
 assert.equal(player(snap,a.id).casts,1);assert.equal(player(snap,c.id).casts,0)
 assert.equal(player(snap,b.id).hp,maxHealth,'nothing before the delay')
 advance(bolt.delay+20)
 snap=b.send()
 assert.equal(player(snap,b.id).hp,maxHealth-bolt.damage);assert.equal(player(snap,b.id).hitWeapon,'lightning')
 assert.equal(player(snap,c.id).hp,maxHealth,'outside the radius')
 assert.equal(player(snap,a.id).hp,maxHealth,'the caster is safe')
 advance(50);assert.equal(player(a.send({cast:'lightning',tx:5,tz:5}),a.id).casts,1,'cooldown')
 for(let t=0;t<bolt.cooldown;t+=1000){advance(1000);a.send()}
 advance(50);snap=a.send({cast:'lightning',tx:30,tz:5})
 const me=player(snap,a.id)
 assert.equal(me.casts,2)
 assert.ok(Math.hypot(me.castX-me.x,me.castZ-me.z)<=bolt.range+.01,'aim clamped to range')
})

test('terrain boundaries match server collision substeps',()=>{
 const p={x:pond.x,z:pond.z+pond.r+playerRadius+1}
 moveAcross(p,0,-20)
 assert.ok(p.z>pond.z+pond.r)
 assert.ok(clearAt(p.x,p.z))
 const edge={x:49,z:40}
 moveAcross(edge,20,0)
 assert.ok(edge.x>52&&edge.x<=halfSize-playerRadius)
})

test('trampoline launches on landings and repeats without another jump input',()=>{
 const {room,advance,connect}=scenario()
 const a=connect(),pad=bouncePads[0]
 room._place(a.token,pad.x,pad.z)
 const standing=player(a.send(),a.id)
 assert.equal(standing.hp,200)
 assert.equal(standing.bounces,0)
 advance(150)
 assert.equal(player(a.send({jump:true}),a.id).jumps,1)
 advance(700)
 const first=player(a.send(),a.id)
 assert.equal(first.bounces,1)
 assert.ok(first.y>0)
 advance(1450)
 const repeated=player(a.send(),a.id)
 assert.ok(repeated.bounces>=2)
 assert.equal(repeated.jumps,1)
})

test('portal changes position once and puts the player on clear ground beyond the destination pad',()=>{
 const {room,advance,connect}=scenario(),a=connect()
 for(const [i,gate] of warps.entries()){
  room._place(a.token,gate.x,gate.z)
  const destination=warpDestination(i)
  const moved=player(a.send({interact:true}),a.id)
  assert.deepEqual([moved.x,moved.z,moved.warped],[destination.x,destination.z,i+1])
  assert.ok(clearAt(moved.x,moved.z,[],0))
  advance(100)
  assert.equal(player(a.send({interact:true}),a.id).warped,i+1)
  advance(700)
 }
})

test('spring heals combat damage on the server and caps HP at 200',()=>{
 const {room,advance,connect}=scenario(),a=connect(),b=connect()
 room._place(a.token,0,5);room._place(b.token,0,6)
 a.send({attack:true})
 advance(220)
 const wounded=player(b.send(),b.id).hp
 assert.ok(wounded<200)
 room._place(b.token,springs[0].x,springs[0].z)
 advance(250)
 const recovering=player(b.send(),b.id).hp
 assert.ok(recovering>wounded&&recovering<200)
 advance(2500)
 assert.equal(player(b.send(),b.id).hp,200)
})

test('boost, mud, river current, bridges and airborne wind change shared movement',()=>{
 function traveled(spot,y,dx){
  const body={x:spot.x,z:spot.z,y}
  walkTerrain(body,dx,0,.12,[])
  return Math.hypot(body.x-spot.x,body.z-spot.z)
 }
 const [x,z]=river.points.find(([x,z])=>riverFlow(x,z)&&clearAt(x,z,[],0))
 assert.ok(traveled(boostPads[0],0,.5)>.72)
 assert.ok(traveled(mudPatches[0],0,.5)<.34)
 assert.ok(traveled({x,z},0,0)>.2)
 assert.equal(traveled(bridges[0],0,0),0)
 assert.equal(traveled(windField,0,0),0)
 assert.ok(traveled(windField,1,0)>.2)
})

test('katana: slash, X slash, then a flurry of stabs; only owners can hold it',()=>{
 function mash(stars){
  const {a,b,advance}=duel('katana',stars)
  const combos=[]
  for(let i=0;i<3;i++){
   const me=player(a.send({attack:true}),a.id);combos.push(me.combo)
   advance(weapons.katana.chain+10)
  }
  return {combos,b:player(b.send(),b.id)}
 }
 const zero=mash(0),one=mash(1),two=mash(2)
 assert.deepEqual(zero.combos,[0,0,0])
 assert.deepEqual(one.combos.slice(0,2),[0,1])
 assert.deepEqual(two.combos,[0,1,2])
 assert.deepEqual(weapons.katana.damage,[15,15,20])
 assert.ok(weapons.katana.recover<weapons.fist.recover,'faster than fists')
 // The first slash lands after its short windup for 15.
 const {a,b,advance}=duel('katana')
 a.send({attack:true});advance(windupFor('katana',0)+20)
 const target=player(b.send(),b.id)
 assert.equal(target.hp,200-15);assert.equal(target.hitWeapon,'katana')
 // The stab flurry takes longer to land but reaches farther in a narrower cone.
 assert.ok(windupFor('katana',2)>windupFor('katana',0)*3)
 assert.ok(rangeFor('katana',2)>rangeFor('katana',0) && arcFor('katana',2)>arcFor('katana',0))
 // Without a katana in the bag the duck keeps its fists.
 const later=scenario()
 const c=later.connect(undefined,{uid:'c',weapon:'katana'})
 assert.equal(c.weapon,'fist')
 assert.equal(player(c.send({weapon:'katana'}),c.id).weapon,'fist')
 later.advance(50)
 assert.equal(player(c.send({weapon:'hammer'}),c.id).weapon,'hammer')
})

test('car boarding is exclusive, a fast car runs players over, E exits',async()=>{
 const {carSpawns}=await import('../shared/cars.mjs')
 const {room,advance,connect}=scenario(),a=connect(),b=connect(),c=connect(),{x,z,yaw}=carSpawns[0]
 room._place(a.token,x,z);room._place(b.token,x,z);room._place(c.token,x,z)
 assert.equal(player(a.send({interact:true}),a.id).seat,0)
 // The next one takes the free passenger seat; once both seats are taken nobody else gets in.
 let ride=player(c.send({interact:true}),c.id);assert.equal(ride.car,0);assert.equal(ride.seat,1)
 assert.equal(player(b.send({interact:true}),b.id).car,-1)
 // b stands 9 units ahead of the car; the car speeds up before it reaches b.
 room._place(b.token,x+Math.sin(yaw)*9,z+Math.cos(yaw)*9)
 let state
 advance(50)
 for(let i=0;i<40&&player(state=b.send(),b.id).hp===maxHealth;i++){advance(50);a.send({gas:1})}
 assert.ok(player(state,b.id).hp<maxHealth)
 assert.ok(player(state,b.id).vy>0)
 const hp=player(state,b.id).hp
 advance(50);state=b.send()
 assert.equal(player(state,b.id).hp,hp)
 advance(400)
 assert.equal(player(a.send({interact:true}),a.id).car,-1)
})

test('car access rejects walls, closed doors, airborne players and unsafe exits',async()=>{
 const {canReachCar,exitCar}=await import('../shared/cars.mjs')
 const {houses,house}=await import('../shared/world.mjs')
 const [hx,hz]=houses[0]
 assert.equal(canReachCar({x:hx+2,z:hz,y:0},{x:hx+4,z:hz},[]),false)
 const door=doors[0],car={x:door.x,z:door.z+1.1,yaw:0}
 assert.equal(canReachCar({x:door.x,z:door.z-1.1,y:0},car,[]),false)
 assert.equal(canReachCar({x:5,z:5,y:2},{x:5,z:6},[]),false)
 const exit=exitCar({x:5,z:5,yaw:0},[])
 assert.ok(exit&&clearAt(exit.x,exit.z,[]))
 assert.ok(Math.hypot(exit.x-5,exit.z-5)>1.5)
 assert.equal(exitCar({x:hx+house.w-.1,z:hz,yaw:0},[]),null)
})

test('two seats: right passenger cannot drive, left driver speeds up, steers and slows down',async()=>{
 const {carSpawns}=await import('../shared/cars.mjs')
 const {room,advance,connect}=scenario(),driver=connect(),passenger=connect(),spawn=carSpawns[0]
 // The driver's left is +x at yaw 0: (cos yaw, -sin yaw).
 const left={x:Math.cos(spawn.yaw),z:-Math.sin(spawn.yaw)}
 room._place(driver.token,spawn.x+left.x*1.8,spawn.z+left.z*1.8);room._place(passenger.token,spawn.x-left.x*1.8,spawn.z-left.z*1.8)
 let state=driver.send({interact:true})
 assert.equal(player(state,driver.id).seat,0)
 state=passenger.send({interact:true})
 assert.equal(player(state,passenger.id).seat,1)
 advance(60);passenger.send({gas:1});advance(100)
 state=driver.send()
 assert.equal(state.cars[0].x,spawn.x);assert.equal(state.cars[0].z,spawn.z)
 // Gas builds speed gradually instead of jumping to the top speed.
 advance(50);driver.send({gas:1});advance(50)
 const slow=driver.send({gas:1}).cars[0].speed
 assert.ok(slow>0&&slow<3)
 for(let i=0;i<6;i++){advance(50);driver.send({gas:1})}
 const fast=passenger.send().cars[0].speed
 assert.ok(fast>slow)
 // D turns right: the heading turns clockwise seen from above (yaw goes down).
 const heading=state.cars[0].yaw
 advance(50);driver.send({gas:1,steer:1});advance(150)
 state=passenger.send()
 assert.ok(state.cars[0].yaw<heading)
 assert.equal(player(state,passenger.id).x,state.cars[0].x)
 // S brakes.
 const before=state.cars[0].speed
 advance(50);driver.send({gas:-1});advance(100)
 assert.ok(passenger.send().cars[0].speed<before)
 // Without a driver the car rolls to a stop and the passenger cannot move it.
 advance(400);driver.send({interact:true});advance(3000)
 state=passenger.send({gas:1})
 const x=state.cars[0].x,z=state.cars[0].z
 advance(100);state=passenger.send()
 assert.equal(state.cars[0].x,x);assert.equal(state.cars[0].z,z)
})

test('vehicles crash like heavy cars: shoved by weight, skid and spin; walls stop them',async()=>{
 const {driveCar,bumpVehicles,carBlocked,carSpawns,pushFromCars,carOverlap,velocityOf}=await import('../shared/cars.mjs')
 // A car driving into a parked car: bang, the parked one is shoved forward and skids to a stop,
 // the moving one loses most of its speed but does not bounce backwards.
 const parked={kind:'car',x:0,z:20,yaw:0},car={kind:'car',x:0,z:10,yaw:0,speed:0}
 let crash=null
 for(let i=0;i<90;i++){
  driveCar(car,i<40?1:0,0,.033,[]);driveCar(parked,0,0,.033,[],true)
  const hit=bumpVehicles([car,parked],[])
  if(hit.length&&!crash)crash={power:hit[0][2],car:car.speed,parked:velocityOf(parked).z}
 }
 assert.ok(crash&&crash.power>8,'a real crash')
 assert.ok(crash.car>=0&&crash.car<crash.power*.6,'the driver slows hard but does not bounce back')
 assert.ok(crash.parked>crash.power*.4,'the parked car takes the hit')
 assert.ok(parked.z>23,'and skids away')
 assert.ok(Math.abs(velocityOf(parked).z)<.5,'then stops')
 // A bike hitting a heavy car nearly stops; the car only gets nudged.
 const bike={kind:'bike',x:0,z:-10,yaw:0,speed:10},truck={kind:'car',x:0,z:-8,yaw:Math.PI/2,speed:0}
 bumpVehicles([bike,truck],[])
 const vb=velocityOf(bike),vt=velocityOf(truck)
 assert.ok(Math.abs(vb.z)<3,'bike loses its speed')
 assert.ok(vt.z>0&&vt.z<4,'car is nudged')
 // Hitting the corner spins the other car.
 const corner={kind:'car',x:1.6,z:2.9,yaw:0,speed:0},ram={kind:'car',x:0,z:0,yaw:0,speed:15}
 bumpVehicles([ram,corner],[])
 assert.notEqual(corner.spin??0,0)
 // A gentle touch just nudges, without a crash.
 const tapper={kind:'car',x:0,z:0,yaw:0,speed:1},b={kind:'car',x:0,z:3.9,yaw:0,speed:0}
 assert.equal(bumpVehicles([tapper,b],[]).length,0)
 assert.ok(velocityOf(b).z>0)
 // The fountain blocks a car.
 const toFountain={kind:'car',x:0,z:-12,yaw:0,speed:0}
 for(let i=0;i<120;i++)driveCar(toFountain,1,0,.033,[])
 assert.ok(toFountain.z<-2.1-1.98+.3)
 for(const spawn of carSpawns)assert.equal(carBlocked(spawn,undefined,undefined,undefined,[]),false)
 const duck={x:parked.x+.3,z:parked.z+1,y:0}
 pushFromCars(duck,[parked],[])
 assert.equal(carOverlap(duck.x,duck.z,parked),null)
 const {room,advance,connect}=scenario(),a=connect(),spawn=carSpawns[0]
 room._place(a.token,spawn.x+Math.sin(spawn.yaw)*6,spawn.z+Math.cos(spawn.yaw)*6)
 for(let i=0;i<30;i++){advance(50);a.send({x:-Math.sin(spawn.yaw),z:-Math.cos(spawn.yaw)})}
 advance(50)
 const me=player(a.send(),a.id)
 assert.equal(carOverlap(me.x,me.z,spawn),null)
 assert.ok(Math.hypot(me.x-spawn.x,me.z-spawn.z)<2.6)
})

test('hammer shoves furniture, fists do not; it stops blocking and comes back after 30s',async()=>{
 const {props,houses,clearAt:clear}=await import('../shared/world.mjs')
 const {propLife}=await import('../shared/props.mjs')
 const {room,advance,connect}=scenario()
 const [hx,hz]=houses[0],bed=props.findIndex(p=>p.kind==='bed'&&p.house===0)
 const a=connect(undefined,{uid:'a',weapon:'hammer',owned:['fist','hammer']})
 // Stand in the house, below the bed, facing it (-z).
 room._place(a.token,props[bed].x,props[bed].z+1.9)
 advance(50)
 let state=a.send({yaw:Math.PI,weapon:'fist',attack:true});advance(400)
 state=a.send({yaw:Math.PI,weapon:'fist'})
 assert.equal(state.props.length,0,'a fist does not move furniture')
 advance(800);a.send({yaw:Math.PI,weapon:'hammer'});advance(100)
 a.send({yaw:Math.PI,weapon:'hammer',attack:true});advance(weapons.hammer.windup+50)
 state=a.send({yaw:Math.PI,weapon:'hammer'})
 const moved=state.props.find(p=>p[0]===bed)
 assert.ok(moved,'the bed was hit')
 assert.ok(moved[2]<0,'it slid away from the hammer (towards -z)')
 assert.ok(Math.hypot(moved[1],moved[2])>.5,'and skidded along the back wall')
 assert.ok(player(state,a.id).landed>0)
 // Where the bed stood is now walkable.
 assert.equal(clear(props[bed].x,props[bed].z,Object.assign([],{knocked:new Set([bed])}),0),true)
 assert.equal(clear(props[bed].x,props[bed].z,[],0),false)
 // Trees need more than a hammer.
 assert.ok(state.props.every(p=>props[p[0]].kind!=='tree'))
 // 30 seconds later it is back (the duck walked away from the spot first).
 room._place(a.token,hx-2.2,hz+1.6)
 for(let t=0;t<propLife+500;t+=1000){advance(1000);a.send({yaw:Math.PI})}
 advance(50)
 const after=a.send({yaw:Math.PI});assert.equal(after.props.length,0,JSON.stringify([after.props,player(after,a.id).x,player(after,a.id).z,hx,hz]))
})

test('lightning fells a tree; a fallen tree stops blocking until it stands up',()=>{
 return import('../shared/world.mjs').then(({props,trees})=>{
  const {room,advance,connect}=scenario()
  const tree=props.findIndex(p=>p.kind==='tree'&&Math.hypot(p.x,p.z)<40)
  const {x,z}=props[tree]
  const a=connect(undefined,{uid:'a',skills:['lightning']})
  room._place(a.token,x+3,z)
  advance(50)
  a.send({cast:'lightning',tx:x+.5,tz:z})
  advance(skills.lightning.delay+50)
  const state=a.send()
  const fallen=state.props.find(p=>p[0]===tree)
  assert.ok(fallen,'the tree fell')
  assert.equal(fallen[4],1)
  assert.ok(trees.length>0)
 })
})

const settle=()=>new Promise(resolve=>setImmediate(resolve))
const texts=snapshot=>snapshot.chat.map(m=>m.text)

test('chat reaches everyone once; private replies only their player; flood is limited',()=>{
 const {advance,connect}=scenario()
 const a=connect('철수'),b=connect('영희')
 advance(50);a.send({chat:'  안녕하세요  '})
 advance(50);let seen=b.send()
 const line=seen.chat.find(m=>m.text==='안녕하세요')
 assert.ok(line,'control characters stripped, trimmed');assert.equal(line.from,'철수');assert.equal(line.system,false)
 advance(50);assert.ok(!b.send({seen:line.id}).chat.some(m=>m.id===line.id),'acknowledged lines are not sent again')
 advance(700);a.send({chat:'도배'});advance(50);a.send({chat:'도배2'})
 advance(50);seen=b.send();assert.ok(texts(seen).includes('도배'));assert.ok(!texts(seen).includes('도배2'),'too fast')
 advance(50);b.send({chat:'/money 철수 100'})
 advance(50);assert.ok(texts(b.send()).includes('명령어는 관리자만 쓸 수 있어요.'))
 advance(50);assert.ok(!texts(a.send()).some(t=>t.includes('관리자')),'the reply is private')
 advance(50);assert.ok(!texts(a.send()).some(t=>t.startsWith('/')),'commands are not said aloud')
})

test('admin commands: tp, summon, give, skill and money save to the account first',async()=>{
 const grants=[]
 const {room,advance,connect}=scenario({onGrant:async(kind,uid,value,count)=>{grants.push([kind,uid,value,count]);return kind==='gold'?String(1000+count):undefined}})
 const admin=connect('관리자',{uid:'boss',admin:true}),b=connect('영희',{uid:'yh',owned:['fist']}),guest=connect()
 room._place(admin.token,5,5);room._place(b.token,9,5);room._place(guest.token,-20,10)
 advance(50)
 let say=async text=>{advance(700);guest.send();b.send();advance(50);admin.send({chat:text});await settle();advance(50);return texts(admin.send())}
 assert.ok((await say('/tp 영희 관리자')).some(t=>t.includes('영희 → 관리자')))
 advance(50);let snap=b.send(),me=player(snap,b.id),boss=player(snap,admin.id)
 assert.ok(Math.hypot(me.x-boss.x,me.z-boss.z)<2,'beside the admin');assert.equal(me.warped,1)
 assert.ok((await say('/tp '+player(snap,guest.id).name.replace(' ','')+' 나')).some(t=>t.includes('이동했어요')),'names match without spaces')
 advance(50);const before=admin.send().cars.length
 assert.ok((await say('/summon 오토바이')).some(t=>t.includes('소환')))
 advance(50);snap=admin.send();const bike=snap.cars.at(-1)
 assert.equal(snap.cars.length,before+1);assert.equal(bike.kind,'bike')
 boss=player(snap,admin.id);assert.ok(bike.z>boss.z+1&&Math.abs(bike.x-boss.x)<.1,'in front of the admin (facing +z)')
 assert.ok((await say('/summon 헬리콥터')).some(t=>t.includes('소환할 수 있는 것')))
 assert.ok((await say('/give 영희 카타나 3')).some(t=>t.includes('카타나 3개')))
 assert.deepEqual(grants.at(-1),['weapon','yh','katana',3])
 advance(50);snap=b.send({weapon:'katana'});assert.equal(player(snap,b.id).weapon,'katana','now owned in the plaza');assert.equal(player(snap,b.id).grants,1)
 assert.ok(texts(snap).some(t=>t.includes('받았어요')),'the target is told')
 assert.ok((await say('/skill 영희 파도')).some(t=>t.includes('파도')))
 assert.deepEqual(grants.at(-1),['skill','yh','wave',1])
 assert.ok((await say('/money 영희 500')).some(t=>t.includes('+500')&&t.includes('1500')))
 {const got=await say('/money '+player(snap,guest.id).name.replace(' ','')+' 5');assert.ok(got.some(t=>t.includes('계정이 없어')),JSON.stringify(got))}
 assert.ok((await say('/money 없는사람 5')).some(t=>t.includes('광장에 없어요')))
 assert.equal(grants.length,3)
})

test('wave rolls from the caster, sweeps players and vehicles in its path once',()=>{
 const {room,advance,connect}=scenario()
 const rule=skills.wave
 const a=connect(undefined,{uid:'a',skills:['wave']}),b=connect(),c=connect()
 room._place(a.token,5,5);room._place(b.token,5,10);room._place(c.token,5,1)
 advance(50)
 let snap=a.send({cast:'wave',tx:5,tz:5+rule.range})
 assert.equal(player(snap,a.id).casts,1);assert.equal(player(snap,a.id).castSkill,'wave')
 assert.equal(player(snap,a.id).castFromZ,5)
 advance(rule.delay+5/rule.speed*1000+200)
 snap=b.send()
 assert.equal(player(snap,b.id).hp,maxHealth-rule.damage);assert.equal(player(snap,b.id).hitWeapon,'wave')
 assert.ok(player(snap,b.id).z>10.5,'pushed along the wave')
 assert.equal(player(snap,c.id).hp,maxHealth,'behind the caster is safe')
 advance(2000);assert.equal(player(b.send(),b.id).hp,maxHealth-rule.damage,'hit once')
})

test('Retona: four seats, the closest free one; heavy in a crash',async()=>{
 const {carSpawns,vehicles,bumpVehicles,freeSeat}=await import('../shared/cars.mjs')
 const id=carSpawns.findIndex(c=>c.kind==='retona'),{x,z,yaw}=carSpawns[id]
 const {room,connect}=scenario(),riders=[0,1,2,3,4].map(()=>connect())
 for(const r of riders)room._place(r.token,x,z)
 const seats=riders.map(r=>player(r.send({interact:true}),r.id))
 assert.deepEqual(seats.slice(0,4).map(p=>p.car),[id,id,id,id])
 assert.deepEqual(seats.slice(0,4).map(p=>p.seat).sort(),[0,1,2,3])
 assert.equal(seats[4].car,-1,'full')
 // Standing by the back right door picks the back right seat.
 const retona={kind:'retona',x:0,z:0,yaw:0}
 assert.equal(freeSeat({x:-2,z:-1},retona,new Set()),3)
 assert.equal(freeSeat({x:-2,z:-1},retona,new Set([3])),1)
 // A car driving into a parked Retona bounces off; the Retona barely moves.
 const car={kind:'car',x:0,z:-3,yaw:0,speed:15,vx:0,vz:0},heavy={kind:'retona',x:0,z:0,yaw:Math.PI/2,speed:0,vx:0,vz:0}
 bumpVehicles([car,heavy],[])
 assert.ok(vehicles.retona.mass>vehicles.car.mass)
 assert.ok(Math.hypot(heavy.vx,heavy.vz)+Math.abs(heavy.speed)<Math.abs(15-car.speed),JSON.stringify([car,heavy]))
})

test('firework is harmless: it goes off over the aimed spot without hurting or pushing anyone',()=>{
 const {room,advance,connect}=scenario()
 const a=connect(undefined,{uid:'a',skills:['firework']}),b=connect()
 room._place(a.token,5,5);room._place(b.token,8,5)
 advance(50)
 let snap=a.send({cast:'firework',tx:8,tz:5})
 assert.equal(player(snap,a.id).casts,1);assert.equal(player(snap,a.id).castSkill,'firework')
 advance(skills.firework.delay+100)
 snap=b.send();const target=player(snap,b.id)
 assert.equal(target.hp,maxHealth);assert.equal(target.hit,0);assert.ok(Math.hypot(target.x-8,target.z-5)<.01)
})
