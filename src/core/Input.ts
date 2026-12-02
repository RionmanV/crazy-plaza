import {Vector2} from 'three'
const shortcuts=new Set(['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','ControlLeft','ControlRight','Space',
 'KeyE','KeyI','KeyK','KeyM','Escape','KeyH','Digit1','Digit2','Digit3'])
export interface InputHandlers {map:()=>void;help:()=>void;escape:()=>void;inventory:()=>void;skills:()=>void;use:()=>void;cast:(slot:number)=>void;seat:(slot:number)=>boolean}
export class Input {
 readonly keys=new Set<string>()
 readonly pointer=new Vector2()
 hasPointer=false
 private attacks=false
 private toolUses=false
 private attackPointer=-1
 private climbPointer=-1
 private descendPointer=-1
 get climbHeld(){return this.keys.has('Space')||this.climbPointer!==-1}
 get descendHeld(){return this.keys.has('ControlLeft')||this.keys.has('ControlRight')||this.descendPointer!==-1}
 get attackHeld(){return this.attackPointer!==-1}
 private dodges=false
 private jumps=false
 private active=false
 private selected=-1
 private jumpButton?:HTMLButtonElement
 showHorn(active:boolean){const button=this.jumpButton;if(button){const text=active?'경적':'점프';if(button.textContent!==text)button.textContent=text}}
 constructor(canvas:HTMLCanvasElement,handlers:InputHandlers) {
  const move=(e:PointerEvent)=>{
   const r=canvas.getBoundingClientRect()
   this.pointer.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2)
   this.hasPointer=true
  }
  canvas.addEventListener('pointermove',move)
  canvas.addEventListener('pointerdown',e=>{if(!this.active)return;move(e);if(e.pointerType==='touch'&&this.selected>=0){handlers.cast(this.selected);select(-1)}else if(e.button===0){this.attacks=true;this.attackPointer=e.pointerId}else if(e.button===2)this.toolUses=true})
  const releaseAttack=(e:PointerEvent)=>{if(e.pointerId===this.attackPointer)this.attackPointer=-1;if(e.pointerId===this.climbPointer)this.climbPointer=-1;if(e.pointerId===this.descendPointer)this.descendPointer=-1}
  window.addEventListener('pointerup',releaseAttack)
  window.addEventListener('pointercancel',releaseAttack)
  canvas.addEventListener('contextmenu',e=>{if(this.active)e.preventDefault()})

  const select=(n:number)=>{this.selected=n;document.querySelectorAll('.slot.skill').forEach((e,i)=>e.classList.toggle('aiming',i===n))}
  for(let i=0;i<3;i++)document.querySelector('#slot-skill-'+(i+1))!.addEventListener('click',()=>select(this.selected===i?-1:i))
  const ui=document.createElement('div');ui.id='touch-controls';ui.hidden=true
  ui.innerHTML='<div id="joystick"><i></i></div><div class="touch-actions"><button data-key="use">탑승·사용</button><button data-key="jump">점프</button><button data-key="dodge">구르기</button><button data-key="attack">공격</button><button data-key="tool">도구</button></div><p>가로 화면으로 돌려 플레이하세요</p>'
  document.body.append(ui)
  this.jumpButton=ui.querySelector<HTMLButtonElement>('[data-key="jump"]')!
  ui.querySelectorAll('button').forEach(b=>b.onpointerdown=e=>{e.preventDefault();if(!this.active)return;if(b.dataset.key==='use')handlers.use();if(b.dataset.key==='jump'){this.jumps=true;this.climbPointer=e.pointerId;b.setPointerCapture(e.pointerId)}if(b.dataset.key==='dodge'){this.dodges=true;this.descendPointer=e.pointerId;b.setPointerCapture(e.pointerId)}if(b.dataset.key==='tool')this.toolUses=true;if(b.dataset.key==='attack'){this.attacks=true;this.attackPointer=e.pointerId;b.setPointerCapture(e.pointerId)}})
  const stick=ui.querySelector<HTMLElement>('#joystick')!
  let finger=-1
  const release=()=>{finger=-1;for(const k of ['KeyW','KeyA','KeyS','KeyD'])this.keys.delete(k);stick.querySelector<HTMLElement>('i')!.style.transform=''}
  const steer=(e:PointerEvent)=>{const r=stick.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;for(const [k,on] of [['KeyA',x<-12],['KeyD',x>12],['KeyW',y<-12],['KeyS',y>12]] as const){if(on)this.keys.add(k);else this.keys.delete(k)}this.hasPointer=false;stick.querySelector<HTMLElement>('i')!.style.transform='translate('+Math.max(-35,Math.min(35,x))+'px,'+Math.max(-35,Math.min(35,y))+'px)'}
  stick.onpointerdown=e=>{if(finger!==-1)return;finger=e.pointerId;stick.setPointerCapture(finger);steer(e)}
  stick.onpointermove=e=>{if(e.pointerId===finger)steer(e)}
  stick.onpointerup=release;stick.onpointercancel=release;stick.onlostpointercapture=release
  window.addEventListener('keydown',e=>{
   if(!this.active||e.target instanceof HTMLInputElement)return
   // Ctrl is the dodge key, so block browser shortcuts like Ctrl+S/D while moving.
   // Ctrl+W cannot be blocked; main.ts asks before leaving the page instead.
   if((e.ctrlKey||e.altKey)&&/^(Digit|Numpad)[1-9]$/.test(e.code)&&handlers.seat(Number(e.code.at(-1))-1)){
    e.preventDefault();this.dodges=false;return
   }
   if(e.ctrlKey&&['KeyW','KeyA','KeyS','KeyD','KeyE','KeyI','KeyK','KeyM','KeyH','Space','Digit1','Digit2','Digit3'].includes(e.code))e.preventDefault()
   if(!shortcuts.has(e.code))return
   e.preventDefault()
   this.keys.add(e.code)
   if(e.repeat)return
   if(e.code==='Space')this.jumps=true
   if(e.code==='ControlLeft'||e.code==='ControlRight')this.dodges=true
   if(e.code==='KeyE')handlers.use()
   if(e.code==='KeyI')handlers.inventory()
   if(e.code==='KeyK')handlers.skills()
   if(e.code.startsWith('Digit'))handlers.cast(Number(e.code.slice(5))-1)
   if(e.code==='KeyM')handlers.map()
   if(e.code==='KeyH')handlers.help()
   if(e.code==='Escape')handlers.escape()
  })
  window.addEventListener('keyup',e=>this.keys.delete(e.code))
  window.addEventListener('blur',()=>this.reset())
 }
 setActive(active:boolean){this.active=active;document.querySelector<HTMLElement>("#touch-controls")!.hidden=!active;this.reset()}
 reset(){this.attackPointer=this.climbPointer=this.descendPointer=-1;this.toolUses=false;this.selected=-1;document.querySelectorAll(".aiming").forEach(e=>e.classList.remove("aiming"));this.keys.clear();this.hasPointer=false;this.attacks=this.dodges=this.jumps=false}
 axis(positive:string,negative:string){return Number(this.keys.has(positive))-Number(this.keys.has(negative))}
 get run(){return this.keys.has('ShiftLeft')||this.keys.has('ShiftRight')}
 actions(){
  const actions={tool:this.toolUses,attack:this.attacks,dodge:this.dodges,jump:this.jumps}
  this.attacks=this.dodges=this.jumps=false
  this.toolUses=false
  return actions
 }
}
