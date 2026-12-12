// How many decorative point lights may be on. Every visible point light is worked out for every
// pixel of every lit surface, even at intensity 0, which is what makes laptops with built-in
// graphics stutter. So lights that are dark are hidden, and the low quality steps (main.ts)
// turn the street lamps and the tree glow down further.
// points/spots: how many point and spot lights every picture has (SteadyLights.ts): the same
// number always, so shaders are never rebuilt while playing.
export const lightBudget={lamps:8,tree:true,points:12,spots:2}
