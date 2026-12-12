export const assistant:{name:string;price:number;desks:[number,number][];deskYaw:number;health:number;weapon:string;reach:number;catchUp:number;guardFor:number;chaseFar:number;fetchFrom:[number,number];hireFor:number}
export type AssistantOrder='follow'|'stay'|'guard'|'unguard'|'wheel'|'nowheel'|'fetch'|'fire'
export const assistantOrders:AssistantOrder[]
