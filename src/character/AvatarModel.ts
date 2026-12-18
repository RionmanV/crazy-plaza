import * as T from 'three'
import {characters,type Appearance} from '../../server/shared/characters.mjs'
import type {ArmPose} from './LoveOptions'

const shape=new T.SphereGeometry(1,24,16)
const detailShape=new T.SphereGeometry(1,14,10)
const shortLegHeight=.48
const shortLeg=new T.CapsuleGeometry(.13,shortLegHeight-.26,5,10)
const verticalLeg=new T.Vector3(0,1,0),legDirection=new T.Vector3()
const materials=new Map<number,T.MeshStandardMaterial>()
export function coatMaterial(color:number){
 let cached=materials.get(color)
 if(!cached){cached=new T.MeshStandardMaterial({color,roughness:.82});materials.set(color,cached)}
 return cached
}
export function avatarLegs(parent:T.Object3D,material:T.Material){
 return [-1,1].map(()=>{
  const leg=new T.Mesh(shortLeg,material);leg.castShadow=true;parent.add(leg)
  return leg
 })
}
export function fitAvatarLeg(leg:T.Mesh,hip:T.Vector3,foot:T.Vector3){
 leg.position.copy(hip).lerp(foot,.5)
 legDirection.subVectors(foot,hip)
 leg.scale.y=(legDirection.length()+.065)/shortLegHeight
 leg.quaternion.setFromUnitVectors(verticalLeg,legDirection.normalize())
}
function plush(parent:T.Object3D,color:number,x:number,y:number,z:number,width:number,height:number,depth:number){
 const size=Math.max(width,height,depth)
 const mesh=new T.Mesh(size<.24?detailShape:shape,coatMaterial(color))
 mesh.position.set(x,y,z);mesh.scale.set(width,height,depth)
 mesh.castShadow=size>=.13;mesh.receiveShadow=true;parent.add(mesh)
 return mesh
}
const crestOutline=[[-.96,.55],[-.61,.92],[.58,.92],[.96,.55],[.73,-.01],[.82,-.27],[0,-1],[-.82,-.27],[-.73,-.01]]
const crestG=[[-.88,.57],[-.08,.57],[-.08,.25],[-.61,.25],[-.61,-.24],[-.37,-.44],[-.37,.04],[-.08,.04],[-.08,-.81],[-.34,-.81],[-.88,-.40]]
const crestShape=(vertices:number[][])=>new T.ShapeGeometry(new T.Shape(vertices.map(([x,y])=>new T.Vector2(x,y))))
const crestBase=crestShape(crestOutline)
const crestGlyphs=[crestShape(crestG),crestShape(crestG.map(([x,y])=>[-x,y]))]
function genrangCrest(parent:T.Object3D,y:number,z:number,s:number,ink:number,badge?:number){
 const mark=new T.Group()
 mark.position.set(0,y,z);mark.scale.setScalar(s);parent.add(mark)
 if(badge!==undefined)mark.add(new T.Mesh(crestBase,coatMaterial(badge)))
 for(const glyph of crestGlyphs){
  const letter=new T.Mesh(glyph,coatMaterial(ink));letter.position.z=.012
  letter.scale.setScalar(badge===undefined?1:.72);mark.add(letter)
 }
 return mark
}
function genrangFace(face:T.Group,fur:number,white:number,dark:number){
 const forehead=plush(face,dark,0,.382,.273,.214,.137,.081)
 forehead.rotation.x=-.44
 const crest=genrangCrest(face,.367,.36,.172,fur,dark)
 crest.rotation.x=-.23
 for(const side of [-1,1]){
  plush(face,fur,side*.249,.476,-.012,.139,.14,.108).rotation.z=-side*.27
  plush(face,white,side*.272,.516,.078,.057,.067,.028).rotation.z=-side*.30
  plush(face,fur,side*.346,.057,.027,.159,.178,.182).rotation.z=side*.27
  plush(face,fur,side*.455,.125,.042,.070,.075,.079).rotation.z=-side*.40
  plush(face,white,side*.158,.229,.362,.08,.042,.024).rotation.z=side*.48
  plush(face,dark,side*.15,.131,.368,.053,.044,.042)
  plush(face,0xffffff,side*.15-.013,.145,.4,.014,.014,.014)
  plush(face,0xffedb8,side*.15+.013,.119,.403,.008,.008,.008)
  for(let stripe=0;stripe<2;stripe++){
   const yaw=side*(1.06-stripe*.15),y=.057-stripe*.077,section=Math.sqrt(1-((y-.138)/.402)**2)
   const cheek=plush(face,dark,.507*Math.sin(yaw)*section,y,.392*Math.cos(yaw)*section,.076,.026,.018)
   cheek.rotation.set(.06,yaw,side*.51)
  }
 }
 plush(face,white,0,-.025,.359,.162,.136,.088)
 plush(face,dark,0,-.070,.419,.083,.084,.031)
 plush(face,0xee6f46,0,-.094,.443,.053,.056,.014)
 for(const side of [-1,1])plush(face,white,side*.052,-.005,.434,.075,.058,.047).rotation.z=-side*.21
 plush(face,dark,0,.046,.475,.055,.031,.025)
}
function makeGenrangTail(){
 const path=new T.CubicBezierCurve3(new T.Vector3(0,.47,-.31),new T.Vector3(0,.37,-.67),
  new T.Vector3(0,.37,-.98),new T.Vector3(0,.57,-1.17))
 const rings=60,sides=12,geometry=new T.TubeGeometry(path,rings,.109,sides)
 const points=geometry.attributes.position,colors:number[]=[],vertex=new T.Vector3()
 const [{fur,dark}]=characters.genrang.colors
 const gold=new T.Color(fur),ink=new T.Color(dark)
 for(let ring=0;ring<=rings;ring++){
  const t=ring/rings,center=path.getPointAt(t)
  const taper=Math.max(0,(1-.23*t)*Math.sqrt(1-T.MathUtils.smoothstep(t,.88,1)))
  const color=t>.23&&t<.34||t>.49&&t<.59||t>.72&&t<.82?ink:gold
  for(let side=0;side<=sides;side++){
   const index=ring*(sides+1)+side
   vertex.fromBufferAttribute(points,index).sub(center).multiplyScalar(taper).add(center)
   points.setXYZ(index,vertex.x,vertex.y,vertex.z)
   colors.push(color.r,color.g,color.b)
  }
 }
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 return geometry
}
const genrangTail=makeGenrangTail()
const tailCoat=new T.MeshStandardMaterial({vertexColors:true,roughness:.82})
const darkEye=0x332c39, noseTint=0x57404a, rose=0xd48c97

