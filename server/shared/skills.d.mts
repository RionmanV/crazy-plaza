export type SkillName='lightning'
export interface SkillRule {name:string;detail:string;damage:number;radius:number;range:number;delay:number;cooldown:number;knock:number;smash?:number}
export const skillSlots:number
export const skills:Record<SkillName,SkillRule>
export const skillNames:SkillName[]
export function castTarget(skill:SkillName,x:number,z:number,tx:number,tz:number):{x:number;z:number}
