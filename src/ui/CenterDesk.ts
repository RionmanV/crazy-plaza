// 크레이지 센터's counter: one window, whichever bot you talk to (E across the counter).
//  출석봇: seven days of rewards like a phone game's check-in board; 출석하기 takes today's.
//  촌장봇: a greeting and, once per campaign, a gift. 꿀팁봇: tips about the game, one at a time.
import type {ClerkId} from '../../server/shared/center.mjs'
import {squareTips,mobileTips} from '../../server/shared/tips.mjs'
import type {ChiefVisit} from '../../server/shared/chief-gift.mjs'

type Attendance={done:number;claimed:boolean;rewards:number[];ends:number;now:number;day?:number;reward?:number;error?:string}

const tips=matchMedia('(pointer: coarse)').matches?mobileTips:squareTips

export class CenterDesk{
 private readonly root=document.createElement('section')
 private readonly title=document.createElement('h2')
 private readonly body=document.createElement('div')
 private clerk:ClerkId|null=null
 private tip=0
 private timer=0
 private chiefVisit=0
 // onGold: the new balance after a claim (the plaza's own snapshot follows soon after).
 constructor(private readonly visitChief:()=>Promise<ChiefVisit>,openQuests:(clerk:ClerkId)=>void,private readonly onGold:(gold:string)=>void=()=>{}){
  this.root.id='center-desk';this.root.hidden=true;this.root.setAttribute('role','dialog')
  const close=document.createElement('button');close.type='button';close.className='desk-close';close.textContent='✕';close.setAttribute('aria-label','닫기')
  close.onclick=()=>this.close()
  const quests=document.createElement('button');quests.type='button';quests.textContent='퀘스트';quests.className='desk-main'
  quests.onclick=()=>{const clerk=this.clerk;if(clerk){this.close();openQuests(clerk)}}
  this.root.append(close,this.title,this.body,quests)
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
