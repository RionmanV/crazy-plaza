// 시민봇 (citizen bots) and 허수아비 (training dummies): plaza ducks the server plays itself.
// They live in the players map like everyone else, so every attack, skill, arrow and car hits
// them the ordinary way; room.mjs pins the dummies in place and lets the bots think here.
import {onBridge,roads} from '../shared/terrain.mjs'
import {clearAt,waterDepth,moveAcross,playerRadius} from '../shared/world.mjs'
import {nightness} from '../shared/daytime.mjs'
import {weapons} from '../shared/weapons.mjs'
import {canReachCar,carAccessPoints,carOverlap,specOf,busToWorld,worldToBus} from '../shared/cars.mjs'

// How far a bot keeps chasing someone who hurt it: about what the screen shows fully zoomed out.
export const botSight = 32
export const batonDamage = weapons.baton.damage[0]
// While chasing it holds the baton up over its head, so the moment you are in reach it only has
// to bring it down (a short drop, not a fresh wind-up).
export const batonReach = 1.9, batonWindup = weapons.baton.windup, batonEvery = 1000
const walkPace = .6               // fraction of walking speed while strolling
const homeRadius = 120            // it keeps to the roads around the plaza
const paved = roads.filter(r => r.kind === 'paved')
const random = (a, b) => a + Math.random() * (b - a)
const pick = list => list[Math.floor(Math.random() * list.length)]
// swims: the 비서봇 and the AI 오리 follow their owner into deep water and swim (시민봇 keep out).
// y: the floor it walks on (던전 monsters upstairs: the storey below them does not get in the way).
const walkable = (x,z,open,swims=false,y=0) => clearAt(x,z,open,y) && (swims || onBridge(x,z) || waterDepth(x,z)<.70)

export function clearPath(x,z,tx,tz,open,swims=false,y=0,blocked=()=>false){
 const dx=tx-x,dz=tz-z,steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.42))
 for(let i=1;i<=steps;i++){
  const px=x+dx*i/steps,pz=z+dz*i/steps
  if(!walkable(px,pz,open,swims,y)||blocked(px,pz))return false
 }
 return true
}

const neighbours=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]
function routeAround(x,z,tx,tz,open,swims=false,y=0,blocked,exact=false){
 const step=1,limit=13,start={i:0,j:0,x,z,cost:0,remain:Math.hypot(tx-x,tz-z),parent:null}
 const frontier=[start],visited=new Map([['0,0',0]])
 let best=start
 for(let expanded=0;expanded<420&&frontier.length;expanded++){
  frontier.sort((a,b)=>(b.cost+b.remain*1.18)-(a.cost+a.remain*1.18))
  const node=frontier.pop()
  if(node.remain<best.remain)best=node
  if(node.remain<step&&(!exact||clearPath(node.x,node.z,tx,tz,open,swims,y,blocked))){best=node;break}
  for(const [di,dj] of neighbours){
   const i=node.i+di,j=node.j+dj
   if(Math.abs(i)>limit||Math.abs(j)>limit)continue
   const key=i+','+j,cost=node.cost+Math.hypot(di,dj)
   if(cost>=(visited.get(key)??Infinity))continue
   const px=x+i*step,pz=z+j*step
   if(!clearPath(node.x,node.z,px,pz,open,swims,y,blocked))continue
   visited.set(key,cost)
   frontier.push({i,j,x:px,z:pz,cost,remain:Math.hypot(tx-px,tz-pz),parent:node})
  }
 }
 const path=[]
 if(exact){
  if(best.remain>=step||!clearPath(best.x,best.z,tx,tz,open,swims,y,blocked))return null
  path.push({x:tx,z:tz})
 }
 for(let node=best;node.parent;node=node.parent)path.unshift(node)
 return path
}

