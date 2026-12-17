import * as T from 'three'
import {box,cylinder,oval} from '../core/shapes'
import type {FashionHatId,FashionTopId} from '../../server/shared/fashion.mjs'
import {waterDepth,waterSurface} from '../../server/shared/world.mjs'
import type {WearMounts} from './AvatarModel'

const cream=0xffefcb,navy=0x273557,gold=0xe7b952,mint=0x83d9c1
const berry=0xbc3557,leaf=0x56884e,plum=0x77578d,white=0xfffaf0
const shell=new T.SphereGeometry(1,24,15,0,Math.PI*2,.32,2.45)
const fog=new T.MeshPhysicalMaterial({color:0x95dcf8,transparent:true,opacity:.55,depthWrite:false,roughness:.24,clearcoat:1,side:T.DoubleSide})
const windowGlass=new T.MeshPhysicalMaterial({color:0x9be6f4,transparent:true,opacity:.27,depthWrite:false,roughness:.16})
const light=new T.MeshBasicMaterial({color:0xf4ff90,toneMapped:false})
const boltPaint=new T.MeshBasicMaterial({color:0xffdc63,toneMapped:false,side:T.DoubleSide})
const stitchPaint=new Map<number,T.Material>()
const silkBlue=0x365bad,silkViolet=0x814bb5,silkGold=0xffd379
const wizardSilk=new T.MeshPhysicalMaterial({vertexColors:true,roughness:.38,sheen:.92,sheenRoughness:.34,sheenColor:0xa9b9ff,clearcoat:.22,clearcoatRoughness:.4,side:T.DoubleSide})
const violetSilk=new T.MeshPhysicalMaterial({color:silkViolet,roughness:.43,sheen:.88,sheenRoughness:.42,sheenColor:0xe6bfff})
const goldThread=new T.MeshStandardMaterial({color:silkGold,emissive:0xb37a36,emissiveIntensity:.21,roughness:.48,metalness:.21,side:T.DoubleSide})
type Color=number|T.Material
type Point=[number,number,number]
const v=(p:Point)=>new T.Vector3(...p)

function painted(color:number){
 let paint=stitchPaint.get(color)
 if(!paint){paint=new T.MeshStandardMaterial({color,roughness:.85,side:T.DoubleSide});stitchPaint.set(color,paint)}
 return paint
}
function group(parent:T.Group,x=0,y=0,z=0){
 const child=new T.Group();child.position.set(x,y,z);parent.add(child);return child
}
function disk(parent:T.Group,color:Color,x:number,y:number,z:number,r:number,h:number,depth=1){
 const part=cylinder(parent,color,x,y,z,r,r,h,28);part.scale.z=depth;return part
}
function ring(parent:T.Group,color:number,x:number,y:number,z:number,r:number,thickness:number,depth=1){
 const part=new T.Mesh(new T.TorusGeometry(r,thickness,8,32).rotateX(-Math.PI/2),painted(color))
 part.position.set(x,y,z);part.scale.z=depth;parent.add(part);return part
}
function tube(parent:T.Group,points:Point[],radius:number,color:Color){
 const part=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(v)),Math.max(5,points.length*3),radius,5,false),typeof color==='number'?painted(color):color)
 parent.add(part);return part
}
function patch(parent:T.Group,points:[number,number][],color:Color,x=0,y=0,z=0){
 const part=new T.Mesh(new T.ShapeGeometry(new T.Shape(points.map(p=>new T.Vector2(...p)))),typeof color==='number'?painted(color):color)
 part.position.set(x,y,z);parent.add(part);return part
}
function star(parent:T.Group,x:number,y:number,z:number,size:number,color:Color){
 const points=Array.from({length:10},(_,i)=>{const angle=i*Math.PI/5,r=i%2?size*.43:size;return [r*Math.sin(angle),r*Math.cos(angle)] as [number,number]})
 return patch(parent,points,color,x,y,z)
}
function dyeSilk(geometry:T.BufferGeometry,weight:(x:number,y:number,z:number)=>number){
 const positions=geometry.getAttribute('position'),colors:number[]=[]
 const blue=new T.Color(silkBlue),violet=new T.Color(silkViolet),mixed=new T.Color()
 for(let i=0;i<positions.count;i++){
  mixed.copy(blue).lerp(violet,T.MathUtils.clamp(weight(positions.getX(i),positions.getY(i),positions.getZ(i)),0,1))
  colors.push(mixed.r,mixed.g,mixed.b)
 }
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
}
function mark<TPart extends T.Object3D>(part:TPart,motion:string,index=0){
 part.userData.fashion={motion,index,position:part.position.toArray(),rotation:part.rotation.toArray().slice(0,3),scale:part.scale.toArray()}
 return part
}
function hood(g:T.Group,paint:number,trim:number){
 oval(g,paint,0,-.085,-.125,.497,.355,.394)
 const arch=ring(g,trim,0,-.125,.115,.421,.053,.93);arch.rotation.x=Math.PI/2
 for(const side of [-1,1])oval(g,trim,side*.428,-.24,-.015,.072,.121,.20)
}
function petal(g:T.Group,x:number,y:number,z:number,tone:number){
 return oval(g,tone,x,y,z,.10,.035,.052)
}
function cloud(g:T.Group,color:number,scale=1){
 oval(g,color,-.12*scale,0,0,.15*scale,.08*scale,.09*scale)
 oval(g,color,0,.065*scale,0,.15*scale,.116*scale,.115*scale)
 oval(g,color,.13*scale,0,0,.14*scale,.087*scale,.09*scale)
}
function crescent(g:T.Group,x:number,y:number,z:number,size:number){
 const outline:[number,number][]=[]
 for(let i=0;i<=16;i++){const a=(-.62+i*1.24/16)*Math.PI;outline.push([Math.cos(a)*size,Math.sin(a)*size])}
 for(let i=16;i>=0;i--){const a=(-.62+i*1.24/16)*Math.PI;outline.push([Math.cos(a)*size*.58-.18*size,Math.sin(a)*size])}
 return patch(g,outline,gold,x,y,z)
}
function cap(g:T.Group,crown:number,brim:number){
 oval(g,crown,0,.015,-.015,.47,.235,.428)
 disk(g,crown,0,-.094,0,.451,.075,.91)
 oval(g,brim,0,-.119,.323,.44,.051,.26)
 tube(g,[[0,-.015,.414],[0,.145,.32],[0,.245,-.005],[0,.153,-.315]],.008,brim)
 oval(g,brim,0,.246,0,.039,.021,.037)
}
function waterDrops(g:T.Group,kind:'drip'|'bubble',radius:number){
 for(let i=0;i<6;i++){
  const angle=i*Math.PI/3+.3
  const drop=oval(g,windowGlass,Math.cos(angle)*radius,.04,Math.sin(angle)*radius,.028,.045,.03)
  drop.visible=false;mark(drop,kind,i)
 }
}

