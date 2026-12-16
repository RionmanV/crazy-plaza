import test from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes,createHash,randomUUID} from 'node:crypto'
import {createPostgresStore} from '../db/postgres.mjs'
import {questId} from '../shared/npcs.mjs'

test('PostgreSQL: NPC 퀘스트 칸별로 진행과 골드·장비 보상을 한 번만 저장한다',
 {skip:!process.env.TEST_DATABASE_URL},async()=>{
 const url=new URL(process.env.TEST_DATABASE_URL)
 assert.match(url.pathname,/_test$/)
 const store=await createPostgresStore(url.href)
 const hash=randomBytes(32).toString('hex')
 let npc
 try{
  await store.createGuest(hash)
  const {id,gold}=await store.session(hash)
  npc=await store.saveNpc(null,{name:'퀘스트 테스트'})
  const extra=questId(npc,2)
  await store.startQuest(id,npc)
  await store.startQuest(id,extra)
  assert.equal(await store.finishQuest(id,extra,25,false,'straw'),String(BigInt(gold)+25n))
  assert.equal(await store.finishQuest(id,extra,25,false,'straw'),null)
  assert.deepEqual(await store.questStates(id),{[npc]:false,[extra]:true})
  assert.ok((await store.inventory(id)).gear.includes('straw'))
  await store.dropQuest(id,npc)
  assert.deepEqual(await store.questStates(id),{[extra]:true})
  const clerk=await store.saveClerkQuests('chief',{host:'chief',quests:[{slot:32}]})
  assert.equal(await store.saveClerkQuests('chief',{host:'chief',quests:[{slot:32},{slot:33}]}),clerk)
  assert.equal(await store.saveNpc(clerk,{name:'촌장봇'}),null)
  await store.startQuest(id,questId(clerk,32))
  assert.equal((await store.questStates(id))[questId(clerk,32)],false)
  await store.deleteNpc(clerk)
 }finally{
  if(npc)await store.deleteNpc(npc)
  await store.revoke(hash)
  await store.close()
 }
})

test('PostgreSQL: 꿀팁봇 등록과 가죽 수량을 저장하고 판매를 중복 처리하지 않는다',
 {skip:!process.env.TEST_DATABASE_URL},async()=>{
 const url=new URL(process.env.TEST_DATABASE_URL)
 assert.match(url.pathname,/_test$/)
 const store=await createPostgresStore(url.href)
 const hash=randomBytes(32).toString('hex')
 try{
  await store.createGuest(hash)
  const {id,gold}=await store.session(hash)
  await store.setTipsFriend(id,true)
  assert.deepEqual(await store.collectHides(id,3,'tiger'),{tiger:3,leopard:0,bear:0})
  assert.deepEqual(await store.collectHides(id,2,'leopard'),{tiger:3,leopard:2,bear:0})
  assert.deepEqual(await store.outdoor(id),{tips_friend:true,hides:0,tiger:3,leopard:2,bear:0})
  const paid=(await Promise.all([store.sellHides(id,{tiger:2,leopard:5}),store.sellHides(id,{tiger:2,leopard:5})])).filter(Boolean)
  // 두 연결 중 어느 쪽이 먼저 잠금을 얻는지는 정해져 있지 않다.
 assert.equal(paid.length,2)
 paid.sort((a,b)=>b.tiger_sold-a.tiger_sold)
 assert.deepEqual(paid[0],{tiger_sold:2,leopard_sold:2,tiger:1,leopard:0,bear:0,bear_sold:0,gold:String(BigInt(gold)+40n)})
  assert.deepEqual(paid[1],{tiger_sold:1,leopard_sold:0,tiger:0,leopard:0,bear:0,bear_sold:0,gold:String(BigInt(gold)+52n)})
  assert.deepEqual(await store.outdoor(id),{tips_friend:true,hides:0,tiger:0,leopard:0,bear:0})
  assert.equal((await store.collectHides(id,3,'bear')).bear,3)
  assert.deepEqual(await store.sellHides(id,{bear:4}),{tiger_sold:0,leopard_sold:0,bear_sold:3,tiger:0,leopard:0,bear:0,gold:String(BigInt(gold)+106n)})
 }finally{await store.revoke(hash);await store.close()}
})

