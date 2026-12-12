import {emotes,dances,type EmoteId} from '../../server/shared/emotes.mjs'

// 감정표현 휠: hold Y and a ring of emotes opens round the mouse; pull the mouse towards one and
// let go of Y to play it (let go in the middle: nothing). On touch (or with the mouse) a tap on
// one plays it straight away.
const radius=92,deadZone=26
export class EmoteWheel{
 private readonly root=document.createElement('div')
 private readonly items:HTMLButtonElement[]=[]
 private readonly hub=document.createElement('div')
 private readonly tabs=document.createElement('div')
 private readonly pages=[document.createElement('button'),document.createElement('button')]
 private dancing=false
 private centre={x:0,y:0}
 private chosen=-1
 constructor(private readonly play:(id:EmoteId)=>void){
  this.root.id='emote-wheel';this.root.hidden=true;this.root.setAttribute('role','menu');this.root.setAttribute('aria-label','감정표현')
  this.hub.className='emote-hub'
  this.tabs.className='emote-pages'
  this.pages.forEach((button,i)=>{
   button.type='button';button.textContent=i?'댄스 →':'← 감정표현'
   button.addEventListener('click',()=>{this.dancing=i===1;this.chosen=-1;this.drawPage()})
   this.tabs.append(button)
  })
  this.root.append(this.hub,this.tabs)
  document.body.append(this.root)
  this.drawPage()
  window.addEventListener('pointermove',e=>{
   if(!this.isOpen)return
   if(e.target instanceof Node&&this.tabs.contains(e.target)){this.chosen=-1;this.mark()}
   else this.aim(e.clientX,e.clientY)
  })
  window.addEventListener('pointerdown',e=>{
   if(!this.isOpen||e.button!==2)return
   e.preventDefault();e.stopImmediatePropagation()
  },true)
  window.addEventListener('contextmenu',e=>{
   if(!this.isOpen)return
   e.preventDefault();e.stopImmediatePropagation()
  },true)
 }
 private get moves(){return this.dancing?dances:emotes}
 private drawPage(){
  this.hub.textContent=this.dancing?'댄스':'감정표현'
  this.root.classList.toggle('dance-page',this.dancing)
  this.pages.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===Number(this.dancing))))
  this.root.setAttribute('aria-label',this.hub.textContent)
  this.items.splice(0).forEach(item=>item.remove())
  const moves=this.moves
  moves.forEach((emote,i)=>{
   const angle=i/moves.length*Math.PI*2-Math.PI/2
   const item=document.createElement('button');item.type='button';item.className='emote-item';item.setAttribute('role','menuitem')
   item.style.left=Math.cos(angle)*radius+'px';item.style.top=Math.sin(angle)*radius+'px'
   item.innerHTML=`<span>${emote.pop}</span><b>${emote.name}</b>`
   item.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();e.stopPropagation();this.chosen=i;this.close(true)})
   this.root.append(item);this.items.push(item)
  })
 }
 get isOpen(){return !this.root.hidden}
 // Opens centred on the mouse (kept on screen), or in the middle of the screen.
 open(x=innerWidth/2,y=innerHeight/2){
  const margin=radius+48
  this.centre={x:Math.max(margin,Math.min(innerWidth-margin,x)),y:Math.max(margin-8,Math.min(innerHeight-158,y))}
  this.root.style.left=this.centre.x+'px';this.root.style.top=this.centre.y+'px'
  this.chosen=-1;this.dancing=false;this.drawPage();this.root.hidden=false
 }
 // play: false just closes it (Esc, the window losing focus).
 close(play=true){
  if(this.root.hidden)return
  this.root.hidden=true
  if(play&&this.chosen>=0)this.play(this.moves[this.chosen].id)
  this.chosen=-1
 }
 toggle(){if(this.isOpen)this.close(false);else this.open()}
 private aim(x:number,y:number){
  const dx=x-this.centre.x,dy=y-this.centre.y
  if(Math.hypot(dx,dy)<deadZone)this.chosen=-1
  else{
   const turn=(Math.atan2(dy,dx)+Math.PI/2+Math.PI*2)%(Math.PI*2)
   this.chosen=Math.round(turn/(Math.PI*2)*this.moves.length)%this.moves.length
  }
  this.mark()
 }
 private mark(){this.items.forEach((item,i)=>item.classList.toggle('chosen',i===this.chosen))}
}
