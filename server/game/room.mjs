import {ores,rollOre,atRock,nearSmith,veins,digTime,dailyDigs,mineLimit} from '../shared/mining.mjs'
import {canWear} from '../shared/titles.mjs'
import {canReach} from './contact.mjs'
import {gearNames} from '../shared/gear.mjs'
import {createRepulsors} from './repulsor.mjs'
import {createHooks} from './hooks.mjs'
import {createTricks} from './tricks.mjs'
import {createPhone} from './phone.mjs'
import {createArrows} from './arrows.mjs'
import {createSync,encodeFrame,slimEntry} from '../shared/netsync.mjs'
import {botMind,botSpawn,botLine,provoke,greet,apologize,greetBack,think,botSight,batonDamage,swingReach,customMind,thinkCustom,catTarget,catReach,clearPath} from './bots.mjs'
import {npcAppearance,holdsQuestItem,questItems,endingLine,npcQuestEntries,questId,questRewardItems} from '../shared/npcs.mjs'
import {apparelSlots,apparelStats,damageAfterDefense,normalizeApparel,hasJetSet,jetSet} from '../shared/apparel.mjs'
import {emoteIds} from '../shared/emotes.mjs'
import {canReachOutdoorParking,seats,seatAvailable,standFrom,chooseInteraction,chooseVehicle,campfires,turnCarousel,carouselAngleAt,moveRides,swingFrame,roundabout,nearClerk,aimCannons,firstCannonSeat} from '../shared/plaza-interactions.mjs'
import {clerks} from '../shared/center.mjs'
import {hidePrices,hideNames,hideTrader,jungleAnimals,inJungle} from '../shared/jungle.mjs'
import {dungeon,keeper,dungeonMonsters,monsterKinds,hunts,inDungeon,inMonsterRoom} from '../shared/dungeon.mjs'
import {villaFixtures,villaPoleSpot} from '../shared/villas.mjs'
import {playOffsets} from '../shared/terrain.mjs'
import {parkingFloor} from '../shared/residential.mjs'
import {sectorAt,apartmentHomes,apartmentLifts,apartmentSpots,liftLevels,apartmentDoors,apartmentLiftSite,apartmentTelevisions} from '../shared/apartments.mjs'
import {firstApartmentDoor} from '../shared/world.mjs'
import {estates,estateAt,nearGarageDesk,mansionDoors,mansion,mansionBays,mansionFixtures,mansionDesk,mansionLevels,mansionLift,carGround,garageGround,inMansionGarage} from '../shared/mansion.mjs'
import {observatory,observatoryLevels,canSelectObservatoryFloor} from '../shared/observatory.mjs'
import {nearCabinPanel,atCabinDoor,moveInCabin} from '../shared/lift-cabin.mjs'
import {createElevator} from './elevator.mjs'
import {createPlayground,stepPlayground,pushSeesaw,pushSwing,swingLaunch,spinnerLaunch,spinFlingFrom,swingAirDrag} from '../shared/playground-motion.mjs'
import {stepFall,resetFall,pushed} from './falls.mjs'
import {flightStep,flightTap,flightGrounded,canToggleFlight,flightMode,flightProfiles,bambooCharge,bambooCapacity} from '../shared/flight.mjs'
import {paintLife,paintLimit,paintRadius,rollStep,paintStep,tools,gadgets} from '../shared/equipment.mjs'
import {createGadgets} from './gadgets.mjs'
import {createAssistants,assistantMind} from './assistant.mjs'
import {createTaxis} from './taxi.mjs'
import {createBuses} from './buses.mjs'
import {swampPace} from '../shared/swamps.mjs'
import {createDucks} from './aiduck.mjs'
import {assistant} from '../shared/assistant.mjs'
import {planRoute,replanAuto,autoSteer,indoors} from '../shared/autopilot.mjs'
import {onRapids,carSpawns,exitCar,driveCar,bumpVehicles,velocityOf,carOverlap,pushFromCars,specOf,carBlocked,hasHorn,canBeam,vehicleName,aquaticY,isAquatic,surfCraft,isBus,hasCabin,cabinFloor,cabinDoorInside,camperRestSeat,camperTarget,canEnterCamper,busToWorld,busWalk,atBusDoorInside,atBusDoorOutside,busDoorOutside,busSeatNear,busStandFrom,ownedCars,camperBedSeat,selfDriving,worldToBus} from '../shared/cars.mjs'
import {parkWave,parkSurfStep,wavePeriod,onDiveDeck,diveLaunch,diveDrift,rideStartAt,rideAt,waterRides,foodStalls,foodBites,foodHeal,waterCannons,cannonTurn,cannonArc,cannonPush,cannonHits,cannonLift,bucketPouring,bucketSplash} from '../shared/waterpark.mjs'
import {knockProp,restoreProps,propsNear,propSnapshot} from '../shared/props.mjs'
import {weaponNames,vehicleNames,skillAliases,resolveName,commandWords} from '../shared/names.mjs'
import {randomBytes} from 'node:crypto'
import {performance} from 'node:perf_hooks'
import {clearAt,groundAt,blinkSpot,spawnPoints,halfSize,walkSpeed,footTrust,runSpeed,swimSprint,dodgeTime,dodgeSpeed,dodgeCooldown,jumpSpeed,moveAcross,walkTerrain,maxHealth,healingPerSecond,restAfter,restHealing,doors,firstMansionDoor,firstObservatoryDoor,house,playerRadius,props,houseAt,inDoorway,waterDepth} from '../shared/world.mjs'
import {doorTop} from '../shared/buildings.mjs'
import {weapons,katanaFlurry,startAttack,starterWeapons,windupFor,rangeFor,arcFor,bowDraw,baseballCharge,baseballPower,holdMelee,magazine,gunSlow,isCompactGun,toolGun} from '../shared/weapons.mjs'
import {skills,castTarget} from '../shared/skills.mjs'
import {treeHouses,springAt,onPath,pathBoost} from '../shared/terrain.mjs'
import {fireNear,roastTime,snackHeal} from '../shared/marshmallow.mjs'
import {clampMapPoint,insideMap,fixedNpcAt,fixedNpcIds,validNpcPosition} from '../shared/map-layout.mjs'
import {bellRinger,donation,thanks} from '../shared/charity.mjs'
import {cafeTables} from '../shared/boardgames.mjs'
import {createHalliGalli} from './halligalli.mjs'
import {createYacht} from './yacht.mjs'
import {grandma,cocoaSips,cocoaHeal,sipEvery,dropLife,keepsHeld} from '../shared/cocoa.mjs'
import {characters,normalizeAppearance} from '../shared/characters.mjs'
import {timeOfDay,timeWords,dayLength} from '../shared/daytime.mjs'
import {goods,shops,counterNear,canUseGacha} from '../shared/shops.mjs'
import {emptyGacha,gachaPurchase,machines,prizeName,publicMachines} from '../shared/gacha.mjs'
import {defaultDealer,dealerItems,nearDealer,normalizeDealer} from '../shared/dealer.mjs'
import {havenAt,shielded} from '../shared/havens.mjs'
import {homeAt,homeExit,lockedHomes,homeBarrier,homeOfDoor,homeSpots,spotOf,parkingBarrier} from '../shared/homes.mjs'
import {halls,nearKeeper,realtyId,listingRealty,nearHallKeeper,homeLabel,homeIds,parkingSpots} from '../shared/realty.mjs'
import {shopPurchase,homePurchase,goodName,shopTitles,normalizeShopGoods,shopIds} from '../shared/shopgoods.mjs'
import {napMinute,napGold,napDailyMinutes,napDailyGold,napDay} from '../shared/nap.mjs'

