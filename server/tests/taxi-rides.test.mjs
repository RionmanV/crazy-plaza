import test from 'node:test'
import assert from 'node:assert/strict'
import {createPlaza} from '../game/room.mjs'
import {createTaxis} from '../game/taxi.mjs'
import {approachCar} from '../game/bots.mjs'
import {autoSteer,replanAuto} from '../shared/autopilot.mjs'
import {taxiFare} from '../shared/taxi.mjs'
import {taxiLines as L} from '../game/taxi-lines.mjs'
import {busToWorld,carOverlap,driveCar} from '../shared/cars.mjs'

test('택시 기본 20G에 30m마다 1G가 붙는다',()=>{
 assert.deepEqual([0,29.9,30,60].map(taxiFare),[20,20,21,22])
})

for(const choice of [0,.75])test(`미탑승 호출 ${choice<.5?'추격':'불평 후 떠나기'}`,()=>{
 const players=new Map(),cars=[]
 const fleet=createTaxis({players,cars,open:[],random:()=>choice,
  placeCar(kind,x,z,yaw){const car={id:cars.length,kind,x,z,yaw,speed:0};cars.push(car);return car},
  addNpc(npc,name,x,z,yaw){const driver={npc,id:name,name,x,z,yaw,warped:0};players.set(name,driver);return driver},
  driveTo:()=>true,autoOf:()=>null,follow:()=>{},stopAuto:()=>{},say:()=>{},reply:()=>{},seatTaken:()=>false})
 const [taxi]=cars
 const caller={id:'caller',token:'caller',x:taxi.x,z:taxi.z,car:-1,bus:-1,gold:'150'}
 players.set(caller.id,caller)
 fleet.call(caller,1000);fleet.tick(1050,.05)
 assert.equal(taxi.taxi.mode,'wait')
 fleet.tick(13060,.05)
 assert.equal(taxi.taxi.mode,choice<.5?'chase':'return')
 assert.equal(taxi.taxi.fare,0)
})

test('쓰러진 택시 기사는 10초 후 이동된 자기 택시 운전석에서 부활한다',()=>{
 let time=1000
 const room=createPlaza(()=>time,{taxis:true}),a=room.join('손님',null)
 const frame=room.input(a.token,{x:0,z:0,yaw:0,sequence:0})
 const car=frame.cars.find(c=>c.kind==='taxi'),driver=frame.players.find(p=>p.npc==='taxi'&&p.car===car.id)
 room._hurt(driver.id,999,a.token)
 const live=room._find(driver.id)
 Object.assign(live,{x:car.x+45,z:car.z+40,car:-1,seat:-1})
 for(;time<11000;time+=50){room.tick();if(time%1000===0)room.input(a.token,{x:0,z:0,yaw:0,sequence:time})}
 room.tick()
 assert.equal(live.car,car.id)
 assert.equal(live.seat,0)
 assert.ok(live.hp>0)
})

test('택시 뒷좌석 두 자리에는 각각 F로 탈 수 있다',()=>{
 let now=1000,sequence=0
 const room=createPlaza(()=>now,{taxis:true})
 const a=room.join('왼쪽 손님',null),b=room.join('오른쪽 손님',null)
 const send=(who,extra={})=>room.input(who.token,{x:0,z:0,yaw:0,weapon:'fist',sequence:sequence++,...extra})
 const taxi=send(a).cars.find(c=>c.kind==='taxi')
 for(const [who,side,index] of [[a,1,2],[b,-1,3]]){
  const door=busToWorld(taxi,side*1.7,-1.25);room._place(who.token,door.x,door.z)
  now+=100
  const frame=send(who,{board:true,interact:true})
  assert.equal(frame.players.find(p=>p.id===who.id).seat,index)
 }
 now+=100;room.tick()
 assert.equal(send(a).cars.find(c=>c.id===taxi.id).taxi.passenger,a.id)
})

