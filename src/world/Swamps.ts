import * as T from 'three'
import {swamps,type Swamp} from '../../server/shared/swamps.mjs'
import {random} from '../../server/shared/random.mjs'

// 늪 (shared/swamps.mjs): a dark, still pool in a ring of mud, scummed with algae and lily pads,
// reeds and cattails round the edge and a rotten log or two half sunk in it.
const mud=new T.MeshStandardMaterial({color:0x4a3b24,roughness:.95})
const water=new T.MeshStandardMaterial({color:0x34421f,roughness:.18,metalness:.15})
const scum=new T.MeshStandardMaterial({color:0x667d2c,roughness:.8})
const pad=new T.MeshStandardMaterial({color:0x4f8a3a,roughness:.6,side:T.DoubleSide})
const reed=new T.MeshStandardMaterial({color:0x7d8b3c,roughness:.8})
const cattail=new T.MeshStandardMaterial({color:0x5b3a22,roughness:.9})
const bark=new T.MeshStandardMaterial({color:0x4b3626,roughness:.95})
const reedGeometry=new T.CylinderGeometry(.018,.03,1,5)
const tailGeometry=new T.CylinderGeometry(.055,.055,.26,6)

function outline(s:Swamp,grow:number){
 const shape=new T.Shape()
 for(let i=0;i<=48;i++){
  const a=i/48*Math.PI*2
  let r=s.r+grow
  for(const [n,amp,phase] of s.waves)r+=Math.sin(a*n+phase)*amp
  const x=Math.cos(a)*r,z=Math.sin(a)*r
  if(i===0)shape.moveTo(x,-z);else shape.lineTo(x,-z)
 }
 return shape
}
export class Swamps{
 constructor(root:T.Group){
  const rng=random(7041)
  for(const s of swamps){
   const group=new T.Group();group.position.set(s.x,0,s.z);root.add(group)
   const flat=(shape:T.Shape,paint:T.Material,y:number)=>{
    const m=new T.Mesh(new T.ShapeGeometry(shape,4),paint);m.rotation.x=-Math.PI/2;m.position.y=y;m.receiveShadow=true;group.add(m);return m
   }
   flat(outline(s,1.6),mud,.025)
   flat(outline(s,0),water,.05)
   // Green scum and lily pads floating on it.
   for(let i=0;i<Math.round(s.r*.9);i++){
    const a=rng()*Math.PI*2,d=Math.sqrt(rng())*s.r*.8,x=Math.cos(a)*d,z=Math.sin(a)*d
    if(rng()<.45){
     const m=new T.Mesh(new T.CircleGeometry(.6+rng()*1.4,10),scum);m.rotation.x=-Math.PI/2;m.position.set(x,.055,z);m.scale.y=.6+rng()*.4;group.add(m)
    }else{
     const m=new T.Mesh(new T.CircleGeometry(.22+rng()*.18,10,.35,Math.PI*2-.7),pad);m.rotation.x=-Math.PI/2;m.rotation.z=rng()*Math.PI*2;m.position.set(x,.06,z);group.add(m)
    }
   }
   // Reeds and cattails in clumps along the edge.
   for(let c=0;c<Math.round(s.r*.8);c++){
    const a=rng()*Math.PI*2,edge=s.r+(rng()-.6)*1.8,cx=Math.cos(a)*edge,cz=Math.sin(a)*edge
    for(let k=0;k<5;k++){
     const h=.8+rng()*1.1,x=cx+(rng()-.5)*.9,z=cz+(rng()-.5)*.9
     const stem=new T.Mesh(reedGeometry,reed);stem.scale.y=h;stem.position.set(x,h/2,z);stem.rotation.set((rng()-.5)*.25,0,(rng()-.5)*.25);group.add(stem)
     if(rng()<.35){const tail=new T.Mesh(tailGeometry,cattail);tail.position.set(x,h+.05,z);group.add(tail)}
    }
   }
   // A rotten log half sunk.
   for(let i=0;i<(s.r>11?2:1);i++){
    const a=rng()*Math.PI*2,d=rng()*s.r*.55,length=2.5+rng()*2.5
    const log=new T.Mesh(new T.CylinderGeometry(.22,.28,length,8),bark)
    log.rotation.z=Math.PI/2;log.rotation.y=rng()*Math.PI;log.position.set(Math.cos(a)*d,.08,Math.sin(a)*d);log.castShadow=true;group.add(log)
   }
  }
 }
}
