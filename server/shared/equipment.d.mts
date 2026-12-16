export const paintLife:number, paintRadius:number, paintLimit:number, hookRange:number, hookCooldown:number
export type ToolName='umbrella'|'bell'|'uziTool'|'glockTool'|'hook'|'bamboo'|'arrow'|'rewind'|'decoy'|'magnet'|'banana'|'portal'
export const tools:Record<ToolName,{name:string;detail:string}>
export const gadgets:{
 rewind:{back:number;keep:number;every:number;cooldown:number}
 decoy:{life:number;cooldown:number}
 magnet:{range:number;pull:number;hold:number;blast:number;blastRange:number;lift:number;cooldown:number}
 banana:{max:number;life:number;radius:number;slip:number;spin:number;safe:number;cooldown:number}
 portal:{range:number;gap:number;width:number;height:number;floorRadius:number;minOut:number;maxOut:number;cooldown:number}
}
export type Paint={id:number;owner:string;x:number;z:number;hue:number;radius?:number;left:number}
export type Hook={id:number;x:number;y:number;z:number;tx:number;ty:number;tz:number;target?:string}
export function rollStep(state:{yaw:number;speed:number},gas:number,steer:number,dt:number,stars?:number):{x:number;z:number}
export function paintStep(state:{x:number;z:number;slipX:number;slipZ:number},patches:readonly Paint[],id:string,x:number,z:number,dt:number):{x:number;z:number}
