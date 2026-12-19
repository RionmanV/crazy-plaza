// The admin program's API (관리자.cmd → tools/admin/AdminTool.ps1). It listens on loopback only
// (127.0.0.1:ADMIN_PORT, default 8090) and Caddy does not proxy it, so it can be reached only on
// the server itself — the program opens an SSH tunnel with the deploy key to use it.
// Browsers are turned away (any Origin header, a foreign Host, no X-Admin header), so a web page
// cannot reach it through a visitor's own forwarded port either.
// Members only: guests are never listed or changed. Every change is written to plaza.admin_log
// and pushed to the member's duck in the plaza at once.
import {createServer} from 'node:http'
import {skills} from './shared/skills.mjs'
import {gearNames} from './shared/gear.mjs'
import {apparel} from './shared/apparel.mjs'
import {ownedCars} from './shared/cars.mjs'
import {weapons} from './shared/weapons.mjs'
import {normalizeNpc,npcLooks,npcAttitudes,npcMoves,npcWeapons,npcLimit,questGoals,npcPoses,questItems,questRewardItems,maxQuestSlot,checkQuestChains} from './shared/npcs.mjs'
import {clerks} from './shared/center.mjs'
import {gachaCatalog,machines,normalizeGachaEdit,publicMachines} from './shared/gacha.mjs'
import {normalizeChiefGift} from './shared/chief-gift.mjs'
import {dealerItems,normalizeDealer} from './shared/dealer.mjs'
import {shopIds,shopTitles,shopCatalog,normalizeShopGoods,goodName} from './shared/shopgoods.mjs'
import {fixedNpcAt,fixedNpcIds,validNpcPosition} from './shared/map-layout.mjs'
import {homes as homeDefs,homeLabel} from './shared/realty.mjs'
import {isOwnerEmail} from './game/owner.mjs'

const gameWeapon = id => id==='fists'?'fist':id
const dbWeapon = id => id==='fist'?'fists':id
const idPattern = /^[A-Za-z0-9_-]{1,64}$/
const maxGold = 1_000_000_000_000n
const gearKind = id => Object.hasOwn(ownedCars,id)?'차':apparel[id]?.slot==='top'?'상의':apparel[id]?'모자':'도구'

