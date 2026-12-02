export const paintLife:number, paintRadius:number, paintLimit:number, hookRange:number, hookCooldown:number
export type ToolName='hook'|'bamboo'
export const tools:Record<ToolName,{name:string;detail:string}>
export type Paint={id:number;owner:string;x:number;z:number;hue:number;left:number}
export type Hook={id:number;x:number;z:number;tx:number;tz:number;left:number}
export function rollStep(state:{yaw:number;speed:number},gas:number,steer:number,dt:number):{x:number;z:number}
export function paintStep(state:{x:number;z:number;slipX:number;slipZ:number},patches:readonly Paint[],id:string,x:number,z:number,dt:number):{x:number;z:number}
