export type SkillName='carry'|'toss'|'kick'|'swap'|'giant'|'spring'|'haste'|'lightning'|'wave'|'firework'|'iceAge'|'blink'|'stealth'
export interface SkillRule {name:string;detail:string;damage:number;radius:number;range:number;delay:number;cooldown:number;knock:number;smash?:number
 // Skills that travel (the wave): units per second from the caster towards the target.
 speed?:number
 // Skills that freeze (아이스 에이지): how long (ms) everyone caught stays frozen.
 freeze?:number
 moveMultiplier?:number
 duration?:number}
export const skillSlots:number
export const skills:Record<SkillName,SkillRule>
export const skillNames:SkillName[]
export function castTarget(skill:SkillName,x:number,z:number,tx:number,tz:number):{x:number;z:number}
