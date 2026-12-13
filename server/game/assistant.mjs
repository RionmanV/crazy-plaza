// 비서봇 on the server (rules in shared/assistant.mjs). The robots are ducks the server plays
// (npc 'assistant') standing at their desks. Each one knows its owner by account (ownerUid,
// never sent to screens) and gets its orders from the E window (command.assistant).
// Every tick, before the cars move, each robot works out what to do:
//  - no owner, or the owner is not in the plaza: walk back to the desk and wait there.
//  - fighting (on 호위, someone hit its owner): run at them and swing. Hitting the robot itself
//    starts no fight (친화 모드).
//  - fetching a car: run to it (hop there when it is far or the way is blocked), get in, drive
//    it to the owner (the car drives itself), then get out next to them.
//  - the hire ran out (one real day): back to the desk, free again.
//  - the owner is in a car: get in too (the wheel if the owner sits elsewhere). At the wheel it
//    parks until the owner picks a spot on the map; when the owner gets out it stops and follows.
//  - 따라와 (follow.mjs): keep a step behind the owner, ride along in cars, the bus and the camper.
//  - 기다려: stand still.
import {assistant} from '../shared/assistant.mjs'
import {shopHome,popOut} from '../shared/botshop.mjs'
import {clearAt} from '../shared/world.mjs'
import {head,stop,face,clearPath,batonReach,batonWindup} from './bots.mjs'
import {createFollower} from './follow.mjs'

