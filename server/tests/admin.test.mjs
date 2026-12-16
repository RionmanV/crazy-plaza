import test from 'node:test'
import assert from 'node:assert/strict'
import {memoryStoreForTests} from '../db/postgres.mjs'
import {createAdminServer} from '../admin.mjs'
import {createPlaza} from '../game/room.mjs'
import {createAuthServer} from '../index.mjs'
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {gachaStations} from '../shared/shops.mjs'

test('admin can edit the chief gift without resetting claims, or explicitly start a new campaign',async()=>{
 const store=memoryStoreForTests(),plaza=createPlaza()
 await store.createSession('chief-login',{sub:'chief-player',name:'오리',email:'chief@example.test'})
 const admin=await createAdminServer({store,plaza,port:0}).start()
 const base='http://127.0.0.1:'+admin.address().port+'/chief-gift'
 const call=body=>fetch(base,{method:body?'POST':'GET',headers:{'X-Admin':'1','Content-Type':'application/json'},body:body?JSON.stringify(body):undefined})
 try{
  assert.equal((await fetch(base)).status,403)
  const {config,items}=await (await call()).json()
  assert.equal(config.item,'santaHat')
  assert.ok(items.some(item=>item.id==='santaHat'&&item.name==='산타 모자'))
  assert.equal((await store.claimChiefGift('chief-player')).received,true)
  const edit={...config,line:'새해 복 많이 받아!',item:'scarf',newCampaign:false}
  assert.equal((await call({...edit,item:'invalid'})).status,400)
  const {config:updated}=await (await call(edit)).json()
  assert.equal((await call(edit)).status,409)
  assert.equal(updated.campaign,config.campaign)
  assert.equal(await store.claimChiefGift('chief-player'),null)
  const {config:next}=await (await call({...updated,newCampaign:true})).json()
  assert.equal(next.campaign,config.campaign+1)
  assert.deepEqual(await store.claimChiefGift('chief-player'),{line:edit.line,item:'scarf',received:true})
  const {config:disabled}=await (await call({...next,enabled:false,newCampaign:true})).json()
  assert.equal(await store.claimChiefGift('chief-player'),null)
  await call({...disabled,enabled:true,newCampaign:false})
  assert.equal((await store.claimChiefGift('chief-player')).received,false,'already owned gear remains unique')
  assert.deepEqual((await store.adminLog(10)).map(row=>row.action),Array(4).fill('chief-gift'))
 }finally{admin.close()}
})

test('admin gacha edits update the plaza, and a player rolls only at the selected machine',async()=>{
 const store=memoryStoreForTests()
 await store.createSession('gacha-login',{sub:'gacha-player',name:'오리',email:'gacha@example.test'})
 await store.giveGold('gacha-player',100)
 let time=1
 const plaza=createPlaza(()=>time,{onGacha:(...args)=>store.rollGacha(...args)})
 const admin=await createAdminServer({store,plaza,port:0}).start()
 const base='http://127.0.0.1:'+admin.address().port
 const call=async(path,body)=>fetch(base+path,{method:body?'POST':'GET',headers:{'X-Admin':'1','Content-Type':'application/json'},body:body?JSON.stringify(body):undefined})
 try{
  assert.equal((await fetch(base+'/gacha')).status,403)
  const initial=await (await call('/gacha')).json()
  for(const category of ['무기','도구','상의','모자','스킬','차량','골드'])assert.ok(initial.catalog.some(row=>row.category===category))
  const edit={revision:0,price:35,prizes:[{kind:'gear',id:'frogHood',amount:1,weight:1}]}
  assert.equal((await call('/gacha/left',{...edit,price:-5})).status,400)
  assert.equal((await call('/gacha/left',edit)).status,200)
  assert.equal((await call('/gacha/left',edit)).status,409)
  assert.equal(plaza.gachaList()[0].price,35)
  assert.equal(plaza.gachaList()[0].prizes[0].name,'개구리 우비 후드')
  assert.deepEqual(plaza.gachaList()[1],initial.machines[1])
  const player=plaza.join('오리',{uid:'gacha-player',gold:'100'})
  const input=(command={})=>{time+=900;return plaza.input(player.token,{x:0,z:0,yaw:0,sequence:time,...command})}
  const buy='gacha:left:1:'+randomUUID()
  plaza._place(player.token,...gachaStations[1],0)
  assert.equal(input({buy}).trade.ok,false)
  assert.equal((await store.session('gacha-login')).gold,'100')
  plaza._place(player.token,...gachaStations[0],0)
  input({buy})
  await new Promise(resolve=>setImmediate(resolve))
  const drawn=input({clothing:{hat:'frogHood'}})
  assert.equal(drawn.trade.ok,true)
  assert.equal(drawn.gold,'65')
  assert.ok(drawn.players.some(p=>p.id===player.id&&p.clothing.hat==='frogHood'))
  assert.ok((await store.inventory('gacha-player')).gear.includes('frogHood'))
 }finally{admin.close()}
})

