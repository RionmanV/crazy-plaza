export type PropState={dx:number;dz:number;yaw:number;fall:number;dir:number;until:number;hits:number}
export type Open=ArrayLike<unknown>&{knocked?:Set<number>}
export const propLife:number
export const propBlink:number
export function knockProp(state:Map<number,PropState>,open:Open,id:number,dirX:number,dirZ:number,power:number,time:number):boolean
export function restoreProps(state:Map<number,PropState>,open:Open,time:number,bodies?:readonly {x:number;z:number;radius?:number}[]):void
export function propsNear(state:Map<number,PropState>,x:number,z:number,reach:number):[number,number,number,number][]
// [id, dx, dz, yaw, fall, dir, seconds left]
export type PropSnapshot=[number,number,number,number,number,number,number]
export function propSnapshot(state:Map<number,PropState>,time:number):PropSnapshot[]
