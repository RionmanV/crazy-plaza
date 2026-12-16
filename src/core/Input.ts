import {Vector2} from 'three'
const shortcuts=new Set(['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','ControlLeft','ControlRight','Space',
 'KeyE','KeyF','KeyI','KeyK','KeyJ','KeyM','KeyQ','KeyP','KeyU','KeyY','Escape','KeyH','Digit1','Digit2','Digit3'])
export interface InputHandlers {map:()=>void;help:()=>void;beam:()=>void;escape:()=>void;inventory:()=>void;skills:()=>void;quests:()=>void;phone:()=>void;use:(board:boolean)=>void;cast:(slot:number)=>void;seat:(slot:number)=>boolean;emote:(held:boolean|'tap')=>void;aim:()=>void;zoom:(delta:number)=>void;aiming:()=>boolean;look:(dx:number,dy:number)=>void}
// Touch buttons: simple outlined pictures (like an emoji drawn with a pen), no words on the big ones.
const draw=(body:string)=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+body+'</svg>'
const shoe='<path d="M3 17.5v-6l4 1.2 2.3-3.2c1.8 2 4.3 3.4 7.3 3.9 2.6.4 4.4 1.7 4.4 3.6v.5z"/><path d="M3 20h18"/>'
export const touchIcons={
 attack:draw('<path d="M20 3.5h-4.2L6 13.3l4.7 4.7 9.8-9.8z"/><path d="M4.6 14.7l4.7 4.7"/><path d="M6.5 17.5L3.5 20.5"/>'),
 jump:draw('<g transform="translate(0 2)">'+shoe+'</g><path d="M13 7.5V1.8M10.6 4.1 13 1.8l2.4 2.3"/>'),
 run:draw('<g transform="translate(2 0)">'+shoe+'</g><path d="M1 9.5h4M1.5 13h3M1 16.5h2"/>'),
 dodge:draw(shoe+'<path d="M6 7.5a7 7 0 0 1 11.5-1.8"/><path d="M17.8 3v2.9h-2.9"/>'),
 use:draw('<path d="M9 12V5.2a1.6 1.6 0 0 1 3.2 0v5.6"/><path d="M12.2 10.3V8.8a1.6 1.6 0 0 1 3.2 0v2"/><path d="M15.4 10.6a1.6 1.6 0 0 1 3.2 0v3.9a6.5 6.5 0 0 1-6.5 6.5h-.6a5.6 5.6 0 0 1-4.6-2.4l-2.6-3.8a1.6 1.6 0 0 1 2.5-2L9 15"/>'),
 board:draw('<path d="M4 15.5v-3l2.2-5h11.6l2.2 5v3z"/><path d="M4 12.5h16"/><circle cx="7.5" cy="17.2" r="1.7"/><circle cx="16.5" cy="17.2" r="1.7"/>'),
 tool:draw('<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.6-3.6a6 6 0 0 1-7.9 7.9l-6.7 6.7a2.1 2.1 0 0 1-3-3l6.7-6.7a6 6 0 0 1 7.9-7.9z"/>'),
 horn:draw('<path d="M3 10v4h4l5 4V6l-5 4z"/><path d="M15.5 9a4 4 0 0 1 0 6"/><path d="M18.5 6.5a7.5 7.5 0 0 1 0 11"/>'),
 ball:draw('<circle cx="12" cy="12" r="8.5"/><path d="M4 9.5c5 2 11 2 16 0M4 14.5c5-2 11-2 16 0"/>'),
 emote:draw('<circle cx="12" cy="12" r="9"/><path d="M8.3 14.3a4.5 4.5 0 0 0 7.4 0"/><path d="M9 9.5h.01M15 9.5h.01" stroke-width="2.6"/>'),
}
export class Input {
 readonly keys=new Set<string>()
 readonly pointer=new Vector2()
 hasPointer=false
 private attacks=false
 private attackReleased=false
 private toolUses=false
 private attackPointer=-1
 private climbPointer=-1
 private descendPointer=-1
 // Right mouse button (or the touch 도구 button) held down — the 욘두 화살 is steered while it is.
 private toolMouse=false
 private toolPointer=-1
 get toolHeld(){return this.toolMouse||this.toolPointer!==-1}
 get climbHeld(){return this.keys.has('Space')||this.climbPointer!==-1}
 get descendHeld(){return this.keys.has('ControlLeft')||this.keys.has('ControlRight')||this.descendPointer!==-1}
 get attackHeld(){return this.attackPointer!==-1}
 private dodges=false
 // 달리기 on the touch screen: a switch (tap on, tap off), as holding it down would tie up a thumb.
 private runOn=false
 private runButton?:HTMLButtonElement
 private jumps=false
 private active=false
 private selected=-1
 private jumpButton?:HTMLButtonElement
 private dodgeButton?:HTMLButtonElement
 // A touch button's picture and name (the name is read out and shown small under some pictures).
 private face(button:HTMLButtonElement|undefined,icon:keyof typeof touchIcons,name:string){
  if(!button||button.dataset.icon===icon+name)return
  button.dataset.icon=icon+name;button.setAttribute('aria-label',name);button.title=name
  button.innerHTML=touchIcons[icon]+(button.dataset.key==='attack'?'':'<small>'+name+'</small>')
 }
 private boardButton?:HTMLButtonElement
 // In a vehicle the 탑승 button gets you off: it says so.
 showBoard(riding:boolean,available:boolean){
  if(this.boardButton)this.boardButton.hidden=!available
  this.face(this.boardButton,'board',riding?'내리기':'탑승')
 }
 showHorn(active:boolean){this.face(this.jumpButton,active?'horn':'jump',active?'경적':'점프')}
 showBallToggle(active:boolean,ball:boolean){this.face(this.dodgeButton,active?(ball?'dodge':'ball'):'dodge',active?(ball?'변신 해제':'공 모드'):'구르기')}
 constructor(canvas:HTMLCanvasElement,handlers:InputHandlers) {
  const move=(e:PointerEvent)=>{
   const r=canvas.getBoundingClientRect()
   this.pointer.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2)
   this.hasPointer=true
  }
  canvas.addEventListener('pointermove',move)
  // Two fingers on the game: pinch to zoom in and out (like the mouse wheel). A finger tapping the
  // game attacks as before, but only once it is clear no second finger is coming (90 ms), so a
  // pinch does not swing.
  const fingers=new Map<number,{x:number;y:number}>()
  // In the 3D 시점 (U) a finger dragged on the game turns the view, as the mouse does; a tap that
  // did not move fires at the crosshair.
  let pinch=0,tap:{id:number;timer:number}|null=null,look:{id:number;moved:number}|null=null
  const spread=()=>{const [a,b]=[...fingers.values()];return Math.hypot(a.x-b.x,a.y-b.y)}
  canvas.addEventListener('pointerdown',e=>{
   if(!this.active)return
   if(e.pointerType==='touch'){
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY})
    if(fingers.size>=2){if(tap){clearTimeout(tap.timer);tap=null}if(this.attackPointer!==-1&&fingers.has(this.attackPointer))this.attackPointer=-1;pinch=spread();return}
   }
   move(e)
   if(e.pointerType==='touch'&&this.selected>=0){handlers.cast(this.selected);select(-1)}
   else if(e.pointerType==='touch'&&handlers.aiming()){if(!look)look={id:e.pointerId,moved:0}}
   else if(e.pointerType==='touch'){const id=e.pointerId;tap={id,timer:window.setTimeout(()=>{if(tap?.id===id){tap=null;this.attacks=true;this.attackPointer=id}},90)}}
   else if(e.button===0){this.attacks=true;this.attackPointer=e.pointerId}else if(e.button===2){this.toolUses=true;this.toolMouse=true}
  })
  canvas.addEventListener('pointermove',e=>{
   const finger=fingers.get(e.pointerId)
   if(!finger)return
   const dx=e.clientX-finger.x,dy=e.clientY-finger.y
   finger.x=e.clientX;finger.y=e.clientY
   if(look?.id===e.pointerId&&fingers.size===1){look.moved+=Math.hypot(dx,dy);handlers.look(dx*1.6,dy*1.6)}
   if(fingers.size===2&&pinch>0){const now=spread();handlers.zoom(-(now-pinch)*4);pinch=now}
  })
  const lift=(e:PointerEvent)=>{
   fingers.delete(e.pointerId);if(fingers.size<2)pinch=0
   if(look?.id===e.pointerId){const still=look.moved<10&&fingers.size===0;look=null;if(still&&e.type==='pointerup'&&this.active){this.attacks=true;this.attackReleased=true}}
   // A quick tap (lifted before the 90 ms): it still swings, as a press and a release.
   if(tap?.id===e.pointerId){clearTimeout(tap.timer);tap=null;if(e.type==='pointerup'&&this.active){this.attacks=true;this.attackReleased=true}}
  }
  window.addEventListener('pointerup',lift)
  window.addEventListener('pointercancel',lift)
  // Mouse buttons: also catch a right press while the left is down, and the release anywhere.
  const buttons=(e:PointerEvent)=>{
   if(e.pointerType!=='mouse')return
   const right=(e.buttons&2)!==0
   // 두 번째 마우스 버튼은 pointerdown 대신 pointermove로 들어온다.
   if(e.type==='pointermove'&&e.button===0){
    if((e.buttons&1)&&this.active&&e.target===canvas){this.attacks=true;this.attackPointer=e.pointerId}
    else if(this.attackPointer===e.pointerId){this.attackPointer=-1;this.attackReleased=true}
   }
   if(right&&!this.toolMouse&&this.active&&e.type==='pointermove'&&e.target===canvas)this.toolUses=true
   this.toolMouse=right&&this.active
  }
  window.addEventListener('pointermove',buttons)
  window.addEventListener('pointerup',buttons)
  window.addEventListener('blur',()=>{this.toolMouse=false})
  const releaseAttack=(e:PointerEvent)=>{if(e.pointerId===this.attackPointer){this.attackPointer=-1;this.attackReleased=e.type==='pointerup'};if(e.pointerId===this.climbPointer)this.climbPointer=-1;if(e.pointerId===this.descendPointer)this.descendPointer=-1;if(e.pointerId===this.toolPointer)this.toolPointer=-1}
  window.addEventListener('pointerup',releaseAttack)
  window.addEventListener('pointercancel',releaseAttack)
  canvas.addEventListener('contextmenu',e=>{if(this.active)e.preventDefault()})

  const select=(n:number)=>{this.selected=n;document.querySelectorAll('.slot.skill').forEach((e,i)=>e.classList.toggle('aiming',i===n))}
  for(let i=0;i<3;i++)document.querySelector('#slot-skill-'+(i+1))!.addEventListener('click',()=>select(this.selected===i?-1:i))
  const ui=document.createElement('div');ui.id='touch-controls';ui.hidden=true
  // Right thumb: the big 공격 in the corner, 점프 · 구르기 · 상호작용 round it within a thumb's
  // reach, and 탑승 · 보조행동 a little further out. (감정표현 sits by 설정 at the top.)
  ui.innerHTML='<div id="joystick"><i></i></div><div class="touch-actions"><button data-key="attack"></button><button data-key="jump"></button><button data-key="run" aria-pressed="false"></button><button data-key="dodge"></button><button data-key="use"></button><button data-key="board"></button><button data-key="tool"></button></div><p>가로 화면으로 돌려 플레이하세요</p>'
  document.body.append(ui)
  this.jumpButton=ui.querySelector<HTMLButtonElement>('[data-key="jump"]')!
  this.dodgeButton=ui.querySelector<HTMLButtonElement>('[data-key="dodge"]')!
  this.face(ui.querySelector<HTMLButtonElement>('[data-key="attack"]')!,'attack','공격')
  this.showHorn(false);this.showBallToggle(false,false)
  this.runButton=ui.querySelector<HTMLButtonElement>('[data-key="run"]')!
  this.face(this.runButton,'run','달리기')
  this.face(ui.querySelector<HTMLButtonElement>('[data-key="use"]')!,'use','상호작용')
  this.boardButton=ui.querySelector<HTMLButtonElement>('[data-key="board"]')!
  this.boardButton.hidden=true
  this.face(this.boardButton,'board','탑승')
  this.face(ui.querySelector<HTMLButtonElement>('[data-key="tool"]')!,'tool','보조행동')
  const emote=document.querySelector<HTMLButtonElement>('#emote-button')
  if(emote){emote.innerHTML=touchIcons.emote+'<span>감정표현</span>';emote.onclick=()=>{if(this.active)handlers.emote('tap')}}
  // U: the 3D 시점, also available from the touch HUD.
  const view=document.querySelector<HTMLButtonElement>('#view-button')
  if(view)view.onclick=()=>{if(this.active)handlers.aim()}
  ui.querySelectorAll('button').forEach(b=>b.onpointerdown=e=>{e.preventDefault();if(!this.active)return;if(b.dataset.key==='run')this.setRun(!this.runOn);if(b.dataset.key==='use'||b.dataset.key==='board')handlers.use(b.dataset.key==='board');if(b.dataset.key==='emote')handlers.emote('tap');if(b.dataset.key==='jump'){this.jumps=true;this.climbPointer=e.pointerId;b.setPointerCapture(e.pointerId)}if(b.dataset.key==='dodge'){this.dodges=true;this.descendPointer=e.pointerId;b.setPointerCapture(e.pointerId)}if(b.dataset.key==='tool'){this.toolUses=true;this.toolPointer=e.pointerId;b.setPointerCapture(e.pointerId)}if(b.dataset.key==='attack'){this.attacks=true;this.attackPointer=e.pointerId;b.setPointerCapture(e.pointerId)}})
  const stick=ui.querySelector<HTMLElement>('#joystick')!
  let finger=-1
  const release=()=>{finger=-1;this.stickX=this.stickY=0;stick.querySelector<HTMLElement>('i')!.style.transform=''}
  const steer=(e:PointerEvent)=>{
   const rect=stick.getBoundingClientRect()
   const x=e.clientX-rect.left-rect.width/2,y=e.clientY-rect.top-rect.height/2
   const distance=Math.hypot(x,y),radius=35
   const strength=Math.max(0,Math.min(1,(distance-5)/(radius-5)))
   this.stickX=distance?x/distance*strength:0
   this.stickY=distance?y/distance*strength:0
   this.hasPointer=false
   stick.querySelector<HTMLElement>('i')!.style.transform='translate('+this.stickX*radius+'px,'+this.stickY*radius+'px)'
  }
  stick.onpointerdown=e=>{if(finger!==-1)return;finger=e.pointerId;stick.setPointerCapture(finger);steer(e)}
  stick.onpointermove=e=>{if(e.pointerId===finger)steer(e)}
  stick.onpointerup=release;stick.onpointercancel=release;stick.onlostpointercapture=release
  window.addEventListener('keydown',e=>{
   if(e.ctrlKey&&e.code==='KeyW'&&document.fullscreenElement)e.preventDefault()
   if(!this.active||e.target instanceof HTMLInputElement)return
   // Ctrl is the dodge key, so block browser shortcuts like Ctrl+S/D while moving.
   // The fullscreen keyboard lock makes Ctrl+W available to this handler.
   if((e.ctrlKey||e.altKey)&&/^(Digit|Numpad)[1-9]$/.test(e.code)&&handlers.seat(Number(e.code.at(-1))-1)){
    e.preventDefault();this.dodges=false;return
   }
   if(e.ctrlKey&&['KeyW','KeyA','KeyS','KeyD','KeyE','KeyF','KeyI','KeyK','KeyJ','KeyM','KeyH','Space','Digit1','Digit2','Digit3'].includes(e.code))e.preventDefault()
   if(!shortcuts.has(e.code))return
   e.preventDefault()
   this.keys.add(e.code)
   if(e.repeat)return
   if(e.code==='Space')this.jumps=true
   if(e.code==='ControlLeft'||e.code==='ControlRight')this.dodges=true
   if(e.code==='KeyE'||e.code==='KeyF')handlers.use(e.code==='KeyF')
   if(e.code==='KeyI')handlers.inventory()
   if(e.code==='KeyK')handlers.skills()
   if(e.code==='KeyJ')handlers.quests()
   if(e.code.startsWith('Digit'))handlers.cast(Number(e.code.slice(5))-1)
   if(e.code==='KeyM')handlers.map()
   if(e.code==='KeyH')handlers.beam()
   if(e.code==='KeyY')handlers.emote(true)
   if(e.code==='KeyP')handlers.phone()
   if(e.code==='KeyU')handlers.aim()
   if(e.code==='Escape')handlers.escape()
  })
  window.addEventListener('keyup',e=>{this.keys.delete(e.code);if(e.code==='KeyY')handlers.emote(false)})
  window.addEventListener('blur',()=>this.reset())
 }
 setActive(active:boolean){this.active=active;document.querySelector<HTMLElement>("#touch-controls")!.hidden=!active;this.reset()}
 reset(){this.stickX=this.stickY=0;this.setRun(false);this.attackReleased=false;this.attackPointer=this.climbPointer=this.descendPointer=this.toolPointer=-1;this.toolMouse=false;this.toolUses=false;this.selected=-1;document.querySelectorAll(".aiming").forEach(e=>e.classList.remove("aiming"));this.keys.clear();this.hasPointer=false;this.attacks=this.dodges=this.jumps=false}
 private stickX=0
 private stickY=0
 axis(positive:string,negative:string,driving=false){
  const keys=Number(this.keys.has(positive))-Number(this.keys.has(negative))
  const {stickX,stickY}=this
  const peak=Math.max(Math.abs(stickX),Math.abs(stickY))
  const scale=driving&&peak>0?Math.min(1,Math.hypot(stickX,stickY))/peak:1
  const stick={KeyD:stickX*scale,KeyA:-stickX*scale,KeyS:stickY*scale,KeyW:-stickY*scale}
  return keys||(stick[positive as keyof typeof stick]??0)
 }
 get run(){return this.runOn||this.keys.has('ShiftLeft')||this.keys.has('ShiftRight')}
 private setRun(on:boolean){this.runOn=on;this.runButton?.classList.toggle('on',on);this.runButton?.setAttribute('aria-pressed',String(on))}
 actions(){
  const actions={tool:this.toolUses,attack:this.attacks,attackReleased:this.attackReleased,dodge:this.dodges,jump:this.jumps}
  this.attacks=this.dodges=this.jumps=false
  this.toolUses=false;this.attackReleased=false
  return actions
 }
}
