/// <reference types="vite/client" />
import {Cars} from './world/Cars'
import {specOf,seatLabel,hasHorn,driveCar,bumpVehicles,pushFromCars} from '../server/shared/cars.mjs'
/// <reference types="vite/client" />
import * as T from 'three'
import {chooseInteraction,seats} from '../server/shared/plaza-interactions.mjs'
import {FountainCoins} from './weapons/FountainCoins'
import {flightStep,flightTap,fallFromFlight,flightGrounded,flightMode,flightProfiles,flightMotion} from '../server/shared/flight.mjs'
import {rollStep,paintStep} from '../server/shared/equipment.mjs'
import {EquipmentFx} from './weapons/EquipmentFx'
import './style.css'
import {mountPlazaUI} from './ui/Lobby'
import {World} from './world/World'
import {Camera} from './core/Camera'
import {Input} from './core/Input'
import {Player} from './character/Player'
import {MapView} from './world/MapView'
import {PlazaNetwork,type PlayerSnapshot} from './net/Network'
import {ImpactAudio} from './core/ImpactAudio'
import {Hotbar} from './ui/Hotbar'
import {Inventory} from './ui/Inventory'
import {SkillBag} from './ui/SkillBag'
import {SkillLoadout} from './skills/loadout'
import {LightningFx} from './skills/LightningFx'
import {WaveFx} from './skills/WaveFx'
import {FireworkFx} from './skills/FireworkFx'
import {Chat} from './ui/Chat'
import {JarvisHud} from './ui/JarvisHud'
import {castTarget} from '../server/shared/skills.mjs'
import {Arsenal} from './weapons/arsenal'
import {warpAt,warpDestination,warps,bounceAt,boostAt,mudAt,springAt,riverFlow,windField,inCircle} from '../server/shared/terrain.mjs'
import {walkSpeed,runSpeed,dodgeTime,dodgeSpeed,dodgeCooldown,jumpSpeed,clearAt,duckScale,maxHealth,walkTerrain,props} from '../server/shared/world.mjs'
import {weapons,startAttack,comboHits,windupFor,type WeaponName} from '../server/shared/weapons.mjs'

const canvas=document.querySelector<HTMLCanvasElement>('#game')!
const renderer=new T.WebGLRenderer({canvas,antialias:true})
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
// Dev builds expose the renderer for checking draw calls (renderer.info.render.calls).
if(import.meta.env.DEV)queueMicrotask(()=>Object.assign(window,{__renderer:renderer,__player:player}))
const scene=new T.Scene()
scene.background=new T.Color(0xb4cb82)
scene.add(new T.HemisphereLight(0xfff5dd,0xb0bc93,2.05))
const sun=new T.DirectionalLight(0xffe4bd,2.25)
sun.castShadow=true
// The shadow area is resized every frame to cover the whole screen (see the render loop),
// so there is no line where shadows suddenly stop.
Object.assign(sun.shadow.camera,{left:-19,right:19,top:19,bottom:-19,near:1,far:220})
sun.shadow.camera.updateProjectionMatrix()
const shadowSize=2048
sun.shadow.mapSize.set(shadowSize,shadowSize)
let shadowReach=19
sun.shadow.normalBias=.041
scene.add(sun,sun.target)
const fountainCoins=new FountainCoins(scene)
const cars=new Cars(scene,(x,z,power,own)=>{const p=player.root.position,d=Math.hypot(x-p.x,z-p.z);if(d>30)return;audio.crash(power,own?1:1-d/30);if(own)hitstop=Math.max(hitstop,Math.min(.12,power/150));shake=Math.max(shake,own?Math.min(.75,.15+power/30):d<6?.2:0)})
const world=new World(scene),player=new Player(),camera=new Camera()
// A knocked tree or piece of furniture nearby goes "뻑", and thumps when it lands.
const nearProp=(id:number)=>{const p=player.root.position,prop=props[id];return 1-Math.hypot(prop.x-p.x,prop.z-p.z)/26}
world.setupProps(id=>{const near=nearProp(id);if(near>0)audio.thud(props[id].kind==='tree',near)},
 id=>{const near=nearProp(id);if(near>0){audio.land(props[id].kind==='tree',near);if(props[id].kind==='tree'&&near>.75)shake=Math.max(shake,.18)}})
canvas.addEventListener('wheel',e=>{e.preventDefault();camera.zoomBy(e.deltaY)},{passive:false})
const map=new MapView(),network=new PlazaNetwork()
const audio=new ImpactAudio()
window.addEventListener('pointerdown',e=>{if(e.target===canvas||e.target instanceof HTMLElement&&e.target.closest('#touch-controls'))audio.unlock()})
window.addEventListener('keydown',e=>{if(e.code==='Space')audio.unlock()})
window.addEventListener('blur',()=>audio.horn(0))
document.addEventListener('visibilitychange',()=>{if(document.hidden)audio.horn(0)})
const prompt=document.querySelector<HTMLElement>('#prompt')!
const promptText=prompt.querySelector('span')!

