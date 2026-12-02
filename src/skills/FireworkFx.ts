import * as T from 'three'
import {skills} from '../../server/shared/skills.mjs'

// Firework visuals: a glittering ring marks the spot, a rocket streaks up, bursts into a ball
// of coloured sparks, and petals flutter down over the circle and settle on the ground.
const rule=skills.firework
const sparkCount=110,petalCount=90,burstHeight=6.2
const palette=[0xff5d73,0xffd34d,0x6fe3ff,0x9dff7a,0xd38bff,0xffffff,0xff9a3d]
const petalColors=[0xffb7c9,0xff8fb1,0xfff1f5,0xffe58a,0xffc4e1]
const sparkGeometry=new T.OctahedronGeometry(.11)
const petalGeometry=new T.PlaneGeometry(.2,.14)
const rocketGeometry=new T.CylinderGeometry(.06,.09,.5,8)
const ringGeometry=new T.RingGeometry(.9,1,48).rotateX(-Math.PI/2)
const matrix=new T.Matrix4(),quaternion=new T.Quaternion(),scale=new T.Vector3(),place=new T.Vector3(),euler=new T.Euler()

interface Spark {x:number;y:number;z:number;vx:number;vy:number;vz:number}
interface Petal {x:number;y:number;z:number;fall:number;sway:number;phase:number;spin:number;turn:number;landed:number}
interface Show {x:number;z:number;age:number;delay:number;burst:boolean;group:T.Group;ring:T.Mesh;rocket:T.Mesh
 sparks:T.InstancedMesh;petals:T.InstancedMesh;sparkState:Spark[];petalState:Petal[];mats:T.Material[]}

