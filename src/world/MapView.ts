import {halfSize,maxHealth,obstacles,regions,pond,arena,garden,market,houses,house,roads} from '../../server/shared/world.mjs'
import {river,bridges,bouncePads,springs,boostPads,mudPatches,warps,terrainRegions,windField,lakes,jungleEdge} from '../../server/shared/terrain.mjs'
import {avenues,streets,roadHalf,blocks,buildings,park,walkEdge,cityHall,towers} from '../../server/shared/city.mjs'
import {stream,pool,giantTrees,temple} from '../../server/shared/jungle.mjs'
import {trailColors} from './Landscape'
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
 private zoom=1
 private updated=0
 constructor(){
  this.full.addEventListener('wheel',e=>{e.preventDefault();this.zoom=Math.max(1,Math.min(8,this.zoom*Math.exp(-e.deltaY*.0015)));this.updated=0},{passive:false})
  // 2.5 pixels per unit: sharp enough when zoomed in, small enough for a phone's memory.
  this.terrain.width=this.terrain.height=halfSize*5
  const ctx=this.terrain.getContext('2d')!
  ctx.scale(2.5,2.5);ctx.translate(halfSize,halfSize)
  ctx.fillStyle='#9db979';ctx.fillRect(-halfSize,-halfSize,halfSize*2,halfSize*2)
  // The jungle's darker ground and its giant trees; the city's blocks and roads.
  ctx.fillStyle='#6f9750';ctx.fillRect(-halfSize,-halfSize,jungleEdge+halfSize,halfSize*2)
  ctx.fillStyle='#4f7a43'
  for(const [x,z,r] of giantTrees){ctx.beginPath();ctx.arc(x,z,r+3.2,0,Math.PI*2);ctx.fill()}
  for(const b of blocks){ctx.fillStyle='#d3cec4';ctx.fillRect(b.x0,b.z0,b.x1-b.x0,b.z1-b.z0)}
  ctx.fillStyle='#8fb46a';{const i=walkEdge-roadHalf;ctx.fillRect(park.x0+i,park.z0+i,park.x1-park.x0-2*i,park.z1-park.z0-2*i)}
  ctx.fillStyle='#5f666b'
  for(const a of avenues)ctx.fillRect(a-roadHalf,-halfSize,roadHalf*2,halfSize*2)
  for(const z of streets)ctx.fillRect(avenues[0]-26,z-roadHalf,halfSize-avenues[0]+26,roadHalf*2)
  function mark(x:number,z:number,r:number,color:string){
   ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,z,r,0,Math.PI*2);ctx.fill()
  }
  function trace(route:typeof river){
   ctx.strokeStyle=route.color;ctx.lineWidth=route.width;ctx.lineJoin='round';ctx.lineCap='round'
   ctx.beginPath();route.points.forEach(([x,z],i)=>i?ctx.lineTo(x,z):ctx.moveTo(x,z));ctx.stroke()
  }
  for(const place of terrainRegions)mark(place.x,place.z,place.r,place.color)
  roads.forEach(trace);trace(river);trace(stream)
  for(const l of lakes)mark(l.x,l.z,l.r,river.color)
  mark(pool.x,pool.z,pool.r,river.color)
  for(const {x,z,yaw,width,length} of bridges){
   ctx.save();ctx.translate(x,z);ctx.rotate(-yaw);ctx.fillStyle='#99724f'
   ctx.fillRect(-width/2,-length/2,width,length);ctx.restore()
  }
  for(const p of mudPatches)mark(p.x,p.z,p.r,trailColors.mud)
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
   if(o===pond||o.house!==undefined||o.kerb||(o.top!==undefined&&o.top<=.2))continue
   if('r' in o){ctx.beginPath();ctx.arc(o.x,o.z,Math.max(o.r,1),0,Math.PI*2);ctx.fill()}
   else ctx.fillRect(o.x-o.w,o.z-o.d,o.w*2,o.d*2)
  }
  for(const b of [...buildings,cityHall]){
   ctx.fillStyle='#667b83';ctx.fillRect(b.x-b.w,b.z-b.d,b.w*2,b.d*2)
  }
  for(const t of towers){const turned=Math.round(Math.sin(t.yaw))!==0,w=turned?t.d:t.w,d=turned?t.w:t.d;ctx.fillStyle='#5a7f9a';ctx.fillRect(t.x-w,t.z-d,w*2,d*2)}
  ctx.fillStyle='#b8ab8a';ctx.fillRect(temple.x-temple.half,temple.z-temple.half,temple.half*2,temple.half*2)
  for(const p of bouncePads)mark(p.x,p.z,p.r,trailColors.bounce)
  for(const p of springs)mark(p.x,p.z,p.r,trailColors.spring)
  for(const p of boostPads)mark(p.x,p.z,p.r,trailColors.boost)
  mark(windField.x,windField.z,windField.r,trailColors.wind)
  for(const p of warps)mark(p.x,p.z,2.2,trailColors.portal)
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
 update(now:number,player:Point,others:readonly Point[],state:string,hp:number,respawn:number,cap=maxHealth){
  const status=state==='online'?'광장 '+(others.length+1)+'명':state==='retry'?'재연결 중 · 혼자 둘러보기':'광장 연결 중…'
  this.status.textContent=status
  this.hp.style.width=(Math.max(0,Math.min(1,hp/cap))*100)+'%'
  this.hpLabel.textContent=(hp>0?Math.max(.1,Number(hp.toFixed(1))):0)+' / '+cap
  this.respawn.hidden=respawn<=0
  if(respawn>0)this.respawn.textContent='잠시 후 광장에 돌아와요 · '+Math.ceil(respawn)+'초'
  if(now-this.updated<85)return
  this.updated=now
  this.draw(this.mini,player,others,false)
  if(!this.map.hidden)this.draw(this.full,player,others,true)
 }
 private draw(canvas:HTMLCanvasElement,player:Point,others:readonly Point[],full:boolean){
  const ctx=canvas.getContext('2d')!,size=canvas.width
  const range=full?halfSize/this.zoom:23
  const cx=full&&this.zoom===1?0:player.x,cz=full&&this.zoom===1?0:player.z
  const scale=size/(range*2)
  const x=(v:number)=>size/2+(v-cx)*scale,z=(v:number)=>size/2+(v-cz)*scale
  ctx.clearRect(0,0,size,size)
  ctx.fillStyle='#50654d';ctx.fillRect(0,0,size,size)
  ctx.drawImage(this.terrain,x(-halfSize),z(-halfSize),halfSize*2*scale,halfSize*2*scale)
  if(full){
   ctx.textAlign='center';ctx.font='bold 13px system-ui';ctx.lineWidth=3
   // Names that would overlap one already written are left out; zooming in brings them back.
   const taken:number[][]=[]
   for(const r of regions){
    const lx=x(r.x),ly=z(r.z)-12,w=ctx.measureText(r.label).width/2+3
    if(lx<-w||lx>size+w||ly<0||ly>size+8)continue
    if(taken.some(([ax,ay,aw])=>Math.abs(ax-lx)<aw+w&&Math.abs(ay-ly)<15))continue
    taken.push([lx,ly,w])
    ctx.strokeStyle='#f8efd9';ctx.strokeText(r.label,lx,ly);ctx.fillStyle='#294c40';ctx.fillText(r.label,lx,ly)
   }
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
