import {fruits,halli} from '../../server/shared/boardgames.mjs'
import type {HalliView as BoardView,BoardCard} from '../net/Network'

// 할리갈리 window (보드게임 카페, shared/boardgames.mjs): opens while you sit at the 할리갈리
// table. Every player's face-up card round the bell in the middle; Space flips your card on your
// turn, B (or a click on the bell) rings it. The server runs the game; this only shows it.
const fruitOf=(id:string)=>fruits.find(f=>f.id===id)!
// Phones and tablets: no keys to name.
const touch=matchMedia('(pointer: coarse)').matches
export class HalliGalliWindow{
 private readonly root=document.createElement('section')
 private readonly status=document.createElement('p')
 private readonly seats=document.createElement('div')
 private readonly bell=document.createElement('button')
 private readonly flip=document.createElement('button')
 private readonly start=document.createElement('button')
 private readonly news=document.createElement('p')
 private view:BoardView|null=null
 private bellSeen=0
 private newsUntil=0
 constructor(private readonly onFlip:()=>void,private readonly onRing:()=>void,private readonly onStart:()=>void,private readonly onBell:(ok:boolean)=>void,private readonly onClose:()=>void){
  this.root.id='halli-galli';this.root.hidden=true;this.root.setAttribute('role','dialog');this.root.setAttribute('aria-label','할리갈리')
  const title=document.createElement('h2');title.textContent='🔔 할리갈리'
  this.status.className='hg-status'
  this.seats.className='hg-seats'
  this.bell.type='button';this.bell.className='hg-bell';this.bell.innerHTML='🔔<small>종 치기 (B)</small>'
  this.bell.onclick=()=>this.ring()
  this.flip.type='button';this.flip.className='hg-flip';this.flip.textContent=touch?'카드 뒤집기':'카드 뒤집기 (Space)'
  this.flip.onclick=()=>this.turnCard()
  this.start.type='button';this.start.className='hg-start';this.start.textContent='▶ 게임 시작'
  this.start.onclick=()=>{if(this.view?.canStart)this.onStart()}
  this.news.className='hg-news';this.news.setAttribute('aria-live','polite')
  const middle=document.createElement('div');middle.className='hg-middle';middle.append(this.bell,this.flip)
  const help=document.createElement('p');help.className='hg-help'
  help.textContent='먼저 앉은 사람이 방장이에요. 방장이 시작을 눌러야 시작해요. 같은 과일이 딱 5개 보이면 먼저 종을 친 사람이 펼친 카드를 모두 가져가요. 틀리게 치면 모두에게 1장씩! 카드는 뒤집는 데 잠깐 걸리고 모두에게 동시에 보여요(보이기 전에 치면 틀린 종). 카드가 다 떨어지면 탈락, 마지막까지 남으면 승리. '+(touch?'일어나면':'일어나면(E)')+' 게임에서 빠져요.'
  // ✕: stand up from the table (the same as E), which closes this window.
  const close=document.createElement('button');close.type='button';close.className='board-close';close.textContent='✕'
  close.setAttribute('aria-label','할리갈리 닫기 (자리에서 일어나기)');close.title='닫기 · 자리에서 일어나기'+(touch?'':' (E)')
  close.onclick=()=>this.onClose()
  this.root.append(close,title,this.status,this.seats,this.start,middle,this.news,help)
  document.querySelector('#plaza-hud')!.append(this.root)
  window.addEventListener('keydown',event=>{
   if(this.root.hidden||event.repeat)return
   const target=event.target as HTMLElement|null
   if(target&&(target.tagName==='INPUT'||target.tagName==='TEXTAREA'))return
   if(event.code==='Space'){event.preventDefault();event.stopImmediatePropagation();this.turnCard()}
   else if(event.code==='KeyB'){event.preventDefault();event.stopImmediatePropagation();this.ring()}
  },true)
 }
 get open(){return !this.root.hidden}
 private myTurn(){return this.view?.phase==='playing'&&!!this.view.players.find(p=>p.me&&p.turn)}
 private turnCard(){if(this.myTurn()&&!this.view!.flipIn)this.onFlip()}
 private lateShown=false
 private ring(){if(this.view?.phase==='playing'&&this.view.players.some(p=>p.me&&!p.out))this.onRing()}
 private card(top:BoardCard|null){
  const face=document.createElement('div');face.className='hg-card'
  if(!top){face.classList.add('empty');face.textContent='—';return face}
  const fruit=fruitOf(top.fruit)
  face.dataset.fruit=fruit.id;face.style.borderColor=fruit.color;face.title=fruit.name+' '+top.count+'개'
  for(let i=0;i<top.count;i++){const f=document.createElement('span');f.textContent=fruit.icon;face.append(f)}
  face.classList.add('n'+top.count)
  return face
 }
 update(view:BoardView|null,now:number){
  this.view=view
  if(!view){this.root.hidden=true;return}
  this.root.hidden=false
  const playing=view.phase==='playing'
  const turn=view.players.find(p=>p.turn)
  const host=view.host?'방장('+view.host.name+')':''
  this.status.textContent=view.phase==='waiting'?(view.seated<halli.minPlayers?'다른 사람을 기다리는 중… ('+halli.minPlayers+'명부터, 지금 '+view.seated+'명)':view.host?.me?view.seated+'명 모였어요! 게임 시작을 눌러요':host+'이 시작하기를 기다리는 중 · '+view.seated+'명')
   :view.phase==='over'?(view.winner?'🏆 '+view.winner.name+' 승리! (카드 '+view.winner.cards+'장)':'게임 끝')
   :turn?(turn.me?(touch?'내 차례! 카드 뒤집기를 눌러요':'내 차례! Space로 카드를 뒤집어요'):turn.name+' 차례'):'진행 중'
  this.seats.replaceChildren(...view.players.map(p=>{
   const seat=document.createElement('div');seat.className='hg-seat'
   seat.classList.toggle('me',p.me);seat.classList.toggle('turn',p.turn);seat.classList.toggle('out',p.out)
   const name=document.createElement('b');name.textContent=(view.host?.id===p.id?'👑 ':'')+p.name+(p.me?' (나)':'')
   const count=document.createElement('small')
   count.textContent=p.out?(p.left?'나감':'탈락'):playing||view.phase==='over'?'남은 '+p.closed+' · 낸 '+p.open:'준비'
   const face=this.card(p.top)
   // A card on its way over: everyone sees it land at the same moment.
   if(p.flipping){face.classList.add('flipping');face.title='뒤집는 중…'}
   seat.append(name,face,count)
   return seat
  }))
  this.flip.disabled=!this.myTurn()||view.flipIn>0
  this.start.hidden=!view.canStart
  this.start.textContent=view.phase==='over'?'▶ 다시 시작':'▶ 게임 시작'
  this.bell.disabled=!playing||!view.players.some(p=>p.me&&!p.out)
  if(view.bell&&view.bell.seq!==this.bellSeen){
   this.bellSeen=view.bell.seq;this.newsUntil=now+halli.bellShow
   const who=view.bell.me?'내가':view.bell.name+'님이'
   this.news.textContent=view.bell.ok?'🔔 '+who+' 종을 쳤어요! '+fruitOf(view.bell.fruit!).icon+' 5개 — 펼친 카드를 모두 가져가요':'🔔 땡! '+who+' 잘못 쳤어요 — 모두에게 1장씩 줘요'
   this.news.dataset.ok=String(view.bell.ok)
   this.root.classList.remove('rang');void this.root.offsetWidth;this.root.classList.add('rang')
   this.onBell(view.bell.ok)
  }
  // Rang just after someone else took the cards: only late, no penalty.
  if(view.late&&!this.lateShown){this.news.textContent='😅 아깝다! 한발 늦었어요 (벌칙 없음)';this.news.dataset.ok='true';this.newsUntil=now+halli.bellShow}
  this.lateShown=view.late
  if(now>this.newsUntil&&this.news.textContent){this.news.textContent=''}
 }
}
