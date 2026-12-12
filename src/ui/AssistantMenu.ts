import {ownedCars,vehicleName,type OwnedCarId} from '../../server/shared/cars.mjs'
import type {AssistantOrder,PlayerSnapshot} from '../net/Network'

// The 비서봇 window (E next to one). Without an owner: hire it. Your own: 따라와 / 기다려, 호위 on
// and off, 내 차 가져와 (pick which of your cars) and 해고. Someone else's: only who owns it.
// The server decides everything; this only sends the order and shows the robot's state.
export class AssistantMenu {
 private readonly panel=document.querySelector<HTMLElement>('#assistant-menu')!
 private readonly status=this.panel.querySelector<HTMLElement>('.assistant-status')!
 private readonly actions=this.panel.querySelector<HTMLElement>('.assistant-actions')!
 private bot='';private key='';private picking=false;private firing=false
 constructor(private readonly send:(order:AssistantOrder)=>void,private readonly myCars:()=>OwnedCarId[],private readonly gold:()=>number|null){
  this.panel.querySelector('.panel-close')!.addEventListener('click',()=>this.close())
 }
 get open(){return !this.panel.hidden}
 get who(){return this.open?this.bot:''}
 show(id:string){this.bot=id;this.picking=false;this.firing=false;this.key='';this.panel.hidden=false}
 close(){this.panel.hidden=true;this.bot=''}
 // Every frame while open: redraw only when something shown changed.
 update(bot:PlayerSnapshot|undefined){
  if(!this.open)return
  const a=bot?.assistant
  if(!bot||!a){this.close();return}
  // The hire's time left, to the minute (so the window is not redrawn every frame).
  const left=a.left!=null?Math.ceil(a.left/60000):null
  const cars=this.myCars(),key=JSON.stringify([{...a,left},cars,this.picking,this.firing,bot.hp,bot.maxHp])
  if(key===this.key)return
  this.key=key
  const hp=`체력 ${Math.max(0,Math.round(bot.hp))}/${bot.maxHp??bot.hp}`
  this.actions.replaceChildren()
  const button=(text:string,onClick:()=>void,on=false)=>{
   const b=document.createElement('button');b.type='button';b.textContent=text;if(on)b.classList.add('on');b.onclick=onClick;this.actions.append(b);return b
  }
  const order=(o:AssistantOrder['order'],car?:string)=>{this.send({id:this.bot,order:o,...(car?{car}:{})});this.picking=false;this.firing=false;this.key=''}
  if(!a.owner){
   const gold=this.gold()
   this.status.textContent=`친화 모드 · 누구에게나 우호적이에요. 고용하면 하루(24시간) 동안 따라다니며 운전·호위·차 심부름을 해요.\n고용비 ${a.price.toLocaleString('ko-KR')}G${gold!=null?` · 내 골드 ${gold.toLocaleString('ko-KR')}G`:''}\n무기: 경찰봉 · ${hp}`
   button(`고용하기 · ${a.price.toLocaleString('ko-KR')}G`,()=>order('hire'))
   return
  }
  if(!a.mine){this.status.textContent=`${a.owner}님의 비서봇이에요.\n${hp}`;return}
  const remain=left==null?'':left>=60?`${Math.floor(left/60)}시간 ${left%60}분`:`${left}분`
  this.status.textContent=`내 비서봇 · ${a.order==='stay'?'기다리는 중':'따라오는 중'}${a.guard?' · 호위 모드':''}${a.wheel?' · 같이 타면 운전':' · 운전 안 함'}\n남은 고용 시간 ${remain}\n무기: 경찰봉 · ${hp}`
  button('따라와',()=>order('follow'),a.order==='follow')
  button('기다려',()=>order('stay'),a.order==='stay')
  button(a.guard?'호위 끄기':'호위 켜기',()=>order(a.guard?'unguard':'guard'),a.guard)
  button(a.wheel?'운전대 잡기: 켬':'운전대 잡기: 끔',()=>order(a.wheel?'nowheel':'wheel'),a.wheel)
  button('내 차 가져와',()=>{this.picking=!this.picking;this.key=''},this.picking)
  button(this.firing?'정말 해고할까요?':'해고',()=>{if(this.firing)order('fire');else{this.firing=true;this.key=''}},this.firing)
  if(this.picking){
   const box=document.createElement('div');box.className='assistant-cars'
   const note=document.createElement('span')
   note.textContent=cars.length?'어떤 차를 가져올까요? 차 있는 곳까지 뛰어가서 몰고 와요 (내가 차에서 내려 있어야 해요)':'아직 내 차가 없어요.'
   box.append(note)
   for(const id of cars){
    const b=document.createElement('button');b.type='button';b.textContent=vehicleName(ownedCars[id]);b.onclick=()=>order('fetch',id);box.append(b)
   }
   this.actions.append(box)
  }
 }
}