const hatModels={
 frogHood(g){
  hood(g,0xa1ce5c,0x759f49)
  for(const side of [-1,1]){
   const eye=mark(group(g,side*.25,.30,.085),'wobble',side)
   oval(eye,0x95bf55,0,0,0,.137,.14,.128)
   oval(eye,cream,0,.012,.092,.083,.088,.045)
   oval(eye,0x27343a,side*.012,.018,.128,.036,.056,.021)
  }
 },
 jellyHat(g){
  oval(g,fog,0,.075,0,.55,.31,.48)
  ring(g,0x91c5e5,0,-.041,0,.486,.034,.88)
  for(let i=0;i<8;i++){
   const a=i*Math.PI/4,jelly=mark(group(g,Math.cos(a)*.49,-.04,Math.sin(a)*.43),'tentacle',i)
   tube(jelly,[[0,0,0],[.04,-.11,.018],[-.032,-.25,.045],[.035,-.38,.02]],.022,i%2?0x8cb5e4:0xbd9de5)
  }
 },
 dandelionHat(g){
  oval(g,0xdcc987,0,-.068,0,.43,.09,.37)
  oval(g,white,0,.12,0,.32,.245,.268)
  for(let i=0;i<24;i++){
   const a=i*2.39996,y=(i+.5)/24,r=Math.sqrt(1-y*y)
   const seed=mark(group(g,Math.cos(a)*r*.321,.05+y*.315,Math.sin(a)*r*.27),'seed',i)
   oval(seed,i%3?white:0xf6dfae,0,0,0,.07,.06,.055)
   tube(seed,[[0,0,0],[Math.cos(a)*.063,.09,Math.sin(a)*.063]],.007,cream)
  }
 },
 berryBeret(g){
  const tilt=group(g,-.045,.015,0);tilt.rotation.z=.18
  disk(tilt,0x84323d,0,-.075,0,.442,.06,.87)
  oval(tilt,berry,0,.034,0,.51,.186,.412)
  for(let i=0;i<14;i++){
   const a=i*2.39996,r=.32*Math.sqrt((i+2)/16)
   oval(tilt,cream,Math.cos(a)*r,.188+r*-.15,Math.sin(a)*r,.014,.011,.03).rotation.y=a
  }
  for(let i=0;i<5;i++)petal(tilt,0,.218,0,leaf).rotation.y=i*1.256
  cylinder(tilt,leaf,.02,.25,0,.026,.034,.087,7).rotation.z=-.3
 },
 mushroomHat(g){
  oval(g,cream,0,-.027,0,.56,.104,.473)
  oval(g,0xc44749,0,.076,0,.545,.283,.464)
  ring(g,0xf2d7a6,0,-.023,0,.52,.026,.86)
  for(const [x,y,z,r] of [[-.27,.259,.17,.083],[.2,.29,.16,.068],[.35,.195,-.16,.086],[-.16,.291,-.21,.063],[.037,.342,0,.058],[-.42,.13,-.13,.053],[.052,.237,.322,.071]])
   oval(g,white,x,y,z,r,.022,r*.86)
  waterDrops(g,'drip',.49)
 },
 moonPin(g){
  const pin=group(g,-.365,-.052,.246);pin.rotation.y=-.45;pin.rotation.z=-.18
  box(pin,0x73533a,0,-.05,-.016,.28,.034,.025)
  crescent(pin,-.025,.052,.026,.139)
  star(pin,.148,.075,.032,.064,cream);star(pin,.10,-.072,.03,.032,gold)
 },
 cloudCrown(g){
  const orbit=mark(group(g,0,.22,0),'orbit')
  for(let i=0;i<3;i++){
   const a=i*Math.PI*2/3
   const puff=group(orbit,Math.cos(a)*.45,0,Math.sin(a)*.398)
   puff.rotation.y=-a;cloud(puff,i===1?0xf1daff:0xe7f2ff,.88)
   const bolt=mark(patch(puff,[[-.019,.035],[.048,.035],[.013,-.026],[.060,-.026],[-.026,-.148],[-.009,-.057],[-.061,-.057]],boltPaint,0,-.003,.10),'bolt',i)
   bolt.visible=false
  }
 },
 tangerineBeanie(g){
  oval(g,0xe88a39,0,.004,-.025,.463,.255,.395)
  ring(g,0xd87434,0,-.133,0,.435,.047,.88)
  for(let i=0;i<20;i++){
   const a=i*Math.PI/10
   tube(g,[[Math.cos(a)*.419,-.139,Math.sin(a)*.366],[Math.cos(a)*.461,-.064,Math.sin(a)*.395],[Math.cos(a)*.430,.081,Math.sin(a)*.369]],.007,0xf4ac55)
  }
  cylinder(g,0x8a612b,0,.239,-.035,.037,.051,.10,8)
  const crown=mark(group(g,0,.283,-.035),'leaf');petal(crown,.095,0,.007,leaf).scale.x=.128
 },
 starWitchHat(g){
  const tilt=group(g,0,.033,-.01);tilt.rotation.z=-.13
  disk(tilt,0x38336b,0,-.069,0,.626,.082,.87)
  ring(tilt,0x8078b5,0,-.078,0,.566,.026,.87)
  for(let i=0;i<9;i++){
   const a=i*Math.PI*2/9
   star(tilt,Math.cos(a)*.49,-.115,Math.sin(a)*.419,.031,cream).rotation.x=Math.PI/2
  }
  const profile=[[.365,-.04],[.326,.13],[.251,.29],[.159,.45],[.075,.58],[0,.65]]
  const cone=new T.Mesh(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),24),painted(navy));cone.rotation.z=-.19;tilt.add(cone)
  ring(tilt,plum,0,.073,0,.34,.049,.97)
  crescent(tilt,.02,.13,.333,.096)
  for(const [x,y,z] of [[-.16,.27,.21],[.14,.32,.19],[.11,.46,.12],[-.08,.40,.18]])star(tilt,x,y,z,.034,gold)
 },
 wizardHat(g){
  const hat=group(g,0,.006,0);hat.rotation.z=-.105
  const brim=disk(hat,violetSilk,0,-.051,0,.618,.081,.89)
  brim.rotation.x=.065
  ring(hat,silkGold,0,-.044,0,.601,.013,.89).rotation.x=.065
  const profile=[[.397,-.03],[.382,.085],[.336,.174],[.280,.297],[.198,.417],[.107,.566],[.053,.686],[0,.755]]
  const cone=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),32)
  cone.translate(0,.005,0)
  const vertices=cone.getAttribute('position')
  for(let i=0;i<vertices.count;i++){
   const y=vertices.getY(i),a=Math.atan2(vertices.getX(i),vertices.getZ(i))
   const crease=1+.023*Math.cos(a*6)
   vertices.setXYZ(i,vertices.getX(i)*crease+.21*y*y,y,vertices.getZ(i)*crease)
  }
  cone.computeVertexNormals()
  dyeSilk(cone,(x,y,z)=>.20+.68*y+.28*Math.cos(Math.atan2(x,z)*2+.4))
  const crown=new T.Mesh(cone,wizardSilk);crown.castShadow=true;hat.add(crown)
  ring(hat,0x322348,.001,.067,0,.379,.044)
  ring(hat,silkGold,.001,.106,0,.373,.010)
  ring(hat,silkGold,.001,.032,0,.391,.010)
  oval(hat,0x524091,.01,.079,.414,.106,.089,.035)
  star(hat,.01,.080,.451,.085,goldThread)
  for(const [a,y,r,size] of [[-.63,.239,.312,.047],[.67,.347,.261,.050],[2.25,.213,.329,.044],[-2.08,.372,.241,.049],[3.03,.477,.173,.052],[-.28,.504,.157,.040],[1.45,.556,.123,.027]]){
   const pin=group(hat,Math.sin(a)*r+.21*y*y,y,Math.cos(a)*r)
   pin.rotation.y=a;star(pin,0,0,.008,size,goldThread).rotation.x=-.46
  }
 },
 aviatorHat(g){
  hood(g,0x815639,0x5d3d33)
  for(const side of [-1,1]){
   oval(g,cream,side*.425,-.236,.001,.099,.197,.170)
   oval(g,0x825942,side*.458,-.228,-.052,.088,.173,.136)
   const lens=group(g,side*.186,.021,.293);lens.rotation.y=side*.2
   oval(lens,gold,0,0,0,.143,.12,.043)
   oval(lens,0x375967,0,0,.032,.104,.080,.027)
   oval(lens,0xc5def2,-.033,.028,.051,.031,.018,.006)
  }
  box(g,gold,0,.03,.322,.11,.032,.035)
 },
 catToastHat(g){
  oval(g,0x9f552f,0,.02,-.015,.454,.157,.34)
  oval(g,0xe7a562,0,.077,.01,.403,.122,.303)
  for(const side of [-1,1]){
   const ear=group(g,side*.272,.151,.051)
   patch(ear,[[-.13,-.044],[.109,-.077],[.03,.199]],0xbe713c,0,0,.119)
   patch(ear,[[-.074,-.030],[.073,-.035],[.021,.127]],0xf3c582,0,0,.122)
  }
  for(let i=0;i<5;i++)oval(g,0xc7884e,(i-2)*.071,.19,Math.sin(i*2)*.09,.017,.009,.011)
 },
 mongkhon(g){
  const red=0xbd2925
  ring(g,red,0,-.154,0,.46,.051,.9)
  for(const y of [-.19,-.118])ring(g,0xffc456,0,y,0,.46,.014,.91)
  for(const side of [-1,1]){
   tube(g,[[0,-.15,-.41],[side*.09,-.09,-.53],[side*.15,-.22,-.57],[side*.2,-.41,-.52]],.033,red)
   oval(g,0xffc456,side*.2,-.42,-.52,.049,.065,.048)
  }
  oval(g,0xffc456,0,-.15,.45,.087,.072,.039)
 },
 fireflyBand(g){
  ring(g,0x305647,0,-.16,0,.448,.036,.87)
  for(const side of [-1,1]){
   const bug=group(g,side*.235,-.098,.273)
   oval(bug,0x344c3c,0,0,0,.048,.038,.075)
   for(const wing of [-1,1])oval(bug,0xbcd4ae,wing*.041,.015,-.006,.035,.010,.045)
   const glimmer=mark(oval(bug,light,0,0,.054,.041,.037,.037),'night',side);glimmer.visible=false
  }
 },
 diveHelmet(g){
  const helmet=group(g,0,-.333,.035)
  oval(helmet,windowGlass,0,0,0,.518,.476,.497).castShadow=false
  disk(helmet,0x83592f,0,-.395,0,.408,.135,.88)
  ring(helmet,gold,0,-.339,0,.435,.042,.90)
  const port=ring(helmet,0xc59150,0,-.019,.384,.363,.062,.90);port.rotation.x=Math.PI/2
  for(let i=0;i<9;i++){const a=i*Math.PI*2/9;oval(helmet,gold,Math.cos(a)*.37,Math.sin(a)*.32-.019,.42,.025,.024,.026)}
  for(const x of [-.46,.46])oval(helmet,0xa2723e,x,-.14,-.062,.09,.135,.147)
  waterDrops(g,'bubble',.42)
 },
 pinwheelCap(g){
  cap(g,0x588a9c,0xe9aa67)
  cylinder(g,gold,0,.344,-.035,.019,.026,.217,8)
  const wheel=mark(group(g,0,.481,-.012),'pinwheel')
  for(const [i,color] of [0xe99b71,0x70d4c7,0xffdb72,0xe68ca6].entries()){
   const blade=patch(wheel,[[0,0],[.178,.026],[.086,.158],[-.028,.102]],color)
   blade.rotation.z=i*Math.PI/2
  }
  oval(wheel,gold,0,0,.009,.036,.036,.018)
 }
} satisfies Record<FashionHatId,(g:T.Group)=>void>

