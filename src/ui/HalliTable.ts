import * as T from 'three'
import {fruits,halli} from '../../server/shared/boardgames.mjs'
import {normalizeAppearance} from '../../server/shared/characters.mjs'
import {buildAvatar,avatarArmParts} from '../character/AvatarModel'
import {robotDuckKit} from '../character/RobotDuckKit'
import {createWearMounts,setWearMeshes} from '../character/ApparelModel'
import type {HalliView,BoardCard,PlayerSnapshot} from '../net/Network'

type Seat=HalliView['players'][number]
const width=12,height=9.4
const down=new T.Vector3(0,-1,0)
const ease=(t:number)=>t*t*(3-2*t)
const clamp=(t:number)=>Math.min(1,Math.max(0,t))
const reduced=matchMedia('(prefers-reduced-motion:reduce)')
const paint=(color:number)=>new T.MeshStandardMaterial({color,roughness:.5})
function piece(parent:T.Object3D,g:T.BufferGeometry,m:T.Material,x=0,y=0,z=0){
 const p=new T.Mesh(g,m);p.position.set(x,y,z);parent.add(p);return p
}
function disc(parent:T.Object3D,r:number,h:number,y:number,color:number,ratio=1){
 const p=piece(parent,new T.CylinderGeometry(r,r,h,80),paint(color),0,y)
 p.scale.z=ratio;return p
}
function ring(parent:T.Object3D,r:number,t:number,y:number,color:number,ratio=1){
 const p=piece(parent,new T.TorusGeometry(r,t,8,96),paint(color),0,y)
 p.rotation.x=-Math.PI/2;p.scale.y=ratio;return p
}

// Original fruit illustrations at fixed pip locations, upright for every viewer.
function cardArt(card:BoardCard|null){
 const canvas=document.createElement('canvas');canvas.width=300;canvas.height=390
 const c=canvas.getContext('2d')!,fruit=fruits.find(f=>f.id===card?.fruit)
 const rect=(inset:number,r:number,color:string)=>{
  c.beginPath();c.roundRect(inset,inset,300-2*inset,390-2*inset,r);c.fillStyle=color;c.fill()
 }
 rect(0,26,'#fff8de');rect(9,20,fruit?.color??'#203859');rect(16,15,fruit?'#fffdf4':'#32657b')
 const oval=(x:number,y:number,a:number,b:number,angle:number,color:string)=>{
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,a,b,angle,0,Math.PI*2);c.fill()
 }
 if(!card){
  c.strokeStyle='#93d6c644';c.lineWidth=5
  for(let y=50;y<370;y+=48)for(let x=54;x<280;x+=48){
   c.beginPath();c.moveTo(x,y-18);c.lineTo(x+18,y);c.lineTo(x,y+18);c.lineTo(x-18,y);c.closePath();c.stroke()
  }
  oval(150,195,74,74,0,'#1d4251');oval(150,195,57,57,0,'#ffda77')
  oval(132,187,6,9,0,'#493221');oval(168,187,6,9,0,'#493221');oval(150,209,22,10,0,'#ee8528')
 }else{
  const n=card.count
  c.fillStyle='#413630';c.font='900 54px system-ui';c.fillText(String(n),24,65)
  const spots=n===1?[[150,195]]:n===2?[[150,112],[150,278]]:n===3?[[150,101],[88,265],[212,265]]:
   [[89,111],[211,111],[89,279],[211,279],...(n===5?[[150,195]]:[])]
  for(const [x,y] of spots){
   c.save();c.translate(x,y);const scale=n===1?1.75:n===2?1.26:n===5 ? .86 : 1;c.scale(scale,scale)
   if(card.fruit==='banana'){
    c.rotate(-.24);c.beginPath();c.moveTo(-45,13);c.bezierCurveTo(-12,22,28,2,32,-42)
    c.lineTo(43,-42);c.bezierCurveTo(64,15,13,62,-45,23);c.closePath()
    c.fillStyle='#ffd532';c.fill();c.lineWidth=5;c.strokeStyle='#c27c18';c.stroke()
    oval(37,-42,9,5,.1,'#6f4622')
   }else if(card.fruit==='strawberry'){
    c.beginPath();c.moveTo(0,49);c.bezierCurveTo(-85,-13,-30,-48,0,-35);c.bezierCurveTo(30,-48,85,-13,0,49)
    c.fillStyle='#ee4050';c.fill()
    for(const [a,b] of [[-20,-7],[0,-9],[20,-7],[-11,11],[11,11],[0,28]])oval(a,b,3,5,0,'#fff4af')
    for(const a of [-1,0,1])oval(13*a,-30,9,20,a*.98,'#389047')
   }else if(card.fruit==='lime'){
    oval(0,0,47,47,0,'#49952b');oval(0,0,40,40,0,'#fbffce')
    for(let j=0;j<8;j++){c.beginPath();c.moveTo(0,0);c.arc(0,0,35,j*Math.PI/4+.055,(j+1)*Math.PI/4-.055);c.fillStyle='#a2d641';c.fill()}
    oval(0,0,6,6,0,'#fbffce')
   }else{
    oval(0,5,42,45,.2,'#773dad');oval(-12,-4,27,33,.28,'#9557d0')
    oval(-19,-10,7,13,.5,'#d7afff');oval(17,-37,22,9,-.4,'#419949')
   }
   c.restore()
  }
 }
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return new T.MeshBasicMaterial({map,alphaTest:.5,side:T.DoubleSide})
}

