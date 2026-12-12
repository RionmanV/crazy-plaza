import * as T from 'three'
import type {PlayerSnapshot} from '../net/Network'
import {meleeModel} from '../weapons/MeleeModels'

// Ducks the server plays itself (server/game/bots.mjs): the 허수아비 (training dummy) and the
// 시민봇 (citizen robot). They stand in for a Player avatar in main.ts, so they answer the same
// calls; the ones that make no sense for them (weapons, flying, seats…) do nothing.
export abstract class NpcAvatar {
 readonly root = new T.Group()
 protected readonly owned: (T.BufferGeometry | T.Material)[] = []
 abstract animate(dt: number, moving: boolean, run?: boolean, down?: boolean): void
 abstract show(snapshot: PlayerSnapshot): void
 hit() {}
 strike(_side: number) {}
 emote(_id: string) {}
 setAppearance(_value: unknown) {}
 setClothing(_value: unknown) {}
 setWeapon(_weapon: unknown) {}
 setNpcLook(size: number, _pose: string) {this.root.scale.setScalar(Number.isFinite(size) && size > 0 ? size : 1)}
 setRepulsor(_beaming: boolean, _flash?: boolean, _target?: T.Vector3) {}
 setSeated(_value: boolean, _lying = false) {}
 setFlying(_value: boolean, _iron?: boolean, _boost?: number) {}
 setRolling(_value: boolean) {}
 hopFrom(x: number, y: number, z: number, _yaw: number, _wasSeated: boolean) {this.root.position.set(x, y, z)}
 roll(_yaw: number) {}
 jump() {}
 tossCoin() {}
 fireRifle() {}
 repulsorPalm(_out: T.Vector3) {return false}
 protected mesh(geometry: T.BufferGeometry, material: T.Material, parent: T.Object3D, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geometry, material); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true
  parent.add(m); this.owned.push(geometry); return m
 }
 protected paint(color: number, extra: T.MeshStandardMaterialParameters = {}) {
  const m = new T.MeshStandardMaterial({color, roughness: .85, flatShading: true, ...extra}); this.owned.push(m); return m
 }
 dispose() {for (const o of new Set(this.owned)) o.dispose()}
}

