// A round region whose edge wobbles gently (a forest, a town), so the world is made of round
// areas joined by roads: [k, amplitude, phase] waves are added to the base radius around it.
export function blobRadius(b, a) {
 let r = b.r
 for (const [k, amp, phase] of b.waves) r += amp * Math.sin(k * a + phase)
 return r
}
// How far (x,z) is inside the edge (negative outside).
export const blobDepth = (b, x, z) => blobRadius(b, Math.atan2(z - b.z, x - b.x)) - Math.hypot(x - b.x, z - b.z)
export const inBlob = (b, x, z, margin = 0) => blobDepth(b, x, z) > -margin
// The edge as [x, z] points (grow pushes it outwards).
export function blobOutline(b, n = 120, grow = 0) {
 return Array.from({length: n}, (_, i) => {
  const a = i / n * Math.PI * 2, r = blobRadius(b, a) + grow
  return [b.x + Math.cos(a) * r, b.z + Math.sin(a) * r]
 })
}
