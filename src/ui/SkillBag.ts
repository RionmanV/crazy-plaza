import {skills,skillSlots,type SkillName} from '../../server/shared/skills.mjs'
import {skillIcons} from '../skills/catalog'
import type {Arsenal} from '../weapons/arsenal'
import type {SkillLoadout} from '../skills/loadout'

const cellCount=8

// Skill bag (K): only skills the account owns, like the item bag. Pick a skill and put it on
// key 1, 2 or 3; the three equipped slots are shown on top and cast with the number keys.
export class SkillBag {
 private readonly panel=document.querySelector<HTMLElement>('#skills')!
 private readonly equipped=this.panel.querySelector<HTMLElement>('.skill-slots')!
 private readonly grid=this.panel.querySelector<HTMLElement>('.skill-grid')!
 private readonly info=this.panel.querySelector<HTMLElement>('.skill-info')!
 private selected:SkillName|null=null
 constructor(private readonly arsenal:Arsenal,private readonly loadout:SkillLoadout,private readonly onToggle:(open:boolean)=>void=()=>{}){
  this.panel.querySelector('.panel-close')!.addEventListener('click',()=>this.close())
  arsenal.onChange(()=>this.render())
  loadout.onChange(()=>this.render())
  this.render()
 }
 get open(){return !this.panel.hidden}
 toggle(){this.show(!this.open)}
 close(){this.show(false)}
 private show(open:boolean){
  if(open===this.open)return
  this.panel.hidden=!open
  if(open)void this.arsenal.load()
  this.render();this.onToggle(open)
 }
 private render(){
  const owned=this.arsenal.skills
  if(this.selected&&!owned.includes(this.selected))this.selected=null
  if(!this.selected)this.selected=owned[0]??null
  // Equipped slots 1..3.
  this.equipped.replaceChildren()
  for(let i=0;i<skillSlots;i++){
   const skill=this.loadout.slots[i]
   const slot=document.createElement('button');slot.type='button';slot.className='skill-slot'+(skill?'':' empty')
   slot.innerHTML=(skill?skillIcons[skill]:'')+`<kbd>${i+1}</kbd>`
   slot.title=skill?`${skills[skill].name} · 누르면 ${i+1}번에서 빼요`:`${i+1}번 빈 칸`
   slot.setAttribute('aria-label',skill?`${i+1}번 ${skills[skill].name}`:`${i+1}번 빈 칸`)
   slot.onclick=()=>{if(skill)this.loadout.set(i,null);else if(this.selected)this.loadout.set(i,this.selected)}
   this.equipped.append(slot)
  }
  // Owned skills.
  this.grid.replaceChildren()
  for(let i=0;i<cellCount;i++){
   const skill=owned[i]
   const cell=document.createElement('button');cell.type='button';cell.className='inventory-slot'
   if(skill){
    cell.innerHTML=skillIcons[skill]
    const at=this.loadout.slotOf(skill)
    if(at>=0){const tag=document.createElement('span');tag.className='slot-key';tag.textContent=String(at+1);cell.append(tag)}
    cell.classList.toggle('selected',skill===this.selected)
    cell.setAttribute('aria-label',skills[skill].name)
    cell.onclick=()=>{this.selected=skill;this.render()}
    // Right-click / double-click: put it on the first free key.
    const quick=(e:Event)=>{e.preventDefault();this.selected=skill;this.quickEquip(skill)}
    cell.addEventListener('contextmenu',quick);cell.addEventListener('dblclick',quick)
   } else {cell.disabled=true;cell.setAttribute('aria-label','빈 칸')}
   this.grid.append(cell)
  }
  this.info.replaceChildren()
  const skill=this.selected
  if(!skill){
   const p=document.createElement('p');p.className='info-detail'
   p.textContent=this.arsenal.saved?'아직 얻은 스킬이 없어요':'게스트 기록이나 로그인이 있어야 스킬을 쓸 수 있어요'
   this.info.append(p);return
  }
  const rule=skills[skill]
  const title=document.createElement('div');title.className='info-title'
  const name=document.createElement('b');name.textContent=rule.name;title.append(name)
  const detail=document.createElement('p');detail.className='info-detail';detail.textContent=rule.detail
  const rows=document.createElement('dl');rows.className='info-rows'
  for(const [k,v] of [['피해',String(rule.damage)],['범위',`반경 ${rule.radius}m`],['사거리',`${rule.range}m`],['쿨타임',`${rule.cooldown/1000}초`]]){
   const d=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd')
   dt.textContent=k;dd.textContent=v;d.append(dt,dd);rows.append(d)
  }
  const actions=document.createElement('div');actions.className='info-actions skill-keys'
  const at=this.loadout.slotOf(skill)
  for(let i=0;i<skillSlots;i++){
   const b=document.createElement('button');b.type='button'
   b.textContent=at===i?`${i+1}번 장착 중`:`${i+1}번에 장착`
   b.className=at===i?'primary':'';b.disabled=at===i
   b.onclick=()=>this.loadout.set(i,skill)
   actions.append(b)
  }
  if(at>=0){const off=document.createElement('button');off.type='button';off.textContent='빼기';off.onclick=()=>this.loadout.set(at,null);actions.append(off)}
  this.info.append(title,detail,rows,actions)
 }
 private quickEquip(skill:SkillName){
  if(this.loadout.slotOf(skill)>=0){this.render();return}
  const free=this.loadout.slots.indexOf(null)
  this.loadout.set(free>=0?free:0,skill)
 }
}
