import {weapons,type WeaponName} from '../../server/shared/weapons.mjs'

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
}
const strikeTime={fist:.2,hammer:.16}
const holdTime={fist:0,hammer:.18}
const returnTime={fist:0,hammer:.38}

export class Combat {
 private elapsed=9
 private weapon:WeaponName='fist'
 private hit=0
 strike(weapon:WeaponName,hit:number){this.elapsed=0;this.weapon=weapon;this.hit=hit}
 update(dt:number):Swing {
  this.elapsed+=dt
  const weapon=this.weapon,t=this.elapsed,windup=weapons[weapon].windup/1000
  const strike=strikeTime[weapon],hold=holdTime[weapon],back=returnTime[weapon]
  const result={weapon,side:this.hit%2,hit:this.hit,charge:0,swing:0,trail:1,impact:0}
  if(t<windup){
   result.charge=Math.sin(t/windup*Math.PI/2)
   return result
  }
  const release=(t-windup)/strike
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
