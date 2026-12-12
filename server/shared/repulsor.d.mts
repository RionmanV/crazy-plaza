export const repulsor:{
 bolt:{range:number;speed:number;damage:number;cooldown:number}
 beam:{range:number;damage:number;interval:number;cooldown:number}
 radius:number;holdTime:number
}
export type RepulsorBolt={id:number;by:string;x:number;y:number;z:number;ux:number;uy:number;uz:number}
export type RepulsorBeam={by:string;x:number;y:number;z:number;tx:number;ty:number;tz:number}
export type RepulsorImpact={id:number;x:number;y:number;z:number;left:number}
