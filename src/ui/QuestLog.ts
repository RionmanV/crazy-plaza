import type {QuestEntry} from '../net/Network'

// 퀘스트 (J): the quests taken from the plaza's NPCs. 진행 중 and 완료 tabs; a quest in progress
// can be shown on the map (a gold star where it leads) or given up (the NPC offers it again);
// a finished one can be hidden from the list (this browser only).
export type QuestActions={drop:(id:number)=>void;mark:(quest:QuestEntry|null)=>void;marked:()=>number|null}
const hiddenKey='crazy-plaza-hidden-quests'
const loadHidden=()=>{try{return new Set<number>(JSON.parse(localStorage.getItem(hiddenKey)??'[]'))}catch{return new Set<number>()}}

export class QuestLog{
 private readonly panel=document.querySelector<HTMLElement>('#quest-log')!
 private readonly list=this.panel.querySelector<HTMLElement>('.quest-list')!
 private readonly tabs=Array.from(this.panel.querySelectorAll<HTMLButtonElement>('.quest-tabs button'))
 private shown:string|undefined
 private tab:'active'|'done'='active'
 private hidden=loadHidden()

 constructor(private readonly trigger:HTMLButtonElement,private readonly entries:()=>QuestEntry[],private readonly onOpen:()=>void,private readonly actions:QuestActions){
  trigger.onclick=()=>this.toggle()
  this.panel.querySelector<HTMLButtonElement>('.panel-close')!.onclick=()=>this.close()
  for(const button of this.tabs)button.onclick=()=>{this.tab=button.dataset.tab as 'active'|'done';this.shown=undefined;this.refresh()}
 }

 get open(){return !this.panel.hidden}
 toggle(){
  if(this.open){this.close();return}
  this.onOpen()
  this.panel.hidden=false
  this.trigger.setAttribute('aria-expanded','true')
  this.shown=undefined;this.refresh()
 }

 close(restoreFocus=true){
  if(!this.open)return
  this.panel.hidden=true
  this.trigger.setAttribute('aria-expanded','false')
  if(restoreFocus)this.trigger.focus()
 }

 refresh(){
  const entries=this.entries()
  // The star goes once its quest is finished, given up or gone.
  const marked=this.actions.marked()
  if(marked!==null&&!entries.some(q=>q.id===marked&&!q.done))this.actions.mark(null)
  if(!this.open)return
  const active=entries.filter(q=>!q.done),done=entries.filter(q=>q.done&&!this.hidden.has(q.id))
  const key=JSON.stringify([this.tab,entries,this.actions.marked(),[...this.hidden]])
  if(key===this.shown)return
  this.shown=key
  this.tabs.forEach(b=>{
   const on=b.dataset.tab===this.tab,count=b.dataset.tab==='active'?active.length:done.length
   b.setAttribute('aria-pressed',String(on));b.textContent=(b.dataset.tab==='active'?'진행 중':'완료')+' '+count
  })
  const shown=this.tab==='active'?active:done
  this.list.replaceChildren()
  if(!shown.length){
   const empty=document.createElement('p');empty.className='quest-empty'
   empty.textContent=this.tab==='active'
    ?(entries.length?'진행 중인 퀘스트가 없어요. 광장 주민에게 E로 말을 걸어 새 퀘스트를 받아 보세요.':'아직 받은 퀘스트가 없어요. 광장 주민에게 E로 말을 걸어 보세요.')
    :'완료한 퀘스트가 없어요.'
   this.list.append(empty);return
  }
  for(const quest of shown)this.list.append(this.card(quest))
 }

 private button(text:string,className:string,run:()=>void){
  const b=document.createElement('button');b.type='button';b.className=className;b.textContent=text;b.onclick=run;return b
 }
 private card(quest:QuestEntry){
  const card=document.createElement('article'),header=document.createElement('div')
  const title=document.createElement('h3'),state=document.createElement('span')
  const goal=document.createElement('p'),detail=document.createElement('small')
  title.textContent=quest.title
  state.textContent=quest.done?'완료':quest.repeat?'반복 · 진행 중':'진행 중'
  state.dataset.done=String(quest.done)
  goal.textContent='🎯 '+quest.goal
  const rewards=[quest.reward?quest.reward.toLocaleString('ko-KR')+'G':'',quest.rewardItem].filter(Boolean)
  detail.textContent='🧑 '+quest.giver+(rewards.length?' · 보상 '+rewards.join(' + '):'')
  header.append(title,state)
  card.append(header,goal,detail)
  const row=document.createElement('div');row.className='quest-actions'
  if(!quest.done){
   const marked=this.actions.marked()===quest.id
   card.classList.toggle('quest-marked',marked)
   row.append(this.button(marked?'⭐ 지도 표시 끄기':'📍 지도에 표시','quest-mark',()=>{this.actions.mark(marked?null:quest);this.refresh()}),
    this.button('포기','quest-drop',()=>{if(confirm(`'${quest.title}' 퀘스트를 포기할까요? 주민에게 다시 말을 걸면 또 받을 수 있어요.`)){if(this.actions.marked()===quest.id)this.actions.mark(null);this.actions.drop(quest.id)}}))
  }else row.append(this.button('목록에서 숨기기','quest-drop',()=>{
   this.hidden.add(quest.id)
   try{localStorage.setItem(hiddenKey,JSON.stringify([...this.hidden]))}catch{/* Hidden for this visit only. */}
   this.refresh()
  }))
  card.append(row)
  return card
 }
}
