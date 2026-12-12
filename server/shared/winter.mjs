import {landmarkPosition} from './map-layout.mjs'

export const christmasTree={...landmarkPosition('christmasTree'),height:21.5,radius:6.7,trunk:.68,label:'크리스마스트리'}
const cycle=1_500_000
// Weather uses the wall clock so a fresh join sees the same storm and ground cover.
export function winterWeather(ms){
 const period=Math.floor(ms/cycle),elapsed=((ms%cycle)+cycle)%cycle
 const duration=[1_015_000,1_120_000,940_000][((period%3)+3)%3]
 const falling=elapsed<duration
 const cover=falling?Math.min(1,Math.max(0,(elapsed-60_000)/82_000)):
  Math.max(0,1-(elapsed-duration)/Math.min(69_000,cycle-duration-1000))
 return {falling,cover}
}
