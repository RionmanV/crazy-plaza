import {flightClear} from '../shared/flight.mjs'
import {repulsor} from '../shared/repulsor.mjs'
import {weapons,startAttack,rifleMuzzle,bow,bowDraw,magazine,gunSlow,isCompactGun} from '../shared/weapons.mjs'

export function createRepulsors(players,doors,onHit,vehicleTarget=p=>p){
 const bolts=[],impacts=[],shots=[],beams=new Map(),darts=[]
 let nextId=0
 const allowed=(p,time,inCar=false)=>!p.respawnAt&&(inCar||p.car<0)&&p.sitting<0&&!p.waveRide&&!p.jetBall&&p.dodgeEnd<=time
 const muzzle=p=>{
  const ux=Math.sin(p.yaw),uz=Math.cos(p.yaw)
  const y=p.y+.82
  const aim=p.repulsorAim
  const face=aim?Math.atan2(aim[0]-p.x,aim[2]-p.z):p.yaw
  const rightX=Math.cos(p.yaw)*.29,rightZ=-ux*.29
  const reachX=Math.sin(face)*.64+rightX,reachZ=Math.cos(face)*.64+rightZ
  let x=p.x,z=p.z
  for(let t=.2;t<=1.001;t+=.2){
   if(!flightClear(p.x+reachX*t,p.z+reachZ*t,y,doors))break
   x=p.x+reachX*t;z=p.z+reachZ*t
  }
  const dx=(aim?.[0]??p.x+ux*repulsor.bolt.range)-x
  const dy=p.repulsorPitch?(aim?.[1]??y)-y:0,dz=(aim?.[2]??p.z+uz*repulsor.bolt.range)-z
  const length=Math.hypot(dx,dy,dz)
  return length>.08?{x,y,z,ux:dx/length,uy:dy/length,uz:dz/length}:{x,y,z,ux,uy:0,uz}
 }
 function trace(origin,range,source,time,targets,radius=repulsor.radius,positionOf=p=>p){
  const {x,y,z,ux,uy=0,uz}=origin
  let distance=range,blocked=false
  const steps=Math.ceil(range/.16)
  for(let i=1;i<=steps;i++){
   const d=range*i/steps
   const height=y+uy*d
   if(height>=0&&flightClear(x+ux*d,z+uz*d,height,doors))continue
   distance=range*(i-1)/steps;blocked=true;break
  }
  let victim
  for(const p of targets){
   if(p===source||(source.car>=0&&p.car===source.car)||p.respawnAt||p.dodgeEnd>time)continue
   const position=positionOf(p)
   const dx=position.x-x,dz=position.z-z,horizontal=ux*ux+uz*uz
   const projection=dx*ux+dz*uz,c=dx*dx+dz*dz-radius*radius
   const discriminant=projection*projection-horizontal*c
   if(discriminant<0||horizontal<1e-8&&c>0)continue
   const half=Math.sqrt(discriminant)
   const enter=horizontal<1e-8?-Infinity:(projection-half)/horizontal
   const exit=horizontal<1e-8?Infinity:(projection+half)/horizontal
   const bottom=position.y+.03,top=position.y+1.41
   if(!uy&&(y<bottom||y>top))continue
   const lower=uy?(bottom-y)/uy:-Infinity,upper=uy?(top-y)/uy:Infinity
   const hit=Math.max(0,enter,Math.min(lower,upper))
   if(hit>Math.min(exit,Math.max(lower,upper),distance)||(blocked&&hit>=distance))continue
   distance=hit
   victim=p
  }
  return {distance,victim,blocked}
 }
 // 소총 one shot a click; AK-47 (gun 'ak47') one every chain while held, a magazine at a time.
 function rifle(p,time,aim,gun='rifle',secondary=false){
  const compact=isCompactGun(gun)
  if(!allowed(p,time,compact))return
  if(compact){
   // Keep each slot's magazine across equipment changes.
   const slot=secondary?'secondaryMags':'primaryMags'
   const mags=p[slot]??={},rule=magazine(gun,secondary?0:p.stars[gun])
   const mag=mags[gun]??={rounds:rule.rounds,until:0,ready:0}
   if(time<mag.until||time<mag.ready)return
   if(!secondary&&startAttack(p,gun,time)<0)return
   mag.ready=time+weapons[gun].recover
   if(--mag.rounds===0){mag.rounds=rule.rounds;mag.until=time+rule.reload}
  }
  if(gun==='ak47'&&(p.akReloadUntil??0)>time)return
  if(!compact&&startAttack(p,gun,time)<0)return
  p.shieldUntil=0
  p.gunSlowUntil=time+gunSlow.ms
  if(gun==='ak47'){
   const rule=magazine(gun,p.stars.ak47)
   p.akRounds=(p.akRounds??rule.rounds)-1
   if(p.akRounds<=0){p.akRounds=rule.rounds;p.akReloadUntil=time+rule.reload}
  }
  const {x,z}=p,y=p.y+rifleMuzzle.height
  const level=gun==='rifle'?p.stars.rifle??0:0
  const range=weapons[gun].range+(level>=3?6:level>=1?3:0)
  const damage=weapons[gun].damage[0]+(level>=3?3:level>=2?2:0)
  const dx=aim?aim[0]-x:0,dz=aim?aim[2]-z:0,aimDistance=Math.hypot(dx,dz)
  const face=aimDistance>.03?Math.atan2(dx,dz):p.yaw
  const sin=Math.sin(face),cos=Math.cos(face)
  const distanceToTip=Math.min(1,aimDistance>.03?aimDistance*.66/rifleMuzzle.forward:1)
  const side=secondary?-.28:rifleMuzzle.side
  const mx=(sin*rifleMuzzle.forward+cos*side)*distanceToTip
  const mz=(cos*rifleMuzzle.forward-sin*side)*distanceToTip
  const reach=Math.hypot(mx,mz)
  const target=p.npc==='taxi'?vehicleTarget:undefined
  const pre=trace({x,y,z,ux:mx/reach,uz:mz/reach},reach,p,time,players.values(),.54,target)
  const shot=(x,z,tx,tz,impact,ty=y)=>shots.push({id:++nextId,by:p.id,secondary:secondary||undefined,x,y,z,tx,ty,tz,impact,until:time+210})
  if(pre.blocked||pre.victim){
   shot(x,z,x+mx*pre.distance/reach,z+mz*pre.distance/reach,true)
   if(pre.victim)onHit(p,pre.victim,damage,time,gun)
   return
  }
  const sx=x+mx,sz=z+mz
  const bx=aimDistance>.03?aim[0]-sx:sin,bz=aimDistance>.03?aim[2]-sz:cos,len=Math.hypot(bx,bz)
  // In the 3D view (rayPitch) the shot also climbs or drops toward the crosshair; otherwise it flies level.
  const by=p.repulsorPitch&&aim?aim[1]-y:0,flat=aimDistance>.03?Math.hypot(aim[0]-sx,aim[2]-sz):1
  const slope=by/Math.max(.5,flat),norm=Math.hypot(1,slope)
  const ux=bx/len/norm,uz=bz/len/norm,uy=slope/norm
  const {distance,victim,blocked}=trace({x:sx,y,z:sz,ux,uy,uz},range-reach,p,time,players.values(),.54,target)
  shot(sx,sz,sx+ux*distance,sz+uz*distance,blocked||!!victim,y+uy*distance)
  if(victim)onHit(p,victim,damage,time,gun)
 }
 // 활: held = left button down. Drawing starts on the press; letting go once fully drawn looses an
 // arrow toward the aim (level in the top view, up or down too in the 3D view).
 function bowString(p,time,held,aim){
  if(!allowed(p,time)||p.jetBall){p.bowDrawAt=null;return}
  if(held){if(p.bowDrawAt==null&&time>=(p.bowReady??0))p.bowDrawAt=time;return}
  if(p.bowDrawAt==null)return
  const drawn=time-p.bowDrawAt>=bowDraw(p.stars.bow)-bow.slack
  p.bowDrawAt=null
  if(!drawn)return
  p.shieldUntil=0
  p.bowReady=time+bow.recover;p.bowShots=(p.bowShots??0)+1
  const y=p.y+bow.height
  const dx=aim?aim[0]-p.x:0,dz=aim?aim[2]-p.z:0,flat=Math.hypot(dx,dz)
  const face=flat>.03?Math.atan2(dx,dz):p.yaw,ux=Math.sin(face),uz=Math.cos(face)
  const slope=p.repulsorPitch&&aim&&flat>.03?(aim[1]-y)/Math.max(.5,flat):0,norm=Math.hypot(1,slope)
  // Start just in front of the bow, unless a wall is that close.
  const start=trace({x:p.x,y,z:p.z,ux,uz},.55,p,time,[],.5)
  darts.push({tracking:p.stars.bow>=3,id:++nextId,by:p.id,source:p,x:p.x+ux*start.distance,y,z:p.z+uz*start.distance,ux:ux/norm,uy:slope/norm,uz:uz/norm,travelled:0})
 }
 function cooldown(p,time,total){
  p.repulsorReady=time+total;p.repulsorTotal=total
 }
 function fire(p,time){
  if(!allowed(p,time)||beams.has(p)||time<p.repulsorReady)return
  cooldown(p,time,repulsor.bolt.cooldown)
  p.shieldUntil=0
  p.fireFlash=++nextId
  bolts.push({...muzzle(p),by:p.id,id:p.fireFlash,source:p,travelled:0})
 }
 function stop(p,time){
  if(beams.delete(p))cooldown(p,time,repulsor.beam.cooldown)
 }
 function trigger(p,time,down,released){
  if(released&&beams.has(p)){stop(p,time);return}
  if(!allowed(p,time)){p.repulsorPressAt=null;return}
  if((p.stars.repulsor??0)<1){
   p.repulsorPressAt=null
   if(down)fire(p,time)
   return
  }
  if(down&&!beams.has(p)&&time>=p.repulsorReady&&p.repulsorPressAt===null)p.repulsorPressAt=time
  if(released&&p.repulsorPressAt!==null){
   if(time-p.repulsorPressAt<repulsor.holdTime)fire(p,time)
   p.repulsorPressAt=null
  }
 }
 // 반사한 투사체는 남은 거리만 되돌아간다.
 function parry(item,victim,time){
  if(!victim||victim.weapon!=='pan'||!(victim.parryUntil>time)||victim.car>=0||victim.frozenUntil>time)return false
  item.source=victim;item.by=victim.id
  item.ux=-item.ux;item.uz=-item.uz;item.uy=-(item.uy??0)
  return true
 }
 // 3성은 진행 방향 근처의 가장 가까운 대상 쪽으로만 조금씩 휜다.
 function guideArrow(d,targets,time,dt){
  let best=14,goal
  for(const p of targets){
   if(p===d.source||p.respawnAt||p.dodgeEnd>time)continue
   const x=p.x-d.x,y=p.y+.82-d.y,z=p.z-d.z,len=Math.hypot(x,y,z)
   if(len<.1||len>=best||x*d.ux+y*d.uy+z*d.uz<len*.976)continue
   best=len;goal=[x/len,y/len,z/len]
  }
  if(!goal)return
  const k=1-Math.exp(-dt*6)
  const x=d.ux+(goal[0]-d.ux)*k,y=d.uy+(goal[1]-d.uy)*k,z=d.uz+(goal[2]-d.uz)*k
  const n=Math.hypot(x,y,z)
  d.ux=x/n;d.uy=y/n;d.uz=z/n
 }
 function tick(time,dt){
  while(impacts.length&&impacts[0].until<=time)impacts.shift()
  while(shots.length&&shots[0].until<=time)shots.shift()
  const targets=[...players.values()]
  for(const [p] of beams)if(!players.has(p.token))beams.delete(p)
  for(const p of targets){
   const wants=p.weapon==='repulsor'&&(p.stars.repulsor??0)>=1&&p.repulsorHeld&&time-p.seen<300&&allowed(p,time)
   const active=beams.get(p)
   if(!wants){
    p.repulsorPressAt=null
    if(active)stop(p,time)
    continue
   }
   if(!active){
    if(time<p.repulsorReady||p.repulsorPressAt===null||time-p.repulsorPressAt<repulsor.holdTime)continue
    p.shieldUntil=0
    p.repulsorPressAt=null
   }
   const from=muzzle(p),{distance,victim}=trace(from,p.stars.repulsor>=2?15:repulsor.beam.range,p,time,targets)
   let next=active?.next??time+repulsor.beam.interval
   if(time>=next){
    next+=repulsor.beam.interval
    if(victim)onHit(p,victim,p.stars.repulsor>=3?6:repulsor.beam.damage,time)
   }
   beams.set(p,{next,by:p.id,x:from.x,y:from.y,z:from.z,tx:from.x+from.ux*distance,ty:from.y+from.uy*distance,tz:from.z+from.uz*distance})
  }
  for(let i=darts.length-1;i>=0;i--){
   const dart=darts[i],step=Math.min(bow.range-dart.travelled,bow.speed*dt)
   if(dart.tracking)guideArrow(dart,targets,time,dt)
   const {distance,victim,blocked}=trace(dart,step,dart.source,time,targets,bow.radius)
   dart.travelled+=distance;dart.x+=dart.ux*distance;dart.y+=dart.uy*distance;dart.z+=dart.uz*distance
   if(parry(dart,victim,time))continue
   if(victim)onHit(dart.source,victim,weapons.bow.damage[0],time,'bow')
   if(victim||blocked||dart.travelled>=bow.range)darts.splice(i,1)
  }
  for(let i=bolts.length-1;i>=0;i--){
   const bolt=bolts[i],step=Math.min(repulsor.bolt.range-bolt.travelled,repulsor.bolt.speed*dt)
   const {distance,victim,blocked}=trace(bolt,step,bolt.source,time,targets)
   bolt.travelled+=distance;bolt.x+=bolt.ux*distance;bolt.y+=bolt.uy*distance;bolt.z+=bolt.uz*distance
   if(parry(bolt,victim,time))continue
   if(victim)onHit(bolt.source,victim,repulsor.bolt.damage,time)
   if(victim||blocked||bolt.travelled>=repulsor.bolt.range){
    if(victim||blocked)impacts.push({id:bolt.id,x:bolt.x,y:bolt.y,z:bolt.z,until:time+230})
    bolts.splice(i,1)
   }
  }
 }
 function snapshot(time){
  return {
   bolts:bolts.map(({id,by,x,y,z,ux,uy,uz})=>({id,by,x,y,z,ux,uy,uz})),
   beams:[...beams.values()].map(({by,x,y,z,tx,ty,tz})=>({by,x,y,z,tx,ty,tz})),
   impacts:impacts.map(({until,...impact})=>({...impact,left:until-time})),
   shots:shots.map(({until,...shot})=>({...shot,left:until-time})),
   darts:darts.map(({id,by,x,y,z,ux,uy,uz})=>({id,by,x:+x.toFixed(3),y:+y.toFixed(3),z:+z.toFixed(3),ux,uy,uz})),
  }
 }
 return {trigger,rifle,bowString,tick,snapshot,active:p=>beams.has(p)}
}
