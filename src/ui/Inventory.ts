import type {WeaponName} from '../../server/shared/weapons.mjs'
import {items,itemFor} from '../weapons/items'
import {starText,type Arsenal} from '../weapons/arsenal'

const slotCount=8

// Bag panel on the right. I (or the side button) toggles it. Click selects an item; double-click,
// right-click, E or the 장착 button equips it. 강화 merges two copies into one more star.
// Only weapons the account owns are shown.
export class Inventory {
 private readonly panel=document.querySelector<HTMLElement>('#inventory')!
 private readonly grid=this.panel.querySelector<HTMLElement>('.inventory-grid')!
 private readonly info=this.panel.querySelector<HTMLElement>('.inventory-info')!
 private readonly slots:HTMLButtonElement[]=[]
 private selected=0
 private message=''
 constructor(private readonly arsenal:Arsenal,private readonly onEquip:(weapon:WeaponName)=>void,
  private readonly onToggle:(open:boolean)=>void=()=>{}){
  for(let i=0;i<slotCount;i++){
   const slot=document.createElement('button')
   slot.type='button';slot.className='inventory-slot'
   slot.addEventListener('click',()=>this.select(i))
   slot.addEventListener('dblclick',()=>{this.select(i);this.equipSelected()})
   slot.addEventListener('contextmenu',e=>{e.preventDefault();this.select(i);this.equipSelected()})
   this.grid.append(slot);this.slots.push(slot)
  }
  this.panel.querySelector('.panel-close')!.addEventListener('click',()=>this.close())
  arsenal.onChange(()=>this.render())
  this.render()
 }
 get open(){return !this.panel.hidden}
 private get items(){return items.filter(item=>this.arsenal.owns(item.weapon))}
 toggle(){this.show(!this.open)}
 close(){this.show(false)}
 private show(open:boolean){
  if(open===this.open)return
  this.panel.hidden=!open;this.message=''
  if(open){this.selected=Math.max(0,this.items.findIndex(i=>i.weapon===this.equipped()));void this.arsenal.load()}
  this.render();this.onToggle(open)
 }
 private equipped(){return this.arsenal.list.find(o=>o.equipped)?.weapon??'fist'}
 // E while the bag is open: equip the selected item. Returns false when nothing was equipped.
 equipSelected(){
  const item=this.items[this.selected]
  if(!this.open||!item)return false
  this.onEquip(item.weapon)
  return true
 }
 private select(index:number){if(this.items[index]){this.selected=index;this.message='';this.render()}}
 private async upgrade(weapon:WeaponName){
  try{await this.arsenal.upgrade(weapon);this.message=itemFor(weapon).name+' 강화 성공! '+starText(this.arsenal.stars(weapon))}
  catch(e){this.message=e instanceof Error?e.message:'강화하지 못했어요.'}
  this.render()
 }
 private render(){
  const equipped=this.equipped(),list=this.items
  this.slots.forEach((slot,i)=>{
   const item=list[i]
   slot.classList.toggle('selected',Boolean(item)&&i===this.selected)
   slot.disabled=!item
   if(slot.dataset.weapon!==(item?.weapon??'')){
    slot.dataset.weapon=item?.weapon??''
    slot.innerHTML=item?item.icon+'<span class="slot-stars"></span><span class="slot-count"></span>':''
   }
   if(!item){slot.classList.remove('equipped');slot.setAttribute('aria-label','빈 칸');return}
   const owned=this.arsenal.get(item.weapon)
   slot.classList.toggle('equipped',item.weapon===equipped)
   slot.querySelector('.slot-stars')!.textContent=starText(owned.stars)
   slot.querySelector('.slot-count')!.textContent=owned.copies>1?'×'+owned.copies:''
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