export class FireworkFx {
 private readonly shows:Show[]=[]
 // A short burst of light so the sparks light up the ground (kept in the scene at 0, like the lightning's).
 private readonly glow=new T.PointLight(0xffe2b0,0,18,1.4)
 private glowLeft=0
 // onLaunch(x,z) when the rocket goes up, onBurst(x,z) when it pops (sounds, a little shake).
 constructor(private readonly scene:T.Scene,private readonly onLaunch:(x:number,z:number)=>void,
  private readonly onBurst:(x:number,z:number)=>void){scene.add(this.glow)}
 cast(x:number,z:number,delay=rule.delay/1000){
  const group=new T.Group();group.position.set(x,0,z);this.scene.add(group)
  const ringMat=new T.MeshBasicMaterial({color:0xffe28a,transparent:true,opacity:0,depthWrite:false})
  const ring=new T.Mesh(ringGeometry,ringMat);ring.position.y=.06;ring.scale.setScalar(rule.radius);group.add(ring)
  const rocketMat=new T.MeshBasicMaterial({color:0xfff3c4})
  const rocket=new T.Mesh(rocketGeometry,rocketMat);group.add(rocket)
  const sparkMat=new T.MeshBasicMaterial({color:0xffffff})
  const sparks=new T.InstancedMesh(sparkGeometry,sparkMat,sparkCount);sparks.visible=false;sparks.frustumCulled=false
  const petalMat=new T.MeshLambertMaterial({color:0xffffff,side:T.DoubleSide})
  const petals=new T.InstancedMesh(petalGeometry,petalMat,petalCount);petals.visible=false;petals.frustumCulled=false
  const color=new T.Color()
  for(let i=0;i<sparkCount;i++)sparks.setColorAt(i,color.setHex(palette[i%palette.length]))
  for(let i=0;i<petalCount;i++)petals.setColorAt(i,color.setHex(petalColors[i%petalColors.length]))
  group.add(sparks,petals)
  this.shows.push({x,z,age:0,delay,burst:false,group,ring,rocket,sparks,petals,sparkState:[],petalState:[],mats:[ringMat,rocketMat,sparkMat,petalMat]})
  this.onLaunch(x,z)
 }
 private pop(s:Show){
  s.burst=true;s.rocket.visible=false;s.sparks.visible=true;s.petals.visible=true
  // Sparks fly out in a ball.
  for(let i=0;i<sparkCount;i++){
   const u=Math.random()*2-1,a=Math.random()*Math.PI*2,r=Math.sqrt(1-u*u),speed=5+Math.random()*2.5
   s.sparkState.push({x:0,y:burstHeight,z:0,vx:r*Math.cos(a)*speed,vy:u*speed+1,vz:r*Math.sin(a)*speed})
  }
  // Petals start spread over the circle, a little above where the sparks are, and drift down.
  for(let i=0;i<petalCount;i++){
   const d=Math.sqrt(Math.random())*rule.radius,a=Math.random()*Math.PI*2
   s.petalState.push({x:Math.cos(a)*d,y:burstHeight-1+Math.random()*2.5,z:Math.sin(a)*d,fall:2.2+Math.random()*1.2,
    sway:.25+Math.random()*.3,phase:Math.random()*6,spin:Math.random()*6,turn:(Math.random()-.5)*9,landed:-1})
  }
  this.glow.position.set(s.x,burstHeight,s.z);this.glowLeft=.5
  this.onBurst(s.x,s.z)
 }
 update(dt:number){
  this.glowLeft=Math.max(0,this.glowLeft-dt);this.glow.intensity=this.glowLeft>0?60*this.glowLeft:0
  for(let i=this.shows.length-1;i>=0;i--){
   const s=this.shows[i];s.age+=dt
   const ringMat=s.mats[0] as T.MeshBasicMaterial
   if(!s.burst){
    const k=Math.min(1,s.age/s.delay)
    ringMat.opacity=.35+.25*Math.sin(s.age*30)
    // Speeds up as it climbs, with a little wiggle.
    s.rocket.position.set(Math.sin(s.age*40)*.05,.3+burstHeight*k*k,0)
    if(s.age>=s.delay)this.pop(s)
    continue
   }
   const t=s.age-s.delay
   ringMat.opacity=Math.max(0,.3*(1-t/1.5))
   // Sparks: slow down, fall, shrink away.
   const sparkLife=1.3,size=Math.max(0,1-t/sparkLife)
   s.sparks.visible=size>0
   if(size>0){
    s.sparkState.forEach((p,j)=>{
     const drag=Math.exp(-2.2*dt);p.vx*=drag;p.vz*=drag;p.vy=p.vy*drag-5*dt
     p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt
     const twinkle=size*(.7+.3*Math.sin(t*40+j))
     matrix.compose(place.set(p.x,p.y,p.z),quaternion.identity(),scale.setScalar(twinkle))
     s.sparks.setMatrixAt(j,matrix)
    })
    s.sparks.instanceMatrix.needsUpdate=true
   }
   // Petals: flutter down, rest on the ground, then shrink.
   let left=0
   s.petalState.forEach((p,j)=>{
    if(p.landed<0){
     p.y-=p.fall*dt;p.spin+=p.turn*dt
     if(p.y<=.03){p.y=.03;p.landed=t}
    }
    const resting=p.landed<0?0:t-p.landed,shrink=Math.max(0,1-Math.max(0,resting-1.6)/.6)
    if(shrink>0)left++
    const sx=p.x+Math.sin(t*3+p.phase)*p.sway*(p.landed<0?1:0),sz=p.z+Math.cos(t*2.6+p.phase)*p.sway*.6*(p.landed<0?1:0)
    euler.set(p.landed<0?Math.sin(t*5+p.phase)*.9:-Math.PI/2,p.spin,p.landed<0?Math.cos(t*4+p.phase)*.6:0)
    matrix.compose(place.set(sx,p.y,sz),quaternion.setFromEuler(euler),scale.setScalar(shrink))
    s.petals.setMatrixAt(j,matrix)
   })
   s.petals.instanceMatrix.needsUpdate=true
   if(!left&&t>1.5){
    this.scene.remove(s.group);s.sparks.dispose();s.petals.dispose();s.mats.forEach(m=>m.dispose());this.shows.splice(i,1)
   }
  }
 }
}
