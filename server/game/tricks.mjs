import {pushed} from './falls.mjs'
import {clearAt,moveAcross,groundAt,houseAt} from '../shared/world.mjs'
import {flightClear} from '../shared/flight.mjs'
import {havenAt} from '../shared/havens.mjs'
import {weapons} from '../shared/weapons.mjs'
import {skills} from '../shared/skills.mjs'

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const onFoot=p=>!p.respawnAt&&p.car<0&&p.bus<0&&p.sitting<0&&!p.ridingLift&&!p.flying&&!p.swimming&&!p.diving&&p.sliding<0&&!p.jetBall&&!p.waveRide&&!p.dialog
const warp=(p,at)=>{
 Object.assign(p,{x:at.x,y:at.y,z:at.z,vy:0,knockX:0,knockZ:0,dodgeEnd:0,punchAt:0})
 p.warped++
}
function segment(a,b,p){
 const dx=b.x-a.x,dz=b.z-a.z
 const k=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1)))
 return Math.hypot(p.x-a.x-k*dx,p.z-a.z-k*dz)
}

export function createTricks(players,doors,guarded,hurt,reply,phone){
 const effects=new Set()
 let serial=0
 const active=p=>players.get(p.token)===p&&!p.respawnAt
 const free=(p,time)=>active(p)&&onFoot(p)&&!p.npc&&!(p.frozenUntil>time)&&p.dodgeEnd<=time&&
  Math.abs(groundAt(p.x,p.z,p.y+.1,doors)-p.y)<.2
 function line(p,dx,dz,range){
  const len=Math.hypot(dx,dz)
  const ux=len>.01?dx/len:Math.sin(p.yaw),uz=len>.01?dz/len:Math.cos(p.yaw)
  let end={x:p.x,z:p.z}
  for(let i=1;i<=Math.ceil(range*5);i++){
   const d=Math.min(i*.2,range),x=p.x+ux*d,z=p.z+uz*d
   if(!flightClear(x,z,p.y+.65,doors)||houseAt(p.x,p.z)!==houseAt(x,z))break
   end={x,z}
  }
  return end
 }
 const visible=(p,q)=>distance(line(p,q.x-p.x,q.z-p.z,distance(p,q)),q)<.1
 const targetable=(p,q,time)=>q!==p&&active(q)&&q.car<0&&q.bus<0&&!q.ridingLift&&q.dodgeEnd<=time&&
  Math.abs(q.y-p.y)<1.7&&!guarded(q,p)
 function hit(p,q,id,damage=weapons[id].damage[0]){
  hurt(q,damage,p)
  q.hit++;q.hitWeapon=id;p.landed++
 }
 function add(p,kind,time,ms,a,b=a){
  const fx={id:++serial,p,kind,start:time,end:time+ms,a:{x:a.x,z:a.z,y:p.y},b:{x:b.x,z:b.z}}
  effects.add(fx)
  return fx
 }
 function attack(p,time,aim){
  const id=p.weapon,stars=p.stars[id]??0
  const range=weapons[id].range+(id==='boomerang'?(stars>=3?4:stars>=1?2:0):
   (id==='brush'&&stars>=1||id==='rod'&&stars>=2)?2:0)
  const end=line(p,aim?aim[0]-p.x:0,aim?aim[2]-p.z:0,range)
  p.attack++
  if(id==='boomerang'){
   const fx=add(p,id,time,1200,p,end)
   fx.returnBonus=stars>=3?8:stars>=2?4:0;fx.point=fx.a;fx.hits=new Set()
  }else if(id==='brush')add(p,id,time,stars>=3?600:stars>=2?700:900,p,end).bonus=stars>=3?5:0
  else{
   const hook=p.rodHook
   if(hook&&effects.has(hook)&&time<hook.end){
    effects.delete(hook);p.rodHook=null
    const q=hook.target
    if(targetable(p,q,time)&&onFoot(q)&&distance(p,q)<=range*1.5&&visible(p,q)){
     if(stars>=3)hit(p,q,id,12)
     moveAcross(q,(p.x-q.x)/2,(p.z-q.z)/2,doors)
     q.knockX=q.knockZ=0;q.warped++;pushed(q,p,time)
    }
    return
   }
   let target
   for(const q of players.values()){
    if(!targetable(p,q,time)||!onFoot(q)||distance(p,q)>range||segment(p,end,q)>.65)continue
    if(!target||distance(p,q)<distance(p,target))target=q
   }
   if(!target){add(p,'miss',time,250,p,end);return}
   hit(p,target,id)
   const fx=add(p,id,time,stars>=1?4000:3000,p,target)
   fx.range=range
   fx.target=target;p.rodHook=fx
  }
 }
 function cast(p,id,at,time){
  if(id==='spring'){
   if(!visible(p,at))return false
   const fx=add(p,id,time,skills.spring.duration,at)
   fx.next=time+1000
   return true
  }
  if(!free(p,time)||havenAt(p.x,p.z))return false
  let q
  for(const t of players.values()){
   if(!targetable(p,t,time)||!free(t,time)||distance(t,at)>skills.swap.radius||distance(t,p)>skills.swap.range||!visible(p,t))continue
   if(!q||distance(t,at)<distance(q,at))q=t
  }
  if(!q)return false
  const old={x:p.x,y:p.y,z:p.z}
  warp(p,q);warp(q,old)
  add(p,'swap',time,420,old,p)
  return true
 }
 function tick(time){
  for(const fx of effects){
   const {kind,p,a,b,end,target}=fx
   if(!active(p)){effects.delete(fx);if(p.rodHook===fx)p.rodHook=null;continue}
   if(kind==='rod'){
    if(!active(target)||p.weapon!=='rod'||!onFoot(p)||!onFoot(target)||distance(p,target)>fx.range*1.5){
     effects.delete(fx);if(p.rodHook===fx)p.rodHook=null;continue
    }
    Object.assign(a,{x:p.x,y:p.y,z:p.z});Object.assign(b,{x:target.x,z:target.z})
   }else if(kind==='boomerang'){
    const back=time>=fx.start+600
    const k=Math.max(0,Math.min(1,(time-fx.start)/600))
    const dest=back?p:b,from=back?b:a,t=back?Math.min(1,(time-fx.start-600)/600):k
    const next={x:from.x+(dest.x-from.x)*t,z:from.z+(dest.z-from.z)*t}
    if(back&&!fx.back){fx.hits.clear();fx.back=true}
    if(distance(next,fx.point)>2.5||!flightClear(next.x,next.z,a.y+.65,doors)){effects.delete(fx);continue}
    for(const q of players.values())if(!fx.hits.has(q)&&targetable(p,q,time)&&segment(fx.point,next,q)<.8){
     fx.hits.add(q);hit(p,q,kind,weapons[kind].damage[0]+(back?fx.returnBonus:0))
    }
    fx.point=next
   }else if(kind==='brush'&&time>=end){
    for(const q of players.values())if(targetable(p,q,time)&&Math.abs(a.y-q.y)<1.7&&segment(a,b,q)<1.15)hit(p,q,kind,weapons[kind].damage[0]+fx.bonus)
    add(p,'ink',time,300,a,b)
   }else if(kind==='spring'&&time>=fx.next){
    fx.next+=1000
    for(const q of players.values())if(!q.npc&&!q.respawnAt&&q.car<0&&Math.abs(a.y-q.y)<1.6&&distance(a,q)<=skills.spring.radius&&houseAt(q.x,q.z)===houseAt(a.x,a.z)){
     q.hp=Math.min(q.maxHp,q.hp+8)
    }
   }
   if(time>=end){effects.delete(fx);if(p.rodHook===fx)p.rodHook=null}
  }
 }
 function bell(p,action,time,tool){
  if(action.do==='ring'){
   if(tool!=='bell'||!free(p,time)||p.bellReady>time)return
   if(typeof action.uid!=='string')return
   const q=phone.friendOnline(p,action.uid)
   if(!q||q.guest||q.bellInvite?.end>time)return reply(p,'지금은 초대할 수 없어요.')
   q.bellInvite={id:++serial,from:p,end:time+20000}
   p.bellReady=time+30000
   reply(q,p.name+' 님이 오리 소환벨을 울렸어요. 휴대폰 친구 탭에서 20초 안에 수락하세요.')
   reply(p,q.name+' 님에게 소환 초대를 보냈어요.')
   return
  }
  const invite=p.bellInvite
  if(!invite||action.id!==invite.id||time>=invite.end)return
  p.bellInvite=null
  const q=invite.from
  if(action.accept!==true||!free(q,time)||!free(p,time)||phone.friendOnline(q,p.uid)!==p)return reply(p,'초대가 취소됐어요.')
  for(let i=0;i<12;i++){
   const x=q.x+1.4*Math.sin(i*Math.PI/6),z=q.z+1.4*Math.cos(i*Math.PI/6),y=groundAt(x,z,q.y+.3,doors)
   if(Math.abs(y-q.y)>.3||!clearAt(x,z,doors,y)||!visible(q,{x,z}))continue
   warp(p,{x,y,z});add(p,'swap',time,500,p);return
  }
  reply(p,'친구 옆에 이동할 공간이 없어요.')
 }
 function snapshot(time){
  return Array.from(effects,({id,kind,a,b,point,end})=>({id,kind,x:a.x,y:a.y,z:a.z,tx:point?.x??b.x,tz:point?.z??b.z,left:Math.max(0,end-time)}))
 }
 return {attack,cast,tick,bell,snapshot}
}
