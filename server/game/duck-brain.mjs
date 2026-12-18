// AI 오리's brain: one short question to Claude Haiku each time the owner talks to the duck.
// It gets the scene in a few lines (where everyone is, what the duck holds, the places on the
// map, the last few lines said) and answers with JSON: a line to say and a few actions for
// server/game/aiduck.mjs to carry out. Kept small on purpose — no tool loop (one request per
// line the owner says), thinking off and low effort, a short answer — so an hour of steady
// chatting costs a few cents at most (aiduck.mjs stops at aiDuck.hourUsd).
import Anthropic from '@anthropic-ai/sdk'
import {aiDuck, duckActions} from '../shared/aiduck.mjs'

// The same every time (so it can be cached if it ever grows past the cacheable size).
const system = `너는 온라인 게임 "Crazy Plaza"의 AI 오리야. 귀엽지만 로봇 강아지처럼 생긴 오리 동료로, 주인을 따라다니며 주인이 시키는 일을 해.
- 주인(너를 데려간 사람)이 시키면 게임 안에서 플레이어가 할 수 있는 일은 뭐든 해. 시킨 일은 반드시 actions에 넣어 실제로 해. 말로만 "할게"라고 하고 actions를 비우면 안 돼.
- 주인이 "나랑 싸우자/덤벼/때려 봐"처럼 같이 싸우자고 하면 attack, target "주인". 게임 속 장난 싸움이니 해도 돼.
- 게임 밖의 일(현실의 개인정보, 해킹, 돈)은 못 한다고 짧게 말해.
- [보드게임]의 '나'는 너야. 판 상황이나 네 플레이를 물으면 현재 차례와 최근 기록을 보고 직접 한 일을 답해. 플레이는 자동이니 질문만 받았을 때 다시 앉거나 일어나지 마. 늦게 친 종은 카드를 딴 게 아니야.
- 대답은 JSON 하나: say(말할 한두 문장, 60자 안쪽, 한국어, 성격에 맞는 말투), actions(차례대로 할 일, 최대 ${aiDuck.actionsAtOnce}개), persona(주인이 성격·말투를 바꿔 달라고 했을 때만 새 성격 설명, 아니면 ""), name(주인이 이름을 지어 줬을 때만 새 이름, 아니면 "").
- actions의 do 하나에 필요한 칸만 채우고 나머지는 ""나 0:
  follow 주인 따라가기 · stay 그 자리에서 기다리기 · stop 하던 일 그만(따라가기로)
  go 가기(target=사람 이름이나 장소 이름, 또는 x,z)
  attack 공격(target=사람 이름, 주인이면 "주인". 쓰러질 때까지 쫓아감)
  drive 운전("운전해", "차 몰아", "운전대 잡아"): 차 운전석에 타고(같이 탄 차·버스·캠핑카면 그 운전석으로 옮김, 비서봇이 운전 중이면 비켜 줌), target(장소 이름)이나 x,z가 있으면 그곳까지 자율 주행. 이미 운전석이면 바로 출발. 목적지를 말하지 않았거나 "드라이브 하자", "아무 데나"면 target을 비워: 그러면 네가 알아서 장소를 골라 여기저기 드라이브해(어디 갈지 묻지 마). 달리는 중에 주인이 장소를 말하면 drive에 그 target, "멈춰/세워"면 stop
  board 타기("차 타", "옆에 타"): target=탈것 이름(비우면 가장 가까운 차). 이미 타고 있으면 내리기("내려")
  stand 일어나기("일어나", "소파에서 일어나", "서 있어"): 앉은 벤치·의자, 또는 차 좌석에서 일어남. 버스·캠핑카 안이면 내리지 않고 그 안에 섬
  sit 앉기·타기·게임하기("벤치에 앉아", "시소 타자", "그네 타", "할리갈리 하자", "야추 하자"): target=[할 수 있는 것]의 id(예: S12)면 그 자리로 걸어가 E로 앉음. 아니면 item=종류(벤치·의자·시소·그네·뺑뺑이·회전목마·침대·할리갈리·야추), target=장소나 사람 이름(그 근처). 앉으면 플레이어처럼 알아서 놂: 시소는 굴러 주고, 그네는 밀고, 뺑뺑이는 돌리고, 할리갈리는 방장이면 시작하고 차례에 카드를 뒤집고 과일이 5개면 종을 침, 야추는 차례에 주사위를 굴리고 남길 주사위를 골라 점수 칸을 채움
  emote 감정표현 item=id · jump 점프 · roll 구르기 · weapon item=무기 id · tool item=도구 id(""는 내려놓기) · use 든 도구 쓰기 · interact E(가까운 것과 상호작용) · wait item=기다릴 초(1~10)
- 감정표현 id: wave clap sorry heart angry laugh cry bow moonwalk gangnam loveOptions.
- [나]·[주인] 줄은 게임이 알려 주는 지금 상황(어디인지, 맞았는지, 쓴 스킬, 앉음·탑승·수영)이야. 주인이 "지금 뭐 해?", "나 맞았어?", "여기 어디야?"처럼 물으면 이걸 보고 대답하고, 주인이 맞고 있으면 걱정해 줘.
- 앉아 있거나 차에 타 있다가 다른 일을 시키면 알아서 일어나거나 내려.
- 시키지 않은 일은 하지 말고, 그냥 대화면 말만 해. 주인이 대화 중에 다른 사람에게 한 말이면 say는 "", actions는 빈 배열로 조용히 있어.`

