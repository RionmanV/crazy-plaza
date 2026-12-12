import * as T from 'three'
import type {Toys,ToyPortal,ToyBanana,ToyEvent} from '../net/Network'
import {renderCulled} from '../world/cull'

// 장난감 도구 on screen (server/game/gadgets.mjs): portals, banana peels, the magnet's pull, and
// the one-off effects (portal shots, going through, rewind afterimages, a decoy popping into
// confetti, the magnet's blast, a slip).
// A portal pair shows what lies beyond: each portal's inside is a small picture taken from the
// other portal looking out (one picture a frame, taking turns), with a swirl round the rim. A
// portal whose partner is not out yet shows only its swirling skin.
type Where=(id:string)=>T.Vector3|undefined
const colors={blue:{rim:0x2f8cff,glow:0x9bdcff},orange:{rim:0xff7a1a,glow:0xffcf8a}} as const
const wallSize=[.62,1.0],floorSize=[.74,.96]
const disc=new T.CircleGeometry(1,48),rimShape=new T.RingGeometry(1,1.12,64),haloShape=new T.RingGeometry(1.08,1.5,64)
const discVertex=`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const discFragment=`uniform sampler2D view;uniform float hasView;uniform vec3 color;uniform vec3 glow;uniform float time;varying vec2 vUv;
void main(){
 vec2 p=vUv*2.-1.;float r=length(p);if(r>1.)discard;
 float a=atan(p.y,p.x);
 float swirl=.5+.5*sin(a*3.-r*10.+time*4.);
 vec3 skin=mix(color*.45,glow,swirl*(.35+.65*r));
 vec3 through=texture2D(view,vUv).rgb;
 float edge=smoothstep(.7,1.,r);
 vec3 inside=mix(through,mix(color,glow,swirl),edge*.9);
 gl_FragColor=vec4(mix(skin,inside,hasView),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`
type PortalView={id:number;group:T.Group;disc:T.Mesh<T.CircleGeometry,T.ShaderMaterial>;rim:T.Mesh<T.RingGeometry,T.MeshBasicMaterial>;halo:T.Mesh<T.RingGeometry,T.MeshBasicMaterial>;sparks:T.Points<T.BufferGeometry,T.PointsMaterial>;target:T.WebGLRenderTarget;born:number;data:ToyPortal}
function portalMesh(p:ToyPortal,now:number):PortalView{
 const c=colors[p.color],group=new T.Group()
 const target=new T.WebGLRenderTarget(192,288)
 const material=new T.ShaderMaterial({vertexShader:discVertex,fragmentShader:discFragment,side:T.DoubleSide,
  uniforms:{view:{value:target.texture},hasView:{value:0},color:{value:new T.Color(c.rim)},glow:{value:new T.Color(c.glow)},time:{value:0}}})
 const inside=new T.Mesh(disc,material)
 const rim=new T.Mesh(rimShape,new T.MeshBasicMaterial({color:c.rim,side:T.DoubleSide,toneMapped:false}))
 const halo=new T.Mesh(haloShape,new T.MeshBasicMaterial({color:c.glow,side:T.DoubleSide,transparent:true,opacity:.35,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}))
 const count=28,spots=new Float32Array(count*3)
 const sparks=new T.Points(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(spots,3)),new T.PointsMaterial({color:c.glow,size:.09,transparent:true,opacity:.9,blending:T.AdditiveBlending,depthWrite:false}))
 rim.position.z=.004;halo.position.z=.002;sparks.position.z=.01
 group.add(inside,rim,halo,sparks)
 return {id:p.id,group,disc:inside,rim,halo,sparks,target,born:now,data:p}
}
function place(view:PortalView,p:ToyPortal){
 const [rx,ry]=p.floor?floorSize:wallSize
 view.group.position.set(p.x,p.floor?p.y+.035:p.y,p.z)
 if(p.floor){view.group.rotation.set(-Math.PI/2,0,0)}
 else{view.group.rotation.set(0,0,0);view.group.lookAt(p.x+p.nx,p.y,p.z+p.nz)}
 for(const m of [view.disc,view.rim,view.halo])m.scale.set(rx,ry,1)
 view.sparks.userData.size=[rx,ry]
 view.data=p
}
// A banana peel lying open: four yellow strips round a pale middle, a brown stalk.
const peelPaint=new T.MeshStandardMaterial({color:0xf5c842,roughness:.7}),tipPaint=new T.MeshStandardMaterial({color:0x6b4a22,roughness:.8}),fleshPaint=new T.MeshStandardMaterial({color:0xf6ecc4,roughness:.9})
const stripShape=new T.BoxGeometry(.1,.025,.3),tipShape=new T.BoxGeometry(.06,.03,.05),middleShape=new T.SphereGeometry(.085,10,8),stalkShape=new T.CylinderGeometry(.025,.03,.12,6)
function peel(){
 const g=new T.Group(),inner=new T.Group();g.add(inner);inner.scale.setScalar(1.6)
 for(let k=0;k<4;k++){
  const arm=new T.Group();arm.rotation.y=k*Math.PI/2+(k%2?.2:-.1);inner.add(arm)
  const strip=new T.Mesh(stripShape,peelPaint);strip.position.set(0,.03,.17);strip.rotation.x=.18;strip.castShadow=true;arm.add(strip)
  const tip=new T.Mesh(tipShape,tipPaint);tip.position.set(0,.005,.32);arm.add(tip)
 }
 const middle=new T.Mesh(middleShape,fleshPaint);middle.position.y=.07;middle.scale.y=.8;inner.add(middle)
 const stalk=new T.Mesh(stalkShape,tipPaint);stalk.position.y=.16;stalk.rotation.z=.4;inner.add(stalk)
 return g
}
type Bit={mesh:T.Object3D;v:T.Vector3;spin:T.Vector3;age:number;life:number;fall:number;grow:number;fade:boolean}
const ghostPaint=(opacity:number)=>new T.MeshBasicMaterial({color:0x8ef0ff,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending})
const ghostBody=new T.CapsuleGeometry(.3,.35,4,10),ghostHead=new T.SphereGeometry(.24,12,10)
const puffShape=new T.SphereGeometry(.28,10,8),confettiShape=new T.PlaneGeometry(.09,.13),ringShape=new T.RingGeometry(.86,1,48),fieldShape=new T.RingGeometry(.95,1,64),beamShape=new T.SphereGeometry(.13,10,8)
const confettiColors=[0xff5d73,0xffd23f,0x3ec1d3,0x7bd389,0xb388ff,0xff9f43,0xffffff]
export class GadgetFx{
 private readonly portals=new Map<number,PortalView>()
 private readonly peels=new Map<number,T.Group>()
 private readonly fields=new Map<string,T.Group>()
 private readonly bits:Bit[]=[]
 private readonly shots:{mesh:T.Mesh;from:T.Vector3;to:T.Vector3;age:number;length:number;color:'blue'|'orange';ok:boolean}[]=[]
 private readonly seen=new Set<number>()
 private readonly camera=new T.PerspectiveCamera(80,wallSize[0]/wallSize[1],.05,90)
 private turn=0
 private version=-1
 constructor(private readonly scene:T.Scene,private readonly onEvent:(event:ToyEvent)=>void,private readonly onOpen:(portal:ToyPortal)=>void){}
 update(toys:Toys,now:number,version:number,where:Where,dt:number){
  if(version!==this.version){
   this.version=version
   this.syncPortals(toys.portals,now)
   this.syncPeels(toys.bananas)
   for(const e of toys.events)if(!this.seen.has(e.id)){this.seen.add(e.id);this.play(e,where);this.onEvent(e)}
   if(this.seen.size>400){const keep=new Set(toys.events.map(e=>e.id));for(const id of this.seen)if(!keep.has(id))this.seen.delete(id)}
  }
  this.animatePortals(now,dt)
  this.animateFields(toys.magnets,now,where)
  this.animateBits(dt)
  this.animateShots(dt)
 }
 private syncPortals(list:readonly ToyPortal[],now:number){
  const current=new Set(list.map(p=>p.id))
  for(const [id,v] of this.portals)if(!current.has(id)){
   this.scene.remove(v.group)
   v.target.dispose()
   for(const mesh of [v.disc,v.rim,v.halo,v.sparks])mesh.material.dispose()
   v.sparks.geometry.dispose()
   this.portals.delete(id)
  }
  for(const p of list){
   let v=this.portals.get(p.id)
   if(!v){v=portalMesh(p,now);this.scene.add(v.group);this.portals.set(p.id,v);this.onOpen(p)}
   place(v,p)
  }
 }
 private partner(v:PortalView){
  for(const other of this.portals.values())if(other.data.owner===v.data.owner&&other.data.color!==v.data.color)return other
  return undefined
 }
 private animatePortals(now:number,dt:number){
  for(const v of this.portals.values()){
   const open=Math.min(1,(now-v.born)/260),s=open<1?1-Math.pow(1-open,3):1
   v.group.scale.setScalar(Math.max(.01,s))
   v.disc.material.uniforms.time.value=now/1000
   const paired=v.data.paired&&!!this.partner(v)
   v.disc.material.uniforms.hasView.value=T.MathUtils.damp(v.disc.material.uniforms.hasView.value,paired&&v.target.texture.userData.ready?1:0,6,dt)
   ;(v.halo.material as T.MeshBasicMaterial).opacity=.18+.08*Math.sin(now/180+v.id)
   const [rx,ry]=v.sparks.userData.size as number[],spots=v.sparks.geometry.attributes.position as T.BufferAttribute
   for(let i=0;i<spots.count;i++){
    const a=i/spots.count*Math.PI*2+now/700*(i%2?1:-1.3),wob=1.06+.08*Math.sin(now/120+i*1.7)
    spots.setXYZ(i,Math.cos(a)*rx*wob,Math.sin(a)*ry*wob,0)
   }
   spots.needsUpdate=true
  }
 }
 // After the main picture: refresh what one paired portal shows (taking turns), if it is near.
 renderViews(renderer:T.WebGLRenderer,from:T.Camera){
  const ready=[...this.portals.values()].filter(v=>v.data.paired&&this.partner(v)&&v.group.position.distanceTo(from.position)<160)
  if(!ready.length)return
  const v=ready[this.turn++%ready.length],exit=this.partner(v)!.data
  const [rx,ry]=v.data.floor?floorSize:wallSize
  this.camera.aspect=rx/ry;this.camera.updateProjectionMatrix()
  if(exit.floor){
   this.camera.position.set(exit.x,exit.y+.12,exit.z);this.camera.up.set(0,0,-1);this.camera.lookAt(exit.x,exit.y+5,exit.z)
  }else{
   this.camera.position.set(exit.x+exit.nx*.12,exit.y,exit.z+exit.nz*.12);this.camera.up.set(0,1,0);this.camera.lookAt(exit.x+exit.nx*5,exit.y,exit.z+exit.nz*5)
  }
  const hidden=[...this.portals.values()].map(p=>p.group)
  for(const g of hidden)g.visible=false
  const before=renderer.getRenderTarget()
  try{renderer.setRenderTarget(v.target);renderCulled(renderer,this.scene,this.camera)}
  finally{renderer.setRenderTarget(before);for(const g of hidden)g.visible=true}
  v.target.texture.userData.ready=true
 }
 private syncPeels(list:readonly ToyBanana[]){
  const current=new Set(list.map(b=>b.id))
  for(const [id,g] of this.peels)if(!current.has(id)){this.scene.remove(g);this.peels.delete(id)}
  for(const b of list){
   let g=this.peels.get(b.id)
   if(!g){g=peel();this.scene.add(g);this.peels.set(b.id,g)}
   g.position.set(b.x,b.y+.01,b.z);g.rotation.y=b.yaw
  }
 }
 // The magnet's pull: rings closing in on the glove, faster the longer it is held.
 private animateFields(list:readonly {who:string;t:number}[],now:number,where:Where){
  const live=new Set(list.map(m=>m.who))
  for(const [who,g] of this.fields)if(!live.has(who)){this.scene.remove(g);this.fields.delete(who)}
  for(const m of list){
   const at=where(m.who);if(!at)continue
   let g=this.fields.get(m.who)
   if(!g){
    g=new T.Group()
    for(let k=0;k<4;k++){const ring=new T.Mesh(fieldShape,new T.MeshBasicMaterial({color:k%2?0xff4d6d:0x5aa9ff,transparent:true,opacity:.5,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));ring.rotation.x=-Math.PI/2;g.add(ring)}
    const core=new T.Mesh(puffShape,new T.MeshBasicMaterial({color:0xffe1ea,transparent:true,opacity:.6,blending:T.AdditiveBlending,depthWrite:false}));core.position.y=.9;g.add(core)
    this.scene.add(g);this.fields.set(m.who,g)
   }
   g.position.set(at.x,at.y+.15,at.z)
   g.children.forEach((ring,k)=>{
    if(k>=4){ring.scale.setScalar(.6+.5*m.t+.15*Math.sin(now/60));return}
    const phase=((now/1000)*(1.2+m.t*1.6)+k/4)%1,r=9*(1-phase)+.6
    ring.scale.setScalar(r);((ring as T.Mesh).material as T.MeshBasicMaterial).opacity=.1+.45*phase
   })
  }
 }
 private bit(mesh:T.Object3D,v:T.Vector3,life:number,{fall=0,grow=0,spin=new T.Vector3(),fade=true}={}){
  this.scene.add(mesh);this.bits.push({mesh,v,spin,age:0,life,fall,grow,fade})
 }
 private animateBits(dt:number){
  for(let i=this.bits.length-1;i>=0;i--){
   const b=this.bits[i];b.age+=dt
   if(b.age>=b.life){this.scene.remove(b.mesh);this.bits.splice(i,1);continue}
   b.v.y-=b.fall*dt;b.mesh.position.addScaledVector(b.v,dt)
   b.mesh.rotation.x+=b.spin.x*dt;b.mesh.rotation.y+=b.spin.y*dt;b.mesh.rotation.z+=b.spin.z*dt
   if(b.grow)b.mesh.scale.multiplyScalar(1+b.grow*dt)
   if(b.fade)b.mesh.traverse(o=>{const m=(o as T.Mesh).material as T.Material&{opacity?:number;userData:{base?:number}};if(m&&'opacity' in m){m.userData.base??=m.opacity;m.opacity=m.userData.base!*(1-b.age/b.life)}})
  }
 }
 private animateShots(dt:number){
  for(let i=this.shots.length-1;i>=0;i--){
   const s=this.shots[i];s.age+=dt
   const t=Math.min(1,s.age*75/Math.max(.1,s.length))
   s.mesh.position.lerpVectors(s.from,s.to,t)
   if(t>=1){
    this.scene.remove(s.mesh);this.shots.splice(i,1)
    this.splash(s.to,s.ok?colors[s.color].glow:0x9a9a9a,s.ok?10:6)
   }
  }
 }
 private splash(at:T.Vector3,color:number,count:number){
  for(let k=0;k<count;k++){
   const m=new T.Mesh(beamShape,new T.MeshBasicMaterial({color,transparent:true,opacity:.9,blending:T.AdditiveBlending,depthWrite:false}))
   m.position.copy(at);m.scale.setScalar(.35)
   this.bit(m,new T.Vector3((Math.random()-.5)*5,Math.random()*3,(Math.random()-.5)*5),.45,{fall:9})
  }
 }
 private ring(x:number,y:number,z:number,color:number,size:number,life:number,flat=true){
  const m=new T.Mesh(ringShape,new T.MeshBasicMaterial({color,transparent:true,opacity:.85,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}))
  m.position.set(x,y,z);if(flat)m.rotation.x=-Math.PI/2;m.scale.setScalar(.3)
  this.bit(m,new T.Vector3(),life,{grow:size/life})
 }
 private puff(x:number,y:number,z:number,count=8,color=0xffffff){
  for(let k=0;k<count;k++){
   const m=new T.Mesh(puffShape,new T.MeshBasicMaterial({color,transparent:true,opacity:.7,depthWrite:false}))
   const a=k/count*Math.PI*2;m.position.set(x+Math.cos(a)*.25,y+.5+Math.random()*.5,z+Math.sin(a)*.25)
   this.bit(m,new T.Vector3(Math.cos(a)*1.4,.8+Math.random(),Math.sin(a)*1.4),.6,{grow:1.6})
  }
 }
 private play(e:ToyEvent,where:Where){
  if(e.kind==='shot'||e.kind==='fizzle'){
   const from=new T.Vector3(...e.from!),to=new T.Vector3(...e.to!),c=colors[e.color??'blue']
   const m=new T.Mesh(beamShape,new T.MeshBasicMaterial({color:c.glow,toneMapped:false}))
   const glow=new T.Mesh(beamShape,new T.MeshBasicMaterial({color:c.rim,transparent:true,opacity:.45,blending:T.AdditiveBlending,depthWrite:false}));glow.scale.setScalar(2.2);m.add(glow)
   m.position.copy(from);this.scene.add(m)
   this.shots.push({mesh:m,from,to,age:0,length:from.distanceTo(to),color:e.color??'blue',ok:e.kind==='shot'})
  }else if(e.kind==='pass'){
   const [fx,fy,fz]=e.from!,[tx,ty,tz]=e.to!,c=colors[e.color??'blue']
   this.ring(fx,fy+.05,fz,e.color==='blue'?colors.orange.glow:colors.blue.glow,2.2,.35)
   this.ring(tx,ty+.05,tz,c.glow,2.6,.4)
  }else if(e.kind==='rewind'){
   const path=e.path??[],n=path.length
   path.forEach(([x,y,z],i)=>{
    const g=new T.Group(),k=n>1?i/(n-1):1
    const body=new T.Mesh(ghostBody,ghostPaint(.12+.3*k));body.position.y=.55;g.add(body)
    const head=new T.Mesh(ghostHead,ghostPaint(.12+.3*k));head.position.y=1.05;g.add(head)
    g.position.set(x,y,z)
    this.bit(g,new T.Vector3(0,.15,0),.9+.5*(1-k))
   })
   if(n>1){
    const line=new T.Line(new T.BufferGeometry().setFromPoints(path.map(([x,y,z])=>new T.Vector3(x,y+.6,z))),new T.LineBasicMaterial({color:0x8ef0ff,transparent:true,opacity:.8,toneMapped:false}))
    this.bit(line,new T.Vector3(),1.2)
    const [x,y,z]=path[0];this.ring(x,y+.05,z,0x8ef0ff,3,.5)
   }
  }else if(e.kind==='decoy'||e.kind==='poof'){
   this.puff(e.x!,e.y!,e.z!,e.kind==='decoy'?10:7)
  }else if(e.kind==='pop'){
   this.puff(e.x!,e.y!,e.z!,6,0xfff3c4)
   for(let k=0;k<46;k++){
    const m=new T.Mesh(confettiShape,new T.MeshBasicMaterial({color:confettiColors[k%confettiColors.length],side:T.DoubleSide,transparent:true,opacity:1}))
    m.position.set(e.x!,e.y!+.8,e.z!)
    const a=Math.random()*Math.PI*2,speed=2+Math.random()*4
    this.bit(m,new T.Vector3(Math.cos(a)*speed,4+Math.random()*4,Math.sin(a)*speed),1.6+Math.random()*.6,{fall:9,spin:new T.Vector3(Math.random()*12,Math.random()*12,Math.random()*12)})
   }
  }else if(e.kind==='blast'){
   this.ring(e.x!,e.y!+.1,e.z!,0xff6d8a,6,.35)
   this.ring(e.x!,e.y!+.15,e.z!,0x7ab8ff,4.5,.45)
   this.puff(e.x!,e.y!-.3,e.z!,10,0xd9d0c4)
  }else if(e.kind==='slip'){
   const at=where(e.who!)
   const x=at?.x??e.x!,y=(at?.y??e.y!)+1.3,z=at?.z??e.z!
   for(let k=0;k<5;k++){
    const m=new T.Mesh(confettiShape,new T.MeshBasicMaterial({color:0xffe14d,side:T.DoubleSide,transparent:true,opacity:1,toneMapped:false}))
    const a=k/5*Math.PI*2;m.position.set(x+Math.cos(a)*.45,y,z+Math.sin(a)*.45);m.scale.setScalar(1.6)
    this.bit(m,new T.Vector3(-Math.sin(a)*2,.3,Math.cos(a)*2),.9,{spin:new T.Vector3(0,9,6)})
   }
  }
 }
}