let weapon:WeaponName='fist'
const attackState={attackReady:0,lastAttackAt:-Infinity,combo:0}
function equip(next:WeaponName){
 if(next!==weapon){weapon=next;player.setWeapon(next);attackState.combo=0;attackState.lastAttackAt=-Infinity}
 arsenal.setEquipped(next)
}
const equipmentFx=new EquipmentFx(scene)
let ironSound=0
const flight={flying:false,thrust:0,tap:-Infinity,x:0,y:0,z:0,vy:0,bounced:false}
const roller={yaw:0,speed:0,active:false},slip={x:0,z:0,slipX:0,slipZ:0}
const arsenal=new Arsenal()
const hotbar=new Hotbar()
// Right-edge menu: 가방 and 스킬 buttons, one panel open at a time.
const sideButtons={inventory:document.querySelector<HTMLButtonElement>('#open-inventory')!,skills:document.querySelector<HTMLButtonElement>('#open-skills')!}
const inventory=new Inventory(arsenal,equip,open=>{sideButtons.inventory.setAttribute('aria-pressed',String(open));if(open)skills.close()},clothing=>{player.setClothing(clothing);network.setClothing(clothing)})
const loadout=new SkillLoadout()
// Only once the bag has arrived: syncing against the empty placeholder would wipe the 1/2/3 slots.
arsenal.onChange(()=>{if(arsenal.loaded)loadout.sync(arsenal.skills)})
const skills=new SkillBag(arsenal,loadout,(open:boolean)=>{sideButtons.skills.setAttribute('aria-pressed',String(open));if(open)inventory.close()})
sideButtons.inventory.onclick=()=>inventory.toggle()
document.querySelector('#slot-weapon')!.addEventListener('click',()=>inventory.openCategory('weapon'))
document.querySelector('#slot-tool')!.addEventListener('click',()=>inventory.openCategory('tool'))
sideButtons.skills.onclick=()=>skills.toggle()
// After joining, the server tells us the saved weapon; the bag (stars, copies) comes from the account.
network.onJoin=(next,_,name)=>{equip(next);if(name)document.querySelector('#hud-name')!.textContent=name;void arsenal.load()}
let interact=false,castSlot=-1,vehicleSeat:number|undefined,hornUntil=0
 const seatPanel=document.querySelector<HTMLElement>('#vehicle-seats')!
 let seatPanelKey=''
 function requestSeat(index:number){
  const rider=network.players.find(p=>p.id===network.id)
  if((rider?.car??-1)<0)return false
  if(!map.blocked&&!inventory.open&&!skills.open)vehicleSeat=index
  return true
 }
 function showSeats(car:PlazaNetwork['cars'][number]|undefined,self:PlayerSnapshot|undefined){
  seatPanel.hidden=!car||!self||specOf(car).seatsAt.length<=1
  const occupied=car?network.players.filter(p=>p.car===car.id&&p.hp>0).map(p=>p.seat):[]
  const key=car?JSON.stringify([car.id,self?.seat,occupied]):''
  if(key===seatPanelKey)return
  seatPanelKey=key;seatPanel.replaceChildren()
  if(seatPanel.hidden||!car)return
  for(const [index] of specOf(car).seatsAt.entries()){
   const b=document.createElement('button');b.type='button';b.textContent=String(index+1)
   b.title=seatLabel(index)+(index<9?' · Ctrl+'+(index+1)+' 또는 Alt+'+(index+1):'')
   b.setAttribute('aria-label',b.title);b.setAttribute('aria-pressed',String(index===self?.seat))
   b.disabled=occupied.includes(index)&&index!==self?.seat
   b.onclick=()=>requestSeat(index);seatPanel.append(b)
  }
 }
