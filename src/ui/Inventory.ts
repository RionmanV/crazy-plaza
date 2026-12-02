import {apparel,apparelStats,normalizeApparel,type Apparel,type ApparelId,type ApparelSlot} from '../../server/shared/apparel.mjs'
import {tools,type ToolName} from '../../server/shared/equipment.mjs'
import type {WeaponName} from '../../server/shared/weapons.mjs'
import {items,itemFor} from '../weapons/items'
import {starText,type Arsenal} from '../weapons/arsenal'

const slotCount=8
type Category='weapon'|'tool'|ApparelSlot
const clothingKey='crazy-plaza-clothing'
function savedClothing(){
 try{return normalizeApparel(JSON.parse(localStorage.getItem(clothingKey)??'null'))}
 catch{return normalizeApparel(null)}
}
const toolIds:ToolName[]=['hook','bamboo']
export const toolIcons:Record<ToolName,string>={hook:'🦾',bamboo:'🎋'}

// Bag panel on the right. I (or the side button) toggles it. Click selects an item; double-click,
// right-click or the 장착 button equips it. 강화 merges two copies into one more star.
// Only weapons the account owns are shown.
export class Inventory {
 private readonly panel=document.querySelector<HTMLElement>('#inventory')!
 private readonly grid=this.panel.querySelector<HTMLElement>('.inventory-grid')!
 private readonly info=this.panel.querySelector<HTMLElement>('.inventory-info')!
 private readonly slots:HTMLButtonElement[]=[]
 private category:Category='weapon'
 clothing:Apparel=savedClothing()
 tool:ToolName|''=''
 private selected=0
 private message=''
 constructor(private readonly arsenal:Arsenal,private readonly onEquip:(weapon:WeaponName)=>void,
  private readonly onToggle:(open:boolean)=>void=()=>{},private readonly onClothing:(clothing:Apparel)=>void=()=>{}){
  for(let i=0;i<slotCount;i++){
   const slot=document.createElement('button')
   slot.type='button';slot.className='inventory-slot'
   slot.addEventListener('click',()=>this.select(i))
   slot.addEventListener('dblclick',()=>{this.select(i);this.equipSelected()})
   slot.addEventListener('contextmenu',e=>{e.preventDefault();this.select(i);this.equipSelected()})
   this.grid.append(slot);this.slots.push(slot)
  }
  this.panel.querySelector('.panel-close')!.addEventListener('click',()=>this.close())
  this.panel.querySelectorAll<HTMLButtonElement>('[data-bag]').forEach(tab=>tab.onclick=()=>{
   this.category=tab.dataset.bag as Category;this.selected=0;this.render()
  })
  arsenal.onChange(()=>this.render())
  this.render()
 }
 get open(){return !this.panel.hidden}
 private get items(){return items.filter(item=>this.arsenal.owns(item.weapon))}
 toggle(){this.show(!this.open)}
 openCategory(category:Category){
  if(this.open&&this.category===category){this.close();return}
  this.category=category;this.selected=0;this.show(true);this.render()
 }
 close(){this.show(false)}
 private show(open:boolean){
  if(open===this.open)return
  this.panel.hidden=!open;this.message=''
  if(open){this.selected=this.category!=='weapon'?0:Math.max(0,this.items.findIndex(i=>i.weapon===this.equipped()));void this.arsenal.load()}
  this.render();this.onToggle(open)
 }
 private equipped(){return this.arsenal.list.find(o=>o.equipped)?.weapon??'fist'}
 private get garments(){return (Object.keys(apparel) as ApparelId[]).filter(id=>apparel[id].slot===this.category)}
 private equipSelected(){
  const garment=this.garments[this.selected]
  if(this.open&&garment){this.setGarment(garment);return}
  if(this.category==='tool'){
   const tool=toolIds[this.selected]
   if(this.open&&tool){this.tool=tool;this.render()}
   return
  }
  const item=this.items[this.selected]
  if(!this.open||!item)return false
  this.onEquip(item.weapon)
  return true
 }
 private select(index:number){if(this.category==='tool'?toolIds[index]:this.category==='weapon'?this.items[index]:this.garments[index]){this.selected=index;this.message='';this.render()}}
 private async upgrade(weapon:WeaponName){
  try{await this.arsenal.upgrade(weapon);this.message=itemFor(weapon).name+' 강화 성공! '+starText(this.arsenal.stars(weapon))}
  catch(e){this.message=e instanceof Error?e.message:'강화하지 못했어요.'}
  this.render()
 }
 private renderTools(){
  this.slots.forEach((slot,i)=>{
   const tool=toolIds[i]
   delete slot.dataset.weapon
   slot.disabled=!tool
   slot.classList.toggle('equipped',!!tool&&this.tool===tool)
   slot.classList.toggle('selected',!!tool&&this.selected===i)
   slot.setAttribute('aria-label',tool?tools[tool].name:'빈 칸')
   slot.textContent=tool?toolIcons[tool]:''
  })
  const tool=toolIds[this.selected]
  const title=document.createElement('b');title.textContent=tools[tool].name
  const detail=document.createElement('p');detail.className='info-detail';detail.textContent=tools[tool].detail
  const action=document.createElement('button');action.textContent=this.tool===tool?'해제':'장착'
  action.onclick=()=>{this.tool=this.tool===tool?'':tool;this.render()}
  this.info.replaceChildren(title,detail,action)
 }
 private setGarment(id:ApparelId,toggle=false){
  const {slot}=apparel[id]
  this.clothing=normalizeApparel({...this.clothing,[slot]:toggle&&this.clothing[slot]===id?null:id})
  try{localStorage.setItem(clothingKey,JSON.stringify(this.clothing))}catch{}
  this.onClothing(this.clothing);this.render()
 }
 private renderApparel(){
  const list=this.garments
  this.slots.forEach((slot,i)=>{
   const id=list[i],item=apparel[id]
   delete slot.dataset.weapon
   slot.disabled=!item
   slot.classList.toggle('equipped',!!item&&this.clothing[item.slot]===id)
   slot.classList.toggle('selected',!!item&&i===this.selected)
   slot.textContent=item?.icon??''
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
 private render(){
  this.panel.querySelectorAll('[data-bag]').forEach(tab=>tab.setAttribute('aria-pressed',String((tab as HTMLElement).dataset.bag===this.category)))
  if(this.category==='tool'){this.renderTools();return}
  if(this.category!=='weapon'){this.renderApparel();return}
  const equipped=this.equipped(),list=this.items
  this.slots.forEach((slot,i)=>{
   const item=list[i]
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
  row('보유',owned.copies+'개')
  row('지금',skill??'')
  if(next!==undefined)row('다음 별',next??'준비 중')
  const actions=el('div','info-actions')
  const equip=el('button','primary',item.weapon===equipped?'장착 중':'장착') as HTMLButtonElement
  equip.disabled=item.weapon===equipped
  equip.onclick=()=>this.onEquip(item.weapon)
  const blocker=this.arsenal.blocker(item.weapon)
  const upgrade=el('button','',blocker?`강화 (${Math.min(owned.copies,2)}/2)`:'강화 → '+starText(owned.stars+1)) as HTMLButtonElement
  upgrade.disabled=Boolean(blocker)
  upgrade.title=blocker||'같은 무기 2개를 합쳐 별을 하나 올려요'
  upgrade.onclick=()=>{upgrade.disabled=true;void this.upgrade(item.weapon)}
  actions.append(equip,upgrade)
  this.info.append(title,el('p','info-detail',item.detail),rows,actions,el('p','info-note',this.message||blocker))
 }
}
