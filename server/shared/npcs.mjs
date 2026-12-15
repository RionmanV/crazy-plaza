// NPCs made in the admin program (관리자.cmd → NPC 탭): each one is stored in plaza.npcs and the
// server plays it like a 시민봇 (room.mjs, bots.mjs). This file checks what the program sends
// and lists the choices it offers (looks, attitudes, weapons).
//
//  look       one of npcLooks: a robot like the 시민봇 or the center's bots, or an animal duck.
//  attitude   gentle 온화 (never fights back), neutral 중립 (hit it and it goes after you),
//             hostile 공격 (goes after anyone who comes within sight).
//  attackable false: nothing hurts or pushes it (무적).
//  move       stand 제자리 (stays on its spot, facing yaw) or wander 산책 (strolls within `wander` m).
//  size       how big it is (1 = an ordinary duck or robot).
//  pose       stand 서 있기, or crouchCry 웅크려 울기 (squatting, sobbing, tears falling).
//  lines      what it says when you press E (in turn).
//  quest      optional: E gives it (once per account); done by going to a spot (visit), by
//             talking to another NPC (talk) or by bringing it something (bring: E beside it while
//             holding the item, which it takes); the reward gold comes when it is done.
//             repeat: it can be done again and again (the reward each time); otherwise once per account.
//             ending: the lines played out when it is done, one after another (a line starting
//             with "나:" is said by the player); without them it says `done`.
import {characters} from './characters.mjs'
import {weapons} from './weapons.mjs'
import {insideMap,mapHalfSize} from './map-layout.mjs'
import {gearNames} from './gear.mjs'
import {roastStage} from './marshmallow.mjs'

export const npcLooks = [
 {id: 'robot', name: '시민봇 로봇 (하늘색)'},
 {id: 'attendance', name: '출석봇 로봇 (노랑, 출석 카드)'},
 {id: 'chief', name: '촌장봇 로봇 (초록, 모자·수염)'},
 {id: 'tips', name: '꿀팁봇 로봇 (분홍, 꿀단지)'},
 {id: 'grandma', name: '코코아 할머니 (크림 오리, 패딩·목도리)'},
 ...Object.entries(characters).flatMap(([animal, c]) => c.colors.map((color, i) => ({id: animal + '-' + i, name: c.name + ' · ' + color.name, animal, color: i})))
]
export const robotLooks = ['robot', 'attendance', 'chief', 'tips']
export const npcAttitudes = {gentle: '온화 (반격 안 함)', neutral: '중립 (맞으면 반격)', hostile: '공격 (보이면 공격)'}
export const npcMoves = {stand: '제자리', wander: '주변 산책'}
// Weapons an NPC can swing (the ranged ones need aiming the bots do not do).
export const npcWeapons = ['fist', 'baton', 'hammer', 'toy_hammer', 'katana']
export const npcLimit = 40
export const questGoals = {visit: '장소 가기', talk: 'NPC에게 말 걸기', bring: '물건 가져다주기',tipsFriend:'꿀팁봇과 친구 되기'}
export const maxQuestSlot=60
const questStride=2**32
export const questId=(npc,slot=0)=>slot*questStride+npc
export const questRef=id=>({npc:id%questStride,slot:Math.floor(id/questStride)})
export const npcQuestEntries=def=>[...(def.quest?[{...def.quest,slot:0}]:[]),...(def.quests??[])].filter(q=>!q.archived).sort((a,b)=>a.slot-b.slot)
export const questRewardItems=Object.fromEntries(Object.entries(gearNames).map(([id,[name]])=>[id,name]))
export const npcPoses = {stand: '서 있기', crouchCry: '웅크려 울기'}
// What a bring quest can ask for, and whether a player is holding it.
export const questItems = {marshmallowPerfect: '노릇하게 잘 구운 마시멜로', marshmallow: '마시멜로 (아무거나)'}
export function holdsQuestItem(item, player) {
 if (player.snack == null) return false
 return item === 'marshmallow' || (item === 'marshmallowPerfect' && roastStage(player.snack) === 'golden')
}
// The line's speaker: "나: ..." is the player's.
export const endingLine = line => /^나\s*:/.test(line) ? {me: true, text: line.replace(/^나\s*:\s*/, '')} : {me: false, text: line}

