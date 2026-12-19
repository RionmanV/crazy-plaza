import {readFileSync} from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {createPlaza} from '../game/room.mjs'
import {memoryStoreForTests} from '../db/postgres.mjs'
import {defaultShopGoods,shopCatalog} from '../shared/shopgoods.mjs'
import {landmarkPosition,storedMapLayout} from '../shared/map-layout.mjs'
import {plazaRoadsFor} from '../shared/terrain.mjs'
import {veins,mine,smith,digTime,dealer,rollOre,oreValue,ores,oreIds} from '../shared/mining.mjs'
import {chooseInteraction} from '../shared/plaza-interactions.mjs'
import {clearAt} from '../shared/world.mjs'
import {editableRoads} from '../shared/terrain.mjs'

test('광산: 진입로, 바위 사방, 매입대 앞에서 상호작용 가능',()=>{
 const road=editableRoads.find(r=>r.key==='mine-approach')
 for(const [x,z] of road.points)assert.ok(clearAt(x,z),x+','+z)
 assert.ok(!clearAt(mine.x,mine.z))
 for(let i=0;i<16;i++){
  const a=i*Math.PI/8,p={x:mine.x+5.2*Math.cos(a),z:mine.z+5.2*Math.sin(a),y:0}
  assert.ok(clearAt(p.x,p.z))
  assert.equal(chooseInteraction(p,[],[])?.kind,'mine')
  assert.notEqual(chooseInteraction({...p,y:4},[],[])?.kind,'mine')
 }
 const front={...dealer,y:0,z:dealer.z+2.5}
 assert.ok(clearAt(front.x,front.z))
 assert.equal(chooseInteraction(front,[],[])?.kind,'oreDealer')
})
test('광산: 광물별 확률과 가격',()=>{
 const counts={}
 for(let i=0;i<1000;i++){
  const id=rollOre((i+.5)/1000)
  counts[id]=(counts[id]??0)+1
 }
 for(const id of oreIds)assert.equal(counts[id],ores[id].weight)
 assert.equal(oreValue(counts),2860)
 const sql=readFileSync(new URL('../../db/migrations/079_ore_marshmallow_prices.sql',import.meta.url),'utf8')
 const prices=Object.fromEntries([...sql.matchAll(/WHEN '(\w+)' THEN (\d+)/g)].map(([,id,value])=>[id,Number(value)]))
 assert.deepEqual(prices,Object.fromEntries(oreIds.map(id=>[id,ores[id].price])))
})
test('광산: 3초에 하나, 재입력과 이동 취소, 저장 후 상인에게 한 번만 판매',async()=>{
 const store=memoryStoreForTests()
 await store.createGuest('miner')
 const guest=await store.session('miner'),uid=guest.id
 let now=0,sequence=0
 await store.giveGold(uid,500)
 const room=createPlaza(()=>now,{phoneStore:store,onShopBuy:(...args)=>store.buyShopGood(...args)})
 room.setShopGoods(defaultShopGoods)
 const entry=room.join('광부',{uid,gold:String(Number(guest.gold)+500)})
 const p=room._find(entry.id)
 const advance=ms=>{for(let i=0;i<ms;i+=10){now+=10;room.tick()}}
 const press=(extra={})=>room.input(entry.token,{x:0,z:0,yaw:0,run:false,dodge:false,attack:false,weapon:'pickaxe',sequence:++sequence,interact:true,interactId:sequence,...extra})
 const flush=()=>new Promise(setImmediate)
 const rock=()=>room._place(entry.token,mine.x,mine.z+5.2,0)
 rock();advance(100);press()
 assert.equal(p.mining,null)
 const buy={buy:'shop:smith:weapon:pickaxe',interact:false}
 press(buy);await flush()
 assert.ok(!p.owned.has('pickaxe'))
 room._place(entry.token,smith.x,smith.z+2.5,0);advance(850)
 assert.equal(chooseInteraction(p,[],[])?.kind,'smith')
 press(buy);await flush()
 assert.ok(p.owned.has('pickaxe'))
 assert.equal(Number(p.gold),Number(guest.gold))
 rock();advance(850);press()
 assert.ok(Math.cos(p.yaw)<-.99)
 assert.equal(p.mining?.end,now+3000)
 advance(80)
 const frame=press().players.find(s=>s.id===entry.id)
 assert.equal(frame.miningDuration,3000)
 assert.equal(frame.miningLeft,2920)
 advance(920);press();advance(1990);await flush()
 assert.equal(oreValue(p.oreBag),0)
 advance(10);await flush()
 assert.equal(p.oreBag[p.mined.id],1)
 assert.equal(press({interact:false}).players.find(s=>s.id===entry.id).mined,p.mined.id)
 assert.equal(Object.values(p.oreBag).reduce((a,b)=>a+b,0),1)
 const value=oreValue(p.oreBag)
 advance(3500);await flush()
 assert.deepEqual((await store.outdoor(uid)).ores,p.oreBag)
 assert.equal(oreValue(p.oreBag),value)
 press();advance(500);room._place(entry.token,mine.x,mine.z+9,0);advance(3100);await flush()
 assert.equal(p.mining,null)
 assert.equal(oreValue(p.oreBag),value)
 room._place(entry.token,dealer.x,dealer.z+2.5,0);advance(100);press();await flush()
 assert.equal(Number(p.gold),Number(guest.gold)+value)
 assert.deepEqual(p.oreBag,{})
 advance(800);press();await flush()
 assert.equal(Number(p.gold),Number(guest.gold)+value)
 assert.deepEqual((await store.outdoor(uid)).ores,{})
})
test('광산: 상인은 곡괭이만 팔고, 별마다 채굴 시간이 줄고, 편집하면 길이 따라간다',()=>{
 assert.deepEqual(shopCatalog('smith').map(g=>g.id),['pickaxe'])
 assert.deepEqual([0,1,2,3].map(digTime),[3000,2800,2600,2400])
 const layout={...storedMapLayout,landmarks:{...storedMapLayout.landmarks,mine:{x:-312,z:-315}}}
 assert.deepEqual(landmarkPosition('mine',layout),{x:-312,z:-315})
 assert.deepEqual(plazaRoadsFor(layout).find(r=>r.key==='mine-approach').points.at(-1),[-307,-305])
})

