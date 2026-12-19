import {mine} from '../../server/shared/mining.mjs'
import {villageHomes} from '../../server/shared/realty.mjs'
import {halfSize,maxHealth,obstacles,regions,pond,arena,market,houses,house,roads} from '../../server/shared/world.mjs'
import {blocks,garages,park as centralPark,rampPoint,rampLength} from '../../server/shared/residential.mjs'
import {shops} from '../../server/shared/shops.mjs'
import {river,bridges,mudPatches,terrainRegions,lakes,trampolinePark,stepPiano,stage,carousel,maze,flowerClock,waterGarden} from '../../server/shared/terrain.mjs'
import {buildings,park} from '../../server/shared/city.mjs'
import {giantTrees} from '../../server/shared/jungle.mjs'
import {clampMapPoint} from '../../server/shared/map-layout.mjs'
import {corners} from '../../server/shared/city.mjs'
import {trailColors} from './Landscape'
import {wavePool,divingPool,lazyRiver,caveRiver,wallOutline,hall,splashPool,parkBridges,slideTower} from '../../server/shared/waterpark.mjs'
type Point={id:string;x:number;z:number;yaw:number;npc?:string;wildlife?:string;monster?:string;attitude?:string}
export class MapView {
 private pendingDestination:[number,number]|null=null
 previewDestination(goal:[number,number]|null){this.pendingDestination=goal;this.updated=0}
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
 // The map turns with the camera so "up" on it is "up" on screen (the plaza camera looks in from
 // the south-east, so W walks up-left on a north-up map). Radians, set each frame from main.ts.
 turn=0
 private playerX=0
 private playerZ=0
 // The world point at the middle of the full map; moved by dragging and by zooming at the mouse.
 private centerX=0
 private centerZ=0
 private updated=0
 private renderedTerrain?:HTMLCanvasElement
 private snowyTerrain?:HTMLCanvasElement
 private snow=0
 // AI 안경·자비스 핑: one point on the map, placed with a left click (not a drag) on the full map
 // while one of them is worn. A click on the ping itself takes it away. Only this screen knows it.
 ping:{x:number;z:number}|null=null
 // 퀘스트 창의 지도에 표시: a gold star where the chosen quest leads, on both maps (this screen only).
 questMark:{x:number;z:number;label:string}|null=null
 pingable=false
 // 내 집: the home this account owns, in its size's colour (소형주택 green, 중형주택 blue, 대저택
 // purple), on both maps; only this screen draws it. shownHome: a home picked in the 부동산 list,
 // with a ring pulsing round it until the map is closed.
 myHome:{x:number;z:number;color:string;label:string}|null=null
 private shownHome:{x:number;z:number;color:string;label:string}|null=null
 // 자율 주행 (사이버트럭 at the wheel, or riding with your 비서봇 driving): a right click on the full
 // map picks where to go (onDrive); a right click on the flag again stops (onDrive(null)).
 // route: the way the car is taking, drawn on both maps.
 drivable=false
 route:{goal:[number,number];route:[number,number][];at?:number}|null=null
 onDrive?:(goal:[number,number]|null)=>void
 constructor(){
  // Canvas pixels per CSS pixel, and the world point under a mouse position.
  const ratio=()=>this.full.width/this.full.getBoundingClientRect().width
  try{
   const zoom=Number(localStorage.getItem('crazy-plaza-map-zoom'))
   if(zoom>=1&&zoom<=12)this.zoom=zoom
  }catch{/* Storage can be disabled. */}
  const range=()=>halfSize/this.zoom,scale=()=>this.full.width/(range()*2)
  const worldAt=(e:MouseEvent)=>{
   const r=this.full.getBoundingClientRect(),dx=((e.clientX-r.left)*ratio()-this.full.width/2)/scale(),dz=((e.clientY-r.top)*ratio()-this.full.height/2)/scale()
   const c=Math.cos(this.turn),n=Math.sin(this.turn)
   return [this.centerX+c*dx+n*dz,this.centerZ-n*dx+c*dz]
  }
  // Zoom keeps the point under the mouse (or between the two fingers) where it is.
  const zoomAt=(at:{clientX:number;clientY:number},factor:number)=>{
   const [wx,wz]=worldAt(at as MouseEvent)
   this.zoom=Math.max(1,Math.min(12,this.zoom*factor))
   try{localStorage.setItem('crazy-plaza-map-zoom',String(this.zoom))}catch{/* Keep the current zoom in memory. */}
   const [nx,nz]=worldAt(at as MouseEvent)
   this.centerX+=wx-nx;this.centerZ+=wz-nz;this.clampCenter();this.updated=0
  }
  this.full.addEventListener('wheel',e=>{e.preventDefault();zoomAt(e,Math.exp(-e.deltaY*.0015))},{passive:false})
  // Hold the left button (or one finger) and drag to move around; two fingers pinch to zoom.
  let drag:{x:number;y:number;moved:number}|null=null
  const fingers=new Map<number,{x:number;y:number}>()
  let pinch=0
  const spread=()=>{const [a,b]=[...fingers.values()];return Math.hypot(a.x-b.x,a.y-b.y)}
  const middle=()=>{const [a,b]=[...fingers.values()];return {clientX:(a.x+b.x)/2,clientY:(a.y+b.y)/2}}
  this.full.style.cursor='grab'
  this.full.style.touchAction='none'
  // 자율 주행 to a spot (or, on its flag, stop): right click, or on a touch screen a long press
  // (0.55 s without moving). A phone may also send its own long-press menu event: only one counts.
  const togglePin=(at:{clientX:number;clientY:number})=>{
   if(!this.pingable)return false
   const [wx,wz]=worldAt(at as MouseEvent)
   const near=this.ping&&Math.hypot(this.ping.x-wx,this.ping.z-wz)*scale()/ratio()<14
   this.ping=near?null:clampMapPoint(wx,wz)
   this.updated=0
   return true
  }
  let droveAt=0,mobileContextUntil=0,hold:{id:number;x:number;y:number;timer:number}|null=null
  const driveAt=(at:{clientX:number;clientY:number})=>{
   if(!this.drivable||!this.onDrive||performance.now()-droveAt<800)return false
   droveAt=performance.now()
   const [wx,wz]=worldAt(at as MouseEvent),goal=this.route?.goal
   if(goal&&Math.hypot(goal[0]-wx,goal[1]-wz)*scale()/ratio()<16)this.onDrive(null)
   else{const {x,z}=clampMapPoint(wx,wz,2);this.onDrive([x,z])}
   return true
  }
  const letGo=()=>{if(hold){clearTimeout(hold.timer);hold=null}}
  this.full.addEventListener('pointerdown',e=>{
   if(e.button!==0)return
   if(e.pointerType==='touch'){
    mobileContextUntil=performance.now()+1200
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY})
    // A second finger: a pinch, not a drag (and no ping when it lifts).
    if(fingers.size>=2){letGo();drag=null;pinch=spread();this.full.setPointerCapture(e.pointerId);return}
    const id=e.pointerId,at={clientX:e.clientX,clientY:e.clientY}
    letGo()
    // Held still: drive there; the finger lifting after it is then no ping.
    hold={id,x:e.clientX,y:e.clientY,timer:window.setTimeout(()=>{if(hold?.id===id&&(this.drivable?driveAt(at):togglePin(at))){hold=null;drag=null;navigator.vibrate?.(30)}},550)}
   }
   drag={x:e.clientX,y:e.clientY,moved:0};this.full.setPointerCapture(e.pointerId);this.full.style.cursor='grabbing'
  })
  this.full.addEventListener('pointermove',e=>{
   const finger=fingers.get(e.pointerId)
   if(finger){finger.x=e.clientX;finger.y=e.clientY}
   if(hold?.id===e.pointerId&&Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>8)letGo()
   if(fingers.size>=2&&pinch>0){const now=spread();if(now>0)zoomAt(middle(),now/pinch);pinch=now;return}
   if(!drag)return
   drag.moved+=Math.hypot(e.clientX-drag.x,e.clientY-drag.y)
   const ex=(e.clientX-drag.x)*ratio()/scale(),ey=(e.clientY-drag.y)*ratio()/scale(),c=Math.cos(this.turn),n=Math.sin(this.turn)
   this.centerX-=c*ex+n*ey;this.centerZ-=-n*ex+c*ey
   drag.x=e.clientX;drag.y=e.clientY;this.clampCenter();this.updated=0
  })
  const stop=()=>{drag=null;this.full.style.cursor='grab'}
  const lift=(e:PointerEvent)=>{
   const pinched=fingers.size>=2
   fingers.delete(e.pointerId)
   if(fingers.size<2)pinch=0
   return pinched
  }
  this.full.addEventListener('pointerup',e=>{
   letGo()
   if(lift(e)){drag=null;return}
   const click=drag&&drag.moved<6
   stop()
   if(click)togglePin(e)
  })
  this.full.addEventListener('pointercancel',e=>{letGo();lift(e);stop()})
  this.full.addEventListener('contextmenu',e=>{
   e.preventDefault()
   // A touch long press is handled by the timer above (this event may come too, or not at all).
   if(fingers.size||hold||performance.now()<mobileContextUntil)return
   driveAt(e)
  })
  this.full.style.setProperty('-webkit-touch-callout','none');this.full.style.userSelect='none'
  // Keep the fallback atlas within the same texture budget as the smaller map.
  this.terrain.width=this.terrain.height=Math.min(2688,Math.round(halfSize*3.2))
  const ctx=this.terrain.getContext('2d')!
  const pixelsPerUnit=this.terrain.width/(halfSize*2)
  ctx.scale(pixelsPerUnit,pixelsPerUnit);ctx.translate(halfSize,halfSize)
  ctx.fillStyle='#9db979';ctx.fillRect(-halfSize,-halfSize,halfSize*2,halfSize*2)
  // The jungle's darker ground and its giant trees; the city's blocks and roads.
  // The jungle up to its wandering edge, with a softer band where it thins into the meadow.
  const shape=(points:number[][],color:string)=>{ctx.fillStyle=color;ctx.beginPath();points.forEach(([x,z],i)=>i?ctx.lineTo(x,z):ctx.moveTo(x,z));ctx.closePath();ctx.fill()}

  ctx.fillStyle='#4f7a43'
  for(const [x,z,r] of giantTrees){ctx.beginPath();ctx.arc(x,z,r+3.2,0,Math.PI*2);ctx.fill()}
  ctx.fillStyle='#8fb46a';ctx.fillRect(park.x0,park.z0,park.x1-park.x0,park.z1-park.z0)
  function mark(x:number,z:number,r:number,color:string){
   ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,z,r,0,Math.PI*2);ctx.fill()
  }
  function trace(route:{points:number[][];width:number;color:string}){
   ctx.strokeStyle=route.color;ctx.lineWidth=route.width;ctx.lineJoin='round';ctx.lineCap='round'
   ctx.beginPath();route.points.forEach(([x,z],i)=>i?ctx.lineTo(x,z):ctx.moveTo(x,z));ctx.stroke()
  }
  for(const place of terrainRegions)mark(place.x,place.z,place.r,place.color)
  roads.forEach(trace);trace(river)
  // 크레이지 베이: the paved ground inside the castle wall, the wall itself, the lazy river and
  // its cave arm, the lagoon (with its islands), the pools, the hall and the slide tower.
  shape(wallOutline,'#e6d6b4')
  ctx.strokeStyle='#a8957a';ctx.lineWidth=2.4;ctx.beginPath();wallOutline.forEach(([x,z],i)=>i?ctx.lineTo(x,z):ctx.moveTo(x,z));ctx.closePath();ctx.stroke()
  ctx.fillStyle='#55abb8'
  for(const {x,z,w,d} of [divingPool,splashPool])ctx.fillRect(x-w,z-d,w*2,d*2)
  shape(wavePool.outline,'#55abb8')
  for(const island of wavePool.islands)shape(island,'#e6d6b4')
  trace({points:lazyRiver.points,width:lazyRiver.half*2,color:'#55abb8'})
  trace({points:caveRiver.points,width:caveRiver.half*2,color:'#55abb8'})
  ctx.fillStyle='rgba(120,190,200,.55)';ctx.fillRect(hall.x0,hall.z0,hall.x1-hall.x0,hall.z1-hall.z0)
  ctx.strokeStyle='#2f7d88';ctx.lineWidth=1.2;ctx.strokeRect(hall.x0,hall.z0,hall.x1-hall.x0,hall.z1-hall.z0)
  ctx.fillStyle='#e2574c';ctx.fillRect(slideTower.x-slideTower.core,slideTower.z-slideTower.core,slideTower.core*2,slideTower.core*2)
  for(const b of parkBridges){
   ctx.save();ctx.translate(b.x,b.z);ctx.rotate(-b.yaw);ctx.fillStyle='#99724f'
   ctx.fillRect(-b.w,-b.d,b.w*2,b.d*2);ctx.restore()
  }
  mark(mine.x,mine.z,18,'#947760');mark(mine.x,mine.z,7,'#ffda6c')
  for(const l of lakes)mark(l.x,l.z,l.r,river.color)

  for(const {x,z,yaw,width,length} of bridges){
   ctx.save();ctx.translate(x,z);ctx.rotate(-yaw);ctx.fillStyle='#99724f'
   ctx.fillRect(-width/2,-length/2,width,length);ctx.restore()
  }
  for(const p of mudPatches)mark(p.x,p.z,p.r,trailColors.mud)
  const colors=['#efd6a4','#93d4ce','#e1b2ac','#bfce8c','#f2b98f']
  const places=[{x:0,z:0,r:5.6},pond,arena,{...market,r:8.5}]
  places.forEach((p,i)=>{ctx.fillStyle=colors[i];ctx.beginPath();ctx.arc(p.x,p.z,p.r,0,Math.PI*2);ctx.fill()})
  ctx.fillStyle='#4d765d'
  for(const {parking:p} of villageHomes){
   ctx.fillStyle='#646d72';ctx.fillRect(p.x-p.w,p.z-p.d,p.w*2,p.d*2)
   ctx.strokeStyle='#f5f6f4';ctx.lineWidth=.16;ctx.strokeRect(p.x-p.w+.15,p.z-p.d+.15,p.w*2-.3,p.d*2-.3)
  }
  for(const [x,z] of houses){
   ctx.fillStyle='#c98a6b';ctx.fillRect(x-house.w,z-house.d,house.w*2,house.d*2)
   ctx.fillStyle='#e9cb9d';ctx.fillRect(x-house.w+.5,z-house.d+.5,house.w*2-1,house.d*2-1)
  }
  // The plazas north and south of the old map, so they stand out like the old ones: a pale
  // halo, then the place itself in its own colour.
  const halo='rgba(255,244,214,.75)'
  const disc=(p:{x:number;z:number;r:number},color:string)=>{mark(p.x,p.z,p.r+4,halo);mark(p.x,p.z,p.r,color)}
  const rect=(p:{x:number;z:number;w:number;d:number},color:string)=>{
   ctx.fillStyle=halo;ctx.fillRect(p.x-p.w-4,p.z-p.d-4,p.w*2+8,p.d*2+8)
   ctx.fillStyle=color;ctx.fillRect(p.x-p.w,p.z-p.d,p.w*2,p.d*2)
  }
  disc(trampolinePark,'#e1b2ac');rect(stepPiano,stepPiano.color);rect(stage,'#d9b98f');disc(carousel,'#f0c7d6')
  rect({x:maze.x,z:maze.z,w:maze.half,d:maze.half},'#7fa868')
  disc(flowerClock,'#f4b6c2');mark(flowerClock.x,flowerClock.z,flowerClock.r*.55,'#fbe08a');mark(flowerClock.x,flowerClock.z,flowerClock.r*.18,'#7a5a3a')
  rect(waterGarden,'#93d4ce')
  ctx.fillStyle='#4d765d'
  for(const o of obstacles){
   if(o===pond||o.house!==undefined||o.kerb||(o.top!==undefined&&o.top<=.2)||o.bottom!==undefined&&o.bottom>.5||o.yaw)continue
   if('r' in o){ctx.beginPath();ctx.arc(o.x,o.z,Math.max(o.r,1),0,Math.PI*2);ctx.fill()}
   else ctx.fillRect(o.x-o.w,o.z-o.d,o.w*2,o.d*2)
  }
  ctx.fillStyle='#83b76e';ctx.fillRect(centralPark.x-45,centralPark.z-33,90,66)
  for(const a of blocks){
   ctx.fillStyle=a.number&&a.number>=200?'#84664c':'#587086'
   ctx.fillRect(a.x-a.w,a.z-a.d,2*a.w,2*a.d)
  }
  // The shops behind the spawn, in their own colours: the teal mart and the pink gacha octagon.
  for(const shop of shops){
   if(shop.kind==='gacha'){
    ctx.fillStyle='#f3a6bd';ctx.beginPath()
    for(let k=0;k<8;k++){const a=(k+.5)*Math.PI/4,c=shop.r!/Math.cos(Math.PI/8);ctx.lineTo(shop.x+Math.sin(a)*c,shop.z+Math.cos(a)*c)}
    ctx.fill();mark(shop.x,shop.z,shop.r!*.45,'#ffd447')
   }else{ctx.fillStyle='#2f9c95';ctx.fillRect(shop.x-shop.w!,shop.z-shop.d!,shop.w!*2,shop.d!*2);mark(shop.x,shop.z,1.4,'#f2c14e')}
  }
  const roofs:Record<string,string>={center:'#e9f1f4',dungeon:'#e8b862'}
  for(const b of buildings)shape(corners(b),roofs[b.type])

  document.querySelector('#mini-map-button')!.addEventListener('click',()=>this.toggleMap())
  document.querySelector('#controls-button')!.addEventListener('click',()=>this.toggleHelp())
  document.querySelector('#close-map')!.addEventListener('click',()=>this.toggleMap())
  document.querySelector('#close-controls')!.addEventListener('click',()=>this.toggleHelp())
 }
 get blocked(){return !this.help.hidden}
 setTopDown(terrain:HTMLCanvasElement,snowy?:HTMLCanvasElement){
  this.renderedTerrain=terrain;this.snowyTerrain=snowy;this.terrain.width=this.terrain.height=1;this.updated=0
 }
 setPlaying(active:boolean){
  this.container.hidden=!active
  if(!active){this.map.hidden=true;this.help.hidden=true;this.respawn.hidden=true}
 }
 toggleMap(){
  if(this.map.hidden){this.centerX=this.playerX;this.centerZ=this.playerZ}
  this.map.hidden=!this.map.hidden;this.help.hidden=true;this.updated=0;this.shownHome=null
 }
 // Ground cover 0..1: the snowy picture is laid over the bare one (redrawn only when it changes visibly).
 setSnow(cover:number){
  const step=Math.round(cover*40)/40
  if(step!==this.snow){this.snow=step;this.updated=0}
 }
 setPingable(on:boolean){
  if(this.pingable===on)return
  this.pingable=on;this.updated=0
 }
 setDrivable(on:boolean,route:MapView['route']){
  const changed=on!==this.drivable||JSON.stringify(route)!==JSON.stringify(this.route)
  this.drivable=on;this.route=route
  document.querySelector<HTMLElement>('#map-drive-hint')!.hidden=!on
  if(changed)this.updated=0
 }
 // Open the full map at a specific location.
 focusAt(x:number,z:number){
  this.shownHome=null
  this.centerX=x;this.centerZ=z;this.zoom=Math.max(6,this.zoom)
  this.clampCenter();this.map.hidden=false;this.help.hidden=true;this.updated=0
 }
 showHome(x:number,z:number,color:string,label:string){
  this.focusAt(x,z)
  this.shownHome={x,z,color,label}
 }
 setMyHome(home:MapView['myHome']){
  if(JSON.stringify(home)===JSON.stringify(this.myHome))return
  this.myHome=home;this.updated=0
 }
 toggleHelp(){this.help.hidden=!this.help.hidden;this.map.hidden=true;this.shownHome=null}
 escape(){this.map.hidden=true;this.help.hidden=true;this.shownHome=null}
 update(now:number,player:Point,others:readonly Point[],state:string,playerCount:number|null,hp:number,respawn:number,cap=maxHealth,shieldLeft=0){
  this.playerX=player.x;this.playerZ=player.z
  const status=state==='online'?(playerCount===null?'광장 접속 중':`광장 ${playerCount}명`):state==='locked'?'광장 입장 잠김':state==='replaced'?'다른 곳에서 접속 중':state==='retry'?'재연결 중 · 혼자 둘러보기':'광장 연결 중…'
  this.status.textContent=shieldLeft>0?'부활 보호 '+shieldLeft+'초 · 공격 시 해제':status
  this.hp.style.width=(Math.max(0,Math.min(1,hp/cap))*100)+'%'
  this.hpLabel.textContent=(hp>0?Math.max(.1,Number(hp.toFixed(1))):0)+' / '+cap
  this.respawn.hidden=state!=='locked'&&state!=='replaced'&&respawn<=0
  if(state==='replaced')this.respawn.textContent='다른 컴퓨터에서 이 계정으로 접속해서 여기서는 나왔어요. F5(새로 고침)를 누르면 여기서 다시 접속해요.'
  else if(state==='locked')this.respawn.textContent='광장 입장이 잠겨 있어요 (정해진 사람만 들어올 수 있어요). 들어올 수 있게 되면 자동으로 입장합니다.'
  else if(respawn>0)this.respawn.textContent='잠시 후 광장에 돌아와요 · '+Math.ceil(respawn)+'초'
  if(now-this.updated<85)return
  this.updated=now
  this.draw(this.mini,player,others,false)
  if(!this.map.hidden)this.draw(this.full,player,others,true)
 }
 // Keep the view inside the world.
 private clampCenter(){
  const {x,z}=clampMapPoint(this.centerX,this.centerZ)
  this.centerX=x;this.centerZ=z
 }
 private draw(canvas:HTMLCanvasElement,player:Point,others:readonly Point[],full:boolean){
  const ctx=canvas.getContext('2d')!,size=canvas.width
  const range=full?halfSize/this.zoom:23
  const cx=full?this.centerX:player.x,cz=full?this.centerZ:player.z
  const scale=size/(range*2)
  // A world point on the canvas, turned with the camera about the middle.
  const c=Math.cos(this.turn),n=Math.sin(this.turn)
  const at=(wx:number,wz:number):[number,number]=>{const dx=(wx-cx)*scale,dz=(wz-cz)*scale;return [size/2+c*dx-n*dz,size/2+n*dx+c*dz]}
  ctx.clearRect(0,0,size,size)
  ctx.fillStyle='#50654d';ctx.fillRect(0,0,size,size)
  ctx.save();ctx.translate(size/2,size/2);ctx.rotate(this.turn)
  const left=(-halfSize-cx)*scale,top=(-halfSize-cz)*scale
  ctx.beginPath();ctx.arc(-cx*scale,-cz*scale,halfSize*scale,0,Math.PI*2);ctx.clip()
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high'
  ctx.drawImage(this.renderedTerrain??this.terrain,left,top,halfSize*2*scale,halfSize*2*scale)
  if(this.snowyTerrain&&this.snow>0){
   ctx.globalAlpha=this.snow*.8;ctx.drawImage(this.snowyTerrain,left,top,halfSize*2*scale,halfSize*2*scale);ctx.globalAlpha=1
  }
  ctx.restore()
  if(full){
   if(scale>=2){
    ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 10px system-ui'
    ctx.fillStyle='#fff'
    for(const a of blocks)if(a.number)ctx.fillText(a.number+'동',...at(a.x,a.z))
    for(const g of garages){
     const p=rampPoint(g,rampLength),[x,z]=at(p.x,p.z)
     ctx.fillStyle='#2266a1';ctx.fillRect(x-8,z-7,16,14)
     ctx.fillStyle='#fff';ctx.fillText('P',x,z)
    }
    for(const {parking:p} of villageHomes){
     const [x,z]=at(p.x,p.z)
     if(x<0||x>size||z<0||z>size)continue
     ctx.fillStyle='#2266a1';ctx.fillRect(x-6,z-6,12,12)
     ctx.fillStyle='#fff';ctx.fillText('P',x,z+.5)
    }
    ctx.restore()
   }
   ctx.textAlign='center';ctx.font='bold 13px system-ui';ctx.lineWidth=3
   // Names that would overlap one already written are left out; zooming in brings them back.
   const taken:number[][]=[]
   for(const r of regions.filter(r=>r.label!=='돌빛 광산')){
    const [lx,ry]=at(r.x,r.z),ly=ry-12,w=ctx.measureText(r.label).width/2+3
    if(lx<-w||lx>size+w||ly<0||ly>size+8)continue
    if(taken.some(([ax,ay,aw])=>Math.abs(ax-lx)<aw+w&&Math.abs(ay-ly)<15))continue
    taken.push([lx,ly,w])
    ctx.strokeStyle='#f8efd9';ctx.strokeText(r.label,lx,ly);ctx.fillStyle='#294c40';ctx.fillText(r.label,lx,ly)
   }
  }
  if(full&&this.pendingDestination){
   const [x,z]=at(...this.pendingDestination)
   ctx.save();ctx.translate(x,z)
   ctx.fillStyle='#ffd86b';ctx.strokeStyle='#3d2a1c';ctx.lineWidth=2
   ctx.beginPath();ctx.arc(0,0,5,0,Math.PI*2);ctx.fill();ctx.stroke()
   ctx.beginPath();ctx.moveTo(0,-3);ctx.lineTo(0,-32);ctx.stroke()
   ctx.beginPath();ctx.moveTo(0,-32);ctx.lineTo(19,-26);ctx.lineTo(0,-19);ctx.closePath();ctx.fill();ctx.stroke()
   ctx.restore()
  }
  if(this.ping&&this.pingable){
   // A cyan pin with a soft ring, so it reads on grass, water and roads alike.
   const [px,pz]=at(this.ping.x,this.ping.z),k=full?1:.75
   ctx.strokeStyle='#0d3b4ccc';ctx.fillStyle='#5ff0ffaa';ctx.lineWidth=2
   ctx.beginPath();ctx.arc(px,pz,11*k,0,Math.PI*2);ctx.fill();ctx.stroke()
   ctx.fillStyle='#0d3b4c';ctx.beginPath();ctx.arc(px,pz,3.5*k,0,Math.PI*2);ctx.fill()
  }
  if(this.questMark){
   const [qx,qz]=at(this.questMark.x,this.questMark.z),k=full?1:.75
   ctx.fillStyle='#ffd34d';ctx.strokeStyle='#5a3a00';ctx.lineWidth=2
   ctx.beginPath()
   for(let i=0;i<10;i++){const r=(i%2?5:12)*k,a=-Math.PI/2+i*Math.PI/5;ctx.lineTo(qx+Math.cos(a)*r,qz+Math.sin(a)*r)}
   ctx.closePath();ctx.fill();ctx.stroke()
   if(full){ctx.font='bold 12px system-ui';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#f8efd9';ctx.strokeText(this.questMark.label,qx,qz-16);ctx.fillStyle='#5a3a00';ctx.fillText(this.questMark.label,qx,qz-16)}
  }
  if(this.route){
   // The 자율 주행 route: a dashed orange line from the car to a flag at the goal.
   ctx.save();ctx.strokeStyle='#ff8a3d';ctx.lineWidth=full?3.2:2.4;ctx.setLineDash(full?[8,6]:[5,4]);ctx.lineJoin='round'
   // Only the part still ahead: from the car to the way point it is heading for, then on.
   ctx.beginPath();ctx.moveTo(...at(player.x,player.z));for(const [x,z] of this.route.route.slice(this.route.at??0))ctx.lineTo(...at(x,z));ctx.stroke();ctx.restore()
   const [gx,gz]=at(...this.route.goal),k=full?1:.7
   ctx.strokeStyle='#3d2a1c';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(gx,gz);ctx.lineTo(gx,gz-18*k);ctx.stroke()
   ctx.fillStyle='#ff5a3d';ctx.beginPath();ctx.moveTo(gx,gz-18*k);ctx.lineTo(gx+12*k,gz-13.5*k);ctx.lineTo(gx,gz-9*k);ctx.closePath();ctx.fill();ctx.stroke()
  }
  // Homes: a pin in the size's colour with a little white house on it (mine always; one picked in
  // the 부동산 list with a pulsing ring).
  // Draw above both the rendered terrain and snow at every zoom.
  const [mx,mz]=at(mine.x,mine.z)
  if(mx>=-12&&mx<size+12&&mz>=-12&&mz<size+12){
   ctx.save();ctx.translate(mx,mz)
   ctx.beginPath();ctx.arc(0,0,full?10:7,0,Math.PI*2)
   ctx.fillStyle='#513a2d';ctx.fill();ctx.lineWidth=2;ctx.strokeStyle='#ffde89';ctx.stroke()
   if(full){
    ctx.font='bold 13px system-ui';ctx.textAlign='center';ctx.lineWidth=3
    ctx.strokeStyle='#fff2cc';ctx.strokeText('돌빛 광산',0,-15);ctx.fillText('돌빛 광산',0,-15)
   }
   ctx.rotate(.7);ctx.lineCap='round';ctx.lineWidth=2.5;ctx.strokeStyle='#ffc673'
   ctx.beginPath();ctx.moveTo(0,5);ctx.lineTo(0,-4);ctx.stroke()
   ctx.strokeStyle='#eefcff';ctx.beginPath();ctx.moveTo(-5,-1);ctx.quadraticCurveTo(0,-6,5,-1);ctx.stroke();ctx.restore()
  }
  const pin=(home:{x:number;z:number;color:string;label:string},ring:boolean)=>{
   const [hx,hz]=at(home.x,home.z),k=full?1.4:.8
   if(ring){
    const t=(performance.now()%1400)/1400
    ctx.strokeStyle=home.color;ctx.globalAlpha=1-t;ctx.lineWidth=3
    ctx.beginPath();ctx.arc(hx,hz,(12+t*18)*k,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1
   }
   ctx.fillStyle=home.color;ctx.strokeStyle='#fffaf0';ctx.lineWidth=2.5
   ctx.beginPath();ctx.arc(hx,hz,10*k,0,Math.PI*2);ctx.fill();ctx.stroke()
   ctx.fillStyle='#fffaf0';ctx.beginPath();ctx.moveTo(hx-5.5*k,hz-.5*k);ctx.lineTo(hx,hz-6*k);ctx.lineTo(hx+5.5*k,hz-.5*k);ctx.closePath();ctx.fill()
   ctx.fillRect(hx-3.8*k,hz-1*k,7.6*k,5.8*k)
   if(full){ctx.font='bold 15px system-ui';ctx.textAlign='center';ctx.lineWidth=4;ctx.strokeStyle='#fffaf0';ctx.strokeText(home.label,hx,hz+30);ctx.fillStyle=home.color;ctx.fillText(home.label,hx,hz+30)}
  }
  // The picked home shows only on the full map, and only until the map is closed.
  if(this.shownHome&&this.map.hidden)this.shownHome=null
  const shown=full?this.shownHome:null
  if(this.myHome&&!(shown&&shown.x===this.myHome.x&&shown.z===this.myHome.z))pin(this.myHome,false)
  if(shown)pin(shown,true)
  // Players are rose dots; NPCs (citizens, the grandma, bots) are smaller blue diamonds.
  for(const p of others){
   if(p.wildlife||p.monster||p.attitude==='hostile')continue
   const [px,pz]=at(p.x,p.z)
   if(p.npc){
    const r=full?4.6:3.8
    ctx.fillStyle='#4f8fd8';ctx.strokeStyle='#eef6ff';ctx.lineWidth=1.6
    ctx.beginPath();ctx.moveTo(px,pz-r);ctx.lineTo(px+r,pz);ctx.lineTo(px,pz+r);ctx.lineTo(px-r,pz);ctx.closePath();ctx.fill();ctx.stroke()
    continue
   }
   ctx.fillStyle='#b25e73';ctx.strokeStyle='#fff2d5';ctx.lineWidth=2
   ctx.beginPath();ctx.arc(px,pz,full?5:4,0,Math.PI*2);ctx.fill();ctx.stroke()
  }
  ctx.save();ctx.translate(...at(player.x,player.z));ctx.rotate(this.turn-player.yaw)
  ctx.fillStyle='#fff4bc';ctx.strokeStyle='#423928';ctx.lineWidth=2
  ctx.beginPath();ctx.moveTo(0,10);ctx.lineTo(-6,-6);ctx.lineTo(0,-3);ctx.lineTo(6,-6);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore()
 }
}
