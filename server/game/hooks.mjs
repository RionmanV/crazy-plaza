import {pushed} from './falls.mjs'
import {hookRange,hookCooldown} from '../shared/equipment.mjs'
import {moveAcross} from '../shared/world.mjs'
import {flightClear} from '../shared/flight.mjs'

export function createHooks(players,doors,guarded=()=>false){
 const hooks=[]
 let nextId=0
 const valid=(p,time)=>players.get(p.token)===p&&!p.respawnAt&&p.car<0&&!p.waveRide&&p.dodgeEnd<=time
 function fire(source,time){
  source.hookReady=time+hookCooldown
  hooks.push({id:++nextId,source,x:source.x,y:source.y+.82,z:source.z,ux:Math.sin(source.yaw),uz:Math.cos(source.yaw),distance:0,phase:'out',victim:null,until:time+1150})
 }
 function tick(time,dt){
  for(let i=hooks.length-1;i>=0;i--){
   const hook=hooks[i],{source}=hook
   if(time>=hook.until||!valid(source,time)){hooks.splice(i,1);continue}
   if(hook.phase==='out'){
    const remaining=Math.min(hookRange-hook.distance,42*dt)
    const steps=Math.max(1,Math.ceil(remaining/.2)),step=remaining/steps
    for(let j=0;j<steps;j++){
     const x=hook.x+hook.ux*step,z=hook.z+hook.uz*step
     if(!flightClear(x,z,hook.y,doors)){hook.phase='return';break}
     hook.x=x;hook.z=z;hook.distance+=step
     for(const target of players.values()){
      if(target===source||guarded(target,source)||!valid(target,time)||Math.abs(target.y+.72-hook.y)>1||Math.hypot(target.x-x,target.z-z)>1.15)continue
      hook.victim=target;hook.phase='pull'
      if(target.sitting>=0){target.sitting=-1;target.warped++}
      break
     }
     if(hook.victim)break
    }
    if(hook.distance>=hookRange-.001)hook.phase=hook.victim?'pull':'return'
    continue
   }
   const victim=hook.victim
   if(hook.phase==='pull'&&valid(victim,time)&&!guarded(victim,source)&&Math.abs(victim.y-source.y)<1.8){
    const dx=source.x-victim.x,dz=source.z-victim.z,distance=Math.hypot(dx,dz)
    const step=Math.min(30*dt,Math.max(0,distance-1.35))
    if(step>.001){
     const {x,z}=victim
     moveAcross(victim,dx/distance*step,dz/distance*step,doors)
     if(Math.hypot(victim.x-x,victim.z-z)>.001){
      pushed(victim,source,time)
      hook.x=victim.x+dx/distance*.48;hook.y=victim.y+.79;hook.z=victim.z+dz/distance*.48
      continue
     }
    }
   }
   hook.phase='return'
   const dx=source.x-hook.x,dy=source.y+.82-hook.y,dz=source.z-hook.z,length=Math.hypot(dx,dy,dz)
   if(length<.45||length>hookRange*2){hooks.splice(i,1);continue}
   const k=Math.min(1,48*dt/length)
   hook.x+=dx*k;hook.y+=dy*k;hook.z+=dz*k
  }
 }
 function snapshot(){
  return hooks.map(({id,source,x,y,z,phase,victim})=>({
   id,x:source.x,y:source.y+.82,z:source.z,tx:x,ty:y,tz:z,target:phase==='pull'?victim?.id:undefined
  }))
 }
 return {fire,tick,snapshot}
}
