import {oreIds,ores,type OreBag} from '../../server/shared/mining.mjs'
import {toolIcons} from './EquipmentIcons'
import {onSecondaryAction} from '../core/TouchHold'
import {apparelIcons} from './ApparelIcons'
import {apparel,apparelSlots,headSlots,apparelStats,normalizeApparel,type Apparel,type ApparelId} from '../../server/shared/apparel.mjs'
import {gearNames} from '../../server/shared/gear.mjs'
import {ownedCars} from '../../server/shared/cars.mjs'
import {tools,type ToolName} from '../../server/shared/equipment.mjs'
import {weaponProgress,type WeaponName} from '../../server/shared/weapons.mjs'
import {items,weaponAbility} from '../weapons/items'
import {starText,type Arsenal} from '../weapons/arsenal'

const slotCount=8
type Category='weapon'|'tool'|'hat'|'top'|'misc'
const clothingKey='crazy-plaza-clothing'
const toolKey='crazy-plaza-tool'
function savedClothing(){
 try{return normalizeApparel(JSON.parse(localStorage.getItem(clothingKey)??'null'))}
 catch{return normalizeApparel(null)}
}
const toolIds:ToolName[]=['hook','bamboo','arrow','rewind','decoy','magnet','banana','portal','uziTool','glockTool','umbrella','bell']
function savedTool():ToolName|''{
 try{const id=localStorage.getItem(toolKey);return toolIds.find(tool=>tool===id)??''}
 catch{return ''}
}

// Bag panel on the right. I (or the side button) toggles it. Click selects an item; double-click,
// right-click or the 장착 button equips it.
// Only weapons the account owns are shown. More than 8 in a tab: ◀ ▶ under the grid turn the page.
export class Inventory {
 private hides={tiger:0,leopard:0,bear:0}
 private minerals:OreBag={}
 setOres(bag:OreBag={}){
  if(oreIds.every(id=>bag[id]===this.minerals[id]))return
  this.minerals={...bag}
  if(this.open&&this.category==='misc')this.renderMisc()
 }
 setHides(bag:{tiger:number;leopard:number;bear:number}){
  if(bag.bear===this.hides.bear&&bag.tiger===this.hides.tiger&&bag.leopard===this.hides.leopard)return
  this.hides={...bag}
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
  this.panel.hidden=!open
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
  this.selected=this.page*slotCount;this.render()
 }
 private renderPager(){
  this.page=Math.max(0,Math.min(this.pages-1,this.page))
  this.pager.hidden=this.pages<=1
  this.pageText.textContent=(this.page+1)+' / '+this.pages
  this.prev.disabled=this.page===0;this.next.disabled=this.page>=this.pages-1
 }
 private select(index:number){if(this.category==='tool'?this.ownedTools[index]:this.category==='weapon'?this.items[index]:this.garments[index]){this.selected=index;this.render()}}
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
  for(const id of oreIds)if(this.minerals[id]){
   const row=document.createElement('li')
   row.textContent=ores[id].name+' × '+this.minerals[id]+' · 개당 '+ores[id].price+'G'
   list.append(row)
  }
  for(const [count,name] of [[this.hides.tiger,'호랑이 가죽'],[this.hides.leopard,'표범 가죽'],[this.hides.bear,'곰 가죽']] as const)if(count){
   const row=document.createElement('li');row.textContent=`${name} x ${count}`;list.append(row)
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
  title.append(el('b','',item.name),el('span','info-stars',starText(owned.stars)||'0별'))
  const skill=weaponAbility(item,owned.stars)
  const {xp,needed}=weaponProgress(owned.copies)
  const next=item.skills[owned.stars+1]
  const rows=el('dl','info-rows')
  const row=(name:string,value:string)=>{const d=el('div','');d.append(el('dt','',name),el('dd','',value));rows.append(d)}
  row('레벨 경험치',needed?xp+' / '+needed:'최대 단계')
  if(needed){
   const progress=document.createElement('progress')
   progress.className='weapon-xp';progress.max=needed;progress.value=xp
   progress.setAttribute('aria-label','다음 별까지 레벨 경험치')
   rows.lastElementChild?.querySelector('dd')?.append(progress)
  }
  row('지금',skill??'')
  if(needed)row('다음 별',next??'현재 능력 유지')
  const actions=el('div','info-actions')
  const equip=el('button','primary',item.weapon===equipped?'장착 중':'장착') as HTMLButtonElement
  equip.disabled=item.weapon===equipped
  equip.onclick=()=>this.onEquip(item.weapon)
  actions.append(equip)
  const hint=needed?'같은 무기를 '+(needed-xp)+'개 더 얻으면 자동으로 '+(owned.stars+1)+'별이 돼요.':'3별까지 모두 모았어요.'
  this.info.append(title,el('p','info-detail',item.detail),rows,actions,el('p','info-note',hint))
 }
}