export function fashionHat(id:FashionHatId){
 const hat=new T.Group();hatModels[id](hat);return hat
}

type Garment={body:T.Group;sleeves:[T.Group,T.Group]}
const field=0x677852,denim=0x425785
const oilcloth=new T.MeshPhysicalMaterial({color:0xe9bb50,roughness:.39,clearcoat:.63})
const galaxy=new T.MeshPhysicalMaterial({color:0x394770,roughness:.4,clearcoat:.43,iridescence:.66,iridescenceIOR:1.4,iridescenceThicknessRange:[200,370]})
const neoprene=new T.MeshPhysicalMaterial({color:0x68c6af,roughness:.47,clearcoat:.28})
const pearl=new T.MeshPhysicalMaterial({color:0xe3e4df,metalness:.19,roughness:.29,iridescence:.47})
function torso(g:T.Group,color:Color,width=.486,height=.553,depth=.495){
 const body=new T.Mesh(shell,typeof color==='number'?painted(color):color)
 body.scale.set(width,height,depth);body.castShadow=true;g.add(body);return body
}
function sleeves(set:Garment,color:Color,cuff:Color=color){
 for(const [i,sleeve] of set.sleeves.entries()){
  oval(sleeve,color,i?-.027:.027,-.115,.01,.147,.21,.164)
  disk(sleeve,cuff,0,-.245,.01,.137,.083,.95)
 }
}
function zipper(g:T.Group,cloth:number,metal=0xd4c6ad){
 const trail:Point[]=[[0,-.465,.26],[0,-.28,.448],[0,-.055,.503],[0,.15,.491],[0,.34,.402]]
 tube(g,trail,.017,cloth)
 tube(g,trail.map(([x,y,z])=>[x,y,z+.013] as Point),.006,metal)
 box(g,metal,0,.232,.482,.034,.071,.022)
}
function collar(g:T.Group,color:number,thickness=.042){
 const band=ring(g,color,0,.375,.009,.337,thickness,.92);band.rotation.x=.13
}
function hem(g:T.Group,color:number){
 ring(g,color,0,-.394,0,.362,.043,.91)
}
function pocket(g:T.Group,x:number,y:number,z:number,color:Color){
 const pouch=box(g,color,x,y,z,.145,.175,.067)
 pouch.rotation.y=Math.sign(x)*.38
 return pouch
}
function furryBand(g:T.Group,color:number,y:number,r:number,s=.067){
 for(let i=0;i<16;i++){
  const a=i*Math.PI/8
  oval(g,color,r*Math.cos(a),y+.009*Math.sin(i*2.6),r*.89*Math.sin(a),s,.061,s)
 }
}
function cloak(g:T.Group,hoodColor:number,lining:number,length:number,tailored?:{point:(t:number,a:number)=>Point;outer:T.Material;inner:T.Material}){
 const mantle=mark(group(g,0,.382,0),'cape')
 // One continuous cloth surface and a contrasting lining on the inside.
 const positions:number[]=[],index:number[]=[]
 for(let row=0;row<=4;row++){
  const t=row/4
  for(let col=0;col<=20;col++){
   const a=-1.34+2.68*col/20,r=.325+.36*t
   positions.push(...(tailored?.point(t,a)??[Math.sin(a)*r,-length*t,-Math.cos(a)*(r+.055)-.035*Math.sin(t*Math.PI)]))
   if(row&&col){const i=row*21+col;index.push(i-22,i,i-1,i-22,i-21,i)}
  }
 }
 const cloth=new T.BufferGeometry()
 cloth.setAttribute('position',new T.Float32BufferAttribute(positions,3));cloth.setIndex(index);cloth.computeVertexNormals()
 const exterior=new T.MeshStandardMaterial({color:hoodColor,side:T.FrontSide,roughness:.83})
 const interior=new T.MeshStandardMaterial({color:lining,side:T.BackSide,roughness:.89})
 if(tailored)dyeSilk(cloth,(x,y,z)=>.19-y*.51+.16*Math.sin(x*14)+.09*Math.cos(z*6))
 const outer=new T.Mesh(cloth,tailored?.outer??exterior);outer.castShadow=true
 mantle.add(outer,new T.Mesh(cloth,tailored?.inner??interior))
 collar(g,hoodColor,.062);oval(g,gold,0,.333,.414,.047,.042,.024)
 return mantle
}
const capeSilk=wizardSilk.clone();capeSilk.side=T.FrontSide
const capeLining=violetSilk.clone();capeLining.side=T.BackSide
function wizardCapePoint(t:number,a:number):Point{
 const width=.345+.37*t,fold=Math.cos(a*8)*(.017+.041*t)
 return [Math.sin(a)*width,-1.02*t+.065*t**4*Math.sin(a*4),-Math.cos(a)*(width+.083+fold)-.085*Math.sin(t*Math.PI)]
}
function chestBadge(g:T.Group,color:number,x:number,y:number,z:number,reverse=false){
 const crest=group(g,x,y,z);if(reverse)crest.rotation.y=Math.PI
 patch(crest,[[-.088,.055],[0,.094],[.088,.055],[.069,-.049],[0,-.085],[-.069,-.049]],color)
 return crest
}

