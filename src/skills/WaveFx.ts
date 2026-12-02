import * as T from 'three'
import {skills} from '../../server/shared/skills.mjs'

// Wave visuals: a blue strip warns where it will roll, then a curling wall of water rises
// behind the caster, rushes forward (as fast as the server's wave) throwing spray, and crashes down at the end.
interface Wave {group:T.Group;wall:T.Group;warning:T.Mesh;spray:{mesh:T.Mesh;vx:number;vy:number;vz:number;life:number}[]
 fromX:number;fromZ:number;ux:number;uz:number;age:number;delay:number;started:boolean;mats:T.Material[]}

const rule=skills.wave,speed=rule.speed??13
const width=rule.radius*2
// The wave's side profile: forward is +x, up is +y; extruded across its width.
function profile(){
 const s=new T.Shape()
 s.moveTo(-1.6,0)
 s.bezierCurveTo(-1.1,.5,-.6,1.6,.15,2.15)
 s.bezierCurveTo(.6,2.4,1.1,2.1,1.05,1.7)
 s.bezierCurveTo(.8,1.85,.5,1.6,.55,1.15)
 s.bezierCurveTo(.6,.6,.9,.25,1.1,0)
 s.lineTo(-1.6,0)
 return s
}
let wallGeometry:T.BufferGeometry|undefined
const foamGeometry=new T.IcosahedronGeometry(.22,0)
const dropGeometry=new T.IcosahedronGeometry(.1,0)
const stripGeometry=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)

export class WaveFx {
 private readonly waves:Wave[]=[]
 // onStart(x,z): the wave rises at (x,z) (sound, camera shake by distance).
 constructor(private readonly scene:T.Scene,private readonly onStart:(x:number,z:number)=>void){}
 // From the caster (fromX,fromZ) toward the aimed point; yaw is used when they are the same spot.
 cast(fromX:number,fromZ:number,toX:number,toZ:number,yaw=0,delay=rule.delay/1000){
  wallGeometry??=new T.ExtrudeGeometry(profile(),{depth:width,bevelEnabled:false,curveSegments:10}).translate(0,0,-width/2)
  const dx=toX-fromX,dz=toZ-fromZ,length=Math.hypot(dx,dz)
  const ux=length>.01?dx/length:Math.sin(yaw),uz=length>.01?dz/length:Math.cos(yaw)
  const group=new T.Group();this.scene.add(group)
  const water=new T.MeshLambertMaterial({color:0x2f9bd6,transparent:true,opacity:.82,side:T.DoubleSide})
  const foam=new T.MeshLambertMaterial({color:0xf4fbff,transparent:true,opacity:.95})
  const warn=new T.MeshBasicMaterial({color:0x5cc8ff,transparent:true,opacity:0,depthWrite:false})
  // Warning strip along the whole path.
  const warning=new T.Mesh(stripGeometry,warn)
  warning.scale.set(width,1,rule.range);warning.position.set(fromX+ux*rule.range/2,.05,fromZ+uz*rule.range/2)
  warning.rotation.y=Math.atan2(ux,uz);group.add(warning)
  // The wall faces along the direction: local +x turned to (ux,uz).
  const wall=new T.Group();wall.rotation.y=Math.atan2(-uz,ux);wall.position.set(fromX,0,fromZ);wall.visible=false
  const body=new T.Mesh(wallGeometry,water);body.castShadow=true;wall.add(body)
  for(let i=0;i<9;i++){
   const crest=new T.Mesh(foamGeometry,foam);crest.position.set(.75+Math.sin(i*2.3)*.12,1.95+Math.cos(i*1.7)*.12,-width/2+.2+i*(width-.4)/8)
   crest.scale.setScalar(.8+((i*37)%5)/8);wall.add(crest)
  }
  group.add(wall)
  this.waves.push({group,wall,warning,spray:[],fromX,fromZ,ux,uz,age:0,delay,started:false,mats:[water,foam,warn]})
 }
 update(dt:number){
  for(let i=this.waves.length-1;i>=0;i--){
   const w=this.waves[i];w.age+=dt
   const [water,foam,warn]=w.mats as [T.MeshLambertMaterial,T.MeshLambertMaterial,T.MeshBasicMaterial]
   const t=w.age-w.delay
   if(t<0){warn.opacity=.18+.14*Math.sin(w.age*28);continue}
   if(!w.started){w.started=true;w.wall.visible=true;this.onStart(w.fromX,w.fromZ)}
   const rolled=Math.min(rule.range,speed*t),end=rule.range/speed,after=t-end
   w.wall.position.set(w.fromX+w.ux*rolled,0,w.fromZ+w.uz*rolled)
   warn.opacity=Math.max(0,.22*(1-t/end))
   // Rises quickly, wobbles while rolling, then crashes down and fades.
   const rise=Math.min(1,t/.2),fall=after>0?Math.max(0,1-after/.45):1
   w.wall.scale.set(1+.06*Math.sin(t*9),rise*fall*(1+.05*Math.sin(t*13)),1)
   water.opacity=.82*Math.min(1,fall*1.4);foam.opacity=.95*Math.min(1,fall*1.4)
   // Spray thrown off the crest while it rolls.
   if(after<0&&Math.random()<dt*40){
    const mesh=new T.Mesh(dropGeometry,foam),side=(Math.random()-.5)*width
    mesh.position.set(w.wall.position.x+w.uz*side+w.ux*.8,1.9,w.wall.position.z-w.ux*side+w.uz*.8)
    w.group.add(mesh);w.spray.push({mesh,vx:w.ux*(speed*.9)+(Math.random()-.5)*2,vy:2+Math.random()*3,vz:w.uz*(speed*.9)+(Math.random()-.5)*2,life:.7})
   }
   for(let j=w.spray.length-1;j>=0;j--){
    const s=w.spray[j];s.life-=dt;s.vy-=14*dt
    s.mesh.position.x+=s.vx*dt;s.mesh.position.y+=s.vy*dt;s.mesh.position.z+=s.vz*dt
    if(s.life<=0||s.mesh.position.y<0){w.group.remove(s.mesh);w.spray.splice(j,1)}
   }
   if(after>.5&&!w.spray.length){
    this.scene.remove(w.group);w.mats.forEach(m=>m.dispose());this.waves.splice(i,1)
   }
  }
 }
}
