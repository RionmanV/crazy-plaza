import {isGun,isHammer,windupFor,type WeaponName} from '../../server/shared/weapons.mjs'

// Animation curves for one swing. Timings follow the shared server rules so the
// visible hit lands when the server resolves it.
export interface Swing {
 weapon:WeaponName
 side:number   // 0 right / 1 left arm (fist) or sweep direction (hammer)
 hit:number    // index in the combo: 0 first, 1 second, 2 the one-two-three finisher
 charge:number // 0..1 wind-up
 swing:number  // 0..1 extension (fist) or slam (hammer)
 trail:number  // 0..1 swoosh progress, 1 = hidden
 impact:number // 1 at the moment of contact, fading to 0
 lead:number   // 0..1 linear progress through the wind-up (the katana's stab flurry counts its stabs on it)
 back:number   // 0..1 return from the end of the swing to the carry pose (katana)
}
// The baton follows the hammer's curve (raise, slam, short hold, lift back), only quicker.
const strikeTime={fist:.2,hammer:.16,katana:.12,baton:.1,baseball_bat:.16}
const holdTime={fist:0,hammer:.18,katana:.07,baton:.06,baseball_bat:.10}
const returnTime={fist:0,hammer:.38,katana:.22,baton:.24,baseball_bat:.34}

export class Combat {
 private elapsed=9
 private weapon:keyof typeof strikeTime|'toy_hammer'='fist'
 private hit=0
 strike(weapon:WeaponName,hit:number){
  if(weapon==='roller'||weapon==='repulsor'||isGun(weapon)||weapon==='bow')return
  this.elapsed=0;this.weapon=weapon==='pan'||weapon==='pickaxe'?'baton':weapon==='boomerang'||weapon==='brush'||weapon==='rod'?'fist':weapon;this.hit=hit
 }
 update(dt:number):Swing {
  this.elapsed+=dt
  const weapon=this.weapon,t=this.elapsed,windup=windupFor(weapon,this.hit)/1000
  const style=isHammer(weapon)?'hammer':weapon
  const strike=strikeTime[style],hold=holdTime[style],back=returnTime[style]
  const result={weapon,side:this.hit%2,hit:this.hit,charge:0,swing:0,trail:1,impact:0,lead:1,back:0}
  if(weapon==='hammer'&&this.hit===3){
   result.impact=Math.max(0,1-t/.5);result.trail=1-result.impact
   return result
  }
  if(weapon==='baseball_bat'){
   // Bring the barrel across the target in the first part of the swing. The
   // remaining time is follow-through, with contact at the shared hit time.
   const approach=.045,start=windup-approach,end=start+strike
   result.charge=Math.min(1,t/start)
   result.swing=t<windup?.5*Math.max(0,(t-start)/approach):.5+.5*Math.min(1,(t-windup)/(end-windup))
   result.back=Math.min(1,Math.max(0,(t-end-hold)/back))
   result.impact=t<windup?0:Math.max(0,1-(t-windup)/.24)
   result.trail=t>start&&t<end?(t-start)/strike:1
   return result
  }
  if(t<windup){
   result.charge=Math.sin(t/windup*Math.PI/2)
   result.lead=t/windup
   return result
  }
  const release=(t-windup)/strike
  if(weapon==='katana'){
   // A quick cut (or the final lunge of the stab flurry), a short hold, then back to the carry pose.
   const after=t-windup-strike
   result.swing=release<1?1-Math.pow(1-release,2):1
   result.back=after<hold?0:Math.min(1,(after-hold)/back)
   result.trail=release<2.2?release/2.2:1
   result.impact=release<1?0:Math.max(0,1-after/.16)
   return result
  }
  if(weapon==='fist'){
   result.swing=release<1?Math.pow(1-release,2.6):0
   result.trail=release<.76?release/.76:1
   result.impact=release<.5?1-release*2:0
   return result
  }
  // Hammer: fast slam, a short squashy hold on the ground, then a lazy lift back.
  if(release<1){
   result.charge=1-release
   result.swing=1-Math.pow(1-release,3)
  } else {
   const after=t-windup-strike
   result.swing=after<hold?1:Math.max(0,1-(after-hold)/back)
   result.impact=Math.max(0,1-after/.24)
  }
  result.trail=release<1.6?release/1.6:1
  return result
 }
}
