import {memoryStoreForTests} from '../db/postgres.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {createAuthServer} from '../index.mjs'
import {clerks} from '../shared/center.mjs'
import {chiefGreeting} from '../shared/chief-gift.mjs'

test('Google login, cookie session, logout and forged callbacks', async () => {
 let mode = 'valid', called = 0, verifier
 const env = {PUBLIC_ORIGIN:'http://localhost:5173', GOOGLE_CLIENT_ID:'test-client', GOOGLE_CLIENT_SECRET:'test-secret'}
 const googleFetch = async (url, init) => {
  called++
  if (url.endsWith('/token')) {
   assert.equal(init.body.get('client_secret'), 'test-secret')
   verifier = init.body.get('code_verifier')
   if (mode === 'exchange-failed') return Response.json({}, {status:400})
   return Response.json({access_token:'google-token', token_type:'Bearer'})
  }
  assert.equal(url, 'https://openidconnect.googleapis.com/v1/userinfo')
  assert.equal(init.headers.Authorization, 'Bearer google-token')
  return Response.json({sub:'google-id', email:'test@example.com', name:'<script>name</script>', email_verified:mode !== 'unverified'})
 }
 const server = createAuthServer(env, googleFetch, memoryStoreForTests())
 const request = (path, options={}) => dispatch(server, path, options)
 const begin = async () => {
  const res = await request('/api/auth/google', {headers:{Host:'localhost:5173'}})
  assert.equal(res.status, 303)
  const google = new URL(res.headers.get('location'))
  assert.equal(google.origin, 'https://accounts.google.com')
  assert.equal(google.searchParams.get('redirect_uri'), env.PUBLIC_ORIGIN+'/api/auth/google/callback')
  assert.equal(google.searchParams.get('code_challenge_method'), 'S256')
  return {state:google.searchParams.get('state'), cookie:res.headers.get('set-cookie').split(';')[0]}
 }
 try {
  assert.deepEqual(await (await request('/api/auth/session')).json(), {user:null})
  assert.equal((await request('/api/auth/google/callback?state=fake&code=forged')).status, 400)
  assert.equal(called, 0)
  const flow = await begin()
  const callback = '/api/auth/google/callback?code=code&state='+flow.state
  assert.equal((await request(callback)).status, 400)
  assert.equal(called, 0)
  const login = await request(callback, {headers:{Cookie:flow.cookie}})
  assert.equal(login.status,303)
  assert.ok(verifier.length >= 43)
  const session = login.headers.getSetCookie().find(v=>v.startsWith('plaza_session='))
  assert.match(session,/HttpOnly/); assert.match(session,/SameSite=Lax/)
  const jar = session.split(';')[0]
  const user = (await (await request('/api/auth/session', {headers:{Cookie:jar}})).json()).user
  assert.equal(user.id,'google-id')
  assert.deepEqual([user.gold,user.firstLoginReward],['0',1000])
  assert.equal((await request('/api/inventory')).status,401)
  assert.equal((await request('/api/profile/nickname',{method:'POST',headers:{Cookie:jar,Origin:'https://evil.example'}})).status,403)
  assert.equal((await request('/api/profile/nickname',{method:'POST',headers:{Cookie:jar,Origin:env.PUBLIC_ORIGIN,'Content-Type':'application/json'},body:JSON.stringify({nickname:'x'})})).status,400)
  assert.equal((await request('/api/profile/nickname',{method:'POST',headers:{Cookie:jar,Origin:env.PUBLIC_ORIGIN,'Content-Type':'application/json'},body:JSON.stringify({nickname:'테스트',user_id:'victim',role:'SUPER_ADMIN'})})).status,200)
  const named=(await (await request('/api/auth/session',{headers:{Cookie:jar}})).json()).user
  assert.equal(named.nickname,'테스트');assert.equal(named.role,'USER')
  assert.equal(user.name,'<script>name</script>') // UI uses textContent, not HTML.
  assert.equal((await request(callback, {headers:{Cookie:flow.cookie}})).status,400)
  assert.equal((await request('/api/auth/logout',{method:'POST',headers:{Cookie:jar,Origin:'https://evil.example'}})).status,403)
  assert.ok((await (await request('/api/auth/session',{headers:{Cookie:jar}})).json()).user)
  assert.equal((await request('/api/auth/logout',{method:'POST',headers:{Cookie:jar,Origin:env.PUBLIC_ORIGIN}})).status,200)
  assert.equal((await (await request('/api/auth/session',{headers:{Cookie:jar}})).json()).user,null)
  for (mode of ['unverified','exchange-failed']) {
   const attempt = await begin()
   const failure = await request('/api/auth/google/callback?code=bad&state='+attempt.state, {headers:{Cookie:attempt.cookie}})
   assert.equal(failure.headers.get('location'),'/?login_error=failed')
   assert.ok(!failure.headers.get('set-cookie').includes('plaza_session='))
  }
 } finally {server.emit('close')}
})