test('손을 흔들면 근처 빈 택시가 멈추고 미탑승 손님은 추격하지 않는다',()=>{
 let now=1000,sequence=0
 const room=createPlaza(()=>now,{taxis:true})
 const a=room.join('손님',null)
 const send=(extra={})=>room.input(a.token,{x:0,z:0,yaw:0,weapon:'fist',sequence:sequence++,...extra})
 const taxi=send().cars.find(c=>c.kind==='taxi')
 room._place(a.token,taxi.x+Math.sin(taxi.yaw)*5,taxi.z+Math.cos(taxi.yaw)*5)
 now+=200
 const called=send({emote:'wave'})
 assert.equal(called.cars.find(c=>c.id===taxi.id).taxi.caller,a.id)
 assert.ok(called.chat.some(line=>L.hailed.includes(line.text)&&!line.bubbleOnly))
 let waiting=false,dismissed=false
 for(let i=0;i<500&&!dismissed;i++){
  now+=50;room.tick()
  const fresh=send(),view=fresh.cars.find(c=>c.id===taxi.id).taxi
  waiting||=view.mode==='wait'
  dismissed=waiting&&view.caller===null
  assert.notEqual(view.mode,'chase')
 }
 assert.ok(waiting&&dismissed)
})

test('미결제 택시에서 접속을 끊으면 한 번 징수되고 다시 접속할 때 알려 준다',async()=>{
 let now=1000,sequence=0
 const charges=[],phoneStore={spendGold(uid,amount){charges.push([uid,amount]);return '980'}}
 const room=createPlaza(()=>now,{taxis:true,phoneStore})
 const a=room.join('손님',{uid:'account',gold:'1000'})
 const send=token=>room.input(token,{x:0,z:0,yaw:0,weapon:'fist',sequence:sequence++})
 const taxi=send(a.token).cars.find(c=>c.kind==='taxi')
 Object.assign(room._find(a.id),{car:taxi.id,seat:1})
 now+=100;room.tick()
 room.leave(a.token);room.leave(a.token)
 await new Promise(resolve=>setImmediate(resolve))
 assert.deepEqual(charges,[['account',20]])
 const back=room.join('손님',{uid:'account',gold:'980'})
 assert.ok(send(back.token).chat.some(line=>line.text.includes('택시 요금 20G가 결제')))
})

test('택시 기사는 가까이서 한 사과를 한 번만 받아 준다',()=>{
 let now=1000,sequence=0
 const room=createPlaza(()=>now,{taxis:true})
 const a=room.join('손님',null)
 const send=(extra={})=>room.input(a.token,{x:0,z:0,yaw:0,weapon:'fist',sequence:sequence++,...extra})
 const initial=send(),driver=initial.players.find(p=>p.npc==='taxi')
 const taxi=initial.cars.find(c=>c.kind==='taxi'&&c.id===driver.car)
 const attack=()=>{
  const car=send().cars.find(c=>c.id===taxi.id)
  room._place(a.token,car.x+2,car.z)
  room._hurt(driver.id,1,a.token);now+=50;room.tick()
 }
 now+=100;attack();now+=100
 let frame=send({emote:'sorry'})
 assert.ok(frame.chat.some(line=>L.hit.includes(line.text)))
 assert.equal(frame.cars.find(c=>c.id===taxi.id).taxi.mode,'return')
 assert.ok(frame.chat.some(line=>L.forgive.includes(line.text)))
 now+=800;attack();now+=100
 frame=send({emote:'sorry'})
 assert.equal(frame.cars.find(c=>c.id===taxi.id).taxi.mode,'shoot')
 assert.ok(frame.chat.some(line=>L.refuse.includes(line.text)))
})

