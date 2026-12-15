export type BusStop={x:number;z:number;yaw:number;number:number;name:string}
export type BusLine={number:number;color:string;stops:number[]}
export const busRules:{fare:number;dwell:number;top:number;reach:number}
export const baseBusStops:readonly BusStop[]
export const busStops:readonly BusStop[]
export const busStopByNumber:ReadonlyMap<number,BusStop>
export const busLines:readonly BusLine[]
export function busLineName(n:number):string
