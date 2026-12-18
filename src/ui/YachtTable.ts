import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type {PlayerSnapshot,YachtView} from '../net/Network'
import {character,disc,ring,paint,piece} from './BoardModels'

const up=new T.Vector3(0,1,0),front=new T.Vector3(0,0,1)
const normals=[up,new T.Vector3(1,0,0),front,new T.Vector3(0,0,-1),new T.Vector3(-1,0,0),new T.Vector3(0,-1,0)]
const pips=[[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]]
const half=.48,bevel=.103,felt=.045
const clamp=(t:number)=>Math.max(0,Math.min(1,t))
const smooth=(t:number)=>t*t*(3-2*t)
const reduced=matchMedia('(prefers-reduced-motion:reduce)')
export const tossDuration=890
const rest=[[-1.86,-.78],[0,-.88],[1.84,-.72],[-1.03,1.03],[1.02,1.01]]
const cube=new RoundedBoxGeometry(2*half,2*half,2*half,4,bevel)
const ivory=paint(0xfff4d7),ruby=paint(0xde3936),ink=paint(0x19223c)
const dot=new T.CircleGeometry(.085,20)
const shadowGeo=new T.CircleGeometry(.67,32).rotateX(-Math.PI/2)

class Die{
 readonly body=new T.Group()
 private shadow=new T.Mesh(shadowGeo,new T.MeshBasicMaterial({color:0x08182e,transparent:true,opacity:.48,depthWrite:false}))
 private marker:T.Mesh
 private finish=new T.Quaternion()
 private end=new T.Vector3()
 private from=new T.Vector3()
 private axis=new T.Vector3()
 private spin=new T.Quaternion()
 private tangent=new T.Vector3()
 private delay=0
 private rolling=false
 private rotation=new T.Matrix4()
 private value=0
 private sequence=-1
 constructor(scene:T.Scene,readonly index:number,readonly button:HTMLButtonElement){
  piece(this.body,cube,ivory)
  // Number opposite faces in pairs summing to seven. Pips turn with the solid.
  normals.forEach((normal,i)=>{
   const side=new T.Group()
   side.quaternion.setFromUnitVectors(front,normal);this.body.add(side)
   for(const k of pips[i]){
    const pip=piece(side,dot,i?ink:ruby,(k%3-1)*.235,(Math.floor(k/3)-1)*.235,half+.002)
    if(!i)pip.scale.setScalar(1.48)
   }
  })
  this.marker=ring(scene,.753,.049,.08,0xffcd46)
  scene.add(this.shadow,this.body)
 }
 reset(){this.sequence=-1;this.value=0;this.rolling=false}
 set(n:number,seq:number,held:boolean,launch:T.Vector3|null,camera:T.Camera){
  const i=this.index,[x,z]=rest[i]
  const retained=(held||seq===this.sequence)&&this.value===n&&this.end.y>0
  this.sequence=seq
  this.value=n
  if(!retained)this.rolling=!!launch&&!held
  if(!retained){
   const seed=seq*7.31+i*3.67
   const yaw=.24*Math.sin(seed)
   this.end.set(x+.12*Math.cos(seed),felt+half,z+.085*Math.sin(seed))
   this.finish.setFromAxisAngle(up,yaw).multiply(this.spin.setFromUnitVectors(normals[(n||i+1)-1],up))
   if(launch){
    this.from.copy(launch)
    this.tangent.subVectors(this.end,this.from).setY(0).normalize()
    // Roll about the leading bottom edge for the last quarter turn.
    const local=this.tangent.clone().applyAxisAngle(up,-yaw)
    if(Math.abs(local.x)>Math.abs(local.z))local.set(Math.sign(local.x),0,0)
    else local.set(0,0,Math.sign(local.z))
    this.tangent.copy(local).applyAxisAngle(up,yaw)
    this.axis.crossVectors(up,this.tangent)
    this.delay=.028*((i+seq)%5)
   }
  }
  this.marker.position.set(this.end.x,.08,this.end.z);this.marker.visible=held
  const screen=this.end.clone().project(camera)
  this.button.style.left=(50+screen.x*50)+'%';this.button.style.top=(50-screen.y*50)+'%'
 }
 draw(elapsed:number){
  const {body,shadow,end,finish}=this
  const t=this.rolling?clamp((elapsed-.15-this.delay)/(.85-this.delay)):1
  this.button.hidden=t<1
  body.visible=shadow.visible=t>0&&this.value>0
  const spread=smooth(clamp(t/.46))
  body.scale.setScalar(.35+.65*spread)
  if(t<=0)return
  let air=0
  if(t>=1){
   body.position.copy(end);body.quaternion.copy(finish)
  }else{
   const flight=clamp(t/.75),roll=smooth(clamp((t-.75)/.25))
   const angle=(1-roll)*Math.PI/2+(1-flight)*(Math.PI*2+this.index*.48)
   body.quaternion.setFromAxisAngle(this.axis,-angle)
    .multiply(this.spin.setFromAxisAngle(up,(1-flight)*(this.index%2?-3.7:4.7))).multiply(finish)
   const m=this.rotation.makeRotationFromQuaternion(body.quaternion).elements
   const base=bevel+(half-bevel)*(Math.abs(m[1])+Math.abs(m[5])+Math.abs(m[9]))
   if(t<.75){
    // Three successively shorter ballistic arcs; the support height follows the rotating cube.
    const [a,b,h]=t<.43?[0,.43,1.42]:t<.64?[.43,.64,.31]:[.64,.75,.075]
    const u=(t-a)/(b-a)
    air=4*h*u*(1-u)+(a===0?(1-u)*Math.max(.12,this.from.y-base):0)
    const travel=flight*(1.84-.84*flight)
    body.position.lerpVectors(this.from,end,travel).addScaledVector(this.tangent,-2*(half-bevel)*travel)
   }else{
    body.position.copy(end).addScaledVector(this.tangent,(half-bevel)*(Math.cos(angle)-Math.sin(angle)-1))
   }
   body.position.y=felt+base*body.scale.x+air
  }
  shadow.position.set(body.position.x+.07+.08*air,.057,body.position.z+.08+.08*air)
  shadow.material.opacity=.45/(1+air*2);shadow.scale.setScalar(body.scale.x*(1+.24*air))
 }
}