// What a 시민봇 says when you press E beside it (a greeting that fits the time of day, or chatter).
export function botLine(day) {
 const dark = nightness(day) > .5, hour = (((day % 1) + 1) % 1) * 24
 const greet = dark ? '좋은 밤이에요!' : hour < 11 ? '좋은 아침이에요!' : hour < 17 ? '좋은 오후예요!' : '좋은 저녁이에요!'
 return pick([
  '안녕!', '안녕하세요!', greet, greet, '삐빅… 반가워요!', '오늘도 광장은 평화롭네요.',
  dark ? '밤길 조심하세요. 가로등 밑으로 다니세요!' : '날씨가 정말 좋네요.',
  '분수대에 동전 던져 봤어요? 소원이 이뤄질지도 몰라요.', '차 조심하세요! 오토바이가 엄청 빨라요.',
  '저는 광장을 돌아다니는 시민봇이에요.', '산책 중이에요. 같이 걸을래요?',
  '때리지 마세요… 저 경찰봉 있어요.', '정글 쪽은 길이 험해요.', '도시에 가 봤어요? 건물이 엄청 높아요!',
  '배터리 충전 완료! 오늘도 힘내요.', '삐-빅. 행복 지수 100%.'
 ])
}

// The nearest point of any paved road near (x, z): [road, index].
function nearestRoad(x, z, open) {
 let best = null, bestDistance = Infinity
 paved.forEach((road, r) => road.points.forEach(([px, pz], i) => {
  if (Math.hypot(px, pz) > homeRadius) return
  const d = Math.hypot(px - x, pz - z)
  if (d < bestDistance && walkable(px,pz,open)) {bestDistance = d; best = [r, i]}
 }))
 return best
}

// A new bot's walking state, starting on the road nearest (x, z).
export function botMind(x, z) {
 const [road, index] = nearestRoad(x, z) ?? [0, 0]
 return {mode: 'road', road, index, dir: Math.random() < .5 ? 1 : -1, goal: null, until: 0, strollAt: 0,
  chase: null, swingAt: 0, swingReady: 0, talkTo: null, best: Infinity, bestAt: 0,
  path:[],navX:Infinity,navZ:Infinity,replanAt:0}
}

// Someone hurt the bot: it draws its baton and goes after them.
export function provoke(bot, attacker, time) {
 // Other NPCs are let be, except a 비서봇: hit by one, a bot hits back like it would a person.
 if (!attacker || attacker === bot || attacker.npc && attacker.npc !== 'assistant' && attacker.npc !== 'aiduck') return
 const m=bot.mind
 ;(m.foes??=new Set()).add(attacker)
 // A citizen reacts once on acquiring a foe. Repeated hits must not postpone the counter forever.
 if(bot.npc!=='citizen'||!m.chase)m.swingReady=Math.max(m.swingReady,time+300)
 m.chase??=attacker; m.mode='chase'; m.talkTo=null
}

// 미안 to a bot that is after you: the first time it lets it go (and says so); hit it again and
// it will not forgive you twice.
export function apologize(bot, player, time) {
 const m = bot.mind
 if (m.chase !== player&&!m.foes?.has(player)) return false
 // Once for each bot and each person: this bot forgives this person (their account, or the duck
 // for a visitor without one) one time; another bot, or another person, starts fresh. Kept on the
 // bot itself so knocking it down or moving it does not wipe the slate.
 const who = player.uid ?? player.id
 bot.forgiven ??= new Set()
 if (bot.forgiven.has(who)) return false
 bot.forgiven.add(who)
 m.foes?.delete(player)
 if(m.chase===player){m.chase=null;m.mode='back';m.goal=null;m.talkTo=player;m.until=time+2600}
 return true
}
function pickFoe(bot,alive,sight,allowed=()=>true){
 const m=bot.mind
 if(m.swingAt||!m.foes?.size)return
 let best=null,score=Infinity
 for(const foe of m.foes){
  const dx=foe.x-bot.x,dz=foe.z-bot.z,d=Math.hypot(dx,dz)
  if(!alive(foe)||d>sight){m.foes.delete(foe);continue}
  if(!allowed(foe))continue
  const front=(dx*Math.sin(bot.yaw)+dz*Math.cos(bot.yaw))/(d||1)
  const next=d*(1.25-front*.35)*(foe===m.chase?.75:1)
  if(next<score){best=foe;score=next}
 }
 if(best&&best!==m.chase){m.chase=best;m.mode='chase';m.talkTo=null}
}
// A 손 흔들기 or 인사 near a calm bot: it turns to you and does the same.
export function greetBack(bot, player, time) {
 if (bot.mind.chase || (bot.emoteReady ?? 0) > time) return false
 bot.mind.talkTo = player; bot.mind.until = time + 2400; bot.emoteReady = time + 2500
 return true
}

