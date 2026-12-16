import {gravity,swimmingAt} from '../shared/world.mjs'
import {fallFromFlight} from '../shared/flight.mjs'

// 밀려난 뒤 1초 안에 시작된 추락은 착지까지 마지막으로 민 사람에게 귀속한다.
export function pushed(target,source,time){
 target.pushCredit=source&&source!==target?{source,until:time+1000,warp:target.warped}:null
}

export function resetFall(p){
 p.fallPeak=undefined
 p.pushCredit=null
}

export function fallDamage(height){
 return Math.round(Math.max(0,height-5)*5)
}

export function stepFall(p,dt,doors,dive,umbrella,time,onImpact){
 if(p.fallWarp!==p.warped){
  p.fallPeak=undefined
  p.fallWarp=p.warped
 }
 const credit=p.pushCredit
 if(credit&&(credit.warp!==p.warped||credit.until<time&&p.fallPeak===undefined))p.pushCredit=null
 const y=p.y,vy=p.vy
 fallFromFlight(p,dt,doors,dive,umbrella)
 if(p.bounced||p.swimming||p.vy===0&&p.fallPeak!==undefined&&swimmingAt(p.x,p.y,p.z)){
  resetFall(p)
  return
 }
 if(p.vy<0){
  // 프레임 사이에 지나간 점프 정점도 포함한다.
  const peak=vy>0?y+vy*vy/(2*gravity):y
  p.fallPeak=Math.max(p.fallPeak??peak,peak)
  return
 }
 if(p.vy!==0||p.fallPeak===undefined)return
 const damage=fallDamage(p.fallPeak-p.y)
 const by=p.pushCredit?.source
 resetFall(p)
 if(damage&&!umbrella)onImpact(p,damage,by)
}
