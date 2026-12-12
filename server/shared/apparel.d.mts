import type {FashionHatId,FashionTopId,FashionId} from './fashion.mjs'
export type ApparelSlot='hat'|'top'|'face'|'neck'
export const apparelSlots:readonly ApparelSlot[]
export const headSlots:readonly ApparelSlot[]
export function bagSlot(id:ApparelId):'hat'|'top'
export type ApparelId=FashionId|'straw'|'leather'|'ironHelmet'|'ironSuit'|'jetHelmet'|'jetSuit'|'padding'|'santaHat'|'santaSuit'|'sunglasses'|'roundGlasses'|'aiGlasses'|'scarf'|'furCoat'|'headset'
export type Apparel={hat:FashionHatId|'straw'|'ironHelmet'|'jetHelmet'|'santaHat'|'headset'|null;top:FashionTopId|'leather'|'ironSuit'|'jetSuit'|'padding'|'santaSuit'|'furCoat'|null;face:'sunglasses'|'roundGlasses'|'aiGlasses'|null;neck:'scarf'|null}
export function hasJetSet(clothing?:Apparel):boolean
export const jetSet:Readonly<{walk:number;run:number;jump:number;toggleCooldown:number;hitCooldown:number;damage:number}>
export const apparel:Record<ApparelId,{slot:ApparelSlot;name:string;icon:string;detail?:string;stats:{defense:number;health:number}}>
export function normalizeApparel(value:unknown):Apparel
export function apparelStats(loadout:unknown):{defense:number;health:number}
export function damageAfterDefense(damage:number,defense:number):number
