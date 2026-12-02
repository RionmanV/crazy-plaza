import { createServer } from 'node:http'
import { randomBytes, createHash, timingSafeEqual } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import { realpathSync } from 'node:fs'
import {createPostgresStore} from './db/postgres.mjs'
import {createPlaza} from './game/room.mjs'
import {skills} from './shared/skills.mjs'
import {weapons} from './shared/weapons.mjs'
const hash = value => value ? createHash('sha256').update(value).digest('hex') : null
// Accounts that may use chat commands besides SUPER_ADMIN, by sha256 of the lowercased email
// (so the address itself is not in the code).
const adminEmails = new Set(['b0ff622e013b541dd97fb880c22972c9247511d7a3414f3f6dd585010f4b5195'])
const isAdmin = user => !!user && (user.role==='SUPER_ADMIN' || (!user.guest && typeof user.email==='string' && adminEmails.has(hash(user.email.trim().toLowerCase()))))

const token = () => randomBytes(32).toString('base64url')
const equal = (a, b) => typeof a === 'string' && typeof b === 'string' && Buffer.byteLength(a) === Buffer.byteLength(b) && timingSafeEqual(Buffer.from(a), Buffer.from(b))
const cookies = req => Object.fromEntries((req.headers.cookie || '').split(';').map(v => v.trim().split('=')))

