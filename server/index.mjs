import {attendanceRewards,attendanceEnds} from './shared/attendance.mjs'
import { createServer } from 'node:http'
import { randomBytes, createHash, timingSafeEqual } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import { realpathSync } from 'node:fs'
import {join} from 'node:path'
import {createPostgresStore} from './db/postgres.mjs'
import {createPlaza} from './game/room.mjs'
import {attachPlazaSocket} from './game/socket.mjs'
import {readFileSync} from 'node:fs'
import {createDuckBrain} from './game/duck-brain.mjs'
import {createAdminServer} from './admin.mjs'
import {createMusic} from './shared/music.mjs'
import {skills} from './shared/skills.mjs'
import {weapons} from './shared/weapons.mjs'
import {chiefGreeting} from './shared/chief-gift.mjs'
import {gearNames} from './shared/gear.mjs'
import {isOwnerEmail} from './game/owner.mjs'
const hash = value => value ? createHash('sha256').update(value).digest('hex') : null
// Accounts that may use chat commands besides SUPER_ADMIN: the owner, by email (server/game/owner.mjs).
const isRepulsorOwner=user=>!!user&&!user.guest&&isOwnerEmail(user.email)
const isAdmin=user=>!!user&&(user.role==='SUPER_ADMIN'||isRepulsorOwner(user))

const token = () => randomBytes(32).toString('base64url')
// The page build this server was deployed with (vite writes dist/version.json); a page from an older
// build reloads itself when it connects (src/net/Network.ts).
const readBuild = () => {try{const build=JSON.parse(readFileSync(new URL('../dist/version.json',import.meta.url),'utf8')).build;return typeof build==='string'?build:null}catch{return null}}
const equal = (a, b) => typeof a === 'string' && typeof b === 'string' && Buffer.byteLength(a) === Buffer.byteLength(b) && timingSafeEqual(Buffer.from(a), Buffer.from(b))
const cookies = req => Object.fromEntries((req.headers.cookie || '').split(';').map(v => v.trim().split('=')))