test('Production cookies are secure and disabled configuration is closed', async () => {
 const server = createAuthServer({PUBLIC_ORIGIN:'https://crazyplaza.kro.kr',GOOGLE_CLIENT_ID:'client',GOOGLE_CLIENT_SECRET:'secret'},fetch,memoryStoreForTests())
 try {
  const res = await dispatch(server, '/api/auth/google', {headers:{Host:'crazyplaza.kro.kr'}})
  assert.match(res.headers.get('set-cookie'),/__Host-plaza_flow=/)
  assert.match(res.headers.get('set-cookie'),/; Secure/)
 } finally {server.emit('close')}
 const disabled = createAuthServer({PUBLIC_ORIGIN:'http://localhost:5173'},fetch,memoryStoreForTests())
 try {
  const res = await dispatch(disabled, '/api/auth/google')
  assert.equal(res.status,503)
 } finally {disabled.emit('close')}
})


function dispatch(server, url, options = {}) {
 return new Promise((resolve, reject) => {
  const headers = new Headers()
  const req = {url, method:options.method || 'GET',
   headers:Object.fromEntries(Object.entries(options.headers || {}).map(([key,value])=>[key.toLowerCase(),value])),
   async *[Symbol.asyncIterator](){if(options.body)yield Buffer.from(options.body)}}
  const res = {
   headersSent:false, statusCode:200,
   setHeader(key,value) {headers.delete(key); for (const item of Array.isArray(value)?value:[value]) headers.append(key,item)},
   writeHead(code, values={}) {this.statusCode=code; for (const [k,v] of Object.entries(values)) this.setHeader(k,v); this.headersSent=true},
   end(body=null) {resolve(new Response(body,{status:this.statusCode,headers}))}
  }
  Promise.resolve(server.listeners('request')[0](req,res)).catch(reject)
 })
}

test('two guests join the same plaza over the public API and can leave', async () => {
 const origin = 'https://crazyplaza.kro.kr'
 const server = createAuthServer({PUBLIC_ORIGIN:origin},fetch,memoryStoreForTests())
 function post(path, token, body, requestOrigin = origin) {
  return dispatch(server, '/api/plaza/' + path, {
   method:'POST',
   headers:{Origin:requestOrigin,Host:'crazyplaza.kro.kr',...(token?{Authorization:'Bearer '+token}:{})},
   body:body?JSON.stringify(body):undefined
  })
 }
 try {
  assert.equal((await post('join',null,null,'https://other.example')).status,403)
  const first = await post('join',null,{appearance:{animal:'wolf',color:2}})
  const second = await post('join',null,{appearance:{animal:'constructor',color:99}})
  assert.equal(first.status,201);assert.equal(second.status,201)
  const a=await first.json(),b=await second.json()
  const command={x:0,z:0,yaw:0,run:false,dodge:false,attack:false,sequence:0}
  assert.equal((await post('input',null,command)).status,401)
  const online=await (await post('input',a.token,command)).json()
  assert.deepEqual(online.players.filter(player=>!player.npc).map(player=>player.id),[a.id,b.id])
  assert.deepEqual(online.players.filter(player=>!player.npc).map(player=>player.appearance),[
   {animal:'wolf',color:2},{animal:'duck',color:0}
  ])
  assert.ok(online.players.every(player=>!Object.hasOwn(player,'token')))
  const friends=Array.from({length:100},(_,i)=>'00000000-0000-0000-0000-'+String(i).padStart(12,'0'))
  const seatSettings={...command,phone:{do:'carSeats',car:'myCar',driver:friends,passenger:friends}}
  assert.equal((await post('input',b.token,seatSettings)).status,200,'both seat lists fit in one request')
  assert.equal((await post('input',a.token,{...command,padding:'x'.repeat(1200)})).status,413,'ordinary input keeps its original limit')
  assert.equal((await post('leave',b.token)).status,200)
  const c=await (await post('join')).json()
  const remaining=await (await post('input',c.token,command)).json()
  assert.deepEqual(remaining.players.filter(player=>!player.npc).map(player=>player.id),[a.id,c.id])
  assert.deepEqual(remaining.players.filter(player=>!player.npc)[1].appearance,{animal:'duck',color:0})
 } finally {server.emit('close')}
})

