export type ShopKind='mart'|'gacha'
export const gachaStations:readonly [number,number][]
export const gachaLocations:readonly {x:number;z:number;slot:number;shopIndex:number}[]
export function inGachaShop(x:number,z:number):boolean
export function canUseGacha(player:{x:number;z:number;y?:number},index:number):boolean
export type Good={kind:'weapon';item:string;name:string;price:number}
export type Shop={kind:ShopKind;x:number;z:number;w?:number;d?:number;r?:number;goods:string[];
 counter:{x:number;z:number;w:number;d:number};merchant:{x:number;z:number};machines?:[number,number][]}
export type ShopBox={x:number;z:number;w:number;d:number;yaw?:number}
export const goods:Record<string,Good>
export const shopKinds:Record<ShopKind,{name:string;merchant:string}>
export const shopWall:number
export const shopHeight:number
export const shopDoorHalf:number
export const shops:Shop[]
export const baseShops:Shop[]
export function nearGachaLocation(player:{x:number;z:number;y?:number},at:typeof gachaLocations[number]):boolean
export function octagonSide(r:number):number
export function shopPoint(shop:Shop,x:number,z:number):[number,number]
export function shopWalls(shop:Shop):ShopBox[]
export function shopSolids(shop:Shop):({x:number;z:number;w:number;d:number;yaw?:number;top?:number}|{x:number;z:number;r:number})[]
export function shopAt(x:number,z:number,margin?:number):number
export function counterNear(x:number,z:number,y?:number):number
