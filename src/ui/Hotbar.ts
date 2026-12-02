import {tools,type ToolName} from '../../server/shared/equipment.mjs'
import {toolIcons} from './Inventory'
import type {WeaponName} from '../../server/shared/weapons.mjs'
import {itemFor} from '../weapons/items'
import {starText} from '../weapons/arsenal'
import {skills,type SkillName} from '../../server/shared/skills.mjs'
import {skillIcons} from '../skills/catalog'

// Square skill slots in the bottom-left corner. A slot on cooldown turns grey and a
// dark wedge sweeps away clockwise like a clock hand until it is ready again.
class Slot {
 private remaining=0
 constructor(readonly el:HTMLElement,private readonly time=el.querySelector<HTMLElement>('.slot-time')!){}
 set(remaining:number,total:number){
  const cooling=remaining>.05&&total>0
  if(!cooling&&this.remaining>.05){
   this.el.classList.remove('ready');void this.el.offsetWidth;this.el.classList.add('ready')
  }
  this.remaining=cooling?remaining:0
  this.el.classList.toggle('cooling',cooling)
  this.el.style.setProperty('--left',cooling?String(Math.min(1,remaining/total)):'0')
  this.time.textContent=cooling?(remaining>=1?Math.ceil(remaining)+'':remaining.toFixed(1)):''
 }
}

export class Hotbar {
 private readonly roll=new Slot(document.querySelector<HTMLElement>('#slot-roll')!)
 private readonly weapon=new Slot(document.querySelector<HTMLElement>('#slot-weapon')!)
 private readonly toolSlot=new Slot(document.querySelector<HTMLElement>('#slot-tool')!)
 private shownTool:ToolName|''|undefined
 tool(id:ToolName|'',left:number,flying:boolean){
  const slot=this.toolSlot
  if(this.shownTool!==id){
   this.shownTool=id
   slot.el.querySelector('.slot-icon')!.textContent=id?toolIcons[id]:''
   slot.el.querySelector('b')!.textContent=id?(id==='bamboo'?'대나무헬기':tools[id].name):'도구 없음'
   slot.el.title=id?tools[id].name+' · '+tools[id].detail:'도구 가방 열기'
   slot.el.setAttribute('aria-label',id?tools[id].name+' · 도구 가방 열기':'도구 가방 열기')
  }
  slot.el.classList.toggle('active',flying)
  slot.set(id==='hook'?left:0,4.5)
 }
 private shown=''
 private readonly skillSlots=[1,2,3].map(i=>new Slot(document.querySelector<HTMLElement>('#slot-skill-'+i)!))
 private skillShown:(SkillName|null)[]=[]
 // Skills on keys 1..3 with the seconds left on each cooldown.
 skills(slots:(SkillName|null)[],left:(skill:SkillName)=>number){
  slots.forEach((skill,i)=>{
   const slot=this.skillSlots[i]
   if(this.skillShown[i]!==skill){
    this.skillShown[i]=skill
    slot.el.querySelector('.slot-icon')!.innerHTML=skill?skillIcons[skill]:''
    slot.el.querySelector('b')!.textContent=skill?skills[skill].name:''
    slot.el.classList.toggle('empty',!skill)
    slot.el.title=skill?`${skills[skill].name} (${i+1})`:`${i+1}번 빈 칸 · K에서 장착`
   }
   slot.set(skill?left(skill):0,skill?skills[skill].cooldown/1000:0)
  })
 }
 update(rollLeft:number,rollTotal:number,weapon:WeaponName,stars:number,attackLeft:number,attackTotal:number){
  this.roll.set(rollLeft,rollTotal)
  if(weapon+stars!==this.shown){
   this.shown=weapon+stars
   const item=itemFor(weapon)
   this.weapon.el.querySelector('.slot-icon')!.innerHTML=item.icon
   this.weapon.el.querySelector('b')!.textContent=item.name
   this.weapon.el.querySelector('.slot-weapon-stars')!.textContent=starText(stars)
   this.weapon.el.title=item.name+' '+starText(stars)+' · '+(item.skills[stars]??'')
  }
  // Short fist recoveries would just flicker; only show the clock for slow swings.
  this.weapon.set(attackTotal>=.6?attackLeft:0,attackTotal)
 }
}
