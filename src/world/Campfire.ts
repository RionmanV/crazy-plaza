import * as T from 'three'
import {random} from '../../server/shared/random.mjs'
import {marshmallowBoxes} from '../../server/shared/world.mjs'

// 모닥불: a cute, blocky low-poly campfire. A ring of chunky square stones, four squared-off logs
// leaning into a teepee on a bed of ash, and — only while it is lit — a flame made of stacked,
// bobbing cubes (orange at the bottom, pale yellow at the tip) with little cube embers and cube
// smoke puffs. Unlit, nothing glows: just the logs and the stones.
const forward=new T.Vector3(0,0,1)
const stonePaint=[0x857d73,0x6f6961,0x958b7e,0x7b746b].map(color=>new T.MeshStandardMaterial({color,roughness:1,flatShading:true}))
const barkPaint=new T.MeshStandardMaterial({color:0x7a4e2e,roughness:1})
const cutPaint=new T.MeshStandardMaterial({color:0xe0b880,roughness:1})
const ashPaint=new T.MeshStandardMaterial({color:0x4d433c,roughness:1})
const cube=new T.BoxGeometry(1,1,1)

function part(parent:T.Object3D,paint:T.Material,x:number,y:number,z:number,w:number,h:number,d:number,shadow=true){
 const mesh=new T.Mesh(cube,paint);mesh.position.set(x,y,z);mesh.scale.set(w,h,d)
 mesh.castShadow=shadow;mesh.receiveShadow=true;parent.add(mesh)
 return mesh
}
// A square log from a to b, with pale cut ends.
function log(parent:T.Object3D,a:T.Vector3,b:T.Vector3,size:number){
 const g=new T.Group(),axis=b.clone().sub(a),length=axis.length()
 g.position.copy(a).lerp(b,.5);g.quaternion.setFromUnitVectors(forward,axis.normalize());parent.add(g)
 part(g,barkPaint,0,0,0,size,size,length)
 for(const side of [-1,1])part(g,cutPaint,0,0,side*(length/2+.005),size*.86,size*.86,.012,false)
}
// The marshmallow tub: a pink pail with a cream band, its lid tipped against it and a little
// heap of white cube marshmallows on top.
function marshmallowTub(parent:T.Object3D,x:number,z:number){
 const g=new T.Group();g.position.set(x,0,z);g.rotation.y=Math.PI/4;parent.add(g)
 const pink=new T.MeshStandardMaterial({color:0xf3a6bf,roughness:.8}),cream=new T.MeshStandardMaterial({color:0xfff1d6,roughness:.9})
 const soft=new T.MeshStandardMaterial({color:0xfffaf2,roughness:1})
 part(g,pink,0,.27,0,.5,.54,.5)
 part(g,cream,0,.3,0,.52,.13,.52)
 part(g,pink,0,.555,0,.56,.04,.56)
 const lid=part(g,pink,.34,.25,0,.05,.5,.52);lid.rotation.z=-.22
 for(const [mx,my,mz,turn] of [[-.1,.62,-.08,.2],[.09,.62,.07,-.3],[-.05,.62,.12,.6],[.1,.62,-.11,.1],[0,.71,0,.45]])
  part(g,soft,mx,my,mz,.13,.11,.13,false).rotation.y=turn
}

type Bit={mesh:T.Mesh;age:number;life:number;x:number;z:number;speed:number;spin:number;drift:number}
type Flame={mesh:T.Mesh;y:number;size:number;phase:number;turn:number;x:number;z:number}

