import {baseMapTrees,baseOutdoorProps,firstJungleTree,outdoorAnchors} from '../../server/shared/world.mjs'
import {baseCityScenery} from '../../server/shared/city.mjs'
import {baseBoulders,forest,inCircle} from '../../server/shared/terrain.mjs'
import {storedMapLayout,landmarkAt,sceneryKey,type SceneryKind} from '../../server/shared/map-layout.mjs'
import {hash,meadowPatches} from '../world/Meadow'

function item(kind:SceneryKind,x:number,z:number,yaw=0,sprite:string=kind,radius?:number){
 const id=sceneryKey(kind,x,z),owner=outdoorAnchors.get(id)
 const anchor=owner?{owner,...landmarkAt(owner)}:undefined
 return {id,kind,x,z,yaw,sprite,radius,anchor,source:'scenery' as const}
}
export function mapScenery(){
 const manualTrees=storedMapLayout.additions.filter(a=>a.kind==='tree').length
 const items=baseMapTrees.map(([x,z],i)=>{
  const sprite=i>=firstJungleTree?(hash(i+.5)<.35?'palm':'broadleaf'):inCircle(x,z,forest)||i>=26&&i%2===0?'pine':'tree'
  return item('tree',x,z,0,sprite)
 }).filter((_,i)=>i<firstJungleTree-manualTrees||i>=firstJungleTree)
 for(const [x,z,r] of baseBoulders)items.push(item('boulder',x,z,0,'boulder',r))
 for(const {kind,x,z,yaw,style} of baseOutdoorProps)
  items.push(item(kind,x,z,yaw,style==='camp'?'campBench':kind==='lamp'&&style==='park'?'parkLamp':kind))
 for(const {x,z} of baseCityScenery)items.push(item('tree',x,z))
 return {items,plants:meadowPatches()}
}
export type Scenery=ReturnType<typeof mapScenery>
