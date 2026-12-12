import {storedMapLayout,type Layout} from '../../server/shared/map-layout.mjs'

// World placement runs at module initialization. Seed only this worker's module instance
// before loading it, so a draft never touches the main thread's layout or the disk.
self.onmessage=async({data}:MessageEvent<Layout>)=>{
 try{
  Object.assign(storedMapLayout,data,{river:data.river})
  const {mapScenery}=await import('./MapScenery')
  self.postMessage(mapScenery())
 }catch{
  self.postMessage(null)
 }
}
