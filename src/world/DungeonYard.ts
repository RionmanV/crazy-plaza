import * as T from 'three'
import {box,cylinder} from '../core/shapes'
import {dungeon,dungeonYard,dungeonBraziers,dungeonRocks,dungeonLocal} from '../../server/shared/dungeon.mjs'
import {toWorld} from '../../server/shared/buildings.mjs'

// 몬스터 빌딩's yard (server/shared/dungeon.mjs): warm sandy paving in front of the building, a
// ring of stone braziers with glowing coals, and a few mossy boulders and old pillars round its edge.
// The building itself is a building (Buildings.ts). Everything here is still, so it joins the merged
// static scenery.
const flame=new T.MeshStandardMaterial({color:0xffa040,emissive:0xff6a1a,emissiveIntensity:1.6,roughness:.6})
export function buildDungeonYard(s:T.Group){
 const {x,z,r}=dungeonYard
 // Paving: a sandy disc with a lighter ring of slabs round its edge. The disc reaches back under
 // the keep, so the keep's footprint is left out of it (and of the ring): two floors at the same
 // height flicker in jagged stripes.
 // The outline in the keep's frame (u across, v out from the yard's centre): round the front from
 // where the circle meets one side wall to the other, then along that wall, the front wall and back.
 const half=dungeon.w+.05,front=dungeon.d+.05-(dungeon.d+4),meet=Math.PI-Math.asin(half/r),outline:number[][]=[]
 for(let i=0;i<=56;i++){const a=-meet+i/56*meet*2;outline.push([Math.sin(a)*r,Math.cos(a)*r])}
 outline.push([half,front],[-half,front])
 const disc=new T.Shape()
 outline.forEach(([u,v],i)=>{const [wx,wz]=toWorld(dungeon,u,dungeon.d+4+v);disc[i?'lineTo':'moveTo'](wx-x,-(wz-z))})
 const yard=new T.Mesh(new T.ShapeGeometry(disc),new T.MeshStandardMaterial({color:0xd8c7a0,roughness:.95,flatShading:true}))
 yard.rotation.x=-Math.PI/2;yard.position.set(x,.024,z);yard.receiveShadow=true;yard.userData.floor=true;s.add(yard)
 const underKeep=(px:number,pz:number)=>{const [lx,lz]=dungeonLocal(px,pz);return Math.abs(lx)<dungeon.w+.9&&Math.abs(lz)<dungeon.d+.9}
 for(let i=0;i<40;i++){
  const a=i/40*Math.PI*2,sx=x+Math.sin(a)*(r-.7),sz=z+Math.cos(a)*(r-.7)
  if(underKeep(sx,sz))continue
  const slab=box(s,0xeedfbb,sx,.03,sz,1.6,.03,1.1)
  slab.rotation.y=a;slab.castShadow=false;slab.userData.floor=true
 }
 // A paved way from the yard's edge to the door.
 const yaw=dungeon.yaw,c=Math.cos(yaw),n=Math.sin(yaw)
 for(let u=2;u<r;u+=1.4){
  const px=dungeon.x+(dungeon.d+u)*n,pz=dungeon.z+(dungeon.d+u)*c
  const step=box(s,0xf2e6c9,px,.035,pz,3.2,.03,1.2);step.rotation.y=yaw;step.castShadow=false;step.userData.floor=true
 }
 for(const b of dungeonBraziers){
  cylinder(s,0x8a7560,b.x,.15,b.z,b.r+.1,b.r+.18,.3,10)
  cylinder(s,0xa48c70,b.x,.7,b.z,.28,.36,.8,8)
  cylinder(s,0x5a4535,b.x,1.18,b.z,.55,.32,.24,10)
  const coals=cylinder(s,flame,b.x,1.32,b.z,.42,.42,.06,10);coals.castShadow=false
  const tongue=new T.Mesh(new T.ConeGeometry(.3,.6,7),flame);tongue.position.set(b.x,1.6,b.z);s.add(tongue)
 }
 // Mossy boulders and broken pillars round the edge (solid: see dungeonRocks).
 const stone=new T.MeshStandardMaterial({color:0x9a9080,roughness:.95,flatShading:true})
 const moss=new T.MeshStandardMaterial({color:0x55783f,roughness:1,flatShading:true})
 for(const k of dungeonRocks){
  if(k.rock){
   const rock=new T.Mesh(new T.DodecahedronGeometry(k.r*1.15,0),stone)
   rock.position.set(k.x,k.top*.45,k.z);rock.rotation.set(k.turn,k.turn*2,k.turn*.5);rock.scale.y=.75;rock.castShadow=true;s.add(rock)
   const top=new T.Mesh(new T.DodecahedronGeometry(k.r*.8,0),moss);top.position.set(k.x,k.top*.85,k.z);top.scale.set(1,.35,1);s.add(top)
  }else{
   cylinder(s,0xd9c7a3,k.x,k.top/2,k.z,k.r*.85,k.r,k.top,8)
   box(s,0xa98f6b,k.x,.15,k.z,k.r*2.2,.3,k.r*2.2)
  }
 }
}
