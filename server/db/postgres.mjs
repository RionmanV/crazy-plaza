import {oreIds,oreValue,veins,veinCapacity,veinRest,mineDay,mineLimit,dailyDigs} from '../shared/mining.mjs'
import {canWear} from '../shared/titles.mjs'
// Only the backend receives a database connection. Browser requests never contain SQL.
import {weapons,weaponProgress,starThresholds} from '../shared/weapons.mjs'
import {attendanceRewards,attendanceDay,attendanceState} from '../shared/attendance.mjs'
import {randomInt} from 'node:crypto'
import {emptyGacha} from '../shared/gacha.mjs'
import {defaultChiefGift} from '../shared/chief-gift.mjs'
import {questId,questRef} from '../shared/npcs.mjs'
import {defaultDealer} from '../shared/dealer.mjs'
import {napDay,napGold,napDailyMinutes} from '../shared/nap.mjs'
import {defaultShopGoods,sellable} from '../shared/shopgoods.mjs'
import {homes as homeDefs,defaultHomePrice,maxGuests} from '../shared/realty.mjs'
export async function createPostgresStore(connectionString) {
 if (!connectionString) throw new Error('DATABASE_URL is required')
 const {Pool} = await import('pg')
 const pool = new Pool({connectionString,max:4,connectionTimeoutMillis:5000,idleTimeoutMillis:10000,statement_timeout:10000})
 pool.on('error',()=>console.error('PostgreSQL connection error'))
 const store = postgresStore(pool)
 await store.health()
 return store
}
export function postgresStore(pool) {
 return {
  async health() {await pool.query('SELECT 1')},
  // 출석 보상: {done, claimed} today; a claim gives {day, reward, gold}, or null when already taken.
  async attendance(uid) {
   const row=(await pool.query('SELECT done,claimed FROM plaza.attendance_status($1)',[uid])).rows[0]
   return {done:Number(row.done),claimed:row.claimed}
  },
  async claimAttendance(uid) {
   const row=(await pool.query('SELECT claimed_day,reward::text,balance::text FROM plaza.claim_attendance($1)',[uid])).rows[0]
   return row?.claimed_day==null?null:{day:Number(row.claimed_day),reward:Number(row.reward),gold:row.balance}
  },
  async claimFirstLoginReward(uid) {
   return (await pool.query('SELECT plaza.claim_first_login_reward($1)::text AS gold',[uid])).rows[0].gold
  },
  async chiefGiftConfig(){return (await pool.query('SELECT * FROM plaza.chief_gift_config()')).rows[0]},
  async setChiefGift({revision,enabled,line,item,newCampaign}){
   return (await pool.query('SELECT plaza.set_chief_gift($1,$2,$3,$4,$5) AS config',[revision,enabled,line,item,newCampaign])).rows[0].config
  },
  async claimChiefGift(uid){return (await pool.query('SELECT plaza.claim_chief_gift($1) AS gift',[uid])).rows[0].gift},
  // NPCs from the admin program ([{id, def}]) and the quests an account has taken ({npcId: done}).
  async fixedPositions(){return (await pool.query('SELECT plaza.fixed_npc_positions() AS position')).rows.map(r=>r.position)},
  async npcs() {return (await pool.query('SELECT id,def FROM plaza.list_npcs()')).rows.map(r=>({id:Number(r.id),def:r.def}))},
  async saveNpc(id,def) {const row=(await pool.query('SELECT plaza.save_npc($1,$2) AS id',[id??null,JSON.stringify(def)])).rows[0];return row.id==null?null:Number(row.id)},
  async saveClerkQuests(host,def){return (await pool.query('SELECT plaza.save_clerk_quests($1,$2) AS id',[host,JSON.stringify(def)])).rows[0].id},
  async deleteNpc(id) {return (await pool.query('SELECT plaza.delete_npc($1) AS gone',[id])).rows[0].gone},
  async mineOre(uid,id,rock){return (await pool.query('SELECT plaza.dig_ore($1,$2,$3) AS result',[uid,id,rock])).rows[0].result},
  async unlockTitles(uid,beta,owner,dojo){await pool.query('SELECT plaza.unlock_titles($1,$2,$3,$4)',[uid,beta,owner,dojo])},
  async busTicket(uid){return (await pool.query('SELECT plaza.bus_ticket($1) AS ticket',[uid])).rows[0].ticket},
  async wearTitle(uid,title){return (await pool.query('SELECT plaza.wear_title($1,$2) AS ok',[uid,title])).rows[0].ok},
  async recordDeath(v){await pool.query('SELECT plaza.record_death($1,$2,$3,$4,$5)',[v.uid,v.who,v.otherId,v.otherName,v.reason])},
  async activityList(kind,search,before){
   return (await pool.query('SELECT id::text,at,kind,uid,who,other_id,other_name,reason,delta::text,balance::text,times FROM plaza.activity_list($1,$2,$3) ORDER BY activity_list.id DESC',[kind,search,before])).rows
  },
  async sellOre(uid){return (await pool.query('SELECT plaza.sell_ore($1) AS result',[uid])).rows[0].result},
  async outdoor(uid){
   const [minerals,status,hides]=await Promise.all([pool.query('SELECT plaza.ore_bag($1) AS bag,plaza.miner_state($1) AS miner',[uid]),pool.query('SELECT * FROM plaza.outdoor_status($1)',[uid]),pool.query('SELECT * FROM plaza.jungle_hides($1)',[uid])])
   return {miner:minerals.rows[0].miner,ores:minerals.rows[0].bag,tips_friend:false,hides:0,...status.rows[0],tiger:hides.rows[0]?.tiger??0,leopard:hides.rows[0]?.leopard??0,bear:hides.rows[0]?.bear??0}
  },
  async setTipsFriend(uid,enabled){await pool.query('SELECT plaza.set_tips_friend($1,$2)',[uid,enabled])},
  // 호랑이 / 표범 / 곰 가죽 (DB 064): {tiger, leopard, bear} after it, null when the bag is full.
  async collectHides(uid,amount,kind){return (await pool.query('SELECT tiger,leopard,bear FROM plaza.collect_jungle_hides($1,$2,$3)',[uid,kind,amount])).rows[0]??null},
  async sellHides(uid,{tiger=0,leopard=0,bear=0}={}){return (await pool.query('SELECT tiger_sold,leopard_sold,bear_sold,tiger,leopard,bear,gold::text FROM plaza.sell_jungle_hides($1,$2,$3,$4)',[uid,tiger,leopard,bear])).rows[0]??null},
  async questStates(uid) {return Object.fromEntries((await pool.query('SELECT * FROM plaza.quest_chain_states($1)',[uid])).rows.map(r=>[questId(r.npc_id,r.slot),r.done]))},
  async startQuest(uid,id) {const {npc,slot}=questRef(id);await pool.query('SELECT plaza.start_quest_step($1,$2,$3)',[uid,npc,slot])},
  // 퀘스트 포기 (DB 043): only a quest still in progress goes.
  async dropQuest(uid,id) {const {npc,slot}=questRef(id);await pool.query('SELECT plaza.drop_quest_step($1,$2,$3)',[uid,npc,slot])},
  // repeat: a repeat quest (the reward every time; afterwards it can be taken again).
  // 화이트리스트 (DB 029): whether the mode is on and the members on the list.
  async whitelist() {const r=(await pool.query('SELECT enabled,ids::text[] AS ids FROM plaza.whitelist_state()')).rows[0];return {enabled:!!r?.enabled,ids:r?.ids??[]}},
  async setWhitelistMode(on) {await pool.query('SELECT plaza.set_whitelist_mode($1)',[on])},
  async addWhitelist(ids) {return (await pool.query('SELECT plaza.whitelist_add($1::uuid[]) AS n',[ids])).rows[0].n},
  async removeWhitelist(ids) {return (await pool.query('SELECT plaza.whitelist_remove($1::uuid[]) AS n',[ids])).rows[0].n},
  async finishQuest(uid,id,reward,repeat=false,gear='') {
   const {npc,slot}=questRef(id)
   return (await pool.query('SELECT plaza.finish_quest_step($1,$2,$3,$4,$5,$6)::text AS gold',[uid,npc,slot,reward,repeat,gear])).rows[0].gold
  },
  async session(hash) {
   if (!hash) return null
   const {rows} = await pool.query(`SELECT u.id,u.display_name AS name,u.email,p.nickname,p.gold::text,r.role,u.is_guest AS guest,
    plaza.pending_first_login_reward(u.id) AS "firstLoginReward",
    (SELECT w.weapon_id FROM plaza.user_weapons w WHERE w.user_id=u.id AND w.equipped) AS weapon,
    (SELECT json_object_agg(w.weapon_id,w.stars) FROM plaza.user_weapons w WHERE w.user_id=u.id) AS stars,
    (SELECT coalesce(json_agg(k.skill_id ORDER BY k.acquired_at),'[]') FROM plaza.user_skills k WHERE k.user_id=u.id) AS skills,
    (SELECT coalesce(json_agg(g.item_id),'[]') FROM plaza.user_gear g WHERE g.user_id=u.id) AS gear,
    (SELECT json_build_object('bed',l.bed,'camper',l.camper,'last',l.last,'seatAccess',l.seat_access) FROM plaza.user_places l WHERE l.user_id=u.id) AS places
    FROM plaza.sessions s JOIN plaza.users u ON u.id=s.user_id
    JOIN plaza.profiles p ON p.user_id=u.id JOIN plaza.user_roles r ON r.user_id=u.id
    WHERE s.token_hash=$1 AND s.expires_at>now()`,[hash])
   return rows[0] || null
  },
  async createSession(hash,profile) {
   const client = await pool.connect()
   try {
    await client.query('BEGIN')
    const {rows} = await client.query('SELECT plaza.open_google_account($1,$2,$3) AS id',[profile.sub,profile.email,profile.name])
    await client.query("INSERT INTO plaza.sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '7 days')",[hash,rows[0].id])
    await client.query('COMMIT')
   } catch(e) {await client.query('ROLLBACK');throw e}
   finally {client.release()}
  },
  async createGuest(hash) {await pool.query('SELECT plaza.open_guest_account($1)',[hash])},
  async touchGuest(hash) {if(hash) await pool.query('SELECT plaza.touch_guest($1)',[hash])},
  async equip(uid,weapon) {await pool.query('SELECT plaza.equip_weapon($1,$2)',[uid,weapon])},
  // Admin commands (/give, /skill, /money).
  async giveWeapon(uid,weapon,count) {await pool.query('SELECT plaza.give_weapon($1,$2,$3)',[uid,weapon,count])},
  async giveGear(uid,id) {await pool.query('SELECT plaza.give_gear($1,$2)',[uid,id])},
  async giveSkill(uid,skill) {await pool.query('SELECT plaza.give_skill($1,$2)',[uid,skill])},
  async giveGold(uid,amount,source='관리자 지급') {return (await pool.query('SELECT plaza.award_gold($1,$2,$3)::text AS gold',[uid,amount,source])).rows[0].gold},
  async tossFountainCoin(uid) {
   return (await pool.query('SELECT plaza.toss_fountain_coin($1)::text AS gold',[uid])).rows[0].gold
  },
  // Game settings (DB 036): {assistant_price: n, …}.
  async settings() {return Object.fromEntries((await pool.query('SELECT key,value::text AS value FROM plaza.game_settings_all()')).rows.map(r=>[r.key,Number(r.value)]))},
  async setSetting(key,value) {return Number((await pool.query('SELECT plaza.set_game_setting($1,$2)::text AS v',[key,value])).rows[0].v)},
  // 비서봇 (DB 036, one day per hire DB 037): [{desk, uid, until}] (until: ms since 1970); hiring
  // returns {gold, price, until} or null (not enough gold, taken).
  async assistants() {return (await pool.query('SELECT desk,user_id::text AS uid,until_ms::text AS until FROM plaza.assistant_owners()')).rows.map(r=>({desk:Number(r.desk),uid:r.uid,until:Number(r.until)}))},
  async hireAssistant(uid,desk) {const r=(await pool.query('SELECT gold_left::text AS gold,price::text AS price,until_ms::text AS until FROM plaza.hire_assistant($1,$2)',[uid,desk])).rows[0];return r?{gold:r.gold,price:Number(r.price),until:Number(r.until)}:null},
  async fireAssistant(uid) {await pool.query('SELECT plaza.fire_assistant($1)',[uid])},
  // 휴대폰 (DB 043): friends [{uid,name,state:'friend'|'incoming'|'outgoing'}], a request by
  // nickname {status,uid,name}, an answer (false: no such request), gold to a friend {status,gold,today},
  // and a service fee (내 차 호출): the gold left, or null when it is not enough.
  async friends(uid) {return (await pool.query('SELECT friend_id::text AS uid,nickname AS name,state FROM plaza.friend_list($1)',[uid])).rows},
  async requestFriend(uid,nickname) {const r=(await pool.query('SELECT status,friend_id::text AS uid,nickname AS name FROM plaza.friend_request($1,$2)',[uid,String(nickname).slice(0,24)])).rows[0];return r},
  async answerFriend(uid,other,accept) {return (await pool.query('SELECT plaza.friend_answer($1,$2,$3) AS ok',[uid,other,!!accept])).rows[0].ok},
  async removeFriend(uid,other) {await pool.query('SELECT plaza.friend_remove($1,$2)',[uid,other])},
  async sendGold(uid,other,amount) {const r=(await pool.query('SELECT status,gold_left::text AS gold,sent_today::text AS today FROM plaza.send_gold($1,$2,$3)',[uid,other,amount])).rows[0];return r},
  async spendGold(uid,amount) {return (await pool.query('SELECT plaza.spend_gold($1,$2)::text AS gold',[uid,amount])).rows[0].gold},
  // AI 오리 (DB 038): the name and personality its owner gave it (null: never set).
  async aiDuck(uid) {const r=(await pool.query('SELECT name,persona FROM plaza.ai_duck_of($1)',[uid])).rows[0];return r?{name:r.name,persona:r.persona}:null},
  async saveAiDuck(uid,{name,persona}) {await pool.query('SELECT plaza.save_ai_duck($1,$2,$3)',[uid,String(name).slice(0,12),String(persona??'').slice(0,300)])},
  // 구세군 자선냄비 (DB 030): null when the gold is not enough.
  async donate(uid,amount) {
   const row=(await pool.query('SELECT gold_left::text AS gold, my_total::text AS mine, all_total::text AS total FROM plaza.donate($1,$2)',[uid,amount])).rows[0]
   return row??null
  },
  async charity(uid) {
   return (await pool.query('SELECT my_total::text AS mine, all_total::text AS total FROM plaza.charity_state($1)',[uid])).rows[0]
  },
  // A shop purchase: null when the gold is not enough (the price is fixed in the database).
  async buyGood(uid,good) {
   return (await pool.query('SELECT plaza.buy_good($1,$2)::text AS gold',[uid,good])).rows[0].gold
  },
  // 자동차 가게 (DB 047): [{item, price}] in order; a purchase {status, gold, price}.
  async dealerList(){return (await pool.query('SELECT item,price::text AS price FROM plaza.car_dealer_list()')).rows.map(r=>({item:r.item,price:Number(r.price)}))},
  async setDealer(list){await pool.query('SELECT plaza.car_dealer_set($1)',[JSON.stringify(list)]);return this.dealerList()},
  async buyCar(uid,item){return (await pool.query('SELECT plaza.buy_car($1,$2) AS result',[uid,item])).rows[0].result},
  // 잠수 카펫 (DB 047): one paid minute {status: ok|full|account, gold, minutes}.
  async napPay(uid){return (await pool.query('SELECT plaza.nap_pay($1) AS result',[uid])).rows[0].result},
  async napToday(uid){return (await pool.query('SELECT plaza.nap_today($1) AS minutes',[uid])).rows[0].minutes},
  // 오리 상점 / 옷가게 / 스킬 가게 (DB 048): [{shop, kind, item, price}]; a purchase {status, gold, price}.
  async shopGoods(){return (await pool.query('SELECT shop,kind,item,price::text AS price FROM plaza.shop_goods_list()')).rows.filter(g=>sellable(g.shop,g.kind,g.item)).map(r=>({...r,price:Number(r.price)}))},
  async setShopGoods(shop,list){await pool.query('SELECT plaza.shop_goods_set($1,$2)',[shop,JSON.stringify(list)]);return this.shopGoods()},
  async buyShopGood(uid,shop,kind,item){
   if(!sellable(shop,kind,item))return {status:'closed'}
   return (await pool.query('SELECT plaza.buy_shop_good($1,$2,$3,$4) AS result',[uid,shop,kind,item])).rows[0].result
  },
  // 부동산 (DB 048): every home {home, price, forSale, owner, ownerName, guests:[{id, name}]}.
  async homeList(){
   return (await pool.query('SELECT home,price::text AS price,for_sale,owner::text AS owner,owner_name,guests,paid::text AS paid FROM plaza.home_list()')).rows
    .map(r=>({home:r.home,price:Number(r.price),forSale:r.for_sale,owner:r.owner,ownerName:r.owner_name,guests:r.guests??[],paid:r.paid==null?null:Number(r.paid)}))
  },
  async buyHome(uid,home){return (await pool.query('SELECT plaza.buy_home($1,$2) AS result',[uid,home])).rows[0].result},
  async setHomeGuests(uid,guests){return (await pool.query('SELECT plaza.home_set_guests($1,$2::uuid[]) AS result',[uid,guests])).rows[0].result},
  async setHome(home,price,forSale){await pool.query('SELECT plaza.home_set($1,$2,$3)',[home,price,forSale]);return this.homeList()},
  async releaseHome(home){await pool.query('SELECT plaza.home_release($1)',[home]);return this.homeList()},
  // Cars left in a home's parking spaces (DB 049): [{home, slot, item}].
  async homeParkingList(){return (await pool.query('SELECT home,slot,item FROM plaza.home_parking_list()')).rows.map(r=>({home:r.home,slot:Number(r.slot),item:r.item}))},
  async homePark(uid,home,slot,item){return (await pool.query('SELECT plaza.home_park($1,$2,$3::smallint,$4) AS result',[uid,home,slot,item])).rows[0].result},
  async homeUnpark(home,slot){await pool.query('SELECT plaza.home_unpark($1,$2::smallint)',[home,slot])},
  // 집 팔기 (DB 050): 80% of what was paid comes back; homes left for two weeks are sold by themselves.
  async sellHome(uid){return (await pool.query('SELECT plaza.home_sell($1) AS result',[uid])).rows[0].result},
  async homeSeen(uid){await pool.query('SELECT plaza.home_seen($1)',[uid])},
  async homeExpire(){return (await pool.query('SELECT home,owner::text AS owner,refund::text AS refund FROM plaza.home_expire()')).rows},
  // The bed a duck gets up in and where its 캠핑카 stood (DB 050).
  async setPlaces(uid,places){await pool.query('SELECT plaza.place_set($1,$2::jsonb,$3::jsonb,$4::jsonb)',[uid,...['bed','camper','last'].map(k=>places[k]?JSON.stringify(places[k]):null)])},
  async setCarSeats(uid,car,access){await pool.query('SELECT plaza.car_seats_set($1,$2,$3::jsonb)',[uid,car,JSON.stringify(access)])},
  async gachaList(){return (await pool.query('SELECT machine,price::int AS price,revision,prizes FROM plaza.gacha_list()')).rows},
  async setGacha({machine,revision,price,prizes}){
   if(!(await pool.query('SELECT plaza.gacha_set($1,$2,$3,$4) AS saved',[machine,revision,price,JSON.stringify(prizes)])).rows[0].saved)return null
   return this.gachaList()
  },
  async rollGacha(uid,side,revision,request){
   return (await pool.query('SELECT plaza.gacha_draw($1,$2,$3,$4) AS result',[uid,side,revision,request])).rows[0].result
  },
  // The admin program (server/admin.mjs). Members only: guests are never listed or changed.
  async adminWeapons() {return (await pool.query('SELECT id,name,max_stars AS "maxStars" FROM plaza.weapons ORDER BY id')).rows},
  async adminMembers(search) {
   return (await pool.query('SELECT id,display_name AS name,email,nickname,gold::text,role,created_at AS "createdAt",last_login_at AS "lastLogin" FROM plaza.admin_members($1,500)',[search||''])).rows
  },
  async adminMember(uid) {
   const {rows}=await pool.query(`SELECT u.id,u.display_name AS name,u.email,p.nickname,p.gold::text,r.role,u.created_at AS "createdAt",u.last_login_at AS "lastLogin"
    FROM plaza.users u JOIN plaza.profiles p ON p.user_id=u.id JOIN plaza.user_roles r ON r.user_id=u.id WHERE u.id=$1 AND NOT u.is_guest`,[uid])
   return rows[0]||null
  },
  async adminSetNickname(uid,chosen) {await pool.query('SELECT plaza.admin_set_nickname($1,$2)',[uid,chosen])},
  async adminSetGold(uid,amount) {return (await pool.query('SELECT plaza.admin_set_gold($1,$2)::text AS gold',[uid,amount])).rows[0].gold},
  async adminSetWeapon(uid,weapon,stars,copies) {await pool.query('SELECT plaza.admin_set_weapon($1,$2,$3,$4)',[uid,weapon,stars,copies])},
  async adminRemoveSkill(uid,skill) {await pool.query('SELECT plaza.admin_remove_skill($1,$2)',[uid,skill])},
  async adminRemoveGear(uid,id) {await pool.query('SELECT plaza.admin_remove_gear($1,$2)',[uid,id])},
  // 계정 삭제 (DB 045): 'ok' / 'none' / 'admin'.
  async adminDeleteMember(uid) {return (await pool.query('SELECT plaza.admin_delete_member($1) AS status',[uid])).rows[0].status},
  async adminNote(uid,action,detail) {await pool.query('SELECT plaza.admin_note($1,$2,$3)',[uid,action,JSON.stringify(detail??{})])},
  async adminLog(limit) {
   return (await pool.query('SELECT at,user_id AS "userId",nickname,display_name AS name,action,detail FROM plaza.admin_recent_log($1)',[limit||100])).rows
  },
  async revoke(hash) {if(hash) await pool.query('DELETE FROM plaza.sessions WHERE token_hash=$1',[hash])},
  async cleanup() {await pool.query('DELETE FROM plaza.sessions WHERE expires_at<=now()');await pool.query('SELECT plaza.cleanup_guests()')},
  async nickname(uid,chosen) {await pool.query('SELECT plaza.choose_nickname($1,$2)',[uid,chosen])},
  async inventory(uid) {
   const [characters,weapons,skills,gear] = await Promise.all([
    pool.query('SELECT c.id,c.name,i.equipped FROM plaza.user_characters i JOIN plaza.characters c ON c.id=i.character_id WHERE i.user_id=$1',[uid]),
    pool.query('SELECT w.id,w.name,i.equipped,i.stars,i.copies,w.max_stars AS "maxStars" FROM plaza.user_weapons i JOIN plaza.weapons w ON w.id=i.weapon_id WHERE i.user_id=$1 ORDER BY w.id',[uid]),
    pool.query('SELECT k.skill_id AS id FROM plaza.user_skills k WHERE k.user_id=$1 ORDER BY k.acquired_at',[uid]),
    pool.query('SELECT item_id FROM plaza.user_gear WHERE user_id=$1 ORDER BY item_id',[uid])
   ])
   return {characters:characters.rows,weapons:weapons.rows,skills:skills.rows.map(r=>r.id),gear:gear.rows.map(r=>r.item_id)}
  },
  async close() {await pool.end()}
 }
}
// Explicit test adapter. Production always constructs the PostgreSQL store above.
export function memoryStoreForTests({clock=Date.now}={}) {
 const gacha=emptyGacha(),gachaReceipts=new Map(),naps=new Map()
 let dealer=structuredClone(defaultDealer)
 let shopGoods=structuredClone(defaultShopGoods)
 let parkingRows=[]
 const userPlaces=new Map()
 const homeRows=homeDefs.map(h=>({home:h.id,price:defaultHomePrice[h.kind],forSale:true,owner:null,guests:[]}))
 let chiefGift={...defaultChiefGift}
 const chiefClaims=new Map()
 const sessions=new Map(),owned=new Map(),learned=new Map(),gear=new Map(),attended=new Map(),npcList=new Map(),quests=new Map(),donations=new Map(),hired=new Map(),aiDucks=new Map(),gameSettings={assistant_price:1000}
 const outdoors=new Map()
 const outdoorOf=uid=>{if(!outdoors.has(uid))outdoors.set(uid,{ores:{},tips_friend:false,hides:0,tiger:0,leopard:0,bear:0});return outdoors.get(uid)}
 let npcSerial=0,whitelistOn=false
 const whitelisted=new Set()
 const members=new Map(),firstLoginRewards=new Set()
 const friendLinks=new Map(),goldGifts=[]
 const skillsOf=uid=>{if(!learned.has(uid))learned.set(uid,new Set());return learned.get(uid)}
 const gearOf=uid=>{if(!gear.has(uid))gear.set(uid,new Set());return gear.get(uid)}
 let guests=0
 const log=[],activity=[]
 const weaponTable=Object.fromEntries(Object.entries(weapons).map(([id,w])=>[id==='fist'?'fists':id,[id==='fist'?'맨주먹':w.name,w.maxStars]]))
 const earned=copies=>({stars:weaponProgress(copies).stars,copies,max:3})
 const give=(uid,weapon,count)=>{
  const items=arsenal(uid)
  items[weapon]=earned((items[weapon]?.copies??0)+count)
 }
 const arsenal=uid=>{
  if(!owned.has(uid))owned.set(uid,{fists:earned(1),hammer:earned(1)})
  return owned.get(uid)
 }
 const withStars=user=>user&&{...user,skills:[...skillsOf(user.id)],gear:[...gearOf(user.id)],stars:Object.fromEntries(Object.entries(arsenal(user.id)).map(([k,v])=>[k,v.stars]))}
 return {
  async health(){},async cleanup(){},async close(){},
  async chiefGiftConfig(){return {...chiefGift}},
  async setChiefGift({revision,enabled,line,item,newCampaign}){
   if(chiefGift.revision!==revision)return null
   chiefGift={revision:revision+1,campaign:chiefGift.campaign+Number(newCampaign),enabled,line,item}
   return {...chiefGift}
  },
  async claimChiefGift(uid){
   if(!chiefGift.enabled||chiefClaims.get(uid)===chiefGift.campaign)return null
   chiefClaims.set(uid,chiefGift.campaign)
   const {line,item}=chiefGift,items=gearOf(uid),received=!items.has(item)
   items.add(item)
   return {line,item,received}
  },
  async whitelist(){return {enabled:whitelistOn,ids:[...whitelisted]}},
  async setWhitelistMode(on){whitelistOn=on},
  async addWhitelist(ids){const members=new Set([...sessions.values()].filter(u=>!u.guest).map(u=>u.id));let n=0;for(const id of ids)if(members.has(id)&&!whitelisted.has(id)){whitelisted.add(id);n++}return n},
  async removeWhitelist(ids){let n=0;for(const id of ids)if(whitelisted.delete(id))n++;return n},
  async fixedPositions(){return [...new Map(log.filter(e=>e.action==='npc-position').reverse().map(e=>[e.detail.kind,e.detail])).values()]},
  async npcs(){return [...npcList.entries()].map(([id,def])=>({id,def:structuredClone(def)}))},
  async saveNpc(id,def){
   if(id==null){if([...npcList.values()].filter(d=>!d.host).length>=40)throw Object.assign(new Error('Too many NPCs'),{code:'22023'});id=++npcSerial}
   else if(!npcList.has(id))return null
   npcList.set(id,structuredClone(def));return id
  },
  async saveClerkQuests(host,def){
   const current=[...npcList].find(([,entry])=>entry.host===host)
   const id=current?.[0]??++npcSerial;npcList.set(id,structuredClone(def));return id
  },
  async deleteNpc(id){for(const q of quests.values())for(const key of q.keys())if(questRef(key).npc===id)q.delete(key);return npcList.delete(id)},
  async unlockTitles(uid,beta,owner,dojo){
   const s=(outdoorOf(uid).miner??={}).honors??={}
   if(beta)s.beta=1
   if(owner)s.owner=1
   if(dojo)s.dojo=4
  },
  async busTicket(uid){
   const s=(outdoorOf(uid).miner??={}).honors??={}
   const paid=s.rides>=100?4:5,gold=await this.spendGold(uid,paid)
   if(gold==null)return null
   s.rides=(s.rides??0)+1
   return {gold,paid,rides:s.rides}
  },
  async recordDeath(v){
   if(v.uid){const s=(outdoorOf(v.uid).miner??={}).honors??={};s.deaths=(s.deaths??0)+1}
   activity.unshift({id:String(activity.length+1),at:new Date(clock()),kind:'death',uid:v.uid,who:v.who,other_id:v.otherId,other_name:v.otherName,reason:v.reason})},
  async activityList(kind,search,before){return activity.filter(v=>(!kind||v.kind===kind)&&(!before||Number(v.id)<Number(before))&&[v.who,v.other_name,v.uid,v.other_id].some(x=>x?.includes(search))).slice(0,200)},
  async wearTitle(uid,title){
   const state=outdoorOf(uid).miner??={}
   if(!canWear(title,state.honors))return false
   state.title=title;return true
  },
  async mineOre(uid,id,rock){
   const data=outdoorOf(uid),bag=data.ores,state=data.miner??={},ms=clock()
   const nodes=state.nodes??={},used=dailyDigs(state,ms),node=nodes[rock]
   if(!veins[rock]||used>=mineLimit||node?.until>ms)return {blocked:true,state:structuredClone(state)}
   if(!oreIds.includes(id)||bag[id]>=10000)return null
   bag[id]=(bag[id]??0)+1
   const hits=(node?.hits??0)+1
   nodes[rock]=hits>=veinCapacity?{until:ms+veinRest}:{hits}
   if(used+1===mineLimit)(state.honors??={}).crusher=mineLimit
   Object.assign(state,{day:mineDay(ms),used:used+1,total:(state.total??0)+1})
   return {bag:{...bag},state:structuredClone(state)}
  },
  async sellOre(uid){
   const data=outdoorOf(uid),bag=data.ores,earned=oreValue(bag)
   if(!earned)return null
   data.ores={}
   try{return {bag:{},count:Object.values(bag).reduce((a,b)=>a+b,0),earned,gold:await this.giveGold(uid,earned)}}
   catch(error){for(const id in bag)data.ores[id]=(data.ores[id]??0)+bag[id];throw error}
  },
  async outdoor(uid){return {...outdoorOf(uid),miner:structuredClone(outdoorOf(uid).miner??{}),ores:{...outdoorOf(uid).ores}}},
  async setTipsFriend(uid,enabled){outdoorOf(uid).tips_friend=enabled},
  async collectHides(uid,amount,kind){const data=outdoorOf(uid);if(!['tiger','leopard','bear'].includes(kind)||data[kind]+amount>10000)return null;data[kind]+=amount;return {tiger:data.tiger,leopard:data.leopard,bear:data.bear}},
  async sellHides(uid,{tiger=0,leopard=0,bear=0}={}){
   const data=outdoorOf(uid),tiger_sold=Math.min(data.tiger,tiger),leopard_sold=Math.min(data.leopard,leopard),bear_sold=Math.min(data.bear,bear)
   if(!tiger_sold&&!leopard_sold&&!bear_sold)return null
   data.tiger-=tiger_sold;data.leopard-=leopard_sold;data.bear-=bear_sold
   try{return {tiger_sold,leopard_sold,bear_sold,tiger:data.tiger,leopard:data.leopard,bear:data.bear,gold:await this.giveGold(uid,tiger_sold*12+leopard_sold*8+bear_sold*18)}}catch(error){data.tiger+=tiger_sold;data.leopard+=leopard_sold;data.bear+=bear_sold;throw error}
  },
  async questStates(uid){return Object.fromEntries(quests.get(uid)??[])},
  async dropQuest(uid,id){if(quests.get(uid)?.get(id)===false)quests.get(uid).delete(id)},
  async startQuest(uid,id){if(!npcList.has(questRef(id).npc))return;if(!quests.has(uid))quests.set(uid,new Map());if(!quests.get(uid).has(id))quests.get(uid).set(id,false)},
  async finishQuest(uid,id,reward,repeat=false,gear=''){
   if(quests.get(uid)?.get(id)!==false)return null
   quests.get(uid).set(id,true)
   try {
    const balance=await this.giveGold(uid,reward)
    if(gear)gearOf(uid).add(gear)
    if(repeat)quests.get(uid).delete(id)
    return balance
   } catch(error){quests.get(uid).set(id,false);throw error}
  },
  async attendance(uid){return attendanceState(attended.get(uid),attendanceDay(clock()))},
  async claimAttendance(uid){
   const users=[...sessions.values()].filter(u=>u.id===uid);if(!users.length)throw Object.assign(new Error('No such account'),{code:'22023'})
   const today=attendanceDay(clock()),{done,claimed}=attendanceState(attended.get(uid),today)
   if(claimed)return null
   const day=done+1,reward=attendanceRewards[day-1]
   attended.set(uid,{streak:day,lastDay:today})
   const gold=String(BigInt(users[0].gold)+BigInt(reward));users.forEach(u=>u.gold=gold)
   return {day,reward,gold}
  },
  async session(hash){
   const user=sessions.get(hash)
   return user?{...withStars(user),firstLoginReward:firstLoginRewards.has(user.id)?1000:null}:null
  },
  async createSession(hash,p){
   let user=members.get(p.sub)
   if(!user){
    user={id:p.sub,nickname:null,gold:'0',role:'USER',guest:false,weapon:'fists'}
    members.set(p.sub,user);firstLoginRewards.add(p.sub)
   }
   Object.assign(user,{name:p.name,email:p.email})
   sessions.set(hash,user)
  },
  async claimFirstLoginReward(uid){
   if(!firstLoginRewards.delete(uid))return null
   const user=members.get(uid)
   user.gold=String(BigInt(user.gold)+1000n)
   return user.gold
  },
  async createGuest(hash){guests++;sessions.set(hash,{id:'guest-'+guests,name:'게스트 '+guests,email:null,nickname:null,gold:'100',role:'USER',guest:true,weapon:'fists'})},
  async touchGuest(){},
  async giveWeapon(uid,weapon,count){give(uid,weapon,count)},
  async giveGear(uid,id){gearOf(uid).add(id)},
  async giveSkill(uid,skill){skillsOf(uid).add(skill)},
  async giveGold(uid,amount){
   const users=[...sessions.values()].filter(u=>u.id===uid);if(!users.length)throw new Error('No such account')
   const gold=String(Math.max(0,Number(users[0].gold)+Number(amount)));users.forEach(u=>u.gold=gold);return gold
  },
  async tossFountainCoin(uid){
   const users=[...sessions.values()].filter(u=>u.id===uid)
   if(!users.length||BigInt(users[0].gold)<1n)return null
   const gold=String(BigInt(users[0].gold)-1n)
   users.forEach(user=>user.gold=gold)
   return gold
  },
  async settings(){return {...gameSettings}},
  async setSetting(key,value){if(!Object.hasOwn(gameSettings,key)||!Number.isSafeInteger(value)||value<0||value>1e9)throw Object.assign(new Error('Bad value'),{code:'22023'});gameSettings[key]=value;return value},
  async aiDuck(uid){return aiDucks.get(uid)??null},
  async saveAiDuck(uid,{name,persona}){aiDucks.set(uid,{name:String(name).slice(0,12),persona:String(persona??'').slice(0,300)})},
  async assistants(){const time=Date.now();return [...hired.entries()].filter(([,h])=>h.until>time).map(([desk,h])=>({desk,uid:h.uid,until:h.until}))},
  async hireAssistant(uid,desk){
   const users=[...sessions.values()].filter(u=>u.id===uid)
   for(const [d,h] of hired)if(h.until<=Date.now())hired.delete(d)
   if(!users.length||users[0].guest||hired.has(desk)||[...hired.values()].some(h=>h.uid===uid))return null
   const price=gameSettings.assistant_price
   if(BigInt(users[0].gold)<BigInt(price))return null
   const gold=String(BigInt(users[0].gold)-BigInt(price));users.forEach(u=>u.gold=gold)
   const until=Date.now()+24*3600*1000;hired.set(desk,{uid,until});return {gold,price,until}
  },
  async fireAssistant(uid){for(const [desk,h] of hired)if(h.uid===uid)hired.delete(desk)},
  // 휴대폰: the same as the database (DB 043), in memory.
  async friends(uid){
   const name=id=>{const u=[...sessions.values()].find(u=>u.id===id);return u?.nickname??u?.name??'?'}
   const list=[]
   for(const [key,accepted] of friendLinks){
    const [a,b]=key.split('>')
    if(a===uid)list.push({uid:b,name:name(b),state:accepted?'friend':'outgoing'})
    else if(b===uid&&!accepted&&!friendLinks.has(uid+'>'+a))list.push({uid:a,name:name(a),state:'incoming'})
   }
   return list
  },
  async requestFriend(uid,nickname){
   const me=[...sessions.values()].find(u=>u.id===uid)
   if(!me||me.guest)return {status:'guest',uid:null,name:null}
   const other=[...sessions.values()].find(u=>!u.guest&&u.nickname&&u.nickname.toLowerCase()===String(nickname).trim().toLowerCase())
   if(!other)return {status:'none',uid:null,name:null}
   if(other.id===uid)return {status:'self',uid:null,name:null}
   const result=status=>({status,uid:other.id,name:other.nickname})
   if(friendLinks.has(uid+'>'+other.id))return result('already')
   if(friendLinks.has(other.id+'>'+uid)){friendLinks.set(other.id+'>'+uid,true);friendLinks.set(uid+'>'+other.id,true);return result('accepted')}
   friendLinks.set(uid+'>'+other.id,false);return result('sent')
  },
  async answerFriend(uid,other,accept){
   if(friendLinks.get(other+'>'+uid)!==false)return false
   if(accept){friendLinks.set(other+'>'+uid,true);friendLinks.set(uid+'>'+other,true)}else friendLinks.delete(other+'>'+uid)
   return true
  },
  async removeFriend(uid,other){friendLinks.delete(uid+'>'+other);friendLinks.delete(other+'>'+uid)},
  async sendGold(uid,other,amount){
   amount=Number(amount)
   if(!Number.isInteger(amount)||amount<1||amount>10000)return {status:'amount',gold:null,today:null}
   if(!friendLinks.get(uid+'>'+other)||!friendLinks.get(other+'>'+uid))return {status:'friend',gold:null,today:null}
   const from=[...sessions.values()].filter(u=>u.id===uid),to=[...sessions.values()].filter(u=>u.id===other)
   const day=clock()-24*3600*1000,today=goldGifts.filter(g=>g.from===uid&&g.at>day).reduce((a,g)=>a+g.amount,0)
   if(today+amount>50000)return {status:'limit',gold:from[0]?.gold??null,today:String(today)}
   if(!from.length||BigInt(from[0].gold)<BigInt(amount))return {status:'poor',gold:from[0]?.gold??null,today:String(today)}
   const gold=String(BigInt(from[0].gold)-BigInt(amount));from.forEach(u=>u.gold=gold)
   if(to.length){const theirs=String(BigInt(to[0].gold)+BigInt(amount));to.forEach(u=>u.gold=theirs)}
   goldGifts.push({from:uid,to:other,amount,at:clock()})
   return {status:'ok',gold,today:String(today+amount)}
  },
  async spendGold(uid,amount){
   const users=[...sessions.values()].filter(u=>u.id===uid)
   if(!users.length||!(amount>0)||BigInt(users[0].gold)<BigInt(amount))return null
   const gold=String(BigInt(users[0].gold)-BigInt(amount));users.forEach(u=>u.gold=gold);return gold
  },
  async donate(uid,amount){
   const users=[...sessions.values()].filter(u=>u.id===uid)
   if(!users.length||BigInt(users[0].gold)<BigInt(amount))return null
   const gold=String(BigInt(users[0].gold)-BigInt(amount))
   users.forEach(user=>user.gold=gold)
   donations.set(uid,(donations.get(uid)??0)+amount)
   return {gold,mine:String(donations.get(uid)),total:String([...donations.values()].reduce((a,b)=>a+b,0))}
  },
  async charity(uid){return {mine:String(donations.get(uid)??0),total:String([...donations.values()].reduce((a,b)=>a+b,0))}},
  async buyGood(uid,good){
   const price={hammer:500n}[good],users=[...sessions.values()].filter(u=>u.id===uid)
   if(price===undefined)throw new Error('Not for sale')
   if(!users.length||BigInt(users[0].gold)<price)return null
   const gold=String(BigInt(users[0].gold)-price);users.forEach(u=>u.gold=gold)
   await this.giveWeapon(uid,good,1)
   return gold
  },
  async shopGoods(){return structuredClone(shopGoods)},
  async setShopGoods(shop,list){shopGoods=[...shopGoods.filter(g=>g.shop!==shop),...list.map(g=>({shop,...g}))];return this.shopGoods()},
  async buyShopGood(uid,shop,kind,item){
   if(!sellable(shop,kind,item))return {status:'closed'}
   const users=[...sessions.values()].filter(u=>u.id===uid),good=shopGoods.find(g=>g.shop===shop&&g.kind===kind&&g.item===item)
   if(!users.length)return {status:'account'}
   if(!good)return {status:'closed'}
   const balance=BigInt(users[0].gold),price=good.price
   if(shop==='dojo'&&item==='fist'&&arsenal(uid).fists?.stars>=3||kind==='gear'&&gearOf(uid).has(item)||kind==='skill'&&skillsOf(uid).has(item))return {status:'owned',gold:String(balance),price}
   if(balance<BigInt(price))return {status:'poor',gold:String(balance),price}
   const gold=String(balance-BigInt(price));users.forEach(u=>u.gold=gold)
   if(kind==='weapon')await this.giveWeapon(uid,item==='fist'?'fists':item,1)
   else if(kind==='gear')gearOf(uid).add(item);else skillsOf(uid).add(item)
   return {status:'ok',gold,price}
  },
  async homeList(){
   const name=id=>{const u=[...sessions.values()].find(s=>s.id===id);return u?.nickname??u?.name??null}
   return homeRows.map(h=>({...h,ownerName:h.owner?name(h.owner):null,guests:h.guests.map(id=>({id,name:name(id)}))}))
  },
  async buyHome(uid,home){
   const users=[...sessions.values()].filter(u=>u.id===uid),row=homeRows.find(h=>h.home===home)
   if(!users.length)return {status:'account'}
   if(!row||!row.forSale)return {status:'closed'}
   const balance=BigInt(users[0].gold),price=row.price
   if(row.owner)return {status:'taken',gold:String(balance),price}
   if(homeRows.some(h=>h.owner===uid))return {status:'has',gold:String(balance),price}
   if(balance<BigInt(price))return {status:'poor',gold:String(balance),price}
   const gold=String(balance-BigInt(price));users.forEach(u=>u.gold=gold)
   Object.assign(row,{owner:uid,guests:[],paid:price});parkingRows=parkingRows.filter(p=>p.home!==home)
   return {status:'ok',gold,price}
  },
  async setHomeGuests(uid,guests){
   const row=homeRows.find(h=>h.owner===uid)
   if(!row)return {status:'none'}
   if(!Array.isArray(guests)||guests.length>maxGuests)throw Object.assign(new Error('Invalid guest list'),{code:'22023'})
   row.guests=[...new Set(guests)].filter(id=>id!==uid)
   return {status:'ok',home:row.home}
  },
  async setHome(home,price,forSale){Object.assign(homeRows.find(h=>h.home===home),{price,forSale});return this.homeList()},
  async releaseHome(home){Object.assign(homeRows.find(h=>h.home===home),{owner:null,guests:[],paid:null});parkingRows=parkingRows.filter(p=>p.home!==home);return this.homeList()},
  async sellHome(uid){
   const row=homeRows.find(h=>h.owner===uid)
   if(!row)return {status:'none'}
   const refund=Math.floor((row.paid??row.price)*8/10),users=[...sessions.values()].filter(u=>u.id===uid)
   const gold=String(BigInt(users[0]?.gold??'0')+BigInt(refund));users.forEach(u=>u.gold=gold)
   await this.releaseHome(row.home)
   return {status:'ok',home:row.home,refund,gold}
  },
  async homeSeen(){},
  async homeExpire(){return []},
  async setPlaces(uid,places){
   const updated={...structuredClone(places),seatAccess:userPlaces.get(uid)?.seatAccess??{}}
   userPlaces.set(uid,updated);for(const u of sessions.values())if(u.id===uid)u.places=structuredClone(updated)
  },
  async setCarSeats(uid,car,access){
   const previous=userPlaces.get(uid)
   const updated={...previous,seatAccess:{...previous?.seatAccess,[car]:structuredClone(access)}}
   userPlaces.set(uid,updated);for(const u of sessions.values())if(u.id===uid)u.places=structuredClone(updated)
  },
  async homeParkingList(){return structuredClone(parkingRows)},
  async homePark(uid,home,slot,item){
   if(!homeRows.some(h=>h.home===home&&h.owner===uid))return {status:'none'}
   parkingRows=[...parkingRows.filter(p=>p.home!==home||p.slot!==slot&&p.item!==item),{home,slot,item}]
   return {status:'ok'}
  },
  async homeUnpark(home,slot){parkingRows=parkingRows.filter(p=>p.home!==home||p.slot!==slot)},
  async dealerList(){return structuredClone(dealer)},
  async setDealer(list){dealer=structuredClone(list);return this.dealerList()},
  async buyCar(uid,item){
   const users=[...sessions.values()].filter(u=>u.id===uid),good=dealer.find(d=>d.item===item)
   if(!users.length)return {status:'account'}
   if(!good)return {status:'closed'}
   const balance=BigInt(users[0].gold),price=good.price
   if(gearOf(uid).has(item))return {status:'owned',gold:String(balance),price}
   if(balance<BigInt(price))return {status:'poor',gold:String(balance),price}
   const gold=String(balance-BigInt(price));users.forEach(u=>u.gold=gold);gearOf(uid).add(item)
   return {status:'ok',gold,price}
  },
  async napToday(uid){return naps.get(uid+':'+napDay(clock()))??0},
  async napPay(uid){
   const users=[...sessions.values()].filter(u=>u.id===uid)
   if(!users.length)return {status:'account'}
   const key=uid+':'+napDay(clock()),used=naps.get(key)??0
   if(used>=napDailyMinutes)return {status:'full',gold:users[0].gold,minutes:used}
   naps.set(key,used+1)
   const gold=String(BigInt(users[0].gold)+BigInt(napGold));users.forEach(u=>u.gold=gold)
   return {status:'ok',gold,minutes:used+1}
  },
  async gachaList(){return structuredClone(gacha)},
  async setGacha(settings){
   const index=gacha.findIndex(m=>m.machine===settings.machine&&m.revision===settings.revision)
   if(index<0)return null
   gacha[index]=structuredClone({...settings,revision:settings.revision+1})
   return this.gachaList()
  },
  async rollGacha(uid,side,revision,request,repulsorOwner=false){
   const users=[...sessions.values()].filter(u=>u.id===uid)
   if(!users.length)return {status:'account'}
   const key=uid+':'+request,last=gachaReceipts.get(key)
   if(last)return {...last,gold:String(users[0].gold),replayed:true}
   const machine=gacha.find(m=>m.machine===side&&m.revision===revision)
   if(!machine)return {status:'changed'}
   if(!machine.prizes.length)return {status:'empty'}
   let balance=BigInt(users[0].gold)
   if(balance<BigInt(machine.price))return {status:'poor'}
   let roll=randomInt(machine.prizes.reduce((sum,p)=>sum+p.weight,0))
   const {kind,id,amount}=machine.prizes.find(p=>(roll-=p.weight)<0)
   const refunded=kind==='gear'&&gearOf(uid).has(id)||kind==='skill'&&skillsOf(uid).has(id)||id==='repulsor'&&!repulsorOwner
   if(!refunded){
    balance-=BigInt(machine.price)
    if(kind==='gold')balance+=BigInt(amount)
    else if(kind==='gear')gearOf(uid).add(id)
    else if(kind==='skill')skillsOf(uid).add(id)
    else{
     give(uid,id==='fist'?'fists':id,amount)
    }
   }
   const gold=String(balance),reward={status:'ok',kind,id,amount,price:machine.price,refunded}
   users.forEach(u=>u.gold=gold)
   gachaReceipts.set(key,reward)
   return {...reward,gold}
  },
  async equip(uid,weapon){for(const user of sessions.values())if(user.id===uid)user.weapon=weapon},
  async adminWeapons(){return Object.entries(weaponTable).map(([id,[name,maxStars]])=>({id,name,maxStars}))},
  async adminMembers(search){
   const seen=new Map(),q=(search||'').toLowerCase()
   for(const u of sessions.values())if(!u.guest&&!seen.has(u.id))seen.set(u.id,u)
   return [...seen.values()].filter(u=>!q||[u.nickname,u.name,u.email].some(v=>v?.toLowerCase().includes(q)))
    .map(u=>({id:u.id,name:u.name,email:u.email,nickname:u.nickname,gold:u.gold,role:u.role,createdAt:null,lastLogin:null}))
  },
  async adminMember(uid){return (await this.adminMembers('')).find(u=>u.id===uid)||null},
  async adminSetNickname(uid,chosen){
   const users=[...sessions.values()].filter(u=>u.id===uid&&!u.guest)
   if(!users.length||!/^[가-힣A-Za-z0-9_]{2,12}$/.test(chosen??''))throw Object.assign(new Error('Invalid nickname'),{code:'22023'})
   if([...sessions.values()].some(u=>u.id!==uid&&u.nickname?.toLowerCase()===chosen.toLowerCase()))throw Object.assign(new Error('Nickname taken'),{code:'23505'})
   for(const user of users)user.nickname=chosen
  },
  async adminSetGold(uid,amount){
   const users=[...sessions.values()].filter(u=>u.id===uid&&!u.guest)
   amount=BigInt(amount)
   if(!users.length||amount<0n)throw Object.assign(new Error('No such member'),{code:'22023'})
   users.forEach(u=>u.gold=String(amount));return String(amount)
  },
  async adminSetWeapon(uid,weapon,stars,copies){
   const top=weaponTable[weapon]?.[1]
   if(top===undefined||copies<0||stars<0||(copies===0&&weapon==='fists'))throw Object.assign(new Error('Not available'),{code:'22023'})
   if(copies===0){delete arsenal(uid)[weapon];for(const u of sessions.values())if(u.id===uid&&u.weapon===weapon)u.weapon='fists';return}
   arsenal(uid)[weapon]=earned(Math.max(copies,starThresholds[Math.min(stars,top)]))
  },
  async adminRemoveSkill(uid,skill){skillsOf(uid).delete(skill)},
  async adminRemoveGear(uid,id){gearOf(uid).delete(id)},
  async adminDeleteMember(uid){
   const users=[...sessions.entries()].filter(([,u])=>u.id===uid&&!u.guest)
   if(!users.length)return 'none'
   if(users.some(([,u])=>u.role&&u.role!=='USER'))return 'admin'
   for(const [hash] of users)sessions.delete(hash)
   for(const table of [owned,learned,gear,attended,quests,donations,hired,aiDucks])table.delete(uid)
   whitelisted.delete(uid)
   return 'ok'
  },
  async adminNote(uid,action,detail){log.unshift({at:new Date().toISOString(),userId:uid,nickname:null,name:null,action,detail})},
  async adminLog(limit){return log.slice(0,limit||100).map(e=>{const u=[...sessions.values()].find(u=>u.id===e.userId);return {...e,nickname:u?.nickname??null,name:u?.name??null}})},
  async revoke(hash){sessions.delete(hash)},
  async nickname(uid,value){for(const user of sessions.values())if(user.id===uid)user.nickname=value},
  async inventory(uid){
   const equipped=[...sessions.values()].find(u=>u.id===uid)?.weapon||'fists'
   return {characters:[{id:'duck',name:'오리',equipped:true}],skills:[...skillsOf(uid)],gear:[...gearOf(uid)],weapons:Object.entries(arsenal(uid)).map(([id,v])=>
    ({id,name:weaponTable[id]?.[0],equipped:id===equipped,stars:v.stars,copies:v.copies,maxStars:v.max}))}
  }
 }
}

