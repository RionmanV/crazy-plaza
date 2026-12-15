import {baseMapTrees,baseOutdoorProps,firstJungleTree,outdoorAnchors} from '../../server/shared/world.mjs'
import {baseCityScenery} from '../../server/shared/city.mjs'
import {baseGiantTrees} from '../../server/shared/jungle.mjs'
import {baseBoulders,onBridge} from '../../server/shared/terrain.mjs'
import {storedMapLayout,landmarkAt,sceneryKey,type SceneryKind} from '../../server/shared/map-layout.mjs'
import {hash,meadowPatches,pineAt,treeSeed} from '../world/Meadow'
import {baseBusStops} from '../../server/shared/buses.mjs'

function item(kind:SceneryKind,x:number,z:number,yaw=0,sprite:string=kind,radius?:number){
 const id=sceneryKey(kind,x,z),owner=outdoorAnchors.get(id)
 const anchor=owner?{owner,...landmarkAt(owner)}:undefined
 return {id,kind,x,z,yaw,sprite,radius,anchor,source:'scenery' as const}
}
export function mapScenery(){
 const manualTrees=storedMapLayout.additions.filter(a=>a.kind==='tree').length
 const items=baseMapTrees.map(([x,z],i)=>{
  const sprite=i>=firstJungleTree?(hash(treeSeed(x,z)+.5)<.35?'palm':'broadleaf'):pineAt(x,z)?'pine':'tree'
  return item('tree',x,z,0,sprite)
 }).filter((_,i)=>i<firstJungleTree-manualTrees||i>=firstJungleTree)
 for(const [x,z,r] of baseBoulders){
  const rock=item('boulder',x,z,0,'boulder',r)
  if(!onBridge(x,z,r)||storedMapLayout.scenery[rock.id])items.push(rock)
 }
 for(const {kind,x,z,yaw,style} of baseOutdoorProps)
  items.push(item(kind,x,z,yaw,style==='camp'?'campBench':kind==='lamp'&&style==='park'?'parkLamp':kind))
 for(const {x,z} of baseCityScenery)items.push(item('tree',x,z))
 // 버스 정류장 that are there by default (shared/buses.mjs): moved like a bench.
 for(const {x,z,yaw} of baseBusStops)items.push(item('busStop',x,z,yaw))
 for(const [x,z,r] of baseGiantTrees)items.push(item('tree',x,z,0,'broadleaf',r*3.1))
 const plants=meadowPatches().filter(p=>{
  if(p.kind==='flowers')return true
  if(p.kind==='bush')items.push(item('bush',p.x,p.z,0,'bush',.45+hash(p.i+77)*.35))
  else items.push(item('boulder',p.x,p.z,0,'pebble',.35+hash(p.i)*.4))
  return false
 })
 return {items,plants}
}
export type Scenery=ReturnType<typeof mapScenery>
