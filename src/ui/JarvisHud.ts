import * as T from 'three'
import type {PlayerSnapshot} from '../net/Network'

type Marker={root:HTMLDivElement;name:HTMLElement;hp:HTMLElement;bar:HTMLElement;heading:HTMLElement;status:HTMLElement}
export class JarvisHud {
 private readonly layer=document.createElement('div')
 private readonly markers=new Map<string,Marker>()
 private readonly projected=new T.Vector3()
 constructor(){
  this.layer.id='jarvis-hud';this.layer.hidden=true;this.layer.setAttribute('aria-hidden','true')
  document.querySelector('#plaza-hud')!.append(this.layer)
  const title=document.createElement('b');title.className='jarvis-title';title.textContent='J.A.R.V.I.S. · 광장 스캔'
  this.layer.append(title)
 }
 private marker(id:string){
  let marker=this.markers.get(id)
  if(marker)return marker
  const root=document.createElement('div');root.className='jarvis-marker'
  const heading=document.createElement('i');heading.className='jarvis-heading';heading.textContent='➤'
  const name=document.createElement('b')
  const hp=document.createElement('span');hp.className='jarvis-hp'
  const meter=document.createElement('div');meter.className='jarvis-meter'
  const bar=document.createElement('i');meter.append(bar)
  const status=document.createElement('small')
  root.append(heading,name,hp,meter,status);this.layer.append(root)
  marker={root,name,hp,bar,heading,status};this.markers.set(id,marker);return marker
 }
 update(active:boolean,others:readonly PlayerSnapshot[],camera:T.Camera,viewer:T.Vector3,anchor:(player:PlayerSnapshot,out:T.Vector3)=>void){
  this.layer.hidden=!active
  if(!active){
   if(this.markers.size){for(const {root} of this.markers.values())root.remove();this.markers.clear()}
   return
  }
  const halfX=innerWidth/2,halfY=innerHeight/2,seen=new Set<string>()
  const marginX=Math.min(76,halfX*.48),marginY=Math.min(75,halfY*.48)
  const usedEdges=new Map<string,number[]>()
  for(const player of others){
   seen.add(player.id)
   const marker=this.marker(player.id),p=this.projected
   anchor(player,p);p.project(camera)
   let dx=p.x*halfX,dy=-p.y*halfY
   const outside=Math.abs(p.x)>1||Math.abs(p.y)>1||p.z < -1||p.z > 1
   if(outside){
    if(Math.hypot(dx,dy)<.01){dx=player.x-viewer.x;dy=player.z-viewer.z||1}
    marker.heading.style.transform='rotate('+Math.atan2(dy,dx)+'rad)'
    const edge=Math.min((halfX-marginX)/Math.max(.001,Math.abs(dx)),(halfY-marginY)/Math.max(.001,Math.abs(dy)))
    dx*=edge;dy*=edge
    const side=Math.abs(dx)/(halfX-marginX)>=Math.abs(dy)/(halfY-marginY)-.001
    const key=side?(dx<0?'left':'right'):(dy<0?'top':'bottom')
    const used=usedEdges.get(key)??[]
    const available=side?halfY-marginY:halfX-marginX,gap=side?53:144
    const at=side?dy:dx
    let placed=at
    for(let n=0;n<=used.length*2;n++){
     const offset=n===0?0:Math.ceil(n/2)*gap*(n%2?1:-1),trial=at+offset
     if(Math.abs(trial)>available||used.some(p=>Math.abs(p-trial)<gap*.9))continue
     placed=trial;break
    }
    used.push(placed);usedEdges.set(key,used)
    if(side)dy=placed;else dx=placed
   }
   marker.root.classList.toggle('offscreen',outside)
   marker.root.style.left=(halfX+dx)+'px';marker.root.style.top=(halfY+dy)+'px'
   const max=player.maxHp??200,health=Math.max(0,Math.min(1,player.hp/max))
   const hp=Math.round(player.hp*10)/10
   if(marker.name.textContent!==player.name)marker.name.textContent=player.name
   const text=hp+' / '+max
   if(marker.hp.textContent!==text){marker.hp.textContent=text;marker.bar.style.transform='scaleX('+health+')'}
   marker.root.classList.toggle('critical',health<.25)
   const distance=Math.round(Math.hypot(player.x-viewer.x,player.z-viewer.z,(player.y??0)-viewer.y))+'m'
   if(marker.status.textContent!==distance)marker.status.textContent=distance
  }
  for(const [id,{root}] of this.markers)if(!seen.has(id)){root.remove();this.markers.delete(id)}
 }
}
