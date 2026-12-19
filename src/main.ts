/// <reference types="vite/client" />
import {blocked} from './ui/Blocklist'
import {Cars} from './world/Cars'
import {specOf,seatLabel,hasHorn,canBeam,driveCar,bumpVehicles,pushFromCars,vehicleName,isAquatic,isTube,aquaticY,surfCraft,isBus,busWalk,busSeatNear,atBusDoorInside,atBusDoorOutside,hasCabin,camperTarget,camperRestSeat,camperBedSeat,canEnterCamper,selfDriving,ownedCars,type OwnedCarId} from '../server/shared/cars.mjs'
import {parkWave,parkSurfStep,wavePeriod,parkCurrent,waveDistance,onDiveDeck,onDiveBoard,onLadder,diveLaunch,diveDrift,rideStartAt,rideAt,waterRides,raftStart,foodNames,foodStalls} from '../server/shared/waterpark.mjs'
import {wrapSwing,swingAirDrag} from '../server/shared/playground-motion.mjs'
/// <reference types="vite/client" />
import * as T from 'three'
import {canReachOutdoorParking,chooseInteraction,chooseVehicle,seats,turnCarousel,carouselSpeed,campfires,moveRides,rideStates,aimCannons,seatIndexForSnapshot} from '../server/shared/plaza-interactions.mjs'
import {fireNear,snackPop,roastName} from '../server/shared/marshmallow.mjs'
import {FountainCoins} from './weapons/FountainCoins'
import {RepulsorFx} from './weapons/RepulsorFx'
import {repulsor} from '../server/shared/repulsor.mjs'
import {RifleFx} from './weapons/RifleFx'
import {BowFx} from './weapons/BowFx'
import {BladeImpactFx} from './weapons/BladeImpactFx'
import {flightStep,flightTap,fallFromFlight,flightGrounded,canToggleFlight,flightMode,flightProfiles,flightClear,bambooCapacity} from '../server/shared/flight.mjs'
import {rollStep,paintStep} from '../server/shared/equipment.mjs'
import {EquipmentFx} from './weapons/EquipmentFx'
import {GadgetFx} from './weapons/GadgetFx'
import {RewindSilhouette} from './weapons/RewindSilhouette'
import {MansionControls} from './ui/MansionControls'
import {Phone} from './ui/Phone'
import {PhotoCamera} from './ui/PhotoCamera'
import {savePhoto} from './ui/PhotoAlbum'
import {parkingFloor,basement as apartmentBase} from '../server/shared/residential.mjs'
import {sectorAt} from '../server/shared/apartments.mjs'
import {estates,estateAt,nearGarageDesk,mansionDoors,carGround,inMansionGarage,mansion,mansionFixtures,mansionBookcaseDoor,mansionMusic,mansionLift} from '../server/shared/mansion.mjs'
import {apartmentLifts,apartmentOfSite} from '../server/shared/apartments.mjs'
import {atObservatoryDeck,canSelectObservatoryFloor,observatoryScopeAt,type ObservatoryScope} from '../server/shared/observatory.mjs'
import {nearCabinPanel} from '../server/shared/lift-cabin.mjs'
import {ArrowFx} from './weapons/ArrowFx'
import {arrowRange} from '../server/shared/arrow.mjs'
import './style.css'
import {FittingRoom} from './ui/FittingRoom'
import {mountPlazaUI} from './ui/Lobby'
import {World} from './world/World'
import {cannonView} from './world/WaterPark'
import {Camera} from './core/Camera'
import {connectAppInstall,connectFullscreenInput} from './core/FullscreenInput'
import {guardTouchScroll} from './core/TouchGuard'
import {Input} from './core/Input'
import {Player} from './character/Player'
import {NpcAvatar,DummyModel,BotModel} from './character/NpcModels'
import {SlimeModel,GolemModel} from './character/MonsterModels'
import {WildcatModel} from './character/WildcatModel'
import {TaxiMeter} from './ui/TaxiMeter'
import {mine,veins,veinCapacity,mineLimit,oreValue,nearSmith,ores,digTime} from '../server/shared/mining.mjs'
import {buildMine} from './world/Mine'
import {MapView} from './world/MapView'
import {PlazaNetwork,type PlayerSnapshot} from './net/Network'
import {connectNetNotice,connectNetDebug} from './ui/NetStatus'
import {ImpactAudio} from './core/ImpactAudio'
import {Hotbar} from './ui/Hotbar'
import {Inventory} from './ui/Inventory'
import {SkillBag} from './ui/SkillBag'
import {QuestLog} from './ui/QuestLog'
import {AssistantMenu} from './ui/AssistantMenu'
import {DuckMenu} from './ui/DuckMenu'
import {TrickFx} from './weapons/TrickFx'
import {SkillLoadout} from './skills/loadout'
import {LightningFx} from './skills/LightningFx'
import {WaveFx} from './skills/WaveFx'
import {FireworkFx} from './skills/FireworkFx'
import {SpellFx,IceBlocks} from './skills/SpellFx'
import {StealthFx} from './skills/StealthFx'
import {AskBox,CocoaAsk} from './ui/CocoaAsk'
import {HideShop} from './ui/HideShop'
import {hideTrader} from '../server/shared/jungle.mjs'
import {HalliGalliWindow} from './ui/HalliGalli'
import {YachtWindow} from './ui/Yacht'
import {cafeTables,gameNames} from '../server/shared/boardgames.mjs'
import {kettle,donation} from '../server/shared/charity.mjs'
import {TalkDialog} from './ui/TalkDialog'
import {CenterDesk} from './ui/CenterDesk'
import {center,clerks,clerkReach} from '../server/shared/center.mjs'
import {dealerBot,nearDealer,inDealerShop} from '../server/shared/dealer.mjs'
import {insideBuilding,storey} from '../server/shared/buildings.mjs'
import {Drops} from './world/Drops'
import {keepsHeld} from '../server/shared/cocoa.mjs'
import {Chat} from './ui/Chat'
import {FriendChat} from './ui/FriendChat'
import {EmoteWheel} from './ui/EmoteWheel'
import {emoteOf} from '../server/shared/emotes.mjs'
import {ShopWindow} from './ui/ShopWindow'
import {DayNight} from './world/DayNight'
import {timeOfDay,dayLength} from '../server/shared/daytime.mjs'
import {counterNear,canUseGacha,shops,shopKinds} from '../server/shared/shops.mjs'
import {JarvisHud,type HudLook} from './ui/JarvisHud'
import {castTarget,skills as skillRules} from '../server/shared/skills.mjs'
import {Arsenal} from './weapons/arsenal'
import {treeHouses,bounceAt,bouncePadTop,mudAt,springAt,riverFlow,windField,inCircle,onPath,pathBoost} from '../server/shared/terrain.mjs'
import {walkSpeed,footTrust,runSpeed,swimSprint,dodgeTime,dodgeSpeed,dodgeCooldown,jumpSpeed,clearAt,duckScale,maxHealth,walkTerrain,props,moveAcross,swimmingAt,groundAt,waterDepth,blinkSpot,firstMansionDoor} from '../server/shared/world.mjs'
import {winterWeather} from '../server/shared/winter.mjs'
import {lightBudget} from './core/LightBudget'
import {prepareShaders} from './core/SteadyLights'
import {PlazaMusic} from './core/PlazaMusic'
import {renderCulled,addMover,warmCells,onWarm,warmRush,warmedNear} from './world/cull'
import {loadingProgress,loadingDone,nextPaint} from './ui/Loading'
import {behindCutWall} from './world/Ghost'
import type {FloorMarker} from './world/CutawayActors'
import {hasJetSet,jetSet} from '../server/shared/apparel.mjs'
import {villaFixtures} from '../server/shared/villas.mjs'
import {halls,nearHallKeeper,parkingSpots,homeLabel,homeKinds,homeKindOf,homeShortName,homeSpot} from '../server/shared/realty.mjs'
import {homeOfHouse} from '../server/shared/homes.mjs'
import {swampPace} from '../server/shared/swamps.mjs'
import {weapons,isHammer,isGun,isCompactGun,toolGun,magazine,holdMelee,gunSlow,startAttack,comboHits,rifleMuzzle,bow,bowDraw,type WeaponName} from '../server/shared/weapons.mjs'

const canvas=document.querySelector<HTMLCanvasElement>('#game')!
// Built-in laptop graphics (and phones) get no MSAA smoothing: it is a big share of their work.
const builtInGpu=(()=>{
 try{
  const gl=document.createElement('canvas').getContext('webgl2')??document.createElement('canvas').getContext('webgl')
  const info=gl?.getExtension('WEBGL_debug_renderer_info')
  const gpu=gl&&info?String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)):''
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  return /intel|iris|uhd|hd graphics|radeon\(tm\)( r\d)? graphics|radeon graphics|vega \d+ graphics|mali|adreno|powervr|swiftshader|llvmpipe/i.test(gpu)
 }catch{return false}
})()
const qualityKey='plaza-quality-v2',qualityModeKey='plaza-quality-mode-v2',highestQuality=4
function savedQualityValue(key:string,legacyKey:string,fallback:string){
 const current=localStorage.getItem(key)
 if(current!==null)return current
 const legacy=localStorage.getItem(legacyKey)
 return legacy!==null&&/^[0-4]$/.test(legacy)?String(highestQuality-Number(legacy)):fallback
}
const savedQualityMode=savedQualityValue(qualityModeKey,'plaza-quality-mode','auto')
let qualityMode=/^[0-4]$/.test(savedQualityMode)?savedQualityMode:'auto'
function startingQuality(){
 let start=builtInGpu?2:(navigator.hardwareConcurrency??8)<=4?3:highestQuality
 if(matchMedia('(pointer: coarse)').matches)start=Math.min(start,2)
 const saved=savedQualityValue(qualityKey,'plaza-quality',String(highestQuality))
 return /^[0-4]$/.test(saved)?Math.min(start,Number(saved)):start
}
const initialQuality=qualityMode==='auto'?startingQuality():Number(qualityMode)
const renderer=new T.WebGLRenderer({canvas,antialias:!builtInGpu&&initialQuality>=2&&!matchMedia('(pointer: coarse)').matches,powerPreference:'high-performance'})
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
renderer.shadowMap.autoUpdate=false
// Dev builds expose the renderer for checking draw calls (renderer.info.render.calls).
// (Dev builds expose the renderer and friends at the end of this file, once the map is loaded.)
const scene=new T.Scene()
const garageClip=[new T.Plane(new T.Vector3(0,-1,0),-.08)]
const garageBackdrop=new T.Color(0x202930)
const trickFx=new TrickFx(scene,({x,z,tx,tz})=>{
 world.hitBag(x,z,tx,tz)
 if(nearTo(tx,tz,13)>0)audio.boing()
})
scene.background=new T.Color(0x84c6ef)
// Fog in the sky's own colour (the same Color, so day and night carry it along): only the 3D view
// uses it (see qualitySteps sight); the top view keeps it far beyond what it shows.
const haze=new T.Fog(scene.background,1e4,2e4);scene.fog=haze
const hemi=new T.HemisphereLight(0xfff5dd,0xb0bc93,2.05);scene.add(hemi)
const sun=new T.DirectionalLight(0xffe4bd,2.25)
const sunOffset=new T.Vector3(-36,72,27)
sun.position.copy(sunOffset)
sun.castShadow=true
// Keep the cached shadow map centred on the visible area when it is refreshed.
Object.assign(sun.shadow.camera,{left:-19,right:19,top:19,bottom:-19,near:1,far:220})
sun.shadow.camera.updateProjectionMatrix()
const shadowSize=2048
sun.shadow.mapSize.set(shadowSize,shadowSize)
let shadowReach=19
let nextShadowFrame=0
sun.shadow.normalBias=.041
scene.add(sun,sun.target)
const fountainCoins=new FountainCoins(scene)
const cars=new Cars(scene,(x,z,power,own)=>{const p=player.root.position,d=Math.hypot(x-p.x,z-p.z);if(d>30)return;audio.crash(power,own?1:1-d/30);if(own)hitstop=Math.max(hitstop,Math.min(.12,power/150));shake=Math.max(shake,own?Math.min(.75,.15+power/30):d<6?.2:0)})
const player=new Player(),camera=new Camera()
// The map is built a district at a time behind the loading screen (Loading.ts): everything below
// waits for it (top-level await), and the screen moves on between districts.
const world=new World(scene)
// The 잠수 카펫's places (their seat ids), for the blankets.
const napSeats=seats.flatMap((s,id)=>s.nap?[id]:[])
// Frames behind the loading screen are slow on purpose (warming): the automatic quality ignores them.
let loaded=false
await world.build(async(done,label)=>{loadingProgress(done*.8,label);await nextPaint()})
// A knocked tree or piece of furniture nearby goes "뻑", and thumps when it lands.
const nearProp=(id:number)=>{const p=player.root.position,prop=props[id];return 1-Math.hypot(prop.x-p.x,prop.z-p.z)/26}
world.setupProps(id=>{const near=nearProp(id);if(near>0)audio.thud(props[id].kind==='tree',near)},
 id=>{const near=nearProp(id);if(near>0){audio.land(props[id].kind==='tree',near);if(props[id].kind==='tree'&&near>.75)shake=Math.max(shake,.18)}})
