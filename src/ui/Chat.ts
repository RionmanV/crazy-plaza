import {renderName} from './Title'
import type {ChatMessage} from '../net/Network'

// Chat box at the lower left. Enter opens the line (or / to start a command), Enter sends,
// Esc closes. Lines fade after a while; while the box is open all recent lines show.
// Tab (or tapping the chip before the line, on phones) switches who hears you: 전체 → 파티 (while in
// a party) → 친구 (the friend last talked with: 휴대폰 → 친구 → 💬, or who last wrote to you). Above
// the line a small label says who gets it. Party lines are marked [파티]; a friend's line that is
// not in the open 친구 대화 window shows here marked [친구].
export type ChatChannel='all'|'party'|'friend'
export type ChatTargets={party:()=>string[]|null;friend:()=>{uid:string;name:string}|null}
const fadeAfter=15000,recallFor=10*60*1000
export class Chat{
 private readonly root=document.createElement('section')
 private readonly log=document.createElement('div')
 private readonly form=document.createElement('form')
 private readonly field=document.createElement('input')
 private readonly channelChip=document.createElement('button')
 private readonly toLabel=document.createElement('div')
 private channel:ChatChannel='all'
 private lines:{element:HTMLElement;fadeAt:number;expiresAt:number}[]=[]
 private timer:number|undefined
 private active=false
 // What you sent lately, newest last: ↑ steps back through it, ↓ forward again.
 private sent:{text:string;expiresAt:number}[]=[]
 private recall=-1
 // send: a line to say; onFocus: typing started (so held movement keys get released).
 // send: the line and who for ('party', a friend's account id, or undefined for everyone).
 constructor(private readonly send:(text:string,to?:string)=>boolean,private readonly onFocus:()=>void,private readonly targets:ChatTargets={party:()=>null,friend:()=>null}){
  this.root.id='chat';this.root.setAttribute('aria-label','채팅')
  this.log.id='chat-log';this.log.setAttribute('role','log');this.log.setAttribute('aria-live','polite');this.log.tabIndex=-1
  this.field.maxLength=120;this.field.placeholder='메시지 입력 · Enter 보내기 · Esc 닫기';this.field.autocomplete='off'
  this.field.setAttribute('aria-label','채팅 메시지')
  // Phones and tablets: no Enter/Esc keys to name; the on-screen keyboard's key says 보내기, and
  // putting the keyboard away with nothing typed closes the chat.
  if(matchMedia('(pointer: coarse)').matches){
   this.field.placeholder='메시지 입력';this.field.enterKeyHint='send'
   this.field.addEventListener('blur',()=>setTimeout(()=>{if(!this.field.value.trim()&&document.activeElement!==this.field)this.close()},150))
  }
  const hint=document.createElement('button');hint.type='button';hint.id='chat-hint';hint.innerHTML='채팅 <kbd>Enter</kbd>'
  hint.onclick=()=>this.openInput()
  this.channelChip.type='button';this.channelChip.className='chat-channel';this.channelChip.tabIndex=-1
  this.channelChip.onclick=()=>{this.switchChannel();this.field.focus()}
  this.toLabel.className='chat-to';this.toLabel.hidden=true
  this.form.append(this.channelChip,this.field);this.root.append(this.log,this.toLabel,this.form,hint)
  document.querySelector('#plaza-hud')!.append(this.root)
  this.form.onsubmit=e=>{
   e.preventDefault()
   const text=this.field.value.trim()
   if(text&&!this.send(text,text.startsWith('/')?undefined:this.target()))return
   if(text){
    this.sent=this.sent.filter(line=>line.text!==text)
    this.sent.push({text,expiresAt:performance.now()+recallFor});if(this.sent.length>30)this.sent.shift()
    this.refresh()
   }
   this.recall=-1
   this.field.value='';this.close()
  }
  this.field.addEventListener('keydown',e=>{
   e.stopPropagation()
   if(e.isComposing||e.keyCode===229)return
   if(e.key==='Escape'){e.preventDefault();this.field.value='';this.close()}
   if(e.key==='Tab'){e.preventDefault();this.switchChannel()}
   if(e.key==='ArrowUp'||e.key==='ArrowDown'){
    const now=performance.now(),lines=this.sent.filter(line=>line.expiresAt>now)
    if(!lines.length)return
    e.preventDefault()
    // -1 is the fresh line; 0 the newest sent, 1 the one before, …
    if(e.key==='ArrowUp')this.recall=Math.min(lines.length-1,this.recall+1)
    else this.recall=Math.max(-1,this.recall-1)
    const text=this.recall<0?'':lines[lines.length-1-this.recall].text
    this.field.value=text;this.field.setSelectionRange(text.length,text.length)
   }
  })
  document.addEventListener('visibilitychange',()=>{if(this.active&&!document.hidden)this.refresh()})
  this.field.addEventListener('focus',()=>this.onFocus())
  this.log.addEventListener('keydown',e=>{
   e.stopPropagation()
   if(e.key==='Escape'){e.preventDefault();this.close()}
  })
  document.addEventListener('pointerdown',e=>{
   if(this.isOpen&&e.target instanceof Node&&!this.root.contains(e.target))this.close()
  })
  this.root.addEventListener('focusout',e=>{
   if(e.relatedTarget instanceof Node&&!this.root.contains(e.relatedTarget))this.close()
  })
  window.addEventListener('keydown',e=>{
   if(!this.active||this.isOpen||e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement||e.target instanceof Element&&e.target.closest('dialog'))return
   if(e.key==='Enter'||e.key==='/'){e.preventDefault();this.openInput(e.key==='/'?'/':'')}
  })
 }
 get isOpen(){return this.root.classList.contains('open')}
 setActive(active:boolean){this.active=active;if(!active){this.close();this.clear()}}
 openInput(start=''){
  if(!this.active)return
  this.refresh();this.showChannel()
  this.root.classList.add('open');this.log.tabIndex=0;this.field.value=start;this.recall=-1;this.field.focus()
  this.log.scrollTop=this.log.scrollHeight
 }
 // The channels open now: 전체 always, 파티 while in one, 친구 once there is a friend to talk to.
 private channels(){
  const list:ChatChannel[]=['all']
  if(this.targets.party())list.push('party')
  if(this.targets.friend())list.push('friend')
  return list
 }
 private target(){
  if(this.channel==='party')return 'party'
  if(this.channel==='friend')return this.targets.friend()?.uid
  return undefined
 }
 private switchChannel(){const list=this.channels();this.channel=list[(list.indexOf(this.channel)+1)%list.length];this.showChannel()}
 // Talk to this friend from the chat box (the 친구 대화 window calls this too).
 useFriend(){if(this.targets.friend()){this.channel='friend';this.showChannel()}}
 private showChannel(){
  const list=this.channels()
  if(!list.includes(this.channel))this.channel='all'
  const names=['전체','파티','친구'],at=['all','party','friend'].indexOf(this.channel)
  this.channelChip.textContent=names[at]
  const touch=matchMedia('(pointer: coarse)').matches,how=touch?'눌러서':'Tab으로'
  this.channelChip.title=list.length>1?how+' 바꾸기: '+list.map(c=>names[['all','party','friend'].indexOf(c)]).join(' → '):'파티에 들어가거나 친구와 대화하면 '+how+' 바꿀 수 있어요'
  this.channelChip.setAttribute('aria-label',names[at]+' 채팅 · '+how+' 바꾸기')
  this.root.classList.toggle('party',this.channel==='party');this.root.classList.toggle('friend',this.channel==='friend')
  // Who gets the line, just above it.
  const party=this.targets.party(),friend=this.targets.friend()
  this.toLabel.hidden=this.channel==='all'
  this.toLabel.textContent=this.channel==='party'?'🎉 파티 · '+(party?.length?party.join(', '):'나만 있어요'):this.channel==='friend'?'💬 '+(friend?.name??'')+' 님에게':''
  const hint=list.length>1?(touch?'':' · Tab '+list.map(c=>names[['all','party','friend'].indexOf(c)]).join('/')):''
  this.field.placeholder=(this.channel==='party'?'파티에게 ':this.channel==='friend'?(friend?.name??'')+' 님에게 ':'')+(touch?'메시지 입력':'메시지 입력 · Enter 보내기'+hint)
 }
 close(){this.root.classList.remove('open');this.log.tabIndex=-1;this.log.blur();this.field.blur();this.log.scrollTop=this.log.scrollHeight}
 clear(){
  window.clearTimeout(this.timer);this.timer=undefined
  this.log.replaceChildren();this.lines=[];this.sent=[]
 }
 // me: your own player id, so your own lines get your name in a different colour.
 add(messages:readonly ChatMessage[],me=''){
  const now=performance.now(),batch=document.createDocumentFragment()
  const follow=!this.isOpen||this.log.scrollHeight-this.log.clientHeight-this.log.scrollTop<8
  for(const m of messages){
   if(m.expiresAt<=now)continue
   const line=document.createElement('p');line.className='chat-line'+(m.system?' system':'')+(m.channel?' '+m.channel:'')
   if(m.channel){
    const tag=document.createElement('span');tag.className='chat-tag'
    tag.textContent=m.channel==='party'?'[파티]':me&&m.by===me&&m.peerName?'[친구 → '+m.peerName+']':'[친구]'
    line.append(tag)
   }
   if(m.npc)line.classList.add('npc')
   if(m.from){const name=document.createElement('b');renderName(name,m.from,m.title);if(me&&m.by===me)name.className='me';line.append(name)}
   line.append(document.createTextNode(m.text))
   batch.append(line);this.lines.push({element:line,fadeAt:now+fadeAfter,expiresAt:m.expiresAt})
  }
  this.log.append(batch)
  this.refresh(now)
  if(follow)this.log.scrollTop=this.log.scrollHeight
 }
 private refresh(now=performance.now()){
  window.clearTimeout(this.timer);this.timer=undefined
  this.sent=this.sent.filter(line=>line.expiresAt>now)
  let next=this.sent[0]?.expiresAt??Infinity
  this.lines=this.lines.filter(({element,fadeAt,expiresAt})=>{
   if(expiresAt<=now){element.remove();return false}
   const old=fadeAt<=now
   element.classList.toggle('old',old)
   next=Math.min(next,expiresAt,old?Infinity:fadeAt)
   return true
  })
  if(Number.isFinite(next))this.timer=window.setTimeout(()=>this.refresh(),Math.max(1,Math.ceil(next-now)))
 }
}