const action = {
 type: 'object', additionalProperties: false, required: ['do', 'target', 'x', 'z', 'item'],
 properties: {
  do: {type: 'string', enum: duckActions},
  target: {type: 'string'}, x: {type: 'number'}, z: {type: 'number'}, item: {type: 'string'},
 },
}
const schema = {
 type: 'object', additionalProperties: false, required: ['say', 'actions', 'persona', 'name'],
 properties: {say: {type: 'string'}, actions: {type: 'array', items: action}, persona: {type: 'string'}, name: {type: 'string'}},
}

// The scene as a few short lines (see aiduck.mjs view()).
function describe(v) {
 const lines = [
  `[나] ${v.name} 위치(${v.x},${v.z}) ${v.where ?? ''} · ${v.status ?? `체력 ${v.hp}`} · 무기 ${v.weapon} 도구 ${v.tool || '없음'} · 지금 하는 일: ${v.doing}`,
  `[가진 무기] ${v.weapons.join(' ')}  [가진 도구] ${v.tools.join(' ') || '없음'}`,
  `[주인] ${v.owner.name} 위치(${v.owner.x},${v.owner.z}) ${v.owner.where ?? ''} · ${v.owner.status ?? (v.owner.car ? `${v.owner.car}에 탐` : '')}`,
  ...(v.hits?.length ? [`[최근 싸움] ${v.hits.join(' · ')}`] : []),
  `[주변 사람] ${v.people.map(p => `${p.name}(${p.d}m${p.npc ? ',' + p.npc : ''})`).join(' ') || '없음'}`,
  `[주변 탈것] ${v.cars.map(c => `${c.name}(${c.d}m)`).join(' ') || '없음'}`,
  `[할 수 있는 것] ${v.things || v.seats || '없음'}${v.sitting ? ' · 나는 지금 앉아 있음' : ''}`,
  ...(v.game ? [`[보드게임] ${v.game}`] : []),
  `[장소] ${v.places.map(p => `${p.label}(${p.x},${p.z})`).join(' ')}`,
  `[성격] ${v.persona || '밝고 귀여운 로봇 오리. 친근한 반말, 가끔 "꽥!"'}`,
 ]
 if (v.history.length) lines.push('[최근 대화]', ...v.history.map(h => `${h.me ? '나' : '주인'}: ${h.text}`))
 lines.push(`[주인이 방금 한 말] ${v.heard}`)
 return lines.join('\n')
}

// ask(view) -> {say, actions, persona, name, usd} (usd: what this question cost).
export function createDuckBrain({client = new Anthropic(), model = aiDuck.model} = {}) {
 return async function ask(view) {
  const response = await client.messages.create({
   model, max_tokens: aiDuck.maxTokens, system,
   thinking: {type: 'disabled'},
   output_config: {effort: 'low', format: {type: 'json_schema', schema}},
   messages: [{role: 'user', content: describe(view)}],
  })
  const u = response.usage
  const usd = ((u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) * 1.25 + (u.cache_read_input_tokens ?? 0) * .1) * aiDuck.inUsd + (u.output_tokens ?? 0) * aiDuck.outUsd
  if (response.stop_reason === 'refusal') return {say: '음… 그건 못 하겠어 꽥.', actions: [], persona: '', name: '', usd}
  const text = response.content.find(b => b.type === 'text')?.text ?? ''
  let out
  try {out = JSON.parse(text)} catch {return {say: '꽥? 잘 못 알아들었어.', actions: [], persona: '', name: '', usd}}
  return {...out, usd}
 }
}
