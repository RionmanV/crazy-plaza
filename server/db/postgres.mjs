// Only the backend receives a database connection. Browser requests never contain SQL.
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
  async session(hash) {
   if (!hash) return null
   const {rows} = await pool.query(`SELECT u.id,u.display_name AS name,u.email,p.nickname,p.gold::text,r.role,u.is_guest AS guest,
    (SELECT w.weapon_id FROM plaza.user_weapons w WHERE w.user_id=u.id AND w.equipped) AS weapon,
    (SELECT json_object_agg(w.weapon_id,w.stars) FROM plaza.user_weapons w WHERE w.user_id=u.id) AS stars,
    (SELECT coalesce(json_agg(k.skill_id ORDER BY k.acquired_at),'[]') FROM plaza.user_skills k WHERE k.user_id=u.id) AS skills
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
  async upgrade(uid,weapon) {return (await pool.query('SELECT plaza.upgrade_weapon($1,$2) AS stars',[uid,weapon])).rows[0].stars},
  async equip(uid,weapon) {await pool.query('SELECT plaza.equip_weapon($1,$2)',[uid,weapon])},
  // Admin commands (/give, /skill, /money).
  async giveWeapon(uid,weapon,count) {await pool.query('SELECT plaza.give_weapon($1,$2,$3)',[uid,weapon,count])},
  async giveSkill(uid,skill) {await pool.query('SELECT plaza.give_skill($1,$2)',[uid,skill])},
  async giveGold(uid,amount) {return (await pool.query('SELECT plaza.give_gold($1,$2)::text AS gold',[uid,amount])).rows[0].gold},
  async tossFountainCoin(uid) {
   return (await pool.query('SELECT plaza.toss_fountain_coin($1)::text AS gold',[uid])).rows[0].gold
  },
  async revoke(hash) {if(hash) await pool.query('DELETE FROM plaza.sessions WHERE token_hash=$1',[hash])},
  async cleanup() {await pool.query('DELETE FROM plaza.sessions WHERE expires_at<=now()');await pool.query('SELECT plaza.cleanup_guests()')},
  async nickname(uid,chosen) {await pool.query('SELECT plaza.choose_nickname($1,$2)',[uid,chosen])},
  async inventory(uid) {
   const [characters,weapons,skills] = await Promise.all([
    pool.query('SELECT c.id,c.name,i.equipped FROM plaza.user_characters i JOIN plaza.characters c ON c.id=i.character_id WHERE i.user_id=$1',[uid]),
    pool.query('SELECT w.id,w.name,i.equipped,i.stars,i.copies,w.max_stars AS "maxStars" FROM plaza.user_weapons i JOIN plaza.weapons w ON w.id=i.weapon_id WHERE i.user_id=$1 ORDER BY w.id',[uid]),
    pool.query('SELECT k.skill_id AS id FROM plaza.user_skills k WHERE k.user_id=$1 ORDER BY k.acquired_at',[uid])
   ])
   return {characters:characters.rows,weapons:weapons.rows,skills:skills.rows.map(r=>r.id)}
  },
  async close() {await pool.end()}
 }
}
// Explicit test adapter. Production always constructs the PostgreSQL store above.
export function memoryStoreForTests() {
 const sessions=new Map(),owned=new Map(),learned=new Map()
 const skillsOf=uid=>{if(!learned.has(uid))learned.set(uid,new Set(['lightning']));return learned.get(uid)}
 let guests=0
 const arsenal=uid=>{
  if(!owned.has(uid))owned.set(uid,{fists:{stars:0,copies:1,max:2},hammer:{stars:0,copies:1,max:1},katana:{stars:0,copies:1,max:2}})
  return owned.get(uid)
 }
 const withStars=user=>user&&{...user,skills:[...skillsOf(user.id)],stars:Object.fromEntries(Object.entries(arsenal(user.id)).map(([k,v])=>[k,v.stars]))}
 return {
  // Test hook: give a user extra copies of a weapon.
  _grant(uid,weapon,copies){arsenal(uid)[weapon].copies+=copies},
  async upgrade(uid,weapon){
   const item=arsenal(uid)[weapon]
   if(!item||item.copies<2||item.stars>=item.max)throw Object.assign(new Error('Cannot upgrade'),{code:'22023'})
   item.copies--;item.stars++;return item.stars
  },
  async health(){},async cleanup(){},async close(){},
  async session(hash){return withStars(sessions.get(hash))||null},
  async createSession(hash,p){sessions.set(hash,{id:p.sub,name:p.name,email:p.email,nickname:null,gold:'1000',role:'USER',guest:false,weapon:'fists'})},
  async createGuest(hash){guests++;sessions.set(hash,{id:'guest-'+guests,name:'게스트 '+guests,email:null,nickname:null,gold:'1000',role:'USER',guest:true,weapon:'fists'})},
  async touchGuest(){},
  async giveWeapon(uid,weapon,count){const item=arsenal(uid)[weapon];if(item)item.copies+=count;else arsenal(uid)[weapon]={stars:0,copies:count,max:2}},
  async giveSkill(uid,skill){skillsOf(uid).add(skill)},
  async giveGold(uid,amount){
   const users=[...sessions.values()].filter(u=>u.id===uid);if(!users.length)throw new Error('No such account')
   const gold=String(Math.max(0,Number(users[0].gold)+amount));users.forEach(u=>u.gold=gold);return gold
  },
  async tossFountainCoin(uid){
   const users=[...sessions.values()].filter(u=>u.id===uid)
   if(!users.length||BigInt(users[0].gold)<1n)return null
   const gold=String(BigInt(users[0].gold)-1n)
   users.forEach(user=>user.gold=gold)
   return gold
  },
  async equip(uid,weapon){for(const user of sessions.values())if(user.id===uid)user.weapon=weapon},
  async revoke(hash){sessions.delete(hash)},
  async nickname(uid,value){for(const user of sessions.values())if(user.id===uid)user.nickname=value},
  async inventory(uid){
   const names={fists:'맨주먹',hammer:'뿅망치',katana:'카타나'},equipped=[...sessions.values()].find(u=>u.id===uid)?.weapon||'fists'
   return {characters:[{id:'duck',name:'오리',equipped:true}],skills:[...skillsOf(uid)],weapons:Object.entries(arsenal(uid)).map(([id,v])=>
    ({id,name:names[id],equipped:id===equipped,stars:v.stars,copies:v.copies,maxStars:v.max}))}
  }
 }
}

