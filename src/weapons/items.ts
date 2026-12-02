import type {WeaponName} from '../../server/shared/weapons.mjs'

// Weapons a duck can carry, with the icon used by the hotbar and the inventory.
// skills[n] is what the weapon does at n stars (see server/shared/weapons.mjs); null = not designed yet.
export interface Item {weapon:WeaponName;name:string;detail:string;icon:string;skills:(string|null)[]}
export const items:Item[]=[
 {weapon:'fist',name:'주먹',detail:'가볍고 빠른 맨손 펀치',skills:['잽 한 방','원투 (2연타)','원투쓰리 (3연타)'],
  icon:'<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="9" y="12" width="21" height="17" rx="6" fill="#ffdf8e" stroke="#5a4428" stroke-width="2.2"/><path d="M15 12.5v7M20.5 12.5v7M26 13v6.5" stroke="#c9934f" stroke-width="1.8" stroke-linecap="round"/><path d="M9.5 22.5q6 2 9 0" fill="none" stroke="#5a4428" stroke-width="2"/></svg>'},
 {weapon:'hammer',name:'뿅망치',detail:'크게 옆으로 휘둘러 멀리 날려요 · 느려요',skills:['한 번 크게 휘두르기','붕붕 두 번 휘두르기',null],
  icon:'<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="18.4" y="16" width="4.2" height="20" rx="2" fill="#ffd35c" stroke="#5a4428" stroke-width="1.8"/><rect x="7" y="5" width="27" height="13" rx="6" fill="#f0584a" stroke="#5a4428" stroke-width="2.2"/><rect x="5.5" y="6.5" width="4" height="10" rx="2" fill="#ffe07a"/><rect x="31.5" y="6.5" width="4" height="10" rx="2" fill="#ffe07a"/></svg>'}
]
export const itemFor=(weapon:WeaponName)=>items.find(item=>item.weapon===weapon)??items[0]
