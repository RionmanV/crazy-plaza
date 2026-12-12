import type {WeaponName} from './weapons.mjs'
export const weaponNames:Record<WeaponName,string[]>
export const vehicleNames:Record<'car'|'bike',string[]>
export const skillAliases:Record<'lightning'|'wave',string[]>
export function resolveName<K extends string>(table:Record<K,string[]>,word:unknown):K|null
export function commandWords(text:string):string[]
