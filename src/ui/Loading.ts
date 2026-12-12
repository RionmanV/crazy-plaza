// The loading screen in index.html: shown before any game code runs, so the player sees it at once
// while the map is worked out (World.build) and the cells round the start are sent to the graphics
// card (cull.ts warmNear). Then it fades out.
const screen=document.querySelector<HTMLElement>('#loading-screen')
const bar=screen?.querySelector<HTMLElement>('.loading-bar i')
const text=screen?.querySelector<HTMLElement>('p')
let shown=0

export function loadingProgress(fraction:number,label?:string){
 shown=Math.max(shown,Math.min(1,fraction))
 if(bar)bar.style.transform=`scaleX(${Math.max(.03,shown)})`
 if(label&&text)text.textContent=label
}

// Lets the browser draw the loading screen before the next piece of work. A hidden tab gets no
// frames (and slowed timers), so there a message makes the next piece run straight away.
const channel=new MessageChannel()
const waiting:(()=>void)[]=[]
channel.port1.onmessage=()=>waiting.shift()?.()
export function nextPaint(){
 return new Promise<void>(resolve=>{
  if(document.hidden){waiting.push(resolve);channel.port2.postMessage(0)}
  else requestAnimationFrame(()=>setTimeout(resolve,0))
 })
}

export function loadingDone(){
 loadingProgress(1,'입장!')
 if(!screen)return
 screen.classList.add('done')
 screen.removeAttribute('role')
 setTimeout(()=>screen.remove(),600)
}
