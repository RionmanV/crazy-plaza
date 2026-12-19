// 욘두 화살 on the server: one arrow per duck holding the 'arrow' tool (rules in shared/arrow.mjs).
import {arrowDamage,arrowCooldown,arrowRange,arrowChase,arrowHitRadius,arrowRest,arrowStep,arrowFollow,arrowSettle,segmentDistance} from '../shared/arrow.mjs'
import {groundAt} from '../shared/world.mjs'

const chest = .8
const steerLinger = 3000   // after letting go it still flies on to the last point for up to this long

export function createArrows(players, strike, guarded=()=>false) {
 const arrows = new Map()   // owner player -> arrow
 // Never through the ground: skim along it instead.
 const floor = a => {
  const low = groundAt(a.x, a.z, a.y) + .45
  if (a.y < low) {a.y = low; if (a.vy < 0) a.vy = 0}
 }
 const alive = p => players.get(p.token) === p && !p.respawnAt
 // Right-click on a duck: chase it (not during the cooldown).
 function aim(owner, targetId, time) {
  const arrow = arrows.get(owner)
  if (!arrow || owner.arrowReady > time) return
  const target = typeof targetId === 'string' && targetId
   ? [...players.values()].find(p => p.id === targetId && p !== owner && alive(p) && Math.hypot(p.x - owner.x, p.z - owner.z) <= arrowRange)
   : null
  if (target) {
   owner.shieldUntil=0
   // A fresh launch from the shoulder gets a little kick towards the target.
   if (!arrow.target && Math.hypot(arrow.vx, arrow.vz) < 4) {
    const dx = target.x - arrow.x, dz = target.z - arrow.z, d = Math.hypot(dx, dz) || 1
    arrow.vx = dx / d * 9; arrow.vz = dz / d * 9; arrow.vy = 2.5
   }
   arrow.target = target; arrow.until = time + arrowChase; arrow.steer = null
  } else if (arrow.target) {arrow.target = null; arrow.homing = true}
 }
 // Right-click held on empty ground: fly it to that point and keep steering it (harmless, any time).
 function steer(owner, point, time) {
  const arrow = arrows.get(owner)
  if (!arrow || !alive(owner) || !Array.isArray(point) || point.length !== 3 || !point.every(Number.isFinite)) return
  let [x, y, z] = point
  const dx = x - owner.x, dz = z - owner.z, d = Math.hypot(dx, dz)
  if (d > arrowRange) {x = owner.x + dx / d * arrowRange; z = owner.z + dz / d * arrowRange}
  y = Math.max(owner.y - 20, Math.min(owner.y + 30, y))
  if (!arrow.steer) {
   arrow.hover = false
   if (Math.hypot(arrow.vx, arrow.vz) < 4) {
    const ex = x - arrow.x, ez = z - arrow.z, e = Math.hypot(ex, ez) || 1
    arrow.vx = ex / e * 9; arrow.vz = ez / e * 9; arrow.vy = 2
   }
  }
  arrow.target = null; arrow.homing = false; arrow.coast = 0
  arrow.steer = {x, y, z, held: true, since: time}
 }
 // The right button came up: it flies on to the last point, then comes home.
 function release(owner, time) {
  const s = arrows.get(owner)?.steer
  if (s?.held) {s.held = false; s.since = time}
 }
 function tick(time, dt) {
  for (const p of players.values()) {
   if (p.tool !== 'arrow' || arrows.has(p)) continue
   const rest = arrowRest(p.x, p.y, p.z, p.yaw, time)
   arrows.set(p, {...rest, vx: 0, vy: 0, vz: 0, target: null, until: 0, homing: false, coast: 0, steer: null, hover: false,
    ox: p.x, oy: p.y, oz: p.z, ovx: 0, ovy: 0, ovz: 0})
  }
  for (const [owner, arrow] of arrows) {
   if (players.get(owner.token) !== owner || owner.tool !== 'arrow') {arrows.delete(owner); continue}
   // The owner's velocity (smoothed), for riding along at their speed.
   if (dt > 0) {
    const k = 1 - Math.exp(-12 * dt), jump = Math.hypot(owner.x - arrow.ox, owner.z - arrow.oz) > 15
    if (!jump) {
     arrow.ovx += ((owner.x - arrow.ox) / dt - arrow.ovx) * k
     arrow.ovy += ((owner.y - arrow.oy) / dt - arrow.ovy) * k
     arrow.ovz += ((owner.z - arrow.oz) / dt - arrow.ovz) * k
    }
    arrow.ox = owner.x; arrow.oy = owner.y; arrow.oz = owner.z
   }
   const target = arrow.target
   if (target && (!alive(target) || guarded(target,owner) || time > arrow.until || !alive(owner))) {arrow.target = null; arrow.homing = true}
   const s = arrow.steer
   if (s) {
    const d = Math.hypot(s.x - arrow.x, s.y - arrow.y, s.z - arrow.z)
    if (!alive(owner) || !s.held && (d < 1.8 || time - s.since > steerLinger)) {arrow.steer = null; arrow.homing = true}
    else {
     if (arrow.hover && d > 5) arrow.hover = false
     if (arrow.hover) arrowSettle(arrow, s.x, s.y, s.z, dt)
     else if (arrowStep(arrow, s.x, s.y, s.z, dt, true) < 2) arrow.hover = true
     floor(arrow)
     continue
    }
   }
   if (!arrow.target) {
    // Straight on for a moment after piercing, then curving home like it went out (turn-limited),
    // and from close by riding along beside its owner.
    if (arrow.coast > time) {arrow.x += arrow.vx * dt; arrow.y += arrow.vy * dt; arrow.z += arrow.vz * dt; floor(arrow); continue}
    const rest = arrowRest(owner.x, owner.y, owner.z, owner.yaw, time)
    // (Its owner gone far off meanwhile — a teleport, a fast ride: it chases them down instead.)
    const far = Math.hypot(rest.x - arrow.x, rest.y - arrow.y, rest.z - arrow.z)
    if (arrow.homing && far <= 25 && arrowStep(arrow, rest.x, rest.y + .6, rest.z, dt, true) > 2.2) {floor(arrow); continue}
    arrow.homing = false
    // Across the whole map (a respawn): just appear at the shoulder.
    if (far > 600) Object.assign(arrow, rest, {vx: 0, vy: 0, vz: 0, boost: 0})
    arrowFollow(arrow, rest.x, rest.y, rest.z, arrow.ovx, arrow.ovy, arrow.ovz, dt)
    continue
   }
   const {x, y, z} = arrow, ty = target.y + chest
   arrowStep(arrow, target.x, ty, target.z, dt)
   floor(arrow)
   // A dodging duck lets it fly straight through (then it loops back round).
   if (target.dodgeEnd > time || segmentDistance(x, y, z, arrow.x, arrow.y, arrow.z, target.x, ty, target.z) > arrowHitRadius) continue
   if(guarded(target,owner))continue
   strike(owner, target, arrowDamage, time, 'arrow')
   const speed = Math.hypot(arrow.vx, arrow.vz) || 1
   target.knockX = arrow.vx / speed * 9; target.knockZ = arrow.vz / speed * 9
   owner.arrowReady = time + arrowCooldown
   // It goes clean through (쓰윽): keeps its speed and line for a moment, then swings home.
   arrow.vy = Math.max(arrow.vy * .3, 1.5)
   arrow.target = null; arrow.homing = true; arrow.coast = time + 220
  }
 }
 const mode = (a, time) => a.target ? 'chase' : a.steer ? 'steer' : a.homing || a.coast > time ? 'home' : 'rest'
 function snapshot(time) {
  return [...arrows].map(([owner, a]) => ({id: owner.id, x: a.x, y: a.y, z: a.z, vx: a.vx, vy: a.vy, vz: a.vz, target: a.target?.id ?? '', mode: mode(a, time)}))
 }
 return {aim, steer, release, tick, snapshot}
}
