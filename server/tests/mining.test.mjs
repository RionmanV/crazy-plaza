import {readFileSync} from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {createPlaza} from '../game/room.mjs'
import {memoryStoreForTests} from '../db/postgres.mjs'
import {defaultShopGoods,shopCatalog} from '../shared/shopgoods.mjs'
import {landmarkPosition,storedMapLayout} from '../shared/map-layout.mjs'
import {plazaRoadsFor} from '../shared/terrain.mjs'
import {mine,smith,digTime,dealer,rollOre,oreValue,ores,oreIds} from '../shared/mining.mjs'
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
