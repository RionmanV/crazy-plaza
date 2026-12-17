import {tools,gadgets,type ToolName} from '../../server/shared/equipment.mjs'
import {toolIcons} from './EquipmentIcons'
import {compactGuns,toolGun,type WeaponName} from '../../server/shared/weapons.mjs'
import {itemFor,weaponAbility} from '../weapons/items'
import {starText} from '../weapons/arsenal'
import {skills,type SkillName} from '../../server/shared/skills.mjs'
import {skillIcons} from '../skills/catalog'
import {bambooCapacity} from '../../server/shared/flight.mjs'
import {jetSet} from '../../server/shared/apparel.mjs'

// Square skill slots in the bottom-left corner. A slot on cooldown turns grey and a
// dark wedge sweeps away clockwise like a clock hand until it is ready again.
// On touch screens the same cooldown is also shown on the matching round button (touch: its
// data-key in Input.ts): the 구르기 · 무기 · 도구 slots are hidden there, only the skills stay.
const touchButton=(key:string)=>document.querySelector<HTMLElement>(`#touch-controls [data-key="${key}"]`)
class Slot {
 private wasCooling=false
 constructor(readonly el:HTMLElement,private readonly touch='',private readonly time=el.querySelector<HTMLElement>('.slot-time')!){}
 set(remaining:number,total:number,charge=false){
  // The helicopter shows usable seconds, while the dark part is spent charge.
  const cooling=!charge&&remaining>.05&&total>0
  const fraction=charge?1-remaining/total:cooling?remaining/total:0
  const fill=String(Math.max(0,Math.min(1,fraction)))
  const label=charge
   ?remaining>=total?'':remaining<=0?'0':remaining.toFixed(1)
   :cooling?(remaining>=1?Math.ceil(remaining)+'':remaining.toFixed(1)):''
  if(!cooling&&this.wasCooling&&!charge){
   this.el.classList.remove('ready');void this.el.offsetWidth;this.el.classList.add('ready')
  }
  this.wasCooling=cooling
  this.el.classList.toggle('cooling',cooling)
  this.el.classList.toggle('charge-gauge',charge)
  this.el.style.setProperty('--left',fill)
  if(this.time.textContent!==label)this.time.textContent=label
  const button=this.touch?touchButton(this.touch):null
  if(button){
   button.classList.toggle('cooling',cooling)
   button.classList.toggle('charge-gauge',charge)
   button.style.setProperty('--left',fill)
   if(label)button.dataset.time=label;else delete button.dataset.time
  }
 }
}

export class Hotbar {
 private readonly roll=new Slot(document.querySelector<HTMLElement>('#slot-roll')!,'dodge')
 private readonly weapon=new Slot(document.querySelector<HTMLElement>('#slot-weapon')!,'attack')
 private readonly toolSlot=new Slot(document.querySelector<HTMLElement>('#slot-tool')!,'tool')
 private shownTool:ToolName|''|undefined
 tool(id:ToolName|'',left:number,flying:boolean){
  const slot=this.toolSlot
  if(this.shownTool!==id){
   this.shownTool=id
   slot.el.querySelector('.slot-icon')!.innerHTML=id?toolIcons[id]:''
   slot.el.querySelector('b')!.textContent=id?(id==='bamboo'?'대나무헬기':tools[id].name):'도구 없음'
   slot.el.title=id?tools[id].name+' · '+tools[id].detail:'도구 가방 열기'
   slot.el.setAttribute('aria-label',id?tools[id].name+' · 도구 가방 열기':'도구 가방 열기')
   this.touchItem('tool',id?toolIcons[id]:'',id?(id==='bamboo'?'대나무헬기':tools[id].name):'보조행동')
  }
  slot.el.classList.toggle('active',flying)
  if(id==='bamboo'){slot.set(left,bambooCapacity,true);return}
  const gun=toolGun(id)
  slot.set(id?left:0,gun?compactGuns[gun].reload/1000:id==='bell'?30:id==='arrow'?15:id==='hook'?4.5:id&&id in gadgets?gadgets[id as keyof typeof gadgets].cooldown/1000:0)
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
 // The equipped weapon (공격) or tool (보조행동) drawn on its round touch button, with its name.
 private touchItem(key:string,icon:string,name:string){
  const button=touchButton(key);if(!button)return
  let chip=button.querySelector<HTMLElement>('.touch-item')
  if(!chip){chip=document.createElement('span');chip.className='touch-item';chip.setAttribute('aria-hidden','true');button.append(chip)}
  chip.innerHTML=icon;button.classList.toggle('has-item',!!icon)
  const label=button.querySelector('small');if(label)label.textContent=name
  button.setAttribute('aria-label',(key==='attack'?'공격 · ':'보조행동 · ')+name);button.title=name
 }
 jetMode(equipped:boolean,ball:boolean,left:number,rollLeft:number,rollTotal:number){
  const title=equipped?(ball?'기본 자세로':'공 모드로'):'구르기'
  if(this.roll.el.title!==title){
   this.roll.el.title=title
   this.roll.el.querySelector('b')!.textContent=title
   this.roll.el.classList.toggle('active',ball)
  }
  this.roll.set(equipped?left:rollLeft,equipped?jetSet.toggleCooldown/1000:rollTotal)
 }
 update(weapon:WeaponName,stars:number,attackLeft:number,attackTotal:number){
  if(weapon+stars!==this.shown){
   this.shown=weapon+stars
   const item=itemFor(weapon)
   this.weapon.el.querySelector('.slot-icon')!.innerHTML=item.icon
   this.weapon.el.querySelector('b')!.textContent=item.name
   this.weapon.el.querySelector('.slot-weapon-stars')!.textContent=starText(stars)
   this.weapon.el.title=item.name+' '+starText(stars)+' · '+weaponAbility(item,stars)
   this.touchItem('attack',item.icon,item.name)
  }
  // Short fist recoveries would just flicker; only show the clock for slow swings.
  this.weapon.set(attackTotal>=.6?attackLeft:0,attackTotal)
 }
}