// E beside the bot: it stops, turns to you and says something.
export function greet(bot, player, time) {
 if (bot.mind.chase) return false
 bot.mind.talkTo = player; bot.mind.until = time + 3200
 return true
}

export const face = (bot, dx, dz, dt, rate = 8) => {
 if (Math.hypot(dx, dz) < .01) return
 const want = Math.atan2(dx, dz), turn = Math.atan2(Math.sin(want - bot.yaw), Math.cos(want - bot.yaw))
 bot.yaw += turn * (1 - Math.exp(-rate * dt))
}
export const stop = bot => {bot.moveX = 0; bot.moveZ = 0; bot.running = false}
// Monsters kept to a room (bot.within: 몬스터 빌딩) find their way on their own floor; everyone
// else plans on the ground.
const floorOf = bot => bot.within ? bot.y ?? 0 : 0
export const head = (bot, tx, tz, pace, dt, open, time) => {
 const m=bot.mind
 const swims=!!bot.swims,y=floorOf(bot)
 const reach=Math.min(20,Math.hypot(tx-bot.x,tz-bot.z)+4)
 const near=o=>Math.abs(o.x-bot.x)<reach&&Math.abs(o.z-bot.z)<reach
 const cars=y<2?(open?.botTraffic?.cars??[]).filter(c=>near(c)&&!carOverlap(tx,tz,c,.6)&&!carOverlap(bot.x,bot.z,c,.15)):[]
 const people=(open?.botTraffic?.people??[]).filter(p=>p!==bot&&near(p)&&Math.abs(p.y-y)<1.6&&
  Math.hypot(p.x-tx,p.z-tz)>1.4&&Math.hypot(p.x-bot.x,p.z-bot.z)>.75)
 const blocked=(x,z)=>cars.some(c=>carOverlap(x,z,c,.1))||people.some(p=>Math.hypot(p.x-x,p.z-z)<.7)
 if(!clearPath(bot.x,bot.z,tx,tz,open,swims,y,blocked)){
  while(m.path.length&&Math.hypot(m.path[0].x-bot.x,m.path[0].z-bot.z)<.40)m.path.shift()
  if(time>=m.replanAt||Math.hypot(tx-m.navX,tz-m.navZ)>1.6){
   m.path=routeAround(bot.x,bot.z,tx,tz,open,swims,y,blocked)
   m.navX=tx;m.navZ=tz;m.replanAt=time+780
  }
  let next=m.path[0]
  if(!next||!clearPath(bot.x,bot.z,next.x,next.z,open,swims,y,blocked)){
   // No way round the cars and people in the way: planned by the walls alone (shoving past
   // them beats standing there). That plan is kept a moment, not worked out every step.
   next=null
   if(cars.length||people.length){
    if(clearPath(bot.x,bot.z,tx,tz,open,swims,y))next={x:tx,z:tz}
    else{
     if(!m.wall||time>=m.wall.at||Math.hypot(tx-m.wall.tx,tz-m.wall.tz)>1.6)m.wall={path:routeAround(bot.x,bot.z,tx,tz,open,swims,y),at:time+780,tx,tz}
     while(m.wall.path.length&&Math.hypot(m.wall.path[0].x-bot.x,m.wall.path[0].z-bot.z)<.40)m.wall.path.shift()
     const w=m.wall.path[0]
     if(w&&clearPath(bot.x,bot.z,w.x,w.z,open,swims,y))next=w
    }
   }
   if(!next)return stop(bot)
  }
  tx=next.x;tz=next.z
 }else m.path=[]
 walkToward(bot,tx,tz,pace,dt)
}
function walkToward(bot,tx,tz,pace,dt){
 const dx = tx - bot.x, dz = tz - bot.z, d = Math.hypot(dx, dz)
 if (d < .01) return stop(bot)
 bot.moveX = dx / d * pace; bot.moveZ = dz / d * pace; bot.running = pace > 1
 if (bot.running) {bot.moveX = dx / d; bot.moveZ = dz / d}
 face(bot, dx, dz, dt)
}

