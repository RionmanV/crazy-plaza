import type {Blob} from './blob.mjs'
export const jungleArea:Blob
export function inJungle(x:number,z:number,margin?:number):boolean
export function jungleDepth(x:number,z:number):number
export const giantTrees:number[][]
export const baseGiantTrees:number[][]
export const jungleTrees:number[][]
export const hidePrice:number
export const hidePrices:{tiger:number;leopard:number;bear:number}
export const hideNames:{tiger:string;leopard:string;bear:string}
export const jungleEntrance:{x:number;z:number}
export const hideTrader:{x:number;z:number;name:string}|undefined
export const jungleAnimals:readonly {kind:'tiger'|'leopard'|'bear';x:number;z:number}[]
export const baseJungleObjects:readonly {id:string;kind:'hideTrader'|'tiger'|'leopard'|'bear';x:number;z:number;label:string}[]
