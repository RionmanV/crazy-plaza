// 택시 (shared/taxi.mjs): three robot-driven taxis going round the 광장 순환도로. Each has a mode:
//  cruise  — round the loop (the autopilot following taxiLoop).
//  pickup  — called: driving to the caller (planRoute), then wait there for them to get in.
//  ride    — a passenger in the front seat: waits for a spot picked on the map, drives there
//            with the meter running; arrived, the fare is paid.
//  suspect — the passenger got out on the way: "손님?" The taxi stays; back in, the ride goes on.
//  chase   — they walked off: the taxi comes after them, trying to run them over (rams).
//  shoot   — the rams kept missing: the driver gets out with an AK-47.
//  settle  — a first apology stops the attack while the driver waits for the unpaid fare.
//  return  — done (paid, knocked out, or got away): back in and off to the loop again.
// Knocked out while chased, the fare on the meter is taken from their gold.
import {taxiRules,taxiFare,taxiStarts,nearestOnLoop} from '../shared/taxi.mjs'
import {approachCar,clearPath,head,stop,face} from './bots.mjs'
import {carBlocked,hasCabin,specOf,velocityOf} from '../shared/cars.mjs'
import {garageGround} from '../shared/mansion.mjs'
import {waterDepth} from '../shared/world.mjs'
import {createFollower} from './follow.mjs'
import {taxiLines as L} from './taxi-lines.mjs'

