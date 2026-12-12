import {ironHelmet,ironSuit,ironSleeve,ironBoot} from './IronArmor'
import {jetHelmetModel,jetSuitModel,jetSleeveModel,jetBootModel} from './JetArmor'
import * as T from 'three'
import {normalizeApparel,type Apparel} from '../../server/shared/apparel.mjs'
import type {WearMounts} from './AvatarModel'
import {fashion,type FashionHatId,type FashionTopId} from '../../server/shared/fashion.mjs'
import {fashionHat,fashionTop,bindFashionMotion} from './FashionModels'

const material=(color:number,roughness=.8,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness})
const straw=material(0xe5bd71),weave=material(0xf1d38f),darkWeave=material(0xba8e4c),band=material(0x9c3a2e)
const leather=material(0x412a23,.69),edges=material(0x6b4532,.76),lining=material(0x323c3c)
const thread=material(0xbc9062),brass=material(0xe3ad54,.38,.6)
const woodRim=new T.TorusGeometry(1,.011,7,56).rotateX(-Math.PI/2)

export function createWearMounts():WearMounts{
 return {hat:new T.Group(),outfit:new T.Group(),face:new T.Group(),neck:new T.Group(),sleeves:[new T.Group(),new T.Group()],boots:[new T.Group(),new T.Group()],torsoDetails:[],scarfParts:[]}
}
function mesh(parent:T.Group,shape:T.BufferGeometry,coat:T.Material,x=0,y=0,z=0){
 const part=new T.Mesh(shape,coat)
 part.position.set(x,y,z);part.castShadow=true;part.receiveShadow=true;parent.add(part)
 return part
}
function strawHat(){
 const hat=new T.Group()
 const curved=(profile:[number,number][],coat:T.Material)=>{
  const part=mesh(hat,new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),56),coat)
  part.scale.z=.88
 }
 // Rolled brim and hollow crown with openings for tall ears.
 curved([[.34,-.06],[.49,-.06],[.62,-.075],[.66,-.054],[.65,-.025],[.57,-.018],[.36,-.022]],straw)
 curved([[.36,-.025],[.36,.13],[.33,.21],[.27,.245]],straw)
 const cap=new T.Shape()
 cap.absellipse(0,0,.271,.24,0,Math.PI*2,false,0)
 for(const side of [-1,1]){
  const slot=new T.Path()
  slot.absellipse(side*.151,.044,.09,.069,0,Math.PI*2,true,0)
  cap.holes.push(slot)
 }
 mesh(hat,new T.ShapeGeometry(cap,28).rotateX(-Math.PI/2),straw,0,.245,0)
 curved([[.365,-.017],[.369,.078]],band)
 for(let i=0;i<7;i++){
  const r=.39+i*.039
  mesh(hat,woodRim,i%3===0?darkWeave:weave,0,-.018-i*.003,0).scale.set(r,1,r*.88)
 }
 for(const y of [.097,.129,.159,.186,.209,.232]){
  const r=.362-Math.max(0,y-.12)*.71
  mesh(hat,woodRim,weave,0,y,0).scale.set(r,1,r*.88)
 }
 return hat
}
function chest(){
 const coat=new T.Group()
 mesh(coat,new T.SphereGeometry(1,32,20,0,Math.PI*2,.56,2.24),leather).scale.set(.484,.552,.493)
 const front=(x:number,y:number)=>.497*Math.sqrt(Math.max(.04,1-(x/.484)**2-(y/.555)**2))
 const panel=(points:[number,number][],paint:T.Material,offset:number)=>{
  const outline=points.map(([x,y])=>new T.Vector2(x,y))
  const vertices:number[]=[]
  // Subdivide the wide triangles so the lapel follows the curved coat.
  const project=(a:T.Vector2,b:T.Vector2,c:T.Vector2,depth:number)=>{
   if(depth===0){
    for(const p of [a,b,c])vertices.push(p.x,p.y,front(p.x,p.y)+offset)
    return
   }
   const ab=a.clone().lerp(b,.5),bc=b.clone().lerp(c,.5),ca=c.clone().lerp(a,.5)
   project(a,ab,ca,depth-1);project(ab,b,bc,depth-1)
   project(ca,bc,c,depth-1);project(ab,bc,ca,depth-1)
  }
  for(const [a,b,c] of T.ShapeUtils.triangulateShape(outline,[]))project(outline[a],outline[b],outline[c],3)
  const geo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.computeVertexNormals()
  mesh(coat,geo,paint)
 }
 const seam=(points:[number,number][],paint:T.Material,size=.009)=>{
  const curve=new T.CatmullRomCurve3(points.map(([x,y])=>new T.Vector3(x,y,front(x,y)+.018)))
  mesh(coat,new T.TubeGeometry(curve,12,size,5,false),paint)
 }
 panel([[-.13,.416],[.13,.416],[.022,-.13],[-.022,-.13]],lining,.012)
 for(const side of [-1,1]){
  panel([[side*.155,.44],[side*.265,.31],[side*.19,.16],[side*.22,.11],[0,-.135],[side*.07,.248]],edges,.023)
  seam([[side*.155,.43],[side*.248,.32],[side*.21,.25]],thread,.006)
  seam([[side*.11,-.16],[side*.21,-.13],[side*.31,-.095]],brass,.008)
  mesh(coat,new T.SphereGeometry(.018,10,7),brass,side*.11,-.16,front(side*.11,-.16)+.018)
 }
 seam([[0,-.49],[0,-.37],[0,-.22],[0,-.105]],brass,.01)
 seam([[-.30,-.39],[-.2,-.46],[0,-.49],[.2,-.46],[.30,-.39]],edges,.018)
 return coat
}
function sleeve(side:number){
 const sleeve=new T.Group()
 mesh(sleeve,new T.SphereGeometry(1,20,14),leather,side*.061,-.108,.021).scale.set(.183,.263,.204)
 mesh(sleeve,new T.CylinderGeometry(.137,.125,.041,18),edges,side*.075,-.276,.04).scale.z=1.17
 mesh(sleeve,new T.SphereGeometry(.018,10,7),brass,side*.145,-.271,.146)
 return sleeve
}