function character(snapshot?:PlayerSnapshot){
 const root=new T.Group(),body=new T.Group(),face=new T.Group(),arms=[new T.Group(),new T.Group()] as const
 const look=normalizeAppearance(snapshot?.appearance),wear=createWearMounts(),robot=snapshot?.npc==='aiduck'
 const feet=buildAvatar(body,face,arms,look,wear)
 setWearMeshes(wear,snapshot?.clothing)
 if(robot)robotDuckKit(body,face)
 root.add(body);body.scale.setScalar(1.24);body.position.y=-.68
 for(const f of feet)f.visible=false
 face.position.z=-.08
 const cuff=robot?new T.Mesh(new T.CylinderGeometry(.185,.185,.115,18),paint(0x75ceff)):null
 if(cuff){
  for(const arm of arms){
   const {upper,palm}=avatarArmParts(arm)
   upper.material=paint(0xeff8ff);palm.material=paint(0xc6e7ff)
   const band=cuff.clone();band.position.y=-.24;arm.add(band)
  }
 }
 // As the player lunges, a short upper arm swings first, then the paw
 // reaches across the table. Keep the paw round independently of arm length.
 const {upper:coat}=avatarArmParts(arms[0])
 const forearm=piece(body,new T.SphereGeometry(1,18,12),coat.material as T.Material)
 const elbow=piece(body,new T.SphereGeometry(.163,16,12),robot?paint(0x79bcf5):forearm.material as T.Material)
 const inverse=new T.Quaternion()
 const aim=new T.Vector3(),joint=new T.Vector3(),tip=new T.Vector3()
 function pose(x:number,z:number,reach:number,lift:number){
  const a=Math.atan2(-x,-z),dist=Math.hypot(x,z)
  root.rotation.y=a;root.position.set(x,0,z)
  face.rotation.set(-1.02,-a-x*.1,0,'YXZ')
  body.position.z=reach*(dist*.24)
  for(let i=0;i<2;i++){
   const arm=arms[i],side=i?-1:1,{upper,palm,stripes,upperPosition}=avatarArmParts(arm)
   const t=i?0:reach
   arm.position.set(side*.38,.77,.07)
   tip.set(side*.54*(1-t),.77+.44*t+(i?0:lift),.39+(dist*.76/1.24-.39)*t)
   joint.copy(arm.position).lerp(tip,.47)
   joint.x+=side*(.095+.31*t)
   joint.y-=.1*t
   if(!i){
    elbow.visible=forearm.visible=t>.01
    elbow.position.copy(joint)
    forearm.position.copy(joint).lerp(tip,.5)
    aim.subVectors(tip,joint)
    forearm.scale.set(.153,aim.length()*.54+.08,.16)
    forearm.quaternion.setFromUnitVectors(down,aim.normalize())
   }
   aim.copy(tip).lerp(joint,clamp(t*4)).sub(arm.position)
   const len=aim.length()
   arm.quaternion.setFromUnitVectors(down,aim.normalize())
   upper.position.set(0,-len*.48,0);upper.scale.y=len*.54+.074
   palm.position.copy(tip).sub(arm.position).applyQuaternion(inverse.copy(arm.quaternion).invert())
   palm.scale.setScalar(.17+.055*t)
   for(const {mark,position} of stripes){
    mark.position.copy(position).sub(upperPosition);mark.position.y*=upper.scale.y/.253;mark.position.add(upper.position)
   }
  }
 }
 return {root,pose}
}

