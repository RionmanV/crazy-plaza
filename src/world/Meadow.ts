import {openGround,trees} from '../../server/shared/world.mjs'
import {objectRemoved,sceneryAt,sceneryKey,storedMapLayout} from '../../server/shared/map-layout.mjs'

export const hash=(n:number)=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)}
export const treeSeed=(x:number,z:number)=>Math.floor(hash(x+z*Math.SQRT2)*100000)
export const pineAt=(x:number,z:number)=>Math.hypot(x,z)>48&&treeSeed(x,z)%2===0

export type MeadowPatch={kind:'flowers'|'bush'|'rock';i:number;x:number;z:number}
// Both the 3D stamps and the editor use the same candidates, clearance and tree exclusions.
export function meadowPatches(){
  // Trees by 4 m square, so a spot only looks at the trees around it (not all 5,000).
  const grid=new Map<string,number[][]>(),sq=4
  for(const t of trees){const k=Math.floor(t[0]/sq)+':'+Math.floor(t[1]/sq);let l=grid.get(k);if(!l)grid.set(k,l=[]);l.push(t)}
  const near=(x:number,z:number,r:number)=>{
   for(let i=Math.floor((x-r)/sq);i<=Math.floor((x+r)/sq);i++)for(let j=Math.floor((z-r)/sq);j<=Math.floor((z+r)/sq);j++)
    for(const [tx,tz] of grid.get(i+':'+j)??[])if(Math.abs(x-tx)<r&&Math.abs(z-tz)<r&&Math.hypot(x-tx,z-tz)<r)return true
   return false
  }
  const patches:MeadowPatch[]=[]
  const add=(kind:MeadowPatch['kind'],count:number,xSeed:number,zSeed:number,clear:number,r:number)=>{
   for(let i=0;i<count;i++){
    // Keep existing source coordinates stable for saved edits as the map expands.
    const x=-260+hash(i+xSeed)*560,z=(hash(i+zSeed)*2-1)*837
    const edited=kind!=='flowers'&&sceneryAt(kind==='rock'?'boulder':kind,x,z)
    if(edited||openGround(x,z,clear)&&!near(x,z,r))patches.push({kind,i,x,z})
   }
  }
  add('flowers',2600,0,5000,.3,1.2)
  add('bush',820,9000,14000,.8,2)
  add('rock',500,21000,26000,.6,1.5)
  return patches
}

export function liveMeadowPatches(){
 const patches=meadowPatches().flatMap(p=>{
  if(p.kind==='flowers')return [p]
  const kind=p.kind==='rock'?'boulder':p.kind
  if(objectRemoved(storedMapLayout,'scenery',sceneryKey(kind,p.x,p.z)))return []
  const moved=sceneryAt(kind,p.x,p.z)
  return [moved?{...p,x:moved.x,z:moved.z}:p]
 })
 for(const p of storedMapLayout.additions)if(p.kind==='bush')patches.push({kind:'bush',i:0,x:p.x,z:p.z})
 return patches
}
