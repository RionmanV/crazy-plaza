export type WeaponName='fist'|'hammer'|'katana'
export interface WeaponRule {name:string;damage:number[];knock:number[];windup:number;chain:number;recover:number;window:number;range:number;arc:number;maxStars:number;windups?:number[];ranges?:number[];arcs?:number[]}
export const weapons:Record<WeaponName,WeaponRule>
export const weaponNames:WeaponName[]
export const starterWeapons:WeaponName[]
export function windupFor(weapon:WeaponName,hit:number):number
export function rangeFor(weapon:WeaponName,hit:number):number
export function arcFor(weapon:WeaponName,hit:number):number
export const copiesPerStar:number
export type Stars=Partial<Record<WeaponName,number>>
export function comboHits(weapon:WeaponName,stars?:number):number
export function startAttack(state:{attackReady:number;lastAttackAt:number;combo:number},weapon:WeaponName,time:number,slack?:number,stars?:number):number
