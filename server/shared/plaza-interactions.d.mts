import type {Car} from './cars.mjs'
type Position={x:number;y:number;z:number}
type Doors=ArrayLike<unknown>&{knocked?:ReadonlySet<number>}
export type Seat=Position&{yaw:number;reach:number;kind:'bench'|'stool';prop?:number}
export type CoinThrow={id:number;player:string;x:number;y:number;z:number;left:number}
export const seats:Seat[]
export function seatAvailable(seat:Seat|undefined,open?:Doors):boolean
export function nearbySeat(player:Position,open:Doors,taken:ReadonlySet<number>):number
export function standFrom(seat:Seat,open:Doors):Position|null
export function nearFountain(player:Position):boolean
export function chooseInteraction(player:Position,cars:readonly (Car&{id:number})[],players:readonly {hp:number;car?:number;seat?:number;sitting?:number}[],open:Doors,yaw?:number):({kind:'car';id:number;seat:number}|{kind:'seat'|'warp'|'door'|'fountain';id:number})|undefined
