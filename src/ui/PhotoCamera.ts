// 휴대폰 카메라: every button and label of the game hidden, a few camera buttons over the picture.
// The view moves with WASD (main.ts) or a drag on the picture (two fingers or the wheel zoom),
// − ＋ zoom, the round 📷 button takes the photo (main.ts renders it at the best graphics and
// saves it in the 갤러리), ✕ or Esc ends. ⟲ 셀카 (the switch-camera arrows): the duck puts the phone away and turns to the
// camera; hold Y (computer) or tap 포즈 (phone) to strike a pose (an emote) before the shot.
export type PhotoControls={pan:(dx:number,dy:number)=>void;zoom:(by:number)=>void;shoot:()=>Promise<boolean>;opened:()=>void;closed:()=>void;gallery:()=>void;selfie:(on:boolean)=>void;pose:()=>void}
export class PhotoCamera{
 private readonly root=document.createElement('div')
 private readonly flash=document.createElement('div')
 private readonly hint=document.createElement('p')
 private readonly shutter:HTMLButtonElement
 private readonly selfieButton:HTMLButtonElement
 private readonly poseButton:HTMLButtonElement
 private busy=false
 private selfieOn=false
 constructor(private readonly controls:PhotoControls){
  this.root.id='photo-camera';this.root.hidden=true;this.root.setAttribute('aria-label','카메라')
  this.flash.className='photo-flash'
  const button=(label:string,text:string,className:string,run:()=>void)=>{
   const b=document.createElement('button');b.type='button';b.className=className;b.textContent=text;b.setAttribute('aria-label',label);b.title=label
   b.onclick=event=>{event.stopPropagation();run()};return b
  }
  const top=document.createElement('div');top.className='photo-top'
  this.hint.className='photo-hint';this.hint.textContent=this.help()
  // The phone camera's switch icon: two arrows chasing each other round.
  this.selfieButton=button('셀카 모드','','photo-selfie',()=>this.setSelfie(!this.selfieOn))
  this.selfieButton.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 10a7.5 7.5 0 0 1 13.2-3.6M19.5 14a7.5 7.5 0 0 1-13.2 3.6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M18.6 2.8v4.4h-4.4M5.4 21.2v-4.4h4.4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  this.selfieButton.setAttribute('aria-pressed','false')
  const right=document.createElement('div');right.className='photo-top-right'
  right.append(this.selfieButton,button('갤러리 보기','🖼️','photo-gallery',()=>{this.close();controls.gallery()}))
  top.append(button('카메라 끄기','✕','photo-exit',()=>this.close()),this.hint,right)
  const bar=document.createElement('div');bar.className='photo-bar'
  this.shutter=button('사진 찍기','','photo-shutter',()=>void this.shoot())
  const icon=document.createElement('span');icon.className='photo-shutter-icon';icon.textContent='📷';icon.setAttribute('aria-hidden','true');this.shutter.append(icon)
  // 포즈 (phones, in 셀카 only): opens the emote wheel; on a computer Y does it.
  this.poseButton=button('포즈','포즈','photo-pose',()=>controls.pose());this.poseButton.hidden=true
  bar.append(button('축소','−','photo-side',()=>controls.zoom(240)),this.shutter,button('확대','＋','photo-side',()=>controls.zoom(-240)),this.poseButton)
  const grid=document.createElement('div');grid.className='photo-grid';grid.setAttribute('aria-hidden','true')
  this.root.append(grid,this.drag(),this.flash,top,bar);document.body.append(this.root)
  // Keys still move the duck; Space or Enter on the camera takes the photo.
  this.root.addEventListener('keydown',event=>{if(event.code==='Space'||event.code==='Enter'){event.stopPropagation();event.preventDefault();if(!event.repeat)void this.shoot()}})
 }
 get open(){return !this.root.hidden}
 show(){
  this.root.hidden=false;document.body.classList.add('photo-mode')
  this.hint.textContent=this.help();this.shutter.focus();this.controls.opened()
 }
 close(){
  if(!this.open)return
  this.setSelfie(false)
  this.root.hidden=true;document.body.classList.remove('photo-mode');this.controls.closed()
 }
 get selfie(){return this.selfieOn}
 private setSelfie(on:boolean){
  if(on===this.selfieOn)return
  this.selfieOn=on
  this.selfieButton.setAttribute('aria-pressed',String(on))
  this.poseButton.hidden=!on||!matchMedia('(pointer:coarse)').matches
  document.body.classList.toggle('photo-selfie',on)
  this.hint.textContent=this.help();this.controls.selfie(on)
 }
 private help(){
  const touch=matchMedia('(pointer:coarse)').matches
  if(this.selfieOn)return touch?'셀카 · 포즈를 누르고 📷로 찍어요':'셀카 · Y를 누른 채 포즈를 고르고 📷로 찍어요'
  return touch?'끌어서 옮기고 📷로 찍어요':'WASD로 옮기고 📷로 찍어요'
 }
 // The picture itself: one finger (or the mouse) drags the view, two fingers pinch to zoom, the wheel zooms.
 private drag(){
  const layer=document.createElement('div');layer.className='photo-drag'
  const fingers=new Map<number,{x:number;y:number}>()
  let pinch=0
  const spread=()=>{const [a,b]=[...fingers.values()];return Math.hypot(a.x-b.x,a.y-b.y)}
  layer.addEventListener('pointerdown',e=>{
   e.preventDefault();layer.setPointerCapture(e.pointerId);fingers.set(e.pointerId,{x:e.clientX,y:e.clientY})
   pinch=fingers.size>=2?spread():0;this.shutter.focus()
  })
  layer.addEventListener('pointermove',e=>{
   const finger=fingers.get(e.pointerId);if(!finger)return
   const dx=e.clientX-finger.x,dy=e.clientY-finger.y
   finger.x=e.clientX;finger.y=e.clientY
   if(fingers.size>=2){if(pinch>0){const now=spread();this.controls.zoom(-(now-pinch)*4);pinch=now}}
   else this.controls.pan(dx,dy)
  })
  const lift=(e:PointerEvent)=>{fingers.delete(e.pointerId);pinch=fingers.size>=2?spread():0}
  layer.addEventListener('pointerup',lift);layer.addEventListener('pointercancel',lift)
  layer.addEventListener('wheel',e=>{e.preventDefault();this.controls.zoom(e.deltaY)},{passive:false})
  return layer
 }
 private async shoot(){
  if(this.busy)return
  this.busy=true
  // The flash and the click show at once; the picture is the next frame, saved in the background.
  this.flash.classList.remove('photo-flash-on');void this.flash.offsetWidth;this.flash.classList.add('photo-flash-on')
  this.hint.textContent='찰칵!'
  const saving=this.controls.shoot()
  window.setTimeout(()=>{this.busy=false},250)
  const saved=await saving
  if(this.open)this.hint.textContent=saved?'찰칵! 갤러리에 저장했어요':'사진을 저장하지 못했어요'
 }
}
