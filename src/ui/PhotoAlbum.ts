// 갤러리: photos from the phone's camera, kept in this browser (IndexedDB), newest first.
// Nothing goes to the server; at most `keep` photos (the oldest go first).
export type Photo={id:number;at:number;blob:Blob;width:number;height:number}
const keep=60
let opening:Promise<IDBDatabase>|null=null
function database(){
 opening??=new Promise((resolve,reject)=>{
  const request=indexedDB.open('crazy-plaza-photos',1)
  request.onupgradeneeded=()=>request.result.createObjectStore('photos',{keyPath:'id',autoIncrement:true})
  request.onsuccess=()=>resolve(request.result)
  request.onerror=()=>{opening=null;reject(request.error)}
 })
 return opening
}
async function run<R>(mode:IDBTransactionMode,work:(store:IDBObjectStore)=>IDBRequest<R>){
 const db=await database()
 return new Promise<R>((resolve,reject)=>{
  const request=work(db.transaction('photos',mode).objectStore('photos'))
  request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)
 })
}
export async function listPhotos():Promise<Photo[]>{
 return (await run('readonly',s=>s.getAll() as IDBRequest<Photo[]>)).sort((a,b)=>b.at-a.at)
}
export async function savePhoto(blob:Blob,width:number,height:number){
 await run('readwrite',s=>s.add({at:Date.now(),blob,width,height}))
 const all=await listPhotos()
 for(const old of all.slice(keep))await deletePhoto(old.id)
}
export async function deletePhoto(id:number){await run('readwrite',s=>s.delete(id))}
export function downloadPhoto(photo:Photo){
 const link=document.createElement('a'),url=URL.createObjectURL(photo.blob)
 const d=new Date(photo.at),two=(n:number)=>String(n).padStart(2,'0')
 link.href=url;link.download=`크레이지광장_${d.getFullYear()}${two(d.getMonth()+1)}${two(d.getDate())}_${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}.png`
 document.body.append(link);link.click();link.remove()
 setTimeout(()=>URL.revokeObjectURL(url),4000)
}
