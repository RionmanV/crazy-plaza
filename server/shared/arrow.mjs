// 욘두 화살 (tool 'arrow'): a red arrow that floats beside its owner while the tool is held.
// Right-click a duck and it whistles off after them along a curving homing path. If the target
// dodges it overshoots, slows as it swings round, and comes back for another pass. A hit does
// arrowDamage and starts the cooldown; the arrow pierces clean through, carries on a moment and
// swings back home in a flat U-turn. Right-clicking again before
// it hits sends it after the new duck from where it is now, or (on empty ground) calls it home.
// The server (server/game/arrows.mjs) moves the arrow; the client draws it and its trail.
export const arrowDamage = 40
export const arrowCooldown = 15000
export const arrowRange = 40          // how far from the owner a target may be when chosen
export const arrowChase = 9000        // gives up and comes home after this long
export const arrowHitRadius = .62
const fast = 24, slow = 8, turnFast = 4.2, turnSlow = 9.5

// Where the arrow hovers: over the owner's right shoulder, slightly behind, bobbing gently.
export function arrowRest(x, y, z, yaw, time) {
 const fx = Math.sin(yaw), fz = Math.cos(yaw)
 return {
  x: x - fz * .85 - fx * .3,
  y: y + 1.55 + Math.sin(time / 420) * .12,
  z: z + fx * .85 - fz * .3
 }
}

// One homing step towards (tx, ty, tz). The arrow turns at a limited rate, so a target that
// sidesteps makes it loop round; while it points well away from the target it brakes and turns
// sharper, then speeds up again on the way back in. Returns the distance before the step.
// home: flying back to its owner after piercing, a wide smooth swing at a steady clip.
export function arrowStep(a, tx, ty, tz, dt, home = false) {
 const dx = tx - a.x, dy = ty - a.y, dz = tz - a.z, d = Math.hypot(dx, dy, dz) || 1e-6
 let speed = Math.hypot(a.vx, a.vy, a.vz)
 let ux = dx / d, uy = dy / d, uz = dz / d
 if (speed > .01) {ux = a.vx / speed; uy = a.vy / speed; uz = a.vz / speed}
 const cos = Math.max(-1, Math.min(1, (ux * dx + uy * dy + uz * dz) / d))
 const away = cos < .55
 const want = home ? (away ? 13 : 20) + Math.max(0, d - 8) * .8 : away ? slow : fast
 speed += (want - speed) * (1 - Math.exp(-(away ? 4 : 2.2) * dt))
 const rate = home ? (away ? 4.6 : 6) : away ? turnSlow : turnFast
 // Rotate the heading towards the target by at most rate*dt (a real rotation, so even a full
 // reversal swings round smoothly). Flying home it U-turns flat, sideways, rather than looping up.
 const angle = Math.acos(cos), step = Math.min(angle, rate * dt)
 let kx = uy * dz - uz * dy, ky = uz * dx - ux * dz, kz = ux * dy - uy * dx
 let kl = Math.hypot(kx, ky, kz)
 if (home && away) {kx = 0; kz = 0; ky = ky < 0 ? -1 : 1; kl = 1}
 else if (kl < 1e-6 * d) {kx = 0; ky = 1; kz = 0; kl = 1}
 kx /= kl; ky /= kl; kz /= kl
 const c = Math.cos(step), s = Math.sin(step), dot = kx * ux + ky * uy + kz * uz
 const nx = ux * c + (ky * uz - kz * uy) * s + kx * dot * (1 - c)
 const ny = uy * c + (kz * ux - kx * uz) * s + ky * dot * (1 - c)
 const nz = uz * c + (kx * uy - ky * ux) * s + kz * dot * (1 - c)
 const length = Math.hypot(nx, ny, nz) || 1
 a.vx = nx / length * speed; a.vy = ny / length * speed; a.vz = nz / length * speed
 a.x += a.vx * dt; a.y += a.vy * dt; a.z += a.vz * dt
 return d
}

// Flying home or hovering: glide to the rest point, quick from afar and settling softly.
export function arrowSettle(a, rx, ry, rz, dt) {
 const dx = rx - a.x, dy = ry - a.y, dz = rz - a.z, d = Math.hypot(dx, dy, dz)
 const want = Math.min(26, d * 5), k = 1 - Math.exp(-7 * dt)
 const s = d > 1e-4 ? want / d : 0
 a.vx += (dx * s - a.vx) * k; a.vy += (dy * s - a.vy) * k; a.vz += (dz * s - a.vz) * k
 a.x += a.vx * dt; a.y += a.vy * dt; a.z += a.vz * dt
}

// Riding along beside its owner (ov = owner's velocity). At walking pace it keeps right up, but it
// can only pick up speed so fast: when the owner floors it (a motorbike pulling away) it falls
// behind, then — once the owner stops accelerating — it pours on speed and swooshes back alongside.
// Slowing down is never limited, so a hard stop brings it to a stop with the owner, not flying on.
// Left far behind (a teleport, a long ride) it keeps gaining speed the longer it chases (a.boost),
// so it is soon back however far it has to come.
export function arrowFollow(a, rx, ry, rz, ovx, ovy, ovz, dt) {
 const gx = rx - a.x, gy = ry - a.y, gz = rz - a.z, gap = Math.hypot(gx, gy, gz)
 let boost = a.boost ?? 0
 boost = gap > 4 ? boost + (12 + gap * .8) * dt : boost * Math.exp(-3 * dt)
 a.boost = boost
 const pull = gap > 1e-4 ? Math.min(5 * gap, 22 + boost) / gap : 0
 const dx = ovx + gx * pull - a.vx, dy = ovy + gy * pull - a.vy, dz = ovz + gz * pull - a.vz
 const m = Math.hypot(dx, dy, dz)
 if (m > 1e-5) {
  const slowing = dx * a.vx + dy * a.vy + dz * a.vz < 0
  const fast = Math.min(1, Math.max(0, (Math.hypot(ovx, ovz) - 6) / 6))
  const limit = (35 + 6 * gap) * (1 - fast) + (5 + 2 * gap) * fast + boost * 3
  const change = slowing ? m * (1 - Math.exp(-30 * dt)) : Math.min(m * (1 - Math.exp(-12 * dt)), limit * dt)
  a.vx += dx / m * change; a.vy += dy / m * change; a.vz += dz / m * change
 }
 a.x += a.vx * dt; a.y += a.vy * dt; a.z += a.vz * dt
}

// Closest distance from point p to the segment a→b (all {x, y, z}).
export function segmentDistance(ax, ay, az, bx, by, bz, px, py, pz) {
 const vx = bx - ax, vy = by - ay, vz = bz - az, l = vx * vx + vy * vy + vz * vz
 const t = l > 0 ? Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy + (pz - az) * vz) / l)) : 0
 return Math.hypot(ax + vx * t - px, ay + vy * t - py, az + vz * t - pz)
}
