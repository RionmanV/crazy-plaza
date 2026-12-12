import {duckHomes,shopYaw} from './botshop.mjs'
// AI 오리: a robot-looking duck that follows its owner and does what the owner asks in the chat.
// The duck moves through the same commands a player sends (walk, run, jump, roll, attack,
// weapons, tools, 감정표현, E, F, driving), so it can do anything a player can. What to do and
// what to say comes from Claude Haiku, asked only when the owner talks to it in the chat ("오리야 …") —
// and never more than `hourUsd` worth of tokens in any hour (then it rests and just follows).
// A bot like the 비서봇: it waits in the 봇 SHOP's glass case (shared/botshop.mjs), and E by it takes it along
// (for now only admin accounts may), E again sends it back. Nothing to buy or own.
export const aiDuck = {
 homes: duckHomes,        // where the free ducks wait (in the 봇 SHOP, beside the 비서봇)
 homeYaw: shopYaw,
 reach: 2.8,              // E this close to a duck
 leaveAfter: 60000,       // ms the owner may be away (offline) before the duck goes home
 name: 'AI 오리',          // until the owner gives it another name
 model: 'claude-haiku-5-5',
 hourUsd: .10,            // most one duck may spend in any 60 minutes
 inUsd: .10 / 1e6,        // Haiku 5.5: $ per input token (prompts up to 100K tokens)
 outUsd: .50 / 1e6,       // … and per output token
 maxTokens: 400,          // the longest answer (a line to say and a few actions)
 gapMs: 1200,             // at least this long between two questions to Haiku
 listenMs: 25000,         // after it answered, the owner's next lines are for it too (no name needed)
 history: 6,              // remembered lines (owner and duck) sent along each time
 maxSay: 120,             // characters it may say at once
 maxPersona: 300,         // characters of personality the owner may set
 maxName: 12,
 actionsAtOnce: 5,
 follow: 2.4,             // stands this far behind the owner
 catchUp: 45,             // further than this (or on another floor) and it hops to the owner's side
 attackFor: 30000,        // ms it keeps after a target it was told to attack
}
// What Haiku may tell the duck to do (one word each; see server/game/aiduck.mjs).
export const duckActions = ['follow', 'stay', 'go', 'attack', 'stop', 'emote', 'jump', 'roll', 'weapon', 'tool', 'use', 'interact', 'board', 'drive', 'sit', 'stand', 'wait']
