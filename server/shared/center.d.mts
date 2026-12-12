import type {Building} from './buildings.mjs'
export type ClerkId='attendance'|'chief'|'tips'
export type Clerk={id:ClerkId;name:string;x:number;z:number;yaw:number;color:number;localX:number}
export const center:Building
export const centerDesk:{x:number;z:number;w:number;d:number;top:number;screenTop:number}
export const clerkReach:number
export const clerks:Clerk[]
