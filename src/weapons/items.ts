import type {WeaponName} from '../../server/shared/weapons.mjs'

// Weapons a duck can carry, with the icon used by the hotbar and the inventory.
// skills[n] is what the weapon does at n stars (see server/shared/weapons.mjs); null = not designed yet.
export interface Item {weapon:WeaponName;name:string;detail:string;icon:string;skills:(string|null)[]}
export const items:Item[]=[
 {weapon:'roller',name:'페인트 롤러',detail:'좌클릭을 누른 채 W/S로 전진·후진, A/D로 조향합니다.',skills:['페인트 위에서 다른 플레이어가 미끄러져요'],
  icon:'<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="5" y="6" width="24" height="12" rx="4" fill="#76dcef" stroke="#293c32" stroke-width="2"/><path d="M29 12h5v11H20v12" fill="none" stroke="#293c32" stroke-width="3"/><path d="M20 28v8" stroke="#d68852" stroke-width="5"/></svg>'},
 {weapon:'fist',name:'주먹',detail:'가볍고 빠른 맨손 펀치',skills:['잽 한 방','원투 (2연타)','원투쓰리 (3연타)'],
  icon:'<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="9" y="12" width="21" height="17" rx="6" fill="#ffdf8e" stroke="#5a4428" stroke-width="2.2"/><path d="M15 12.5v7M20.5 12.5v7M26 13v6.5" stroke="#c9934f" stroke-width="1.8" stroke-linecap="round"/><path d="M9.5 22.5q6 2 9 0" fill="none" stroke="#5a4428" stroke-width="2"/></svg>'},
 {weapon:'hammer',name:'뿅망치',detail:'크게 옆으로 휘둘러 멀리 날려요 · 느려요',skills:['한 번 크게 휘두르기','붕붕 두 번 휘두르기',null],
  icon:'<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="18.4" y="16" width="4.2" height="20" rx="2" fill="#ffd35c" stroke="#5a4428" stroke-width="1.8"/><rect x="7" y="5" width="27" height="13" rx="6" fill="#f0584a" stroke="#5a4428" stroke-width="2.2"/><rect x="5.5" y="6.5" width="4" height="10" rx="2" fill="#ffe07a"/><rect x="31.5" y="6.5" width="4" height="10" rx="2" fill="#ffe07a"/></svg>'},
 {weapon:'katana',name:'카타나',detail:'빠르게 대각선으로 베어요 · 멀리 날리진 못해요',
  skills:['대각선 베기 한 번','X자 베기 (2연속)','X자 베기 + 슈슈슈슈슉 찌르기'],
  icon:'<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M34 4l-2 6-17 15-3-3L28 6z" fill="#e9eef3" stroke="#5a4428" stroke-width="1.8" stroke-linejoin="round"/><path d="M31 8 15 22" stroke="#fff" stroke-width="1.2" stroke-linecap="round"/><rect x="8.5" y="21" width="9" height="3.6" rx="1.8" transform="rotate(45 13 22.8)" fill="#d6a646" stroke="#5a4428" stroke-width="1.6"/><path d="M12 27l-5.5 5.5" stroke="#2f2633" stroke-width="4.2" stroke-linecap="round"/><path d="M11 28.5l1.3 1.3M9 30.5l1.3 1.3" stroke="#d9c08a" stroke-width="1.2"/></svg>'}
]
export const itemFor=(weapon:WeaponName)=>items.find(item=>item.weapon===weapon)??items.find(item=>item.weapon==='fist')!
