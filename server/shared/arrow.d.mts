export const arrowDamage:number, arrowCooldown:number, arrowRange:number, arrowChase:number, arrowHitRadius:number
export type ArrowBody={x:number;y:number;z:number;vx:number;vy:number;vz:number;boost?:number}
// A flying arrow in the snapshot: id = owner's player id, target = player id being chased ('' = home).
// mode: 'rest' riding along beside its owner, 'chase' after target, 'steer' flown by its owner (no harm), 'home' flying back.
export type ArrowMode='rest'|'chase'|'steer'|'home'
export type Arrow=ArrowBody&{id:string;target:string;mode:ArrowMode}
export function arrowRest(x:number,y:number,z:number,yaw:number,time:number):{x:number;y:number;z:number}
export function arrowStep(a:ArrowBody,tx:number,ty:number,tz:number,dt:number,home?:boolean):number
export function arrowFollow(a:ArrowBody,rx:number,ry:number,rz:number,ovx:number,ovy:number,ovz:number,dt:number):void
export function arrowSettle(a:ArrowBody,rx:number,ry:number,rz:number,dt:number):void
export function segmentDistance(ax:number,ay:number,az:number,bx:number,by:number,bz:number,px:number,py:number,pz:number):number