test('admin program: members only, change a bag, give to many, and the duck in the plaza updates', async () => {
 const store = memoryStoreForTests(), plaza = createPlaza()
 await store.createSession('h1', {sub:'m1', name:'오리', email:'a@test.localhost'});await store.nickname('m1','오리왕')
 await store.createSession('h2', {sub:'m2', name:'거위', email:'b@test.localhost'})
 await store.claimFirstLoginReward('m2')
 await store.createGuest('h3')
 const admin = await createAdminServer({store, plaza, port:0}).start()
 const base = 'http://127.0.0.1:' + admin.address().port
 const call = async (path, body, headers={}) => {
  const res = await fetch(base + path, {method: body===undefined?'GET':'POST', body: body===undefined?undefined:JSON.stringify(body),
   headers: {'X-Admin':'1', ...(body===undefined?{}:{'Content-Type':'application/json'}), ...headers}})
  return {status: res.status, body: await res.json()}
 }
 try {
  // Browsers and requests without the program's header are turned away.
  assert.equal((await call('/members', undefined, {Origin:'http://evil.test'})).status, 403)
  assert.equal((await fetch(base + '/members')).status, 403)

  const catalog = (await call('/catalog')).body
  assert.ok(catalog.weapons.some(w=>w.id==='fist'&&w.name==='주먹'))
  assert.ok(catalog.skills.some(s=>s.id==='lightning'))
  assert.ok(catalog.gear.some(g=>g.id==='ironSuit'&&g.kind==='상의'))

  // Guests are not members.
  const list = (await call('/members')).body.members
  assert.deepEqual(list.map(m=>m.id).sort(), ['m1','m2'])
  assert.deepEqual((await call('/members?q=왕')).body.members.map(m=>m.id), ['m1'])
  assert.equal((await call('/members/guest-1')).status, 404)

  // The member is in the plaza holding the hammer.
  const entry = plaza.join('오리왕', {uid:'m1', gold:'1000', weapon:'hammer', owned:['fist','hammer'], stars:{fist:0,hammer:0}})
  assert.ok((await call('/members')).body.members.find(m=>m.id==='m1').online)

  let account = (await call('/members/m1/gold', {mode:'set', amount:'5000'})).body
  assert.equal(account.member.gold, '5000')
  account = (await call('/members/m1/gold', {mode:'add', amount:-7000})).body
  assert.equal(account.member.gold, '0')
  account = (await call('/members/m1/weapon', {weapon:'katana', stars:9, copies:3})).body
  assert.deepEqual(account.weapons.find(w=>w.id==='katana'), {id:'katana', name:'칼', stars:3, copies:7, maxStars:3, equipped:false})
  assert.equal((await call('/members/m1/weapon', {weapon:'fist', stars:0, copies:0})).status, 400)
  account = (await call('/members/m1/weapon', {weapon:'hammer', stars:0, copies:0})).body
  assert.ok(!account.weapons.some(w=>w.id==='hammer'))

  // Give to both members at once; then take a skill away again.
  const given = (await call('/give', {members:['m1','m2','guest-1'], kind:'skill', id:'wave'})).body.results
  assert.deepEqual(given.map(r=>r.ok), [true, true, false])
  assert.ok((await call('/give', {members:['m1','m2'], kind:'gold', count:250})).body.results.every(r=>r.ok))
  assert.equal((await call('/members/m2')).body.member.gold, '1250')
  await call('/give', {members:['m1'], kind:'gear', id:'straw'})
  account = (await call('/members/m1/remove', {kind:'skill', id:'wave'})).body
  assert.deepEqual(account.skills, [])
  assert.deepEqual(account.gear, ['straw'])

  // The duck got all of it: no hammer in hand any more, the katana, the gold and the hat.
  const snap = plaza.input(entry.token, {x:0, z:0, yaw:0, sequence:1})
  const me = snap.players.find(p=>p.id===entry.id)
  assert.equal(me.weapon, 'fist')
  assert.equal(snap.gold, '250')
  assert.ok(me.grants >= 5)
  // Nickname: the admin can change it (rules as when choosing one; no duplicates); the duck's name follows.
  assert.equal((await call('/members/m1/nickname', {nickname:'x'})).status, 400)
  await store.nickname('m2','거위왕')
  assert.equal((await call('/members/m1/nickname', {nickname:'거위왕'})).status, 409)
  account = (await call('/members/m1/nickname', {nickname:'새오리'})).body
  assert.equal(account.member.nickname, '새오리')
  assert.equal(plaza._find(entry.id).name, '새오리')
  assert.ok((await call('/log')).body.log.some(e=>e.action==='nickname'&&e.detail.to==='새오리'))
  // Lock the plaza: only accounts inside right now may join; unlock opens it again.
  assert.equal((await call('/lock')).body.locked, false)
  assert.equal((await call('/lock', {locked:true})).body.locked, true)
  assert.equal(plaza.canJoin('m1'), true)
  assert.equal(plaza.canJoin('m2'), false)
  assert.equal((await call('/lock', {locked:'yes'})).status, 400)
  assert.equal((await call('/lock', {locked:false})).body.locked, false)
  assert.equal(plaza.canJoin('m2'), true)
  assert.ok((await call('/log')).body.log.length >= 6)
 } finally {admin.close()}
})