for(const fleeAgain of [false,true])test(fleeAgain?
 '사과한 뒤 다시 도망치면 기사가 미납 요금을 유지하며 추격한다':
 '미납 손님의 첫 사과가 받아들여진 뒤 걸어서도 결제할 수 있다',async()=>{
 let now=1000,sequence=0
 const charges=[],phoneStore={spendGold(uid,amount){charges.push([uid,amount]);return '980'}}
 const room=createPlaza(()=>now,{taxis:true,phoneStore})
 const a=room.join('미납 손님',{uid:'rider',gold:'1000'})
 const rider=room._find(a.id)
 const send=(extra={})=>room.input(a.token,{x:0,z:0,yaw:0,weapon:'fist',sequence:sequence++,...extra})
 const taxi=send().cars.find(c=>c.kind==='taxi')
 const view=frame=>frame.cars.find(c=>c.id===taxi.id).taxi
 Object.assign(rider,{car:taxi.id,seat:1})
 now+=100;room.tick()
 Object.assign(rider,{car:-1,seat:-1})
 room._place(a.token,taxi.x,taxi.z)
 now+=100;room.tick()
 room._place(a.token,taxi.x+17,taxi.z);now+=2000;room.tick()
 let frame=send()
 assert.equal(view(frame).mode,'chase')
 const car=frame.cars.find(c=>c.id===taxi.id)
 room._place(a.token,car.x+3,car.z);now+=100
 frame=send({emote:'sorry'})
 assert.equal(view(frame).mode,'settle')
 assert.equal(view(frame).fare,20)
 assert.equal(view(frame).passenger,a.id)
 assert.ok(frame.chat.some(line=>L.forgiveFare.some(s=>s.replaceAll('${fare}','')===line.text.replace(/\d+(?=G)/,''))))
 now+=1000;room.tick()
 assert.equal(view(send()).mode,'settle')
 if(fleeAgain){
  room._place(a.token,car.x+20,car.z);now+=100;room.tick()
  frame=send()
  assert.equal(view(frame).mode,'chase')
  assert.equal(view(frame).fare,20)
  assert.ok(frame.chat.some(line=>L.settleBroken.includes(line.text)))
 }
 now+=100;send({phone:{do:'payTaxi'}})
 await new Promise(resolve=>setImmediate(resolve))
 assert.deepEqual(charges,[['rider',20]])
 now+=100
 const paid=view(send())
 assert.equal(paid.mode,'return')
 assert.equal(paid.fare,0)
})

test('빈 택시를 두 번 들이받으면 경고하고 세 번째에 요금 없이 싸운다',()=>{
 let now=1000,sequence=0
 const room=createPlaza(()=>now,{taxis:true})
 const player=room.join('운전자',null)
 const send=()=>room.input(player.token,{x:0,z:0,yaw:0,weapon:'fist',sequence:sequence++})
 const frame=send(),taxi=frame.cars.find(car=>car.kind==='taxi')
 const ram=frame.cars.find(car=>car.kind==='car'&&!car.display)
 Object.assign(room._find(player.id),{car:ram.id,seat:0})
 let result=frame
 for(const [index,said] of [L.bump,L.bump,L.bumpFight].entries()){
  const {x,z,yaw}=result.cars.find(car=>car.id===taxi.id)
  Object.assign(ram,{x:x-Math.sin(yaw)*3.95,z:z-Math.cos(yaw)*3.95,yaw,speed:20,vx:0,vz:0})
  now+=1100;room.tick()
  for(let i=0;i<4;i++){now+=50;room.tick()}
  result=send()
  assert.equal(result.cars.find(car=>car.id===taxi.id).taxi.mode,index<2?'cruise':'shoot')
  assert.ok(result.chat.some(entry=>entry.npc&&said.includes(entry.text)&&!entry.bubbleOnly))
 }
 const view=result.cars.find(car=>car.id===taxi.id).taxi
 assert.equal(view.passenger,player.id)
 assert.equal(view.fare,0)
})

