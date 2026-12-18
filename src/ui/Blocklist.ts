// 차단: someone's chat lines and speech bubbles stop showing on this device. Kept by name (닉네임 or
// 게스트 N, both stay the same) in localStorage; 휴대폰 → 차단 목록 lets you take a name off again.
const key='plaza-blocked',most=200
const changed='plaza-blocked-change'
function load():string[]{
 try{const list=JSON.parse(localStorage.getItem(key)??'[]');return Array.isArray(list)?list.filter(n=>typeof n==='string').slice(0,most):[]}
 catch{return []}
}
let names=new Set(load())
function save(){localStorage.setItem(key,JSON.stringify([...names]));dispatchEvent(new CustomEvent(changed))}
export const blocked=(name:string|undefined)=>!!name&&names.has(name)
export function block(name:string){if(!name||names.has(name))return;names.add(name);if(names.size>most)names.delete(names.values().next().value!);save()}
export function unblock(name:string){if(names.delete(name))save()}
export const blockedNames=()=>[...names]
export function onBlockChange(listener:()=>void){addEventListener(changed,listener)}
// Another tab of the game changed the list.
addEventListener('storage',e=>{if(e.key===key){names=new Set(load());dispatchEvent(new CustomEvent(changed))}})
