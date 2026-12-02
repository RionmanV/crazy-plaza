/// <reference types="vite/client" />
import {Cars} from './world/Cars'
import {canReachCar,freeSeat,driveCar,bumpVehicles,pushFromCars} from '../server/shared/cars.mjs'
/// <reference types="vite/client" />
import * as T from 'three'
import './style.css'
import {mountLobby} from './ui/Lobby'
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
import {castTarget} from '../server/shared/skills.mjs'
import {Arsenal} from './weapons/arsenal'
import {warpAt,warpDestination,warps,bounceAt,boostAt,mudAt,springAt,riverFlow,windField,inCircle} from '../server/shared/terrain.mjs'
import {walkSpeed,runSpeed,dodgeTime,dodgeSpeed,dodgeCooldown,jumpSpeed,fall,grounded,clearAt,duckScale,doorNear,maxHealth,walkTerrain,props} from '../server/shared/world.mjs'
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
Object.assign(sun.shadow.camera,{left:-19,right:19,top:19,bottom:-19,near:1,far:100})
sun.shadow.camera.updateProjectionMatrix()
const shadowSize=2048
sun.shadow.mapSize.set(shadowSize,shadowSize)
let shadowReach=19
sun.shadow.normalBias=.041
scene.add(sun,sun.target)
const cars=new Cars(scene,(x,z,power,own)=>{const p=player.root.position,d=Math.hypot(x-p.x,z-p.z);if(d>30)return;audio.crash(power,own?1:1-d/30);if(own)hitstop=Math.max(hitstop,Math.min(.12,power/150));shake=Math.max(shake,own?Math.min(.75,.15+power/30):d<6?.2:0)})
const world=new World(scene),player=new Player(),camera=new Camera()
// A knocked tree or piece of furniture nearby goes "뻑", and thumps when it lands.
const nearProp=(id:number)=>{const p=player.root.position,prop=props[id];return 1-Math.hypot(prop.x-p.x,prop.z-p.z)/26}
world.setupProps(id=>{const near=nearProp(id);if(near>0)audio.thud(props[id].kind==='tree',near)},
 id=>{const near=nearProp(id);if(near>0){audio.land(props[id].kind==='tree',near);if(props[id].kind==='tree'&&near>.75)shake=Math.max(shake,.18)}})
canvas.addEventListener('wheel',e=>{e.preventDefault();camera.zoomBy(e.deltaY)},{passive:false})
const map=new MapView(),network=new PlazaNetwork()
const audio=new ImpactAudio()
canvas.addEventListener('pointerdown',()=>audio.unlock())
const prompt=document.querySelector<HTMLElement>('#prompt')!
const promptText=prompt.querySelector('span')!

