import * as T from 'three'
import {arrowRest,arrowFollow,type Arrow,type ArrowBody,type ArrowMode} from '../../server/shared/arrow.mjs'

// 욘두 화살: a long, thin, dark gunmetal arrow with red light segments near the tip and down its
// middle. It floats over its owner's shoulder and, when sent, streaks after its target leaving a
// thin smoky trail (faintly red right behind the arrow). Positions come from the server
// (shared/arrow.mjs moves it there); here they are smoothed, extrapolated by velocity and dressed.
// Your own resting arrow follows your locally predicted duck so it never lags behind you.
const smokeLife = 750          // ms a trail puff lives
const maxPoints = 48
const gap = .18                // metres between trail points
type Puff = {p: T.Vector3; t: number}
type Shown = {rig: T.Group; body: T.Group; trail: T.Mesh; buffer: T.BufferAttribute; colors: T.BufferAttribute; puffs: Puff[]; pos: T.Vector3; vel: T.Vector3; spin: number; target: string; mode: ArrowMode; sim: ArrowBody | null; seen: number}

// Two crossed ribbons along the trail (so it reads from any angle): 4 vertices per point.
function trailIndex() {
 const index: number[] = []
 for (let i = 0; i < maxPoints - 1; i++) for (let r = 0; r < 2; r++) {
  const a = i * 4 + r * 2, b = a + 4
  index.push(a, a + 1, b, a + 1, b + 1, b)
 }
 return index
}

export class ArrowFx {
 private readonly shown = new Map<string, Shown>()
 private readonly shaft = new T.CylinderGeometry(.016, .018, 1, 8)
 private readonly tip = new T.ConeGeometry(.03, .22, 8)
 private readonly collar = new T.CylinderGeometry(.026, .022, .05, 8)
 private readonly band = new T.CylinderGeometry(.0195, .0195, 1, 8)
 private readonly halo = new T.CylinderGeometry(.03, .03, 1, 10, 1, true)
 private readonly nock = new T.BoxGeometry(.034, .07, .034)
 private readonly index = trailIndex()
 private readonly metal = new T.MeshStandardMaterial({color: 0x2b2d31, metalness: .9, roughness: .32})
 private readonly steel = new T.MeshStandardMaterial({color: 0x4a4e55, metalness: 1, roughness: .18})
 private readonly light = new T.MeshBasicMaterial({color: 0xff2a1f})
 private readonly glow = new T.MeshBasicMaterial({color: 0xff1a10, transparent: true, opacity: .22, blending: T.AdditiveBlending, depthWrite: false})
 private readonly smoke = new T.MeshBasicMaterial({vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide})
 private readonly look = new T.Vector3()
 private readonly goal = new T.Vector3()
 private readonly along = new T.Vector3()
 private readonly sideA = new T.Vector3()
 private readonly sideB = new T.Vector3()
 private readonly up = new T.Vector3(0, 1, 0)
 private readonly turn = new T.Quaternion()
 private version = -1
 private received = 0
 private last = 0
 // Your own duck's velocity (smoothed), for your arrow riding along beside you.
 private readonly ownLast = new T.Vector3()
 private readonly ownVel = new T.Vector3()
 private ownSeen = false
 constructor(private readonly scene: T.Scene, private readonly onLaunch: (at: T.Vector3) => void) {}

 private make(): Shown {
  const rig = new T.Group(), body = new T.Group()
  // Built along +y (point at the top), then turned to face where it flies.
  const add = (geometry: T.BufferGeometry, material: T.Material, y: number, length = 1) => {
   const mesh = new T.Mesh(geometry, material); mesh.position.y = y; mesh.scale.y = length; body.add(mesh); return mesh
  }
  add(this.shaft, this.metal, 0)
  add(this.tip, this.steel, .61)
  add(this.collar, this.steel, .5)
  add(this.nock, this.metal, -.52)
  // Red lights: three short bands just behind the tip, and a segmented strip down the middle.
  for (const y of [.42, .35, .28]) add(this.band, this.light, y, .035)
  for (const y of [.02, -.07, -.16, -.25]) add(this.band, this.light, y, .055)
  add(this.halo, this.glow, .35, .2)
  add(this.halo, this.glow, -.115, .36)
  rig.add(body); body.scale.setScalar(1.15)
  rig.quaternion.setFromUnitVectors(this.up, new T.Vector3(0, .3, 1).normalize())
  const geometry = new T.BufferGeometry()
  const buffer = new T.BufferAttribute(new Float32Array(maxPoints * 4 * 3), 3)
  const colors = new T.BufferAttribute(new Float32Array(maxPoints * 4 * 4), 4)
  buffer.setUsage(T.DynamicDrawUsage); colors.setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position', buffer); geometry.setAttribute('color', colors); geometry.setIndex(this.index)
  geometry.setDrawRange(0, 0)
  const trail = new T.Mesh(geometry, this.smoke)
  trail.frustumCulled = false
  this.scene.add(rig, trail)
  return {rig, body, trail, buffer, colors, puffs: [], pos: new T.Vector3(), vel: new T.Vector3(), spin: 0, target: '', mode: 'rest', sim: null, seen: 0}
 }

