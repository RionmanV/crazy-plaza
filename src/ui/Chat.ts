import type {ChatMessage} from '../net/Network'

// Chat box left of the minimap. Enter opens the line (or / to start a command), Enter sends,
// Esc closes. Lines fade after a while; while the box is open all recent lines show.
const fadeAfter=15000,keep=60
export class Chat{
 private readonly root=document.createElement('section')
 private readonly log=document.createElement('div')
 private readonly form=document.createElement('form')
 private readonly field=document.createElement('input')
 private readonly lines:{element:HTMLElement;at:number}[]=[]
 private readonly seen=new Set<number>()
 private active=false
 // send: a line to say; onFocus: typing started (so held movement keys get released).
 constructor(private readonly send:(text:string)=>void,private readonly onFocus:()=>void){
  this.root.id='chat';this.root.setAttribute('aria-label','채팅')
  this.log.id='chat-log';this.log.setAttribute('role','log');this.log.setAttribute('aria-live','polite')
  this.field.maxLength=120;this.field.placeholder='메시지 입력 · Enter 보내기 · Esc 닫기';this.field.autocomplete='off'
  this.field.setAttribute('aria-label','채팅 메시지')
  const hint=document.createElement('button');hint.type='button';hint.id='chat-hint';hint.innerHTML='채팅 <kbd>Enter</kbd>'
  hint.onclick=()=>this.openInput()
  this.form.append(this.field);this.root.append(this.log,this.form,hint)
  document.querySelector('#plaza-hud')!.append(this.root)
  this.form.onsubmit=e=>{
   e.preventDefault()
   const text=this.field.value.trim()
   if(text)this.send(text)
   this.field.value='';this.close()
  }
  this.field.addEventListener('keydown',e=>{
   e.stopPropagation()
   if(e.key==='Escape'){e.preventDefault();this.field.value='';this.close()}
  })
  this.field.addEventListener('focus',()=>this.onFocus())
  this.field.addEventListener('blur',()=>this.root.classList.remove('open'))
  window.addEventListener('keydown',e=>{
   if(!this.active||this.isOpen||e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement)return
   if(e.key==='Enter'||e.key==='/'){e.preventDefault();this.openInput(e.key==='/'?'/':'')}
  })
 }
 get isOpen(){return this.root.classList.contains('open')}
 setActive(active:boolean){this.active=active;if(!active){this.close();this.clear()}}
 openInput(start=''){
  if(!this.active)return
  this.root.classList.add('open');this.field.value=start;this.field.focus()
  this.log.scrollTop=this.log.scrollHeight
 }
 close(){this.root.classList.remove('open');this.field.blur();this.log.scrollTop=this.log.scrollHeight}
 clear(){this.log.replaceChildren();this.lines.length=0;this.seen.clear()}
 add(messages:readonly ChatMessage[]){
  for(const m of messages){
   if(this.seen.has(m.id))continue
   this.seen.add(m.id)
   const line=document.createElement('p');line.className='chat-line'+(m.system?' system':'')
   if(m.from){const name=document.createElement('b');name.textContent=m.from;line.append(name)}
   line.append(document.createTextNode(m.text))
   this.log.append(line);this.lines.push({element:line,at:performance.now()})
   if(this.lines.length>keep){this.lines.shift()!.element.remove()}
  }
  this.log.scrollTop=this.log.scrollHeight
 }
 update(now:number){
  for(const {element,at} of this.lines)element.classList.toggle('old',now-at>fadeAfter)
 }
}
