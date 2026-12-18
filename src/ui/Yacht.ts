import {yacht,yachtCats,yachtScore} from '../../server/shared/boardgames.mjs'
import {YachtTable,tossDuration} from './YachtTable'
import './Yacht.css'
import type {YachtView,PlayerSnapshot} from '../net/Network'

// 야추 다이스 window (보드게임 카페, shared/boardgames.mjs): opens while you sit at the 야추 table.
// The five dice on the left (click one, or 1~5, to keep it between rolls; Space rolls), every
// player's score card on the right — on your turn your empty boxes show what the dice would
// make there; click one to fill it. The server runs the game; this only shows it.
// Phones and tablets: no keys to name.
const touch=matchMedia('(pointer: coarse)').matches
export class YachtWindow{
 private readonly root=document.createElement('section')
 private readonly status=document.createElement('p')
 private readonly dice=document.createElement('div')
 private readonly roll=document.createElement('button')
 private readonly start=document.createElement('button')
 private readonly news=document.createElement('p')
 private readonly card=document.createElement('table')
 private buttons:HTMLButtonElement[]=[]
 private board?:YachtTable
 private view:YachtView|null=null
 private rollSeen=-1
 private rollingUntil=0
 private lastSeen=0
 private newsUntil=0
 constructor(private readonly onAct:(act:string)=>void,private readonly onStart:()=>void,private readonly onRoll:()=>void,private readonly onClose:()=>void){
  this.root.id='yacht-dice';this.root.hidden=true;this.root.setAttribute('role','dialog');this.root.setAttribute('aria-label','야추 다이스')
  const title=document.createElement('h2');title.textContent='야추 다이스'
  this.status.className='yd-status'
  this.dice.className='yd-dice'
  for(let i=0;i<5;i++){
   const die=document.createElement('button');die.type='button';die.className='yd-die';die.title=(i+1)+'번 주사위 남기기 ('+(i+1)+')'
   die.textContent=String(i+1)
   die.onclick=()=>this.hold(i)
   this.buttons.push(die);this.dice.append(die)
  }
  this.roll.type='button';this.roll.className='yd-roll'
  this.roll.onclick=()=>this.rollDice()
  this.start.type='button';this.start.className='yd-start'
  this.start.onclick=()=>{if(this.view?.canStart)this.onStart()}
  this.news.className='yd-news';this.news.setAttribute('aria-live','polite')
  this.card.className='yd-card'
  const help=document.createElement('p');help.className='yd-help'
  help.textContent='내 차례에 주사위를 3번까지 굴려요'+(touch?'':'(Space)')+'. 굴린 뒤 남길 주사위를 누르면'+(touch?'':'(1~5)')+' 그 주사위는 다시 굴리지 않아요. 점수표의 빈 칸 하나를 눌러 점수를 적으면 차례가 끝나요. 1~6 칸 합이 '+yacht.bonusAt+'점 이상이면 보너스 +'+yacht.bonus+'. 12칸을 다 채우면 끝, 점수가 가장 높은 사람이 이겨요. 혼자서도 할 수 있어요.'
  const left=document.createElement('div');left.className='yd-left'
  left.append(this.dice,this.roll,this.start,this.news,help)
  const right=document.createElement('div');right.className='yd-right';right.append(this.card)
  const body=document.createElement('div');body.className='yd-body';body.append(left,right)
  // ✕: stand up from the table (the same as E), which closes this window.
  const close=document.createElement('button');close.type='button';close.className='board-close';close.textContent='✕'
  close.setAttribute('aria-label','야추 다이스 닫기 (자리에서 일어나기)');close.title='닫기 · 자리에서 일어나기'+(touch?'':' (E)')
  close.onclick=()=>this.onClose()
  const head=document.createElement('header');head.append(title,this.status,close)
  this.root.append(head,body)
  document.querySelector('#plaza-hud')!.append(this.root)
  window.addEventListener('keydown',event=>{
   if(this.root.hidden||event.repeat)return
   const target=event.target as HTMLElement|null
   if(target&&(target.tagName==='INPUT'||target.tagName==='TEXTAREA'))return
   if(event.code==='Space'){event.preventDefault();event.stopImmediatePropagation();this.rollDice()}
   else if(/^Digit[1-5]$/.test(event.code)&&this.myTurn()){event.preventDefault();event.stopImmediatePropagation();this.hold(+event.code.slice(5)-1)}
  },true)
 }
 get open(){return !this.root.hidden}
 private myTurn(){return this.view?.phase==='playing'&&!!this.view.players.find(p=>p.me&&p.turn)}
 private rollDice(){if(performance.now()>=this.rollingUntil&&this.myTurn()&&this.view!.rollsLeft>0)this.onAct('roll')}
 private hold(i:number){if(performance.now()>=this.rollingUntil&&this.myTurn()&&this.view!.rolls>0&&this.view!.rollsLeft>0)this.onAct('hold:'+i)}
 update(view:YachtView|null,now:number,players:PlayerSnapshot[]){
  if(!view){
   if(this.view){
    this.board?.reset();this.view=null;this.root.hidden=true;this.news.textContent=''
    this.rollSeen=-1;this.lastSeen=0;this.rollingUntil=0
   }
   return
  }
  const previous=this.view
  this.view=view
  if(this.root.hidden)this.root.hidden=false
  const buttons=this.buttons
  this.board??=new YachtTable(this.dice,buttons)
  const playing=view.phase==='playing',turn=view.players.find(p=>p.turn),mine=this.myTurn()
  const host=view.host?'방장('+view.host.name+')':''
  this.status.textContent=view.phase==='waiting'?(view.host?.me?view.seated+'명 · 게임 시작을 눌러요 (혼자서도 돼요)':host+'이 시작하기를 기다리는 중 · '+view.seated+'명')
   :view.phase==='over'?(view.winner?'🏆 '+view.winner.name+(view.winner.tie?' 공동 1등! ':' 승리! ')+view.winner.total+'점':'게임 끝')
   :'라운드 '+view.round+'/'+view.rounds+' · '+(turn?(turn.me?'내 차례!':turn.name+' 차례'):'')+(turn?' · '+Math.ceil(view.turnLeft/1000)+'초':'')
  // A new roll: the dice that were not kept tumble for a moment.
  const fresh=view.rollSeq!==this.rollSeen&&this.rollSeen>=0&&playing&&view.rolls>0
  if(fresh){this.rollingUntil=now+tossDuration;this.onRoll()}
  if(!playing||!view.rolls)this.rollingUntil=0
  this.rollSeen=view.rollSeq
  const rolling=now<this.rollingUntil
  this.board.update(view,players,1-Math.max(0,this.rollingUntil-now)/tossDuration,fresh)
  if(now>this.newsUntil&&this.news.textContent)this.news.textContent=''
  if(previous===view&&this.dice.classList.contains('rolling')===rolling)return
  this.dice.classList.toggle('rolling',rolling)
  buttons.forEach((die,i)=>{
   const held=playing&&view.held[i]
   die.classList.toggle('held',held)
   die.disabled=rolling||!mine||view.rolls===0||view.rollsLeft===0
   die.setAttribute('aria-pressed',String(held))
   die.setAttribute('aria-label',(i+1)+'번 주사위'+(view.rolls&&!rolling?' · '+view.dice[i]+'점':'')+(held?' · 남기기 해제':' · 남기기'))
  })
  this.roll.textContent=rolling?'굴리는 중…':view.rolls===0?(touch?'🎲 굴리기':'🎲 굴리기 (Space)'):'🎲 다시 굴리기 · '+view.rollsLeft+'번 남음'
  this.roll.disabled=rolling||!mine||view.rollsLeft===0
  this.roll.hidden=!playing
  this.start.hidden=!view.canStart
  this.start.textContent=view.phase==='over'?'▶ 다시 시작':'▶ 게임 시작'
  this.table(view,mine&&view.rolls>0&&!rolling)
  if(view.last&&view.last.seq!==this.lastSeen){
   this.lastSeen=view.last.seq;this.newsUntil=now+yacht.scoreShow
   const cat=yachtCats.find(c=>c.id===view.last!.cat)
   this.news.textContent=(view.last.me?'내가':view.last.name+'님이')+' '+(cat?.name??'')+' 칸에 '+view.last.points+'점'+(view.last.cat==='yacht'&&view.last.points?' — 🎉 야추!':'')
  }
 }
 // Rows: the twelve boxes (with the bonus after the 1~6 ones) and the total; a column each.
 private tableKey=''
 private table(view:YachtView,pick:boolean){
  // Built again only when something on it changed (a click needs the same cell under it).
  const key=JSON.stringify([pick,view.dice,view.host?.id,view.players])
  if(key===this.tableKey)return
  this.tableKey=key
  const head=document.createElement('tr')
  head.append(document.createElement('th'))
  for(const p of view.players){
   const th=document.createElement('th');th.textContent=(view.host?.id===p.id?'👑 ':'')+p.name+(p.me?' (나)':'')
   th.classList.toggle('turn',p.turn);th.classList.toggle('out',p.out);if(p.out)th.title=p.left?'나감':'탈락'
   head.append(th)
  }
  const rows=[head]
  const cell=(text:string,cls='')=>{const td=document.createElement('td');td.textContent=text;if(cls)td.className=cls;return td}
  for(const cat of yachtCats){
   const tr=document.createElement('tr')
   const name=document.createElement('th');name.textContent=cat.upper?'⚀⚁⚂⚃⚄⚅'[cat.upper-1]+' '+cat.name:cat.name;if(cat.help)name.title=cat.help
   tr.append(name)
   for(const p of view.players){
    const got=p.scores[cat.id]
    if(got!=null){tr.append(cell(String(got),'done'));continue}
    if(pick&&p.me&&p.turn){
     const td=cell(String(yachtScore(cat.id,view.dice)),'pick');td.title=cat.name+' 칸에 적기'
     td.onclick=()=>{if(this.myTurn())this.onAct('score:'+cat.id)}
     tr.append(td);continue
    }
    tr.append(cell(''))
   }
   rows.push(tr)
   if(cat.id==='sixes'){
    const bonus=document.createElement('tr');bonus.className='sub'
    const th=document.createElement('th');th.textContent='보너스 ('+yacht.bonusAt+'↑ +'+yacht.bonus+')';bonus.append(th)
    for(const p of view.players)bonus.append(cell(p.bonus?'+'+p.bonus:p.upper+'/'+yacht.bonusAt))
    rows.push(bonus)
   }
  }
  const total=document.createElement('tr');total.className='total'
  const th=document.createElement('th');th.textContent='합계';total.append(th)
  for(const p of view.players)total.append(cell(String(p.total)))
  rows.push(total)
  this.card.replaceChildren(...rows)
 }
}
