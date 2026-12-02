import {halfSize,obstacles,regions,pond,arena,garden,market,houses,house,roads} from '../../server/shared/world.mjs'
type Point={id:string;x:number;z:number;yaw:number}
export class MapView {
 private readonly mini=document.querySelector<HTMLCanvasElement>('#mini-map')!
 private readonly full=document.querySelector<HTMLCanvasElement>('#full-map')!
 readonly map=document.querySelector<HTMLElement>('#map-panel')!
 readonly help=document.querySelector<HTMLElement>('#controls-panel')!
 private readonly container=document.querySelector<HTMLElement>('#plaza-hud')!
 private readonly terrain=document.createElement('canvas')
 private readonly status=document.querySelector<HTMLElement>('#plaza-status')!
 private readonly hp=document.querySelector<HTMLElement>('#hp-bar')!
 private readonly hpLabel=document.querySelector<HTMLElement>('#hp-label')!
 private readonly respawn=document.querySelector<HTMLElement>('#respawn-status')!
 private updated=0
 constructor(){
  this.terrain.width=this.terrain.height=halfSize*10
  const ctx=this.terrain.getContext('2d')!
  ctx.scale(5,5);ctx.translate(halfSize,halfSize)
  ctx.fillStyle='#9db979';ctx.fillRect(-halfSize,-halfSize,halfSize*2,halfSize*2)
  ctx.strokeStyle='#e2c594';ctx.lineWidth=4
  for(const offset of roads){
   ctx.beginPath()
   ctx.moveTo(offset,1-halfSize);ctx.lineTo(offset,halfSize-1)
   ctx.moveTo(1-halfSize,offset);ctx.lineTo(halfSize-1,offset)
   ctx.stroke()
  }
  const colors=['#efd6a4','#93d4ce','#e1b2ac','#bfce8c','#f2b98f']
  const places=[{x:0,z:0,r:5.6},pond,arena,{...garden,r:8.5},{...market,r:8.5}]
  places.forEach((p,i)=>{ctx.fillStyle=colors[i];ctx.beginPath();ctx.arc(p.x,p.z,p.r,0,Math.PI*2);ctx.fill()})
  ctx.fillStyle='#4d765d'
  for(const [x,z] of houses){
   ctx.fillStyle='#c98a6b';ctx.fillRect(x-house.w,z-house.d,house.w*2,house.d*2)
   ctx.fillStyle='#e9cb9d';ctx.fillRect(x-house.w+.5,z-house.d+.5,house.w*2-1,house.d*2-1)
  }
  ctx.fillStyle='#4d765d'
  for(const o of obstacles){
   if(o===pond||o.house!==undefined)continue
   if('r' in o){ctx.beginPath();ctx.arc(o.x,o.z,Math.max(o.r,1),0,Math.PI*2);ctx.fill()}
   else ctx.fillRect(o.x-o.w,o.z-o.d,o.w*2,o.d*2)
  }
  document.querySelector('#mini-map-button')!.addEventListener('click',()=>this.toggleMap())
  document.querySelector('#controls-button')!.addEventListener('click',()=>this.toggleHelp())
  document.querySelector('#close-map')!.addEventListener('click',()=>this.toggleMap())
  document.querySelector('#close-controls')!.addEventListener('click',()=>this.toggleHelp())
 }
 get blocked(){return !this.map.hidden||!this.help.hidden}
 setPlaying(active:boolean){
  this.container.hidden=!active
  if(!active){this.map.hidden=true;this.help.hidden=true;this.respawn.hidden=true}
 }
 toggleMap(){this.map.hidden=!this.map.hidden;this.help.hidden=true;this.updated=0}
 toggleHelp(){this.help.hidden=!this.help.hidden;this.map.hidden=true}
 escape(){this.map.hidden=true;this.help.hidden=true}
 update(now:number,player:Point,others:readonly Point[],state:string,hp:number,respawn:number){
  const status=state==='online'?'광장 '+(others.length+1)+'명':state==='retry'?'재연결 중 · 혼자 둘러보기':'광장 연결 중…'
  this.status.textContent=status
  this.hp.style.width=hp+'%'
  this.hpLabel.textContent=hp+' / 100'
  this.respawn.hidden=respawn<=0
  if(respawn>0)this.respawn.textContent='잠시 후 광장에 돌아와요 · '+Math.ceil(respawn)+'초'
  if(now-this.updated<85)return
  this.updated=now
  this.draw(this.mini,player,others,false)
  if(!this.map.hidden)this.draw(this.full,player,others,true)
 }
 private draw(canvas:HTMLCanvasElement,player:Point,others:readonly Point[],full:boolean){
  const ctx=canvas.getContext('2d')!,size=canvas.width
  const range=full?halfSize:19
  const cx=full?0:player.x,cz=full?0:player.z
  const scale=size/(range*2)
  const x=(v:number)=>size/2+(v-cx)*scale,z=(v:number)=>size/2+(v-cz)*scale
  ctx.clearRect(0,0,size,size)
  ctx.fillStyle='#50654d';ctx.fillRect(0,0,size,size)
  ctx.drawImage(this.terrain,x(-halfSize),z(-halfSize),halfSize*2*scale,halfSize*2*scale)
  if(full){
   ctx.textAlign='center';ctx.font='bold 18px system-ui';ctx.lineWidth=4
   for(const r of regions){ctx.strokeStyle='#f8efd9';ctx.strokeText(r.label,x(r.x),z(r.z)-12);ctx.fillStyle='#294c40';ctx.fillText(r.label,x(r.x),z(r.z)-12)}
  }
  for(const p of others){
   ctx.fillStyle='#b25e73';ctx.strokeStyle='#fff2d5';ctx.lineWidth=2
   ctx.beginPath();ctx.arc(x(p.x),z(p.z),full?5:4,0,Math.PI*2);ctx.fill();ctx.stroke()
  }
  ctx.save();ctx.translate(x(player.x),z(player.z));ctx.rotate(-player.yaw)
  ctx.fillStyle='#fff4bc';ctx.strokeStyle='#423928';ctx.lineWidth=2
  ctx.beginPath();ctx.moveTo(0,10);ctx.lineTo(-6,-6);ctx.lineTo(0,-3);ctx.lineTo(6,-6);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore()
 }
}
