import type {ChatMessage} from '../net/Network'

// Chat box at the lower left. Enter opens the line (or / to start a command), Enter sends,
// Esc closes. Lines fade after a while; while the box is open all recent lines show.
const fadeAfter=15000,recallFor=10*60*1000
export class Chat{
 private readonly root=document.createElement('section')
 private readonly log=document.createElement('div')
 private readonly form=document.createElement('form')
 private readonly field=document.createElement('input')
 private lines:{element:HTMLElement;fadeAt:number;expiresAt:number}[]=[]
 private timer:number|undefined
 private active=false
 private lastSent?:{text:string;expiresAt:number}
 // send: a line to say; onFocus: typing started (so held movement keys get released).
 constructor(private readonly send:(text:string)=>boolean,private readonly onFocus:()=>void){
  this.root.id='chat';this.root.setAttribute('aria-label','채팅')
  this.log.id='chat-log';this.log.setAttribute('role','log');this.log.setAttribute('aria-live','polite');this.log.tabIndex=-1
  this.field.maxLength=120;this.field.placeholder='메시지 입력 · Enter 보내기 · Esc 닫기';this.field.autocomplete='off'
  this.field.setAttribute('aria-label','채팅 메시지')
  const hint=document.createElement('button');hint.type='button';hint.id='chat-hint';hint.innerHTML='채팅 <kbd>Enter</kbd>'
  hint.onclick=()=>this.openInput()
  this.form.append(this.field);this.root.append(this.log,this.form,hint)
  document.querySelector('#plaza-hud')!.append(this.root)
  this.form.onsubmit=e=>{
   e.preventDefault()
   const text=this.field.value.trim()
   if(text&&!this.send(text))return
   if(text){this.lastSent={text,expiresAt:performance.now()+recallFor};this.refresh()}
   this.field.value='';this.close()
  }
  this.field.addEventListener('keydown',e=>{
   e.stopPropagation()
   if(e.isComposing||e.keyCode===229)return
   if(e.key==='Escape'){e.preventDefault();this.field.value='';this.close()}
   if(e.key==='ArrowUp'&&this.lastSent&&this.lastSent.expiresAt>performance.now()){
    e.preventDefault()
    const {text}=this.lastSent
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
  this.refresh()
  this.root.classList.add('open');this.log.tabIndex=0;this.field.value=start;this.field.focus()
  this.log.scrollTop=this.log.scrollHeight
 }
 close(){this.root.classList.remove('open');this.log.tabIndex=-1;this.log.blur();this.field.blur();this.log.scrollTop=this.log.scrollHeight}
 clear(){
  window.clearTimeout(this.timer);this.timer=undefined
  this.log.replaceChildren();this.lines=[];this.lastSent=undefined
 }
 add(messages:readonly ChatMessage[]){
  const now=performance.now(),batch=document.createDocumentFragment()
  const follow=!this.isOpen||this.log.scrollHeight-this.log.clientHeight-this.log.scrollTop<8
  for(const m of messages){
   if(m.expiresAt<=now)continue
   const line=document.createElement('p');line.className='chat-line'+(m.system?' system':'')
   if(m.from){const name=document.createElement('b');name.textContent=m.from;line.append(name)}
   line.append(document.createTextNode(m.text))
   batch.append(line);this.lines.push({element:line,fadeAt:now+fadeAfter,expiresAt:m.expiresAt})
  }
  this.log.append(batch)
  this.refresh(now)
  if(follow)this.log.scrollTop=this.log.scrollHeight
 }
 private refresh(now=performance.now()){
  window.clearTimeout(this.timer);this.timer=undefined
  if(this.lastSent&&this.lastSent.expiresAt<=now)this.lastSent=undefined
  let next=this.lastSent?.expiresAt??Infinity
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
