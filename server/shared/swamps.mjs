// 늪 (정글): murky pools scattered through the jungle. Wading through one is slow (players walk at
// swampWalk of their pace) and a car bogs down (never faster than swampCarTop), all but the
// 레토나, built for this. Shared by the server (room, autopilot) and the screen (prediction, drawing).
import {inBlob,blobDepth} from './blob.mjs'
import {jungleArea,inJungle,hideTrader,jungleAnimals,jungleEntrance} from './jungle.mjs'

export const swampWalk=.6,swampCarTop=4.5
// Picked once from a grid over the jungle (the same on every machine): away from the trader,
// the animals' spots and the way in, never overlapping each other.
const hash=(x,z)=>{const s=Math.sin(x*127.1+z*311.7)*43758.5453;return s-Math.floor(s)}
function pick(){
 const out=[],step=46
 for(let gx=jungleArea.x-jungleArea.r;gx<=jungleArea.x+jungleArea.r;gx+=step)
  for(let gz=jungleArea.z-jungleArea.r;gz<=jungleArea.z+jungleArea.r;gz+=step){
   const h=hash(gx,gz)
   if(h>.42)continue
   const x=gx+(hash(gz,gx)-.5)*step*.6,z=gz+(hash(gx+7,gz-3)-.5)*step*.6,r=8+hash(gx-11,gz+5)*8
   if(!inJungle(x,z,-(r+18)))continue
   const far=(p,d)=>!p||Math.hypot(p.x-x,p.z-z)>d+r
   if(!far(hideTrader,24)||!far(jungleEntrance,40)||!jungleAnimals.every(a=>far(a,10)))continue
   if(out.some(s=>Math.hypot(s.x-x,s.z-z)<s.r+r+10))continue
   out.push({x:+x.toFixed(2),z:+z.toFixed(2),r:+r.toFixed(2),waves:[[3,r*.16,h*6],[5,r*.08,h*11]]})
  }
 return out
}
export const swamps=pick()
// 0 outside, rising to 1 a few metres in from the edge.
export function swampDepth(x,z){
 if(!inJungle(x,z))return 0
 let best=0
 for(const s of swamps){
  if(Math.abs(x-s.x)>s.r*1.4||Math.abs(z-s.z)>s.r*1.4||!inBlob(s,x,z))continue
  best=Math.max(best,Math.min(1,blobDepth(s,x,z)/3))
 }
 return best
}
export const inSwamp=(x,z)=>swampDepth(x,z)>0
// A vehicle that is slowed in a swamp (everything on wheels but the 레토나).
export const bogsDown=kind=>kind!=='retona'
// How fast someone on foot goes here (1 on dry ground).
export const swampPace=(x,z)=>1-(1-swampWalk)*swampDepth(x,z)