// onEquip(uid, weapon) is called (throttled) when a signed-in or guest player changes weapon,
// so the choice can be saved to their account.
// onGrant(kind, uid, value, count) saves an admin's /give (kind 'weapon'), /skill ('skill') or
// /money ('gold') to the account; it returns a promise (for gold: the new balance).
// onBuy(uid, good) pays for a shop item and adds it to the account in one step; it resolves to
// the new balance, or null when the gold is not enough. clock: wall time for the day/night cycle.
// citizens: how many 시민봇 walk the plaza (the live server has one; tests ask for them).
// onQuest: {start(uid, npcId), finish(uid, npcId, reward) -> new gold or null, drop(uid, npcId)} for the admin-made NPCs' quests.
export function createPlaza(now = () => performance.now(), {onEquip, onGrant, onCoin, onBuy, onGacha, onBuyCar, onNap, onNapToday, onShopBuy, onBuyHome, onHomeGuests, onHomes, onPark, onUnpark, onSellHome, onHomeSeen, onPlaces, onQuest, onLoot, onDonate, onCharity, onHire, onFire, clock = Date.now, citizens = 0, linger = 45000, capacity: maxPlayers = 32, grandmaNpc = false, bellNpc = false, dungeonNpcs = false, wildlifeNpcs = false, assistants = false, aiDucks = false, duckBrain = null, duckStore = null, duckDailyUsd = 3, phoneStore = null, betaActive = true, taxis: withTaxis = false, buses: withBuses = false} = {}) {
 const players = new Map()
 const plays=playOffsets.map(()=>createPlayground()),playground=plays[0]
 const playFor=seat=>plays[seat.site??0]
 // 워터 놀이터's water cannons: where each points and whether it is firing.
 const cannonAim=waterCannons.map(w=>({yaw:w.yaw,lift:0,firing:false}))
 plays.forEach((p,i)=>moveRides(p,i))
 // crashes counts hard hits (crash: how hard the last one was) so clients can play the bang.
 const cars=carSpawns.map((p,id)=>({...p,id,speed:0,vx:0,vz:0,spin:0,crashes:0,crash:0}))
 const crashed=(car,power)=>{car.crashes++;car.crash=Math.round(power*10)/10}
 const capacity = maxPlayers
 let nextId = 0, npcId = 0, lastTick = now()
 const open = doors.map(()=>0)
 const fires=campfires.map(()=>false)
 // 무적 구역 (shared/havens.mjs) and house walls: such a hit lands on nothing.
 const respawnShieldMs=15000
 const protectedAfterDeath=p=>p.shieldUntil>0&&p.shieldUntil>now()
 const guarded=(target,attacker)=>protectedAfterDeath(target)||!!seats[target.sitting]?.nap||!!seats[target.sitting]?.tent||shielded(target,attacker,houseAt)
 const rays=createRepulsors(players,open,(attacker,target,damage,time,weapon='repulsor')=>{
  if(guarded(target,attacker))return
  hurt(target,damage,attacker,false,weapon);target.hit++;target.hitWeapon=weapon;attacker.landed++
 },vehicleTarget)
 // Knocked-over furniture and trees (id -> state); open.knocked stops them blocking.
 const knocked = new Map()
 open.knocked = new Set()
 // Chat: recent messages with increasing ids. `to` makes one private (replies to commands), or a
 // list of player ids keeps it to them: 파티 (channel 'party') or a talk with one friend (channel
 // 'friend', uids: the two accounts, names: their names by uid).
 const chat = []
 const chatLifetime=10*60*1000
 let chatId = 0
 // bubble: a private line (an NPC talking to one player) that everyone else still sees as a
 // speech bubble over the speaker, though not in their chat box.
 const say = (text, {from = '', by = '', to = null, system = false, bubble = false, channel = undefined, uids = undefined, names = undefined} = {}) => {
  const npc=!!by&&(by.startsWith('clerk:')||[...players.values()].some(p=>p.id===by&&p.npc))
  chat.push({id:++chatId,from,by,title:(by&&!npc?[...players.values()].find(p=>p.id===by)?.title:undefined),text,to,system,bubble,npc,channel,uids,names,expires:now()+chatLifetime})
 }
 const expireChat=time=>{
  let count=0
  while(count<chat.length&&chat[count].expires<=time)count++
  if(count)chat.splice(0,count)
 }
 const reply = (player, text) => say(text, {to: player.id, system: true})
 // Waves rolling across the plaza (the wave skill).
 const waves = []
 const paint=[],coins=[],bladeHits=[]
 // 마시멜로 and cocoa cups dropped on the ground (E while holding one); gone after dropLife.
 const drops=[]
 const hooks=createHooks(players,open,guarded)
 // 욘두 화살: hits land like any other weapon hit (the client shows and sounds them).
 const arrows=createArrows(players,(attacker,target,damage,time,weapon)=>{
  if(guarded(target,attacker))return
  pushed(target,attacker,time)
  hurt(target,damage,attacker,false,weapon);target.hit++;target.hitWeapon=weapon;attacker.landed++
 },guarded)
 // 장난감 도구 (gadgets.mjs). A 분신 인형 is a still duck the server plays (npc 'decoy') wearing
 // its owner's look and name; every screen draws it as that duck.
 const toys=createGadgets({players,open,knocked,guarded,protectedAt:havenAt,
  makeDecoy:(owner,{x,y,z,yaw})=>{
   const d=addNpc('decoy',owner.name,x,z,yaw)
   Object.assign(d,{y,appearance:owner.appearance,clothing:owner.clothing,weapon:owner.weapon,stars:{...owner.stars},maxHp:owner.maxHp,hp:owner.maxHp,defense:owner.defense})
   return d
  },
  dropDecoy:d=>{if(players.get(d.token)===d)players.delete(d.token)},
 })
 let helpers=null,ducks=null,taxis=null,buses=null
 const spending=new Set()
 // 휴대폰 (phone.mjs): friends and gold through phoneStore (DB 043), parties, the paid car call.
 const phone=createPhone({clock,players,reply,setGold,spending,store:phoneStore,now:()=>now(),duckOf:uid=>ducks?.duckOf(uid)??null,
  carSeats:p=>places.get(p.uid)?.seatAccess??{},setCarSeats,callCar:(p,car)=>{
  const called=ownedCar(p,car,false);if(called)reply(p,'내 '+vehicleName(ownedCars[car])+'를 불렀어요.');return called
 }})
 const tricks=createTricks(players,open,guarded,hurt,reply,phone)
 let gacha=publicMachines(emptyGacha())
 // 자동차 가게: what 딜러봇 sells (the admin program's list).
 let dealer=structuredClone(defaultDealer)
 function setDealer(list){const clean=normalizeDealer(list);if(clean)dealer=clean}
 // 오리 상점 / 옷가게 / 스킬 가게 goods (admin program, DB 048) and the 부동산's homes.
 let shopGoods=[]
 function setShopGoods(list){
  if(!Array.isArray(list))return
  shopGoods=shopIds.flatMap(shop=>(normalizeShopGoods(shop,list.filter(g=>g?.shop===shop).map(({kind,item,price})=>({kind,item,price:Number(price)})))??[]).map(g=>({shop,...g})))
 }
 const homeStates=new Map()
 let homesVersion=0
 function setHomes(list){
  if(!Array.isArray(list))return
  homeStates.clear()
  // Only homes on the map: the database also has rows for 중형주택 the editor has not placed.
  for(const h of list)if(h&&typeof h.home==='string'&&homeIds.includes(h.home))homeStates.set(h.home,{home:h.home,price:Number(h.price),forSale:h.forSale!==false,owner:h.owner??null,ownerName:h.ownerName??null,guests:Array.isArray(h.guests)?h.guests:[],paid:h.paid==null?null:Number(h.paid)})
  homesVersion++
  for(const p of players.values())if(!p.honors?.owner&&myHome(p))checkTitles(p)
  // A home sold again or taken back starts with empty spaces (the database did the same).
  for(const [key,p] of parked)if(homeStates.get(p.home)?.owner!==p.owner)parked.delete(key)
  for(const car of cars)if(car.parkedAt&&homeStates.get(car.parkedAt.home)?.owner!==carOwners.get(car.id))car.parkedAt=null
 }
 const reloadHomes=()=>onHomes?Promise.resolve().then(onHomes).then(setHomes,()=>{}):Promise.resolve()
 // The homes closed to this player and the movement barrier for them (null: none closed).
 function barrierFor(player){
  if(player.homesVersion!==homesVersion){
   player.homesVersion=homesVersion
   player.locked=lockedHomes(homeStates,player.npc?null:player.uid)
   player.barrier=homeBarrier(player.locked)
  }
  return player.barrier
 }
 // A driver's car also keeps out of other owners' parking spaces.
 function driveBarrier(driver){
  if(driver.driveVersion!==homesVersion){
   driver.driveVersion=homesVersion
   const homes=barrierFor(driver),spaces=parkingBarrier(homeStates,driver.npc?null:driver.uid)
   driver.driveBarrier=homes&&spaces?(x,z,y)=>homes(x,z,y)||spaces(x,z):homes??spaces
  }
  return driver.driveBarrier
 }
 const myHome=player=>player.uid?[...homeStates.values()].find(h=>h.owner===player.uid)??null:null
 // Someone inside a home they may not be in (it was just bought, or they were taken off the list)
 // is set down outside its front.
 function keepOut(player){
  if(!barrierFor(player)||player.respawnAt||player.car>=0||player.ridingLift)return
  const id=homeAt(player.x,player.z,player.y)
  if(!id||!player.locked.has(id))return
  const exit=homeExit(id)
  Object.assign(player,{x:exit.x,z:exit.z,y:0,vy:0,sitting:-1,moving:false});player.warped++
  if(!player.npc)reply(player,homeLabel(id)+'은(는) 주인이 허락한 사람만 들어갈 수 있어요.')
 }
 // /탈출 (or 설정 → 빠져나오기): a duck stuck in a wall or on a stair is set down on the nearest
 // free spot on about the same floor; failing that, outside the house, or at its spawn.
 function unstick(player){
  const time=now()
  if(player.respawnAt||player.car>=0||player.bus>=0||player.ridingLift||player.sitting>=0)return reply(player,'지금은 쓸 수 없어요.')
  if((player.unstuckReady??0)>time)return reply(player,'조금 뒤에 다시 해 보세요.')
  player.unstuckReady=time+5000
  open.barred=barrierFor(player)
  const free=(x,z)=>{
   const y=groundAt(x,z,player.y+.6,open)
   return Math.abs(y-player.y)<1.2&&clearAt(x,z,open,y)&&!(open.barred?.(x,z,y))?y:null
  }
  for(let r=.3;r<=6;r+=.3)for(let k=0;k<16;k++){
   const a=k*Math.PI/8,x=player.x+Math.sin(a)*r,z=player.z+Math.cos(a)*r,y=free(x,z)
   if(y===null)continue
   Object.assign(player,{x,z,y,vy:0,knockX:0,knockZ:0,moving:false});player.warped++
   return reply(player,'빠져나왔어요.')
  }
  const home=homeAt(player.x,player.z,player.y)
  if(home){const exit=homeExit(home);Object.assign(player,{x:exit.x,z:exit.z,y:0,vy:0});player.warped++;return reply(player,'집 밖으로 나왔어요.')}
  placeDuck(player);player.warped++
  reply(player,'처음 자리로 돌아왔어요.')
 }
 // What the client needs: the homes closed to it (movement, doors) and the one it owns.
 function homeView(player){
  barrierFor(player)
  const mine=myHome(player)
  if(!player.locked.size&&!mine)return undefined
  return {locked:[...player.locked],...(mine?{mine:{id:mine.home,label:homeLabel(mine.home),guests:mine.guests,refund:Math.floor((mine.paid??mine.price)*.8),
   parking:mine.home.startsWith('mansion')?mansionBays.length:parkingSpots.filter(spot=>spot.home===mine.home).length}}:{})}
 }
 function setGacha(rows){
  for(const row of publicMachines(rows)) {
   const index=machines.indexOf(row.machine)
   if(index>=0&&row.revision>=gacha[index].revision)gacha[index]=row
  }
 }
 let effectId=0
 // Vehicles an admin summoned; past this many the oldest free one is reused.
 const summonLimit = 8
 let summonOrder = 0
 // Removed vehicles (/rv) stay in the list (ids are indexes) but are left out of everything.
 const activeCars = () => cars.filter(c => !c.gone)
 // Admin's shift of the day/night clock (/time).
 let timeOffset = 0
 let tradeId = 0
 let lockedAccounts = null
 // 화이트리스트 (the admin program): while on, only the listed members (and admins) may be in the plaza.
 let whitelist = null
 const canJoin=(uid,admin=false)=>admin||((lockedAccounts===null||lockedAccounts.has(uid))&&(whitelist===null||whitelist.has(uid)))
 // on: the mode; ids: the members on the list. Anyone in the plaza who may not stay is sent out
 // (their screen then finds the plaza locked).
 function setWhitelist(on,ids=[]){
  whitelist=on?new Set(ids):null
  if(!on)return 0
  let out=0
  for(const [token,p] of players)if(!p.npc&&!p.admin&&!whitelist.has(p.uid)){depart(p);out++}
  return out
 }
 // Lock (/lock or the admin program): only accounts in the plaza right now may join; unlock opens it again.
 function setLock(on){
  if(on===(lockedAccounts!==null))return on
  const time=now()
  lockedAccounts=on?new Set([...players.values()].filter(p=>p.uid&&time-p.seen<=linger).map(p=>p.uid)):null
  return on
 }
 const mansionWater=estates.flatMap(()=>mansionFixtures.map(()=>false))
 // 솔바람 저택: what is switched on in each (fire, taps, TV, lamp, shower).
 const villaWater=villaFixtures.map(()=>false)
 const apartmentTv=apartmentTelevisions.map(()=>false)
 function liftAt(site,position,levels,firstDoor,initialFloor,travelTime){
  const controller=createElevator({levels,initialFloor,travelTime,
   // Riders do not count: once the doors start closing the cabin keeps them inside (moveInCabin).
   doorwayOccupied(floor){
    const door=doors[firstDoor+floor]
    return [...players.values()].some(p=>!p.respawnAt&&p.ridingLift!==site&&Math.abs(p.y-door.bottom)<.75&&inDoorway(door,p.x,p.z))
   },
   // Someone has stood in the doorway too long while a floor is waiting: a step back out of it,
   // away from the cabin.
   clearDoorway(floor){
    const door=doors[firstDoor+floor],c=Math.cos(door.yaw),s=Math.sin(door.yaw)
    const inward=Math.sign((position.x-door.x)*s+(position.z-door.z)*c)||-1,out=door.thick+playerRadius+.06
    for(const p of players.values()){
     if(p.respawnAt||p.ridingLift===site||Math.abs(p.y-door.bottom)>=.75||!inDoorway(door,p.x,p.z))continue
     const across=(p.x-door.x)*c-(p.z-door.z)*s
     p.x=door.x+across*c-inward*out*s;p.z=door.z-across*s-inward*out*c;p.warped++
    }
   },
   hasPassengers:()=>[...players.values()].some(p=>p.ridingLift===site),
   setDoor:(floor,opened)=>{open[firstDoor+floor]=Number(opened)},
  })
  return {...controller,site,position,levels}
 }
 const lifts={
  ...Object.fromEntries(estates.map(e=>[e.id, liftAt(e.id,e.lift,mansionLevels,firstMansionDoor+e.index*mansionDoors.length,1,(from,to)=>700+Math.abs(to-from)*1050)])),
  observatory:liftAt('observatory',observatory,observatoryLevels,firstObservatoryDoor,0,(from,to)=>850+Math.abs(observatoryLevels[to]-observatoryLevels[from])*98),
  // 아파트A: one lift a block (its five landing doors come first among the block's doors).
  ...Object.fromEntries(apartmentLifts.map((position,a)=>[apartmentLiftSite(a),liftAt(apartmentLiftSite(a),position,liftLevels(apartmentSpots[a]),
   firstApartmentDoor+apartmentDoors.findIndex(d=>d.apartment===a&&d.lift),1,(from,to)=>800+Math.abs(to-from)*900)])),
 }
 const allLifts=Object.values(lifts)
 function spawn(player) {
  if(!player.npc&&player.respawnAt)player.shieldUntil=now()+respawnShieldMs
  player.climb=null
  placeDuck(player)
  if(player.npc||wakeAtBed(player))return
  const home=myHome(player)
  if(home){
   const index=seats.findIndex(s=>s.kind==='bed'&&!s.nap&&homeAt(s.x,s.z,s.y)===home.home)
   if(index<0||!wakeAtBed(player,{kind:'home',seat:index,home:home.home}))Object.assign(player,homeExit(home.home))
  }else if(player.uid)boardCamper(player)
 }
 function placeDuck(player) {
  const index=(player.number-1)%spawnPoints.length
  // A spot may carry a height too (던전 monsters upstairs).
  const [x,z,y=0]=player.spawnAt??spawnPoints[index]
  Object.assign(player,{snack:null,cocoa:0,treat:'cocoa',sliding:-1,roasting:false,car:-1,seat:-1,bus:-1,horn:false,hornUntil:0,waveRide:null,sitting:-1,flying:false,diving:false,surfing:false,swimming:false,swingCarry:0,swingCarryX:0,jetBall:false,jetReady:0,jetHits:new Map(),thrust:0,tap:-Infinity,flightUp:false,flightDown:false,rolling:false,roller:{yaw:0,speed:0},paintFrom:null,slipX:0,slipZ:0,x,z,y,vy:0,hp:player.maxHp,healCredit:0,knockX:0,knockZ:0,hitAt:0,frozenUntil:0,respawnAt:0,dodgeEnd:0,punchAt:0,
   attackReady:0,lastAttackAt:-Infinity,combo:0,stealthUntil:0,giantUntil:0,parryUntil:0,umbrella:false,ridingLift:null,baseballDrawAt:null})
 }
 const savedBamboo=new Map()
 const removeStale = time => {
  for(const player of players.values())if(!player.npc&&time-player.seen>linger)depart(player,time)
  for(const [token,until] of replaced)if(until<=time)replaced.delete(token)
  for(const [uid,saved] of savedBamboo)if(saved.charge+(time-saved.at)/10000>=bambooCapacity)savedBamboo.delete(uid)
 }
 // One duck per account: signing in somewhere else takes over, and the screen that was there
 // is told so (replaced) for ten minutes instead of quietly joining again.
 const replaced=new Map()
 function save(player) {
  if(!player.uid || player.weapon===player.savedWeapon)return
  player.savedWeapon=player.weapon;onEquip?.(player.uid,player.weapon)
 }
 // A fresh duck (an account's, a guest's, or one the server plays: npc).
 function newPlayer(token,nickname,account,npc=false){
  // The server's own ducks count separately (npc1, npc2…) so players keep their numbers.
  const number=npc?1000+ ++npcId:++nextId
  // Weapons this duck may hold: the account's bag, or the starter set without an account.
  const owned=new Set((account?.owned?.length?account.owned:starterWeapons).filter(w=>Object.hasOwn(weapons,w)))
  return {token,repulsorReady:0,repulsorTotal:0,repulsorHeld:false,repulsorPressAt:null,fireFlash:0,gold:account?.gold??null,tool:'',hookReady:0,arrowReady:0,id:String(number),number,name:nickname || '게스트 '+number,seen:now(),lastInput:-Infinity,
   moveX:0,moveZ:0,running:false,yaw:0,dodgeX:0,dodgeZ:0,dodgeReady:0,dodges:0,jumps:0,bounces:0,warped:0,interactReady:0,interactId:0,
   miner:account?.outdoor?.miner??{},
   honors:{...account?.outdoor?.miner?.honors},
   title:canWear(account?.outdoor?.miner?.title,account?.outdoor?.miner?.honors)?account.outdoor.miner.title:account?.uid?'뉴비':'',
   oreBag:account?.outdoor?.ores??{},mining:null,
   tipsFriend:account?.outdoor?.tips_friend===true,hideBag:{tiger:account?.outdoor?.tiger??0,leopard:account?.outdoor?.leopard??0,bear:account?.outdoor?.bear??0},
   weapon:owned.has(account?.weapon)?account.weapon:'fist',owned,stars:{fist:0,hammer:0,katana:0,...account?.stars},hitWeapon:'fist',uid:account?.uid,guest:account?.guest===true,admin:account?.admin===true,gear:new Set(account?.gear??[]),repulsorOwner:account?.repulsorOwner===true,grants:0,chatSeen:chatId,chatSent:chatId,chatRequest:0,chatReady:0,savedAt:0,skills:new Set(account?.skills??[]),skillReady:{},casts:0,castSkill:'',castX:0,castZ:0,strikes:[],attack:0,hit:0,landed:0,sequence:-1,moving:false}
 }
 const taxiNotices=new Map()
 function notifyTaxiFare(who,text){
  const here=[...players.values()].find(p=>p===who||who.uid&&p.uid===who.uid&&!p.npc)
  if(here)reply(here,text)
  else if(who.uid)taxiNotices.set(who.uid,text)
 }
 function depart(player,time=now()){
  tricks.release(player.heldBy??player)
  if(player.uid&&player.bambooCharge<bambooCapacity)savedBamboo.set(player.uid,{charge:player.bambooCharge,at:time})
  save(player);rememberSpot(player);players.delete(player.token);closeDialog(player)
  taxis?.left(player,time)
 }
 function checkTitles(p){
  if(!p.uid||p.npc||!p.honors)return
  const h=p.honors
  const training=Number(p.stars.fist>=3)+['carry','toss','kick'].filter(id=>p.skills.has(id)).length
  if(h.dojo!==4)h.dojo=Math.min(training,3)
  const beta=betaActive&&!h.beta,owner=!h.owner&&!!myHome(p),dojo=training===4&&h.dojo!==4
  if(!phoneStore?.unlockTitles||(!beta&&!owner&&!dojo))return
  Promise.resolve(phoneStore.unlockTitles(p.uid,beta,owner,dojo)).then(()=>{
   if(beta)h.beta=1
   if(owner)h.owner=1
   if(dojo)h.dojo=4
  }).catch(()=>console.warn('칭호 지급 실패'))
 }
 function join(nickname, account, appearance, clothing) {
  removeStale(now())
  if(!canJoin(account?.uid,account?.admin===true)||[...players.values()].filter(p=>!p.npc).length>=capacity)return null
  if(account?.uid)for(const [old,other] of players)if(!other.npc&&other.uid===account.uid){
   depart(other);replaced.set(old,now()+10*60*1000)
  }
  const player=newPlayer(randomBytes(24).toString('base64url'),nickname,account)
  if(savedBamboo.has(player.uid)){
   const saved=savedBamboo.get(player.uid)
   player.bambooCharge=Math.min(bambooCapacity,saved.charge+(now()-saved.at)/10000)
   savedBamboo.delete(player.uid)
  }
  const {token}=player
  player.savedWeapon=player.weapon
  player.appearance=normalizeAppearance(appearance)
  setApparel(player,clothing)
  // Quests from the admin-made NPCs this account has taken (false) or finished (true).
  player.quests=new Map(Object.entries(account?.quests??{}).map(([id,done])=>[Number(id),done===true]))
  if(player.uid&&account?.places&&typeof account.places==='object'&&!places.has(player.uid))places.set(player.uid,{
   bed:account.places.bed??null,camper:account.places.camper??null,last:account.places.last??null,seatAccess:account.places.seatAccess??{}
  })
  restoreCamper(player)
  placeDuck(player)
  if(!backWhereLeft(player))wakeAtBed(player)
  players.set(token,player)
  checkTitles(player)
  if(taxiNotices.has(player.uid)){reply(player,taxiNotices.get(player.uid));taxiNotices.delete(player.uid)}
  return {token,id:player.id,name:player.name,chatCursor:player.chatSeen,weapon:player.weapon,stars:player.stars,skills:[...player.skills],locked:lockedAccounts!==null||whitelist!==null}
 }
 // The server's own ducks: a 허수아비 stuck in the ground where it was put, or a 시민봇.
 function addNpc(kind,name,x,z,yaw=0){
  const player=newPlayer('npc-'+randomBytes(12).toString('base64url'),name,null,true)
  player.id='npc'+(player.number-1000)
  Object.assign(player,{npc:kind,spawnAt:[x,z],dealt:0,dealtAt:0,bonks:0,bonkX:0,bonkZ:0})
  player.appearance=normalizeAppearance(undefined)
  setApparel(player,undefined)
  spawn(player);player.yaw=yaw
  // 시민봇 carry a real 경찰봉 (shared/weapons.mjs): every screen draws it in the robot's hand.
  if(kind==='citizen'){player.mind=botMind(x,z);player.weapon='baton'}
  // 코코아 할머니: a cream duck in a padded coat and a scarf (just the look: her health stays 200).
  if(kind==='grandma'){player.appearance=normalizeAppearance({animal:'duck',color:1});player.clothing=normalizeApparel({top:'padding',neck:'scarf'})}
  // 구세군: a honey duck in a coat (every screen paints it red and adds the cap and the bell).
  if(kind==='bell'){player.appearance=normalizeAppearance({animal:'duck',color:0});player.clothing=normalizeApparel({top:'padding'});player.homeYaw=yaw}
  players.set(player.token,player)
  return player
 }
 // NPCs made in the admin program (shared/npcs.mjs): list = [{id, def}] (all of them; the
 // switched-off ones are left out). New ones appear, changed ones take their new settings at
 // once (moved ones jump to their new spot), removed ones vanish.
 const clerkQuests=new Map()
 function* questGivers(){
  yield* clerkQuests.values()
  for(const p of players.values())if(p.npc==='custom'&&p.questsOffered?.length)yield p
 }
 function setNpcs(list){
  clerkQuests.clear()
  for(const {id,def} of list){
   const clerk=clerks.find(c=>c.id===def.host)
   if(clerk)clerkQuests.set(clerk.id,{...clerk,id:`clerk:${clerk.id}`,npcId:id,def,questsOffered:npcQuestEntries(def)})
  }
  const wanted=new Map(list.filter(n=>n.def.enabled&&!n.def.host).map(n=>[n.id,n.def]))
  for(const [token,p] of players)if(p.npc==='custom'&&!p.builtIn&&!wanted.has(p.npcId))players.delete(token)
  for(const [id,def] of wanted){
   let bot=[...players.values()].find(p=>p.npc==='custom'&&p.npcId===id)
   const moved=!bot||bot.def.x!==def.x||bot.def.z!==def.z
   if(!bot){bot=addNpc('custom',def.name,def.x,def.z,def.yaw*Math.PI/180);bot.npcId=id}
   applyNpc(bot,def)
   if(moved){Object.assign(bot,{x:def.x,z:def.z,y:0,vy:0,knockX:0,knockZ:0,yaw:def.yaw*Math.PI/180});bot.warped++;bot.mind=customMind()}
  }
 }
 function applyNpc(bot,def){
  const w=weapons[def.weapon]??weapons.fist,look=npcAppearance(def.look)
  bot.def=def;bot.questsOffered=npcQuestEntries(def);bot.name=def.name;bot.spawnAt=[def.x,def.z]
  bot.swing={reach:Math.max(1.7,w.range*.85),windup:Math.max(110,w.windup),every:Math.max(900,w.recover+300)}
  bot.robot=look.robot??null;bot.size=def.size??1;bot.pose=def.pose??'stand'
  bot.appearance=normalizeAppearance(look.appearance)
  bot.clothing=normalizeApparel(look.clothing)
  bot.weapon=def.weapon;bot.owned=new Set([def.weapon]);bot.defense=0
  const share=bot.maxHp>0?bot.hp/bot.maxHp:1
  bot.maxHp=def.hp;bot.hp=bot.respawnAt?0:Math.max(1,Math.round(def.hp*share))
  bot.mind??=customMind()
  if(def.attitude==='gentle')bot.mind.chase=null
 }
 const questDestination=id=>[...questGivers(),...players.values()].find(p=>p.npcId===id)
 const questGoal=q=>q.goal==='visit'?`(${Math.round(q.x)}, ${Math.round(q.z)}) 근처로 가기`:q.goal==='bring'?`${questItems[q.item]??'물건'}을(를) 들고 가서 E`:
  q.goal==='tipsFriend'?'휴대폰에서 꿀팁봇을 친구로 추가하기':`${questDestination(q.npc)?.name??'다른 NPC'}에게 말 걸기`
 // Quest steps reach the store one after another per player (taking it before finishing it).
 const questStep=(player,work)=>{player.questWork=(player.questWork??Promise.resolve()).then(work,work);return player.questWork}
 // A quest is done: its reward (once per account, or again every time for a repeat quest), and
 // the NPC that was asked (or the system) says so.
 const questReady=(player,q)=>(q.requires??[]).every(id=>player.quests.get(id)===true)
 const questActive=(player,giver,q)=>{
  const id=questId(giver.npcId,q.slot)
  return player.quests.get(id)===false&&!player.questFinishing?.has(id)
 }
 const questReward=q=>[q.reward?`${q.reward}G`:'',questRewardItems[q.rewardItem]].filter(Boolean).join(' + ')
 function finishQuest(player,giver,speaker,q){
  const id=questId(giver.npcId,q.slot)
  player.questFinishing??=new Set()
  player.questFinishing.add(id)
  const title=`퀘스트 완료: ${q.title}`
  const reward=()=>{
   // A repeat quest goes back to not taken, so the NPC asks again next time.
   const after=()=>{
    player.questFinishing.delete(id)
    if(q.repeat)player.quests.delete(id);else player.quests.set(id,true)
   }
   if(!player.uid||!onQuest){after();return reply(player,title)}
   questStep(player,()=>onQuest.finish(player.uid,id,q.reward,q.repeat===true,q.rewardItem)).then(gold=>{
    if(gold!=null){
     setGold(player.uid,gold)
     if(q.rewardItem)receiveChiefGift(player.uid,q.rewardItem)
    }
    const items=gold!=null&&questReward(q)
    after();reply(player,title+(items?` · 보상 ${items}`:''))
   },()=>{player.questFinishing.delete(id);reply(player,'퀘스트 보상을 주지 못했어요. 잠시 후 다시 해 보세요.')})
  }
  // The ending: a talk window on the player's screen, one line at a time (다음 moves on), the
  // player standing still; each line also shows as a speech bubble. The reward comes at the end.
  if(speaker&&q.ending?.length)return openDialog(player,speaker,q.ending.map(endingLine),reward)
  if(speaker)say(q.done||'고마워요! 부탁을 들어줬군요.',{from:speaker.name,by:speaker.id,to:player.id,bubble:true})
  else for(const line of q.ending?.length?q.ending:q.done?[q.done]:[]){const {me,text}=endingLine(line);reply(player,(me?'나':giver.name)+': '+text)}
  reward()
 }
 // A talk window: lines [{me, text}] said by the player (me) or by the NPC, in turn. The player
 // cannot move or act until it ends; then (or if they leave, or after a minute untouched) done().
 const dialogIdle=60000
 function openDialog(player,npc,lines,done,time=now()){
  player.dialog={npc,lines,index:0,done,until:time+dialogIdle}
  showLine(player)
 }
 function showLine(player){
  const d=player.dialog,{me,text}=d.lines[d.index],who=me?player:d.npc
  say(text,{from:who.name,by:who.id,to:player.id,bubble:true})
  // The NPC keeps facing the player while they talk.
  if(d.npc.mind){d.npc.mind.talkTo=player;d.npc.mind.until=now()+dialogIdle}
 }
 function nextLine(player,time){
  const d=player.dialog
  if(!d)return
  d.until=time+dialogIdle
  if(++d.index<d.lines.length)return showLine(player)
  closeDialog(player)
 }
 function closeDialog(player){
  const d=player.dialog
  if(!d)return
  player.dialog=null
  if(d.npc.mind?.talkTo===player)d.npc.mind.until=0
  d.done()
 }
 // E beside an admin-made NPC: the end of a quest that sent you to it, its own quest (given once
 // per account), or the next of its lines.
 function talkToNpc(player,bot,time){
  if(!bot.def.host&&!greet(bot,player,time))return
  const speak=text=>say(text,{from:bot.name,by:bot.id,to:player.id,bubble:true})
  if(bot.keeper)return talkKeeper(player,bot,speak)
  for(const giver of questGivers()){
   if(giver===bot)continue
   const q=giver.questsOffered?.find(q=>q.goal==='talk'&&q.npc===bot.npcId&&questActive(player,giver,q))
   if(q)return finishQuest(player,giver,bot,q)
  }
  const available=q=>!player.quests.has(questId(bot.npcId,q.slot))&&questReady(player,q)
  const offers=bot.questsOffered??[]
  const q=offers.find(q=>questActive(player,bot,q))
   ??offers.find(q=>!q.repeat&&available(q))??offers.find(available)
  const id=q?questId(bot.npcId,q.slot):null,state=player.quests.get(id)
  // A bring quest: holding what it asked for, it takes it and the quest is done (taken on the spot
  // if it had not been asked yet).
  if(q?.goal==='bring'&&state!==true&&holdsQuestItem(q.item,player)){
   if(state===undefined){
    player.quests.set(id,false)
    if(player.uid&&onQuest)questStep(player,()=>onQuest.start(player.uid,id)).catch(()=>{})
   }
   player.snack=null;player.roasting=false
   return finishQuest(player,bot,bot,q)
  }
  if(q&&state===undefined){
   player.quests.set(id,false)
   if(player.uid&&onQuest)questStep(player,()=>onQuest.start(player.uid,id)).catch(()=>{
    if(!player.questFinishing?.has(id)&&player.quests.get(id)===false)player.quests.delete(id)
   })
   const items=questReward(q)
   speak(q.text);return reply(player,`[퀘스트] ${q.title} — ${questGoal(q)}${items?` · 보상 ${items}`:''}`)
  }
  if(q&&state===false){speak(q.progress||q.text);return reply(player,`[진행 중] ${q.title} — ${questGoal(q)}`)}
  const locked=offers.find(q=>q.locked&&!player.quests.has(questId(bot.npcId,q.slot))&&!questReady(player,q))
  if(locked)return speak(locked.locked)
  const lines=bot.def.lines
  if(lines.length){
   player.lineAt??=new Map()
   const next=((player.lineAt.get(bot.npcId)??-1)+1)%lines.length
   player.lineAt.set(bot.npcId,next);return speak(lines[next])
  }
  const done=offers.find(q=>player.quests.get(questId(bot.npcId,q.slot))===true)
  speak(done?(done.done||'고마워요!'):'...')
 }
 // Visit quests: done on arriving near the spot.
 function checkVisits(player,time){
  if(player.npc||!player.quests?.size||time<(player.visitCheck??0))return
  player.visitCheck=time+250
  for(const giver of questGivers()){
   for(const q of giver.questsOffered){
    if(!questActive(player,giver,q))continue
    if(q.goal==='visit'&&Math.hypot(player.x-q.x,player.z-q.z)<=q.radius||q.goal==='tipsFriend'&&player.tipsFriend)finishQuest(player,giver,null,q)
   }
  }
 }
 const alive=p=>players.get(p.token)===p&&!p.respawnAt
 // A training dummy stays fixed to its stake, and clears the damage tally after 10 seconds.
 function pinDummy(d,time){
  const [x,z]=d.spawnAt
  Object.assign(d,{x,z,y:0,vy:0,knockX:0,knockZ:0,hp:d.maxHp,respawnAt:0,waveRide:null,sitting:-1,car:-1,seat:-1,bus:-1,flying:false,moving:false,dodgeEnd:0,punchAt:0})
  if(d.dealt&&time-d.dealtAt>10000)d.dealt=0
 }
 // A 시민봇's baton comes down (batonWindup after the swing started).
 function landBaton(bot,time){
  const m=bot.mind,t=m.chase
  m.swingAt=0
  if(bot.respawnAt||!t||!alive(t))return
  const point=bot.wildlife?catTarget(bot,t,open):t
  const dx=point.x-bot.x,dz=point.z-bot.z,d=Math.hypot(dx,dz)
  if(bot.wildlife&&!clearPath(bot.x,bot.z,point.x,point.z,open,false,bot.y))return
  // An admin-made NPC hits with its own weapon, reach and damage.
  const custom=bot.npc==='custom',citizen=bot.npc==='citizen'
  const reach=bot.wildlife?catReach(point):citizen?weapons.baton.range:(custom?bot.swing.reach:swingReach)+.3
  if(d>reach||t.dodgeEnd>time||Math.abs(t.y-bot.y)>2)return
  if(citizen&&!clearPath(bot.x,bot.z,t.x,t.z,open,false,bot.y))return
  if(d>.01&&(Math.sin(bot.yaw)*dx+Math.cos(bot.yaw)*dz)/d<.2)return
  if(guarded(t,bot))return
  const knock=custom?Math.max(7,(weapons[bot.weapon]?.knock[0]??0)*.5):7
  const bite=bot.wildlife&&bot.combo===2
  hurt(t,bite?Math.round(bot.def.damage*1.5):custom?bot.def.damage:batonDamage,bot);t.hit++;t.hitWeapon=custom?bot.weapon:'baton';bot.landed++
  if(t.car<0&&t.bus<0){
   pushed(t,bot,time)
   const force=bite?3:knock
   t.knockX=d>.01?dx/d*force:Math.sin(bot.yaw)*force;t.knockZ=d>.01?dz/d*force:Math.cos(bot.yaw)*force
  }
  // Knocked out: a 비서봇 on 호위 remembers it (and does not go after them again once they are back).
  if(!t.hp){m.chase=null;m.mode='back';m.beaten=t;m.beatenAt=time}
 }
 function setApparel(player,value){
  const clothing=normalizeApparel(value)
  for(const slot of apparelSlots)if(!player.gear.has(clothing[slot]))clothing[slot]=null
  if(player.clothing&&apparelSlots.every(slot=>player.clothing[slot]===clothing[slot]))return
  const stats=apparelStats(clothing),cap=maxHealth+stats.health
  // Keep the health percentage when changing gear, so swapping cannot heal damage.
  if(player.hp>0)player.hp=player.hp*cap/player.maxHp
  player.clothing=clothing;player.defense=stats.defense;player.maxHp=cap
  if(!hasJetSet(clothing))player.jetBall=false
 }
 // A dropped cup or marshmallow is tossed a little way ahead (unless a wall or water is there).
 const tossReach=1.3
 function dropHeld(player,time,open){
  const yaw=player.yaw,spot=blinkSpot({x:player.x,z:player.z,y:player.y||0},player.x+Math.sin(yaw)*tossReach,player.z+Math.cos(yaw)*tossReach,open)
  const x=spot.x,z=spot.z,y=Math.max(spot.y,waterDepth(x,z)>0?(player.y||0):spot.y)
  drops.push({id:++effectId,kind:player.cocoa?'cocoa':'marshmallow',x:+x.toFixed(2),y:+y.toFixed(2),z:+z.toFixed(2),yaw:+yaw.toFixed(2),toss:+Math.hypot(x-player.x,z-player.z).toFixed(2),lift:+((player.y||0)-y).toFixed(2),roast:+(player.snack??0).toFixed(3),full:player.cocoa===cocoaSips,...(player.cocoa&&player.treat&&player.treat!=='cocoa'?{treat:player.treat}:{}),at:time})
  if(drops.length>48)drops.shift()
  Object.assign(player,{snack:null,cocoa:0,roasting:false})
 }
 // 코코아 할머니: heals fast and, once nothing is pushing her, toddles back to her spot.
 function tendGrandma(granny,dt){
  granny.regenCredit=granny.hp<granny.maxHp?(granny.regenCredit||0)+dt*grandma.regen:0
  const healing=Math.floor(granny.regenCredit)
  if(healing){granny.hp=Math.min(granny.maxHp,granny.hp+healing);granny.regenCredit-=healing}
  const [hx,hz]=granny.spawnAt,dx=hx-granny.x,dz=hz-granny.z,far=Math.hypot(dx,dz)
  const settled=Math.hypot(granny.knockX,granny.knockZ)<1.5&&granny.y<.4
  granny.running=false
  if(far>.3&&settled){granny.moveX=dx/far;granny.moveZ=dz/far;granny.yaw=Math.atan2(dx,dz)}
  else{granny.moveX=0;granny.moveZ=0;if(far<=.3)granny.yaw=granny.homeYaw??grandma.yaw}
 }
 // 점멸 (see blinkSpot).
 function blink(player,tx,tz,open){
  const spot=blinkSpot(player,tx,tz,open)
  Object.assign(player,spot,{vy:player.flying?player.vy:0,knockX:0,knockZ:0});player.warped++
 }
 // 몬스터 빌딩 (shared/dungeon.mjs): 관리인 behind his counter in the hall, and the monsters
 // upstairs. They are admin-style NPCs (npc 'custom') the server makes itself (builtIn), so the
 // admin program's list leaves them alone.
 function addDungeon(){
  const k=addNpc('custom',keeper.name,keeper.x,keeper.z,keeper.yaw)
  Object.assign(k,{builtIn:true,keeper:true,npcId:-1})
  applyNpc(k,{name:keeper.name,x:keeper.x,z:keeper.z,yaw:keeper.yaw*180/Math.PI,look:keeper.look,attitude:'gentle',attackable:false,
   move:'stand',wander:0,pace:.6,sight:0,damage:0,respawn:5,weapon:'fist',hp:maxHealth,lines:keeper.lines,quest:null,enabled:true})
  k.maxHp=maxHealth;k.hp=maxHealth;k.mind=customMind()
  for(const spot of dungeonMonsters){
   const kind=monsterKinds[spot.kind],bot=addNpc('custom',kind.name,spot.x,spot.z,spot.yaw)
   Object.assign(bot,{builtIn:true,monster:spot.kind,within:inMonsterRoom,spawnAt:[spot.x,spot.z,spot.y],
    def:{...kind,attitude:'hostile',attackable:true,move:'wander',yaw:spot.yaw*180/Math.PI,lines:[],quest:null,enabled:true},
    swing:{reach:kind.reach,windup:kind.windup,every:kind.every},weapon:kind.weapon,owned:new Set([kind.weapon]),defense:0,robot:null,size:1,pose:'stand',maxHp:kind.hp})
   spawn(bot);bot.yaw=spot.yaw;bot.mind=customMind()
  }
 }
 function addWildlife(){
  for(const {kind,x,z} of jungleAnimals){
   const bear=kind==='bear',tiger=kind==='tiger',name=bear?'정글 곰':tiger?'정글 호랑이':'정글 표범'
   const spot=[[x,z],[x+2,z],[x,z+3],[x-3,z],[x,z-3]].find(([px,pz])=>clearAt(px,pz,open,0)&&waterDepth(px,pz)<.2)
   if(!spot)continue
   const [sx,sz]=spot
   const bot=addNpc('custom',name,sx,sz,0)
   Object.assign(bot,{builtIn:true,wildlife:kind,within:inJungle(sx,sz)?inJungle:undefined,runScale:tiger?1.75:2})
   applyNpc(bot,{name,x:sx,z:sz,yaw:0,look:'cat-0',attitude:'hostile',attackable:true,move:'wander',
    wander:14,pace:tiger?.9:1,hp:bear?480:tiger?350:245,weapon:'fist',damage:bear?52:tiger?42:32,sight:bear?21:tiger?19:23,lines:[]})
   bot.swing={reach:tiger?2.25:2.05,windup:480,every:bear?1200:tiger?1320:1040}
  }
 }
 function collectWildlife(player,animal){
  if(!animal?.lootable||!animal.respawnAt||animal.lootOwner!==(player.uid??player.id))return reply(player,'직접 잡은 동물의 가죽을 챙길 수 있어요.')
  if(!player.uid||!phoneStore?.collectHides)return reply(player,'가방을 쓰려면 광장에 계정으로 입장해 주세요.')
  if(spending.has(player.uid))return
  const amount=animal.lootAmount,death=animal.respawnAt
  animal.lootable=false;spending.add(player.uid)
  const kind=animal.wildlife
  Promise.resolve().then(()=>phoneStore.collectHides(player.uid,amount,kind)).then(bag=>{
   if(!bag)throw new Error('hide inventory full')
   player.hideBag={tiger:bag.tiger,leopard:bag.leopard,bear:bag.bear??0};reply(player,`${hideNames[kind]} × ${amount} 획득. 정글 잡화상에게 팔 수 있어요.`)
  }).catch(()=>{
   if(animal.respawnAt===death)animal.lootable=true
   reply(player,'가죽을 챙기지 못했어요. 가방을 확인해 주세요.')
  }).finally(()=>spending.delete(player.uid))
 }
 // 정글 잡화상: sells the hides picked in its window ({tiger, leopard, bear} counts), near the stall only.
 function sellWildlife(player,want){
  const count=v=>Number.isInteger(v)&&v>=0&&v<=10000?v:0
  const tiger=Math.min(count(want?.tiger),player.hideBag?.tiger??0),leopard=Math.min(count(want?.leopard),player.hideBag?.leopard??0)
  const bear=Math.min(count(want?.bear),player.hideBag?.bear??0)
  if(!hideTrader||Math.hypot(player.x-hideTrader.x,player.z-hideTrader.z)>6)return reply(player,'정글 잡화상 앞에서만 팔 수 있어요.')
  if(!player.uid||!phoneStore?.sellHides)return reply(player,'가죽을 팔려면 계정으로 입장해 주세요.')
  if(!tiger&&!leopard&&!bear)return reply(player,'팔 가죽을 골라 주세요.')
  if(spending.has(player.uid))return
  spending.add(player.uid)
  Promise.resolve().then(()=>phoneStore.sellHides(player.uid,{tiger,leopard,bear})).then(result=>{
   if(!result)return
   player.hideBag={tiger:result.tiger,leopard:result.leopard,bear:result.bear??0};setGold(player.uid,result.gold)
   const sold=[result.bear_sold?'곰 가죽 '+result.bear_sold+'장':'',result.tiger_sold?`호랑이 가죽 ${result.tiger_sold}장`:'',result.leopard_sold?`표범 가죽 ${result.leopard_sold}장`:''].filter(Boolean).join(', ')
   reply(player,`${sold} 판매 · +${result.tiger_sold*hidePrices.tiger+result.leopard_sold*hidePrices.leopard+(result.bear_sold??0)*hidePrices.bear}G`)
  },()=>reply(player,'가죽을 팔지 못했어요. 잠시 뒤 다시 시도해 주세요.')).finally(()=>spending.delete(player.uid))
 }
 // Gold for a player (a monster's drop, a hunting job's reward), then a line saying so.
 function payGold(player,amount,label,after=''){
  if(!player.uid||!onLoot)return reply(player,label+after)
  Promise.resolve(onLoot(player.uid,amount,label)).then(gold=>{if(gold!=null)setGold(player.uid,gold);reply(player,`${label} · +${amount}G${after}`)},
   ()=>reply(player,`${label} (골드를 받지 못했어요)${after}`))
 }
 // A monster fell: whoever beat it gets its gold, and it counts for their hunting job.
 function defeated(monster,by){
  if(!by||by.npc||!players.has(by.token))return
  const kind=monsterKinds[monster.monster],h=by.hunt,job=h?.taken?hunts[h.step%hunts.length]:null
  let after=''
  if(job&&job.monster===monster.monster&&h.kills<job.count){
   h.kills++
   after=h.kills>=job.count?` · 의뢰 완료! ${keeper.name}에게 돌아가세요`:` · 의뢰 ${h.kills}/${job.count}`
  }
  payGold(by,kind.gold,`${kind.name} 처치`,after)
 }
 // E beside 관리인: a hunting job (one after another), how it is going, or its reward.
 function talkKeeper(player,bot,speak){
  const h=player.hunt??={step:0,kills:0,taken:false},job=hunts[h.step%hunts.length],name=monsterKinds[job.monster].name
  if(h.taken&&h.kills>=job.count){
   Object.assign(h,{taken:false,kills:0,step:(h.step+1)%hunts.length})
   speak('수고했어! 약속한 보상이야. 다음 의뢰도 준비해 둘게.')
   return payGold(player,job.reward,`퀘스트 완료: ${job.title}`)
  }
  if(h.taken){
   player.lineAt??=new Map()
   const next=((player.lineAt.get(bot.npcId)??-1)+1)%keeper.lines.length
   player.lineAt.set(bot.npcId,next);speak(keeper.lines[next])
   return reply(player,`[진행 중] ${job.title} — ${name} ${h.kills}/${job.count}마리`)
  }
  Object.assign(h,{taken:true,kills:0})
  speak(`부탁 하나 하자. ${name} ${job.count}마리만 잡아 줘. 보상은 ${job.reward}G야!`)
  reply(player,`[퀘스트] ${job.title} — ${name} ${job.count}마리 잡기 · 보상 ${job.reward}G`)
 }
 // by: whoever dealt it (a 시민봇 goes after them; a 허수아비 just adds it up and never falls).
 function hurt(player,damage,by,ignoreDefense=false,cause=by?.weapon){
  if(player.ridingLift||protectedAfterDeath(player))return
  if(player.npc==='decoy'){toys.pop(player,now());return}
  // Remembered for a 비서봇 on 호위; a 비서봇 hits back.
  if(by&&by!==player){player.hurtBy=by;player.hurtAt=now()}
  if(player.npc==='assistant')helpers?.hurt(player,by)
  if(player.npc==='dummy'){
   player.dealt+=damage;player.dealtAt=now();player.bonks++
   const dx=by?player.x-by.x:0,dz=by?player.z-by.z:0,distance=Math.hypot(dx,dz)
   const strength=Math.min(1,.3+damage/45)
   const yaw=distance>.01?Math.atan2(dx,dz):(by?.yaw??player.yaw+Math.PI)
   player.bonkX=+(Math.sin(yaw)*strength).toFixed(2);player.bonkZ=+(Math.cos(yaw)*strength).toFixed(2)
   return
  }
  // Admin-made NPCs: 무적 ones take nothing; 중립 and 공격 ones go after whoever hurt them.
  if(player.npc==='custom'&&!player.def.attackable)return
  const before=player.hp
  player.hp=Math.max(0,player.hp-damageAfterDefense(damage,ignoreDefense?0:player.defense));player.hitAt=now()
  if(before>0&&!player.hp){
   player.respawnAt=player.hitAt+10000;player.punchAt=0
   if(!player.npc&&phoneStore?.recordDeath){
    const reason=({fall:'낙하',car:'차량 충돌',jetBall:'제트볼'})[cause]??weapons[cause]?.name??skills[cause]?.name??cause??'환경'
    const event={uid:player.uid??null,who:player.name,otherId:by?.npc?null:by?.uid??null,otherName:by?.name??'환경',reason}
    Promise.resolve().then(()=>phoneStore.recordDeath(event)).then(()=>{player.honors.deaths=(player.honors.deaths??0)+1}).catch(()=>console.warn('사망 기록 저장 실패'))
   }
  }
  if(player.wildlife&&before>0&&!player.hp){
   player.respawnAt=player.hitAt+60000
   player.lootOwner=by&&!by.npc?by.uid??by.id:null
   player.lootAmount=2+Math.floor(Math.random()*3)
   player.lootable=!!player.lootOwner
  }
  if(player.monster&&before>0&&player.hp<=0)defeated(player,by)
  if(player.npc==='citizen'&&player.hp>0)provoke(player,by,now())
  if(player.npc==='custom'&&player.hp>0&&player.def.attitude!=='gentle')provoke(player,by,now())
 }
 function fallImpact(p,damage,source){
  if(guarded(p,null))return
  const by=source&&players.get(source.token)===source?source:null
  const before=p.hp
  hurt(p,damage,by,true,'fall')
  if(p.hp===before)return
  p.hit++;p.hitWeapon='fall'
  if(!p.hp&&!p.npc&&by&&!by.npc){
   reply(by,p.name+' 님을 떨어뜨려 처치했어요.')
   reply(p,by.name+' 님에게 밀려 추락했어요.')
  }
 }
 function jetCollision(source,from,x,z,time){
  const dx=x-from.x,dy=source.y-from.y,dz=z-from.z
  const travel=dx*dx+dy*dy+dz*dz
  if(travel<.0004)return
  for(const [id,until] of source.jetHits)if(until<=time)source.jetHits.delete(id)
  for(const target of players.values()){
   if(target===source||target.respawnAt||target.car>=0||target.dodgeEnd>time||source.jetHits.has(target.id)||guarded(target,source))continue
   const along=Math.max(0,Math.min(1,((target.x-from.x)*dx+(target.y-from.y)*dy+(target.z-from.z)*dz)/travel))
   const contactX=from.x+dx*along,contactZ=from.z+dz*along,contactY=from.y+dy*along
   if(Math.hypot(target.x-contactX,target.z-contactZ)>.9||Math.abs(target.y-contactY)>.85||
     !clearAt((target.x+contactX)/2,(target.z+contactZ)/2,open,contactY))continue
   source.shieldUntil=0
   source.jetHits.set(target.id,time+jetSet.hitCooldown)
   hurt(target,jetSet.damage,source,false,'jetBall');target.hit++;target.hitWeapon='jetBall'
  }
 }
 const driverOf=car=>[...players.values()].find(p=>p.car===car.id&&p.seat===0&&!p.respawnAt)
 // quiet: the caller sends its own frame (WebSocket, or a poll from a new page) instead of the whole snapshot.
 const accepted=Object.freeze({ok:true})
 function input(token,command,quiet=false) {
  const player=players.get(token),time=now()
  if(!player&&replaced.has(token))return {replaced:true}
  if(!player || time-player.seen>linger)return null
  if(time-player.lastInput<40)return {limited:true}
  if(!command || ![command.x,command.z,command.yaw].every(Number.isFinite) ||
    !Number.isSafeInteger(command.sequence) || command.sequence<=player.sequence)return {invalid:true}
  if(player.heldBy){
   Object.assign(player,{seen:time,lastInput:time,sequence:command.sequence})
   return quiet?accepted:snapshot(player,time)
  }
  if(player.carrying)command={x:command.x,z:command.z,yaw:command.yaw,run:command.run,sequence:command.sequence,
   cast:command.cast==='toss'?'toss':undefined,tx:command.tx,tz:command.tz,seen:command.seen}
  const equippedTool=typeof command.tool==='string'&&Object.hasOwn(tools,command.tool)&&player.gear.has(command.tool)?command.tool:''
  if(player.portals&&equippedTool!=='portal')toys.clearPortals(player)
  if(command.clothing!==undefined)setApparel(player,command.clothing)
  if(command.appearance!==undefined)player.appearance=normalizeAppearance(command.appearance)
  // 얼음 (아이스 에이지): a frozen duck keeps facing the same way and does nothing at all.
  if(player.frozenUntil>time)command={...command,x:0,z:0,yaw:player.yaw,run:false,gas:0,steer:0,jump:false,interact:false,board:false,
   dodge:false,attack:false,toolUse:false,toolHeld:false,cast:undefined,eat:false,roast:false,emote:undefined,beamHeld:false,beamRelease:false,flightUp:false,flightDown:false,rolling:false,buy:undefined}
  // In a talk window: standing still (only 다음 moves the talk on).
  if(player.dialog){
   const next=command.dialogNext
   if(Number.isSafeInteger(next)&&next>(player.dialogNext??0)){player.dialogNext=next;nextLine(player,time)}
   command={...command,x:0,z:0,yaw:player.yaw,run:false,gas:0,steer:0,jump:false,interact:false,board:false,
    dodge:false,attack:false,toolUse:false,toolHeld:false,cast:undefined,eat:false,roast:false,emote:undefined,beamHeld:false,beamRelease:false,flightUp:false,flightDown:false,rolling:false,buy:undefined}
  }else if(Number.isSafeInteger(command.dialogNext))player.dialogNext=Math.max(player.dialogNext??0,command.dialogNext)
  // Standing in the bus: no rolls, jumps or flying (you walk the aisle).
  if(player.bus>=0)command={...command,dodge:false,jump:false,rolling:false,flightUp:false,flightDown:false}
  const x=Math.max(-1,Math.min(1,command.x)),z=Math.max(-1,Math.min(1,command.z))
  const length=Math.max(1,Math.hypot(x,z))
  Object.assign(player,{seen:time,lastInput:time,sequence:command.sequence,moveX:x/length,moveZ:z/length,
   running:command.run===true,fire:command.fire===true,
   gas:Number.isFinite(command.gas)?Math.max(-1,Math.min(1,command.gas)):0,
   steer:Number.isFinite(command.steer)?Math.max(-1,Math.min(1,command.steer)):0,yaw:Math.atan2(Math.sin(command.yaw),Math.cos(command.yaw))})
  if(typeof command.clerkQuest==='string'&&!player.respawnAt&&!player.dialog&&!player.flying&&player.frozenUntil<=time&&
   player.car<0&&player.bus<0&&player.sitting<0&&time>=player.interactReady){
   const clerk=clerks.find(c=>c.id===command.clerkQuest)
   if(clerk&&nearClerk(player,clerk)){
    const bot=clerkQuests.get(clerk.id)
    player.interactReady=time+650
    if(bot?.questsOffered.length||bot&&[...questGivers()].some(g=>g.questsOffered.some(q=>q.goal==='talk'&&q.npc===bot.npcId&&questActive(player,g,q))))talkToNpc(player,bot,time)
    else reply(player,'지금 받을 수 있는 퀘스트가 없어요.')
   }
  }
  if(Number.isSafeInteger(command.seen)&&command.seen>player.chatSeen&&command.seen<=player.chatSent)player.chatSeen=command.seen
  if(typeof command.chat==='string'){
   const id=command.chatRequest
   if(id===undefined||Number.isSafeInteger(id)&&id>player.chatRequest){
    if(id!==undefined)player.chatRequest=id
    talk(player,command.chat,time,typeof command.chatTo==='string'?command.chatTo.slice(0,64):undefined)
   }
  }
  player.phoneOpen=command.phoneOpen===true
  // 망원경: looking far off, so ducks and cars farther away are sent too (shared/netsync.mjs).
  player.farView=command.farView===true
  const phonePose=command.phonePose
  player.phonePose=phonePose==='read'&&player.phoneOpen||phonePose==='camera'||phonePose==='shoot'?phonePose:undefined
  // 퀘스트 창의 포기: a quest in progress is dropped (the NPC offers it again next time).
  if(command.questDrop===-1&&player.hunt?.taken){
   Object.assign(player.hunt,{taken:false,kills:0})
   reply(player,`의뢰를 포기했어요. ${keeper.name}에게 다시 말을 걸면 또 받을 수 있어요.`)
  }
  if(Number.isSafeInteger(command.questDrop)&&player.quests?.get(command.questDrop)===false&&!player.questFinishing?.has(command.questDrop)){
   const id=command.questDrop;player.quests.delete(id)
   if(player.uid&&onQuest?.drop)questStep(player,()=>onQuest.drop(player.uid,id)).catch(()=>{})
   reply(player,'퀘스트를 포기했어요. 주민에게 다시 말을 걸면 또 받을 수 있어요.')
  }
  // 전화 → 택시 (game/taxi.mjs).
  if(command.phone?.do==='payTaxi'){if(taxis&&(player.phoneReady??0)<=time){player.phoneReady=time+800;taxis.payNow(player,time)}}
  else if(command.phone?.do==='callTaxi'){if(taxis&&(player.phoneReady??0)<=time){player.phoneReady=time+1500;taxis.call(player,time)}}
  else if(command.phone?.do==='ring'||command.phone?.do==='answerBell'){
   if(!player.respawnAt&&!(player.frozenUntil>time)&&!player.dialog)tricks.bell(player,command.phone,time,equippedTool)
  }
  else if(command.phone)phone.act(player,command.phone,time)
  if(player.climb)return quiet?accepted:snapshot(player,time)
  if(player.ridingLift){
   const lift=lifts[player.ridingLift]
   const canSelect=lift.site==='observatory'?canSelectObservatoryFloor(player):nearCabinPanel(player,lift.position)
   if(canSelect)lift.request(command.mansion?.floor,time,true)
   player.gas=player.steer=0
   return quiet?accepted:snapshot(player,time)
  }
  // 내 차 (불러오기), 자율 주행 (map: M + right click), and orders for a 비서봇 (E window).
  if((nearGarageDesk(player)||sectorAt(player))&&!(player.bus>=0)&&!player.respawnAt&&player.car<0&&player.sitting<0&&(player.callReady??0)<=time&&
   typeof command.mansion?.car==='string'&&Number.isInteger(command.mansion.bay)&&mansionBays[command.mansion.bay]){
   player.callReady=time+500
   if(ownedCar(player,command.mansion.car,false,command.mansion.bay))reply(player,`${command.mansion.bay+1}번 주차칸에 차를 불렀어요.`)
  }
  // 노을 마을 / 솔바람 저택: taking your own car out into one of your home's parking spaces.
  if(command.parkCar&&typeof command.parkCar==='object'&&typeof command.parkCar.car==='string'&&!player.respawnAt&&player.car<0&&!(player.bus>=0)&&player.sitting<0&&(player.callReady??0)<=time){
   player.callReady=time+1500
   const mine=myHome(player),spot=parkingSpots[command.parkCar.spot]
   if(!spot||spot.home!==mine?.home)reply(player,'내 집 주차칸에서만 꺼낼 수 있어요.')
   else if(!canReachOutdoorParking(player,spot))reply(player,'집 밖에서 주차칸에 가까이 가면 차를 꺼낼 수 있어요.')
   else if(ownedCar(player,command.parkCar.car,false,undefined,spot))reply(player,'주차칸에 차를 꺼냈어요. 여기 세워 두면 다음에 와도 그대로 있어요.')
  }
  // 내 집 app: who else may go in.
  if(command.sellHome===true&&(player.homeReady??0)<=time){player.homeReady=time+1500;sellHome(player)}
  if(Array.isArray(command.homeGuests)&&(player.homeReady??0)<=time){
   player.homeReady=time+1500
   setGuests(player,command.homeGuests)
  }
  if(typeof command.callCar==='string'&&!player.respawnAt&&player.car<0&&!(player.bus>=0)&&player.sitting<0&&(player.callReady??0)<=time){
   player.callReady=time+1500
   phone.act(player,{do:'callCar',car:command.callCar},time)
  }
  if(command.autoDrive!==undefined&&player.car>=0&&!player.respawnAt&&!taxis?.go(player,command.autoDrive,time))autoDrive(player,command.autoDrive)
  if(ducks&&command.aiduck&&typeof command.aiduck==='object'&&(player.orderReady??0)<=time){player.orderReady=time+400;ducks.order(player,command.aiduck)}
  if(helpers&&command.assistant&&typeof command.assistant==='object'&&(player.orderReady??0)<=time){player.orderReady=time+400;helpers.order(player,command.assistant,time)}
  // 마시멜로 in hand: weapon and tool are put away (eating it gives them back); the right button
  // toasts it over a lit fire and the left button eats it.
  // 코코아 from the grandma (she asked; this is the yes): only empty-handed, on foot, next to her.
  if(command.cocoa===true&&player.snack==null&&!player.cocoa&&player.car<0&&!player.respawnAt){
   const granny=[...players.values()].find(p=>p.npc==='grandma'&&!p.respawnAt&&Math.hypot(p.x-player.x,p.z-player.z)<grandma.reach+1)
   if(granny){
    Object.assign(player,{cocoa:cocoaSips,treat:'cocoa',roasting:false,dodgeEnd:0,punchAt:0,rolling:false,flying:false})
    say('따뜻할 때 마시렴~',{from:granny.name,by:granny.id,to:player.id,bubble:true})
   }
  }
  // 보드게임 카페: start (the 방장), flip a card or ring the bell at the table you sit at.
  if(command.boardFlip===true||command.boardRing===true||command.boardStart===true||typeof command.boardAct==='string'){
   const seat=tableOf(player),game=seat&&boardGames[seat.table]
   if(game){syncBoardGames();if(command.boardStart===true)game.start(player.id);if(command.boardFlip===true)game.flip?.(player.id);if(command.boardRing===true)game.ring?.(player.id);if(typeof command.boardAct==='string')game.act?.(player.id,command.boardAct)}
  }
  // 구세군's ask (the yes): 100G into the 자선냄비, next to him.
  if(command.donate===true&&!player.respawnAt){
   const ringer=[...players.values()].find(p=>p.npc==='bell'&&!p.respawnAt&&Math.hypot(p.x-player.x,p.z-player.z)<bellRinger.reach+1.5)
   if(ringer)donate(player,ringer)
  }
  // A 코코아 cup in hand works the same way: left button sips it (two sips and it is empty).
  if(player.snack!=null||player.cocoa){
   player.roasting=player.snack!=null&&command.roast===true
   if(command.eat===true&&!player.respawnAt&&player.snack!=null){
    const roast=player.snack
    player.hp=Math.min(player.maxHp,player.hp+snackHeal(roast))
    player.snack=null;player.roasting=false;player.ate=+roast.toFixed(3);player.eats=(player.eats??0)+1
   }else if(command.eat===true&&!player.respawnAt&&player.cocoa&&time>=(player.sipReady??0)){
    player.sipReady=time+sipEvery
    player.hp=Math.min(player.maxHp,player.hp+(player.treat==='cocoa'?cocoaHeal:foodHeal));player.cocoa--;player.sips=(player.sips??0)+1
    command={...command,attack:false}
   }
   if(player.snack!=null||player.cocoa)command={...command,weapon:'fist',tool:'',attack:false,toolUse:false,toolHeld:false,arrowSteer:undefined,beamHeld:false,beamRelease:false,rolling:false}
  }else player.roasting=false
  // Weapon swaps are ignored mid-swing so a queued hit keeps the weapon it started with.
  if(player.owned.has(command.weapon) && !player.punchAt)player.weapon=command.weapon
  if(player.weapon!=='bow')player.bowDrawAt=null
  if(player.weapon!==player.drawWeapon||player.respawnAt||player.car>=0||player.bus>=0||player.sitting>=0||
   player.waveRide||player.ridingLift||player.frozenUntil>time||player.dodgeEnd>time||command.dodge===true||player.snack!=null||player.cocoa)player.baseballDrawAt=null
  player.repulsorHeld=command.beamHeld===true
  const rayAim=command.rayAim
  const aim=Array.isArray(rayAim)&&rayAim.length===3&&rayAim.every(n=>Number.isFinite(n)&&Math.abs(n)<halfSize*2)?rayAim:null
  player.repulsorAim=aim
  player.repulsorPitch=command.rayPitch===true
  player.horn=command.horn===true
  if(player.car>=0&&!player.respawnAt){
   const car=cars[player.car],seat=command.vehicleSeat
   if(Number.isInteger(seat)&&seat>=0&&seat<specOf(car).seatsAt.length&&seat!==player.seat&&mayTakeSeat(player,car,seat)&&
    ![...players.values()].some(p=>p.car===car.id&&p.seat===seat&&!p.respawnAt))player.seat=seat
   if(player.seat===0&&hasHorn(car)&&command.hornTap===true)player.hornUntil=time+120
   if(player.seat!==0)player.hornUntil=0
   if(player.seat===0&&canBeam(car)&&typeof command.highBeam==='boolean')car.highBeam=command.highBeam
  }
  const interactId=command.interactId
  const jumpId=command.jumpId
  const jump=command.jump===true&&(jumpId===undefined||Number.isSafeInteger(jumpId)&&jumpId>(player.jumpId??0))
  if(jump&&jumpId!==undefined)player.jumpId=jumpId
  const rideSeat=seats[player.sitting]
  if(jump&&!player.respawnAt&&rideSeat?.kind==='seesaw')pushSeesaw(playFor(rideSeat),rideSeat.end)
  const jumpingOff=jump&&!player.respawnAt&&(rideSeat?.kind==='swing'||rideSeat?.kind==='spinner')
  if(jumpingOff)jumpFromSwing(player,rideSeat,time)
  const use=command.interact===true&&(interactId===undefined||Number.isSafeInteger(interactId)&&interactId>player.interactId)
  const board=command.board===true
  if(use&&interactId!==undefined)player.interactId=interactId
  if(player.sitting>=0)player.yaw=seats[player.sitting].yaw
  if(!player.respawnAt&&player.sitting>=0&&use&&!board&&player.interactReady<=time)interact(player,time,command.useYaw,false)
  if(typeof command.buy==='string'&&!player.respawnAt)buy(player,command.buy,time)
  if(typeof command.buyCar==='string'&&!player.respawnAt)buyCar(player,command.buyCar,time)
  if(command.sellHides&&typeof command.sellHides==='object'&&!player.respawnAt)sellWildlife(player,command.sellHides)
  // 감정표현: anyone standing (not driving, not knocked out) can play one, at most every 600 ms.
  if(typeof command.emote==='string'&&emoteIds.has(command.emote)&&!player.respawnAt&&player.car<0&&!(player.emoteReady>time)){
   player.emote=command.emote;player.emoteAt=time;player.emotes=(player.emotes??0)+1;player.emoteReady=time+600
   reactToEmote(player,command.emote,time)
  }
  else if(!player.respawnAt&&player.sitting<0&&!player.waveRide) {
   player.tool=equippedTool
   player.umbrella=equippedTool==='umbrella'&&command.toolHeld===true&&player.car<0&&!player.jetBall&&!player.diving
   const mode=flightMode(player.tool,player.clothing)
   if(!mode||player.car>=0||player.y>flightProfiles[mode].limit+.01)player.flying=false
   const jet=hasJetSet(player.clothing),swimming=player.car<0&&!player.flying&&player.swimming===true
   if(!player.diving&&jet&&!swimming&&!player.flying&&player.car<0&&command.dodge===true&&time>=player.jetReady){
    player.jetBall=!player.jetBall;player.jetReady=time+jetSet.toggleCooldown
    player.dodgeEnd=0;player.punchAt=0
   }
   const rolling=!player.jetBall&&!player.flying&&player.car<0&&player.weapon==='roller'&&command.rolling===true&&player.y<.4&&player.dodgeEnd<=time
   if(rolling&&!player.rolling)player.roller={yaw:player.yaw,speed:0}
   player.rolling=rolling
   player.flightUp=command.flightUp===true;player.flightDown=command.flightDown===true
   const toolAllowed=!havenAt(player.x,player.z)
   if(toolAllowed&&!player.jetBall&&command.toolUse===true&&player.tool==='hook'&&player.car<0&&!rolling&&player.hookReady<=time){player.shieldUntil=0;hooks.fire(player,time)}
   if(toolAllowed&&!player.jetBall&&command.toolUse===true&&player.tool==='arrow')arrows.aim(player,command.arrowTarget,time)
   // Right button held on empty ground: steer the arrow there (harmless, ignores the cooldown).
   if(player.tool==='arrow'){if(toolAllowed&&!player.jetBall&&command.arrowSteer!==undefined)arrows.steer(player,command.arrowSteer,time);else arrows.release(player,time)}
   if(toolAllowed&&!player.jetBall&&command.toolUse===true&&Object.hasOwn(gadgets,player.tool)&&!rolling){
    const used=toys.use(player,player.tool,command,time)
    if(used&&(player.tool==='banana'||player.tool==='magnet'))player.shieldUntil=0
   }
   toys.hold(player,toolAllowed&&command.toolHeld===true,time)
   // In deep water Space kicks up towards the surface and Ctrl dives.
   if(swimming&&jump)player.vy=Math.max(player.vy,3.4)
   if(swimming&&command.dodge===true)player.vy=Math.min(player.vy,-3.6)
   if(!player.diving&&!swimming&&!rolling&&player.car<0&&jump&&!jumpingOff){
    if(!player.flying&&onDiveDeck(player)&&flightGrounded(player,open)){
     Object.assign(player,{diving:true,yaw:0,vy:diveLaunch,surfing:false,jetBall:false,dodgeEnd:0});player.jumps++
    }else if(!player.flying&&player.sliding<0&&rideStartAt(player)>=0&&flightGrounded(player,open)){
     // 크레이지 베이's slides: Space at the top of one and it carries you down (sliding: seconds in).
     Object.assign(player,{sliding:0,ride:rideStartAt(player),vy:0,surfing:false,jetBall:false,dodgeEnd:0,rolling:false})
    }else if(!player.jetBall&&canToggleFlight(player,mode,open))flightTap(player,time)
    else if(flightGrounded(player,open)){player.jumps++;player.vy=jumpSpeed*(player.jetBall?jetSet.jump:1)}
   }
   if(!player.diving&&!player.flying&&use&&player.interactReady<=time){player.interactReady=time+250;interact(player,time,command.useYaw,board)}
   if(player.ridingLift||player.climb)return quiet?accepted:snapshot(player,time)
   // Skill cast: only owned skills, off cooldown, aimed within range (clamped).
   const skill=command.cast
   const secondary=toolGun(player.tool)
   if(secondary&&toolAllowed&&!rolling&&(command.toolUse===true||command.toolHeld===true))rays.rifle(player,time,aim,secondary,true)
   const selfCast=skill==='carry'||skill==='giant'||skill==='stealth'||skill==='haste'
   if(!player.jetBall&&!rolling&&player.car<0 && typeof skill==='string' && player.skills.has(skill) && Object.hasOwn(skills,skill) &&
     (selfCast||Number.isFinite(command.tx)&&Number.isFinite(command.tz)) && (player.skillReady[skill]??0)<=time+(selfCast?0:60)) {
    const rule=skills[skill],at=castTarget(skill,player.x,player.z,command.tx,command.tz)
    player.skillReady[skill]=time+rule.cooldown
    player.casts++;player.castSkill=skill;player.castAt=time;player.castX=at.x;player.castZ=at.z;player.castFromX=player.x;player.castFromZ=player.z
    // A wave rolls from the caster toward the aim; other skills strike the aimed spot.
    if(['swap','spring','carry','toss','kick'].includes(skill)){
     if(tricks.cast(player,skill,at,time)){
      if(skill!=='spring')player.shieldUntil=0
     }else{
      player.skillReady[skill]=time
      player.failedCast=skill;player.failedAt=time;player.failedSequence=player.casts
      reply(player,skill==='spring'?'샘을 놓을 수 없는 곳이에요.':'기술을 쓸 수 있는 상대가 가까이 없어요.')
     }
    }
    else if(skill==='giant')player.giantUntil=time+rule.duration
    else if(skill==='blink'){blink(player,at.x,at.z,open);player.dodgeEnd=0}
    else if(skill==='haste')player.hasteUntil=time+rule.duration
    else if(selfCast)player.stealthUntil=time+rule.duration
    else if(rule.speed){
     player.shieldUntil=0
     const dx=at.x-player.x,dz=at.z-player.z,length=Math.hypot(dx,dz)
     const ux=length>.01?dx/length:Math.sin(player.yaw),uz=length>.01?dz/length:Math.cos(player.yaw)
     waves.push({skill,caster:player,x:player.x,y:player.y,z:player.z,ux,uz,home:houseAt(player.x,player.z),start:time+rule.delay,rolled:0,hit:new Set(),carried:new Set()})
    }else{
     if(rule.damage||rule.freeze)player.shieldUntil=0
     player.strikes.push({skill,x:at.x,z:at.z,y:player.y,at:time+rule.delay})
    }
   }
   if(!player.diving&&!jet&&!swimming&&!rolling&&!player.flying&&player.car<0 && command.dodge===true && player.dodgeReady<=time) {
    const moving=Math.hypot(x,z)>.01
    player.dodgeX=moving?x/length:Math.sin(player.yaw)
    player.dodgeZ=moving?z/length:Math.cos(player.yaw)
    if(moving){const direction=Math.hypot(player.dodgeX,player.dodgeZ);player.dodgeX/=direction;player.dodgeZ/=direction}
    player.dodgeReady=time+dodgeCooldown*1000
    player.dodgeEnd=time+dodgeTime*1000
    player.dodges++
    player.punchAt=0
   } else if(player.weapon==='repulsor'){
    rays.trigger(player,time,command.attack===true,command.beamRelease===true)
   } else if(player.weapon==='rifle'){
    if(command.attack===true)rays.rifle(player,time,aim)
   } else if(player.weapon==='ak47'||isCompactGun(player.weapon)){
    if(command.attack===true||command.beamHeld===true)rays.rifle(player,time,aim,player.weapon)
   } else if(player.weapon==='bow'){
    rays.bowString(player,time,command.beamHeld===true,aim)
   } else if(holdMelee(player.weapon,player.stars[player.weapon])){
    heldMeleeInput(player,command,time)
   } else if(!player.mining&&!player.jetBall&&player.weapon!=='roller'&&player.car<0 && command.attack===true && player.dodgeEnd<=time && startAttack(player,player.weapon,time,60,player.stars[player.weapon])>=0) {
    if(['boomerang','brush','rod'].includes(player.weapon)){player.shieldUntil=0;tricks.attack(player,time,aim)}
    else{
     if(player.weapon==='pan')player.parryUntil=time+(player.stars.pan>=3?500:player.stars.pan>=1?380:280)
     beginMelee(player,time)
    }
   }
  }
  return quiet?accepted:snapshot(player,time)
 }
 function beginMelee(player,time){
  player.shieldUntil=0
  player.attack++
  player.punchStage=0
  const flurry=player.weapon==='katana'&&player.combo===2
  player.punchAt=time+(flurry?katanaFlurry[0].at:windupFor(player.weapon,player.combo))
  player.punchWeapon=player.weapon
 }
 function heldMeleeInput(player,command,time){
  if(player.car>=0||player.bus>=0||player.jetBall||player.diving||player.frozenUntil>time||
   player.dodgeEnd>time||player.snack!=null||player.cocoa){player.baseballDrawAt=null;return}
  const held=command.beamHeld===true&&!command.beamRelease,id=player.weapon
  if(player.baseballDrawAt==null){
   if(!command.attack||time+60<player.attackReady)return
   player.drawWeapon=id;player.spinTicks=0
   if(held){player.baseballDrawAt=time;return}
  }else if(!held&&!command.beamRelease){player.baseballDrawAt=null;return}
  const elapsed=time-(player.baseballDrawAt??time)
  if(id==='hammer'&&elapsed>=baseballCharge.hold){
   // 한 번 누를 때 0.5초 간격으로 최대 여덟 바퀴. 입력이 끊겨도 밀린 타격은 합산하지 않는다.
   if(held&&elapsed<=4000&&player.spinTicks<8&&(!player.spinTicks||time>=player.spinNext)){
    player.spinTicks++;player.spinNext=time+500
    player.combo=3;player.lastAttackAt=time;player.attackReady=time+weapons.hammer.recover
    beginMelee(player,time);player.punchAt=time
   }
   if(!held)player.baseballDrawAt=null
   if(player.spinTicks||held)return
  }
  if(held)return
  player.baseballDrawAt=null
  if(elapsed<baseballCharge.hold||id==='hammer'){
   if(startAttack(player,id,time,60,3)>=0)beginMelee(player,time)
   return
  }
  player.baseballSwingPower=baseballPower(elapsed)
  player.combo=id==='toy_hammer'?2:3
  player.lastAttackAt=time;player.attackReady=time+weapons[id].recover
  beginMelee(player,time)
 }
 // The whole picture for one player (tests, and pages from before 네트워크 개편 that still poll for it).
 function snapshot(player,time){
  return {...sharedTop(time),...personalTop(player,time),cars:activeCars().map(car=>carView(car,player)),
   players:[...players.values()].map(p=>personalEntry(publicEntry(p,time),p,player,time))}
 }
 // Chat lines this player has not acknowledged yet (up to 12).
 function chatNews(player,time){
  const news=[]
  for(let i=chat.length?Math.max(0,player.chatSeen-chat[0].id+1):0;i<chat.length&&news.length<12;i++){
   const {id,from,by,to,title,text,system,bubble,npc,channel,uids,names,expires}=chat[i]
   if(Array.isArray(to)?!to.includes(player.id):to&&to!==player.id&&!bubble)continue
   const peer=channel==='friend'?uids.find(uid=>uid!==player.uid)??uids[0]:undefined
   news.push({id,from,by,...(title?{title}:{}),text,system,...(npc?{npc:true}:{}),remaining:expires-time,...((bubble&&to!==player.id||typeof to==='string'&&to!==player.id)?{bubbleOnly:true}:{}),
    ...(channel?{channel}:{}),...(peer?{peer,peerName:names[peer]}:{})})
   player.chatSent=Math.max(player.chatSent,id)
  }
  return news
 }
 // What only this player sees: their quests, phone, talk window, gold, elevator…
 function personalTop(player,time){
  expireChat(time)
  const phoneState=phone.view(player)
  if(player.bellInvite?.end>time)phoneState.bell={id:player.bellInvite.id,name:player.bellInvite.from.name}
  else player.bellInvite=null
  if(player.tool==='bell'&&player.gear.has('bell'))phoneState.hasBell=true
  const news=chatNews(player,time)
  const elevator=(lifts.mansion??lifts[estates[0]?.id]??lifts.observatory).view(time),observatoryElevator=lifts.observatory.view(time)
  const lift=player.ridingLift==='mansion'?elevator:player.ridingLift==='observatory'?observatoryElevator:player.ridingLift?lifts[player.ridingLift]?.view(time)??null:null
  const apartmentElevators=apartmentLifts.map((_,a)=>lifts[apartmentLiftSite(a)].view(time))
  const estate={...(estates.some(e=>e.id!=='mansion')?{estateLifts:estates.map(e=>lifts[e.id].view(time))}:{}),water:[...mansionWater],villaWater:[...villaWater],bays:sectorAt(player)?.bays.map(b=>sectorBusy(b))??(inMansionGarage(player)?mansionBays.map((_,id)=>garageBayBusy(player,id)):[]),elevator,observatoryElevator,...(apartmentElevators.length?{apartmentElevators,apartmentTv:[...apartmentTv]}:{}),lift,liftSite:player.ridingLift}
  const quests=[]
  if(player.quests?.size)for(const bot of questGivers()){
   for(const q of bot.questsOffered){
    const id=questId(bot.npcId,q.slot)
    if(!player.quests.has(id))continue
    // Where to go, for 지도에 표시: the spot, the NPC to talk to, or (bring) the giver itself.
    const goal=q.goal==='visit'?q:q.goal==='talk'?questDestination(q.npc)??bot:bot
    quests.push({id,title:q.title,goal:questGoal(q),giver:bot.name,reward:q.reward,
     ...(q.rewardItem?{rewardItem:questRewardItems[q.rewardItem]}:{}),done:player.quests.get(id),repeat:q.repeat===true,x:Math.round(goal.x),z:Math.round(goal.z)})
   }
  }
  // 관리인's hunting job (id -1).
  if(player.hunt?.taken){
   const h=player.hunt,job=hunts[h.step%hunts.length],name=monsterKinds[job.monster].name,back=h.kills>=job.count
   quests.push({id:-1,title:job.title,goal:back?`${keeper.name}에게 돌아가 E`:`${name} ${h.kills}/${job.count}마리 잡기 (${dungeon.name})`,giver:keeper.name,reward:job.reward,done:false,repeat:true,
    x:Math.round(back?keeper.x:dungeon.x),z:Math.round(back?keeper.z:dungeon.z)})
  }
  return {estate,quests,nap:napView(player),home:homeView(player),trade:player.trade,charity:player.charity??null,phone:phoneState,board:boardView(player),
   dialog:player.dialog?{name:player.dialog.npc.name,me:player.dialog.lines[player.dialog.index].me,text:player.dialog.lines[player.dialog.index].text,index:player.dialog.index,count:player.dialog.lines.length}:null,
   gold:player.gold,toys:toys.snapshot(time,player),chat:news}
 }
 // What everyone sees the same: the clock, rides, shots in the air, doors, coins…
 function sharedTop(time){
  const {swings,swingRates,tilt,tiltRate,turn,spinRate}=playground
  const wallTime=clock()
  let playerCount=0
  for(const p of players.values())if(!p.npc&&time-p.seen<=linger)playerCount++
  return {playerCount,winterMs:wallTime,parkMs:Math.floor(time%wavePeriod),locked:lockedAccounts!==null||whitelist!==null,day:+timeOfDay(wallTime,timeOffset).toFixed(5),spin:+carouselAngleAt(time).toFixed(4),
   rides:{courts:plays.slice(1).map(({swings,swingRates,tilt,tiltRate,turn,spinRate})=>({swings:[...swings],swingRates:[...swingRates],tilt,tiltRate,turn,spinRate})),swings:[...swings],swingRates:[...swingRates],tilt,tiltRate,turn,spinRate,cannons:cannonAim.map(a=>[+a.yaw.toFixed(3),a.firing?1:0,+a.lift.toFixed(2)])},
   tricks:tricks.snapshot(time),repulsors:rays.snapshot(time),coins:coins.map(({until,...coin})=>({...coin,left:until-time})),paint:paint.map(({until,...p})=>({...p,left:until-time})),hooks:hooks.snapshot(),arrows:arrows.snapshot(time),
   bladeHits:bladeHits.map(({until,...hit})=>({...hit,left:Math.max(0,until-time)})),drops:drops.map(({at,...drop})=>({...drop,age:time-at})),doors:open,fires:[...fires],props:propSnapshot(knocked,time)}
 }
 // One duck as everyone sees it. What differs by who looks (their own gauges, a 비서봇 or AI 오리 of
 // theirs, loot that is theirs) is added by personalEntry.
 function publicEntry(p,time){
  return {
   ...(p.wildlife?{wildlife:p.wildlife,lootable:!!p.respawnAt&&p.lootable&&false}:{}),
   ...(seats[p.sitting]?.kind==='spinner'&&!p.respawnAt?{ridePush:time-p.seen<300?Math.sign(p.steer??0):0}:{}),
   ...(seats[p.sitting]?.kind==='cannon'&&!p.respawnAt?{sittingCannon:seats[p.sitting].cannon}:{}),
   swept:!!p.waveRide&&!p.respawnAt,diving:!!p.diving&&!p.respawnAt,sliding:p.sliding>=0&&!p.respawnAt?+p.sliding.toFixed(3):-1,ride:p.sliding>=0?p.ride??0:undefined,treat:p.cocoa?p.treat:undefined,surfing:!!p.surfing,sitting:p.respawnAt?-1:p.sitting,flying:p.flying&&p.car<0&&!p.respawnAt,flightMode:p.flying?flightMode(p.tool,p.clothing):null,flightBoost:p.flying?(p.thrust??0):0,rolling:p.rolling&&p.car<0&&!p.respawnAt,hookLeft:Math.max(0,p.hookReady-time),toolLeft:p.tool==='bell'?Math.max(0,(p.bellReady??0)-time):Math.max(0,(p.secondaryMags?.[toolGun(p.tool)]?.until??p.toyReady?.[p.tool]??0)-time),slipped:p.slipped??0,arrowLeft:Math.max(0,p.arrowReady-time),car:p.car,seat:p.seat,bus:p.respawnAt||!(p.bus>=0)?-1:p.bus,busSide:+(p.busSide??0).toFixed(3),busAlong:+(p.busAlong??0).toFixed(3),id:p.id,name:p.name,appearance:p.appearance,clothing:p.clothing,maxHp:p.maxHp,x:p.x,z:p.z,y:p.y,yaw:p.yaw,hp:p.hp,moving:p.moving,running:p.running,
   dodging:p.dodgeEnd>time,dodges:p.dodges,jumps:p.jumps,bounces:p.bounces,warped:p.warped,seatWarp:p.seatWarp!==undefined&&p.seatWarp===p.warped,
   swingJump:p.swingJump!==undefined&&p.swingJump===p.warped||undefined,swingCarry:p.swingCarry||undefined,swingCarryX:p.swingCarryX||undefined,vy:p.vy,ack:p.sequence,dodgeYaw:Math.atan2(p.dodgeX,p.dodgeZ),
   ...(p.giantUntil>time&&!p.respawnAt?{giant:true}:{}),
   ...(p.umbrella&&p.vy<0&&p.car<0&&!p.swimming&&!p.respawnAt?{umbrella:true}:{}),
   ...(p.failedAt+500>time&&p.failedSequence===p.casts?{failedCast:p.failedCast,failedSeq:p.casts}:{}),
   ...(toolGun(p.tool)?{sidearm:toolGun(p.tool)}:{}),
   ...(isCompactGun(p.weapon)?{compactReload:Math.max(0,(p.primaryMags?.[p.weapon]?.until??0)-time)}:{}),
   ...(p.hasteUntil>time&&!p.respawnAt?{haste:p.hasteUntil-time}:{}),
   weapon:p.weapon,climbing:!!p.climb||undefined,wideRoller:p.weapon==='roller'&&p.stars?.roller>=1||undefined,fireFlash:p.fireFlash,beaming:rays.active(p),repulsorLeft:Math.max(0,p.repulsorReady-time),repulsorTotal:p.repulsorTotal,rifleLeft:p.weapon==='rifle'?Math.max(0,p.attackReady-time):0,akRounds:p.weapon==='ak47'?p.akRounds??magazine('ak47',p.stars.ak47).rounds:undefined,akReload:p.weapon==='ak47'?Math.max(0,(p.akReloadUntil??0)-time):undefined,bowDraw:p.weapon==='bow'&&p.bowDrawAt!=null?+Math.min(1,(time-p.bowDrawAt)/bowDraw(p.stars.bow)).toFixed(3):0,bowShots:p.bowShots??0,
   ...(holdMelee(p.weapon,p.stars?.[p.weapon])?{baseballDraw:p.baseballDrawAt==null||p.hp<=0?0:Math.min(1,(time-p.baseballDrawAt)/baseballCharge.max),baseballLeft:Math.max(0,p.attackReady-time)}:{}),
   ...(p.heldBy?{heldBy:p.heldBy.id}:p.carrying?{carrying:p.carrying.id}:{}),
   combo:p.combo,attack:p.attack,hit:p.hit,hitWeapon:p.hitWeapon,landed:p.landed,
   phonePose:p.hp>0&&p.car<0&&p.bus<0&&!p.ridingLift&&!p.flying&&!p.diving?p.phonePose:undefined,
   guest:p.guest||undefined,
   casts:p.casts,castSkill:p.castSkill,castX:p.castX,castZ:p.castZ,castFromX:p.castFromX??p.x,castFromZ:p.castFromZ??p.z,grants:p.grants,emote:p.emote??'',emotes:p.emotes??0,snack:p.snack==null||p.respawnAt?null:+p.snack.toFixed(3),cocoa:p.respawnAt?0:p.cocoa||0,sips:p.sips??0,roasting:!!p.roasting,eats:p.eats??0,ate:p.ate??0,
   cooldown:Math.max(0,(p.dodgeReady-time)/1000),frozen:p.respawnAt?0:Math.max(0,(p.frozenUntil??0)-time),jetBall:!!p.jetBall&&!p.respawnAt,jetLeft:Math.max(0,((p.jetReady??0)-time)/1000),respawn:Math.max(0,(p.respawnAt-time)/1000),
   ...(p.title?{title:p.title}:{}),
   ...(p.mining?{rock:p.mining.rock,miningLeft:Math.max(0,p.mining.end-time),miningDuration:p.mining.duration}:{}),
   ...(p.shieldUntil>time?{shieldLeft:Math.ceil((p.shieldUntil-time)/1000)}:{}),
   ...(!p.respawnAt&&p.stealthUntil>time?{stealth:p.stealthUntil-time}:{}),
   ...(p.npc&&p.npc!=='decoy'?{npc:p.npc,dealt:Math.round(p.dealt),bonks:p.bonks,bonkX:p.bonkX,bonkZ:p.bonkZ,angry:!!p.mind?.chase}:{}),
   ...(p.npc==='custom'?{robot:p.robot,npcId:p.npcId,monster:p.monster,talk:!!(p.def.lines.length||p.questsOffered?.length),attitude:p.def.attitude,invincible:!p.def.attackable,size:p.size??1,pose:p.pose??'stand'}:{})
  }
 }
 // Whether p looks different to viewer than to everyone else.
 const personalTo=(p,viewer)=>p===viewer||p.npc==='aiduck'&&!!ducks||p.npc==='assistant'||!!p.wildlife&&!!p.respawnAt&&!!p.lootable
 function personalEntry(entry,p,viewer,time){
  if(!personalTo(p,viewer))return entry
  const out={...entry}
  if(p===viewer&&!p.npc){
   const ms=clock()
   out.dailyDigs=dailyDigs(p.miner,ms)
   if(p.miner?.nodes)out.veinState=veins.map((_,i)=>{
    const node=p.miner.nodes[i]
    return node?.until>ms?-Math.ceil((node.until-ms)/1000):node?.hits??0
   })
  }
  if(p.mined&&time-p.mined.at<2000)out.mined=p.mined.id
  if(p===viewer&&Object.keys(p.oreBag??{}).length)out.oreBag=p.oreBag
  if(p===viewer){out.bambooCharge=+(p.bambooCharge??bambooCapacity).toFixed(2);out.hides=(p.hideBag?.tiger??0)+(p.hideBag?.leopard??0)+(p.hideBag?.bear??0);out.hideBag=p.hideBag}
  if(p.wildlife)out.lootable=!!p.respawnAt&&p.lootable&&p.lootOwner===(viewer.uid??viewer.id)
  if(p.npc==='aiduck'&&ducks)out.aiduck=ducks.viewOf(p,viewer)
  if(p.npc==='assistant')out.assistant={desk:p.desk,owner:helpers?.ownerOf(p)?.name??(p.ownerUid?'(자리 비움)':null),mine:!!helpers?.isMine(p,viewer),left:helpers?.isMine(p,viewer)?helpers.leftOf(p):null,order:p.order,guard:!!p.guard,wheel:p.wheel!==false,price:helpers?.price??0}
  return out
 }
 // 네트워크 개편: the public part of every duck and car is made once per tick and kept as the same
 // object while nothing in it changes, so each player's frame (shared/netsync.mjs) only compares
 // and sends what is near them and what changed.
 let frameTick=0,shared=null
 const frozenJson=new WeakMap()
 const jsonOf=value=>{let json=frozenJson.get(value);if(json===undefined){json=JSON.stringify(value);frozenJson.set(value,json)}return json}
 // next with its nested objects copied (the live ones change in place), or prev when nothing changed.
 function steady(next,prev){
  let changed=!prev
  for(const key in next){
   const value=next[key]
   if(value!==null&&typeof value==='object'){
    const json=JSON.stringify(value),old=prev?.[key]
    if(old!==null&&typeof old==='object'&&jsonOf(old)===json)next[key]=old
    else{next[key]=JSON.parse(json);frozenJson.set(next[key],json);changed=true}
   }else if(!changed&&prev[key]!==value)changed=true
  }
  if(!changed)for(const key in prev)if(!(key in next)){changed=true;break}
  return changed?next:prev
 }
 const onMap=(p,time)=>!(p.wildlife||p.monster||p.def?.attitude==='hostile'||p.stealthUntil>time||seats[p.sitting]?.kind==='wardrobe'||p.npc==='decoy')
 function sharedFrame(time){
  if(shared?.tick===frameTick)return shared
  const prev=shared,entries=new Map(),raw=new Map(),cars=new Map(),far=[]
  for(const p of players.values()){
   entries.set(p.id,steady(slimEntry(publicEntry(p,time)),prev?.players.get(p.id)))
   raw.set(p.id,p)
   if(onMap(p,time))far.push([p.id,Math.round(p.x),Math.round(p.z),p.npc?1:0])
  }
  const rawCars=activeCars()
  for(const car of rawCars)cars.set(car.id,steady(slimEntry(car,true),prev?.cars.get(car.id)))
  const top=sharedTop(time)
  top.doors=[...open]
  const topJson={}
  for(const key in top)topJson[key]=top[key]===undefined?undefined:JSON.stringify(top[key])
  return shared={tick:frameTick,players:entries,raw,cars,rawCars,far,top,topJson,cache:new Map(),looks:new Map()}
 }
 // The next frame for one player: what is near them and what changed since the last one they got.
 // got: the last frame number the client applied (HTTP polling); full: send everything again.
 function frame(token,{got,full=false}={}){
  const player=players.get(token)
  if(!player)return replaced.has(token)?{replaced:true}:null
  const time=now(),sh=sharedFrame(time)
  const sync=player.sync??=createSync()
  if(got!==undefined&&got!==sync.seq)full=true
  const minePlayers=new Map(),mineCars=new Map(),keepPlayers=[],keepCars=[]
  for(const [id,p] of sh.raw){
   if(p===player||!personalTo(p,player))continue
   // Most viewers see the same (not their duck, not their loot): one object per look and tick, so it is
   // compared and sent like any shared entry.
   const extra=personalEntry({},p,player,time),key=id+JSON.stringify(extra)
   let entry=sh.looks.get(key)
   if(!entry){entry={...sh.players.get(id),...extra};sh.looks.set(key,entry)}
   minePlayers.set(id,entry)
   if(p.npc==='aiduck'&&player.uid&&p.ownerUid===player.uid||p.npc==='assistant'&&helpers?.isMine(p,player))keepPlayers.push(id)
  }
  for(const car of sh.rawCars){
   const entry=sh.cars.get(car.id)
   if(!entry)continue
   if(car.owner||car.taxi)mineCars.set(car.id,{...entry,frontSeats:[mayTakeSeat(player,car,0),mayTakeSeat(player,car,1)]})
   if(car.id===player.car||car.owner===player.id||car.heldBy===player.id||car.taxi&&(car.taxi.caller===player.id||car.taxi.passenger===player.id))keepCars.push(car.id)
  }
  const self=slimEntry(personalEntry(publicEntry(player,time),player,player,time),true)
  for(const key in self){const value=self[key];if(value!==null&&typeof value==='object')self[key]=JSON.parse(JSON.stringify(value))}
  return encodeFrame(sync,{time,x:player.x,z:player.z,scope:player.farView===true,self,players:sh.players,cars:sh.cars,minePlayers,mineCars,
   keepPlayers,keepCars:new Set(keepCars),top:{...sh.top,...personalTop(player,time)},topJson:sh.topJson,far:sh.far,cache:sh.cache},full)
 }
 // A chat line. Lines starting with / are commands (admins only).
 // to: 'party' for the party's chat, a friend's account id for a talk with that friend.
 function talk(player,text,time,to){
  const clean=text.replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,120)
  if(!clean||time<player.chatReady)return
  player.chatReady=time+600
  // /오리 sends your AI 오리 home (the other commands are for admins).
  if(/^\/(오리|aiduck)$/i.test(clean))ducks?.toggle(player)
  else if(clean.startsWith('/'))command(player,clean)
  else if(to==='party'){
   const members=phone.partyIds(player)
   if(!members)return reply(player,'파티에 들어가 있지 않아요. 휴대폰의 파티에서 만들거나 초대를 받아 보세요.')
   say(clean,{from:player.name,by:player.id,to:members,channel:'party'})
   ducks?.hear(player,clean,time)
  }else if(to==='aiduck'){
   // 1대1 with your AI 오리 (휴대폰 → AI 오리 → 대화): only you see it, and it always listens.
   const duck=ducks?.duckOf(player.uid)
   if(!duck)return reply(player,'같이 다니는 AI 오리가 없어요.')
   say(clean,{from:player.name,by:player.id,to:[player.id],channel:'friend',uids:[player.uid,'aiduck'],names:{[player.uid]:player.name,aiduck:duck.name}})
   ducks.hear(player,clean,time,true)
  }else if(to){
   const friend=phone.friendOnline(player,to)
   if(!friend)return reply(player,'그 친구는 지금 광장에 없어요.')
   say(clean,{from:player.name,by:player.id,to:[player.id,friend.id],channel:'friend',uids:[player.uid,friend.uid],names:{[player.uid]:player.name,[friend.uid]:friend.name}})
  }
  else{say(clean,{from:player.name,by:player.id});ducks?.hear(player,clean,time)}
 }
 // A player by name: exact, or ignoring spaces and case ("게스트3"); 나/me is yourself.
 function findPlayer(name,self){
  if(name===undefined)return null
  if(['나','me','@s'].includes(name))return self
  const key=name.replace(/\s/g,'').toLowerCase(),all=[...players.values()]
  return all.find(p=>p.name===name)??all.find(p=>p.name.replace(/\s/g,'').toLowerCase()===key)??null
 }
 const help='명령어: /tp 사람1 사람2 · /give 사람 장비 [개수] · /heal [사람] 회복량 · /summon 차|오토바이|버스 · /skill 사람 스킬 · /money 사람 액수 · /goto x z [높이] · /rv car · /time 밤|낮|시각 · /허수아비 [치우기|모두치우기] · /시민봇 [소환|제거|모두치우기] · /lock (이름에 띄어쓰기가 있으면 "게스트 3"처럼 따옴표, 나 = 자신)'
 function citizenCommand(player,args){
  const action=args[0]?.toLowerCase()
  const bots=[...players.values()].filter(p=>p.npc==='citizen')
  if(args.length>1)return reply(player,'쓰는 법: /시민봇 소환 · /시민봇 제거 · /시민봇 모두치우기')
  if(action==='모두치우기'||action==='clearall'){
   const summoned=bots.filter(bot=>bot.summoned)
   for(const bot of summoned)players.delete(bot.token)
   return reply(player,`소환한 시민봇 ${summoned.length}명을 치웠어요.`)
  }
  if(action==='제거'||action==='치우기'||action==='remove'){
   let nearest,distance=6
   for(const bot of bots){
    const d=Math.hypot(bot.x-player.x,bot.z-player.z)
    if(d>distance)continue
    nearest=bot;distance=d
   }
   if(!nearest)return reply(player,'6m 안에 시민봇이 없어요.')
   players.delete(nearest.token)
   return reply(player,'가장 가까운 시민봇을 치웠어요.')
  }
  if(action!==undefined&&action!=='소환'&&action!=='spawn')
   return reply(player,'쓰는 법: /시민봇 소환 · /시민봇 제거 · /시민봇 모두치우기')
  if(bots.filter(bot=>bot.summoned).length>=8)return reply(player,'시민봇은 8명까지 소환할 수 있어요.')
  for(const distance of [2.4,3.2,4.2,5.4]){
   const x=player.x+Math.sin(player.yaw)*distance,z=player.z+Math.cos(player.yaw)*distance
   if(!clearAt(x,z,open,0)||waterDepth(x,z)>.3)continue
   if([...players.values()].some(p=>!p.respawnAt&&Math.hypot(p.x-x,p.z-z)<1.2))continue
   if(activeCars().some(car=>carOverlap(x,z,car,playerRadius)))continue
   addNpc('citizen','시민봇',x,z,player.yaw+Math.PI).summoned=true
   return reply(player,'시민봇을 소환했어요.')
  }
  return reply(player,'시민봇을 세울 자리가 없어요. 넓은 곳에서 다시 해 보세요.')
 }
 function command(player,text){
  const [word,...args]=commandWords(text),name=word.slice(1).toLowerCase()
  if(name==='탈출'||name==='끼임'||name==='stuck')return unstick(player)
  if(!player.admin)return reply(player,'명령어는 관리자만 쓸 수 있어요.')
  if(name==='시민봇'||name==='citizen'||name==='bot')return citizenCommand(player,args)
  if(name==='lock'){
   if(args.length)return reply(player,'쓰는 법: /lock')
   const locked=setLock(lockedAccounts===null)
   return reply(player,locked?'광장 입장을 잠갔어요.':'광장 입장 잠금을 풀었어요.')
  }
  const target=findPlayer(args[0],player)
  const missing=who=>reply(player,`'${who??''}' 이름의 플레이어가 광장에 없어요.`)
  if(name==='help'||name==='도움')return reply(player,help)
  if(name==='허수아비'||name==='dummy'){
   const dummies=[...players.values()].filter(p=>p.npc==='dummy')
   if(args[0]==='모두치우기'||args[0]==='clearall'){for(const d of dummies)players.delete(d.token);return reply(player,`허수아비 ${dummies.length}개를 치웠어요.`)}
   if(args[0]==='치우기'||args[0]==='remove'){
    const near=dummies.map(d=>[d,Math.hypot(d.x-player.x,d.z-player.z)]).filter(([,d])=>d<6).sort((a,b)=>a[1]-b[1])[0]
    if(!near)return reply(player,'가까이(6m 안)에 허수아비가 없어요.')
    players.delete(near[0].token);return reply(player,'허수아비를 치웠어요.')
   }
   if(args.length)return reply(player,'쓰는 법: /허수아비 · /허수아비 치우기 · /허수아비 모두치우기')
   if(dummies.length>=8)return reply(player,'허수아비는 8개까지 세울 수 있어요. /허수아비 치우기로 하나 치워 주세요.')
   // Planted in the ground just in front of you, facing you.
   for(const distance of [2.4,3.2,4.2,5.4]){
    const x=player.x+Math.sin(player.yaw)*distance,z=player.z+Math.cos(player.yaw)*distance
    if(!clearAt(x,z,open,0)||[...players.values()].some(p=>p!==player&&!p.respawnAt&&Math.hypot(p.x-x,p.z-z)<1.2))continue
    addNpc('dummy','허수아비',x,z,player.yaw+Math.PI)
    return reply(player,'허수아비를 세웠어요. 때리면 아래에 누적 피해가 쌓여요 (10초 안 때리면 0).')
   }
   return reply(player,'앞에 자리가 없어요. 넓은 곳에서 다시 해 보세요.')
  }
  if(name==='tp'){
   const [from,to]=args.length>1?[target,findPlayer(args[1],player)]:[player,target]
   if(!from)return missing(args.length>1?args[0]:undefined)
   if(!to)return missing(args.length>1?args[1]:args[0])
   if(from===to)return reply(player,'같은 사람이에요.')
   if(from.car>=0){from.car=-1;from.seat=-1}
   // Beside the other player, on clear ground.
   let spot={x:to.x,z:to.z}
   for(let i=0;i<12;i++){
    const angle=from.number+i*Math.PI/6,x=to.x+Math.sin(angle)*1.3,z=to.z+Math.cos(angle)*1.3
    if(clearAt(x,z,open,0)){spot={x,z};break}
   }
   Object.assign(from,spot,{waveRide:null,sitting:-1,flying:false,diving:false,sliding:-1,surfing:false,y:0,vy:0,knockX:0,knockZ:0,dodgeEnd:0,punchAt:0});from.warped++
   if(from!==player)reply(from,`${player.name}님이 ${to.name}님 옆으로 보냈어요.`)
   return reply(player,`${from.name} → ${to.name} 이동했어요.`)
  }
  if(name==='goto'||name==='이동'){
   // Jump to a spot on the map (for looking around): /goto x z [height] (a height for upper floors)
   const x=Number(args[0]),z=Number(args[1]),y=Math.max(0,Math.min(60,Number(args[2])||0))
   if(!Number.isFinite(x)||!Number.isFinite(z))return reply(player,'쓰는 법: /goto x z (예: /goto 266 20)')
   if(player.car>=0){player.car=-1;player.seat=-1}
   player.sitting=-1;player.waveRide=null
   Object.assign(player,{...clampMapPoint(x,z,1),y,vy:0,diving:false,sliding:-1,surfing:false,knockX:0,knockZ:0,dodgeEnd:0,punchAt:0});player.warped++
   if('flying' in player)player.flying=false
   return reply(player,`(${Math.round(player.x)}, ${Math.round(player.z)})(으)로 이동했어요.`)
  }
  if(name==='heal'){
   const amount=Number(args.at(-1))
   if(args.length<1||args.length>2||!Number.isSafeInteger(amount)||amount<=0)
    return reply(player,'쓰는 법: /heal 회복량 또는 /heal 사람 회복량 (양의 정수)')
   const recipient=args.length===1?player:target
   if(!recipient)return missing(args[0])
   if(recipient.respawnAt)return reply(player,'광장에 돌아온 뒤 회복할 수 있어요.')
   const healed=Math.min(recipient.maxHp-recipient.hp,amount)
   recipient.hp+=healed
   if(recipient!==player&&healed>0)reply(recipient,player.name+'님이 체력을 '+Number(healed.toFixed(1))+' 회복해 줬어요.')
   const whose=recipient===player?'내':recipient.name+'님의'
   return reply(player,whose+' 체력 +'+Number(healed.toFixed(1))+' ('+Number(recipient.hp.toFixed(1))+'/'+recipient.maxHp+')')
  }
  if(name==='rv'||name==='remove'){
   if(!['car','차','차량','vehicle'].includes((args[0]??'').toLowerCase()))return reply(player,'쓰는 법: /rv car (타고 있는 차, 아니면 바로 옆의 차를 없애요)')
   return removeCar(player)
  }
  if(name==='time'||name==='시간'){
   const hourOf=day=>{const h=day*24;return `${Math.floor(h)}시 ${String(Math.floor(h%1*60)).padStart(2,'0')}분`}
   if(!args.length)return reply(player,'지금 광장 시각: '+hourOf(timeOfDay(clock(),timeOffset))+' (하루 '+dayLength/60000+'분)')
   const hour=Object.hasOwn(timeWords,args[0].toLowerCase())?timeWords[args[0].toLowerCase()]:Number(args[0])
   if(!Number.isFinite(hour)||hour<0||hour>=24)return reply(player,'쓰는 법: /time 아침|낮|저녁|밤|새벽 또는 0~23 시각')
   const wall=clock()
   timeOffset=Math.round(hour/24*dayLength-(wall%dayLength))
   say('광장 시각이 '+hourOf(timeOfDay(wall,timeOffset))+'(으)로 바뀌었어요.',{system:true})
   return
  }
  if(name==='summon'){
   const kind=resolveName(vehicleNames,args[0])
   if(!kind)return reply(player,'소환할 수 있는 것: 차, 오토바이, 레토나, 자전거, 킥보드, 버스, 캠핑카')
   return summon(player,kind)
  }
  if(!['give','skill','money'].includes(name))return reply(player,'모르는 명령어예요. '+help)
  if(!target)return missing(args[0])
  if(!target.uid)return reply(player,`${target.name}님은 계정이 없어 저장할 수 없어요.`)
  if(!onGrant)return reply(player,'지금은 저장소가 없어 줄 수 없어요.')
  if(name==='give'){
   if(args.length<2||args.length>3)return reply(player,'쓰는 법: /give 사람 무기 [개수]')
   const weapon=resolveName(weaponNames,args[1]),count=args[2]===undefined?1:Number(args[2])
   if(weapon==='repulsor'&&!target.repulsorOwner)return reply(player,'리펄서는 지정된 계정 전용이에요.')
   if(!weapon){
    const gear=resolveName(gearNames,args[1])
    if(!gear)return reply(player,'무기 또는 장비 이름을 확인해 주세요.')
    if(count!==1)return reply(player,'도구·모자·상의는 한 개씩만 지급해요.')
    const label=gearNames[gear][0]
    return grant(player,target,'gear',gear,1,()=>target.gear.add(gear),
     target.name+'님에게 '+label+' 지급',label+'을(를) 받았어요!')
   }
   if(!Number.isInteger(count)||count<1||count>20)return reply(player,'개수는 1~20이에요.')
   return grant(player,target,'weapon',weapon,count,()=>{target.owned.add(weapon)},
    `${target.name}님에게 ${weapons[weapon].name} ${count}개를 줬어요.`,`${weapons[weapon].name} ${count}개를 받았어요!`)
  }
  if(name==='skill'){
   const skill=resolveName(skillAliases,args[1])
   if(!skill||!Object.hasOwn(skills,skill))return reply(player,'스킬 이름: '+Object.entries(skills).map(([id,s])=>`${s.name}(${id})`).join(', '))
   return grant(player,target,'skill',skill,1,()=>{target.skills.add(skill)},
    `${target.name}님에게 ${skills[skill].name} 스킬을 줬어요.`,`${skills[skill].name} 스킬을 받았어요! K에서 장착하세요.`)
  }
  const amount=Number(args[1])
  if(!Number.isSafeInteger(amount)||amount===0||Math.abs(amount)>100_000_000)return reply(player,'액수는 0이 아닌 정수(최대 1억, 빼려면 -)예요.')
  return grant(player,target,'gold',null,amount,()=>{},
   `${target.name}님 골드를 ${amount>0?'+':''}${amount} 했어요.`,`골드 ${amount>0?'+':''}${amount}!`)
 }
 // Save to the account first; the plaza changes only once the database agreed.
 function grant(admin,target,kind,value,count,apply,done,notice){
  Promise.resolve().then(()=>onGrant(kind,target.uid,value,count)).then(result=>{
   apply();target.grants++
   if(kind==='gold'&&result!==undefined)setGold(target.uid,result)
   reply(admin,done+(kind==='gold'&&result!==undefined?` (지금 ${result})`:''))
   if(target!==admin)reply(target,notice)
  },()=>reply(admin,'저장에 실패했어요. 잠시 후 다시 해 보세요.'))
 }
 // A vehicle appears just in front of the admin, facing the same way.
 function summon(player,kind){
  const yaw=player.yaw,spec=specOf({kind})
  let spot=null
  for(const distance of [spec.l+1.6,spec.l+3,spec.l+5,spec.l+7]){
   const x=player.x+Math.sin(yaw)*distance,z=player.z+Math.cos(yaw)*distance
   if(!carBlocked({kind},x,z,yaw,open)&&!activeCars().some(c=>Math.hypot(c.x-x,c.z-z)<specOf(c).l+spec.l)){spot={x,z};break}
  }
  if(!spot)return reply(player,'앞에 자리가 없어요. 넓은 곳에서 다시 해 보세요.')
  const fresh={kind,...spot,yaw,speed:0,vx:0,vz:0,spin:0,cycle:0,pedaling:false,standing:false,pushCoast:false,backPushing:false,reverseCycle:0,cabinLight:kind==='camper'?true:undefined,summoned:++summonOrder}
  const summoned=activeCars().filter(c=>c.summoned),gone=cars.find(c=>c.gone)
  if(gone)Object.assign(gone,fresh,{gone:false,sunk:false,sunkAt:0})
  else if(summoned.length>=summonLimit){
   const free=summoned.filter(c=>![...players.values()].some(p=>p.car===c.id||p.bus===c.id)).sort((a,b)=>a.summoned-b.summoned)[0]
   if(!free)return reply(player,'소환한 탈것이 모두 사용 중이에요.')
   Object.assign(free,fresh)
  }else cars.push({...fresh,id:cars.length,crashes:0,crash:0})
  reply(player,vehicleName(kind)+'를 소환했어요.')
 }
 // ── 자율 주행 (shared/autopilot.mjs) ──
 // autos: car id -> {goal, route, i, …} while a car drives itself; car.auto is what screens see
 // (the goal and the route, for the map).
 const autos=new Map()
 const r1=v=>Math.round(v*10)/10
 function driveTo(car,goal){
  if(!goal){stopAuto(car);return true}
  const route=planRoute(car.x,car.z,goal[0],goal[1],undefined,null,car.kind??"car")
  if(!route)return false
  autos.set(car.id,{goal:[goal[0],goal[1]],route,i:0})
  car.auto={goal:[r1(goal[0]),r1(goal[1])],route:route.map(([x,z])=>[r1(x),r1(z)]),at:0}
  return true
 }
 function stopAuto(car){autos.delete(car.id);car.auto=null}
 // A spot picked on the map: the 사이버트럭's driver, or the owner of the 비서봇 at the wheel.
 function autoDrive(player,goal){
  const car=cars[player.car]
  if(!car||car.gone)return
  const driver=driverOf(car)
  // The robot at the wheel itself (the AI 오리 told where to go), or its owner picking on the map.
  const byBot=(driver?.npc==='assistant'||driver?.npc==='aiduck')&&(driver===player||!!player.uid&&driver.ownerUid===player.uid)
  const self=player.seat===0&&selfDriving(car)
  if(!byBot&&!self)return reply(player,selfDriving(car)?'운전석에 앉아야 자율 주행을 켤 수 있어요.':'이 차는 자율 주행이 안 돼요. 비서봇이 운전할 때나 사이버트럭에서 쓸 수 있어요.')
  if(goal===null){stopAuto(car);return reply(player,'자율 주행을 껐어요.')}
  if(!Array.isArray(goal)||goal.length!==2||!goal.every(Number.isFinite)||!insideMap(goal[0],goal[1]))return
  if(Math.hypot(goal[0]-car.x,goal[1]-car.z)<5)return reply(player,'이미 거기 있어요.')
  if(!driveTo(car,goal))return reply(player,'거기까지 가는 길을 못 찾았어요. 다른 곳을 찍어 보세요.')
  reply(player,byBot?driver.name+'가 운전해요.':'자율 주행을 시작했어요.')
 }
 // ── 내 차 (shared/cars.mjs ownedCars) ──
 // carOwners: car id -> owner key (account uid, or the guest's duck id). The car itself only
 // carries the owner's duck id and name (what screens may see).
 const carOwners=new Map(),ownerKey=p=>p.uid??'guest:'+p.id
 async function setCarSeats(player,item,access){
  if(typeof item!=='string'||!Object.hasOwn(ownedCars,item)||!player.gear.has(item))return false
  if(typeof phoneStore?.setCarSeats==='function')await phoneStore.setCarSeats(player.uid,item,access)
  const place=placeOf(player.uid)
  place.seatAccess??={}
  place.seatAccess[item]=access
  return true
 }
 const mayDrive=(player,car)=>mayTakeSeat(player,car,0)
 function vehicleTarget(player){
  const car=cars[player.car],seat=car&&specOf(car).seatsAt[player.seat]
  return seat?{...busToWorld(car,...seat),y:player.y+.24}:player
 }
 function mayTakeSeat(player,car,seat){
  // A taxi's wheel is its driver's.
  if(taxis?.isTaxi(car))return seat!==0||player.npc==='taxi'
  // A line bus's wheel is its robot driver's.
  if(buses?.isLineBus(car))return seat!==0||player.npc==='busDriver'
  const key=carOwners.get(car.id)
  if(key===undefined||seat>1||key===ownerKey(player))return true
  if((player.npc==='assistant'||player.npc==='aiduck')&&key===player.ownerUid)return true
  const access=places.get(key)?.seatAccess?.[car.item]
  const allowed=seat===0?(access?access.driver:[]):access?.passenger
  return allowed==null||!player.npc&&!!player.uid&&allowed.includes(player.uid)&&phone.isFriend(key,player.uid)
 }
 function carView(car,player){
  if(!car.owner&&!car.taxi)return car
  return {...car,frontSeats:[mayTakeSeat(player,car,0),mayTakeSeat(player,car,1)]}
 }
 function unseatRevoked(car){
  if(!carOwners.has(car.id))return
  for(const rider of players.values()){
   if(rider.car!==car.id||rider.respawnAt||mayTakeSeat(rider,car,rider.seat))continue
   if(rider.seat===0){
    stopAuto(car);rider.gas=Math.abs(car.speed??0)>1.2?-Math.sign(car.speed):0;rider.steer=0;rider.horn=false;rider.hornUntil=0
   }
   const velocity=velocityOf(car)
   if(Math.hypot(velocity.x,velocity.z)>1.2)continue
   if(hasCabin(car)){
    standInBus(rider,car,busStandFrom(rider.seat,car))
   }else{
    const exit=exitCar(car,open,rider.seat)
    if(!exit)continue
    Object.assign(rider,exit,{y:exit.y??garageGround(exit.x,exit.z),vy:0});rider.warped++
   }
   Object.assign(rider,{car:-1,seat:-1,horn:false,hornUntil:0})
   if(!rider.npc)reply(rider,'차량 탑승 허용이 해제되어 자리에서 내렸어요.')
  }
 }
 function placeCar(kind,x,z,yaw){
  const fresh={kind,x,z,yaw,b1:false,speed:0,vx:0,vz:0,spin:0,cycle:0,pedaling:false,standing:false,pushCoast:false,backPushing:false,reverseCycle:0,summoned:0,auto:null,owner:null,ownerName:null,item:null,parkedAt:null}
  const gone=cars.find(c=>c.gone)
  if(gone){Object.assign(gone,fresh,{gone:false,sunk:false,sunkAt:0,heldBy:null,cabinLight:true});return gone}
  const car={...fresh,id:cars.length,crashes:0,crash:0};cars.push(car);return car
 }
 function dropCar(car){
  for(const rider of players.values()){
   if(rider.car!==car.id)continue
   const exit=exitCar(car,open,rider.seat)??{x:car.x,z:car.z}
   Object.assign(rider,exit,{car:-1,seat:-1,horn:false,hornUntil:0,y:exit.y??garageGround(exit.x,exit.z),vy:0});rider.warped++
  }
  stopAuto(car);carOwners.delete(car.id)
  Object.assign(car,{gone:true,speed:0,vx:0,vz:0,spin:0,horn:false,owner:null,ownerName:null})
 }
 const freeSpot=(kind,x,z,yaw,mine=null)=>!indoors(x,z)&&!carBlocked({kind},x,z,yaw,open)&&!activeCars().some(c=>c.id!==mine&&Math.hypot(c.x-x,c.z-z)<specOf(c).l+specOf({kind}).l)
 function garageBayBusy(player,index,ignoreId=null){
  const bay=estateAt(player.x,player.z).bays[index]
  return activeCars().some(car=>car.id!==ignoreId&&carGround(car)<-1&&
   Math.abs(car.x-bay.x)<bay.w+specOf(car).w&&Math.abs(car.z-bay.z)<bay.d+specOf(car).l)
 }
 // Calls out one of the player's own cars: just in front of them, or (far: for a 비서봇 to
 // bring) on a road some way off. Only the same owned model is recalled.
 function carOut(player,id){
  const key=ownerKey(player),kind=ownedCars[id]
  for(const [carId,owner] of carOwners)if(owner===key&&!cars[carId].gone&&cars[carId].kind===kind)return cars[carId]
  return null
 }
 function sectorBusy(b,ignore=null){
  return activeCars().some(c=>c.id!==ignore&&carGround(c)<-2&&Math.abs(c.x-b.x)<3.4&&Math.abs(c.z-b.z)<5.5)||
   [...players.values()].some(p=>p.y<-2&&Math.abs(p.x-b.x)<1.6&&Math.abs(p.z-b.z)<3&&p.car<0)
 }
 function ownedCar(player,id,far,bayIndex,place){
  const kind=Object.hasOwn(ownedCars,id)?ownedCars[id]:null
  if(!kind||!player.gear.has(id)){reply(player,'가지고 있는 차가 아니에요.');return null}
  const key=ownerKey(player)
  // The one already out goes away, so its place counts as free.
  const old=carOut(player,id)?.id??null
  let spot=null
  const sector=sectorAt(player)
  if(player.y<-.6&&parkingFloor(player.x,player.z)<0&&!place){
   const home=myHome(player),owner=apartmentHomes.find(h=>h.id===home?.home)
   if(!sector||bayIndex==null||far){reply(player,'동별 지하 호출기에서 주차칸을 선택해 주세요.');return null}
   if(!owner||Math.floor(owner.number/100)!==Math.floor(sector.number/100)){reply(player,'이 단지의 세대 소유자만 차량을 부를 수 있어요.');return null}
   const b=sector.bays[bayIndex]
   if(!b||isBus({kind})||sectorBusy(b,old)||carBlocked({...b,kind},b.x,b.z,b.yaw,open)){
    reply(player,'이 칸에는 차를 놓을 수 없어요.');return null
   }
   spot=b
  }
  // At your own house's parking space (노을 마을): the car is put in the space.
  if(place){
   if(isBus({kind})||!freeSpot(kind,place.x,place.z,place.yaw,old)){reply(player,'주차칸이 비어 있지 않아요. 칸을 비우고 다시 해 보세요.');return null}
   spot=place
  }
  if(!spot&&!far&&inMansionGarage(player)){
   const index=bayIndex??mansionBays.findIndex((_,i)=>!garageBayBusy(player,i,old))
   const bay=estateAt(player.x,player.z).bays[index]
   if(!bay||isBus({kind})||garageBayBusy(player,index,old)||carBlocked({kind},bay.x,bay.z,bay.yaw,open)){
    reply(player,'이 주차칸에 차를 둘 수 없어요. 빈 칸을 골라 주세요.')
    return null
   }
   spot=bay
  }
  if(far){
   const [near,away]=assistant.fetchFrom
   for(let k=0;k<48&&!spot;k++){
    const a=k*2.4,d=near+(away-near)*((k*7)%12)/11,x=player.x+Math.sin(a)*d,z=player.z+Math.cos(a)*d
    if(insideMap(x,z,10)&&onPath(x,z)&&freeSpot(kind,x,z,a+Math.PI,old))spot={x,z,yaw:a+Math.PI}
   }
  }
  const spec=specOf({kind})
  // In front first; then to the sides and behind.
  for(const turn of [0,.6,-.6,1.4,-1.4,Math.PI])for(const distance of [spec.l+1.6,spec.l+3,spec.l+5,spec.l+7]){
   if(spot)break
   const yaw=player.yaw+turn,x=player.x+Math.sin(yaw)*distance,z=player.z+Math.cos(yaw)*distance
   if(freeSpot(kind,x,z,yaw,old))spot={x,z,yaw}
  }
  if(!spot){reply(player,'차를 둘 자리가 없어요. 넓은 곳에서 다시 해 보세요.');return null}
  // Called out of a parking space: that space is empty from now on.
  if(old!==null){unpark(cars[old]);dropCar(cars[old])}
  const car=placeCar(kind,spot.x,spot.z,spot.yaw)
  car.b1=!!spot.b1
  car.owner=player.id;car.ownerName=player.name;car.item=id;carOwners.set(car.id,key)
  if(kind==='camper'&&player.uid&&places.get(player.uid)?.camper){places.get(player.uid).camper=null;savePlaces(player.uid)}
  return car
 }
 // An owner who left: their car goes a minute later. One who came back: the car knows their duck.
 function tendOwnedCars(time){
  for(const [id,key] of carOwners){
   const car=cars[id],owner=[...players.values()].find(p=>!p.npc&&ownerKey(p)===key&&players.get(p.token)===p)
   if(owner){car.owner=owner.id;car.ownerName=owner.name;car.ownerAway=0;continue}
   // Parked in the owner's space: it goes with them (and is back when they come again).
   if(car.parkedAt){car.parkedAt=null;dropCar(car);continue}
   // Their 캠핑카 too: it is back where it stood when they come again.
   if(car.kind==='camper'&&!key.startsWith('guest:')){placeOf(key).camper={x:car.x,z:car.z,yaw:car.yaw};savePlaces(key);dropCar(car);continue}
   if(!car.ownerAway)car.ownerAway=time
   else if(time-car.ownerAway>60000)dropCar(car)
  }
 }
 // ── 내 침대 / 내 캠핑카 ──
 // places: account -> {bed, camper}. bed: {kind:'home', seat, home} (a bed in the duck's own home)
 // or {kind:'camper'} (a bed in its own 캠핑카): falling down or coming back, it gets up there.
 // camper: where its 캠핑카 stood when it left (the camper goes with it and comes back there).
 const places=new Map()
 const placeOf=uid=>{let p=places.get(uid);if(!p){p={bed:null,camper:null,last:null};places.set(uid,p)}return p}
 // One writer per account. A slow write must never overwrite a later departure.
 const writing=new Map(),dirty=new Set()
 function savePlaces(uid){
  if(!onPlaces)return
  dirty.add(uid)
  if(writing.has(uid))return
  const task=Promise.resolve().then(async()=>{
   try{
    while(dirty.delete(uid)){
     const snapshot=structuredClone(placeOf(uid)),car=myCamper(uid)
     if(car&&!car.parkedAt)snapshot.camper={x:car.x,z:car.z,yaw:car.yaw}
     await onPlaces(uid,snapshot)
    }
   }catch{
    dirty.add(uid)
    console.error('위치 저장 실패, 다음 저장 때 재시도합니다.')
   }finally{writing.delete(uid)}
  })
  writing.set(uid,task)
 }
 async function flushPlaces(){
  for(const uid of dirty)savePlaces(uid)
  for(const p of players.values())if(p.uid&&!p.npc)rememberSpot(p)
  // A camper can move independently of its owner's last saved position.
  for(const [id,uid] of carOwners)if(cars[id].kind==='camper'&&!uid.startsWith('guest:'))savePlaces(uid)
  await Promise.all(writing.values())
  for(const uid of dirty)savePlaces(uid)
  await Promise.all(writing.values())
  if(dirty.size)throw Error('종료 전 위치 저장 실패')
 }
 function setBed(player,bed){
  if(!player.uid||player.npc)return
  const p=placeOf(player.uid)
  if(JSON.stringify(p.bed)===JSON.stringify(bed))return
  p.bed=bed;savePlaces(player.uid)
  reply(player,'이 침대를 내 자리로 정했어요. 쓰러지면 여기서 일어나요.')
 }
 const myCamper=uid=>{for(const [id,key] of carOwners)if(key===uid&&!cars[id].gone&&cars[id].kind==='camper')return cars[id];return null}
 function wakeAtBed(player,bed=player.uid&&!player.npc?places.get(player.uid)?.bed:null){
  if(!bed)return false
  const others=[...players.values()].filter(p=>p!==player)
  if(bed.kind==='home'){
   // Found again by where it stands (seat numbers move whenever the map is edited), in that home.
   const mine=i=>seats[i]?.kind==='bed'&&!seats[i].nap&&!seats[i].sunbed&&homeAt(seats[i].x,seats[i].z,seats[i].y)===bed.home
   if(Number.isFinite(bed.x)){
    let best=-1,gap=1.5
    seats.forEach((s,i)=>{if(!mine(i))return;const d=Math.hypot(s.x-bed.x,s.z-bed.z,(s.y-bed.y)*2);if(d<gap){gap=d;best=i}})
    if(best<0)return false
    if(best!==bed.seat)bed={...bed,seat:best}
   }
   const seat=seats[bed.seat]
   if(!seat||seat.kind!=='bed'||seat.nap||homeStates.get(bed.home)?.owner!==player.uid||homeAt(seat.x,seat.z,seat.y)!==bed.home)return false
   if(others.some(p=>p.sitting===bed.seat)){
    const spot=standFrom(seat,open)
    if(!spot)return false
    Object.assign(player,spot,{vy:0});return true
   }
   Object.assign(player,{x:seat.x,y:seat.y,z:seat.z,yaw:seat.yaw,sitting:bed.seat,vy:0});player.seatWarp=player.warped+1
   return true
  }
  if(bed.kind==='camper')return boardCamper(player)
  return false
 }
 // Into its own 캠핑카: a free bed (seats 5, 6), or standing inside.
 function boardCamper(player){
  const car=myCamper(player.uid)
  if(!car)return false
  const taken=new Set([...players.values()].filter(p=>p!==player&&p.car===car.id).map(p=>p.seat))
  const seat=[5,6].find(s=>!taken.has(s))
  if(seat!==undefined)Object.assign(player,{car:car.id,seat,bus:-1,x:car.x,z:car.z,y:0,vy:0})
  else standInBus(player,car,cabinDoorInside(car))
  return true
 }
 // Leaving: where the duck stood (or that it was in its own 캠핑카). Coming back, it is there again.
 function rememberSpot(player){
  if(!player.uid||player.npc)return
  const p=placeOf(player.uid)
  let last=null
  if(player.hp>0&&!player.respawnAt&&!inDungeon(player.x,player.z)){
   const car=player.car>=0?cars[player.car]:player.bus>=0?cars[player.bus]:null
   if(car&&car===myCamper(player.uid))last={camper:true}
   else if(car){
    const spot=isBus(car)?busDoorOutside(car):car
    last={x:spot.x,y:0,z:spot.z,yaw:player.yaw}
   }
   else last={x:player.x,y:player.y,z:player.z,yaw:player.yaw}
   if(!last.camper)for(const k of ['x','y','z','yaw'])last[k]=Math.round(last[k]*100)/100
  }
  if(JSON.stringify(p.last)===JSON.stringify(last)&&!last?.camper&&!dirty.has(player.uid))return
  p.last=last;savePlaces(player.uid)
 }
 // Back where it left: that spot (or the nearest free one within a few metres), or its 캠핑카.
 function backWhereLeft(player){
  const last=player.uid?places.get(player.uid)?.last:null
  if(!last||typeof last!=='object')return false
  if(last.camper)return boardCamper(player)
  const {x,y,z,yaw}=last
  if(![x,y,z].every(Number.isFinite)||!insideMap(x,z)||inDungeon(x,z))return false
  open.barred=barrierFor(player)
  for(let r=0;r<=6;r+=.3)for(let k=0;k<(r?16:1);k++){
   const a=k*Math.PI/8,sx=x+Math.sin(a)*r,sz=z+Math.cos(a)*r,sy=groundAt(sx,sz,y+.6,open)
   if(Math.abs(sy-y)>1.2&&!(y>sy))continue
   if(!clearAt(sx,sz,open,sy)||open.barred?.(sx,sz,sy))continue
   Object.assign(player,{x:sx,z:sz,y:sy,yaw:Number.isFinite(yaw)?yaw:0,vy:0})
   return true
  }
  return false
 }
 // The owner is back: their 캠핑카 stands where it was (or just beside, if that place is taken).
 function restoreCamper(player){
  const uid=player.uid,p=uid&&places.get(uid)
  if(!p?.camper||myCamper(uid)||!player.gear.has('myCamper'))return
  const {x,z,yaw}=p.camper
  let spot=null
  for(let r=0;r<=14&&!spot;r+=2)for(let k=0;k<(r?12:1)&&!spot;k++){
   const a=k*Math.PI/6,sx=x+Math.sin(a)*r,sz=z+Math.cos(a)*r
   if(insideMap(sx,sz,10)&&freeSpot('camper',sx,sz,yaw))spot={x:sx,z:sz}
  }
  if(!spot)return
  const car=placeCar('camper',spot.x,spot.z,yaw)
  Object.assign(car,{owner:player.id,ownerName:player.name,item:'myCamper'});carOwners.set(car.id,uid)
  p.camper=null;savePlaces(uid)
 }
 // Owners in the plaza are marked now and then (a home left two weeks is sold by itself).
 function tendOwners(time){
  if(!onHomeSeen)return
  for(const h of homeStates.values()){
   if(!h.owner)continue
   const owner=[...players.values()].find(p=>!p.npc&&p.uid===h.owner)
   if(!owner||(owner.seenSaved??0)>time)continue
   owner.seenSaved=time+10*60*1000
   Promise.resolve().then(()=>onHomeSeen(h.owner)).catch(()=>{})
  }
 }
 // ── 주차장 (shared/homes.mjs homeSpots) ──
 // parked: 'home:slot' -> {home, slot, item, owner}: a car its owner left standing in one of their
 // home's spaces (a 노을 마을 space, a 솔바람 저택's three, the 대저택's garage bays). It stays put
 // (nobody else may get in or push it), goes when the owner leaves and is back when they come.
 const parked=new Map(),spotKey=(home,slot)=>home+':'+slot
 let parkingCheck=0
 function setParking(list){
  if(!Array.isArray(list))return
  parked.clear()
  for(const p of list)if(p&&typeof p.home==='string'&&Object.hasOwn(ownedCars,p.item))
   parked.set(spotKey(p.home,Number(p.slot)),{home:p.home,slot:Number(p.slot),item:p.item,owner:homeStates.get(p.home)?.owner??null})
 }
 const hasRiders=car=>[...players.values()].some(p=>p.car===car.id||p.bus===car.id)
 // A parked car driven off (or called away): its space is empty again.
 function unpark(car){
  const at=car.parkedAt
  if(!at)return
  car.parkedAt=null
  const key=spotKey(at.home,at.slot)
  if(parked.get(key)?.item!==car.item)return
  parked.delete(key)
  if(onUnpark)Promise.resolve().then(()=>onUnpark(at.home,at.slot)).catch(()=>{})
 }
 function tendParking(time){
  if(time<parkingCheck)return
  parkingCheck=time+500
  for(const [id,key] of carOwners){
   const car=cars[id]
   if(car.gone)continue
   if(car.parkedAt){if(Math.hypot(car.x-car.parkedAt.x,car.z-car.parkedAt.z)>1.2)unpark(car);continue}
   if(key.startsWith('guest:')||!car.item||hasRiders(car)||Math.abs(car.speed||0)>.3)continue
   const home=[...homeStates.values()].find(h=>h.owner===key)
   const spot=home?spotOf(home.home,car.x,car.z,car.y??carGround(car)):null
   if(!spot)continue
   const there=parked.get(spotKey(spot.home,spot.slot))
   if(there&&there.item!==car.item&&cars.some(c=>!c.gone&&c.parkedAt?.home===spot.home&&c.parkedAt.slot===spot.slot))continue
   for(const [k,p] of parked)if(p.home===spot.home&&p.item===car.item)parked.delete(k)
   parked.set(spotKey(spot.home,spot.slot),{home:spot.home,slot:spot.slot,item:car.item,owner:key})
   car.parkedAt=spot
   Object.assign(car,{x:spot.x,z:spot.z,yaw:spot.yaw,speed:0,vx:0,vz:0,spin:0})
   if(onPark)Promise.resolve().then(()=>onPark(key,spot.home,spot.slot,car.item)).catch(()=>{})
  }
  // An owner in the plaza whose parked car is not out: it stands in its space again.
  for(const p of parked.values()){
   const uid=homeStates.get(p.home)?.owner
   if(!uid||uid!==p.owner)continue
   const owner=[...players.values()].find(q=>!q.npc&&q.uid===uid&&players.get(q.token)===q)
   if(!owner||!owner.gear.has(p.item))continue
   if([...carOwners].some(([c,k])=>k===uid&&!cars[c].gone&&cars[c].item===p.item))continue
   const spot=homeSpots(p.home)[p.slot]
   if(!spot||activeCars().some(c=>Math.hypot(c.x-spot.x,c.z-spot.z)<specOf(c).l+.5))continue
   const car=placeCar(ownedCars[p.item],spot.x,spot.z,spot.yaw)
   Object.assign(car,{owner:owner.id,ownerName:owner.name,item:p.item,parkedAt:spot});carOwners.set(car.id,uid)
  }
 }
 // /rv car: the vehicle the admin sits in, or else the one right beside them, disappears.
 // Everyone in it is set down beside where it was.
 function removeCar(player){
  let car=player.car>=0?cars[player.car]:null
  if(!car){
   let best=Infinity
   for(const c of activeCars()){const d=Math.hypot(c.x-player.x,c.z-player.z)-specOf(c).l;if(d<best){best=d;car=c}}
   if(best>1.6)car=null
  }
  if(!car||car.gone)return reply(player,'없앨 차가 없어요. 차에 타거나 차 바로 옆에서 해 보세요.')
  for(const rider of players.values()){
   if(rider.car!==car.id)continue
   const exit=exitCar(car,open,rider.seat)??{x:car.x,z:car.z}
   Object.assign(rider,exit,{car:-1,seat:-1,horn:false,hornUntil:0,y:0,vy:0});rider.warped++
  }
  for(const rider of players.values())if(rider.bus===car.id){Object.assign(rider,busDoorOutside(car),{bus:-1,y:0,vy:0});rider.warped++}
  Object.assign(car,{gone:true,speed:0,vx:0,vz:0,spin:0,horn:false,owner:null,ownerName:null})
  stopAuto(car);carOwners.delete(car.id)
  reply(player,vehicleName(car.kind)+'를 없앴어요.')
 }
 // 잠수 카펫 (shared/nap.mjs): every minute lying there pays napGold, while the day's hour lasts.
 const napEarned=new Map()
 // What the display shows while an account lies on the carpet: today's gold out of the day's most.
 function napView(player){
  if(!player.uid||player.npc||!onNap||!seats[player.sitting]?.nap)return undefined
  const today=napEarned.get(player.uid),minutes=today?.day===napDay(clock())?today.minutes:0
  return {gold:Math.min(napDailyMinutes,minutes)*napGold,max:napDailyGold}
 }
 function napTick(player,time){
  const paid=!!(player.uid&&!player.npc&&onNap)
  if(player.napSeat!==player.sitting){
   player.napSeat=player.sitting;player.napAt=time
   if(paid&&player.napFull!==napDay(clock()))reply(player,`이불을 덮고 누웠어요 💤 1분마다 ${napGold}G (하루 최대 ${napDailyGold}G)`)
   // How much of today's ${napDailyGold}G is already earned, for the display while lying here.
   if(paid&&napEarned.get(player.uid)?.day!==napDay(clock())&&onNapToday)
    Promise.resolve().then(()=>onNapToday(player.uid)).then(minutes=>{
     if(Number.isFinite(+minutes))napEarned.set(player.uid,{day:napDay(clock()),minutes:+minutes})
    },()=>{})
  }
  if(!paid||player.napFull===napDay(clock())||time-player.napAt<napMinute||spending.has(player.uid))return
  player.napAt=time;spending.add(player.uid)
  Promise.resolve().then(()=>onNap(player.uid)).then(result=>{
   if(result?.gold!=null)setGold(player.uid,result.gold)
   if(Number.isFinite(+result?.minutes))napEarned.set(player.uid,{day:napDay(clock()),minutes:+result.minutes})
   if(result?.status==='ok')reply(player,`잠수 보상 +${napGold}G · 오늘 ${result.minutes}/${napDailyMinutes}분`)
   else if(result?.status==='full'){
    for(const p of players.values())if(p.uid===player.uid)p.napFull=napDay(clock())
    reply(player,'오늘 잠수 보상(1시간)을 다 받았어요. 내일 다시 받을 수 있어요.')
   }
  },()=>{}).finally(()=>spending.delete(player.uid))
 }
 // 자동차 가게: 딜러봇 sells a car; it becomes the account's own (내 차).
 function buyCar(player,item,time){
  const trade=(ok,text)=>{player.trade={id:++tradeId,ok,text,dealer:true}}
  if(player.buyReady>time)return
  player.buyReady=time+700
  if(!nearDealer(player))return trade(false,'딜러봇 앞에서만 살 수 있어요.')
  const good=dealer.find(d=>d.item===item),name=dealerItems[item]??'자동차'
  if(!good)return trade(false,'지금은 팔지 않는 차예요.')
  if(!player.uid||!onBuyCar)return trade(false,'골드를 쓰려면 계정으로 입장해야 해요.')
  if(player.gear.has(item))return trade(false,`이미 ${name}를 가지고 있어요.`)
  if(spending.has(player.uid))return
  spending.add(player.uid)
  Promise.resolve().then(()=>onBuyCar(player.uid,item)).then(result=>{
   if(result?.gold!=null)setGold(player.uid,result.gold)
   const price=Number(result?.price??good.price).toLocaleString('ko-KR')
   if(result?.status==='ok'){
    for(const p of players.values())if(p.uid===player.uid){p.gear.add(item);p.grants++}
    return trade(true,`${name}를 샀어요! -${price}G · 휴대폰의 내 차에서 불러 탈 수 있어요.`)
   }
   if(result?.status==='owned')return trade(false,`이미 ${name}를 가지고 있어요.`)
   if(result?.status==='poor')return trade(false,`골드가 모자라요. ${name}는 ${price}G예요.`)
   trade(false,'지금은 팔지 않는 차예요.')
  },()=>trade(false,'지금은 살 수 없어요. 잠시 후 다시 해 보세요.')).finally(()=>spending.delete(player.uid))
 }
 // 오리 상점 / 옷가게 / 스킬 가게: what the admin program lists, at that shop's keeper.
 function buyListed(player,shop,kind,item,time){
  const trade=(ok,text)=>{player.trade={id:++tradeId,ok,text}}
  if(player.buyReady>time)return
  player.buyReady=time+700
  const at=shop==='smith'?nearSmith(player):shop==='mart'?shops[counterNear(player.x,player.z,player.y)]?.kind==='mart':nearHallKeeper(shop,player.x,player.z,player.y)
  if(!at)return trade(false,'가게 주인 앞에서만 살 수 있어요.')
  const good=shopGoods.find(g=>g.shop===shop&&g.kind===kind&&g.item===item),name=goodName(kind,item)
  if(!good)return trade(false,'지금은 팔지 않는 물건이에요.')
  if(!player.uid||!onShopBuy)return trade(false,'골드를 쓰려면 계정으로 입장해야 해요.')
  if(shop==='smith'&&player.stars.pickaxe>=3)return trade(false,'곡괭이는 이미 3성이에요.')
  if(shop==='dojo'&&item==='fist'&&player.stars.fist>=3)return trade(false,'주먹은 이미 3성이에요.')
  if(kind==='gear'&&player.gear.has(item)||kind==='skill'&&player.skills.has(item))return trade(false,`이미 ${name}을(를) 가지고 있어요.`)
  if(spending.has(player.uid))return
  spending.add(player.uid)
  Promise.resolve().then(()=>onShopBuy(player.uid,shop,kind,item)).then(result=>{
   if(result?.gold!=null)setGold(player.uid,result.gold)
   const price=Number(result?.price??good.price).toLocaleString('ko-KR')
   if(result?.status==='ok'){
    for(const p of players.values())if(p.uid===player.uid){
     if(kind==='weapon'){p.owned.add(item==='fists'?'fist':item);p.stars[item]??=0}
     if(kind==='gear')p.gear.add(item)
     if(kind==='skill')p.skills.add(item)
     if(shop==='dojo')checkTitles(p)
     p.grants++
    }
    if(shop==='dojo'&&item==='fist')return trade(true,`주먹 경험치 +1 · ${player.stars.fist}성 · -${price}G`)
    return trade(true,`${name}을(를) 샀어요! -${price}G${kind==='skill'?' · 스킬(K)에서 쓸 수 있어요.':kind==='gear'?' · 가방(I)에서 쓸 수 있어요.':''}`)
   }
   if(result?.status==='owned')return trade(false,`이미 ${name}을(를) 가지고 있어요.`)
   if(result?.status==='poor')return trade(false,`골드가 모자라요. ${name}은(는) ${price}G예요.`)
   trade(false,'지금은 팔지 않는 물건이에요.')
  },()=>trade(false,'지금은 살 수 없어요. 잠시 후 다시 해 보세요.')).finally(()=>spending.delete(player.uid))
 }
 // 부동산: one home per account; the house (with its parking space) or the 대저택 is theirs.
 function buyHome(player,home,time){
  const trade=(ok,text)=>{player.trade={id:++tradeId,ok,text}}
  if(player.buyReady>time)return
  player.buyReady=time+700
  if(!halls.some(h=>h.kind==='realty'&&realtyId(h)===listingRealty(home)&&nearKeeper(h,player.x,player.z,player.y)))
   return trade(false,'이 집을 판매하는 부동산에서 계약할 수 있어요.')
  const state=homeStates.get(home),label=homeLabel(home)
  if(!state||!state.forSale)return trade(false,'지금은 팔지 않는 집이에요.')
  if(!player.uid||!onBuyHome)return trade(false,'집을 사려면 계정으로 입장해야 해요.')
  if(state.owner)return trade(false,label+'은(는) 이미 주인이 있어요.')
  if(myHome(player))return trade(false,'집은 한 사람당 한 채만 가질 수 있어요.')
  if(spending.has(player.uid))return
  spending.add(player.uid)
  Promise.resolve().then(()=>onBuyHome(player.uid,home)).then(async result=>{
   if(result?.gold!=null)setGold(player.uid,result.gold)
   const price=Number(result?.price??state.price).toLocaleString('ko-KR')
   if(result?.status==='ok'){
    await reloadHomes()
    return trade(true,`${label}을(를) 샀어요! -${price}G · 휴대폰 '내 집'에서 함께 들어갈 사람을 정할 수 있어요.`)
   }
   if(result?.status==='taken'){await reloadHomes();return trade(false,label+'은(는) 이미 주인이 있어요.')}
   if(result?.status==='has')return trade(false,'집은 한 사람당 한 채만 가질 수 있어요.')
   if(result?.status==='poor')return trade(false,`골드가 모자라요. ${label}은(는) ${price}G예요.`)
   trade(false,'지금은 팔지 않는 집이에요.')
  },()=>trade(false,'지금은 살 수 없어요. 잠시 후 다시 해 보세요.')).finally(()=>spending.delete(player.uid))
 }
 // 내 집 app → 집 팔기: 80% of what was paid comes back and the home is for sale again.
 function sellHome(player){
  const trade=(ok,text)=>{player.trade={id:++tradeId,ok,text}}
  if(!player.uid||!onSellHome)return trade(false,'계정으로 입장해야 해요.')
  const mine=myHome(player)
  if(!mine)return trade(false,'가진 집이 없어요.')
  if(spending.has(player.uid))return
  spending.add(player.uid)
  Promise.resolve().then(()=>onSellHome(player.uid)).then(async result=>{
   if(result?.status!=='ok')return trade(false,'가진 집이 없어요.')
   if(result.gold!=null)setGold(player.uid,result.gold)
   const bed=places.get(player.uid)?.bed
   if(bed?.kind==='home'){places.get(player.uid).bed=null;savePlaces(player.uid)}
   await reloadHomes()
   trade(true,`${homeLabel(result.home)}을(를) 팔았어요. +${Number(result.refund).toLocaleString('ko-KR')}G (산 값의 80%)`)
  },()=>trade(false,'지금은 팔 수 없어요. 잠시 후 다시 해 보세요.')).finally(()=>spending.delete(player.uid))
 }
 // 내 집 app: the owner's guest list (account ids).
 function setGuests(player,list){
  if(!player.uid||!onHomeGuests)return reply(player,'계정으로 입장해야 해요.')
  if(!myHome(player))return reply(player,'아직 가진 집이 없어요. 부동산에서 집을 살 수 있어요.')
  const guests=[...new Set(list.filter(id=>typeof id==='string'&&/^[0-9a-z-]{1,64}$/i.test(id)))].slice(0,30)
  Promise.resolve().then(()=>onHomeGuests(player.uid,guests)).then(async result=>{
   if(result?.status!=='ok')return reply(player,'출입 명단을 바꾸지 못했어요.')
   await reloadHomes()
   reply(player,`출입 명단을 저장했어요. (${guests.length}명)`)
  },()=>reply(player,'출입 명단을 바꾸지 못했어요. 잠시 후 다시 해 보세요.'))
 }
 // Buying at a shop counter: the account pays and gets the item in one database step.
 function buy(player,id,time){
  if(id.startsWith('car:'))return buyCar(player,id.slice(4),time)
  const listed=shopPurchase.exec(id)
  if(listed)return buyListed(player,listed[1],listed[2],listed[3],time)
  const home=homePurchase.exec(id)
  if(home)return buyHome(player,home[1],time)
  const capsule=gachaPurchase.exec(id)
  if(capsule){rollCapsule(player,capsule,time);return}
  if(player.buyReady>time)return
  player.buyReady=time+700
  const trade=(ok,text)=>{player.trade={id:++tradeId,ok,text}}
  const shop=counterNear(player.x,player.z,player.y),good=Object.hasOwn(goods,id)?goods[id]:null
  if(shop<0||!good||!shops[shop].goods.includes(id))return trade(false,'상인 앞에서만 살 수 있어요.')
  if(!player.uid||!onBuy)return trade(false,'골드를 쓰려면 계정으로 입장해야 해요.')
  if(spending.has(player.uid))return
  spending.add(player.uid)
  Promise.resolve().then(()=>onBuy(player.uid,id)).then(gold=>{
   if(gold==null)return trade(false,`골드가 모자라요. ${good.name}은(는) ${good.price}G예요.`)
   setGold(player.uid,gold)
   for(const p of players.values())if(p.uid===player.uid){p.owned.add(good.item);p.grants++}
   trade(true,`${good.name}을(를) 샀어요! -${good.price}G`)
  },()=>trade(false,'지금은 살 수 없어요. 잠시 후 다시 해 보세요.')).finally(()=>spending.delete(player.uid))
 }
 function rollCapsule(player,[,machine,version,request],time){
  const trade=(ok,text,extra={})=>{player.trade={id:++tradeId,ok,text,machine,...extra}}
  if(player.buyReady>time||spending.has(player.uid))return trade(false,'처리 중이에요. 잠시 후 다시 시도해 주세요.')
  player.buyReady=time+800
  const index=machines.indexOf(machine),revision=Number(version)
  if(!canUseGacha(player,index)||player.car>=0||player.bus>=0||player.sitting>=0||player.flying||player.respawnAt||player.ridingLift)
   return trade(false,'해당 뽑기 기계 앞으로 가까이 와 주세요.')
  if(!player.uid||!onGacha)return trade(false,'광장에 계정으로 입장한 뒤 뽑을 수 있어요.')
  if(revision>2147483647)return trade(false,'기계 설정을 다시 확인해 주세요.',{reload:true})
  spending.add(player.uid)
  Promise.resolve().then(()=>onGacha(player.uid,machine,revision,request,player.repulsorOwner)).then(result=>{
   if(result.status==='changed')return trade(false,'기계 설정이 바뀌었어요. 새 가격과 경품을 확인해 주세요.',{reload:true})
   if(result.status==='empty')return trade(false,'아직 이 기계에 등록된 경품이 없어요.',{reload:true})
   if(result.status==='poor')return trade(false,'골드가 모자라요.')
   if(result.status!=='ok')return trade(false,'지금은 뽑을 수 없어요.')
   setGold(player.uid,result.gold)
   const {kind,id,amount,price,refunded}=result,name=prizeName(kind,id)??id
   if(!refunded&&!result.replayed&&kind!=='gold'){
    for(const p of players.values())if(p.uid===player.uid){
     if(kind==='weapon'){p.owned.add(id);p.stars[id]??=0}
     if(kind==='gear')p.gear.add(id)
     if(kind==='skill')p.skills.add(id)
     p.grants++
    }
   }
   if(refunded)return trade(false,`${name} · 이미 있거나 받을 수 없는 경품이라 이용료를 돌려받았어요.`,{capsule:!result.replayed})
   const prize=kind==='gold'?`${amount.toLocaleString('ko-KR')}G`:`${name}${kind==='weapon'?` ×${amount}`:''}`
   trade(true,`${prize} 당첨! · 이용료 ${price.toLocaleString('ko-KR')}G`,{capsule:!result.replayed})
  },()=>trade(false,'뽑기 결과를 확인하지 못했어요. 다시 시도해 주세요.')).finally(()=>spending.delete(player.uid))
 }
 // Toggle the door in reach. A door will not close on someone standing in the doorway.
 function setGold(uid,gold){
  for(const p of players.values())if(p.uid===uid)p.gold=String(gold)
 }
 function throwCoin(player,time){
  player.interactReady=time+1000
  if(!player.uid||!onCoin)return reply(player,'골드를 쓰려면 계정으로 입장해야 해요.')
  if(spending.has(player.uid))return
  spending.add(player.uid)
  const origin={x:player.x,y:player.y,z:player.z}
  Promise.resolve().then(()=>onCoin(player.uid)).then(gold=>{
   if(gold==null){setGold(player.uid,0);return reply(player,'동전을 던지려면 1G가 필요해요.')}
   setGold(player.uid,gold)
   coins.push({id:++effectId,player:player.id,...origin,until:now()+1700})
   if(coins.length>64)coins.shift()
  },()=>reply(player,'동전을 던지지 못했어요. 잠시 후 다시 시도해 주세요.')).finally(()=>spending.delete(player.uid))
 }
 // 구세군 자선냄비 (shared/charity.mjs): the gift comes off the account's gold and is added to the
 // account's own total and everyone's total (DB 030); the 구세군 thanks the giver.
 let charityTotal=0
 // 보드게임 카페 (shared/boardgames.mjs): a game for each table that has one. Who sits where is
 // synced every tick; the players at a table see its game in their frame.
 const boardGames=cafeTables.map(t=>t.game==='halligalli'?createHalliGalli({now}):t.game==='yacht'?createYacht({now}):null)
 const tableOf=p=>{const seat=p.sitting>=0&&!p.respawnAt?seats[p.sitting]:null;return seat?.kind==='cafeChair'?seat:null}
 function syncBoardGames(){
  boardGames.forEach((game,table)=>{
   if(!game)return
   const list=[]
   for(const p of players.values()){
    const seat=tableOf(p)
    if(seat&&seat.table===table&&(!p.npc||p.npc==='aiduck'))
     list.push({slot:seat.slot,id:p.id,name:p.name,duck:p.npc==='aiduck',reactionAt:p.fun?.fiveAt})
   }
   game.sync(list);game.tick()
  })
 }
 function boardView(player){
  const seat=tableOf(player),game=seat&&boardGames[seat.table]
  return game?{table:seat.table,name:cafeTables[seat.table].name,...game.view(player.id)}:null
 }
 function donate(player,ringer){
  if(!player.uid||!onDonate)return reply(player,'기부하려면 계정으로 입장해야 해요.')
  if(spending.has(player.uid))return
  spending.add(player.uid)
  Promise.resolve().then(()=>onDonate(player.uid,donation)).then(result=>{
   if(!result){return reply(player,'기부하려면 '+donation+'G가 필요해요.')}
   setGold(player.uid,result.gold);charityTotal=Number(result.total)
   for(const p of players.values())if(p.uid===player.uid)p.donated=Number(result.mine)
   say(thanks,{from:ringer.name,by:ringer.id,to:player.id,bubble:true})
  },()=>reply(player,'기부하지 못했어요. 잠시 후 다시 시도해 주세요.')).finally(()=>spending.delete(player.uid))
 }
 // E at the pot: my gifts and everyone's, in a small window on the player's own screen.
 function showKettle(player){
  const open=(mine,total)=>{player.charity={mine,total,seq:(player.charity?.seq??0)+1}}
  if(!player.uid||!onCharity)return open(0,charityTotal)
  Promise.resolve().then(()=>onCharity(player.uid)).then(state=>{charityTotal=Number(state.total);open(Number(state.mine),charityTotal)},()=>open(player.donated??0,charityTotal))
 }
 // 시민봇 reactions to a player's 감정표현: 미안 to the bot chasing you (forgiven once), and a
 // 손 흔들기 or 인사 near a calm bot is returned in kind.
 function reactToEmote(player,emote,time){
  if(player.npc)return
  if(emote==='wave')taxis?.wave(player,time)
  if(emote==='sorry')taxis?.sorry(player,time)
  for(const bot of players.values()){
   if((bot.npc!=='citizen'&&!(bot.npc==='custom'&&bot.def.attitude==='neutral'))||bot.hp<=0)continue
   const near=Math.hypot(bot.x-player.x,bot.z-player.z)
   if(emote==='sorry'&&near<=16&&apologize(bot,player,time)){
    bot.emote='okay';bot.emotes=(bot.emotes??0)+1
    say('괜찮아요! 다음엔 조심해 주세요.',{from:bot.name,by:bot.id,to:player.id,bubble:true})
   }else if((emote==='bow'||emote==='wave')&&near<=8&&greetBack(bot,player,time)){
    bot.emote=emote;bot.emotes=(bot.emotes??0)+1
   }
  }
 }
 // Put a player on their feet inside the bus at a spot in its own frame.
 function standInBus(player,car,spot){
  const at=busToWorld(car,spot.side,spot.along)
  Object.assign(player,{bus:car.id,busSide:spot.side,busAlong:spot.along,x:at.x,z:at.z,y:cabinFloor(car),vy:0,busX:at.x,busZ:at.z,knockX:0,knockZ:0})
  player.warped++
 }
 function enterCabin(player,car,time){
  standInBus(player,car,cabinDoorInside(car))
  Object.assign(player,{dodgeEnd:0,rolling:false,swimming:false,diving:false,jetBall:false,interactReady:time+400})
 }
 function leaveCabin(player,car){
  if(car.kind==='camper'&&Math.hypot(velocityOf(car).x,velocityOf(car).z)>1.2)return
  player.interactReady=now()+400
  const out=busDoorOutside(car)
  if(clearAt(out.x,out.z,open,0)){
   Object.assign(player,{x:out.x,z:out.z,y:0,vy:0,bus:-1})
   player.warped++
  }
 }
 function jumpFromSwing(player,seat,time){
  Object.assign(player,{x:seat.x,y:seat.y,z:seat.z,yaw:seat.yaw,sitting:-1,interactReady:time+450,
   ...(seat.kind==='spinner'?spinnerLaunch(playFor(seat),seat,{x:roundabout.x+playOffsets[seat.site].x,z:roundabout.z+playOffsets[seat.site].z}):swingLaunch(playFor(seat),seat.ride,swingFrame.rope))})
  player.jumps++;player.swingJump=++player.warped
 }
 function cabinSeatsTaken(car,player){
  const taken=new Set([...players.values()].filter(p=>p.hp>0&&p.car===car.id).map(p=>p.seat))
  for(const seat of [0,1])if(!mayTakeSeat(player,car,seat))taken.add(seat)
  return taken
 }
 function takeCabinSeat(player,car,seat,time){
  Object.assign(player,{car:car.id,seat,bus:-1,x:car.x,z:car.z,horn:false,hornUntil:0,interactReady:time+450})
  player.warped++
  if(camperBedSeat(car,seat)&&player.uid&&carOwners.get(car.id)===player.uid)setBed(player,{kind:'camper'})
 }
 function interact(player,time,aim,board) {
  // Buses and campers (VEHICLE_RULES.md): F gets in and out by the door, E sits down on any seat
  // inside and gets up again. Every other vehicle: F gets in and out.
  if(player.car>=0){
   const car=cars[player.car]
   if(board===hasCabin(car))return
   // No getting out halfway up the 크레이지 리버's conveyor or down its rapids.
   if(onRapids(car))return
   player.interactReady=time+450
   if(hasCabin(car)){standInBus(player,car,busStandFrom(player.seat,car));player.car=-1;player.seat=-1;player.horn=false;player.hornUntil=0;return}
   const exit=exitCar(car,open,player.seat)
   if(exit){Object.assign(player,exit);player.car=-1;player.seat=-1;player.warped++}
   return
  }
  if(player.bus>=0){
   const car=cars[player.bus]
   if(!car||car.gone)return
   player.interactReady=time+400
   const spot={side:player.busSide,along:player.busAlong}
   if(board){if(atBusDoorInside(spot,car))leaveCabin(player,car);return}
   if(car.kind==='camper'){
    const target=camperTarget(car,spot,cabinSeatsTaken(car,player),aim,'use')
    if(target?.kind==='seat')takeCabinSeat(player,car,target.seat,time)
    else if(target?.kind==='light')car.cabinLight=!(car.cabinLight??true)
    return
   }
   const seat=busSeatNear(spot,cabinSeatsTaken(car,player),car,aim)
   if(seat>=0)takeCabinSeat(player,car,seat,time)
   return
  }
  if(board&&player.car<0){
   if(player.sitting>=0)return
   const cabin=player.flying?null:activeCars().find(c=>c.kind==='camper'?canEnterCamper(player,c):isBus(c)&&atBusDoorOutside(player,c)&&Math.abs(c.speed||0)<4)
   if(cabin&&cabin.parkedAt&&carOwners.get(cabin.id)!==ownerKey(player)){player.interactReady=time+700;return reply(player,'주차된 차는 주인만 탈 수 있어요.')}
   if(cabin){if(buses&&!buses.boarding(player,cabin,time)){player.interactReady=time+700;return}enterCabin(player,cabin,time);return}
   const target=chooseVehicle(player,activeCars(),[...players.values()],open,aim,(car,seat)=>mayTakeSeat(player,car,seat))
   if(!target)return
   const car=cars[target.id]
   if(car.parkedAt&&carOwners.get(car.id)!==ownerKey(player)){player.interactReady=time+700;return reply(player,'주차된 차는 주인만 탈 수 있어요.')}
   Object.assign(player,{seat:target.seat,car:car.id,x:car.x,z:car.z,dodgeEnd:0,punchAt:0,horn:false,hornUntil:0,jetBall:false})
   player.warped++;player.interactReady=time+500;return
  }
  if(player.sitting>=0){
   player.interactReady=time+400
   const seat=seats[player.sitting]
   if(seat.kind==='swing'&&(seat.y>1.35||Math.abs(playFor(seat).swingRates[seat.ride])>=2.2)||seat.kind==='spinner'&&Math.abs(playFor(seat).spinRate)>=spinFlingFrom){
    jumpFromSwing(player,seat,time);return
   }
   const spot=standFrom(seat,open)
   if(spot){Object.assign(player,spot,{sitting:-1});player.seatWarp=++player.warped}
   return
  }
  // Holding a 마시멜로 or a cocoa cup: E drops it on the ground in front.
  const target=chooseInteraction(player,[...players.values()],open,aim,activeCars())
  if((player.snack!=null||player.cocoa)&&!keepsHeld(target?.kind)){dropHeld(player,time,open);player.interactReady=time+300;return}
  // The shop, the grandma's question and the center's bots open on the player's own screen.
  if(!target||target.kind==='shop'||target.kind==='grandma'||target.kind==='bell'||target.kind==='clerk'||target.kind==='dealer'||target.kind==='hall'||target.kind==='parking'||target.kind==='assistant'||target.kind==='aiduck')return
  if(target.kind==='kettle'){showKettle(player);player.interactReady=time+700;return}
  // 크레이지 베이's food court: the cook hands over a burger or fried chicken (free), held like cocoa.
  if(target.kind==='food'){
   const stall=foodStalls[target.id]
   if(stall&&player.car<0&&!player.respawnAt)Object.assign(player,{cocoa:foodBites[stall.food],treat:stall.food,snack:null,roasting:false,dodgeEnd:0,punchAt:0,rolling:false,flying:false})
   player.interactReady=time+500;return
  }
  const {kind,id}=target
  if(kind==='mine'||kind==='oreDealer'){
   if(player.mining||miningBusy.has(player.uid)||player.flying)return
   player.interactReady=time+400
   if(!player.uid||!phoneStore?.mineOre||!phoneStore.sellOre)return reply(player,'광산을 이용하려면 계정으로 입장해 주세요.')
   if(kind==='oreDealer')void oreTrade(player,true)
   else if(player.weapon!=='pickaxe'||!player.owned.has('pickaxe'))reply(player,'곡괭이를 장착해 주세요. 맞은편 곡괭이 상인에게 살 수 있어요.')
   else{
    const ms=clock(),oreRock=veins[id]
    if(dailyDigs(player.miner,ms)>=mineLimit)return reply(player,'오늘은 2,000번 모두 캤어요. 자정에 다시 캘 수 있어요.')
    if(player.miner.nodes?.[id]?.until>ms)return reply(player,'이 바위는 회복 중이에요. 옆 바위를 캐 보세요.')
    const duration=digTime(player.stars.pickaxe)
    player.mined=null
    player.yaw=Math.atan2(oreRock.x-player.x,oreRock.z-player.z)
    player.mining={rock:id,x:player.x,z:player.z,end:time+duration,duration}
   }
   return
  }
  if(kind==='wildlifeLoot'){collectWildlife(player,[...players.values()].find(p=>p.number===id));player.interactReady=time+600;return}
  if(kind==='hideTrader'){player.interactReady=time+650;return}
  if(kind==='talk'){
   // A 시민봇 stops, turns to you and says something (only you see the reply).
   const bot=[...players.values()].find(p=>p.npc==='citizen'&&p.number===id)
   if(bot&&greet(bot,player,time))say(botLine(timeOfDay(clock(),timeOffset)),{from:bot.name,by:bot.id,to:player.id,bubble:true})
   player.interactReady=time+700;return
  }
  if(kind==='npc'){
   const bot=[...players.values()].find(p=>p.npc==='custom'&&p.number===id)
   if(bot)talkToNpc(player,bot,time)
   player.interactReady=time+700;return
  }
  if(kind==='campfire'){fires[id]=!fires[id];return}
  if(kind==='mansionFixture'){mansionWater[id]=!mansionWater[id];player.interactReady=time+450;return}
  if(kind==='villaFixture'){villaWater[id]=!villaWater[id];player.interactReady=time+450;return}
  if(kind==='apartmentTv'){apartmentTv[id]=!apartmentTv[id];player.interactReady=time+450;return}
  // 소방봉: from upstairs you are set over the hole and drop to the living room; from downstairs
  // you climb up beside it.
  if(kind==='villaPole'){
   const up=player.y<1,spot=villaPoleSpot(id,up)
   Object.assign(player,{...spot,vy:0,sitting:-1,moving:false,knockX:0,knockZ:0});player.warped++
   player.interactReady=time+700
   return
  }
  if(kind==='mansionLift'||kind==='observatoryLift'){lifts[kind==='mansionLift'?estates[Math.floor(id/10)].id:'observatory'].request(id%10,time);return}
  if(kind==='apartmentLift'){lifts[apartmentLiftSite(Math.floor(id/10))]?.request(id%10,time);return}
  if(kind==='mansionGarage')return
  if(kind==='swingPush'){pushSwing(playFor(seats[id]),seats[id].ride,time);return}
  if(kind==='tube'){
   const tube=cars[id]
   if(tube.heldBy===player.id){
    const yaw=Number.isFinite(aim)?aim:player.yaw,x=player.x+Math.sin(yaw)*1.15,z=player.z+Math.cos(yaw)*1.15
    Object.assign(tube,clearAt(x,z,open,player.y)?{x,z}:{x:player.x,z:player.z},{heldBy:null,yaw,speed:0,vx:0,vz:0,parkSurf:0})
   }else Object.assign(tube,{heldBy:player.id,x:player.x,z:player.z,speed:0,vx:0,vz:0,parkSurf:0})
   return
  }
  if(kind==='marshmallow'){
   if(player.snack==null&&player.car<0){player.snack=0;player.roasting=false;player.dodgeEnd=0;player.punchAt=0;player.rolling=false;player.flying=false}
   player.interactReady=time+300;return
  }
  if(kind==='door'){
   const home=homeOfDoor(id)
   if(home&&barrierFor(player)&&player.locked.has(home)){
    player.interactReady=time+700
    return reply(player,homeLabel(home)+'은(는) 주인이 허락한 사람만 들어갈 수 있어요.')
   }
   return toggleDoor(id)
  }
  if(kind==='fountain')return throwCoin(player,time)
  const {x,y,z,yaw}=seats[id]
  Object.assign(player,{x,y,z,yaw,sitting:id,vy:0,knockX:0,knockZ:0,swingCarry:0,swingCarryX:0,rolling:false,dodgeEnd:0,punchAt:0,moving:false})
  player.interactReady=time+400;player.seatWarp=++player.warped
  // A bed in your own home becomes where you get up.
  if(seats[id].kind==='bed'&&!seats[id].nap&&!seats[id].tent&&!seats[id].treeBed&&player.uid){
   const home=homeAt(x,z,y)
   if(home&&homeStates.get(home)?.owner===player.uid){const s=seats[id];setBed(player,{kind:'home',seat:id,home,x:+s.x.toFixed(2),y:+s.y.toFixed(2),z:+s.z.toFixed(2)})}
  }
 }
 function toggleDoor(index) {
  const door=doors[index]
  if(open[index] && [...players.values()].some(p=>!p.respawnAt && (door.bottom===undefined?p.y<doorTop:Math.abs(p.y-door.bottom)<1) && inDoorway(door,p.x,p.z)))return
  open[index]=open[index]?0:1
 }
 // 광산: one accepted interaction starts one job. The server alone picks and credits the ore.
 const miningBusy=new Set()
 async function oreTrade(p,selling,rock){
  const uid=p.uid
  if(miningBusy.has(uid)||selling&&spending.has(uid))return
  miningBusy.add(uid)
  if(selling)spending.add(uid)
  try{
   const id=selling?null:rollOre(Math.random())
   const result=selling?await phoneStore.sellOre(uid):await phoneStore.mineOre(uid,id,rock)
   if(!result)return reply(p,selling?'판매할 광물이 없어요.':'이 광물의 가방이 가득 찼어요.')
   for(const other of players.values())if(other.uid===uid){
    if(result.state){other.miner=result.state;if(result.state.honors?.crusher)other.honors.crusher=mineLimit}
    if(result.bag)other.oreBag=result.bag
   }
   if(result.blocked)return reply(p,'오늘의 채굴 한도에 도달했거나 바위가 회복 중이에요.')
   if(selling){
    setGold(uid,result.gold)
    reply(p,`광물 ${result.count}개 판매 · +${result.earned}G`)
   }else{
    p.mined={id,at:now()}
    reply(p,`${ores[id].weight<=10?'희귀 발견! ':''}${ores[id].name} 1개 획득 · ${ores[id].price}G`)
   }
  }catch{reply(p,'광물을 처리하지 못했어요. 다시 시도해 주세요.')}
  finally{miningBusy.delete(uid);if(selling)spending.delete(uid)}
 }
 function tickMine(time){
  for(const p of players.values()){
   const job=p.mining
   if(!job)continue
   const oreRock=veins[job.rock]
   p.yaw=Math.atan2(oreRock.x-p.x,oreRock.z-p.z)
   if(p.weapon!=='pickaxe'||p.respawnAt||p.car>=0||p.bus>=0||p.flying||!atRock(p,oreRock)||Math.hypot(p.x-job.x,p.z-job.z)>.85){
    p.mining=null
    reply(p,'채굴이 취소됐어요.')
   }else if(time>=job.end){
    p.mining=null
    void oreTrade(p,false,job.rock)
   }
  }
 }
 function tick() {
  const time=now(),dt=Math.min(.055,Math.max(0,(time-lastTick)/1000))
  const waveFront=parkWave(time%wavePeriod)
  frameTick++;lastTick=time;removeStale(time);for(const lift of allLifts)lift.step(time);expireChat(time);syncBoardGames()
  open.botTraffic={cars:activeCars().filter(c=>!c.display&&!c.sunk&&!isAquatic(c)),people:[...players.values()]
   .filter(p=>!p.respawnAt&&p.car<0&&!(p.bus>=0)&&!p.flying&&p.npc!=='decoy')}
  for(const p of players.values())if(p.dialog&&time>p.dialog.until)closeDialog(p)
  turnCarousel(carouselAngleAt(time))
  // Down while riding: out of the vehicle where it is (the car stays there; they get up at their bed).
  for(const p of players.values()){
   if(!p.respawnAt)continue
   if(p.car>=0&&cars[p.car]){const car=cars[p.car],exit=exitCar(car,open,p.seat)??{x:car.x,z:car.z};if(p.seat===0)stopAuto(car);Object.assign(p,exit,{car:-1,seat:-1,horn:false,hornUntil:0,y:exit.y??garageGround(exit.x,exit.z),vy:0});p.warped++}
   else if(p.bus>=0&&cars[p.bus]){Object.assign(p,busDoorOutside(cars[p.bus]),{bus:-1,y:0,vy:0});p.warped++}
  }
  const controls=[]
  for(const p of players.values()){
   const seat=seats[p.sitting]
   if(seat?.ride===undefined||p.respawnAt)continue
   const active=time-p.seen<300
   controls.push({seat,gas:active?p.gas??0:0,steer:active?p.steer??0:0})
  }
  plays.forEach((state,i)=>{
   stepPlayground(state,dt,controls.filter(c=>c.seat.site===i))
   moveRides(state,i)
  })
  // Water cannons: the one sitting behind a cannon swings it with A/D and fires while holding Space;
  // the stream shoves whoever it hits along it. The bucket's pour knocks everyone under it outwards.
  const soakable=p=>!p.respawnAt&&p.car<0&&p.sitting<0&&!p.flying&&!(p.sliding>=0)
  waterCannons.forEach((w,i)=>{
   const aim=cannonAim[i],gunner=[...players.values()].find(p=>p.sitting===firstCannonSeat+i&&!p.respawnAt)
   const active=!!gunner&&time-gunner.seen<300
   if(active&&gunner.steer){
    const off=aim.yaw-gunner.steer*cannonTurn*dt-w.yaw
    aim.yaw=w.yaw+Math.max(-cannonArc,Math.min(cannonArc,Math.atan2(Math.sin(off),Math.cos(off))))
   }
   // W raises the nozzle (the stream reaches farther), S lowers it.
   if(active&&gunner.gas)aim.lift=Math.max(-1,Math.min(1,aim.lift+gunner.gas*cannonLift*dt))
   aim.firing=active&&gunner.fire===true
   if(aim.firing)for(const p of players.values())if(p!==gunner&&soakable(p)&&cannonHits(w,aim.yaw,p,aim.lift)){pushed(p,gunner,time);p.knockX=Math.sin(aim.yaw)*cannonPush;p.knockZ=Math.cos(aim.yaw)*cannonPush}
  })
  aimCannons(cannonAim.map(a=>a.yaw))
  if(bucketPouring(clock()))for(const p of players.values()){
   if(!soakable(p)||p.y>2.5)continue
   const dx=p.x-bucketSplash.x,dz=p.z-bucketSplash.z,d=Math.hypot(dx,dz)
   if(d<bucketSplash.r){const k=6.5;p.knockX=d>.05?dx/d*k:k;p.knockZ=d>.05?dz/d*k:0}
  }
  while(paint.length&&paint[0].until<=time)paint.shift()
  while(coins.length&&coins[0].until<=time)coins.shift()
  while(bladeHits.length&&bladeHits[0].until<=time)bladeHits.shift()
  for(const player of players.values())if(time-player.savedAt>1500){player.savedAt=time;save(player)}
  restoreProps(knocked,open,time,[
   ...[...players.values()].filter(p=>!p.respawnAt&&p.car<0&&!(p.bus>=0)),
   ...activeCars().map(c=>({x:c.x,z:c.z,radius:specOf(c).l}))])
  helpers?.tick(time,dt)
  taxis?.tick(time,dt)
  buses?.tick(time,dt)
  ducks?.tick(time,dt)
  tickMine(time)
  tendOwnedCars(time)
  tendParking(time)
  tendOwners(time)
  for(const car of cars){
   if(car.gone)continue
   unseatRevoked(car)
   if(car.heldBy){
    const holder=[...players.values()].find(p=>p.id===car.heldBy&&!p.respawnAt&&p.car<0&&!p.flying)
    if(holder){Object.assign(car,{x:holder.x,z:holder.z,yaw:holder.yaw});continue}
    car.heldBy=null
   }
   const driver=[...players.values()].find(p=>p.car===car.id&&p.seat===0&&!p.respawnAt)
   const live=driver&&time-driver.seen<300
   car.horn=!!(live&&hasHorn(car)&&(driver.horn||driver.hornUntil>time))
   let broken=-1,breakSpeed=0
   // A car on show in the 자동차 가게 never drives: you can only sit in it.
   let gas=live&&!car.display?driver.gas:0,steer=live&&!car.display?driver.steer:0
   const auto=autos.get(car.id)
   if(auto&&(!driver||car.gone))stopAuto(car)
   else if(auto){
    // Taking the wheel (any key) turns the autopilot off.
    if(!driver.npc&&(Math.abs(driver.gas)>.05||Math.abs(driver.steer)>.05)){stopAuto(car);reply(driver,'직접 운전해서 자율 주행을 껐어요.')}
    else{
     if(auto.replan&&replanAuto(car,auto)&&car.auto)car.auto.route=auto.route.map(([x,z])=>[r1(x),r1(z)])
     const taxi=car.kind==='taxi'
     const floor=carGround(car)
     const bodies=taxi
      ?open.botTraffic.people.filter(p=>Math.abs(p.y-floor)<1.5&&Math.hypot(p.x-car.x,p.z-car.z)<14)
      :[...players.values()].filter(p=>p.car<0&&!p.respawnAt&&!(p.bus>=0)&&p.y<1.5&&Math.hypot(p.x-car.x,p.z-car.z)<14)
     const others=activeCars().filter(o=>o!==car&&!o.heldBy&&!isAquatic(o)&&Math.hypot(o.x-car.x,o.z-car.z)<32&&
      (!taxi||!o.display&&!o.sunk&&Math.abs(carGround(o)-floor)<1.5))
     const step=autoSteer(car,auto,dt,bodies,others);gas=step.gas;steer=step.steer
     // How far along the route it is (screens draw only what is still ahead).
     if(car.auto)car.auto.at=auto.i
     if(step.done&&auto.loop){autos.delete(car.id)}
     else if(step.done){stopAuto(car);if(!driver.npc)reply(driver,'목적지에 도착했어요. 🚩')}
    }
   }
   open.barred=driver?driveBarrier(driver):null
   const impact=driveCar(car,gas,steer,dt,open,!driver,(id,vx,vz)=>{
    const prop=props[id],speed=Math.hypot(vx,vz)
    if(prop.house>=0||speed<=(prop.kind==='tree'?12:8))return false
    if(!knockProp(knocked,open,id,vx,vz,3,time))return false
    broken=id;breakSpeed=Math.max(breakSpeed,speed)
    return true
   },!!(live&&driver.running&&!auto),live&&!auto?{x:driver.moveX,z:driver.moveZ}:undefined)
   open.barred=null
   if(broken>=0){
    car.speed*=.5;car.vx*=.5;car.vz*=.5;car.spin=(car.spin||0)+(broken%2?.8:-.8);crashed(car,breakSpeed*.7)
   }
   if(impact>4)crashed(car,impact)
   if(car.display){const home=carSpawns[car.id];Object.assign(car,{x:home.x,z:home.z,yaw:home.yaw,speed:0,vx:0,vz:0,spin:0})}
   // A parked car nobody sits in cannot be pushed out of its space.
   else if(car.parkedAt&&!driver&&!hasRiders(car))Object.assign(car,{x:car.parkedAt.x,z:car.parkedAt.z,yaw:car.parkedAt.yaw,speed:0,vx:0,vz:0,spin:0})
   surfCraft(car,waveFront,dt,open)
   // A drowned vehicle nobody sits in goes back to where it started after a while.
   const riders=[...players.values()].some(p=>p.car===car.id||p.bus===car.id)
   if(!car.sunk||riders)car.sunkAt=0;else if(!car.sunkAt)car.sunkAt=time
   else if(time-car.sunkAt>20000&&carSpawns[car.id]){Object.assign(car,carSpawns[car.id],{speed:0,vx:0,vz:0,spin:0,sunk:false,sunkAt:0})}
  }
  // Vehicles that run into each other crash: shoved apart by mass, skidding and spinning.
  const moving=activeCars().filter(car=>!isAquatic(car)&&!car.display)
  for(const [i,j,power,towardB,towardA] of bumpVehicles(moving,open)){
   const a=moving[i],b=moving[j]
   crashed(a,power);crashed(b,power)
   if(towardB>=2.5&&towardB>towardA+.4)taxis?.ram(b,driverOf(a),time)
   if(towardA>=2.5&&towardA>towardB+.4)taxis?.ram(a,driverOf(b),time)
  }
  const minHitSpeed=6,fullDamageSpeed=21
  for(const car of moving){
   // A vehicle rolling at speed runs players over; slower it just nudges them aside.
   const v=velocityOf(car),speed=Math.hypot(v.x,v.z)
   if(speed<minHitSpeed)continue
   const speedRatio=Math.min(1,(speed-minHitSpeed)/(fullDamageSpeed-minHitSpeed))
   const damage=10+Math.round(30*speedRatio)
   for(const target of players.values()){
    const ground=carGround(car)
    if(target.respawnAt||target.ridingLift||target.car>=0||target.bus>=0||target.dodgeEnd>time||target.carHitAt>time||target.y>ground+1.6||
     (ground<0||garageGround(target.x,target.z)<0)&&target.y<ground-1.3)continue
    if(!carOverlap(target.x,target.z,car,.25)||guarded(target,null))continue
    const driver=driverOf(car)
    if(driver)driver.shieldUntil=0
    pushed(target,driver,time)
    target.carHitAt=time+1000;hurt(target,damage,driver,false,'car');target.hit++;target.hitWeapon='car'
    const away=Math.atan2(target.x-car.x,target.z-car.z),power=12+speed
    target.knockX=v.x/speed*power+Math.sin(away)*8;target.knockZ=v.z/speed*power+Math.cos(away)*8;target.vy=9
   }
  }
  for(const player of players.values()) {
   if(player.heldBy){resetFall(player);continue}
   if(player.flying||player.ridingLift||player.respawnAt||player.car>=0||player.bus>=0||player.sitting>=0||player.waveRide||player.sliding>=0)resetFall(player)
   if(player.bambooCharge!==undefined||player.tool==='bamboo')bambooCharge(player,player.respawnAt?null:flightMode(player.tool,player.clothing),dt)
   open.barred=barrierFor(player)
   keepOut(player)
   if(player.npc)player.seen=time
   if(player.npc==='dummy'){pinDummy(player,time);continue}
   if(player.npc==='decoy')continue
   if(player.ridingLift){
    const lift=lifts[player.ridingLift]
    const live=time-player.seen<footTrust,dx=live?player.moveX*walkSpeed*dt:0,dz=live?player.moveZ*walkSpeed*dt:0
    player.y=lift.height(time)
    player.moving=Math.hypot(dx,dz)>.002
    if(moveInCabin(player,lift.position,dx,dz,lift.cabin.phase==='open'))player.ridingLift=null
    continue
   }
   // 무적 NPCs shrug off everything: no damage, no push, no ice.
   if(player.npc==='custom'&&!player.def.attackable)Object.assign(player,{hp:player.maxHp,knockX:0,knockZ:0,frozenUntil:0,respawnAt:0})
   if(player.respawnAt) {
    if(player.npc==='taxi'&&time>=player.respawnAt){spawn(player);taxis?.respawned(player,time);continue}
    if(player.npc==='busDriver'&&time>=player.respawnAt){spawn(player);buses?.respawned(player);continue}
    player.moving=false
    if(time>=player.respawnAt){spawn(player);if(player.npc==='citizen')player.mind=botMind(player.x,player.z);if(player.npc==='assistant'){player.mind=assistantMind();player.hp=player.maxHp}if(player.npc==='aiduck')ducks?.respawned(player);if(player.npc==='custom'){player.mind=customMind();player.yaw=player.def.yaw*Math.PI/180}}
    continue
   }
   if(player.climb){
    const {house:{x,y,z},up,start}=player.climb
    const t=Math.min(1,(time-start)/1800),k=up?t:1-t
    player.x=x;player.y=y*Math.min(1,k/.86);player.z=z+3.95-1.4*Math.max(0,(k-.86)/.14)
    player.moving=true;player.vy=player.knockX=player.knockZ=0
    if(t>=1){
     player.climb=null;player.moving=false;player.warped++;player.interactReady=time+300
     player.yaw=up?Math.PI:0
    }
    continue
   }
   checkVisits(player,time)
   // 자연 회복: 20 seconds after the last hit, 1 health a second (players and bots alike).
   if(player.hp>0&&player.hp<player.maxHp&&time-(player.hitAt||0)>=restAfter){
    player.restCredit=(player.restCredit||0)+dt*restHealing
    const healing=Math.floor(player.restCredit)
    if(healing){player.hp=Math.min(player.maxHp,player.hp+healing);player.restCredit-=healing}
   }else player.restCredit=0
   if(player.car>=0||player.sitting>=0||player.waveRide){player.diving=false;player.surfing=false}
   if(player.car>=0||player.bus>=0||player.sitting>=0||player.waveRide)player.swingCarry=player.swingCarryX=0
   if(player.car>=0||player.sitting>=0||player.waveRide||player.flying||player.swimming||player.diving)player.jetBall=false
   const live=time-player.seen<footTrust
   if(live&&player.snack!=null&&player.roasting&&player.car<0&&player.bus<0&&!player.waveRide&&fireNear(player.x,player.z,fires,player.y)>=0)
    player.snack=Math.min(1.1,player.snack+dt/roastTime)
   if(player.car>=0){player.flying=false;player.rolling=false;player.paintFrom=null;const car=cars[player.car];Object.assign(player,{x:car.x,z:car.z,y:isAquatic(car)?aquaticY(car):(hasCabin(car)?cabinFloor(car):carGround(car)),vy:0,yaw:car.yaw,moving:Math.hypot(velocityOf(car).x,velocityOf(car).z)>.2});continue}
   // Standing in the bus: walk about inside it and ride along wherever it goes. Moved out by
   // anything else (포탈건, 점멸, an admin) and you are simply no longer in it.
   if(player.bus>=0){
    const car=cars[player.bus]
    if(!car||car.gone||player.x!==player.busX||player.z!==player.busZ)player.bus=-1
    else{
     const live=time-player.seen<footTrust,speed=live?(player.running?runSpeed:walkSpeed):0
     const spot=busWalk(car,{side:player.busSide,along:player.busAlong},player.moveX*speed*dt,player.moveZ*speed*dt)
     const at=busToWorld(car,spot.side,spot.along)
     Object.assign(player,{busSide:spot.side,busAlong:spot.along,x:at.x,z:at.z,busX:at.x,busZ:at.z,y:cabinFloor(car),vy:0,knockX:0,knockZ:0,
      flying:false,swimming:false,diving:false,rolling:false,moving:live&&Math.hypot(player.moveX,player.moveZ)>.1})
     continue
    }
   }
   if(player.sitting>=0){
    const seat=seats[player.sitting],available=seatAvailable(seat,open)
    if(seat.nap)napTick(player,time)
    const settled=Math.hypot(player.knockX,player.knockZ)<.1&&player.vy===0
    if(available&&settled){
     // Moving seats carry their riders to the new position.
     if(seat.kind==='horse'||seat.kind==='cannon'||seat.ride!==undefined)Object.assign(player,{x:seat.x,y:seat.y,z:seat.z,yaw:seat.yaw,moving:false})
     player.yaw=seat.yaw;continue
    }
    const spot=!available&&settled&&standFrom(seat,open)
    player.sitting=-1;player.warped++
    if(spot){Object.assign(player,spot,{moving:false});player.seatWarp=player.warped;continue}
   }
   if(player.waveRide){player.moving=false;continue}
   // Riding down the giant slide: carried along the tube, nothing else moves you.
   if(player.sliding>=0){
    if(player.respawnAt||player.car>=0||player.flying)player.sliding=-1
    else{
     player.sliding+=dt
     const at=rideAt(player.ride??0,player.sliding)
     Object.assign(player,{x:at.x,y:at.y,z:at.z,yaw:at.yaw,vy:0,moving:false,swimming:false,diving:false,surfing:false,knockX:0,knockZ:0})
     if(player.sliding>=waterRides[player.ride??0].duration){player.sliding=-1;player.vy=-1.5}
     continue
    }
   }
   if(player.frozenUntil>time){player.moveX=0;player.moveZ=0;player.running=false;if(player.mind)player.mind.swingAt=0}
   else if(player.npc==='citizen')think(player,alive,time,dt,open)
   else if(player.npc==='custom')thinkCustom(player,players.values(),alive,time,dt,open)
   else if(player.npc==='grandma'||player.npc==='bell')tendGrandma(player,dt)
   // 사다리 앞쪽으로 걸어 들어올 때만 붙는다. 위에서는 바깥을 향해 걸으면 내려간다.
   if(live&&!player.npc&&!player.jetBall&&!player.flying&&!player.diving&&!player.rolling&&!player.swimming&&
    player.dodgeEnd<=time&&player.vy===0&&player.moveZ!==0&&Math.hypot(player.knockX,player.knockZ)<.1){
    const up=player.moveZ<0
    const house=treeHouses.find(h=>Math.abs(player.y-(up?0:h.y))<.18&&Math.abs(player.x-h.x)<.72&&
     (up?player.z-h.z>=3.45&&player.z-h.z<=4.25:player.z-h.z>=2.9&&player.z-h.z<=3.58))
    if(house){
     Object.assign(player,{climb:{house,up,start:time},yaw:Math.PI,vy:0,punchAt:0,swingCarry:0,swingCarryX:0,
      moving:false,baseballDrawAt:null,bowDrawAt:null,repulsorHeld:false})
     continue
    }
   }
   const oldX=player.x,oldY=player.y,oldZ=player.z
   if(!live||player.y>=.4||player.weapon!=='roller')player.rolling=false
   if(!player.rolling)player.paintFrom=null
   if(player.diving){
    player.yaw=0
    moveAcross(player,0,diveDrift(player.z)*dt,open)
   }else if(player.flying){
    const mode=flightMode(player.tool,player.clothing)
    if(mode){
     const heading=flightStep(player,live?player.moveX:0,live?player.moveZ:0,live&&player.flightUp,live&&player.flightDown,time,dt,open,mode,live&&player.running)
     if(heading!==undefined)player.yaw=heading
    }else player.flying=false
   }else if(player.rolling){
    const step=rollStep(player.roller,player.gas,player.steer,dt,player.stars.roller)
    player.yaw=player.roller.yaw
    walkTerrain(player,step.x,step.z,dt,open)
    if(!player.paintFrom||player.paintFrom.until<=time||Math.hypot(player.x-player.paintFrom.x,player.z-player.paintFrom.z)>.65){
     const mark={id:++effectId,owner:player.id,radius:player.stars.roller>=1?paintRadius*1.3:paintRadius,hue:player.number*137.5%360,x:player.x,z:player.z,until:time+paintLife}
     paint.push(mark)
     if(paint.length>paintLimit)paint.shift()
     player.paintFrom=mark
    }
   }else if(player.dodgeEnd>time){
    walkTerrain(player,player.dodgeX*dodgeSpeed*dt,player.dodgeZ*dodgeSpeed*dt,dt,open,true)
   }else{
    const boosted=!player.swimming&&hasJetSet(player.clothing)
    const paved=!player.swimming&&!player.jetBall&&!player.npc&&onPath(player.x,player.z)?pathBoost:1
    const speed=live?(player.running?runSpeed*(boosted?jetSet.run:player.swimming?swimSprint:player.runScale??1):walkSpeed*(boosted?jetSet.walk:1))*paved*(player.hasteUntil>time&&!player.swimming&&!player.flying?skills.haste.moveMultiplier:1)*((player.gunSlowUntil??0)>time?gunSlow.factor:1)*(player.swimming?1:swampPace(player.x,player.z)):0
    const step=paintStep(player,player.y<.4?paint:[],player.id,player.moveX*speed,player.moveZ*speed,dt)
    walkTerrain(player,step.x,step.z,dt,open)
   }
   // Walking over the open sill, not pressing the landing button, boards the lift.
   const boardingLift=!player.npc&&!player.flying&&allLifts.find(lift=>lift.cabin.phase==='open'&&atCabinDoor(player,lift.position,lift.levels[lift.cabin.floor]))
   if(boardingLift){
    Object.assign(player,{ridingLift:boardingLift.site,y:boardingLift.levels[boardingLift.cabin.floor],vy:0,
     moving:false,rolling:false,jetBall:false,dodgeEnd:0,knockX:0,knockZ:0,punchAt:0})
    player.warped++;continue
   }
   const stepX=player.x,stepZ=player.z
   const knockStep=player.giantUntil>time?dt*.5:dt
   moveAcross(player,player.knockX*knockStep,player.knockZ*knockStep,open)
   if((player.swingCarry||player.swingCarryX)&&!player.flying){
    // Momentum from leaving a swing (forward) or the 뺑뺑이 (along its edge), until landing.
    const fromX=player.x,fromZ=player.z,drag=Math.exp(-swingAirDrag*dt)
    moveAcross(player,player.swingCarryX*dt,player.swingCarry*dt,open)
    if(player.x===fromX&&player.z===fromZ)player.swingCarry=player.swingCarryX=0
    else{player.swingCarry*=drag;player.swingCarryX*=drag}
   }
   const surf=!player.flying&&!player.diving&&parkSurfStep(player.x,player.z,player.y,waveFront,player.surfing,dt)
   player.surfing=!!surf
   if(surf){Object.assign(player,{x:surf.x,z:surf.z,y:surf.y,vy:0,swimming:false})}
   pushFromCars(player,moving,open)
   if(surf)resetFall(player)
   else if(!player.flying){
    const controls=live&&player.frozenUntil<=time
    stepFall(player,dt,open,controls&&player.flightDown,controls&&player.umbrella&&player.tool==='umbrella',time,fallImpact)
    if(player.respawnAt)continue
   }
   if(player.vy===0||player.flying||player.swimming||surf)player.swingCarry=player.swingCarryX=0
   if(player.diving&&(player.y<=.1||player.vy===0&&onDiveDeck(player)))player.diving=false
   if(player.swimming)player.jetBall=false
   if(player.jetBall&&live&&(Math.hypot(player.moveX,player.moveZ)>.05||player.y<oldY-.02)){
    jetCollision(player,{x:oldX,y:oldY,z:oldZ},stepX,stepZ,time)
   }
   if(!player.flying&&player.bounced)player.bounces++
   if(player.y<.4&&springAt(player.x,player.z)&&player.hp<player.maxHp){
    player.healCredit+=dt*healingPerSecond
    const healing=Math.floor(player.healCredit)
    player.hp=Math.min(player.maxHp,player.hp+healing);player.healCredit-=healing
   }else player.healCredit=0
   player.knockX*=Math.exp(-8*dt);player.knockZ*=Math.exp(-8*dt)
   // Moving means walking: a duck carried by a current or hovering on a copter does not step.
   player.moving=Math.hypot(player.x-oldX,player.z-oldZ)>.001&&!player.flying&&!player.diving&&!surf&&(player.rolling||player.dodgeEnd>time||(live&&Math.hypot(player.moveX,player.moveZ)>.05))
  }
  open.barred=null
  for(const bot of players.values())if(bot.mind?.swingAt&&time>=bot.mind.swingAt)landBaton(bot,time)
  hooks.tick(time,dt)
  while(drops.length&&time-drops[0].at>=dropLife)drops.shift()
  arrows.tick(time,dt)
  toys.tick(time,dt)
  tricks.tick(time)
  rays.tick(time,dt)
  // Skills land after their warning delay: everyone in the radius (not the caster, not mid-roll).
  for(const caster of players.values()) {
   while(caster.strikes.length && caster.strikes[0].at<=time) {
    const strike=caster.strikes.shift(),rule=skills[strike.skill]
    // A skill centred on the caster (아이스 에이지) goes off wherever they are by now.
    if(!rule.range&&!caster.respawnAt){strike.x=caster.x;strike.z=caster.z;strike.y=caster.y}
    if(rule.freeze)for(const target of players.values()){
     if(target===caster||target.respawnAt||target.car>=0||target.npc==='dummy'||guarded(target,strike)||guarded(target,caster))continue
     if(Math.hypot(target.x-strike.x,target.z-strike.z)>rule.radius+playerRadius||Math.abs(target.y-caster.y)>3)continue
     target.frozenUntil=time+rule.freeze;target.hitAt=time;target.hitWeapon=strike.skill
     Object.assign(target,{dodgeEnd:0,punchAt:0,knockX:0,knockZ:0,rolling:false,jetBall:false,moving:false})
     if(target.flying){target.flying=false}
    }
    // Harmless skills (the firework) only look and sound.
    if(rule.damage||rule.knock)for(const target of players.values()) {
     if(target===caster || target.respawnAt || target.dodgeEnd>time || Math.abs(target.y-strike.y)>3 || guarded(target,strike)||guarded(target,caster))continue
     const dx=target.x-strike.x,dz=target.z-strike.z,dist=Math.hypot(dx,dz)
     if(dist>rule.radius+playerRadius)continue
     target.hit++
     target.hitWeapon=strike.skill
     hurt(target,rule.damage,caster,false,strike.skill)
     pushed(target,caster,time)
     target.knockX=dist>.01?dx/dist*rule.knock:0
     target.knockZ=dist>.01?dz/dist*rule.knock:0
     target.vy=Math.max(target.vy,5)
    }
    // Strong enough skills throw furniture away from the blast and fell trees. Walls shield:
    // a strike outside fells trees, one inside a house only moves that house's furniture.
    const home=houseAt(strike.x,strike.z)
    for(const [id,distance,dx,dz] of propsNear(knocked,strike.x,strike.z,rule.radius))
     if(props[id].house===home)knockProp(knocked,open,id,distance>.01?dx:1,distance>.01?dz:0,rule.smash??0,time)
   }
  }
  // Waves roll forward and sweep up whoever and whatever is in their path, once each.
  // A wave breaks when it reaches a house wall (or leaves the house it started in).
  const releaseWave=wave=>{
   for(const target of wave.carried)if(target.waveRide===wave){
    target.waveRide=null
    if(!target.respawnAt){pushed(target,wave.caster,time);target.knockX=wave.ux*14;target.knockZ=wave.uz*14;target.vy=3.6}
   }
  }
  for(let i=waves.length-1;i>=0;i--){
   const wave=waves[i],rule=skills[wave.skill]
   if(time<wave.start)continue
   const step=Math.min(rule.speed*dt,rule.range-wave.rolled)
   wave.x+=wave.ux*step;wave.z+=wave.uz*step;wave.rolled+=step
   if(houseAt(wave.x,wave.z)!==wave.home){releaseWave(wave);waves.splice(i,1);continue}
   for(const target of wave.carried){
    if(target.respawnAt||target.waveRide!==wave||players.get(target.token)!==target){if(target.waveRide===wave)target.waveRide=null;wave.carried.delete(target);continue}
    moveAcross(target,wave.ux*step,wave.uz*step,open)
   }
   const inside=(x,z,reach)=>{
    const dx=x-wave.x,dz=z-wave.z,along=dx*wave.ux+dz*wave.uz,side=dx*wave.uz-dz*wave.ux
    return along>-1.4-reach&&along<.8+reach&&Math.abs(side)<rule.radius+reach
   }
   for(const target of players.values()){
    if(target===wave.caster||target.respawnAt||target.car>=0||target.dodgeEnd>time||Math.abs(target.y-wave.y)>2.4||wave.hit.has(target)||target.waveRide||guarded(target,wave)||guarded(target,wave.caster))continue
    if(!inside(target.x,target.z,playerRadius))continue
    wave.hit.add(target);target.hit++;target.hitWeapon=wave.skill
    hurt(target,rule.damage,wave.caster,false,wave.skill)
    if(target.hp>0&&target.npc!=='dummy'){
     Object.assign(target,{waveRide:wave,sitting:-1,flying:false,knockX:0,knockZ:0,vy:0})
     wave.carried.add(target)
    }
   }
   // Vehicles are swept along too, the light ones further.
   for(const car of activeCars()){
    if(wave.hit.has(car)||!inside(car.x,car.z,specOf(car).w))continue
    wave.hit.add(car)
    const shove=rule.speed*1.4/specOf(car).mass,s=Math.sin(car.yaw),c=Math.cos(car.yaw),along=(wave.ux*s+wave.uz*c)*shove
    car.speed=(car.speed||0)+along;car.vx=(car.vx||0)+wave.ux*shove-s*along;car.vz=(car.vz||0)+wave.uz*shove-c*along
    car.spin=(car.spin||0)+(car.id%2?.6:-.6);crashed(car,shove*1.5)
   }
   for(const [id] of propsNear(knocked,wave.x,wave.z,rule.radius+.6))
    if(props[id].house===wave.home)knockProp(knocked,open,id,wave.ux,wave.uz,rule.smash??0,time)
   if(wave.rolled>=rule.range){releaseWave(wave);waves.splice(i,1)}
  }
  for(const attacker of players.values())while(attacker.punchAt&&time>=attacker.punchAt&&!attacker.respawnAt){
   const w=weapons[attacker.punchWeapon]||weapons.fist,side=Math.min(attacker.combo,w.damage.length-1)
   const flurry=attacker.punchWeapon==='katana'&&side===2
   const baseball=attacker.punchWeapon==='baseball_bat',charged=baseball&&attacker.combo===3
   const spin=attacker.punchWeapon==='hammer'&&attacker.combo===3
   const toy=attacker.punchWeapon==='toy_hammer',level=attacker.stars?.[attacker.punchWeapon]??0
   const chargePower=charged?attacker.baseballSwingPower:0
   const beat=flurry?katanaFlurry[attacker.punchStage]:undefined
   const next=flurry?katanaFlurry[attacker.punchStage+1]:undefined
   attacker.punchAt=next?attacker.punchAt+next.at-beat.at:0
   if(next)attacker.punchStage++
   tricks.hitBag(attacker,time,rangeFor(attacker.punchWeapon,side),spin?-1:arcFor(attacker.punchWeapon,side))
   for(const target of players.values()) {
    if(target===attacker || target.respawnAt || target.dodgeEnd>time || !canReach(attacker,target) || guarded(target,attacker))continue
    const dx=target.x-attacker.x,dz=target.z-attacker.z,dist=Math.hypot(dx,dz)
    if(dist>rangeFor(attacker.punchWeapon,side) || (!spin&&dist>.01 && (Math.sin(attacker.yaw)*dx+Math.cos(attacker.yaw)*dz)/dist<arcFor(attacker.punchWeapon,side)))continue
    target.hit++
    attacker.landed++
    target.hitWeapon=attacker.punchWeapon
    let damage=beat?.damage??w.damage[side]
    if(charged)damage=Math.round(14+28*chargePower)
    if(spin)damage=12
    if(level>=3&&flurry&&!next)damage=13
    if(level>=3&&attacker.punchWeapon==='baton'&&side===2)damage=26
    if(attacker.punchWeapon==='pickaxe')damage+=2*level
    if(level>=2&&attacker.punchWeapon==='pan')damage=29
    hurt(target,attacker.giantUntil>time?Math.round(damage*1.2):damage,attacker,false,attacker.punchWeapon)
    let knock=charged?22+36*chargePower:w.knock[side]
    if(spin)knock=3
    if(toy&&level>=2)knock=attacker.combo===2?52+38*attacker.baseballSwingPower:52
    if(level>=3&&attacker.punchWeapon==='baton'&&side===2)knock=30
    if(level>=3&&attacker.punchWeapon==='pan')knock=24
    if(charged&&chargePower>.55)target.vy=Math.max(target.vy,2+4*chargePower)
    const ux=dist>.01?dx/dist:Math.sin(attacker.yaw),uz=dist>.01?dz/dist:Math.cos(attacker.yaw)
    if(knock){pushed(target,attacker,time);target.knockX=ux*knock;target.knockZ=uz*knock}
    if(attacker.punchWeapon==='katana'){
     const look=target.appearance
     const color=target.npc==='dummy'?0xcba976:target.npc==='citizen'?0x9fc4d8:characters[look.animal].colors[look.color].fur
     bladeHits.push({id:++effectId,x:target.x-ux*.3,y:target.y+(target.npc==='dummy'?1.24:.85),z:target.z-uz*.3,
      yaw:Math.atan2(ux,uz),stab:flurry,color,until:time+270})
     if(bladeHits.length>96)bladeHits.shift()
    }
   }
   // Scenery in the swing (same room of the same house) is shoved the way it was hit.
   if(w.smash>0&&!next){
    const fx=Math.sin(attacker.yaw),fz=Math.cos(attacker.yaw),home=houseAt(attacker.x,attacker.z)
    for(const [id,distance,dx,dz] of propsNear(knocked,attacker.x,attacker.z,rangeFor(attacker.punchWeapon,side))){
     if(props[id].house!==home)continue
     if(distance>.01&&(fx*dx+fz*dz)/distance<arcFor(attacker.punchWeapon,side))continue
     const ax=distance>.01?dx/distance:fx,az=distance>.01?dz/distance:fz
     if(knockProp(knocked,open,id,ax+fx,az+fz,w.smash,time))attacker.landed++
    }
   }
  }
 }
 // _place is a test hook for putting a player somewhere without walking there.
 // An account upgraded a weapon: every duck of that account uses the longer combo from now on.
 function setStars(uid,weapon,stars){for(const p of players.values())if(p.uid===uid){p.stars[weapon]=stars;if(weapon==='fist')checkTitles(p)}}
 // The admin program changed an account: every duck of that account gets the new bag at once.
 // A weapon no longer owned is swapped for fists; gear no longer owned comes off.
 // A member's nickname changed (chosen for the first time, or by an admin): the duck's name follows.
 function rename(uid,name){for(const p of players.values())if(p.uid===uid&&!p.npc)p.name=name}
 // 관리자 프로그램의 계정 삭제: that account's duck leaves the plaza at once (not saved: the account is gone).
 function removeAccount(uid){
  let out=0
  for(const [token,p] of players)if(p.uid===uid&&!p.npc){players.delete(token);closeDialog(p);out++}
  return out
 }
 function refreshAccount(uid,{gold,stars,skills,gear}={}){
  for(const p of players.values()){
   if(p.uid!==uid)continue
   if(gold!==undefined)p.gold=String(gold)
   if(stars){
    p.owned=new Set(Object.keys(stars).filter(w=>Object.hasOwn(weapons,w)));p.owned.add('fist')
    p.stars={fist:0,hammer:0,katana:0,...stars}
    if(!p.owned.has(p.weapon)){p.weapon='fist';p.savedWeapon='fist'}
   }
   if(skills)p.skills=new Set(skills)
   if(stars||skills)checkTitles(p)
   if(gear){
    p.gear=new Set(gear)
    if(p.portals&&!p.gear.has('portal'))toys.clearPortals(p)
    if(p.tool&&!p.gear.has(p.tool))p.tool=''
    setApparel(p,p.clothing)
   }
   p.grants++
  }
 }
 const chief=clerks.find(clerk=>clerk.id==='chief')
 function canVisitChief(token,uid){
  const p=players.get(token)
  return !!p&&p.uid===uid&&now()-p.seen<=linger&&alive(p)&&p.car<0&&p.bus<0&&p.sitting<0&&
   !p.flying&&!p.ridingLift&&nearClerk(p,chief)
 }
 function receiveChiefGift(uid,item){
  for(const p of players.values())if(p.uid===uid&&!p.gear.has(item)){p.gear.add(item);p.grants++}
 }
 // Accounts with a duck in the plaza right now (for the admin program's "접속 중").
 const online=()=>new Set([...players.values()].filter(p=>p.uid&&now()-p.seen<=linger).map(p=>p.uid))
 for(let i=0;i<citizens;i++){const [x,z]=botSpawn(i);addNpc('citizen','시민봇',x,z)}
 if(grandmaNpc)addNpc('grandma',grandma.name,grandma.x,grandma.z,grandma.yaw)
 if(bellNpc)addNpc('bell',bellRinger.name,bellRinger.x,bellRinger.z,bellRinger.yaw)
 if(dungeonNpcs)addDungeon()
 if(wildlifeNpcs)addWildlife()
 helpers=assistants?createAssistants({players,cars,open,addNpc,alive,reply,setGold,
  speak:(bot,to,text)=>say(text,{from:bot.name,by:bot.id,to:to.id,bubble:true}),
  hire:(uid,desk,price)=>onHire?onHire(uid,desk):{gold:null,price},
  fire:uid=>onFire?.(uid),
  ownedCar,driveTo,clock,mayDrive,mayTakeSeat,
  carOut,
  seatTaken:(car,seat)=>[...players.values()].some(p=>p.car===car.id&&p.seat===seat&&!p.respawnAt)}):null
 // 택시: three on the 광장 순환도로 (shared/taxi.mjs, game/taxi.mjs).
 if(withTaxis)taxis=createTaxis({players,cars,open,addNpc,placeCar,driveTo,stopAuto,say,reply,notify:notifyTaxiFare,
  follow:(car,route,top)=>{autos.set(car.id,{goal:route.at(-1),route,i:0,loop:true,top});car.auto=null},
  autoOf:car=>autos.get(car.id),
  rifle:(p,time,aim)=>rays.rifle(p,time,aim,'ak47'),vehicleTarget,
  seatTaken:(car,seat)=>[...players.values()].some(p=>p.car===car.id&&p.seat===seat&&!p.respawnAt),
  // Paid from the account's gold, as much as it has (guests ride free): done(the amount paid).
  pay:(player,amount,done)=>{
   const have=Math.min(amount,Number(player.gold)||0)
   if(!phoneStore||!player.uid||have<=0)return done(0)
   Promise.resolve(phoneStore.spendGold(player.uid,have)).then(gold=>{if(gold==null)return done(0);setGold(player.uid,gold);done(have)}).catch(()=>done(0))
  }})
 // 버스 노선: a robot-driven bus per line (shared/buses.mjs, game/buses.mjs).
 if(withBuses)buses=createBuses({players,cars,open,addNpc,placeCar,driveTo,stopAuto,say,reply,
  autoOf:car=>autos.get(car.id),
  seatTaken:(car,seat)=>[...players.values()].some(p=>p.car===car.id&&p.seat===seat&&!p.respawnAt),
  pay:(player,amount,done)=>{
   const have=Math.min(amount,Number(player.gold)||0)
   if(!phoneStore||!player.uid||have<=0)return done(0)
   if(phoneStore.busTicket){
    Promise.resolve(phoneStore.busTicket(player.uid)).then(ticket=>{
     if(!ticket)return done(0)
     player.honors.rides=ticket.rides
     setGold(player.uid,ticket.gold);done(ticket.paid)
    }).catch(()=>done(0))
    return
   }
   Promise.resolve(phoneStore.spendGold(player.uid,have)).then(gold=>{if(gold==null)return done(0);setGold(player.uid,gold);done(have)}).catch(()=>done(0))
  }})
 // AI 오리: robot ducks by the 비서봇 desks; E takes one along (admins only for now). Played through input() like a player.
 if(aiDucks)ducks=createDucks({players,cars,open,addNpc,input,say,reply,findPlayer,store:duckStore,brain:duckBrain,clock,dailyUsd:duckDailyUsd,mayDrive,mayTakeSeat,driveTo,boardOf:boardView,rides:()=>playground,
  seatTaken:(car,seat)=>[...players.values()].some(p=>p.car===car.id&&p.seat===seat&&!p.respawnAt),
  // Following behind the owner's 비서봇 when it walks with them (a line, not a heap).
  leaderOf:owner=>{const bot=helpers?.botOf(owner);return bot&&bot.order==='follow'&&!bot.fetching&&!bot.mind.chase?bot:null}})
 return {flushPlaces,join,input,frame,view:token=>{const p=players.get(token);return p?snapshot(p,now()):null},linger,tick,setStars,refreshAccount,rename,removeAccount,online,canJoin,setLock,isLocked:()=>lockedAccounts!==null,setWhitelist,leave:token=>{const p=players.get(token);if(p)depart(p)},capacity,
  setNpcs,setGacha,gachaList:()=>gacha,setDealer,dealerList:()=>dealer,setShopGoods,shopGoodsList:()=>shopGoods,setHomes,homesList:()=>[...homeStates.values()],setParking,parkingList:()=>[...parked.values()],canVisitChief,receiveChiefGift,
  // 비서봇: owners from the database (on start) and the hire price (admin program).
  loadAssistants:list=>helpers?.load(list),
  setAssistantPrice:n=>helpers?.setPrice(n),
  // Where a duck in the plaza is right now (the admin program's "위치 가져오기"), by name.
  // The NPCs the game itself plays (not made in the admin program), for the NPC 탭's list.
  moveFixedNpc(position){
   if(!validNpcPosition(position))return false
   const {kind,x,z,baseX,baseZ}=position,base=fixedNpcAt(kind)
   if(base.x!==baseX||base.z!==baseZ)return false
   const npc=[...players.values()].find(p=>p.npc===kind)
   if(!npc)return false
   Object.assign(npc,{x,z,y:0,spawnAt:[x,z],vy:0,knockX:0,knockZ:0,moveX:0,moveZ:0,moving:false})
   return true
  },
  builtInNpcs:()=>[...players.values()].filter(p=>p.npc&&p.npc!=='custom'&&p.npc!=='decoy').map(p=>({name:p.name,kind:p.npc,...(fixedNpcIds.includes(p.npc)?{x:p.spawnAt[0],z:p.spawnAt[1]}:{x:+p.x.toFixed(1),z:+p.z.toFixed(1)})})),
  where:name=>{const p=findPlayer(name,null);return p&&!p.npc?{name:p.name,x:+p.x.toFixed(1),z:+p.z.toFixed(1),yaw:Math.round(p.yaw*180/Math.PI)}:null},
  // _hurt: a test hook for one hit from a player (falls like any knock-out).
  _hurt:(id,damage,byToken)=>{const t=[...players.values()].find(p=>p.id===id);if(!t||t.respawnAt)return;hurt(t,damage,players.get(byToken));t.hit++},
  _place:(token,x,z,y)=>{const p=players.get(token);if(!p)return;Object.assign(p,{x,z},y===undefined?{}:{y,vy:0})
   // Standing in a bus: the place inside it is kept in bus coordinates.
   if(p.bus>=0&&cars[p.bus]){const at=worldToBus(cars[p.bus],x,z);Object.assign(p,{busSide:at.side,busAlong:at.along,busX:x,busZ:z})}},
  // _find: a duck's live state by id (tests poke at health and knockback).
  _find:id=>[...players.values()].find(p=>p.id===id),
  // _car: a vehicle's live state by id.
  _car:id=>cars[id]}
}