test('admin program: delete a member (confirmed by id); the duck leaves and the log keeps who it was', async () => {
 const store = memoryStoreForTests(), plaza = createPlaza()
 await store.createSession('h1', {sub:'m1', name:'김현민', email:'very.long.address.for.testing@school.test.localhost'});await store.nickname('m1','HM')
 await store.createSession('h2', {sub:'m2', name:'김현민', email:'other@test.localhost'})
 await store.createGuest('h3')
 const admin = await createAdminServer({store, plaza, port:0}).start()
 const base = 'http://127.0.0.1:' + admin.address().port
 const call = async (path, body) => {
  const res = await fetch(base + path, {method: body===undefined?'GET':'POST', body: body===undefined?undefined:JSON.stringify(body),
   headers: {'X-Admin':'1', ...(body===undefined?{}:{'Content-Type':'application/json'})}})
  return {status: res.status, body: await res.json()}
 }
 try {
  // The whole email comes back (the program shows it in full).
  assert.equal((await call('/members/m1')).body.member.email, 'very.long.address.for.testing@school.test.localhost')
  const entry = plaza.join('HM', {uid:'m1', gold:'0', weapon:'fist', owned:['fist'], stars:{fist:0}})
  assert.ok(plaza.online().has('m1'))
  // Without the id again as the confirmation nothing happens; guests and unknown ids are not members.
  assert.equal((await call('/members/m1/delete', {})).status, 400)
  assert.equal((await call('/members/m1/delete', {confirm:'m2'})).status, 400)
  assert.equal((await call('/members/guest-1/delete', {confirm:'guest-1'})).status, 404)
  assert.ok((await call('/members/m1')).body.member)
  // Deleted: gone from the list, out of the plaza, the session no longer signs in, and the log says who.
  assert.deepEqual((await call('/members/m1/delete', {confirm:'m1'})).body, {deleted:'m1'})
  assert.deepEqual((await call('/members')).body.members.map(m=>m.id), ['m2'])
  assert.equal((await call('/members/m1')).status, 404)
  assert.ok(!plaza.online().has('m1'))
  assert.equal(plaza._find(entry.id), undefined)
  assert.equal(await store.session('h1'), null)
  const note = (await call('/log')).body.log.find(e=>e.action==='member-delete')
  assert.deepEqual([note.detail.id, note.detail.nickname, note.detail.email, note.detail.online], ['m1', 'HM', 'very.long.address.for.testing@school.test.localhost', true])
  assert.equal((await call('/members/m1/delete', {confirm:'m1'})).status, 404)
 } finally {admin.close()}
})