type Place={
 id:string;look:string;avatar:ReturnType<typeof character>;label:HTMLDivElement;card:T.Mesh<T.PlaneGeometry,T.Material>
 shadow:T.Mesh;halo:T.Mesh;back:T.Mesh;face:string;flipAt:number;landAt:number;strike:number
}
export class HalliTable{
 private scene=new T.Scene()
 private camera=new T.OrthographicCamera(-width/2,width/2,height/2,-height/2,.1,40)
 private renderer=new T.WebGLRenderer({alpha:true,antialias:true})
 private dome=new T.Group()
 private wave=ring(this.scene,.62,.035,.34,0xffea86)
 private places=new Map<string,Place>()
 private cards=new Map<string,T.Material>()
 private plane=new T.PlaneGeometry(1.14,1.48).rotateX(-Math.PI/2)
 private lastView?:HalliView
 private lastSize=0
 private latest=-Infinity
 private inMotion=false
 private localAt=-Infinity
 private dirty=true
 constructor(private board:HTMLElement){
  const {scene,camera,dome,renderer}=this
  camera.position.set(0,16,0);camera.up.set(0,0,-1);camera.lookAt(0,0,0)
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));board.prepend(renderer.domElement)
  const sun=new T.DirectionalLight(0xffeac9,2.15);sun.position.set(-5,9,-6)
  scene.add(new T.HemisphereLight(0xfff8ed,0xecd2bb,1.82),sun,dome)
  // Walnut rail, brass inlay, padded felt and a raised brass service bell.
  disc(scene,5.05,.25,-.24,0x522815,.703)
  disc(scene,4.99,.17,-.09,0xaf6135,.7)
  ring(scene,4.94,.045,0,0xf5bb70,.7)
  disc(scene,4.72,.08,-.015,0x11534a,.696)
  disc(scene,4.61,.04,.02,0x207660,.695)
  ring(scene,4.43,.018,.05,0xa2ce92,.69)
  ring(scene,.86,.016,.065,0xdbb871)
  for(let i=0;i<32;i++){
   const a=i*Math.PI/16
   const dot=piece(scene,new T.BoxGeometry(.063,.02,.063),paint(0xffce7a),4.86*Math.sin(a),.017,3.39*Math.cos(a))
   dot.rotation.y=Math.PI/4
  }
  disc(scene,.71,.065,.08,0x133e36)
  disc(scene,.655,.1,.145,0x381f21);ring(scene,.58,.046,.2,0xc17a28)
  const brass=new T.MeshStandardMaterial({color:0xffb82d,roughness:.24,metalness:.22})
  piece(dome,new T.SphereGeometry(.55,48,24,0,Math.PI*2,0,Math.PI/2),brass,0,.22).scale.y=.65
  ring(dome,.54,.032,.234,0xffdd78)
  disc(dome,.135,.14,.61,0x90561a);disc(dome,.225,.09,.727,0xffd671)
  ring(dome,.205,.022,.77,0xfff8c4)
 }
 private art(top:BoardCard|null){
  const key=top?top.fruit+top.count:'back'
  if(!this.cards.has(key))this.cards.set(key,cardArt(top))
  return this.cards.get(key)!
 }
 private place(p:Seat,snapshot?:PlayerSnapshot){
  const look=JSON.stringify([snapshot?.appearance,snapshot?.clothing,snapshot?.npc])
  let s=this.places.get(p.id)
  if(!s){
   const label=document.createElement('div');label.className='hg-name'
   label.setAttribute('role','img')
   label.append(document.createElement('b'),document.createElement('small'));this.board.append(label)
   const avatar=character(snapshot),card=new T.Mesh(this.plane,this.art(null))
   const back=new T.Mesh(this.plane,this.art(null))
   this.scene.add(avatar.root,card,back)
   const halo=ring(this.scene,.79,.052,.09,0xffd864)
   const shadow=disc(this.scene,.81,.02,.066,0x143c34,.81)
   s={id:p.id,look,avatar,label,card,halo,shadow,back,face:'',flipAt:0,landAt:0,strike:-Infinity}
   this.places.set(p.id,s)
  }else if(snapshot&&look!==s.look){
   this.scene.remove(s.avatar.root);s.avatar=character(snapshot);s.look=look;this.scene.add(s.avatar.root);this.dirty=true
  }
  return s
 }
 strike(id:string,now:number,local=false){
  if(local)this.localAt=now
  const seat=this.places.get(id)
  if(!seat)return
  this.latest=seat.strike=now;this.dirty=true
 }
 confirm(id:string,me:boolean,now:number){
  if(!me||now-this.localAt>halli.ringCooldown)this.strike(id,now)
 }
 private remove(s:Place){
  this.scene.remove(s.avatar.root,s.card,s.back,s.halo,s.shadow)
  for(const m of [s.halo,s.shadow]){m.geometry.dispose();(m.material as T.Material).dispose()}
  s.label.remove();this.places.delete(s.id)
 }
 reset(){
  for(const s of this.places.values())this.remove(s)
  this.localAt=this.latest=-Infinity;this.lastView=undefined;this.dirty=true
 }
 update(view:HalliView,players:PlayerSnapshot[],now:number){
  const size=this.board.clientWidth
  if(size!==this.lastSize&&size){
   this.renderer.setSize(size,Math.round(size*height/width),false);this.lastSize=size;this.dirty=true
  }
  const fresh=view!==this.lastView
  if(fresh){
   for(const s of this.places.values())if(!view.players.some(p=>p.id===s.id))this.remove(s)
   this.lastView=view
  }
  const moving=now-this.latest<440||view.players.some(p=>p.flipping)
  this.dirty||=moving||this.inMotion
  this.inMotion=moving
  if(!fresh&&!this.dirty)return
  const mine=Math.max(0,view.players.findIndex(p=>p.me)),count=view.players.length
  view.players.forEach((p,i)=>{
   const s=fresh?this.place(p,players.find(q=>q.id===p.id)):this.places.get(p.id)!
   const angle=(i-mine)*2*Math.PI/count,dx=Math.sin(angle),dz=Math.cos(angle)
   const x=4.64*dx,z=3.37*dz
   const {card,label,avatar,shadow,halo,back}=s
   if(fresh){
    const name=(view.host?.id===p.id?'♛ ':'')+p.name+(p.me?' · 나':'')
    const stat=p.out?(p.left?'나감':'탈락'):view.phase==='waiting'?'준비':'남은 '+p.closed+' · 낸 '+p.open
    const key=[i,angle,count,name,stat,p.turn,p.me,p.left,p.out,p.top?.fruit,p.top?.count,p.flipping].join('|')
    if(s.face!==key){
     s.face=key;this.dirty=true
     label.children[0].textContent=name;label.children[1].textContent=stat
     label.classList.toggle('me',p.me);label.classList.toggle('turn',p.turn);label.classList.toggle('out',p.out)
     const axial=Math.abs(dz)>.97
     label.style.left=(50+(axial?1.98:x*1.035)*100/width)+'%'
     label.style.top=(50+(axial?dz*4.04:z+(dz<-.1?-1.21:1.18))*100/height)+'%'
     label.title=p.top?fruits.find(f=>f.id===p.top?.fruit)!.name+' '+p.top.count+'개':''
     label.setAttribute('aria-label',name+' '+stat+' '+label.title)
     shadow.position.set(x,.066,z+.09);halo.position.set(x,.09,z)
     halo.visible=p.turn;avatar.root.visible=!p.left;shadow.visible=!p.left
     if(p.flipping&&!s.landAt){
      s.flipAt=now;s.landAt=now+Math.max(1,view.flipIn-halli.flipGap)
     }else if(!p.flipping){s.landAt=0}
    }
   }
   const age=now-s.strike,hit=age<430
   if(!this.dirty)return
   const reach=hit?ease(clamp(age/130))*ease(clamp((430-age)/245)):0
   const lift=hit ? .44*Math.sin(Math.PI*reach) : 0
   avatar.pose(x,z,reach,lift)
   const t=p.flipping&&!reduced.matches?clamp((now-s.flipAt)/Math.max(1,s.landAt-s.flipAt)):1
   const travel=1-ease(t)
   card.visible=!!p.top||!p.left&&!p.flipping
   card.material=this.art(p.top)
   card.position.set(dx*2.59,.115,dz*1.79)
   // Do not expose the incoming face until the authoritative flip lands.
   // The previous face remains in play throughout the server's flip delay.
   back.visible=p.flipping
   if(p.flipping){
    const side=Math.sin(Math.PI*t)*.4
    back.position.set(card.position.x+dx*.8*travel+dz*side,.16+.68*Math.sin(Math.PI*t),card.position.z+dz*.68*travel-dx*side)
    back.rotation.z=travel*Math.PI;back.rotation.y=travel*.23
   }
  })
  if(!this.dirty)return
  const elapsed=now-this.latest
  this.dome.position.y=-.098*Math.sin(Math.PI*clamp((elapsed-95)/150))
  this.wave.visible=elapsed>100&&elapsed<340
  this.wave.scale.setScalar(1+.35*clamp((elapsed-100)/240))
  this.renderer.render(this.scene,this.camera);this.dirty=false
 }
}
