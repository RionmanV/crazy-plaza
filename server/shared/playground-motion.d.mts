import type {Seat} from './plaza-interactions.mjs'
export const swingAirDrag:number
export function wrapSwing(angle:number):number
export type PlaygroundPose={swings:number[];swingRates:number[];tilt:number;tiltRate:number;turn:number;spinRate:number}
type Playground=PlaygroundPose&{kick:number;kickLeft:number;pushReady:number[]}
export function createPlayground():Playground
export function stepPlayground(state:Playground,dt:number,controls:readonly {seat:Seat;gas:number;steer:number}[]):void
export function pushSeesaw(state:Playground,end:number):boolean
export function pushSwing(state:Playground,index:number,time:number):boolean
export function swingLaunch(state:PlaygroundPose,index:number,rope:number):{vy:number;swingCarry:number;swingCarryX:number}
export const spinFlingFrom:number
export function spinnerLaunch(state:PlaygroundPose,seat:{x:number;z:number},centre:{x:number;z:number}):{vy:number;swingCarry:number;swingCarryX:number}
