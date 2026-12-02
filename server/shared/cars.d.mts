type Car={x:number;z:number;yaw:number;speed?:number}
export const carSpawns:readonly {x:number;z:number;yaw:number}[];
export const carSize:{w:number;l:number};
export const carTop:number;
export const carReverse:number;
export function carBlocked(x:number,z:number,yaw:number,open?:ArrayLike<unknown>,others?:readonly Car[]):boolean;
export function canReachCar(player:{x:number;z:number;y:number},car:{x:number;z:number},doors?:ArrayLike<unknown>):boolean;
export function exitCar(car:Car,doors?:ArrayLike<unknown>,seat?:number):{x:number;z:number}|null;
export function seatNear(player:{x:number;z:number},car:Car):number;
export function driveCar(car:Car,gas:number,steer:number,dt:number,open?:ArrayLike<unknown>,others?:readonly Car[]):number;
export function carOverlap(x:number,z:number,car:Car,margin?:number):{x:number;z:number}|null;
export function pushFromCars(position:{x:number;z:number;y?:number},cars:readonly Car[],open?:ArrayLike<unknown>):void;