const input=new Input(canvas,{
 map:()=>map.toggleMap(),help:()=>map.toggleHelp(),inventory:()=>inventory.toggle(),skills:()=>skills.toggle(),
 escape:()=>{if(inventory.open)inventory.close();else if(skills.open)skills.close();else map.escape()},
 use:()=>{if(!inventory.open&&!skills.open)interact=true},
 // 1/2/3 cast whatever skill sits in that slot, at the ground under the mouse.
 cast:slot=>{castSlot=slot},seat:requestSeat
})
// Lightning: thunder and shake scale with how close the bolt lands to us.
const fx=new LightningFx(scene,(x,z)=>{
 const pos=player.root.position,near=Math.max(0,1-Math.hypot(x-pos.x,z-pos.z)/26)
 audio.thunder(.25+.75*near);shake=Math.max(shake,.08+.4*near)
})
const jarvis=new JarvisHud()
const labels=document.querySelector<HTMLElement>('#plaza-names')!
const goldLabel=document.querySelector<HTMLElement>('#hud-gold')!
let shownGold:string|null|undefined
const selfCarLabel=document.createElement('span');selfCarLabel.hidden=true;labels.append(selfCarLabel)
// Wave: "휘우우욱" as it rises, louder and shakier the closer it is.
const waveFx=new WaveFx(scene,(x,z)=>{
 const pos=player.root.position,near=Math.max(0,1-Math.hypot(x-pos.x,z-pos.z)/30)
 audio.wave(.25+.75*near);shake=Math.max(shake,.05+.2*near)
})
// Firework: a whistle going up, then "팡! 타타닥" — closer is louder.
const nearTo=(x:number,z:number,far:number)=>{const pos=player.root.position;return Math.max(0,1-Math.hypot(x-pos.x,z-pos.z)/far)}
const fireworkFx=new FireworkFx(scene,(x,z)=>audio.launch(.3+.7*nearTo(x,z,30)),(x,z)=>{
 const near=nearTo(x,z,30);audio.firework(.3+.7*near);shake=Math.max(shake,.12*near)
})
// Chat box (left of the minimap). Typing releases held movement keys.
const chat=new Chat(text=>network.say(text),()=>input.reset())
// Speech bubbles over whoever said something, for a few seconds (longer for longer lines).
const bubbles=new Map<string,{element:HTMLElement;until:number}>()
network.onChatReset=()=>{
 chat.clear()
 for(const bubble of bubbles.values())bubble.element.remove()
 bubbles.clear()
}
network.onChat=messages=>{
 chat.add(messages)
 for(const m of messages){
  if(m.system||!m.by)continue
  let bubble=bubbles.get(m.by)
  if(!bubble){const element=document.createElement('div');element.className='chat-bubble';labels.append(element);bubble={element,until:0};bubbles.set(m.by,bubble)}
  bubble.element.textContent=m.text.length>60?m.text.slice(0,58)+'…':m.text
  bubble.until=Math.min(m.expiresAt,performance.now()+4500+m.text.length*70)
 }
}
scene.add(player.root);player.root.position.set(0,0,5)

type Remote={avatar:Player;label:HTMLElement;attack:number;hit:number;dodges:number;jumps:number;bounces:number;casts:number}
const remotes=new Map<string,Remote>()
function removeRemote(id:string,remote:Remote){
 scene.remove(remote.avatar.root);remote.avatar.dispose();remote.label.remove();remotes.delete(id)
}

// Client-side prediction: the duck moves the moment a key is pressed. Positions are
// remembered per command, and each server reply corrects only the difference between
// where the server put us and where we were when that command was sent.
const history=new Map<number,{x:number;z:number;y:number;flying:boolean;yaw:number;speed:number;vx:number;vz:number}>()
// The car we drive, predicted like our own position: where it is, its heading and speed.
const drive={id:-1,kind:'car',x:0,z:0,yaw:0,speed:0,vx:0,vz:0,spin:0}
let vy=0 // our own vertical speed; height is player.root.position.y
network.onSend=sequence=>{
 history.set(sequence,{x:player.root.position.x,z:player.root.position.z,y:player.root.position.y,flying:flight.flying,yaw:drive.yaw,speed:drive.speed,vx:drive.vx,vz:drive.vz})
 history.delete(sequence-80)
}
let seenVersion=0
function reconcile(self:PlayerSnapshot){
 const pos=player.root.position,sent=history.get(self.ack)
 if(!sent){pos.x=self.x;pos.z=self.z;return}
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
 }
 // A correction can put us where the server stood on a bench while we were on the ground.
 if(!clearAt(pos.x,pos.z,network.doors,pos.y)){pos.y=self.y;vy=0}
 for(const [sequence,entry] of history){
  if(sequence<=self.ack)history.delete(sequence)
  else{entry.x+=cx;entry.z+=cz;entry.yaw+=cy;entry.speed+=cs;entry.vx+=cvx;entry.vz+=cvz}
 }
}

let wasSwept=false
let playing=false,onlineId='',lastHit=0,lastLanded=0,lastHp=maxHealth,lastWarp=0,lastGrants=0
// hitstop: a split second where our own swing freezes on impact, so a hit lands with a "퍽".
let cooldown=0,dodgeLeft=0,shake=0,queuedAttack=0,hitstop=0
const dodgeDirection=new T.Vector3()
const sunOffset=new T.Vector3(-36,72,27)
let pickerOpen=false
mountPlazaUI(appearance=>{
  player.setAppearance(appearance);player.setClothing(inventory.clothing);network.setClothing(inventory.clothing)
  document.querySelector('#hud-name')!.textContent='게스트'
  playing=true;input.setActive(true);map.setPlaying(true);chat.setActive(true)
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
const right=new T.Vector3(),up=new T.Vector3(),motion=new T.Vector3(),projected=new T.Vector3()
function resize(){
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));renderer.setSize(innerWidth,innerHeight,false)
 camera.resize(innerWidth,innerHeight)
}
resize();window.addEventListener('resize',resize)
camera.update(player.root.position,10)
let previous=performance.now()