test('admin playlists keep uploaded songs in the library and serve ordered music after restart',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'plaza-music-test-'))
 t.after(()=>rm(directory,{recursive:true,force:true}))
 const store=memoryStoreForTests(),env={STATE_DIRECTORY:directory}
 const publicServer=createAuthServer(env,fetch,store)
 await new Promise(resolve=>publicServer.listen(0,'127.0.0.1',resolve))
 t.after(()=>publicServer.close())
 const admin=await createAdminServer({store,plaza:publicServer.plaza,music:publicServer.music,port:0}).start()
 t.after(()=>admin.close())
 const publicUrl='http://127.0.0.1:'+publicServer.address().port
 const adminUrl='http://127.0.0.1:'+admin.address().port
 const list=async()=>await (await fetch(publicUrl+'/api/music')).json()
 const edit=async(action,id,direction)=>{
  const response=await fetch(adminUrl+'/music',{method:'POST',headers:{'x-admin':'1','content-type':'application/json'},
   body:JSON.stringify({action,id,direction})})
  assert.equal(response.status,200)
  return response.json()
 }
 assert.equal((await list()).playlist.length,10)
 assert.equal((await fetch(adminUrl+'/music')).status,403)
 const original=await readFile(new URL('../../public/music/o-christmas-tree.mp3',import.meta.url))
 const upload=await fetch(adminUrl+'/music/upload?title='+encodeURIComponent('겨울 노래'),{
  method:'POST',headers:{'x-admin':'1','content-type':'audio/mpeg'},body:original})
 assert.equal(upload.status,200)
 const track=(await upload.json()).playlist.at(-1)
 assert.equal(track.title,'겨울 노래')
 assert.ok(Math.abs(track.seconds-49.15)<.1,'upload length measured: '+track.seconds)
 // Everyone asking at the same moment is told the same song and spot.
 const [one,two]=await Promise.all([list(),list()])
 assert.ok(one.now&&one.playlist.some(song=>song.id===one.now.id))
 assert.equal(one.now.id,two.now.id)
 assert.ok(Math.abs(one.now.offset-two.now.offset)<1&&one.now.offset<one.now.seconds)
 const audio=await fetch(publicUrl+track.url,{headers:{Range:'bytes=5-17'}})
 assert.equal(audio.status,206)
 assert.deepEqual(Buffer.from(await audio.arrayBuffer()),original.subarray(5,18))
 const removed=await edit('remove',track.id)
 assert.equal(removed.playlist.length,10)
 assert.ok(removed.library.some(song=>song.id===track.id))
 await edit('add',track.id)
 await edit('move',track.id,-1)
 assert.equal((await list()).playlist.at(-2).id,track.id)
 const restarted=createAuthServer(env,fetch,store)
 try{assert.equal((await restarted.music.snapshot()).playlist.at(-2).id,track.id)}
 finally{await new Promise(resolve=>restarted.close(()=>resolve()))}
})