test('PostgreSQL: 차량별 앞좌석 설정이 집 저장과 재접속 뒤에도 유지된다',
 {skip:!process.env.TEST_DATABASE_URL},async()=>{
 const url=new URL(process.env.TEST_DATABASE_URL)
 assert.match(url.pathname,/_test$/)
 const store=await createPostgresStore(url.href)
 const subject='seats-'+randomUUID(),hash=randomBytes(32).toString('hex')
 try{
  await store.createSession(hash,{sub:subject,email:subject+'@example.test',name:'좌석 테스트'})
  const {id}=await store.session(hash)
  const sedan={driver:[randomUUID()],passenger:[]},retona={driver:[],passenger:[randomUUID()]}
  await Promise.all([store.setCarSeats(id,'myCar',sedan),store.setCarSeats(id,'myRetona',retona)])
  await store.setPlaces(id,{last:{x:10,z:20}})
  const {places}=await store.session(hash)
  assert.deepEqual(places.seatAccess,{myCar:sedan,myRetona:retona})
  assert.deepEqual(places.last,{x:10,z:20})
 }finally{
  await store.revoke(hash)
  await store.close()
 }
})

test('PostgreSQL: nickname friend requests, duplicate requests, acceptance and guests',
 {skip:!process.env.TEST_DATABASE_URL},async()=>{
 const url=new URL(process.env.TEST_DATABASE_URL)
 assert.match(url.pathname,/_test$/)
 const store=await createPostgresStore(url.href)
 const suffix=randomBytes(4).toString('hex'),hashes=[0,1,2].map(()=>randomBytes(32).toString('hex'))
 const names=['A'+suffix,'B'+suffix]
 try{
  for(const [i,name] of names.entries()){
   await store.createSession(hashes[i],{sub:name,email:name+'@example.test',name})
   await store.nickname((await store.session(hashes[i])).id,name)
  }
  await store.createGuest(hashes[2])
  const [a,b,guest]=await Promise.all(hashes.map(hash=>store.session(hash)))
  assert.equal((await store.requestFriend(guest.id,names[0])).status,'guest')
  assert.equal((await store.requestFriend(a.id,names[0])).status,'self')
  assert.equal((await store.requestFriend(a.id,names[1])).status,'sent')
  assert.equal((await store.requestFriend(a.id,names[1])).status,'already')
  assert.equal((await store.requestFriend(b.id,names[0])).status,'accepted')
  assert.deepEqual(await store.friends(a.id),[{uid:b.id,name:names[1],state:'friend'}])
  await store.removeFriend(a.id,b.id)
  assert.equal((await store.requestFriend(a.id,names[1])).status,'sent')
  assert.equal(await store.answerFriend(b.id,a.id,true),true)
  assert.deepEqual(await store.friends(b.id),[{uid:a.id,name:names[0],state:'friend'}])
 }finally{
  await Promise.all(hashes.map(hash=>store.revoke(hash)))
  await store.close()
 }
})

test('PostgreSQL: atomic first reward, persistent sessions and app permissions',
 {skip:!process.env.TEST_DATABASE_URL},async()=>{
 const url=new URL(process.env.TEST_DATABASE_URL)
 assert.match(url.pathname,/_test$/,'Use an isolated database whose name ends with _test')
 const store=await createPostgresStore(url.href)
 const subject='test-'+randomBytes(20).toString('hex')
 const profile={sub:subject,email:subject+'@example.test',name:'테스트'}
 const hashes=[1,2].map(()=>createHash('sha256').update(randomBytes(32)).digest('hex'))
 try {
  await Promise.all(hashes.map(hash=>store.createSession(hash,profile)))
  const a=await store.session(hashes[0]),b=await store.session(hashes[1])
  assert.equal(a.id,b.id);assert.equal(a.gold,'0');assert.equal(b.role,'USER')
  assert.equal(a.firstLoginReward,1000)
  const rewards=await Promise.all([store.claimFirstLoginReward(a.id),store.claimFirstLoginReward(b.id)])
  assert.deepEqual(rewards.sort(),['1000',null])
  const rewarded=await store.session(hashes[0])
  assert.equal(rewarded.gold,'1000');assert.equal(rewarded.firstLoginReward,null)
  const items=await store.inventory(a.id)
  assert.equal(items.characters.length,1);assert.ok(items.weapons.some(w=>w.id==='fists'))
  assert.ok(!items.weapons.some(w=>w.id==='repulsor'))
  await assert.rejects(()=>store.giveWeapon(a.id,'repulsor',2),{code:'22023'})
  const second=await createPostgresStore(url.href)
  try{assert.equal((await second.session(hashes[0])).id,a.id)}finally{await second.close()}
  await store.nickname(a.id,'T'+randomBytes(4).toString('hex'))
  await assert.rejects(()=>store.nickname(a.id,'second'),{code:'22023'})
  const {Pool}=await import('pg');const pool=new Pool({connectionString:url.href})
  try{
   await assert.rejects(()=>pool.query('UPDATE plaza.profiles SET gold=999999 WHERE user_id=$1',[a.id]),{code:'42501'})
   await assert.rejects(()=>pool.query("UPDATE plaza.user_roles SET role='SUPER_ADMIN' WHERE user_id=$1",[a.id]),{code:'42501'})
  }finally{await pool.end()}
  await store.revoke(hashes[0]);assert.equal(await store.session(hashes[0]),null)
 }finally{await store.close()}
})


