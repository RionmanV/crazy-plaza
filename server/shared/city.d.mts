import type {Building} from './buildings.mjs'
import type {Blob} from './blob.mjs'
export type Rect={x0:number;x1:number;z0:number;z1:number;x:number;z:number}
export type Box={x:number;z:number;w:number;d:number;yaw?:number}
export const cityArea:Blob
export function ringPoint(a:number):[number,number]
export function ringX(z:number,side:number):number
export const cityRoadSpecs:import('./terrain.mjs').RoadSpec[]
export function inCity(x:number,z:number,margin?:number):boolean
export function corners(o:Box,grow?:number):number[][]
export function boxesTouch(a:Box,b:Box,gap?:number):boolean
export const park:Rect
export const buildings:Building[]
export const baseCityScenery:readonly {kind:'tree';x:number;z:number}[]
export function buildingAt(x:number,z:number,grow?:number):number
export const parkingSpots:{x:number;z:number;yaw:number}[]
export const parkFountain:{x:number;z:number;r:number}
export const parkTrees:number[][]
export const parkBenches:number[][]
export const parkLamps:number[][]
export const cityObstacles:object[]
export const cityRegions:{x:number;z:number;label:string;small?:boolean}[]
