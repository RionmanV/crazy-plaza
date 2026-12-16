import {skills,skillSlots,type SkillName} from '../../server/shared/skills.mjs'

const storageKey='crazy-plaza-skill-slots'
type Slots=(SkillName|null)[]

// Which owned skills sit on the 1/2/3 keys (remembered in this browser), and their cooldowns.
export class SkillLoadout {
 slots:Slots=Array.from({length:skillSlots},():SkillName|null=>null)
 private readyAt:Partial<Record<SkillName,number>>={}
 private listeners:(()=>void)[]=[]
 constructor(){
  try{
   const saved=JSON.parse(localStorage.getItem(storageKey)??'[]') as unknown[]
   this.slots=this.slots.map((_,i)=>typeof saved[i]==='string'&&Object.hasOwn(skills,saved[i] as string)?saved[i] as SkillName:null)
  }catch{/* storage unavailable: start empty */}
 }
 onChange(listener:()=>void){this.listeners.push(listener)}
 private changed(){
  try{localStorage.setItem(storageKey,JSON.stringify(this.slots))}catch{/* not saved, still works */}
  for(const listener of this.listeners)listener()
 }
 // Keep only owned skills; the very first time, put the first owned skill on key 1.
 sync(owned:SkillName[]){
  const before=JSON.stringify(this.slots)
  this.slots=this.slots.map(s=>s&&owned.includes(s)?s:null)
  if(!this.slots.some(Boolean)&&owned.length&&!this.touched())this.slots[0]=owned[0]
  if(JSON.stringify(this.slots)!==before)this.changed();else for(const l of this.listeners)l()
 }
 private touched(){try{return localStorage.getItem(storageKey)!==null}catch{return false}}
 // Put a skill on a slot (moving it if it was on another), or clear the slot with null.
 set(slot:number,skill:SkillName|null){
  if(skill)this.slots=this.slots.map(s=>s===skill?null:s)
  this.slots[slot]=skill;this.changed()
 }
 slotOf(skill:SkillName){return this.slots.indexOf(skill)}
 // Seconds left on a skill's cooldown at time now (ms).
 left(skill:SkillName,now:number){return Math.max(0,((this.readyAt[skill]??0)-now)/1000)}
 use(skill:SkillName,now:number){
  if(this.left(skill,now)>0)return false
  this.readyAt[skill]=now+skills[skill].cooldown;return true
 }
 refund(skill:SkillName){delete this.readyAt[skill]}
 reset(){this.readyAt={}}
}