export function createAdminServer({store, plaza, music, port=8090}) {
 const fail = (code, error) => Object.assign(new Error(error), {status: code})
 const catalog = async () => ({
  weapons: (await store.adminWeapons()).filter(w=>w.id==='fists'||Object.hasOwn(weapons,w.id))
   .map(w=>({id:gameWeapon(w.id),name:weapons[gameWeapon(w.id)]?.name??w.name,maxStars:Number(w.maxStars)||0})),
  skills: Object.entries(skills).map(([id,s])=>({id,name:s.name,detail:s.detail??''})),
  gear: Object.entries(gearNames).map(([id,[name]])=>({id,name,kind:gearKind(id)}))
 })
 const builtInWhere = {citizen: '광장 길 (돌아다님)', grandma: '크리스마스트리 옆', bell: '크리스마스트리 앞 자선냄비', dummy: '/허수아비 명령으로 세움'}
 const npcList = async () => {
  const rows=await store.npcs()
  return {
  npcs: rows.filter(row=>!row.def.host), limit: npcLimit,
  looks: npcLooks.map(({id,name})=>({id,name})), attitudes: npcAttitudes, moves: npcMoves, goals: questGoals, poses: npcPoses, items: questItems,
  questRewards:questRewardItems,maxQuestSlot,
  // The game's own NPCs: only outdoor stationary NPCs have editable coordinates.
  builtIn: [
   ...clerks.map(c=>({name:c.name,kind:'clerk',key:c.id,where:'크레이지 센터 카운터',x:c.x,z:c.z,questHost:rows.find(row=>row.def.host===c.id)??null})),
   ...(plaza.builtInNpcs?.()??[]).map(n=>({...n,editable:fixedNpcIds.includes(n.kind),where:fixedNpcIds.includes(n.kind)?'실외 고정 NPC':builtInWhere[n.kind]??'광장'}))
  ],
  weapons: npcWeapons.map(id=>({id,name:weapons[id].name,damage:weapons[id].damage[0]}))
 }}
 // The whitelist with each member's names (members who were removed since drop off).
 const whitelistState = async () => {
  const {enabled, ids} = await store.whitelist()
  const online = plaza.online()
  const members = []
  for (const id of ids) {const m = await store.adminMember(id); if (m) members.push({id, nickname: m.nickname, name: m.name, email: m.email, online: online.has(id)})}
  return {enabled, members}
 }
 const syncNpcs = async () => {
  const list=await npcList()
  plaza.setNpcs?.([...list.npcs,...list.builtIn.flatMap(row=>row.questHost?[row.questHost]:[])])
  return list
 }
 // A member's whole account, as the program shows it.
 async function account(uid) {
  const member = await store.adminMember(uid)
  if (!member) throw fail(404, 'No such member')
  const all = await store.inventory(uid)
  return {
   member: {...member, online: plaza.online().has(uid), owner: isOwnerEmail(member.email)},
   weapons: all.weapons.map(w=>({id:gameWeapon(w.id),name:weapons[gameWeapon(w.id)]?.name??w.name,
    stars:Number(w.stars)||0,copies:Number(w.copies??1),maxStars:Number(w.maxStars)||0,equipped:!!w.equipped})),
   skills: all.skills.filter(id=>Object.hasOwn(skills,id)),
   gear: all.gear
  }
 }
 // Push the stored account to the member's duck (if they are in the plaza) and return it.
 async function refresh(uid) {
  const now = await account(uid)
  plaza.refreshAccount(uid, {gold: now.member.gold, stars: Object.fromEntries(now.weapons.map(w=>[w.id,w.stars])),
   skills: now.skills, gear: now.gear})
  return now
 }
 const amountOf = value => {
  if (typeof value==='number'&&Number.isSafeInteger(value)) return BigInt(value)
  if (typeof value==='string'&&/^-?\d{1,13}$/.test(value)) return BigInt(value)
  throw fail(400, 'Invalid amount')
 }
 const count = (value, low, high) => {
  if (!Number.isInteger(value)||value<low||value>high) throw fail(400, 'Invalid count')
  return value
 }
 const member = id => {if (typeof id!=='string'||!idPattern.test(id)) throw fail(400, 'Invalid member');return id}

 // One grant (from the catalog's "주기"): weapon copies, a skill, gear, or gold added.
 async function give(uid, kind, id, n) {
  if (!await store.adminMember(uid)) throw fail(404, 'No such member')
  if (kind==='weapon') {
   if (!Object.hasOwn(weapons,id)) throw fail(400, 'Unknown weapon')
   await store.giveWeapon(uid, dbWeapon(id), count(n,1,20))
  } else if (kind==='skill') {
   if (!Object.hasOwn(skills,id)) throw fail(400, 'Unknown skill')
   await store.giveSkill(uid, id)
  } else if (kind==='gear') {
   if (!Object.hasOwn(gearNames,id)) throw fail(400, 'Unknown gear')
   await store.giveGear(uid, id)
  } else if (kind==='gold') {
   const add = amountOf(n)
   if (add<=0n||add>maxGold) throw fail(400, 'Invalid amount')
   await store.giveGold(uid, String(add))
  } else throw fail(400, 'Unknown kind')
  await store.adminNote(uid, 'give', {kind, id: id??null, count: String(n)})
 }

 async function route(req, path, body) {
  if (req.method==='GET'&&path==='/health') return {ok: true}
  if (music&&req.method==='GET'&&path==='/music') return music.snapshot()
  if (music&&req.method==='POST'&&path==='/music') {
   const result=await music.edit(body?.action,body?.id,body?.direction)
   await store.adminNote(null,'music-playlist',{action:body.action,title:result.library.find(track=>track.id===body.id)?.title})
   return result
  }
  if (req.method==='GET'&&path==='/catalog') return catalog()
  if(req.method==='GET'&&path==='/chief-gift')return {
   config:await store.chiefGiftConfig(),items:Object.entries(gearNames).map(([id,[name]])=>({id,name,kind:gearKind(id)})),
  }
  if(req.method==='POST'&&path==='/chief-gift'){
   const edit=normalizeChiefGift(body)
   if(!edit)throw fail(400,'첫 대사는 1~200자로 적고 보상 장비를 골라 주세요.')
   const config=await store.setChiefGift(edit)
   if(!config)throw fail(409,'설정이 먼저 변경됐어요. 새로 고침한 뒤 다시 저장해 주세요.')
   await store.adminNote(null,'chief-gift',{enabled:config.enabled,campaign:config.campaign,item:config.item})
   return {config}
  }
  if (req.method==='GET'&&path==='/gacha')return {machines:publicMachines(await store.gachaList()),catalog:gachaCatalog()}
  if (req.method==='POST'&&path.startsWith('/gacha/')) {
   const side=path.slice('/gacha/'.length)
   if(!machines.includes(side))throw fail(404,'뽑기 기계를 찾을 수 없어요.')
   const edit=normalizeGachaEdit(side,body)
   if(!edit)throw fail(400,'가격, 경품 수량, 추첨 비중을 확인해 주세요. 같은 경품과 수량은 한 줄로 넣어 주세요.')
   const rows=await store.setGacha(edit)
   if(!rows)throw fail(409,'설정이 먼저 변경됐어요. 새로 고침한 뒤 다시 저장해 주세요.')
   plaza.setGacha?.(rows)
   await store.adminNote(null,'gacha-edit',{machine:side,price:edit.price,prizes:edit.prizes.length})
   return {machines:publicMachines(rows)}
  }
  // 자동차 가게 (설정 탭): which cars 딜러봇 sells and the price of each, in order.
  if (req.method==='GET'&&path==='/dealer') return {goods: await store.dealerList(), items: Object.entries(dealerItems).map(([id,name])=>({id,name}))}
  if (req.method==='POST'&&path==='/dealer') {
   const list = normalizeDealer(body?.goods)
   if (!list) throw fail(400, '차 종류가 겹치지 않게, 가격은 0 이상 10억 이하의 정수로 넣어 주세요')
   const saved = await store.setDealer(list)
   plaza.setDealer?.(saved)
   await store.adminNote(null, 'dealer', {goods: saved})
   return {goods: saved, items: Object.entries(dealerItems).map(([id,name])=>({id,name}))}
  }
  // 상점 판매 목록 (설정 탭): what the 오리 상점, 옷가게 and 스킬 가게 sell and for how much.
  const shopState = async () => {
   const goods = await store.shopGoods()
   return {shops: shopIds.filter(id=>id!=='smith').map(id => ({id, name: shopTitles[id],
    goods: goods.filter(g => g.shop === id).map(g => ({kind: g.kind, item: g.item, name: goodName(g.kind, g.item), price: g.price})),
    catalog: shopCatalog(id)}))}
  }
  if (req.method==='GET'&&path==='/shops') return shopState()
  if (req.method==='POST'&&path.startsWith('/shops/')) {
   const shop = path.slice('/shops/'.length), list = normalizeShopGoods(shop, body?.goods)
   if(shop==='smith')throw fail(400,'곡괭이 상인은 곡괭이만 500G에 판매해요.')
   if (!list) throw fail(400, '그 가게에서 팔 수 있는 물건인지, 겹치지 않는지, 가격이 0 이상 10억 이하의 정수인지 확인해 주세요')
   const saved = await store.setShopGoods(shop, list)
   plaza.setShopGoods?.(saved)
   await store.adminNote(null, 'shop-goods', {shop, goods: list})
   return shopState()
  }
  // 부동산 (설정 탭): each home's price, whether it is for sale, its owner; taking a home back.
  const homeState = async list => ({homes: (list ?? await store.homeList()).filter(h=>homeDefs.some(def=>def.id===h.home)).map(h => ({...h, label: homeLabel(h.home)}))})
  if (req.method==='GET'&&path==='/homes') return homeState()
  if (req.method==='POST'&&path==='/homes') {
   const {home, price, forSale} = body ?? {}
   if (!homeDefs.some(h => h.id === home) || !Number.isSafeInteger(price) || price < 0 || price > 1e9 || typeof forSale !== 'boolean')
    throw fail(400, '집과 가격(0 이상 10억 이하의 정수)을 확인해 주세요')
   const list = await store.setHome(home, price, forSale)
   plaza.setHomes?.(list)
   await store.adminNote(null, 'home-price', {home, price, forSale})
   return homeState(list)
  }
  if (req.method==='POST'&&path==='/homes/release') {
   const home = body?.home
   if (!homeDefs.some(h => h.id === home)) throw fail(400, '집을 확인해 주세요')
   const list = await store.releaseHome(home)
   plaza.setHomes?.(list)
   await store.adminNote(null, 'home-release', {home})
   return homeState(list)
  }
  // 게임 설정 (설정 탭): 비서봇 고용비. The plaza uses the new price at once.
  if (req.method==='GET'&&path==='/settings') return {assistantPrice: (await store.settings()).assistant_price}
  if (req.method==='POST'&&path==='/settings') {
   const price = body?.assistantPrice
   if (!Number.isSafeInteger(price)||price<0||price>1_000_000_000) throw fail(400, '고용비는 0 이상 10억 이하의 정수예요')
   const saved = await store.setSetting('assistant_price', price)
   plaza.setAssistantPrice?.(saved)
   await store.adminNote(null, 'setting', {assistantPrice: saved})
   return {assistantPrice: saved}
  }
  // NPCs (NPC 탭): the list with the choices, create, change, delete. Every change goes to the
  // plaza at once and into the log.
  if (req.method==='GET'&&path==='/npcs') return npcList()
  if(req.method==='POST'&&path.startsWith('/npcs/fixed/')){
   const kind=path.slice('/npcs/fixed/'.length),{x,z}=body??{}
   if(!validNpcPosition({kind,x,z}))throw fail(400,'실외 고정 NPC와 지도 안의 좌표를 확인해 주세요.')
   if(!plaza.builtInNpcs?.().some(n=>n.kind===kind))throw fail(404,'해당 NPC가 광장에 없어요.')
   const base=fixedNpcAt(kind),position={kind,x,z,baseX:base.x,baseZ:base.z}
   await store.adminNote(null,'npc-position',position)
   plaza.moveFixedNpc(position)
   return npcList()
  }
  if (req.method==='GET'&&path==='/where') {
   const at = plaza.where?.(new URL(req.url,'http://x').searchParams.get('name')?.slice(0,40) ?? '')
   if (!at) throw fail(404, '그 이름의 플레이어가 광장에 없어요')
   return at
  }
  if (req.method==='POST'&&path==='/npcs') {
   const def = normalizeNpc(body)
   checkQuestChains([...await store.npcs(),{id:0,def}])
   const id = await store.saveNpc(null, def)
   await store.adminNote(null, 'npc-add', {id, name: def.name})
   return {id, ...await syncNpcs()}
  }
  const clerkQuest=/^\/npcs\/clerk\/(chief|tips|attendance)\/quests$/.exec(path)
  if(clerkQuest&&req.method==='POST'){
   const c=clerks.find(clerk=>clerk.id===clerkQuest[1]),rows=await store.npcs()
   const prior=rows.find(row=>row.def.host===c.id)
   const def={...normalizeNpc({name:c.name,x:c.x,z:c.z,look:c.id,quest:body?.quest,quests:body?.quests}),host:c.id}
   checkQuestChains([...rows.filter(row=>row!==prior),{id:prior?.id??0,def}])
   const id=await store.saveClerkQuests(c.id,def)
   await store.adminNote(null,'clerk-quests',{host:c.id})
   return {id,...await syncNpcs()}
  }
  const npcQuests=/^\/npcs\/(\d{1,9})\/quests$/.exec(path)
  if(npcQuests&&req.method==='POST'){
   const id=Number(npcQuests[1]),rows=await store.npcs()
   const old=rows.find(row=>row.id===id&&!row.def.host)
   if(!old)throw fail(404,'없는 NPC예요')
   const def=normalizeNpc({...old.def,quest:body?.quest,quests:body?.quests})
   checkQuestChains(rows.map(row=>row===old?{id,def}:row))
   if(await store.saveNpc(id,def)==null)throw fail(404,'없는 NPC예요')
   await store.adminNote(null,'npc-quests',{id})
   return {id,...await syncNpcs()}
  }
  const npc = /^\/npcs\/(\d{1,9})(\/delete)?$/.exec(path)
  if (npc&&req.method==='POST') {
   const id = Number(npc[1])
   if((await store.npcs()).some(row=>row.id===id&&row.def.host))throw fail(400,'센터 NPC 퀘스트는 전용 창에서 관리해 주세요.')
   if (npc[2]) {
    checkQuestChains((await store.npcs()).filter(row=>row.id!==id))
    if (!await store.deleteNpc(id)) throw fail(404, '없는 NPC예요')
    await store.adminNote(null, 'npc-remove', {id})
   } else {
    const def = normalizeNpc(body)
    checkQuestChains((await store.npcs()).map(row=>row.id===id?{id,def}:row))
    if (await store.saveNpc(id, def)==null) throw fail(404, '없는 NPC예요')
    await store.adminNote(null, 'npc-edit', {id, name: def.name})
   }
   return {id, ...await syncNpcs()}
  }
  if (req.method==='GET'&&path==='/members') {
   const q = new URL(req.url,'http://x').searchParams.get('q')?.slice(0,60) ?? ''
   const online = plaza.online()
   return {members: (await store.adminMembers(q)).map(m=>({...m, online: online.has(m.id)}))}
  }
  if(req.method==='GET'&&path==='/activity'){
   const params=new URL(req.url,'http://localhost').searchParams
   const kind=params.get('kind')||'',q=(params.get('q')||'').trim().slice(0,80),before=params.get('before')||null
   if(!['','death','gold'].includes(kind)||before&&!/^\d{1,18}$/.test(before))throw fail(400,'기록 검색 조건을 확인해 주세요.')
   return {rows:await store.activityList(kind,q,before)}
  }
  if (req.method==='GET'&&path==='/log') return {log: await store.adminLog(200)}
  // Plaza entry lock (same as /lock): only accounts in the plaza right now may join.
  if (req.method==='GET'&&path==='/lock') return {locked: plaza.isLocked()}
  if (req.method==='POST'&&path==='/lock') {
   if (typeof body?.locked!=='boolean') throw fail(400, 'Invalid lock')
   const locked = plaza.setLock(body.locked)
   await store.adminNote(null, 'lock', {locked})
   return {locked}
  }
  // 화이트리스트 탭: the switch and the list (members picked from the member list on the left).
  if (req.method==='GET'&&path==='/whitelist') return whitelistState()
  if (req.method==='POST'&&path==='/whitelist') {
   if (typeof body?.enabled!=='boolean') throw fail(400, 'Invalid whitelist')
   await store.setWhitelistMode(body.enabled)
   const state = await whitelistState(), out = plaza.setWhitelist(body.enabled, state.members.map(m=>m.id))
   await store.adminNote(null, 'whitelist', {enabled: body.enabled, out})
   return {...state, out}
  }
  const list = /^\/whitelist\/(add|remove)$/.exec(path)
  if (list&&req.method==='POST') {
   const ids = body?.members
   if (!Array.isArray(ids)||!ids.length||ids.length>500||!ids.every(id=>typeof id==='string'&&idPattern.test(id))) throw fail(400, 'Choose members')
   const changed = list[1]==='add' ? await store.addWhitelist(ids) : await store.removeWhitelist(ids)
   const state = await whitelistState(), out = state.enabled ? plaza.setWhitelist(true, state.members.map(m=>m.id)) : 0
   await store.adminNote(null, 'whitelist-'+list[1], {count: changed, out})
   return {...state, changed, out}
  }
  if (req.method==='POST'&&path==='/give') {
   const ids = body?.members
   if (!Array.isArray(ids)||!ids.length||ids.length>500) throw fail(400, 'Choose members')
   const results = []
   for (const id of ids) {
    try {await give(member(id), body.kind, body.id, body.count);await refresh(id);results.push({id, ok: true})}
    catch (e) {results.push({id, ok: false, error: e.status ? e.message : e.code==='22023' ? 'Not allowed for this member' : 'Failed'})}
   }
   return {results}
  }
  const one = /^\/members\/([A-Za-z0-9_-]{1,64})(\/(gold|weapon|remove|nickname|delete))?$/.exec(path)
  if (!one) throw fail(404, 'Not found')
  const uid = one[1], action = one[3]
  if (!action&&req.method==='GET') return account(uid)
  if (req.method!=='POST'||!action) throw fail(405, 'Method not allowed')
  const target = await store.adminMember(uid)
  if (!target) throw fail(404, 'No such member')
  // 계정 삭제: the program sends the member's id again as the confirmation. The duck leaves the
  // plaza first (so nothing is saved after), the log keeps who it was.
  if (action==='delete') {
   if (body?.confirm!==uid) throw fail(400, 'Confirm the member')
   if ((target.role&&target.role!=='USER')||isOwnerEmail(target.email)) throw fail(409, '관리자 계정은 지울 수 없어요')
   const left = plaza.removeAccount?.(uid) ?? 0
   const status = await store.adminDeleteMember(uid)
   if (status==='admin') throw fail(409, '관리자 계정은 지울 수 없어요')
   if (status!=='ok') throw fail(404, 'No such member')
   plaza.removeAccount?.(uid)
   await store.adminNote(null, 'member-delete', {id: uid, nickname: target.nickname??null, name: target.name, email: target.email, gold: String(target.gold), online: left>0})
   return {deleted: uid}
  }
  if (action==='nickname') {
   const chosen = typeof body?.nickname==='string' ? body.nickname.trim() : ''
   if (!/^[가-힣A-Za-z0-9_]{2,12}$/.test(chosen)) throw fail(400, 'Invalid nickname')
   const before = (await store.adminMember(uid)).nickname
   try {await store.adminSetNickname(uid, chosen)}
   catch (e) {if (e.code==='23505') throw fail(409, 'Nickname taken');throw e}
   await store.adminNote(uid, 'nickname', {from: before??null, to: chosen})
   plaza.rename?.(uid, chosen)
  } else if (action==='gold') {
   const amount = amountOf(body?.amount)
   let gold
   if (body?.mode==='add') {
    const before = BigInt((await store.adminMember(uid)).gold)
    gold = before+amount
    if (gold<0n) gold = 0n
   } else if (body?.mode==='set') gold = amount
   else throw fail(400, 'Invalid mode')
   if (gold<0n||gold>maxGold) throw fail(400, 'Gold out of range')
   await store.adminSetGold(uid, String(gold))
   await store.adminNote(uid, 'gold', {mode: body.mode, amount: String(amount), gold: String(gold)})
  } else if (action==='weapon') {
   const id = body?.weapon
   if (typeof id!=='string'||!Object.hasOwn(weapons,id)) throw fail(400, 'Unknown weapon')
   const stars = count(body.stars,0,20), copies = count(body.copies,0,999)
   if (id==='fist'&&copies===0) throw fail(400, '맨주먹은 뺄 수 없어요.')
   await store.adminSetWeapon(uid, dbWeapon(id), stars, copies)
   await store.adminNote(uid, copies?'weapon':'weapon-remove', {weapon: id, stars, copies})
  } else {
   const kind = body?.kind, id = body?.id
   if (kind==='skill'&&Object.hasOwn(skills,id)) await store.adminRemoveSkill(uid, id)
   else if (kind==='gear'&&Object.hasOwn(gearNames,id)) await store.adminRemoveGear(uid, id)
   else throw fail(400, 'Unknown item')
   await store.adminNote(uid, 'remove', {kind, id})
  }
  return refresh(uid)
 }

 const server = createServer(async (req, res) => {
  const json = (code, body) => {
   res.writeHead(code, {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'})
   res.end(JSON.stringify(body, (_, v) => typeof v==='bigint' ? String(v) : v))
  }
  try {
   const host = (req.headers.host||'').replace(/:\d+$/, '')
   if (req.headers.origin!==undefined||!['127.0.0.1','localhost'].includes(host)||req.headers['x-admin']!=='1') return json(403, {error: 'Forbidden'})
   const url = new URL(req.url, 'http://127.0.0.1'),path=url.pathname
   if(music&&req.method==='POST'&&path==='/music/upload'){
    const result=await music.upload(req,url.searchParams.get('title'))
    await store.adminNote(null,'music-upload',{title:result.library.at(-1).title})
    return json(200,result)
   }
   let body = null
   if (req.method==='POST') {
    if (!req.headers['content-type']?.startsWith('application/json')) return json(415, {error: 'JSON required'})
    let text = ''
    const limit=path.startsWith('/npcs/')?512*1024:64*1024
    for await (const chunk of req) {text += chunk;if (Buffer.byteLength(text)>limit) return json(413, {error: 'Too large'})}
    try {body = JSON.parse(text||'null')} catch {return json(400, {error: 'Invalid JSON'})}
   }
   return json(200, await route(req, path, body))
  } catch (e) {
   if (e.status) return json(e.status, {error: e.message})
   if (e.code==='22023') return json(409, {error: 'Not allowed: ' + (e.message||'').slice(0,80)})
   console.error('Admin request failed', e?.code ?? '')
   return json(500, {error: 'Failed'})
  }
 })
 server.requestTimeout = 90_000; server.headersTimeout = 10_000
 server.start = () => new Promise(done => server.listen(port, '127.0.0.1', () => done(server)))
 return server
}
