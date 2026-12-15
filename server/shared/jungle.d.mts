import type {Blob} from './blob.mjs'
export const jungleArea:Blob
export function inJungle(x:number,z:number,margin?:number):boolean
export function jungleDepth(x:number,z:number):number
export const giantTrees:number[][]
export const baseGiantTrees:number[][]
export const jungleTrees:number[][]
export const hidePrice:number
export const hideTrader:{x:number;z:number;name:string}
export const jungleClues:readonly {x:number;z:number;text:string}[]
export const jungleAnimals:readonly {kind:'tiger'|'leopard';x:number;z:number}[]