const fail = message => {throw Object.assign(new Error(message), {status: 400})}
const text = (value, max, what, empty = false) => {
 if (value == null && empty) return ''
 if (typeof value !== 'string') fail(what + ': 글자가 아니에요')
 const clean = value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim()
 if (!clean && !empty) fail(what + ': 비어 있어요')
 if (clean.length > max) fail(what + `: ${max}자까지예요`)
 return clean
}
const number = (value, low, high, what, whole = false) => {
 const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value
 if (typeof n !== 'number' || !Number.isFinite(n) || n < low || n > high || (whole && !Number.isInteger(n))) fail(`${what}: ${low}~${high} 사이${whole ? ' 정수' : ''}여야 해요`)
 return whole ? n : Math.round(n * 100) / 100
}
const pick = (value, options, what) => {
 if (!options.includes(value)) fail(what + ': 고를 수 없는 값이에요')
 return value
}
const flag = (value, what) => {if (typeof value !== 'boolean') fail(what + ': 예/아니오여야 해요'); return value}
const edge = mapHalfSize - 2

// The checked definition (throws {status: 400} with a Korean message on anything wrong).
export function normalizeNpc(raw) {
 if (!raw || typeof raw !== 'object' || Array.isArray(raw)) fail('NPC 정보가 없어요')
 const weapon = pick(raw.weapon ?? 'fist', npcWeapons, '무기')
 const lines = raw.lines ?? []
 if (!Array.isArray(lines) || lines.length > 20) fail('대사: 20줄까지예요')
 const def = {
  name: text(raw.name, 12, '이름'),
  look: pick(raw.look ?? 'robot', npcLooks.map(l => l.id), '외모'),
  x: number(raw.x, -edge, edge, 'X 좌표'),
  z: number(raw.z, -edge, edge, 'Z 좌표'),
  yaw: number(raw.yaw ?? 0, -360, 360, '바라보는 방향'),
  size: number(raw.size ?? 1, .5, 1.5, '크기'),
  pose: pick(raw.pose ?? 'stand', Object.keys(npcPoses), '자세'),
  attitude: pick(raw.attitude ?? 'neutral', Object.keys(npcAttitudes), '성향'),
  attackable: flag(raw.attackable ?? true, '공격 가능'),
  hp: number(raw.hp ?? 200, 1, 5000, '체력', true),
  weapon,
  damage: number(raw.damage ?? weapons[weapon].damage[0], 0, 200, '공격력', true),
  sight: number(raw.sight ?? 16, 2, 40, '시야'),
  move: pick(raw.move ?? 'stand', Object.keys(npcMoves), '움직임'),
  wander: number(raw.wander ?? 6, 0, 30, '산책 반경'),
  pace: number(raw.pace ?? .6, .2, 1, '걷는 빠르기'),
  respawn: number(raw.respawn ?? 10, 1, 600, '되살아나는 시간', true),
  lines: lines.map((line, i) => text(line, 120, `대사 ${i + 1}`)).filter(Boolean),
  quest: null,
  enabled: flag(raw.enabled ?? true, '사용')
 }
 if(!insideMap(def.x,def.z,2))fail('NPC 위치가 맵 밖이에요')
 const readQuest=q=>{
  if (typeof q !== 'object' || Array.isArray(q)) fail('퀘스트 정보가 이상해요')
  const goal = pick(q.goal ?? 'visit', Object.keys(questGoals), '퀘스트 목표')
  const ending = q.ending ?? []
  if (!Array.isArray(ending) || ending.length > 8) fail('마무리 대화: 8줄까지예요')
  const requires=q.requires??[]
  if(!Array.isArray(requires)||requires.length>8)fail('선행 퀘스트는 최대 8개예요')
  const quest = {
   title: text(q.title, 24, '퀘스트 제목'),
   text: text(q.text, 200, '퀘스트 설명'),
   goal,
   x: goal === 'visit' ? number(q.x, -edge, edge, '목표 X 좌표') : 0,
   z: goal === 'visit' ? number(q.z, -edge, edge, '목표 Z 좌표') : 0,
   radius: goal === 'visit' ? number(q.radius ?? 4, 1, 30, '도착 범위') : 0,
   npc: goal === 'talk' ? number(q.npc, 1, 1e9, '목표 NPC 번호', true) : 0,
   item: goal === 'bring' ? pick(q.item, Object.keys(questItems), '가져올 물건') : '',
   reward: number(q.reward ?? 0, 0, 100000, '보상 골드', true),
   repeat: flag(q.repeat ?? false, '반복 퀘스트'),
   done: text(q.done, 120, '완료 대사', true),
   ending: ending.map((line, i) => text(line, 120, `마무리 대화 ${i + 1}`)).filter(l => endingLine(l).text)
  }
  if(q.rewardItem)quest.rewardItem=pick(q.rewardItem,Object.keys(questRewardItems),'보상 장비')
  if(q.archived!==undefined&&flag(q.archived,'퀘스트 중지'))quest.archived=true
  if(goal==='tipsFriend'&&quest.repeat)fail('꿀팁봇 친구 목표는 반복 퀘스트로 쓸 수 없어요')
  if(requires.length)quest.requires=[...new Set(requires.map(id=>number(id,1,questId(1e9,maxQuestSlot),'선행 퀘스트 번호',true)))]
  if(q.progress)quest.progress=text(q.progress,200,'진행 중 대사',true)
  if(q.locked)quest.locked=text(q.locked,120,'선행 조건 미충족 대사',true)
  if(goal==='visit'&&!insideMap(quest.x,quest.z,2))fail('퀘스트 목표 위치가 맵 밖이에요')
  return quest
 }
 if(raw.quest!=null&&raw.quest!==false)def.quest=readQuest(raw.quest)
 if(raw.quests!==undefined){
  if(!Array.isArray(raw.quests)||raw.quests.length>maxQuestSlot)fail('추가 퀘스트 목록을 확인해 주세요')
  const slots=new Set()
  def.quests=raw.quests.map(q=>{
   const slot=number(q?.slot,1,maxQuestSlot,'퀘스트 슬롯',true)
   if(slots.has(slot))fail('같은 퀘스트 슬롯이 두 번 나와요')
   slots.add(slot);return {...readQuest(q),slot}
  })
 }
 return def
}

