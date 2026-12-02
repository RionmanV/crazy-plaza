export const carSpawns:readonly {x:number;z:number}[];
export const carSpeed:number;
export function canReachCar(player:{x:number;z:number;y:number},car:{x:number;z:number},doors?:ArrayLike<unknown>):boolean;
export function exitCar(car:{x:number;z:number;yaw:number},doors?:ArrayLike<unknown>):{x:number;z:number}|null;
export function seatNear(player:{x:number;z:number},car:{x:number;z:number;yaw:number}):number;
export function steerCar(yaw:number,x:number,z:number,dt:number):number;