test('guests keep the same account and equipped weapon across visits', async () => {
 const origin = 'http://localhost:5173'
 const store = memoryStoreForTests()
 const server = createAuthServer({PUBLIC_ORIGIN:origin},fetch,store)
 const request = (path, headers={}, body) => dispatch(server, path, {method:'POST',headers:{Origin:origin,Host:'localhost:5173',...headers},body})
 try {
  assert.equal((await request('/api/guest',{Origin:'https://evil.example'})).status,403)
  const first = await request('/api/guest')
  assert.equal(first.status,200)
  const set = first.headers.get('set-cookie')
  assert.match(set,/^plaza_guest=/);assert.match(set,/HttpOnly/);assert.match(set,/Max-Age=31536000/)
  const jar = set.split(';')[0]
  const guest = (await first.json()).guest
  assert.equal(guest.name,'게스트 1');assert.equal(guest.weapon,'fist');assert.equal(guest.gold,'100')
  const starter=await (await dispatch(server,'/api/inventory',{headers:{Cookie:jar}})).json()
  assert.deepEqual(starter.weapons.map(w=>w.weapon).sort(),['fist','hammer'])
  assert.deepEqual(starter.gear,[]);assert.deepEqual(starter.skills,[])
  const again = await request('/api/guest',{Cookie:jar})
  assert.equal(again.headers.get('set-cookie'),null)
  assert.equal((await again.json()).guest.name,'게스트 1')
  // The guest cookie is not a Google login.
  assert.equal((await (await dispatch(server,'/api/auth/session',{headers:{Cookie:jar}})).json()).user,null)
  const join = await (await request('/api/plaza/join',{Cookie:jar})).json()
  const command={x:0,z:0,yaw:0,run:false,dodge:false,attack:false,weapon:'hammer',sequence:0}
  const snapshot = await (await request('/api/plaza/input',{Authorization:'Bearer '+join.token},JSON.stringify(command))).json()
  assert.equal(snapshot.players.filter(player=>!player.npc)[0].name,'게스트 1')
  assert.equal((await request('/api/plaza/leave',{Authorization:'Bearer '+join.token})).status,200)
  const back = await (await request('/api/plaza/join',{Cookie:jar})).json()
  assert.equal(back.weapon,'hammer')
  const stranger = await (await request('/api/plaza/join')).json()
  assert.equal(stranger.weapon,'fist')
  // Per-account bag: stars and copies, and merging two copies into a star.
  const bag = async () => (await (await dispatch(server,'/api/inventory',{headers:{Cookie:jar}})).json()).weapons
  const hammer = (await bag()).find(w=>w.weapon==='hammer')
  assert.equal(hammer.name,'망치')
  assert.deepEqual([hammer.stars,hammer.copies,hammer.maxStars],[0,1,1])
  const upgrade = (weapon, cookie=jar, from=origin) => request('/api/weapons/upgrade',{Cookie:cookie,Origin:from},JSON.stringify({weapon}))
  assert.equal((await upgrade('hammer')).status,409,'one copy is not enough')
  assert.equal((await upgrade('hammer',jar,'https://evil.example')).status,403)
  assert.equal((await upgrade('hammer','')).status,401)
  store._grant('guest-1','hammer',1)
  const after = await upgrade('hammer')
  assert.equal(after.status,200)
  const upgraded = (await after.json()).weapons.find(w=>w.weapon==='hammer')
  assert.deepEqual([upgraded.stars,upgraded.copies],[1,0])
  await store.giveWeapon('guest-1','katana',1)
  assert.equal((await bag()).find(w=>w.weapon==='katana').name,'칼')
  await store.giveWeapon('guest-1','toy_hammer',2)
  const toy=(await bag()).find(w=>w.weapon==='toy_hammer')
  assert.deepEqual([toy.name,toy.copies,toy.maxStars],['뿅망치',2,1])
  const upgradedToy=(await (await upgrade('toy_hammer')).json()).weapons.find(w=>w.weapon==='toy_hammer')
  assert.deepEqual([upgradedToy.stars,upgradedToy.copies],[1,0])
  store._grant('guest-1','hammer',5)
  assert.equal((await upgrade('hammer')).status,409,'hammer caps at 1 star for now')
  store._grant('guest-1','fists',1)
  const firstFist=(await (await upgrade('fist')).json()).weapons.find(w=>w.weapon==='fist')
  assert.deepEqual([firstFist.stars,firstFist.copies],[1,0])
  store._grant('guest-1','fists',1)
  assert.equal((await upgrade('fist')).status,409)
  store._grant('guest-1','fists',1)
  const secondFist=(await (await upgrade('fist')).json()).weapons.find(w=>w.weapon==='fist')
  assert.deepEqual([secondFist.stars,secondFist.copies],[2,0])
  assert.ok(!(await bag()).some(w=>w.weapon==='repulsor'))
  await store.giveWeapon('guest-1','repulsor',2) // Stray rows must not bypass API authorization.
  assert.ok(!(await bag()).some(w=>w.weapon==='repulsor'))
  assert.equal((await upgrade('repulsor')).status,403)
  const rejoin = await (await request('/api/plaza/join',{Cookie:jar})).json()
  assert.equal(rejoin.stars.repulsor,undefined)
  assert.equal(rejoin.stars.hammer,1)
 } finally {server.emit('close')}
})

