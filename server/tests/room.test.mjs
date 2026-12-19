import {duckHomes,inBotShop,shopGlassZ} from '../shared/botshop.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {createPlaza} from '../game/room.mjs'
import {clearAt,moveAcross,halfSize,maxHealth,pond,playerRadius,dodgeTime,dodgeSpeed,doors,jumpTime,jumpSpeed,walkSpeed,runSpeed,benches,groundAt,fall,walkTerrain,props,firstMansionDoor,firstObservatoryDoor} from '../shared/world.mjs'
import {bouncePads,bouncePadTop,springs,mudPatches,river,riverFlow,bridges,windField,lakes} from '../shared/terrain.mjs'
import {skills} from '../shared/skills.mjs'
import {mansion,mansionBays,mansionDesk,mansionFixtures,mansionLiftExit,mansionDoors,mansionSeats,mansionBookcaseDoor,mansionMusic} from '../shared/mansion.mjs'
import {weapons,windupFor,rangeFor,arcFor,startAttack} from '../shared/weapons.mjs'
import {observatory,observatoryLevels} from '../shared/observatory.mjs'
import {seats,standFrom} from '../shared/plaza-interactions.mjs'
import {havenAt} from '../shared/havens.mjs'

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

test('대나무 헬리콥터는 20초에 꺼지고 10초 대기하면 1초 충전된다',async()=>{
 const {bambooCharge,canToggleFlight}=await import('../shared/flight.mjs')
 const body={x:0,z:10,y:2,vy:0,flying:true,tap:10}
 bambooCharge(body,'bamboo',19.9)
 assert.ok(body.flying)
 bambooCharge(body,'bamboo',.11)
 assert.equal(body.flying,false)
 assert.equal(canToggleFlight(body,'bamboo',[]),false)
 bambooCharge(body,'bamboo',10)
 assert.equal(body.bambooCharge,1)
 assert.equal(canToggleFlight(body,'bamboo',[]),true)
 body.flying=true
 bambooCharge(body,'iron',10)
 assert.ok(body.flying)
 assert.equal(body.bambooCharge,2)
})

test('정글 사냥에서 가죽을 한 번만 줍고 잡화상에게 판다',async()=>{
 const {hideTrader,hidePrices}=await import('../shared/jungle.mjs')
 const bag={tiger:0,leopard:0}
 let hides=0
 const store={friends:async()=>[],
  collectHides:async(_,n,kind)=>{bag[kind]+=n;hides+=n;return {...bag}},
  sellHides:async(_,want)=>{const t=Math.min(bag.tiger,want.tiger),l=Math.min(bag.leopard,want.leopard);bag.tiger-=t;bag.leopard-=l;hides-=t+l;return {tiger_sold:t,leopard_sold:l,...bag,gold:String(100+t*hidePrices.tiger+l*hidePrices.leopard)}}}
 const {room,advance,connect}=scenario({wildlifeNpcs:true,phoneStore:store})
 const a=connect('사냥꾼',{uid:'hunter',gold:'100'}),b=connect('다른 손님',{uid:'other'})
 const animals=a.send().players
 const animal=animals.find(p=>p.wildlife==='tiger'),leopard=animals.find(p=>p.wildlife==='leopard')
 const bears=animals.filter(p=>p.wildlife==='bear')
 assert.equal(bears.length,2)
 for(const bear of bears){
  assert.equal(bear.maxHp,480)
  assert.equal(room._find(bear.id).def.damage,52)
  assert.equal(room._find(bear.id).runScale,room._find(leopard.id).runScale)
 }
 assert.deepEqual([animal.maxHp,leopard.maxHp],[350,245])
 assert.deepEqual([room._find(animal.id).def.damage,room._find(leopard.id).def.damage],[42,32])
 assert.ok(room._find(leopard.id).runScale>room._find(animal.id).runScale)
 room._hurt(animal.id,999,a.token)
 room._place(a.token,animal.x,animal.z);room._place(b.token,animal.x,animal.z)
 advance(50)
 assert.equal(b.send().players.find(p=>p.id===animal.id).lootable,false)
 assert.equal(a.send({interact:true,interactId:1}).players.find(p=>p.id===animal.id).lootable,false)
 await new Promise(setImmediate)
 assert.ok(hides>=2&&hides<=4)
 assert.equal(bag.tiger,hides,'호랑이 가죽으로 들어간다')
 const earned=hides
 advance(650);a.send({interact:true,interactId:2})
 await new Promise(setImmediate)
 assert.equal(hides,earned)
 // Away from the stall nothing sells; at it, only the number picked (one), then the rest.
 advance(650);a.send({sellHides:{tiger:1,leopard:0}})
 await new Promise(setImmediate)
 assert.equal(hides,earned)
 room._place(a.token,hideTrader.x,hideTrader.z)
 advance(650);a.send({sellHides:{tiger:1,leopard:0}})
 await new Promise(setImmediate)
 advance(50)
 assert.deepEqual(player(a.send(),a.id).hideBag,{tiger:earned-1,leopard:0,bear:0})
 assert.equal(hides,earned-1)
 advance(650);a.send({sellHides:{tiger:99,leopard:5}})
 await new Promise(setImmediate)
 advance(50)
 assert.equal(player(a.send(),a.id).hides,0)
 assert.equal(hides,0)
})

test('닉네임으로 꿀팁봇을 추가하고 전화하면 발신자에게만 팁이 온다',async()=>{
 const saved=[]
 const {advance,connect}=scenario({phoneStore:{friends:async()=>[],setTipsFriend:async(...args)=>saved.push(args)}})
 const a=connect('친구',{uid:'member'}),b=connect('구경꾼',{uid:'other'})
 a.send({phone:{do:'friend',name:'꿀팁봇'},phoneOpen:true})
 await new Promise(setImmediate)
 advance(300)
 const bot=a.send({phoneOpen:true}).phone.friends.find(f=>f.bot)
 assert.equal(bot.name,'꿀팁봇')
 assert.equal(bot.id,null)
 assert.deepEqual(saved,[['member',true]])
 advance(50)
 assert.equal(a.send({phone:{do:'call',uid:bot.uid},phoneOpen:true}).phone.call.role,'out')
 advance(1000)
 assert.ok(a.send().chat.some(message=>message.text.startsWith('꿀팁봇 · ')))
 assert.equal(b.send().chat.some(message=>message.text.startsWith('꿀팁봇 · ')),false)
})

test('시민봇은 여러 공격자를 기억하고 가까운 공격자가 쓰러지면 다른 쪽을 쫓는다',async()=>{
 const {botMind,provoke,think}=await import('../game/bots.mjs')
 const bot={x:10,z:10,y:0,yaw:0,mind:botMind(10,10)}
 const near={id:'near',x:10,z:13},far={id:'far',x:10,z:18}
 const standing=new Set([near,far])
 provoke(bot,far,100)
 provoke(bot,near,200)
 think(bot,p=>standing.has(p),300,.05,[])
 assert.equal(bot.mind.chase,near)
 standing.delete(near)
 think(bot,p=>standing.has(p),400,.05,[])
 assert.equal(bot.mind.chase,far)
})

test('내 차의 운전석과 조수석은 지정된 친구에게 각각 허용된다',async()=>{
 const saved=[]
 const phoneStore={
  friends:async uid=>uid==='owner'?[{uid:'driver',state:'friend'},{uid:'rider',state:'friend'}]:[],
  spendGold:async()=> '900',
  setCarSeats:async(...args)=>saved.push(args),
 }
 const {room,advance,connect}=scenario({phoneStore})
 const owner=connect('차주',{uid:'owner',gold:'1000',gear:['myCar']})
 const driver=connect('운전 친구',{uid:'driver'}),rider=connect('동승 친구',{uid:'rider'}),stranger=connect('다른 사람',{uid:'stranger'})
 const settle=()=>new Promise(resolve=>setImmediate(resolve))
 advance(100);owner.send({phoneOpen:true});await settle()
 advance(350);owner.send({phone:{do:'carSeats',car:'myCar',driver:['driver'],passenger:['stranger']}});await settle()
 assert.equal(saved.length,0,'친구가 아닌 계정은 지정할 수 없다')
 advance(350);owner.send({phone:{do:'carSeats',car:'myCar',driver:['driver'],passenger:['rider']}});await settle()
 assert.deepEqual(saved,[['owner','myCar',{driver:['driver'],passenger:['rider']}]])
 advance(350);owner.send({phone:{do:'callCar',car:'myCar'}});await settle()
 advance(100);const car=owner.send({phoneOpen:true}).cars.find(c=>c.owner===owner.id)
 assert.ok(car)
 const send=(who,command={})=>{advance(100);return who.send(command)}
 const atDoor=(who,side)=>room._place(who.token,car.x+Math.cos(car.yaw)*side*1.7,car.z-Math.sin(car.yaw)*side*1.7,0)
 atDoor(stranger,-1)
 let frame=send(stranger,{board:true,interact:true})
 assert.deepEqual(frame.cars.find(c=>c.id===car.id).frontSeats,[false,false])
 assert.equal(player(frame,stranger.id).car,-1)
 atDoor(rider,-1);frame=send(rider,{board:true,interact:true})
 assert.equal(player(frame,rider.id).seat,1)
 assert.equal(player(send(rider,{vehicleSeat:0}),rider.id).seat,1)
 atDoor(driver,1);frame=send(driver,{board:true,interact:true})
 assert.equal(player(frame,driver.id).seat,0)
 assert.deepEqual(frame.cars.find(c=>c.id===car.id).frontSeats,[true,false])
 advance(400);owner.send({phone:{do:'carSeats',car:'myCar',driver:[],passenger:['rider']}});await settle()
 frame=send(driver)
 assert.equal(player(frame,driver.id).car,-1,'정차 상태에서 허용이 해제되면 하차한다')
 assert.equal(player(frame,rider.id).seat,1,'조수석 허용은 그대로 적용된다')
})

test('옷장 앞에서 E로 숨고 다시 E로 같은 층에 나온다',()=>{
 const {room,advance,connect}=scenario(),a=connect('숨는 오리')
 const id=seats.findIndex(s=>s.kind==='wardrobe'&&standFrom(s,[]))
 assert.ok(id>=0)
 const wardrobe=seats[id],outside=standFrom(wardrobe,[])
 room._place(a.token,outside.x,outside.z,outside.y)
 const aim=Math.atan2(wardrobe.x-outside.x,wardrobe.z-outside.z)
 advance(100)
 assert.equal(player(a.send({interact:true,useYaw:aim}),a.id).sitting,id)
 advance(500)
 const out=player(a.send({interact:true}),a.id)
 assert.equal(out.sitting,-1)
 assert.equal(out.y,outside.y)
})

test('낮잠 카펫은 서 있을 때 무적 구역이 아니다',()=>{
 const nap=seats.find(s=>s.nap)
 assert.equal(havenAt(nap.x,nap.z),false)
})

test('observatory: call beside the wall panel and select a floor just after crossing the sill',()=>{
 const {room,advance,connect}=scenario(),a=connect('전망대 손님')
 const step=command=>{advance(100);return a.send(command)}
 room._place(a.token,observatory.x+2.27,observatory.z+2.45,0)
 let frame=step({interact:true,useYaw:Math.PI})
 assert.equal(frame.estate.observatoryElevator.phase,'opening')
 for(let i=0;i<8;i++)frame=step({})
 room._place(a.token,observatory.x,observatory.z+2.15,0)
 for(let i=0;i<20&&!frame.estate.lift;i++)frame=step({z:-.5})
 assert.equal(frame.estate.liftSite,'observatory')
 assert.ok(player(frame,a.id).z>observatory.z+.4,'still near the entrance inside the cabin')
 frame=step({mansion:{floor:1}})
 assert.deepEqual(frame.estate.lift.queue,[1],'the selection is accepted without walking to the rear panel')
 for(let i=0;i<25;i++)frame=step({})
 assert.equal(frame.estate.lift.phase,'moving','a boarded passenger clears the doorway sensor')
 for(let i=0;i<60&&frame.estate.lift.phase!=='open';i++)frame=step({})
 assert.equal(frame.estate.lift.floor,1)
 for(let i=0;i<5;i++)frame=step({x:1})
 assert.ok(player(frame,a.id).x>observatory.x+1.1,'walked against the cabin wall')
 for(let i=0;i<10&&frame.estate.lift;i++)frame=step({z:1})
 assert.equal(frame.estate.lift,null,'can leave an open cabin while walking along the wall')
 assert.equal(player(frame,a.id).y,observatory.deck)
})

test('observatory: a duck idling in the doorway does not keep the lift from leaving',()=>{
 const {room,advance,connect}=scenario(),a=connect('승객'),c=connect('문 앞에 선 오리')
 room._place(a.token,observatory.x,observatory.z+2.15,0)
 const step=(command={},other={})=>{advance(100);c.send(other);return a.send(command)}
 let frame=step({interact:true,useYaw:Math.PI})
 for(let i=0;i<8;i++)frame=step()
 for(let i=0;i<8;i++)frame=step({z:-1})
 assert.equal(frame.estate.liftSite,'observatory')
 // Someone else stands still on the sill.
 room._place(c.token,observatory.x+.3,observatory.z+1.6,0)
 frame=step({mansion:{floor:1}})
 assert.deepEqual(frame.estate.observatoryElevator.queue,[1])
 for(let i=0;i<20;i++)frame=step()
 assert.equal(frame.estate.lift.phase,'open','it waits a while for the doorway first')
 for(let i=0;i<60&&frame.estate.lift.phase==='open';i++)frame=step()
 assert.notEqual(frame.estate.lift.phase,'open','then it closes and leaves')
 const out=player(frame,c.id)
 assert.ok(out.z>observatory.z+1.94&&out.y===0,'the duck at the door steps back out of the doorway')
 for(let i=0;i<80&&!(frame.estate.lift.floor===1&&frame.estate.lift.phase==='open');i++)frame=step()
 assert.equal(frame.estate.lift.floor,1)
 assert.equal(player(frame,a.id).y,observatory.deck)
})

test('observatory: passengers share a working lift between the lobby, gallery and terrace',()=>{
 const {room,advance,connect}=scenario(),a=connect('전망대 손님'),b=connect('동행')
 for(const guest of [a,b])room._place(guest.token,observatory.x,observatory.z+2.15,0)
 const step=(command={},other={})=>{advance(100);b.send(other);return a.send(command)}
 let frame=step({z:-1})
 for(let i=0;i<5;i++)frame=step({z:-1})
 assert.ok(player(frame,a.id).z>observatory.z+1.4,'the closed door blocks access')
 frame=step({interact:true,useYaw:Math.PI})
 assert.equal(frame.estate.observatoryElevator.phase,'opening')
 assert.equal(frame.estate.elevator.phase,'idle')
 for(let i=0;i<8;i++)frame=step()
 assert.equal(frame.doors[firstObservatoryDoor],1)
 assert.equal(frame.doors[firstMansionDoor+1],0)
 for(let i=0;i<8;i++)frame=step({z:-1},{z:-1})
 assert.equal(frame.estate.liftSite,'observatory')
 for(let i=0;i<2;i++)frame=step({x:1})
 frame=step({mansion:{floor:1}})
 assert.deepEqual(frame.estate.observatoryElevator.queue,[1])
 for(let i=0;i<24;i++)frame=step()
 assert.equal(frame.estate.lift.phase,'moving')
 assert.ok(frame.estate.lift.y>0&&frame.estate.lift.y<observatory.deck)
 for(let i=0;i<60&&frame.estate.lift.phase!=='open';i++)frame=step()
 assert.equal(frame.estate.lift.floor,1)
 assert.equal(frame.doors[firstObservatoryDoor+1],1)
 assert.equal(player(frame,b.id).y,observatory.deck)
 frame=step({mansion:{floor:2}})
 for(let i=0;i<38;i++)frame=step()
 assert.equal(frame.estate.lift.floor,2)
 assert.equal(frame.estate.lift.phase,'open')
 assert.equal(frame.doors[firstObservatoryDoor+1],0)
 for(let i=0;i<12;i++)frame=step({z:1},{z:1})
 assert.equal(frame.estate.lift,null)
 assert.equal(player(frame,a.id).y,observatoryLevels[2])
 assert.ok(player(frame,a.id).z>observatory.z+2.15,'walked onto the terrace')
})

test('mansion: the lift travels between all floors, and two players share a bed and bathroom controls',()=>{
 const {room,advance,connect}=scenario(),a=connect('집 구경'),b=connect('친구')
 const lobby=mansionLiftExit(0)
 for(const guest of [a,b])room._place(guest.token,lobby.x,lobby.z,lobby.y)
 let frame=a.send({interact:true,useYaw:Math.PI})
 assert.equal(frame.estate.lift,null)
 advance(100);frame=b.send({interact:true,useYaw:Math.PI})
 assert.equal(frame.estate.elevator.target,0)
 assert.deepEqual(frame.estate.elevator.queue,[])
 assert.equal(frame.estate.lift,null)
 // A closed landing door physically stops a player approaching the cabin.
 a.send({z:-1});advance(240)
 assert.ok(player(a.send(),a.id).z>mansionDoors[0].z)
 advance(2300);frame=a.send()
 assert.equal(frame.estate.elevator.phase,'open')
 for(const guest of [a,b]){
  advance(50);guest.send({z:-1});advance(240)
  assert.equal(guest.send().estate.lift.floor,0)
 }
 advance(50);assert.deepEqual(a.send({mansion:{floor:2}}).estate.elevator.queue,[])
 for(let i=0;i<5;i++){advance(50);a.send({z:-1});b.send({z:-1})}
 for(let i=0;i<3;i++){advance(50);a.send({x:1})}
 advance(50);a.send({mansion:{floor:2}})
 advance(1500);frame=b.send({z:1})
 assert.equal(frame.estate.lift.target,2)
 assert.equal(frame.estate.lift.phase,'moving')
 assert.ok(frame.estate.lift.y>mansion.basement&&frame.estate.lift.y<mansion.upper)
 advance(1700);a.send();advance(1800);frame=a.send()
 assert.equal(frame.estate.lift.phase,'open')
 assert.equal(player(frame,a.id).y,mansion.upper)
 for(let i=0;i<14;i++){advance(50);frame=a.send({z:1});b.send({z:1})}
 assert.equal(frame.estate.lift,null)
 advance(50);assert.equal(b.send().estate.lift,null)

 const [left,right]=mansionSeats.filter(seat=>seat.kind==='bed')
 room._place(a.token,left.x,left.z+1.72,left.level)
 room._place(b.token,right.x,right.z+1.72,right.level)
 advance(450)
 const first=a.send({interact:true,useYaw:Math.PI}),second=b.send({interact:true,useYaw:Math.PI})
 assert.notEqual(player(first,a.id).sitting,-1)
 assert.notEqual(player(second,b.id).sitting,-1)
 assert.notEqual(player(second,a.id).sitting,player(second,b.id).sitting)
 advance(450);a.send({interact:true})
 const tap=mansionFixtures[0]
 const tapYaw=tap.yaw??0
 room._place(a.token,tap.x+Math.sin(tapYaw),tap.z+Math.cos(tapYaw),0)
 advance(450);frame=a.send({interact:true,useYaw:tapYaw+Math.PI})
 assert.equal(frame.estate.water[0],true)
 advance(50);assert.equal(b.send().estate.water[0],true)
 const lampId=mansionFixtures.findIndex(f=>f.kind==='readingLamp'),lamp=mansionFixtures[lampId]
 room._place(a.token,lamp.x+1,lamp.z,0)
 advance(450);frame=a.send({interact:true,useYaw:-Math.PI/2})
 assert.equal(frame.estate.water[lampId],true)
 advance(50);assert.equal(b.send().estate.water[lampId],true)
 advance(450);assert.equal(a.send({interact:true,useYaw:-Math.PI/2}).estate.water[lampId],false)
 const sofa=mansionSeats.find(seat=>seat.kind==='stool')
 room._place(a.token,sofa.x+Math.sin(sofa.yaw)*1.35,sofa.z+Math.cos(sofa.yaw)*1.35,0)
 advance(450);frame=a.send({interact:true,useYaw:sofa.yaw+Math.PI})
 assert.notEqual(player(frame,a.id).sitting,-1)
})

test('mansion: the sliding bookshelf gates the study and the music box is shared',()=>{
 const {room,advance,connect}=scenario(),a=connect(),b=connect()
 const shelf=mansionDoors[mansionBookcaseDoor]
 const index=doors.indexOf(shelf),y=mansion.upper
 assert.ok(index>=0)
 room._place(a.token,shelf.x,shelf.z-1.35,y)
 advance(50);let frame=a.send()
 assert.equal(clearAt(shelf.x,shelf.z,frame.doors,y),false)
 advance(50);frame=a.send({interact:true,useYaw:0})
 assert.equal(frame.doors[index],1)
 assert.equal(clearAt(shelf.x,shelf.z,frame.doors,y),true)
 const music=mansionFixtures[mansionMusic]
 room._place(a.token,music.x,music.z-1,y)
 advance(450);frame=a.send({interact:true,useYaw:0})
 assert.equal(frame.estate.water[mansionMusic],true)
 advance(50);assert.equal(b.send().estate.water[mansionMusic],true)
 advance(450);assert.equal(a.send({interact:true,useYaw:0}).estate.water[mansionMusic],false)
})

test('mansion: upstairs aquarium and TV switch independently and sync to other players',()=>{
 const {room,advance,connect}=scenario(),a=connect(),b=connect()
 const ids=['aquarium','television'].map(kind=>mansionFixtures.findIndex(f=>f.kind===kind))
 for(const id of ids){
  const fixture=mansionFixtures[id]
  room._place(a.token,fixture.x+1.45*Math.sin(fixture.yaw),fixture.z,fixture.y)
  advance(500)
  assert.equal(a.send({interact:true,useYaw:fixture.yaw+Math.PI}).estate.water[id],true)
  advance(50)
  assert.equal(b.send().estate.water[id],true)
 }
 advance(500)
 const frame=a.send({interact:true,useYaw:-Math.PI/2})
 assert.equal(frame.estate.water[ids[0]],true)
 assert.equal(frame.estate.water[ids[1]],false)
})

test('mansion: garage calls park owned vehicles in separate numbered bays',()=>{
 const {room,advance,connect}=scenario()
 const a=connect('첫 운전자',{gear:['myCybertruck','myCar']}),b=connect('둘째 운전자',{gear:['myCar']})
 room._place(a.token,mansionDesk.x,mansionDesk.z,mansionDesk.y)
 room._place(b.token,mansionDesk.x,mansionDesk.z,mansionDesk.y)
 const call=(who,car,bay)=>who.send({mansion:{car,bay}})
 const first=call(a,'myCybertruck',2)
 const parked=first.cars.find(car=>car.owner===a.id)
 assert.deepEqual([parked.x,parked.z],[mansionBays[2].x,mansionBays[2].z])
 let second=call(b,'myCar',2)
 assert.equal(second.estate.bays[2],true)
 assert.equal(second.cars.some(car=>car.owner===b.id),false)
 advance(550);second=call(b,'myCar',5)
 assert.equal(second.cars.find(car=>car.owner===b.id).z,mansionBays[5].z)
 advance(550);second=call(b,'bus',4)
 assert.equal(second.cars.some(car=>car.kind==='bus'&&car.owner===b.id),false)
 advance(550);let mine=call(a,'myCar',0)
 assert.equal(mine.cars.filter(c=>c.owner===a.id).length,2)
 assert.equal(mine.estate.bays[2],true)
 advance(550);mine=call(a,'myCar',2)
 assert.equal(mine.cars.find(c=>c.owner===a.id&&c.kind==='car').x,mansionBays[0].x)
 advance(550);mine=call(a,'myCar',4)
 assert.equal(mine.estate.bays[0],false)
 assert.ok(mine.estate.bays[4]&&mine.estate.bays[2])
 room._place(a.token,60,60);advance(1600);mine=a.send({callCar:'myCybertruck'})
 assert.equal(mine.cars.filter(c=>c.owner===a.id).length,2)
 assert.equal(mine.cars.find(c=>c.owner===a.id&&c.kind==='car').z,mansionBays[4].z)
 const own=second.cars.find(car=>car.owner===b.id)
 room._place(b.token,own.x+1.9,own.z,mansionDesk.y)
 advance(550)
 const boarded=b.send({interact:true,board:true,useYaw:-Math.PI/2})
 assert.equal(player(boarded,b.id).car,own.id)
 assert.equal(player(boarded,b.id).y,mansionDesk.y)
})
test('bathroom doors on both storeys block walking, open from both sides and protect the doorway',()=>{
 const {room,advance,connect}=scenario(),a=connect(),b=connect()
 for(const d of mansionDoors.filter(d=>!d.lift)){
  const i=doors.findIndex(door=>door.x===d.x&&door.z===d.z&&door.bottom===d.bottom)
  room._place(a.token,d.x,d.z+1.2,d.bottom);advance(400)
  let frame=a.send({interact:true,useYaw:Math.PI})
  assert.equal(frame.doors[i],1)
  room._place(b.token,d.x,d.z,d.bottom);advance(400)
  assert.equal(a.send({interact:true,useYaw:Math.PI}).doors[i],1)
  room._place(b.token,d.x+3,d.z+2,d.bottom)
  room._place(a.token,d.x,d.z-1.3,d.bottom);advance(400)
  frame=a.send({interact:true,useYaw:0})
  assert.equal(frame.doors[i],0)
  assert.equal(clearAt(d.x,d.z,frame.doors,d.bottom),false)
 }
})
function carOf(snapshot,id){return snapshot.cars.find(c=>c.id===id)}

test('the full fashion collection uses the right bag slots and grants small cumulative stats only to owners',async()=>{
 const {fashion}=await import('../shared/fashion.mjs')
 const {apparelStats}=await import('../shared/apparel.mjs')
 const {gearNames}=await import('../shared/gear.mjs')
 const {resolveName}=await import('../shared/names.mjs')
 const ids=Object.keys(fashion),hats=ids.filter(id=>fashion[id].slot==='hat'),tops=ids.filter(id=>fashion[id].slot==='top')
 assert.equal(hats.length,16);assert.equal(tops.length,15)
 assert.ok(!ids.includes('sailorKnit'))
 for(const id of ids)assert.equal(resolveName(gearNames,fashion[id].name),id)
 const {advance,connect}=scenario(),a=connect('옷장',{gear:ids}),b=connect('손님')
 for(const [i,hat] of hats.entries()){
  const top=tops[i%tops.length];advance(50)
  const look=player(a.send({clothing:{hat,top}}),a.id)
  assert.deepEqual(look.clothing,{hat,top,face:null,neck:null})
  const expected={
   defense:fashion[hat].stats.defense+fashion[top].stats.defense,
   health:fashion[hat].stats.health+fashion[top].stats.health,
  }
  assert.ok(expected.defense>=2&&expected.defense<=10)
  assert.ok(expected.health>=20&&expected.health<=60)
  assert.deepEqual(apparelStats(look.clothing),expected)
  assert.equal(look.maxHp,maxHealth+expected.health)
  const guest=player(b.send({clothing:{hat,top}}),b.id)
  assert.equal(guest.clothing.hat,null);assert.equal(guest.clothing.top,null)
  assert.equal(guest.maxHp,maxHealth)
 }
})

test('Genrang uses its single color for all players and rejects extra color variants',()=>{
 const {advance,connect}=scenario(),a=connect(),b=connect()
 assert.deepEqual(player(a.send({appearance:{animal:'genrang',color:2}}),a.id).appearance,{animal:'genrang',color:0})
 advance(50)
 assert.deepEqual(player(b.send(),a.id).appearance,{animal:'genrang',color:0})
})

test('players share movement, punches, and knockback in one plaza',()=>{
 const {room,advance,connect}=scenario()
 const a=connect('오리둘'),b=connect()
 assert.notEqual(a.id,b.id)
 assert.equal(room.input('invalid',{}),null)
 assert.equal(a.send({x:-1,yaw:-Math.PI/2}).players.length,2)
 assert.equal(a.send().limited,true)
 advance(180)
 const snapshot=a.send({yaw:-Math.PI/2,attack:true})
 assert.equal(snapshot.playerCount,2)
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
 const remaining=b.send()
 assert.equal(remaining.players.length,1)
 assert.equal(remaining.playerCount,1)
 // A short drop (a phone switching apps, a bad signal) keeps the duck; a long silence does not.
 advance(4600)
 assert.ok(b.send(),'still there after a few seconds without input')
 advance(45100)
 assert.equal(b.send(),null)
})

test('sprint is faster and dodge is bounded by three-second cooldown',()=>{
 function distance(run) {
  const {advance,connect}=scenario(),a=connect()
  a.send({z:1,run});advance(200)
  return player(a.send(),a.id).z-5
 }
 assert.ok(distance(true)>distance(false)*1.5)
 const {advance,connect}=scenario(),a=connect()
 const start=player(a.send({dodge:true,z:1}),a.id)
 assert.equal(start.cooldown,3)
 assert.equal(start.dodges,1)
 advance(dodgeTime*1000+10)
 const first=player(a.send({dodge:true,z:1}),a.id)
 assert.ok(first.z>5+dodgeSpeed*dodgeTime*.9)
 assert.equal(first.dodging,false)
 assert.equal(first.dodges,1)
 advance(3000-dodgeTime*1000-10)
 const second=player(a.send({dodge:true,z:1}),a.id)
 assert.equal(second.dodging,true)
 assert.equal(second.dodges,2)
})

test('근접 공격은 비행 여부가 아니라 타격 시점의 높이 차이를 사용한다',async()=>{
 const {diveLadder:l}=await import('../shared/waterpark.mjs')
 for(const [mode,hit] of [['위층',false],['아래층',false],['사다리',false],['낮은 비행',true],['높은 비행',false],['비행 공격자',true],['점프 공격',true],['같은 층',true]]){
  const {room,connect,advance}=scenario(),a=connect('가',{gear:['bamboo']}),b=connect('나',{gear:['bamboo']})
  const p=room._find(a.id),q=room._find(b.id)
  const ladder=mode==='사다리',x=ladder?l.x:0,z=ladder?l.face+l.dir*.5:5
  room._place(a.token,x,z,mode==='아래층'?3.8:ladder?2:0)
  room._place(b.token,x,z,mode==='위층'?3.8:ladder?2.55:0)
  const fly=(who,y)=>Object.assign(who,{y,flying:true,tool:'bamboo'})
  if(mode==='낮은 비행')fly(q,1.5)
  if(mode==='높은 비행'||mode==='점프 공격')fly(q,2.3)
  if(mode==='비행 공격자')fly(p,1.5)
  a.send({attack:true,jump:mode==='점프 공격',tool:p.flying?'bamboo':undefined})
  advance(windupFor('fist',0)+20)
  if(mode==='비행 공격자')assert.ok(p.flying)
  if(mode==='점프 공격')assert.ok(p.y>.3&&q.flying)
  assert.equal(q.hp,maxHealth-(hit?weapons.fist.damage[0]:0),mode)
  assert.equal(p.landed,Number(hit),mode)
 }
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
 assert.deepEqual(weapons.fist.damage,[13,13,13])
})
test('baseball bat: 14 damage at extended reach, a quick reverse sweep, and a capped charged launch',()=>{
 const weapon='baseball_bat'
 assert.ok(weapons[weapon].range>weapons.toy_hammer.range)
 assert.ok(weapons[weapon].recover===1120)
 for(const stars of [0,1,2,3]){
  const {room,advance,connect}=scenario()
  const a=connect('타자',{owned:[weapon],stars:{[weapon]:stars}}),b=connect('과녁')
  room._place(a.token,60,60);room._place(b.token,60,63.5)
  advance(50);assert.equal(player(a.send({weapon,attack:true}),a.id).combo,0)
  advance(80);assert.equal(player(b.send(),b.id).hp,maxHealth,'first hit is still winding up')
  advance(50);assert.equal(player(b.send(),b.id).hp,maxHealth-14,'first hit connects at 130 ms')
  advance(230);room._place(b.token,60,62.3)
  const second=a.send({weapon,attack:true})
  assert.equal(player(second,a.id).combo,stars?1:0)
  assert.equal(player(second,a.id).attack,stars?2:1)
  if(stars<2)continue
  advance(80);assert.equal(player(b.send(),b.id).hp,maxHealth-14,'reverse swing has not hit at 80 ms')
  advance(10);assert.equal(player(a.send(),b.id).hp,maxHealth-28,'reverse swing hits at 90 ms')
  if(stars===2){
   advance(270);room._place(b.token,60,62)
   assert.equal(player(a.send({weapon,attack:true}),a.id).combo,2)
   advance(140);assert.equal(player(b.send(),b.id).hp,maxHealth-42)
   continue
  }
  advance(1310);room._place(b.token,60,63.5)
  a.send({weapon,attack:true,beamHeld:true})
  for(let i=0;i<15;i++){
   advance(240);a.send({weapon,beamHeld:true});b.send()
  }
  advance(50);const charged=a.send({weapon,beamRelease:true})
  assert.equal(player(charged,a.id).combo,3)
  assert.equal(player(charged,b.id).hp,maxHealth-28)
  advance(50);assert.equal(player(b.send(),b.id).hp,maxHealth-28,'charged swing has not hit at 50 ms')
  advance(10);const hit=a.send()
  assert.equal(player(hit,b.id).hp,maxHealth-70)
  assert.ok(player(hit,b.id).vy>4)
  advance(100);assert.equal(player(a.send({weapon,attack:true}),a.id).attack,3)
 }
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
test('the wooden hammer hits hard and the toy hammer gives stronger knockback with one damage',()=>{
 function knockback(weapon){
  const {a,b,advance}=duel(weapon)
  const before=player(b.send(),b.id).x
  a.send({attack:true})
  advance(weapons[weapon].windup+600)
  const target=player(b.send(),b.id)
  return {distance:before-target.x,hp:target.hp,hitWeapon:target.hitWeapon}
 }
 const fist=knockback('fist'),hammer=knockback('hammer'),toy=knockback('toy_hammer')
 assert.equal(hammer.hp,maxHealth-weapons.hammer.damage[0])
 assert.equal(hammer.hitWeapon,'hammer')
 assert.ok(hammer.distance>fist.distance*2.5)
 assert.equal(toy.hp,maxHealth-1)
 assert.equal(toy.hitWeapon,'toy_hammer')
 assert.ok(toy.distance>hammer.distance)
 assert.equal(weapons.toy_hammer.windup,weapons.hammer.windup)
 assert.equal(weapons.toy_hammer.recover,weapons.hammer.recover)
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
 // The pond is water now: a duck walks in (and swims, see the swimming test).
 const p={x:pond.x,z:pond.z+pond.r+playerRadius+1}
 moveAcross(p,0,-20)
 assert.ok(p.z<pond.z+pond.r)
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

test('cushion ring and trampoline use the visible surface and keep the same bounce phase across frame rates',()=>{
 for(const pad of bouncePads.slice(0,2)){
  assert.equal(groundAt(pad.x,pad.z),bouncePadTop)
  const track=frame=>{
   const state={x:pad.x,y:bouncePadTop,z:pad.z,vy:jumpSpeed}
   let bounces=0
   for(let left=4.375;left>1e-8;){
    const dt=Math.min(left,frame);left-=dt
    fall(state,dt,[])
    assert.ok(state.y>=bouncePadTop)
    if(state.bounced)bounces++
   }
   return {y:state.y,vy:state.vy,bounces}
  }
  const quick=track(1/120),slow=track(1/20)
  assert.ok(quick.bounces>=3)
  assert.equal(quick.bounces,slow.bounces)
  assert.ok(Math.abs(quick.y-slow.y)<.02)
  assert.ok(Math.abs(quick.vy-slow.vy)<.04)
 }
})

test('the former map gates are ordinary ground and E never moves the player',()=>{
 const {room,advance,connect}=scenario(),a=connect()
 for(const [x,z] of [[18,11],[531.5,12],[-96,-67],[102,119],[-12,18],[-281,178]]){
  room._place(a.token,x,z)
  a.send({interact:true})
  advance(1000)
  const body=player(a.send(),a.id)
  assert.deepEqual([body.x,body.z],[x,z])
 }
})

test('holding the descend control in deep water sinks to the floor and release floats up',()=>{
 const {room,advance,connect}=scenario(),a=connect()
 const {x,z}=lakes[0],bottom=groundAt(x,z)
 room._place(a.token,x,z,-1.95)
 advance(180)
 let frame=a.send({flightDown:true})
 const start=player(frame,a.id).y
 advance(440);frame=a.send({flightDown:true})
 assert.ok(player(frame,a.id).y<start-.6)
 for(let i=0;i<14;i++){advance(100);frame=a.send({flightDown:true})}
 assert.ok(Math.abs(player(frame,a.id).y-bottom)<.02)
 advance(50);a.send();advance(650)
 assert.ok(player(a.send(),a.id).y>bottom+.4)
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

test('mud, river current, bridges and airborne wind change shared movement; old boost pads do not',()=>{
 function traveled(spot,y,dx){
  const body={x:spot.x,z:spot.z,y}
  walkTerrain(body,dx,0,.12,[])
  return Math.hypot(body.x-spot.x,body.z-spot.z)
 }
 const [x,z]=river.points.find(([x,z])=>riverFlow(x,z)&&clearAt(x,z,[],0))
 for(const spot of [{x:4,z:47},{x:45,z:70}])assert.ok(Math.abs(traveled(spot,0,.5)-.5)<1e-8)
 assert.equal(mudPatches.length,0,'the marsh mud is gone (부동산)')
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
 assert.equal(weapons.katana.recover,670,'an extra 200 ms before the next opening slash')
 const interrupted={combo:0,lastAttackAt:-Infinity,attackReady:0}
 assert.equal(startAttack(interrupted,'katana',0,0,2),0)
 assert.equal(startAttack(interrupted,'katana',700,0,2),-1)
 assert.equal(startAttack(interrupted,'katana',850,0,2),0)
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

test('the bridge carries walkers on top and a swimmer can drift beneath it',async()=>{
 const {riverLevel,floatAt,fall}=await import('../shared/world.mjs')
 for(const bridge of bridges){
  const current=riverFlow(bridge.x,bridge.z,true)
  const p={x:bridge.x-current.x*5,z:bridge.z-current.z*5,y:riverLevel+floatAt,vy:0}
  const deck=groundAt(bridge.x,bridge.z,1,[])
  assert.ok(deck>0)
  for(let n=0;n<550;n++){walkTerrain(p,0,0,.01,[]);fall(p,.01,[])}
  assert.ok((p.x-bridge.x)*current.x+(p.z-bridge.z)*current.z>2)
  assert.ok(p.y<-.9,'the current did not move the swimmer onto the deck')
 }
})

test('waterpark current completes its perimeter loop, pushes swimmers in the wave pool, and carries tubes under the bridge',async()=>{
 const {lazyRiver,lazyAt,wavePool,wavePoint,waveFrame,parkDepth,parkBridge,parkBridges,tubeStations}=await import('../shared/waterpark.mjs')
 const {carSpawns,driveCar}=await import('../shared/cars.mjs')
 const startRiver=lazyAt(15),raft={kind:'tube',...startRiver,speed:0}
 // Boats only wait on the lakes (by their docks), never in the water park.
 const {lakes}=await import('../shared/terrain.mjs')
 assert.ok(carSpawns.filter(c=>c.kind==='boat').every(c=>lakes.some(l=>Math.hypot(c.x-l.x,c.z-l.z)<l.r)))
 assert.ok(tubeStations.every(([x,z])=>parkDepth(x,z)===0))
 assert.ok(lazyRiver.length>600)
 assert.equal(parkBridges.length,6)
 for(const bridge of parkBridges){
  assert.equal(parkDepth(bridge.x,bridge.z),3)
  assert.ok(clearAt(bridge.x,bridge.z,[],-.3))
 }
 void parkBridge
 // 파도풀: deeper towards the wave wall all along the channel, and deeper on the beach than before.
 {
  const at=s=>parkDepth(wavePool.x+wavePool.ux*s,wavePool.z+wavePool.uz*s)
  const run=[3,12,24,36,46].map(at)
  assert.ok(run.every((d,i)=>i===0||d<run[i-1]),'the channel shallows towards its mouth: '+run)
  assert.ok(run[0]>4&&run.at(-1)>2.3)
 }
 // Shift on a tube or a raft: about as fast as swimming with Shift.
 {
  const {paddleSprint}=await import('../shared/cars.mjs')
  const {runSpeed,swimSprint}=await import('../shared/world.mjs')
  assert.equal(paddleSprint,runSpeed*swimSprint)
  for(const kind of ['tube','raft']){
   const slow={kind,x:wavePool.cx,z:wavePool.cz,yaw:0,speed:0},fast={...slow}
   for(let i=0;i<40;i++){driveCar(slow,1,0,.025,[],false,undefined,false,{x:0,z:1});driveCar(fast,1,0,.025,[],false,undefined,true,{x:0,z:1})}
   assert.ok(Math.hypot(fast.vx,fast.vz)>paddleSprint*.9&&Math.hypot(slow.vx,slow.vz)<3,kind)
  }
  const dolphin={kind:'dolphin',x:wavePool.cx,z:wavePool.cz,yaw:0,speed:0}
  for(let i=0;i<120;i++)driveCar(dolphin,1,0,.025,[],false,undefined,true)
  assert.ok(dolphin.speed>paddleSprint*.9)
 }
 let distance=0
 for(let i=0;i<Math.ceil((lazyRiver.length+35)/.096);i++){
  const x=raft.x,z=raft.z
  driveCar(raft,0,0,.025,[],true)
  distance+=Math.hypot(raft.x-x,raft.z-z)
  assert.ok(parkDepth(raft.x,raft.z)>.65)
 }
 assert.ok(distance>lazyRiver.length,'the current moves a tube farther than one full circuit')
 assert.ok(Math.hypot(raft.x-startRiver.x,raft.z-startRiver.z)<120)
 const {room,advance,connect}=scenario(),a=connect()
 const near=wavePoint(2,0)
 room._place(a.token,near.x,near.z)
 const start=player(a.send(),a.id)
 advance(470)
 const crest=player(a.send(),a.id)
 assert.ok(waveFrame(crest.x,crest.z).s>waveFrame(start.x,start.z).s+1)
 void wavePool
 assert.ok(crest.surfing&&crest.y>1)
 const id=carSpawns.findIndex(c=>c.kind==='tube'),tube=carSpawns[id]
 room._place(a.token,tube.x,tube.z,0)
 advance(50)
 assert.equal(a.send({interact:true}).cars.find(c=>c.id===id).heldBy,a.id)
 const drop=lazyAt(24)
 room._place(a.token,drop.x,drop.z)
 advance(300)
 assert.equal(a.send({interact:true,useYaw:Math.PI}).cars.find(c=>c.id===id).heldBy,null)
 advance(300)
 assert.equal(player(a.send({interact:true,board:true}),a.id).car,id)
})

test('wave height rises, holds and fades before the last fifth, with swimmers and tubes on its crest',async()=>{
 const {wavePool,parkWave,parkSurfStep,wavePeriod,waveSpeed,waveSpan,wavePoint,waveFrame}=await import('../shared/waterpark.mjs')
 const {surfCraft}=await import('../shared/cars.mjs')
 const duration=waveSpan/waveSpeed*1000
 const start=parkWave(0),peak=parkWave(duration/5)
 assert.equal(wavePeriod,36000)
 assert.equal(peak.height,2*start.height)
 assert.equal(parkWave(duration*.39).height,peak.height)
 assert.ok(parkWave(duration*.65).height<peak.height)
 assert.equal(parkWave(duration*.85),null)
 const late=wavePoint(waveSpan*.75,0)
 assert.equal(parkSurfStep(late.x,late.z,0,parkWave(duration*.79),false,.05),null)
 const at=wavePoint(peak.front+.5,0),tube={kind:'tube',x:at.x,z:at.z,yaw:0}
 for(let i=0;i<10;i++)surfCraft(tube,parkWave(duration/5+i*30),.03,[])
 assert.ok(tube.parkSurf>3)
 assert.ok(waveFrame(tube.x,tube.z).s>peak.front+3)
 void wavePool
})

test('ordinary tubes move sideways and a dolphin tube drives where it is facing',async()=>{
 const {wavePool}=await import('../shared/waterpark.mjs')
 const {driveCar}=await import('../shared/cars.mjs')
 // In the deep middle of the lagoon.
 const tube={kind:'tube',x:wavePool.cx,z:wavePool.cz,yaw:0}
 const dolphin={...tube,kind:'dolphin'}
 for(let i=0;i<30;i++){
  driveCar(tube,0,1,.03,[],false,undefined,false,{x:1,z:0})
  driveCar(dolphin,1,0,.03,[],false,undefined,false,{x:1,z:0})
 }
 assert.ok(tube.x>wavePool.cx+1)
 assert.equal(tube.z,wavePool.cz)
 assert.equal(dolphin.x,wavePool.cx)
 assert.ok(dolphin.z>wavePool.cz+1)
})

test('only the end of the diving board starts a dive, and the dive drops almost straight down',async()=>{
 const {diveDeck}=await import('../shared/waterpark.mjs')
 const {room,advance,connect}=scenario(),a=connect(),b=connect()
 room._place(b.token,diveDeck.x,diveDeck.z-diveDeck.d+1,diveDeck.top)
 assert.equal(player(b.send({jump:true}),b.id).diving,false,'the near end of the board is a plain jump')
 const tip=diveDeck.z+diveDeck.d-.5
 room._place(a.token,diveDeck.x,tip,diveDeck.top)
 assert.equal(player(a.send({jump:true}),a.id).diving,true)
 advance(500)
 let frame=player(a.send({yaw:Math.PI}),a.id)
 assert.ok(frame.diving&&frame.z>tip)
 advance(1500)
 frame=player(a.send(),a.id)
 assert.equal(frame.diving,false)
 assert.ok(frame.y<.1)
 assert.ok(frame.z-tip<4,'forward drift stays small: '+(frame.z-tip))
})

test('크레이지 베이: the arch gate lets ducks through, the castle wall keeps them out',async()=>{
 const {parkGate,wallSolids,insidePark,parkEntrance}=await import('../shared/waterpark.mjs')
 const g=parkGate
 for(const t of [-4,0,4])assert.ok(clearAt(g.x+g.nx*t,g.z+g.nz*t,[],0),'the gate is open at '+t)
 const wall=wallSolids[Math.floor(wallSolids.length/2)]
 assert.equal(clearAt(wall.x,wall.z,[],0),false)
 assert.ok(insidePark(g.x-g.nx*6,g.z-g.nz*6))
 assert.equal(insidePark(parkEntrance.x,parkEntrance.z),false)
})

test('크레이지 베이: Space at the top of the giant slide rides the tube down into the splash pool',async()=>{
 const {slideStart,slidePath,slideSpeed,splashPool}=await import('../shared/waterpark.mjs')
 const {room,advance,connect}=scenario(),a=connect()
 room._place(a.token,slideStart.x,slideStart.z,slideStart.y)
 advance(50)
 let frame=player(a.send({jump:true}),a.id)
 assert.ok(frame.sliding>=0,'the ride started')
 advance(1500)
 frame=player(a.send(),a.id)
 assert.ok(frame.sliding>1&&frame.y<slideStart.y)
 for(let i=0;i<slidePath.length/slideSpeed*2+10&&frame.sliding>=0;i++){advance(500);frame=player(a.send(),a.id)}
 advance(600)
 frame=player(a.send(),a.id)
 void slideSpeed;void slidePath
 assert.equal(frame.sliding,-1)
 assert.ok(Math.abs(frame.x-splashPool.x)<splashPool.w&&Math.abs(frame.z-splashPool.z)<splashPool.d,'landed in the splash pool')
})

test('크레이지 베이: the indoor bade pool and kids pool are swimmable, shallow, and clear of the hall furniture',async()=>{
 const {hallPools,parkDepth,inHall,hallPlanters,hallColumns,sunbeds}=await import('../shared/waterpark.mjs')
 assert.equal(hallPools.length,2)
 for(const p of hallPools){
  assert.ok(inHall(p.x-p.w,p.z-p.d)&&inHall(p.x+p.w,p.z+p.d))
  assert.equal(parkDepth(p.x,p.z),p.depth)
  assert.ok(p.depth<=1.2)
  assert.equal(parkDepth(p.x+p.w+.5,p.z),0)
  for(const o of [...hallPlanters,...hallColumns,...sunbeds])assert.ok(Math.abs(o.x-p.x)>p.w+.5||Math.abs(o.z-p.z)>p.d+.5)
 }
})
test('크레이지 베이: the churros cart hands over churros, cabanas have day beds, the splash pad is only ankle deep',async()=>{
 const {foodStalls,churrosCart,cabanaBeds,playPool,parkDepth,parkEdge}=await import('../shared/waterpark.mjs')
 const {seats}=await import('../shared/plaza-interactions.mjs')
 const {swimDepth}=await import('../shared/world.mjs')
 const cart=foodStalls.find(s=>s.cart)
 assert.equal(cart.food,'churros')
 const {room,advance,connect}=scenario(),a=connect()
 room._place(a.token,churrosCart.x,cart.z+cart.d+1,0)
 advance(400)
 const frame=player(a.send({interact:true,useYaw:Math.PI}),a.id)
 assert.equal(frame.treat,'churros')
 for(const b of cabanaBeds)assert.ok(seats.some(s=>s.kind==='bed'&&Math.hypot(s.x-b.x,s.z-b.z)<.01))
 assert.ok(parkDepth(playPool.x,playPool.z)>0&&parkDepth(playPool.x,playPool.z)<swimDepth)
 assert.ok(Math.abs(parkEdge(playPool.x+playPool.w,playPool.z))<.01)
})
test('크레이지 베이: the slide tower is climbed by its front ladder, and Space at the top starts the ride',async()=>{
 const {slideTower,slideLadder,slideStart,slidePath,slideSpeed}=await import('../shared/waterpark.mjs')
 assert.ok(slideTower.top>=34,'taller than the stair tower was')
 assert.ok(slidePath.length>=420&&slideSpeed>=22,'a long, fast ride')
 assert.equal(slideStart.y,slideTower.top)
 const {room,advance,connect}=scenario(),a=connect()
 room._place(a.token,slideLadder.x+.3,slideLadder.face+.6,0)
 let frame
 for(let i=0;i<200;i++){advance(100);frame=player(a.send({x:.4,z:-.92}),a.id);if(frame.y>=slideTower.top-.01)break}
 assert.ok(frame.y>slideTower.top-.05,'climbed: '+frame.y.toFixed(2))
 for(let i=0;i<30;i++){advance(100);frame=player(a.send({z:-1}),a.id);if(Math.hypot(frame.x-slideStart.x,frame.z-slideStart.z)<slideStart.reach*.8)break}
 advance(50)
 frame=player(a.send({jump:true}),a.id)
 assert.ok(frame.sliding>=0,'riding')
})

test('크레이지 베이: the stair climbs to the food court, where the cook hands over a burger eaten in bites',async()=>{
 const {foodStalls,hall,hallStair}=await import('../shared/waterpark.mjs')
 const {room,advance,connect}=scenario(),a=connect()
 room._place(a.token,hallStair.x,hallStair.z0+1.5,0)
 let frame
 for(let i=0;i<60;i++){advance(100);frame=player(a.send({z:-1,yaw:Math.PI}),a.id);if(frame.y>=hall.floor-.01)break}
 assert.ok(Math.abs(frame.y-hall.floor)<.05,'up the stair: '+frame.y)
 const stall=foodStalls.find(s=>s.food==='burger')
 room._place(a.token,stall.x,stall.z+stall.d+1,hall.floor)
 advance(400)
 frame=player(a.send({interact:true,useYaw:Math.PI}),a.id)
 assert.equal(frame.cocoa,3,'a burger is three bites')
 assert.equal(frame.treat,'burger')
 for(let bite=2;bite>=0;bite--){
  advance(1500)
  frame=player(a.send({eat:true}),a.id)
  assert.equal(frame.cocoa,bite)
  if(bite)assert.equal(frame.treat,'burger','still a burger, not cocoa')
 }
})

test('a slanted push at the dive tower ladder still climbs it (no sliding off its side)',async()=>{
 const {diveLadder,diveTower}=await import('../shared/waterpark.mjs')
 for(const side of [-1,1]){
  const {room,advance,connect}=scenario(),a=connect()
  room._place(a.token,diveLadder.x+side*.3,diveLadder.face-.6,0)
  let frame
  for(let i=0;i<60;i++){advance(100);frame=player(a.send({x:side*.71,z:.71}),a.id);if(frame.y>=diveTower.top-.01)break}
  assert.ok(frame.y>diveTower.top-.05,`climbed pushing ${side<0?'left':'right'}: y=${frame.y.toFixed(2)} x=${(frame.x-diveLadder.x).toFixed(2)}`)
 }
})

test('pressing against the dive tower ladder climbs it to the top',async()=>{
 const {diveLadder,diveTower,diveDeck}=await import('../shared/waterpark.mjs')
 const {room,advance,connect}=scenario(),a=connect()
 room._place(a.token,diveLadder.x,diveLadder.face-1.6,0)
 let frame
 const tip=diveDeck.z+diveDeck.d
 for(let i=0;i<160;i++){
  advance(50);frame=player(a.send({z:1,yaw:0}),a.id)
  if(frame.z>tip-.78)break
 }
 assert.ok(frame.y>diveTower.top-.05,'climbed: '+frame.y)
 assert.ok(frame.z>tip-.78&&frame.z<tip,'walked onto the end of the board: '+frame.z)
 a.send({z:0,yaw:0});advance(50)
 assert.equal(player(a.send({jump:true}),a.id).diving,true)
})

test('campfires leave the air clear, and a repeated Space request does not cut Iron Man flight',async()=>{
 const {campfires}=await import('../shared/plaza-interactions.mjs')
 const {flightClear}=await import('../shared/flight.mjs')
 for(const fire of campfires){
  assert.equal(flightClear(fire.x,fire.z,.2,[]),false)
  assert.equal(flightClear(fire.x,fire.z,1,[]),true)
  assert.equal(flightClear(fire.x,fire.z,12,[]),true)
 }
 const {room,advance,connect}=scenario(),a=connect('비행',{gear:['ironSuit']})
 room._place(a.token,60,60)
 a.send({clothing:{top:'ironSuit'},jump:true,jumpId:1})
 advance(40)
 assert.equal(player(a.send({jump:true,jumpId:2}),a.id).flying,true)
 advance(50)
 assert.equal(player(a.send({jump:true,jumpId:2}),a.id).flying,true)
})

test('three-hit sword combo deals its final 20 damage over five separate beats without knockback',()=>{
 const {room,advance,connect}=scenario(),a=connect('검객',{owned:['katana'],stars:{katana:2}}),b=connect('표적')
 room._place(a.token,60,60);room._place(b.token,60,62)
 const slash=()=>a.send({weapon:'katana',attack:true})
 slash();advance(260);slash();advance(260)
 assert.equal(player(slash(),a.id).combo,2)
 let last=0
 const events=new Map()
 for(const [at,damage] of [[40,3],[120,6],[200,9],[270,12],[310,20]]){
  advance(at-last);last=at
  const frame=b.send(),target=player(frame,b.id)
  assert.equal(target.hp,maxHealth-30-damage)
  assert.deepEqual([target.x,target.z],[60,62])
  for(const hit of frame.bladeHits)if(hit.stab)events.set(hit.id,hit)
 }
 assert.equal(events.size,5)
 assert.ok([...events.values()].every(hit=>hit.color===0xf4c66d))
})

test('F boards shared cars, only F gets off again, and a fast car runs players over',async()=>{
 const {carSpawns}=await import('../shared/cars.mjs')
 const {room,advance,connect}=scenario(),a=connect(),b=connect(),c=connect(),{x,z,yaw}=carSpawns[0]
 room._place(a.token,x,z);room._place(b.token,x,z);room._place(c.token,x,z)
 assert.equal(player(a.send({interact:true}),a.id).car,-1)
 advance(250)
 assert.equal(player(a.send({interact:true,board:true}),a.id).seat,0)
 // The next one takes the free passenger seat; once both seats are taken nobody else gets in.
 let ride=player(c.send({interact:true,board:true}),c.id);assert.equal(ride.car,0);assert.equal(ride.seat,1)
 assert.equal(player(b.send({interact:true,board:true}),b.id).car,-1)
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
 assert.equal(player(a.send({interact:true}),a.id).car,0,'E does not get out')
 advance(500)
 assert.equal(player(a.send({interact:true,board:true}),a.id).car,-1,'F gets out')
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

test('vehicle hits scale from 10 to 40 damage with speed',()=>{
 for(const [speed,damage] of [[5.9,0],[6.2,10],[13.6,25],[21.2,40],[26,40]]){
  const {room,advance,connect}=scenario(),target=connect()
  room._place(target.token,60,61.7)
  const car=target.send().cars[0]
  Object.assign(car,{x:60,z:60,yaw:0,speed})
  advance(50)
  assert.equal(player(target.send(),target.id).hp,maxHealth-damage,`starting speed ${speed}`)
 }
})

test('two seats: right passenger cannot drive, left driver speeds up, steers and slows down',async()=>{
 const {carSpawns}=await import('../shared/cars.mjs')
 const {room,advance,connect}=scenario(),driver=connect(),passenger=connect(),spawn=carSpawns[0]
 // The driver's left is +x at yaw 0: (cos yaw, -sin yaw).
 const left={x:Math.cos(spawn.yaw),z:-Math.sin(spawn.yaw)}
 room._place(driver.token,spawn.x+left.x*1.8,spawn.z+left.z*1.8);room._place(passenger.token,spawn.x-left.x*1.8,spawn.z-left.z*1.8)
 let state=driver.send({interact:true,board:true})
 assert.equal(player(state,driver.id).seat,0)
 state=passenger.send({interact:true,board:true})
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
 const {props,houses,house,clearAt:clear}=await import('../shared/world.mjs')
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
 // It stands against the back wall, so the hit skids it sideways along the wall...
 assert.ok(Math.abs(moved[1])>.5,'it skidded along the back wall')
 // ...and its turned footprint stays inside the walls (walls are .2 thick).
 const [ax,az]=props[bed].half,c=Math.abs(Math.cos(moved[3])),s=Math.abs(Math.sin(moved[3]))
 const bx=props[bed].x+moved[1]-hx,bz=props[bed].z+moved[2]-hz
 assert.ok(Math.abs(bx)+c*ax+s*az<=house.w-.2+.001&&Math.abs(bz)+s*ax+c*az<=house.d-.2+.001,'the bed does not poke through a wall')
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
 room._place(admin.token,1,30);{const said=await say('/summon 버스');assert.ok(said.some(t=>t.includes('버스를 소환')),said.join('/'))}
 advance(50);assert.equal(admin.send().cars.at(-1).kind,'bus')
 assert.ok((await say('/give 영희 카타나 3')).some(t=>t.includes('칼 3개')))
 assert.deepEqual(grants.at(-1),['weapon','yh','katana',3])
 advance(50);snap=b.send({weapon:'katana'});assert.equal(player(snap,b.id).weapon,'katana','now owned in the plaza');assert.equal(player(snap,b.id).grants,1)
 assert.ok(texts(snap).some(t=>t.includes('받았어요')),'the target is told')
 assert.ok((await say('/give 영희 뿅망치')).some(t=>t.includes('뿅망치 1개')))
 assert.deepEqual(grants.at(-1),['weapon','yh','toy_hammer',1])
 assert.ok((await say('/give 영희 망치')).some(t=>t.includes('망치 1개')))
 assert.deepEqual(grants.at(-1),['weapon','yh','hammer',1])
 assert.ok((await say('/skill 영희 파도')).some(t=>t.includes('파도')))
 assert.deepEqual(grants.at(-1),['skill','yh','wave',1])
 assert.ok((await say('/money 영희 500')).some(t=>t.includes('+500')&&t.includes('1500')))
 {const got=await say('/money '+player(snap,guest.id).name.replace(' ','')+' 5');assert.ok(got.some(t=>t.includes('계정이 없어')),JSON.stringify(got))}
 assert.ok((await say('/money 없는사람 5')).some(t=>t.includes('광장에 없어요')))
 assert.equal(grants.length,5)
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
 const seats=riders.map(r=>player(r.send({interact:true,board:true}),r.id))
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

test('아이스 에이지 freezes everyone close by for 1.5 s: they cannot move or act; far ducks are fine',()=>{
 const {room,advance,connect}=scenario()
 const a=connect(undefined,{uid:'a',skills:['iceAge']}),b=connect(),c=connect()
 room._place(a.token,5,5);room._place(b.token,10,5);room._place(c.token,5,5+skills.iceAge.radius+3)
 advance(50)
 let snap=a.send({cast:'iceAge',tx:30,tz:30})
 assert.equal(player(snap,a.id).castSkill,'iceAge')
 advance(skills.iceAge.delay+20)
 snap=b.send({x:1,attack:true,dodge:true})
 assert.ok(player(snap,b.id).frozen>1300);assert.equal(player(snap,c.id).frozen,0);assert.equal(player(snap,a.id).frozen,0)
 advance(500)
 snap=b.send({x:1,dodge:true});const held=player(snap,b.id)
 assert.ok(Math.abs(held.x-10)<.01,'cannot walk');assert.equal(held.dodges,0);assert.equal(held.attack,0)
 advance(1100)
 b.send({x:1});advance(300)
 snap=b.send({x:1});assert.equal(player(snap,b.id).frozen,0);assert.ok(player(snap,b.id).x>10.3,'walks again')
 // Cooldown: 15 s.
 snap=a.send({cast:'iceAge',tx:0,tz:0});assert.equal(player(snap,a.id).casts,1)
})

test('점멸 jumps toward the cursor up to its range at once, and stops short of a house wall',()=>{
 const {room,advance,connect}=scenario()
 const a=connect(undefined,{uid:'a',skills:['blink']})
 room._place(a.token,60,60)
 advance(50)
 let snap=a.send({cast:'blink',tx:60+30,tz:60});let me=player(snap,a.id)
 assert.ok(Math.abs(me.x-(60+skills.blink.range))<.25&&Math.abs(me.z-60)<.01,'flashed '+me.x)
 assert.equal(me.warped,1)
 advance(50);snap=a.send({cast:'blink',tx:0,tz:60});assert.ok(Math.abs(player(snap,a.id).x-me.x)<.01,'on cooldown')
})

test('stealth needs ownership but no aim, is shared for five seconds and cannot be recast early',()=>{
 const {advance,connect}=scenario()
 const caster=connect('은신 사용자',{uid:'a',skills:['stealth']}),observer=connect()
 const cast={cast:'stealth'}
 assert.equal(player(observer.send(cast),observer.id).casts,0)
 const first=player(caster.send(cast),caster.id)
 assert.equal(first.stealth,5000)
 advance(4000);caster.send()
 assert.equal(player(observer.send(),caster.id).stealth,1000)
 advance(1000)
 assert.equal(player(observer.send(),caster.id).stealth,undefined)
 assert.equal(player(caster.send(cast),caster.id).casts,1)
 for(let i=0;i<6;i++){advance(4000);observer.send();caster.send()}
 advance(950)
 assert.equal(player(caster.send(cast),caster.id).casts,1)
 advance(50)
 const second=player(caster.send(cast),caster.id)
 assert.equal(second.casts,2)
 assert.equal(second.stealth,5000)
})

test('health comes back 1 a second once 20 s pass without a hit (bots too)',()=>{
 const {room,advance,connect}=scenario()
 const a=connect(undefined,{uid:'a',skills:['lightning']}),b=connect()
 room._place(a.token,5,5);room._place(b.token,9,5)
 advance(50);a.send({cast:'lightning',tx:9,tz:5});advance(skills.lightning.delay+50)
 const hurt=player(b.send(),b.id).hp
 assert.equal(hurt,maxHealth-skills.lightning.damage)
 for(let t=0;t<19;t++){advance(1000);b.send()}
 advance(50);assert.equal(player(b.send(),b.id).hp,hurt,'nothing before 20 s')
 for(let t=0;t<4;t++){advance(1000);b.send()}
 advance(50);const healed=player(b.send(),b.id).hp
 assert.ok(healed>=hurt+2&&healed<=hurt+4,'about 1 a second: '+healed)
})

test('roller lays paint while held, steers with A/D and stops painting on release',()=>{
 const {room,advance,connect}=scenario(),p=connect(undefined,{owned:['roller']}),observer=connect()
 room._place(p.token,60,60)
 p.send({weapon:'roller',rolling:true,gas:1,steer:1,yaw:0})
 advance(200)
 let frame=observer.send()
 assert.ok(frame.paint.length>1)
 const count=frame.paint.length
 assert.ok(player(frame,p.id).yaw<0)
 assert.equal(player(frame,p.id).rolling,true)
 p.send({weapon:'roller',rolling:false,gas:1})
 advance(200)
 frame=observer.send()
 assert.equal(player(frame,p.id).rolling,false)
 assert.equal(frame.paint.length,count)
})
test('equipped hook pulls the nearest player only and respects cooldown',()=>{
 const {room,advance,connect}=scenario(),a=connect(undefined,{gear:['hook']}),b=connect(),c=connect()
 room._place(a.token,60,60);room._place(b.token,60,64);room._place(c.token,60,67)
 assert.equal(a.send({toolUse:true,yaw:0}).hooks.length,0)
 advance(50)
 let frame=a.send({tool:'hook',toolUse:true,yaw:0})
 assert.equal(frame.hooks[0].tz,60)
 assert.ok(player(frame,a.id).hookLeft>4000)
 advance(60);frame=b.send()
 assert.ok(frame.hooks[0].tz>60&&frame.hooks[0].tz<64)
 assert.equal(player(frame,b.id).z,64)
 advance(30);frame=c.send()
 assert.equal(frame.hooks[0].target,b.id)
 advance(70);frame=b.send()
 assert.ok(player(frame,b.id).z<63)
 assert.equal(player(frame,c.id).z,67)
 assert.equal(a.send({tool:'hook',toolUse:true,yaw:0}).hooks.length,1)
})

test('bicycle sprints when standing, and the kick scooter coasts from 30 to below 20 before pushing again',async()=>{
 const {carSpawns,driveCar,hasHorn,scooterSpeed,vehicles}=await import('../shared/cars.mjs')
 const {room,advance,connect}=scenario(),a=connect(),b=connect()
 for(const [rider,kind] of [[a,'bicycle'],[b,'scooter']]){
  const id=carSpawns.findIndex(c=>c.kind===kind),spawn=carSpawns[id]
  room._place(rider.token,spawn.x,spawn.z)
  assert.equal(player(rider.send({interact:true,board:true}),rider.id).car,id)
  assert.equal(hasHorn(spawn),false)
 }
 advance(50);a.send({gas:1,run:true});advance(100)
 assert.equal(b.send().cars.find(c=>c.kind==='bicycle').standing,true)
 const cycleCar={kind:'bicycle',x:150,z:90,yaw:0,speed:0}
 const kick={kind:'scooter',x:150,z:90,yaw:0,speed:0}
 const step=(car,steer=0,sprint=false)=>{
  Object.assign(car,{x:150,z:90,yaw:0})
  driveCar(car,1,steer,.01,[],false,undefined,sprint)
 }
 for(let i=0;i<350;i++)step(cycleCar)
 assert.equal(cycleCar.speed,vehicles.bicycle.top)
 assert.ok(cycleCar.speed>8.5)
 for(let i=0;i<350;i++)step(cycleCar,0,true)
 assert.equal(cycleCar.speed,15)
 for(let i=0;i<600&&!kick.pushCoast;i++)step(kick)
 assert.equal(kick.speed,scooterSpeed.stopPush)
 assert.equal(kick.pedaling,false)
 for(let i=0;i<500&&kick.speed>=scooterSpeed.startPush;i++){
  step(kick,1)
  assert.equal(kick.pedaling,false)
 }
 assert.ok(kick.speed<scooterSpeed.startPush)
 step(kick)
 assert.equal(kick.pedaling,true)
})
test('only the bicycle and scooter gain the shared 25 percent road boost',async()=>{
 const {driveCar,vehicles}=await import('../shared/cars.mjs')
 for(const kind of ['bicycle','scooter','bike']){
  const car={kind,x:169,z:-40,yaw:Math.PI/2,speed:0}
  let peak=0
  for(let i=0;i<790;i++){
   Object.assign(car,{x:169,z:-40,yaw:Math.PI/2})
   driveCar(car,1,0,.01,[])
   peak=Math.max(peak,car.speed)
  }
  assert.equal(peak,vehicles[kind].top*(kind==='bike'?1:1.25))
 }
})

test('winter weather starts accumulating after a minute and melts between snowfalls',async()=>{
 const {winterWeather,christmasTree}=await import('../shared/winter.mjs')
 const {carSpawns}=await import('../shared/cars.mjs')
 const {room,connect}=scenario({clock:()=>66000}),p=connect()
 assert.equal(p.send().winterMs,66000)
 assert.deepEqual(winterWeather(59999),{falling:true,cover:0})
 assert.ok(winterWeather(61000).cover>0)
 assert.deepEqual(winterWeather(180000),{falling:true,cover:1})
 assert.ok(winterWeather(1_014_999).falling)
 assert.ok(!winterWeather(1_040_000).falling&&winterWeather(1_040_000).cover<1)
 assert.deepEqual(winterWeather(1_499_999),{falling:false,cover:0})
 assert.deepEqual(winterWeather(1_500_001),{falling:true,cover:0})
 assert.ok(carSpawns.slice(0,5).every(car=>Math.hypot(car.x-christmasTree.x,car.z-christmasTree.z)>christmasTree.radius))
})

test('bicycle and kick scooter brake before starting a slow foot-powered reverse',async()=>{
 const {driveCar,vehicles}=await import('../shared/cars.mjs')
 for(const kind of ['bicycle','scooter']){
  const car={kind,x:60,z:60,yaw:0,speed:3,cycle:.2}
  driveCar(car,-1,0,.1,[])
  assert.ok(car.speed>0)
  assert.equal(car.backPushing,false)
  driveCar(car,-1,0,.1,[])
  assert.equal(car.speed,0)
  for(let i=0;i<300;i++)driveCar(car,-1,0,.01,[])
  assert.equal(car.speed,-vehicles[kind].reverse)
  assert.equal(car.speed,-2)
  assert.ok(car.z<60&&car.backPushing&&car.reverseCycle>0)
  assert.equal(car.cycle,.2)
  driveCar(car,1,0,.04,[])
  assert.ok(car.speed>-2&&car.speed<0)
  assert.equal(car.backPushing,false)
  assert.equal(car.pedaling,false)
 }
})

test('another player keeps sliding on paint after releasing movement',()=>{
 const {room,advance,connect}=scenario(),painter=connect(undefined,{owned:['roller']}),skater=connect()
 room._place(painter.token,60,60);room._place(skater.token,59,60)
 painter.send({weapon:'roller',rolling:true})
 skater.send({x:1})
 advance(160)
 const before=player(skater.send(),skater.id).x
 advance(100)
 assert.ok(player(skater.send(),skater.id).x>before+.05)
})

test('bamboo activates only in the air, hovers, limits climbing, descends and double-tap drops',()=>{
 const {room,advance,connect}=scenario(),p=connect(undefined,{gear:['bamboo']}),observer=connect()
 room._place(p.token,60,60)
 const send=(command={})=>p.send({tool:'bamboo',...command})
 assert.equal(player(send({jump:true}),p.id).flying,false)
 advance(110)
 let state=player(send({jump:true}),p.id)
 assert.equal(state.flying,true)
 const height=state.y
 advance(300)
 state=player(observer.send(),p.id)
 assert.equal(state.y,height)
 const startX=state.x
 send({x:1});advance(200)
 state=player(send(),p.id)
 assert.ok(Math.abs(state.x-startX-2.1)<.001,'bamboo flies horizontally at 10.5')
 for(let i=0;i<23;i++){send({flightUp:true});advance(100)}
 state=player(observer.send(),p.id)
 assert.equal(state.y,7.5)
 for(let i=0;i<5;i++){send({flightDown:true,dodge:true});advance(100)}
 state=player(observer.send(),p.id)
 assert.ok(state.y<7&&state.y>4);assert.equal(state.dodges,0)
 send({jump:true});advance(100)
 state=player(send({jump:true}),p.id)
 assert.equal(state.flying,false)
 advance(120)
 assert.ok(player(observer.send(),p.id).y<state.y)
})

test('admin heal supports self and quoted targets, caps recovery and rejects invalid input',()=>{
 const {room,advance,connect}=scenario()
 const admin=connect('관리자',{admin:true}),target=connect('테스트 대상'),caster=connect('공격자',{skills:['lightning']})
 room._place(admin.token,60,60);room._place(target.token,61,60);room._place(caster.token,60,65)
 caster.send({cast:'lightning',tx:60,tz:60})
 advance(skills.lightning.delay+100)
 let frame=admin.send({chat:'/heal 12'})
 assert.equal(player(frame,admin.id).hp,maxHealth-38)
 assert.equal(player(frame,target.id).hp,maxHealth-50)
 advance(650)
 frame=admin.send({chat:'/heal "테스트 대상" 999'})
 assert.equal(player(frame,target.id).hp,maxHealth)
 assert.equal(player(frame,admin.id).hp,maxHealth-38)
 assert.ok(texts(frame).some(t=>t.includes('체력 +50')))
 const refused=target.send({chat:'/heal 관리자 30'})
 assert.equal(player(refused,admin.id).hp,maxHealth-38)
 assert.ok(texts(refused).some(t=>t.includes('관리자만')))
 advance(650)
 frame=admin.send({chat:'/heal -5'})
 assert.ok(texts(frame).some(t=>t.includes('양의 정수')))
 assert.equal(player(frame,admin.id).hp,maxHealth-38)
 advance(650)
 frame=admin.send({chat:'/heal 없는사람 10'})
 assert.ok(texts(frame).some(t=>t.includes('광장에 없어요')))
 assert.equal(player(frame,admin.id).hp,maxHealth-38)
})

test('bench seats are distinct, stay still while occupied and release on E',async()=>{
 const {seats,standFrom,nearbySeat}=await import('../shared/plaza-interactions.mjs')
 const id=seats.findIndex(seat=>{
  if(seat.kind!=='bench')return false
  const at=standFrom(seat,[])
  return at&&nearbySeat(at,[],new Set())===seats.indexOf(seat)
 })
 assert.ok(id>=0)
 const {room,advance,connect}=scenario(),a=connect(),b=connect()
 const spot=standFrom(seats[id],[])
 room._place(a.token,spot.x,spot.z);room._place(b.token,spot.x,spot.z)
 const first=player(a.send({interact:true}),a.id)
 assert.equal(first.sitting,id)
 assert.equal(first.seatWarp,true)
 assert.notEqual(player(b.send({interact:true}),b.id).sitting,id)
 advance(100);a.send({x:1,jump:true,dodge:true,attack:true});advance(400)
 const still=player(a.send(),a.id)
 assert.equal(still.sitting,id);assert.equal(still.x,first.x);assert.equal(still.y,first.y)
 assert.equal(still.jumps,0);assert.equal(still.dodges,0);assert.equal(still.attack,0)
 advance(50)
 const standing=player(a.send({interact:true}),a.id)
 assert.equal(standing.sitting,-1)
 assert.equal(standing.seatWarp,true)
 assert.equal(standing.warped,first.warped+1)
 assert.ok(clearAt(standing.x,standing.z,[],standing.y))
})

test('house beds and waterpark loungers: E lies down, E again gets up beside the seat',async()=>{
 const {seats,standFrom}=await import('../shared/plaza-interactions.mjs')
 const beds=seats.map((seat,id)=>({seat,id})).filter(({seat})=>seat.kind==='bed')
 assert.ok(beds.some(({seat})=>seat.prop!==undefined),'house beds')
 assert.ok(beds.some(({seat})=>seat.sunbed),'waterpark loungers')
 for(const {seat,id} of [beds.find(({seat})=>seat.prop!==undefined),beds.find(({seat})=>seat.sunbed)]){
  const spot=standFrom(seat,[])
  assert.ok(spot,'room to stand beside bed '+id)
  const {room,advance,connect}=scenario(),a=connect()
  room._place(a.token,spot.x,spot.z,spot.y)
  const lying=player(a.send({interact:true,useYaw:Math.atan2(seat.x-spot.x,seat.z-spot.z)}),a.id)
  assert.equal(lying.sitting,id)
  assert.equal(lying.y,seat.y);assert.equal(lying.yaw,seat.yaw)
  advance(500)
  const up=player(a.send({interact:true}),a.id)
  assert.equal(up.sitting,-1)
  assert.ok(clearAt(up.x,up.z,[],up.y))
 }
})

test('the 크레이지 센터 lounge upstairs has usable sofas and stools',async()=>{
 const {seats,standFrom,buildingSeats}=await import('../shared/plaza-interactions.mjs')
 const {buildings}=await import('../shared/city.mjs')
 const {storey}=await import('../shared/buildings.mjs')
 const lounge=buildingSeats(buildings.find(b=>b.type==='center')).filter(seat=>seat.y>storey)
 assert.ok(lounge.length>=8,'a long sofa and four stools upstairs')
 const ids=lounge.map(seat=>seats.findIndex(s=>s.x===seat.x&&s.z===seat.z&&s.y===seat.y))
 for(const seat of lounge){
  const id=seats.findIndex(s=>s.x===seat.x&&s.z===seat.z&&s.y===seat.y),spot=standFrom(seats[id],[])
  assert.ok(id>=0&&spot,'room to stand by seat '+id)
  assert.equal(spot.y,storey)
  const {room,advance,connect}=scenario(),a=connect()
  room._place(a.token,spot.x,spot.z,spot.y)
  const sat=player(a.send({interact:true,useYaw:Math.atan2(seat.x-spot.x,seat.z-spot.z)}),a.id)
  // Getting up past the table's corner can leave you nearer the next seat along: either is fine.
  assert.ok(ids.includes(sat.sitting),'sits on the lounge seat by '+id)
  advance(500)
  const up=player(a.send({interact:true}),a.id)
  assert.equal(up.sitting,-1)
  assert.ok(Math.abs(up.y-storey)<.05)
 }
 // Every building's sofas and stools: each one can be reached from where you get up.
 const all=buildings.flatMap(buildingSeats)
 const stuck=all.filter(seat=>!standFrom(seat,[]))
 assert.equal(stuck.length,0,'each building seat has room to stand')
})

test('대저택: only the second floor can use its bed and getting up stays on that floor',async()=>{
 const {seats,chooseInteraction}=await import('../shared/plaza-interactions.mjs')
 const bed=mansionSeats.filter(seat=>seat.kind==='bed').at(-1)
 const id=seats.indexOf(bed)
 assert.ok(id>=0)
 const side={x:bed.x,z:bed.z+1.72,y:mansion.upper}
 const {room,advance,connect}=scenario(),a=connect()
 const below={...side,y:0},yaw=Math.PI
 assert.ok(clearAt(below.x,below.z,[],below.y),'standing underneath the upstairs access point')
 assert.notEqual(chooseInteraction(below,[],[],yaw)?.id,id)
 room._place(a.token,below.x,below.z,0)
 assert.equal(player(a.send({interact:true,useYaw:yaw}),a.id).sitting,-1)
 advance(500);room._place(a.token,side.x,side.z,side.y)
 assert.equal(player(a.send({interact:true,useYaw:yaw}),a.id).sitting,id)
 advance(500)
 const standing=player(a.send({interact:true}),a.id)
 assert.equal(standing.sitting,-1)
 assert.equal(standing.y,mansion.upper)
})

test('carousel: walk up onto the deck, ride a horse round with it, get off on the deck',async()=>{
 const {seats,horsePlace,carouselAngleAt,horseRing}=await import('../shared/plaza-interactions.mjs')
 const {carousel}=await import('../shared/terrain.mjs')
 assert.equal(groundAt(carousel.x+3,carousel.z,1,[]),.42,'the deck is a step up')
 assert.ok(!clearAt(carousel.x,carousel.z,[],.42),'the centre pole is solid')
 assert.ok(clearAt(carousel.x+horseRing,carousel.z,[],.42),'horses are not solid')
 const {room,advance,connect}=scenario(),a=connect()
 // Stand on the deck right beside where horse 0 is now.
 const id=seats.findIndex(seat=>seat.kind==='horse'&&seat.horse===0)
 a.send();advance(50)
 const now=horsePlace(0,carouselAngleAt(50))
 room._place(a.token,carousel.x+(now.x-carousel.x)*.8,carousel.z+(now.z-carousel.z)*.8,.42)
 const frame=a.send({interact:true})
 const riding=player(frame,a.id)
 assert.ok(riding.sitting>=0&&seats[riding.sitting].kind==='horse','on a horse')
 advance(1500);a.send();advance(50)
 const later=player(a.send(),a.id)
 assert.equal(later.sitting,riding.sitting)
 assert.ok(Math.hypot(later.x-riding.x,later.z-riding.z)>1.5,'carried round')
 assert.ok(Math.abs(Math.hypot(later.x-carousel.x,later.z-carousel.z)-horseRing)<.01)
 advance(500)
 const off=player(a.send({interact:true}),a.id)
 assert.equal(off.sitting,-1)
 assert.equal(off.y,.42)
 void id
})

test('vehicle impacts knock over lamps and occupied benches, which restore after 30 seconds',async()=>{
 const {carBlocked,carSpawns}=await import('../shared/cars.mjs')
 const {seats,standFrom,nearbySeat}=await import('../shared/plaza-interactions.mjs')
 const {propLife}=await import('../shared/props.mjs')
 const {room,advance,connect}=scenario(),viewer=connect(),rider=connect()
 const car=viewer.send().cars[0],original={...car}
 const approach=id=>{
  const prop=props[id],free=Object.assign([],{knocked:new Set([id])})
  for(let i=0;i<8;i++){
   const yaw=i*Math.PI/4,dx=Math.sin(yaw),dz=Math.cos(yaw)
   const start={x:prop.x-dx*4,z:prop.z-dz*4,yaw}
   if(carSpawns.slice(1).some(other=>Math.hypot(other.x-prop.x,other.z-prop.z)<6))continue
   if(carBlocked(car,start.x,start.z,yaw,[]))continue
   if([0,1,2,3,4].every(d=>!carBlocked(car,start.x+dx*d,start.z+dz*d,yaw,free)))return start
  }
 }
 const seatId=seats.findIndex((seat,index)=>{
  if(seat.kind!=='bench'||!approach(seat.prop))return false
  const spot=standFrom(seat,[])
  return spot&&nearbySeat(spot,[],new Set())===index
 })
 assert.ok(seatId>=0)
 const benchId=seats[seatId].prop,spot=standFrom(seats[seatId],[])
 const lampId=props.findIndex((prop,id)=>prop.kind==='lamp'&&approach(id))
 assert.ok(lampId>=0)
 room._place(rider.token,spot.x,spot.z)
 assert.equal(player(rider.send({interact:true}),rider.id).sitting,seatId)
 Object.assign(car,approach(benchId),{speed:16})
 advance(240)
 let state=viewer.send()
 assert.ok(state.props.some(p=>p[0]===benchId&&p[4]===1))
 assert.equal(player(state,rider.id).sitting,-1)
 room._place(rider.token,spot.x,spot.z)
 const knocked=Object.assign([],{knocked:new Set(state.props.map(p=>p[0]))})
 assert.notEqual(nearbySeat({...spot,y:0},knocked,new Set()),seatId)
 Object.assign(car,original,approach(lampId),{speed:16})
 advance(280)
 state=viewer.send()
 assert.ok(state.props.some(p=>p[0]===lampId&&p[4]===1))
 Object.assign(car,original)
 room.leave(rider.token)
 advance(propLife-1100)
 const fresh=connect()
 state=fresh.send()
 assert.ok(state.props.some(p=>p[0]===benchId))
 assert.ok(state.props.some(p=>p[0]===lampId))
 advance(1200)
 state=fresh.send()
 assert.ok(state.props.every(p=>p[0]!==benchId&&p[0]!==lampId))
 room._place(fresh.token,spot.x,spot.z);advance(50)
 assert.equal(player(fresh.send({interact:true}),fresh.id).sitting,seatId)
})

test('fountain spends one gold only near the basin and ignores a retried interaction',async()=>{
 let balance=1,charges=0
 const {room,advance,connect}=scenario({onCoin:async()=>{charges++;return balance>0?String(--balance):null}})
 const a=connect('던지는 사람',{uid:'a',gold:'1'}),b=connect('구경꾼',{uid:'b',gold:'9'})
 room._place(a.token,10,10)
 a.send({interact:true,interactId:1});await settle();assert.equal(charges,0)
 room._place(a.token,0,3);advance(500)
 a.send({interact:true,interactId:2});await settle()
 let frame=b.send()
 assert.equal(frame.gold,'9')
 assert.equal(frame.coins.length,1);assert.equal(frame.coins[0].player,a.id)
 advance(1100)
 frame=a.send({interact:true,interactId:2});await settle()
 assert.equal(frame.gold,'0');assert.equal(charges,1)
 advance(50);a.send({interact:true,interactId:3});await settle()
 advance(600);frame=a.send()
 assert.equal(charges,2);assert.equal(frame.coins.length,0)
 assert.ok(texts(frame).some(t=>t.includes('1G가 필요')))
})

test('chat starts at join, keeps shared order through bursts and deduplicates retries',()=>{
 const {room,advance,connect}=scenario()
 const a=connect('먼저 입장'),b=connect('먼저 입장 2')
 a.send({chat:'이전 채팅',chatRequest:1})
 const late=connect('늦게 입장')
 assert.equal(late.chatCursor,1)
 assert.deepEqual(late.send({seen:0}).chat,[])
 assert.equal(b.send().chat[0].text,'이전 채팅')
 advance(650)
 assert.equal(a.send({chat:'이전 채팅',chatRequest:1}).chat.length,1)
 for(let i=0;i<15;i++)connect('작성자 '+i).send({chat:'동기화 '+i})
 advance(50)
 for(const reader of [a,b]){
  const first=reader.send({seen:1})
  assert.equal(first.chat.length,12)
  advance(50)
  const second=reader.send({seen:first.chat.at(-1).id})
  assert.deepEqual([...first.chat,...second.chat].map(m=>m.text),Array.from({length:15},(_,i)=>'동기화 '+i))
 }
 const first=late.send()
 assert.equal(first.chat[0].text,'동기화 0')
 assert.equal(first.chat.length,12)
 advance(50)
 const second=late.send({seen:first.chat.at(-1).id})
 assert.deepEqual(second.chat.map(m=>m.text),['동기화 12','동기화 13','동기화 14'])
 room.leave(late.token)
 const rejoined=connect('늦게 입장')
 assert.deepEqual(rejoined.send().chat,[])
})
test('all clients lose expired chat at ten minutes even if they did not acknowledge it',()=>{
 let time=0
 const room=createPlaza(()=>time)
 const a=room.join('작성자'),b=room.join('구경꾼')
 const sequence=new Map()
 const poll=(entry,extra={})=>{
  const n=sequence.get(entry.id)??0
  sequence.set(entry.id,n+1)
  return room.input(entry.token,{x:0,z:0,yaw:0,sequence:n,...extra})
 }
 poll(a,{chat:'만료 대상'})
 for(time=4000;time<=596000;time+=4000){poll(a);poll(b)}
 time=599000;poll(a,{chat:'새 채팅'})
 time=599999
 assert.deepEqual(poll(a).chat.map(m=>[m.text,m.remaining]),[['만료 대상',1],['새 채팅',599001]])
 time=600000
 assert.deepEqual(poll(b).chat.map(m=>m.text),['새 채팅'])
 time=600049
 assert.deepEqual(poll(a).chat.map(m=>m.text),['새 채팅'])
})

test('numbered seats reject occupied places and only a car driver can use the horn',async()=>{
 const {carSpawns,seatLayout}=await import('../shared/cars.mjs')
 assert.deepEqual(seatLayout([[-1,2],[1,2]],[[0,0],[-1,0],[1,0]]),[[1,2],[-1,2],[1,0],[0,0],[-1,0]])
 const {room,advance,connect}=scenario(),a=connect(),b=connect(),c=connect()
 const id=carSpawns.findIndex(s=>s.kind==='retona'),car=carSpawns[id]
 const bikeId=carSpawns.findIndex(s=>s.kind==='bike'),bike=carSpawns[bikeId]
 room._place(a.token,car.x,car.z);room._place(b.token,car.x,car.z);room._place(c.token,bike.x,bike.z)
 const first=player(a.send({interact:true,board:true}),a.id)
 const second=player(b.send({interact:true,board:true}),b.id)
 assert.equal(first.car,id);assert.equal(second.car,id)
 assert.equal(player(c.send({interact:true,board:true}),c.id).car,bikeId)
 advance(70)
 assert.equal(player(a.send({vehicleSeat:second.seat}),a.id).seat,first.seat)
 assert.equal(player(b.send({vehicleSeat:9}),b.id).seat,second.seat)
 advance(70)
 assert.equal(player(a.send({vehicleSeat:3,horn:true,hornTap:true}),a.id).seat,3)
 const rider=player(b.send({vehicleSeat:0}),b.id)
 assert.equal(rider.seat,0)
 c.send({horn:true,hornTap:true});advance(70)
 assert.equal(c.send().cars[id].horn,false)
 advance(70);b.send({horn:true});advance(70)
 assert.equal(a.send().cars[id].horn,true)
 assert.equal(a.send().limited,true)
 assert.equal(c.send({horn:true}).cars[bikeId].horn,false)
 b.send({horn:false});advance(70)
 assert.equal(a.send().cars[id].horn,false)
})
test('F selects the reachable car on the pointed side when two cars overlap in reach',async()=>{
 const {chooseVehicle}=await import('../shared/plaza-interactions.mjs')
 const at={x:60,y:0,z:60},cars=[
  {id:10,kind:'car',x:58, z:60,yaw:0},
  {id:11,kind:'car',x:62, z:60,yaw:0},
 ]
 assert.equal(chooseVehicle(at,cars,[],[],Math.PI/2)?.id,11)
 assert.equal(chooseVehicle(at,cars,[],[],-Math.PI/2)?.id,10)
})
test('E toggles only the nearby campfire and the room shares its state with every join',async()=>{
 const {campfires}=await import('../shared/plaza-interactions.mjs')
 const {room,advance,connect}=scenario(),a=connect(),b=connect()
 const [plazaCamp]=campfires
 room._place(a.token,plazaCamp.x+8,plazaCamp.z)
 assert.deepEqual(a.send({interact:true,interactId:1}).fires,[false,false])
 advance(250)
 room._place(a.token,plazaCamp.x+2,plazaCamp.z)
 assert.deepEqual(a.send({interact:true,board:true,interactId:2}).fires,[false,false])
 advance(250)
 assert.deepEqual(a.send({interact:true,interactId:3}).fires,[true,false])
 assert.deepEqual(b.send().fires,[true,false])
 const late=connect()
 assert.deepEqual(late.send().fires,[true,false])
 advance(250)
 assert.deepEqual(a.send({interact:true,interactId:3}).fires,[true,false])
 advance(50)
 assert.deepEqual(a.send({interact:true,interactId:4}).fires,[false,false])
})
test('/lock feedback is private while the room and its visible lock state change for everyone',()=>{
 const {advance,connect}=scenario()
 const admin=connect('관리자',{uid:'admin',admin:true}),guest=connect('구경꾼',{uid:'guest'})
 const locked=admin.send({chat:'/lock'}),seen=guest.send()
 assert.equal(locked.locked,true);assert.equal(seen.locked,true)
 assert.ok(locked.chat.some(line=>line.text==='광장 입장을 잠갔어요.'))
 assert.ok(!seen.chat.some(line=>line.text==='광장 입장을 잠갔어요.'))
 advance(650)
 const unlocked=admin.send({chat:'/lock'}),later=guest.send()
 assert.equal(later.locked,false)
 assert.ok(unlocked.chat.some(line=>line.text==='광장 입장 잠금을 풀었어요.'))
 assert.ok(!later.chat.some(line=>line.text==='광장 입장 잠금을 풀었어요.'))
})
test('wave carries a player to its end and then gives a short extra push',()=>{
 const {room,advance,connect}=scenario(),caster=connect('파도',{skills:['wave']}),p=connect()
 room._place(caster.token,60,60);room._place(p.token,60,65)
 const rule=skills.wave
 caster.send({cast:'wave',tx:60,tz:60+rule.range})
 advance(rule.delay+520)
 let target=player(p.send({z:-1}),p.id)
 assert.equal(target.swept,true);assert.equal(target.hp,maxHealth-rule.damage)
 advance(1000)
 target=player(p.send({z:-1}),p.id)
 assert.equal(target.swept,true);assert.ok(target.z>77)
 advance(300)
 const released=player(p.send(),p.id)
 assert.equal(released.swept,false);assert.ok(released.z>82)
 advance(250)
 target=player(p.send(),p.id)
 assert.ok(target.z>released.z+.5);assert.equal(target.hp,maxHealth-rule.damage)
})

test('hat and jacket add defense and health, validate slots and keep health percentage on swap',()=>{
 const {room,advance,connect}=scenario()
 const caster=connect('공격자',{skills:['lightning']}),a=connect(undefined,{gear:['straw','leather']}),b=connect(undefined,{gear:['leather']})
 room._place(caster.token,60,64);room._place(a.token,60,60);room._place(b.token,61,60)
 let frame=a.send({clothing:{hat:'straw',top:'leather',defense:100}})
 assert.equal(player(frame,a.id).maxHp,maxHealth+28)
 assert.equal(player(frame,a.id).hp,maxHealth+28)
 frame=b.send({clothing:{hat:'leather',top:'leather'}})
 assert.deepEqual(player(frame,b.id).clothing,{hat:null,top:'leather',face:null,neck:null})
 assert.equal(player(frame,b.id).hp,maxHealth+18)
 caster.send({cast:'lightning',tx:60,tz:60})
 advance(skills.lightning.delay+50)
 frame=a.send()
 const damaged=player(frame,a.id)
 assert.equal(damaged.hp,maxHealth+28-48)
 assert.equal(player(frame,b.id).hp,maxHealth+18-48.5)
 advance(50)
 frame=a.send({clothing:{hat:null,top:null}})
 assert.equal(player(frame,a.id).maxHp,maxHealth)
 assert.ok(Math.abs(player(frame,a.id).hp/maxHealth-damaged.hp/damaged.maxHp)<.000001)
 advance(50)
 frame=a.send({clothing:{hat:'straw',top:'leather'}})
 assert.ok(Math.abs(player(frame,a.id).hp-damaged.hp)<.000001)
})

test('감정표현: a known one is shown to everyone with a fresh count; unknown ones and spam are ignored',()=>{
 const {advance,connect}=scenario(),a=connect(),b=connect()
 let frame=a.send({emote:'wave'})
 assert.equal(player(frame,a.id).emote,'wave');assert.equal(player(frame,a.id).emotes,1)
 advance(50)
 frame=b.send()
 assert.equal(player(frame,a.id).emote,'wave','others see it')
 frame=a.send({emote:'gangnam'})
 assert.equal(player(frame,a.id).emotes,1,'not again within 600 ms')
 advance(600)
 frame=a.send({emote:'nope'})
 assert.equal(player(frame,a.id).emotes,1)
 advance(50)
 for(const [i,id] of ['gangnam','moonwalk','loveOptions','angry','clap'].entries()){
  frame=a.send({emote:id})
  assert.equal(player(frame,a.id).emote,id);assert.equal(player(frame,a.id).emotes,i+2)
  advance(610)
 }
})

test('Glasses and a scarf share the hat slot: one head piece at a time, added to the jacket',()=>{
 const {advance,connect}=scenario()
 const a=connect(undefined,{gear:['padding','sunglasses','roundGlasses','scarf','straw']})
 let frame=a.send({clothing:{top:'padding',face:'sunglasses',neck:'scarf'}})
 assert.deepEqual(player(frame,a.id).clothing,{hat:null,top:'padding',face:'sunglasses',neck:null})
 assert.equal(player(frame,a.id).maxHp,maxHealth+20+12)
 advance(50)
 frame=a.send({clothing:{hat:'straw',face:'sunglasses',neck:'scarf'}})
 assert.deepEqual(player(frame,a.id).clothing,{hat:'straw',top:null,face:null,neck:null})
 // Wrong slot, or a piece not owned: dropped.
 advance(50)
 frame=a.send({clothing:{face:'scarf',neck:'scarf',hat:'padding'}})
 assert.deepEqual(player(frame,a.id).clothing,{hat:null,top:null,face:null,neck:'scarf'})
 advance(50)
 frame=a.send({clothing:{face:'roundGlasses'}})
 assert.equal(player(frame,a.id).maxHp,maxHealth+10)
})

test('Jet Runner needs both owned pieces to boost movement and roll, with higher jumps and one contact hit per cooldown',()=>{
 const {room,advance,connect}=scenario()
 const a=connect('제트러너',{gear:['jetHelmet','jetSuit','bamboo']})
 const b=connect('상대',{gear:['jetSuit']})
 const clothing={hat:'jetHelmet',top:'jetSuit'}
 const self=(command={})=>player(a.send(command),a.id)
 room._place(a.token,150,60+30);room._place(b.token,150,68+30)
 assert.equal(player(b.send({clothing}),b.id).maxHp,maxHealth+100)
 const equipped=self({clothing,x:1})
 assert.equal(equipped.maxHp,maxHealth+200)
 advance(100)
 const walked=self({run:true,x:1})
 assert.ok(Math.abs(walked.x-equipped.x-walkSpeed*2*.1)<.001)
 advance(100)
 const ran=self()
 assert.ok(Math.abs(ran.x-walked.x-runSpeed*5*.1)<.001)
 room._place(a.token,150,60+30);room._place(b.token,150,61.5+30)
 advance(50)
 const rolled=self({dodge:true})
 assert.equal(rolled.jetBall,true)
 assert.equal(rolled.jetLeft,2)
 assert.equal(rolled.dodges,0)
 advance(50)
 assert.equal(player(b.send(),b.id).hp,maxHealth+100)
 assert.equal(self({dodge:true,z:1,run:true,attack:true}).jetBall,true)
 advance(50)
 let target=player(b.send(),b.id)
 assert.equal(target.hitWeapon,'jetBall')
 assert.equal(target.hp,maxHealth+100-17)
 assert.equal(self().attack,0)
 room._place(a.token,150,60+30)
 advance(50);self({z:1,run:true})
 advance(50)
 target=player(b.send(),b.id)
 assert.equal(target.hit,1)
 room._place(a.token,150,60+30)
 assert.equal(self({jump:true,tool:'bamboo'}).vy,jumpSpeed*1.45)
 advance(140)
 assert.equal(self({jump:true,tool:'bamboo'}).flying,false)
 advance(2000)
 assert.equal(self({dodge:true}).jetBall,false)
 advance(2000)
 assert.equal(self({dodge:true}).jetBall,true)
 advance(50)
 assert.equal(self({clothing:{hat:'jetHelmet',top:null}}).jetBall,false)
})

test('iron armor totals 60 percent defense and lets the suit fly above the skyline without a bamboo tool',async()=>{
 const {flightProfiles}=await import('../shared/flight.mjs'),rule=flightProfiles.iron
 const {buildings}=await import('../shared/city.mjs')
 assert.ok(rule.limit>Math.max(...buildings.map(b=>b.floors*3.6+3)))
 assert.equal(rule.speed,12)
 const {vehicles}=await import('../shared/cars.mjs')
 assert.equal(rule.boostSpeed,vehicles.bike.top*1.5)
 const {apparelStats,damageAfterDefense}=await import('../shared/apparel.mjs')
 assert.equal(damageAfterDefense(50,apparelStats({hat:'ironHelmet',top:'ironSuit'}).defense),20)
 const {room,advance,connect}=scenario(),p=connect(undefined,{gear:['ironHelmet','ironSuit']})
 room._place(p.token,80,50)
 const send=(options={})=>p.send({tool:'',clothing:{hat:'ironHelmet',top:'ironSuit'},...options})
 let state=player(send({jump:true}),p.id)
 assert.equal(state.maxHp,maxHealth+300)
 advance(110)
 state=player(send({jump:true}),p.id)
 assert.equal(state.flightMode,'iron')
 for(let i=0;i<Math.ceil(rule.limit/rule.vertical*10)+6;i++){advance(100);send({flightUp:true})}
 advance(100);state=player(send(),p.id)
 assert.equal(state.y,rule.limit)
 const observer=connect('관찰자'),observe=()=>player(observer.send(),p.id)
 const mouseYaw=.6
 const from=state.z
 advance(50);send({z:1,yaw:mouseYaw});advance(200)
 state=observe()
 assert.ok(Math.abs(state.z-from-rule.speed*.2)<.02)
 assert.ok(Math.abs(state.yaw-mouseYaw)<.001)
 assert.equal(state.flightBoost,0)
 const acceleratedFrom=state.z
 send({z:1,run:true,yaw:mouseYaw});advance(200)
 state=observe()
 assert.ok(state.z-acceleratedFrom>rule.speed*.2&&state.z-acceleratedFrom<rule.boostSpeed*.2)
 assert.equal(state.yaw,0)
 for(let i=0;i<12;i++){send({z:1,run:true,yaw:mouseYaw});advance(100)}
 state=observe()
 assert.ok(state.flightBoost>.98)
 const {x:forwardX,z:forwardZ}=state
 send({x:1,run:true,yaw:mouseYaw});advance(100)
 state=observe()
 assert.ok(state.x-forwardX>rule.speed*.1&&state.z===forwardZ)
 assert.equal(state.yaw,Math.PI/2)
 send({z:-1,run:true,yaw:mouseYaw});advance(100)
 state=observe()
 assert.ok(forwardZ-state.z>rule.speed*.1)
 assert.equal(Math.abs(state.yaw),Math.PI)
 const stoppedZ=state.z
 send({run:true,yaw:mouseYaw});advance(100)
 state=observe()
 assert.equal(state.z,stoppedZ)
 assert.ok(Math.abs(state.yaw-mouseYaw)<.001)
 send({z:-1,run:true,yaw:mouseYaw});advance(100)
 send({z:-1,yaw:mouseYaw});advance(100)
 state=observe()
 assert.ok(state.z<stoppedZ)
 assert.ok(state.flightBoost>0)
 assert.ok(Math.abs(state.yaw-mouseYaw)<.001)
 advance(50)
 state=player(send({clothing:{hat:'ironHelmet',top:null}}),p.id)
 assert.equal(state.flying,false);assert.equal(state.maxHp,maxHealth+100)
 advance(100)
 assert.ok(player(p.send(),p.id).y<state.y)
})

test('0 and 1 star repulsor bolts, held 1 star beam and shared cooldown',()=>{
 const {room,advance,connect}=scenario()
 const a=connect('리펄서',{owned:['repulsor'],uid:'beam'}),b=connect()
 room._place(a.token,60,60);room._place(b.token,60,78)
 const send=(command={})=>a.send({weapon:'repulsor',...command})
 let shot=send({attack:true})
 assert.equal(shot.repulsors.bolts.length,1)
 assert.equal(player(shot,a.id).repulsorLeft,800)
 advance(440);shot=send()
 assert.equal(player(shot,b.id).hp,maxHealth-25)
 room.setStars('beam','repulsor',1)
 room._place(b.token,60,68)
 advance(100);send({attack:true,beamHeld:true})
 advance(220);assert.equal(send({beamHeld:true}).repulsors.beams.length,0)
 advance(100);assert.equal(send({beamHeld:true}).repulsors.beams.length,0)
 advance(50);send({attack:true,beamHeld:true})
 advance(80);shot=send({beamRelease:true})
 assert.equal(shot.repulsors.bolts.length,1)
 assert.equal(shot.repulsors.beams.length,0)
 advance(240);shot=send()
 assert.equal(player(shot,b.id).hp,maxHealth-50)
 advance(580);shot=send({attack:true,beamHeld:true})
 assert.equal(shot.repulsors.bolts.length,0)
 assert.equal(shot.repulsors.beams.length,0)
 advance(190);shot=send({beamHeld:true})
 assert.equal(shot.repulsors.beams.length,1)
 assert.equal(player(shot,b.id).hp,maxHealth-50)
 advance(200);shot=send({beamHeld:true})
 assert.equal(player(shot,b.id).hp,maxHealth-55)
 advance(200);shot=send({beamHeld:true,beamRelease:true})
 assert.equal(player(shot,b.id).hp,maxHealth-60)
 assert.equal(shot.repulsors.beams.length,0)
 assert.equal(player(shot,a.id).repulsorLeft,2000)
 advance(50);shot=send({attack:true,beamRelease:true})
 assert.equal(shot.repulsors.bolts.length,0,'after a laser a short click shares its cooldown')
})
test('repulsor beam cannot hit through a wall',async()=>{
 const {houses,house}=await import('../shared/world.mjs')
 const {room,advance,connect}=scenario(),a=connect('리펄서',{owned:['repulsor'],stars:{repulsor:1}}),b=connect()
 const [x,z]=houses[0]
 room._place(a.token,x,z-house.d-1);room._place(b.token,x,z)
 const send=(attack=false)=>a.send({weapon:'repulsor',beamHeld:true,attack,yaw:0})
 send(true);advance(200);send();advance(200)
 const state=send(),beam=state.repulsors.beams[0]
 assert.ok(beam.tz<z-house.d)
 assert.equal(player(state,b.id).hp,maxHealth)
})

test('repulsor aims from the palm to the selected 3D point and locks height without Q',async()=>{
 const {createRepulsors}=await import('../game/repulsor.mjs')
 const source={id:'a',token:'a',x:60,y:7,z:60,yaw:Math.PI/2,stars:{repulsor:0},car:-1,sitting:-1,dodgeEnd:0,repulsorReady:0,repulsorAim:[60,1,69]}
 const target={id:'b',token:'b',x:60,y:0,z:69,car:-1,sitting:-1,dodgeEnd:0}
 const hits=[],players=new Map([[source.token,source],[target.token,target]])
 const rays=createRepulsors(players,[],(_from,to,damage)=>hits.push([to.id,damage]))
 rays.trigger(source,0,true,false)
 const horizontal=rays.snapshot(0).bolts[0]
 assert.equal(horizontal.uy,0)
 for(let time=10;time<=800;time+=10)rays.tick(time,.01)
 assert.deepEqual(hits,[])
 source.repulsorPitch=true
 rays.trigger(source,800,true,false)
 const down=rays.snapshot(800).bolts[0]
 assert.ok(down.uy<0&&down.uz>0)
 for(let time=810;time<=1100;time+=10)rays.tick(time,.01)
 assert.deepEqual(hits,[['b',25]])
 source.stars.repulsor=1;source.weapon='repulsor';source.repulsorHeld=true;source.repulsorPressAt=null
 rays.trigger(source,1600,true,false)
 for(let time=1610;time<=2050;time+=10){source.seen=time;rays.tick(time,.01)}
 const beam=rays.snapshot(2050).beams[0]
 assert.ok(beam.ty<beam.y)
 assert.deepEqual(hits,[['b',25],['b',5]])
 rays.trigger(source,2050,false,true)
 Object.assign(source,{y:0,repulsorHeld:false,repulsorAim:[60,7.82,69],stars:{repulsor:0}})
 target.y=7
 rays.trigger(source,4050,true,false)
 assert.ok(rays.snapshot(4050).bolts[0].uy>0)
 for(let time=4060;time<=4350;time+=10)rays.tick(time,.01)
 assert.deepEqual(hits,[['b',25],['b',5],['b',25]])
})

test('rifle fires single shots without ammo, respects cooldown and is blocked by walls',async()=>{
 const {houses,house}=await import('../shared/world.mjs')
 const {room,advance,connect}=scenario(),a=connect('소총수',{owned:['rifle']}),b=connect('표적')
 room._place(a.token,60,60);room._place(b.token,60,68)
 const fire=()=>a.send({weapon:'rifle',attack:true})
 const shot=fire(),rule=weapons.rifle
 assert.equal(shot.repulsors.shots.length,1)
 assert.equal(player(shot,b.id).hp,maxHealth-rule.damage[0])
 assert.equal(player(shot,a.id).rifleLeft,rule.recover)
 advance(100)
 assert.equal(player(fire(),b.id).hp,maxHealth-rule.damage[0])
 const unowned=b.send({weapon:'rifle',attack:true})
 assert.equal(player(unowned,b.id).weapon,'fist')
 assert.equal(unowned.repulsors.shots.length,1)
 advance(rule.recover)
 assert.equal(player(fire(),b.id).hp,maxHealth-2*rule.damage[0])

 const [x,z]=houses[0]
 room._place(a.token,x,z-house.d-1);room._place(b.token,x,z)
 advance(rule.recover)
 const blocked=fire()
 assert.equal(blocked.repulsors.shots[0].impact,true)
 assert.ok(blocked.repulsors.shots[0].tz<z-house.d)
 assert.equal(player(blocked,b.id).hp,maxHealth-2*rule.damage[0])
})

test('bow: hold to draw (1 s at 0★, 0.5 s at 1★), let go fully drawn to loose a 32-damage arrow',async()=>{
 const {bow}=await import('../shared/weapons.mjs')
 const {room,advance,connect}=scenario(),a=connect('궁수',{owned:['bow']}),c=connect('명궁',{owned:['bow'],stars:{bow:1}}),b=connect('과녁')
 room._place(a.token,60,60);room._place(b.token,60,68);room._place(c.token,52,68)
 const hold=(who,ms)=>{advance(60);who.send({weapon:'bow',beamHeld:true,rayAim:[60,.9,68]});for(let t=0;t<ms;t+=50)advance(50);return who.send({weapon:'bow',beamHeld:false,rayAim:[60,.9,68]})}
 // Let go too early: the bow lowers, nothing flies.
 let frame=hold(a,600)
 assert.equal(frame.repulsors.darts.length,0)
 // Fully drawn: the arrow flies and hits.
 frame=hold(a,1000)
 assert.equal(frame.repulsors.darts.length,1)
 for(let t=0;t<600;t+=50)advance(50)
 frame=a.send({weapon:'bow'})
 assert.equal(player(frame,b.id).hp,maxHealth-32)
 assert.equal(frame.repulsors.darts.length,0)
 // While drawing the others see how far the string is back.
 advance(60);a.send({weapon:'bow',beamHeld:true,rayAim:[60,.9,68]});advance(500)
 assert.ok(Math.abs(player(a.send({weapon:'bow',beamHeld:true,rayAim:[60,.9,68]}),a.id).bowDraw-.5)<.08)
 advance(60);a.send({weapon:'bow',beamHeld:false})
 // 1★ draws in 750 ms.
 advance(60);frame=c.send({weapon:'bow',beamHeld:true,rayAim:[60,.9,68]});for(let t=0;t<750;t+=50)advance(50)
 frame=c.send({weapon:'bow',beamHeld:false,rayAim:[60,.9,68]})
 assert.equal(frame.repulsors.darts.length,1)
 for(let t=0;t<600;t+=50)advance(50)
 assert.equal(player(c.send({weapon:'bow'}),b.id).hp,maxHealth-64)
 assert.equal(bow.draw[0],1000);assert.deepEqual(bow.draw,[1000,750,500])
})

test('rifle tracer and damage follow the cursor even when the body faces another direction',()=>{
 const {room,connect}=scenario(),a=connect('소총수',{owned:['rifle']}),b=connect('커서 표적'),c=connect('정면 표적')
 room._place(a.token,60,60);room._place(b.token,66,68);room._place(c.token,60,65)
 const frame=a.send({weapon:'rifle',attack:true,yaw:0,rayAim:[66,.77,68]})
 assert.equal(player(frame,b.id).hp,maxHealth-weapons.rifle.damage[0])
 assert.equal(player(frame,c.id).hp,maxHealth)
 const shot=frame.repulsors.shots[0]
 assert.ok(Math.abs((shot.tx-shot.x)*(68-shot.z)-(shot.tz-shot.z)*(66-shot.x))<1e-8)
 assert.ok(Math.hypot(shot.x-60,shot.z-60)>.85)
})

test('starter accounts cannot equip or use unowned weapons, tools, clothing or skills',()=>{
 const {room,connect}=scenario(),a=connect('기본')
 room._place(a.token,60,60)
 const state=a.send({weapon:'roller',tool:'hook',toolUse:true,clothing:{hat:'ironHelmet',top:'ironSuit'},cast:'lightning',tx:60,tz:62})
 const p=player(state,a.id)
 assert.equal(p.weapon,'fist');assert.deepEqual(p.clothing,{hat:null,top:null,face:null,neck:null})
 assert.equal(p.maxHp,maxHealth);assert.equal(p.casts,0);assert.deepEqual(state.hooks,[])
})

test('shop: the merchant sells a wooden hammer for 500G only at the counter; the gacha sells nothing yet',async()=>{
 const {shops}=await import('../shared/shops.mjs')
 const bought=[];let balance=600
 const {room,advance,connect}=scenario({onBuy:async(uid,good)=>{bought.push([uid,good]);if(balance<500)return null;balance-=500;return String(balance)}})
 const a=connect('손님',{uid:'a',gold:'600',owned:['fist']}),guest=connect()
 const mart=shops.find(s=>s.kind==='mart'),gacha=shops.find(s=>s.kind==='gacha')
 const counter=s=>[s.x-s.counter.x,s.z-s.counter.z+1]
 const buy=async who=>{advance(800);who.send({buy:'hammer'});await settle();advance(50);return who.send()}
 room._place(a.token,mart.x,mart.z+mart.d+3)
 let frame=await buy(a)
 assert.equal(bought.length,0,'not from outside');assert.equal(frame.trade.ok,false)
 room._place(a.token,...counter(mart))
 frame=await buy(a)
 assert.deepEqual(bought,[['a','hammer']]);assert.equal(frame.gold,'100');assert.equal(frame.trade.ok,true)
 advance(50);frame=a.send({weapon:'hammer'})
 assert.equal(player(frame,a.id).weapon,'hammer','owned right away');assert.equal(player(frame,a.id).grants,1)
 frame=await buy(a)
 assert.equal(frame.trade.ok,false);assert.match(frame.trade.text,/모자라/);assert.equal(frame.gold,'100')
 room._place(a.token,...counter(gacha))
 frame=await buy(a)
 assert.equal(bought.length,2,'the gacha counter sells no hammers');assert.equal(frame.trade.ok,false)
 room._place(guest.token,...counter(mart))
 frame=await buy(guest)
 assert.equal(bought.length,2);assert.match(frame.trade.text,/계정/)
})

test('admin /rv car removes the car you sit in or the one right beside you; /time sets the clock for everyone',async()=>{
 const wall=5_000_000
 const {room,advance,connect}=scenario({clock:()=>wall})
 const admin=connect('관리자',{uid:'boss',admin:true}),b=connect()
 room._place(admin.token,0,60);room._place(b.token,-30,60)
 advance(50)
 const say=async text=>{advance(700);admin.send({chat:text});await settle();advance(50);return texts(admin.send())}
 const frame=()=>{advance(50);return admin.send()},count=()=>frame().cars.length
 const before=count()
 assert.ok((await say('/rv car')).some(t=>t.includes('없앨 차가 없어요')),'nothing close enough')
 assert.ok((await say('/summon 차')).some(t=>t.includes('소환')))
 let car=frame().cars.at(-1);assert.equal(count(),before+1)
 room._place(admin.token,car.x+2.8,car.z)
 assert.ok((await say('/rv car')).some(t=>t.includes('없앴어요')))
 assert.equal(count(),before,'the car is gone for everyone');advance(50);assert.ok(!b.send().cars.some(c=>c.id===car.id))
 assert.ok((await say('/summon 차')).some(t=>t.includes('소환')))
 car=frame().cars.at(-1);assert.equal(count(),before+1)
 room._place(admin.token,car.x,car.z);advance(50)
 assert.equal(player(admin.send({interact:true,board:true,interactId:1}),admin.id).car,car.id)
 assert.ok((await say('/rv car')).some(t=>t.includes('없앴어요')))
 const seated=player(frame(),admin.id);assert.equal(seated.car,-1,'set down beside it');assert.equal(count(),before)
 await say('/time 밤')
 advance(50);const night=b.send()
 assert.ok(Math.abs(night.day-22/24)<.001,String(night.day))
 assert.ok(texts(night).some(t=>t.includes('22시')),'everyone is told')
 assert.ok((await say('/time 25')).some(t=>t.includes('쓰는 법')))
})

test('허수아비: an admin plants one; hits add up below it (it never moves or falls) and reset after 10 s',()=>{
 const {room,advance,connect}=scenario()
 const admin=connect('관리자',{uid:'boss',admin:true,owned:['fist','katana']})
 room._place(admin.token,30,30)
 advance(50);let frame=admin.send({chat:'/허수아비'})
 const dummy=frame.players.find(p=>p.npc==='dummy')
 assert.ok(dummy,'planted')
 assert.equal(dummy.name,'허수아비')
 assert.ok(Math.abs(dummy.x-30)<.01&&dummy.z>31.5,'in front of the admin')
 const spot=[dummy.x,dummy.z]
 // Punch it a few times (walk up to it first).
 room._place(admin.token,dummy.x,dummy.z-1)
 for(let i=0;i<4;i++){advance(700);frame=admin.send({attack:true})}
 advance(700);frame=admin.send()
 const hit=player(frame,dummy.id)
 assert.ok(hit.dealt>0,'damage adds up: '+hit.dealt)
 assert.equal(hit.hp,hit.maxHp)
 assert.deepEqual([hit.x,hit.z],spot,'does not budge')
 assert.ok(hit.bonks>0,'the torso reacts to damage')
 advance(50);admin.send({attack:true,weapon:'katana'});advance(100)
 frame=admin.send({weapon:'katana'})
 const swordHit=player(frame,dummy.id)
 assert.equal(swordHit.bonks,hit.bonks+1,'a zero-knockback hit still moves the torso')
 assert.deepEqual([swordHit.x,swordHit.z],spot)
 assert.equal(frame.bladeHits.at(-1).color,0xcba976)
 // Ten seconds of peace: back to 0.
 for(let i=0;i<22;i++){advance(500);frame=admin.send()}
 assert.equal(player(frame,dummy.id).dealt,0)
 advance(50);frame=admin.send({chat:'/허수아비 치우기'})
 advance(50);frame=admin.send()
 assert.equal(frame.players.some(p=>p.npc==='dummy'),false)
 // Not for everyone.
 const guest=connect()
 advance(50);guest.send({chat:'/허수아비'});advance(50)
 assert.equal(guest.send().players.some(p=>p.npc==='dummy'),false)
})

test('an admin can spawn, remove the nearest citizen bot, or clear summoned bots',()=>{
 const {room,advance,connect}=scenario({citizens:1})
 const admin=connect('관리자',{uid:'boss',admin:true}),guest=connect()
 const bots=frame=>frame.players.filter(p=>p.npc==='citizen')
 const initial=guest.send({chat:'/시민봇 소환'})
 assert.equal(bots(initial).length,1)
 assert.ok(texts(initial).some(t=>t.includes('관리자만')))
 const original=bots(initial)[0]
 const command=(chat,x,z)=>{advance(700);room._place(admin.token,x,z);return admin.send({chat})}
 const first=command('/시민봇 소환',60,60)
 const summoned=bots(first).find(p=>p.id!==original.id)
 assert.ok(summoned&&summoned.x===60&&summoned.z>62)
 assert.ok(texts(first).some(t=>t.includes('소환했어요')))
 assert.deepEqual(bots(command('/시민봇 제거',60,60)).map(p=>p.id),[original.id])
 assert.equal(bots(command('/citizen spawn',60,60)).length,2)
 assert.equal(bots(command('/시민봇 소환',60,62)).length,3)
 assert.equal(bots(command('/시민봇 제거',90,90)).length,3)
 const cleared=command('/시민봇 모두치우기',60,60)
 assert.deepEqual(bots(cleared).map(p=>p.id),[original.id])
 assert.ok(texts(cleared).some(t=>t.includes('2명을 치웠어요')))
})

test('경찰봉은 2.8m까지 닿고 시민봇은 연타 중에도 정면을 본 뒤 반격한다',async()=>{
 const {botMind,think,provoke}=await import('../game/bots.mjs')
 const bot={npc:'citizen',x:0,z:5,y:0,yaw:Math.PI,attack:0,mind:botMind(0,5)}
 const target={x:0,z:7.7,y:0}
 provoke(bot,target,0)
 provoke(bot,target,250)
 assert.equal(bot.mind.swingReady,300)
 const step=time=>think(bot,()=>true,time,.01,[])
 assert.equal(step(300),false,'등진 채 휘두르지 않는다')
 bot.yaw=0
 target.y=3.8
 assert.equal(step(310),false,'다른 층')
 target.y=0
 target.z=7.9
 assert.equal(step(320),false,'사거리 밖')
 target.z=7.7
 assert.equal(step(330),true)
 assert.ok(bot.moveZ>0,'도망가는 상대에게 계속 접근')
 for(const distance of [2.7,2.9]){
  const {room,connect,advance}=scenario()
  const a=connect('가',{weapon:'baton',owned:['fist','baton']}),b=connect()
  room._place(a.token,0,5,0);room._place(b.token,0,5+distance,0)
  a.send({weapon:'baton',attack:true})
  advance(weapons.baton.windup+20)
  assert.equal(room._find(b.id).hp,maxHealth-(distance<=2.8?weapons.baton.damage[0]:0))
 }
})

test('시민봇 strolls the roads, chats on E, and chases down whoever hits it with its baton',()=>{
 const {room,advance,connect}=scenario({citizens:1})
 const a=connect('철수')
 let frame=a.send()
 const start=frame.players.find(p=>p.npc==='citizen')
 assert.ok(start,'one 시민봇 in the plaza')
 assert.equal(start.name,'시민봇')
 assert.equal(start.hp,200)
 // It sometimes stops a few seconds to look around, so give it up to 8 s to set off.
 let bot=start
 for(let i=0;i<80&&Math.hypot(bot.x-start.x,bot.z-start.z)<=1;i++){advance(100);frame=a.send();bot=player(frame,start.id)}
 assert.ok(Math.hypot(bot.x-start.x,bot.z-start.z)>1,'it walks about')
 // Beside it, E: it answers (to you).
 room._place(a.token,bot.x+1.2,bot.z)
 advance(50);frame=a.send({interact:true,interactId:1,useYaw:-Math.PI/2})
 advance(50);frame=a.send()
 assert.ok(frame.chat.some(m=>m.by===start.id&&m.from==='시민봇'),'it talks back')
 // Hit it: it gets angry and comes after you with the baton (20 a hit).
 bot=player(frame,start.id)
 room._place(a.token,bot.x+1,bot.z)
 advance(50);frame=a.send({attack:true,yaw:-Math.PI/2})
 advance(400);frame=a.send()
 assert.ok(player(frame,start.id).hp<200,'hit')
 assert.equal(player(frame,start.id).angry,true)
 const full=player(frame,a.id).hp
 for(let i=0;i<40&&player(frame,a.id).hp===full;i++){advance(100);frame=a.send()}
 assert.equal(player(frame,a.id).hp,full-22,'the baton lands')
 // Out of sight (far away): it calms down.
 room._place(a.token,bot.x+60,bot.z+40)
 for(let i=0;i<5;i++){advance(100);frame=a.send()}
 assert.equal(player(frame,start.id).angry,false)
 // Not counted as a player for the plaza's capacity.
 assert.ok(frame.players.length===2)
})

test('욘두 화살 is steered to the spot under the cursor while right-click is held: harmless, even during the cooldown',()=>{
 const {room,advance,connect}=scenario(),a=connect(undefined,{gear:['arrow']}),b=connect()
 room._place(a.token,60,60);room._place(b.token,60,70)
 const step=(command={})=>{advance(50);b.send();return a.send({tool:'arrow',...command})}
 let frame=step();frame=step()
 assert.equal(frame.arrows[0].mode,'rest')
 // Held through b and on to a spot beyond: it flies there and hovers, and b is not hurt.
 for(let i=0;i<40;i++)frame=step({arrowSteer:[60,1.3,i<10?70:80]})
 const arrow=frame.arrows[0]
 assert.equal(arrow.mode,'steer')
 assert.ok(Math.hypot(arrow.x-60,arrow.z-80)<2.5,`at the spot (${arrow.x.toFixed(1)}, ${arrow.z.toFixed(1)})`)
 assert.equal(player(frame,b.id).hp,player(frame,b.id).maxHp)
 // Too far a spot is pulled back within reach.
 for(let i=0;i<40;i++)frame=step({arrowSteer:[60,1.3,300]})
 assert.ok(frame.arrows[0].z<60+41)
 // Let go: it comes home and rides along again.
 for(let i=0;i<120&&frame.arrows[0].mode!=='rest';i++)frame=step()
 assert.equal(frame.arrows[0].mode,'rest')
 // During the cooldown (after a hit) it can still be steered.
 frame=step({toolUse:true,arrowTarget:b.id})
 for(let i=0;i<80&&frame.arrows[0].target;i++)frame=step()
 assert.ok(player(frame,a.id).arrowLeft>10000)
 frame=step({arrowSteer:[70,1.3,60]})
 assert.equal(frame.arrows[0].mode,'steer')
})

test('욘두 화살 falls behind a duck who speeds off, then catches up and stops with them',async()=>{
 const {arrowFollow,arrowRest}=await import('../shared/arrow.mjs')
 const dt=.033,a={...arrowRest(0,0,0,0,0),vx:0,vy:0,vz:0}
 let z=0,v=0,most=0
 const ride=(speedAt,ticks)=>{for(let i=0;i<ticks;i++){v=speedAt(v);z+=v*dt;const r=arrowRest(0,0,z,0,0);arrowFollow(a,r.x,r.y,r.z,0,0,v,dt);most=Math.max(most,r.z-a.z+v*dt)}}
 ride(()=>5,45)
 assert.ok(most<.5,'keeps up at walking pace')
 ride(s=>Math.min(27,s+24*(1-.45*s/27)*dt),45)
 assert.ok(most>3,'falls behind when the bike pulls away: '+most.toFixed(2))
 ride(()=>27,60)
 assert.ok(Math.abs(arrowRest(0,0,z,0,0).z-a.z+v*dt)<.6,'caught up')
 ride(s=>Math.max(0,s-34*dt),60)
 assert.ok(Math.abs(arrowRest(0,0,z,0,0).z-a.z)<.6,'stopped with the duck')
})

test('욘두 화살 floats beside its owner, homes in on the clicked duck for 40, and cools down 15 s',()=>{
 const {room,advance,connect}=scenario(),a=connect(undefined,{gear:['arrow']}),b=connect(),c=connect(),far=connect()
 room._place(a.token,60,60);room._place(b.token,60,70);room._place(c.token,72,60);room._place(far.token,60,130)
 const step=(command={})=>{advance(50);b.send();c.send();far.send();return a.send({tool:'arrow',...command})}
 let frame=step();frame=step()
 assert.equal(frame.arrows.length,1)
 assert.equal(frame.arrows[0].id,a.id)
 assert.equal(frame.arrows[0].target,'')
 // Too far away: it stays home.
 frame=step({toolUse:true,arrowTarget:far.id})
 assert.equal(frame.arrows[0].target,'')
 // Sent after b, then switched to c before it lands: only c is hit.
 frame=step({toolUse:true,arrowTarget:b.id})
 assert.equal(frame.arrows[0].target,b.id)
 frame=step();frame=step({toolUse:true,arrowTarget:c.id})
 assert.equal(frame.arrows[0].target,c.id)
 const full=player(frame,c.id).hp
 for(let i=0;i<80&&player(frame,c.id).hp===full;i++)frame=step()
 assert.equal(player(frame,c.id).hp,full-40)
 assert.equal(player(frame,b.id).hp,player(frame,b.id).maxHp)
 assert.equal(frame.arrows[0].target,'')
 assert.ok(player(frame,a.id).arrowLeft>14000)
 // During the cooldown it cannot be sent.
 frame=step({toolUse:true,arrowTarget:b.id})
 assert.equal(frame.arrows[0].target,'')
 // After the cooldown: sent, then taken off the chase by steering it.
 for(let i=0;i<310;i++)frame=step()
 assert.equal(player(frame,a.id).arrowLeft,0)
 frame=step({toolUse:true,arrowTarget:b.id})
 assert.equal(frame.arrows[0].target,b.id)
 frame=step({arrowSteer:[60,1.3,60]})
 assert.equal(frame.arrows[0].target,'')
 // Putting the tool away removes the arrow.
 advance(50);assert.equal(a.send({tool:''}).arrows.length,1,'gone on the next tick');advance(50);assert.equal(a.send({tool:''}).arrows.length,0)
})

test('on foot the server walks on with the last stick for footTrust (a slow laptop sending late is not pulled back), then stops',async()=>{
 const {footTrust}=await import('../shared/world.mjs')
 const {room,advance,connect}=scenario(),a=connect()
 room._place(a.token,150,90);const from=player(a.send({x:1}),a.id).x
 // No more input: it keeps walking with the last stick…
 advance(footTrust-100);const mid=room._find(a.id).x
 assert.ok(Math.abs(mid-from-walkSpeed*(footTrust-100)/1000)<.3,String(mid-from))
 // …and stops once that much time has passed without any.
 advance(300);const end=room._find(a.id).x;advance(500)
 assert.ok(end-from<walkSpeed*(footTrust+50)/1000+.2,String(end-from));assert.equal(room._find(a.id).x,end,'stopped')
})

test('walking or running on a road is 25% faster than on the grass beside it',()=>{
 const {room,advance,connect}=scenario(),a=connect()
 const step=(x,z,run)=>{room._place(a.token,x,z);const from=player(a.send({x:1,run}),a.id).x;advance(100);return player(a.send({x:1,run}),a.id).x-from}
 assert.ok(Math.abs(step(150,90,false)-walkSpeed*.1)<.001)
 advance(50)
 assert.ok(Math.abs(step(169,-40,false)-walkSpeed*1.25*.1)<.001)
 advance(50)
 assert.ok(Math.abs(step(169,-40,true)-runSpeed*1.25*.1)<.001)
})

test('F also gets out of a vehicle, and only its driver switches the high beams',async()=>{
 const {carSpawns}=await import('../shared/cars.mjs')
 const {room,advance,connect}=scenario(),a=connect(),b=connect(),{x,z}=carSpawns[0]
 room._place(a.token,x,z);room._place(b.token,x,z)
 assert.equal(player(a.send({interact:true,board:true,interactId:1}),a.id).seat,0)
 assert.equal(player(b.send({interact:true,board:true,interactId:1}),b.id).seat,1)
 advance(50)
 assert.notEqual(b.send({highBeam:true}).cars.find(c=>c.id===0).highBeam,true)
 assert.equal(a.send({highBeam:true}).cars.find(c=>c.id===0).highBeam,true)
 advance(600)
 const out=player(a.send({interact:true,board:true,interactId:2}),a.id)
 assert.equal(out.car,-1)
})

test('a marshmallow from the tub puts the weapon away, toasts only over a lit fire and comes back as the weapon when eaten',async()=>{
 const {campfires}=await import('../shared/plaza-interactions.mjs')
 const {marshmallowBoxes}=await import('../shared/world.mjs')
 const {roastTime}=await import('../shared/marshmallow.mjs')
 const {room,advance,connect}=scenario(),a=connect()
 const tub=marshmallowBoxes[0],fire=campfires[0]
 room._place(a.token,tub.x+.9,tub.z+.9)
 let me=player(a.send({interact:true,interactId:1,weapon:'hammer'}),a.id)
 assert.equal(me.snack,0)
 advance(50)
 me=player(a.send({weapon:'hammer',attack:true}),a.id)
 assert.equal(me.weapon,'fist');assert.equal(me.attack,0)
 // Held up away from a fire (or over an unlit one): nothing happens.
 room._place(a.token,fire.x+2,fire.z)
 for(let i=0;i<10;i++){advance(100);me=player(a.send({roast:true}),a.id)}
 assert.equal(me.snack,0)
 advance(300)
 assert.deepEqual(a.send({interact:true,interactId:2}).fires,[true,false])
 for(let i=0;i<30;i++){advance(100);me=player(a.send({roast:true}),a.id)}
 assert.ok(Math.abs(me.snack-3/roastTime)<.03,String(me.snack))
 advance(50)
 me=player(a.send({eat:true,weapon:'hammer'}),a.id)
 assert.equal(me.snack,null);assert.equal(me.eats,1);assert.ok(me.ate>.2)
 advance(50)
 assert.equal(player(a.send({weapon:'hammer'}),a.id).weapon,'hammer')
})

test('marshmallows turn golden while the player stays seated by the campfire',async()=>{
 const {campfires,seats}=await import('../shared/plaza-interactions.mjs')
 const {marshmallowBoxes}=await import('../shared/world.mjs')
 const {roastStage}=await import('../shared/marshmallow.mjs')
 for(const [index,fire] of campfires.entries()){
  const {room,advance,connect}=scenario(),a=connect(),tub=marshmallowBoxes[index]
  const bench=seats.findIndex(s=>s.kind==='bench'&&Math.hypot(s.x-fire.x,s.z-fire.z)<4)
  assert.ok(bench>=0)
  room._place(a.token,tub.x+.9,tub.z+.9)
  assert.equal(player(a.send({interact:true}),a.id).snack,0)
  advance(350);room._place(a.token,fire.x+1.8,fire.z)
  assert.equal(a.send({interact:true}).fires[index],true)
  advance(350);room._place(a.token,seats[bench].x,seats[bench].z,seats[bench].y)
  assert.equal(player(a.send({interact:true}),a.id).sitting,bench)
  let me
  for(let i=0;i<50;i++){advance(100);me=player(a.send({roast:true}),a.id)}
  assert.equal(me.sitting,bench)
  assert.equal(roastStage(me.snack),'golden')
 }
})

test('코코아 할머니 hands a cup to whoever says yes next to her; two sips heal 30 each, E drops a cup or a marshmallow',async()=>{
 const {grandma,cocoaHeal,dropLife}=await import('../shared/cocoa.mjs')
 const {marshmallowBoxes}=await import('../shared/world.mjs')
 const {room,advance,connect}=scenario({grandmaNpc:true}),a=connect()
 let frame=a.send(),granny=frame.players.find(p=>p.npc==='grandma')
 assert.equal(granny.name,grandma.name);assert.equal(granny.hp,maxHealth)
 // Too far: no cup.
 advance(50);assert.equal(player(a.send({cocoa:true}),a.id).cocoa,0)
 room._place(a.token,grandma.x-1.5,grandma.z)
 advance(50);let me=player(a.send({cocoa:true,weapon:'hammer'}),a.id)
 assert.equal(me.cocoa,2)
 // Hurt a bit, then sip twice.
 Object.assign(room._find(a.id),{hp:maxHealth-80,hitAt:0})
 advance(50);me=player(a.send({eat:true,attack:true,weapon:'hammer'}),a.id)
 assert.equal(me.cocoa,1);assert.equal(me.hp,maxHealth-80+cocoaHeal);assert.equal(me.attack,0);assert.equal(me.weapon,'fist')
 advance(50);me=player(a.send({eat:true}),a.id);assert.equal(me.cocoa,1,'one sip at a time')
 advance(1300);me=player(a.send({eat:true}),a.id);assert.equal(me.cocoa,0);assert.equal(me.sips,2)
 // A fresh cup dropped with E lies on the ground, then is gone.
 advance(50);a.send({cocoa:true});advance(50)
 frame=a.send({interact:true,interactId:1});me=player(frame,a.id)
 assert.equal(me.cocoa,0);assert.equal(frame.drops.length,1);assert.equal(frame.drops[0].kind,'cocoa')
 // A marshmallow drops the same way.
 const tub=marshmallowBoxes[0];room._place(a.token,tub.x+.9,tub.z+.9)
 advance(350);a.send({interact:true,interactId:2})
 advance(350);frame=a.send({interact:true,interactId:3})
 assert.equal(player(frame,a.id).snack,null);assert.deepEqual(frame.drops.map(d=>d.kind),['cocoa','marshmallow'])
 for(let t=0;t<dropLife;t+=500){advance(500);a.send()}
 advance(50);assert.equal(a.send().drops.length,0)
})

test('코코아 할머니 heals 30 a second and walks back to her spot after being knocked away',async()=>{
 const {grandma}=await import('../shared/cocoa.mjs')
 const {room,advance,connect}=scenario({grandmaNpc:true}),a=connect()
 const id=a.send().players.find(p=>p.npc==='grandma').id
 Object.assign(room._find(id),{hp:maxHealth-150,knockX:20,knockZ:0})
 advance(50);let granny=player(a.send(),id)
 assert.ok(granny.x>grandma.x+.5,'pushed away');assert.ok(granny.hp<maxHealth-140)
 for(let i=0;i<8;i++){advance(1000);a.send()}
 advance(50);granny=player(a.send(),id)
 assert.ok(Math.hypot(granny.x-grandma.x,granny.z-grandma.z)<.4,'back home');assert.equal(granny.hp,maxHealth)
})

test('occupied swings wait for input and gain or lose speed with the rider’s timing',async()=>{
 const {seats,firstRideSeat}=await import('../shared/plaza-interactions.mjs')
 const {room,advance,connect}=scenario(),a=connect()
 const swing=seats[firstRideSeat]
 let frame=a.send()
 assert.deepEqual(frame.rides.swings,[0,0])
 room._place(a.token,swing.x,swing.z+1.3)
 advance(50)
 frame=a.send({interact:true,interactId:1})
 assert.equal(player(frame,a.id).sitting,firstRideSeat)
 advance(200);frame=a.send({gas:1})
 assert.equal(frame.rides.swings[0],0)
 advance(180);frame=a.send({gas:-1})
 const before=frame.rides.swingRates[0]
 assert.ok(before>0)
 advance(100);frame=a.send()
 assert.ok(frame.rides.swingRates[0]<before)
 assert.equal(frame.rides.turn,0)
})

test('a rider can be pushed from behind, loop the swing and jump with its momentum',async()=>{
 const {seats,firstRideSeat,swingFrame,swingXs}=await import('../shared/plaza-interactions.mjs')
 const {room,advance,connect}=scenario(),rider=connect(),helper=connect()
 const x=swingXs[0],z=swingFrame.z
 room._place(rider.token,x,z+1.3)
 assert.equal(player(rider.send({interact:true}),rider.id).sitting,firstRideSeat)
 advance(50);room._place(helper.token,x,z+1.15)
 assert.equal(helper.send({interact:true,useYaw:Math.PI}).rides.swingRates[0],0)
 advance(300);room._place(helper.token,x,z-1.15)
 let frame=helper.send({interact:true,useYaw:0})
 assert.ok(frame.rides.swingRates[0]>.8)
 assert.equal(player(frame,rider.id).sitting,firstRideSeat)
 let rotation=0,angle=frame.rides.swings[0],launchedFrom
 for(let i=0;i<180;i++){
  advance(50)
  frame=rider.send({gas:Math.sign(frame.rides.swingRates[0])||1})
  const next=frame.rides.swings[0],rate=frame.rides.swingRates[0]
  rotation+=Math.atan2(Math.sin(next-angle),Math.cos(next-angle));angle=next
  if(Math.abs(rotation)>Math.PI*2&&Math.sin(angle)*rate>1&&Math.abs(Math.cos(angle)*rate)>1){
   launchedFrom={...seats[firstRideSeat]}
   break
  }
 }
 assert.ok(launchedFrom,'timed pumping completes a rotation and reaches a moving upswing')
 advance(50)
 const launched=player(rider.send({jump:true}),rider.id)
 assert.equal(launched.sitting,-1)
 assert.equal(launched.swingJump,true)
 assert.ok(launched.vy>4.2)
 assert.ok(Math.abs(launched.swingCarry)>1)
 advance(150)
 const air=player(rider.send(),rider.id)
 assert.ok(air.y>launched.y+.3)
 assert.ok((air.z-launched.z)*Math.sign(launched.swingCarry)>.15)
})

test('seesaw balances two riders and lifts each low end with Space',async()=>{
 const {seats}=await import('../shared/plaza-interactions.mjs')
 const {room,advance,connect}=scenario(),a=connect(),b=connect()
 const left=seats.findIndex(s=>s.kind==='seesaw'&&s.end===-1),right=left+1
 const board=(user,id)=>{const seat=seats[id];room._place(user.token,seat.x,seat.z+1.05);return user.send({interact:true,useYaw:Math.PI})}
 assert.equal(player(board(a,left),a.id).sitting,left)
 advance(1400)
 assert.ok(a.send().rides.tilt>.28)
 assert.equal(player(board(b,right),b.id).sitting,right)
 advance(1600)
 let frame=a.send({jump:true})
 assert.ok(Math.abs(frame.rides.tilt)<.018)
 advance(330);frame=b.send({jump:true})
 assert.ok(frame.rides.tilt<-.19)
 advance(420);frame=a.send()
 assert.ok(frame.rides.tilt>0)
})

test('roundabout torque scales with active pushers, rider mass and opposing input',async()=>{
 const {createPlayground,stepPlayground}=await import('../shared/playground-motion.mjs')
 const seat={kind:'spinner'},tau=2*Math.PI
 const simulate=(directions,seconds)=>{
  const physics=createPlayground(),controls=directions.map(steer=>({seat,steer,gas:0}))
  for(let i=0;i<seconds*100;i++)stepPlayground(physics,.01,controls)
  return physics.spinRate/tau
 }
 const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<.0001,actual+' vs '+expected)
 close(simulate([1],1),1.08)
 close(simulate([1],5),3)
 close(simulate([1,1,1],1),1.62)
 close(simulate([1,1,1],5),5)
 close(simulate([1,1,-1],1),.54)
 close(simulate([1,0,0],1),.54)
 close(simulate([1,-1],3),0)
 close(simulate([-1],5),-3)
})

test('letting go of a spinning roundabout flings the rider off along its edge',async()=>{
 const {seats,roundabout}=await import('../shared/plaza-interactions.mjs')
 const {room,advance,connect}=scenario(),rider=connect()
 const id=seats.findIndex(s=>s.kind==='spinner'),seat=seats[id]
 const out=Math.atan2(seat.z-roundabout.z,seat.x-roundabout.x)
 room._place(rider.token,roundabout.x+Math.cos(out)*2.3,roundabout.z+Math.sin(out)*2.3)
 const sat=player(rider.send({interact:true}),rider.id).sitting
 assert.equal(seats[sat]?.kind,'spinner')
 let frame
 for(let i=0;i<60;i++){advance(50);frame=rider.send({steer:1})}
 assert.ok(Math.abs(frame.rides.spinRate)>6)
 advance(50)
 const launched=player(rider.send({jump:true}),rider.id)
 assert.equal(launched.sitting,-1)
 assert.equal(launched.swingJump,true)
 // Moving along the tangent of the deck's edge where it let go, in the direction it turns.
 const phi=Math.atan2(launched.z-roundabout.z,launched.x-roundabout.x),sign=Math.sign(frame.rides.spinRate),tx=-Math.sin(phi)*sign,tz=Math.cos(phi)*sign
 const speed=Math.hypot(launched.swingCarryX??0,launched.swingCarry??0)
 assert.ok(speed>8,'speed '+speed)
 assert.ok(((launched.swingCarryX??0)*tx+(launched.swingCarry??0)*tz)/speed>.99)
 advance(200)
 const air=player(rider.send(),rider.id)
 assert.ok((air.x-launched.x)*tx+(air.z-launched.z)*tz>1)
})

test('a citizen routes around the fountain instead of walking into it',async()=>{
 const {botMind,think}=await import('../game/bots.mjs')
 const bot={x:5,y:0,z:0,yaw:0,mind:botMind(5,0),attack:0}
 const target={x:-5,y:0,z:0}
 bot.mind.chase=target
 let sideways=0
 for(let i=1;i<=260&&bot.x>-3.5;i++){
  think(bot,()=>true,i*20,.02,[])
  walkTerrain(bot,bot.moveX*(bot.running?8.5:5)*.02,bot.moveZ*(bot.running?8.5:5)*.02,.02,[])
  sideways=Math.max(sideways,Math.abs(bot.z))
  assert.ok(clearAt(bot.x,bot.z,[]))
 }
 assert.ok(sideways>2.35)
 assert.ok(bot.x<=-3.5)
})

test('a citizen bot line goes to the chat box of the one it talks to, and as a bubble to everyone else',()=>{
 const {room,advance,connect}=scenario({citizens:1})
 const a=connect('말 거는 사람'),b=connect('구경꾼')
 const bot=a.send().players.find(p=>p.npc==='citizen')
 advance(50);room._place(a.token,bot.x,bot.z-1.3)
 advance(50);a.send({interact:true,useYaw:0,yaw:0})
 advance(50)
 const line=a.send().chat?.find(m=>m.by===bot.id)??null
 const seen=b.send().chat.find(m=>m.by===bot.id)
 assert.ok(seen,'the bystander gets the line')
 assert.equal(seen.bubbleOnly,true)
 assert.ok(line===null||!line.bubbleOnly)
})

test('signing in with the same account elsewhere takes over and tells the old screen',()=>{
 const {room,advance,connect}=scenario()
 const first=connect('오리',{uid:'same'})
 advance(50)
 const second=connect('오리',{uid:'same'})
 advance(50)
 assert.deepEqual(room.input(first.token,{x:0,z:0,yaw:0,sequence:99}),{replaced:true})
 const frame=second.send()
 assert.equal(frame.players.filter(p=>!p.npc&&p.name==='오리').length,1)
 const guest=connect('손님')
 advance(50)
 assert.ok(guest.send().players.some(p=>p.id===second.id))
})

test('a citizen bot forgives one 미안 after being hit, never a second time, and returns a greeting',()=>{
 const {room,advance,connect}=scenario({citizens:1})
 const a=connect('장난꾸러기',{gear:[]})
 let frame=a.send()
 const bot=frame.players.find(p=>p.npc==='citizen')
 const angry=()=>{advance(50);return a.send().players.find(p=>p.id===bot.id).angry}
 const hit=()=>{advance(50);const b=a.send().players.find(p=>p.id===bot.id);room._place(a.token,b.x+1,b.z);advance(50);a.send({attack:true,yaw:-Math.PI/2});advance(400);a.send()}
 const emote=id=>{advance(700);return a.send({emote:id})}
 hit()
 assert.equal(angry(),true,'hitting the bot makes it chase')
 frame=emote('sorry')
 assert.equal(frame.players.find(p=>p.id===bot.id).angry,false,'forgiven once')
 advance(50)
 assert.ok(a.send().chat.some(m=>m.by===bot.id&&m.text.includes('괜찮')))
 advance(3000)
 hit()
 assert.equal(angry(),true)
 emote('sorry')
 assert.equal(angry(),true,'not forgiven twice')
})

test('a calm citizen bot bows back at a 인사',()=>{
 const {room,advance,connect}=scenario({citizens:1})
 const a=connect()
 const bot=a.send().players.find(p=>p.npc==='citizen')
 advance(50);room._place(a.token,bot.x+2,bot.z)
 advance(700)
 const before=a.send().players.find(p=>p.id===bot.id).emotes??0
 advance(700)
 const after=a.send({emote:'bow'}).players.find(p=>p.id===bot.id)
 assert.equal(after.emote,'bow')
 assert.equal(after.emotes,before+1)
})

test('버스: F at the door walks you in, E sits and stands, riders standing inside go along, F at the door gets out',async()=>{
 const {carSpawns,busDoorOutside,worldToBus,busInside}=await import('../shared/cars.mjs')
 const id=carSpawns.findIndex(c=>c.kind==='bus'),bus=carSpawns[id]
 const {room,advance,connect}=scenario(),a=connect(),b=connect()
 const door=busDoorOutside(bus)
 // E from outside does not get on the bus.
 room._place(a.token,door.x,door.z);room._place(b.token,door.x,door.z)
 advance(50);let me=player(a.send({interact:true}),a.id)
 assert.equal(me.car,-1);assert.equal(me.bus,-1)
 // F by the door: inside, standing on the bus floor.
 advance(500);me=player(a.send({interact:true,board:true}),a.id)
 assert.equal(me.bus,id);assert.equal(me.car,-1);assert.equal(me.y,busInside.floor)
 advance(500);assert.equal(player(b.send({interact:true,board:true}),b.id).bus,id)
 // a walks across to the aisle by the driver's seat and sits in it with E.
 for(let i=0;i<6;i++){advance(50);a.send({x:Math.cos(bus.yaw),z:-Math.sin(bus.yaw)})}
 for(let i=0;i<3;i++){advance(50);a.send({x:Math.sin(bus.yaw),z:Math.cos(bus.yaw)})}
 advance(500);me=player(a.send({interact:true}),a.id)
 assert.equal(me.car,id);assert.equal(me.seat,0);assert.equal(me.bus,-1)
 // b stays standing in the aisle while a drives: b keeps the same spot in the bus.
 advance(50);let frame=b.send(),them=player(frame,b.id),from={side:them.busSide,along:them.busAlong}
 for(let i=0;i<30;i++){advance(50);a.send({gas:1});frame=b.send()}
 const moved=frame.cars.find(c=>c.id===id)
 assert.ok(Math.hypot(moved.x-bus.x,moved.z-bus.z)>3,'the bus drove off')
 them=player(frame,b.id);const spot=worldToBus(moved,them.x,them.z)
 assert.equal(them.bus,id);assert.ok(Math.hypot(spot.side-from.side,spot.along-from.along)<.05,'carried along inside')
 // F does nothing in the driver's seat; E stands up into the aisle.
 advance(500);assert.equal(player(a.send({interact:true,board:true}),a.id).car,id)
 advance(500);me=player(a.send({interact:true}),a.id)
 assert.equal(me.car,-1);assert.equal(me.bus,id)
 // b, still by the door, gets out with F and lands outside beside the door.
 advance(500);them=player(b.send({interact:true,board:true}),b.id)
 assert.equal(them.bus,-1);assert.equal(them.y,0)
 assert.ok(Math.hypot(them.x-moved.x,them.z-moved.z)>2,'outside the bus')
})

test('camper: side-door boarding, shared lights, and two independently occupied beds travel with the driver',async()=>{
 const {carSpawns,busDoorOutside,busToWorld,busStandFrom,camperInside}=await import('../shared/cars.mjs')
 const id=carSpawns.findIndex(c=>c.kind==='camper'),camper=carSpawns[id]
 const {room,advance,connect}=scenario(),driver=connect(),guest=connect(),other=connect()
 const use={interact:true},board={interact:true,board:true},door=busDoorOutside(camper)
 for(const p of [driver,guest,other]){
  room._place(p.token,door.x,door.z);advance(100)
  const boarded=player(p.send(board),p.id)
  assert.equal(boarded.bus,id);assert.equal(boarded.y,camperInside.floor)
 }
 const walk=(p,x,z,ticks)=>{for(let i=0;i<ticks;i++){advance(50);p.send({x,z})}advance(50);return p.send()}
 walk(driver,1,0,5);walk(driver,0,1,6)
 advance(50);assert.equal(player(driver.send({...use,useYaw:Math.PI/2}),driver.id).seat,0)
 walk(guest,1,0,5);walk(guest,0,-1,11)
 advance(50);let frame=guest.send({...use,useYaw:-Math.PI/2})
 assert.equal(frame.cars[id].cabinLight,false)
 advance(50);assert.equal(driver.send().cars[id].cabinLight,false)
 walk(guest,0,-1,4)
 advance(500);assert.equal(player(guest.send({...use,useYaw:2.6}),guest.id).seat,5)
 walk(other,1,0,5);walk(other,0,-1,15)
 advance(50);frame=other.send({...use,useYaw:-2.6})
 assert.equal(player(frame,other.id).seat,6)
 assert.equal(player(frame,guest.id).seat,5)
 for(let i=0;i<19;i++){advance(50);driver.send({gas:1});frame=guest.send();other.send()}
 const moved=frame.cars[id],rider=player(frame,guest.id)
 assert.ok(moved.z>camper.z+3)
 assert.equal(rider.car,id);assert.equal(rider.seat,5)
 advance(50);frame=guest.send(use)
 const spot=busStandFrom(5,camper),standing=player(frame,guest.id),expected=busToWorld(frame.cars[id],spot.side,spot.along)
 assert.equal(standing.bus,id)
 assert.ok(Math.hypot(standing.x-expected.x,standing.z-expected.z)<.01)
 assert.equal(player(frame,other.id).seat,6)
})

test('camper: aiming left or right selects the corresponding front seat even when the camper is turned',async()=>{
 const {busSeatNear,camperTarget}=await import('../shared/cars.mjs')
 const camper={kind:'camper',x:12,z:10,yaw:1.1},empty=new Set()
 assert.equal(busSeatNear({side:0,along:2.71},empty,camper,camper.yaw+Math.PI/2),0)
 assert.equal(busSeatNear({side:0,along:2.71},empty,camper,camper.yaw-Math.PI/2),1)
 assert.equal(busSeatNear({side:0,along:2.71},new Set([1]),camper,camper.yaw-Math.PI/2),0)
 assert.equal(camperTarget(camper,{side:0,along:-2.01},empty,camper.yaw+2.6)?.seat,5)
 assert.equal(camperTarget(camper,{side:0,along:-2.01},empty,camper.yaw-2.6)?.seat,6)
})

test('3D view (rayPitch): the rifle shot climbs or drops toward the crosshair; without it the shot stays level',()=>{
 const {room,advance,connect}=scenario(),a=connect('소총수',{owned:['rifle']}),b=connect('표적')
 room._place(a.token,60,60);room._place(b.token,60,68)
 // Aiming high over the target's head: the climbing shot misses it.
 let frame=a.send({weapon:'rifle',attack:true,yaw:0,rayAim:[60,8,70],rayPitch:true})
 let shot=frame.repulsors.shots[0]
 assert.ok(shot.ty>shot.y+1,'the tracer climbs')
 assert.equal(player(frame,b.id).hp,maxHealth,'shot over the head')
 // The same aim point without the 3D view flies level and hits.
 advance(weapons.rifle.recover)
 frame=a.send({weapon:'rifle',attack:true,yaw:0,rayAim:[60,8,70]})
 assert.equal(player(frame,b.id).hp,maxHealth-weapons.rifle.damage[0])
 shot=frame.repulsors.shots.at(-1);assert.ok(Math.abs(shot.ty-shot.y)<1e-9)
 // Aiming at the target's body from the 3D view hits it.
 advance(weapons.rifle.recover)
 frame=a.send({weapon:'rifle',attack:true,yaw:0,rayAim:[60,.7,68],rayPitch:true})
 assert.equal(player(frame,b.id).hp,maxHealth-2*weapons.rifle.damage[0])
})

test('우는 아이 (027·028·079 마이그레이션): 잘 구운 마시멜로를 주면 대화창(멈춘 채 다음으로 진행) 뒤 7G, 반복 퀘스트',async()=>{
 const {normalizeNpc}=await import('../shared/npcs.mjs')
 const {readFileSync}=await import('node:fs')
 const sql=readFileSync(new URL('../../db/migrations/027_baton_crying_kid.sql',import.meta.url),'utf8')
 const seed=JSON.parse(sql.split('$npc$')[1])
 // 027's settings are what the admin program would save (repeat came later: off unless set)...
 assert.deepEqual(normalizeNpc(seed),{...seed,quest:{...seed.quest,repeat:false}},'the seeded settings are exactly what the admin program would save')
 // ...and 028 makes it a repeat quest.
 assert.equal(readFileSync(new URL('../../db/migrations/028_repeat_quests.sql',import.meta.url),'utf8').includes("jsonb_set(def,'{quest,repeat}','true')"),true)
 const prices=readFileSync(new URL('../../db/migrations/079_ore_marshmallow_prices.sql',import.meta.url),'utf8')
 const reward=Number(prices.match(/jsonb_set\(def,'\{quest,reward\}','(\d+)'/)?.[1])
 const def=normalizeNpc({...seed,quest:{...seed.quest,repeat:true,reward}})
 const finished=[]
 const {room,advance,connect}=scenario({onQuest:{start:async()=>{},finish:async(uid,id,reward,repeat)=>{finished.push([uid,id,reward,repeat]);return String(1000+reward*finished.length)}}})
 room.setNpcs([{id:7,def}])
 const a=connect('철수',{uid:'u1',gold:'1000'})
 const chat=[]
 let frame=a.send()
 let last=0
 const step=(input={})=>{frame=a.send({...input,seen:last});last=Math.max(last,...frame.chat.map(m=>m.id));for(const m of frame.chat)if(!seen.has(m.id)){seen.add(m.id);chat.push(m)};return frame}
 const seen=new Set()
 const kid=()=>frame.players.find(p=>p.name==='우는 아이')
 assert.equal(kid().size,.7);assert.equal(kid().pose,'crouchCry');assert.equal(kid().invincible,true)
 const me=room._find(a.id)
 room._place(a.token,def.x,def.z+1.2)
 let presses=0
 const talk=()=>{advance(800);step({interact:true,interactId:++presses,useYaw:Math.PI});advance(50);step()}
 // First E: it asks.
 talk()
 assert.ok(chat.some(m=>m.from==='우는 아이'&&m.text==='마시멜로가 계속 타요 ㅠㅠ'))
 assert.ok(chat.some(m=>m.system&&m.text.includes('[퀘스트] 타 버린 마시멜로')))
 // A burnt one is not it: it asks again, and you keep holding it (E beside an NPC does not drop it).
 me.snack=.95;talk()
 assert.equal(me.snack,.95)
 assert.equal(chat.filter(m=>m.text==='마시멜로가 계속 타요 ㅠㅠ').length,2)
 // A golden one: it takes it and a talk window opens (one line at a time, 다음 moves on), the
 // player standing still until the end, and the reward after the last line.
 const lines=()=>chat.filter(m=>!m.system).map(m=>m.from+': '+m.text)
 me.snack=.4;chat.length=0;talk()
 assert.equal(me.snack,null)
 assert.deepEqual(frame.dialog,{name:'우는 아이',me:false,text:'정말 맛있어요!',index:0,count:3})
 assert.deepEqual(lines(),['우는 아이: 정말 맛있어요!'])
 // Waiting does not move it on, and walking does nothing.
 const x=me.x
 for(let i=0;i<20;i++){advance(100);step({x:1,z:0})}
 assert.equal(me.x,x)
 assert.equal(frame.dialog.index,0)
 let next=0
 advance(50);step({dialogNext:++next})
 assert.deepEqual(frame.dialog,{name:'우는 아이',me:true,text:'맨입으로만?',index:1,count:3})
 // The same press sent again (every frame carries it) does not skip a line.
 advance(50);step({dialogNext:next})
 assert.equal(frame.dialog.index,1)
 advance(50);step({dialogNext:++next})
 assert.equal(frame.dialog.text,'네?')
 assert.deepEqual(lines(),['우는 아이: 정말 맛있어요!','철수: 맨입으로만?','우는 아이: 네?'])
 assert.deepEqual(finished,[])
 advance(50);step({dialogNext:++next})
 assert.equal(frame.dialog,null)
 for(let i=0;i<5;i++)await new Promise(done=>setImmediate(done))
 advance(50);step({dialogNext:next})
 assert.deepEqual(finished,[['u1',7,7,true]])
 assert.equal(frame.gold,'1007')
 // Free to walk again.
 for(let i=0;i<5;i++){advance(100);step({x:1,z:0,dialogNext:next})}
 assert.ok(me.x>x)
 advance(50);step({x:0,z:0,dialogNext:next}) // let go of the stick (the server keeps walking on the last one a moment)
 // A repeat quest: back by the kid, it asks again, and another golden one pays again.
 room._place(a.token,def.x,def.z+1.2)
 chat.length=0;talk()
 assert.ok(chat.some(m=>m.from==='우는 아이'&&m.text==='마시멜로가 계속 타요 ㅠㅠ'))
 me.snack=.45;talk()
 assert.equal(frame.dialog.index,0)
 for(let i=0;i<3;i++){advance(50);step({dialogNext:++next})}
 for(let i=0;i<5;i++)await new Promise(done=>setImmediate(done))
 advance(50);step({dialogNext:next})
 assert.equal(finished.length,2)
 assert.equal(frame.gold,'1014')
 // Left alone, a talk window closes by itself after a minute (and still pays).
 me.snack=.4;talk()
 assert.ok(frame.dialog)
 for(let i=0;i<62;i++){advance(1000);step({dialogNext:next})}
 assert.equal(frame.dialog,null)
 for(let i=0;i<5;i++)await new Promise(done=>setImmediate(done))
 assert.equal(finished.length,3)
})

test('선행 퀘스트 완료 뒤 다른 NPC의 추가 퀘스트가 열리고 골드와 장비를 지급한다',async()=>{
 const {normalizeNpc,questId,checkQuestChains}=await import('../shared/npcs.mjs')
 const q1={title:'첫 심부름',text:'우편을 전해 주세요.',goal:'talk',npc:2}
 const q2={slot:2,title:'다음 심부름',text:'안내로봇을 찾아가세요.',goal:'talk',npc:1,
  locked:'먼저 우편부터 전해 주세요.',requires:[1],reward:25,rewardItem:'straw'}
 const rows=[
  {id:1,def:normalizeNpc({name:'안내로봇',x:-60,z:-60,quest:q1})},
  {id:2,def:normalizeNpc({name:'우편여우',x:-70,z:-60,quests:[q2]})}
 ]
 checkQuestChains(rows)
 assert.throws(()=>checkQuestChains(rows.slice(1)),/선행 퀘스트가 없어요/)
 const cycle=structuredClone(rows)
 cycle[0].def.quest.requires=[questId(2,2)]
 assert.throws(()=>checkQuestChains(cycle),/순환 연결/)
 const finished=[]
 const {room,advance,connect}=scenario({onQuest:{start:async()=>{},finish:async(...args)=>{finished.push(args);return args[2]?'125':'100'}}})
 room.setNpcs(rows)
 const a=connect('철수',{uid:'u1',gold:'100'})
 const interact=(x,id)=>{
  room._place(a.token,x,-58.8)
  advance(850)
  return a.send({interact:true,interactId:id,useYaw:Math.PI})
 }
 assert.ok(interact(-70,1).chat.some(m=>m.text===q2.locked))
 assert.deepEqual(interact(-60,2).quests.map(q=>q.title),[q1.title])
 interact(-70,3)
 await new Promise(setImmediate)
 assert.deepEqual(interact(-70,4).quests.map(q=>[q.id,q.done]),[[1,true],[questId(2,2),false]])
 interact(-60,5)
 await new Promise(setImmediate)
 assert.deepEqual(finished,[['u1',1,0,false,undefined],['u1',questId(2,2),25,false,'straw']])
 advance(100)
 assert.equal(a.send().gold,'125')
})

test('관리자 NPC: 공격 NPC는 보이면 때리고, 무적은 안 다치고, 중립은 맞으면 반격하고, 퀘스트는 한 번만 보상',async()=>{
 const {normalizeNpc}=await import('../shared/npcs.mjs')
 const finished=[],dropped=[]
 const {room,advance,connect}=scenario({onQuest:{start:async()=>{},drop:async(uid,id)=>{dropped.push([uid,id])},finish:async(uid,id,reward)=>{finished.push([uid,id,reward]);return String(1000+reward)}}})
 room.setNpcs([
  {id:1,def:normalizeNpc({name:'경비곰',look:'bear-2',x:60,z:60,attitude:'hostile',weapon:'hammer',damage:20,sight:8})},
  {id:2,def:normalizeNpc({name:'안내로봇',look:'chief',x:-60,z:-60,attitude:'gentle',attackable:false,lines:['어서 와요!'],
   quest:{title:'편지',text:'우편여우에게 전해 줘',goal:'talk',npc:3,reward:300,done:'고마워요!'}})},
  {id:3,def:normalizeNpc({name:'우편여우',look:'fox-0',x:-70,z:-60,attitude:'neutral',weapon:'katana',lines:['편지 왔어요~']})},
  {id:4,def:normalizeNpc({name:'꺼둔봇',x:0,z:40,enabled:false})}
 ])
 const a=connect('철수',{uid:'u1',gold:'1000'})
 let frame=a.send()
 const npc=name=>frame.players.find(p=>p.name===name)
 assert.equal(frame.players.filter(p=>p.npc==='custom').length,3,'switched-off NPCs stay out')
 assert.equal(npc('안내로봇').robot,'chief')
 assert.deepEqual(npc('우편여우').appearance,{animal:'fox',color:0})
 assert.equal(npc('우편여우').weapon,'katana')
 // 공격: walk into its sight and it comes at you with its hammer (20 a hit).
 room._place(a.token,64,60)
 for(let i=0;i<60&&player(frame,a.id).hp===200;i++){advance(100);frame=a.send()}
 assert.equal(player(frame,a.id).hp,180,'the hostile NPC hits')
 assert.equal(npc('경비곰').angry,true)
 // 무적: hitting it does nothing.
 room._place(a.token,-60,-58.8)
 for(let i=0;i<10;i++){advance(100);frame=a.send()}
 advance(50);frame=a.send({attack:true,yaw:Math.PI});advance(500);frame=a.send()
 assert.ok(player(frame,a.id).attack>=1,'it was swung at')
 assert.equal(npc('안내로봇').hp,200)
 assert.equal(npc('안내로봇').angry,false)
 // Its quest: E gives it (it says the request, and the system line names the goal).
 advance(800);frame=a.send({interact:true,interactId:1,useYaw:Math.PI})
 advance(50);frame=a.send()
 assert.ok(frame.chat.some(m=>m.from==='안내로봇'&&m.text==='우편여우에게 전해 줘'))
 assert.ok(frame.chat.some(m=>m.system&&m.text.includes('[퀘스트] 편지')&&m.text.includes('우편여우')))
 const fox=npc('우편여우')
 const entry={id:2,title:'편지',goal:'우편여우에게 말 걸기',giver:'안내로봇',reward:300,done:false,repeat:false,x:Math.round(fox.x),z:Math.round(fox.z)}
 assert.deepEqual(frame.quests,[entry],'with where it leads (the fox), for 지도에 표시')
 assert.deepEqual(connect('영희',{uid:'u2'}).send().quests,[])
 // 포기 (퀘스트 창): it goes, the store hears it, and the giver offers it again.
 advance(50);frame=a.send({questDrop:2})
 assert.deepEqual(frame.quests,[])
 for(let i=0;i<3;i++)await new Promise(done=>setImmediate(done))
 assert.deepEqual(dropped,[['u1',2]])
 advance(800);frame=a.send({interact:true,interactId:11,useYaw:Math.PI})
 advance(50);frame=a.send()
 assert.deepEqual(frame.quests.map(q=>q.title),['편지'])
 // To the fox: E finishes it, once.
 room._place(a.token,-70,-58.8)
 advance(800);frame=a.send({interact:true,interactId:12,useYaw:Math.PI})
 for(let i=0;i<5;i++){advance(50);frame=a.send()}
 assert.ok(frame.chat.some(m=>m.from==='우편여우'&&m.text==='고마워요!'))
 // The reward comes from the store (async): once it answers, the new gold shows.
 for(let i=0;i<5;i++)await new Promise(done=>setImmediate(done))
 advance(50);frame=a.send()
 assert.deepEqual(finished,[['u1',2,300]])
 assert.equal(frame.gold,'1300')
 assert.ok(frame.chat.some(m=>m.system&&m.text==='퀘스트 완료: 편지 · 보상 300G'))
 assert.deepEqual(frame.quests.map(q=>[q.title,q.done]),[['편지',true]])
 advance(800);frame=a.send({interact:true,interactId:13,useYaw:Math.PI})
 for(let i=0;i<5;i++){advance(50);frame=a.send()}
 assert.ok(frame.chat.some(m=>m.from==='우편여우'&&m.text==='편지 왔어요~'),'afterwards its own lines')
 assert.equal(finished.length,1)
 // 중립: hit it and it fights back with its katana.
 advance(50);frame=a.send({attack:true,yaw:Math.PI});advance(400);frame=a.send()
 assert.ok(npc('우편여우').hp<200)
 assert.equal(npc('우편여우').angry,true)
 // Changed in the admin program: it moves at once; removed: gone.
 room.setNpcs([{id:3,def:normalizeNpc({name:'우편여우',look:'fox-0',x:-80,z:-60})}])
 advance(50);frame=a.send()
 assert.deepEqual(frame.players.filter(p=>p.npc==='custom').map(p=>[p.name,Math.round(p.x)]),[['우편여우',-80]])
})

test('화이트리스트: 켜면 명단과 관리자만 남고 들어올 수 있으며, 끄면 다시 누구나',()=>{
 const {room,advance,connect}=scenario()
 const listed=connect('철수',{uid:'a1',gold:'0'}),other=connect('영희',{uid:'b1',gold:'0'}),guest=connect(),admin=connect('관리',{uid:'z9',gold:'0',admin:true})
 advance(50)
 for(const p of [listed,other,guest,admin])p.send()
 // On: the ones who may not stay are sent out at once (their next input finds no session).
 assert.equal(room.setWhitelist(true,['a1']),2)
 advance(50)
 assert.ok(listed.send().players)
 assert.ok(admin.send().players)
 assert.equal(other.send(),null)
 assert.equal(guest.send(),null)
 advance(50)
 assert.equal(listed.send().locked,true,'those inside see the plaza is closed off')
 // Joining again: only the listed member and admins.
 assert.equal(room.canJoin('b1'),false)
 assert.equal(room.canJoin(undefined),false)
 assert.equal(room.canJoin('z8',true),true)
 assert.equal(room.join('영희',{uid:'b1',gold:'0'}),null)
 assert.ok(room.join('관리2',{uid:'z8',gold:'0',admin:true}))
 // Adding someone to the list lets them in; off lets everyone in again.
 room.setWhitelist(true,['a1','b1'])
 assert.ok(room.join('영희',{uid:'b1',gold:'0'}))
 assert.equal(room.setWhitelist(false),0)
 assert.equal(room.canJoin(undefined),true)
})

test('구세군 by the Christmas tree: yes next to him gives 100G and he thanks you; E at the 자선냄비 shows my gifts and everyone\'s',async()=>{
 const {bellRinger,kettle,donation,thanks}=await import('../shared/charity.mjs')
 const {chooseInteraction}=await import('../shared/plaza-interactions.mjs')
 const {obstacles}=await import('../shared/world.mjs')
 const given=new Map([['other',300]])
 const total=()=>String([...given.values()].reduce((a,b)=>a+b,0))
 let gold=150n
 const {room,advance,connect}=scenario({bellNpc:true,
  onDonate:async(uid,amount)=>{if(gold<BigInt(amount))return null;gold-=BigInt(amount);given.set(uid,(given.get(uid)??0)+amount);return {gold:String(gold),mine:String(given.get(uid)),total:total()}},
  onCharity:async uid=>({mine:String(given.get(uid)??0),total:total()})})
 const a=connect('오리',{uid:'u1',gold:'150'}),guest=connect('손님')
 let frame=a.send(),ringer=frame.players.find(p=>p.npc==='bell')
 assert.equal(ringer.name,'구세군');assert.equal(ringer.clothing.top,'padding')
 assert.ok(obstacles.some(o=>o.x===kettle.x&&o.z===kettle.z),'the pot stands in the way')
 // Too far: nothing happens.
 advance(50);a.send({donate:true});await new Promise(r=>setImmediate(r))
 assert.equal(gold,150n)
 room._place(a.token,bellRinger.x,bellRinger.z+1.4)
 advance(50);assert.equal(chooseInteraction(room._find(a.id),a.send().players,[],Math.PI).kind,'bell')
 advance(50);a.send({donate:true});await new Promise(r=>setImmediate(r))
 advance(50);frame=a.send()
 assert.equal(gold,50n);assert.equal(player(frame,a.id).gold??frame.gold,'50')
 assert.ok(frame.chat.some(m=>m.text===thanks&&m.from==='구세군'))
 // Not enough gold for a second gift.
 advance(50);a.send({donate:true});await new Promise(r=>setImmediate(r))
 advance(50);frame=a.send();assert.equal(gold,50n);assert.ok(frame.chat.some(m=>m.text.includes(donation+"G가 필요")),JSON.stringify(frame.chat))
 // E at the pot.
 room._place(a.token,kettle.x,kettle.z+1)
 advance(1000);frame=a.send({interact:true,interactId:1,useYaw:Math.PI})
 await new Promise(r=>setImmediate(r))
 advance(50);frame=a.send()
 assert.deepEqual(frame.charity,{mine:100,total:400,seq:1})
 // A guest sees everyone's total and 0 of their own.
 room._place(guest.token,kettle.x+1,kettle.z)
 advance(50);guest.send({interact:true,interactId:1,useYaw:-Math.PI/2})
 advance(50);assert.deepEqual(guest.send().charity,{mine:0,total:400,seq:1})
})

test('미안 is forgiven once for each bot and each person: another bot or another person starts fresh, a respawn does not',async()=>{
 const {apologize,botMind}=await import('../game/bots.mjs')
 const bot=id=>({id,mind:botMind(0,0)})
 const a={id:'p1',uid:'acc-a'},b={id:'p2',uid:'acc-b'},visitor={id:'p3'}
 const one=bot('npc1'),two=bot('npc2')
 const sorry=(robot,who)=>{robot.mind.chase=who;return apologize(robot,who,0)}
 assert.equal(sorry(one,a),true);assert.equal(sorry(one,a),false,'same bot, same person: once')
 assert.equal(sorry(one,b),true,'same bot, another person');assert.equal(sorry(two,a),true,'another bot, same person')
 assert.equal(sorry(one,visitor),true);assert.equal(sorry(one,visitor),false)
 // Back in the plaza with a new duck (same account), or the bot knocked down (fresh mind): still used up.
 assert.equal(sorry(one,{id:'p9',uid:'acc-a'}),false)
 one.mind=botMind(0,0);assert.equal(sorry(one,b),false)
})

test('할리갈리 rules: 56 cards dealt round, turns flip, the first right bell takes the face-up piles, a wrong bell pays everyone, the last with cards wins',async()=>{
 const {createHalliGalli,newDeck,fiveOf}=await import('../game/halligalli.mjs')
 const {halli}=await import('../shared/boardgames.mjs')
 const deck=newDeck(()=>.5)
 assert.equal(deck.length,56)
 for(const f of ['banana','strawberry','lime','plum'])assert.equal(deck.filter(c=>c.fruit===f).reduce((a,c)=>a+c.count,0),1*5+2*3+3*3+4*2+5,'per fruit: 5×1, 3×2, 3×3, 2×4, 1×5')
 assert.equal(fiveOf([{open:[{fruit:'lime',count:2}]},{open:[{fruit:'lime',count:3}]},{open:[{fruit:'plum',count:5}]}]),'lime')
 assert.equal(fiveOf([{open:[{fruit:'lime',count:2}]},{open:[{fruit:'lime',count:4}]}]),null,'six is not five')
 let t=0
 const game=createHalliGalli({now:()=>t,rand:()=>.3})
 game.sync([{slot:0,id:'a',name:'A'}]);game.tick()
 assert.equal(game.view('a').phase,'waiting','one person waits')
 game.sync([{slot:0,id:'a',name:'A'},{slot:3,id:'b',name:'B'},{slot:5,id:'c',name:'C'}]);game.tick()
 // Nothing starts by itself: the first to sit (A) is the 방장 and starts it.
 t+=60000;game.tick();assert.equal(game.view('a').phase,'waiting','no automatic start')
 assert.deepEqual(game.view('b').host,{id:'a',name:'A',me:false});assert.equal(game.view('a').canStart,true);assert.equal(game.view('b').canStart,false)
 assert.equal(game.start('b'),false,'only the 방장 starts')
 assert.equal(game.start('a'),true)
 let v=game.view('b')
 assert.equal(v.phase,'playing');assert.deepEqual(v.players.map(p=>p.closed),[19,19,18],'dealt round: 56 over three')
 assert.equal(v.players[0].turn,true)
 assert.equal(game.flip('b'),false,'not your turn');assert.equal(game.flip('a'),true)
 // The card takes a moment to land, then shows for everyone at once.
 v=game.view('b');assert.equal(v.players[0].open,0);assert.equal(v.players[0].flipping,true);assert.equal(game.flip('a'),false,'already flipping')
 t+=halli.flipShow[1];v=game.view('a');assert.equal(v.players[0].open,1);assert.equal(v.players[0].flipping,false);assert.equal(v.players[1].turn,true)
 // A wrong bell (unless the flip happened to make five): B gives one card to A and to C.
 if(!fiveOf([{open:[v.players[0].top]}])){
  const before=game.view('b').players.map(p=>p.closed)
  assert.equal(game.ring('b'),true)
  v=game.view('b');assert.deepEqual(v.players.map(p=>p.closed),[before[0]+1,before[1]-2,before[2]+1]);assert.equal(v.bell.ok,false)
  assert.equal(game.ring('b'),false,'a moment before ringing again')
 }
 // Play on: whenever five show, C rings first and takes everything face up.
 let rights=0
 for(let step=0;step<4000&&game.phase==='playing';step++){
  v=game.view('c')
  const tops=v.players.filter(p=>!p.out).map(p=>({open:p.top?[p.top]:[]}))
  if(fiveOf(tops)){t+=1000;const open=v.players.reduce((a,p)=>a+p.open,0),mine=v.players[2].closed;game.ring('c');rights++
   const after=game.view('c');assert.equal(after.bell.ok,true);assert.equal(after.players[2].closed,mine+open);assert.equal(after.players.reduce((a,p)=>a+p.open,0),0);if(after.phase==='playing')assert.equal(after.players[2].turn,true);continue}
  const now=v.players.find(p=>p.turn);t+=halli.flipGap;game.flip(now.id);t+=halli.flipShow[1]
 }
 assert.ok(rights>0)
 v=game.view('a');assert.equal(v.phase,'over',JSON.stringify([t,rights,v.players.map(p=>[p.closed,p.open,p.out,p.turn])]));assert.ok(v.winner)
 assert.equal(v.players.reduce((a,p)=>a+p.closed+p.open,0)<=56,true)
 // After the result, the same three are dealt in again.
 t+=halli.resultShow;game.tick();assert.equal(game.view('a').phase,'waiting','after the result the table waits for the 방장')
 // Getting up mid-game puts you out (your cards leave the game); alone at the table, the last one wins.
 assert.equal(game.start('a'),true);game.sync([{slot:0,id:'a',name:'A'},{slot:3,id:'b',name:'B'}]);assert.equal(game.view('a').phase,'playing','two left play on');game.sync([{slot:3,id:'b',name:'B'}])
 v=game.view('a');assert.equal(v.phase,'over');assert.equal(v.winner.id,'b')
})

test('보드게임 카페: sitting on the 할리갈리 table\'s chairs joins the game; two seated deal the cards and flip/bell go through the frame',async()=>{
 const {cafeTables}=await import('../shared/boardgames.mjs')
 const {seats}=await import('../shared/plaza-interactions.mjs')
 const {halli}=await import('../shared/boardgames.mjs')
 const {room,advance,connect}=scenario({}),a=connect('철수'),b=connect('영희')
 const chairs=seats.map((s,id)=>({...s,id})).filter(s=>s.kind==='cafeChair'&&cafeTables[s.table].game==='halligalli')
 assert.equal(chairs.length,6)
 const sit=(who,chair,n)=>{room._place(who.token,chair.x+Math.sin(chair.yaw+Math.PI)*.8,chair.z+Math.cos(chair.yaw+Math.PI)*.8);advance(500);return who.send({interact:true,interactId:n,useYaw:chair.yaw})}
 let frame=sit(a,chairs[0],1)
 assert.equal(player(frame,a.id).sitting,chairs[0].id)
 advance(50);frame=a.send();assert.equal(frame.board.name,'할리갈리');assert.equal(frame.board.phase,'waiting')
 sit(b,chairs[2],1);advance(50);frame=a.send()
 assert.equal(frame.board.phase,'waiting');assert.deepEqual(frame.board.players.map(p=>p.name),['철수','영희'])
 assert.equal(frame.board.host.name,'철수');assert.equal(frame.board.canStart,true)
 // 영희 is not the 방장: her start does nothing; 철수's does.
 advance(50);assert.equal(b.send({boardStart:true}).board.phase,'waiting')
 advance(50);frame=a.send({boardStart:true})
 assert.equal(frame.board.phase,'playing');assert.deepEqual(frame.board.players.map(p=>p.closed),[28,28])
 advance(50);frame=a.send({boardFlip:true});advance(halli.flipShow[1]);frame=a.send();assert.equal(frame.board.players[0].open,1)
 advance(50);frame=b.send({boardRing:true});assert.ok(frame.board.bell)
 assert.equal(frame.board.bell.id,b.id);assert.equal(a.send().board.bell.id,b.id)
 // Someone not at the table sees no game.
 const c=connect('구경꾼');advance(50);assert.equal(c.send().board,null)
 // Getting up (E) leaves the game: the other one wins.
 advance(500);a.send({interact:true,interactId:2});advance(50)
 assert.equal(a.send().board,null);advance(50);frame=b.send()
 assert.equal(frame.board.phase,'over');assert.equal(frame.board.winner.name,'영희')
})

test('할리갈리 방장: the first to sit; when the 방장 gets up the next earliest takes over',async()=>{
 const {createHalliGalli}=await import('../game/halligalli.mjs')
 let t=0;const game=createHalliGalli({now:()=>t})
 game.sync([{slot:4,id:'b',name:'B'}]);t+=10
 game.sync([{slot:4,id:'b',name:'B'},{slot:0,id:'a',name:'A'}]);t+=10
 game.sync([{slot:4,id:'b',name:'B'},{slot:0,id:'a',name:'A'},{slot:2,id:'c',name:'C'}])
 assert.equal(game.host().id,'b','first to sit, not the lowest chair')
 game.sync([{slot:0,id:'a',name:'A'},{slot:2,id:'c',name:'C'}])
 assert.equal(game.host().id,'a');assert.equal(game.start('c'),false);assert.equal(game.start('a'),true)
})

test('보드게임 자동 진행은 사람별로 15초, 10초, 3초, 3초 후 동작하고 직접 플레이하면 초기화된다',async()=>{
 const {createHalliGalli}=await import('../game/halligalli.mjs')
 const {createYacht,bestBox}=await import('../game/yacht.mjs')
 const {halli}=await import('../shared/boardgames.mjs')
 for(const create of [createHalliGalli,createYacht]){
  let t=0
  const game=create({now:()=>t,rand:()=>0})
  game.sync([{slot:0,id:'a',name:'A'},{slot:1,id:'b',name:'B'}])
  game.start('a')
  const view=()=>game.view('a')
  const manual=id=>{
   if(game.flip){
    t+=halli.flipGap;assert.ok(game.flip(id));t+=halli.flipShow[0];game.tick()
   }else{
    assert.ok(game.act(id,'roll'))
    assert.equal(view().turnLeft,15000)
    const v=view()
    assert.ok(game.act(id,'score:'+bestBox(v.players.find(p=>p.id===id).scores,v.dice)))
   }
  }
  for(const limit of [15000,10000,3000,3000]){
   assert.equal(view().turnLeft,limit)
   t+=limit-1;game.tick();assert.equal(view().turnLeft,1)
   t++;game.tick()
   if(game.flip){
    assert.equal(view().players[0].flipping,true)
    t+=halli.flipShow[0];game.tick()
   }
   assert.ok(view().players[1].turn)
   assert.equal(view().turnLeft,15000)
   manual('b')
  }
  manual('a');manual('b')
  assert.equal(view().turnLeft,15000)
 }
})

test('할리갈리 timing: after a flip the next card waits at least 1 s; a bell just after someone took the cards is late, not wrong',async()=>{
 const {createHalliGalli}=await import('../game/halligalli.mjs')
 const {halli}=await import('../shared/boardgames.mjs')
 let t=0;const game=createHalliGalli({now:()=>t,rand:()=>.42})
 game.sync([{slot:0,id:'a',name:'A'},{slot:1,id:'b',name:'B'}]);game.start('a')
 // rand .42: the card lands this long after the flip; the next one waits flipGap from there.
 const land=halli.flipShow[0]+.42*(halli.flipShow[1]-halli.flipShow[0])
 assert.equal(game.flip('a'),true);t+=land
 t+=halli.flipGap-1;assert.equal(game.flip('b'),false,'too soon');assert.ok(game.view('b').flipIn>0)
 t+=1;assert.equal(game.flip('b'),true);t+=halli.flipShow[1]
 // Play until someone takes the cards with a right bell, then the other rings 0.5 s later.
 for(let i=0;i<300;i++){
  const v=game.view('a'),sum={}
  for(const p of v.players)if(p.top)sum[p.top.fruit]=(sum[p.top.fruit]??0)+p.top.count
  if(Object.values(sum).includes(5)){
   assert.equal(game.ring('a'),true);assert.equal(game.view('a').bell.ok,true)
   const before=game.view('b').players.map(p=>p.closed)
   t+=500;assert.equal(game.ring('b'),true)
   const after=game.view('b')
   assert.deepEqual(after.players.map(p=>p.closed),before,'no penalty for a late bell');assert.equal(after.late,true);assert.equal(game.view('a').late,false)
   assert.equal(after.bell.name,'A','the winner\'s bell stays on screen')
   // After the late window a wrong ring costs cards again.
   t+=halli.lateWindow;const v2=game.view('b');const sum2={}
   for(const p of v2.players)if(p.top)sum2[p.top.fruit]=(sum2[p.top.fruit]??0)+p.top.count
   if(!Object.values(sum2).includes(5)){const mine=v2.players[1].closed;game.ring('b');assert.equal(game.view('b').players[1].closed,mine-1)}
   return
  }
  t+=halli.flipGap;game.flip(v.players.find(p=>p.turn).id);t+=halli.flipShow[1]
 }
 assert.fail('no five came up')
})

test('할리갈리 선착순 확정 뒤 오리는 예정 시각에 동작만 하고 카드나 차례를 바꾸지 않는다',async()=>{
 const {createHalliGalli}=await import('../game/halligalli.mjs')
 const {halli}=await import('../shared/boardgames.mjs')
 let t=0
 const game=createHalliGalli({now:()=>t,rand:()=>.42})
 const seats=[{slot:0,id:'a',name:'주인'},{slot:1,id:'b',name:'오리',duck:true}]
 game.sync(seats);game.start('a')
 t+=14999;game.tick()
 assert.equal(game.view('a').players[0].open,0)
 for(let i=0;i<56;i++){
  const view=game.view('a'),sum={}
  for(const {top} of view.players)if(top)sum[top.fruit]=(sum[top.fruit]??0)+top.count
  if(Object.values(sum).includes(5)){
   seats[1].reactionAt=t+610
   game.sync(seats)
   assert.ok(game.ring('a'))
   const won=game.view('a')
   t+=609;assert.deepEqual(game.view('a').bell.follow,[])
   t++;const after=game.view('a')
   assert.deepEqual(after.bell.follow,['b'])
   assert.equal(after.bell.id,'a')
   assert.deepEqual(after.players,won.players)
   assert.equal(game.view('b').late,false)
   return
  }
  t+=halli.flipGap;game.flip(view.players.find(p=>p.turn).id);t+=halli.flipShow[1]
 }
 assert.fail('과일 5개가 나오지 않음')
})

test('할리갈리 fair flip: the one flipping cannot ring the instant they flip — a bell before the card lands counts the table as it was',async()=>{
 const {createHalliGalli,fiveOf}=await import('../game/halligalli.mjs')
 const {halli}=await import('../shared/boardgames.mjs')
 let t=0;const game=createHalliGalli({now:()=>t,rand:()=>.61})
 game.sync([{slot:0,id:'a',name:'A'},{slot:1,id:'b',name:'B'}]);game.start('a')
 const five=v=>fiveOf(v.players.filter(p=>!p.out).map(p=>({open:p.top?[p.top]:[]})))
 let tried=0
 for(let i=0;i<400&&game.phase==='playing'&&tried<5;i++){
  let v=game.view('a')
  if(five(v)){game.ring('b');t+=halli.flipGap;continue}
  const who=v.players.find(p=>p.turn).id
  t+=halli.flipGap;assert.equal(game.flip(who),true)
  // Ring at once (before the card lands): judged on the table before the flip, so it is wrong.
  const before=game.view(who).players.find(p=>p.me).closed
  t+=halli.flipShow[0]-1;assert.equal(game.ring(who),true)
  v=game.view(who);assert.equal(v.bell.ok,false,'too early: the card had not landed');assert.ok(v.players.find(p=>p.me).closed<before)
  // The card still lands for everyone a moment later.
  t+=halli.flipShow[1];v=game.view('b');assert.equal(v.players.some(p=>p.flipping),false);tried++
  t+=halli.ringCooldown
 }
 assert.ok(tried>=3,'tried '+tried)
})

test('야추 다이스 scoring: the twelve boxes, the 63-point bonus',async()=>{
 const {yachtScore,yachtTotals}=await import('../shared/boardgames.mjs')
 const S=(c,d)=>yachtScore(c,d)
 assert.equal(S('ones',[1,1,3,4,1]),3);assert.equal(S('sixes',[6,6,6,2,1]),18);assert.equal(S('fives',[1,2,3,4,6]),0)
 assert.equal(S('choice',[1,2,3,4,6]),16)
 assert.equal(S('fourKind',[4,4,4,4,2]),18);assert.equal(S('fourKind',[3,3,3,3,3]),15);assert.equal(S('fourKind',[3,3,3,2,2]),0)
 assert.equal(S('fullHouse',[3,3,3,2,2]),13);assert.equal(S('fullHouse',[3,3,3,3,2]),0);assert.equal(S('fullHouse',[5,5,5,5,5]),25,'five of a kind is a full house too')
 assert.equal(S('smallStraight',[1,2,3,4,4]),15);assert.equal(S('smallStraight',[6,3,5,4,1]),15);assert.equal(S('smallStraight',[1,2,3,5,6]),0)
 assert.equal(S('largeStraight',[2,3,4,5,6]),30);assert.equal(S('largeStraight',[1,2,3,4,6]),0)
 assert.equal(S('yacht',[2,2,2,2,2]),50);assert.equal(S('yacht',[2,2,2,2,3]),0)
 assert.deepEqual(yachtTotals({ones:3,twos:6,threes:9,fours:12,fives:15,sixes:18,choice:20}),{upper:63,bonus:35,total:118})
 assert.deepEqual(yachtTotals({ones:3,twos:6,threes:9,fours:12,fives:15,sixes:12}),{upper:57,bonus:0,total:57})
})

test('야추 다이스 game: up to three rolls with kept dice, one box a turn, twelve rounds, the highest total wins; idle turns play themselves',async()=>{
 const {createYacht,bestBox}=await import('../game/yacht.mjs')
 const {yacht}=await import('../shared/boardgames.mjs')
 let t=0,r=0;const seq=[.01,.2,.4,.6,.8,.99,.3,.5]
 const game=createYacht({now:()=>t,rand:()=>seq[r++%seq.length]})
 game.sync([{slot:0,id:'a',name:'A'},{slot:2,id:'b',name:'B'}])
 assert.equal(game.view('b').canStart,false);assert.equal(game.start('b'),false,'only the 방장');assert.equal(game.start('a'),true)
 let v=game.view('a');assert.equal(v.phase,'playing');assert.equal(v.players[0].turn,true);assert.equal(v.round,1);assert.equal(v.rollsLeft,3)
 assert.equal(game.act('b','roll'),false,'not your turn');assert.equal(game.act('a','score:choice'),false,'roll first');assert.equal(game.act('a','hold:0'),false,'nothing to keep yet')
 assert.equal(game.act('a','roll'),true);v=game.view('a');assert.ok(v.dice.every(d=>d>=1&&d<=6));assert.equal(v.rollsLeft,2)
 // Keep two dice: the next roll leaves them as they are.
 const kept=[v.dice[0],v.dice[3]]
 assert.equal(game.act('a','hold:0'),true);assert.equal(game.act('a','hold:3'),true);assert.deepEqual(game.view('a').held,[true,false,false,true,false])
 game.act('a','roll');game.act('a','roll');v=game.view('a')
 assert.deepEqual([v.dice[0],v.dice[3]],kept);assert.equal(v.rollsLeft,0);assert.equal(game.act('a','roll'),false,'three rolls a turn')
 assert.equal(game.act('a','score:nonsense'),false)
 assert.equal(game.act('a','score:choice'),true);v=game.view('b')
 assert.equal(v.players[0].scores.choice,v.last.points);assert.equal(v.players[1].turn,true);assert.equal(v.rolls,0);assert.equal(v.last.name,'A')
 // B never acts: at the timeout its dice roll and its best box fills by itself.
 t+=yacht.turnMs-1;game.tick();assert.equal(game.view('a').players[1].turn,true)
 t+=1;game.tick();v=game.view('a');assert.equal(v.players[0].turn,true);assert.equal(Object.values(v.players[1].scores).filter(x=>x!=null).length,1)
 // A can't fill the same box twice.
 game.act('a','roll');assert.equal(game.act('a','score:choice'),false)
 // Play the rest: each fills its best open box.
 for(let i=0;i<200&&game.phase==='playing';i++){
  v=game.view('a');const p=v.players.find(q=>q.turn);if(!v.rolls)game.act(p.id,'roll');v=game.view('a')
  assert.equal(game.act(p.id,'score:'+bestBox(p.scores,v.dice)),true)
 }
 v=game.view('a');assert.equal(v.phase,'over');assert.ok(v.players.every(p=>Object.values(p.scores).every(x=>x!=null)),'twelve boxes each')
 const top=Math.max(...v.players.map(p=>p.total));assert.equal(v.winner.total,top)
 t+=yacht.resultShow;game.tick();assert.equal(game.view('a').phase,'waiting')
 // Getting up mid-game: out, and the turn moves on; alone, the last one plays on by themselves.
 assert.equal(game.start('a'),true);game.act('a','roll')
 game.sync([{slot:2,id:'b',name:'B'}]);v=game.view('b');assert.equal(v.phase,'playing');assert.equal(v.players[1].turn,true);assert.equal(v.players[0].out,true)
 game.sync([]);assert.equal(game.view('b').phase,'waiting','nobody left')
})

test('야추 다이스 plan: keeps what is worth keeping and stops on a good hand',async()=>{
 const {yachtPlan}=await import('../game/yacht.mjs')
 const empty={ones:null,twos:null,threes:null,fours:null,fives:null,sixes:null,choice:null,fourKind:null,fullHouse:null,smallStraight:null,largeStraight:null,yacht:null}
 assert.deepEqual(yachtPlan(empty,[0,0,0,0,0],0),{roll:true})
 assert.deepEqual(yachtPlan(empty,[4,4,4,4,4],1),{score:'yacht'})
 assert.deepEqual(yachtPlan(empty,[2,3,4,5,6],1),{score:'largeStraight'})
 assert.deepEqual(yachtPlan(empty,[6,6,1,6,3],1).keep,[true,true,false,true,false])
 assert.deepEqual(yachtPlan(empty,[2,3,4,4,6],1).keep.filter(Boolean).length,3,'a run of three different faces')
 const last=yachtPlan(empty,[1,1,2,3,6],3);assert.ok(last.score)
 assert.ok(['fourKind','fullHouse'].includes(yachtPlan({...empty,yacht:0},[4,4,4,4,4],1).score),'yacht filled: four of a kind or full house instead')
 assert.deepEqual(yachtPlan({...empty,ones:3,yacht:50},[1,1,1,2,2],1).keep,[false,false,false,true,true])
})

test('보드게임 카페: the 야추 다이스 table next to 할리갈리; sit, start alone, roll and fill a box through the frame',async()=>{
 const {cafeTables}=await import('../shared/boardgames.mjs')
 const {seats}=await import('../shared/plaza-interactions.mjs')
 const table=cafeTables.findIndex(t=>t.game==='yacht'),halli=cafeTables.find(t=>t.game==='halligalli')
 assert.ok(table>=0);assert.equal(cafeTables[table].z,halli.z,'the same row as 할리갈리')
 const {room,advance,connect}=scenario({}),a=connect('철수')
 const chair=seats.map((s,id)=>({...s,id})).find(s=>s.kind==='cafeChair'&&s.table===table)
 room._place(a.token,chair.x+Math.sin(chair.yaw+Math.PI)*.8,chair.z+Math.cos(chair.yaw+Math.PI)*.8);advance(500)
 let frame=a.send({interact:true,interactId:1,useYaw:chair.yaw})
 assert.equal(player(frame,a.id).sitting,chair.id)
 advance(50);frame=a.send();assert.equal(frame.board.game,'yacht');assert.equal(frame.board.name,'야추 다이스');assert.equal(frame.board.canStart,true,'one may play alone')
 advance(50);frame=a.send({boardStart:true});assert.equal(frame.board.phase,'playing')
 advance(50);frame=a.send({boardAct:'roll'});assert.equal(frame.board.rolls,1);assert.ok(frame.board.dice.every(d=>d>=1))
 advance(50);frame=a.send({boardAct:'score:choice'});assert.equal(frame.board.players[0].scores.choice,frame.board.last.points);assert.equal(frame.board.round,2)
 advance(50);frame=a.send({boardAct:{evil:true}});assert.equal(frame.board.rolls,0,'only a short string goes through')
})

test('portal gun: the floor and wall pair is shared and disappears on unequip',()=>{
 const {room,advance,connect}=scenario(),a=connect('포탈',{gear:['portal','banana']}),b=connect('승객',{gear:['portal']})
 room._place(a.token,28,-12.5);room._place(b.token,40,-20)
 const shoot=aim=>{advance(400);return a.send({tool:'portal',toolUse:true,toolAim:aim})}
 // First shot: blue, on the ground where the aim meets it.
 let frame=shoot([32,0,-8])
 assert.equal(frame.toys.portals.length,1)
 let blue=frame.toys.portals[0]
 assert.equal(blue.color,'blue');assert.equal(blue.floor,true);assert.ok(Math.hypot(blue.x-32,blue.z+8)<.4)
 // Second: orange, on the house's east wall, facing out (+x).
 frame=shoot([18,1,-12.5])
 const orange=frame.toys.portals.find(p=>p.color==='orange')
 assert.equal(orange.floor,false);assert.ok(orange.nx>.9);assert.ok(orange.x>20&&orange.x<21.5)
 assert.ok(frame.toys.events.some(e=>e.kind==='shot'&&e.color==='orange'))
 // Another player can see the pair and exits the orange one.
 room._place(b.token,32,-8);advance(30)
 frame=b.send()
 assert.equal(frame.toys.portals.length,2)
 assert.ok(frame.toys.events.some(e=>e.kind==='shot'&&e.who===a.id))
 const out=player(frame,b.id)
 assert.ok(out.x>orange.x+.5&&Math.abs(out.z-orange.z)<.8,'came out of the wall portal')
 assert.ok(frame.toys.events.some(e=>e.kind==='pass'&&e.who===b.id))
 // Third shot is blue again and moves the blue portal.
 room._place(a.token,28,-12.5)
 frame=shoot([34,0,-16])
 blue=frame.toys.portals.find(p=>p.color==='blue')
 assert.ok(Math.hypot(blue.x-34,blue.z+16)<.4)
 assert.equal(frame.toys.portals.length,2)
 advance(400)
 const other=b.send({tool:'portal',toolUse:true,toolAim:[37,0,-5]})
 assert.equal(other.toys.portals.length,3)
 const otherBlue=other.toys.portals.find(p=>p.owner===b.id)
 assert.equal(otherBlue.paired,false)
 assert.deepEqual(a.send({tool:'banana'}).toys.portals.map(p=>p.id),[otherBlue.id])
 advance(50)
 assert.equal(b.send({tool:'portal'}).toys.portals.length,1)
 const next=shoot([32,0,-8])
 assert.equal(next.toys.portals.length,2)
 assert.equal(next.toys.portals.find(p=>p.owner===a.id).color,'blue')
 advance(50)
 assert.deepEqual(a.send({tool:''}).toys.portals.map(p=>p.id),[otherBlue.id])
})

test('portal gun: guests can use either pair, and opposite colours from different owners never connect',()=>{
 const {room,advance,connect}=scenario()
 const a=connect('첫 설치자',{gear:['portal']}),b=connect('둘째 설치자',{gear:['portal']})
 const firstGuest=connect('첫 손님'),secondGuest=connect('둘째 손님')
 room._place(a.token,60,60);room._place(b.token,75,65)
 const shoot=(owner,aim)=>owner.send({tool:'portal',toolUse:true,toolAim:aim})
 shoot(a,[63,0,60]);shoot(b,[78,0,64])
 advance(400);shoot(b,[72,0,70])
 room._place(firstGuest.token,63,60,0);advance(50)
 assert.equal(player(firstGuest.send(),firstGuest.id).warped,0)
 const frame=shoot(a,[57,0,65])
 assert.equal(frame.toys.portals.filter(p=>p.paired).length,4)
 const exit=owner=>frame.toys.portals.find(p=>p.owner===owner.id&&p.color==='orange')
 room._place(secondGuest.token,78,64,0);advance(50)
 for(const [guest,owner] of [[firstGuest,a],[secondGuest,b]]){
  const out=player(guest.send(),guest.id),destination=exit(owner)
  assert.equal(out.warped,1)
  assert.ok(Math.hypot(out.x-destination.x,out.z-destination.z)<.5)
 }
})

test('portal gun: falling into a floor portal shoots you out of the other floor portal just as fast',()=>{
 const {room,advance,connect}=scenario(),a=connect('포탈',{gear:['portal']})
 room._place(a.token,60,60)
 advance(400);a.send({tool:'portal',toolUse:true,toolAim:[62,0,60]})
 advance(400);a.send({tool:'portal',toolUse:true,toolAim:[56,0,64]})
 // Drop onto the first one from high up.
 room._place(a.token,62,60,6);let up=0
 for(let t=0;t<1500&&!up;t+=50){advance(50);const me=player(a.send({tool:'portal'}),a.id);if(Math.hypot(me.x-56,me.z-64)<.6&&me.vy>0)up=me.vy}
 assert.ok(up>9,'launched up at the fall speed, got '+up)
})

test('banana peel: dropped behind, the next duck to step on it slips and slides away',()=>{
 const {room,advance,connect}=scenario(),a=connect('바나나',{gear:['banana']}),b=connect('행인')
 room._place(a.token,60,60);room._place(b.token,70,70)
 let frame=a.send({tool:'banana',toolUse:true,yaw:0})
 assert.equal(frame.toys.bananas.length,1)
 const peel=frame.toys.bananas[0]
 assert.ok(Math.abs(peel.z-59.3)<.05,'behind the feet')
 // The one who dropped it is safe for a moment.
 advance(100);assert.equal(player(a.send({tool:'banana'}),a.id).slipped,0)
 room._place(b.token,peel.x,peel.z);advance(30)
 frame=b.send({x:0,z:1})
 assert.equal(player(frame,b.id).slipped,1)
 assert.equal(frame.toys.bananas.length,0)
 advance(600)
 assert.ok(player(b.send(),b.id).z>peel.z+2,'slid along')
 // At most five each: the oldest goes.
 for(let i=0;i<6;i++){advance(500);frame=a.send({tool:'banana',toolUse:true})}
 assert.equal(frame.toys.bananas.length,5)
})

test('rewind clock: previews the destination for its wearer only while ready',()=>{
 const {room,advance,connect}=scenario(),a=connect('시계',{gear:['rewind']}),b=connect('관전자')
 room._place(a.token,60,60);advance(1000)
 room._place(a.token,70,60);advance(2500)
 const preview=a.send({tool:'rewind'}).toys.rewindPreview
 assert.deepEqual([preview.x,preview.z],[60,60])
 assert.ok(preview.age>2800&&preview.age<=3000)
 assert.equal(b.send().toys.rewindPreview,undefined)
 advance(50)
 const frame=a.send({tool:'rewind',toolUse:true})
 const me=player(frame,a.id)
 assert.deepEqual([me.x,me.y,me.z],[preview.x,preview.y,preview.z])
 assert.equal(frame.toys.rewindPreview,undefined)
 assert.ok(me.toolLeft>11000)
 const trail=frame.toys.events.find(e=>e.kind==='rewind')
 assert.ok(trail.path.length>=5)
 // The completed trail stays hidden until the cooldown ends.
 const heartbeat=3500
 advance(heartbeat);room._place(a.token,80,60)
 const cooling=a.send({tool:'rewind',toolUse:true})
 assert.equal(player(cooling,a.id).x,80)
 assert.equal(cooling.toys.rewindPreview,undefined)
 for(let i=0;i<2;i++){advance(heartbeat);a.send({tool:'rewind'})}
 advance(me.toolLeft-3*heartbeat-50)
 assert.equal(a.send({tool:'rewind'}).toys.rewindPreview,undefined)
 advance(50)
 assert.ok(a.send({tool:'rewind'}).toys.rewindPreview)
 advance(50)
 assert.equal(a.send({tool:''}).toys.rewindPreview,undefined)
})

test('decoy doll: copies the player and pops when hit without changing the plaza count',()=>{
 const {room,advance,connect}=scenario(),a=connect('분신',{gear:['decoy']}),b=connect('주먹')
 room._place(a.token,60,60);room._place(b.token,70,70)
 let frame=a.send({tool:'decoy',toolUse:true,appearance:{animal:'duck',color:2}})
 const copy=frame.players.find(p=>p.id!==a.id&&p.id!==b.id)
 assert.equal(frame.playerCount,2)
 assert.equal(copy.name,'분신');assert.equal(copy.npc,undefined)
 assert.deepEqual(copy.appearance,player(frame,a.id).appearance)
 room._place(a.token,66,60);room._place(b.token,60,59.1);advance(100)
 b.send({attack:true,yaw:0});advance(400)
 frame=b.send()
 assert.equal(frame.playerCount,2)
 assert.equal(frame.players.some(p=>p.id===copy.id),false)
 assert.ok(frame.toys.events.some(e=>e.kind==='pop'))
})

test('magnet glove: hold to pull ducks in, let go to throw them out',()=>{
 const {room,advance,connect}=scenario(),a=connect('자석',{gear:['magnet']}),b=connect('쇳조각')
 room._place(a.token,60,60);room._place(b.token,66,60)
 a.send({tool:'magnet',toolUse:true,toolHeld:true})
 for(let t=0;t<700;t+=50){advance(50);a.send({tool:'magnet',toolHeld:true})}
 let frame=b.send()
 const near=player(frame,b.id).x
 assert.ok(near<64.5,'pulled in to '+near)
 assert.ok(frame.toys.magnets.some(m=>m.who===a.id))
 advance(50);frame=a.send({tool:'magnet',toolHeld:false})
 assert.ok(frame.toys.events.some(e=>e.kind==='blast'))
 advance(600)
 assert.ok(player(b.send(),b.id).x>near+2,'thrown out')
 assert.ok(player(a.send({tool:'magnet'}),a.id).toolLeft>5000)
})

test('내 차: called out in front of its owner; others ride along but may not take the wheel',()=>{
 const {room,advance,connect}=scenario(),a=connect('차주',{uid:'owner',gear:['myCybertruck']}),b=connect('손님')
 room._place(a.token,60,60);advance(50)
 let frame=a.send({callCar:'myCybertruck',yaw:0})
 const car=frame.cars.find(c=>c.owner===a.id)
 assert.equal(car.kind,'cybertruck');assert.ok(car.z>62)
 // Not owned: nothing.
 advance(1600);frame=b.send({callCar:'myCar'})
 assert.equal(frame.cars.filter(c=>c.owner).length,1)
 room._place(b.token,car.x+1.8,car.z);advance(50)
 frame=b.send({interact:true,board:true,yaw:-Math.PI/2})
 assert.equal(player(frame,b.id).car,car.id);assert.notEqual(player(frame,b.id).seat,0)
 advance(50);assert.notEqual(player(b.send({vehicleSeat:0}),b.id).seat,0)
 room._place(a.token,car.x-1.8,car.z);advance(50)
 a.send({interact:true,board:true,yaw:Math.PI/2});advance(50)
 frame=a.send({vehicleSeat:0})
 assert.equal(player(frame,a.id).seat,0)
 // Calling it again replaces it (the riders are set down).
 advance(50);a.send({interact:true,board:true});advance(1600)
 frame=a.send({callCar:'myCybertruck'})
 assert.equal(frame.cars.filter(c=>c.owner===a.id&&!c.gone).length,1)
})

test('사이버트럭 autopilot: a spot on the map and it drives there; touching the keys turns it off',()=>{
 const {room,advance,connect}=scenario(),a=connect('운전자',{uid:'d',gear:['myCybertruck']})
 room._place(a.token,60,60);advance(50)
 const car=a.send({callCar:'myCybertruck',yaw:0}).cars.find(c=>c.owner===a.id)
 room._place(a.token,car.x-1.8,car.z);advance(50)
 a.send({interact:true,board:true,yaw:Math.PI/2});advance(50)
 a.send({vehicleSeat:0});advance(50)
 let frame=a.send({autoDrive:[60,92]})
 assert.ok(carOf(frame,car.id).auto?.route.length>0)
 let ahead=0
 for(let t=0;t<14000&&carOf(frame,car.id).auto;t+=100){advance(100);frame=a.send();ahead=Math.max(ahead,carOf(frame,car.id).auto?.at??0)}
 assert.ok(ahead>0,'way points behind the car are left off the map')
 const now=carOf(frame,car.id)
 assert.equal(now.auto,null)
 assert.ok(Math.hypot(now.x-60,now.z-92)<6,'arrived near the goal: '+now.x.toFixed(1)+','+now.z.toFixed(1))
 // Off with a key.
 advance(50);a.send({autoDrive:[60,60]});advance(200)
 a.send({gas:1});advance(50);frame=a.send({gas:1})
 assert.equal(carOf(frame,car.id).auto,null)
 assert.ok(frame.messages?.some?.(m=>/직접 운전/.test(m.text))??true)
})

test('비서봇: hire with E, it follows, guards, drives you where you pick and brings your car',async()=>{
 const {room,advance,connect}=scenario({assistants:true}),a=connect('주인',{uid:'boss',gear:['myCar']}),c=connect('불량배')
 let frame=a.send()
 const bot=frame.players.find(p=>p.npc==='assistant')
 assert.equal(bot.assistant.owner,null)
 // Too far to hire; then beside it.
 room._place(a.token,bot.x,bot.z+20);advance(500)
 a.send({assistant:{id:bot.id,order:'hire'}});await Promise.resolve();advance(500)
 assert.equal(player(a.send(),bot.id).assistant.owner,null)
 room._place(a.token,bot.x,bot.z+1.5);advance(500)
 a.send({assistant:{id:bot.id,order:'hire'}});await new Promise(r=>setTimeout(r,0));advance(50)
 frame=a.send()
 assert.equal(player(frame,bot.id).assistant.mine,true);assert.equal(player(frame,bot.id).assistant.owner,'주인')
 // Someone else cannot hire it or order it about.
 room._place(c.token,bot.x+1,bot.z+1.4);advance(500);c.send({assistant:{id:bot.id,order:'stay'}});advance(50)
 assert.equal(player(a.send(),bot.id).assistant.order,'follow')
 assert.equal(player(c.send(),bot.id).assistant.mine,false)
 // Follows.
 room._place(a.token,30,14);for(let t=0;t<4000;t+=50){advance(50);if(t%500===0){a.send();c.send()}}
 frame=a.send()
 assert.ok(Math.hypot(player(frame,bot.id).x-30,player(frame,bot.id).z-14)<4,'followed')
 // 호위: the one who hits the owner gets hit back.
 advance(500);a.send({assistant:{id:bot.id,order:'guard'}})
 room._place(c.token,31,14.6);advance(50)
 const glare=Math.atan2(30-31,14-14.6)
 c.send({attack:true,yaw:glare})
 for(let t=0;t<3000;t+=50){advance(50);if(t%500===0){a.send();c.send({yaw:glare})}}
 assert.ok(player(a.send(),c.id).hp<maxHealth,'the bully got hit')
 advance(500);a.send({assistant:{id:bot.id,order:'unguard'}})
 room._place(c.token,-40,-40)
 // Fetch: the car is set down a little way off; the robot runs there, gets in, drives it back
 // and gets out next to the owner.
 room._place(a.token,60,60);advance(3000);a.send();c.send()
 advance(500);frame=a.send({assistant:{id:bot.id,order:'fetch',car:'myCar'}})
 const car=frame.cars.find(k=>k.owner===a.id)
 assert.ok(car&&Math.hypot(car.x-60,car.z-60)>20,'starts some way off')
 assert.equal(player(frame,bot.id).car,-1,'on foot first')
 let boarded=false
 for(let t=0;t<90000&&!(boarded&&player(frame,bot.id).car<0);t+=250){
  advance(250);frame=a.send();if(t%2000===0)c.send()
  if(player(frame,bot.id).car===car.id)boarded=true
 }
 assert.ok(boarded,'ran to the car and got in')
 assert.equal(player(frame,bot.id).car,-1,'got out')
 const near=carOf(frame,car.id)
 assert.ok(Math.hypot(near.x-60,near.z-60)<12,'brought it close: '+near.x.toFixed(1)+','+near.z.toFixed(1))
 // The owner rides as a passenger: the robot takes the wheel and drives to a spot on the map.
 room._place(a.token,near.x-Math.cos(near.yaw)*1.9,near.z+Math.sin(near.yaw)*1.9);advance(100)
 frame=a.send({interact:true,board:true,yaw:near.yaw+Math.PI/2})
 assert.equal(player(frame,a.id).car,car.id)
 advance(50);frame=a.send({vehicleSeat:1})
 for(let t=0;t<2000;t+=100){advance(100);frame=a.send()}
 assert.equal(player(frame,bot.id).car,car.id);assert.equal(player(frame,bot.id).seat,0)
 advance(50);frame=a.send({autoDrive:[60,100]})
 assert.ok(carOf(frame,car.id).auto)
 for(let t=0;t<20000&&carOf(frame,car.id).auto;t+=100){advance(100);frame=a.send()}
 assert.ok(Math.hypot(carOf(frame,car.id).x-60,carOf(frame,car.id).z-100)<7,'driven there')
 // Jump out: the robot stops the car and comes along on foot.
 advance(100);a.send({interact:true,board:true});for(let t=0;t<3000;t+=100){advance(100);frame=a.send()}
 assert.equal(player(frame,bot.id).car,-1)
 // Fired: back to its desk, free again.
 advance(500);a.send({assistant:{id:bot.id,order:'fire'}});await new Promise(r=>setTimeout(r,0));advance(50)
 assert.equal(player(a.send(),bot.id).assistant.owner,null)
})

test('비서봇: a hire lasts one real day, then the robot is free again',async()=>{
 let today=Date.UTC(2026,11,5,9),fired=null
 const {advance,connect,room}=scenario({assistants:true,clock:()=>today,onHire:()=>({gold:'0',price:1000,until:today+24*3600*1000}),onFire:uid=>{fired=uid}})
 const a=connect('주인',{uid:'boss'})
 const bot=a.send().players.find(p=>p.npc==='assistant')
 room._place(a.token,bot.x,bot.z+1.5);advance(500)
 a.send({assistant:{id:bot.id,order:'hire'}});await new Promise(r=>setTimeout(r,0));advance(50)
 let view=player(a.send(),bot.id).assistant
 assert.equal(view.mine,true);assert.equal(view.left,24*3600*1000)
 today+=23*3600*1000;advance(100);view=player(a.send(),bot.id).assistant
 assert.equal(view.left,3600*1000)
 today+=3600*1000;advance(100);await new Promise(r=>setTimeout(r,0))
 view=player(a.send(),bot.id).assistant;await new Promise(r=>setTimeout(r,0))
 assert.equal(view.owner,null);assert.equal(fired,'boss')
 // Hired again on load: the saved end time comes along.
 room.loadAssistants([{desk:bot.assistant.desk,uid:'boss',until:today+5000}])
 advance(100);assert.equal(player(a.send(),bot.id).assistant.left,5000)
})

test('비서봇 rides the bus with its owner: at the wheel by default, standing or sitting with 운전대 잡기 off, and gets off with them',async()=>{
 const {carSpawns,busDoorOutside}=await import('../shared/cars.mjs')
 const id=carSpawns.findIndex(c=>c.kind==='bus'),bus=carSpawns[id],door=busDoorOutside(bus)
 const {advance,connect,room}=scenario({assistants:true,onHire:()=>({gold:'0',price:1000,until:Date.now()+86400000})})
 const a=connect('주인',{uid:'boss'})
 const bot=a.send().players.find(p=>p.npc==='assistant')
 room._place(a.token,bot.x,bot.z+1.5);advance(500)
 a.send({assistant:{id:bot.id,order:'hire'}});await new Promise(r=>setTimeout(r,0));advance(50)
 toPlaza({room,advance},a)
 room._place(a.token,door.x,door.z);advance(500)
 assert.equal(player(a.send({interact:true,board:true}),a.id).bus,id)
 // It walks over to the door first (not in yet), then takes the wheel (운전대 잡기 is on by default).
 advance(100);let them=player(a.send(),bot.id)
 assert.equal(them.bus,-1,'still walking to the door');assert.equal(them.car,-1)
 for(let t=0;t<10000&&them.car!==id;t+=100){advance(100);them=player(a.send(),bot.id)}
 assert.equal(them.car,id,'at the bus wheel');assert.equal(them.seat,0)
 assert.equal(them.assistant.wheel,true,'운전대 잡기 shows as on')
 // 운전대 잡기 off (E window): it leaves the wheel and stands in the bus.
 advance(100);a.send({assistant:{id:bot.id,order:'nowheel'}})
 for(let t=0;t<3000&&them.car===id;t+=100){advance(100);them=player(a.send(),bot.id)}
 assert.equal(them.car,-1);assert.equal(them.bus,id,'standing in the bus instead');assert.equal(them.assistant.wheel,false)
 // The owner sits down (F by a seat): the robot takes a seat near them; up again, it stands.
 {const {vehicles}=await import('../shared/cars.mjs');const {busToWorld}=await import('../shared/cars.mjs')
  const [,along]=vehicles.bus.seatsAt[3],aisle=busToWorld(bus,0,along)
  advance(100);room._place(a.token,aisle.x,aisle.z);advance(200)}
 let me=player(a.send({interact:true}),a.id)
 for(let t=0;t<600&&me.car!==id;t+=100){advance(100);me=player(a.send({interact:true}),a.id)}
 assert.equal(me.car,id,'the owner is sitting');assert.ok(me.seat>0)
 for(let t=0;t<1000;t+=100){advance(100);them=player(a.send(),bot.id)}
 assert.equal(them.car,id,'the robot sits too');assert.ok(them.seat>0&&them.seat!==me.seat)
 advance(500);me=player(a.send({interact:true}),a.id);assert.equal(me.car,-1);assert.equal(me.bus,id)
 for(let t=0;t<1000;t+=100){advance(100);them=player(a.send(),bot.id)}
 assert.equal(them.bus,id,'standing again beside the owner');assert.equal(them.car,-1)
 // The owner walks back to the door and gets off: so does the robot.
 {const {busToWorld,busDoorInside}=await import('../shared/cars.mjs'),at=busToWorld(bus,busDoorInside.side,busDoorInside.along);advance(100);room._place(a.token,at.x,at.z)}
 for(let i=0;i<3;i++){advance(200);a.send()}
 advance(500);assert.equal(player(a.send({interact:true,board:true}),a.id).bus,-1)
 advance(200);them=player(a.send(),bot.id)
 assert.equal(them.bus,-1);assert.equal(them.car,-1)
})

test('비서봇 waits in friendly mode until hired: in the 봇 SHOP (무적 구역) a hit lands on nothing',()=>{
 const {room,advance,connect}=scenario({assistants:true}),a=connect('장난꾼')
 const bot=a.send().players.find(p=>p.npc==='assistant')
 room._place(a.token,bot.x,bot.z+1.2);advance(300)
 const yaw=Math.atan2(bot.x-bot.x,bot.z-(bot.z+1.2))
 a.send({attack:true,yaw});advance(400)
 let frame
 for(let t=0;t<3000;t+=100){advance(100);frame=a.send({yaw})}
 const waiting=player(frame,bot.id)
 assert.equal(waiting.hp,bot.hp,'the 봇 SHOP is a haven')
 assert.ok(!waiting.angry)
 assert.equal(waiting.attack,bot.attack)
 assert.equal(player(frame,a.id).hp,maxHealth)
})

test('비서봇 on 호위 knocks out whoever hit you once, and leaves them be when they are back',async()=>{
 const {room,advance,connect}=scenario({assistants:true,onHire:()=>({gold:'0',price:1000,until:Date.now()+86400000})})
 const a=connect('주인',{uid:'boss'}),b=connect('싸움꾼')
 let frame=a.send()
 const bot=frame.players.find(p=>p.npc==='assistant')
 room._place(a.token,bot.x,bot.z+1.5);advance(500)
 a.send({assistant:{id:bot.id,order:'hire'}});await new Promise(r=>setTimeout(r,0));advance(500)
 toPlaza({room,advance},a);b.send()
 a.send({assistant:{id:bot.id,order:'guard'}});advance(500)
 // b keeps punching the owner until the 비서봇 knocks b out.
 let down=-1
 for(let t=0;t<30000&&down<0;t+=100){
  advance(100);frame=a.send()
  const me=player(frame,a.id),them=player(frame,b.id)
  if(them.hp<=0||them.respawning){down=t;break}
  if(t%500===0){room._place(b.token,me.x,me.z+1.1);advance(10);b.send({attack:true,yaw:Math.PI})}
  if(me.hp<maxHealth*.3)room._place(a.token,me.x,me.z)
 }
 assert.ok(down>=0,'the 비서봇 knocked b out')
 // While b waits to respawn, the robot stays calm.
 for(let t=0;t<9000;t+=100){advance(100);frame=a.send();b.send()}
 assert.equal(player(frame,b.id).hp,0)
 for(let t=0;t<1200;t+=100){advance(100);frame=a.send();b.send()}
 assert.ok(player(frame,b.id).hp>0,'b is back')
 assert.equal(player(frame,bot.id).angry,false)
})

test('a 비서봇 never hits back at a player who hits it (친화 모드), hired or not',async()=>{
 const {room,advance,connect}=scenario({assistants:true,onHire:()=>({gold:'0',price:1000,until:Date.now()+86400000})})
 const a=connect('장난꾼'),owner=connect('주인',{uid:'boss'})
 toPlaza({room,advance},a)
 const bot=a.send().players.find(p=>p.npc==='assistant')
 room._place(owner.token,bot.x,bot.z+1.5);advance(300)
 owner.send({assistant:{id:bot.id,order:'hire'}});await new Promise(r=>setTimeout(r,0));advance(300)
 toPlaza({room,advance},owner)
 owner.send({assistant:{id:bot.id,order:'stay'}});advance(100)
 const at=player(owner.send(),bot.id);Object.assign(bot,{x:at.x,z:at.z})
 room._place(a.token,at.x,at.z-1.2);advance(300)
 const before=a.send(),hp=player(before,a.id).hp,botHp=player(before,bot.id).hp
 room._hurt(bot.id,30,a.token);advance(300)
 let frame
 for(let t=0;t<3000;t+=100){advance(100);frame=a.send()}
 const them=player(frame,bot.id)
 assert.ok(them.hp<botHp,'it was hit')
 assert.notEqual(them.angry,true)
 assert.equal(player(frame,a.id).hp,hp,'no swing back')
 assert.ok(Math.hypot(them.x-at.x,them.z-at.z)<.5,'stays where it was told')
})

test('비서봇 takes a seat other than the wheel when someone else is driving',async()=>{
 const {carSpawns}=await import('../shared/cars.mjs')
 const {room,advance,connect}=scenario({assistants:true,onHire:()=>({gold:'0',price:1000,until:Date.now()+86400000})})
 const a=connect('주인',{uid:'boss'}),b=connect('기사')
 const bot=a.send().players.find(p=>p.npc==='assistant')
 room._place(a.token,bot.x,bot.z+1.5);advance(300)
 a.send({assistant:{id:bot.id,order:'hire'}});await new Promise(r=>setTimeout(r,0));advance(300)
 toPlaza({room,advance},a)
 const id=carSpawns.findIndex(c=>c.kind==='retona'),car=carSpawns[id]
 room._place(b.token,car.x,car.z+3);advance(100);b.send({interact:true,board:true});advance(100);b.send({vehicleSeat:0});advance(300)
 room._place(a.token,car.x,car.z+3);advance(600);a.send({interact:true,board:true});advance(100)
 let frame=a.send(),them=player(frame,bot.id)
 assert.equal(them.car,-1,'walks over first')
 for(let t=0;t<10000&&them.car<0;t+=100){advance(100);b.send();frame=a.send();them=player(frame,bot.id)}
 const me=player(frame,a.id)
 assert.equal(player(frame,b.id).seat,0);assert.equal(me.car,id);assert.notEqual(me.seat,0)
 assert.equal(them.car,id);assert.notEqual(them.seat,0);assert.notEqual(them.seat,me.seat)
})

test('시민봇 hit by a 비서봇 hits the 비서봇 back',async()=>{
 const {room,advance,connect}=scenario({assistants:true,citizens:1}),a=connect('주인',{uid:'boss'})
 let frame=a.send()
 const bot=frame.players.find(p=>p.npc==='assistant'),citizen=frame.players.find(p=>p.npc==='citizen')
 room._place(a.token,bot.x,bot.z+1.5);advance(500)
 a.send({assistant:{id:bot.id,order:'hire'}});await new Promise(r=>setTimeout(r,0));advance(500)
 toPlaza({room,advance},a)
 a.send({assistant:{id:bot.id,order:'stay'}});advance(500)
 const helper=room._find(bot.id),target=room._find(citizen.id)
 assert.equal(helper.order,'stay')
 room._place(helper.token,8,16.1,0)
 room._place(target.token,8,15,0)
 // Give the citizen one attacker so its independent target choice cannot hide the retaliation.
 room._hurt(citizen.id,1,helper.token)
 assert.equal(target.mind.chase,helper)
 for(let t=0;t<2000;t+=100){
  advance(100);frame=a.send()
  if(player(frame,bot.id).hitWeapon==='baton'&&player(frame,bot.id).hp<player(frame,bot.id).maxHp)break
 }
 const hit=player(frame,bot.id)
 assert.equal(hit.hitWeapon,'baton')
 assert.ok(hit.hp<hit.maxHp,'the 시민봇 hit the 비서봇')
})

// AI 오리: a fake brain stands in for Claude Haiku (server/game/duck-brain.mjs).
// The 봇 SHOP is by the river; hired helpers come along to the open ground north of the fountain,
// where these tests were written (they hop to their owner's side when far).
function toPlaza(s,who,ms=3000){s.room._place(who.token,8,12,0);for(let t=0;t<ms;t+=100){s.advance(100);who.send()}s.advance(100)}
function duckScenario(answer){
 const asked=[]
 const brain=async view=>{asked.push(view);return {say:'꽥!',actions:[],persona:'',name:'',usd:.0002,...answer(view.heard,view)}}
 const s=scenario({aiDucks:true,duckBrain:brain,citizens:1})
 const settle=async ms=>{for(let t=0;t<ms;t+=100){s.advance(100);await new Promise(r=>setTimeout(r,0))}}
 // Walk up to the first duck's spot and press 데려가기 in its window.
 const take=(who,stay=false)=>{s.room._place(who.token,duckHomes[0][0],duckHomes[0][1]+1.7,0);s.advance(500);who.send({aiduck:{no:0,order:'take'}});s.advance(100);if(!stay)toPlaza(s,who);return who.send()}
 return {...s,asked,settle,take}
}
const act=(kind,extra={})=>({do:kind,target:'',x:0,z:0,item:'',...extra})
const duckOf=frame=>frame.players.find(p=>p.npc==='aiduck'&&p.aiduck.no===0)

test('휴대폰 AI 오리: the owner puts it in their party and talks 1대1 (only they see it; it always listens)',async()=>{
 const s=duckScenario(heard=>({say:'응 '+heard}))
 const owner=s.connect('주인',{uid:'boss',admin:true}),other=s.connect('구경꾼',{uid:'other'})
 let frame=s.take(owner)
 assert.equal(frame.phone.duck.name,duckOf(frame).name);assert.equal(frame.phone.duck.party,false)
 assert.equal(other.send().phone.duck,null,'only the owner has it on their phone')
 s.advance(400);frame=owner.send({phone:{do:'duck',join:true}});s.advance(100);frame=owner.send()
 assert.equal(frame.phone.duck.party,true,'a party is made for it')
 assert.deepEqual(frame.phone.party.members.map(m=>[m.name,!!m.duck]),[['주인',false],[duckOf(frame).name,true]])
 // 1대1: the line and its answer go to the owner only, as a talk with "aiduck".
 s.advance(700);owner.send({chat:'안녕',chatTo:'aiduck'});await s.settle(300)
 frame=owner.send()
 const talk=frame.chat.filter(m=>m.channel==='friend'&&m.peer==='aiduck').map(m=>m.text)
 assert.deepEqual(talk,['안녕','응 안녕'])
 assert.ok(!other.send().chat.some(m=>/안녕/.test(m.text)),'nobody else hears it')
 // Out of the party again; the owner leaving the party takes it along too.
 s.advance(400);owner.send({phone:{do:'duck',join:false}});s.advance(100);frame=owner.send()
 assert.equal(frame.phone.duck.party,false);assert.equal(frame.phone.party.members.length,1)
 s.advance(400);owner.send({phone:{do:'duck',join:true}});s.advance(400);owner.send({phone:{do:'leave'}});s.advance(100)
 frame=owner.send();assert.equal(frame.phone.party,null);assert.equal(frame.phone.duck.party,false)
})

test('봇 SHOP: the free 비서봇 and AI 오리 wait behind the glass; hired, one hops out in front; let go, it goes back in',async()=>{
 const {room,advance,connect}=scenario({assistants:true,aiDucks:true,onHire:()=>({gold:'0',price:1000,until:Date.now()+86400000}),onFire:()=>{}})
 const a=connect('주인',{uid:'boss'})
 advance(200);let frame=a.send()
 const helpers=frame.players.filter(p=>p.npc==='assistant'||p.npc==='aiduck')
 assert.equal(helpers.length,5)
 for(const h of helpers)assert.ok(inBotShop(h.x,h.z),h.name+' waits in the case')
 const bot=helpers.find(p=>p.npc==='assistant')
 room._place(a.token,bot.x,shopGlassZ+.5);advance(500)
 a.send({assistant:{id:bot.id,order:'hire'}});await new Promise(r=>setTimeout(r,0));advance(100)
 let them=player(a.send(),bot.id)
 assert.ok(!inBotShop(them.x,them.z)&&them.z>shopGlassZ,'out in front of the glass')
 advance(500);a.send({assistant:{id:bot.id,order:'fire'}});await new Promise(r=>setTimeout(r,0));advance(50)
 for(let t=0;t<8000;t+=100){advance(100);them=player(a.send(),bot.id)}
 assert.equal(them.assistant.owner,null)
 assert.ok(inBotShop(them.x,them.z),'back in the case')
})

test('AI 오리 waits at its spot; only an admin takes it along from its window, which also sends it home (or /오리)',async()=>{
 const {advance,connect,settle,take}=duckScenario(()=>({}))
 const plain=connect('손님',{uid:'plain'})
 advance(200);let frame=plain.send()
 assert.equal(frame.players.filter(p=>p.npc==='aiduck').length,2)
 assert.equal(duckOf(frame).aiduck.owner,'')
 frame=take(plain);assert.equal(duckOf(frame).aiduck.owner,'',"not an admin: it stays free")
 assert.match(frame.chat.map(c=>c.text).join(' '),/관리자만/)
 const owner=connect('주인',{uid:'boss',admin:true})
 frame=take(owner);let duck=duckOf(frame)
 assert.equal(duck.aiduck.owner,'주인');assert.equal(duck.aiduck.mine,true)
 assert.equal(duckOf(plain.send()).aiduck.mine,false)
 for(let t=0;t<3000;t+=100){advance(100);frame=owner.send({x:1,z:0,yaw:Math.PI/2})}
 await settle(1500);frame=owner.send()
 const me=player(frame,owner.id);duck=duckOf(frame)
 assert.ok(Math.hypot(me.x-duck.x,me.z-duck.z)<5,'the duck keeps up')
 advance(700);owner.send({chat:'/오리',chatRequest:1});advance(100)
 assert.equal(duckOf(owner.send()).aiduck.owner,'')
 for(let t=0;t<8000;t+=100){advance(100);owner.send()}
 advance(100);duck=duckOf(owner.send());assert.ok(Math.hypot(duck.x-duckHomes[0][0],duck.z-duckHomes[0][1])<1,'back at its spot')
 frame=take(owner);assert.equal(duckOf(frame).aiduck.owner,'주인')
 assert.equal(duckOf(frame).aiduck.canTake,false)
 advance(500);owner.send({aiduck:{no:0,order:'stay'}});advance(100);assert.equal(duckOf(owner.send()).aiduck.order,'stay')
 advance(500);plain.send({aiduck:{no:0,order:'release'}});advance(100);assert.equal(duckOf(owner.send()).aiduck.owner,'주인',"not someone else's to send home")
 advance(500);owner.send({aiduck:{no:0,order:'release'}});advance(100)
 assert.equal(duckOf(owner.send()).aiduck.owner,'',"돌려보내기 sends it home")
})

test('AI 오리 answers its owner when called ("오리…" or its name), takes a new name, waits and dances when told',async()=>{
 const {advance,connect,settle,asked,take}=duckScenario(heard=>
  heard.includes('기다려')?{say:'여기 있을게',actions:[act('stay')]}:
  heard.includes('춤')?{actions:[act('emote',{item:'gangnam'}),act('jump')]}:
  {name:'꽥돌이'})
 const owner=connect('주인',{uid:'boss',admin:true}),other=connect('남',{uid:'other'})
 advance(300);take(owner);other.send()
 other.send({chat:'오리야 안녕',chatRequest:1});await settle(1500)
 assert.equal(asked.length,0,"someone else's line is not sent to the AI")
 owner.send({chat:'잘 지냈어?',chatRequest:1});await settle(1500)
 assert.equal(asked.length,0,'a line not for the duck costs nothing')
 advance(100);owner.send({chat:'오리야 이름은 꽥돌이',chatRequest:2});await settle(1500)
 assert.equal(asked.length,1);assert.equal(duckOf(owner.send()).name,'꽥돌이')
 advance(100);owner.send({chat:'꽥돌이 기다려',chatRequest:3});await settle(1500)
 const before=duckOf(owner.send())
 for(let t=0;t<2000;t+=100){advance(100);owner.send({x:1,z:0,run:true,yaw:Math.PI/2})}
 advance(100);let frame=owner.send(),duck=duckOf(frame)
 assert.ok(Math.hypot(duck.x-before.x,duck.z-before.z)<1.5,'it stays');assert.ok(Math.hypot(player(frame,owner.id).x-duck.x,player(frame,owner.id).z-duck.z)>8)
 advance(100);owner.send({chat:'춤춰',chatRequest:4});await settle(2500)
 duck=duckOf(owner.send());assert.equal(duck.emote,'gangnam');assert.ok(duck.jumps>before.jumps)
})

test('AI 오리 rests once an hour of answers reaches the cost cap',async()=>{
 const {advance,connect,settle,asked,take}=duckScenario(()=>({usd:.06}))
 const owner=connect('주인',{uid:'boss',admin:true})
 await settle(300);take(owner)
 for(let n=1;n<=3;n++){advance(100);owner.send({chat:'오리야 놀자 '+n,chatRequest:n});await settle(1500)}
 assert.equal(asked.length,2,'the third line is not asked: 0.12 USD is past 0.10')
 const chat=owner.send().chat.map(c=>c.text).join(' ')
 assert.match(chat,/충전/)
})

test('AI 오리 goes home a minute after its owner leaves the game',async()=>{
 const {room,advance,connect,take}=duckScenario(()=>({}))
 const owner=connect('주인',{uid:'boss',admin:true}),watcher=connect('구경')
 advance(200);take(owner)
 assert.equal(duckOf(watcher.send()).aiduck.owner,'주인')
 room.leave(owner.token)
 for(let t=0;t<30000;t+=500){advance(500);watcher.send()}
 advance(100);assert.equal(duckOf(watcher.send()).aiduck.owner,'주인','it waits a while first')
 for(let t=0;t<35000;t+=500){advance(500);watcher.send()}
 advance(100);assert.equal(duckOf(watcher.send()).aiduck.owner,'')
})

// A hired 비서봇 (and, with duck, the AI 오리 too) for the owner `a`.
async function withHelpers(duck=false,answer=null){
 const duckBrain=answer&&(async view=>({say:'꽥!',actions:[],persona:'',name:'',usd:.0002,...answer(view.heard,view)}))
 const s=scenario({assistants:true,aiDucks:duck,duckBrain,onHire:()=>({gold:'0',price:1000,until:Date.now()+86400000})})
 const a=s.connect('주인',{uid:'boss',admin:true})
 const bot=a.send().players.find(p=>p.npc==='assistant')
 s.room._place(a.token,bot.x,bot.z+1.5);s.advance(500)
 a.send({assistant:{id:bot.id,order:'hire'}});await new Promise(r=>setTimeout(r,0));s.advance(50)
 let them=player(a.send(),bot.id)
 if(duck){s.room._place(a.token,duckHomes[0][0],duckHomes[0][1]+1.7,0);s.advance(500);a.send({aiduck:{no:0,order:'take'}});s.advance(100)}
 toPlaza(s,a)
 return {...s,a,bot:bot.id,duck:duck?a.send().players.find(p=>p.npc==='aiduck'&&p.aiduck.no===0).id:null}
}

test('비서봇 takes the camper wheel, and with 운전대 잡기 off stands up inside it, not out on the road',async()=>{
 const {carSpawns,busDoorOutside,camperInside}=await import('../shared/cars.mjs')
 const id=carSpawns.findIndex(c=>c.kind==='camper'),door=busDoorOutside(carSpawns[id])
 const {advance,room,a,bot}=await withHelpers()
 room._place(a.token,door.x,door.z);advance(200)
 assert.equal(player(a.send({interact:true,board:true}),a.id).bus,id)
 let them
 for(let t=0;t<10000;t+=100){advance(100);them=player(a.send(),bot);if(them.car===id)break}
 assert.equal(them.car,id);assert.equal(them.seat,0,'the robot comes in after the owner and takes the wheel')
 // The owner stays standing in the cabin: the robot keeps the wheel.
 for(let t=0;t<1000;t+=100){advance(100);them=player(a.send(),bot)}
 assert.equal(them.car,id);assert.equal(them.seat,0)
 // 운전대 잡기 off: it gets up from the wheel and stands inside, not out on the road.
 advance(100);a.send({assistant:{id:bot,order:'nowheel'}})
 for(let t=0;t<2000;t+=100){advance(100);them=player(a.send(),bot)}
 assert.equal(them.car,-1);assert.equal(them.bus,id,'the robot stands up inside');assert.equal(them.y,camperInside.floor)
})

test('비서봇 and AI 오리 swim after their owner into a lake',async()=>{
 const {lakes}=await import('../shared/terrain.mjs')
 const {swimmingAt}=await import('../shared/world.mjs')
 const lake=lakes[0]
 const {advance,room,a,bot,duck}=await withHelpers(true)
 // On the shore first (they catch up), then out in deep water.
 room._place(a.token,lake.x,lake.z-lake.r-6,0)
 for(let t=0;t<3000;t+=100){advance(100);a.send()}
 const wx=lake.x,wz=lake.z-lake.r+9
 room._place(a.token,wx,wz,0);for(let i=0;i<10;i++){advance(100);a.send()}advance(100)
 assert.ok(swimmingAt(wx,player(a.send(),a.id).y,wz),'the owner swims')
 let b,d
 for(let t=0;t<15000;t+=100){advance(100);const f=a.send();b=player(f,bot);d=player(f,duck)
  if(swimmingAt(b.x,b.y,b.z)&&swimmingAt(d.x,d.y,d.z)&&Math.hypot(b.x-wx,b.z-wz)<5&&Math.hypot(d.x-wx,d.z-wz)<8)break}
 assert.ok(swimmingAt(b.x,b.y,b.z),'the 비서봇 swims');assert.ok(Math.hypot(b.x-wx,b.z-wz)<5,'next to the owner')
 assert.ok(swimmingAt(d.x,d.y,d.z),'the duck swims');assert.ok(Math.hypot(d.x-wx,d.z-wz)<8,'in the line behind the robot')
})

test('AI 오리 knows what is going on: where its owner is, who hit them, the emote, swimming',async()=>{
 const {advance,connect,take,room,asked,settle}=duckScenario(()=>({}))
 const owner=connect('주인',{uid:'boss',admin:true}),b=connect('싸움꾼')
 advance(200);take(owner)
 // At the fountain: 싸움꾼 punches the owner, who waves.
 room._place(owner.token,0,-12,0);room._place(b.token,0,-13.2,0)
 let hp
 for(let i=0;i<5;i++){advance(100);hp=player(owner.send(),owner.id).hp;b.send({yaw:0})}
 for(let t=0;t<3000;t+=100){advance(100);b.send({attack:true,yaw:0});if(player(owner.send(),owner.id).hp<hp)break}
 advance(800);owner.send({emote:'wave'})
 advance(200);owner.send({chat:'오리야 나 맞았어?'});await settle(300)
 const v=asked.at(-1)
 assert.ok(v,'asked the brain')
 assert.match(v.owner.status,/싸움꾼에게 맞음/)
 assert.match(v.owner.status,/감정표현 손 흔들기/)
 assert.match(v.owner.where,/분수 광장|크리스마스트리/)
 assert.match(v.status,/체력/)
 // In the lake: swimming.
 const {lakes}=await import('../shared/terrain.mjs'),l=lakes[0]
 room._place(owner.token,l.x,l.z-l.r+9,0)
 for(let i=0;i<12;i++){advance(100);owner.send()}
 advance(3000);owner.send({chat:'오리야 나 뭐 하게?'});await settle(300)
 assert.match(asked.at(-1).owner.status,/수영 중/)
})

test('AI 오리 in the camper: takes the wheel from the 비서봇 when told to drive, and stands up inside when told to get up',async()=>{
 const {carSpawns,busDoorOutside}=await import('../shared/cars.mjs')
 const id=carSpawns.findIndex(c=>c.kind==='camper'),door=busDoorOutside(carSpawns[id])
 const {advance,room,a,bot,duck}=await withHelpers(true,heard=>heard.includes('운전')?{actions:[act('drive')]}:heard.includes('멈춰')?{actions:[act('stop')]}:heard.includes('일어나')?{actions:[act('stand'),act('follow',{target:'주인'})]}:{})
 const settle=async ms=>{for(let t=0;t<ms;t+=100){advance(100);a.send();await new Promise(r=>setTimeout(r,0))}}
 room._place(a.token,door.x,door.z);advance(200)
 assert.equal(player(a.send({interact:true,board:true}),a.id).bus,id)
 for(let i=0;i<5;i++){advance(50);a.send({x:1,z:0})}for(let i=0;i<6;i++){advance(50);a.send({x:0,z:1})}
 advance(500);let me=player(a.send({interact:true,useYaw:-Math.PI/2}),a.id)
 assert.equal(me.car,id,'the owner sits in the camper')
 let f,b,d
 for(let t=0;t<15000;t+=100){advance(100);f=a.send();b=player(f,bot);d=player(f,duck);if(b.car===id&&b.seat===0&&d.car===id)break}
 assert.equal(b.seat,0,'the 비서봇 has the wheel');assert.equal(d.car,id,'the duck sits in the camper too')
 // "운전해": the duck moves to the wheel, the 비서봇 makes way (and does not take it back).
 advance(100);a.send({chat:'오리야 운전해'});await settle(1500)
 advance(100);f=a.send();b=player(f,bot);d=player(f,duck)
 assert.equal(d.car,id);assert.equal(d.seat,0,'the duck drives');assert.notEqual(b.seat,0)
 // Nowhere named: off for a drive at once (the owner rides along), until told to stop.
 await settle(3000);advance(100);f=a.send()
 assert.equal(player(f,duck).seat,0);assert.ok(f.cars[id].auto,'driving around on its own')
 advance(100);a.send({chat:'오리야 멈춰'});await settle(4000)
 advance(100);f=a.send();assert.ok(!f.cars[id].auto&&Math.abs(f.cars[id].speed)<1,'pulled over')
 // "소파에서 일어나": it stands on the camper floor, not out on the road.
 advance(100);a.send({chat:'오리야 소파에서 일어나'});await settle(1500)
 advance(100);f=a.send();d=player(f,duck)
 assert.equal(d.car,-1);assert.equal(d.bus,id,'standing inside the camper')
 await settle(2000);advance(100);d=player(a.send(),duck)
 assert.equal(d.bus,id,'and stays up')
})

test('AI 오리 rides the bus like the 비서봇 and queues behind it on foot instead of standing on it',async()=>{
 const {carSpawns,busDoorOutside}=await import('../shared/cars.mjs')
 const {advance,room,a,bot,duck}=await withHelpers(true)
 // On foot: a line — owner, 비서봇, AI 오리.
 for(let t=0;t<4000;t+=100){advance(100);a.send({x:1,z:0,yaw:Math.PI/2})}
 let frame
 for(let t=0;t<3000;t+=100){advance(100);frame=a.send()}
 const me=player(frame,a.id),b=player(frame,bot),d=player(frame,duck)
 assert.ok(Math.hypot(b.x-d.x,b.z-d.z)>1.4,'not on top of each other')
 assert.ok(Math.hypot(me.x-d.x,me.z-d.z)>Math.hypot(me.x-b.x,me.z-b.z),'the duck behind the robot')
 // The bus: both come in.
 const id=carSpawns.findIndex(c=>c.kind==='bus'),door=busDoorOutside(carSpawns[id])
 room._place(a.token,door.x,door.z);advance(500)
 assert.equal(player(a.send({interact:true,board:true}),a.id).bus,id)
 let dk
 for(let t=0;t<12000;t+=100){advance(100);dk=player(a.send(),duck);if(dk.bus===id)break}
 assert.equal(dk.bus,id,'the duck steps in too')
})

test('AI 오리 plays like a player: picks the seesaw from what it sees and rocks it, and plays 할리갈리 with its owner',async()=>{
 const {seats}=await import('../shared/plaza-interactions.mjs')
 const {cafeTables}=await import('../shared/boardgames.mjs')
 const {seesaw}=await import('../shared/terrain.mjs')
 const seen=[]
 const {advance,connect,take,room}=duckScenario((heard,view)=>{
  seen.push(view)
  if(heard.includes('시소')){const id=/시소\(S(\d+)/.exec(view.things)?.[1];return {actions:[act('sit',{target:'S'+id})]}}
  if(heard.includes('할리갈리'))return {actions:[act('sit',{item:'할리갈리'})]}
  return {}
 })
 const owner=connect('주인',{uid:'boss',admin:true})
 advance(200);take(owner)
 let n=0
 const wait=async(ms,each=()=>{})=>{let f;for(let t=0;t<ms;t+=100){advance(100);f=owner.send(each(f)??{});await new Promise(r=>setTimeout(r,0))}return f}
 const tell=async(text,ms)=>{advance(700);owner.send({chat:'오리야 '+text,chatRequest:++n});return wait(ms)}
 // 시소 타자: the seesaw is in its list of things to do; it walks over, sits, and rocks it.
 room._place(owner.token,seesaw.x,seesaw.z+4);await wait(3000)
 await tell('시소 타자',10000)
 assert.match(seen.at(-1).things,/시소\(S\d+/)
 let f=await wait(100),d=duckOf(f)
 assert.equal(seats[d.sitting]?.kind,'seesaw','on the seesaw')
 const tilts=[];await wait(4000,fr=>{if(fr)tilts.push(fr.rides.tilt)})
 assert.ok(Math.min(...tilts)<-.1&&Math.max(...tilts)>.1,'it goes up and down: '+Math.min(...tilts)+' '+Math.max(...tilts))
 // 할리갈리 하자: it sits at the table first (the 방장), starts once its owner sits, flips on its turn and rings.
 const table=cafeTables.findIndex(t=>t.game==='halligalli')
 room._place(owner.token,cafeTables[table].x+3.5,cafeTables[table].z+3.5);await wait(1000)
 await tell('할리갈리 하자',12000)
 d=duckOf(await wait(100))
 assert.equal(seats[d.sitting]?.table,table,'at the 할리갈리 table')
 const chair=seats.map((s,id)=>({...s,id})).find(s=>s.kind==='cafeChair'&&s.table===table&&s.id!==d.sitting&&Math.hypot(s.x-seats[d.sitting].x,s.z-seats[d.sitting].z)>2)
 room._place(owner.token,chair.x+Math.sin(chair.yaw+Math.PI)*.8,chair.z+Math.cos(chair.yaw+Math.PI)*.8);advance(500)
 f=owner.send({interact:true,interactId:1,useYaw:chair.yaw})
 assert.equal(player(f,owner.id).sitting,chair.id)
 f=await wait(4000)
 assert.equal(f.board.phase,'playing','the duck (방장) dealt the cards')
 // The owner flips on its own turn and never rings: the duck flips and rings by itself.
 let duckFlipped=false,duckRang=false
 for(let t=0;t<120000&&!(duckFlipped&&duckRang)&&f.board.phase==='playing';t+=100){
  const me=f.board.players.find(p=>p.me)
  advance(100);f=owner.send(me?.turn&&f.board.flipIn<=0?{boardFlip:true}:{})
  const dk=f.board.players.find(p=>p.id===d.id)
  if(dk&&dk.open>0)duckFlipped=true
  if(f.board.bell&&f.board.bell.name===d.name&&f.board.bell.ok)duckRang=true
  await new Promise(r=>setTimeout(r,0))
 }
 assert.ok(duckFlipped,'the duck flips its cards');assert.ok(duckRang,'the duck rings the bell on five')
 await tell('누가 먼저 쳤어?',500)
 assert.match(seen.at(-1).game,/내가 .+ 5개에 먼저 종/)
})

test('AI 오리 plays 야추 다이스 with its owner: sits at the table, starts, rolls, keeps dice and fills its boxes to the end',async()=>{
 const {seats}=await import('../shared/plaza-interactions.mjs')
 const {cafeTables}=await import('../shared/boardgames.mjs')
 const {bestBox}=await import('../game/yacht.mjs')
 const seen=[]
 const {advance,connect,take,room}=duckScenario((heard,v)=>{seen.push(v);return heard.includes('야추')?{actions:[act('sit',{item:'야추'})]}:{}})
 const owner=connect('주인',{uid:'boss',admin:true})
 advance(200);take(owner)
 const wait=async(ms,each=()=>{})=>{let f;for(let t=0;t<ms;t+=100){advance(100);f=owner.send(each(f)??{});await new Promise(r=>setTimeout(r,0))}return f}
 const table=cafeTables.findIndex(t=>t.game==='yacht')
 room._place(owner.token,cafeTables[table].x+3.5,cafeTables[table].z+3.5);await wait(1000)
 advance(700);owner.send({chat:'오리야 야추 하자',chatRequest:1});await wait(12000)
 let f=await wait(100),d=duckOf(f)
 assert.equal(seats[d.sitting]?.table,table,'at the 야추 table')
 const chair=seats.map((s,id)=>({...s,id})).find(s=>s.kind==='cafeChair'&&s.table===table&&s.id!==d.sitting)
 room._place(owner.token,chair.x+Math.sin(chair.yaw+Math.PI)*.8,chair.z+Math.cos(chair.yaw+Math.PI)*.8);advance(500)
 f=owner.send({interact:true,interactId:1,useYaw:chair.yaw});assert.equal(player(f,owner.id).sitting,chair.id)
 f=await wait(4000);assert.equal(f.board.phase,'playing','the duck (방장) started')
 // The owner rolls once and fills its best box; the duck plays its own turns.
 let held=false
 for(let t=0;t<200000&&f.board.phase==='playing';t+=100){
  const b=f.board,me=b.players.find(p=>p.me),duck=b.players.find(p=>p.id===d.id)
  if(duck?.turn&&b.held.some(Boolean))held=true
  advance(100);f=owner.send(me?.turn?(b.rolls?{boardAct:'score:'+bestBox(me.scores,b.dice)}:{boardAct:'roll'}):{})
  await new Promise(r=>setTimeout(r,0))
 }
 assert.equal(f.board.phase,'over')
 const duckCard=f.board.players.find(p=>p.id===d.id)
 assert.ok(Object.values(duckCard.scores).every(x=>x!=null),'the duck filled all twelve boxes');assert.ok(held,'it kept dice between rolls')
 assert.ok(f.board.winner)
 advance(100);owner.send({chat:'오리야 방금 몇 점 냈어?',chatRequest:2});await wait(300)
 assert.match(seen.at(-1).game,/내가 .+ 칸에 \d+점 기록/)
 assert.match(seen.at(-1).game,/판 종료/)
})

test('AI 오리 does a list of actions in order (walks to the carousel square, then gets on a horse as it comes round)',async()=>{
 const {seats}=await import('../shared/plaza-interactions.mjs')
 const {carousel}=await import('../shared/terrain.mjs')
 const {advance,connect,take,room}=duckScenario(()=>({actions:[act('go',{target:'회전목마 광장'}),act('sit',{item:'회전목마'})]}))
 const owner=connect('주인',{uid:'boss',admin:true})
 advance(200);take(owner)
 room._place(owner.token,carousel.x+3,carousel.z-30)
 for(let t=0;t<2000;t+=100){advance(100);owner.send();await new Promise(r=>setTimeout(r,0))}
 advance(700);owner.send({chat:'오리야 회전목마 타자',chatRequest:1})
 let d
 for(let t=0;t<30000;t+=100){advance(100);d=duckOf(owner.send());await new Promise(r=>setTimeout(r,0));if(d.sitting>=0)break}
 assert.equal(seats[d.sitting]?.kind,'horse','on a carousel horse')
})

test('AI 오리 does what it is told: drives, sits on a bench (and gets up), and fights its owner when asked',async()=>{
 // Where it drives on its own is picked at random: the same pick every run here.
 const random=Math.random;let seed=1;Math.random=()=>(seed=seed*16807%2147483647)/2147483647
 try{
 const {carSpawns}=await import('../shared/cars.mjs')
 const {seats}=await import('../shared/plaza-interactions.mjs')
 const {advance,connect,take,room}=duckScenario((heard,view)=>
  // Somewhere well away from where the car stands now (its own drive may have ended anywhere).
  heard.includes('광장까지')?{actions:[act('drive',{target:view.places.filter(p=>Math.hypot(p.x-view.x,p.z-view.z)>60)[0]?.label??'분수 광장'})]}:
  heard.includes('운전')?{actions:[act('drive')]}:
  heard.includes('멈춰')?{actions:[act('stop')]}:
  heard.includes('벤치')?{actions:[act('sit',{item:'bench'})]}:
  heard.includes('싸우')?{actions:[act('attack',{target:'주인'})]}:
  {actions:[act('follow')]})
 const owner=connect('주인',{uid:'boss',admin:true})
 advance(200);take(owner)
 let n=0
 // Waiting while the owner stays online (sends input now and then).
 const wait=async ms=>{for(let t=0;t<ms;t+=100){advance(100);owner.send();await new Promise(r=>setTimeout(r,0))}}
 const tell=async(text,ms)=>{advance(700);owner.send({chat:'오리야 '+text,chatRequest:++n});await wait(ms)}
 const duckNow=()=>{advance(50);return duckOf(owner.send())}
 // 운전해: into the driver's seat of the nearest car.
 const car=carSpawns.findIndex(c=>c.kind==='car')
 room._place(owner.token,carSpawns[car].x+3.5,carSpawns[car].z);await wait(1500)
 await tell('운전해',8000)
 let d=duckNow();assert.ok(d.car>=0,'it gets in');assert.equal(d.seat,0,'at the wheel')
 // Nowhere named: it does not ask — it picks a place itself and drives off (once nobody stands by the car).
 let at={x:d.x,z:d.z}
 room._place(owner.token,at.x+30,at.z+30);await wait(6000)
 d=duckNow();assert.equal(d.seat,0)
 assert.ok(Math.hypot(d.x-at.x,d.z-at.z)>8,'it drives off on its own: '+JSON.stringify([at,d.x,d.z]))
 // 멈춰: it pulls over and stays at the wheel.
 await tell('멈춰',4000)
 const parked=duckNow();await wait(2000);d=duckNow()
 assert.equal(d.seat,0);assert.ok(Math.hypot(d.x-parked.x,d.z-parked.z)<1,'stopped')
 // Told a place: it drives off there.
 at={x:d.x,z:d.z}
 room._place(owner.token,at.x+30,at.z+30)
 await tell('분수 광장까지 운전해 줘',6000)
 d=duckNow();assert.equal(d.seat,0)
 assert.ok(Math.hypot(d.x-at.x,d.z-at.z)>8,'the car moved: '+JSON.stringify([at,d.x,d.z]))
 await tell('그만 멈춰',100)
 // 벤치에 앉아: gets out, walks to a bench and sits.
 const bench=seats.findIndex(s=>s.kind==='bench')
 room._place(owner.token,seats[bench].x+2,seats[bench].z+2);await wait(500)
 // Pulled over, it stays at the wheel; 따라와 brings it out to the owner.
 assert.equal(duckNow().seat,0)
 await tell('따라와',4000)
 await tell('벤치에 앉아',12000)
 d=duckNow();assert.equal(d.car,-1);assert.ok(d.sitting>=0,'sitting on a bench')
 // 따라와: gets up again.
 await tell('따라와',2000)
 d=duckNow();assert.equal(d.sitting,-1)
 // 나랑 싸우자: it attacks its owner.
 advance(100);const hp=player(owner.send(),owner.id).hp
 await tell('나랑 싸우자',6000)
 advance(100);assert.ok(player(owner.send(),owner.id).hp<hp,'the owner was hit')
 }finally{Math.random=random}
})

test('휴대폰: movement and the handheld poses are visible to another player',()=>{
 const {room,advance,connect}=scenario(),a=connect(),b=connect()
 room._place(a.token,60,60)
 a.send({phoneOpen:true,phonePose:'read',x:1})
 advance(220)
 const reading=player(b.send(),a.id)
 assert.equal(reading.phonePose,'read')
 assert.ok(reading.x>60.3)
 advance(55)
 a.send({phonePose:'camera'})
 assert.equal(player(b.send(),a.id).phonePose,'camera')
 advance(55)
 a.send({phonePose:'shoot'})
 assert.equal(player(b.send(),a.id).phonePose,'shoot')
 advance(55)
 a.send()
 assert.equal(player(b.send(),a.id).phonePose,undefined)
})

test('휴대폰: friends by nickname, gold to a friend, parties and the paid car call',async()=>{
 const {memoryStoreForTests}=await import('../db/postgres.mjs')
 const store=memoryStoreForTests()
 await store.createSession('ha',{sub:'ua',name:'A',email:'a@x'});await store.nickname('ua','오리왕')
 await store.createSession('hb',{sub:'ub',name:'B',email:'b@x'});await store.nickname('ub','거위')
 await store.giveGold('ua',5000)
 const {room,advance,connect}=scenario({phoneStore:store})
 const a=connect('오리왕',{uid:'ua',gold:'5000',gear:['myCar']}),b=connect('거위',{uid:'ub',gold:'0'}),g=connect('게스트',{uid:'gx',guest:true,gold:'100'})
 const step=async(who,command={})=>{advance(300);who.send(command);await settle();await settle();advance(300);return who.send({phoneOpen:true})}
 let frame=await step(g,{phone:{do:'friend',name:'오리왕'}})
 assert.equal(frame.phone.member,false);assert.match(frame.phone.notice.text,/구글 계정/)
 assert.equal(player(frame,g.id).guest,true)
 assert.equal(player(frame,a.id).guest,undefined)
 frame=await step(a,{phone:{do:'friend',name:'없는사람'}});assert.match(frame.phone.notice.text,/없어요/)
 frame=await step(a,{phone:{do:'friend',name:'거위'}});assert.match(frame.phone.notice.text,/요청을 보냈어요/)
 frame=await step(b);assert.deepEqual(frame.phone.friends.map(f=>[f.name,f.state]),[['오리왕','incoming']])
 frame=await step(b,{phone:{do:'answer',uid:'ua',accept:true}});assert.match(frame.phone.notice.text,/친구가 됐어요/)
 frame=await step(a);assert.deepEqual(frame.phone.friends.map(f=>[f.name,f.state,f.online]),[['거위','friend',true]])
 frame=await step(a,{phone:{do:'gift',uid:'ub',amount:1500}})
 assert.equal(frame.gold,'5000')
 frame=await step(b);assert.equal(frame.gold,'0')
 // 전화: the friend's screen rings (even with the phone put away); answered, both open the talk.
 frame=await step(a,{phone:{do:'call',uid:'ub'}});assert.deepEqual([frame.phone.call.role,frame.phone.call.name],['out','거위'])
 frame=await step(b);assert.deepEqual([frame.phone.call.role,frame.phone.call.name,frame.phone.call.uid],['in','오리왕','ua'])
 frame=await step(b,{phone:{do:'pickUp',accept:true}});assert.equal(frame.phone.call,null);assert.deepEqual([frame.phone.talk.uid,frame.phone.talk.name],['ua','오리왕'])
 frame=await step(a);assert.equal(frame.phone.call,null);assert.deepEqual([frame.phone.talk.uid,frame.phone.talk.name],['ub','거위'])
 // Turned down, and left ringing: missed (the one called is told who it was).
 frame=await step(a,{phone:{do:'call',uid:'ub'}});frame=await step(b,{phone:{do:'pickUp',accept:false}})
 frame=await step(a);assert.equal(frame.phone.call,null);assert.match(frame.phone.notice.text,/받지 않았어요/)
 frame=await step(a,{phone:{do:'call',uid:'ub'}});for(let i=0;i<8;i++){advance(2700);a.send();b.send()}
 frame=await step(b);assert.equal(frame.phone.call,null);assert.match(frame.phone.notice.text,/오리왕 님의 부재중 전화/)
 frame=await step(a);assert.match(frame.phone.notice.text,/받지 않았어요/)
 // Party: invite, join, leave.
 frame=await step(a,{phone:{do:'invite',id:b.id}});assert.equal(frame.phone.party.members.length,1)
 frame=await step(b);assert.equal(frame.phone.invites.length,1)
 frame=await step(b,{phone:{do:'join',party:frame.phone.invites[0].party}})
 assert.deepEqual(frame.phone.party.members.map(m=>m.name).sort(),['거위','오리왕'])
 frame=await step(a,{phone:{do:'kick',id:b.id}});assert.equal(frame.phone.party.members.length,1)
 frame=await step(b);assert.equal(frame.phone.party,null)
 // 내 차 호출 costs 100G.
 room._place(a.token,60,60);advance(1600)
 frame=await step(a,{phone:{do:'callCar',car:'myCar'}})
 assert.equal(frame.gold,'4900');assert.ok(frame.cars.some(c=>c.owner===a.id))
 frame=await step(b,{phone:{do:'callCar',car:'myCar'}});assert.match(frame.phone.notice.text,/가지고 있는 차가 아니에요/);assert.equal(frame.gold,'0')
})
test('채팅: 파티 채팅 reaches only the party (Tab in the chat box), 친구 대화 only the two friends',async()=>{
 const {memoryStoreForTests}=await import('../db/postgres.mjs')
 const store=memoryStoreForTests()
 await store.createSession('ha',{sub:'ua',name:'A',email:'a@x'});await store.nickname('ua','오리왕')
 await store.createSession('hb',{sub:'ub',name:'B',email:'b@x'});await store.nickname('ub','거위')
 await store.createSession('hc',{sub:'uc',name:'C',email:'c@x'});await store.nickname('uc','백조')
 const {advance,connect}=scenario({phoneStore:store})
 const a=connect('오리왕',{uid:'ua',gold:'0'}),b=connect('거위',{uid:'ub',gold:'0'}),c=connect('백조',{uid:'uc',gold:'0'})
 let request=0
 // Everyone else keeps sending too (an idle duck leaves the plaza); unread lines wait for them.
 const ping=who=>{for(const p of [a,b,c])if(p!==who)p.send()}
 const step=async(who,command={})=>{advance(700);ping(who);const frame=who.send(command);await settle();await settle();return frame}
 const say=(who,text,chatTo)=>step(who,{chat:text,chatRequest:++request,...(chatTo?{chatTo}:{})})
 const heard=async(who)=>{advance(700);ping(who);return who.send({phoneOpen:true}).chat.filter(m=>!m.system).map(m=>[m.channel??'all',m.from,m.text,m.peer,m.peerName])}
 // Without a party, a party line is not said to anyone.
 await say(a,'혼잣말','party')
 assert.ok(!(await heard(b)).some(m=>m[2]==='혼잣말'))
 assert.ok((await step(a)).chat.some(m=>m.system&&/파티에 들어가 있지 않아요/.test(m.text)))
 // A party of 오리왕 and 거위: 백조 does not hear it.
 await step(a,{phone:{do:'invite',id:b.id}})
 const invites=(await step(b,{phoneOpen:true})).phone.invites
 await step(b,{phone:{do:'join',party:invites[0].party}})
 await say(b,'파티 안녕','party')
 assert.ok((await heard(a)).some(m=>m[0]==='party'&&m[2]==='파티 안녕'))
 assert.ok(!(await heard(c)).some(m=>m[2]==='파티 안녕'))
 // 친구 대화 only between friends who are both here.
 await say(a,'몰래','ub')
 assert.ok(!(await heard(b)).some(m=>m[2]==='몰래'),'not friends yet')
 await step(a,{phone:{do:'friend',name:'거위'}});await step(b,{phone:{do:'answer',uid:'ua',accept:true}})
 await step(a,{phoneOpen:true});await step(b,{phoneOpen:true});await settle();await settle()
 await say(a,'친구야','ub')
 assert.deepEqual((await heard(b)).find(m=>m[2]==='친구야'),['friend','오리왕','친구야','ua','오리왕'])
 assert.deepEqual((await heard(a)).find(m=>m[2]==='친구야'),['friend','오리왕','친구야','ub','거위'])
 assert.ok(!(await heard(c)).some(m=>m[2]==='친구야'))
 // Everyone still hears the plaza's own chat.
 await say(c,'모두 안녕')
 assert.ok((await heard(a)).some(m=>m[0]==='all'&&m[2]==='모두 안녕'))
})

test('몬스터 빌딩: monsters keep to their floor, a fall returns you to the plaza, gold for each one beaten and 관리인의 의뢰',async()=>{
 const {dungeonMonsters,keeper,dungeon,keeperDesk,monsterKinds,hunts,inMonsterRoom}=await import('../shared/dungeon.mjs')
 const {spawnPoints}=await import('../shared/world.mjs')
 const {toWorld,storey}=await import('../shared/buildings.mjs')
 let gold=100
 const {room,advance,connect}=scenario({dungeonNpcs:true,onLoot:async(uid,amount)=>(gold+=amount)})
 const settle=()=>new Promise(resolve=>setImmediate(resolve))
 const a=connect('모험가',{uid:'hero',gold:'100'})
 let frame=a.send()
 const monsters=frame.players.filter(p=>p.monster)
 assert.equal(monsters.length,dungeonMonsters.length)
 assert.ok(frame.players.some(p=>p.name===keeper.name&&p.talk&&p.invincible))
 assert.ok(monsters.every(m=>!m.talk&&m.attitude==='hostile'))
 // Up on 2층 a slime comes for you, and only there.
 const slime=dungeonMonsters.find(m=>m.kind==='slime')
 room._place(a.token,slime.x+3,slime.z,slime.y)
 for(let i=0;i<30;i++){advance(100);frame=a.send()}
 const me=()=>player(frame,a.id)
 assert.ok(me().hp<me().maxHp,'hit by a slime')
 for(let i=0;i<60;i++){advance(100);frame=a.send()}
 for(const m of frame.players.filter(p=>p.monster)){
  const floor=Math.round(m.y/storey)
  assert.equal(floor,m.monster==='slime'?1:2,m.name+' stays on its floor')
  assert.ok(inMonsterRoom(m.x,m.z),m.name+' stays in its room')
 }
 // Beaten with no home: back at the fountain with full health, nothing lost.
 for(let i=0;i<400&&me().hp>0;i++){advance(100);frame=a.send()}
 assert.equal(me().hp,0)
 for(let i=0;i<10;i++){advance(1000);frame=a.send()}
 assert.ok(spawnPoints.some(([x,z])=>Math.hypot(me().x-x,me().z-z)<.5)&&me().y===0,'gets up by the fountain')
 assert.equal(me().hp,me().maxHp)
 // 관리인: a hunting job.
 const [fx,fz]=toWorld(dungeon,keeperDesk.x,keeperDesk.z+keeperDesk.d+.6)
 room._place(a.token,fx,fz,0);advance(100)
 const face=Math.atan2(keeper.x-fx,keeper.z-fz)
 frame=a.send({interact:true,useYaw:face,yaw:face});advance(100);frame=a.send()
 const job=hunts[0]
 assert.deepEqual(frame.quests.map(q=>[q.id,q.title]),[[-1,job.title]])
 // Beating monsters: gold for each (the server's onLoot), and the job counts them.
 const kind=monsterKinds[job.monster]
 for(let n=0;n<job.count;n++){
  const target=frame.players.find(p=>p.monster===job.monster&&p.hp>0)
  room._place(a.token,target.x,target.z+1,target.y);advance(50)
  room._hurt(target.id,kind.hp,a.token);advance(50);await settle();frame=a.send()
 }
 assert.equal(gold,100+kind.gold*job.count)
 assert.equal(frame.gold,String(gold))
 assert.match(frame.quests[0].goal,/돌아가/)
 room._place(a.token,fx,fz,0);advance(1500)
 frame=a.send({interact:true,useYaw:face,yaw:face});advance(100);await settle();frame=a.send()
 assert.equal(gold,100+kind.gold*job.count+job.reward)
 assert.ok(frame.chat.some(c=>c.text.includes('퀘스트 완료: '+job.title)))
 assert.deepEqual(frame.quests,[])
 // The next job is the second one.
 advance(1500);frame=a.send({interact:true,useYaw:face,yaw:face});advance(100);frame=a.send()
 assert.equal(frame.quests[0]?.title,hunts[1].title)
})

test('크레이지 베이: the indoor tube rental lends tubes, dolphins and two-seat rafts to carry off',async()=>{
 const {tubeRental,tubeShop}=await import('../shared/waterpark.mjs')
 const {carSpawns,vehicles,isTube,driveCar,vehicleName}=await import('../shared/cars.mjs')
 assert.equal(vehicles.raft.seats,2)
 assert.equal(vehicleName('raft'),'2인용 고무보트')
 assert.ok(isTube({kind:'raft'}))
 for(const [x,z] of [...tubeRental.tubes,...tubeRental.dolphins,...tubeRental.rafts])assert.ok(carSpawns.some(c=>Math.hypot(c.x-x,c.z-z)<.01))
 assert.ok(tubeRental.rafts.every(([,z])=>z>tubeShop.z+2),'in front of the counter')
 const {room,advance,connect}=scenario(),a=connect()
 const [rx,rz]=tubeRental.rafts[0]
 room._place(a.token,rx-1.6,rz,0)
 advance(300)
 let snap=a.send({interact:true,useYaw:Math.PI/2})
 const raft=snap.cars.find(c=>c.kind==='raft'&&Math.hypot(c.x-rx,c.z-rz)<3)
 advance(100);snap=a.send({x:1});advance(400);snap=a.send({x:1})
 const carried=snap.cars.find(c=>c.id===raft.id)
 assert.equal(carried.heldBy,a.id)
 // In the river it paddles along like a tube.
 const {lazyAt}=await import('../shared/waterpark.mjs')
 const p=lazyAt(40),boat={kind:'raft',x:p.x,z:p.z,yaw:0,speed:0}
 for(let i=0;i<20;i++)driveCar(boat,0,0,.05,[],false,undefined,false,{x:1,z:0})
 assert.ok(Math.hypot(boat.x-p.x,boat.z-p.z)>.5)
})

test('크레이지 베이: a water cannon turns with A/D, fires while Space is held and shoves who it hits',async()=>{
 const {waterCannons,cannonRange}=await import('../shared/waterpark.mjs')
 const {seats,firstCannonSeat}=await import('../shared/plaza-interactions.mjs')
 const {room,advance,connect}=scenario(),a=connect(),b=connect()
 const w=waterCannons[4],id=firstCannonSeat+4,seat=seats[id]
 assert.equal(seat.kind,'cannon')
 const ux=Math.sin(w.yaw),uz=Math.cos(w.yaw)
 room._place(a.token,seat.x-ux*.9,seat.z-uz*.9,0)
 room._place(b.token,w.x+ux*cannonRange*.5,w.z+uz*cannonRange*.5,0)
 advance(300)
 let frame=player(a.send({interact:true,useYaw:w.yaw}),a.id)
 assert.equal(frame.sitting,id)
 const before=player(b.send(),b.id)
 for(let i=0;i<8;i++){advance(50);a.send({fire:true})}
 const after=player(b.send(),b.id)
 assert.ok((after.x-before.x)*ux+(after.z-before.z)*uz>.4,'pushed along the stream')
 advance(50);let snap=a.send({fire:true})
 assert.equal(snap.rides.cannons[4][1],1)
 for(let i=0;i<10;i++){advance(50);snap=a.send({steer:1})}
 assert.ok(Math.abs(snap.rides.cannons[4][0]-w.yaw)>.3,'turned')
 assert.equal(snap.rides.cannons[4][1],0)
})

test('크레이지 베이: the bucket pours on whoever stands under it and knocks them outwards',async()=>{
 const {bucketSplash,bucketCycle,bucketDump}=await import('../shared/waterpark.mjs')
 const {room,advance,connect}=scenario({clock:()=>bucketCycle*3+bucketCycle-bucketDump*.5}),a=connect()
 room._place(a.token,bucketSplash.x+1,bucketSplash.z,0)
 advance(300)
 const frame=player(a.send(),a.id)
 assert.ok(frame.x>bucketSplash.x+1.5,'knocked out from under the bucket: '+frame.x)
})

test('swimming with Shift (자유형) is a little faster than running through the water',async()=>{
 const {swimSprint,runSpeed,walkSpeed}=await import('../shared/world.mjs')
 assert.ok(swimSprint>1&&runSpeed*.55*swimSprint>runSpeed*.55&&runSpeed*.55*swimSprint<walkSpeed*1.2)
})

test('크레이지 베이: every water ride starts on a deck, runs down its track and ends in water',async()=>{
 const {waterRides,rideAt,rideStartAt,parkDepth,parkSolids}=await import('../shared/waterpark.mjs')
 const {groundAt}=await import('../shared/world.mjs')
 assert.ok(waterRides.length>=5)
 waterRides.forEach((r,id)=>{
  assert.equal(rideStartAt(r.start),id,r.name+' starts where it says')
  assert.ok(Math.abs(groundAt(r.start.x,r.start.z,r.start.y+.3)-r.start.y)<.05,r.name+' starts on a floor: '+groundAt(r.start.x,r.start.z,r.start.y+.3))
  const end=rideAt(id,r.duration)
  assert.ok(parkDepth(end.x,end.z)>.4,r.name+' ends in water')
  assert.ok(r.duration>2&&r.duration<40,r.name+' takes '+r.duration.toFixed(1)+' s')
 })
 void parkSolids
 const boom=waterRides.findIndex(r=>r.boomerang),loop=waterRides.findIndex(r=>r.tube)
 // The boomerango runs up its wall high, back down and up again before it settles.
 const ys=waterRides[boom].frames.map(f=>f[1]),low=ys.findIndex(y=>y<2)
 assert.ok(Math.max(...ys.slice(low))>12,'up the wall')
 const {frames,exit}=waterRides[boom]
 const turn=frames.findIndex(f=>f[0]>frames[0][0])
 assert.ok(turn>0)
 assert.deepEqual(exit[0],frames[turn-1].slice(0,3),'부메랑 월의 실제 회전 지점에서 퇴수로 시작')
 assert.deepEqual(exit[1],frames.at(-1).slice(0,3),'퇴수로 끝과 착수 지점 일치')
 // The aqua loop goes right over: the rider is upside down at the top.
 assert.ok(waterRides[loop].frames.some(f=>Math.abs(Math.abs(f[4])-Math.PI)<.3),'upside down')
})

test('크레이지 베이: climb the second tower and ride the boomerango into its pool',async()=>{
 const {rideTower,rideTowerLadder,waterRides,boomPool}=await import('../shared/waterpark.mjs')
 const id=waterRides.findIndex(r=>r.boomerang),ride=waterRides[id]
 const {room,advance,connect}=scenario(),a=connect()
 room._place(a.token,rideTowerLadder.x+.3,rideTowerLadder.face+.6,0)
 let frame
 for(let i=0;i<120;i++){advance(100);frame=player(a.send({x:.2,z:-.98}),a.id);if(frame.y>=rideTower.top-.01)break}
 assert.ok(frame.y>rideTower.top-.05,'climbed: '+frame.y.toFixed(2))
 room._place(a.token,ride.start.x,ride.start.z,ride.start.y)
 advance(100)
 frame=player(a.send({jump:true}),a.id)
 assert.equal(frame.ride,id)
 for(let i=0;i<ride.duration*2+6&&frame.sliding>=0;i++){advance(500);frame=player(a.send(),a.id)}
 advance(800);frame=player(a.send(),a.id)
 assert.equal(frame.sliding,-1)
 assert.ok(Math.abs(frame.x-boomPool.x)<boomPool.w&&Math.abs(frame.z-boomPool.z)<boomPool.d,'in the pool: '+frame.x.toFixed(1)+','+frame.z.toFixed(1))
})

test('크레이지 베이: the fortress has steps up to its slides, and a cannon on its deck',async()=>{
 const {fortressDecks,fortressSteps,waterRides,adventurePool,waterCannons}=await import('../shared/waterpark.mjs')
 const {groundAt}=await import('../shared/world.mjs')
 const {seats,firstCannonSeat}=await import('../shared/plaza-interactions.mjs')
 // Each step is at most a step up from the one before.
 let y=0
 for(const s of fortressSteps.slice(0,4)){assert.ok(s.top-y<=.42);y=s.top}
 assert.ok(fortressDecks[0].top-y<.01)
 const slides=waterRides.filter(r=>r.small)
 assert.equal(slides.length,2)
 for(const r of slides){const end=r.frames.at(-1);assert.ok(Math.abs(end[0]-adventurePool.x)<adventurePool.w&&Math.abs(end[2]-adventurePool.z)<adventurePool.d)}
 const deckCannon=waterCannons.findIndex(w=>w.y>3),seat=seats[firstCannonSeat+deckCannon]
 assert.ok(Math.abs(groundAt(seat.x,seat.z,seat.y)-fortressDecks[1].top)<.05,'the stool stands on the deck')
 const {room,advance,connect}=scenario(),a=connect()
 const r=slides[0],id=waterRides.indexOf(r)
 room._place(a.token,r.start.x,r.start.z,r.start.y)
 advance(100)
 let frame=player(a.send({jump:true}),a.id)
 assert.equal(frame.ride,id)
 for(let i=0;i<r.duration*2+3&&frame.sliding>=0;i++){advance(500);frame=player(a.send(),a.id)}
 advance(600);frame=player(a.send(),a.id)
 assert.equal(frame.sliding,-1)
 assert.ok(frame.y<.6)
})

test('크레이지 베이: a raft paddled into the conveyor is hauled up and shot down the wild river',async()=>{
 const {raftStart,raftDuration,raftPool,raftLift}=await import('../shared/waterpark.mjs')
 const {driveCar,aquaticY,onRapids}=await import('../shared/cars.mjs')
 const raft={kind:'raft',x:raftStart.x,z:raftStart.z+1,yaw:Math.PI,speed:0,vx:0,vz:0}
 driveCar(raft,0,0,.05,[],false,undefined,false,{x:0,z:-1})
 assert.ok(onRapids(raft),'the run started')
 let top=0
 for(let t=0;t<raftDuration+1;t+=.05){driveCar(raft,0,0,.05,[],false,undefined,false,{x:1,z:0});top=Math.max(top,aquaticY(raft))}
 assert.ok(top>raftLift.top-.5,'hauled to the top: '+top)
 assert.ok(!onRapids(raft))
 assert.ok(Math.abs(raft.x-raftPool.x)<raftPool.w&&Math.abs(raft.z-raftPool.z)<raftPool.d,'back in the pool')
 // Nobody aboard: a raft drifting there does not set off.
 const empty={kind:'raft',x:raftStart.x,z:raftStart.z,yaw:0,speed:0,vx:0,vz:0}
 driveCar(empty,0,0,.05,[],true)
 assert.ok(!onRapids(empty))
})

test('자동차 가게: 딜러봇 sells the listed cars at the desk only, and the bought one is the account\'s own',async()=>{
 const {dealerBot,dealerDesk,displayCars}=await import('../shared/dealer.mjs')
 const bought=[];let balance=6000
 const {room,advance,connect}=scenario({onBuyCar:async(uid,item)=>{
  bought.push(item);const price={myRetona:5000,myCar:3000}[item]
  if(balance<price)return {status:'poor',gold:String(balance),price}
  balance-=price;return {status:'ok',gold:String(balance),price}
 }})
 const a=connect('손님',{uid:'a',gold:'6000',owned:['fist']})
 const buy=async item=>{advance(800);a.send({buy:'car:'+item});await settle();advance(50);return a.send()}
 room._place(a.token,dealerBot.x,dealerBot.z+6)
 let frame=await buy('myRetona')
 assert.equal(bought.length,0,'not from across the room');assert.match(frame.trade.text,/딜러봇 앞/)
 room._place(a.token,dealerBot.x,dealerDesk.z+dealerDesk.d+.8)
 frame=await buy('myBike')
 assert.equal(bought.length,0);assert.match(frame.trade.text,/팔지 않는/)
 frame=await buy('myRetona')
 assert.deepEqual(bought,['myRetona']);assert.equal(frame.trade.ok,true);assert.equal(frame.gold,'1000')
 frame=await buy('myRetona')
 assert.equal(bought.length,1,'never twice');assert.match(frame.trade.text,/이미/)
 frame=await buy('myCar')
 assert.equal(frame.trade.ok,false);assert.match(frame.trade.text,/모자라/)
 // The cars on show: sit in the driver's seat, press the gas, and it stays where it is.
 const show=frame.cars.filter(c=>c.display)
 assert.equal(show.length,displayCars.length)
 const car=show[0]
 room._place(a.token,car.x+2.2,car.z)
 advance(600);frame=a.send({interact:true,board:true,interactId:1,useYaw:-Math.PI/2})
 advance(300);frame=a.send({gas:1,steer:.5})
 for(let i=0;i<20;i++){advance(100);frame=a.send({gas:1,steer:.5})}
 const after=frame.cars.find(c=>c.id===car.id)
 assert.equal(player(frame,a.id).car,car.id,'sitting in it')
 assert.ok(Math.hypot(after.x-car.x,after.z-car.z)<.01,'it never moves')
})

test('잠수 카펫: lying under the blanket pays every minute while the account\'s daily hour lasts',async()=>{
 const {napSpots}=await import('../shared/nap.mjs')
 let paid=0
 const {room,advance,connect}=scenario({onNap:async()=>{paid++;return paid<=2?{status:'ok',gold:String(100+paid*5),minutes:paid}:{status:'full',gold:'110',minutes:60}}})
 const a=connect('잠꾸러기',{uid:'a',gold:'100',owned:['fist']})
 const spot=napSpots[0]
 room._place(a.token,spot.x+1.2,spot.z)
 advance(600);let frame=a.send({interact:true,interactId:1,useYaw:-Math.PI/2})
 advance(100);frame=a.send()
 assert.ok(player(frame,a.id).sitting>=0,'lying down')
 for(let i=0;i<62;i++){advance(1000);a.send();await settle()}
 assert.equal(paid,1,'one minute, one payment')
 for(let i=0;i<60;i++){advance(1000);a.send();await settle()}
 advance(50);frame=a.send()
 assert.equal(paid,2);assert.equal(frame.gold,'110')
 assert.deepEqual(frame.nap,{gold:10,max:300},'the display: 10 / 300 G')
 for(let i=0;i<130;i++){advance(1000);a.send();await settle()}
 assert.equal(paid,3,'full for the day: no more asking')
 advance(600);frame=a.send({interact:true,interactId:2})
 advance(100);frame=a.send()
 assert.equal(player(frame,a.id).sitting,-1,'gets up')
})

test('부동산: a home is bought at the keeper, one per account, and only the owner and guests go in',async()=>{
 const {halls,hallOf,hallPoint,villageHomes}=await import('../shared/realty.mjs')
 const {homeAt,homeExit,homeHouse}=await import('../shared/homes.mjs')
 const {house}=await import('../shared/world.mjs')
 const settle=()=>new Promise(resolve=>setImmediate(resolve))
 const states=['village1','village2','mansion'].map(home=>({home,price:home==='mansion'?100000:10000,forSale:true,owner:null,ownerName:null,guests:[]}))
 const bought=[];let guestCalls=[]
 const {room,advance,connect}=scenario({
  onBuyHome:async(uid,home)=>{bought.push([uid,home]);const s=states.find(h=>h.home===home);s.owner=uid;s.ownerName='집주인';return {status:'ok',gold:'0',price:s.price}},
  onHomeGuests:async(uid,guests)=>{guestCalls.push(guests);const s=states.find(h=>h.owner===uid);s.guests=guests.map(id=>({id,name:id}));return {status:'ok'}},
  onHomes:async()=>states.map(s=>({...s,guests:[...s.guests]})),
 })
 room.setHomes(states)
 const a=connect('집주인',{uid:'a',gold:'10000',owned:['fist']}),b=connect('손님',{uid:'b',owned:['fist']})
 const realty=halls[hallOf('realty')],[kx,kz]=hallPoint(realty,0,-realty.d+1.9+.38+.6)
 room._place(a.token,kx,kz)
 advance(800);a.send({buy:'home:village1'});await settle();await settle();advance(50)
 let frame=a.send()
 assert.deepEqual(bought,[['a','village1']]);assert.equal(frame.trade.ok,true)
 assert.equal(frame.home.mine.id,'village1')
 advance(800);a.send({buy:'home:village2'});await settle();advance(50);frame=a.send()
 assert.equal(bought.length,1,'one home each');assert.match(frame.trade.text,/한 채/)
 // b is kept out: placed inside, they are set down outside the front; the door will not open.
 const home=villageHomes[0]
 assert.equal(homeAt(home.x,home.z),'village1')
 room._place(b.token,home.x,home.z);advance(100)
 frame=b.send();const me=player(frame,b.id)
 assert.ok(frame.home.locked.includes('village1'))
 assert.ok(Math.hypot(me.x-homeExit('village1').x,me.z-homeExit('village1').z)<.5,'set down outside')
 room._place(b.token,home.x+house.doorX,home.z+house.d+1);advance(800)
 frame=b.send({interact:true,useYaw:Math.PI})
 assert.ok(!frame.doors[homeHouse.village1],'the door stays shut for b')
 // The owner lets b in (내 집 app): b may now stand inside.
 advance(1600);a.send({homeGuests:['b']});await settle();await settle();advance(50)
 assert.deepEqual(guestCalls,[['b']])
 room._place(b.token,home.x,home.z);advance(200);frame=b.send()
 assert.ok(!frame.home?.locked?.includes('village1'))
 assert.ok(Math.hypot(player(frame,b.id).x-home.x,player(frame,b.id).z-home.z)<.5,'a guest stays in')
})

test('오리 상점 / 옷가게 / 스킬 가게: what the admin lists is sold at that keeper only',async()=>{
 const {halls,hallOf,hallPoint}=await import('../shared/realty.mjs')
 const settle=()=>new Promise(resolve=>setImmediate(resolve))
 const calls=[]
 const {room,advance,connect}=scenario({onShopBuy:async(uid,shop,kind,item)=>{calls.push([shop,kind,item]);return {status:'ok',gold:'500',price:500}}})
 room.setShopGoods([{shop:'apparel',kind:'gear',item:'scarf',price:500},{shop:'skills',kind:'skill',item:'fireball',price:500}].filter(g=>g))
 const listed=room.shopGoodsList()
 const a=connect('손님',{uid:'a',gold:'1000',owned:['fist']})
 const apparel=halls[hallOf('apparel')],[ax,az]=hallPoint(apparel,0,-apparel.d+1.9+.38+.6)
 const first=listed[0]
 assert.ok(first,'a listed good')
 room._place(a.token,0,0)
 advance(800);let frame=a.send({buy:`shop:${first.shop}:${first.kind}:${first.item}`});await settle();advance(50);frame=a.send()
 assert.equal(calls.length,0);assert.match(frame.trade.text,/가게 주인 앞/)
 const hall=halls[hallOf(first.shop==='mart'?'apparel':first.shop)],[x,z]=hallPoint(hall,0,-hall.d+1.9+.38+.6)
 room._place(a.token,first.shop==='apparel'?ax:x,first.shop==='apparel'?az:z)
 advance(800);a.send({buy:`shop:${first.shop}:${first.kind}:${first.item}`});await settle();advance(50);frame=a.send()
 assert.deepEqual(calls,[[first.shop,first.kind,first.item]]);assert.equal(frame.trade.ok,true)
})

test('무적 구역과 집 벽: no damage in a shop, and none through a village house wall',async()=>{
 const {villageHomes}=await import('../shared/realty.mjs')
 const {house}=await import('../shared/world.mjs')
 const {room,advance,connect}=scenario(),a=connect('때리는 오리'),b=connect('맞는 오리')
 // Through the back wall of a house: b inside, a just outside behind it.
 const home=villageHomes[0]
 room._place(b.token,home.x,home.z-house.d+.6);room._place(a.token,home.x,home.z-house.d-.6)
 advance(600)
 let frame
 const swing=()=>{for(let i=0;i<6;i++){advance(400);a.send({attack:true,yaw:0});b.send();advance(400);a.send({yaw:0});frame=b.send()}}
 swing()
 assert.equal(player(frame,b.id).hp,maxHealth,'the wall shields b')
 // The same swings in the open do land (so the test above means something).
 room._place(b.token,home.x,home.z-house.d-1.2);room._place(a.token,home.x,home.z-house.d-2.4);swing()
 assert.ok(player(frame,b.id).hp<maxHealth,'in the open it lands')
})

test('솔바람 저택: a car left in the owner\'s space stays put, goes and comes back with its owner, and is gone once called',async()=>{
 const {parkingSpots}=await import('../shared/realty.mjs')
 const {villaPole,villaSpots,villaSize}=await import('../shared/villas.mjs')
 const settle=()=>new Promise(resolve=>setImmediate(resolve))
 const states=['villa1','villa2'].map(home=>({home,price:40000,forSale:true,owner:home==='villa1'?'a':null,ownerName:null,guests:[]}))
 const parks=[],unparks=[]
 const {room,advance,connect}=scenario({onPark:async(...a)=>{parks.push(a);return {status:'ok'}},onUnpark:async(...a)=>{unparks.push(a)}})
 room.setHomes(states)
 let a=connect('집주인',{uid:'a',gear:['myCar']})
 const b=connect('이웃',{uid:'b',gear:['myBike']})
 const index=parkingSpots.findIndex(s=>s.home==='villa1'&&s.slot===0),spot=parkingSpots[index]
 room._place(a.token,spot.x,spot.z+spot.d+.8);advance(800)
 let frame=a.send({parkCar:{car:'myCar',spot:index}})
 assert.equal(frame.home.mine.parking,1)
 let car=frame.cars.find(c=>c.owner===a.id)
 assert.ok(car&&Math.hypot(car.x-spot.x,car.z-spot.z)<.1,'taken out into the space')
 advance(700);await settle()
 assert.deepEqual(parks,[['a','villa1',0,'myCar']],'remembered as parked')
 // b may not get in, nor take a car out in a's space.
 room._place(b.token,car.x+1.6,car.z);advance(800)
 frame=b.send({interact:true,board:true,yaw:-Math.PI/2})
 assert.equal(player(frame,b.id).car,-1)
 // The owner leaves: the car goes at once; back again, it stands in its space.
 room.leave(a.token);advance(700);frame=b.send()
 assert.ok(!frame.cars.some(c=>c.kind==='car'&&Math.hypot(c.x-spot.x,c.z-spot.z)<1),'gone with its owner')
 a=connect('집주인',{uid:'a',gear:['myCar']});advance(700);frame=a.send()
 car=frame.cars.find(c=>c.owner===a.id)
 assert.ok(car&&Math.hypot(car.x-spot.x,car.z-spot.z)<.1,'back in its space')
 // Called with the phone: the parked car leaves the space, which is empty again.
 room._place(a.token,60,60);advance(1600);frame=a.send({callCar:'myCar',yaw:0});await settle()
 assert.ok(frame.cars.find(c=>c.owner===a.id).z>61)
 assert.deepEqual(unparks,[['villa1',0]])
 // 소방봉: E at the pole downstairs takes you up beside the hole.
 const v=villaSpots[0]
 room._place(a.token,v.x+villaPole.x+.5,v.z+villaPole.z-1.4);advance(1600)
 frame=a.send({interact:true,interactId:1})
 assert.ok(player(frame,a.id).y>villaSize.upper-.2,'up the pole')
 // Upstairs, E again: down through the hole to the living room.
 advance(1600);frame=a.send({interact:true,interactId:2});advance(1500);frame=a.send()
 assert.ok(player(frame,a.id).y<.1,'down the pole');assert.ok(Math.hypot(player(frame,a.id).x-(v.x+villaPole.x),player(frame,a.id).z-(v.z+villaPole.z))<1.2)
})

test('내 집 팔기 · 내 침대 · 내 캠핑카 · /탈출',async()=>{
 const {seats}=await import('../shared/plaza-interactions.mjs')
 const {homeAt}=await import('../shared/homes.mjs')
 const settle=()=>new Promise(resolve=>setImmediate(resolve))
 let states=[{home:'villa1',price:40000,forSale:true,owner:'a',ownerName:null,guests:[],paid:30000}]
 const saved=[],sold=[]
 const {room,advance,connect}=scenario({
  onSellHome:async uid=>{sold.push(uid);states[0]={...states[0],owner:null,paid:null};return {status:'ok',home:'villa1',refund:24000,gold:'24000'}},
  onHomes:async()=>states.map(s=>({...s})),
  onPlaces:async(uid,places)=>{saved.push([uid,places])},
 })
 room.setHomes(states)
 let a=connect('집주인',{uid:'a',gear:['myCamper']})
 let frame=a.send()
 assert.equal(frame.home.mine.refund,24000,'80% of what was paid')
 // Lying down in a bed at home: that bed is where the duck gets up from now on.
 const bed=seats.findIndex(s=>s.kind==='bed'&&!s.nap&&homeAt(s.x,s.z,s.y)==='villa1')
 assert.ok(bed>=0)
 const s=seats[bed]
 room._place(a.token,s.x+Math.sin(s.yaw)*.9,s.z+Math.cos(s.yaw)*.9,s.y-.64);advance(800)
 frame=a.send({interact:true,interactId:1});advance(50);await settle()
 assert.equal(player(frame,a.id).sitting,bed)
 {const [who,{bed:b,camper,last}]=saved.at(-1);assert.deepEqual([who,b.kind,b.seat,b.home,camper,last],['a','home',bed,'villa1',null,null]);assert.ok(Math.hypot(b.x-s.x,b.z-s.z)<.05)}
 // Leaving and coming back (the account carries its places): right where it left, standing.
 room.leave(a.token);advance(100);await settle()
 assert.ok(saved.at(-1)[1].last,'where it left is kept')
 a=connect('집주인',{uid:'a',gear:['myCamper'],places:saved.at(-1)[1]})
 frame=a.send()
 {const me=player(frame,a.id);assert.equal(me.sitting,-1);assert.ok(Math.hypot(me.x-s.x,me.z-s.z)<2.5,'back beside the bed '+JSON.stringify([me.x,me.z,s.x,s.z]))}
 // Falling down: it gets up in that bed.
 room._hurt(a.id,99999)
 for(let i=0;i<10;i++){advance(1000);frame=a.send()}
 assert.equal(player(frame,a.id).sitting,bed,'wakes in the bed')
 // The 캠핑카 goes with its owner and stands in the same place when they come back.
 advance(500);a.send({interact:true,interactId:2});advance(500)
 room._place(a.token,80,80,0);advance(1600);frame=a.send({callCar:'myCamper',yaw:0})
 const camper=frame.cars.find(c=>c.owner===a.id&&c.kind==='camper')
 assert.ok(camper)
 room.leave(a.token);advance(700);await settle()
 const kept=saved.at(-1)[1].camper
 assert.ok(kept&&Math.hypot(kept.x-camper.x,kept.z-camper.z)<.1,'its place is kept')
 const b=connect('이웃',{uid:'b'});frame=b.send()
 assert.ok(!frame.cars.some(c=>c.kind==='camper'&&Math.hypot(c.x-camper.x,c.z-camper.z)<1),'gone while away')
 a=connect('집주인',{uid:'a',gear:['myCamper'],places:saved.at(-1)[1]});advance(50);frame=a.send()
 const back=frame.cars.find(c=>c.owner===a.id&&c.kind==='camper')
 assert.ok(back&&Math.hypot(back.x-camper.x,back.z-camper.z)<.1,'back where it stood')
 // Selling: 80% back, the home is for sale again, and the bed is forgotten.
 advance(1600);a.send({sellHome:true});await settle();await settle();await settle();advance(50);frame=a.send()
 assert.deepEqual(sold,['a']);assert.equal(frame.trade.ok,true);assert.match(frame.trade.text,/24,000G/)
 assert.ok(!frame.home?.mine)
 assert.equal(saved.at(-1)[1].bed,null)
 // /탈출: a duck inside a wall is set down on the nearest free spot.
 advance(800);a.send({interact:true,interactId:3});advance(800)
 assert.equal(player(a.send(),a.id).sitting,-1)
 room._place(a.token,-68+7.84,-149.5,0);advance(50)
 b.send();a.send({chat:'/탈출'});advance(50);frame=a.send()
 const me=player(frame,a.id)
 assert.ok(Math.abs(me.x-(-68+7.84))>.4,'moved out of the wall '+JSON.stringify([me.x,me.z,me.y,frame.chat?.slice?.(-2)]))
})

// 택시 (shared/taxi.mjs, game/taxi.mjs): called on the phone it comes to the road beside you; in
// the front seat a spot on the map starts the meter; out halfway, "손님?", then it comes after you.
test('a taxi comes when called, drives to the spot picked and chases a passenger who runs off', async() => {
 const {taxiStarts}=await import('../shared/taxi.mjs')
 const {busToWorld}=await import('../shared/cars.mjs')
 let now=1000,seq=0,last=null,pending=null,dodging=false
 const room=createPlaza(()=>now,{taxis:true})
 const a=room.join('손님',null),me=room._find(a.id);me.defense=0
 const send=(c={})=>room.input(a.token,{x:0,z:0,yaw:0,run:false,dodge:false,attack:false,weapon:'fist',sequence:seq++,...c})
 const advance=(ms,cmd)=>{for(let n=0;n<ms;n+=50){now+=50;if(dodging)me.dodgeEnd=now+1e5;room.tick();if(n%500===0){last=send(pending??cmd?.()??{});pending=null}}}
 const taxi=()=>last.cars.find(c=>c.kind==='taxi'&&c.taxi?.mode!=='cruise')
 advance(2000)
 assert.equal(last.cars.filter(c=>c.kind==='taxi').length,taxiStarts.length)
 room._place(a.token,180,0);pending={phone:{do:'callTaxi'}}
 advance(30000)
 assert.equal(taxi()?.taxi.mode,'wait')
 const t=taxi(),door=busToWorld(t,-1.7,.5)
 room._place(a.token,door.x,door.z);advance(600);pending={interact:true,board:true};advance(1000)
 assert.equal(me.car,t.id);assert.equal(me.seat,1)
 assert.equal(taxi().taxi.mode,'ride')
 pending={autoDrive:[-20,368]};advance(6000)
 assert.ok(taxi().taxi.fare>20,'the meter runs')
 assert.equal(taxi().taxi.goal.join(),'-20,368')
 pending={interact:true,board:true};advance(1500)
 assert.equal(me.car,-1);assert.ok(['suspect','chase'].includes(taxi().taxi.mode))
 // Move the passenger away independently of the taxi's momentum.
 room._place(a.token,180,65)
 dodging=true
 for(let k=0;k<14;k++)advance(2000,()=>({x:k%4<2?1:-1,z:.4,run:true}))
 assert.equal(taxi().taxi.mode,'shoot')
 assert.equal(last.players.find(p=>p.npc==='taxi'&&p.car<0)?.weapon,'ak47')

})

// Boxed in by cars and ducks with no way round: a bot on its way pushes past rather than stand there.
test('a bot with no way round the cars and ducks in its way still gets going', async () => {
 const {head,botMind}=await import('../game/bots.mjs')
 const {carOverlap}=await import('../shared/cars.mjs')
 // A ring of cars and ducks round the target, so every way in is shut.
 const cars=[],people=[]
 for(let k=0;k<8;k++){const a=k*Math.PI/4;cars.push({kind:'car',x:200+Math.sin(a)*4.2,z:Math.cos(a)*4.2,yaw:a+Math.PI/2,speed:0,vx:0,vz:0})}
 for(let k=0;k<8;k++){const a=(k+.5)*Math.PI/4;people.push({x:200+Math.sin(a)*3,z:Math.cos(a)*3,y:0})}
 const open=Object.assign(()=>true,{botTraffic:{cars,people}})
 const bot={x:180,z:0,y:0,yaw:0,mind:botMind(180,0),moveX:0,moveZ:0}
 let stood=0
 for(let k=0;k<300;k++){
  head(bot,200,0,1,.05,open,k*50)
  if(!bot.moveX&&!bot.moveZ)stood++
  // Cars and ducks shove it out, the way room.mjs does.
  bot.x+=bot.moveX*3*.05;bot.z+=bot.moveZ*3*.05
  for(const c of cars){const p=carOverlap(bot.x,bot.z,c);if(p){bot.x+=p.x;bot.z+=p.z}}
 }
 assert.ok(stood<20,`stood still ${stood} steps`)
 assert.ok(Math.hypot(bot.x-200,bot.z)<8,`got up to them (${bot.x.toFixed(1)}, ${bot.z.toFixed(1)})`)
})

for(const kind of ['tiger','leopard']){
 test(`${kind} 덮치기는 앞으로 이동하고 물기는 더 강하며 차량 탑승자도 추격한다`,()=>{
  const {room,advance,connect}=scenario({wildlifeNpcs:true})
  const a=connect('탐험가',{uid:'cat-test',gear:['myCar']})
  const cat=room._find(a.send().players.find(p=>p.wildlife===kind).id)
  const target=room._find(a.id)
  room._place(a.token,60,60,0);advance(50)
  const car=a.send({callCar:'myCar',yaw:0}).cars.find(c=>c.owner===a.id)
  room._place(a.token,car.x-1.8,car.z,0);advance(50)
  a.send({interact:true,board:true,yaw:Math.PI/2});advance(50)
  assert.equal(target.car,car.id)
  const start=car.z+12
  Object.assign(cat,{x:car.x,z:start,y:0,within:undefined,spawnAt:[car.x,start]})
  cat.mind.lookAt=0
  for(let i=0;i<150&&!cat.mind.swingAt;i++)advance(10)
  assert.equal(cat.mind.chase,target)
  assert.equal(cat.combo,1)
  const launch=cat.z
  assert.ok(launch<start)
  advance(450)
  assert.ok(cat.z<launch-1)
  assert.equal(target.hp,target.maxHp)
  advance(60)
  assert.equal(target.hp,target.maxHp-cat.def.damage)
  target.hp=target.maxHp
  advance(1400)
  assert.equal(cat.combo,2)
  assert.equal(target.hp,target.maxHp-Math.round(cat.def.damage*1.5))
  assert.equal(target.car,car.id)
 })
}

test('차나 버스에 탄 채 쓰러지면 그 자리에서 내리고 차는 따라오지 않는다',()=>{
 let now=1000
 const room=createPlaza(()=>now),a=room.join('운전자',null),b=room.join('승객',null)
 const frame=room.input(a.token,{x:0,z:0,yaw:0,sequence:0})
 const car=frame.cars.find(c=>c.kind==='car'&&!c.display),bus=frame.cars.find(c=>c.kind==='bus')
 const me=room._find(a.id),rider=room._find(b.id)
 Object.assign(me,{car:car.id,seat:0,x:car.x,z:car.z})
 if(bus)Object.assign(rider,{bus:bus.id,x:bus.x,z:bus.z})
 const {x,z}=car
 room._hurt(a.id,999,b.token);if(bus)room._hurt(b.id,999,a.token)
 now+=50;room.tick()
 assert.equal(me.car,-1);assert.equal(me.seat,-1)
 if(bus)assert.equal(rider.bus,-1)
 for(;now<12500;now+=100)room.tick()
 assert.ok(me.hp>0)
 assert.ok(Math.hypot(car.x-x,car.z-z)<1,'차는 제자리에 있다')
})

test('총을 쏘면 잠깐 30% 느리게 걷는다',()=>{
 const walk=(shoot)=>{
  const {room,connect,advance}=scenario(),a=connect('소총수',{owned:['rifle']})
  room._place(a.token,60,60);advance(50)
  a.send({weapon:'rifle',x:1,z:0,attack:shoot,yaw:0,rayAim:[60,.77,80]})
  advance(300)
  return room._find(a.id).x-60
 }
 const still=walk(false),firing=walk(true)
 assert.ok(still>.3)
 assert.ok(Math.abs(firing/still-.7)<.08,`쏠 때 ${firing.toFixed(2)}m, 안 쏠 때 ${still.toFixed(2)}m`)
})

for(const kind of ['tiger','leopard'])test(`${kind==='tiger'?'호랑이':'표범'}는 전력으로 달아나는 사람도 따라잡아 덮친다`,()=>{
 const {room,advance,connect}=scenario({wildlifeNpcs:true})
 const a=connect('도망자',{uid:'runner'})
 const cat=a.send().players.find(p=>p.wildlife===kind),live=room._find(cat.id),me=room._find(a.id)
 // Out in the open beside its spot, the runner 9 m off and running straight away.
 room._place(a.token,live.x+9,live.z)
 const hp=me.hp
 for(let i=0;i<120&&me.hp===hp;i++){a.send({x:1,z:0,run:true,yaw:Math.PI/2});advance(100)}
 assert.ok(me.hp<hp,'달아나는 사람을 덮쳤다')
})

test('차량에서 운전석과 조수석 모두 주무기와 보조를 동시에 연사한다',async()=>{
 const {carSpawns}=await import('../shared/cars.mjs')
 const {room,advance,connect}=scenario(),spawn=carSpawns[0]
 for(const seat of [0,1]){
  const a=connect('탑승'+seat,{owned:['uzi','rifle'],gear:['glockTool']})
  const d=seat?-1.8:1.8
  room._place(a.token,spawn.x+d*Math.cos(spawn.yaw),spawn.z-d*Math.sin(spawn.yaw))
  const me=player(a.send({interact:true,board:true}),a.id)
  assert.equal(me.seat,seat)
  advance(50)
  const shots=cmd=>a.send(cmd).repulsors.shots.filter(s=>s.by===a.id)
  assert.equal(shots({weapon:'rifle',attack:true}).length,0)
  advance(50)
  const both={weapon:'uzi',beamHeld:true,tool:'glockTool',toolHeld:true}
  assert.equal(shots(both).length,2)
  advance(130)
  assert.equal(shots(both).filter(s=>!s.secondary).length,2)
  advance(70)
  assert.equal(shots(both).filter(s=>s.secondary).length,2)
 }
})

test('같은 글록 두 개의 피해와 재장전은 각 슬롯에서 독립적으로 적용된다',()=>{
 const {room,advance,connect}=scenario(),a=connect('쌍글록',{owned:['glock'],gear:['glockTool']}),b=connect('표적')
 room._place(a.token,60,60);room._place(b.token,60,68)
 const cmd={weapon:'glock',tool:'glockTool',beamHeld:true,toolHeld:true}
 assert.equal(b.send(cmd).repulsors.shots.length,0)
 assert.equal(player(a.send(cmd),b.id).hp,maxHealth-12)
 for(let i=1;i<15;i++){advance(200);a.send({...cmd,toolHeld:false,rayAim:[68,1,60]})}
 advance(220)
 const frame=a.send(cmd)
 assert.equal(player(frame,a.id).compactReload,2080)
 assert.equal(player(frame,a.id).toolLeft,0)
 assert.deepEqual(frame.repulsors.shots.map(s=>s.secondary),[true])
 advance(2080)
 assert.equal(a.send(cmd).repulsors.shots.length,2)
})

test('질주는 조준 없이 소유자만 5초간 35% 가속하고 재사용을 제한한다',()=>{
 const {room,advance,connect}=scenario(),a=connect('질주',{skills:['haste']}),base=scenario(),b=base.connect('비교')
 const cmd={cast:'haste',z:1}
 room._place(a.token,60,60);base.room._place(b.token,60,60)
 assert.equal(player(a.send(cmd),a.id).haste,5000)
 assert.equal(player(b.send(cmd),b.id).haste,undefined)
 advance(200)
 const frame=a.send()
 base.advance(200)
 assert.ok(Math.abs(player(frame,a.id).z-60-(player(b.send(),b.id).z-60)*1.35)<.01)
 advance(4800)
 assert.equal(player(a.send(cmd),a.id).haste,undefined)
})

function trickPair(extra={},hooks){
 const s=scenario(hooks)
 const a=s.connect('사용자',{uid:'aa',...extra}),b=s.connect('친구',{uid:'bb'})
 s.room._place(a.token,60,60);s.room._place(b.token,60,68)
 return {...s,a,b}
}
test('신규 장비 부메랑의 왕복과 붓펜 지연 피해',()=>{
 const {a,b,advance}=trickPair({owned:['boomerang','brush']})
 a.send({weapon:'boomerang',attack:true})
 advance(500);assert.equal(player(b.send(),b.id).hp,maxHealth-22)
 advance(1100);assert.equal(player(a.send({weapon:'brush',attack:true}),b.id).hp,maxHealth-44)
 advance(800);assert.equal(player(b.send(),b.id).hp,maxHealth-44)
 advance(110);assert.equal(player(b.send(),b.id).hp,maxHealth-89)
})
test('신규 장비 낚싯대는 첫 타만 피해, 두 번째 공격에 절반 이동',()=>{
 const {a,b,advance}=trickPair({owned:['rod']})
 const attack=()=>a.send({weapon:'rod',attack:true})
 assert.equal(player(attack(),b.id).hp,maxHealth-18)
 advance(700)
 const q=player(attack(),b.id)
 assert.equal(q.hp,maxHealth-18);assert.ok(Math.abs(q.z-64)<.05)
})
test('신규 장비 프라이팬 반사와 거대화 평타',()=>{
 const {a,b,advance,room,connect}=trickPair({owned:['pan'],skills:['giant']})
 const c=connect('리펄서',{owned:['repulsor']})
 room._place(c.token,60,65)
 c.send({weapon:'repulsor',attack:true,yaw:Math.PI})
 a.send({weapon:'pan',attack:true})
 advance(400)
 const frame=b.send()
 assert.equal(player(frame,c.id).hp,maxHealth-25);assert.equal(player(frame,a.id).hp,maxHealth)
 advance(500);room._place(b.token,60,62)
 a.send({weapon:'pan',attack:true,cast:'giant'})
 advance(200)
 const after=b.send()
 assert.equal(player(after,b.id).hp,maxHealth-30);assert.ok(player(after,a.id).giant)
})
test('신규 장비 자리 바꾸기 및 샘 회복과 만료',()=>{
 const {a,b,room,advance}=trickPair({skills:['swap','spring']})
 const frame=a.send({cast:'swap',tx:60,tz:68})
 assert.equal(player(frame,a.id).z,68);assert.equal(player(frame,b.id).z,60)
 room._find(b.id).hp=30
 advance(100);a.send({cast:'spring',tx:60,tz:60})
 for(let i=0;i<7;i++){advance(1000);a.send();b.send()}
 assert.equal(room._find(b.id).hp,78)
})
test('신규 장비 우산을 잡은 동안에만 하강 속도 제한',()=>{
 const {room,a,advance}=trickPair({gear:['umbrella']})
 const p=room._find(a.id);p.y=12;p.vy=-8
 a.send({tool:'umbrella',toolHeld:true});advance(200)
 assert.ok(p.vy>=-3&&p.vy<0)
 a.send({tool:'umbrella'});advance(200);assert.ok(p.vy< -4)
})
test('신규 장비 오리 소환벨은 친구의 수락이 필요하고 한 번만 이동한다',async()=>{
 const {a,b,advance,room}=trickPair({gear:['bell']},{phoneStore:{friends:async uid=>[{uid:uid==='aa'?'bb':'aa',name:'친구',state:'friend'}]}})
 a.send({phoneOpen:true});await new Promise(resolve=>setImmediate(resolve));advance(400)
 a.send({tool:'bell',phone:{do:'ring',uid:'bb'}})
 const frame=b.send(),id=frame.phone.bell.id
 assert.equal(player(frame,b.id).z,68)
 advance(100)
 const accept=()=>b.send({phone:{do:'answerBell',id,accept:true}})
 const q=player(accept(),b.id);assert.ok(Math.hypot(q.x-60,q.z-60)<1.5)
 room._place(b.token,60,68);advance(100)
 assert.equal(player(accept(),b.id).z,68)
})

test('신규 장비 거대화가 12초 후 끝나고 45초 전에는 재사용할 수 없다',()=>{
 const {a,b,room,advance}=trickPair({skills:['giant']})
 const giant={cast:'giant'}
 a.send(giant)
 const p=room._find(a.id),q=room._find(b.id)
 p.knockX=q.knockX=8
 advance(200)
 assert.ok(Math.abs((p.x-60)*2-(q.x-60))<.01)
 assert.equal(p.giantUntil,12000)
 assert.equal(p.skillReady.giant,45000)
 for(let i=0;i<12;i++){advance(1000);a.send(giant)}
 assert.equal(p.giantUntil,12000)
})
test('신규 장비 낚싯줄 만료 후에는 새 첫 타, 빈 곳의 자리 바꾸기는 재사용 가능',()=>{
 const {a,b,room,advance}=trickPair({owned:['rod'],skills:['swap']})
 const first={weapon:'rod',attack:true}
 a.send({...first,cast:'swap',tx:52,tz:60})
 assert.equal(room._find(a.id).skillReady.swap,0)
 advance(3100)
 const q=player(a.send(first),b.id)
 assert.equal(q.hp,maxHealth-36);assert.equal(q.z,68)
})
test('신규 장비 소환벨은 비친구를 거부하고 거절한 친구를 이동시키지 않는다',async()=>{
 const {a,b,connect,advance}=trickPair({gear:['bell']},{phoneStore:{friends:async()=>[{uid:'bb',state:'friend'}]}})
 const c=connect('타인',{uid:'cc'})
 a.send({phoneOpen:true});await new Promise(resolve=>setImmediate(resolve))
 const ring=uid=>a.send({tool:'bell',phone:{do:'ring',uid}})
 advance(300);ring('cc');assert.equal(c.send().phone.bell,undefined)
 advance(300);ring('bb');const {id}=b.send().phone.bell
 advance(100);b.send({phone:{do:'answerBell',id,accept:false}})
 advance(100)
 const frame=b.send({phone:{do:'answerBell',id,accept:true}})
 assert.equal(frame.phone.bell,undefined);assert.equal(player(frame,b.id).z,68)
})

test('낙하 피해는 5m 초과분에만 적용하며 방어력을 무시하고 한 번만 들어간다',()=>{
 for(const [height,damage] of [[5,0],[5.4,2],[6,5],[10,25],[20,75],[45,200]]){
  const {room,connect,advance}=scenario(),a=connect()
  room._place(a.token,60,60,height)
  const p=room._find(a.id)
  p.defense=75
  advance(2100)
  assert.equal(p.hp,maxHealth-damage,height+'m')
  assert.equal(p.hit,damage?1:0)
  if(damage)assert.equal(p.hitWeapon,'fall')
  assert.equal(!!p.respawnAt,height===45)
 }
})
test('낙하 피해는 깊은 물, 트램펄린, 착지 직전 펼친 우산에 면제된다',()=>{
 for(const {x,z} of [lakes[0],bouncePads[0],{x:60,z:60}]){
  const {room,connect,advance}=scenario(),a=connect('착지',{gear:['umbrella']})
  room._place(a.token,x,z,12)
  const p=room._find(a.id)
  advance(850)
  if(x===60){
   a.send({tool:'umbrella',toolHeld:true})
   advance(650)
   assert.equal(p.y,0)
  }else{
   advance(500)
   assert.ok(p.swimming||p.bounces>0)
  }
  assert.equal(p.hp,maxHealth)
 }
})
test('낙하 피해로 쓰러지면 마지막으로 밀어낸 플레이어에게 처치가 돌아간다',()=>{
 const {room,connect,advance}=scenario(),a=connect('첫째',{owned:['fist']}),b=connect('둘째',{owned:['fist']}),c=connect('상대')
 room._place(a.token,60,60,14);room._place(b.token,60,60,14);room._place(c.token,60,61,14)
 const p=room._find(c.id)
 p.hp=40
 a.send({attack:true});advance(130);b.send({attack:true});advance(1000)
 assert.equal(p.hp,0);assert.equal(p.hitWeapon,'fall')
 assert.equal(p.hurtBy?.id,b.id)
 assert.ok(b.send().chat.some(m=>m.text.includes('떨어뜨려 처치')))
})

test('낙하 피해는 비행 하강 시 없고 비행을 끊으면 해제 지점부터 계산한다',()=>{
 for(const release of [false,true]){
  const {room,connect,advance}=scenario(),a=connect('비행',{gear:['bamboo']})
  room._place(a.token,60,60,7)
  const p=room._find(a.id)
  Object.assign(p,{tool:'bamboo',flying:true})
  for(let i=0;i<21;i++){
   a.send(release?{tool:''}:{tool:'bamboo',flightDown:true})
   advance(100)
  }
  assert.equal(p.y,0)
  assert.equal(p.hp,release?maxHealth-10:maxHealth)
 }
})

test('낙하 피해는 옥상에 닿으면 거기까지 계산하고 다음 낙하에 누적하지 않는다',async()=>{
 const {houses}=await import('../shared/world.mjs')
 const {room,connect,advance}=scenario(),a=connect()
 const [x,z]=houses[0]
 room._place(a.token,x,z,15.4)
 advance(1000)
 const p=room._find(a.id)
 assert.equal(p.y,5.4);assert.equal(p.hp,maxHealth-25)
 room._place(a.token,60,60,5.4);advance(1000)
 assert.equal(p.hp,maxHealth-27)
})

test('캠핑카 뒤에서는 운전자를 때리지 못하고 운전석 옆으로 돌아가 공격한다',async()=>{
 const {busToWorld,worldToBus,specOf}=await import('../shared/cars.mjs')
 const {room,advance,connect}=scenario({wildlifeNpcs:true})
 const a=connect('운전자',{uid:'camper-hunt',gear:['myCamper']})
 const cat=room._find(a.send().players.find(p=>p.wildlife==='tiger').id)
 room._place(a.token,60,60,0);advance(100)
 const car=a.send({callCar:'myCamper',yaw:0}).cars.find(c=>c.owner===a.id)
 const target=room._find(a.id)
 Object.assign(target,{car:car.id,seat:0,x:car.x,z:car.z})
 const back=busToWorld(car,0,-specOf(car).l-.5)
 Object.assign(cat,{...back,y:0,within:undefined,spawnAt:[back.x,back.z]})
 cat.mind.lookAt=0
 advance(100)
 assert.equal(cat.mind.chase,target)
 assert.equal(cat.mind.swingAt,0)
 for(let i=0;i<400&&target.hp===target.maxHp;i++)advance(10)
 const at=worldToBus(car,cat.x,cat.z)
 assert.ok(target.hp<target.maxHp,JSON.stringify(at))
 assert.ok(at.side>=specOf(car).w&&Math.abs(at.along-specOf(car).seatsAt[0][1])<.6)
})
test('꿀팁봇은 좌표 없이 모바일 버튼으로 안내하고 전화에도 같은 팁을 쓴다',async()=>{
 const {squareTips,mobileTips}=await import('../shared/tips.mjs')
 for(const text of [...squareTips,...mobileTips])assert.doesNotMatch(text,/\d+\s*,\s*-?\d+/)
 for(const text of mobileTips)assert.doesNotMatch(text,/마우스|클릭|키보드|[A-Z]/)
 const {room,advance,connect}=scenario({phoneStore:{friends:async()=>[]}})
 const a=connect('모바일',{uid:'mobile',outdoor:{tips_friend:true}})
 room._find(a.id).lastTip=-1
 a.send({phone:{do:'call',uid:'square-tips',mobile:true}})
 advance(1000)
 assert.ok(a.send().chat.some(m=>m.text==='꿀팁봇 · '+mobileTips[0]))
})

test('무기 성장표의 17종 68칸과 연타, 탄창, 롤러 속도',async()=>{
 const {growth}=await import('../shared/growth.mjs')
 const {magazine,comboHits}=await import('../shared/weapons.mjs')
 const {rollStep}=await import('../shared/equipment.mjs')
 assert.deepEqual(Object.keys(growth).sort(),Object.keys(weapons).sort())
 for(const [id,rows] of Object.entries(growth)){
  assert.equal(rows.length,4)
  assert.ok(rows.every(([desc,dmg])=>desc.trim()&&dmg.trim()))
  assert.equal(rows[0][1].split('+')[0],String(weapons[id].damage[0]))
 }
 for(const id of ['hammer','fist','baseball_bat','katana','baton'])
  assert.deepEqual([0,1,2,3].map(n=>comboHits(id,n)),[1,2,3,3])
 assert.deepEqual(magazine('ak47',1),{rounds:40,reload:5000})
 assert.deepEqual(magazine('ak47',2),{rounds:40,reload:4000})
 assert.deepEqual(magazine('uzi',3),{rounds:36,reload:2800})
 assert.deepEqual(magazine('glock',3),{rounds:21,reload:1900})
 const speed=n=>rollStep({yaw:0,speed:0},1,0,.1,n).z
 assert.deepEqual([0,1,2,3].map(n=>Math.round(speed(n)/speed(0)*100)),[100,100,110,120])
})
test('3성 망치는 뒤에도 12 피해를 주고 한 번 누르면 8회까지만 회전한다',()=>{
 const {room,advance,connect}=scenario(),weapon='hammer'
 const a=connect('회전',{weapon,owned:[weapon],stars:{hammer:3}}),b=connect('뒤쪽')
 room._place(a.token,60,60);room._place(b.token,60,58)
 a.send({weapon,attack:true,beamHeld:true,yaw:0})
 for(let i=1;i<=45;i++){
  advance(100)
  const frame=a.send({weapon,beamHeld:true,yaw:0})
  assert.equal(player(frame,a.id).attack,Math.min(8,Math.floor((i+2)/5)))
  if(i===4)assert.equal(player(frame,b.id).hp,maxHealth-12)
 }
 advance(60);assert.equal(player(a.send({weapon,beamRelease:true}),a.id).attack,8)
})
test('3성 활의 약한 추적은 빗나갈 화살을 근처 대상으로 휘게 한다',()=>{
 function remaining(stars){
  const {room,advance,connect}=scenario(),weapon='bow'
  const a=connect('시위',{weapon,owned:[weapon],stars:{bow:stars}}),b=connect('옆쪽')
  room._place(a.token,60,60);room._place(b.token,60.85,72)
  a.send({weapon,beamHeld:true});advance(550)
  a.send({weapon,beamHeld:false,rayAim:[60,.9,75]})
  for(let i=0;i<10;i++)advance(50)
  return player(b.send(),b.id).hp
 }
 assert.equal(remaining(2),maxHealth)
 assert.equal(remaining(3),maxHealth-32)
})

test('두 야영지의 텐트 입구에서 잠들고 같은 쪽으로 나온다',async()=>{
 const {tents,camps}=await import('../shared/terrain.mjs')
 assert.equal(camps.length,2);assert.equal(tents.length,6)
 for(const [x,z] of tents){
  let paid=0
  const {connect,room,advance}=scenario({onNap:()=>{paid++}}),a=connect('야영객',{uid:'sleep'}),b=connect('일행')
  room._place(a.token,x,z+2.7);room._place(b.token,x,z+2.7);advance(100)
  const rest=player(a.send({interact:true,interactId:1}),a.id)
  assert.ok(seats[rest.sitting]?.tent&&!seats[rest.sitting].nap)
  assert.equal(player(b.send({interact:true,interactId:1}),b.id).sitting,-1)
  advance(500)
  assert.ok(!a.send().nap)
  if(x===tents[0][0]&&z===tents[0][1]){
   for(let i=0;i<61;i++){advance(1000);a.send()}
   await Promise.resolve()
   assert.equal(room._find(a.id).sitting,rest.sitting)
  }
  assert.equal(paid,0);advance(60)
  const out=player(a.send({interact:true,interactId:2}),a.id)
  assert.equal(out.sitting,-1);assert.ok(out.z>z+2&&clearAt(out.x,out.z,[],out.y))
 }
 const {room,connect,advance}=scenario(),a=connect('모닥불')
 room._place(a.token,camps[1].x,camps[1].z+1.8);advance(100)
 assert.deepEqual(a.send({interact:true,interactId:1}).fires,[false,true])
})
test('정글 나무집 사다리 왕복과 침대, 내려갈 때 낙하 피해 없음',async()=>{
 const {treeHouses}=await import('../shared/terrain.mjs')
 assert.equal(treeHouses.length,2)
 for(const {x,z,y} of treeHouses){
  const {room,advance,connect}=scenario(),a=connect('등반')
  let i=0
  const use=()=>player(a.send({interact:true,interactId:++i}),a.id)
  room._place(a.token,x,z+4);advance(60)
  assert.ok(!use().climbing)
  advance(350);a.send({z:-1});advance(900)
  const mid=player(a.send(),a.id);assert.ok(mid.y>1&&mid.y<y)
  advance(1300);assert.equal(player(a.send(),a.id).y,y)
  assert.equal(groundAt(x,z+2.55,y+.1,[]),y)
  room._place(a.token,x-1,z+.8,y);advance(100)
  assert.ok(seats[use().sitting]?.treeBed)
  advance(500);assert.equal(use().sitting,-1)
  room._place(a.token,x,z+2.55,y);advance(500)
  a.send({z:1});advance(250)
  assert.ok(player(a.send(),a.id).climbing);advance(2000)
  const out=player(a.send(),a.id)
  assert.equal(out.y,0);assert.equal(out.hp,maxHealth)
  room._place(a.token,x+4.5,z+1,y);advance(1700)
  const fall=player(a.send(),a.id)
  assert.equal(fall.hp,maxHealth-5);assert.equal(fall.hit,1);assert.equal(fall.hitWeapon,'fall')
 }
})

test('별빛마을 단지 소유자만 B1 해당 섹터에서 빈 칸에 보유 차를 소환한다',async()=>{
 const {sectors,apartmentHomes,apartmentFurniture}=await import('../shared/apartments.mjs')
 const {homeAt}=await import('../shared/homes.mjs')
 const {carGround}=await import('../shared/mansion.mjs')
 const {carBlocked}=await import('../shared/cars.mjs')
 assert.equal(apartmentHomes.length,114)
 const {chooseInteraction}=await import('../shared/plaza-interactions.mjs')
 for(const s of sectors){
  assert.equal(chooseInteractionForDesk(s)?.kind,'mansionGarage')
  for(const b of s.bays)assert.ok(!carBlocked({...b,kind:'car'},b.x,b.z,b.yaw,[]))
 }
 function chooseInteractionForDesk(s){return chooseInteraction({...s,z:s.z+1},[],[])}
 for(const f of apartmentFurniture.filter(f=>f.kind==='bed')){
  const home=homeAt(f.x,f.z,f.y)
  if(home)assert.ok(apartmentHomes.some(h=>h.id===home))
 }
 const {room,advance,connect}=scenario()
 room.setHomes([{home:'apt201-801',price:35000,owner:'a',guests:[{id:'b'}]},{home:'apt202-101',price:35000,owner:'c'}])
 const s=sectors.find(s=>s.number===201),other=sectors[0]
 const summon={mansion:{car:'myCar',bay:0}}
 const call=(p,desk)=>{
  room._place(p.token,desk.x,desk.z+1,desk.y);advance(750)
  p.send(summon);advance(80)
  return p.send().cars.find(c=>c.owner===p.id)
 }
 const [a,b,c]=['a','b','c'].map(uid=>connect(uid,{uid,gear:['myCar']}))
 assert.ok(!call(b,s),'방문객')
 assert.ok(!call(a,other),'다른 단지')
 const car=call(a,s)
 assert.ok(car&&Math.abs(car.x-s.bays[0].x)<.1)
 assert.equal(carGround(car),s.y)
 assert.ok(!call(c,s),'사용 중인 칸')
})

// 무술도장과 기술 판정은 편집기로 회전시킨 경우에도 같은 로컬 좌표를 사용한다.
async function training(){
 const {halls,hallOf,hallPoint,ring,bag}=await import('../shared/realty.mjs')
 const hall=halls[hallOf('dojo')],point=(x,z)=>hallPoint(hall,x,z)
 const calls=[]
 const state=scenario({onShopBuy:async(...args)=>{calls.push(args);return {status:'ok',gold:'500',price:500}}})
 const {room,advance,connect}=state
 const a=connect('수련생',{uid:'a',skills:['kick','carry','toss','lightning'],owned:['fist']})
 const b=connect('상대',{uid:'b',skills:['kick'],owned:['fist']})
 const put=(who,x,z)=>room._place(who.token,...point(x,z))
 const get=who=>player(room.view(a.token),who.id)
 put(a,ring.x,ring.z);put(b,ring.x,ring.z+1.4);advance(60)
 const cast=(skill,x=ring.x,z=ring.z+2)=>{const [tx,tz]=point(x,z);return a.send({cast:skill,tx,tz,yaw:hall.yaw})}
 return {...state,hall,point,ring,bag,calls,a,b,put,get,cast}
}
test('무술도장 · 곰 사범의 수련 및 장비 가격과 3성 수련 상한',async()=>{
 const {room,advance,a,calls,put,hall}=await training()
 const {defaultShopGoods}=await import('../shared/shopgoods.mjs')
 room.setShopGoods(defaultShopGoods)
 const list=room.shopGoodsList().filter(g=>g.shop==='dojo')
 assert.deepEqual(list.map(g=>g.item),['fist','carry','toss','kick','dobok','mongkhon'])
 assert.deepEqual(list.map(g=>g.price),[500,500,500,500,1500,1500])
 const buy=async()=>{advance(800);a.send({buy:'shop:dojo:weapon:fist'});await settle()}
 await buy();assert.equal(calls.length,0)
 put(a,0,-hall.d+3);await buy();assert.deepEqual(calls,[['a','dojo','weapon','fist']])
 room.setStars('a','fist',3);await buy();assert.equal(calls.length,1)
})
test('무술도장 · 링 경계 양방향 보호, 링에서 발차기 피해와 넉백',async()=>{
 const {a,b,ring,put,get,cast,advance}=await training()
 const edge=ring.x+ring.half
 put(a,edge+.6,ring.z);put(b,edge-.6,ring.z)
 const hp=get(b).hp
 cast('kick',edge-1,ring.z);advance(60);assert.equal(get(b).hp,hp)
 put(b,edge+.6,ring.z);put(a,edge-.6,ring.z)
 cast('kick',edge+1,ring.z);advance(60);assert.equal(get(b).hp,hp)
 put(a,ring.x,ring.z);put(b,ring.x,ring.z+1.2)
 const pos=get(b);cast('kick');advance(100)
 assert.equal(get(b).hp,hp-35)
 assert.ok(Math.hypot(get(b).x-pos.x,get(b).z-pos.z)>1)
})
test('무술도장 · 들기 이동, 3초 해제, 들린 상대의 입력 차단',async()=>{
 const {a,b,cast,advance,get}=await training()
 cast('carry');advance(60);assert.equal(get(b).heldBy,a.id)
 b.send({attack:true,cast:'kick',tx:get(a).x,tz:get(a).z})
 a.send({x:1});advance(180)
 assert.equal(get(b).attack,0);assert.equal(get(b).x,get(a).x);assert.ok(get(b).y>1)
 a.send();advance(2750);assert.equal(get(b).heldBy,a.id)
 advance(10);assert.equal(get(b).heldBy,undefined);assert.ok(get(b).y<.25)
})
test('무술도장 · 바로 던지거나 들고 던지면 마우스 방향으로 이동',async()=>{
 for(const held of [false,true]){
  const {b,cast,advance,get,ring,point}=await training()
  if(held){cast('carry');advance(80)}
  const before=get(b),[x,z]=point(ring.x+2,ring.z)
  cast('toss',ring.x+2,ring.z);advance(100)
  const after=get(b)
  assert.equal(after.heldBy,undefined);assert.ok(after.y>.2)
  assert.ok((after.x-before.x)*(x-before.x)+(after.z-before.z)*(z-before.z)>2)
 }
})
test('무술도장 · 링 밖 샌드백 타격은 두 플레이어에게 전달',async()=>{
 const {a,b,put,bag,hall,advance,room}=await training()
 put(a,bag.x,bag.z-1.6)
 a.send({attack:true,yaw:hall.yaw});advance(160)
 for(const who of [a,b])assert.ok(room.view(who.token).tricks.some(f=>f.kind==='bag'))
})

test('무술도장 · 링에서 나가거나 상대가 연결을 끊으면 즉시 내려놓는다',async()=>{
 for(const leave of [false,true]){
  const {room,advance,a,b,ring,put,get,cast}=await training()
  cast('carry');advance(80)
  if(leave)room.leave(b.token)
  else put(a,ring.x+ring.half+.5,ring.z)
  advance(30)
  assert.equal(get(a).carrying,undefined)
  if(!leave)assert.equal(get(b).heldBy,undefined)
 }
})
test('무술도장 · 바깥에서 링 안을 조준한 번개도 차단한다',async()=>{
 const {advance,a,b,ring,put,get,cast}=await training()
 put(a,ring.x+ring.half+.8,ring.z)
 const hp=get(b).hp
 cast('lightning',ring.x,ring.z+1.4);advance(1500)
 assert.equal(get(b).hp,hp)
})

test('산타 모자와 복장은 착용과 선물만 가능하고 옷가게 상품으로 등록할 수 없다',async()=>{
 const {shopCatalog,defaultShopGoods,normalizeShopGoods}=await import('../shared/shopgoods.mjs')
 const {apparelStats}=await import('../shared/apparel.mjs')
 for(const item of ['santaHat','santaSuit']){
  assert.ok(!shopCatalog('apparel').some(g=>g.id===item))
  assert.ok(!defaultShopGoods.some(g=>g.item===item))
  assert.equal(normalizeShopGoods('apparel',[{kind:'gear',item,price:0}]),null)
 }
 assert.deepEqual(apparelStats({hat:'santaHat',top:'santaSuit'}),{defense:8,health:54})
})

test('장식 의상은 조합해도 방어 10%와 체력 60 이내이고 도장 세트가 최고다',async()=>{
 const {apparel,apparelStats}=await import('../shared/apparel.mjs')
 const {defaultShopGoods}=await import('../shared/shopgoods.mjs')
 const equipment=Object.keys(apparel).filter(id=>!['ironHelmet','ironSuit','jetHelmet','jetSuit'].includes(id))
 const price=id=>defaultShopGoods.find(g=>g.kind==='gear'&&g.item===id)?.price
 for(const id of equipment){
  const {defense,health}=apparel[id].stats
  assert.ok(defense>=1&&defense<=5&&health>=10&&health<=30,id)
  if(id==='aiGlasses'){
   assert.equal(price(id),5000)
   assert.deepEqual(apparel[id].stats,{defense:3,health:20})
  }else if(!['santaHat','santaSuit'].includes(id)){
   assert.ok(price(id)>=500&&price(id)<=1500,id)
   assert.equal(defense,Math.floor(price(id)/300),id)
   assert.equal(health,price(id)/50,id)
  }
 }
 assert.deepEqual(apparelStats({top:'dobok',hat:'mongkhon'}),{defense:10,health:60})
 assert.equal(price('dobok'),1500);assert.equal(price('mongkhon'),1500)
})

test('부활 보호: 사망 대기 후 15초 동안 공격과 밀치기, 빙결, 들기를 막고 만료된다',()=>{
 const {room,advance,connect}=scenario()
 const a=connect('부활'),b=connect('상대'),p=room._find(a.id),q=room._find(b.id)
 assert.equal(player(a.send(),a.id).shieldLeft,undefined)
 room._hurt(a.id,500,b.token)
 advance(9990)
 assert.equal(p.hp,0)
 advance(10)
 assert.equal(p.hp,p.maxHp)
 room._place(a.token,0,9);room._place(b.token,0,7.8)
 assert.equal(player(b.send(),a.id).shieldLeft,15)
 q.skills.add('iceAge');q.skills.add('carry')
 advance(100);b.send({cast:'carry',yaw:0});advance(100)
 assert.ok(!q.carrying&&!p.heldBy)
 b.send({attack:true,cast:'iceAge',yaw:0,tx:0,tz:9});advance(400)
 assert.equal(p.hp,p.maxHp);assert.equal(p.frozenUntil,0)
 assert.equal(p.knockX,0);assert.equal(p.knockZ,0)
 advance(14390)
 assert.equal(player(a.send(),a.id).shieldLeft,1)
 advance(10)
 assert.equal(player(b.send({attack:true,yaw:0}),a.id).shieldLeft,undefined)
 advance(400)
 assert.ok(p.hp<p.maxHp)
})

test('부활 보호: 이동과 회복은 유지하고 주먹, 총기, 공격 스킬은 즉시 해제한다',()=>{
 for(const mode of ['fist','rifle','lightning']){
  const {room,advance,connect}=scenario()
  const a=connect('보호'),p=room._find(a.id)
  room._hurt(a.id,500);advance(10000);room._place(a.token,0,9)
  p.skills.add('spring');p.skills.add('lightning');p.owned.add('rifle')
  a.send({x:1,cast:'spring',tx:0,tz:9});advance(150)
  assert.equal(player(a.send(),a.id).shieldLeft,15)
  advance(100)
  const frame=a.send(mode==='lightning'?{cast:mode,tx:0,tz:9}:{weapon:mode,attack:true})
  assert.equal(player(frame,a.id).shieldLeft,undefined,mode)
 }
})

test('부활 보호: 차량 충돌 피해와 밀려남을 막고 실패한 들기로는 풀리지 않는다',()=>{
 const {room,advance,connect}=scenario(),a=connect('안전'),p=room._find(a.id)
 room._hurt(a.id,500);advance(10000)
 room._place(a.token,60,61.7)
 p.skills.add('carry')
 const car=a.send({cast:'carry'}).cars[0]
 Object.assign(car,{x:60,z:60,yaw:0,speed:22})
 advance(50)
 assert.equal(player(a.send(),a.id).shieldLeft,15)
 assert.equal(p.hp,p.maxHp)
 assert.equal(p.knockZ,0)
})
