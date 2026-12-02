import * as T from 'three'
import {characters,type Appearance} from '../../server/shared/characters.mjs'

const shape=new T.SphereGeometry(1,24,16)
const detailShape=new T.SphereGeometry(1,14,10)
const materials=new Map<number,T.MeshStandardMaterial>()
export function coatMaterial(color:number){
 let cached=materials.get(color)
 if(!cached){cached=new T.MeshStandardMaterial({color,roughness:.82});materials.set(color,cached)}
 return cached
}
function plush(parent:T.Object3D,color:number,x:number,y:number,z:number,width:number,height:number,depth:number){
 const size=Math.max(width,height,depth)
 const mesh=new T.Mesh(size<.24?detailShape:shape,coatMaterial(color))
 mesh.position.set(x,y,z);mesh.scale.set(width,height,depth)
 mesh.castShadow=size>=.13;mesh.receiveShadow=true;parent.add(mesh)
 return mesh
}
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

export type WearMounts={hat:T.Group;outfit:T.Group;sleeves:readonly [T.Group,T.Group];boots:readonly [T.Group,T.Group]}

export function buildAvatar(body:T.Group,face:T.Group,arms:readonly [T.Group,T.Group],look:Appearance,wear?:WearMounts){
 const {animal,color}=look
 const {fur,light,dark,scarf}=characters[animal].colors[color]
 const duck=animal==='duck', bear=animal==='bear', rabbit=animal==='rabbit'
 const canine=animal==='wolf'||animal==='fox'
 const {torso,head,faceOrigin,shoulder,feet:footFit}=avatarFit
 const footColor=duck?0xe69d52:dark
 const feet:T.Mesh[]=[]
 body.add(face,...arms)
 plush(body,fur,...torso.center,...torso.radii)
 plush(body,light,0,.65,.297,torso.radii[0]*.73,.37,.201)
 face.position.set(...faceOrigin)
 plush(face,fur,...head.center,...head.radii)

 if(duck){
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
  const eyeX=side*(bear?.247:duck?.19:.228)
  const eyeZ=duck?.352:.331
  plush(face,darkEye,eyeX,.159,eyeZ,.065,.088,.055)
  plush(face,0xfffdf3,eyeX-.014,.188,eyeZ+.044,.019,.023,.017)
  plush(face,rose,side*(bear?.335:.302),.018,duck?.354:.303,.075,.04,.031)
  if(animal==='cat'){
   for(const i of [-1,1])plush(face,dark,side*.376,-.003+i*.04,.278,.103,.012,.012).rotation.z=i*side*.16
  }
  feet.push(plush(body,footColor,side*footFit.x,.13,.14,...footFit.radii))
 }
 for(const [side,arm] of [[1,arms[0]],[-1,arms[1]]] as const){
  arm.position.set(side*shoulder[0],shoulder[1],shoulder[2])
  plush(arm,dark,side*.061,-.107,.02,.169,.253,.188)
  plush(arm,fur,side*.074,-.289,.068,.145,.141,.148)
 }
 plush(body,scarf,0,1.008,.007,torso.radii[0]*.815,.089,.333)
 plush(body,scarf,-.188,.932,.294,.11,.093,.078)
 plush(body,scarf,-.225,.853,.293,.073,.128,.052).rotation.z=-.44
 if(wear){
  // Hat follows the head, sleeves follow each shoulder, outfit follows the torso.
  wear.hat.position.set(...avatarFit.hat);face.add(wear.hat)
  wear.outfit.position.set(...torso.center);body.add(wear.outfit)
  arms.forEach((arm,i)=>arm.add(wear.sleeves[i]))
  wear.boots.forEach((boot,i)=>{boot.position.copy(feet[i].position);body.add(boot)})
 }
 return feet
}