test('plaza lock blocks new accounts while present accounts can stay and reconnect',async()=>{
 const origin='http://localhost:5173',store=memoryStoreForTests()
 const cookieFor=async id=>{
  const token='test-session-'+id
  await store.createSession(createHash('sha256').update(token).digest('hex'),{sub:id,name:id,email:id+'@example.com'})
  return 'plaza_session='+token
 }
 const [adminCookie,memberCookie,outsiderCookie]=await Promise.all(['admin','member','outsider'].map(cookieFor))
 const getSession=store.session.bind(store)
 store.session=async token=>{
  const user=await getSession(token)
  return user?.id==='admin'?{...user,role:'SUPER_ADMIN'}:user
 }
 const server=createAuthServer({PUBLIC_ORIGIN:origin},fetch,store)
 const post=(route,body={},headers={})=>dispatch(server,'/api/plaza/'+route,{
  method:'POST',headers:{Origin:origin,Host:'localhost:5173',...headers},body:JSON.stringify(body)
 })
 const join=cookie=>post('join',{autoGuest:true},cookie?{Cookie:cookie}:{})
 const send=(token,sequence,chat)=>post('input',{x:0,z:0,yaw:0,sequence,chat},{Authorization:'Bearer '+token})
 try{
  const admin=await (await join(adminCookie)).json(),member=await (await join(memberCookie)).json()
  assert.equal((await (await send(member.token,0,'/lock')).json()).locked,false)
  assert.equal((await (await send(admin.token,0,'/lock')).json()).locked,true)
  const [guest,outsider,forged]=await Promise.all([join(),join(outsiderCookie),post('join',{autoGuest:true,uid:'member'})])
  for(const rejected of [guest,outsider,forged]){
   assert.equal(rejected.status,423)
   assert.equal(rejected.headers.get('set-cookie'),null)
  }
  await post('leave',{}, {Authorization:'Bearer '+member.token})
  const rejoin=await join(memberCookie)
  assert.equal(rejoin.status,201)
  const returned=await rejoin.json()
  assert.equal(returned.locked,true)
  const seen=await (await send(returned.token,0)).json()
  assert.equal(seen.locked,true)
  assert.ok(seen.players.some(p=>p.id===admin.id))
  await new Promise(resolve=>setTimeout(resolve,625))
  assert.equal((await (await send(admin.token,1,'/lock')).json()).locked,false)
  assert.equal((await join(outsiderCookie)).status,201)
 }finally{server.emit('close')}
})

