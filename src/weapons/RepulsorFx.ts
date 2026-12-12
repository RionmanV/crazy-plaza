import * as T from 'three'
import type {RepulsorBolt,RepulsorBeam,RepulsorImpact} from '../../server/shared/repulsor.mjs'

const cyan=new T.MeshBasicMaterial({color:0x64cfff,transparent:true,opacity:.62,depthWrite:false,blending:T.AdditiveBlending})
const white=new T.MeshBasicMaterial({color:0xe3ffff})
const shaft=new T.CylinderGeometry(1,1,1,12)
const sphere=new T.SphereGeometry(1,14,10)
const yAxis=new T.Vector3(0,1,0)
const zAxis=new T.Vector3(0,0,1)
type State={bolts:readonly RepulsorBolt[];beams:readonly RepulsorBeam[];impacts:readonly RepulsorImpact[]}
type Ray={group:T.Group;outer:T.Mesh;core:T.Mesh}

export class RepulsorFx{
 private readonly bolts=new Map<number,T.Mesh>()
 private readonly impacts=new Map<number,T.Mesh>()
 private readonly beams=new Map<string,Ray>()
 private readonly direction=new T.Vector3()
 private readonly target=new T.Vector3()
 private version=-1
 private received=0
 constructor(private readonly scene:T.Scene){}
 private reconcile<K,V>(views:Map<K,V>,live:Set<K>,object:(value:V)=>T.Object3D){
  for(const [key,value] of views)if(!live.has(key)){this.scene.remove(object(value));views.delete(key)}
 }
 update(state:State,dt:number,now:number,version:number,palm:(id:string,out:T.Vector3)=>boolean){
  if(this.version!==version){this.version=version;this.received=now}
  const age=now-this.received,live=age<320
  const blend=1-Math.exp(-32*dt)
  const boltIds=new Set<number>(),beamIds=new Set<string>(),impactIds=new Set<number>()
  if(live)for(const bolt of state.bolts){
   boltIds.add(bolt.id)
   let mesh=this.bolts.get(bolt.id)
   const target=this.target.set(bolt.x,bolt.y,bolt.z)
   if(!mesh){
    mesh=new T.Mesh(sphere,white);mesh.add(new T.Mesh(sphere,cyan))
    mesh.children[0].scale.setScalar(1.65);mesh.position.copy(target);mesh.scale.set(.095,.095,.63)
    if(palm(bolt.by,this.direction)&&this.direction.distanceToSquared(target)<6)mesh.position.copy(this.direction)
    this.bolts.set(bolt.id,mesh);this.scene.add(mesh)
   }
   mesh.position.lerp(target,blend)
   mesh.quaternion.setFromUnitVectors(zAxis,this.direction.set(bolt.ux,bolt.uy??0,bolt.uz).normalize())
  }
  if(live)for(const beam of state.beams){
   beamIds.add(beam.by)
   let ray=this.beams.get(beam.by)
   if(!ray){
    const group=new T.Group(),outer=new T.Mesh(shaft,cyan),core=new T.Mesh(shaft,white)
    group.add(outer,core);this.scene.add(group);ray={group,outer,core};this.beams.set(beam.by,ray)
    group.position.set(beam.x,beam.y,beam.z)
   }
   const from=this.target.set(beam.x,beam.y,beam.z)
   palm(beam.by,from)
   const dx=beam.tx-from.x,dy=(beam.ty??beam.y)-from.y,dz=beam.tz-from.z,length=Math.hypot(dx,dy,dz)
   ray.group.visible=length>.035
   if(!ray.group.visible)continue
   ray.group.position.set(from.x+dx/2,from.y+dy/2,from.z+dz/2)
   ray.group.quaternion.setFromUnitVectors(yAxis,this.direction.set(dx,dy,dz).normalize())
   const pulse=1+Math.sin(now*.054)*.19
   ray.outer.scale.set(.115*pulse,length,.115*pulse)
   ray.core.scale.set(.037,length,.037)
  }
  if(live)for(const hit of state.impacts){
   const left=hit.left-age
   if(left<=0)continue
   impactIds.add(hit.id)
   let mesh=this.impacts.get(hit.id)
   if(!mesh){mesh=new T.Mesh(sphere,cyan);mesh.position.set(hit.x,hit.y,hit.z);this.impacts.set(hit.id,mesh);this.scene.add(mesh)}
   mesh.scale.setScalar(.375*Math.sin(Math.PI*left/230))
  }
  this.reconcile(this.bolts,boltIds,mesh=>mesh)
  this.reconcile(this.beams,beamIds,ray=>ray.group)
  this.reconcile(this.impacts,impactIds,mesh=>mesh)
 }
}
