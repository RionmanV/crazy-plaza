// A quest's ending talk (관리자 NPC 탭 → 마무리 대화): a window at the bottom of the screen showing
// one line at a time, the NPC's or the player's own ("나"). The player stands still while it is
// open (the server holds them); 다음 (or E, Space, Enter) moves on, and the last line closes it.
export type TalkLine={name:string;me:boolean;text:string;index:number;count:number}

export class TalkDialog{
 private readonly root=document.createElement('section')
 private readonly who=document.createElement('span')
 private readonly text=document.createElement('p')
 private readonly count=document.createElement('span')
 private readonly next=document.createElement('button')
 // How many times 다음 was pressed (the server counts up with it), and the line it was pressed on
 // (one press per line: a second press waits until the next line has come).
 presses=0
 private pressedOn=-1
 private shown:TalkLine|null=null
 constructor(){
  this.root.id='talk-dialog';this.root.hidden=true;this.root.setAttribute('role','dialog');this.root.setAttribute('aria-live','polite')
  this.who.className='talk-who';this.text.className='talk-text';this.count.className='talk-count'
  this.next.type='button';this.next.className='talk-next'
  this.next.onclick=()=>this.press()
  const bar=document.createElement('div');bar.className='talk-bar';bar.append(this.count,this.next)
  this.root.append(this.who,this.text,bar)
  document.querySelector('#plaza-hud')!.append(this.root)
  // E, Space and Enter move the talk on (and do nothing else while it is open).
  window.addEventListener('keydown',event=>{
   if(this.root.hidden||!['KeyE','Space','Enter','NumpadEnter'].includes(event.code))return
   event.preventDefault();event.stopImmediatePropagation()
   if(!event.repeat)this.press()
  },true)
 }
 get open(){return !this.root.hidden}
 // The line the server says is showing (null: no talk).
 show(line:TalkLine|null,me:string){
  if(!line){if(this.open){this.root.hidden=true;this.shown=null;this.pressedOn=-1}return}
  if(this.shown&&this.shown.index===line.index&&this.shown.text===line.text&&this.open)return
  this.shown=line;this.root.hidden=false
  this.root.classList.toggle('mine',line.me)
  this.who.textContent=line.me?me+' (나)':line.name
  this.text.textContent=line.text
  this.count.textContent=(line.index+1)+' / '+line.count
  this.next.textContent=line.index+1<line.count?'다음 ▶':'대화 끝'
  this.next.disabled=false
 }
 private press(){
  if(!this.shown||this.pressedOn===this.shown.index)return
  this.pressedOn=this.shown.index;this.presses++;this.next.disabled=true
 }
}
