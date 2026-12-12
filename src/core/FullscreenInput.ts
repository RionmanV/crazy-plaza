type KeyboardLock={lock(keys:string[]):Promise<void>;unlock():void}
// Safari on iPad still names these with a webkit prefix.
type WebkitDocument=Document&{webkitFullscreenEnabled?:boolean;webkitFullscreenElement?:Element|null;webkitExitFullscreen?:()=>Promise<void>|void}
type WebkitElement=HTMLElement&{webkitRequestFullscreen?:()=>Promise<void>|void}
type OrientationLock=ScreenOrientation&{lock?:(orientation:string)=>Promise<void>}
type InstallPrompt=Event&{prompt():Promise<{outcome:'accepted'|'dismissed'}>}

function launchedAsApp(){
 return matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches||
  (navigator as Navigator&{standalone?:boolean}).standalone===true
}

export function connectAppInstall(section:HTMLElement){
 if(launchedAsApp()||!matchMedia('(pointer: coarse)').matches)return
 const button=section.querySelector<HTMLButtonElement>('button')!
 const message=section.querySelector<HTMLElement>('[role=status]')!
 let prompt:InstallPrompt|undefined
 const apple=/iPad|iPhone|iPod|Macintosh/.test(navigator.userAgent)
 const manual=apple?'Safari에서 공유 → 홈 화면에 추가를 선택하고, 표시되면 웹 앱으로 열기를 켜세요.':'브라우저 메뉴에서 앱 설치 또는 홈 화면에 추가를 선택하세요.'
 section.hidden=false
 window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();prompt=event as InstallPrompt})
 window.addEventListener('appinstalled',()=>{section.hidden=true;prompt=undefined})
 button.onclick=async()=>{
  const ready=prompt;prompt=undefined
  if(!ready){message.textContent=manual;return}
  button.disabled=true
  try{
   if((await ready.prompt()).outcome==='accepted')section.hidden=true
  }catch{message.textContent=manual}
  finally{button.disabled=false}
 }
}

// 전체 화면 button: on computers it also locks Ctrl+W so the game gets it (where the browser
// allows a keyboard lock); on phones and tablets it fills the screen and, where allowed, keeps it
// turned sideways. Phones and tablets whose browser can't fill the screen (iPhone, and Chrome on
// iPad) still show it: it tells how to open the game from the home screen, which shows it without
// the browser's bars (public/manifest.webmanifest). Opened that way, there is no button.
// On phones and tablets the button is a small square with the full-screen corners icon (style.css
// hides the words there); on computers it keeps its words.
function dress(button:HTMLButtonElement){
 const icon='<svg class="fullscreen-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
 button.innerHTML=icon+'<span class="fullscreen-words"></span>'
 const words=button.querySelector<HTMLElement>('.fullscreen-words')!
 return (text:string)=>{words.textContent=text;button.setAttribute('aria-label',text)}
}
export function connectFullscreenInput(button:HTMLButtonElement){
 const {keyboard}=navigator as Navigator&{keyboard?:KeyboardLock}
 const label=dress(button)
 const doc=document as WebkitDocument,root=document.documentElement as WebkitElement
 const enabled=document.fullscreenEnabled||doc.webkitFullscreenEnabled===true
 const current=()=>document.fullscreenElement??doc.webkitFullscreenElement??null
 const touch=matchMedia('(pointer: coarse)').matches
 if(launchedAsApp()){if(touch&&enabled)keepAppFullscreen(root,current);return}
 if(!enabled){
  if(!touch)return
  const tip=document.createElement('p');tip.id='fullscreen-tip';tip.hidden=true;tip.setAttribute('role','status');document.body.append(tip)
  let hideAt=0
  button.hidden=false;label('전체 화면');button.title='홈 화면에 추가하면 전체 화면으로 열려요.'
  button.addEventListener('click',()=>{
   const apple=/iPad|iPhone|iPod|Macintosh/.test(navigator.userAgent)
   tip.textContent=apple?'이 브라우저는 전체 화면을 지원하지 않아요. 공유 버튼(□↑) → "홈 화면에 추가"로 추가한 뒤 홈 화면 아이콘으로 열면 주소창 없이 꽉 찬 화면으로 즐길 수 있어요.':'이 브라우저는 전체 화면을 지원하지 않아요. 브라우저 메뉴의 "홈 화면에 추가"로 추가한 뒤 홈 화면에서 열면 꽉 찬 화면으로 즐길 수 있어요.'
   tip.hidden=false;hideAt=performance.now()+7000
   setTimeout(()=>{if(performance.now()>=hideAt-50)tip.hidden=true},7000)
  })
  return
 }
 const canLock=typeof keyboard?.lock==='function'
 const show=()=>{
  const active=current()===root
  button.setAttribute('aria-pressed',String(active))
  // Always the same short name; while full screen it is lit (aria-pressed) and a press ends it.
  label('전체 화면')
  button.title=active?(touch?'다시 누르면 전체 화면을 끝내요.':'다시 누르거나 Esc로 전체 화면을 끝내요.'):canLock&&!touch?'전체 화면에서 Ctrl+W를 게임 입력으로 사용해요.':'화면을 꽉 채워요.'
 }
 const changed=()=>{
  if(current()!==root)keyboard?.unlock?.()
  show()
 }
 button.hidden=false
 show()
 document.addEventListener('fullscreenchange',changed)
 document.addEventListener('webkitfullscreenchange',changed)
 button.addEventListener('click',async()=>{
  button.disabled=true
  try{
   if(current()===root)await (document.exitFullscreen?document.exitFullscreen():doc.webkitExitFullscreen?.())
   else{
    await (root.requestFullscreen?root.requestFullscreen():root.webkitRequestFullscreen?.())
    if(canLock&&!touch){
     await keyboard!.lock(['KeyW'])
     if(current()!==root)keyboard!.unlock()
    }
    // Phones: the game is played sideways; keep it that way while in full screen (if allowed).
    if(touch)await (screen.orientation as OrientationLock|undefined)?.lock?.('landscape').catch(()=>{})
   }
  }catch{
   if(current()===root)label(canLock&&!touch?'전체 화면 · Ctrl+W 잠금 실패':'전체 화면')
   else label('전체 화면을 열 수 없어요')
  }finally{
   button.disabled=false
  }
 })
}

// The installed app on a phone asks to open full screen (manifest display_override), but Android
// does not always do it: sometimes it opens with the status bar showing (a strip at the top), or
// the bar comes back after another app or the keyboard. Then the next touch fills the screen
// again (a page may only go full screen from a touch).
function keepAppFullscreen(root:WebkitElement,current:()=>Element|null){
 const barsShowing=()=>!matchMedia('(display-mode: fullscreen)').matches&&current()!==root
 document.addEventListener('pointerdown',()=>{
  if(!barsShowing())return
  void Promise.resolve(root.requestFullscreen?root.requestFullscreen({navigationUI:'hide'}):root.webkitRequestFullscreen?.()).catch(()=>{})
 },{capture:true})
}
