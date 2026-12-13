// 택시 (shared/taxi.mjs): three robot-driven taxis going round the 광장 순환도로. Each has a mode:
//  cruise  — round the loop (the autopilot following taxiLoop).
//  pickup  — called: driving to the caller (planRoute), then wait there for them to get in.
//  ride    — a passenger in the front seat: waits for a spot picked on the map, drives there
//            with the meter running; arrived, the fare is paid.
//  suspect — the passenger got out on the way: "손님?" The taxi stays; back in, the ride goes on.
//  chase   — they walked off: the taxi comes after them, trying to run them over (rams).
//  shoot   — the rams kept missing: the driver gets out with an AK-47.
//  return  — done (paid, knocked out, or got away): back in and off to the loop again.
// Knocked out while chased, the fare on the meter is taken from their gold.
import {taxiRules,taxiFare,taxiLoop,taxiStarts,nearestOnLoop} from '../shared/taxi.mjs'
import {head,stop,face} from './bots.mjs'
import {exitCar} from '../shared/cars.mjs'
import {createFollower} from './follow.mjs'

export function createTaxis({players,cars,open,addNpc,placeCar,driveTo,follow,stopAuto,autoOf,rifle,say,reply,pay,seatTaken}){
 const {leaveCar,board}=createFollower({players,cars,open,seatTaken,driveTo})
 const taxis=taxiStarts.map((start,k)=>{
  const car=placeCar('taxi',start.x,start.z,start.yaw)
  const driver=addNpc('taxi','택시 기사 '+(k+1),start.x,start.z,start.yaw)
  driver.mind={path:[],replanAt:0,navX:0,navZ:0}
  driver.weapon='fist';driver.gas=0;driver.steer=0
  board(driver,car,0)
  const taxi={car,driver,mode:'cruise',fare:0,meters:0,passenger:null,caller:null,goal:null,until:0,lastX:car.x,lastZ:car.z,rams:0,close:false,said:0}
  view(taxi)
  return taxi
 })
 const byId=id=>{for(const p of players.values())if(p.id===id)return p;return null}
 const angry=t=>t.mode==='suspect'||t.mode==='chase'||t.mode==='shoot'
 // Said out loud (a speech bubble everyone near sees), to whoever it is meant for.
 const talk=(taxi,text,to=null)=>say(text,{from:taxi.driver.name,by:taxi.driver.id,to:to?.id??taxi.passenger??taxi.caller??null,bubble:true})
 function view(t){t.car.taxi={mode:t.mode,fare:t.fare,passenger:t.passenger,caller:t.caller,goal:t.goal,paid:!!t.paid}}
 function set(t,mode,time){t.mode=mode;t.since=time;t.waitWarned=false;if(mode==='suspect')t.approachAt=-Infinity;view(t)}
 // Round the loop from the nearest point, a lap's worth ahead.
 function cruise(t){
  const n=taxiLoop.length,i=nearestOnLoop(t.car.x,t.car.z)
  follow(t.car,Array.from({length:Math.min(n,90)},(_,k)=>taxiLoop[(i+2+k)%n]),taxiRules.cruise)
 }
 const inSeat=(p,car)=>p&&p.car===car.id&&!p.respawnAt
 // Driving somewhere (planRoute), never faster than a taxi in town goes.
 function drive(t,goal,top=15){const ok=driveTo(t.car,goal);const auto=ok&&autoOf(t.car);if(auto)auto.top=top;return ok}
 // Where to stop for someone: the road beside them (its lane, when they are near it), so the
 // taxi pulls up next to them and does not run them over; else wherever they are.
 function kerb(p){
  const [x,z]=taxiLoop[nearestOnLoop(p.x,p.z)]
  return Math.hypot(x-p.x,z-p.z)<40?[x,z]:[p.x,p.z]
 }
 function reset(t,time){
  t.fare=0;t.meters=0;t.passenger=null;t.caller=null;t.goal=null;t.rams=0;t.close=false;t.paid=false;t.paying=null
  if(t.driver.weapon==='ak47')t.driver.weapon='fist'
  set(t,'return',time)
 }
 function retaliate(t,attacker,time,collision=false){
  if(!attacker||attacker.npc||attacker.respawnAt||attacker.car===t.car.id||players.get(attacker.token)!==attacker||t.driver.respawnAt||angry(t))return
  if(t.passenger){
   if(collision&&time>=(t.warningAt??0)){t.warningAt=time+4500;talk(t,'조심 좀 해요! 손님이 타고 있잖아요!',attacker)}
   return
  }
  reset(t,time);stopAuto(t.car);t.passenger=attacker.id
  set(t,'chase',time)
  talk(t,collision?'내 택시를 왜 들이받아! 거기 안 서?':'잠깐, 거기 서!',attacker)
 }
 function ram(car,attacker,time){
  const taxi=taxis.find(t=>t.car===car)
  if(taxi)retaliate(taxi,attacker,time,true)
 }
 // The phone's 택시 call: the nearest taxi that is free.
 function call(player,time){
  if(player.respawnAt||player.car>=0||player.bus>=0)return reply(player,'걸어 다닐 때만 택시를 부를 수 있어요.')
  if(taxis.some(t=>t.caller===player.id||t.passenger===player.id))return reply(player,'이미 택시를 불렀어요.')
  const free=taxis.filter(t=>(t.mode==='cruise'||t.mode==='return')&&!t.driver.respawnAt&&inSeat(t.driver,t.car))
  if(!free.length)return reply(player,'지금은 빈 택시가 없어요. 잠시 뒤에 다시 걸어 주세요.')
  const t=free.reduce((a,b)=>Math.hypot(a.car.x-player.x,a.car.z-player.z)<=Math.hypot(b.car.x-player.x,b.car.z-player.z)?a:b)
  if(!drive(t,kerb(player)))return reply(player,'택시가 거기까지 갈 길을 못 찾았어요. 큰길 가까이에서 불러 주세요.')
  t.caller=player.id;t.until=time+180000;t.goalAt=time;set(t,'pickup',time)
  talk(t,'안녕하세요, 크레이지 택시입니다. 곧 갈게요!',player)
  reply(player,`🚕 ${t.driver.name}님이 오고 있어요. (${Math.round(Math.hypot(t.car.x-player.x,t.car.z-player.z))}m)`)
 }
 // A spot picked on the map by the passenger (M, right click). true when it was for a taxi.
 function go(player,goal,time){
  const t=taxis.find(t=>t.car.id===player.car)
  if(!t)return false
  if(player.seat===0)return false
  if(goal===null){stopAuto(t.car);t.goal=null;set(t,'ride',time);talk(t,'네, 여기 세울게요.',player);return true}
  if(!Array.isArray(goal)||goal.length!==2||!goal.every(Number.isFinite))return true
  if(Math.hypot(goal[0]-t.car.x,goal[1]-t.car.z)<8){reply(player,'이미 거기 있어요.');return true}
  if(!drive(t,goal,18)){reply(player,'거기까지 가는 길을 못 찾았어요. 다른 곳을 찍어 보세요.');return true}
  t.goal=autoOf(t.car)?.route.at(-1)??goal;set(t,'ride',time)
  talk(t,'출발합니다! 안전벨트 매 주세요.',player)
  return true
 }
 // Paying at the end (or taken when knocked out): their gold, as much as there is.
 function charge(t,player,taken){
  const fare=t.fare
  pay(player,fare,paid=>{
   if(taken)talk(t,paid>0?`요금 ${paid}G 받아 갑니다. 다음부턴 내고 가세요.`:'돈도 없으면서 택시를 타?')
   else if(paid>=fare)talk(t,`${fare}G 결제됐습니다. 안녕히 가세요!`,player)
   else talk(t,paid>0?`${paid}G밖에 없으시네요… 다음엔 꼭 채워 주세요.`:'계정이 없으시니 이번엔 그냥 모셔다 드릴게요.',player)
  })
 }
 function clearSeats(t){
  for(const p of players.values())if(inSeat(p,t.car)&&p.seat>0)leaveCar(p)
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
   talk(t,arrived?'손님, 도착했어요. 이제 내려 주시겠어요?':'손님, 어디로 모실까요? 지도에서 목적지를 골라 주세요.',passenger)
  }
 }
 // The 결제 button: the fare now. Riding, the taxi stops and they may get out; owed after running
 // off, the driver lets it go.
 function payNow(player,time){
  const t=taxis.find(t=>t.passenger===player.id||player.seat>0&&inSeat(player,t.car)&&t.passenger)
  if(!t||!t.fare)return reply(player,'낼 택시 요금이 없어요.')
  if(t.paid)return reply(player,'이미 결제했어요. 내리셔도 돼요.')
  if(t.paying)return reply(player,'요금을 결제하고 있어요.')
  const riding=inSeat(player,t.car)&&player.seat>0&&(t.mode==='ride'||t.mode==='arrived')
  if(!riding&&!(angry(t)&&t.passenger===player.id))return
  const fare=t.fare,passengerId=t.passenger
  const freePassenger=player.id===passengerId&&player.gold==null
  if(!freePassenger&&(Number(player.gold)||0)<fare)return reply(player,'택시 요금을 결제할 골드가 부족해요.')
  const payment={};t.paying=payment
  const finished=paid=>{
   if(t.paying!==payment)return
   t.paying=null
   if(!freePassenger&&paid!==fare)return reply(player,'택시 요금 결제가 완료되지 않았어요.')
   t.paid=true
   const passenger=byId(passengerId)
   talk(t,freePassenger?'이번에는 무료로 모셔다 드렸어요.':passenger===player?`${fare}G 결제됐습니다. 감사합니다!`:`${player.name} 님이 택시 요금 ${fare}G를 대신 결제해 주셨어요.`,passenger??player)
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
  for(const t of taxis){
   const {car,driver}=t
   if(driver.respawnAt){
    if(!t.driverDown){t.driverDown=true;talk(t,'으엑!')}
    if(t.mode!=='return'&&t.mode!=='cruise')reset(t,time)
    continue
   }
   t.driverDown=false
   const attacker=driver.hurtBy
   if(attacker&&!attacker.npc&&!attacker.respawnAt&&(driver.hurtAt??0)>(t.handledHit??-Infinity)){
    t.handledHit=driver.hurtAt
    retaliate(t,attacker,time)
   }
   // Back in the driver's seat (after getting out to shoot, or the respawn).
   if(driver.car!==car.id&&t.mode!=='shoot'){
    if(seatTaken(car,0)){stop(driver);continue}
    if(t.walkBack){
     const door=exitCar(car,open,0)??car
     if(Math.hypot(door.x-driver.x,door.z-driver.z)>1.6){head(driver,door.x,door.z,1.8,dt,open,time);continue}
     t.walkBack=false
    }
    stop(driver);board(driver,car,0)
   }
   // Its own pedals only while chasing (else the autopilot drives, or it stands).
   if(t.mode!=='chase'){driver.gas=0;driver.steer=0}
   const passenger=t.passenger?byId(t.passenger):null
   // The meter: metres driven with the passenger aboard.
   const moved=Math.hypot(car.x-t.lastX,car.z-t.lastZ);t.lastX=car.x;t.lastZ=car.z
   if(passenger&&inSeat(passenger,car)&&(t.mode==='ride')&&moved<5){t.meters+=moved;const fare=taxiFare(t.meters);if(fare!==t.fare){t.fare=fare;view(t)}}
   // Someone in the front seat of a taxi without a passenger: they are now.
   const rider=[...players.values()].find(p=>inSeat(p,car)&&p.seat===1)
   if(rider&&!t.passenger&&(t.mode==='cruise'||t.mode==='pickup'||t.mode==='wait'||t.mode==='return')){
    stopAuto(car);t.passenger=rider.id;t.caller=null;t.fare=taxiFare(0);t.meters=0;t.goal=null;set(t,'ride',time)
    talk(t,'어서 오세요! 어디로 모실까요? (지도 M → 우클릭으로 목적지)',rider)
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
    if(!caller||caller.respawnAt||time>t.until){reset(t,time);continue}
    const d=Math.hypot(caller.x-car.x,caller.z-car.z)
    if(t.mode==='pickup'){
     if((d<taxiRules.board||!autoOf(car)&&d<taxiRules.board*4)&&Math.abs(car.speed??0)<.8){stopAuto(car);t.until=time+taxiRules.wait;set(t,'wait',time);talk(t,'기다려 주셔서 감사해요. 편하게 타세요!',caller)}
     // The caller walked on: plan again to where they are now.
     else if(time-t.goalAt>4000&&!autoOf(car)?.back){t.goalAt=time;const [kx,kz]=kerb(caller);if(Math.hypot(kx-car.x,kz-car.z)>6)drive(t,[kx,kz])}
    }else if(d>taxiRules.board*5){t.goalAt=time;set(t,'pickup',time);drive(t,kerb(caller))}
    continue
   }
   if(t.mode==='ride'){
    if(!passenger||passenger.respawnAt&&!inSeat(passenger,car)){reset(t,time);continue}
    if(!inSeat(passenger,car)){
     stopAuto(car)
     if(t.paid){talk(t,'안녕히 가세요!',passenger);reset(t,time);continue}
     t.sx=car.x;t.sz=car.z;set(t,'suspect',time);talk(t,'손님?',passenger);continue
    }
    // Arrived: the autopilot has stopped by the spot.
    const route=autoOf(car)?.route
    if(route&&t.goal)t.goal=route.at(-1)
    if(t.goal&&!route&&Math.hypot(car.x-t.goal[0],car.z-t.goal[1])<12){set(t,'arrived',time);talk(t,`도착했습니다. ${t.fare}G입니다.`,passenger)}
    else if(!t.goal)waitForRider(t,passenger,time,false)
    continue
   }
   if(t.mode==='arrived'){
    // Waiting for the 결제: out without it is running off; somewhere else picked goes on (a new
    // meter once paid, else the same one running on).
    if(!passenger){reset(t,time);continue}
    if(!inSeat(passenger,car)){
     if(t.paid||passenger.respawnAt){reset(t,time);continue}
     t.sx=car.x;t.sz=car.z;set(t,'suspect',time);talk(t,'손님? 요금 안 내셨어요!',passenger);continue
    }
    if(autoOf(car)){if(t.paid){t.fare=taxiFare(0);t.meters=0;t.paid=false}set(t,'ride',time)}
    else waitForRider(t,passenger,time,true)
    continue
   }
   if(!passenger||!players.has(passenger.token)){talk(t,'…도망갔네.');reset(t,time);continue}
   if(inSeat(passenger,car)&&t.mode!=='shoot'&&t.fare>0){set(t,'ride',time);talk(t,'아 깜짝이야. 어디로 갈까요?',passenger);continue}
   const dx=passenger.x-car.x,dz=passenger.z-car.z,d=t.mode==='suspect'?Math.hypot(passenger.x-(t.sx??car.x),passenger.z-(t.sz??car.z)):Math.hypot(dx,dz)
   // Knocked out while chased: the fare is taken.
   if(passenger.respawnAt){if(t.fare>0)charge(t,passenger,true);reset(t,time);continue}
   if(d>taxiRules.giveUp||time-t.since>taxiRules.chaseFor&&t.mode!=='suspect'){talk(t,'다음에 걸리면 각오해…',passenger);stopAuto(car);reset(t,time);t.walkBack=driver.car!==car.id;continue}
   if(t.mode==='suspect'){
    if(d>taxiRules.chaseAt){set(t,'chase',time);t.rams=0;t.close=false;talk(t,'너 뭐야! 거기 안 서?!')}

    continue
   }
   if(t.mode==='chase'){
    // Straight at them, flat out: a miss is passing close and coming out the other side.
    stopAuto(car)
    const lead=Math.min(1,d/20),tx=passenger.x+(passenger.vx??0)*lead,tz=passenger.z+(passenger.vz??0)*lead
    const diff=Math.atan2(Math.sin(Math.atan2(tx-car.x,tz-car.z)-car.yaw),Math.cos(Math.atan2(tx-car.x,tz-car.z)-car.yaw))
    const stuck=Math.abs(car.speed??0)<1.2&&time-(t.pushAt??0)>600
    if(stuck)t.stuckFor=(t.stuckFor??0)+dt;else t.stuckFor=0
    if(t.stuckFor>1.2){t.backUntil=time+900;t.stuckFor=0;t.pushAt=time}
    if((t.backUntil??0)>time){driver.gas=-1;driver.steer=Math.sign(diff)||1}
    else{driver.gas=Math.abs(diff)>2.2&&d<10?-1:1;driver.steer=Math.max(-1,Math.min(1,-diff*2.6))}
    if(d<5)t.close=true
    // A miss: through them and out the other side, or 8 seconds on without getting them.
    if(t.close&&d>9||time-(t.ramAt??t.since)>8000){t.close=false;t.ramAt=time;t.rams++;if(t.rams<taxiRules.rams)talk(t,['이게 피해?!','가만 안 둬!'][t.rams%2])}
    if(t.rams>=taxiRules.rams||time-t.since>45000){
     driver.gas=0;driver.steer=0
     leaveCar(driver);driver.weapon='ak47';driver.mind.path=[]
     set(t,'shoot',time);talk(t,'좋아, 이걸로 끝내 주지. 🔫')
    }
    continue
   }
   if(t.mode==='shoot'){
    const fx=passenger.x-driver.x,fz=passenger.z-driver.z,fd=Math.hypot(fx,fz)
    if(fd>taxiRules.shootRange*.75)head(driver,passenger.x,passenger.z,2,dt,open,time)
    else{stop(driver);face(driver,fx,fz,dt,14)}
    if(fd<taxiRules.shootRange){
     const aim=[passenger.x,(passenger.y??0)+.6,passenger.z]
     driver.yaw=Math.atan2(fx,fz);driver.repulsorPitch=false
     rifle(driver,time,aim)
    }
   }
  }
 }
 // Leaving the plaza (closing the game) counts as getting away.
 return {tick,call,go,payNow,ram,isTaxi:car=>taxis.some(t=>t.car===car),driverOf:car=>taxis.find(t=>t.car===car)?.driver??null}
}