canvas.addEventListener('wheel',e=>{e.preventDefault();camera.zoomBy(e.deltaY)},{passive:false})
const map=new MapView(),network=new PlazaNetwork()
connectNetNotice(network);connectNetDebug(network)
let mapCaptureQueued=false,mapResolution=0
async function drawMap(){
 const resolution=qualitySteps[quality].map
 try{
  const shot=await world.renderMap(renderer,resolution)
  map.setTopDown(shot.plain,shot.snowy);mapResolution=resolution
 }catch(error){console.warn('지형 지도 렌더링 실패',error)}
 finally{mapCaptureQueued=false}
}
function captureMap(){
 if(mapCaptureQueued||mapResolution===qualitySteps[quality].map)return
 mapCaptureQueued=true
 const run=()=>void drawMap()
 if(window.requestIdleCallback)window.requestIdleCallback(run,{timeout:1800})
 else window.setTimeout(run,40)
}
// The map picture draws the whole map: once every cell is already on the graphics card (warmCells)
// it takes a few milliseconds; before that it froze the game for most of a second. (At most 30 s.)
onWarm(()=>window.setTimeout(captureMap,200))
window.setTimeout(captureMap,30000)
const plazaLock=document.querySelector<HTMLElement>('#plaza-lock')!
const audio=new ImpactAudio()
const music=new PlazaMusic(document.querySelector<HTMLButtonElement>('#music-button')!)
const hornButton=document.querySelector<HTMLButtonElement>('#horn-button')!
let hearHorns=localStorage.getItem('plaza-horns-muted')!=='1'
function showHornSetting(){
 hornButton.textContent=hearHorns?'켜짐':'꺼짐'
 hornButton.setAttribute('aria-pressed',String(hearHorns))
}
showHornSetting()
hornButton.onclick=()=>{
 hearHorns=!hearHorns
 if(!hearHorns)audio.horn(0)
 showHornSetting()
 try{localStorage.setItem('plaza-horns-muted',hearHorns?'0':'1')}catch{/* Keep the live setting. */}
}
player.onClap=()=>audio.clap()
window.addEventListener('pointerdown',e=>{if(e.target===canvas||e.target instanceof Element&&e.target.closest('#touch-controls,#open-phone,#plaza-phone'))audio.unlock()})
window.addEventListener('keydown',e=>{if(!e.repeat&&(['KeyW','KeyA','KeyS','KeyD','Space'].includes(e.code)||e.code.startsWith('Control')||e.code.startsWith('Shift')))audio.unlock()})
window.addEventListener('blur',()=>{audio.horn(0);audio.jetRush(0);audio.piano()})
document.addEventListener('visibilitychange',()=>{if(document.hidden){audio.horn(0);audio.jetRush(0);audio.piano()}else previous=performance.now()})
const prompt=document.querySelector<HTMLElement>('#prompt')!
const usePrompt=document.querySelector<HTMLElement>('#prompt-use')!
const useKey=usePrompt.querySelector('kbd')!
const promptText=usePrompt.querySelector('span')!
const touchScreen=matchMedia('(pointer: coarse)').matches
// Phones and tablets have buttons, not keys: a prompt's key or mouse button is named by the touch
// button that does the same ("좌클릭: 먹기" → "공격: 먹기"); a part whose key has no touch button
// (H 상향등…) is left out.
const touchWords:[RegExp,string][]=[
 [/지도(?:\(M\))?에서 우클릭/g,'지도에서 길게 누르기'],[/좌클릭/g,'공격'],[/우클릭/g,'보조행동'],[/Space로/g,'점프로'],[/Space /g,'점프 '],[/Shift /g,'달리기 '],[/Ctrl로/g,'구르기로'],
 [/(^|\s)E로/g,'$1상호작용으로'],[/(^|\s)F로/g,'$1타기 버튼으로'],[/(^|\s)U로/g,'$1시점 버튼으로'],[/(^|\s)U 끄기/g,'$1시점 버튼으로 끄기'],[/휠:/g,'두 손가락:'],
 [/A\/D 방향/g,'조이스틱 좌우로 방향 조절'],[/W\/S 높이/g,'조이스틱 위아래로 높이 조절'],[/W\/S로/g,'조이스틱 위아래로'],[/A 반시계 \/ D 시계/g,'조이스틱 좌우로 돌리기'],
]
const keyPart=/(^|\s|\()(Space|Shift|Ctrl|Esc|[A-OQ-Z](\/[A-Z])?|좌클릭|우클릭|휠)(로|:|\s|$)/
const keyless=(text:string)=>touchWords.reduce((t,[from,to])=>t.replace(from,to),text).split(' · ').filter(part=>!keyPart.test(part)).join(' · ')
const boardPrompt=document.querySelector<HTMLElement>('#prompt-board')!
const boardText=boardPrompt.querySelector('span')!

let weapon:WeaponName='fist',wanted:WeaponName='fist',snackHeld=false,lastEats=-1,lastSips=-1,lastHeld=false
const attackState={attackReady:0,lastAttackAt:-Infinity,combo:0}
// The weapon in hand: the one picked in the bag, except while holding a 마시멜로 (bare wings then;
// eating it puts the picked one straight back).
function wield(){
 const next=snackHeld?'fist':wanted
 if(next!==weapon){weapon=next;player.setWeapon(next);attackState.combo=0;attackState.lastAttackAt=-Infinity}
}
function equip(next:WeaponName){wanted=next;wield();arsenal.setEquipped(next)}
const equipmentFx=new EquipmentFx(scene),repulsorFx=new RepulsorFx(scene)
const rewindSilhouette=new RewindSilhouette(scene)
// 장난감 도구: sounds and words for what happens (portals, peels, decoys, the magnet, rewinding).
const noToys={portals:[],bananas:[],magnets:[],events:[]}
const gadgetFx=new GadgetFx(scene,event=>{
 const at=event.to??(event.x!==undefined?[event.x,event.y??0,event.z!]:event.path?.[0])
 const near=at?nearTo(at[0],at[2],32):1
 if(event.kind==='shot')audio.portalShot(event.color==='orange',event.who===network.id?1:near)
 else if(event.kind==='fizzle')audio.portalFizzle(event.who===network.id?1:near)
 else if(event.kind==='pass'){audio.portalPass(event.who===network.id?1:near);if(event.who===network.id)shake=Math.max(shake,.12)}
 else if(event.kind==='rewind'){audio.rewind(event.who===network.id?1:near);if(event.who)popText(event.who,'⏪',1.2)}
 else if(event.kind==='decoy')audio.decoyPuff(near)
 else if(event.kind==='poof')audio.decoyPuff(near*.6)
 else if(event.kind==='pop'){audio.decoyPop(near);shake=Math.max(shake,.1*near)}
 else if(event.kind==='blast'){audio.magnetBlast(event.who===network.id?1:near);shake=Math.max(shake,.32*near)}
 else if(event.kind==='slip'){audio.slip(event.who===network.id?1:near);if(event.who)popText(event.who,'미끄덩!',1.3)}
},portal=>audio.portalOpen(nearTo(portal.x,portal.z,30)))
const rifleFx=new RifleFx(scene),bowFx=new BowFx(scene)
// 활: when this duck started drawing (null: not drawing) and when it may draw again.
let bowDrawStart:number|null=null,bowAgainAt=0,baseballAttackSeen=0
const bladeImpactFx=new BladeImpactFx(scene)
const arrowFx=new ArrowFx(scene,at=>audio.arrowWhistle(nearTo(at.x,at.z,36)))
let localFlash=0,localBeam=false
// Firing a gun slows us for a moment (shared/weapons.mjs gunSlow), as the server does.
let gunSlowUntil=0
let ironSound=0
const flight={flying:false,thrust:0,tap:-Infinity,x:0,y:0,z:0,vy:0,bounced:false,bambooCharge:bambooCapacity}
const roller={yaw:0,speed:0,active:false},slip={x:0,z:0,slipX:0,slipZ:0}
const arsenal=new Arsenal()
const hotbar=new Hotbar()
// 오른쪽 메뉴는 한 번에 하나만 연다.
const sideButtons={inventory:document.querySelector<HTMLButtonElement>('#open-inventory')!,skills:document.querySelector<HTMLButtonElement>('#open-skills')!,quests:document.querySelector<HTMLButtonElement>('#open-quests')!}
const inventory=new Inventory(arsenal,equip,open=>{sideButtons.inventory.setAttribute('aria-pressed',String(open));if(open){skills.close();questLog.close(false);phone.close(false)}},clothing=>{player.setClothing(clothing);network.setClothing(clothing)})
const loadout=new SkillLoadout()
let lastFailedCast=-1
// Only once the bag has arrived: syncing against the empty placeholder would wipe the 1/2/3 slots.
arsenal.onChange(()=>{if(arsenal.loaded)loadout.sync(arsenal.skills)})
const skills=new SkillBag(arsenal,loadout,(open:boolean)=>{sideButtons.skills.setAttribute('aria-pressed',String(open));if(open){inventory.close();questLog.close(false);phone.close(false)}})
const questLog=new QuestLog(sideButtons.quests,()=>network.quests,()=>{inventory.close();skills.close();phone.close(false)},{
 drop:id=>network.dropQuest(id),
 mark:quest=>{map.questMark=quest?{x:quest.x,z:quest.z,label:quest.title}:null;questMarkId=quest?.id??null},
 marked:()=>questMarkId,
})
let questMarkId:number|null=null
const ownedCarIds=Object.keys(ownedCars) as OwnedCarId[]
const getOwnedCars=()=>{
 const gear:ReadonlySet<string>=arsenal.gear
 return ownedCarIds.filter(id=>gear.has(id))
}
const mansionControls=new MansionControls(getOwnedCars,action=>network.mansionAction(action))
const phone=new Phone(document.querySelector<HTMLButtonElement>('#open-phone')!,{
 owned:getOwnedCars,send:action=>network.phoneAction(action),view:()=>network.phone,gold:()=>network.gold,
 me:()=>{const me=network.players.find(p=>p.id===network.id);return me?{id:me.id,x:me.x,z:me.z}:null},players:()=>network.players,
 startCamera:()=>photoCamera.show(),
 talk:(uid,name)=>{friendChat.show(uid,name);chat.useFriend()},
 orderDuck:order=>network.orderDuck(order),
 onOpen:()=>{inventory.close();skills.close();questLog.close(false);mansionControls.closePanel();mansionControls.closeGarage();chat.close();photoCamera.close()},
 home:()=>network.home,setGuests:uids=>network.setHomeGuests(uids),sellHome:()=>network.sellHome(),
 ring:()=>audio.ring(),
 dial:()=>audio.dial(),
})
// 휴대폰 카메라: the game without its buttons; a photo is drawn once at the best graphics (and at
// least twice the screen's pixels), then saved in the 갤러리 (PhotoAlbum.ts). The best graphics are
// switched on when the camera opens (that can stall a moment while shaders rebuild), so the shutter
// itself takes the very next frame.
let photoFrames=0,photoRatio=2,photoShot:((blob:Blob|null)=>void)|null=null,photoKeep:number|null=null,photoShutterUntil=0
const photoCamera=new PhotoCamera({
 pan:(dx,dy)=>camera.panScreen(dx,dy),
 zoom:by=>camera.zoomBy(by),
 opened:()=>{camera.phoneView=true;if(photoKeep===null){photoKeep=quality;quality=highestQuality;applyQuality()}},
 closed:()=>{camera.phoneView=false;camera.clearPan();if(photoKeep!==null){quality=photoKeep;photoKeep=null;frameAverage=16;slowFor=0;applyQuality()}},
 gallery:()=>phone.openApp('gallery'),
 // 셀카: the phone goes away (phonePose below) and the duck turns to face the camera.
 // In the 3D view (U) the picture is taken from the phone held out in front (Camera.selfie).
 selfie:on=>{
  emoteWheel.close(false);camera.selfie=on
  if(!on)return
  if(camera.aiming)player.root.rotation.y=camera.yaw
  else{const at=player.root.position,eye=camera.view.position;player.root.rotation.y=Math.atan2(eye.x-at.x,eye.z-at.z)}
 },
 pose:()=>emoteWheel.toggle(),
 shoot:()=>new Promise<boolean>(resolve=>{
  photoShutterUntil=performance.now()+330
  photoRatio=Math.min(3,Math.max(2,devicePixelRatio))
  photoFrames=1
  photoShot=blob=>{
   const {width,height}=renderer.domElement
   resize()
   if(!blob){resolve(false);return}
   savePhoto(blob,width,height).then(()=>resolve(true),()=>resolve(false))
  }
 }),
})
arsenal.onChange(()=>phone.refresh())
// 비서봇 (E next to one): hire it, or give your own one orders.
const duckMenu=new DuckMenu(order=>network.orderDuck(order))
const assistantMenu=new AssistantMenu(order=>network.orderAssistant(order),getOwnedCars,()=>network.gold===null?null:Number(network.gold))
sideButtons.inventory.onclick=()=>inventory.toggle()
document.querySelector('#slot-weapon')!.addEventListener('click',()=>inventory.openCategory('weapon'))
document.querySelector('#slot-tool')!.addEventListener('click',()=>inventory.openCategory('tool'))
sideButtons.skills.onclick=()=>skills.toggle()
// After joining, the server tells us the saved weapon; the bag (stars, copies) comes from the account.
network.onJoin=(next,_,name)=>{equip(next);if(name)document.querySelector('#hud-name')!.textContent=name;void arsenal.load()}
let interaction:'use'|'board'|undefined,castSlot=-1,vehicleSeat:number|undefined,hornUntil=0,highBeam=false,beamTap=false,beamCar=-1
 const seatPanel=document.querySelector<HTMLElement>('#vehicle-seats')!
 let seatPanelKey=''
 const canTakeSeat=(car:PlazaNetwork['cars'][number],seat:number)=>car.frontSeats?.[seat]??true
 function requestSeat(index:number){
  const rider=network.players.find(p=>p.id===network.id)
  if((rider?.car??-1)<0)return false
  if(!map.blocked)vehicleSeat=index
  return true
 }
 function showSeats(car:PlazaNetwork['cars'][number]|undefined,self:PlayerSnapshot|undefined){
  seatPanel.hidden=!car||!self||specOf(car).seatsAt.length<=1
  const occupied=car?network.players.filter(p=>p.car===car.id&&p.hp>0).map(p=>p.seat):[]
  const key=car?JSON.stringify([car.id,self?.seat,occupied,car.frontSeats]):''
  if(key===seatPanelKey)return
  seatPanelKey=key;seatPanel.replaceChildren()
  if(seatPanel.hidden||!car)return
  for(const [index] of specOf(car).seatsAt.entries()){
   const b=document.createElement('button');b.type='button';b.textContent=String(index+1)
   b.title=seatLabel(index,car)+(index<9?' · Ctrl+'+(index+1)+' 또는 Alt+'+(index+1):'')
   b.setAttribute('aria-label',b.title);b.setAttribute('aria-pressed',String(index===self?.seat))
   b.disabled=index!==self?.seat&&(occupied.includes(index)||!canTakeSeat(car,index))
   b.onclick=()=>requestSeat(index);seatPanel.append(b)
  }
 }
// 택시: in the passenger seat a spot picked on the map is asked about first (TaxiMeter).
const taxiMeter=new TaxiMeter(goal=>network.autoDrive(goal),()=>network.phoneAction({do:'payTaxi'}),()=>map.previewDestination(null))
let inTaxi=false
map.onDrive=goal=>{
 if(inTaxi&&goal){map.previewDestination(goal);taxiMeter.confirm(goal)}
 else network.autoDrive(goal)
}
const input=new Input(canvas,{
 map:()=>{phone.close(false);map.toggleMap();captureMap()},help:()=>map.toggleHelp(),beam:()=>{beamTap=true},inventory:()=>inventory.toggle(),skills:()=>skills.toggle(),quests:()=>questLog.toggle(),
 phone:()=>{if(playing&&!pickerOpen&&!chat.isOpen)phone.toggle()},
 escape:()=>{if(photoCamera.open){photoCamera.close();return}if(camera.scoping){leaveTelescope();return}if(phone.open){phone.close(false);return}if(mansionControls.panelOpen){mansionControls.closePanel();return}if(mansionControls.garageOpen){mansionControls.closeGarage();return}if(emoteWheel.isOpen)emoteWheel.close(false);else if(shop.open)shop.close();else if(inventory.open)inventory.close();else if(skills.open)skills.close();else if(questLog.open)questLog.close();else if(assistantMenu.open)assistantMenu.close();else if(duckMenu.open)duckMenu.close();else map.escape()},
 use:board=>{
  if(camera.scoping){if(!board)leaveTelescope();return}
  if(!board){
   const scope=usableTelescope(player.root.position,network.players.find(p=>p.id===network.id))
   if(scope){enterTelescope(scope);return}
  }
  if(network.state==='online'&&network.mansion.lift){
   const at=network.players.find(p=>p.id===network.id)??player.root.position
   if(!board&&byLiftPanel(at)){mansionControls.togglePanel();pauseAim(mansionControls.panelOpen)}
   return
  }
  interaction=board?'board':'use'
 },
 // 1/2/3 cast whatever skill sits in that slot, at the ground under the mouse.
 cast:slot=>{if(mansionControls.panelOpen)mansionControls.selectFloor(slot);else castSlot=slot},seat:requestSeat,
 // Y held: the 감정표현 wheel round the mouse; Y let go: play the one pointed at. ('tap': the touch button.)
 emote:held=>{
  // With the camera up, poses only in 셀카 (the wheel is hidden otherwise).
  if(photoCamera.open&&!photoCamera.selfie){emoteWheel.close(false);return}
  if(held==='tap'){if(playing)emoteWheel.toggle();return}
  if(held&&playing&&!pickerOpen)emoteWheel.open(pointerX,pointerY);else if(!held)emoteWheel.close(true)
 },
 aim:handleViewKey,
 aiming:()=>camera.looking,
 // A finger dragged on the game in the 3D 시점 (phones): turns the view like the mouse.
 look:(dx,dy)=>{if(camera.looking&&!aimPaused)camera.turn(dx,dy)},
 // Two fingers on the game (phones): pinch out to zoom in, as the mouse wheel does.
 zoom:delta=>camera.zoomBy(delta)
})
// U 3D 시점 (see Camera): the mouse is locked and turns the view; the crosshair is the
// screen's middle, so every "under the cursor" check looks through it instead.
const crosshair=document.createElement('div');crosshair.id='crosshair';crosshair.hidden=true;document.body.append(crosshair)
const telescopeHud=document.createElement('section');telescopeHud.id='telescope-hud';telescopeHud.hidden=true
const telescopeLabel=document.createElement('strong'),telescopeHelp=document.createElement('span'),telescopeExit=document.createElement('button')
telescopeHelp.textContent=touchScreen?'드래그로 보기 · 두 손가락으로 확대':'마우스로 보기 · 휠 확대 · E 나가기'
telescopeExit.type='button';telescopeExit.textContent='나가기';telescopeExit.onclick=()=>leaveTelescope()
telescopeHud.append(telescopeLabel,telescopeHelp,telescopeExit);document.body.append(telescopeHud)
const screenMiddle=new T.Vector2()
// Q held (top view): aiming follows how the mouse MOVES, not where the cursor is. The aim starts just
// ahead of the duck when Q goes down and moves with the mouse from there (mouse down: gun down).
// Q aim: the body keeps its facing; the mouse turns the aim within 45° either side of it and tilts it
// up and down (mouse down = aim down), so a flying duck can shoot at the ground below.
const qAim=new T.Vector2(),qDir=new T.Vector3(),qFrom=new T.Vector3(),qPoint=new T.Vector3(),qGround=new T.Vector3(),qMarkAt=new T.Vector3()
let qYaw=0,qPitch=0,qSide=1
const qTurn=.005,qSpread=Math.PI/4,qLow=-1.35,qHigh=.9
const qMark=document.createElement('div');qMark.id='q-aim';qMark.hidden=true;document.body.append(qMark)
const aimPointer=()=>camera.aiming?screenMiddle:lockedFacing!==null?qAim:input.pointer
const pointing=()=>input.hasPointer||camera.aiming||lockedFacing!==null
let aimLocked=false
// The facing kept while Q is held (null: not held).
let lockedFacing:number|null=null
// A window opened in the 3D view (가방, 스킬, 상점…): the view holds still and the cursor comes back;
// closing it locks the pointer again.
let aimPaused=false
let viewingScope:ObservatoryScope|undefined
const byLiftPanel=(at:{x:number;z:number})=>{
 const site=network.mansion.liftSite,apartment=apartmentOfSite(site)
 return site==='observatory'?canSelectObservatoryFloor(at):nearCabinPanel(at,apartment>=0?apartmentLifts[apartment]:estates.find(e=>e.id===site)?.lift??mansionLift)
}
const pointerWindowOpen=(includePhone=true)=>settingsDialog.open||inventory.open||skills.open||shop.open||cocoaAsk.open||donateAsk.open||kettleView.open||centerDesk.open||mansionControls.panelOpen||mansionControls.garageOpen||includePhone&&phone.open||questLog.open
function lockViewPointer(){
 if(!touchScreen&&document.pointerLockElement!==canvas)void (canvas.requestPointerLock() as unknown as Promise<void>|undefined)?.catch?.(()=>{})
}
function syncViewHud(){
 crosshair.hidden=!camera.aiming||aimPaused||camera.scoping
 telescopeHud.hidden=!camera.scoping
 document.body.classList.toggle('aiming-view',camera.aiming)
 document.body.classList.toggle('telescope-view',camera.scoping)
 document.querySelector('#view-button')?.setAttribute('aria-pressed',String(camera.looking))
}
function pauseAim(paused:boolean){
 if(!camera.looking)paused=false
 if(paused===aimPaused){if(paused&&document.pointerLockElement===canvas)document.exitPointerLock();return}
 aimPaused=paused
 syncViewHud()
 if(paused){if(document.pointerLockElement)document.exitPointerLock()}
 else if(camera.looking)lockViewPointer()
}
function toggleAim(on=!camera.aiming){
 if(on&&(!playing||pickerOpen))return
 aimPaused=false
 camera.aiming=on;syncViewHud()
 if(on){camera.yaw=player.root.rotation.y;camera.pitch=-.12;lockViewPointer()}
 else if(document.pointerLockElement)document.exitPointerLock()
}
function handleViewKey(){
 if(mansionControls.panelOpen||mansionControls.garageOpen||phone.open){pauseAim(true);return}
 const self=network.players.find(p=>p.id===network.id)
 if(network.state==='online'&&network.mansion.lift){
  if(byLiftPanel(self??player.root.position)){mansionControls.togglePanel();pauseAim(true)}
  return
 }
 if(camera.scoping){leaveTelescope(false);toggleAim(false);return}
 if(!playing||pickerOpen||aimPaused||pointerWindowOpen()||chat.isOpen)return
 toggleAim()
}
function usableTelescope(at:{x:number;y:number;z:number},self:PlayerSnapshot|undefined){
 if(camera.scoping||photoCamera.open||!playing||pickerOpen||aimPaused||pointerWindowOpen()||chat.isOpen||map.blocked||network.mansion.lift)return
 if(self&&self.hp>0&&(self.car??-1)<0&&(self.bus??-1)<0&&!flight.flying)return observatoryScopeAt(at)
}
function enterTelescope(scope:ObservatoryScope){
 viewingScope=scope;camera.lookThrough(scope);telescopeLabel.textContent=scope.label
 syncViewHud();lockViewPointer()
}
function leaveTelescope(relock=true){
 viewingScope=undefined;camera.closeTelescope();aimPaused=false;syncViewHud()
 if(camera.aiming&&relock)lockViewPointer()
 else if(!camera.aiming&&document.pointerLockElement)document.exitPointerLock()
}
document.addEventListener('pointerlockchange',()=>{
 const locked=document.pointerLockElement===canvas
 if(aimLocked&&!locked&&!aimPaused){
  if(camera.scoping)leaveTelescope(false)
  else if(camera.aiming)toggleAim(false)
 }
 aimLocked=locked
})
// If locking again did not take (closed with Esc, which does not count as a user gesture), a click on the game does it.
canvas.addEventListener('mousedown',()=>{if(camera.looking&&!aimPaused)lockViewPointer()})
document.addEventListener('mousemove',e=>{
 if(camera.looking&&!aimPaused)camera.turn(e.movementX,e.movementY)
 else if(lockedFacing!==null&&!camera.aiming){
  qYaw=T.MathUtils.clamp(qYaw+e.movementX*qTurn*qSide,-qSpread,qSpread)
  qPitch=T.MathUtils.clamp(qPitch-e.movementY*qTurn,qLow,qHigh)
 }
})
let pointerX=innerWidth/2,pointerY=innerHeight/2
window.addEventListener('pointermove',e=>{pointerX=e.clientX;pointerY=e.clientY})
const emoteWheel=new EmoteWheel(id=>{
 if(!playing)return
 audio.unlock()
 player.emote(id);network.emote(id);popEmote(network.id,id)
})
window.addEventListener('blur',()=>emoteWheel.close(false))
// The emoji that floats up over someone's head while their 감정표현 plays.
const pops=new Map<string,{element:HTMLElement;until:number}>()
function popEmote(by:string,id:string|undefined){
 const emote=emoteOf(id);if(emote)popText(by,emote.pop,emote.seconds)
}
function popText(by:string,text:string,seconds:number){
 pops.get(by)?.element.remove()
 const element=document.createElement('div');element.className='emote-pop';element.textContent=text
 labels.append(element);pops.set(by,{element,until:performance.now()+seconds*1000})
}
// Lightning: thunder and shake scale with how close the bolt lands to us.
const fx=new LightningFx(scene,(x,z)=>{
 const pos=player.root.position,near=Math.max(0,1-Math.hypot(x-pos.x,z-pos.z)/26)
 audio.thunder(.25+.75*near);shake=Math.max(shake,.08+.4*near)
})
const jarvis=new JarvisHud()
// The wearer's speed for the 자비스 / AI 안경 readout: how far the duck moved each frame, smoothed.
// A jump of more than 40 m in one frame (portal, respawn) is not counted.
// NPC names show out to 50 m only (in the U view the whole town's names filled the sky).
const speedFrom=new T.Vector3(),aiGlassesRange=150,npcLabelRange=50
let speedNow=0,speedReady=false
const dayNight=new DayNight(scene,hemi,sun)
const clockLabel=document.querySelector<HTMLElement>('#hud-clock')!
let shownClock=''
// The plaza's time of day: the server's clock carried on between snapshots.
const dayTime=(now:number)=>network.state==='online'&&network.dayAt?network.day+(now-network.dayAt)/dayLength:timeOfDay(Date.now())
const fittingRoom=new FittingRoom()
const tryOn=(id:string|null)=>fittingRoom.show(id,player.currentAppearance,inventory.clothing)
// The parking space whose car list is open (the car chosen goes there).
let parkingSpot=-1
// A home on the map, in its size's colour (the 부동산 list and 내 집).
const homeMark=(home:string,label:string)=>{const at=homeSpot(home),kind=homeKindOf(home);return at&&kind?{...at,color:homeKinds[kind].color,label}:null}
const shop=new ShopWindow(good=>network.buy(good),tryOn,id=>network.parkCar(id,parkingSpot),home=>{const mark=homeMark(home,homeShortName(home));if(mark)map.showHome(mark.x,mark.z,mark.color,mark.label)})
const capsuleShop=shops.findIndex(shop=>shop.kind==='gacha')
const cocoaAsk=new CocoaAsk(()=>network.takeCocoa())
const hideShop=new HideShop(want=>network.sellHides(want))
// 구세군 asks for 100G (the yes goes to the server); E at the 자선냄비 shows the totals.
const donateAsk=new AskBox({id:'donate-ask',title:'🔔 구세군',line:'불우이웃을 위해 '+donation+'G를 기부해 주시겠어요? 모인 마음은 어려운 이웃에게 전해져요.',yes:donation+'G 기부하기',no:'다음에'},()=>network.donate())
const kettleView=new AskBox({id:'kettle-view',title:'🔔 자선냄비',line:'',no:'닫기'})
let kettleSeen=0
// 보드게임 카페: the 할리갈리 window while sitting at its table.
const halliGalli=new HalliGalliWindow(()=>network.boardFlip(),()=>network.boardRing(),()=>network.boardStart(),ok=>audio.tableBell(ok),()=>{interaction='use'})
const yachtDice=new YachtWindow(act=>network.boardAct(act),()=>network.boardStart(),()=>audio.diceRoll(),()=>{interaction='use'})
const droppedThings=new Drops(scene)
const labels=document.querySelector<HTMLElement>('#plaza-names')!
// 크레이지 센터: the bots behind the counter are drawn here only (they are not players), so
// nothing can hit, push or freeze them. E across the counter opens the window for each.
const centerDesk=new CenterDesk(()=>network.visitChief(),clerk=>network.clerkQuest(clerk))
const talkDialog=new TalkDialog()
const clerkBots=clerks.map(clerk=>{
 const bot=new BotModel({color:clerk.color,kind:clerk.id});bot.root.position.set(clerk.x,0,clerk.z);bot.root.rotation.y=clerk.yaw;scene.add(bot.root)
 const label=document.createElement('span');label.textContent=clerk.name;label.className='npc-label';label.hidden=true;labels.append(label)
 return {bot,label,clerk}
})
// 자동차 가게: 딜러봇 behind the desk, drawn on each screen only like the center's bots.
const dealerView=(()=>{
 const bot=new BotModel({color:dealerBot.color,kind:'dealer'});bot.root.position.set(dealerBot.x,0,dealerBot.z);bot.root.rotation.y=dealerBot.yaw;scene.add(bot.root)
 const label=document.createElement('span');label.textContent=dealerBot.name;label.className='npc-label';label.hidden=true;labels.append(label)
 return {bot,label}
})()
// 정글 잡화상: a duck in a straw hat behind the stall's counter, drawn on each screen only.
const quarry=buildMine(scene)
const smithLabel=document.createElement('span')
smithLabel.className='npc-label';smithLabel.textContent='곡괭이 상인';smithLabel.hidden=true
const digLabel=document.createElement('span')
digLabel.className='dig-label';digLabel.hidden=true
labels.append(smithLabel,digLabel)
function miningPose(avatar:Player,p?:PlayerSnapshot){
 avatar.miningProgress=p?.miningLeft&&p.miningDuration?Math.max(0,1-p.miningLeft/p.miningDuration):null
 if(avatar.miningProgress!==null){
  const pos=avatar.root.position
  const rock=veins[p?.rock??0]
  avatar.root.rotation.y=Math.atan2(rock.x-pos.x,rock.z-pos.z)
 }
}
const oreLabel=document.createElement('span')
oreLabel.className='npc-label';oreLabel.textContent='광물 매입상';oreLabel.hidden=true;labels.append(oreLabel)
const traderView=hideTrader?(()=>{
 const duck=new Player({animal:'duck',color:2});duck.setClothing({hat:'straw'})
 duck.root.position.set(hideTrader.x-1.05,0,hideTrader.z);duck.root.rotation.y=Math.PI/2;scene.add(duck.root)
 const label=document.createElement('span');label.textContent=hideTrader.name;label.className='npc-label';label.hidden=true;labels.append(label)
 return {duck,label}
})():null
const goldLabel=document.querySelector<HTMLElement>('#hud-gold')!
// 잠수 카펫: how much of today's nap gold is earned, shown while lying on the carpet ("30 / 300 G").
const napMeter=Object.assign(document.createElement('div'),{id:'nap-meter',hidden:true})
napMeter.setAttribute('role','status');document.body.append(napMeter)
let shownNap=''
let shownGold:string|null|undefined
const titledName=(p:PlayerSnapshot)=>(p.title?'['+p.title+'] ':'')+p.name
const selfCarLabel=document.createElement('span');selfCarLabel.hidden=true;labels.append(selfCarLabel)
// Wave: "휘우우욱" as it rises, louder and shakier the closer it is.
const waveFx=new WaveFx(scene,(x,z)=>{
 const pos=player.root.position,near=Math.max(0,1-Math.hypot(x-pos.x,z-pos.z)/30)
 audio.wave(.25+.75*near);shake=Math.max(shake,.05+.2*near)
})
// Firework: a whistle going up, then "팡! 타타닥" — closer is louder.
// The other duck nearest the cursor's line of sight (within about a body width), or ''.
function duckUnderPointer(){
 if(!pointing())return ''
 ray.setFromCamera(aimPointer(),camera.active)
 let best='',bestDistance=1.3*1.3
 for(const [id,remote] of remotes){
  if(!remote.avatar.root.visible)continue
  const at=remote.avatar.root.position,d=ray.ray.distanceSqToPoint(duckChest.set(at.x,at.y+.8,at.z))
  if(d<bestDistance){bestDistance=d;best=id}
 }
 return best
}
const duckChest=new T.Vector3(),labelSpot=new T.Vector3()
// Where a steered 욘두 화살 should go: the ground under the cursor (at your height), a little above it,
// and no further than it can fly from you.
let arrowSteering=false
let lastSlipped=-1
const arrowPlane=new T.Plane(new T.Vector3(0,1,0),0),arrowHit=new T.Vector3()
function arrowSpot(from:T.Vector3):[number,number,number]|null{
 if(!pointing())return null
 ray.setFromCamera(aimPointer(),camera.active)
 arrowPlane.constant=-from.y
 let x:number,z:number
 if(ray.ray.intersectPlane(arrowPlane,arrowHit)){x=arrowHit.x;z=arrowHit.z}
 else{const d=ray.ray.direction;x=from.x+d.x*100;z=from.z+d.z*100}
 const dx=x-from.x,dz=z-from.z,far=Math.hypot(dx,dz),reach=arrowRange-2
 if(far>reach){x=from.x+dx/far*reach;z=from.z+dz/far*reach}
 return [x,from.y+1.3,z]
}
// 포탈건: where the aim (the cursor, or the middle of the screen when aiming) first meets the
// ground or a wall. The server shoots from the chest toward this spot.
const portalStep=new T.Vector3()
function portalAim():[number,number,number]|undefined{
 if(!pointing())return undefined
 ray.setFromCamera(aimPointer(),camera.active)
 const {origin,direction}=ray.ray
 for(let s=.5;s<160;s+=.2){
  portalStep.copy(origin).addScaledVector(direction,s)
  const {x,y,z}=portalStep
  if(y<=groundAt(x,z,y+.25,network.doors)||!flightClear(x,z,y-.6,network.doors))return [+x.toFixed(3),+y.toFixed(3),+z.toFixed(3)]
 }
 return undefined
}
const nearTo=(x:number,z:number,far:number)=>{const pos=player.root.position;return Math.max(0,1-Math.hypot(x-pos.x,z-pos.z)/far)}
const fireworkFx=new FireworkFx(scene,(x,z)=>audio.launch(.3+.7*nearTo(x,z,30)),(x,z)=>{
 const near=nearTo(x,z,30);audio.firework(.3+.7*near);shake=Math.max(shake,.12*near)
})
// 아이스 에이지 ("빡!" and a ring of ice) and 점멸 ("팅" and a golden flash), and the ice blocks.
const spellFx=new SpellFx(scene),iceBlocks=new IceBlocks(scene),stealthFx=new StealthFx()
function castIceAge(x:number,y:number,z:number){spellFx.iceAge(x,y,z);const near=nearTo(x,z,34);audio.iceAge(.3+.7*near);shake=Math.max(shake,.25*near)}
function castBlink(fx:number,fz:number,tx:number,tz:number,y:number){spellFx.blink(fx,fz,tx,tz,y);audio.blink(.3+.7*Math.max(nearTo(fx,fz,26),nearTo(tx,tz,26)))}
// Chat box (left of the minimap). Typing releases held movement keys.
// 친구 대화 (휴대폰 → 친구 → 💬): one friend at a time; the chat box can also talk to that friend.
const friendChat=new FriendChat((uid,text)=>network.say(text,uid),()=>input.reset())
const chat=new Chat((text,to)=>network.say(text,to),()=>input.reset(),{
 party:()=>network.phone?.party?network.phone.party.members.filter(m=>m.id!==network.id).map(m=>m.name):null,
 // A friend only while they are on the plaza (the server refuses the line otherwise).
 friend:()=>{const last=friendChat.last;if(!last)return null;if(last.uid==='aiduck')return network.phone?.duck?last:null;const f=network.phone?.friends?.find(f=>f.uid===last.uid);return f&&!f.online?null:last},
})
// Speech bubbles over whoever said something, for a few seconds (longer for longer lines). Up to
// three stack up, the newest at the bottom right over the head.
const bubbles=new Map<string,{element:HTMLElement;lines:{element:HTMLElement;until:number}[]}>()
network.onChatReset=()=>{
 chat.clear();friendChat.clear()
 for(const bubble of bubbles.values())bubble.element.remove()
 bubbles.clear()
}
network.onChat=messages=>{
 messages=messages.filter(m=>m.system||m.npc||m.by===network.id||!blocked(m.from))
 const elsewhere=new Set(friendChat.add(messages,network.id))
 chat.add(messages.filter(m=>!m.bubbleOnly&&(m.channel!=='friend'||elsewhere.has(m))),network.id)
 for(const m of messages){
  if(m.system||!m.by)continue
  let bubble=bubbles.get(m.by)
  if(!bubble){const element=document.createElement('div');element.className='chat-stack';labels.append(element);bubble={element,lines:[]};bubbles.set(m.by,bubble)}
  const line=document.createElement('div');line.className='chat-bubble'
  line.textContent=m.text.length>60?m.text.slice(0,58)+'…':m.text
  bubble.element.append(line)
  bubble.lines.push({element:line,until:Math.min(m.expiresAt,performance.now()+4500+m.text.length*70)})
  while(bubble.lines.length>3)bubble.lines.shift()!.element.remove()
 }
}
scene.add(player.root);player.root.position.set(0,0,5)

// tally: the damage count under a 허수아비.
type Remote={lodDt?:number;lodTick?:number;avatar:Player|NpcAvatar;held?:boolean;tally?:HTMLElement;label:HTMLElement;floorMarker?:FloorMarker;attack:number;hit:number;dodges:number;jumps:number;bounces:number;casts:number;fire:number;warp:number;slipped:number;emotes:number;eats:number;sips?:number;busSide?:number;busAlong?:number}
const remotes=new Map<string,Remote>()
function removeRemote(id:string,remote:Remote){
 scene.remove(remote.avatar.root);remote.avatar.dispose();remote.label.remove();remote.tally?.remove();remotes.delete(id)
}

// Client-side prediction: the duck moves the moment a key is pressed. Positions are
// remembered per command, and each server reply corrects only the difference between
// where the server put us and where we were when that command was sent.
const history=new Map<number,{x:number;z:number;y:number;flying:boolean;yaw:number;speed:number;vx:number;vz:number}>()
// The car we drive, predicted like our own position: where it is, its heading and speed.
const drive={b1:false,id:-1,kind:'car',x:0,z:0,yaw:0,speed:0,vx:0,vz:0,spin:0,cycle:0,pedaling:false,standing:false,pushCoast:false,backPushing:false,reverseCycle:0,parkSurf:0,course:-1}
let vy=0,swingCarry=0,swingCarryX=0 // our own vertical speed and momentum (z, x) after leaving a swing or the 뺑뺑이
let diving=false,surfing=false
// 크레이지 베이's giant slide: how far down the tube this duck is (-1 = not on it).
let sliding=-1,slideRide=0
// What the prompt says about the cup or food in hand (food is eaten in bites, not sips).
const heldTreatText=(self?:{cocoa?:number;treat?:string})=>self?.treat&&self.treat!=='cocoa'
 ?foodNames[self.treat as keyof typeof foodNames]+' · 좌클릭: 먹기'
 :'코코아 '+(self?.cocoa===1?'반 잔':'한 잔')+' · 좌클릭: 마시기'
const treatIcon=(kind?:string)=>kind==='burger'?'🍔':kind==='chicken'?'🍗':kind==='churros'?'🥖':'☕'
// How fast we moved between the last frames: an input sent between frames is remembered at the
// spot we will have reached by then (walking on at that speed), as the server moves us that way.
const lastFrames={x:0,z:0,at:0,vx:0,vz:0}
function noteFrame(x:number,z:number,at:number){
 const dt=(at-lastFrames.at)/1000
 if(dt>0&&dt<=footTrust/1000){lastFrames.vx=(x-lastFrames.x)/dt;lastFrames.vz=(z-lastFrames.z)/dt}else{lastFrames.vx=0;lastFrames.vz=0}
 lastFrames.x=x;lastFrames.z=z;lastFrames.at=at
}
network.onSend=sequence=>{
 const ahead=drive.id<0?Math.min(footTrust,Math.max(0,performance.now()-previous))/1000:0
 const speed=Math.hypot(lastFrames.vx,lastFrames.vz),fast=speed>runSpeed*3?0:1
 history.set(sequence,{x:player.root.position.x+lastFrames.vx*ahead*fast,z:player.root.position.z+lastFrames.vz*ahead*fast,y:player.root.position.y,flying:flight.flying,yaw:drive.yaw,speed:drive.speed,vx:drive.vx,vz:drive.vz})
 history.delete(sequence-80)
}
let seenVersion=0
let shownName=''
// Drawing offset (x, z, and yaw in y) of our own car that fades out, so server corrections glide instead of jump.
const driveEase=new T.Vector3(),drawnCar=new T.Vector3()
const walkEase=new T.Vector3(),drawnPlayer=new T.Vector3()
const cameraFocus=new T.Vector3()
// Standing inside a bus: where we are in its own frame (we walk here; the server checks the same steps).
const busSpot={side:0,along:0}
let busId=-1
const busSeatName=(seat:number)=>seat===0?'운전석':(seat+1)+'번 좌석'
function reconcile(self:PlayerSnapshot){
 const pos=player.root.position,sent=history.get(self.ack)
 if(!sent){
  if(drive.id<0)walkEase.set(walkEase.x+pos.x-self.x,walkEase.y,walkEase.z+pos.z-self.z).clampLength(0,1.8)
  pos.x=self.x;pos.z=self.z
  return
 }
 const ex=self.x-sent.x,ez=self.z-sent.z,error=Math.hypot(ex,ez)
 if(error<.02&&drive.id<0)return
 const k=error>3?1:error>.8?.6:.35
 const cx=ex*k,cz=ez*k
 pos.x+=cx;pos.z+=cz
 // Driving: heading and speed are corrected the same way as the position.
 const car=drive.id>=0?network.cars.find(c=>c.id===drive.id):undefined
 let cy=0,cs=0,cvx=0,cvz=0
 if(car){
  cy=Math.atan2(Math.sin(car.yaw-sent.yaw),Math.cos(car.yaw-sent.yaw))*k;cs=((car.speed??0)-sent.speed)*k
  cvx=((car.vx??0)-sent.vx)*k;cvz=((car.vz??0)-sent.vz)*k
  drive.yaw+=cy;drive.speed+=cs;drive.vx+=cvx;drive.vz+=cvz;drive.x=pos.x;drive.z=pos.z
  // The car we drive takes the correction at once, but is drawn easing into it (see driveEase).
  if(error<=3){driveEase.x-=cx;driveEase.z-=cz;driveEase.y-=cy}
 }else walkEase.set(walkEase.x-cx,walkEase.y,walkEase.z-cz).clampLength(0,1.8)
 // A correction can put us where the server stood on a bench while we were on the ground.
 if(!clearAt(pos.x,pos.z,network.doors,pos.y)){pos.y=self.y;vy=0}
 for(const [sequence,entry] of history){
  if(sequence<=self.ack)history.delete(sequence)
  else{entry.x+=cx;entry.z+=cz;entry.yaw+=cy;entry.speed+=cs;entry.vx+=cvx;entry.vz+=cvz}
 }
}

let wasSwept=false,wasInLift=false
let waveInEarshot=false,waveWarned=false
// Portal: were we waiting in one last frame, and are we on our way through one.
let playing=false,onlineId='',lastHit=0,lastLanded=0,lastHp=maxHealth,lastWarp=0,lastGrants=0
// hitstop: a split second where our own swing freezes on impact, so a hit lands with a "퍽".
let cooldown=0,dodgeLeft=0,shake=0,queuedAttack=0,hitstop=0
const dodgeDirection=new T.Vector3()
let pickerOpen=false
mountPlazaUI(appearance=>{
  player.setAppearance(appearance);player.setClothing(inventory.clothing);network.setClothing(inventory.clothing)
  document.querySelector('#hud-name')!.textContent='게스트'
  playing=true;input.setActive(true);map.setPlaying(true);chat.setActive(true);music.start()
  player.root.position.set(0,0,5);player.root.rotation.y=.6
  network.start(appearance)
 },appearance=>{
  player.setAppearance(appearance);network.setAppearance(appearance)
 },open=>{
  pickerOpen=open;input.setActive(!open);chat.close()
  if(open){inventory.close();skills.close();map.escape();audio.horn(0)}
 },()=>inventory.clothing)
window.addEventListener('pagehide',()=>network.close())
window.addEventListener('pageshow',event=>{if(event.persisted&&playing)network.start()})

const ray=new T.Raycaster(),ground=new T.Plane(new T.Vector3(0,1,0),0),aim=new T.Vector3()
const rayTarget=new T.Vector3(),remoteRayTarget=new T.Vector3()
function repulsorDirection(id:string){
 const beam=network.repulsors.beams.find(ray=>ray.by===id)
 if(beam)return remoteRayTarget.set(beam.tx,beam.ty??beam.y,beam.tz)
 const bolt=network.repulsors.bolts.find(ray=>ray.by===id)
 if(bolt)return remoteRayTarget.set(bolt.x+bolt.ux*8,bolt.y+(bolt.uy??0)*8,bolt.z+bolt.uz*8)
}
const right=new T.Vector3(),up=new T.Vector3(),motion=new T.Vector3(),projected=new T.Vector3()
// Slow computers (laptops): when frames stay slow (under ~42 fps) for 1.5 s, step down: fewer
// pixels, a smaller and harder-edged shadow map, fewer street-lamp lights, and last of all no
// shadows. It only steps down within a visit. The step reached is remembered, so the next visit
// starts there, and laptops with built-in graphics (Intel, AMD APU) start at step 2 anyway.
// sight: how far the 3D view (U) draws, in m; past it the map fades into the sky colour and the
// scenery cells there are not drawn at all (the top view only ever shows the ground nearby).
// shadowInterval: ms between shadow redraws; 0 is every frame. Any gap makes the shadows of
// moving things (the duck, cars) judder behind them, so only step 2 keeps a short one.
const qualitySteps=[
 {ratio:.7,shadow:512,shadowInterval:0,soft:false,lamps:0,tree:false,shadows:false,map:1024,sight:110,points:3},
 {ratio:.85,shadow:512,shadowInterval:0,soft:false,lamps:2,tree:false,shadows:false,map:1280,sight:140,points:5},
 {ratio:1,shadow:1024,shadowInterval:33,soft:false,lamps:3,tree:true,shadows:true,map:1536,sight:180,points:6},
 {ratio:1.25,shadow:1536,shadowInterval:0,soft:true,lamps:6,tree:true,shadows:true,map:2048,sight:220,points:9},
 {ratio:1.5,shadow:2048,shadowInterval:0,soft:true,lamps:8,tree:true,shadows:true,map:2688,sight:260,points:12},
]
const settingsDialog=document.querySelector<HTMLDialogElement>('#settings-dialog')!
// Stuck in a wall or on the stairs: the server sets you down on the nearest free spot.
document.querySelector<HTMLButtonElement>('#unstuck-button')!.addEventListener('click',()=>{network.say('/탈출');settingsDialog.close()})
const qualitySelect=document.querySelector<HTMLSelectElement>('#graphics-quality')!
const qualityStatus=document.querySelector<HTMLElement>('#graphics-status')!
let quality=initialQuality,frameAverage=16,slowFor=0
// 프레임 제한: how many pictures a second at most. Screens of 120~165 Hz would otherwise have the
// graphics draw two or three times as often as needed; 30 halves the work again (laptops on
// battery, built-in graphics). 0: as often as the screen shows.
const frameLimitKey='crazy-plaza-frame-limit'
const frameLimitSelect=document.querySelector<HTMLSelectElement>('#frame-limit')!
let frameLimit=(()=>{try{const v=localStorage.getItem(frameLimitKey);return v==='30'||v==='0'?Number(v):60}catch{return 60}})()
frameLimitSelect.value=String(frameLimit)
frameLimitSelect.addEventListener('change',()=>{
 frameLimit=Number(frameLimitSelect.value)||0
 try{localStorage.setItem(frameLimitKey,String(frameLimit))}catch{/* Keep the choice for this visit. */}
 frameAverage=16;slowFor=0
})
let frameClock=0
// Whether to draw this frame (keeps to frameLimit on average, whatever the screen's rate).
function frameDue(now:number){
 if(!frameLimit)return true
 const interval=1000/frameLimit,elapsed=now-frameClock
 if(elapsed<interval-1)return false
 frameClock=elapsed>interval*3?now:frameClock+interval*Math.floor(elapsed/interval)
 return true
}
function adaptQuality(ms:number){
 if(qualityMode!=='auto'||ms<=0||ms>1500||document.hidden)return
 const sample=Math.min(ms,160)
 frameAverage+=(sample-frameAverage)*.12
 // Slow: well under the frame limit (30 a second is slow only below about 26).
 const slow=Math.max(25,frameLimit?1000/frameLimit+5:0)
 slowFor=frameAverage>slow?slowFor+sample:Math.max(0,slowFor-sample*2)
 if(slowFor<(frameAverage>48?640:1280)||quality===0)return
 quality--;slowFor=0;frameAverage=17
 try{localStorage.setItem(qualityKey,String(quality))}catch{}
 applyQuality()
}
let appliedSoft=true,appliedShadows=true
function applyQuality(){
 const step=qualitySteps[quality]
 qualityStatus.textContent=qualityMode==='auto'?'현재 '+quality+'단계 · 프레임이 느려지면 자동으로 낮춰요.':'현재 '+quality+'단계로 고정'
 nextShadowFrame=0
 resize()
 if(sun.shadow.mapSize.x!==step.shadow){sun.shadow.mapSize.set(step.shadow,step.shadow);sun.shadow.map?.dispose();sun.shadow.map=null}
 lightBudget.lamps=step.lamps;lightBudget.tree=step.tree;if(photoKeep===null)lightBudget.points=step.points
 camera.eye.far=step.sight;camera.eye.updateProjectionMatrix()
 if(step.soft!==appliedSoft||step.shadows!==appliedShadows){
  appliedSoft=step.soft;appliedShadows=step.shadows
  renderer.shadowMap.type=step.soft?T.PCFSoftShadowMap:T.PCFShadowMap
  renderer.shadowMap.enabled=step.shadows;sun.castShadow=step.shadows
  // Shadow settings are baked into the shaders: have every material rebuilt once.
  scene.traverse(object=>{const material=(object as T.Mesh).material;if(material)for(const m of Array.isArray(material)?material:[material])m.needsUpdate=true})
 }
}
function resize(){
 renderer.setPixelRatio(Math.min(devicePixelRatio,qualitySteps[quality].ratio));renderer.setSize(innerWidth,innerHeight,false)
 camera.resize(innerWidth,innerHeight)
}
qualitySelect.value=qualityMode
qualitySelect.addEventListener('change',()=>{
 qualityMode=qualitySelect.value
 try{localStorage.setItem(qualityModeKey,qualityMode)}catch{/* Keep the choice for this visit. */}
 quality=qualityMode==='auto'?startingQuality():Number(qualityMode)
 frameAverage=16;slowFor=0
 applyQuality()
})
document.querySelector<HTMLButtonElement>('#settings-button')!.addEventListener('click',()=>{
 chat.close()
 phone.close(false)
 input.setActive(false)
 settingsDialog.showModal()
})
settingsDialog.addEventListener('close',()=>{
 input.setActive(playing&&!pickerOpen&&!settingsDialog.open)
 captureMap()
})
applyQuality();window.addEventListener('resize',resize)
camera.update(player.root.position,10)
let previous=performance.now()

// 비서봇: a lavender robot with a necktie and a headset (character/NpcModels).
const assistantLook={color:0xb6a4f2,kind:'assistant' as const}
function updateRemote(snapshot:PlayerSnapshot,dt:number,snapshotAge:number){
 let remote=remotes.get(snapshot.id)
 if(!remote){
  // Admin-made NPCs (npc custom) are a robot like the 시민봇 or the center's bots, or an animal duck.
  const robot=snapshot.npc==='custom'?snapshot.robot:null,clerkLook=clerks.find(c=>c.id===robot)
  const avatar=snapshot.wildlife?new WildcatModel(snapshot.wildlife):snapshot.monster==='slime'?new SlimeModel():snapshot.monster==='golem'?new GolemModel():snapshot.npc==='dummy'?new DummyModel():snapshot.npc==='assistant'?new BotModel(assistantLook):snapshot.npc==='citizen'||robot?new BotModel(clerkLook?{color:clerkLook.color,kind:clerkLook.id}:undefined):new Player(snapshot.appearance)
  if(snapshot.npc==='grandma'&&avatar instanceof Player)avatar.dressGrandma()
  if(snapshot.npc==='aiduck'&&avatar instanceof Player)avatar.dressRobotDuck()
  if(snapshot.npc==='bell'&&avatar instanceof Player){avatar.dressBellRinger();avatar.onBellRing=strength=>audio.handBell(strength*nearTo(avatar.root.position.x,avatar.root.position.z,14))}
  avatar.root.position.set(snapshot.x,snapshot.y??0,snapshot.z);scene.add(avatar.root);addMover(avatar.root,4)
  if(snapshot.npc)avatar.root.rotation.y=snapshot.yaw
  if(avatar instanceof Player)avatar.onClap=()=>audio.clap(nearTo(avatar.root.position.x,avatar.root.position.z,22))
  const label=document.createElement('span');label.textContent=titledName(snapshot);labels.append(label)
  if(snapshot.npc)label.classList.add('npc-label')
  if(snapshot.npc==='custom'&&snapshot.attitude==='hostile')label.classList.add('npc-hostile')
  let tally:HTMLElement|undefined
  if(snapshot.npc==='dummy'){tally=document.createElement('span');tally.className='dummy-tally';labels.append(tally)}
  remote={avatar,tally,label,attack:snapshot.attack,hit:snapshot.hit,dodges:snapshot.dodges,jumps:snapshot.jumps,bounces:snapshot.bounces??0,casts:snapshot.casts??0,fire:snapshot.fireFlash??0,warp:snapshot.warped??0,slipped:snapshot.slipped??0,emotes:snapshot.emotes??0,eats:snapshot.eats??0}
  remotes.set(snapshot.id,remote)
 }
 {const owner=snapshot.assistant?.owner??snapshot.aiduck?.owner,shown=(snapshot.aiduck?.thinking?'💭 ':'')+(owner?snapshot.name+' · '+owner:titledName(snapshot));if(remote.label.textContent!==shown)remote.label.textContent=shown}
 const pos=remote.avatar.root.position
 const sitting=(snapshot.sitting??-1)>=0
 // Riding a carousel horse: go round with the horse itself, not lag behind on snapshots.
 const remoteSeat=seats[seatIndexForSnapshot(snapshot)]
 const followsSeat=remoteSeat&&(remoteSeat.kind==='horse'||remoteSeat.kind==='cannon'||remoteSeat.ride!==undefined)
 if(followsSeat&&!(snapshot.seatWarp&&(snapshot.warped??0)!==remote.warp)){pos.set(remoteSeat.x,remoteSeat.y,remoteSeat.z);remote.avatar.root.rotation.y=remoteSeat.yaw}
 if(snapshot.seatWarp&&(snapshot.warped??0)!==remote.warp){
  const {x,y,z}=pos,yaw=remote.avatar.root.rotation.y
  pos.set(snapshot.x,snapshot.y??0,snapshot.z)
  remote.avatar.root.rotation.y=snapshot.yaw
  remote.avatar.hopFrom(x,y,z,yaw,!sitting)
 }else if(!followsSeat){
  const blend=Math.hypot(snapshot.x-pos.x,snapshot.z-pos.z)>10||(snapshot.warped??0)!==remote.warp?1:1-Math.exp(-17*dt)
  pos.x+= (snapshot.x-pos.x)*blend; pos.z+=(snapshot.z-pos.z)*blend
  let height=snapshot.y??0
  const velocity=snapshot.vy??0
  if(blend<1&&snapshotAge>0&&velocity!==0&&height>=bouncePadTop&&!snapshot.flying&&!snapshot.swept&&(snapshot.car??-1)<0&&(snapshot.bus??-1)<0&&!sitting&&snapshot.hp>0&&bounceAt(snapshot.x,snapshot.z)){
   const body={x:snapshot.x,y:height,z:snapshot.z,vy:velocity}
   fallFromFlight(body,snapshotAge,network.doors)
   height=body.y
  }
  pos.y+=(height-pos.y)*(1-Math.exp(-25*dt))
  const angle=snapshot.yaw-remote.avatar.root.rotation.y
  remote.avatar.root.rotation.y+=Math.atan2(Math.sin(angle),Math.cos(angle))*blend
 }
 remote.warp=snapshot.warped??0
 if((snapshot.slipped??0)!==remote.slipped){remote.slipped=snapshot.slipped??0;if(remote.avatar instanceof Player)remote.avatar.slip()}
 if(snapshot.appearance)remote.avatar.setAppearance(snapshot.appearance)
 remote.avatar.setClothing(snapshot.clothing)
 remote.avatar.setWeapon(snapshot.weapon)
 if(remote.avatar instanceof Player&&!snapshot.npc)remote.avatar.setTricks(!!snapshot.giant,!!snapshot.umbrella)
 if(snapshot.npc==='custom')remote.avatar.setNpcLook(snapshot.size??1,snapshot.pose??'stand')
 if(remote.avatar instanceof Player)remote.avatar.sidearm=snapshot.sidearm??null
 if(remote.avatar instanceof Player&&(isGun(snapshot.weapon)||snapshot.sidearm)){
  const shot=network.repulsors.shots?.find(shot=>shot.by===snapshot.id)
  remote.avatar.setRifleAim(shot?remoteRayTarget.set(shot.tx,shot.ty??shot.y,shot.tz):undefined)
 }
 remote.avatar.setRepulsor(!!snapshot.beaming,(snapshot.fireFlash??0)!==remote.fire,repulsorDirection(snapshot.id))
 remote.fire=snapshot.fireFlash??0
 if(remote.avatar instanceof Player){
  remote.avatar.setBowDraw(snapshot.weapon==='bow'?snapshot.bowDraw??0:0)
  remote.avatar.setBaseballDraw(snapshot.baseballDraw??0)
 }
 remote.avatar.setSeated(sitting,remoteSeat?.kind==='bed')
 if(remote.avatar instanceof Player){
  remote.avatar.setSpinner(remoteSeat?.kind==='spinner',snapshot.ridePush??0)
  remote.avatar.setCarousel(remoteSeat?.kind==='horse')
  remote.avatar.setPlaygroundTilt(remoteSeat?.kind==='swing'?rideStates[remoteSeat.site??0].swings[remoteSeat.ride!]:undefined,remoteSeat?.kind==='seesaw'?rideStates[remoteSeat.site??0].tilt*remoteSeat.end!:undefined)
 }
 remote.avatar.setFlying(!!snapshot.flying,snapshot.flightMode==='iron',snapshot.flightBoost??0)
 if(remote.avatar instanceof Player){remote.avatar.setDiving(!!snapshot.diving,snapshot.vy??0);remote.avatar.setSwimming(!!snapshot.running&&(snapshot.car??-1)<0&&swimmingAt(snapshot.x,snapshot.y??0,snapshot.z));remote.avatar.setSurfing(!!snapshot.surfing||!!snapshot.swept||(snapshot.sliding??-1)>=0);remote.avatar.setRidePitch((snapshot.sliding??-1)>=0?rideAt(snapshot.ride??0,snapshot.sliding!).pitch:0)}
 if(remote.avatar instanceof Player)remote.avatar.climbing=!!snapshot.climbing
 remote.avatar.setRolling(!!snapshot.rolling,!!snapshot.wideRoller)
 if(remote.avatar instanceof Player&&remote.avatar.setJetBall(!!snapshot.jetBall)){
  audio.jetRoll(!!snapshot.jetBall,nearTo(snapshot.x,snapshot.z,30))
 }
 if(snapshot.attack!==remote.attack){
  remote.attack=snapshot.attack;remote.avatar.strike(snapshot.combo)
  if(snapshot.weapon==='baseball_bat')audio.baseballSwing(snapshot.combo===3,nearTo(snapshot.x,snapshot.z,22))
 }
 if(snapshot.dodges!==remote.dodges){remote.dodges=snapshot.dodges;remote.avatar.roll(snapshot.dodgeYaw)}
 if(snapshot.jumps!==remote.jumps){remote.jumps=snapshot.jumps;remote.avatar.jump()}
 if(remote.avatar instanceof Player){
  const sipped=remote.sips!==undefined&&(snapshot.sips??0)!==remote.sips
  const held=snapshot.hp>0&&(snapshot.snack!=null||(snapshot.cocoa??0)>0)
  if(remote.held&&!held&&snapshot.hp>0&&!sipped&&(snapshot.eats??0)===remote.eats)remote.avatar.drop()
  remote.held=held
  // The last bite arrives with nothing left in hand (no treat): show what it was eating, not ☕.
  if(sipped){remote.avatar.sip();popText(snapshot.id,treatIcon(snapshot.treat??remote.avatar.treatKind),1.4)}
  const fire=snapshot.roasting?fireNear(snapshot.x,snapshot.z,network.fires,snapshot.y):-1
  remote.avatar.setSnack(snapshot.snack??null,fire>=0,fire>=0?Math.hypot(campfires[fire].x-snapshot.x,campfires[fire].z-snapshot.z):0)
  // The last bite clears the treat: keep showing that food while it goes (not a cocoa mug).
  if(snapshot.treat)remote.avatar.setTreat(snapshot.treat)
  remote.avatar.setCocoa(snapshot.cocoa??0)
  remote.avatar.setPhonePose(snapshot.phonePose)
 }
 remote.sips=snapshot.sips??0
 if((snapshot.eats??0)!==remote.eats){remote.eats=snapshot.eats??0;popText(snapshot.id,snackPop(snapshot.ate??0),1.6)}
 if((snapshot.emotes??0)!==remote.emotes){
  remote.emotes=snapshot.emotes??0
  if(remote.avatar instanceof Player){remote.avatar.emote(snapshot.emote??'');popEmote(snapshot.id,snapshot.emote)}
  else if((snapshot.npc==='citizen'||snapshot.npc==='custom')&&snapshot.emote){remote.avatar.emote(snapshot.emote);if(emoteOf(snapshot.emote))popEmote(snapshot.id,snapshot.emote)}
 }
 if((snapshot.bounces??0)!==remote.bounces){
  remote.bounces=snapshot.bounces??0
  if(remote.avatar instanceof Player)remote.avatar.bounce()
  else remote.avatar.jump()
  world.bounceAt(snapshot.x,snapshot.z)
 }
 if((snapshot.casts??0)!==remote.casts){remote.casts=snapshot.casts
  if(snapshot.castSkill==='kick'&&remote.avatar instanceof Player)remote.avatar.kick()
  else if(snapshot.castSkill!=='stealth'&&snapshot.castSkill!=='haste')remote.avatar.strike(0)
  if(snapshot.castSkill==='firework')fireworkFx.cast(snapshot.castX,snapshot.castZ)
  else if(snapshot.castSkill==='iceAge')castIceAge(snapshot.x,snapshot.y??0,snapshot.z)
  else if(snapshot.castSkill==='blink')castBlink(snapshot.castFromX??snapshot.x,snapshot.castFromZ??snapshot.z,snapshot.x,snapshot.z,snapshot.y??0)
  else if(snapshot.castSkill==='wave')waveFx.cast(snapshot.castFromX??snapshot.x,snapshot.castFromZ??snapshot.z,snapshot.castX,snapshot.castZ,snapshot.yaw)
  else if(snapshot.castSkill==='lightning')fx.cast(snapshot.castX,snapshot.castZ)}
 if(snapshot.hit!==remote.hit){
  remote.hit=snapshot.hit;remote.avatar.hit()
  if(snapshot.hitWeapon==='jetBall')audio.jetContact(nearTo(snapshot.x,snapshot.z,26))
 }
 if(remote.avatar instanceof NpcAvatar)remote.avatar.show(snapshot)
 iceBlocks.show(snapshot.id,pos,(snapshot.frozen??0)/1000)
 // 먼 캐릭터는 간단히: far off (or in a big crowd, nearer) they are animated every third frame.
 const lodRange=remotes.size>30?35:60,me=player.root.position
 remote.lodDt=(remote.lodDt??0)+dt
 if(camera.scoping||Math.hypot(pos.x-me.x,pos.z-me.z)<lodRange||(remote.lodTick=(remote.lodTick??0)+1)%3===0){
  if(remote.avatar instanceof Player)remote.avatar.carrying=!!snapshot.carrying
  if(remote.avatar instanceof Player)miningPose(remote.avatar,snapshot)
  if(remote.avatar instanceof Player)remote.avatar.showRespawnShield(snapshot.shieldLeft)
  remote.avatar.animate(snapshot.frozen?0:remote.lodDt,snapshot.moving,snapshot.running,snapshot.hp===0);remote.lodDt=0
 }
 if(remote.tally){const text=(snapshot.dealt??0).toLocaleString('ko-KR');if(remote.tally.textContent!==text)remote.tally.textContent=text;remote.tally.classList.toggle('zero',!snapshot.dealt)}
 return remote
}

connectFullscreenInput(document.querySelector<HTMLButtonElement>('#fullscreen-button')!)
connectAppInstall(document.querySelector<HTMLElement>('#app-install')!)
// A button pressed with the mouse or a finger lets go of the keyboard afterwards: otherwise the
// next Space (jump) or Enter presses it again (휴대폰 opening by itself after using it).
document.addEventListener('click',e=>{
 const button=(e.target as Element|null)?.closest?.('button')
 if(button&&e.detail>0&&document.activeElement===button)button.blur()
})
guardTouchScroll()
// In a normal tab Ctrl+W is handled by the browser, so keep the leave prompt.
window.addEventListener('beforeunload',e=>{if(playing){e.preventDefault();e.returnValue=''}})

// Input goes out on its own clock (every 50 ms), not only when a frame is drawn: on a laptop
// whose graphics are slow, frames come 0.2~0.5 s apart, and the server would stop us between
// them (then pull us back). It keeps moving us on the last input for footTrust; past that the
// stick sent is let go, so a stalled page does not walk on by itself. Hidden tabs only send a
// standing heartbeat.
let lastHeartbeat=0
setInterval(()=>{
 if(!playing)return
 const time=performance.now()
 if(!document.hidden){if(time-previous<footTrust)network.poll(time);return}
 if(time-lastHeartbeat<1000)return
 lastHeartbeat=time
 network.update(time,{x:0,z:0,yaw:player.root.rotation.y,run:false,dodge:false,
  attack:false,jump:false,interact:false,weapon,tool:inventory.tool})
},50)

renderer.setAnimationLoop((now:number)=>{
 if(!frameDue(now))return
 const frameGap=now-previous
 if(loaded&&!photoShot&&photoKeep===null)adaptQuality(frameGap)
 const dt=Math.min(.06,Math.max(0,(now-previous)/1000))
 // Our own movement uses the real time that passed (up to footTrust, as long as the server keeps
 // moving us on our last input), in small steps: the server moves us by real time, so a slow or
 // stuttering frame must not leave us behind it (that gap was what snapped us back and forth on
 // slow laptops).
 const lastFrameAt=previous
 const moveTime=Math.min(footTrust/1000,Math.max(0,(now-previous)/1000));previous=now
 const pos=player.root.position,oldX=pos.x,oldY=pos.y,oldZ=pos.z,oldYaw=player.root.rotation.y
 noteFrame(oldX,oldZ,lastFrameAt)
 const actions=input.actions()
 const self=network.players.find(p=>p.id===network.id)
 player.setTricks(!!self?.giant,!!self?.umbrella)
 if(self?.failedCast&&self.failedSeq!==undefined&&self.failedSeq!==lastFailedCast){
  lastFailedCast=self.failedSeq;loadout.refund(self.failedCast)
 }
 inventory.setOres(self?.oreBag)
 inventory.setHides(self?.hideBag??{tiger:0,leopard:0,bear:0});if(hideShop.open)hideShop.setBag(self?.hideBag??{tiger:0,leopard:0,bear:0})
 const inBus=(self?.bus??-1)>=0&&(self?.car??-1)<0
 // The big map wants the mouse too (dragging, zooming, pins), like the 가방.
 const mouseWindow=pointerWindowOpen()||!map.map.hidden
 if(viewingScope&&(mouseWindow||chat.isOpen||map.blocked||!self||self.hp<=0||observatoryScopeAt(pos,2.25)!==viewingScope))leaveTelescope(false)
 pauseAim(mouseWindow)
 if(camera.scoping&&!aimPaused)camera.turn(input.axis('KeyD','KeyA')*dt*400,input.axis('KeyS','KeyW')*dt*400)
 // Phones and tablets: a window open (가방, 상점, 보드게임…) hides the touch buttons and the stick,
 // which would otherwise sit on top of it.
 if(touchScreen){
  document.body.classList.toggle('phone-in-use',phone.open)
  document.body.classList.toggle('window-open',pointerWindowOpen(false)||halliGalli.open||yachtDice.open||assistantMenu.open||duckMenu.open||talkDialog.open)
 }
 if(!inBus)busId=-1
 else if(busId!==self!.bus){busId=self!.bus!;busSpot.side=self!.busSide??0;busSpot.along=self!.busAlong??0}
 const jet=hasJetSet(inventory.clothing),jetBall=jet&&!!self?.jetBall
 const frozen=(self?.frozen??0)>0&&self?.hp!==0
 // A quest's ending talk: the duck stands still until it is over (the server holds it too).
 questLog.refresh()
 talkDialog.show(playing?network.dialog:null,self?.name??'')
 const board=playing?network.board:null
 halliGalli.update(board?.game==='halligalli'?board:null,performance.now(),network.players)
 yachtDice.update(board?.game==='yacht'?board:null,performance.now(),network.players)
 const liftConnected=network.state==='online'
 const estateLift=liftConnected||network.state==='retry'?network.mansion.lift:null
 const observatoryRider=!!estateLift&&network.mansion.liftSite==='observatory'
 const nearLiftPanel=liftConnected&&!!estateLift&&byLiftPanel(self??pos)
 const nearGarage=network.state==='online'&&(nearGarageDesk(pos)||!!sectorAt(pos))
 mansionControls.update(estateLift===network.mansion.lift?network.mansion:{...network.mansion,lift:null},nearGarage,nearLiftPanel)
 const canMove=playing&&!self?.heldBy&&!self?.climbing&&network.state!=='locked'&&network.state!=='replaced'&&!pickerOpen&&!settingsDialog.open&&!map.blocked&&!emoteWheel.isOpen&&!frozen&&!talkDialog.open&&!estateLift&&!mansionControls.garageOpen&&!camera.scoping&&!photoCamera.open&&!phone.typing
 // The phone open (looking at it) still lets the duck do everything: E, F, attacks, skills, jumps.
 const canAct=canMove&&!self?.carrying
 // 마시멜로 in hand: weapon and tool put away; right button toasts it over a lit fire, left eats.
 const cocoaHeld=!!(self&&(self.cocoa??0)>0&&self.hp>0)
 snackHeld=!!(self&&self.snack!=null&&self.hp>0)||cocoaHeld;wield()
 // A cup or marshmallow that went away without a sip or a bite was tossed with E.
 const sipped=!!self&&(self.sips??0)!==lastSips
 if(self&&sipped){if(lastSips>=0){player.sip();popText(network.id,treatIcon(player.treatKind),1.4)}lastSips=self.sips??0}
 const heldNow=!!self&&self.hp>0&&(self.snack!=null||(self.cocoa??0)>0)
 if(lastHeld&&!heldNow&&self&&self.hp>0&&!sipped&&(self.eats??0)===lastEats)player.drop()
 lastHeld=heldNow
 if(self?.treat)player.setTreat(self.treat)
 player.setCocoa(cocoaHeld?self!.cocoa!:0)
 const tool=snackHeld?'':inventory.tool
 if(tool==='bell'&&actions.tool&&canAct&&!self?.toolLeft)phone.openApp('friends')
 const roasting=snackHeld&&!cocoaHeld&&canAct&&input.toolHeld,eating=snackHeld&&canAct&&actions.attack
 const roastFire=roasting?fireNear(pos.x,pos.z,network.fires,pos.y):-1
 if(self&&(self.eats??0)!==lastEats){if(lastEats>=0)popText(network.id,snackPop(self.ate??0),1.6);lastEats=self.eats??0}
 // 욘두 화살: right-click a duck to send it after them (once the cooldown is over). Right-click
 // empty ground — or hold the button — and it flies to the spot under the cursor and follows it
 // around (harmless, no cooldown); let go and it comes home.
 if(canAct&&!jetBall&&tool==='arrow'){
  if(actions.tool){
   const duck=duckUnderPointer(),ready=(self?.arrowLeft??0)<=0
   if(duck&&ready){network.aimArrow(duck);arrowSteering=false}else arrowSteering=true
  }
  if(arrowSteering){
   const at=arrowSpot(pos)
   if(at)network.steerArrow(at)
   if(!input.toolHeld){arrowSteering=false;network.steerArrow(null)}
  }
 }else if(arrowSteering){arrowSteering=false;network.steerArrow(null)}
 cooldown=Math.max(0,cooldown-dt);dodgeLeft=Math.max(0,dodgeLeft-dt)
 right.setFromMatrixColumn(camera.active.matrixWorld,0);right.y=0;right.normalize()
 up.set(-right.z,0,right.x)
 // 휴대폰 카메라: WASD moves the view, not the duck (faster when zoomed out).
 if(photoCamera.open&&playing&&!chat.isOpen){const pace=16*dt/camera.view.zoom;camera.panBy(input.axis('KeyD','KeyA')*pace,input.axis('KeyW','KeyS')*pace)}
 let useYaw:number|undefined
 motion.set(0,0,0)
 const riding=network.cars.find(c=>c.id===self?.car)
 const driving=!!riding&&self?.seat===0&&!isAquatic(riding)
 const gas=canMove?input.axis('KeyW','KeyS',driving):0,steer=canMove?input.axis('KeyD','KeyA',driving):0
 // Q held (top-down view): the duck keeps facing the way it faced when Q went down, whatever the
 // mouse does; shots and skills still go toward the mouse, so you can fire up, down and to the sides.
 const facingHeld=canAct&&!camera.aiming&&input.keys.has('KeyQ')
 if(facingHeld&&lockedFacing===null){lockedFacing=player.root.rotation.y;qYaw=0;qPitch=0}
 else if(!facingHeld)lockedFacing=null
 if(lockedFacing!==null){
  // Mouse right turns the aim toward the screen's right, whichever way the duck faces.
  qSide=Math.cos(lockedFacing)*right.x-Math.sin(lockedFacing)*right.z<0?-1:1
  const yaw=lockedFacing+qYaw,flat=Math.cos(qPitch)
  qDir.set(Math.sin(yaw)*flat,Math.sin(qPitch),Math.cos(yaw)*flat)
  qFrom.set(pos.x,pos.y+rifleMuzzle.height,pos.z)
  const down=qDir.y<-.02?qFrom.y/-qDir.y:Infinity
  qPoint.copy(qFrom).addScaledVector(qDir,Math.min(60,down))
  // Skills land where the aim meets the ground, or 10 m ahead when it points level or up.
  if(down<=40)qGround.copy(qPoint).setY(0)
  else qGround.set(pos.x+Math.sin(yaw)*10,0,pos.z+Math.cos(yaw)*10)
  qGround.project(camera.view);qAim.set(T.MathUtils.clamp(qGround.x,-1,1),T.MathUtils.clamp(qGround.y,-1,1))
  // The mark sits a few steps out along the aim, so mouse down always moves it down on screen.
  qMarkAt.copy(qFrom).addScaledVector(qDir,4)
  qMarkAt.project(camera.view)
 }
 qMark.hidden=lockedFacing===null
 document.body.classList.toggle('q-aiming',!qMark.hidden)
 if(!qMark.hidden){qMark.style.left=((qMarkAt.x+1)*innerWidth/2)+'px';qMark.style.top=((1-qMarkAt.y)*innerHeight/2)+'px'}
 if(canMove||playing&&liftConnected&&estateLift&&!mansionControls.panelOpen&&!chat.isOpen&&!phone.typing){
  motion.copy(right).multiplyScalar(input.axis('KeyD','KeyA')).addScaledVector(up,input.axis('KeyS','KeyW')).clampLength(0,1)
  if(!phone.open&&pointing()){
   const cabin=inBus?network.cars.find(c=>c.id===busId):undefined
   if(cabin?.kind==='camper')useYaw=camera.aimYaw(aimPointer(),cameraFocus.set(pos.x,pos.y+.38,pos.z))
   else useYaw=camera.aimYaw(aimPointer(),pos)
  }
  if(lockedFacing!==null)player.root.rotation.y=lockedFacing
  else if(!roller.active&&(!player.dancing||motion.lengthSq()>.01)){
   if(useYaw!==undefined)player.root.rotation.y=useYaw
   else if((phone.open||!pointing())&&motion.lengthSq()>.01)player.root.rotation.y=Math.atan2(motion.x,motion.z)
  }
 }
 // The carousel turns on from the server's last angle; its horse seats move with it.
 const clockAngle=network.spin+(network.spinAt?carouselSpeed*(now-network.spinAt)/1000:now/1000*carouselSpeed)
 turnCarousel(clockAngle)
 const rides=network.rides,snapshotAge=network.ridesAt?Math.max(0,(now-network.ridesAt)/1000):Infinity
 const rideAge=network.ridesAt?Math.min(snapshotAge,.12):0
 const poses=[rides,...rides.courts??[]]
 rideStates.forEach((rideState,site)=>{
 const rides=poses[site]
 if(!rides)return
 for(let i=0;i<2;i++){
  const swing=rides.swings[i]+rides.swingRates[i]*rideAge
  const error=wrapSwing(swing-rideState.swings[i])
  rideState.swings[i]=wrapSwing(rideState.swings[i]+error*(1-Math.exp(-20*dt)))
 }
 const tilt=T.MathUtils.clamp(rides.tilt+rides.tiltRate*rideAge,-.32,.32)
 rideState.tilt=T.MathUtils.damp(rideState.tilt,tilt,20,dt)
 const predicted=rideState.turn+(snapshotAge<.22?rides.spinRate*dt:0),serverTurn=rides.turn+rides.spinRate*rideAge
 const turnError=Math.atan2(Math.sin(serverTurn-predicted),Math.cos(serverTurn-predicted))
 rideState.turn=(predicted+turnError*(1-Math.exp(-23*dt)))%(Math.PI*2)
 moveRides(rideState,site)
 })
 aimCannons(rides.cannons?.map(c=>c[0])??[]);cannonView.aims=rides.cannons??[]
 const seat=seats[seatIndexForSnapshot(self)]
 const honk=!!(canAct&&riding&&self?.seat===0&&hasHorn(riding)&&self.hp>0)
 const horn=honk&&input.climbHeld,hornTap=honk&&actions.jump
 // 상향등: the driver's H flicks them; boarding picks up whatever the vehicle already had.
 if((riding?.id??-1)!==beamCar){beamCar=riding?.id??-1;highBeam=!!riding?.highBeam}
 const highBeams=!!(riding&&self?.seat===0&&canBeam(riding))
 if(beamTap){beamTap=false;if(highBeams)highBeam=!highBeam}
 if(hornTap)hornUntil=now+120
 if(!honk)hornUntil=0
 const requestedSeat=vehicleSeat;vehicleSeat=undefined
 // The loudest horn in earshot plays; the Retona has its own, more realistic horn.
 let hornVolume=horn||hornUntil>now?1:0,hornReal=hornVolume>0&&riding?.kind==='retona'
 for(const car of network.cars)if(car.horn&&!(car.id===self?.car&&self.seat===0)){
  const loud=1-Math.hypot(car.x-pos.x,car.z-pos.z)/32
  if(loud>hornVolume){hornVolume=loud;hornReal=car.kind==='retona'}
 }
 audio.horn(hearHorns&&playing&&!document.hidden?hornVolume:0,hornReal)
 showSeats(riding,self)
 input.showHorn(honk)
 const swept=!!self?.swept
 if(wasSwept&&!swept&&self){pos.set(self.x,self.y,self.z);vy=self.vy??0;history.clear()}
 wasSwept=swept
 player.setSeated(!!seat,seat?.kind==='bed')
 player.setSpinner(seat?.kind==='spinner',steer)
 player.setCarousel(seat?.kind==='horse')
 player.setPlaygroundTilt(seat?.kind==='swing'?rideStates[seat.site??0].swings[seat.ride!]:undefined,seat?.kind==='seesaw'?rideStates[seat.site??0].tilt*seat.end!:undefined)
 const running=canMove&&input.run, alive=(!self||self.hp>0)
 const rolling=!jetBall&&!swept&&!seat&&!flight.flying&&canAct&&alive&&weapon==='roller'&&input.attackHeld&&(self?.car??-1)<0&&pos.y<.4&&dodgeLeft<=0
 if(rolling&&!roller.active){roller.yaw=player.root.rotation.y;roller.speed=0}
 player.climbing=!!self?.climbing
 roller.active=rolling;player.setRolling(rolling,arsenal.stars('roller')>=1)
 const space=!swept&&!seat&&canAct&&alive&&!rolling&&(self?.car??-1)<0&&actions.jump
 const rideJump=(seat?.kind==='seesaw'||seat?.kind==='swing'||seat?.kind==='spinner')&&canAct&&alive&&actions.jump
 const mode=flightMode(tool,inventory.clothing)
 flight.bambooCharge=self?.bambooCharge??bambooCapacity
 if(mode==='bamboo'&&flight.bambooCharge<=0)flight.flying=false
 if(!mode||!alive||(self?.car??-1)>=0||pos.y>flightProfiles[mode].limit+.01)flight.flying=false
 Object.assign(flight,{x:pos.x,z:pos.z,y:pos.y,vy})
 const onGround=flightGrounded(flight,network.doors)
 // In deep water the jump action swims up and the dodge action dives.
 const swimming=!flight.flying&&(self?.car??-1)<0&&swimmingAt(pos.x,pos.y,pos.z)
 if(!alive||riding||seat||swept){diving=false;surfing=false;sliding=-1}
 const diveStart=space&&!diving&&!flight.flying&&onGround&&onDiveDeck(flight)
 if(diveStart){diving=true;surfing=false;vy=diveLaunch;dodgeLeft=0;player.jump();audio.hop()}
 const startRide=space&&!diveStart&&sliding<0&&!diving&&!flight.flying&&onGround?rideStartAt(flight):-1,slideStart=startRide>=0
 if(slideStart){sliding=0;slideRide=startRide;surfing=false;vy=0;dodgeLeft=0;audio.hop()}
 const togglingFlight=space&&!diving&&!jetBall&&!swimming&&canToggleFlight(flight,mode,network.doors)
 if(togglingFlight){flightTap(flight,now);vy=flight.vy}
 const parkPhase=(network.parkMs+Math.max(0,now-network.parkAt))%wavePeriod
 const waveFront=parkWave(parkPhase)
 if(parkPhase<wavePeriod-1000)waveWarned=false
 else if(!waveWarned){
  const distance=waveDistance(pos.x,pos.y,pos.z,null)
  if(playing&&distance<28){audio.waveWarning(1-distance/32);waveWarned=true}
 }
 if(waveFront===null)waveInEarshot=false
 else if(!waveInEarshot){
  const distance=waveDistance(pos.x,pos.y,pos.z,waveFront)
  if(distance<15){audio.poolWave(1-distance/21);waveInEarshot=true}
 }
 const footsteps={id:network.id,x:pos.x,y:pos.y,z:pos.z}
 if(swimming&&canAct&&alive&&actions.jump)vy=Math.max(vy,3.4)
 const descendHeld=canAct&&alive&&input.descendHeld
 const jetToggle=!diving&&jet&&!swimming&&!swept&&!seat&&!flight.flying&&canAct&&alive&&(self?.car??-1)<0&&!inBus&&actions.dodge
 const dodging=!diving&&!jet&&!swimming&&!swept&&!seat&&!flight.flying&&!rolling&&canAct&&alive&&(self?.car??-1)<0&&!inBus&&actions.dodge&&cooldown<=0
 if(dodging){
  cooldown=dodgeCooldown;dodgeLeft=dodgeTime
  dodgeDirection.copy(motion)
  if(dodgeDirection.lengthSq()<.01)dodgeDirection.set(Math.sin(player.root.rotation.y),0,Math.cos(player.root.rotation.y))
  player.roll(Math.atan2(dodgeDirection.x,dodgeDirection.z));audio.roll()
 }
 const jumping=space&&!diving&&!slideStart&&sliding<0&&!togglingFlight&&onGround&&!flight.flying&&!swimming&&!inBus
 if(jumping){vy=jumpSpeed*(jetBall?jetSet.jump:1);player.jump();audio.hop()}
 // A click slightly before the next swing is ready is buffered, so mashing still chains the one-two.
 const secondary=toolGun(tool)
 player.sidearm=secondary
 const primaryReady=isCompactGun(weapon)||(self?.car??-1)<0
 const auto=weapon==='ak47'||isCompactGun(weapon)
 const reload=isCompactGun(weapon)?self?.compactReload:weapon==='ak47'?self?.akReload:0
 const baseballCharged=holdMelee(weapon,arsenal.stars(weapon))
 if(!baseballCharged&&!jetBall&&!swept&&!seat&&weapon!=='roller'&&weapon!=='repulsor'&&weapon!=='bow'&&canAct&&!snackHeld&&primaryReady&&!reload&&actions.attack)queuedAttack=now+180
 // AK-47: held down it keeps firing (not while it reloads).
 if((auto||weapon==='fist'&&arsenal.stars(weapon)>=3)&&canAct&&!seat&&!snackHeld&&primaryReady&&input.attackHeld&&!reload)queuedAttack=now+60
 const canAim=canAct&&!jetBall&&!swept&&!seat&&alive&&!dodging&&dodgeLeft<=0
 const aimReady=canAim&&primaryReady
 const aimingSecondary=canAim&&secondary&&(input.toolHeld||actions.tool)
 const rayReady=aimReady&&weapon==='repulsor'
 const baseballReady=baseballCharged&&aimReady&&!inBus&&!snackHeld&&!diving
 const baseballDraw=baseballReady&&input.attackHeld?self?.baseballDraw??0:0
 player.setBaseballDraw(baseballDraw);audio.baseballCharge(isHammer(weapon)?0:baseballDraw)
 // In the 3D view the repulsor and the rifle aim up and down too (the server tilts the shot).
 const qAiming=lockedFacing!==null&&!camera.aiming
 const bowReady=aimReady&&weapon==='bow',aimsLikeRifle=aimReady&&(isGun(weapon)||weapon==='bow'||weapon==='rod'||weapon==='brush'||weapon==='boomerang')||!!aimingSecondary
 const rayPitch=(rayReady||aimsLikeRifle)&&(camera.aiming||qAiming)
 const rayPoint=rayReady&&qAiming?rayTarget.copy(qPoint):rayReady&&pointing()?camera.repulsorTarget(aimPointer(),pos,rayPitch,rayTarget):null
 // 3D view: the point the crosshair is on (ground or far off), height and all; top view: the cursor at muzzle height.
 const riflePoint=aimsLikeRifle&&qAiming?rayTarget.copy(qPoint):aimsLikeRifle&&pointing()?(camera.aiming?camera.aimTarget(rayTarget):camera.pointAtHeight(aimPointer(),pos.y+rifleMuzzle.height,rayTarget)):null
 const aimPoint=rayPoint??riflePoint
 const rayAim:[number,number,number]|undefined=aimPoint?[+aimPoint.x.toFixed(3),+aimPoint.y.toFixed(3),+aimPoint.z.toFixed(3)]:undefined
 if(jet&&(jetBall||running&&!input.attackHeld)&&!seat&&!riding&&!flight.flying&&!swimming&&!rolling&&motion.lengthSq()>.01)
  player.root.rotation.y=Math.atan2(motion.x,motion.z)
 else if(lockedFacing===null&&!player.dancing&&aimPoint&&Math.hypot(aimPoint.x-pos.x,aimPoint.z-pos.z)>.03)
  player.root.rotation.y=Math.atan2(aimPoint.x-pos.x,aimPoint.z-pos.z)
 player.setRifleAim(riflePoint??undefined)
 // 활: hold the left button to draw; let go once fully drawn and the arrow flies (the server decides).
 const drawTime=bowDraw(arsenal.stars('bow'))
 if(bowReady&&input.attackHeld){if(bowDrawStart===null&&now>=bowAgainAt){bowDrawStart=now;audio.bowDraw()}}
 else if(bowDrawStart!==null){
  const drawn=now-bowDrawStart>=drawTime-bow.slack
  bowDrawStart=null
  if(drawn&&bowReady){player.looseBow();audio.bowLoose();bowAgainAt=now+bow.recover;shake=Math.max(shake,.06)}
 }
 player.setBowDraw(bowDrawStart===null?0:(now-bowDrawStart)/drawTime)
 let attacking=false
 const rayPressed=rayReady&&actions.attack
 if(!baseballCharged&&!jetBall&&!swept&&weapon!=='roller'&&weapon!=='repulsor'&&weapon!=='bow'&&canAct&&alive&&dodgeLeft<=0&&now<=queuedAttack){
  const side=startAttack(attackState,weapon,now,0,arsenal.stars(weapon))
  if(side>=0){
   attacking=true;queuedAttack=0
   if(isGun(weapon)){player.fireRifle();audio.rifle();gunSlowUntil=now+gunSlow.ms}
   else{
    player.strike(side)
    if(weapon==='katana')audio.slash(side);else if(weapon==='baseball_bat')audio.baseballSwing(false);else audio.swing(isHammer(weapon))
   }
   shake=Math.max(shake,isHammer(weapon)?.08:.12)
  }
 }
 const boarding=interaction==='board'
 let interacting=!!interaction&&!diving&&!swept&&!flight.flying&&canAct&&alive&&(!boarding||!seat)
 if(!boarding&&riding?.kind==='dolphin')interacting=false
 interaction=undefined
 // E at a shop counter opens (or closes) the trade window instead of reaching the server.
 // (Bus and camper doors are F's, so E by one still reaches a shop.)
 if(interacting&&!boarding&&!seat&&!(self?.car!==undefined&&self.car>=0)&&!inBus){
  if(shop.open){shop.close();interacting=false}
  else if(centerDesk.open){centerDesk.close();interacting=false}
  else if(network.state==='online'){
   const target=chooseInteraction(footsteps,network.players,network.doors,useYaw,network.cars)
   const owned=()=>({fist:arsenal.get('fist'),gear:arsenal.gear,skills:new Set<string>(arsenal.skills)})
   if(target?.kind==='smith'){
    shop.showListed('smith',network.gold,network.trade,owned());quarry.seller.emote('wave');interacting=false
   }
   else if(target?.kind==='shop'){
    if(shops[target.id].kind==='mart')shop.showListed('mart',network.gold,network.trade,owned())
    else shop.show(target.id,network.gold,network.trade)
    interacting=false
   }
   else if(target?.kind==='hall'){
    const hall=halls[target.id]
    if(hall.kind==='realty')shop.showRealty(network.gold,network.trade,network.home?.mine?.id??null,hall)
    else shop.showListed(hall.kind,network.gold,network.trade,owned())
    interacting=false
   }
   else if(target?.kind==='parking'){
    const spot=parkingSpots[target.id]
    if(network.home?.mine?.id===spot.home){parkingSpot=target.id;shop.showParking(spot.label,arsenal.gear)}
    interacting=false
   }
   else if(target?.kind==='gachaMachine'){shop.show(capsuleShop,network.gold,network.trade,target.id);interacting=false}
   // 코코아 할머니 asks first (nothing reaches the server until 수락). With a cup or a
   // marshmallow already in hand, E drops it instead (the server does that).
   else if(target?.kind==='grandma'&&!snackHeld){cocoaAsk.show();interacting=false}
   else if(target?.kind==='bell'){kettleView.close();donateAsk.show();interacting=false}
   else if(target?.kind==='clerk'){centerDesk.show(clerks[target.id].id);clerkBots[target.id].bot.emote('wave');interacting=false}
   else if(target?.kind==='dealer'){shop.showDealer(network.gold,network.trade,arsenal.gear);dealerView.bot.emote('wave');interacting=false}
   else if(target?.kind==='hideTrader'){hideShop.show(self?.hideBag??{tiger:0,leopard:0,bear:0});traderView?.duck.emote('wave');interacting=false}
   else if(target?.kind==='mansionGarage'&&!snackHeld){mansionControls.showGarage(sectorAt(pos)?.number);interacting=false}
   else if(target?.kind==='aiduck'){
    const duck=network.players.find(p=>p.npc==='aiduck'&&Math.hypot(p.x-target.x,p.z-target.z)<.01)
    if(duck){if(duckMenu.who===duck.id)duckMenu.close();else duckMenu.show(duck.id)}
    interacting=false
   }
   else if(target?.kind==='assistant'){
    const bot=network.players.find(p=>p.npc==='assistant'&&Math.hypot(p.x-target.x,p.z-target.z)<.01)
    if(bot){if(assistantMenu.who===bot.id)assistantMenu.close();else assistantMenu.show(bot.id)}
    interacting=false
   }
  }
 }
 {const talking=clerks.find(c=>c.id===centerDesk.who);if(talking&&Math.hypot(pos.x-talking.x,pos.z-talking.z)>clerkReach+2.5)centerDesk.close()}
 if(shop.open&&(shop.dealer?!nearDealer(pos):shop.listed==='smith'?!nearSmith(pos):shop.listed==='mart'?shops[counterNear(pos.x,pos.z,pos.y)]?.kind!=='mart':
  shop.listed==='parking'?!parkingSpots.some(spot=>canReachOutdoorParking(pos,spot)):shop.listed==='realty'?!shop.atRealty(pos.x,pos.z,pos.y):shop.listed?!nearHallKeeper(shop.listed,pos.x,pos.z,pos.y):
  shop.machine>=0?!canUseGacha(pos,shop.machine):counterNear(pos.x,pos.z,pos.y)!==shop.shop))shop.close()
 {const bot=assistantMenu.open?network.players.find(p=>p.id===assistantMenu.who):undefined;if(assistantMenu.open&&(!bot||(bot.car??-1)>=0||Math.hypot(pos.x-bot.x,pos.z-bot.z)>5))assistantMenu.close();else assistantMenu.update(bot)}
 {const duck=duckMenu.open?network.players.find(p=>p.id===duckMenu.who):undefined;if(duckMenu.open&&(!duck||(duck.car??-1)>=0||Math.hypot(pos.x-duck.x,pos.z-duck.z)>6))duckMenu.close();else duckMenu.update(duck)}
 if(cocoaAsk.open&&(snackHeld||!network.players.some(p=>p.npc==='grandma'&&Math.hypot(pos.x-p.x,pos.z-p.z)<=8)))cocoaAsk.close()
 if(donateAsk.open&&!network.players.some(p=>p.npc==='bell'&&Math.hypot(pos.x-p.x,pos.z-p.z)<=8))donateAsk.close()
 if(network.charity&&network.charity.seq!==kettleSeen){
  kettleSeen=network.charity.seq;donateAsk.close()
  kettleView.setLines(['내가 기부한 금액: '+network.charity.mine.toLocaleString('ko-KR')+'G','전체 기부 금액: '+network.charity.total.toLocaleString('ko-KR')+'G'])
  kettleView.show()
 }
 if(kettleView.open&&Math.hypot(pos.x-kettle.x,pos.z-kettle.z)>8)kettleView.close()
 shop.update(network.trade)
 shop.keepRealty(network.home?.mine?.id??null,now)
 const slot=castSlot;castSlot=-1
 const skill=slot>=0?loadout.slots[slot]:null
 if(skill&&!jetBall&&!swept&&!seat&&!rolling&&(canAct||canMove&&self?.carrying&&skill==='toss')&&alive&&(self?.car??-1)<0&&network.state==='online'&&loadout.left(skill,now)<=0){
  if(skill==='carry'||skill==='stealth'||skill==='haste'||skill==='giant'){
   if(loadout.use(skill,now))network.cast(skill,pos.x,pos.z)
  }else if(skill==='kick'||skill==='toss'){
   const yaw=player.root.rotation.y
   ray.setFromCamera(aimPointer(),camera.active)
   if(camera.aiming||!pointing()||!ray.ray.intersectPlane(ground,aim))aim.set(pos.x+Math.sin(yaw),pos.y,pos.z+Math.cos(yaw))
   if(loadout.use(skill,now)){
    network.cast(skill,aim.x,aim.z)
    if(skill==='kick')player.kick();else player.strike(0)
   }
  }else if(pointing()){
   ray.setFromCamera(aimPointer(),camera.active)
   if(ray.ray.intersectPlane(ground,aim)&&loadout.use(skill,now)){
    const at=castTarget(skill,pos.x,pos.z,aim.x,aim.z)
    network.cast(skill,at.x,at.z);player.strike(0)
    if(skill==='wave')waveFx.cast(pos.x,pos.z,at.x,at.z,player.root.rotation.y)
    else if(skill==='firework')fireworkFx.cast(at.x,at.z)
    else if(skill==='iceAge')castIceAge(pos.x,pos.y,pos.z)
    else if(skill==='blink'){
     // The flash goes off now where we will land; the server moves us there a moment later.
     const spot=blinkSpot({x:pos.x,z:pos.z,y:pos.y,flying:flight.flying},at.x,at.z,network.doors)
     castBlink(pos.x,pos.z,spot.x,spot.z,pos.y)
    }
    else if(skill==='lightning')fx.cast(at.x,at.z)
   }
  }
 }
 const phonePose=alive&&!riding&&!inBus&&!estateLift&&!flight.flying&&!diving
  ?photoCamera.open?(photoCamera.selfie?undefined:photoShot||now<photoShutterUntil?'shoot':'camera'):phone.open?'read':undefined
  :undefined
 if(playing){
  // Predict our own movement with the same collision rules the server uses.
  if(!alive||riding||inBus||seat||swept||flight.flying)swingCarry=swingCarryX=0
  if(alive&&self?.climbing){
   pos.lerp(cameraFocus.set(self.x,self.y,self.z),1-Math.exp(-25*dt))
   player.root.rotation.y=Math.PI;vy=0;history.clear()
  }else if(alive&&self?.swept){
   const blend=1-Math.exp(-18*dt);pos.x+=(self.x-pos.x)*blend;pos.z+=(self.z-pos.z)*blend;pos.y=self.y;vy=0;flight.flying=false
  }else if(alive&&estateLift){
   const follow=1-Math.exp(-24*dt)
   pos.lerp(cameraFocus.set(self?.x??pos.x,estateLift.y,self?.z??pos.z),follow);vy=0
  }else if(alive&&seat){pos.set(seat.x,seat.y,seat.z);player.root.rotation.y=seat.yaw;vy=0}
  else if(alive)for(let left=moveTime;left>1e-6;){
   const dt=Math.min(.05,left);left-=dt
   const direction=dodgeLeft>0?dodgeDirection:motion
   const boost=jet&&!swimming
   const paved=!swimming&&!jetBall&&onPath(pos.x,pos.z)?pathBoost:1
   const speed=dodgeLeft>0&&!jetBall?dodgeSpeed:(running?runSpeed*(boost?jetSet.run:swimming?swimSprint:1):walkSpeed*(boost?jetSet.walk:1))*paved*((self?.haste??0)>now-network.snapshotAt&&!swimming&&!flight.flying?skillRules.haste.moveMultiplier!:1)*(now<gunSlowUntil?gunSlow.factor:1)*(swimming?1:swampPace(pos.x,pos.z))
   const seat=self?.seat??-1,inCar=(self?.car??-1)>=0
   // 자율 주행 (the car drives itself): follow the server's car until a key takes over.
   if(inCar&&seat===0&&!riding?.display&&!(riding?.auto&&!gas&&!steer)){
    if(drive.id!==self!.car){
     drive.id=self!.car!;Object.assign(drive,{b1:!!riding?.b1,kind:riding?.kind??'car',x:riding?.x??pos.x,z:riding?.z??pos.z,yaw:riding?.yaw??0,
      speed:riding?.speed??0,vx:riding?.vx??0,vz:riding?.vz??0,spin:riding?.spin??0,cycle:riding?.cycle??0,
      pedaling:!!riding?.pedaling,standing:!!riding?.standing,pushCoast:!!riding?.pushCoast,
      backPushing:!!riding?.backPushing,reverseCycle:riding?.reverseCycle??0,parkSurf:riding?.parkSurf??0,course:riding?.course??-1})
    }
    // The server started the 크레이지 리버 run first: join it where it is.
    if((riding?.course??-1)>=0&&!((drive.course??-1)>=0))drive.course=riding!.course!
    driveCar(drive,gas,steer,dt,network.doors,false,undefined,running,motion)
    // Bounce off the others where we last saw them; the server moves them.
    if(isAquatic(drive))surfCraft(drive,waveFront,dt,network.doors)
    else bumpVehicles([drive,...network.cars.filter(c=>c.id!==drive.id&&!isAquatic(c)).map(c=>({...c}))],network.doors)
    pos.x=drive.x;pos.z=drive.z;pos.y=isAquatic(drive)?aquaticY(drive):carGround(drive)
   }else if(inCar){
    drive.id=-1
    if(riding){pos.x=riding.x;pos.z=riding.z;pos.y=isAquatic(riding)?aquaticY(riding):carGround(riding)}
   }else if(inBus){
    drive.id=-1
    const bus=network.cars.find(c=>c.id===busId)
    if(bus){busWalk(bus,busSpot,direction.x*speed*dt,direction.z*speed*dt);cars.busPoint(busId,busSpot.side,busSpot.along,pos)}
    vy=0
   }else{
    drive.id=-1
    slip.x=pos.x;slip.z=pos.z
    const step=rolling?rollStep(roller,gas,steer,dt,arsenal.stars("roller")):dodgeLeft>0?{x:direction.x*speed*dt,z:direction.z*speed*dt}:paintStep(slip,pos.y<.4?network.paint:[],network.id,direction.x*speed,direction.z*speed,dt)
    if(rolling)player.root.rotation.y=roller.yaw
    if(sliding>=0){
     // Carried down the slide's tube (the server moves us along the same path).
     sliding+=dt
     const at=rideAt(slideRide,sliding)
     pos.set(at.x,at.y,at.z);player.root.rotation.y=at.yaw;vy=0
     if(sliding>=waterRides[slideRide].duration){sliding=-1;vy=-1.5}
    }else if(diving){
     player.root.rotation.y=0
     moveAcross(pos,0,diveDrift(pos.z)*dt,network.doors)
    }else if(flight.flying&&mode){
     Object.assign(flight,{x:pos.x,y:pos.y,z:pos.z,vy})
     const heading=flightStep(flight,motion.x,motion.z,canAct&&input.climbHeld,descendHeld,now,dt,network.doors,mode,running)
     if(heading!==undefined)player.root.rotation.y=heading
     pos.set(flight.x,flight.y,flight.z);vy=flight.vy
    }else{
     walkTerrain(pos,step.x,step.z,dt,network.doors,dodgeLeft>0)
     if(swingCarry||swingCarryX){
      const fromX=pos.x,fromZ=pos.z,drag=Math.exp(-swingAirDrag*dt)
      moveAcross(pos,swingCarryX*dt,swingCarry*dt,network.doors)
      if(pos.x===fromX&&pos.z===fromZ)swingCarry=swingCarryX=0
      else{swingCarry*=drag;swingCarryX*=drag}
     }
     pushFromCars(pos,network.cars.filter(c=>!isAquatic(c)),network.doors)
    }
   }
   const onSlide=sliding>=0
   const surf=!flight.flying&&!inCar&&!inBus&&!diving&&!onSlide&&parkSurfStep(pos.x,pos.z,pos.y,waveFront,surfing,dt)
   surfing=!!surf
   if(surf){pos.x=surf.x;pos.z=surf.z;pos.y=surf.y;vy=0}
   const body={x:pos.x,z:pos.z,y:pos.y,vy,bounced:false}
   if(!flight.flying&&!inCar&&!inBus&&!surf&&!onSlide)fallFromFlight(body,dt,network.doors,descendHeld,tool==='umbrella'&&canAct&&input.toolHeld&&!diving&&!jetBall)
   pos.y=body.y;vy=body.vy
   if(vy===0||surf||swimming)swingCarry=swingCarryX=0
   if(diving&&(pos.y<=.1||vy===0&&onDiveDeck(pos)))diving=false
   if(body.bounced){player.bounce();audio.boing();shake=Math.max(shake,.12);world.bounceAt(pos.x,pos.z)}
  }
  if(roastFire>=0&&motion.lengthSq()<.01&&!seat&&!player.dancing){const f=campfires[roastFire];player.root.rotation.y=Math.atan2(f.x-pos.x,f.z-pos.z)}
  player.setSnack(self?.snack??null,roastFire>=0,roastFire>=0?Math.hypot(campfires[roastFire].x-pos.x,campfires[roastFire].z-pos.z):0)
  network.update(now,{x:motion.x,z:motion.z,gas,steer,yaw:player.root.rotation.y,run:running,dodge:dodging||jetToggle,attack:attacking||rayPressed||baseballReady&&actions.attack,beamHeld:(rayReady||bowReady||baseballReady||aimReady&&auto)&&input.attackHeld,beamRelease:(rayReady||baseballReady)&&actions.attackReleased,
   rayAim,rayPitch,phonePose,
   jump:space||rideJump,fire:seat?.kind==='cannon'&&canAct&&input.climbHeld||undefined,flightUp:canAct&&input.climbHeld,flightDown:descendHeld,interact:interacting,board:interacting&&boarding||undefined,useYaw,vehicleSeat:requestedSeat,horn,hornTap,highBeam:highBeams?highBeam:undefined,weapon,rolling,tool:inventory.tool==='portal'?'portal':tool,toolUse:!snackHeld&&canAct&&actions.tool&&!rolling&&!jetBall,toolHeld:!snackHeld&&canAct&&input.toolHeld&&(tool==='magnet'||tool==='umbrella'||!!secondary)||undefined,toolAim:!snackHeld&&canAct&&actions.tool&&tool==='portal'?portalAim():undefined,roast:roasting||undefined,eat:eating||undefined,dialogNext:talkDialog.presses})
  if(self&&network.version!==seenVersion){
   seenVersion=network.version
   const fresh=onlineId!==self.id
   const leftLift=wasInLift&&!estateLift
   wasInLift=!!estateLift
   if(!fresh&&baseballCharged&&self.weapon===weapon&&self.attack!==baseballAttackSeen){
    player.strike(self.combo);if(isHammer(weapon))audio.swing(true);else audio.baseballSwing(self.combo===3)
   }
   baseballAttackSeen=self.attack
   if(fresh){
    walkEase.set(0,0,0)
    diving=!!self.diving;surfing=!!self.surfing;sliding=self.sliding??-1;slideRide=self.ride??0
    flight.flying=!!self.flying;flight.thrust=self.flightBoost??0;flight.tap=-Infinity
    onlineId=self.id;lastGrants=self.grants??0;lastSlipped=self.slipped??0;lastWarp=self.warped??0;lastHit=self.hit;lastLanded=self.landed;lastHp=self.hp;cooldown=self.cooldown;dodgeLeft=0
    pos.x=self.x;pos.z=self.z;pos.y=self.y??0;vy=self.vy??0;swingCarry=self.swingCarry??0;swingCarryX=self.swingCarryX??0;history.clear()
    camera.update(pos,10)
   }else if((self.warped??0)!==lastWarp || (lastHp===0&&self.hp>0)){
    walkEase.set(0,0,0)
    diving=!!self.diving;surfing=!!self.surfing;sliding=self.sliding??-1;slideRide=self.ride??0
    flight.flying=!!self.flying;flight.tap=-Infinity
    lastWarp=self.warped??0;pos.set(self.x,self.y??0,self.z);vy=self.vy??0;swingCarry=self.swingCarry??0;swingCarryX=self.swingCarryX??0;dodgeLeft=0
    history.clear()
    if(self.swingJump){player.jump();audio.hop()}
    else if(self.seatWarp){player.hopFrom(oldX,oldY,oldZ,oldYaw,!seat)}
    else camera.update(pos,10)
   }else if(leftLift){
    pos.set(self.x,self.y,self.z);vy=self.vy??0;walkEase.set(0,0,0);history.clear()
   }else if(sliding>=0&&((self.sliding??-1)>=0||sliding<1.2)){
    // On a slide both sides follow the same path by the clock: correcting towards a position a
    // frame or two older (24 m/s) only shook us back and forth on every update. Instead the clock
    // keeps up with the server's (a hitch, or a hidden tab, leaves ours behind), and just after
    // Space the server may not have started us yet.
    const server=self.sliding??-1
    if(server>=0&&(self.ride??0)===slideRide&&(server-sliding>.15||sliding-server>1))sliding=server
    for(const sequence of history.keys())if(sequence<=self.ack)history.delete(sequence)
   }else if(sliding>=0){
    // The server's ride is over and ours is not: land where it put us.
    sliding=-1;pos.set(self.x,self.y??0,self.z);vy=self.vy??0;walkEase.set(0,0,0);history.clear()
   }else if(!estateLift){
    const sent=history.get(self.ack)
    if(sent&&sent.flying!==!!self.flying&&now-flight.tap>450&&mode&&sent.flying===flight.flying){
     flight.flying=!!self.flying;flight.thrust=self.flightBoost??0;pos.y=self.y;vy=self.vy??0
    }else if(sent&&sent.flying===!!self.flying){
     const pad=!flight.flying&&!riding&&!seat&&bounceAt(pos.x,pos.z)
     if(pad&&pad===bounceAt(self.x,self.z)){
      // A late height sample can point to a different part of the bounce. Keep our arc intact,
      // and only recover if prediction has stopped at the pad while the server is airborne.
      if(vy===0&&pos.y<=bouncePadTop+.03&&self.y>bouncePadTop+.35){
       walkEase.y=T.MathUtils.clamp(walkEase.y+pos.y-self.y,-1.4,1.4)
       pos.y=self.y;vy=self.vy??0
      }
     }else if(flight.flying||Math.abs(self.y-sent.y)>.65){
      const correction=(self.y-sent.y)*.4
      pos.y+=correction
      for(const [sequence,entry] of history)if(sequence>self.ack)entry.y+=correction
     }
    }
    if(inBus){
     // Walking inside is predicted in the bus's frame; only a big disagreement snaps us back.
     if(Math.hypot((self.busSide??0)-busSpot.side,(self.busAlong??0)-busSpot.along)>1.2){busSpot.side=self.busSide??0;busSpot.along=self.busAlong??0}
    }else if(!seat&&!self.climbing&&!self.swept)reconcile(self)
   }
   // An admin gave us something: reload the bag (weapons, skills, gold).
   if((self.grants??0)!==lastGrants){lastGrants=self.grants??0;void arsenal.load().then(()=>shop.refreshDojo({fist:arsenal.get('fist'),gear:arsenal.gear,skills:new Set<string>(arsenal.skills)}))}
   if((self.slipped??0)!==lastSlipped){if(lastSlipped>=0)player.slip();lastSlipped=self.slipped??0}
   if(self.hit!==lastHit){
    lastHit=self.hit;player.hit()
    const hitWeapon=self.hitWeapon,zap=(hitWeapon as string)==='lightning'
    if(hitWeapon==='fall'){
     shake=Math.max(shake,.32)
     audio.play(true)
    }else if(zap)shake=Math.max(shake,.6)
    else if((self.hitWeapon as string)==='wave')shake=Math.max(shake,.4)
    else if(hitWeapon==='katana')shake=Math.max(shake,.14)
    else if(hitWeapon==='baseball_bat'){shake=Math.max(shake,.34);audio.baseballImpact()}
    else if(hitWeapon==='jetBall'){shake=Math.max(shake,.31);audio.jetContact()}
    else{const hammer=isHammer(hitWeapon);shake=Math.max(shake,hammer?.5:.29);if(hammer)audio.hammerImpact(hitWeapon);else audio.play(true)}
   }
   if(self.landed!==lastLanded){
    lastLanded=self.landed
    const landedWeapon=self.weapon,hammer=isHammer(landedWeapon)
    if(landedWeapon==='katana')shake=Math.max(shake,.12)
    else if(landedWeapon==='baseball_bat'){shake=Math.max(shake,self.combo===3?.6:.27);audio.baseballImpact();hitstop=Math.max(hitstop,.08)}
    else{
     shake=Math.max(shake,hammer?.42:.23);if(hammer)audio.hammerImpact(landedWeapon);else audio.play(true)
     hitstop=Math.max(hitstop,hammer?.11:.07)
    }
   }
   if(self.hp>lastHp&&lastHp===0){cooldown=self.cooldown;dodgeLeft=0;attackState.attackReady=0;attackState.combo=0}
   lastHp=self.hp
  }
 }
 const others=network.players.filter(p=>p.id!==network.id)
 const snapshotElapsed=Math.max(0,now-network.snapshotAt)
 const inWardrobe=(p:PlayerSnapshot|undefined)=>{const s=seats[seatIndexForSnapshot(p)];return s?.kind==='wardrobe'||!!s?.tent}
 const isHidden=(p:PlayerSnapshot|undefined)=>inWardrobe(p)||(p?.stealth??0)>snapshotElapsed
 const visibleOthers=others.filter(p=>!isHidden(p))
 const known=new Set(others.map(p=>p.id))
 for(const [id,remote] of remotes)if(!known.has(id))removeRemote(id,remote)
 const playerSnapshotAge=Math.min(.1,Math.max(0,(now-network.snapshotAt)/1000))
 for(const snapshot of others)updateRemote(snapshot,dt,playerSnapshotAge)
 if(drive.id<0)driveEase.set(0,0,0)
 else driveEase.multiplyScalar(Math.exp(-7*dt))
 drawnCar.set(pos.x+driveEase.x,pos.y,pos.z+driveEase.z)
 // Vehicles (and campfires, the playground, waterfalls… in World) are drawn as far as the view reaches:
 // the telescope and the 3D view see far off, the top view only around where it looks.
 const carView=camera.scoping?{x:camera.telescope.position.x,z:camera.telescope.position.z,reach:camera.telescope.far}
  :camera.aiming?{x:camera.eye.position.x,z:camera.eye.position.z,reach:camera.eye.far}
  :{x:camera.focus.x,z:camera.focus.z,reach:Math.max(85,camera.groundReach()+12)}
 network.farView=camera.scoping
 cars.update(network.cars,dt,drive.id,drawnCar,drive.yaw+driveEase.y,network.players,drive,inBus?busId:riding&&hasCabin(riding)?riding.id:-1,carView,snapshotElapsed/1000)
 world.setSight(carView.x,carView.z,carView.reach)
 // Whoever stands in a bus moves with the bus as it is drawn this frame.
 if(inBus&&playing&&alive)cars.busPoint(busId,busSpot.side,busSpot.along,pos)
 for(const snapshot of others){
  const remote=remotes.get(snapshot.id)
  if(!remote)continue
  if((snapshot.bus??-1)<0||(snapshot.car??-1)>=0){remote.busSide=remote.busAlong=undefined;continue}
  const k=remote.busSide===undefined?1:1-Math.exp(-17*dt)
  remote.busSide=(remote.busSide??snapshot.busSide??0)+((snapshot.busSide??0)-(remote.busSide??0))*k
  remote.busAlong=(remote.busAlong??snapshot.busAlong??0)+((snapshot.busAlong??0)-(remote.busAlong??0))*k
  cars.busPoint(snapshot.bus!,remote.busSide,remote.busAlong,remote.avatar.root.position)
 }
 // The camera follows the vehicle as it is drawn this frame (not the raw snapshot a passenger gets),
 // so the 3D view does not judder while riding.
 if(inBus||riding||seat||swept||!alive)walkEase.set(0,0,0)
 else walkEase.multiplyScalar(Math.exp(-12*moveTime))
 if(walkEase.y<0&&bounceAt(pos.x+walkEase.x,pos.z+walkEase.z))
  walkEase.y=Math.max(walkEase.y,Math.min(0,bouncePadTop-pos.y))
 drawnPlayer.copy(pos).add(walkEase)
 if(walkEase.lengthSq()>.0001&&!clearAt(drawnPlayer.x,drawnPlayer.z,network.doors,drawnPlayer.y)){
  walkEase.set(0,0,0);drawnPlayer.copy(pos)
 }
 const viewFocus=(self?.car??-1)>=0&&cars.rootPosition(self!.car!,cameraFocus)?cameraFocus:drawnPlayer
 camera.update(viewFocus,dt,flight.flying&&mode==='iron',network.doors)
 if(shake>0){
  // A few slow, quickly fading swings rather than a long buzz (fast shaking felt dizzy).
  shake=Math.max(0,shake-dt*(1.8+shake*2.5))
  camera.view.position.addScaledVector(right,Math.sin(now*.042)*shake*.8)
  camera.view.position.y+=Math.cos(now*.05)*shake*.3
  camera.view.updateMatrixWorld()
 }
 const showCutaway=!camera.looking
 world.setViewer(pos.x,pos.z,pos.y,showCutaway,camera.aiming&&!camera.scoping)
 for(const snapshot of others){
  const remote=remotes.get(snapshot.id)
  if(!remote)continue
  const at=remote.avatar.root.position,marker=world.actorFloorMarker(at)
  if(marker)marker.height=groundAt(at.x,at.z,marker.height+.18,network.doors)+.13
  remote.floorMarker=marker
  remote.avatar.root.visible=!marker&&!behindCutWall(at)&&!inWardrobe(snapshot)&&(snapshot.car??-1)<0&&!cars.isCamperRising(snapshot.id)
 }
 const placeLabel=(element:HTMLElement,at:T.Vector3,snapshot?:PlayerSnapshot,floorHeight?:number)=>{
  projected.copy(at);projected.y+=(snapshot?.jetBall?1.51:2.06)*duckScale
  const car=snapshot?.car??-1,seatIndex=snapshot?.seat??0
  const riding=floorHeight===undefined&&car>=0&&cars.labelPosition(car,seatIndex,projected)
  if(floorHeight!==undefined)projected.y=floorHeight
  projected.project(camera.active)
  element.hidden=behindCutWall(at)||Math.abs(projected.x)>1||Math.abs(projected.y)>1||projected.z>1
  element.style.left=((projected.x+1)*innerWidth/2)+'px'
  element.style.top=((1-projected.y)*innerHeight/2-(riding?seatIndex*17:0))+'px'
  element.classList.toggle('car-label',riding)
 }
 const wornLook:HudLook|null=inventory.clothing.hat==='ironHelmet'?'jarvis':inventory.clothing.face==='aiGlasses'?'lens':null
 map.setPingable(wornLook!==null)
 const hudLook=playing&&!pickerOpen&&alive?wornLook:null,jarvisOn=hudLook!==null
 if(dt>0){
  const step=speedReady?speedFrom.distanceTo(pos):0
  if(step<40)speedNow=T.MathUtils.damp(speedNow,step/dt,8,dt)
  speedFrom.copy(pos);speedReady=true
  if(speedNow<.05)speedNow=0
 }
 // AI 안경 and 자비스 see players and NPCs out to 150 m only (the ping shows at any distance).
 const scanned=hudLook?visibleOthers.filter(p=>Math.hypot(p.x-pos.x,p.z-pos.z,(p.y??0)-pos.y)<=aiGlassesRange):visibleOthers
 jarvis.update(hudLook,scanned,camera.active,pos,(snapshot,out)=>{
  const remote=remotes.get(snapshot.id)
  if(remote?.floorMarker){out.copy(remote.avatar.root.position).setY(remote.floorMarker.height);return}
  if((snapshot.car??-1)>=0&&cars.labelPosition(snapshot.car!,snapshot.seat??0,out))return
  if(remote)out.copy(remote.avatar.root.position)
  else out.set(snapshot.x,snapshot.y,snapshot.z)
  out.y+=2.06*duckScale
 },speedNow,map.ping,id=>remotes.get(id)?.floorMarker?.label)
 for(const snapshot of others){
  const remote=remotes.get(snapshot.id)
  if(!remote)continue
  // The 허수아비 is taller than a duck: its name goes above its hat, the damage count at its feet.
  const at=snapshot.npc==='dummy'?labelSpot.copy(remote.avatar.root.position).setY(remote.avatar.root.position.y+.75):remote.avatar.root.position
  const floor=remote.floorMarker
  if(floor){if(remote.label.dataset.floor!==floor.label)remote.label.dataset.floor=floor.label}
  else if(remote.label.dataset.floor!==undefined)delete remote.label.dataset.floor
  // 던전 monsters on another floor keep their names to themselves (a hall full of them otherwise).
  const farNpc=!!snapshot.npc&&Math.hypot(at.x-pos.x,at.z-pos.z,at.y-pos.y)>npcLabelRange
  if(jarvisOn||farNpc||isHidden(snapshot)||floor&&snapshot.monster)remote.label.hidden=true;else placeLabel(remote.label,at,snapshot,floor?.height)
  if(remote.tally){
   if(floor||isHidden(snapshot))remote.tally.hidden=true
   else placeLabel(remote.tally,labelSpot.copy(remote.avatar.root.position).setY(remote.avatar.root.position.y-1.95),snapshot)
  }
 }
 // The center's bots: name tags only while you are inside on the ground floor (walls hide them otherwise).
 const inCenter=insideBuilding(center,pos.x,pos.z)&&pos.y<storey-.5
 for(const {bot,label} of clerkBots){
  bot.root.visible=!behindCutWall(bot.root.position)
  bot.animate(dt,false)
  if(jarvisOn||!inCenter)label.hidden=true;else placeLabel(label,bot.root.position)
 }
 dealerView.bot.root.visible=!behindCutWall(dealerView.bot.root.position)
 dealerView.bot.animate(dt,false)
 const mineDistance=Math.hypot(pos.x-mine.x,pos.z-mine.z)
 quarry.update(mineDistance,dt,network.players,self?.veinState)
 if(jarvisOn||mineDistance>32)oreLabel.hidden=true
 else placeLabel(oreLabel,quarry.duck.root.position,undefined,4.2)
 if(jarvisOn||mineDistance>32)smithLabel.hidden=true
 else placeLabel(smithLabel,quarry.seller.root.position,undefined,4.2)
 if(!jarvisOn&&self&&(self.miningLeft||self.mined)){
  const find=self.mined&&ores[self.mined]
  const progress=find?100:100*(1-(self.miningLeft??0)/(self.miningDuration||3000))
  digLabel.style.setProperty('--fill',progress+'%')
  digLabel.classList.toggle('found',!!find)
  digLabel.textContent=find?find.name+' +1 · '+find.price+'G':'채굴 '+Math.floor(progress)+'%'
  placeLabel(digLabel,pos,undefined,pos.y+3.15)
 }else digLabel.hidden=true
 if(traderView){
  traderView.duck.animate(dt,false)
  const near=Math.hypot(pos.x-traderView.duck.root.position.x,pos.z-traderView.duck.root.position.z)<26
  traderView.duck.root.visible=near||Math.hypot(pos.x-traderView.duck.root.position.x,pos.z-traderView.duck.root.position.z)<120
  if(jarvisOn||!near)traderView.label.hidden=true;else placeLabel(traderView.label,traderView.duck.root.position)
  if(hideShop.open&&!near)hideShop.close()
 }
 if(jarvisOn||!inDealerShop(pos.x,pos.z)||pos.y>2)dealerView.label.hidden=true;else placeLabel(dealerView.label,dealerView.bot.root.position)
 selfCarLabel.hidden=(!self?.title&&(self?.car??-1)<0)||isHidden(self)
 if(!selfCarLabel.hidden&&self){selfCarLabel.textContent=titledName(self);placeLabel(selfCarLabel,pos,self)}
 for(const [id,bubble] of bubbles){
  const at=id===network.id?drawnPlayer:remotes.get(id)?.avatar.root.position
  bubble.lines=bubble.lines.filter(line=>{if(at&&now<=line.until)return true;line.element.remove();return false})
  if(!bubble.lines.length){bubble.element.remove();bubbles.delete(id);continue}
  const speaker=id===network.id?self:others.find(p=>p.id===id)
  if(isHidden(speaker)){bubble.element.hidden=true;continue}
  placeLabel(bubble.element,at!,speaker,remotes.get(id)?.floorMarker?.height)
  // With the 자비스 / AI 안경 view on, the bubble goes above that player's health card.
  if(jarvisOn&&id!==network.id){const lift=jarvis.lift(id);if(lift>0)bubble.element.style.top=(parseFloat(bubble.element.style.top)-lift)+'px'}
 }
 for(const [id,pop] of pops){
  const at=id===network.id?drawnPlayer:remotes.get(id)?.avatar.root.position
  if(!at||now>pop.until){pop.element.remove();pops.delete(id);continue}
  const source=id===network.id?self:others.find(p=>p.id===id)
  if(isHidden(source)){pop.element.hidden=true;continue}
  placeLabel(pop.element,at,source,remotes.get(id)?.floorMarker?.height)
  if(jarvisOn&&id!==network.id){const lift=jarvis.lift(id);if(lift>0)pop.element.style.top=(parseFloat(pop.element.style.top)-lift)+'px'}
 }
 fountainCoins.update(network.coins,network.version,now,event=>{
  const thrower=event.player===network.id?player:remotes.get(event.player)?.avatar
  thrower?.tossCoin()
 })
 hitstop=Math.max(0,hitstop-dt)
 const shot=self?.fireFlash??0,beaming=!!self?.beaming
 if(self&&(shot!==localFlash||beaming&&!localBeam))audio.repulsor(beaming)
 player.setRepulsor(beaming,shot!==localFlash&&shot>0,rayPoint??repulsorDirection(network.id))
 localFlash=shot;localBeam=beaming
 const ironPhase=flight.flying&&mode==='iron'?(flight.thrust>.22?2:1):0
 if(ironPhase>ironSound)audio.jetIgnition(ironPhase===2)
 ironSound=ironPhase
 player.setFlying(flight.flying,mode==='iron',flight.thrust)
 player.setDiving(diving,vy);player.setSwimming(swimming&&running)
 player.setSurfing(surfing||!!self?.swept||sliding>=0)
 player.setRidePitch(sliding>=0?rideAt(slideRide,sliding).pitch:0)
 if(player.setJetBall(jetBall)){
  audio.jetRoll(jetBall)
  dodgeLeft=0;queuedAttack=0
 }
 // Legs walk only when the duck walks: drifting in a current or hovering on the bamboo copter
 // moves it without a step.
 const stepping=(self?.car??-1)>=0||(!diving&&!surfing&&!flight.flying&&(motion.lengthSq()>.01||rolling||dodgeLeft>0))
 const moving=stepping&&Math.hypot(pos.x-oldX,pos.z-oldZ)>.004
 const season=winterWeather(network.winterAt?network.winterMs+Math.max(0,now-network.winterAt):Date.now())
 world.winter.update(dt,season,pos,camera.active);map.setSnow(season.cover)
 if(playing&&season.cover>.08){
  const track=(id:string,x:number,y:number,z:number,walking:boolean,glide=false)=>{
   if(Math.hypot(x-pos.x,z-pos.z)>42)return
   // Robots float a little above the ground: allow that much and draw a line, not feet.
   const grounded=walking&&y>=-.05&&Math.abs(y-groundAt(x,z,y+.12,network.doors))<(glide?.6:.14)
   world.winter.track(id,x,glide?groundAt(x,z,y+.12,network.doors):y,z,grounded,glide)
  }
  track(network.id||'self',pos.x,pos.y,pos.z,moving&&!riding&&!inBus&&!seat&&alive&&!flight.flying)
  for(const other of others)track(other.id,other.x,other.y??0,other.z,other.moving&&other.hp>0&&!other.flying&&(other.car??-1)<0&&(other.bus??-1)<0&&(other.sitting??-1)<0,other.npc==='citizen'||(other.npc==='custom'&&!!other.robot))
  for(const car of network.cars){
   if(isAquatic(car))continue
   const sample=drive.id===car.id?drive:car
   if(Math.hypot(sample.x-pos.x,sample.z-pos.z)>42)continue
   const s=Math.sin(sample.yaw),c=Math.cos(sample.yaw)
   // A line under every tyre, where the model's wheels really are and as wide as they are.
   const tires=cars.tireSpots(car.id)??[{x:0,z:0,width:.15}]
   tires.forEach((tire,i)=>{
    const x=sample.x+c*tire.x+s*tire.z,z=sample.z-s*tire.x+c*tire.z
    const y=groundAt(x,z,1.6,network.doors)
    world.winter.wheel('wheel:'+car.id+':'+i,x,z,y>0||waterDepth(x,z)<.2?y:null,tire.width)
   })
  }
 }
 iceBlocks.show(network.id||'self',pos,frozen?(self?.frozen??0)/1000:0)
 player.setPhonePose(phonePose)
 player.carrying=!!self?.carrying
 if(self?.heldBy){pos.set(self.x,self.y??0,self.z);vy=0;history.clear()}
 miningPose(player,self)
 player.showRespawnShield(self?.shieldLeft)
 player.animate(frozen?0:hitstop>0?dt*.06:dt,moving,running,self?.hp===0)
 const rewindTarget=tool==='rewind'&&alive?network.toys.rewindPreview:undefined
 rewindSilhouette.update(now,player.root,playing&&network.state==='online'&&arsenal.gear.has('rewind'),rewindTarget,network.snapshotAt,renderer)
 let rush=jetBall&&running&&alive&&moving&&motion.lengthSq()>.01?1:0
 for(const other of others){
  if(other.jetBall&&other.running&&other.moving&&other.hp>0)
   rush=Math.max(rush,.72*nearTo(other.x,other.z,24))
 }
 audio.jetRush(playing&&!document.hidden&&document.hasFocus()?rush:0)
 const pianoNotes=world.piano.update(dt,pos,playing&&alive&&!riding&&!inBus&&!seat&&!flight.flying,others)
 const estate=estateAt(pos.x,pos.z)
 if(estate&&network.mansion.water[estate.index*mansionFixtures.length+mansionMusic]&&Math.abs(pos.y-mansion.upper)<1.35&&pos.z>estate.z+9.55&&pos.x>estate.x+5.01&&pos.x<estate.x+10.87){
  const box=mansionFixtures[mansionMusic],volume=Math.max(0,1-Math.hypot(pos.x-box.x-estate.dx,pos.z-box.z-estate.dz)/6.5)
  const time=network.winterAt?network.winterMs+Math.max(0,now-network.winterAt):Date.now()
  const phrase=[69,76,81,76,72,79,84,79,67,74,79,74,71,76,83,76]
  const beat=Math.floor(time/310)
  if(time%310<188)pianoNotes.set(phrase[beat%phrase.length],.46*volume)
  if(beat%4===0&&time%310<275)pianoNotes.set(phrase[beat%phrase.length]-12,.21*volume)
 }
 audio.piano(playing&&!document.hidden&&document.hasFocus()?pianoNotes:undefined)
 player.root.visible=network.state!=='locked'&&network.state!=='replaced'&&!inWardrobe(self)&&(self?.car??-1)<0&&!cars.isCamperRising(network.id)
 world.setDoors(network.doors,dt)
 world.setProps(network.props,dt,now)
 dayNight.setKnocked(network.props.map(p=>p[0]))
 {
  const day=dayTime(now);dayNight.update(day,camera.focus,now)
  const hours=((day%1)+1)%1*24,text=(dayNight.night>.5?'🌙 ':'☀️ ')+String(Math.floor(hours)).padStart(2,'0')+':'+String(Math.floor(hours%1*60)).padStart(2,'0')
  if(text!==shownClock){shownClock=text;clockLabel.textContent=text}
 }
 world.mansion?.setViewer(pos.x,pos.y,pos.z,network.mansion,network.doors,now,dt,showCutaway,dayNight.night)
 world.mansion?.setMirrors(camera.aiming,pos.x,pos.y,pos.z,[...world.villas.mirrors,...world.apartments.mirrors])
 world.villas.update(pos.x,pos.y,pos.z,network.doors,network.mansion.villaWater,now,dt,showCutaway)
 world.observatory.update(pos.x,pos.y,pos.z,network.mansion.observatoryElevator,observatoryRider,now,dt,showCutaway)
 world.apartments.update(pos.x,pos.y,pos.z,network.doors,network.mansion.apartmentElevators,estateLift?apartmentOfSite(network.mansion.liftSite):-1,dt,showCutaway)
 world.apartments.updateTelevisions(network.mansion.apartmentTv,now)
 if(playing){
  plazaLock.hidden=!network.locked
  // The name card follows a nickname chosen now or changed by an admin.
  if(self&&self.name!==shownName){shownName=self.name;document.querySelector('#hud-name')!.textContent=self.name}
  const napText=network.nap&&!seat?.tent?`💤 잠수 보상 ${network.nap.gold.toLocaleString('ko-KR')} / ${network.nap.max.toLocaleString('ko-KR')} G`:''
  if(napText!==shownNap){shownNap=napText;napMeter.textContent=napText;napMeter.hidden=!napText;napMeter.classList.toggle('full',!!network.nap&&network.nap.gold>=network.nap.max)}
  {const mine=network.home?.mine?.id;map.setMyHome(mine?homeMark(mine,'내 집 · '+homeShortName(mine)):null)}
  if(shownGold!==network.gold){shownGold=network.gold;goldLabel.textContent=shownGold===null?'— G':BigInt(shownGold).toLocaleString('ko-KR')+' G'}
  const mapYaw=riding?(drive.id===riding.id?drive.yaw:riding.yaw):player.root.rotation.y
  // The map turns so the screen's right (the camera's) points right on it, as you see the ground.
  // In the U view the camera swings with every mouse move: the map holds still and the arrow turns.
  if(!camera.looking)map.turn=-Math.atan2(right.z,right.x)
  {
   // 자율 주행 on the map: at the 사이버트럭's wheel, or riding while my 비서봇 drives.
   const driver=riding&&network.players.find(p=>p.car===riding.id&&p.seat===0&&p.hp>0)
   const mine=!!riding&&(self?.seat===0&&selfDriving(riding)||(driver?.npc==='assistant'&&!!driver.assistant?.mine||driver?.npc==='aiduck'&&!!driver.aiduck?.mine))
   inTaxi=riding?.kind==='taxi'&&self?.seat!==0
   const canSetTaxiDestination=inTaxi&&riding?.taxi?.mode!=='settle'
   map.setDrivable(mine||canSetTaxiDestination,riding?.auto??null)
   const pickup=network.cars.find(c=>c.taxi?.caller===network.id&&c.taxi.mode==='pickup')
   const owedTaxi=network.cars.find(c=>c.taxi?.passenger===network.id&&['suspect','settle','chase','shoot'].includes(c.taxi.mode))
   taxiMeter.update(inTaxi?riding?.taxi??null:owedTaxi?.taxi??null,inTaxi,network.id,pickup?Math.round(Math.hypot(pickup.x-pos.x,pickup.z-pos.z)):undefined)
  }
  // 네트워크: people beyond what is sent in full show on the map from their once-a-second spots.
  const farMarks=network.far.filter(f=>!known.has(f[0])&&f[0]!==network.id).map(([id,x,z,npc])=>({id,x,z,yaw:0,npc:npc?'npc':undefined}))
  map.update(now,{id:network.id,x:pos.x,z:pos.z,yaw:mapYaw},farMarks.length?[...visibleOthers,...farMarks]:visibleOthers,network.state,network.playerCount,self?.hp??maxHealth,self?.respawn??0,self?.maxHp??maxHealth,self?.shieldLeft)
  const rule=weapons[weapon],last=(baseballCharged?self?.combo??0:attackState.combo)+1>=comboHits(weapon,arsenal.stars(weapon))
  const recover=(last?rule.recover:rule.chain)/1000
  hotbar.tool(tool,tool==='bamboo'?flight.bambooCharge:((tool==='arrow'?self?.arrowLeft:tool==='hook'?self?.hookLeft:self?.toolLeft)??0)/1000,!!self?.umbrella||flight.flying&&mode==='bamboo'||tool==='magnet'&&!!network.toys.magnets.some(m=>m.who===network.id))
  hotbar.skills(loadout.slots,s=>loadout.left(s,now))
  const rayLeft=(self?.repulsorLeft??0)/1000,rayTotal=(self?.repulsorTotal??(arsenal.stars(weapon)?repulsor.beam.cooldown:repulsor.bolt.cooldown))/1000
  const attackLeft=Math.max(0,(attackState.attackReady-now)/1000,weapon==='rifle'?(self?.rifleLeft??0)/1000:auto?(reload??0)/1000:baseballCharged?Math.max(0,(self?.baseballLeft??0)-snapshotElapsed)/1000:0)
  hotbar.update(weapon,arsenal.stars(weapon),weapon==='repulsor'?rayLeft:attackLeft,weapon==='repulsor'?rayTotal:auto&&reload?magazine(isCompactGun(weapon)?weapon:'ak47',arsenal.stars(weapon)).reload/1000:recover)
  hotbar.jetMode(jet,jetBall,self?.jetLeft??0,cooldown,dodgeCooldown)
  input.showBallToggle(jet,jetBall)
  const liftHint=estateLift?(estateLift.phase==='open'?'문으로 걸어서 하차 · E로 층 선택':'엘리베이터 '+(estateLift.phase==='moving'?'이동 중':estateLift.phase==='opening'?'문 열리는 중':'대기 중')):''
  const scope=usableTelescope(pos,self)
  const viewHint=!camera.aiming&&atObservatoryDeck(pos.x,pos.y,pos.z)?'바람 전망대 · U로 3D 전망 보기':''
  const terrain=liftHint||viewHint||(sliding>=0?waterRides[slideRide].name+' · 슝~':rideStartAt(pos)>=0&&!flight.flying?waterRides[rideStartAt(pos)].name+' 출발점 · Space로 출발':(riding?.course??-1)>=0?'크레이지 리버 · 급류 타는 중!':riding&&(riding.kind==='raft'||riding.kind==='tube')&&Math.hypot(riding.x-raftStart.x,riding.z-raftStart.z)<8?'크레이지 리버 · 컨베이어 아래로 들어가면 출발':onDiveDeck(pos)&&!diving&&!flight.flying?'다이빙대 끝 · Space로 다이빙':onDiveBoard(pos)&&!diving&&!flight.flying?'다이빙대 · 끝까지 걸어가면 다이빙할 수 있어요':onLadder(pos)?'사다리 · 붙어 있으면 올라가요':bounceAt(pos.x,pos.z)?'점프하면 계속 튀어요':springAt(pos.x,pos.z)?'회복 온천':mudAt(pos.x,pos.z)?'진흙탕 · 이동이 느려져요':parkCurrent(pos.x,pos.z)?'유수풀 · 물살을 따라 한 바퀴':riverFlow(pos.x,pos.z,swimming)?'물살 · 움직이지 않아도 흘러가요':inCircle(pos.x,pos.z,windField)?'바람길 · 점프하면 옆으로 밀려요':'')
  const onFoot=network.state==='online'&&!diving&&!riding&&!seat&&!flight.flying&&!swept&&!estateLift&&!mansionControls.garageOpen
  const busEnter=onFoot&&!inBus&&network.cars.some(c=>isBus(c)&&atBusDoorOutside(pos,c)&&Math.abs(c.speed??0)<4)
  const cabin=inBus?network.cars.find(c=>c.id===busId):undefined
  const busExit=onFoot&&!!cabin&&hasCabin(cabin)&&atBusDoorInside(busSpot,cabin)
  const camperEnter=onFoot&&!inBus&&network.cars.some(c=>c.kind==='camper'&&canEnterCamper(pos,c))
  const occupied=new Set(network.players.filter(p=>p.hp>0&&p.car===busId).map(p=>p.seat??0))
  if(cabin)for(const index of [0,1])if(!canTakeSeat(cabin,index))occupied.add(index)
  // Buses and campers: F at the door gets in and out, E sits down inside and gets up again.
  const camperUse=onFoot&&cabin?.kind==='camper'?camperTarget(cabin,busSpot,occupied,useYaw,'use'):undefined
  const camperRest=!!riding&&hasCabin(riding)
  const busSeat=onFoot&&inBus&&isBus(cabin)?busSeatNear(busSpot,occupied,cabin,useYaw):-1
  const target=onFoot&&!inBus?chooseInteraction({id:network.id,x:pos.x,y:pos.y,z:pos.z},network.players,network.doors,useYaw,network.cars):undefined
  const vehicle=onFoot&&!inBus&&!busEnter&&!camperEnter?chooseVehicle(pos,network.cars,network.players,network.doors,useYaw,canTakeSeat):undefined
  const dropping=onFoot&&snackHeld&&!keepsHeld(target?.kind)
 // E: seats, things to use, bus doors. F: boarding, getting off any vehicle, a bus seat from the aisle.
 const action=!!(scope||seat||target||dropping||camperUse||busSeat>=0||camperRest||nearLiftPanel&&!mansionControls.panelOpen)
  const ladder=onFoot&&!inBus&&!target&&treeHouses.some(h=>Math.abs(pos.x-h.x)<1.35&&Math.abs(pos.z-h.z-3.5)<2&&(Math.abs(pos.y)<.4||Math.abs(pos.y-h.y)<.4))
  const info=ladder||rayPitch||flight.flying&&mode==='iron'||snackHeld||!!riding||inBus
  const fKey=!!(vehicle||riding&&!camperRest||busEnter||camperEnter||busExit)
  const movingCamper=busExit&&cabin?.kind==='camper'&&Math.hypot(cabin.speed??0,cabin.vx??0,cabin.vz??0)>1.2
  input.showBoard(!!riding||inBus,canAct&&alive&&fKey&&!movingCamper)
  prompt.hidden=!alive||!(action||fKey||terrain||info)
  usePrompt.hidden=!(action||info||!fKey&&terrain)
  useKey.hidden=!action
  boardPrompt.hidden=!fKey
  if(riding)boardText.textContent='내리기'
  else if(busExit)boardText.textContent=cabin?.kind==='camper'&&Math.hypot(cabin.speed??0,cabin.vx??0,cabin.vz??0)>1.2?'정차 후 내리기':vehicleName(cabin?.kind)+'에서 내리기'
  else if(busEnter)boardText.textContent='버스 타기'
  else if(camperEnter)boardText.textContent='캠핑카 타기'
  else if(vehicle){
   const craft=network.cars.find(car=>car.id===vehicle.id)
   boardText.textContent=vehicleName(craft?.kind)+(craft&&isTube(craft)?'':' '+seatLabel(vehicle.seat))+' 타기'
  }
  if(nearLiftPanel)promptText.textContent=estateLift?.phase==='open'?'층 선택 · 문으로 걸어서 하차':'엘리베이터 층 선택'
  else if(scope)promptText.textContent='망원경 보기 · '+scope.label
  else if(seat?.tent)promptText.textContent='텐트에서 자는 중 💤 · 일어나기'
  else if(target?.kind==='seat'&&seats[target.id].tent)promptText.textContent='텐트에 들어가 자기'
  else if(ladder)promptText.textContent=pos.y<1?'사다리 쪽으로 걸어서 올라가기':'사다리 쪽으로 걸어서 내려가기'
  else if(seat?.kind==='wardrobe')promptText.textContent='옷장에서 나오기'
  else if(target?.kind==='seat'&&seats[target.id].kind==='wardrobe')promptText.textContent='옷장에 숨기'
  else if(seat?.kind==='bench'&&self?.snack!=null)promptText.textContent='일어나기 · '+roastName(self.snack)+' · '+(roastFire>=0?'굽는 중…':'우클릭 꾹: 굽기')
  else if(seat)promptText.textContent=seat.nap?'일어나기 · 이불 덮고 잠수 중 💤':seat.kind==='bed'?'일어나기 · 푹 쉬는 중 💤':seat.kind==='horse'?'내리기 · 회전목마 타는 중':seat.kind==='swing'?'내리기 · W/S로 힘 모으기 · Space로 뛰어내리기':seat.kind==='seesaw'?'내리기 · 아래에서 Space로 밀기':seat.kind==='spinner'?'내리기 · A 반시계 / D 시계 · 돌 때 Space로 날아가기':seat.kind==='cannon'?'내리기 · A/D 방향 · W/S 높이(멀리·가까이) · Space 누르고 있으면 발사':seat.kind==='cafeChair'&&seat.table!==undefined&&cafeTables[seat.table].game?'일어나기 · '+gameNames[cafeTables[seat.table].game!]+'에서 빠짐':'일어나기'
  else if(riding?.kind==='dolphin')promptText.textContent='돌고래 튜브'
  else if(camperRest)promptText.textContent='일어나기 · '+(isBus(riding)?'버스 '+busSeatName(self?.seat??0):seatLabel(self?.seat??0,riding))+(self?.seat===0?(canBeam(riding)?' · H 상향등':'')+(honk?' · Space 경적':''):'')
  else if(busSeat>=0)promptText.textContent=busSeatName(busSeat)+'에 앉기'
  else if(camperUse?.kind==='light')promptText.textContent=cabin?.cabinLight===false?'실내등 켜기':'실내등 끄기'
  else if(camperUse?.kind==='seat')promptText.textContent=seatLabel(camperUse.seat,cabin)+(camperBedSeat(cabin,camperUse.seat)?'에 눕기':'에 앉기')
  else if(inBus)promptText.textContent=vehicleName(cabin?.kind)+' 안 · 좌석 옆에서 E로 앉기'
  else if(dropping&&cocoaHeld)promptText.textContent='버리기 · '+heldTreatText(self)
  else if(dropping)promptText.textContent='버리기 · '+roastName(self?.snack??0)+' · '+(roastFire>=0?'굽는 중…':roasting?'불 가까이 가요':'우클릭 꾹: 굽기')+' · 좌클릭: 먹기'
  else if(riding)promptText.textContent=(specOf(riding).seats===1?vehicleName(riding.kind):isBus(riding)?'버스 '+busSeatName(self?.seat??0):seatLabel(self?.seat??0,riding))+(canBeam(riding)&&self?.seat===0?' · H 상향등':'')+(honk?' · Space 경적':riding.kind==='bicycle'?' · Shift 전력 페달':'')
  else if(target?.kind==='door'){
   const name=estates.some(e=>target.id===firstMansionDoor+e.index*mansionDoors.length+mansionBookcaseDoor)?'책장':'문',home=homeOfHouse(target.id)
   promptText.textContent=home&&network.home?.locked.includes(home)?homeLabel(home)+' · 주인이 허락한 사람만 들어가요 🔒':name+(network.doors[target.id]?' 닫기':' 열기')
  }
  else if(target?.kind==='hall'){
   const hall=halls[target.id]
   promptText.textContent=shop.open?'창 닫기':hall.kind==='realty'?'부동산 오리와 집 계약':hall.kind==='dojo'?'곰 사범에게 수련하기':hall.kind==='apparel'?'옷가게 오리에게 옷 구경':'마법사 오리에게 스킬 배우기'
  }
  else if(target?.kind==='parking'){
   const spot=parkingSpots[target.id]
   promptText.textContent=network.home?.mine?.id===spot.home?(shop.open?'창 닫기':'주차칸에 내 차 꺼내기'):spot.label+(spot.label.endsWith('칸')?'':' 주차칸')+' · 주인 전용'
  }
  else if(target?.kind==='fountain')promptText.textContent='동전 던지기 · 1G'
  else if(target?.kind==='campfire')promptText.textContent=network.fires[target.id]?'모닥불 끄기':'모닥불 피우기'
  else if(target?.kind==='tube'){
   const tube=network.cars.find(c=>c.id===target.id)
   promptText.textContent=vehicleName(tube?.kind??'tube')+(tube?.heldBy===network.id?' 놓기':' 들기')
  }
  else if(target?.kind==='talk')promptText.textContent='시민봇과 대화'
  else if(target?.kind==='npc')promptText.textContent=(network.players.find(p=>p.npc==='custom'&&Math.hypot(p.x-target.x,p.z-target.z)<.01)?.name??'NPC')+'와 대화'
  else if(target?.kind==='wildlifeLoot')promptText.textContent='가죽 챙기기'
  else if(target?.kind==='smith')promptText.textContent='곡괭이 상점 · 500G'
  else if(target?.kind==='mine'){
   const state=self?.veinState?.[target.id]??0,used=self?.dailyDigs??0
   promptText.textContent=used>=mineLimit?'오늘 채굴 완료 · 자정 초기화':state<0?'회복 중 · '+(-state)+'초':weapon!=='pickaxe'?'곡괭이를 장착하세요':
    self?.miningLeft?'채굴 중 · '+(self.miningLeft/1000).toFixed(1)+'초':
    '캐기 '+digTime(arsenal.stars('pickaxe'))/1000+'초 · 바위 '+(veinCapacity-state)+'회 · 오늘 '+used+'/'+mineLimit
  }
  else if(target?.kind==='oreDealer')promptText.textContent=oreValue(self?.oreBag)?'광물 전부 팔기 · +'+oreValue(self?.oreBag)+'G':'광물 매입상 · 판매할 광물 없음'
  else if(target?.kind==='hideTrader')promptText.textContent='정글 잡화상 · 가죽 팔기'
  else if(target?.kind==='grandma')promptText.textContent='코코아 할머니와 이야기'
  else if(target?.kind==='food'){const stall=foodStalls[target.id];promptText.textContent=stall?`${stall.name}에게 ${foodNames[stall.food as keyof typeof foodNames]} 받기 (무료)`:''}
  else if(target?.kind==='bell')promptText.textContent='구세군과 이야기'
  else if(target?.kind==='kettle')promptText.textContent='자선냄비 보기'
  else if(target?.kind==='clerk')promptText.textContent=clerks[target.id].name+'과 이야기'
  else if(target?.kind==='dealer')promptText.textContent=shop.open?'거래 닫기':'딜러봇에게 차 사기'
  else if(target?.kind==='mansionLift'||target?.kind==='observatoryLift'||target?.kind==='apartmentLift'){
   const floor=target.id%10
   const cab=target.kind==='observatoryLift'?network.mansion.observatoryElevator:target.kind==='apartmentLift'?network.mansion.apartmentElevators?.[Math.floor(target.id/10)]:network.mansion.estateLifts?.[Math.floor(target.id/10)]??network.mansion.elevator
   promptText.textContent=cab?.floor===floor&&cab.phase==='open'?'문 열림 · 걸어서 탑승':
    cab?.floor===floor&&cab.phase==='opening'?'엘리베이터 문 열리는 중':
    cab?.queue.includes(floor)||cab?.target===floor?'엘리베이터 오는 중':'엘리베이터 호출'
  }
  else if(target?.kind==='mansionGarage')promptText.textContent='주차칸 선택 · 내 차 부르기'
  else if(target?.kind==='apartmentTv')promptText.textContent=network.mansion.apartmentTv?.[target.id]?'TV 끄기':'TV 켜기'
  else if(target?.kind==='villaFixture'){
   const fixture=villaFixtures[target.id]
   const off=fixture.kind==='sink'||fixture.kind==='kitchen'?'물 끄기':fixture.label.replace('켜기','끄기')
   promptText.textContent=network.mansion.villaWater?.[target.id]?off:fixture.label
  }
  else if(target?.kind==='villaPole')promptText.textContent=(self?.y??0)<1?'🚒 소방봉 타고 2층으로 올라가기':'🚒 소방봉 타고 1층으로 내려가기'
  else if(target?.kind==='mansionFixture'){
   const fixture=mansionFixtures[target.id%mansionFixtures.length]
   const off=fixture.kind==='sink'||fixture.kind==='kitchen'?'물 끄기':fixture.label.replace('켜기','끄기')
   promptText.textContent=network.mansion.water[target.id]?off:fixture.label
  }
  else if(target?.kind==='aiduck'){
   const d=network.players.find(p=>p.npc==='aiduck'&&Math.hypot(p.x-target.x,p.z-target.z)<.01)
   promptText.textContent=d?.aiduck?.mine?d.name+'에게 시키기':d?.aiduck?.owner?d.name+' · '+d.aiduck.owner:'AI 오리와 이야기'
  }
  else if(target?.kind==='assistant'){
   const a=network.players.find(p=>p.npc==='assistant'&&Math.hypot(p.x-target.x,p.z-target.z)<.01)?.assistant
   promptText.textContent=!a?'비서봇':!a.owner?'비서봇 고용하기 · '+a.price.toLocaleString('ko-KR')+'G':a.mine?'내 비서봇에게 시키기':'비서봇 · '+a.owner+'님의 비서'
  }
  else if(target?.kind==='marshmallow')promptText.textContent=snackHeld?'이미 마시멜로를 들고 있어요':'마시멜로 꺼내기'
  else if(target?.kind==='swingPush')promptText.textContent='그네 밀기'
  else if(target?.kind==='gachaMachine')promptText.textContent=target.id===0?'왼쪽 캡슐 뽑기':'오른쪽 캡슐 뽑기'
  else if(target?.kind==='shop')promptText.textContent=shop.open?'거래 닫기':shops[target.id].kind==='gacha'?'뽑기 경품 안내':shopKinds[shops[target.id].kind].merchant+'와 거래'
  else if(target?.kind==='seat')promptText.textContent=seats[target.id].kind==='bench'?'벤치에 앉기':seats[target.id].kind==='bed'?(seats[target.id].nap?'이불 덮고 잠수하기':seats[target.id].sunbed?'선베드에 눕기':'침대에 눕기'):seats[target.id].kind==='horse'?'목마 타기':seats[target.id].kind==='swing'?'그네 타기':seats[target.id].kind==='seesaw'?'시소 타기':seats[target.id].kind==='spinner'?'뺑뺑이 타기':seats[target.id].kind==='cannon'?'물총 잡기':seats[target.id].kind==='cafeChair'&&cafeTables[seats[target.id].table!].game?'앉아서 '+gameNames[cafeTables[seats[target.id].table!].game!]+' 하기':seats[target.id].sofa?'소파에 앉기':'의자에 앉기'
  else if(cocoaHeld)promptText.textContent=heldTreatText(self)
  else if(snackHeld)promptText.textContent=roastName(self?.snack??0)+' · '+(roastFire>=0?'굽는 중…':roasting?'불 가까이 가요':'우클릭 꾹: 모닥불에 굽기')+' · 좌클릭: 먹기'
  else if(rayPitch&&qAiming){
   const tilt=Math.round(qPitch*180/Math.PI)
   promptText.textContent='방향 고정 조준 · '+(tilt>4?'위 '+tilt+'°':tilt<-4?'아래 '+(-tilt)+'°':'수평')
  }
  else if(rayPitch){
   const height=rayPoint?rayPoint.y-oldY-.82:0
   promptText.textContent='3D 시점 · '+(height>.15?'상향':height<-.15?'하향':'수평')+' · U 끄기 · 휠: 거리'
  }
  else if(flight.flying&&mode==='iron')promptText.textContent=(flight.thrust>.22?'가속 비행':'슈트 비행')+' · 고도 '+Math.round(pos.y)+'m'
  else promptText.textContent=terrain
  if(touchScreen){
   // Phones and tablets: keys named by their touch buttons (keyless), and in a vehicle (the 내리기
   // button gets you off) the line is not shown at all.
   promptText.textContent=keyless(promptText.textContent??'')
   if(riding&&!action)prompt.hidden=true
   else if(!promptText.textContent&&!fKey&&!action)prompt.hidden=true
  }
 }
 if(renderer.shadowMap.enabled){
  const focus=camera.focus,reach=Math.ceil(camera.groundReach()+4)
  const moved=Math.max(Math.abs(focus.x-sun.target.position.x),Math.abs(focus.z-sun.target.position.z))
  // Update immediately after a warp or a large zoom, and reuse the depth pass between updates.
  if(now>=nextShadowFrame||moved>6||Math.abs(reach-shadowReach)>6){
   if(reach!==shadowReach){
    shadowReach=reach;Object.assign(sun.shadow.camera,{left:-reach,right:reach,top:reach,bottom:-reach})
    sun.shadow.camera.updateProjectionMatrix()
   }
   const texel=2*shadowReach/sun.shadow.mapSize.x
   sun.target.position.set(Math.round(focus.x/texel)*texel,0,Math.round(focus.z/texel)*texel)
   sun.position.copy(sun.target.position).add(sunOffset)
   renderer.shadowMap.needsUpdate=true
   nextShadowFrame=now+qualitySteps[quality].shadowInterval
  }
 }
 bowFx.update(network.repulsors.darts??[],now,network.version,dart=>{
  if(dart.by===network.id)return
  const shooter=remotes.get(dart.by)?.avatar
  if(shooter instanceof Player)shooter.looseBow()
  audio.bowLoose(nearTo(dart.x,dart.z,30))
 })
 rifleFx.update(network.repulsors.shots??[],now,shot=>{
  if(shot.by===network.id){
   if(shot.secondary){player.sideKick=.12;audio.rifle();gunSlowUntil=now+gunSlow.ms}
   return
  }
  const shooter=remotes.get(shot.by)?.avatar
  if(shot.secondary&&shooter instanceof Player)shooter.sideKick=.12
  else shooter?.fireRifle()
  audio.rifle(nearTo(shot.x,shot.z,36))
 })
 trickFx.update(network.tricks,now)
 bladeImpactFx.update(network.bladeHits,now,network.version,hit=>audio.bladeImpact(hit.stab,nearTo(hit.x,hit.z,26)))
 repulsorFx.update(network.repulsors,dt,now,network.version,(id,out)=>{
  const avatar=id===network.id?player:remotes.get(id)?.avatar
  return avatar?.repulsorPalm(out)??false
 })
 equipmentFx.update(network.paint,network.hooks,now,network.version,id=>id===network.id?pos:remotes.get(id)?.avatar.root.position)
 gadgetFx.update(playing?network.toys:noToys,now,network.version,id=>id===network.id?pos:remotes.get(id)?.avatar.root.position,dt)
 arrowFx.update(playing?network.arrows:[],now,network.version,network.id,pos,player.root.rotation.y)
 world.napCarpet?.update(napSeats.map(id=>network.players.some(p=>p.hp>0&&seatIndexForSnapshot(p)===id)))
 fx.update(dt);waveFx.update(dt);fireworkFx.update(dt);spellFx.update(dt);droppedThings.update(network.drops,performance.now());iceBlocks.sweep();world.update(dt,network.fires,camera.active,waveFront)
 // Apply presentation smoothing without changing the next prediction or network snapshot.
 pos.copy(drawnPlayer)
 const stealthRoots:T.Object3D[]=[]
 if(isHidden(self)&&!inWardrobe(self))stealthRoots.push(player.root)
 for(const p of others){
  if(!isHidden(p))continue
  const remote=remotes.get(p.id)
  if(remote?.avatar.root.visible)stealthRoots.push(remote.avatar.root)
 }
 // The 3D view fades into the sky towards its far edge; the top view never shows that far.
 {const sight=camera.scoping?camera.telescope.far:qualitySteps[quality].sight;haze.near=camera.looking?sight*.55:1e4;haze.far=camera.looking?sight*.97:2e4}
 // Spare time this frame: send a few more map cells to the graphics card (cull.ts).
 network.phoneOpen=phone.open;phone.update(now)
 // A photo is drawn at photoRatio (kept here, whatever resized the screen in between).
 if(photoShot&&renderer.getPixelRatio()!==photoRatio){renderer.setPixelRatio(photoRatio);renderer.setSize(innerWidth,innerHeight,false)}
 warmCells(renderer,scene,camera.focus,now,frameGap,frameLimit?1000/frameLimit:1000/60)
 const indoorGarage=pos.y<-.48&&parkingFloor(pos.x,pos.z)===apartmentBase
 const oldPlanes=renderer.clippingPlanes,oldBackground=scene.background
 if(indoorGarage){renderer.clippingPlanes=garageClip;scene.background=garageBackdrop}
 try{
  stealthFx.render(renderer,stealthRoots,now,()=>renderCulled(renderer,scene,camera.active))
 }finally{
  renderer.clippingPlanes=oldPlanes;scene.background=oldBackground
  pos.sub(walkEase)
 }
 // The photo is taken straight after the scene is drawn (before anything else draws on top).
 if(photoShot&&--photoFrames<=0){const done=photoShot;photoShot=null;renderer.domElement.toBlob(done,'image/png')}
 gadgetFx.renderViews(renderer,camera.active)
})
// Behind the loading screen: first the map picture, which draws the whole map once and so also sends
// every shape of it to the graphics card (done later it froze the game for half a second). Then
// the screen stays until the cells round the start have been drawn with the real lights too (the
// game loop warms them nearest first, here with a big budget per frame), so the first steps never
// stop for a district. The rest keeps warming in spare frame time. At most 12 s of that.
{
 if(!mapCaptureQueued){
  mapCaptureQueued=true
  loadingProgress(.8,'지도를 그리는 중…');await nextPaint()
  await drawMap()
 }
 // Every material's shader, built now for the steady light count (SteadyLights.ts) instead of
 // freezing the game the first time each comes into view.
 loadingProgress(.86,'그림 준비 중…');await nextPaint()
 try{await prepareShaders(renderer,scene,camera.active);await spellFx.warmIce(renderer,camera.active)}catch(error){console.warn('셰이더 준비 실패',error)}
 const startSpot=new T.Vector3(0,0,5),since=performance.now()
 warmRush(40)
 for(;;){
  const ready=warmedNear(startSpot,160)
  loadingProgress(.9+ready*.1,'주변을 준비하는 중…')
  if(ready>=1||performance.now()-since>12000)break
  await nextPaint()
 }
 warmRush(0)
 loaded=true
 loadingDone()
 // 맵 편집기에서 "게임에 적용"을 누르면 새 배치로 다시 엽니다 (vite.config.ts).
// A tab in the background waits until it is looked at, so editing does not rebuild hidden games.
import.meta.hot?.on('map-layout:applied',()=>{if(document.visibilityState==='visible')location.reload();else document.addEventListener('visibilitychange',()=>location.reload(),{once:true})})
if(import.meta.env.DEV)Object.assign(window,{__renderer:renderer,__player:player,__network:network,__camera:camera,__inventory:inventory,__map:map,__cars:cars,__setQuality:(n:number)=>{quality=n;applyQuality()},__equip:(w:WeaponName)=>equip(w),__gadgetFx:gadgetFx,__loadedAt:performance.now()})
}
