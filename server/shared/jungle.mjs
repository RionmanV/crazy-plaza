import {inBlob,blobDepth} from './blob.mjs'
import {sceneryAt,sceneryKey,objectRemoved,storedMapLayout} from './map-layout.mjs'
import {baseGiantTrees,jungleTrees} from './jungle-trees.mjs'

export {baseGiantTrees,jungleTrees}
export const jungleArea={x:-455,z:150,r:262,waves:[[3,13,.5],[5,8,1.7],[9,4,0]]}
export const inJungle=(x,z,margin=0)=>inBlob(jungleArea,x,z,margin)
export const jungleDepth=(x,z)=>blobDepth(jungleArea,x,z)
export const giantTrees=baseGiantTrees.flatMap(([x,z,r,h])=>{
 if(objectRemoved(storedMapLayout,'scenery',sceneryKey('tree',x,z)))return []
 const at=sceneryAt('tree',x,z)
 return [[at?.x??x,at?.z??z,r,h]]
})
