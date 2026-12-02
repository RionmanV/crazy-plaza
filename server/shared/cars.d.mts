export type VehicleKind='car'|'bike'|'retona'
export type Car={kind?:string;x:number;z:number;yaw:number;speed?:number;vx?:number;vz?:number;spin?:number}
export type VehicleSpec={w:number;l:number;radius:number;offsets:number[];seats:number;mass:number;top:number;reverse:number;accel:number;brake:number;coast:number;turn:number;seatsAt:[number,number][]}
export const vehicles:Record<VehicleKind,VehicleSpec>;
export const carSpawns:readonly {kind:VehicleKind;x:number;z:number;yaw:number}[];
export function specOf(car:{kind?:string}):VehicleSpec;
export function carBlocked(car:Car,x?:number,z?:number,yaw?:number,open?:ArrayLike<unknown>):boolean;
export function canReachCar(player:{x:number;z:number;y:number},car:{x:number;z:number},doors?:ArrayLike<unknown>):boolean;
export function exitCar(car:Car,doors?:ArrayLike<unknown>,seat?:number):{x:number;z:number}|null;
export function seatNear(player:{x:number;z:number},car:Car):number;
export function freeSeat(player:{x:number;z:number},car:Car,taken:ReadonlySet<number>):number;
export function velocityOf(car:Car):{x:number;z:number};
export function driveCar(car:Car,gas:number,steer:number,dt:number,open?:ArrayLike<unknown>,parked?:boolean):number;
export function bumpVehicles(cars:Car[],open?:ArrayLike<unknown>):[number,number,number][];
export function carOverlap(x:number,z:number,car:Car,margin?:number):{x:number;z:number}|null;
export function pushFromCars(position:{x:number;z:number;y?:number},cars:readonly Car[],open?:ArrayLike<unknown>):void;

export function seatLayout(...rows:[number,number][][]):[number,number][];
export function seatLabel(seat:number):string;
export function hasHorn(car:{kind?:string}):boolean;
