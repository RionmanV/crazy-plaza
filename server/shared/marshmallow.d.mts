export const roastTime:number
export const roastReach:number
export const tubReach:number
export function tubNear(x:number,z:number):number
export function fireNear(x:number,z:number,fires:readonly boolean[],y?:number):number
export function roastStage(roast:number):'raw'|'golden'|'toasted'|'burnt'
export function roastName(roast:number):string
export function snackHeal(roast:number):number
export function snackPop(roast:number):string
export function roastColor(roast:number):number
