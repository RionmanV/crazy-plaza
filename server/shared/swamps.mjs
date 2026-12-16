// 늪 (정글): one wide, winding marsh through the jungle, not separate ponds. Where it lies comes
// from a smooth noise field over the jungle, cut so that about swampShare of the jungle floor is
// swamp and the rest dry ground, in channels and pools that run into each other. Dry clearings
// stay round the 정글 잡화상, the way in, the animals' spots and any path.
// Wading is slow (players walk at swampWalk of their pace) and a car bogs down (never faster than
// swampCarTop), all but the 레토나, built for this. Shared by the server (room, autopilot) and the
// screen (prediction, drawing): the same numbers everywhere.
import {jungleArea,inJungle,hideTrader,jungleAnimals,jungleEntrance} from './jungle.mjs'
import {onPath} from './terrain.mjs'

export const swampWalk=.6,swampCarTop=4.5,swampShare=.4
const hash=(x,z)=>{const s=Math.sin(x*127.1+z*311.7)*43758.5453;return s-Math.floor(s)}
const smooth=t=>t*t*(3-2*t)
function noise(x,z){
 const ix=Math.floor(x),iz=Math.floor(z),fx=smooth(x-ix),fz=smooth(z-iz)
 const a=hash(ix,iz),b=hash(ix+1,iz),c=hash(ix,iz+1),d=hash(ix+1,iz+1)
 return a+(b-a)*fx+(c-a)*fz+(a-b-c+d)*fx*fz
}
// Clearings: [x, z, radius] kept dry, the ground rising out of the marsh towards the middle.
const clearings=[
 ...(hideTrader?[[hideTrader.x,hideTrader.z,30]]:[]),
 [jungleEntrance.x,jungleEntrance.z,45],
 ...jungleAnimals.map(a=>[a.x,a.z,12]),
]
// The raw field: high is wet. Two layers: long winding channels and smaller pools on them.
function field(x,z){
 let n=noise(x/72+31.7,z/72-12.3)*.68+noise(x/26-5.1,z/26+44.2)*.32
 for(const [cx,cz,r] of clearings){
  const d=Math.hypot(x-cx,z-cz)
  if(d<r*1.6)n-=Math.max(0,1-d/(r*1.6))*.6
 }
 // Fade out towards the jungle's edge, so the marsh does not stop dead at it.
 const edge=jungleArea.r-Math.hypot(x-jungleArea.x,z-jungleArea.z)
 if(edge<40)n-=(1-Math.max(0,edge)/40)*.3
 return n
}
// The cut: the level where swampShare of the jungle lies above it.
const level=(()=>{
 const values=[]
 for(let x=jungleArea.x-jungleArea.r;x<=jungleArea.x+jungleArea.r;x+=5)
  for(let z=jungleArea.z-jungleArea.r;z<=jungleArea.z+jungleArea.r;z+=5)
   if(inJungle(x,z))values.push(field(x,z))
 values.sort((a,b)=>a-b)
 return values[Math.floor(values.length*(1-swampShare))]??Infinity
})()
// How much above the cut is fully swamp (the edge is a few metres of mud getting deeper).
const ramp=.035
// The wetness margin (negative: dry). Used for drawing the shore.
export function swampLevel(x,z){
 if(!inJungle(x,z))return -1
 return field(x,z)-level
}
// 0 outside, rising to 1 a few metres in from the edge.
export function swampDepth(x,z){
 const wet=swampLevel(x,z)
 if(wet<=0||onPath(x,z))return 0
 return Math.min(1,wet/ramp)
}
export const inSwamp=(x,z)=>swampDepth(x,z)>0
// A vehicle that is slowed in a swamp (everything on wheels but the 레토나).
export const bogsDown=kind=>kind!=='retona'
// How fast someone on foot goes here (1 on dry ground).
export const swampPace=(x,z)=>1-(1-swampWalk)*swampDepth(x,z)
// The jungle's square, for drawing the marsh on a grid.
export const swampBounds={x0:jungleArea.x-jungleArea.r,z0:jungleArea.z-jungleArea.r,size:jungleArea.r*2}