// Keep the car itself in the walking obstacles so the bot goes around its front or rear.
export function approachCar(bot,car,seat,open,time,dt){
 const y=bot.y??0
 const nearby=(open.botTraffic?.cars??[]).filter(other=>other!==car&&Math.hypot(other.x-car.x,other.z-car.z)<15&&!carOverlap(bot.x,bot.z,other,.1))
 const onCar=carOverlap(bot.x,bot.z,car,0)
 const blocked=(x,z)=>(!onCar&&carOverlap(x,z,car,.15))||nearby.some(other=>carOverlap(x,z,other,.15))
 let approach=bot.mind.carApproach
 if(!approach||approach.car!==car||approach.seat!==seat||time>=approach.until||Math.hypot(approach.x-car.x,approach.z-car.z)>.55||
    Math.abs(approach.yaw-car.yaw)>.25){
  let path=[]
  for(const point of carAccessPoints(car,open,seat)){
   if(blocked(point.x,point.z))continue
   if(clearPath(bot.x,bot.z,point.x,point.z,open,false,y,blocked)){path=[point];break}
   const detour=routeAround(bot.x,bot.z,point.x,point.z,open,false,y,blocked,true)
   if(detour){path=detour;break}
  }
  approach=bot.mind.carApproach={car,seat,x:car.x,z:car.z,yaw:car.yaw,until:time+900,path}
 }
 const path=approach.path
 while(path.length>1&&Math.hypot(path[0].x-bot.x,path[0].z-bot.z)<.34)path.shift()
 const next=path[0]
 if(!next||!clearPath(bot.x,bot.z,next.x,next.z,open,false,y,blocked)){stop(bot);return false}
 if(path.length===1&&Math.hypot(next.x-bot.x,next.z-bot.z)<.7&&canReachCar(bot,car,open)){stop(bot);return true}
 walkToward(bot,next.x,next.z,path.length===1&&Math.hypot(next.x-bot.x,next.z-bot.z)<1.2?.75:2,dt)
 return false
}

