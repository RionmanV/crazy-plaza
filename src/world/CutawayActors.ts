import {buildings} from '../../server/shared/city.mjs'
import {insideBuilding,storey,storeyAt} from '../../server/shared/buildings.mjs'
import {house,houseAt} from '../../server/shared/world.mjs'
import {mansion,garageGround,estateAt} from '../../server/shared/mansion.mjs'
import {observatory,atObservatoryDeck} from '../../server/shared/observatory.mjs'
import {shopCutBase} from './InteriorLighting'

type Position={x:number;y:number;z:number}
type Floor={height:number;name:string}
export type FloorMarker={height:number;label:string}
type ActorFloorView=(actor:Position)=>FloorMarker|undefined

function viewedFloor(current:Floor,floorOf:(actor:Position)=>Floor|undefined):ActorFloorView{
 return actor=>{
  const floor=floorOf(actor)
  if(!floor||floor.height===current.height)return
  return {height:current.height,label:`${floor.height>current.height?'↑':'↓'} ${floor.name}`}
 }
}

export function cutawayActorView(room:number,x:number,y:number,z:number):ActorFloorView|undefined{
 const building=room>0&&room<shopCutBase?buildings[room-1]:undefined
 if(building){
  const roof=building.floors*storey
  const floorAt=(height:number)=>{
   const level=storeyAt(height)
   return level>=building.floors?{height:roof,name:'옥상'}:{height:level*storey,name:`${level+1}층`}
  }
  return viewedFloor(floorAt(y),actor=>actor.y<=roof+2.2&&insideBuilding(building,actor.x,actor.z)?floorAt(actor.y):undefined)
 }
 const estate=estateAt(x,z)
 if(estate&&y<mansion.roof-.22){
  const floorAt=(at:Position)=>{
   if(at.y>=mansion.roof-.22)return {height:mansion.roof,name:'옥상'}
   if(at.y>=mansion.upper-.18)return {height:mansion.upper,name:'2층'}
   if(at.y<-.38&&garageGround(at.x,at.z)<0)return {height:mansion.basement,name:'지하'}
   return {height:0,name:'1층'}
  }
  return viewedFloor(floorAt({x,y,z}),actor=>actor.y<=mansion.roof+2.2&&estateAt(actor.x,actor.z)===estate?floorAt(actor):undefined)
 }
 const towerLobby=(at:Position)=>at.y>=-.25&&at.y<4.55&&Math.hypot(at.x-observatory.x,at.z-observatory.z)<observatory.lobby
 const towerFloor=(at:Position):Floor|undefined=>{
  if(towerLobby(at))return {height:0,name:'로비'}
  if(atObservatoryDeck(at.x,at.y,at.z))return at.y>=observatory.roof-.26?{height:observatory.roof,name:'야외 전망대'}:{height:observatory.deck,name:'유리 전망층'}
 }
 const tower=towerFloor({x,y,z})
 if(tower)return viewedFloor(tower,towerFloor)
 const home=y<house.wallTop-.5?houseAt(x,z):-1
 if(home>=0)return viewedFloor({height:0,name:'1층'},actor=>
  actor.y>=house.wallTop-.12&&actor.y<=house.wallTop+2.9&&houseAt(actor.x,actor.z)===home?{height:house.wallTop,name:'지붕 위'}:undefined)
}
