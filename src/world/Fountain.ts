import * as T from 'three'
import {mesh,cylinder} from '../core/shapes'

// Two-tier fountain at the crossing of the main roads. Stone parts are static (merged with the
// world); the water is animated: a jet shooting up from the top spout, a curtain spilling over the
// upper bowl, rippling basin water and drops splashing back down.
const lathe=(points:[number,number][],segments=28)=>new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),segments)

// Soft vertical streaks; scrolled downward on the curtain so the water looks like it is falling.
function streakTexture(){
 const c=document.createElement('canvas');c.width=64;c.height=64
 const g=c.getContext('2d')!
 g.fillStyle='rgba(255,255,255,0.35)';g.fillRect(0,0,64,64)
 for(let i=0;i<14;i++){
  const x=(i*37)%64,w=2+(i%3)
  const grad=g.createLinearGradient(0,0,0,64)
  grad.addColorStop(0,'rgba(255,255,255,0)');grad.addColorStop(.5,'rgba(255,255,255,0.95)');grad.addColorStop(1,'rgba(255,255,255,0)')
  g.fillStyle=grad;g.fillRect(x,(i*23)%32,w,40)
 }
 const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;return t
}

export class Fountain {
 private time=0
 private readonly ripples:T.Mesh[]=[]
 private readonly spray:T.Mesh[]=[]
 private readonly splashes:T.Mesh[]=[]
 private readonly curtainTexture=streakTexture()
 private readonly jetTexture=streakTexture()
 private readonly water=new T.MeshStandardMaterial({color:0x6cc9cf,transparent:true,opacity:.82,roughness:.15,metalness:.05,flatShading:true})
 private readonly foam=new T.MeshBasicMaterial({color:0xeafcff,transparent:true,opacity:.6,depthWrite:false})
 private readonly rippleMaterials:T.MeshBasicMaterial[]=[]
 constructor(stone:T.Object3D,private readonly group:T.Group,readonly x:number,readonly z:number){
  // Stone: a basin with a raised rim, a pedestal, the upper bowl and the spout.
  mesh(stone,lathe([[0,.06],[1.74,.06],[1.74,.48],[1.8,.6],[2.04,.6],[2.12,.48],[2.08,0],[0,0]]),0xc9cfc6,x,0,z)
  mesh(stone,lathe([[2.04,.6],[1.8,.6],[1.82,.66],[2.02,.66]]),0xf3e4c9,x,0,z)
  cylinder(stone,0xc9cac0,x,.85,z,.22,.42,.9,12)
  mesh(stone,lathe([[.2,1.22],[.78,1.42],[.96,1.6],[.88,1.64],[.8,1.52],[0,1.48]]),0xe7dcc5,x,0,z)
  cylinder(stone,0xd9d3c4,x,1.75,z,.09,.13,.5,10)
  mesh(stone,new T.SphereGeometry(.15,10,8),0xe7dcc5,x,2.02,z)

  const add=(geometry:T.BufferGeometry,m:T.Material,y:number)=>{
   const w=new T.Mesh(geometry,m);w.position.set(x,y,z);w.receiveShadow=true;group.add(w);return w
  }
  // Water surfaces in the basin and the upper bowl.
  add(new T.CircleGeometry(1.74,40).rotateX(-Math.PI/2),this.water,.44)
  add(new T.CircleGeometry(.8,24).rotateX(-Math.PI/2),this.water,1.55)
  // The curtain spilling over the upper bowl into the basin.
  this.curtainTexture.repeat.set(7,1)
  const curtain=new T.MeshStandardMaterial({color:0xbfeff2,map:this.curtainTexture,alphaMap:this.curtainTexture,transparent:true,
   opacity:.7,depthWrite:false,side:T.DoubleSide,roughness:.2})
  add(new T.CylinderGeometry(.97,1.2,1.18,32,1,true),curtain,1.03)
  // The jet rising from the spout, and its little crown.
  this.jetTexture.repeat.set(2,1)
  const jet=new T.MeshStandardMaterial({color:0xd9f7fa,map:this.jetTexture,alphaMap:this.jetTexture,transparent:true,opacity:.85,depthWrite:false})
  add(new T.CylinderGeometry(.05,.09,.75,10,1,true),jet,2.45)
  add(new T.SphereGeometry(.17,10,6),this.foam,2.86).scale.set(1,.5,1)
  // Expanding ripple rings: three in the basin where the curtain lands, two in the upper bowl.
  for(let i=0;i<5;i++){
   const rm=new T.MeshBasicMaterial({color:0xeafcff,transparent:true,opacity:0,depthWrite:false})
   this.rippleMaterials.push(rm)
   const ring=add(new T.RingGeometry(.92,1,40).rotateX(-Math.PI/2),rm,i<3?.455:1.565)
   this.ripples.push(ring)
  }
  // Spray falling from the jet into the upper bowl, and splashes where the curtain hits the basin.
  const drop=new T.SphereGeometry(.05,6,4)
  for(let i=0;i<18;i++)this.spray.push(add(drop,this.foam,2.8))
  for(let i=0;i<14;i++)this.splashes.push(add(drop,this.foam,.5))
 }
 update(dt:number){
  this.time+=dt
  const t=this.time
  this.curtainTexture.offset.y=(t*.9)%1
  this.jetTexture.offset.y=(-t*1.6)%1
  this.ripples.forEach((ring,i)=>{
   const upper=i>=3,phase=((t*.45)+(upper?(i-3)/2:i/3))%1
   const r=upper?.15+phase*.62:1.15+phase*.55
   ring.scale.setScalar(r)
   this.rippleMaterials[i].opacity=(1-phase)*(upper?.45:.55)
  })
  // Spray: each drop arcs out of the jet top and falls back into the upper bowl.
  this.spray.forEach((d,i)=>{
   const k=((t*1.1)+i/this.spray.length)%1,a=i*2.4
   const r=.1+k*.62,y=2.82+k*.35-k*k*1.4
   d.position.set(this.x+Math.cos(a)*r,y,this.z+Math.sin(a)*r)
  })
  // Splashes hop up where the curtain meets the basin water.
  this.splashes.forEach((d,i)=>{
   const k=((t*1.7)+i*.37)%1,a=i*.449+t*.1
   const r=1.2+k*.18
   d.position.set(this.x+Math.cos(a)*r,.46+Math.sin(k*Math.PI)*.22,this.z+Math.sin(a)*r)
   d.scale.setScalar(1-k*.6)
  })
 }
}
