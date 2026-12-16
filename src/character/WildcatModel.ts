import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type {PlayerSnapshot} from '../net/Network'
import {NpcAvatar} from './NpcModels'

const ease=T.MathUtils.smoothstep
export class WildcatModel extends NpcAvatar {
 private body=new T.Group()
 private head=new T.Group()
 private tail=new T.Group()
 private jaw=new T.Group()
 private legs:T.Group[]=[]
 private age=0
 private elapsed=1
 private bite=false
 private side=1
 private down=0
 private angry=false
 private eyes:T.MeshStandardMaterial
 constructor(kind:'tiger'|'leopard'|'bear'){
  super()
  const tiger=kind==='tiger',bear=kind==='bear'
  const gold=bear?0x79482e:tiger?0xf58222:0xe8ae4b,amber=bear?0x4b2c21:tiger?0xba4918:0xab6627,ink=0x291c20,ivory=bear?0xd9ab73:0xffebc6
  const coat=this.paint(0xffffff,{flatShading:false,vertexColors:true})
  this.eyes=this.paint(bear?0xf9b65e:tiger?0xffb025:0x95eb71,{flatShading:false})
  // Bake colours and local transforms once per joint, including the coat markings.
  const parts=new Map<T.Group,T.BufferGeometry[]>()
  const sphere=new T.SphereGeometry(1,14,10),small=new T.SphereGeometry(1,8,6),tip=new T.ConeGeometry(1,2,8)
  const shape=(parent:T.Group,color:number,x:number,y:number,z:number,w:number,h:number,d:number,rz=0,rx=0,ry=0,point=false)=>{
   const g=(point?tip:Math.max(w,h,d)<.16?small:sphere).clone()
   g.scale(w,h,d).rotateZ(rz).rotateX(rx).rotateY(ry).translate(x,y,z)
   const rgb=new T.Color(color),n=g.attributes.position.count,colors=new Float32Array(3*n)
   for(let i=0;i<n;i++)rgb.toArray(colors,3*i)
   g.setAttribute('color',new T.BufferAttribute(colors,3))
   if(!parts.has(parent))parts.set(parent,[])
   parts.get(parent)!.push(g)
  }
  const b=this.body,h=this.head,j=this.jaw
  this.root.add(b)
  if(bear)b.scale.set(1.82,1.68,1.56)
  else b.scale.set(tiger?1.55:1.28,tiger?1.42:1.27,tiger?1.36:1.42)
  b.add(h,this.tail);h.add(j)
  h.position.set(0,1,.82);j.position.set(0,-.165,.13)
  this.tail.position.set(0,.77,-.74)
  if(bear){
   shape(b,gold,0,.88,-.03,.52,.51,.94)
   shape(b,0x613822,0,1.12,.37,.5,.39,.46)
   shape(h,gold,0,.06,-.04,.45,.41,.4)
   shape(h,ivory,0,-.09,.36,.24,.17,.22)
   shape(h,ink,0,-.035,.545,.13,.082,.07)
   shape(this.tail,gold,0,.02,-.18,.125,.12,.14)
  }
  const width=bear?.49:tiger?.425:.355
  shape(b,gold,0,.79,0,width,.35,.91)
  shape(b,ivory,0,.59,.09,width*.83,.195,.69)
  shape(b,gold,0,.87,.5,width+.04,.41,.405)
  shape(b,ivory,0,.78,.685,.33,.33,.23)
  shape(h,gold,0,.035,0,.405,.348,.341)
  shape(h,ivory,0,-.115,.188,.342,.165,.166)
  shape(h,ink,0,-.073,.418,.106,.059,.053)
  shape(j,ink,0,0,.135,.204,.044,.176)
  shape(j,0xc45256,0,.022,.151,.136,.029,.147)
  shape(j,ivory,0,-.044,.13,.199,.068,.181)
  for(const s of [-1,1]){
   // Round ears, pale cheek tufts, high cheekbones and low brows.
   if(bear){
    shape(h,amber,s*.32,.39,-.063,.156,.16,.099,-s*.22)
    shape(h,0xb87651,s*.32,.4,.015,.098,.106,.052)
   }else shape(h,ink,s*.289,.283,-.091,.131,.145,.086,-s*.36)
   if(!bear)shape(h,amber,s*.288,.287,-.032,.086,.095,.047,-s*.36)
   if(!bear)shape(h,ivory,s*.285,.292,-.16,.057,.055,.024)
   if(!bear)for(let i=0;i<3;i++){
    shape(h,i===0?gold:ivory,s*(.33-i*.016),.046-i*.082,.045,tiger?.104:.079,tiger?.179:.137,.139,s*.87)
    shape(h,ink,s*.348,.106-i*.088,.166,.09,.023,.063,s*.43,0,s*.55)
   }
   shape(h,ink,s*.167,.069,.295,.113,.067,.039,s*.29)
   const eye=this.mesh(small,this.eyes,h,s*.155,.065,.322)
   eye.scale.set(.071,.043,.024);eye.rotation.z=s*.29
   shape(h,ink,s*.15,.066,.343,.016,.035,.012)
   shape(h,0xffffff,s*.17,.082,.346,.012,.013,.009)
   shape(h,ivory,s*.185,.146,.266,.128,.043,.053,s*.39)
   shape(h,ink,s*.167,.119,.307,.133,.025,.032,s*.35)
   shape(h,ivory,s*.108,-.126,.309,.141,.098,.112)
   for(let k=0;k<3;k++)shape(h,amber,s*(.116+k*.035),-.108-(k%2)*.036,.415-k*.008,.011,.011,.012)
   if(!bear)shape(h,0xfff8df,s*.145,-.225,.337,.036,.102,.036,Math.PI,0,0,true)
   if(!bear)for(let k=0;k<3;k++)shape(h,ink,s*(.046+k*.042),.214+k*.056,.288-k*.063,.025,.054,.048,s*.92,-.38)
   for(const front of [false,true]){
    const leg=new T.Group()
    leg.position.set(s*(width-.104),.74,front?.49:-.54)
    b.add(leg);this.legs.push(leg)
    const r=bear?.236:front?.178:.204
    if(bear){shape(leg,amber,0,-.33,0,.17,.29,.18);shape(leg,amber,0,-.613,.105,.207,.134,.254)}
    shape(leg,gold,0,-.029,0,r,.354,.226,0,front?.22:-.28)
    shape(leg,amber,0,-.346,front?-.034:.01,.115,.25,.122,0,-.23)
    shape(leg,gold,0,-.49,.037,.121,.173,.128)
    shape(leg,ivory,0,-.623,.101,.157,.117,.197)
    for(let k=-1;k<=1;k++){
     shape(leg,bear?0x573323:ivory,k*.088,-.65,.218,.067,.086,.089)
     shape(leg,bear?0xd3b28d:ink,k*.088,-.666,bear?.351:.299,.021,.049,.021,0,1.63,0,true)
    }
    if(!bear)for(let k=0;k<3;k++)shape(leg,ink,s*(r-.02-k*.012),.073-k*.122,0,.029,.034,tiger?.15:.055,0,s*.23)
   }
   // Follow the curvature of the back down to the flanks.
   if(!bear)for(let i=0;i<8;i++){
    const z=-.72+i*.18,r=Math.sqrt(1-(z/.91)**2)
    for(let k=0;k<(tiger?8-i%3:4);k++){
     const a=tiger?k*.25:.17+k*.48
     const x=s*width*r*Math.sin(a),y=.79+.35*r*Math.cos(a)
     if(tiger){
      shape(b,ink,x,y,z+.054*Math.sin(a*2+i),.084*r,.022,.063-k*.005,-s*a)
     }else{
      const at=z+.045*(k%2)
      shape(b,ink,x,y,at,.061,.029,.068,-s*a)
      shape(b,amber,x+s*.02*Math.sin(a),y+.02*Math.cos(a),at,.035,.018,.039,-s*a)
     }
    }
   }
  }
  if(!bear)for(let i=0;i<13;i++){
   const t=i/12,r=.088-.029*t
   shape(this.tail,i>10||i%3===2?ink:gold,.21*t*t,.5*t*t-.25*t,-t*(tiger?1:1.25),r,r,.117,0,.75*t-.18)
  }
  for(const [joint,list] of parts){
   this.mesh(mergeGeometries(list),coat,joint)
   list.forEach(g=>g.dispose())
  }
  sphere.dispose();tip.dispose()
 }
 show(snapshot:PlayerSnapshot){
  this.angry=!!snapshot.angry
  this.eyes.emissive.setHex(this.angry?0xb63b09:0x000000)
 }
 strike(combo:number){
  this.bite=combo===2;this.side*=-1;this.elapsed=0
 }
 animate(dt:number,moving:boolean,run=false,down=false){
  this.age+=dt*(moving?(run?15:9):2.5)
  this.elapsed=down?1:this.elapsed+dt
  this.down+=(Number(down)-this.down)*(1-Math.exp(-dt*8))
  const t=this.elapsed,gait=moving&&!down
  const pulse=(start:number,peak:number,end:number)=>ease(t,start,peak)*(1-ease(t,peak,end))
  const leap=this.bite?0:pulse(.14,.315,.53),load=this.bite?0:pulse(0,.14,.23)
  const swing=this.bite?0:pulse(.29,.48,.71),reach=this.bite?0:pulse(.14,.39,.68)
  const snap=this.bite?pulse(.14,.26,.48):0,open=this.bite?pulse(0,.18,.26):leap*.53
  const twist=this.side*(leap*.22-swing*.33)
  this.legs.forEach((leg,i)=>{
   const phase=run?(i%2)*2.65+(i>=2?.56:0):(i===0||i===3?0:Math.PI)
   const stride=gait?Math.sin(this.age+phase)*(run?.78:.44):0
   const front=i%2===1,side=i>=2?1:-1,lead=side===this.side
   leg.rotation.x=stride+(front?-(lead?1.96:1.24)*reach+.23*swing:.84*leap)+load*.42
   leg.rotation.y=front&&lead?side*(leap*.86-swing*.82):0
   leg.rotation.z=front?side*(.26*leap+.12*load):0
  })
  this.head.rotation.x=.09*snap-.27*open+.085*load
  this.head.rotation.y=-twist*.74
  this.head.position.z=.82+.245*snap-.07*open
  this.jaw.rotation.x=.03+(this.angry?.085:0)+open*.98
  this.tail.rotation.y=Math.sin(this.age*.54)*(run?.22:.47)-twist
  this.tail.rotation.x=.15*Math.cos(this.age*.7)+leap*.36
  this.body.rotation.set((gait&&run?Math.sin(this.age)*.065:0)-leap*.18+.135*swing,twist,this.down*1.48)
  const bob=gait?Math.abs(Math.sin(this.age))*(run?.103:.044):.012*Math.sin(this.age)
  this.body.position.set(0,bob-.17*load+.69*leap-.08*swing-.56*this.down,.12*snap)
 }
}