test('PostgreSQL: only one simultaneous fountain toss can spend the last gold',
 {skip:!process.env.TEST_DATABASE_URL},async()=>{
 const url=new URL(process.env.TEST_DATABASE_URL)
 assert.match(url.pathname,/_test$/)
 const store=await createPostgresStore(url.href),hash=createHash('sha256').update(randomBytes(32)).digest('hex')
 try{
  await store.createGuest(hash)
  const guest=await store.session(hash)
  assert.equal(guest.gold,'100');assert.equal(guest.firstLoginReward,null)
  await store.giveGold(guest.id,-99)
  const spent=await Promise.all([store.tossFountainCoin(guest.id),store.tossFountainCoin(guest.id)])
  assert.equal(spent.filter(balance=>balance==='0').length,1)
  assert.equal(spent.filter(balance=>balance===null).length,1)
  assert.equal((await store.session(hash)).gold,'0')
 }finally{await store.revoke(hash);await store.close()}
})

test('PostgreSQL: two independent gacha machines charge and grant atomically, with safe retries',
 {skip:!process.env.TEST_DATABASE_URL},async()=>{
 const url=new URL(process.env.TEST_DATABASE_URL)
 assert.match(url.pathname,/_test$/)
 const store=await createPostgresStore(url.href),hash=randomBytes(32).toString('hex')
 try{
  await store.createGuest(hash)
  const guest=await store.session(hash),request=randomUUID()
  const [left,right]=await store.gachaList()
  assert.equal((await store.rollGacha(guest.id,'left',left.revision,request)).status,'empty')
  const configured=await store.setGacha({...left,price:60,prizes:[{kind:'gear',id:'myBicycle',amount:1,weight:1}]})
  const current=configured[0]
  assert.deepEqual(configured[1],right)
  assert.equal(await store.setGacha(left),null)
  assert.equal((await store.rollGacha(guest.id,'left',left.revision,request)).status,'changed')
  const draws=await Promise.all([store.rollGacha(guest.id,'left',current.revision,request),store.rollGacha(guest.id,'left',current.revision,request)])
  assert.ok(draws.every(d=>d.status==='ok'&&d.id==='myBicycle'&&d.gold==='40'))
  assert.equal(draws.filter(d=>d.replayed).length,1)
  assert.ok((await store.inventory(guest.id)).gear.includes('myBicycle'))
  assert.equal((await store.rollGacha(guest.id,'left',current.revision,randomUUID())).status,'poor')
  await store.giveGold(guest.id,25)
  const duplicate=await store.rollGacha(guest.id,'left',current.revision,randomUUID())
  assert.equal(duplicate.refunded,true);assert.equal(duplicate.gold,'65')
  const other=(await store.setGacha({...right,price:5,prizes:[{kind:'gold',id:'gold',amount:20,weight:1}]}))[1]
  assert.equal((await store.rollGacha(guest.id,'right',other.revision,randomUUID())).gold,'80')
  const changed=(await store.setGacha({...other,price:10,prizes:[{kind:'weapon',id:'baseball_bat',amount:2,weight:1}]}))[1]
  assert.equal((await store.rollGacha(guest.id,'right',changed.revision,randomUUID())).gold,'70')
  assert.equal((await store.inventory(guest.id)).weapons.find(w=>w.id==='baseball_bat').copies,2)
 }finally{await store.revoke(hash);await store.close()}
})

test('PostgreSQL: 중복 무기는 한 번에 지급해도 2·4·7개에서 자동으로 승급한다',
 {skip:!process.env.TEST_DATABASE_URL},async()=>{
 const url=new URL(process.env.TEST_DATABASE_URL)
 assert.match(url.pathname,/_test$/)
 const store=await createPostgresStore(url.href)
 const hash=randomBytes(32).toString('hex')
 try{
  await store.createGuest(hash)
  const {id}=await store.session(hash)
  for(const [amount,count,stars] of [[2,2,1],[1,3,1],[1,4,2],[2,6,2],[1,7,3],[3,10,3]]){
   await store.giveWeapon(id,'brush',amount)
   const item=(await store.inventory(id)).weapons.find(w=>w.id==='brush')
   assert.deepEqual([item.copies,item.stars,item.maxStars],[count,stars,3])
  }
  await Promise.all([store.giveWeapon(id,'ak47',4),store.giveWeapon(id,'ak47',3)])
  assert.equal((await store.session(hash)).stars.ak47,3)
 }finally{await store.close()}
})
