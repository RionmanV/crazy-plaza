import {inBlob,blobDepth} from './blob.mjs'
import {sceneryAt,sceneryKey,objectRemoved,storedMapLayout,wildlifeKinds} from './map-layout.mjs'
import {baseGiantTrees as originalGiantTrees,jungleTrees as originalTrees} from './jungle-trees.mjs'

const shiftX=-240
const translateTrees=trees=>trees.map(([x,z,...size])=>[+(x+shiftX).toFixed(2),z,...size])
export const baseGiantTrees=translateTrees(originalGiantTrees)
export const jungleTrees=translateTrees(originalTrees)
export const jungleArea={x:-455+shiftX,z:150,r:262,waves:[[3,13,.5],[5,8,1.7],[9,4,0]]}
export const inJungle=(x,z,margin=0)=>inBlob(jungleArea,x,z,margin)
export const jungleDepth=(x,z)=>blobDepth(jungleArea,x,z)
export const hidePrice=8
// What the 정글 잡화상 pays for each kind of hide (DB 064 sell_jungle_hides pays the same).
export const hidePrices={tiger:12,leopard:8,bear:18}
export const hideNames={tiger:'호랑이 가죽',leopard:'표범 가죽',bear:'곰 가죽'}
export const jungleEntrance={x:-194+shiftX,z:140}
const trader={id:'trader',x:-218+shiftX,z:140,name:'정글 잡화상'}
const animals=[
 {kind:'tiger',x:-325,z:165},{kind:'leopard',x:-398,z:39},{kind:'leopard',x:-412,z:250},
 {kind:'tiger',x:-540,z:276},{kind:'leopard',x:-567,z:92},{kind:'tiger',x:-613,z:203},
 {kind:'bear',x:-341,z:230},{kind:'bear',x:-586,z:43},
].map((spot,i)=>({...spot,id:`animal-${i+1}`,x:spot.x+shiftX}))
export const baseJungleObjects=[
 {...trader,kind:'hideTrader',label:trader.name},
 ...animals.map(a=>({...a,label:a.kind==='bear'?'곰 출현 지점':a.kind==='tiger'?'호랑이 출현 지점':'표범 출현 지점'})),
]
export function placedJungleFor(layout){
 const resolve=spot=>objectRemoved(layout,'jungle',spot.id)?[]:
  [{...spot,...layout.jungle?.[spot.id]}]
 return {hideTrader:resolve(trader)[0],jungleAnimals:[...animals.flatMap(resolve),...layout.additions.filter(a=>wildlifeKinds.includes(a.kind))]}
}
export const {hideTrader,jungleAnimals}=placedJungleFor(storedMapLayout)
export const giantTrees=baseGiantTrees.flatMap(([x,z,r,h])=>{
 if(objectRemoved(storedMapLayout,'scenery',sceneryKey('tree',x,z)))return []
 const at=sceneryAt('tree',x,z)
 return [[at?.x??x,at?.z??z,r,h]]
})
