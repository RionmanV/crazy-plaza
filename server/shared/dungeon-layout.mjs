// The keep's floor plan in its own frame (dungeon.mjs places it; buildings.mjs builds it).
// Stone pillars (half size), the same on every floor.
export const dungeonPillars = [-6, 5, 15].flatMap(x => [-8, 1, 9].map(z => ({x, z, r: .55})))
// The keeper's counter on the ground floor.
export const keeperDesk = {x: -10, z: -4.6, w: 1.6, d: .45, top: 1.1}