test('automatic entry creates a reusable guest and changes appearance in the current plaza session',async()=>{
 const origin='http://localhost:5173',store=memoryStoreForTests()
 const server=createAuthServer({PUBLIC_ORIGIN:origin},fetch,store)
 const post=(route,body,headers={})=>dispatch(server,'/api/plaza/'+route,{
  method:'POST',headers:{Origin:origin,Host:'localhost:5173',...headers},body:JSON.stringify(body)
 })
 try{
  const opened=await post('join',{autoGuest:true,appearance:{animal:'wolf',color:1}})
  assert.equal(opened.status,201)
  const cookie=opened.headers.get('set-cookie')
  assert.match(cookie,/^plaza_guest=/)
  const jar=cookie.split(';')[0],entry=await opened.json()
  const observer=await (await post('join',{})).json()
  const command={x:0,z:0,yaw:0,sequence:0,weapon:'hammer'}
  const changed=await (await post('input',{...command,appearance:{animal:'bear',color:2}},{Authorization:'Bearer '+entry.token})).json()
  assert.equal(changed.gold,'100')
  assert.deepEqual(changed.players.find(p=>p.id===entry.id).appearance,{animal:'bear',color:2})
  const seen=await (await post('input',command,{Authorization:'Bearer '+observer.token})).json()
  assert.deepEqual(seen.players.find(p=>p.id===entry.id).appearance,{animal:'bear',color:2})
  await post('leave',{}, {Authorization:'Bearer '+entry.token})
  const back=await post('join',{autoGuest:true},{Cookie:jar})
  assert.equal(back.headers.get('set-cookie'),null)
  const reused=await back.json()
  assert.equal(reused.name,entry.name)
  assert.equal(reused.weapon,'hammer')
 }finally{server.emit('close')}
})

test('출석 보상: one claim per day (09:00 KST), seven days in a row, a missed day starts over', async () => {
 const origin='http://localhost:5173'
 // 2026-12-04 08:59 KST is still the 3rd's attendance day; 09:00 starts the 4th's.
 let time=Date.UTC(2026,11,3,23,59)
 const store=memoryStoreForTests({clock:()=>time})
 const server=createAuthServer({PUBLIC_ORIGIN:origin},fetch,store)
 const post=(path,headers={})=>dispatch(server,path,{method:'POST',headers:{Origin:origin,Host:'localhost:5173',...headers}})
 try {
  assert.equal((await dispatch(server,'/api/attendance')).status,401)
  const jar=(await post('/api/guest')).headers.get('set-cookie').split(';')[0]
  const state=async()=>(await dispatch(server,'/api/attendance',{headers:{Cookie:jar}})).json()
  const claim=async()=>{const r=await post('/api/attendance',{Cookie:jar});return {status:r.status,...await r.json()}}
  assert.equal((await post('/api/attendance',{Cookie:jar,Origin:'https://evil.example'})).status,403)
  let s=await state()
  assert.deepEqual([s.done,s.claimed,s.rewards],[0,false,[200,300,300,300,400,400,500]])
  let c=await claim()
  assert.deepEqual([c.status,c.day,c.reward,c.gold],[200,1,200,'300'])
  assert.equal((await claim()).status,409,'twice the same day')
  time+=60_000   // 09:00 KST: a new day
  c=await claim();assert.deepEqual([c.day,c.reward,c.gold],[2,300,'600'])
  s=await state();assert.deepEqual([s.done,s.claimed],[2,true])
  time+=2*86_400_000   // a day missed
  s=await state();assert.deepEqual([s.done,s.claimed],[0,false])
  c=await claim();assert.equal(c.day,1)
  for(let day=2;day<=7;day++){time+=86_400_000;c=await claim();assert.equal(c.day,day)}
  assert.equal(c.reward,500)
  time+=86_400_000
  s=await state();assert.deepEqual([s.done,s.claimed],[0,false],'after day 7 a new run')
  c=await claim();assert.equal(c.day,1)
 } finally {server.emit('close')}
})

