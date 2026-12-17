import * as T from 'three'
import {box,cylinder,oval,material} from '../core/shapes'
import {characters, normalizeAppearance, type Appearance} from '../../server/shared/characters.mjs'
import {apparelSlots,normalizeApparel,hasJetSet,type Apparel} from '../../server/shared/apparel.mjs'
import {createWearMounts,setWearMeshes} from './ApparelModel'
import {animateFashion} from './FashionModels'
import {JetBallModel} from './JetArmor'
import {avatarFit,avatarLegs,buildAvatar,coatMaterial,fitAvatarLeg,poseDanceArm,restoreDanceArm} from './AvatarModel'
import {loveOptionsPose} from './LoveOptions'
import {Combat} from '../weapons/Combat'
import {buildMug,animateMug,buildFood} from './CocoaMug'
import {throwRelease,throwLength} from '../../server/shared/cocoa.mjs'
import {carriedTricks} from '../weapons/TrickFx'
import {dodgeTime,jumpTime,duckScale} from '../../server/shared/world.mjs'
import {isHammer,isGun,isCompactGun,type CompactGun,type WeaponName} from '../../server/shared/weapons.mjs'
import {toyHammerModel,woodHammerModel} from '../weapons/HammerModel'
import {baseballBatModel,batonModel,katanaModel} from '../weapons/MeleeModels'
import {emoteOf,clapBeats,danceIds} from '../../server/shared/emotes.mjs'
import {roastColor} from '../../server/shared/marshmallow.mjs'
import {horseGripZ} from '../../server/shared/plaza-interactions.mjs'
import {diveLaunch} from '../../server/shared/waterpark.mjs'

export type PhonePose='read'|'camera'|'shoot'

const swoosh=new T.RingGeometry(.9,1.09,22,1,-.5,2.45)
swoosh.rotateX(-Math.PI/2)
// Wide flat arc for the giant hammer's side sweep (theta = sweep yaw - 90deg).
const sweepArc=new T.RingGeometry(1.4,2.6,32,1,-3.25,3.85)
sweepArc.rotateX(-Math.PI/2)
const sparks=new T.OctahedronGeometry(.12)
const puff=new T.IcosahedronGeometry(.16,0)
// Katana cut trail: a thin arc in the cut's own (diagonal) plane, built in the XY plane.
// Sized to the hit: the outer edge reaches the katana's cut range (2.9 m with the duck's .8 scale).
const cutArc=new T.RingGeometry(2.25,3.45,32,1,.26,2.7)
const stabLine=new T.BoxGeometry(.035,.035,1.3)
const repulsorLens=new T.MeshBasicMaterial({color:0xb8f5ff})
const centre=.62 // roll pivot height: the middle of the round duck body
const seatHopTime=.38
const bouncePoseTime=.24
const vertical=new T.Vector3(0,1,0)
const rollerHand=new T.Vector3()
const cupHold=new T.Vector3(0,.67,.51),cupBase=new T.Vector3(),cupContact=new T.Vector3(),cupHand=new T.Vector3()
const mouthByAnimal={duck:[-.037,.568],bear:[-.053,.446],rabbit:[-.063,.448],wolf:[-.056,.564],fox:[-.056,.538],cat:[-.052,.448],genrang:[-.071,.454]}
const cupTilt=new T.Quaternion(),xAxis=new T.Vector3(1,0,0)
const handOffset=new T.Vector3()
const handDirection=new T.Vector3()
const stanceMatrix=new T.Matrix4(),danceInverse=new T.Matrix4()

// Giant hammer pose as yaw (sweep) and tilt of the hammer wing; tilt 0 holds the handle level
// and pointing forward. It rests over the shoulder, winds back to one side, then sweeps flat.
// Idle carry spread: wing out from the body, hammer twisted and slanted outward.
const carryWide=.34,carryTwist=-.3,carrySlant=.6
const carryYaw=-.4,carryTilt=-2.15,windYaw=2.35,endYaw=-1.75,windTilt=-.4,sweepTilt=-.08
const lerp=T.MathUtils.lerp
// Katana directions (body space; the duck faces +z and the sword hand is the +x wing).
const down=new T.Vector3(0,-1,0),ahead=new T.Vector3(0,0,1)
// The two cut planes: first from high on the sword side down across the body, then mirrored: an X.
const cutAxes=[new T.Vector3(1,1,0).normalize(),new T.Vector3(-1,1,0).normalize()]
const cutStart=1.3,cutEnd=-1.15 // angle from straight ahead toward the axis (rad)
const katanaCarry=new T.Vector3(.32,.74,.58).normalize() // held up, forward and a little out: ready
const katanaQ=(d:T.Vector3,out:T.Quaternion)=>out.setFromUnitVectors(down,d)
// Biased forward so the blade stays in front of the body all the way through the cut.
const cutDir=(axis:T.Vector3,angle:number,out:T.Vector3)=>out.copy(ahead).multiplyScalar(Math.cos(angle)+.35).addScaledVector(axis,Math.sin(angle)).normalize()
const scratchV=new T.Vector3(),scratchQ=new T.Quaternion(),poseQ=new T.Quaternion(),basis=new T.Matrix4()
const bowTip=new T.Vector3(),bowNock=new T.Vector3(),bowUp=new T.Vector3(0,1,0)
const carryQ=katanaQ(katanaCarry,new T.Quaternion())

