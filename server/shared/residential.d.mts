export type BlockSpot={x:number;z:number;w:number;d:number;kind:'apartmentA'|'apartmentB';number?:number;scale:number;floors:number;id:string}
export type Garage={x:number;z:number;w:number;d:number;side:number;label:string}
export const courts:number[][],stepping:{x:number;z:number;r:number;top:number}[]
export const blocks:BlockSpot[],garages:Garage[],basement:number,rampLength:number,rampHalf:number,park:{x:number;z:number},parkTrees:number[][]
export function rampPoint(g:Garage,u:number,v?:number):{x:number;z:number}
export function parkingFloor(x:number,z:number):number
export function inDistrict(x:number,z:number,pad?:number):boolean

export const districtRoads:{width:number;points:number[][];color:string;kind:string;lanes:number}[]
