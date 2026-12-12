type Position={x:number;z:number;y:number}
export const observatory:{x:number;z:number;lobby:number;gallery:number;terrace:number;deck:number;roof:number;mast:number;cabinEntry:number}
export const observatoryLevels:number[]
export const observatoryFloorNames:string[]
export function canSelectObservatoryFloor(position:{x:number;z:number}):boolean
export function observatoryRoadFor(layout:import('./map-layout.mjs').Layout):number[][]
export type ObservatoryScope={x:number;z:number;y:number;yaw:number;label:string}
export const observatoryScopes:ObservatoryScope[]
export function observatoryScopeAt(position:Position,reach?:number):ObservatoryScope|undefined
export function observatoryRing(radius:number):{x:number;z:number;yaw:number;length:number}[]
export const observatoryDoors:{x:number;z:number;bottom:number;top:number;half:number;yaw:number;thick:number;lift:true}[]
export const observatorySolids:({x:number;z:number;bottom:number;top:number}&({r:number}|{w:number;d:number;yaw:number}))[]
export function observatoryInteractionPoints(player:Position):{x:number;z:number;y:number;kind:'observatoryLift';id:number;reach:number}[]
export function observatoryClearance(x:number,z:number,margin?:number):boolean
export function atObservatoryDeck(x:number,y:number,z:number):boolean
