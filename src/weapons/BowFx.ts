import * as T from 'three'
import {bow} from '../../server/shared/weapons.mjs'

// Arrows from a 활 in flight (the server moves them; shared/weapons.mjs bow). Between snapshots
// each one keeps flying along its direction at the bow's speed, so it moves smoothly.
export type BowDart={id:number;by:string;x:number;y:number;z:number;ux:number;uy:number;uz:number}
const shaftShape=new T.CylinderGeometry(.024,.024,.95,6).rotateX(Math.PI/2)
const headShape=new T.ConeGeometry(.06,.16,8).rotateX(Math.PI/2)
const featherShape=new T.PlaneGeometry(.09,.2)
const shaftPaint=new T.MeshStandardMaterial({color:0xd9b98a,roughness:.8})
const headPaint=new T.MeshStandardMaterial({color:0x7d8a92,roughness:.35,metalness:.7})
const featherPaint=new T.MeshStandardMaterial({color:0xe04f45,roughness:1,side:T.DoubleSide})
function arrow(){
 const g=new T.Group()
 g.add(new T.Mesh(shaftShape,shaftPaint))
 const head=new T.Mesh(headShape,headPaint);head.position.z=.55;g.add(head)
 for(const r of [0,Math.PI*2/3,Math.PI*4/3]){
  const f=new T.Mesh(featherShape,featherPaint);f.position.set(Math.cos(r)*.04,Math.sin(r)*.04,-.36);f.rotation.set(Math.PI/2,0,r+Math.PI/2);g.add(f)
 }
 return g
}
const look=new T.Vector3()
export class BowFx{
 private readonly flying=new Map<number,{mesh:T.Group;x:number;y:number;z:number;ux:number;uy:number;uz:number;at:number}>()
 private version=-1
 constructor(private readonly scene:T.Scene){}
 // onLoose: a new arrow (for the twang).
 update(darts:readonly BowDart[],now:number,version:number,onLoose:(dart:BowDart)=>void){
  if(version!==this.version){
   this.version=version
   const current=new Set(darts.map(d=>d.id))
   for(const [id,f] of this.flying)if(!current.has(id)){this.scene.remove(f.mesh);this.flying.delete(id)}
   for(const d of darts){
    let f=this.flying.get(d.id)
    if(!f){f={mesh:arrow(),x:0,y:0,z:0,ux:0,uy:0,uz:0,at:now};this.scene.add(f.mesh);this.flying.set(d.id,f);onLoose(d)}
    Object.assign(f,{x:d.x,y:d.y,z:d.z,ux:d.ux,uy:d.uy,uz:d.uz,at:now})
   }
  }
  for(const f of this.flying.values()){
   const ahead=Math.min(.25,(now-f.at)/1000)*bow.speed
   f.mesh.position.set(f.x+f.ux*ahead,f.y+f.uy*ahead,f.z+f.uz*ahead)
   f.mesh.lookAt(look.copy(f.mesh.position).add({x:f.ux,y:f.uy,z:f.uz} as T.Vector3))
  }
 }
}
