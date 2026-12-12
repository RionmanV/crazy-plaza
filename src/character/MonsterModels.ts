import * as T from 'three'
import type {PlayerSnapshot} from '../net/Network'
import {NpcAvatar} from './NpcModels'

// 몬스터 빌딩's monsters (server/shared/dungeon.mjs). They stand in for a Player avatar like the
// other NPC models: animate() bobs and walks them, strike() is their attack, hit() a flinch,
// and `down` (knocked out) sinks them until they come back.

// 이끼 슬라임 (2층): a squishy see-through green blob with moss on top and two dark eyes. It
// hops along, squashes on landing, lunges forward to hit and melts into a puddle when beaten.
export class SlimeModel extends NpcAvatar {
 private readonly body = new T.Group()
 private readonly blob: T.Mesh
 private readonly eyes: T.MeshStandardMaterial
 private time = Math.random() * 10
 private swing = -1
 private hitFlash = 0
 private down = 0
 private angry = false
 constructor() {
  super()
  this.root.add(this.body)
  const jelly = this.paint(0x6fcf6a, {transparent: true, opacity: .78, roughness: .25, flatShading: false, emissive: 0x16401a, emissiveIntensity: .35})
  this.blob = this.mesh(new T.SphereGeometry(.5, 24, 16), jelly, this.body, 0, .42, 0)
  this.blob.scale.set(1.05, .85, 1.05)
  const core = this.mesh(new T.SphereGeometry(.2, 14, 10), this.paint(0x3f9a45, {flatShading: false}), this.body, 0, .36, -.05)
  core.castShadow = false
  const moss = this.paint(0x47703a)
  for (const [x, z, s] of [[0, 0, .2], [.18, -.12, .13], [-.16, -.08, .14], [.05, .17, .11]] as const) {
   const tuft = this.mesh(new T.IcosahedronGeometry(s, 0), moss, this.body, x, .82 - Math.hypot(x, z) * .5, z)
   tuft.scale.y = .55
  }
  this.eyes = this.paint(0x1d2a1c, {flatShading: false, emissive: 0x000000})
  for (const side of [-1, 1]) {
   const eye = this.mesh(new T.SphereGeometry(.075, 12, 8), this.eyes, this.body, side * .17, .5, .43)
   eye.scale.set(1, 1.35, .6)
  }
 }
 show(s: PlayerSnapshot) {
  const angry = !!s.angry
  if (angry === this.angry) return
  this.angry = angry
  this.eyes.emissive.set(angry ? 0xd02020 : 0x000000)
  this.eyes.emissiveIntensity = angry ? 1.4 : 0
 }
 strike() {this.swing = 0}
 hit() {this.hitFlash = .3}
 animate(dt: number, moving: boolean, run = false, down = false) {
  this.time += dt
  this.down += ((down ? 1 : 0) - this.down) * (1 - Math.exp(-6 * dt))
  // Hopping while it moves (faster when after someone), a slow wobble at rest.
  const rate = moving ? (run ? 9 : 6) : 2.2, phase = this.time * rate
  const hop = moving ? Math.abs(Math.sin(phase)) * .28 : 0
  const squash = moving ? 1 - Math.max(0, Math.cos(phase * 2)) * .14 : 1 + Math.sin(phase) * .04
  let lunge = 0, stretch = 1
  if (this.swing >= 0) {
   this.swing += dt
   const t = this.swing
   lunge = t < .18 ? -.15 * t / .18 : t < .3 ? -.15 + 1.1 * (t - .18) / .12 : Math.max(0, .95 - (t - .3) * 3)
   stretch = t > .18 && t < .45 ? 1.18 : 1
   if (t > .65) this.swing = -1
  }
  const flat = 1 - this.down * .8
  this.body.position.set(this.hitFlash > 0 ? Math.sin(this.time * 60) * this.hitFlash * .15 : 0, hop * flat, lunge * .5)
  this.body.scale.set((2 - squash) * (1 + this.down * .6), squash * flat, (2 - squash) * stretch * (1 + this.down * .6))
  this.hitFlash = Math.max(0, this.hitFlash - dt)
 }
}

