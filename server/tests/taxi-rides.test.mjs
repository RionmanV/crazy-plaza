import test from 'node:test'
import assert from 'node:assert/strict'
import {createPlaza} from '../game/room.mjs'
import {taxiFare} from '../shared/taxi.mjs'

test('택시 기본 20G에 30m마다 1G가 붙는다',()=>{
 assert.deepEqual([0,29.9,30,60].map(taxiFare),[20,20,21,22])
})

test('차로 빈 택시를 들이받으면 기사가 화를 내고 요금 없이 들이받은 운전자를 쫓는다',()=>{
 let now=1000,sequence=0
 const room=createPlaza(()=>now,{taxis:true})
 const player=room.join('운전자',null)
 const send=()=>room.input(player.token,{x:0,z:0,yaw:0,weapon:'fist',sequence:sequence++})
 const frame=send(),taxi=frame.cars.find(car=>car.kind==='taxi')
 const ram=frame.cars.find(car=>car.kind==='car'&&!car.display)
 const {x,z,yaw}=taxi
 Object.assign(ram,{x:x-Math.sin(yaw)*3.95,z:z-Math.cos(yaw)*3.95,yaw,speed:15,vx:0,vz:0})
 Object.assign(room._find(player.id),{car:ram.id,seat:0})
 for(let i=0;i<5;i++){now+=50;room.tick()}
 const result=send(),view=result.cars.find(car=>car.id===taxi.id).taxi
 assert.equal(view.mode,'chase')
 assert.equal(view.passenger,player.id)
 assert.equal(view.fare,0)
 assert.ok(result.chat.some(line=>line.npc&&line.text.includes('들이받아')&&!line.bubbleOnly))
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