// Google authorization-code flow. Identity comes directly from Google's authenticated
// UserInfo endpoint, never from browser-supplied profile data or decoded JWT claims.
export function createAuthServer(env = process.env, googleFetch = fetch, store) {
 if (!store) throw new Error('A PostgreSQL session store is required')
 const origin = new URL(env.PUBLIC_ORIGIN || 'http://localhost:5173').origin
 const secure = origin.startsWith('https://')
 if (!secure && !['localhost', '127.0.0.1'].includes(new URL(origin).hostname)) throw new Error('PUBLIC_ORIGIN must use HTTPS')
 const configured = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET)
 const callback = origin + '/api/auth/google/callback'
 const flows = new Map()
 // DB weapon ids differ from the game's ('fists' vs 'fist').
 const gameWeapon = id => id==='fists'?'fist':Object.hasOwn(weapons,id)?id:'fist'
 const dbWeapon = name => name==='fist'?'fists':name
 // Stars per owned weapon, keyed by game name; its keys are also the weapons the account owns.
 const gameStars = stars => Object.fromEntries(Object.entries(stars&&typeof stars==='object'?stars:{})
  .filter(([id]) => id==='fists' || Object.hasOwn(weapons,id)).map(([id,n]) => [gameWeapon(id), Number(n)||0]))
 // The bag as the game sees it: game weapon names, stars and copies.
 const bag = async uid => {
  const {weapons} = await store.inventory(uid)
  return {weapons: weapons.map(w => ({weapon: gameWeapon(w.id), name: w.name, equipped: w.equipped,
   stars: Number(w.stars)||0, copies: Number(w.copies)||1, maxStars: Number(w.maxStars)||0}))}
 }
 const ownedSkills = list => (Array.isArray(list)?list:[]).filter(id => Object.hasOwn(skills,id))
 const plaza = createPlaza(undefined,{onEquip:(uid,weapon)=>{
  void store.equip(uid,dbWeapon(weapon)).catch(()=>console.error('Weapon save failed'))
 },onCoin:uid=>store.tossFountainCoin(uid),onGrant:async(kind,uid,value,count)=>{
  try{
   if(kind==='weapon')return await store.giveWeapon(uid,dbWeapon(value),count)
   if(kind==='skill')return await store.giveSkill(uid,value)
   if(kind==='gold')return await store.giveGold(uid,count)
  }catch(e){console.error('Admin grant failed:',kind,e?.code??'');throw e}
 }})
 // Guest accounts are cheap to make; a global budget keeps a script from flooding the table.
 let guestBudget = 30, guestRefill = Date.now()
 const guestAllowed = () => {
  const time=Date.now();guestBudget=Math.min(30,guestBudget+(time-guestRefill)/2000);guestRefill=time
  if(guestBudget<1)return false
  guestBudget--;return true
 }
 const plazaTimer = setInterval(plaza.tick, 33)
 plazaTimer.unref()
 const sessionName = secure ? '__Host-plaza_session' : 'plaza_session'
 const flowName = secure ? '__Host-plaza_flow' : 'plaza_flow'
 const guestName = secure ? '__Host-plaza_guest' : 'plaza_guest'
 const cookie = (name, value, seconds) => `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${seconds}${secure ? '; Secure' : ''}`
 const clean = () => {for (const [id,entry] of flows) if(entry.expires<=Date.now())flows.delete(id)}
 const timer = setInterval(()=>{clean();void store.cleanup().catch(()=>console.error('Session cleanup failed'))},60_000);timer.unref()
 const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'no-referrer')
  const json = (code, body) => {res.writeHead(code, {'Content-Type': 'application/json; charset=utf-8'}); res.end(JSON.stringify(body))}
  const redirect = path => {res.writeHead(303, {Location: path}); res.end()}
  try {
   const url = new URL(req.url, origin), path = url.pathname, jar = cookies(req)
   // Who is playing: a Google session wins; otherwise the guest cookie, if it still names a guest.
   const player = async () => {
    const google = jar[sessionName] ? await store.session(hash(jar[sessionName])) : null
    if (google) return google
    const guest = jar[guestName] ? await store.session(hash(jar[guestName])) : null
    return guest?.guest ? guest : null
   }
   const ensureGuest = async () => {
    let guest=jar[guestName]?await store.session(hash(jar[guestName])):null
    if(guest?.guest){await store.touchGuest(hash(jar[guestName]));return guest}
    if(!guestAllowed())return null
    const id=token()
    await store.createGuest(hash(id))
    guest=await store.session(hash(id))
    res.setHeader('Set-Cookie',cookie(guestName,id,365*86400))
    return guest
   }
   if(req.method==='POST'&&path==='/api/guest'){
    if(req.headers.origin!==origin)return json(403,{error:'Forbidden origin'})
    const guest=await ensureGuest()
    if(!guest)return json(429,{error:'Too many new guests. Try again soon.'})
    return json(200,{guest:{name:guest.nickname||guest.name,gold:guest.gold,weapon:gameWeapon(guest.weapon)}})
   }
   if (path.startsWith('/api/plaza/')) {
    if(req.method!=='POST')return json(405,{error:'POST required'})
    const allowedOrigin = req.headers.origin===origin ||
     (secure && req.headers.origin==='https://15.164.9.105' && req.headers.host==='15.164.9.105')
    if(!allowedOrigin)return json(403,{error:'Forbidden origin'})
    if(path==='/api/plaza/join'){
     let body=''
     for await (const chunk of req){body+=chunk;if(Buffer.byteLength(body)>1024)return json(413,{error:'Too large'})}
     let join
     try{join=body?JSON.parse(body):null}catch{return json(400,{error:'Invalid join request'})}
     let user=await player()
     if(!user&&join?.autoGuest===true)user=await ensureGuest().catch(()=>null)
     else if(user?.guest&&join?.autoGuest===true&&jar[guestName])await store.touchGuest(hash(jar[guestName])).catch(()=>{})
     const appearance=join?.appearance
     const entry=plaza.join(user?(user.nickname||(user.guest?user.name:undefined)):undefined,
      user?{uid:user.id,gold:user.gold,weapon:gameWeapon(user.weapon),stars:gameStars(user.stars),owned:Object.keys(gameStars(user.stars)),skills:ownedSkills(user.skills),admin:isAdmin(user)}:undefined,appearance,join?.clothing)
     return entry?json(201,entry):json(503,{error:'Plaza is full'})
    }
    const match=/^Bearer ([A-Za-z0-9_-]{32})$/.exec(req.headers.authorization||'')
    if(!match)return json(401,{error:'Join the plaza first'})
    if(path==='/api/plaza/leave'){plaza.leave(match[1]);return json(200,{ok:true})}
    if(path!=='/api/plaza/input')return json(404,{error:'Not found'})
    let body=''
    for await (const chunk of req){body+=chunk;if(Buffer.byteLength(body)>1024)return json(413,{error:'Too large'})}
    let command
    try{command=JSON.parse(body)}catch{return json(400,{error:'Invalid command'})}
    const snapshot=plaza.input(match[1],command)
    if(!snapshot)return json(401,{error:'Plaza session expired'})
    if(snapshot.limited)return json(429,{error:'Wait before sending more input'})
    return snapshot.invalid?json(400,{error:'Invalid command'}):json(200,snapshot)
   }
   if (req.method === 'GET' && path === '/api/health') {await store.health();return json(200,{ok:true})}
   if (req.method === 'GET' && path === '/api/inventory') {
    const user=await player()
    if(!user)return json(401,{error:'Login required'})
    const all=await store.inventory(user.id)
    return json(200,{...all,...await bag(user.id),skills:ownedSkills(all.skills)})
   }
   if (req.method === 'POST' && path === '/api/weapons/upgrade') {
    if(req.headers.origin!==origin)return json(403,{error:'Forbidden origin'})
    const user=await player()
    if(!user)return json(401,{error:'Login required'})
    let body=''
    for await (const chunk of req){body+=chunk;if(Buffer.byteLength(body)>256)return json(413,{error:'Too large'})}
    let weapon
    try{weapon=JSON.parse(body).weapon}catch{return json(400,{error:'Invalid weapon'})}
    if(typeof weapon!=='string'||!Object.hasOwn(weapons,weapon))return json(400,{error:'Invalid weapon'})
    let stars
    try{stars=await store.upgrade(user.id,dbWeapon(weapon))}catch(e){if(e.code==='22023')return json(409,{error:'Not enough copies or already at max stars'});throw e}
    plaza.setStars(user.id,weapon,Number(stars))
    return json(200,await bag(user.id))
   }
   if (req.method === 'POST' && path === '/api/profile/nickname') {
    if(req.headers.origin!==origin)return json(403,{error:'Forbidden origin'})
    const user=await store.session(hash(jar[sessionName]))
    if(!user)return json(401,{error:'Login required'})
    if(!req.headers['content-type']?.startsWith('application/json'))return json(415,{error:'JSON required'})
    let body=''
    for await (const chunk of req){body+=chunk;if(Buffer.byteLength(body)>1024)return json(413,{error:'Too large'})}
    let chosen
    try{chosen=JSON.parse(body).nickname?.trim()}catch{return json(400,{error:'Invalid nickname'})}
    if(typeof chosen!=='string'||!/^[가-힣A-Za-z0-9_]{2,12}$/.test(chosen))return json(400,{error:'Nickname must be 2-12 letters, digits or underscores'})
    try{await store.nickname(user.id,chosen)}catch(e){if(['23505','22023'].includes(e.code))return json(409,{error:'Nickname is taken or already set'});throw e}
    return json(200,{ok:true})
   }
   if (req.method === 'GET' && path === '/api/auth/config') return json(200, {configured, origin})
   if (req.method === 'GET' && path === '/api/auth/session') {
    return json(200, {user: await store.session(hash(jar[sessionName]))})
   }
   if (req.method === 'POST' && path === '/api/auth/logout') {
    if (req.headers.origin !== origin) return json(403, {error: 'Forbidden origin'})
    await store.revoke(hash(jar[sessionName]))
    res.setHeader('Set-Cookie', cookie(sessionName, '', 0)); return json(200, {ok: true})
   }
   if (req.method === 'GET' && path === '/api/auth/google') {
    if (!configured) return json(503, {error: 'Google login is not configured'})
    if (req.headers.host !== new URL(origin).host) return redirect(origin + '/')
    clean()
    if (flows.size >= 2000) return json(503, {error: 'Try again later'})
    const state = token(), verifier = token()
    flows.set(state, {verifier, expires: Date.now() + 300_000})
    res.setHeader('Set-Cookie', cookie(flowName, state, 300))
    const target = new URL('https://accounts.google.com/o/oauth2/v2/auth')
    target.search = new URLSearchParams({
     client_id: env.GOOGLE_CLIENT_ID, redirect_uri: callback, response_type: 'code',
     scope: 'openid email profile', state,
     code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256'
    }).toString()
    return redirect(target.href)
   }
   if (req.method === 'GET' && path === '/api/auth/google/callback') {
    const state = url.searchParams.get('state'), flow = flows.get(state)
    if (!configured || !flow || flow.expires <= Date.now() || !equal(state, jar[flowName])) return json(400, {error: 'Invalid login state. Start again.'})
    flows.delete(state)
    res.setHeader('Set-Cookie', cookie(flowName, '', 0))
    const code = url.searchParams.get('code')
    if (url.searchParams.has('error') || !code) return redirect('/?login_error=cancelled')
    const exchange = await googleFetch('https://oauth2.googleapis.com/token', {
     method: 'POST', headers: {'Content-Type': 'application/x-www-form-urlencoded'},
     body: new URLSearchParams({code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: callback, grant_type: 'authorization_code', code_verifier: flow.verifier}),
     signal: AbortSignal.timeout(10_000), redirect: 'error'
    })
    if (!exchange.ok) throw new Error('Token exchange failed')
    const tokens = await exchange.json()
    if (typeof tokens.access_token !== 'string' || tokens.token_type?.toLowerCase() !== 'bearer') throw new Error('Missing access token')
    const identity = await googleFetch('https://openidconnect.googleapis.com/v1/userinfo', {
     headers: {Authorization: 'Bearer ' + tokens.access_token}, signal: AbortSignal.timeout(10_000), redirect: 'error'
    })
    if (!identity.ok) throw new Error('Google identity check failed')
    const profile = await identity.json()
    if (typeof profile.sub !== 'string' || !profile.sub || profile.email_verified !== true || typeof profile.email !== 'string') throw new Error('Invalid Google identity')
    const id = token()
    await store.createSession(hash(id), {sub:profile.sub, name:(typeof profile.name==='string'&&profile.name||profile.email).slice(0,80),email:profile.email})
    await store.revoke(hash(jar[sessionName]))
    res.setHeader('Set-Cookie', [cookie(flowName, '', 0), cookie(sessionName, id, 7 * 86400)])
    return redirect('/')
   }
   return json(404, {error: 'Not found'})
  } catch {
   console.error('Authentication/database request failed')
   if (!res.headersSent) {if(req.url?.startsWith('/api/auth/google/callback'))redirect('/?login_error=failed');else json(503,{error:'Service temporarily unavailable'})}
   else res.end()
  }
 })
 server.on('close', () => {clearInterval(timer);clearInterval(plazaTimer)})
 server.requestTimeout = 15_000; server.headersTimeout = 10_000
 return server
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
 const store = await createPostgresStore(process.env.DATABASE_URL)
 const server = createAuthServer(process.env,fetch,store)
 const shutdown=()=>server.close(()=>{void store.close().finally(()=>process.exit(0))})
 process.on('SIGTERM',shutdown);process.on('SIGINT',shutdown)
 server.listen(Number(process.env.PORT || 8080), '127.0.0.1', () => console.log('Crazy Plaza auth server listening on loopback'))
}

