import {memoryStoreForTests} from '../db/postgres.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {createAuthServer} from '../index.mjs'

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
  assert.deepEqual(online.players.map(player=>player.id),[a.id,b.id])
  assert.deepEqual(online.players.map(player=>player.appearance),[
   {animal:'wolf',color:2},{animal:'duck',color:0}
  ])
  assert.ok(online.players.every(player=>!Object.hasOwn(player,'token')))
  assert.equal((await post('leave',b.token)).status,200)
  const c=await (await post('join')).json()
  const remaining=await (await post('input',c.token,command)).json()
  assert.deepEqual(remaining.players.map(player=>player.id),[a.id,c.id])
  assert.deepEqual(remaining.players[1].appearance,{animal:'duck',color:0})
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
  assert.equal(guest.name,'게스트 1');assert.equal(guest.weapon,'fist')
  const again = await request('/api/guest',{Cookie:jar})
  assert.equal(again.headers.get('set-cookie'),null)
  assert.equal((await again.json()).guest.name,'게스트 1')
  // The guest cookie is not a Google login.
  assert.equal((await (await dispatch(server,'/api/auth/session',{headers:{Cookie:jar}})).json()).user,null)
  const join = await (await request('/api/plaza/join',{Cookie:jar})).json()
  const command={x:0,z:0,yaw:0,run:false,dodge:false,attack:false,weapon:'hammer',sequence:0}
  const snapshot = await (await request('/api/plaza/input',{Authorization:'Bearer '+join.token},JSON.stringify(command))).json()
  assert.equal(snapshot.players[0].name,'게스트 1')
  assert.equal((await request('/api/plaza/leave',{Authorization:'Bearer '+join.token})).status,200)
  const back = await (await request('/api/plaza/join',{Cookie:jar})).json()
  assert.equal(back.weapon,'hammer')
  const stranger = await (await request('/api/plaza/join')).json()
  assert.equal(stranger.weapon,'fist')
  // Per-account bag: stars and copies, and merging two copies into a star.
  const bag = async () => (await (await dispatch(server,'/api/inventory',{headers:{Cookie:jar}})).json()).weapons
  const hammer = (await bag()).find(w=>w.weapon==='hammer')
  assert.deepEqual([hammer.stars,hammer.copies,hammer.maxStars],[0,1,1])
  const upgrade = (weapon, cookie=jar, from=origin) => request('/api/weapons/upgrade',{Cookie:cookie,Origin:from},JSON.stringify({weapon}))
  assert.equal((await upgrade('hammer')).status,409,'one copy is not enough')
  assert.equal((await upgrade('hammer',jar,'https://evil.example')).status,403)
  assert.equal((await upgrade('hammer','')).status,401)
  store._grant('guest-1','hammer',1)
  const after = await upgrade('hammer')
  assert.equal(after.status,200)
  const upgraded = (await after.json()).weapons.find(w=>w.weapon==='hammer')
  assert.deepEqual([upgraded.stars,upgraded.copies],[1,1])
  store._grant('guest-1','hammer',5)
  assert.equal((await upgrade('hammer')).status,409,'hammer caps at 1 star for now')
  const rejoin = await (await request('/api/plaza/join',{Cookie:jar})).json()
  assert.equal(rejoin.stars.hammer,1)
 } finally {server.emit('close')}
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
  assert.equal(changed.gold,'1000')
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