export function createTaxis({players,cars,open,addNpc,placeCar,driveTo,follow,stopAuto,autoOf,rifle,vehicleTarget,say,reply,pay,notify=reply,seatTaken,random=Math.random}){
 const {leaveCar,board}=createFollower({players,cars,open,seatTaken,driveTo})
 const taxis=taxiStarts.map((start,k)=>{
  const car=placeCar('taxi',start.x,start.z,start.yaw)
  const driver=addNpc('taxi','택시 기사 '+(k+1),start.x,start.z,start.yaw)
  driver.mind={path:[],replanAt:0,navX:0,navZ:0}
  driver.weapon='fist';driver.gas=0;driver.steer=0
  board(driver,car,0)
  const taxi={car,driver,loop:start.loop,mode:'cruise',fare:0,meters:0,passenger:null,caller:null,goal:null,until:0,lastX:car.x,lastZ:car.z,rams:0,close:false,said:0}
  view(taxi)
  return taxi
 })
 const byId=id=>{for(const p of players.values())if(p.id===id)return p;return null}
 const beats=[...new Set(taxiStarts.map(start=>start.loop))].map(loop=>{
  const arc=[0]
  loop.forEach(([x,z],i)=>{const [nx,nz]=loop[(i+1)%loop.length];arc.push(arc[i]+Math.hypot(nx-x,nz-z))})
  return {loop,arc,taxis:taxis.filter(t=>t.loop===loop)}
 })
 let nextSpacing=0
 const angry=t=>t.mode==='suspect'||t.mode==='chase'||t.mode==='shoot'
 const pardons=new Map(),pardonKey=p=>p.uid??p.id
 const pardoned=(p,time)=>(pardons.get(pardonKey(p))??0)>time
 // Said out loud (a speech bubble everyone near sees), to whoever it is meant for.
 const talk=(taxi,lines,to=null)=>{
  const text=(Array.isArray(lines)?lines[Math.floor(random()*lines.length)]:lines).replaceAll('${fare}',taxi.fare)
  say(text,{from:taxi.driver.name,by:taxi.driver.id,to:to?.id??taxi.passenger??taxi.caller??null,bubble:true})
 }
 function view(t){t.car.taxi={mode:t.mode,fare:t.fare,passenger:t.passenger,caller:t.caller,goal:t.goal,paid:!!t.paid}}
 function set(t,mode,time){t.mode=mode;t.since=time;t.waitWarned=false;if(mode==='suspect')t.approachAt=-Infinity;view(t)}
 // Round the loop from the nearest point, a lap's worth ahead.
 function cruise(t,top=t.cruiseSpeed??taxiRules.cruise){
  const {loop,car}=t,n=loop.length,i=nearestOnLoop(car.x,car.z,loop)
  follow(car,Array.from({length:Math.min(n,90)},(_,k)=>loop[(i+2+k)%n]),top)
 }
 function spaceTaxis(time){
  if(time<nextSpacing)return
  nextSpacing=time+500
  for(const {loop,arc,taxis:beat} of beats){
   const round=arc.at(-1),ideal=round/beat.length
   const going=beat.filter(t=>t.mode==='cruise'&&inSeat(t.driver,t.car))
    .map(t=>({t,at:arc[nearestOnLoop(t.car.x,t.car.z,loop)]})).sort((a,b)=>a.at-b.at)
   going.forEach(({t,at},i)=>{
    const ahead=going[(i+1)%going.length].at
    const factor=going.length<2?1:Math.max(.4,Math.min(1.45,((ahead-at+round)%round)/ideal))
    t.cruiseSpeed=taxiRules.cruise*factor
    const auto=autoOf(t.car);if(auto?.loop)auto.top=t.cruiseSpeed
   })
  }
 }
 function rescue(t,time,force=false){
  const {car,loop}=t
  if(!force&&t.mode!=='cruise'&&t.mode!=='return'){t.stoppedAt=time;t.checkX=car.x;t.checkZ=car.z;return}
  if(Math.hypot(car.x-(t.checkX??car.x),car.z-(t.checkZ??car.z))>1||t.stoppedAt===undefined){
   t.stoppedAt=time;t.checkX=car.x;t.checkZ=car.z
  }
  if(!force&&time-t.stoppedAt<12000&&waterDepth(car.x,car.z)<.6)return
  if([...players.values()].some(p=>p.car===car.id&&p!==t.driver&&!p.respawnAt))return
  t.stoppedAt=time
  const start=nearestOnLoop(car.x,car.z,loop),n=loop.length
  for(let offset=0;offset<Math.min(20,n);offset++){
   const i=(start+offset)%n,[x,z]=loop[i],[nx,nz]=loop[(i+1)%n],yaw=Math.atan2(nx-x,nz-z)
   if(waterDepth(x,z)>.4||carBlocked(car,x,z,yaw,open)||cars.some(c=>c!==car&&!c.gone&&Math.hypot(c.x-x,c.z-z)<5))continue
   stopAuto(car);Object.assign(car,{x,z,yaw,speed:0,vx:0,vz:0,spin:0,sunk:false,sunkAt:0})
   t.checkX=x;t.checkZ=z;cruise(t);return
  }
 }
 const inSeat=(p,car)=>p&&p.car===car.id&&!p.respawnAt
 // Driving somewhere (planRoute), never faster than a taxi in town goes.
 function drive(t,goal,top=15){const ok=driveTo(t.car,goal);const auto=ok&&autoOf(t.car);if(auto)auto.top=top;return ok}
 // Where to stop for someone: the road beside them (its lane, when they are near it), so the
 // taxi pulls up next to them and does not run them over; else wherever they are.
 function kerb(p){
  let best=[p.x,p.z],distance=40
  for(const loop of new Set(taxiStarts.map(start=>start.loop))){
   const point=loop[nearestOnLoop(p.x,p.z,loop)],d=Math.hypot(point[0]-p.x,point[1]-p.z)
   if(d<distance){best=point;distance=d}
  }
  return best
 }
 function reset(t,time){
  t.fare=0;t.meters=0;t.passenger=null;t.caller=null;t.goal=null;t.rams=0;t.close=false;t.paid=false;t.paying=null
  t.hailed=false;t.misses=0;t.planned=null;t.ramAt=undefined;t.remountAt=undefined;t.farePardoned=false;t.sawCaller=false;t.callerWasNear=false
  t.walkBack=!inSeat(t.driver,t.car)&&!t.driver.respawnAt
  t.walkBackAt=time
  if(t.driver.weapon==='ak47')t.driver.weapon='fist'
  set(t,'return',time)
 }
 function startChase(t,player,time,line){
  stopAuto(t.car);t.passenger=player.id;t.caller=null;t.rams=0;t.close=false;t.ramAt=time
  t.remountAt=undefined
  set(t,'chase',time);talk(t,line,player)
 }
 function fight(t,player,time,line){
  stopAuto(t.car)
  if(t.driver.car===t.car.id)leaveCar(t.driver)
  Object.assign(t.driver,{gas:0,steer:0,weapon:'ak47'})
  t.driver.mind.path=[];t.passenger=player.id;t.caller=null;t.remountAt=undefined
  set(t,'shoot',time);talk(t,line,player)
 }
 function retaliate(t,attacker,time){
  if(!attacker||attacker.npc||attacker.respawnAt||attacker.car===t.car.id||players.get(attacker.token)!==attacker||t.driver.respawnAt)return
  if(angry(t)){
   if(t.passenger===attacker.id&&t.mode!=='shoot')fight(t,attacker,time,L.hit)
   return
  }
  if(t.passenger)return
  reset(t,time)
  fight(t,attacker,time,L.hit)
 }
 function ram(car,attacker,time){
  const t=taxis.find(t=>t.car===car)
  if(!t||!attacker||attacker.npc||attacker.respawnAt||!inSeat(t.driver,car)||angry(t)||t.mode==='flee')return
  if(t.passenger){
   if(time>=(t.warningAt??0)){t.warningAt=time+4500;talk(t,L.bumpWithRider,attacker)}
   return
  }
  if(t.bumper===attacker.id&&time-(t.bumpAt??0)<1000)return
  if(t.bumper!==attacker.id||time-(t.bumpAt??0)>17000)t.bumps=0
  t.bumper=attacker.id;t.bumpAt=time;t.bumps=(t.bumps??0)+1
  if(t.bumps>=3){
   t.bumps=0;reset(t,time);fight(t,attacker,time,L.bumpFight)
  }else talk(t,L.bump,attacker)
 }
 function available(t){
  return (t.mode==='cruise'||t.mode==='return')&&inSeat(t.driver,t.car)
 }
 function alreadyCalling(p){return taxis.some(t=>t.caller===p.id||t.passenger===p.id)}
 function pickup(t,player,time,hailed){
  const point=kerb(player)
  if(!drive(t,point))return false
  t.planned=autoOf(t.car)?.route.at(-1)??point
  t.caller=player.id;t.hailed=hailed;t.misses=0;t.callerWasNear=false;t.until=time+(hailed?60000:180000);t.goalAt=time
  set(t,'pickup',time)
  return true
 }
 function wave(player,time){
  if(player.respawnAt||player.car>=0||player.bus>=0||alreadyCalling(player))return
  let best=null,distance=Infinity
  for(const t of taxis){
   if(!available(t))continue
   const {car}=t,fx=Math.sin(car.yaw),fz=Math.cos(car.yaw),dx=player.x-car.x,dz=player.z-car.z
   const ahead=dx*fx+dz*fz,side=Math.abs(dx*fz-dz*fx),d=Math.hypot(dx,dz)
   if((d<6||ahead>-2&&ahead<taxiRules.hailReach&&side<taxiRules.hailReach/2)&&d<distance){best=t;distance=d}
  }
  if(best&&pickup(best,player,time,true))talk(best,L.hailed,player)
 }
 function sorry(player,time){
  for(const t of taxis){
   if(!angry(t)||t.passenger!==player.id||t.driver.respawnAt||t.paying)continue
   const from=t.mode==='shoot'?t.driver:t.car
   if(Math.hypot(from.x-player.x,from.z-player.z)>taxiRules.sorryReach)continue
   if(t.farePardoned||pardoned(player,time)){talk(t,L.refuse,player);return}
   pardons.set(pardonKey(player),time+taxiRules.pardonFor)
   t.driver.emote='okay';t.driver.emotes=(t.driver.emotes??0)+1
   stopAuto(t.car)
   if(t.fare>0&&!t.paid){
    t.farePardoned=true;t.sx=player.x;t.sz=player.z;t.goal=null;t.remountAt=undefined
    stop(t.driver);Object.assign(t.driver,{gas:0,steer:0,weapon:'fist'})
    t.driver.mind.path=[]
    set(t,'settle',time);talk(t,L.forgiveFare,player)
   }else{
    talk(t,L.forgive,player)
    reset(t,time)
   }
   return
  }
 }
 // The phone's 택시 call: the nearest taxi that is free.
 function call(player,time){
  if(player.respawnAt||player.car>=0||player.bus>=0)return reply(player,'걸어 다닐 때만 택시를 부를 수 있어요.')
  if(alreadyCalling(player))return reply(player,'이미 택시를 불렀어요.')
  if(player.gold!=null&&Number(player.gold)<=taxiRules.minGold)return reply(player,`택시를 부르려면 ${taxiRules.minGold}G보다 많아야 해요.`)
  const free=taxis.filter(available)
  if(!free.length)return reply(player,'지금은 빈 택시가 없어요. 잠시 뒤에 다시 걸어 주세요.')
  const t=free.reduce((a,b)=>Math.hypot(a.car.x-player.x,a.car.z-player.z)<=Math.hypot(b.car.x-player.x,b.car.z-player.z)?a:b)
  if(!pickup(t,player,time,false))return reply(player,'택시가 거기까지 갈 길을 못 찾았어요. 큰길 가까이에서 불러 주세요.')
  talk(t,L.called,player)
  reply(player,`🚕 ${t.driver.name}님이 오고 있어요. (${Math.round(Math.hypot(t.car.x-player.x,t.car.z-player.z))}m)`)
 }
 // A spot picked on the map by the passenger (M, right click). true when it was for a taxi.
 function go(player,goal,time){
  const t=taxis.find(t=>t.car.id===player.car)
  if(!t)return false
  if(player.seat===0)return false
  if(t.mode==='settle')return true
  if(goal===null){stopAuto(t.car);t.goal=null;set(t,'ride',time);talk(t,L.stopHere,player);return true}
  if(!Array.isArray(goal)||goal.length!==2||!goal.every(Number.isFinite))return true
  if(Math.hypot(goal[0]-t.car.x,goal[1]-t.car.z)<8){reply(player,'이미 거기 있어요.');return true}
  if(!drive(t,goal,18)){reply(player,'거기까지 가는 길을 못 찾았어요. 다른 곳을 찍어 보세요.');return true}
  t.goal=autoOf(t.car)?.route.at(-1)??goal;set(t,'ride',time)
  talk(t,L.depart,player)
  return true
 }
 // Paying at the end (or taken when knocked out): their gold, as much as there is.
 function charge(t,player,taken){
  const fare=t.fare
  pay(player,fare,paid=>{
   if(taken)talk(t,paid>0?L.taken.map(s=>s.replaceAll('${fare}',paid)):L.broke)
   else if(paid>=fare)talk(t,L.paid,player)
   else talk(t,paid>0?`${paid}G밖에 없으시네요… 다음엔 꼭 채워 주세요.`:'계정이 없으시니 이번엔 그냥 모셔다 드릴게요.',player)
  })
 }
 function clearSeats(t){
  for(const p of players.values())if(inSeat(p,t.car)&&p.seat>0)leaveCar(p)
 }
 function notifyLeft(player,paid){
  if(paid>0)notify(player,`🚕 먼저 나가서 택시 요금 ${paid}G가 결제되었어요.`)
 }
 function left(player,time){
  for(const t of taxis){
   if(t.caller!==player.id&&t.passenger!==player.id)continue
   if(t.passenger===player.id&&t.fare>0&&!t.paid){
    if(t.paying)t.paying.left=player
    else pay(player,t.fare,paid=>notifyLeft(player,paid))
   }
   stopAuto(t.car);clearSeats(t);reset(t,time)
  }
 }
 function missedPickup(t,caller,time){
  if(t.hailed){talk(t,L.notHailed,caller);stopAuto(t.car);reset(t,time);return}
  if(t.callerWasNear)t.misses++
  t.callerWasNear=false
  if(t.misses>=taxiRules.pickupMisses)return abandonPickup(t,caller,time)
  talk(t,L.missedPickup,caller)
  const point=kerb(caller)
  if(drive(t,point))t.planned=autoOf(t.car)?.route.at(-1)??point
  else t.planned=null
  t.goalAt=time;t.until=time+18000;set(t,'pickup',time)
 }
 function abandonPickup(t,caller,time){
  if(!t.hailed&&t.sawCaller&&!pardoned(caller,time)&&random()<.5){
   return startChase(t,caller,time,L.callerRan)
  }
  talk(t,t.hailed?L.notHailed:L.leftWaiting,caller)
  stopAuto(t.car);reset(t,time)
 }
 // Knocked out: every grudge is gone (pardons used up, bumps, blockers, whoever hit it).
 function forget(t,driver){
  for(const p of players.values())pardons.delete(pardonKey(p))
  t.bumps=0;t.bumper=null;t.blocker=null;t.warningAt=0;t.fleeFrom=null;t.farePardoned=false
  driver.hurtBy=null;t.handledHit=driver.hurtAt??0
 }
 const wet=(x,z)=>waterDepth(x,z)>.6
 // In the water (the taxi, or the driver out of it) a few seconds: both back on the road.
 function soak(t,time){
  const {car,driver}=t
  const out=driver.car!==car.id,soaked=car.sunk||wet(car.x,car.z)||out&&wet(driver.x,driver.z)
  if(!soaked){t.wetAt=undefined;return false}
  if(t.wetAt===undefined)t.wetAt=time
  if(time-t.wetAt<3500)return false
  t.wetAt=undefined
  clearSeats(t)
  if(car.sunk||wet(car.x,car.z))rescue(t,time,true)
  if(out){if(seatTaken(car,0))return false;stop(driver);driver.weapon='fist';board(driver,car,0)}
  if(t.mode!=='flee')reset(t,time)
  t.walkBack=false
  return true
 }
 // Fleeing on foot: away from whoever beat it up.
 function runAway(t,time,dt){
  const {driver}=t,from=byId(t.fleeFrom)
  let dx=driver.x-(from?.x??driver.x-Math.sin(driver.yaw)),dz=driver.z-(from?.z??driver.z-Math.cos(driver.yaw))
  const d=Math.hypot(dx,dz)||1;dx/=d;dz/=d
  // Not into the water: try turning a little either way.
  for(const turn of [0,.5,-.5,1,-1,1.6,-1.6]){
   const c=Math.cos(turn),s=Math.sin(turn),x=driver.x+(dx*c-dz*s)*14,z=driver.z+(dx*s+dz*c)*14
   if(!wet(x,z)){head(driver,x,z,2,dt,open,time);return}
  }
  stop(driver)
 }
 function respawned(driver,time){
  const t=taxis.find(t=>t.driver===driver)
  if(!t)return
  const {car}=t
  stopAuto(car);reset(t,time)
  t.walkBack=false;t.driverDown=false
  if(car.sunk||waterDepth(car.x,car.z)>.6)rescue(t,time,true)
  stop(driver);board(driver,car,0)
 }
 function warnBlocker(t,time){
  const proceeding=['cruise','pickup','return'].includes(t.mode)||t.mode==='ride'&&t.goal
  if(!proceeding){t.blocker=null;return false}
  const speed=t.car.speed??0
  if(speed>5){t.blocker=null;return false}
  const {car}=t,fx=Math.sin(car.yaw),fz=Math.cos(car.yaw)
  const taxi=specOf(car),floor=garageGround(car.x,car.z)
  let who=null,nearest=Infinity
  for(const p of players.values()){
   const other=cars[p.car]
   if(p.npc||p.respawnAt||p.seat!==0||!other||other.gone)continue
   const motion=velocityOf(other)
   if(Math.hypot(motion.x,motion.z)>2)continue
   const dx=other.x-car.x,dz=other.z-car.z,ahead=dx*fx+dz*fz
   const spec=specOf(other),angle=other.yaw-car.yaw
   const width=spec.w*Math.abs(Math.cos(angle))+spec.l*Math.abs(Math.sin(angle))
   if(ahead<=0||ahead>taxi.l+spec.l+5||Math.abs(dx*fz-dz*fx)>taxi.w+width+.35||ahead>=nearest)continue
   if(Math.abs(garageGround(other.x,other.z)-floor)>1.5||!clearPath(car.x,car.z,other.x,other.z,open,false,floor))continue
   who=p;nearest=ahead
  }
  if(!who){if(time-(t.blockSeenAt??0)>2300)t.blocker=null;return false}
  if(who.id!==t.blocker){t.blocker=who.id;t.blockedAt=time;t.blockWarning=0}
  t.blockSeenAt=time
  if(time-t.blockedAt>=13000&&!t.passenger){reset(t,time);fight(t,who,time,L.block3)}
  else if(time-t.blockedAt>=8000&&t.blockWarning<2){t.blockWarning=2;talk(t,L.block2,who)}
  else if(time-t.blockedAt>=3000&&t.blockWarning<1){t.blockWarning=1;talk(t,L.block1,who)}
  return true
 }
 function waitForRider(t,passenger,time,arrived){
  const elapsed=time-t.since
  const warnAfter=arrived?8000:12000,leaveAfter=arrived?20000:25000
  if(t.paying)return
  if(elapsed>=leaveAfter){
   talk(t,arrived?'다음 손님을 모시러 가야 해서 여기서 내려 드릴게요.':'목적지가 정해지지 않아 이번 운행은 여기서 마칠게요.',passenger)
   if(arrived&&!t.paid&&t.fare>0)charge(t,passenger,false)
   clearSeats(t);reset(t,time)
  }else if(elapsed>=warnAfter&&!t.waitWarned){
   t.waitWarned=true
   talk(t,arrived?L.askLeave:L.askGoal,passenger)
  }
 }
 // The 결제 button: the fare now. Riding, the taxi stops and they may get out; owed after running
 // off, the driver lets it go.
 function payNow(player,time){
  const t=taxis.find(t=>t.passenger===player.id||player.seat>0&&inSeat(player,t.car)&&t.passenger)
  if(!t||!t.fare)return reply(player,'낼 택시 요금이 없어요.')
  if(t.paid)return reply(player,'이미 결제했어요. 내리셔도 돼요.')
  if(t.paying)return reply(player,'요금을 결제하고 있어요.')
  const riding=inSeat(player,t.car)&&player.seat>0&&(t.mode==='ride'||t.mode==='arrived'||t.mode==='settle')
  if(!riding&&!((angry(t)||t.mode==='settle')&&t.passenger===player.id))return
  const fare=t.fare,passengerId=t.passenger
  const freePassenger=player.id===passengerId&&player.gold==null
  if(!freePassenger&&(Number(player.gold)||0)<fare)return reply(player,'택시 요금을 결제할 골드가 부족해요.')
  const payment={};t.paying=payment
  const finished=paid=>{
   if(payment.left){notifyLeft(payment.left,paid);return}
   if(t.paying!==payment)return
   t.paying=null
   if(!freePassenger&&paid!==fare)return reply(player,'택시 요금 결제가 완료되지 않았어요.')
   t.paid=true
   const passenger=byId(passengerId)
   talk(t,freePassenger?'이번에는 무료로 모셔다 드렸어요.':passenger===player?L.paid:`${player.name} 님이 택시 요금 ${fare}G를 대신 결제해 주셨어요.`,passenger??player)
   if(passenger!==player)reply(player,`동승한 택시 요금 ${fare}G를 결제했어요.`)
   if(passenger&&inSeat(passenger,t.car)){
    stopAuto(t.car);set(t,'arrived',time)
   }else{
    clearSeats(t);reset(t,time)
   }
  }
  if(freePassenger)finished(0)
  else pay(player,fare,finished)
 }
 function tick(time,dt){
  for(const [key,until] of pardons)if(until<=time)pardons.delete(key)
  spaceTaxis(time)
  for(const t of taxis){
   const {car,driver}=t
   if(driver.respawnAt){
    if(!t.driverDown){t.driverDown=true;stopAuto(car);talk(t,L.down);forget(t,driver)}
    if(t.mode!=='return'&&t.mode!=='cruise')reset(t,time)
    continue
   }
   t.driverDown=false
   if(soak(t,time))continue
   const attacker=driver.hurtBy
   if(attacker&&!attacker.npc&&!attacker.respawnAt&&(driver.hurtAt??0)>(t.handledHit??-Infinity)){
    t.handledHit=driver.hurtAt
    if(t.mode!=='flee'&&driver.hp<=taxiRules.fleeAt){
     talk(t,L.flee,attacker)
     stopAuto(car);reset(t,time);t.fleeFrom=attacker.id;set(t,'flee',time)
    }else if(t.mode!=='flee')retaliate(t,attacker,time)
   }
   // Low on health with the taxi stuck in the water (or already out of it): off on foot.
   if(t.mode==='flee'&&(driver.car!==car.id||car.sunk||wet(car.x,car.z))){
    if(driver.car===car.id)leaveCar(driver)
    if(time-t.since>=taxiRules.fleeFor){reset(t,time);continue}
    runAway(t,time,dt);continue
   }
   // Back in the driver's seat (after getting out to shoot, or the respawn).
   if(driver.car!==car.id&&t.mode!=='shoot'&&t.mode!=='settle'){
    if(seatTaken(car,0)){stop(driver);continue}
    if(t.walkBack){
     if(!approachCar(driver,car,0,open,time,dt)){
      if(time-(t.walkBackAt??time)>12000&&!driver.mind.carApproach?.path.length){
       t.walkBackAt=time;rescue(t,time,true)
      }
      continue
     }
     t.walkBack=false
    }
    stop(driver);board(driver,car,0)
   }
   // Its own pedals only while chasing (else the autopilot drives, or it stands).
   if(t.mode!=='chase'){driver.gas=0;driver.steer=0}
   // Waiting for a car that's blocking the lane is not a stuck taxi to teleport away.
   if(warnBlocker(t,time)&&waterDepth(car.x,car.z)<.6)t.stoppedAt=time
   else rescue(t,time)
   if(t.mode==='flee'){
    if(time-t.since>=taxiRules.fleeFor)reset(t,time)
    else if(!autoOf(car))cruise(t,18)
    continue
   }
   const passenger=t.passenger?byId(t.passenger):null
   // The meter: metres driven with the passenger aboard.
   const moved=Math.hypot(car.x-t.lastX,car.z-t.lastZ);t.lastX=car.x;t.lastZ=car.z
   if(passenger&&inSeat(passenger,car)&&(t.mode==='ride')&&moved<5){t.meters+=moved;const fare=taxiFare(t.meters);if(fare!==t.fare){t.fare=fare;view(t)}}
   // Someone in the front seat of a taxi without a passenger: they are now.
   const riders=[...players.values()].filter(p=>inSeat(p,car)&&p.seat>0)
   const rider=riders.find(p=>p.id===t.caller)??riders.sort((a,b)=>a.seat-b.seat)[0]
   if(rider&&!t.passenger&&(t.mode==='cruise'||t.mode==='pickup'||t.mode==='wait'||t.mode==='return')){
    stopAuto(car);t.passenger=rider.id;t.caller=null;t.fare=taxiFare(0);t.meters=0;t.goal=null;set(t,'ride',time)
    talk(t,L.boarded,rider)
    continue
   }
   if(t.mode==='cruise'||t.mode==='return'){
    if(t.mode==='return'&&time-t.since>1500)set(t,'cruise',time)
    const auto=autoOf(car)
    if(!auto||!auto.loop||auto.i>auto.route.length-12)cruise(t)
    continue
   }
   if(t.mode==='pickup'||t.mode==='wait'){
    const caller=byId(t.caller)
    if(!caller||caller.respawnAt){
     stopAuto(car);reset(t,time);continue
    }
    const d=Math.hypot(caller.x-car.x,caller.z-car.z)
    if(d<taxiRules.board){t.callerWasNear=true;t.sawCaller=true}
    if(time>=t.until){if(t.sawCaller)abandonPickup(t,caller,time);else{stopAuto(car);reset(t,time)}continue}
    if(t.mode==='pickup'){
     const auto=autoOf(car)
     if((d<taxiRules.board||!t.hailed&&!auto&&d<taxiRules.board*2)&&Math.abs(car.speed??0)<.8){
      stopAuto(car);t.until=time+(t.hailed?taxiRules.hailWait:taxiRules.wait);set(t,'wait',time)
      talk(t,L.here,caller)
     }
     // The caller walked on: plan again to where they are now.
     else if(time-t.goalAt>4000&&!auto?.back){
      if(!auto&&t.planned&&Math.hypot(t.planned[0]-car.x,t.planned[1]-car.z)<10&&d>taxiRules.board*2){missedPickup(t,caller,time);continue}
      t.goalAt=time;const point=kerb(caller)
      if(Math.hypot(point[0]-car.x,point[1]-car.z)>6&&drive(t,point))t.planned=autoOf(car)?.route.at(-1)??point
     }
    }else if(d>taxiRules.board+7)missedPickup(t,caller,time)
    continue
   }
   if(t.mode==='ride'){
    if(!passenger||passenger.respawnAt&&!inSeat(passenger,car)){reset(t,time);continue}
    if(!inSeat(passenger,car)){
     stopAuto(car)
     if(t.paid){talk(t,L.goodbye,passenger);reset(t,time);continue}
     t.sx=car.x;t.sz=car.z;set(t,'suspect',time);talk(t,L.suspect,passenger);continue
    }
    // Arrived: the autopilot has stopped by the spot.
    const route=autoOf(car)?.route
    if(route&&t.goal)t.goal=route.at(-1)
    if(t.goal&&!route&&Math.hypot(car.x-t.goal[0],car.z-t.goal[1])<12){
     set(t,'arrived',time)
     talk(t,L.arrived,passenger)
    }
    else if(!t.goal)waitForRider(t,passenger,time,false)
    continue
   }
   if(t.mode==='arrived'){
    // Waiting for the 결제: out without it is running off; somewhere else picked goes on (a new
    // meter once paid, else the same one running on).
    if(!passenger){reset(t,time);continue}
    if(!inSeat(passenger,car)){
     if(t.paid||passenger.respawnAt){reset(t,time);continue}
     t.sx=car.x;t.sz=car.z;set(t,'suspect',time);talk(t,L.unpaid,passenger);continue
    }
    if(autoOf(car)){if(t.paid){t.fare=taxiFare(0);t.meters=0;t.paid=false}set(t,'ride',time)}
    else waitForRider(t,passenger,time,true)
    continue
   }
   if(!passenger||!players.has(passenger.token)){talk(t,L.ranAway);reset(t,time);continue}
   if(t.mode==='settle'){
    stop(driver)
    if(inSeat(driver,car)&&Math.abs(car.speed??0)>.4)driver.gas=-Math.sign(car.speed)
    if(passenger.respawnAt&&!t.paying){charge(t,passenger,true);reset(t,time);continue}
    if(!t.paying&&Math.hypot(passenger.x-t.sx,passenger.z-t.sz)>taxiRules.chaseAt){
     const line=L.settleBroken
     if(inSeat(driver,car))startChase(t,passenger,time,line)
     else fight(t,passenger,time,line)
    }
    continue
   }
   if(inSeat(passenger,car)&&t.mode!=='shoot'&&t.fare>0){set(t,'ride',time);talk(t,L.surprised,passenger);continue}
   const dx=passenger.x-car.x,dz=passenger.z-car.z,d=t.mode==='suspect'?Math.hypot(passenger.x-(t.sx??car.x),passenger.z-(t.sz??car.z)):Math.hypot(dx,dz)
   // Knocked out while chased: the fare is taken.
   if(passenger.respawnAt){if(t.fare>0)charge(t,passenger,true);reset(t,time);continue}
   if(d>taxiRules.giveUp||time-t.since>taxiRules.chaseFor&&t.mode!=='suspect'){talk(t,L.giveUp,passenger);stopAuto(car);reset(t,time);continue}
   if(t.mode==='suspect'){
    if(time-t.since>=1800&&d>taxiRules.chaseAt)startChase(t,passenger,time,L.chase)
    else if(Math.hypot(dx,dz)>taxiRules.board&&time-t.approachAt>3000&&!autoOf(car)){
     t.approachAt=time;drive(t,kerb(passenger),7)
    }
    continue
   }
   if(t.mode==='chase'){
    // Straight at them, flat out: a miss is passing close and coming out the other side. A house
    // (or anything solid) in between: drive round it on a route first, then ram.
    const floor=garageGround(car.x,car.z),side=specOf(car).w*.45,sx=Math.cos(car.yaw)*side,sz=-Math.sin(car.yaw)*side
    const seen=[0,1,-1].every(k=>clearPath(car.x+sx*k,car.z+sz*k,passenger.x+sx*k,passenger.z+sz*k,open,false,floor))
    if(!seen&&d>6){
     driver.gas=0;driver.steer=0;t.close=false
     const end=autoOf(car)?.goal
     if(!autoOf(car)&&time-(t.routeAt??0)>800||end&&time-(t.routeAt??0)>2500&&Math.hypot(end[0]-passenger.x,end[1]-passenger.z)>8){t.routeAt=time;if(!drive(t,[passenger.x,passenger.z],22))drive(t,kerb(passenger),22)}
    }
    const routing=!seen&&d>6&&!!autoOf(car)
    if(!routing){
    stopAuto(car)
    const lead=Math.min(1,d/20),tx=passenger.x+(passenger.vx??0)*lead,tz=passenger.z+(passenger.vz??0)*lead
    const diff=Math.atan2(Math.sin(Math.atan2(tx-car.x,tz-car.z)-car.yaw),Math.cos(Math.atan2(tx-car.x,tz-car.z)-car.yaw))
    const stuck=Math.abs(car.speed??0)<1.2&&time-(t.pushAt??0)>600
    if(stuck)t.stuckFor=(t.stuckFor??0)+dt;else t.stuckFor=0
    if(t.stuckFor>1.2){t.backUntil=time+900;t.stuckFor=0;t.pushAt=time}
    if((t.backUntil??0)>time){driver.gas=-1;driver.steer=Math.sign(diff)||1}
    else{driver.gas=Math.abs(diff)>2.2&&d<10?-1:1;driver.steer=Math.max(-1,Math.min(1,-diff*2.6))}
    }
    if(d<5)t.close=true
    // A miss: through them and out the other side, or 8 seconds on without getting them.
    if(t.close&&d>9||time-(t.ramAt??t.since)>8000){t.close=false;t.ramAt=time;t.rams++;if(t.rams<taxiRules.rams)talk(t,L.miss)}
    if(t.rams>=taxiRules.rams||time-t.since>45000){
     driver.gas=0;driver.steer=0
     leaveCar(driver);driver.weapon='ak47';driver.mind.path=[]
     set(t,'shoot',time);talk(t,L.shoot)
    }
    continue
   }
   if(t.mode==='shoot'){
    const fx=passenger.x-driver.x,fz=passenger.z-driver.z,fd=Math.hypot(fx,fz)
    if(fd>taxiRules.remountAt&&t.remountAt===undefined){t.remountAt=time;talk(t,L.remount,passenger)}
    if(t.remountAt!==undefined){
     if(!approachCar(driver,car,0,open,time,dt)){
      if(time-t.remountAt>=12000)reset(t,time)
      continue
     }
     if(seatTaken(car,0)){stop(driver);continue}
     stop(driver);driver.weapon='fist';board(driver,car,0)
     startChase(t,passenger,time,L.chase);continue
    }
    const other=cars[passenger.car]
    const motion=other&&!other.gone&&!hasCabin(other)?velocityOf(other):null
    if(motion&&Math.hypot(motion.x,motion.z)<1.2){
     if(approachCar(driver,other,passenger.seat,open,time,dt)){leaveCar(passenger);talk(t,L.dragOut,passenger)}
    }else if(fd>taxiRules.shootRange*.75)head(driver,passenger.x,passenger.z,2,dt,open,time)
    else{stop(driver);face(driver,fx,fz,dt,14)}
    if(fd<taxiRules.shootRange){
     const target=vehicleTarget(passenger)
     const aim=[target.x,(target.y??0)+.6,target.z]
     driver.yaw=Math.atan2(target.x-driver.x,target.z-driver.z);driver.repulsorPitch=true
     rifle(driver,time,aim)
    }
   }
  }
 }
 // Leaving the plaza (closing the game) counts as getting away.
 return {tick,call,go,payNow,ram,wave,sorry,left,respawned,isTaxi:car=>taxis.some(t=>t.car===car),driverOf:car=>taxis.find(t=>t.car===car)?.driver??null}
}