// All sizes are in the unscaled model space. Species details can extend beyond this base.
export const avatarFit={
 torso:{center:[0,.665,-.04],radii:[.462,.54,.47]},
 faceOrigin:[0,1.21,.09],
 head:{center:[0,.138,0],radii:[.463,.402,.385]},
 shoulder:[.49,.77,-.01],
 hat:[0,.54,0],
 feet:{x:.207,radii:[.151,.111,.213]},
} as const

// face: glasses, at eye height on the head. neck: a scarf, round the neck. scarfParts: the little
// built-in scarf every character wears (hidden under a real one).
export type WearMounts={hat:T.Group;outfit:T.Group;face:T.Group;neck:T.Group;sleeves:readonly [T.Group,T.Group];boots:readonly [T.Group,T.Group];torsoDetails:T.Object3D[];scarfParts:T.Object3D[]}

export function buildAvatar(body:T.Group,face:T.Group,arms:readonly [T.Group,T.Group],look:Appearance,wear?:WearMounts){
 const {animal,color}=look
 const {fur,light,dark,scarf}=characters[animal].colors[color]
 const duck=animal==='duck', bear=animal==='bear', rabbit=animal==='rabbit', genrang=animal==='genrang'
 const canine=animal==='wolf'||animal==='fox'
 const {torso,head,faceOrigin,shoulder,feet:footFit}=avatarFit
 const footColor=genrang?light:duck?0xe69d52:dark
 const feet:T.Mesh[]=[]
 body.add(face,...arms)
 plush(body,fur,...torso.center,...torso.radii)
 const belly=plush(body,light,0,.65,.297,torso.radii[0]*.73,genrang?.43:.37,.201)
 const torsoDetails:T.Object3D[]=[belly]
 const scarfParts:T.Object3D[]=[]
 face.position.set(...faceOrigin)
 if(genrang)plush(face,fur,...head.center,.498,head.radii[1],head.radii[2])
 else plush(face,fur,...head.center,...head.radii)

 if(genrang){
  genrangFace(face,fur,light,dark)
  const tail=new T.Mesh(genrangTail,tailCoat);tail.name='genrang-tail';tail.castShadow=true;body.add(tail)
  torsoDetails.push(genrangCrest(body,.686,.504,.154,fur))
  for(const side of [-1,1])for(let stripe=0;stripe<2;stripe++){
   const yaw=side*(1.08+stripe*.08),y=.33+stripe*.096,section=Math.sqrt(1-((y-.665)/.54)**2)
   const mark=plush(body,dark,.467*Math.sin(yaw)*section,y,-.04+.476*Math.cos(yaw)*section,.084,.025,.018)
   mark.rotation.set(0,yaw,-side*.42)
   torsoDetails.push(mark)
  }
 }else if(duck){
  plush(face,light,0,.048,.143,.402,.282,.277)
  plush(face,0xe99545,0,-.052,.462,.203,.045,.174)
  plush(face,0xf9ad57,0,-.019,.435,.205,.055,.16)
  plush(face,fur,-.066,.515,-.067,.092,.128,.088).rotation.z=.47
  plush(face,fur,.066,.535,-.065,.07,.084,.072).rotation.z=-.3
  plush(body,fur,0,.69,-.447,.18,.122,.234).rotation.x=-.24
 }else{
  for(const side of [-1,1]){
   if(bear){
    plush(face,fur,side*.373,.432,-.045,.138,.145,.105)
    plush(face,dark,side*.373,.447,.037,.082,.086,.036)
   }else if(rabbit){
    const ear=new T.Group()
    ear.position.set(side*.194,.452,-.078);ear.rotation.z=-side*.19;face.add(ear)
    plush(ear,fur,0,.23,0,.108,.322,.108)
    plush(ear,rose,0,.252,.078,.062,.237,.053)
   }else{
    const ear=new T.Group()
    ear.position.set(side*(animal==='cat'?.292:.265),.398,-.068)
    ear.rotation.z=-side*(animal==='fox'?.29:.2);face.add(ear)
    plush(ear,dark,0,.126,0,animal==='fox'?.12:.109,animal==='fox'?.23:.193,.115)
    plush(ear,animal==='cat'?rose:light,0,.138,.075,.063,.127,.052)
   }
  }
  if(canine){
   for(const side of [-1,1])plush(face,light,side*.231,.005,.219,.203,.153,.177).rotation.z=side*.25
   plush(face,light,0,-.005,.376,.19,.128,animal==='wolf'?.228:.197)
   plush(face,noseTint,0,.04,animal==='wolf'?.558:.53,.101,.051,.07)
   plush(body,dark,.233,.56,-.489,.147,.146,.29).rotation.y=-.43
   plush(body,animal==='fox'?light:fur,.337,.624,-.686,.119,.112,.13).rotation.y=-.4
  }else{
   plush(face,light,0,.016,.324,bear?.206:.172,.143,.144)
   plush(face,bear?noseTint:rose,0,.052,.447,.076,.052,.041)
   if(rabbit){
    plush(face,0xfffae9,-.027,-.096,.423,.026,.047,.028)
    plush(face,0xfffae9,.027,-.096,.423,.026,.047,.028)
    plush(body,light,0,.564,-.477,.158,.157,.151)
   }else if(animal==='cat'){
    plush(body,dark,.298,.559,-.454,.092,.09,.262).rotation.y=-.58
    plush(body,dark,.407,.72,-.652,.092,.233,.084).rotation.z=-.31
   }else plush(body,dark,0,.53,-.427,.114,.116,.128)
  }
 }
 for(const side of [-1,1]){
  feet.push(plush(body,footColor,side*footFit.x,.13,.14,...footFit.radii))
  if(genrang)continue
  // Every animal's eyes sit about as close together as the duck's (the cutest spacing).
  const eyeX=side*(duck?.19:.2)
  const eyeZ=duck?.352:.338
  plush(face,darkEye,eyeX,.159,eyeZ,.065,.088,.055)
  plush(face,0xfffdf3,eyeX-.014,.188,eyeZ+.044,.019,.023,.017)
  plush(face,rose,side*(bear?.31:.295),.018,duck?.354:.31,.075,.04,.031)
  if(animal==='cat'){
   for(const i of [-1,1])plush(face,dark,side*.376,-.003+i*.04,.278,.103,.012,.012).rotation.z=i*side*.16
  }
 }
 for(const [side,arm] of [[1,arms[0]],[-1,arms[1]]] as const){
  arm.position.set(side*shoulder[0],shoulder[1],shoulder[2])
  const upper=plush(arm,genrang?fur:dark,side*.061,-.107,.02,.169,.253,.188)
  const palm=plush(arm,genrang?light:fur,side*.074,genrang?-.324:-.289,.068,.145,genrang?.101:.141,.148)
  const stripes:DanceArm['stripes']=[]
  if(genrang)for(let stripe=0;stripe<3;stripe++){
   const mark=plush(arm,dark,side*.14,-.012-stripe*.075,.176+stripe*.005,.068-stripe*.006,.021,.017)
   mark.rotation.set(0,side*.50,-side*.20)
   stripes.push({mark,position:mark.position.clone()})
  }
  danceArms.set(arm,{upper,palm,fur,stripes,upperPosition:upper.position.clone(),palmPosition:palm.position.clone(),palmScale:palm.scale.clone()})
 }
 if(!genrang){
  const collar=plush(body,scarf,0,1.008,.007,torso.radii[0]*.815,.089,.333)
  const knot=plush(body,scarf,-.188,.932,.294,.11,.093,.078)
  const scarfTip=plush(body,scarf,-.225,.853,.293,.073,.128,.052)
  scarfTip.rotation.z=-.44
  scarfParts.push(collar,knot,scarfTip)
  torsoDetails.push(...scarfParts)
 }
 if(wear){
  // Hat follows the head, sleeves follow each shoulder, outfit follows the torso.
  wear.hat.position.set(...avatarFit.hat);face.add(wear.hat)
  wear.outfit.position.set(...torso.center);body.add(wear.outfit)
  wear.torsoDetails=torsoDetails;wear.scarfParts=scarfParts
  // Glasses sit just in front of the eyes (a duck's eyes are a little further forward).
  wear.face.position.set(0,.159,duck?.03:0);wear.face.scale.x=bear?1.1:1;face.add(wear.face)
  wear.neck.position.set(0,1.0,0);body.add(wear.neck)
  arms.forEach((arm,i)=>arm.add(wear.sleeves[i]))
  wear.boots.forEach((boot,i)=>{boot.position.copy(feet[i].position);body.add(boot)})
 }
 return feet
}