 // The smoke ribbon: thin and faintly red behind the arrow, spreading paler and fading as it ages.
 private drawTrail(fx: Shown, now: number) {
  const {puffs, buffer, colors} = fx
  while (puffs.length && now - puffs[puffs.length - 1].t > smokeLife) puffs.pop()
  const n = puffs.length
  for (let i = 0; i < n; i++) {
   const p = puffs[i].p, age = Math.min(1, (now - puffs[i].t) / smokeLife)
   this.along.copy(puffs[Math.max(0, i - 1)].p).sub(puffs[Math.min(n - 1, i + 1)].p)
   if (this.along.lengthSq() < 1e-8) this.along.set(0, 0, 1)
   this.along.normalize()
   this.sideA.crossVectors(this.along, this.up)
   if (this.sideA.lengthSq() < 1e-6) this.sideA.set(1, 0, 0)
   this.sideA.normalize(); this.sideB.crossVectors(this.along, this.sideA).normalize()
   const head = i / Math.max(1, n - 1)
   const width = .012 + age * .1 + head * .02
   const fade = (1 - age) * (1 - age) * Math.min(1, i / 2 + .3) * .68
   const red = Math.max(0, 1 - age * 3.5)
   const r = .6 + .4 * red, g = .6 - .4 * red, b = .63 - .43 * red
   for (let k = 0; k < 4; k++) {
    const side = k < 2 ? this.sideA : this.sideB, sign = k % 2 ? -1 : 1
    buffer.setXYZ(i * 4 + k, p.x + side.x * width * sign, p.y + side.y * width * sign, p.z + side.z * width * sign)
    colors.setXYZW(i * 4 + k, r, g, b, fade)
   }
  }
  buffer.needsUpdate = true; colors.needsUpdate = true
  fx.trail.geometry.setDrawRange(0, Math.max(0, n - 1) * 12)
 }

 // own: your player id, with your predicted position and facing for your own resting arrow.
 update(arrows: readonly Arrow[], now: number, version: number, own: string, ownPos: T.Vector3, ownYaw: number) {
  if (this.version !== version) {this.version = version; this.received = now}
  const dt = Math.min(.1, Math.max(0, (now - this.last) / 1000)); this.last = now
  const ahead = Math.min(.15, (now - this.received) / 1000)
  if (dt > 0) {
   if (this.ownSeen && ownPos.distanceTo(this.ownLast) < 15) {
    this.goal.copy(ownPos).sub(this.ownLast).multiplyScalar(1 / dt)
    this.ownVel.lerp(this.goal, 1 - Math.exp(-12 * dt))
   } else this.ownVel.set(0, 0, 0)
   this.ownLast.copy(ownPos); this.ownSeen = true
  }
  for (const a of arrows) {
   let fx = this.shown.get(a.id), fresh = false
   if (!fx) {fx = this.make(); this.shown.set(a.id, fx); fx.pos.set(a.x, a.y, a.z); fresh = true}
   fx.seen = now
   const mode = a.mode ?? (a.target ? 'chase' : 'rest')
   if (!fresh && (a.target && a.target !== fx.target || mode === 'steer' && fx.mode !== 'steer')) this.onLaunch(fx.pos)
   fx.target = a.target; fx.mode = mode
   if (a.id === own && mode === 'rest') {
    // Riding along beside you: the same rule the server uses, run on your predicted duck, so it
    // falls behind when you floor it and swooshes back up — smoothly, without network lag.
    const rest = arrowRest(ownPos.x, ownPos.y, ownPos.z, ownYaw, now)
    if (!fx.sim) fx.sim = {x: fx.pos.x, y: fx.pos.y, z: fx.pos.z, vx: fx.vel.x, vy: fx.vel.y, vz: fx.vel.z}
    if (Math.hypot(rest.x - fx.sim.x, rest.z - fx.sim.z) > 600) Object.assign(fx.sim, rest, {vx: 0, vy: 0, vz: 0, boost: 0})
    if (dt > 0) arrowFollow(fx.sim, rest.x, rest.y, rest.z, this.ownVel.x, this.ownVel.y, this.ownVel.z, dt)
    this.goal.set(fx.sim.x, fx.sim.y, fx.sim.z)
   } else {
    fx.sim = null
    this.goal.set(a.x + a.vx * ahead, a.y + a.vy * ahead, a.z + a.vz * ahead)
   }
   const before = this.look.copy(fx.pos)
   if (fx.sim) fx.pos.copy(this.goal); else fx.pos.lerp(this.goal, 1 - Math.exp(-16 * dt))
   if (dt > 0) fx.vel.lerp(before.sub(fx.pos).multiplyScalar(-1 / dt), 1 - Math.exp(-10 * dt))
   const speed = fx.vel.length()
   fx.rig.position.copy(fx.pos)
   // Point along the flight; when hovering, point the way its owner faces, tipped slightly up.
   // (Someone else's resting arrow keeps the heading it came home on, levelled out a little.)
   if (speed > 2.5) this.look.copy(fx.vel).normalize()
   else if (a.id === own) this.look.set(Math.sin(ownYaw), .3, Math.cos(ownYaw)).normalize()
   else {this.look.copy(this.up).applyQuaternion(fx.rig.quaternion); this.look.y = .3; this.look.normalize()}
   this.turn.setFromUnitVectors(this.up, this.look)
   fx.rig.quaternion.slerp(this.turn, 1 - Math.exp(-(speed > 2.5 ? 18 : 8) * dt))
   // A slow roll round its own axis (the red lights glint as it turns).
   fx.spin += dt * (speed > 6 ? 9 : 1.5); fx.body.rotation.y = fx.spin
   // Smoke: a new puff every few centimetres of flight, left at the arrow's tail.
   const tail = this.along.copy(this.look).multiplyScalar(-.5).add(fx.pos)
   if (speed > 4 && (!fx.puffs.length || fx.puffs[0].p.distanceTo(tail) > gap)) {
    fx.puffs.unshift({p: tail.clone(), t: now})
    if (fx.puffs.length > maxPoints) fx.puffs.length = maxPoints
   }
   this.drawTrail(fx, now)
  }
  for (const [id, fx] of this.shown) if (fx.seen !== now) {this.scene.remove(fx.rig, fx.trail); fx.trail.geometry.dispose(); this.shown.delete(id)}
 }
}