// One think step: sets moveX/moveZ/running/yaw like a player's input would. Returns true when it
// starts a baton swing (room.mjs lands it batonWindup ms later).
export function think(bot, alive, time, dt, open) {
 const m = bot.mind
 pickFoe(bot,alive,botSight)
 // Chasing whoever hurt it, until they fall or get out of sight.
 if (m.chase) {
  const t = m.chase
  const dx = t.x - bot.x, dz = t.z - bot.z, d = Math.hypot(dx, dz)
  if (!alive(t) || d > botSight) {m.chase = null; m.mode = 'back'; m.goal = null; stop(bot); return false}
  // Keep closing during the wind-up. A nearby target behind a wall still needs a route.
  const reachable=d<=weapons.baton.range && Math.abs((t.y??0)-(bot.y??0))<=2 &&
   clearPath(bot.x,bot.z,t.x,t.z,open,false,bot.y)
  if (!reachable || d > batonReach * .8) head(bot, t.x, t.z, 2, dt, open, time)
  else {stop(bot); face(bot, dx, dz, dt, 14)}
  const facing=d<.01 || Math.sin(bot.yaw)*dx+Math.cos(bot.yaw)*dz>=d*weapons.baton.arc
  if (reachable && facing && time >= m.swingReady && !m.swingAt) {
   m.swingAt = time + batonWindup; m.swingReady = time + batonEvery
   bot.attack++
   return true
  }
  return false
 }
 // Talking to someone: stand still and face them.
 if (m.talkTo && time < m.until && alive(m.talkTo)) {
  stop(bot); face(bot, m.talkTo.x - bot.x, m.talkTo.z - bot.z, dt, 10); return false
 }
 m.talkTo = null
 if (m.mode === 'pause') {stop(bot); if (time >= m.until) m.mode = m.goal ? 'stroll' : 'back'; return false}
 // Stuck against something: give up on this goal.
 const goal = m.mode === 'road' ? paved[m.road].points[m.index] : m.goal ? [m.goal.x, m.goal.z] : null
 if (goal) {
  const d = Math.hypot(goal[0] - bot.x, goal[1] - bot.z)
  if (d < m.best - .3) {m.best = d; m.bestAt = time}
  else if (time - m.bestAt > 2200) {m.best = Infinity; m.bestAt = time; m.dir = -m.dir; m.mode = 'back'; m.goal = null}
 }
 if (m.mode === 'stroll') {
  // Wandering off the road for a bit, then a pause to look around.
  if (Math.hypot(m.goal.x - bot.x, m.goal.z - bot.z) < 1) {m.goal = null; m.mode = 'pause'; m.until = time + random(1500, 4000); stop(bot); return false}
  head(bot, m.goal.x, m.goal.z, walkPace, dt, open, time); return false
 }
 if (m.mode === 'back') {
  // Back to the nearest road.
  const near = nearestRoad(bot.x, bot.z, open)
  if (near) {m.road = near[0]; m.index = near[1]; m.best = Infinity; m.bestAt = time}
  m.mode = 'road'
 }
 const road = paved[m.road], [px, pz] = road.points[m.index]
 if (Math.hypot(px - bot.x, pz - bot.z) < 1.4) {
  m.best = Infinity; m.bestAt = time
  // Now and then: step off the road for a wander, or stop for a moment.
  if (time >= m.strollAt) {
   m.strollAt = time + random(18000, 40000)
   if (Math.random() < .55) {
    const [qx, qz] = road.points[Math.min(road.points.length - 1, m.index + 1)], ax = qx - px, az = qz - pz, al = Math.hypot(ax, az) || 1
    const side = Math.random() < .5 ? 1 : -1, out = random(5, 12)
    const x=px-az/al*out*side+random(-3,3),z=pz+ax/al*out*side+random(-3,3)
    if(walkable(x,z,open)){m.goal={x,z};m.mode='stroll';return false}
   }
  }
  if (Math.random() < .04) {m.mode = 'pause'; m.until = time + random(1200, 3000); stop(bot); return false}
  let next = m.index + m.dir
  while(next>=0&&next<road.points.length&&!walkable(...road.points[next],open))next+=m.dir
  const leaving = next >= 0 && next < road.points.length && Math.hypot(...road.points[next]) > homeRadius
  if (next < 0 || next >= road.points.length || leaving) {
   // The end of this road: carry on along another one that meets it here, or turn round.
   const joins = []
   paved.forEach((other, r) => {
    if (r === m.road) return
    other.points.forEach(([ox, oz], i) => {if (Math.hypot(ox - px, oz - pz) < 7 && Math.hypot(ox, oz) <= homeRadius&&walkable(ox,oz,open)) joins.push([r, i])})
   })
   if (joins.length && Math.random() < .8) {
    const [r, i] = pick(joins), length = paved[r].points.length
    m.road = r; m.index = i; m.dir = i === 0 ? 1 : i === length - 1 ? -1 : Math.random() < .5 ? 1 : -1
    next = m.index + m.dir
   } else {m.dir = -m.dir; next = m.index + m.dir}
  }
  const points=paved[m.road].points
  while(next>=0&&next<points.length&&!walkable(...points[next],open))next+=m.dir
  if(next>=0&&next<points.length)m.index=next
 }
 const [gx, gz] = paved[m.road].points[m.index]
 head(bot, gx, gz, walkPace, dt, open, time)
 return false
}

// Where a new bot appears: on a paved road just off the plaza's middle.
export function botSpawn(index) {
 const [r, i] = nearestRoad(14 + index * 9, -4) ?? [0, 0]
 return paved[r].points[i].slice(0, 2)
}
export const swingWindup = batonWindup, swingReach = batonReach

