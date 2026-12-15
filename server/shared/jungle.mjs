import {inBlob,blobDepth} from './blob.mjs'
import {sceneryAt,sceneryKey,objectRemoved,storedMapLayout} from './map-layout.mjs'
import {baseGiantTrees as originalGiantTrees,jungleTrees as originalTrees} from './jungle-trees.mjs'

const shiftX=-240
const translateTrees=trees=>trees.map(([x,z,...size])=>[+(x+shiftX).toFixed(2),z,...size])
export const baseGiantTrees=translateTrees(originalGiantTrees)
export const jungleTrees=translateTrees(originalTrees)
export const jungleArea={x:-455+shiftX,z:150,r:262,waves:[[3,13,.5],[5,8,1.7],[9,4,0]]}
export const inJungle=(x,z,margin=0)=>inBlob(jungleArea,x,z,margin)
export const jungleDepth=(x,z)=>blobDepth(jungleArea,x,z)
export const hidePrice=8
export const jungleEntrance={x:-194+shiftX,z:140}
const trader={id:'trader',x:-218+shiftX,z:140,name:'정글 잡화상'}
const animals=[
 {kind:'tiger',x:-325,z:165},{kind:'leopard',x:-398,z:39},{kind:'leopard',x:-412,z:250},
 {kind:'tiger',x:-540,z:276},{kind:'leopard',x:-567,z:92},{kind:'tiger',x:-613,z:203},
].map((spot,i)=>({...spot,id:`animal-${i+1}`,x:spot.x+shiftX}))
const clues=[
 {x:-335,z:289,kind:'paw',label:'큰 발자국',text:'큰 발자국이 북쪽 공터로 이어져요. 호랑이가 지나는 길이에요.'},
 {x:-505,z:339,kind:'fur',label:'줄무늬 털',text:'줄무늬 털이 북서쪽 가지에 걸려 있어요. 호랑이가 근처를 지나갔어요.'},
 {x:-620,z:45,kind:'scratch',label:'긁힌 나무',text:'북동쪽에서 남쪽으로 흔적이 이어져요. 큰 고양잇과 동물들이 오가는 곳이에요.'},
 {x:-477,z:150,kind:'cairn',label:'돌무더기',text:'돌무더기는 돌아가는 길 표시예요. 잡화상은 정글 동쪽 입구에 있어요.'},
 {x:-393,z:212,kind:'fur',label:'점박이 털',text:'뿌리 사이에 점박이 털이 남았어요. 남서쪽 공터에서 표범이 보이기도 해요.'},
 {x:-512,z:39,kind:'paw',label:'갈라진 발자국',text:'동쪽과 남서쪽으로 발자국이 갈라져요. 두 방향 모두 표범이 다니는 길이에요.'},
].map((clue,i)=>({...clue,id:`clue-${i+1}`,x:clue.x+shiftX}))
export const baseJungleObjects=[
 {...trader,kind:'hideTrader',label:trader.name},
 ...animals.map(a=>({...a,label:a.kind==='tiger'?'호랑이 출현 지점':'표범 출현 지점'})),
 ...clues.map(c=>({...c,kind:'jungleClue'}))
]
export function placedJungleFor(layout){
 const resolve=spot=>objectRemoved(layout,'jungle',spot.id)?[]:
  [{...spot,...layout.jungle?.[spot.id]}]
 return {hideTrader:resolve(trader)[0],jungleAnimals:animals.flatMap(resolve),jungleClues:clues.flatMap(resolve)}
}
export const {hideTrader,jungleAnimals,jungleClues}=placedJungleFor(storedMapLayout)
export const giantTrees=baseGiantTrees.flatMap(([x,z,r,h])=>{
 if(objectRemoved(storedMapLayout,'scenery',sceneryKey('tree',x,z)))return []
 const at=sceneryAt('tree',x,z)
 return [[at?.x??x,at?.z??z,r,h]]
})
