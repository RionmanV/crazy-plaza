import {carSpawns,canReachCar,exitCar,seatNear,driveCar,bumpVehicles,velocityOf,carOverlap,pushFromCars,specOf} from '../shared/cars.mjs'
import {knockProp,restoreProps,propsNear,propSnapshot} from '../shared/props.mjs'
import {randomBytes} from 'node:crypto'
import {performance} from 'node:perf_hooks'
import {spawnPoints,walkSpeed,runSpeed,dodgeTime,dodgeSpeed,dodgeCooldown,jumpSpeed,fall,grounded,moveAcross,walkTerrain,maxHealth,healingPerSecond,doors,doorNear,house,playerRadius,props,houseAt} from '../shared/world.mjs'
import {weapons,startAttack,starterWeapons,windupFor,rangeFor,arcFor} from '../shared/weapons.mjs'
import {skills,castTarget} from '../shared/skills.mjs'
import {springAt,warpAt,warpDestination} from '../shared/terrain.mjs'
import {normalizeAppearance} from '../shared/characters.mjs'

// onEquip(uid, weapon) is called (throttled) when a signed-in or guest player changes weapon,
// so the choice can be saved to their account.
export function createPlaza(now = () => performance.now(), {onEquip} = {}) {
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
   weapon:owned.has(account?.weapon)?account.weapon:'fist',owned,stars:{fist:0,hammer:0,katana:0,...account?.stars},hitWeapon:'fist',uid:account?.uid,savedAt:0,skills:new Set(account?.skills??[]),skillReady:{},casts:0,castSkill:'',castX:0,castZ:0,strikes:[],attack:0,hit:0,landed:0,sequence:-1,moving:false}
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
    player.casts++;player.castSkill=skill;player.castX=at.x;player.castZ=at.z
    player.strikes.push({skill,x:at.x,z:at.z,at:time+rule.delay})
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
  return {cars,doors:open,props:propSnapshot(knocked,time),players:[...players.values()].map(p=>({
   car:p.car,seat:p.seat,id:p.id,name:p.name,appearance:p.appearance,x:p.x,z:p.z,y:p.y,yaw:p.yaw,hp:p.hp,moving:p.moving,running:p.running,
   dodging:p.dodgeEnd>time,dodges:p.dodges,jumps:p.jumps,bounces:p.bounces,warped:p.warped,vy:p.vy,ack:p.sequence,dodgeYaw:Math.atan2(p.dodgeX,p.dodgeZ),
   weapon:p.weapon,combo:p.combo,attack:p.attack,hit:p.hit,hitWeapon:p.hitWeapon,landed:p.landed,
   casts:p.casts,castSkill:p.castSkill,castX:p.castX,castZ:p.castZ,
   cooldown:Math.max(0,(p.dodgeReady-time)/1000),respawn:Math.max(0,(p.respawnAt-time)/1000)
  }))}
 }
 // Toggle the door in reach. A door will not close on someone standing in the doorway.
 function interact(player,time) {
  if(player.car>=0){const exit=exitCar(cars[player.car],open,player.seat);if(exit){Object.assign(player,exit);player.car=-1;player.seat=-1;player.warped++}player.interactReady=time+500;return}
  const car=cars.find(c=>canReachCar(player,c,open) && ![...players.values()].some(p=>p.car===c.id&&p.seat===seatNear(player,c)&&!p.respawnAt))
  if(car&&player.y<.5){player.seat=seatNear(player,car);player.car=car.id;player.x=car.x;player.z=car.z;player.warped++;player.dodgeEnd=0;player.punchAt=0;player.interactReady=time+500;return}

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
    for(const target of players.values()) {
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
