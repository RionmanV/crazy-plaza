// 코코아 할머니: a warmly dressed grandma by the path next to the Christmas tree. Talk to her (E)
// and she offers a cup of cocoa; take it and you hold the mug (weapon and tool put away, like a
// 마시멜로). Left-click sips it (+30 health, two sips and the cup is empty); E drops it.
// She is tough (200 health, heals 30 a second) and, knocked away, walks back to her spot.
import {fixedNpcAt} from './map-layout.mjs'
export const grandma = {...fixedNpcAt('grandma'), yaw: .62, name: '코코아 할머니', reach: 2.6, regen: 30}
export const cocoaSips = 2
export const cocoaHeal = 30
export const sipEvery = 1300         // ms between sips (one whole raise, drink and lower)
// The toss when a held cup or marshmallow is dropped with E (seconds): it leaves the hand at
// throwRelease and lands throwFlight later.
export const throwRelease = .24, throwLength = .6, throwFlight = .5
// A dropped 마시멜로 or cocoa cup lies on the ground, blinks for the last dropBlink ms, then is gone.
export const dropLife = 6000
export const dropBlink = 2000
// With something in hand, E still lights a campfire, sits down or opens a door when one of those
// is right there (you toast from the benches); anywhere else E drops what you hold.
export const keepsHeld = kind => kind === 'campfire' || kind === 'seat' || kind === 'door' || kind === 'npc' || kind === 'swingPush'