test('first Google login reward is pending across sessions and can only be collected once',async()=>{
 const origin='http://localhost:5173',store=memoryStoreForTests()
 const server=createAuthServer({PUBLIC_ORIGIN:origin},fetch,store)
 const profile={sub:'welcome-id',name:'새 오리',email:'welcome@example.test'}
 const sessionHash=token=>createHash('sha256').update(token).digest('hex')
 const post=(path,cookie,from=origin,body)=>dispatch(server,path,{method:'POST',headers:{Cookie:cookie,Origin:from},body})
 const status=cookie=>dispatch(server,'/api/auth/session',{headers:{Cookie:cookie}}).then(r=>r.json()).then(r=>r.user)
 const reward='/api/auth/first-login-reward'
 const first='plaza_session=one',second='plaza_session=two'
 try{
  const guest=(await post('/api/guest','')).headers.get('set-cookie').split(';')[0]
  assert.equal((await post(reward,guest)).status,401)
  await store.createSession(sessionHash('one'),profile)
  await store.createSession(sessionHash('two'),profile)
  assert.equal((await status(first)).firstLoginReward,1000)
  assert.equal((await post(reward,first,'https://evil.example')).status,403)
  const entry=await (await post('/api/plaza/join',first)).json()
  const frame=command=>server.plaza.input(entry.token,{x:0,z:0,yaw:0,...command})
  assert.equal(frame({sequence:0}).gold,'0')
  const results=await Promise.all([first,second].map(cookie=>post(reward,cookie).then(r=>r.json())))
  assert.equal(results.filter(r=>r.claimed).length,1)
  assert.deepEqual([(await status(second)).gold,(await status(second)).firstLoginReward],['1000',null])
  await new Promise(resolve=>setTimeout(resolve,60))
  assert.equal(frame({sequence:1}).gold,'1000')
  await store.revoke(sessionHash('one'))
  await store.createSession(sessionHash('again'),profile)
  assert.equal((await status('plaza_session=again')).gold,'1000')
  assert.deepEqual(await (await post(reward,'plaza_session=again')).json(),{claimed:false})
 }finally{server.emit('close')}
})

test('촌장봇 gives one hat per account on the first nearby visit, including after reconnect',async()=>{
 const origin='http://localhost:5173',store=memoryStoreForTests(),server=createAuthServer({PUBLIC_ORIGIN:origin},fetch,store)
 const chief=clerks.find(c=>c.id==='chief')
 const post=(path,extra={},from=origin)=>dispatch(server,path,{method:'POST',headers:{Origin:from,...extra}})
 const path='/api/plaza/chief'
 try{
  const cookie=(await post('/api/guest')).headers.get('set-cookie').split(';')[0]
  const otherCookie=(await post('/api/guest')).headers.get('set-cookie').split(';')[0]
  const join=async()=>await (await post('/api/plaza/join',{Cookie:cookie})).json()
  let entry=await join()
  const visit=(jar=cookie,from=origin)=>post(path,{Cookie:jar,Authorization:`Bearer ${entry.token}`},from)
  assert.equal((await post(path,{Cookie:cookie})).status,401)
  assert.equal((await visit()).status,403,'far from the counter')
  server.plaza._place(entry.token,chief.x,chief.z+2.1,0)
  assert.equal((await visit(otherCookie)).status,403,'a different account cannot claim with this token')
  assert.equal((await visit(cookie,'https://example.test')).status,403)
  const views=await Promise.all([visit(),visit()].map(async result=>(await result).json()))
  const first=views.find(view=>view.gift)
  assert.match(first.line,/메리 크리스마스/)
  assert.deepEqual(first.gift,{name:'산타 모자',received:true})
  assert.deepEqual(views.find(view=>!view.gift),{line:chiefGreeting,gift:null})
  const gear=await dispatch(server,'/api/inventory',{headers:{Cookie:cookie}}).then(r=>r.json()).then(r=>r.gear)
  assert.deepEqual(gear.filter(id=>id==='santaHat'),['santaHat'])
  const frame=server.plaza.input(entry.token,{x:0,z:0,yaw:0,sequence:0,clothing:{hat:'santaHat'}})
  assert.equal(frame.players.find(p=>p.id===entry.id).clothing.hat,'santaHat')
  entry=await join()
  server.plaza._place(entry.token,chief.x,chief.z+2.1,0)
  assert.deepEqual(await (await visit()).json(),{line:chiefGreeting,gift:null})
 }finally{server.emit('close')}
})
