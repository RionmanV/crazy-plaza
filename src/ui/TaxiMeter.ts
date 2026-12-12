import type {TaxiView} from '../../server/shared/taxi.mjs'

// 택시: the meter at the top of the screen while you ride one (or a driver is after you), and the
// "정말 가시겠습니까?" box when a spot is picked on the map (shared/taxi.mjs, game/taxi.mjs).
const lines:Record<TaxiView['mode'],string>={
 cruise:'',pickup:'',wait:'',return:'',
 ride:'주행 중',arrived:'도착 · 결제 완료',suspect:'손님? 요금을 안 내셨어요',chase:'기사님이 쫓아와요!',shoot:'기사님이 AK-47을 꺼냈어요!',
}
export class TaxiMeter{
 private readonly meter=document.createElement('aside')
 private readonly ask=document.createElement('div')
 private shown=''
 private pending:[number,number]|null=null
 constructor(private go:(goal:[number,number])=>void){
  this.meter.className='taxi-meter';this.meter.hidden=true;this.meter.setAttribute('aria-live','polite')
  this.ask.className='taxi-ask';this.ask.hidden=true;this.ask.setAttribute('role','dialog');this.ask.setAttribute('aria-modal','true')
  document.body.append(this.meter,this.ask)
  window.addEventListener('keydown',e=>{
   if(this.ask.hidden)return
   if(e.key==='Enter'){e.preventDefault();e.stopPropagation();this.answer(true)}
   else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();this.answer(false)}
  },true)
 }
 // A spot picked on the map while riding: asked first.
 confirm(goal:[number,number]){
  this.pending=goal
  const title=document.createElement('b');title.textContent='정말 가시겠습니까?'
  const where=document.createElement('small');where.textContent=`목적지 (${Math.round(goal[0])}, ${Math.round(goal[1])}) · 미터기 요금이 나와요`
  const yes=document.createElement('button');yes.type='button';yes.className='taxi-yes';yes.textContent='네, 가 주세요'
  const no=document.createElement('button');no.type='button';no.className='taxi-no';no.textContent='아니요'
  yes.onclick=()=>this.answer(true);no.onclick=()=>this.answer(false)
  const acts=document.createElement('div');acts.className='taxi-acts';acts.append(yes,no)
  this.ask.replaceChildren(document.createTextNode('🚕'),title,where,acts);this.ask.hidden=false;yes.focus()
 }
 private answer(ok:boolean){
  const goal=this.pending;this.pending=null;this.ask.hidden=true
  if(ok&&goal)this.go(goal)
 }
 // Every frame: the taxi I ride, or the one whose driver is after me.
 update(taxi:TaxiView|null){
  const text=taxi&&lines[taxi.mode]?`${taxi.fare}G|${lines[taxi.mode]}|${taxi.goal?`→ (${taxi.goal[0]}, ${taxi.goal[1]})`:'지도(M)에서 우클릭해 목적지를 정해 주세요'}|${taxi.mode}`:''
  if(!taxi&&!this.ask.hidden)this.answer(false)
  if(text===this.shown)return
  this.shown=text;this.meter.hidden=!text
  if(!text||!taxi)return
  const [fare,state,goal]=text.split('|')
  const head=document.createElement('span');head.className='taxi-meter-head';head.textContent='🚕 미터기'
  const money=document.createElement('b');money.className='taxi-meter-fare';money.textContent=fare
  const info=document.createElement('span');info.className='taxi-meter-info';info.textContent=state+' · '+goal
  this.meter.dataset.mode=taxi.mode
  this.meter.replaceChildren(head,money,info)
 }
}