let weapon:WeaponName='fist'
const attackState={attackReady:0,lastAttackAt:-Infinity,combo:0}
function equip(next:WeaponName){
 if(next!==weapon){weapon=next;player.setWeapon(next);attackState.combo=0;attackState.lastAttackAt=-Infinity}
 arsenal.setEquipped(next)
}
const arsenal=new Arsenal()
const hotbar=new Hotbar()
// Right-edge menu: 가방 and 스킬 buttons, one panel open at a time.
const sideButtons={inventory:document.querySelector<HTMLButtonElement>('#open-inventory')!,skills:document.querySelector<HTMLButtonElement>('#open-skills')!}
const inventory=new Inventory(arsenal,equip,open=>{sideButtons.inventory.setAttribute('aria-pressed',String(open));if(open)skills.close()})
const loadout=new SkillLoadout()
// Only once the bag has arrived: syncing against the empty placeholder would wipe the 1/2/3 slots.
arsenal.onChange(()=>{if(arsenal.loaded)loadout.sync(arsenal.skills)})
const skills=new SkillBag(arsenal,loadout,(open:boolean)=>{sideButtons.skills.setAttribute('aria-pressed',String(open));if(open)inventory.close()})
sideButtons.inventory.onclick=()=>inventory.toggle()
sideButtons.skills.onclick=()=>skills.toggle()
// After joining, the server tells us the saved weapon; the bag (stars, copies) comes from the account.
network.onJoin=next=>{equip(next);void arsenal.load()}
let interact=false,castSlot=-1
const input=new Input(canvas,{
 map:()=>map.toggleMap(),help:()=>map.toggleHelp(),inventory:()=>inventory.toggle(),skills:()=>skills.toggle(),
 escape:()=>{if(inventory.open)inventory.close();else if(skills.open)skills.close();else map.escape()},
 // E equips the selected bag item while the bag is open; otherwise it opens/closes a door.
 use:()=>{if(!inventory.equipSelected())interact=true},
 // 1/2/3 cast whatever skill sits in that slot, at the ground under the mouse.
 cast:slot=>{castSlot=slot}
})
// Lightning: thunder and shake scale with how close the bolt lands to us.
const fx=new LightningFx(scene,(x,z)=>{
 const pos=player.root.position,near=Math.max(0,1-Math.hypot(x-pos.x,z-pos.z)/26)
 audio.thunder(.25+.75*near);shake=Math.max(shake,.08+.4*near)
})
const labels=document.querySelector<HTMLElement>('#plaza-names')!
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
network.onChat=messages=>{
 chat.add(messages)
 for(const m of messages){
  if(m.system||!m.by)continue
  let bubble=bubbles.get(m.by)
  if(!bubble){const element=document.createElement('div');element.className='chat-bubble';labels.append(element);bubble={element,until:0};bubbles.set(m.by,bubble)}
  bubble.element.textContent=m.text.length>60?m.text.slice(0,58)+'…':m.text
  bubble.until=performance.now()+4500+m.text.length*70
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
const history=new Map<number,{x:number;z:number;yaw:number;speed:number;vx:number;vz:number}>()
// The car we drive, predicted like our own position: where it is, its heading and speed.
const drive={id:-1,kind:'car',x:0,z:0,yaw:0,speed:0,vx:0,vz:0,spin:0}
let vy=0 // our own vertical speed; height is player.root.position.y
network.onSend=sequence=>{
 history.set(sequence,{x:player.root.position.x,z:player.root.position.z,yaw:drive.yaw,speed:drive.speed,vx:drive.vx,vz:drive.vz})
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

let playing=false,onlineId='',lastHit=0,lastLanded=0,lastHp=maxHealth,lastWarp=0,lastGrants=0
// hitstop: a split second where our own swing freezes on impact, so a hit lands with a "퍽".
let cooldown=0,dodgeLeft=0,shake=0,queuedAttack=0,hitstop=0
const dodgeDirection=new T.Vector3()
const sunOffset=new T.Vector3(-12,24,9)
mountLobby((active,appearance)=>{
 player.setAppearance(appearance)
 if(active===playing)return
 playing=active;input.setActive(active);map.setPlaying(active);chat.setActive(active)
 if(active){
  network.start(appearance);player.root.position.set(0,0,5);vy=0;player.root.rotation.y=.6
  cooldown=dodgeLeft=shake=queuedAttack=0;castSlot=-1;loadout.reset();onlineId='';lastHp=maxHealth;lastWarp=0;history.clear()
  attackState.attackReady=0;attackState.lastAttackAt=-Infinity;attackState.combo=0
 }else{
  network.close();inventory.close();skills.close()
  for(const [id,remote] of remotes)removeRemote(id,remote)
 }
})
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
 remote.avatar.setWeapon(snapshot.weapon)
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
  attack:false,jump:false,interact:false,weapon})
},1000)

