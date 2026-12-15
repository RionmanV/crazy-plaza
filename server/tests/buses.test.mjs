import test from 'node:test'
import assert from 'node:assert/strict'
import {createPlaza} from '../game/room.mjs'
import {busDoorOutside} from '../shared/cars.mjs'
import {busLines,busStops,busRules} from '../shared/buses.mjs'

test('버스 노선은 번호마다 한 대씩 다니고 정류장마다 선다',()=>{
 assert.ok(busLines.length>=2)
 assert.ok(busStops.length>=busLines.flatMap(l=>l.stops).length/2)
 let now=1000
 const room=createPlaza(()=>now,{buses:true}),a=room.join('승객',null)
 const lineBuses=room.input(a.token,{x:0,z:0,yaw:0,sequence:0}).cars.filter(c=>c.line)
 assert.deepEqual(lineBuses.map(c=>c.line).sort(),busLines.map(l=>l.number).sort())
 const reached=new Map()
 for(let i=0;i<2400;i++){
  now+=50;room.tick()
  for(const {id,line} of lineBuses){const stop=room._car(id).busStop;if(stop){const l=reached.get(line)??[];if(l.at(-1)!==stop.number)l.push(stop.number);reached.set(line,l)}}
 }
 for(const line of busLines)assert.ok((reached.get(line.number)?.length??0)>=3,`${line.number}번 버스가 정류장을 돈다: ${reached.get(line.number)}`)
})

test('정류장에 선 버스는 문으로 타면 5G를 내고, 달릴 때는 못 탄다',async()=>{
 let now=1000,sequence=0
 const charges=[]
 const phoneStore={spendGold(uid,amount){charges.push({uid,amount});return '995'}}
 const room=createPlaza(()=>now,{buses:true,phoneStore})
 const a=room.join('승객',{uid:'rider',gold:'1000'}),me=room._find(a.id)
 const send=(extra={})=>room.input(a.token,{x:0,z:0,yaw:0,weapon:'fist',sequence:sequence++,...extra})
 const bus=room._car(send().cars.find(c=>c.line===1).id)
 assert.ok(bus.busStop,'처음엔 첫 정류장에 서 있다')
 const door=busDoorOutside(bus);room._place(a.token,door.x,door.z)
 now+=800;send({interact:true,board:true});now+=50;room.tick()
 await new Promise(r=>setImmediate(r))
 assert.equal(me.bus,bus.id,'탔다')
 assert.deepEqual(charges,[{uid:'rider',amount:busRules.fare}])
 // Off again, then wait for it to drive off and try the door while it moves.
 Object.assign(me,{bus:-1});room._place(a.token,door.x+30,door.z+30)
 for(let i=0;i<200&&bus.busStop;i++){now+=50;room.tick()}
 assert.equal(bus.busStop,null,'출발했다')
 for(let i=0;i<20;i++){now+=50;room.tick()}
 const moving=busDoorOutside(bus);room._place(a.token,moving.x,moving.z)
 bus.speed=Math.min(bus.speed??0,3)
 now+=800;send({interact:true,board:true});now+=50;room.tick()
 assert.equal(me.bus,-1,'달리는 버스(정류장 아님)는 못 탄다')
 assert.equal(charges.length,1)
})
