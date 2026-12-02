import * as T from 'three'
import {oval,cylinder,material} from '../core/shapes'
import {Combat} from '../weapons/Combat'
import {dodgeTime,jumpTime,duckScale} from '../../server/shared/world.mjs'
import {type WeaponName} from '../../server/shared/weapons.mjs'

const palettes=[
 [0xffcb75,0xffdf8e,0xf4ae5e,0x4b9787],
 [0xf1b5a1,0xffd9b9,0xd88f82,0xa56aa0],
 [0xc7d7ac,0xe5e9c5,0xa6be90,0xc57b60],
 [0xd0bfe4,0xe8d8ed,0xb3a2d1,0x659caa],
]
const swoosh=new T.RingGeometry(.9,1.09,22,1,-.5,2.45)
swoosh.rotateX(-Math.PI/2)
// Wide flat arc for the giant hammer's side sweep (theta = sweep yaw - 90deg).
const sweepArc=new T.RingGeometry(1.4,2.6,32,1,-3.25,3.85)
sweepArc.rotateX(-Math.PI/2)
const sparks=new T.OctahedronGeometry(.12)
const puff=new T.IcosahedronGeometry(.16,0)
// Katana cut trail: a thin arc in the cut's own (diagonal) plane, built in the XY plane.
const cutArc=new T.RingGeometry(1.05,1.7,28,1,.26,2.7)
const stabLine=new T.BoxGeometry(.035,.035,1.3)
const centre=.62 // roll pivot height: the middle of the round duck body

// Every client derives a player's colours from their id, so a duck looks the same to everyone.
export const variantFor=(id:string)=>Math.max(0,(Number(id)||1)-1)%palettes.length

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
const carryQ=katanaQ(katanaCarry,new T.Quaternion())