const batonEvery=1000
export const assistantMind=()=>({chase:null,beaten:null,beatenAt:0,swingAt:0,swingReady:0,path:[],navX:Infinity,navZ:Infinity,replanAt:0})
export function createAssistants({players,cars,open,addNpc,alive,speak,reply,setGold,hire,fire,ownedCar,carOut,driveTo,seatTaken,mayDrive=()=>true,mayTakeSeat,clock=Date.now}){
 let price=assistant.price
 const bots=assistant.desks.map(([x,z],desk)=>{
  const bot=addNpc('assistant',assistant.name,x,z,assistant.deskYaw)
  Object.assign(bot,{swims:true,desk,ownerUid:null,hiredUntil:0,order:'follow',guard:false,wheel:true,fetching:null,weapon:assistant.weapon,maxHp:assistant.health,hp:assistant.health,mind:assistantMind()})
  return bot
 })
 const ownerOf=bot=>{
  if(!bot.ownerUid)return null
  for(const p of players.values())if(!p.npc&&p.uid===bot.ownerUid&&players.get(p.token)===p)return p
  return null
 }
 const botOf=player=>player.uid?bots.find(b=>b.ownerUid===player.uid)??null:null
 // Riding along and walking behind the owner: the same rules as the AI 오리 (follow.mjs).
 const {follow,leaveCar,board,hopTo}=createFollower({players,cars,open,mayDrive,mayTakeSeat,seatTaken,driveTo,reach:assistant.reach,catchUp:assistant.catchUp})
 const release=bot=>{leaveCar(bot);Object.assign(bot,{ownerUid:null,hiredUntil:0,order:'follow',guard:false,wheel:true,fetching:null});bot.mind.chase=null;bot.mind.swingAt=0}
 function fight(bot,t,time,dt){
  const m=bot.mind,dx=t.x-bot.x,dz=t.z-bot.z,d=Math.hypot(dx,dz)
  if(d>batonReach*.8)head(bot,t.x,t.z,2,dt,open,time)
  else{stop(bot);face(bot,dx,dz,dt,14)}
  if(d<batonReach&&time>=m.swingReady&&!m.swingAt&&clearPath(bot.x,bot.z,t.x,t.z,open,true)){
   m.swingAt=time+batonWindup;m.swingReady=time+batonEvery;bot.attack++
  }
 }
 function goHome(bot,time,dt){
  // Back into the 봇 SHOP's case (shared/botshop.mjs): to the front of the glass, then put inside.
  const [x,z]=assistant.desks[bot.desk]
  if(shopHome(bot,x,z,(tx,tz,d)=>head(bot,tx,tz,d>6?2:1,dt,open,time))){stop(bot);face(bot,Math.sin(assistant.deskYaw),Math.cos(assistant.deskYaw),dt,6)}
 }
 function think(bot,time,dt){
  // The day is up: free again (the database forgets the hire by itself).
  if(bot.ownerUid&&bot.hiredUntil&&clock()>=bot.hiredUntil){
   const was=ownerOf(bot);if(was)speak(bot,was,'고용 기간(1일)이 끝났어요. 다시 고용하면 또 도와 드릴게요!')
   const uid=bot.ownerUid;void Promise.resolve().then(()=>fire(uid)).catch(()=>{})
   release(bot)
  }
  const m=bot.mind,owner=ownerOf(bot)
  bot.gas=0;bot.steer=0
  if(bot.respawnAt)return
  // The chase ends when they fall (remembered: 호위 does not go after them again for the hit
  // that started it once they are back), or get well away.
  if(m.chase&&!alive(m.chase)){m.beaten=m.chase;m.beatenAt=time;m.chase=null}
  if(m.chase&&(m.chase===owner||Math.hypot(m.chase.x-bot.x,m.chase.z-bot.z)>assistant.chaseFar))m.chase=null
  // Not hired: the robot stays by the desk.
  if(!owner){if(bot.car>=0||bot.bus>=0)leaveCar(bot);bot.fetching=null;if(m.chase){fight(bot,m.chase,time,dt);return}goHome(bot,time,dt);return}
  // 호위: whoever hit the owner a moment ago.
  if(!m.chase&&bot.guard&&owner.hurtBy&&time-owner.hurtAt<assistant.guardFor&&alive(owner.hurtBy)&&owner.hurtBy!==bot&&
   !(owner.hurtBy===m.beaten&&owner.hurtAt<=m.beatenAt))m.chase=owner.hurtBy
  // Bringing a car: run to it and get in, then it drives itself (driveTo) to the owner.
  if(bot.fetching){
   const f=bot.fetching,car=cars[f.car]
   if(!car||car.gone||time>f.until||bot.car>=0&&bot.car!==f.car){if(f.driving&&car&&!car.gone)driveTo(car,null);bot.fetching=null}
   else if(!f.driving){
    // On foot to the driver's door.
    const d=Math.hypot(car.x-bot.x,car.z-bot.z)
    if(d<3.4&&!seatTaken(car,0)){stop(bot);board(bot,car,0);f.driving=true;f.replanAt=time;speak(bot,owner,'탔어요! 지금 갈게요 🚗');return}
    if(d<3.4&&seatTaken(car,0)){stop(bot);return}
    // Far, or no closer for a while (walls, water): hop next to the car.
    if(d<f.best-1){f.best=d;f.stuckAt=time}
    if(d>140||time-f.stuckAt>7000){if(hopTo(bot,car.x,car.z,car.y??0)){f.best=Infinity;f.stuckAt=time}return}
    head(bot,car.x,car.z,2,dt,open,time);return
   }else{
    const far=Math.hypot(owner.x-car.x,owner.z-car.z)
    if(far<9&&Math.abs(car.speed??0)<.6){driveTo(car,null);leaveCar(bot);bot.fetching=null;bot.order='follow';speak(bot,owner,'차 가져왔어요! 🚗');return}
    if(time>=f.replanAt&&(!car.auto&&far>=9||Math.hypot(owner.x-f.toX,owner.z-f.toZ)>12)){
     f.replanAt=time+2500;f.toX=owner.x;f.toZ=owner.z;driveTo(car,[owner.x,owner.z])
    }
    return
   }
  }
  follow(bot,owner,time,dt,{order:bot.order,wheel:bot.wheel!==false,fight:m.chase?()=>fight(bot,m.chase,time,dt):null})
 }
 return {
  bots,
  isMine:(bot,player)=>!!player.uid&&bot.ownerUid===player.uid,
  ownerOf,botOf,
  setPrice(n){price=n},
  get price(){return price},
  // The owners saved in the database (on start).
  load(list){for(const {desk,uid,until} of list){const bot=bots[desk];if(bot)Object.assign(bot,{ownerUid:uid,hiredUntil:Number(until)||clock()+assistant.hireFor})}},
  // ms of the hire left (0 without an owner).
  leftOf:bot=>bot.ownerUid?Math.max(0,bot.hiredUntil-clock()):0,
  tick(time,dt){for(const bot of bots)think(bot,time,dt)},
  // Once hired, the robot can defend itself (never against its owner).
  // 친화 모드: a 비서봇 never hits back at whoever hits it (hired or not). On 호위 it still goes
  // after whoever hits its owner.
  hurt(){},
  // An order from the E window. Answers in the chat (reply) or as the robot's speech bubble.
  order(player,{id,order,car:carId},time){
   const bot=bots.find(b=>b.id===id)
   if(!bot||typeof order!=='string')return
   const mine=player.uid&&bot.ownerUid===player.uid
   if(order==='hire'){
    if(Math.hypot(bot.x-player.x,bot.z-player.z)>4)return reply(player,'비서봇 가까이에서 고용할 수 있어요.')
    if(bot.ownerUid)return reply(player,mine?'이미 내 비서봇이에요.':'이 비서봇은 이미 주인이 있어요.')
    if(!player.uid||player.guest)return reply(player,'비서봇은 구글 계정으로 로그인해야 고용할 수 있어요.')
    if(botOf(player))return reply(player,'비서봇은 한 사람당 하나만 고용할 수 있어요.')
    if(bot.hiring)return
    bot.hiring=true
    Promise.resolve().then(()=>hire(player.uid,bot.desk,price)).then(result=>{
     if(!result)return reply(player,`골드가 모자라거나 이미 고용됐어요. 고용비는 ${price}G예요.`)
     if(result.gold!=null)setGold(player.uid,result.gold)
     Object.assign(bot,{ownerUid:player.uid,hiredUntil:Number(result.until)||clock()+assistant.hireFor,order:'follow',guard:false,fetching:null});bot.mind.chase=null
     popOut(bot)
     speak(bot,player,`잘 부탁드려요, ${player.name}님! 오늘 하루(24시간) 함께할게요. (${result.price??price}G)`)
    },()=>reply(player,'지금은 고용할 수 없어요. 잠시 후 다시 해 보세요.')).finally(()=>{bot.hiring=false})
    return
   }
   if(!mine)return reply(player,'내 비서봇에게만 시킬 수 있어요.')
   if(order==='follow'){bot.order='follow';speak(bot,player,'네, 따라갈게요!')}
   else if(order==='stay'){bot.order='stay';if(bot.car>=0&&bot.seat!==0)leaveCar(bot);speak(bot,player,'여기서 기다릴게요.')}
   else if(order==='guard'){bot.guard=true;bot.order='follow';speak(bot,player,'호위 모드! 주인님을 때리는 사람은 제가 혼내 줄게요.')}
   else if(order==='wheel'){bot.wheel=true;speak(bot,player,'같이 타면 제가 운전대를 잡을게요! 🚗')}
   else if(order==='nowheel'){bot.wheel=false;speak(bot,player,'운전은 안 하고 옆자리에 앉을게요.')}
   else if(order==='unguard'){bot.guard=false;bot.mind.chase=null;speak(bot,player,'호위 모드를 껐어요.')}
   else if(order==='fire'){
    Promise.resolve().then(()=>fire(player.uid)).then(()=>{
     if(bot.ownerUid!==player.uid)return
     release(bot)
     speak(bot,player,'그동안 고마웠어요. 안녕히 계세요!')
    },()=>reply(player,'지금은 해고할 수 없어요. 잠시 후 다시 해 보세요.'))
   }else if(order==='fetch'){
    if(player.car>=0)return reply(player,'차에서 내린 뒤에 시켜 주세요.')
    // The one already out (wherever it is), or set down on a road a little way off.
    const out=carOut(player,carId),car=out??ownedCar(player,carId,true)
    if(!car)return
    if(bot.car>=0)leaveCar(bot)
    bot.mind.chase=null
    bot.fetching={car:car.id,driving:false,until:time+180000,best:Infinity,stuckAt:time,replanAt:0,toX:player.x,toZ:player.z}
    speak(bot,player,out?'차 있는 데까지 뛰어가서 가져올게요!':'차 꺼내서 가져올게요! 잠시만요.')
   }
  },
 }
}
