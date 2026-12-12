import * as T from 'three'

const sphere=new T.SphereGeometry(1,24,16)
const paint=(color:number,metalness=.05)=>new T.MeshStandardMaterial({color,metalness,roughness:.48})
const jade=paint(0x318f7e),mint=paint(0x7fdbc1),ink=paint(0x1e4243),sand=paint(0xf4d7a5)
const amber=paint(0xec9c43,.2),glass=paint(0x145052,.38)
const shine=new T.MeshBasicMaterial({color:0xbdf8db})

function oval(root:T.Group,material:T.Material,x:number,y:number,z:number,w:number,h:number,d:number){
 const mesh=new T.Mesh(sphere,material)
 mesh.position.set(x,y,z);mesh.scale.set(w,h,d);mesh.castShadow=material!==shine
 root.add(mesh)
 return mesh
}
function scallops(root:T.Group){
 for(const [x,y,z,w,h,d] of [
  [0,.34,-.21,.32,.18,.22],[0,.18,-.38,.37,.17,.19],[0,0,-.44,.36,.16,.17],
  [0,-.17,-.44,.30,.15,.17],[0,-.31,-.41,.24,.14,.15],
 ])oval(root,jade,x,y,z,w,h,d).rotation.x=.3
}
export function jetHelmetModel(){
 const helmet=new T.Group()
 oval(helmet,ink,0,-.371,-.012,.51,.431,.432)
 oval(helmet,jade,0,-.262,-.075,.50,.371,.411)
 oval(helmet,sand,0,-.479,.186,.405,.247,.296)
 oval(helmet,ink,0,-.508,.432,.092,.046,.066)
 oval(helmet,amber,0,-.304,.301,.432,.186,.164)
 oval(helmet,glass,0,-.302,.350,.405,.151,.134)
 for(const side of [-1,1]){
  const x=side*.318
  oval(helmet,jade,x,.028,-.124,.139,.137,.082).rotation.z=-side*.30
  oval(helmet,sand,x,.033,-.058,.093,.089,.037).rotation.z=-side*.30
  oval(helmet,mint,side*.24,-.129,.08,.211,.172,.25).rotation.z=-side*.23
  oval(helmet,shine,side*.156,-.291,.475,.062,.022,.013).rotation.z=side*.12
  oval(helmet,amber,side*.242,-.478,.401,.055,.024,.019)
 }
 oval(helmet,mint,0,-.044,-.084,.114,.156,.215)
 return helmet
}
export function jetSuitModel(){
 const top=new T.Group()
 oval(top,ink,0,0,0,.494,.559,.51)
 oval(top,sand,0,-.037,.343,.361,.418,.185)
 for(const [y,width,z] of [[.215,.265,.443],[.093,.317,.491],[-.031,.326,.509],[-.154,.30,.482]]){
  oval(top,mint,0,y,z,width,.057,.045)
 }
 oval(top,amber,0,-.325,.422,.243,.056,.077)
 scallops(top)
 oval(top,jade,0,-.349,-.44,.16,.17,.294).rotation.x=-.55
 oval(top,mint,0,-.439,-.65,.125,.116,.169).rotation.x=-.48
 return top
}
export function jetSleeveModel(side:number){
 const arm=new T.Group()
 oval(arm,ink,side*.049,-.134,.018,.185,.308,.195)
 oval(arm,jade,side*.056,-.053,.012,.20,.188,.201)
 oval(arm,mint,side*.112,-.03,.149,.114,.085,.064)
 oval(arm,amber,side*.049,-.255,.059,.147,.049,.179)
 oval(arm,sand,side*.05,-.31,.049,.127,.092,.141)
 return arm
}
export function jetBootModel(){
 const boot=new T.Group()
 oval(boot,ink,0,-.041,.057,.183,.098,.248)
 oval(boot,jade,0,.028,.049,.173,.137,.242)
 oval(boot,amber,0,.037,.226,.155,.053,.079)
 return boot
}

const bandGeometry=new T.TorusGeometry(.625,.019,8,48)
const arcGeometry=new T.TorusGeometry(.77,.024,7,32,Math.PI*1.34)
export class JetBallModel {
 readonly root=new T.Group()
 private readonly core=new T.Group()
 private readonly rings=new T.Group()
 private readonly ringsPaint=new T.MeshBasicMaterial({color:0x71f1cd,transparent:true,opacity:0,depthWrite:false})
 private readonly burstPaint=new T.MeshBasicMaterial({color:0xffd781,transparent:true,opacity:0,depthWrite:false})
 private readonly burst=new T.Mesh(bandGeometry,this.burstPaint)
 private readonly streaks=new T.Group()
 private readonly streakPaint=new T.MeshBasicMaterial({color:0x6de7c4,transparent:true,opacity:0,depthWrite:false})
 private flash=0
 private speed=0
 constructor(){
  this.root.visible=false
  this.root.add(this.core,this.rings,this.burst,this.streaks)
  this.core.position.y=.65;this.rings.position.y=.64
  oval(this.core,ink,0,0,0,.634,.632,.632)
  oval(this.core,jade,0,0,-.115,.625,.616,.57)
  oval(this.core,sand,0,.045,.373,.48,.451,.28)
  for(let i=0;i<6;i++){
   const angle=(i-2.5)*.45
   const plate=oval(this.core,i%2===0?jade:mint,0,Math.sin(angle)*.575,-Math.cos(angle)*.575,.43,.055,.14)
   plate.rotation.x=Math.PI/2-angle
  }
  const seam=new T.Mesh(bandGeometry,mint)
  seam.rotation.y=.42;seam.scale.x=1.02;this.core.add(seam)
  const strip=new T.Mesh(bandGeometry,amber)
  strip.rotation.x=Math.PI/2;strip.scale.setScalar(.99);this.core.add(strip)
  for(let i=0;i<3;i++){
   const arc=new T.Mesh(arcGeometry,this.ringsPaint)
   arc.rotation.set(.64+i*.61,i*1.25,.45+i*1.72)
   this.rings.add(arc)
  }
  this.burst.rotation.x=-Math.PI/2
  for(let i=0;i<6;i++){
   const line=oval(this.streaks,this.streakPaint,(i%3-1)*.42,.19+Math.floor(i/3)*.68,-1-i*.16,.027,.025,.48+(i%3)*.23)
   line.castShadow=false
  }
 }
 transition(){this.flash=.24}
 update(dt:number,active:boolean,moving:boolean,run:boolean){
  this.flash=Math.max(0,this.flash-dt)
  this.root.visible=active||this.flash>0
  if(!this.root.visible)return
  this.speed=T.MathUtils.damp(this.speed,moving?(run?1:.46):0,12,dt)
  this.core.visible=active;this.rings.visible=active;this.streaks.visible=active
  const rush=T.MathUtils.smoothstep(this.speed,.46,1)
  this.core.rotation.x+=dt*(this.speed*26+rush*43)
  this.rings.rotation.x+=dt*(3+this.speed*15+rush*20)
  this.rings.rotation.z+=dt*(2+this.speed*5+rush*10)
  this.ringsPaint.opacity=.12+this.speed*.36+rush*.22
  this.streakPaint.opacity=this.speed*.36+rush*.23;this.streaks.scale.z=.55+this.speed*.8+rush*.5
  this.burst.visible=this.flash>0
  this.burst.position.y=.54
  this.burst.scale.setScalar(.85+(1-this.flash/.24)*1.6)
  this.burstPaint.opacity=this.flash/.24*.8
 }
}
