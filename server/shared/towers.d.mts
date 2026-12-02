export type TowerKind='wall'|'slab'|'roof'|'step'|'landing'|'rail'|'divider'|'parapet'|'stairhouse'|'desk'|'counter'|'sofa'|'plant'
export type TowerPart={kind:TowerKind;level:number;x:number;z:number;w:number;d:number;bottom:number;top:number}
export type Tower={x:number;z:number;yaw:number;w:number;d:number;floors:number;style:number;name:string}
export const storey:number
export function towerParts(t:Tower):TowerPart[]
export function storeyAt(y:number):number
export function insideTower(t:Tower,x:number,z:number):boolean