export class Player {
 readonly root=new T.Group()
 readonly body=new T.Group()
 readonly combat=new Combat()
 private roller=new T.Group()
 private phase=0
 private arm=new T.Group()
 private otherArm=new T.Group()
 private face=new T.Group()
 private feet:T.Mesh[]=[]
 private hammer=new T.Group()
 private hammerHead=new T.Group()
 private katana=new T.Group()
 private weapon:WeaponName='fist'
 private hitTimer=0
 private rollTimer=0
 private rollYaw=0
 private jumpTimer=0
 private readonly tinted:T.Mesh[][]=[[],[],[],[]]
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
 constructor(variant=0) {
  // Role indexes into a palette: 0 body, 1 cream, 2 wing, 3 scarf. setVariant recolours them.
  const [base,cream,wing,scarf]=palettes[variant%palettes.length]
  const tint=(role:number,m:T.Mesh)=>{this.tinted[role].push(m);return m}
  const p=this.body
  this.root.scale.setScalar(duckScale)
  this.root.add(this.roller,this.trailPivot,this.impact,this.dust)
  this.roller.rotation.order='YXZ'
  this.roller.position.y=centre
  this.roller.add(p)
  tint(0,oval(p,base,0,.66,-.04,.65,.54,.59))
  tint(1,oval(p,cream,0,.65,.35,.48,.39,.28))
  p.add(this.face,this.arm,this.otherArm)
  this.face.position.set(0,1.2,.13)
  tint(1,oval(this.face,cream,0,.12,0,.54,.475,.47))
  oval(this.face,0xffa44f,0,-.016,.445,.245,.088,.18)
  oval(this.face,0xf78a44,0,-.065,.442,.215,.039,.16)
  for(const side of [-1,1]){
   oval(this.face,0x3a303a,side*.265,.168,.399,.083,.108,.047)
   oval(this.face,0xfffaf0,side*.265-.018,.207,.438,.026,.031,.017)
   oval(this.face,0xf19d88,side*.365,.012,.368,.109,.061,.037)
   this.feet.push(oval(p,0xee9b51,side*.26,.13,.14,.218,.12,.26))
  }
  tint(0,oval(this.face,base,-.12,.552,-.08,.11,.16,.115)).rotation.z=.44
  tint(0,oval(this.face,base,.047,.553,-.075,.091,.112,.105)).rotation.z=-.22
  for(const [side,arm] of [[1,this.arm],[-1,this.otherArm]] as const){
   arm.position.set(side*.51,.77,-.01)
   tint(2,oval(arm,wing,side*.08,-.14,.025,.21,.305,.225))
   tint(0,oval(arm,base,side*.069,-.29,.065,.18,.157,.17))
  }
  tint(0,oval(p,base,0,.69,-.54,.26,.18,.26))
  tint(3,oval(p,scarf,0,1.006,.02,.465,.11,.39))
  tint(3,oval(p,scarf,-.2,.914,.386,.13,.12,.082))
  tint(3,oval(p,scarf,-.21,.811,.378,.092,.156,.058)).rotation.z=-.34
  tint(0,this.buildHammer(base))
  tint(0,this.buildKatana(base))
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
 // A giant red squeaky hammer, taller than the duck, gripped in the right-hand (+x) wing.
 // The handle continues the wing downward; the head lies across it so its face leads the sweep.
 // Returns the fist mesh wrapped round the handle so it is tinted like the body.
 private buildHammer(base:number){
  const h=this.hammer,head=this.hammerHead
  this.arm.add(h)
  // The group origin is the grip, inside the wing-tip hand. A short butt sticks out past the
  // hand so the handle clearly passes through the fist rather than growing out of the wing.
  h.position.set(.08,-.31,.09)
  cylinder(h,0xffd35c,0,-.83,0,.08,.075,2.25,10)
  cylinder(h,0xe8594c,0,0,0,.105,.105,.34,10)
  cylinder(h,0xe8594c,0,.3,0,.11,.11,.07,10)
  const fist=oval(h,base,0,0,0,.16,.15,.16)
  head.position.set(0,-1.95,0)
  h.add(head)
  cylinder(head,0xf0584a,0,0,0,.46,.46,1.05,18).rotation.z=Math.PI/2
  for(const side of [-1,1]){
   cylinder(head,0xffe07a,side*.55,0,0,.5,.5,.12,18).rotation.z=Math.PI/2
   cylinder(head,0xfff3c4,side*.63,0,0,.28,.28,.05,14).rotation.z=Math.PI/2
  }
  cylinder(head,0xffe07a,0,0,0,.48,.48,.14,18).rotation.z=Math.PI/2
  h.visible=false
  return fist
 }
 // A slim katana: wrapped grip through the wing-tip hand, a round guard, and a long pale blade
 // running on down the wing (-y), bent a touch for the curve, with a bright edge.
 private buildKatana(base:number){
  const k=this.katana
  this.arm.add(k)
  k.position.set(.08,-.31,.09)
  cylinder(k,0x2f2633,0,.16,0,.055,.055,.42,8)                          // grip, poking out above the hand
  for(let i=0;i<3;i++)cylinder(k,0xd9c08a,0,.04+i*.11,0,.06,.06,.025,8)  // grip wraps
  cylinder(k,0xd6a646,0,-.13,0,.15,.15,.04,16)                          // guard (tsuba)
  const blade=new T.Group();blade.position.y=-.15;k.add(blade)
  const steel=material(0xdfe7ee),edge=material(0xffffff)
  for(const [y,len,tilt] of [[-.38,.76,0],[-1.07,.64,.07]] as const){
   const piece=new T.Mesh(new T.BoxGeometry(.075,len,.022),steel);piece.position.set(tilt*1.5,y,0);piece.rotation.z=tilt
   const shine=new T.Mesh(new T.BoxGeometry(.02,len,.026),edge);shine.position.set(tilt*1.5-.03,y,0);shine.rotation.z=tilt
   piece.castShadow=true;blade.add(piece,shine)
  }
  const tip=new T.Mesh(new T.ConeGeometry(.045,.16,4),steel);tip.position.set(.16,-1.47,0);tip.rotation.z=.07;blade.add(tip)
  const fist=oval(k,base,0,0,0,.16,.15,.16)
  k.visible=false
  return fist
 }
 setVariant(variant:number){
  const colors=palettes[variant%palettes.length]
  this.tinted.forEach((list,role)=>{for(const m of list)m.material=material(colors[role])})
 }
 setWeapon(weapon:WeaponName){this.weapon=weapon;this.hammer.visible=weapon==='hammer';this.katana.visible=weapon==='katana'}
 strike(side:number){this.combat.strike(this.weapon,side)}
 hit(){this.hitTimer=.28}
 jump(){this.jumpTimer=jumpTime}
 // Forward roll toward a world-space yaw. The body tumbles; the root keeps aiming.
 roll(worldYaw:number){
  this.rollTimer=dodgeTime
  const turn=worldYaw-this.root.rotation.y
  this.rollYaw=Math.atan2(Math.sin(turn),Math.cos(turn))
  this.dust.visible=true
 }
 animate(dt:number,moving:boolean,run=false,down=false) {
  this.phase+=dt*(moving?(run?16:11):3.2)
  const step=moving?Math.sin(this.phase):0
  this.hitTimer=Math.max(0,this.hitTimer-dt)
  this.rollTimer=Math.max(0,this.rollTimer-dt)
  this.jumpTimer=Math.max(0,this.jumpTimer-dt)
  const recoil=this.hitTimer/.28
  const rolling=this.rollTimer>0&&!down
  const r=rolling?1-this.rollTimer/dodgeTime:0
  const spin=rolling?r*r*(3-2*r):0 // smoothstep: tuck in, whip through, land soft
  const tuck=rolling?Math.sin(r*Math.PI):0
  const pace=run?1.3:1
  const s=this.combat.update(dt)
  const hammer=s.weapon==='hammer'&&this.weapon==='hammer'
  const katana=s.weapon==='katana'&&this.weapon==='katana'
  // Katana: stab is the current stab of the flurry (0..1..0); cut is how far into a cut we are.
  const thrust=katana&&s.hit===2,stab=thrust&&s.lead<1?Math.sin((s.lead*4%1)*Math.PI):0
  const cut=katana?Math.max(s.charge,s.swing*(1-s.back)):0

  // Roll: the whole body tumbles once around its middle, facing the roll direction.
  if(rolling)this.roller.rotation.y=this.rollYaw
  else this.roller.rotation.y=T.MathUtils.damp(this.roller.rotation.y,0,14,dt)
  this.roller.rotation.x=spin*Math.PI*2
  // Jump: the height itself comes from physics (root.position.y); here only the squash on
  // take-off and landing, a stretch in the air, and tucked feet.
  const air=this.jumpTimer>0&&!down?1-this.jumpTimer/jumpTime:0
  const squish=air?Math.max(0,1-air*8)+Math.max(0,air*8-7):0
  const stretch=air>.12&&air<.88?1:0
  this.roller.position.y=centre+tuck*.22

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
  this.face.rotation.z=-.068*step+.12*s.charge
  this.feet.forEach((foot,i)=>{
   foot.position.z=.14+(air?-.08:step*(i?-.19:.19)*pace)
   foot.position.y=.13+(air?.12:Math.max(0,step*(i?1:-1))*.13)
  })

  if(hammer)this.poseHammer(s.side,s.charge,s.swing,step)
  else if(this.weapon==='hammer')this.poseHammer(0,0,0,step)
  else if(this.weapon==='katana')this.poseKatana(katana?s:undefined,stab,step)
  else this.poseFists(s.side,s.charge,s.swing,step,tuck)
  const squeak=hammer?s.impact:0
  this.hammerHead.scale.set(1-.4*squeak,1+.3*squeak,1+.3*squeak)

  // Swooshes: a small sweep for jabs and a wide one for the hammer, mirrored for the left side.
  this.trailPivot.scale.x=s.side?-1:1
  this.trail.visible=!hammer&&!katana&&s.trail<1&&!down
  this.sweepTrail.visible=hammer&&s.trail<1&&!down
  // Katana: a diagonal arc for cuts (the second crosses the first into an X), streaks for stabs.
  this.cutTrail.visible=katana&&!thrust&&s.trail<1&&s.charge===0&&!down
  this.stabs.visible=thrust&&!down&&(stab>.15||(s.lead>=1&&s.trail<1))
  if(this.cutTrail.visible){
   const axis=cutAxes[s.hit%2]
   this.cutTrail.quaternion.setFromRotationMatrix(basis.makeBasis(axis,ahead,scratchV.crossVectors(axis,ahead)))
   this.cutTrail.scale.setScalar(.92+s.trail*.2)
  }
  if(this.stabs.visible){
   const n=Math.min(3,Math.floor(s.lead*4)),last=s.lead>=1,spread=last?.05:.22
   this.stabs.children.forEach((line,i)=>{
    line.position.set(((n+i)*.37%1-.5)*spread*2,.92+((n*3+i)*.29%1-.5)*spread*1.4,(last?1.9:1.45)+i*.06)
    line.scale.z=last?1.6:1
   })
  }
  if(katana)this.trailMaterial.opacity=thrust?(s.lead<1?stab*.75:(1-s.trail)*.9):(1-s.trail)*.85
  else if(hammer){
   this.sweepTrail.scale.setScalar(.9+s.trail*.25)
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
 private poseFists(side:number,charge:number,swing:number,step:number,tuck:number){
  const [hit,guard,s]=side?[this.otherArm,this.arm,-1]:[this.arm,this.otherArm,1]
  hit.rotation.order=guard.rotation.order='XYZ'
  hit.rotation.set(-2.02*swing+.71*charge-1.2*tuck,s*(charge*.8-swing*.65),s*(.23+.95*swing+.5*charge))
  hit.position.set(s*(.51+.34*swing),.77+.26*swing,-.01-.39*charge+.69*swing)
  guard.rotation.set(.42*step*(side?-1:1)+.67*charge+.68*swing-1.2*tuck,0,-s*(.24+.48*swing))
  guard.position.set(-s*.51,.77,-.01)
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
  // Leaning forward ~45 degrees and tipped out to the side: the head rests on a diagonal.
  this.hammer.rotation.set(lerp(-1.9,0,k),lerp(carryTwist,0,k),lerp(carrySlant,0,k))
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
  this.hammer.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose()})
  this.katana.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose()})
 }
}
