import {onSecondaryAction} from '../core/TouchHold'
import {apparelIcons} from './ApparelIcons'
import {apparel,apparelSlots,headSlots,apparelStats,normalizeApparel,type Apparel,type ApparelId} from '../../server/shared/apparel.mjs'
import {gearNames} from '../../server/shared/gear.mjs'
import {ownedCars} from '../../server/shared/cars.mjs'
import {tools,type ToolName} from '../../server/shared/equipment.mjs'
import type {WeaponName} from '../../server/shared/weapons.mjs'
import {items,itemFor} from '../weapons/items'
import {starText,type Arsenal} from '../weapons/arsenal'

const slotCount=8
type Category='weapon'|'tool'|'hat'|'top'|'misc'
const clothingKey='crazy-plaza-clothing'
const toolKey='crazy-plaza-tool'
function savedClothing(){
 try{return normalizeApparel(JSON.parse(localStorage.getItem(clothingKey)??'null'))}
 catch{return normalizeApparel(null)}
}
const toolIds:ToolName[]=['hook','bamboo','arrow','rewind','decoy','magnet','banana','portal']
function savedTool():ToolName|''{
 try{const id=localStorage.getItem(toolKey);return toolIds.find(tool=>tool===id)??''}
 catch{return ''}
}
export const toolIcons:Record<ToolName,string>={
 hook:'<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M4 34c-1-9 7-5 9-13" fill="none" stroke="#3a3540" stroke-width="4" stroke-linecap="round"/><path d="m9 24 7-7 8 7-7 8z" fill="#815932" stroke="#382b2c" stroke-width="2"/><path d="m12 21 2-9 5-4 4 2 3-5 4 2 1 4 4-1 3 5-4 6-11 7z" fill="#eeb74e" stroke="#49302e" stroke-width="2.2" stroke-linejoin="round"/><path d="m20 12 6 6m3-9 3 6m-16 2 5 5" stroke="#a2693b" stroke-width="2" stroke-linecap="round"/><path d="m26 21 6-3" stroke="#b7f2ff" stroke-width="2.5" stroke-linecap="round"/></svg>',
 bamboo:`<svg viewBox="0 0 40 40" aria-hidden="true">
  <path d="M5 14c0-3 6-6 12-5l5 3c4 1 7 1 9 0 2-1 4 0 4 2 0 3-6 6-12 5l-5-3c-4-1-7-1-9 0-2 1-4 0-4-2Z" fill="#87bd55" stroke="#304b2b" stroke-width="2.1" stroke-linejoin="round"/>
  <path d="M8 13c3-2 7-2 10-1m4 4c4 2 8 1 10-1" fill="none" stroke="#d0ea86" stroke-width="1.5" stroke-linecap="round"/>
  <path d="M18 16h4l1 15-3 4-3-4Z" fill="#b7cf62" stroke="#374d29" stroke-width="1.9" stroke-linejoin="round"/>
  <path d="m18 23 3 1m-3 5 3 1" stroke="#608242" stroke-width="1.25" stroke-linecap="round"/>
  <path d="M17 31c-3 .5-5 2-5 4h16c0-2-2-3.5-5-4Z" fill="#d7ad5c" stroke="#684c2b" stroke-width="1.7"/>
  <circle cx="20" cy="14" r="3.3" fill="#fae29a" stroke="#53682f" stroke-width="1.5"/>
  <path d="M5 8c5-4 10-5 15-5m15 17c-4 3-7 4-11 4" fill="none" stroke="#81c9c0" stroke-width="1.65" stroke-linecap="round"/>
 </svg>`,
 // 욘두 화살: a slim red arrow with a steel head and a glowing crest.
 arrow:'<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M7 33 30 10" stroke="#c8102e" stroke-width="3.2" stroke-linecap="round"/><path d="m27 6 8-1-1 8z" fill="#d9d4cf" stroke="#6b6660" stroke-width="1.2" stroke-linejoin="round"/><path d="M9 26c-4 0-6 2-6 2l6 1 1 6s2-2 2-6" fill="#ff2a3d" opacity=".9"/><path d="M14 22l3 3" stroke="#ff8a96" stroke-width="2" stroke-linecap="round"/></svg>',
 // 되감기 시계: a round brass clock with a backwards arrow round it.
 rewind:'<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M8 13a14 14 0 1 1-1 13" fill="none" stroke="#38c7e8" stroke-width="3" stroke-linecap="round"/><path d="m3 10 6 4 3-7" fill="none" stroke="#38c7e8" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="21" cy="21" r="10" fill="#fff6dc" stroke="#9a6b23" stroke-width="2.6"/><path d="M21 14v7l-5 3" fill="none" stroke="#3a3540" stroke-width="2.4" stroke-linecap="round"/><circle cx="21" cy="21" r="1.6" fill="#c8102e"/></svg>',
 // 분신 인형: a yellow duck doll with a dotted twin behind it.
 decoy:'<svg viewBox="0 0 40 40" aria-hidden="true"><g opacity=".45" stroke="#7a6a9a" stroke-width="1.6" stroke-dasharray="2.5 2" fill="none"><circle cx="27" cy="13" r="6"/><path d="M19 34c0-8 4-13 8-13s9 4 9 13z"/></g><circle cx="15" cy="15" r="7" fill="#ffd84d" stroke="#6b4f16" stroke-width="2"/><path d="M21 15l5 1.5-5 1.5" fill="#ff9a3c" stroke="#6b4f16" stroke-width="1.4" stroke-linejoin="round"/><circle cx="16.5" cy="13" r="1.4" fill="#2b2b2b"/><path d="M4 36c0-9 5-14 11-14s11 5 11 14z" fill="#ffd84d" stroke="#6b4f16" stroke-width="2"/><path d="M11 29l3 2 3-2" stroke="#e0474c" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
 // 자석 장갑: a chunky glove holding a red and silver horseshoe magnet, pull lines in front.
 magnet:'<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M8 6v13a8 8 0 0 0 16 0V6h-6v13a2 2 0 0 1-4 0V6z" fill="#e0474c" stroke="#5a1c22" stroke-width="2" stroke-linejoin="round"/><path d="M8 6h6v5H8zm10 0h6v5h-6z" fill="#d9dde2" stroke="#5a1c22" stroke-width="2"/><path d="M27 8c3 2 3 6 0 8m4-11c5 4 5 10 0 14" fill="none" stroke="#5aa9ff" stroke-width="2.2" stroke-linecap="round"/><path d="M5 25c4-1 7 1 9 4l6 1c3 1 3 5 0 6H8c-3 0-5-3-5-6z" fill="#3b3f52" stroke="#1d1f2b" stroke-width="2" stroke-linejoin="round"/></svg>',
 // 바나나 껍질: an open peel lying flat.
 banana:'<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 22c-6 2-12 1-16 5 6 1 12 0 16-3z" fill="#f5c842" stroke="#7a5a12" stroke-width="1.8" stroke-linejoin="round"/><path d="M20 22c6 2 12 1 16 5-6 1-12 0-16-3z" fill="#f2bb2c" stroke="#7a5a12" stroke-width="1.8" stroke-linejoin="round"/><path d="M20 23c-1 5-4 9-8 12 5 0 8-4 9-10zm0 0c1 5 4 9 8 12-5 0-8-4-9-10z" fill="#f7d35c" stroke="#7a5a12" stroke-width="1.8" stroke-linejoin="round"/><ellipse cx="20" cy="21" rx="4" ry="3.2" fill="#f6ecc4" stroke="#7a5a12" stroke-width="1.6"/><path d="M20 18c0-4 2-8 5-10" fill="none" stroke="#6b4a22" stroke-width="2.6" stroke-linecap="round"/></svg>',
 // 포탈건: a white and grey handheld gun with a glowing tip, and a blue and an orange ring.
 portal:'<svg viewBox="0 0 40 40" aria-hidden="true"><ellipse cx="8" cy="10" rx="4" ry="6.5" fill="none" stroke="#2f8cff" stroke-width="2.6"/><ellipse cx="33" cy="9" rx="4" ry="6.5" fill="none" stroke="#ff7a1a" stroke-width="2.6"/><path d="M10 26l14-7 7 2 2 6-6 4-6-1-3 5h-6l1-6z" fill="#f2f2f0" stroke="#3a3d44" stroke-width="2" stroke-linejoin="round"/><path d="M24 19l7 2 2 6-5-1z" fill="#5e636c" stroke="#3a3d44" stroke-width="1.6" stroke-linejoin="round"/><circle cx="33" cy="25" r="2.6" fill="#9bdcff" stroke="#2f8cff" stroke-width="1.4"/><path d="M14 26l8-4" stroke="#b8bcc4" stroke-width="2" stroke-linecap="round"/></svg>'
}