function updateRemote(snapshot:PlayerSnapshot,dt:number){
 let remote=remotes.get(snapshot.id)
 if(!remote){
  const avatar=new Player(snapshot.appearance)
  avatar.root.position.set(snapshot.x,snapshot.y??0,snapshot.z);scene.add(avatar.root)
  const label=document.createElement('span');label.textContent=snapshot.name;labels.append(label)
  remote={avatar,label,attack:snapshot.attack,hit:snapshot.hit,dodges:snapshot.dodges,jumps:snapshot.jumps,bounces:snapshot.bounces??0,casts:snapshot.casts??0}
  remotes.set(snapshot.id,remote)
 }
 const pos=remote.avatar.root.position
 const blend=Math.hypot(snapshot.x-pos.x,snapshot.z-pos.z)>10?1:1-Math.exp(-17*dt)
 pos.x+= (snapshot.x-pos.x)*blend; pos.z+=(snapshot.z-pos.z)*blend
 pos.y+=((snapshot.y??0)-pos.y)*(1-Math.exp(-25*dt))
 const angle=snapshot.yaw-remote.avatar.root.rotation.y
 remote.avatar.root.rotation.y+=Math.atan2(Math.sin(angle),Math.cos(angle))*blend
 if(snapshot.appearance)remote.avatar.setAppearance(snapshot.appearance)
 remote.avatar.setClothing(snapshot.clothing)
 remote.avatar.setWeapon(snapshot.weapon)
 remote.avatar.setSeated((snapshot.sitting??-1)>=0)
 remote.avatar.setFlying(!!snapshot.flying,snapshot.flightMode==='iron',snapshot.flightBoost??0)
 remote.avatar.setRolling(!!snapshot.rolling)
 if(snapshot.attack!==remote.attack){remote.attack=snapshot.attack;remote.avatar.strike(snapshot.combo)}
 if(snapshot.dodges!==remote.dodges){remote.dodges=snapshot.dodges;remote.avatar.roll(snapshot.dodgeYaw)}
 if(snapshot.jumps!==remote.jumps){remote.jumps=snapshot.jumps;remote.avatar.jump()}
 if((snapshot.bounces??0)!==remote.bounces){remote.bounces=snapshot.bounces??0;remote.avatar.jump();world.bounceAt(snapshot.x,snapshot.z)}
 if((snapshot.casts??0)!==remote.casts){remote.casts=snapshot.casts;remote.avatar.strike(0)
  if(snapshot.castSkill==='firework')fireworkFx.cast(snapshot.castX,snapshot.castZ)
  else if(snapshot.castSkill==='wave')waveFx.cast(snapshot.castFromX??snapshot.x,snapshot.castFromZ??snapshot.z,snapshot.castX,snapshot.castZ,snapshot.yaw)
  else fx.cast(snapshot.castX,snapshot.castZ)}
 if(snapshot.hit!==remote.hit){remote.hit=snapshot.hit;remote.avatar.hit()}
 remote.avatar.animate(dt,snapshot.moving,snapshot.running,snapshot.hp===0)
 return remote
}

// Ctrl is the dodge key, and Ctrl+W can't be intercepted: ask before the tab closes mid-game.
window.addEventListener('beforeunload',e=>{if(playing){e.preventDefault();e.returnValue=''}})

// Background tabs pause the render loop; keep the session alive (standing still) so the
// server does not expire us and we come back as the same duck instead of a new guest.
setInterval(()=>{
 const time=performance.now()
 if(playing&&time-previous>400)network.update(time,{x:0,z:0,yaw:player.root.rotation.y,run:false,dodge:false,
  attack:false,jump:false,interact:false,weapon,tool:inventory.tool})
},1000)