test('앞을 막은 차에 두 번 경고하고 끼임 복귀 없이 길막에 대응한다',()=>{
 const cars=[],players=new Map(),lines=[],routes=new Map()
 let shots=0
 const fleet=createTaxis({
  cars,players,open:[],
  placeCar(kind,x,z,yaw){
   const car={id:cars.length,kind,x,z,yaw,speed:0}
   cars.push(car)
   return car
  },
  addNpc(npc,name,x,z,yaw){
   const driver={id:name,name,npc,x,z,yaw,warped:0}
   players.set(name,driver)
   return driver
  },
  follow:(car,route)=>routes.set(car.id,{route,loop:true,i:0}),
  stopAuto:car=>routes.delete(car.id),autoOf:car=>routes.get(car.id),
  seatTaken:()=>false,vehicleTarget:player=>player,rifle:()=>{shots++},say:line=>lines.push(line)
 })
 const taxi=cars[0],{x,z,yaw}=taxi
 const blocker={id:cars.length,kind:'car',x:x+Math.sin(yaw)*5.5,z:z+Math.cos(yaw)*5.5,yaw:yaw+Math.PI/2,speed:0}
 cars.push(blocker)
 players.set('driver',{id:'driver',token:'driver',car:blocker.id,seat:0,x:blocker.x,z:blocker.z})
 for(const time of [1000,4000,9000,13200])fleet.tick(time,.05)
 assert.ok(lines.some(l=>L.block1.includes(l)))
 assert.ok(lines.some(l=>L.block2.includes(l)))
 assert.deepEqual([taxi.x,taxi.z,taxi.taxi.mode],[x,z,'cruise'])
 assert.equal(shots,0)
 fleet.tick(14000,.05)
 assert.equal(taxi.taxi.mode,'shoot')
 assert.equal(taxi.taxi.passenger,'driver')
 assert.equal(shots,1)
})

test('기사는 옆 차와 택시 차체를 피해 운전석 쪽으로 돌아간다',()=>{
 const taxi={kind:'taxi',x:100,z:76,yaw:0}
 const parked={kind:'car',x:100,z:80,yaw:Math.PI/2}
 const driver={x:97,z:76,y:0,yaw:0,mind:{}}
 const open=Object.assign([],{botTraffic:{cars:[taxi,parked]}})
 let ready=false
 for(let i=0;i<160&&!ready;i++){
  ready=approachCar(driver,taxi,0,open,i*50,.05)
  driver.x+=driver.moveX*.18
  driver.z+=driver.moveZ*.18
  assert.ok(!carOverlap(driver.x,driver.z,taxi)&&!carOverlap(driver.x,driver.z,parked))
 }
 assert.ok(ready)
 assert.ok(driver.x>taxi.x)
})

for(const [obstacleName,pedestrian,speed] of [['보행자',true,0],['정차 차량',false,0],['느린 차량',false,2]])test(`순찰 택시는 ${obstacleName} 옆으로 지나 순찰을 이어 간다`,()=>{
 const taxi={kind:'taxi',x:100,z:60,yaw:0,speed:0}
 const auto={route:[[100,60],[100,70],[100,80],[100,90],[100,100]],i:0,loop:true,goal:[100,100],top:12}
 const obstacle={id:1,kind:'car',x:100,z:72,yaw:Math.PI/2,speed}
 const bodies=pedestrian?[obstacle]:[],cars=pedestrian?[]:[obstacle]
 let done=false
 for(let i=0;i<600&&!done;i++){
  if(auto.replan)replanAuto(taxi,auto)
  const step=autoSteer(taxi,auto,.05,bodies,cars)
  driveCar(taxi,step.gas,step.steer,.05,[])
  assert.ok(!carOverlap(taxi.x,taxi.z,obstacle))
  done=step.done
 }
 assert.ok(done&&taxi.z>96)
})