// Bag panel on the right. I (or the side button) toggles it. Click selects an item; double-click,
// right-click or the 장착 button equips it. 강화 merges two copies into one more star.
// Only weapons the account owns are shown. More than 8 in a tab: ◀ ▶ under the grid turn the page.
export class Inventory {
 private hides=0
 setHides(count:number){
  if(count===this.hides)return
  this.hides=count
  if(this.open&&this.category==='misc')this.renderMisc()
 }
 private readonly panel=document.querySelector<HTMLElement>('#inventory')!
 private readonly grid=this.panel.querySelector<HTMLElement>('.inventory-grid')!
 private readonly info=this.panel.querySelector<HTMLElement>('.inventory-info')!
 private readonly slots:HTMLButtonElement[]=[]
 private readonly pager=document.createElement('div')
 private readonly pageText=document.createElement('span')
 private readonly prev=document.createElement('button')
 private readonly next=document.createElement('button')
 private page=0
 private category:Category='weapon'
 clothing:Apparel=normalizeApparel(null)
 private preferred=savedClothing()
 private preferredTool=savedTool()
 tool:ToolName|''=''
 private selected=0
 private message=''
 constructor(private readonly arsenal:Arsenal,private readonly onEquip:(weapon:WeaponName)=>void,
  private readonly onToggle:(open:boolean)=>void=()=>{},private readonly onClothing:(clothing:Apparel)=>void=()=>{}){
  for(let i=0;i<slotCount;i++){
   const slot=document.createElement('button')
   slot.type='button';slot.className='inventory-slot'
   const at=()=>this.page*slotCount+i
   slot.addEventListener('click',()=>this.select(at()))
   slot.addEventListener('dblclick',()=>{this.select(at());this.equipSelected()})
   onSecondaryAction(slot,()=>{this.select(at());this.equipSelected()})
   this.grid.append(slot);this.slots.push(slot)
  }
  this.pager.className='inventory-pager'
  this.prev.type=this.next.type='button'
  this.prev.textContent='◀';this.next.textContent='▶'
  this.prev.setAttribute('aria-label','이전 칸');this.next.setAttribute('aria-label','다음 칸')
  this.prev.onclick=()=>this.turn(-1);this.next.onclick=()=>this.turn(1)
  this.pager.append(this.prev,this.pageText,this.next)
  this.grid.after(this.pager)
  this.panel.querySelector('.panel-close')!.addEventListener('click',()=>this.close())
  this.panel.querySelectorAll<HTMLButtonElement>('[data-bag]').forEach(tab=>tab.onclick=()=>{
   this.category=tab.dataset.bag as Category;this.selected=0;this.page=0;this.render()
  })
  arsenal.onChange(()=>{this.syncGear();this.render()})
  this.render()
 }
 get open(){return !this.panel.hidden}
 private get items(){return items.filter(item=>this.arsenal.owns(item.weapon))}
 toggle(){this.show(!this.open)}
 openCategory(category:Category){
  if(this.open&&this.category===category){this.close();return}
  this.category=category;this.selected=0;this.page=0;this.show(true);this.render()
 }
 close(){this.show(false)}
 private show(open:boolean){
  if(open===this.open)return
  this.panel.hidden=!open;this.message=''
  if(open){this.selected=this.category!=='weapon'?0:Math.max(0,this.items.findIndex(i=>i.weapon===this.equipped()));this.page=Math.floor(this.selected/slotCount);void this.arsenal.load()}
  this.render();this.onToggle(open)
 }
 private equipped(){return this.arsenal.list.find(o=>o.equipped)?.weapon??'fist'}
 private get ownedTools(){return toolIds.filter(id=>this.arsenal.gear.has(id))}
 private get garments(){
  return (Object.keys(apparel) as ApparelId[]).filter(id=>{
   const tab=apparel[id].slot==='top'?'top':'hat'
   return tab===this.category&&this.arsenal.gear.has(id)
  })
 }
 private equipSelected(){
  if(this.category==='misc')return
  const garment=this.garments[this.selected]
  if(this.open&&garment){this.setGarment(garment);return}
  if(this.category==='tool'){
   const tool=this.ownedTools[this.selected]
   if(this.open&&tool)this.setTool(tool)
   return
  }
  const item=this.items[this.selected]
  if(!this.open||!item)return false
  this.onEquip(item.weapon)
  return true
 }
 // How many things the open tab holds, and turning its pages.
 private get count(){return this.category==='tool'?this.ownedTools.length:this.category==='weapon'?this.items.length:this.garments.length}
 private get pages(){return Math.max(1,Math.ceil(this.count/slotCount))}
 private turn(step:number){
  this.page=Math.max(0,Math.min(this.pages-1,this.page+step))
  this.selected=this.page*slotCount;this.message='';this.render()
 }
 private renderPager(){
  this.page=Math.max(0,Math.min(this.pages-1,this.page))
  this.pager.hidden=this.pages<=1
  this.pageText.textContent=(this.page+1)+' / '+this.pages
  this.prev.disabled=this.page===0;this.next.disabled=this.page>=this.pages-1
 }
 private select(index:number){if(this.category==='tool'?this.ownedTools[index]:this.category==='weapon'?this.items[index]:this.garments[index]){this.selected=index;this.message='';this.render()}}
 private async upgrade(weapon:WeaponName){
  try{await this.arsenal.upgrade(weapon);this.message=itemFor(weapon).name+' 강화 성공! '+starText(this.arsenal.stars(weapon))}
  catch(e){this.message=e instanceof Error?e.message:'강화하지 못했어요.'}
  this.render()
 }
 private renderTools(){
  this.slots.forEach((slot,n)=>{
   const i=this.page*slotCount+n,tool=this.ownedTools[i]
   delete slot.dataset.weapon
   slot.disabled=!tool
   slot.classList.toggle('equipped',!!tool&&this.tool===tool)
   slot.classList.toggle('selected',!!tool&&this.selected===i)
   slot.setAttribute('aria-label',tool?tools[tool].name:'빈 칸')
   slot.innerHTML=tool?toolIcons[tool]:''
  })
  const tool=this.ownedTools[this.selected]
  if(!tool){this.info.textContent='보유한 도구가 없어요.';return}
  const title=document.createElement('b');title.textContent=tools[tool].name
  const detail=document.createElement('p');detail.className='info-detail';detail.textContent=tools[tool].detail
  const action=document.createElement('button');action.textContent=this.tool===tool?'해제':'장착'
  action.onclick=()=>this.setTool(this.tool===tool?'':tool)
  this.info.replaceChildren(title,detail,action)
 }
 private syncGear(){
  const stock=this.arsenal.gear
  const next=normalizeApparel(Object.fromEntries(apparelSlots.map(slot=>{const id=this.preferred[slot];return [slot,id&&stock.has(id)?id:null]})))
  this.tool=this.preferredTool&&stock.has(this.preferredTool)?this.preferredTool:''
  if(apparelSlots.every(slot=>this.clothing[slot]===next[slot]))return
  this.clothing=next;this.onClothing(next)
 }
 private setTool(tool:ToolName|''){
  this.preferredTool=tool
  try{if(tool)localStorage.setItem(toolKey,tool);else localStorage.removeItem(toolKey)}catch{}
  this.syncGear();this.render()
 }
 private setGarment(id:ApparelId,toggle=false){
  const {slot}=apparel[id]
  if(!this.arsenal.gear.has(id))return
  // 모자·안경·목도리 share one 모자 칸: putting one on takes the others off.
  const off=toggle&&this.clothing[slot]===id
  const head=headSlots.includes(slot)&&!off?Object.fromEntries(headSlots.map(s=>[s,null])):{}
  this.preferred=normalizeApparel({...this.preferred,...head,[slot]:off?null:id})
  try{localStorage.setItem(clothingKey,JSON.stringify(this.preferred))}catch{}
  this.syncGear();this.render()
 }
 private renderApparel(){
  const list=this.garments
  this.slots.forEach((slot,n)=>{
   const i=this.page*slotCount+n,id=list[i],item=apparel[id]
   delete slot.dataset.weapon
   slot.disabled=!item
   slot.classList.toggle('equipped',!!item&&this.clothing[item.slot]===id)
   slot.classList.toggle('selected',!!item&&i===this.selected)
   const icon=apparelIcons[id]
   if(icon)slot.innerHTML=icon;else slot.textContent=item?.icon??''
   slot.setAttribute('aria-label',item?.name??'빈 칸')
  })
  const id=list[this.selected],item=apparel[id]
  this.info.replaceChildren()
  if(!item)return
  const title=document.createElement('b');title.textContent=item.name
  const info=document.createElement('p');info.className='info-detail'
  info.textContent='방어율 +'+item.stats.defense+'% · 최대 체력 +'+item.stats.health
  const feature=document.createElement('p');feature.className='info-detail';feature.textContent=item.detail??'';feature.hidden=!item.detail
  const total=apparelStats(this.clothing)
  const summary=document.createElement('p');summary.className='info-detail'
  summary.textContent='장착 합계 · 방어율 '+total.defense+'% · 최대 체력 +'+total.health
  const button=document.createElement('button');button.type='button';button.className='primary'
  button.textContent=this.clothing[item.slot]===id?'해제':'장착'
  button.onclick=()=>this.setGarment(id,true)
  this.info.append(title,info,feature,summary,button)
 }
 private renderMisc(){
  const stock=Array.from(this.arsenal.gear).filter(id=>!Object.hasOwn(tools,id)&&!Object.hasOwn(apparel,id)&&!Object.hasOwn(ownedCars,id))
  const list=document.createElement('ul')
  list.className='inventory-misc'
  if(this.hides){
   const row=document.createElement('li');row.textContent=`야생동물 가죽 x ${this.hides}`;list.append(row)
  }
  for(const id of stock){
   const row=document.createElement('li')
   row.textContent=gearNames[id][0]+' x 1'
   list.append(row)
  }
  this.info.replaceChildren(list)
  if(!list.children.length)this.info.textContent='보유한 기타 물품이 없어요.'
 }
 private render(){
  this.panel.querySelectorAll('[data-bag]').forEach(tab=>tab.setAttribute('aria-pressed',String((tab as HTMLElement).dataset.bag===this.category)))
  const misc=this.category==='misc'
  this.grid.classList.toggle('hidden-inventory-grid',misc)
  this.panel.querySelector<HTMLElement>('.inventory-help')!.hidden=misc
  if(misc){this.pager.hidden=true;this.renderMisc();return}
  this.renderPager()
  if(this.category==='tool'){this.renderTools();return}
  if(this.category!=='weapon'){this.renderApparel();return}
  const equipped=this.equipped(),list=this.items
  this.slots.forEach((slot,n)=>{
   const i=this.page*slotCount+n,item=list[i]
   slot.classList.toggle('selected',Boolean(item)&&i===this.selected)
   slot.disabled=!item
   if(slot.dataset.weapon!==(item?.weapon??'')){
    slot.dataset.weapon=item?.weapon??''
    slot.innerHTML=item?item.icon+'<span class="slot-stars"></span>':''
   }
   if(!item){slot.classList.remove('equipped');slot.setAttribute('aria-label','빈 칸');return}
   const owned=this.arsenal.get(item.weapon)
   slot.classList.toggle('equipped',item.weapon===equipped)
   slot.querySelector('.slot-stars')!.textContent=starText(owned.stars)
   slot.setAttribute('aria-label',`${item.name} ${owned.stars}성 ${owned.copies}개`)
  })
  const item=list[this.selected]
  this.info.replaceChildren()
  if(!item)return
  const owned=this.arsenal.get(item.weapon)
  const el=(tag:string,className:string,text='')=>{const e=document.createElement(tag);e.className=className;e.textContent=text;return e}
  const title=el('div','info-title')
  title.append(el('b','',item.name),el('span','info-stars',starText(owned.stars)))
  const skill=item.skills[owned.stars]??item.skills[0]
  const next=item.skills[owned.stars+1]
  const rows=el('dl','info-rows')
  const row=(name:string,value:string)=>{const d=el('div','');d.append(el('dt','',name),el('dd','',value));rows.append(d)}
  row('강화 재료',owned.copies+'개')
  row('지금',skill??'')
  if(next!==undefined)row('다음 별',next??'준비 중')
  const actions=el('div','info-actions')
  const equip=el('button','primary',item.weapon===equipped?'장착 중':'장착') as HTMLButtonElement
  equip.disabled=item.weapon===equipped
  equip.onclick=()=>this.onEquip(item.weapon)
  const blocker=this.arsenal.blocker(item.weapon)
  const upgrade=el('button','',blocker?`강화 (${Math.min(owned.copies,2)}/2)`:'강화 → '+starText(owned.stars+1)) as HTMLButtonElement
  upgrade.disabled=Boolean(blocker)
  upgrade.title=blocker||'같은 무기 재료 2개를 소모해 별을 하나 올려요'
  upgrade.onclick=()=>{upgrade.disabled=true;void this.upgrade(item.weapon)}
  actions.append(equip,upgrade)
  this.info.append(title,el('p','info-detail',item.detail),rows,actions,el('p','info-note',this.message||blocker))
 }
}
