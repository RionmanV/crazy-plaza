import type {Car} from './cars.mjs'
import type {PlaygroundPose} from './playground-motion.mjs'
import type {Building} from './buildings.mjs'
type Position={x:number;y:number;z:number}
type Doors=ArrayLike<unknown>&{knocked?:ReadonlySet<number>}
export type Seat=Position&{yaw:number;reach:number;kind:'bench'|'stool'|'bed'|'horse'|'swing'|'seesaw'|'spinner'|'cafeChair'|'chair'|'cannon'|'wardrobe';cannon?:number;tent?:boolean;treeBed?:boolean;sunbed?:boolean;nap?:boolean;sofa?:boolean;prop?:number;table?:number;horse?:number;site?:number;ride?:number;end?:number;slot?:number;minY?:number;building?:Building;clearY?:number;clearRun?:number;exitSide?:number;level?:number}
export const carouselSpeed:number
export const horseRing:number
export const horseCount:number
export const horseGripZ:number
export function carouselAngleAt(ms:number):number
export function horseLift(i:number,angle:number):number
export function carouselAngle():number
export function horsePlace(i:number,angle:number):Position&{yaw:number}
export function turnCarousel(angle:number):void
export const swingFrame:{x:number;z:number;half:number;top:number;rope:number}
export const seesaw:{x:number;z:number;half:number;pivot:number}
export const roundabout:{x:number;z:number;r:number;ring:number;top:number}
export const swingXs:number[]
export const rideStates:PlaygroundPose[]
export const rideState:PlaygroundPose
export const firstRideSeat:number
export function moveRides(pose?:PlaygroundPose,site?:number):void
export type CoinThrow={id:number;player:string;x:number;y:number;z:number;left:number}
export const seats:Seat[]
export function buildingSeats(b:Building):Seat[]
export const firstCannonSeat:number
export function seatIndexForSnapshot(player:(Position&{sitting?:number;sittingCannon?:number})|undefined):number
export function aimCannons(yaws:readonly number[]):void
export function seatAvailable(seat:Seat|undefined,open?:Doors):boolean
export function nearbySeat(player:Position,open:Doors,taken:ReadonlySet<number>):number
export function standFrom(seat:Seat,open:Doors):Position|null
export function nearFountain(player:Position):boolean
type Actor={hp:number;car?:number;seat?:number;sitting?:number;npc?:string;angry?:boolean;x:number;z:number;y?:number}
export const campfires:readonly {x:number;z:number;r:number}[]
export function chooseVehicle<C extends Car&{id:number}>(player:Position,cars:readonly C[],players:readonly Actor[],open:Doors,yaw?:number,mayTakeSeat?:(car:C,seat:number)=>boolean):{kind:'car';id:number;seat:number}|undefined
export function canReachOutdoorParking(player:Position,spot:import('./realty.mjs').ParkingSpot|undefined):boolean
export function chooseInteraction(player:Position&{id?:string},players:readonly Actor[],open:Doors,yaw?:number,vehicles?:readonly (Car&{id:number})[]):{kind:'dealer'|'hall'|'parking'|'villaFixture'|'villaPole'|'seat'|'door'|'fountain'|'shop'|'gachaMachine'|'talk'|'campfire'|'marshmallow'|'tube'|'food'|'grandma'|'bell'|'kettle'|'clerk'|'npc'|'swingPush'|'assistant'|'aiduck'|'mansionLift'|'mansionFixture'|'mansionGarage'|'observatoryLift'|'apartmentLift'|'apartmentTv'|'mine'|'smith'|'oreDealer'|'hideTrader'|'wildlifeLoot';id:number;x:number;z:number}|undefined
