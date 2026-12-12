export type PartKind='wall'|'front'|'slab'|'roof'|'step'|'landing'|'stairwall'|'divider'|'partition'|'parapet'|'stairhouse'|
 'desk'|'counter'|'sofa'|'plant'|'bed'|'wardrobe'|'shelf'|'table'|'stool'|'crate'|'kitchen'|'parasol'|'bathtub'|'screen'|'pillar'
export type BuildingPart={kind:PartKind;level:number;x:number;z:number;w:number;d:number;bottom:number;top:number;yaw?:number}
export type BuildingType='office'|'hotel'|'apartment'|'shop'|'cafe'|'townhouse'|'center'|'dungeon'
export type Building={x:number;z:number;w:number;d:number;yaw:number;floors:number;type:BuildingType;style:number;name:string;seed:number;landmark?:boolean;plaza?:boolean}
export const storey:number
export const wall:number
export const doorHalf:number
export const doorTop:number
export function stairwell(iw:number,id:number):{x0:number;laneA:number;laneB:number;edge:number;back:number;landingEnd:number;front:number;lane:number}
export function toWorld(b:Building,x:number,z:number):[number,number]
export function buildingLocalParts(b:Building):BuildingPart[]
export function buildingParts(b:Building):BuildingPart[]
export function storeyAt(y:number):number
export function insideBuilding(b:Building,x:number,z:number,grow?:number):boolean