const slipTime=1.1
const compactBox=new T.BoxGeometry(1,1,1)
const compactColors={
 uzi:new T.MeshStandardMaterial({color:0x23c9cd}),
 glock:new T.MeshStandardMaterial({color:0xffba32}),
 trim:new T.MeshStandardMaterial({color:0x344058})
}
function compactModel(){
 const group=new T.Group()
 const shell=new T.Mesh(compactBox,compactColors.uzi),handle=new T.Mesh(compactBox,compactColors.trim)
 const tip=new T.Mesh(compactBox,compactColors.trim)
 handle.scale.set(.1,.24,.12);handle.position.y=-.12
 tip.scale.set(.1,.1,.16);tip.position.z=.36
 group.add(shell,handle,tip);group.visible=false
 return {group,shell,tip}
}
export class Player {
 sidearm:CompactGun|null=null
 sideKick=0
 private readonly extras=carriedTricks()
 setTricks(giant:boolean,umbrella:boolean){
  this.root.scale.setScalar(duckScale*(giant?2:1))
  this.extras.umbrella.visible=umbrella
 }
 private readonly primaryModel=compactModel()
 private readonly secondaryModel=compactModel()
 readonly root=new T.Group()
 readonly body=new T.Group()
 readonly wear=createWearMounts()
 private clothing:Apparel=normalizeApparel(null)
 private ironFlight=false
 private ironBoost=0
 private flightPose=0
 private flightPitch=0
 private diveActive=false
 private diveVelocity=0
 private diveWeight=0
 private divePitch=0
 setDiving(active:boolean,vy:number){this.diveActive=active;this.diveVelocity=vy}
 // Freestyle (자유형): swimming with Shift held — lying forward on the water, arms windmilling in
 // turn, feet kicking.
 private swimActive=false
 private swimWeight=0
 private swimPhase=0
 setSwimming(active:boolean){this.swimActive=active}
 // On a water ride: how far the rider is pitched nose-up (right over in the aqua loop).
 private ridePitch=0
 setRidePitch(pitch:number){this.ridePitch=pitch}
 // 파도풀: riding the wave (on the way up and on the crest) the duck bobs and rocks a little.
 private surfActive=false
 private surfWeight=0
 private surfTime=0
 private surfRoll=0
 setSurfing(active:boolean){this.surfActive=active}
 private jetTime=0
 private jetBall?:JetBallModel
 private inJetBall=false
 private sprintPose=0
 readonly combat=new Combat()
 private roller=new T.Group()
 private phase=0
 private arm=new T.Group()
 private otherArm=new T.Group()
 private face=new T.Group()
 private readonly phoneRig=new T.Group()
 private phonePose:PhonePose|undefined
 private phoneLift=0
 private phoneLandscape=0
 private phoneShutter=0
 // NPCs only (관리자 NPC 탭): crouched down crying (웅크려 울기), with tears running down.
 private crouchCry=0
 private crying=false
 private readonly tears=new T.Group()
 private feet:T.Mesh[]=[]
 private hammer=new T.Group()
 private hammerHead=new T.Group()
 private readonly woodenHammer=woodHammerModel()
 private readonly toyHammer=toyHammerModel(this.hammerHead)
 private katana=new T.Group()
 private katanaGrip!:T.Mesh
 private batonGrip!:T.Mesh
 private readonly baton=new T.Group()
 private readonly baseballBat=baseballBatModel()
 private baseballDraw=0
 private baseballPose=0
 private baseballCoil?:T.Group
 private readonly repulsor=new T.Group()
 private readonly repulsorTarget=new T.Vector3()
 private hasRepulsorTarget=false
 private repulsorFlash=0
 private repulsorReach=0
 private beaming=false
 private readonly bamboo=new T.Group()
 private readonly blades=new T.Group()
 private readonly paintRoller=new T.Group()
 private readonly rollerDrum=new T.Group()
 private readonly rifle=new T.Group()
 private readonly akParts=new T.Group()
 private readonly rifleAim=new T.Vector3()
 private hasRifleAim=false
 private readonly rifleFlash=new T.Mesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0xffc35c}))
 private rifleKick=0
 // 활: a wooden recurve bow held out in the left wing; the right wing draws the string (bowPull
 // 0..1) with an arrow on it, and lets go (bowSnap) when it looses.
 private readonly bow=new T.Group()
 private readonly bowStrings=[0,1].map(()=>new T.Mesh(new T.CylinderGeometry(.014,.014,1,5),new T.MeshStandardMaterial({color:0xf6efe0,roughness:.6})))
 private readonly bowArrow=new T.Group()
 private bowPull=0
 private bowSnap=0
 private rolling=false
 private rollerLower=0
 private seated=false
 private seatPose=0
 climbing=false
 private spinner=false
 private carousel=false
 private swingTilt:number|undefined
 private seesawTilt:number|undefined
 private spinnerPush=0
 private spinnerPedal=0
 private spinnerBlend=0
 private articulatedLegs:T.Mesh[]=[]
 private readonly seatGrip=new T.Group()
 private readonly legHip=new T.Vector3()
 // 마시멜로 on a stick: held up in front, pushed out over the fire while toasting (the stick
 // telescopes so it reaches the flames from the benches too).
 private readonly snackRig=new T.Group()
 private readonly snackStick=new T.Mesh(new T.CylinderGeometry(.016,.016,1,6),new T.MeshStandardMaterial({color:0x9b7a55,roughness:1}))
 private readonly snackPuff=new T.Mesh(new T.BoxGeometry(.2,.23,.2),new T.MeshStandardMaterial({color:0xfffaf0,roughness:.95}))
 private readonly snackFlame=new T.Mesh(new T.BoxGeometry(.1,.14,.1),new T.MeshBasicMaterial({color:0xff8a24,toneMapped:false}))
 // 코코아 cup: held up in front of the chest; a sip lifts it to the beak and tips it.
 private readonly cocoaMug=buildMug()
 // What is in hand when it is not cocoa (크레이지 베이's food court).
 private readonly foods={burger:buildFood('burger'),chicken:buildFood('chicken'),churros:buildFood('churros')}
 private treat:'cocoa'|'burger'|'chicken'|'churros'='cocoa'
 private readonly cocoaRig=new T.Group()
 private cocoaLeft=0
 private cocoaPose=0
 private sipTime=-1
 // How full the cup looks (2 full .. 0 empty): it drains while the cup is tipped, not at once.
 private cocoaLevel=0
 private sipFrom=0
 // After the last sip the empty cup is lowered and shrinks away (seconds into that, -1: not).
 private emptyTime=-1
 // E with a cup or a marshmallow in hand: a quick wind-up and toss (seconds into it, -1: not).
 private throwTime=-1
 private throwKind:'cocoa'|'snack'|null=null
 private snackRoast:number|null=null
 private snackRoasting=false
 private snackReach=0
 private snackPose=0
 private snackLength=.55
 private snackTime=0
 private lying=false
 private seatHop=0
 private seatStartYaw=0
 private readonly seatOffset=new T.Vector3()
 private tossLeft=0
 // 감정표현 playing: which, seconds into it, and how long it lasts (moving cuts it short).
 private emoteId=''
 private emoteTime=0
 private emoteLength=0
 private readonly emoteHands=new T.Group()
 onClap?:()=>void
 // 구세군's hand bell: each time the clapper strikes (strength 1 → fading).
 onBellRing?:(strength:number)=>void
 private weapon:WeaponName='fist'
 private hitTimer=0
 private rollTimer=0
 // 바나나 껍질: feet out from under, flat on the back for a moment, then up again.
 private slipTimer=0
 private slipRoll=0
 private rollYaw=0
 private jumpTimer=0
 private fashionYaw=0
 private fashionY=0
 private bounceTimer=0
 get currentAppearance(){return this.appearance??normalizeAppearance(null)}
 private appearance?:Appearance
 private hammerGrip:T.Mesh
 private readonly trailMaterial=new T.MeshBasicMaterial({color:0xfff3bd,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide})
 private readonly sparkMaterial=new T.MeshBasicMaterial({color:0xffca68,transparent:true})
 private readonly dustMaterial=new T.MeshBasicMaterial({color:0xf8f0dc,transparent:true,opacity:0,depthWrite:false})
 private readonly trailPivot=new T.Group()
 private readonly trail=new T.Mesh(swoosh,this.trailMaterial)
 private readonly sweepTrail=new T.Mesh(sweepArc,this.trailMaterial)
 private readonly cutTrail=new T.Mesh(cutArc,this.trailMaterial)
 private readonly stabs=new T.Group()
 private readonly impact=new T.Group()
 private readonly dust=new T.Group()
 constructor(appearance?:Appearance) {
  this.root.add(this.bamboo)
  this.bamboo.visible=false;this.bamboo.position.y=1.9
  cylinder(this.bamboo,0x94bd54,0,0,0,.055,.075,.46,10)
  this.blades.position.y=.23;this.bamboo.add(this.blades)
  oval(this.blades,0xcddd72,0,0,0,.63,.035,.105)
  const rotorDisc=new T.Mesh(new T.RingGeometry(.15,.72,36),new T.MeshBasicMaterial({
   color:0xbadf77,side:T.DoubleSide,transparent:true,opacity:.23,depthWrite:false
  }))
  rotorDisc.rotation.x=-Math.PI/2;this.blades.add(rotorDisc)
  for(let i=0;i<3;i++){
   const sweep=new T.Mesh(new T.RingGeometry(.44,.73,12,1,i*Math.PI*2/3,.87),new T.MeshBasicMaterial({
    color:0xf0ffd0,side:T.DoubleSide,transparent:true,opacity:.38,depthWrite:false
   }))
   sweep.rotation.x=-Math.PI/2;sweep.position.y=.008;this.blades.add(sweep)
  }
  this.paintRoller.visible=false
  const bar=(from:T.Vector3,to:T.Vector3,radius:number,color:number)=>{
   const span=new T.Vector3().subVectors(to,from),mid=from.clone().lerp(to,.5)
   const part=cylinder(this.paintRoller,color,mid.x,mid.y,mid.z,radius,radius,span.length(),12)
   part.quaternion.setFromUnitVectors(vertical,span.normalize())
  }
  bar(new T.Vector3(-.36,0,0),new T.Vector3(.36,0,0),.047,0xc9d2d6)
  for(const x of [-.22,.22]){
   cylinder(this.paintRoller,0x37515c,x,0,0,.068,.068,.24,12).rotation.z=Math.PI/2
  }
  for(const side of [-1,1]){
   const bend=new T.Vector3(side*.82,-.33,.48)
   bar(new T.Vector3(side*.33,0,0),bend,.045,0xc9d2d6)
   bar(bend,new T.Vector3(side*.82,-.38,.83),.045,0xc9d2d6)
  }
  cylinder(this.paintRoller,0xc9d2d6,0,-.38,.83,.045,.045,1.66,12).rotation.z=Math.PI/2
  this.paintRoller.add(this.rollerDrum);this.rollerDrum.position.set(0,-.38,.83)
  const drum=cylinder(this.rollerDrum,0x62d2dc,0,0,0,.23,.23,1.48,24)
  drum.rotation.z=Math.PI/2
  for(const x of [-.75,.75]){
   const cap=cylinder(this.rollerDrum,0x435859,x,0,0,.2,.2,.07,16)
   cap.rotation.z=Math.PI/2
  }
  const stock=0x835c40,steel=0x45555b,trim=0x2b3a40
  this.rifleBox(stock,.17,.16,.45,0,-.032,-.243)
  this.rifleBox(steel,.19,.17,.43,0,0,.13)
  this.rifleBox(stock,.19,.145,.37,0,-.017,.47)
  this.rifleBox(trim,.07,.12,.12,.01,.126,.07)
  this.rifleBox(trim,.10,.23,.13,0,-.15,.13).rotation.x=-.22
  this.rifleBox(steel,.11,.20,.125,0,-.14,.26).rotation.x=.24
  cylinder(this.rifle,trim,0,.023,.73,.045,.045,.2,12).rotation.x=Math.PI/2
  this.rifleFlash.position.set(0,.023,.84);this.rifleFlash.scale.set(.16,.15,.28)
  this.rifle.add(this.rifleFlash);this.rifleFlash.visible=false;this.rifle.visible=false
  // AK-47: the same gun with a curved magazine, a gas tube over the barrel and a front sight.
  const ak=this.akParts,dark=new T.MeshStandardMaterial({color:0x26292b,roughness:.55,metalness:.4})
  for(const [y,z,rx] of [[-.2,.2,.18],[-.31,.24,.42],[-.4,.3,.68]] as const){const m=new T.Mesh(new T.BoxGeometry(.07,.13,.1),dark);m.position.set(0,y,z);m.rotation.x=rx;ak.add(m)}
  const tube=new T.Mesh(new T.CylinderGeometry(.022,.022,.36,8),dark);tube.rotation.x=Math.PI/2;tube.position.set(0,.08,.5);ak.add(tube)
  const sight=new T.Mesh(new T.BoxGeometry(.02,.07,.02),dark);sight.position.set(0,.08,.78);ak.add(sight)
  this.rifle.add(ak)
  this.buildBow()
  this.root.scale.setScalar(duckScale)
  this.root.add(this.roller,this.trailPivot,this.impact,this.dust)
  this.roller.rotation.order='YXZ'
  this.roller.position.y=centre
  this.roller.add(this.body)
  this.hammerGrip=this.buildHammer(0xf4c66d)
  this.katanaGrip=this.buildKatana(0xf4c66d)
  this.batonGrip=this.buildBaton(0xf4c66d)
  this.buildRepulsor()
  this.buildSnack()
  this.cocoaRig.add(this.cocoaMug.group,this.foods.burger,this.foods.chicken,this.foods.churros);this.cocoaRig.visible=false;this.arm.add(this.cocoaRig)
  box(this.phoneRig,0x473958,0,0,0,.25,.40,.058)
  box(this.phoneRig,0x202237,0,0,-.031,.231,.38,.014)
  box(this.phoneRig,0x91c8f2,0,-.003,-.040,.203,.327,.008)
  box(this.phoneRig,0x2d283b,-.061,.121,.036,.098,.112,.021)
  oval(this.phoneRig,0x7c9dc3,-.068,.143,.050,.024,.024,.008)
  oval(this.phoneRig,0x211f35,-.068,.089,.050,.021,.021,.008)
  this.phoneRig.visible=false
  // A little smaller than it was drawn, so it fits the duck's short arm and small hand.
  this.phoneRig.scale.setScalar(.8)
  this.setAppearance(appearance)
  this.trailPivot.add(this.trail,this.sweepTrail)
  this.trail.position.set(.08,.91,.43)
  this.trail.visible=false
  this.sweepTrail.position.y=.85
  this.sweepTrail.visible=false
  // Katana trails live on the root (body space, never mirrored): the cut arc and the stab streaks.
  this.root.add(this.cutTrail,this.stabs)
  this.cutTrail.position.set(.1,.95,.2);this.cutTrail.visible=false
  for(let i=0;i<5;i++)this.stabs.add(new T.Mesh(stabLine,this.trailMaterial))
  this.stabs.visible=false
  for(let i=0;i<9;i++)this.impact.add(new T.Mesh(sparks,this.sparkMaterial))
  this.impact.visible=false
  for(let i=0;i<7;i++)this.dust.add(new T.Mesh(puff,this.dustMaterial))
  this.dust.visible=false
 }
 private rifleBox(color:number,w:number,h:number,d:number,x:number,y:number,z:number){
  const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),material(color))
  mesh.position.set(x,y,z);mesh.castShadow=true;this.rifle.add(mesh)
  return mesh
 }
 private buildHammer(base:number){
  const h=this.hammer
  this.arm.add(h)
  // Both models share the same grip and swing pivot.
  h.position.set(.08,-.31,.09)
  h.add(this.woodenHammer,this.toyHammer)
  const fist=oval(h,base,0,0,0,.16,.15,.16)
  h.visible=false
  return fist
 }
 // A slim katana: wrapped grip through the wing-tip hand, a round guard, and a long pale blade
 // running down the wing (-y), with one straight bevel and a pointed tip.
 // 경찰봉: gripped in the wing-tip hand like the katana, carried pointing ahead and down.
 private buildBaton(base:number){
  const b=this.baton
  this.arm.add(b)
  b.position.set(.08,-.31,.09)
  b.add(batonModel())
  const fist=oval(b,base,0,0,0,.16,.15,.16)
  b.visible=false
  return fist
 }
 private buildKatana(base:number){
  const k=this.katana
  this.arm.add(k)
  k.position.set(.08,-.31,.09)
  k.add(katanaModel())
  const fist=oval(k,base,0,0,0,.16,.15,.16)
  k.visible=false
  return fist
 }
 setAppearance(value:unknown){
  const next=normalizeAppearance(value)
  if(this.appearance?.animal===next.animal&&this.appearance.color===next.color)return
  this.appearance=next
  this.body.clear();this.face.clear();this.arm.clear();this.otherArm.clear()
  this.feet=buildAvatar(this.body,this.face,[this.arm,this.otherArm],next,this.wear)
  this.face.add(this.tears)
  this.articulatedLegs=avatarLegs(this.body,coatMaterial(characters[next.animal].colors[next.color].fur))
  this.articulatedLegs.forEach(leg=>{leg.visible=false})
  this.arm.add(this.extras.hand)
  this.body.add(this.extras.umbrella)
  this.extras.umbrella.visible=this.extras.hand.visible=false
  this.body.add(this.paintRoller,this.rifle,this.bow,this.phoneRig,this.primaryModel.group,this.secondaryModel.group)
  setWearMeshes(this.wear,this.clothing)
  this.arm.add(this.hammer)
  this.hammerGrip.material=coatMaterial(characters[next.animal].colors[next.color].fur)
  this.arm.add(this.katana,this.baseballBat)
  this.baseballBat.visible=this.weapon==='baseball_bat'
  this.katanaGrip.material=this.batonGrip.material=this.hammerGrip.material
  this.arm.add(this.repulsor)
  this.arm.add(this.snackRig,this.cocoaRig)
  if(this.grandma)this.grandmaKit()
  if(this.robotDuck)this.robotDuckKit()
  if(this.bellRinger)this.bellKit()
 }
 setClothing(value:unknown){
  const next=normalizeApparel(value)
  if(apparelSlots.every(slot=>this.clothing[slot]===next[slot]))return
  this.clothing=next;setWearMeshes(this.wear,next)
  if(this.bellRinger)this.redCoat()
 }
 private buildRepulsor(){
  oval(this.repulsor,0x9f2f3b,.075,-.252,.053,.175,.145,.158)
  oval(this.repulsor,0xf0b85b,.074,-.324,.065,.134,.103,.12)
  const lens=oval(this.repulsor,0x6cddff,.072,-.346,.15,.071,.066,.044)
  lens.material=repulsorLens
  this.repulsor.visible=false;this.arm.add(this.repulsor)
 }
 setRepulsor(beaming:boolean,flash=false,target?:T.Vector3){
  this.beaming=beaming
  if(flash)this.repulsorFlash=.20
  if(target)this.repulsorTarget.copy(target)
  this.hasRepulsorTarget=!!target
 }
 repulsorPalm(out:T.Vector3){
  if(this.weapon!=='repulsor'||this.repulsorReach<.45)return false
  this.repulsor.localToWorld(out.set(.072,-.346,.15))
  return true
 }
 // roast: null when not holding one. reach: how far the fire is while toasting over it (0: not).
 setSnack(roast:number|null,roasting=false,reach=0){
  this.snackRoast=roast;this.snackRoasting=roast!==null&&roasting;this.snackReach=this.snackRoasting?reach:0
  if(roast!==null)(this.snackPuff.material as T.MeshStandardMaterial).color.setHex(roastColor(roast))
 }
 // 구세군 (shared/charity.mjs): the coat from the server painted red, a red peaked cap with a black
 // band and a gold badge, and a brass hand bell that rings every few seconds.
 private bellRinger=false
 private bell:T.Group|null=null
 private bellTime=0
 dressBellRinger(){this.bellRinger=true;this.bellKit()}
 private redCoat(){
  const red=new T.MeshStandardMaterial({color:0xc61f2b,roughness:.5,metalness:.05}),seam=new T.MeshStandardMaterial({color:0x7c121b,roughness:.6})
  for(const part of [this.wear.outfit,...this.wear.sleeves])part.traverse(object=>{
   const mesh=object as T.Mesh,paint=mesh.material as T.MeshStandardMaterial|undefined
   if(!mesh.isMesh||!paint?.color)return
   const hex=paint.color.getHex()
   if(hex===0x2f4b70){const m=red.clone();m.side=paint.side;mesh.material=m}
   else if(hex===0x1f344f)mesh.material=seam
  })
 }
 private bellKit(){
  this.redCoat()
  const red=new T.MeshStandardMaterial({color:0xc61f2b,roughness:.55}),black=new T.MeshStandardMaterial({color:0x1b1a1e,roughness:.4})
  const gold=new T.MeshStandardMaterial({color:0xe2b347,roughness:.3,metalness:.8})
  const add=(parent:T.Object3D,geometry:T.BufferGeometry,paint:T.Material,x:number,y:number,z:number)=>{const m=new T.Mesh(geometry,paint);m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m}
  // The cap: a flat red crown on a black band, a black peak in front and a gold badge.
  const cap=new T.Group();cap.position.set(0,.44,.02);this.face.add(cap)
  add(cap,new T.CylinderGeometry(.33,.3,.13,28),black,0,0,0)
  add(cap,new T.CylinderGeometry(.37,.33,.12,28),red,0,.12,0)
  add(cap,new T.CylinderGeometry(.37,.37,.02,28),red,0,.185,0)
  const peak=add(cap,new T.CylinderGeometry(.26,.26,.025,24,1,false,-Math.PI/2,Math.PI),black,0,-.05,.2);peak.scale.z=.75;peak.rotation.x=.22
  add(cap,new T.SphereGeometry(.045,12,8),gold,0,.07,.36).scale.z=.4
  // The hand bell in the other hand: wooden handle, brass cup, clapper.
  const wood=new T.MeshStandardMaterial({color:0x6b3e22,roughness:.7})
  const hold=new T.Group();hold.position.set(0,-.3,.06);this.otherArm.add(hold)
  const bell=new T.Group();hold.add(bell);this.bell=bell
  add(bell,new T.CylinderGeometry(.025,.03,.16,10),wood,0,-.06,0)
  const cup=add(bell,new T.CylinderGeometry(.045,.11,.15,20,1,true),gold,0,-.21,0);(cup.material as T.Material).side=T.DoubleSide
  add(bell,new T.TorusGeometry(.105,.012,6,20),gold,0,-.285,0).rotation.x=Math.PI/2
  add(bell,new T.SphereGeometry(.03,8,6),black,0,-.28,0)
 }
 // 코코아 할머니: grey curls with a bun, little gold glasses, a long plum skirt and a walking stick
 // (her padded coat and scarf are ordinary clothing from the server).
 private grandma=false
 dressGrandma(){this.grandma=true;this.grandmaKit()}
 private grandmaKit(){
  const grey=new T.MeshStandardMaterial({color:0xdcdcde,roughness:.95}),gold=new T.MeshStandardMaterial({color:0xc9a24a,roughness:.35,metalness:.6})
  const glass=new T.MeshStandardMaterial({color:0xeaf6ff,roughness:.05,transparent:true,opacity:.3})
  const skirtPaint=new T.MeshStandardMaterial({color:0x7a3f63,roughness:.9}),wood=new T.MeshStandardMaterial({color:0x7b5234,roughness:.8})
  const add=(parent:T.Object3D,geometry:T.BufferGeometry,paint:T.Material,x:number,y:number,z:number)=>{const m=new T.Mesh(geometry,paint);m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m}
  // Curls round the crown and the back of the head, and a round bun on top.
  const curl=new T.SphereGeometry(.12,10,8)
  for(let i=0;i<11;i++){const a=Math.PI*(.15+i/10*1.7);add(this.face,curl,grey,Math.cos(a)*.36,.36+Math.sin(i*1.7)*.03,-.04-Math.sin(a)*.28).scale.set(1,.85,1)}
  for(let i=0;i<5;i++){const a=(i/4-.5)*1.6;add(this.face,curl,grey,Math.sin(a)*.2,.45,.12-Math.abs(a)*.05).scale.set(1.05,.7,1)}
  add(this.face,new T.SphereGeometry(.15,12,10),grey,0,.56,-.14)
  add(this.face,new T.CylinderGeometry(.012,.012,.3,6),gold,0,.6,-.14).rotation.z=1.2
  // Small round glasses perched low on the beak.
  const frame=new T.TorusGeometry(.088,.012,6,20),lens=new T.CircleGeometry(.084,18)
  for(const side of [-1,1]){add(this.face,frame,gold,side*.19,.16,.43).rotation.y=side*.26;add(this.face,lens,glass,side*.19,.16,.426).rotation.y=side*.26}
  add(this.face,new T.BoxGeometry(.13,.012,.012),gold,0,.17,.46)
  // A long skirt below the coat.
  skirtPaint.side=T.DoubleSide;add(this.body,new T.CylinderGeometry(.43,.53,.36,20,1,true),skirtPaint,0,.24,-.04)
  // Her walking stick in the other hand, with a curled handle.
  const stick=new T.Group();stick.position.set(0,-.3,.05);this.otherArm.add(stick)
  add(stick,new T.CylinderGeometry(.022,.026,.62,8),wood,0,-.28,0)
  add(stick,new T.TorusGeometry(.06,.022,6,12,Math.PI),wood,.06,.02,0)
 }
 // AI 오리 (server/game/aiduck.mjs): a cute duck as a little robot pet, like a robot puppy —
 // a glossy white shell on the head with a pastel-blue seam, floppy robot ears, pink glowing
 // cheeks, a tiny antenna light, a heart screen on the chest and a battery pack on the back.
 // Its own round eyes stay as they are (no visor), so it looks friendly.
 private robotDuck=false
 dressRobotDuck(){this.robotDuck=true;this.robotDuckKit()}
 private robotDuckKit(){
  const shell=new T.MeshStandardMaterial({color:0xf8fafc,roughness:.22,metalness:.12})
  const blue=new T.MeshStandardMaterial({color:0x8fd0ff,roughness:.3,metalness:.25})
  const glow=(color:number)=>new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.9,roughness:.4})
  const add=(parent:T.Object3D,geometry:T.BufferGeometry,paint:T.Material,x:number,y:number,z:number)=>{const m=new T.Mesh(geometry,paint);m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m}
  // Head shell: the top half of a slightly bigger head, with a blue seam round its edge.
  add(this.face,new T.SphereGeometry(1,28,14,0,Math.PI*2,0,1.15),shell,0,.16,-.02).scale.set(.49,.42,.42)
  {const seam=add(this.face,new T.TorusGeometry(1,.028,8,40),blue,0,.33,-.02);seam.rotation.x=Math.PI/2;seam.scale.set(.445,.39,1)}
  // Floppy robot-puppy ears: rounded white panels with a blue lining, hanging at the sides.
  for(const side of [-1,1]){
   const ear=new T.Group();ear.position.set(side*.4,.36,-.04);ear.rotation.z=side*.55;this.face.add(ear)
   add(ear,new T.CapsuleGeometry(.085,.17,6,14),shell,side*.04,-.12,0).scale.set(1,1,.45)
   add(ear,new T.CapsuleGeometry(.055,.12,6,12),blue,side*.045,-.13,.03).scale.set(1,1,.3)
   add(ear,new T.SphereGeometry(.045,12,10),blue,0,.02,0)
   // Pink glowing cheeks.
   add(this.face,new T.CircleGeometry(.05,18),glow(0xff8fb1),side*.27,.03,.322).rotation.y=side*.62
  }
  // A short antenna with a soft blue light.
  add(this.face,new T.CylinderGeometry(.012,.012,.14,6),blue,0,.6,-.06)
  add(this.face,new T.SphereGeometry(.042,14,12),glow(0x7fe3ff),0,.69,-.06)
  // Chest: a little round white screen with a pink heart.
  add(this.body,new T.SphereGeometry(1,24,16),shell,0,.74,.36).scale.set(.17,.15,.06)
  const heart=new T.Shape()
  heart.moveTo(0,-.05);heart.bezierCurveTo(-.07,-.01,-.06,.05,-.025,.05);heart.bezierCurveTo(-.01,.05,0,.04,0,.03)
  heart.bezierCurveTo(0,.04,.01,.05,.025,.05);heart.bezierCurveTo(.06,.05,.07,-.01,0,-.05)
  add(this.body,new T.ShapeGeometry(heart),glow(0xff6f9a),0,.745,.418).scale.setScalar(1.15)
  // Battery pack on the back with a green light.
  add(this.body,new T.BoxGeometry(.3,.26,.12),shell,0,.78,-.5).rotation.x=.2
  add(this.body,new T.BoxGeometry(.22,.05,.02),blue,0,.83,-.566).rotation.x=.2
  add(this.body,new T.SphereGeometry(.025,10,8),glow(0x7dff9b),.08,.72,-.56)
 }
 // left: sips left in the cup in hand (0: none).
 // Call sip() before setCocoa() when both change in the same frame.
 setCocoa(left:number){
  if(left>this.cocoaLeft&&this.sipTime<0){this.cocoaLevel=left;this.emptyTime=-1;this.cocoaMug.group.scale.setScalar(1)}
  this.cocoaLeft=left
 }
 sip(){this.sipTime=0;this.sipFrom=this.cocoaLevel;this.emptyTime=-1}
 setTreat(kind:'cocoa'|'burger'|'chicken'|'churros'){
  if(kind===this.treat)return
  this.treat=kind
  this.cocoaMug.group.visible=kind==='cocoa'
  this.foods.burger.visible=kind==='burger';this.foods.chicken.visible=kind==='chicken';this.foods.churros.visible=kind==='churros'
 }
 get treatKind(){return this.treat}
 // The held cup or marshmallow was dropped with E (call before setCocoa / setSnack clear it).
 drop(){
  const kind=this.cocoaLeft>0||this.emptyTime>=0?'cocoa':this.snackRoast!==null?'snack':null
  if(!kind)return
  this.throwKind=kind;this.throwTime=0;this.sipTime=-1;this.emptyTime=-1
 }
 private poseCocoa(dt:number,down:boolean,time:number){
  let lift=0,drink=0,bite=0
  const food=this.treat!=='cocoa'
  if(this.sipTime>=0){
   const t=this.sipTime+=dt
   lift=T.MathUtils.smoothstep(t,0,.34)*(1-T.MathUtils.smoothstep(t,.94,1.23))
   drink=T.MathUtils.smoothstep(t,.34,.58)*(1-T.MathUtils.smoothstep(t,.78,.94))
   // Food: two little nods of the head while it bites and chews.
   bite=food?Math.max(0,Math.sin((t-.34)/.6*Math.PI*4))*T.MathUtils.smoothstep(t,.3,.4)*(1-T.MathUtils.smoothstep(t,.9,.98)):0
   const target=Math.min(this.sipFrom,this.cocoaLeft)
   this.cocoaLevel=lerp(this.sipFrom,target,T.MathUtils.smoothstep(t,.52,.81))
   if(t>=1.23){this.sipTime=-1;this.cocoaLevel=this.cocoaLeft;if(this.cocoaLeft<=0)this.emptyTime=0}
  }
  let shrink=1
  if(this.emptyTime>=0){
   this.emptyTime+=dt
   shrink=1-Math.min(1,this.emptyTime/.4)
   if(this.emptyTime>=.4)this.emptyTime=-1
  }
  const tossing=this.throwKind==='cocoa'&&this.throwTime>=0&&this.throwTime<throwRelease
  const out=(this.cocoaLeft>0||this.sipTime>=0||this.emptyTime>=0||tossing)&&!down
  // The arm eases back down instead of snapping when the cup goes.
  this.cocoaPose=T.MathUtils.damp(this.cocoaPose,out&&this.emptyTime<0?1:0,out?12:7,dt)
  this.cocoaRig.visible=out
  this.cocoaMug.group.scale.setScalar(Math.max(.001,shrink*(.85+.15*shrink)))
  const w=this.cocoaPose,arm=this.arm
  // A cup tips back to drink; food is only tilted a little towards the mouth.
  const rotation=cupTilt.setFromAxisAngle(xAxis,food?-lift*.3:-drink*.91)
  cupBase.copy(cupHold)
  if(lift>0&&!down){
   this.face.rotation.x-=food?.1*lift+bite*.16:drink*.22
   this.face.updateMatrix()
   const [mouthY,mouthZ]=mouthByAnimal[this.appearance?.animal??'duck']
   cupContact.set(0,mouthY,mouthZ).applyMatrix4(this.face.matrix)
   // Keep the near edge of the rim (or the side of the food being bitten) against the mouth.
   const edge=this.treat==='burger'?cupHand.set(0,.14,-.19):this.treat==='chicken'?cupHand.set(0,.2,-.14):this.treat==='churros'?cupHand.set(0,.45,-.06):cupHand.set(0,.20,-.091)
   cupContact.sub(edge.applyQuaternion(rotation))
   cupBase.lerp(cupContact,lift)
  }
  if(w>.002){
   cupHand.set(.176,.067,-.032).applyQuaternion(rotation).add(cupBase)
   this.grip(1,this.emoteHands,cupHand.x,cupHand.y,cupHand.z,w)
   cupHand.set(-.148,.055,-.033).applyQuaternion(rotation).add(cupBase)
   this.grip(-1,this.emoteHands,cupHand.x,cupHand.y,cupHand.z,w)
  }
  this.cocoaRig.quaternion.copy(arm.quaternion).invert()
  if(tossing)this.cocoaRig.position.set(.02,-.33,.10)
  else this.cocoaRig.position.copy(cupBase).sub(arm.position).applyQuaternion(this.cocoaRig.quaternion)
  this.cocoaRig.quaternion.multiply(rotation)
  animateMug(this.cocoaMug,this.cocoaLevel,time,drink)
  // Food stays its size while eaten (it is gone after the last bite), held a little bigger than a mug.
  if(this.treat!=='cocoa')this.foods[this.treat].scale.setScalar(Math.max(.001,2*shrink))
 }
 // The toss: arm swings back, then whips forward and up; the thing leaves the hand at throwRelease
 // (the ground copy takes over from there and flies to where it lands).
 private poseThrow(dt:number,down:boolean){
  if(this.throwTime<0)return
  const t=this.throwTime+=dt
  if(t>=throwLength||down){this.throwTime=-1;this.throwKind=null;return}
  const back=-.35,flung=-2.5,rest=-.2
  const ease=(v:number)=>v*v*(3-2*v)
  const x=t<.14?T.MathUtils.lerp(-1.4,back,ease(t/.14)):t<throwRelease?T.MathUtils.lerp(back,flung,ease((t-.14)/(throwRelease-.14))):T.MathUtils.lerp(flung,rest,ease((t-throwRelease)/(throwLength-throwRelease)))
  const fade=t<throwLength-.12?1:(throwLength-t)/.12
  const arm=this.arm
  arm.rotation.x=T.MathUtils.lerp(arm.rotation.x,x,fade);arm.rotation.z=T.MathUtils.lerp(arm.rotation.z,-.18,fade);arm.rotation.y=T.MathUtils.lerp(arm.rotation.y,0,fade)
  if(t>=throwRelease){this.cocoaRig.visible=false;this.snackRig.visible=false}
  else if(this.throwKind==='snack')this.snackRig.visible=true
 }
 private buildSnack(){
  this.snackRig.position.set(.08,-.31,.09)
  this.snackStick.castShadow=true;this.snackPuff.castShadow=true
  this.snackRig.add(this.snackStick,this.snackPuff,this.snackFlame)
  this.snackRig.visible=false;this.arm.add(this.snackRig)
 }
 private poseSnack(dt:number,down:boolean,time:number){
  const holding=this.snackRoast!==null&&!down
  this.snackPose=T.MathUtils.damp(this.snackPose,holding?1:0,holding?14:7,dt)
  this.snackRig.visible=holding
  if(!holding){
   // Eaten or put away: the arm eases back down rather than dropping in one frame.
   const w=this.snackPose,arm=this.arm
   if(w>.002){arm.rotation.x=T.MathUtils.lerp(arm.rotation.x,-2.05,w);arm.rotation.z=T.MathUtils.lerp(arm.rotation.z,.12,w)}
   return
  }
  // Toasting: the arm points straight out at the fire and the stick reaches into the flames.
  const toast=this.snackRoasting?1:0
  const want=toast&&this.snackReach>0?Math.max(.55,Math.min(4,(this.snackReach-.45)/duckScale-.62)):.55
  this.snackLength=T.MathUtils.damp(this.snackLength,want,6,dt)
  const w=this.snackPose,arm=this.arm
  arm.rotation.x=T.MathUtils.lerp(arm.rotation.x,toast?-1.72:-2.05,w)
  arm.rotation.z=T.MathUtils.lerp(arm.rotation.z,toast?0:.12,w)
  arm.rotation.y=T.MathUtils.lerp(arm.rotation.y,0,w)
  const length=this.snackLength,lift=0
  this.snackStick.scale.y=length;this.snackStick.position.set(0,-length/2,lift*length*.15)
  this.snackStick.rotation.x=-lift*.3
  this.snackPuff.position.set(0,-length-.02,lift*length*.3)
  this.snackPuff.rotation.y=time*(toast?1.6:0)
  // Burning: a little flame licks the marshmallow while it is held in the fire.
  const burning=this.snackRoasting&&(this.snackRoast??0)>.9
  this.snackFlame.visible=burning
  if(burning){this.snackFlame.position.set(0,-length-.12,lift*length*.3);this.snackFlame.scale.setScalar(.8+.25*Math.sin(time*17));this.snackFlame.rotation.y=time*3}
 }
 setWeapon(weapon:WeaponName){
  this.weapon=weapon
  this.repulsor.visible=weapon==='repulsor'
  this.hammer.visible=isHammer(weapon)
  this.woodenHammer.visible=weapon==='hammer';this.toyHammer.visible=weapon==='toy_hammer'
  this.katana.visible=weapon==='katana';this.paintRoller.visible=weapon==='roller'
  this.baton.visible=weapon==='baton'
  this.baseballBat.visible=weapon==='baseball_bat'
 }
 setPhonePose(pose:PhonePose|undefined){this.phonePose=pose}
 private animatePhone(dt:number,available:boolean){
  const mode=available?this.phonePose:undefined
  const raising=!!mode
  this.phoneLift=T.MathUtils.clamp(this.phoneLift+(raising?4.4:-5.2)*dt,0,1)
  this.phoneLandscape=T.MathUtils.damp(this.phoneLandscape,mode==='camera'||mode==='shoot'?1:0,13,dt)
  this.phoneShutter=T.MathUtils.damp(this.phoneShutter,mode==='shoot'?1:0,21,dt)
  this.phoneRig.visible=available&&this.phoneLift>.025
  if(!this.phoneRig.visible){if(!available)this.phoneLift=0;return}
  // Held like the 코코아 cup: both arms out in front, the phone in both hands before the chest
  // (the arms keep their length; the shoulders come forward, as for the cup). Reading, it is
  // tipped up towards the eyes; for a photo it is raised to the face and turned sideways.
  const lift=T.MathUtils.smoothstep(this.phoneLift,0,1),frame=this.phoneLandscape
  const x=lerp(.49,0,lift),y=lerp(.54,lerp(.76,.96,frame),lift)+this.phoneShutter*.02
  const z=lerp(.08,lerp(.52,.72,frame),lift)-this.phoneShutter*.03
  this.phoneRig.position.set(x,y,z)
  this.phoneRig.rotation.set(lerp(-.28,lerp(.72,.08,frame),lift),0,-Math.PI/2*frame)
  const grip=T.MathUtils.smoothstep(this.phoneLift,0,.33)*lift
  // Each hand at a side edge of the phone, a little behind it.
  const side=lerp(.12,.17,frame),handY=y-lerp(.06,.01,frame),handZ=z-lerp(.02,.04,frame)
  this.grip(1,this.emoteHands,x+side,handY,handZ,grip)
  this.grip(-1,this.emoteHands,x-side,handY,handZ,grip)
  this.face.rotation.x+=lerp(.31,.015,frame)*lift
 }
 setFlying(value:boolean,iron=false,boost=0){this.ironFlight=value&&iron;this.ironBoost=this.ironFlight?boost:0;this.bamboo.visible=value&&!iron}
 // lying: on a bed (on its back) instead of sitting.
 // An admin-made NPC's size (1 = an ordinary duck) and pose.
 setNpcLook(size:number,pose:string){
  this.root.scale.setScalar(duckScale*(Number.isFinite(size)&&size>0?size:1))
  this.crying=pose==='crouchCry'
  if(this.crying&&!this.tears.children.length){
   const drop=new T.SphereGeometry(.05,8,6),blue=new T.MeshStandardMaterial({color:0x8fd3ff,roughness:.1,transparent:true,opacity:.85})
   for(let i=0;i<4;i++){const tear=new T.Mesh(drop,blue);tear.scale.y=1.5;tear.userData.phase=i*.27+(i%2)*.13;this.tears.add(tear)}
  }
  this.tears.visible=this.crying
 }
 setSeated(value:boolean,lying=false){this.seated=value;this.lying=lying}
 setSpinner(active:boolean,push:number){this.spinner=active;this.spinnerPush=active?Math.sign(push):0}
 setCarousel(active:boolean){this.carousel=active}
 setPlaygroundTilt(swing?:number,seesaw?:number){this.swingTilt=swing;this.seesawTilt=seesaw}
 hopFrom(x:number,y:number,z:number,yaw:number,wasSeated:boolean){
  const pos=this.root.position
  this.seatOffset.set(x-pos.x,y-pos.y,z-pos.z)
  this.seatPose=wasSeated?1:0
  this.seatStartYaw=yaw
  this.seatHop=seatHopTime
 }
 tossCoin(){this.tossLeft=.52}
 emote(id:string){const e=emoteOf(id);if(!e)return;this.emoteId=e.id;this.emoteTime=0;this.emoteLength=e.seconds}
 get dancing(){return this.emoteTime<this.emoteLength&&danceIds.has(this.emoteId)}
 // Arms (this.arm sits on +x, otherArm on -x) and body for each 감정표현, blended in by w.
 // Arm rotation.x: 0 hangs down, about -1.4 points forward, about -2.9 straight up; rotation.z
 // swings the +x arm outwards when positive (the other arm when negative).
 private poseEmote(id:string,t:number,w:number){
  const set=(arm:T.Group,x:number,z:number)=>{arm.rotation.x=lerp(arm.rotation.x,x,w);arm.rotation.y=lerp(arm.rotation.y,0,w);arm.rotation.z=lerp(arm.rotation.z,z,w)}
  const b=this.body,a=this.arm,o=this.otherArm
  // The arms are short, so for poses over the head the shoulders come up (and in) too.
  const lift=(arm:T.Group,y:number,inward=0)=>{arm.position.y+=y*w;arm.position.x-=Math.sign(arm.position.x)*inward*w}
  if(id==='wave')lift(a,.32,.04)
  else if(id==='heart'){lift(a,.46,.16);lift(o,.46,.16)}
  if(id==='wave'){set(a,-2.55,.5+Math.sin(t*11)*.38);set(o,.05,-.1);b.rotation.z+=Math.sin(t*5.5)*.05*w;this.face.rotation.z+=.12*w}
  else if(id==='clap'){
   const beat=Math.max(-1,Math.min(1,(t-.26)/.36-Math.round((t-.26)/.36)))
   const open=(1-Math.cos(beat*Math.PI*2))*.5
   const spread=.09+open*.22
   a.position.lerp(scratchV.set(.41,.77,.14),w);o.position.lerp(scratchV.set(-.41,.77,.14),w)
   this.grip(1,this.emoteHands,spread,.73,.52-open*.065,w)
   this.grip(-1,this.emoteHands,-spread,.73,.52-open*.065,w)
   b.rotation.x+=.045*(1-open)*w
  }
  else if(id==='sorry'){
   // 미안: palms pressed together in front of the chest, two quick little bows, head down.
   const bob=Math.max(0,Math.sin(Math.min(1,t/1.7)*Math.PI*2))
   this.grip(1,this.emoteHands,.05,.98,.5,w);this.grip(-1,this.emoteHands,-.05,.98,.5,w)
   b.rotation.x+=(.12+bob*.28)*w;this.face.rotation.x+=(.22+bob*.1)*w
  }
  else if(id==='heart'){set(a,-2.7,-.5);set(o,-2.7,.5);b.rotation.z+=Math.sin(t*3.2)*.07*w;b.position.y+=Math.abs(Math.sin(t*3.2))*.03*w}
  else if(id==='angry'){
   const shake=Math.sin(t*23),stomp=Math.pow(Math.max(0,Math.sin(t*12)),2)
   set(a,-.80-shake*.14,.28);set(o,-.80+shake*.14,-.28)
   b.rotation.x+=(.15+shake*.045)*w;this.face.rotation.z+=shake*.065*w
   this.feet[0].position.y+=stomp*.16*w
   b.position.y-=stomp*.036*w
  }
  else if(id==='moonwalk'){
   const slideTime=Math.max(0,Math.min(4.8,t-.16)),halfStep=.96
   const step=slideTime/halfStep,turn=T.MathUtils.smoothstep(t,5.0,6.35)
   const moving=w*(1-turn),armMotion=Math.sin(step*Math.PI)*.13
   set(a,-.22-armMotion,.12);set(o,-.13+armMotion,-.10)
   b.position.z-=.50*step*moving
   b.rotation.y+=Math.PI*2*turn
   for(const [i,foot] of this.feet.entries()){
    const phase=(step+i)%2,planted=phase>=1,progress=phase%1
    const travel=planted?progress:1-progress
    const heel=(planted?.61:0)*T.MathUtils.smoothstep(progress,0,.14)*(1-T.MathUtils.smoothstep(progress,.86,1))
    foot.position.z=lerp(foot.position.z,-.11+.50*travel,moving)
    foot.position.y+=Math.sin(heel)*.16*moving
    foot.rotation.x=heel*moving
   }
   this.face.rotation.x+=.15*w
  }
  else if(id==='gangnam'){
   const phase=t*1.48,beat=Math.sin(phase*2*Math.PI),bounce=Math.abs(beat),hands=t*2.25
   b.position.y+=bounce*.18*w;b.rotation.z+=Math.cos(phase*Math.PI)*.13*w
   if(t<3.62||t>5.98){
    this.grip(1,this.emoteHands,-.10,.83+bounce*.07,.62,w)
    this.grip(-1,this.emoteHands,.10,.80+bounce*.07,.52,w)
   }else{
    this.grip(1,this.emoteHands,.42+Math.cos(hands*3.5)*.26,1.64,.17+Math.sin(hands*3.5)*.20,w)
    this.grip(-1,this.emoteHands,-.04,.80,.51,w)
   }
   this.feet.forEach((foot,i)=>{foot.position.y+=Math.max(0,beat*(i?1:-1))*.19*w;foot.position.z+=Math.sin(phase*Math.PI+i*Math.PI)*.17*w})
  }
  else if(id==='loveOptions')this.poseLoveOptions(t,w)
  else if(id==='laugh'){const shake=Math.sin(t*15);set(a,-.55,-.4);set(o,-.55,.4);b.rotation.x-=(.16+shake*.05)*w;b.position.y+=Math.abs(shake)*.03*w;this.face.rotation.x-=.22*w}
  else if(id==='cry'){set(a,-2.3,-.5+Math.sin(t*9)*.06);set(o,-2.3,.5-Math.sin(t*9)*.06);b.rotation.z+=Math.sin(t*22)*.035*w;this.face.rotation.x+=.22*w;b.rotation.x+=.1*w}
  else if(id==='bow'){const k=Math.sin(Math.min(1,t/1.6)*Math.PI);set(a,.15,.05);set(o,.15,-.05);b.rotation.x+=.7*k*w;this.face.rotation.x+=.2*k*w}
 }
 private poseLoveOptions(t:number,w:number){
  const {left,right,shift,dip,heel}=loveOptionsPose(t),body=this.body
  body.updateMatrix();stanceMatrix.copy(body.matrix)
  body.position.x+=shift*.13*w
  body.position.y+=(heel*.063-dip*.135)*w
  body.rotation.z-=shift*.16*w
  body.rotation.y+=shift*.13*w
  this.face.rotation.y-=shift*.055*w
  this.face.rotation.z+=shift*.08*w
  body.updateMatrix();danceInverse.copy(body.matrix).invert()
  // Hold the feet in place while the hip shifts. Only the accent lifts the right heel.
  for(const [i,foot] of this.feet.entries()){
   const side=i===0?-1:1,lift=i===1?heel*w:0
   const outer=lerp(foot.position.x,side*.39,w)
   scratchV.set(outer-lift*.05,foot.position.y+lift*.22,foot.position.z-lift*.25)
   foot.position.copy(scratchV.applyMatrix4(stanceMatrix).applyMatrix4(danceInverse))
   foot.rotation.x=lift*.72
   const leg=this.articulatedLegs[i]
   leg.visible=true
   fitAvatarLeg(leg,this.legHip.set(side*.247,.352,.02),foot.position)
  }
  poseDanceArm(this.otherArm,-1,left,w);poseDanceArm(this.arm,1,right,w)
  this.hammer.visible=this.katana.visible=this.paintRoller.visible=this.rifle.visible=this.baton.visible=this.bow.visible=false
  this.baseballBat.visible=false
 }
 setRolling(value:boolean,wide=false){this.rolling=value;this.paintRoller.scale.x=wide?1.3:1}
 setJetBall(value:boolean){
  if(value===this.inJetBall)return false
  this.inJetBall=value
  if(!this.jetBall){this.jetBall=new JetBallModel();this.root.add(this.jetBall.root)}
  this.jetBall.transition()
  this.rollTimer=0
  return true
 }
 fireRifle(){this.rifleKick=.14}
 // How far the bow is drawn (0..1); loose() lets the string go.
 setBowDraw(value:number){this.bowPull=Math.max(0,Math.min(1,value))}
 looseBow(){this.bowPull=0;this.bowSnap=.18}
 setRifleAim(target?:T.Vector3){
  this.hasRifleAim=!!target
  if(target)this.rifleAim.copy(target)
 }
 carrying=false
 private kickLeft=0
 kick(){this.kickLeft=.42}
 strike(side:number){this.combat.strike(this.weapon,side)}
 hit(){this.hitTimer=.28}
 jump(){this.jumpTimer=jumpTime}
 slip(){this.slipTimer=slipTime}
 bounce(){this.jumpTimer=0;this.bounceTimer=bouncePoseTime}
 // Forward roll toward a world-space yaw. The body tumbles; the root keeps aiming.
 roll(worldYaw:number){
  this.rollTimer=dodgeTime
  const turn=worldYaw-this.root.rotation.y
  this.rollYaw=Math.atan2(Math.sin(turn),Math.cos(turn))
  this.dust.visible=true
 }
 animate(dt:number,moving:boolean,run=false,down=false,travelSpeed=0) {
  const yaw=this.root.rotation.y,y=this.root.position.y
  const delta=yaw-this.fashionYaw
  const turn=Math.atan2(Math.sin(delta),Math.cos(delta))/Math.max(dt,.016)
  const falling=Math.max(0,(this.fashionY-y)/Math.max(dt,.016))
  this.fashionYaw=yaw;this.fashionY=y
  animateFashion(this.wear,dt,Math.max(travelSpeed,moving?(run?9:5):0),this.jumpTimer/jumpTime,
   this.emoteId==='angry'&&this.emoteTime<this.emoteLength,turn,falling)
  restoreDanceArm(this.arm);restoreDanceArm(this.otherArm)
  this.articulatedLegs.forEach(leg=>{leg.visible=false})
  if(this.bamboo.visible)this.blades.rotation.y+=dt*30
  if(this.bell){
   const before=this.bellTime
   this.bellTime=(this.bellTime+dt)%3.2
   this.bell.rotation.x=this.bellTime<1.4?Math.sin(this.bellTime*14)*.55*(1-this.bellTime/1.4):0
   // The clapper strikes at each end of the swing: when the swing turns back (every π/14 s).
   const swing=(t:number)=>Math.floor((t*14)/Math.PI+.5)
   if(this.bellTime>=before&&this.bellTime<1.15&&swing(this.bellTime)!==swing(before))this.onBellRing?.(1-this.bellTime/1.4)
  }
  const holdingRide=this.spinner||this.carousel
  const phoneAvailable=!down&&!holdingRide&&!this.seated&&!this.inJetBall&&!this.ironFlight&&!this.bamboo.visible
  const holdingPhone=phoneAvailable&&(!!this.phonePose||this.phoneLift>.025)
  this.paintRoller.visible=this.weapon==='roller'&&!down&&!holdingRide
  this.rifle.visible=isGun(this.weapon)&&!isCompactGun(this.weapon)&&!down&&!holdingRide
  this.akParts.visible=this.weapon==='ak47'
  this.bow.visible=this.weapon==='bow'&&!down&&!holdingRide
  this.bowSnap=Math.max(0,this.bowSnap-dt)
  this.hammer.visible=isHammer(this.weapon)&&!holdingRide
  this.katana.visible=this.weapon==='katana'&&!holdingRide
  this.baton.visible=this.weapon==='baton'&&!holdingRide
  this.baseballBat.visible=this.weapon==='baseball_bat'&&!holdingRide&&!down
  this.repulsor.visible=this.weapon==='repulsor'&&!holdingPhone
  if(holdingPhone)this.paintRoller.visible=this.rifle.visible=this.bow.visible=this.hammer.visible=this.katana.visible=this.baton.visible=this.baseballBat.visible=false
  this.rifleKick=Math.max(0,this.rifleKick-dt)
  this.rollerLower=T.MathUtils.damp(this.rollerLower,this.rolling&&this.paintRoller.visible?1:0,12,dt)
  this.tossLeft=Math.max(0,this.tossLeft-dt)
  const sprint=moving&&run&&hasJetSet(this.clothing)&&!this.inJetBall&&!this.seated&&!this.rolling&&!this.ironFlight&&!this.bamboo.visible&&!down
  this.sprintPose=T.MathUtils.damp(this.sprintPose,sprint?1:0,12,dt)
  this.roller.visible=!this.inJetBall||down
  this.jetBall?.update(dt,this.inJetBall&&!down,moving,run)
  this.phase+=dt*(moving?(run?16+this.sprintPose*9:11):3.2)
  this.flightPose=T.MathUtils.damp(this.flightPose,this.ironFlight&&!down?1:0,10,dt)
  const step=moving?Math.sin(this.phase)*(1-this.flightPose):0
  this.hitTimer=Math.max(0,this.hitTimer-dt)
  this.rollTimer=Math.max(0,this.rollTimer-dt)
  this.slipTimer=Math.max(0,this.slipTimer-dt)
  this.jumpTimer=Math.max(0,this.jumpTimer-dt)
  this.bounceTimer=Math.max(0,this.bounceTimer-dt)
  const recoil=this.hitTimer/.28
  const rolling=this.rollTimer>0&&!down
  const r=rolling?1-this.rollTimer/dodgeTime:0
  const spin=rolling?r*r*(3-2*r):0 // smoothstep: tuck in, whip through, land soft
  const tuck=rolling?Math.sin(r*Math.PI):0
  const pace=run?1.3:1
  const s=this.combat.update(dt)
  const extras=this.extras
  extras.hand.visible=!holdingPhone&&!down&&!holdingRide&&['pan','brush','rod','boomerang'].includes(this.weapon)
  extras.pan.visible=this.weapon==='pan'
  extras.rod.visible=this.weapon==='rod'
  extras.brush.visible=this.weapon==='brush'
  extras.boomerang.visible=this.weapon==='boomerang'
  extras.hand.rotation.x=this.weapon==='pan'?-1.2:-1.95
  const hammer=isHammer(s.weapon)&&this.weapon===s.weapon
  const katana=s.weapon==='katana'&&this.weapon==='katana'
  const baseball=s.weapon==='baseball_bat'&&this.baseballBat.visible
  // Katana: stab is the current stab of the flurry (0..1..0); cut is how far into a cut we are.
  const thrust=katana&&s.hit===2,stab=thrust&&s.lead<1?Math.sin((s.lead*4%1)*Math.PI):0
  const cut=katana?Math.max(s.charge,s.swing*(1-s.back)):0

  // Roll: the whole body tumbles once around its middle, facing the roll direction.
  if(rolling)this.roller.rotation.y=this.rollYaw
  else this.roller.rotation.y=T.MathUtils.damp(this.roller.rotation.y,0,14,dt)
  this.roller.rotation.x=spin*Math.PI*2+this.sprintPose*.39
  if(this.slipTimer>0&&!down){
   const t=1-this.slipTimer/slipTime,fall=Math.min(1,t/.16),up=t>.7?(t-.7)/.3:0
   const back=fall*fall*(1-up*up*(3-2*up))
   this.roller.rotation.x-=back*1.45
   const wobble=Math.sin(t*Math.PI*3)*.25*(1-up)
   this.roller.rotation.z+=wobble-this.slipRoll;this.slipRoll=wobble
  }else{this.roller.rotation.z-=this.slipRoll;this.slipRoll=0}
  // Jump: the height itself comes from physics (root.position.y); here only the squash on
  // take-off and landing, a stretch in the air, and tucked feet.
  const air=this.jumpTimer>0&&!down?1-this.jumpTimer/jumpTime:0
  const bounce=this.bounceTimer>0&&!down?Math.sin(Math.PI*this.bounceTimer/bouncePoseTime):0
  const squish=air?Math.max(0,1-air*8)+Math.max(0,air*8-7):bounce*.42
  const stretch=air>.12&&air<.88?1:0
  this.seatHop=down?0:Math.max(0,this.seatHop-dt)
  const hop=1-this.seatHop/seatHopTime
  const travel=T.MathUtils.smoothstep(hop,.07,.94)
  if(this.seatHop>0){
   const angle=this.seatStartYaw-this.root.rotation.y
   this.roller.rotation.y=Math.atan2(Math.sin(angle),Math.cos(angle))*(1-travel)
  }
  this.roller.position.copy(this.seatOffset).applyAxisAngle(vertical,-this.root.rotation.y)
    .multiplyScalar((1-travel)/duckScale)
  this.roller.position.y+=centre+tuck*.22+Math.sin(Math.PI*travel)*.28

  let twist:number,lean:number,lift:number,reach:number,squash:number
  if(katana){
   const dir=s.side?-1:1
   twist=thrust?.1*stab:dir*(.35*s.charge-.55*s.swing)*(1-s.back)
   lean=thrust?.08*stab+.16*s.swing*(1-s.back):.15*cut
   lift=thrust?0:.05*s.charge
   reach=thrust?.18*stab+.42*s.swing*(1-s.back):.14*s.swing*(1-s.back)
   squash=0
  } else if(hammer){
   const dir=s.side?-1:1
   twist=dir*(.55*s.charge-.75*s.swing)
   lean=-.12*s.charge+.2*s.swing
   lift=.04*s.charge
   reach=.1*s.swing
   squash=.14*s.impact
  } else {
   const dir=s.side?-1:1
   // The third punch of the one-two-three is a bigger, lunging finisher.
   const big=s.hit===2?1.45:1
   twist=dir*(s.charge*.56-s.swing*.9)*big
   lean=.14*s.swing*big
   lift=0
   reach=(.27*s.swing-.1*s.charge)*big
   squash=0
  }
  this.body.rotation.set(lean-.38*recoil,twist,.108*step*pace-.23*recoil+(down?1.13:0))
  this.body.position.set(0,(down?.12:.095*Math.abs(step)*pace+lift)-centre,reach)
  this.body.scale.set(
   (1+.09*recoil+.1*squash)*(1-.12*tuck),
   (1-.15*recoil-squash-.18*squish+.08*stretch)*(1-.2*tuck),
   (1+.16*(hammer||katana?0:s.swing))*(1-.12*tuck))
  this.face.rotation.set(-.13*this.sprintPose,0,-.068*step+.12*s.charge)
  this.feet.forEach((foot,i)=>{
   foot.rotation.x=0
   foot.position.x=(i===0?-1:1)*.207
   foot.position.z=.14+(air?-.08:step*(i?-.19:.19)*pace)
   foot.position.y=.13+(air?.12:Math.max(0,step*(i?1:-1))*.13+bounce*.09)
  })

  if(this.weapon==='toy_hammer'&&this.baseballDraw>0){
   this.poseHammer(0,Math.min(1,.25+this.baseballDraw),0,step)
  }else if(hammer&&s.hit===3&&s.impact>0){
   this.body.rotation.y+=Math.PI*2*(1-s.impact)
   this.poseHammer(0,.5,.5,step)
  }else if(hammer&&s.hit===2&&s.charge+s.swing>0){
   this.poseHammer(0,s.charge,s.swing,step)
   this.arm.rotation.y=this.otherArm.rotation.y=0
   this.arm.rotation.x=this.otherArm.rotation.x=1.2*s.charge-.65*s.swing
  }else if(hammer)this.poseHammer(s.side,s.charge,s.swing,step)
  else if(isHammer(this.weapon))this.poseHammer(0,0,0,step)
  else if(this.weapon==='katana')this.poseKatana(katana?s:undefined,stab,step)
  else if(this.weapon==='baton'||this.weapon==='pan')this.poseBaton(s.weapon==='baton'?s:undefined,step)
  else if(this.baseballBat.visible)this.poseBaseball(s.weapon==='baseball_bat'?s:undefined,dt)
  else this.poseFists(s.side,s.charge,s.swing,step,tuck)
  if(this.sprintPose>.001&&s.charge+s.swing<.04&&!this.beaming&&!this.baseballBat.visible){
   for(const [i,arm] of [this.arm,this.otherArm].entries()){
    arm.position.z=lerp(arm.position.z,-.11,this.sprintPose)
    arm.rotation.x=lerp(arm.rotation.x,1.12,this.sprintPose)
    arm.rotation.z=lerp(arm.rotation.z,i===0?.19:-.19,this.sprintPose)
   }
  }
  this.seatPose=T.MathUtils.damp(this.seatPose,this.seated&&!down?1:0,14,dt)
  if(this.seatPose>.001&&!down){
   const sit=this.seatPose
   if(this.lying){
    // Tipped onto its back round the feet, then slid so the body lies along the mattress with
    // the head on the pillow; a slow breath swells the chest.
    const breath=Math.sin(this.phase*.6)*.025
    this.body.position.set(0,lerp(this.body.position.y,-centre+.45,sit),lerp(this.body.position.z,.74,sit))
    this.body.rotation.set(lerp(this.body.rotation.x,-Math.PI/2+.06,sit),this.body.rotation.y*(1-sit),this.body.rotation.z*(1-sit))
    this.body.scale.z*=1+breath*sit
    this.face.rotation.set(this.face.rotation.x*(1-sit),0,this.face.rotation.z*(1-sit)+.18*sit)
    for(const [i,arm] of [this.arm,this.otherArm].entries()){arm.rotation.x=lerp(arm.rotation.x,-.15,sit);arm.rotation.z=lerp(arm.rotation.z,i?-.2:.2,sit)}
   }else{
    this.body.position.y=lerp(this.body.position.y,-centre-.19,sit)
    this.body.rotation.set(lerp(this.body.rotation.x,-.12,sit),this.body.rotation.y*(1-sit),this.body.rotation.z*(1-sit))
    this.feet.forEach(foot=>{foot.position.z=lerp(foot.position.z,.41,sit);foot.position.y=lerp(foot.position.y,.22,sit)})
   }
  }
  this.crouchCry=T.MathUtils.damp(this.crouchCry,this.crying&&!down&&!moving?1:0,8,dt)
  if(this.crouchCry>.001)this.poseCrouchCry(this.crouchCry)
  if(this.tossLeft>0&&!down){
   const t=1-this.tossLeft/.52
   this.arm.rotation.x-=Math.sin(t*Math.PI)*1.9
  }
  if(this.emoteTime<this.emoteLength){
   const previous=this.emoteTime
   this.emoteTime+=dt
   if(moving||down||this.seated||this.ironFlight||this.inJetBall)this.emoteLength=0
   const w=Math.max(0,Math.min(1,this.emoteTime/.18,(this.emoteLength-this.emoteTime)/.22))
   if(w>0){
    this.poseEmote(this.emoteId,this.emoteTime,w)
    if(this.emoteId==='clap'&&clapBeats.some(beat=>previous<beat&&this.emoteTime>=beat))this.onClap?.()
   }
  }
  const squeak=hammer&&this.weapon==='toy_hammer'?s.impact:0
  this.poseIronFlight(dt,moving,down)
  this.diveWeight=T.MathUtils.damp(this.diveWeight,this.diveActive?1:0,14,dt)
  const takeoff=T.MathUtils.smoothstep(this.diveVelocity,-.6,diveLaunch)
  const diveAngle=lerp(Math.PI-.13,1.04,takeoff)
  this.divePitch=T.MathUtils.damp(this.divePitch,this.diveActive?diveAngle:0,15,dt)
  if(this.diveWeight>.001){
   this.roller.rotation.x=this.roller.rotation.x*(1-this.diveWeight)+this.divePitch
   this.body.rotation.x*=1-this.diveWeight
   this.body.rotation.z*=1-this.diveWeight
   this.face.rotation.x=lerp(this.face.rotation.x,-.15,this.diveWeight)
   for(const [i,arm] of [this.arm,this.otherArm].entries()){
    arm.rotation.x=lerp(arm.rotation.x,-2.97,this.diveWeight)
    arm.rotation.y=lerp(arm.rotation.y,0,this.diveWeight)
    arm.rotation.z=lerp(arm.rotation.z,(i===0?-1:1)*.28,this.diveWeight)
    this.feet[i].position.z=lerp(this.feet[i].position.z,-.11,this.diveWeight)
   }
  }
  this.swimWeight=T.MathUtils.damp(this.swimWeight,this.swimActive&&!down&&moving?1:0,10,dt)
  if(this.swimWeight>.001){
   const w=this.swimWeight
   this.swimPhase=(this.swimPhase+dt*5.2)%(Math.PI*2)
   // Front crawl: lying flat, the body rolls toward the arm that is coming out of the water.
   this.roller.rotation.x+=w*1.4
   this.roller.position.y-=w*.2
   this.body.rotation.z*=1-w
   this.body.rotation.y=lerp(this.body.rotation.y,-Math.cos(this.swimPhase)*.35,w)
   this.face.rotation.x=lerp(this.face.rotation.x,-1,w)
   this.face.rotation.z=lerp(this.face.rotation.z,Math.max(0,-Math.cos(this.swimPhase))*.4,w)
   for(const [i,arm] of [this.arm,this.otherArm].entries()){
    // Both arms turn the same way, half a stroke apart: stretched out ahead, pulled down through
    // the water to the hip, then lifted out at the shoulder (elbow high) and swung forward again.
    const t=((this.swimPhase/(Math.PI*2))+(i?.5:0))%1,side=i===0?1:-1
    let x:number,z:number
    if(t<.15){x=-Math.PI;z=.12}
    else if(t<.55){const k=(t-.15)/.4;x=-Math.PI+Math.PI*k*k*(3-2*k);z=.12+.1*Math.sin(Math.PI*k)}
    else{const k=(t-.55)/.45;x=Math.PI*k;z=.12+.7*Math.sin(Math.PI*k)}
    if(x>Math.PI/2)x-=Math.PI*2
    // The stroke turns round the shoulder, up between the head and the body (not at the chest).
    arm.position.set(lerp(arm.position.x,Math.sign(arm.position.x||side)*.43,w),lerp(arm.position.y,.98,w),lerp(arm.position.z,.04,w))
    arm.rotation.set(lerp(arm.rotation.x,x,w),lerp(arm.rotation.y,0,w),lerp(arm.rotation.z,side*z,w))
    // Flutter kick: the legs beat up and down, not back and forth.
    const foot=this.feet[i]
    foot.position.y=lerp(foot.position.y,.12,w)
    foot.position.z=lerp(foot.position.z,-.1+Math.sin(this.swimPhase*3+(i?Math.PI:0))*.09,w)
   }
  }
  this.surfWeight=T.MathUtils.damp(this.surfWeight,this.surfActive?1:0,6,dt)
  if(this.surfWeight>.001){
   this.surfTime+=dt
   const t=this.surfTime,w=this.surfWeight
   this.roller.position.y+=w*(.075*Math.sin(t*5.2)+.035*Math.sin(t*8.9+1.3))
   this.roller.rotation.x+=w*.05*Math.sin(t*4.4)
  }else this.surfTime=0
  if(this.ridePitch&&!down)this.roller.rotation.x-=this.ridePitch
  // rotation.z is not set fresh each frame: apply only the change in the roll.
  const roll=this.surfWeight>.001?this.surfWeight*.07*Math.sin(this.surfTime*3.7+.6):0
  this.roller.rotation.z+=roll-this.surfRoll;this.surfRoll=roll
  if(this.paintRoller.visible)this.posePaintRoller(dt,moving,step)
  if(this.rifle.visible)this.poseRifle()
  this.sideKick=Math.max(0,this.sideKick-dt)
  const showCompact=!down&&!holdingRide&&!holdingPhone&&!this.inJetBall
  this.poseCompact(this.primaryModel,showCompact&&isCompactGun(this.weapon)?this.weapon:null,1,this.rifleKick)
  this.poseCompact(this.secondaryModel,showCompact?this.sidearm:null,-1,this.sideKick)
  if(this.bow.visible)this.poseBow()
  this.repulsorFlash=Math.max(0,this.repulsorFlash-dt)
  const firing=!down&&this.weapon==='repulsor'&&(this.beaming||this.repulsorFlash>0)
  this.repulsorReach=T.MathUtils.damp(this.repulsorReach,firing?1:0,firing?32:12,dt)
  if(this.repulsorReach>.001&&!down&&this.weapon==='repulsor'){
   const reach=this.repulsorReach
   this.arm.position.set(lerp(this.arm.position.x,.36,reach),lerp(this.arm.position.y,.91,reach),lerp(this.arm.position.z,.28,reach))
   scratchV.set(0,0,1)
   if(this.hasRepulsorTarget)this.body.worldToLocal(scratchV.copy(this.repulsorTarget)).sub(this.arm.position).normalize()
   else scratchV.applyAxisAngle(handDirection.set(1,0,0),-this.flightPitch)
   poseQ.setFromUnitVectors(handDirection.set(0,-1,0),scratchV)
   this.arm.quaternion.slerp(poseQ,reach)
  }
  this.snackTime+=dt;this.poseSnack(dt,down,this.snackTime);this.poseCocoa(dt,down,this.snackTime);this.poseThrow(dt,down)
  if(!down&&(this.swingTilt!==undefined||this.seesawTilt!==undefined)){
   const swing=this.swingTilt!==undefined,sit=this.seatPose
   const tilt=this.swingTilt??this.seesawTilt??0
   if(swing){
    // Rotate around the seat, keeping the rider attached through the whole loop.
    this.roller.rotation.x-=tilt
    this.roller.position.y+=centre*(Math.cos(tilt)-1)
    this.roller.position.z-=centre*Math.sin(tilt)
   }
   this.body.rotation.x=lerp(this.body.rotation.x,swing?-.12*Math.sin(tilt):tilt*.24,sit)
   for(const [i,arm] of [this.arm,this.otherArm].entries()){
    const side=i===0?1:-1
    arm.rotation.x=lerp(arm.rotation.x,swing?-1.73:-1.42,sit)
    arm.rotation.z=lerp(arm.rotation.z,side*(swing?-.16:-.39),sit)
    arm.position.x=lerp(arm.position.x,side*(swing?.38:.34),sit)
   }
   if(swing)for(const foot of this.feet)foot.position.z=lerp(foot.position.z,.38+Math.sin(tilt)*.22,sit)
  }
  if(this.carousel&&!down){
   const sit=this.seatPose
   this.body.rotation.x=lerp(this.body.rotation.x,.16,sit)
   this.root.localToWorld(this.seatGrip.position.set(0,.52/duckScale,horseGripZ/duckScale))
   this.body.worldToLocal(this.seatGrip.position)
   if(this.snackRoast===null&&!this.cocoaLeft)this.grip(1,this.seatGrip,.075,-.052,0,sit)
   this.grip(-1,this.seatGrip,-.075,.082,0,sit)
  }
  this.spinnerBlend=T.MathUtils.damp(this.spinnerBlend,this.spinner&&this.spinnerPush?1:0,14,dt)
  if(this.spinner&&!down){
   this.spinnerPedal=(this.spinnerPedal+dt*1.9)%1
   const sit=this.seatPose,weight=this.spinnerBlend*sit
   const sweep=Math.sin(this.spinnerPedal*Math.PI*2),contact=Math.max(0,Math.sin(this.spinnerPedal*Math.PI))
   this.body.rotation.x=lerp(this.body.rotation.x,.18+contact*.16*weight,sit)
   this.body.position.y-=contact*.14*weight
   this.root.localToWorld(this.seatGrip.position.set(0,.37/duckScale,.45/duckScale))
   this.body.worldToLocal(this.seatGrip.position)
   this.grip(1,this.seatGrip,.061,.04,.032,sit)
   this.grip(-1,this.seatGrip,-.061,-.052,-.028,sit)
   const foot=this.feet[this.spinnerPush<0?1:0]
   foot.position.z=lerp(foot.position.z,-.37-.28*sweep,weight)
   foot.position.y=lerp(foot.position.y,.08-.54*contact,weight)
   for(const [i,leg] of this.articulatedLegs.entries()){
    leg.visible=true
    this.legHip.set(this.feet[i].position.x,.24,.03)
    fitAvatarLeg(leg,this.legHip,this.feet[i].position)
   }
  }
  if(this.climbing&&!down){
   const step=Math.sin(this.root.position.y*Math.PI/.375)
   this.body.rotation.x=.12
   this.arm.rotation.set(-1.9-step*.59,0,.08)
   this.otherArm.rotation.set(-1.9+step*.59,0,-.08)
   this.feet.forEach((foot,i)=>{
    foot.position.y=.11+(i?step:-step)*.105
    foot.position.z=.27
   })
  }
  this.kickLeft=Math.max(0,this.kickLeft-dt)
  if(this.kickLeft&&!down){
   const t=Math.sin(Math.PI*this.kickLeft/.42),foot=this.feet[0],leg=this.articulatedLegs[0]
   this.body.rotation.x-=.24*t
   foot.position.y+=.85*t;foot.position.z+=1.2*t*t
   leg.visible=true;fitAvatarLeg(leg,this.legHip.set(foot.position.x,.25,.03),foot.position)
  }
  if(this.carrying&&!down){
   this.arm.rotation.set(-2.65,0,.14);this.otherArm.rotation.set(-2.65,0,-.14)
  }
  this.animatePhone(dt,phoneAvailable&&!this.climbing)
  if(this.phoneRig.visible)this.snackRig.visible=this.cocoaRig.visible=false
  this.wear.boots.forEach((boot,i)=>{boot.position.copy(this.feet[i].position);boot.rotation.x=this.feet[i].rotation.x})
  this.hammerHead.scale.set(1-.4*squeak,1+.3*squeak,1+.3*squeak)

  // Swooshes: a small sweep for jabs and a wide one for the hammer, mirrored for the left side.
  this.trailPivot.scale.x=s.side?-1:1
  this.trail.visible=!hammer&&!baseball&&!katana&&s.trail<1&&!down
  this.sweepTrail.visible=(hammer||baseball)&&s.trail<1&&!down
  // Katana: a diagonal arc for cuts (the second crosses the first into an X), streaks for stabs.
  this.cutTrail.visible=katana&&!thrust&&s.trail<1&&s.charge===0&&!down
  this.stabs.visible=thrust&&!down&&(stab>.15||(s.lead>=1&&s.trail<1))
  if(this.cutTrail.visible){
   const axis=cutAxes[s.hit%2]
   this.cutTrail.quaternion.setFromRotationMatrix(basis.makeBasis(axis,ahead,scratchV.crossVectors(axis,ahead)))
   this.cutTrail.scale.setScalar(.9+s.trail*.1)
  }
  if(this.stabs.visible){
   const n=Math.min(3,Math.floor(s.lead*4)),last=s.lead>=1,spread=last?.05:.22
   this.stabs.children.forEach((line,i)=>{
    line.position.set(((n+i)*.37%1-.5)*spread*2,.92+((n*3+i)*.29%1-.5)*spread*1.4,(last?2.95:2.1)+i*.06)
    line.scale.z=last?2.2:1.2 // the lunge reaches its 3.5 m range
   })
  }
  if(katana)this.trailMaterial.opacity=thrust?(s.lead<1?stab*.75:(1-s.trail)*.9):(1-s.trail)*.85
  else if(hammer||baseball){
   this.sweepTrail.scale.setScalar((baseball?1.07:.9)+s.trail*.25)
   this.trailMaterial.opacity=(1-s.trail)*.75
  } else {
   this.trail.scale.setScalar((.74+s.trail*.42)*(s.hit===2?1.5:1))
   this.trail.rotation.y=-1.3+s.trail*2.05
   this.trailMaterial.opacity=(1-s.trail)*.83
  }

  this.impact.visible=recoil>0
  this.sparkMaterial.opacity=recoil
  this.impact.children.forEach((spark,i)=>{
   const a=i*Math.PI*2/9
   spark.position.set(Math.cos(a)*(1.45-recoil*.93),.69+(1-recoil)*.58+Math.sin(i)*.31,Math.sin(a)*(1.45-recoil*.93))
   spark.scale.setScalar(.4+recoil)
  })

  // Dust kicked up behind the roll.
  if(this.dust.visible){
   const age=rolling?r:1
   this.dustMaterial.opacity=rolling?.75*(1-age):0
   if(!rolling)this.dust.visible=false
   this.dust.rotation.y=this.rollYaw
   this.dust.children.forEach((d,i)=>{
    const a=(i/7-.5)*2.2
    d.position.set(Math.sin(a)*(.35+age*.7),.08+age*.25*(i%2+1),-.3-age*(.6+.25*Math.cos(a)))
    d.scale.setScalar(.6+age*1.1)
   })
  }
 }
 private poseIronFlight(dt:number,moving:boolean,down:boolean){
  const boost=this.ironBoost,weight=this.flightPose
  const target=this.ironFlight&&!down?(moving?.08:0)+boost*1.31:0
  this.flightPitch=T.MathUtils.damp(this.flightPitch,target,10,dt)
  this.jetTime+=dt
  this.face.rotation.x-=this.flightPitch*.74
  if(weight>.001){
   const bob=Math.sin(this.jetTime*5)*.035*(1-boost)
   this.roller.rotation.x+=this.flightPitch
   this.roller.position.y+=(bob+.14*boost)*weight
   this.body.rotation.x*=1-weight
   this.body.rotation.y*=1-weight
   this.body.rotation.z+=Math.sin(this.jetTime*3)*.028*weight*(1-boost)
   for(const [i,arm] of [this.arm,this.otherArm].entries()){
    const side=i===0?1:-1
    arm.rotation.x=lerp(arm.rotation.x,.065+boost*.12,weight)
    arm.rotation.y=lerp(arm.rotation.y,-side*.09,weight)
    arm.rotation.z=lerp(arm.rotation.z,side*(.26-.13*boost),weight)
    arm.position.x=lerp(arm.position.x,side*.49,weight)
    arm.position.y=lerp(arm.position.y,.77,weight)
    arm.position.z=lerp(arm.position.z,-.025-.10*boost,weight)
    const foot=this.feet[i]
    foot.position.x=-side*lerp(.207,.157,boost*weight)
    foot.position.y=lerp(foot.position.y,.13+.034*Math.sin(this.jetTime*3+i),weight)
    foot.position.z=lerp(foot.position.z,.16-.19*boost,weight)
   }
  }
  const nozzles=[...this.wear.sleeves,...this.wear.boots]
  for(const [i,mount] of nozzles.entries()){
   const jet=mount.getObjectByName('iron-jet')
   if(!jet)continue
   jet.visible=weight>.04&&!down
   if(!jet.visible)continue
   const scale=Number(jet.userData.size)*weight
   jet.scale.set(scale*(1+.14*boost),scale*(.84+2.35*boost+.12*Math.sin(this.jetTime*45+i*1.7)),scale)
   for(const child of jet.children)if(child.name==='iron-ember'){
    const progress=(this.jetTime*(2.7+boost*2)+child.userData.phase+i*.16)%1
    child.position.y=-.20-progress*.64;child.scale.setScalar(Math.max(.1,1-progress))
   }
  }
 }
 // 경찰봉: carried ahead and down; the wind-up raises it over the head, the hit brings it straight
 // down in front (the second hit of the combo comes from a little to the other side).
 setBaseballDraw(value:number){this.baseballDraw=T.MathUtils.clamp(value,0,1)}
 private poseBaseball(s:{hit:number;side:number;charge:number;swing:number;back:number;impact:number}|undefined,dt:number){
  const charging=this.baseballDraw>.055
  this.baseballPose=T.MathUtils.damp(this.baseballPose,charging?1:0,18,dt)
  const action=s?T.MathUtils.smoothstep(s.charge,0,1)*(1-s.back):0
  const stance=Math.max(this.baseballPose,action)
  const direction=s?.side?-1:1,sweep=s?.swing??0
  const turn=direction*lerp(1.25,-1.25,sweep)*stance
  const release=s?.hit===3?s.impact:0
  const [shoulderX,shoulderY,shoulderZ]=avatarFit.shoulder
  this.body.rotation.y+=turn*.23
  this.arm.rotation.order=this.otherArm.rotation.order='YXZ'
  this.arm.position.set(shoulderX,shoulderY,shoulderZ)
  this.arm.rotation.set(lerp(-.42,-1.43,stance),turn,lerp(.14,.04,stance))
  this.baseballBat.position.set(.074,-.305,.068)
  this.baseballBat.rotation.set(lerp(-1.95,-.14,stance),0,-.13+turn*.13)
  this.otherArm.position.set(-shoulderX,shoulderY,shoulderZ)
  this.otherArm.rotation.set(-.25-stance*.78,turn*.28,-.27+stance*.13)
  if(charging&&!this.baseballCoil){
   const points=[]
   for(let i=0;i<=72;i++){
    const t=i/72,angle=t*Math.PI*7
    const radius=.102+t*.115
    points.push(new T.Vector3(Math.cos(angle)*radius,-.22-t*1.16,Math.sin(angle)*radius))
   }
   const coil=new T.Group(),path=new T.CatmullRomCurve3(points)
   for(const [width,color,opacity] of [[.025,0xff7a2a,.55],[.010,0xffe5a0,1]]){
    const wire=new T.Mesh(new T.TubeGeometry(path,72,width,6,false),
     new T.MeshBasicMaterial({color,transparent:true,opacity,blending:T.AdditiveBlending,depthWrite:false}))
    coil.add(wire)
   }
   this.baseballBat.add(coil);this.baseballCoil=coil
  }
  if(this.baseballCoil){
   this.baseballCoil.visible=charging||release>.06
   if(!this.baseballCoil.visible)return
   this.baseballCoil.rotation.y+=dt*(3+this.baseballDraw*8)
   this.baseballCoil.scale.set(1+.3*release,1,1+.3*release)
   const segments=charging?Math.max(3,Math.ceil(this.baseballDraw*72)):72
   for(const [index,child] of this.baseballCoil.children.entries()){
    const wire=child as T.Mesh<T.TubeGeometry,T.MeshBasicMaterial>
    wire.geometry.setDrawRange(0,segments*36)
    wire.material.opacity=(index?.95:.54)*(charging?1:release)
   }
  }
 }
 private poseBaton(s:{side:number;charge:number;swing:number}|undefined,step:number){
  const raised=s?.charge??0,down=(s?.swing??0)*(1-raised),rest=Math.max(0,1-raised-down)
  this.arm.rotation.order='XYZ'
  this.arm.rotation.set(-.35*rest+.05*step*rest-2.75*raised-1.25*down,(s?.side?-.35:.2)*(raised+down),.2*rest+.05*(raised+down))
  this.arm.position.set(.51,.77+.12*raised,-.01+.08*down)
  // The stick leans forward in the hand while carried and lines up with the wing to strike.
  this.baton.rotation.set(-1.05*rest-.25*down,0,0)
  this.otherArm.rotation.order='XYZ'
  this.otherArm.rotation.set(-.42*step+.3*raised,0,-.24)
  this.otherArm.position.set(-.51,.77,-.01)
 }
 // 웅크려 울기: squatting low and hunched over, both wings rubbing the eyes, shoulders shaking
 // with sobs, and tears dropping from both eyes.
 private poseCrouchCry(w:number){
  const t=this.phase/3.2,sob=Math.max(0,Math.sin(t*7))
  this.body.position.y=lerp(this.body.position.y,-centre-.24-.015*sob,w)
  this.body.rotation.x=lerp(this.body.rotation.x,.42+.04*sob,w)
  this.body.rotation.z+=Math.sin(t*23)*.03*w
  this.face.rotation.x=lerp(this.face.rotation.x,.3,w)
  this.feet.forEach(foot=>{foot.position.z=lerp(foot.position.z,.3,w);foot.position.y=lerp(foot.position.y,.16,w)})
  for(const [i,arm] of [this.arm,this.otherArm].entries()){
   const side=i?1:-1
   arm.rotation.x=lerp(arm.rotation.x,-2.2+Math.sin(t*9+i)*.07,w)
   arm.rotation.y=lerp(arm.rotation.y,0,w)
   arm.rotation.z=lerp(arm.rotation.z,side*.55,w)
  }
  this.tears.children.forEach((tear,i)=>{
   const p=(t*.9+tear.userData.phase)%1,side=i%2?1:-1
   tear.position.set(side*(.2+p*.03),.08-p*.55,.37+p*.08)
   tear.scale.setScalar((1-p*.5)*w);tear.scale.y*=1.5
  })
 }
 private poseFists(side:number,charge:number,swing:number,step:number,tuck:number){
  const [hit,guard,s]=side?[this.otherArm,this.arm,-1]:[this.arm,this.otherArm,1]
  hit.rotation.order=guard.rotation.order='XYZ'
  hit.rotation.set(-2.02*swing+.71*charge-1.2*tuck,s*(charge*.8-swing*.65),s*(.23+.95*swing+.5*charge))
  hit.position.set(s*(.51+.34*swing),.77+.26*swing,-.01-.39*charge+.69*swing)
  guard.rotation.set(.42*step*(side?-1:1)+.67*charge+.68*swing-1.2*tuck,0,-s*(.24+.48*swing))
  guard.position.set(-s*.51,.77,-.01)
 }
 private posePaintRoller(dt:number,moving:boolean,step:number){
  const lower=T.MathUtils.smoothstep(this.rollerLower,0,1)
  this.body.position.y=lerp(this.body.position.y,-centre,lower)
  this.body.rotation.z*=1-lower
  this.paintRoller.position.set(lerp(.36,0,lower),lerp(.49+.018*step,.61,lower),lerp(.12,.23,lower))
  this.paintRoller.rotation.set(lerp(-1.06,0,lower),lerp(.68,0,lower),lerp(.27,0,lower))
  if(this.rolling&&moving)this.rollerDrum.rotation.x+=dt*14*lower
  for(const side of [-1,1]){
   this.grip(side,this.paintRoller,side*.22,0,0,side>0?1:lower)
  }
 }
 private poseCompact({group,shell,tip}:ReturnType<typeof compactModel>,id:CompactGun|null,side:number,kick:number){
  group.visible=!!id
  if(!id)return
  const longer=id==='uzi'
  shell.material=compactColors[id]
  shell.scale.set(.15,longer?.2:.13,longer?.46:.38)
  shell.position.z=longer?.12:.09
  tip.visible=longer
  group.position.set(side*.31,.91,.42-kick*.65)
  group.rotation.set(-kick,0,0,'YXZ')
  if(this.hasRifleAim){
   this.body.worldToLocal(scratchV.copy(this.rifleAim)).sub(group.position)
   group.rotation.y=Math.atan2(scratchV.x,scratchV.z)
   group.rotation.x-=Math.atan2(scratchV.y,Math.hypot(scratchV.x,scratchV.z))
  }
  this.grip(side,group,0,-.14,0,1)
 }
 private poseRifle(){
  const kick=this.rifleKick/.14
  this.rifle.position.set(.12,.91,.29-.13*kick)
  this.rifle.rotation.set(-.18*kick,0,0,'YXZ')
  if(this.hasRifleAim){
   this.body.worldToLocal(scratchV.copy(this.rifleAim)).sub(this.rifle.position)
   const horizontal=Math.hypot(scratchV.x,scratchV.z)
   if(horizontal>.3){
    this.rifle.rotation.y=Math.atan2(scratchV.x,scratchV.z)
    this.rifle.rotation.x-=Math.atan2(scratchV.y,horizontal)
   }
  }
  this.rifleFlash.visible=kick>.58
  this.grip(1,this.rifle,.03,-.135,.12,1)
  this.grip(-1,this.rifle,-.085,-.06,.4,1)
 }
 private buildBow(){
  const wood=new T.MeshStandardMaterial({color:0x8a5a33,roughness:.7}),dark=new T.MeshStandardMaterial({color:0x4a2e1a,roughness:.8})
  const wrap=new T.MeshStandardMaterial({color:0xb8362f,roughness:.9})
  // Each limb: out from the grip and curling back at the tip (a recurve), in the bow's y-z plane.
  // Chunky enough to read from the high camera.
  for(const s of [1,-1]){
   const limb=new T.CatmullRomCurve3([[0,.08],[-.04,.3],[-.13,.52],[-.18,.66],[-.13,.76]].map(([z,y])=>new T.Vector3(0,s*y,z)))
   const m=new T.Mesh(new T.TubeGeometry(limb,20,.045,8,false),wood);m.castShadow=true;this.bow.add(m)
   const nock=new T.Mesh(new T.SphereGeometry(.05,10,8),dark);nock.position.set(0,s*.76,-.13);this.bow.add(nock)
  }
  const handle=new T.Mesh(new T.CylinderGeometry(.06,.06,.22,12),wrap);handle.castShadow=true;this.bow.add(handle)
  this.bow.add(...this.bowStrings)
  // The arrow, nock at the origin pointing +z.
  const shaft=new T.Mesh(new T.CylinderGeometry(.022,.022,.95,6),new T.MeshStandardMaterial({color:0xd9b98a,roughness:.8}))
  shaft.rotation.x=Math.PI/2;shaft.position.z=.47;this.bowArrow.add(shaft)
  const head=new T.Mesh(new T.ConeGeometry(.055,.15,8),new T.MeshStandardMaterial({color:0x7d8a92,roughness:.35,metalness:.7}))
  head.rotation.x=Math.PI/2;head.position.z=1.0;this.bowArrow.add(head)
  const feather=new T.MeshStandardMaterial({color:0xe04f45,roughness:1,side:T.DoubleSide})
  for(const r of [0,Math.PI*2/3,Math.PI*4/3]){
   const f=new T.Mesh(new T.PlaneGeometry(.08,.2),feather);f.position.set(Math.cos(r)*.04,Math.sin(r)*.04,.13);f.rotation.set(Math.PI/2,0,r+Math.PI/2);this.bowArrow.add(f)
  }
  this.bow.add(this.bowArrow)
  this.bow.visible=false
 }
 private poseBow(){
  // Held out at chest height in front, turned toward the aim like the rifle.
  // Canted well over so the curve shows from the high camera.
  this.bow.position.set(-.02,.95,.5)
  this.bow.rotation.set(0,0,-.75,'YXZ')
  if(this.hasRifleAim){
   this.body.worldToLocal(scratchV.copy(this.rifleAim)).sub(this.bow.position)
   const horizontal=Math.hypot(scratchV.x,scratchV.z)
   if(horizontal>.3){this.bow.rotation.y=Math.atan2(scratchV.x,scratchV.z);this.bow.rotation.x=-Math.atan2(scratchV.y,horizontal)}
  }
  const pull=this.bowPull,snap=this.bowSnap/.18
  // The string: tip, nock point (pulled back toward the duck, quivering after a loose), tip.
  const nockZ=-.13-.5*pull+Math.sin(snap*28)*.04*snap
  this.bowStrings.forEach((string,i)=>{
   const tipY=i?-.76:.76
   bowTip.set(0,tipY,-.13);bowNock.set(0,0,nockZ)
   string.position.copy(bowTip).add(bowNock).multiplyScalar(.5)
   string.quaternion.setFromUnitVectors(bowUp,bowNock.sub(bowTip).normalize())
   string.scale.y=Math.hypot(tipY,nockZ+.13)
  })
  this.bowArrow.visible=pull>.02
  this.bowArrow.position.set(0,0,nockZ)
  this.grip(-1,this.bow,0,0,0,1)
  this.grip(1,this.bow,0,0,pull>.02?nockZ:-.13,pull>.02?1:.55)
 }
 private grip(side:number,object:T.Group,x:number,y:number,z:number,grip:number){
  const arm=side>0?this.arm:this.otherArm
  rollerHand.set(x,y,z).applyQuaternion(object.quaternion).add(object.position)
  handOffset.set(side*.074,-.289,.068)
  scratchV.copy(rollerHand).sub(arm.position).normalize()
  poseQ.setFromUnitVectors(handDirection.copy(handOffset).normalize(),scratchV)
  arm.quaternion.slerp(poseQ,grip)
  arm.position.lerp(rollerHand.sub(handOffset.applyQuaternion(poseQ)),grip)
 }
 private poseHammer(side:number,charge:number,swing:number,step:number){
  const dir=side?-1:1
  // Idle carry: the wing hangs relaxed at the side with the grip in its hand, and the hammer
  // is turned in the hand so the handle leans about 45 degrees forward, head up in front.
  // Attacks blend from this pose into the wind-up.
  const action=Math.max(charge,swing)
  let yaw:number,tilt:number
  if(swing>0&&charge>0){yaw=lerp(windYaw,endYaw,swing)*dir;tilt=lerp(windTilt,sweepTilt,swing)} // sweeping
  else if(swing>0){yaw=lerp(carryYaw,endYaw*dir,swing);tilt=lerp(carryTilt,sweepTilt,swing)} // follow-through, back up
  else {yaw=lerp(carryYaw,windYaw*dir,charge);tilt=lerp(carryTilt,windTilt,charge)}           // shouldered, winding up
  // The hammer wing points along the handle; the other wing grips just below it.
  const x=tilt-Math.PI/2+.04*step
  const k=action*action*(3-2*action)
  this.arm.rotation.order=this.otherArm.rotation.order='YXZ'
  // Carry: wing held a little out from the body so the hammer sits wide, ready to sweep sideways.
  this.arm.rotation.set(lerp(-.35+.06*step,x,k),lerp(0,yaw,k),lerp(carryWide,0,k))
  this.arm.position.set(.51,.77,-.01)
  // Carry the head above the shoulder so the large mallet does not cover the face.
  this.hammer.rotation.set(lerp(-2.2,0,k),lerp(carryTwist,0,k),lerp(carrySlant,0,k))
  // The free wing swings along with the walk while carrying, and grips the handle when swinging.
  this.otherArm.rotation.set(lerp(-.42*step,x*.92,k),lerp(0,yaw-.22,k),lerp(-.24,0,k))
  this.otherArm.position.set(lerp(-.51,-.38,k),lerp(.77,.74,k),lerp(-.01,.06,k))
 }
 // Katana: the sword wing points along the blade. s is undefined when not attacking.
 private poseKatana(s:{hit:number;charge:number;swing:number;back:number;lead:number}|undefined,stab:number,step:number){
  this.arm.rotation.order=this.otherArm.rotation.order='XYZ'
  const q=scratchQ
  let toward=0,push=0 // toward: 0 at the side, 1 brought to the middle front; push: stab forward
  if(!s){
   q.copy(carryQ)
  } else if(s.hit===2){
   // Four quick stabs during the wind-up (slightly different aim each), then one long lunge.
   const n=Math.min(3,Math.floor(s.lead*4))
   const aim=s.lead<1?scratchV.set(n%2?.1:-.12,.05+(n-1.5)*.05,1):scratchV.set(-.05,.02,1)
   katanaQ(aim.normalize(),poseQ)
   const ready=s.lead<1?Math.min(1,s.lead*6):1
   toward=ready*(1-s.back)
   q.copy(carryQ).slerp(poseQ,toward)
   push=(s.lead<1?.16*stab:.26*s.swing)*(1-s.back) // the body lunge does the rest
  } else {
   const axis=cutAxes[s.hit%2]
   if(s.swing===0){katanaQ(cutDir(axis,cutStart,scratchV),poseQ);q.copy(carryQ).slerp(poseQ,s.charge)} // raise high on the cut side
   else{katanaQ(cutDir(axis,lerp(cutStart,cutEnd,s.swing),scratchV),q);q.slerp(carryQ,s.back)}         // sweep down through the front
   toward=Math.max(s.charge,s.swing)*(1-s.back)
  }
  this.arm.quaternion.copy(q)
  this.arm.position.set(lerp(.51,.3,toward),lerp(.77,.9,toward)+.03*step*(1-toward),lerp(-.01,.32,toward)+push)
  // The free wing swings with the walk, and tucks in near the grip while striking.
  this.otherArm.rotation.set(lerp(-.42*step,-1.1,toward),0,lerp(-.24,.5,toward))
  this.otherArm.position.set(lerp(-.51,-.3,toward),.77,lerp(-.01,.2,toward))
 }
 dispose(){
  this.trailMaterial.dispose();this.sparkMaterial.dispose();this.dustMaterial.dispose()
  this.hammer.traverse(o=>{if(o instanceof T.Mesh&&o.geometry instanceof T.CylinderGeometry)o.geometry.dispose()})
  this.katana.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose()})
  this.baseballBat.traverse(o=>{
   if(!(o instanceof T.Mesh))return
   o.geometry.dispose()
   if(o.parent===this.baseballCoil)(o.material as T.Material).dispose()
  })
 }
}