export class Campfire{
 readonly position:T.Vector3
 private readonly root=new T.Group()
 private readonly flames:Flame[]=[]
 private readonly coals=new T.MeshStandardMaterial({color:0x3a2a22,emissive:0xff5a14,emissiveIntensity:0,roughness:.95})
 private readonly embers:Bit[]=[]
 private readonly smoke:Bit[]=[]
 private readonly rand=random(41)
 private time=0
 private power=0
 private emberIn=0
 private smokeIn=0
 constructor(staticParts:T.Group,scene:T.Scene,x:number,z:number){
  this.position=new T.Vector3(x,0,z)
  const pit=new T.Group();pit.position.copy(this.position);staticParts.add(pit)
  this.root.position.copy(this.position);this.root.visible=false;scene.add(this.root)
  const rand=this.rand
  const ash=new T.Mesh(new T.CylinderGeometry(.98,.98,.04,8),ashPaint);ash.position.y=.02;ash.receiveShadow=true;pit.add(ash)
  // Chunky square stones all the way round.
  for(let i=0;i<11;i++){
   const a=i/11*Math.PI*2,dist=1.12+rand()*.05,h=.24+rand()*.1
   const stone=part(pit,stonePaint[i%stonePaint.length],Math.cos(a)*dist,h/2,Math.sin(a)*dist,.42+rand()*.08,h,.34+rand()*.06)
   stone.rotation.set((rand()-.5)*.12,-a+(rand()-.5)*.3,(rand()-.5)*.12)
  }
  // Coals under the logs (they glow only while it burns).
  for(let i=0;i<9;i++){
   const a=rand()*Math.PI*2,r=Math.sqrt(rand())*.7
   const coal=part(pit,this.coals,Math.cos(a)*r,.06,Math.sin(a)*r,.12+rand()*.08,.06+rand()*.04,.12+rand()*.08,false)
   coal.rotation.y=a
  }
  // Four squared logs leaning together into a little teepee.
  for(let i=0;i<4;i++){
   const a=i*Math.PI/2+.4
   log(pit,new T.Vector3(Math.cos(a)*.78,.1,Math.sin(a)*.78),new T.Vector3(Math.cos(a)*.1,.62,Math.sin(a)*.1),.19)
  }
  const tub=marshmallowBoxes.find(b=>Math.hypot(b.x-x,b.z-z)<6)
  if(tub)marshmallowTub(staticParts,tub.x,tub.z)
  // The flame: stacked cubes, widest and deepest orange at the bottom, a pale tip on top.
  const layers:[number,number,number,number,number][]=[[0xff5a1a,.95,.5,0,0],[0xff8c26,.74,1.02,0,0],[0xffbb38,.52,1.46,0,0],[0xffe27a,.32,1.8,0,0],[0xfff6c8,.16,2.05,0,0],
   [0xff6a20,.42,.42,.46,.14],[0xff6a20,.38,.4,-.4,.3],[0xff7f26,.34,.42,-.1,-.46],[0xffa232,.3,.86,.28,-.22],[0xffa232,.26,.9,-.26,.2]]
  layers.forEach(([color,size,y,fx,fz],i)=>{
   const mesh=new T.Mesh(cube,new T.MeshBasicMaterial({color,toneMapped:false}))
   this.root.add(mesh);this.flames.push({mesh,y,size,phase:i*1.7,turn:i*.6,x:fx,z:fz})
  })
  for(let i=0;i<14;i++)this.embers.push(this.bit(new T.MeshBasicMaterial({color:0xffc24a,toneMapped:false,transparent:true})))
  for(let i=0;i<7;i++)this.smoke.push(this.bit(new T.MeshBasicMaterial({color:0xa39a92,transparent:true,depthWrite:false})))
 }
 private bit(material:T.MeshBasicMaterial):Bit{
  const mesh=new T.Mesh(cube,material);mesh.visible=false;this.root.add(mesh)
  return {mesh,age:1,life:0,x:0,z:0,speed:0,spin:0,drift:0}
 }
 private emit(pool:Bit[],smoke:boolean){
  const p=pool.find(p=>p.age>=p.life)
  if(!p)return
  const rand=this.rand
  p.age=0;p.life=smoke?1.6+rand()*1:.5+rand()*.7
  p.x=(rand()-.5)*.6;p.z=(rand()-.5)*.6;p.speed=smoke?.55+rand()*.4:1.1+rand()*1.4
  p.spin=(rand()-.5)*8;p.drift=(rand()-.4)*.6
 }
 private animate(pool:Bit[],dt:number,smoke:boolean){
  for(const p of pool){
   if(p.age>=p.life){p.mesh.visible=false;continue}
   p.age+=dt
   const t=Math.min(1,p.age/p.life)
   p.mesh.visible=t<1
   const size=smoke?(.16+t*.42)*this.power:.07*(1-t*.6)
   p.mesh.scale.setScalar(Math.max(.001,size))
   p.mesh.position.set(p.x+p.drift*p.age,(smoke?2.1:.7)+p.speed*p.age,p.z+.25*p.age)
   p.mesh.rotation.set(p.spin*p.age,p.spin*p.age*.7,0)
   const material=p.mesh.material as T.MeshBasicMaterial
   material.opacity=smoke?(1-t)*Math.min(1,t*6)*.45:1-t*t
  }
 }
 update(dt:number,lit:boolean,near:boolean,_view:T.Camera){
  if(!near){this.root.visible=false;this.power=0;this.coals.emissiveIntensity=0;return 0}
  this.time+=dt
  this.power=T.MathUtils.damp(this.power,lit?1:0,lit?4.5:9,dt)
  if(!lit&&this.power<.01)this.power=0
  this.emberIn-=dt;this.smokeIn-=dt
  if(lit&&this.emberIn<=0){this.emit(this.embers,false);this.emberIn=.08+this.rand()*.1}
  if(lit&&this.smokeIn<=0){this.emit(this.smoke,true);this.smokeIn=.35+this.rand()*.2}
  this.animate(this.embers,dt,false);this.animate(this.smoke,dt,true)
  const flicker=.92+.08*Math.sin(this.time*11)+.05*Math.sin(this.time*19)
  const showFlame=this.power>.01
  for(const f of this.flames){
   f.mesh.visible=showFlame
   if(!showFlame)continue
   const bob=Math.sin(this.time*7+f.phase),grow=this.power*(.9+.12*bob)*flicker
   f.mesh.scale.set(f.size*grow,f.size*grow*(1.05+.12*Math.sin(this.time*9+f.phase)),f.size*grow)
   f.mesh.position.set(f.x,.12+f.y*this.power+.04*bob,f.z)
   f.mesh.rotation.set(.12*Math.sin(this.time*3+f.phase),f.turn+this.time*.9*(f.phase%2?1:-1),.1*Math.cos(this.time*4+f.phase))
  }
  this.root.visible=showFlame||this.smoke.some(p=>p.mesh.visible)||this.embers.some(p=>p.mesh.visible)
  this.coals.emissiveIntensity=this.power*flicker*1.3
  return this.power*flicker
 }
}