// 돌 골렘 (3층): a hulking stone giant with mossy shoulders, a small head with two glowing eyes and
// heavy fists. It stomps along swinging its arms, raises both fists and slams them down to hit,
// and tumbles into a heap of stone when beaten.
export class GolemModel extends NpcAvatar {
 private readonly body = new T.Group()
 private readonly leftArm = new T.Group()
 private readonly rightArm = new T.Group()
 private readonly legs: T.Group[] = []
 private readonly eyes: T.MeshStandardMaterial
 private time = Math.random() * 10
 private swing = -1
 private hitFlash = 0
 private down = 0
 private angry = false
 constructor() {
  super()
  const stone = this.paint(0x8a8580), dark = this.paint(0x6a6560), moss = this.paint(0x55783f)
  this.root.add(this.body)
  for (const side of [-1, 1]) {
   const leg = new T.Group(); leg.position.set(side * .3, .78, 0); this.body.add(leg); this.legs.push(leg)
   this.mesh(new T.BoxGeometry(.36, .62, .4), dark, leg, 0, -.36, 0)
   this.mesh(new T.BoxGeometry(.42, .2, .52), stone, leg, 0, -.68, .05)
  }
  this.mesh(new T.BoxGeometry(1.05, .5, .7), dark, this.body, 0, .98, 0)
  const chest = this.mesh(new T.BoxGeometry(1.35, .85, .85), stone, this.body, 0, 1.6, 0); chest.rotation.y = .04
  this.mesh(new T.BoxGeometry(.5, .3, .1), dark, this.body, 0, 1.55, .44)
  for (const side of [-1, 1]) {
   const pad = this.mesh(new T.BoxGeometry(.55, .22, .75), moss, this.body, side * .58, 2.07, 0); pad.rotation.z = side * -.12
  }
  const head = this.mesh(new T.BoxGeometry(.52, .44, .5), stone, this.body, 0, 2.25, .12)
  head.rotation.x = .08
  this.eyes = this.paint(0xffc45a, {emissive: 0xffa630, emissiveIntensity: 1.2, flatShading: false})
  for (const side of [-1, 1]) this.mesh(new T.BoxGeometry(.1, .06, .04), this.eyes, this.body, side * .12, 2.28, .38)
  this.mesh(new T.BoxGeometry(.56, .1, .12), dark, this.body, 0, 2.38, .36)
  for (const [arm, side] of [[this.leftArm, -1], [this.rightArm, 1]] as const) {
   arm.position.set(side * .86, 1.88, 0); this.body.add(arm)
   this.mesh(new T.BoxGeometry(.38, .7, .42), stone, arm, 0, -.32, 0)
   this.mesh(new T.BoxGeometry(.34, .5, .38), dark, arm, 0, -.86, .02)
   this.mesh(new T.BoxGeometry(.5, .42, .5), stone, arm, 0, -1.24, .04)
  }
 }
 show(s: PlayerSnapshot) {
  const angry = !!s.angry
  if (angry === this.angry) return
  this.angry = angry
  this.eyes.color.set(angry ? 0xff5040 : 0xffc45a)
  this.eyes.emissive.set(angry ? 0xff2a1a : 0xffa630)
 }
 strike() {this.swing = 0}
 hit() {this.hitFlash = .3}
 animate(dt: number, moving: boolean, run = false, down = false) {
  this.time += dt
  this.down += ((down ? 1 : 0) - this.down) * (1 - Math.exp(-5 * dt))
  const rate = moving ? (run ? 6 : 4) : 0, phase = this.time * rate
  const step = moving ? Math.sin(phase) * .45 : 0
  this.legs[0].rotation.x = step; this.legs[1].rotation.x = -step
  // A heavy sway from side to side while it stomps, a slow breath at rest.
  this.body.rotation.z = moving ? Math.sin(phase) * .05 : 0
  this.body.position.y = moving ? Math.abs(Math.cos(phase)) * .05 : Math.sin(this.time * 1.5) * .015
  let raise = 0
  if (this.swing >= 0) {
   this.swing += dt
   const t = this.swing
   // Both fists up (0.4 s), slammed down (0.12 s), held low, back up.
   raise = t < .4 ? -2.8 * t / .4 : t < .52 ? -2.8 + 3.3 * (t - .4) / .12 : t < .8 ? .5 : .5 * Math.max(0, 1 - (t - .8) / .3)
   if (t > 1.1) this.swing = -1
  }
  const sway = moving ? -step * .8 : Math.sin(this.time * 1.5) * .04
  this.leftArm.rotation.x = this.swing >= 0 ? raise : sway + (this.angry ? -.5 : 0)
  this.rightArm.rotation.x = this.swing >= 0 ? raise : -sway + (this.angry ? -.5 : 0)
  // Beaten: it tips forward into a heap.
  this.body.rotation.x = this.down * 1.35
  this.body.position.y -= this.down * .55
  this.body.position.x = this.hitFlash > 0 ? Math.sin(this.time * 55) * this.hitFlash * .12 : 0
  this.hitFlash = Math.max(0, this.hitFlash - dt)
 }
}
