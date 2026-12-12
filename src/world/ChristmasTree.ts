import {lightBudget} from '../core/LightBudget'
import * as T from 'three'
import {box,cylinder,mesh} from '../core/shapes'
import {christmasTree as tree} from '../../server/shared/winter.mjs'
import {random} from '../../server/shared/random.mjs'
import {snowCoat} from './WinterScene'

const tau=2*Math.PI,up=new T.Vector3(0,1,0)
const range=(rand:()=>number,a:number,b:number)=>a+(b-a)*rand()
const foliage=[0x254b3d,0x2a5b49,0x326951,0x3d7557,0x4a8060]
const lights=[0xffd081,0xff7f83,0x99e1ff,0xd5c1ff,0xffebb7]
const baubles=[0xb52946,0xe5b55b,0x286a9e,0x8cbcc1,0x823e78]
const material=(color:number)=>new T.MeshStandardMaterial({color,roughness:.69,metalness:.24})
const radiusAt=(y:number)=>tree.radius*Math.pow(Math.max(.01,1-(y-1.9)/(tree.height-1.9)),.78)
type Spray={at:T.Vector3;axis:T.Vector3;scale:T.Vector3;color:number}

export class ChristmasTree{
 readonly root=new T.Group()
 private readonly bulbs:T.MeshBasicMaterial[]=[]
 private readonly points:T.PointLight[]=[]
 private readonly star:T.MeshStandardMaterial
 private time=0
 constructor(scene:T.Scene){
  const rand=random(1492)
  this.root.userData.showOnMap=true
  this.root.position.set(tree.x,0,tree.z)
  const conifer=new T.Group(),plaza=new T.Group()
  this.root.add(plaza,conifer)
  cylinder(plaza,0xd4b48a,0,.025,0,7.6,7.6,.079,56)
  cylinder(plaza,0xe8d3a9,0,.052,0,7.28,7.28,.045,56)
  for(let i=0;i<48;i++){
   const a=i/48*tau,tile=box(plaza,i%2?0xe1c69b:0xf3dfb5,Math.cos(a)*7.22,.087,Math.sin(a)*7.22,.41,.032,.84)
   tile.rotation.y=-a
  }
  cylinder(conifer,0x6e4838,0,4.3,0,.54,.78,8.6,12)
  cylinder(conifer,0x63503d,0,13.8,0,.085,.45,15.5,10)
  for(let i=0;i<12;i++){
   const a=i/12*tau
   const bark=box(conifer,i%2?0x805641:0x593b32,Math.cos(a)*.64,1.25,Math.sin(a)*.64,.10,2.5,.065)
   bark.rotation.y=-a;bark.rotation.z=.055
  }
  const sprays:Spray[]=[]
  for(let whorl=0;whorl<19;whorl++){
   const height=2.15+whorl*1.02,r=radiusAt(height)
   const branches=whorl<10?11:8
   for(let i=0;i<branches;i++){
    const a=i/branches*tau+whorl*.83+range(rand,-.17,.17),length=r*range(rand,.82,1.09)
    const stem=new T.Vector3(Math.cos(a)*length,range(rand,-.75,.3),Math.sin(a)*length)
    const joint=new T.Vector3(0,height+range(rand,-.18,.19),0)
    const axis=stem.clone().normalize()
    sprays.push({at:joint.clone().addScaledVector(stem,.54),axis,scale:new T.Vector3(r*.19,stem.length()*.64,r*.13),color:foliage[(i+whorl)%foliage.length]})
    for(let twig=0;twig<4;twig++){
     const f=.42+twig*.15,side=(twig%2?1:-1),turn=a+side*range(rand,.23,.62)
     const tip=new T.Vector3(Math.cos(turn),range(rand,.11,.42),Math.sin(turn)).normalize()
     sprays.push({at:joint.clone().addScaledVector(stem,f).addScaledVector(tip,r*.11),axis:tip,
      scale:new T.Vector3(r*range(rand,.075,.126),r*range(rand,.17,.29),r*.095),color:foliage[(i+twig+whorl+1)%foliage.length]})
    }
   }
  }
  const needles=new T.InstancedMesh(new T.ConeGeometry(1,2,7,1),new T.MeshStandardMaterial({roughness:.95,flatShading:true}),sprays.length)
  const pose=new T.Object3D(),color=new T.Color()
  sprays.forEach(({at,axis,scale,color:tint},i)=>{
   pose.position.copy(at);pose.quaternion.setFromUnitVectors(up,axis);pose.scale.copy(scale);pose.updateMatrix()
   needles.setMatrixAt(i,pose.matrix);needles.setColorAt(i,color.setHex(tint))
  })
  needles.castShadow=true;needles.receiveShadow=true;conifer.add(needles)
  snowCoat(conifer);snowCoat(plaza)

  const spiral=(t:number,offset=0)=>{
   const angle=t*tau*8.4+.4,y=2.75+t*17.55+.21*Math.sin(angle*2)
   const r=radiusAt(y)*1.01+offset
   return new T.Vector3(Math.cos(angle)*r,y,Math.sin(angle)*r)
  }
  const line=new T.CatmullRomCurve3(Array.from({length:240},(_,i)=>spiral(i/239)))
  mesh(this.root,new T.TubeGeometry(line,400,.025,5,false),material(0xc39140),0,0,0)
  const jewel=new T.SphereGeometry(1,11,8)
  for(let i=0;i<lights.length;i++){
   const glow=new T.MeshBasicMaterial({color:lights[i]})
   this.bulbs.push(glow)
   const strand=new T.InstancedMesh(jewel,glow,64)
   for(let k=0;k<64;k++){
    const t=(k*lights.length+i+.5)/320
    pose.position.copy(spiral(t,.05));pose.quaternion.identity()
    const scale=.083+(.075*(1-t))+(k%9===0?.037:0)
    pose.scale.set(scale,scale*1.25,scale);pose.updateMatrix();strand.setMatrixAt(k,pose.matrix)
   }
   this.root.add(strand)
  }
  baubles.forEach((tint,i)=>{
   const paint=new T.MeshStandardMaterial({color:tint,metalness:.49,roughness:.24,emissive:new T.Color(tint).multiplyScalar(.19)})
   const glass=new T.InstancedMesh(jewel,paint,33)
   for(let k=0;k<33;k++){
    const y=range(rand,2.65,19.7),a=k*2.401+i*.91,r=radiusAt(y)*range(rand,.87,1.065)
    const size=range(rand,.17,.33)*(1-y/tree.height*.28)
    pose.position.set(Math.cos(a)*r,y-.16,Math.sin(a)*r);pose.quaternion.identity();pose.scale.set(size,size*1.08,size)
    pose.updateMatrix();glass.setMatrixAt(k,pose.matrix)
   }
   this.root.add(glass)
  })
  const outline=new T.Shape()
  for(let i=0;i<10;i++){
   const a=Math.PI/2+i*Math.PI/5,r=i%2?.68:1.53
   const x=Math.cos(a)*r,y=Math.sin(a)*r
   if(i)outline.lineTo(x,y);else outline.moveTo(x,y)
  }
  outline.closePath()
  this.star=new T.MeshStandardMaterial({color:0xffde8a,emissive:0xffae3e,emissiveIntensity:1.42,metalness:.46,roughness:.29})
  const starShape=new T.ExtrudeGeometry(outline,{depth:.23,bevelEnabled:true,bevelSize:.076,bevelThickness:.063,bevelSegments:2,steps:1})
  starShape.translate(0,tree.height+.4,-.115)
  for(const turn of [0,Math.PI/2]){
   const topper=new T.Mesh(starShape,this.star);topper.rotation.y=turn;this.root.add(topper)
  }
  for(let i=0;i<18;i++){
   const a=i*2.399,r=range(rand,1.6,4.9),x=Math.cos(a)*r,z=Math.sin(a)*r
   const h=range(rand,.32,.90),w=range(rand,.42,1.1),d=range(rand,.42,1)
   const present=new T.Group();present.position.set(x,.084,z);present.rotation.y=a*.7;this.root.add(present)
   box(present,baubles[i%baubles.length],0,h/2,0,w,h,d)
   box(present,i%3?0xeec96f:0xf9e4cc,0,h/2,0,w*.19,h+.023,d+.02)
   box(present,i%3?0xeec96f:0xf9e4cc,0,h/2,0,w+.022,h+.027,d*.16)
   for(const side of [-1,1]){
    const loop=mesh(present,new T.TorusGeometry(w*.13,.028,7,16),material(0xf4d47f),side*w*.1,h+.068,0)
    loop.rotation.z=side*.36;loop.scale.y=.52
   }
  }
  for(const [x,y,z,color] of [[0,3.1,2.4,0xffcb86],[1.9,10,-.5,0xffbd87],[-.7,tree.height+.7,.75,0xffdc8e]]){
   const point=new T.PointLight(color,0,y<5?13:10,2)
   point.position.set(tree.x+x,y,tree.z+z);point.visible=false;this.points.push(point);scene.add(point)
  }
  scene.add(this.root)
 }
 update(dt:number,x:number,z:number,sees:(x:number,z:number,r:number)=>boolean=(px,pz,r)=>Math.hypot(x-px,z-pz)<r){
  const distance=Math.hypot(x-tree.x,z-tree.z)
  this.time+=dt
  this.root.visible=sees(tree.x,tree.z,160)
  for(const [i,m] of this.bulbs.entries())m.color.setHex(lights[i]).multiplyScalar(1.45+.57*Math.sin(this.time*(1.24+i*.12)+i*1.7))
  this.star.emissiveIntensity=1.24+.26*Math.sin(this.time*1.9)
  for(const [i,light] of this.points.entries()){
   light.visible=distance<=48&&lightBudget.tree
   light.intensity=light.visible?[28,36,44][i]*(.91+.09*Math.sin(this.time*1.8+i)):0
  }
 }
}