// NPCs made in the admin program (shared/npcs.mjs): bot.def holds the settings and bot.swing the
// weapon's timing ({reach, windup, every}). 공격 NPCs go after any player who comes within sight;
// 중립 ones only after whoever hurt them (provoke); 온화 ones never fight. When nobody is being
// chased they keep to their spot (facing def.yaw) or stroll around it.
export function customMind() {
 return {mode: 'home', goal: null, goalAt: 0, until: 0, chase: null, swingAt: 0, swingReady: 0, talkTo: null, lookAt: 0,
  path: [], navX: Infinity, navZ: Infinity, replanAt: 0}
}
// 좌석 옆 차체 표면을 겨눈다. 통로에 서 있다면 실제 탑승 위치를 쓴다.
export function catTarget(bot,t,open){
 const id=t.car>=0?t.car:t.bus
 if(!(id>=0))return {x:t.x,z:t.z}
 const car=open.botTraffic?.cars.find(c=>c.id===id)
 if(!car)return {x:t.x,z:t.z}
 const {w,seatsAt}=specOf(car),local=worldToBus(car,bot.x,bot.z)
 const [side,along]=t.car>=0?seatsAt[t.seat]??[0,0]:[t.busSide,t.busAlong]
 const flank=Math.sign(side)||Math.sign(local.side)||1
 return {...busToWorld(car,flank*(w+playerRadius),along),car,flank,along,local}
}
export const catReach=point=>point.car ? .58 : 1.25

// 차체를 가로지르지 않고 가까운 모서리를 돌아 좌석 쪽으로 간다.
function approachSeat(bot,point,dt,open,time){
 const {car,flank,along,local}=point,{w,l}=specOf(car)
 const front=Math.abs(local.along)>=l?Math.sign(local.along):Math.sign(local.along+along)||1
 const side=Math.abs(local.along)<l+.4?-flank:flank
 const at=busToWorld(car,side*(w+.85),front*(l+.85))
 head(bot,at.x,at.z,2,dt,open,time)
}

