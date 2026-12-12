type Box={x:number;z:number;w:number;d:number}
export const dealerShop:Box&{height:number;wall:number;doorHalf:number;label:string}
export const dealerFront:number
export const dealerDesk:Box&{top:number}
export const dealerBot:{x:number;z:number;yaw:number;name:string;color:number}
export const dealerReach:number
export const displayCars:{kind:'retona'|'car';x:number;z:number;yaw:number}[]
export const dealerItems:Record<string,string>
export type DealerEntry={item:string;price:number}
export const defaultDealer:DealerEntry[]
export function inDealerShop(x:number,z:number,grow?:number):boolean
export const dealerSolids:{x:number;z:number;w?:number;d?:number;r?:number;top:number;bottom?:number}[]
export function nearDealer(p:{x:number;z:number;y?:number}):boolean
export function normalizeDealer(list:unknown):DealerEntry[]|null