// 옷의 단면을 아래에서 위로 회전시켜 봉제선과 충전재의 굴곡을 만든다.
function knit(g:T.Group,color:Color,profile:[number,number][],depth=1){
 const geometry=new T.LatheGeometry(profile.map(([radius,y])=>new T.Vector2(radius,y)),40)
 const part=new T.Mesh(geometry,typeof color==='number'?painted(color):color)
 part.scale.z=depth;part.castShadow=true;g.add(part)
 return part
}
function jacketArms(set:Garment,paint:Color,cuff:number,puffy=false){
 for(const [i,arm] of set.sleeves.entries()){
  const sleeve=group(arm,i?-.056:.056,0,.024)
  sleeve.rotation.z=i?-.12:.12
  knit(sleeve,paint,[[.128,-.27],[.184,-.23],[.201,-.17],[puffy?.181:.2,-.104],
   [.206,-.052],[.203,.024],[.174,.106],[.108,.154],[0,.164]],1.08)
  knit(sleeve,cuff,[[.127,-.28],[.165,-.273],[.181,-.219],[.158,-.204]],1.1)
 }
}
const down=new T.MeshStandardMaterial({color:0x375988,roughness:.42})
const midnight=0x1c3154
const topModels={
 padding(set){
  const g=set.body
  const profile:[number,number][]=[[.24,-.441],[.35,-.413],[.414,-.374],[.465,-.302],[.444,-.232],
   [.521,-.186],[.548,-.101],[.511,-.023],[.542,.028],[.533,.114],[.476,.188],
   [.493,.242],[.451,.325],[.334,.397],[.27,.396]]
  knit(g,down,profile,1.02)
  jacketArms(set,down,midnight,true)
  ring(g,midnight,0,-.399,0,.361,.034)
  ring(g,midnight,0,.34,0,.381,.076)
  ring(g,0x779bc5,0,.386,0,.385,.021)
  const seam=profile.slice(1,-2).map(([r,y]):Point=>[0,y,r*1.02+.013])
  tube(g,seam,.026,midnight)
  tube(g,seam.map(([x,y,z]):Point=>[x,y,z+.021]),.01,0xe3edfd)
  box(g,0xffae48,0,.207,.545,.044,.106,.027).rotation.z=-.15
  for(const s of [-1,1]){
   const slit:Point[]=[[s*.32,-.073,.452],[s*.255,-.159,.484],[s*.178,-.239,.445]]
   tube(g,slit,.023,midnight)
   tube(g,slit.map(([x,y,z]):Point=>[x,y,z+.018]),.008,0x97b5d1)
  }
  const badge=group(g,-.221,.104,.501);badge.rotation.y=-.42
  oval(badge,midnight,0,0,0,.092,.077,.018)
  patch(badge,[[-.066,-.027],[-.017,.044],[.014,.006],[.038,.03],[.073,-.027]],white,0,0,.021)
  oval(badge,0xffae48,.041,.043,.021,.014,.014,.006)
 },

 starCape({body:g}){
  torso(g,navy)
  const cape=cloak(g,0x282c55,0x755397,.93)
  const coords=[[-.24,-.27,-.42],[-.08,-.47,-.53],[.12,-.42,-.52],[.26,-.62,-.57],[.11,-.77,-.66]] as Point[]
  const threads=coords.map(([x,y,z])=>[x,y,z-.027] as Point)
  tube(cape,threads,.008,0xbfb0df)
  for(const [x,y,z] of threads)star(cape,x,y,z,.034,cream).rotation.y=Math.PI
  for(const [x,y,z] of coords)star(cape,x,y,z+.072,.025,gold)
 },
 wizardCloak({body:g}){
  const cape=cloak(g,0x34459b,silkViolet,1.02,{point:wizardCapePoint,outer:capeSilk,inner:capeLining})
  for(const angle of [-1.34,1.34])tube(cape,Array.from({length:9},(_,i)=>wizardCapePoint(i/8,angle)),.012,goldThread)
  tube(cape,Array.from({length:21},(_,i)=>wizardCapePoint(1,-1.34+i*2.68/20)),.012,goldThread)
  for(const [t,a,size] of [[.27,-.53,.062],[.28,.49,.061],[.46,-.91,.041],[.47,.02,.102],[.44,.90,.044],[.66,-.45,.057],[.66,.45,.057],[.84,-.83,.043],[.84,.02,.057],[.84,.82,.042]]){
   const [x,y,z]=wizardCapePoint(t,a),seam=group(cape,x+.036*Math.sin(a),y,z-.036*Math.cos(a))
   seam.rotation.y=Math.PI-a;star(seam,0,0,0,size,goldThread)
  }
  for(const side of [-1,1]){
   const lapel=oval(g,violetSilk,side*.263,.316,.288,.194,.064,.195)
   lapel.rotation.y=side*-.28;lapel.rotation.z=side*.25
  }
  tube(g,[[-.23,.335,.407],[-.125,.251,.451],[0,.234,.479],[.125,.251,.451],[.23,.335,.407]],.019,goldThread)
  oval(g,violetSilk,0,.292,.478,.071,.077,.026)
  star(g,0,.294,.507,.057,goldThread)
 },
 dobok(set){
  const g=set.body,black=0x202636
  torso(g,white);sleeves(set,white,black);hem(g,white)
  for(const s of [-1,1]){
   tube(g,[[s*.27,.35,.43],[s*.19,.21,.475],[s*.08,.07,.51],[-s*.08,-.09,.51]],.049,black)
   tube(g,[[0,-.117,.52],[s*.12,-.18,.536],[s*.18,-.3,.49]],.042,black)
  }
  ring(g,black,0,-.11,0,.511,.06,.98)
  oval(g,black,0,-.12,.545,.108,.079,.054)
  oval(g,0xb6312b,.28,.116,.426,.067,.068,.04)
 },
 trailVest({body:g}){
  torso(g,field,.48,.539,.492);collar(g,0x4d5037)
  zipper(g,0x334135)
  for(const side of [-1,1]){
   const flap=pocket(g,side*.23,-.135,.454,0xa07b53)
   box(g,0xbf9969,side*.228,-.049,.478,.142,.053,.04).rotation.y=flap.rotation.y
   oval(g,gold,side*.23,-.083,.518,.017,.016,.01)
  }
  box(g,0xe7d5ae,-.23,.047,.47,.123,.135,.031).rotation.z=.18
  tube(g,[[-.28,.068,.489],[-.22,.08,.491],[-.18,.034,.492]],.007,0x73917c)
  oval(g,gold,.14,.167,.498,.047,.047,.022);oval(g,0x284e50,.14,.167,.518,.034,.034,.006)
  patch(g,[[0,.022],[.011,-.014],[-.009,-.009]],cream,.14,.167,.526)
 },
 berryCardigan(set){
  const g=set.body,pink=0xf08da6,milk=0xfff3de,rose=0xc65476
  knit(g,pink,[[.23,-.446],[.38,-.4],[.46,-.295],[.524,-.156],[.523,-.106],[.508,.035],[.482,.194],[.41,.33],[.26,.417]])
  jacketArms(set,milk,pink)
  ring(g,rose,0,-.397,0,.36,.037)
  ring(g,milk,0,-.373,0,.397,.014)
  ring(g,milk,0,.337,0,.37,.062)
  for(const s of [-1,1]){
   const collar=oval(g,milk,s*.15,.244,.402,.18,.107,.072)
   collar.rotation.set(-.35,s*.34,s*.35)
   const pocket=group(g,s*.247,-.173,.438)
   pocket.rotation.set(.32,s*.51,0)
   oval(pocket,rose,0,0,0,.114,.102,.026)
   oval(pocket,0xffb6c1,0,.008,.01,.104,.096,.026)
   tube(pocket,[[-.104,.046,.029],[0,.031,.04],[.104,.046,.029]],.016,milk)
  }
  tube(g,[[0,-.397,.386],[0,-.25,.484],[0,-.095,.52],[0,.096,.51],[0,.304,.438]],.036,milk)
  for(const [y,z] of [[.116,.546],[-.066,.566],[-.246,.531]]){
   const button=group(g,0,y,z)
   oval(button,0xd63552,0,0,0,.058,.062,.034)
   for(const s of [-1,1]){
    oval(button,leaf,s*.022,.05,.018,.034,.014,.018).rotation.z=s*.42
    oval(button,milk,s*.019,-.008,.033,.006,.01,.004)
   }
  }
  for(const s of [-1,1])oval(g,rose,s*.092,.251,-.456,.102,.07,.047).rotation.z=s*.25
  oval(g,milk,0,.251,-.488,.043,.044,.028)
 },
 stadiumJacket(set){
  const g=set.body;torso(g,0x78374c);sleeves(set,cream,0x743447);hem(g,0x63263c);collar(g,0x63263c)
  zipper(g,0x531f31,cream)
  for(const sleeve of set.sleeves)ring(sleeve,cream,0,-.248,0,.139,.013,.95)
  const logo=chestBadge(g,cream,-.157,.134,.492)
  oval(logo,0x9d5060,0,.005,.006,.046,.047,.006)
  for(const x of [-.024,.024])tube(logo,[[x-.013,.031,.017],[x,-.006,.019],[x+.008,-.028,.018]],.005,cream)
  for(const x of [-.23,.23])tube(g,[[x-.05,-.14,.443],[x+.049,-.223,.443]],.014,cream)
 },
 fireflyPoncho({body:g}){
  const evergreen=0x17544d,sage=0x76ba87
  torso(g,evergreen)
  const point=(a:number,t:number,offset=0):Point=>{
   const radius=.345+.292*Math.pow(t,.65)+.024*Math.cos(8*a)*t+offset
   const shoulder=.255*Math.pow(Math.sin(Math.PI*t),.55)*(1.25-t)*Math.sin(a)**4
   return [Math.sin(a)*(radius*(1+.23*t)+shoulder),.386-.66*t-.135*Math.cos(a*2)*t+.028*Math.cos(8*a)*t,Math.cos(a)*radius]
  }
  // 어깨에서 밑단으로 갈수록 넓어지는 여덟 겹의 주름.
  const surface=new T.BufferGeometry(),positions:number[]=[],indices:number[]=[],colors:number[]=[]
  for(let j=0;j<=12;j++)for(let i=0;i<=64;i++){
   const a=i*Math.PI/32,t=j/12,k=j*65+i
   positions.push(...point(a,t))
   colors.push(...new T.Color(0x38876a).lerp(new T.Color(0x0c3a40),t).toArray())
   if(j&&i)indices.push(k-66,k-65,k,k-66,k,k-1)
  }
  surface.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  surface.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  surface.setIndex(indices);surface.computeVertexNormals()
  const cape=new T.Mesh(surface,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.68}))
  cape.castShadow=true;g.add(cape)
  for(const t of [.93,1])tube(g,Array.from({length:65},(_,i)=>point(i*Math.PI/32,t,.004)),t===1?.018:.008,t===1?sage:gold)
  ring(g,evergreen,0,.339,0,.385,.068)
  oval(g,0x286c53,0,.265,-.371,.389,.224,.236)
  ring(g,sage,0,.366,0,.419,.017)
  for(const s of [-1,1])oval(g,sage,s*.093,.252,.466,.116,.047,.031).rotation.z=s*.52
  oval(g,gold,0,.218,.508,.064,.064,.032)
  for(let i=0;i<14;i++){
   const a=i*Math.PI/7,t=.52+(i%2)*.21+.05*Math.sin(i*3)
   const insect=group(g,...point(a,t,.019))
   insect.rotation.order='YXZ';insect.rotation.y=a;insect.rotation.x=-.37
   for(const s of [-1,1])oval(insect,0xa1dbae,s*.03,.029,0,.017,.036,.009).rotation.z=-s*.68
   oval(insect,0xfad75d,0,0,0,.027,.031,.019)
   const glow=mark(oval(insect,light,0,0,.009,.034,.038,.021),'twinkle',i)
   glow.visible=false
  }
 },
 yellowRaincoat(set){
  const g=set.body;torso(g,oilcloth,.503,.557,.509);sleeves(set,oilcloth,0xc49e48)
  collar(g,0xefca5e,.073);hem(g,0xd8b84f);zipper(g,0xaf8734)
  for(const side of [-1,1]){
   pocket(g,side*.24,-.189,.421,windowGlass)
   const strip=box(g,0xffe4a0,side*.245,-.101,.464,.139,.024,.036);strip.rotation.y=side*.38
  }
  for(const [y,z] of [[.23,.473],[.09,.503],[-.064,.521],[-.235,.465]])oval(g,0xffe8ac,.074,y,z,.023,.021,.012)
  waterDrops(g,'drip',.43)
 },
 galaxyPuffer(set){
  const g=set.body;torso(g,galaxy,.526,.555,.53);sleeves(set,galaxy,navy);hem(g,navy);collar(g,0x44517d,.065)
  for(const [y,r] of [[-.25,.461],[-.09,.51],[.095,.51],[.262,.447]])ring(g,0x485883,0,y,0,r,.027,.98)
  zipper(g,navy,0xc2b5dc)
  for(const [i,sleeve] of set.sleeves.entries())ring(sleeve,i?0x68618d:0x4e6697,0,-.104,0,.15,.013,.91)
  for(const [x,y,z] of [[-.18,.23,.442],[.19,-.118,.51],[-.26,-.12,.439],[.11,.043,.54]])star(g,x,y,z,.022,cream)
 },
 cloudVest({body:g}){
  const sky=0x74b6df,fleece=0xfff9ea
  knit(g,fleece,[[.26,-.44],[.406,-.374],[.48,-.266],[.532,-.13],[.535,.059],[.492,.23],[.419,.334],[.28,.4]])
  ring(g,sky,0,-.386,0,.389,.046);ring(g,sky,0,.353,0,.373,.069)
  furryBand(g,fleece,.315,.409,.092)
  for(let i=0;i<18;i++){
   const a=i*Math.PI/9
   oval(g,fleece,.418*Math.sin(a),-.32,.418*Math.cos(a),.093,.093,.093)
  }
  tube(g,[[0,-.373,.429],[0,-.2,.537],[0,0,.551],[0,.192,.521],[0,.32,.451]],.031,sky)
  for(const [y,z] of [[.164,.558],[-.046,.576],[-.245,.531]])cloud(group(g,0,y,z),0x5e9bce,.45)
  const back=group(g,0,.135,-.537)
  for(const [i,c] of [0xef978b,0xfac877,0x7ec6bc].entries()){
   const r=.219-i*.054
   tube(back,Array.from({length:13},(_,j):Point=>[r*Math.cos(j*Math.PI/12),r*Math.sin(j*Math.PI/12)-.028,.004]),.028,c)
  }
  for(const s of [-1,1])cloud(group(back,s*.19,-.052,.012),sky,.48)
 },
 pilotJacket(set){
  const g=set.body;torso(g,0x714732,.495,.554,.504);sleeves(set,0x815239,0x55383a);hem(g,0x593c37);zipper(g,0x503132)
  furryBand(g,cream,.357,.354,.078);furryBand(g,0xe5ccae,.305,.393,.061)
  for(const x of [-.25,.25])pocket(g,x,-.188,.438,0x8f5f41)
  const patchBack=chestBadge(g,0xbda17b,0,.08,-.504,true);patchBack.scale.setScalar(1.65)
  patch(patchBack,[[-.073,-.035],[-.018,.049],[.011,.007],[.032,.036],[.072,-.035]],0x5f6459,0,0,.006)
  patch(patchBack,[[-.038,.018],[-.018,.049],[.005,.017],[-.017,.026]],white,0,0,.012)
 },
 greenhouseApron({body:g}){
  torso(g,0x8ca1a0,.483,.544,.487)
  patch(g,[[-.21,.31],[.21,.31],[.245,-.363],[-.245,-.363]],0x53867f,0,0,.482)
  for(const x of [-.17,.17])tube(g,[[x,.307,.494],[x,.444,.225],[x,.433,-.168],[x*.65,.24,-.424]],.027,0x4f8278)
  box(g,0x6b9e90,0,-.139,.513,.34,.215,.055)
  box(g,cream,-.085,-.018,.538,.097,.112,.022).rotation.z=-.21
  oval(g,leaf,-.081,-.016,.557,.019,.033,.007)
  for(const x of [.058,.11])oval(g,0xd28d75,x,-.014,.556,.036,.028,.014)
  tube(g,[[.056,-.014,.546],[.086,.02,.546],[.122,.106,.536]],.012,0x84999a)
 },
 auroraHanbok(set){
  const g=set.body,paint=new T.MeshPhysicalMaterial({color:0xffffff,roughness:.57,vertexColors:true,clearcoat:.26})
  const top=torso(g,paint,.509,.55,.52)
  top.geometry=shell.clone()
  const pos=top.geometry.getAttribute('position'),colors=[]
  const low=new T.Color(0x9e6dba),high=new T.Color(0x75cfc1)
  for(let i=0;i<pos.count;i++){const c=low.clone().lerp(high,(pos.getY(i)+1)/2);colors.push(c.r,c.g,c.b)}
  top.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  sleeves(set,0xa8cbc7,cream);hem(g,plum)
  tube(g,[[-.27,.322,.38],[-.18,.22,.464],[-.038,.118,.532],[.19,-.038,.495]],.032,cream)
  tube(g,[[.27,.327,.38],[.13,.197,.494],[-.012,.115,.531]],.030,0xe1d5eb)
  const ribbon=mark(group(g,.126,.003,.514),'ribbon')
  oval(ribbon,0xc16fa7,0,.012,.01,.065,.034,.022)
  patch(ribbon,[[-.033,0],[.02,-.044],[.066,-.191],[.021,-.179]],0xd697c0)
  patch(ribbon,[[.039,.005],[.051,-.027],[.163,-.121],[.107,-.139]],0xaa69a0)
 },
 pearlWetsuit(set){
  const g=set.body;torso(g,neoprene);sleeves(set,neoprene,pearl);collar(g,0x439888)
  for(const side of [-1,1]){
   tube(g,[[side*.27,.345,.315],[side*.32,.15,.415],[side*.235,-.071,.487],[side*.255,-.304,.374]],.025,pearl)
   tube(g,[[side*.32,.327,.29],[side*.363,.125,.356],[side*.288,-.07,.441]],.008,0x488d99)
  }
  zipper(g,0x3b8177,0xe4f3ec)
  const pull=ring(g,cream,0,.186,.505,.036,.008);pull.rotation.x=Math.PI/2
 },
 sunsetWindbreaker(set){
  const g=set.body;torso(g,0xdd90a9,.492,.552,.50);sleeves(set,0xf4ae8a,plum);collar(g,0xa86e9e);hem(g,plum)
  patch(g,[[-.331,-.04],[0,-.192],[.331,-.04],[.288,-.294],[0,-.399],[-.288,-.294]],0x996da5,0,0,.42)
  tube(g,[[-.366,.048,.312],[-.24,.014,.451],[0,-.09,.513],[.24,.014,.451],[.366,.048,.312]],.019,0xf5ae82)
  zipper(g,0x994d79,0xf5d8bd)
  const sun=chestBadge(g,0x654973,0,.056,-.505,true);sun.scale.setScalar(1.76)
  oval(sun,0xffba7b,0,.023,.009,.055,.042,.008)
  for(const y of [-.01,-.033,-.052])box(sun,0xe59a98,0,y,.023,.108,.008,.006)
 }
} satisfies Record<FashionTopId|'padding',(set:Garment)=>void>

