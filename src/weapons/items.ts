import {growth} from '../../server/shared/growth.mjs'
import {weaponIcons} from '../ui/EquipmentIcons'
import {weapons,weaponNames,type WeaponName} from '../../server/shared/weapons.mjs'

export interface Item {weapon:WeaponName;name:string;detail:string;icon:string;skills:string[]}
export const items:Item[]=weaponNames.map(weapon=>{
 const rule=weapons[weapon]
 return {weapon,name:rule.name,icon:weaponIcons[weapon],detail:growth[weapon][0][0],
  skills:growth[weapon].map(([description,damage])=>description+(damage==='0'?'':' · 피해 '+damage))}
})
export function weaponAbility(item:Item,stars:number){return item.skills[stars]??item.skills[0]}
export const itemFor=(weapon:WeaponName)=>items.find(item=>item.weapon===weapon)??items.find(item=>item.weapon==='fist')!