// The padded torso, arms and head pivot together above a fixed wooden stand.
export class DummyModel extends NpcAvatar {
 private readonly body = new T.Group()
 private readonly lean = new T.Vector3()
 private readonly velocity = new T.Vector3()
 private readonly local = new T.Vector3()
 private bonks = -1
 constructor() {
  super()
  const wood=this.paint(0x955d36),dark=this.paint(0x533d32),sack=this.paint(0xcba976,{flatShading:false})
  const canvas=this.paint(0x686539),seam=this.paint(0x795132),olive=this.paint(0x496044,{flatShading:false})
  const brim=this.paint(0x344b3d),leather=this.paint(0x755342),brass=this.paint(0xc18a46,{metalness:.35})
  const lens=this.paint(0x72b9be,{roughness:.28,metalness:.18,flatShading:false}),scarf=this.paint(0x42756d)
  const sphere=(parent:T.Object3D,paint:T.Material,x:number,y:number,z:number,w:number,h:number,d:number)=>{
   const part=this.mesh(new T.SphereGeometry(1,24,16),paint,parent,x,y,z);part.scale.set(w,h,d);return part
  }
  this.mesh(new T.CylinderGeometry(.43,.55,.13,12),dark,this.root,0,.065,0)
  this.mesh(new T.CylinderGeometry(.12,.16,.51,8),wood,this.root,0,.255,0)
  for(const side of [-1,1]){
   const foot=this.mesh(new T.BoxGeometry(.58,.12,.17),wood,this.root,side*.34,.09,0);foot.rotation.y=side*.31
   this.mesh(new T.CylinderGeometry(.035,.035,.026,9),brass,this.root,side*.51,.16,0)
  }
  this.body.position.y=.43;this.root.add(this.body)
  sphere(this.body,dark,0,.105,0,.127,.14,.127)
  this.mesh(new T.CylinderGeometry(.085,.102,.34,12),wood,this.body,0,.23,0)
  sphere(this.body,sack,0,.65,0,.42,.43,.29)
  const belt=this.mesh(new T.CylinderGeometry(.405,.386,.085,24),leather,this.body,0,.46,0);belt.scale.z=.74
  this.mesh(new T.BoxGeometry(.13,.098,.032),brass,this.body,0,.45,.28)
  for(const side of [-1,1]){
   const arm=sphere(this.body,canvas,side*.49,.82,.015,.31,.145,.16);arm.rotation.z=-side*.18
   sphere(this.body,sack,side*.73,.77,.032,.105,.119,.116)
   const cuff=this.mesh(new T.CylinderGeometry(.126,.126,.072,14),leather,this.body,side*.645,.79,.02);cuff.rotation.z=Math.PI/2-side*.18
  }
  // A wooden chest target with three painted rings.
  for(const [radius,padding,paint] of [[.245,0,dark],[.215,.02,wood],[.158,.028,this.paint(0xe9c785)],[.09,.036,scarf]] as const){
   this.mesh(new T.CylinderGeometry(radius,radius,.043,24),paint,this.body,0,.73,.282+padding).rotation.x=Math.PI/2
  }
  const scarfLoop=this.mesh(new T.TorusGeometry(.24,.065,8,20),scarf,this.body,0,1.025,0);scarfLoop.rotation.x=Math.PI/2
  const tail=this.mesh(new T.BoxGeometry(.12,.22,.045),scarf,this.body,.27,.93,.16);tail.rotation.z=.42
  const head=new T.Group();head.position.y=1.10;this.body.add(head)
  sphere(head,sack,0,.23,0,.33,.30,.285)
  const eye=this.paint(0x332720)
  for(const side of [-1,1]){
   sphere(head,eye,side*.11,.245,.27,.031,.039,.016)
   for(let i=0;i<3;i++){
    const stitch=this.mesh(new T.BoxGeometry(.035,.011,.01),seam,head,side*(.21+i*.012),.18+i*.035,.204-i*.013)
    stitch.rotation.z=side*-.46
   }
  }
  const smile=this.mesh(new T.TorusGeometry(.064,.009,5,12,Math.PI*.85),eye,head,0,.155,.271);smile.rotation.z=-Math.PI*.92
  // A moss-green field cap with a broad front brim and brass goggles.
  sphere(head,olive,0,.43,-.026,.374,.24,.32)
  const visor=sphere(head,brim,0,.365,.155,.392,.055,.34);visor.rotation.x=.15
  const strap=this.mesh(new T.CylinderGeometry(.338,.35,.064,22),leather,head,0,.44,-.013);strap.scale.z=.85
  for(const side of [-1,1]){
   const flap=sphere(head,olive,side*.302,.29,-.10,.075,.175,.154);flap.rotation.z=-side*.13
   const goggles=new T.Group();goggles.position.set(side*.126,.47,.266);goggles.rotation.y=side*.13;head.add(goggles)
   this.mesh(new T.CylinderGeometry(.113,.113,.058,18),brass,goggles).rotation.x=Math.PI/2
   this.mesh(new T.CylinderGeometry(.085,.085,.025,18),lens,goggles,0,0,.039).rotation.x=Math.PI/2
   const glint=this.mesh(new T.BoxGeometry(.022,.056,.008),this.paint(0xc2ebe5),goggles,-.027,.018,.054);glint.rotation.z=-.35
  }
 }
 show(snapshot:PlayerSnapshot) {
  const bonks=snapshot.bonks??0
  if(this.bonks>=0&&bonks!==this.bonks){
   this.local.set(snapshot.bonkX??0,0,snapshot.bonkZ??0).applyAxisAngle(T.Object3D.DEFAULT_UP,-this.root.rotation.y)
   this.velocity.addScaledVector(this.local,5.8).clampLength(0,7)
  }
  this.bonks=bonks
 }
 animate(dt:number) {
  const steps=Math.max(1,Math.ceil(dt/.012)),step=dt/steps
  for(let i=0;i<steps;i++){
   this.velocity.addScaledVector(this.lean,-122*step).multiplyScalar(Math.exp(-11*step))
   this.lean.addScaledVector(this.velocity,step).clampLength(0,.38)
  }
  this.body.rotation.set(this.lean.z,.22*this.lean.x,-this.lean.x)
 }
}

