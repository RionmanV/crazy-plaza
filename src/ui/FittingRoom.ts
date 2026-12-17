import {apparel,headSlots,normalizeApparel,type Apparel,type ApparelId} from '../../server/shared/apparel.mjs'
import type {Appearance} from '../../server/shared/characters.mjs'
import {createPreview} from './CharacterPicker'
import './FittingRoom.css'

export class FittingRoom{
 private panel=document.createElement('aside')
 private preview?:ReturnType<typeof createPreview>
 private angle=0
 show(id:string|null,appearance:Appearance,worn:Apparel){
  const shop=document.getElementById('shop-window')!
  const item=id&&apparel[id as ApparelId]
  if(!item){
   this.panel.remove();shop.classList.remove('fitting-open')
   this.preview?.dispose();this.preview=undefined;this.angle=0
   return
  }
  if(!this.panel.isConnected){
   this.panel.id='fitting-room'
   this.panel.innerHTML='<strong></strong><canvas tabindex="0" aria-label="내 캐릭터 회전"></canvas><small>좌우로 드래그해서 돌려 보세요</small>'
   shop.after(this.panel);shop.classList.add('fitting-open')
   const canvas=this.panel.querySelector('canvas')!
   this.preview=createPreview(canvas,undefined,true)
   if(!this.preview)this.panel.querySelector('small')!.textContent='미리보기를 열 수 없어요.'
   const turn=(delta:number)=>{
    this.angle+=delta
    this.preview?.rotate(this.angle)
   }
   let last=0
   canvas.onpointerdown=e=>{
    if(!e.isPrimary)return
    canvas.setPointerCapture(e.pointerId);last=e.clientX
   }
   canvas.onpointermove=e=>{
    if(!canvas.hasPointerCapture(e.pointerId))return
    turn((e.clientX-last)*Math.PI*2/canvas.clientWidth);last=e.clientX
   }
   canvas.onkeydown=e=>{
    if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return
    e.stopPropagation();e.preventDefault();turn(e.key==='ArrowLeft'?-.3:.3)
   }
  }
  const next={...worn}
  if(headSlots.includes(item.slot))for(const slot of headSlots)next[slot]=null
  this.panel.querySelector('strong')!.textContent=item.name
  this.preview?.show(appearance,normalizeApparel({...next,[item.slot]:id}))
 }
}
