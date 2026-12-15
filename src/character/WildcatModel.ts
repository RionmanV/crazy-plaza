import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type {PlayerSnapshot} from '../net/Network'
import {NpcAvatar} from './NpcModels'

export class WildcatModel extends NpcAvatar {
 private readonly body=new T.Group()
 private readonly tail=new T.Group()
 private readonly jaw=new T.Group()
 private readonly legs:T.Group[]=[]
 private age=0
 private lunge=0
 private down=0
 private angry=false
 private readonly eyes:T.MeshStandardMaterial
 constructor(kind:'tiger'|'leopard'){
  super()
  const tiger=kind==='tiger'
  const coat=this.paint(tiger?0xe48937:0xd7a454,{flatShading:false})
  const ridge=this.paint(tiger?0xb55325:0xa66c37,{flatShading:false})
  const cream=this.paint(0xffe5b5,{flatShading:false})
  const dark=this.paint(0x3a261d,{flatShading:false})
  this.eyes=this.paint(0xf9d97d,{flatShading:false})
  const sphere=new T.SphereGeometry(1,16,10)
  const oval=(parent:T.Object3D,material:T.Material,x:number,y:number,z:number,w:number,h:number,d:number)=>{
   const part=this.mesh(sphere,material,parent,x,y,z);part.scale.set(w,h,d);return part
  }
  this.root.add(this.body)
  this.body.scale.set(tiger?1.24:1.03,tiger?1.15:1.05,tiger?1.12:1.19)
  oval(this.body,coat,0,.76,0,.39,.3,.75)
  oval(this.body,ridge,0,.92,-.16,.33,.16,.58)
  oval(this.body,cream,0,.58,.16,.3,.18,.51)
  oval(this.body,coat,0,.85,.47,tiger?.41:.31,.36,.38)
  oval(this.body,coat,0,.99,.78,tiger?.35:.298,.3,.28)
  oval(this.body,dark,0,.9,1.1,.09,.055,.045)
  this.jaw.position.set(0,.81,.87);this.body.add(this.jaw)
  oval(this.jaw,dark,0,.016,.13,.175,.039,.177)
  oval(this.jaw,cream,0,-.018,.15,.176,.045,.181)
  const tooth=new T.ConeGeometry(.028,.092,7)
  for(const side of [-1,1]){
   oval(this.body,coat,side*.23,1.17,.69,.12,.14,.075)
   oval(this.body,dark,side*.23,1.2,.746,.073,.079,.035)
   oval(this.body,cream,side*.109,.858,1.016,.145,.105,.122)
   oval(this.body,this.eyes,side*.135,1.023,1.026,.064,.055,.032)
   oval(this.body,dark,side*.132,1.026,1.052,.022,.044,.016)
   const brow=oval(this.body,ridge,side*.151,1.076,1.007,.099,.026,.055)
   brow.rotation.z=side*.37
   this.mesh(tooth,cream,this.body,side*.115,.842,1.062).rotation.z=Math.PI
   for(const z of [.73,.83,.91]){
    const streak=oval(this.body,dark,side*.259,1.11,z,.072,.012,.03)
    streak.rotation.y=side*.47
   }
   for(const z of [-.47,.49]){
    const leg=new T.Group()
    leg.position.set(side*.245,.56,z);this.body.add(leg);this.legs.push(leg)
    oval(leg,coat,0,-.125,-.025,tiger?.145:.115,.23,.14)
    oval(leg,ridge,0,-.32,.021,.094,.17,.095)
    oval(leg,cream,0,-.46,.04,tiger?.128:.108,.088,.17)
   }
   for(let i=0;i<(tiger?6:15);i++){
    const z=tiger?-.5+i*.19:-.55+(i%5)*.23
    const angle=tiger?.45+(i%3)*.1:.17+Math.floor(i/5)*.42
    const radius=Math.sqrt(Math.max(.05,1-(z/.75)**2))
    const x=side*Math.cos(angle)*.392*radius,y=.76+Math.sin(angle)*.303*radius
    const mark=oval(this.body,dark,x,y,z,
     .022,tiger?.137:.046,tiger?.047:.052)
    mark.rotation.z=angle*side
    if(!tiger){
     const rosette=oval(this.body,ridge,x+side*.018,y+.009,z+.005,.014,.025,.028)
     rosette.rotation.z=mark.rotation.z
    }
   }
  }
  this.tail.position.set(0,.73,-.59);this.body.add(this.tail)
  for(let i=0;i<7;i++){
   const s=i/6,tip=i>=5||i===2||i===4
   oval(this.tail,tip?dark:coat,.18*s*s,.31*s*s,-s*(tiger?.76:.97),.10-.043*s,.105-.045*s,.15)
  }
  // Keep the coat markings on the animated body without a draw call per marking.
  for(const material of [coat,ridge,cream,dark,this.eyes]){
   const parts=this.body.children.filter((part):part is T.Mesh=>
    part instanceof T.Mesh&&part.geometry===sphere&&part.material===material)
   if(parts.length<2)continue
   const geometries=parts.map(part=>{part.updateMatrix();return sphere.clone().applyMatrix4(part.matrix)})
   const merged=mergeGeometries(geometries)
   geometries.forEach(geometry=>geometry.dispose())
   if(merged){this.body.remove(...parts);this.mesh(merged,material,this.body)}
  }
 }
 show(snapshot:PlayerSnapshot){
  this.angry=!!snapshot.angry
  this.eyes.emissive.setHex(this.angry?0xa3440d:0x000000)
 }
 strike(){this.lunge=.46}
 animate(dt:number,moving:boolean,run=false,down=false){
  this.age+=dt*(moving?(run?16:11):2.5)
  this.lunge=Math.max(0,this.lunge-dt)
  this.down+=(Number(down)-this.down)*(1-Math.exp(-dt*8))
  const gait=moving&&!down
  this.legs.forEach((leg,i)=>{
   const phase=run?(i%2)*2.25+(i>=2?.6:0):(i===0||i===3?0:Math.PI)
   leg.rotation.x=gait?Math.sin(this.age+phase)*(run?.78:.48):0
  })
  const pounce=this.lunge>0?Math.sin(this.lunge/.46*Math.PI):0
  this.jaw.rotation.x=.03+(this.angry?.09:0)+pounce*.53
  this.tail.rotation.y=Math.sin(this.age*.6)*(run?.19:.38)
  this.body.rotation.z=this.down*1.48
  this.body.rotation.x=gait&&run?Math.sin(this.age)*.06-pounce*.13:0
  this.body.position.set(0,(gait?Math.abs(Math.sin(this.age))*(run?.095:.045):0)-this.down*.37,pounce*.51)
 }
}
