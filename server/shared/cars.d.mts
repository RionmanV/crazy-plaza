import type {ParkWave} from './waterpark.mjs'
export type VehicleKind='camper'|'bus'|'car'|'taxi'|'bike'|'retona'|'cybertruck'|'bicycle'|'scooter'|'boat'|'tube'|'dolphin'|'raft'
export type RideMotion={course?:number;cycle?:number;standing?:boolean;pedaling?:boolean;pushCoast?:boolean;backPushing?:boolean;reverseCycle?:number;parkSurf?:number}
export type Car={b1?:boolean;kind?:string;display?:boolean;x:number;z:number;yaw:number;speed?:number;vx?:number;vz?:number;spin?:number;heldBy?:string|null}&RideMotion
export type VehicleSpec={w:number;l:number;radius:number;offsets:number[];seats:number;mass:number;top:number;reverse:number;accel:number;brake:number;coast:number;turn:number;seatsAt:[number,number][]}
export const vehicles:Record<VehicleKind,VehicleSpec>;
export const carSpawns:readonly {kind:VehicleKind;x:number;z:number;yaw:number;display?:boolean}[];
export const baseCarSpawns:typeof carSpawns;
export function specOf(car:{kind?:string}):VehicleSpec;
export function carBlocked(car:Car,x?:number,z?:number,yaw?:number,open?:ArrayLike<unknown>):boolean;
export function canReachCar(player:{x:number;z:number;y:number},car:{x:number;z:number},doors?:ArrayLike<unknown>):boolean;
export function exitCar(car:Car,doors?:ArrayLike<unknown>,seat?:number):{x:number;z:number;y?:number}|null;
export function isAquatic(car:{kind?:string}):boolean;
export function isTube(car:{kind?:string}):boolean;
export function aquaticY(car:{x:number;z:number;parkSurf?:number;course?:number}):number;
export function onRapids(car:{course?:number}):boolean;
export const paddleSprint:number;
export function surfCraft(car:Car,wave:ParkWave|null,dt:number,open?:ArrayLike<unknown>):void;
export function seatNear(player:{x:number;z:number},car:Car):number;
export function freeSeat(player:{x:number;z:number},car:Car,taken:ReadonlySet<number>):number;
export function velocityOf(car:Car):{x:number;z:number};
export function driveCar(car:Car,gas:number,steer:number,dt:number,open?:ArrayLike<unknown>,parked?:boolean,hitProp?:(id:number,vx:number,vz:number)=>boolean,sprint?:boolean,motion?:{x:number;z:number}):number;
export function bumpVehicles(cars:Car[],open?:ArrayLike<unknown>):[number,number,number,number,number][];
export function carOverlap(x:number,z:number,car:Car,margin?:number):{x:number;z:number}|null;
export function pushFromCars(position:{x:number;z:number;y?:number},cars:readonly Car[],open?:ArrayLike<unknown>):void;

export function seatLayout(...rows:[number,number][][]):[number,number][];
export function seatLabel(seat:number,car?:{kind?:string}):string;
export function hasHorn(car:{kind?:string}):boolean;
export function canBeam(car:{kind?:string}):boolean;
export function vehicleName(kind?:string):string;
export const scooterSpeed:{startPush:number;stopPush:number};
export type BusSpot={side:number;along:number}
export function selfDriving(car:{kind?:string}|undefined|null):boolean;
export function isBus(car:{kind?:string}|undefined|null):boolean;
export const busInside:{floor:number;halfW:number;halfL:number;reach:number;doorAlong:number};
export const busDoorInside:BusSpot;
export const camperInside:typeof busInside;
export const camperLightSwitch:BusSpot;
export function hasCabin(car:{kind?:string}|null|undefined):boolean;
export function cabinFloor(car?:{kind?:string}):number;
export function cabinDoorInside(car?:{kind?:string}):BusSpot;
export function atCamperLight(car:{kind?:string}|null|undefined,spot:BusSpot):boolean;
export function canEnterCamper(player:{x:number;z:number;y?:number},car:Car):boolean;
export function busToWorld(car:{x:number;z:number;yaw:number;kind?:string},side:number,along:number):{x:number;z:number};
export function worldToBus(car:{x:number;z:number;yaw:number;kind?:string},x:number,z:number):BusSpot;
export function busDoorOutside(car:{x:number;z:number;yaw:number;kind?:string}):{x:number;z:number};
export function busFloorFree(side:number,along:number,car?:{kind?:string}):boolean;
export function busWalk(car:{yaw:number;kind?:string},spot:BusSpot,dx:number,dz:number):BusSpot;
export function atBusDoorInside(spot:BusSpot,car?:{kind?:string}):boolean;
export function atBusDoorOutside(player:{x:number;z:number;y?:number},car:{x:number;z:number;yaw:number;kind?:string}):boolean;
export function busSeatNear(spot:BusSpot,taken:ReadonlySet<number>,car?:Car,aim?:number):number;
export function busStandFrom(seat:number,car?:{kind?:string}):BusSpot;
export function camperRestSeat(car:{kind?:string}|undefined|null,seat:number):boolean;
export function camperBedSeat(car:{kind?:string}|undefined|null,seat:number):boolean;
export function camperTarget(car:Car,spot:BusSpot,taken:ReadonlySet<number>,aim?:number,front?:boolean|'use'):{kind:'seat';seat:number}|{kind:'light'}|{kind:'exit'}|undefined;

export type OwnedCarId='myCar'|'myBike'|'myRetona'|'myCybertruck'|'myBicycle'|'myScooter'|'myCamper'
export const ownedCars:Record<OwnedCarId,VehicleKind>
