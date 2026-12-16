// 네트워크 개편: 주변만 + 바뀐 칸만 보내는 프레임 (server/shared/netsync.mjs, room.frame).
import test from 'node:test'
import assert from 'node:assert/strict'
import {createPlaza} from '../game/room.mjs'
import {createMirror,applyFrame,diffEntry,patchEntry,sightRadius,slimEntry} from '../shared/netsync.mjs'
import {normalizeNpc} from '../shared/npcs.mjs'

function scenario(hooks) {
 let now=0
 const room=createPlaza(()=>now,hooks)
 const advance=milliseconds=>{for(let n=0;n<milliseconds;n+=10){now+=10;room.tick()}}
 function connect(name,account){
  const entry=room.join(name,account)
  let sequence=0
  const send=(command={})=>room.input(entry.token,{x:0,z:0,yaw:0,run:false,dodge:false,attack:false,weapon:'fist',sequence:sequence++,...command},true)
  return {...entry,send}
 }
 return {room,advance,connect}
}
// What a page gets: the frame as JSON, laid over what it had.
const wire=value=>JSON.parse(JSON.stringify(value))
function receive(mirror,frame){assert.ok(frame&&!frame.replaced);return applyFrame(mirror,wire(frame))}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)

test('a full frame matches the whole snapshot for everything near, and leaves out what is far',()=>{
 const {room,advance,connect}=scenario({citizens:2,taxis:true})
 const a=connect('가'),b=connect('나')
 a.send({z:1});b.send({x:1,run:true});advance(400)
 const mirror=createMirror()
 assert.equal(receive(mirror,room.frame(a.token,{full:true})),true)
 const whole=wire(room.view(a.token)),me=whole.players.find(p=>p.id===a.id)
 for(const p of whole.players){
  const d=distance(p,me)
  if(d<sightRadius.enter)assert.deepEqual(mirror.players.get(p.id),slimEntry(p,p.id===a.id),`player ${p.id} at ${d.toFixed(0)} m`)
  if(d>sightRadius.exit)assert.equal(mirror.players.has(p.id),false)
 }
 let far=0
 for(const c of whole.cars){
  const d=distance(c,me)
  if(d<sightRadius.enter)assert.deepEqual(mirror.cars.get(c.id),slimEntry(c,true),`car ${c.id}`)
  if(d>sightRadius.exit){far++;assert.equal(mirror.cars.has(c.id),false)}
 }
 assert.ok(far>0,'some cars are out of sight on this map')
 // winterMs and day follow the wall clock (Date.now), read a moment apart.
 for(const key in whole)if(!['players','cars','winterMs','day'].includes(key))assert.deepEqual(mirror.top[key],whole[key],key)
})

test('after the first frame only what changed is sent',()=>{
 const {room,advance,connect}=scenario()
 const a=connect('가'),b=connect('나')
 const mirror=createMirror()
 receive(mirror,room.frame(a.token,{full:true}))
 // Nothing moved: nothing about the ducks or the cars goes out again.
 const quiet=room.frame(a.token)
 assert.equal(quiet.players?.u?.find(p=>p.id===b.id),undefined)
 assert.equal(quiet.cars,undefined)
 receive(mirror,quiet)
 b.send({x:1});advance(200)
 const moved=room.frame(a.token),change=moved.players.u.find(p=>p.id===b.id)
 assert.ok(change&&change.x!==undefined)
 assert.equal(change.name,undefined,'the name did not change')
 assert.equal(change.appearance,undefined)
 assert.ok(JSON.stringify(moved).length<1500,'a small update: '+JSON.stringify(moved).length)
 receive(mirror,moved)
 const whole=wire(room.view(a.token))
 assert.deepEqual(mirror.players.get(b.id),slimEntry(whole.players.find(p=>p.id===b.id)))
 assert.deepEqual(mirror.players.get(a.id),slimEntry(whole.players.find(p=>p.id===a.id),true))
 assert.equal(mirror.players.get(b.id).ack,undefined,'only my own ack is sent')
})

