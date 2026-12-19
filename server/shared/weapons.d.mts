export type WeaponName='boomerang'|'pickaxe'|'pan'|'brush'|'rod'|CompactGun|'fist'|'hammer'|'toy_hammer'|'baton'|'katana'|'roller'|'repulsor'|'rifle'|'ak47'|'bow'|'baseball_bat'
export function isHammer(weapon:unknown):weapon is 'hammer'|'toy_hammer'
export const katanaFlurry:readonly {at:number;damage:number}[]
export interface WeaponRule {name:string;damage:number[];knock:number[];windup:number;chain:number;recover:number;window:number;range:number;arc:number;maxStars:number;windups?:number[];ranges?:number[];arcs?:number[]
 // How hard it hits scenery: 0 nothing, 1 shoves furniture, 2 also fells trees.
 smash:number}
export const weapons:Record<WeaponName,WeaponRule>
export const weaponNames:WeaponName[]
export const rifleMuzzle:Readonly<{side:number;forward:number;height:number}>
export function isGun(weapon:unknown):weapon is CompactGun|'rifle'|'ak47'
export const gunSlow:{factor:number;ms:number}
export type CompactGun='uzi'|'glock'
export const compactGuns:Record<CompactGun,{rounds:number;reload:number}>
export function isCompactGun(id:unknown):id is CompactGun
export function toolGun(id:unknown):CompactGun|null
export const ak47Magazine:Readonly<{rounds:number;reload:number}>
export const bow:Readonly<{draw:readonly number[];speed:number;range:number;radius:number;recover:number;height:number;slack:number}>
export function bowDraw(stars?:number):number
export const baseballCharge:Readonly<{hold:number;max:number}>
export function baseballPower(elapsed:number):number
export const starterWeapons:WeaponName[]
export function windupFor(weapon:WeaponName,hit:number):number
export function rangeFor(weapon:WeaponName,hit:number):number
export function arcFor(weapon:WeaponName,hit:number):number
export const starThresholds:readonly number[]
export function weaponProgress(copies:number):{stars:number;xp:number;needed:number}
export type Stars=Partial<Record<WeaponName,number>>
export function comboHits(weapon:WeaponName,stars?:number):number
export function startAttack(state:{attackReady:number;lastAttackAt:number;combo:number},weapon:WeaponName,time:number,slack?:number,stars?:number):number

export function magazine(id:CompactGun|'ak47',stars?:number):{rounds:number;reload:number}
export function holdMelee(id:WeaponName,stars:number):boolean
