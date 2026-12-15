import {inBlob,blobDepth} from './blob.mjs'
import {sceneryAt,sceneryKey,objectRemoved,storedMapLayout} from './map-layout.mjs'
import {baseGiantTrees,jungleTrees} from './jungle-trees.mjs'

export {baseGiantTrees,jungleTrees}
export const jungleArea={x:-455,z:150,r:262,waves:[[3,13,.5],[5,8,1.7],[9,4,0]]}
export const inJungle=(x,z,margin=0)=>inBlob(jungleArea,x,z,margin)
export const jungleDepth=(x,z)=>blobDepth(jungleArea,x,z)
export const hidePrice=8
export const hideTrader={x:-232,z:140,name:'정글 잡화상'}
export const jungleAnimals=[
 {kind:'tiger',x:-325,z:165},{kind:'leopard',x:-398,z:39},{kind:'leopard',x:-412,z:250},
 {kind:'tiger',x:-540,z:276},{kind:'leopard',x:-567,z:92},{kind:'tiger',x:-613,z:203},
]
export const jungleClues=[
 {x:-335,z:289,text:'이 발자국은 남서쪽으로 이어져요. 그쪽에 호랑이가 쉬어 가는 공터가 있어요.'},
 {x:-505,z:339,text:'나뭇가지에 줄무늬 털이 걸려 있어요. 북서쪽에서 나뭇잎이 흔들립니다.'},
 {x:-620,z:45,text:'돌에 작은 발톱 자국이 남아 있어요. 숲의 동쪽에 표범이 자주 나타납니다.'},
 {x:-477,z:150,text:'이 돌무더기는 길을 잃지 않게 쌓아 둔 표시예요. 잡화상은 숲 동쪽 가장자리에 있어요.'},
 {x:-393,z:212,text:'갈라진 뿌리 사이에 점박이 털이 몇 올 남아 있어요.'},
 {x:-512,z:39,text:'고양잇과 발자국이 여기서 두 갈래로 갈라져요.'},
]
export const giantTrees=baseGiantTrees.flatMap(([x,z,r,h])=>{
 if(objectRemoved(storedMapLayout,'scenery',sceneryKey('tree',x,z)))return []
 const at=sceneryAt('tree',x,z)
 return [[at?.x??x,at?.z??z,r,h]]
})
