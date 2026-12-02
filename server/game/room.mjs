import {carSpawns,canReachCar,exitCar,seatNear,driveCar,bumpVehicles,velocityOf,carOverlap,pushFromCars,specOf,carBlocked,freeSeat} from '../shared/cars.mjs'
import {knockProp,restoreProps,propsNear,propSnapshot} from '../shared/props.mjs'
import {weaponNames,vehicleNames,skillAliases,resolveName,commandWords} from '../shared/names.mjs'
import {randomBytes} from 'node:crypto'
import {performance} from 'node:perf_hooks'
import {clearAt,spawnPoints,walkSpeed,runSpeed,dodgeTime,dodgeSpeed,dodgeCooldown,jumpSpeed,fall,grounded,moveAcross,walkTerrain,maxHealth,healingPerSecond,doors,doorNear,house,playerRadius,props,houseAt} from '../shared/world.mjs'
import {weapons,startAttack,starterWeapons,windupFor,rangeFor,arcFor} from '../shared/weapons.mjs'
import {skills,castTarget} from '../shared/skills.mjs'
import {springAt,warpAt,warpDestination} from '../shared/terrain.mjs'
import {normalizeAppearance} from '../shared/characters.mjs'

// onEquip(uid, weapon) is called (throttled) when a signed-in or guest player changes weapon,
// so the choice can be saved to their account.
// onGrant(kind, uid, value, count) saves an admin's /give (kind 'weapon'), /skill ('skill') or
// /money ('gold') to the account; it returns a promise (for gold: the new balance).
export function createPlaza(now = () => performance.now(), {onEquip, onGrant} = {}) {
 const players = new Map()
 // crashes counts hard hits (crash: how hard the last one was) so clients can play the bang.
 const cars=carSpawns.map((p,id)=>({...p,id,speed:0,vx:0,vz:0,spin:0,crashes:0,crash:0}))
 const crashed=(car,power)=>{car.crashes++;car.crash=Math.round(power*10)/10}
 const capacity = 32
 let nextId = 0, lastTick = now()
 const open = doors.map(()=>0)
 // Knocked-over furniture and trees (id -> state); open.knocked stops them blocking.
 const knocked = new Map()
 open.knocked = new Set()
 // Chat: recent messages with increasing ids. `to` makes one private (replies to commands).
 const chat = []
 let chatId = 0
 const say = (text, {from = '', by = '', to = null, system = false} = {}) => {
  chat.push({id: ++chatId, from, by, text, to, system})
  if (chat.length > 80) chat.shift()
 }
 const reply = (player, text) => say(text, {to: player.id, system: true})
 // Waves rolling across the plaza (the wave skill).
 const waves = []
 // Vehicles an admin summoned; past this many the oldest free one is reused.
 const summonLimit = 8
 let summonOrder = 0
 function spawn(player) {
  const index=(player.number-1)%spawnPoints.length
  const [x,z]=spawnPoints[index]
  Object.assign(player,{car:-1,seat:-1,x,z,y:0,vy:0,hp:maxHealth,healCredit:0,knockX:0,knockZ:0,hitAt:0,respawnAt:0,dodgeEnd:0,punchAt:0,
   attackReady:0,lastAttackAt:-Infinity,combo:0})
 }
 const removeStale = time => {
  for(const [token,player] of players)if(time-player.seen>4500){save(player);players.delete(token)}
 }
 function save(player) {
  if(!player.uid || player.weapon===player.savedWeapon)return
  player.savedWeapon=player.weapon;onEquip?.(player.uid,player.weapon)
 }
 function join(nickname, account, appearance) {
  removeStale(now())
  if(players.size>=capacity)return null
  const token=randomBytes(24).toString('base64url')
  const number=++nextId
  // Weapons this duck may hold: the account's bag, or the starter set without an account.
  const owned=new Set((account?.owned?.length?account.owned:starterWeapons).filter(w=>Object.hasOwn(weapons,w)))
  const player={id:String(number),number,name:nickname || '게스트 '+number,seen:now(),lastInput:-Infinity,
   moveX:0,moveZ:0,running:false,yaw:0,dodgeX:0,dodgeZ:0,dodgeReady:0,dodges:0,jumps:0,bounces:0,warped:0,interactReady:0,
   weapon:owned.has(account?.weapon)?account.weapon:'fist',owned,stars:{fist:0,hammer:0,katana:0,...account?.stars},hitWeapon:'fist',uid:account?.uid,admin:account?.admin===true,grants:0,chatSeen:Math.max(0,chatId-8),chatReady:0,savedAt:0,skills:new Set(account?.skills??[]),skillReady:{},casts:0,castSkill:'',castX:0,castZ:0,strikes:[],attack:0,hit:0,landed:0,sequence:-1,moving:false}
  player.savedWeapon=player.weapon
  player.appearance=normalizeAppearance(appearance)
  spawn(player);players.set(token,player)
  return {token,id:player.id,weapon:player.weapon,stars:player.stars,skills:[...player.skills]}
 }
 function input(token,command) {
  const player=players.get(token),time=now()
  if(!player || time-player.seen>4500)return null
  if(time-player.lastInput<40)return {limited:true}
  if(!command || ![command.x,command.z,command.yaw].every(Number.isFinite) ||
    !Number.isSafeInteger(command.sequence) || command.sequence<=player.sequence)return {invalid:true}
  const x=Math.max(-1,Math.min(1,command.x)),z=Math.max(-1,Math.min(1,command.z))
  const length=Math.max(1,Math.hypot(x,z))
  Object.assign(player,{seen:time,lastInput:time,sequence:command.sequence,moveX:x/length,moveZ:z/length,
   running:command.run===true,
   gas:Number.isFinite(command.gas)?Math.max(-1,Math.min(1,command.gas)):0,
   steer:Number.isFinite(command.steer)?Math.max(-1,Math.min(1,command.steer)):0,yaw:Math.atan2(Math.sin(command.yaw),Math.cos(command.yaw))})
  if(Number.isSafeInteger(command.seen)&&command.seen>player.chatSeen&&command.seen<=chatId)player.chatSeen=command.seen
  if(typeof command.chat==='string')talk(player,command.chat,time)
  // Weapon swaps are ignored mid-swing so a queued hit keeps the weapon it started with.
  if(player.owned.has(command.weapon) && !player.punchAt)player.weapon=command.weapon
  if(!player.respawnAt) {
   if(player.car<0 && command.jump===true && grounded(player,open)){player.jumps++;player.vy=jumpSpeed}
   if(command.interact===true && player.interactReady<=time){player.interactReady=time+250;interact(player,time)}
   // Skill cast: only owned skills, off cooldown, aimed within range (clamped).
   const skill=command.cast
   if(player.car<0 && typeof skill==='string' && player.skills.has(skill) && Object.hasOwn(skills,skill) &&
     Number.isFinite(command.tx) && Number.isFinite(command.tz) && (player.skillReady[skill]??0)<=time+60) {
    const rule=skills[skill],at=castTarget(skill,player.x,player.z,command.tx,command.tz)
    player.skillReady[skill]=time+rule.cooldown
    player.casts++;player.castSkill=skill;player.castX=at.x;player.castZ=at.z;player.castFromX=player.x;player.castFromZ=player.z
    // A wave rolls from the caster toward the aim; other skills strike the aimed spot.
    if(rule.speed){
     const dx=at.x-player.x,dz=at.z-player.z,length=Math.hypot(dx,dz)
     const ux=length>.01?dx/length:Math.sin(player.yaw),uz=length>.01?dz/length:Math.cos(player.yaw)
     waves.push({skill,caster:player,x:player.x,z:player.z,ux,uz,home:houseAt(player.x,player.z),start:time+rule.delay,rolled:0,hit:new Set()})
    }else player.strikes.push({skill,x:at.x,z:at.z,at:time+rule.delay})
   }
   if(player.car<0 && command.dodge===true && player.dodgeReady<=time) {
    const moving=Math.hypot(x,z)>.01
    player.dodgeX=moving?x/length:Math.sin(player.yaw)
    player.dodgeZ=moving?z/length:Math.cos(player.yaw)
    if(moving){const direction=Math.hypot(player.dodgeX,player.dodgeZ);player.dodgeX/=direction;player.dodgeZ/=direction}
    player.dodgeReady=time+dodgeCooldown*1000
    player.dodgeEnd=time+dodgeTime*1000
    player.dodges++
    player.punchAt=0
   } else if(player.car<0 && command.attack===true && player.dodgeEnd<=time && startAttack(player,player.weapon,time,60,player.stars[player.weapon])>=0) {
    player.attack++
    player.punchAt=time+windupFor(player.weapon,player.combo)
    player.punchWeapon=player.weapon
   }
  }
  const news=chat.filter(m=>m.id>player.chatSeen&&(!m.to||m.to===player.id)).slice(-12).map(({id,from,by,text,system})=>({id,from,by,text,system}))
  return {cars,doors:open,props:propSnapshot(knocked,time),chat:news,players:[...players.values()].map(p=>({
   car:p.car,seat:p.seat,id:p.id,name:p.name,appearance:p.appearance,x:p.x,z:p.z,y:p.y,yaw:p.yaw,hp:p.hp,moving:p.moving,running:p.running,
   dodging:p.dodgeEnd>time,dodges:p.dodges,jumps:p.jumps,bounces:p.bounces,warped:p.warped,vy:p.vy,ack:p.sequence,dodgeYaw:Math.atan2(p.dodgeX,p.dodgeZ),
   weapon:p.weapon,combo:p.combo,attack:p.attack,hit:p.hit,hitWeapon:p.hitWeapon,landed:p.landed,
   casts:p.casts,castSkill:p.castSkill,castX:p.castX,castZ:p.castZ,castFromX:p.castFromX??p.x,castFromZ:p.castFromZ??p.z,grants:p.grants,
   cooldown:Math.max(0,(p.dodgeReady-time)/1000),respawn:Math.max(0,(p.respawnAt-time)/1000)
  }))}
 }
 // A chat line. Lines starting with / are commands (admins only).
 function talk(player,text,time){
  const clean=text.replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,120)
  if(!clean||time<player.chatReady)return
  player.chatReady=time+600
  if(clean.startsWith('/'))command(player,clean)
  else say(clean,{from:player.name,by:player.id})
 }
 // A player by name: exact, or ignoring spaces and case ("게스트3"); 나/me is yourself.
 function findPlayer(name,self){
  if(name===undefined)return null
  if(['나','me','@s'].includes(name))return self
  const key=name.replace(/\s/g,'').toLowerCase(),all=[...players.values()]
  return all.find(p=>p.name===name)??all.find(p=>p.name.replace(/\s/g,'').toLowerCase()===key)??null
 }
 const help='명령어: /tp 사람1 사람2 · /give 사람 무기 [개수] · /summon 차|오토바이 · /skill 사람 스킬 · /money 사람 액수 (이름에 띄어쓰기가 있으면 "게스트 3"처럼 따옴표, 나 = 자신)'
 function command(player,text){
  const [word,...args]=commandWords(text),name=word.slice(1).toLowerCase()
  if(!player.admin)return reply(player,'명령어는 관리자만 쓸 수 있어요.')
  const target=findPlayer(args[0],player)
  const missing=who=>reply(player,`'${who??''}' 이름의 플레이어가 광장에 없어요.`)
  if(name==='help'||name==='도움')return reply(player,help)
  if(name==='tp'){
   const [from,to]=args.length>1?[target,findPlayer(args[1],player)]:[player,target]
   if(!from)return missing(args.length>1?args[0]:undefined)
   if(!to)return missing(args.length>1?args[1]:args[0])
   if(from===to)return reply(player,'같은 사람이에요.')
   if(from.car>=0){from.car=-1;from.seat=-1}
   // Beside the other player, on clear ground.
   let spot={x:to.x,z:to.z}
   for(let i=0;i<12;i++){
    const angle=from.number+i*Math.PI/6,x=to.x+Math.sin(angle)*1.3,z=to.z+Math.cos(angle)*1.3
    if(clearAt(x,z,open,0)){spot={x,z};break}
   }
   Object.assign(from,spot,{y:0,vy:0,knockX:0,knockZ:0,dodgeEnd:0,punchAt:0});from.warped++
   if(from!==player)reply(from,`${player.name}님이 ${to.name}님 옆으로 보냈어요.`)
   return reply(player,`${from.name} → ${to.name} 이동했어요.`)
  }
  if(name==='summon'){
   const kind=resolveName(vehicleNames,args[0])
   if(!kind)return reply(player,'소환할 수 있는 것: 차(car), 오토바이(bike), 레토나(retona)')
   return summon(player,kind)
  }
  if(!['give','skill','money'].includes(name))return reply(player,'모르는 명령어예요. '+help)
  if(!target)return missing(args[0])
  if(!target.uid)return reply(player,`${target.name}님은 계정이 없어 저장할 수 없어요.`)
  if(!onGrant)return reply(player,'지금은 저장소가 없어 줄 수 없어요.')
  if(name==='give'){
   const weapon=resolveName(weaponNames,args[1]),count=args[2]===undefined?1:Number(args[2])
   if(!weapon)return reply(player,'줄 수 있는 무기: 주먹(fist), 뿅망치(hammer), 카타나(katana)')
   if(!Number.isInteger(count)||count<1||count>20)return reply(player,'개수는 1~20이에요.')
   return grant(player,target,'weapon',weapon,count,()=>{target.owned.add(weapon)},
    `${target.name}님에게 ${weapons[weapon].name} ${count}개를 줬어요.`,`${weapons[weapon].name} ${count}개를 받았어요!`)
  }
  if(name==='skill'){
   const skill=resolveName(skillAliases,args[1])
   if(!skill||!Object.hasOwn(skills,skill))return reply(player,'스킬 이름: '+Object.entries(skills).map(([id,s])=>`${s.name}(${id})`).join(', '))
   return grant(player,target,'skill',skill,1,()=>{target.skills.add(skill)},
    `${target.name}님에게 ${skills[skill].name} 스킬을 줬어요.`,`${skills[skill].name} 스킬을 받았어요! K에서 장착하세요.`)
  }
  const amount=Number(args[1])
  if(!Number.isSafeInteger(amount)||amount===0||Math.abs(amount)>100_000_000)return reply(player,'액수는 0이 아닌 정수(최대 1억, 빼려면 -)예요.')
  return grant(player,target,'gold',null,amount,()=>{},
   `${target.name}님 골드를 ${amount>0?'+':''}${amount} 했어요.`,`골드 ${amount>0?'+':''}${amount}!`)
 }
 // Save to the account first; the plaza changes only once the database agreed.
 function grant(admin,target,kind,value,count,apply,done,notice){
  Promise.resolve().then(()=>onGrant(kind,target.uid,value,count)).then(result=>{
   apply();target.grants++
   reply(admin,done+(kind==='gold'&&result!==undefined?` (지금 ${result})`:''))
   if(target!==admin)reply(target,notice)
  },()=>reply(admin,'저장에 실패했어요. 잠시 후 다시 해 보세요.'))
 }
 // A vehicle appears just in front of the admin, facing the same way.
 function summon(player,kind){
  const yaw=player.yaw,spec=specOf({kind})
  let spot=null
  for(const distance of [spec.l+1.6,spec.l+3,spec.l+5,spec.l+7]){
   const x=player.x+Math.sin(yaw)*distance,z=player.z+Math.cos(yaw)*distance
   if(!carBlocked({kind},x,z,yaw,open)&&!cars.some(c=>Math.hypot(c.x-x,c.z-z)<specOf(c).l+spec.l)){spot={x,z};break}
  }
  if(!spot)return reply(player,'앞에 자리가 없어요. 넓은 곳에서 다시 해 보세요.')
  const fresh={kind,...spot,yaw,speed:0,vx:0,vz:0,spin:0,summoned:++summonOrder}
  const summoned=cars.filter(c=>c.summoned)
  if(summoned.length>=summonLimit){
   const free=summoned.filter(c=>![...players.values()].some(p=>p.car===c.id)).sort((a,b)=>a.summoned-b.summoned)[0]
   if(!free)return reply(player,'소환한 탈것이 모두 사용 중이에요.')
   Object.assign(free,fresh)
  }else cars.push({...fresh,id:cars.length,crashes:0,crash:0})
  reply(player,`${{bike:'오토바이',retona:'레토나'}[kind]??'차'}를 소환했어요.`)
 }
 // Toggle the door in reach. A door will not close on someone standing in the doorway.
 function interact(player,time) {
  if(player.car>=0){const exit=exitCar(cars[player.car],open,player.seat);if(exit){Object.assign(player,exit);player.car=-1;player.seat=-1;player.warped++}player.interactReady=time+500;return}
  // The closest free seat of a vehicle in reach (the driver's seat drives).
  const taken=c=>new Set([...players.values()].filter(p=>p.car===c.id&&!p.respawnAt).map(p=>p.seat))
  const car=cars.find(c=>canReachCar(player,c,open)&&freeSeat(player,c,taken(c))>=0)
  if(car&&player.y<.5){player.seat=freeSeat(player,car,taken(car));player.car=car.id;player.x=car.x;player.z=car.z;player.warped++;player.dodgeEnd=0;player.punchAt=0;player.interactReady=time+500;return}

  const gate=player.y<.5?warpAt(player.x,player.z):-1
  if(gate>=0){
   const destination=warpDestination(gate)
   Object.assign(player,{...destination,y:0,vy:0,knockX:0,knockZ:0,dodgeEnd:0,punchAt:0})
   player.warped++
   player.interactReady=time+700
   return
  }
  toggleDoor(player)
 }
 function toggleDoor(player) {
  const index=doorNear(player.x,player.z)
  if(index<0)return
  const door=doors[index]
  if(open[index] && [...players.values()].some(p=>!p.respawnAt &&
   Math.hypot(Math.max(0,Math.abs(p.x-door.x)-house.doorHalf),Math.max(0,Math.abs(p.z-door.z)-.1))<playerRadius))return
  open[index]=open[index]?0:1
 }
 function tick() {
  const time=now(),dt=Math.min(.055,Math.max(0,(time-lastTick)/1000))
  lastTick=time;removeStale(time)
  for(const player of players.values())if(time-player.savedAt>1500){player.savedAt=time;save(player)}
  restoreProps(knocked,open,time,[
   ...[...players.values()].filter(p=>!p.respawnAt&&p.car<0),
   ...cars.map(c=>({x:c.x,z:c.z,radius:specOf(c).l}))])
  for(const car of cars){
   const driver=[...players.values()].find(p=>p.car===car.id&&p.seat===0&&!p.respawnAt)
   const live=driver&&time-driver.seen<300
   // Fast enough, a vehicle knocks over the trees it runs into instead of stopping.
   const v=velocityOf(car),speed=Math.hypot(v.x,v.z)
   // It costs a lot of speed: the tree goes down with a crack and the car lurches.
   if(speed>12)for(const [id,,dx,dz] of propsNear(knocked,car.x+v.x*dt,car.z+v.z*dt,specOf(car).l+.4))
    if(dx*v.x+dz*v.z>0&&knockProp(knocked,open,id,v.x,v.z,2,time)){
     car.speed*=.5;car.vx*=.5;car.vz*=.5;car.spin=(car.spin||0)+(id%2?.8:-.8);crashed(car,speed*.7)
    }
   const impact=driveCar(car,live?driver.gas:0,live?driver.steer:0,dt,open,!driver)
   if(impact>4)crashed(car,impact)
  }
  // Vehicles that run into each other crash: shoved apart by mass, skidding and spinning.
  for(const [i,j,power] of bumpVehicles(cars,open)){crashed(cars[i],power);crashed(cars[j],power)}
  for(const car of cars){
   // A vehicle rolling at speed runs players over; slower it just nudges them aside.
   const v=velocityOf(car),speed=Math.hypot(v.x,v.z)
   if(speed<6)continue
   for(const target of players.values()){
    if(target.respawnAt||target.car>=0||target.dodgeEnd>time||target.carHitAt>time||target.y>1.6)continue
    if(!carOverlap(target.x,target.z,car,.25))continue
    const damage=speed>14?25:20
    target.carHitAt=time+1000;target.hp=Math.max(0,target.hp-damage);target.hit++;target.hitWeapon='car'
    const away=Math.atan2(target.x-car.x,target.z-car.z),power=12+speed
    target.knockX=v.x/speed*power+Math.sin(away)*8;target.knockZ=v.z/speed*power+Math.cos(away)*8;target.vy=9
    if(!target.hp){target.respawnAt=time+2200;target.punchAt=0}
   }
  }
  for(const player of players.values()) {
   if(player.respawnAt) {
    player.moving=false
    if(time>=player.respawnAt)spawn(player)
    continue
   }
   if(player.car>=0){const car=cars[player.car];Object.assign(player,{x:car.x,z:car.z,y:0,vy:0,yaw:car.yaw,moving:Math.hypot(velocityOf(car).x,velocityOf(car).z)>.2});continue}
   const oldX=player.x,oldZ=player.z
   if(player.dodgeEnd>time) walkTerrain(player,player.dodgeX*dodgeSpeed*dt,player.dodgeZ*dodgeSpeed*dt,dt,open,true)
   else if(time-player.seen<300) {
    const speed=player.running?runSpeed:walkSpeed
    walkTerrain(player,player.moveX*speed*dt,player.moveZ*speed*dt,dt,open)
   } else walkTerrain(player,0,0,dt,open)
   moveAcross(player,player.knockX*dt,player.knockZ*dt,open)
   pushFromCars(player,cars,open)
   fall(player,dt,open)
   if(player.bounced)player.bounces++
   if(player.y<.4&&springAt(player.x,player.z)&&player.hp<maxHealth){
    player.healCredit+=dt*healingPerSecond
    const healing=Math.floor(player.healCredit)
    player.hp=Math.min(maxHealth,player.hp+healing);player.healCredit-=healing
   }else player.healCredit=0
   player.knockX*=Math.exp(-8*dt);player.knockZ*=Math.exp(-8*dt)
   player.moving=Math.hypot(player.x-oldX,player.z-oldZ)>.001
  }
  // Skills land after their warning delay: everyone in the radius (not the caster, not mid-roll).
  for(const caster of players.values()) {
   while(caster.strikes.length && caster.strikes[0].at<=time) {
    const strike=caster.strikes.shift(),rule=skills[strike.skill]
    // Harmless skills (the firework) only look and sound.
    if(rule.damage||rule.knock)for(const target of players.values()) {
     if(target===caster || target.respawnAt || target.dodgeEnd>time)continue
     const dx=target.x-strike.x,dz=target.z-strike.z,dist=Math.hypot(dx,dz)
     if(dist>rule.radius+playerRadius)continue
     target.hit++
     target.hitWeapon=strike.skill
     target.hp=Math.max(0,target.hp-rule.damage)
     target.knockX=dist>.01?dx/dist*rule.knock:0
     target.knockZ=dist>.01?dz/dist*rule.knock:0
     target.vy=Math.max(target.vy,5)
     if(!target.hp){target.respawnAt=time+2200;target.punchAt=0}
    }
    // Strong enough skills throw furniture away from the blast and fell trees.
    for(const [id,distance,dx,dz] of propsNear(knocked,strike.x,strike.z,rule.radius))
     knockProp(knocked,open,id,distance>.01?dx:1,distance>.01?dz:0,rule.smash??0,time)
   }
  }
  // Waves roll forward and sweep up whoever and whatever is in their path, once each.
  // A wave breaks when it reaches a house wall (or leaves the house it started in).
  for(let i=waves.length-1;i>=0;i--){
   const wave=waves[i],rule=skills[wave.skill]
   if(time<wave.start)continue
   const step=Math.min(rule.speed*dt,rule.range-wave.rolled)
   wave.x+=wave.ux*step;wave.z+=wave.uz*step;wave.rolled+=step
   if(houseAt(wave.x,wave.z)!==wave.home){waves.splice(i,1);continue}
   const inside=(x,z,reach)=>{
    const dx=x-wave.x,dz=z-wave.z,along=dx*wave.ux+dz*wave.uz,side=dx*wave.uz-dz*wave.ux
    return along>-1.4-reach&&along<.8+reach&&Math.abs(side)<rule.radius+reach
   }
   for(const target of players.values()){
    if(target===wave.caster||target.respawnAt||target.car>=0||target.dodgeEnd>time||target.y>2.4||wave.hit.has(target))continue
    if(!inside(target.x,target.z,playerRadius))continue
    wave.hit.add(target);target.hit++;target.hitWeapon=wave.skill
    target.hp=Math.max(0,target.hp-rule.damage)
    target.knockX=wave.ux*rule.knock;target.knockZ=wave.uz*rule.knock;target.vy=Math.max(target.vy,7)
    if(!target.hp){target.respawnAt=time+2200;target.punchAt=0}
   }
   // Vehicles are swept along too, the light ones further.
   for(const car of cars){
    if(wave.hit.has(car)||!inside(car.x,car.z,specOf(car).w))continue
    wave.hit.add(car)
    const shove=rule.speed*1.4/specOf(car).mass,s=Math.sin(car.yaw),c=Math.cos(car.yaw),along=(wave.ux*s+wave.uz*c)*shove
    car.speed=(car.speed||0)+along;car.vx=(car.vx||0)+wave.ux*shove-s*along;car.vz=(car.vz||0)+wave.uz*shove-c*along
    car.spin=(car.spin||0)+(car.id%2?.6:-.6);crashed(car,shove*1.5)
   }
   for(const [id] of propsNear(knocked,wave.x,wave.z,rule.radius+.6))
    if(props[id].house===wave.home)knockProp(knocked,open,id,wave.ux,wave.uz,rule.smash??0,time)
   if(wave.rolled>=rule.range)waves.splice(i,1)
  }
  for(const attacker of players.values()) {
   if(!attacker.punchAt || time<attacker.punchAt || attacker.respawnAt)continue
   attacker.punchAt=0
   const w=weapons[attacker.punchWeapon]||weapons.fist,side=Math.min(attacker.combo,w.damage.length-1)
   for(const target of players.values()) {
    if(target===attacker || target.respawnAt || target.dodgeEnd>time)continue
    const dx=target.x-attacker.x,dz=target.z-attacker.z,dist=Math.hypot(dx,dz)
    if(dist>rangeFor(attacker.punchWeapon,side) || (dist>.01 && (Math.sin(attacker.yaw)*dx+Math.cos(attacker.yaw)*dz)/dist<arcFor(attacker.punchWeapon,side)))continue
    target.hit++
    attacker.landed++
    target.hitWeapon=attacker.punchWeapon
    target.hp=Math.max(0,target.hp-w.damage[side])
    const knock=w.knock[side]
    target.knockX=dist>.01?dx/dist*knock:Math.sin(attacker.yaw)*knock
    target.knockZ=dist>.01?dz/dist*knock:Math.cos(attacker.yaw)*knock
    if(!target.hp){target.respawnAt=time+2200;target.punchAt=0}
   }
   // Scenery in the swing (same room of the same house) is shoved the way it was hit.
   if(w.smash>0){
    const fx=Math.sin(attacker.yaw),fz=Math.cos(attacker.yaw),home=houseAt(attacker.x,attacker.z)
    for(const [id,distance,dx,dz] of propsNear(knocked,attacker.x,attacker.z,rangeFor(attacker.punchWeapon,side))){
     if(props[id].house!==home)continue
     if(distance>.01&&(fx*dx+fz*dz)/distance<arcFor(attacker.punchWeapon,side))continue
     const ax=distance>.01?dx/distance:fx,az=distance>.01?dz/distance:fz
     if(knockProp(knocked,open,id,ax+fx,az+fz,w.smash,time))attacker.landed++
    }
   }
  }
 }
 // _place is a test hook for putting a player somewhere without walking there.
 // An account upgraded a weapon: every duck of that account uses the longer combo from now on.
 function setStars(uid,weapon,stars){for(const p of players.values())if(p.uid===uid)p.stars[weapon]=stars}
 return {join,input,tick,setStars,leave:token=>{const p=players.get(token);if(p)save(p);players.delete(token)},capacity,
  _place:(token,x,z)=>{const p=players.get(token);if(p)Object.assign(p,{x,z})}}
}
