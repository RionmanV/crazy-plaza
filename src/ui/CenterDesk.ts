// 크레이지 센터's counter: one window, whichever bot you talk to (E across the counter).
//  출석봇: seven days of rewards like a phone game's check-in board; 출석하기 takes today's.
//  촌장봇: a greeting and, once per campaign, a gift. 꿀팁봇: tips about the game, one at a time.
import type {ClerkId} from '../../server/shared/center.mjs'
import type {ChiefVisit} from '../../server/shared/chief-gift.mjs'

type Attendance={done:number;claimed:boolean;rewards:number[];ends:number;now:number;day?:number;reward?:number;error?:string}

const tips=[
 'WASD로 걷고 Shift를 누르면 달려요. 포장길·흙길·도시 보도 위에서는 25% 더 빨라요.',
 'Space로 점프, Ctrl로 구르기! 구르기는 3초마다 쓸 수 있고 공격을 피할 때 좋아요.',
 '마지막으로 맞은 뒤 20초가 지나면 체력이 1초에 1씩 저절로 차요.',
 '온천 (70, 48)과 (-92, -100)에 들어가 있으면 체력이 빨리 회복돼요.',
 'Q를 누르고 있으면 몸 방향이 고정돼요. 그 앞 90도 안에서 마우스로 위아래·좌우를 겨눌 수 있어요.',
 'U를 누르면 캐릭터 뒤 3D 시점이 돼요. 화면 가운데 조준점으로 겨누고, 휠로 거리를 바꿔요.',
 'Y를 누른 채 마우스를 당겼다 떼면 감정표현! 화살표로 댄스도 고를 수 있어요.',
 '탈것은 옆에서 F로 타고 F로 내려요. 운전석에 앉으면 운전하고 Space로 경적을 울려요.',
 '버스는 문 옆에서 E로 타요. 안에서 걸어 다니다가 좌석 옆에서 F로 앉아요.',
 '분수대 가까이에서 E를 누르면 1G로 소원 동전을 던질 수 있어요.',
 '벤치와 의자 옆에서 E로 앉고, 침대 옆에서 E를 누르면 누워서 쉴 수 있어요.',
 '모닥불 돌 옆에서 E로 불을 켜요. 분홍 통에서 마시멜로를 꺼내 우클릭을 꾹 누르면 구워져요.',
 '코코아 할머니는 크리스마스트리 근처에 계세요. 코코아 한 잔이면 체력이 30씩 두 번 차요.',
 '분수 광장 옆 워프에서 E를 누르면 구름 도시나 정글 신전으로 바로 갈 수 있어요.',
 '구름 도시의 건물은 모두 들어가서 계단으로 옥상까지 올라갈 수 있어요.',
 '오리 상점 (-14, 26)에서 망치를 팔아요. 같은 무기가 여러 개면 가방에서 별을 올려 강화해요.',
 'I로 가방, K로 스킬을 열어요. 스킬은 숫자 칸에 넣어 두고 1·2·3으로 써요.',
 'M을 누르면 전체 지도가 열려요. 가 볼 곳이 정말 많아요!',
 '하루는 실제 24분이에요. 밤이 되면 가로등이 켜지고 하늘이 푸르게 어두워져요.',
 '눈이 오면 발자국과 타이어 자국이 남아요. 누가 지나갔는지 따라가 볼까요?',
 '워터파크 파도풀에서는 36초마다 뱃고동이 울리고 큰 파도가 밀려와요.',
 '깊은 물에서는 헤엄쳐요. 수영 중에 Ctrl을 꾹 누르면 계속 잠수해요.',
 '정글의 해돋이 신전 (-315, 185)은 계단으로 꼭대기까지 오를 수 있어요.',
 '출석봇에게 매일 출석하면 7일 동안 최대 500G까지 받아요. 하루라도 빠지면 1일차부터 다시예요!',
 '구글로 로그인하면 골드와 아이템이 계정에 안전하게 저장돼요. 닉네임도 정할 수 있어요.'
]
// Phones and tablets: the same tips told with the touch buttons (one about Q, which has none, left out).
const touchTips:Record<string,string>={
 'WASD로 걷고 Shift를 누르면 달려요.':'조이스틱으로 걷고 달리기 버튼을 켜면 달려요.',
 'Space로 점프, Ctrl로 구르기!':'점프 버튼으로 점프, 구르기 버튼으로 구르기!',
 'U를 누르면 캐릭터 뒤 3D 시점이 돼요. 화면 가운데 조준점으로 겨누고, 휠로 거리를 바꿔요.':'위쪽 U 버튼을 누르면 캐릭터 뒤 3D 시점이 돼요. 화면을 끌어 시선을 돌리고 가운데 조준점으로 공격해요.',
 'Y를 누른 채 마우스를 당겼다 떼면 감정표현! 화살표로 댄스도 고를 수 있어요.':'위쪽 감정표현 버튼으로 감정표현! 댄스도 고를 수 있어요.',
 '탈것은 옆에서 F로 타고 F로 내려요. 운전석에 앉으면 운전하고 Space로 경적을 울려요.':'탈것 옆에서 탑승 버튼으로 타고 내리기 버튼으로 내려요. 운전석에서는 점프 버튼이 경적이에요.',
 '버스는 문 옆에서 E로 타요. 안에서 걸어 다니다가 좌석 옆에서 F로 앉아요.':'버스는 문 옆에서 상호작용 버튼으로 타요. 안에서 걸어 다니다가 좌석 옆에서 탑승 버튼으로 앉아요.',
 'E를 누르면':'상호작용 버튼을 누르면','E로':'상호작용 버튼으로','우클릭을 꾹 누르면':'보조행동 버튼을 꾹 누르면',
 'I로 가방, K로 스킬을 열어요. 스킬은 숫자 칸에 넣어 두고 1·2·3으로 써요.':'오른쪽 위 가방·스킬 버튼으로 열어요. 스킬은 아래 칸에 넣어 두고 눌러서 써요.',
 'M을 누르면 전체 지도가 열려요.':'오른쪽 위 작은 지도를 누르면 전체 지도가 열려요.',
 'Ctrl을 꾹 누르면 계속 잠수해요.':'구르기 버튼을 꾹 누르면 계속 잠수해요.',
}
if(matchMedia('(pointer: coarse)').matches){
 const told=tips.filter(tip=>!tip.startsWith('Q를')).map(tip=>Object.entries(touchTips).reduce((t,[from,to])=>t.split(from).join(to),tip))
 tips.splice(0,tips.length,...told)
}