function hunt(bot,t,time,dt,open,y){
 const m=bot.mind,{reach,windup,every}=bot.swing
 const point=catTarget(bot,t,open),dx=point.x-bot.x,dz=point.z-bot.z,d=Math.hypot(dx,dz)
 // Pounce range: far enough to catch someone running flat out (the leap aims where they are going).
 const contact=catReach(point)
 const bite=d<=contact,range=bot.wildlife==='tiger'?10:11.5,leap=range+3
 if(m.swingAt){
  stop(bot)
  // Crouch, then commit to the launch direction. Sidestepping can evade the swipe.
  if(bot.combo===2||time<m.launchAt)face(bot,dx,dz,dt,25)
  else{
   // Taking off: aim again where they are running to, and leap that far (no further than leap).
   if(!m.leapt){
    m.leapt=true
    const pace=point.car?0:t.running?8.5:5,lx=point.x+(t.moveX??0)*pace*.3,lz=point.z+(t.moveZ??0)*pace*.3
    const ax=lx-bot.x,az=lz-bot.z,ad=Math.hypot(ax,az)
    if(ad>.01)bot.yaw=Math.atan2(ax,az)
    m.distance=Math.max(0,Math.min(leap,ad-contact*.7))
   }
   const progress=Math.min(1,(time-m.launchAt)/320)
   const step=(progress-m.progress)*m.distance
   m.progress=progress
   moveAcross(bot,Math.sin(bot.yaw)*step,Math.cos(bot.yaw)*step,open)
  }
  return false
 }
 if(point.car&&!bite&&point.local.side*point.flank<specOf(point.car).w+playerRadius-.01){
  approachSeat(bot,point,dt,open,time)
  return false
 }
 if(time>=m.swingReady&&d<=range&&clearPath(bot.x,bot.z,point.x,point.z,open,false,y)){
  stop(bot)
  bot.combo=bite?2:1
  m.swingAt=time+(bite?260:windup)
  m.swingReady=time+every
  m.launchAt=time+160;m.distance=Math.max(0,d-reach*.83);m.progress=0;m.leapt=false
  bot.attack++
 }else if(d>contact*.85){head(bot,point.x,point.z,2,dt,open,time);return false}
 else stop(bot)
 face(bot,dx,dz,dt,25)
 return !!m.swingAt
}
export function thinkCustom(bot, everyone, alive, time, dt, open) {
 const m = bot.mind, def = bot.def, [hx, hz] = bot.spawnAt, {reach, windup, every} = bot.swing
 // within: a monster's room (몬스터 빌딩). It only sees, chases and strolls inside it, on its own floor.
 const y = floorOf(bot), inside = (x, z, py = y) => !bot.within || bot.within(x, z) && Math.abs(py - y) < 2
 const canHunt=p=>!!bot.wildlife||(p.car<0&&p.bus<0)
 if (def.attitude === 'hostile' && !m.chase && time >= m.lookAt) {
  m.lookAt = time + 300
  let best = null, bestDistance = def.sight
  for (const p of everyone) {
   if (p.npc || !alive(p) || !canHunt(p) || Math.abs((p.y ?? 0) - (bot.y ?? 0)) > 2 || !inside(p.x, p.z, p.y ?? 0)) continue
   const d = Math.hypot(p.x - bot.x, p.z - bot.z)
   if (d < bestDistance && clearPath(bot.x, bot.z, p.x, p.z, open, false, y)) {best = p; bestDistance = d}
  }
  if (best) provoke(bot, best, time)
 }
 if(def.attitude==='gentle'){m.chase=null;m.foes?.clear()}
 else pickFoe(bot,alive,Math.max(def.sight*1.5,8),p=>canHunt(p)&&inside(p.x,p.z,p.y??0))
 if (m.chase) {
  const t = m.chase, dx = t.x - bot.x, dz = t.z - bot.z, d = Math.hypot(dx, dz)
  // It gives up when they get away (or it has strayed too far from its spot), and walks back.
  const strayed = Math.hypot(bot.x - hx, bot.z - hz) > def.sight + def.wander + 10
  if (!alive(t) || !canHunt(t) || d > Math.max(def.sight * 1.5, 8) || strayed || !inside(t.x, t.z, t.y ?? 0)) {
   m.swingAt=0
   if(strayed)m.foes?.clear();else m.foes?.delete(t)
   m.chase=null;m.goal=null;m.mode='home';stop(bot);return false
  }
  if(bot.wildlife)return hunt(bot,t,time,dt,open,y)
  if (d > reach * .8) head(bot, t.x, t.z, 2 * (def.chase ?? 1), dt, open, time)
  else {stop(bot); face(bot, dx, dz, dt, 14)}
  if (def.damage > 0 && d < reach && time >= m.swingReady && !m.swingAt && clearPath(bot.x, bot.z, t.x, t.z, open, false, y)) {
   m.swingAt = time + windup; m.swingReady = time + every
   bot.attack++
   return true
  }
  return false
 }
 if (m.talkTo && time < m.until && alive(m.talkTo)) {
  stop(bot); face(bot, m.talkTo.x - bot.x, m.talkTo.z - bot.z, dt, 10); return false
 }
 m.talkTo = null
 if (def.move === 'wander' && def.wander > 0) {
  if (m.mode === 'pause') {stop(bot); if (time >= m.until) {m.mode = 'stroll'; m.goal = null}; return false}
  if (!m.goal) {
   for (let tries = 0; tries < 8 && !m.goal; tries++) {
    const angle = Math.random() * Math.PI * 2, out = Math.sqrt(Math.random()) * def.wander
    const x = hx + Math.sin(angle) * out, z = hz + Math.cos(angle) * out
    if (walkable(x, z, open, false, y) && inside(x, z)) m.goal = {x, z}
   }
   m.goal ??= {x: hx, z: hz}; m.goalAt = time; m.mode = 'stroll'
  }
  if (Math.hypot(m.goal.x - bot.x, m.goal.z - bot.z) < .8 || time - m.goalAt > 15000) {
   m.goal = null; m.mode = 'pause'; m.until = time + random(1500, 5000); stop(bot); return false
  }
  head(bot, m.goal.x, m.goal.z, def.pace, dt, open, time)
  return false
 }
 if (Math.hypot(hx - bot.x, hz - bot.z) > .4) head(bot, hx, hz, def.pace, dt, open, time)
 else {stop(bot); const yaw = def.yaw * Math.PI / 180; face(bot, Math.sin(yaw), Math.cos(yaw), dt, 6)}
 return false
}
