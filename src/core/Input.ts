import {Vector2} from 'three'
const shortcuts=new Set(['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','ControlLeft','ControlRight','Space',
 'KeyE','KeyI','KeyK','KeyM','Escape','KeyH','Digit1','Digit2','Digit3'])
export interface InputHandlers {map:()=>void;help:()=>void;escape:()=>void;inventory:()=>void;skills:()=>void;use:()=>void;cast:(slot:number)=>void}
export class Input {
 readonly keys=new Set<string>()
 readonly pointer=new Vector2()
 hasPointer=false
 private attacks=false
 private dodges=false
 private jumps=false
 private active=false
 constructor(canvas:HTMLCanvasElement,handlers:InputHandlers) {
  const move=(e:PointerEvent)=>{
   const r=canvas.getBoundingClientRect()
   this.pointer.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2)
   this.hasPointer=true
  }
  canvas.addEventListener('pointermove',move)
  canvas.addEventListener('pointerdown',e=>{if(!this.active)return;move(e);if(e.button===0)this.attacks=true})
  canvas.addEventListener('contextmenu',e=>{if(this.active)e.preventDefault()})
  window.addEventListener('keydown',e=>{
   if(!this.active||e.target instanceof HTMLInputElement)return
   // Ctrl is the dodge key, so block browser shortcuts like Ctrl+S/D while moving.
   // Ctrl+W cannot be blocked; main.ts asks before leaving the page instead.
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
 setActive(active:boolean){this.active=active;this.reset()}
 reset(){this.keys.clear();this.hasPointer=false;this.attacks=this.dodges=this.jumps=false}
 axis(positive:string,negative:string){return Number(this.keys.has(positive))-Number(this.keys.has(negative))}
 get run(){return this.keys.has('ShiftLeft')||this.keys.has('ShiftRight')}
 actions(){
  const actions={attack:this.attacks,dodge:this.dodges,jump:this.jumps}
  this.attacks=this.dodges=this.jumps=false
  return actions
 }
}