export class CenterDesk{
 private readonly root=document.createElement('section')
 private readonly title=document.createElement('h2')
 private readonly body=document.createElement('div')
 private clerk:ClerkId|null=null
 private tip=0
 private timer=0
 private chiefVisit=0
 // onGold: the new balance after a claim (the plaza's own snapshot follows soon after).
 constructor(private readonly visitChief:()=>Promise<ChiefVisit>,private readonly onGold:(gold:string)=>void=()=>{}){
  this.root.id='center-desk';this.root.hidden=true;this.root.setAttribute('role','dialog')
  const close=document.createElement('button');close.type='button';close.className='desk-close';close.textContent='✕';close.setAttribute('aria-label','닫기')
  close.onclick=()=>this.close()
  this.root.append(close,this.title,this.body)
  document.querySelector('#plaza-hud')!.append(this.root)
 }
 get open(){return !this.root.hidden}
 get who(){return this.open?this.clerk:null}
 show(clerk:ClerkId){
  this.clerk=clerk;this.root.hidden=false;this.root.dataset.clerk=clerk
  this.root.setAttribute('aria-label',{attendance:'출석봇',chief:'촌장봇',tips:'꿀팁봇'}[clerk])
  if(clerk==='attendance'){this.title.textContent='📅 출석봇 · 7일 출석 보상';this.line('출석 정보를 불러오는 중…');void this.load()}
  else if(clerk==='chief'){
   this.title.textContent='🎩 촌장봇';this.line('촌장봇이 인사하는 중…');void this.greetChief(++this.chiefVisit)
  }
  else{this.title.textContent='🍯 꿀팁봇';this.tip=Math.floor(Math.random()*tips.length);this.showTip()}
 }
 close(){this.root.hidden=true;this.clerk=null;clearInterval(this.timer)}
 private line(text:string){
  const p=document.createElement('p');p.className='desk-line';p.textContent=text
  this.body.replaceChildren(p)
 }
 private async greetChief(visit:number){
  try{
   const {line,gift}=await this.visitChief()
   if(this.clerk!=='chief'||visit!==this.chiefVisit)return
   this.line(line)
   if(gift){
    const note=document.createElement('p');note.className='desk-note'
    note.textContent=gift.received?`🎁 ${gift.name} 1개를 가방에 넣었어요.`:`🎁 ${gift.name}는 이미 가방에 있어요.`
    this.body.append(note)
   }
  }catch{
   if(this.clerk==='chief'&&visit===this.chiefVisit)this.line('촌장봇 가까이에서 잠시 뒤 다시 말을 걸어 주세요.')
  }
 }
 private showTip(){
  const p=document.createElement('p');p.className='desk-line desk-tip';p.textContent=tips[this.tip]
  const count=document.createElement('span');count.className='desk-count';count.textContent=(this.tip+1)+' / '+tips.length
  const nav=document.createElement('div');nav.className='desk-buttons'
  const prev=document.createElement('button');prev.type='button';prev.textContent='◀ 이전'
  const next=document.createElement('button');next.type='button';next.className='desk-main';next.textContent='다음 팁 ▶'
  prev.onclick=()=>{this.tip=(this.tip+tips.length-1)%tips.length;this.showTip()}
  next.onclick=()=>{this.tip=(this.tip+1)%tips.length;this.showTip()}
  nav.append(count,prev,next)
  this.body.replaceChildren(p,nav)
 }
 private async load(){
  try{
   const response=await fetch('/api/attendance',{credentials:'same-origin'})
   if(this.clerk!=='attendance')return
   if(response.status===401){this.line('출석하려면 게스트로 입장하거나 구글로 로그인해 주세요.');return}
   if(!response.ok)throw new Error(String(response.status))
   this.board(await response.json())
  }catch{if(this.clerk==='attendance')this.line('출석 정보를 불러오지 못했어요. 잠시 뒤 다시 말을 걸어 주세요.')}
 }
 private async claim(button:HTMLButtonElement){
  button.disabled=true;button.textContent='받는 중…'
  try{
   const response=await fetch('/api/attendance',{method:'POST',credentials:'same-origin'})
   const data=await response.json() as Attendance&{gold?:string}
   if(this.clerk!=='attendance')return
   if(!response.ok&&response.status!==409)throw new Error(String(response.status))
   if(data.gold)this.onGold(data.gold)
   this.board(data,response.ok?data.day:undefined)
  }catch{button.disabled=false;button.textContent='다시 시도'}
 }
 // The seven cards: taken ones stamped 수령 완료, today's lit with 출석하기, later ones waiting.
 private board(data:Attendance,justClaimed?:number){
  const today=data.claimed?data.done:data.done+1
  const grid=document.createElement('div');grid.className='desk-days'
  data.rewards.forEach((gold,i)=>{
   const day=i+1,card=document.createElement('div')
   card.className='desk-day'+(day<=data.done?' taken':'')+(day===today&&!data.claimed?' today':'')+(day===7?' last':'')+(day===justClaimed?' fresh':'')
   const label=document.createElement('span');label.className='desk-day-label';label.textContent=day+'일차'
   const coin=document.createElement('span');coin.className='desk-coin';coin.textContent=day===7?'💰':'🪙'
   const amount=document.createElement('span');amount.className='desk-gold';amount.textContent=gold+'G'
   card.append(label,coin,amount)
   if(day<=data.done){const stamp=document.createElement('span');stamp.className='desk-stamp';stamp.textContent='수령 완료';card.append(stamp)}
   grid.append(card)
  })
  const note=document.createElement('p');note.className='desk-note'
  const buttons=document.createElement('div');buttons.className='desk-buttons'
  const button=document.createElement('button');button.type='button';button.className='desk-main'
  if(data.claimed){
   button.disabled=true;button.textContent='오늘 출석 완료'
   const left=()=>{const ms=Math.max(0,data.ends-data.now-(performance.now()-opened));const h=Math.floor(ms/3600000),m=Math.floor(ms/60000)%60
    note.textContent=(justClaimed?`${data.reward}G를 받았어요! `:'')+`다음 출석까지 ${h}시간 ${m}분 (매일 오전 9시)`}
   const opened=performance.now();left();clearInterval(this.timer);this.timer=window.setInterval(left,30000)
  }else{
   button.textContent=today+'일차 출석하기 · '+data.rewards[today-1]+'G'
   button.onclick=()=>void this.claim(button)
   note.textContent=data.done?'연속 '+data.done+'일째! 하루라도 빠지면 1일차부터 다시 시작해요.':'매일 오전 9시부터 다음 날 오전 9시까지 하루 한 번 받을 수 있어요.'
  }
  buttons.append(button)
  this.body.replaceChildren(grid,note,buttons)
 }
}
