import {pushed} from './falls.mjs'
// 장난감 도구 on the server (rules in shared/equipment.mjs `gadgets`). Right click (toolUse) uses
// the tool in hand; the magnet glove also watches the held button (toolHeld).
//  되감기 시계 (rewind) – every duck carrying it leaves a trail (every 100 ms, 3.6 s long); using
//                        it puts the duck back where it was 3 s ago, with that health if it was
//                        more. The path walked back is sent along for the afterimages.
//  분신 인형 (decoy)    – a still copy of the duck (same look, clothes, weapon and name tag) that
//                        pops ("펑!" and confetti) the moment anything hits it. One per owner.
//  자석 장갑 (magnet)   – held: pulls the ducks and loose furniture round the owner in (at most
//                        3 s); let go: throws everything near outward at once.
//  바나나 껍질 (banana) – dropped behind the feet; the first duck to step on it slides off along
//                        the way it was going and tumbles. Up to 5 per owner, gone after 90 s.
//  포탈건 (portal)      – shoots a portal where the aim meets the ground or a wall: blue, then
//                        orange, by turns (a new one of a colour replaces the old). With both
//                        out, a duck entering one comes out of the other, keeping its speed:
//                        out of a floor portal straight up, out of a wall one along the wall's
//                        facing (flung, until it lands).
import {gadgets} from '../shared/equipment.mjs'
import {groundAt,clearAt,playerRadius,props,houseAt} from '../shared/world.mjs'
import {flightClear} from '../shared/flight.mjs'
import {propsNear,knockProp} from '../shared/props.mjs'

