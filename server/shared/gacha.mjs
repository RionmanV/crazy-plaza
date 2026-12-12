import {weapons} from './weapons.mjs'
import {skills} from './skills.mjs'
import {gearNames} from './gear.mjs'
import {ownedCars} from './cars.mjs'
import {apparel} from './apparel.mjs'

export const machines=['left','right']
export const machineNames={left:'왼쪽 뽑기',right:'오른쪽 뽑기'}
export const emptyGacha=()=>[
 {machine:'left',price:100,revision:0,prizes:[]},
 {machine:'right',price:300,revision:0,prizes:[]}
]
export function prizeName(kind,id){
 if(kind==='gold')return id==='gold'?'골드':null
 const table=kind==='weapon'?weapons:kind==='skill'?skills:kind==='gear'?gearNames:null
 if(!table||!Object.hasOwn(table,id))return null
 return kind==='gear'?table[id][0]:table[id].name
}
export function gachaCatalog(){
 return [
  ...Object.entries(weapons).map(([id,w])=>({kind:'weapon',id,name:w.name,category:'무기'})),
  ...Object.entries(skills).map(([id,s])=>({kind:'skill',id,name:s.name,category:'스킬'})),
  ...Object.entries(gearNames).map(([id,[name]])=>({kind:'gear',id,name,
   category:Object.hasOwn(ownedCars,id)?'차량':apparel[id]?.slot==='top'?'상의':apparel[id]?'모자':'도구'})),
  {kind:'gold',id:'gold',name:'골드',category:'골드'}
 ]
}
export function normalizeGachaEdit(machine,body){
 if(!machines.includes(machine)||!Number.isSafeInteger(body?.revision)||body.revision<0||body.revision>2147483647||
  !Number.isSafeInteger(body.price)||body.price<0||body.price>1e9||!Array.isArray(body.prizes)||body.prizes.length>128)return null
 const prizes=[],seen=new Set()
 for(const row of body.prizes){
  const {kind,id,amount,weight}=row??{}
  if(typeof id!=='string'||!prizeName(kind,id)||!Number.isSafeInteger(amount)||amount<1||
   amount>(kind==='gold'?1e9:kind==='weapon'?20:1)||!Number.isSafeInteger(weight)||weight<1||weight>10000)return null
  const key=JSON.stringify([kind,id,amount])
  if(seen.has(key))return null
  seen.add(key);prizes.push({kind,id,amount,weight})
 }
 return {machine,price:body.price,revision:body.revision,prizes}
}
export const publicMachines=rows=>rows.map(row=>({...row,prizes:row.prizes.map(p=>({...p,name:prizeName(p.kind,p.id)??p.id}))}))
export const gachaPurchase=/^gacha:(left|right):(\d{1,10}):([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/
