export const taxiRules:Readonly<{count:number;base:number;perMeter:number;lane:number;cruise:number;board:number;wait:number;warnAt:number;chaseAt:number;rams:number;giveUp:number;chaseFor:number;shootRange:number}>
export function taxiFare(meters:number):number
export const taxiLoop:readonly [number,number][]
export const taxiStarts:readonly {x:number;z:number;yaw:number;at:number}[]
export function nearestOnLoop(x:number,z:number):number
// What screens see on a taxi (car.taxi).
export type TaxiView={mode:'cruise'|'pickup'|'wait'|'ride'|'arrived'|'suspect'|'chase'|'shoot'|'return';fare:number;passenger:string|null;caller:string|null;goal:[number,number]|null;paid:boolean}
