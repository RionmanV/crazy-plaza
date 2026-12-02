export type ApparelSlot='hat'|'top'
export type ApparelId='straw'|'leather'|'ironHelmet'|'ironSuit'
export type Apparel={hat:'straw'|'ironHelmet'|null;top:'leather'|'ironSuit'|null}
export const apparel:Record<ApparelId,{slot:ApparelSlot;name:string;icon:string;detail?:string;stats:{defense:number;health:number}}>
export function normalizeApparel(value:unknown):Apparel
export function apparelStats(loadout:unknown):{defense:number;health:number}
export function damageAfterDefense(damage:number,defense:number):number
