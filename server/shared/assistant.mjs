import {assistantDesks,shopYaw} from './botshop.mjs'
// 비서봇: robots waiting in the 봇 SHOP's glass case (shared/botshop.mjs). Press E by one to hire it (once
// per account; the price is set in the admin program, DB 036) or, if it is yours, to give it
// orders. Server: server/game/assistant.mjs; window: src/ui/AssistantMenu.ts.
//  따라와      – follows you around; gets into your car with you (and takes the wheel when you
//               sit anywhere else — then pick a spot on the map (M, right click) and it drives
//               there; jump out and it stops and comes after you).
//  기다려      – stays where it is.
//  호위        – also goes after whoever hits you. Whoever hits the robot itself it leaves be
//               (친화 모드), hired or not.
//  내 차 가져와 – runs to that car of yours (the one already out, or it is set down on a road a
//               little way off), gets in, drives it to you and gets out.
// A hire lasts one real day (hireFor); then the robot goes back to its desk, free again.
//  해고        – it goes back to its desk, free for someone else.
export const assistant = {
 name: '비서봇',
 price: 1000,          // G to hire (the admin program can change it)
 desks: assistantDesks,
 deskYaw: shopYaw,
 health: 240,
 weapon: 'baton',
 reach: 2.2,           // stands this close behind you when following
 catchUp: 45,          // further than this (or on another floor) and it hops to your side
 guardFor: 12000,      // ms it keeps after someone who hit you
 chaseFar: 45,         // m: chasing someone, it gives up only when they get further than this
 fetchFrom: [25, 60],  // a car not out yet is set down this far away (on a road) for it to run to
 hireFor: 24 * 3600 * 1000, // ms one hire lasts (real time; the database keeps the same day)
}
// wheel / nowheel: whether it takes the driver's seat (car, bus, camper) when you ride along.
export const assistantOrders = ['follow', 'stay', 'guard', 'unguard', 'fetch', 'fire', 'wheel', 'nowheel']