test('택시 동승자가 요금을 내면 한 번만 차감되고 하차 대기 시간이 지나면 모두 내린다',async()=>{
 let now=1000
 const charges=[]
 const phoneStore={spendGold(uid,amount){charges.push({uid,amount});return '980'}}
 const room=createPlaza(()=>now,{taxis:true,phoneStore})
 let sequence=0
 const a=room.join('손님',{uid:'customer',gold:'1000'}),b=room.join('동승자',{uid:'rider',gold:'1000'})
 const send=(entry,extra={})=>room.input(entry.token,{x:0,z:0,yaw:0,weapon:'fist',sequence:sequence++,...extra})
 const frame=send(a),taxi=frame.cars.find(car=>car.kind==='taxi')
 const customer=room._find(a.id),rider=room._find(b.id)
 Object.assign(customer,{car:taxi.id,seat:1})
 Object.assign(rider,{car:taxi.id,seat:2})
 function advance(ms){
  for(let elapsed=0;elapsed<ms;elapsed+=50){
   now+=50
   if(elapsed%500===0){send(a);send(b)}
   room.tick()
  }
 }
 advance(200)
 send(b,{phone:{do:'payTaxi'}})
 send(a,{phone:{do:'payTaxi'}})
 await new Promise(resolve=>setImmediate(resolve))
 assert.deepEqual(charges,[{uid:'rider',amount:20}])
 advance(600)
 assert.equal(send(a).cars.find(car=>car.id===taxi.id).taxi.paid,true)
 advance(20500)
 assert.equal(customer.car,-1)
 assert.equal(rider.car,-1)
 assert.equal(charges.length,1)
})

test('택시가 목적지를 기다리다 먼저 안내하고 요금을 받지 않고 하차시킨다',()=>{
 let now=1000,sequence=0
 const room=createPlaza(()=>now,{taxis:true})
 const a=room.join('손님',null)
 const send=()=>room.input(a.token,{x:0,z:0,yaw:0,weapon:'fist',sequence:sequence++})
 const taxi=send().cars.find(car=>car.kind==='taxi'),person=room._find(a.id)
 Object.assign(person,{car:taxi.id,seat:1})
 for(let elapsed=0;elapsed<25500;elapsed+=50){
  now+=50
  if(elapsed%500===0)send()
  room.tick()
  if(elapsed===15000)assert.equal(person.car,taxi.id)
 }
 assert.equal(person.car,-1)
})

test('물에 빠진 택시와 물에 서 있는 택시 기사는 몇 초 뒤 도로로 돌아간다',async()=>{
 const {waterDepth}=await import('../shared/world.mjs')
 let time=1000
 const room=createPlaza(()=>time,{taxis:true}),a=room.join('손님',null)
 const frame=room.input(a.token,{x:0,z:0,yaw:0,sequence:0})
 const [first,second]=frame.cars.filter(c=>c.kind==='taxi')
 const car=room._car(first.id),other=room._car(second.id)
 const driver=[...frame.players].find(p=>p.npc==='taxi'&&p.car===second.id),walker=room._find(driver.id)
 assert.ok(waterDepth(-110,200)>.6)
 Object.assign(car,{x:-110,z:200,speed:0,vx:0,vz:0})
 Object.assign(walker,{car:-1,seat:-1,x:-100,z:200})
 assert.ok(waterDepth(walker.x,walker.z)>.6)
 for(;time<6500;time+=50)room.tick()
 assert.ok(waterDepth(car.x,car.z)<.6)
 assert.equal(walker.car,other.id)
 assert.ok(waterDepth(other.x,other.z)<.6)
})

test('택시 기사를 쓰러뜨리면 원한을 모두 잊는다',()=>{
 let time=1000
 const room=createPlaza(()=>time,{taxis:true}),a=room.join('손님',null)
 const frame=room.input(a.token,{x:0,z:0,yaw:0,sequence:0})
 const car=frame.cars.find(c=>c.kind==='taxi'),driver=room._find(frame.players.find(p=>p.npc==='taxi'&&p.car===car.id).id)
 room._place(a.token,car.x+4,car.z)
 room._hurt(driver.id,5,a.token);time+=50;room.tick()
 assert.equal(room._car(car.id).taxi.mode,'shoot')
 room._hurt(driver.id,999,a.token);time+=50;room.tick()
 assert.equal(driver.hurtBy,null)
 for(;time<12500;time+=50)room.tick()
 assert.ok(driver.hp>0)
 assert.ok(['cruise','return'].includes(room._car(car.id).taxi.mode))
})

