import {buildBuilding} from './Ghost'
import * as T from 'three'
import {box,cylinder,mesh,blob} from '../core/shapes'
import {camps,tents,treeHouses} from '../../server/shared/terrain.mjs'

const wood=0x875033,bark=0x583827,trim=0xeabb79,rope=0xf2d49a
const light=new T.MeshStandardMaterial({color:0xffe5a3,emissive:0xff9b34,emissiveIntensity:1.6})
function lantern(g:T.Object3D,x:number,y:number,z:number){
 cylinder(g,light,x,y,z,.125,.15,.31,8)
 for(const s of [-1,1]){
  cylinder(g,0x343933,x,y+s*.18,z,.18,.18,.07,8)
  box(g,0x343933,x+s*.135,y,z,.027,.39,.036)
 }
 cylinder(g,0x475343,x,y+.27,z,.05,.19,.14,8)
}
function beam(g:T.Group,c:number,a:number[],b:number[],r:number){
 const v=new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a))
 const m=cylinder(g,c,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,r,v.length(),8)
 m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize())
}
function tent(parent:T.Group,[x,z,color]:number[]){
 const g=new T.Group();g.position.set(x,0,z);parent.add(g)
 const panel=new T.Shape()
 panel.moveTo(-2.35,0);panel.lineTo(0,2.75);panel.lineTo(2.35,0);panel.closePath()
 mesh(g,new T.ExtrudeGeometry(panel,{depth:3.6,bevelEnabled:false}),color,0,0,-1.8)
 const door=mesh(g,new T.ShapeGeometry(panel),0x392a28,0,.02,1.82)
 door.scale.set(.52,.76,1)
 box(g,0x553629,0,.08,0,4.85,.16,3.85)
 box(g,0x37605b,0,.045,2.47,2.25,.09,1.14)
 for(const side of [-1,1]){
  for(const end of [-1,1]){
   beam(g,rope,[0,2.79,end*1.84],[side*2.42,.08,end*1.84],.057)
   beam(g,rope,[side*1.2,1.42,end*1.74],[side*2.88,.09,end*2.21],.021)
   cylinder(g,wood,side*2.88,.13,end*2.21,.052,.07,.32,7)
  }
  beam(g,trim,[0,2.13,1.85],[side*1.26,.12,1.85],.075)
  beam(g,color,[side*.14,1.99,1.9],[side*1.4,.18,1.9],.11)
  box(g,rope,side*.91,.93,1.91,.24,.12,.24).rotation.z=side*.58
  for(let i=0;i<2;i++)box(g,rope,0,.097,2.47+side*(.35+i*.1),2.23,.012,.045)
  for(const z of [-1.4,0,1.4])box(g,0x504a39,side*2.32,.14,z,.13,.28,.14)
 }
 cylinder(g,bark,0,2.78,0,.072,.072,4.36,8).rotation.x=Math.PI/2
 for(const s of [-1,1])beam(g,rope,[0,2.61,1.94],[s*1.09,1.95,1.94],.018)
 for(let i=-3;i<=3;i++)cylinder(g,i%2?0xf2bf62:0xe78556,i*.33,2.5-Math.abs(i)*.2,1.94,.108,0,.22,3)
 box(g,wood,1.79,.23,2.2,.58,.46,.56);lantern(g,1.79,.69,2.2)
}
export function campGround(parent:T.Group,scene:T.Scene){
 for(const t of tents)buildBuilding(scene,{x:t[0],z:t[1],w:2.35,d:1.8,yaw:0,top:2.9,inside:()=>false},parts=>tent(parts,t))
 for(const {x,z} of camps)cylinder(parent,0xaa8064,x,.023,z,4.9,4.9,.045,32).castShadow=false
 treeHouses.forEach(({x,y,z},index)=>buildBuilding(scene,{x,z,w:3.7,d:3.5,yaw:0,top:y+8.8,
  floors:[y,y+2.9],inside:(px,height,pz)=>height>=y-.4&&Math.abs(px-x)<3.7&&Math.abs(pz-z)<3.65},parts=>{
  const g=new T.Group(),roof=new T.Group()
  g.position.set(x,y,z);parts.add(g);roof.position.copy(g.position);parts.add(roof)
  cylinder(g,bark,0,-1.25,-1.35,.9,1.38,y+3.5,12)
  const tile=index?0x387166:0xa74932
  for(let i=0;i<9;i++){
   const a=i*2*Math.PI/9,s=Math.sin(a),c=Math.cos(a)
   beam(g,wood,[0,-3,-1.35],[s*3,-.38,c*3],.16)
   beam(g,bark,[0,-y+1.8,-1.35],[s*2.2,-y,c*2.2-1.35],.29)
   blob(roof,[0x306441,0x438758,0x729a47][i%3],s*2.48,5+i%3*.42,c*2.24-1.35,2.45,1.76,2.39)
  }
  cylinder(roof,bark,0,4,-1.35,.58,.91,3,10)
  blob(roof,0x558d3c,0,6.68,-1.35,3.1,2.08,3.12)
  for(let i=0;i<17;i++)box(g,i%2?0xb67948:0xc28654,0,-.155,(i-8)*.4,7.4,.31,.393)
  for(let i=0;i<10;i++)box(g,i%2?wood:0x985d37,0,.135+i*.26,-3.3,7.3,.25,.19)
  for(const s of [-1,1]){
   for(const end of [-1,1])cylinder(g,bark,s*3.55,1.36,end*3.23,.12,.15,2.85,8)
   for(const h of [.44,.98]){
    box(g,trim,s*3.59,h,0,.14,.14,6.65)
    box(g,trim,s*2.22,h,3.29,2.96,.14,.14)
   }
   for(const z of [-1.6,0,1.6])box(g,wood,s*3.59,.5,z,.13,1,.14)
   for(let i=0;i<5;i++)box(roof,i%2?tile:0x75412d,s*2.04,3.37,i*1.58-3.16,4.34,.18,1.6).rotation.z=-s*.31
   cylinder(g,bark,s*.62,-y/2+.55,3.48,.085,.1,y+1.1,9)
   for(const h of [.2,.32,.84,.96])cylinder(g,rope,s*.62,h,3.48,.105,.105,.07,9)
   lantern(g,s*3.23,1.35,3.05)
  }
  for(let i=1;i<=16;i++)beam(g,trim,[-.65,i*.375-y,3.49],[.65,i*.375-y,3.49],.074)
  box(g,wood,-2.28,.23,.15,1.54,.46,2.55)
  box(g,0xffedd0,-2.28,.51,.15,1.48,.16,2.46)
  box(g,tile,-2.28,.607,.56,1.5,.1,1.61)
  box(g,0xfff4d6,-2.28,.67,-.72,1.18,.18,.52)
  for(const z of [.05,1.13])box(g,trim,-2.28,.665,z,1.49,.018,.07)
  box(g,wood,2.37,.39,-1.6,1.24,.78,1.01);lantern(g,2.37,1.02,-1.6)
  box(g,0x406358,.85,.02,1.34,2.64,.04,1.98)
  for(const s of [-1,1])box(g,rope,.85,.044,1.34+s*.79,2.63,.015,.093)
 }))
}