test('개인 광맥과 자정 한도, 누적 칭호',async()=>{
 const start=Date.parse('2026-01-01T00:00Z')
 let ms=start
 const store=memoryStoreForTests({clock:()=>ms})
 assert.equal(veins.length,3)
 assert.equal(await store.wearTitle('a','분쇄기'),false)
 const dig=(uid='a',rock=0)=>store.mineOre(uid,'coal',rock)
 for(let i=0;i<30;i++)assert.ok((await dig()).bag)
 assert.ok((await dig()).blocked)
 assert.ok((await dig('b')).bag)
 assert.ok((await dig('a',1)).bag)
 assert.equal(await store.wearTitle('a','분쇄기'),false)
 for(let i=31;i<2000;i++){
  if((i-31)%30===0)ms+=180000
  assert.ok((await dig()).bag)
 }
 assert.ok((await dig('a',2)).blocked)
 assert.ok(await store.wearTitle('a','분쇄기'))
 ms=start+15*3600000
 const {state}=await dig('a',2)
 assert.equal(state.used,1)
 assert.equal(state.total,2001)
 assert.equal(state.title,'분쇄기')
})
test('칭호 공개와 개인 채굴 정보 분리, 사망 중복 방지',async()=>{
 const store=memoryStoreForTests()
 await store.mineOre('a','coal',1)
 let now=0,sequence=0
 const room=createPlaza(()=>now,{phoneStore:store})
 const a=room.join('오리',{uid:'a',outdoor:await store.outdoor('a')}),b=room.join('곰이',{uid:'b'})
 const send=(p,extra={})=>room.input(p.token,{x:0,z:0,yaw:0,run:false,dodge:false,attack:false,weapon:'fist',sequence:++sequence,...extra})
 send(a,{phone:{do:'title',title:'뉴비'}})
 await new Promise(setImmediate)
 now+=400;room.tick()
 assert.equal(send(a,{chat:'안녕'}).players.find(p=>p.id===a.id).veinState[1],1)
 const view=send(b),other=view.players.find(p=>p.id===a.id)
 assert.equal(other.veinState,undefined)
 assert.equal(other.title,'뉴비')
 assert.equal(view.chat.find(c=>c.text==='안녕')?.title,'뉴비')
 room._hurt(a.id,500,b.token);room._hurt(a.id,500,b.token)
 await new Promise(setImmediate)
 const deaths=await store.activityList('death','오리',null)
 assert.equal(deaths.length,1)
 assert.equal(deaths[0].other_name,'곰이')
})
test('베타 참가와 맨손 3성 이상·기술 3종, 칭호 해제와 재접속',async()=>{
 const store=memoryStoreForTests(),uid='tester'
 const room=createPlaza(()=>1000,{phoneStore:store})
 const entry=room.join('수련생',{uid,stars:{fist:4},skills:['carry','toss','kick']})
 await new Promise(setImmediate)
 assert.equal(room._find(entry.id).title,'뉴비')
 assert.equal(await store.wearTitle(uid,'단련'),true)
 assert.equal(await store.wearTitle(uid,'Beta Tester'),true)
 const after=createPlaza(()=>5000,{phoneStore:store,betaActive:false})
 const re=after.join('수련생',{uid,outdoor:await store.outdoor(uid)})
 assert.equal(after._find(re.id).title,'Beta Tester')
 after.join('방문객',{uid:'late'})
 assert.equal(await store.wearTitle('late','Beta Tester'),false)
 assert.equal(await store.wearTitle(uid,''),true)
 assert.equal((await store.outdoor(uid)).miner.title,'')
})
test('K-PASS는 100회 결제 다음부터 자동 할인, 불사조는 777회 사망',async()=>{
 const store=memoryStoreForTests()
 await store.createGuest('pass')
 const uid=(await store.session('pass')).id
 await store.giveGold(uid,600)
 for(let i=1;i<=100;i++){
  assert.equal(await store.wearTitle(uid,'K-PASS'),false)
  assert.equal((await store.busTicket(uid)).paid,5)
 }
 assert.ok(await store.wearTitle(uid,'K-PASS'))
 await store.wearTitle(uid,'뉴비')
 assert.equal((await store.busTicket(uid)).paid,4)
 for(let i=0;i<776;i++)await store.recordDeath({uid})
 assert.equal(await store.wearTitle(uid,'불사조'),false)
 await store.recordDeath({uid})
 assert.ok(await store.wearTitle(uid,'불사조'))
})