type Guest={avatar:ReturnType<typeof character>;look:string;label:HTMLElement;halo:T.Mesh;x:number;z:number}
export class YachtTable{
 private scene=new T.Scene()
 private camera=new T.OrthographicCamera(-6,6,4.6,-4.6,.1,40)
 private renderer=new T.WebGLRenderer({alpha:true,antialias:true})
 private guests=new Map<string,Guest>()
 private dice:Die[]
 private key=''
 private size=0
 private thrower?:Guest
 private lastFrame=false
 constructor(private stage:HTMLElement,buttons:HTMLButtonElement[]){
  const {scene,camera,renderer}=this
  camera.position.set(0,16,7);camera.lookAt(0,0,0);camera.updateMatrixWorld()
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));stage.prepend(renderer.domElement)
  const sun=new T.DirectionalLight(0xfff3de,2.24);sun.position.set(-4,9,-4)
  scene.add(sun,new T.HemisphereLight(0xfff9ee,0xcacdeb,1.72))
  disc(scene,5.24,.38,-.24,0x482431,.73)
  disc(scene,5.21,.21,-.097,0x985439,.73)
  ring(scene,5.12,.055,.07,0xffbf65,.73)
  disc(scene,4.88,.12,-.018,0x214677,.72)
  ring(scene,4.84,.09,.087,0x201e40,.72)
  ring(scene,4.58,.022,.07,0xd2b06b,.71)
  for(let i=0;i<32;i++){
   const a=i*Math.PI/16
   const star=piece(scene,new T.BoxGeometry(.083,.02,.083),paint(0xffdf9a),4.37*Math.sin(a),.06,3.08*Math.cos(a))
   star.rotation.y=Math.PI/4
  }
  this.dice=buttons.map((button,i)=>new Die(scene,i,button))
 }
 private remove(p:Guest){
  this.scene.remove(p.avatar.root,p.halo);p.label.remove()
  p.halo.geometry.dispose();(p.halo.material as T.Material).dispose()
 }
 reset(){
  for(const d of this.dice)d.reset()
  for(const p of this.guests.values())this.remove(p)
  this.guests.clear();this.key='';this.thrower=undefined;this.lastFrame=false
 }
 update(view:YachtView,snapshots:PlayerSnapshot[],elapsed:number,newRoll:boolean){
  const size=this.stage.clientWidth,resize=size!==this.size
  if(resize&&size){this.size=size;this.renderer.setSize(size,Math.round(size*9.2/12),false)}
  const moving=elapsed<1&&!reduced.matches
  const looks=view.players.map(p=>snapshots.find(q=>q.id===p.id))
  const key=JSON.stringify([view.rollSeq,view.dice,view.held,view.players.map((p,i)=>[p.id,p.name,p.turn,p.total,p.left,looks[i]?.appearance,looks[i]?.clothing,looks[i]?.npc])])
  const changed=this.key!==key
  if(!changed&&!resize&&!moving&&!this.lastFrame)return
  this.lastFrame=moving
  if(changed){
   this.key=key
   for(const [id,g] of this.guests)if(!view.players.some(p=>p.id===id)){this.remove(g);this.guests.delete(id)}
   const mine=Math.max(0,view.players.findIndex(p=>p.me))
   let active:Guest|undefined
   view.players.forEach((p,i)=>{
    const snap=looks[i],look=JSON.stringify([snap?.appearance,snap?.clothing,snap?.npc])
    let g=this.guests.get(p.id)
    if(!g||snap&&g.look!==look){
     if(g)this.remove(g)
     const label=document.createElement('div');label.className='yd-name';this.stage.append(label)
     g={avatar:character(snap),label,look,x:0,z:0,halo:ring(this.scene,.83,.05,.14,0xffd752)}
     this.scene.add(g.avatar.root);this.guests.set(p.id,g)
    }
    const angle=(i-mine)*2*Math.PI/view.players.length
    const x=g.x=4.57*Math.sin(angle),z=g.z=3.45*Math.cos(angle)
    g.avatar.pose(x,z,0,0,true);g.avatar.root.visible=!p.left
    g.halo.position.set(x,.14,z);g.halo.visible=p.turn
    g.label.textContent=p.name+(p.me?' · 나':'')+'  '+p.total+'점'
    g.label.classList.toggle('turn',p.turn)
    const middle=Math.abs(x)<.1
    g.label.style.left=(50+(middle?2.17:x)*100/12)+'%'
    g.label.style.top=(50+(middle?z:z*.93+1.12)*100/9.2)+'%'
    if(p.turn)active=g
   })
   this.thrower=active
   let launch:T.Vector3|null=null
   if(active&&newRoll&&moving){
    const {avatar,x,z}=active
    launch=avatar.pose(x,z,1,.65,true).clone()
    avatar.root.localToWorld(launch)
   }
   this.dice.forEach((d,i)=>d.set(view.dice[i],view.rollSeq,view.held[i],launch,this.camera))
  }
  if(this.thrower){
   const {avatar,x,z}=this.thrower
   const action=moving?smooth(clamp(elapsed/.15))*smooth(clamp((.5-elapsed)/.28)):0
   avatar.pose(x,z,action,.65*action,true)
  }
  for(const die of this.dice)die.draw(moving?elapsed:1)
  this.renderer.render(this.scene,this.camera)
 }
}