type DanceArm={upper:T.Mesh;palm:T.Mesh;lower?:T.Mesh;fur:number;stripes:{mark:T.Mesh;position:T.Vector3}[];upperPosition:T.Vector3;palmPosition:T.Vector3;palmScale:T.Vector3}
const danceArms=new WeakMap<T.Group,DanceArm>()
export function avatarArmParts(arm:T.Group){return danceArms.get(arm)!}
const elbow=new T.Vector3(),wrist=new T.Vector3(),arc=new T.Vector3(),downArm=new T.Vector3(0,-1,0)
const upperTarget=new T.Quaternion(),inverseArm=new T.Quaternion(),palmTarget=new T.Quaternion()

// Vehicle riders have their own avatar. Aim the original plush arm and sleeve
// at the rim, keeping the round paw at its normal size even in a tight turn.
export function poseDrivingArm(arm:T.Group,side:number,grip:T.Vector3){
 const rig=danceArms.get(arm)
 if(!rig)return
 arm.position.set(side*.36,.735,.235)
 arc.subVectors(grip,arm.position)
 const reach=arc.length()
 arm.quaternion.setFromUnitVectors(downArm,arc.normalize())
 const {upper,palm,stripes,upperPosition}=rig
 upper.position.set(side*.035,-reach*.45,0)
 upper.scale.y=Math.max(.245,reach*.55+.045)
 palm.position.set(0,-reach,0)
 for(const {mark,position} of stripes){
  mark.position.copy(position).sub(upperPosition)
  mark.position.y*=upper.scale.y/.253
  mark.position.add(upper.position)
 }
}

