export const veins:(typeof mine)[],veinCapacity:number,mineLimit:number,veinRest:number
export const titles:Record<string,number>
export const smith:{x:number;z:number}
export function nearSmith(p:{x:number;z:number;y?:number}):boolean
export function digTime(stars?:number):number
export const mine:{x:number;z:number;r:number},dealer:{x:number;z:number},miningMs:number
export const ridge:{x:number;z:number;r:number;top:number}[]
export type Ore='coal'|'copper'|'silver'|'gold'|'ruby'|'diamond'
export type OreBag=Partial<Record<Ore,number>>
export const ores:Record<Ore,{name:string;weight:number;price:number;color:number}>
export const oreIds:Ore[]
export function oreValue(bag?:OreBag):number
export function rollOre(random:number):Ore
export function atRock(p:{x:number;y?:number;z:number},rock?:typeof mine):boolean