renderer.setAnimationLoop((now:number)=>{
 const dt=Math.min(.06,Math.max(0,(now-previous)/1000));previous=now
 const pos=player.root.position,oldX=pos.x,oldZ=pos.z
 const actions=input.actions()
 const canAct=playing&&!map.blocked
 cooldown=Math.max(0,cooldown-dt);dodgeLeft=Math.max(0,dodgeLeft-dt)
 right.setFromMatrixColumn(camera.view.matrixWorld,0);right.y=0;right.normalize()
 up.set(-right.z,0,right.x)
 motion.set(0,0,0)
 const gas=canAct?input.axis('KeyW','KeyS'):0,steer=canAct?input.axis('KeyD','KeyA'):0
 if(canAct){
  motion.copy(right).multiplyScalar(input.axis('KeyD','KeyA')).addScaledVector(up,input.axis('KeyS','KeyW')).normalize()
  if(input.hasPointer){
   ray.setFromCamera(input.pointer,camera.view)
   if(ray.ray.intersectPlane(ground,aim)&&Math.hypot(aim.x-pos.x,aim.z-pos.z)>.03)
    player.root.rotation.y=Math.atan2(aim.x-pos.x,aim.z-pos.z)
  } else if(motion.lengthSq()>.01)player.root.rotation.y=Math.atan2(motion.x,motion.z)
 }
 const self=network.players.find(p=>p.id===network.id)
 const running=canAct&&input.run, alive=(!self||self.hp>0)
 const dodging=canAct&&alive&&(self?.car??-1)<0&&actions.dodge&&cooldown<=0
 if(dodging){
  cooldown=dodgeCooldown;dodgeLeft=dodgeTime
  dodgeDirection.copy(motion)
  if(dodgeDirection.lengthSq()<.01)dodgeDirection.set(Math.sin(player.root.rotation.y),0,Math.cos(player.root.rotation.y))
  player.roll(Math.atan2(dodgeDirection.x,dodgeDirection.z));audio.roll()
 }
 const jumping=canAct&&alive&&(self?.car??-1)<0&&actions.jump&&grounded({x:pos.x,z:pos.z,y:pos.y,vy},network.doors)
 if(jumping){vy=jumpSpeed;player.jump();audio.hop()}
 // A click slightly before the next swing is ready is buffered, so mashing still chains the one-two.
 if(canAct&&(self?.car??-1)<0&&actions.attack)queuedAttack=now+180
 let attacking=false
 if(canAct&&alive&&dodgeLeft<=0&&now<=queuedAttack){
  const side=startAttack(attackState,weapon,now,0,arsenal.stars(weapon))
  if(side>=0){
   attacking=true;queuedAttack=0
   player.strike(side)
   if(weapon==='katana')audio.slash(side,windupFor('katana',2)/4000);else audio.swing(weapon==='hammer')
   shake=Math.max(shake,weapon==='hammer'?.08:.12)
  }
 }
 const interacting=canAct&&alive&&interact;interact=false
 const slot=castSlot;castSlot=-1
 const skill=slot>=0?loadout.slots[slot]:null
 if(skill&&canAct&&alive&&(self?.car??-1)<0&&network.state==='online'&&input.hasPointer&&loadout.left(skill,now)<=0){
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
  if(alive){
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
    walkTerrain(pos,direction.x*speed*dt,direction.z*speed*dt,dt,network.doors,dodgeLeft>0)
    pushFromCars(pos,network.cars,network.doors)
   }
   const body={x:pos.x,z:pos.z,y:pos.y,vy,bounced:false}
   fall(body,dt,network.doors);pos.y=body.y;vy=body.vy
   if(body.bounced){player.jump();audio.boing();shake=Math.max(shake,.12);world.bounceAt(pos.x,pos.z)}
   if(interacting&&network.state==='retry'&&pos.y<.5){
    const gate=warpAt(pos.x,pos.z)
    if(gate>=0){const dest=warpDestination(gate);pos.set(dest.x,0,dest.z);vy=0;camera.update(pos,10)}
   }
  }
  network.update(now,{x:motion.x,z:motion.z,gas,steer,yaw:player.root.rotation.y,run:running,dodge:dodging,attack:attacking,
   jump:jumping,interact:interacting,weapon})
  if(self&&network.version!==seenVersion){
   seenVersion=network.version
   const fresh=onlineId!==self.id
   if(fresh){
    onlineId=self.id;lastGrants=self.grants??0;lastWarp=self.warped??0;lastHit=self.hit;lastLanded=self.landed;lastHp=self.hp;cooldown=self.cooldown;dodgeLeft=0
    if(self.appearance)player.setAppearance(self.appearance);pos.x=self.x;pos.z=self.z;pos.y=self.y??0;vy=self.vy??0;history.clear()
    camera.update(pos,10)
   }else if((self.warped??0)!==lastWarp || (lastHp===0&&self.hp>0)){
    lastWarp=self.warped??0;pos.set(self.x,self.y??0,self.z);vy=self.vy??0;dodgeLeft=0
    history.clear();camera.update(pos,10)
   }else reconcile(self)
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
 camera.update(pos,dt)
 if(shake>0){
  // A few slow, quickly fading swings rather than a long buzz (fast shaking felt dizzy).
  shake=Math.max(0,shake-dt*(1.8+shake*2.5))
  camera.view.position.addScaledVector(right,Math.sin(now*.042)*shake*.8)
  camera.view.position.y+=Math.cos(now*.05)*shake*.3
  camera.view.updateMatrixWorld()
 }
 for(const remote of remotes.values()){
  projected.copy(remote.avatar.root.position);projected.y+=2.06*duckScale;projected.project(camera.view)
  remote.label.hidden=Math.abs(projected.x)>1||Math.abs(projected.y)>1
  remote.label.style.left=((projected.x+1)*innerWidth/2)+'px'
  remote.label.style.top=((1-projected.y)*innerHeight/2)+'px'
 }
 for(const [id,bubble] of bubbles){
  const at=id===network.id?player.root.position:remotes.get(id)?.avatar.root.position
  if(!at||now>bubble.until){bubble.element.remove();bubbles.delete(id);continue}
  projected.copy(at);projected.y+=2.06*duckScale;projected.project(camera.view)
  bubble.element.hidden=Math.abs(projected.x)>1||Math.abs(projected.y)>1
  bubble.element.style.left=((projected.x+1)*innerWidth/2)+'px'
  bubble.element.style.top=((1-projected.y)*innerHeight/2)+'px'
 }
 hitstop=Math.max(0,hitstop-dt)
 player.animate(hitstop>0?dt*.06:dt,Math.hypot(pos.x-oldX,pos.z-oldZ)>.004,running,self?.hp===0)
 cars.update(network.cars,dt,drive.id,pos,drive.yaw,network.players)
 player.root.visible=(self?.car??-1)<0
 for(const snapshot of others){const remote=remotes.get(snapshot.id);if(remote)remote.avatar.root.visible=(snapshot.car??-1)<0}
 world.setDoors(network.doors,dt)
 world.setProps(network.props,dt,now)
 world.setViewer(pos.x,pos.z)
 if(playing){
  map.update(now,{id:network.id,x:pos.x,z:pos.z,yaw:player.root.rotation.y},others,network.state,self?.hp??maxHealth,self?.respawn??0)
  const rule=weapons[weapon],last=attackState.combo+1>=comboHits(weapon,arsenal.stars(weapon))
  const recover=(last?rule.recover:rule.chain)/1000
  hotbar.skills(loadout.slots,s=>loadout.left(s,now))
  hotbar.update(cooldown,dodgeCooldown,weapon,arsenal.stars(weapon),Math.max(0,(attackState.attackReady-now)/1000),recover)
  const gate=pos.y<.5?warpAt(pos.x,pos.z):-1
  const door=network.state==='online'?doorNear(pos.x,pos.z):-1
  const terrain=bounceAt(pos.x,pos.z)?'점프하면 계속 튀어요':springAt(pos.x,pos.z)?'회복 온천':boostAt(pos.x,pos.z)?'가속 발판':mudAt(pos.x,pos.z)?'진흙탕 · 이동이 느려져요':riverFlow(pos.x,pos.z)?'물살 · 움직이지 않아도 흘러가요':inCircle(pos.x,pos.z,windField)?'바람길 · 점프하면 옆으로 밀려요':''
  const taken=(id:number)=>new Set(network.players.filter(p=>p.car===id&&p.hp>0).map(p=>p.seat??-1))
  const reachable=network.cars.find(c=>canReachCar(pos,c,network.doors)&&freeSeat(pos,c,taken(c.id))>=0)
  const riding=network.cars.find(c=>c.id===self?.car)
  const carNear=!!riding||!!reachable
  prompt.hidden=!alive||!(carNear||gate>=0||door>=0||terrain)
  prompt.querySelector('kbd')?.toggleAttribute('hidden',!carNear&&gate<0&&door<0)
  if(carNear)promptText.textContent=riding?(riding.kind==='bike'?'오토바이 · E 내리기':(['운전석','조수석'][self?.seat??0]??'뒷좌석')+' · E 내리기')
   :reachable?.kind==='bike'?'오토바이 타기':reachable?.kind==='retona'?'레토나 타기 · 가까운 빈 좌석':'가까운 쪽 좌석 타기 · 왼쪽 운전석'
  else if(gate>=0)promptText.textContent=warps[gate].label+' 이동'
  else if(door>=0)promptText.textContent=network.doors[door]?'문 닫기':'문 열기'
  else promptText.textContent=terrain
 }
 // Shadows reach a little past the screen's corners (tall trees cast from just off screen).
 const reach=Math.ceil(camera.groundReach()+4)
 if(reach!==shadowReach){shadowReach=reach;Object.assign(sun.shadow.camera,{left:-reach,right:reach,top:reach,bottom:-reach});sun.shadow.camera.updateProjectionMatrix()}
 // Centred on what the camera sees, moved in whole shadow pixels so edges don't shimmer.
 const texel=2*shadowReach/shadowSize,focus=camera.focus
 sun.target.position.set(Math.round(focus.x/texel)*texel,0,Math.round(focus.z/texel)*texel)
 sun.position.copy(sun.target.position).add(sunOffset)
 fx.update(dt);waveFx.update(dt);fireworkFx.update(dt);chat.update(now);world.update(dt);renderer.render(scene,camera.view)
})