test('ducks far off come and go with distance, and show on the map in between',()=>{
 const {room,advance,connect}=scenario()
 const a=connect('가')
 const me=room.view(a.token).players.find(p=>p.id===a.id)
 const place=dx=>room.setNpcs([{id:9,def:normalizeNpc({name:'먼여우',look:'fox-0',x:me.x+dx,z:me.z})}])
 place(-500);advance(50)
 const fox=()=>room.view(a.token).players.find(p=>p.name==='먼여우')
 const id=fox().id
 const mirror=createMirror()
 const first=wire(room.frame(a.token,{full:true}))
 applyFrame(mirror,first)
 assert.equal(mirror.players.has(id),false)
 assert.ok(first.far.u.some(f=>f[0]===id),'on the map')
 assert.equal(first.far.u.some(f=>f[0]===a.id),false,'I am drawn myself')
 // On the map it moves every frame, not once a second; standing still, nothing is sent.
 place(-480);advance(50)
 const moved=wire(room.frame(a.token))
 assert.deepEqual(moved.far.u.map(f=>f[0]),[id])
 applyFrame(mirror,moved)
 assert.equal(mirror.far.get(id)[1],Math.round(me.x-480))
 advance(50)
 const still=wire(room.frame(a.token))
 assert.equal(still.far,undefined)
 applyFrame(mirror,still)
 // 망원경 sees it.
 a.send({farView:true});advance(50)
 assert.equal(receive(mirror,room.frame(a.token)),true)
 assert.ok(mirror.players.has(id))
 a.send({farView:false});advance(50)
 assert.equal(receive(mirror,room.frame(a.token)),true)
 assert.equal(mirror.players.has(id),false)
 place(-30);advance(50)
 assert.equal(receive(mirror,room.frame(a.token)),true)
 assert.deepEqual(mirror.players.get(id),slimEntry(wire(fox())))
})

test('leaving is sent as a removal, and a page that missed a frame gets everything again',()=>{
 const {room,advance,connect}=scenario()
 const a=connect('가'),b=connect('나')
 const mirror=createMirror()
 receive(mirror,room.frame(a.token,{full:true}))
 assert.ok(mirror.players.has(b.id))
 room.leave(b.token);advance(40)
 const gone=room.frame(a.token)
 assert.ok(gone.players.r.includes(b.id))
 receive(mirror,gone)
 assert.equal(mirror.players.has(b.id),false)
 // A frame lost on the way (HTTP polling): the next one asked with the old number is whole.
 room.frame(a.token,{got:mirror.seq})
 const again=room.frame(a.token,{got:mirror.seq})
 assert.equal(again.full,1)
 assert.equal(receive(mirror,again),true)
 // Out of order without being whole: refused, so the page asks for everything.
 const stale=createMirror()
 assert.equal(applyFrame(stale,wire(room.frame(a.token))),false)
})

test('a short silence keeps the duck where it was',()=>{
 const {room,advance,connect}=scenario()
 const a=connect('가'),b=connect('나')
 a.send({z:1});advance(1500)
 const before=room.view(b.token).players.find(p=>p.id===a.id)
 // b keeps playing (one input a second) while a is silent.
 const wait=ms=>{for(let t=0;t<ms;t+=1000){advance(1000);b.send()}}
 wait(20000)
 const after=room.view(b.token).players.find(p=>p.id===a.id)
 assert.ok(after,'still in the plaza after 20 s without input')
 assert.ok(Math.abs(after.z-before.z)<2,'and it stopped walking')
 assert.ok(room.frame(a.token,{full:true}).players.u.some(p=>p.id===a.id))
 wait(30000)
 assert.equal(room.view(b.token).players.find(p=>p.id===a.id),undefined)
 assert.equal(room.frame(a.token),null)
})

test('entries are diffed by field, and removed fields are named',()=>{
 assert.equal(diffEntry({id:'1',x:1,a:{b:1}},{id:'1',x:1,a:{b:1}}),null)
 assert.deepEqual(diffEntry({id:'1',x:1,s:2},{id:'1',x:2,s:undefined}),{x:2,$d:['s']})
 assert.deepEqual(patchEntry({id:'1',x:1,s:2},{id:'1',x:2,$d:['s']}),{id:'1',x:2})
})

test('a driver whose connection drops keeps the seat, and the car comes to a stop',async()=>{
 const {carSpawns}=await import('../shared/cars.mjs')
 const {room,advance,connect}=scenario(),a=connect('운전자'),b=connect('구경꾼'),{x,z}=carSpawns[0]
 room._place(a.token,x,z)
 a.send({interact:true});advance(250)
 a.send({interact:true,board:true})
 for(let t=0;t<1500;t+=50){advance(50);a.send({gas:1});b.send()}
 const moving=room.view(b.token).cars.find(c=>c.id===0)
 assert.ok(Math.abs(moving.speed)>2,'driving')
 // 10 s with nothing from the driver (a phone in a tunnel): still in the seat, the car stops.
 for(let t=0;t<10000;t+=500){advance(500);b.send()}
 const driver=room.view(b.token).players.find(p=>p.id===a.id)
 assert.equal(driver.car,0);assert.equal(driver.seat,0)
 assert.ok(Math.abs(room.view(b.token).cars.find(c=>c.id===0).speed)<.5,'stopped')
 // Back again: driving on from the same seat.
 for(let t=0;t<600;t+=50){advance(50);a.send({gas:1})}
 assert.ok(Math.abs(room.view(a.token).cars.find(c=>c.id===0).speed)>1)
})
