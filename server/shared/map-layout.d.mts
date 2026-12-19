import type {VehicleKind} from './cars.mjs'
export type LandVehicle=Exclude<VehicleKind,'boat'|'tube'|'dolphin'|'raft'>
export type ShopType='mart'|'gacha'|'realty'|'apparel'|'skills'|'dojo'
export type RoadType='paved'|'asphalt'|'trail'
export type Point={x:number;z:number}
export type VehiclePosition=Point&{yaw:number}
export type SceneryKind='tree'|'bench'|'lamp'|'boulder'|'bush'|'building'|'hydrant'|'bin'|'busStop'|'trafficLight'
export type HousePosition=Point&{style?:number}
export type DecorKind='tree'|'boulder'|'bush'|'grass'|'bench'|'lamp'
export const decorKinds:readonly DecorKind[]
export const maxMansions:number
export type WildlifeKind='tiger'|'leopard'|'bear'
export const wildlifeKinds:readonly WildlifeKind[]
export type Placement=Point&({id:string;kind:'home'|'mansion';number:number;style?:number}|{id:string;kind:DecorKind|WildlifeKind;yaw:number}|{id:string;kind:'house';style?:number}|{id:string;kind:'villa';number?:number}|{id:string;kind:'apartmentA'|'apartmentB'}|{id:string;kind:LandVehicle|ShopType;yaw:number})
export type RoadLayer=-2|-1|0|1|2
export type RoadPlacement={id:string;kind:RoadType;width:number;lanes?:number;layer?:RoadLayer;curve?:boolean;closed?:boolean;points:[number,number][]}
export type LandmarkId='observatory'|'stepPiano'|'trampolinePark'|'stage'|'carousel'|'playground'|'maze'|'flowerClock'|'waterGarden'|'starlightLake'|'reedsLake'|'pond'|'camp'|'mine'|'windmill'|'eastSpring'|'forestSpring'|'botShop'|'dealerShop'|'boardCafe'|'center'|'dungeon'|'napCarpet'|'christmasTree'|'charity'|'market'|'arena'|'fountain'
export type HomeId=`park-${number}`|'villa1'|'villa2'|'villa3'|'mansion'
export type FixedNpcId='bell'|'grandma'
export const fixedNpcIds:readonly FixedNpcId[]
export function fixedNpcAt(id:FixedNpcId,layout?:Layout):Point
export function objectRemoved(layout:Layout,source:string,id:string):boolean
export type Layout={version:1;removed?:string[];homeInfo?:Record<string,{name?:string;realty?:string}>;realtyNames?:Record<string,string>;npcs?:Partial<Record<FixedNpcId,Point>>;houses:Record<string,HousePosition>;vehicles:Record<string,VehiclePosition>;additions:Placement[];shops:Partial<Record<ShopType,Point&{yaw?:number}>>;roads:RoadPlacement[];homes:Partial<Record<HomeId,Point>>;baseRoads:Record<string,BaseRoadEdit>;landmarks:Partial<Record<LandmarkId,Point>>;scenery:Record<string,Point&{yaw?:number}>;jungle?:Record<string,Point>;river?:{width?:number;points?:[number,number][]}}
export type BaseRoadKind='paved'|'asphalt'
export type BaseRoadEdit={removed?:true;points?:[number,number][];width?:number;lanes?:number;kind?:BaseRoadKind;layer?:RoadLayer}
export type Spawn=VehiclePosition&{kind:VehicleKind;display?:boolean}
export const landVehicles:readonly LandVehicle[]
export const houseStyles:readonly string[]
export const retiredHousingKinds:readonly string[]
export const shopTypes:readonly ShopType[]
export const roadTypes:Record<RoadType,string>
export const roadLayers:readonly RoadLayer[]
export const maxRoadLanes:number
export const maxAsphaltWidth:number
export function asphaltWidthForLanes(lanes:number):number
export const mapHalfSize:number
export function insideMap(x:number,z:number,margin?:number,radius?:number):boolean
export function clampMapPoint(x:number,z:number,margin?:number):Point
export const riverWidth:{default:number;min:number;max:number}
export function riverMouths(layout:Pick<Layout,'landmarks'>):[number,number][]
export const storedMapLayout:Layout
export function houseKey(home:readonly number[]):string
export function vehicleKey(vehicle:Spawn):string
export function editableVehicle(vehicle:Spawn):vehicle is Spawn&{kind:LandVehicle}
export function readLayout(input:unknown, limit:number):Layout
export function applyHouses(base:number[][],protectedKeys:ReadonlySet<string>,layout:Layout):number[][]
export function applyVehicles(base:Spawn[],layout:Layout):Spawn[]
export function applyShops<T extends Point&{kind:ShopType;yaw?:number}>(base:T[],layout:Layout,rotatable?:boolean):T[]
export const homeTypes:{villa:{name:string};mansion:{name:string}}
export const apartmentTypes:Record<'apartmentA'|'apartmentB',{name:string}>
export const maxApartments:number
export const maxVillas:number
export function roadPath(points:readonly (readonly number[])[],curve?:boolean,step?:number,closed?:boolean):[number,number][]
export function applyVillas(base:readonly Point[],layout:Layout):(Point&{number:number})[]
export function roadKey(points:readonly (readonly number[])[]):string
export const baseRoadKinds:readonly BaseRoadKind[]
export const landmarkTypes:Record<LandmarkId,{name:string;x:number;z:number;half:number}>
export const landmarkIds:LandmarkId[]
export const namedRoads:Record<string,{name:string;closed?:boolean;minWidth?:number;maxWidth?:number}>
export function landmarkAt(id:LandmarkId,layout?:Layout):{x:number;z:number;dx:number;dz:number}
export function landmarkPosition(id:LandmarkId,layout?:Layout):Point
export function sceneryKey(kind:SceneryKind,x:number,z:number):string
export function sceneryAt(kind:SceneryKind,x:number,z:number,layout?:Layout):(Point&{yaw?:number})|undefined
export function namedRoad(key:string):{name:string;closed?:boolean;minWidth?:number;maxWidth?:number}|undefined

export const districtLots:(Point&{number:number;kind:'apartmentA'|'apartmentB';id:string})[]
export function lotPosition(lot:typeof districtLots[number],p:Point):Point