// 시민봇: a white robot with a sky-blue shade, a domed head with two antennae and a dark visor
// (two glowing eyes), floating a little off the ground on a hover ring. When someone hurts it the
// eyes turn red and it pulls out its 경찰봉 (a real weapon, shared/weapons.mjs) and brings it down
// from overhead. Robots made in the admin program hold their own weapon in the right hand.
export class BotModel extends NpcAvatar {
 private readonly float = new T.Group()
 private readonly lean = new T.Group()
 private readonly rightArm = new T.Group()
 private readonly leftArm = new T.Group()
 // The weapon in the right hand: its model (MeleeModels) shrunk to the robot's size.
 private readonly held = new T.Group()
 private weapon = ''
 // 시민봇 keep the baton away until they are angry; other robots always hold theirs.
 private holster = true
 private readonly eyes: T.MeshBasicMaterial
 private readonly glow: T.MeshBasicMaterial
 private time = Math.random() * 10
 private swing = -1
 private angry = false
 private hitFlash = 0
 private down = 0
 // look: 크레이지 센터's counter bots get their own colour (instead of sky blue) and a little
 // something: 출석봇 a stamp-card badge, 촌장봇 a top hat, 꿀팁봇 a honey pot on a hand.
 constructor(look?: {color: number; kind: 'attendance' | 'chief' | 'tips' | 'assistant' | 'dealer'}) {
  super()
  // White fading into sky blue (or the look's colour) towards the bottom (vertex colours).
  const shell = new T.MeshStandardMaterial({vertexColors: true, roughness: .32, metalness: .05}); this.owned.push(shell)
  const shade = (geometry: T.BufferGeometry, top: number, bottom: number) => {
   const p = geometry.getAttribute('position'), colors = new Float32Array(p.count * 3)
   const white = new T.Color(0xffffff), blue = new T.Color(look?.color ?? 0x9fd8f5), c = new T.Color()
   for (let i = 0; i < p.count; i++) {
    const t = Math.min(1, Math.max(0, (p.getY(i) - bottom) / (top - bottom)))
    c.copy(blue).lerp(white, t * t); colors.set([c.r, c.g, c.b], i * 3)
   }
   geometry.setAttribute('color', new T.BufferAttribute(colors, 3)); return geometry
  }
  const visor = this.paint(0x1d2a38, {roughness: .2, metalness: .4, flatShading: false})
  this.eyes = new T.MeshBasicMaterial({color: 0x7fe9ff}); this.owned.push(this.eyes)
  this.glow = new T.MeshBasicMaterial({color: 0x7fe9ff, transparent: true, opacity: .45, blending: T.AdditiveBlending, depthWrite: false}); this.owned.push(this.glow)
  const joint = this.paint(0x9fc4d8, {flatShading: false, roughness: .4})
  this.root.add(this.float); this.float.add(this.lean)
  // Body: a rounded capsule.
  this.mesh(shade(new T.CapsuleGeometry(.3, .38, 6, 16), .5, -.5), shell, this.lean, 0, .62, 0)
  // Head: a dome over a thin dark gap, with a visor band and two eyes.
  this.mesh(new T.CylinderGeometry(.27, .27, .04, 18), joint, this.lean, 0, 1.06, 0)
  const dome = this.mesh(shade(new T.SphereGeometry(.31, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), .31, 0), shell, this.lean, 0, 1.09, 0)
  dome.scale.y = .95
  const band = this.mesh(new T.CylinderGeometry(.312, .312, .11, 20, 1, true, -1.1, 2.2), visor, this.lean, 0, 1.2, 0)
  band.material = visor
  for (const side of [-1, 1]) {
   this.mesh(new T.SphereGeometry(.04, 10, 8), this.eyes, this.lean, side * .11, 1.2, .29)
   // Antennae.
   const stalk = this.mesh(new T.CylinderGeometry(.012, .016, .2, 6), joint, this.lean, side * .14, 1.43, 0); stalk.rotation.z = side * -.5
   this.mesh(new T.SphereGeometry(.03, 8, 6), this.eyes, this.lean, side * .195, 1.52, 0)
  }
  // Arms on shoulder pivots.
  for (const [arm, side] of [[this.rightArm, -1], [this.leftArm, 1]] as const) {
   arm.position.set(side * .38, .82, 0); this.lean.add(arm)
   this.mesh(shade(new T.CapsuleGeometry(.075, .3, 4, 10), .2, -.3), shell, arm, 0, -.2, 0)
   this.mesh(new T.SphereGeometry(.085, 10, 8), joint, arm, 0, 0, 0)
  }
  this.held.position.set(0, -.4, 0); this.rightArm.add(this.held)
  // Hover ring and its glow underneath.
  const ring = this.mesh(new T.TorusGeometry(.2, .035, 8, 20), joint, this.lean, 0, .2, 0); ring.rotation.x = Math.PI / 2
  const halo = this.mesh(new T.CircleGeometry(.32, 20), this.glow, this.float, 0, .02, 0); halo.rotation.x = -Math.PI / 2; halo.castShadow = false
  if (look) this.dress(look.kind)
 }
 private dress(kind: 'attendance' | 'chief' | 'tips' | 'assistant' | 'dealer') {
  if (kind === 'dealer') {
   // 딜러봇: a dark suit (jacket with lapels over a white shirt), a red tie and a pocket square.
   const suit = this.paint(0x262b36, {flatShading: false, roughness: .55}), white = this.paint(0xf7f5f0, {flatShading: false})
   const red = this.paint(0xc23a3a, {flatShading: false, roughness: .4})
   const jacket = this.mesh(new T.CapsuleGeometry(.315, .3, 6, 16), suit, this.lean, 0, .6, 0); jacket.scale.set(1, 1, .98)
   this.mesh(new T.BoxGeometry(.16, .34, .05), white, this.lean, 0, .78, .29)
   for (const side of [-1, 1]) {const lapel = this.mesh(new T.BoxGeometry(.07, .3, .03), suit, this.lean, side * .09, .8, .315); lapel.rotation.z = side * .35}
   this.mesh(new T.BoxGeometry(.05, .05, .03), red, this.lean, 0, .92, .32)
   const blade = this.mesh(new T.ConeGeometry(.05, .26, 4), red, this.lean, 0, .76, .325); blade.rotation.set(Math.PI, Math.PI / 4, 0); blade.scale.z = .35
   this.mesh(new T.BoxGeometry(.07, .04, .02), white, this.lean, .17, .82, .3)
   for (const arm of [this.rightArm, this.leftArm]) this.mesh(new T.CapsuleGeometry(.085, .24, 4, 10), suit, arm, 0, -.17, 0)
   return
  }
  if (kind === 'assistant') {
   // 비서봇: a black necktie with a white collar, and a headset with a little mic.
   const tie = this.paint(0x22262b, {flatShading: false, roughness: .45}), white = this.paint(0xf7f5f0, {flatShading: false})
   for (const side of [-1, 1]) {const c = this.mesh(new T.BoxGeometry(.12, .05, .03), white, this.lean, side * .07, .95, .27); c.rotation.z = side * -.5}
   this.mesh(new T.BoxGeometry(.06, .05, .03), tie, this.lean, 0, .92, .29)
   const blade = this.mesh(new T.ConeGeometry(.06, .3, 4), tie, this.lean, 0, .75, .3); blade.rotation.set(Math.PI, Math.PI / 4, 0); blade.scale.z = .35
   const band = this.mesh(new T.TorusGeometry(.3, .018, 6, 20, Math.PI), tie, this.lean, 0, 1.12, 0); band.rotation.y = Math.PI / 2
   this.mesh(new T.SphereGeometry(.06, 10, 8), tie, this.lean, .3, 1.12, 0)
   const mic = this.mesh(new T.CylinderGeometry(.012, .012, .22, 6), tie, this.lean, .27, 1.06, .1); mic.rotation.x = 1.2
   return
  }
  if (kind === 'chief') {
   const hat = this.paint(0x22262b, {flatShading: false, roughness: .5}), band = this.paint(0xc9a24a, {flatShading: false, metalness: .5, roughness: .3})
   this.mesh(new T.CylinderGeometry(.34, .34, .03, 20), hat, this.lean, 0, 1.38, 0)
   this.mesh(new T.CylinderGeometry(.21, .22, .34, 20), hat, this.lean, 0, 1.56, 0)
   this.mesh(new T.CylinderGeometry(.222, .222, .07, 20), band, this.lean, 0, 1.43, 0)
   // A white moustache under the visor.
   const tash = this.paint(0xf4f1ea, {flatShading: false})
   for (const side of [-1, 1]) {const m = this.mesh(new T.SphereGeometry(.07, 10, 8), tash, this.lean, side * .07, 1.07, .29); m.scale.set(1.3, .55, .6)}
  } else if (kind === 'attendance') {
   // A stamp card on the chest: a cream card, a row of red stamps.
   const card = this.mesh(new T.BoxGeometry(.3, .2, .02), this.paint(0xfff3d6, {flatShading: false}), this.lean, 0, .74, .3)
   card.rotation.x = -.15
   for (let i = 0; i < 4; i++) this.mesh(new T.CircleGeometry(.025, 10), this.paint(0xd9483b, {flatShading: false}), this.lean, -.09 + i * .06, .74, .315)
   this.mesh(new T.CylinderGeometry(.06, .06, .03, 12), this.paint(0xd9483b), this.lean, 0, 1.36, 0)
  } else {
   // A little honey pot held in the left hand.
   const pot = this.mesh(new T.SphereGeometry(.11, 12, 10), this.paint(0xe0a13a, {flatShading: false, roughness: .4}), this.leftArm, 0, -.48, .06)
   pot.scale.y = .9
   this.mesh(new T.CylinderGeometry(.075, .085, .05, 12), this.paint(0x8a5a2b), this.leftArm, 0, -.38, .06)
   this.mesh(new T.CylinderGeometry(.06, .06, .03, 12), this.paint(0xf4e3c2), this.leftArm, 0, -.35, .06)
  }
 }
 show(s: PlayerSnapshot) {
  const angry = !!s.angry
  if (angry !== this.angry) {this.angry = angry; this.eyes.color.set(angry ? 0xff3b3b : 0x7fe9ff); this.glow.color.set(angry ? 0xff5a4a : 0x7fe9ff)}
  this.holster = s.npc === 'citizen' || s.npc === 'assistant'
  this.held.visible = !this.holster || angry || this.swing >= 0
 }
 setWeapon(weapon: unknown) {
  if (typeof weapon !== 'string' || weapon === this.weapon) return
  this.weapon = weapon
  this.held.clear()
  const model = meleeModel(weapon)
  if (model) {model.scale.setScalar(weapon === 'hammer' || weapon === 'toy_hammer' ? .4 : .5); this.held.add(model)}
 }
 strike() {this.swing = 0; this.held.visible = true}
 hit() {this.hitFlash = .25}
 // 시민봇 reactions: 'wave' / 'bow' back at a greeting, 'okay' (a wave and a nod) when it
 // accepts a 미안.
 private gesture = ''
 private gestureTime = 0
 emote(id: string) {this.gesture = id; this.gestureTime = 0}
 animate(dt: number, moving: boolean, run = false, down = false) {
  this.time += dt
  this.poseGesture(dt)
  // Floating: hovering a little off the ground with a gentle bob (lower and still when knocked out).
  this.down += ((down ? 1 : 0) - this.down) * (1 - Math.exp(-8 * dt))
  this.float.position.y = (.32 + Math.sin(this.time * 2.4) * .05) * (1 - this.down)
  this.float.rotation.z = this.down * 1.45
  // Leans into the way it glides, more when rushing after someone.
  const tilt = moving ? (run ? .32 : .14) : 0
  this.lean.rotation.x += (tilt - this.lean.rotation.x) * (1 - Math.exp(-6 * dt))
  this.lean.position.x = this.hitFlash > 0 ? Math.sin(this.time * 70) * this.hitFlash * .2 : 0
  this.hitFlash = Math.max(0, this.hitFlash - dt)
  // Arms: swinging gently. Angry, the right arm holds the baton up over its head while it chases,
  // brings it straight down the moment you are in reach (0.11 s drop), then lifts it again.
  // (rotation.x: 0 hangs down, -1.57 points ahead, -2.9 is raised over the head)
  const sway = Math.sin(this.time * (moving ? 7 : 2)) * (moving ? .35 : .06)
  this.leftArm.rotation.x = sway
  if (this.swing >= 0) {
   this.swing += dt
   const t = this.swing
   this.rightArm.rotation.x = t < .11 ? -2.9 + 2.5 * Math.pow(t / .11, 2) : t < .3 ? -.4 : -.4 - 2.5 * Math.min(1, (t - .3) / .35)
   if (t > .65) this.swing = -1
  } else this.rightArm.rotation.x += ((this.angry ? -2.9 + Math.sin(this.time * 9) * .08 : -sway) - this.rightArm.rotation.x) * (1 - Math.exp(-10 * dt))
  // Carried calmly, the weapon leans ahead (so a long hammer clears the ground); raised to strike,
  // it lines up with the arm.
  this.held.rotation.x += ((this.angry || this.swing >= 0 ? 0 : -1.15) - this.held.rotation.x) * (1 - Math.exp(-10 * dt))
  this.float.rotation.x = 0
  if (!this.gesture) return
  const t = this.gestureTime, w = Math.min(1, t / .2) * Math.min(1, Math.max(0, 2.2 - t) / .3)
  if (this.gesture === 'bow') {
   this.float.rotation.x = .75 * Math.sin(Math.min(1, t / 1.6) * Math.PI) * w
  } else {
   // wave / okay: right arm up, hand waving; 'okay' adds two little nods.
   this.rightArm.rotation.x = this.rightArm.rotation.x * (1 - w) + (-2.6) * w
   this.rightArm.rotation.z = (.35 + Math.sin(t * 11) * .35) * w
   if (this.gesture === 'okay') this.float.rotation.x = Math.max(0, Math.sin(t * 7)) * .22 * w
  }
 }
 private poseGesture(dt: number) {
  if (!this.gesture) {this.rightArm.rotation.z *= .8; return}
  this.gestureTime += dt
  if (this.gestureTime > 2.2) {this.gesture = ''; this.rightArm.rotation.z = 0}
 }
}