// 선글라스 / 땡글이 안경: just the frames — two lenses on a bridge, no arms — sitting close to the face
// right over the eyes (face mount at eye height). Each lens turns a little to follow the round head.
const blackFrame=material(0x1c1c22,.35,.4),darkLens=new T.MeshStandardMaterial({color:0x1a2230,roughness:.08,metalness:.7})
const roundFrame=material(0x2a2224,.45,.1),clearLens=new T.MeshStandardMaterial({color:0xdff4ff,roughness:.05,metalness:.1,transparent:true,opacity:.28,depthWrite:false})
function glasses(round:boolean){
 const g=new T.Group(),frame=round?roundFrame:blackFrame,z=.398,x=.2
 for(const side of [-1,1]){
  const lens=new T.Group();lens.position.set(side*x,0,z);lens.rotation.y=side*.26;g.add(lens)
  if(round){
   // 땡글이 안경: big, thick, perfectly round frames, one round each eye.
   mesh(lens,new T.TorusGeometry(.158,.024,10,36),frame,0,-.005,.01)
   mesh(lens,new T.CircleGeometry(.158,32),clearLens,0,-.005,.004)
  }else{
   // Wide, slightly drooping lenses.
   const shape=new T.Shape()
   shape.moveTo(-.115,.06);shape.lineTo(.115,.06);shape.quadraticCurveTo(.13,-.03,.07,-.075);shape.quadraticCurveTo(0,-.1,-.08,-.07);shape.quadraticCurveTo(-.135,-.03,-.115,.06)
   const solid=new T.ExtrudeGeometry(shape,{depth:.02,bevelEnabled:true,bevelSize:.012,bevelThickness:.008,bevelSegments:2,curveSegments:10})
   mesh(lens,solid,darkLens,0,0,-.012).scale.set(side*1.2,1.05,1)
   mesh(lens,new T.BoxGeometry(.3,.026,.03),frame,0,.069,.006)
  }
 }
 mesh(g,new T.TorusGeometry(round?.034:.04,round?.016:.011,6,12,Math.PI),frame,0,round?.005:.04,z+.02)
 return g
}
// AI 안경: a wraparound visor like a scouter — one curved, see-through emerald lens with a thin
// dark rim, a faint HUD reticle, and a little sensor pod on the left temple.
const visorLens=new T.MeshStandardMaterial({color:0x2fe0a8,emissive:0x0a5a44,emissiveIntensity:.35,roughness:.05,metalness:.3,transparent:true,opacity:.5,depthWrite:false,side:T.DoubleSide})
const visorRim=new T.MeshStandardMaterial({color:0x22313a,roughness:.35,metalness:.5,side:T.DoubleSide}),visorPod=material(0x3b4c57,.4,.45)
const visorGlow=new T.MeshBasicMaterial({color:0x8dffd4,toneMapped:false,transparent:true,opacity:.85})
function aiGlassesModel(){
 const g=new T.Group(),r=.43,span=1.9
 mesh(g,new T.CylinderGeometry(r,r*.97,.15,28,1,true,-span/2,span),visorLens,0,-.005,0)
 mesh(g,new T.CylinderGeometry(r+.006,r+.006,.022,28,1,true,-span/2-.03,span+.06),visorRim,0,.077,0)
 // HUD reticle on the right eye: a small ring and a tick.
 const ring=mesh(g,new T.TorusGeometry(.035,.005,6,20),visorGlow,.16,.01,r-.012);ring.rotation.y=.36
 mesh(g,new T.BoxGeometry(.05,.006,.004),visorGlow,.17,-.04,r-.018).rotation.y=.36
 // Sensor pod on the left end of the visor (no arms: the visor just sits on the face), with a glowing eye.
 const end=-span/2,pod=new T.Group();pod.position.set(Math.sin(end)*(r+.01),.01,Math.cos(end)*(r+.01));pod.rotation.y=end;g.add(pod)
 mesh(pod,new T.BoxGeometry(.05,.11,.08),visorPod,0,0,0)
 mesh(pod,new T.SphereGeometry(.018,10,8),visorGlow,-.02,.025,.03)
 return g
}
// 목도리: a thick knitted wrap round the neck with two tails hanging down the front.
const wool=material(0xc23b3b,.95),woolDark=material(0x8f2a2c,.95),woolLight=material(0xf0e2c8,.95)
function scarfModel(){
 const g=new T.Group()
 const wrap=mesh(g,new T.TorusGeometry(.33,.085,12,32),wool,0,.01,0);wrap.rotation.x=Math.PI/2;wrap.scale.set(1.13,1,.98)
 const roll=mesh(g,new T.TorusGeometry(.32,.06,10,32),woolDark,0,.085,0);roll.rotation.x=Math.PI/2;roll.scale.set(1.1,1,.96)
 // Two tails, one longer, with cream stripes and a fringe.
 for(const [x,length,tilt] of [[-.13,.42,.12],[.04,.32,-.06]] as const){
  const tail=new T.Group();tail.position.set(x,-.03,.36);tail.rotation.set(-.18,0,tilt);g.add(tail)
  mesh(tail,new T.BoxGeometry(.15,length,.06),wool,0,-length/2,0)
  for(const y of [.3,.6])mesh(tail,new T.BoxGeometry(.152,.03,.062),woolLight,0,-length*y,0)
  for(let i=0;i<4;i++)mesh(tail,new T.BoxGeometry(.016,.05,.016),woolDark,-.05+i*.033,-length-.022,0)
 }
 mesh(g,new T.SphereGeometry(.075,12,9),woolDark,-.07,-.02,.37).scale.set(1.2,.85,.7)
 return g
}
// 패딩: a slim, light down jacket — close to the body, thin stitched quilt lines, a soft sheen, a
// low stand-up collar and a front zip.
const shell=new T.MeshStandardMaterial({color:0x2f4b70,roughness:.38,metalness:.08})
const stitch=material(0x1f344f,.6),zip=material(0xd9dde3,.3,.8)
const bodyW=.5,bodyH=.565,bodyD=.505
function paddingModel(){
 const g=new T.Group()
 mesh(g,new T.SphereGeometry(1,40,24,0,Math.PI*2,.5,2.3),shell).scale.set(bodyW,bodyH,bodyD)
 // Quilt lines: thin rings lying on the shell at each height.
 for(let y=-.42;y<=.43;y+=.105){
  const around=Math.sqrt(Math.max(0,1-(y/bodyH)**2))
  const ring=mesh(g,new T.TorusGeometry(bodyW*around+.004,.008,5,48),stitch,0,y,0)
  ring.rotation.x=Math.PI/2;ring.scale.y=bodyD/bodyW
 }
 const collar=mesh(g,new T.CylinderGeometry(.27,.32,.09,32,1,true),shell,0,.43,0);collar.scale.z=.97
 ;(collar.material as T.Material).side=T.DoubleSide
 mesh(g,new T.TorusGeometry(.27,.008,5,32),stitch,0,.475,0).rotation.x=Math.PI/2
 mesh(g,new T.BoxGeometry(.016,.6,.012),zip,0,.06,.5).rotation.x=-.08
 mesh(g,new T.BoxGeometry(.03,.05,.018),zip,0,.32,.49)
 return g
}
function paddingSleeve(side:number){
 const s=new T.Group()
 mesh(s,new T.SphereGeometry(1,24,16),shell,side*.061,-.11,.021).scale.set(.192,.268,.205)
 for(const y of [-.03,-.11,-.19]){
  const around=Math.sqrt(Math.max(0,1-((y+.11)/.268)**2))
  const ring=mesh(s,new T.TorusGeometry(.192*around+.003,.006,5,24),stitch,side*.061,y,.021);ring.rotation.x=Math.PI/2;ring.scale.y=.205/.192
 }
 mesh(s,new T.CylinderGeometry(.115,.11,.04,18),stitch,side*.07,-.27,.035).scale.z=1.12
 return s
}
// 산타 모자 / 산타 복장: velvet red with fluffy white fur trim.
const santaRed=new T.MeshStandardMaterial({color:0xc8202c,roughness:.62})
const santaFur=new T.MeshStandardMaterial({color:0xfbf8f2,roughness:1})
const santaBelt=material(0x1d1a1c,.45,.1),santaGold=material(0xf2c24e,.3,.75)
// Fluffy fur: a ring of soft lumps instead of a smooth tube.
function furRing(parent:T.Group,radius:number,tube:number,y:number,depth=1,lumps=22,fur:T.Material=santaFur){
 const ring=new T.Group();ring.position.y=y;ring.scale.z=depth;parent.add(ring)
 mesh(ring,new T.TorusGeometry(radius,tube*.82,10,40),fur).rotation.x=Math.PI/2
 const lump=new T.SphereGeometry(tube,10,8)
 for(let i=0;i<lumps;i++){const a=i/lumps*Math.PI*2;mesh(ring,lump,fur,Math.cos(a)*radius,Math.sin(i*2.3)*tube*.18,Math.sin(a)*radius).scale.set(1,.9,1)}
 return ring
}
function santaHatModel(){
 const g=new T.Group()
 // The cone: wide at the head, its top flopping over to the side and back.
 const profile=[[.37,-.06],[.33,.08],[.27,.22],[.2,.35],[.13,.47],[.07,.57],[.02,.64],[0,.65]].map(([r,y])=>new T.Vector2(r,y))
 const cone=new T.LatheGeometry(profile,40),p=cone.attributes.position
 for(let i=0;i<p.count;i++){
  const y=p.getY(i),t=Math.max(0,y/.65)
  p.setX(i,p.getX(i)+.42*t*t*t);p.setY(i,y-.2*t*t*t*t);p.setZ(i,p.getZ(i)*.92-.14*t*t)
 }
 cone.computeVertexNormals()
 mesh(g,cone,santaRed)
 // Fur band round the head, and the pompom on the drooping tip.
 furRing(g,.385,.075,-.07,.9)
 const tip=new T.Vector3(.42,.45,-.14)
 mesh(g,new T.SphereGeometry(.1,14,10),santaFur,tip.x+.03,tip.y-.03,tip.z)
 return g
}
function santaSuitModel(){
 const g=new T.Group()
 mesh(g,new T.SphereGeometry(1,40,24,0,Math.PI*2,.5,2.3),santaRed).scale.set(bodyW+.01,bodyH,bodyD+.01)
 // White fur down the front, a fluffy hem and collar, and a black belt with a gold buckle.
 const front=mesh(g,new T.BoxGeometry(.12,.62,.06),santaFur,0,.05,.48);front.rotation.x=-.1
 for(const y of [.24,.06]) mesh(g,new T.SphereGeometry(.026,10,8),santaBelt,0,y,.525)
 furRing(g,.43,.07,-.37,bodyD/bodyW,26)
 furRing(g,.27,.06,.43,.97,18)
 const belt=mesh(g,new T.TorusGeometry(.505,.035,8,48),santaBelt,0,-.12,0);belt.rotation.x=Math.PI/2;belt.scale.y=bodyD/bodyW
 mesh(g,new T.BoxGeometry(.15,.11,.03),santaGold,0,-.12,.535)
 mesh(g,new T.BoxGeometry(.09,.055,.034),santaBelt,0,-.12,.537)
 return g
}
function santaSleeve(side:number){
 const s=new T.Group()
 mesh(s,new T.SphereGeometry(1,24,16),santaRed,side*.061,-.11,.021).scale.set(.192,.268,.205)
 const cuff=furRing(s,.105,.045,-.265,1.1,12);cuff.position.x=side*.07;cuff.position.z=.035
 return s
}
// 모피 코트: a long, warm brown coat in soft fur — a huge cream fur collar, fur cuffs and hem,
// a fur trim down the front and gold toggles.
const mink=new T.MeshStandardMaterial({color:0x8a5a3c,roughness:1}),minkDark=new T.MeshStandardMaterial({color:0x6a4128,roughness:1})
const cream=new T.MeshStandardMaterial({color:0xf3e6cf,roughness:1})
function furCoatModel(){
 const g=new T.Group()
 mesh(g,new T.SphereGeometry(1,40,24,0,Math.PI*2,.5,2.45),mink).scale.set(bodyW+.03,bodyH+.04,bodyD+.03)
 // Soft tufts all over so it reads as fur, not cloth.
 const tuft=new T.SphereGeometry(.05,8,6)
 for(let i=0;i<46;i++){
  const a=i*2.399,y=-.5+((i*.618)%1)*.9,around=Math.sqrt(Math.max(.05,1-(y/(bodyH+.04))**2))
  mesh(g,tuft,i%3?mink:minkDark,Math.sin(a)*(bodyW+.03)*around,y,Math.cos(a)*(bodyD+.03)*around).scale.set(1,1.4,.6)
 }
 furRing(g,.34,.13,.4,.97,20,cream)
 furRing(g,.5,.08,-.5,bodyD/bodyW,28,cream)
 const trim=mesh(g,new T.BoxGeometry(.1,.82,.08),cream,0,-.04,.53);trim.rotation.x=-.06
 for(const y of [.22,.04,-.14])mesh(g,new T.CapsuleGeometry(.018,.06,4,8),santaGold,.075,y,.555).rotation.z=Math.PI/2
 return g
}
function furCoatSleeve(side:number){
 const s=new T.Group()
 mesh(s,new T.SphereGeometry(1,24,16),mink,side*.061,-.11,.021).scale.set(.2,.275,.212)
 const cuff=furRing(s,.11,.055,-.265,1.1,12,cream);cuff.position.x=side*.07;cuff.position.z=.035
 return s
}
// 헤드셋: a gaming headset — a padded band over the head, big ear cups with glowing rings and a
// mic boom curling round to the mouth. The hat mount sits on top of the head (head centre .402 below).
const headsetBody=material(0x2b2d36,.45,.3),headsetPad=material(0x3a3f4c,.9),headsetGlow=new T.MeshBasicMaterial({color:0x41e0ff,toneMapped:false})
function headsetModel(){
 const g=new T.Group(),cy=-.402
 const band=mesh(g,new T.TorusGeometry(.5,.035,10,40,Math.PI),headsetBody,0,cy,-.04);band.scale.y=.86
 mesh(g,new T.TorusGeometry(.48,.045,8,28,Math.PI*.5),headsetPad,0,cy,-.04).rotation.z=Math.PI*.25
 for(const side of [-1,1]){
  const cup=new T.Group();cup.position.set(side*.47,cy-.02,-.02);cup.rotation.z=Math.PI/2;g.add(cup)
  mesh(cup,new T.CylinderGeometry(.16,.17,.11,24),headsetBody,0,side*.02,0)
  mesh(cup,new T.TorusGeometry(.13,.03,8,24),headsetPad,0,-side*.05,0).rotation.x=Math.PI/2
  mesh(cup,new T.TorusGeometry(.11,.014,6,24),headsetGlow,0,side*.08,0).rotation.x=Math.PI/2
  mesh(cup,new T.BoxGeometry(.05,.03,.18),headsetBody,0,side*.02,0).position.y=side*.03
 }
 const boom=new T.CatmullRomCurve3([new T.Vector3(-.5,cy-.06,.06),new T.Vector3(-.47,cy-.2,.22),new T.Vector3(-.33,cy-.27,.36),new T.Vector3(-.17,cy-.29,.42)])
 mesh(g,new T.TubeGeometry(boom,16,.018,6,false),headsetBody)
 mesh(g,new T.SphereGeometry(.04,12,9),headsetPad,-.15,cy-.29,.43)
 return g
}
let fur:{coat:T.Group;sleeves:[T.Group,T.Group];headset:T.Group}|undefined
let santa:{hat:T.Group;suit:T.Group;sleeves:[T.Group,T.Group]}|undefined
let extras:{sunglasses:T.Group;round:T.Group;smart:T.Group;scarf:T.Group;padding:T.Group;sleeves:[T.Group,T.Group]}|undefined
let models:{hat:T.Group;top:T.Group;sleeves:[T.Group,T.Group]}|undefined
let iron:{helmet:T.Group;suit:T.Group;sleeves:[T.Group,T.Group];boot:T.Group}|undefined
let jet:{helmet:T.Group;suit:T.Group;sleeves:[T.Group,T.Group];boot:T.Group}|undefined
const collectionHats=new Map<FashionHatId,T.Group>()
const collectionTops=new Map<FashionTopId,ReturnType<typeof fashionTop>>()
export function setWearMeshes(wear:WearMounts,clothing:Apparel|undefined){
 const chosen=normalizeApparel(clothing)
 wear.hat.clear();wear.outfit.clear();wear.face.clear();wear.neck.clear();wear.sleeves.forEach(mount=>mount.clear());wear.boots.forEach(mount=>mount.clear())
 const collectionTop=chosen.top&&Object.hasOwn(fashion,chosen.top)?chosen.top as FashionTopId:null
 wear.torsoDetails.forEach(detail=>{detail.visible=!collectionTop&&chosen.top!=='leather'&&chosen.top!=='jetSuit'&&chosen.top!=='padding'&&chosen.top!=='santaSuit'&&chosen.top!=='furCoat'})
 if(chosen.hat&&Object.hasOwn(fashion,chosen.hat)){
  const id=chosen.hat as FashionHatId
  let model=collectionHats.get(id)
  if(!model){model=fashionHat(id);collectionHats.set(id,model)}
  wear.hat.add(model.clone())
 }
 if(collectionTop){
  let model=collectionTops.get(collectionTop)
  if(!model){model=fashionTop(collectionTop);collectionTops.set(collectionTop,model)}
  wear.outfit.add(model.body.clone())
  wear.sleeves.forEach((mount,i)=>mount.add(model!.sleeves[i].clone()))
 }
 bindFashionMotion(wear)
 if(chosen.neck)wear.scarfParts.forEach(part=>{part.visible=false})
 if(chosen.face||chosen.neck||chosen.top==='padding'){
  extras??={sunglasses:glasses(false),round:glasses(true),smart:aiGlassesModel(),scarf:scarfModel(),padding:paddingModel(),sleeves:[paddingSleeve(1),paddingSleeve(-1)]}
  if(chosen.face)wear.face.add((chosen.face==='sunglasses'?extras.sunglasses:chosen.face==='aiGlasses'?extras.smart:extras.round).clone())
  if(chosen.neck==='scarf')wear.neck.add(extras.scarf.clone())
  if(chosen.top==='padding'){
   wear.outfit.add(extras.padding.clone())
   wear.sleeves.forEach((mount,i)=>mount.add(extras!.sleeves[i].clone()))
  }
 }
 wear.hat.parent?.children.forEach(part=>{if(part!==wear.hat)part.visible=chosen.hat!=='ironHelmet'&&chosen.hat!=='jetHelmet'})
 if(chosen.hat==='santaHat'||chosen.top==='santaSuit'){
  santa??={hat:santaHatModel(),suit:santaSuitModel(),sleeves:[santaSleeve(1),santaSleeve(-1)]}
  if(chosen.hat==='santaHat')wear.hat.add(santa.hat.clone())
  if(chosen.top==='santaSuit'){wear.outfit.add(santa.suit.clone());wear.sleeves.forEach((mount,i)=>mount.add(santa!.sleeves[i].clone()))}
 }
 if(chosen.hat==='headset'||chosen.top==='furCoat'){
  fur??={coat:furCoatModel(),sleeves:[furCoatSleeve(1),furCoatSleeve(-1)],headset:headsetModel()}
  if(chosen.hat==='headset')wear.hat.add(fur.headset.clone())
  if(chosen.top==='furCoat'){wear.outfit.add(fur.coat.clone());wear.sleeves.forEach((mount,i)=>mount.add(fur!.sleeves[i].clone()))}
 }
 if(!chosen.hat&&!chosen.top)return
 if(chosen.top==='padding'&&!chosen.hat)return
 if(chosen.hat==='straw'||chosen.top==='leather')models??={hat:strawHat(),top:chest(),sleeves:[sleeve(1),sleeve(-1)]}
 if(chosen.hat==='straw')wear.hat.add(models!.hat.clone())
 if(chosen.hat==='ironHelmet'||chosen.top==='ironSuit'){
  iron??={helmet:ironHelmet(),suit:ironSuit(),sleeves:[ironSleeve(1),ironSleeve(-1)],boot:ironBoot()}
  if(chosen.hat==='ironHelmet')wear.hat.add(iron.helmet.clone())
  if(chosen.top==='ironSuit'){
   wear.outfit.add(iron.suit.clone());wear.sleeves.forEach((mount,i)=>mount.add(iron!.sleeves[i].clone()))
   wear.boots.forEach(mount=>mount.add(iron!.boot.clone()))
  }
 }
 if(chosen.top==='leather'){
  wear.outfit.add(models!.top.clone())
  for(const [i,mount] of wear.sleeves.entries())mount.add(models!.sleeves[i].clone())
 }
 if(chosen.hat==='jetHelmet'||chosen.top==='jetSuit'){
  jet??={helmet:jetHelmetModel(),suit:jetSuitModel(),sleeves:[jetSleeveModel(1),jetSleeveModel(-1)],boot:jetBootModel()}
  if(chosen.hat==='jetHelmet')wear.hat.add(jet.helmet.clone())
  if(chosen.top==='jetSuit'){
   wear.outfit.add(jet.suit.clone());wear.sleeves.forEach((mount,i)=>mount.add(jet!.sleeves[i].clone()))
   wear.boots.forEach(mount=>mount.add(jet!.boot.clone()))
  }
 }
}
