export type WeaponName='fist'|'hammer'
export interface WeaponRule {name:string;damage:number[];knock:number[];windup:number;chain:number;recover:number;window:number;range:number;arc:number;maxStars:number}
export const weapons:Record<WeaponName,WeaponRule>
export const weaponNames:WeaponName[]
export const copiesPerStar:number
export type Stars=Partial<Record<WeaponName,number>>
export function comboHits(weapon:WeaponName,stars?:number):number
export function startAttack(state:{attackReady:number;lastAttackAt:number;combo:number},weapon:WeaponName,time:number,slack?:number,stars?:number):number