test('the plaza radio clock loops the playlist and bundled song lengths match the files',async t=>{
 const {createMusic,nowPlaying}=await import('../shared/music.mjs')
 const {mp3Seconds}=await import('../shared/mp3length.mjs')
 const directory=await mkdtemp(join(tmpdir(),'plaza-carols-test-'))
 t.after(()=>rm(directory,{recursive:true,force:true}))
 const list=[{id:'a',title:'A',seconds:10},{id:'b',title:'B',seconds:20}]
 assert.deepEqual([0,9_000,10_000,29_500,30_000].map(t=>nowPlaying(list,t)?.id),['a','a','b','b','a'])
 assert.equal(nowPlaying(list,15_000).offset,5)
 assert.equal(nowPlaying([],0),null)
 const {playlist}=await createMusic(directory).snapshot()
 for(const track of playlist){
  const bytes=await readFile(new URL(`../../public${track.url}`,import.meta.url))
  assert.ok(Math.abs(mp3Seconds(bytes)-track.seconds)<.05,track.id)
 }
})

test('five new carols join an existing customized playlist once',async t=>{
 const {createMusic}=await import('../shared/music.mjs')
 const directory=await mkdtemp(join(tmpdir(),'plaza-carols-upgrade-'))
 t.after(()=>rm(directory,{recursive:true,force:true}))
 const uploads=[{id:'custom',title:'My song',url:'/api/music/audio/custom.mp3',seconds:120}]
 await writeFile(join(directory,'music.json'),JSON.stringify({uploads,playlist:['custom','silent-night']}))
 const music=createMusic(directory)
 const ids=async service=>(await service.snapshot()).playlist.map(track=>track.id)
 assert.deepEqual(await ids(music),['custom','silent-night','angels-we-have-heard','midnight-clear','oh-holy-night','bethlehem','what-child-is-this'])
 await music.edit('remove','oh-holy-night')
 const same=await ids(createMusic(directory))
 assert.deepEqual(same,['custom','silent-night','angels-we-have-heard','midnight-clear','bethlehem','what-child-is-this'])
})