export function checkQuestChains(npcs){
 const quests=new Map(npcs.flatMap(({id,def})=>npcQuestEntries(def).map(q=>[questId(id,q.slot),q])))
 const visited=new Set(),path=new Set()
 function visit(id){
  if(path.has(id))fail('선행 퀘스트가 서로를 필요로 하는 순환 연결이에요')
  if(visited.has(id))return
  path.add(id)
  for(const required of quests.get(id)?.requires??[]){
   const next=quests.get(required)
   if(!next)fail('선행 퀘스트가 없어요. 연결을 먼저 수정해 주세요')
   if(next.repeat)fail('반복 퀘스트는 선행 퀘스트로 지정할 수 없어요')
   visit(required)
  }
  path.delete(id);visited.add(id)
 }
 for(const id of quests.keys())visit(id)
}

// The look as the game draws it: a robot kind, or an animal's appearance (and clothes).
export function npcAppearance(look) {
 if (robotLooks.includes(look)) return {robot: look}
 if (look === 'grandma') return {appearance: {animal: 'duck', color: 1}, clothing: {top: 'padding', neck: 'scarf'}}
 const found = npcLooks.find(l => l.id === look && l.animal)
 return {appearance: {animal: found?.animal ?? 'duck', color: found?.color ?? 0}}
}