export function fashionTop(id:FashionTopId|'padding'){
 const set:Garment={body:new T.Group(),sleeves:[new T.Group(),new T.Group()]}
 topModels[id](set);return set
}

type Motion={motion:string;index:number;position:Point;rotation:Point;scale:Point}
type DressedPart={node:T.Object3D;rest:Motion}
const animation=new WeakMap<WearMounts,{parts:DressedPart[];time:number;wind:number;water:boolean;dampness:number}>()
const sample=new T.Vector3()
let night=0
export function setFashionNight(value:number){night=value}
export function bindFashionMotion(wear:WearMounts){
 const parts:DressedPart[]=[]
 for(const root of [wear.hat,wear.outfit])root.traverse(node=>{
  if(node.userData.fashion)parts.push({node,rest:node.userData.fashion as Motion})
 })
 if(parts.length)animation.set(wear,{parts,time:0,wind:0,dampness:0,
  water:parts.some(({rest})=>['tentacle','drip','bubble'].includes(rest.motion))})
 else animation.delete(wear)
}
export function animateFashion(wear:WearMounts,dt:number,speed:number,jump=0,angry=false,yawSpeed=0,falling=0){
 const state=animation.get(wear)
 if(!state)return
 let wet=false
 if(state.water){
  wear.hat.getWorldPosition(sample)
  wet=waterDepth(sample.x,sample.z)>.14&&sample.y<waterSurface(sample.x,sample.z)+1.1
  state.dampness=wet?1:Math.max(0,state.dampness-dt*.62)
 }
 state.time+=dt;state.wind+=dt*(2+speed*1.1)
 const time=state.time
 for(const {node,rest} of state.parts){
  const {motion,index,position,rotation,scale}=rest,phase=(time*1.6+index*.173)%1
  switch(motion){
   case 'wobble': node.rotation.z=rotation[2]+Math.sin(time*(5+speed*.3)+index)*(.041+Math.min(.23,(speed+Math.abs(yawSpeed))*.012));break
   case 'tentacle':
    node.rotation.x=rotation[0]+(wet?Math.PI*.77:0)+Math.sin(time*4+index)*.23
    node.rotation.z=rotation[2]+Math.cos(time*4+index)*.15
    break
   case 'seed': {
    const lift=Math.max(0,jump*.46,Math.min(.65,falling*.067))
    node.position.set(position[0]*(1+lift*phase*2.4),position[1]+lift*(.65-phase*.5),position[2]*(1+lift*phase*2.4))
    break
   }
   case 'drip': case 'bubble':
    node.visible=motion==='bubble'?wet:state.dampness>phase
    node.position.y=position[1]+(motion==='drip'?-1:1)*phase*.49
    node.scale.set(...scale).multiplyScalar(.48+.48*Math.sin(phase*Math.PI))
    break
   case 'orbit': node.rotation.y=time*.53;break
   case 'bolt': node.visible=angry&&phase<.33;break
   case 'leaf': node.rotation.z=rotation[2]+Math.sin(time*10)*(.08+jump*.7+speed*.025);break
   case 'night': case 'twinkle':
    node.visible=night>.33
    node.scale.set(...scale).multiplyScalar(.69+.3*night+Math.sin(time*(motion==='twinkle'?4+speed*.4:2)+index)*.22)
    break
   case 'pinwheel': node.rotation.z=state.wind;break
   case 'cape': node.rotation.x=rotation[0]+Math.min(.37,speed*.034)+Math.sin(time*(3+speed*.4))*.066;break
   case 'ribbon': node.rotation.z=rotation[2]+Math.sin(time*(5+speed*.33))*(.10+speed*.024);break
  }
 }
}