const {rewind,decoy,magnet,banana,portal}=gadgets
const colors=['blue','orange']
export function createGadgets({players,open,knocked,makeDecoy,dropDecoy,guarded=()=>false,protectedAt=()=>false}){
 const bananas=[]
 const events=[]
 const decoys=new Map()   // owner -> decoy duck
 let nextId=0
 const live=p=>players.get(p.token)===p&&!p.respawnAt
 const able=p=>live(p)&&p.car<0&&!(p.bus>=0)&&p.sitting<0&&!p.waveRide
 const event=(time,e)=>{events.push({...e,id:++nextId,until:time+1500})}
 // Each tool has its own cooldown.
 const ready=(p,tool,time)=>(p.toyReady?.[tool]??0)<=time
 const rest=(p,tool,time,ms)=>{(p.toyReady??={})[tool]=time+ms}
 const r3=v=>+v.toFixed(3)

 // ── 되감기 시계 ──
 function record(p,time){
  if(!p.gear?.has('rewind')||!live(p))return
  const trail=p.rewindTrail??=[]
  if(trail.length&&time-trail.at(-1).t<rewind.every)return
  trail.push({t:time,x:p.x,y:p.y,z:p.z,hp:p.hp})
  while(trail.length&&time-trail[0].t>rewind.keep)trail.shift()
 }
 function rewindPast(trail,time){return trail?.find(e=>e.t>=time-rewind.back)??trail?.[0]}
 function useRewind(p,time){
  const trail=p.rewindTrail
  const past=rewindPast(trail,time)
  if(!past||!able(p)||protectedAt(past.x,past.z))return false
  const path=trail.filter(e=>e.t>=past.t).filter((_,i,all)=>i%3===0||i===all.length-1).map(e=>[r3(e.x),r3(e.y),r3(e.z)])
  path.push([r3(p.x),r3(p.y),r3(p.z)])
  Object.assign(p,{x:past.x,y:past.y,z:past.z,vy:0,knockX:0,knockZ:0,fling:null,hp:Math.min(p.maxHp,Math.max(p.hp,past.hp))})
  p.warped++
  p.rewindTrail=[]
  rest(p,'rewind',time,rewind.cooldown)
  event(time,{kind:'rewind',who:p.id,path})
  return true
 }

 // ── 분신 인형 ──
 function useDecoy(p,time){
  if(!able(p))return false
  const old=decoys.get(p)
  if(old)pop(old,time,false)
  const y=p.flying||p.y>.05?groundAt(p.x,p.z,p.y+.05,open):p.y
  const d=makeDecoy(p,{x:p.x,y,z:p.z,yaw:p.yaw})
  d.decoyOwner=p;d.decoyUntil=time+decoy.life;d.decoySpot=[p.x,y,p.z]
  decoys.set(p,d)
  rest(p,'decoy',time,decoy.cooldown)
  event(time,{kind:'decoy',who:p.id,x:r3(p.x),y:r3(y),z:r3(p.z)})
  return true
 }
 function pop(d,time,confetti=true){
  if(!d.decoyOwner)return
  if(decoys.get(d.decoyOwner)===d)decoys.delete(d.decoyOwner)
  event(time,{kind:confetti?'pop':'poof',x:r3(d.x),y:r3(d.y),z:r3(d.z)})
  d.decoyOwner=null
  dropDecoy(d)
 }

 // ── 자석 장갑 ──
 function startMagnet(p,time){
  if(!able(p)||p.magnet)return false
  p.magnet={start:time,pulse:0}
  return true
 }
 function blast(p,time){
  p.magnet=null
  rest(p,'magnet',time,magnet.cooldown)
  if(protectedAt(p.x,p.z))return
  for(const t of players.values()){
   if(guarded(t,p)||t===p||!live(t)||t.car>=0||t.bus>=0||t.npc==='dummy')continue
   const dx=t.x-p.x,dz=t.z-p.z,far=Math.hypot(dx,dz)
   if(far>magnet.blastRange||Math.abs(t.y-p.y)>2.5)continue
   if(t.npc==='decoy'){pop(t,time);continue}
   if(t.sitting>=0){t.sitting=-1;t.warped++}
   const ux=far>.05?dx/far:Math.sin(p.yaw),uz=far>.05?dz/far:Math.cos(p.yaw),power=magnet.blast*(1-.45*far/magnet.blastRange)
   pushed(t,p,time)
   t.knockX=ux*power;t.knockZ=uz*power;t.vy=Math.max(t.vy??0,magnet.lift)
   t.fling={x:ux*power*.6,z:uz*power*.6,start:time,until:time+900}
  }
  const home=houseAt(p.x,p.z)
  for(const [id,distance,dx,dz] of propsNear(knocked,p.x,p.z,magnet.blastRange))
   if(props[id].house===home)knockProp(knocked,open,id,distance>.01?dx:1,distance>.01?dz:0,1.9,time)
  event(time,{kind:'blast',who:p.id,x:r3(p.x),y:r3(p.y),z:r3(p.z)})
 }
 function holdMagnet(p,held,time,dt){
  const m=p.magnet
  if(!m)return
  if(protectedAt(p.x,p.z)){p.magnet=null;return}
  if(!able(p)||p.tool!=='magnet'||!held||time-m.start>=magnet.hold){blast(p,time);return}
  for(const t of players.values()){
   if(guarded(t,p)||t===p||!live(t)||t.car>=0||t.bus>=0||t.sitting>=0||t.npc==='dummy'||t.npc==='decoy')continue
   const dx=p.x-t.x,dz=p.z-t.z,far=Math.hypot(dx,dz)
   if(far>magnet.range||far<1.2||Math.abs(t.y-p.y)>2.5)continue
   const pull=magnet.pull*(.55+.45*(1-far/magnet.range))
   t.knockX=dx/far*pull;t.knockZ=dz/far*pull
  }
  // Furniture and bins come in by little hops (each pulse slides them a step).
  if(time>=m.pulse){
   m.pulse=time+450
   const home=houseAt(p.x,p.z)
   for(const [id,distance,dx,dz] of propsNear(knocked,p.x,p.z,magnet.range))
    if(distance>1.3&&props[id].house===home)knockProp(knocked,open,id,-dx,-dz,1,time)
  }
 }

 // ── 바나나 껍질 ──
 function useBanana(p,time){
  if(!able(p))return false
  const mine=bananas.filter(b=>b.owner===p)
  if(mine.length>=banana.max)bananas.splice(bananas.indexOf(mine[0]),1)
  let x=p.x-Math.sin(p.yaw)*.7,z=p.z-Math.cos(p.yaw)*.7
  if(!clearAt(x,z,open,p.y)){x=p.x;z=p.z}
  const y=groundAt(x,z,p.y+.3,open)
  bananas.push({id:++nextId,owner:p,x,y,z,yaw:Math.random()*Math.PI*2,until:time+banana.life,safe:time+banana.safe})
  rest(p,'banana',time,banana.cooldown)
  return true
 }
 function slip(t,b,time){
  pushed(t,b.owner,time)
  const going=Math.hypot(t.moveX??0,t.moveZ??0)>.05
  const ux=going?t.moveX:Math.sin(t.yaw),uz=going?t.moveZ:Math.cos(t.yaw),len=Math.hypot(ux,uz)||1
  t.slip={x:ux/len,z:uz/len,start:time}
  t.slipped=(t.slipped??0)+1
  t.vy=Math.max(t.vy??0,4.2)
  event(time,{kind:'slip',who:t.id,x:r3(b.x),y:r3(b.y),z:r3(b.z)})
 }

 // ── 포탈건 ──
 // Walk the shot from the chest toward the aim (and on past it) until it meets the ground or a
 // wall. Returns the portal (centre, facing) or null.
 function trace(p,aim){
  const ox=p.x,oy=p.y+1,oz=p.z
  let dx=aim[0]-ox,dy=aim[1]-oy,dz=aim[2]-oz,len=Math.hypot(dx,dy,dz)
  if(len<.3){dx=Math.sin(p.yaw);dy=-.3;dz=Math.cos(p.yaw);len=Math.hypot(dx,dy,dz)}
  dx/=len;dy/=len;dz/=len
  const step=.12
  for(let s=step;s<=portal.range;s+=step){
   const x=ox+dx*s,y=oy+dy*s,z=oz+dz*s
   const floor=groundAt(x,z,y+.25,open)
   if(y<=floor)return {x,y:floor,z,nx:0,ny:1,nz:0,floor:true}
   if(!flightClear(x,z,y-.6,open)){
    // Facing: away from the blocked side, felt round the hit point.
    let nx=0,nz=0
    for(let k=0;k<16;k++){
     const a=k/16*Math.PI*2,sx=Math.sin(a),sz=Math.cos(a)
     if(!flightClear(x+sx*.35,z+sz*.35,y-.6,open)){nx-=sx;nz-=sz}
    }
    let n=Math.hypot(nx,nz)
    if(n<.01){nx=-dx;nz=-dz;n=Math.hypot(nx,nz)||1}
    nx/=n;nz/=n
    // Step back out to where a duck can stand, then sink the face onto the wall itself.
    let bx=x-dx*step,bz=z-dz*step
    const base=groundAt(bx+nx*.2,bz+nz*.2,y,open)
    // On an ordinary storey's wall the portal stands on the floor, so ducks can walk in;
    // only shots high up a tall wall stay where they hit.
    const cy=y-base<3.2?base+portal.height:y
    bx-=nx*(playerRadius-.06);bz-=nz*(playerRadius-.06)
    return {x:bx,y:cy,z:bz,nx,ny:0,nz,floor:false,base}
   }
  }
  return null
 }
 function shoot(p,aim,time){
  if(!able(p)||!Array.isArray(aim)||aim.length!==3||!aim.every(Number.isFinite))return false
  const color=p.portalNext??'blue'
  const hit=trace(p,aim)
  rest(p,'portal',time,portal.cooldown)
  const from=[r3(p.x),r3(p.y+1),r3(p.z)]
  const other=p.portals?.[color==='blue'?'orange':'blue']
  if(!hit||other&&Math.hypot(other.x-hit.x,other.y-hit.y,other.z-hit.z)<1.5){
   const end=hit??{x:p.x+(aim[0]-p.x),y:aim[1],z:p.z+(aim[2]-p.z)}
   event(time,{kind:'fizzle',who:p.id,color,from,to:[r3(end.x),r3(end.y),r3(end.z)]})
   return false
  }
  p.portals??={blue:null,orange:null}
  p.portals[color]={id:++nextId,color,...hit,at:time}
  p.portalNext=color==='blue'?'orange':'blue'
  event(time,{kind:'shot',who:p.id,color,from,to:[r3(hit.x),r3(hit.y),r3(hit.z)]})
  return true
 }
 function inside(t,g){
  if(g.floor){
   return (t.vy??0)<=.01&&Math.hypot(t.x-g.x,t.z-g.z)<portal.floorRadius&&t.y-g.y<.35&&t.y-g.y>-.3
  }
  const rx=t.x-g.x,rz=t.z-g.z,d=rx*g.nx+rz*g.nz,side=Math.abs(rx*-g.nz+rz*g.nx)
  return d<playerRadius+.32&&d>-.4&&side<portal.width&&t.y+.6>g.y-portal.height&&t.y+.6<g.y+portal.height
 }
 function pass(t,from,to,time){
  const fling=t.fling&&t.fling.until>time?Math.hypot(t.fling.x,t.fling.z):0
  const speed=Math.max(Math.abs(t.vy??0),Math.hypot(t.knockX??0,t.knockZ??0),fling)
  const out=Math.min(portal.maxOut,Math.max(portal.minOut,speed*.97))
  if(to.floor){
   Object.assign(t,{x:to.x,z:to.z,y:to.y+.12,vy:out,knockX:0,knockZ:0,fling:null})
  }else{
   const px=to.x+to.nx*(playerRadius+.5),pz=to.z+to.nz*(playerRadius+.5)
   const y=Math.max(groundAt(px,pz,to.y,open),to.y-portal.height)
   const push=Math.max(3.5,out)
   Object.assign(t,{x:px,z:pz,y,yaw:Math.atan2(to.nx,to.nz),vy:out>portal.minOut?2.5:0,knockX:to.nx*push,knockZ:to.nz*push,
    fling:out>portal.minOut?{x:to.nx*push,z:to.nz*push,start:time,until:time+2500}:null})
  }
  t.slip=null;t.flying=t.flying&&!to.floor?t.flying:false
  t.warped++;t.portalGap=time+portal.gap
  event(time,{kind:'pass',who:t.id,from:[r3(from.x),r3(from.y),r3(from.z)],to:[r3(to.x),r3(to.y),r3(to.z)],color:to.color})
 }

 return {
  // Right click with a gadget in hand.
  use(p,tool,command,time){
   if(!ready(p,tool,time))return false
   if(tool==='rewind')return useRewind(p,time)
   if(tool==='decoy')return useDecoy(p,time)
   if(tool==='magnet')return startMagnet(p,time)
   if(tool==='banana')return useBanana(p,time)
   if(tool==='portal')return shoot(p,command.toolAim,time)
   return false
  },
  hold(p,held,time,dt){if(p.magnet)holdMagnet(p,held,time,dt)},
  pop,
  clearPortals(p){p.portals=null;p.portalNext='blue'},
  tick(time,dt){
   for(const p of players.values()){
    record(p,time)
    if(p.magnet&&!live(p))p.magnet=null
    if(p.magnet&&(p.tool!=='magnet'||time-p.magnet.start>=magnet.hold))blast(p,time)
    // Thrown or flung: keep the push until landing (or until it runs out).
    if(p.fling){
     const ground=groundAt(p.x,p.z,p.y+.05,open)
     if(guarded(p)||time>=p.fling.until||!live(p)||p.y<=ground+.02&&(p.vy??0)<=0&&time-p.fling.start>150)p.fling=null
     else{p.knockX=p.fling.x;p.knockZ=p.fling.z}
    }
    // Slipping on a banana: a slide that dies away over banana.spin.
    if(p.slip){
     const k=1-(time-p.slip.start)/banana.spin
     if(guarded(p)||k<=0||!live(p))p.slip=null
     else{p.knockX=p.slip.x*banana.slip*k;p.knockZ=p.slip.z*banana.slip*k}
    }
   }
   // Decoys stand still where they were put and pop when their time is up or the owner left.
   for(const [owner,d] of decoys){
    if(players.get(d.token)!==d){decoys.delete(owner);continue}
    if(time>=d.decoyUntil||players.get(owner.token)!==owner){pop(d,time,false);continue}
    const [x,y,z]=d.decoySpot
    Object.assign(d,{x,y,z,vy:0,knockX:0,knockZ:0,moving:false,hp:d.maxHp,respawnAt:0,sitting:-1,car:-1,flying:false})
   }
   for(let i=bananas.length-1;i>=0;i--){
    const b=bananas[i]
    if(time>=b.until){bananas.splice(i,1);continue}
    for(const t of players.values()){
     if(!live(t)||t.car>=0||t.bus>=0||t.sitting>=0||t.flying||t.slip||t.npc==='dummy'||t.npc==='decoy')continue
     if(guarded(t,b.owner))continue
     if(t===b.owner&&time<b.safe)continue
     if(Math.abs(t.y-b.y)>.4||Math.hypot(t.x-b.x,t.z-b.z)>banana.radius)continue
     slip(t,b,time);bananas.splice(i,1);break
    }
   }
   // Anyone can use a portal. Both endpoints come from the same owner's pair.
   for(const owner of players.values()){
    if(!owner.portals)continue
    const {blue,orange}=owner.portals
    if(!blue||!orange||protectedAt(blue.x,blue.z)||protectedAt(orange.x,orange.z))continue
    for(const p of players.values()){
     if(!live(p)||p.car>=0||p.bus>=0||p.sitting>=0||p.npc==='dummy'||p.npc==='decoy'||(p.portalGap??0)>time)continue
     if(guarded(p))continue
     if(inside(p,blue))pass(p,blue,orange,time)
     else if(inside(p,orange))pass(p,orange,blue,time)
    }
   }
   while(events.length&&events[0].until<=time)events.shift()
  },
  snapshot(time,viewer){
   const portals=[]
   for(const owner of players.values()){
    if(!owner.portals)continue
    const paired=!!(owner.portals.blue&&owner.portals.orange)
    for(const color of colors){
     const g=owner.portals[color]
     if(g)portals.push({id:g.id,owner:owner.id,color,x:r3(g.x),y:r3(g.y),z:r3(g.z),nx:r3(g.nx),nz:r3(g.nz),floor:g.floor,paired})
    }
   }
   const past=viewer.tool==='rewind'&&able(viewer)&&ready(viewer,'rewind',time)?rewindPast(viewer.rewindTrail,time):null
   return {
    ...(past?{rewindPreview:{x:past.x,y:past.y,z:past.z,age:time-past.t}}:{}),
    portals,
    bananas:bananas.map(b=>({id:b.id,x:r3(b.x),y:r3(b.y),z:r3(b.z),yaw:+b.yaw.toFixed(2)})),
    magnets:[...players.values()].filter(p=>p.magnet).map(p=>({who:p.id,t:Math.min(1,(time-p.magnet.start)/magnet.hold)})),
    events:events.map(({until,...e})=>e),
   }
  },
 }
}
