export type Circle = {x:number;z:number;r:number}
export type Ribbon = {width:number;color:string;points:number[][];kind?:string;editor?:boolean;ring?:boolean;lanes?:number;layer?:import('./map-layout.mjs').RoadLayer}
export const halfSize:number
export const roads:Ribbon[]
export const baseRoads:Ribbon[]
export const river:Ribbon&{bank:number}
export const lakeIds:readonly ('starlightLake'|'reedsLake')[]
export const riverBankBounds:{x0:number;x1:number;z0:number;z1:number}
export function watersFor(layout?:import('./map-layout.mjs').Layout):{lakes:(Circle&{label:string})[];river:typeof river;bridges:Bridge[]}
export function riverHandles(layout?:import('./map-layout.mjs').Layout):[number,number][]
export type Bridge={x:number;z:number;width:number;length:number;yaw:number}
export const bridges:Bridge[]
export function onBridge(x:number,z:number,margin?:number):boolean
export const gateway:Circle
import type {Blob} from './blob.mjs'
export const jungleArea:Blob
export const cityArea:Blob
export function inJungle(x:number,z:number,margin?:number):boolean
export function inCity(x:number,z:number,margin?:number):boolean
export const lakes:(Circle&{label:string})[]
export const lakeBank:number
export const lakeDocks:{x:number;z:number;w:number;d:number}[]
export const trampolinePark:Circle
export const stepPiano:{x:number;z:number;w:number;d:number;top:number;label:string;color:string}
export type PianoKey={note:number;black:boolean;x:number;z:number;w:number;d:number}
export const pianoKeys:PianoKey[]
export function pianoKeyAt(x:number,y:number,z:number):PianoKey|undefined
export const stage:{x:number;z:number;w:number;d:number}
export const carousel:Circle
export const playground:Circle
export const swingFrame:{x:number;z:number;half:number;top:number;rope:number}
export const seesaw:{x:number;z:number;half:number;pivot:number}
export const roundabout:{x:number;z:number;r:number;ring:number;top:number}
export const maze:{x:number;z:number;half:number;cell:number;height:number}
export const flowerClock:Circle
export const waterGarden:{x:number;z:number;w:number;d:number}
export const marsh:Circle
export const camp:Circle,jungleCamp:Circle,camps:Circle[],treeHouses:{x:number;y:number;z:number}[]
export const windField:Circle&{dx:number;dz:number}
export const tents:number[][]
export const windmill:Circle
export const ledges:({x:number;z:number;w:number;d:number;top:number;kind?:string})[]
export const boulders:number[][]
export const baseBoulders:number[][]
export const bouncePads:(Circle&{velocity:number})[]
export const springs:Circle[]
export const mudPatches:Circle[]
export const terrainRegions:(Circle&{label:string;color:string})[]
export function sampleCurve(points:number[][],step?:number):number[][]
export function isNearRoad(x:number,z:number,clearance:number):boolean
export function riverFlow(x:number,z:number,underBridge?:boolean):{x:number;z:number}|null
export function inCircle(x:number,z:number,spot:Circle):boolean
export function bounceAt(x:number,z:number):(Circle&{velocity:number})|undefined
export const bouncePadTop:number
export function springAt(x:number,z:number):boolean
export function mudAt(x:number,z:number):boolean
export function onPath(x:number,z:number):boolean
export function rightLaneAt(x:number,z:number,forwardX:number,forwardZ:number,halfCar:number):[number,number]|null
export const pathBoost:number
export type EditableRoad={key:string;name?:string;width:number;color:string;points:[number,number][];kind:'paved'|'asphalt';drive?:boolean;closed?:boolean}
export type RoadSpec={key?:string;width:number;color:string;points:number[][];kind?:'trail';asphalt?:boolean;asphaltWidth?:number;lanes?:number;drive?:boolean;closed?:boolean;layer?:import('./map-layout.mjs').RoadLayer}
export const editableRoads:EditableRoad[]
export function editRoadSpec(spec:RoadSpec,change:import('./map-layout.mjs').BaseRoadEdit|undefined):RoadSpec|null
export function layPlazaRoads(specs:RoadSpec[],layout?:import('./map-layout.mjs').Layout):Ribbon[]
export function plazaRoadsFor(layout:import('./map-layout.mjs').Layout,ring?:number[][]):RoadSpec[]
export function nearestOnLines(x:number,z:number,lines:readonly (readonly (readonly number[])[])[]):[number,number]|undefined
export function mansionApproach(front:[number,number],lines:readonly (readonly (readonly number[])[])[]):number[][]
export const ringRoad:EditableRoad&{closed:true}
export const defaultPlazaRing:[number,number][]
export const plazaRing:[number,number][]
export function closedCurve(points:readonly (readonly number[])[],step?:number):number[][]

export const playOffsets:{x:number;z:number}[]
