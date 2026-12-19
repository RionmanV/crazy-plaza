// 버스 노선 (shared/buses.mjs): one robot-driven bus per line, round its stops for ever. It drives
// with the autopilot every vehicle uses (planRoute + autoSteer, like the taxis): to the road beside
// the next stop, stops there for busRules.dwell (doors open: get on then), and drives on.
// Getting on (the door, E) costs busRules.fare, paid from the account's gold.
import {busLines,busStopByNumber,busRules,busLineName} from '../shared/buses.mjs'
import {taxiLoop,cityTaxiLoop,nearestOnLoop} from '../shared/taxi.mjs'
import {carBlocked} from '../shared/cars.mjs'
import {waterDepth} from '../shared/world.mjs'
import {createFollower} from './follow.mjs'
import {stop} from './bots.mjs'

const loops=[taxiLoop,cityTaxiLoop].filter(l=>l.length)
// Where the bus pulls up for a stop: the nearest point of the lane beside it (and which way the
// lane runs there), else the stop itself.
export function kerbOf(s){
 let best={x:s.x,z:s.z,yaw:s.yaw+Math.PI/2},distance=14
 for(const loop of loops){
  const i=nearestOnLoop(s.x,s.z,loop),[x,z]=loop[i],[nx,nz]=loop[(i+1)%loop.length],d=Math.hypot(x-s.x,z-s.z)
  if(d<distance){distance=d;best={x,z,yaw:Math.atan2(nx-x,nz-z)}}
 }
 return best
}

export function createBuses({players,cars,open,addNpc,placeCar,driveTo,stopAuto,autoOf,say,reply,pay,seatTaken}){
 const {board}=createFollower({players,cars,open,seatTaken,driveTo})
 const stopOf=bus=>busStopByNumber.get(bus.line.stops[bus.k%bus.line.stops.length])
 const buses=busLines.map(line=>{
  const first=kerbOf(busStopByNumber.get(line.stops[0]))
  const car=placeCar('bus',first.x,first.z,first.yaw)
  Object.assign(car,{line:line.number,lineColor:line.color,busStop:null})
  const driver=addNpc('busDriver',busLineName(line.number)+' 기사',first.x,first.z,first.yaw)
  driver.mind={path:[],replanAt:0,navX:0,navZ:0};driver.gas=0;driver.steer=0
  board(driver,car,0)
  const bus={line,car,driver,k:0,mode:'dwell',until:0,movedAt:0,lastX:car.x,lastZ:car.z,wetAt:undefined}
  arrive(bus,0)
  return bus
 })
 const inSeat=(p,car)=>p&&p.car===car.id&&!p.respawnAt
 function arrive(bus,time){
  const s=stopOf(bus)
  stopAuto(bus.car);bus.mode='dwell';bus.until=time+busRules.dwell
  bus.car.busStop={number:s.number,name:s.name}
  if(time)say(`${busLineName(bus.line.number)}, ${s.name} 정류장입니다.`,{from:bus.driver.name,by:bus.driver.id,bubble:true})
 }
 function depart(bus,time){
  bus.k=(bus.k+1)%bus.line.stops.length;bus.mode='drive';bus.car.busStop=null;bus.movedAt=time
  head(bus,time)
 }
 function head(bus,time){
  const k=kerbOf(stopOf(bus))
  if(driveTo(bus.car,[k.x,k.z])){const auto=autoOf(bus.car);if(auto)auto.top=busRules.top;return true}
  return false
 }
 // Stuck for long, or in the water: put down at the stop it was going to (riders come along).
 function jump(bus,time){
  const k=kerbOf(stopOf(bus)),{car}=bus
  if(carBlocked(car,k.x,k.z,k.yaw,open)||cars.some(c=>c!==car&&!c.gone&&Math.hypot(c.x-k.x,c.z-k.z)<5))return
  stopAuto(car);Object.assign(car,{x:k.x,z:k.z,yaw:k.yaw,speed:0,vx:0,vz:0,spin:0,sunk:false,sunkAt:0})
  bus.lastX=car.x;bus.lastZ=car.z;bus.movedAt=time
  arrive(bus,time)
 }
 function tick(time){
  for(const bus of buses){
   const {car,driver}=bus
   if(driver.respawnAt){stopAuto(car);continue}
   if(!inSeat(driver,car)){if(seatTaken(car,0)){stop(driver);continue}stop(driver);board(driver,car,0)}
   driver.gas=0;driver.steer=0
   const wet=car.sunk||waterDepth(car.x,car.z)>.6
   if(wet){bus.wetAt??=time;if(time-bus.wetAt>3000){bus.wetAt=undefined;jump(bus,time)}continue}
   bus.wetAt=undefined
   if(Math.hypot(car.x-bus.lastX,car.z-bus.lastZ)>1.5){bus.lastX=car.x;bus.lastZ=car.z;bus.movedAt=time}
   if(bus.mode==='dwell'){if(time>=bus.until)depart(bus,time);continue}
   const k=kerbOf(stopOf(bus)),left=Math.hypot(k.x-car.x,k.z-car.z)
   if(left<busRules.reach&&Math.abs(car.speed??0)<1.2){arrive(bus,time);continue}
   if(!autoOf(car)&&!head(bus,time)&&left>busRules.reach){jump(bus,time);continue}
   if(time-bus.movedAt>20000)jump(bus,time)
  }
 }
 const lineBus=car=>buses.find(b=>b.car===car)
 // Getting on by the door: only while it waits at a stop, and the fare is paid (guests ride free).
 function boarding(player,car,time){
  const bus=lineBus(car)
  if(!bus)return true
  if(bus.mode!=='dwell'){reply(player,'버스가 정류장에 섰을 때 탈 수 있어요.');return false}
  const fare=player.honors?.rides>=100?4:busRules.fare
  if(player.uid&&player.gold!=null&&Number(player.gold)<fare){reply(player,`버스 요금 ${fare}G가 부족해요.`);return false}
  // Riding on round the line is not getting on again.
  bus.until=Math.max(bus.until,time+1500)
  pay(player,fare,paid=>{if(paid>0)reply(player,`🚌 ${busLineName(bus.line.number)} 요금 ${paid}G가 결제되었어요.`)})
  return true
 }
 function respawned(driver){
  const bus=buses.find(b=>b.driver===driver)
  if(bus&&!seatTaken(bus.car,0)){stop(driver);board(driver,bus.car,0)}
 }
 return {tick,boarding,respawned,isLineBus:car=>!!lineBus(car),buses}
}
