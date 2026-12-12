// A small question window in the middle of the screen (코코아 할머니, 구세군, 자선냄비).
// yes: the button that says yes (left out: only the closing button).
type AskOptions={id:string;title:string;line:string;yes?:string;no:string}
export class AskBox{
 private readonly root=document.createElement('section')
 private readonly lines=document.createElement('div')
 constructor(options:AskOptions,onAccept?:()=>void){
  this.root.id=options.id;this.root.className='ask-box';this.root.hidden=true;this.root.setAttribute('role','dialog');this.root.setAttribute('aria-label',options.title.replace(/^\S+\s/,''))
  const title=document.createElement('h2');title.textContent=options.title
  this.setLines([options.line])
  const buttons=document.createElement('div');buttons.className='cocoa-buttons'
  if(options.yes){
   const yes=document.createElement('button');yes.type='button';yes.className='cocoa-yes';yes.textContent=options.yes
   yes.onclick=()=>{onAccept?.();this.close()}
   buttons.append(yes)
  }
  const no=document.createElement('button');no.type='button';no.textContent=options.no
  no.onclick=()=>this.close()
  buttons.append(no)
  this.root.append(title,this.lines,buttons)
  document.querySelector('#plaza-hud')!.append(this.root)
 }
 setLines(lines:string[]){
  this.lines.replaceChildren(...lines.map(text=>{const p=document.createElement('p');p.className='shop-line';p.textContent=text;return p}))
 }
 get open(){return !this.root.hidden}
 show(){this.root.hidden=false}
 close(){this.root.hidden=true}
}
// 코코아 할머니's question: "코코아 한잔 줄까?" with 수락 / 거절. Shaped like the shop window.
export class CocoaAsk extends AskBox{
 constructor(onAccept:()=>void){
  super({id:'cocoa-ask',title:'☕ 코코아 할머니',line:'아이고, 추운데 고생이 많구나. 코코아 한잔 줄까?',yes:'수락',no:'거절'},onAccept)
 }
}
