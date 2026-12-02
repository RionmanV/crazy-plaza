import {windupFor,type WeaponName} from '../../server/shared/weapons.mjs'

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
const strikeTime={fist:.2,hammer:.16,katana:.12}
const holdTime={fist:0,hammer:.18,katana:.07}
const returnTime={fist:0,hammer:.38,katana:.22}

export class Combat {
 private elapsed=9
 private weapon:Exclude<WeaponName,'roller'>='fist'
 private hit=0
 strike(weapon:WeaponName,hit:number){
  if(weapon==='roller')return
  this.elapsed=0;this.weapon=weapon;this.hit=hit
 }
 update(dt:number):Swing {
  this.elapsed+=dt
  const weapon=this.weapon,t=this.elapsed,windup=windupFor(weapon,this.hit)/1000
  const strike=strikeTime[weapon],hold=holdTime[weapon],back=returnTime[weapon]
  const result={weapon,side:this.hit%2,hit:this.hit,charge:0,swing:0,trail:1,impact:0,lead:1,back:0}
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