test('추격하는 택시는 사이에 집이 있으면 돌아서 따라온다',async()=>{
 const {houses}=await import('../shared/world.mjs')
 let now=1000,seq=0
 const room=createPlaza(()=>now,{taxis:true})
 const a=room.join('도망자',null),me=room._find(a.id)
 const send=(extra={})=>room.input(a.token,{x:0,z:0,yaw:0,weapon:'fist',sequence:seq++,...extra})
 const car=room._car(send().cars.find(c=>c.kind==='taxi').id)
 const door=busToWorld(car,1.7,-1.25);room._place(a.token,door.x,door.z)
 now+=100;send({board:true,interact:true});now+=100;room.tick()
 const [hx,hz]=houses[0]
 Object.assign(car,{x:hx-26,z:hz,yaw:Math.PI/2,speed:0,vx:0,vz:0})
 Object.assign(me,{car:-1,seat:-1,x:car.x,z:car.z})
 now+=100;room.tick()
 room._place(a.token,hx+9,hz)
 let closest=Infinity
 for(let i=0;i<500&&!me.respawnAt;i++){now+=50;room.tick();if(i%20===0)send();closest=Math.min(closest,Math.hypot(car.x-me.x,car.z-me.z))}
 assert.ok(closest<6,`가장 가까이 온 거리 ${closest.toFixed(1)}m`)
})

test('자율주행 차는 앞의 느린 차를 바깥쪽(오른쪽)으로 추월한다',()=>{
 const car={id:0,kind:'car',x:100,z:40,yaw:0,speed:8}
 const auto={route:[[100,40],[100,60],[100,80],[100,100],[100,120],[100,140]],i:0,goal:[100,140],top:14}
 const slow={id:1,kind:'car',x:100,z:52,yaw:0,speed:4,vx:0,vz:4}
 let passedOn=0,minX=Infinity
 for(let i=0;i<500;i++){
  slow.z+=4*.05
  if(auto.replan)replanAuto(car,auto)
  const step=autoSteer(car,auto,.05,[],[slow])
  driveCar(car,step.gas,step.steer,.05,[])
  assert.ok(!carOverlap(car.x,car.z,slow),'부딪히지 않는다')
  minX=Math.min(minX,car.x)
  if(!passedOn&&car.z>slow.z+6)passedOn=i
  if(step.done)break
 }
 assert.ok(passedOn>0,'느린 차를 앞질렀다')
 assert.ok(minX<98,'오른쪽(바깥쪽)으로 비켜 지나갔다: '+minX.toFixed(1))
})

test('바깥쪽이 막혀 있으면 안쪽(왼쪽)으로 추월한다',()=>{
 const car={id:0,kind:'car',x:100,z:40,yaw:0,speed:8}
 const auto={route:[[100,40],[100,60],[100,80],[100,100],[100,120],[100,140]],i:0,goal:[100,140],top:14}
 const slow={id:1,kind:'car',x:100,z:52,yaw:0,speed:4,vx:0,vz:4}
 // A row of parked cars on the right (outside).
 const parked=[60,68,76,84,92,100].map((z,k)=>({id:2+k,kind:'car',x:96.2,z,yaw:0,speed:0}))
 let maxX=-Infinity,passed=false
 for(let i=0;i<500;i++){
  slow.z+=4*.05
  if(auto.replan)replanAuto(car,auto)
  const step=autoSteer(car,auto,.05,[],[slow,...parked])
  driveCar(car,step.gas,step.steer,.05,[])
  assert.ok(!carOverlap(car.x,car.z,slow))
  maxX=Math.max(maxX,car.x)
  if(car.z>slow.z+6)passed=true
  if(step.done)break
 }
 assert.ok(passed,'느린 차를 앞질렀다')
 assert.ok(maxX>102,'왼쪽(안쪽)으로 지나갔다: '+maxX.toFixed(1))
})
