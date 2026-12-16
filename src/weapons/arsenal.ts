import {gearNames,type GearId} from '../../server/shared/gear.mjs'
import {weapons,starterWeapons,type WeaponName} from '../../server/shared/weapons.mjs'
import {skillNames,type SkillName} from '../../server/shared/skills.mjs'

// The weapons this account owns, as saved in the database: star level and number of copies.
export interface Owned {weapon:WeaponName;name:string;stars:number;copies:number;maxStars:number;equipped:boolean}

const starter=():Owned[]=>starterWeapons.map(weapon=>({weapon,name:weapons[weapon].name,stars:0,copies:1,
 maxStars:weapons[weapon].maxStars,equipped:weapon==='fist'}))

// Client copy of the bag. load() pulls it from the server (Google or guest account); without an
// account (offline guest) everyone has the starter set at 0 stars.
export class Arsenal {
 list:Owned[]=starter()
 // Skills the account owns (only these show in the skill bag). Empty without an account.
 skills:SkillName[]=[]
 gear=new Set<GearId>()
 saved=false
 // True once the server's answer (or its refusal) arrived: until then skills is just a placeholder.
 loaded=false
 private listeners:(()=>void)[]=[]
 onChange(listener:()=>void){this.listeners.push(listener)}
 private changed(){for(const listener of this.listeners)listener()}
 owns(weapon:WeaponName){return this.list.some(o=>o.weapon===weapon)}
 // A weapon not in the bag reads as 0 copies.
 get(weapon:WeaponName):Owned{return this.list.find(o=>o.weapon===weapon)??
  {weapon,name:weapons[weapon].name,stars:0,copies:0,maxStars:weapons[weapon].maxStars,equipped:false}}
 stars(weapon:WeaponName){return this.get(weapon).stars}
 apply(list:Owned[]){if(list.length){this.list=list;this.saved=true}this.changed()}
 setEquipped(weapon:WeaponName){for(const o of this.list)o.equipped=o.weapon===weapon;this.changed()}
 async load(){
  try{
   const res=await fetch('/api/inventory',{credentials:'same-origin'})
   this.loaded=true
   if(res.ok){
    const bag=(await res.json()) as {weapons:Owned[];skills?:string[];gear?:string[]}
    this.skills=(bag.skills??[]).filter((s):s is SkillName=>(skillNames as string[]).includes(s))
    this.gear=new Set((bag.gear??[]).filter((id):id is GearId=>Object.hasOwn(gearNames,id)))
    this.apply(bag.weapons)
   } else{this.list=starter();this.skills=[];this.gear.clear();this.saved=false;this.changed()}
  }catch{/* keep what we have */}
 }

}
// Stars as text, filled stars only (no empty slots), e.g. '★★'.
export const starText=(stars:number)=>'★'.repeat(stars)
