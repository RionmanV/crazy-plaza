import type {Apparel} from './apparel.mjs'
export type FlightMode='bamboo'|'iron'
type Body={x:number;z:number;y:number;vy:number;bounced?:boolean}
type FlightState={flying:boolean;tap:number;thrust?:number;bambooCharge?:number}
export const bambooCapacity:number
export function bambooCharge(state:FlightState,mode:FlightMode|null,dt:number):void
export const flightLimit:number
export const flightProfiles:Record<FlightMode,{limit:number;speed:number;boostSpeed:number;vertical:number}>
export function flightMode(tool:string,clothing?:Apparel):FlightMode|null
export function flightTap(state:{flying:boolean;tap:number;vy:number;thrust?:number},time:number):void
export function flightStep(state:Body&{flying:boolean;tap:number;thrust?:number},x:number,z:number,up:boolean,down:boolean,time:number,dt:number,open?:ArrayLike<unknown>,mode?:FlightMode,run?:boolean):number|undefined
export function fallFromFlight(state:Body,dt:number,open?:ArrayLike<unknown>,diveHeld?:boolean,umbrella?:boolean):void
export function flightGrounded(state:Body,open?:ArrayLike<unknown>):boolean

export function flightClear(x:number,z:number,y:number,open?:ArrayLike<unknown>):boolean
export function canToggleFlight(state:Body&{flying:boolean;bambooCharge?:number},mode:FlightMode|null,open?:ArrayLike<unknown>):boolean
