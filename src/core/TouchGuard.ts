// iPhone (and iPad) browsers have no real full screen: turned sideways, Safari hides its bars
// while nothing scrolls, and a finger dragging the page down (the joystick pulled down, a thumb
// sliding off a button) scrolls or pulls the page instead, bringing the bars back or reloading.
// So on touch screens the page itself never moves: a finger moving anywhere is kept from the
// browser, except inside something that really scrolls (chat log, bag, shop lists…) and text
// boxes. Two-finger page zoom (iOS gestures) is blocked too; the game has its own pinch zoom.
export function guardTouchScroll(){
 if(!matchMedia('(pointer: coarse)').matches)return
 const scrolls=(start:EventTarget|null)=>{
  for(let el=start instanceof Element?start:null;el&&el!==document.body;el=el.parentElement){
   if(el.matches('input,textarea,select'))return true
   const style=getComputedStyle(el)
   if(/(auto|scroll)/.test(style.overflowY+style.overflowX)&&(el.scrollHeight>el.clientHeight+1||el.scrollWidth>el.clientWidth+1))return true
  }
  return false
 }
 document.addEventListener('touchmove',e=>{if(e.cancelable&&(e.touches.length>1||!scrolls(e.target)))e.preventDefault()},{passive:false})
 for(const name of ['gesturestart','gesturechange'])document.addEventListener(name,e=>e.preventDefault(),{passive:false} as AddEventListenerOptions)
}
