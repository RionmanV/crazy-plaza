import * as T from 'three'
import {skills} from '../../server/shared/skills.mjs'

// Lightning visuals: a warning circle on the ground, then a jagged bolt from the sky that
// flickers a few times, a bright flash, sparks flying out and a scorch mark that fades.
interface Strike {x:number;z:number;age:number;delay:number;struck:boolean;group:T.Group;bolt:T.Group;ring:T.Mesh;
 scorch:T.Mesh;sparks:T.Mesh[];mats:T.Material[];seed:number}

const boltCore=new T.MeshBasicMaterial({color:0xfffdf0})
const segment=new T.BoxGeometry(1,1,1)
const sparkGeometry=new T.OctahedronGeometry(.09)
const ringGeometry=new T.RingGeometry(.86,1,40).rotateX(-Math.PI/2)
const discGeometry=new T.CircleGeometry(1,32).rotateX(-Math.PI/2)
const rand=(n:number)=>{const s=Math.sin(n*127.1)*43758.5453;return s-Math.floor(s)}
const flashTime=.42,scorchTime=2.6

export class LightningFx {
 private readonly strikes:Strike[]=[]
 // One flash light kept in the scene at intensity 0: adding/removing lights would recompile
 // every material and stutter.
 private readonly flash=new T.PointLight(0xcfe8ff,0,16,1.6)
 private flashLeft=0
 // onStrike runs at the moment of impact (camera shake, thunder sound).
 constructor(private readonly scene:T.Scene,private readonly onStrike:(x:number,z:number)=>void){scene.add(this.flash)}
 cast(x:number,z:number,delay=skills.lightning.delay/1000){
  const radius=skills.lightning.radius
  const group=new T.Group();group.position.set(x,0,z);this.scene.add(group)
  const ringMat=new T.MeshBasicMaterial({color:0xbfe6ff,transparent:true,opacity:0,depthWrite:false})
  const ring=new T.Mesh(ringGeometry,ringMat);ring.position.y=.06;ring.scale.setScalar(radius);group.add(ring)
  const scorchMat=new T.MeshBasicMaterial({color:0x2c2a33,transparent:true,opacity:0,depthWrite:false})
  const scorch=new T.Mesh(discGeometry,scorchMat);scorch.position.y=.05;scorch.scale.setScalar(radius*.7);group.add(scorch)
  const bolt=new T.Group();bolt.visible=false;group.add(bolt)
  const sparkMat=new T.MeshBasicMaterial({color:0xfff1a8,transparent:true})
  const sparks=Array.from({length:14},()=>{const m=new T.Mesh(sparkGeometry,sparkMat);m.visible=false;group.add(m);return m})
  this.strikes.push({x,z,age:0,delay,struck:false,group,bolt,ring,scorch,sparks,mats:[ringMat,scorchMat,sparkMat],seed:Math.random()*1000})
 }
 // Rebuild the bolt as a zigzag of thin boxes from the sky to the ground, with a few forks.
 private zigzag(s:Strike,flicker:number){
  s.bolt.clear()
  const seed=s.seed+flicker*17
  const add=(ax:number,ay:number,az:number,bx:number,by:number,bz:number,width:number,glow:T.Material)=>{
   const a=new T.Vector3(ax,ay,az),b=new T.Vector3(bx,by,bz),len=a.distanceTo(b)
   for(const [w,m] of [[width,boltCore],[width*3.2,glow]] as const){
    const piece=new T.Mesh(segment,m)
    piece.position.copy(a).add(b).multiplyScalar(.5)
    piece.scale.set(w,len,w)
    piece.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize())
    s.bolt.add(piece)
   }
  }
  const glow=s.mats[3] as T.MeshBasicMaterial
  let px=0,pz=0,py=16
  for(let i=0;i<11;i++){
   const ny=i===10?0:py-1.45-rand(seed+i)*.4
   const spread=i===10?0:.9*(ny/16+.2)
   const nx=i===10?0:(rand(seed+i*3)-.5)*spread*2,nz=i===10?0:(rand(seed+i*5)-.5)*spread*2
   add(px,py,pz,nx,ny,nz,.09,glow)
   if(i>2&&i<9&&rand(seed+i*11)>.55){ // fork
    const fx=nx+(rand(seed+i*13)-.5)*2.4,fz=nz+(rand(seed+i*19)-.5)*2.4
    add(nx,ny,nz,fx,ny-1.3,fz,.05,glow)
   }
   px=nx;py=ny;pz=nz
  }
 }
 update(dt:number){
  this.flashLeft=Math.max(0,this.flashLeft-dt)
  this.flash.intensity=this.flashLeft>0?70*(this.flashLeft/flashTime)*(Math.floor(this.flashLeft/.06)%2?.6:1):0
  for(let i=this.strikes.length-1;i>=0;i--){
   const s=this.strikes[i];s.age+=dt
   const [ringMat,scorchMat,sparkMat]=s.mats as T.MeshBasicMaterial[]
   if(!s.struck){
    // Warning: the ring pulses and shrinks onto the target.
    const k=Math.min(1,s.age/s.delay)
    ringMat.opacity=.35+.45*Math.abs(Math.sin(s.age*22))
    s.ring.scale.setScalar(skills.lightning.radius*(1.35-.35*k))
    if(s.age>=s.delay){
     s.struck=true;s.bolt.visible=true
     if(s.mats.length<4)s.mats.push(new T.MeshBasicMaterial({color:0x9fd4ff,transparent:true,opacity:.45,depthWrite:false}))
     this.zigzag(s,0)
     this.flash.position.set(s.x,2.5,s.z);this.flashLeft=flashTime
     this.onStrike(s.x,s.z)
    }
    continue
   }
   const t=s.age-s.delay
   // Flicker: the bolt re-forks and blinks a few times, then is gone.
   const step=Math.floor(t/.06)
   if(t<flashTime){
    if(step!==(s.bolt.userData.step??-1)){s.bolt.userData.step=step;this.zigzag(s,step);s.bolt.visible=step%3!==2}
   } else s.bolt.visible=false
   ringMat.opacity=Math.max(0,.8-t*3)
   s.ring.scale.setScalar(skills.lightning.radius*(1+t*1.6))
   scorchMat.opacity=Math.max(0,.55*(1-Math.max(0,t-.4)/(scorchTime-.4)))
   sparkMat.opacity=Math.max(0,1-t/.7)
   s.sparks.forEach((spark,n)=>{
    const a=n*2.399+s.seed,v=3+rand(s.seed+n)*4
    spark.visible=t<.7
    spark.position.set(Math.cos(a)*v*t,.2+5*t-9*t*t+rand(n)*.3,Math.sin(a)*v*t)
   })
   if(t>scorchTime){
    this.scene.remove(s.group)
    for(const m of s.mats)m.dispose()
    this.strikes.splice(i,1)
   }
  }
 }
}
