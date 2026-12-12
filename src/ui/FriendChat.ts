import type {ChatMessage} from '../net/Network'

// 친구 대화: a small window for talking with one friend (휴대폰 → 친구 → 💬). Only one at a time:
// talking with another friend replaces it. Lines with any other friend (or while it is closed) show
// in the chat box as [친구], where Tab's 친구 answers the friend last talked with. Lines with each friend are kept for this visit, so
// opening the same friend again shows what was said.
const keepLines=60
type Line={from:string;text:string;mine:boolean}
export class FriendChat{
 private readonly root=document.createElement('section')
 private readonly title=document.createElement('strong')
 private readonly log=document.createElement('div')
 private readonly field=document.createElement('input')
 private readonly history=new Map<string,Line[]>()
 private peer:{uid:string;name:string}|null=null
 // The friend last talked with (the window open now, or the last one), for the chat box's 친구.
 last:{uid:string;name:string}|null=null
 constructor(private readonly send:(uid:string,text:string)=>boolean,private readonly onFocus:()=>void){
  this.root.id='friend-chat';this.root.hidden=true;this.root.setAttribute('aria-label','친구 대화')
  const head=document.createElement('header')
  const close=document.createElement('button');close.type='button';close.className='friend-chat-close';close.textContent='×';close.setAttribute('aria-label','친구 대화 닫기')
  close.onclick=()=>this.close()
  head.append(this.title,close)
  this.log.className='friend-chat-log';this.log.setAttribute('role','log');this.log.setAttribute('aria-live','polite')
  const form=document.createElement('form')
  this.field.maxLength=120;this.field.autocomplete='off';this.field.enterKeyHint='send';this.field.setAttribute('aria-label','친구에게 보낼 메시지')
  const go=document.createElement('button');go.type='submit';go.textContent='보내기'
  form.append(this.field,go)
  form.onsubmit=event=>{
   event.preventDefault()
   const text=this.field.value.trim()
   if(!text||!this.peer)return
   if(this.send(this.peer.uid,text))this.field.value=''
  }
  // Typing must not move the duck or open other windows; Esc leaves the field (a second Esc closes).
  this.root.addEventListener('keydown',event=>{
   event.stopPropagation()
   if(event.key==='Escape'){event.preventDefault();if(document.activeElement===this.field)this.field.blur();else this.close()}
  })
  this.root.addEventListener('keyup',event=>event.stopPropagation())
  this.field.addEventListener('focus',()=>this.onFocus())
  this.root.append(head,this.log,form)
  document.querySelector('#plaza-hud')!.append(this.root)
 }
 get open(){return !this.root.hidden}
 get with(){return this.peer?.uid??null}
 // Talk with this friend (the window for any other friend goes).
 show(uid:string,name:string,focus=true){
  this.peer={uid,name};this.last={uid,name};this.root.hidden=false
  this.title.textContent='💬 '+name
  this.field.placeholder=name+' 님에게 보내기'
  this.draw()
  if(focus)this.field.focus()
 }
 close(){this.root.hidden=true;this.peer=null;this.field.blur()}
 clear(){this.history.clear();this.last=null;this.close()}
 // Friend lines from the chat stream; returns those that are not for the open window.
 add(messages:readonly ChatMessage[],me:string){
  const elsewhere:ChatMessage[]=[]
  for(const m of messages){
   if(m.channel!=='friend'||!m.peer)continue
   const lines=this.history.get(m.peer)??[]
   lines.push({from:m.from,text:m.text,mine:m.by===me});if(lines.length>keepLines)lines.shift()
   this.history.set(m.peer,lines)
   if(m.by!==me||!this.last)this.last={uid:m.peer,name:m.peerName??m.from}
   if(this.peer?.uid===m.peer){if(m.peerName&&m.peerName!==this.peer.name)this.show(m.peer,m.peerName,false);else this.draw()}
   else elsewhere.push(m)
  }
  return elsewhere
 }
 private draw(){
  const lines=this.peer?this.history.get(this.peer.uid)??[]:[]
  this.log.replaceChildren(...lines.map(line=>{
   const row=document.createElement('p');row.className='friend-chat-line'+(line.mine?' mine':'')
   const name=document.createElement('b');name.textContent=line.from
   row.append(name,document.createTextNode(line.text));return row
  }))
  if(!lines.length){const empty=document.createElement('p');empty.className='friend-chat-empty';empty.textContent='인사를 건네 보세요.';this.log.append(empty)}
  this.log.scrollTop=this.log.scrollHeight
 }
}
