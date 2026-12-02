import {ironHelmet,ironSuit,ironSleeve,ironBoot} from './IronArmor'
import * as T from 'three'
import {normalizeApparel,type Apparel} from '../../server/shared/apparel.mjs'
import type {WearMounts} from './AvatarModel'

const material=(color:number,roughness=.8,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness})
const straw=material(0xe5bd71),weave=material(0xf1d38f),darkWeave=material(0xba8e4c),band=material(0x9c3a2e)
const leather=material(0x412a23,.69),edges=material(0x6b4532,.76),lining=material(0x323c3c)
const thread=material(0xbc9062),brass=material(0xe3ad54,.38,.6)
const woodRim=new T.TorusGeometry(1,.011,7,56).rotateX(-Math.PI/2)

export function createWearMounts():WearMounts{
 return {hat:new T.Group(),outfit:new T.Group(),sleeves:[new T.Group(),new T.Group()],boots:[new T.Group(),new T.Group()]}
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
  const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
  const geo=new T.ShapeGeometry(shape),pos=geo.attributes.position
  for(let i=0;i<pos.count;i++)pos.setZ(i,front(pos.getX(i),pos.getY(i))+offset)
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
 mesh(sleeve,new T.SphereGeometry(1,20,14),leather,side*.061,-.108,.021).scale.set(.183,.247,.2)
 mesh(sleeve,new T.CylinderGeometry(.137,.125,.041,18),edges,side*.075,-.276,.04).scale.z=1.17
 mesh(sleeve,new T.SphereGeometry(.018,10,7),brass,side*.145,-.271,.146)
 return sleeve
}

let models:{hat:T.Group;top:T.Group;sleeves:[T.Group,T.Group]}|undefined
let iron:{helmet:T.Group;suit:T.Group;sleeves:[T.Group,T.Group];boot:T.Group}|undefined
export function setWearMeshes(wear:WearMounts,clothing:Apparel|undefined){
 const chosen=normalizeApparel(clothing)
 wear.hat.clear();wear.outfit.clear();wear.sleeves.forEach(mount=>mount.clear());wear.boots.forEach(mount=>mount.clear())
 wear.hat.parent?.children.forEach(part=>{if(part!==wear.hat)part.visible=chosen.hat!=='ironHelmet'})
 if(!chosen.hat&&!chosen.top)return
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
}
