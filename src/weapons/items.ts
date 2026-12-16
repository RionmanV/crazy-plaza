import {repulsor} from '../../server/shared/repulsor.mjs'
import {weaponIcons} from '../ui/EquipmentIcons'
import {weapons,type WeaponName} from '../../server/shared/weapons.mjs'

// Weapons a duck can carry, with the icon used by the hotbar and the inventory.
// skills[n] is what the weapon does at n stars (see server/shared/weapons.mjs); null = not designed yet.
export interface Item {weapon:WeaponName;name:string;detail:string;icon:string;skills:(string|null)[]}
export const items:Item[]=[
 {weapon:'boomerang',name:'부메랑',icon:weaponIcons.boomerang,detail:'던질 때와 돌아올 때 각각 한 번씩 맞혀요.',skills:[`피해 ${weapons.boomerang.damage[0]} · 거리 12m · 재사용 1.6초`]},
 {weapon:'pan',name:'프라이팬',icon:weaponIcons.pan,detail:'평타로 후려치고 휘두른 직후 0.28초간 화살과 리펄서 구체를 반사해요.',skills:[`피해 ${weapons.pan.damage[0]} · 거리 2.8m · 재사용 0.82초`]},
 {weapon:'brush',name:'붓펜',icon:weaponIcons.brush,detail:'앞에 잉크 선을 그려요. 0.9초 뒤 선 전체가 터져요.',skills:[`피해 ${weapons.brush.damage[0]} · 거리 9m · 재사용 1.9초`]},
 {weapon:'rod',name:'낚싯대',icon:weaponIcons.rod,detail:'처음 맞은 상대에게 바늘을 걸어요. 3초 안에 다시 공격하면 거리의 절반만큼 낚아 와요.',skills:[`피해 ${weapons.rod.damage[0]} · 거리 13m · 재사용 0.65초`]},

 {weapon:'uzi',name:'UZI',icon:weaponIcons.uzi,detail:'차량에서도 좌클릭을 누르면 연사해요. 보조 도구와 동시에 사용 가능해요.',skills:['초당 8발 · 피해 4 · 14m · 24발 후 재장전 3.2초']},
 {weapon:'glock',name:'글록',icon:weaponIcons.glock,detail:'차량에서도 좌클릭을 누르면 연사해요. 보조 도구와 동시에 사용 가능해요.',skills:['초당 5발 · 피해 6 · 18m · 15발 후 재장전 2.3초']},
 {weapon:'rifle',name:'소총',detail:'마우스로 조준하고 클릭하면 한 발씩 발사해요. 탄약을 소모하지 않아요.',skills:[`단발 피해 ${weapons.rifle.damage[0]} · 사거리 21m · 재사용 0.48초`],
  icon:weaponIcons.rifle},
 {weapon:'ak47',name:'AK-47',detail:'마우스로 조준하고 좌클릭을 누르고 있으면 1초에 4발씩 연사해요. 30발을 쏘면 5초 동안 재장전해요.',skills:[`연사 1초 4발 · 한 발 피해 ${weapons.ak47.damage[0]} · 사거리 26m · 30발 후 재장전 5초`],
  icon:weaponIcons.ak47},
 {weapon:'bow',name:'활',detail:'좌클릭을 누른 채로 시위를 주욱 당기고, 끝까지 당긴 뒤 떼면 화살이 날아가요. 다 당기기 전에 떼면 그냥 내려놓아요.',skills:[`당기기 1초 · 화살 피해 ${weapons.bow.damage[0]} · 사거리 32m`,`당기기 0.5초 · 화살 피해 ${weapons.bow.damage[0]} · 사거리 32m`],
  icon:weaponIcons.bow},
 {weapon:'repulsor',name:'리펄서',detail:'같은 고도의 마우스 조준점에 발사해요. Q 조준 시점에서는 화면 가운데 조준점으로 위아래까지 조준할 수 있어요.',skills:[`클릭 · 단발 피해 ${weapons.repulsor.damage[0]} · 사거리 28m · 재사용 0.8초`,`짧게 클릭 · 단발 빔 / 길게 누르기 · 0.2초마다 피해 ${repulsor.beam.damage}, 12m · 종료 후 재사용 2초`],
  icon:weaponIcons.repulsor},
 {weapon:'roller',name:'페인트 롤러',detail:'좌클릭을 누른 채 W/S로 전진·후진, A/D로 조향합니다.',skills:['페인트 위에서 다른 플레이어가 미끄러져요'],
  icon:weaponIcons.roller},
 {weapon:'fist',name:'주먹',detail:'가볍고 빠른 맨손 펀치',skills:[`잽 · 피해 ${weapons.fist.damage[0]}`,`원투 · 피해 ${weapons.fist.damage.slice(0,2).join(' + ')}`,`원투쓰리 · 피해 ${weapons.fist.damage.join(' + ')}`],
  icon:weaponIcons.fist},
 {weapon:'hammer',name:'망치',detail:'나무 머리를 옆으로 크게 휘둘러 피해 25를 주고 상대를 밀어내요.',skills:['한 번 크게 휘두르기','두 번 연속 휘두르기',null],
  icon:weaponIcons.hammer},
 {weapon:'toy_hammer',name:'뿅망치',detail:'피해는 1이고, 상대를 망치보다 더 멀리 날려요.',skills:['뿅! 한 번 크게 휘두르기','뿅뿅! 두 번 연속 휘두르기',null],
  icon:weaponIcons.toy_hammer},
 {weapon:'baseball_bat',name:'야구 방망이',detail:'뿅망치보다 조금 멀리 닿아요. 연타가 끝나면 다음 공격까지 1.35초 쉬어요.',
  skills:['오른쪽에서 왼쪽으로 휘두르기 · 피해 25','다시 클릭하면 왼쪽에서 오른쪽으로 · 한 타당 피해 25','좌클릭을 최대 3초 눌렀다 놓기 · 피해 25~45와 넉백'],
  icon:weaponIcons.baseball_bat},
 {weapon:'baton',name:'경찰봉',detail:`시민봇이 드는 검은 봉이에요. 머리 위로 들었다가 앞으로 내리쳐 피해를 ${weapons.baton.damage[0]} 줘요.`,skills:['내려치기 한 번','두 번 연속 내려치기',null],
  icon:weaponIcons.baton},
 {weapon:'katana',name:'칼',detail:'빠르게 대각선으로 베어요. 맞은 상대는 밀려나지 않아요.',
  skills:['대각선 베기 한 번','X자 베기 (2연속)','X자 베기 + 연속 찌르기 (막타 피해 3 + 3 + 3 + 3 + 8)'],
  icon:weaponIcons.katana}
]
// 새 효과가 없는 별에서는 직전 단계의 기술을 계속 쓴다.
export function weaponAbility(item:Item,stars:number){
 for(let i=stars;i>=0;i--)if(item.skills[i])return item.skills[i]!
 return ''
}
export const itemFor=(weapon:WeaponName)=>items.find(item=>item.weapon===weapon)??items.find(item=>item.weapon==='fist')!