// Google authorization-code flow. Identity comes directly from Google's authenticated
// UserInfo endpoint, never from browser-supplied profile data or decoded JWT claims.
export function createAuthServer(env = process.env, googleFetch = fetch, store, {localAliases=false}={}) {
 if (!store) throw new Error('A PostgreSQL session store is required')
 const origin = new URL(env.PUBLIC_ORIGIN || 'http://localhost:5173').origin
 const secure = origin.startsWith('https://')
 const originUrl=new URL(origin)
 const localOriginAliases=localAliases&&!secure&&['localhost','127.0.0.1'].includes(originUrl.hostname)
  ?new Set(['localhost','127.0.0.1'].map(host=>`http://${host}${originUrl.port?':'+originUrl.port:''}`))
  :undefined
 const sameOrigin=req=>req.headers.origin===origin||localOriginAliases?.has(req.headers.origin)===true
 const plazaOrigin=req=>sameOrigin(req)||(secure && req.headers.origin==='https://15.164.9.105' && req.headers.host==='15.164.9.105')
 const build=env.CRAZY_PLAZA_BUILD||readBuild()
 if (!secure && !['localhost', '127.0.0.1'].includes(new URL(origin).hostname)) throw new Error('PUBLIC_ORIGIN must use HTTPS')
 const configured = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET)
 const callback = origin + '/api/auth/google/callback'
 const music=createMusic(join(env.STATE_DIRECTORY||'.plaza-data','music'))
 const flows = new Map()
 // DB weapon ids differ from the game's ('fists' vs 'fist').
 const gameWeapon = id => id==='fists'?'fist':Object.hasOwn(weapons,id)?id:'fist'
 const dbWeapon = name => name==='fist'?'fists':name
 // Stars per owned weapon, keyed by game name; its keys are also the weapons the account owns.
 const allowedWeapon=(user,id)=>id!=='repulsor'||isRepulsorOwner(user)
 const gameStars=user=>Object.fromEntries(Object.entries(user.stars??{})
  .filter(([id])=>allowedWeapon(user,id)&&(id==='fists'||Object.hasOwn(weapons,id)))
  .map(([id,n])=>[gameWeapon(id),Number(n)||0]))
 const bag=(user,list)=>({weapons:list.filter(w=>allowedWeapon(user,w.id)).map(w=>({
  weapon:gameWeapon(w.id),name:Object.hasOwn(weapons,w.id)?weapons[w.id].name:w.name,equipped:w.equipped,
  stars:Number(w.stars)||0,copies:Number(w.copies??1),maxStars:Number(w.maxStars)||0,
 }))})
 const ownedSkills = list => (Array.isArray(list)?list:[]).filter(id => Object.hasOwn(skills,id))
 // AI 오리 talks through Claude Haiku when the server has a key (ANTHROPIC_API_KEY in .env);
 // without one the ducks still follow their owners and say the AI is not connected.
 const duckBrain = process.env.ANTHROPIC_API_KEY ? createDuckBrain() : null
 if (!duckBrain) console.log('AI 오리: ANTHROPIC_API_KEY not set (ducks only follow)')
 const duckDailyUsd = Number(process.env.AIDUCK_DAILY_USD) > 0 ? Number(process.env.AIDUCK_DAILY_USD) : 3
 // 정원: 32 unless PLAZA_CAPACITY says otherwise (raise it only on a server sized for it: see the load test).
 const capacity = Number.isSafeInteger(Number(env.PLAZA_CAPACITY)) && Number(env.PLAZA_CAPACITY) > 0 ? Number(env.PLAZA_CAPACITY) : 32
 const plaza = createPlaza(undefined,{capacity,citizens:1,taxis:true,buses:true,grandmaNpc:true,bellNpc:true,assistants:true,aiDucks:true,duckBrain,duckDailyUsd,
  duckStore:store.aiDuck?{load:uid=>store.aiDuck(uid),save:(uid,duck)=>store.saveAiDuck(uid,duck)}:null,
  onHire:(uid,desk)=>store.hireAssistant?store.hireAssistant(uid,desk):null,onFire:uid=>store.fireAssistant?.(uid),
  phoneStore:store.friends?store:null,onDonate:(uid,amount)=>store.donate(uid,amount),onCharity:uid=>store.charity(uid),
  onQuest:{start:(uid,id)=>store.startQuest(uid,id),drop:(uid,id)=>store.dropQuest?.(uid,id),finish:(uid,id,reward,repeat,gear)=>store.finishQuest(uid,id,reward,repeat,gear)},
  // 몬스터 빌딩: monsters' gold and 관리인's job rewards.
  dungeonNpcs:true,wildlifeNpcs:true,onLoot:(uid,amount)=>store.giveGold(uid,amount),
  onEquip:(uid,weapon)=>{
  void store.equip(uid,dbWeapon(weapon)).catch(()=>console.error('Weapon save failed'))
 },onCoin:uid=>store.tossFountainCoin(uid),onBuy:(uid,good)=>store.buyGood(uid,good),onBuyCar:store.buyCar?(uid,item)=>store.buyCar(uid,item):undefined,onNap:store.napPay?uid=>store.napPay(uid):undefined,onNapToday:store.napToday?uid=>store.napToday(uid):undefined,
 onShopBuy:store.buyShopGood?(uid,shop,kind,item)=>store.buyShopGood(uid,shop,kind,item):undefined,onBuyHome:store.buyHome?(uid,home)=>store.buyHome(uid,home):undefined,
 onHomeGuests:store.setHomeGuests?(uid,guests)=>store.setHomeGuests(uid,guests):undefined,onHomes:store.homeList?()=>store.homeList():undefined,
 onSellHome:store.sellHome?uid=>store.sellHome(uid):undefined,onHomeSeen:store.homeSeen?uid=>store.homeSeen(uid):undefined,onPlaces:store.setPlaces?(uid,places)=>store.setPlaces(uid,places):undefined,
 onPark:store.homePark?(uid,home,slot,item)=>store.homePark(uid,home,slot,item):undefined,onUnpark:store.homeUnpark?(home,slot)=>store.homeUnpark(home,slot):undefined,
  onGacha:store.rollGacha?(...args)=>store.rollGacha(...args):undefined,onGrant:async(kind,uid,value,count)=>{
  try{
   if(kind==='weapon')return await store.giveWeapon(uid,dbWeapon(value),count)
   if(kind==='gear')return await store.giveGear(uid,value)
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
 // The NPCs made in the admin program (server/admin.mjs keeps the plaza up to date after changes).
 // 화이트리스트: back on after a restart if it was on.
 if(store.whitelist)void store.whitelist().then(w=>plaza.setWhitelist(w.enabled,w.ids),()=>console.error('Whitelist load failed'))
 if(store.fixedPositions)void store.fixedPositions().then(rows=>{for(const row of rows)plaza.moveFixedNpc(row)},()=>console.error('고정 NPC 위치를 불러오지 못했습니다.'))
 if(store.npcs)void store.npcs().then(list=>plaza.setNpcs(list),()=>console.error('NPC load failed'))
 if(store.gachaList)void store.gachaList().then(list=>plaza.setGacha(list),()=>console.error('Gacha load failed'))
 if(store.dealerList)void store.dealerList().then(list=>plaza.setDealer(list),()=>console.error('Dealer load failed'))
 if(store.shopGoods)void store.shopGoods().then(list=>plaza.setShopGoods(list),()=>console.error('Shop goods load failed'))
 // Homes first: a parked car is kept only for its home's present owner.
 if(store.homeList)void store.homeList().then(list=>{plaza.setHomes(list);return store.homeParkingList?.()}).then(list=>{if(list)plaza.setParking(list)},()=>console.error('Homes load failed'))
 // Homes whose owner stayed away two weeks are sold for them (80% back), checked every hour.
 if(store.homeExpire){
  const expire=()=>store.homeExpire().then(sold=>{if(sold.length)return store.homeList().then(list=>plaza.setHomes(list))},()=>console.error('Home expiry failed'))
  setTimeout(expire,60*1000).unref?.();setInterval(expire,60*60*1000).unref?.()
 }
 // 비서봇: who hired which one, and the price set in the admin program.
 if(store.assistants)void store.assistants().then(list=>plaza.loadAssistants(list),()=>console.error('Assistant load failed'))
 if(store.settings)void store.settings().then(s=>{if(s.assistant_price!=null)plaza.setAssistantPrice(Number(s.assistant_price))},()=>console.error('Settings load failed'))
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
   if(req.method==='GET'&&path==='/api/music'){const {playlist,now}=await music.snapshot();return json(200,{playlist,now})}
   if(req.method==='GET'&&path==='/api/gacha')return json(200,{machines:plaza.gachaList()})
   if(req.method==='GET'&&path==='/api/dealer')return json(200,{goods:plaza.dealerList()})
   // 오리 상점 / 옷가게 / 스킬 가게 lists and the 부동산's homes (owner names only, no account ids).
   if(req.method==='GET'&&path==='/api/shops')return json(200,{goods:plaza.shopGoodsList()})
   if(req.method==='GET'&&path==='/api/homes')return json(200,{homes:plaza.homesList().map(h=>({home:h.home,price:h.price,forSale:h.forSale,ownerName:h.owner?h.ownerName??'주인 있음':null}))})
   const musicFile=/^\/api\/music\/audio\/([0-9a-f-]{36})\.mp3$/.exec(path)
   if(musicFile&&(req.method==='GET'||req.method==='HEAD')){
    if(await music.audio(musicFile[1],req,res))return
    return json(404,{error:'Not found'})
   }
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
    if(!sameOrigin(req))return json(403,{error:'Forbidden origin'})
    const guest=await ensureGuest()
    if(!guest)return json(429,{error:'Too many new guests. Try again soon.'})
    return json(200,{guest:{name:guest.nickname||guest.name,gold:guest.gold,weapon:gameWeapon(guest.weapon)}})
   }
   if (path.startsWith('/api/plaza/')) {
    if(req.method!=='POST')return json(405,{error:'POST required'})
    if(!plazaOrigin(req))return json(403,{error:'Forbidden origin'})
    if(path==='/api/plaza/join'){
     let body=''
     for await (const chunk of req){body+=chunk;if(Buffer.byteLength(body)>1024)return json(413,{error:'Too large'})}
     let join
     try{join=body?JSON.parse(body):null}catch{return json(400,{error:'Invalid join request'})}
     let user=await player()
     if(!plaza.canJoin(user?.id,isAdmin(user)))return json(423,{error:'Plaza is locked'})
     if(!user&&join?.autoGuest===true)user=await ensureGuest().catch(()=>null)
     else if(user?.guest&&join?.autoGuest===true&&jar[guestName])await store.touchGuest(hash(jar[guestName])).catch(()=>{})
     const appearance=join?.appearance
     const [quests,outdoor]=user?await Promise.all([store.questStates?.(user.id),store.outdoor?.(user.id)]):[]
     const entry=plaza.join(user?(user.nickname||(user.guest?user.name:undefined)):undefined,
      user?{uid:user.id,quests,outdoor,gold:user.gold,weapon:allowedWeapon(user,user.weapon)?gameWeapon(user.weapon):'fist',stars:gameStars(user),owned:Object.keys(gameStars(user)),repulsorOwner:isRepulsorOwner(user),gear:user.gear,skills:ownedSkills(user.skills),admin:isAdmin(user),guest:!!user.guest,places:user.places??null}:undefined,appearance,join?.clothing)
     if(entry)return json(201,{...entry,build})
     return plaza.canJoin(user?.id,isAdmin(user))?json(503,{error:'Plaza is full'}):json(423,{error:'Plaza is locked'})
    }
    const match=/^Bearer ([A-Za-z0-9_-]{32})$/.exec(req.headers.authorization||'')
    if(!match)return json(401,{error:'Join the plaza first'})
    if(path==='/api/plaza/leave'){plaza.leave(match[1]);return json(200,{ok:true})}
    if(path==='/api/plaza/chief'){
     const user=await player()
     if(!user)return json(401,{error:'Login required'})
     if(!plaza.canVisitChief(match[1],user.id))return json(403,{error:'촌장봇 앞에서 말을 걸어 주세요.'})
     const gift=await store.claimChiefGift(user.id)
     if(!gift)return json(200,{line:chiefGreeting,gift:null})
     plaza.receiveChiefGift(user.id,gift.item)
     return json(200,{line:gift.line,gift:{name:gearNames[gift.item]?.[0]??gift.item,received:gift.received}})
    }
    if(path!=='/api/plaza/input')return json(404,{error:'Not found'})
    let body=''
    for await (const chunk of req){body+=chunk;if(Buffer.byteLength(body)>12*1024)return json(413,{error:'Too large'})}
    let command
    try{command=JSON.parse(body)}catch{return json(400,{error:'Invalid command'})}
    if(Buffer.byteLength(body)>1024&&command?.phone?.do!=='carSeats')return json(413,{error:'Too large'})
    // A page since 네트워크 개편 sends got (the last frame it applied) and gets a frame (shared/netsync.mjs);
    // a page from before gets the whole snapshot as it always did, until it reloads.
    const framed=Number.isSafeInteger(command?.got)
    const snapshot=plaza.input(match[1],command,framed)
    if(!snapshot)return json(401,{error:'Plaza session expired'})
    if(snapshot.replaced)return json(409,{error:'Signed in somewhere else'})
    if(snapshot.limited)return json(429,{error:'Wait before sending more input'})
    if(snapshot.invalid)return json(400,{error:'Invalid command'})
    if(!framed)return json(200,snapshot)
    const frame=plaza.frame(match[1],{got:command.got})
    if(!frame)return json(401,{error:'Plaza session expired'})
    return json(200,frame)
   }
   if (req.method === 'GET' && path === '/api/health') {await store.health();return json(200,localAliases?{ok:true,local:true}:{ok:true})}
   // 출석 보상 (출석봇 in 크레이지 센터): today's state, and claiming today's gold.
   if (path === '/api/attendance' && (req.method === 'GET' || req.method === 'POST')) {
    if(req.method==='POST'&&!sameOrigin(req))return json(403,{error:'Forbidden origin'})
    const user=await player()
    if(!user)return json(401,{error:'Login required'})
    const info=()=>({rewards:attendanceRewards,ends:attendanceEnds(Date.now()),now:Date.now()})
    if(req.method==='GET')return json(200,{...await store.attendance(user.id),...info()})
    const claim=await store.claimAttendance(user.id)
    if(!claim)return json(409,{error:'Already claimed today',...await store.attendance(user.id),...info()})
    plaza.refreshAccount(user.id,{gold:claim.gold})
    return json(200,{...claim,done:claim.day,claimed:true,...info()})
   }
   if (req.method === 'GET' && path === '/api/inventory') {
    const user=await player()
    if(!user)return json(401,{error:'Login required'})
    const all=await store.inventory(user.id)
    return json(200,{...all,...bag(user,all.weapons),skills:ownedSkills(all.skills)})
   }
   if (req.method === 'POST' && path === '/api/weapons/upgrade') {
    if(!sameOrigin(req))return json(403,{error:'Forbidden origin'})
    const user=await player()
    if(!user)return json(401,{error:'Login required'})
    let body=''
    for await (const chunk of req){body+=chunk;if(Buffer.byteLength(body)>256)return json(413,{error:'Too large'})}
    let weapon
    try{weapon=JSON.parse(body).weapon}catch{return json(400,{error:'Invalid weapon'})}
    if(typeof weapon!=='string'||!Object.hasOwn(weapons,weapon))return json(400,{error:'Invalid weapon'})
    if(!allowedWeapon(user,weapon))return json(403,{error:'Weapon not available'})
    let stars
    try{stars=await store.upgrade(user.id,dbWeapon(weapon))}catch(e){if(e.code==='22023')return json(409,{error:'Not enough copies or already at max stars'});throw e}
    plaza.setStars(user.id,weapon,Number(stars))
    return json(200,bag(user,(await store.inventory(user.id)).weapons))
   }
   if (req.method === 'POST' && path === '/api/profile/nickname') {
    if(!sameOrigin(req))return json(403,{error:'Forbidden origin'})
    const user=await store.session(hash(jar[sessionName]))
    if(!user)return json(401,{error:'Login required'})
    if(!req.headers['content-type']?.startsWith('application/json'))return json(415,{error:'JSON required'})
    let body=''
    for await (const chunk of req){body+=chunk;if(Buffer.byteLength(body)>1024)return json(413,{error:'Too large'})}
    let chosen
    try{chosen=JSON.parse(body).nickname?.trim()}catch{return json(400,{error:'Invalid nickname'})}
    if(typeof chosen!=='string'||!/^[가-힣A-Za-z0-9_]{2,12}$/.test(chosen))return json(400,{error:'Nickname must be 2-12 letters, digits or underscores'})
    try{await store.nickname(user.id,chosen)}catch(e){if(['23505','22023'].includes(e.code))return json(409,{error:'Nickname is taken or already set'});throw e}
    plaza.rename?.(user.id,chosen)
    return json(200,{ok:true})
   }
   if (req.method === 'GET' && path === '/api/auth/config') return json(200, {configured, origin})
   if (req.method === 'GET' && path === '/api/auth/session') {
    return json(200, {user: await store.session(hash(jar[sessionName]))})
   }
   if (req.method === 'POST' && path === '/api/auth/first-login-reward') {
    if(!sameOrigin(req))return json(403,{error:'Forbidden origin'})
    const user=await store.session(hash(jar[sessionName]))
    if(!user||user.guest)return json(401,{error:'Google login required'})
    const gold=await store.claimFirstLoginReward(user.id)
    if(gold===null)return json(200,{claimed:false})
    plaza.refreshAccount(user.id,{gold})
    return json(200,{claimed:true})
   }
   if (req.method === 'POST' && path === '/api/auth/logout') {
    if (!sameOrigin(req)) return json(403, {error: 'Forbidden origin'})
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
 // The admin program's API (server/admin.mjs) changes the same plaza.
 server.plaza = plaza
 server.sockets = attachPlazaSocket(server,{plaza,allowed:plazaOrigin,build})
 server.music = music
 server.on('close', () => {clearInterval(timer);clearInterval(plazaTimer);server.sockets.close()})
 server.requestTimeout = 15_000; server.headersTimeout = 10_000
 return server
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
 const store = await createPostgresStore(process.env.DATABASE_URL)
 const server = createAuthServer(process.env,fetch,store)
 const admin = createAdminServer({store,plaza:server.plaza,music:server.music,port:Number(process.env.ADMIN_PORT || 8090)})
 void admin.start().then(()=>console.log('Admin API listening on loopback'))
  // Pages are told first (they show 업데이트 중 and come back by themselves).
 const shutdown=()=>{server.sockets.close('restart');admin.close();server.close(()=>{void store.close().finally(()=>process.exit(0))})}
 process.on('SIGTERM',shutdown);process.on('SIGINT',shutdown)
 server.listen(Number(process.env.PORT || 8080), '127.0.0.1', () => console.log('Crazy Plaza auth server listening on loopback'))
}

