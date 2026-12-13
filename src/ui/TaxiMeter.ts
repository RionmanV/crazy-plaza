import type {TaxiView} from '../../server/shared/taxi.mjs'

// 택시: the meter at the top of the screen while you ride one (or a driver is after you), and the
// "정말 가시겠습니까?" box when a spot is picked on the map (shared/taxi.mjs, game/taxi.mjs).
const lines:Record<TaxiView['mode'],string>={
 cruise:'',pickup:'',wait:'',return:'',flee:'',
 ride:'',arrived:'도착',suspect:'미결제',chase:'추격 중!',shoot:'🔫',
}
export class TaxiMeter{
 private readonly meter=document.createElement('aside')
 private readonly ask=document.createElement('div')
 private shown=''
 private pending:[number,number]|null=null
 private confirmTimer=0
 constructor(private go:(goal:[number,number])=>void,private pay:()=>void,private clearPreview:()=>void){
  this.meter.className='taxi-meter';this.meter.hidden=true;this.meter.setAttribute('aria-live','polite')
  this.ask.className='taxi-ask';this.ask.hidden=true;this.ask.setAttribute('role','dialog');this.ask.setAttribute('aria-modal','true')
  document.body.append(this.meter,this.ask)
  window.addEventListener('keydown',e=>{
   if(this.ask.hidden&&(!this.pending||e.key!=='Escape'))return
   if(e.key==='Enter'){e.preventDefault();e.stopPropagation();this.answer(true)}
   else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();this.answer(false)}
  },true)
 }
 // A spot picked on the map while riding: asked first.
 confirm(goal:[number,number]){
  this.pending=goal
  clearTimeout(this.confirmTimer)
  this.ask.hidden=true
  // The map draws the pending flag before the dialog is shown.
  this.confirmTimer=window.setTimeout(()=>this.showConfirmation(),180)
 }
 private showConfirmation(){
  const title=document.createElement('b');title.textContent='정말 가시겠습니까?'
  const yes=document.createElement('button');yes.type='button';yes.className='taxi-yes';yes.textContent='네, 가 주세요'
  const no=document.createElement('button');no.type='button';no.className='taxi-no';no.textContent='아니요'
  yes.onclick=()=>this.answer(true);no.onclick=()=>this.answer(false)
  const acts=document.createElement('div');acts.className='taxi-acts';acts.append(yes,no)
  this.ask.replaceChildren(document.createTextNode('🚕'),title,acts);this.ask.hidden=false;yes.focus()
 }
 private answer(ok:boolean){
  clearTimeout(this.confirmTimer)
  const goal=this.pending;this.pending=null;this.ask.hidden=true;this.clearPreview()
  if(ok&&goal)this.go(goal)
 }
 // Every frame: the taxi I ride, or the one whose driver is after me.
 private paidMode=''
 private readonly payButton=(()=>{
  const b=document.createElement('button');b.type='button';b.className='taxi-pay'
  b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();if(b.disabled)return;b.disabled=true;this.paidMode=this.meter.dataset.mode??'';this.pay();setTimeout(()=>{b.disabled=false},1500)})
  b.addEventListener('click',e=>e.stopPropagation())
  return b
 })()
 update(taxi:TaxiView|null,canSetDestination=false,viewer?:string,pickupMetres?:number){
  // Short: the fare, and a word only when there is something to say (where to, paid, …).
  const riding=!!taxi&&taxi.fare>0&&['ride','arrived','suspect','chase','shoot'].includes(taxi.mode)
  const status=taxi?.paid?'결제 완료':taxi?.mode==='ride'&&!taxi.goal?(matchMedia('(pointer: coarse)').matches?'지도를 열고 목적지 길게 누르기':'M · 지도에서 목적지 우클릭'):taxi?lines[taxi.mode]:''
  const helping=!!(taxi&&canSetDestination&&taxi.passenger!==viewer)
  const pickup=pickupMetres!==undefined
  const text=taxi&&riding?`${taxi.fare}G|${status}|${taxi.mode}|${taxi.paid}|${helping}`:pickup?`${pickupMetres}m|택시가 오고 있어요`:''
  if(!canSetDestination&&this.pending)this.answer(false)
  if(text===this.shown)return
  this.shown=text;this.meter.hidden=!text
  if(!text)return
  const [fare,state]=text.split('|')
  const head=document.createElement('span');head.className='taxi-meter-head';head.textContent=pickup?'🚕 호출':'🚕 미터기'
  const money=document.createElement('b');money.className='taxi-meter-fare';money.textContent=fare
  const info=document.createElement('span');info.className='taxi-meter-info';info.textContent=state
  this.meter.dataset.mode=taxi?.mode??'pickup'
  this.meter.replaceChildren(head,...fare?[money]:[],...state?[info]:[])
  // 결제: under the meter, whenever there is a fare owed (paid, you may get out any time).
  // One button kept across redraws (the fare goes up every few metres: a new button each time
  // would lose a click made just then). Pressed on pointerdown, so a redraw cannot eat it.
  if(taxi&&riding&&!taxi.paid){
   this.payButton.textContent=helping?'대신 결제':'결제'
   if(taxi.mode!==this.paidMode)this.payButton.disabled=false
   this.meter.append(this.payButton)
  }
 }
}
