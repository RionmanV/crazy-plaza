import * as T from 'three'
import type {PlayerSnapshot} from '../net/Network'

// 자비스(아이언맨 헬멧)와 AI 안경이 같이 쓰는 화면: other players' health and where they are when off
// screen, the wearer's speed, and the map ping (an arrow on the screen edge while it is out of view).
// The two look different: 'jarvis' is the cyan, square-cornered Iron Man scan; 'lens' is the AI
// 안경's soft, rounded glass cards in violet and white.
export type HudLook='jarvis'|'lens'
type Marker={root:HTMLDivElement;name:HTMLElement;owner:HTMLElement;hp:HTMLElement;bar:HTMLElement;heading:HTMLElement;status:HTMLElement}
const titles:Record<HudLook,string>={jarvis:'J.A.R.V.I.S. · 광장 스캔',lens:'AI 안경 · 주변 분석'}
export class JarvisHud {
 private readonly layer=document.createElement('div')
 private readonly title=document.createElement('b')
 private readonly speed=document.createElement('div')
 private readonly speedValue=document.createElement('b')
 private readonly ping=document.createElement('div')
 private readonly pingHeading=document.createElement('i')
 private readonly pingDistance=document.createElement('small')
 private readonly markers=new Map<string,Marker>()
 private readonly projected=new T.Vector3()
 private look:HudLook|null=null
 private shownSpeed=''
 constructor(){
  this.layer.id='jarvis-hud';this.layer.hidden=true;this.layer.setAttribute('aria-hidden','true')
  document.querySelector('#plaza-hud')!.append(this.layer)
  this.title.className='jarvis-title'
  this.speed.className='hud-speed'
  const unit=document.createElement('span');unit.textContent='km/h'
  const label=document.createElement('small');label.textContent='속도'
  this.speed.append(label,this.speedValue,unit)
  this.ping.className='hud-ping';this.ping.hidden=true
  this.pingHeading.className='jarvis-heading';this.pingHeading.textContent='➤'
  const pin=document.createElement('b');pin.textContent='◎ 핑'
  this.ping.append(this.pingHeading,pin,this.pingDistance)
  this.layer.append(this.title,this.speed,this.ping)
 }
 private marker(id:string){
  let marker=this.markers.get(id)
  if(marker)return marker
  const root=document.createElement('div');root.className='jarvis-marker'
  const heading=document.createElement('i');heading.className='jarvis-heading';heading.textContent='➤'
  const name=document.createElement('b')
  const owner=document.createElement('span');owner.className='jarvis-owner';owner.hidden=true
  const hp=document.createElement('span');hp.className='jarvis-hp'
  const meter=document.createElement('div');meter.className='jarvis-meter'
  const bar=document.createElement('i');meter.append(bar)
  const status=document.createElement('small')
  root.append(heading,name,hp,owner,meter,status);this.layer.append(root)
  marker={root,name,owner,hp,bar,heading,status};this.markers.set(id,marker);return marker
 }
 // How far a speech bubble over this player must rise to sit on top of its card (0: no card on screen there).
 lift(id:string){
  const marker=this.look?this.markers.get(id):undefined
  if(!marker||marker.root.classList.contains('offscreen'))return 0
  return marker.root.offsetHeight*1.05-18
 }
 private clear(){
  if(this.markers.size){for(const {root} of this.markers.values())root.remove();this.markers.clear()}
 }
 // look: which glasses are on (null: neither, the layer hides). speed in metres per second.
 update(look:HudLook|null,others:readonly PlayerSnapshot[],camera:T.Camera,viewer:T.Vector3,anchor:(player:PlayerSnapshot,out:T.Vector3)=>void,speed=0,ping:{x:number;z:number}|null=null,floorLabel?:(id:string)=>string|undefined){
  this.layer.hidden=!look
  if(!look){this.clear();this.look=null;return}
  if(look!==this.look){this.look=look;this.layer.className=look;this.title.textContent=titles[look]}
  const kmh=String(Math.round(speed*3.6))
  if(kmh!==this.shownSpeed){this.shownSpeed=kmh;this.speedValue.textContent=kmh}
  const halfX=innerWidth/2,halfY=innerHeight/2,seen=new Set<string>()
  const marginX=Math.min(76,halfX*.48),marginY=Math.min(75,halfY*.48)
  const usedEdges=new Map<string,number[]>()
  // Puts an element at a projected point, or (off screen) on the edge in that direction, kept
  // clear of the others already on that edge. Returns whether it is off screen.
  const place=(root:HTMLElement,heading:HTMLElement,worldX:number,worldZ:number)=>{
   const p=this.projected
   let dx=p.x*halfX,dy=-p.y*halfY
   const outside=Math.abs(p.x)>1||Math.abs(p.y)>1||p.z < -1||p.z > 1
   if(outside){
    // Behind the camera the projection flips: point the way it really is instead.
    if(p.z>1){dx=-dx;dy=-dy}
    if(Math.hypot(dx,dy)<.01){dx=worldX-viewer.x;dy=worldZ-viewer.z||1}
    heading.style.transform='rotate('+Math.atan2(dy,dx)+'rad)'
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
   root.classList.toggle('offscreen',outside)
   root.style.left=(halfX+dx)+'px';root.style.top=(halfY+dy)+'px'
   return outside
  }
  // The ping goes first, so it keeps its true spot on the edge.
  this.ping.hidden=!ping
  if(ping){
   this.projected.set(ping.x,1.4,ping.z).project(camera)
   place(this.ping,this.pingHeading,ping.x,ping.z)
   const far=Math.round(Math.hypot(ping.x-viewer.x,ping.z-viewer.z))
   const text=far<1000?far+'m':(far/1000).toFixed(1)+'km'
   if(this.pingDistance.textContent!==text)this.pingDistance.textContent=text
  }
  for(const player of others){
   seen.add(player.id)
   const marker=this.marker(player.id)
   anchor(player,this.projected);this.projected.project(camera)
   place(marker.root,marker.heading,player.x,player.z)
   const max=player.maxHp??200,health=Math.max(0,Math.min(1,player.hp/max))
   const hp=Math.round(player.hp*10)/10
   if(marker.name.textContent!==player.name)marker.name.textContent=player.name
   // 비서봇·AI 오리는 이름 아래에 주인 ("주인 · 오리왕"), 이름표와 같은 값.
   const owner=player.assistant?.owner||player.aiduck?.owner||'',ownerText=owner?'주인 · '+owner:''
   marker.owner.hidden=!owner
   if(marker.owner.textContent!==ownerText)marker.owner.textContent=ownerText
   const text=hp+' / '+max
   if(marker.hp.textContent!==text){marker.hp.textContent=text;marker.bar.style.transform='scaleX('+health+')'}
   marker.root.classList.toggle('critical',health<.25)
   const distance=Math.round(Math.hypot(player.x-viewer.x,player.z-viewer.z,(player.y??0)-viewer.y))+'m'
   const floor=floorLabel?.(player.id),status=floor?`${floor} · ${distance}`:distance
   if(marker.status.textContent!==status)marker.status.textContent=status
  }
  for(const [id,{root}] of this.markers)if(!seen.has(id)){root.remove();this.markers.delete(id)}
 }
}
