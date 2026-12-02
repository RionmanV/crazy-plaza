// Seeded random numbers made only of integer maths, so the server (Node) and every browser
// generate exactly the same map from the same seed.
export function random(seed) {
 let a = seed >>> 0
 return () => {
  a = a + 0x6D2B79F5 | 0
  let t = Math.imul(a ^ a >>> 15, 1 | a)
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
  return ((t ^ t >>> 14) >>> 0) / 4294967296
 }
}
// One value for a whole-number key (the same key always gives the same value).
export const hashOf = key => random(Math.imul(key | 0, 2654435761) ^ 0x9e3779b9)()