test('admin program NPC tab: make, change and delete NPCs (checked, logged, in the plaza at once), and a visit quest',async()=>{
 const store=memoryStoreForTests()
 const finished=[]
 const plaza=createPlaza(undefined,{grandmaNpc:true,bellNpc:true,onQuest:{start:(uid,id)=>store.startQuest(uid,id),finish:async(uid,id,reward)=>{finished.push(id);return store.finishQuest(uid,id,reward)}}})
 await store.createSession('h1',{sub:'m1',name:'오리',email:'a@test.localhost'})
 await store.claimFirstLoginReward('m1')
 const admin=await createAdminServer({store,plaza,port:0}).start()
 const base='http://127.0.0.1:'+admin.address().port
 const call=async(path,body)=>{
  const res=await fetch(base+path,{method:body===undefined?'GET':'POST',body:body===undefined?undefined:JSON.stringify(body),headers:{'X-Admin':'1','Content-Type':'application/json'}})
  return {status:res.status,body:await res.json()}
 }
 try{
  const empty=(await call('/npcs')).body
  assert.deepEqual(empty.npcs,[])
  assert.deepEqual(empty.builtIn.filter(b=>b.editable).map(b=>b.kind).sort(),['bell','grandma'])
  for(const kind of ['clerk','citizen','assistant','dummy'])assert.equal((await call('/npcs/fixed/'+kind,{x:1,z:2})).status,400)
  assert.equal((await call('/npcs/fixed/bell',{x:1000,z:1000})).status,400)
  for(const x of [30,31.75]){
   const moved=await call('/npcs/fixed/grandma',{x,z:22})
   assert.equal(moved.status,200)
   assert.equal(moved.body.builtIn.find(b=>b.kind==='grandma').x,x)
  }
  const [saved]=await store.fixedPositions(),next=createPlaza(undefined,{grandmaNpc:true})
  assert.equal(next.moveFixedNpc(saved),true)
  assert.equal(next.builtInNpcs().find(n=>n.kind==='grandma').x,31.75)
  assert.equal(next.moveFixedNpc({...saved,baseX:saved.baseX+1}),false)
  assert.ok(empty.looks.some(l=>l.id==='chief')&&empty.looks.some(l=>l.id==='fox-1'))
  assert.deepEqual(Object.keys(empty.attitudes),['gentle','neutral','hostile'])
  // The game's own NPCs are listed too (not editable here): the center's three bots at least.
  assert.deepEqual(empty.builtIn.filter(b=>b.kind==='clerk').map(b=>b.name),['출석봇','촌장봇','꿀팁봇'])
  assert.ok(empty.weapons.some(w=>w.id==='baton'&&w.name==='경찰봉'))
  assert.deepEqual(Object.keys(empty.poses),['stand','crouchCry'])
  assert.ok(Object.keys(empty.goals).includes('bring')&&Object.keys(empty.items).includes('marshmallowPerfect'))
  const clerkQuests=Array.from({length:32},(_,i)=>({slot:i+1,title:`촌장 퀘스트 ${i+1}`,text:'꿀팁봇과 친구가 되어 봐요.',goal:'tipsFriend'}))
  const clerk=(await call('/npcs/clerk/chief/quests',{quests:clerkQuests})).body
  assert.equal(clerk.npcs.length,0)
  assert.equal(clerk.builtIn.find(row=>row.key==='chief').questHost.def.quests.length,32)
  const chief=clerk.builtIn.find(row=>row.key==='chief')
  const visitor=plaza.join('촌장 손님',{uid:'visitor',gold:'100'})
  plaza._place(visitor.token,chief.x,chief.z+2.7)
  const meeting=plaza.input(visitor.token,{x:0,z:0,yaw:0,sequence:0,clerkQuest:'chief'})
  assert.equal(meeting.quests[0]?.title,'촌장 퀘스트 1')
  assert.equal(meeting.players.some(p=>p.name==='촌장봇'),false)
  assert.equal((await call('/npcs',{name:'a',x:0,z:0,size:3})).status,400)
  assert.equal((await call('/npcs',{name:'a',x:0,z:0,quest:{title:'t',text:'x',goal:'bring',item:'sword'}})).status,400)
  // Wrong values come back as Korean messages.
  assert.deepEqual((await call('/npcs',{name:'',x:0,z:0})).body,{error:'이름: 비어 있어요'})
  assert.equal((await call('/npcs',{name:'a',x:0,z:0,attitude:'angry'})).status,400)
  assert.equal((await call('/npcs',{name:'a',x:99999,z:0})).status,400)
  // Make one with a visit quest: it is in the plaza at once.
  const made=(await call('/npcs',{name:'탐험가',look:'cat-1',x:30,z:30,lines:['안녕'],quest:{title:'분수 가기',text:'분수대에 가 볼래?',goal:'visit',x:0,z:0,radius:5,reward:150,done:'잘했어!'}})).body
  assert.notEqual(made.id,clerk.id)
  const entry=plaza.join('오리',{uid:'m1',gold:'1000'})
  plaza._place(entry.token,30,31.2)
  let seq=0
  const send=(c={})=>plaza.input(entry.token,{x:30,z:31.2,yaw:Math.PI,sequence:seq++,...c})
  let frame=send()
  assert.equal(frame.players.find(p=>p.npc==='custom').name,'탐험가')
  // The program's "위치 가져오기".
  assert.deepEqual((await call('/where?name='+encodeURIComponent('오리'))).body,{name:'오리',x:30,z:31.2,yaw:180})
  assert.equal((await call('/where?name=nobody')).status,404)
  // E: the quest; then to the fountain: done, 150 gold, once.
  await new Promise(done=>setTimeout(done,60))
  frame=send({interact:true,interactId:1,useYaw:Math.PI})
  assert.ok(frame.chat.some(m=>m.text.includes('[퀘스트] 분수 가기')))
  await new Promise(done=>setTimeout(done,60))
  plaza._place(entry.token,1,1)
  for(let i=0;i<4;i++){await new Promise(done=>setTimeout(done,60));plaza.tick()}
  assert.deepEqual(finished,[made.id])
  assert.equal((await store.adminMember('m1')).gold,'1150')
  assert.deepEqual(await store.questStates('m1'),{[made.id]:true})
  // Change it: renamed and moved in the plaza; delete it: gone (and the quest record with it).
  const changed=(await call(`/npcs/${made.id}`,{name:'탐험냥',look:'cat-1',x:20,z:20})).body
  assert.equal(changed.npcs[0].def.name,'탐험냥')
  await new Promise(done=>setTimeout(done,60))
  frame=send()
  assert.equal(frame.players.find(p=>p.npc==='custom').name,'탐험냥')
  assert.equal((await call('/npcs/9',{name:'x',x:0,z:0})).status,404)
  assert.deepEqual((await call(`/npcs/${made.id}/delete`,{})).body.npcs,[])
  await new Promise(done=>setTimeout(done,60))
  assert.equal(send().players.some(p=>p.npc==='custom'),false)
  assert.deepEqual(await store.questStates('m1'),{})
  assert.deepEqual((await store.adminLog(10)).map(e=>e.action).slice(0,3),['npc-remove','npc-edit','npc-add'])
 }finally{admin.close()}
})