renderer.setAnimationLoop((now:number)=>{
 const dt=Math.min(.06,Math.max(0,(now-previous)/1000));previous=now
 const pos=player.root.position,oldX=pos.x,oldZ=pos.z
 const actions=input.actions()
 const canAct=playing&&!pickerOpen&&!map.blocked&&!inventory.open&&!skills.open
 cooldown=Math.max(0,cooldown-dt);dodgeLeft=Math.max(0,dodgeLeft-dt)
 right.setFromMatrixColumn(camera.view.matrixWorld,0);right.y=0;right.normalize()
 up.set(-right.z,0,right.x)
 let useYaw:number|undefined
 motion.set(0,0,0)
 const gas=canAct?input.axis('KeyW','KeyS'):0,steer=canAct?input.axis('KeyD','KeyA'):0
 if(canAct){
  motion.copy(right).multiplyScalar(input.axis('KeyD','KeyA')).addScaledVector(up,input.axis('KeyS','KeyW')).normalize()
  if(input.hasPointer){
   ray.setFromCamera(input.pointer,camera.view)
   if(ray.ray.intersectPlane(ground,aim)&&Math.hypot(aim.x-pos.x,aim.z-pos.z)>.03)
    useYaw=Math.atan2(aim.x-pos.x,aim.z-pos.z)
  }
  if(!roller.active){
   if(useYaw!==undefined)player.root.rotation.y=useYaw
   else if(!input.hasPointer&&motion.lengthSq()>.01)player.root.rotation.y=Math.atan2(motion.x,motion.z)
  }
 }
 const self=network.players.find(p=>p.id===network.id)
 const seat=seats[self?.sitting??-1]
 const riding=network.cars.find(c=>c.id===self?.car)
 const honk=!!(canAct&&riding&&self?.seat===0&&hasHorn(riding)&&self.hp>0)
 const horn=honk&&input.climbHeld,hornTap=honk&&actions.jump
 if(hornTap)hornUntil=now+120
 if(!honk)hornUntil=0
 const requestedSeat=vehicleSeat;vehicleSeat=undefined
 let hornVolume=horn||hornUntil>now?1:0
 for(const car of network.cars)if(car.horn&&!(car.id===self?.car&&self.seat===0))hornVolume=Math.max(hornVolume,1-Math.hypot(car.x-pos.x,car.z-pos.z)/32)
 audio.horn(playing&&!document.hidden?hornVolume:0)
 showSeats(riding,self)
 input.showHorn(honk)
 const swept=!!self?.swept
 if(wasSwept&&!swept&&self){pos.set(self.x,self.y,self.z);vy=self.vy??0;history.clear()}
 wasSwept=swept
 player.setSeated(!!seat)
 const running=canAct&&input.run, alive=(!self||self.hp>0)
 const rolling=!swept&&!seat&&!flight.flying&&canAct&&alive&&weapon==='roller'&&input.attackHeld&&(self?.car??-1)<0&&pos.y<.4&&dodgeLeft<=0
 if(rolling&&!roller.active){roller.yaw=player.root.rotation.y;roller.speed=0}
 roller.active=rolling;player.setRolling(rolling)
 const space=!swept&&!seat&&canAct&&alive&&!rolling&&(self?.car??-1)<0&&actions.jump
 const mode=flightMode(inventory.tool,inventory.clothing)
 if(!mode||!alive||(self?.car??-1)>=0||pos.y>flightProfiles[mode].limit+.01)flight.flying=false
 const onGround=flightGrounded({x:pos.x,z:pos.z,y:pos.y,vy},network.doors)
 if(space&&mode&&(flight.flying||!onGround&&pos.y>.15&&pos.y<=flightProfiles[mode].limit)){flight.vy=vy;flightTap(flight,now);vy=flight.vy}
 const dodging=!swept&&!seat&&!flight.flying&&!rolling&&canAct&&alive&&(self?.car??-1)<0&&actions.dodge&&cooldown<=0
 if(dodging){
  cooldown=dodgeCooldown;dodgeLeft=dodgeTime
  dodgeDirection.copy(motion)
  if(dodgeDirection.lengthSq()<.01)dodgeDirection.set(Math.sin(player.root.rotation.y),0,Math.cos(player.root.rotation.y))
  player.roll(Math.atan2(dodgeDirection.x,dodgeDirection.z));audio.roll()
 }
 const jumping=space&&onGround&&!flight.flying
 if(jumping){vy=jumpSpeed;player.jump();audio.hop()}
 // A click slightly before the next swing is ready is buffered, so mashing still chains the one-two.
 if(!swept&&!seat&&weapon!=='roller'&&canAct&&(self?.car??-1)<0&&actions.attack)queuedAttack=now+180
 let attacking=false
 if(!swept&&weapon!=='roller'&&canAct&&alive&&dodgeLeft<=0&&now<=queuedAttack){
  const side=startAttack(attackState,weapon,now,0,arsenal.stars(weapon))
  if(side>=0){
   attacking=true;queuedAttack=0
   player.strike(side)
   if(weapon==='katana')audio.slash(side,windupFor('katana',2)/4000);else audio.swing(weapon==='hammer')
   shake=Math.max(shake,weapon==='hammer'?.08:.12)
  }
 }
 const interacting=!swept&&!flight.flying&&canAct&&alive&&interact;interact=false
 const slot=castSlot;castSlot=-1
 const skill=slot>=0?loadout.slots[slot]:null
 if(skill&&!swept&&!seat&&!rolling&&canAct&&alive&&(self?.car??-1)<0&&network.state==='online'&&input.hasPointer&&loadout.left(skill,now)<=0){
  ray.setFromCamera(input.pointer,camera.view)
  if(ray.ray.intersectPlane(ground,aim)&&loadout.use(skill,now)){
   const at=castTarget(skill,pos.x,pos.z,aim.x,aim.z)
   network.cast(skill,at.x,at.z);player.strike(0)
   if(skill==='wave')waveFx.cast(pos.x,pos.z,at.x,at.z,player.root.rotation.y)
   else if(skill==='firework')fireworkFx.cast(at.x,at.z)
   else fx.cast(at.x,at.z)
  }
 }
 if(playing){
  // Predict our own movement with the same collision rules the server uses.
  if(alive&&self?.swept){
   const blend=1-Math.exp(-18*dt);pos.x+=(self.x-pos.x)*blend;pos.z+=(self.z-pos.z)*blend;pos.y=self.y;vy=0;flight.flying=false
  }else if(alive&&seat){pos.set(seat.x,seat.y,seat.z);player.root.rotation.y=seat.yaw;vy=0}
  else if(alive){
   const direction=dodgeLeft>0?dodgeDirection:motion
   const speed=dodgeLeft>0?dodgeSpeed:running?runSpeed:walkSpeed
   const seat=self?.seat??-1,inCar=(self?.car??-1)>=0
   if(inCar&&seat===0){
    if(drive.id!==self!.car){const car=network.cars.find(c=>c.id===self!.car);drive.id=self!.car!;Object.assign(drive,{kind:car?.kind??'car',x:car?.x??pos.x,z:car?.z??pos.z,yaw:car?.yaw??0,speed:car?.speed??0,vx:car?.vx??0,vz:car?.vz??0,spin:car?.spin??0})}
    driveCar(drive,gas,steer,dt,network.doors)
    // Bounce off the others where we last saw them; the server moves them.
    bumpVehicles([drive,...network.cars.filter(c=>c.id!==drive.id).map(c=>({...c}))],network.doors)
    pos.x=drive.x;pos.z=drive.z
   }else if(inCar){
    drive.id=-1
    const car=network.cars.find(c=>c.id===self!.car);if(car){pos.x=car.x;pos.z=car.z}
   }else{
    drive.id=-1
    slip.x=pos.x;slip.z=pos.z
    const step=rolling?rollStep(roller,gas,steer,dt):dodgeLeft>0?{x:direction.x*speed*dt,z:direction.z*speed*dt}:paintStep(slip,pos.y<.4?network.paint:[],network.id,direction.x*speed,direction.z*speed,dt)
    if(rolling)player.root.rotation.y=roller.yaw
    if(flight.flying&&mode){
     Object.assign(flight,{x:pos.x,y:pos.y,z:pos.z,vy})
     const thrust=flightMotion(flight,mode,motion.x,motion.z,running,dt)
     if(thrust.heading!==undefined)player.root.rotation.y=thrust.heading
     flightStep(flight,thrust.x,thrust.z,canAct&&input.climbHeld,canAct&&input.descendHeld,now,dt,network.doors,mode)
     pos.set(flight.x,flight.y,flight.z);vy=flight.vy
    }else{
     walkTerrain(pos,step.x,step.z,dt,network.doors,dodgeLeft>0)
     pushFromCars(pos,network.cars,network.doors)
    }
   }
   const body={x:pos.x,z:pos.z,y:pos.y,vy,bounced:false}
   if(!flight.flying)fallFromFlight(body,dt,network.doors);pos.y=body.y;vy=body.vy
   if(body.bounced){player.jump();audio.boing();shake=Math.max(shake,.12);world.bounceAt(pos.x,pos.z)}
   if(interacting&&network.state==='retry'&&pos.y<.5){
    const gate=warpAt(pos.x,pos.z)
    if(gate>=0){const dest=warpDestination(gate);pos.set(dest.x,0,dest.z);vy=0;camera.update(pos,10)}
   }
  }
  network.update(now,{x:motion.x,z:motion.z,gas,steer,yaw:player.root.rotation.y,run:running,dodge:dodging,attack:attacking,
   jump:space,flightUp:canAct&&input.climbHeld,flightDown:canAct&&input.descendHeld,interact:interacting,useYaw,vehicleSeat:requestedSeat,horn,hornTap,weapon,rolling,tool:inventory.tool,toolUse:canAct&&actions.tool&&!rolling})
  if(self&&network.version!==seenVersion){
   seenVersion=network.version
   const fresh=onlineId!==self.id
   if(fresh){
    flight.flying=!!self.flying;flight.thrust=self.flightBoost??0;flight.tap=-Infinity
    onlineId=self.id;lastGrants=self.grants??0;lastWarp=self.warped??0;lastHit=self.hit;lastLanded=self.landed;lastHp=self.hp;cooldown=self.cooldown;dodgeLeft=0
    pos.x=self.x;pos.z=self.z;pos.y=self.y??0;vy=self.vy??0;history.clear()
    camera.update(pos,10)
   }else if((self.warped??0)!==lastWarp || (lastHp===0&&self.hp>0)){
    flight.flying=!!self.flying;flight.tap=-Infinity
    lastWarp=self.warped??0;pos.set(self.x,self.y??0,self.z);vy=self.vy??0;dodgeLeft=0
    history.clear();camera.update(pos,10)
   }else{
    const sent=history.get(self.ack)
    if(sent&&sent.flying!==!!self.flying&&now-flight.tap>450&&mode&&sent.flying===flight.flying){
     flight.flying=!!self.flying;flight.thrust=self.flightBoost??0;pos.y=self.y;vy=self.vy??0
    }else if(sent&&sent.flying===!!self.flying&&(flight.flying||self.flying)){
     const correction=(self.y-sent.y)*.4
     pos.y+=correction
     for(const [sequence,entry] of history)if(sequence>self.ack)entry.y+=correction
    }
    if(!seat&&!self.swept)reconcile(self)
   }
   // An admin gave us something: reload the bag (weapons, skills, gold).
   if((self.grants??0)!==lastGrants){lastGrants=self.grants??0;void arsenal.load()}
   if(self.hit!==lastHit){
    lastHit=self.hit;player.hit()
    const hammer=self.hitWeapon==='hammer',zap=(self.hitWeapon as string)==='lightning'
    if(zap)shake=Math.max(shake,.6)
    else if((self.hitWeapon as string)==='wave')shake=Math.max(shake,.4)
    else{shake=Math.max(shake,hammer?.5:.29);if(hammer)audio.squeak();else audio.play(true)}
   }
   if(self.landed!==lastLanded){
    lastLanded=self.landed
    shake=Math.max(shake,weapon==='hammer'?.42:.23);if(weapon==='hammer')audio.squeak();else audio.play(true)
    hitstop=Math.max(hitstop,weapon==='hammer'?.11:.07)
   }
   if(self.hp>lastHp&&lastHp===0){cooldown=self.cooldown;dodgeLeft=0;attackState.attackReady=0;attackState.combo=0}
   lastHp=self.hp
  }
 }
 const others=network.players.filter(p=>p.id!==network.id)
 const known=new Set(others.map(p=>p.id))
 for(const [id,remote] of remotes)if(!known.has(id))removeRemote(id,remote)
 for(const snapshot of others)updateRemote(snapshot,dt)
 camera.update(pos,dt,flight.flying&&mode==='iron')
 if(shake>0){
  // A few slow, quickly fading swings rather than a long buzz (fast shaking felt dizzy).
  shake=Math.max(0,shake-dt*(1.8+shake*2.5))
  camera.view.position.addScaledVector(right,Math.sin(now*.042)*shake*.8)
  camera.view.position.y+=Math.cos(now*.05)*shake*.3
  camera.view.updateMatrixWorld()
 }
 cars.update(network.cars,dt,drive.id,pos,drive.yaw,network.players)
 const placeLabel=(element:HTMLElement,at:T.Vector3,snapshot?:PlayerSnapshot)=>{
  projected.copy(at);projected.y+=2.06*duckScale
  const car=snapshot?.car??-1,seatIndex=snapshot?.seat??0
  const riding=car>=0&&cars.labelPosition(car,seatIndex,projected)
  projected.project(camera.view)
  element.hidden=Math.abs(projected.x)>1||Math.abs(projected.y)>1
  element.style.left=((projected.x+1)*innerWidth/2)+'px'
  element.style.top=((1-projected.y)*innerHeight/2-(riding?seatIndex*17:0))+'px'
  element.classList.toggle('car-label',riding)
 }
 const jarvisOn=playing&&!pickerOpen&&inventory.clothing.hat==='ironHelmet'&&alive
 jarvis.update(jarvisOn,others,camera.view,pos,(snapshot,out)=>{
  if((snapshot.car??-1)>=0&&cars.labelPosition(snapshot.car!,snapshot.seat??0,out))return
  const remote=remotes.get(snapshot.id)
  if(remote)out.copy(remote.avatar.root.position)
  else out.set(snapshot.x,snapshot.y,snapshot.z)
  out.y+=2.06*duckScale
 })
 for(const snapshot of others){
  const remote=remotes.get(snapshot.id)
  if(remote){if(jarvisOn)remote.label.hidden=true;else placeLabel(remote.label,remote.avatar.root.position,snapshot)}
 }
 selfCarLabel.hidden=(self?.car??-1)<0
 if(!selfCarLabel.hidden&&self){selfCarLabel.textContent=self.name;placeLabel(selfCarLabel,pos,self)}
 for(const [id,bubble] of bubbles){
  const at=id===network.id?pos:remotes.get(id)?.avatar.root.position
  if(!at||now>bubble.until){bubble.element.remove();bubbles.delete(id);continue}
  placeLabel(bubble.element,at,id===network.id?self:others.find(p=>p.id===id))
 }
 fountainCoins.update(network.coins,network.version,now,event=>{
  const thrower=event.player===network.id?player:remotes.get(event.player)?.avatar
  thrower?.tossCoin()
 })
 hitstop=Math.max(0,hitstop-dt)
 const ironPhase=flight.flying&&mode==='iron'?(flight.thrust>.22?2:1):0
 if(ironPhase>ironSound)audio.jetIgnition(ironPhase===2)
 ironSound=ironPhase
 player.setFlying(flight.flying,mode==='iron',flight.thrust)
 player.animate(hitstop>0?dt*.06:dt,Math.hypot(pos.x-oldX,pos.z-oldZ)>.004,running,self?.hp===0)
 player.root.visible=(self?.car??-1)<0
 for(const snapshot of others){const remote=remotes.get(snapshot.id);if(remote)remote.avatar.root.visible=(snapshot.car??-1)<0}
 world.setDoors(network.doors,dt)
 world.setProps(network.props,dt,now)
 world.setViewer(pos.x,pos.z,pos.y)
 if(playing){
  if(shownGold!==network.gold){shownGold=network.gold;goldLabel.textContent=shownGold===null?'— G':BigInt(shownGold).toLocaleString('ko-KR')+' G'}
  map.update(now,{id:network.id,x:pos.x,z:pos.z,yaw:player.root.rotation.y},others,network.state,self?.hp??maxHealth,self?.respawn??0,self?.maxHp??maxHealth)
  const rule=weapons[weapon],last=attackState.combo+1>=comboHits(weapon,arsenal.stars(weapon))
  const recover=(last?rule.recover:rule.chain)/1000
  hotbar.tool(inventory.tool,(self?.hookLeft??0)/1000,flight.flying&&mode==='bamboo')
  hotbar.skills(loadout.slots,s=>loadout.left(s,now))
  hotbar.update(cooldown,dodgeCooldown,weapon,arsenal.stars(weapon),Math.max(0,(attackState.attackReady-now)/1000),recover)
  const terrain=bounceAt(pos.x,pos.z)?'점프하면 계속 튀어요':springAt(pos.x,pos.z)?'회복 온천':boostAt(pos.x,pos.z)?'가속 발판':mudAt(pos.x,pos.z)?'진흙탕 · 이동이 느려져요':riverFlow(pos.x,pos.z)?'물살 · 움직이지 않아도 흘러가요':inCircle(pos.x,pos.z,windField)?'바람길 · 점프하면 옆으로 밀려요':''
  const target=network.state==='online'&&!riding&&!seat&&!flight.flying&&!swept?chooseInteraction(pos,network.cars,network.players,network.doors,useYaw):undefined
  const action=!!(seat||riding||target)
  prompt.hidden=!alive||!(action||terrain)
  prompt.querySelector('kbd')?.toggleAttribute('hidden',!action)
  if(seat)promptText.textContent='일어나기'
  else if(riding)promptText.textContent=(riding.kind==='bike'?'오토바이':seatLabel(self?.seat??0))+' · 내리기'+(honk?' · Space 경적':'')
  else if(target?.kind==='car')promptText.textContent=seatLabel(target.seat)+' 타기'
  else if(target?.kind==='warp')promptText.textContent=warps[target.id].label+' 이동'
  else if(target?.kind==='door')promptText.textContent=network.doors[target.id]?'문 닫기':'문 열기'
  else if(target?.kind==='fountain')promptText.textContent='동전 던지기 · 1G'
  else if(flight.flying&&mode==='iron'){prompt.hidden=false;promptText.textContent=(flight.thrust>.22?'가속 비행':'슈트 비행')+' · 고도 '+Math.round(pos.y)+'m'}
  else if(target?.kind==='seat')promptText.textContent=seats[target.id].kind==='bench'?'벤치에 앉기':'의자에 앉기'
  else promptText.textContent=terrain
 }
 // Shadows reach a little past the screen's corners (tall trees cast from just off screen).
 const reach=Math.ceil(camera.groundReach()+4)
 if(reach!==shadowReach){shadowReach=reach;Object.assign(sun.shadow.camera,{left:-reach,right:reach,top:reach,bottom:-reach});sun.shadow.camera.updateProjectionMatrix()}
 // Centred on what the camera sees, moved in whole shadow pixels so edges don't shimmer.
 const texel=2*shadowReach/shadowSize,focus=camera.focus
 sun.target.position.set(Math.round(focus.x/texel)*texel,0,Math.round(focus.z/texel)*texel)
 sun.position.copy(sun.target.position).add(sunOffset)
 equipmentFx.update(network.paint,network.hooks,now,network.version);fx.update(dt);waveFx.update(dt);fireworkFx.update(dt);world.update(dt);renderer.render(scene,camera.view)
})
