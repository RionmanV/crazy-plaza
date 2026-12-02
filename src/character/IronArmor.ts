import * as T from 'three'

const shell=new T.MeshStandardMaterial({color:0xae232d,roughness:.31,metalness:.46})
const ridge=new T.MeshStandardMaterial({color:0xe7443e,roughness:.35,metalness:.44})
const gold=new T.MeshStandardMaterial({color:0xe3a847,roughness:.34,metalness:.55})
const joint=new T.MeshStandardMaterial({color:0x34212a,roughness:.75})
const light=new T.MeshBasicMaterial({color:0xcafcff})
const blue=new T.MeshBasicMaterial({color:0x53caff})
const jet=new T.MeshBasicMaterial({color:0xff9437,transparent:true,opacity:.57,depthWrite:false,blending:T.AdditiveBlending})
const jetCore=new T.MeshBasicMaterial({color:0xffe5ac,transparent:true,opacity:.9,depthWrite:false,blending:T.AdditiveBlending})
const spark=new T.MeshBasicMaterial({color:0xffbc61,transparent:true,opacity:.8,depthWrite:false,blending:T.AdditiveBlending})

function part(parent:T.Group,geometry:T.BufferGeometry,surface:T.Material,x:number,y:number,z:number){
 const mesh=new T.Mesh(geometry,surface)
 mesh.position.set(x,y,z);mesh.castShadow=surface!==light&&surface!==blue&&surface!==jet;parent.add(mesh)
 return mesh
}
function round(parent:T.Group,surface:T.Material,x:number,y:number,z:number,w:number,h:number,d:number){
 const mesh=part(parent,new T.SphereGeometry(1,24,16),surface,x,y,z)
 mesh.scale.set(w,h,d);return mesh
}
function plate(parent:T.Group,points:[number,number][],surface:T.Material,x:number,y:number,z:number,depth=.055){
 const shape=new T.Shape(points.map(([px,py])=>new T.Vector2(px,py)))
 return part(parent,new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelThickness:.015,bevelSize:.016,bevelSegments:2,steps:1}),surface,x,y,z)
}
export function ironHelmet(){
 const helmet=new T.Group()
 round(helmet,shell,0,-.33,-.012,.526,.461,.481)
 round(helmet,ridge,0,-.095,-.105,.35,.252,.347)
 plate(helmet,[[-.32,.23],[-.255,.327],[.255,.327],[.32,.23],[.315,-.08],[.201,-.275],[-.201,-.275],[-.315,-.08]],gold,0,-.355,.403,.064)
 plate(helmet,[[-.325,.148],[-.31,.234],[-.265,.294],[-.245,.16],[-.299,.047]],ridge,0,-.342,.469)
 plate(helmet,[[.325,.148],[.31,.234],[.265,.294],[.245,.16],[.299,.047]],ridge,0,-.342,.469)
 plate(helmet,[[-.194,-.148],[-.119,-.177],[.119,-.177],[.194,-.148],[.146,-.21],[-.146,-.21]],joint,0,-.388,.477,.015)
 for(const side of [-1,1]){
  plate(helmet,[[side*.05,.046],[side*.23,.066],[side*.207,.02],[side*.066,.008]],blue,0,-.355,.48,.019)
  plate(helmet,[[side*.065,.045],[side*.207,.061],[side*.196,.035],[side*.072,.022]],light,0,-.355,.507,.012)
  const ear=part(helmet,new T.CylinderGeometry(.135,.135,.062,24),gold,side*.479,-.271,-.025)
  ear.rotation.z=Math.PI/2
  const insert=part(helmet,new T.CylinderGeometry(.078,.078,.073,20),ridge,side*.514,-.271,-.025)
  insert.rotation.z=Math.PI/2
 }
 return helmet
}
export function ironSuit(){
 const top=new T.Group()
 round(top,joint,0,-.023,0,.461,.546,.463)
 round(top,shell,0,.025,.004,.484,.536,.496)
 plate(top,[[-.37,.153],[-.275,.318],[-.13,.31],[0,.235],[.13,.31],[.275,.318],[.37,.153],[.25,-.045],[-.25,-.045]],ridge,0,.035,.416,.064)
 plate(top,[[-.283,.048],[.283,.048],[.233,-.097],[-.233,-.097]],gold,0,-.19,.425,.057)
 plate(top,[[-.245,.061],[.245,.061],[.15,-.098],[-.15,-.098]],shell,0,-.326,.354,.048)
 const core=part(top,new T.CylinderGeometry(.125,.125,.049,6),joint,0,.165,.527);core.rotation.x=Math.PI/2
 const glow=part(top,new T.CylinderGeometry(.094,.094,.041,6),blue,0,.165,.552);glow.rotation.x=Math.PI/2
 const lens=part(top,new T.CylinderGeometry(.066,.066,.045,6),light,0,.165,.569);lens.rotation.x=Math.PI/2
 for(const side of [-1,1]){
  round(top,ridge,side*.272,.11,-.27,.149,.26,.229)
  for(const y of [.035,.12])part(top,new T.BoxGeometry(.069,.032,.025),light,side*.285,y,.489)
 }
 return top
}
function thruster(x:number,y:number,z:number,size:number){
 const flame=new T.Group();flame.name='iron-jet';flame.position.set(x,y,z);flame.visible=false
 flame.userData.size=size
 const plume=part(flame,new T.ConeGeometry(.13,.82,12),jet,0,-.39,0);plume.rotation.z=Math.PI
 const core=part(flame,new T.ConeGeometry(.081,.54,10),jetCore,0,-.24,0);core.rotation.z=Math.PI
 const hot=part(flame,new T.ConeGeometry(.037,.32,8),light,0,-.128,0);hot.rotation.z=Math.PI
 for(let i=0;i<6;i++){
  const angle=i*2.399
  const ember=part(flame,new T.OctahedronGeometry(.027,0),spark,Math.cos(angle)*.085,-.26-i*.092,Math.sin(angle)*.085)
  ember.name='iron-ember';ember.userData.phase=i*.173
 }
 return flame
}
export function ironSleeve(side:number){
 const arm=new T.Group()
 round(arm,gold,side*.064,-.126,.024,.185,.235,.205)
 round(arm,ridge,side*.071,.015,.012,.202,.145,.22)
 round(arm,shell,side*.076,-.235,.07,.185,.152,.193)
 round(arm,blue,side*.072,-.248,.241,.066,.043,.017)
 arm.add(thruster(side*.077,-.342,.102,.76))
 return arm
}
export function ironBoot(){
 const boot=new T.Group()
 round(boot,shell,0,-.002,.015,.169,.134,.229)
 round(boot,ridge,0,.035,.075,.153,.108,.158)
 round(boot,gold,0,.046,-.102,.148,.076,.066)
 boot.add(thruster(0,-.12,-.07,1))
 return boot
}