test('admin program whitelist tab: add members from the list, switch it on (others sent out), remove, off; logged',async()=>{
 const store=memoryStoreForTests()
 const plaza=createPlaza()
 await store.createSession('h1',{sub:'m1',name:'오리',email:'a@test.localhost'})
 await store.createSession('h2',{sub:'m2',name:'곰',email:'b@test.localhost'})
 const admin=await createAdminServer({store,plaza,port:0}).start()
 const base='http://127.0.0.1:'+admin.address().port
 const call=async(path,body)=>{
  const res=await fetch(base+path,{method:body===undefined?'GET':'POST',body:body===undefined?undefined:JSON.stringify(body),headers:{'X-Admin':'1','Content-Type':'application/json'}})
  return {status:res.status,body:await res.json()}
 }
 try{
  assert.deepEqual((await call('/whitelist')).body,{enabled:false,members:[]})
  assert.equal((await call('/whitelist/add',{members:[]})).status,400)
  assert.equal((await call('/whitelist',{enabled:'yes'})).status,400)
  const added=(await call('/whitelist/add',{members:['m1','m1','nobody']})).body
  assert.equal(added.changed,1,'members only, once each')
  assert.deepEqual(added.members.map(m=>[m.id,m.name]),[['m1','오리']])
  const a=plaza.join('오리',{uid:'m1',gold:'0'}),b=plaza.join('곰',{uid:'m2',gold:'0'})
  assert.ok(a&&b)
  const on=(await call('/whitelist',{enabled:true})).body
  assert.equal(on.enabled,true);assert.equal(on.out,1)
  assert.equal(plaza.canJoin('m2'),false);assert.equal(plaza.canJoin('m1'),true)
  // Kept through a restart: the store has it.
  assert.deepEqual(await store.whitelist(),{enabled:true,ids:['m1']})
  const removed=(await call('/whitelist/remove',{members:['m1']})).body
  assert.equal(removed.changed,1);assert.equal(removed.out,1);assert.deepEqual(removed.members,[])
  assert.equal(plaza.canJoin('m1'),false)
  assert.equal((await call('/whitelist',{enabled:false})).body.enabled,false)
  assert.equal(plaza.canJoin('m2'),true)
  assert.deepEqual((await store.adminLog(10)).map(e=>e.action).slice(0,4),['whitelist','whitelist-remove','whitelist','whitelist-add'])
 }finally{admin.close()}
})
