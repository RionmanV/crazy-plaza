import * as T from 'three'
import type {PlayerSnapshot} from '../net/Network'
import {NpcAvatar} from './NpcModels'

export class WildcatModel extends NpcAvatar {
 private readonly body=new T.Group()
 private readonly tail=new T.Group()
 private readonly legs:T.Group[]=[]
 private age=0
 private lunge=0
 private down=0
 private readonly eyes:T.MeshStandardMaterial
 constructor(kind:'tiger'|'leopard'){
  super()
  const tiger=kind==='tiger'
  const coat=this.paint(tiger?0xd97931:0xd1a450,{flatShading:false})
  const cream=this.paint(0xffe5b5,{flatShading:false})
  const dark=this.paint(0x3a261d,{flatShading:false})
  this.eyes=this.paint(0xf9d97d,{flatShading:false})
  const sphere=new T.SphereGeometry(1,16,10)
  const oval=(parent:T.Object3D,material:T.Material,x:number,y:number,z:number,w:number,h:number,d:number)=>{
   const part=this.mesh(sphere,material,parent,x,y,z);part.scale.set(w,h,d);return part
  }
  this.root.add(this.body)
  oval(this.body,coat,0,.73,0,.39,.32,.73)
  oval(this.body,cream,0,.58,.16,.3,.18,.51)
  oval(this.body,coat,0,.84,.53,.35,.35,.36)
  oval(this.body,coat,0,.97,.78,.34,.3,.28)
  oval(this.body,dark,0,.9,1.1,.09,.055,.045)
  for(const side of [-1,1]){
   oval(this.body,coat,side*.23,1.17,.69,.12,.14,.075)
   oval(this.body,dark,side*.23,1.2,.746,.073,.079,.035)
   oval(this.body,cream,side*.109,.858,1.016,.145,.105,.122)
   oval(this.body,this.eyes,side*.135,1.023,1.026,.064,.055,.032)
   oval(this.body,dark,side*.132,1.026,1.052,.022,.044,.016)
   for(const z of [-.47,.49]){
    const leg=new T.Group()
    leg.position.set(side*.245,.56,z);this.body.add(leg);this.legs.push(leg)
    oval(leg,coat,0,-.18,0,.126,.27,.131)
    oval(leg,cream,0,-.46,.04,.118,.088,.17)
   }
   for(let i=0;i<(tiger?6:15);i++){
    const z=tiger?-.5+i*.19:-.55+(i%5)*.23
    const angle=tiger?.45+(i%3)*.1:.17+Math.floor(i/5)*.42
    const radius=Math.sqrt(Math.max(.05,1-(z/.75)**2))
    const mark=oval(this.body,dark,side*Math.cos(angle)*.385*radius,.73+Math.sin(angle)*.32*radius,z,
     .025,tiger?.113:.046,tiger?.044:.055)
    mark.rotation.z=angle*side
   }
  }
  this.tail.position.set(0,.73,-.59);this.body.add(this.tail)
  for(let i=0;i<7;i++){
   const s=i/6,tip=i>=5
   oval(this.tail,tip?dark:coat,.15*s*s,.29*s*s,-s*.68,.1-.04*s,.105-.04*s,.125)
  }
 }
 show(snapshot:PlayerSnapshot){this.eyes.emissive.setHex(snapshot.angry?0x8c2308:0x000000)}
 strike(){this.lunge=.46}
 animate(dt:number,moving:boolean,run=false,down=false){
  this.age+=dt*(moving?(run?16:11):2.5)
  this.lunge=Math.max(0,this.lunge-dt)
  this.down+=(Number(down)-this.down)*(1-Math.exp(-dt*8))
  const stride=moving&&!down?Math.sin(this.age)*.58:0
  this.legs.forEach((leg,i)=>{leg.rotation.x=stride*(i===0||i===3?1:-1)})
  this.tail.rotation.y=Math.sin(this.age*.6)*.38
  this.body.rotation.z=this.down*1.48
  this.body.position.set(0,(moving?Math.abs(Math.sin(this.age))*.045:0)-this.down*.37,Math.sin(this.lunge/.46*Math.PI)*.43)
 }
}
