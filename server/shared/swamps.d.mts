export type Swamp={x:number;z:number;r:number;waves:[number,number,number][]}
export const swampWalk:number
export const swampCarTop:number
export const swamps:readonly Swamp[]
export function swampDepth(x:number,z:number):number
export function inSwamp(x:number,z:number):boolean
export function bogsDown(kind:string|undefined):boolean
export function swampPace(x:number,z:number):number
