import type {Apparel} from './apparel.mjs'
export type FlightMode='bamboo'|'iron'
type Body={x:number;z:number;y:number;vy:number;bounced?:boolean}
export const flightLimit:number
export const flightProfiles:Record<FlightMode,{limit:number;speed:number;boostSpeed:number;vertical:number}>
export function flightMode(tool:string,clothing?:Apparel):FlightMode|null
export function flightTap(state:{flying:boolean;tap:number;vy:number;thrust?:number},time:number):void
export function flightStep(state:Body&{flying:boolean;tap:number},x:number,z:number,up:boolean,down:boolean,time:number,dt:number,open?:ArrayLike<unknown>,mode?:FlightMode):void
export function fallFromFlight(state:Body,dt:number,open?:ArrayLike<unknown>):void
export function flightGrounded(state:Body,open?:ArrayLike<unknown>):boolean

export function flightMotion(state:{thrust?:number},mode:FlightMode,x:number,z:number,run:boolean,dt:number):{x:number;z:number;heading?:number}