export function restoreDanceArm(arm:T.Group){
 const rig=danceArms.get(arm)
 if(!rig?.lower?.visible)return
 const {upper,palm,upperPosition,palmPosition,palmScale}=rig,lower=rig.lower
 lower.visible=false
 upper.position.copy(upperPosition);upper.scale.y=.253
 palm.position.copy(palmPosition);palm.scale.copy(palmScale);palm.rotation.set(0,0,0)
 for(const {mark,position} of rig.stripes)mark.position.copy(position)
}

export function poseDanceArm(arm:T.Group,side:number,pose:ArmPose,weight:number){
 const rig=danceArms.get(arm)
 if(!rig)return
 const {upper,palm,palmPosition,palmScale}=rig
 const lower=rig.lower??=plush(arm,rig.fur,0,0,0,.105,.14,.103)
 const [ex,ey,ez,wx,wy,wz,roll]=pose
 const [x,y,z]=avatarFit.shoulder
 arm.position.lerp(arc.set(x*side,y,z),weight)
 elbow.set(ex*side,ey,ez).sub(arm.position)
 const upperLength=elbow.length()
 arm.quaternion.slerp(upperTarget.setFromUnitVectors(downArm,arc.copy(elbow).normalize()),weight)
 upper.position.lerp(arc.set(0,-upperLength*.52,0),weight)
 upper.scale.y=T.MathUtils.lerp(.253,upperLength*.55+.056,weight)
 for(const {mark,position} of rig.stripes){
  mark.position.copy(position).sub(rig.upperPosition)
  mark.position.y*=upper.scale.y/.253
  mark.position.add(upper.position)
 }
 inverseArm.copy(arm.quaternion).invert()
 elbow.applyQuaternion(inverseArm)
 wrist.set(wx*side,wy,wz).sub(arm.position).applyQuaternion(inverseArm)
 lower.visible=true
 lower.position.copy(elbow).lerp(wrist,.5)
 arc.subVectors(wrist,elbow)
 lower.scale.y=(arc.length()*.56+.025)*weight
 lower.quaternion.setFromUnitVectors(downArm,arc.normalize())
 palm.position.copy(palmPosition).lerp(wrist,weight)
 palm.scale.copy(palmScale).lerp(arc.set(.104,.146,.066),weight)
 palm.quaternion.slerp(inverseArm.multiply(palmTarget.setFromAxisAngle(verticalLeg,side*roll)),weight)
}
