export function onSecondaryAction(element:HTMLElement,action:()=>void){
 let touch:{id:number;x:number;y:number;timer:number}|undefined
 let suppressUntil=0
 const cancel=()=>{
  if(!touch)return
  clearTimeout(touch.timer)
  touch=undefined
 }
 element.addEventListener('contextmenu',event=>{
  event.preventDefault()
  if(!touch&&performance.now()>=suppressUntil)action()
 })
 element.addEventListener('pointerdown',event=>{
  if(event.pointerType!=='touch'||!event.isPrimary)return
  cancel()
  touch={id:event.pointerId,x:event.clientX,y:event.clientY,timer:window.setTimeout(()=>{
   if(!touch)return
   touch=undefined
   suppressUntil=performance.now()+900
   action()
  },520)}
 })
 element.addEventListener('pointermove',event=>{
  if(touch?.id===event.pointerId&&Math.hypot(event.clientX-touch.x,event.clientY-touch.y)>9)cancel()
 })
 for(const type of ['pointerup','pointercancel','lostpointercapture'] as const)element.addEventListener(type,cancel)
 element.addEventListener('click',event=>{
  if(performance.now()>=suppressUntil)return
  event.preventDefault()
  event.stopImmediatePropagation()
 },true)
 element.style.setProperty('-webkit-touch-callout','none')
}
